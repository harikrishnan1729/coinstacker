// The one ranking: every player from all three tables in a single list, with the real database queries.
import test from 'node:test';
import assert from 'node:assert/strict';
import {handle, sha256} from '../season2.mjs';
import {d1Store} from '../store-d1.mjs';
import {sqliteD1} from './sqlite-d1.mjs';

function world() {
  const d1 = sqliteD1(), db = d1.db, store = d1Store(d1);
  const old = (id, name, rating) => db.prepare('INSERT INTO players VALUES(?,?,?,?,?,?,?,?)').run(id, name, 'IN', rating * 10, 60, rating, rating, 0);
  const device = (key, name, rating) => db.prepare('INSERT INTO ranked_players VALUES(?,?,?,?,?,?)').run(key,
    JSON.stringify({name, country: 'US', stack: 5, balance: 4, earnedRun: 5, ingots: 0, owned: {}, batches: [], collection: {}}), 1, rating, rating, rating);
  const signed = (account, name, rating) => db.prepare(`INSERT INTO s2_players(account_id,name,country,session_id,seq,base_tick,started,last_seen,closed,state,snapshot,rating,best,coins)
    VALUES(?,?,'DE','s',0,0,0,0,1,'{}','{"stack":1}',?,?,?)`).run(account, name, rating, rating, rating);
  const get = async (query = '', headers = {}) => (await handle(new Request('https://api.test/leaderboard' + query, {headers}), {store, env: {}, ip: 'x'})).json();
  return {db, store, old, device, signed, get};
}

test('every player appears in one list, ordered by score', async () => {
  const w = world();
  w.old('a', 'Old', 500); w.device('k1', 'Device', 700); w.signed('acc', 'Signed', 600); w.signed('idle', 'NoScore', 0);
  const r = await w.get();
  assert.deepEqual(r.top.map(p => [p.rank, p.name]), [[1, 'Device'], [2, 'Signed'], [3, 'Old']]);
  assert.equal(r.total, 3);
  assert.equal(r.top[0].snapshot.coins, 4);
});

test('your own row is marked, and found when below the top 100', async () => {
  const w = world(), token = 'a'.repeat(64);
  for (let i = 0; i < 120; i++) w.old('p' + i, 'P' + i, 1000 + i);
  w.device(await sha256(token), 'Me', 5);
  const r = await w.get('', {authorization: 'Bearer ' + token});
  assert.equal(r.top.length, 100);
  assert.equal(r.total, 121);
  assert.deepEqual([r.you.name, r.you.rank, r.you.me], ['Me', 121, true]);
});

test('an earlier entry linked to a sign-in is listed once, with the higher score', async () => {
  const w = world();
  w.device('k1', 'Ada', 700); w.signed('acc', 'Ada', 100);
  await w.store.linkS1('acc', 'k1');
  let r = await w.get();
  assert.deepEqual(r.top.map(p => p.value), [700]);
  w.db.prepare('UPDATE s2_players SET rating=900').run();
  r = await w.get();
  assert.deepEqual(r.top.map(p => p.value), [900]);
  assert.equal(r.total, 1);
});

test('a made-up kind cannot reach the query', async () => {
  const w = world(); w.old('a', 'Old', 5);
  assert.equal((await w.get('?kind=rating;DROP TABLE players')).total, 1);
});
