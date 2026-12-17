using System.Security.Cryptography;
using System.Text;
using Microsoft.Win32;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Generates a stable, multi-signal hardware fingerprint (HWID-XXXX-XXXX) for Windows machine binding.
/// Combines Windows MachineGuid, CPU identifier, and motherboard/BIOS product info via HMAC-SHA256
/// so single-key registry spoofing cannot clone another machine's license.
/// </summary>
public static class MachineIdProvider
{
    private static readonly byte[] HmacKey = Encoding.UTF8.GetBytes("ETELLY-HWID-V2-BINDING-KEY");
    private static string? _cached;

    public static string GetMachineId()
    {
        if (!string.IsNullOrEmpty(_cached)) return _cached;

        var machineGuid = ReadRegistry(@"SOFTWARE\Microsoft\Cryptography", "MachineGuid");
        var cpuName = ReadRegistry(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0", "ProcessorNameString");
        var boardProduct = ReadRegistry(@"HARDWARE\DESCRIPTION\System\BIOS", "BaseBoardProduct");
        var systemProduct = ReadRegistry(@"HARDWARE\DESCRIPTION\System\BIOS", "SystemProductName");

        var combined = $"{machineGuid}|{cpuName}|{boardProduct}|{systemProduct}".Trim('|');
        if (string.IsNullOrWhiteSpace(combined))
            combined = $"{Environment.MachineName}|{Environment.UserName}|{Environment.OSVersion}";

        var hash = HMACSHA256.HashData(HmacKey, Encoding.UTF8.GetBytes(combined));
        var hex = Convert.ToHexString(hash);
        _cached = $"HWID-{hex[..4]}-{hex[4..8]}";
        return _cached;
    }

    private static string ReadRegistry(string subKeyPath, string valueName)
    {
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(subKeyPath);
            return key?.GetValue(valueName)?.ToString()?.Trim() ?? string.Empty;
        }
        catch
        {
            return string.Empty;
        }
    }
}
