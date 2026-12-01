'use strict';

/* The late-game haulers share a silhouette between the shop and stack scene. */
const HAULERS = {
  cart: ['Rail cart', '<path fill="#90522f" d="M4 24h40l-6 13H10Z"/><path fill="#eec263" d="M10 23v-5h8v-5h9v5h10v5Z"/><path fill="#513727" d="M5 28h37v3H5Z"/><circle fill="#374553" cx="15" cy="40" r="5"/><circle fill="#374553" cx="34" cy="40" r="5"/>'],
  airship: ['Mint airship', '<path fill="#e2bd79" d="M2 16C4 3 37 1 46 15c-7 15-39 15-44 1Z"/><path fill="#b87046" d="M4 16c10 6 29 6 40-1l-5 6c-11 6-26 5-35-1Z"/><path d="M15 25l4 10m16-10-4 10"/><path fill="#5c7790" d="M12 34h26l-6 8H19Z"/>'],
  dragon: ['Mint dragon', '<path fill="#9b4c42" d="M15 27 9 5l18 7 6 13 5-7 6 2 3 7-9 4-2 8-9-1-7-5L3 44l3-12Z"/><path fill="#dfa167" d="m12 8 13 6-8 12Z"/><path fill="#fbd776" d="m28 34 8-2-1 4-4 4Z"/><path fill="#f5deae" d="m37 19 2-5 3 6Z"/><circle fill="#ffee9c" cx="41" cy="24" r="1.5"/>'],
  spaceship: ['Orbital freighter', '<path fill="#6c8299" d="m2 31 12-14 14-3L45 23l1 9-17 7H11Z"/><path fill="#d2e4e1" d="m15 18 11-8 13 8-11 8Z"/><path fill="#2d405b" d="m18 19 9-6 8 5-8 4Z"/><path fill="#81e0df" d="M8 31h10v4H7Zm26-2h9v3h-9Z"/><path fill="#e4ae5b" d="m6 35-4 4 8-2Z"/>'],
  foundry: ['Ringworld foundry', '<ellipse fill="#426579" cx="24" cy="24" rx="22" ry="13"/><ellipse fill="#1c2a3c" cx="24" cy="24" rx="14" ry="7"/><path fill="#afc4c6" d="m21 5 6 0 4 32-7 7-7-7Z"/><path fill="#f4cd67" d="M6 23h6v4H6Zm30 0h6v4h-6Zm-12-4h3v9h-3Z"/>']
};
function haulerIcon(id, cls = ''){
  return '<svg class="' + cls + '" viewBox="0 0 48 48" aria-hidden="true" stroke="#25232a" stroke-width="1.35" stroke-linejoin="round">' + HAULERS[id][1] + '</svg>';
}

const toolFleet = document.createElement('div');
toolFleet.className = 'tool-fleet';
toolFleet.setAttribute('aria-hidden', 'true');
tabletop.appendChild(toolFleet);
const fleetTools = new Map();
function syncToolScene(){
  for (const [index, [id, name, icon]] of TOOLS.slice(1).entries()){
    const count = own(id);
    if (!count) { fleetTools.get(id)?.remove(); fleetTools.delete(id); continue; }
    if (!fleetTools.has(id)){
      const prop = document.createElement('span');
      prop.className = 'tool-prop';
      const tier = Object.keys(HAULERS).indexOf(id);
      prop.style.setProperty('--size', tier < 0 ? (ICON_IMAGES[id] ? '46px' : '31px') : (45 + tier * 14) + 'px');
      prop.style.setProperty('--slot', index % 6);
      prop.style.setProperty('--duration', (4 + index * .41) + 's');
      prop.style.setProperty('--delay', (-index * 1.27) + 's');
      prop.dataset.side = index < 6 ? 'left' : 'right';
      // the finished art where there is some, otherwise the drawn icon
      prop.innerHTML = ICON_IMAGES[id] ? `<img src="${ICON_IMAGES[id]}" alt="" draggable="false">` : HAULERS[id] ? haulerIcon(id) : svg(icon);
      prop.classList.toggle('art', !!ICON_IMAGES[id]);
      prop.title = name;
      toolFleet.appendChild(prop);
      fleetTools.set(id, prop);
    }
    const prop = fleetTools.get(id);
    const advanced = own(id + '_up');
    prop.style.setProperty('--hue', (count - 1) * 5 + advanced * 28 + 'deg');
    prop.style.setProperty('--charge', Math.min(1, count / U[id].max + advanced / 8));
    prop.classList.toggle('masterwork', count >= U[id].max);
  }
}

let upgradeFlash;
function flashUpgrade(upgrade, change){
  const effect = document.createElement('div');
  effect.className = 'scene-upgrade';
  effect.classList.toggle('masterwork', own(upgrade.id) >= upgrade.max);
  effect.textContent = upgrade.name + (upgrade.max > 1 ? ' · Lv ' + own(upgrade.id) : ' unlocked') + (change ? ' · ' + change : '');
  upgradeFlash?.remove();
  upgradeFlash = effect;
  tabletop.appendChild(effect);
  setTimeout(() => effect.remove(), 1850);
  const tint = (upgrade.index * 47 + own(upgrade.id) * 33) % 360;
  const a = coinEl.animate([
    {filter:'drop-shadow(0 0 14px hsl(' + tint + ' 90% 70%)) brightness(1.25)'},
    {filter:'drop-shadow(0 0 0 transparent) brightness(1)'}
  ], {duration: S.settings.reduce ? 0 : 760});
  a.onfinish = () => a.cancel();
}

/* Local, simulated weather uses no location permissions. The forecast turns over every 20 minutes. */
const weatherLayer = document.createElement('div');
weatherLayer.className = 'scene-weather';
weatherLayer.setAttribute('aria-hidden', 'true');
tabletop.appendChild(weatherLayer);
const weatherCanvas = document.createElement('canvas');
weatherLayer.appendChild(weatherCanvas);
const weatherContext = weatherCanvas.getContext('2d');
let ambienceMinute = -1;
let ambienceWeather = 0;
function updateAmbience(){
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== ambienceMinute){
    ambienceMinute = minute;
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const daylight = Math.max(0, Math.sin(Math.PI * (hour - 6) / 12));
    const twilight = Math.max(0, 1 - Math.min(Math.abs(hour - 6), Math.abs(hour - 18)) / 1.6);
    const block = Math.floor(minute / 20);
    const forecast = (Math.imul(block ^ (block >>> 8), 2654435761) >>> 0) % 100;
    ambienceWeather = forecast < 67 ? 0 : forecast < 79 ? 1 : forecast < 94 ? 2 : 3;
    tabletop.style.setProperty('--daylight', daylight.toFixed(2));
    tabletop.style.setProperty('--twilight', twilight.toFixed(2));
    tabletop.style.setProperty('--overcast', ambienceWeather ? '.20' : '0');
    tabletop.style.setProperty('--sun-x', (27 + 46 * (hour - 6) / 12).toFixed(0) + '%');
    tabletop.dataset.weather = ['clear', 'overcast', 'rain', 'snow'][ambienceWeather];
  }
  const altitude = metresOf(S.stack);
  const tint = Math.max(0, 1 - altitude / SKY_SPACE_M).toFixed(2);
  if (tabletop.style.getPropertyValue('--weather-light') !== tint) tabletop.style.setProperty('--weather-light', tint);
  const precipitation = ambienceWeather >= 2 && exteriorTreeLimit > 0 &&
    metresOf(S.stack) < SKY_CLOUDS_TOP_M && !S.settings.reduce;
  weatherLayer.hidden = !precipitation;
  if (!precipitation || W < 1 || H < 1) return;
  const width = Math.round(W), height = Math.round(H);
  if (weatherCanvas.width !== width || weatherCanvas.height !== height){
    weatherCanvas.width = width;
    weatherCanvas.height = height;
  }
  const skyHeight = Math.min(height, exteriorTreeLimit);
  weatherContext.clearRect(0, 0, width, height);
  const rain = ambienceWeather === 2, ticks = performance.now() / 1000;
  weatherContext.strokeStyle = rain ? '#9ac8eb65' : '#e8f2f3af';
  weatherContext.lineWidth = rain ? 1 : 2;
  weatherContext.beginPath();
  for (let i = 0; i < 60; i++){
    const x = (i * 73.73 + ticks * (rain ? 48 : 9)) % (width + 16) - 8;
    const y = (i * 47.13 + ticks * (rain ? 430 : 32)) % (height + 20) - 20;
    if (y < 0 || y + 10 > skyHeight) continue;
    weatherContext.moveTo(x, y);
    weatherContext.lineTo(x + (rain ? -4 : 1), y + (rain ? 10 : 1));
  }
  weatherContext.stroke();
}
