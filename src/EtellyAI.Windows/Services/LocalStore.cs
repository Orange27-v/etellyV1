using System.IO;
using System.Text.Json;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;
using Microsoft.Data.Sqlite;

namespace EtellyAI.Windows.Services;

public sealed class LocalStore : ILocalStore
{
    private readonly string _connectionString;

    public LocalStore()
    {
        var dir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "EtellyAI");
        Directory.CreateDirectory(dir);
        _connectionString = $"Data Source={Path.Combine(dir, "etelly.db")}";
    }

    public async Task InitializeAsync(CancellationToken ct = default)
    {
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            CREATE TABLE IF NOT EXISTS cv_profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                file_name TEXT NOT NULL,
                raw_text TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                role TEXT NOT NULL,
                profile_id TEXT NOT NULL,
                started_at TEXT NOT NULL,
                ended_at TEXT NULL,
                turns_json TEXT NOT NULL
            );
            """;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task SaveCvAsync(CvProfile profile, CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO cv_profile (id, file_name, raw_text, uploaded_at)
            VALUES (1, $fileName, $rawText, $uploadedAt)
            ON CONFLICT(id) DO UPDATE SET
                file_name = excluded.file_name,
                raw_text = excluded.raw_text,
                uploaded_at = excluded.uploaded_at;
            """;
        cmd.Parameters.AddWithValue("$fileName", profile.FileName);
        cmd.Parameters.AddWithValue("$rawText", profile.RawText);
        cmd.Parameters.AddWithValue("$uploadedAt", profile.UploadedAt.ToString("O"));
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<CvProfile?> GetCvAsync(CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT file_name, raw_text, uploaded_at FROM cv_profile WHERE id = 1;";
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;

        return new CvProfile(
            reader.GetString(0),
            reader.GetString(1),
            DateTimeOffset.Parse(reader.GetString(2)));
    }

    public async Task DeleteCvAsync(CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM cv_profile WHERE id = 1;";
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task SaveSessionAsync(SessionRecord session, CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO sessions (id, role, profile_id, started_at, ended_at, turns_json)
            VALUES ($id, $role, $profileId, $startedAt, $endedAt, $turnsJson)
            ON CONFLICT(id) DO UPDATE SET
                ended_at = excluded.ended_at,
                turns_json = excluded.turns_json;
            """;
        cmd.Parameters.AddWithValue("$id", session.Id);
        cmd.Parameters.AddWithValue("$role", session.Role);
        cmd.Parameters.AddWithValue("$profileId", session.ProfileId);
        cmd.Parameters.AddWithValue("$startedAt", session.StartedAt.ToString("O"));
        cmd.Parameters.AddWithValue("$endedAt", (object?)session.EndedAt?.ToString("O") ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$turnsJson", JsonSerializer.Serialize(session.Turns));
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<IReadOnlyList<SessionRecord>> GetSessionsAsync(CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, role, profile_id, started_at, ended_at, turns_json FROM sessions ORDER BY started_at DESC LIMIT 50;";
        var list = new List<SessionRecord>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var turns = JsonSerializer.Deserialize<List<TeleprompterResponse>>(reader.GetString(5)) ?? [];
            list.Add(new SessionRecord(
                reader.GetString(0),
                reader.GetString(1),
                reader.GetString(2),
                DateTimeOffset.Parse(reader.GetString(3)),
                reader.IsDBNull(4) ? null : DateTimeOffset.Parse(reader.GetString(4)),
                turns));
        }

        return list;
    }
}
