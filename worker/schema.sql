CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  coins REAL NOT NULL,
  seconds INTEGER NOT NULL,
  best REAL NOT NULL,
  rating INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS players_rating ON players (rating DESC);
CREATE INDEX IF NOT EXISTS players_best ON players (best DESC);
CREATE INDEX IF NOT EXISTS players_coins ON players (coins DESC);


CREATE TABLE IF NOT EXISTS stack_snapshots (
  player_id TEXT PRIMARY KEY REFERENCES players(id),
  snapshot TEXT NOT NULL
);
