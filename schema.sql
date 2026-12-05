-- Venu: tiny daily usage counter per user (no content is ever stored).
-- Run once in Cloudflare D1 console (see SETUP.md).
CREATE TABLE IF NOT EXISTS usage (
  email  TEXT NOT NULL,
  day    TEXT NOT NULL,          -- UTC date YYYY-MM-DD (same reset as Groq)
  tokens INTEGER NOT NULL DEFAULT 0,
  audio  INTEGER NOT NULL DEFAULT 0, -- seconds of speech transcribed
  req    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (email, day)
);
