using System.Net.Http.Headers;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using EtellyAI.Core.Models;
using EtellyAI.Core.Security;

namespace EtellyAI.Api.Services;

public static class UnifiedEndpoints
{
    public static void MapUnifiedPlatformEndpoints(this WebApplication app)
    {
        // =========================================================================
        // 1. SHARED MODEL CATALOG (Single Source of Truth across Web, Windows, Ext)
        // =========================================================================
        app.MapGet("/api/models", () =>
        {
            var models = ModelPricingRegistry.Catalog.Select(m => new
            {
                id = m.Id,
                name = m.Name,
                provider = m.Provider,
                tier = m.Tier
            });
            return Results.Ok(new { models });
        }).RequireRateLimiting("api");

        // =========================================================================
        // 2. UNIFIED AUTH (Google OAuth 2.0 + Signed Key Exchange + Desktop PKCE)
        // =========================================================================
        app.MapGet("/api/auth/config", (UserAuthService userAuth) =>
            Results.Ok(new { googleClientId = userAuth.GoogleClientId })
        ).RequireRateLimiting("api");

        app.MapPost("/api/auth/google", async (
            GoogleLoginRequest body,
            MasterKeyProvider keys,
            LicenseRepository licenseRepo,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            IHttpClientFactory httpFactory,
            HttpRequest req,
            HttpResponse res,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(body.IdToken))
                return Results.BadRequest(new { error = "Google idToken is required." });

            var info = await userAuth.VerifyGoogleIdTokenAsync(body.IdToken, httpFactory, ct);
            if (info is null)
                return Results.Json(new { error = "Invalid or unverified Google ID token." }, statusCode: StatusCodes.Status401Unauthorized);

            var (user, balance) = await ledger.UpsertGoogleUserAsync(
                info.Sub,
                info.Email,
                info.Name,
                info.Picture,
                body.HwidHash,
                freeTrialCredits: 1500,
                ct);

            // Auto-issue a copyable signed welcome key if this Google user doesn't have one yet
            var existingLicenses = await licenseRepo.ListLicensesAsync(ct);
            if (!existingLicenses.Any(l => l.UserId == user.Id && l.Status == "active"))
            {
                var now = DateTimeOffset.UtcNow;
                var licId = $"lic_{Guid.NewGuid():N}"[..20];
                var payload = new LicensePayload(
                    LicenseId: licId,
                    UserId: user.Id,
                    Email: user.Email,
                    UserName: user.FullName,
                    Role: "user",
                    PlanTier: balance >= 15000 ? "starter" : "free",
                    Credits: Math.Max(100, balance),
                    ValidFromUtc: now.AddMinutes(-2),
                    ExpiresAtUtc: now.AddDays(3650),
                    MachineId: null);
                var signed = LicenseCryptoService.SignLicense(payload, keys.PrivateKeyPem);
                await licenseRepo.SaveIssuedLicenseAsync(licId, user.Id, payload.PlanTier, payload.Credits, null, payload.ValidFromUtc, payload.ExpiresAtUtc, signed, "Google OAuth welcome key", ct);
            }

            var clientType = string.IsNullOrWhiteSpace(body.ClientType) ? "web" : body.ClientType.Trim().ToLowerInvariant();
            var accessToken = userAuth.IssueAccessToken(user.Id, user.Email, user.FullName, clientType, ttl: clientType == "web" ? TimeSpan.FromDays(7) : TimeSpan.FromMinutes(15));
            var refreshToken = await ledger.IssueRefreshTokenAsync(user.Id, clientType, ct);

            if (clientType == "web")
                userAuth.AppendWebSessionCookie(req, res, accessToken);

            return Results.Ok(new
            {
                accessToken,
                refreshToken,
                user = new { user.Id, user.Email, user.FullName, user.AvatarUrl },
                balance = Math.Round(balance, 2)
            });
        }).RequireRateLimiting("login");

        // Unified Signed-Key Login (works for Chrome Extension, Web Dashboard, and Windows HUD)
        app.MapPost("/api/auth/key-login", async (
            KeyLoginRequest body,
            MasterKeyProvider keys,
            LicenseRepository licenseRepo,
            UnifiedLedgerRepository ledger,
            UserAuthService userAuth,
            HttpRequest req,
            HttpResponse res,
            CancellationToken ct) =>
        {
            return await HandleKeyExchangeAsync(body, keys, licenseRepo, ledger, userAuth, req, res, ct);
        }).RequireRateLimiting("login");

        // Dedicated Chrome Extension Key Exchange alias
        app.MapPost("/api/auth/extension/exchange", async (
            KeyLoginRequest body,
            MasterKeyProvider keys,
            LicenseRepository licenseRepo,
            UnifiedLedgerRepository ledger,
            UserAuthService userAuth,
            HttpRequest req,
            HttpResponse res,
            CancellationToken ct) =>
        {
            var extBody = body with { ClientType = "extension" };
            return await HandleKeyExchangeAsync(extBody, keys, licenseRepo, ledger, userAuth, req, res, ct);
        }).RequireRateLimiting("login");

        app.MapPost("/api/auth/desktop/init", async (
            DesktopAuthInitRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            if (string.IsNullOrWhiteSpace(body.CodeChallenge) || body.CodeChallenge.Length < 32)
                return Results.BadRequest(new { error = "Valid PKCE codeChallenge is required." });

            var code = await ledger.CreateDesktopAuthCodeAsync(authed.UserId, body.CodeChallenge, ct);
            var redirectUri = $"etelly://auth?code={Uri.EscapeDataString(code)}&state={Uri.EscapeDataString(body.State ?? "")}";
            return Results.Ok(new { code, redirectUri });
        }).RequireRateLimiting("api");

        app.MapPost("/api/auth/desktop/exchange", async (
            DesktopAuthExchangeRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(body.Code) || string.IsNullOrWhiteSpace(body.CodeVerifier))
                return Results.BadRequest(new { error = "code and codeVerifier are required." });

            var userId = await ledger.ConsumeDesktopAuthCodeAsync(body.Code, body.CodeVerifier, ct);
            if (userId is null)
                return Results.Json(new { error = "Invalid or expired authorization code." }, statusCode: StatusCodes.Status401Unauthorized);

            var user = await ledger.GetUserByIdAsync(userId, ct);
            if (user is null) return Results.Unauthorized();

            var wallet = await ledger.EnsureAndGetWalletAsync(user.Id, 0, ct);
            var accessToken = userAuth.IssueAccessToken(user.Id, user.Email, user.FullName, "desktop", ttl: TimeSpan.FromMinutes(15));
            var refreshToken = await ledger.IssueRefreshTokenAsync(user.Id, "desktop", ct);

            return Results.Ok(new
            {
                accessToken,
                refreshToken,
                user = new { user.Id, user.Email, user.FullName, user.AvatarUrl },
                balance = Math.Round(wallet.Balance, 2)
            });
        }).RequireRateLimiting("login");

        app.MapPost("/api/auth/refresh", async (
            RefreshTokenRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(body.RefreshToken))
                return Results.BadRequest(new { error = "refreshToken is required." });

            var rotated = await ledger.RotateRefreshTokenAsync(body.RefreshToken, ct);
            if (rotated is null)
                return Results.Unauthorized();

            var user = await ledger.GetUserByIdAsync(rotated.Value.UserId, ct);
            if (user is null) return Results.Unauthorized();

            var accessToken = userAuth.IssueAccessToken(user.Id, user.Email, user.FullName, rotated.Value.ClientType, ttl: TimeSpan.FromMinutes(15));
            var wallet = await ledger.EnsureAndGetWalletAsync(user.Id, 0, ct);
            return Results.Ok(new
            {
                accessToken,
                refreshToken = rotated.Value.NewRefreshToken,
                balance = Math.Round(wallet.Balance, 2)
            });
        }).RequireRateLimiting("api");

        app.MapGet("/api/auth/me", async (
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var user = await ledger.GetUserByIdAsync(authed.UserId, ct);
            if (user is null) return Results.Unauthorized();

            var wallet = await ledger.EnsureAndGetWalletAsync(user.Id, 0, ct);
            return Results.Ok(new
            {
                authenticated = true,
                user = new { user.Id, user.Email, user.FullName, user.AvatarUrl },
                clientType = authed.ClientType,
                wallet = new
                {
                    balance = Math.Round(wallet.Balance, 2),
                    reserved = Math.Round(wallet.Reserved, 2),
                    lifetimeSpent = Math.Round(wallet.LifetimeSpent, 2)
                }
            });
        }).RequireRateLimiting("api");

        app.MapPost("/api/auth/logout", (UserAuthService userAuth, HttpRequest req, HttpResponse res) =>
        {
            userAuth.ClearWebSessionCookie(req, res);
            return Results.Ok(new { ok = true });
        });

        // =========================================================================
        // 3. SHARED CREDIT WALLET & REAL-TIME WEBSOCKET SYNC
        // =========================================================================
        app.MapGet("/api/wallet/balance", async (
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            var wallet = await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ct);
            return Results.Ok(new
            {
                balance = Math.Round(wallet.Balance, 2),
                reserved = Math.Round(wallet.Reserved, 2),
                lifetimeSpent = Math.Round(wallet.LifetimeSpent, 2),
                updatedAtUtc = wallet.UpdatedAtUtc
            });
        }).RequireRateLimiting("api");

        app.MapGet("/api/wallet/transactions", async (
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            int? limit,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            var rows = await ledger.GetTransactionsAsync(authed.UserId, limit ?? 50, ct);
            return Results.Ok(new { transactions = rows });
        }).RequireRateLimiting("api");

        app.Map("/ws/wallet", async (
            HttpContext ctx,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            WalletSyncHub hub) =>
        {
            if (!ctx.WebSockets.IsWebSocketRequest)
            {
                ctx.Response.StatusCode = StatusCodes.Status400BadRequest;
                return;
            }

            var authed = userAuth.GetAuthenticatedUser(ctx.Request);
            if (authed is null)
            {
                ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return;
            }

            var wallet = await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ctx.RequestAborted);
            using var ws = await ctx.WebSockets.AcceptWebSocketAsync();
            await hub.HandleSocketAsync(authed.UserId, ws, wallet.Balance, ctx.RequestAborted);
        });

        // =========================================================================
        // 4. CENTRAL AI & STT PROXY (16 Models + Atomic 3x Profit-Floor Deduction)
        // =========================================================================
        app.MapPost("/api/assistant/ask", async (
            UnifiedAskRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            IHttpClientFactory httpFactory,
            IConfiguration config,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            if (body.Messages is null || body.Messages.Count == 0)
                return Results.BadRequest(new { error = "messages are required." });

            var wallet = await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ct);
            if (wallet.Balance < 1.0)
                return Results.Json(new { error = "Insufficient credits. Top up your EtellyAI wallet to continue.", balance = wallet.Balance }, statusCode: StatusCodes.Status402PaymentRequired);

            var openRouterKey = Environment.GetEnvironmentVariable("OPENROUTER_API_KEY")
                ?? config["ProviderKeys:OpenRouter"];
            if (string.IsNullOrWhiteSpace(openRouterKey))
                return Results.Json(new { error = "Server AI provider key is not configured." }, statusCode: StatusCodes.Status503ServiceUnavailable);

            var catalogItem = ModelPricingRegistry.FindCatalogItem(body.Model) ?? ModelPricingRegistry.Catalog[0];
            var upstreamModel = catalogItem.UpstreamOpenRouterModel;

            var client = httpFactory.CreateClient("openrouter");
            using var upstreamReq = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
            upstreamReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", openRouterKey);
            upstreamReq.Headers.TryAddWithoutValidation("HTTP-Referer", "https://etelly.ai");
            upstreamReq.Headers.TryAddWithoutValidation("X-Title", "EtellyAI");
            upstreamReq.Content = JsonContent.Create(new
            {
                model = upstreamModel,
                max_tokens = Math.Clamp(body.MaxTokens ?? 650, 64, 2000),
                temperature = 0.45,
                messages = body.Messages
            });

            using var upstreamRes = await client.SendAsync(upstreamReq, ct);
            var rawJson = await upstreamRes.Content.ReadAsStringAsync(ct);
            if (!upstreamRes.IsSuccessStatusCode)
                return Results.Content(rawJson, "application/json", statusCode: (int)upstreamRes.StatusCode);

            var content = string.Empty;
            int promptTokens = 0;
            int completionTokens = 0;
            try
            {
                using var doc = JsonDocument.Parse(rawJson);
                var root = doc.RootElement;
                if (root.TryGetProperty("choices", out var choices) && choices.GetArrayLength() > 0)
                {
                    var msg = choices[0].GetProperty("message");
                    if (msg.TryGetProperty("content", out var cEl))
                        content = cEl.GetString() ?? string.Empty;
                }
                if (root.TryGetProperty("usage", out var usage))
                {
                    if (usage.TryGetProperty("prompt_tokens", out var pt)) promptTokens = pt.GetInt32();
                    if (usage.TryGetProperty("completion_tokens", out var ctEl)) completionTokens = ctEl.GetInt32();
                }
            }
            catch { }

            var burn = CreditMetering.CalculateModelAnswerBurn(catalogItem.Id, promptTokens, completionTokens, body.HasScreenshot);
            var idemKey = string.IsNullOrWhiteSpace(body.IdempotencyKey)
                ? $"ask:{authed.UserId}:{Guid.NewGuid():N}"
                : body.IdempotencyKey.Trim();
            var feature = authed.ClientType == "extension" ? "extension_assistant" : "live_assistant";
            var meta = JsonSerializer.Serialize(new { model = catalogItem.Id, promptTokens, completionTokens, client = authed.ClientType });

            var deduction = await ledger.DeductCreditsAtomicAsync(authed.UserId, burn, feature, catalogItem.Id, idemKey, meta, ct);
            var finalBalance = deduction.Success ? deduction.BalanceAfter : wallet.Balance;

            return Results.Ok(new
            {
                content,
                model = catalogItem.Id,
                modelName = catalogItem.Name,
                creditsUsed = burn,
                balance = Math.Round(finalBalance, 2),
                usage = new { promptTokens, completionTokens }
            });
        }).RequireRateLimiting("api");

        // Heartbeat billing for Live Audio STT (9 cr / 15s) across Windows & Extension
        app.MapPost("/api/stt/heartbeat", async (
            SttHeartbeatRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var cost = CreditMetering.SttCreditsPer15Seconds;
            var idem = string.IsNullOrWhiteSpace(body.IdempotencyKey)
                ? $"stt:{authed.UserId}:{body.SessionId ?? "live"}:{body.Tick}"
                : body.IdempotencyKey.Trim();

            var res = await ledger.DeductCreditsAtomicAsync(
                authed.UserId,
                cost,
                "live_stt",
                body.SessionId,
                idem,
                JsonSerializer.Serialize(new { tick = body.Tick, client = authed.ClientType }),
                ct);

            if (!res.Success)
                return Results.Json(new { ok = false, error = "Insufficient credits for live audio.", balance = res.BalanceAfter }, statusCode: StatusCodes.Status402PaymentRequired);

            return Results.Ok(new { ok = true, creditsUsed = cost, balance = Math.Round(res.BalanceAfter, 2) });
        }).RequireRateLimiting("api");

        // =========================================================================
        // 5. CV FOUNDRY (Free Base Upload + 500-Credit Atomic JD Tailoring + Export)
        // =========================================================================
        app.MapPost("/api/cv-foundry/upload", async (
            CvUploadRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            if (string.IsNullOrWhiteSpace(body.RawText))
                return Results.BadRequest(new { error = "CV text content is required." });

            var title = string.IsNullOrWhiteSpace(body.Title) ? "Master CV" : body.Title.Trim();
            var structured = BuildStructuredCvJson(body.RawText, title);
            var saved = await ledger.SaveCvAsync(authed.UserId, null, title, null, structured, null, "[]", "classic", ct);
            return Results.Ok(new { cv = saved });
        }).RequireRateLimiting("api");

        app.MapPost("/api/cv-foundry/tailor", async (
            CvTailorRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            IHttpClientFactory httpFactory,
            IConfiguration config,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            if (string.IsNullOrWhiteSpace(body.TargetJdText))
                return Results.BadRequest(new { error = "Target Job Description is required." });

            CvRecordRow? baseCv = null;
            if (!string.IsNullOrWhiteSpace(body.BaseCvId))
                baseCv = await ledger.GetCvAsync(body.BaseCvId, authed.UserId, ct);

            var baseText = baseCv?.StructuredJson ?? body.BaseCvText ?? "";
            if (string.IsNullOrWhiteSpace(baseText))
                return Results.BadRequest(new { error = "Select a saved CV or paste your base CV text." });

            const double cvCost = 500.0;
            var genId = Guid.NewGuid().ToString("N")[..16];
            var deduction = await ledger.DeductCreditsAtomicAsync(
                authed.UserId,
                cvCost,
                "cv_foundry",
                genId,
                $"cv:{genId}",
                JsonSerializer.Serialize(new { baseCvId = baseCv?.Id }),
                ct);

            if (!deduction.Success)
                return Results.Json(new { error = "Insufficient credits (500 credits required for CV tailoring).", balance = deduction.BalanceAfter }, statusCode: StatusCodes.Status402PaymentRequired);

            try
            {
                var openRouterKey = Environment.GetEnvironmentVariable("OPENROUTER_API_KEY")
                    ?? config["ProviderKeys:OpenRouter"];
                if (string.IsNullOrWhiteSpace(openRouterKey))
                    throw new InvalidOperationException("Server AI provider key is not configured.");

                var prompt = $$"""
                    You are an ATS resume optimization specialist. Tailor the candidate's CV to the target Job Description WITHOUT fabricating any jobs, degrees, or employers.
                    Return STRICT JSON only with keys:
                    {
                      "title": "Tailored CV - <Role>",
                      "atsScore": 86,
                      "missingSkills": ["skill1", "skill2"],
                      "summary": "Tailored 3-sentence professional summary",
                      "skills": ["Top matched skill 1", "skill 2"],
                      "experience": [{ "role": "...", "company": "...", "dates": "...", "bullets": ["Action verb + task + metric"] }],
                      "education": ["..."],
                      "projects": ["..."]
                    }

                    BASE CV:
                    {{baseText}}

                    TARGET JOB DESCRIPTION:
                    {{body.TargetJdText}}
                    """;

                var client = httpFactory.CreateClient("openrouter");
                using var llmReq = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
                llmReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", openRouterKey);
                llmReq.Headers.TryAddWithoutValidation("HTTP-Referer", "https://etelly.ai");
                llmReq.Headers.TryAddWithoutValidation("X-Title", "EtellyAI CV Foundry");
                llmReq.Content = JsonContent.Create(new
                {
                    model = "openai/gpt-4o-mini",
                    max_tokens = 1800,
                    temperature = 0.3,
                    messages = new[]
                    {
                        new { role = "system", content = "Return valid raw JSON only. No markdown code fences." },
                        new { role = "user", content = prompt }
                    }
                });

                using var llmRes = await client.SendAsync(llmReq, ct);
                if (!llmRes.IsSuccessStatusCode)
                    throw new InvalidOperationException($"Upstream AI returned {(int)llmRes.StatusCode}");

                using var doc = JsonDocument.Parse(await llmRes.Content.ReadAsStringAsync(ct));
                var rawContent = doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString() ?? "{}";
                var cleanedJson = StripJsonFences(rawContent);

                int atsScore = 82;
                string missingJson = "[]";
                string title = string.IsNullOrWhiteSpace(body.Title) ? "Tailored CV" : body.Title.Trim();
                try
                {
                    using var parsed = JsonDocument.Parse(cleanedJson);
                    if (parsed.RootElement.TryGetProperty("atsScore", out var sEl) && sEl.TryGetInt32(out var s)) atsScore = Math.Clamp(s, 0, 100);
                    if (parsed.RootElement.TryGetProperty("missingSkills", out var mEl)) missingJson = mEl.GetRawText();
                    if (parsed.RootElement.TryGetProperty("title", out var tEl) && !string.IsNullOrWhiteSpace(tEl.GetString())) title = tEl.GetString()!;
                }
                catch { }

                var saved = await ledger.SaveCvAsync(
                    authed.UserId,
                    baseCv?.Id,
                    title,
                    body.TargetJdText,
                    cleanedJson,
                    atsScore,
                    missingJson,
                    body.TemplateId ?? "classic",
                    ct);

                return Results.Ok(new { cv = saved, creditsUsed = cvCost, balance = Math.Round(deduction.BalanceAfter, 2) });
            }
            catch (Exception ex)
            {
                // Auto-refund on LLM failure per spec section 9
                var refund = await ledger.CreditWalletAtomicAsync(
                    authed.UserId,
                    cvCost,
                    "refund",
                    deduction.TransactionId,
                    $"refund:cv:{genId}",
                    JsonSerializer.Serialize(new { reason = ex.Message }),
                    ct);
                return Results.Json(new
                {
                    error = "CV tailoring failed; 500 credits have been automatically refunded.",
                    balance = Math.Round(refund.BalanceAfter, 2)
                }, statusCode: StatusCodes.Status502BadGateway);
            }
        }).RequireRateLimiting("api");

        app.MapGet("/api/cv-foundry/list", async (
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            var cvs = await ledger.ListCvsAsync(authed.UserId, ct);
            return Results.Ok(new { cvs });
        }).RequireRateLimiting("api");

        // Consumed by Windows HUD & Chrome Extension to stay synced with CV Foundry
        app.MapGet("/api/cv-foundry/active", async (
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            var cvs = await ledger.ListCvsAsync(authed.UserId, ct);
            var latest = cvs.FirstOrDefault();
            return Results.Ok(new { cv = latest });
        }).RequireRateLimiting("api");

        app.MapPut("/api/cv-foundry/{cvId}", async (
            string cvId,
            CvUpdateRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            var ok = await ledger.UpdateCvAsync(cvId, authed.UserId, body.Title, body.StructuredJson ?? "{}", body.TemplateId, ct);
            return ok ? Results.Ok(new { ok = true }) : Results.NotFound(new { error = "CV not found." });
        }).RequireRateLimiting("api");

        // =========================================================================
        // 6. AI INTERVIEW SIMULATION (150 cr/min = 75 cr / 30s tick + Scorecard)
        // =========================================================================
        app.MapPost("/api/simulation/start", async (
            SimulationStartRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            IHttpClientFactory httpFactory,
            IConfiguration config,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var wallet = await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ct);
            if (wallet.Balance < 150)
                return Results.Json(new { error = "At least 150 credits are required to start an AI Interview Simulation.", balance = wallet.Balance }, statusCode: StatusCodes.Status402PaymentRequired);

            var purpose = body.Purpose is "education" ? "education" : "job";
            var rawMode = !string.IsNullOrWhiteSpace(body.Mode) ? body.Mode.Trim().ToLowerInvariant() : (purpose == "education" ? "oral_exam" : "mixed");
            var mode = rawMode.Length > 40 ? rawMode[..40] : rawMode;
            var difficulty = body.Difficulty is "junior" or "mid" or "senior" ? body.Difficulty : "mid";

            // Validate cvId belongs to user so FK constraints never throw 500
            string? safeCvId = null;
            if (!string.IsNullOrWhiteSpace(body.CvId))
            {
                var existingCv = await ledger.GetCvAsync(body.CvId, authed.UserId, ct);
                if (existingCv is not null) safeCvId = existingCv.Id;
            }

            var contextParts = new List<string> { $"[PURPOSE: {purpose.ToUpperInvariant()}]" };
            if (!string.IsNullOrWhiteSpace(body.TopicOrRole))
                contextParts.Add($"[{(purpose == "education" ? "SUBJECT / TOPIC" : "TARGET ROLE")}]\n{body.TopicOrRole.Trim()}");
            if (!string.IsNullOrWhiteSpace(body.TargetJdText))
                contextParts.Add($"[{(purpose == "education" ? "STUDY FOCUS / INSTRUCTIONS" : "JOB DESCRIPTION")}]\n{body.TargetJdText.Trim()}");
            if (!string.IsNullOrWhiteSpace(body.MaterialContextText))
                contextParts.Add($"[{(purpose == "education" ? "UPLOADED NOTES & PAST QUESTIONS" : "UPLOADED CANDIDATE CV & DOCUMENTS")}]\n{body.MaterialContextText.Trim()}");

            var combinedContext = string.Join("\n\n", contextParts);
            if (combinedContext.Length > 12000) combinedContext = combinedContext[..12000];

            var (usageId, sim) = await ledger.CreateSimulationAsync(authed.UserId, safeCvId, combinedContext, mode, difficulty, ct);

            // Immediately deduct Tick 1 (75 credits for the opening 0–30s block) atomically
            var startTick = await ledger.DeductCreditsAtomicAsync(
                authed.UserId,
                75.0,
                "simulation",
                sim.Id,
                $"{sim.Id}:tick:1",
                JsonSerializer.Serialize(new { purpose, mode, tick = 1 }),
                ct);
            if (!startTick.Success)
                return Results.Json(new { error = "WALLET_EXHAUSTED", balance = startTick.BalanceAfter }, statusCode: StatusCodes.Status402PaymentRequired);
            if (!string.IsNullOrWhiteSpace(usageId))
                await ledger.RecordUsageHeartbeatAsync(usageId, 30, 75.0, ct);

            var opening = BuildOpeningQuestion(mode, difficulty, purpose, body.TopicOrRole);
            var openingAudioBase64 = await SynthesizeMeraAudioAsync(opening, httpFactory, config, ct);

            return Results.Ok(new
            {
                simulationId = sim.Id,
                usageSessionId = usageId,
                interviewerName = "Mera",
                voiceModel = "aura-2-thalia-en",
                purpose,
                mode,
                difficulty,
                balance = Math.Round(startTick.BalanceAfter, 2),
                billedTick = 1,
                creditsDeducted = startTick.IdempotentHit ? 0 : 75,
                openingQuestion = opening,
                openingAudioBase64
            });
        }).RequireRateLimiting("api");

        app.MapPost("/api/simulation/{simId}/heartbeat", async (
            string simId,
            SimulationHeartbeatRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var sim = await ledger.GetSimulationAsync(simId, authed.UserId, ct);
            if (sim is null) return Results.NotFound(new { error = "Simulation not found." });

            if (body.TickNumber <= 0)
            {
                var w = await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ct);
                return Results.Ok(new { balance = Math.Round(w.Balance, 2), tick = body.TickNumber });
            }

            var tickRes = await ledger.DeductCreditsAtomicAsync(
                authed.UserId,
                75.0,
                "simulation",
                sim.Id,
                $"{sim.Id}:tick:{body.TickNumber}",
                JsonSerializer.Serialize(new { mode = sim.Mode, tick = body.TickNumber }),
                ct);
            if (!tickRes.Success)
                return Results.Json(new { error = "WALLET_EXHAUSTED", balance = tickRes.BalanceAfter }, statusCode: StatusCodes.Status402PaymentRequired);

            if (!tickRes.IdempotentHit && !string.IsNullOrWhiteSpace(sim.UsageSessionId))
                await ledger.RecordUsageHeartbeatAsync(sim.UsageSessionId!, 30, 75.0, ct);

            return Results.Ok(new
            {
                balance = Math.Round(tickRes.BalanceAfter, 2),
                tick = body.TickNumber,
                creditsDeducted = tickRes.IdempotentHit ? 0 : 75
            });
        }).RequireRateLimiting("api");

        app.MapPost("/api/simulation/{simId}/turn", async (
            string simId,
            SimulationTurnRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            IHttpClientFactory httpFactory,
            IConfiguration config,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var sim = await ledger.GetSimulationAsync(simId, authed.UserId, ct);
            if (sim is null) return Results.NotFound(new { error = "Simulation not found." });

            // Optional 30s heartbeat billing (75 credits per 30s = 150 cr/min)
            double balanceAfter = (await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ct)).Balance;
            if (body.BillTickNumber is > 0)
            {
                var tickRes = await ledger.DeductCreditsAtomicAsync(
                    authed.UserId,
                    75.0,
                    "simulation",
                    sim.Id,
                    $"{sim.Id}:tick:{body.BillTickNumber.Value}",
                    JsonSerializer.Serialize(new { mode = sim.Mode, tick = body.BillTickNumber.Value }),
                    ct);
                if (!tickRes.Success)
                    return Results.Json(new { error = "WALLET_EXHAUSTED", balance = tickRes.BalanceAfter }, statusCode: StatusCodes.Status402PaymentRequired);
                balanceAfter = tickRes.BalanceAfter;
                if (!string.IsNullOrWhiteSpace(sim.UsageSessionId))
                    await ledger.RecordUsageHeartbeatAsync(sim.UsageSessionId, 30, 75.0, ct);
            }

            var openRouterKey = Environment.GetEnvironmentVariable("OPENROUTER_API_KEY")
                ?? config["ProviderKeys:OpenRouter"];
            if (string.IsNullOrWhiteSpace(openRouterKey))
                return Results.Json(new { error = "Server AI provider key is not configured." }, statusCode: StatusCodes.Status503ServiceUnavailable);

            var isEducation = sim.TargetJdText?.Contains("[PURPOSE: EDUCATION]", StringComparison.OrdinalIgnoreCase) == true;
            var contextSnippet = string.IsNullOrWhiteSpace(sim.TargetJdText)
                ? ""
                : sim.TargetJdText[..Math.Min(sim.TargetJdText.Length, 4500)];

            var sysPrompt = isEducation
                ? $"""
                You are Mera, a warm, encouraging, sharp female AI oral-exam tutor conducting a {sim.Difficulty}-level voice study session ({sim.Mode}).
                Speak naturally like a real human tutor on a voice call (no markdown, no bullet symbols, no asterisks).
                Briefly tell the student what they got right or gently clarify any gap in 1 short sentence, then ask ONE focused question drawn directly from their uploaded study notes or past questions (2 to 3 sentences total).
                {contextSnippet}
                """
                : $"""
                You are Mera, a warm, articulate, sharp female AI interviewer conducting a live voice {sim.Difficulty}-level {sim.Mode} job interview.
                Speak naturally like a real human interviewer on a video call (no markdown, no bullet symbols, no asterisks).
                Briefly acknowledge or react to what the candidate just said in 1 short sentence, then ask ONE clear, focused follow-up question tailored to their CV and job description (2 to 3 sentences total).
                {contextSnippet}
                """;

            var messages = new List<object> { new { role = "system", content = sysPrompt } };
            if (body.History is not null)
            {
                foreach (var turn in body.History.TakeLast(12))
                    messages.Add(new { role = turn.Role, content = turn.Content });
            }
            if (!string.IsNullOrWhiteSpace(body.UserAnswer))
                messages.Add(new { role = "user", content = body.UserAnswer });

            var client = httpFactory.CreateClient("openrouter");
            string? reply = null;
            var fallbackUsed = false;
            var candidateModels = new[] { "openai/gpt-4o-mini", "google/gemini-2.0-flash-001", "meta-llama/llama-3.1-8b-instruct" };

            foreach (var candidateModel in candidateModels)
            {
                try
                {
                    using var llmReq = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
                    llmReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", openRouterKey);
                    llmReq.Headers.TryAddWithoutValidation("HTTP-Referer", "https://etelly.ai");
                    llmReq.Headers.TryAddWithoutValidation("X-Title", "EtellyAI Mera");
                    llmReq.Content = JsonContent.Create(new { model = candidateModel, max_tokens = 240, temperature = 0.6, messages });
                    using var llmRes = await client.SendAsync(llmReq, ct);
                    if (!llmRes.IsSuccessStatusCode) continue;

                    var raw = await llmRes.Content.ReadAsStringAsync(ct);
                    using var doc = JsonDocument.Parse(raw);
                    if (doc.RootElement.TryGetProperty("choices", out var choices)
                        && choices.GetArrayLength() > 0
                        && choices[0].TryGetProperty("message", out var msgEl)
                        && msgEl.TryGetProperty("content", out var contentEl))
                    {
                        var text = contentEl.GetString()?.Trim();
                        if (!string.IsNullOrWhiteSpace(text))
                        {
                            reply = text;
                            break;
                        }
                    }
                }
                catch
                {
                    // Try next fallback model silently
                }
            }

            if (string.IsNullOrWhiteSpace(reply))
            {
                fallbackUsed = true;
                var turnIndex = body.History?.Count ?? 0;
                reply = BuildMeraFallbackQuestion(isEducation, turnIndex);
            }

            // Server-enforced Deepgram Aura female voice (aura-asteria-en)
            string? audioBase64 = body.IncludeAudio
                ? await SynthesizeMeraAudioAsync(reply, httpFactory, config, ct)
                : null;

            return Results.Ok(new { reply, audioBase64, balance = Math.Round(balanceAfter, 2), fallbackUsed });
        }).RequireRateLimiting("api");

        app.MapPost("/api/simulation/{simId}/end", async (
            string simId,
            SimulationEndRequest body,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            IHttpClientFactory httpFactory,
            IConfiguration config,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var sim = await ledger.GetSimulationAsync(simId, authed.UserId, ct);
            if (sim is null) return Results.NotFound(new { error = "Simulation not found." });

            var transcriptJson = JsonSerializer.Serialize(body.Transcript ?? []);
            string reportJson = """{"overallScore":78,"communication":80,"technicalDepth":76,"confidence":78,"summary":"Session completed.","feedback":[]}""";
            int overallScore = 78;

            var openRouterKey = Environment.GetEnvironmentVariable("OPENROUTER_API_KEY") ?? config["ProviderKeys:OpenRouter"];
            if (!string.IsNullOrWhiteSpace(openRouterKey) && body.Transcript is { Count: > 0 })
            {
                try
                {
                    var client = httpFactory.CreateClient("openrouter");
                    using var llmReq = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
                    llmReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", openRouterKey);
                    llmReq.Content = JsonContent.Create(new
                    {
                        model = "openai/gpt-4o-mini",
                        max_tokens = 1200,
                        temperature = 0.25,
                        messages = new[]
                        {
                            new { role = "system", content = "Return raw JSON only with keys: overallScore (0-100), communication (0-100), technicalDepth (0-100), confidence (0-100), summary, feedback ([{question, whatYouSaid, strongerAnswer}])." },
                            new { role = "user", content = $"Evaluate this {sim.Difficulty} {sim.Mode} mock interview transcript:\n{transcriptJson}" }
                        }
                    });
                    using var llmRes = await client.SendAsync(llmReq, ct);
                    if (llmRes.IsSuccessStatusCode)
                    {
                        using var doc = JsonDocument.Parse(await llmRes.Content.ReadAsStringAsync(ct));
                        var raw = doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString() ?? reportJson;
                        reportJson = StripJsonFences(raw);
                        using var parsed = JsonDocument.Parse(reportJson);
                        if (parsed.RootElement.TryGetProperty("overallScore", out var sEl) && sEl.TryGetInt32(out var s))
                            overallScore = Math.Clamp(s, 0, 100);
                    }
                }
                catch { }
            }

            await ledger.CompleteSimulationAsync(simId, authed.UserId, transcriptJson, reportJson, overallScore, body.DurationSec, "completed", ct);
            return Results.Ok(new { simulationId = simId, overallScore, report = JsonDocument.Parse(reportJson).RootElement });
        }).RequireRateLimiting("api");

        app.MapGet("/api/simulation/{simId}/report", async (
            string simId,
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            var sim = await ledger.GetSimulationAsync(simId, authed.UserId, ct);
            return sim is null ? Results.NotFound(new { error = "Simulation not found." }) : Results.Ok(new { simulation = sim });
        }).RequireRateLimiting("api");

        app.MapGet("/api/simulation/history", async (
            UserAuthService userAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();
            var history = await ledger.ListSimulationsAsync(authed.UserId, ct);
            return Results.Ok(new { simulations = history });
        }).RequireRateLimiting("api");
    }

    private static async Task<IResult> HandleKeyExchangeAsync(
        KeyLoginRequest body,
        MasterKeyProvider keys,
        LicenseRepository licenseRepo,
        UnifiedLedgerRepository ledger,
        UserAuthService userAuth,
        HttpRequest req,
        HttpResponse res,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(body.LicenseKey) || body.LicenseKey.Length > 4096)
            return Results.BadRequest(new { error = "Valid Etelly license key is required." });

        var clientType = string.IsNullOrWhiteSpace(body.ClientType) ? "extension" : body.ClientType.Trim().ToLowerInvariant();
        // Desktop validates Windows HWID; Chrome Extension and Web skip Windows HWID and enforce browser slot caps instead
        var machineToCheck = clientType == "desktop" ? body.MachineId : null;
        var verified = LicenseCryptoService.VerifyLicense(body.LicenseKey, keys.PublicKeyPem, machineToCheck);
        if (!verified.IsValid || verified.Payload is null)
            return Results.Json(new { error = verified.Message }, statusCode: StatusCodes.Status403Forbidden);

        var (isActive, reason, creditsAllocated) = await licenseRepo.VerifyActiveLicenseInDbAsync(verified.Payload.LicenseId, body.LicenseKey, ct);
        if (!isActive)
            return Results.Json(new { error = reason }, statusCode: StatusCodes.Status403Forbidden);

        if (clientType == "extension")
        {
            var instanceId = string.IsNullOrWhiteSpace(body.ClientInstanceId)
                ? $"chrome-{Guid.NewGuid():N}"[..24]
                : body.ClientInstanceId.Trim();
            var (allowed, slotReason) = await ledger.RegisterExtensionClientAsync(verified.Payload.LicenseId, verified.Payload.UserId, instanceId, maxBrowsers: 2, ct);
            if (!allowed)
                return Results.Json(new { error = slotReason }, statusCode: StatusCodes.Status403Forbidden);
        }

        // Seed/redeem license credits into the unified wallet ONCE (idempotent by license_id)
        var creditRes = await ledger.CreditWalletAtomicAsync(
            verified.Payload.UserId,
            creditsAllocated > 0 ? creditsAllocated : verified.Payload.Credits,
            "license_credit",
            verified.Payload.LicenseId,
            $"lic:{verified.Payload.LicenseId}",
            JsonSerializer.Serialize(new { planTier = verified.Payload.PlanTier, client = clientType }),
            ct);

        var accessToken = userAuth.IssueAccessToken(
            verified.Payload.UserId,
            verified.Payload.Email,
            verified.Payload.UserName,
            clientType,
            verified.Payload.LicenseId,
            ttl: clientType == "web" ? TimeSpan.FromDays(7) : TimeSpan.FromMinutes(15));
        var refreshToken = await ledger.IssueRefreshTokenAsync(verified.Payload.UserId, clientType, ct);

        if (clientType == "web")
            userAuth.AppendWebSessionCookie(req, res, accessToken);

        return Results.Ok(new
        {
            accessToken,
            refreshToken,
            licenseId = verified.Payload.LicenseId,
            planTier = verified.Payload.PlanTier,
            user = new
            {
                id = verified.Payload.UserId,
                email = verified.Payload.Email,
                fullName = verified.Payload.UserName
            },
            balance = Math.Round(creditRes.BalanceAfter, 2)
        });
    }

    private static string BuildStructuredCvJson(string rawText, string title)
    {
        var lines = rawText.Replace("\r\n", "\n").Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var summary = string.Join(" ", lines.Take(3));
        return JsonSerializer.Serialize(new
        {
            title,
            summary,
            rawText = rawText.Length > 18000 ? rawText[..18000] : rawText,
            skills = Array.Empty<string>(),
            experience = Array.Empty<object>(),
            education = Array.Empty<string>(),
            projects = Array.Empty<string>()
        });
    }

    private static async Task<string?> SynthesizeMeraAudioAsync(
        string text,
        IHttpClientFactory httpFactory,
        IConfiguration config,
        CancellationToken ct)
    {
        var dgKey = Environment.GetEnvironmentVariable("DEEPGRAM_API_KEY") ?? config["ProviderKeys:Deepgram"];
        if (string.IsNullOrWhiteSpace(dgKey) || string.IsNullOrWhiteSpace(text))
            return null;

        // Server-enforced female voice lock: Deepgram Aura-2 Thalia (fallback to Aura-1 Asteria)
        var voiceModels = new[] { "aura-2-thalia-en", "aura-asteria-en" };
        foreach (var voiceModel in voiceModels)
        {
            try
            {
                var ttsClient = httpFactory.CreateClient();
                ttsClient.Timeout = TimeSpan.FromSeconds(12);
                using var ttsReq = new HttpRequestMessage(HttpMethod.Post, $"https://api.deepgram.com/v1/speak?model={voiceModel}");
                ttsReq.Headers.Authorization = new AuthenticationHeaderValue("Token", dgKey);
                ttsReq.Content = JsonContent.Create(new { text });
                using var ttsRes = await ttsClient.SendAsync(ttsReq, ct);
                if (!ttsRes.IsSuccessStatusCode) continue;
                var mp3 = await ttsRes.Content.ReadAsByteArrayAsync(ct);
                if (mp3.Length > 0) return Convert.ToBase64String(mp3);
            }
            catch
            {
                // Try fallback female voice
            }
        }
        return null;
    }

    private static string BuildMeraFallbackQuestion(bool isEducation, int turnIndex)
    {
        string[] eduBank =
        [
            "Good point—can you walk me through a concrete example from your notes that illustrates how that concept works in practice?",
            "Thanks for explaining that. What is one common mistake or edge case students often overlook on this topic?",
            "Nice breakdown. How does that idea connect to another key topic from your study material?",
            "That's helpful context. If this came up as a short-answer exam question, how would you summarize it in two crisp sentences?"
        ];
        string[] jobBank =
        [
            "Thanks for sharing that. Can you walk me through a specific challenge you faced in that work and the measurable outcome?",
            "That makes sense. What trade-offs did you consider before choosing that approach, and what would you do differently next time?",
            "Appreciate the detail. How did you collaborate with stakeholders or teammates when priorities shifted?",
            "Good insight. Tell me about a high-pressure situation where you had to deliver under a tight deadline."
        ];
        var bank = isEducation ? eduBank : jobBank;
        return bank[Math.Abs(turnIndex) % bank.Length];
    }

    private static string BuildOpeningQuestion(string mode, string difficulty, string purpose = "job", string? topicOrRole = null)
    {
        var label = string.IsNullOrWhiteSpace(topicOrRole) ? null : topicOrRole.Trim();
        if (purpose == "education")
        {
            return label is not null
                ? $"Hi, I'm Mera, your study tutor today! I've gone through your notes for {label}. To warm up, explain one core concept from your material in your own words."
                : "Hi, I'm Mera, your study and oral exam tutor today! I've reviewed your uploaded notes and past questions. Whenever you're ready, walk me through one key concept from your material in your own words.";
        }

        if (label is not null)
        {
            return $"Hi, I'm Mera, your AI interviewer today for the {label} role! I've reviewed your CV and the job description. To kick things off, give me a brief overview of your background and what excites you most about this role.";
        }

        return (mode, difficulty) switch
        {
            ("technical", "senior") => "Hi, I'm Mera, your AI interviewer today! Let's jump right in. Walk me through the most complex system you've architected recently and the toughest trade-off you had to defend.",
            ("technical", _) => "Hi, I'm Mera, your AI interviewer today! Great to meet you. Tell me about a recent technical problem you solved and why you chose that approach.",
            ("behavioral", _) => "Hi, I'm Mera, your AI interviewer today! Thanks for joining me. Tell me about a time you had to navigate ambiguity or conflict on a project and how you handled it.",
            _ => "Hi, I'm Mera, your AI interviewer today! To kick things off, give me a brief overview of your background and what excites you most about this role."
        };
    }

    private static string StripJsonFences(string raw)
    {
        var s = raw.Trim();
        if (s.StartsWith("```"))
        {
            var firstNl = s.IndexOf('\n');
            if (firstNl > 0) s = s[(firstNl + 1)..];
            if (s.EndsWith("```")) s = s[..^3];
        }
        return s.Trim();
    }
}

public sealed record GoogleLoginRequest(string IdToken, string? ClientType = "web", string? HwidHash = null);
public sealed record KeyLoginRequest(string LicenseKey, string? ClientType = "extension", string? ClientInstanceId = null, string? MachineId = null);
public sealed record DesktopAuthInitRequest(string CodeChallenge, string? State = null);
public sealed record DesktopAuthExchangeRequest(string Code, string CodeVerifier, string? HwidHash = null);
public sealed record RefreshTokenRequest(string RefreshToken);
public sealed record UnifiedAskRequest(string? Model, List<ClientChatMessage> Messages, int? MaxTokens = 650, bool HasScreenshot = false, string? IdempotencyKey = null);
public sealed record SttHeartbeatRequest(string? SessionId, int Tick, string? IdempotencyKey = null);
public sealed record CvUploadRequest(string? Title, string RawText);
public sealed record CvTailorRequest(string? BaseCvId, string? BaseCvText, string TargetJdText, string? Title = null, string? TemplateId = "classic");
public sealed record CvUpdateRequest(string? Title, string? StructuredJson, string? TemplateId = null);
public sealed record SimulationStartRequest(
    string? CvId,
    string? TargetJdText,
    string? Mode = "mixed",
    string? Difficulty = "mid",
    string? Purpose = "job",
    string? TopicOrRole = null,
    string? MaterialContextText = null);
public sealed record SimulationHeartbeatRequest(int TickNumber);
public sealed record SimulationTurnRequest(string? UserAnswer, List<ClientChatMessage>? History = null, int? BillTickNumber = null, bool IncludeAudio = false);
public sealed record SimulationEndRequest(List<ClientChatMessage>? Transcript, int DurationSec = 0);
