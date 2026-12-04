// Loading screen: a gold ASCII coin spinning under the pixel-art title, with a block bar that follows real loading.
// Runs right after the #loader markup in index.html, before the rest of the game.
(() => {
'use strict';
const loader = document.getElementById('loader');
if (new URLSearchParams(location.search).has('visit')) { loader.remove(); return; }
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const out = loader.querySelector('.ld-coin'), meter = loader.querySelector('.ld-meter'), fill = meter.firstElementChild;

const RAMP = " .,:;-~=+*oxO0#%@";
const R = 1, R2 = R * R, HT = 0.085, K = 0.07, N = 512;

// ---------- the two faces, drawn once as height maps ----------
function face(draw) {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.fillStyle = g.strokeStyle = '#fff';
  g.translate(N / 2, N / 2);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // raised rim and a ring of beads, shared by both sides
  g.lineWidth = N * 0.05; g.beginPath(); g.arc(0, 0, N * 0.47, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 64; k++) {
    const a = k / 64 * Math.PI * 2;
    g.beginPath(); g.arc(Math.cos(a) * N * 0.405, Math.sin(a) * N * 0.405, N * 0.011, 0, Math.PI * 2); g.fill();
  }
  draw(g);
  const b = document.createElement('canvas'); b.width = b.height = N;
  const bg = b.getContext('2d');
  bg.filter = 'blur(2.5px)';           // soft bevels instead of hard steps
  bg.drawImage(c, 0, 0);
  const d = bg.getImageData(0, 0, N, N).data, h = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) h[i] = d[i * 4] / 255;
  return h;
}
function ringText(g, text, r, size) {
  g.font = `bold ${size}px Georgia, serif`;
  const step = Math.PI * 2 / text.length;
  for (let i = 0; i < text.length; i++) {
    g.save(); g.rotate(i * step - Math.PI / 2 + Math.PI / 2); g.translate(0, -r); g.fillText(text[i], 0, 0); g.restore();
  }
}
const FRONT = face(g => {
  ringText(g, 'COIN STACKER • STRUCK IN ASCII • ', N * 0.33, N * 0.055);
  g.beginPath();                       // five-pointed star
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? N * 0.1 : N * 0.25;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r - N * 0.03);
  }
  g.closePath(); g.fill();
  g.font = `bold ${N * 0.07}px Georgia, serif`; g.fillText('2026', 0, N * 0.2);
});
const BACK = face(g => {
  g.font = `bold ${N * 0.5}px Georgia, serif`; g.fillText('1', 0, N * 0.02);
  for (const side of [-1, 1]) for (let k = 0; k < 9; k++) {   // laurel leaves
    const a = Math.PI / 2 + side * (0.35 + k * 0.2), r = N * 0.27;
    g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + side * 0.9);
    g.beginPath(); g.ellipse(0, 0, N * 0.04, N * 0.016, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.font = `bold ${N * 0.06}px Georgia, serif`; g.fillText('ONE COIN', 0, -N * 0.31);
});
function height(map, x, y) {
  let u = ((x / R) * 0.5 + 0.5) * N | 0, v = ((-y / R) * 0.5 + 0.5) * N | 0;
  u = u < 0 ? 0 : u >= N ? N - 1 : u; v = v < 0 ? 0 : v >= N ? N - 1 : v;
  return map[v * N + u];
}

// ---------- lights ----------
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const L1 = norm([-0.45, 0.55, -0.75]), L2 = norm([0.75, -0.35, -0.55]);
const H1 = norm([L1[0], L1[1], L1[2] - 1]), H2 = norm([L2[0], L2[1], L2[2] - 1]);

// ---------- one ray, straight into the screen ----------
let ca, sa, ct, st;   // spin and tilt, set per frame
function shade(wx, wy) {
  // world -> coin space: undo the spin (y axis), then the tilt (x axis)
  let ox = wx * ca - (-5) * sa, oz = wx * sa + (-5) * ca, oy = wy;
  let dx = -sa, dz = ca, dy = 0;
  let t1 = oy * ct + oz * st; oz = -oy * st + oz * ct; oy = t1;
  t1 = dy * ct + dz * st; dz = -dy * st + dz * ct; dy = t1;

  let best = 1e9, kind = 0;
  if (Math.abs(dz) > 1e-6) for (const s of [-1, 1]) {
    const t = (s * HT - oz) / dz;
    if (t > 0 && t < best) { const x = ox + t * dx, y = oy + t * dy; if (x * x + y * y <= R2) { best = t; kind = s; } }
  }
  const A = dx * dx + dy * dy;
  if (A > 1e-9) {
    const B = 2 * (ox * dx + oy * dy), C = ox * ox + oy * oy - R2, D = B * B - 4 * A * C;
    if (D >= 0) {
      const t = (-B - Math.sqrt(D)) / (2 * A);
      if (t > 0 && t < best && Math.abs(oz + t * dz) <= HT) { best = t; kind = 2; }
    }
  }
  if (!kind) return -1;

  const x = ox + best * dx, y = oy + best * dy;
  let nx, ny, nz, relief = 1;
  if (kind === 2) {                    // reeded edge
    const phi = Math.atan2(y, x), reed = Math.sin(phi * 150);
    nx = x - Math.sin(phi) * reed * 0.45; ny = y + Math.cos(phi) * reed * 0.45; nz = 0;
    relief = 0.82;
  } else {
    const e = 4 / N, map = kind < 0 ? FRONT : BACK, mx = kind < 0 ? 1 : -1;  // the back reads correctly when turned
    const h = height(map, mx * x, y);
    const hx = (height(map, mx * (x + e), y) - height(map, mx * (x - e), y)) / (2 * e) * K;
    const hy = (height(map, mx * x, y + e) - height(map, mx * x, y - e)) / (2 * e) * K;
    if (kind < 0) { nx = -hx; ny = -hy; nz = -1; } else { nx = hx; ny = hy; nz = 1; }
    relief = 0.3 + 0.7 * h;          // raised parts catch more light, hollows stay darker
  }
  // coin space -> world: tilt, then spin
  let l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
  t1 = ny * ct - nz * st; nz = ny * st + nz * ct; ny = t1;
  t1 = nx * ca + nz * sa; nz = -nx * sa + nz * ca; nx = t1;

  const d1 = Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]);
  const d2 = Math.max(0, nx * L2[0] + ny * L2[1] + nz * L2[2]);
  const s1 = Math.pow(Math.max(0, nx * H1[0] + ny * H1[1] + nz * H1[2]), 36);
  const s2 = Math.pow(Math.max(0, nx * H2[0] + ny * H2[1] + nz * H2[2]), 18);
  const fres = Math.pow(1 - Math.abs(nz), 3);
  return (0.07 + 0.5 * d1 + 0.22 * d2 + 1.25 * s1 + 0.45 * s2 + 0.25 * fres) * relief;
}


// ---------- a fixed text grid, small enough for any screen ----------
const COLS = 34, ROWS = 19, CW = 5.5, CH = 10, UNIT = 82;   // UNIT: pixels per coin radius
function draw(t) {
  const spin = reduce ? 0.5 : t * 1.7 + 0.5 * Math.sin(t * 0.45), tilt = 0.22 * Math.sin(t * 0.37) + 0.12;
  ca = Math.cos(spin); sa = Math.sin(spin); ct = Math.cos(tilt); st = Math.sin(tilt);
  let text = '';
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      let sum = 0, hits = 0;
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const b = shade(((i + 0.25 + sx * 0.5) - COLS / 2) * CW / UNIT, -((j + 0.25 + sy * 0.5) - ROWS / 2) * CH / UNIT);
        if (b >= 0) { sum += b; hits++; }
      }
      const b = Math.min(1, sum / 4 * (0.6 + 0.4 * hits / 4) * 1.55);
      text += hits ? RAMP[Math.max(1, Math.round(Math.pow(b, 1.15) * (RAMP.length - 1)))] : ' ';
    }
    text += '\n';
  }
  out.textContent = text;
}

// ---------- progress and leaving ----------
// Keep the splash above the game's welcome dialog until loading is finished.
let dialogs;
if (typeof loader.showPopover === 'function') {
  loader.popover = 'manual';
  loader.showPopover();
  dialogs = new MutationObserver(records => {
    if (!records.some(record => record.target.matches('dialog:modal'))) return;
    loader.hidePopover(); loader.showPopover();
  });
  dialogs.observe(document.body, {subtree: true, attributes: true, attributeFilter: ['open']});
}
const MIN_MS = reduce ? 0 : 2200;      // long enough to be seen even from cache
const started = performance.now();
let loaded = document.readyState === 'complete', leaving = false, shown = 0, frame = 0;
addEventListener('load', () => { loaded = true; }, {once: true});

function remove() { cancelAnimationFrame(frame); clearInterval(tick); clearTimeout(hardStop); dialogs?.disconnect(); loader.remove(); }
function leave() {
  if (leaving) return;
  leaving = true; clearInterval(tick); dialogs?.disconnect();
  if (reduce || document.body.classList.contains('reduce')) return remove();
  loader.dataset.ready = ''; loader.setAttribute('aria-busy', 'false');
  setTimeout(remove, 260);
}
// The bar creeps while files are still arriving and only completes once the page has really loaded.
const tick = setInterval(() => {
  const age = performance.now() - started, time = MIN_MS ? Math.min(1, age / MIN_MS) : 1;
  const target = loaded ? time : Math.min(time, (document.readyState === 'loading' ? 0.45 : 0.9) * (1 - Math.exp(-age / 1600)));
  shown = Math.max(shown, target);
  const blocks = Math.floor(shown * 20 + 1e-6);
  fill.style.width = blocks * 10 + 'px';
  meter.setAttribute('aria-valuenow', blocks * 5);
  if (loaded && time === 1) setTimeout(leave, reduce ? 0 : 200);
}, 90);
const hardStop = setTimeout(remove, 12000);

draw(0);
if (!reduce) (function spin(now) {
  if (!loader.isConnected) return;
  draw(Math.max(0, now - started) / 1000);
  frame = requestAnimationFrame(spin);
})(started);
})();
