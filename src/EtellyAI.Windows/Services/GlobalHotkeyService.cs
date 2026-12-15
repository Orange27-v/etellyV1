using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Interop;

namespace EtellyAI.Windows.Services;

public enum HudHotkeyAction
{
    Answer = 1,
    Screenshot = 2,
    ClearTranscript = 3,
    ClearAnswer = 4,
    HistoryPrev = 5,
    HistoryNext = 6,
    ToggleClickThrough = 7,
    FocusHud = 8
}

public sealed class GlobalHotkeyService : IDisposable
{
    private const uint VkReturn = 0x0D;
    private const uint VkBack = 0x08;
    private const uint VkLeft = 0x25;
    private const uint VkRight = 0x27;
    private const uint VkE = 0x45;
    private const uint VkT = 0x54;

    private IntPtr _hWnd;
    private HwndSource? _source;

    public event Action<HudHotkeyAction>? OnHotkeyPressed;

    public void Attach(IntPtr hWnd)
    {
        _hWnd = hWnd;
        _source = HwndSource.FromHwnd(hWnd);
        _source?.AddHook(WndProc);

        var ctrl = Win32Interop.MOD_CONTROL | Win32Interop.MOD_NOREPEAT;
        var ctrlShift = Win32Interop.MOD_CONTROL | Win32Interop.MOD_SHIFT | Win32Interop.MOD_NOREPEAT;
        var ctrlAlt = Win32Interop.MOD_CONTROL | Win32Interop.MOD_ALT | Win32Interop.MOD_NOREPEAT;

        Register(hWnd, HudHotkeyAction.Answer, ctrl, VkReturn, "Ctrl+Enter");
        Register(hWnd, HudHotkeyAction.Screenshot, ctrlShift, VkReturn, "Ctrl+Shift+Enter");
        Register(hWnd, HudHotkeyAction.ClearTranscript, ctrlShift, VkBack, "Ctrl+Shift+Backspace");
        Register(hWnd, HudHotkeyAction.ClearAnswer, ctrl, VkBack, "Ctrl+Backspace");
        Register(hWnd, HudHotkeyAction.HistoryPrev, ctrl, VkLeft, "Ctrl+Left");
        Register(hWnd, HudHotkeyAction.HistoryNext, ctrl, VkRight, "Ctrl+Right");
        Register(hWnd, HudHotkeyAction.ToggleClickThrough, ctrlAlt, VkT, "Ctrl+Alt+T");
        Register(hWnd, HudHotkeyAction.FocusHud, ctrlAlt, VkE, "Ctrl+Alt+E");
    }

    private static void Register(IntPtr hWnd, HudHotkeyAction action, uint mods, uint vk, string label)
    {
        var ok = Win32Interop.RegisterHotKey(hWnd, (int)action, mods, vk);
        if (!ok)
        {
            var err = Marshal.GetLastWin32Error();
            var logPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "EtellyAI",
                "hotkey.log");
            Directory.CreateDirectory(Path.GetDirectoryName(logPath)!);
            File.AppendAllText(logPath, $"[{DateTimeOffset.Now:O}] Failed {label}: Win32Error={err}\n");
        }
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == Win32Interop.WM_HOTKEY)
        {
            var action = (HudHotkeyAction)wParam.ToInt32();
            OnHotkeyPressed?.Invoke(action);
            handled = true;
        }

        return IntPtr.Zero;
    }

    public void Dispose()
    {
        if (_hWnd != IntPtr.Zero)
        {
            foreach (HudHotkeyAction action in Enum.GetValues<HudHotkeyAction>())
                Win32Interop.UnregisterHotKey(_hWnd, (int)action);
        }

        _source?.RemoveHook(WndProc);
    }
}
