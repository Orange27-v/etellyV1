using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using EtellyAI.Core.Models;
using EtellyAI.Windows.Services;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace EtellyAI.Windows;

public partial class MainWindow : Window
{
    private readonly LocalStore _localStore = new();
    private readonly CvContextService _cvService;
    private readonly ScreenCaptureService _screenCapture = new();
    private readonly ScoringClient _scoringClient = new();
    private readonly GlobalHotkeyService _hotkeyService = new();
    private readonly WasapiMicCapture _micCapture = new();
    private SttWebSocketClient? _sttClient;
    private RemoteControlServer? _remoteServer;

    private PromptProfile _activeProfile = PromptProfile.Defaults[0];
    private string _currentTranscript = "How do you handle state in a distributed system?";
    private TeleprompterResponse? _latestResponse;
    private byte[]? _pendingScreenshotPng;
    private bool _sessionActive;
    private bool _isClickThrough;
    private bool _isCursorLocked;
    private DateTime _lockStartedUtc;
    private readonly DispatcherTimer _lockTimer = new() { Interval = TimeSpan.FromMilliseconds(150) };

    private string _apiUrl = string.Empty;
    private string _openRouterKey = string.Empty;
    private string _deepgramKey = string.Empty;

    private static readonly string SettingsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "EtellyAI",
        "settings.json");

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public MainWindow()
    {
        InitializeComponent();
        _cvService = new CvContextService(_localStore);
        _lockTimer.Tick += OnLockTimerTick;
        Loaded += OnLoaded;
        Closed += OnClosed;
    }

    /// <summary>
    /// While focus mode is on: keep the clip rectangle glued to the HUD (it follows drags and survives
    /// Windows silently resetting ClipCursor), and auto-release if the HUD is no longer the foreground
    /// window so the user is never trapped inside an inactive window.
    /// </summary>
    private void OnLockTimerTick(object? sender, EventArgs e)
    {
        if (!_isCursorLocked)
        {
            _lockTimer.Stop();
            return;
        }

        var hWnd = new WindowInteropHelper(this).Handle;
        var graceOver = (DateTime.UtcNow - _lockStartedUtc).TotalMilliseconds > 1200;
        if (graceOver)
        {
            var fg = Win32Interop.GetForegroundWindow();
            if (fg != IntPtr.Zero && fg != hWnd)
            {
                Win32Interop.GetWindowThreadProcessId(fg, out var fgPid);
                if (fgPid != 0 && fgPid != Environment.ProcessId)
                {
                    ReleaseCursorLock();
                    return;
                }
            }
        }

        Win32Interop.ClipCursorToWindow(hWnd);
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        try
        {
            var workArea = SystemParameters.WorkArea;
            if (Width > workArea.Width) Width = workArea.Width;
            if (Height > workArea.Height) Height = workArea.Height;
            Left = Math.Clamp(Left, workArea.Left, Math.Max(workArea.Left, workArea.Right - Width));
            Top = Math.Clamp(Top, workArea.Top, Math.Max(workArea.Top, workArea.Bottom - Height));

            var hWnd = new WindowInteropHelper(this).Handle;
            Win32Interop.ApplyStealthWindowStyles(hWnd, excludeFromCapture: true, clickThrough: false);

            _hotkeyService.Attach(hWnd);
            _hotkeyService.OnHotkeyPressed += OnHotkeyPressed;

            await _localStore.InitializeAsync();
            await _cvService.GetSavedProfileAsync();

            _remoteServer = new RemoteControlServer(GetRemoteSnapshot, ExecuteRemoteCommandAsync);
            _remoteServer.OnPhoneConnected += () => Dispatcher.Invoke(() => PostToHud("REMOTE_CONNECTED", new { connected = true }));
            _remoteServer.Start();

            await InitializeWebViewAsync();
            BringToFocus();
        }
        catch (Exception ex)
        {
            var logPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "EtellyAI",
                "startup.log");
            Directory.CreateDirectory(Path.GetDirectoryName(logPath)!);
            File.AppendAllText(logPath, $"[{DateTimeOffset.Now:O}] OnLoaded: {ex}\n");
        }
    }

    private async Task InitializeWebViewAsync()
    {
        await HudWebView.EnsureCoreWebView2Async();

        var wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        Directory.CreateDirectory(wwwroot);

        HudWebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
            "hud.etelly.local",
            wwwroot,
            CoreWebView2HostResourceAccessKind.Allow);

        HudWebView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
        HudWebView.CoreWebView2.Settings.AreDevToolsEnabled = true;
        await HudWebView.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache);
        HudWebView.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
        HudWebView.CoreWebView2.NavigationCompleted += async (_, _) => await PushInitialStateAsync();

        HudWebView.Source = new Uri("https://hud.etelly.local/index.html");
    }

    private async Task PushInitialStateAsync()
    {
        LoadSettings();
        var cv = await _cvService.GetSavedProfileAsync();
        PostToHud("INIT_STATE", new
        {
            profiles = PromptProfile.Defaults,
            activeProfileId = _activeProfile.Id,
            cvFileName = cv?.FileName,
            clickThrough = _isClickThrough,
            settings = new
            {
                apiUrl = _apiUrl,
                openRouterKey = _openRouterKey,
                deepgramKey = _deepgramKey
            },
            remote = _remoteServer is null ? null : new
            {
                url = _remoteServer.PairingUrl,
                qrDataUrl = _remoteServer.GenerateQrDataUrl()
            }
        });
    }

    private async void OnHotkeyPressed(HudHotkeyAction action)
    {
        switch (action)
        {
            case HudHotkeyAction.Answer:
                await TriggerAnswerAsync(_currentTranscript, _pendingScreenshotPng);
                break;
            case HudHotkeyAction.Screenshot:
                await TriggerScreenshotAndSubmitAsync();
                break;
            case HudHotkeyAction.ClearTranscript:
                _currentTranscript = string.Empty;
                PostToHud("CLEAR_TRANSCRIPT", new { });
                break;
            case HudHotkeyAction.ClearAnswer:
                PostToHud("CLEAR_ANSWER", new { });
                break;
            case HudHotkeyAction.HistoryPrev:
                PostToHud("HISTORY_NAV", new { direction = -1 });
                break;
            case HudHotkeyAction.HistoryNext:
                PostToHud("HISTORY_NAV", new { direction = 1 });
                break;
            case HudHotkeyAction.ToggleClickThrough:
                ReleaseCursorLock();
                ToggleClickThrough();
                break;
            case HudHotkeyAction.FocusHud:
                if (_isCursorLocked)
                    ReleaseCursorLock();
                else
                    await BringToFocusAndLockAsync();
                break;
        }
    }

    private async Task BringToFocusAndLockAsync()
    {
        BringToFocus();
        await Task.Delay(80);
        var hWnd = new WindowInteropHelper(this).Handle;
        var focused = Win32Interop.ForceForegroundWindow(hWnd);
        HudWebView.Focus();
        Win32Interop.LockCursorToWindow(hWnd);
        _isCursorLocked = true;
        _lockStartedUtc = DateTime.UtcNow;
        _lockTimer.Start();
        PostToHud("CURSOR_LOCK_CHANGED", new { locked = true, focused });
    }

    private void BringToFocus()
    {
        if (_isClickThrough)
        {
            _isClickThrough = false;
            var hWndClick = new WindowInteropHelper(this).Handle;
            Win32Interop.ApplyStealthWindowStyles(hWndClick, excludeFromCapture: true, clickThrough: false);
            PostToHud("CLICK_THROUGH_CHANGED", new { enabled = false });
        }

        if (WindowState == WindowState.Minimized)
            WindowState = WindowState.Normal;

        Show();
        Activate();
        var hWnd = new WindowInteropHelper(this).Handle;
        Win32Interop.ForceForegroundWindow(hWnd);
        HudWebView.Focus();
        _ = HudWebView.CoreWebView2?.ExecuteScriptAsync("window.focus();");
    }

    private void ReleaseCursorLock()
    {
        if (!_isCursorLocked) return;
        _isCursorLocked = false;
        _lockTimer.Stop();
        Win32Interop.ReleaseCursorLock();
        PostToHud("CURSOR_LOCK_CHANGED", new { locked = false });
    }

    private async void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            var action = root.GetProperty("action").GetString();
            root.TryGetProperty("payload", out var payload);
            var bridgeLog = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "EtellyAI", "bridge.log");
            Directory.CreateDirectory(Path.GetDirectoryName(bridgeLog)!);
            File.AppendAllText(bridgeLog, $"[{DateTimeOffset.Now:HH:mm:ss}] {action}\n");

            switch (action)
            {
                case "MOVE_WINDOW":
                    if (payload.TryGetProperty("dx", out var dxProp) && payload.TryGetProperty("dy", out var dyProp))
                    {
                        Left += dxProp.GetDouble();
                        Top += dyProp.GetDouble();
                    }
                    break;

                case "DRAG_WINDOW":
                    try { DragMove(); } catch { }
                    break;

                case "TRIGGER_ANSWER":
                    var q = payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("question", out var qProp)
                        ? qProp.GetString() ?? _currentTranscript
                        : _currentTranscript;
                    await TriggerAnswerAsync(q, _pendingScreenshotPng);
                    break;

                case "CLEAR_TRANSCRIPT":
                    _currentTranscript = string.Empty;
                    break;

                case "TRIGGER_SCREENSHOT":
                    await TriggerScreenshotAndSubmitAsync();
                    break;

                case "CLEAR_SCREENSHOT":
                    _pendingScreenshotPng = null;
                    break;

                case "SUBMIT_CHAT":
                    var chatText = payload.GetProperty("text").GetString() ?? string.Empty;
                    await TriggerAnswerAsync(chatText, _pendingScreenshotPng);
                    break;

                case "UPLOAD_CV":
                    await UploadCvAsync();
                    break;

                case "CLEAR_CV":
                    await _cvService.ClearProfileAsync();
                    PostToHud("CV_UPDATED", new { fileName = (string?)null });
                    break;

                case "SELECT_PROFILE":
                    var profileId = payload.GetProperty("profileId").GetString();
                    _activeProfile = PromptProfile.Defaults.FirstOrDefault(p => p.Id == profileId) ?? _activeProfile;
                    PostToHud("PROFILE_UPDATED", new { activeProfileId = _activeProfile.Id });
                    break;

                case "TOGGLE_CLICK_THROUGH":
                    ToggleClickThrough();
                    break;

                case "SAVE_SETTINGS":
                    _apiUrl = payload.TryGetProperty("apiUrl", out var urlProp) ? urlProp.GetString() ?? string.Empty : string.Empty;
                    _openRouterKey = payload.TryGetProperty("openRouterKey", out var orProp) ? orProp.GetString() ?? string.Empty : string.Empty;
                    _deepgramKey = payload.TryGetProperty("deepgramKey", out var dgProp) ? dgProp.GetString() ?? string.Empty : string.Empty;
                    SaveSettings();
                    _scoringClient.OpenRouterApiKey = _openRouterKey;
                    break;

                case "TOGGLE_MIC":
                    var micEnabled = payload.TryGetProperty("enabled", out var micProp) && micProp.GetBoolean();
                    if (micEnabled)
                        await StartLiveSttAsync();
                    else
                        await StopLiveSttAsync();
                    break;

                case "RELEASE_CURSOR_LOCK":
                    ReleaseCursorLock();
                    break;

                case "SET_OPACITY":
                    if (payload.TryGetProperty("opacity", out var opProp))
                        Opacity = Math.Clamp(opProp.GetDouble(), 0.35, 1.0);
                    break;

                case "START_SESSION":
                    _sessionActive = true;
                    await StartLiveSttAsync();
                    break;

                case "END_SESSION":
                    _sessionActive = false;
                    await StopLiveSttAsync();
                    break;

                case "REGENERATE_REMOTE_QR":
                    if (_remoteServer is not null)
                    {
                        var url = _remoteServer.RegeneratePairing();
                        PostToHud("REMOTE_UPDATED", new { url, qrDataUrl = _remoteServer.GenerateQrDataUrl() });
                    }
                    break;

                case "EXIT_APP":
                    Close();
                    break;
            }
        }
        catch (Exception ex)
        {
            var logPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "EtellyAI",
                "startup.log");
            Directory.CreateDirectory(Path.GetDirectoryName(logPath)!);
            File.AppendAllText(logPath, $"[{DateTimeOffset.Now:O}] WebMessage: {ex}\n");
        }
    }

    private async Task TriggerScreenshotAndSubmitAsync()
    {
        var png = await _screenCapture.CapturePrimaryScreenPngAsync();
        if (png is null || png.Length == 0) return;

        _pendingScreenshotPng = png;
        PostToHud("SCREENSHOT_CAPTURED", new
        {
            previewDataUrl = $"data:image/png;base64,{Convert.ToBase64String(png)}",
            sizeKb = png.Length / 1024
        });

        await TriggerAnswerAsync(_currentTranscript, png);
        _pendingScreenshotPng = null;
    }

    private async Task TriggerAnswerAsync(string question, byte[]? screenshotPng)
    {
        PostToHud("STREAM_START", new { });
        var cv = await _cvService.GetSavedProfileAsync();
        var response = await _scoringClient.GenerateAnswerAsync(question, _activeProfile, cv, screenshotPng);
        _latestResponse = response;
        _sessionActive = true;
        PostToHud("NEW_ANSWER", new { turn = response });
    }

    private async Task UploadCvAsync()
    {
        BringToFocus();
        var dialog = new OpenFileDialog
        {
            Title = "Upload CV / Resume for EtellyAI",
            Filter = "Resume Files (*.pdf;*.docx;*.txt;*.md)|*.pdf;*.docx;*.txt;*.md|All Files (*.*)|*.*"
        };

        if (dialog.ShowDialog(this) != true) return;

        var profile = await _cvService.LoadFromFileAsync(dialog.FileName);
        PostToHud("CV_UPDATED", new { fileName = profile.FileName });
    }

    private void ToggleClickThrough()
    {
        _isClickThrough = !_isClickThrough;
        var hWnd = new WindowInteropHelper(this).Handle;
        Win32Interop.ApplyStealthWindowStyles(hWnd, excludeFromCapture: true, clickThrough: _isClickThrough);
        PostToHud("CLICK_THROUGH_CHANGED", new { enabled = _isClickThrough });
    }

    private void PostToHud(string type, object data)
    {
        if (HudWebView.CoreWebView2 is null) return;
        var json = JsonSerializer.Serialize(new { type, data }, JsonOptions);
        HudWebView.CoreWebView2.PostWebMessageAsJson(json);
    }

    private void LoadSettings()
    {
        if (!File.Exists(SettingsPath)) return;
        try
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(SettingsPath));
            var root = doc.RootElement;
            if (root.TryGetProperty("apiUrl", out var u)) _apiUrl = u.GetString() ?? string.Empty;
            if (root.TryGetProperty("openRouterKey", out var o)) _openRouterKey = o.GetString() ?? string.Empty;
            if (root.TryGetProperty("deepgramKey", out var d)) _deepgramKey = d.GetString() ?? string.Empty;
            _scoringClient.OpenRouterApiKey = _openRouterKey;
        }
        catch { }
    }

    private void SaveSettings()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
        var json = JsonSerializer.Serialize(new
        {
            apiUrl = _apiUrl,
            openRouterKey = _openRouterKey,
            deepgramKey = _deepgramKey
        }, JsonOptions);
        File.WriteAllText(SettingsPath, json);
    }

    private async Task StartLiveSttAsync()
    {
        if (string.IsNullOrWhiteSpace(_deepgramKey)) return;
        await StopLiveSttAsync();

        var uri = new Uri("wss://api.deepgram.com/v1/listen?encoding=linear16&sample_rate=16000&channels=1&interim_results=true");
        _sttClient = new SttWebSocketClient(uri, _deepgramKey);
        _sttClient.OnFinal += evt =>
        {
            Dispatcher.Invoke(() =>
            {
                _currentTranscript = string.IsNullOrWhiteSpace(_currentTranscript)
                    ? evt.Text
                    : $"{_currentTranscript} {evt.Text}";
                PostToHud("TRANSCRIPT_CHUNK", new { text = evt.Text });
            });
        };

        _micCapture.OnChunk += OnMicChunk;
        await _sttClient.StartAsync();
        await _micCapture.StartAsync();
    }

    private async Task StopLiveSttAsync()
    {
        _micCapture.OnChunk -= OnMicChunk;
        await _micCapture.StopAsync();
        if (_sttClient is not null)
        {
            await _sttClient.DisposeAsync();
            _sttClient = null;
        }
    }

    private void OnMicChunk(EtellyAI.Core.Interfaces.AudioChunk chunk)
    {
        if (_sttClient is not null)
            _ = _sttClient.SendAsync(chunk);
    }

    private RemoteHudSnapshot GetRemoteSnapshot()
    {
        return new RemoteHudSnapshot(
            SessionActive: _sessionActive,
            HoverThrough: _isClickThrough,
            FocusLocked: _isCursorLocked,
            Transcript: _currentTranscript,
            Question: _latestResponse?.Question,
            LeadThesis: _latestResponse?.LeadThesis,
            Bullets: _latestResponse?.Bullets.Select(b => $"{b.Label}: {b.Detail}").ToList() ?? [],
            ClosingCue: _latestResponse?.ClosingCue);
    }

    private Task ExecuteRemoteCommandAsync(string action, string? text)
    {
        return Dispatcher.InvokeAsync(async () =>
        {
            switch (action)
            {
                case "START_SESSION":
                    _sessionActive = true;
                    PostToHud("SESSION_SYNC", new { active = true });
                    await StartLiveSttAsync();
                    break;
                case "END_SESSION":
                    _sessionActive = false;
                    PostToHud("SESSION_SYNC", new { active = false });
                    await StopLiveSttAsync();
                    break;
                case "TRIGGER_ANSWER":
                    await TriggerAnswerAsync(_currentTranscript, _pendingScreenshotPng);
                    break;
                case "TRIGGER_SCREENSHOT":
                    await TriggerScreenshotAndSubmitAsync();
                    break;
                case "SUBMIT_CHAT":
                    if (!string.IsNullOrWhiteSpace(text))
                        await TriggerAnswerAsync(text, _pendingScreenshotPng);
                    break;
                case "CLEAR_TRANSCRIPT":
                    _currentTranscript = string.Empty;
                    PostToHud("CLEAR_TRANSCRIPT", new { });
                    break;
                case "CLEAR_ANSWER":
                    _latestResponse = null;
                    PostToHud("CLEAR_ANSWER", new { });
                    break;
                case "HISTORY_PREV":
                    PostToHud("HISTORY_NAV", new { direction = -1 });
                    break;
                case "HISTORY_NEXT":
                    PostToHud("HISTORY_NAV", new { direction = 1 });
                    break;
                case "SCROLL_UP":
                    PostToHud("SCROLL_ANSWER", new { delta = -80 });
                    break;
                case "SCROLL_DOWN":
                    PostToHud("SCROLL_ANSWER", new { delta = 80 });
                    break;
                case "TOGGLE_FOCUS":
                    if (_isCursorLocked) ReleaseCursorLock();
                    else await BringToFocusAndLockAsync();
                    break;
                case "TOGGLE_CLICK_THROUGH":
                    ReleaseCursorLock();
                    ToggleClickThrough();
                    break;
            }
        }).Task;
    }

    private async void OnClosed(object? sender, EventArgs e)
    {
        ReleaseCursorLock();
        _hotkeyService.Dispose();
        if (_remoteServer is not null) await _remoteServer.DisposeAsync();
        await StopLiveSttAsync();
        Application.Current.Shutdown();
    }
}
