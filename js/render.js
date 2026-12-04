'use strict';
/* Drawing the stack, collapse and topple */

function drawStack(t, dt){
  towerTime = t;
  const c = cx2; c.clearRect(0,0,W,H);
  gx.clearRect(0,0,W,H);
  sx.clearRect(0,0,W,H);
  const L = layout(), floorY = L.floorY, cxm = L.cxm;
  drawTreeTops(L);
  drawSkyFx(L, t);
  // Rear machinery: one scene crane appears on the first purchase (also in visits).
  const craneCount = own('crane');
  drawArcadeCrane(c, L, t, craneCount);
  drawArcadeCrane(gx, L, t, craneCount);
  drawCollapse(c, L, dt);
  // Contact and cast shadows anchor the stack to the illustrated tabletop.
  if (L.n && floorY < H + EH){
    const coinWidth = towerPose(0, L, 0).width;
    c.fillStyle = '#3c210d35';
    c.beginPath();c.ellipse(cxm+coinWidth*.06, floorY-2, coinWidth*.49, coinWidth*.075, -.08, 0, Math.PI*2);c.fill();
    c.fillStyle = '#35200da8';
    c.beginPath();c.ellipse(cxm, floorY-2, coinWidth*.39, coinWidth*.046, 0, 0, Math.PI*2);c.fill();
  }
  if (typeof drawPotionAura === 'function') drawPotionAura(c, L, swayDeg(t) * Math.PI / 180, false);
  // tower
  const a = swayDeg(t) * Math.PI / 180;
  const {first, end} = visibleDiscs(L);
  for (let i = first; i < end; i++){
    const pose = towerPose(i, L, a);
    const y = stackCoinY(floorY, i, pose.height);
    const sprite = stackSprite(i, L);
    c.drawImage(sprite, pose.x - pose.width / 2, y - pose.height / 2, pose.width, pose.height);
    gx.drawImage(sprite, pose.x - pose.width / 2, y - pose.height / 2, pose.width, pose.height);
  }
  if (typeof drawPotionAura === 'function') drawPotionAura(c, L, a, true);
  drawScale(sx, L, a, first, end);
  drawSupportSticks(c, L);
  drawSupportSticks(gx, L);
  // auto-stacker drops
  const top = stackTop(L, a);
  for (let i=drops.length-1;i>=0;i--){
    const p = drops[i]; p.vy += 1600*dt; p.y += p.vy*dt; p.x += (top.x - p.x)*Math.min(1, dt*8);
    if (p.y >= top.y - T) { drops.splice(i,1); continue; }
    c.drawImage(p.sprite, p.x - top.width / 2, p.y - top.height / 2, top.width, top.height);
  }
  return L;
}

// Motion is relative to the stack's base so resizing keeps loose coins on the table.
const FALL_GRAVITY = 1150;
const FALL_ACCELERATION = 17;
const SPILL_LIFETIME = 4.2;

function startCollapse(layout, leanAngle){
  const {first, end} = visibleDiscs(layout);
  const count = end - first;
  const baseOffset = first * T;
  const direction = leanAngle < 0 ? -1 : 1;
  const coins = Array.from({length: count}, (_, index) => {
    const pose = towerPose(first + index, layout, leanAngle);
    const fraction = index / Math.max(1, count - 1);
    return {
      sprite: stackSprite(first + index, layout),
      originX: pose.x - layout.cxm,
      width: pose.width, height: pose.height,
      originY: stackCoinY(0, index, pose.height),
      releaseAt: .21 + (1 - fraction) * .13 + Math.random() * .035,
      depthTarget: (Math.random() - .42) * 32,
      scatter: 22 + Math.random() * 52,
      spin: (Math.random() - .24) * 8,
      x: 0, y: 0, vx: 0, vy: 0, depth: 0, depthVelocity: 0,
      angle: 0, angularVelocity: 0, flatTime: 0, landingAngle: 0,
      loose: false, grounded: false
    };
  });
  // above the atmosphere there is nothing to fall onto: the stack drifts apart instead
  const zeroG = metresOf(layout.total) >= SKY_SPACE_M;
  return {direction, coins, baseOffset, age: 0, sounded: false, zeroG, total: layout.total};
}

function contactRadius(angle, coin){
  return Math.hypot(coin.width / 2 * Math.sin(angle), coinContactDepth(coin.height) * Math.cos(angle));
}

function advanceCollapse(spill, dt){
  spill.age += dt;
  if (spill.zeroG){
    // Zero gravity: coins come loose from the top down and float off slowly, turning, never landing.
    for (const coin of spill.coins){
      if (!coin.loose){
        coin.x = coin.originX; coin.y = coin.originY;   // still part of the stack until it comes loose
        if (spill.age < coin.releaseAt * 1.6) continue;
        coin.loose = true;
        const push = 18 + coin.scatter * .7, around = Math.random() * Math.PI * 2;
        coin.vx = spill.direction * push * .8 + Math.cos(around) * 26;
        coin.vy = -12 - Math.random() * 30 + Math.sin(around) * 18;
        coin.angularVelocity = (Math.random() - .5) * 2.4;
      }
      coin.x += coin.vx * dt;
      coin.y += coin.vy * dt;
      coin.angle += coin.angularVelocity * dt;
    }
    return false;
  }
  const {age, direction} = spill;
  const pivot = direction * (spill.coins[0]?.width || 0) * .25;
  const angle = direction * Math.min(1.08, .5 * FALL_ACCELERATION * age * age);
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  let impact = false;
  for (const coin of spill.coins){
    if (!coin.loose){
      const dx = coin.originX - pivot;
      const dy = coin.originY;
      coin.x = pivot + dx * cosine - dy * sine;
      coin.y = dx * sine + dy * cosine;
      coin.angle = angle;
      const touching = coin.y + contactRadius(angle, coin) >= spill.baseOffset;
      if (age < coin.releaseAt && (age < .14 || !touching)) continue;
      const speed = direction * Math.min(5.8, FALL_ACCELERATION * age);
      coin.vx = Math.max(-210, Math.min(210, -speed * coin.y)) + direction * coin.scatter;
      coin.vy = Math.max(-50, Math.min(195, speed * (coin.x - pivot)));
      coin.angularVelocity = speed + coin.spin;
      coin.depthVelocity = coin.depthTarget * 3.4;
      coin.loose = true;
    }

    coin.x += coin.vx * dt;
    coin.depth += coin.depthVelocity * dt;
    coin.depthVelocity *= Math.exp(-3.4 * dt);
    if (coin.grounded){
      // On the table the face rocks toward flat while sliding friction stops the coin.
      coin.flatTime += dt;
      coin.angle = coin.flatTime > .4 ? 0 : coin.landingAngle * Math.cos(coin.flatTime * 30) * Math.exp(-coin.flatTime * 12);
      coin.y = spill.baseOffset - contactRadius(coin.angle, coin);
      coin.vx *= Math.exp(-9 * dt);
      if (Math.abs(coin.vx) < 1) coin.vx = 0;
      continue;
    }

    coin.vx *= Math.exp(-.65 * dt);
    coin.vy += FALL_GRAVITY * dt;
    coin.y += coin.vy * dt;
    coin.angle += coin.angularVelocity * dt;
    if (spill.age > 1.2){
      // Late in the spill, airborne coins stop tumbling so every one settles face up.
      const flat = Math.round(coin.angle / Math.PI) * Math.PI;
      const ease = Math.exp(-10 * dt);
      coin.angle = flat + (coin.angle - flat) * ease;
      coin.angularVelocity *= ease;
    }
    const radius = contactRadius(coin.angle, coin);
    if (coin.y + radius < spill.baseOffset) continue;
    coin.y = spill.baseOffset - radius;
    impact = true;
    // Turning the rim into the wood transfers some angular energy to the rebound.
    const rimSpeed = Math.abs(Math.sin(2 * coin.angle) * coin.angularVelocity * coin.width * .19);
    const rebound = Math.min(128, Math.max(0, coin.vy) * .30 + rimSpeed * .26);
    coin.vx *= .7;
    coin.angularVelocity *= -.46;
    if (rebound > 48 && spill.age < 2){
      coin.vy = -rebound;
    } else {
      coin.grounded = true;
      coin.vy = 0;
      coin.landingAngle = coin.angle - Math.round(coin.angle / Math.PI) * Math.PI;
      coin.angle = coin.landingAngle;
    }
  }
  return impact;
}

function drawCollapse(c, layout, dt){
  const spill = collapse;
  if (!spill) return;
  if (S.settings.reduce || spill.age >= SPILL_LIFETIME){ collapse = null; return; }
  // Small steps keep rim contacts stable after a slow frame or tab switch.
  const steps = Math.max(1, Math.ceil(dt * 120));
  for (let step = 0; step < steps; step++){
    if (advanceCollapse(spill, dt / steps) && !spill.sounded){
      spill.sounded = true;
      thud();
    }
  }
  const opacity = Math.min(1, Math.max(0, (SPILL_LIFETIME - spill.age) / .55));
  const ordered = [...spill.coins].sort((a,b) => a.y + a.depth - b.y - b.depth);
  if (!spill.zeroG && layout.floorY < H + EH) for (const coin of ordered){
    const x = layout.cxm + coin.x;
    const y = layout.floorY + coin.depth;
    const gap = Math.max(0, spill.baseOffset - coin.y - contactRadius(coin.angle, coin));
    c.globalAlpha = opacity * (.06 + .21 * Math.exp(-gap / 48));
    c.fillStyle = '#351c0b';
    c.beginPath();
    c.ellipse(x, y, coin.width * (.40 + Math.min(.15, gap / 440)), coin.height * .30, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Draw the intact portion bottom first, then the loose coins back to front.
  const foreground = ordered.filter(coin => coin.loose);
  const attached = spill.coins.filter(coin => !coin.loose);
  c.globalAlpha = spill.zeroG ? opacity : 1;   // drifting coins fade into the dark
  for (const coin of foreground.concat(attached)){
    c.save();
    c.translate(layout.cxm + coin.x, layout.floorY - spill.baseOffset + coin.depth + coin.y);
    c.rotate(coin.angle);
    c.drawImage(coin.sprite, -coin.width / 2, -coin.height / 2, coin.width, coin.height);
    c.restore();
  }
  c.globalAlpha = 1;
}

function topple(){
  if (phoenixSave()) return;
  endMagic();
  const floated = featherSave();   // Featherfall: tools stay
  const t = performance.now()/1000;
  const L = layout();
  if (floated || S.settings.reduce || !L.n) thud();
  else collapse = startCollapse(L, swayDeg(t) * Math.PI / 180);
  const lost = Math.floor(S.stack);
  S.runs.push({stack: lost, at: Date.now()}); S.runs.sort((x,y) => y.stack - x.stack); S.runs = S.runs.slice(0,5);
  S.stack = 0; if (WORLD_COINS[currentCoin]?.unlock) showStrikeCoin(rollCoin()); struckBatches.length = 0; S.toppled++; lean = 0; shownLean = 0; drops = [];
  S.coins = 0;
  rankAction(floated ? 'cast:featherfall' : 'topple');
  S.earnedRun = 0;
  if (!floated){ rememberForRebuild(); S.owned = {}; }
  // ingots from melting down are kept: they are for good
  dropAcc = wobbleLevel = stackRate = prevStackSeen = 0;
  showStrikeCoin(rollCoin());
  renderCollection();
  flyers = [];
  clickTimes = []; toppledAt = graceUntil = performance.now() + 1500;
  announce(`The stack toppled at ${fmt(lost)} coins. Your balance, tools and enhancements have reset.`);
  ui(true);
}
