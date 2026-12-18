using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using EtellyAI.Core.Models;
using EtellyAI.Core.Security;
using MySqlConnector;

namespace EtellyAI.Api.Services;

public static class DashboardAndAdminEndpoints
{
    private static readonly Regex EmailPattern = new(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.Compiled);

    private static readonly Dictionary<string, (string Name, int AmountNgn, double Credits)> PaystackPlans =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["starter"] = ("Starter Plan", 15000, 15000),
            ["standard"] = ("Standard Plan", 25000, 25000),
            ["pro"] = ("Pro / Power Plan", 45000, 50000)
        };

    public static void MapDashboardAndAdminEndpoints(this WebApplication app)
    {
        var connStr = app.Configuration.GetConnectionString("MySql")
            ?? "Server=127.0.0.1;Port=3306;Database=etellyai;User ID=root;Password=;";

        // =========================================================================
        // 1. EMAIL + PASSWORD USER REGISTRATION & LOGIN (Auto-issues copyable key)
        // =========================================================================
        app.MapPost("/api/auth/register", async (
            RegisterUserRequest body,
            MasterKeyProvider keys,
            LicenseRepository licenseRepo,
            UnifiedLedgerRepository ledger,
            UserAuthService userAuth,
            HttpRequest req,
            HttpResponse res,
            CancellationToken ct) =>
        {
            var email = (body.Email ?? "").Trim().ToLowerInvariant();
            var fullName = (body.FullName ?? "").Trim();
            var password = body.Password ?? "";

            if (email.Length > 190 || !EmailPattern.IsMatch(email))
                return Results.BadRequest(new { error = "Enter a valid email address." });
            if (password.Length < 6)
                return Results.BadRequest(new { error = "Password must be at least 6 characters." });
            if (string.IsNullOrWhiteSpace(fullName))
                fullName = email.Split('@')[0];

            var now = DateTime.UtcNow;
            var userId = $"usr_{Guid.NewGuid():N}"[..16];
            var pwHash = HashPassword(password);

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);

            await using (var check = conn.CreateCommand())
            {
                check.CommandText = "SELECT id FROM users WHERE email = @email LIMIT 1;";
                check.Parameters.AddWithValue("@email", email);
                if (await check.ExecuteScalarAsync(ct) is not null)
                    return Results.Conflict(new { error = "An account with this email already exists. Please sign in." });
            }

            await using (var ins = conn.CreateCommand())
            {
                ins.CommandText = """
                    INSERT INTO users (id, email, full_name, password_hash, role, status, trial_claimed, created_at_utc, updated_at_utc)
                    VALUES (@id, @email, @name, @pw, 'user', 'active', 1, @now, @now);
                    """;
                ins.Parameters.AddWithValue("@id", userId);
                ins.Parameters.AddWithValue("@email", email);
                ins.Parameters.AddWithValue("@name", fullName.Length > 120 ? fullName[..120] : fullName);
                ins.Parameters.AddWithValue("@pw", pwHash);
                ins.Parameters.AddWithValue("@now", now);
                await ins.ExecuteNonQueryAsync(ct);
            }

            // Credit free starter trial (1,500 credits) & issue copyable signed key immediately
            var creditRes = await ledger.CreditWalletAtomicAsync(userId, 1500, "trial_bonus", userId, $"trial:{userId}", """{"source":"register"}""", ct);
            var (licenseId, signedKey) = await IssueUserLicenseAsync(userId, email, fullName, "free", 1500, body.MachineId, keys, licenseRepo, "Welcome trial key", ct);

            var accessToken = userAuth.IssueAccessToken(userId, email, fullName, "web", licenseId, TimeSpan.FromDays(7));
            userAuth.AppendWebSessionCookie(req, res, accessToken);

            return Results.Ok(new
            {
                accessToken,
                user = new { id = userId, email, fullName },
                balance = Math.Round(creditRes.BalanceAfter, 2),
                licenseKey = signedKey,
                licenseId
            });
        }).RequireRateLimiting("login");

        app.MapPost("/api/auth/login", async (
            LoginUserRequest body,
            UnifiedLedgerRepository ledger,
            UserAuthService userAuth,
            HttpRequest req,
            HttpResponse res,
            CancellationToken ct) =>
        {
            var email = (body.Email ?? "").Trim().ToLowerInvariant();
            var password = body.Password ?? "";
            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
                return Results.BadRequest(new { error = "Email and password are required." });

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT id, email, full_name, password_hash, status FROM users WHERE email = @email LIMIT 1;";
            cmd.Parameters.AddWithValue("@email", email);
            await using var r = await cmd.ExecuteReaderAsync(ct);
            if (!await r.ReadAsync(ct))
                return Results.Json(new { error = "Invalid email or password." }, statusCode: StatusCodes.Status401Unauthorized);

            var userId = r.GetString(0);
            var dbEmail = r.GetString(1);
            var fullName = r.GetString(2);
            var storedHash = r.IsDBNull(3) ? null : r.GetString(3);
            var status = r.GetString(4);

            if (string.Equals(status, "banned", StringComparison.OrdinalIgnoreCase))
                return Results.Json(new { error = "This account has been suspended by an administrator." }, statusCode: StatusCodes.Status403Forbidden);

            if (string.IsNullOrWhiteSpace(storedHash) || !VerifyPassword(password, storedHash))
                return Results.Json(new { error = "Invalid email or password." }, statusCode: StatusCodes.Status401Unauthorized);

            var wallet = await ledger.EnsureAndGetWalletAsync(userId, 0, ct);
            var accessToken = userAuth.IssueAccessToken(userId, dbEmail, fullName, "web", ttl: TimeSpan.FromDays(7));
            userAuth.AppendWebSessionCookie(req, res, accessToken);

            return Results.Ok(new
            {
                accessToken,
                user = new { id = userId, email = dbEmail, fullName },
                balance = Math.Round(wallet.Balance, 2)
            });
        }).RequireRateLimiting("login");

        // =========================================================================
        // 2. USER VISIBLE & COPYABLE LICENSE KEYS
        // =========================================================================
        app.MapGet("/api/user/licenses", async (
            UserAuthService userAuth,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var list = new List<object>();
            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                SELECT license_id, plan_tier, credits_allocated, machine_id, signed_key, status, valid_from_utc, expires_at_utc, created_at_utc, notes
                FROM licenses
                WHERE user_id = @uid
                ORDER BY created_at_utc DESC;
                """;
            cmd.Parameters.AddWithValue("@uid", authed.UserId);
            await using var r = await cmd.ExecuteReaderAsync(ct);
            while (await r.ReadAsync(ct))
            {
                list.Add(new
                {
                    licenseId = r.GetString(0),
                    planTier = r.GetString(1),
                    creditsAllocated = r.GetDouble(2),
                    machineId = r.IsDBNull(3) ? null : r.GetString(3),
                    signedKey = r.GetString(4),
                    status = r.GetString(5),
                    validFromUtc = r.GetDateTime(6),
                    expiresAtUtc = r.GetDateTime(7),
                    createdAtUtc = r.GetDateTime(8),
                    keyName = r.IsDBNull(9) ? null : r.GetString(9)
                });
            }

            return Results.Ok(new { licenses = list });
        }).RequireRateLimiting("api");

        app.MapPost("/api/user/licenses/generate", async (
            GenerateUserKeyRequest body,
            UserAuthService userAuth,
            MasterKeyProvider keys,
            LicenseRepository licenseRepo,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var wallet = await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ct);
            var hwid = string.IsNullOrWhiteSpace(body.MachineId) ? null : body.MachineId.Trim().ToUpperInvariant();
            var keyName = string.IsNullOrWhiteSpace(body.KeyName) ? "My License Key" : body.KeyName.Trim();
            if (keyName.Length > 80) keyName = keyName[..80];

            var (licenseId, signedKey) = await IssueUserLicenseAsync(
                authed.UserId,
                authed.Email,
                authed.FullName,
                wallet.Balance >= 45000 ? "pro" : wallet.Balance >= 25000 ? "standard" : wallet.Balance >= 15000 ? "starter" : "free",
                Math.Max(100, wallet.Balance),
                hwid,
                keys,
                licenseRepo,
                keyName,
                ct);

            return Results.Ok(new { licenseId, signedKey, machineId = hwid, keyName });
        }).RequireRateLimiting("api");

        app.MapPatch("/api/user/licenses/{licenseId}/name", async (
            string licenseId,
            RenameUserKeyRequest body,
            UserAuthService userAuth,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var cleanName = (body.KeyName ?? "").Trim();
            if (string.IsNullOrWhiteSpace(cleanName))
                return Results.BadRequest(new { error = "Key name cannot be empty." });
            if (cleanName.Length > 80) cleanName = cleanName[..80];

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "UPDATE licenses SET notes = @name WHERE license_id = @lid AND user_id = @uid;";
            cmd.Parameters.AddWithValue("@name", cleanName);
            cmd.Parameters.AddWithValue("@lid", licenseId);
            cmd.Parameters.AddWithValue("@uid", authed.UserId);
            var rows = await cmd.ExecuteNonQueryAsync(ct);
            return rows > 0
                ? Results.Ok(new { ok = true, licenseId, keyName = cleanName })
                : Results.NotFound(new { error = "License key not found." });
        }).RequireRateLimiting("api");

        // =========================================================================
        // 3. PAYSTACK CREDIT PLAN CHECKOUT (Live API + Local Sandbox Verification)
        // =========================================================================
        app.MapPost("/api/payments/paystack/initialize", async (
            PaystackInitRequest body,
            UserAuthService userAuth,
            IHttpClientFactory httpFactory,
            IConfiguration config,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var tierId = (body.PlanTier ?? "starter").Trim().ToLowerInvariant();
            (string Name, int AmountNgn, double Credits) plan;
            if (tierId == "custom")
            {
                if (body.CustomCredits is null || body.CustomCredits.Value < 5000)
                    return Results.BadRequest(new { error = "Minimum custom top-up is 5,000 credits (₦5,000)." });
                if (body.CustomCredits.Value > 500000)
                    return Results.BadRequest(new { error = "Maximum single custom top-up is 500,000 credits." });
                var cr = body.CustomCredits.Value;
                plan = ($"Custom Top-Up ({cr:N0} cr)", cr, cr);
            }
            else if (!PaystackPlans.TryGetValue(tierId, out plan))
            {
                return Results.BadRequest(new { error = "Invalid plan tier. Choose starter, standard, pro, or custom." });
            }

            var reference = $"ETELLY_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}_{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
            var now = DateTime.UtcNow;

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);
            await using (var ins = conn.CreateCommand())
            {
                ins.CommandText = """
                    INSERT INTO paystack_payments (reference, user_id, plan_tier, amount_ngn, credits_granted, status, created_at_utc)
                    VALUES (@ref, @uid, @tier, @amt, @cr, 'pending', @now);
                    """;
                ins.Parameters.AddWithValue("@ref", reference);
                ins.Parameters.AddWithValue("@uid", authed.UserId);
                ins.Parameters.AddWithValue("@tier", tierId);
                ins.Parameters.AddWithValue("@amt", plan.AmountNgn);
                ins.Parameters.AddWithValue("@cr", plan.Credits);
                ins.Parameters.AddWithValue("@now", now);
                await ins.ExecuteNonQueryAsync(ct);
            }

            var paystackSecret = Environment.GetEnvironmentVariable("PAYSTACK_SECRET_KEY")
                ?? config["Paystack:SecretKey"];

            if (!string.IsNullOrWhiteSpace(paystackSecret))
            {
                var client = httpFactory.CreateClient();
                client.Timeout = TimeSpan.FromSeconds(15);
                using var psReq = new HttpRequestMessage(HttpMethod.Post, "https://api.paystack.co/transaction/initialize");
                psReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", paystackSecret);
                psReq.Content = JsonContent.Create(new
                {
                    email = authed.Email,
                    amount = plan.AmountNgn * 100, // kobo
                    reference,
                    callback_url = body.CallbackUrl,
                    metadata = new
                    {
                        userId = authed.UserId,
                        planTier = tierId,
                        credits = plan.Credits,
                        cancel_action = body.CancelUrl
                    }
                });
                using var psRes = await client.SendAsync(psReq, ct);
                var raw = await psRes.Content.ReadAsStringAsync(ct);
                if (!psRes.IsSuccessStatusCode)
                    return Results.Json(new { error = "Paystack initialization failed.", detail = raw }, statusCode: StatusCodes.Status502BadGateway);

                using var doc = JsonDocument.Parse(raw);
                var authUrl = doc.RootElement.GetProperty("data").GetProperty("authorization_url").GetString();
                return Results.Ok(new
                {
                    mode = "live",
                    reference,
                    authorizationUrl = authUrl,
                    planName = plan.Name,
                    amountNgn = plan.AmountNgn,
                    credits = plan.Credits
                });
            }

            // Local sandbox checkout when PAYSTACK_SECRET_KEY is not configured yet
            return Results.Ok(new
            {
                mode = "sandbox",
                reference,
                planName = plan.Name,
                amountNgn = plan.AmountNgn,
                credits = plan.Credits
            });
        }).RequireRateLimiting("api");

        app.MapPost("/api/payments/paystack/verify", async (
            PaystackVerifyRequest body,
            UserAuthService userAuth,
            MasterKeyProvider keys,
            LicenseRepository licenseRepo,
            UnifiedLedgerRepository ledger,
            IHttpClientFactory httpFactory,
            IConfiguration config,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var reference = (body.Reference ?? "").Trim();
            if (string.IsNullOrWhiteSpace(reference))
                return Results.BadRequest(new { error = "Payment reference is required." });

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);

            string? planTier = null;
            int amountNgn = 0;
            double creditsGranted = 0;
            string? existingStatus = null;
            string? existingLicenseId = null;

            await using (var find = conn.CreateCommand())
            {
                find.CommandText = "SELECT plan_tier, amount_ngn, credits_granted, status, license_id FROM paystack_payments WHERE reference = @ref AND user_id = @uid LIMIT 1;";
                find.Parameters.AddWithValue("@ref", reference);
                find.Parameters.AddWithValue("@uid", authed.UserId);
                await using var r = await find.ExecuteReaderAsync(ct);
                if (!await r.ReadAsync(ct))
                    return Results.NotFound(new { error = "Payment reference not found." });
                planTier = r.GetString(0);
                amountNgn = r.GetInt32(1);
                creditsGranted = r.GetDouble(2);
                existingStatus = r.GetString(3);
                existingLicenseId = r.IsDBNull(4) ? null : r.GetString(4);
            }

            if (string.Equals(existingStatus, "success", StringComparison.OrdinalIgnoreCase))
            {
                var w = await ledger.EnsureAndGetWalletAsync(authed.UserId, 0, ct);
                return Results.Ok(new { ok = true, alreadyVerified = true, balance = Math.Round(w.Balance, 2), licenseId = existingLicenseId });
            }

            var paystackSecret = Environment.GetEnvironmentVariable("PAYSTACK_SECRET_KEY")
                ?? config["Paystack:SecretKey"];

            if (!string.IsNullOrWhiteSpace(paystackSecret))
            {
                var client = httpFactory.CreateClient();
                client.Timeout = TimeSpan.FromSeconds(15);
                using var psReq = new HttpRequestMessage(HttpMethod.Get, $"https://api.paystack.co/transaction/verify/{Uri.EscapeDataString(reference)}");
                psReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", paystackSecret);
                using var psRes = await client.SendAsync(psReq, ct);
                if (!psRes.IsSuccessStatusCode)
                    return Results.Json(new { error = "Paystack verification failed." }, statusCode: StatusCodes.Status402PaymentRequired);

                using var doc = JsonDocument.Parse(await psRes.Content.ReadAsStringAsync(ct));
                var psStatus = doc.RootElement.GetProperty("data").GetProperty("status").GetString();
                if (!string.Equals(psStatus, "success", StringComparison.OrdinalIgnoreCase))
                    return Results.Json(new { error = $"Paystack transaction status is '{psStatus}'." }, statusCode: StatusCodes.Status402PaymentRequired);
            }

            // Atomically credit unified wallet + auto-issue copyable signed license key!
            var creditRes = await ledger.CreditWalletAtomicAsync(
                authed.UserId,
                creditsGranted,
                "paystack_topup",
                reference,
                $"paystack:{reference}",
                JsonSerializer.Serialize(new { planTier, amountNgn }),
                ct);

            var (licenseId, signedKey) = await IssueUserLicenseAsync(
                authed.UserId,
                authed.Email,
                authed.FullName,
                planTier ?? "starter",
                creditsGranted,
                body.MachineId,
                keys,
                licenseRepo,
                $"Paystack {reference} (₦{amountNgn:N0})",
                ct);

            await using (var upd = conn.CreateCommand())
            {
                upd.CommandText = "UPDATE paystack_payments SET status = 'success', license_id = @lid, verified_at_utc = @now WHERE reference = @ref;";
                upd.Parameters.AddWithValue("@lid", licenseId);
                upd.Parameters.AddWithValue("@now", DateTime.UtcNow);
                upd.Parameters.AddWithValue("@ref", reference);
                await upd.ExecuteNonQueryAsync(ct);
            }

            return Results.Ok(new
            {
                ok = true,
                reference,
                creditsAdded = creditsGranted,
                balance = Math.Round(creditRes.BalanceAfter, 2),
                licenseId,
                signedKey
            });
        }).RequireRateLimiting("api");

        // =========================================================================
        // 4. USER USAGE ANALYTICS (Pie Chart + 7-Day Trend Graph)
        // =========================================================================
        app.MapGet("/api/user/analytics", async (
            UserAuthService userAuth,
            HttpRequest req,
            CancellationToken ct) =>
        {
            var authed = userAuth.GetAuthenticatedUser(req);
            if (authed is null) return Results.Unauthorized();

            var byFeature = new List<object>();
            var dailySpend = new List<object>();

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);

            await using (var fCmd = conn.CreateCommand())
            {
                fCmd.CommandText = """
                    SELECT feature, ROUND(SUM(ABS(amount)), 2) AS spent, COUNT(*) AS runs
                    FROM credit_transactions
                    WHERE user_id = @uid AND amount < 0
                    GROUP BY feature
                    ORDER BY spent DESC;
                    """;
                fCmd.Parameters.AddWithValue("@uid", authed.UserId);
                await using var r = await fCmd.ExecuteReaderAsync(ct);
                while (await r.ReadAsync(ct))
                {
                    byFeature.Add(new
                    {
                        feature = r.GetString(0),
                        spent = r.GetDouble(1),
                        runs = r.GetInt32(2)
                    });
                }
            }

            await using (var dCmd = conn.CreateCommand())
            {
                dCmd.CommandText = """
                    SELECT DATE_FORMAT(created_at_utc, '%Y-%m-%d') AS day_key,
                           ROUND(SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END), 2) AS spent,
                           ROUND(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 2) AS added
                    FROM credit_transactions
                    WHERE user_id = @uid AND created_at_utc >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)
                    GROUP BY day_key
                    ORDER BY day_key ASC;
                    """;
                dCmd.Parameters.AddWithValue("@uid", authed.UserId);
                await using var r = await dCmd.ExecuteReaderAsync(ct);
                while (await r.ReadAsync(ct))
                {
                    dailySpend.Add(new
                    {
                        day = r.GetString(0),
                        spent = r.GetDouble(1),
                        added = r.GetDouble(2)
                    });
                }
            }

            int cvCount = 0, simCount = 0, licenseCount = 0;
            await using (var cCmd = conn.CreateCommand())
            {
                cCmd.CommandText = """
                    SELECT
                      (SELECT COUNT(*) FROM cvs WHERE user_id = @uid),
                      (SELECT COUNT(*) FROM simulations WHERE user_id = @uid),
                      (SELECT COUNT(*) FROM licenses WHERE user_id = @uid AND status = 'active');
                    """;
                cCmd.Parameters.AddWithValue("@uid", authed.UserId);
                await using var r = await cCmd.ExecuteReaderAsync(ct);
                if (await r.ReadAsync(ct))
                {
                    cvCount = r.GetInt32(0);
                    simCount = r.GetInt32(1);
                    licenseCount = r.GetInt32(2);
                }
            }

            return Results.Ok(new { byFeature, dailySpend, cvCount, simCount, licenseCount });
        }).RequireRateLimiting("api");

        // =========================================================================
        // 5. ADMIN ANALYTICS, BAN / UNBAN, DELETE USER & END-TO-END FLOW INSPECTOR
        // =========================================================================
        app.MapGet("/api/admin/analytics", async (
            AdminAuthService adminAuth,
            HttpRequest req,
            CancellationToken ct) =>
        {
            if (!adminAuth.IsAuthorizedRequest(req)) return Results.Unauthorized();

            var byFeature = new List<object>();
            var dailyFlow = new List<object>();

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);

            await using (var fCmd = conn.CreateCommand())
            {
                fCmd.CommandText = """
                    SELECT feature, ROUND(SUM(ABS(amount)), 2) AS spent, COUNT(*) AS events
                    FROM credit_transactions
                    WHERE amount < 0
                    GROUP BY feature
                    ORDER BY spent DESC;
                    """;
                await using var r = await fCmd.ExecuteReaderAsync(ct);
                while (await r.ReadAsync(ct))
                    byFeature.Add(new { feature = r.GetString(0), spent = r.GetDouble(1), events = r.GetInt32(2) });
            }

            await using (var dCmd = conn.CreateCommand())
            {
                dCmd.CommandText = """
                    SELECT DATE_FORMAT(created_at_utc, '%Y-%m-%d') AS day_key,
                           ROUND(SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END), 2) AS spent,
                           ROUND(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 2) AS credited,
                           COUNT(*) AS events
                    FROM credit_transactions
                    WHERE created_at_utc >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)
                    GROUP BY day_key
                    ORDER BY day_key ASC;
                    """;
                await using var r = await dCmd.ExecuteReaderAsync(ct);
                while (await r.ReadAsync(ct))
                    dailyFlow.Add(new { day = r.GetString(0), spent = r.GetDouble(1), credited = r.GetDouble(2), events = r.GetInt32(3) });
            }

            int bannedUsers = 0, totalCvs = 0, totalSimulations = 0, paidOrders = 0;
            double totalRevenueNgn = 0, totalSpentCredits = 0;
            await using (var kCmd = conn.CreateCommand())
            {
                kCmd.CommandText = """
                    SELECT
                      (SELECT COUNT(*) FROM users WHERE status = 'banned'),
                      (SELECT COUNT(*) FROM cvs),
                      (SELECT COUNT(*) FROM simulations),
                      (SELECT COUNT(*) FROM paystack_payments WHERE status = 'success'),
                      (SELECT COALESCE(SUM(amount_ngn), 0) FROM paystack_payments WHERE status = 'success'),
                      (SELECT COALESCE(SUM(ABS(amount)), 0) FROM credit_transactions WHERE amount < 0);
                    """;
                await using var r = await kCmd.ExecuteReaderAsync(ct);
                if (await r.ReadAsync(ct))
                {
                    bannedUsers = r.GetInt32(0);
                    totalCvs = r.GetInt32(1);
                    totalSimulations = r.GetInt32(2);
                    paidOrders = r.GetInt32(3);
                    totalRevenueNgn = r.GetDouble(4);
                    totalSpentCredits = r.GetDouble(5);
                }
            }

            return Results.Ok(new
            {
                byFeature,
                dailyFlow,
                kpis = new { bannedUsers, totalCvs, totalSimulations, paidOrders, totalRevenueNgn, totalSpentCredits }
            });
        }).RequireRateLimiting("api");

        app.MapPost("/api/admin/users/{userId}/ban", async (
            string userId,
            AdminBanUserRequest body,
            AdminAuthService adminAuth,
            HttpRequest req,
            CancellationToken ct) =>
        {
            if (!adminAuth.IsAuthorizedRequest(req)) return Results.Unauthorized();
            var nextStatus = body.Banned ? "banned" : "active";

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);

            await using (var upd = conn.CreateCommand())
            {
                upd.CommandText = "UPDATE users SET status = @st, updated_at_utc = @now WHERE id = @uid;";
                upd.Parameters.AddWithValue("@st", nextStatus);
                upd.Parameters.AddWithValue("@now", DateTime.UtcNow);
                upd.Parameters.AddWithValue("@uid", userId);
                if (await upd.ExecuteNonQueryAsync(ct) == 0)
                    return Results.NotFound(new { error = "User not found." });
            }

            if (body.Banned)
            {
                await using var revTok = conn.CreateCommand();
                revTok.CommandText = "UPDATE refresh_tokens SET revoked = 1 WHERE user_id = @uid;";
                revTok.Parameters.AddWithValue("@uid", userId);
                await revTok.ExecuteNonQueryAsync(ct);
            }

            await using (var log = conn.CreateCommand())
            {
                log.CommandText = "INSERT INTO audit_logs (actor, action, target_id, details, created_at_utc) VALUES ('admin', @act, @tid, @det, @now);";
                log.Parameters.AddWithValue("@act", body.Banned ? "BAN_USER" : "UNBAN_USER");
                log.Parameters.AddWithValue("@tid", userId);
                log.Parameters.AddWithValue("@det", body.Reason ?? nextStatus);
                log.Parameters.AddWithValue("@now", DateTime.UtcNow);
                await log.ExecuteNonQueryAsync(ct);
            }

            return Results.Ok(new { ok = true, userId, status = nextStatus });
        }).RequireRateLimiting("api");

        app.MapDelete("/api/admin/users/{userId}", async (
            string userId,
            AdminAuthService adminAuth,
            HttpRequest req,
            CancellationToken ct) =>
        {
            if (!adminAuth.IsAuthorizedRequest(req)) return Results.Unauthorized();

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);
            await using (var del = conn.CreateCommand())
            {
                del.CommandText = "DELETE FROM users WHERE id = @uid;";
                del.Parameters.AddWithValue("@uid", userId);
                if (await del.ExecuteNonQueryAsync(ct) == 0)
                    return Results.NotFound(new { error = "User not found." });
            }

            await using (var log = conn.CreateCommand())
            {
                log.CommandText = "INSERT INTO audit_logs (actor, action, target_id, details, created_at_utc) VALUES ('admin', 'DELETE_USER', @tid, 'Deleted user and cascaded records', @now);";
                log.Parameters.AddWithValue("@tid", userId);
                log.Parameters.AddWithValue("@now", DateTime.UtcNow);
                await log.ExecuteNonQueryAsync(ct);
            }

            return Results.Ok(new { ok = true, userId, deleted = true });
        }).RequireRateLimiting("api");

        // Complete End-to-End User Activity Flow Inspector for Admin
        app.MapGet("/api/admin/users/{userId}/activity", async (
            string userId,
            AdminAuthService adminAuth,
            UnifiedLedgerRepository ledger,
            HttpRequest req,
            CancellationToken ct) =>
        {
            if (!adminAuth.IsAuthorizedRequest(req)) return Results.Unauthorized();

            await using var conn = new MySqlConnection(connStr);
            await conn.OpenAsync(ct);

            object? profile = null;
            await using (var uCmd = conn.CreateCommand())
            {
                uCmd.CommandText = "SELECT id, email, full_name, role, status, created_at_utc FROM users WHERE id = @uid LIMIT 1;";
                uCmd.Parameters.AddWithValue("@uid", userId);
                await using var r = await uCmd.ExecuteReaderAsync(ct);
                if (!await r.ReadAsync(ct)) return Results.NotFound(new { error = "User not found." });
                profile = new
                {
                    id = r.GetString(0),
                    email = r.GetString(1),
                    fullName = r.GetString(2),
                    role = r.GetString(3),
                    status = r.GetString(4),
                    createdAtUtc = r.GetDateTime(5)
                };
            }

            var wallet = await ledger.EnsureAndGetWalletAsync(userId, 0, ct);
            var transactions = await ledger.GetTransactionsAsync(userId, 100, ct);
            var cvs = await ledger.ListCvsAsync(userId, ct);
            var simulations = await ledger.ListSimulationsAsync(userId, ct);

            var payments = new List<object>();
            await using (var pCmd = conn.CreateCommand())
            {
                pCmd.CommandText = "SELECT reference, plan_tier, amount_ngn, credits_granted, status, created_at_utc FROM paystack_payments WHERE user_id = @uid ORDER BY created_at_utc DESC LIMIT 30;";
                pCmd.Parameters.AddWithValue("@uid", userId);
                await using var r = await pCmd.ExecuteReaderAsync(ct);
                while (await r.ReadAsync(ct))
                {
                    payments.Add(new
                    {
                        reference = r.GetString(0),
                        planTier = r.GetString(1),
                        amountNgn = r.GetInt32(2),
                        creditsGranted = r.GetDouble(3),
                        status = r.GetString(4),
                        createdAtUtc = r.GetDateTime(5)
                    });
                }
            }

            var devices = new List<object>();
            await using (var dCmd = conn.CreateCommand())
            {
                dCmd.CommandText = """
                    SELECT 'desktop' AS platform, la.machine_id, la.last_seen_utc
                    FROM license_activations la
                    JOIN licenses l ON l.license_id = la.license_id
                    WHERE l.user_id = @uid
                    UNION ALL
                    SELECT 'chrome_extension' AS platform, ec.client_instance_id, ec.last_seen_utc
                    FROM extension_clients ec
                    WHERE ec.user_id = @uid
                    ORDER BY last_seen_utc DESC;
                    """;
                dCmd.Parameters.AddWithValue("@uid", userId);
                await using var r = await dCmd.ExecuteReaderAsync(ct);
                while (await r.ReadAsync(ct))
                    devices.Add(new { platform = r.GetString(0), deviceId = r.GetString(1), lastSeenUtc = r.GetDateTime(2) });
            }

            return Results.Ok(new
            {
                profile,
                wallet = new { balance = Math.Round(wallet.Balance, 2), lifetimeSpent = Math.Round(wallet.LifetimeSpent, 2) },
                payments,
                devices,
                cvs = cvs.Select(c => new { c.Id, c.Title, c.AtsScore, c.CreatedAtUtc }),
                simulations = simulations.Select(s => new { s.Id, s.Mode, s.Difficulty, s.OverallScore, s.DurationSec, s.Status, s.CreatedAtUtc }),
                transactions
            });
        }).RequireRateLimiting("api");
    }

    private static async Task<(string LicenseId, string SignedKey)> IssueUserLicenseAsync(
        string userId,
        string email,
        string fullName,
        string planTier,
        double credits,
        string? machineId,
        MasterKeyProvider keys,
        LicenseRepository licenseRepo,
        string notes,
        CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var licenseId = $"lic_{Guid.NewGuid():N}"[..20];
        var payload = new LicensePayload(
            LicenseId: licenseId,
            UserId: userId,
            Email: email,
            UserName: fullName,
            Role: "user",
            PlanTier: planTier,
            Credits: credits,
            ValidFromUtc: now.AddMinutes(-2),
            ExpiresAtUtc: now.AddDays(3650),
            MachineId: string.IsNullOrWhiteSpace(machineId) ? null : machineId.Trim().ToUpperInvariant());

        var signedKey = LicenseCryptoService.SignLicense(payload, keys.PrivateKeyPem);
        await licenseRepo.SaveIssuedLicenseAsync(
            licenseId,
            userId,
            planTier,
            credits,
            payload.MachineId,
            payload.ValidFromUtc,
            payload.ExpiresAtUtc,
            signedKey,
            notes,
            ct);

        return (licenseId, signedKey);
    }

    private static string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return $"{Convert.ToBase64String(salt)}.{Convert.ToBase64String(hash)}";
    }

    private static bool VerifyPassword(string password, string stored)
    {
        var parts = stored.Split('.');
        if (parts.Length != 2) return false;
        try
        {
            var salt = Convert.FromBase64String(parts[0]);
            var expected = Convert.FromBase64String(parts[1]);
            var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, 100_000, HashAlgorithmName.SHA256, 32);
            return CryptographicOperations.FixedTimeEquals(expected, actual);
        }
        catch
        {
            return false;
        }
    }
}

public sealed record RegisterUserRequest(string Email, string? FullName, string Password, string? MachineId = null);
public sealed record LoginUserRequest(string Email, string Password);
public sealed record GenerateUserKeyRequest(string? MachineId = null, string? KeyName = null);
public sealed record RenameUserKeyRequest(string KeyName);
public sealed record PaystackInitRequest(string PlanTier, string? CallbackUrl = null, int? CustomCredits = null, string? CancelUrl = null);
public sealed record PaystackVerifyRequest(string Reference, string? MachineId = null);
public sealed record AdminBanUserRequest(bool Banned, string? Reason = null);
