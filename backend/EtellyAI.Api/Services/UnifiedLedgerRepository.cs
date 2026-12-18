using MySqlConnector;

namespace EtellyAI.Api.Services;

public sealed record UnifiedUserRecord(
    string Id,
    string Email,
    string FullName,
    string? AvatarUrl,
    bool TrialClaimed);

public sealed record CreditWalletRecord(
    string UserId,
    double Balance,
    double Reserved,
    double LifetimeSpent,
    DateTime UpdatedAtUtc);

public sealed record CreditTransactionRow(
    string Id,
    double Amount,
    double BalanceAfter,
    string Feature,
    string? ReferenceId,
    string? MetadataJson,
    DateTime CreatedAtUtc);

public sealed record AtomicDeductionResult(
    bool Success,
    bool IdempotentHit,
    double BalanceAfter,
    string? TransactionId,
    string? Error);

public sealed record CvRecordRow(
    string Id,
    string UserId,
    string? ParentCvId,
    string Title,
    string? TargetJdText,
    string StructuredJson,
    int? AtsScore,
    string? MissingSkillsJson,
    string TemplateId,
    DateTime CreatedAtUtc,
    DateTime UpdatedAtUtc);

public sealed record SimulationRecordRow(
    string Id,
    string UserId,
    string? UsageSessionId,
    string? CvId,
    string? TargetJdText,
    string Mode,
    string Difficulty,
    string TranscriptJson,
    string? ReportJson,
    int? OverallScore,
    int DurationSec,
    string Status,
    DateTime CreatedAtUtc,
    DateTime? CompletedAtUtc);

/// <summary>
/// Server-authoritative MySQL 8.0 credit ledger, unified auth state,
/// CV Foundry storage, and AI Simulation tracking.
/// </summary>
public sealed class UnifiedLedgerRepository
{
    private readonly string _connectionString;
    private readonly WalletSyncHub _walletHub;

    public UnifiedLedgerRepository(IConfiguration config, WalletSyncHub walletHub)
    {
        _connectionString = config.GetConnectionString("MySql")
            ?? "Server=127.0.0.1;Port=3306;Database=etellyai;User ID=root;Password=;";
        _walletHub = walletHub;
    }

    public async Task<UnifiedUserRecord?> GetUserByIdAsync(string userId, CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, email, full_name, avatar_url, trial_claimed FROM users WHERE id = @id LIMIT 1;";
        cmd.Parameters.AddWithValue("@id", userId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct)) return null;
        return new UnifiedUserRecord(
            r.GetString(0),
            r.GetString(1),
            r.GetString(2),
            r.IsDBNull(3) ? null : r.GetString(3),
            !r.IsDBNull(4) && r.GetBoolean(4));
    }

    public async Task<(UnifiedUserRecord User, double Balance)> UpsertGoogleUserAsync(
        string googleSub,
        string email,
        string fullName,
        string? avatarUrl,
        string? hwidHash,
        double freeTrialCredits = 1500,
        CancellationToken ct = default)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var cleanName = string.IsNullOrWhiteSpace(fullName) ? normalizedEmail.Split('@')[0] : fullName.Trim();
        var now = DateTime.UtcNow;

        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        string? userId = null;
        bool trialClaimed = false;

        await using (var find = conn.CreateCommand())
        {
            find.Transaction = tx;
            find.CommandText = "SELECT id, trial_claimed FROM users WHERE google_sub = @sub OR email = @email LIMIT 1;";
            find.Parameters.AddWithValue("@sub", googleSub);
            find.Parameters.AddWithValue("@email", normalizedEmail);
            await using var r = await find.ExecuteReaderAsync(ct);
            if (await r.ReadAsync(ct))
            {
                userId = r.GetString(0);
                trialClaimed = !r.IsDBNull(1) && r.GetBoolean(1);
            }
        }

        var isNew = userId is null;
        userId ??= $"usr_{Guid.NewGuid():N}"[..16];

        // Anti-trial-farming check: has this HWID already claimed a free trial under another account?
        var hwidAlreadyUsed = false;
        if (!string.IsNullOrWhiteSpace(hwidHash))
        {
            await using var checkHwid = conn.CreateCommand();
            checkHwid.Transaction = tx;
            checkHwid.CommandText = """
                SELECT COUNT(*) FROM device_fingerprints df
                JOIN users u ON u.id = df.user_id
                WHERE df.hwid_hash = @hwid AND u.trial_claimed = 1 AND df.user_id <> @uid;
                """;
            checkHwid.Parameters.AddWithValue("@hwid", hwidHash.Trim());
            checkHwid.Parameters.AddWithValue("@uid", userId);
            hwidAlreadyUsed = Convert.ToInt32(await checkHwid.ExecuteScalarAsync(ct)) > 0;
        }

        var grantTrial = isNew && !hwidAlreadyUsed && freeTrialCredits > 0;
        if (isNew)
        {
            await using var ins = conn.CreateCommand();
            ins.Transaction = tx;
            ins.CommandText = """
                INSERT INTO users (id, google_sub, email, full_name, avatar_url, role, status, trial_claimed, created_at_utc, updated_at_utc)
                VALUES (@id, @sub, @email, @name, @avatar, 'user', 'active', 1, @now, @now);
                """;
            ins.Parameters.AddWithValue("@id", userId);
            ins.Parameters.AddWithValue("@sub", googleSub);
            ins.Parameters.AddWithValue("@email", normalizedEmail);
            ins.Parameters.AddWithValue("@name", cleanName);
            ins.Parameters.AddWithValue("@avatar", (object?)avatarUrl ?? DBNull.Value);
            ins.Parameters.AddWithValue("@now", now);
            await ins.ExecuteNonQueryAsync(ct);
            trialClaimed = true;
        }
        else
        {
            await using var upd = conn.CreateCommand();
            upd.Transaction = tx;
            upd.CommandText = """
                UPDATE users
                SET google_sub = COALESCE(google_sub, @sub),
                    full_name = @name,
                    avatar_url = COALESCE(@avatar, avatar_url),
                    updated_at_utc = @now
                WHERE id = @id;
                """;
            upd.Parameters.AddWithValue("@id", userId);
            upd.Parameters.AddWithValue("@sub", googleSub);
            upd.Parameters.AddWithValue("@name", cleanName);
            upd.Parameters.AddWithValue("@avatar", (object?)avatarUrl ?? DBNull.Value);
            upd.Parameters.AddWithValue("@now", now);
            await upd.ExecuteNonQueryAsync(ct);
        }

        // Ensure credit wallet exists
        await using (var ensureW = conn.CreateCommand())
        {
            ensureW.Transaction = tx;
            ensureW.CommandText = """
                INSERT IGNORE INTO credit_wallets (user_id, balance, reserved, lifetime_spent, updated_at_utc)
                VALUES (@uid, @bal, 0, 0, @now);
                """;
            ensureW.Parameters.AddWithValue("@uid", userId);
            ensureW.Parameters.AddWithValue("@bal", grantTrial ? freeTrialCredits : 0);
            ensureW.Parameters.AddWithValue("@now", now);
            await ensureW.ExecuteNonQueryAsync(ct);
        }

        if (grantTrial)
        {
            await using var txIns = conn.CreateCommand();
            txIns.Transaction = tx;
            txIns.CommandText = """
                INSERT IGNORE INTO credit_transactions (id, user_id, amount, balance_after, feature, reference_id, idempotency_key, metadata_json, created_at_utc)
                VALUES (@id, @uid, @amt, @amt, 'trial_bonus', @uid, @idem, '{"reason":"welcome_trial"}', @now);
                """;
            txIns.Parameters.AddWithValue("@id", $"tx_{Guid.NewGuid():N}"[..24]);
            txIns.Parameters.AddWithValue("@uid", userId);
            txIns.Parameters.AddWithValue("@amt", freeTrialCredits);
            txIns.Parameters.AddWithValue("@idem", $"trial:{userId}");
            txIns.Parameters.AddWithValue("@now", now);
            await txIns.ExecuteNonQueryAsync(ct);
        }

        if (!string.IsNullOrWhiteSpace(hwidHash))
        {
            await using var fp = conn.CreateCommand();
            fp.Transaction = tx;
            fp.CommandText = """
                INSERT INTO device_fingerprints (id, user_id, hwid_hash, device_name, first_seen_utc, last_seen_utc)
                VALUES (@id, @uid, @hwid, 'Windows Desktop', @now, @now)
                ON DUPLICATE KEY UPDATE last_seen_utc = @now;
                """;
            fp.Parameters.AddWithValue("@id", $"dev_{Guid.NewGuid():N}"[..20]);
            fp.Parameters.AddWithValue("@uid", userId);
            fp.Parameters.AddWithValue("@hwid", hwidHash.Trim());
            fp.Parameters.AddWithValue("@now", now);
            await fp.ExecuteNonQueryAsync(ct);
        }

        double currentBalance;
        await using (var balCmd = conn.CreateCommand())
        {
            balCmd.Transaction = tx;
            balCmd.CommandText = "SELECT balance FROM credit_wallets WHERE user_id = @uid;";
            balCmd.Parameters.AddWithValue("@uid", userId);
            currentBalance = Convert.ToDouble(await balCmd.ExecuteScalarAsync(ct));
        }

        await tx.CommitAsync(ct);
        return (new UnifiedUserRecord(userId, normalizedEmail, cleanName, avatarUrl, trialClaimed), currentBalance);
    }

    public async Task<CreditWalletRecord> EnsureAndGetWalletAsync(string userId, double seedIfMissing = 0, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using (var ins = conn.CreateCommand())
        {
            ins.CommandText = """
                INSERT IGNORE INTO credit_wallets (user_id, balance, reserved, lifetime_spent, updated_at_utc)
                VALUES (@uid, @bal, 0, 0, @now);
                """;
            ins.Parameters.AddWithValue("@uid", userId);
            ins.Parameters.AddWithValue("@bal", Math.Max(0, seedIfMissing));
            ins.Parameters.AddWithValue("@now", now);
            await ins.ExecuteNonQueryAsync(ct);
        }

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT user_id, balance, reserved, lifetime_spent, updated_at_utc FROM credit_wallets WHERE user_id = @uid LIMIT 1;";
        cmd.Parameters.AddWithValue("@uid", userId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (await r.ReadAsync(ct))
        {
            return new CreditWalletRecord(
                r.GetString(0),
                r.GetDouble(1),
                r.GetDouble(2),
                r.GetDouble(3),
                r.GetDateTime(4));
        }

        return new CreditWalletRecord(userId, 0, 0, 0, now);
    }

    /// <summary>
    /// Atomic MySQL 8.0 credit deduction with row lock (FOR UPDATE) and idempotency key.
    /// Broadcasts real-time balance_updated over /ws/wallet on commit.
    /// </summary>
    public async Task<AtomicDeductionResult> DeductCreditsAtomicAsync(
        string userId,
        double amount,
        string feature,
        string? referenceId,
        string idempotencyKey,
        string? metadataJson = null,
        CancellationToken ct = default)
    {
        var cleanAmount = Math.Round(Math.Max(0, amount), 2, MidpointRounding.AwayFromZero);
        if (cleanAmount <= 0)
        {
            var w = await EnsureAndGetWalletAsync(userId, 0, ct);
            return new AtomicDeductionResult(true, false, w.Balance, null, null);
        }

        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        // 1. Idempotency check
        await using (var idemCmd = conn.CreateCommand())
        {
            idemCmd.Transaction = tx;
            idemCmd.CommandText = "SELECT id, balance_after FROM credit_transactions WHERE idempotency_key = @idem LIMIT 1;";
            idemCmd.Parameters.AddWithValue("@idem", idempotencyKey);
            await using var r = await idemCmd.ExecuteReaderAsync(ct);
            if (await r.ReadAsync(ct))
            {
                var priorTxId = r.GetString(0);
                var priorBal = r.GetDouble(1);
                await tx.CommitAsync(ct);
                return new AtomicDeductionResult(true, true, priorBal, priorTxId, null);
            }
        }

        // 2. Ensure wallet row exists and lock FOR UPDATE
        await using (var ensureCmd = conn.CreateCommand())
        {
            ensureCmd.Transaction = tx;
            ensureCmd.CommandText = """
                INSERT IGNORE INTO credit_wallets (user_id, balance, reserved, lifetime_spent, updated_at_utc)
                VALUES (@uid, 0, 0, 0, @now);
                """;
            ensureCmd.Parameters.AddWithValue("@uid", userId);
            ensureCmd.Parameters.AddWithValue("@now", now);
            await ensureCmd.ExecuteNonQueryAsync(ct);
        }

        double currentBal;
        await using (var lockCmd = conn.CreateCommand())
        {
            lockCmd.Transaction = tx;
            lockCmd.CommandText = "SELECT balance FROM credit_wallets WHERE user_id = @uid FOR UPDATE;";
            lockCmd.Parameters.AddWithValue("@uid", userId);
            currentBal = Convert.ToDouble(await lockCmd.ExecuteScalarAsync(ct));
        }

        if (currentBal < cleanAmount)
        {
            await tx.RollbackAsync(ct);
            return new AtomicDeductionResult(false, false, currentBal, null, "Insufficient credits.");
        }

        var newBalance = Math.Round(currentBal - cleanAmount, 2, MidpointRounding.AwayFromZero);
        await using (var updCmd = conn.CreateCommand())
        {
            updCmd.Transaction = tx;
            updCmd.CommandText = """
                UPDATE credit_wallets
                SET balance = @newBal,
                    lifetime_spent = lifetime_spent + @amt,
                    updated_at_utc = @now
                WHERE user_id = @uid;
                """;
            updCmd.Parameters.AddWithValue("@newBal", newBalance);
            updCmd.Parameters.AddWithValue("@amt", cleanAmount);
            updCmd.Parameters.AddWithValue("@now", now);
            updCmd.Parameters.AddWithValue("@uid", userId);
            await updCmd.ExecuteNonQueryAsync(ct);
        }

        var txId = $"tx_{Guid.NewGuid():N}"[..24];
        await using (var insTx = conn.CreateCommand())
        {
            insTx.Transaction = tx;
            insTx.CommandText = """
                INSERT INTO credit_transactions (id, user_id, amount, balance_after, feature, reference_id, idempotency_key, metadata_json, created_at_utc)
                VALUES (@id, @uid, @negAmt, @balAfter, @feature, @refId, @idem, @meta, @now);
                """;
            insTx.Parameters.AddWithValue("@id", txId);
            insTx.Parameters.AddWithValue("@uid", userId);
            insTx.Parameters.AddWithValue("@negAmt", -cleanAmount);
            insTx.Parameters.AddWithValue("@balAfter", newBalance);
            insTx.Parameters.AddWithValue("@feature", feature);
            insTx.Parameters.AddWithValue("@refId", (object?)referenceId ?? DBNull.Value);
            insTx.Parameters.AddWithValue("@idem", idempotencyKey);
            insTx.Parameters.AddWithValue("@meta", (object?)metadataJson ?? DBNull.Value);
            insTx.Parameters.AddWithValue("@now", now);
            await insTx.ExecuteNonQueryAsync(ct);
        }

        await tx.CommitAsync(ct);
        _ = _walletHub.BroadcastBalanceAsync(userId, newBalance, -cleanAmount, feature);
        return new AtomicDeductionResult(true, false, newBalance, txId, null);
    }

    public async Task<AtomicDeductionResult> CreditWalletAtomicAsync(
        string userId,
        double amount,
        string feature,
        string? referenceId,
        string idempotencyKey,
        string? metadataJson = null,
        CancellationToken ct = default)
    {
        var cleanAmount = Math.Round(Math.Max(0, amount), 2, MidpointRounding.AwayFromZero);
        if (cleanAmount <= 0)
        {
            var w = await EnsureAndGetWalletAsync(userId, 0, ct);
            return new AtomicDeductionResult(true, false, w.Balance, null, null);
        }

        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await using (var idemCmd = conn.CreateCommand())
        {
            idemCmd.Transaction = tx;
            idemCmd.CommandText = "SELECT id, balance_after FROM credit_transactions WHERE idempotency_key = @idem LIMIT 1;";
            idemCmd.Parameters.AddWithValue("@idem", idempotencyKey);
            await using var r = await idemCmd.ExecuteReaderAsync(ct);
            if (await r.ReadAsync(ct))
            {
                var priorTxId = r.GetString(0);
                var priorBal = r.GetDouble(1);
                await tx.CommitAsync(ct);
                return new AtomicDeductionResult(true, true, priorBal, priorTxId, null);
            }
        }

        await using (var ensureCmd = conn.CreateCommand())
        {
            ensureCmd.Transaction = tx;
            ensureCmd.CommandText = """
                INSERT IGNORE INTO credit_wallets (user_id, balance, reserved, lifetime_spent, updated_at_utc)
                VALUES (@uid, 0, 0, 0, @now);
                """;
            ensureCmd.Parameters.AddWithValue("@uid", userId);
            ensureCmd.Parameters.AddWithValue("@now", now);
            await ensureCmd.ExecuteNonQueryAsync(ct);
        }

        double currentBal;
        await using (var lockCmd = conn.CreateCommand())
        {
            lockCmd.Transaction = tx;
            lockCmd.CommandText = "SELECT balance FROM credit_wallets WHERE user_id = @uid FOR UPDATE;";
            lockCmd.Parameters.AddWithValue("@uid", userId);
            currentBal = Convert.ToDouble(await lockCmd.ExecuteScalarAsync(ct));
        }

        var newBalance = Math.Round(currentBal + cleanAmount, 2, MidpointRounding.AwayFromZero);
        await using (var updCmd = conn.CreateCommand())
        {
            updCmd.Transaction = tx;
            updCmd.CommandText = "UPDATE credit_wallets SET balance = @newBal, updated_at_utc = @now WHERE user_id = @uid;";
            updCmd.Parameters.AddWithValue("@newBal", newBalance);
            updCmd.Parameters.AddWithValue("@now", now);
            updCmd.Parameters.AddWithValue("@uid", userId);
            await updCmd.ExecuteNonQueryAsync(ct);
        }

        var txId = $"tx_{Guid.NewGuid():N}"[..24];
        await using (var insTx = conn.CreateCommand())
        {
            insTx.Transaction = tx;
            insTx.CommandText = """
                INSERT INTO credit_transactions (id, user_id, amount, balance_after, feature, reference_id, idempotency_key, metadata_json, created_at_utc)
                VALUES (@id, @uid, @amt, @balAfter, @feature, @refId, @idem, @meta, @now);
                """;
            insTx.Parameters.AddWithValue("@id", txId);
            insTx.Parameters.AddWithValue("@uid", userId);
            insTx.Parameters.AddWithValue("@amt", cleanAmount);
            insTx.Parameters.AddWithValue("@balAfter", newBalance);
            insTx.Parameters.AddWithValue("@feature", feature);
            insTx.Parameters.AddWithValue("@refId", (object?)referenceId ?? DBNull.Value);
            insTx.Parameters.AddWithValue("@idem", idempotencyKey);
            insTx.Parameters.AddWithValue("@meta", (object?)metadataJson ?? DBNull.Value);
            insTx.Parameters.AddWithValue("@now", now);
            await insTx.ExecuteNonQueryAsync(ct);
        }

        await tx.CommitAsync(ct);
        _ = _walletHub.BroadcastBalanceAsync(userId, newBalance, cleanAmount, feature);
        return new AtomicDeductionResult(true, false, newBalance, txId, null);
    }

    public async Task<List<CreditTransactionRow>> GetTransactionsAsync(string userId, int limit = 50, CancellationToken ct = default)
    {
        var rows = new List<CreditTransactionRow>();
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, amount, balance_after, feature, reference_id, metadata_json, created_at_utc
            FROM credit_transactions
            WHERE user_id = @uid
            ORDER BY created_at_utc DESC
            LIMIT @lim;
            """;
        cmd.Parameters.AddWithValue("@uid", userId);
        cmd.Parameters.AddWithValue("@lim", Math.Clamp(limit, 1, 200));
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
        {
            rows.Add(new CreditTransactionRow(
                r.GetString(0),
                r.GetDouble(1),
                r.GetDouble(2),
                r.GetString(3),
                r.IsDBNull(4) ? null : r.GetString(4),
                r.IsDBNull(5) ? null : r.GetString(5),
                r.GetDateTime(6)));
        }
        return rows;
    }

    /// <summary>
    /// Enforces a per-license browser slot cap (default 2 browsers) for Chrome Extension key entry.
    /// </summary>
    public async Task<(bool Allowed, string? Reason)> RegisterExtensionClientAsync(
        string licenseId,
        string userId,
        string clientInstanceId,
        int maxBrowsers = 2,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        // Already registered? Update last_seen_utc.
        await using (var existsCmd = conn.CreateCommand())
        {
            existsCmd.CommandText = "UPDATE extension_clients SET last_seen_utc = @now WHERE license_id = @lid AND client_instance_id = @cid;";
            existsCmd.Parameters.AddWithValue("@now", now);
            existsCmd.Parameters.AddWithValue("@lid", licenseId);
            existsCmd.Parameters.AddWithValue("@cid", clientInstanceId);
            if (await existsCmd.ExecuteNonQueryAsync(ct) > 0)
                return (true, null);
        }

        await using (var countCmd = conn.CreateCommand())
        {
            countCmd.CommandText = "SELECT COUNT(*) FROM extension_clients WHERE license_id = @lid;";
            countCmd.Parameters.AddWithValue("@lid", licenseId);
            var activeCount = Convert.ToInt32(await countCmd.ExecuteScalarAsync(ct));
            if (activeCount >= maxBrowsers)
                return (false, $"This license key is already active on {maxBrowsers} Chrome browsers. Contact support or revoke an old device.");
        }

        await using var ins = conn.CreateCommand();
        ins.CommandText = """
            INSERT INTO extension_clients (id, license_id, user_id, client_instance_id, first_seen_utc, last_seen_utc)
            VALUES (@id, @lid, @uid, @cid, @now, @now);
            """;
        ins.Parameters.AddWithValue("@id", $"ext_{Guid.NewGuid():N}"[..20]);
        ins.Parameters.AddWithValue("@lid", licenseId);
        ins.Parameters.AddWithValue("@uid", userId);
        ins.Parameters.AddWithValue("@cid", clientInstanceId);
        ins.Parameters.AddWithValue("@now", now);
        await ins.ExecuteNonQueryAsync(ct);
        return (true, null);
    }

    public async Task<string> CreateDesktopAuthCodeAsync(string userId, string codeChallenge, CancellationToken ct = default)
    {
        var code = UserAuthService.GenerateSecureToken(24);
        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO desktop_auth_codes (code, user_id, code_challenge, expires_at_utc, consumed, created_at_utc)
            VALUES (@code, @uid, @challenge, @exp, 0, @now);
            """;
        cmd.Parameters.AddWithValue("@code", code);
        cmd.Parameters.AddWithValue("@uid", userId);
        cmd.Parameters.AddWithValue("@challenge", codeChallenge.Trim());
        cmd.Parameters.AddWithValue("@exp", now.AddSeconds(90));
        cmd.Parameters.AddWithValue("@now", now);
        await cmd.ExecuteNonQueryAsync(ct);
        return code;
    }

    public async Task<string?> ConsumeDesktopAuthCodeAsync(string code, string codeVerifier, CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        string? userId = null;
        string? challenge = null;
        DateTime expiresAt = DateTime.MinValue;
        bool consumed = true;

        await using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = tx;
            cmd.CommandText = "SELECT user_id, code_challenge, expires_at_utc, consumed FROM desktop_auth_codes WHERE code = @code FOR UPDATE;";
            cmd.Parameters.AddWithValue("@code", code.Trim());
            await using var r = await cmd.ExecuteReaderAsync(ct);
            if (await r.ReadAsync(ct))
            {
                userId = r.GetString(0);
                challenge = r.GetString(1);
                expiresAt = r.GetDateTime(2);
                consumed = r.GetBoolean(3);
            }
        }

        if (userId is null || consumed || expiresAt < DateTime.UtcNow || !UserAuthService.VerifyPkceS256(codeVerifier, challenge!))
        {
            await tx.RollbackAsync(ct);
            return null;
        }

        await using (var upd = conn.CreateCommand())
        {
            upd.Transaction = tx;
            upd.CommandText = "UPDATE desktop_auth_codes SET consumed = 1 WHERE code = @code;";
            upd.Parameters.AddWithValue("@code", code.Trim());
            await upd.ExecuteNonQueryAsync(ct);
        }

        await tx.CommitAsync(ct);
        return userId;
    }

    public async Task<string> IssueRefreshTokenAsync(string userId, string clientType, CancellationToken ct = default)
    {
        var raw = UserAuthService.GenerateSecureToken(32);
        var hash = UserAuthService.HashToken(raw);
        var now = DateTime.UtcNow;

        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO refresh_tokens (token_hash, user_id, client_type, expires_at_utc, revoked, created_at_utc)
            VALUES (@hash, @uid, @ct, @exp, 0, @now);
            """;
        cmd.Parameters.AddWithValue("@hash", hash);
        cmd.Parameters.AddWithValue("@uid", userId);
        cmd.Parameters.AddWithValue("@ct", clientType);
        cmd.Parameters.AddWithValue("@exp", now.AddDays(30));
        cmd.Parameters.AddWithValue("@now", now);
        await cmd.ExecuteNonQueryAsync(ct);
        return raw;
    }

    public async Task<(string UserId, string ClientType, string NewRefreshToken)?> RotateRefreshTokenAsync(string rawToken, CancellationToken ct = default)
    {
        var oldHash = UserAuthService.HashToken(rawToken.Trim());
        var now = DateTime.UtcNow;

        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        string? userId = null;
        string? clientType = null;
        DateTime exp = DateTime.MinValue;
        bool revoked = true;

        await using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = tx;
            cmd.CommandText = "SELECT user_id, client_type, expires_at_utc, revoked FROM refresh_tokens WHERE token_hash = @hash FOR UPDATE;";
            cmd.Parameters.AddWithValue("@hash", oldHash);
            await using var r = await cmd.ExecuteReaderAsync(ct);
            if (await r.ReadAsync(ct))
            {
                userId = r.GetString(0);
                clientType = r.GetString(1);
                exp = r.GetDateTime(2);
                revoked = r.GetBoolean(3);
            }
        }

        if (userId is null || revoked || exp < now)
        {
            await tx.RollbackAsync(ct);
            return null;
        }

        await using (var rev = conn.CreateCommand())
        {
            rev.Transaction = tx;
            rev.CommandText = "UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = @hash;";
            rev.Parameters.AddWithValue("@hash", oldHash);
            await rev.ExecuteNonQueryAsync(ct);
        }

        var newRaw = UserAuthService.GenerateSecureToken(32);
        var newHash = UserAuthService.HashToken(newRaw);
        await using (var ins = conn.CreateCommand())
        {
            ins.Transaction = tx;
            ins.CommandText = """
                INSERT INTO refresh_tokens (token_hash, user_id, client_type, expires_at_utc, revoked, created_at_utc)
                VALUES (@hash, @uid, @ct, @exp, 0, @now);
                """;
            ins.Parameters.AddWithValue("@hash", newHash);
            ins.Parameters.AddWithValue("@uid", userId);
            ins.Parameters.AddWithValue("@ct", clientType ?? "web");
            ins.Parameters.AddWithValue("@exp", now.AddDays(30));
            ins.Parameters.AddWithValue("@now", now);
            await ins.ExecuteNonQueryAsync(ct);
        }

        await tx.CommitAsync(ct);
        return (userId, clientType ?? "web", newRaw);
    }

    // ---------------- CV FOUNDRY ----------------

    public async Task<CvRecordRow> SaveCvAsync(
        string userId,
        string? parentCvId,
        string title,
        string? targetJdText,
        string structuredJson,
        int? atsScore,
        string? missingSkillsJson,
        string templateId = "classic",
        CancellationToken ct = default)
    {
        var id = $"cv_{Guid.NewGuid():N}"[..20];
        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO cvs (id, user_id, parent_cv_id, title, target_jd_text, structured_json, ats_score, missing_skills_json, template_id, created_at_utc, updated_at_utc)
            VALUES (@id, @uid, @pid, @title, @jd, @json, @ats, @miss, @tpl, @now, @now);
            """;
        cmd.Parameters.AddWithValue("@id", id);
        cmd.Parameters.AddWithValue("@uid", userId);
        cmd.Parameters.AddWithValue("@pid", (object?)parentCvId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@title", title.Length > 190 ? title[..190] : title);
        cmd.Parameters.AddWithValue("@jd", (object?)targetJdText ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@json", structuredJson);
        cmd.Parameters.AddWithValue("@ats", (object?)atsScore ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@miss", (object?)missingSkillsJson ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@tpl", templateId);
        cmd.Parameters.AddWithValue("@now", now);
        await cmd.ExecuteNonQueryAsync(ct);

        return new CvRecordRow(id, userId, parentCvId, title, targetJdText, structuredJson, atsScore, missingSkillsJson, templateId, now, now);
    }

    public async Task<List<CvRecordRow>> ListCvsAsync(string userId, CancellationToken ct = default)
    {
        var list = new List<CvRecordRow>();
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, user_id, parent_cv_id, title, target_jd_text, structured_json, ats_score, missing_skills_json, template_id, created_at_utc, updated_at_utc
            FROM cvs WHERE user_id = @uid ORDER BY updated_at_utc DESC LIMIT 50;
            """;
        cmd.Parameters.AddWithValue("@uid", userId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            list.Add(ReadCvRow(r));
        return list;
    }

    public async Task<CvRecordRow?> GetCvAsync(string cvId, string userId, CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, user_id, parent_cv_id, title, target_jd_text, structured_json, ats_score, missing_skills_json, template_id, created_at_utc, updated_at_utc
            FROM cvs WHERE id = @id AND user_id = @uid LIMIT 1;
            """;
        cmd.Parameters.AddWithValue("@id", cvId);
        cmd.Parameters.AddWithValue("@uid", userId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        return await r.ReadAsync(ct) ? ReadCvRow(r) : null;
    }

    public async Task<bool> UpdateCvAsync(string cvId, string userId, string? title, string structuredJson, string? templateId, CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            UPDATE cvs
            SET title = COALESCE(@title, title),
                structured_json = @json,
                template_id = COALESCE(@tpl, template_id),
                updated_at_utc = @now
            WHERE id = @id AND user_id = @uid;
            """;
        cmd.Parameters.AddWithValue("@title", (object?)title ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@json", structuredJson);
        cmd.Parameters.AddWithValue("@tpl", (object?)templateId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@now", DateTime.UtcNow);
        cmd.Parameters.AddWithValue("@id", cvId);
        cmd.Parameters.AddWithValue("@uid", userId);
        return await cmd.ExecuteNonQueryAsync(ct) > 0;
    }

    private static CvRecordRow ReadCvRow(MySqlDataReader r) => new(
        r.GetString(0),
        r.GetString(1),
        r.IsDBNull(2) ? null : r.GetString(2),
        r.GetString(3),
        r.IsDBNull(4) ? null : r.GetString(4),
        r.GetString(5),
        r.IsDBNull(6) ? null : r.GetInt32(6),
        r.IsDBNull(7) ? null : r.GetString(7),
        r.GetString(8),
        r.GetDateTime(9),
        r.GetDateTime(10));

    // ---------------- AI SIMULATIONS & USAGE SESSIONS ----------------

    public async Task<(string UsageSessionId, SimulationRecordRow Simulation)> CreateSimulationAsync(
        string userId,
        string? cvId,
        string? targetJdText,
        string mode,
        string difficulty,
        CancellationToken ct = default)
    {
        var usageId = $"usg_{Guid.NewGuid():N}"[..20];
        var simId = $"sim_{Guid.NewGuid():N}"[..20];
        var now = DateTime.UtcNow;

        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await using (var uCmd = conn.CreateCommand())
        {
            uCmd.Transaction = tx;
            uCmd.CommandText = """
                INSERT INTO usage_sessions (id, user_id, feature, client_type, status, seconds_billed, credits_billed, started_at_utc, last_heartbeat_utc)
                VALUES (@id, @uid, 'simulation', 'web', 'active', 0, 0, @now, @now);
                """;
            uCmd.Parameters.AddWithValue("@id", usageId);
            uCmd.Parameters.AddWithValue("@uid", userId);
            uCmd.Parameters.AddWithValue("@now", now);
            await uCmd.ExecuteNonQueryAsync(ct);
        }

        await using (var sCmd = conn.CreateCommand())
        {
            sCmd.Transaction = tx;
            sCmd.CommandText = """
                INSERT INTO simulations (id, user_id, usage_session_id, cv_id, target_jd_text, mode, difficulty, transcript_json, status, created_at_utc)
                VALUES (@id, @uid, @usg, @cvId, @jd, @mode, @diff, '[]', 'in_progress', @now);
                """;
            sCmd.Parameters.AddWithValue("@id", simId);
            sCmd.Parameters.AddWithValue("@uid", userId);
            sCmd.Parameters.AddWithValue("@usg", usageId);
            sCmd.Parameters.AddWithValue("@cvId", (object?)cvId ?? DBNull.Value);
            sCmd.Parameters.AddWithValue("@jd", (object?)targetJdText ?? DBNull.Value);
            sCmd.Parameters.AddWithValue("@mode", mode);
            sCmd.Parameters.AddWithValue("@diff", difficulty);
            sCmd.Parameters.AddWithValue("@now", now);
            await sCmd.ExecuteNonQueryAsync(ct);
        }

        await tx.CommitAsync(ct);
        return (usageId, new SimulationRecordRow(simId, userId, usageId, cvId, targetJdText, mode, difficulty, "[]", null, null, 0, "in_progress", now, null));
    }

    public async Task RecordUsageHeartbeatAsync(string usageSessionId, int addSeconds, double addCredits, CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            UPDATE usage_sessions
            SET seconds_billed = seconds_billed + @sec,
                credits_billed = credits_billed + @cr,
                last_heartbeat_utc = @now
            WHERE id = @id;
            """;
        cmd.Parameters.AddWithValue("@sec", addSeconds);
        cmd.Parameters.AddWithValue("@cr", addCredits);
        cmd.Parameters.AddWithValue("@now", DateTime.UtcNow);
        cmd.Parameters.AddWithValue("@id", usageSessionId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task CompleteSimulationAsync(
        string simId,
        string userId,
        string transcriptJson,
        string? reportJson,
        int? overallScore,
        int durationSec,
        string status = "completed",
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = """
                UPDATE simulations
                SET transcript_json = @tr,
                    report_json = COALESCE(@rep, report_json),
                    overall_score = COALESCE(@score, overall_score),
                    duration_sec = @dur,
                    status = @st,
                    completed_at_utc = @now
                WHERE id = @id AND user_id = @uid;
                """;
            cmd.Parameters.AddWithValue("@tr", transcriptJson);
            cmd.Parameters.AddWithValue("@rep", (object?)reportJson ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@score", (object?)overallScore ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@dur", durationSec);
            cmd.Parameters.AddWithValue("@st", status);
            cmd.Parameters.AddWithValue("@now", now);
            cmd.Parameters.AddWithValue("@id", simId);
            cmd.Parameters.AddWithValue("@uid", userId);
            await cmd.ExecuteNonQueryAsync(ct);
        }

        await using var endUsg = conn.CreateCommand();
        endUsg.CommandText = """
            UPDATE usage_sessions u
            JOIN simulations s ON s.usage_session_id = u.id
            SET u.status = 'ended', u.ended_at_utc = @now
            WHERE s.id = @id AND s.user_id = @uid;
            """;
        endUsg.Parameters.AddWithValue("@now", now);
        endUsg.Parameters.AddWithValue("@id", simId);
        endUsg.Parameters.AddWithValue("@uid", userId);
        await endUsg.ExecuteNonQueryAsync(ct);
    }

    public async Task<SimulationRecordRow?> GetSimulationAsync(string simId, string userId, CancellationToken ct = default)
    {
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, user_id, usage_session_id, cv_id, target_jd_text, mode, difficulty, transcript_json, report_json, overall_score, duration_sec, status, created_at_utc, completed_at_utc
            FROM simulations WHERE id = @id AND user_id = @uid LIMIT 1;
            """;
        cmd.Parameters.AddWithValue("@id", simId);
        cmd.Parameters.AddWithValue("@uid", userId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        return await r.ReadAsync(ct) ? ReadSimRow(r) : null;
    }

    public async Task<List<SimulationRecordRow>> ListSimulationsAsync(string userId, CancellationToken ct = default)
    {
        var list = new List<SimulationRecordRow>();
        await using var conn = new MySqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, user_id, usage_session_id, cv_id, target_jd_text, mode, difficulty, transcript_json, report_json, overall_score, duration_sec, status, created_at_utc, completed_at_utc
            FROM simulations WHERE user_id = @uid ORDER BY created_at_utc DESC LIMIT 30;
            """;
        cmd.Parameters.AddWithValue("@uid", userId);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        while (await r.ReadAsync(ct))
            list.Add(ReadSimRow(r));
        return list;
    }

    private static SimulationRecordRow ReadSimRow(MySqlDataReader r) => new(
        r.GetString(0),
        r.GetString(1),
        r.IsDBNull(2) ? null : r.GetString(2),
        r.IsDBNull(3) ? null : r.GetString(3),
        r.IsDBNull(4) ? null : r.GetString(4),
        r.GetString(5),
        r.GetString(6),
        r.GetString(7),
        r.IsDBNull(8) ? null : r.GetString(8),
        r.IsDBNull(9) ? null : r.GetInt32(9),
        r.GetInt32(10),
        r.GetString(11),
        r.GetDateTime(12),
        r.IsDBNull(13) ? null : r.GetDateTime(13));
}
