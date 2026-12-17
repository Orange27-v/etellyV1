using System.Security.Cryptography;
using System.Text;

namespace EtellyAI.Api.Services;

/// <summary>
/// Handles PBKDF2-SHA256 admin password hashing/verification (constant-time)
/// and HMAC-SHA256 signed HttpOnly session cookies.
/// </summary>
public sealed class AdminAuthService
{
    public const string SessionCookieName = "etelly_admin_session";
    private const int Pbkdf2Iterations = 100_000;
    private static readonly TimeSpan SessionLifetime = TimeSpan.FromHours(8);

    private readonly string _username;
    private readonly byte[] _passwordSalt;
    private readonly byte[] _passwordHash;
    private readonly byte[] _cookieSigningKey;
    private readonly string? _adminApiKey;

    public AdminAuthService(IConfiguration config)
    {
        _username = Environment.GetEnvironmentVariable("ETELLY_ADMIN_USERNAME")
            ?? config["Admin:Username"]
            ?? "admin";

        _adminApiKey = Environment.GetEnvironmentVariable("ETELLY_ADMIN_API_KEY")
            ?? config["Admin:ApiKey"];

        var secretSeed = Environment.GetEnvironmentVariable("ETELLY_SESSION_SECRET")
            ?? config["Admin:SessionSecret"]
            ?? Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        _cookieSigningKey = SHA256.HashData(Encoding.UTF8.GetBytes($"ETELLY-COOKIE-KEY-V1|{secretSeed}"));

        // Support pre-hashed PBKDF2 password via env/config ("<base64Salt>.<base64Hash>"),
        // or hash the configured dev password at startup in memory so plaintext is never compared.
        var preHashed = Environment.GetEnvironmentVariable("ETELLY_ADMIN_PASSWORD_HASH")
            ?? config["Admin:PasswordHash"];

        if (!string.IsNullOrWhiteSpace(preHashed) && preHashed.Contains('.'))
        {
            var parts = preHashed.Split('.', 2);
            _passwordSalt = Convert.FromBase64String(parts[0]);
            _passwordHash = Convert.FromBase64String(parts[1]);
        }
        else
        {
            var plain = Environment.GetEnvironmentVariable("ETELLY_ADMIN_PASSWORD")
                ?? config["Admin:Password"]
                ?? string.Empty;
            _passwordSalt = RandomNumberGenerator.GetBytes(16);
            _passwordHash = HashPassword(plain, _passwordSalt);
        }
    }

    public static byte[] HashPassword(string password, byte[] salt) =>
        Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password ?? string.Empty),
            salt,
            Pbkdf2Iterations,
            HashAlgorithmName.SHA256,
            32);

    public bool VerifyCredentials(string? username, string? password)
    {
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password))
            return false;

        var userBytes = Encoding.UTF8.GetBytes(username.Trim().ToLowerInvariant());
        var expectedUserBytes = Encoding.UTF8.GetBytes(_username.Trim().ToLowerInvariant());
        var userMatch = userBytes.Length == expectedUserBytes.Length &&
                        CryptographicOperations.FixedTimeEquals(userBytes, expectedUserBytes);

        var candidateHash = HashPassword(password, _passwordSalt);
        var passMatch = CryptographicOperations.FixedTimeEquals(candidateHash, _passwordHash);
        return userMatch && passMatch;
    }

    public string IssueSessionToken()
    {
        var exp = DateTimeOffset.UtcNow.Add(SessionLifetime).ToUnixTimeSeconds();
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(12));
        var payload = $"{_username}|{exp}|{nonce}";
        var payloadB64 = ToBase64Url(Encoding.UTF8.GetBytes(payload));
        var sig = ComputeHmac(payloadB64);
        return $"{payloadB64}.{sig}";
    }

    public bool ValidateSessionToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return false;
        var dot = token.IndexOf('.');
        if (dot <= 0 || dot == token.Length - 1) return false;

        var payloadB64 = token[..dot];
        var sig = token[(dot + 1)..];
        var expectedSig = ComputeHmac(payloadB64);

        var sigBytes = Encoding.UTF8.GetBytes(sig);
        var expSigBytes = Encoding.UTF8.GetBytes(expectedSig);
        if (sigBytes.Length != expSigBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(sigBytes, expSigBytes))
            return false;

        try
        {
            var payload = Encoding.UTF8.GetString(FromBase64Url(payloadB64));
            var parts = payload.Split('|');
            if (parts.Length != 3) return false;
            if (!long.TryParse(parts[1], out var expUnix)) return false;
            return DateTimeOffset.UtcNow.ToUnixTimeSeconds() <= expUnix;
        }
        catch
        {
            return false;
        }
    }

    public bool IsAuthorizedRequest(HttpRequest req)
    {
        if (req.Cookies.TryGetValue(SessionCookieName, out var cookieVal) &&
            ValidateSessionToken(cookieVal))
        {
            return true;
        }

        if (!string.IsNullOrWhiteSpace(_adminApiKey) &&
            req.Headers.TryGetValue("X-Admin-Key", out var provided))
        {
            var a = Encoding.UTF8.GetBytes(provided.ToString().Trim());
            var b = Encoding.UTF8.GetBytes(_adminApiKey);
            return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
        }

        return false;
    }

    public void AppendSessionCookie(HttpResponse res, IWebHostEnvironment env)
    {
        var token = IssueSessionToken();
        res.Cookies.Append(SessionCookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = !env.IsDevelopment(),
            SameSite = env.IsDevelopment() ? SameSiteMode.Lax : SameSiteMode.Strict,
            Path = "/api/admin",
            MaxAge = SessionLifetime,
            IsEssential = true
        });
    }

    public void ClearSessionCookie(HttpResponse res, IWebHostEnvironment env)
    {
        res.Cookies.Delete(SessionCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = !env.IsDevelopment(),
            SameSite = env.IsDevelopment() ? SameSiteMode.Lax : SameSiteMode.Strict,
            Path = "/api/admin"
        });
    }

    private string ComputeHmac(string data)
    {
        using var hmac = new HMACSHA256(_cookieSigningKey);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        return ToBase64Url(hash);
    }

    private static string ToBase64Url(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] FromBase64Url(string input)
    {
        var s = input.Replace('-', '+').Replace('_', '/');
        var pad = (4 - (s.Length % 4)) % 4;
        if (pad > 0) s += new string('=', pad);
        return Convert.FromBase64String(s);
    }
}
