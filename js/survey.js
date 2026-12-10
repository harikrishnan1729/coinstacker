'use strict';
/* A one-off player survey. Answers go to the same /feedback inbox as the What's new note (500 characters at most).
   To run another one, change SURVEY_ID. */
const SURVEY_ID = 'survey-1';
const SURVEY_AFTER = 60000;   // let them play for a minute first
(() => {
  const dlg = $('survey');
  if (!dlg || VISIT_MODE || TEST_MODE || !Cloud.endpoint) return;
  const done = () => { try { return localStorage.getItem('cs.survey') === SURVEY_ID; } catch (e) { return true; } };
  if (done()) return;
  const form = $('surveyForm'), status = $('surveyStatus'), send = $('surveySend'), text = $('surveyText');
  let busy = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const feedback = text.value.trim();
    status.classList.add('bad');
    if (!feedback){ status.textContent = 'Please write your feedback before sending.'; text.focus(); return; }
    const data = new FormData(form), pick = name => data.get(name) || '-';
    const note = `SURVEY enjoy:${pick('enjoy')} recommend:${pick('recommend')} speed:${pick('speed')} | hard: ${$('surveyHard').value.trim() || '-'} | feedback: ${feedback}`;
    busy = true; send.disabled = true; status.classList.remove('bad'); status.textContent = 'Sending';
    try {
      const r = await fetch(Cloud.endpoint + '/feedback', {method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({text: note, name: Cloud.name, version: SURVEY_ID})});
      if (r.ok){
        try { localStorage.setItem('cs.survey', SURVEY_ID); } catch (err) {}
        status.textContent = 'Thank you, stacker!';
        setTimeout(() => dlg.close(), 900);
        return;   // stays disabled: one answer is enough
      }
      status.textContent = 'Could not send. We will ask again next time.';
    } catch (err) { status.textContent = 'Could not send. We will ask again next time.'; }
    status.classList.add('bad');
    busy = false; send.disabled = false;
    // never trap a player: if the answer cannot be sent, let them back to the game (asked again next visit)
    setTimeout(() => dlg.close(), 2500);
  });
  // only once they have a name, are looking at the game, and no other window is open
  const open = () => {
    if (!Cloud.name || document.hidden || document.getElementById('loader') || document.querySelector('dialog[open]')) return setTimeout(open, 3000);
    $('surveyName').textContent = Cloud.name;
    dlg.showModal();
  };
  setTimeout(open, SURVEY_AFTER);
})();
