'use strict';
(() => {   // the loading screen leaves once everything has arrived (not shown inside a stack visit)
  const el = document.getElementById('loader'), start = Date.now();
  if (/[?&]visit(&|=|$)/.test(location.search)) { el.remove(); return; }
  let done = false;
  const finish = () => { if (done) return; done = true; setTimeout(() => { el.classList.add('done'); setTimeout(() => el.remove(), 500); }, Math.max(0, 900 - (Date.now() - start))); };
  addEventListener('load', finish);
  setTimeout(finish, 12000);   // never trap a player behind it
})();
