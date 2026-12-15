# EtellyAI — Build File Directory

Complete repository and build directory structure for the **EtellyAI** desktop app (**C# / .NET + WPF + WebView2**), shared core library, backend API, and companion Chrome extension.

```text
EtellyAI/
├── README.md
├── EtellyAI.sln
├── .gitignore
├── .github/
│   └── workflows/
│       └── build-and-release.yml           # CI: restore, build, test, Velopack package
│
├── src/
│   ├── EtellyAI.Core/                      # Shared cross-platform library (net8.0 / net10.0)
│   │   ├── EtellyAI.Core.csproj
│   │   ├── Models/
│   │   │   ├── Question.cs
│   │   │   ├── TranscriptEvent.cs
│   │   │   ├── AnswerScore.cs
│   │   │   ├── TeleprompterResponse.cs     # LeadThesis, 3 BulletAnchors, ClosingCue
│   │   │   ├── PromptProfile.cs            # Mercor Resume, Code Review, RLHF Critique, etc.
│   │   │   ├── CvProfile.cs                # Parsed CV/resume structured context
│   │   │   ├── PassStatus.cs               # Credits, minutes remaining, expiry
│   │   │   └── SessionRecord.cs
│   │   ├── Interfaces/
│   │   │   ├── IAudioCapture.cs
│   │   │   ├── IScreenCapture.cs
│   │   │   ├── ISttClient.cs
│   │   │   ├── IScoringClient.cs
│   │   │   ├── ICvContextService.cs
│   │   │   └── ILocalStore.cs
│   │   └── Api/
│   │       └── EtellyApiClient.cs          # Typed HttpClient (auth, sessions, CV, scoring, vision)
│   │
│   ├── EtellyAI.Windows/                   # Windows Desktop App (WPF + WebView2)
│   │   ├── EtellyAI.Windows.csproj
│   │   ├── app.manifest                    # Per-monitor DPI awareness
│   │   ├── App.xaml
│   │   ├── App.xaml.cs                     # DI container, Serilog, global exception handlers
│   │   ├── Views/
│   │   │   ├── MainWindow.xaml             # Host shell / frameless topmost HUD container
│   │   │   ├── MainWindow.xaml.cs          # Win32 hooks (WDA_EXCLUDEFROMCAPTURE, WS_EX_NOACTIVATE, etc.)
│   │   │   ├── OnboardingView.xaml         # Role, stack, and CV upload
│   │   │   ├── SessionView.xaml            # WebView2 host / native 3-tier session panes
│   │   │   ├── SummaryView.xaml
│   │   │   ├── HistoryView.xaml
│   │   │   └── PaywallView.xaml            # Starter (₦15,000) / Standard (₦25,000) passes
│   │   ├── ViewModels/
│   │   │   ├── MainViewModel.cs
│   │   │   ├── OnboardingViewModel.cs
│   │   │   ├── SessionViewModel.cs
│   │   │   ├── SummaryViewModel.cs
│   │   │   ├── HistoryViewModel.cs
│   │   │   └── PaywallViewModel.cs
│   │   ├── Services/
│   │   │   ├── WasapiMicCapture.cs         # NAudio mic/loopback capture (16kHz mono PCM)
│   │   │   ├── ScreenCaptureService.cs     # Full-screen / region PNG capture for AI vision input
│   │   │   ├── SttWebSocketClient.cs       # Deepgram streaming WebSocket + turn-lock
│   │   │   ├── ScoringClient.cs            # Text + screenshot multimodal AI client
│   │   │   ├── CvContextService.cs         # PDF/DOCX/TXT CV parser + prompt context injection
│   │   │   ├── GlobalHotkeyService.cs      # Ctrl+↵, Ctrl+Shift+↵, Ctrl+Shift+⌫, Ctrl+⌫, Ctrl+←/→
│   │   │   ├── ChromeBridgeServer.cs       # Local WebSocket IPC for Chrome Extension
│   │   │   ├── HeartbeatService.cs         # 60s credit/minute metering heartbeat
│   │   │   ├── LocalStore.cs               # SQLite (etelly.db) persistence
│   │   │   └── Win32Interop.cs             # P/Invoke declarations (SetWindowDisplayAffinity, DWM)
│   │   ├── Converters/
│   │   ├── Resources/
│   │   │   ├── Icons/
│   │   │   │   └── EtellyAI.ico            # Windows app & tray icon
│   │   │   ├── Themes/
│   │   │   │   ├── Dark.xaml
│   │   │   │   └── Light.xaml
│   │   │   └── Strings.resw
│   │   └── wwwroot/                        # Built React + TypeScript + Tailwind HUD assets for WebView2
│   │
│   ├── EtellyAI.Hud/                       # Frontend HUD (React + TypeScript + Tailwind CSS)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tailwind.config.js
│   │   └── src/
│   │       ├── App.tsx                     # 3-tier HUD stack + host bridge (postToHost)
│   │       ├── components/
│   │       │   ├── TopToolbar.tsx          # Tier 1: Status dots, Answer, Screenshot, Chat, Drag, ⋮, End
│   │       │   ├── TranscriptStrip.tsx     # Tier 2: Green equalizer, phrase pills, Clear, Expand
│   │       │   ├── AnswerPane.tsx          # Tier 3: History nav, Question Echo, 4-part Teleprompter
│   │       │   └── OverflowMenu.tsx        # Prompt profile switcher, opacity, click-through toggle
│   │       └── types/
│   │           └── hud.ts
│   │
│   ├── EtellyAI.Mac/                       # Optional macOS Client (Avalonia, net8.0/net10.0)
│   │   ├── EtellyAI.Mac.csproj
│   │   ├── Program.cs
│   │   ├── App.axaml
│   │   └── Views/
│   │
│   ├── EtellyAI.Api/                       # Backend Cloud API (ASP.NET Core Minimal API)
│   │   ├── EtellyAI.Api.csproj
│   │   ├── Program.cs
│   │   ├── Endpoints/
│   │   │   ├── AuthEndpoints.cs            # Email OTP / Google Sign-In, 7-day JWT
│   │   │   ├── SessionEndpoints.cs         # Start, Heartbeat, End, Summary
│   │   │   ├── InferenceEndpoints.cs       # LLM streaming, Vision screenshot input, Scoring
│   │   │   ├── CvEndpoints.cs              # Upload, parse, retrieve/delete user CV
│   │   │   ├── SttProxyEndpoints.cs        # Server-side Deepgram WebSocket proxy
│   │   │   └── PaymentEndpoints.cs         # Paystack / Flutterwave webhooks & credit ledger
│   │   └── Services/
│   │       ├── OpenRouterClient.cs         # DeepSeek Flash / GPT-4o mini / Gemini Flash routing
│   │       ├── CreditLedgerService.cs      # Starter & Standard token/audio metering
│   │       └── PromptBuilder.cs            # Injects CV context + active PromptProfile
│   │
│   └── EtellyAI.ChromeExtension/           # Companion Chrome Extension (Manifest V3)
│       ├── manifest.json
│       ├── background.js
│       ├── content.js                      # Reads assessment prompts, code, and rubrics from DOM
│       └── popup.html
│
├── tests/
│   ├── EtellyAI.Core.Tests/
│   │   ├── EtellyAI.Core.Tests.csproj
│   │   ├── CvContextServiceTests.cs
│   │   ├── ScoringSchemaTests.cs
│   │   └── CreditLedgerTests.cs
│   └── EtellyAI.Api.Tests/
│       └── EtellyAI.Api.Tests.csproj
│
└── installer/
    └── velopack/                           # Velopack packaging & Azure Trusted Signing scripts
```
