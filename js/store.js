'use strict';
/* Upgrade store and buying */

/* ---------- store ---------- */
const tiles = {};
// Upgrade icons supplied as pictures; an upgrade listed here shows its icon beside the name.
const ICON_IMAGES = {
  apprentice: 'assets/icons/apprentice.png',
  sticks: 'assets/icons/support-sticks.png'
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
    g.innerHTML = `<div class="sub-head"><span class="mark ${cat.shape}" style="background:${cat.color}" aria-hidden="true"></span><span class="name">${cat.name}</span></div>` +
      `<div class="grid" id="${id}"></div>`;
    const grid = g.querySelector('.grid');
    for (const u of UPGRADES.filter(x => x.cat === key)){
      const b = document.createElement('button');
      const row = true;
      b.type = 'button'; b.className = 'tile'; b.dataset.id = u.id;
      const iconSrc = ICON_IMAGES[u.id];
      if (iconSrc) b.classList.add('has-icon');
      b.innerHTML = (iconSrc ? `<img class="icon" alt="" src="${iconSrc}" draggable="false">` : '') + `<span class="tile-name">${u.name}</span>
        <span class="tile-side"><span class="tile-price"><span class="c" aria-hidden="true"></span><span class="p"></span></span>
        <span class="owned"></span></span>
        <span class="bar" aria-hidden="true"><i style="background:${cat.color}"></i></span>`;
      b.addEventListener('click', () => buy(u));
      b.addEventListener('mouseenter', () => showDetail(u));
      b.addEventListener('focus', () => showDetail(u));
      b.addEventListener('mouseleave', () => showDetail(null));
      b.addEventListener('blur', () => showDetail(null));
      grid.appendChild(b);
      tiles[u.id] = {el:b, row, owned:b.querySelector('.owned'), price:b.querySelector('.p'), bar:b.querySelector('.bar i')};
    }
    grid.addEventListener('keydown', e => {
      const list = [...grid.children], i = list.indexOf(document.activeElement);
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
  if (u.cps) return `+${fmtRate(u.cps*globalMult())} per second each`;
  return u.effect;
}
function upgradeTip(u){
  const n = own(u.id), p = price(u), maxed = n >= u.max, cat = CATS[u.cat], need = Math.max(0, p - S.coins);
  return {
    name: u.name, color: cat.color,
    meta: u.id === 'sticks' ? (n ? `One pair · level ${n} of ${u.max}` : 'One pair of supports') : `${cat.name} · owned ${n} of ${u.max}`,
    lines: [u.desc, effectText(u),
      maxed ? 'Fully upgraded' : `Price ${fmt(p)} · next ${fmt(Math.ceil(u.base * Math.pow(cat.growth, n + 1)))}`,
      !maxed && need ? `${fmt(need)} more needed` : '']
  };
}
// The description now appears as a hover card on the tile (and on keyboard focus).
function showDetail(u){
  detailId = u ? u.id : null;
  if (!u){ if (typeof tipFor === 'string' && tipFor[0] === 'u') hideTipKey(tipFor); return; }
  placeTip(tiles[u.id].el, upgradeTip(u), 'u' + u.id);
}
function buy(u){
  const p = price(u), n = own(u.id);
  if (n >= u.max) return;
  if (S.coins < p) { clink(320, .06, 2.1, .08); showDetail(u); return; }
  S.coins -= p; S.owned[u.id] = n + 1;
  const ratio = {auto:2.76, mult:2.4, chance:3.2}[u.cat];
  clink(520 + u.index*70, .16, ratio, .22);
  setTimeout(() => clink((520 + u.index*70)*1.5, .1, ratio, .18), 70);
  const t = tiles[u.id].el; t.classList.remove('bought'); void t.offsetWidth; t.classList.add('bought');
  announce(`Bought ${u.name}. You own ${n+1}`);
  ui(true); showDetail(u);
}
