'use strict';
/* Game state, formulas and number formatting */

/* ---------- state ---------- */
const prefersReduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults = () => ({
  collection:{}, coins:0, earnedRun:0, earnedAll:0, stack:0, bestStack:0, toppled:0, clicks:0, time:0,
  owned:{}, ingots:0, meltdowns:0, claimed:{}, runs:[], coinRuns:[], savedAt:0, muted:false,
  settings:{sfx:true, music:false, big:false, slow:false, reduce:prefersReduce}
});
const S = defaults();

/* Server-ready seam. Point `endpoint` at a backend to enable cloud saves and rankings. */
const Cloud = {
  endpoint: window.COINSTACKER_SERVER || null,   // e.g. 'https://your-host.example', see server/README.md
  get id(){ try { let v = localStorage.getItem('cs.id'); if (!v){ v = crypto.randomUUID(); localStorage.setItem('cs.id', v); } return v; } catch (e) { return 'anon'; } },
  get name(){ try { return localStorage.getItem('cs.name') || ''; } catch (e) { return ''; } },
  set name(v){ try { localStorage.setItem('cs.name', v); } catch (e) {} },
  async leaderboard(kind, scope){
    if (!this.endpoint) return null;
    try { const r = await fetch(`${this.endpoint}/leaderboard?kind=${kind}&scope=${scope}&id=${this.id}`); return r.ok ? r.json() : null; }
    catch (e) { return null; }
  },
  async submit(stats){
    if (!this.endpoint || !this.name) return null;
    try { const r = await fetch(`${this.endpoint}/score`, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({id:this.id, name:this.name, ...stats})}); return r.ok ? r.json() : null; }
    catch (e) { return null; }
  }
};

/* ---------- formulas ---------- */
const own = id => S.owned[id] || 0;
const price = u => Math.ceil(u.base * Math.pow(CATS[u.cat].growth, own(u.id)));
const autoCount = () => UPGRADES.filter(u => u.cps).reduce((a,u) => a + own(u.id), 0);
const handsSteady = () => 1 - .01 * own('hands');                      // wobble from placing a coin left after steady hands
// Helpers buy tools and enchantments for you, so nothing else can be bought until one is hired.
const needsHelper = u => u.id !== 'apprentice' && own('apprentice') < 1;
const stickSteady = () => Math.max(.2, 1 - .08 * own('sticks'));   // wobble left after the support sticks
const stickBrace = () => Math.max(.5, 1 - .05 * own('sticks'));    // lean left after the support sticks
// Without upgrades the wobble grows exponentially with height, doubling about every 1.2 m.
// Each support stick adds 0.6 m and each steady-hands charm 0.1 m to that doubling distance, so upgrades tame it.
const wobbleDoubling = () => 1.2 + .6 * own('sticks') + .1 * own('hands');
const wobbleGrowth = cap => Math.min(cap, Math.pow(2, metresOf(S.stack) / wobbleDoubling()));
const globalMult = () => (1 + .05*own('ledger')) * (1 + .02*S.ingots);
const stackBonus = () => 1 + .1*Math.log2(1 + S.stack/10);
const baseCps = () => UPGRADES.reduce((a,u) => a + (u.cps ? u.cps*own(u.id) : 0), 0);
const cps = () => baseCps() * globalMult() * stackBonus();
const clickPower = () => ((1 + .25*own('mark')) * globalMult() + baseCps()*globalMult()*.01*own('assay')) * stackBonus();
const leanLimit = () => S.settings.slow ? 16 : 12;
const safeRate = () => 6 + own('base') + (S.settings.slow ? 3 : 0);
/* Ranking rating. How much you have earned counts, and so does how quickly you got it.
     rating = 100 * log10(1 + coins)                       size of the fortune
            +  80 * log10(1 + coins / (minutes + 10))      efficiency: coins per minute, with a 10 minute grace
            +  25 * log10(1 + best stack)                  tallest stack
   Logs keep a huge fortune from drowning out a clever run; the same coins in half the time are worth about +24. */
const ratingOf = (coins, seconds, best) => Math.round(
  100 * Math.log10(1 + coins) + 80 * Math.log10(1 + coins / (seconds / 60 + 10)) + 25 * Math.log10(1 + best));
const myRating = () => ratingOf(S.earnedAll, S.time, S.bestStack);
const ingotsFor = () => Math.floor(Math.sqrt(S.earnedRun / 1e6));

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
