// "What's new?": shown once after each update, with an optional note to the makers.
// To announce an update: change WHATS_NEW.id to a new value, then list the changes.
const WHATS_NEW = {
  id: '2026-12-06',
  date: 'December 6, 2026',
  changes: [
    '<b>Tools advance together.</b> Each tool can only run a little ahead of the one before it, so level them up side by side.',
    '<b>Tools unlock in order.</b> Own 2 of one tool to open the next. Tools and upgrades are cheaper, with tidier prices.',
    '<b>Live leaderboard.</b> The ranking refreshes by itself and rows slide to their new places as players overtake each other.',
    '<b>Trophies</b> for first and second place.',
    '<b>Visiting stacks</b> loads more reliably, with a cancel button if it takes too long.'
  ]
};
(() => {
  const dlg = $('whatsNew');
  if (!dlg || VISIT_MODE) return;
  const seen = () => { try { return localStorage.getItem('cs.whatsnew'); } catch (e) { return WHATS_NEW.id; } };
  const mark = () => { try { localStorage.setItem('cs.whatsnew', WHATS_NEW.id); } catch (e) {} };
  // A brand new player has no name yet: they get the welcome, and have already seen everything that is new.
  if (!Cloud.name){ mark(); return; }
  if (seen() === WHATS_NEW.id) return;
  $('whatsNewDate').textContent = WHATS_NEW.date;
  $('whatsNewList').innerHTML = WHATS_NEW.changes.map(c => `<li>${c}</li>`).join('');
  const status = $('whatsNewStatus'), text = $('whatsNewText'), done = $('whatsNewDone');
  let busy = false;
  async function send(){
    const note = text.value.trim();
    if (!note) return true;
    if (!Cloud.endpoint) return true;
    try {
      const r = await fetch(Cloud.endpoint + '/feedback', {method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({text: note, name: Cloud.name, version: WHATS_NEW.id})});
      if (r.ok) return true;
      status.textContent = r.status === 429 ? 'You have sent a few notes already. Try again later.' : 'Could not send your note. Try again?';
    } catch (e) { status.textContent = 'Could not send your note. Try again?'; }
    status.classList.add('bad');
    return false;
  }
  $('whatsNewForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    busy = true; done.disabled = true; status.classList.remove('bad'); status.textContent = text.value.trim() ? 'Sending' : '';
    const ok = await send();
    busy = false; done.disabled = false;
    if (!ok) { done.textContent = 'Close anyway'; if (done.dataset.retry) { mark(); dlg.close(); } done.dataset.retry = '1'; return; }
    mark(); status.textContent = text.value.trim() ? 'Thank you!' : '';
    setTimeout(() => dlg.close(), text.value.trim() ? 700 : 0);
  });
  dlg.addEventListener('cancel', mark);   // Escape counts as seen
  // wait for the loading splash and any other window (a name, a visit) before appearing
  const open = () => {
    if (document.getElementById('loader') || document.querySelector('dialog[open]')) return setTimeout(open, 800);
    dlg.showModal();
  };
  setTimeout(open, 1500);
})();
