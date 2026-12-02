// Try ranked play on your own computer, with no accounts or keys:
//   node worker/test/dev-server.mjs      then open  http://localhost:8788/?devapi
// It serves the game and a Season 2 server kept in memory. "Sign in" skips GitHub/Google and signs you in as a
// made-up local player; the human check always passes. Nothing here is used by the real site.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {handle} from '../season2.mjs';
import {memoryStore} from './memory-store.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), port = Number(process.env.PORT) || 8788;
const store = memoryStore();
const env = {ORIGIN: `http://localhost:${port}`, SITE_URL: `http://localhost:${port}/`};
const fake = {configured: () => true, authorize: (e, redirect, state) => `${redirect}?state=${state}&code=local-player`, identify: async code => ({subject: code})};
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2'};

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (/^\/(auth\/|s2\/|leaderboard$)/.test(url.pathname)) {
    const body = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : await new Promise(r => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });
    const request = new Request(url, {method: req.method, headers: req.headers, body});
    const out = await handle(request, {store, env, ip: req.socket.remoteAddress, country: 'IN', providers: {github: fake, google: fake}, verifyTurnstile: async t => typeof t === 'string' && t.length > 0});
    if (!out) { res.writeHead(404).end(); return; }
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
    if (url.pathname.endsWith('checkpoint')) console.log(req.method, url.pathname, out.status, 'flags so far:', store.flags.map(f => f.kind).join(',') || 'none');
    return;
  }
  const path = normalize(join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (!path.startsWith(normalize(root))) { res.writeHead(403).end(); return; }
  let file;
  try { file = await readFile(path); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, {'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store'}).end(file);
}).listen(port, () => console.log(`Coin Stacker with a local ranking server: http://localhost:${port}/?devapi`));
