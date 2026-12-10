'use strict';

const visitDialog = $('stackVisit');
const visitStage = $('visitStage');
const visitReturn = $('visitReturn');
let visitBusy = false;
let visitTrigger;
let cancelVisit = null;   // set while a visit is still loading, so the player can back out
const VISIT_TIMEOUT = 60000, VISIT_ART_WAIT = 6000;
const visitOriginMatches = origin => origin === location.origin || (location.protocol === 'file:' && origin === 'null');
const curtainTime = () => S.settings.reduce || prefersReduce ? 0 : 950;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function showRankTable(host, remote, kind, global){
  const rows = (remote.top || []).map(row => global ? row : {...row, snapshot:null});
  host.innerHTML = rankTable({...remote, top:rows}, kind);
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
  visitDialog.classList.remove('closed-curtain', 'curtain-used');
  visitDialog.showModal();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  visitDialog.classList.add('curtain-used', 'closed-curtain');

  const frame = document.createElement('iframe');
  frame.title = 'Read-only coin stack';
  const frameUrl = new URL(location.href);
  frameUrl.search = TEST_MODE ? '?visit=1&demo=1' : '?visit=1';
  frameUrl.hash = '';
  frame.src = frameUrl.href;
  let cancelled = false, stop;
  const stopped = new Promise(resolve => { stop = resolve; });
  const artLoaded = new Promise(resolve => frame.addEventListener('load', resolve, {once:true}));
  const send = () => frame.contentWindow?.postMessage({type:'stack-visit', snapshot:row.snapshot}, location.protocol === 'file:' ? '*' : location.origin);
  const ready = new Promise(resolve => {
    const timer = setTimeout(() => finish(false), VISIT_TIMEOUT);
    cancelVisit = () => { cancelled = true; finish(false); stop(); };
    function finish(ok){
      clearTimeout(timer);
      window.removeEventListener('message', onReady);
      resolve(ok);
    }
    function onReady(event){
      if (!visitOriginMatches(event.origin) || event.source !== frame.contentWindow) return;
      // the copy asks for the stack as soon as its scripts have run, without waiting for the pictures
      if (event.data === 'stack-listening') send();
      else if (event.data === 'stack-ready') finish(true);
    }
    window.addEventListener('message', onReady);
    frame.addEventListener('load', send, {once:true});
  });
  frame.style.visibility = 'hidden';
  await delay(curtainTime());
  visitStage.replaceChildren(frame);
  visitDialog.classList.remove('home-visible');
  visitDialog.classList.add('loading-visit');
  visitReturn.focus();
  const loaded = await ready;
  // give the pictures a moment before opening the curtain; on a slow line they fill in afterwards
  if (loaded) await Promise.race([artLoaded, delay(VISIT_ART_WAIT), stopped]);
  cancelVisit = null;
  visitDialog.classList.remove('loading-visit');
  if (cancelled){ visitBusy = false; return closeStackVisit(); }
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
const leaveVisit = () => cancelVisit ? cancelVisit() : closeStackVisit();
visitReturn.addEventListener('click', leaveVisit);
visitDialog.addEventListener('cancel', event => { event.preventDefault(); leaveVisit(); });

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
  // main.js comes after this file, so ask only once every script has run
  document.addEventListener('DOMContentLoaded', () => {
    if (window.parent !== window) window.parent.postMessage('stack-listening', location.protocol === 'file:' ? '*' : location.origin);
  }, {once:true});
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
      S.rebuild = Object.fromEntries(UPGRADES.filter(u => !u.placeholder && Number.isInteger(state.rebuild?.[u.id]) && state.rebuild[u.id] > 0)
        .map(u => [u.id, Math.min(state.rebuild[u.id], u.max)]));
      S.collection = Object.fromEntries(WORLD_COINS.flatMap((_,i) => {
        const n = Math.floor(bounded(state.collection?.[i]));
        return n ? [[i,n]] : [];
      }));
      S.cd = Object.fromEntries(UPGRADES.filter(u => u.cd && Number.isFinite(state.cd?.[u.id])).map(u => [u.id, bounded(state.cd[u.id], Date.now() + u.cd * 1000)]));
      S.claimed = Object.fromEntries(ACH.filter(a=>state.claimed?.[a.id] === true).map(a=>[a.id,true]));
      for (const [key,stat] of [['runs','stack'],['coinRuns','coins']]){
        S[key] = (Array.isArray(state[key]) ? state[key].slice(0,5) : [])
          .filter(r=>Number.isFinite(r?.[stat]) && Number.isFinite(r.at))
          .map(r=>({[stat]:bounded(r[stat]),at:bounded(r.at,Date.now())}));
      }
      document.querySelectorAll('[data-set]').forEach(input => { input.checked = !!S.settings[input.dataset.set]; });
      renderCollection();
      for (const batch of (Array.isArray(batches) ? batches.slice(-1500) : [])){
        if (Number.isInteger(batch?.type) && WORLD_COINS[batch.type] && Number.isFinite(batch.first) &&
            Number.isFinite(batch.end) && batch.first >= 0 && batch.end > batch.first && batch.end <= Math.ceil(S.stack)) struckBatches.push(batch);
      }
    }
  } catch (error) { console.warn('Saved run could not be loaded', error); }
  function saveRun(){
    if (window.leavingAccount) return;   // another browser's save is about to be loaded over this one
    try { localStorage.setItem(RUN_SAVE_KEY, JSON.stringify({state:S, batches:struckBatches.slice(-1500)})); }
    catch { /* Storage may be unavailable in private mode. */ }
  }
  setInterval(saveRun, 10000);
  addEventListener('pagehide', saveRun);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });
}
