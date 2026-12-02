// Attacks on the verified season, run with:  cd worker && node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import {handle, cleanName, sha256, LIMITS} from '../season2.mjs';
import {memoryStore} from './memory-store.mjs';
import '../../js/sim.js';
const Sim = globalThis.CoinSim;
const API = 'https://api.test';

// a little world: one store, a clock we move by hand, fake sign-in and human check
function world() {
  const store = memoryStore();
  let clock = 1_800_000_000_000;
  const env = {ORIGIN: 'https://site.test', SITE_URL: 'https://site.test/coinstacker/', GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret'};
  const fakeGithub = {configured: () => true, authorize: (e, r, state) => 'https://github.test/authorize?state=' + state,
    identify: async (e, code) => code.startsWith('good') ? {subject: code} : null};
  const deps = {store, env, ip: '1.2.3.4', country: 'IN', now: () => clock, providers: {github: fakeGithub, google: fakeGithub},
    verifyTurnstile: async token => token === 'human'};
  const call = (method, path, body, token, extra = {}) => handle(new Request(API + path, {method,
    headers: {...(token ? {authorization: 'Bearer ' + token} : {}), ...(body !== undefined ? {'content-type': 'application/json'} : {})},
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), redirect: 'manual'}), {...deps, ...extra});
  return {store, deps, call, tick: ms => { clock += ms; }, get now() { return clock; }};
}
async function signIn(w, who = 'good-user') {
  const start = await w.call('GET', '/auth/github/start?return=' + encodeURIComponent('https://site.test/coinstacker/'));
  assert.equal(start.status, 302);
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const back = await w.call('GET', `/auth/github/callback?state=${state}&code=${who}`);
  assert.equal(back.status, 302);
  return /#cs_auth=([a-f0-9]{64})$/.exec(back.headers.get('location'))[1];
}
async function startSession(w, token, name = 'Ada') {
  const r = await w.call('POST', '/s2/session/start', {turnstile: 'human', name}, token);
  assert.equal(r.status, 200);
  return r.json();
}
// what the browser does: run the same rules locally, recording inputs
function localPlay(state, plan) {
  const G = structuredClone(state), log = [];
  let since = 0;
  for (const step of plan) {
    if (step.wait) { for (let i = 0; i < step.wait; i++) Sim.step(G); since += step.wait; }
    else { log.push(step.arg === undefined ? [since, step.code] : [since, step.code, step.arg]); Sim.apply(G, step.code, step.arg); since = 0; }
  }
  return {G, log, ticks: G.tick - state.tick};
}
// steady, human-ish clicking: about 3 a second with uneven gaps
const clicks = (n, seed = 1) => { const out = []; let r = seed; for (let i = 0; i < n; i++) { r = (r * 16807) % 2147483647; out.push({wait: 5 + r % 5}, {code: 'c'}); } return out; };
const board = async w => (await (await w.call('GET', '/s2/leaderboard')).json());

test('honest play: the server replays the same game and agrees to the last coin', async () => {
  const w = world(), token = await signIn(w), s = await startSession(w, token);
  const {G, log, ticks} = localPlay(s.state, clicks(40));
  w.tick(ticks * 50 + 500);
  const r = await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks, log, digest: Sim.digest(G)}, token);
  assert.equal(r.status, 200);
  const out = await r.json();
  assert.equal(out.digest, Sim.digest(G));
  assert.equal(out.state, undefined, 'no correction needed');
  assert.ok(G.earnedAll > 0 && out.rating === Sim.rating(G));
  assert.equal(w.store.flags.length, 0);
});

test('edited storage: whatever the browser claims about coins or score is ignored', async () => {
  const w = world(), token = await signIn(w), s = await startSession(w, token);
  const {log, ticks} = localPlay(s.state, clicks(10));
  const forged = structuredClone(s.state); forged.coins = forged.earnedAll = 1e15; forged.owned = {foundry: 40};
  w.tick(ticks * 50 + 500);
  const r = await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks, log, digest: Sim.digest(forged),
    state: forged, coins: 1e15, rating: 99999, best: 1e12}, token);
  const out = await r.json();
  assert.equal(r.status, 200);
  assert.ok(out.state, 'server sends its own state back');
  assert.ok(out.state.earnedAll < 1000 && !out.state.owned.foundry);
  assert.ok((await board(w)).top[0].value < 1000);
  assert.ok(w.store.flags.some(f => f.kind === 'desync'));
});

test('fake score: the old score endpoint is closed and there is no endpoint that takes a score', async () => {
  const w = world(), token = await signIn(w);
  for (const path of ['/s2/score', '/s2/submit', '/rank/actions']) {
    const r = await w.call('POST', path, {score: 1e9}, token);
    assert.equal(r, null, path + ' is not a Season 2 route');   // falls through to worker.js, which answers 410 or 404
  }
  // a log can only contain inputs; a "score" code is rejected
  const s = await startSession(w, token);
  w.tick(5000);
  const r = await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks: 20, log: [[1, 'score', 1e9]]}, token);
  assert.equal(r.status, 422);
});

test('replayed checkpoint and replayed session are refused', async () => {
  const w = world(), token = await signIn(w), s = await startSession(w, token);
  const {log, ticks} = localPlay(s.state, clicks(10));
  w.tick(ticks * 50 + 500);
  const body = {session: s.session, seq: 0, ticks, log};
  assert.equal((await w.call('POST', '/s2/session/checkpoint', body, token)).status, 200);
  w.tick(3000);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', body, token)).status, 409, 'same checkpoint twice');
  const s2 = await startSession(w, token);
  assert.notEqual(s2.session, s.session);
  w.tick(3000);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', {...body, seq: 1}, token)).status, 410, 'old session after a new one');
  // the end checkpoint closes a session for good
  w.tick(3000);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', {session: s2.session, seq: 0, ticks: 0, log: [], end: true}, token)).status, 200);
  w.tick(3000);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', {session: s2.session, seq: 1, ticks: 0, log: []}, token)).status, 410);
  // someone else's session id is useless without their sign-in
  const other = await signIn(w, 'good-other');
  assert.equal((await w.call('POST', '/s2/session/checkpoint', {session: s2.session, seq: 1, ticks: 0, log: []}, other)).status, 410);
});

test('forged input logs are refused or have no effect', async () => {
  const w = world(), token = await signIn(w), s = await startSession(w, token);
  w.tick(60000);
  const send = (log, ticks = 200) => w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks, log}, token);
  for (const log of [
    'not a list', [[0]], [[-1, 'c']], [[1.5, 'c']], [[0, 'c', 'extra']], [[0, 'b', 'not-a-tool']], [[0, 'a', 'made-up']],
    [[0, 'w', 7]], [[300, 'c']], [[0, 'c'], [0, 'c'], [0, 'c'], [0, 'c']], Array.from({length: 4001}, () => [0, 'c'])
  ]) assert.equal((await send(log)).status, 422, JSON.stringify(log).slice(0, 60));
  assert.equal((await send([], 1e9)).status, 422, 'absurd tick count');
  // well-formed but impossible: buying a foundry with no coins, claiming an unearned reward. Accepted, changes nothing.
  const r = await send([[1, 'b', 'foundry'], [1, 'a', 'million'], [1, 's'], [1, 'm']], 20);
  assert.equal(r.status, 200);
  const st = JSON.parse(w.store.players.get([...w.store.players.keys()][0]).state);
  assert.equal(st.owned.foundry, undefined);
  assert.equal(st.coins, 0);
  assert.deepEqual(st.claimed, {});
});

test('speed hack: more game time than real time is refused and flagged', async () => {
  const w = world(), token = await signIn(w), s = await startSession(w, token);
  w.tick(10_000);   // 10 real seconds = 200 ticks, plus 100 ticks of slack
  const ok = await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks: 290, log: []}, token);
  assert.equal(ok.status, 200);
  w.tick(10_000);   // now 400 ticks of real time + 100 slack = 500; 290 + 400 is more
  const fast = await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 1, ticks: 400, log: []}, token);
  assert.equal(fast.status, 422);
  assert.ok(w.store.flags.some(f => f.kind === 'faster-than-real-time'));
});

test('spam: sessions, checkpoints, reads and big bodies are limited', async () => {
  const w = world(), token = await signIn(w);
  let last;
  for (let i = 0; i < 11; i++) last = await w.call('POST', '/s2/session/start', {turnstile: 'human', name: 'Spam'}, token);
  assert.equal(last.status, 429, 'eleventh session in a minute');
  w.tick(61_000);
  const s = await startSession(w, token);
  w.tick(5000);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks: 20, log: []}, token)).status, 200);
  w.tick(500);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 1, ticks: 5, log: []}, token)).status, 429, 'checkpoints too close together');
  const big = JSON.stringify({session: s.session, seq: 1, ticks: 1, log: [], pad: 'x'.repeat(LIMITS.bodyBytes)});
  w.tick(3000);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', big, token)).status, 413);
  let read;
  for (let i = 0; i < 121; i++) read = await w.call('GET', '/s2/leaderboard');
  assert.equal(read.status, 429, 'leaderboard reads');
  assert.equal((await w.call('POST', '/s2/session/checkpoint', 'not json', token)).status, 400);
});

test('XSS in a player name is stripped on the server (and the page only ever uses textContent)', async () => {
  assert.equal(cleanName('<img src=x onerror=alert(1)>'), 'img src=x onerro');   // markup characters gone, 16 characters kept
  assert.equal(cleanName('"><script>'), 'script');
  assert.equal(cleanName('a\u0000b‮​'), 'ab', 'control, direction-flipping and invisible characters');
  assert.equal(cleanName({toString: () => 'x'}), '');
  assert.equal(cleanName('x'.repeat(50)).length, 16);
  const w = world(), token = await signIn(w);
  const s = await startSession(w, token, '<b onmouseover=alert(1)>Eve</b>');
  const {log, ticks} = localPlay(s.state, clicks(5));
  w.tick(ticks * 50 + 500);
  await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks, log}, token);
  const name = (await board(w)).top[0].name;
  assert.ok(!/[<>"'&]/.test(name), name);
});

test('sign-in: no token, bad token, used or forged sign-in state, failed human check', async () => {
  const w = world();
  assert.equal((await w.call('POST', '/s2/session/start', {turnstile: 'human', name: 'A'})).status, 401);
  assert.equal((await w.call('POST', '/s2/session/start', {turnstile: 'human', name: 'A'}, 'f'.repeat(64))).status, 401);
  const start = await w.call('GET', '/auth/github/start?return=' + encodeURIComponent('https://evil.test/'));
  assert.equal(start.status, 400, 'only returns to our own site');
  const ok = await w.call('GET', '/auth/github/start?return=' + encodeURIComponent('https://site.test/coinstacker/'));
  const state = new URL(ok.headers.get('location')).searchParams.get('state');
  assert.equal((await w.call('GET', `/auth/github/callback?state=${state}&code=bad`)).status, 400, 'provider said no');
  assert.equal((await w.call('GET', `/auth/github/callback?state=${state}&code=good-1`)).status, 400, 'state is single use');
  assert.equal((await w.call('GET', `/auth/github/callback?state=${'a'.repeat(48)}&code=good-1`)).status, 400, 'made-up state');
  const token = await signIn(w);
  assert.equal((await w.call('POST', '/s2/session/start', {turnstile: 'robot', name: 'A'}, token)).status, 403);
  // tokens are stored hashed
  assert.ok(!JSON.stringify([...w.store.players.values()]).includes(token));
  assert.equal((await w.call('POST', '/auth/logout', undefined, token)).status, 200);
  assert.equal((await w.call('GET', '/auth/me', undefined, token)).status, 401, 'signed out');
  w.tick(LIMITS.tokenLifeMs);
});

test('expired sessions and expired sign-ins are refused', async () => {
  const w = world(), token = await signIn(w), s = await startSession(w, token);
  w.tick(LIMITS.sessionIdleMs + 1000);
  assert.equal((await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks: 0, log: []}, token)).status, 410);
  w.tick(LIMITS.tokenLifeMs);
  assert.equal((await w.call('GET', '/auth/me', undefined, token)).status, 401);
});

test('bots: perfectly even clicking is flagged for review (not banned)', async () => {
  const w = world(), token = await signIn(w), s = await startSession(w, token);
  const plan = []; for (let i = 0; i < 60; i++) plan.push({wait: 6}, {code: 'c'});
  const {log, ticks} = localPlay(s.state, plan);
  w.tick(ticks * 50 + 500);
  const r = await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks, log}, token);
  assert.equal(r.status, 200);
  assert.ok(w.store.flags.some(f => f.kind === 'evenly-spaced-clicks'));
});

test('progress carries over between sessions and the leaderboard ranks by the server\'s numbers', async () => {
  const w = world(), a = await signIn(w, 'good-a'), b = await signIn(w, 'good-b');
  for (const [token, n] of [[a, 30], [b, 10]]) {
    const s = await startSession(w, token, token === a ? 'Alice' : 'Bob');
    const {log, ticks} = localPlay(s.state, clicks(n));
    w.tick(ticks * 50 + 500);
    assert.equal((await w.call('POST', '/s2/session/checkpoint', {session: s.session, seq: 0, ticks, log, end: true}, a === token ? a : b)).status, 200);
  }
  const top = (await board(w)).top;
  assert.deepEqual(top.map(r => r.name), ['Alice', 'Bob']);
  const again = await startSession(w, a, 'Alice');
  assert.ok(again.state.earnedAll > 0, 'kept from the last session');
  assert.notEqual(again.seed, 0);
});

test('determinism: the same inputs give the same game, bit for bit', () => {
  const plan = [...clicks(200, 7), {wait: 2000}, {code: 'b', arg: 'apprentice'}, ...clicks(100, 9), {code: 's'}, {wait: 500}];
  const a = localPlay(Sim.create({seed: 12345}), plan), b = localPlay(Sim.create({seed: 12345}), plan);
  assert.equal(Sim.digest(a.G), Sim.digest(b.G));
  const replayed = Sim.create({seed: 12345});
  Sim.replay(replayed, a.log, a.ticks);
  assert.equal(Sim.digest(replayed), Sim.digest(a.G));
  // the helpers that stand in for Math.log/pow agree with them closely
  for (const x of [1, 1.5, 10, 12345.678, 1e15]) assert.ok(Math.abs(Sim.log2(x) - Math.log2(x)) < 1e-12);
  assert.equal(Sim.icbrt(27), 3); assert.equal(Sim.icbrt(26.99), 2);
});

test('sha256 helper', async () => assert.equal((await sha256('abc')).slice(0, 8), 'ba7816bf'));
