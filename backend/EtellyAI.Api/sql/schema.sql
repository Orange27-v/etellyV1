CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    google_sub VARCHAR(191) NULL UNIQUE,
    email VARCHAR(191) NOT NULL UNIQUE,
    full_name VARCHAR(191) NOT NULL,
    password_hash VARCHAR(255) NULL,
    avatar_url VARCHAR(500) NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'user',
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    trial_claimed TINYINT(1) NOT NULL DEFAULT 0,
    created_at_utc DATETIME(3) NOT NULL,
    updated_at_utc DATETIME(3) NOT NULL,
    INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS licenses (
    license_id VARCHAR(64) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    plan_tier VARCHAR(32) NOT NULL,
    credits_allocated DOUBLE NOT NULL,
    machine_id VARCHAR(64) NULL,
    valid_from_utc DATETIME(3) NOT NULL,
    expires_at_utc DATETIME(3) NOT NULL,
    signed_key TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    notes VARCHAR(500) NULL,
    created_at_utc DATETIME(3) NOT NULL,
    INDEX idx_licenses_user (user_id),
    INDEX idx_licenses_status (status),
    CONSTRAINT fk_licenses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS license_activations (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    license_id VARCHAR(64) NOT NULL,
    machine_id VARCHAR(64) NOT NULL,
    app_version VARCHAR(32) NOT NULL DEFAULT '1.0',
    credits_remaining DOUBLE NOT NULL DEFAULT 0,
    first_seen_utc DATETIME(3) NOT NULL,
    last_seen_utc DATETIME(3) NOT NULL,
    UNIQUE KEY uq_license_machine (license_id, machine_id),
    CONSTRAINT fk_activations_license FOREIGN KEY (license_id) REFERENCES licenses(license_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor VARCHAR(128) NOT NULL,
    action VARCHAR(64) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    details VARCHAR(1000) NULL,
    created_at_utc DATETIME(3) NOT NULL,
    INDEX idx_audit_created (created_at_utc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Unified Shared Credit Wallet (Single Source of Truth across Web, Windows, Chrome Extension)
CREATE TABLE IF NOT EXISTS credit_wallets (
    user_id VARCHAR(64) NOT NULL PRIMARY KEY,
    balance DOUBLE NOT NULL DEFAULT 0,
    reserved DOUBLE NOT NULL DEFAULT 0,
    lifetime_spent DOUBLE NOT NULL DEFAULT 0,
    updated_at_utc DATETIME(3) NOT NULL,
    CONSTRAINT fk_wallets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Immutable Append-Only Credit Audit Ledger
CREATE TABLE IF NOT EXISTS credit_transactions (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    amount DOUBLE NOT NULL,
    balance_after DOUBLE NOT NULL,
    feature VARCHAR(64) NOT NULL,
    reference_id VARCHAR(128) NULL,
    idempotency_key VARCHAR(191) NULL UNIQUE,
    metadata_json JSON NULL,
    created_at_utc DATETIME(3) NOT NULL,
    INDEX idx_tx_user_created (user_id, created_at_utc),
    CONSTRAINT fk_tx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Hardware Fingerprint Tracking (Anti-Trial-Farming)
CREATE TABLE IF NOT EXISTS device_fingerprints (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    hwid_hash VARCHAR(128) NOT NULL,
    device_name VARCHAR(191) NULL,
    first_seen_utc DATETIME(3) NOT NULL,
    last_seen_utc DATETIME(3) NOT NULL,
    UNIQUE KEY uq_user_hwid (user_id, hwid_hash),
    INDEX idx_device_hwid (hwid_hash),
    CONSTRAINT fk_device_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Extension Browser Slots (Limits key sharing across browsers without Windows HWID)
CREATE TABLE IF NOT EXISTS extension_clients (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    license_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    client_instance_id VARCHAR(128) NOT NULL,
    first_seen_utc DATETIME(3) NOT NULL,
    last_seen_utc DATETIME(3) NOT NULL,
    UNIQUE KEY uq_ext_license_client (license_id, client_instance_id),
    INDEX idx_ext_user (user_id),
    CONSTRAINT fk_ext_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Short-lived Single-Use PKCE Auth Codes for Windows Desktop & Extension Handoff
CREATE TABLE IF NOT EXISTS desktop_auth_codes (
    code VARCHAR(128) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    code_challenge VARCHAR(191) NOT NULL,
    expires_at_utc DATETIME(3) NOT NULL,
    consumed TINYINT(1) NOT NULL DEFAULT 0,
    created_at_utc DATETIME(3) NOT NULL,
    CONSTRAINT fk_authcode_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rotating Refresh Tokens (Desktop DPAPI & Chrome Extension storage)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash VARCHAR(128) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    client_type VARCHAR(32) NOT NULL,
    expires_at_utc DATETIME(3) NOT NULL,
    revoked TINYINT(1) NOT NULL DEFAULT 0,
    created_at_utc DATETIME(3) NOT NULL,
    INDEX idx_refresh_user (user_id),
    CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Active Usage Sessions (Heartbeat Billing for Simulations & Live STT)
CREATE TABLE IF NOT EXISTS usage_sessions (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    feature VARCHAR(64) NOT NULL,
    client_type VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    seconds_billed INT NOT NULL DEFAULT 0,
    credits_billed DOUBLE NOT NULL DEFAULT 0,
    started_at_utc DATETIME(3) NOT NULL,
    last_heartbeat_utc DATETIME(3) NOT NULL,
    ended_at_utc DATETIME(3) NULL,
    INDEX idx_usage_user (user_id, status),
    CONSTRAINT fk_usage_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CV Foundry: Master & JD-Tailored Resumes
CREATE TABLE IF NOT EXISTS cvs (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    parent_cv_id VARCHAR(64) NULL,
    title VARCHAR(191) NOT NULL,
    target_jd_text MEDIUMTEXT NULL,
    structured_json LONGTEXT NOT NULL,
    ats_score INT NULL,
    missing_skills_json TEXT NULL,
    template_id VARCHAR(32) NOT NULL DEFAULT 'classic',
    created_at_utc DATETIME(3) NOT NULL,
    updated_at_utc DATETIME(3) NOT NULL,
    INDEX idx_cvs_user (user_id, updated_at_utc),
    CONSTRAINT fk_cvs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI Interview Simulations & Post-Interview Scorecards
CREATE TABLE IF NOT EXISTS simulations (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    usage_session_id VARCHAR(64) NULL,
    cv_id VARCHAR(64) NULL,
    target_jd_text MEDIUMTEXT NULL,
    mode VARCHAR(32) NOT NULL,
    difficulty VARCHAR(32) NOT NULL,
    transcript_json LONGTEXT NOT NULL,
    report_json LONGTEXT NULL,
    overall_score INT NULL,
    duration_sec INT NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'in_progress',
    created_at_utc DATETIME(3) NOT NULL,
    completed_at_utc DATETIME(3) NULL,
    INDEX idx_sim_user (user_id, created_at_utc),
    CONSTRAINT fk_sim_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Paystack Credit Plan Payments
CREATE TABLE IF NOT EXISTS paystack_payments (
    reference VARCHAR(128) NOT NULL PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    plan_tier VARCHAR(32) NOT NULL,
    amount_ngn INT NOT NULL,
    credits_granted DOUBLE NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    license_id VARCHAR(64) NULL,
    created_at_utc DATETIME(3) NOT NULL,
    verified_at_utc DATETIME(3) NULL,
    INDEX idx_paystack_user (user_id, created_at_utc),
    CONSTRAINT fk_paystack_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
