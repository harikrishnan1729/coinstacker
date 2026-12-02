'use strict';
/* Where the ranking server lives, and the public Turnstile site key (public by design: the secret half stays on the server). */
window.COINSTACKER_SERVER = 'https://coinstacker-ranking.coinstacker.workers.dev';
// A local copy opened with ?devapi talks to a ranking server on the same address (worker/test/dev-server.mjs).
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && /[?&]devapi(&|=|$)/.test(location.search)) window.COINSTACKER_SERVER = location.origin;
// On a local copy Cloudflare's always-pass test key is used, so sign-in can be tried without the real widget.
window.COINSTACKER_TURNSTILE_SITEKEY = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  ? '1x00000000000000000000AA'
  : 'PASTE_YOUR_TURNSTILE_SITE_KEY';
