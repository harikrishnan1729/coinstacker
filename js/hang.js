'use strict';
/* Helpers hang on ropes from the top of the stack scene, one for each helper you hire (up to a dozen on show).
   They sway gently, each on a rope of its own length, the ones on the left turned to face the stack. */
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
  while (hangHost.children.length < want) hangHost.appendChild(hangingHelper(hangHost.children.length));
  while (hangHost.children.length > want) hangHost.lastChild.remove();
}
