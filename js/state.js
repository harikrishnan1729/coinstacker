'use strict';
/* Game state, formulas and number formatting */

/* ---------- state ---------- */
const prefersReduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults = () => ({
  collection:{}, coins:0, earnedRun:0, earnedAll:0, stack:0, bestStack:0, toppled:0, clicks:0, time:0,
  owned:{}, ingots:0, meltdowns:0, shines:0, claimed:{}, runs:[], coinRuns:[], savedAt:0, muted:false,
  settings:{sfx:true, music:false, big:false, slow:false, reduce:prefersReduce}
});
const S = defaults();
/* The game itself lives in G, run by the shared rules in js/sim.js (the very same code the ranking server replays).
   S keeps the names the rest of the page reads: its game fields are windows onto G, the rest (settings, records of
   past runs) belong to this browser only. */
let G = CoinSim.create({test: TEST_MODE});
const GAME_FIELDS = ['coins', 'earnedRun', 'earnedAll', 'stack', 'bestStack', 'toppled', 'clicks', 'owned', 'ingots', 'meltdowns', 'shines', 'claimed', 'collection'];
// While a toppling stack is still on screen, the page shows the stack as it was a moment before (see strike.js)
let shownG = null;
for (const key of GAME_FIELDS) Object.defineProperty(S, key, {enumerable: true, get: () => (shownG || G)[key], set: v => { G[key] = v; }});
Object.defineProperty(S, 'time', {enumerable: true, get: () => G.tick / CoinSim.TICKS_PER_SECOND, set: () => {}});

/* Server-ready seam. Point `endpoint` at a backend to enable cloud saves and rankings. */
const Cloud = {
  endpoint: VISIT_MODE ? null : window.COINSTACKER_SERVER || null,   // e.g. 'https://your-host.example', see server/README.md
  // the Season 1 device credential, if this browser has one (Season 1 has ended, so no new ones are made)
  get credential(){ try { const t = localStorage.getItem('cs.rank.credential'); return /^[a-f0-9]{64}$/.test(t || '') ? t : ''; } catch { return ''; } },
  // a guess from the browser's language (en-IN gives IN); the server uses its own view of where you are when it has one
  get region(){ try { return (new Intl.Locale(navigator.language).maximize().region || '').toUpperCase(); } catch (e) { return ''; } },
  get name(){ try { return localStorage.getItem('cs.name') || ''; } catch (e) { return ''; } },
  set name(v){ try { localStorage.setItem('cs.name', v); } catch (e) {} },
  // scope: 's2' the verified season, 's1' the closed first season, 'legacy' the unverified standings before that
  async leaderboard(kind, scope){
    if (TEST_MODE && typeof demoBoard === 'function') return demoBoard(kind);   // test mode: made-up players, nothing sent or fetched
    if (!this.endpoint) return null;
    const k = encodeURIComponent(kind);
    const [path, token] = scope === 'legacy' ? [`/leaderboard?kind=${k}&scope=legacy`, '']
      : scope === 's1' ? [`/leaderboard?kind=${k}`, this.credential]
      : [`/s2/leaderboard?kind=${k}`, typeof Ranked !== 'undefined' ? Ranked.token : ''];
    try { const r = await fetch(this.endpoint + path, {headers: token ? {Authorization: `Bearer ${token}`} : {}}); return r.ok ? r.json() : null; }
    catch (e) { return null; }
  },
};

/* ---------- formulas ----------
   The numbers that matter come from the shared rules, so what the page shows is exactly what the server counts. */
const own = id => (shownG || G).owned[id] || 0;
// Test mode: real prices, but a bottomless balance, so everything can be bought and every price is still shown.
const TEST_BALANCE = 1e30;
const growthOf = u => u.growth || CATS[u.cat].growth;
const priceAt = (u, n) => CoinSim.CATALOG[u.id] ? CoinSim.priceAt(u.id, n) : u.prices ? u.prices[Math.min(n, u.prices.length - 1)] : Math.ceil(u.base * Math.pow(growthOf(u), n));
const price = u => priceAt(u, own(u.id));
const autoCount = () => CoinSim.crew(G);
const handsSteady = () => 1;
// Helpers buy tools and enchantments for you, so nothing else can be bought until one is hired.
const needsHelper = u => u.id !== 'apprentice' && own('apprentice') < 1;
const stickSteady = () => Math.max(.2, 1 - .08 * own('sticks'));   // wobble left after the support sticks
const stickBrace = () => CoinSim.stickBrace(G);                    // lean left after the support sticks
// Without upgrades the wobble grows exponentially with height, doubling about every 1.2 m.
// Each support stick adds 0.6 m to that doubling distance, so upgrades tame it.
const wobbleDoubling = () => 1.2 + .6 * own('sticks');
const wobbleGrowth = cap => Math.min(cap, Math.pow(2, metresOf(S.stack) / wobbleDoubling()));
// Ingots from melting down: each adds 10% to everything, for good (toppling does not take them).
const INGOT_BONUS = CoinSim.INGOT_BONUS;
const globalMult = () => CoinSim.globalMult(G);
const stackBonus = () => CoinSim.stackBonus(shownG || G);
// each owned "twice as fast" upgrade doubles its tool; helpers instead get 50% faster per level of their arrow upgrade
const toolMult = id => CoinSim.toolMult(G, id);
const baseCps = () => CoinSim.baseCps(G);
// Shining coins: a Gold rush (x7 per second for 77 s) or a Golden touch (x77 per click for 13 s)
const rushMult = () => CoinSim.rushMult(G);
const touchMult = () => CoinSim.touchMult(G);
// coin fairies multiply everything earned per second
const fairyMult = () => CoinSim.fairyMult(G);
// Everything that multiplies automatic production, in one place so the header total and each tool's figure agree.
const cpsMult = () => CoinSim.cpsMult(G);
const cps = () => CoinSim.cps(G);
// One tool's output: owned x base CPS x its own upgrades (2 per upgrade bought) x the multipliers above
const toolPer = u => u.cps * toolMult(u.id) * cpsMult();      // one of them, per second
const toolTotal = u => toolPer(u) * own(u.id);                 // all you own, per second
const rareBoost = () => CoinSim.rareBoost(G);   // each coin fairy: rare coins 10% more often
const glovesMult = () => CoinSim.glovesMult(G);   // gloves: +25% coins per click for each pair
const clickPower = () => CoinSim.clickPower(G);
const leanLimit = () => CoinSim.leanLimit(G);
const hasStackProtection = () => own('sticks') > 0;
// Clicking faster than this many times a second topples the stack at once.
const TOPPLE_CLICK_RATE = CoinSim.TOPPLE_CLICK_RATE;
// How close the stack is to falling, 0 to 1: the lean, or how fast you are clicking, whichever is nearer its limit.
// It reaches 1 on the click before the stack goes (the 8th click in a second, or the lean passing its limit).
const clicksInLastSecond = () => G.clickTicks.reduce((n, t) => n + (G.tick - t < CoinSim.TICKS_PER_SECOND), 0);
// Clicking at the safe pace adds nothing; the meter fills as you click faster, and is full at 7 a second.
const toppleRisk = () => Math.min(1, Math.max(G.lean / leanLimit(), (clicksInLastSecond() - safeRate()) / Math.max(1, TOPPLE_CLICK_RATE - safeRate())));
const safeRate = () => CoinSim.safeRate(G);
/* Ranking rating. How much you have earned counts, and so does how quickly you got it.
     rating = 100 * log10(1 + coins)                       size of the fortune
            +  80 * log10(1 + coins / (minutes + 10))      efficiency: coins per minute, with a 10 minute grace
            +  25 * log10(1 + best stack)                  tallest stack
   Logs keep a huge fortune from drowning out a clever run; the same coins in half the time are worth about +24. */
const ratingOf = (coins, seconds, best) => Math.round(
  100 * Math.log10(1 + coins) + 80 * Math.log10(1 + coins / (seconds / 60 + 10)) + 25 * Math.log10(1 + best));
const myRating = () => CoinSim.rating(G);
const musicMult = () => 1;   // the music box is not sold
/* Every player input goes through here: applied to G by the shared rules and, during a ranked session, written to
   the session's log (Ranked.record, records.js), which may refuse it (for example a fourth input in one tick). */
const Game = {
  record: null,
  act(code, arg){
    if (VISIT_MODE) return null;
    if (this.record && !this.record(code, arg)) return null;
    return CoinSim.apply(G, code, arg);
  }
};
// Melting down: ingots grow with the cube root of a run's earnings, the first at 100M coins (about an hour in)
const MELT_FROM = CoinSim.MELT_FROM;
const ingotsFor = () => CoinSim.ingotsFor(G);

/* ---------- formatting ---------- */
const BIG = [[1e15,'Q'],[1e12,'T'],[1e9,'B'],[1e6,'M']];
function fmt(n){
  if (!isFinite(n)) n = 0;
  for (const [v,s] of BIG) if (n >= v) return (n/v).toFixed(2) + s;
  return Math.floor(n).toLocaleString('en-US');
}
const fmtRate = n => n < 1000 ? n.toFixed(1) : fmt(n);
const fmtTime = s => { s = Math.floor(s); const h = Math.floor(s/3600), m = Math.floor(s%3600/60); return h ? `${h} h ${m} min` : m ? `${m} min` : `${s} s`; };
const $ = id => document.getElementById(id);
const announce = t => { const a = $('announce'); a.textContent = ''; setTimeout(() => a.textContent = t, 30); };
