using System.Diagnostics;
using System.Runtime.InteropServices;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Runtime anti-tamper & anti-debugger guard active in Release builds.
/// Verifies embedded verification key integrity and blocks attached reverse-engineering debuggers.
/// </summary>
public static partial class IntegrityGuard
{
    [LibraryImport("kernel32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static partial bool IsDebuggerPresent();

    [LibraryImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static partial bool CheckRemoteDebuggerPresent(IntPtr hProcess, [MarshalAs(UnmanagedType.Bool)] out bool isDebuggerPresent);

    public static bool IsTamperedOrDebugged()
    {
#if DEBUG
        return false;
#else
        try
        {
            // Verify embedded public key SHA-256 pin has not been swapped in the binary.
            _ = EmbeddedLicensePublicKey.GetPublicKeyDer();
        }
        catch
        {
            return true;
        }

        if (Debugger.IsAttached || IsDebuggerPresent())
            return true;

        try
        {
            using var proc = Process.GetCurrentProcess();
            if (CheckRemoteDebuggerPresent(proc.Handle, out var remote) && remote)
                return true;
        }
        catch
        {
            // Ignore OS permission errors on restricted handles.
        }

        return false;
#endif
    }
}
