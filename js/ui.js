'use strict';
/* Interface refresh and test buttons */

/* ---------- ui ---------- */
// Write to the DOM only when a value changes, so steady numbers cost nothing.
function setText(el, v){ v = String(v); if (el.__v !== v){ el.__v = v; el.textContent = v; } }
function setHTML(el, v){ if (el.__h !== v){ el.__h = v; el.innerHTML = v; } }
function setTransform(el, v){ if (el.__tf !== v){ el.__tf = v; el.style.transform = v; } }
function ui(full){
  const c = cps(), L = layout();
  if (TEST_MODE && !VISIT_MODE && S.coins < TEST_BALANCE) S.coins = TEST_BALANCE;   // topped up after every purchase
  setText($('coinsNum'), TEST_MODE && !VISIT_MODE ? '∞' : fmt(S.coins));
  setText($('cpsNum'), fmtRate(c));
  setText($('stackNum'), fmt(S.stack));
  setText($('bestNum'), fmt(S.bestStack));
  setText($('toppledNum'), S.toppled);
  setText($('bonusNum'), '×' + stackBonus().toFixed(2));
  setText($('clickNum'), fmt(clickPower()));
  setText($('denom'), L.total > L.n ? 'Tall stack shown at reduced scale' : '');
  const lim = leanLimit();
  setText($('leanNum'), shownLean.toFixed(1) + '°');
  setTransform($('leanBar'), `scaleX(${Math.min(1, lean/lim)})`);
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
      const can = !maxed && !short && !needsHelper(u) && S.coins >= p, hide = !own(u.inline) && !n;
      if (t.el.hidden !== hide) t.el.hidden = hide;
      t.el.classList.toggle('waiting', short);
      t.el.classList.toggle('can', can); t.el.classList.toggle('maxed', maxed);
      t.el.classList.toggle('locked-icon', needsHelper(u));
      // a black arrow until its first level is bought; its price stays hidden till then
      const secret = !n && !VISIT_MODE;
      if (t.mystery !== secret){ t.mystery = secret; t.el.classList.toggle('mystery', secret); }
      setText(t.level, n ? 'Lv ' + n : '');
      t.el.setAttribute('aria-label', secret ? `Locked helper upgrade, price ${fmt(p)} coins${can ? ', you can afford it' : ''}` : `${u.name}, level ${n} of ${u.max}. ${u.effect}. ${maxed ? 'Fully upgraded' : `Price ${fmt(p)} coins`}`);
      continue;
    }
    const n = own(u.id), p = price(u), maxed = n >= u.max;
    // Nothing is revealed until it is bought: before that an item is a black silhouette named ??? (its price shows).
    // It glows once you can afford it, and buying it blind reveals it. The Helper is the one exception: it starts the game.
    const visible = !VISIT_MODE || n > 0;   // every tool is on show from the start; a visit shows only what they own
    const show = visible, mystery = visible && !n && u.id !== 'apprentice';
    const can = !maxed && !needsHelper(u) && S.coins >= p;
    t.el.classList.toggle('can', can); t.el.classList.toggle('maxed', maxed);
    if (t.el.hidden === (show || mystery)) t.el.hidden = !(show || mystery);
    if (t.mystery !== mystery){ t.mystery = mystery; t.el.classList.toggle('mystery', mystery); }
    t.el.classList.toggle('locked-icon', mystery || needsHelper(u));
    t.el.style.setProperty('--level', n / u.max);
    setText(t.el.querySelector('.tile-name'), mystery ? '???' : u.id === 'sticks' && n ? 'Upgrade supports' : u.name);
    if (t.blocked !== !can){ t.blocked = !can; t.el.setAttribute('aria-disabled', String(!can)); }
    setHTML(t.owned, u.id === 'sticks' && n ? 'Lv ' + n : t.row ? String(n) : `${n}<small>/${u.max}</small>`);
    if (u.id === 'sticks') t.el.title = mystery ? '' : n ? 'Upgrade the existing supports' : 'Buy a pair of support sticks';
    setText(t.price, maxed ? 'Max' : p ? fmt(p) : 'Free');
    setTransform(t.bar, `scaleX(${mystery ? 0 : maxed ? 1 : (p ? Math.min(1, S.coins/p) : 1)})`);
  }
  const g = ingotsFor();
  setHTML($('prestigeText'), g ? `Melt down for <b>${g} ${g === 1 ? 'ingot' : 'ingots'}</b>, +${g*INGOT_BONUS*100}% to all output for good` : `Earn ${fmt(MELT_FROM)} coins this run to melt down for ingots. You have <b>${S.ingots}</b>`);
  $('meltBtn').disabled = VISIT_MODE || !g;
  if (full){
    for (const u of UPGRADES){
      const n = own(u.id), p = price(u);
      if (u.placeholder){ tiles[u.id].el.setAttribute('aria-label', 'Locked slot, coming soon'); continue; }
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
$('testModeBtn').hidden = !(TEST_MODE || /[?&]test(&|=|$)/.test(location.search));
$('testModeBtn').setAttribute('aria-pressed', String(TEST_MODE));
$('testModeBtn').textContent = TEST_MODE ? 'Test mode on' : 'Test mode off';
$('testModeBtn').addEventListener('click', () => {
  if (S.earnedAll > 0 && !confirm(`Turn test mode ${TEST_MODE ? 'off' : 'on'}? Test mode uses a separate, unsaved run.`)) return;
  try { localStorage.setItem('cs.testMode', TEST_MODE ? '0' : '1'); } catch (e) {}
  location.reload();
});
