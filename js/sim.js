'use strict';
/* Coin Stacker rules, shared by the browser and the ranking server.

   The browser runs this to show the game; the server runs the very same file to replay what the player did and
   work out the score itself. For the two to agree to the last coin it is deterministic:
   - time moves in fixed ticks (20 a second), never by frame time or clocks
   - randomness comes from a seeded generator, never Math.random
   - only + - * / are used on numbers that matter. Those are exactly rounded in every JavaScript engine;
     Math.pow, Math.log and friends are not guaranteed to be, so they are replaced below.
   It touches no DOM, storage or network. Load it as a plain script (browser) or import it (server, tests). */
(function (root) {
  const TICKS_PER_SECOND = 20, DT = 1 / TICKS_PER_SECOND;

  /* ---------- exact arithmetic helpers ---------- */
  const INV_LN2 = 1.4426950408889634, LOG10_2 = 0.3010299956639812;
  // log2 from the exponent (exact halving/doubling) plus an atanh series for the mantissa: basic operations only
  function log2(x) {
    if (!(x > 0)) return 0;
    let e = 0;
    while (x >= 2) { x /= 2; e++; }
    while (x < 1) { x *= 2; e--; }
    const z = (x - 1) / (x + 1), z2 = z * z;
    let term = z, sum = 0;
    for (let k = 1; k <= 29; k += 2) { sum += term / k; term *= z2; }
    return e + 2 * sum * INV_LN2;
  }
  const log10 = x => log2(x) * LOG10_2;
  function powi(base, n) { let r = 1; for (let i = 0; i < n; i++) r *= base; return r; }
  // whole cube root: the largest g with g*g*g <= x
  function icbrt(x) {
    if (!(x >= 1)) return 0;
    let lo = 0, hi = 2097152;
    while (lo < hi) { const mid = Math.floor((lo + hi + 1) / 2); if (mid * mid * mid <= x) lo = mid; else hi = mid - 1; }
    return lo;
  }
  // per-tick lean decay, exp(-0.05 * 0.9) and exp(-0.05 * 1.1), written out so no engine has to compute them
  const LEAN_DECAY = 0.9559974818330998, LEAN_DECAY_SLOW = 0.9464851479534838;

  /* ---------- seeded random numbers (mulberry32: integer operations only) ---------- */
  function random(G) {
    G.rng = (G.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(G.rng ^ (G.rng >>> 15), 1 | G.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /* ---------- the economy ---------- */
  const PRICE_SCALE = 5;
  const scaled = list => list.map(p => p * PRICE_SCALE);
  const TOOLS = [   // id, base price, coins per second (before the price scale)
    ['apprentice', 50, .5], ['handpress', 1500, 8], ['steampress', 20000, 50], ['mill', 3e5, 300], ['line', 5e6, 2000],
    ['night', 8e7, 12000], ['vault', 9e8, 80000], ['cart', 5e9, 280000], ['airship', 6e10, 1e6], ['dragon', 9e11, 3.7e6],
    ['spaceship', 1.5e13, 1.4e7], ['foundry', 3e14, 5.2e7]];
  const TOOL_TIERS = [[1, 8], [5, 30], [15, 180], [30, 1200]];
  const CATALOG = {};
  for (const [id, base, cps] of TOOLS) {
    CATALOG[id] = id === 'apprentice'
      ? {id, cps, max: 12, prices: scaled([50, 75, 150, 200, 500, 750, 2000, 6000, 15000, 30000, 65000, 140000])}
      : {id, cps, max: 40, base: base * PRICE_SCALE, growth: 1.16};
    if (id !== 'apprentice') CATALOG[id + '_up'] = {id: id + '_up', max: 4, inline: id, reqs: TOOL_TIERS.map(t => t[0]),
      prices: TOOL_TIERS.map(([, m]) => base * m * PRICE_SCALE)};
  }
  Object.assign(CATALOG, {
    helperup: {id: 'helperup', max: 10, inline: 'apprentice', prices: scaled([100, 300, 1000, 3000, 10000, 30000, 1e5, 3e5, 1e6, 3e6])},
    gloves: {id: 'gloves', max: 12, prices: scaled([40, 90, 160, 300, 600, 1200, 2500, 7000, 18000, 40000, 85000, 180000])},
    sticks: {id: 'sticks', max: 10, base: 250 * PRICE_SCALE, growth: 1.6},
    fairy: {id: 'fairy', max: 7, prices: scaled([7777, 80000, 1000000, 16000000, 300000000, 6500000000, 160000000000])}
  });
  // what the store sells; anything else is refused
  const SOLD = new Set(['apprentice', 'helperup', 'gloves', 'sticks', 'fairy', 'steampress', 'cart', 'airship', 'dragon',
    'spaceship', 'foundry', 'steampress_up', 'cart_up', 'airship_up', 'dragon_up', 'spaceship_up', 'foundry_up']);
  const TOOL_ORDER = TOOLS.map(t => t[0]);

  const ACHIEVEMENTS = [   // id, what is measured, target, reward
    ['ten', 'bestStack', 10, 50], ['hundred', 'bestStack', 100, 500], ['thousand', 'bestStack', 1000, 8000],
    ['topple', 'toppled', 1, 100], ['pocket', 'earnedAll', 1000, 200], ['crew', 'crew', 10, 1000],
    ['million', 'earnedAll', 1e6, 50000], ['melt', 'meltdowns', 1, 10000], ['shine', 'shines', 1, 500]
  ].map(([id, metric, target, reward]) => ({id, metric, target, reward}));

  // coins: when each one can turn up (in short-barn coins; scaled by the barn height), and the retired ones that never do
  const COIN_UNLOCK = [0, 0, 0, 0, 0, 250, 740, 950, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 90, 155, 290, 390, 540, 650, 880, 1250, 1850, 3200];
  const RETIRED = new Set([10, 13, 15, 17]);
  const COMMON = [], RARE = [];
  COIN_UNLOCK.forEach((u, i) => { if (!RETIRED.has(i)) (u ? RARE : COMMON).push(i); });
  const COIN_CHANGE_CHANCE = .07;
  const NORMAL_HEIGHT_SCALE = 1 + 123 * 276 / 1740;

  const SHINE = {first: [120, 180], every: [240, 600], testFirst: [10, 20], testEvery: [30, 60], stays: 13};
  const TOPPLE_CLICK_RATE = 7, MELT_FROM = 1e8, INGOT_BONUS = .1;

  /* ---------- state ---------- */
  function create(opts = {}) {
    const G = {
      v: 1, tick: 0, rng: (opts.seed >>> 0) || 1,
      coins: 0, earnedRun: 0, earnedAll: 0, stack: 0, bestStack: 0, toppled: 0, clicks: 0,
      ingots: 0, meltdowns: 0, shines: 0, owned: {}, claimed: {}, collection: {}, batches: [],
      face: 0, lean: 0, clickTicks: [], graceUntil: 0, rushUntil: 0, touchUntil: 0,
      shineNext: 0, shineUntil: 0, shineRoll: 0,
      slow: !!opts.slow, test: !!opts.test, heightScale: opts.test ? 1 : NORMAL_HEIGHT_SCALE
    };
    G.shineNext = scheduleTicks(G, G.test ? SHINE.testFirst : SHINE.first);
    G.face = chooseCoin(G, -1);
    return G;
  }
  // start a new stretch of random numbers (each verified session has its own seed)
  function reseed(G, seed) { G.rng = (seed >>> 0) || 1; }

  /* ---------- the numbers the game is built on ---------- */
  const own = (G, id) => G.owned[id] || 0;
  const globalMult = G => 1 + INGOT_BONUS * G.ingots;
  const stackBonus = G => 1 + .06 * log2(1 + G.stack / 10);
  const toolMult = (G, id) => powi(2, own(G, id + '_up')) * (id === 'apprentice' ? powi(1.5, own(G, 'helperup')) : 1);
  function baseCps(G) {
    let sum = 0;
    for (const id of TOOL_ORDER) { const n = own(G, id); if (n) sum += CATALOG[id].cps * n * toolMult(G, id); }
    return sum;
  }
  const fairyMult = G => powi(1.5, own(G, 'fairy'));
  const rushMult = G => G.tick < G.rushUntil ? 7 : 1;
  const touchMult = G => G.tick < G.touchUntil ? 77 : 1;
  const cpsMult = G => globalMult(G) * stackBonus(G) * rushMult(G) * fairyMult(G);
  const cps = G => baseCps(G) * cpsMult(G);
  const glovesMult = G => powi(1.25, own(G, 'gloves'));
  const clickPower = G => glovesMult(G) * globalMult(G) * stackBonus(G) * touchMult(G);
  const leanLimit = G => G.slow ? 16 : 12;
  const safeRate = G => 4 + (G.slow ? 3 : 0);
  const stickBrace = G => Math.max(.5, 1 - .05 * own(G, 'sticks'));
  const rareBoost = G => 1 + .1 * own(G, 'fairy');
  function priceAt(id, n) {
    const c = CATALOG[id];
    if (!c) return Infinity;
    if (c.prices) return c.prices[Math.min(n, c.prices.length - 1)];
    // rounded to 15 significant digits first, so the last-bit wobble of repeated multiplication never moves the price
    return Math.ceil(Number((c.base * powi(c.growth, n)).toPrecision(15)));
  }
  const price = (G, id) => priceAt(id, own(G, id));
  const crew = G => TOOL_ORDER.reduce((sum, id) => sum + own(G, id), 0);
  const ingotsFor = G => icbrt(G.earnedRun / MELT_FROM);
  // the ranking score: worked out on the server from the server's own replay (Math.log10 is fine here: it only
  // ranks players, it never feeds back into the game)
  const rating = G => Math.round(100 * Math.log10(1 + G.earnedAll) + 80 * Math.log10(1 + G.earnedAll / (G.tick / TICKS_PER_SECOND / 60 + 10)) +
    25 * Math.log10(1 + G.bestStack));

  function scheduleTicks(G, [lo, hi]) { return G.tick + Math.floor((lo + random(G) * (hi - lo)) * TICKS_PER_SECOND); }
  function chooseCoin(G, previous) {
    const height = G.stack / G.heightScale, chance = random(G), choice = random(G);
    const probability = Math.min(.95, Math.min(.18, .025 + (height - 250) * .00012) * rareBoost(G));
    if (chance < probability) {
      const pool = RARE.filter(i => i !== previous && COIN_UNLOCK[i] <= height);
      if (pool.length) return pool[Math.floor(choice * pool.length)];
    }
    const skip = COMMON.indexOf(previous);
    const pick = Math.floor(choice * (COMMON.length - Number(skip >= 0)));
    return COMMON[skip >= 0 && pick >= skip ? pick + 1 : pick];
  }
  function earn(G, n) {
    G.coins += n; G.earnedRun += n; G.earnedAll += n; G.stack += n;
    if (G.stack > G.bestStack) G.bestStack = G.stack;
  }
  function resetRun(G) {
    G.coins = 0; G.earnedRun = 0; G.stack = 0; G.owned = {}; G.batches = [];
    G.lean = 0; G.clickTicks = [];
  }

  /* ---------- one tick of time ---------- */
  function step(G) {
    const events = [];
    const c = cps(G);
    if (c > 0) earn(G, c * DT);
    G.lean = Math.max(0, G.lean * (G.slow ? LEAN_DECAY_SLOW : LEAN_DECAY) - .4 * DT);
    G.tick++;
    // the shining coin: appears now and then, stays 13 seconds; what it gives is decided when it appears
    if (!G.shineUntil && G.tick >= G.shineNext) {
      G.shineUntil = G.tick + SHINE.stays * TICKS_PER_SECOND; G.shineRoll = random(G); events.push('shine');
    } else if (G.shineUntil && G.tick >= G.shineUntil) {
      G.shineUntil = 0; G.shineNext = scheduleTicks(G, G.test ? SHINE.testEvery : SHINE.every); events.push('shineGone');
    }
    return events;
  }

  /* ---------- what a player can do ---------- */
  function click(G) {
    G.clickTicks = G.clickTicks.filter(t => G.tick - t < TICKS_PER_SECOND);
    G.clickTicks.push(G.tick);
    const rate = G.clickTicks.length, face = G.face, first = Math.floor(G.stack);
    const gain = clickPower(G);
    G.collection[face] = (G.collection[face] || 0) + 1;
    earn(G, gain); G.clicks++;
    const end = Math.floor(G.stack), last = G.batches[G.batches.length - 1];
    if (end > first) {
      if (last && last.type === face && last.end === first) last.end = end;
      else G.batches.push({first, end, type: face});
      if (G.batches.length > 24) G.batches.shift();
    }
    const safe = safeRate(G);
    if (rate > safe && G.tick > G.graceUntil) {
      const hf = Math.min(1.8, .6 + .25 * log10(1 + G.stack));
      G.lean += (rate - safe) * (G.slow ? .22 : .35) * hf * stickBrace(G);
      if (G.stack < 10) G.lean = Math.min(G.lean, leanLimit(G) * .9);
    }
    // more than 7 clicks in a second, or leaning past the limit, topples the stack: coins and tools are lost
    const toppled = rate > TOPPLE_CLICK_RATE || G.lean >= leanLimit(G);
    let lost = 0;
    if (toppled) {
      lost = Math.floor(G.stack);
      resetRun(G); G.toppled++; G.graceUntil = G.tick + 30;
      G.face = chooseCoin(G, -1);
    } else if (random(G) < COIN_CHANGE_CHANCE) G.face = chooseCoin(G, G.face);
    return {gain, face, rate, toppled, lost};
  }
  function canBuy(G, id) {
    const c = CATALOG[id], n = own(G, id);
    if (!c || !SOLD.has(id) || n >= c.max) return false;
    if (id !== 'apprentice' && own(G, 'apprentice') < 1) return false;   // helpers do the buying
    if (c.inline && (own(G, c.inline) < 1 || (c.reqs && own(G, c.inline) < c.reqs[n]))) return false;
    return G.coins >= priceAt(id, n);
  }
  function buy(G, id) {
    if (!canBuy(G, id)) return false;
    G.coins -= price(G, id); G.owned[id] = own(G, id) + 1;
    return true;
  }
  function catchShine(G) {
    if (!(G.shineUntil > G.tick)) return null;
    const roll = G.shineRoll;
    let outcome, gain = 0;
    if (roll < .45) { gain = Math.min(G.coins * .15, cps(G) * 900) + 13; G.coins += gain; G.earnedRun += gain; G.earnedAll += gain; outcome = 'windfall'; }
    else if (roll < .9) { G.rushUntil = G.tick + 77 * TICKS_PER_SECOND; outcome = 'rush'; }
    else { G.touchUntil = G.tick + 13 * TICKS_PER_SECOND; outcome = 'touch'; }
    G.shines++; G.shineUntil = 0;
    G.shineNext = scheduleTicks(G, G.test ? SHINE.testEvery : SHINE.every);
    return {outcome, gain};
  }
  const metric = (G, m) => m === 'crew' ? crew(G) : G[m];
  function claim(G, id) {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a || G.claimed[id] || metric(G, a.metric) < a.target) return 0;
    G.claimed[id] = true; G.coins += a.reward;
    return a.reward;
  }
  function melt(G) {
    const g = ingotsFor(G);
    if (!g) return 0;
    G.ingots += g; G.meltdowns++;
    resetRun(G); G.face = chooseCoin(G, -1);
    return g;
  }
  const setSlow = (G, on) => { G.slow = !!on; };

  /* ---------- replaying a recorded log (the server's job; the browser records the same entries) ----------
     An entry is [ticks since the previous entry, code, argument]. Codes:
       c click · b buy <id> · s catch the shining coin · a claim <achievement> · m melt down · w slow topple on/off */
  const CODES = new Set(['c', 'b', 's', 'a', 'm', 'w']);
  function apply(G, code, arg) {
    switch (code) {
      case 'c': return click(G);
      case 'b': return buy(G, arg);
      case 's': return catchShine(G);
      case 'a': return claim(G, arg);
      case 'm': return melt(G);
      case 'w': return setSlow(G, arg === 1);
    }
  }
  // checks a log's shape without running it; returns an error message or ''
  function checkLog(entries, ticks, limits = {}) {
    const maxEntries = limits.maxEntries || 4000, maxTicks = limits.maxTicks || 2400, perTick = limits.perTick || 3;
    if (!Number.isSafeInteger(ticks) || ticks < 0 || ticks > maxTicks) return 'ticks out of range';
    if (!Array.isArray(entries) || entries.length > maxEntries) return 'too many entries';
    let at = 0, sameTick = 0;
    for (const e of entries) {
      if (!Array.isArray(e) || e.length < 2 || e.length > 3) return 'bad entry';
      const [d, code, arg] = e;
      if (!Number.isSafeInteger(d) || d < 0 || !CODES.has(code)) return 'bad entry';
      at += d;
      if (at > ticks) return 'entry after the end';
      sameTick = d === 0 ? sameTick + 1 : 1;
      if (sameTick > perTick) return 'too many actions in one tick';
      if (code === 'b' && (typeof arg !== 'string' || !CATALOG[arg])) return 'bad entry';
      if (code === 'a' && (typeof arg !== 'string' || !ACHIEVEMENTS.some(a => a.id === arg))) return 'bad entry';
      if (code === 'w' && arg !== 0 && arg !== 1) return 'bad entry';
      if ((code === 'c' || code === 's' || code === 'm') && e.length !== 2) return 'bad entry';
    }
    return '';
  }
  function replay(G, entries, ticks) {
    const start = G.tick, clickGaps = [];
    let lastClick = -1;
    for (const [d, code, arg] of entries) {
      const target = G.tick + d;
      while (G.tick < target) step(G);
      if (code === 'c') { if (lastClick >= 0) clickGaps.push(G.tick - lastClick); lastClick = G.tick; }
      apply(G, code, arg);
    }
    while (G.tick < start + ticks) step(G);
    return {clickGaps};
  }

  // a fingerprint of everything that matters, so browser and server can confirm they agree
  function digest(G) {
    const owned = Object.keys(G.owned).sort().map(k => k + G.owned[k]).join(',');
    return [G.tick, G.rng, G.coins, G.stack, G.earnedAll, G.bestStack, G.lean, G.face, G.toppled, G.ingots, G.shineNext, G.shineUntil, owned].join('|');
  }
  // what other players see when they visit this stack
  function snapshot(G) {
    return {stack: Math.floor(G.stack), coins: Math.floor(G.coins), earnedRun: Math.floor(G.earnedRun), ingots: G.ingots,
      owned: {...G.owned}, batches: G.batches.map(b => ({...b})), collection: {...G.collection}};
  }

  root.CoinSim = {
    TICKS_PER_SECOND, CATALOG, SOLD, ACHIEVEMENTS, COIN_UNLOCK, RETIRED, NORMAL_HEIGHT_SCALE, SHINE, TOPPLE_CLICK_RATE, MELT_FROM, INGOT_BONUS,
    log2, log10, powi, icbrt, create, reseed, step, click, canBuy, buy, catchShine, claim, melt, setSlow, apply, checkLog, replay, digest, snapshot,
    own, globalMult, stackBonus, toolMult, baseCps, fairyMult, rushMult, touchMult, cpsMult, cps, glovesMult, clickPower,
    leanLimit, safeRate, stickBrace, rareBoost, priceAt, price, crew, ingotsFor, rating
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
