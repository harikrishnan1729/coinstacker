'use strict';
/* One account on any browser. The game is saved to the server under this browser's account key; an "account link"
   hands that key to another browser. Whichever browser played last wins: the others load its save. */
(() => {
  if (VISIT_MODE || TEST_MODE || !Cloud.endpoint || !Cloud.credential) return;
  const read = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let device = read('cs.device');
  if (!device) write('cs.device', device = crypto.randomUUID());
  const version = () => Number(read('cs.cloud.v')) || 0;
  const call = (token, body) => fetch(Cloud.endpoint + '/save', body === undefined
    ? {headers: {Authorization: 'Bearer ' + token}}
    : {method: 'POST', headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'}, body});
  const pull = async token => { const r = await call(token); if (!r.ok) throw new Error(r.status); return r.json(); };

  // replace this browser's game with a saved one, then start again from it
  function adopt(token, saved){
    window.leavingAccount = true;
    const {state, batches, name, rev, boost} = saved.doc;
    write('cs.run.backup', read('cs.run.v1'));            // kept in case the wrong link was opened
    write('cs.credential.backup', read('cs.rank.credential'));
    write('cs.rank.credential', token);
    write('cs.run.v1', JSON.stringify({state, batches}));
    write('cs.name', String(name || '').slice(0, 16));
    write('cs.rank.rev', Number(rev) || 0);
    write('cs.boost', Number(boost) || 0);
    write('cs.cloud.v', saved.version);
    write('cs.whatsnew', WHATS_NEW.id);
    location.reload();
  }

  let busy = false, ready = false;
  async function push(){
    if (busy || !ready || window.leavingAccount || !(S.clicks > 0 || S.earnedAll > 0)) return;
    busy = true;
    try {
      const body = JSON.stringify({base: version(), device, doc: {state: S, batches: struckBatches.slice(-1500),
        name: Cloud.name, rev: Number(read('cs.rank.rev')) || 0, boost: Number(read('cs.boost')) || 0}});
      const r = await call(Cloud.credential, body);
      if (r.ok) write('cs.cloud.v', (await r.json()).version);
      else if (r.status === 409) await check();
    } catch (e) { /* offline: try again later */ }
    finally { busy = false; }
  }
  // has another browser played since this one last saved?
  async function check(){
    const saved = await pull(Cloud.credential);
    if (saved.version > version() && saved.device !== device) adopt(Cloud.credential, saved);
    else write('cs.cloud.v', saved.version);
  }
  const start = () => check().then(() => { ready = true; push(); }).catch(() => setTimeout(start, 30000));

  // arriving by an account link: the key is after the #, so it is never sent to the web host
  const token = /^#account=([a-f0-9]{64})$/.exec(location.hash)?.[1];
  if (token) history.replaceState(null, '', location.pathname + location.search);
  if (token && token !== Cloud.credential){
    const dlg = $('account'), text = $('accountText'), ok = $('accountConfirm');
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      try {
        const saved = await pull(token);
        if (saved.version) return adopt(token, saved);
        text.textContent = 'No saved game was found for this link. Open the game in your first browser for a minute, then try the link again.';
      } catch (e) { text.textContent = 'Could not reach the server. Try again?'; ok.disabled = false; }
    });
    dlg.addEventListener('close', () => { if (!window.leavingAccount) start(); });
    const open = () => {
      if (document.getElementById('loader')) return setTimeout(open, 500);
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      dlg.showModal();
    };
    open();
  } else start();

  setInterval(() => { if (!document.hidden) push(); }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) push();
    else if (ready) check().catch(() => {});
  });

  $('accountCopy').addEventListener('click', async () => {
    const link = $('accountLink'), status = $('accountStatus');
    link.value = `${location.origin}${location.pathname}#account=${Cloud.credential}`;
    await push();
    try { await navigator.clipboard.writeText(link.value); status.textContent = 'Link copied. Open it in your other browser.'; }
    catch (e) { link.hidden = false; link.select(); status.textContent = 'Press and hold, or Ctrl+C, to copy the link.'; }
  });
})();
