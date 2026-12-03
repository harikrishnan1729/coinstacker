# Coin Stacker

An idle stacking game. Strike coins, build a tower of them up through a barn, out of a skylight and into the treetops, and keep it standing.

## Play

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

then visit <http://localhost:8000>. The repository also works as-is on GitHub Pages.

The current normal run, upgrades, collection, and records save in this browser. Test mode uses a separate unsaved run. Global ranking visits show the last published snapshot of the selected stack.

## How it plays

- Click the coin (or press **Space**) to add it to the stack. The balance box shows coins you can spend. The stack height box shows how tall the tower is.
- Click too fast and the tower leans. The more clicks per second, the more it wobbles, and a taller tower wobbles more. Past the lean limit it topples and you start again from zero.
- Hire a **Helper** first (250 coins). Helpers buy tools for you, so everything else stays locked until you have one. A grey button means you can't buy it yet. Hover for its description.
- Catch the **shining coin** when it turns up: a windfall, a Gold rush (×7 per second for 77 s) or a Golden touch (×77 per click for 13 s).
- Rare coins start appearing as the stack grows. The **Collection** shows what you have found, rarest first.
- A ruler on the left edge measures the stack in metres, with a labelled step that widens as you stack faster.
- **Test mode** is hidden from players; open the game with `?test` on the address (e.g. `index.html?test`) to get its header button. It switches between two games. Your choice is remembered, and switching starts a new game.
  - **On:** prices are real but your balance never runs out (shown as ∞), so everything can be bought; the barn is short (the skylight is 820 coins up). Shining coins turn up every 30 to 60 seconds. Jump buttons take the stack to the roof (3.8 m), trees (4.7 m), birds (150 m) and space (100 km).
  - **Off:** the real game. The barn is 123 storeys taller, so the skylight is about 16,800 coins up. That is 45 minutes of striking at the safe pace of 4 a second with no upgrades. The skylight is still 3.5 m up (each coin is about 0.21 mm), so the trees, birds, space and rare-coin heights all scale with it.

## Economy

Tuned on Cookie Clicker's numbers and checked with a pacing simulation:

- **Every price is 5× the numbers below** (`PRICE_SCALE` in `js/data.js`, the one knob for how long the game takes). At 5 a perfect player reaches the skylight in about 11 minutes and buys a first hand press at about 14.
- **Helpers** (up to 12, 0.5 coins a second each) have set prices: 50, 75, 150, 200, 500, 750, 2,000, 6,000, 15,000, 30,000, 65,000 and 140,000.
- The **arrow** on the Helper button makes helpers place coins 50% faster per level (10 levels, 100 to 3M coins).
- **Gloves** add 25% to the coins each click places, per pair (12 pairs, 40 to 180,000 coins: a gentler version of the helper prices).
- **Coin fairies** are rare and dear: each multiplies coins per second by 1.5 and makes rare coins 10% more common. They cost 7,777, 80,000, 1M, 16M, 300M, 6.5B and 160B. Each fairy adds a firefly that loops around the coin you strike, changing colour as you collect more.
- Tools on sale cost 22% more for each one you own. Later tools increase output and appear at larger sizes in the stack scene.
- **The long game:** each tool on sale has an upgrade arrow with 25 levels. Levels 1 to 4 double that tool; every later level adds 12%. Every upgrade of a tool costs less than the next new tool, and each extra copy costs 22% more, so improving what you have beats hoarding. A new tool arrives after roughly 45 minutes, then 4, 12, 27, 49, 82 and 134 hours (simulated with the game on screen, buying well, never toppling or melting). The server's prices in `worker/economy.mjs` must match `js/data.js`.
- **Toppling** takes the stack, coins, tools and upgrades; the coin collection and ingots stay. Everything you had before then costs 95% less until you are back to it (simulated: about 14 minutes to regain a crane, 7 hours to regain the last tool). Melting down clears the discount.
- Every tool is on show from the start, but nothing is revealed until you buy it (the Helper excepted): a locked tool is a dark silhouette named "???" with its price showing. It glows once you can afford it, and buying it blind reveals what it is. The Enhancements column is empty for now.
- Clicking more than 7 times in a second topples the stack outright. The store sells tools only: the old enhancements (Steady hands, Lucky strike, Assay scale) and the music box are kept in the code for later but are not sold.
- Every helper you hire hangs from a rope at the top of the stack scene (up to 12 on show).
- Melting down needs 100M coins in one run (about an hour). Ingots grow with the cube root of the run's earnings and add 10% each, for good; a topple does not take them.

## Project layout

```
index.html           page structure
css/styles.css       all styling
js/                  the game, loaded in this order (see the script tags in index.html)
  coin-faces.js        coin photos as data, so the face canvas can be read when opened from disk
  data.js              icons, upgrades, achievements
  state.js             game state, formulas, number formatting
  audio.js             synthesised sound
  coins.js             world coins and how their faces are drawn
  scene.js             canvas and layer references, painted sky
  sprites.js           stack sprites
  collection.js        collection panel and hover cards
  stack.js             layout, camera, wobble, sway
  trees.js             tree tops above the roof
  scale.js             height scale and support sticks
  render.js            drawing the stack, collapse and topple
  fx.js                coins flying to the stack
  strike.js            striking the coin
  store.js             upgrade store and buying
  records.js           melt down, panes, achievements, leaderboards
  shine.js             the shining coin and its rewards
  hang.js              helpers hanging from ropes in the stack scene
  fireflies.js         a golden firefly round the coin for each coin fairy
  ui.js                interface refresh, test buttons
  settings.js          settings
  main.js              main loop and start-up
assets/
  img/                 barn scene, table, oak crowns
  icons/               upgrade icons
  fonts/               Stack Arcade fonts (included); see Fonts below
```

The scripts share one global scope, so keep the load order in `index.html`.

## Fonts

The interface uses **Pixelitta** and **Pixelta**. Both are free for personal use only and may not be redistributed, so they are not in this repository. To see the intended look, put `Pixelitta-Regular.ttf` and `Pixelta.ttf` in `assets/fonts/` (they are git-ignored). Without them the game falls back to the included Stack Arcade fonts.

## Credits

See [CREDITS.md](CREDITS.md).


### Time of day and weather

The scene follows the player's clock. The sky itself changes: a dawn glow, the daytime sky, a sunset, and a night sky with moon and stars. The sun moves across the day, its rays slant through the treetops at the matching angle, and a beam of light falls in through the skylight onto the boards. The trees, the barn and the coins each get their own light level, so night is dark inside and out. All of this is in `js/atmosphere.js`.

Weather is outdoors only. Its layers sit behind the barn painting, so rain, snow, fog, dust and lightning show above the roof and through the skylight, never inside the barn.

### Test mode extras

With test mode on (`?test` on the address, then the header button), the header also has:

- **Time** picker: Now (your clock), Dawn, Day, Dusk, Night, or a whole day in 48 seconds.
- **Climate** picker: Clear, Cloudy, Rain, Storm (with lightning), Snow, Fog and Dust storm. Weather only appears in test mode for now.
- A made-up global ranking (`js/demo.js`) with eight players, each with a stack to try the Visit button on. Nothing is sent to or read from the server in test mode.

Reduced motion keeps the lighting but stops falling weather and lightning.

### Stack visits

Ranked players publish their latest snapshot with each accepted score submission. Existing ranking entries gain a Visit button after they publish from the updated game. The browser keeps full local run progress, while the server receives a compact snapshot of current stack height, balance, and upgrade levels for visitors.

Before deploying the updated Cloudflare Worker, apply the additive schema with
`npx wrangler d1 execute coinstacker --remote --file=schema.sql` from the `worker` directory, then deploy the Worker from that directory. The standalone Node ranking server updates on restart and reads old records without a schema step.

Barn lighting uses the player's local clock. Clear, overcast, rain and snow conditions rotate in-game.
