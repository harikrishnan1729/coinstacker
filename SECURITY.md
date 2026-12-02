# How ranking is protected, and what is still possible

## The rule

The browser is untrusted. The server never accepts a score, a coin count or a game state from it. A browser
sends only **what the player did** (clicks, purchases, catches, claims), and the server works out the result
itself by running the same rules.

## How it works

- **One set of rules.** `js/sim.js` is the whole game economy: production, clicks, lean and toppling, coin
  changes, shining coins, purchases, achievements, melting down. The browser runs it to show the game; the
  Worker imports the same file to replay it.
- **Deterministic.** Time moves in fixed ticks (20 a second), never by frame rate or clocks. Randomness comes
  from a seeded generator. Only `+ − × ÷` touch numbers that matter (logarithms, powers and cube roots are
  rebuilt from them), so every JavaScript engine gets the same answer to the last bit. A test replays a long
  game and compares fingerprints.
- **Sessions.** Signing in (GitHub or Google, checked by the server) gives a token; the server stores only its
  SHA-256. Starting ranked play needs a Cloudflare Turnstile pass (checked server-side) and returns a random,
  single-use session id and a fresh seed. Starting a new session ends the old one.
- **Checkpoints, about every 15 seconds.** Each carries the session id, a sequence number, how many ticks
  passed and the inputs, as `[ticks since the last input, code, argument]`. The server:
  - refuses unknown, ended or expired sessions (5 minutes without a checkpoint) and anything out of sequence;
    the update is atomic (`… WHERE account_id=? AND session_id=? AND seq=? AND closed=0`), so a replayed or
    doubled checkpoint changes nothing
  - refuses malformed logs: unknown codes or items, negative or fractional times, inputs after the end, more
    than 3 inputs in one tick, more than 4,000 inputs or 2 minutes of play in one checkpoint, bodies over 32 KB
  - refuses **speed hacks**: a session can never have played more ticks than real time since it started, plus 5
    seconds (the browser starts its clock after the server, so honest play never comes close)
  - replays the inputs and stores its own result; impossible inputs (buying what you cannot afford, claiming an
    unearned reward, catching a coin that is not there) simply do nothing
  - compares its result with the browser's fingerprint; if they differ, its own game is sent back and wins.
- **Rate limits** in the database, per IP and per account: 10 new sessions a minute per IP and 20 an hour per
  account, one checkpoint every 2 seconds, 120 leaderboard reads a minute per IP, 30 sign-in attempts a minute.
- **Bot flags** for review (never automatic bans): clicks spaced almost perfectly evenly, sessions longer than
  six hours of play, and browser/server disagreements.
- **Web security.** Player names are cleaned on the server (no markup characters, control or invisible
  direction-changing characters, 16 characters at most) and the page builds leaderboards with `textContent`
  only. A Content Security Policy in `index.html` allows scripts only from the site and Cloudflare's Turnstile,
  and data only to the ranking server. CORS is limited to the site, which stops other websites using a player's
  sign-in from their browser, but it is not a defence against scripts, and nothing relies on it as one.
- **Secrets** (the two sign-in client secrets and the Turnstile secret) are Worker secrets, never in the repository.
- **Storage.** The browser keeps the guest game, settings and the sign-in token (an agreed exception). Editing
  any of it changes nothing on the board.

## Changes to how the game plays

- **Signed-in play starts from zero**, because earlier progress could not be checked. The
  guest game stays saved in the browser and comes back on sign-out. Every player is listed in one ranking.
- A signed-in game pauses if it cannot reach the server for about two minutes, and after five idle minutes the
  session ends; **Continue ranked play** picks up from the last checked moment (at most ~15 seconds are lost).
- Prices are computed exactly; a few differ by one coin from before through rounding (support sticks level 3:
  3,200 instead of 3,201).
- Shining coin rewards and achievement rewards now count on the ranked board (the old server ignored them).
- Toppling is now enforced by the server (it used to rely on the browser reporting it).
- At most 3 inputs land in one 1/20 s; nobody clicks faster than that by hand.

## What is still possible (honest list)

0. **Older scores are mixed in.** All players share one ranking, including entries from before server checks, which
   each browser reported itself. Any that were faked sit alongside checked ones, with nothing to tell them apart.
1. **Bots that play like a patient human.** A script that clicks 4–6 times a second with natural jitter, buys
   sensibly and catches every shining coin sends only legal inputs. The server cannot tell it from a very
   dedicated player. Flags catch only machine-perfect timing and very long sessions. This is the biggest
   remaining risk, and it is true of every browser game without heavy-handed anti-cheat.
2. **Perfect decisions.** Anyone can read `sim.js` and compute the best purchase order. That is allowed by the
   rules, and gives an edge.
3. **Knowing luck in advance.** The browser holds the session's seed (it must, to show the game), so a script
   can foresee which coin comes next or whether a shining coin will be a windfall, and could start new sessions
   to re-roll luck. Limited to 20 sessions an hour, and luck only matters a little.
4. **Many accounts.** Each GitHub or Google account is one board entry. Making accounts is cheap enough that a
   determined person can fill several places.
5. **Token theft.** Anyone who gets a player's sign-in token (from their device, or through a future XSS bug)
   can play as them for up to 30 days. Signing out revokes it.
6. **Human check only at the start.** Turnstile is passed once per session; a person can pass it and then hand
   the session to a script.
7. **A little extra time.** Each session allows 5 seconds of clock slack; restarting sessions as often as
   allowed gains at most about 100 seconds an hour (under 3%).
8. **Load.** Per-IP limits are bypassed by rotating IP addresses. On the free plan heavy abuse could use up the
   daily database quota and make the board unavailable until the next day (it does not cost money).
9. **Visible code.** Everything in the browser is public. That is fine: nothing secret lives there.

Obfuscation, disabling right-click and DevTools detection are deliberately not used: they stop no one.
