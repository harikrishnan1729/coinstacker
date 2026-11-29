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

## Free hosting on Cloudflare (recommended for GitHub Pages)

The `worker/` folder is the same server for Cloudflare Workers + D1 (free tier, data kept for good, country taken from Cloudflare so it cannot be faked).

```
cd worker
npx wrangler login
npx wrangler d1 create coinstacker          # copy the database_id it prints into wrangler.toml
npx wrangler d1 execute coinstacker --remote --file=schema.sql
npx wrangler deploy                         # prints https://coinstacker-ranking.<you>.workers.dev
```

Then add this to `index.html` before the scripts, using the address `deploy` printed:

```html
<script>window.COINSTACKER_SERVER = 'https://coinstacker-ranking.<you>.workers.dev';</script>
```

## What the board shows

The top 100 as a table (rank, player, country, score) for Rating, Highest stack and Most coins, with your own row marked and your rank shown even when you are outside the top 100. Other players' ids are never sent to the browser.
