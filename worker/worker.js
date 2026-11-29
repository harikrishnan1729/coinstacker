// Coin Stacker global ranking on Cloudflare Workers + D1. Free tier is plenty. Same API as server/server.js.
// Cloudflare tells us each player's country (request.cf.country), so no one can pick a false flag.
const ratingOf = (coins, seconds, best) => Math.round(
  100 * Math.log10(1 + coins) + 80 * Math.log10(1 + coins / (seconds / 60 + 10)) + 25 * Math.log10(1 + best));   // keep equal to js/state.js
const MAX_RATE = 1e9, MAX_STACK_PER_COIN = 1;
const COLUMN = {rating: 'rating', stack: 'best', coins: 'coins'};

export default {
  async fetch(req, env) {
    const cors = {'access-control-allow-origin': env.ORIGIN || '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS'};
    const send = (code, body) => new Response(JSON.stringify(body), {status: code, headers: {...cors, 'content-type': 'application/json'}});
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});

    if (req.method === 'GET' && url.pathname === '/leaderboard') {
      const col = COLUMN[url.searchParams.get('kind')] || 'rating';
      const id = url.searchParams.get('id') || '';
      const top = (await env.DB.prepare(`SELECT id, name, country, ${col} AS value FROM players ORDER BY ${col} DESC, name LIMIT 100`).all()).results;
      const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM players').first()).n;
      const row = (r, rank) => ({rank, name: r.name, country: r.country, value: r.value, me: r.id === id});
      let you = null;
      const mine = id && await env.DB.prepare(`SELECT id, name, country, ${col} AS value FROM players WHERE id = ?`).bind(id).first();
      if (mine) {
        const ahead = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM players WHERE ${col} > ?`).bind(mine.value).first()).n;
        you = row(mine, ahead + 1);
      }
      return send(200, {top: top.map((r, i) => row(r, i + 1)), total, you});
    }

    if (req.method === 'POST' && url.pathname === '/score') {
      const raw = await req.text();
      if (raw.length > 2000) return send(400, {error: 'too big'});
      let d; try { d = JSON.parse(raw); } catch (e) { return send(400, {error: 'bad json'}); }
      const id = String(d.id || ''), name = String(d.name || '').replace(/[<>&]/g, '').trim().slice(0, 16);
      const coins = Math.floor(+d.coins), seconds = Math.floor(+d.seconds), best = Math.floor(+d.best);
      if (!/^[\w-]{8,64}$/.test(id) || !name || ![coins, seconds, best].every(n => Number.isFinite(n) && n >= 0)) return send(400, {error: 'bad data'});
      if (coins / Math.max(seconds, 60) > MAX_RATE || best > coins * MAX_STACK_PER_COIN + 1e6) return send(400, {error: 'implausible'});
      const country = /^[A-Z]{2}$/.test(req.cf && req.cf.country) ? req.cf.country : '';
      const old = await env.DB.prepare('SELECT coins, best, rating, country FROM players WHERE id = ?').bind(id).first();
      if (old && Date.now() - (await env.DB.prepare('SELECT at FROM players WHERE id = ?').bind(id).first()).at < 10000) return send(429, {error: 'slow down'});
      if (old && coins < old.coins) return send(200, {ok: true, rating: old.rating});   // lifetime coins only go up
      const rating = Math.max(ratingOf(coins, seconds, best), old ? old.rating : 0);
      await env.DB.prepare(`INSERT INTO players (id, name, country, coins, seconds, best, rating, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
        ON CONFLICT(id) DO UPDATE SET name = ?2, country = CASE WHEN ?3 = '' THEN country ELSE ?3 END, coins = ?4, seconds = ?5, best = MAX(best, ?6), rating = ?7, at = ?8`)
        .bind(id, name, country, coins, seconds, best, rating, Date.now()).run();
      return send(200, {ok: true, rating});
    }
    return send(404, {error: 'not found'});
  }
};
