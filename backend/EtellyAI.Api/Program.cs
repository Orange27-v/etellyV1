using System.Text.RegularExpressions;
using System.Threading.RateLimiting;
using EtellyAI.Api.Services;
using EtellyAI.Core.Models;
using EtellyAI.Core.Security;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

// Enforce tight request body cap (64 KB) to block payload-flooding DoS.
builder.WebHost.ConfigureKestrel(opts =>
{
    opts.Limits.MaxRequestBodySize = 64 * 1024;
    opts.AddServerHeader = false;
});

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:3000", "http://127.0.0.1:3000", "http://127.0.0.1:5000", "http://localhost:5000"];

builder.Services.AddCors(opts =>
{
    opts.AddDefaultPolicy(policy =>
        policy.WithOrigins(allowedOrigins)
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

// Security headers middleware.
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    ctx.Response.Headers["Referrer-Policy"] = "no-referrer";
    ctx.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    ctx.Response.Headers["X-Permitted-Cross-Domain-Policies"] = "none";
    await next();
});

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
