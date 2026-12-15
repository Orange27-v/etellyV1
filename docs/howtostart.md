# EtellyAI — How to Start & Close (Windows)

## Prerequisites
- **Windows 10 / 11 (x64)**
- **.NET 10 SDK** (`dotnet --version` → `10.0.x`)
- **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 11 and most Windows 10 PCs)

---

## How to Start

### 1. Open Terminal / PowerShell
Press `Win + X`, choose **Terminal** (or **Windows PowerShell**), and go to the project folder:
```powershell
cd C:\Users\EMMANUEL\Documents\EtellyAI
```

### 2. Build (First Time or After Changes)
```powershell
dotnet build EtellyAI.slnx
```
Wait for **`Build succeeded. 0 Warning(s) 0 Error(s)`**.

### 3. Launch the HUD
```powershell
dotnet run --project src/EtellyAI.Windows
```
> **Direct Launch (No Terminal):** Double-click  
> `src\EtellyAI.Windows\bin\Debug\net10.0-windows\EtellyAI.Windows.exe`

---

## How to Close / Stop

Use any of these methods:

1. **In the HUD (Recommended):** Click the red **`End`** button on the top-right of the toolbar.
   - *If click-through mode is active, press **`Ctrl + Shift + T`** first so the HUD accepts mouse clicks, then click **`End`**.*
2. **In Terminal:** Click the PowerShell window running `dotnet run` and press **`Ctrl + C`**.
3. **One-Command Force Stop (PowerShell or CMD):**
   ```powershell
   taskkill /IM EtellyAI.Windows.exe /F
   ```
4. **Task Manager:** Press `Ctrl + Shift + Esc` → select **EtellyAI.Windows** → click **End task**.

---

## Quick Controls & Shortcuts

| Control / Shortcut | Action |
| :--- | :--- |
| **`Answer`** (`Ctrl + Enter`) | Generate a 4-part teleprompter answer using transcript + CV |
| **`Screenshot`** (`Ctrl + Shift + Enter`) | Capture the screen and submit it directly to the AI vision input |
| **`Chat`** | Toggle the follow-up chat input bar |
| **`Clear` (Transcript)** (`Ctrl + Shift + Backspace`) | Clear the Tier 2 live transcript strip |
| **`Clear` (Answer)** (`Ctrl + Backspace`) | Clear the Tier 3 answer display pane |
| **`Ctrl + Left` / `Ctrl + Right`** (or `←` / `→` when focused) | Navigate previous/next answers in session history |
| **`↑` / `↓` Arrow Keys** (when focused) | Scroll the answer card up/down |
| **`Ctrl + Shift + F`** | Bring EtellyAI HUD into focus |
| **`Ctrl + Shift + T`** | Toggle click-through mode (`WS_EX_TRANSPARENT`) |
| **`⋮` Overflow Menu** | Upload/clear CV (`PDF`/`DOCX`/`TXT`/`MD`), switch prompt profiles, adjust opacity |
| **`✥` Drag Handle** | Move the HUD without stealing focus |
| **`End`** | Close EtellyAI |
