using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using EtellyAI.Core.Models;
using EtellyAI.Core.Security;
using EtellyAI.Windows.Services;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace EtellyAI.Windows;

public partial class MainWindow : Window
{
    private readonly LocalStore _localStore = new();
    private readonly CvContextService _cvService;
    private readonly AiMemoryService _aiMemory;
    private readonly ScreenCaptureService _screenCapture = new();
    private readonly ScoringClient _scoringClient = new();
    private readonly GlobalHotkeyService _hotkeyService = new();
    private readonly WasapiMicCapture _micCapture = new();
    private readonly WasapiSystemAudioCapture _systemAudioCapture = new();
    private readonly UnifiedCloudClient _cloudClient = new();
    private readonly AutoUpdateService _autoUpdater = new();
    private readonly CancellationTokenSource _appLifetimeCts = new();
    private ReleaseManifest? _pendingUpdateManifest;
    private bool _isUpdating;
    private SttWebSocketClient? _micSttClient;
    private SttWebSocketClient? _systemSttClient;
    private RemoteControlServer? _remoteServer;
    private bool _micEnabled = false;
    private bool _systemAudioEnabled = true;
    private double _micLevel;
    private double _systemLevel;
    private DateTime _lastLevelSentUtc = DateTime.MinValue;
    private UserWalletState _wallet = UserWalletState.Default();
    private StoredLicenseVault _licenseVault = StoredLicenseVault.Empty();
    private static readonly System.Net.Http.HttpClient LicenseSyncHttp = new() { Timeout = TimeSpan.FromSeconds(4) };
    private readonly DispatcherTimer _sttMeterTimer = new() { Interval = TimeSpan.FromSeconds(15) };
    private static readonly TimeSpan SttInactivityTimeout = TimeSpan.FromMinutes(2);
    private const double SttAudioActivityThreshold = 0.015;
    private readonly DispatcherTimer _sttInactivityTimer = new() { Interval = TimeSpan.FromSeconds(10) };
    private DateTime _lastSttActivityUtc = DateTime.UtcNow;
    private bool _sttLiveConnected;

    private PromptProfile _activeProfile = PromptProfile.Defaults[0];
    private string _currentTranscript = string.Empty;
    private string _latestPartialTranscript = string.Empty;
    private string _lastFinalChunk = string.Empty;
    private DateTime _lastFinalUtc = DateTime.MinValue;
    private bool _autoAnswerEnabled = true;
    private bool _autoAnswerPaused = false;
    private string _lastAutoAnsweredQuestion = string.Empty;
    private CancellationTokenSource? _answerCts;
    private readonly DispatcherTimer _autoAnswerTimer = new() { Interval = TimeSpan.FromMilliseconds(750) };
    private TeleprompterResponse? _latestResponse;
    private byte[]? _pendingScreenshotPng;
    private bool _sessionActive;
    private bool _isClosing;
    private bool _isOwnDialogOpen;
    private bool _isClickThrough;
    private bool _isCursorLocked;
    private bool _isCollapsedToEdge;
    private double _restoreLeft;
    private double _restoreTop;
    private double _restoreWidth = 740;
    private double _restoreHeight = 590;
    private DateTime _lockStartedUtc;
    private readonly DispatcherTimer _lockTimer = new() { Interval = TimeSpan.FromMilliseconds(150) };
    private readonly DispatcherTimer _topmostWatchdog = new() { Interval = TimeSpan.FromMilliseconds(450) };

    private string _apiUrl = string.Empty;
    private string _openRouterKey = string.Empty;
    private string _deepgramKey = string.Empty;
    private string _aiModel = "openai/gpt-4o-mini";

    private static readonly string SettingsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "EtellyAI",
        "settings.json");

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public MainWindow()
    {
        InitializeComponent();
        _cvService = new CvContextService(_localStore);
        _aiMemory = new AiMemoryService(_localStore);
        _lockTimer.Tick += OnLockTimerTick;
        _topmostWatchdog.Tick += OnTopmostWatchdogTick;
        _topmostWatchdog.Start();
        Deactivated += (_, _) => ReassertTopmost();
        Activated += (_, _) => _ = _cloudClient.FetchBalanceAsync();
        _cloudClient.OnBalanceUpdated += bal => Dispatcher.BeginInvoke(() =>
        {
            _wallet = _wallet with { CreditsRemaining = Math.Max(0, bal), UpdatedAt = DateTimeOffset.UtcNow };
            PostToHud("WALLET_UPDATED", BuildWalletPayload());
        });
        _sttMeterTimer.Tick += OnSttMeterTick;
        _sttMeterTimer.Start();
        _sttInactivityTimer.Tick += OnSttInactivityTick;
        _autoAnswerTimer.Tick += OnAutoAnswerTick;
        _scoringClient.OnStreamPreview += preview =>
        {
            Dispatcher.BeginInvoke(() => PostToHud("STREAM_DELTA", new { text = preview }));
        };
        Loaded += OnLoaded;
        Closed += OnClosed;
    }

    /// <summary>
    /// While focus mode is on: keep the clip rectangle glued to the HUD (it follows drags and survives
    /// Windows silently resetting ClipCursor), and auto-release if the HUD is no longer the foreground
    /// window so the user is never trapped inside an inactive window.
    /// </summary>
    private void OnTopmostWatchdogTick(object? sender, EventArgs e) => ReassertTopmost();

    private void ReassertTopmost()
    {
        if (_isClosing || _isOwnDialogOpen || WindowState == WindowState.Minimized) return;
        var hWnd = new WindowInteropHelper(this).Handle;
        if (hWnd != IntPtr.Zero)
            Win32Interop.EnsureTopmostAboveModals(hWnd);
    }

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

            UnifiedCloudClient.RegisterCustomUriScheme();
            AutoUpdateService.CleanupPreviousUpdateArtifacts();
            _cloudClient.ConfigureApiBase(_apiUrl);
            _ = _cloudClient.TryRestoreSavedSessionAsync(_appLifetimeCts.Token);
            _ = RunDelayedUpdateCheckAsync(_appLifetimeCts.Token);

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

        // Serve HUD assets from encrypted/embedded binary resources (no loose wwwroot/ needed in Release)
        HudWebView.CoreWebView2.AddWebResourceRequestedFilter("https://hud.etelly.local/*", CoreWebView2WebResourceContext.All);
        HudWebView.CoreWebView2.WebResourceRequested += (_, args) =>
        {
            if (!Uri.TryCreate(args.Request.Uri, UriKind.Absolute, out var uri)) return;
            var relPath = uri.AbsolutePath.TrimStart('/');
            if (string.IsNullOrWhiteSpace(relPath)) relPath = "index.html";

            var contentType = Path.GetExtension(relPath).ToLowerInvariant() switch
            {
                ".html" => "text/html; charset=utf-8",
                ".js" => "application/javascript; charset=utf-8",
                ".css" => "text/css; charset=utf-8",
                ".svg" => "image/svg+xml",
                ".png" => "image/png",
                ".json" => "application/json; charset=utf-8",
                _ => "application/octet-stream"
            };

#if DEBUG
            var diskPath = Path.Combine(AppContext.BaseDirectory, "wwwroot", relPath.Replace('/', Path.DirectorySeparatorChar));
            if (File.Exists(diskPath))
            {
                var fs = File.OpenRead(diskPath);
                args.Response = HudWebView.CoreWebView2.Environment.CreateWebResourceResponse(
                    fs, 200, "OK", $"Content-Type: {contentType}\r\nCache-Control: no-store");
                return;
            }
#endif
            var resName = "EtellyAI.Windows.wwwroot." + relPath.Replace('/', '.').Replace('\\', '.');
            var stream = typeof(MainWindow).Assembly.GetManifestResourceStream(resName);
            if (stream is not null)
            {
                args.Response = HudWebView.CoreWebView2.Environment.CreateWebResourceResponse(
                    stream, 200, "OK", $"Content-Type: {contentType}\r\nCache-Control: no-store");
            }
            else
            {
                args.Response = HudWebView.CoreWebView2.Environment.CreateWebResourceResponse(
                    Stream.Null, 404, "Not Found", "Content-Type: text/plain");
            }
        };

        HudWebView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
        HudWebView.CoreWebView2.Settings.IsStatusBarEnabled = false;
        HudWebView.CoreWebView2.Settings.IsZoomControlEnabled = false;
#if DEBUG
        HudWebView.CoreWebView2.Settings.AreDevToolsEnabled = true;
#else
        HudWebView.CoreWebView2.Settings.AreDevToolsEnabled = false;
        HudWebView.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled = false;
#endif
        await HudWebView.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache);
        HudWebView.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
        HudWebView.CoreWebView2.NavigationCompleted += async (_, _) => await PushInitialStateAsync();

        HudWebView.Source = new Uri("https://hud.etelly.local/index.html");
    }

    private async Task PushInitialStateAsync()
    {
        _ = Task.Run(async () =>
        {
            await DnsResolver.PrewarmAsync("api.eu.deepgram.com", "openrouter.ai");
            await ScoringClient.PrewarmConnectionAsync();
        });
        LoadSettings();
        _licenseVault = LicenseGuardStore.TouchClock(LicenseGuardStore.Load());
        await _aiMemory.InitializeAsync();
        var cv = await _cvService.GetSavedProfileAsync();
        var onboarding = await _localStore.GetOnboardingStateAsync();
        _wallet = await _localStore.GetWalletStateAsync();
        _ = SyncLicenseOnlineAsync();
        PostToHud("INIT_STATE", new
        {
            appVersion = UpdateConfig.CurrentVersionString,
            profiles = PromptProfile.Defaults,
            activeProfileId = _activeProfile.Id,
            cvFileName = cv?.FileName,
            clickThrough = _isClickThrough,
            onboarding = new
            {
                isOnboarded = onboarding.IsOnboarded,
                userName = onboarding.UserName,
                targetRole = onboarding.TargetRole,
                preferredModel = onboarding.PreferredModel
            },
            wallet = BuildWalletPayload(),
            license = BuildLicensePayload(),
            tiers = PlanTierDefinition.All,
            settings = new
            {
                aiModel = _aiModel
            },
            models = ModelPricingRegistry.Catalog.Select(m => new
            {
                id = m.Id,
                name = m.Name,
                provider = m.Provider,
                tier = m.Tier,
                burnRate = m.TypicalBurnCredits
            }).ToArray(),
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
                await TriggerAnswerAsync(GetEffectiveTranscript(), _pendingScreenshotPng);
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
                        ? qProp.GetString()
                        : null;
                    var effectiveQ = string.IsNullOrWhiteSpace(q) ? GetEffectiveTranscript() : q;
                    await TriggerAnswerAsync(effectiveQ, _pendingScreenshotPng);
                    break;

                case "CLEAR_TRANSCRIPT":
                    _currentTranscript = string.Empty;
                    _latestPartialTranscript = string.Empty;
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
                    await _aiMemory.LearnFromCvAsync(null);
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
                    var previousDeepgramKey = _deepgramKey;
                    if (payload.TryGetProperty("apiUrl", out var urlProp) && !string.IsNullOrWhiteSpace(urlProp.GetString()))
                        _apiUrl = urlProp.GetString()!;
                    if (payload.TryGetProperty("openRouterKey", out var orProp) && !string.IsNullOrWhiteSpace(orProp.GetString()))
                        _openRouterKey = orProp.GetString()!;
                    if (payload.TryGetProperty("deepgramKey", out var dgProp) && !string.IsNullOrWhiteSpace(dgProp.GetString()))
                        _deepgramKey = dgProp.GetString()!;
                    _aiModel = payload.TryGetProperty("aiModel", out var mProp) ? mProp.GetString() ?? "openai/gpt-4o-mini" : _aiModel;
                    if (_aiModel.StartsWith("deepseek/", StringComparison.OrdinalIgnoreCase)) _aiModel = "openai/gpt-4o-mini";
                    SaveSettings();
                    _scoringClient.OpenRouterApiKey = _openRouterKey;
                    _scoringClient.OpenRouterModel = _aiModel;
                    if (_sessionActive && !string.Equals(previousDeepgramKey, _deepgramKey, StringComparison.Ordinal))
                    {
                        await StartLiveSttAsync();
                    }
                    break;

                case "TOGGLE_MIC":
                    _micEnabled = payload.TryGetProperty("enabled", out var micProp) && micProp.GetBoolean();
                    if (_sessionActive)
                    {
                        if (_micEnabled) await StartMicPipelineAsync();
                        else await StopMicPipelineAsync();
                    }
                    break;

                case "TOGGLE_SYSTEM_AUDIO":
                    _systemAudioEnabled = payload.TryGetProperty("enabled", out var sysProp) && sysProp.GetBoolean();
                    if (_sessionActive)
                    {
                        if (_systemAudioEnabled) await StartSystemAudioPipelineAsync();
                        else await StopSystemAudioPipelineAsync();
                    }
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
                    _currentTranscript = string.Empty;
                    _latestPartialTranscript = string.Empty;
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

                case "COMPLETE_ONBOARDING":
                    {
                        var userName = payload.TryGetProperty("userName", out var un) ? un.GetString()?.Trim() ?? string.Empty : string.Empty;
                        var targetRole = payload.TryGetProperty("targetRole", out var tr) ? tr.GetString()?.Trim() ?? string.Empty : string.Empty;
                        var model = payload.TryGetProperty("preferredModel", out var pm) ? pm.GetString()?.Trim() ?? _aiModel : _aiModel;
                        var orKey = payload.TryGetProperty("openRouterKey", out var ork) ? ork.GetString()?.Trim() ?? string.Empty : string.Empty;
                        var dgKey = payload.TryGetProperty("deepgramKey", out var dgk) ? dgk.GetString()?.Trim() ?? string.Empty : string.Empty;

                        if (!string.IsNullOrWhiteSpace(orKey)) _openRouterKey = orKey;
                        if (!string.IsNullOrWhiteSpace(dgKey)) _deepgramKey = dgKey;
                        if (!string.IsNullOrWhiteSpace(model)) _aiModel = model;

                        SaveSettings();
                        _scoringClient.OpenRouterApiKey = _openRouterKey;
                        _scoringClient.OpenRouterModel = _aiModel;

                        var planTier = payload.TryGetProperty("planTier", out var ptProp) ? ptProp.GetString()?.Trim() ?? "free" : "free";
                        var now = DateTimeOffset.UtcNow;
                        var completed = new UserOnboardingState(
                            IsOnboarded: true,
                            UserName: userName,
                            TargetRole: targetRole,
                            PreferredModel: _aiModel,
                            CompletedAt: now,
                            UpdatedAt: now);
                        await _localStore.SaveOnboardingStateAsync(completed);
                        _aiMemory.UpdateOnboardingProfile(completed);

                        PostToHud("ONBOARDING_UPDATED", new
                        {
                            isOnboarded = true,
                            userName = completed.UserName,
                            targetRole = completed.TargetRole,
                            preferredModel = completed.PreferredModel,
                            aiModel = _aiModel,
                            wallet = BuildWalletPayload()
                        });
                    }
                    break;

                case "ACTIVATE_PLAN":
                    // Disabled: credits can only be added via cryptographically signed ACTIVATE_LICENSE keys.
                    PostToHud("WALLET_UPDATED", BuildWalletPayload());
                    break;

                case "ACTIVATE_LICENSE":
                    {
                        if (IntegrityGuard.IsTamperedOrDebugged())
                        {
                            PostToHud("LICENSE_RESULT", new
                            {
                                ok = false,
                                status = "IntegrityFailed",
                                message = "Security check failed. Close any debugger or inspection tool and retry.",
                                license = BuildLicensePayload()
                            });
                            break;
                        }

                        var rawKey = payload.TryGetProperty("licenseKey", out var lkProp) ? lkProp.GetString()?.Trim() ?? string.Empty : string.Empty;
                        var hwid = MachineIdProvider.GetMachineId();
                        var check = LicenseCryptoService.VerifyLicenseWithDer(
                            rawKey,
                            EmbeddedLicensePublicKey.GetPublicKeyDer(),
                            currentMachineId: hwid,
                            nowUtc: DateTimeOffset.UtcNow,
                            lastSeenUtc: _licenseVault.LastSeenUtc,
                            redeemedLicenseIds: _licenseVault.RedeemedLicenseIds);

                        if (!check.IsValid || check.Payload is null)
                        {
                            PostToHud("LICENSE_RESULT", new
                            {
                                ok = false,
                                status = check.Status.ToString(),
                                message = check.Message,
                                license = BuildLicensePayload()
                            });
                            break;
                        }

                        var lp = check.Payload;
                        _licenseVault = LicenseGuardStore.RecordActivation(_licenseVault, lp);
                        _wallet = _wallet with
                        {
                            PlanTierId = PlanTierDefinition.GetById(lp.PlanTier).Id,
                            CreditsRemaining = lp.Credits,
                            SttSecondsUsed = 0,
                            UpdatedAt = DateTimeOffset.UtcNow
                        };
                        await _localStore.SaveWalletStateAsync(_wallet, "LICENSE_ACTIVATE", lp.Credits, $"License {lp.LicenseId}");

                        var ob = await _localStore.GetOnboardingStateAsync();
                        if (!ob.IsOnboarded)
                        {
                            var completed = ob with
                            {
                                IsOnboarded = true,
                                UserName = string.IsNullOrWhiteSpace(lp.UserName) ? lp.Email : lp.UserName,
                                CompletedAt = DateTimeOffset.UtcNow,
                                UpdatedAt = DateTimeOffset.UtcNow
                            };
                            await _localStore.SaveOnboardingStateAsync(completed);
                            PostToHud("ONBOARDING_UPDATED", new
                            {
                                isOnboarded = true,
                                userName = completed.UserName,
                                targetRole = completed.TargetRole,
                                preferredModel = _aiModel,
                                aiModel = _aiModel,
                                wallet = BuildWalletPayload()
                            });
                        }

                        PostToHud("WALLET_UPDATED", BuildWalletPayload());
                        _cloudClient.ConfigureApiBase(_apiUrl);
                        _ = _cloudClient.ExchangeLicenseKeyAsync(rawKey, hwid);
                        PostToHud("LICENSE_RESULT", new
                        {
                            ok = true,
                            status = "Valid",
                            message = $"Activated {lp.PlanTier.ToUpperInvariant()} ({lp.Credits:N0} credits) — valid until {lp.ExpiresAtUtc:yyyy-MM-dd}",
                            license = BuildLicensePayload()
                        });

                        _ = SyncLicenseOnlineAsync();
                    }
                    break;

                case "TOGGLE_DEEP_REASONING":
                    {
                        var enabled = payload.TryGetProperty("enabled", out var drProp) && drProp.GetBoolean();
                        _wallet = _wallet with { DeepReasoningEnabled = enabled, UpdatedAt = DateTimeOffset.UtcNow };
                        await _localStore.SaveWalletStateAsync(_wallet);
                        PostToHud("WALLET_UPDATED", BuildWalletPayload());
                    }
                    break;

                case "TOGGLE_AUTO_ANSWER":
                    _autoAnswerEnabled = payload.TryGetProperty("enabled", out var aaProp) && aaProp.GetBoolean();
                    if (!_autoAnswerEnabled)
                    {
                        _autoAnswerPaused = false;
                        _autoAnswerTimer.Stop();
                    }
                    break;

                case "TOGGLE_AUTO_PAUSE":
                    _autoAnswerPaused = payload.TryGetProperty("paused", out var apProp) && apProp.GetBoolean();
                    if (_autoAnswerPaused) _autoAnswerTimer.Stop();
                    break;

                case "EXPAND_DETAIL":
                    {
                        var detailQ = payload.TryGetProperty("question", out var dqProp) ? dqProp.GetString() : null;
                        var prevThesis = payload.TryGetProperty("previousThesis", out var ptProp) ? ptProp.GetString() : null;
                        var targetQ = !string.IsNullOrWhiteSpace(detailQ) ? detailQ : (_latestResponse?.Question ?? GetEffectiveTranscript());
                        var expandedPrompt = string.IsNullOrWhiteSpace(prevThesis)
                            ? $"Provide a deeper, broader-scope answer with concrete details and coverage for: {targetQ}"
                            : $"Expand in much greater depth, scope, and practical detail on this question: {targetQ}\n(Building on initial answer: {prevThesis})";
                        await TriggerAnswerAsync(expandedPrompt, _pendingScreenshotPng, expandedDetail: true);
                    }
                    break;

                case "RESET_ONBOARDING":
                    {
                        await _localStore.ResetOnboardingAsync();
                        var reset = await _localStore.GetOnboardingStateAsync();
                        PostToHud("ONBOARDING_UPDATED", new
                        {
                            isOnboarded = reset.IsOnboarded,
                            userName = reset.UserName,
                            targetRole = reset.TargetRole,
                            preferredModel = reset.PreferredModel,
                            aiModel = _aiModel
                        });
                    }
                    break;

                case "COLLAPSE_TO_EDGE":
                    SetCollapsedToEdge(true);
                    break;

                case "RESTORE_FROM_EDGE":
                    SetCollapsedToEdge(false);
                    break;

                case "CHECK_FOR_UPDATES":
                    {
                        var upd = await _autoUpdater.CheckForUpdateAsync();
                        if (upd.UpdateAvailable && upd.Manifest is not null)
                        {
                            _pendingUpdateManifest = upd.Manifest;
                            PostToHud("UPDATE_AVAILABLE", new
                            {
                                version = upd.Manifest.Version,
                                currentVersion = upd.CurrentVersion,
                                releaseNotes = upd.Manifest.ReleaseNotes ?? "New improvements and fixes."
                            });
                        }
                        else
                        {
                            PostToHud("UPDATE_STATUS", new { message = $"You're on v{upd.CurrentVersion}." });
                        }
                    }
                    break;

                case "INSTALL_UPDATE":
                    {
                        if (_pendingUpdateManifest is null || _isUpdating) break;
                        _isUpdating = true;
                        try
                        {
                            var targetVer = _pendingUpdateManifest.Version;
                            var (ok, msg) = await _autoUpdater.DownloadVerifyAndScheduleSwapAsync(
                                _pendingUpdateManifest,
                                onProgress: (stage, pct) => Dispatcher.BeginInvoke(() =>
                                    PostToHud("UPDATE_PROGRESS", new { version = targetVer, stage, percent = pct })),
                                ct: _appLifetimeCts.Token);
                            PostToHud("UPDATE_STATUS", new { message = msg, ok });
                            if (ok)
                            {
                                await Task.Delay(500);
                                Application.Current.Shutdown();
                            }
                        }
                        finally
                        {
                            _isUpdating = false;
                        }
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

    private async Task RunDelayedUpdateCheckAsync(CancellationToken ct)
    {
        try
        {
            await Task.Delay(5000, ct);
            if (_isClosing || ct.IsCancellationRequested) return;
            var upd = await _autoUpdater.CheckForUpdateAsync(ct);
            if (!_isClosing && upd.UpdateAvailable && upd.Manifest is not null)
            {
                _pendingUpdateManifest = upd.Manifest;
                await Dispatcher.InvokeAsync(() => PostToHud("UPDATE_AVAILABLE", new
                {
                    version = upd.Manifest.Version,
                    currentVersion = upd.CurrentVersion,
                    releaseNotes = upd.Manifest.ReleaseNotes ?? "New update ready."
                }));
            }
        }
        catch { }
    }

    private void SetCollapsedToEdge(bool collapsed)
    {
        if (collapsed == _isCollapsedToEdge) return;

        var workArea = SystemParameters.WorkArea;
        if (collapsed)
        {
            if (_isCursorLocked) ReleaseCursorLock();
            _restoreLeft = Left;
            _restoreTop = Top;
            _restoreWidth = Width > 140 ? Width : 740;
            _restoreHeight = Height > 100 ? Height : 590;

            _isCollapsedToEdge = true;
            MinWidth = 100;
            MinHeight = 36;
            Width = 114;
            Height = 44;
            Left = workArea.Right - Width;
            Top = Math.Clamp(_restoreTop + 6, workArea.Top + 12, Math.Max(workArea.Top + 12, workArea.Bottom - Height - 12));
            ReassertTopmost();
            PostToHud("COLLAPSE_STATE_CHANGED", new { collapsed = true });
        }
        else
        {
            _isCollapsedToEdge = false;
            MinWidth = 460;
            MinHeight = 320;
            Width = Math.Min(_restoreWidth > 0 ? _restoreWidth : 740, workArea.Width);
            Height = Math.Min(_restoreHeight > 0 ? _restoreHeight : 590, workArea.Height);
            Left = Math.Clamp(_restoreLeft, workArea.Left, Math.Max(workArea.Left, workArea.Right - Width));
            Top = Math.Clamp(_restoreTop, workArea.Top, Math.Max(workArea.Top, workArea.Bottom - Height));
            ReassertTopmost();
            BringToFocus();
            PostToHud("COLLAPSE_STATE_CHANGED", new { collapsed = false });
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

    private string GetEffectiveTranscript()
    {
        if (string.IsNullOrWhiteSpace(_latestPartialTranscript))
            return _currentTranscript.Trim();
        if (string.IsNullOrWhiteSpace(_currentTranscript))
            return _latestPartialTranscript.Trim();
        return $"{_currentTranscript} {_latestPartialTranscript}".Trim();
    }

    private async Task TriggerAnswerAsync(string question, byte[]? screenshotPng, bool consumeTranscript = false, bool expandedDetail = false)
    {
        var blockReason = GetLicenseOrCreditBlockReason();
        if (blockReason is not null)
        {
            await StopLiveSttAsync();
            PostToHud("NEW_ANSWER", new
            {
                turn = new TeleprompterResponse(
                    Id: Guid.NewGuid().ToString("N"),
                    Question: string.IsNullOrWhiteSpace(question) ? "License Check" : question,
                    LeadThesis: blockReason,
                    Bullets: [new("", "Open Settings (gear icon) and paste a new signed EtellyAI license key to continue.")],
                    ClosingCue: $"Machine ID: {MachineIdProvider.GetMachineId()}",
                    Timestamp: DateTime.Now.ToString("HH:mm"))
            });
            return;
        }

        _autoAnswerTimer.Stop();
        _answerCts?.Cancel();
        _answerCts?.Dispose();
        _answerCts = new CancellationTokenSource();
        var ct = _answerCts.Token;

        PostToHud("STREAM_START", new { });
        var cv = _aiMemory.CachedCv;
        var hadScreenshot = screenshotPng is { Length: > 0 };
        var useReasoningModel = _wallet.DeepReasoningEnabled ||
            expandedDetail ||
            string.Equals(_activeProfile.Id, "domain-reasoning", StringComparison.OrdinalIgnoreCase);
        var currentCatalog = ModelPricingRegistry.FindCatalogItem(_aiModel);
        var billingModelId = useReasoningModel && (currentCatalog is null || currentCatalog.TypicalBurnCredits < 47.0)
            ? "gpt-6.2-sol"
            : _aiModel;
        _scoringClient.OpenRouterModel = ModelPricingRegistry.ResolveUpstreamModel(billingModelId);
        _scoringClient.ExpandedDetailMode = expandedDetail;
        _scoringClient.AdditionalMemoryContext = _aiMemory.BuildCompactContextBlock(cv);

        TeleprompterResponse response;
        try
        {
            response = await _scoringClient.GenerateAnswerAsync(question, _activeProfile, cv, screenshotPng, ct);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        if (ct.IsCancellationRequested) return;

        _latestResponse = response;
        _sessionActive = true;
        if (hadScreenshot)
            _pendingScreenshotPng = null;
        var isErrorResponse = response.LeadThesis.StartsWith("OpenRouter error:", StringComparison.OrdinalIgnoreCase);
        if (!isErrorResponse)
        {
            _currentTranscript = string.Empty;
            _latestPartialTranscript = string.Empty;
            _lastAutoAnsweredQuestion = string.Empty;
            PostToHud("CLEAR_TRANSCRIPT", new { });
        }
        PostToHud("NEW_ANSWER", new { turn = response });

        _ = _aiMemory.LearnFromTurnAsync(question, response, hadScreenshot);

        var burn = CreditMetering.CalculateModelAnswerBurn(
            billingModelId,
            _scoringClient.LastPromptTokens,
            _scoringClient.LastCompletionTokens,
            hadScreenshot);
        _wallet = _wallet with
        {
            CreditsRemaining = Math.Max(0, Math.Round(_wallet.CreditsRemaining - burn, 2)),
            UpdatedAt = DateTimeOffset.UtcNow
        };
        PostToHud("WALLET_UPDATED", BuildWalletPayload());
        _ = _localStore.SaveWalletStateAsync(_wallet, "ANSWER_BURN", -burn, response.Question);
    }

    private object BuildLicensePayload() => new
    {
        machineId = MachineIdProvider.GetMachineId(),
        activeLicenseId = _licenseVault.ActiveLicenseId,
        email = _licenseVault.ActiveEmail,
        role = _licenseVault.ActiveRole,
        planTier = _licenseVault.ActivePlanTier,
        expiresAtUtc = _licenseVault.ExpiresAtUtc,
        isRevoked = _licenseVault.IsRevoked
    };

    private string? GetLicenseOrCreditBlockReason()
    {
        if (_licenseVault.IsRevoked)
            return "This license key has been revoked by the administrator.";
        if (_licenseVault.ExpiresAtUtc is DateTimeOffset exp && DateTimeOffset.UtcNow > exp)
            return $"Your license expired on {exp:yyyy-MM-dd}.";
        if (_wallet.CreditsRemaining <= 0)
            return "Credits exhausted (0 remaining).";
        return null;
    }

    private async Task SyncLicenseOnlineAsync()
    {
        if (string.IsNullOrWhiteSpace(_licenseVault.ActiveLicenseId)) return;
        var baseUrl = string.IsNullOrWhiteSpace(_apiUrl) ? "http://127.0.0.1:5000" : _apiUrl.TrimEnd('/');
        try
        {
            var body = JsonSerializer.Serialize(new
            {
                licenseId = _licenseVault.ActiveLicenseId,
                machineId = MachineIdProvider.GetMachineId(),
                appVersion = "1.0",
                creditsRemaining = _wallet.CreditsRemaining
            }, JsonOptions);

            using var content = new System.Net.Http.StringContent(body, System.Text.Encoding.UTF8, "application/json");
            using var res = await LicenseSyncHttp.PostAsync($"{baseUrl}/api/licenses/sync", content);
            if (!res.IsSuccessStatusCode) return;

            var json = await res.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("status", out var stProp) &&
                string.Equals(stProp.GetString(), "revoked", StringComparison.OrdinalIgnoreCase))
            {
                _licenseVault = _licenseVault with { IsRevoked = true, LastSeenUtc = DateTimeOffset.UtcNow };
                LicenseGuardStore.Save(_licenseVault);
                Dispatcher.Invoke(() => PostToHud("LICENSE_RESULT", new
                {
                    ok = false,
                    status = "Revoked",
                    message = "License revoked by administrator.",
                    license = BuildLicensePayload()
                }));
            }
        }
        catch
        {
            // Offline or backend unreachable: never hinder offline login/usage.
        }
    }

    private object BuildWalletPayload()
    {
        var tier = PlanTierDefinition.GetById(_wallet.PlanTierId);
        return new
        {
            planTierId = tier.Id,
            planName = tier.Name,
            creditsRemaining = _wallet.CreditsRemaining,
            sttSecondsUsed = _wallet.SttSecondsUsed,
            sttCapSeconds = tier.SttCapSeconds,
            deepReasoningEnabled = _wallet.DeepReasoningEnabled
        };
    }

    private async void OnSttMeterTick(object? sender, EventArgs e)
    {
        if (!_sessionActive || (!_micEnabled && !_systemAudioEnabled)) return;

        var tier = PlanTierDefinition.GetById(_wallet.PlanTierId);
        if (_wallet.CreditsRemaining <= 0 || (tier.SttCapSeconds is int cap && _wallet.SttSecondsUsed >= cap))
        {
            await StopLiveSttAsync();
            PostToHud("STT_STATUS", new { status = "error", source = "meter", message = "Plan STT/credit limit reached" });
            return;
        }

        _wallet = _wallet with
        {
            CreditsRemaining = Math.Max(0, Math.Round(_wallet.CreditsRemaining - CreditMetering.SttCreditsPer15Seconds, 2)),
            SttSecondsUsed = _wallet.SttSecondsUsed + 15,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        await _localStore.SaveWalletStateAsync(_wallet, "STT_15S", -CreditMetering.SttCreditsPer15Seconds, "Live STT 15s meter");
        PostToHud("WALLET_UPDATED", BuildWalletPayload());
    }

    private async Task UploadCvAsync()
    {
        BringToFocus();
        var dialog = new OpenFileDialog
        {
            Title = "Upload CV / Notes for EtellyAI",
            Filter = "CV & Notes (*.pdf;*.docx;*.txt;*.md)|*.pdf;*.docx;*.txt;*.md|All Files (*.*)|*.*"
        };

        _isOwnDialogOpen = true;
        bool? picked;
        try
        {
            picked = dialog.ShowDialog(this);
        }
        finally
        {
            _isOwnDialogOpen = false;
            ReassertTopmost();
        }
        if (picked != true) return;

        PostToHud("CV_UPLOADING", new { fileName = Path.GetFileName(dialog.FileName) });
        var profile = await _cvService.LoadFromFileAsync(dialog.FileName);
        await _aiMemory.LearnFromCvAsync(profile);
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
        if (_isClosing) return;
        try
        {
            if (HudWebView.CoreWebView2 is null) return;
            var json = JsonSerializer.Serialize(new { type, data }, JsonOptions);
            HudWebView.CoreWebView2.PostWebMessageAsJson(json);
        }
        catch (ObjectDisposedException)
        {
        }
        catch (InvalidOperationException)
        {
        }
        catch (System.Runtime.InteropServices.COMException)
        {
        }
    }

    private void LoadSettings()
    {
        var loaded = SettingsStore.Load();
        _apiUrl = loaded.ApiUrl;
        _openRouterKey = loaded.OpenRouterKey;
        _deepgramKey = loaded.DeepgramKey;
        _aiModel = loaded.AiModel;
        _scoringClient.OpenRouterApiKey = _openRouterKey;
        _scoringClient.OpenRouterModel = _aiModel;
    }

    private void SaveSettings()
    {
        SettingsStore.Save(new AppSettings(_apiUrl, _openRouterKey, _deepgramKey, _aiModel));
    }

    private async Task StartLiveSttAsync()
    {
        await StopLiveSttAsync();

        var tier = PlanTierDefinition.GetById(_wallet.PlanTierId);
        if (_wallet.CreditsRemaining <= 0 || (tier.SttCapSeconds is int cap && _wallet.SttSecondsUsed >= cap))
        {
            PostToHud("STT_STATUS", new { status = "error", source = "meter", message = $"{tier.Name} STT limit reached — switch plan in Settings" });
            return;
        }

        var tasks = new List<Task>(2);
        if (_systemAudioEnabled)
            tasks.Add(StartSystemAudioPipelineAsync());
        if (_micEnabled)
            tasks.Add(StartMicPipelineAsync());

        if (tasks.Count > 0)
            await Task.WhenAll(tasks);
    }

    private async Task StartSystemAudioPipelineAsync()
    {
        await StopSystemAudioPipelineAsync();

        _systemAudioCapture.OnChunk += OnSystemAudioChunk;
        _systemAudioCapture.OnLevelChanged += OnSystemLevelChanged;
        try
        {
            await _systemAudioCapture.StartAsync();
        }
        catch (Exception ex)
        {
            LogAudioError("System audio loopback", ex);
            PostToHud("STT_STATUS", new { status = "error", source = "computer", message = $"Computer audio failed: {ex.Message}" });
            return;
        }

        await StartSttClientAsync("computer", c => _systemSttClient = c);
    }

    private async Task StartMicPipelineAsync()
    {
        await StopMicPipelineAsync();

        _micCapture.OnChunk += OnMicChunk;
        _micCapture.OnLevelChanged += OnMicLevelChanged;
        try
        {
            await _micCapture.StartAsync();
        }
        catch (Exception ex)
        {
            LogAudioError("Microphone", ex);
            PostToHud("STT_STATUS", new { status = "error", source = "mic", message = $"Mic failed: {ex.Message}" });
            return;
        }

        await StartSttClientAsync("mic", c => _micSttClient = c);
    }

    private async Task StartSttClientAsync(string source, Action<SttWebSocketClient?> assignClient)
    {
        if (string.IsNullOrWhiteSpace(_deepgramKey))
        {
            assignClient(null);
            PostToHud("STT_STATUS", new { status = "no_key", source, message = "Deepgram API key missing" });
            return;
        }

        var uri = new Uri("wss://api.eu.deepgram.com/v1/listen?model=nova-3&language=en-US&smart_format=true&interim_results=true&endpointing=300&no_delay=true&vad_events=true&encoding=linear16&sample_rate=16000&channels=1");
        const int maxAttempts = 3;

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            if (!_sessionActive)
            {
                assignClient(null);
                return;
            }

            SttWebSocketClient? client = null;
            try
            {
                client = new SttWebSocketClient(uri, _deepgramKey, silenceGateEnabled: false);
                client.OnPartial += evt =>
                {
                    Dispatcher.Invoke(() =>
                    {
                        if (!string.IsNullOrWhiteSpace(evt.Text))
                            MarkSttActivity();
                        _latestPartialTranscript = evt.Text;
                        PostToHud("TRANSCRIPT_PARTIAL", new { text = evt.Text, source });
                    });
                };
                client.OnFinal += evt =>
                {
                    Dispatcher.Invoke(() =>
                    {
                        var text = evt.Text.Trim();
                        if (!string.IsNullOrWhiteSpace(text))
                            MarkSttActivity();
                        var now = DateTime.UtcNow;
                        if (string.Equals(text, _lastFinalChunk, StringComparison.OrdinalIgnoreCase) &&
                            (now - _lastFinalUtc).TotalSeconds < 2.5)
                        {
                            return; // Deduplicate speaker-to-mic echo.
                        }
                        _lastFinalChunk = text;
                        _lastFinalUtc = now;

                        _latestPartialTranscript = string.Empty;
                        _currentTranscript = string.IsNullOrWhiteSpace(_currentTranscript)
                            ? text
                            : $"{_currentTranscript} {text}";
                        if (_currentTranscript.Length > 800)
                            _currentTranscript = _currentTranscript[^800..].TrimStart();
                        PostToHud("TRANSCRIPT_CHUNK", new { text, source });
                        if (_autoAnswerEnabled && !_autoAnswerPaused && _sessionActive)
                        {
                            _autoAnswerTimer.Stop();
                            _autoAnswerTimer.Start();
                        }
                    });
                };
                client.OnStatusChanged += status =>
                {
                    Dispatcher.Invoke(() =>
                    {
                        if (string.Equals(status, "Connected", StringComparison.OrdinalIgnoreCase) && _sessionActive)
                        {
                            _sttLiveConnected = true;
                            MarkSttActivity();
                            if (!_sttInactivityTimer.IsEnabled)
                                _sttInactivityTimer.Start();
                        }
                        PostToHud("STT_STATUS", new { status = status.ToLowerInvariant(), source, message = status });
                    });
                };

                // Assign before StartAsync so pre-connect audio enters the FIFO channel during handshake.
                assignClient(client);
                await client.StartAsync();
                return;
            }
            catch (Exception ex)
            {
                assignClient(null);
                if (client is not null) await client.DisposeAsync();

                var detail = ex.InnerException?.Message ?? ex.Message;
                LogAudioError($"Deepgram STT ({source}, attempt {attempt}/{maxAttempts})", ex);
                if (attempt < maxAttempts && _sessionActive)
                {
                    PostToHud("STT_STATUS", new { status = "connecting", source, message = $"Retrying {source} ({attempt}/{maxAttempts})..." });
                    await Task.Delay(2000);
                    continue;
                }

                PostToHud("STT_STATUS", new { status = "error", source, message = $"Deepgram ({source}): {detail}" });
                return;
            }
        }
    }

    private async void OnAutoAnswerTick(object? sender, EventArgs e)
    {
        _autoAnswerTimer.Stop();
        if (!_autoAnswerEnabled || _autoAnswerPaused || !_sessionActive) return;

        var q = GetEffectiveTranscript();
        var wordCount = q.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;
        if (wordCount < 3 || string.Equals(q, _lastAutoAnsweredQuestion, StringComparison.OrdinalIgnoreCase))
            return;

        _lastAutoAnsweredQuestion = q;
        await TriggerAnswerAsync(q, _pendingScreenshotPng);
    }

    private void MarkSttActivity() => _lastSttActivityUtc = DateTime.UtcNow;

    private async void OnSttInactivityTick(object? sender, EventArgs e)
    {
        if (!_sessionActive || !_sttLiveConnected)
        {
            _sttInactivityTimer.Stop();
            return;
        }

        if ((DateTime.UtcNow - _lastSttActivityUtc) < SttInactivityTimeout)
            return;

        _sttInactivityTimer.Stop();
        _sttLiveConnected = false;
        _sessionActive = false;
        await StopLiveSttAsync();
        PostToHud("SESSION_SYNC", new { active = false });
        PostToHud("STT_STATUS", new
        {
            status = "paused",
            source = "auto",
            message = "Auto-stopped after 2 min without audio \u2014 credits saved"
        });
    }

    private async Task StopLiveSttAsync()
    {
        _sttInactivityTimer.Stop();
        _sttLiveConnected = false;
        _autoAnswerTimer.Stop();
        await StopSystemAudioPipelineAsync();
        await StopMicPipelineAsync();
        _micLevel = 0;
        _systemLevel = 0;
        PostToHud("AUDIO_LEVEL", new { level = 0.0, mic = 0.0, system = 0.0 });
    }

    private async Task StopSystemAudioPipelineAsync()
    {
        _systemAudioCapture.OnChunk -= OnSystemAudioChunk;
        _systemAudioCapture.OnLevelChanged -= OnSystemLevelChanged;
        await _systemAudioCapture.StopAsync();
        if (_systemSttClient is not null)
        {
            await _systemSttClient.DisposeAsync();
            _systemSttClient = null;
        }
    }

    private async Task StopMicPipelineAsync()
    {
        _micCapture.OnChunk -= OnMicChunk;
        _micCapture.OnLevelChanged -= OnMicLevelChanged;
        await _micCapture.StopAsync();
        if (_micSttClient is not null)
        {
            await _micSttClient.DisposeAsync();
            _micSttClient = null;
        }
    }

    private void OnSystemAudioChunk(EtellyAI.Core.Interfaces.AudioChunk chunk)
    {
        if (_systemSttClient is not null)
            _ = _systemSttClient.SendAsync(chunk);
    }

    private void OnMicChunk(EtellyAI.Core.Interfaces.AudioChunk chunk)
    {
        if (_micSttClient is not null)
            _ = _micSttClient.SendAsync(chunk);
    }

    private void OnSystemLevelChanged(double level)
    {
        _systemLevel = level;
        if (_sttLiveConnected && level >= SttAudioActivityThreshold)
            MarkSttActivity();
        PublishAudioLevel();
    }

    private void OnMicLevelChanged(double level)
    {
        _micLevel = level;
        if (_sttLiveConnected && level >= SttAudioActivityThreshold)
            MarkSttActivity();
        PublishAudioLevel();
    }

    private void PublishAudioLevel()
    {
        var now = DateTime.UtcNow;
        if ((now - _lastLevelSentUtc).TotalMilliseconds < 80) return;
        _lastLevelSentUtc = now;

        var combined = Math.Max(_micLevel, _systemLevel);
        Dispatcher.BeginInvoke(() => PostToHud("AUDIO_LEVEL", new { level = combined, mic = _micLevel, system = _systemLevel }));
    }

    private static void LogAudioError(string context, Exception ex)
    {
        var detail = ex.InnerException is not null ? $"{ex.Message} ({ex.InnerException.Message})" : ex.Message;
        var logPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "EtellyAI", "startup.log");
        Directory.CreateDirectory(Path.GetDirectoryName(logPath)!);
        File.AppendAllText(logPath, $"[{DateTimeOffset.Now:O}] {context}: {detail}\n");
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
            Bullets: _latestResponse?.Bullets.Select(b => string.IsNullOrWhiteSpace(b.Detail) ? b.Label : b.Detail).ToList() ?? [],
            ClosingCue: _latestResponse?.ClosingCue,
            AutoAnswerEnabled: _autoAnswerEnabled,
            AutoAnswerPaused: _autoAnswerPaused);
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
                    await TriggerAnswerAsync(GetEffectiveTranscript(), _pendingScreenshotPng);
                    break;
                case "EXPAND_DETAIL":
                    {
                        var targetQ = _latestResponse?.Question ?? GetEffectiveTranscript();
                        var prevThesis = _latestResponse?.LeadThesis ?? string.Empty;
                        var expandedPrompt = string.IsNullOrWhiteSpace(prevThesis)
                            ? $"Provide a deeper, broader-scope answer with concrete details and coverage for: {targetQ}"
                            : $"Expand in much greater depth, scope, and practical detail on this question: {targetQ}\n(Building on initial answer: {prevThesis})";
                        await TriggerAnswerAsync(expandedPrompt, _pendingScreenshotPng, expandedDetail: true);
                    }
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
                case "DISMISS_REMOTE":
                    PostToHud("DISMISS_REMOTE", new { });
                    break;
                case "TOGGLE_AUTO_ANSWER":
                    _autoAnswerEnabled = !_autoAnswerEnabled;
                    if (!_autoAnswerEnabled)
                    {
                        _autoAnswerPaused = false;
                        _autoAnswerTimer.Stop();
                    }
                    PostToHud("AUTO_SYNC", new { enabled = _autoAnswerEnabled, paused = _autoAnswerPaused });
                    break;
                case "TOGGLE_AUTO_PAUSE":
                    if (_autoAnswerEnabled)
                    {
                        _autoAnswerPaused = !_autoAnswerPaused;
                        if (_autoAnswerPaused) _autoAnswerTimer.Stop();
                        PostToHud("AUTO_SYNC", new { enabled = _autoAnswerEnabled, paused = _autoAnswerPaused });
                    }
                    break;
            }
        }).Task;
    }

    private async void OnClosed(object? sender, EventArgs e)
    {
        _isClosing = true;
        try { _appLifetimeCts.Cancel(); } catch { }
        _appLifetimeCts.Dispose();
        _cloudClient.Dispose();
        _topmostWatchdog.Stop();
        _lockTimer.Stop();
        _sttMeterTimer.Stop();
        _sttInactivityTimer.Stop();
        _autoAnswerTimer.Stop();
        ReleaseCursorLock();
        _hotkeyService.Dispose();
        if (_remoteServer is not null) await _remoteServer.DisposeAsync();
        await StopLiveSttAsync();
        Application.Current.Shutdown();
    }
}
