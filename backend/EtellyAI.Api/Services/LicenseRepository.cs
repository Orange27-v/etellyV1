using MySqlConnector;

namespace EtellyAI.Api.Services;

public sealed record UserRow(
    string Id,
    string Email,
    string FullName,
    string Role,
    string Status,
    int LicenseCount,
    DateTime CreatedAtUtc);

public sealed record LicenseRecordRow(
    string LicenseId,
    string UserId,
    string Email,
    string FullName,
    string Role,
    string PlanTier,
    double CreditsAllocated,
    string? MachineId,
    DateTime ValidFromUtc,
    DateTime ExpiresAtUtc,
    string SignedKey,
    string Status,
    string? Notes,
    DateTime CreatedAtUtc,
    string? LastSyncedMachineId,
    double? LastCreditsRemaining,
    DateTime? LastSeenUtc);

public sealed record DashboardStats(
    int TotalUsers,
    int ActiveLicenses,
    int RevokedLicenses,
    double TotalCreditsIssued,
    int TotalActivations);

public sealed class LicenseRepository
{
    private readonly string _connectionString;
    private readonly string _schemaPath;

    public LicenseRepository(IConfiguration config, IWebHostEnvironment env)
    {
        _connectionString = config.GetConnectionString("MySql")
            ?? "Server=127.0.0.1;Port=3306;Database=etellyai;User ID=root;Password=;";
        _schemaPath = Path.Combine(env.ContentRootPath, "sql", "schema.sql");
    }

    public async Task InitializeDatabaseAsync(CancellationToken ct = default)
    {
        var csb = new MySqlConnectionStringBuilder(_connectionString);
        var dbName = string.IsNullOrWhiteSpace(csb.Database) ? "etellyai" : csb.Database;
        csb.Database = string.Empty;

        await using (var bootstrapConn = new MySqlConnection(csb.ConnectionString))
        {
            await bootstrapConn.OpenAsync(ct);
            await using var createDb = bootstrapConn.CreateCommand();
            createDb.CommandText = $"CREATE DATABASE IF NOT EXISTS `{dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;";
            await createDb.ExecuteNonQueryAsync(ct);
        }

        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        var schemaSql = await File.ReadAllTextAsync(_schemaPath, ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = schemaSql;
        await cmd.ExecuteNonQueryAsync(ct);

        // Safe idempotent column migrations for existing users tables
        string[] safeAlterStatements =
        [
            "ALTER TABLE users ADD COLUMN google_sub VARCHAR(191) NULL UNIQUE",
            "ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NULL",
            "ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500) NULL",
            "ALTER TABLE users ADD COLUMN trial_claimed TINYINT(1) NOT NULL DEFAULT 0"
        ];
        foreach (var alter in safeAlterStatements)
        {
            try
            {
                await using var alterCmd = conn.CreateCommand();
                alterCmd.CommandText = alter;
                await alterCmd.ExecuteNonQueryAsync(ct);
            }
            catch (MySqlException ex) when (ex.Number == 1060)
            {
                // Duplicate column name: already migrated
            }
        }

        // Enforce database-level immutability on signed licenses:
        // once issued, signed_key, credits_allocated, machine_id, plan_tier, and user_id cannot be mutated.
        await using (var dropTrig = conn.CreateCommand())
        {
            dropTrig.CommandText = "DROP TRIGGER IF EXISTS trg_licenses_immutable_update;";
            await dropTrig.ExecuteNonQueryAsync(ct);
        }

        await using (var createTrig = conn.CreateCommand())
        {
            createTrig.CommandText = """
                CREATE TRIGGER trg_licenses_immutable_update
                BEFORE UPDATE ON licenses
                FOR EACH ROW
                BEGIN
                    IF NEW.signed_key <> OLD.signed_key
                       OR NEW.credits_allocated <> OLD.credits_allocated
                       OR IFNULL(NEW.machine_id, '') <> IFNULL(OLD.machine_id, '')
                       OR NEW.plan_tier <> OLD.plan_tier
                       OR NEW.user_id <> OLD.user_id THEN
                        SIGNAL SQLSTATE '45000'
                        SET MESSAGE_TEXT = 'Signed license fields are immutable once issued.';
                    END IF;
                END;
                """;
            await createTrig.ExecuteNonQueryAsync(ct);
        }
    }

    public async Task<bool> CheckHealthAsync(CancellationToken ct = default)
    {
        try
        {
            await using var conn = new MySqlConnection(_connectionString);
            await conn.OpenAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT 1;";
            await cmd.ExecuteScalarAsync(ct);
            return true;
        }
        catch
        {
            return false;
        }
    }

    public async Task<DashboardStats> GetStatsAsync(CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT
              (SELECT COUNT(*) FROM users) AS total_users,
              (SELECT COUNT(*) FROM licenses WHERE status = 'active' AND expires_at_utc > UTC_TIMESTAMP()) AS active_licenses,
              (SELECT COUNT(*) FROM licenses WHERE status = 'revoked') AS revoked_licenses,
              (SELECT COALESCE(SUM(credits_allocated), 0) FROM licenses) AS total_credits,
              (SELECT COUNT(*) FROM license_activations) AS total_activations;
            """;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (await reader.ReadAsync(ct))
        {
            return new DashboardStats(
                reader.GetInt32(0),
                reader.GetInt32(1),
                reader.GetInt32(2),
                reader.GetDouble(3),
                reader.GetInt32(4));
        }
        return new DashboardStats(0, 0, 0, 0, 0);
    }

    public async Task<UserRow> UpsertUserAsync(string email, string fullName, string role, CancellationToken ct = default)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var cleanName = string.IsNullOrWhiteSpace(fullName) ? normalizedEmail.Split('@')[0] : fullName.Trim();
        var cleanRole = string.Equals(role, "admin", StringComparison.OrdinalIgnoreCase) ? "admin" : "user";
        var now = DateTime.UtcNow;

        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        string? existingId = null;
        await using (var findCmd = conn.CreateCommand())
        {
            findCmd.CommandText = "SELECT id FROM users WHERE email = @email LIMIT 1;";
            findCmd.Parameters.AddWithValue("@email", normalizedEmail);
            existingId = (await findCmd.ExecuteScalarAsync(ct))?.ToString();
        }

        var userId = existingId ?? $"usr_{Guid.NewGuid():N}"[..16];

        if (existingId is null)
        {
            await using var insertCmd = conn.CreateCommand();
            insertCmd.CommandText = """
                INSERT INTO users (id, email, full_name, role, status, created_at_utc, updated_at_utc)
                VALUES (@id, @email, @name, @role, 'active', @now, @now);
                """;
            insertCmd.Parameters.AddWithValue("@id", userId);
            insertCmd.Parameters.AddWithValue("@email", normalizedEmail);
            insertCmd.Parameters.AddWithValue("@name", cleanName);
            insertCmd.Parameters.AddWithValue("@role", cleanRole);
            insertCmd.Parameters.AddWithValue("@now", now);
            await insertCmd.ExecuteNonQueryAsync(ct);
        }
        else
        {
            await using var updateCmd = conn.CreateCommand();
            updateCmd.CommandText = """
                UPDATE users SET full_name = @name, role = @role, updated_at_utc = @now
                WHERE id = @id;
                """;
            updateCmd.Parameters.AddWithValue("@id", userId);
            updateCmd.Parameters.AddWithValue("@name", cleanName);
            updateCmd.Parameters.AddWithValue("@role", cleanRole);
            updateCmd.Parameters.AddWithValue("@now", now);
            await updateCmd.ExecuteNonQueryAsync(ct);
        }

        return new UserRow(userId, normalizedEmail, cleanName, cleanRole, "active", 0, now);
    }

    public async Task<IReadOnlyList<UserRow>> ListUsersAsync(CancellationToken ct = default)
    {
        var list = new List<UserRow>();
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT u.id, u.email, u.full_name, u.role, u.status,
                   COUNT(l.license_id) AS license_count, u.created_at_utc
            FROM users u
            LEFT JOIN licenses l ON l.user_id = u.id
            GROUP BY u.id, u.email, u.full_name, u.role, u.status, u.created_at_utc
            ORDER BY u.created_at_utc DESC;
            """;
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
        {
            list.Add(new UserRow(
                r.GetString(0),
                r.GetString(1),
                r.GetString(2),
                r.GetString(3),
                r.GetString(4),
                r.GetInt32(5),
                r.GetDateTime(6)));
        }
        return list;
    }

    public async Task SaveIssuedLicenseAsync(
        string licenseId,
        string userId,
        string planTier,
        double credits,
        string? machineId,
        DateTimeOffset validFromUtc,
        DateTimeOffset expiresAtUtc,
        string signedKey,
        string? notes,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO licenses (license_id, user_id, plan_tier, credits_allocated, machine_id, valid_from_utc, expires_at_utc, signed_key, status, notes, created_at_utc)
            VALUES (@lid, @uid, @tier, @credits, @hwid, @vf, @exp, @key, 'active', @notes, @now);
            """;
        cmd.Parameters.AddWithValue("@lid", licenseId);
        cmd.Parameters.AddWithValue("@uid", userId);
        cmd.Parameters.AddWithValue("@tier", planTier);
        cmd.Parameters.AddWithValue("@credits", credits);
        cmd.Parameters.AddWithValue("@hwid", string.IsNullOrWhiteSpace(machineId) ? DBNull.Value : machineId.Trim());
        cmd.Parameters.AddWithValue("@vf", validFromUtc.UtcDateTime);
        cmd.Parameters.AddWithValue("@exp", expiresAtUtc.UtcDateTime);
        cmd.Parameters.AddWithValue("@key", signedKey);
        cmd.Parameters.AddWithValue("@notes", string.IsNullOrWhiteSpace(notes) ? DBNull.Value : notes.Trim());
        cmd.Parameters.AddWithValue("@now", now);
        await cmd.ExecuteNonQueryAsync(ct);

        await WriteAuditAsync(conn, "admin", "ISSUE_LICENSE", licenseId, $"user={userId} tier={planTier} credits={credits}", ct);
    }

    public async Task<IReadOnlyList<LicenseRecordRow>> ListLicensesAsync(CancellationToken ct = default)
    {
        var list = new List<LicenseRecordRow>();
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT l.license_id, l.user_id, u.email, u.full_name, u.role,
                   l.plan_tier, l.credits_allocated, l.machine_id,
                   l.valid_from_utc, l.expires_at_utc, l.signed_key,
                   CASE
                     WHEN l.status = 'revoked' THEN 'revoked'
                     WHEN l.expires_at_utc <= UTC_TIMESTAMP() THEN 'expired'
                     ELSE l.status
                   END AS computed_status,
                   l.notes, l.created_at_utc,
                   a.machine_id AS last_machine, a.credits_remaining, a.last_seen_utc
            FROM licenses l
            INNER JOIN users u ON u.id = l.user_id
            LEFT JOIN (
                SELECT license_id, machine_id, credits_remaining, last_seen_utc
                FROM license_activations
                WHERE id IN (SELECT MAX(id) FROM license_activations GROUP BY license_id)
            ) a ON a.license_id = l.license_id
            ORDER BY l.created_at_utc DESC;
            """;
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
        {
            list.Add(new LicenseRecordRow(
                r.GetString(0),
                r.GetString(1),
                r.GetString(2),
                r.GetString(3),
                r.GetString(4),
                r.GetString(5),
                r.GetDouble(6),
                r.IsDBNull(7) ? null : r.GetString(7),
                r.GetDateTime(8),
                r.GetDateTime(9),
                r.GetString(10),
                r.GetString(11),
                r.IsDBNull(12) ? null : r.GetString(12),
                r.GetDateTime(13),
                r.IsDBNull(14) ? null : r.GetString(14),
                r.IsDBNull(15) ? null : r.GetDouble(15),
                r.IsDBNull(16) ? null : r.GetDateTime(16)));
        }
        return list;
    }

    public async Task<(bool IsActive, string Reason, double CreditsAllocated)> VerifyActiveLicenseInDbAsync(
        string licenseId,
        string signedKey,
        CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT status, expires_at_utc, signed_key, credits_allocated
            FROM licenses
            WHERE license_id = @lid
            LIMIT 1;
            """;
        cmd.Parameters.AddWithValue("@lid", licenseId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct))
            return (false, "License record not found.", 0);

        var status = r.GetString(0);
        var expUtc = r.GetDateTime(1);
        var storedKey = r.GetString(2);
        var credits = r.GetDouble(3);

        if (!string.Equals(storedKey, signedKey.Trim(), StringComparison.Ordinal))
            return (false, "License key does not match immutable server record.", 0);

        if (!string.Equals(status, "active", StringComparison.OrdinalIgnoreCase))
            return (false, $"License status is '{status}'.", 0);

        if (expUtc <= DateTime.UtcNow)
            return (false, "License has expired.", 0);

        return (true, "Active", credits);
    }

    public async Task<bool> RevokeLicenseAsync(string licenseId, CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE licenses SET status = 'revoked' WHERE license_id = @lid;";
        cmd.Parameters.AddWithValue("@lid", licenseId);
        var rows = await cmd.ExecuteNonQueryAsync(ct);
        if (rows > 0)
            await WriteAuditAsync(conn, "admin", "REVOKE_LICENSE", licenseId, "Revoked via Admin UI", ct);
        return rows > 0;
    }

    public async Task<(bool Found, string Status)> RecordActivationSyncAsync(
        string licenseId,
        string machineId,
        string appVersion,
        double creditsRemaining,
        CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        string? status;
        await using (var checkCmd = conn.CreateCommand())
        {
            checkCmd.CommandText = "SELECT status FROM licenses WHERE license_id = @lid LIMIT 1;";
            checkCmd.Parameters.AddWithValue("@lid", licenseId);
            status = (await checkCmd.ExecuteScalarAsync(ct))?.ToString();
        }

        if (status is null) return (false, "unknown");

        var now = DateTime.UtcNow;
        await using var upsertCmd = conn.CreateCommand();
        upsertCmd.CommandText = """
            INSERT INTO license_activations (license_id, machine_id, app_version, credits_remaining, first_seen_utc, last_seen_utc)
            VALUES (@lid, @hwid, @ver, @credits, @now, @now)
            ON DUPLICATE KEY UPDATE
              app_version = VALUES(app_version),
              credits_remaining = VALUES(credits_remaining),
              last_seen_utc = VALUES(last_seen_utc);
            """;
        upsertCmd.Parameters.AddWithValue("@lid", licenseId);
        upsertCmd.Parameters.AddWithValue("@hwid", string.IsNullOrWhiteSpace(machineId) ? "UNKNOWN" : machineId.Trim());
        upsertCmd.Parameters.AddWithValue("@ver", string.IsNullOrWhiteSpace(appVersion) ? "1.0" : appVersion.Trim());
        upsertCmd.Parameters.AddWithValue("@credits", creditsRemaining);
        upsertCmd.Parameters.AddWithValue("@now", now);
        await upsertCmd.ExecuteNonQueryAsync(ct);

        return (true, status);
    }

    private static async Task WriteAuditAsync(
        MySqlConnection conn,
        string actor,
        string action,
        string targetId,
        string details,
        CancellationToken ct)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO audit_logs (actor, action, target_id, details, created_at_utc)
            VALUES (@actor, @action, @target, @details, @now);
            """;
        cmd.Parameters.AddWithValue("@actor", actor);
        cmd.Parameters.AddWithValue("@action", action);
        cmd.Parameters.AddWithValue("@target", targetId);
        cmd.Parameters.AddWithValue("@details", details);
        cmd.Parameters.AddWithValue("@now", DateTime.UtcNow);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
