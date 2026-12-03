'use strict';
/* Coins flying to the stack */

/* ---------- fx overlay: coins flying to the stack ---------- */
const fx = $('fx'), fxc = fx.getContext('2d');
let flyers = [], fxDirty = false;
function launch(fromX, fromY, n, sprite){
  if (S.settings.reduce) return;
  const sr = canvasRect();
  for (let i=0;i<n && flyers.length<60;i++)
    flyers.push({sprite, sx: fromX + (Math.random()-.5)*60, sy: fromY + (Math.random()-.5)*40, t: 0, d: .45 + Math.random()*.2, ox: sr.left, oy: sr.top, lift: 120 + Math.random()*80});
}
function drawFx(now, dt){
  if (!flyers.length && !fxDirty) return;
  fxc.clearRect(0,0,innerWidth,innerHeight);
  fxDirty = flyers.length > 0;
  if (!flyers.length) return;
  const tp = topPoint(now/1000), sr = canvasRect();
  for (let i=flyers.length-1;i>=0;i--){
    const f = flyers[i]; f.t += dt/f.d;
    if (f.t >= 1) { flyers.splice(i,1); continue; }
    const e = 1 - Math.pow(1 - f.t, 2), tx = sr.left + tp.x, ty = sr.top + tp.y;
    const mx = (f.sx + tx)/2, my = Math.min(f.sy, ty) - f.lift;
    const x = (1-e)*(1-e)*f.sx + 2*(1-e)*e*mx + e*e*tx, y = (1-e)*(1-e)*f.sy + 2*(1-e)*e*my + e*e*ty;
    const width = DW * .31 * (1 - e) + tp.width * e;
    const height = width * .265;
    fxc.globalAlpha = f.t > .85 ? (1-f.t)/.15 : 1;
    fxc.drawImage(f.sprite, x - width / 2, y - height / 2, width, height);
  }
  fxc.globalAlpha = 1;
}
