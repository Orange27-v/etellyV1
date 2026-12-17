using System.Security.Cryptography;
using System.Text;
using Microsoft.Win32;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Generates a stable, privacy-safe hardware fingerprint (HWID-XXXX-XXXX) for Windows machine binding.
/// </summary>
public static class MachineIdProvider
{
    private static string? _cached;

    public static string GetMachineId()
    {
        if (!string.IsNullOrEmpty(_cached)) return _cached;

        string seed = string.Empty;
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Cryptography");
            seed = key?.GetValue("MachineGuid")?.ToString() ?? string.Empty;
        }
        catch
        {
            // Fallback below.
        }

        if (string.IsNullOrWhiteSpace(seed))
            seed = $"{Environment.MachineName}|{Environment.UserName}|{Environment.OSVersion}";

        var hash = SHA256.HashData(Encoding.UTF8.GetBytes($"ETELLY-HWID-V1|{seed}"));
        var hex = Convert.ToHexString(hash);
        _cached = $"HWID-{hex[..4]}-{hex[4..8]}";
        return _cached;
    }
}
