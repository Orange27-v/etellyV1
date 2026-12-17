using System.IO;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;

namespace EtellyAI.Windows.Services;

public sealed class CvContextService(ILocalStore localStore) : ICvContextService
{
    private const long MaxUploadBytes = 10 * 1024 * 1024; // 10 MB

    public CvProfile? CurrentProfile { get; private set; }

    public async Task<CvProfile> LoadFromFileAsync(string filePath, CancellationToken ct = default)
    {
        if (!File.Exists(filePath))
            throw new FileNotFoundException("CV file not found.", filePath);

        var fileInfo = new FileInfo(filePath);
        if (fileInfo.Length > MaxUploadBytes)
            throw new InvalidOperationException("CV / Notes file exceeds the 10 MB safety limit.");

        var ext = Path.GetExtension(filePath).ToLowerInvariant();
        if (ext is not (".txt" or ".md" or ".docx" or ".pdf"))
            throw new InvalidOperationException($"Unsupported file type '{ext}'. Allowed: .pdf, .docx, .txt, .md.");

        var rawText = ext switch
        {
            ".txt" or ".md" => await File.ReadAllTextAsync(filePath, ct),
            ".docx" => ExtractDocxText(filePath),
            ".pdf" => ExtractReadablePdfText(await File.ReadAllBytesAsync(filePath, ct)),
            _ => throw new InvalidOperationException("Unsupported file type.")
        };

        var profile = new CvProfile(Path.GetFileName(filePath), rawText, DateTimeOffset.UtcNow);
        await SaveProfileAsync(profile, ct);
        return profile;
    }

    public async Task SaveProfileAsync(CvProfile profile, CancellationToken ct = default)
    {
        CurrentProfile = profile;
        await localStore.SaveCvAsync(profile, ct);
    }

    public async Task<CvProfile?> GetSavedProfileAsync(CancellationToken ct = default)
    {
        CurrentProfile ??= await localStore.GetCvAsync(ct);
        return CurrentProfile;
    }

    public async Task ClearProfileAsync(CancellationToken ct = default)
    {
        CurrentProfile = null;
        await localStore.DeleteCvAsync(ct);
    }

    private static string ExtractDocxText(string filePath)
    {
        using var archive = ZipFile.OpenRead(filePath);
        var entry = archive.GetEntry("word/document.xml");
        if (entry is null) return string.Empty;

        using var stream = entry.Open();
        var doc = XDocument.Load(stream);
        return string.Join(" ", doc.Descendants().Where(x => x.Name.LocalName == "t").Select(x => x.Value));
    }

    private static string ExtractReadablePdfText(byte[] bytes)
    {
        // Lightweight fallback for uncompressed text streams; full PDF parsing can use PdfPig when added.
        var ascii = Encoding.Latin1.GetString(bytes);
        var sb = new StringBuilder();
        var inParens = false;
        foreach (var ch in ascii)
        {
            if (ch == '(') { inParens = true; continue; }
            if (ch == ')') { inParens = false; sb.Append(' '); continue; }
            if (inParens && !char.IsControl(ch)) sb.Append(ch);
        }
        return sb.ToString().Trim();
    }
}
