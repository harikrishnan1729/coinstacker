// A stand-in for Cloudflare D1 on Node's built-in SQLite, so the real queries in store-d1.mjs can be tested.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function sqliteD1() {
  const db = new DatabaseSync(':memory:');
  for (const f of ['../schema.sql', '../schema-season2.sql']) db.exec(readFileSync(new URL(f, import.meta.url), 'utf8'));
  const prepare = (sql, args = []) => ({
    bind: (...a) => prepare(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({results: db.prepare(sql).all(...args)}),
    run: async () => ({meta: {changes: Number(db.prepare(sql).run(...args).changes)}})
  });
  return {db, prepare: sql => prepare(sql), batch: async list => Promise.all(list.map(q => q.run()))};
}
