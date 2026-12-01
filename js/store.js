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
  fairy: 'assets/icons/fairy.png',
  steampress: 'assets/icons/steam-press.png',
  cart: 'assets/icons/rail-cart.png',
  airship: 'assets/icons/mint-airship.png',
  dragon: 'assets/icons/mint-dragon.png',
  spaceship: 'assets/icons/orbital-freighter.png',
  foundry: 'assets/icons/ringworld-foundry.png'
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
    for (const u of UPGRADES.filter(x => x.cat === key && !x.inline)){
      const b = document.createElement('button');
      const row = true;
      b.type = 'button'; b.className = 'tile'; b.dataset.id = u.id;
      const iconSrc = ICON_IMAGES[u.id];
      if (!u.placeholder) b.classList.add('has-icon');
      b.innerHTML = (iconSrc ? `<img class="icon" alt="" src="${iconSrc}" draggable="false">` : u.placeholder ? '' : svg(u.icon, 'i icon')) + `<span class="tile-name">${u.name}</span>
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
  if (u.cps){   // base, with its upgrades and every multiplier, and what all you own add up to
    const n = own(u.id), per = toolPer(u), ups = Math.round(Math.log2(toolMult(u.id) / (u.id === 'apprentice' ? Math.pow(HELPER_UP_STEP, own('helperup')) : 1)));
    return `Base ${fmtRate(u.cps)}/s each, now ${fmtRate(per)}/s each` + (ups ? ` (${ups} upgrade${ups === 1 ? '' : 's'})` : '') +
      (n ? `. ${n} owned: ${fmtRate(per * n)}/s` + (cps() ? ` (${(100 * per * n / cps()).toFixed(per * n / cps() < .1 ? 1 : 0)}% of ${fmtRate(cps())}/s)` : '') : '') + (u.effect ? '. ' + u.effect : '');
  }
  if (u.reqs){   // a tool's doubling arrow: exact change in what each one and all of them make
    const tool = U[u.inline], n = own(tool.id), per = toolPer(tool), lvl = own(u.id);
    if (lvl >= u.max) return `${tool.name} output ×${toolMult(tool.id)}, fully upgraded`;
    return `${tool.name} output ×${toolMult(tool.id)} → ×${toolMult(tool.id) * 2}. Each: ${fmtRate(per)} → ${fmtRate(per * 2)}/s` +
      (n ? `. Your ${n}: ${fmtRate(per * n)} → ${fmtRate(per * n * 2)}/s` : '') + `. Needs ${u.reqs[lvl]} owned`;
  }
  const now = {gloves: glovesMult(), musicbox: musicMult(), fairy: fairyMult(), helperup: Math.pow(HELPER_UP_STEP, own('helperup'))}[u.id];
  if (now !== undefined && own(u.id)) return `${u.effect} (now ×${now < 10 ? now.toFixed(2) : fmt(now)})`;
  return u.effect;
}
function upgradeTip(u){
  if (u.placeholder) return {name: '???', color: CATS[u.cat].color, meta: 'Coming soon', lines: [u.desc]};
  if (isMystery(u)) return {name: '???', color: CATS[u.cat].color, meta: 'Locked',
    lines: [u.inline === 'apprentice' ? 'Something for your helpers' : u.inline ? `An upgrade for this tool. Needs ${u.reqs[0]} owned` : 'Something new for your stack',
      `Price ${fmt(price(u))}`,
      needsHelper(u) ? 'Hire a helper first: helpers do the buying' : S.coins >= price(u) ? 'You can afford it. Buy it to find out what it is' : 'Keep stacking. It glows when you can afford it']};
  const n = own(u.id), p = price(u), maxed = n >= u.max, cat = CATS[u.cat], need = Math.max(0, p - S.coins);
  return {
    name: u.name, color: cat.color,
    name: u.levelNames && n < u.max ? u.levelNames[n] : u.name,
    meta: u.inline ? `${U[u.inline].name} upgrade · level ${n} of ${u.max}` : `${cat.name} · owned ${n} of ${u.max}`,
    lines: [u.desc, effectText(u),
      maxed ? 'Fully bought' : (u.max === 1 ? `Price ${fmt(p)}` : `Price ${fmt(p)} · next ${fmt(priceAt(u, n + 1))}`),
      needsHelper(u) ? 'Hire a helper first: helpers do the buying' : (!maxed && need ? `${fmt(need)} more needed` : '')]
  };
}
// The description now appears as a hover card on the tile (and on keyboard focus).
function showDetail(u){
  detailId = u ? u.id : null;
  if (!u){ if (typeof tipFor === 'string' && tipFor[0] === 'u') hideTipKey(tipFor); return; }
  if (tiles[u.id]) placeTip(tiles[u.id].el, upgradeTip(u), 'u' + u.id);
}
// What the store shows. Tools appear as you get close to affording them (Cookie Clicker style), the first two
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
function buy(u){
  if (VISIT_MODE) return;
  if (TEST_MODE) S.coins = Math.max(S.coins, TEST_BALANCE);   // test mode: the balance never runs out
  const p = price(u), n = own(u.id);
  if (n >= u.max) return;
  const short = u.reqs && own(u.inline) < u.reqs[n];   // a tool upgrade waits until you own enough of the tool
  if (needsHelper(u) || short || S.coins < p) { clink(320, .06, 2.1, .08); showDetail(u); return; }   // locked items can be bought blind
  const cpsBefore = cps(), clickBefore = clickPower();
  S.coins -= p; S.owned[u.id] = n + 1;
  const ratio = {auto:2.76, mult:2.4, chance:3.2}[u.cat];
  clink(520 + u.index*70, .16, ratio, .22);
  setTimeout(() => clink((520 + u.index*70)*1.5, .1, ratio, .18), 70);
  const t = tiles[u.id].el; t.classList.remove('bought'); void t.offsetWidth; t.classList.add('bought');
  // say what the purchase changed: production per second and the payout per click
  const cpsAfter = cps(), clickAfter = clickPower();
  const changes = [cpsAfter !== cpsBefore ? `production ${fmtRate(cpsBefore)} to ${fmtRate(cpsAfter)} per second` : '', clickAfter !== clickBefore ? `click ${fmt(clickBefore)} to ${fmt(clickAfter)}` : ''].filter(Boolean).join(', ');
  announce((u.id === 'sticks' && n ? 'Support sticks upgraded to level ' + (n + 1) : `Bought ${u.name}. You own ${n+1}`) + (changes ? '. Now ' + changes : ''));
  flashUpgrade(u, changes);
  ui(true); showDetail(u);
}
