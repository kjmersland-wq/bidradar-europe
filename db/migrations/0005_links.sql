CREATE TABLE link_decisions (
  a TEXT NOT NULL REFERENCES notices(id), b TEXT NOT NULL REFERENCES notices(id),
  score REAL NOT NULL, band TEXT NOT NULL CHECK (band IN ('link','review')), evidence TEXT NOT NULL,
  ruleset_version TEXT NOT NULL, created_at TEXT NOT NULL, reverted_at TEXT,
  PRIMARY KEY (a, b)
);
