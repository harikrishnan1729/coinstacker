'use strict';
/* Shining coins: a gold coin that turns up somewhere on screen now and then, like Cookie Clicker's golden cookie.
   Catch it within 13 seconds for one of three rewards:
     Windfall      45%  15% of your balance, at most 15 minutes of income, plus 13 coins
     Gold rush     45%  ×7 coins per second for 77 seconds
     Golden touch  10%  ×77 coins per click for 13 seconds
   The first comes 2 to 3 minutes in; after that one every 4 to 10 minutes. You never know quite when.
   (In test mode: 10 to 20 seconds, then every 30 to 60 seconds.)
   When it appears, how long it stays and what it gives are decided by the shared rules (js/sim.js); this file shows it. */
const shineEl = document.createElement('button');
shineEl.type = 'button'; shineEl.className = 'shine'; shineEl.hidden = true;
shineEl.setAttribute('aria-label', 'A shining coin. Catch it');
shineEl.innerHTML = '<canvas width="96" height="96" aria-hidden="true"></canvas>';
document.body.appendChild(shineEl);

function showShine(){
  // somewhere on screen, clear of the edges (where is only for show)
  shineEl.style.left = (8 + Math.random() * 78) + 'vw';
  shineEl.style.top = (14 + Math.random() * 66) + 'vh';
  const c = shineEl.querySelector('canvas').getContext('2d'), face = coinFaces[7] || coinPhotos[7];
  c.clearRect(0, 0, 96, 96);
  if (face && (face.width || face.naturalWidth)) c.drawImage(face, 4, 4, 88, 88);
  shineEl.hidden = false; shineEl.classList.remove('gone'); void shineEl.offsetWidth; shineEl.classList.add('in');
  clink(1760, .07, 3.1, .3);
}
function hideShine(){ shineEl.hidden = true; shineEl.classList.remove('in'); }
// keeps the coin on screen in step with the rules (called every tick from main.js, and after a session's state arrives)
function syncShine(){
  if (VISIT_MODE) return;
  const live = G.shineUntil > G.tick;
  if (live && shineEl.hidden) showShine();
  else if (!live && !shineEl.hidden) hideShine();
}
function catchShine(){
  if (shineEl.hidden) return;
  const r = shineEl.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const result = Game.act('s');
  if (!result) { syncShine(); return; }
  const label = {windfall: `Windfall +${fmt(result.gain)}`, rush: 'Gold rush ×7 per second', touch: 'Golden touch ×77 per click'}[result.outcome];
  floatText(x, y, label, 'shine');
  clink(1320, .18, 2.4, .4); setTimeout(() => clink(1980, .14, 2.4, .4), 90); setTimeout(() => clink(2640, .1, 2.4, .5), 180);
  announce(label);
  hideShine(); ui(true);
}
shineEl.addEventListener('click', catchShine);

// What is running right now, shown under the coin you strike
function buffText(){
  const left = until => Math.ceil((until - G.tick) / CoinSim.TICKS_PER_SECOND), parts = [];
  if (G.tick < G.rushUntil) parts.push(`Gold rush ×7 · ${left(G.rushUntil)} s`);
  if (G.tick < G.touchUntil) parts.push(`Golden touch ×77 · ${left(G.touchUntil)} s`);
  return parts.join(' · ');
}
if (!VISIT_MODE) setInterval(() => { const b = $('buffNote'); if (b) setText(b, buffText()); }, 250);
