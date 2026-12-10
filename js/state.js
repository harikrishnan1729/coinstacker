'use strict';
/* Game state, formulas and number formatting */

/* ---------- state ---------- */
const prefersReduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults = () => ({
  collection:{}, coins:0, earnedRun:0, earnedAll:0, stack:0, bestStack:0, toppled:0, clicks:0, time:0,
  owned:{}, rebuild:{}, cd:{}, ingots:0, meltdowns:0, shines:0, claimed:{}, runs:[], coinRuns:[], savedAt:0, muted:false,
  settings:{sfx:true, music:false, big:false, slow:false, reduce:prefersReduce}
});
const S = defaults();

/* Server-ready seam. Point `endpoint` at a backend to enable cloud saves and rankings. */
const Cloud = {
  endpoint: VISIT_MODE ? null : window.COINSTACKER_SERVER || null,   // e.g. 'https://your-host.example', see server/README.md
  get credential(){
    try {
      let token = localStorage.getItem('cs.rank.credential');
      if (!/^[a-f0-9]{64}$/.test(token || '')){
        token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2,'0')).join('');
        localStorage.setItem('cs.rank.credential',token);
      }
      return token;
    } catch { return ''; }
  },
  // a guess from the browser's language (en-IN gives IN); the server uses its own view of where you are when it has one
  get region(){ try { return (new Intl.Locale(navigator.language).maximize().region || '').toUpperCase(); } catch (e) { return ''; } },
  get name(){ try { return localStorage.getItem('cs.name') || ''; } catch (e) { return ''; } },
  set name(v){ try { localStorage.setItem('cs.name', v); } catch (e) {} },
  async leaderboard(kind, page = 1){
    if (TEST_MODE && typeof demoBoard === 'function') return demoBoard(kind);   // test mode: made-up players, nothing sent or fetched
    if (!this.endpoint) return null;
    try { const r = await fetch(`${this.endpoint}/leaderboard?kind=${kind}&page=${page}`, {headers:this.credential ? {Authorization:`Bearer ${this.credential}`} : {}}); return r.ok ? r.json() : null; }
    catch (e) { return null; }
  },

};

/* ---------- formulas ---------- */
const own = id => S.owned[id] || 0;
// In test mode everything in the store is free (see TEST_MODE in data.js).
// Test mode: real prices, but a bottomless balance, so everything can be bought and every price is still shown.
const TEST_BALANCE = 1e30;
const growthOf = u => u.growth || CATS[u.cat].growth;
// set price lists where given (helpers, gloves, fairies, the helper upgrade), otherwise growth per one owned
const priceAt = (u, n) => u.prices ? u.prices[Math.min(n, u.prices.length - 1)] : (u.cat === 'auto' ? roundPrice : Math.ceil)(u.base * Math.pow(growthOf(u), n));
// After a topple, whatever you had before costs 95% less until you are back to it (the ranking server does the same).
const rebuilding = (u, n = own(u.id)) => n < (S.rebuild[u.id] || 0);
const costAt = (u, n) => rebuilding(u, n) ? Math.ceil(priceAt(u, n) / 20) : priceAt(u, n);
const price = u => costAt(u, own(u.id));
// remember the most you ever had of each thing, just before a topple takes it
const rememberForRebuild = () => { for (const [id, n] of Object.entries(S.owned)) S.rebuild[id] = Math.max(n, S.rebuild[id] || 0); };
const autoCount = () => UPGRADES.filter(u => u.cps).reduce((a,u) => a + own(u.id), 0);
const handsSteady = () => 1 - .03 * own('hands');                      // wobble from placing a coin left after steady hands
// Helpers buy tools and enchantments for you, so nothing else can be bought until one is hired.
const needsHelper = u => u.id !== 'apprentice' && own('apprentice') < 1;
// the first of a tool waits until enough of the one before it is owned
const needsTool = u => !!u.needs && !own(u.id) && own(u.needs[0]) < u.needs[1];
// a tool not bought yet stays secret, so it is only named once you own one
const needsText = u => `Own ${u.needs[1]} of ${own(u.needs[0]) ? U[u.needs[0]].name : 'the tool before it'} to unlock this tool`;
// tools advance together: one more of this tool needs the tool before it to be nearly as far along (share of its maximum)
const paceNeed = u => u.pace ? Math.ceil(((own(u.id) + 1) / u.max - u.pace[1]) * U[u.pace[0]].max - 1e-9) : 0;
const overPace = u => !!u.pace && own(u.id) > 0 && own(u.pace[0]) < paceNeed(u);
const paceText = u => `Level up ${U[u.pace[0]].name} to ${paceNeed(u)} first: tools advance together`;
const stickSteady = () => Math.max(.2, 1 - .08 * own('sticks'));   // wobble left after the support sticks
const stickBrace = () => Math.max(.5, 1 - .05 * own('sticks'));    // lean left after the support sticks
// Without upgrades the wobble grows exponentially with height, doubling about every 1.2 m.
// Each support stick adds 0.6 m and each steady-hands charm 0.1 m to that doubling distance, so upgrades tame it.
const wobbleDoubling = () => 1.2 + .6 * own('sticks') + .2 * own('hands');
const wobbleGrowth = cap => Math.min(cap, Math.pow(2, metresOf(S.stack) / wobbleDoubling()));
// Ingots from melting down: each adds 10% to everything, for good (toppling does not take them).
const INGOT_BONUS = .1;
const globalMult = () => (1 + .05*own('ledger')) * (1 + INGOT_BONUS*S.ingots) * buffMult();
const stackBonus = () => 1 + .06*Math.log2(1 + S.stack/10);
// each owned "twice as fast" upgrade doubles its tool; helpers instead get 50% faster per level of their arrow upgrade
const toolMult = id => upgradeMult(id, own(id + '_up')) * (id === 'apprentice' ? Math.pow(HELPER_UP_STEP, own('helperup')) * (own('mighty') ? 2 : 1) * (own('spacesuit') ? 1.5 : 1) : 1);
const baseCps = () => UPGRADES.reduce((a,u) => a + (u.cps ? u.cps*own(u.id)*toolMult(u.id) : 0), 0);
// Shining coins: a Gold rush (x7 per second for 77 s) or a Golden touch (x77 per click for 13 s)
const buffs = {rushUntil: 0, touchUntil: 0, crewUntil: 0};
const buffMult = () => Date.now() < inviteBoostUntil() ? 2 : 1;   // all-output buffs: the invite boost
// when the invite boost ends, as last told by the ranking server
const inviteBoostUntil = () => { try { return TEST_MODE ? 0 : Number(localStorage.getItem('cs.boost')) || 0; } catch (e) { return 0; } };
const rushMult = () => performance.now() < buffs.rushUntil ? 7 : 1;
const touchMult = () => performance.now() < buffs.touchUntil ? 77 : 1;
// coin fairies multiply everything earned per second
const fairyMult = () => Math.pow(FAIRY_STEP, own('fairy'));
// Everything that multiplies automatic production, in one place so the header total and each tool's figure agree.
const cpsMult = () => globalMult() * stackBonus() * rushMult() * fairyMult();
const cps = () => baseCps() * cpsMult() * (performance.now() < buffs.crewUntil ? 1.6 : 1);   // Crew Spell
// One tool's output: owned x base CPS x its own upgrades (2 per upgrade bought) x the multipliers above
const toolPer = u => u.cps * toolMult(u.id) * cpsMult();      // one of them, per second
const toolTotal = u => toolPer(u) * own(u.id);                 // all you own, per second
const rareBoost = () => 1 + .1 * own('fairy');   // each coin fairy: rare coins 10% more often
const glovesMult = () => Math.pow(GLOVES_STEP, own('gloves'));   // gloves: +25% coins per click for each pair
// music box: strikes in a steady rhythm (a note every 0.12 to 0.75 s) build a tune; stop and it fades
let musicNotes = 0, musicLast = -Infinity;
const MUSIC_GAP = [120, 750];
const musicLive = () => performance.now() - musicLast < MUSIC_GAP[1] ? musicNotes : 0;
const musicMult = () => 1 + MUSIC_PER_NOTE * own('musicbox') * musicLive();
function musicStrike(now){
  const gap = now - musicLast;
  musicNotes = gap >= MUSIC_GAP[0] && gap < MUSIC_GAP[1] ? Math.min(MUSIC_MAX_NOTES, musicNotes + 1) : gap < MUSIC_GAP[0] ? musicNotes : 0;
  musicLast = now;
}
// Click power is kept apart from automatic production: gloves, music box, mint mark and the stack bonus multiply the
// click itself. The Assay scale is the one deliberate link, adding 1% of your tools' own rate (before fairies, the
// stack bonus and gold rushes) and that part is not multiplied by the click bonuses.
const assayBonus = () => baseCps() * globalMult() * .01 * own('assay');
const clickPower = () => musicMult() * glovesMult() * (1 + .25*own('mark')) * globalMult() * stackBonus() * touchMult() + assayBonus();
const leanLimit = () => S.settings.slow ? 16 : 12;
const hasStackProtection = () => ['sticks', 'hands', 'base', 'nerves'].some(id => own(id) > 0);
// Clicking faster than this many times a second topples the stack at once.
const TOPPLE_CLICK_RATE = 7;
// How close the stack is to falling, 0 to 1: the lean, or how fast you are clicking, whichever is nearer its limit.
// It reaches 1 on the click before the stack goes (the 8th click in a second, or the lean passing its limit).
const clicksInLastSecond = () => { const now = performance.now(); return clickTimes.reduce((n, t) => n + (now - t < 1000), 0); };
// Clicking at the safe pace adds nothing; the meter fills as you click faster, and is full at 7 a second.
const toppleRisk = () => timeOn() || gravityOn() ? 0 : Math.min(1, Math.max(lean / leanLimit(), (clicksInLastSecond() - safeRate()) / Math.max(1, TOPPLE_CLICK_RATE - safeRate())));
const safeRate = () => 4 + own('base') + own('hands') + (S.settings.slow ? 3 : 0);
/* Ranking rating. How much you have earned counts, and so does how quickly you got it.
     rating = 100 * log10(1 + coins)                       size of the fortune
            +  80 * log10(1 + coins / (minutes + 10))      efficiency: coins per minute, with a 10 minute grace
            +  25 * log10(1 + best stack)                  tallest stack
   Logs keep a huge fortune from drowning out a clever run; the same coins in half the time are worth about +24. */
const ratingOf = (coins, seconds, best) => Math.round(
  100 * Math.log10(1 + coins) + 80 * Math.log10(1 + coins / (seconds / 60 + 10)) + 25 * Math.log10(1 + best));
const myRating = () => ratingOf(S.earnedAll, S.time, S.bestStack);
// Melting down: ingots grow with the cube root of a run's earnings, the first at 100M coins (about an hour in)
const MELT_FROM = 1e8;
const ingotsFor = () => Math.floor(Math.cbrt(S.earnedRun / MELT_FROM));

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
