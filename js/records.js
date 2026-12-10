'use strict';
/* Melt down, panes, achievements and leaderboards */

/* ---------- melt down (prestige) ---------- */
$('meltBtn').addEventListener('click', () => {
  const g = ingotsFor();
  $('meltText').textContent = `You get ${g} ${g === 1 ? 'ingot' : 'ingots'}, each adding ${INGOT_BONUS*100}% to everything you earn for good. Coins, the stack and every upgrade go back to zero.`;
  $('melt').showModal();
});
$('meltConfirm').addEventListener('click', () => {
  const g = ingotsFor(); if (!g) return;
  S.coinRuns.push({coins: Math.floor(S.earnedRun), at: Date.now()}); S.coinRuns.sort((a,b) => b.coins - a.coins); S.coinRuns = S.coinRuns.slice(0,5);
  rankAction('melt'); endMagic();
  S.ingots += g; S.meltdowns++; S.coins = 0; S.earnedRun = 0; S.stack = 0; struckBatches.length = 0; S.owned = {}; S.rebuild = {}; lean = 0; showStrikeCoin(rollCoin());
  collapse = null;
  $('melt').close(); clink(300, .2, 1.5, .6); announce(`Melted down for ${g} ingots`);
  ui(true);
});

/* ---------- panes and records ---------- */
const paneButtons = [...document.querySelectorAll('[data-pane]')];
for (const button of paneButtons) button.addEventListener('click', () => {
  document.querySelector('.play').dataset.view = button.dataset.pane;
  for (const other of paneButtons) other.setAttribute('aria-pressed', String(other === button));
});
const recordCards = [...document.querySelectorAll('#records .card')];
function showRecordView(){
  recordCards.forEach((card, i) => { card.hidden = i !== Number($('recordView').value); });
}
$('recordView').addEventListener('change', showRecordView);
$('recordsBtn').addEventListener('click', () => { showRecordView(); $('records').showModal(); renderLb(); if (Cloud.endpoint && Cloud.name) submitRating(); });
let achievementPage = 0;
const achievementsPerPage = 2;
const achievementPages = Math.ceil(ACH.length / achievementsPerPage);
function changeAchievementPage(step){
  achievementPage = Math.max(0, Math.min(achievementPages - 1, achievementPage + step));
  renderAch();
}
$('achPrev').addEventListener('click', () => changeAchievementPage(-1));
$('achNext').addEventListener('click', () => changeAchievementPage(1));

/* The ranking as a table: rank, player, country, score. Numbers use a tabular font so the columns line up. */
const esc = t => String(t).replace(/[<>&"]/g, '');
const LB_HEAD = {rating:'Rating', stack:'Highest stack', coins:'Coins earned'};
// a player's level comes from their highest stack (or, for older entries, the stack they last published)
function levelCell(r){
  const coins = r.highest ?? r.snapshot?.stack;
  if (!Number.isFinite(coins)) return '<span class="none">–</span>';
  const {level, name} = altitudeLevelFor(coins);
  return `<b>${level}</b> <span>${esc(name)}</span>`;
}
// first and second place wear a trophy instead of their number
const TROPHIES = {1:['trophy-gold','1st place'], 2:['trophy-silver','2nd place']};
const rankMark = rank => TROPHIES[rank] ? `<img class="trophy" src="assets/icons/${TROPHIES[rank][0]}.webp" alt="${TROPHIES[rank][1]}" title="${TROPHIES[rank][1]}" width="26" height="26">` : rank;
// "N players worldwide" and "N online now": built in one place so the live refresh can patch them without redrawing the table
function rankSummary(remote){
  if (!remote.total) return '';
  const online = Number.isFinite(remote.online) ? `<span class="rank-online"><i></i>${remote.online.toLocaleString('en-US')} online now</span>` : '';
  return `<p class="rank-you">${remote.you ? `You are ranked <b>#${remote.you.rank.toLocaleString('en-US')}</b> of ` : ''}${remote.total.toLocaleString('en-US')} ${remote.total === 1 ? 'player' : 'players'} worldwide</p>${online}`;
}
function patchSummary(host, remote){
  const box = host.querySelector('.rank-summary'), html = rankSummary(remote);
  if (box && html && box.innerHTML !== html) box.innerHTML = html;
}
function rankTable(remote, kind){
  const fmtV = v => kind === 'rating' ? Math.round(v).toLocaleString('en-US') : fmt(v);
  const row = (r, index) => `<tr data-key="${esc(r.name)}" class="${r.me ? 'me' : ''} ${r.rank <= 3 ? 'top' + r.rank : ''}"><td class="rk">${rankMark(r.rank)}</td><td class="nm">${esc(r.name)}${r.online ? '<i class="online" title="Online now" role="img" aria-label="Online"></i>' : ''}${r.me ? ' <small>you</small>' : ''}</td><td class="cc">${esc(r.country || '')}</td><td class="lv">${levelCell(r)}</td><td class="sc">${fmtV(r.value)}</td><td>${!r.me && r.snapshot && index >= 0 ? '<button class="btn visit-link" type="button" data-visit="' + index + '">Visit</button>' : ''}</td></tr>`;
  const top = remote.top || [];
  const out = remote.you && !top.some(r => r.me) ? `<tr class="gap"><td colspan="6">&middot;&middot;&middot;</td></tr>` + row(remote.you, -1) : '';
  const count = rankSummary(remote) ? `<div class="rank-summary">${rankSummary(remote)}</div>` : '';
  return count + `<div class="rank-wrap"><table class="rank-table"><thead><tr><th class="rk">#</th><th>Player</th><th class="cc">Country</th><th class="lv">Level</th><th class="sc">${LB_HEAD[kind]}</th><th scope="col">Stack</th></tr></thead><tbody>${top.map(row).join('') + out}</tbody></table></div>`;
}
let lbKind = 'rating';
document.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => {
  const list = b.parentElement.querySelectorAll('button');
  list.forEach(x => x.setAttribute('aria-selected', x === b));
  lbKind = b.dataset.kind;
  renderLb();
}));
async function renderLb(){
  const remote = await Cloud.leaderboard(lbKind);
  const el = $('lb');
  const mins = Math.max(0, S.time / 60);
  $('rankFormula').innerHTML = `Your rating <b class="num">${myRating().toLocaleString('en-US')}</b> = 100·log(coins) + 80·log(coins per minute) + 25·log(best stack). Earn more, and earn it faster.`;
  if (document.activeElement !== $('playerName')) $('playerName').value = Cloud.name;
  const title = 'Global rankings are not connected yet';
  const local = lbKind === 'rating'
    ? [`<li><span>This device</span><span class="num">${myRating().toLocaleString('en-US')}</span></li>`]
    : lbKind === 'stack'
    ? S.runs.map(r => `<li><span>${new Date(r.at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span><span class="num">${fmt(r.stack)}</span></li>`)
    : S.coinRuns.concat([{coins:Math.floor(S.earnedRun), at:Date.now(), current:true}]).sort((a,b) => b.coins - a.coins).slice(0,5)
        .map(r => `<li><span>${r.current ? 'This run' : new Date(r.at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span><span class="num">${fmt(r.coins)}</span></li>`);
  if (remote) { showRankTable(el, remote, lbKind, true); return; }
  el.innerHTML = `<div class="empty-state"><b>${title}</b>Rankings appear here once the game has a server. Your best ${lbKind === 'stack' ? 'stacks' : 'runs'} from this session are below</div>
    <ol class="runs">${local.length ? local.join('') : '<li class="none">Nothing yet. A stack is recorded when it topples</li>'}</ol>`;
}
function renderStats(){
  const owned = Object.values(S.owned).reduce((a,b) => a+b, 0);
  const rows = [['Highest stack', fmt(S.bestStack)], ['Coins earned', fmt(S.earnedAll)], ['Upgrades owned', owned], ['Melt downs', S.meltdowns], ['Ingots', S.ingots], ['Time played', fmtTime(S.time)]];
  $('stats').innerHTML = rows.map(([k,v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}
function renderAch(){
  const start = achievementPage * achievementsPerPage;
  $('achPage').textContent = `${achievementPage + 1} / ${achievementPages}`;
  $('achPrev').disabled = achievementPage === 0;
  $('achNext').disabled = achievementPage === achievementPages - 1;
  $('ach').innerHTML = ACH.slice(start, start + achievementsPerPage).map(a => {
    const v = Math.min(a.target, a.val(S)), done = S.claimed[a.id], ready = v >= a.target && !done;
    return `<li class="${ready ? 'ready' : ''}">
      <div><span class="t">${a.name}</span> <span class="d">· ${a.desc}</span></div>
      <div class="act">${done ? '<span class="done">Claimed</span>' : `<button class="btn" type="button" data-claim="${a.id}" ${ready ? '' : 'disabled'} aria-label="Claim ${fmt(a.reward)} coins for ${a.name}">Claim ${fmt(a.reward)}</button>`}</div>
      <div class="prog"><span class="track" role="progressbar" aria-label="${a.name} progress" aria-valuemin="0" aria-valuemax="${a.target}" aria-valuenow="${Math.floor(v)}"><i style="transform:scaleX(${v/a.target})"></i></span><span class="pn">${fmt(v)} / ${fmt(a.target)}</span></div>
    </li>`;
  }).join('');
}
$('ach').addEventListener('click', e => {
  const b = e.target.closest('[data-claim]'); if (!b) return;
  if (VISIT_MODE) return;
  const a = ACH.find(x => x.id === b.dataset.claim);
  if (!a || S.claimed[a.id] || a.val(S) < a.target) return;
  S.claimed[a.id] = true; S.coins += a.reward;
  clink(1320, .16, 2.4, .3); setTimeout(() => clink(1760, .12, 2.4, .3), 90);
  announce(`Claimed ${fmt(a.reward)} coins for ${a.name}`);
  renderAch(); ui(true);
});

if ($('rankMe')) $('rankMe').addEventListener('submit', e => {
  e.preventDefault();
  Cloud.name = $('playerName').value.trim().replace(/[<>&]/g, '').slice(0, 16);
  submitRating(); renderLb();
});
/* Send the rating to the server now and then, and when the Records window opens */
const rankedQueue = [];
let rankedPending, rankedBusy = false, rankedNext = 0, rankedFails = 0;
function rankAction(action){
  if (VISIT_MODE || TEST_MODE || !Cloud.name) return;
  const last = rankedQueue.length - 1;
  if (action === 1 && typeof rankedQueue[last] === 'number' && rankedQueue[last] < 240) rankedQueue[last]++;
  else if (rankedQueue.length < 512) rankedQueue.push(action);
}
// The server's fair-play check: a warning first, then a seven-day suspension from the ranking
function fairPlay(text){
  $('fairPlayText').textContent = text;
  if (!$('fairPlay').open && !document.querySelector('dialog[open]')) $('fairPlay').showModal();
}
async function submitRating(){
  if (window.leavingAccount || VISIT_MODE || TEST_MODE || rankedBusy || Date.now() < rankedNext || !Cloud.endpoint || !Cloud.name || !Cloud.credential) return;
  if (document.hidden && !rankedPending && !rankedQueue.length) return;   // nothing new to report
  rankedBusy = true;
  try {
    if (!rankedPending) rankedPending = {revision:Number(localStorage.getItem('cs.rank.rev')) || 0,
      batch:crypto.randomUUID(), name:Cloud.name, actions:rankedQueue.splice(0,128), ref:localStorage.getItem('cs.ref') || undefined};
    const response = await fetch(Cloud.endpoint+'/rank/actions',{method:'POST',headers:{
      Authorization:'Bearer '+Cloud.credential,'Content-Type':'application/json'},body:JSON.stringify(rankedPending)});
    // the server takes one batch every 25 s; after errors wait longer each time, up to 5 minutes
    rankedFails = response.ok || response.status === 409 || response.status === 429 ? 0 : rankedFails + 1;
    rankedNext = Date.now() + Math.min(300000, 28000 * 2 ** rankedFails);
    if (response.status === 403){   // suspended: stop reporting until the server's date
      const ban = await response.json().catch(() => ({}));
      const until = Number.isFinite(ban.until) ? ban.until : Date.now() + 864e5;
      rankedPending = null; rankedQueue.length = 0; rankedNext = until;
      fairPlay(`Automated clicking was detected, so your ranking is suspended until ${new Date(until).toLocaleString()}. You can keep playing; nothing you do counts on the global ranking until then.`);
      return;
    }
    if ([400, 413, 415].includes(response.status)) rankedPending = null;   // never valid: drop it so later play still counts
    if (response.ok || response.status === 409){
      const ack = await response.json();
      if (typeof ack.warning === 'string') fairPlay(ack.warning);
      if (Number.isFinite(ack.boostLeft)) localStorage.setItem('cs.boost', ack.boostLeft ? Date.now() + ack.boostLeft : 0);
      if (Number.isSafeInteger(ack.revision)){
        localStorage.setItem('cs.rank.rev',String(ack.revision));
        rankedPending = null; // A concurrent session may already have advanced past this batch.
      }
    }
  } catch { rankedNext = Date.now() + Math.min(300000, 28000 * 2 ** ++rankedFails); /* Retry an unacknowledged batch with the same identifier. */ }
  finally { rankedBusy=false; }
}
setInterval(submitRating,5000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)submitRating();});

/* Globe button: straight to the Rating tab. First visit asks for a name. */

/* Live board: while the ranking window is open, refetch every 15 seconds and slide the rows to their new places. */
let rankPage = 1, liveBusy = false;
function animateRows(host, update){
  const wrap = host.querySelector('.rank-wrap'), scroll = wrap ? wrap.scrollTop : 0;
  const before = new Map([...host.querySelectorAll('tr[data-key]')].map(tr => [tr.dataset.key, {top: tr.getBoundingClientRect().top, score: tr.querySelector('.sc')?.textContent, rank: tr.querySelector('.rk')?.textContent}]));
  update();
  const after = host.querySelector('.rank-wrap'); if (after) after.scrollTop = scroll;
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const moving = [];
  for (const tr of host.querySelectorAll('tr[data-key]')){
    const old = before.get(tr.dataset.key), top = tr.getBoundingClientRect().top;
    if (!old){ tr.style.opacity = '0'; moving.push([tr, 0, true]); continue; }
    if (Math.abs(old.top - top) > 1){ tr.style.transform = `translateY(${old.top - top}px)`; tr.style.position = 'relative'; tr.style.zIndex = '2'; moving.push([tr, 0, false]); }
    if (old.score !== tr.querySelector('.sc')?.textContent){ tr.classList.remove('bump'); void tr.offsetWidth; tr.classList.add('bump'); }
  }
  void host.offsetWidth;
  requestAnimationFrame(() => { for (const [tr,, fresh] of moving){
    tr.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1), opacity .5s'; tr.style.transform = ''; if (fresh) tr.style.opacity = '';
    setTimeout(() => { tr.style.transition = tr.style.position = tr.style.zIndex = ''; }, 800); } });
}
async function liveRefresh(){
  if (liveBusy || document.hidden || !$('rankDlg').open) return;
  const host = $('rankList').querySelector('.rank-table') ? $('rankList') : $('lb').querySelector('.rank-table') ? $('lb') : null;
  if (!host) return;
  liveBusy = true;
  try {
    const onList = host === $('rankList'), kind = onList ? 'rating' : lbKind;
    const remote = await Cloud.leaderboard(kind, onList ? rankPage : 1);
    if (remote?.top?.length && $('rankDlg').open){
      if (onList) animateRows($('rankList'), () => {
        const pager = $('rankList').querySelector('.rank-pages');
        showRankTable($('rankList'), remote, 'rating', true);
        if (pager) $('rankList').appendChild(pager);
      });
      else patchSummary(host, remote);   // other tabs: just the player and online counts
    }
  } catch {}
  liveBusy = false;
}
setInterval(liveRefresh, 8000);
let rankRequest = 0;   // only the latest tab click may fill the list
async function openRanking(page = 1){
  const request = ++rankRequest; rankPage = page;
  $('rankList').innerHTML = '<p>Loading</p>';
  if (!$('rankDlg').open) $('rankDlg').showModal();
  await submitRating();
  if (request !== rankRequest) return;
  const remote = await Cloud.leaderboard('rating', page);
  if (request !== rankRequest) return;
  const mine = `<li class="me"><span>${esc(Cloud.name || 'You')} (this device)</span><span class="num">${myRating().toLocaleString('en-US')}</span></li>`;
  if (!remote){
    $('rankList').innerHTML = `<div class="empty-state"><b>Global rankings are not connected yet</b>The list appears here once the game has a server.</div><ol class="runs">${mine}</ol>`;
    return;
  }
  if (remote.top?.length) showRankTable($('rankList'), remote, 'rating', true);
  else $('rankList').textContent = 'No ranked stacks yet.';
  if (remote.pages > 1){   // a hundred players a page
    const pager = document.createElement('nav');
    pager.className = 'rank-pages'; pager.setAttribute('aria-label', 'Ranking pages');
    const step = (label, to) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn'; b.textContent = label; b.disabled = to < 1 || to > remote.pages;
      b.addEventListener('click', () => openRanking(to));
      return b;
    };
    const at = document.createElement('span');
    at.textContent = `Page ${remote.page} of ${remote.pages}`;
    pager.append(step('Previous', remote.page - 1), at, step('Next', remote.page + 1));
    $('rankList').appendChild(pager);
  }
}
try {
$('rankBtn').addEventListener('click', () => openRanking(1));
$('welcomeForm').addEventListener('submit', () => {
  const name = $('welcomeName').value.trim().replace(/[<>&]/g, '').slice(0, 16);
  if (!name) return;
  Cloud.name = name; submitRating();
});
$('welcome').addEventListener('cancel', e => e.preventDefault());   // a name is needed first
if (!VISIT_MODE && !Cloud.name) $('welcome').showModal();
} catch (e) { console.warn('ranking setup skipped', e); }   // never let this stop the game from starting
