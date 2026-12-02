-- Season 2 (server-verified). Only adds tables: the Legacy and Season 1 tables are left exactly as they are.
-- Apply with:  wrangler d1 execute coinstacker --remote --file=schema-season2.sql
CREATE TABLE IF NOT EXISTS accounts(
  id TEXT PRIMARY KEY,                 -- random, ours
  provider TEXT NOT NULL,              -- 'github' or 'google'
  subject TEXT NOT NULL,               -- the provider's numeric/opaque user id (no email, no profile)
  created INTEGER NOT NULL,
  UNIQUE(provider, subject)
);
CREATE TABLE IF NOT EXISTS auth_tokens(hash TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires INTEGER NOT NULL);   -- SHA-256 of the sign-in token, never the token
CREATE TABLE IF NOT EXISTS oauth_states(state TEXT PRIMARY KEY, provider TEXT NOT NULL, return_to TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS s2_players(
  account_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  session_id TEXT NOT NULL,            -- the one open session; replaced when a new one starts
  seq INTEGER NOT NULL,                -- next checkpoint number expected
  base_tick INTEGER NOT NULL,          -- game tick when the session started
  started INTEGER NOT NULL,            -- server time the session started (ms)
  last_seen INTEGER NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL,                 -- the server's own game state after its replay
  snapshot TEXT NOT NULL,              -- what visitors see
  rating INTEGER NOT NULL,
  best REAL NOT NULL,
  coins REAL NOT NULL,
  flags INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS s2_rating ON s2_players(rating DESC, account_id);
CREATE INDEX IF NOT EXISTS s2_best ON s2_players(best DESC, account_id);
CREATE INDEX IF NOT EXISTS s2_coins ON s2_players(coins DESC, account_id);
CREATE TABLE IF NOT EXISTS s2_sessions(session_id TEXT PRIMARY KEY, account_id TEXT NOT NULL, started INTEGER NOT NULL, ip_hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS s2_flags(id INTEGER PRIMARY KEY AUTOINCREMENT, account_id TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS s2_flags_account ON s2_flags(account_id, at);
CREATE TABLE IF NOT EXISTS s2_rate(key TEXT NOT NULL, bucket INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(key, bucket));
CREATE TABLE IF NOT EXISTS s1_links(s1_key TEXT PRIMARY KEY, account_id TEXT NOT NULL);
