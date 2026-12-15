# EtellyAI — Windows Tech Stack

**Platform:** Windows 10/11 x64  
**Author:** Emmanuel Agoda  
**Version:** 1.0  
**Scope:** The EtellyAI desktop app for Windows — the mock-interview practice tool. Visible window, microphone-only capture, no screen-capture evasion, not for use during live interviews.

---

## 1. Summary

| Layer | Choice | Version |
|---|---|---|
| Language | C# | 12 |
| Runtime | .NET | 8.0 (LTS) |
| UI framework | WPF | .NET 8 desktop workload |
| Architecture pattern | MVVM | CommunityToolkit.Mvvm 8.x |
| Audio capture | NAudio (`WaveInEvent`) | 2.2.1 |
| HTTP | `HttpClient` + `System.Net.Http.Json` | built-in |
| WebSocket | `ClientWebSocket` | built-in |
| Real-time STT | Deepgram streaming SDK or raw WSS | provider SDK |
| Scoring | via EtellyAI server (OpenRouter) | server-side |
| Local storage | SQLite (`Microsoft.Data.Sqlite`) | 8.x |
| Config/secrets | User secrets (dev) + server-issued token (prod) | — |
| Logging | `Microsoft.Extensions.Logging` + Serilog | 3.x |
| DI | `Microsoft.Extensions.DependencyInjection` | 8.x |
| Testing | xUnit + FluentAssertions + Moq | latest |
| Packaging | MSIX (preferred) or self-contained `.exe` + Inno Setup | — |
| CI | GitHub Actions `windows-latest` | — |
| IDE | JetBrains Rider or VS Code (on M1 Mac) / Visual Studio 2022 (on Windows) | — |

---

## 2. Runtime and Language

- **C# 12 on .NET 8 (LTS).** Long-term support through November 2026; stable WPF tooling; mature NAudio and DI ecosystem.
- **Target framework:** `net8.0-windows` for the app; shared logic stays in `net8.0` (`EtellyAI.Core`) so it compiles and tests on the M1.
- **Nullable reference types:** enabled project-wide.
- **Implicit usings:** enabled.
- **Treat warnings as errors:** enabled in Release.

**Why not .NET Framework 4.8:** no need to support legacy Windows 7/8; .NET 8 gives modern APIs, better performance, and smaller self-contained deployments.

**Why not WinUI 3 / MAUI:** WinUI 3 is still rougher for desktop-only floating panels and has more packaging friction; MAUI adds mobile surface area we don't need. WPF is stable, well-documented, and fast to build a three-pane session UI.

---

## 3. UI Layer

| Component | Choice | Notes |
|---|---|---|
| Framework | WPF | Native Windows desktop, hardware-accelerated rendering |
| MVVM | `CommunityToolkit.Mvvm` | Source-generated `ObservableProperty` and `RelayCommand` |
| Styling | Resource dictionaries + custom dark theme | Light theme optional |
| Icons | Segoe Fluent Icons / Segoe MDL2 Assets | Built into Windows 10/11 |
| Charts | Simple custom WPF controls (score bars) | Avoid heavy chart libraries |
| Dialogs | WPF `Window` with `ShowDialog` | No third-party dialog frameworks |
| DPI | Per-monitor DPI aware via app manifest | Test at 100%, 125%, 150% |

**Window behaviour**
- Standard chrome, shown in taskbar, normal z-order.
- No `SetWindowDisplayAffinity`, no click-through, no always-on-top, no hidden process behaviour.
- Minimum window size 960×640; default 1280×800.

---

## 4. Audio Capture

| Component | Choice |
|---|---|
| Library | NAudio 2.2.1 |
| Capture API | `WaveInEvent` (waveIn) |
| Format | 16 kHz, mono, 16-bit PCM |
| Chunk size | 100 ms (~3,200 bytes) |
| Device selection | Default communications device; optional device picker in settings |
| Permission | Windows microphone privacy settings; app shows guidance if blocked |
| VAD | Lightweight energy-based gate before streaming |

**Explicit boundary:** microphone capture only. The app does not use `WasapiLoopbackCapture`, does not capture system audio, and does not record other participants.

---

## 5. Networking

| Purpose | Choice |
|---|---|
| REST calls | `HttpClient` via `IHttpClientFactory` |
| JSON | `System.Text.Json` source-generated contexts |
| Streaming STT | `ClientWebSocket` to EtellyAI server proxy (server holds provider key) |
| Auth | Bearer JWT (7-day) from `/auth/verify-otp` |
| Retries | Polly (3 retries, exponential backoff, jitter) for idempotent GETs and scoring |
| Timeouts | 10s connect, 30s scoring, 5s heartbeat |
| TLS | System default; certificate pinning not required in v1 |

**Key rule:** no third-party API keys (OpenRouter, Deepgram) ship in the Windows binary. All provider calls go through the EtellyAI backend.

---

## 6. Local Storage

| Data | Store | Notes |
|---|---|---|
| Auth token | Windows Credential Manager (`CredentialManagement` or DPAPI) | Never plaintext on disk |
| User profile cache | SQLite | `%LOCALAPPDATA%\EtellyAI\etelly.db` |
| Session history cache | SQLite | Mirrors server history for offline review |
| Logs | Serilog rolling file | `%LOCALAPPDATA%\EtellyAI\logs\` |
| Settings | JSON in `%APPDATA%\EtellyAI\settings.json` | Non-sensitive only |

**Privacy:** audio is not persisted by default. Transcripts are stored locally only for sessions the user completes, and can be deleted from Settings.

---

## 7. Application Structure

```
EtellyAI.Windows/
├── App.xaml / App.xaml.cs          # DI container, theme, startup
├── Views/
│   ├── MainWindow.xaml             # shell + navigation
│   ├── OnboardingView.xaml
│   ├── SessionView.xaml            # question / transcript / score panes
│   ├── SummaryView.xaml
│   ├── HistoryView.xaml
│   └── PaywallView.xaml
├── ViewModels/
│   ├── MainViewModel.cs
│   ├── SessionViewModel.cs
│   ├── SummaryViewModel.cs
│   └── PaywallViewModel.cs
├── Services/
│   ├── WasapiMicCapture.cs         # IAudioCapture impl
│   ├── ScreenCaptureService.cs     # IScreenCapture impl (screen/region PNG capture)
│   ├── CvContextService.cs         # ICvContextService impl (PDF/DOCX/TXT parse + prompt context)
│   ├── SttWebSocketClient.cs       # ISttClient impl
│   ├── ScoringClient.cs            # IScoringClient impl (text + screenshot vision input)
│   ├── EtellyApiClient.cs            # typed HttpClient
│   ├── HeartbeatService.cs         # 60s metering heartbeat
│   └── LocalStore.cs               # SQLite wrapper
├── Converters/
├── Resources/
│   ├── Themes/Dark.xaml
│   ├── Themes/Light.xaml
│   └── Strings.resw
└── EtellyAI.Windows.csproj
```

**Dependency direction:** `EtellyAI.Windows` → `EtellyAI.Core`. The Windows project implements the interfaces (`IAudioCapture`, `ISttClient`, `IScoringClient`) and hosts the UI. No business logic in code-behind beyond view wiring.

---

## 8. Configuration and Secrets

- **Dev:** `dotnet user-secrets` for local backend URL and dev tokens.
- **Prod:** backend URL baked into app config; user token obtained via OTP flow.
- **No provider keys on the client.** OpenRouter and Deepgram keys live only on the server.
- **Feature flags:** simple JSON config fetched from `/config` on startup; cached for offline.

---

## 9. Logging and Diagnostics

- **Serilog** with rolling file sink and console sink (debug builds).
- **Request IDs** propagated from server responses for correlation.
- **Crash handling:** `AppDomain.UnhandledException` and `DispatcherUnhandledException` handlers write a crash report to logs and show a friendly dialog.
- **Event counters (local):** session started, answer submitted, STT reconnect, scoring failure — batched to server analytics endpoint.
- **No PII in logs:** no transcripts, no email addresses, no tokens.

---

## 10. Packaging and Distribution

| Option | When | Notes |
|---|---|---|
| MSIX | Preferred | Signed, clean install/uninstall, auto-update via App Installer |
| Self-contained `.exe` + Inno Setup | Fallback | Single installer, no .NET prerequisite |
| Framework-dependent build | Internal testing only | Requires .NET 8 Desktop Runtime |

**Build settings**
- `PublishSingleFile=true` (self-contained fallback)
- `SelfContained=true` for the Inno Setup path
- `RuntimeIdentifier=win-x64`
- `PublishReadyToRun=true` to reduce cold-start time
- `PublishTrimmed=false` (WPF does not trim safely)

**Signing:** code-sign the installer and executable with an OV/EV certificate before public release to avoid SmartScreen warnings. Until then, publish SmartScreen instructions on the download page.

---

## 11. Performance Targets

| Metric | Target |
|---|---|
| Cold start | ≤ 3 s |
| Warm start | ≤ 1.5 s |
| Working set during session | ≤ 150 MB |
| UI thread blocking | none > 50 ms |
| Audio chunk cadence | 100 ms ± 20 ms |
| STT partial transcript latency | ≤ 500 ms |
| Scoring p95 | ≤ 6 s |
| Heartbeat reliability | ≥ 99% over a 20-minute session |

**Techniques:** async/await throughout, no synchronous I/O on the UI thread, buffered transcript rendering at 10 Hz max, virtualized lists for history.

---

## 12. Security

- JWT stored in Windows Credential Manager, not in plaintext files.
- All network calls over HTTPS/WSS.
- Server validates pass state and metering; client cannot self-grant minutes.
- Input validation on all server responses before binding to UI.
- No dynamic code loading, no reflection over network data.
- Dependency scanning via `dotnet list package --vulnerable` in CI.

---

## 13. Testing Strategy

| Layer | Tool | Coverage |
|---|---|---|
| Core logic | xUnit + FluentAssertions | Chunk framing, JSON parsing, retry logic |
| ViewModels | xUnit + Moq | Session flow, scoring state transitions |
| API client | WireMock.NET | Auth, heartbeat, scoring error paths |
| UI smoke | Manual + WinAppDriver (optional) | Onboarding, session, paywall |
| E2E | Manual on physical Windows PC | Mic permission, 8-question session, 300-min meter |
| Performance | Manual + ETW trace | Cold start, memory, UI responsiveness |

**Test matrix:** Windows 10 22H2 and Windows 11 23H2; 4GB and 8GB RAM; 100% and 150% DPI; default mic and USB headset.

---

## 14. CI/CD (GitHub Actions)

- **Runner:** `windows-latest`.
- **Steps:** checkout → setup-dotnet 8 → restore → build Release → run xUnit → publish artifact (`etellyai-win-x64.zip`).
- **On tag:** build MSIX, sign, upload to release.
- **Caching:** NuGet packages cached by `actions/cache`.

**Local loop on M1 Mac:** `dotnet build src/EtellyAI.Windows` with `<EnableWindowsTargeting>true</EnableWindowsTargeting>` catches compile errors. Runtime and UI testing happen on the physical Windows machine.

---

## 15. Dependencies (expected)

| Package | Version | Purpose |
|---|---|---|
| NAudio | 2.2.1 | Microphone capture |
| CommunityToolkit.Mvvm | 8.x | MVVM source generators |
| Microsoft.Extensions.DependencyInjection | 8.x | DI container |
| Microsoft.Extensions.Http | 8.x | `IHttpClientFactory` |
| Microsoft.Extensions.Logging | 8.x | Logging abstractions |
| Serilog | 3.x | Structured logging |
| Serilog.Sinks.File | 5.x | Rolling file logs |
| Microsoft.Data.Sqlite | 8.x | Local cache |
| Polly | 8.x | Retry and timeout policies |
| xUnit | 2.x | Tests |
| FluentAssertions | 6.x | Test assertions |
| Moq | 4.x | Test doubles |
| WireMock.Net | 1.x | HTTP test server |

All versions pinned in `Directory.Packages.props` (central package management).

---

## 16. Explicit Non-Dependencies

EtellyAI Windows does **not** use:

- `SetWindowDisplayAffinity` or any capture-exclusion API.
- `WasapiLoopbackCapture` or system-audio capture.
- Process-hiding, taskbar-hiding, or Dock/process-list manipulation.
- Browser automation or survey/CAPTCHA automation.
- Embedded Chromium or WebView2 for the core UI.
- Any library whose purpose is evading screen recording or proctoring tools.

These are product boundaries. A review of the dependency list should confirm the app is a visible practice tool.

---

## 17. Build and Run (Quick Reference)

```powershell
# Restore and build
dotnet restore EtellyAI.sln
dotnet build src/EtellyAI.Windows/EtellyAI.Windows.csproj -c Release

# Run tests
dotnet test src/EtellyAI.Core/EtellyAI.Core.csproj

# Publish self-contained
dotnet publish src/EtellyAI.Windows/EtellyAI.Windows.csproj `
  -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:PublishReadyToRun=true `
  -o ./artifacts/win-x64
```

---

## 18. Windows-Specific Risks

| Risk | Mitigation |
|---|---|
| Microphone privacy setting blocks capture | Detect denial, show step-by-step Windows Settings guidance |
| Antivirus flags unsigned installer | Code-sign before public release; document SmartScreen steps |
| 4GB RAM laptops | Memory budget ≤150MB; no embedded browser; lazy-load history |
| Unstable network | Local VAD, retry buffer, clear reconnect state |
| DPI scaling issues | Per-monitor DPI aware manifest; test 100/125/150% |
| Windows 10 vs 11 differences | CI builds against both; manual test matrix |

---

## 19. Decision Log

| Decision | Rationale |
|---|---|
| WPF over WinUI 3 | Stability, maturity, faster desktop UI delivery |
| NAudio `WaveInEvent` over WASAPI | Simpler mic capture; no need for loopback |
| Server-side STT/scoring | Keys never on client; prompt iteration without app updates |
| MSIX preferred packaging | Clean install, signing, auto-update |
| SQLite local cache | Offline review of history; small footprint |
| No stealth features | Product is a practice tool; boundaries are explicit |