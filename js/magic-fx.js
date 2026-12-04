/* Coin Stacker's visual effects. Game state and the collectible buttons belong to magic.js. */
(() => {
  'use strict';

  const body = document.body;
  const stage = document.getElementById('stage');
  const scene = stage?.parentElement;
  const coin = document.getElementById('coin');
  const mint = coin?.closest('.mint');
  const status = document.getElementById('announce');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => preference.matches || body.classList.contains('reduce');
  const clock = () => performance.now() / 1000;
  const TAU = 2 * Math.PI;
  const brass = '#edbe6a', ivory = '#ffebbb', copper = '#bc6946';
  const frost = '#9bc7c6', slate = '#527a80', rust = '#c57051';
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const out = x => 1 - (1 - clamp(x)) ** 3;
  const mix = (a, b, x) => a + (b - a) * x;
  const windowOf = (t, end, attack, release) => smooth(t / attack) * smooth((end - t) / release);

  const seconds = {
    phoenix: 3.6, wager: 20, gravity: 15, blackhole: 2.65, storm: 8,
    timespell: 15, rainspell: 10, crewspell: 60, gambler: 2.4, featherfall: 4,
    topple: .85, purchase: .7
  };
  const sustained = new Set(['wager', 'gravity', 'storm', 'timespell', 'rainspell', 'crewspell']);
  const active = new Map();
  const hasGameClass = name => body.classList.contains('magic-' + name);

  const canvas = document.createElement('canvas');
  canvas.className = 'magicfx-overlay';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let request = 0, measureAt = 0, paintedAt = 0, density = 1, dirty = true;
  let w = 0, h = 0, x = 0, y = 0, unit = 1;

  function measure(t) {
    const rect = scene?.getBoundingClientRect();
    const sceneVisible = rect && rect.width > 1 && rect.height > 1 && rect.bottom > 0 && rect.top < innerHeight &&
      getComputedStyle(scene).visibility === 'visible';
    const box = sceneVisible ? rect : (mint && getComputedStyle(mint).visibility === 'visible' ? mint.getBoundingClientRect() : null);
    if (!box || box.width < 1 || box.height < 1 || box.bottom <= 0 || box.top >= innerHeight) return false;
    const width = Math.round(box.width), height = Math.round(box.height);
    const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1400000 / (width * height)));
    if (width !== w || height !== h || ratio !== density) {
      w = width;
      h = height;
      density = ratio;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    canvas.style.translate = Math.round(box.left) + 'px ' + Math.round(box.top) + 'px';
    unit = Math.max(.48, Math.min(1.2, w / 510, h / 445));
    if (sceneVisible) {
      const top = typeof topPoint === 'function' ? topPoint(t) : null;
      x = Math.max(w * .22, Math.min(w * .78, top?.x ?? w / 2));
      y = Math.max(h * .35, Math.min(h * .67, top?.y ?? h * .59));
    } else {
      const button = coin?.getBoundingClientRect();
      x = button ? button.left - box.left + button.width / 2 : w / 2;
      y = button ? button.top - box.top + button.height / 2 : h * .55;
    }
    dirty = false;
    measureAt = t + .16;
    return true;
  }

  function path(points, color) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function line(x1, y1, x2, y2, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function arc(rx, ry, a, b, color, width = 1) {
    if (rx <= 0 || ry <= 0) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, a, b);
    ctx.stroke();
  }

  function disk(rx, ry, color) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function pose(dx, dy, size = unit, angle = 0) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(size, size);
    if (angle) ctx.rotate(angle);
  }

  function token(radius, turn, pale = false, tail = false) {
    const face = Math.cos(turn);
    ctx.save();
    ctx.scale(.12 + .88 * Math.abs(face), 1);
    ctx.translate(2.5, 2);
    disk(radius + 1, radius, '#673d20');
    ctx.translate(-2.5, -2);
    disk(radius, radius, pale ? '#80999a' : '#ae7335');
    arc(radius, radius, 0, TAU, '#614130', 2.3);
    arc(radius - 1, radius - 1, Math.PI, 1.83 * Math.PI, pale ? '#d9e1d5' : '#ffe3a1', 2.3);
    arc(radius * .74, radius * .74, 0, TAU, pale ? '#abc3be' : '#e9b966', 1.1);
    if (radius > 7 && Math.abs(face) > .25) {
      if (tail) {
        line(-radius * .38, 0, radius * .38, 0, '#4d3023', 2);
      } else {
        const r = radius * .42;
        path([0, -r, r * .55, 0, 0, r, -r * .55, 0], pale ? '#d9e1d5' : ivory);
      }
    }
    ctx.restore();
  }

  function shock(t, radius, color, amount = 1) {
    if (t < 0 || t > 1) return;
    ctx.save();
    ctx.globalAlpha *= (1 - t) ** 2 * amount;
    const r = mix(15, radius, out(t));
    arc(r, r * .2, 0, TAU, color, 1 + (1 - t) * 2);
    ctx.restore();
  }

  function phoenix(t, state, alpha) {
    const rise = out((t - .34) / 1.65);
    const spread = .16 + .84 * out((t - .22) / .64);
    pose(x, y - 82 * unit * rise, unit);
    ctx.globalAlpha = alpha;
    shock((t - .23) / .76, 173, ivory);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * spread, 1);
      ctx.rotate(-.04 + .13 * Math.sin(t * 4.7) * (1 - smooth(t / 2.6)));
      for (let i = 8; i >= 0; i--) {
        const tipX = 43 + i * 13;
        const tipY = 10 - i * 11 - 4 * Math.sin(t * 7 - i * .61);
        ctx.beginPath();
        ctx.moveTo(4 + i * 1.9, 23 - i * 4);
        ctx.quadraticCurveTo(tipX * .52, tipY * .18 + 15, tipX, tipY);
        ctx.quadraticCurveTo(tipX * .76, tipY + 23, tipX * .54, tipY + 30);
        ctx.quadraticCurveTo(tipX * .27, tipY + 35, 4 + i * 1.9, 23 - i * 4);
        ctx.fillStyle = [copper, '#df8b45', '#f5bf68'][i % 3];
        ctx.fill();
        ctx.strokeStyle = '#80442c';
        ctx.lineWidth = .9;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(13 + i * 2, 16 - i * 3);
        ctx.quadraticCurveTo(tipX * .69, tipY * .48 + 11, tipX * .95, tipY + 5);
        ctx.strokeStyle = ivory;
        ctx.stroke();
      }
      ctx.restore();
    }
    path([-21, 16, -13, -10, 8, -26, 14, -43, 28, -46, 35, -39, 45, -35,
      31, -32, 20, -33, 17, -8, 12, 13, -2, 31, -9, 59, -15, 28, -28, 45], brass);
    path([-8, 10, 4, -10, 11, -18, 8, 9, -5, 34, -1, 14], ivory);
    ctx.fillStyle = '#43291e';
    ctx.fillRect(28, -41, 2.5, 2);
    ctx.restore();

    // A few falling cinders follow the same updraft, then cool and fall back.
    for (let i = 0; i < 9; i++) {
      const age = t - .32 - i * .07;
      if (age < 0 || age > 1.55) continue;
      const dx = (i % 2 ? 1 : -1) * (26 + i * 9 + age * 37);
      const dy = -age * (110 + i * 5) + 44 * age * age;
      pose(x + dx * unit, y + dy * unit, unit, age * 2 + i);
      ctx.globalAlpha = alpha * (1 - age / 1.55);
      path([0, -4, 2, -1, 1, 3, -1, 2], i % 3 ? brass : ivory);
      ctx.restore();
    }
  }

  function wager(t, state, alpha) {
    pose(x, y + 27 * unit);
    const gather = out(t / .35);
    ctx.globalAlpha = alpha * (.90 + .085 * Math.cos(t * TAU));
    ctx.save();
    ctx.scale(1, .43);
    ctx.rotate(-t * .07);
    for (let i = 0; i < 6; i++) {
      const angle = i * TAU / 6;
      const radius = mix(162, 112, gather);
      arc(radius, radius, angle + .07, angle + .81, '#351b18', 5);
      arc(radius, radius, angle + .07, angle + .81, rust, 2);
      ctx.save();
      ctx.rotate(angle);
      path([radius - 5, 0, radius + 3, -5, radius + 8, 0, radius + 3, 5], copper);
      line(radius + 3, -3, radius + 7, 0, '#f1ae75');
      ctx.restore();
    }
    ctx.restore();
    shock((t - .28) / .65, 154, rust, .8);
    ctx.restore();
  }

  function gravity(t, state, alpha) {
    const first = windowOf(t, 1.4, .19, .52);
    const last = state.ended === null ? 0 : windowOf(clock() - state.ended, .55, .1, .39);
    const strength = Math.max(first, last);
    pose(x, h * .51);
    ctx.globalAlpha = alpha * .69;
    arc(117, 72, 1.12, 2.92, slate, 1.3);
    arc(117, 72, 4.27, 6.07, frost, 1.3);
    path([116, -16, 119, -29, 107, -25], frost);
    path([-115, 16, -118, 29, -108, 26], slate);
    ctx.globalAlpha = strength * .8;
    for (let i = 0; i < 9; i++) {
      const f = (i * .187 + t * (last ? -.9 : .9) + 8) % 1;
      const dx = (i - 4) * 24;
      const dy = 94 - 210 * f;
      line(dx, dy + 13, dx, dy - 8, i % 2 ? frost : ivory, i % 3 === 0 ? 2 : 1);
    }
    ctx.restore();
  }

  function blackhole(t, state, alpha) {
    const open = out(t / .52) * (1 - smooth((t - 1.82) / .57));
    const r = 72 * open;
    if (r < 1) return;
    pose(x, y - 16 * unit, unit, -.24);
    ctx.globalAlpha = alpha;
    // The rear disk is occluded by the horizon. The front lip crosses it.
    for (let i = 0; i < 8; i++) {
      const angle = (i * .8 + t * 3.8) % TAU;
      arc(r * (1.04 + i * .13), r * (.26 + i * .037), angle - 1.43, angle + 1.57,
        [brass, '#8a5541', copper, '#7b8990'][i % 4], 1 + 2 * open);
    }
    disk(r * .66, r * .66, '#0c1115');
    arc(r * .68, r * .68, 3.18, 5.67, ivory, 1 + open);
    arc(r, r * .265, .06, Math.PI - .02, brass, 1.7 + open);
    arc(r * 1.12, r * .34, .17, 2.66, copper, 1.7);
    for (let i = 0; i < 6; i++) {
      const time = (t - i * .12) / 1.29;
      if (time < 0 || time > 1) continue;
      const distance = mix(197 - i * 8, r * .55, time ** 1.7);
      const angle = i * 2.1 + time * (3 + 5 * time);
      pose(Math.cos(angle) * distance, Math.sin(angle) * distance * .52, 1, angle);
      token(10 * (1 - .68 * time), angle * 2);
      ctx.restore();
    }
    ctx.restore();
    pose(x, y - 16 * unit);
    ctx.globalAlpha = alpha;
    shock((t - 2.03) / .55, 105, ivory, .67);
    ctx.restore();
  }

  const lightning = [
    [.38, .01, .34, .15, .41, .13, .37, .26, .47, .22, .44, .42],
    [.73, .03, .63, .15, .67, .18, .59, .29, .66, .26, .57, .43]
  ];

  function weather(t, state, alpha) {
    const isRain = state.name === 'rainspell';
    const angle = isRain ? .19 : .58;
    const count = isRain ? 24 : 20;
    const color = isRain ? brass : frost;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const phase = (i * .6180339 + t * (isRain ? .79 : 1.07) * (1 + i % 4 * .08)) % 1;
      const startX = ((i * .381966 + (isRain ? .06 : .21)) % 1) * w;
      const py = phase * (h + 65) - 30;
      const px = ((startX + angle * py) % w + w) % w;
      const length = (10 + i % 5 * 5) * unit;
      ctx.moveTo(px, py);
      ctx.lineTo(px - length * angle, py - length);
    }
    ctx.globalAlpha = alpha * (isRain ? .46 : .56);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    if (isRain) {
      pose(x, y + unit * 27);
      const phase = t % .82;
      ctx.globalAlpha = alpha;
      shock(phase / .77, 112, brass, .44);
      shock((phase - .13) / .63, 87, ivory, .25);
      ctx.restore();
      return;
    }

    const strike = t < 1.3 ? t - .36 : (t - 1.3) % 2.95 - .48;
    if (strike < 0 || strike > .31) return;
    const bolt = lightning[Math.floor(t / 2.95) % lightning.length];
    ctx.save();
    ctx.globalAlpha = alpha * (1 - strike / .31) ** 2;
    ctx.beginPath();
    ctx.moveTo(bolt[0] * w, bolt[1] * h);
    for (let i = 2; i < bolt.length; i += 2) ctx.lineTo(bolt[i] * w, bolt[i + 1] * h);
    ctx.strokeStyle = slate;
    ctx.lineWidth = 6 * unit;
    ctx.stroke();
    ctx.strokeStyle = ivory;
    ctx.lineWidth = 2 * unit;
    ctx.stroke();
    line(bolt[4] * w, bolt[5] * h, (bolt[4] + .11) * w, (bolt[5] + .07) * h, frost);
    ctx.restore();
  }

  function timeSpell(t, state, alpha) {
    const lock = out(t / .65);
    const release = state.ended === null ? 0 : out((clock() - state.ended) / .55);
    const sweep = mix(-1.45, Math.PI * 1.5, lock) + release * TAU;
    pose(x, y - 18 * unit);
    ctx.globalAlpha = alpha * .83;
    arc(92, 92, .11, TAU + .02, '#273b3d', 3.6);
    arc(91, 91, Math.PI, Math.PI * 1.68, frost, 1.75);
    arc(96, 96, .03, TAU + .02, '#73918b', 1);
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU;
      const r = i % 6 === 0 ? 75 : 83;
      line(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 88, Math.sin(a) * 88,
        i % 6 === 0 ? ivory : frost, i % 6 === 0 ? 2 : 1);
    }
    ctx.rotate(sweep);
    path([38, -2, 84, -4, 87, 0, 84, 4, 38, 2], ivory);
    ctx.rotate(-sweep);
    ctx.globalAlpha *= .62;
    const sand = clamp((15 - t) / 15);
    arc(100, 100, -Math.PI / 2, -Math.PI / 2 + TAU * sand, brass, 1.6);
    ctx.restore();
  }

  function crew(t, state, alpha) {
    // The game draws the actual crew. This adds brass hooks and a staggered arrival at their rope line.
    for (let i = 0; i < 5; i++) {
      const delay = i * .13;
      const seat = out((t - delay) / .81);
      if (seat === 0) continue;
      const rise = (1 - seat) * 86;
      const f = (Math.cos(t * 1.22 + i) + 1) * .5;
      const px = (.16 + i * .17) * w + 3 * unit * Math.sin(t + i);
      const py = (21 + i % 3 * 13 - rise) * unit;
      pose(px, py);
      ctx.globalAlpha = alpha * seat * (.53 + f * .12);
      line(0, -70, 0, 0, frost);
      arc(5, 8, -.85, Math.PI * 1.22, ivory, 1.6);
      line(-2, 8, -3, 20 + f * 3, slate);
      ctx.restore();
    }
  }

  function gambler(t, state, alpha) {
    const impact = 1.13;
    const p = clamp(t / impact);
    let lift = 121 * 4 * p * (1 - p);
    const age = t - impact;
    if (age > 0) {
      lift = state.won ? Math.max(0, 36 * age - 57 * age * age) : 11 * Math.sin(Math.min(age * 5.7, Math.PI)) * Math.exp(-age * 3);
    }
    const turn = age < 0 ? out(p) * TAU * 2 + (state.won === false ? Math.PI * p : 0)
      : (state.won === false ? Math.PI : 0) + .31 * Math.sin(age * 24) * Math.exp(-age * 7);
    pose(x, y);
    ctx.globalAlpha = alpha * (1 - .71 * clamp(lift / 125));
    disk(27 - lift * .13, 5, '#221912');
    ctx.globalAlpha = alpha;
    if (state.won === true) {
      shock(age / .72, 114, brass);
      const crown = windowOf(age, 1.09, .12, .38);
      ctx.globalAlpha *= crown;
      path([-34, -51, -24, -48, -26, -35], brass);
      path([0, -67, 4, -57, 0, -52, -4, -57], ivory);
      path([34, -51, 26, -35, 24, -48], brass);
    } else if (state.won === false && age > 0) {
      shock(age / .55, 71, copper, .65);
      ctx.globalAlpha *= windowOf(age, .82, .09, .61);
      const spread = 22 + out(age / .76) * 34;
      line(-spread, 4, -spread + 15, 0, rust, 2);
      line(spread - 15, 0, spread, 4, rust, 2);
    }
    ctx.globalAlpha = alpha;
    ctx.translate(0, -lift - 17);
    ctx.rotate(age > 0 && state.won === false ? -.19 * out(age / .32) : -.10);
    token(21, turn, state.won === false && age > 0, Math.cos(turn) < 0);
    ctx.restore();
  }

  function featherfall(t, state, alpha) {
    for (let i = 0; i < 8; i++) {
      const age = t - i * .115;
      const p = clamp(age / 3.08);
      if (p === 0 || p === 1) continue;
      const lane = (i + 1) * w / 9;
      const wave = Math.sin(age * 2.65 + i);
      const py = h * (.06 + .88 * (p - .096 * Math.sin(TAU * p)));
      pose(lane + wave * 29 * unit, py, unit * (i % 3 * .14 + .73), .58 * wave - .35);
      ctx.globalAlpha = alpha * windowOf(age, 3.08, .33, .47);
      ctx.beginPath();
      ctx.moveTo(-6, 20);
      ctx.quadraticCurveTo(-15, -8, 13, -27);
      ctx.quadraticCurveTo(18, -3, 5, 11);
      ctx.lineTo(-2, 14);
      ctx.lineTo(1, 7);
      ctx.lineTo(-6, 20);
      ctx.fillStyle = i % 2 ? '#d4c4a0' : '#eadcb9';
      ctx.fill();
      ctx.strokeStyle = '#8b6d4c';
      ctx.lineWidth = 1;
      ctx.stroke();
      line(-9, 25, 10, -20, ivory, 1.35);
      for (let j = 0; j < 4; j++) line(-2 + j * 3, 10 - j * 7, -6 + j * 3, 4 - j * 8, '#a48562', .75);
      ctx.restore();
    }
  }

  function accent(t, state, alpha) {
    pose(x, state.name === 'topple' ? h * .75 : y + 13 * unit);
    ctx.globalAlpha = alpha;
    const topple = state.name === 'topple';
    shock(t / .61, topple ? 180 : 100, topple ? '#dd9f68' : brass, .67);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? -1 : 1;
      const d = 14 + t * (100 + i * 16);
      const lift = Math.max(0, (60 + i * 7) * t - 180 * t * t);
      line(d * side, -lift, (d + 6 + i) * side, -lift - 1.5, i % 2 ? ivory : copper, 1.35);
    }
    ctx.restore();
  }

  const paint = {
    phoenix, wager, gravity, blackhole, storm: weather, timespell: timeSpell, rainspell: weather,
    crewspell: crew, gambler, featherfall, topple: accent, purchase: accent
  };

  function mark(name, on) {
    if (sustained.has(name) || name === 'mighty') body.classList.toggle('magicfx-' + name, on);
  }

  function finish(name, t) {
    const state = active.get(name);
    if (!state || state.ended !== null) return;
    state.ended = t;
    mark(name, false);
  }

  function begin(name, won) {
    if (name === 'mighty') {
      mark(name, true);
      return;
    }
    if (!ctx || !Object.hasOwn(paint, name) || reduced() || document.hidden) return;
    const t = clock();
    active.set(name, { name, start: t, ended: null, linked: hasGameClass(name), won });
    mark(name, true);
    dirty = true;
    if (!canvas.isConnected) body.appendChild(canvas);
    if (!request) request = requestAnimationFrame(tick);
  }

  function reset() {
    if (request) cancelAnimationFrame(request);
    request = 0;
    for (const name of active.keys()) mark(name, false);
    active.clear();
    canvas.remove();
  }

  function tick(timestamp) {
    request = 0;
    if (reduced() || document.hidden) { reset(); return; }
    const t = timestamp / 1000;
    let fast = false;
    for (const [name, state] of active) {
      const age = t - state.start;
      if (hasGameClass(name)) state.linked = true;
      if (age >= seconds[name] || (state.linked && sustained.has(name) && !hasGameClass(name))) finish(name, t);
      if (state.ended !== null && t - state.ended > .56) active.delete(name);
      else if (!sustained.has(name) || age < 1.4 || state.ended !== null || name === 'storm') fast = true;
    }
    if (!active.size) { canvas.remove(); return; }
    request = requestAnimationFrame(tick);
    if (!fast && t - paintedAt < .032) return;
    if ((dirty || t >= measureAt) && !measure(t)) { canvas.style.visibility = 'hidden'; return; }
    canvas.style.visibility = '';
    paintedAt = t;
    ctx.clearRect(0, 0, w, h);
    for (const [name, state] of active) {
      const age = t - state.start;
      const release = state.ended === null ? 1 : 1 - smooth((t - state.ended) / .55);
      const alpha = smooth(age / (sustained.has(name) ? .25 : .12)) * release *
        (sustained.has(name) ? 1 : smooth((seconds[name] - age) / .46));
      if (alpha > 0) paint[name](age, state, alpha);
    }
  }

  function outcome(message) {
    if (/^Heads! \+/.test(message || '')) return true;
    if (/^Tails\. -/.test(message || '')) return false;
    return undefined;
  }

  document.addEventListener('magic', ({ detail }) => {
    if (detail?.phase === 'end') {
      if (detail.name === 'mighty') mark('mighty', false);
      else finish(detail.name, clock());
      return;
    }
    if (detail?.phase !== 'start') return;
    const last = body.lastElementChild;
    const won = detail.won ?? (detail.name === 'gambler' && last?.matches('.float.spell')
      ? outcome(last.textContent) : undefined);
    begin(detail.name, won);
  });

  if (status) new MutationObserver(() => {
    const message = status.textContent;
    const gamblerState = active.get('gambler');
    if (gamblerState && gamblerState.won === undefined && clock() - gamblerState.start < .3) {
      gamblerState.won = outcome(message);
    }
    if (message.startsWith('Featherfall:') && !active.has('featherfall')) begin('featherfall');
    if (!message.startsWith('The stack toppled') || active.has('featherfall') || reduced()) return;
    begin('topple');
    stage?.animate([
      { translate: '0 0', offset: 0 }, { translate: '2px 2px', offset: .15 },
      { translate: '-2px 1px', offset: .29 }, { translate: '1px -1px', offset: .49 },
      { translate: '0 0', offset: 1 }
    ], { duration: 260, easing: 'ease-out', id: 'magicfx-impact' });
  }).observe(status, { childList: true, characterData: true, subtree: true });

  if (scene) new MutationObserver(records => {
    const added = records.some(record => [...record.addedNodes].some(node => node.matches?.('.scene-upgrade')));
    if (!added) return;
    // Replace only the upgrade's legacy rainbow filter animation.
    for (const animation of coin?.getAnimations() || []) {
      const key = animation.effect?.getKeyframes()[0]?.filter || '';
      if (key.includes('drop-shadow') && key.includes('brightness(1.25)')) animation.cancel();
    }
    if (reduced()) return;
    coin?.animate([
      { filter: 'brightness(1)', offset: 0 },
      { filter: 'drop-shadow(0 0 5px #e0a958) brightness(1.17)', offset: .22 },
      { filter: 'brightness(1)', offset: 1 }
    ], { duration: 430, id: 'magicfx-coin-polish' });
    begin('purchase');
  }).observe(scene, { childList: true });

  function motionChanged() {
    if (!reduced()) return;
    reset();
    for (const element of [stage, coin]) {
      for (const animation of element?.getAnimations() || []) {
        if (animation.id.startsWith('magicfx-')) animation.cancel();
      }
    }
  }
  const invalidate = () => { dirty = true; };
  addEventListener('resize', invalidate, { passive: true });
  addEventListener('scroll', invalidate, { capture: true, passive: true });
  preference.addEventListener('change', motionChanged);
  new MutationObserver(motionChanged).observe(body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  addEventListener('pagehide', reset);
})();
