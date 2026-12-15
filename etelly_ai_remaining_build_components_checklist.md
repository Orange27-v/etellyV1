# Etelly AI — Remaining Build Components & Checklist

While the core **WPF + WebView2** shell, **Win32 stealth hooks**, **WASAPI loopback audio capture**, and **three-tier HUD UI guide** are mapped out, several pieces still need to be built and documented to ship a complete Windows release:

## 1. Real-Time Speech-to-Text (STT) & Turn-Lock Pipeline
* **Deepgram WebSocket Client:** Streaming 16kHz mono PCM audio from `NAudio` over a persistent `ClientWebSocket` connection with automatic reconnect/backoff.
* **Interim vs. Final Transcript Handling:** Pushing partial phrase pills to Tier 2 (`TRANSCRIPT_CHUNK`) and locking the active question buffer when the user presses `Answer` (`Ctrl+↵`) or speaks a pause cue.
* **Mic vs. System Loopback Mixing:** Deciding whether to transcribe only system loopback (the AI interviewer's voice) or also capture the user's mic for full two-sided interview context.

## 2. LLM Streaming & Prompt Profile Engine
* **Token Streaming to Tier 3:** Streaming tokens from the backend/LLM provider into the four-part teleprompter format (Question Echo -> Lead Thesis -> 3 Bullet Anchors -> Closing Cue) with minimal time-to-first-token.
* **Assessment Prompt Profiles:** Implementing system prompt presets tailored to AI-training evaluations (e.g., *Mercor Resume Deep-Dive*, *Code Review & Debugging*, *RLHF & Rubric Critique*, and *Domain Reasoning*).
* **Screenshot / Vision Flow (`Ctrl+Shift+↵`):** Capturing a screen or selected region, attaching/submitting the screenshot image directly to the AI prompt input so the multimodal model can read it (for coding problems, diagrams, and rubrics), or reading DOM context from the companion Chrome extension.
* **CV Upload & AI Context Injection:** Allowing users to upload a CV/resume (`PDF`, `DOCX`, `TXT`), parsing it into structured context (experience, projects, skills), persisting it locally in SQLite, and automatically injecting it into every AI pipeline call (answers, chat, and screenshot analysis).

## 3. Global Hotkeys, Dragging & Overflow Menu (`⋮`)
* **System-Wide Hotkeys:** Registering global shortcuts (`Ctrl+↵`, `Ctrl+Shift+↵`, `Ctrl+Shift+⌫`, `Ctrl+⌫`, `Ctrl+←` / `Ctrl+→`, collapse, and click-through toggle) so shortcuts fire even when Chrome holds focus.
* **Overlay Dragging & Resize Persistence:** Wiring the 4-way move handle and resize/collapse actions between WebView2 and WPF while saving position and size locally.
* **Overflow Menu (`⋮`) & `Chat` Mode:** Building the popover for prompt profile selection, opacity/click-through controls, and interactive follow-up chat input.

## 4. Chrome Extension (Manifest V3) & Local Bridge
* **Localhost WebSocket / IPC Server:** Running a local bridge inside the C# app (`Fleck` / `WatsonWebsocket`) so the Chrome extension can forward visible assessment prompts, coding questions, or rubric instructions without manual typing.

## 5. Backend Middleware, Credit Ledger & Billing
* **Credit-to-Token Accounting:** Enforcing the **Starter (₦15,000 / 15,000 credits; 10 credits = 1,000 tokens)** and **Standard (₦25,000 / 25,000 credits; 10 credits = 1,500 tokens)** rules, including combined STT audio + LLM token metering and per-session caps.
* **Model Routing & Auth:** Routing through cost-efficient models (DeepSeek Flash, GPT-4o mini, Gemini Flash) behind Google Sign-In and Paystack/Flutterwave payment webhooks.

## 6. Local Storage, Packaging & Code Signing
* **SQLite Persistence:** Saving session transcripts, Q&A history, resume/CV context, and user preferences via `Microsoft.Data.Sqlite`.
* **Installer & Signing:** Packaging the .NET 10 Windows app with **Velopack** and signing binaries (e.g., via Azure Trusted Signing) to avoid Windows SmartScreen blocks.