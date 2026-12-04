'use strict';
/* A pixel-art aura around the coin stack, in the colour of the potion just used.
   drawStack() calls drawPotionAura() before the coins, so the glow sits behind them. */
const AURA_COLORS = {timespell: '#5fd0ea', rainspell: '#3fd68c', crewspell: '#b183ee', gambler: '#e8404c',
  featherfall: '#cfe8ff', mighty: '#5578ff', phoenix: '#ffa233'};
const AURA_BURST_MS = 4000;          // potions that act at once glow this long
let aura = null, auraMighty = null;  // {name, since, until}

function startAura(name){
  const now = performance.now();
  aura = {name, since: now, until: now + AURA_BURST_MS};
}
document.addEventListener('magic', ({detail}) => {
  if (detail?.phase === 'start' && AURA_COLORS[detail.name]) startAura(detail.name);
});

// Timed spells last as long as the spell itself (and stop early if the stack falls).
function auraLeft(now){
  if (aura.name === 'timespell') return magic.timeUntil - now;
  if (aura.name === 'rainspell') return magic.rainUntil - now;
  if (aura.name === 'crewspell') return buffs.crewUntil - now;
  return aura.until - now;
}

// Called twice by drawStack(): before the coins for the far half of each orbit, after them for the near half.
function drawPotionAura(c, L, angle, front){
  // the Production Spell is bought, not cast: glow when it is first taken
  const mighty = !!own('mighty');
  if (auraMighty === false && mighty) startAura('mighty');
  auraMighty = mighty;
  if (!aura) return;
  const now = performance.now(), left = auraLeft(now);
  if (left <= 0){ aura = null; return; }
  if (!L.n) return;

  const P = 4;                                    // size of one aura "pixel"
  const t = S.settings.reduce ? 0 : now / 1000;
  const fade = S.settings.reduce ? 1 : Math.min(1, (now - aura.since) / 300, left / 600);
  const snap = v => Math.round(v / P) * P;
  const zero = stackCoinY(L.floorY, 0, towerPose(0, L, angle).height);
  const step = zero - stackCoinY(L.floorY, 1, towerPose(0, L, angle).height);
  const topY = stackCoinY(L.floorY, L.n - 1, towerPose(L.n - 1, L, angle).height);
  const reach = Math.max(0, Math.min(H, L.floorY) - topY);      // how much stack there is to circle

  c.save();
  c.fillStyle = AURA_COLORS[aura.name];
  c.shadowColor = AURA_COLORS[aura.name]; c.shadowBlur = 11;   // a soft glow around the hard pixels
  // Three comets, a third of a turn apart, each circling the stack at its own height and bobbing gently.
  for (let ring = 0; ring < 3; ring++){
    const depth = Math.min(reach, 28 + ring * 62);
    const y = topY + depth + Math.sin(t * 1.6 + ring * 2.1) * 9;
    const i = Math.max(0, Math.min(L.n - 1, Math.round((zero - y) / step)));
    const pose = towerPose(i, L, angle);
    const rx = pose.width / 2 + 18, ry = rx * .27;
    const head = t * 3.4 + ring * Math.PI * 2 / 3;
    for (let k = 46; k >= 0; k--){                // tail first, so the head sits on top of it
      const a = head - k * .075, near = Math.sin(a) >= 0;
      if (near !== !!front) continue;
      const strength = 1 - k / 47;
      const size = k < 3 ? P * 3 : k < 16 ? P * 2 : P;
      const x = pose.x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
      c.globalAlpha = fade * (.22 + .78 * strength) * (near ? 1 : .65);
      c.fillRect(snap(x - size / 2), snap(py - size / 2), size, size);
      if (k < 16 && k % 4 === 0) c.fillRect(snap(x - size / 2), snap(py - size / 2), size, size);   // brighter bloom toward the head
      if (k === 0){                               // a bright pixel core on the leading star
        c.save(); c.fillStyle = '#ffffff'; c.fillRect(snap(x - P / 2), snap(py - P / 2), P, P); c.restore();
      }
    }
  }
  c.restore();
}
