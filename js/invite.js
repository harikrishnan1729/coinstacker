'use strict';
/* Invite a friend. Your link carries a short code worked out from this device's ranking key (the server works out
   the same one). A new stacker who joins through it and gets above the roof gives you a day of double earnings. */
(() => {
  if (VISIT_MODE) return;
  // arriving by an invite: remember it, but only for someone who has never played here
  const ref = new URLSearchParams(location.search).get('ref');
  try { if (/^[a-f0-9]{16}$/.test(ref || '') && !Cloud.name && !localStorage.getItem('cs.rank.rev')) localStorage.setItem('cs.ref', ref); } catch (e) {}
  const dlg = $('invite'), link = $('inviteLink'), status = $('inviteStatus'), copy = $('inviteCopy');
  $('inviteBtn').addEventListener('click', async () => {
    link.value = ''; status.textContent = ''; copy.disabled = true;
    dlg.showModal();
    const token = Cloud.credential;
    if (!token || !crypto.subtle){ status.textContent = 'Invites are not available in this browser.'; return; }
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
    const code = Array.from(hash.slice(0, 8), n => n.toString(16).padStart(2, '0')).join('');
    link.value = `${location.origin}${location.pathname}?ref=${code}`;
    copy.disabled = false;
    if (!Cloud.name) status.textContent = 'Pick a ranking name (the globe button) so your reward can reach you.';
  });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link.value); status.textContent = 'Link copied. Send it to a friend!'; }
    catch (e) { link.select(); status.textContent = 'Press and hold, or Ctrl+C, to copy the link.'; }
  });
})();
