# EtellyAI — Quick Start & Commands

## 1. Go to Project Folder
```powershell
cd C:\Users\EMMANUEL\Documents\EtellyAI
```

## 2. Build & Test All (.NET 10)
```powershell
dotnet build EtellyAI.slnx
dotnet test EtellyAI.slnx --no-build
```

## 3. Start Backend + Website + Admin UI (Laragon MySQL)
1. Open **Laragon** (`C:\laragon`) and ensure **MySQL** is running (`127.0.0.1:3306`).
2. Start the ASP.NET Core backend (serves API + built Next.js website at port `5000`):
```powershell
$env:ASPNETCORE_ENVIRONMENT="Development"; dotnet run --project backend/EtellyAI.Api/EtellyAI.Api.csproj
```
- **Landing Page:** http://127.0.0.1:5000/
- **User & Admin License Portal:** http://127.0.0.1:5000/admin/ *(or http://localhost:3000/admin — Login: `admin` / `admin`)*
- **API Health:** http://127.0.0.1:5000/api/health

### Optional — Next.js Website Dev / Rebuild (`website/`)
```powershell
cd C:\Users\EMMANUEL\Documents\EtellyAI\website
npm run dev      # Hot-reload dev server at http://localhost:3000
npm run build    # Rebuild static export (website/out/) served by backend on port 5000
```

## 4. Start Windows Desktop App
```powershell
dotnet run --project src/EtellyAI.Windows/EtellyAI.Windows.csproj
```

### Stop Desktop App
```powershell
taskkill /IM EtellyAI.Windows.exe /F
```

## 5. Standalone Chrome Extension (`chrome-extension/`)
1. Open Chrome → `chrome://extensions` → enable **Developer mode**.
2. Click **Load unpacked** → select `C:\Users\EMMANUEL\Documents\EtellyAI\chrome-extension`.
3. Pin **EtellyAI**, click the icon to open the Side Panel, and use **Listen** (Deepgram Nova-3 tab audio) or **Answer** (`Alt+Shift+E`).

## 6. Desktop Keyboard Shortcuts
- `Enter` / `Ctrl + Enter` — Generate AI answer
- `Ctrl + Shift + Enter` — Capture screenshot & submit to AI
- `A` — Toggle Auto-Answer ON/OFF
- `P` — Pause / Resume Auto-Answer
- `C` — Clear transcript & answer
- `↑` / `↓` — Scroll Q&A reel (in Focus Mode)
- `←` / `→` — Previous / next answer
- `Ctrl + Alt + E` — Focus HUD & lock cursor
- `Ctrl + Alt + T` — Toggle Hover / Click-Through
- `Esc` — Release cursor lock

```powershell
# Project folder
cd C:\Users\EMMANUEL\Documents\EtellyAI

# Backend API (port 5000)
$env:ASPNETCORE_ENVIRONMENT="Development"; dotnet run --project backend/EtellyAI.Api/EtellyAI.Api.csproj

# Windows desktop app
dotnet run --project src/EtellyAI.Windows/EtellyAI.Windows.csproj

# Website & Admin UI (port 3000)
cd C:\Users\EMMANUEL\Documents\EtellyAI\website; npm run dev
```
