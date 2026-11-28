'use strict';
/* Settings */

/* ---------- settings ---------- */
function applySettings(){
  document.body.classList.toggle('big', S.settings.big);
  document.body.classList.toggle('reduce', S.settings.reduce);
  const m = $('muteBtn');
  m.innerHTML = svg(S.muted ? 'volx' : 'vol');
  m.setAttribute('aria-pressed', S.muted);
  m.setAttribute('aria-label', S.muted ? 'Unmute sound' : 'Mute all sound');
  if (master) master.gain.value = S.muted ? 0 : .6;
  syncMusic();
}
document.querySelectorAll('[data-set]').forEach(inp => {
  inp.checked = !!S.settings[inp.dataset.set];
  inp.addEventListener('change', () => { S.settings[inp.dataset.set] = inp.checked; if (inp.dataset.set === 'music' && inp.checked) audio(); applySettings(); requestAnimationFrame(resize); });
});
$('settingsBtn').addEventListener('click', () => $('settings').showModal());
$('muteBtn').addEventListener('click', () => { S.muted = !S.muted; applySettings(); });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
