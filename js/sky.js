'use strict';
/* Above the tree tops: birds flying past, the clouds thinning out, then the sky darkens into outer space */

// Real heights, in metres. Birds fly from the tree tops up to about 1.2 km, clouds thin out above 6 km,
// the sky darkens from 20 km and space proper starts at 100 km (the Karman line).
const SKY_BIRDS_FROM_M = 12, SKY_BIRDS_TO_M = 1200, SKY_CLOUDS_TOP_M = 6000, SKY_DARK_FROM_M = 20000, SKY_SPACE_M = 100000;
const TEST_BIRD_COINS = Math.round(coinsAtM(150)), TEST_SPACE_COINS = Math.round(coinsAtM(100000));
const skyFx = $('skyFx'), skx = skyFx.getContext('2d');

const skyRand = (() => { let s = 90210; return () => { s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; })();
const STARS = Array.from({length: 240}, () => ({x: skyRand(), y: skyRand(), r: .4 + skyRand() * 1.3, tw: skyRand() * 6.28, depth: .08 + skyRand() * .35}));
const smooth01 = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };

/* ---------- birds: flocks cross the background while you are at bird height ---------- */
// At real scale the screen shows well under a metre of height, so birds are not pinned to exact altitudes:
// flocks keep crossing the sky while you are among them, and slide down a little as you climb past.
const flocks = [];
let nextFlockIn = 0;
function spawnFlock(){
  const dir = Math.random() < .5 ? -1 : 1, size = .55 + Math.random() * .7;
  flocks.push({dir, size, x: dir > 0 ? -60 : W + 60, y: H * (.06 + Math.random() * .38),   // against the sky, above the horizon
    speed: 28 + Math.random() * 50, flap: 5 + Math.random() * 3, phase: Math.random() * 9, birds: 1 + Math.floor(Math.random() * 6)});
}
function drawBird(c, x, y, s, flapPhase){
  const f = Math.sin(flapPhase), tip = y - s * .55 * f;
  c.beginPath();
  c.moveTo(x - s, tip + s * .1);
  c.quadraticCurveTo(x - s * .45, y - s * .5 * f - s * .25, x, y);
  c.quadraticCurveTo(x + s * .45, y - s * .5 * f - s * .25, x + s, tip + s * .1);
  c.stroke();
}
function drawBirds(c, t, dt, climbed, density){
  if (density > .05 && flocks.length < 4 && (nextFlockIn -= dt) <= 0){ spawnFlock(); nextFlockIn = 1.2 + Math.random() * 3; }
  const cw = coinWidth();
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#26324a';
  c.globalAlpha = .85 * density;
  for (let i = flocks.length - 1; i >= 0; i--){
    const f = flocks[i];
    f.x += f.dir * f.speed * dt;
    f.y += climbed * .3;                     // far away: they slip down slowly as you rise
    const s = cw * .2 * f.size, lead = f.x;
    if ((f.dir > 0 && lead - f.birds * s * 2 > W + 40) || (f.dir < 0 && lead + f.birds * s * 2 < -40) || f.y > H + 40){ flocks.splice(i, 1); continue; }
    c.lineWidth = Math.max(1.2, s * .17);
    for (let k = 0; k < f.birds; k++){
      // a loose V behind the leader
      const side = k % 2 ? 1 : -1, rank = Math.ceil(k / 2);
      const bx = lead - f.dir * rank * s * 2.6, by = f.y + side * rank * s * 1.05 + (k ? Math.sin(t * .7 + k) * s * .2 : 0);
      drawBird(c, bx, by, s * (1 - rank * .05), t * f.flap + k * 1.3 + f.phase);
    }
  }
  c.restore();
}

/* ---------- clouds thin out, then space ---------- */
function drawClearSky(c, amount){
  // the same blue as the painted sky, without its clouds, laid over them as you climb above cloud height
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1f6fc4'); g.addColorStop(.3, '#3b8fdc'); g.addColorStop(.62, '#6fb4ec'); g.addColorStop(.86, '#a9d5f4'); g.addColorStop(1, '#d6ecf8');
  c.globalAlpha = amount; c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function drawSpace(c, t, amount, bodies, climbTotal){
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#01020a'); g.addColorStop(.55, '#070a24'); g.addColorStop(1, '#1a1850');
  c.globalAlpha = amount; c.fillStyle = g; c.fillRect(0, 0, W, H);
  // a faint nebula
  const n = c.createRadialGradient(W * .72, H * .3, 10, W * .72, H * .3, W * .7);
  n.addColorStop(0, 'rgba(120,70,190,.22)'); n.addColorStop(.5, 'rgba(60,70,170,.1)'); n.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = n; c.fillRect(0, 0, W, H);
  // the thin blue line of the atmosphere glowing below you
  const glow = c.createLinearGradient(0, H, 0, H * .62);
  glow.addColorStop(0, 'rgba(110,175,255,.55)'); glow.addColorStop(.35, 'rgba(70,120,230,.18)'); glow.addColorStop(1, 'rgba(40,60,160,0)');
  c.globalAlpha = amount; c.fillStyle = glow; c.fillRect(0, H * .62, W, H * .38);
  // stars drift slowly down as you climb; nearer ones move faster
  const star = amount * amount;
  c.fillStyle = '#fff';
  for (const s of STARS){
    const y = ((s.y * H + climbTotal * s.depth * .05) % H + H) % H;
    const tw = S.settings.reduce ? 1 : .65 + .35 * Math.sin(t * 2.2 + s.tw);
    c.globalAlpha = star * tw * (.5 + s.depth);
    c.fillRect(s.x * W, y, s.r, s.r);
  }
  if (bodies > 0){
    const k = Math.min(W, H);
    // moon, far enough away to sit still in the sky
    { const x = W * .76, y = H * .2, r = k * .1;
      c.globalAlpha = bodies;
      const m = c.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
      m.addColorStop(0, '#fbf6e6'); m.addColorStop(.7, '#d8d2bd'); m.addColorStop(1, '#9d98a0');
      c.fillStyle = m; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(120,115,125,.35)';
      for (const [dx, dy, rr] of [[-.3, -.15, .2], [.25, .2, .26], [.05, -.45, .12], [-.1, .45, .15], [.45, -.2, .1]]){ c.beginPath(); c.arc(x + dx * r, y + dy * r, rr * r, 0, 6.2832); c.fill(); } }
    // a ringed planet, smaller and further off
    { const x = W * .36, y = H * .1, r = k * .055;
      c.globalAlpha = bodies * .9;
      const p = c.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
      p.addColorStop(0, '#f0b27a'); p.addColorStop(.6, '#c4693f'); p.addColorStop(1, '#6b2f26');
      c.lineWidth = r * .14; c.strokeStyle = 'rgba(235,205,160,.75)';
      c.beginPath(); c.ellipse(x, y, r * 1.9, r * .5, -.35, Math.PI, Math.PI * 2); c.stroke();   // back half of the ring
      c.fillStyle = p; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
      c.beginPath(); c.ellipse(x, y, r * 1.9, r * .5, -.35, 0, Math.PI); c.stroke(); }            // front half
  }
  // an occasional shooting star
  if (!S.settings.reduce){
    const k = (t % 7) / 1.1;
    if (k < 1){
      const sx0 = W * (.15 + .5 * ((Math.floor(t / 7) * .37) % 1)), sy0 = H * .12 + k * 20;
      const x = sx0 + k * W * .35, y = sy0 + k * H * .3, tail = c.createLinearGradient(x, y, x - 70, y - 24);
      tail.addColorStop(0, 'rgba(255,255,255,.9)'); tail.addColorStop(1, 'rgba(255,255,255,0)');
      c.globalAlpha = amount * (1 - k); c.strokeStyle = tail; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 70, y - 24); c.stroke();
    }
  }
}

let skyShown = false, skyLastT = 0, skyLastClimb = 0, skyPos = '';
function drawSkyFx(L, t){
  // the painted clouds scroll one coin per coin climbed, even far up where the stack below is squeezed
  const climb = climbedPx();
  const pos = `center ${(climb * .35 % 1280).toFixed(1)}px, center`;
  if (pos !== skyPos){ skyPos = pos; tabletop.style.backgroundPosition = pos; }
  const dt = Math.min(.1, Math.max(0, t - skyLastT)); skyLastT = t;
  const climbed = climb - skyLastClimb; skyLastClimb = climb;

  const m = metresOf(L.total || 0);
  const birds = smooth01((m - SKY_BIRDS_FROM_M * .7) / (SKY_BIRDS_FROM_M * .5)) * (1 - smooth01((m - SKY_BIRDS_TO_M) / 600));
  if (birds <= 0) flocks.length = 0;
  if (m < SKY_BIRDS_FROM_M * .7 && !flocks.length){
    if (skyShown){ skx.clearRect(0, 0, W, H); skyShown = false; }
    return;
  }
  skyShown = true;
  skx.clearRect(0, 0, W, H);
  const clear = smooth01((m - SKY_CLOUDS_TOP_M * .6) / (SKY_CLOUDS_TOP_M * .8));
  const space = smooth01((m - SKY_DARK_FROM_M) / (SKY_SPACE_M - SKY_DARK_FROM_M));
  const bodies = smooth01((m - SKY_SPACE_M * .6) / (SKY_SPACE_M * .4));
  if (clear > 0 && space < 1) drawClearSky(skx, clear);
  if (space > 0) drawSpace(skx, t, space, bodies, climb);
  if (birds > 0 || flocks.length) drawBirds(skx, t, dt, climbed, birds);
  skx.globalAlpha = 1;
}
