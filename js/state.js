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
  endpoint: null,
  async leaderboard(kind, scope){
    if (!this.endpoint) return null;
    try { const r = await fetch(`${this.endpoint}/leaderboard?kind=${kind}&scope=${scope}`); return r.ok ? r.json() : null; }
    catch (e) { return null; }
  }
};

/* ---------- formulas ---------- */
const own = id => S.owned[id] || 0;
const price = u => Math.ceil(u.base * Math.pow(CATS[u.cat].growth, own(u.id)));
const autoCount = () => UPGRADES.filter(u => u.cps).reduce((a,u) => a + own(u.id), 0);
const handsSteady = () => 1 - .01 * own('hands');                      // wobble from placing a coin left after steady hands
const stickSteady = () => Math.max(.2, 1 - .08 * own('sticks'));   // wobble left after the support sticks
const stickBrace = () => Math.max(.5, 1 - .05 * own('sticks'));    // lean left after the support sticks
const globalMult = () => (1 + .05*own('ledger')) * (1 + .02*S.ingots);
const stackBonus = () => 1 + .1*Math.log2(1 + S.stack/10);
const baseCps = () => UPGRADES.reduce((a,u) => a + (u.cps ? u.cps*own(u.id) : 0), 0);
const cps = () => baseCps() * globalMult() * stackBonus();
const clickPower = () => ((1 + .25*own('mark')) * globalMult() + baseCps()*globalMult()*.01*own('assay')) * stackBonus();
const leanLimit = () => S.settings.slow ? 16 : 12;
const safeRate = () => 6 + own('base') + (S.settings.slow ? 3 : 0);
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
