'use strict';
/* Helpers hang on ropes from the top of the stack scene, one for each helper you hire (up to a dozen on show).
   They sway gently, each on a rope of its own length, the ones on the left turned to face the stack. */
const helperPortrait = new Image();
const helperArt = new Map();
let helperLook = -1;
helperPortrait.addEventListener('load', () => {
  helperLook = -1;
  syncHangingHelpers();
});
helperPortrait.src = 'assets/img/helper-hanging.webp';
// Cloth colors for levels 1–10. Cream highlights and other neutrals stay intact.
const HELPER_CLOTH = [
  [27, 139, 145], [42, 139, 78], [123, 145, 48], [180, 110, 38], [168, 61, 48],
  [148, 59, 115], [106, 68, 159], [62, 107, 188], [37, 154, 170], [194, 138, 45]
];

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
    const cloth = HELPER_CLOTH[level - 1];
    for (let i = 0; i < pixels.length; i += 4){
      const blue = pixels[i+2], red = pixels[i], green = pixels[i+1];
      if (pixels[i+3] < 12 || blue < red * 1.27 || blue < green * 1.18) continue;
      const weight = Math.min(1, (blue - Math.max(red,green)) / 27);
      const shade = (red * .2 + green * .5 + blue * .3) / 87;
      for (let channel = 0; channel < 3; channel++){
        const tinted = Math.min(255, cloth[channel] * shade);
        pixels[i+channel] += (tinted - pixels[i+channel]) * weight;
      }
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
  [.05, 64, .75]];   // at most 7 are drawn, so they do not block the view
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
  el.innerHTML = '<div class="rope"></div><img src="assets/img/helper-hanging.webp" alt="" draggable="false">';
  return el;
}
const SUIT_ART = 'assets/img/helper-spacesuit.webp';
let suited = false;
function syncHangingHelpers(){
  const want = Math.min(HANG_SPOTS.length, own('apprentice'));
  const level = Math.min(U.helperup.max, own('helperup'));
  const inSuits = !!own('spacesuit') && metresOf(S.stack) >= SKY_SPACE_M;   // suits go on in space
  const changed = level !== helperLook || want !== hangHost.children.length || suited !== inSuits;
  suited = inSuits;
  helperLook = level;
  hangHost.classList.toggle('mighty', !!own('mighty'));
  while (hangHost.children.length < want) hangHost.appendChild(hangingHelper(hangHost.children.length));
  while (hangHost.children.length > want) hangHost.lastChild.remove();
  if (changed){
    const art = suited ? SUIT_ART : upgradedHelperArt(level);
    for (const image of hangHost.querySelectorAll('img')) image.src = art;
    hangHost.classList.toggle('masterwork', level === U.helperup.max);
  }
}
