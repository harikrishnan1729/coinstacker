'use strict';
/* Season 2: ranked play, checked by the server.

   Signed out you play as a guest: the game is saved in this browser and is not ranked.
   Signed in (GitHub or Google) the game you see is your verified game, kept on the server:
     1. the server starts a session (after a Cloudflare Turnstile check) and sends the game as it has it
     2. every click, purchase and catch is applied here by the shared rules (js/sim.js) and written to a log
     3. every 15 seconds the log goes to the server, which replays it with the same rules and keeps its own result.
   The browser never sends a score. If the two ever disagree the server's game wins and is sent back.
   The one thing stored for this is the sign-in token (localStorage 'cs.auth'); it lets this browser act as you. */
const Ranked = (() => {
  const server = Cloud.endpoint, TOKEN_KEY = 'cs.auth', EVERY = 15000;
  const MAX_TICKS = 2300, MAX_ENTRIES = 3900, PER_TICK = 3;
  let token = '', signedIn = false;
  let session = '', seq = 0, base = 0, pending = [], busy = false, status = 'guest', message = '';
  let lastTickSeen = -1, sameTick = 0;
  const listeners = [];
  const notify = () => listeners.forEach(f => { try { f(); } catch (e) { console.warn(e); } });

  // a sign-in coming back from GitHub or Google: the token is in the address fragment (never sent to any server)
  try {
    const m = /[#&]cs_auth=([a-f0-9]{64})/.exec(location.hash);
    if (m) { localStorage.setItem(TOKEN_KEY, m[1]); history.replaceState(null, '', location.pathname + location.search); }
    token = /^[a-f0-9]{64}$/.test(localStorage.getItem(TOKEN_KEY) || '') ? localStorage.getItem(TOKEN_KEY) : '';
  } catch (e) { token = ''; }

  async function call(method, path, body){
    const r = await fetch(server + path, {method, headers: {authorization: 'Bearer ' + token, ...(body ? {'content-type': 'application/json'} : {})},
      body: body ? JSON.stringify(body) : undefined, keepalive: path.endsWith('checkpoint') && body?.end});
    let data = {}; try { data = await r.json(); } catch (e) {}
    return {status: r.status, data};
  }
  function set(s, text = ''){ status = s; message = text; notify(); }

  /* ---------- the human check ---------- */
  let turnstileReady = null;
  function loadTurnstile(){
    if (turnstileReady) return turnstileReady;
    turnstileReady = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.onload = () => resolve(window.turnstile); s.onerror = () => { turnstileReady = null; reject(new Error('Turnstile did not load')); };
      document.head.appendChild(s);
    });
    return turnstileReady;
  }
  async function humanCheck(){
    const ts = await loadTurnstile();
    const box = $('turnstileBox');
    box.replaceChildren();
    return new Promise((resolve, reject) => {
      ts.render(box, {sitekey: window.COINSTACKER_TURNSTILE_SITEKEY, appearance: 'interaction-only', action: 'session',
        callback: t => resolve(t), 'error-callback': () => reject(new Error('Human check failed')), 'expired-callback': () => reject(new Error('Human check expired'))});
    });
  }

  /* ---------- sessions ---------- */
  async function start(){
    if (!signedIn || busy || VISIT_MODE || TEST_MODE) return;
    if (!Cloud.name) { set('needName', 'Pick a name to play ranked'); return; }
    busy = true; set('starting', 'Starting ranked play');
    try {
      const turnstile = await humanCheck();
      const r = await call('POST', '/s2/session/start', {turnstile, name: Cloud.name, slow: !!S.settings.slow});
      if (r.status === 401) { forget(); return; }
      if (r.status !== 200) { set('paused', r.data.error || 'Could not start ranked play'); return; }
      adopt(r.data.state);
      session = r.data.session; seq = 0; base = G.tick; pending = [];
      if (!!S.settings.slow !== G.slow) S.settings.slow = G.slow;
      set('playing');
    } catch (e) { set('paused', e.message || 'Could not reach the ranking server'); }
    finally { busy = false; }
  }
  // show the server's game: stack, tools, coins and all
  function adopt(state){
    G = state; shownG = null; Ranked.owns = true;
    struckBatches.length = 0;
    for (const b of G.batches) struckBatches.push({...b});
    lean = shownLean = 0;
    showStrikeCoin(G.face); renderCollection(); syncShine();
    document.querySelectorAll('[data-set="slow"]').forEach(i => { i.checked = G.slow; });
    ui(true);
  }
  const deltas = (entries, from) => { let at = from; return entries.map(([t, code, arg]) => { const d = t - at; at = t; return arg === undefined ? [d, code] : [d, code, arg]; }); };
  async function checkpoint(end = false){
    if (status !== 'playing' || busy) return;
    busy = true;
    const cut = G.tick, sent = pending.length, log = deltas(pending, base);
    try {
      const r = await call('POST', '/s2/session/checkpoint', {session, seq, ticks: cut - base, log, digest: CoinSim.digest(G), name: Cloud.name, end});
      if (r.status === 200) {
        const later = pending.slice(sent);
        if (r.data.state) {
          // the server's replay came out differently: its game wins. Inputs made since are played again on top of it.
          const now = G.tick, server = r.data.state;
          CoinSim.replay(server, deltas(later, cut), now - cut);
          adopt(server);
        }
        pending = later; base = cut; seq = r.data.seq;
        if (end) set('ended', 'Ranked play paused');
        notify();
      } else if (r.status === 401) forget();
      else if (r.status === 429) { /* too soon: the next round sends it */ }
      else if (r.status === 409 || r.status === 410) set('paused', r.data.error || 'Ranked play moved to another tab or window');
      else if (r.status === 422) set('paused', 'The server could not accept the last moves. Continue to pick up from your verified game');
    } catch (e) { /* offline: kept, and sent with the next one */ }
    finally { busy = false; }
  }
  setInterval(() => checkpoint(), EVERY);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) checkpoint();
    else if (status === 'ended' || (status === 'paused' && message.includes('expired'))) start();
  });
  addEventListener('pagehide', () => { if (status === 'playing') checkpoint(true); });

  /* ---------- sign-in ---------- */
  function signIn(provider){
    const back = location.origin + location.pathname + location.search;
    location.href = `${server}/auth/${provider}/start?return=${encodeURIComponent(back)}`;
  }
  function forget(){
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
    token = ''; signedIn = false;
    if (Ranked.owns) { location.reload(); return; }   // back to the guest game saved in this browser
    set('guest');
  }
  async function signOut(){
    if (status === 'playing') await checkpoint(true);
    try { await call('POST', '/auth/logout'); } catch (e) {}
    forget();
  }
  async function init(){
    if (!server || VISIT_MODE || TEST_MODE || !token) { set('guest'); return; }
    try {
      const me = await call('GET', '/auth/me');
      if (me.status !== 200) { if (me.status === 401) forget(); else set('paused', 'Could not reach the ranking server'); return; }
      signedIn = true;
      // tie this browser's Season 1 entry to the account, if it has one (the Season 1 board itself is closed)
      try { const old = localStorage.getItem('cs.rank.credential'); if (/^[a-f0-9]{64}$/.test(old || '')) call('POST', '/auth/link-s1', {credential: old}); } catch (e) {}
      start();
    } catch (e) { set('paused', 'Could not reach the ranking server'); }
  }

  return {
    owns: false,
    get status(){ return status; }, get message(){ return message; }, get signedIn(){ return signedIn; }, get token(){ return token; },
    onChange: f => listeners.push(f),
    init, start, signIn, signOut, checkpoint,
    // the game may run only while its moves can still be sent: never more than ~2 minutes ahead of the server
    canTick: () => !Ranked.owns || (status === 'playing' && G.tick - base < MAX_TICKS),
    record(code, arg){
      if (!Ranked.owns) return true;
      if (status !== 'playing' || pending.length >= MAX_ENTRIES) return false;
      if (G.tick === lastTickSeen) { if (++sameTick > PER_TICK) return false; } else { lastTickSeen = G.tick; sameTick = 1; }
      pending.push(arg === undefined ? [G.tick, code] : [G.tick, code, arg]);
      return true;
    }
  };
})();
Game.record = (code, arg) => Ranked.record(code, arg);
