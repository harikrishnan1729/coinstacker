// Season 2: the server replays every session itself. It never accepts a score from the browser.
//
//   sign in (GitHub or Google) -> POST /s2/session/start   (Turnstile checked; returns a single-use session id and seed)
//   while playing              -> POST /s2/session/checkpoint every ~15 s with the inputs since the last one
//   the server replays them with the shared rules in js/sim.js and keeps the result.
//
// Everything that touches storage or the outside world comes in through `deps`, so the tests can run it in memory.
import '../js/sim.js';
const Sim = globalThis.CoinSim;

const TICK_MS = 1000 / Sim.TICKS_PER_SECOND;
export const LIMITS = {
  bodyBytes: 32768,            // a checkpoint is a few kilobytes at most
  checkpointTicks: 2400,       // two minutes of play per checkpoint
  graceTicks: 100,             // 5 s of allowance for clock drift (the browser starts its clock after the server, so never runs ahead)
  sessionIdleMs: 5 * 60e3,     // a session with no checkpoint for 5 minutes is over
  checkpointGapMs: 2000,       // no more than one checkpoint every 2 seconds
  tokenLifeMs: 30 * 86400e3,   // sign-in lasts 30 days
  oauthStateMs: 10 * 60e3,
  onlineMs: 45e3,
  longSessionTicks: 6 * 3600 * Sim.TICKS_PER_SECOND
};
const columns = {rating: 'rating', stack: 'best', coins: 'coins'};

const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
export const randomHex = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;
export async function sha256(text) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))); }
// a display name: printable characters only, no markup characters, 16 at most
export function cleanName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

function respond(env) {
  const headers = {'access-control-allow-origin': env.ORIGIN || '*', 'access-control-allow-headers': 'authorization,content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS', 'cache-control': 'no-store', 'vary': 'origin'};
  return {headers, send: (code, data) => Response.json(data, {status: code, headers})};
}
async function readJson(req, max) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return {error: 415};
  const reader = req.body?.getReader();
  if (!reader) return {error: 400};
  const decoder = new TextDecoder(); let raw = '', size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel(); return {error: 413}; }
    raw += decoder.decode(value, {stream: true});
  }
  try { return {body: JSON.parse(raw + decoder.decode())}; } catch { return {error: 400}; }
}
async function accountFrom(req, store, now) {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization') || '')?.[1];
  if (!token) return null;
  const row = await store.tokenGet(await sha256(token));
  return row && row.expires > now ? row.accountId : null;
}
// returns true when allowed
const minute = now => Math.floor(now / 60e3) * 60e3, hour = now => Math.floor(now / 3600e3) * 3600e3;   // window start, in ms
async function within(store, key, bucket, limit) { return store.rateHit(key, bucket, limit); }

// how the providers turn a one-time code into a stable user id (replaced by fakes in the tests)
export const providers = {
  github: {
    authorize: (env, redirect, state) => 'https://github.com/login/oauth/authorize?' + new URLSearchParams({client_id: env.GITHUB_CLIENT_ID, redirect_uri: redirect, state, scope: 'read:user', allow_signup: 'true'}),
    async identify(env, code, redirect) {
      const t = await (await fetch('https://github.com/login/oauth/access_token', {method: 'POST', headers: {accept: 'application/json', 'content-type': 'application/json'},
        body: JSON.stringify({client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: redirect})})).json();
      if (!t.access_token) return null;
      const u = await (await fetch('https://api.github.com/user', {headers: {authorization: 'Bearer ' + t.access_token, 'user-agent': 'coin-stacker-ranking', accept: 'application/vnd.github+json'}})).json();
      return Number.isSafeInteger(u.id) ? {subject: String(u.id)} : null;
    },
    configured: env => !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)
  },
  google: {
    authorize: (env, redirect, state) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirect, state, response_type: 'code', scope: 'openid', prompt: 'select_account'}),
    async identify(env, code, redirect) {
      const t = await (await fetch('https://oauth2.googleapis.com/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams({code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirect, grant_type: 'authorization_code'})})).json();
      if (!t.access_token) return null;
      const u = await (await fetch('https://openidconnect.googleapis.com/v1/userinfo', {headers: {authorization: 'Bearer ' + t.access_token}})).json();
      return typeof u.sub === 'string' && u.sub ? {subject: u.sub} : null;
    },
    configured: env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
  }
};
export async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET || typeof token !== 'string' || !token || token.length > 2048) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST',
    body: new URLSearchParams({secret: env.TURNSTILE_SECRET, response: token, remoteip: ip})});
  return (await r.json()).success === true;
}

// Bot signs worth a human look (never an automatic ban): clicks spaced almost perfectly evenly.
function regularClicks(gaps) {
  if (gaps.length < 30) return false;
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const variance = gaps.reduce((a, g) => a + (g - mean) * (g - mean), 0) / gaps.length;
  return Math.sqrt(variance) < .5;   // within half a tick (25 ms) of each other, every time
}

// One row of the ranking, whichever table it came from: 'l' players from before server checks, '1' the first
// server-counted board (its stored game is turned into a snapshot here), '2' signed-in players replayed by the server.
export function publicRow(row, kind, rank, me, now) {
  let doc = row.doc ? JSON.parse(row.doc) : null;
  if (row.source === '1' && doc) doc = {stack: Math.floor(doc.stack), coins: Math.floor(doc.balance), earnedRun: Math.floor(doc.earnedRun),
    ingots: doc.ingots, owned: doc.owned, batches: doc.batches, collection: doc.collection};
  return {rank, me, online: !row.closed && now - row.last_seen < LIMITS.onlineMs, name: row.name, country: row.country || '',
    value: Math.floor(row[columns[kind]] || 0), highest: Math.floor(row.best || 0), snapshot: doc};
}

export async function handle(req, deps) {
  const {store, env} = deps, now = deps.now ? deps.now() : Date.now();
  const ip = deps.ip || 'unknown';
  const {headers, send} = respond(env);
  const url = new URL(req.url), path = url.pathname;
  const verify = deps.verifyTurnstile || ((token) => verifyTurnstile(env, token, ip));
  const prov = deps.providers || providers;
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers});

  /* ---------- sign-in ---------- */
  const auth = /^\/auth\/(github|google)\/(start|callback)$/.exec(path);
  if (auth && req.method === 'GET') {
    const [, name, stage] = auth, p = prov[name];
    if (!p.configured(env)) return send(503, {error: 'This sign-in is not set up yet'});
    if (!await within(store, 'ip:' + ip + ':auth', minute(now), 30)) return send(429, {error: 'Slow down'});
    const redirect = url.origin + '/auth/' + name + '/callback';
    if (stage === 'start') {
      const back = url.searchParams.get('return') || '';
      const allowed = [env.SITE_URL, ...String(env.DEV_RETURN || '').split(',')].filter(Boolean);
      if (!allowed.some(a => back.startsWith(a))) return send(400, {error: 'Unknown return address'});
      const state = randomHex(24);
      await store.oauthPut(state, name, back, now + LIMITS.oauthStateMs);
      return Response.redirect(p.authorize(env, redirect, state), 302);
    }
    const saved = await store.oauthTake(url.searchParams.get('state') || '');   // single use
    if (!saved || saved.provider !== name || saved.expires < now) return send(400, {error: 'Sign-in expired. Please try again'});
    const who = await p.identify(env, url.searchParams.get('code') || '', redirect).catch(() => null);
    if (!who) return send(400, {error: 'Sign-in was not completed'});
    const accountId = await store.accountUpsert(name, who.subject, now);
    const token = randomHex(32);
    await store.tokenPut(await sha256(token), accountId, now + LIMITS.tokenLifeMs);
    return Response.redirect(saved.returnTo.split('#')[0] + '#cs_auth=' + token, 302);
  }
  if (path === '/auth/me' && req.method === 'GET') {
    const accountId = await accountFrom(req, store, now);
    if (!accountId) return send(401, {error: 'Not signed in'});
    const row = await store.playerGet(accountId);
    return send(200, {account: accountId, name: row?.name || ''});
  }
  if (path === '/auth/logout' && req.method === 'POST') {
    const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization') || '')?.[1];
    if (token) await store.tokenDelete(await sha256(token));
    return send(200, {ok: true});
  }
  if (path === '/auth/link-s1' && req.method === 'POST') {
    const accountId = await accountFrom(req, store, now);
    if (!accountId) return send(401, {error: 'Not signed in'});
    if (!await within(store, 'ip:' + ip + ':link', minute(now), 10)) return send(429, {error: 'Slow down'});
    const read = await readJson(req, 1024);
    if (read.error) return send(read.error, {});
    if (!/^[a-f0-9]{64}$/.test(read.body?.credential || '')) return send(400, {});
    const key = await sha256(read.body.credential);
    return send(200, {linked: await store.linkS1(accountId, key)});
  }

  /* ---------- the ranking: every player in one list ---------- */
  if ((path === '/leaderboard' || path === '/s2/leaderboard') && req.method === 'GET') {
    if (!await within(store, 'ip:' + ip + ':read', minute(now), 120)) return send(429, {error: 'Slow down'});
    const kind = Object.hasOwn(columns, url.searchParams.get('kind')) ? url.searchParams.get('kind') : 'rating';
    // whose rows are "you": a signed-in account, or this browser's older device key
    const bearer = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization') || '')?.[1];
    const accountId = await accountFrom(req, store, now);
    const board = await store.board(columns[kind], {accountId, deviceKey: bearer && !accountId ? await sha256(bearer) : null});
    const mine = new Set(board.mine);
    return send(200, {total: board.total,
      top: board.top.map((r, i) => publicRow(r, kind, i + 1, mine.has(r.key), now)),
      you: board.you ? publicRow(board.you.row, kind, board.you.rank, true, now) : null});
  }

  if (path === '/s2/session/start' && req.method === 'POST') {
    const accountId = await accountFrom(req, store, now);
    if (!accountId) return send(401, {error: 'Sign in to play ranked'});
    if (!await within(store, 'ip:' + ip + ':start', minute(now), 10) || !await within(store, 'acct:' + accountId + ':start', hour(now), 20))
      return send(429, {error: 'Too many new sessions. Wait a minute'});
    const read = await readJson(req, 4096);
    if (read.error) return send(read.error, {});
    const body = read.body || {};
    if (!await verify(body.turnstile, ip)) return send(403, {error: 'Human check failed. Please try again'});
    const name = cleanName(body.name);
    if (!name) return send(400, {error: 'Pick a name first'});
    const row = await store.playerGet(accountId);
    const seed = randomSeed();
    const G = row?.state ? JSON.parse(row.state) : Sim.create({seed, slow: body.slow === true});
    Sim.reseed(G, seed);   // a fresh, unpredictable stretch of luck for this session
    const session = randomHex(16);
    await store.playerStartSession(accountId, {
      session_id: session, seq: 0, base_tick: G.tick, started: now, last_seen: now, closed: 0,
      name, country: deps.country || row?.country || '', state: JSON.stringify(G), snapshot: JSON.stringify(Sim.snapshot(G)),
      rating: Sim.rating(G), best: G.bestStack, coins: G.earnedAll, flags: row?.flags || 0
    });
    await store.sessionLog?.(session, accountId, now, ip);
    return send(200, {session, seed, state: G});
  }

  if (path === '/s2/session/checkpoint' && req.method === 'POST') {
    const accountId = await accountFrom(req, store, now);
    if (!accountId) return send(401, {error: 'Signed out'});
    const read = await readJson(req, LIMITS.bodyBytes);
    if (read.error) return send(read.error, {});
    const b = read.body || {};
    if (typeof b.session !== 'string' || !/^[a-f0-9]{32}$/.test(b.session) || !Number.isSafeInteger(b.seq) || !Number.isSafeInteger(b.ticks))
      return send(400, {error: 'Bad checkpoint'});
    const row = await store.playerGet(accountId);
    if (!row || row.session_id !== b.session) return send(410, {error: 'Unknown session. Start a new one'});
    if (row.closed) return send(410, {error: 'This session has ended. Start a new one'});
    if (now - row.last_seen > LIMITS.sessionIdleMs) { await store.playerClose(accountId, b.session); return send(410, {error: 'Session expired. Start a new one'}); }
    if (b.seq !== row.seq) return send(409, {error: 'Checkpoint out of order or sent twice', seq: row.seq});
    if (row.seq > 0 && !b.end && now - row.last_seen < LIMITS.checkpointGapMs) return send(429, {error: 'Too many checkpoints'});
    const problem = Sim.checkLog(b.log, b.ticks, {maxTicks: LIMITS.checkpointTicks});
    if (problem) return send(422, {error: 'Rejected log: ' + problem});
    const G = JSON.parse(row.state);
    // speed hack check: the session cannot have played more ticks than real time allows (plus a little slack)
    const allowed = Math.floor((now - row.started) / TICK_MS) + LIMITS.graceTicks;
    if (G.tick - row.base_tick + b.ticks > allowed) {
      await store.flag(accountId, 'faster-than-real-time', `${G.tick - row.base_tick + b.ticks} ticks in ${now - row.started} ms`, now);
      return send(422, {error: 'Rejected log: faster than real time'});
    }
    const {clickGaps} = Sim.replay(G, b.log, b.ticks);
    if (regularClicks(clickGaps)) await store.flag(accountId, 'evenly-spaced-clicks', `${clickGaps.length} clicks`, now);
    if (G.tick - row.base_tick > LIMITS.longSessionTicks && !(row.flags & 1)) await store.flag(accountId, 'very-long-session', '', now);
    const digest = Sim.digest(G), agrees = !b.digest || b.digest === digest;
    if (!agrees) await store.flag(accountId, 'desync', '', now);
    const ok = await store.playerCheckpoint(accountId, b.session, b.seq, {
      seq: b.seq + 1, last_seen: now, closed: b.end ? 1 : 0, name: cleanName(b.name) || row.name, state: JSON.stringify(G), snapshot: JSON.stringify(Sim.snapshot(G)),
      rating: Sim.rating(G), best: G.bestStack, coins: G.earnedAll,
      flags: (row.flags || 0) | (G.tick - row.base_tick > LIMITS.longSessionTicks ? 1 : 0)
    });
    if (!ok) return send(409, {error: 'Checkpoint out of order or sent twice'});
    return send(200, {seq: b.seq + 1, tick: G.tick, digest, rating: Sim.rating(G), ...(agrees ? {} : {state: G})});
  }

  return null;   // not a Season 2 route
}
