'use strict';
/* Melt down, panes, achievements and leaderboards */

/* ---------- melt down (prestige) ---------- */
$('meltBtn').addEventListener('click', () => {
  const g = ingotsFor();
  $('meltText').textContent = `You get ${g} ${g === 1 ? 'ingot' : 'ingots'}, each adding 2% to everything you earn for good. Coins, the stack and every upgrade go back to zero.`;
  $('melt').showModal();
});
$('meltConfirm').addEventListener('click', () => {
  const g = ingotsFor(); if (!g) return;
  S.coinRuns.push({coins: Math.floor(S.earnedRun), at: Date.now()}); S.coinRuns.sort((a,b) => b.coins - a.coins); S.coinRuns = S.coinRuns.slice(0,5);
  S.ingots += g; S.meltdowns++; S.coins = 0; S.earnedRun = 0; S.stack = 0; struckBatches.length = 0; S.owned = {}; lean = 0; showStrikeCoin(rollCoin());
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
$('recordsBtn').addEventListener('click', () => { showRecordView(); $('records').showModal(); });
let achievementPage = 0;
const achievementsPerPage = 2;
const achievementPages = Math.ceil(ACH.length / achievementsPerPage);
function changeAchievementPage(step){
  achievementPage = Math.max(0, Math.min(achievementPages - 1, achievementPage + step));
  renderAch();
}
$('achPrev').addEventListener('click', () => changeAchievementPage(-1));
$('achNext').addEventListener('click', () => changeAchievementPage(1));

let lbKind = 'stack', lbScope = 'global';
document.querySelectorAll('[data-kind],[data-scope]').forEach(b => b.addEventListener('click', () => {
  const list = b.parentElement.querySelectorAll('button');
  list.forEach(x => x.setAttribute('aria-selected', x === b));
  if (b.dataset.kind) lbKind = b.dataset.kind; else lbScope = b.dataset.scope;
  renderLb();
}));
async function renderLb(){
  const remote = await Cloud.leaderboard(lbKind, lbScope);
  const el = $('lb');
  const title = lbScope === 'friends' ? 'Friend rankings are not connected yet' : 'Global rankings are not connected yet';
  const local = lbKind === 'stack'
    ? S.runs.map(r => `<li><span>${new Date(r.at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span><span class="num">${fmt(r.stack)}</span></li>`)
    : S.coinRuns.concat([{coins:Math.floor(S.earnedRun), at:Date.now(), current:true}]).sort((a,b) => b.coins - a.coins).slice(0,5)
        .map(r => `<li><span>${r.current ? 'This run' : new Date(r.at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span><span class="num">${fmt(r.coins)}</span></li>`);
  if (remote) { el.innerHTML = '<ol class="runs">' + remote.map(r => `<li><span>${r.name}</span><span class="num">${fmt(r.value)}</span></li>`).join('') + '</ol>'; return; }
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
  const a = ACH.find(x => x.id === b.dataset.claim);
  if (S.claimed[a.id] || a.val(S) < a.target) return;
  S.claimed[a.id] = true; S.coins += a.reward;
  clink(1320, .16, 2.4, .3); setTimeout(() => clink(1760, .12, 2.4, .3), 90);
  announce(`Claimed ${fmt(a.reward)} coins for ${a.name}`);
  renderAch(); ui(true);
});
