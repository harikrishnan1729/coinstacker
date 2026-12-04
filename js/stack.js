'use strict';
/* Stack layout, camera, wobble and sway */

const struckBatches = [];

function recordStrike(before, after, type){
  const first = Math.floor(before), end = Math.floor(after);
  if (end > first) struckBatches.push({first, end, type});
}

function stackSprite(disc, layout){
  // A compressed disc stands for a batch. Its color comes from the newest coin in it.
  const index = disc === layout.n - 1 ? layout.total - 1
    : Math.min(Math.floor(coinAtLevel(disc + 1, layout.total)), layout.total) - 1;
  let first = 0, last = struckBatches.length - 1;
  while (first <= last){
    const middle = (first + last) >>> 1;
    const batch = struckBatches[middle];
    if (index < batch.first) last = middle - 1;
    else if (index >= batch.end) first = middle + 1;
    else return stackSprites[batch.type];
  }
  let hash = Math.imul(index ^ (index >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0;
  return stackSprites[chooseAtHeight(index, -1, (hash >>> 16)/65536, (hash & 65535)/65536)];
}

function resize(){
  const r = cv.getBoundingClientRect();
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = r.width; H = r.height;
  tabletop.style.setProperty('--loft-height', `${-roofHeight()}px`);
  frameFarmhouse();
  syncFarmhouse();
  updateCamera(0);
  cvRect = null;
  cv.width = W*dpr; cv.height = H*dpr;
  cx2.setTransform(dpr,0,0,dpr,0,0);
  cx2.imageSmoothingEnabled = true;
  ghost.width = W*dpr; ghost.height = H*dpr;
  scaleCv.width = W*dpr; scaleCv.height = H*dpr; sx.setTransform(dpr,0,0,dpr,0,0);
  gx.setTransform(dpr,0,0,dpr,0,0);
  gx.imageSmoothingEnabled = true;
  for (const [cnv, ctx] of [[treesBack, tbx], [treesFront, tfx], [skyFx, skx]]) { cnv.width = W*dpr; cnv.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0); }
  fx.width = innerWidth*dpr; fx.height = innerHeight*dpr;
  fxc.setTransform(dpr,0,0,dpr,0,0);
  fxc.imageSmoothingEnabled = true;
}
// Only the portion inside the camera is drawn. Beyond this many coins, each disc
// gradually represents more coins so exceptionally large idle stacks remain navigable.
// The painting's own skylight is 820 coins up; out of test mode the barn is taller by BARN_STOREYS storeys.
const PICTURE_ROOF_COINS = 820;
const ROOF_COIN_COUNT = PICTURE_ROOF_COINS * HEIGHT_SCALE;
const BARN_EXTRA_COINS = ROOF_COIN_COUNT - PICTURE_ROOF_COINS;   // added by the extra storeys
const RAFTER_COIN_COUNT = ROOF_COIN_COUNT - 80;
// Everything up to and through the tree tops is drawn full size.
const FULL_SIZE_COINS = ROOF_COIN_COUNT + 380;
const SCALE_CURVE = 180;
function roofHeight(){
  return stackCoinY(tableLevel(), ROOF_COIN_COUNT - 1, stackSpriteHeight());
}
// Squashing is measured down from the top: the newest FULL_SIZE_COINS coins are always drawn full size, so every
// coin you place shows even at 100 km, and only the coins far below the top are squeezed together.
const squash = d => d <= FULL_SIZE_COINS ? d : FULL_SIZE_COINS + SCALE_CURVE * Math.log1p((d - FULL_SIZE_COINS) / SCALE_CURVE);
const unsquash = x => x <= FULL_SIZE_COINS ? x : FULL_SIZE_COINS + SCALE_CURVE * Math.expm1((x - FULL_SIZE_COINS) / SCALE_CURVE);
function projectedLevels(total){
  return total <= FULL_SIZE_COINS ? total : Math.ceil(squash(total));
}
// The level (in disc heights above the table) where coin number `coin` sits. Above the top it carries on 1:1.
function levelOfCoin(coin, total = Math.floor(S.stack)){
  return projectedLevels(total) - squash(total - coin);
}
// The inverse: how many coins lie below a given level.
function coinAtLevel(level, total = Math.floor(S.stack)){
  return total - unsquash(projectedLevels(total) - level);
}
// Pixels climbed so far, counting every coin at full size. Moves the sky one coin per coin, even far up.
// the height the scene shows: the stack, or in space the stack that just broke up, until its coins have drifted off
const shownStack = () => collapse?.zeroG ? collapse.total : S.stack;
const climbedPx = () => (cameraLift + T * Math.max(0, Math.floor(shownStack()) - projectedLevels(Math.floor(shownStack()))));
function layout(){
  const total = Math.floor(S.stack);
  return {floorY: tableLevel() + cameraLift, n: projectedLevels(total), total, cxm: coinAxis()};
}
let lean = 0, shownLean = 0, drops = [], collapse = null, dropAcc = 0;

function visibleDiscs(layout){
  const first = Math.max(0, Math.min(layout.n, Math.floor((layout.floorY - H - EH * 2) / T)));
  const end = Math.min(layout.n, Math.max(first, Math.ceil((layout.floorY + EH * 2) / T)));
  return {first, end};
}

function towerOffset(height, totalHeight, angle){
  // Limit sideways drift so even a tall, leaning stack can pass between the rafters.
  const fraction = totalHeight > 0 ? height / totalHeight : 0;
  return Math.tanh(Math.tan(angle) * height * fraction / 21) * 21;
}

const PORTRAIT_WIDTH = 724;
const PORTRAIT_HEIGHT = 2172;
const TABLE_PIXEL = 2006;
const RAFTER_PIXEL = 495;
const OPENING_PIXEL = 266;
const OPENING_X = PORTRAIT_WIDTH - 106;
const FARMHOUSE_ZOOM = 3.42;
const TABLE_SEAT = 4;
// One storey of the barn wall, rows 1290 to 1566 of the painting (assets/img/barn-band.webp): repeated to make the tall barn.
const STOREY_TOP = 1290, STOREY_BOTTOM = 1566;
const barnWallEl = document.querySelector('.barn-wall'), barnLowerEl = document.querySelector('.barn-lower');

function tableLevel(){ return Math.round(H * .78); }
function coinWidth(){ return Math.min(DW + 2, W * .43); }
function coinAxis(){ return W / 2; }
function stackSpriteHeight(){ return coinWidth() * (EH + T + 2) / (DW + 2); }

function coinContactDepth(height){
  // The painted bottom edge sits at 27.5 in a 30-unit sprite with transparent padding.
  return height * (27.5 / 30 - .5);
}

function stackCoinY(surface, index, height){
  return surface + TABLE_SEAT - Math.max(0, index) * T - coinContactDepth(height);
}

function stackTop(layout, angle){
  const index = layout.n - 1;
  const pose = towerPose(index, layout, angle);
  return {...pose, y: stackCoinY(layout.floorY, index, pose.height)};
}

const STACK_TOP_AT = .55;   // where a tall stack's top sits, as a share of the view's height from the top
function stackCameraTarget(total = S.stack){
  // One steady speed: the camera waits until the top reaches just below the middle of the view, then rises
  // exactly one coin for every coin. That keeps the helpers and machines above the stack's top clear of it.
  const height = projectedLevels(Math.floor(total)) * T;
  return Math.max(0, height - (tableLevel() - H * STACK_TOP_AT));
}

function smoothstep(value){
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// The farmhouse painting is drawn at the coins' own scale: table to roof opening in the painting is 820 coins.
// The whole house then moves rigidly with the stack, so the camera never seems to speed up or slow down.
function farmhouseScale(){ return PICTURE_ROOF_COINS * T / (TABLE_PIXEL - OPENING_PIXEL); }

function frameFarmhouse(){
  const scale = farmhouseScale();
  // Frame the opening over the center of the stack once, even at ground level.
  tabletop.style.setProperty('--farmhouse-width', `${PORTRAIT_WIDTH * scale}px`);
  farmhouseX = coinAxis() - OPENING_X * scale;
  tabletop.style.setProperty('--farmhouse-x', `${farmhouseX}px`);
  barnWallEl.style.backgroundSize = `100% ${(STOREY_BOTTOM - STOREY_TOP) * scale}px`;
  tabletop.classList.toggle('tall-barn', BARN_STOREYS > 0);
}

let exteriorTreeLimit = 0;
function syncFarmhouse(){
  const pictureScale = farmhouseScale();
  // fixed to the table, which moves with the camera
  const pictureY = cameraLift + tableLevel() - TABLE_PIXEL * pictureScale;
  // In the tall barn the painting is cut below the top storey's beam and lifted by the extra storeys;
  // its lower part (the bench and window) stays on the table and the repeated storeys fill the gap.
  const extra = BARN_EXTRA_COINS * T, upperY = pictureY - extra;
  exteriorTreeLimit = upperY - 47 * pictureScale;
  const layerTransform = `translate(${farmhouseX}px, ${upperY}px) scaleX(-1)`;
  for (const layer of farmhouseLayers) layer.style.transform = layerTransform;
  if (extra > 0){
    barnLowerEl.style.transform = `translate(${farmhouseX}px, ${pictureY}px) scaleX(-1)`;
    // only the part of the storeys that is on screen is laid out
    const wallTop = upperY + STOREY_BOTTOM * pictureScale, wallBottom = wallTop + extra;
    const top = Math.max(wallTop, -40), bottom = Math.min(wallBottom, H + 40);
    barnWallEl.hidden = bottom <= top;
    if (bottom > top){
      barnWallEl.style.height = `${bottom - top}px`;
      barnWallEl.style.transform = `translate(${farmhouseX}px, ${top}px) scaleX(-1)`;
      barnWallEl.style.backgroundPosition = `0 ${wallTop - top}px`;
    }
  }
  if (tablePropsEl) tablePropsEl.style.top = `${pictureY + TABLE_PIXEL * pictureScale}px`;
  if (floorEl) floorEl.style.top = `${pictureY + PORTRAIT_HEIGHT * pictureScale - 1}px`;
}

// The taller the stack, the less steady it sits, but only slightly: a faint snaking misalignment and a slow
// tremble that build with height and are strongest at the top, topping out near 2% of a coin's width.
let towerTime = 0;
// Smoothed clicks per second: the faster you strike, the more the stack shakes.
let wobbleLevel = 0;
function instability(index, layout){
  const build = Math.pow(Math.min(1, (layout.total || 0) / (ROOF_COIN_COUNT + 480)), .8);
  const along = layout.n > 1 ? Math.pow(Math.min(1, index / (layout.n - 1)), 1.35) : 0;
  const steady = stickSteady();
  const placing = Math.min(wobbleLevel, 14) * handsSteady();
  const amp = coinWidth() * .02 * build * along * steady * (1 + .4 * placing) * wobbleGrowth(12);
  const snake = (Math.sin(index * .043 + 1.3) + .7 * Math.sin(index * .017 + 4.1) + .5 * Math.sin(index * .0071 + 2.2)) / 2.2;
  const tremble = S.settings.reduce ? 0 : Math.sin(towerTime * .9 + index * .012) * .6 + Math.sin(towerTime * 2.3 + index * .03) * .25;
  let out = amp < .01 ? 0 : amp * (snake * .6 + tremble);
  if (!S.settings.reduce && wobbleLevel > .05 && along > 0){
    // quick shake that scales with clicks per second, at every height, strongest at the top
    const shake = coinWidth() * .0045 * placing * along * steady * (.25 + .75 * build);
    out += shake * (Math.sin(towerTime * 7.3 + index * .05) * .7 + Math.sin(towerTime * 11.9 + index * .09) * .3);
  }
  return out;
}
function towerPose(index, layout, angle){
  const level = Math.max(0, index + 1);
  const roofApproach = smoothstep((level - RAFTER_COIN_COUNT) / (ROOF_COIN_COUNT - RAFTER_COIN_COUNT - 35));
  const width = coinWidth();
  const drift = (towerOffset(index * T, layout.n * T, angle) + instability(index, layout)) * (1 - roofApproach * .88);
  return {x: layout.cxm + drift, width, height: stackSpriteHeight()};
}

function positionCamera(lift){
  if (lift === cameraLift) return;
  cameraLift = lift;
  syncFarmhouse();
}

function updateCamera(dt){
  if (collapse && (collapse.zeroG || collapse.age < 1.15)) return;   // in space, watch the coins drift off first
  const target = stackCameraTarget();
  if (S.settings.reduce){ positionCamera(target); return; }
  // A fast-growing stack may run only a little ahead of the camera, so its top stays near the middle.
  const lagLimit = .06;
  const startingLift = Math.max(cameraLift, target - H * lagLimit);
  const eased = startingLift + (target - startingLift) * -Math.expm1(-2.6 * dt);
  positionCamera(Math.abs(target - eased) < .05 ? target : eased);
}

function swayDeg(t){
  if (timeOn()) return shownLean;   // Time Spell: the stack holds still
  const amp = ((S.settings.reduce ? .15 : .4) + .3*Math.log10(1 + S.stack)) * (1 + (S.settings.reduce ? 0 : .18 * Math.min(wobbleLevel, 14) * handsSteady())) * stickSteady() * wobbleGrowth(4) * (wagerOn() ? 2 : 1);
  return shownLean + Math.sin(t*1.7)*amp + Math.sin(t*2.9)*amp*.25;
}
function topPoint(t){
  return stackTop(layout(), swayDeg(t) * Math.PI / 180);
}
