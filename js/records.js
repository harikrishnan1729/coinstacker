'use strict';
/* Melt down, panes, achievements and leaderboards */

/* ---------- melt down (prestige) ---------- */
$('meltBtn').addEventListener('click', () => {
  const g = ingotsFor();
  $('meltText').textContent = `You get ${g} ${g === 1 ? 'ingot' : 'ingots'}, each adding ${INGOT_BONUS*100}% to everything you earn for good. Coins, the stack and every upgrade go back to zero.`;
  $('melt').showModal();
});
$('meltConfirm').addEventListener('click', () => {
  const g = ingotsFor(), runCoins = Math.floor(S.earnedRun); if (!g) return;
  if (!Game.act('m')) return;
  S.coinRuns.push({coins: runCoins, at: Date.now()}); S.coinRuns.sort((a,b) => b.coins - a.coins); S.coinRuns = S.coinRuns.slice(0,5);
  struckBatches.length = 0; lean = 0; showStrikeCoin(G.face);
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
$('recordsBtn').addEventListener('click', () => { showRecordView(); $('records').showModal(); renderLb(); });
let achievementPage = 0;
const achievementsPerPage = 2;
const achievementPages = Math.ceil(ACH.length / achievementsPerPage);
function changeAchievementPage(step){
  achievementPage = Math.max(0, Math.min(achievementPages - 1, achievementPage + step));
  renderAch();
}
$('achPrev').addEventListener('click', () => changeAchievementPage(-1));
$('achNext').addEventListener('click', () => changeAchievementPage(1));

/* The ranking as a table: rank, player, country, level, score. Numbers use a tabular font so the columns line up.
   Built from DOM nodes with textContent only: a player's name can never become markup. */
const LB_HEAD = {rating:'Rating', stack:'Highest stack', coins:'Coins earned'};
const SEASON_NOTES = {
  s2: 'Season 2 · every score here was replayed and checked by the server.',
  s1: 'Season 1 has ended. Final standings, kept as they were.',
  legacy: 'Standings from before the verified seasons. Scores were reported by players’ browsers and are not verified.'
};
function el(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
// a player's level comes from their highest stack (or, for older entries, the stack they last published)
function levelCell(r){
  const td = el('td', 'lv'), coins = r.highest ?? r.snapshot?.stack;
  if (!Number.isFinite(coins)) { td.append(el('span', 'none', '–')); return td; }
  const {level, name} = altitudeLevelFor(coins);
  td.append(el('b', '', String(level)), ' ', el('span', '', name));
  return td;
}
function rankTable(remote, kind, scope){
  const frag = document.createDocumentFragment();
  const fmtV = v => kind === 'rating' ? Math.round(v).toLocaleString('en-US') : fmt(v);
  const row = (r, index) => {
    const tr = el('tr', [r.me ? 'me' : '', r.rank <= 3 ? 'top' + r.rank : ''].join(' ').trim());
    const name = el('td', 'nm', String(r.name ?? ''));
    if (r.online) { const dot = el('i', 'online'); dot.title = 'Online now'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', 'Online'); name.append(dot); }
    if (r.me) name.append(' ', el('small', '', 'you'));
    const visit = el('td');
    if (!r.me && r.snapshot && index >= 0) { const b = el('button', 'btn visit-link', 'Visit'); b.type = 'button'; b.dataset.visit = index; visit.append(b); }
    tr.append(el('td', 'rk', String(r.rank)), name, el('td', 'cc', String(r.country || '')), levelCell(r), el('td', 'sc', fmtV(Number(r.value) || 0)), visit);
    return tr;
  };
  const note = SEASON_NOTES[remote.legacy ? 'legacy' : scope];
  if (note) frag.append(el('p', 'rank-note', note));
  if (remote.total) {
    const p = el('p', 'rank-you');
    if (remote.you) p.append('You are ranked ', el('b', '', '#' + remote.you.rank.toLocaleString('en-US')), ' of ');
    p.append(`${remote.total.toLocaleString('en-US')} ${remote.total === 1 ? 'player' : 'players'} worldwide`);
    frag.append(p);
  }
  const wrap = el('div', 'rank-wrap'), table = el('table', 'rank-table'), head = el('tr');
  for (const [cls, text] of [['rk', '#'], ['', 'Player'], ['cc', 'Country'], ['lv', 'Level'], ['sc', LB_HEAD[kind]], ['', 'Stack']]) head.append(el('th', cls, text));
  head.lastChild.scope = 'col';
  const thead = el('thead'), tbody = el('tbody'), top = remote.top || [];
  thead.append(head);
  top.forEach((r, i) => tbody.append(row(r, i)));
  if (remote.you && !top.some(r => r.me)) { const gap = el('tr', 'gap'), td = el('td', '', '···'); td.colSpan = 6; gap.append(td); tbody.append(gap, row(remote.you, -1)); }
  table.append(thead, tbody); wrap.append(table); frag.append(wrap);
  return frag;
}
let lbKind = 'rating', lbScope = 's2';
document.querySelectorAll('[data-kind],[data-scope]').forEach(b => b.addEventListener('click', () => {
  const list = b.parentElement.querySelectorAll('button');
  list.forEach(x => x.setAttribute('aria-selected', x === b));
  if (b.dataset.kind) lbKind = b.dataset.kind; else lbScope = b.dataset.scope;
  renderLb();
}));
let lbRequest = 0;
async function renderLb(){
  const request = ++lbRequest, kind = lbKind, scope = lbScope;
  const remote = await Cloud.leaderboard(kind, scope);
  if (request !== lbRequest) return;
  const host = $('lb');
  const f = $('rankFormula'); f.replaceChildren('Your rating ', el('b', 'num', myRating().toLocaleString('en-US')), ' = 100·log(coins) + 80·log(coins per minute) + 25·log(best stack). Earn more, and earn it faster.');
  if (document.activeElement !== $('playerName')) $('playerName').value = Cloud.name;
  if (remote) { showRankTable(host, remote, kind, true, scope); return; }
  const empty = el('div', 'empty-state'); empty.append(el('b', '', 'Rankings could not be loaded'), 'Check your connection and open this again.');
  host.replaceChildren(empty);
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
  if (!Game.act('a', a.id)) return;
  clink(1320, .16, 2.4, .3); setTimeout(() => clink(1760, .12, 2.4, .3), 90);
  announce(`Claimed ${fmt(a.reward)} coins for ${a.name}`);
  renderAch(); ui(true);
});

if ($('rankMe')) $('rankMe').addEventListener('submit', e => {
  e.preventDefault();
  Cloud.name = $('playerName').value.trim().replace(/[<>&"'`\\]/g, '').slice(0, 16);
  if (Ranked.status === 'needName') Ranked.start();
  renderLb(); syncRankBar();
});

/* ---------- sign-in and the ranked status line ---------- */
const STATUS_TEXT = {guest: 'Playing as a guest, not ranked', starting: 'Starting ranked play', playing: 'Ranked · Season 2', paused: 'Ranked play paused', ended: 'Ranked play paused', needName: 'Pick a name to play ranked'};
function syncRankBar(){
  const bar = $('rankBar'); if (!bar) return;
  const s = Ranked.status;
  bar.dataset.status = s;
  $('rankBarText').textContent = STATUS_TEXT[s] + (Ranked.message && s !== 'playing' && s !== 'starting' ? ' · ' + Ranked.message : '');
  $('rankBarResume').hidden = !(s === 'paused' || s === 'ended');
  for (const id of ['rankBarIn', 'authPanelGuest']) if ($(id)) $(id).hidden = Ranked.signedIn;
  if ($('authPanelSigned')) $('authPanelSigned').hidden = !Ranked.signedIn;
}
Ranked.onChange(syncRankBar);
document.querySelectorAll('[data-signin]').forEach(b => b.addEventListener('click', () => Ranked.signIn(b.dataset.signin)));
document.querySelectorAll('[data-signout]').forEach(b => b.addEventListener('click', () => Ranked.signOut()));
$('rankBarResume').addEventListener('click', () => Ranked.start());
$('rankBarIn').addEventListener('click', () => openRanking('s2'));

/* Globe button: straight to the Season 2 ranking. First visit asks for a name. */
let rankRequest = 0;   // only the latest tab click may fill the list
async function openRanking(scope = 's2'){
  const request = ++rankRequest;
  $('rankList').replaceChildren(el('p', '', 'Loading'));
  if (!$('rankDlg').open) $('rankDlg').showModal();
  document.querySelectorAll('[data-rankscope]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rankscope === scope)));
  syncRankBar();
  const remote = await Cloud.leaderboard('rating', scope);
  if (request !== rankRequest) return;
  if (!remote){ const e = el('div', 'empty-state'); e.append(el('b', '', 'Rankings could not be loaded'), 'Check your connection and try again.'); $('rankList').replaceChildren(e); return; }
  if (remote.top?.length) showRankTable($('rankList'), remote, 'rating', true, scope);
  else $('rankList').replaceChildren(el('p', 'rank-note', SEASON_NOTES[scope] || ''), el('p', '', 'No ranked stacks yet. Sign in and be the first.'));
}
try {
$('rankBtn').addEventListener('click', () => openRanking('s2'));
document.querySelectorAll('[data-rankscope]').forEach(b => b.addEventListener('click', () => openRanking(b.dataset.rankscope)));
$('welcomeForm').addEventListener('submit', () => {
  const name = $('welcomeName').value.trim().replace(/[<>&"'`\\]/g, '').slice(0, 16);
  if (!name) return;
  Cloud.name = name;
  if (Ranked.status === 'needName') Ranked.start();
});
$('welcome').addEventListener('cancel', e => e.preventDefault());   // a name is needed first
if (!VISIT_MODE && !Cloud.name) $('welcome').showModal();
} catch (e) { console.warn('ranking setup skipped', e); }   // never let this stop the game from starting
