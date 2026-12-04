'use strict';
/* Time of day and weather.
   Time relights the scene rather than tinting it: the sky itself changes (dawn and dusk colours, a night sky
   with moon and stars), the sun moves with the hour and casts rays among the trees and a beam in through the
   skylight, and the trees, the barn and the stack each get their own light level.
   Weather is outdoors only: its layers sit behind the barn painting, so it shows above the roof and through the
   skylight, never inside. Normal play follows the player's clock; test mode adds pickers for both. */

(() => {   // its own scope: the other scripts share one global namespace
const outdoorAnchor = tabletop.querySelector('.farmhouse-exterior');
const mk = (tag, cls) => { const el = document.createElement(tag); el.className = cls; el.setAttribute('aria-hidden', 'true'); return el; };

// the sky: under everything else in the scene
const skyLayer = mk('div', 'atmo-sky');
const skyDawn = mk('div', 'atmo-sky-dawn'), skyDusk = mk('div', 'atmo-sky-dusk'), skyNight = mk('div', 'atmo-sky-night');
const skyStars = mk('div', 'atmo-stars'), skySun = mk('div', 'atmo-sun'), skyMoon = mk('div', 'atmo-moon');
skyLayer.append(skyDawn, skyDusk, skyNight, skyStars, skyMoon, skySun);
tabletop.prepend(skyLayer);

// outdoors: in front of the back trees, behind the barn painting
const raysCanvas = mk('canvas', 'atmo-out atmo-rays'), climateTint = mk('div', 'atmo-out atmo-tint'),
      weatherCanvas = mk('canvas', 'atmo-out atmo-weather'), flashLayer = mk('div', 'atmo-out atmo-flash');
for (const el of [climateTint, weatherCanvas, flashLayer]) tabletop.insertBefore(el, outdoorAnchor);
// rays fall in front of the leaves too, but stop at the roof line (inside, the skylight beam takes over)
$('treesFront').after(raysCanvas);
const raysCtx = raysCanvas.getContext('2d'), weatherCtx = weatherCanvas.getContext('2d');
const windowLight = tabletop.querySelector('.window-light');

// what each kind of light falls on
const OUT_ELS = [$('treesBack'), $('treesFront'), tabletop.querySelector('.skylight-back')];
const IN_ELS = [...tabletop.querySelectorAll('.farmhouse-exterior, .barn-part, .skylight-cover, .skylight-front, .farmhouse-floor, .table-props')];
const STACK_ELS = [$('stackCanvas'), $('stackGhost')];
const sceneLightEl = tabletop.querySelector('.scene-light');

/* ---------- the four looks, blended by the hour ---------- */
// out / inn / stk: [brightness, saturation, warmth] for the trees, the barn and the coins
const LOOKS = {
  day:   {sky:[0, 0, 0], stars:0,   moon:0, sun:1, sunCol:[255, 246, 222], rays:.75, rayCol:[255, 238, 190], out:[1, 1, 0],       inn:[1, 1, 0],      stk:[1.02, 1.1, 0],      glow:0, beam:.42, beamCol:[255, 226, 166], scene:1},
  dawn:  {sky:[1, 0, 0], stars:.1,  moon:0, sun:1, sunCol:[255, 196, 150], rays:.65, rayCol:[255, 176, 126], out:[.8, .9, .24],    inn:[.82, .94, .16], stk:[.98, 1.12, .06], glow:0, beam:.4,  beamCol:[255, 172, 118], scene:.8},
  dusk:  {sky:[0, 1, 0], stars:.18, moon:0, sun:1, sunCol:[255, 156, 86],  rays:.7,  rayCol:[255, 138, 68],  out:[.68, 1.05, .34], inn:[.74, .95, .28], stk:[1, 1.15, .08],     glow:0, beam:.45, beamCol:[255, 134, 62],  scene:.7},
  night: {sky:[0, 0, 1], stars:1,   moon:1, sun:0, sunCol:[255, 200, 150], rays:.2,  rayCol:[168, 192, 255], out:[.32, .55, 0],    inn:[.44, .6, 0],    stk:[1.01, 1.17, .04],    glow:0, beam:.26, beamCol:[150, 178, 255], scene:.3}
};
const HOURS = [[0, 'night'], [4.8, 'night'], [6.2, 'dawn'], [7.6, 'day'], [17, 'day'], [18.4, 'dusk'], [19.6, 'night'], [24, 'night']];
const lerp = (a, b, f) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * f) : a + (b - a) * f;
function lookAt(hour){
  let i = 0; while (hour >= HOURS[i + 1][0]) i++;
  const [h0, k0] = HOURS[i], [h1, k1] = HOURS[i + 1], f = h1 > h0 ? (hour - h0) / (h1 - h0) : 0;
  const a = LOOKS[k0], b = LOOKS[k1], out = {};
  for (const key of Object.keys(a)) out[key] = lerp(a[key], b[key], f);
  return out;
}
// where the sun is: rises low on the left, high at noon, sets low on the right
function sunAt(hour){
  const t = Math.max(0, Math.min(1, (hour - 5.6) / 14.4));
  return {x: 4 + 92 * t, y: 2 + 58 * (1 - Math.sin(Math.PI * t)), up: t > 0 && t < 1};
}

/* ---------- weather ---------- */
// out: [brightness, saturation, warmth] added to the outdoor light; light: how much sun gets through
const CLIMATES = {
  clear:  {tint:'none', out:[1, 1, 0], light:1},
  cloudy: {tint:'rgba(150,160,172,.3)', out:[.88, .7, 0], light:.3},
  rain:   {tint:'rgba(70,86,110,.36)', out:[.76, .65, 0], light:.08, drops:'rain', n:170},
  storm:  {tint:'rgba(28,36,56,.52)', out:[.58, .5, 0], light:0, drops:'rain', n:300, lightning:true},
  snow:   {tint:'linear-gradient(180deg,rgba(214,226,244,.44),rgba(236,242,250,.32))', out:[1.02, .6, 0], light:.35, drops:'snow', n:140},
  fog:    {tint:'linear-gradient(180deg,rgba(222,228,234,.74),rgba(222,228,234,.56))', out:[.96, .55, 0], light:.2, drops:'fog', n:9},
  dust:   {tint:'linear-gradient(180deg,rgba(196,128,56,.46),rgba(160,98,44,.36))', out:[.86, .9, .3], light:.45, drops:'dust', n:150}
};

/* ---------- state ---------- */
let atmoMode = 'clock', climateKey = 'clear', lastHour = -1, lastAir = -1, lastRays = '', W = 0, H = 0;
// 1 in the air we breathe, fading to 0 by the time the sky goes dark: weather and the day or night sky end where space begins
const airAt = () => { const m = typeof metresOf === 'function' ? metresOf(typeof shownStack === 'function' ? shownStack() : S.stack) : 0, t = Math.max(0, Math.min(1, (m - SKY_CLOUDS_TOP_M) / (SKY_DARK_FROM_M - SKY_CLOUDS_TOP_M))); return 1 - t * t * (3 - 2 * t); };
const filterOf = ([b, s, w]) => Math.abs(b - 1) < .005 && Math.abs(s - 1) < .005 && w < .005 ? 'none'
  : `brightness(${b.toFixed(3)}) saturate(${s.toFixed(3)}) sepia(${w.toFixed(3)})`;
function setFilter(els, f){ for (const el of els) if (el && el.__atmo !== f){ el.__atmo = f; el.style.filter = f === 'none' ? '' : f; } }
const rgba = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`;

function hourNow(){
  if (atmoMode === 'cycle') return (performance.now() / 2000) % 24;   // a whole day in 48 seconds
  if (atmoMode === 'clock'){ const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  return {dawn: 6.4, day: 9, dusk: 18.5, night: 23}[atmoMode];
}

function applyAtmosphere(force){
  const hour = hourNow(), air = airAt();
  if (!force && Math.abs(hour - lastHour) < .02 && Math.abs(air - lastAir) < .01) return;
  lastHour = hour; lastAir = air;
  const p = lookAt(hour), c = CLIMATES[climateKey], sun = sunAt(hour);
  skyDawn.style.opacity = p.sky[0] * air; skyDusk.style.opacity = p.sky[1] * air; skyNight.style.opacity = p.sky[2] * air;
  skyStars.style.opacity = p.stars * (c.light > .25 ? 1 : .15) * air;
  skyMoon.style.opacity = p.moon * (c.light > .25 ? 1 : .25) * air;
  const sunA = (sun.up ? p.sun * Math.max(.12, c.light) : 0) * air;
  skySun.style.opacity = sunA;
  skySun.style.left = sun.x + '%'; skySun.style.top = sun.y + '%';
  skySun.style.setProperty('--sun', rgba(p.sunCol, 1)); skySun.style.setProperty('--sun-soft', rgba(p.sunCol, .5)); skySun.style.setProperty('--sun-haze', rgba(p.sunCol, .16));
  setFilter(OUT_ELS, filterOf([p.out[0] * c.out[0], p.out[1] * c.out[1], Math.min(1, p.out[2] + c.out[2])]));
  setFilter(IN_ELS, filterOf(p.inn));
  // the coins get only a slight lift in brightness in the dark, so they can be seen; they give off no light
  setFilter(STACK_ELS, filterOf(p.stk));
  if (sceneLightEl) sceneLightEl.style.opacity = p.scene;
  if (windowLight){
    windowLight.style.setProperty('--beam', rgba(p.beamCol, 1));
    windowLight.style.opacity = (p.beam * (p.moon > .5 ? 1 : Math.max(.1, c.light))).toFixed(3);
  }
  climateTint.style.background = c.tint; climateTint.style.opacity = air; weatherCanvas.style.opacity = air; atmoAir = air;
  // rays come from the sun by day and, faintly, from the moon at night
  const night = p.moon > .5, t = Math.max(0, Math.min(1, (hour - 5.6) / 14.4));
  const raysA = p.rays * (night ? (c.light > .25 ? 1 : 0) : (sun.up ? c.light : 0)) * air;
  drawRays(night ? {x: 80, y: 13} : sun, p.rayCol, raysA);   // from the moon (upper right) or the sun
}

/* ---------- sun rays ---------- */
function sizeCanvases(){
  const r = tabletop.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
  W = r.width; H = r.height;
  for (const [cv, ctx] of [[raysCanvas, raysCtx], [weatherCanvas, weatherCtx]]){
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  lastRays = '';
}
// Broad, nearly parallel shafts coming in from off screen (the sun is far away), slanting with its height:
// low from the left in the morning, straight down at noon, low from the right in the evening.
const SHAFTS = Array.from({length: 11}, (_, i) => {
  const r = k => { const x = Math.sin((i + 1) * 12.9898 * k) * 43758.5453; return x - Math.floor(x); };
  return {off: -.62 + i * .124 + (r(1) - .5) * .06, width: .016 + r(2) * .045, len: .75 + r(3) * .5, strength: .45 + r(4) * .55};
});
// When the sun or moon is on screen its rays spread out from the disc itself; only a source off screen sends
// parallel shafts in from the edge on its side.
function drawRays(src, col, alpha){
  const key = [src.x.toFixed(1), src.y.toFixed(1), col.map(Math.round).join(), alpha.toFixed(2), W, H].join('|');
  if (key === lastRays) return;
  lastRays = key;
  raysCtx.clearRect(0, 0, W, H);
  if (alpha < .01) return;
  const diag = Math.hypot(W, H), sx = W * src.x / 100, sy = H * src.y / 100;
  const onScreen = src.x >= 0 && src.x <= 100 && src.y >= 0 && src.y <= 100;
  raysCtx.save();
  raysCtx.filter = 'blur(5px)';
  raysCtx.globalCompositeOperation = 'lighter';
  const shaft = (x0, y0, ang, len, w0, w1, a) => {
    const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, tx = x0 + dx * len, ty = y0 + dy * len;
    const g = raysCtx.createLinearGradient(x0, y0, tx, ty);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(.4, rgba(col, a * .4)); g.addColorStop(1, rgba(col, 0));
    raysCtx.fillStyle = g;
    raysCtx.beginPath(); raysCtx.moveTo(x0 - nx * w0, y0 - ny * w0); raysCtx.lineTo(tx - nx * w1, ty - ny * w1);
    raysCtx.lineTo(tx + nx * w1, ty + ny * w1); raysCtx.lineTo(x0 + nx * w0, y0 + ny * w0); raysCtx.fill();
  };
  if (onScreen){
    // in open sky the sun (or moon) just shines: a soft bloom and a faint, even starburst round the disc
    const bloom = raysCtx.createRadialGradient(sx, sy, 0, sx, sy, diag * .16);
    bloom.addColorStop(0, rgba(col, alpha * .55)); bloom.addColorStop(.35, rgba(col, alpha * .16)); bloom.addColorStop(1, rgba(col, 0));
    raysCtx.fillStyle = bloom; raysCtx.fillRect(sx - diag * .16, sy - diag * .16, diag * .32, diag * .32);
    SHAFTS.forEach((sh, i) => {
      const ang = 2 * Math.PI * i / SHAFTS.length + .3;
      shaft(sx, sy, ang, diag * (.07 + .05 * sh.len), diag * .002, diag * .007, alpha * .3 * sh.strength);
    });
  } else {
    const ang = Math.atan2(sy < 0 ? 1 : 0, sx < 0 ? 1 : -1) || Math.PI / 2, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
    const ex = Math.min(W, Math.max(0, sx)), ey = Math.min(H, Math.max(0, sy));
    for (const sh of SHAFTS) shaft(ex + nx * sh.off * W - dx * diag * .1, ey + ny * sh.off * W - dy * diag * .1, ang, diag * sh.len, diag * sh.width, diag * sh.width * 1.7, alpha * sh.strength * .95);
  }
  raysCtx.restore();
}

/* ---------- falling weather ---------- */
let atmoAir = 1, particles = [], weatherRaf = 0, lastFrame = 0, nextBolt = 0, boltAt = -1e9;
function spawn(kind, scatter){
  const x = Math.random() * W, y = scatter ? Math.random() * H : -10;
  if (kind === 'rain') return {x, y, v: 520 + Math.random() * 300, len: 10 + Math.random() * 12, a: .25 + Math.random() * .3};
  if (kind === 'snow') return {x, y, v: 28 + Math.random() * 40, r: 1 + Math.random() * 2.4, sway: Math.random() * 6.28, a: .6 + Math.random() * .4};
  if (kind === 'dust') return {x: scatter ? x : -10, y: Math.random() * H, v: 150 + Math.random() * 220, r: .8 + Math.random() * 1.8, wob: Math.random() * 6.28, a: .25 + Math.random() * .35};
  return {x, y: Math.random() * H, v: 6 + Math.random() * 10, r: W * (.16 + Math.random() * .2), a: .1 + Math.random() * .14};   // a bank of fog
}
function setClimate(key){
  climateKey = key;
  const c = CLIMATES[key];
  particles = [];
  for (let i = 0; i < (c.n || 0); i++) particles.push(spawn(c.drops, true));
  weatherCtx.clearRect(0, 0, W, H); flashLayer.style.opacity = 0;
  applyAtmosphere(true);
  if (!weatherRaf && (c.drops || c.lightning)) weatherRaf = requestAnimationFrame(weatherFrame);
}
function weatherFrame(now){
  weatherRaf = 0;
  const c = CLIMATES[climateKey], kind = c.drops, still = S.settings.reduce;   // reduced motion: no falling weather or lightning
  const dt = Math.min(.05, (now - lastFrame) / 1000 || .016); lastFrame = now;
  weatherCtx.clearRect(0, 0, W, H);
  if (kind && !still && atmoAir > .02){
    for (const p of particles){
      if (kind === 'rain'){
        p.y += p.v * dt; p.x -= p.v * .18 * dt;
        weatherCtx.strokeStyle = `rgba(190,210,240,${p.a})`; weatherCtx.lineWidth = 1;
        weatherCtx.beginPath(); weatherCtx.moveTo(p.x, p.y); weatherCtx.lineTo(p.x + p.len * .18, p.y - p.len); weatherCtx.stroke();
        if (p.y > H) Object.assign(p, spawn('rain', false), {x: Math.random() * W * 1.2});
      } else if (kind === 'snow'){
        p.y += p.v * dt; p.sway += dt * 1.6; p.x += Math.sin(p.sway) * 18 * dt;
        weatherCtx.fillStyle = `rgba(255,255,255,${p.a})`; weatherCtx.beginPath(); weatherCtx.arc(p.x, p.y, p.r, 0, 6.283); weatherCtx.fill();
        if (p.y > H) Object.assign(p, spawn('snow', false));
      } else if (kind === 'dust'){
        p.x += p.v * dt; p.wob += dt * 3; p.y += Math.sin(p.wob) * 22 * dt;
        weatherCtx.fillStyle = `rgba(214,160,96,${p.a})`; weatherCtx.beginPath(); weatherCtx.arc(p.x, p.y, p.r, 0, 6.283); weatherCtx.fill();
        if (p.x > W + 10) Object.assign(p, spawn('dust', false));
      } else {
        p.x += p.v * dt; if (p.x - p.r > W) p.x = -p.r;
        const g = weatherCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(240,244,248,${p.a})`); g.addColorStop(1, 'rgba(240,244,248,0)');
        weatherCtx.fillStyle = g; weatherCtx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
    }
  }
  if (c.lightning && !still && atmoAir > .02){
    if (now > nextBolt){ boltAt = now; nextBolt = now + 2500 + Math.random() * 6000; }
    const age = now - boltAt;   // two quick flashes, then it fades
    flashLayer.style.opacity = atmoAir * (age < 90 ? .75 : age < 150 ? .1 : age < 240 ? .55 : age < 600 ? Math.max(0, .55 - (age - 240) / 650) : 0);
  } else flashLayer.style.opacity = 0;
  if (kind || c.lightning) weatherRaf = requestAnimationFrame(weatherFrame);
}

/* ---------- keep the outdoor layers out of the barn floor area, and in step with the clock ---------- */
const floorEl2 = tabletop.querySelector('.farmhouse-floor');
function clipOutdoors(){
  if (floorEl2 && floorEl2.style.top) tabletop.style.setProperty('--atmo-floor', floorEl2.style.top);
  if (typeof exteriorTreeLimit === 'number') tabletop.style.setProperty('--atmo-roof', Math.round(exteriorTreeLimit) + 'px');
}
if (floorEl2) new MutationObserver(clipOutdoors).observe(floorEl2, {attributes: true, attributeFilter: ['style']});
new ResizeObserver(() => { sizeCanvases(); applyAtmosphere(true); }).observe(tabletop);
sizeCanvases(); clipOutdoors(); applyAtmosphere(true);
setInterval(() => applyAtmosphere(false), 250);

// test mode: pick any time of day and any weather
for (const id of ['testTimeWrap', 'testClimateWrap']) $(id).hidden = !TEST_MODE || VISIT_MODE;
if (TEST_MODE && !VISIT_MODE){
  $('testTime').addEventListener('change', e => { atmoMode = e.target.value; applyAtmosphere(true); });
  $('testClimate').addEventListener('change', e => setClimate(e.target.value));
}
})();
