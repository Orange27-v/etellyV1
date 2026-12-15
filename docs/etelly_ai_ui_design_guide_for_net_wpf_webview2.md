# Etelly AI — UI Design Guide (.NET WPF + WebView2 Build)

## 1. Purpose & Spatial Architecture
The Etelly AI overlay is a **three-tier, dark glassmorphic Heads-Up Display (HUD)** designed for rapid peripheral scanning during live video interviews and AI-training assessments (such as Mercor, Micro1, Outlier, and Scale AI).

Rather than occupying a single full-height box, the UI stacks three detached, horizontally centered floating surfaces with `6px` vertical spacing:
1. **Tier 1 — Top Action Toolbar (`44px` height, `~520px` width):** Houses audio/screen capture status dots, primary action triggers (`Answer`, `Screenshot`, `Chat`), window movement/collapse/menu buttons, and the red `End` session button.
2. **Tier 2 — Live Transcription Strip (`40px` height, `~540px` width):** Displays a green voice-activity equalizer, horizontal segmented speech-to-text phrase pills, and `Clear` / expand controls.
3. **Tier 3 — Teleprompter Answer Pane (`~600px` width, `320px–480px` height):** Provides turn-history navigation (`Ctrl+←` / `Ctrl+→`), a `Clear` trigger, and an inner teleprompter response card structured for 3-second eye scanning.

---

## 2. Windows WPF + WebView2 Rendering Rules
Because the UI runs inside **Microsoft Edge WebView2** hosted by a **WPF** `HWND` shell:

* **Avoid Relying on CSS `backdrop-filter: blur()` Over Transparent Desktop Pixels:** When a WPF window is transparent (`Alpha = 0`), WebView2 cannot sample underlying desktop pixels for CSS backdrop blur. Achieve frosted depth using high-contrast dark surfaces (`rgba(24, 24, 27, 0.88)` to `0.90`) paired with crisp `1px solid rgba(255, 255, 255, 0.14)` borders and layered drop shadows.
* **Verify `WDA_EXCLUDEFROMCAPTURE` Alongside Transparency:** Test `SetWindowDisplayAffinity(..., WDA_EXCLUDEFROMCAPTURE)` early on target Windows 10 and Windows 11 builds (`AllowsTransparency="True"` uses `UpdateLayeredWindow`, which has historically conflicted with capture exclusion on older Windows builds prior to fixes in Windows 11 24H2). Keep fallback semi-opaque dark styling ready if a target build requires non-layered window styles.
* **Non-Activating Focus Discipline:** Because the host window enforces `WS_EX_NOACTIVATE` and `WM_MOUSEACTIVATE` -> `MA_NOACTIVATE` so browser proctoring (`window.onblur` / `visibilitychange`) never fires, controls must work cleanly via both direct pointer clicks and global hotkeys.

---

## 3. Design Tokens

### Color Tokens
| Token | Value | Role |
| :--- | :--- | :--- |
| `--surface-hud` | `rgba(24, 24, 27, 0.90)` | Primary background for Top Toolbar, Transcript Strip, and Answer Pane |
| `--surface-elevated` | `rgba(39, 39, 42, 0.88)` | Action pills (`Answer`, `Screenshot`, `Chat`), transcript chips, and inner response card |
| `--surface-hover` | `rgba(63, 63, 70, 0.92)` | Hover state for buttons and navigation controls |
| `--border-subtle` | `rgba(255, 255, 255, 0.14)` | Outer container hairline border |
| `--border-active-dash` | `rgba(255, 255, 255, 0.35)` | Dashed border on toggleable `Chat` mode pill |
| `--ink-primary` | `#F4F4F5` | Lead thesis line, bold bullet headers, active button text |
| `--ink-secondary` | `#D4D4D8` | Bullet detail text, closing cue, transcript pills |
| `--ink-muted` | `#A1A1AA` | Question echo header, timestamps, keycap badges |
| `--status-danger` | `#EF4444` (`#DC2626` hover) | `End` button fill |
| `--status-live-red` | `#FF3B30` | Active screen-share and microphone recording dots |
| `--status-live-green` | `#34C759` | Voice activity equalizer bars |

### Typography & Radii
* **UI & Teleprompter Font:** `Inter`, `Segoe UI Variable`, sans-serif.
* **Keycap / Shortcut Font:** `JetBrains Mono`, `Cascadia Code`, monospace.
* **Windows-Native Icons:** Use **Segoe Fluent Icons** (Windows 11) with **Segoe MDL2 Assets** fallback (Windows 10) for all HUD and WPF glyphs (mic, screen capture, move/collapse, overflow `⋮`, expand, copy, thumbs-up/down, and history arrows), plus Windows `.ico` application icons.
* **Corner Radii:** `14px` on Top Toolbar and Transcript Strip; `18px` on outer Answer Pane (`14px` on inner response card); `8px` on action buttons; `9999px` on segmented transcript pills.
* **OS-Aware Shortcuts on Windows:** Always render Windows keycaps (`Ctrl+↵`, `Ctrl+Shift+↵`, `Ctrl+Shift+⌫`, `Ctrl+⌫`, `Ctrl+←` / `Ctrl+→`) when running on Windows rather than macOS `⌘` glyphs.

---

## 4. Teleprompter Content Layout (Tier 3)
To keep spoken delivery natural and prevent long blocks of prose during timed or AI-led interviews, structure every generated answer into four tight parts:
1. **Question Echo + Copy Action:** Displays the locked-in question at the top with a one-click copy icon.
2. **Lead Thesis:** One crisp opening sentence stating the core position.
3. **3 Bullet Anchors:** Three short bullets (`• **Bold Concept:** concise explanation`) for fast eye fixation.
4. **Closing Cue:** One brief line reminding the candidate of the key trade-off or follow-up angle, followed by `Answer • HH:MM` and thumbs-up/thumbs-down feedback icons.

---

## 5. Interactive & Stealth States
* **Listening / Idle:** Equalizer animates with incoming audio; Tier 3 shows a subtle waiting state until an answer is triggered.
* **Streaming Answer:** Tokens stream directly into the Lead Thesis, Bullets, and Closing Cue without layout jumps.
* **Collapsed HUD:** Hides Tiers 2 and 3 into a compact top strip when screen real estate is tight.
* **Click-Through Mode:** Toggling `WS_EX_TRANSPARENT` lets clicks pass straight through to the browser underneath while showing brief visual confirmation in the HUD.