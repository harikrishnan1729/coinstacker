'use strict';
/* Shining coins: a gold coin that turns up somewhere on screen now and then, like Cookie Clicker's golden cookie.
   Catch it within 13 seconds for one of three rewards:
     Windfall      45%  15% of your balance, at most 15 minutes of income, plus 13 coins
     Gold rush     45%  ×7 coins per second for 77 seconds
     Golden touch  10%  ×77 coins per click for 13 seconds
   The first comes 2 to 3 minutes in; after that one every 4 to 10 minutes. You never know quite when.
   (In test mode: 10 to 20 seconds, then every 30 to 60 seconds.) */
// In test mode they come much sooner, so they are easy to try out.
const SHINE_FIRST = TEST_MODE ? [10, 20] : [120, 180], SHINE_EVERY = TEST_MODE ? [30, 60] : [240, 600], SHINE_STAYS = 13;
const shineEl = document.createElement('button');
shineEl.type = 'button'; shineEl.className = 'shine'; shineEl.hidden = true;
shineEl.setAttribute('aria-label', 'A shining coin. Catch it');
shineEl.innerHTML = '<canvas width="96" height="96" aria-hidden="true"></canvas>';
document.body.appendChild(shineEl);
let shineAt = 0, shineGoneAt = 0;
const between = ([a, b]) => (a + Math.random() * (b - a)) * 1000;
function scheduleShine(range){ shineAt = performance.now() + between(range); }
scheduleShine(SHINE_FIRST);

function showShine(){
  // somewhere on screen, clear of the edges
  shineEl.style.left = (8 + Math.random() * 78) + 'vw';
  shineEl.style.top = (14 + Math.random() * 66) + 'vh';
  const c = shineEl.querySelector('canvas').getContext('2d'), face = coinFaces[7] || coinPhotos[7];
  c.clearRect(0, 0, 96, 96);
  if (face && (face.width || face.naturalWidth)) c.drawImage(face, 4, 4, 88, 88);
  shineEl.hidden = false; shineEl.classList.remove('gone'); void shineEl.offsetWidth; shineEl.classList.add('in');
  shineGoneAt = performance.now() + SHINE_STAYS * 1000;
  clink(1760, .07, 3.1, .3);
}
function hideShine(){
  shineEl.hidden = true; shineEl.classList.remove('in');
  scheduleShine(SHINE_EVERY);
}
function catchShine(){
  if (shineEl.hidden) return;
  const r = shineEl.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const roll = Math.random(), now = performance.now();
  let label;
  if (roll < .45){
    const gain = Math.min(S.coins * .15, cps() * 900) + 13;
    S.coins += gain; S.earnedRun += gain; S.earnedAll += gain;
    label = `Windfall +${fmt(gain)}`;
  } else if (roll < .9){
    buffs.rushUntil = now + 77000; label = 'Gold rush ×7 per second';
  } else {
    buffs.touchUntil = now + 13000; label = 'Golden touch ×77 per click';
  }
  S.shines = (S.shines || 0) + 1;
  floatText(x, y, label, 'shine');
  clink(1320, .18, 2.4, .4); setTimeout(() => clink(1980, .14, 2.4, .4), 90); setTimeout(() => clink(2640, .1, 2.4, .5), 180);
  announce(label);
  hideShine(); ui(true);
}
shineEl.addEventListener('click', catchShine);

// What is running right now, shown under the coin you strike
function buffText(){
  const now = performance.now(), parts = [];
  if (now < buffs.rushUntil) parts.push(`Gold rush ×7 · ${Math.ceil((buffs.rushUntil - now) / 1000)} s`);
  if (now < buffs.touchUntil) parts.push(`Golden touch ×77 · ${Math.ceil((buffs.touchUntil - now) / 1000)} s`);
  const invite = inviteBoostUntil() - Date.now();
  if (invite > 0) parts.push(`Friend boost ×2 · ${invite > 3600000 ? Math.ceil(invite / 3600000) + ' h' : Math.ceil(invite / 60000) + ' min'}`);
  return parts.join(' · ');
}
if (!VISIT_MODE) setInterval(() => {
  const now = performance.now();
  if (shineEl.hidden && now >= shineAt) showShine();
  else if (!shineEl.hidden && now >= shineGoneAt) hideShine();
  const b = $('buffNote'); if (b) setText(b, buffText());
}, 250);
