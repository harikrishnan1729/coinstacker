'use strict';
/* Main loop and start-up */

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
