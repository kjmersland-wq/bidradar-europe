CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  company_name TEXT,
  cpv TEXT NOT NULL DEFAULT '[]',        -- JSON array of CPV codes
  countries TEXT NOT NULL DEFAULT '[]',  -- JSON array of ISO 3166 alpha-2
  keywords TEXT NOT NULL DEFAULT '[]',   -- JSON array
  min_value_minor INTEGER, max_value_minor INTEGER,
  updated_at TEXT NOT NULL
);
