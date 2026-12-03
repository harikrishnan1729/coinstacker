'use strict';
/* Wild enchantments. S.cd[id] is the wall-clock time each one is ready again, so a reload does not skip a cooldown.
   Animations hang off the `magic` events and body classes (magic-wager, magic-gravity, magic-storm). */
const magic = {wagerUntil: 0, wagerFrom: 0, gravityUntil: 0, stormUntil: 0, stormAt: 0};
const stormCoins = new Set();
const gravityOn = () => performance.now() < magic.gravityUntil;
const wagerOn = () => performance.now() < magic.wagerUntil;
const cooldownLeft = id => Math.max(0, Math.ceil(((S.cd[id] || 0) - Date.now()) / 1000));
const startCooldown = u => { S.cd[u.id] = Date.now() + u.cd * 1000; };
const magicEvent = (name, phase) => document.dispatchEvent(new CustomEvent('magic', {detail: {name, phase}}));
function magicGain(gain){ S.coins += gain; S.earnedRun += gain; S.earnedAll += gain; }
function magicSay(text){
  const r = $('coin').getBoundingClientRect();
  floatText(r.left + r.width / 2, r.top, text, 'shine'); announce(text);
}
function castEnchant(u){
  if (VISIT_MODE || u.passive || !own(u.id) || cooldownLeft(u.id)) return;
  const now = performance.now();
  if (u.id === 'blackhole'){
    if (S.stack < 1) return magicSay('Nothing to swallow yet');
    const gain = cps() * 300 + clickPower() * 50;
    rankAction('cast:blackhole');
    magicGain(gain); S.stack = 0; struckBatches.length = 0; lean = 0; drops = [];
    magicSay('Black Hole +' + fmt(gain));
  } else if (u.id === 'wager'){
    magic.wagerUntil = now + 20000; magic.wagerFrom = S.earnedRun; magicSay("Devil's Wager: hold on for 20 s");
  } else if (u.id === 'gravity'){
    magic.gravityUntil = now + 15000; lean = 0; magicSay('Gravity Flip');
  } else {
    magic.stormUntil = now + 8000; magic.stormAt = now; magicSay('Coin Storm');
  }
  startCooldown(u); document.body.classList.toggle('magic-' + u.id, u.id !== 'blackhole');
  magicEvent(u.id, 'start'); clink(660, .18, 1.5, .5); ui(true);
}
// Called as the stack is about to fall: true means the Phoenix Coin caught it.
function phoenixSave(){
  if (!own('phoenix') || cooldownLeft('phoenix')) return false;
  startCooldown(U.phoenix); rankAction('cast:phoenix');
  S.stack = Math.floor(S.stack / 2); struckBatches.length = 0; lean = 0; shownLean = 0; clickTimes = [];
  graceUntil = performance.now() + 2500;
  magicEvent('phoenix', 'start'); magicSay('Phoenix Coin: the stack rises again'); ui(true);
  return true;
}
function endMagic(){   // the stack fell or was melted: running enchantments are lost
  magic.wagerUntil = magic.gravityUntil = magic.stormUntil = 0;
  for (const el of stormCoins) el.remove();
  stormCoins.clear();
  document.body.classList.remove('magic-wager', 'magic-gravity', 'magic-storm');
}
function dropStormCoin(){
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'storm-coin'; el.setAttribute('aria-label', 'Falling coin. Catch it');
  el.style.left = (4 + Math.random() * 90) + 'vw';
  el.addEventListener('pointerdown', () => {
    if (!stormCoins.delete(el)) return;
    const gain = Math.max(cps() * 3, clickPower() * 5), r = el.getBoundingClientRect();
    magicGain(gain); floatText(r.left, r.top, '+' + fmt(gain), 'shine'); clink(1500, .08, 2.4, .15); el.remove();
  });
  el.addEventListener('animationend', () => {
    if (!stormCoins.delete(el)) return;
    el.remove();
    if (!gravityOn()) lean = Math.min(leanLimit() * .95, lean + .6);
  });
  stormCoins.add(el); document.body.appendChild(el);
}
if (!VISIT_MODE) setInterval(() => {
  const now = performance.now();
  if (magic.stormUntil){
    if (now >= magic.stormUntil){ magic.stormUntil = 0; document.body.classList.remove('magic-storm'); magicEvent('storm', 'end'); }
    else if (now >= magic.stormAt){ magic.stormAt = now + 350; dropStormCoin(); }
  }
  if (magic.wagerUntil && now >= magic.wagerUntil){
    magic.wagerUntil = 0; document.body.classList.remove('magic-wager');
    const bonus = Math.max(0, S.earnedRun - magic.wagerFrom) * 2;
    magicGain(bonus); magicSay('Wager won +' + fmt(bonus)); magicEvent('wager', 'end');
  }
  if (magic.gravityUntil && now >= magic.gravityUntil){
    magic.gravityUntil = 0; document.body.classList.remove('magic-gravity');
    lean = leanLimit() * .7; graceUntil = now + 1000; magicEvent('gravity', 'end');
  }
}, 100);
