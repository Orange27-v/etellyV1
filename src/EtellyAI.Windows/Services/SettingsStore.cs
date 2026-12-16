using System.IO;
using System.Text.Json;

namespace EtellyAI.Windows.Services;

public sealed record AppSettings(
    string ApiUrl,
    string OpenRouterKey,
    string DeepgramKey,
    string AiModel)
{
    public const string DefaultModel = "openai/gpt-4o-mini";

    public static string NormalizeModel(string? model)
    {
        if (string.IsNullOrWhiteSpace(model) || model.StartsWith("deepseek/", StringComparison.OrdinalIgnoreCase))
            return DefaultModel;
        return model.Trim();
    }
}

/// <summary>
/// Persists local user API credentials and AI model selection in %APPDATA%\EtellyAI\settings.json.
/// </summary>
public static class SettingsStore
{
    private static readonly string SettingsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "EtellyAI",
        "settings.json");

    public static AppSettings Load()
    {
        if (!File.Exists(SettingsPath))
            return new AppSettings(string.Empty, string.Empty, string.Empty, AppSettings.DefaultModel);

        try
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(SettingsPath));
            var root = doc.RootElement;
            var apiUrl = root.TryGetProperty("apiUrl", out var u) ? u.GetString() ?? string.Empty : string.Empty;
            var openRouterKey = root.TryGetProperty("openRouterKey", out var o) ? o.GetString() ?? string.Empty : string.Empty;
            var deepgramKey = root.TryGetProperty("deepgramKey", out var d) ? d.GetString() ?? string.Empty : string.Empty;
            var rawModel = root.TryGetProperty("aiModel", out var m) ? m.GetString() : null;
            return new AppSettings(apiUrl, openRouterKey, deepgramKey, AppSettings.NormalizeModel(rawModel));
        }
        catch
        {
            return new AppSettings(string.Empty, string.Empty, string.Empty, AppSettings.DefaultModel);
        }
    }

    public static void Save(AppSettings settings)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
            var payload = new
            {
                apiUrl = settings.ApiUrl,
                openRouterKey = settings.OpenRouterKey,
                deepgramKey = settings.DeepgramKey,
                aiModel = AppSettings.NormalizeModel(settings.AiModel)
            };
            File.WriteAllText(SettingsPath, JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch
        {
            // Best-effort settings save.
        }
    }
}
