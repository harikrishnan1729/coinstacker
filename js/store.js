'use strict';
/* Upgrade store and buying */

/* ---------- store ---------- */
const tiles = {};
// Upgrade icons supplied as pictures; an upgrade listed here shows its icon beside the name.
const ICON_IMAGES = {
  apprentice: 'assets/icons/apprentice.png',
  sticks: 'assets/icons/support-sticks.png',
  gloves: 'assets/icons/gloves.png',
  musicbox: 'assets/icons/music-box.png',
  fairy: 'assets/icons/fairy.png'
};
// Tools earn coins by themselves; enhancements make every strike and the whole stack worth more.
const SECTIONS = [
  {id:'tools', cats:['auto'], host:'toolsScroll'},
  {id:'enhancements', cats:['mult','chance'], host:'enhScroll'}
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
    for (const u of UPGRADES.filter(x => x.cat === key && !x.inline)){
      const b = document.createElement('button');
      const row = true;
      b.type = 'button'; b.className = 'tile'; b.dataset.id = u.id;
      const iconSrc = ICON_IMAGES[u.id];
      if (!u.placeholder) b.classList.add('has-icon');
      b.innerHTML = (typeof HAULERS !== 'undefined' && HAULERS[u.id] ? haulerIcon(u.id, 'icon') : iconSrc ? `<img class="icon" alt="" src="${iconSrc}" draggable="false">` : u.placeholder ? '' : svg(u.icon, 'i icon')) + `<span class="tile-name">${u.name}</span>
        <span class="tile-side"><span class="tile-price"><span class="c" aria-hidden="true"></span><span class="p"></span></span>
        <span class="owned"></span></span>
        <span class="bar" aria-hidden="true"><i style="background:${cat.color}"></i></span>`;
      b.addEventListener('click', () => buy(u));
      b.addEventListener('mouseenter', () => showDetail(u));
      b.addEventListener('focus', () => showDetail(u));
      b.addEventListener('mouseleave', () => showDetail(null));
      b.addEventListener('blur', () => showDetail(null));
      tiles[u.id] = {el:b, row, owned:b.querySelector('.owned'), price:b.querySelector('.p'), bar:b.querySelector('.bar i')};
      // an upgrade that lives on this tile: a small button on its right side
      const inner = UPGRADES.find(x => x.inline === u.id);
      if (inner){
        const wrap = document.createElement('div'); wrap.className = 'tile-wrap';
        const up = document.createElement('button');
        up.type = 'button'; up.className = 'tile-up'; up.dataset.id = inner.id;
        up.innerHTML = '<img alt="" src="assets/icons/helper-up.png" draggable="false"><span class="lv"></span>';
        up.addEventListener('click', () => buy(inner));
        up.addEventListener('mouseenter', () => showDetail(inner));
        up.addEventListener('focus', () => showDetail(inner));
        up.addEventListener('mouseleave', () => showDetail(null));
        up.addEventListener('blur', () => showDetail(null));
        b.classList.add('has-up');
        wrap.append(b, up);
        grid.appendChild(wrap);
        tiles[inner.id] = {el:up, inline:true, level:up.querySelector('.lv')};
      } else grid.appendChild(b);
    }
    grid.addEventListener('keydown', e => {
      const list = [...grid.querySelectorAll('.tile, .tile-up')], i = list.indexOf(document.activeElement);
      const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const step = {ArrowRight:1, ArrowLeft:-1, ArrowDown:cols, ArrowUp:-cols}[e.key];
      if (i < 0 || !step) return;
      const j = i + step; if (j >= 0 && j < list.length) { e.preventDefault(); list[j].focus(); }
    });
    host.appendChild(g);
  }
  }
}
let detailId = null;
function effectText(u){
  if (u.cps) return `+${fmtRate(u.cps*toolMult(u.id)*globalMult()*fairyMult())} per second each` + (u.effect ? '. ' + u.effect : '');
  const now = {gloves: glovesMult(), musicbox: musicMult(), fairy: fairyMult(), helperup: Math.pow(HELPER_UP_STEP, own('helperup'))}[u.id];
  if (now !== undefined && own(u.id)) return `${u.effect} (now ×${now < 10 ? now.toFixed(2) : fmt(now)})`;
  return u.effect;
}
function upgradeTip(u){
  if (u.placeholder) return {name: '???', color: CATS[u.cat].color, meta: 'Coming soon', lines: [u.desc]};
  if (isMystery(u)) return {name: '???', color: CATS[u.cat].color, meta: 'Locked',
    lines: [u.boosts ? `Own ${u.req} ${TOOL_PLURALS[u.boosts].toLowerCase()} to reveal it` : 'Keep stacking to reveal it', `Price ${fmt(price(u))}`]};
  const n = own(u.id), p = price(u), maxed = n >= u.max, cat = CATS[u.cat], need = Math.max(0, p - S.coins);
  return {
    name: u.name, color: cat.color,
    meta: u.inline ? `Helper upgrade · level ${n} of ${u.max}` : `${cat.name} · owned ${n} of ${u.max}`,
    lines: [u.desc, effectText(u),
      maxed ? 'Fully bought' : (FREE_TEST ? 'Free while testing' : u.max === 1 ? `Price ${fmt(p)}` : `Price ${fmt(p)} · next ${fmt(priceAt(u, n + 1))}`),
      needsHelper(u) ? 'Hire a helper first: helpers do the buying' : (!maxed && need ? `${fmt(need)} more needed` : '')]
  };
}
// The description now appears as a hover card on the tile (and on keyboard focus).
function showDetail(u){
  detailId = u ? u.id : null;
  if (!u){ if (typeof tipFor === 'string' && tipFor[0] === 'u') hideTipKey(tipFor); return; }
  placeTip(tiles[u.id].el, upgradeTip(u), 'u' + u.id);
}
// What the store shows. Tools appear as you get close to affording them (Cookie Clicker style), the first two
// from the start; a tool's upgrades appear once you own enough of that tool, and leave the store once bought.
function shownInStore(u){
  const n = own(u.id);
  if (u.boosts) return !n && own(u.boosts) >= u.req;
  if (n) return true;
  if (u.cps) return u.id === 'apprentice' || S.earnedRun >= u.base * .35 || TOOLS.findIndex(t => t[0] === u.id) <= toolsReached() + 1;
  if (u.reveal) return S.earnedRun >= u.base * .35;
  return true;
}
// Locked but coming soon: shown as "???" with a dark silhouette and its price, like Cookie Clicker.
// The two tools after the ones on show, and for each tool you own, its next "twice as fast" upgrade.
function mysteryInStore(u){
  if (own(u.id) || shownInStore(u)) return false;
  if (u.cps) return TOOLS.findIndex(t => t[0] === u.id) <= toolsReached() + 3;
  if (u.reveal) return true;
  if (u.boosts){
    const next = UPGRADES.filter(x => x.boosts === u.boosts && own(x.boosts) < x.req).sort((a, b) => a.req - b.req)[0];
    return own(u.boosts) > 0 && next === u;
  }
  return false;
}
const isMystery = u => tiles[u.id] && tiles[u.id].mystery;
// the furthest tool tier owned so far this run
const toolsReached = () => TOOLS.reduce((m, t, i) => own(t[0]) ? i : m, -1);
function buy(u){
  if (VISIT_MODE) return;
  const p = price(u), n = own(u.id);
  if (n >= u.max) return;
  if (isMystery(u) || needsHelper(u) || S.coins < p) { clink(320, .06, 2.1, .08); showDetail(u); return; }
  S.coins -= p; S.owned[u.id] = n + 1;
  const ratio = {auto:2.76, mult:2.4, chance:3.2}[u.cat];
  clink(520 + u.index*70, .16, ratio, .22);
  setTimeout(() => clink((520 + u.index*70)*1.5, .1, ratio, .18), 70);
  const t = tiles[u.id].el; t.classList.remove('bought'); void t.offsetWidth; t.classList.add('bought');
  announce(u.id === 'sticks' && n ? 'Support sticks upgraded to level ' + (n + 1) : `Bought ${u.name}. You own ${n+1}`);
  flashUpgrade(u);
  ui(true); showDetail(u);
}
