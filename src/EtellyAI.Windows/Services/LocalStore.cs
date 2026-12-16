using System.IO;
using System.Text.Json;
using EtellyAI.Core.Interfaces;
using EtellyAI.Core.Models;
using Microsoft.Data.Sqlite;

namespace EtellyAI.Windows.Services;

public sealed class LocalStore : ILocalStore
{
    private readonly string _connectionString;
    private volatile bool _initialized;
    private readonly SemaphoreSlim _initLock = new(1, 1);

    public LocalStore()
        : this(Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "EtellyAI",
            "etelly.db"))
    {
    }

    public LocalStore(string dbPath)
    {
        var dir = Path.GetDirectoryName(dbPath);
        if (!string.IsNullOrWhiteSpace(dir))
            Directory.CreateDirectory(dir);
        _connectionString = $"Data Source={dbPath}";
    }

    public async Task InitializeAsync(CancellationToken ct = default)
    {
        if (_initialized) return;
        await _initLock.WaitAsync(ct);
        try
        {
            if (_initialized) return;
            await using var conn = new SqliteConnection(_connectionString);
            await conn.OpenAsync(ct);

            var cmd = conn.CreateCommand();
            cmd.CommandText = """
                PRAGMA journal_mode=WAL;
                PRAGMA synchronous=NORMAL;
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
                CREATE TABLE IF NOT EXISTS user_onboarding (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    is_onboarded INTEGER NOT NULL DEFAULT 0,
                    user_name TEXT NOT NULL DEFAULT '',
                    target_role TEXT NOT NULL DEFAULT '',
                    preferred_model TEXT NOT NULL DEFAULT 'openai/gpt-4o-mini',
                    completed_at TEXT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS user_wallet (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    plan_tier TEXT NOT NULL DEFAULT 'free',
                    credits_remaining REAL NOT NULL DEFAULT 1500,
                    stt_seconds_used INTEGER NOT NULL DEFAULT 0,
                    deep_reasoning_enabled INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS credit_ledger (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    delta_credits REAL NOT NULL,
                    balance_after REAL NOT NULL,
                    note TEXT NOT NULL DEFAULT ''
                );
                CREATE TABLE IF NOT EXISTS ai_memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    kind TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """;
            await cmd.ExecuteNonQueryAsync(ct);
            _initialized = true;
        }
        finally
        {
            _initLock.Release();
        }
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

    public async Task<UserOnboardingState> GetOnboardingStateAsync(CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT is_onboarded, user_name, target_role, preferred_model, completed_at, updated_at
            FROM user_onboarding
            WHERE id = 1;
            """;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            var initial = UserOnboardingState.Default();
            await SaveOnboardingStateAsync(initial, ct);
            return initial;
        }

        return new UserOnboardingState(
            IsOnboarded: reader.GetInt32(0) == 1,
            UserName: reader.GetString(1),
            TargetRole: reader.GetString(2),
            PreferredModel: reader.GetString(3),
            CompletedAt: reader.IsDBNull(4) ? null : DateTimeOffset.Parse(reader.GetString(4)),
            UpdatedAt: DateTimeOffset.Parse(reader.GetString(5)));
    }

    public async Task SaveOnboardingStateAsync(UserOnboardingState state, CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO user_onboarding (id, is_onboarded, user_name, target_role, preferred_model, completed_at, updated_at)
            VALUES (1, $isOnboarded, $userName, $targetRole, $preferredModel, $completedAt, $updatedAt)
            ON CONFLICT(id) DO UPDATE SET
                is_onboarded = excluded.is_onboarded,
                user_name = excluded.user_name,
                target_role = excluded.target_role,
                preferred_model = excluded.preferred_model,
                completed_at = excluded.completed_at,
                updated_at = excluded.updated_at;
            """;
        cmd.Parameters.AddWithValue("$isOnboarded", state.IsOnboarded ? 1 : 0);
        cmd.Parameters.AddWithValue("$userName", state.UserName);
        cmd.Parameters.AddWithValue("$targetRole", state.TargetRole);
        cmd.Parameters.AddWithValue("$preferredModel", state.PreferredModel);
        cmd.Parameters.AddWithValue("$completedAt", (object?)state.CompletedAt?.ToString("O") ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$updatedAt", state.UpdatedAt.ToString("O"));
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task ResetOnboardingAsync(CancellationToken ct = default)
    {
        var current = await GetOnboardingStateAsync(ct);
        await SaveOnboardingStateAsync(current with
        {
            IsOnboarded = false,
            CompletedAt = null,
            UpdatedAt = DateTimeOffset.UtcNow
        }, ct);
    }

    public async Task<UserWalletState> GetWalletStateAsync(CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT plan_tier, credits_remaining, stt_seconds_used, deep_reasoning_enabled, updated_at
            FROM user_wallet
            WHERE id = 1;
            """;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            var initial = UserWalletState.Default();
            await SaveWalletStateAsync(initial, "INIT_FREE_TRIAL", initial.CreditsRemaining, "Free Trial allocation", ct);
            return initial;
        }

        return new UserWalletState(
            PlanTierId: reader.GetString(0),
            CreditsRemaining: reader.GetDouble(1),
            SttSecondsUsed: reader.GetInt32(2),
            DeepReasoningEnabled: reader.GetInt32(3) == 1,
            UpdatedAt: DateTimeOffset.Parse(reader.GetString(4)));
    }

    public async Task SaveWalletStateAsync(
        UserWalletState state,
        string? ledgerKind = null,
        double deltaCredits = 0,
        string? note = null,
        CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO user_wallet (id, plan_tier, credits_remaining, stt_seconds_used, deep_reasoning_enabled, updated_at)
            VALUES (1, $planTier, $creditsRemaining, $sttSecondsUsed, $deepReasoning, $updatedAt)
            ON CONFLICT(id) DO UPDATE SET
                plan_tier = excluded.plan_tier,
                credits_remaining = excluded.credits_remaining,
                stt_seconds_used = excluded.stt_seconds_used,
                deep_reasoning_enabled = excluded.deep_reasoning_enabled,
                updated_at = excluded.updated_at;
            """;
        cmd.Parameters.AddWithValue("$planTier", state.PlanTierId);
        cmd.Parameters.AddWithValue("$creditsRemaining", state.CreditsRemaining);
        cmd.Parameters.AddWithValue("$sttSecondsUsed", state.SttSecondsUsed);
        cmd.Parameters.AddWithValue("$deepReasoning", state.DeepReasoningEnabled ? 1 : 0);
        cmd.Parameters.AddWithValue("$updatedAt", state.UpdatedAt.ToString("O"));
        await cmd.ExecuteNonQueryAsync(ct);

        if (!string.IsNullOrWhiteSpace(ledgerKind))
        {
            var ledgerCmd = conn.CreateCommand();
            ledgerCmd.CommandText = """
                INSERT INTO credit_ledger (created_at, kind, delta_credits, balance_after, note)
                VALUES ($createdAt, $kind, $delta, $balance, $note);
                """;
            ledgerCmd.Parameters.AddWithValue("$createdAt", state.UpdatedAt.ToString("O"));
            ledgerCmd.Parameters.AddWithValue("$kind", ledgerKind);
            ledgerCmd.Parameters.AddWithValue("$delta", deltaCredits);
            ledgerCmd.Parameters.AddWithValue("$balance", state.CreditsRemaining);
            ledgerCmd.Parameters.AddWithValue("$note", note ?? string.Empty);
            await ledgerCmd.ExecuteNonQueryAsync(ct);
        }
    }

    public async Task<UserWalletState> ActivatePlanTierAsync(string tierId, CancellationToken ct = default)
    {
        var tier = PlanTierDefinition.GetById(tierId);
        var current = await GetWalletStateAsync(ct);
        var updated = current with
        {
            PlanTierId = tier.Id,
            CreditsRemaining = tier.Credits,
            SttSecondsUsed = 0,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        await SaveWalletStateAsync(updated, "PLAN_ACTIVATED", tier.Credits, $"Activated {tier.Name}", ct);
        return updated;
    }

    public async Task SaveAiMemoryAsync(AiMemoryEntry entry, CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO ai_memory (kind, summary, created_at)
            VALUES ($kind, $summary, $createdAt);
            DELETE FROM ai_memory
            WHERE id NOT IN (SELECT id FROM ai_memory ORDER BY id DESC LIMIT 40);
            """;
        cmd.Parameters.AddWithValue("$kind", entry.Kind);
        cmd.Parameters.AddWithValue("$summary", entry.Summary);
        cmd.Parameters.AddWithValue("$createdAt", entry.CreatedAt.ToString("O"));
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<IReadOnlyList<AiMemoryEntry>> GetAiMemoriesAsync(int limit = 10, CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT kind, summary, created_at FROM ai_memory ORDER BY id DESC LIMIT $limit;";
        cmd.Parameters.AddWithValue("$limit", Math.Clamp(limit, 1, 50));

        var list = new List<AiMemoryEntry>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            list.Add(new AiMemoryEntry(
                reader.GetString(0),
                reader.GetString(1),
                DateTimeOffset.Parse(reader.GetString(2))));
        }

        list.Reverse();
        return list;
    }

    public async Task ClearAiMemoriesAsync(CancellationToken ct = default)
    {
        await InitializeAsync(ct);
        await using var conn = new SqliteConnection(_connectionString);
        await conn.OpenAsync(ct);

        var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM ai_memory;";
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
