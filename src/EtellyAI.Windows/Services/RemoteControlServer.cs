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
    string? ClosingCue,
    bool AutoAnswerEnabled = true,
    bool AutoAnswerPaused = false);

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
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>EtellyAI Remote</title>
  <style>
    :root {
      --bg: #0c0c0e;
      --surface: rgba(24, 24, 27, 0.94);
      --elevated: #232327;
      --hover: #2f2f35;
      --border: rgba(245, 245, 240, 0.14);
      --border-strong: rgba(245, 245, 240, 0.34);
      --text: #f4f4f5;
      --text-sec: #d4d4d8;
      --muted: #8e8e93;
      --green: #34c759;
      --red: #f14c4c;
      --accent: #60cdff;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    body {
      background: #141416;
      color: var(--text);
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
      padding: max(12px, env(safe-area-inset-top)) 12px max(24px, env(safe-area-inset-bottom));
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      max-width: 640px;
      margin: 0 auto;
      min-height: 100dvh;
    }
    .card {
      width: 100%;
      background: #1e1e21;
      border: 1px solid rgba(255, 255, 255, 0.09);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 8px 24px rgba(0, 0, 0, 0.35);
      border-radius: 8px;
      padding: 14px;
    }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .mark {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: #252526;
      border: 1.5px solid #ffffff;
      display: grid;
      place-items: center;
      color: #ffffff;
      font-weight: 700;
      font-size: 15px;
    }
    .brand-text { display: flex; flex-direction: column; gap: 2px; }
    .brand-name { font-weight: 600; font-size: 15px; letter-spacing: -0.01em; color: #ffffff; }
    .brand-sub { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
    .dot { width: 8px; height: 8px; border-radius: 999px; background: #4ec9b0; box-shadow: 0 0 8px rgba(78, 201, 176, 0.85); }
    .dot.off { background: #52525b; box-shadow: none; }
    .section-label { font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--muted); margin-bottom: 10px; }
    .stack { display: flex; flex-direction: column; gap: 10px; width: 100%; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; }
    button {
      width: 100%;
      min-height: 50px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #2a2a2e;
      color: #f3f3f3;
      border-radius: 8px;
      padding: 13px 16px;
      font-family: inherit;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 0.14s ease, border-color 0.14s ease, transform 0.08s ease;
    }
    button:disabled { opacity: 0.4; cursor: not-allowed; }
    button:active:not(:disabled) { transform: scale(0.985); background: #37373d; }
    button svg { width: 18px; height: 18px; flex-shrink: 0; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    button.active-toggle {
      border-color: #ffffff;
      background: #37373d;
      color: #ffffff;
    }
    .btn-dismiss { width: auto; min-height: 38px; padding: 8px 14px; font-size: 13px; background: #252528; color: var(--text-sec); }
    .btn-primary { min-height: 54px; background: #4ec9b0; border-color: transparent; color: #061814; font-weight: 700; font-size: 16px; }
    .btn-danger { min-height: 54px; background: var(--red); border-color: transparent; color: #ffffff; font-weight: 700; font-size: 16px; }
    .btn-white { min-height: 54px; background: #ffffff; border-color: #ffffff; color: #000000; font-weight: 700; font-size: 16px; }
    .btn-subtle { min-height: 48px; font-size: 14px; font-weight: 500; color: #d4d4d4; background: #252528; }
    form { display: flex; flex-direction: column; gap: 10px; width: 100%; }
    textarea {
      width: 100%;
      min-height: 76px;
      resize: vertical;
      background: #252528;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-bottom: 1.5px solid rgba(255, 255, 255, 0.35);
      border-radius: 8px;
      padding: 12px 14px;
      color: #ffffff;
      font-family: inherit;
      font-size: 15px;
      line-height: 1.45;
      outline: none;
    }
    textarea::placeholder { color: #8a8a8a; }
    textarea:focus { border-bottom: 2px solid var(--accent); background: #1a1a1d; }
    .answer-card { display: flex; flex-direction: column; gap: 12px; min-height: 220px; }
    .live-transcript {
      padding: 10px 12px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.07);
      font-size: 13px;
      line-height: 1.45;
      color: #a1a1aa;
    }
    .answer-q { font-size: 13px; color: rgba(255, 255, 255, 0.52); line-height: 1.4; }
    .answer-thesis { font-size: 16.5px; font-weight: 600; line-height: 1.52; color: #ffffff; }
    .answer-bullets { list-style: none; display: flex; flex-direction: column; gap: 8px; font-size: 14.5px; color: #d4d4d8; line-height: 1.5; }
    .answer-bullets li::before { content: "– "; color: rgba(255, 255, 255, 0.38); }
    .answer-cue { font-size: 13.5px; color: rgba(255, 255, 255, 0.65); padding-top: 10px; border-top: 1px solid rgba(255, 255, 255, 0.12); line-height: 1.45; }
  </style>
</head>
<body>
  <div class="card top">
    <div class="brand">
      <div class="mark">E</div>
      <div class="brand-text">
        <span class="brand-name">EtellyAI Remote</span>
        <span class="brand-sub"><span id="live-dot" class="dot off"></span><span id="live-label">Standby</span></span>
      </div>
    </div>
    <button class="btn-dismiss" onclick="send('DISMISS_REMOTE')">Dismiss QR</button>
  </div>

  <div class="card answer-card">
    <div class="section-label">Live Answer &amp; Speaker Feed</div>
    <div id="live-transcript" class="live-transcript">Listening for speaker audio...</div>
    <div id="ans-q" class="answer-q">Connected &mdash; ready for your prompt.</div>
    <div id="ans-thesis" class="answer-thesis"></div>
    <ul id="ans-bullets" class="answer-bullets"></ul>
    <div id="ans-cue" class="answer-cue"></div>
  </div>

  <div class="card">
    <div class="section-label">Ask AI / Follow-Up</div>
    <form onsubmit="submitChat(event)">
      <textarea id="chat-text" placeholder="Type a question or follow-up prompt..."></textarea>
      <button type="submit" class="btn-white">
        <svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        <span>Send Prompt</span>
      </button>
    </form>
  </div>

  <div class="card">
    <div class="section-label">Primary Controls</div>
    <div class="stack">
      <button id="btn-session" class="btn-primary" onclick="toggleSession()">Start Session</button>
      <button class="btn-white" onclick="send('TRIGGER_ANSWER')">
        <svg viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        <span>Answer Now</span>
      </button>
      <button onclick="send('EXPAND_DETAIL')">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
        <span>More Detail (GPT-4o)</span>
      </button>
      <button onclick="send('TRIGGER_SCREENSHOT')">
        <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
        <span>Screenshot to AI</span>
      </button>
    </div>
  </div>

  <div class="card">
    <div class="section-label">Modes &amp; Navigation</div>
    <div class="stack">
      <div class="grid">
        <button id="btn-auto" class="active-toggle" onclick="send('TOGGLE_AUTO_ANSWER')">
          <span id="auto-lbl">Auto: ON</span>
        </button>
        <button id="btn-pause" onclick="send('TOGGLE_AUTO_PAUSE')">
          <span id="pause-lbl">Pause</span>
        </button>
        <button id="btn-focus" onclick="send('TOGGLE_FOCUS')">
          <span id="focus-lbl">Focus: OFF</span>
        </button>
        <button id="btn-hover" onclick="send('TOGGLE_CLICK_THROUGH')">
          <span id="hover-lbl">Hover: OFF</span>
        </button>
        <button class="btn-subtle" onclick="send('SCROLL_UP')">&#8593; Scroll Up</button>
        <button class="btn-subtle" onclick="send('SCROLL_DOWN')">&#8595; Scroll Down</button>
        <button class="btn-subtle" onclick="send('HISTORY_PREV')">&#8592; Prev Answer</button>
        <button class="btn-subtle" onclick="send('HISTORY_NEXT')">Next Answer &#8594;</button>
        <button class="btn-subtle" onclick="send('CLEAR_TRANSCRIPT')">Clear Audio</button>
        <button class="btn-subtle" onclick="send('CLEAR_ANSWER')">Clear Answer</button>
      </div>
    </div>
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
        btnSess.textContent = sessionActive ? "End Session" : "Start Session";
        btnSess.className = sessionActive ? "btn-danger" : "btn-primary";

        document.getElementById("live-dot").className = sessionActive ? "dot" : "dot off";
        document.getElementById("live-label").textContent = sessionActive ? "Live Session" : "Standby";

        const btnFocus = document.getElementById("btn-focus");
        document.getElementById("focus-lbl").textContent = s.focusLocked ? "Focus: ON" : "Focus: OFF";
        btnFocus.classList.toggle("active-toggle", !!s.focusLocked);

        const btnHover = document.getElementById("btn-hover");
        document.getElementById("hover-lbl").textContent = s.hoverThrough ? "Hover: ON" : "Hover: OFF";
        btnHover.classList.toggle("active-toggle", !!s.hoverThrough);

        const autoOn = s.autoAnswerEnabled !== false;
        const autoPaused = !!s.autoAnswerPaused;
        const btnAuto = document.getElementById("btn-auto");
        document.getElementById("auto-lbl").textContent = autoOn ? "Auto: ON" : "Auto: OFF";
        btnAuto.classList.toggle("active-toggle", autoOn);

        const btnPause = document.getElementById("btn-pause");
        btnPause.disabled = !autoOn;
        document.getElementById("pause-lbl").textContent = autoPaused ? "Resume" : "Pause";
        btnPause.classList.toggle("active-toggle", autoOn && autoPaused);

        const trBox = document.getElementById("live-transcript");
        trBox.textContent = s.transcript ? `Speaker: ${s.transcript}` : (sessionActive ? "Listening for speaker audio..." : "Session standby — tap Start Session below.");

        document.getElementById("ans-q").textContent = s.question || "Ready for your prompt.";
        document.getElementById("ans-thesis").textContent = s.leadThesis || "";
        const ul = document.getElementById("ans-bullets");
        ul.innerHTML = "";
        (s.bullets || []).forEach((b) => {
          const li = document.createElement("li");
          li.textContent = b;
          ul.appendChild(li);
        });
        const cue = document.getElementById("ans-cue");
        cue.textContent = s.closingCue || "";
        cue.style.display = s.closingCue ? "block" : "none";
      } catch {}
    }

    refresh();
    setInterval(refresh, 1000);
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
