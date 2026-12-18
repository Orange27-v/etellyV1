using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace EtellyAI.Api.Services;

public sealed record AuthenticatedUser(
    string UserId,
    string Email,
    string FullName,
    string ClientType,
    string? LicenseId = null);

public sealed record GoogleTokenInfo(
    string Sub,
    string Email,
    bool EmailVerified,
    string Name,
    string Picture);

/// <summary>
/// Issues and verifies compact HMAC-SHA256 JWT access tokens (15m TTL),
/// PKCE S256 challenges, HttpOnly web cookies, and Google OAuth 2.0 ID Tokens.
/// </summary>
public sealed class UserAuthService
{
    public const string UserSessionCookieName = "etelly_user_session";
    private readonly byte[] _jwtSecret;
    private readonly string _googleClientId;

    public UserAuthService(IConfiguration config, IWebHostEnvironment env)
    {
        var configured = Environment.GetEnvironmentVariable("ETELLY_USER_JWT_SECRET")
            ?? config["UserAuth:JwtSecret"];

        if (string.IsNullOrWhiteSpace(configured))
        {
            var secretFile = Path.Combine(env.ContentRootPath, "secrets", "user_jwt.secret");
            Directory.CreateDirectory(Path.GetDirectoryName(secretFile)!);
            if (File.Exists(secretFile))
            {
                configured = File.ReadAllText(secretFile).Trim();
            }
            else
            {
                configured = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
                File.WriteAllText(secretFile, configured);
            }
        }

        _jwtSecret = SHA256.HashData(Encoding.UTF8.GetBytes(configured));
        _googleClientId = Environment.GetEnvironmentVariable("GOOGLE_CLIENT_ID")
            ?? config["GoogleAuth:ClientId"]
            ?? string.Empty;
    }

    public string GoogleClientId => _googleClientId;

    public string IssueAccessToken(string userId, string email, string fullName, string clientType, string? licenseId = null, TimeSpan? ttl = null)
    {
        var headerJson = """{"alg":"HS256","typ":"JWT"}""";
        var exp = DateTimeOffset.UtcNow.Add(ttl ?? TimeSpan.FromMinutes(15)).ToUnixTimeSeconds();
        var payloadJson = JsonSerializer.Serialize(new
        {
            sub = userId,
            email,
            name = fullName,
            ct = clientType,
            lic = licenseId,
            exp
        });

        var headerB64 = ToBase64Url(Encoding.UTF8.GetBytes(headerJson));
        var payloadB64 = ToBase64Url(Encoding.UTF8.GetBytes(payloadJson));
        var signingInput = $"{headerB64}.{payloadB64}";
        var sig = ComputeHmac(signingInput);
        return $"{signingInput}.{ToBase64Url(sig)}";
    }

    public AuthenticatedUser? ValidateAccessToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;
        var parts = token.Trim().Split('.');
        if (parts.Length != 3) return null;

        try
        {
            var signingInput = $"{parts[0]}.{parts[1]}";
            var expectedSig = ComputeHmac(signingInput);
            var providedSig = FromBase64Url(parts[2]);
            if (expectedSig.Length != providedSig.Length ||
                !CryptographicOperations.FixedTimeEquals(expectedSig, providedSig))
                return null;

            var payloadBytes = FromBase64Url(parts[1]);
            using var doc = JsonDocument.Parse(payloadBytes);
            var root = doc.RootElement;
            var exp = root.GetProperty("exp").GetInt64();
            if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > exp)
                return null;

            var userId = root.GetProperty("sub").GetString();
            if (string.IsNullOrWhiteSpace(userId)) return null;

            var email = root.TryGetProperty("email", out var em) ? em.GetString() ?? "" : "";
            var name = root.TryGetProperty("name", out var nm) ? nm.GetString() ?? "" : "";
            var clientType = root.TryGetProperty("ct", out var ct) ? ct.GetString() ?? "web" : "web";
            var licenseId = root.TryGetProperty("lic", out var lic) ? lic.GetString() : null;
            return new AuthenticatedUser(userId, email, name, clientType, licenseId);
        }
        catch
        {
            return null;
        }
    }

    public AuthenticatedUser? GetAuthenticatedUser(HttpRequest req)
    {
        var authHeader = req.Headers.Authorization.ToString();
        if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            var bearer = authHeader["Bearer ".Length..].Trim();
            var user = ValidateAccessToken(bearer);
            if (user is not null) return user;
        }

        if (req.Query.TryGetValue("token", out var qToken) && !string.IsNullOrWhiteSpace(qToken))
        {
            var user = ValidateAccessToken(qToken.ToString());
            if (user is not null) return user;
        }

        if (req.Cookies.TryGetValue(UserSessionCookieName, out var cookieToken))
            return ValidateAccessToken(cookieToken);

        return null;
    }

    public void AppendWebSessionCookie(HttpRequest req, HttpResponse res, string accessToken)
    {
        res.Cookies.Append(UserSessionCookieName, accessToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = req.IsHttps,
            SameSite = SameSiteMode.Lax,
            Expires = DateTimeOffset.UtcNow.AddDays(7),
            Path = "/api",
            IsEssential = true
        });
    }

    public void ClearWebSessionCookie(HttpRequest req, HttpResponse res)
    {
        res.Cookies.Delete(UserSessionCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = req.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/api"
        });
    }

    public static string GenerateSecureToken(int bytes = 32)
        => ToBase64Url(RandomNumberGenerator.GetBytes(bytes));

    public static string HashToken(string raw)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw))).ToLowerInvariant();

    public static bool VerifyPkceS256(string codeVerifier, string expectedChallenge)
    {
        if (string.IsNullOrWhiteSpace(codeVerifier) || string.IsNullOrWhiteSpace(expectedChallenge))
            return false;
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(codeVerifier.Trim()));
        var computed = ToBase64Url(hash);
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(computed),
            Encoding.UTF8.GetBytes(expectedChallenge.Trim()));
    }

    public async Task<GoogleTokenInfo?> VerifyGoogleIdTokenAsync(string idToken, IHttpClientFactory httpFactory, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(idToken)) return null;
        try
        {
            var client = httpFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(10);
            var url = $"https://oauth2.googleapis.com/tokeninfo?id_token={Uri.EscapeDataString(idToken.Trim())}";
            using var res = await client.GetAsync(url, ct);
            if (!res.IsSuccessStatusCode) return null;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            var root = doc.RootElement;

            var sub = root.TryGetProperty("sub", out var subEl) ? subEl.GetString() : null;
            var email = root.TryGetProperty("email", out var emEl) ? emEl.GetString() : null;
            var verifiedStr = root.TryGetProperty("email_verified", out var evEl) ? evEl.ToString() : "false";
            var emailVerified = string.Equals(verifiedStr, "true", StringComparison.OrdinalIgnoreCase);
            var aud = root.TryGetProperty("aud", out var audEl) ? audEl.GetString() : null;

            if (string.IsNullOrWhiteSpace(sub) || string.IsNullOrWhiteSpace(email) || !emailVerified)
                return null;

            if (!string.IsNullOrWhiteSpace(_googleClientId) &&
                !string.Equals(aud, _googleClientId, StringComparison.Ordinal))
                return null;

            var name = root.TryGetProperty("name", out var nmEl) ? nmEl.GetString() ?? email.Split('@')[0] : email.Split('@')[0];
            var picture = root.TryGetProperty("picture", out var picEl) ? picEl.GetString() ?? "" : "";
            return new GoogleTokenInfo(sub, email.Trim().ToLowerInvariant(), true, name, picture);
        }
        catch
        {
            return null;
        }
    }

    private byte[] ComputeHmac(string data)
    {
        using var hmac = new HMACSHA256(_jwtSecret);
        return hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
    }

    private static string ToBase64Url(byte[] bytes)
        => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] FromBase64Url(string s)
    {
        var padded = s.Replace('-', '+').Replace('_', '/');
        padded += (padded.Length % 4) switch { 2 => "==", 3 => "=", _ => "" };
        return Convert.FromBase64String(padded);
    }
}
