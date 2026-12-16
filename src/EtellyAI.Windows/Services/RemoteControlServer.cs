using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using QRCoder;

namespace EtellyAI.Windows.Services;

public sealed record RemoteHudSnapshot(
    bool SessionActive,
    bool HoverThrough,
    bool FocusLocked,
    string Transcript,
    string? Question,
    string? LeadThesis,
    IReadOnlyList<string> Bullets,
    string? ClosingCue);

public sealed class RemoteControlServer : IAsyncDisposable
{
    private const int Port = 5077;
    private readonly Func<RemoteHudSnapshot> _getSnapshot;
    private readonly Func<string, string?, Task> _executeCommand;
    private TcpListener? _listener;
    private CancellationTokenSource? _cts;
    private string _token = GenerateToken();

    public string PairingUrl { get; private set; } = string.Empty;
    public bool PhoneConnected { get; private set; }
    public event Action? OnPhoneConnected;

    public RemoteControlServer(
        Func<RemoteHudSnapshot> getSnapshot,
        Func<string, string?, Task> executeCommand)
    {
        _getSnapshot = getSnapshot;
        _executeCommand = executeCommand;
    }

    public void Start()
    {
        if (_listener is not null) return;

        var lanIp = GetLocalLanIp();
        PairingUrl = $"http://{lanIp}:{Port}/?token={_token}";

        _listener = new TcpListener(IPAddress.Any, Port);
        _listener.Start();

        _cts = new CancellationTokenSource();
        _ = Task.Run(() => AcceptLoopAsync(_cts.Token), _cts.Token);
    }

    public string RegeneratePairing()
    {
        _token = GenerateToken();
        var lanIp = GetLocalLanIp();
        PairingUrl = $"http://{lanIp}:{Port}/?token={_token}";
        return PairingUrl;
    }

    public string GenerateQrDataUrl()
    {
        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(PairingUrl, QRCodeGenerator.ECCLevel.M);
        var png = new PngByteQRCode(data);
        var bytes = png.GetGraphic(8);
        return $"data:image/png;base64,{Convert.ToBase64String(bytes)}";
    }

    private async Task AcceptLoopAsync(CancellationToken ct)
    {
        if (_listener is null) return;

        while (!ct.IsCancellationRequested)
        {
            try
            {
                var client = await _listener.AcceptTcpClientAsync(ct);
                _ = Task.Run(() => HandleClientAsync(client, ct), ct);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch
            {
                // Keep listener alive on transient socket errors.
            }
        }
    }

    private async Task HandleClientAsync(TcpClient client, CancellationToken ct)
    {
        using (client)
        await using (var stream = client.GetStream())
        using (var reader = new StreamReader(stream, Encoding.UTF8, leaveOpen: true))
        {
            var requestLine = await reader.ReadLineAsync(ct);
            if (string.IsNullOrWhiteSpace(requestLine)) return;

            var parts = requestLine.Split(' ');
            if (parts.Length < 2) return;

            var method = parts[0].ToUpperInvariant();
            var rawTarget = parts[1];
            var contentLength = 0;

            string? line;
            while (!string.IsNullOrEmpty(line = await reader.ReadLineAsync(ct)))
            {
                if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase) &&
                    int.TryParse(line.Split(':', 2)[1].Trim(), out var len))
                {
                    contentLength = len;
                }
            }

            var body = string.Empty;
            if (contentLength > 0 && contentLength < 65536)
            {
                var chars = new char[contentLength];
                var read = 0;
                while (read < contentLength)
                {
                    var n = await reader.ReadAsync(chars, read, contentLength - read);
                    if (n == 0) break;
                    read += n;
                }
                body = new string(chars, 0, read);
            }

            var (path, queryToken) = ParseTarget(rawTarget);
            if (!string.Equals(queryToken, _token, StringComparison.Ordinal))
            {
                await WriteResponseAsync(stream, "401 Unauthorized", "text/plain; charset=utf-8", "Invalid or expired pairing token. Re-scan QR code in EtellyAI.");
                return;
            }

            if (!PhoneConnected)
            {
                PhoneConnected = true;
                OnPhoneConnected?.Invoke();
            }

            if (method == "GET" && path == "/")
            {
                await WriteResponseAsync(stream, "200 OK", "text/html; charset=utf-8", BuildRemoteHtml(_token));
            }
            else if (method == "GET" && path == "/api/state")
            {
                var snap = _getSnapshot();
                var json = JsonSerializer.Serialize(snap, new JsonSerializerOptions(JsonSerializerDefaults.Web));
                await WriteResponseAsync(stream, "200 OK", "application/json; charset=utf-8", json);
            }
            else if (method == "POST" && path == "/api/command")
            {
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                var action = doc.RootElement.TryGetProperty("action", out var a) ? a.GetString() ?? "" : "";
                var text = doc.RootElement.TryGetProperty("text", out var t) ? t.GetString() : null;
                if (!string.IsNullOrWhiteSpace(action))
                    await _executeCommand(action, text);

                await WriteResponseAsync(stream, "200 OK", "application/json; charset=utf-8", "{\"ok\":true}");
            }
            else
            {
                await WriteResponseAsync(stream, "404 Not Found", "text/plain; charset=utf-8", "Not found");
            }
        }
    }

    private static (string path, string? token) ParseTarget(string target)
    {
        var qIdx = target.IndexOf('?');
        if (qIdx < 0) return (target, null);

        var path = target[..qIdx];
        var query = target[(qIdx + 1)..];
        foreach (var pair in query.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kv = pair.Split('=', 2);
            if (kv.Length == 2 && kv[0] == "token")
                return (path, Uri.UnescapeDataString(kv[1]));
        }

        return (path, null);
    }

    private static async Task WriteResponseAsync(NetworkStream stream, string status, string contentType, string body)
    {
        var bodyBytes = Encoding.UTF8.GetBytes(body);
        var headers =
            $"HTTP/1.1 {status}\r\n" +
            $"Content-Type: {contentType}\r\n" +
            $"Content-Length: {bodyBytes.Length}\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n\r\n";
        var headerBytes = Encoding.ASCII.GetBytes(headers);
        await stream.WriteAsync(headerBytes);
        await stream.WriteAsync(bodyBytes);
        await stream.FlushAsync();
    }

    private static string GetLocalLanIp()
    {
        foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (ni.OperationalStatus != OperationalStatus.Up) continue;
            if (ni.NetworkInterfaceType is NetworkInterfaceType.Loopback or NetworkInterfaceType.Tunnel) continue;

            foreach (var addr in ni.GetIPProperties().UnicastAddresses)
            {
                if (addr.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(addr.Address))
                    return addr.Address.ToString();
            }
        }

        return "127.0.0.1";
    }

    private static string GenerateToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(9);
        return Convert.ToBase64String(bytes).Replace("+", "-").Replace("/", "_").TrimEnd('=');
    }

    private static string BuildRemoteHtml(string token) => $$"""
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>EtellyAI Phone Remote</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #111114;
      color: #f4f4f5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 520px;
      margin: 0 auto;
    }
    .card {
      background: rgba(24, 24, 27, 0.94);
      border: 1px solid rgba(245, 245, 240, 0.14);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
      border-radius: 8px;
      padding: 12px;
    }
    .top { display: flex; align-items: center; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px; letter-spacing: -0.01em; }
    .dot { width: 8px; height: 8px; border-radius: 999px; background: #34c759; box-shadow: 0 0 8px rgba(52, 199, 89, 0.85); }
    .dot.off { background: #52525b; box-shadow: none; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    button {
      border: 1px solid rgba(245, 245, 240, 0.12);
      background: #27272a;
      color: #f4f4f5;
      border-radius: 8px;
      padding: 11px 10px;
      font-size: 13.5px;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 0.14s ease, transform 0.08s ease;
    }
    button:active { transform: scale(0.98); background: #3f3f46; }
    .btn-primary { background: #22c55e; border-color: transparent; color: #051b0d; font-weight: 600; }
    .btn-danger { background: #ef4444; border-color: transparent; color: #fff; font-weight: 600; }
    form { display: flex; gap: 8px; }
    input {
      flex: 1;
      background: #141417;
      border: 1px solid rgba(245, 245, 240, 0.15);
      border-radius: 8px;
      padding: 10px 12px;
      color: #f4f4f5;
      font-size: 13.5px;
      outline: none;
    }
    input:focus { border-color: rgba(245, 245, 240, 0.42); }
    .answer-q { font-size: 12px; color: #9ca3af; margin-bottom: 6px; }
    .answer-thesis { font-size: 14.5px; font-weight: 600; margin-bottom: 8px; line-height: 1.45; }
    .answer-bullets { padding-left: 16px; font-size: 13px; color: #d4d4d8; display: flex; flex-direction: column; gap: 4px; line-height: 1.45; }
    .answer-cue { margin-top: 8px; font-size: 12.5px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="card top">
    <div class="brand"><span id="live-dot" class="dot off"></span><span>EtellyAI Remote</span></div>
    <button id="btn-session" class="btn-primary" onclick="toggleSession()">Start</button>
  </div>

  <div class="card grid">
    <button onclick="send('TRIGGER_ANSWER')">Answer</button>
    <button onclick="send('TRIGGER_SCREENSHOT')">Screenshot</button>
    <button id="btn-focus" onclick="send('TOGGLE_FOCUS')">Focus: OFF</button>
    <button id="btn-hover" onclick="send('TOGGLE_CLICK_THROUGH')">Hover: OFF</button>
  </div>

  <div class="card">
    <form onsubmit="submitChat(event)">
      <input id="chat-text" type="text" placeholder="Send question or prompt to AI..." autocomplete="off" />
      <button type="submit">Send</button>
    </form>
  </div>

  <div class="card grid-3">
    <button onclick="send('HISTORY_PREV')">&#8592; Prev</button>
    <button onclick="send('SCROLL_UP')">&#8593; Up</button>
    <button onclick="send('HISTORY_NEXT')">Next &#8594;</button>
    <button onclick="send('CLEAR_TRANSCRIPT')">Clear Mic</button>
    <button onclick="send('SCROLL_DOWN')">&#8595; Down</button>
    <button onclick="send('CLEAR_ANSWER')">Clear Ans</button>
  </div>

  <div class="card">
    <div id="ans-q" class="answer-q">Waiting for EtellyAI...</div>
    <div id="ans-thesis" class="answer-thesis"></div>
    <ul id="ans-bullets" class="answer-bullets"></ul>
    <div id="ans-cue" class="answer-cue"></div>
  </div>

  <script>
    const token = "{{token}}";
    let sessionActive = false;

    async function send(action, text = null) {
      await fetch(`/api/command?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, text })
      });
      setTimeout(refresh, 150);
    }

    function toggleSession() {
      send(sessionActive ? "END_SESSION" : "START_SESSION");
    }

    function submitChat(e) {
      e.preventDefault();
      const input = document.getElementById("chat-text");
      const val = input.value.trim();
      if (!val) return;
      input.value = "";
      send("SUBMIT_CHAT", val);
    }

    async function refresh() {
      try {
        const res = await fetch(`/api/state?token=${encodeURIComponent(token)}`);
        if (!res.ok) return;
        const s = await res.json();
        sessionActive = !!s.sessionActive;

        const btnSess = document.getElementById("btn-session");
        btnSess.textContent = sessionActive ? "End" : "Start";
        btnSess.className = sessionActive ? "btn-danger" : "btn-primary";

        document.getElementById("live-dot").className = sessionActive ? "dot" : "dot off";
        document.getElementById("btn-focus").textContent = s.focusLocked ? "Focus: ON" : "Focus: OFF";
        document.getElementById("btn-hover").textContent = s.hoverThrough ? "Hover: ON" : "Hover: OFF";

        document.getElementById("ans-q").textContent = s.question || s.transcript || "Ready";
        document.getElementById("ans-thesis").textContent = s.leadThesis || "";
        const ul = document.getElementById("ans-bullets");
        ul.innerHTML = "";
        (s.bullets || []).forEach((b) => {
          const li = document.createElement("li");
          li.textContent = b;
          ul.appendChild(li);
        });
        document.getElementById("ans-cue").textContent = s.closingCue || "";
      } catch {}
    }

    refresh();
    setInterval(refresh, 1200);
  </script>
</body>
</html>
""";

    public async ValueTask DisposeAsync()
    {
        _cts?.Cancel();
        _listener?.Stop();
        _cts?.Dispose();
        await Task.CompletedTask;
    }
}
