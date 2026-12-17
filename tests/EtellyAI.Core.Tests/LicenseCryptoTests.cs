using EtellyAI.Core.Models;
using EtellyAI.Core.Security;
using Xunit;

namespace EtellyAI.Core.Tests;

public sealed class LicenseCryptoTests
{
    private static LicensePayload MakePayload(
        string? machineId = "HWID-A94F-22C1",
        DateTimeOffset? validFrom = null,
        DateTimeOffset? expiresAt = null)
    {
        var now = DateTimeOffset.UtcNow;
        return new LicensePayload(
            LicenseId: Guid.NewGuid().ToString("N"),
            UserId: "usr_001",
            Email: "candidate@example.com",
            UserName: "Test Candidate",
            Role: "user",
            PlanTier: "starter",
            Credits: 15_000,
            ValidFromUtc: validFrom ?? now.AddHours(-1),
            ExpiresAtUtc: expiresAt ?? now.AddDays(30),
            MachineId: machineId);
    }

    [Fact]
    public void SignAndVerify_ValidKey_PassesOffline()
    {
        var keys = LicenseCryptoService.GenerateKeyPair();
        var payload = MakePayload();
        var signed = LicenseCryptoService.SignLicense(payload, keys.PrivateKeyPem);

        var result = LicenseCryptoService.VerifyLicense(signed, keys.PublicKeyPem, "HWID-A94F-22C1");
        Assert.True(result.IsValid);
        Assert.Equal(LicenseVerificationStatus.Valid, result.Status);
        Assert.Equal(15_000, result.Payload?.Credits);
    }

    [Fact]
    public void Verify_TamperedPayload_FailsSignature()
    {
        var keys = LicenseCryptoService.GenerateKeyPair();
        var signed = LicenseCryptoService.SignLicense(MakePayload(), keys.PrivateKeyPem);
        var parts = signed.Split('.');
        var tamperedPayload = parts[0][..^2] + (parts[0].EndsWith("AA") ? "BB" : "AA");

        var result = LicenseCryptoService.VerifyLicense($"{tamperedPayload}.{parts[1]}", keys.PublicKeyPem, "HWID-A94F-22C1");
        Assert.False(result.IsValid);
        Assert.Equal(LicenseVerificationStatus.InvalidSignature, result.Status);
    }

    [Fact]
    public void Verify_WrongMachineId_FailsMachineMismatch()
    {
        var keys = LicenseCryptoService.GenerateKeyPair();
        var signed = LicenseCryptoService.SignLicense(MakePayload(machineId: "HWID-1111-2222"), keys.PrivateKeyPem);

        var result = LicenseCryptoService.VerifyLicense(signed, keys.PublicKeyPem, "HWID-9999-8888");
        Assert.Equal(LicenseVerificationStatus.MachineMismatch, result.Status);
    }

    [Fact]
    public void Verify_ExpiredKey_FailsExpired()
    {
        var keys = LicenseCryptoService.GenerateKeyPair();
        var now = DateTimeOffset.UtcNow;
        var signed = LicenseCryptoService.SignLicense(
            MakePayload(validFrom: now.AddDays(-30), expiresAt: now.AddDays(-1)),
            keys.PrivateKeyPem);

        var result = LicenseCryptoService.VerifyLicense(signed, keys.PublicKeyPem, "HWID-A94F-22C1", nowUtc: now);
        Assert.Equal(LicenseVerificationStatus.Expired, result.Status);
    }

    [Fact]
    public void Verify_ClockRollback_FailsClockRollbackDetected()
    {
        var keys = LicenseCryptoService.GenerateKeyPair();
        var now = DateTimeOffset.UtcNow;
        var signed = LicenseCryptoService.SignLicense(MakePayload(), keys.PrivateKeyPem);

        var result = LicenseCryptoService.VerifyLicense(
            signed,
            keys.PublicKeyPem,
            "HWID-A94F-22C1",
            nowUtc: now.AddDays(-2),
            lastSeenUtc: now);
        Assert.Equal(LicenseVerificationStatus.ClockRollbackDetected, result.Status);
    }

    [Fact]
    public void Verify_AlreadyRedeemed_FailsAlreadyRedeemed()
    {
        var keys = LicenseCryptoService.GenerateKeyPair();
        var payload = MakePayload();
        var signed = LicenseCryptoService.SignLicense(payload, keys.PrivateKeyPem);

        var redeemed = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { payload.LicenseId };
        var result = LicenseCryptoService.VerifyLicense(
            signed,
            keys.PublicKeyPem,
            "HWID-A94F-22C1",
            redeemedLicenseIds: redeemed);
        Assert.Equal(LicenseVerificationStatus.AlreadyRedeemed, result.Status);
    }

    [Fact]
    public void VerifyWithDer_WrongPublicKey_FailsInvalidSignature()
    {
        var realKeys = LicenseCryptoService.GenerateKeyPair();
        var attackerKeys = LicenseCryptoService.GenerateKeyPair();
        var signedByAttacker = LicenseCryptoService.SignLicense(MakePayload(), attackerKeys.PrivateKeyPem);

        using var ecdsa = System.Security.Cryptography.ECDsa.Create();
        ecdsa.ImportFromPem(realKeys.PublicKeyPem);
        var realDer = ecdsa.ExportSubjectPublicKeyInfo();

        var result = LicenseCryptoService.VerifyLicenseWithDer(signedByAttacker, realDer, "HWID-A94F-22C1");
        Assert.False(result.IsValid);
        Assert.Equal(LicenseVerificationStatus.InvalidSignature, result.Status);
    }
}
