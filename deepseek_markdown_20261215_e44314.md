# EtellyAI — Build Guide

**Author:** Emmanuel Agoda  
**Contact:** obaruakpo@gmail.com  
**Version:** 1.0  
**Platforms:** Windows (WPF, .NET 8) · macOS (Avalonia, .NET 8)  
**Repo:** github.com/<you>/etellyai  
**Workflow:** Write code on M1 Mac → push to GitHub → pull and build Windows app on a physical Windows PC

---

## 1. What EtellyAI Is — and Isn't

**Is:** A desktop mock-interview coach for Nigerian tech talent targeting remote roles. The user picks a role, the app asks interview questions, records the user's spoken answer, transcribes it, scores it against a rubric, and shows a model answer.

**Isn't:** A live-interview assistant. The window is a normal, visible window. It does not hide from screen capture, does not capture other people's audio, and is not meant to run during real interviews.

**Why this shape:** It solves the same problem (USD payment barrier, lack of affordable interview help) without the detection arms race or the ethics problem.

---

## 2. Product Spec

| Feature | Detail |
|---|---|
| Roles | Backend, Frontend, Data Analyst, QA, DevOps, Support |
| Question flow | 8 questions per session; STAR-structured for behavioural, technical for role |
| Input | User speaks; mic captured locally; streamed to STT |
| Output | Per answer: transcript, score 0–10 on 4 axes, 3 improvement bullets, model answer |
| Session summary | Overall score, weakest axis, recommended practice set |
| Pricing | ₦15,000 / 4-day pass / 5 hours of active practice |
| Payments | Paystack primary (card, bank transfer, USSD); Flutterwave fallback |
| Auth | Email + one-time code |
| Usage metering | Server-side; app sends heartbeat every 60s while a session is open |

---

## 3. Architecture

```
┌────────────────────────────┐        ┌───────────────────────────┐
│  Desktop App (Win / Mac)   │        │  EtellyAI Cloud (ASP.NET)   │
│  ┌──────────────────────┐  │ HTTPS  │  ┌─────────────────────┐  │
│  │ UI (WPF / Avalonia)  │◄─┼────────┼─►│ Auth + Pass service │  │
│  ├──────────────────────┤  │        │  ├─────────────────────┤  │
│  │ Audio (mic capture)  │  │  WSS   │  │ Metering (minutes)  │  │
│  ├──────────────────────┤◄─┼────────┼─►│ STT proxy (Deepgram)│  │
│  │ STT client           │  │        │  ├─────────────────────┤  │
│  ├──────────────────────┤  │        │  │ Scorer (OpenRouter) │  │
│  │ Scoring client       │  │        │  ├─────────────────────┤  │
│  └──────────────────────┘  │        │  │ Paystack webhooks   │  │
│  EtellyAI.Core (shared lib)  │        │  └─────────────────────┘  │
└────────────────────────────┘        └───────────────────────────┘
```

**Why a cloud backend:** API keys must never ship in the desktop binary. The backend also enforces the 5-hour cap and the 4-day window, and owns the prompt templates so you can improve them without shipping an update.

---

## 4. Repository Layout

```
/etellyai
├── EtellyAI.sln
├── /src
│   ├── /EtellyAI.Core            # net8.0 — shared, cross-platform
│   │   ├── EtellyAI.Core.csproj
│   │   ├── /Audio   IAudioCapture.cs, AudioChunk.cs
│   │   ├── /Stt     ISttClient.cs, TranscriptEvent.cs
│   │   ├── /Scoring IScoringClient.cs, AnswerScore.cs
│   │   ├── /Api     EtellyApiClient.cs, PassStatus.cs
│   │   └── /Models  Question.cs, SessionState.cs
│   ├── /EtellyAI.Windows         # net8.0-windows, WPF
│   │   ├── EtellyAI.Windows.csproj
│   │   ├── App.xaml / App.xaml.cs
│   │   ├── Views/MainWindow.xaml
│   │   ├── Views/SessionView.xaml
│   │   └── Services/WasapiMicCapture.cs
│   └── /EtellyAI.Mac             # net8.0, Avalonia
│       ├── EtellyAI.Mac.csproj
│       ├── App.axaml
│       └── Services/CoreAudioMicCapture.cs
├── /server
│   ├── EtellyAI.Api.csproj       # ASP.NET Core minimal API, net8.0
│   ├── Program.cs
│   ├── /Endpoints  Auth.cs, Pass.cs, SttProxy.cs, Score.cs, Webhook.cs
│   ├── /Services   PaystackService.cs, MeteringService.cs, PromptTemplates.cs
│   └── /Data       AppDbContext.cs (SQLite dev, Postgres prod)
├── /docs
│   ├── BUILD.md
│   └── API.md
└── .github/workflows/build.yml
```

---

## 5. EtellyAI.Core

Target: `net8.0`. No OS-specific code. Compiles and unit-tests on the M1.

**IAudioCapture.cs**
```csharp
public interface IAudioCapture : IAsyncDisposable
{
    event Action<AudioChunk> OnChunk;   // ~100ms PCM16 mono 16kHz
    Task StartAsync(CancellationToken ct);
    Task StopAsync();
}
```

**ISttClient.cs**
```csharp
public interface ISttClient : IAsyncDisposable
{
    event Action<TranscriptEvent> OnPartial;
    event Action<TranscriptEvent> OnFinal;
    Task StartAsync(CancellationToken ct);
    Task SendAsync(AudioChunk chunk);
    Task FlushAsync(); // end of answer
}
```

**IScoringClient.cs**
```csharp
public interface IScoringClient
{
    Task<AnswerScore> ScoreAsync(Question q, string transcript, CancellationToken ct);
    Task<AnswerScore> ScoreWithScreenshotAsync(Question? q, string? transcript, byte[] screenshotPng, CancellationToken ct);
}

public record AnswerScore(
    double Overall,           // 0–10
    double Structure,         // STAR adherence
    double Specificity,       // concrete details vs. generalities
    double TechnicalDepth,
    double Conciseness,
    string[] Improvements,    // 3 bullets
    string ModelAnswer);
```

**EtellyApiClient.cs** — typed HttpClient: `GetPassStatusAsync`, `StartSessionAsync`, `HeartbeatAsync`, `EndSessionAsync`, `GetQuestionsAsync`, `UploadCvAsync` (or local `ICvContextStore` passed into every AI prompt/scoring call so the AI pipeline always has the user's CV data).

---

## 6. EtellyAI.Windows (WPF)

**csproj essentials**
```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net8.0-windows</TargetFramework>
    <UseWPF>true</UseWPF>
    <EnableWindowsTargeting>true</EnableWindowsTargeting>
    <Nullable>enable</Nullable>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="NAudio" Version="2.2.1" />
    <ProjectReference Include="..\EtellyAI.Core\EtellyAI.Core.csproj" />
  </ItemGroup>
</Project>
```

**WasapiMicCapture.cs** — wraps `WaveInEvent`, 16kHz mono, buffers 100ms chunks, raises `OnChunk`. Microphone capture of the user's own voice only.

**SessionView.xaml** — three panes: question, live transcript, score card.

**MainWindow.xaml** — normal window, standard chrome, shown in taskbar.

---

## 7. EtellyAI.Mac (Avalonia)

Same `IAudioCapture` contract, implemented over CoreAudio via `AVAudioEngine` bindings. UI is an Avalonia port of `SessionView`. For v1 on Mac, ship the practice flow only and skip in-app payments (users pay via web link + email code).

---

## 8. Server (ASP.NET Core minimal API)

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/request-otp` | email → 6-digit code, 10-min TTL |
| POST | `/auth/verify-otp` | returns JWT (7d) |
| GET  | `/pass/status` | `{ active, expiresAt, minutesLeft }` |
| POST | `/sessions` | start session, returns questions |
| POST | `/sessions/{id}/heartbeat` | decrement minutes; 60s cadence |
| POST | `/sessions/{id}/answers` | transcript → score |
| POST | `/webhooks/paystack` | signature-verified; activates pass |
| GET  | `/pay/init/{plan}` | returns Paystack auth URL |

**Metering rules**
- Pass = `plan: "ng_4d_5h"`, `minutes = 300`, `expiresAt = now + 4d`.
- Heartbeat fails → return `402` with `minutesLeft`, app shows paywall.
- Sessions idle >3 min stop metering.

**Paystack**
- `POST https://api.paystack.co/transaction/initialize` with `amount = 1500000` (kobo), `currency = "NGN"`, `callback_url`, `metadata.plan = "ng_4d_5h"`.
- Webhook: verify `x-paystack-signature` = HMAC-SHA512(body, secret).
- On `charge.success` → upsert pass row, email magic link.
- Verify transaction on webhook to prevent replay.

**Scoring prompt (OpenRouter; model: anthropic/claude-sonnet or gpt-4o-mini)**
System: "You are an interview coach. Score the answer 0–10 on structure (STAR), specificity, technical depth, conciseness. Return strict JSON matching the AnswerScore schema. Model answer must be ≤120 words and use the candidate's own project context if provided."
Pass `candidateContext` (stack, years, 2 projects) gathered at onboarding so model answers reference their real experience.

---

## 9. Build & Git Workflow

### On the M1
```bash
dotnet new sln -n EtellyAI
dotnet test src/EtellyAI.Core
dotnet run --project src/EtellyAI.Mac
dotnet build src/EtellyAI.Windows   # compile-check only
```

### GitHub Actions — `.github/workflows/build.yml`
```yaml
name: build
on: [push, pull_request]
jobs:
  core:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: '8.0.x' }
      - run: dotnet test src/EtellyAI.Core
  windows:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with: { dotnet-version: '8.0.x' }
      - run: dotnet build src/EtellyAI.Windows -c Release
      - uses: actions/upload-artifact@v4
        with: { name: etellyai-win, path: src/EtellyAI.Windows/bin/Release/** }
```

### On the Windows PC
```powershell
git pull
dotnet build EtellyAI.sln -c Release
# run EtellyAI.Windows.exe, test mic capture, scoring round-trip
```

---

## 10. Testing Plan

| Layer | What | Tool |
|---|---|---|
| Core | chunk framing, JSON parsing, retry logic | xUnit |
| Server | pass activation, heartbeat decrement, webhook HMAC | xUnit + `WebApplicationFactory` |
| Windows | mic permission, 100ms chunk cadence, WPF layout at 125%/150% DPI | manual |
| Mac | CoreAudio capture, Avalonia layout on Retina | manual |
| E2E | sandbox ₦15,000 payment → pass active → 8-question session → 300-min meter → 402 on exhaustion | Playwright + manual app |

Latency budget per answer: STT flush ≤1.5s, scoring ≤4s, UI render ≤100ms. If p95 scoring exceeds 6s, switch model tier (gpt-4o-mini) before adding retries.

---

## 11. Launch Checklist

- [ ] Paystack live keys in prod, webhook URL whitelisted
- [ ] Postgres migrations run, daily backup scheduled
- [ ] Rate limits: OTP 5/hr/email, sessions 20/day/user, scoring 1 concurrent
- [ ] Onboarding copy states clearly: "EtellyAI is a practice tool. Do not run it during a live interview."
- [ ] Terms page + refund policy
- [ ] Windows installer signed (or SmartScreen instructions on site)
- [ ] Landing page with a 60-second demo video of a mock session
- [ ] Support channel: WhatsApp Business or Twitter DM

---

## 12. Open Risks

1. **4GB RAM laptops** — WPF + browser + Teams is tight. Keep app RSS under 150MB; no embedded Chromium.
2. **Shaky 4G** — STT flush over WebSocket will drop. Use local VAD so only speech is streamed; retry buffer; show a clear "reconnecting" state.
3. **Paystack disputes** — ₦15k impulse buys produce chargebacks. Clear 4-day/5-hour terms at checkout; no auto-renew.
4. **Churn is the model** — users leave after their interview. Send session summary emails with a "practice set" for the next role.
5. **Cloning** — anything shipped can be forked. Docs and repo must be unambiguous that EtellyAI is a practice tool.