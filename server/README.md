# Coin Stacker rankings

Publish the client and API together. For the existing Cloudflare installation, run these commands from `worker/` with the deployment account:

    npx wrangler d1 execute coinstacker --remote --file=schema.sql
    npx wrangler deploy

Then publish the static game files to the configured Pages site. The schema adds separate ranked tables. Previously submitted totals stay archived. The old score submission route is retired.

For local development, use Node 20 or newer and run `node server/server.js`. Set `window.COINSTACKER_SERVER` in index.html to the local API. The development server uses a local JSON file and a single process. Use HTTPS for a hosted API.

## Ranked play

The API advances balances from its own clock, credits up to four manual strikes per second on average, and charges catalog prices before granting upgrades. Ranked coin faces are drawn on the server. The leaderboard preserves verified best heights. Ranking starts from zero for each new device credential. Local progress, achievements, temporary boosts and offline earnings can therefore differ from the ranked display. Lost device credentials cannot recover ranked accounts.

Writes use a random device bearer credential, revision checks, bounded batches, and limits on new accounts per network address. These controls constrain automation to the earning rules. They cannot establish that clicks came from a human. Configure edge request limits and monitor account creation and D1 usage before a public rollout. The local Node server expects direct connections and shares its registration quota across users behind the same proxy.
