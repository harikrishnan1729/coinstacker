'use strict';
/* Height scale and support sticks drawing */

/* ---------- height scale: a measuring tape along the left edge of the stack, counted in coins ---------- */
// Real-world heights: the roof opening is 3.5 m up (an ordinary roof is 3 to 4 m). In test mode that is 820 coins,
// so a coin counts as 4.27 mm; in the tall barn it is about 16,800 coins of 0.21 mm each.
// Birds and space below are placed by metres, not coin counts.
const COIN_MM = 3500 / ROOF_COIN_COUNT;
// The finest labelled step on the ruler: a tenth of a metre, or a centimetre for the thin coins of the tall barn.
const MIN_LABEL_STEP = TEST_MODE ? .1 : .01;
const coinsAtM = m => m * 1000 / COIN_MM;
const metresOf = coins => coins * COIN_MM / 1000;
function fmtMeters(m, dec){ return m.toLocaleString('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec}); }
// Lengths read in metres up to a kilometre, then in km.
// km once the step is 10 m or more; finer steps up high stay in metres so neighbouring marks differ.
function fmtLen(m, dec){
  if (m >= 1000 && dec <= -1) return fmtMeters(m / 1000, Math.max(0, dec + 3)) + ' km';
  return fmtMeters(m, Math.max(0, dec)) + ' m';
}
function niceStep(raw){
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1e-6, raw))));
  for (const m of [1, 2, 5, 10]) if (m * p >= raw - 1e-12) return m * p;
  return 10 * p;
}
// Coins per second added to the stack (smoothed). The labelled step starts at 0.1 m and grows with it.
let stackRate = 0, prevStackSeen = 0, labelStep = MIN_LABEL_STEP;
function drawScale(c, L, angle, first, end){
  if (L.n < 1) return;
  const sprite = stackSpriteHeight(), x0 = 9, depth = coinContactDepth(sprite);
  const yAt = m => m <= 0 ? stackCoinY(L.floorY, 0, sprite) + T : stackCoinY(L.floorY, Math.max(0, levelOfCoin(coinsAtM(m), L.total) - 1), sprite);
  // the ruler is fixed to the wall and spans everything on screen, so the marks above the stack are there waiting for it
  const levelAt = y => (L.floorY + TABLE_SEAT - depth - y) / T;
  const mMin = Math.max(0, metresOf(coinAtLevel(Math.max(0, levelAt(H + 20)), L.total))), mMax = metresOf(coinAtLevel(Math.max(1, levelAt(-20)), L.total));
  const mTop = metresOf(L.total), topY = yAt(mTop);
  // labelled step: 0.1 m to begin with, wider as the stack grows faster; never closer than about 34 px
  const spanPx = Math.max(60, Math.abs(yAt(mMin) - yAt(mMax)));
  const wanted = Math.max(MIN_LABEL_STEP, niceStep(metresOf(stackRate) * 8), niceStep(Math.max(1e-4, mMax - mMin) * 34 / spanPx));
  if (wanted > labelStep) labelStep = wanted;
  else if (wanted < labelStep / 2.6) labelStep = Math.max(MIN_LABEL_STEP, wanted);
  const step = Math.max(labelStep, niceStep(Math.max(1e-4, mMax - mMin) * 34 / spanPx));
  // unlabelled ticks in between, about 14 px apart at the finest, that divide the labelled step evenly
  const fine = Math.max(1e-4, mMax - mMin) * 14 / spanPx;
  let unit = step;
  for (const k of [100, 50, 20, 10, 5, 2, 1]) if (step / k >= fine - 1e-12){ unit = step / k; break; }
  const perMajor = Math.max(1, Math.round(step / unit));
  const dec = -Math.floor(Math.log10(step) + 1e-9);
  const ticks = [];
  for (let k = Math.max(0, Math.floor(mMin / unit)); k * unit <= mMax + 1e-9 && ticks.length < 300; k++){
    const m = k * unit;
    ticks.push({m, major: k % perMajor === 0, y: yAt(m)});
  }
  const inView = y => y > -14 && y < H + 14;
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const line = (draw, width, color) => { c.lineWidth = width; c.strokeStyle = color; draw(); c.stroke(); };
  // the rule down the left edge of the scene
  const rule = () => { c.beginPath(); c.moveTo(x0, Math.min(H + 10, yAt(0))); c.lineTo(x0, -10); };
  line(rule, 4, 'rgba(24,12,5,.85)'); line(rule, 1.6, '#f3dfb0');
  // tick marks pointing into the scene, longer at the labelled values
  const marks = major => () => { c.beginPath(); for (const t of ticks) if (t.major === major && inView(t.y)){ c.moveTo(x0, t.y); c.lineTo(x0 + (major ? 11 : 6), t.y); } };
  line(marks(false), 3.4, 'rgba(24,12,5,.85)'); line(marks(true), 4, 'rgba(24,12,5,.85)');
  line(marks(false), 1.3, '#d9bf8a'); line(marks(true), 1.8, '#f3dfb0');
  // numbers only on the labelled values, in metres
  c.font = '13px Pixelta, "Stack Arcade Counter", monospace'; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.lineWidth = 3.2; c.strokeStyle = 'rgba(24,12,5,.92)'; c.fillStyle = '#f6e4b8';
  for (const t of ticks){
    if (!t.major || !inView(t.y) || Math.abs(t.y - topY) < 15 || t.y < 7 || t.y > H - 5) continue;
    const label = t.m === 0 ? '0 m' : fmtLen(t.m, dec);
    c.strokeText(label, x0 + 16, t.y); c.fillText(label, x0 + 16, t.y);
  }
  // the current top of the stack, with a guide line across to the coins
  if (inView(topY)){
    // finer near the ground (thousandths of a metre for the thin coins of the tall barn), then m, then km
    const label = fmtLen(mTop, mTop < 10 ? (MIN_LABEL_STEP < .1 ? 3 : 2) : mTop < 1000 ? 1 : -1);
    c.font = '14px Pixelta, "Stack Arcade Counter", monospace';
    const w = c.measureText(label).width + 12, x = x0 + 14;
    const pose = towerPose(Math.max(0, projectedLevels(L.total) - 1), L, angle), guideEnd = pose.x - pose.width / 2 - 4;
    if (guideEnd > x + w + 6){
      c.setLineDash([3, 4]);
      const guide = () => { c.beginPath(); c.moveTo(x + w + 2, topY); c.lineTo(guideEnd, topY); };
      line(guide, 3, 'rgba(24,12,5,.7)'); line(guide, 1.3, '#ffd36b');
      c.setLineDash([]);
    }
    line(() => { c.beginPath(); c.moveTo(x0 - 5, topY); c.lineTo(x0 + 13, topY); }, 3.2, 'rgba(24,12,5,.9)');
    line(() => { c.beginPath(); c.moveTo(x0 - 5, topY); c.lineTo(x0 + 13, topY); }, 1.8, '#ffd36b');
    c.fillStyle = 'rgba(36,21,15,.94)'; c.strokeStyle = '#d9a93f'; c.lineWidth = 1.2;
    c.beginPath(); c.roundRect(x, topY - 9, w, 18, 3); c.fill(); c.stroke();
    c.fillStyle = '#ffd36b'; c.fillText(label, x + 6, topY + .5);
  }
  c.restore();
}
// Pixel-art supports are tiled in world coordinates, anchored to the table.
function drawSupportSticks(context, stackLayout){
  const level=own('sticks');
  if(!level || stackLayout.n<1)return;
  const art=supportArt(level), scale=Math.max(.6,Math.min(1,coinWidth()/150));
  const top=stackCoinY(stackLayout.floorY,stackLayout.n-1,stackSpriteHeight())-stackSpriteHeight()/2-7;
  const bottom=stackLayout.floorY, tileH=64*scale;
  if(bottom<-32 || top>H+32)return;
  const start=Math.max(top,0), end=Math.min(bottom,H);
  context.save();context.imageSmoothingEnabled=false;
  for(const side of [-1,1]){
    const center=stackLayout.cxm+side*(coinWidth()/2+16*scale+3);
    const x=Math.round(center-16*scale), width=32*scale;
    if(end>start){
      context.save();context.beginPath();context.rect(x,start,width,end-start);context.clip();
      const first=Math.max(0,Math.floor((bottom-end)/tileH));
      const last=Math.ceil((bottom-start)/tileH);
      for(let i=first;i<last;i++)context.drawImage(art.body,x,bottom-(i+1)*tileH,width,tileH);
      context.restore();
    }
    if(top>-32*scale && top<H+32)context.drawImage(art.cap,x,Math.round(top-18*scale),width,32*scale);
    if(bottom>=0 && bottom<H+16)context.drawImage(art.foot,x,Math.round(bottom-15*scale),width,16*scale);
  }
  context.restore();
}
