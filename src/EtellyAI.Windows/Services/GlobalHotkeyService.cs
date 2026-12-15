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
    private const uint VkF = 0x46;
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

        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.Answer, ctrl, VkReturn);
        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.Screenshot, ctrlShift, VkReturn);
        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.ClearTranscript, ctrlShift, VkBack);
        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.ClearAnswer, ctrl, VkBack);
        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.HistoryPrev, ctrl, VkLeft);
        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.HistoryNext, ctrl, VkRight);
        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.ToggleClickThrough, ctrlShift, VkT);
        Win32Interop.RegisterHotKey(hWnd, (int)HudHotkeyAction.FocusHud, ctrlShift, VkF);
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
