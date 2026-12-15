using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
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

    private PromptProfile _activeProfile = PromptProfile.Defaults[0];
    private string _currentTranscript = "How do you handle state in a distributed system?";
    private byte[]? _pendingScreenshotPng;
    private bool _isClickThrough;
    private bool _isCursorLocked;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public MainWindow()
    {
        InitializeComponent();
        _cvService = new CvContextService(_localStore);
        Loaded += OnLoaded;
        Closed += OnClosed;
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
        var cv = await _cvService.GetSavedProfileAsync();
        PostToHud("INIT_STATE", new
        {
            profiles = PromptProfile.Defaults,
            activeProfileId = _activeProfile.Id,
            cvFileName = cv?.FileName,
            clickThrough = _isClickThrough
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
        Win32Interop.ForceForegroundWindow(hWnd);
        HudWebView.Focus();
        Win32Interop.LockCursorToWindow(hWnd);
        _isCursorLocked = true;
        PostToHud("CURSOR_LOCK_CHANGED", new { locked = true });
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

                case "RELEASE_CURSOR_LOCK":
                    ReleaseCursorLock();
                    break;

                case "SET_OPACITY":
                    if (payload.TryGetProperty("opacity", out var opProp))
                        Opacity = Math.Clamp(opProp.GetDouble(), 0.35, 1.0);
                    break;

                case "END_SESSION":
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

    private void OnClosed(object? sender, EventArgs e)
    {
        ReleaseCursorLock();
        _hotkeyService.Dispose();
        Application.Current.Shutdown();
    }
}
