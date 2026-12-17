using System.Text.Json.Serialization;

namespace EtellyAI.Core.Models;

public sealed record LicensePayload(
    [property: JsonPropertyName("license_id")] string LicenseId,
    [property: JsonPropertyName("user_id")] string UserId,
    [property: JsonPropertyName("email")] string Email,
    [property: JsonPropertyName("user_name")] string UserName,
    [property: JsonPropertyName("role")] string Role,
    [property: JsonPropertyName("plan_tier")] string PlanTier,
    [property: JsonPropertyName("credits")] double Credits,
    [property: JsonPropertyName("valid_from")] DateTimeOffset ValidFromUtc,
    [property: JsonPropertyName("expires_at")] DateTimeOffset ExpiresAtUtc,
    [property: JsonPropertyName("machine_id")] string? MachineId);

public enum LicenseVerificationStatus
{
    Valid = 0,
    InvalidFormat = 1,
    InvalidSignature = 2,
    MachineMismatch = 3,
    NotYetValid = 4,
    Expired = 5,
    ClockRollbackDetected = 6,
    AlreadyRedeemed = 7
}

public sealed record LicenseVerificationResult(
    LicenseVerificationStatus Status,
    string Message,
    LicensePayload? Payload = null)
{
    public bool IsValid => Status == LicenseVerificationStatus.Valid;
}

public sealed record LicenseKeyPair(string PrivateKeyPem, string PublicKeyPem);
