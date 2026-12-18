using System.Text.RegularExpressions;
using System.Threading.RateLimiting;
using EtellyAI.Api.Services;
using EtellyAI.Core.Models;
using EtellyAI.Core.Security;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

// Ensure local gitignored dev config loads even if dotnet run is invoked without --launch-profile.
builder.Configuration.AddJsonFile("appsettings.Development.json", optional: true, reloadOnChange: true);

// Allow up to 10 MB for CV uploads and screenshot-to-AI payloads while blocking DoS floods.
builder.WebHost.ConfigureKestrel(opts =>
{
    opts.Limits.MaxRequestBodySize = 10 * 1024 * 1024;
    opts.AddServerHeader = false;
});

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:3000", "http://127.0.0.1:3000", "http://127.0.0.1:5000", "http://localhost:5000"];

builder.Services.AddCors(opts =>
{
    opts.AddDefaultPolicy(policy =>
        policy.SetIsOriginAllowed(origin =>
                allowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase) ||
                origin.StartsWith("chrome-extension://", StringComparison.OrdinalIgnoreCase))
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
});

// Rate limiting: 5 login attempts/min per IP + 60 API req/min per IP.
builder.Services.AddRateLimiter(opts =>
{
    opts.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    opts.AddPolicy("login", ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    opts.AddPolicy("api", ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

builder.Services.AddSingleton<MasterKeyProvider>();
builder.Services.AddSingleton<LicenseRepository>();
builder.Services.AddSingleton<AdminAuthService>();
builder.Services.AddSingleton<UserAuthService>();
builder.Services.AddSingleton<WalletSyncHub>();
builder.Services.AddSingleton<UnifiedLedgerRepository>();
builder.Services.AddHttpClient("openrouter", client =>
{
    client.BaseAddress = new Uri("https://openrouter.ai/api/v1/");
    client.Timeout = TimeSpan.FromSeconds(45);
});

var app = builder.Build();

// Global exception handler: never leak stack traces or internal DB details.
app.UseExceptionHandler(errApp =>
{
    errApp.Run(async ctx =>
    {
        ctx.Response.StatusCode = StatusCodes.Status500InternalServerError;
        ctx.Response.ContentType = "application/json";
        await ctx.Response.WriteAsJsonAsync(new { error = "Internal server error." });
    });
});

// Force HTTPS & HSTS in production (CloudPanel / reverse proxy).
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

// Security headers middleware (GSI-compatible Referrer-Policy & COOP for Google OAuth popup).
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "SAMEORIGIN";
    ctx.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    ctx.Response.Headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups";
    ctx.Response.Headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=()";
    ctx.Response.Headers["X-Permitted-Cross-Domain-Policies"] = "none";
    await next();
});

app.UseWebSockets(new WebSocketOptions { KeepAliveInterval = TimeSpan.FromSeconds(25) });
app.UseCors();
app.UseRateLimiter();

// Serve built Next.js static export (website/out/) directly at / and /admin/.
var websiteOutPath = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, "..", "..", "website", "out"));
if (Directory.Exists(websiteOutPath))
{
    var fileProvider = new PhysicalFileProvider(websiteOutPath);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = fileProvider });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = fileProvider });
}

var repo = app.Services.GetRequiredService<LicenseRepository>();
var keys = app.Services.GetRequiredService<MasterKeyProvider>();
var auth = app.Services.GetRequiredService<AdminAuthService>();

try
{
    await repo.InitializeDatabaseAsync();
    app.Logger.LogInformation("Laragon/MySQL database 'etellyai' initialized successfully.");
}
catch (Exception ex)
{
    app.Logger.LogError(ex, "Could not initialize MySQL database on startup. Verify Laragon MySQL is running on 127.0.0.1:3306.");
}

var emailRegex = new Regex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.Compiled);
var hwidRegex = new Regex(@"^[A-Z0-9-]{4,40}$", RegexOptions.Compiled);

app.MapGet("/api/health", async (CancellationToken ct) =>
{
    var dbOk = await repo.CheckHealthAsync(ct);
    return Results.Ok(new { status = dbOk ? "ok" : "degraded", mysqlConnected = dbOk });
}).RequireRateLimiting("api");

app.MapGet("/api/public-key", () => Results.Ok(new { publicKeyPem = keys.PublicKeyPem }))
   .RequireRateLimiting("api");

app.MapPost("/api/admin/login", (AdminLoginRequest body, HttpRequest req, HttpResponse res) =>
{
    // Bot honeypot trap: real users never fill hidden `website` field.
    if (!string.IsNullOrWhiteSpace(body.Website))
        return Results.Unauthorized();

    if (!auth.VerifyCredentials(body.Username, body.Password))
        return Results.Unauthorized();

    auth.AppendSessionCookie(req, res);
    return Results.Ok(new { ok = true, username = body.Username?.Trim() });
}).RequireRateLimiting("login");

app.MapPost("/api/admin/logout", (HttpRequest req, HttpResponse res) =>
{
    auth.ClearSessionCookie(req, res);
    return Results.Ok(new { ok = true });
});

app.MapGet("/api/admin/me", (HttpRequest req) =>
    auth.IsAuthorizedRequest(req)
        ? Results.Ok(new { authenticated = true })
        : Results.Unauthorized()
).RequireRateLimiting("api");

app.MapGet("/api/admin/stats", async (HttpRequest req, CancellationToken ct) =>
{
    if (!auth.IsAuthorizedRequest(req)) return Results.Unauthorized();
    return Results.Ok(await repo.GetStatsAsync(ct));
}).RequireRateLimiting("api");

app.MapGet("/api/admin/users", async (HttpRequest req, CancellationToken ct) =>
{
    if (!auth.IsAuthorizedRequest(req)) return Results.Unauthorized();
    return Results.Ok(await repo.ListUsersAsync(ct));
}).RequireRateLimiting("api");

app.MapPost("/api/admin/users", async (HttpRequest req, UpsertUserRequest body, CancellationToken ct) =>
{
    if (!auth.IsAuthorizedRequest(req)) return Results.Unauthorized();
    var email = body.Email?.Trim() ?? string.Empty;
    if (email.Length > 190 || !emailRegex.IsMatch(email))
        return Results.BadRequest(new { error = "Valid email is required." });

    var role = string.Equals(body.Role, "admin", StringComparison.OrdinalIgnoreCase) ? "admin" : "user";
    var name = (body.FullName ?? string.Empty).Trim();
    if (name.Length > 120) name = name[..120];

    var user = await repo.UpsertUserAsync(email, name, role, ct);
    return Results.Ok(user);
}).RequireRateLimiting("api");

app.MapGet("/api/admin/licenses", async (HttpRequest req, CancellationToken ct) =>
{
    if (!auth.IsAuthorizedRequest(req)) return Results.Unauthorized();
    return Results.Ok(await repo.ListLicensesAsync(ct));
}).RequireRateLimiting("api");

app.MapPost("/api/admin/licenses/issue", async (HttpRequest req, IssueLicenseRequest body, CancellationToken ct) =>
{
    if (!auth.IsAuthorizedRequest(req)) return Results.Unauthorized();

    var email = body.Email?.Trim() ?? string.Empty;
    if (email.Length > 190 || !emailRegex.IsMatch(email))
        return Results.BadRequest(new { error = "Valid user email is required." });

    var rawHwid = body.MachineId?.Trim().ToUpperInvariant() ?? string.Empty;
    if (string.IsNullOrWhiteSpace(rawHwid) || rawHwid == "*" || !hwidRegex.IsMatch(rawHwid))
        return Results.BadRequest(new { error = "Valid Machine ID (e.g. HWID-XXXX-XXXX) is required." });

    var tier = PlanTierDefinition.GetById(body.PlanTier ?? "starter");
    var credits = body.Credits is > 0 ? Math.Clamp(body.Credits.Value, 100, 500_000) : tier.Credits;
    var validDays = body.ValidDays is > 0 ? Math.Clamp(body.ValidDays.Value, 1, 3650) : 3650;
    var role = string.Equals(body.Role, "admin", StringComparison.OrdinalIgnoreCase) ? "admin" : "user";
    var name = (body.FullName ?? string.Empty).Trim();
    if (name.Length > 120) name = name[..120];
    var notes = string.IsNullOrWhiteSpace(body.Notes) ? null : body.Notes.Trim();
    if (notes is { Length: > 500 }) notes = notes[..500];

    var now = DateTimeOffset.UtcNow;
    var user = await repo.UpsertUserAsync(email, name, role, ct);

    var licenseId = $"lic_{Guid.NewGuid():N}"[..20];
    var payload = new LicensePayload(
        LicenseId: licenseId,
        UserId: user.Id,
        Email: user.Email,
        UserName: user.FullName,
        Role: user.Role,
        PlanTier: tier.Id,
        Credits: credits,
        ValidFromUtc: now.AddMinutes(-2),
        ExpiresAtUtc: now.AddDays(validDays),
        MachineId: rawHwid);

    var signedKey = LicenseCryptoService.SignLicense(payload, keys.PrivateKeyPem);

    await repo.SaveIssuedLicenseAsync(
        licenseId,
        user.Id,
        tier.Id,
        credits,
        payload.MachineId,
        payload.ValidFromUtc,
        payload.ExpiresAtUtc,
        signedKey,
        notes,
        ct);

    return Results.Ok(new
    {
        licenseId,
        signedKey,
        user = new { user.Id, user.Email, user.FullName, user.Role }
    });
}).RequireRateLimiting("api");

app.MapPost("/api/admin/licenses/{licenseId}/revoke", async (HttpRequest req, string licenseId, CancellationToken ct) =>
{
    if (!auth.IsAuthorizedRequest(req)) return Results.Unauthorized();
    if (string.IsNullOrWhiteSpace(licenseId) || licenseId.Length > 64)
        return Results.BadRequest(new { error = "Invalid license ID." });

    var ok = await repo.RevokeLicenseAsync(licenseId.Trim(), ct);
    return ok ? Results.Ok(new { ok = true, licenseId, status = "revoked" }) : Results.NotFound(new { error = "License not found." });
}).RequireRateLimiting("api");

app.MapPost("/api/licenses/verify-preview", (VerifyPreviewRequest body) =>
{
    if (string.IsNullOrWhiteSpace(body.LicenseKey) || body.LicenseKey.Length > 4096)
        return Results.BadRequest(new { isValid = false, status = "InvalidFormat", message = "Invalid license key." });

    var res = LicenseCryptoService.VerifyLicense(body.LicenseKey, keys.PublicKeyPem, body.MachineId);
    return Results.Ok(new
    {
        isValid = res.IsValid,
        status = res.Status.ToString(),
        message = res.Message,
        payload = res.Payload is null ? null : new
        {
            res.Payload.PlanTier,
            res.Payload.Credits,
            res.Payload.ExpiresAtUtc
        }
    });
}).RequireRateLimiting("api");

app.MapPost("/api/licenses/sync", async (LicenseSyncRequest body, CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(body.LicenseId) || body.LicenseId.Length > 64)
        return Results.BadRequest(new { error = "licenseId is required." });

    var safeCredits = Math.Clamp(body.CreditsRemaining, 0, 500_000);
    var (found, status) = await repo.RecordActivationSyncAsync(
        body.LicenseId.Trim(),
        (body.MachineId ?? "UNKNOWN").Trim().ToUpperInvariant(),
        (body.AppVersion ?? "1.0").Trim(),
        safeCredits,
        ct);

    return Results.Ok(new { found, status });
}).RequireRateLimiting("api");

// Zero-Trust Signed-Key Authenticated AI Proxy:
// Even if a client binary is patched via REA/ILSpy, revoked or tampered keys receive 403
// and OpenRouter API keys never leave the server.
app.MapPost("/api/client/ai/chat", async (
    ClientAiProxyRequest body,
    IHttpClientFactory httpFactory,
    IConfiguration config,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(body.LicenseKey) || string.IsNullOrWhiteSpace(body.MachineId))
        return Results.StatusCode(StatusCodes.Status403Forbidden);

    var verified = LicenseCryptoService.VerifyLicense(body.LicenseKey, keys.PublicKeyPem, body.MachineId);
    if (!verified.IsValid || verified.Payload is null)
        return Results.Json(new { error = verified.Message }, statusCode: StatusCodes.Status403Forbidden);

    var (isActive, reason, _) = await repo.VerifyActiveLicenseInDbAsync(verified.Payload.LicenseId, body.LicenseKey, ct);
    if (!isActive)
        return Results.Json(new { error = reason }, statusCode: StatusCodes.Status403Forbidden);

    var openRouterKey = Environment.GetEnvironmentVariable("OPENROUTER_API_KEY")
        ?? config["ProviderKeys:OpenRouter"];
    if (string.IsNullOrWhiteSpace(openRouterKey))
        return Results.Json(new { error = "Server AI provider key is not configured." }, statusCode: StatusCodes.Status503ServiceUnavailable);

    var catalogItem = ModelPricingRegistry.FindCatalogItem(body.Model) ?? ModelPricingRegistry.Catalog[0];
    var model = catalogItem.UpstreamOpenRouterModel;

    var client = httpFactory.CreateClient("openrouter");
    using var upstreamReq = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
    upstreamReq.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", openRouterKey);
    upstreamReq.Headers.TryAddWithoutValidation("HTTP-Referer", "https://etelly.ai");
    upstreamReq.Headers.TryAddWithoutValidation("X-Title", "EtellyAI");
    upstreamReq.Content = JsonContent.Create(new
    {
        model,
        max_tokens = Math.Clamp(body.MaxTokens ?? 600, 64, 1500),
        messages = body.Messages
    });

    using var upstreamRes = await client.SendAsync(upstreamReq, ct);
    var text = await upstreamRes.Content.ReadAsStringAsync(ct);
    return Results.Content(text, "application/json", statusCode: (int)upstreamRes.StatusCode);
}).RequireRateLimiting("api");

// Zero-Trust Signed-Key Verification Gate for STT / Client Sessions
app.MapPost("/api/client/stt/authorize", async (ClientAuthorizeRequest body, CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(body.LicenseKey) || string.IsNullOrWhiteSpace(body.MachineId))
        return Results.StatusCode(StatusCodes.Status403Forbidden);

    var verified = LicenseCryptoService.VerifyLicense(body.LicenseKey, keys.PublicKeyPem, body.MachineId);
    if (!verified.IsValid || verified.Payload is null)
        return Results.Json(new { authorized = false, error = verified.Message }, statusCode: StatusCodes.Status403Forbidden);

    var (isActive, reason, creditsAllocated) = await repo.VerifyActiveLicenseInDbAsync(verified.Payload.LicenseId, body.LicenseKey, ct);
    if (!isActive)
        return Results.Json(new { authorized = false, error = reason }, statusCode: StatusCodes.Status403Forbidden);

    return Results.Ok(new
    {
        authorized = true,
        licenseId = verified.Payload.LicenseId,
        planTier = verified.Payload.PlanTier,
        creditsAllocated
    });
}).RequireRateLimiting("api");

app.MapUnifiedPlatformEndpoints();
app.MapDashboardAndAdminEndpoints();

app.Run();

public sealed record AdminLoginRequest(string? Username, string? Password, string? Website = null);

public sealed record UpsertUserRequest(string Email, string? FullName, string? Role);

public sealed record IssueLicenseRequest(
    string Email,
    string? FullName,
    string? Role,
    string? PlanTier,
    double? Credits,
    int? ValidDays,
    string? MachineId,
    string? Notes);

public sealed record VerifyPreviewRequest(string LicenseKey, string? MachineId);

public sealed record LicenseSyncRequest(
    string LicenseId,
    string? MachineId,
    string? AppVersion,
    double CreditsRemaining);

public sealed record ClientChatMessage(string Role, string Content);

public sealed record ClientAiProxyRequest(
    string LicenseKey,
    string MachineId,
    string? Model,
    int? MaxTokens,
    List<ClientChatMessage> Messages);

public sealed record ClientAuthorizeRequest(string LicenseKey, string MachineId);
