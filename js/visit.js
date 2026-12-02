'use strict';

const visitDialog = $('stackVisit');
const visitStage = $('visitStage');
const visitReturn = $('visitReturn');
let visitBusy = false;
let visitTrigger;
const visitOriginMatches = origin => origin === location.origin || (location.protocol === 'file:' && origin === 'null');
const curtainTime = () => S.settings.reduce || prefersReduce ? 0 : 950;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function showRankTable(host, remote, kind, global, scope){
  const rows = (remote.top || []).map(row => global ? row : {...row, snapshot:null});
  host.replaceChildren(rankTable({...remote, top:rows}, kind, scope));
  host.querySelectorAll('[data-visit]').forEach(button => {
    button.addEventListener('click', () => openStackVisit(rows[Number(button.dataset.visit)], button));
  });
}

async function openStackVisit(row, trigger){
  if (!row?.snapshot || visitBusy || visitDialog.open) return;
  visitBusy = true;
  visitTrigger = trigger;
  $('visitTitle').textContent = row.name + "'s coin stack";
  $('curtainKicker').textContent = 'Visiting'; $('curtainName').textContent = row.name;
  visitStage.replaceChildren();
  visitDialog.classList.add('home-visible');
  trigger.closest('dialog')?.close();
  visitDialog.classList.remove('closed-curtain');
  visitDialog.showModal();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  visitDialog.classList.add('closed-curtain');

  const frame = document.createElement('iframe');
  frame.title = 'Read-only coin stack';
  const frameUrl = new URL(location.href);
  frameUrl.search = TEST_MODE ? '?visit=1&demo=1' : '?visit=1';
  frameUrl.hash = '';
  frame.src = frameUrl.href;
  const ready = new Promise(resolve => {
    const timer = setTimeout(() => finish(false), 12000);
    function finish(ok){
      clearTimeout(timer);
      window.removeEventListener('message', onReady);
      resolve(ok);
    }
    function onReady(event){
      if (visitOriginMatches(event.origin) && event.source === frame.contentWindow && event.data === 'stack-ready') finish(true);
    }
    window.addEventListener('message', onReady);
    frame.addEventListener('load', () => {
      frame.contentWindow.postMessage({type:'stack-visit', snapshot:row.snapshot}, location.protocol === 'file:' ? '*' : location.origin);
    }, {once:true});
  });
  frame.style.visibility = 'hidden';
  await delay(curtainTime());
  visitStage.replaceChildren(frame);
  visitDialog.classList.remove('home-visible');
  const loaded = await ready;
  if (loaded) frame.style.visibility = '';
  else visitStage.textContent = 'This stack could not load. Return to your stack to try again.';
  visitDialog.classList.remove('closed-curtain');
  await delay(curtainTime());
  visitBusy = false;
  visitReturn.focus();
}

async function closeStackVisit(){
  if (!visitDialog.open || visitBusy) return;
  $('curtainKicker').textContent = 'Returning to'; $('curtainName').textContent = 'Your stack';
  visitBusy = true;
  visitDialog.classList.add('closed-curtain');
  await delay(curtainTime());
  visitDialog.classList.add('home-visible');
  visitStage.replaceChildren();
  visitDialog.classList.remove('closed-curtain');
  await delay(curtainTime());
  visitBusy = false;
  visitDialog.close();
  (visitTrigger?.closest('#records') ? $('recordsBtn') : $('rankBtn')).focus();
}
visitReturn.addEventListener('click', closeStackVisit);
visitDialog.addEventListener('cancel', event => { event.preventDefault(); closeStackVisit(); });

if (VISIT_MODE){
  document.body.classList.add('visit-mode');
  document.querySelector('.top-right').inert = true;
  $('coin').disabled = true;
  $('meltBtn').disabled = true;
  for (const item of $('collectionList').querySelectorAll('button')) item.disabled = true;
  const receiveStack = event => {
    if (window.parent === window || !visitOriginMatches(event.origin) || event.source !== window.parent || event.data?.type !== 'stack-visit') return;
    const {snapshot} = event.data;
    for (const key of ['stack','coins','earnedRun','ingots']){
      if (Number.isFinite(snapshot?.[key])) S[key] = Math.max(0, Math.min(1e21, snapshot[key]));
    }
    S.owned = Object.fromEntries(UPGRADES.filter(u => !u.placeholder && Number.isInteger(snapshot?.owned?.[u.id]))
      .map(u => [u.id, Math.max(0, Math.min(u.max, snapshot.owned[u.id]))]));
    for (const batch of (Array.isArray(snapshot?.batches) ? snapshot.batches.slice(-24) : [])){
      if (Number.isInteger(batch?.type) && WORLD_COINS[batch.type] && Number.isInteger(batch.first) && Number.isInteger(batch.end) &&
          batch.first >= 0 && batch.end > batch.first && batch.end <= S.stack) struckBatches.push(batch);
    }
    struckBatches.sort((a, b) => a.first - b.first);
    for (let i = 0; i < WORLD_COINS.length; i++){
      const count = snapshot?.collection?.[i];
      if (Number.isInteger(count) && count > 0) S.collection[i] = count;
    }
    S.bestStack = S.stack;
    S.settings.music = false;
    showStrikeCoin(rollCoin());
    renderCollection();
    positionCamera(stackCameraTarget());
    ui(true);
    for (const tile of Object.values(tiles)){
      tile.el.disabled = true;
      if (tile.upgrade) tile.upgrade.el.disabled = true;
    }
    window.removeEventListener('message', receiveStack);
    window.parent.postMessage('stack-ready', location.protocol === 'file:' ? '*' : location.origin);
  };
  window.addEventListener('message', receiveStack);
}

const RUN_SAVE_KEY = 'cs.run.v1';
function restoreRun(){
  if (TEST_MODE || VISIT_MODE) return;
  try {
    const saved = JSON.parse(localStorage.getItem(RUN_SAVE_KEY));
    if (saved?.state){
      const {state, batches} = saved;
      const bounded = (value, max = 1e21) => Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
      for (const key of Object.keys(S)){
        if (typeof S[key] === 'number') S[key] = bounded(state[key]);
      }
      S.muted = state.muted === true;
      for (const key of Object.keys(S.settings)){
        if (typeof state.settings?.[key] === 'boolean') S.settings[key] = state.settings[key];
      }
      const owned = {...state.owned};
      for (const [key, count] of Object.entries(owned)){
        const legacy = /^(\w+)_x\d$/.exec(key);
        if (legacy && Number.isInteger(count) && count > 0){
          const id = legacy[1] + '_up';
          owned[id] = bounded(owned[id]) + 1;
        }
      }
      S.owned = Object.fromEntries(UPGRADES.filter(u => !u.placeholder && Number.isInteger(owned[u.id]) && owned[u.id] > 0)
        .map(u => [u.id, Math.min(owned[u.id],u.max)]));
      S.collection = Object.fromEntries(WORLD_COINS.flatMap((_,i) => {
        const n = Math.floor(bounded(state.collection?.[i]));
        return n ? [[i,n]] : [];
      }));
      S.claimed = Object.fromEntries(ACH.filter(a=>state.claimed?.[a.id] === true).map(a=>[a.id,true]));
      for (const [key,stat] of [['runs','stack'],['coinRuns','coins']]){
        S[key] = (Array.isArray(state[key]) ? state[key].slice(0,5) : [])
          .filter(r=>Number.isFinite(r?.[stat]) && Number.isFinite(r.at))
          .map(r=>({[stat]:bounded(r[stat]),at:bounded(r.at,Date.now())}));
      }
      // Saves from this version also keep the whole game as the rules see it (ticks, luck, lean, the shining coin's
      // timing). Older saves have only the fields above; their time played becomes ticks.
      const sim = saved.sim;
      if (sim && typeof sim === 'object' && Number.isSafeInteger(sim.tick) && sim.tick >= 0 && Number.isInteger(sim.rng)){
        const fresh = CoinSim.create({});
        for (const key of ['tick', 'rng', 'lean', 'face', 'graceUntil', 'rushUntil', 'touchUntil', 'shineNext', 'shineUntil', 'shineRoll'])
          if (Number.isFinite(sim[key])) G[key] = sim[key];
        G.clickTicks = Array.isArray(sim.clickTicks) ? sim.clickTicks.filter(Number.isSafeInteger).slice(-8) : [];
        G.batches = Array.isArray(sim.batches) ? sim.batches.filter(b => Number.isInteger(b?.first) && Number.isInteger(b.end) && Number.isInteger(b.type)).slice(-24) : [];
        if (!CoinSim.COIN_UNLOCK.hasOwnProperty(G.face) || CoinSim.RETIRED.has(G.face)) G.face = fresh.face;
      } else {
        G.tick = Math.floor(bounded(state.time, 1e9) * CoinSim.TICKS_PER_SECOND);
        G.shineNext += G.tick;
      }
      G.slow = !!S.settings.slow;
      document.querySelectorAll('[data-set]').forEach(input => { input.checked = !!S.settings[input.dataset.set]; });
      renderCollection();
      for (const batch of (Array.isArray(batches) ? batches.slice(-1500) : [])){
        if (Number.isInteger(batch?.type) && WORLD_COINS[batch.type] && Number.isFinite(batch.first) &&
            Number.isFinite(batch.end) && batch.first >= 0 && batch.end > batch.first && batch.end <= Math.ceil(S.stack)) struckBatches.push(batch);
      }
    }
  } catch (error) { console.warn('Saved run could not be loaded', error); }
  // Only a game that has moved since the last save is saved, so a second copy left open in a background tab (whose
  // game stands still) can never write its older game over this one.
  let savedTick = G.tick, savedSettings = JSON.stringify([S.settings, S.muted]);
  function saveRun(){
    const settings = JSON.stringify([S.settings, S.muted]);
    if (G.tick === savedTick && settings === savedSettings) return;
    savedTick = G.tick; savedSettings = settings;
    try {
      if (typeof Ranked !== 'undefined' && Ranked.owns){
        // a ranked game lives on the server: only this browser's settings and records are saved, and the guest run
        // already in the save is left exactly as it was, ready for when you sign out
        const saved = JSON.parse(localStorage.getItem(RUN_SAVE_KEY)) || {state:{}};
        saved.state = {...saved.state, settings:S.settings, muted:S.muted, runs:S.runs, coinRuns:S.coinRuns};
        localStorage.setItem(RUN_SAVE_KEY, JSON.stringify(saved));
        return;
      }
      localStorage.setItem(RUN_SAVE_KEY, JSON.stringify({state:S, sim:G, batches:struckBatches.slice(-1500)}));
    }
    catch { /* Storage may be unavailable in private mode. */ }
  }
  setInterval(saveRun, 10000);
  addEventListener('pagehide', saveRun);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });
}
