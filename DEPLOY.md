# Deploying Season 2 (server-checked ranking)

The game stays on GitHub Pages. The ranking server is a free Cloudflare Worker with a D1 database. You need
three sets of keys that only you can create: a GitHub sign-in app, a Google sign-in client and a Cloudflare
Turnstile widget. Every step below is free.

Everything happens in a terminal in the `worker` folder unless it says otherwise:

```
cd coinstacker/worker
```

`wrangler` below means the Cloudflare command-line tool (`npx wrangler` works if it is not installed).

## Folder structure

```
coinstacker/
├─ index.html              the page (Content Security Policy is set in its <head>)
├─ js/
│  ├─ sim.js               the game's rules: shared, word for word, by the browser and the server
│  ├─ config.js            ranking server address and the public Turnstile site key
│  ├─ ranked.js            sign-in, sessions and checkpoints in the browser
│  ├─ records.js           leaderboards (built with textContent only)
│  └─ …                    drawing, sound, store and the rest of the page
├─ worker/
│  ├─ worker.js            entry point: Season 2, then the read-only Season 1 and Legacy boards
│  ├─ season2.mjs          Season 2: sign-in, sessions, replay, rate limits, Turnstile, bot flags
│  ├─ store-d1.mjs         Season 2 database queries (all parameterised)
│  ├─ ranked.mjs           Season 1 (closed: its board is read-only)
│  ├─ schema.sql           Legacy and Season 1 tables (unchanged)
│  ├─ schema-season2.sql   Season 2 tables (adds tables only)
│  ├─ wrangler.toml        Worker settings and the two public sign-in client IDs
│  └─ test/                attack tests, an in-memory store and a local dev server
├─ DEPLOY.md               this file
└─ SECURITY.md             how the checks work and what is still possible
```

## 1. GitHub sign-in

1. Open <https://github.com/settings/developers> → **OAuth Apps** → **New OAuth App**.
2. Fill in:
   - Application name: `Coin Stacker`
   - Homepage URL: `https://harikrishnan1729.github.io/coinstacker/`
   - Authorization callback URL: `https://coinstacker-ranking.coinstacker.workers.dev/auth/github/callback`
3. **Register application**. Copy the **Client ID** into `worker/wrangler.toml` as `GITHUB_CLIENT_ID = "…"`.
4. **Generate a new client secret**, copy it, then run this and paste it when asked:
   ```
   wrangler secret put GITHUB_CLIENT_SECRET
   ```

## 2. Google sign-in

1. Open <https://console.cloud.google.com/>, create a project (any name, e.g. `coin-stacker`).
2. **APIs & Services → OAuth consent screen**: choose **External**, app name `Coin Stacker`, your support
   email, and add no extra scopes (the game only asks for `openid`). Then **Publish app** so anyone can sign in
   (while it says "Testing", only test users you list can).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
   Under **Authorized redirect URIs** add:
   `https://coinstacker-ranking.coinstacker.workers.dev/auth/google/callback`
4. Copy the **Client ID** into `wrangler.toml` as `GOOGLE_CLIENT_ID = "…"`, and the secret with:
   ```
   wrangler secret put GOOGLE_CLIENT_SECRET
   ```

Neither sign-in asks for an email address or profile: the server only stores the provider's user number.

## 3. Turnstile (the human check)

1. Cloudflare dashboard → **Turnstile** → **Add widget**.
2. Name `Coin Stacker`, hostname `harikrishnan1729.github.io`, widget mode **Managed**.
3. Copy the **Site key** into `js/config.js` in place of `PASTE_YOUR_TURNSTILE_SITE_KEY` (it is public by design).
4. Copy the **Secret key** with:
   ```
   wrangler secret put TURNSTILE_SECRET
   ```

The three secrets now live only in Cloudflare. They are never in the repository.

## 4. Back up the database (every time)

From the `worker` folder:

```
wrangler d1 export coinstacker --remote --output=../../backups/before-season2.sql
wrangler d1 execute coinstacker --remote --command "SELECT (SELECT COUNT(*) FROM players) players, (SELECT COUNT(*) FROM stack_snapshots) snapshots, (SELECT COUNT(*) FROM ranked_players) season1"
```

Write the three counts down. The backups folder sits outside the repository on purpose: it holds player names.

## 5. Add the Season 2 tables

```
wrangler d1 execute coinstacker --remote --file=schema-season2.sql
```

This only adds tables. Legacy and Season 1 data are not touched.

## 6. Run the tests

```
npm test
```

All tests should pass (16 at the time of writing). They attack a copy of the server kept in memory: edited
storage, a fake score, a replayed session and checkpoint, a forged input log, a speed hack, spam, an XSS name,
expired sessions, sign-in tampering and an evenly clicking bot, and they check that browser and server play the
same game.

## 7. Deploy the Worker, then the site

```
wrangler deploy
```

Run the count query from step 4 again: the numbers must match. Then publish the site as usual (commit and push
the `coinstacker` repository; GitHub Pages picks it up in a minute or two). Deploy the Worker first: the new page
needs the new server, while the old page simply stops sending Season 1 scores.

## Try it on your own computer first (optional)

No keys needed. From the `coinstacker` folder:

```
node worker/test/dev-server.mjs
```

Open <http://localhost:8788/?devapi>. "Sign in" signs you in as a local test player and the server runs in
memory (it forgets everything when stopped).

## Moderation

Possible bots are flagged, never banned automatically. To see the flags:

```
wrangler d1 execute coinstacker --remote --command "SELECT p.name, f.kind, f.detail, datetime(f.at/1000,'unixepoch') at FROM s2_flags f JOIN s2_players p USING(account_id) ORDER BY f.at DESC LIMIT 50"
```

To remove a player from Season 2 (only when you have decided to), back up first, look them up (names are not
unique), then delete by their account id:

```
wrangler d1 execute coinstacker --remote --command "SELECT account_id, name, rating FROM s2_players WHERE name = 'TheirName'"
wrangler d1 execute coinstacker --remote --command "DELETE FROM s2_players WHERE account_id = 'the-id-from-above'"
```
