'use strict';
/* Interface refresh and test buttons */

/* ---------- ui ---------- */
// Write to the DOM only when a value changes, so steady numbers cost nothing.
function setText(el, v){ v = String(v); if (el.__v !== v){ el.__v = v; el.textContent = v; } }
function setHTML(el, v){ if (el.__h !== v){ el.__h = v; el.innerHTML = v; } }
function setTransform(el, v){ if (el.__tf !== v){ el.__tf = v; el.style.transform = v; } }
const ALTITUDE_LEVELS = [
  [0, 'Tabletop'],
  [.1, 'Short stack'],
  [.5, 'Knee height'],
  [1, 'Window'],
  [2, 'Loft'],
  [3.5, 'Rooftop'],
  [4.5, 'Treetops'],
  [SKY_BIRDS_FROM_M, 'Open sky'],
  [100, 'High above'],
  [1000, 'Cloud base'],
  [SKY_CLOUDS_TOP_M, 'Above the clouds'],
  [SKY_DARK_FROM_M, 'Stratosphere'],
  [SKY_SPACE_M, 'Space']
];
// "Lv 7 · Treetops" for a stack of this many coins, worked out from its altitude the same way as the player's own level
function altitudeLevelFor(coins){
  const height = metresOf(coins), next = ALTITUDE_LEVELS.findIndex(([threshold]) => height + 1e-9 < threshold);
  const level = next < 0 ? ALTITUDE_LEVELS.length : next;
  return {level, name: ALTITUDE_LEVELS[level - 1][1]};
}
let displayedStackLevel = 0;
function updateStackLevel(){
  const height = metresOf(S.stack);
  const nextIndex = ALTITUDE_LEVELS.findIndex(([threshold]) => height + 1e-9 < threshold);
  const level = nextIndex < 0 ? ALTITUDE_LEVELS.length : nextIndex;
  if (level === displayedStackLevel) return;
  displayedStackLevel = level;
  setText($('stackLevel'), `Lv ${level} · ${ALTITUDE_LEVELS[level - 1][1]}`);
  setHTML($('coinLevel'), `<b>Level ${level}</b><i>${ALTITUDE_LEVELS[level - 1][1]}</i>`);   // under the strike coin as well
  const next = ALTITUDE_LEVELS[level]?.[0];
  if (next === undefined){
    setText($('stackNextLevel'), 'Max level');
  } else {
    const target = next < 1 ? fmtMeters(next * 100, 0) + ' cm' : fmtLen(next, next >= 1000 ? -3 : Number.isInteger(next) ? 0 : 1);
    setText($('stackNextLevel'), `Next · ${target}`);
  }
}
/* Milestones: a message across the scene the first time the stack passes each height on a climb (metres) */
const MILESTONES = [
  [1, 'Passing the window'],
  [3.5, 'Leaving the house'],
  [4.5, 'Into the treetops'],
  [SKY_BIRDS_FROM_M, 'Rising into the sky'],
  [100, 'Higher than the tallest trees'],
  [330, 'Taller than the Eiffel Tower'],
  [1000, 'Reaching the clouds'],
  [8849, 'Higher than Mount Everest'],
  [12000, 'Cruising with the airliners'],
  [SKY_DARK_FROM_M, 'The sky is darkening'],
  [50000, 'The air is running out'],
  [80000, 'Leaving the atmosphere'],
  [SKY_SPACE_M, 'Crossing the Kármán line: you have reached space'],
  [400000, 'Level with the space station'],
  [35786000, 'Geostationary orbit'],
  [384400000, 'Passing the Moon'],
  [149597870700, 'As far as the Sun']
];
let milestoneIndex = -1, milestoneEl = null, milestoneTimer = 0;
function showMilestone(text){
  milestoneEl?.remove(); clearTimeout(milestoneTimer);
  milestoneEl = document.createElement('div');
  milestoneEl.className = 'milestone'; milestoneEl.textContent = text;
  tabletop.appendChild(milestoneEl);
  milestoneTimer = setTimeout(() => { milestoneEl?.remove(); milestoneEl = null; }, 5600);
  if (typeof announce === 'function') announce(text);
}
function checkMilestones(){
  if (VISIT_MODE) return;
  const height = metresOf(S.stack);
  let passed = 0; while (passed < MILESTONES.length && height >= MILESTONES[passed][0]) passed++;
  if (milestoneIndex < 0){ if (performance.now() < 1500) return; milestoneIndex = passed; return; }   // a saved stack does not replay its climb
  if (passed > milestoneIndex) showMilestone(MILESTONES[passed - 1][1]);   // jumping up several at once shows the highest
  milestoneIndex = passed;   // falling back re-arms them for the next climb
}
let inventorySignature;
function renderInventory(){
  const equipped = UPGRADES.filter(u => !u.placeholder && !u.inline && u.cat !== 'auto' && own(u.id) > 0);
  const signature = equipped.map(u => u.id + ':' + own(u.id)).join(',');
  if (signature === inventorySignature) return;
  inventorySignature = signature;
  Array.from($('inventory').children).forEach((slot, i) => {
    const u = equipped[i];
    if (!u){
      slot.replaceChildren();
      slot.removeAttribute('title');
      slot.setAttribute('aria-label', 'Empty slot');
      return;
    }
    const level = own(u.id);
    const label = level > 1 ? `${u.name}, level ${level}` : u.name;
    slot.title = label;
    slot.setAttribute('aria-label', label);
    slot.innerHTML = ICON_IMAGES[u.id] ? `<img src="${ICON_IMAGES[u.id]}" alt="" draggable="false">` : svg(u.icon, 'i inventory-icon');
    if (level > 1){
      const badge = document.createElement('span');
      badge.className = 'inventory-level';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = level;
      slot.appendChild(badge);
    }
  });
}
function ui(full){
  const c = cps(), L = layout();
  if (TEST_MODE && !VISIT_MODE && S.coins < TEST_BALANCE) S.coins = TEST_BALANCE;   // topped up after every purchase
  setText($('coinsNum'), TEST_MODE && !VISIT_MODE ? '∞' : fmt(S.coins));
  setText($('cpsNum'), fmtRate(c));
  setText($('stackNum'), fmt(S.stack));
  updateStackLevel();
  setText($('bestNum'), fmt(S.bestStack));
  setText($('toppledNum'), S.toppled);
  setText($('bonusNum'), '×' + stackBonus().toFixed(2));
  setText($('clickNum'), fmt(clickPower()));
  setText($('denom'), L.total > L.n ? 'Tall stack shown at reduced scale' : '');
  checkMilestones();   // on every refresh, so a message comes the moment a height is passed
  const lim = leanLimit();
  setText($('leanNum'), shownLean.toFixed(1) + '°');
  setTransform($('leanBar'), `scaleX(${toppleRisk()})`);
  $('lean').classList.toggle('warn', lean > lim*.55);
  setRisk(false);
  for (const u of UPGRADES){
    const t = tiles[u.id];
    if (u.placeholder){
      if (!t.mystery){ t.mystery = true; t.el.hidden = false; t.el.classList.add('mystery', 'slot'); setText(t.el.querySelector('.tile-name'), '???'); setText(t.price, '?'); setTransform(t.bar, 'scaleX(0)'); t.el.setAttribute('aria-disabled', 'true'); }
      continue;
    }
    if (t.inline){
      // the arrow on the Helper button: there once a helper is hired, lit when you can afford the next level
      const n = own(u.id), p = price(u), maxed = n >= u.max, short = !!u.reqs && !maxed && own(u.inline) < u.reqs[n];
      const ready = own(u.inline) > 0;
      const can = !VISIT_MODE && ready && !maxed && !short && !needsHelper(u) && S.coins >= p;
      t.el.classList.toggle('waiting', short);
      t.el.classList.toggle('can', can); t.el.classList.toggle('maxed', maxed);
      t.el.classList.toggle('locked-icon', !ready);
      t.el.setAttribute('aria-disabled', String(!can));
      // a black arrow until its first level is bought; its price stays hidden till then
      const secret = !n && !VISIT_MODE && !S.rebuild[u.id];
      if (t.mystery !== secret){ t.mystery = secret; t.el.classList.toggle('mystery', secret); }
      setText(t.level, maxed ? 'Max' : n ? 'Lv ' + n : '');
      t.el.setAttribute('aria-label', !ready ? 'Locked upgrade. Buy this tool first' : `${u.name}, level ${n} of ${u.max}. ${u.effect}. ${maxed ? 'Fully upgraded' : `Price ${fmt(p)} coins`}`);
      continue;
    }
    const n = own(u.id), p = price(u), maxed = n >= u.max;
    // Nothing is revealed until it is bought: before that an item is a black silhouette named ??? (its price shows).
    // It glows once you can afford it, and buying it blind reveals it. The Helper is the one exception: it starts the game.
    const visible = !VISIT_MODE || n > 0;   // every tool is on show from the start; a visit shows only what they own
    const show = visible, mystery = visible && !n && u.id !== 'apprentice' && !S.rebuild[u.id];
    const can = !VISIT_MODE && !maxed && !needsHelper(u) && S.coins >= p;
    t.el.classList.toggle('can', can); t.el.classList.toggle('maxed', maxed);
    // a tool you cannot pay for yet is dimmed, like the locked ones
    t.el.classList.toggle('poor', !VISIT_MODE && u.cat === 'auto' && !mystery && !maxed && !can);
    t.el.classList.toggle('rebuild', !VISIT_MODE && rebuilding(u));
    t.el.classList.toggle('unlocked', n > 0 || u.id === 'apprentice');
    (t.wrap || t.el).hidden = !show;
    if (t.mystery !== mystery){ t.mystery = mystery; t.el.classList.toggle('mystery', mystery); }
    t.el.classList.toggle('locked-icon', mystery || needsHelper(u));
    t.el.style.setProperty('--level', n / u.max);
    setText(t.el.querySelector('.tile-name'), mystery ? '???' : u.name);
    if (u.id === 'sticks' && t.supportLevel !== n){   // the store picture follows the level of the supports
      t.supportLevel = n;
      t.el.classList.add('sticks-tile');
      t.el.querySelector('.icon').src = supportIcon(Math.max(1, n));
    }
    const castable = !!u.cd && !u.passive && n > 0 && !VISIT_MODE && !cooldownLeft(u.id);
    if (u.cd) t.el.classList.toggle('castable', castable);
    const canBuy = (can && (!t.upgrade || !n)) || castable;
    if (t.blocked !== !canBuy){ t.blocked = !canBuy; t.el.setAttribute('aria-disabled', String(!canBuy)); }
    setHTML(t.owned, u.id === 'sticks' && n ? 'Lv ' + n : t.row ? String(n) : `${n}<small>/${u.max}</small>`);
    if (t.upgrade){
      t.upgrade.el.classList.toggle('can', can && n > 0);
      t.upgrade.el.classList.toggle('locked-icon', !n);
      t.upgrade.el.classList.toggle('maxed', maxed);
      t.upgrade.el.setAttribute('aria-disabled', String(!can || !n));
      t.upgrade.el.setAttribute('aria-label', !n ? 'Locked upgrade. Buy this tool first' :
        `Upgrade ${u.name}, level ${u.id === 'sticks' ? n : n - 1} of ${u.id === 'sticks' ? u.max : u.max - 1}. ${maxed ? 'Fully upgraded' : `Price ${fmt(p)} coins`}`);
      setText(t.upgrade.level, maxed ? 'Max' : n ? 'Lv ' + (u.id === 'sticks' ? n : n - 1) : '');
    }
    if (u.cd && n) setText(t.price, cooldownLeft(u.id) ? cooldownLeft(u.id) + ' s' : u.passive ? 'Ready' : 'Cast');
    else setText(t.price, maxed ? 'Max' : p ? (rebuilding(u) ? 'Rebuild ' : '') + fmt(p) : 'Free');
    setTransform(t.bar, `scaleX(${mystery ? 0 : maxed ? 1 : (p ? Math.min(1, S.coins/p) : 1)})`);
  }
  const g = ingotsFor();
  setHTML($('prestigeText'), g ? `Melt down for <b>${g} ${g === 1 ? 'ingot' : 'ingots'}</b>, +${g*INGOT_BONUS*100}% to all output for good` : `Earn ${fmt(MELT_FROM)} coins this run to melt down for ingots. You have <b>${S.ingots}</b>`);
  $('meltBtn').disabled = VISIT_MODE || !g;
  if (full){
    renderInventory();
    for (const u of UPGRADES){
      const n = own(u.id), p = price(u);
      if (u.placeholder){ tiles[u.id].el.setAttribute('aria-label', 'Locked enchantment slot, coming soon'); continue; }
      if (u.inline) continue;
      if (tiles[u.id].mystery){ tiles[u.id].el.setAttribute('aria-label', `Locked item, price ${fmt(p)} coins${!needsHelper(u) && S.coins >= p ? ', you can afford it' : ''}`); continue; }
      tiles[u.id].el.setAttribute('aria-label', `${u.name}, ${CATS[u.cat].name}. ${u.desc}. ${effectText(u)}. Owned ${n} of ${u.max}. ${n >= u.max ? 'Fully bought' : needsHelper(u) ? `Price ${fmt(p)} coins, hire a helper first` : `Price ${fmt(p)} coins, ${S.coins >= p ? 'affordable' : `${fmt(p - S.coins)} more needed`}`}`);
    }
    const autos = UPGRADES.filter(u => u.cps && own(u.id));
    $('crew').innerHTML = autos.length ? autos.map(u => `<li>${svg(u.icon)}<span>${u.name}</span><span class="num">${fmtRate(toolTotal(u))}/s</span><span class="num n">${own(u.id)}</span></li>`).join('')
      : '<li class="empty">No auto-stackers yet. Buy one in the store</li>';
    cv.setAttribute('aria-label', S.stack >= 1 ? `Stack of ${fmt(S.stack)} coins, about ${fmtMeters(metresOf(S.stack), 2)} metres tall, leaning ${shownLean.toFixed(1)} degrees of ${lim} allowed` : 'Empty stack');
    renderStats();
    if (typeof syncHangingHelpers === 'function') syncHangingHelpers();
    if (typeof syncFireflies === 'function') syncFireflies();
    syncToolScene();
    if (detailId) showDetail(U[detailId]);
    syncAch();
  }
}
let achSig = '';
function syncAch(){
  const sig = ACH.map(a => (S.claimed[a.id] ? 'c' : '') + Math.floor(Math.min(a.target, a.val(S))/a.target*50)).join(',');
  if (sig !== achSig) { achSig = sig; renderAch(); }
}

// just above the skylight, and among the tree tops
const TEST_ROOF_COINS = Math.round(ROOF_COIN_COUNT + 70), TEST_TREE_COINS = Math.round(ROOF_COIN_COUNT + 280);
function placeTestStack(count){
  S.stack = count;
  prevStackSeen = count; stackRate = 0;
  showStrikeCoin(rollCoin(currentCoin));
  struckBatches.length = 0;
  lean = shownLean = dropAcc = 0;
  collapse = null;
  drops = [];
  flyers = [];
  clickTimes = [];
  toppledAt = -Infinity;
  graceUntil = performance.now() + 1000;
  positionCamera(stackCameraTarget());
  announce(`Practice stack placed at ${count} coins`);
  ui(true);
}
$('testRoofBtn').addEventListener('click', () => placeTestStack(TEST_ROOF_COINS));
$('testTreesBtn').addEventListener('click', () => placeTestStack(TEST_TREE_COINS));
$('testBirdsBtn').addEventListener('click', () => placeTestStack(TEST_BIRD_COINS));
$('testSpaceBtn').addEventListener('click', () => placeTestStack(TEST_SPACE_COINS));
// The jump buttons are for test mode only. Switching mode restarts the game, since prices and heights change.
for (const id of ['testRoofBtn', 'testTreesBtn', 'testBirdsBtn', 'testSpaceBtn']) $(id).hidden = !TEST_MODE;
// Players never see the test button. It appears at ?test (and stays while test mode is on, so it can be switched off).
$('testModeBtn').hidden = !(LOCAL_COPY && (TEST_MODE || /[?&]test(&|=|$)/.test(location.search)));
$('testModeBtn').setAttribute('aria-pressed', String(TEST_MODE));
$('testModeBtn').textContent = TEST_MODE ? 'Test mode on' : 'Test mode off';
$('testModeBtn').addEventListener('click', () => {
  if (S.earnedAll > 0 && !confirm(`Turn test mode ${TEST_MODE ? 'off' : 'on'}? Test mode uses a separate, unsaved run.`)) return;
  try { localStorage.setItem('cs.testMode', TEST_MODE ? '0' : '1'); } catch (e) {}
  location.reload();
});
