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

-- Fresh ranked season. Historical client-reported records stay in their original tables.
CREATE TABLE IF NOT EXISTS ranked_players(id TEXT PRIMARY KEY, state TEXT NOT NULL, revision INTEGER NOT NULL, coins REAL NOT NULL, best REAL NOT NULL, rating INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS verified_rating ON ranked_players(rating DESC,id);
CREATE INDEX IF NOT EXISTS verified_best ON ranked_players(best DESC,id);
CREATE INDEX IF NOT EXISTS verified_coins ON ranked_players(coins DESC,id);
-- Fair play: addresses suspended from the ranking, stored only as salted hashes
CREATE TABLE IF NOT EXISTS bans(place TEXT PRIMARY KEY,until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rank_admission(ip TEXT NOT NULL,bucket INTEGER NOT NULL,n INTEGER NOT NULL,PRIMARY KEY(ip,bucket));

-- Player feedback from the What's new window (the address is kept only as a salted hash, to limit how often one place can write)
CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,name TEXT NOT NULL,version TEXT NOT NULL,text TEXT NOT NULL,place TEXT NOT NULL);

-- Invites: one row per friend who got above the roof (invitee can only ever count once)
CREATE TABLE IF NOT EXISTS referrals(invitee TEXT PRIMARY KEY,inviter TEXT NOT NULL,at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS referrals_inviter ON referrals(inviter);

-- Saved games for carrying on in another browser (id is the hash of the account key)
CREATE TABLE IF NOT EXISTS saves(id TEXT PRIMARY KEY,doc TEXT NOT NULL,device TEXT NOT NULL,version INTEGER NOT NULL,at INTEGER NOT NULL);
