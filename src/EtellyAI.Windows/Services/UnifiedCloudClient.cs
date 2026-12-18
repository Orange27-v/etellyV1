using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Win32;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Connects the Windows Desktop HUD to the central EtellyAI unified auth & credit ledger:
/// - Registers etelly:// custom URI protocol in HKCU (no admin required)
/// - Stores rotating refresh tokens encrypted with Windows DPAPI (CurrentUser)
/// - Exchanges signed license keys or PKCE Google auth codes for unified JWTs
/// - Maintains real-time /ws/wallet WebSocket sync across Web, Chrome Extension, and Desktop
/// </summary>
public sealed class UnifiedCloudClient : IDisposable
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(12) };
    private static readonly string TokenVaultPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "EtellyAI",
        "cloud_session.dpapi");

    private string _apiBase = "http://127.0.0.1:5000";
    private string _accessToken = string.Empty;
    private string _refreshToken = string.Empty;
    private ClientWebSocket? _walletWs;
    private CancellationTokenSource? _wsCts;

    public event Action<double>? OnBalanceUpdated;
    public event Action<string, string>? OnCloudCvSynced;

    public bool HasSession => !string.IsNullOrWhiteSpace(_accessToken);

    public static void RegisterCustomUriScheme()
    {
        try
        {
            var exePath = Process.GetCurrentProcess().MainModule?.FileName;
            if (string.IsNullOrWhiteSpace(exePath)) return;

            using var root = Registry.CurrentUser.CreateSubKey(@"Software\Classes\etelly");
            root.SetValue("", "URL:EtellyAI Protocol");
            root.SetValue("URL Protocol", "");

            using var cmd = root.CreateSubKey(@"shell\open\command");
            cmd.SetValue("", $"\"{exePath}\" \"%1\"");
        }
        catch
        {
            // Non-fatal on locked-down enterprise machines; loopback fallback remains available.
        }
    }

    public void ConfigureApiBase(string? apiBase)
    {
        if (!string.IsNullOrWhiteSpace(apiBase))
            _apiBase = apiBase.Trim().TrimEnd('/');
    }

    public async Task<bool> TryRestoreSavedSessionAsync(CancellationToken ct = default)
    {
        try
        {
            if (!File.Exists(TokenVaultPath)) return false;
            var encrypted = await File.ReadAllBytesAsync(TokenVaultPath, ct);
            var rawBytes = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            using var doc = JsonDocument.Parse(rawBytes);
            var root = doc.RootElement;
            if (root.TryGetProperty("apiBase", out var b) && !string.IsNullOrWhiteSpace(b.GetString()))
                _apiBase = b.GetString()!.TrimEnd('/');
            _refreshToken = root.TryGetProperty("refreshToken", out var r) ? r.GetString() ?? "" : "";
            if (string.IsNullOrWhiteSpace(_refreshToken)) return false;

            return await RefreshAsync(ct);
        }
        catch
        {
            return false;
        }
    }

    public async Task<double?> ExchangeLicenseKeyAsync(string licenseKey, string machineId, CancellationToken ct = default)
    {
        try
        {
            using var res = await Http.PostAsJsonAsync($"{_apiBase}/api/auth/key-login", new
            {
                licenseKey,
                clientType = "desktop",
                machineId
            }, ct);
            if (!res.IsSuccessStatusCode) return null;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            var root = doc.RootElement;
            _accessToken = root.TryGetProperty("accessToken", out var at) ? at.GetString() ?? "" : "";
            _refreshToken = root.TryGetProperty("refreshToken", out var rt) ? rt.GetString() ?? "" : "";
            var balance = root.TryGetProperty("balance", out var bal) ? bal.GetDouble() : (double?)null;

            if (!string.IsNullOrWhiteSpace(_refreshToken))
                await SaveSessionEncryptedAsync(ct);

            if (HasSession)
            {
                StartWalletSyncLoop();
                _ = SyncActiveCvAsync(ct);
            }
            return balance;
        }
        catch
        {
            return null;
        }
    }

    public async Task<bool> RefreshAsync(CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_refreshToken)) return false;
        try
        {
            using var res = await Http.PostAsJsonAsync($"{_apiBase}/api/auth/refresh", new { refreshToken = _refreshToken }, ct);
            if (!res.IsSuccessStatusCode) return false;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            var root = doc.RootElement;
            _accessToken = root.TryGetProperty("accessToken", out var at) ? at.GetString() ?? "" : "";
            if (root.TryGetProperty("refreshToken", out var rt) && !string.IsNullOrWhiteSpace(rt.GetString()))
                _refreshToken = rt.GetString()!;
            if (root.TryGetProperty("balance", out var bal))
                OnBalanceUpdated?.Invoke(bal.GetDouble());

            await SaveSessionEncryptedAsync(ct);
            StartWalletSyncLoop();
            _ = SyncActiveCvAsync(ct);
            return HasSession;
        }
        catch
        {
            return false;
        }
    }

    public async Task<double?> FetchBalanceAsync(CancellationToken ct = default)
    {
        if (!HasSession) return null;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, $"{_apiBase}/api/wallet/balance");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _accessToken);
            using var res = await Http.SendAsync(req, ct);
            if (res.StatusCode == System.Net.HttpStatusCode.Unauthorized && await RefreshAsync(ct))
                return await FetchBalanceAsync(ct);
            if (!res.IsSuccessStatusCode) return null;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            if (doc.RootElement.TryGetProperty("balance", out var bal))
            {
                var v = bal.GetDouble();
                OnBalanceUpdated?.Invoke(v);
                return v;
            }
            return null;
        }
        catch
        {
            return null;
        }
    }

    public async Task SyncActiveCvAsync(CancellationToken ct = default)
    {
        if (!HasSession) return;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, $"{_apiBase}/api/cv-foundry/active");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _accessToken);
            using var res = await Http.SendAsync(req, ct);
            if (!res.IsSuccessStatusCode) return;

            using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
            if (doc.RootElement.TryGetProperty("cv", out var cv) && cv.ValueKind == JsonValueKind.Object)
            {
                var title = cv.TryGetProperty("title", out var t) ? t.GetString() ?? "Cloud CV" : "Cloud CV";
                var json = cv.TryGetProperty("structuredJson", out var s) ? s.GetString() ?? "" : "";
                if (!string.IsNullOrWhiteSpace(json))
                    OnCloudCvSynced?.Invoke(title, json);
            }
        }
        catch { }
    }

    public void StartWalletSyncLoop()
    {
        StopWalletSync();
        if (!HasSession) return;

        _wsCts = new CancellationTokenSource();
        var token = _wsCts.Token;
        _ = Task.Run(async () =>
        {
            try
            {
                var wsBase = _apiBase.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
                    ? "wss://" + _apiBase["https://".Length..]
                    : "ws://" + _apiBase["http://".Length..];
                var uri = new Uri($"{wsBase}/ws/wallet?token={Uri.EscapeDataString(_accessToken)}");

                _walletWs = new ClientWebSocket();
                await _walletWs.ConnectAsync(uri, token);

                var buf = new byte[2048];
                while (_walletWs.State == WebSocketState.Open && !token.IsCancellationRequested)
                {
                    var result = await _walletWs.ReceiveAsync(buf, token);
                    if (result.MessageType == WebSocketMessageType.Close) break;
                    var msg = Encoding.UTF8.GetString(buf, 0, result.Count);
                    using var doc = JsonDocument.Parse(msg);
                    if (doc.RootElement.TryGetProperty("balance", out var balEl))
                        OnBalanceUpdated?.Invoke(balEl.GetDouble());
                }
            }
            catch
            {
                // Silent fallback; Activated event refreshes balance via HTTP GET /api/wallet/balance.
            }
        }, token);
    }

    private async Task SaveSessionEncryptedAsync(CancellationToken ct)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(TokenVaultPath)!);
        var json = JsonSerializer.SerializeToUtf8Bytes(new { apiBase = _apiBase, refreshToken = _refreshToken });
        var encrypted = ProtectedData.Protect(json, null, DataProtectionScope.CurrentUser);
        await File.WriteAllBytesAsync(TokenVaultPath, encrypted, ct);
    }

    public void StopWalletSync()
    {
        try { _wsCts?.Cancel(); } catch { }
        try { _walletWs?.Dispose(); } catch { }
        _walletWs = null;
        _wsCts = null;
    }

    public void Dispose() => StopWalletSync();
}
