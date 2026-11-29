-- D1 (SQLite) application index. Portable subset: text ULID keys, ISO UTC timestamps,
-- integer minor-unit money, JSON as TEXT.
CREATE TABLE sources (
  id TEXT PRIMARY KEY, country TEXT NOT NULL, name TEXT NOT NULL, wave INTEGER NOT NULL,
  status TEXT NOT NULL, cursor TEXT, last_success_at TEXT, quality_score REAL
);
CREATE TABLE sync_runs (
  id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES sources(id),
  started_at TEXT NOT NULL, finished_at TEXT, status TEXT NOT NULL,
  fetched INTEGER NOT NULL DEFAULT 0, upserted INTEGER NOT NULL DEFAULT 0, quarantined INTEGER NOT NULL DEFAULT 0, error TEXT
);
CREATE TABLE clusters (id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
CREATE TABLE notices (
  id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES sources(id), source_record_id TEXT NOT NULL,
  cluster_id TEXT REFERENCES clusters(id), notice_type TEXT, country TEXT, buyer_name TEXT, title TEXT,
  cpv TEXT NOT NULL DEFAULT '[]', estimated_value_minor INTEGER, currency TEXT,
  published_at TEXT, deadline_at TEXT, source_url TEXT, content_hash TEXT NOT NULL, raw_key TEXT,
  UNIQUE (source_id, source_record_id)
);
CREATE INDEX notices_deadline ON notices(deadline_at);
CREATE INDEX notices_cluster ON notices(cluster_id);
CREATE TABLE notice_texts (
  notice_id TEXT NOT NULL REFERENCES notices(id), lang TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('published','machine')),
  title TEXT, description TEXT, source_hash TEXT, PRIMARY KEY (notice_id, lang, kind)
);
CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, provider TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at TEXT NOT NULL);
CREATE TABLE user_preferences (user_id TEXT PRIMARY KEY REFERENCES users(id), theme TEXT NOT NULL DEFAULT 'light', language TEXT NOT NULL DEFAULT 'en');
