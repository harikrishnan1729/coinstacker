# Ranking server

GitHub Pages only serves files, so global rankings need a small server to hold everyone's scores.

```
node server/server.js          # Node 18+, no installs. Listens on port 8787
```

Then tell the game where it is, in `index.html` before the scripts:

```html
<script>window.COINSTACKER_SERVER = 'https://your-host.example';</script>
```

Host it anywhere that runs Node (Render, Railway, Fly.io, a VPS). Set `ORIGIN` to your site's address to lock it down.

## The rating

```
rating = 100*log10(1 + coins) + 80*log10(1 + coins / (minutes + 10)) + 25*log10(1 + best stack)
```

Coins count for how big the fortune is, coins per minute for how efficiently it was made, best stack for height.
The server recomputes the rating from the raw numbers (it never trusts a client's rating), keeps only each player's best, and applies sanity limits. A determined cheater can still fake numbers, since the game runs in their browser.
