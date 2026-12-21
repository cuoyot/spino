-- One thread per permanent entry ID, shared across translations.
CREATE TABLE journal_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry TEXT NOT NULL,
  language TEXT NOT NULL CHECK(language IN ('en','es','ca','de','hu')),
  alias TEXT NOT NULL DEFAULT '' CHECK(length(alias) <= 40),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 1500),
  submitted_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','hidden')),
  reply TEXT CHECK(length(reply) BETWEEN 1 AND 1500),
  revision INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX journal_thread ON journal_comments(entry,status,id DESC);
CREATE INDEX journal_queue ON journal_comments(status,id DESC);
