// Season 2 storage on Cloudflare D1. Every query is parameterised; column names are never taken from a request.
import {randomHex} from './season2.mjs';
const BOARD_COLUMNS = new Set(['rating', 'best', 'coins']);
const PLAYER_FIELDS = ['session_id', 'seq', 'base_tick', 'started', 'last_seen', 'closed', 'name', 'country', 'state', 'snapshot', 'rating', 'best', 'coins', 'flags'];
const CHECKPOINT_FIELDS = ['name', 'seq', 'last_seen', 'closed', 'state', 'snapshot', 'rating', 'best', 'coins', 'flags'];

export function d1Store(db) {
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first();
  const run = (sql, ...args) => db.prepare(sql).bind(...args).run();
  return {
    async rateHit(key, bucket, limit) {
      // the counter only goes up while under the limit, so "changes === 1" means this request is allowed
      const r = await run('INSERT INTO s2_rate(key,bucket,n) VALUES(?,?,1) ON CONFLICT(key,bucket) DO UPDATE SET n=n+1 WHERE n<?', key, bucket, limit);
      if (Math.random() < .01) await run('DELETE FROM s2_rate WHERE bucket<?', bucket - 7200e3);   // housekeeping now and then: windows over two hours old
      return r.meta.changes === 1;
    },
    async tokenGet(hash) {
      const r = await one('SELECT account_id,expires FROM auth_tokens WHERE hash=?', hash);
      return r && {accountId: r.account_id, expires: r.expires};
    },
    tokenPut: (hash, accountId, expires) => run('INSERT INTO auth_tokens(hash,account_id,expires) VALUES(?,?,?)', hash, accountId, expires),
    tokenDelete: hash => run('DELETE FROM auth_tokens WHERE hash=?', hash),
    async oauthPut(state, provider, returnTo, expires) {
      await db.batch([db.prepare('DELETE FROM oauth_states WHERE expires<?').bind(Date.now()),
        db.prepare('INSERT INTO oauth_states(state,provider,return_to,expires) VALUES(?,?,?,?)').bind(state, provider, returnTo, expires)]);
    },
    async oauthTake(state) {
      if (!/^[a-f0-9]{48}$/.test(state)) return null;
      const r = await one('DELETE FROM oauth_states WHERE state=? RETURNING provider,return_to,expires', state);   // read and remove in one step: single use
      return r && {provider: r.provider, returnTo: r.return_to, expires: r.expires};
    },
    async accountUpsert(provider, subject, now) {
      await run('INSERT OR IGNORE INTO accounts(id,provider,subject,created) VALUES(?,?,?,?)', randomHex(16), provider, subject, now);
      return (await one('SELECT id FROM accounts WHERE provider=? AND subject=?', provider, subject)).id;
    },
    playerGet: accountId => one('SELECT * FROM s2_players WHERE account_id=?', accountId),
    playerStartSession(accountId, f) {
      const values = PLAYER_FIELDS.map(k => f[k]);
      return run(`INSERT INTO s2_players(account_id,${PLAYER_FIELDS.join(',')}) VALUES(?${',?'.repeat(PLAYER_FIELDS.length)})
        ON CONFLICT(account_id) DO UPDATE SET ${PLAYER_FIELDS.map(k => k + '=excluded.' + k).join(',')}`, accountId, ...values);
    },
    playerClose: (accountId, session) => run('UPDATE s2_players SET closed=1 WHERE account_id=? AND session_id=?', accountId, session),
    async playerCheckpoint(accountId, session, seq, f) {
      // atomic: only succeeds for the open session at exactly this sequence number, so a replayed or doubled checkpoint changes nothing
      const r = await run(`UPDATE s2_players SET ${CHECKPOINT_FIELDS.map(k => k + '=?').join(',')} WHERE account_id=? AND session_id=? AND seq=? AND closed=0`,
        ...CHECKPOINT_FIELDS.map(k => f[k]), accountId, session, seq);
      return r.meta.changes === 1;
    },
    flag: (accountId, kind, detail, now) => run('INSERT INTO s2_flags(account_id,kind,detail,at) VALUES(?,?,?,?)', accountId, kind, String(detail).slice(0, 200), now),
    sessionLog: async (session, accountId, now, ip) =>
      run('INSERT INTO s2_sessions(session_id,account_id,started,ip_hash) VALUES(?,?,?,?)', session, accountId, now,
        Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cs:' + ip))), b => b.toString(16).padStart(2, '0')).join('').slice(0, 16)),
    // Every player in one list, read straight from the three tables (nothing is copied or changed). Where an older
    // entry has been linked to a signed-in account, only the higher of the two is listed.
    async board(col, {accountId = null, deviceKey = null} = {}) {
      if (!BOARD_COLUMNS.has(col)) throw new Error('bad column');
      const all = `WITH everyone AS (
        SELECT 'l:'||id AS key, 'l' AS source, name, country, rating, best, coins, 0 AS last_seen, 1 AS closed,
               (SELECT snapshot FROM stack_snapshots WHERE player_id=players.id) AS doc FROM players
        UNION ALL
        SELECT '1:'||r.id, '1', json_extract(r.state,'$.name'), json_extract(r.state,'$.country'), r.rating, r.best, r.coins, 0, 1, r.state
          FROM ranked_players r WHERE NOT EXISTS (SELECT 1 FROM s1_links k JOIN s2_players p ON p.account_id=k.account_id
            WHERE k.s1_key=r.id AND p.rating>0 AND p.${col}>=r.${col})
        UNION ALL
        SELECT '2:'||p.account_id, '2', p.name, p.country, p.rating, p.best, p.coins, p.last_seen, p.closed, p.snapshot
          FROM s2_players p WHERE p.rating>0 AND NOT EXISTS (SELECT 1 FROM s1_links k JOIN ranked_players r ON r.id=k.s1_key
            WHERE k.account_id=p.account_id AND r.${col}>p.${col}))`;
      const keys = [];
      if (accountId) {
        keys.push('2:' + accountId);
        for (const l of (await db.prepare('SELECT s1_key FROM s1_links WHERE account_id=?').bind(accountId).all()).results) keys.push('1:' + l.s1_key);
      }
      if (deviceKey) keys.push('1:' + deviceKey);
      const top = (await db.prepare(`${all} SELECT * FROM everyone ORDER BY ${col} DESC,key LIMIT 100`).all()).results;
      const total = (await db.prepare(`${all} SELECT COUNT(*) n FROM everyone`).first()).n;
      let you = null;
      if (keys.length && !top.some(r => keys.includes(r.key))) {
        const row = await one(`${all} SELECT * FROM everyone WHERE key IN (${keys.map(() => '?').join(',')}) ORDER BY ${col} DESC LIMIT 1`, ...keys);
        if (row) {
          const ahead = await one(`${all} SELECT COUNT(*) n FROM everyone WHERE ${col}>? OR (${col}=? AND key<?)`, row[col], row[col], row.key);
          you = {row, rank: ahead.n + 1};
        }
      }
      return {top, total, you, mine: keys};
    },
    async linkS1(accountId, key) {
      if (!await one('SELECT 1 x FROM ranked_players WHERE id=?', key)) return false;
      await run('INSERT OR IGNORE INTO s1_links(s1_key,account_id) VALUES(?,?)', key, accountId);
      return !!await one('SELECT 1 x FROM s1_links WHERE s1_key=? AND account_id=?', key, accountId);
    }
  };
}
