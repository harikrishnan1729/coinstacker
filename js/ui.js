'use strict';
/* Interface refresh and test buttons */

/* ---------- ui ---------- */
// Write to the DOM only when a value changes, so steady numbers cost nothing.
function setText(el, v){ v = String(v); if (el.__v !== v){ el.__v = v; el.textContent = v; } }
function setHTML(el, v){ if (el.__h !== v){ el.__h = v; el.innerHTML = v; } }
function setTransform(el, v){ if (el.__tf !== v){ el.__tf = v; el.style.transform = v; } }
function ui(full){
  const c = cps(), L = layout();
  setText($('coinsNum'), fmt(S.coins));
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
    const n = own(u.id), p = price(u), maxed = n >= u.max;
    const show = shownInStore(u), mystery = !show && mysteryInStore(u);
    const can = !maxed && !mystery && !needsHelper(u) && S.coins >= p;
    t.el.classList.toggle('can', can); t.el.classList.toggle('maxed', maxed);
    if (t.el.hidden === (show || mystery)) t.el.hidden = !(show || mystery);
    if (t.mystery !== mystery){ t.mystery = mystery; t.el.classList.toggle('mystery', mystery); }
    if (u.id !== 'sticks') setText(t.el.querySelector('.tile-name'), mystery ? '???' : u.name);
    if (t.blocked !== !can){ t.blocked = !can; t.el.setAttribute('aria-disabled', String(!can)); }
    setHTML(t.owned, t.row ? String(n) : `${n}<small>/${u.max}</small>`);
    if (u.id === 'sticks') {
      setText(t.el.querySelector('.tile-name'), 'Support sticks');
      t.el.title = n ? `Buy another pair (you have ${n})` : 'Buy a pair of support sticks';
    }
    setText(t.price, maxed ? 'Max' : p ? fmt(p) : 'Free');
    setTransform(t.bar, `scaleX(${maxed ? 1 : (p ? Math.min(1, S.coins/p) : 1)})`);
  }
  const g = ingotsFor();
  setHTML($('prestigeText'), g ? `Melt down for <b>${g} ${g === 1 ? 'ingot' : 'ingots'}</b>, +${g*INGOT_BONUS*100}% to all output for good` : `Earn ${fmt(MELT_FROM)} coins this run to melt down for ingots. You have <b>${S.ingots}</b>`);
  $('meltBtn').disabled = !g;
  if (full){
    for (const u of UPGRADES){
      const n = own(u.id), p = price(u);
      if (u.placeholder){ tiles[u.id].el.setAttribute('aria-label', 'Locked slot, coming soon'); continue; }
      if (tiles[u.id].mystery){ tiles[u.id].el.setAttribute('aria-label', `Locked item, price ${fmt(p)} coins`); continue; }
      tiles[u.id].el.setAttribute('aria-label', `${u.name}, ${CATS[u.cat].name}. ${u.desc}. ${effectText(u)}. Owned ${n} of ${u.max}. ${n >= u.max ? 'Fully bought' : needsHelper(u) ? `Price ${fmt(p)} coins, hire a helper first` : `Price ${fmt(p)} coins, ${S.coins >= p ? 'affordable' : `${fmt(p - S.coins)} more needed`}`}`);
    }
    const autos = UPGRADES.filter(u => u.cps && own(u.id));
    $('crew').innerHTML = autos.length ? autos.map(u => `<li>${svg(u.icon)}<span>${u.name}</span><span class="num">${fmtRate(u.cps*own(u.id)*toolMult(u.id)*globalMult())}/s</span><span class="num n">${own(u.id)}</span></li>`).join('')
      : '<li class="empty">No auto-stackers yet. Buy one in the store</li>';
    cv.setAttribute('aria-label', S.stack >= 1 ? `Stack of ${fmt(S.stack)} coins, about ${fmtMeters(metresOf(S.stack), 2)} metres tall, leaning ${shownLean.toFixed(1)} degrees of ${lim} allowed` : 'Empty stack');
    renderStats();
    if (typeof syncHangingHelpers === 'function') syncHangingHelpers();
    if (detailId) showDetail(U[detailId]);
    syncAch();
  }
}
let achSig = '';
function syncAch(){
  const sig = ACH.map(a => (S.claimed[a.id] ? 'c' : '') + Math.floor(Math.min(a.target, a.val(S))/a.target*50)).join(',');
  if (sig !== achSig) { achSig = sig; renderAch(); }
}

const TEST_ROOF_COINS = Math.round(coinsAtM(3.8)), TEST_TREE_COINS = 1100;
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
