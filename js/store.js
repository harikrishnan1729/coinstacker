'use strict';
/* Upgrade store and buying */

/* ---------- store ---------- */
const tiles = {};
const repeatTools = new Set(['gloves', 'sticks', 'fairy']);
// Upgrade icons supplied as pictures; an upgrade listed here shows its icon beside the name.
const ICON_IMAGES = {
  apprentice: 'assets/icons/apprentice.webp',
  sticks: 'assets/icons/support-sticks.webp',
  gloves: 'assets/icons/gloves.webp',
  musicbox: 'assets/icons/music-box.webp',
  fairy: 'assets/icons/fairy.webp',
  steampress: 'assets/icons/steam-press.webp',
  cart: 'assets/icons/rail-cart.webp',
  airship: 'assets/icons/mint-airship.webp',
  dragon: 'assets/icons/mint-dragon.webp',
  spaceship: 'assets/icons/orbital-freighter.webp',
  foundry: 'assets/icons/ringworld-foundry.webp',
  crane: 'assets/icons/crane.webp',
  timespell: 'assets/icons/time-spell.webp',
  rainspell: 'assets/icons/rain-spell.webp',
  crewspell: 'assets/icons/crew-spell.webp',
  gambler: 'assets/icons/gamblers-spell.webp',
  featherfall: 'assets/icons/featherfall.webp',
  spacesuit: 'assets/icons/spacesuit.webp',
  mighty: 'assets/icons/production-spell.webp',
  phoenix: 'assets/icons/phoenix-coin.webp',
  wager: 'assets/icons/devils-wager.webp',
  gravity: 'assets/icons/gravity-flip.webp',
  blackhole: 'assets/icons/black-hole.webp',
  storm: 'assets/icons/coin-storm.webp'
};
// Tools earn coins by themselves; enhancements make every strike and the whole stack worth more.
const SECTIONS = [
  {id:'tools', cats:['auto'], host:'toolsScroll'},
  {id:'enhancements', cats:['mult','chance'], host:'enhScroll'}   // empty for now: nothing is sold here yet
];
function buildStore(){
  for (const sec of SECTIONS){
  const host = $(sec.host); host.innerHTML = '';
  for (const key of sec.cats){
    if (!UPGRADES.some(u => u.cat === key)) continue;
    const cat = CATS[key];
    const g = document.createElement('div'); g.className = 'group';
    const id = 'grid-' + key;
    g.dataset.group = key;
    g.innerHTML = `<div class="grid" id="${id}"></div>`;
    const grid = g.querySelector('.grid');
    // Tools run from cheapest to dearest by starting price. The Helper stays on top: nothing can be bought without one.
    const listed = UPGRADES.filter(x => x.cat === key && !x.inline);
    if (key === 'auto') listed.sort((a, b) => (b.id === 'apprentice') - (a.id === 'apprentice') || a.base - b.base);
    for (const u of listed){
      const b = document.createElement('button');
      const row = true;
      b.type = 'button'; b.className = 'tile'; b.dataset.id = u.id;
      const iconSrc = ICON_IMAGES[u.id];
      b.classList.add('has-icon');
      b.innerHTML = (iconSrc ? `<img class="icon" alt="" src="${iconSrc}" draggable="false">` : svg(u.icon, 'i icon')) + `<span class="tile-name">${u.name}</span>
        <span class="tile-side"><span class="tile-price"><span class="c" aria-hidden="true"></span><span class="p"></span></span>
        <span class="owned"></span></span>
        <span class="bar" aria-hidden="true"><i style="background:${cat.color}"></i></span>`;
      b.addEventListener('click', () => {
        if (u.cd && own(u.id)) { castEnchant(u); showDetail(u); }
        else if (repeatTools.has(u.id) && own(u.id)) showRepeatUpgrade(u);
        else buy(u);
      });
      b.addEventListener('mouseenter', () => showDetail(u));
      b.addEventListener('focus', () => showDetail(u));
      b.addEventListener('mouseleave', () => showDetail(null));
      b.addEventListener('blur', () => showDetail(null));
      tiles[u.id] = {el:b, row, owned:b.querySelector('.owned'), price:b.querySelector('.p'), bar:b.querySelector('.bar i')};
      // an upgrade that lives on this tile: a small button on its right side
      const inner = UPGRADES.find(x => x.inline === u.id);
      const repeat = repeatTools.has(u.id);
      if (inner || repeat){
        const wrap = document.createElement('div'); wrap.className = 'tile-wrap';
        const up = document.createElement('button');
        up.type = 'button'; up.className = 'tile-up'; up.dataset.id = inner ? inner.id : u.id;
        up.innerHTML = '<img alt="" src="assets/icons/helper-up.webp" draggable="false"><span class="lv"></span>';
        up.addEventListener('click', () => buy(inner || u, repeat));
        up.addEventListener('mouseenter', () => repeat ? showRepeatUpgrade(u) : showDetail(inner));
        up.addEventListener('focus', () => repeat ? showRepeatUpgrade(u) : showDetail(inner));
        up.addEventListener('mouseleave', () => showDetail(null));
        up.addEventListener('blur', () => showDetail(null));
        b.classList.add('has-up');
        wrap.append(b, up);
        grid.appendChild(wrap);
        const control = {el:up, level:up.querySelector('.lv')};
        tiles[u.id].wrap = wrap;
        if (inner) tiles[inner.id] = {...control, inline:true};
        else tiles[u.id].upgrade = control;
      } else grid.appendChild(b);
    }
    grid.addEventListener('keydown', e => {
      const current = document.activeElement;
      const rows = [...grid.children].filter(row => !row.hidden);
      const i = rows.findIndex(row => row.contains(current));
      if (i < 0) return;
      const row = rows[i];
      let target;
      if (e.key === 'ArrowRight') target = row.querySelector('.tile-up');
      if (e.key === 'ArrowLeft') target = row.querySelector('.tile');
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown'){
        const next = rows[i + (e.key === 'ArrowDown' ? 1 : -1)];
        if (next) target = next.querySelector(current.classList.contains('tile-up') ? '.tile-up' : '.tile') || next.querySelector('.tile') || next;
      }
      if (target && !target.disabled) { e.preventDefault(); target.focus(); }
    });
    host.appendChild(g);
  }
  }
}
let detailId = null;
function effectText(u){
  if (u.id === 'sticks'){
    const n = own('sticks'), current = n ? supportDesign(n) : null;
    return (current ? `Level ${n}: ${current.name}. ${current.detail} ` : '') + u.effect +
      (n < u.max ? `. Next: ${supportDesign(n+1).name} — ${supportDesign(n+1).detail}` : '. Fully reinforced');
  }
  if (u.cps){   // base, with its upgrades and every multiplier, and what all you own add up to
    const n = own(u.id), per = toolPer(u), ups = own(u.id + '_up');
    return `Base ${fmtRate(u.cps)}/s each, now ${fmtRate(per)}/s each` + (ups ? ` (${ups} upgrade${ups === 1 ? '' : 's'})` : '') +
      (n ? `. ${n} owned: ${fmtRate(per * n)}/s` + (cps() ? ` (${(100 * per * n / cps()).toFixed(per * n / cps() < .1 ? 1 : 0)}% of ${fmtRate(cps())}/s)` : '') : '') + (u.effect ? '. ' + u.effect : '');
  }
  if (u.reqs){   // a tool's doubling arrow: exact change in what each one and all of them make
    const tool = U[u.inline], n = own(tool.id), per = toolPer(tool), lvl = own(u.id);
    const times = m => +m.toFixed(2);
    if (lvl >= u.max) return `${tool.name} output ×${times(toolMult(tool.id))}, fully upgraded`;
    const gain = upgradeMult(tool.id, lvl + 1) / upgradeMult(tool.id, lvl);
    return `${tool.name} output ×${times(toolMult(tool.id))} → ×${times(toolMult(tool.id) * gain)}. Each: ${fmtRate(per)} → ${fmtRate(per * gain)}/s` +
      (n ? `. Your ${n}: ${fmtRate(per * n)} → ${fmtRate(per * n * gain)}/s` : '') + `. Needs ${u.reqs[lvl]} owned`;
  }
  const now = {gloves: glovesMult(), musicbox: musicMult(), fairy: fairyMult(), helperup: Math.pow(HELPER_UP_STEP, own('helperup'))}[u.id];
  if (now !== undefined && own(u.id)) return `${u.effect} (now ×${now < 10 ? now.toFixed(2) : fmt(now)})`;
  return u.effect;
}
function upgradeTip(u){
  if (u.placeholder) return {name: '???', color: CATS[u.cat].color, meta: 'Locked enchantment', lines: [u.desc]};
  if (u.inline && !own(u.inline)) return {name: '???', color: CATS[u.cat].color, meta: 'Locked upgrade', lines: ['Buy this tool first']};
  if (isMystery(u) && u.cat === 'auto' && !u.inline) return {compact: true, name: '???', color: CATS[u.cat].color, meta: 'Locked',
    lines: [`Price ${fmt(price(u))}`, ...requirementLines(u)]};
  if (isMystery(u)) return {compact: true, name: '???', color: CATS[u.cat].color, meta: 'Locked',
    lines: [u.inline === 'apprentice' ? 'Something for your helpers' : u.inline ? 'An upgrade for this tool' : 'Something new for your stack',
      `Price ${fmt(price(u))}`,
      !needsHelper(u) && S.coins >= price(u) ? 'You can afford it. Buy it to find out what it is' : '',
      ...requirementLines(u)]};
  const n = own(u.id), p = price(u), maxed = n >= u.max, cat = CATS[u.cat], need = Math.max(0, p - S.coins);
  return {
    compact: true,
    name: u.levelNames && n < u.max ? u.levelNames[n] : u.name,
    color: cat.color,
    meta: u.inline ? `${U[u.inline].name} upgrade · level ${n} of ${u.max}` : `${cat.name} · owned ${n} of ${u.max}`,
    lines: [shortText(u.desc), shortEffect(u),
      maxed ? 'Fully bought' : (u.max === 1 ? `Price ${fmt(p)}` : `${rebuilding(u) ? 'Rebuild price (95% off)' : 'Price'} ${fmt(p)} · next ${fmt(costAt(u, n + 1))}`),
      !maxed && !needsHelper(u) && !needsTool(u) && !spaceOnly(u) && need ? `${fmt(need)} more needed` : '',
      ...requirementLines(u)]
  };
}
// the first sentence only, kept short
function shortText(t){
  const first = String(t || '').split(/(?<=[.!?])\s/)[0];
  return first.length > 70 ? first.slice(0, 67).replace(/\s+\S*$/, '') + '…' : first;
}
// the number that matters, without the long explanation
function shortEffect(u){
  if (u.id === 'sticks'){
    const n = own('sticks');
    return (n ? `Level ${n}: ${supportDesign(n).name}. ` : '') + u.effect + (n < u.max ? `. Next: ${supportDesign(n + 1).name}` : '');
  }
  if (u.cps){
    const n = own(u.id), per = toolPer(u);
    return `Each ${fmtRate(per)}/s` + (n ? ` · ${n} owned: ${fmtRate(per * n)}/s` : '');
  }
  return effectText(u).replace(/\. Your \d+:.*?(?=\. Needs|$)/, '').replace(/\. Needs \d+ owned$/, '');
}
// everything this item asks of you, each marked met or not: {text, ok}
function requirementLines(u){
  const out = [], req = (text, ok) => out.push({text: 'Needs: ' + text, ok});
  if (u.id !== 'apprentice' && !u.placeholder && needsHelper(u)) req('a helper first', false);
  if (u.needs && !own(u.id)) req(`${u.needs[1]} ${U[u.needs[0]].name}${own(u.needs[0]) ? ` (you have ${own(u.needs[0])})` : ''}`, own(u.needs[0]) >= u.needs[1]);
  if (u.pace && own(u.id) && own(u.id) < u.max) req(`${paceNeed(u)} ${U[u.pace[0]].name} (you have ${own(u.pace[0])})`, !overPace(u));
  if (u.reqs && own(u.id) < u.max) req(`${u.reqs[own(u.id)]} ${U[u.inline].name} (you have ${own(u.inline)})`, own(u.inline) >= u.reqs[own(u.id)]);
  if (u.id === 'spacesuit' && !own(u.id)) req('a stack in space (100 km)', !spaceOnly(u));
  return out;
}
// The description now appears as a hover card on the tile (and on keyboard focus).
function showDetail(u){
  detailId = u ? u.id : null;
  if (!u){ if (typeof tipFor === 'string' && tipFor[0] === 'u') hideTipKey(tipFor); return; }
  if (tiles[u.id]) placeTip(tiles[u.id].el, upgradeTip(u), 'u' + u.id);
}
// What the store shows. Tools appear as you get close to affording them (Cookie Clicker style), the first two
function showRepeatUpgrade(u){
  detailId = null;
  const n = own(u.id);
  const tip = upgradeTip(u);
  tip.meta = `Upgrade · level ${Math.max(0, n - 1)} of ${u.max - 1}`;
  if (!n) tip.lines = ['Buy this tool first'];
  placeTip(tiles[u.id].upgrade.el, tip, 'u' + u.id);
}
// from the start; a tool's upgrades appear once you own enough of that tool, and leave the store once bought.
function shownInStore(u){
  const n = own(u.id);
  if (u.boosts) return !n && own(u.boosts) >= u.req;
  if (n) return true;
  if (u.cps) return u.id === 'apprentice' || S.earnedRun >= u.base * .35 || STORE_TOOLS.indexOf(u.id) <= toolsReached() + 1;
  if (u.reveal) return S.earnedRun >= u.base * .35;
  return true;
}
// Locked but coming soon: shown as "???" with a dark silhouette and its price, like Cookie Clicker.
// The two tools after the ones on show, and for each tool you own, its next "twice as fast" upgrade.
function mysteryInStore(u){
  if (own(u.id) || shownInStore(u)) return false;
  if (u.cps) return STORE_TOOLS.indexOf(u.id) <= toolsReached() + 3;
  if (u.reveal) return true;
  if (u.boosts){
    const next = UPGRADES.filter(x => x.boosts === u.boosts && own(x.boosts) < x.req).sort((a, b) => a.req - b.req)[0];
    return own(u.boosts) > 0 && next === u;
  }
  return false;
}
const isMystery = u => tiles[u.id] && tiles[u.id].mystery;
// the furthest tool tier owned so far this run
const toolsReached = () => STORE_TOOLS.reduce((m, id, i) => own(id) ? i : m, -1);
// Spacesuits are sold only while the stack is up in space (the ranking server checks the same)
const spaceOnly = u => u.id === 'spacesuit' && !own(u.id) && metresOf(S.stack) < SKY_SPACE_M;
function buy(u, upgrade = false){
  if (VISIT_MODE || u.placeholder) return;
  if (TEST_MODE) S.coins = Math.max(S.coins, TEST_BALANCE);   // test mode: the balance never runs out
  const p = price(u), n = own(u.id);
  if (n >= u.max) return;
  const short = u.reqs && own(u.inline) < u.reqs[n];   // a tool upgrade waits until you own enough of the tool
  const showPurchaseDetail = () => upgrade ? showRepeatUpgrade(u) : showDetail(u);
  if (needsHelper(u) || short || (u.inline && !own(u.inline)) || (repeatTools.has(u.id) && upgrade !== (n > 0)) || S.coins < p || spaceOnly(u) || needsTool(u) || overPace(u)) {
    clink(320, .06, 2.1, .08); showPurchaseDetail(); return;
  }
  const cpsBefore = cps(), clickBefore = clickPower();
  rankAction(u.id);
  S.coins -= p; S.owned[u.id] = n + 1;
  const ratio = {auto:2.76, mult:2.4, chance:3.2}[u.cat];
  clink(520 + u.index*70, .16, ratio, .22);
  setTimeout(() => clink((520 + u.index*70)*1.5, .1, ratio, .18), 70);
  const t = upgrade ? tiles[u.id].upgrade.el : tiles[u.id].el;
  t.classList.remove('bought'); void t.offsetWidth; t.classList.add('bought');
  // say what the purchase changed: production per second and the payout per click
  const cpsAfter = cps(), clickAfter = clickPower();
  const changes = [cpsAfter !== cpsBefore ? `production ${fmtRate(cpsBefore)} to ${fmtRate(cpsAfter)} per second` : '', clickAfter !== clickBefore ? `click ${fmt(clickBefore)} to ${fmt(clickAfter)}` : ''].filter(Boolean).join(', ');
  announce((u.id === 'sticks' && n ? 'Support sticks upgraded to level ' + (n + 1) : `Bought ${u.name}. You own ${n+1}`) + (changes ? '. Now ' + changes : ''));
  flashUpgrade(u, changes);
  ui(true); showPurchaseDetail();
}
