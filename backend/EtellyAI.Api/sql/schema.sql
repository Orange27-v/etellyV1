CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    email VARCHAR(191) NOT NULL UNIQUE,
    full_name VARCHAR(191) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'user',
    status VARCHAR(32) NOT NULL DEFAULT 'active',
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
