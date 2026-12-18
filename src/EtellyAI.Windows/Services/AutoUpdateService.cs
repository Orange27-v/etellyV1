using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EtellyAI.Core.Security;

namespace EtellyAI.Windows.Services;

public sealed record ReleaseManifest(
    string Version,
    string? MinRequiredVersion,
    string DownloadPath,
    string Sha256,
    long SizeBytes,
    string? ReleaseNotes,
    string? PublishedAtUtc,
    string Signature);

public sealed record UpdateCheckResult(
    bool UpdateAvailable,
    string CurrentVersion,
    ReleaseManifest? Manifest,
    string? Error = null);

/// <summary>
/// Cryptographically verified Cloudflare R2 auto-updater for EtellyAI.Windows.
/// Verifies ECDSA P-256 manifest signature + SHA-256 binary integrity before swapping the running .exe.
/// </summary>
public sealed class AutoUpdateService
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };
    private static readonly HttpClient DownloadHttp = new() { Timeout = TimeSpan.FromMinutes(3) };
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public static void CleanupPreviousUpdateArtifacts()
    {
        try
        {
            var currentExe = Process.GetCurrentProcess().MainModule?.FileName;
            if (!string.IsNullOrWhiteSpace(currentExe))
            {
                var oldBak = currentExe + ".old";
                if (File.Exists(oldBak)) File.Delete(oldBak);
            }

            var updatesDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "EtellyAI",
                "Updates");
            if (Directory.Exists(updatesDir))
            {
                foreach (var file in Directory.GetFiles(updatesDir))
                {
                    try { File.Delete(file); } catch { }
                }
            }
        }
        catch { }
    }

    public async Task<UpdateCheckResult> CheckForUpdateAsync(CancellationToken ct = default)
    {
        var currentStr = UpdateConfig.CurrentVersionString;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, UpdateConfig.ManifestUrl);
            req.Headers.CacheControl = new System.Net.Http.Headers.CacheControlHeaderValue { NoCache = true };
            using var res = await Http.SendAsync(req, ct);
            if (!res.IsSuccessStatusCode)
                return new UpdateCheckResult(false, currentStr, null, $"HTTP {(int)res.StatusCode}");

            var json = await res.Content.ReadAsStringAsync(ct);
            var manifest = JsonSerializer.Deserialize<ReleaseManifest>(json, JsonOpts);
            if (manifest is null || string.IsNullOrWhiteSpace(manifest.Version) ||
                string.IsNullOrWhiteSpace(manifest.Sha256) || string.IsNullOrWhiteSpace(manifest.DownloadPath) ||
                string.IsNullOrWhiteSpace(manifest.Signature))
            {
                return new UpdateCheckResult(false, currentStr, null, "Malformed update manifest.");
            }

            if (!VerifyManifestSignature(manifest))
                return new UpdateCheckResult(false, currentStr, null, "Update manifest signature failed verification.");

            if (!Version.TryParse(manifest.Version.Split('-')[0], out var remoteVer))
                return new UpdateCheckResult(false, currentStr, null, "Invalid remote version format.");

            var normalizedRemote = UpdateConfig.NormalizeVersion(remoteVer);
            var isNewer = normalizedRemote > UpdateConfig.CurrentVersion;
            return new UpdateCheckResult(isNewer, currentStr, isNewer ? manifest : null);
        }
        catch (Exception ex)
        {
            return new UpdateCheckResult(false, currentStr, null, ex.Message);
        }
    }

    public async Task<(bool Ok, string Message)> DownloadVerifyAndScheduleSwapAsync(
        ReleaseManifest manifest,
        Action<string, int>? onProgress = null,
        CancellationToken ct = default)
    {
        onProgress?.Invoke("Verifying release manifest signature…", 15);
        if (!VerifyManifestSignature(manifest))
            return (false, "Update signature verification failed.");

        var currentExe = Process.GetCurrentProcess().MainModule?.FileName;
        if (string.IsNullOrWhiteSpace(currentExe) || !File.Exists(currentExe))
            return (false, "Could not locate running executable path.");

        var updatesDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "EtellyAI",
            "Updates");
        Directory.CreateDirectory(updatesDir);

        var tempExePath = Path.Combine(updatesDir, $"EtellyAI.Windows.{manifest.Version}.new.exe");
        var downloadUrl = manifest.DownloadPath.StartsWith("http", StringComparison.OrdinalIgnoreCase)
            ? manifest.DownloadPath
            : $"{UpdateConfig.UpdateBaseUrl}{(manifest.DownloadPath.StartsWith('/') ? "" : "/")}{manifest.DownloadPath}";

        try
        {
            onProgress?.Invoke($"Downloading EtellyAI v{manifest.Version}…", 20);
            using var res = await DownloadHttp.GetAsync(downloadUrl, HttpCompletionOption.ResponseHeadersRead, ct);
            if (!res.IsSuccessStatusCode)
                return (false, $"Download failed (HTTP {(int)res.StatusCode}).");

            var totalBytes = res.Content.Headers.ContentLength ?? manifest.SizeBytes;
            await using (var remoteStream = await res.Content.ReadAsStreamAsync(ct))
            await using (var fs = File.Create(tempExePath))
            {
                var buffer = new byte[64 * 1024];
                long received = 0;
                int lastPct = 20;
                int read;
                while ((read = await remoteStream.ReadAsync(buffer, ct)) > 0)
                {
                    await fs.WriteAsync(buffer.AsMemory(0, read), ct);
                    received += read;
                    if (totalBytes > 0)
                    {
                        var pct = 20 + (int)Math.Min(55, (received * 55L) / totalBytes);
                        if (pct >= lastPct + 3)
                        {
                            lastPct = pct;
                            onProgress?.Invoke($"Downloading EtellyAI v{manifest.Version}…", pct);
                        }
                    }
                }
            }

            onProgress?.Invoke("Verifying SHA-256 binary integrity…", 80);
            // Streaming SHA-256 verification (zero full-file RAM spike)
            string actualHash;
            await using (var hashStream = File.OpenRead(tempExePath))
            {
                var hashBytes = await SHA256.HashDataAsync(hashStream, ct);
                actualHash = Convert.ToHexString(hashBytes).ToLowerInvariant();
            }
            var expectedHash = manifest.Sha256.Trim().ToLowerInvariant();
            if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(actualHash), Encoding.UTF8.GetBytes(expectedHash)))
            {
                try { File.Delete(tempExePath); } catch { }
                return (false, "Downloaded binary failed SHA-256 integrity check.");
            }

            onProgress?.Invoke("Installing update & restarting…", 95);

            // Detached PowerShell atomic swap helper
            var swapScriptPath = Path.Combine(updatesDir, "apply-update.ps1");
            var pid = Environment.ProcessId;
            var psScript = $$"""
                $ErrorActionPreference = 'Stop'
                $targetPid = {{pid}}
                $src = '{{tempExePath.Replace("'", "''")}}'
                $dst = '{{currentExe.Replace("'", "''")}}'
                $bak = "$dst.old"
                for ($i = 0; $i -lt 40; $i++) {
                  if (-not (Get-Process -Id $targetPid -ErrorAction SilentlyContinue)) { break }
                  Start-Sleep -Milliseconds 250
                }
                if (Test-Path $bak) { Remove-Item $bak -Force -ErrorAction SilentlyContinue }
                if (Test-Path $dst) { Move-Item $dst $bak -Force }
                Move-Item $src $dst -Force
                Start-Process -FilePath $dst
                """;
            await File.WriteAllTextAsync(swapScriptPath, psScript, Encoding.UTF8, ct);

            Process.Start(new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = $"-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{swapScriptPath}\"",
                UseShellExecute = false,
                CreateNoWindow = true
            });

            return (true, $"Installing v{manifest.Version} and restarting…");
        }
        catch (Exception ex)
        {
            try { if (File.Exists(tempExePath)) File.Delete(tempExePath); } catch { }
            return (false, $"Update failed: {ex.Message}");
        }
    }

    public static bool VerifyManifestSignature(ReleaseManifest manifest)
    {
        try
        {
            var canonical = $"{manifest.Version.Trim()}|{manifest.Sha256.Trim().ToLowerInvariant()}|{manifest.DownloadPath.Trim()}";
            var data = Encoding.UTF8.GetBytes(canonical);
            var sig = FromBase64Url(manifest.Signature.Trim());

            using var ecdsa = ECDsa.Create();
            ecdsa.ImportSubjectPublicKeyInfo(EmbeddedLicensePublicKey.GetPublicKeyDer(), out _);
            return ecdsa.VerifyData(data, sig, HashAlgorithmName.SHA256);
        }
        catch
        {
            return false;
        }
    }

    private static byte[] FromBase64Url(string s)
    {
        var padded = s.Replace('-', '+').Replace('_', '/');
        padded += (padded.Length % 4) switch { 2 => "==", 3 => "=", _ => "" };
        return Convert.FromBase64String(padded);
    }
}
