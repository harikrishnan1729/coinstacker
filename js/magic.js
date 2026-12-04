'use strict';
/* Wild enchantments. S.cd[id] is the wall-clock time each one is ready again, so a reload does not skip a cooldown.
   Animations hang off the `magic` events and body classes (magic-wager, magic-gravity, magic-storm). */
const magic = {wagerUntil: 0, wagerFrom: 0, gravityUntil: 0, stormUntil: 0, stormAt: 0, timeUntil: 0, rainUntil: 0, rainAt: 0};
const timeOn = () => performance.now() < magic.timeUntil;
const stormCoins = new Set();
const gravityOn = () => performance.now() < magic.gravityUntil;
const wagerOn = () => performance.now() < magic.wagerUntil;
const cooldownLeft = id => Math.max(0, Math.ceil(((S.cd[id] || 0) - Date.now()) / 1000));
const startCooldown = u => { S.cd[u.id] = Date.now() + u.cd * 1000; };
const magicEvent = (name, phase, extra) => document.dispatchEvent(new CustomEvent('magic', {detail: {name, phase, ...extra}}));
function magicGain(gain){ S.coins += gain; S.earnedRun += gain; S.earnedAll += gain; }
function magicSay(text){
  const r = $('coin').getBoundingClientRect();
  floatText(r.left + r.width / 2, r.top, text, 'spell'); announce(text);
}
function castEnchant(u){
  if (VISIT_MODE || !own(u.id)) return;
  // say why nothing happens, instead of ignoring the click
  if (u.passive) return magicSay(cooldownLeft(u.id) ? `${u.name} is recharging: ${cooldownLeft(u.id)} s` : `${u.name} works by itself when your stack falls`);
  if (cooldownLeft(u.id)) return magicSay(`${u.name} is recharging: ${cooldownLeft(u.id)} s`);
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
  } else if (u.id === 'timespell'){
    magic.timeUntil = now + 15000; lean = 0; magicSay('Time stands still');
  } else if (u.id === 'rainspell'){
    magic.rainUntil = now + 10000; magic.rainAt = now; magicSay('Coin rain: sweep them up');
  } else if (u.id === 'crewspell'){
    buffs.crewUntil = now + 60000; summonCrew(); magicSay('The ghost crew clocks in');
  } else if (u.id === 'gambler'){
    if (S.coins < 1) return magicSay('Nothing to wager yet');
    const cap = cps() * 1800 + clickPower() * 100;
    const won = Math.random() < .5; magic.gambleWon = won;
    if (won){ const win = Math.min(S.coins, cap); magicGain(win); magicSay('Heads! +' + fmt(win)); }
    else { const lost = Math.min(S.coins / 2, cap); S.coins -= lost; magicSay('Tails. -' + fmt(lost)); }
  } else {
    magic.stormUntil = now + 8000; magic.stormAt = now; magicSay('Coin Storm');
  }
  startCooldown(u); if (u.id !== 'blackhole' && u.id !== 'gambler') document.body.classList.add('magic-' + u.id);
  magicEvent(u.id, 'start', u.id === 'gambler' ? {won: magic.gambleWon} : undefined); clink(660, .18, 1.5, .5); ui(true);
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
// Crew Spell: seven see-through helpers on ropes of their own
let ghostHost = null;
function summonCrew(){
  dismissCrew();
  ghostHost = document.createElement('div'); ghostHost.className = 'helpers-hanging ghosts'; ghostHost.setAttribute('aria-hidden', 'true');
  for (let i = HANG_SPOTS.length - 1; i >= 0; i--) ghostHost.appendChild(hangingHelper(i));
  tabletop.appendChild(ghostHost);
}
function dismissCrew(){ ghostHost?.remove(); ghostHost = null; document.body.classList.remove('magic-crewspell'); }
function dropRainCoin(){
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'storm-coin rain'; el.setAttribute('aria-label', 'Raining coin. Collect it');
  el.style.left = (4 + Math.random() * 90) + 'vw';
  const collectIt = () => {
    if (!stormCoins.delete(el)) return;
    const gain = Math.max(cps() * 2, clickPower() * 3), r = el.getBoundingClientRect();
    magicGain(gain); floatText(r.left, r.top, '+' + fmt(gain), 'spell'); clink(1700, .05, 2.4, .1); el.remove();
  };
  el.addEventListener('pointerenter', collectIt); el.addEventListener('pointerdown', collectIt);
  el.addEventListener('animationend', () => { if (stormCoins.delete(el)) el.remove(); });
  stormCoins.add(el); document.body.appendChild(el);
}
// Called as the stack is about to fall: true means Featherfall lets it float down and the tools are kept.
function featherSave(){
  if (!own('featherfall') || cooldownLeft('featherfall')) return false;
  startCooldown(U.featherfall);
  if (!S.settings.reduce) for (let i = 0; i < 18; i++){
    const el = document.createElement('img');
    el.className = 'feather-fall'; el.alt = ''; el.src = 'assets/icons/featherfall.webp';
    el.style.left = Math.random() * 94 + 'vw'; el.style.animationDelay = Math.random() * .9 + 's';
    el.addEventListener('animationend', () => el.remove());
    document.body.appendChild(el);
  }
  magicEvent('featherfall', 'start'); magicSay('Featherfall: your tools float down safely');
  return true;
}
function endMagic(){   // the stack fell or was melted: running enchantments are lost
  magic.wagerUntil = magic.gravityUntil = magic.stormUntil = magic.timeUntil = magic.rainUntil = buffs.crewUntil = 0;
  dismissCrew(); document.body.classList.remove('magic-timespell', 'magic-rainspell');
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
    magicGain(gain); floatText(r.left, r.top, '+' + fmt(gain), 'spell'); clink(1500, .08, 2.4, .15); el.remove();
  });
  el.addEventListener('animationend', () => {
    if (!stormCoins.delete(el)) return;
    el.remove();
    if (!gravityOn() && !timeOn()) lean = Math.min(leanLimit() * .95, lean + .6);
  });
  stormCoins.add(el); document.body.appendChild(el);
}
// a countdown on the stack view for every spell that is running
const spellClock = document.createElement('div');
spellClock.className = 'spell-clock'; spellClock.setAttribute('aria-hidden', 'true');
function showSpellClock(now){
  const text = [['Time Spell', magic.timeUntil], ['Rain Spell', magic.rainUntil], ['Crew Spell', buffs.crewUntil],
    ["Devil's Wager", magic.wagerUntil], ['Gravity Flip', magic.gravityUntil], ['Coin Storm', magic.stormUntil]]
    .filter(([, until]) => until > now).map(([name, until]) => `<span>${name} <b>${Math.ceil((until - now) / 1000)} s</b></span>`).join('');
  if (spellClock.innerHTML !== text) spellClock.innerHTML = text;
  if (!spellClock.isConnected) tabletop.appendChild(spellClock);
}
if (!VISIT_MODE) setInterval(() => {
  const now = performance.now();
  showSpellClock(now);
  if (magic.timeUntil && now >= magic.timeUntil){ magic.timeUntil = 0; document.body.classList.remove('magic-timespell'); }
  if (magic.rainUntil){
    if (now >= magic.rainUntil){ magic.rainUntil = 0; document.body.classList.remove('magic-rainspell'); }
    else if (now >= magic.rainAt){ magic.rainAt = now + 180; dropRainCoin(); }
  }
  if (buffs.crewUntil && now >= buffs.crewUntil){ buffs.crewUntil = 0; dismissCrew(); }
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
