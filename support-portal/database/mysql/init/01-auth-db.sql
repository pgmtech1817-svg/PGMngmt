CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200),
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(30) UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'OCCUPANT',
  account_status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS otp_verifications (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  identifier VARCHAR(255) NOT NULL,
  otp_hash VARCHAR(64) NOT NULL,
  intent VARCHAR(40) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  attempts INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_lookup (identifier, intent, consumed, created_at)
);

SET @idx_users_email_exists = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND index_name = 'idx_users_email'
);
SET @create_idx_users_email = IF(
  @idx_users_email_exists = 0,
  'CREATE INDEX idx_users_email ON users(email)',
  'SELECT 1'
);
PREPARE stmt_users_email FROM @create_idx_users_email;
EXECUTE stmt_users_email;
DEALLOCATE PREPARE stmt_users_email;
