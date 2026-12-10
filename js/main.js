'use strict';
/* Main loop and start-up */

/* ---------- away earnings ---------- */
// A hidden or closed tab runs nothing, so the time missed is paid on return (the ranking server does the same).
// S.savedAt is how far earnings are paid up to. Spells and shining-coin rushes are not counted while away.
const AWAY_CAP = 8 * 3600;   // seconds; must match AWAY_CAP in worker/ranked.mjs
function payAway(){
  if (TEST_MODE) return;
  const now = Date.now(), since = S.savedAt;
  S.savedAt = now;
  const gap = Math.min(AWAY_CAP, (now - since) / 1000);
  if (!since || gap < 5) return;
  const boosted = Math.max(0, Math.min(now, inviteBoostUntil()) - (now - gap * 1000)) / 1000;   // seconds inside an invite boost
  const g = baseCps() * (globalMult() / buffMult()) * stackBonus() * fairyMult() * (gap + boosted);
  if (!(g > 0)) return;
  S.coins += g; S.earnedRun += g; S.earnedAll += g; S.stack += g;
  if (S.stack > S.bestStack) S.bestStack = S.stack;
  prevStackSeen = S.stack;
  if (gap >= 60){
    const label = `While you were away +${fmt(g)}`;
    const show = () => {   // after the loading splash has gone
      if (document.getElementById('loader')) return setTimeout(show, 500);
      floatText(innerWidth / 2, innerHeight / 2, label, 'away');
      announce(label);
    };
    show();
  }
}

/* ---------- loop ---------- */
let last = performance.now(), uiAcc = 0, fullAcc = 0;
function frame(now){
  const dt = Math.min(.1, (now - last)/1000); last = now;
  updateAmbience();
  if (VISIT_MODE) {
    drawStack(now/1000, dt);
    requestAnimationFrame(frame);
    return;
  }
  payAway();
  const c = cps();
  if (c > 0) {
    const g = c*dt;
    S.coins += g; S.earnedRun += g; S.earnedAll += g; S.stack += g;
    if (S.stack > S.bestStack) S.bestStack = S.stack;
    dropAcc += dt * Math.min(4, .5 + Math.log10(1 + c));
    if (dropAcc >= 1 && drops.length < 6 && !S.settings.reduce) { dropAcc = 0;
      const L = layout(), tp = topPoint(now/1000);
      drops.push({sprite: stackSprite(Math.max(0, L.n - 1), L), x: tp.x + (Math.random() - .5)*24, y: Math.min(40, tp.y - 70), vy: 0}); }
    if (dropAcc > 2) dropAcc = 0;
  }
  S.time += dt;
  // clicks in the last second, eased so the wobble builds and settles smoothly
  { const clicksNow = clickTimes.filter(t => now - t < 1000).length;
    wobbleLevel += (clicksNow - wobbleLevel) * (1 - Math.exp(-dt / (clicksNow > wobbleLevel ? .25 : .7))); }
  // how fast the stack is growing, in coins per second, for the scale
  { const delta = S.stack - prevStackSeen; prevStackSeen = S.stack;
    stackRate += ((delta > 0 ? delta / Math.max(dt, .001) : 0) - stackRate) * (1 - Math.exp(-dt / 2.5)); }
  lean = Math.max(0, lean*Math.exp(-dt*(S.settings.slow ? 1.1 : .9)) - .4*dt);
  shownLean += (lean - shownLean)*Math.min(1, dt*12);
  updateCamera(dt);
  drawStack(now/1000, dt);
  drawFx(now, dt);
  uiAcc += dt; fullAcc += dt;
  if (uiAcc > .1) { uiAcc = 0; const f = fullAcc > 1; if (f) fullAcc = 0; ui(f); }
  requestAnimationFrame(frame);
}

restoreRun();
showStrikeCoin(rollCoin());
buildStore(); showDetail(null); applySettings();
new ResizeObserver(resize).observe($('stage'));
addEventListener('resize', resize);
resize(); ui(true);
try { if (!VISIT_MODE) renderLb(); } catch (e) { console.warn('leaderboard skipped', e); }
requestAnimationFrame(frame);
