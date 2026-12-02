// The store the player sees (js/data.js) must sell exactly what the shared rules (js/sim.js) price and count.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import '../../js/sim.js';
const Sim = globalThis.CoinSim;

const page = {location: {search: '', hostname: 'example.org'}, localStorage: {getItem: () => null}, URLSearchParams};
vm.createContext(page);
vm.runInContext(readFileSync(new URL('../../js/data.js', import.meta.url), 'utf8') +
  '\n;globalThis.__out = {UPGRADES, ACH, HEIGHT_SCALE, STORE_IDS};', page);
const {UPGRADES, ACH, HEIGHT_SCALE, STORE_IDS} = page.__out;

test('every item on sale has the same price list, limit and output in the rules', () => {
  assert.deepEqual(JSON.parse(JSON.stringify([...STORE_IDS].sort())), [...Sim.SOLD].sort());
  for (const u of UPGRADES.filter(x => !x.placeholder)) {
    const c = Sim.CATALOG[u.id];
    assert.ok(c, u.id);
    assert.equal(c.max, u.max, u.id + ' max');
    if (u.cps) assert.equal(c.cps, u.cps, u.id + ' cps');
    for (let n = 0; n < u.max; n++) {
      const shown = u.prices ? u.prices[Math.min(n, u.prices.length - 1)] : Math.ceil(u.base * Math.pow(u.growth, n));
      const rule = Sim.priceAt(u.id, n);
      assert.ok(Math.abs(shown - rule) <= Math.max(1, shown * 1e-12), `${u.id} #${n}: ${shown} vs ${rule}`);
    }
  }
});

test('achievements and barn height agree', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(ACH.map(a => [a.id, a.target, a.reward]))), Sim.ACHIEVEMENTS.map(a => [a.id, a.target, a.reward]));
  assert.equal(HEIGHT_SCALE, Sim.NORMAL_HEIGHT_SCALE);
});
