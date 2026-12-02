// The same storage interface as store-d1.mjs, kept in memory, for the tests.
import {randomHex} from '../season2.mjs';
export function memoryStore() {
  const rate = new Map(), tokens = new Map(), states = new Map(), accounts = new Map(), players = new Map(), s1 = new Set(), links = new Map();
  const flags = [], sessions = [];
  return {
    flags, sessions, players, s1,
    async rateHit(key, bucket, limit) { const k = key + '@' + bucket, n = rate.get(k) || 0; if (n >= limit) return false; rate.set(k, n + 1); return true; },
    async tokenGet(hash) { return tokens.get(hash) || null; },
    async tokenPut(hash, accountId, expires) { tokens.set(hash, {accountId, expires}); },
    async tokenDelete(hash) { tokens.delete(hash); },
    async oauthPut(state, provider, returnTo, expires) { states.set(state, {provider, returnTo, expires}); },
    async oauthTake(state) { const s = states.get(state) || null; states.delete(state); return s; },
    async accountUpsert(provider, subject) { const k = provider + ':' + subject; if (!accounts.has(k)) accounts.set(k, randomHex(16)); return accounts.get(k); },
    async playerGet(accountId) { const p = players.get(accountId); return p ? {...p} : null; },
    async playerStartSession(accountId, f) { players.set(accountId, {account_id: accountId, ...f}); },
    async playerClose(accountId, session) { const p = players.get(accountId); if (p && p.session_id === session) p.closed = 1; },
    async playerCheckpoint(accountId, session, seq, f) {
      const p = players.get(accountId);
      if (!p || p.session_id !== session || p.seq !== seq || p.closed) return false;
      Object.assign(p, f); return true;
    },
    async flag(accountId, kind, detail, at) { flags.push({accountId, kind, detail, at}); },
    async sessionLog(session, accountId, started) { sessions.push({session, accountId, started}); },
    async board(col, {accountId = null} = {}) {
      const all = [...players.values()].filter(p => p.rating > 0).map(p => ({...p, key: '2:' + p.account_id, source: '2', doc: p.snapshot}))
        .sort((a, b) => b[col] - a[col] || (a.key < b.key ? -1 : 1));
      const top = all.slice(0, 100), i = all.findIndex(p => p.account_id === accountId);
      return {top, total: all.length, you: i >= 100 ? {row: all[i], rank: i + 1} : null, mine: accountId ? ['2:' + accountId] : []};
    },
    async linkS1(accountId, key) { if (!s1.has(key)) return false; if (!links.has(key)) links.set(key, accountId); return links.get(key) === accountId; }
  };
}
