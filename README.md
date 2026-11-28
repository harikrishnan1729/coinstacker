# Coin Stacker

An idle stacking game. Strike coins, build a tower of them up through a barn, out of a skylight and into the treetops, and keep it standing.

## Play

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

then visit <http://localhost:8000>. The repository also works as-is on GitHub Pages.

Progress is not saved yet. Reloading starts a new game.

## How it plays

- Click the coin (or press **Space**) to add it to the stack. The balance box shows coins you can spend. The stack height box shows how tall the tower is.
- Click too fast and the tower leans. The more clicks per second, the more it wobbles, and a taller tower wobbles more. Past the lean limit it topples and you start again from zero.
- Hire a **Helper** first (700 coins). Helpers buy tools and enchantments for you, so **Support sticks** and **Steady hands** stay locked until you have one. A grey button means you can't buy it yet. Hover for its description.
- Rare coins start appearing as the stack grows. The **Collection** shows what you have found, rarest first.
- A ruler on the left edge measures the stack in metres, with a labelled step that widens as you stack faster.
- The **Test roof** and **Test trees** buttons in the header jump the stack to real heights for quick checks: roof (3.8 m), trees (4.7 m), birds (150 m) and space (100 km).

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
