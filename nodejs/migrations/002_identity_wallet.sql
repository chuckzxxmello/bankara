CREATE TABLE local_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_owner INTEGER NOT NULL CHECK(is_owner IN (0,1)),
  email_verified INTEGER NOT NULL DEFAULT 0,
  mfa_secret TEXT,
  mfa_enabled INTEGER NOT NULL DEFAULT 0,
  last_totp_step INTEGER NOT NULL DEFAULT -1,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  lock_until INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX one_financial_owner ON local_users(is_owner) WHERE is_owner=1;
CREATE TABLE local_tokens (
  digest TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES local_users(id),
  purpose TEXT NOT NULL CHECK(purpose IN ('session','mfa','verify','reset','change')),
  expires_at INTEGER NOT NULL,
  pending_hash TEXT
);
CREATE INDEX local_tokens_user_idx ON local_tokens(user_id,purpose);
CREATE TABLE demo_wallet_entries (
  id TEXT PRIMARY KEY,
  sender_id TEXT REFERENCES local_users(id),
  receiver_id TEXT NOT NULL REFERENCES local_users(id),
  amount_minor INTEGER NOT NULL CHECK(typeof(amount_minor)='integer' AND amount_minor BETWEEN 1 AND 1000000000000),
  created_at TEXT NOT NULL,
  CHECK(sender_id IS NULL OR sender_id<>receiver_id)
);
CREATE INDEX demo_sender ON demo_wallet_entries(sender_id);
CREATE INDEX demo_receiver ON demo_wallet_entries(receiver_id);
