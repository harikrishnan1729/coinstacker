'use strict';
/* Collection panel and hover cards */

/* ---------- collection: coins struck so far, rarest first ---------- */
// Ordinary coins turn up equally often, so a higher face value ranks as rarer among them.
const COIN_CENTS = [1, 25, 127, 230, 3];
const COIN_BLURBS = [
  'The one-cent copper coin, with the Lincoln Memorial on its back.',
  'A 25-cent coin, with a bald eagle on the back.',
  'The twelve-sided bimetal pound, introduced in 2017.',
  'A bimetal two-euro coin, with the common map of Europe on its face.',
  'A 5-yen coin with a hole in the middle, thought of as lucky in Japan.',
  'A collector coin marking the 1982 Asian Games in Delhi.',
  'A collector quarter marking the American Revolutionary War.',
  'The golden dollar showing Sacagawea carrying her infant son.'
];
const TIER_COLORS = {Legendary:'#ffd36b', Epic:'#e5895a', Rare:'#8fb9dd', Common:'#c9ab7e'};
const COLLECTION_ORDER = WORLD_COINS.map((coin, i) => i).sort((a, b) =>
  (WORLD_COINS[b].unlock || 0) - (WORLD_COINS[a].unlock || 0) || (COIN_CENTS[b] || 0) - (COIN_CENTS[a] || 0));
const coinTier = coin => coin.unlock >= 900 ? 'Legendary' : coin.unlock >= 500 ? 'Epic' : coin.unlock ? 'Rare' : 'Common';
const collectionRows = new Map();
let tipEl = null, tipFor = -1;
function drawCollectionFace(index){
  const row = collectionRows.get(index);
  // the real photograph, in the coin's own shape (the pound keeps its twelve sides), not the painted face
  const photo = coinPhotos[index], face = photo && photo.complete && photo.naturalWidth ? photo : coinFaces[index];
  if (!row || !face) return;
  const c = row.face.getContext('2d');
  c.clearRect(0, 0, row.face.width, row.face.height);
  c.drawImage(face, 0, 0, row.face.width, row.face.height);
}
let tipAnchor = null;
function tipText(index){
  const coin = WORLD_COINS[index], n = S.collection[index] || 0, tier = coinTier(coin);
  if (!n) return {name: 'Not found yet', meta: coin.unlock ? `${tier} · appears from ${fmt(unlockAt(coin))} coins` : tier, desc: 'Keep striking coins to find it.', tier};
  return {name: coin.name, meta: `${coin.value} · ${tier} · found ×${n}`, desc: COIN_BLURBS[index] || '', tier};
}
// One hover card serves the collection coins and the upgrade tiles: name, a meta line, then short lines of text.
function placeTip(anchor, t, key){
  if (!tipEl){
    tipEl = document.createElement('div');
    tipEl.className = 'coin-tip'; tipEl.id = 'coinTip'; tipEl.setAttribute('role', 'tooltip');
    document.body.appendChild(tipEl);
  }
  if (tipAnchor && tipAnchor !== anchor) tipAnchor.removeAttribute('aria-describedby');
  tipFor = key; tipAnchor = anchor;
  tipEl.style.setProperty('--tier-c', t.color || '#e2bf87');
  tipEl.textContent = '';
  const name = document.createElement('b'); name.textContent = t.name; tipEl.append(name);
  if (t.meta){ const meta = document.createElement('span'); meta.className = 'tip-meta'; meta.textContent = t.meta; tipEl.append(meta); }
  for (const line of t.lines || []){ if (!line) continue; const para = document.createElement('p'); para.textContent = line; tipEl.append(para); }
  anchor.setAttribute('aria-describedby', 'coinTip');
  const r = anchor.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const above = r.top - h - 12;
  tipEl.style.left = left + 'px';
  tipEl.style.top = (above >= 8 ? above : r.bottom + 12) + 'px';
  tipEl.classList.add('on');
}
function hideTipKey(key){
  if (!tipEl || (key !== undefined && key !== tipFor)) return;
  tipEl.classList.remove('on'); tipFor = -1;
  if (tipAnchor){ tipAnchor.removeAttribute('aria-describedby'); tipAnchor = null; }
}
function showTip(index){
  const row = collectionRows.get(index);
  if (!row) return;
  const t = tipText(index);
  placeTip(row.btn, {name: t.name, meta: t.meta, lines: [t.desc], color: TIER_COLORS[t.tier]}, 'c' + index);
}
function hideTip(index){ hideTipKey(index === undefined ? undefined : 'c' + index); }
function buildCollection(){
  const list = $('collectionList');
  list.innerHTML = '';
  for (const index of COLLECTION_ORDER){
    const coin = WORLD_COINS[index], tier = coinTier(coin);
    const li = document.createElement('li');
    li.className = 'cc'; li.dataset.tier = tier;
    li.innerHTML = '<button class="cc-btn" type="button"><canvas class="cc-face" width="192" height="192" aria-hidden="true"></canvas><span class="cc-count"></span></button>';
    list.appendChild(li);
    const btn = li.querySelector('button');
    collectionRows.set(index, {li, btn, face: li.querySelector('canvas'), count: li.querySelector('.cc-count')});
    btn.addEventListener('pointerenter', () => showTip(index));
    btn.addEventListener('pointerleave', () => hideTip(index));
    btn.addEventListener('focus', () => showTip(index));
    btn.addEventListener('blur', () => hideTip(index));
    drawCollectionFace(index);
  }
  // empty hollows for coins still to be added
  for (let i = 0; i < COIN_SLOTS; i++){
    const li = document.createElement('li');
    li.className = 'cc slot';
    li.innerHTML = '<button class="cc-btn" type="button" aria-label="Empty slot, a coin still to be added"><span class="cc-hollow" aria-hidden="true"></span></button>';
    const btn = li.querySelector('button'), key = 'slot' + i;
    const tip = () => placeTip(btn, {name: '???', meta: 'Coming soon', lines: ['A coin still to be added'], color: '#9aa8c0'}, key);
    btn.addEventListener('pointerenter', tip); btn.addEventListener('focus', tip);
    btn.addEventListener('pointerleave', () => hideTipKey(key)); btn.addEventListener('blur', () => hideTipKey(key));
    list.appendChild(li);
  }
  list.addEventListener('scroll', () => hideTip());
  $('collectionTotal').textContent = WORLD_COINS.length;
  renderCollection();
}
function renderCollection(){
  let found = 0;
  for (const index of COLLECTION_ORDER){
    const coin = WORLD_COINS[index], row = collectionRows.get(index), n = S.collection[index] || 0, tier = coinTier(coin);
    if (n) found++;
    row.li.classList.toggle('found', n > 0);
    row.count.textContent = n ? '×' + n : '';
    row.count.hidden = !n;
    row.btn.setAttribute('aria-label', n ? `${coin.name}, ${coin.value}, ${tier}, found ${n} ${n === 1 ? 'time' : 'times'}. ${COIN_BLURBS[index] || ''}`
      : `${tier} coin, not found yet${coin.unlock ? `, appears from ${fmt(unlockAt(coin))} coins` : ''}`);
    if (tipFor === 'c' + index) showTip(index);
  }
  $('collectionFound').textContent = found;
}
function collect(index){
  if (index < 0) return;
  const first = !S.collection[index];
  S.collection[index] = (S.collection[index] || 0) + 1;
  renderCollection();
  if (first){
    const row = collectionRows.get(index);
    row.li.classList.remove('fresh'); void row.li.offsetWidth; row.li.classList.add('fresh');
    const head = $('collectionToggle'); head.classList.remove('fresh'); void head.offsetWidth; head.classList.add('fresh');
    // keep the new coin inside the list's own scroll area without moving the page
    const list = $('collectionList'), top = row.li.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + row.li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = Math.max(0, top - 4);
    if (typeof announce === 'function') announce(`New coin for your collection: ${WORLD_COINS[index].name}, ${coinTier(WORLD_COINS[index])}`);
  }
}
buildCollection();
// The collection starts folded to its heading; click the heading to open or close it.
$('collectionToggle').addEventListener('click', () => {
  const box = $('collectionToggle').closest('.collection'), open = box.classList.toggle('collapsed') === false;
  $('collectionToggle').setAttribute('aria-expanded', String(open));
  if (!open) hideTip();
});

coinPhotos.forEach((face, index) => {
  function refreshFace(){
    coinFaces[index] = illustratedFace(face);
    drawCollectionFace(index);
    stackSprites[index] = makeStackSprite(WORLD_COINS[index], index);
    if (currentCoin === index) showStrikeCoin(index);
  }
  if (face.complete && face.naturalWidth) refreshFace();
  else face.addEventListener('load', refreshFace, {once:true});
});
