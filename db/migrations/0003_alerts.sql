CREATE TABLE alerts (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), notice_id TEXT NOT NULL REFERENCES notices(id),
  kind TEXT NOT NULL CHECK (kind IN ('deadline_soon')), score INTEGER NOT NULL, reasons TEXT NOT NULL DEFAULT '[]',
  ruleset_version TEXT NOT NULL, created_at TEXT NOT NULL, read_at TEXT,
  UNIQUE (user_id, notice_id, kind)
);
CREATE INDEX alerts_user ON alerts(user_id, read_at, created_at);
