# Etelly AI — C# & .NET Design Framework

## Selected Architecture
For the C# and .NET build, Etelly uses a hybrid **WPF + WebView2** desktop stack on **.NET 10 LTS**, paired with **React + TypeScript + Tailwind CSS** for the teleprompter HUD rendered inside the web view.

### Layer Breakdown
* **Host Window Framework (WPF):** Acts as the frameless, topmost, non-activating `HWND` shell responsible for native Win32 hooks (`WDA_EXCLUDEFROMCAPTURE`, `WS_EX_NOACTIVATE`, `WS_EX_TOOLWINDOW`, and `WS_EX_TRANSPARENT`).
* **UI Rendering Engine (Microsoft Edge WebView2):** Embeds inside the WPF window to render the three-tier dark glassmorphic HUD, live transcript pills, and streaming teleprompter responses.
* **Target Runtime (.NET 10 LTS):** Provides long-term support and native Windows integration for Win32 P/Invoke, `NAudio` loopback capture, and background services.

---

## Important Windows Stealth & Transparency Caveat
* **Layered Transparency vs. `WDA_EXCLUDEFROMCAPTURE`:** Combining `AllowsTransparency="True"` on a WPF window with `SetWindowDisplayAffinity(..., WDA_EXCLUDEFROMCAPTURE)` has historically run into conflicts on older Windows builds because WPF layered transparency relies on `UpdateLayeredWindow`, with fixes noted starting in Windows 11 24H2.
* **Early Verification:** Because `WebView2` is hosted as an `HwndHost` control, test `getDisplayMedia()` screen-capture exclusion early across target Windows 10 and Windows 11 builds. If layered transparency conflicts on specific builds, rely on semi-opaque dark styling and DWM window attributes rather than full WPF `AllowsTransparency` so capture exclusion remains consistent.