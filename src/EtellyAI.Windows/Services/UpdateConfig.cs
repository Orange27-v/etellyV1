using System.Reflection;

namespace EtellyAI.Windows.Services;

/// <summary>
/// Centralized Cloudflare R2 update & asset base URL configuration.
/// Swap DefaultUpdateBaseUrl to your custom domain (e.g. https://downloads.etelly.ai)
/// once you purchase your domain and bind it to your Cloudflare R2 bucket.
/// </summary>
public static class UpdateConfig
{
    public const string DefaultUpdateBaseUrl = "https://updates.etelly-placeholder.r2.dev";
    public const string WindowsManifestPath = "/windows/latest.json";

    public static string UpdateBaseUrl
    {
        get
        {
            var env = Environment.GetEnvironmentVariable("ETELLY_UPDATE_BASE_URL");
            return string.IsNullOrWhiteSpace(env)
                ? DefaultUpdateBaseUrl
                : env.Trim().TrimEnd('/');
        }
    }

    public static string ManifestUrl => $"{UpdateBaseUrl}{WindowsManifestPath}";

    public static Version CurrentVersion
    {
        get
        {
            var raw = Assembly.GetExecutingAssembly()
                .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?
                .InformationalVersion;
            if (!string.IsNullOrWhiteSpace(raw))
            {
                var clean = raw.Split('+')[0].Split('-')[0];
                if (Version.TryParse(clean, out var parsed))
                    return NormalizeVersion(parsed);
            }
            var asmVer = Assembly.GetExecutingAssembly().GetName().Version;
            return NormalizeVersion(asmVer ?? new Version(1, 0, 0));
        }
    }

    public static string CurrentVersionString => $"{CurrentVersion.Major}.{CurrentVersion.Minor}.{CurrentVersion.Build}";

    public static Version NormalizeVersion(Version v)
        => new(Math.Max(0, v.Major), Math.Max(0, v.Minor), Math.Max(0, v.Build));
}
