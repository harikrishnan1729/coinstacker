'use strict';
/* Striking the coin */

/* ---------- striking ---------- */
const coinEl = $('coin');
let toppledAt = 0, toppleDue = false;
function strike(clientX, clientY){
  if (VISIT_MODE || toppleDue) return;   // a stack that is already going over takes no more coins
  audio(); syncMusic();
  // the shared rules decide everything: coins gained, lean, whether the stack falls, and the next coin
  const before = structuredClone(G), stackBefore = G.stack, newCoin = !G.collection[G.face];
  const result = Game.act('c');
  if (!result) return;
  const {gain, face, rate, toppled} = result;
  recordStrike(stackBefore, stackBefore + gain, face);
  collect(face, newCoin);
  const L = layout();
  clink(Math.min(2200, 880 + 140*Math.log2(1 + L.n)), rate > 8 ? .09 : .15, 2.76);

  const r = coinEl.getBoundingClientRect();
  const x = clientX || r.left + r.width/2, y = clientY || r.top + r.height*.3;
  launch(x, y, Math.min(4, 1 + Math.floor(Math.log10(1 + gain))), stackSprites[face]);
  floatText(x, y, '+' + fmt(gain), '');

  const risky = G.lean > leanLimit()*.55;
  coinEl.classList.remove('struck','shake'); void coinEl.offsetWidth;
  coinEl.classList.add(risky && !S.settings.reduce ? 'shake' : 'struck');
  // More than 7 clicks in a second topples the stack outright; below that, leaning too far does.
  // The rules have already reset the run; the page keeps showing the stack as it was until it goes over.
  if (toppled){
    shownG = before; shownG.stack = stackBefore + gain;
    toppleDue = true; setTransform($('leanBar'), 'scaleX(1)'); $('lean').classList.add('warn');
    setTimeout(() => { toppleDue = false; topple(); }, S.settings.reduce ? 0 : 220);
  } else if (G.face !== currentCoin) showStrikeCoin(G.face);   // the same coin keeps coming; a different one now and then
}
let floats = 0;
function floatText(x, y, text, kind){
  if (floats > 14) return;
  const el = document.createElement('div');
  el.className = 'float ' + kind; el.setAttribute('aria-hidden','true');
  el.textContent = text;
  if (kind){ const small = document.createElement('small'); small.textContent = {lucky:'Lucky strike', misprint:'Misprint', shine:'Shining coin'}[kind] || ''; el.append(small); }
  el.style.left = x + 'px'; el.style.top = (y - 24) + 'px';
  if (S.settings.reduce) el.style.animation = 'none', setTimeout(() => el.remove(), 500);
  document.body.appendChild(el); floats++;
  el.addEventListener('animationend', () => { el.remove(); floats--; });
  if (S.settings.reduce) setTimeout(() => floats--, 500);
}
coinEl.addEventListener('click', e => strike(e.clientX, e.clientY));
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat) return;
  const t = e.target;
  if (t === document.body || t === document.documentElement) { e.preventDefault(); strike(); }
});

let lastRisk = '';
function setRisk(){
  const el = $('riskText');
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
