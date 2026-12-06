'use strict';
/* Striking the coin */

/* ---------- striking ---------- */
const coinEl = $('coin');
let clickTimes = [], graceUntil = 0, toppledAt = 0, toppleDue = false;
function strike(clientX, clientY){
  if (VISIT_MODE || toppleDue) return;   // a stack that is already going over takes no more coins
  rankAction(1);
  audio(); syncMusic();
  const now = performance.now();
  clickTimes.push(now); clickTimes = clickTimes.filter(t => now - t < 1000);
  const rate = clickTimes.length;
  if (own('musicbox')) { musicStrike(now); if (musicNotes > 0) clink([523,587,659,784,880][musicNotes % 5] * (musicNotes > 5 ? 2 : 1), .05, 2, .22); }
  let gain = clickPower(), kind = '';
  if (Math.random() < .02*own('lucky')) { gain *= 10; kind = 'lucky'; }
  if (Math.random() < .005*own('misprint')) { gain += cps()*60 + clickPower()*20; kind = 'misprint'; }
  recordStrike(S.stack, S.stack + gain, currentCoin);
  collect(currentCoin);
  S.coins += gain; S.earnedRun += gain; S.earnedAll += gain; S.stack += gain; S.clicks++;
  if (S.stack > S.bestStack) S.bestStack = S.stack;

  const safe = safeRate();
  if (rate > safe && now > graceUntil && !gravityOn() && !timeOn() && !(Math.random() < .1*own('nerves'))) {
    const hf = Math.min(1.8, .6 + .25*Math.log10(1 + S.stack));
    lean += (rate - safe) * (S.settings.slow ? .22 : .35) * hf * stickBrace() * (wagerOn() ? 2 : 1);
    if (S.stack < 10) lean = Math.min(lean, leanLimit()*.9);
  }
  const L = layout();
  clink(Math.min(2200, 880 + 140*Math.log2(1 + L.n)), rate > 8 ? .09 : .15, kind ? 3.1 : 2.76);

  const r = coinEl.getBoundingClientRect();
  const x = clientX || r.left + r.width/2, y = clientY || r.top + r.height*.3;
  launch(x, y, Math.min(4, 1 + Math.floor(Math.log10(1 + gain))), stackSprites[currentCoin]);
  floatText(x, y, '+' + fmt(gain), kind);

  const risky = lean > leanLimit()*.55;
  coinEl.classList.remove('struck','shake'); void coinEl.offsetWidth;
  coinEl.classList.add(risky && !S.settings.reduce ? 'shake' : 'struck');
  // More than 7 clicks in a second topples the stack outright; below that, leaning too far does
  if (!gravityOn() && !timeOn() && now > graceUntil - 1000 && (rate > TOPPLE_CLICK_RATE || lean >= leanLimit())){
    // the meter fills to the top for a moment, then the stack goes over
    toppleDue = true; setTransform($('leanBar'), 'scaleX(1)'); $('lean').classList.add('warn');
    setTimeout(() => { toppleDue = false; topple(); }, S.settings.reduce ? 0 : 220);
  }
  // the same coin keeps coming; a different one appears only now and then
  if (Math.random() < COIN_CHANGE_CHANCE) showStrikeCoin(rollCoin(currentCoin));
}
let floats = 0;
function floatText(x, y, text, kind){
  if (floats > 14) return;
  const el = document.createElement('div');
  el.className = 'float ' + kind; el.setAttribute('aria-hidden','true');
  el.innerHTML = text + ({lucky:'Lucky strike', misprint:'Misprint', shine:'Shining coin'}[kind] ? `<small>${{lucky:'Lucky strike', misprint:'Misprint', shine:'Shining coin'}[kind]}</small>` : '');
  el.style.left = x + 'px'; el.style.top = (y - 24) + 'px';
  if (S.settings.reduce) el.style.animation = 'none', setTimeout(() => el.remove(), 500);
  document.body.appendChild(el); floats++;
  el.addEventListener('animationend', () => { el.remove(); floats--; });
  if (S.settings.reduce) setTimeout(() => floats--, 500);
}
coinEl.addEventListener('click', e => strike(e.clientX, e.clientY));
/* phones: a tap anywhere on the tower scene strikes */
const tapScene = $('stage').parentElement, phoneQuery = matchMedia('(max-width:850px)');
tapScene.addEventListener('pointerdown', e => {
  if (!phoneQuery.matches || e.button > 0 || e.target.closest('button,.lean,.quick-balance,.magic-coin')) return;
  strike(e.clientX, e.clientY);
});
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat) return;
  const t = e.target;
  if (t === document.body || t === document.documentElement) { e.preventDefault(); strike(); }
});

let lastRisk = '';
function setRisk(){
  const el = $('riskText'), lim = leanLimit();
  let text, warn = false;
  if (VISIT_MODE) text = 'Read-only stack';
  else if (performance.now() < toppledAt + 1000) text = 'Toppled. Start a new stack';
  else if (toppleRisk() > .8) { text = 'Slow down, the stack is about to fall'; warn = true; }
  else if (toppleRisk() > .55) { text = 'The stack is leaning'; warn = true; }
  else text = S.stack < 1 ? 'Strike a coin to start the stack' : 'Steady';
  if (text !== lastRisk) { el.textContent = text; lastRisk = text; }
  el.classList.toggle('warn', warn);
  coinEl.classList.toggle('risky', warn);
}
