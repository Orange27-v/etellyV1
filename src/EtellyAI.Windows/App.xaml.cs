using System.IO;
using System.Windows;

namespace EtellyAI.Windows;

public partial class App : Application
{
    private static readonly string LogPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "EtellyAI",
        "startup.log");

    protected override void OnStartup(StartupEventArgs e)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(LogPath)!);
        DispatcherUnhandledException += (_, args) =>
        {
            File.AppendAllText(LogPath, $"[{DateTimeOffset.Now:O}] Dispatcher: {args.Exception}\n");
            args.Handled = true;
        };
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            File.AppendAllText(LogPath, $"[{DateTimeOffset.Now:O}] AppDomain: {args.ExceptionObject}\n");
        };
        base.OnStartup(e);
    }
}

