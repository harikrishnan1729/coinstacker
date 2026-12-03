/* Coin Stacker — load magic-fx.css, then this classic script after game scripts.
 * No dependencies. One idle-stopping canvas; at most 120 particles in total.
 * Repeated starts refresh an effect. End events and removed body classes stop it.
 * Gravity uses an additive Web Animation, preserving the stage's own transform.
 */
(function () {
  'use strict';

  const LIMIT = 120;
  const TAU = Math.PI * 2;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const durations = { phoenix: 3.6, wager: 20, gravity: 15, blackhole: 4.4, storm: 8 };
  const persistent = new Set(['wager', 'gravity', 'storm']);
  const states = new Map();
  const particles = [];
  let root = null, canvas = null, ctx = null, frame = 0, previous = 0;
  let width = 1, height = 1, dpr = 1, dirtySize = true, rotation = null;
  let nextFlash = 0;
  let coinBox = null, stageBox = null;

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rand = (a, b) => a + Math.random() * (b - a);
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const blocked = () => !document.body || document.body.classList.contains('reduce') || motion.matches;
  const now = () => performance.now() / 1000;
  const center = box => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
  const hasClass = name => document.body.classList.contains('magic-' + name);

  function measure() {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    // Limit both pixel density and total backing-store area on large displays.
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4000000 / (width * height)));
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirtySize = false;
  }

  function anchors() {
    const coin = document.getElementById('coin');
    const stage = document.getElementById('stage');
    coinBox = coin ? coin.getBoundingClientRect() : { left: width / 2 - 40, top: height * 0.63 - 40, width: 80, height: 80 };
    stageBox = stage ? stage.getBoundingClientRect() : { left: width * 0.2, top: height * 0.25, width: width * 0.6, height: height * 0.5 };
  }

  function mount() {
    if (root) return true;
    const nextCanvas = document.createElement('canvas');
    const nextContext = nextCanvas.getContext('2d', { alpha: true });
    if (!nextContext) return false;
    root = document.createElement('div');
    root.className = 'magicfx-overlay';
    root.setAttribute('aria-hidden', 'true');
    root.setAttribute('inert', '');
    // Inline safeguards keep the overlay noninteractive even if CSS loads late.
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483000;overflow:hidden;';
    canvas = nextCanvas;
    ctx = nextContext;
    canvas.className = 'magicfx-canvas';
    canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none;';
    root.appendChild(canvas);
    document.body.appendChild(root);
    measure();
    anchors();
    return true;
  }

  function wake() {
    if (!frame) {
      previous = now();
      frame = requestAnimationFrame(tick);
    }
  }

  function add(owner, kind, x, y, vx, vy, life, size, color) {
    if (particles.length >= LIMIT) return;
    particles.push({ owner, kind, x, y, vx, vy, life, max: life, size, color,
      spin: rand(0, TAU), turn: rand(-3, 3), seed: rand(0, TAU) });
  }

  function purge(owner) {
    for (let i = particles.length - 1; i >= 0; --i) {
      if (particles[i].owner === owner) particles.splice(i, 1);
    }
  }

  function burst(owner, x, y, count, speed, kind, colors) {
    for (let i = 0; i < count; ++i) {
      const a = rand(0, TAU), v = speed * rand(0.25, 1);
      add(owner, kind, x, y, Math.cos(a) * v, Math.sin(a) * v - speed * 0.2,
        rand(0.55, 1.6), rand(1.4, kind === 'coin' ? 5.5 : 3.4), colors[i % colors.length]);
    }
  }

  function setGravity(up, time) {
    const stage = document.getElementById('stage');
    if (rotation && (!rotation.element.isConnected || rotation.element !== stage)) {
      rotation.animation.cancel();
      rotation = null;
    }
    if (!rotation && up && stage && typeof stage.animate === 'function') {
      const animation = stage.animate([
        { transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }
      ], { duration: 1000, fill: 'both', composite: 'add', easing: 'linear' });
      animation.pause();
      animation.currentTime = 0;
      rotation = { element: stage, animation, angle: 0, from: 0, to: 0, start: time, duration: 0.95 };
    }
    if (!rotation) return;
    rotation.from = rotation.angle;
    rotation.to = up ? 180 : 0;
    rotation.start = time;
    rotation.duration = Math.max(0.35, 0.95 * Math.abs(rotation.to - rotation.from) / 180);
  }

  function updateRotation(time) {
    if (!rotation) return;
    if (!rotation.element.isConnected) {
      rotation.animation.cancel();
      rotation = null;
      return;
    }
    const t = clamp((time - rotation.start) / rotation.duration, 0, 1);
    rotation.angle = rotation.from + (rotation.to - rotation.from) * ease(t);
    rotation.animation.currentTime = rotation.angle / 180 * 1000;
    if (t === 1 && rotation.to === 0) {
      rotation.animation.cancel();
      rotation = null;
    }
  }

  function stop(name, time) {
    const state = states.get(name);
    if (!state || state.end !== null) return;
    state.end = time;
    if (name === 'gravity') setGravity(false, time);
  }

  function clear() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    states.clear();
    particles.length = 0;
    if (rotation) rotation.animation.cancel();
    rotation = null;
    if (root) root.remove();
    root = canvas = ctx = null;
  }

  function onMagic(event) {
    const detail = event.detail;
    if (!detail || !Object.prototype.hasOwnProperty.call(durations, detail.name)) return;
    const name = detail.name, time = now();
    if (detail.phase === 'end') {
      stop(name, time);
      return;
    }
    if (detail.phase !== 'start' || blocked() || document.hidden) return;
    if (!mount()) return;
    anchors();
    purge(name);
    const state = { name, start: time, end: null, emit: 0, seenClass: hasClass(name),
      seed: rand(0, TAU), burst: false, flashAt: -100, bolt: [] };
    states.set(name, state);
    const c = center(coinBox);
    if (name === 'phoenix') burst(name, c.x, c.y, 42, 245, 'ember', ['#ff5b21', '#ffb335', '#ffe6a0']);
    if (name === 'gravity') {
      setGravity(true, time);
      burst(name, c.x, c.y, 12, 95, 'mote', ['#d9faff', '#8fd8ff', '#c2aaff']);
    }
    wake();
  }

  function glow(x, y, radius, color, alpha) {
    if (radius <= 0 || alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function ring(x, y, radius, color, alpha, lineWidth) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function emit(state, dt, rate, make) {
    if (state.end !== null) return;
    state.emit = Math.min(state.emit + dt * rate, 8);
    while (state.emit >= 1) {
      state.emit -= 1;
      if (particles.length < LIMIT) make();
    }
  }

  function phoenix(state, age, alpha, dt) {
    const c = center(coinBox);
    const scale = Math.min(1, width / 660, height / 540);
    const spread = ease(clamp(age / 0.8, 0, 1));
    const lift = Math.max(0, age - 0.65) * 31;
    const fade = alpha * Math.sin(Math.PI * clamp(age / 3.6, 0, 1));
    glow(c.x, c.y - lift, 170 * scale, '#ff6a20', fade * 0.48);
    if (age < 1.15) {
      const p = age / 1.15;
      ring(c.x, c.y, (25 + p * 195) * scale, '#ffcc6b', (1 - p) * 0.75 * alpha, 3 * (1 - p) + 0.5);
    }
    ctx.save();
    ctx.translate(c.x, c.y - lift);
    ctx.scale(scale, scale);
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(-0.1 + Math.sin(age * 3) * 0.035);
      // Overlapping curved feathers create a flame silhouette, with pale hot cores.
      for (let i = 0; i < 11; ++i) {
        const f = i / 10;
        const x = (76 + f * 184) * spread;
        const y = -30 - Math.sin(f * 1.65) * 125 - f * 29;
        const flutter = Math.sin(age * 8 + i * 1.8) * (4 + f * 7);
        const gradient = ctx.createLinearGradient(15, 15, x, y);
        gradient.addColorStop(0, '#fff6c2');
        gradient.addColorStop(0.33, '#ffc24a');
        gradient.addColorStop(0.74, '#ff5c1d');
        gradient.addColorStop(1, '#8a1b12');
        ctx.globalAlpha = fade * (0.7 - f * 0.24);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(4 + f * 28, 22 - f * 16);
        ctx.bezierCurveTo(x * 0.47, y * 0.2 + 28, x * 0.91, y + 56, x, y + flutter);
        ctx.bezierCurveTo(x * 0.57, y + 26, x * 0.28, y * 0.65, 4 + f * 28, 22 - f * 16);
        ctx.fill();
        ctx.globalAlpha = fade * 0.64;
        ctx.strokeStyle = '#ffe3a0';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(15, 17);
        ctx.quadraticCurveTo(x * 0.64, y * 0.55, x * 0.94, y + flutter + 10);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    emit(state, dt, age < 2.8 ? 22 : 0, () => {
      const side = Math.random() < 0.5 ? -1 : 1;
      add('phoenix', 'ember', c.x + side * rand(20, 240) * scale * spread,
        c.y - lift - rand(25, 155) * scale, rand(-28, 28), rand(-115, -45),
        rand(0.6, 1.25), rand(1.2, 3), '#ffbc60');
    });
  }

  function wager(state, age, alpha, dt) {
    const pulse = 0.5 + 0.5 * Math.sin(age * 2.8);
    const r = Math.hypot(width, height) * 0.62;
    ctx.save();
    ctx.globalAlpha = alpha * (0.33 + pulse * 0.12);
    const g = ctx.createRadialGradient(width / 2, height / 2, r * 0.17, width / 2, height / 2, r);
    g.addColorStop(0, 'transparent');
    g.addColorStop(0.52, 'rgba(100,0,15,0.14)');
    g.addColorStop(1, '#bc122c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    const c = center(coinBox), radius = Math.max(coinBox.width, coinBox.height) * 0.61;
    glow(c.x, c.y, radius * 2.1, '#d62b26', alpha * (0.15 + pulse * 0.11));
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(age * 0.2);
    ctx.globalAlpha = alpha * 0.58;
    ctx.strokeStyle = '#ff6d46';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; ++i) {
      const a = i * TAU / 8;
      ctx.beginPath();
      ctx.arc(0, 0, radius * (1.05 + pulse * 0.035), a, a + 0.42);
      ctx.stroke();
      ctx.save();
      ctx.rotate(a);
      ctx.strokeRect(radius + 7, -2.5, 5, 5);
      ctx.restore();
    }
    ctx.restore();
    emit(state, dt, 15, () => {
      const edge = Math.random() < 0.55;
      add('wager', 'ember', edge ? rand(0, width) : c.x + rand(-radius, radius),
        edge ? height + 4 : c.y + radius * 0.7, rand(-25, 25), rand(-135, -55),
        rand(0.8, 1.8), rand(1, 2.8), Math.random() < 0.6 ? '#ff523c' : '#ffbf6e');
    });
  }

  function gravity(state, age, alpha, dt) {
    const c = center(stageBox);
    const radius = Math.min(300, Math.max(stageBox.width, stageBox.height) * 0.55);
    glow(c.x, c.y, radius * 1.2, '#6986e8', alpha * 0.13);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(-age * 0.16);
    ctx.scale(1, 0.48);
    for (let i = 0; i < 3; ++i) {
      ctx.globalAlpha = alpha * (0.25 - i * 0.055);
      ctx.strokeStyle = i === 1 ? '#b7a3ff' : '#9ce8ff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + i * 15, age * 0.2 + i * 2, age * 0.2 + i * 2 + 3.9);
      ctx.stroke();
    }
    ctx.restore();
    emit(state, dt, 13, () => add('gravity', 'mote', c.x + rand(-radius, radius),
      c.y + rand(-radius * 0.55, radius * 0.8), rand(-13, 13), rand(-45, -16),
      rand(1.4, 2.7), rand(1.3, 3.5), Math.random() < 0.5 ? '#a9eaff' : '#cfb9ff'));
  }

  function drawCoin(x, y, radius, spin, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.scale(0.58 + 0.42 * Math.abs(Math.cos(spin * 1.7)), 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#d38520';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffe3a0';
    ctx.lineWidth = Math.max(0.7, radius * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.65, -1.8, 1.6);
    ctx.stroke();
    ctx.restore();
  }

  function blackhole(state, age, alpha, dt) {
    const c = center(stageBox);
    const base = Math.min(125, width * 0.2, height * 0.22);
    const grow = ease(clamp(age / 0.6, 0, 1));
    const collapse = 1 - ease(clamp((age - 2.6) / 0.65, 0, 1));
    const size = base * grow * collapse;
    if (age < 3.25 && size > 0.1) {
      glow(c.x, c.y, size * 2.45, '#a64eff', alpha * 0.24);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-0.32);
      ctx.scale(1, 0.42);
      ctx.globalCompositeOperation = 'lighter';
      // Broken, nested spiral arcs form the accretion disk; no DOM coins are moved.
      for (let i = 0; i < 19; ++i) {
        const r = size * (0.7 + i * 0.057);
        const a = age * (1.5 + (19 - i) * 0.075) + i * 0.85;
        ctx.globalAlpha = alpha * (0.24 + (i % 3) * 0.13);
        ctx.lineWidth = 1.5 + (i % 3);
        ctx.strokeStyle = i % 4 === 0 ? '#ffe4af' : i % 2 ? '#b58aff' : '#ffad67';
        ctx.beginPath();
        ctx.arc(0, 0, r, a, a + 3.6);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#070610';
      ctx.beginPath();
      ctx.arc(c.x, c.y, size * 0.43, 0, TAU);
      ctx.fill();
      ctx.restore();
      ring(c.x, c.y, size * 0.46, '#e3baff', alpha * 0.85, 1.3);
      ring(c.x, c.y, size * 0.5, '#a07afa', alpha * 0.28, 2.5);
      // Front lip crosses the event horizon to give the tilted disk depth.
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-0.32);
      ctx.scale(1, 0.42);
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = '#ffd6a0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.88, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
    }
    emit(state, dt, age < 2.65 ? 19 : 0, () => {
      const a = rand(0, TAU), r = base * rand(1.9, 3.3);
      add('blackhole', 'orbit', c.x, c.y, 0, 0, rand(0.9, 1.65), rand(3, 6), '#ffcd77');
      const p = particles[particles.length - 1];
      p.orbit = a; p.radius = r; p.cx = c.x; p.cy = c.y;
    });
    if (age >= 3.25 && !state.burst && state.end === null) {
      state.burst = true;
      purge('blackhole');
      burst('blackhole', c.x, c.y, 48, 290, 'coin', ['#ffe0a0', '#c79bff', '#ffca6a']);
    }
    if (age >= 3.25) {
      const p = clamp((age - 3.25) / 1.15, 0, 1);
      ring(c.x, c.y, base * (0.2 + p * 2.6), '#d9bcff', (1 - p) * alpha * 0.75, 2.5 - p * 2);
      glow(c.x, c.y, base * (1 + p), '#e4b8ff', Math.pow(1 - p, 3) * alpha * 0.26);
    }
  }

  function lightning(state, time) {
    // One shared throttle survives repeated starts: never more than 2 in any second.
    if (time < nextFlash || state.end !== null) return;
    nextFlash = time + rand(0.85, 1.75);
    state.flashAt = time;
    state.bolt = [];
    let x = rand(width * 0.12, width * 0.88), y = 30;
    state.bolt.push({ x, y });
    const target = Math.min(height * 0.62, 440);
    for (let i = 1; i <= 9; ++i) {
      x = clamp(x + rand(-36, 36), 10, Math.max(10, width - 10));
      y = 30 + (target - 30) * i / 9;
      state.bolt.push({ x, y });
    }
  }

  function storm(state, age, alpha, dt, time) {
    const cloudHeight = Math.min(190, height * 0.25);
    ctx.save();
    ctx.globalAlpha = alpha;
    const sky = ctx.createLinearGradient(0, 0, 0, cloudHeight * 2.4);
    sky.addColorStop(0, 'rgba(8,13,31,0.62)');
    sky.addColorStop(1, 'transparent');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, cloudHeight * 2.4);
    // Stable cloud shapes drift gently; no per-frame random flicker.
    for (let i = 0; i < 8; ++i) {
      const x = width * i / 7 + Math.sin(age * 0.28 + i * 2) * 22;
      const y = -cloudHeight * 0.17 + Math.sin(i * 2.4) * 20;
      const r = Math.max(100, width / 5) * (0.85 + Math.sin(i * 3) * 0.13);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.55);
      const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
      g.addColorStop(0, '#121b31');
      g.addColorStop(0.67, 'rgba(25,34,54,0.81)');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.restore();
    if (age > 0.6) lightning(state, time);
    const elapsed = time - state.flashAt;
    if (elapsed >= 0 && elapsed < 0.48 && state.bolt.length) {
      const envelope = Math.sin(Math.PI * elapsed / 0.48);
      // Local cloud illumination only, never a full-screen white rectangle.
      glow(state.bolt[0].x, 0, Math.min(330, width * 0.55), '#adcaff', envelope * alpha * 0.19);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (let pass = 0; pass < 2; ++pass) {
        ctx.globalAlpha = alpha * envelope * (pass ? 0.6 : 0.13);
        ctx.strokeStyle = pass ? '#d9eaff' : '#8aadff';
        ctx.lineWidth = pass ? 1.5 : 7;
        ctx.beginPath();
        state.bolt.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.stroke();
        const b = state.bolt[4];
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + 28, b.y + 18);
        ctx.lineTo(b.x + 43, b.y + 53);
        ctx.stroke();
      }
      ctx.restore();
    }
    emit(state, dt, 64, () => add('storm', 'rain', rand(-width * 0.08, width * 1.15),
      rand(-height * 0.35, 0), rand(-125, -70), rand(650, 980),
      Math.min(2, height / 700 + 0.55), rand(14, 31), '#a7c5e5'));
  }

  function drawParticles(dt, time) {
    for (let i = particles.length - 1; i >= 0; --i) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0 || p.y > height + 100 || p.x < -200 || p.x > width + 200) {
        particles.splice(i, 1);
        continue;
      }
      const state = states.get(p.owner);
      const stopAlpha = !state ? 0 : state.end === null ? 1 : clamp(1 - (time - state.end) / 0.65, 0, 1);
      const fade = Math.min(1, p.life / Math.min(0.5, p.max * 0.4)) * stopAlpha;
      p.spin += p.turn * dt;
      if (p.kind === 'orbit') {
        const t = 1 - p.life / p.max;
        const a = p.orbit + t * t * 8;
        const r = p.radius * Math.pow(1 - t, 1.2);
        p.x = p.cx + Math.cos(a) * r;
        p.y = p.cy + Math.sin(a) * r * 0.55;
        drawCoin(p.x, p.y, p.size * (1 - t * 0.85), a, fade * 0.9);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'coin') {
        p.vy += 150 * dt;
        drawCoin(p.x, p.y, p.size, p.spin, fade);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = fade * (p.kind === 'rain' ? 0.26 : 0.8);
      ctx.strokeStyle = ctx.fillStyle = p.color;
      if (p.kind === 'rain') {
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx / p.vy * p.size, p.y - p.size);
        ctx.stroke();
      } else {
        p.vy -= (p.kind === 'ember' ? 13 : 3) * dt;
        p.x += Math.sin(time * 2 + p.seed) * dt * 9;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= 0.16;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 3, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = fade * 0.85;
        if (p.kind === 'mote') {
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.8, 0); ctx.lineTo(p.size * 1.8, 0);
          ctx.moveTo(0, -p.size * 1.8); ctx.lineTo(0, p.size * 1.8);
          ctx.stroke();
        } else {
          ctx.fillRect(-p.size / 2, -p.size, p.size, p.size * 2);
        }
      }
      ctx.restore();
    }
  }

  function tick(timestamp) {
    frame = 0;
    if (blocked() || document.hidden) { clear(); return; }
    const time = timestamp / 1000;
    // Bounded simulation steps prevent particle jumps after a slow frame.
    const dt = clamp(time - previous, 0, 0.04);
    previous = time;
    if (dirtySize) measure();
    anchors();
    ctx.clearRect(0, 0, width, height);
    updateRotation(time);
    for (const [name, state] of states) {
      const age = Math.max(0, time - state.start);
      if (persistent.has(name)) {
        const active = hasClass(name);
        state.seenClass = state.seenClass || active;
        if (!active && (state.seenClass || age > 0.25)) stop(name, time);
      }
      if (age >= durations[name]) stop(name, time);
      const out = state.end === null ? 1 : clamp(1 - (time - state.end) / 0.65, 0, 1);
      if (out <= 0) {
        states.delete(name);
        purge(name);
        continue;
      }
      const alpha = ease(clamp(age / 0.32, 0, 1)) * out;
      if (name === 'phoenix') phoenix(state, age, alpha, dt);
      else if (name === 'wager') wager(state, age, alpha, dt);
      else if (name === 'gravity') gravity(state, age, alpha, dt);
      else if (name === 'blackhole') blackhole(state, age, alpha, dt);
      else if (name === 'storm') storm(state, age, alpha, dt, time);
    }
    drawParticles(dt, time);
    if (states.size || particles.length || rotation) frame = requestAnimationFrame(tick);
    else clear();
  }

  function observeBody() {
    if (!document.body) return;
    const observer = new MutationObserver(records => {
      if (blocked()) { clear(); return; }
      const time = now();
      for (const name of persistent) {
        const state = states.get(name);
        if (!state) continue;
        // oldValue catches a class added and removed within one task as well.
        const wasActive = records.some(record => (' ' + (record.oldValue || '').replace(/\s+/g, ' ') + ' ').includes(' magic-' + name + ' '));
        state.seenClass = state.seenClass || hasClass(name) || wasActive;
        if (state.seenClass && !hasClass(name)) stop(name, time);
      }
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }

  document.addEventListener('magic', onMagic);
  if (document.body) observeBody();
  else document.addEventListener('DOMContentLoaded', observeBody, { once: true });
  window.addEventListener('resize', () => { dirtySize = true; }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  window.addEventListener('pagehide', clear);
  const motionChanged = () => { if (blocked()) clear(); };
  if (motion.addEventListener) motion.addEventListener('change', motionChanged);
  else motion.addListener(motionChanged);
}());
