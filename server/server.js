'use strict';
// Tiny ranking server for Coin Stacker. No dependencies: `node server/server.js` (needs Node 18+).
// Stores players in server/players.json. Set PORT and ORIGIN (allowed site, default *) if you like.
const http = require('http'), fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, 'players.json'), PORT = process.env.PORT || 8787, ORIGIN = process.env.ORIGIN || '*';
let players = {};
try { players = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) {}
const save = () => fs.writeFile(FILE, JSON.stringify(players), () => {});

// Must match ratingOf() in js/state.js. The server works the rating out itself, never trusting the client's number.
const ratingOf = (coins, seconds, best) => Math.round(
  100 * Math.log10(1 + coins) + 80 * Math.log10(1 + coins / (seconds / 60 + 10)) + 25 * Math.log10(1 + best));
// Plain sanity limits against made-up numbers: nobody earns more than this many coins a second on average.
const MAX_RATE = 1e9, MAX_STACK_PER_COIN = 1;
const hits = {};   // crude rate limit: one write per 10 s per address
const send = (res, code, body) => { res.writeHead(code, {'content-type':'application/json','access-control-allow-origin':ORIGIN,'access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'}); res.end(JSON.stringify(body)); };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.method === 'GET' && url.pathname === '/leaderboard') {
    const kind = {rating:'rating', stack:'best', coins:'coins'}[url.searchParams.get('kind')] || 'rating';
    const id = url.searchParams.get('id');
    const all = Object.entries(players).map(([pid, p]) => ({id:pid, name:p.name, country:p.country || '', value:p[kind]})).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
    all.forEach((r, i) => r.rank = i + 1);
    const row = r => ({rank:r.rank, name:r.name, country:r.country, value:r.value, me: r.id === id});   // never send other players' ids
    const me = all.find(r => r.id === id);
    return send(res, 200, {top: all.slice(0, 100).map(row), total: all.length, you: me ? row(me) : null});
  }
  if (req.method === 'POST' && url.pathname === '/score') {
    let raw = ''; req.on('data', c => { raw += c; if (raw.length > 2000) req.destroy(); });
    req.on('end', () => {
      let d; try { d = JSON.parse(raw); } catch (e) { return send(res, 400, {error:'bad json'}); }
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
      if (Date.now() - (hits[ip] || 0) < 10000) return send(res, 429, {error:'slow down'}); hits[ip] = Date.now();
      const country = (req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || d.country || '').toString().toUpperCase();
      const id = String(d.id || ''), name = String(d.name || '').replace(/[<>&]/g, '').trim().slice(0, 16);
      const coins = Math.floor(+d.coins), seconds = Math.floor(+d.seconds), best = Math.floor(+d.best);
      if (!/^[\w-]{8,64}$/.test(id) || !name || ![coins, seconds, best].every(n => Number.isFinite(n) && n >= 0)) return send(res, 400, {error:'bad data'});
      if (coins / Math.max(seconds, 60) > MAX_RATE || best > coins * MAX_STACK_PER_COIN + 1e6) return send(res, 400, {error:'implausible'});
      const old = players[id];
      if (old && coins < old.coins) return send(res, 200, {ok:true, rating:old.rating});   // lifetime coins only go up
      const rating = ratingOf(coins, seconds, best);
      players[id] = {name, country: /^[A-Z]{2}$/.test(country) ? country : (old && old.country) || '', coins, seconds, best: Math.max(best, old ? old.best : 0), rating: Math.max(rating, old ? old.rating : 0), at: Date.now()};
      save(); send(res, 200, {ok:true, rating: players[id].rating});
    });
    return;
  }
  send(res, 404, {error:'not found'});
}).listen(PORT, () => console.log('Coin Stacker rankings on port ' + PORT));
