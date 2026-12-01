'use strict';
/* Helpers hang on ropes from the top of the stack scene, one for each helper you hire (up to a dozen on show).
   They sway gently, each on a rope of its own length, the ones on the left turned to face the stack. */
const helperPortrait = new Image();
const helperArt = new Map();
let helperLook = -1;
helperPortrait.addEventListener('load', () => { helperLook = -1; });
helperPortrait.src = 'assets/img/helper-hanging.png';

function upgradedHelperArt(level){
  if (!level || !helperPortrait.naturalWidth) return helperPortrait.src;
  if (helperArt.has(level)) return helperArt.get(level);
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = Math.round(canvas.width * helperPortrait.naturalHeight / helperPortrait.naturalWidth);
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(helperPortrait, 0, 0, canvas.width, canvas.height);
  try {
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = frame.data;
    const trim = [[0,0,0],[-9,10,-2],[-15,19,3],[-6,24,10],[8,14,22],[23,8,13],[39,4,15],[51,9,-1],[55,25,-17],[51,42,-37],[48,53,-28]][level];
    for (let i = 0; i < pixels.length; i += 4){
      const blue = pixels[i+2], red = pixels[i], green = pixels[i+1];
      if (pixels[i+3] < 12 || blue < red * 1.27 || blue < green * 1.18) continue;
      const weight = Math.min(1, (blue - Math.max(red,green)) / 66);
      for (let channel = 0; channel < 3; channel++) pixels[i+channel] += trim[channel] * weight;
    }
    ctx.putImageData(frame, 0, 0);
    const url = canvas.toDataURL();
    helperArt.set(level, url);
    return url;
  } catch { return helperPortrait.src; }
}
const HANG_ROPE_X = .523;            // where the rope meets the top of the picture, across its width
// [rope across the scene (0..1), extra rope in px, size]
const HANG_SPOTS = [[.22, 40, 1], [.78, 70, 1], [.1, 120, .85], [.9, 24, .9], [.34, 150, .8], [.66, 110, .85],
  [.05, 64, .75], [.95, 140, .75], [.28, 8, .7], [.72, 180, .7], [.5, 0, .62], [.16, 200, .65]];
const hangHost = document.createElement('div');
hangHost.className = 'helpers-hanging'; hangHost.setAttribute('aria-hidden', 'true');
tabletop.appendChild(hangHost);

function hangingHelper(i){
  const [x, drop, size] = HANG_SPOTS[i], facesRight = x < .5;
  const el = document.createElement('div');
  el.className = 'hang' + (facesRight ? ' flip' : '');
  el.style.setProperty('--x', x); el.style.setProperty('--drop', drop + 'px'); el.style.setProperty('--s', size);
  el.style.setProperty('--rope-x', (facesRight ? 1 - HANG_ROPE_X : HANG_ROPE_X) * 100 + '%');
  el.style.setProperty('--sway', (3.2 + (i * 1.37) % 2.4).toFixed(2) + 's');
  el.style.setProperty('--delay', (-(i * .83) % 3).toFixed(2) + 's');
  el.innerHTML = '<div class="rope"></div><img src="assets/img/helper-hanging.png" alt="" draggable="false">';
  return el;
}
function syncHangingHelpers(){
  const want = Math.min(HANG_SPOTS.length, own('apprentice'));
  const level = Math.min(U.helperup.max, own('helperup'));
  const changed = level !== helperLook || want !== hangHost.children.length;
  helperLook = level;
  while (hangHost.children.length < want) hangHost.appendChild(hangingHelper(hangHost.children.length));
  while (hangHost.children.length > want) hangHost.lastChild.remove();
  if (changed){
    const art = upgradedHelperArt(level);
    for (const image of hangHost.querySelectorAll('img')) image.src = art;
    hangHost.classList.toggle('masterwork', level === U.helperup.max);
  }
}
