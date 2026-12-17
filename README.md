# EtellyAI

**EtellyAI** is a real-time AI interview and assessment assistant with two **100% independent** clients:

1. **Windows Desktop App (`EtellyAI.Windows`)** — A stealth, frameless WPF + WebView2 HUD (`WDA_EXCLUDEFROMCAPTURE` invisible to screen-sharing/recording) with WASAPI speaker loopback, Deepgram Nova-3 live STT, streaming OpenRouter AI answers, SQLite onboarding/credit metering, CV & screenshot context memory, and a built-in Phone Web Remote Controller.
2. **Standalone Chrome Extension (`chrome-extension/`)** — A minimalist Manifest V3 Side Panel extension with live Deepgram Nova-3 tab audio transcription, page/code/selection reading, and streaming OpenRouter AI answers directly inside Chrome.

---

## Key Features

### Windows Desktop App (`src/EtellyAI.Windows`)
- **Stealth HUD Overlay**: Always-on-top, frameless Fluent Dark UI (`Inter` font, `8px` radius, offline Tailwind CSS), excluded from Windows screen capture (`WDA_EXCLUDEFROMCAPTURE`), with Focus Mode cursor lock (`Ctrl+Alt+E`) and Click-Through (`Ctrl+Alt+T`).
- **Speaker-Only Live STT (Deepgram Nova-3)**: Captures computer speaker audio via Windows WASAPI loopback (no mic interference by default), streams 16kHz mono PCM to `api.eu.deepgram.com` (`nova-3`, `endpointing=300`, `no_delay=true`), and **auto-stops after 2 minutes without audio** to save credits.
- **Streaming AI Answers & Q&A Reel**: Streams responses in real time via OpenRouter (`openai/gpt-4o-mini` default, `openai/gpt-4o` for Deep Reasoning / More Detail, `google/gemini-2.5-flash` / Gemini), renders clean direct answers without sub-headings in a scrollable downward reel, and supports **Auto-Answer** + **Pause** + **More Detail**.
- **CV / Notes & Screenshot Memory**: Parses `PDF`, `DOCX`, `TXT`, and `MD` files plus on-screen screenshots (`Ctrl+Shift+Enter`) into local SQLite memory (`%LOCALAPPDATA%\EtellyAI\etelly.db`).
- **Phone Web Remote Controller**: Local LAN server (`port 5077`) with QR code pairing and full-width mobile controls synced two-way with the desktop HUD.
- **Hotspot-Resilient Networking**: Built-in DNS-over-HTTPS fallback (`1.1.1.1` / `8.8.8.8`) + connection pre-warming for reliable operation on mobile hotspots.

### Standalone Chrome Extension (`chrome-extension/`)
- **100% Independent**: Runs directly in Chrome's Side Panel with zero dependency on the desktop app.
- **Live Tab Audio STT**: Captures active tab audio (`tabCapture` with automatic `getDisplayMedia` fallback) and streams directly to Deepgram Nova-3 with **Auto-Answer** and **2-minute inactivity auto-stop**.
- **Page, Code & Selection Aware**: Extracts highlighted text, visible prompts/rubrics, and active code editors (Monaco, CodeMirror 5/6, Ace, `<pre><code>`).
- **Minimalist Direct-Answer UI**: Clean model switcher (`4o-mini`, `4o`, `Gemini`), **Listen**, **Answer**, **Auto**, **Detail**, and **Copy**.

---

## Repository Structure

```text
EtellyAI/
├── EtellyAI.slnx                   # .NET 10 solution
├── src/
│   ├── EtellyAI.Core/              # Shared models, interfaces, plans & credit metering
│   └── EtellyAI.Windows/           # WPF + WebView2 desktop HUD, WASAPI audio, Deepgram STT, OpenRouter, SQLite, Phone Remote
├── tests/
│   └── EtellyAI.Core.Tests/        # Core unit tests
├── chrome-extension/               # Standalone Manifest V3 Chrome Side Panel extension
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   ├── sidepanel.html
│   ├── sidepanel.css
│   ├── sidepanel.js
│   └── icons/
└── docs/                           # Architecture notes & guides
```

---

## Quick Start

### 1. Windows Desktop App

**Prerequisites**: Windows 10/11 and [.NET 10 SDK](https://dotnet.microsoft.com/download).

```powershell
# Build & run tests
dotnet build EtellyAI.slnx
dotnet test EtellyAI.slnx --no-build

# Launch EtellyAI
dotnet run --project src/EtellyAI.Windows/EtellyAI.Windows.csproj
```

On first launch, complete the onboarding flow (or open **Settings** via the gear icon) to enter your **OpenRouter** and **Deepgram** API keys. Settings are saved locally in `%APPDATA%\EtellyAI\settings.json`.

#### Desktop Keyboard Shortcuts
| Shortcut | Action |
|---|---|
| `Enter` / `Ctrl+Enter` | Generate AI Answer |
| `Ctrl+Shift+Enter` | Capture Screenshot & Submit to AI |
| `A` | Toggle Auto-Answer ON/OFF |
| `P` | Pause / Resume Auto-Answer |
| `C` | Clear Transcript & Answer |
| `↑` / `↓` | Scroll Q&A Reel (in Focus Mode) |
| `Ctrl+Alt+E` | Toggle Focus Mode (lock cursor inside HUD) |
| `Ctrl+Alt+T` | Toggle Hover / Click-Through |
| `Esc` | Release Cursor Lock |

---

### 2. Standalone Chrome Extension

1. Create a local gitignored key file at `chrome-extension/local.config.js`:
   ```js
   window.__ETELLY_CFG__ = Object.freeze({
     k: btoa("YOUR_OPENROUTER_API_KEY"),
     d: btoa("YOUR_DEEPGRAM_API_KEY")
   });
   ```
2. Open `chrome://extensions` in Google Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the `chrome-extension/` folder.
4. Pin **EtellyAI** to your toolbar, click it to open the Side Panel, and use **Listen** (live Deepgram tab audio) or **Answer** (`Alt+Shift+E`).

---

## Security & Local Secrets

- API keys are **never committed** to Git. Both `docs/key.md` and `chrome-extension/local.config.js` are listed in `.gitignore`.
- Desktop app settings and SQLite data stay strictly local in `%APPDATA%\EtellyAI\` and `%LOCALAPPDATA%\EtellyAI\`.
