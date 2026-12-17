using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EtellyAI.Core.Models;

namespace EtellyAI.Core.Security;

/// <summary>
/// Asymmetric ECDSA P-256 + SHA-256 offline license signing and verification engine.
/// Produces compact copy-pasteable keys: Base64Url(UTF8(JSON Payload)).Base64Url(Signature).
/// </summary>
public static class LicenseCryptoService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = null,
        WriteIndented = false
    };

    public static LicenseKeyPair GenerateKeyPair()
    {
        using var ecdsa = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var privatePem = ecdsa.ExportPkcs8PrivateKeyPem();
        var publicPem = ecdsa.ExportSubjectPublicKeyInfoPem();
        return new LicenseKeyPair(privatePem, publicPem);
    }

    public static string SignLicense(LicensePayload payload, string privateKeyPem)
    {
        ArgumentNullException.ThrowIfNull(payload);
        if (string.IsNullOrWhiteSpace(privateKeyPem))
            throw new ArgumentException("Private key PEM is required.", nameof(privateKeyPem));

        var payloadJson = JsonSerializer.Serialize(payload, JsonOptions);
        var payloadBytes = Encoding.UTF8.GetBytes(payloadJson);

        using var ecdsa = ECDsa.Create();
        ecdsa.ImportFromPem(privateKeyPem);
        var signatureBytes = ecdsa.SignData(payloadBytes, HashAlgorithmName.SHA256);

        return $"{ToBase64Url(payloadBytes)}.{ToBase64Url(signatureBytes)}";
    }

    public static LicenseVerificationResult VerifyLicense(
        string? licenseKey,
        string publicKeyPem,
        string? currentMachineId = null,
        DateTimeOffset? nowUtc = null,
        DateTimeOffset? lastSeenUtc = null,
        IReadOnlySet<string>? redeemedLicenseIds = null)
    {
        return VerifyLicenseCore(
            licenseKey,
            ecdsa => ecdsa.ImportFromPem(publicKeyPem),
            currentMachineId,
            nowUtc,
            lastSeenUtc,
            redeemedLicenseIds);
    }

    public static LicenseVerificationResult VerifyLicenseWithDer(
        string? licenseKey,
        byte[] publicKeyDer,
        string? currentMachineId = null,
        DateTimeOffset? nowUtc = null,
        DateTimeOffset? lastSeenUtc = null,
        IReadOnlySet<string>? redeemedLicenseIds = null)
    {
        return VerifyLicenseCore(
            licenseKey,
            ecdsa => ecdsa.ImportSubjectPublicKeyInfo(publicKeyDer, out _),
            currentMachineId,
            nowUtc,
            lastSeenUtc,
            redeemedLicenseIds);
    }

    private static LicenseVerificationResult VerifyLicenseCore(
        string? licenseKey,
        Action<ECDsa> importPublicKey,
        string? currentMachineId,
        DateTimeOffset? nowUtc,
        DateTimeOffset? lastSeenUtc,
        IReadOnlySet<string>? redeemedLicenseIds)
    {
        if (string.IsNullOrWhiteSpace(licenseKey))
            return new LicenseVerificationResult(LicenseVerificationStatus.InvalidFormat, "License key is empty.");

        var trimmed = licenseKey.Trim();
        var dotIdx = trimmed.IndexOf('.');
        if (dotIdx <= 0 || dotIdx == trimmed.Length - 1 || trimmed.IndexOf('.', dotIdx + 1) >= 0)
            return new LicenseVerificationResult(LicenseVerificationStatus.InvalidFormat, "License key format must be <payload>.<signature>.");

        byte[] payloadBytes;
        byte[] signatureBytes;
        try
        {
            payloadBytes = FromBase64Url(trimmed[..dotIdx]);
            signatureBytes = FromBase64Url(trimmed[(dotIdx + 1)..]);
        }
        catch
        {
            return new LicenseVerificationResult(LicenseVerificationStatus.InvalidFormat, "License key contains invalid Base64 encoding.");
        }

        bool signatureValid;
        try
        {
            using var ecdsa = ECDsa.Create();
            importPublicKey(ecdsa);
            signatureValid = ecdsa.VerifyData(payloadBytes, signatureBytes, HashAlgorithmName.SHA256);
        }
        catch
        {
            signatureValid = false;
        }

        if (!signatureValid)
            return new LicenseVerificationResult(LicenseVerificationStatus.InvalidSignature, "License signature is invalid or has been tampered with.");

        LicensePayload? payload;
        try
        {
            payload = JsonSerializer.Deserialize<LicensePayload>(payloadBytes, JsonOptions);
        }
        catch
        {
            payload = null;
        }

        if (payload is null || string.IsNullOrWhiteSpace(payload.LicenseId))
            return new LicenseVerificationResult(LicenseVerificationStatus.InvalidFormat, "License payload is malformed.");

        if (redeemedLicenseIds is not null && redeemedLicenseIds.Contains(payload.LicenseId))
            return new LicenseVerificationResult(LicenseVerificationStatus.AlreadyRedeemed, "This license key has already been redeemed on this PC.", payload);

        var now = nowUtc ?? DateTimeOffset.UtcNow;
        if (lastSeenUtc is DateTimeOffset last && now < last.AddMinutes(-5))
            return new LicenseVerificationResult(LicenseVerificationStatus.ClockRollbackDetected, "System clock rollback detected. Sync your Windows date & time.", payload);

        if (string.IsNullOrWhiteSpace(payload.MachineId) ||
            string.Equals(payload.MachineId.Trim(), "*", StringComparison.Ordinal))
        {
            return new LicenseVerificationResult(
                LicenseVerificationStatus.MachineMismatch,
                "This license is missing a required Machine ID binding.",
                payload);
        }

        if (string.IsNullOrWhiteSpace(currentMachineId) ||
            !string.Equals(payload.MachineId.Trim(), currentMachineId.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            return new LicenseVerificationResult(
                LicenseVerificationStatus.MachineMismatch,
                $"This license is bound to machine {payload.MachineId}, not {currentMachineId ?? "this PC"}.",
                payload);
        }

        if (now < payload.ValidFromUtc.AddMinutes(-5))
            return new LicenseVerificationResult(LicenseVerificationStatus.NotYetValid, $"License is not valid until {payload.ValidFromUtc:yyyy-MM-dd}.", payload);

        if (now > payload.ExpiresAtUtc)
            return new LicenseVerificationResult(LicenseVerificationStatus.Expired, $"License expired on {payload.ExpiresAtUtc:yyyy-MM-dd}.", payload);

        return new LicenseVerificationResult(LicenseVerificationStatus.Valid, "License verified.", payload);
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
