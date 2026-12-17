using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

public sealed record StoredLicenseVault(
    string? ActiveLicenseId,
    string? ActiveEmail,
    string? ActiveRole,
    string? ActivePlanTier,
    DateTimeOffset? ExpiresAtUtc,
    bool IsRevoked,
    DateTimeOffset LastSeenUtc,
    HashSet<string> RedeemedLicenseIds)
{
    public static StoredLicenseVault Empty() => new(
        ActiveLicenseId: null,
        ActiveEmail: null,
        ActiveRole: null,
        ActivePlanTier: null,
        ExpiresAtUtc: null,
        IsRevoked: false,
        LastSeenUtc: DateTimeOffset.UtcNow,
        RedeemedLicenseIds: new HashSet<string>(StringComparer.OrdinalIgnoreCase));
}

/// <summary>
/// Windows DPAPI-encrypted local license vault (protects anti-rollback clock & redeemed license IDs
/// against casual file editing).
/// </summary>
public static class LicenseGuardStore
{
    private static readonly string VaultPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "EtellyAI",
        "license.vault");

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static StoredLicenseVault Load()
    {
        try
        {
            if (!File.Exists(VaultPath)) return StoredLicenseVault.Empty();
            var encrypted = File.ReadAllBytes(VaultPath);
            var plain = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            var json = Encoding.UTF8.GetString(plain);
            var loaded = JsonSerializer.Deserialize<StoredLicenseVault>(json, JsonOptions);
            if (loaded is null) return StoredLicenseVault.Empty();
            return loaded with
            {
                RedeemedLicenseIds = new HashSet<string>(
                    loaded.RedeemedLicenseIds ?? [],
                    StringComparer.OrdinalIgnoreCase)
            };
        }
        catch
        {
            return StoredLicenseVault.Empty();
        }
    }

    public static void Save(StoredLicenseVault vault)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(VaultPath)!);
            var json = JsonSerializer.Serialize(vault, JsonOptions);
            var plain = Encoding.UTF8.GetBytes(json);
            var encrypted = ProtectedData.Protect(plain, null, DataProtectionScope.CurrentUser);
            File.WriteAllBytes(VaultPath, encrypted);
        }
        catch
        {
            // Ignore transient IO failures.
        }
    }

    public static StoredLicenseVault TouchClock(StoredLicenseVault vault)
    {
        var now = DateTimeOffset.UtcNow;
        if (now > vault.LastSeenUtc)
        {
            var updated = vault with { LastSeenUtc = now };
            Save(updated);
            return updated;
        }
        return vault;
    }

    public static StoredLicenseVault RecordActivation(StoredLicenseVault vault, LicensePayload payload)
    {
        var ids = new HashSet<string>(vault.RedeemedLicenseIds, StringComparer.OrdinalIgnoreCase)
        {
            payload.LicenseId
        };
        var updated = new StoredLicenseVault(
            ActiveLicenseId: payload.LicenseId,
            ActiveEmail: payload.Email,
            ActiveRole: payload.Role,
            ActivePlanTier: payload.PlanTier,
            ExpiresAtUtc: payload.ExpiresAtUtc,
            IsRevoked: false,
            LastSeenUtc: DateTimeOffset.UtcNow,
            RedeemedLicenseIds: ids);
        Save(updated);
        return updated;
    }
}
