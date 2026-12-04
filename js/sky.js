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
    speed: 34 + Math.random() * 46, flap: 11 + Math.random() * 4, phase: Math.random() * 9, birds: 1 + Math.floor(Math.random() * 6)});
}
// One wingbeat, from +1 (wing up) to -1 (wing down): a quick, strong downstroke and a slower recovery.
function wingStroke(phase){
  const u = ((phase / (Math.PI * 2)) % 1 + 1) % 1, down = .42;
  return u < down ? Math.cos(Math.PI * u / down) : -Math.cos(Math.PI * (u - down) / (1 - down));
}
// A bird seen from the side, head first in the direction it flies.
function drawBird(c, x, y, s, dir, tilt, phase, effort){
  const glide = .16;   // wings held a little raised while coasting
  const lift = glide + (wingStroke(phase) - glide) * effort;
  const tip = glide + (wingStroke(phase - .7) - glide) * effort;   // the tip trails the shoulder
  const fold = effort * Math.max(0, -Math.sin(phase - .5));        // wing draws in on the way up
  const wing = (dx, size, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(s * .24 + dx, -s * .04);
    c.quadraticCurveTo(s * .22 + dx, -s * lift * .62 * size - s * .08, s * (-.18 - fold * .3) + dx, -s * tip * .95 * size);
    c.quadraticCurveTo(s * (-.22 - fold * .1) + dx, -s * lift * .36 * size + s * .03, -s * .22 + dx, s * .04);
    c.closePath();
    c.fill();
  };
  c.save();
  c.translate(x, y - s * effort * wingStroke(phase - 1.7) * .07);   // the body bobs against the wingbeat
  c.scale(dir, 1);
  c.rotate(tilt);
  wing(s * .12, .8, '#546670');   // far wing
  c.fillStyle = '#36454d';
  c.beginPath(); c.ellipse(0, 0, s * .42, s * .13, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(s * .42, -s * .06, s * .11, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(s * .5, -s * .1); c.lineTo(s * .7, -s * .04); c.lineTo(s * .5, 0); c.fill();   // beak
  c.beginPath(); c.moveTo(-s * .3, -s * .06); c.lineTo(-s * .74, -s * .12); c.lineTo(-s * .7, s * .07); c.lineTo(-s * .3, s * .08); c.fill();   // tail
  wing(0, 1, '#2b383f');   // near wing
  c.restore();
}
function drawBirds(c, t, dt, climbed, density){
  if (density > .05 && flocks.length < 4 && (nextFlockIn -= dt) <= 0){ spawnFlock(); nextFlockIn = 5 + Math.random() * 7; }
  const cw = coinWidth();
  c.save();
  c.globalAlpha = .85 * density;
  for (let i = flocks.length - 1; i >= 0; i--){
    const f = flocks[i];
    f.x += f.dir * f.speed * dt;
    f.y += Math.max(-14 * dt, Math.min(14 * dt, climbed * .3));   // far away: they slip only gently as you climb, however fast
    const s = cw * .09 * f.size, lead = f.x;
    if ((f.dir > 0 && lead - f.birds * s * 2 > W + 40) || (f.dir < 0 && lead + f.birds * s * 2 < -40) || f.y > H + 40){ flocks.splice(i, 1); continue; }
    for (let k = 0; k < f.birds; k++){
      // a loose V behind the leader; each bird keeps its own wingbeat
      const side = k % 2 ? 1 : -1, rank = Math.ceil(k / 2), own = f.phase + k * 1.7;
      // bursts of flapping that climb a little, then a glide that sinks
      const cycle = t * 1.5 + own * .35;
      const effort = smooth01(.5 + Math.sin(cycle) * 1.4);
      const rise = Math.cos(cycle) * s * .8;   // positive is downwards
      const bx = lead - f.dir * rank * s * 2.7;
      const by = f.y + side * rank * s * 1.05 + rise + (k ? Math.sin(t * .7 + k) * s * .2 : 0);
      const tilt = Math.atan2(-Math.sin(cycle) * s * .8 * 1.5, f.speed) * .8;   // nose follows the flight path
      drawBird(c, bx, by, s * 1.7 * (1 - rank * .05), f.dir, tilt, t * f.flap + own, effort);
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
function drawSpace(c, t, amount){
  const dark = c.createLinearGradient(0, 0, 0, H);
  dark.addColorStop(0, '#02040a');
  dark.addColorStop(.82, '#050b16');
  dark.addColorStop(1, '#142b42');
  c.globalAlpha = amount;
  c.fillStyle = dark;
  c.fillRect(0, 0, W, H);
  // Distant stars stay fixed and have restrained brightness and color variation.
  for (const star of STARS){
    c.globalAlpha = amount * amount * (.16 + star.depth);
    c.fillStyle = star.tw > 4 ? '#cad9ed' : '#ece7d9';
    c.beginPath();
    c.arc(star.x * W, star.y * H, star.r * .48, 0, Math.PI * 2);
    c.fill();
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

  const m = metresOf(typeof shownStack === 'function' ? shownStack() : L.total || 0);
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
  if (clear > 0 && space < 1) drawClearSky(skx, clear);
  if (space > 0) drawSpace(skx, t, space);
  if (m > (window.SPACE_REVEAL_FROM_M || SKY_SPACE_M) && typeof drawDeepSpace === 'function'){ skx.save(); drawDeepSpace(skx, t, m, W, H); skx.restore(); }
  if (birds > 0 || flocks.length) drawBirds(skx, t, dt, climbed, birds);
  skx.globalAlpha = 1;
}
