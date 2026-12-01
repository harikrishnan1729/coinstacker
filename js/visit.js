'use strict';

function publicStack(){
  const owned = Object.fromEntries(UPGRADES.filter(u => !u.placeholder && own(u.id) > 0)
    .map(u => [u.id, Math.min(own(u.id), u.max)]));
  return {stack: Math.floor(S.stack), coins: Math.floor(S.coins),
    earnedRun: Math.floor(S.earnedRun), ingots: S.ingots, owned,
    batches: struckBatches.slice(-24), collection:S.collection};
}

const visitDialog = $('stackVisit');
const visitStage = $('visitStage');
const visitReturn = $('visitReturn');
let visitBusy = false;
let visitTrigger;
const curtainTime = () => S.settings.reduce || prefersReduce ? 0 : 430;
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
  visitStage.textContent = 'Opening stack…';
  trigger.closest('dialog')?.close();
  visitDialog.classList.remove('closed-curtain');
  visitDialog.showModal();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  visitDialog.classList.add('closed-curtain');

  const frame = document.createElement('iframe');
  frame.title = 'Read-only coin stack';
  frame.src = location.pathname + '?visit=1' + (TEST_MODE ? '&demo=1' : '');
  const ready = new Promise(resolve => {
    const timer = setTimeout(() => finish(false), 12000);
    function finish(ok){
      clearTimeout(timer);
      window.removeEventListener('message', onReady);
      resolve(ok);
    }
    function onReady(event){
      if (event.origin === location.origin && event.source === frame.contentWindow && event.data === 'stack-ready') finish(true);
    }
    window.addEventListener('message', onReady);
    frame.addEventListener('load', () => {
      frame.contentWindow.postMessage({type:'stack-visit', snapshot:row.snapshot}, location.origin);
    }, {once:true});
  });
  frame.style.visibility = 'hidden';
  visitStage.replaceChildren(frame);
  const [loaded] = await Promise.all([ready, delay(curtainTime())]);
  if (loaded) frame.style.visibility = '';
  else visitStage.textContent = 'This stack could not load. Return to your stack to try again.';
  visitDialog.classList.remove('closed-curtain');
  visitBusy = false;
  visitReturn.focus();
}

async function closeStackVisit(){
  if (!visitDialog.open || visitBusy) return;
  visitBusy = true;
  visitDialog.classList.add('closed-curtain');
  await delay(curtainTime());
  visitDialog.close();
  visitStage.replaceChildren();
  visitDialog.classList.remove('closed-curtain');
  visitBusy = false;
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
    if (window.parent === window || event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'stack-visit') return;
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
    window.parent.postMessage('stack-ready', location.origin);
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
      const settings = S.settings;
      for (const key of Object.keys(S)) if (Object.hasOwn(state, key)) S[key] = state[key];
      S.settings = {...settings, ...state.settings};
      // saves from before the tool upgrades became arrows, and before the enhancements left the store
      for (const [key, count] of Object.entries(S.owned || {})){
        const m = /^(\w+)_x\d$/.exec(key);
        if (m && count) S.owned[m[1] + '_up'] = (S.owned[m[1] + '_up'] || 0) + 1;
        if (m || !Object.hasOwn(U, key) || U[key].placeholder) delete S.owned[key];
      }
      document.querySelectorAll('[data-set]').forEach(input => { input.checked = !!S.settings[input.dataset.set]; });
      renderCollection();
      for (const batch of (Array.isArray(batches) ? batches : [])){
        if (Number.isInteger(batch.type) && WORLD_COINS[batch.type] && Number.isFinite(batch.first) &&
            Number.isFinite(batch.end) && batch.first >= 0 && batch.end > batch.first) struckBatches.push(batch);
      }
    }
  } catch (error) { console.warn('Saved run could not be loaded', error); }
  function saveRun(){
    try { localStorage.setItem(RUN_SAVE_KEY, JSON.stringify({state:S, batches:struckBatches.slice(-1500)})); }
    catch { /* Storage may be unavailable in private mode. */ }
  }
  setInterval(saveRun, 10000);
  addEventListener('pagehide', saveRun);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });
}
