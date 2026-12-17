using EtellyAI.Api.Services;
using EtellyAI.Core.Models;
using EtellyAI.Core.Security;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(opts =>
{
    opts.AddDefaultPolicy(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});
builder.Services.AddSingleton<MasterKeyProvider>();
builder.Services.AddSingleton<LicenseRepository>();

var app = builder.Build();
app.UseCors();

// Serve the built Next.js static export (website/out/) directly at / and /admin/.
var websiteOutPath = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, "..", "..", "website", "out"));
if (Directory.Exists(websiteOutPath))
{
    var fileProvider = new PhysicalFileProvider(websiteOutPath);
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = fileProvider });
    app.UseStaticFiles(new StaticFileOptions { FileProvider = fileProvider });
}

var repo = app.Services.GetRequiredService<LicenseRepository>();
var keys = app.Services.GetRequiredService<MasterKeyProvider>();

try
{
    await repo.InitializeDatabaseAsync();
    app.Logger.LogInformation("Laragon/MySQL database 'etellyai' initialized successfully.");
}
catch (Exception ex)
{
    app.Logger.LogError(ex, "Could not initialize MySQL database on startup. Verify Laragon MySQL is running on 127.0.0.1:3306.");
}

var adminUsername = Environment.GetEnvironmentVariable("ETELLY_ADMIN_USERNAME")
    ?? app.Configuration["Admin:Username"]
    ?? "admin";

var adminPassword = Environment.GetEnvironmentVariable("ETELLY_ADMIN_PASSWORD")
    ?? app.Configuration["Admin:Password"]
    ?? "admin";

var adminApiKey = Environment.GetEnvironmentVariable("ETELLY_ADMIN_API_KEY")
    ?? app.Configuration["Admin:ApiKey"]
    ?? "etelly-local-admin-2026";

bool IsAdmin(HttpRequest req) =>
    req.Headers.TryGetValue("X-Admin-Key", out var provided) &&
    string.Equals(provided.ToString().Trim(), adminApiKey, StringComparison.Ordinal);

app.MapPost("/api/admin/login", (AdminLoginRequest body) =>
{
    var userOk = string.Equals(body.Username?.Trim(), adminUsername, StringComparison.OrdinalIgnoreCase);
    var passOk = string.Equals(body.Password, adminPassword, StringComparison.Ordinal);
    if (!userOk || !passOk)
        return Results.Unauthorized();

    return Results.Ok(new { ok = true, username = adminUsername, adminKey = adminApiKey });
});

app.MapGet("/api/health", async (CancellationToken ct) =>
{
    var dbOk = await repo.CheckHealthAsync(ct);
    return Results.Ok(new
    {
        status = dbOk ? "ok" : "degraded",
        mysqlConnected = dbOk,
        timestampUtc = DateTimeOffset.UtcNow
    });
});

app.MapGet("/api/public-key", () => Results.Ok(new { publicKeyPem = keys.PublicKeyPem }));

app.MapGet("/api/admin/stats", async (HttpRequest req, CancellationToken ct) =>
{
    if (!IsAdmin(req)) return Results.Unauthorized();
    return Results.Ok(await repo.GetStatsAsync(ct));
});

app.MapGet("/api/admin/users", async (HttpRequest req, CancellationToken ct) =>
{
    if (!IsAdmin(req)) return Results.Unauthorized();
    return Results.Ok(await repo.ListUsersAsync(ct));
});

app.MapPost("/api/admin/users", async (HttpRequest req, UpsertUserRequest body, CancellationToken ct) =>
{
    if (!IsAdmin(req)) return Results.Unauthorized();
    if (string.IsNullOrWhiteSpace(body.Email))
        return Results.BadRequest(new { error = "Email is required." });

    var user = await repo.UpsertUserAsync(body.Email, body.FullName ?? string.Empty, body.Role ?? "user", ct);
    return Results.Ok(user);
});

app.MapGet("/api/admin/licenses", async (HttpRequest req, CancellationToken ct) =>
{
    if (!IsAdmin(req)) return Results.Unauthorized();
    return Results.Ok(await repo.ListLicensesAsync(ct));
});

app.MapPost("/api/admin/licenses/issue", async (HttpRequest req, IssueLicenseRequest body, CancellationToken ct) =>
{
    if (!IsAdmin(req)) return Results.Unauthorized();
    if (string.IsNullOrWhiteSpace(body.Email))
        return Results.BadRequest(new { error = "User email is required." });
    if (string.IsNullOrWhiteSpace(body.MachineId) || string.Equals(body.MachineId.Trim(), "*", StringComparison.Ordinal))
        return Results.BadRequest(new { error = "Machine ID (HWID-XXXX-XXXX) is required." });

    var tier = PlanTierDefinition.GetById(body.PlanTier ?? "starter");
    var credits = body.Credits is > 0 ? body.Credits.Value : tier.Credits;
    var validDays = body.ValidDays is > 0 ? body.ValidDays.Value : 3650;
    var now = DateTimeOffset.UtcNow;

    var user = await repo.UpsertUserAsync(body.Email, body.FullName ?? string.Empty, body.Role ?? "user", ct);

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
        MachineId: string.IsNullOrWhiteSpace(body.MachineId) ? null : body.MachineId.Trim().ToUpperInvariant());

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
        body.Notes,
        ct);

    return Results.Ok(new
    {
        licenseId,
        signedKey,
        user,
        payload
    });
});

app.MapPost("/api/admin/licenses/{licenseId}/revoke", async (HttpRequest req, string licenseId, CancellationToken ct) =>
{
    if (!IsAdmin(req)) return Results.Unauthorized();
    var ok = await repo.RevokeLicenseAsync(licenseId, ct);
    return ok ? Results.Ok(new { ok = true, licenseId, status = "revoked" }) : Results.NotFound(new { error = "License not found." });
});

app.MapPost("/api/licenses/verify-preview", (VerifyPreviewRequest body) =>
{
    var res = LicenseCryptoService.VerifyLicense(body.LicenseKey, keys.PublicKeyPem, body.MachineId);
    return Results.Ok(new
    {
        isValid = res.IsValid,
        status = res.Status.ToString(),
        message = res.Message,
        payload = res.Payload
    });
});

app.MapPost("/api/licenses/sync", async (LicenseSyncRequest body, CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(body.LicenseId))
        return Results.BadRequest(new { error = "licenseId is required." });

    var (found, status) = await repo.RecordActivationSyncAsync(
        body.LicenseId,
        body.MachineId ?? "UNKNOWN",
        body.AppVersion ?? "1.0",
        body.CreditsRemaining,
        ct);

    return Results.Ok(new { found, status });
});

app.Run();

public sealed record AdminLoginRequest(string? Username, string? Password);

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
