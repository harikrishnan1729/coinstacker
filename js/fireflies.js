'use strict';
/* Coin fairies: one golden firefly for each fairy, looping around the coin you strike.
   Each flies its own tilted loop at its own pace and glows on and off. */
const fireflyHost = document.createElement('span');
fireflyHost.className = 'fireflies'; fireflyHost.setAttribute('aria-hidden', 'true');
coinEl.appendChild(fireflyHost);

function firefly(i){
  const el = document.createElement('span');
  el.className = 'firefly';
  const loop = 5 + (i * 1.7) % 3.4;                                  // seconds per trip round the coin
  el.style.setProperty('--rx', (50 + (i * 7) % 12) + '%');          // how far out it swings, across
  el.style.setProperty('--ry', (16 + (i * 11) % 22) + '%');         // and up and down
  el.style.setProperty('--tilt', ((i * 37) % 70 - 35) + 'deg');      // each loop leans its own way
  el.style.setProperty('--half', loop / 2 + 's');
  el.style.setProperty('--dx', (-loop * i / 7).toFixed(2) + 's');     // spread them round the loop
  el.style.setProperty('--dy', (-loop * i / 7 - loop / 4).toFixed(2) + 's');
  el.style.setProperty('--blink', (1.1 + (i * .53) % 1.2).toFixed(2) + 's');
  el.innerHTML = '<span class="ff-x"><span class="ff-y"></span></span>';
  return el;
}
function syncFireflies(){
  const want = own('fairy');
  const hue = [43, 67, 108, 167, 198, 264, 318, 49][Math.min(7, want)];
  fireflyHost.style.setProperty('--firefly-color', 'hsl(' + hue + ' 95% 70%)');
  fireflyHost.style.setProperty('--firefly-core', 'hsl(' + hue + ' 100% 90%)');
  fireflyHost.style.setProperty('--firefly-glow', (5 + want * 2) + 'px');
  fireflyHost.classList.toggle('masterwork', want >= U.fairy.max);
  while (fireflyHost.children.length < want) fireflyHost.appendChild(firefly(fireflyHost.children.length));
  while (fireflyHost.children.length > want) fireflyHost.lastChild.remove();
}
