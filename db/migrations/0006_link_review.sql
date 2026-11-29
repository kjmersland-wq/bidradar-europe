ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE link_decisions ADD COLUMN resolution TEXT CHECK (resolution IN ('approved','rejected'));
ALTER TABLE link_decisions ADD COLUMN resolved_by TEXT REFERENCES users(id);
ALTER TABLE link_decisions ADD COLUMN resolved_at TEXT;
-- Grant the first admin manually:  UPDATE users SET is_admin = 1 WHERE email = 'you@example.com';
