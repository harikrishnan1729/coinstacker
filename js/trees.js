'use strict';
/* Tree tops above the roof */

/* ---------- tree tops outside the roof (coins 850 to 1300 in test mode) ---------- */
// [coin height, sideways offset and radius in coin widths]. Back crowns sit behind the stack,
// front crowns overlap its edges so the stack visibly passes through the leaves.
// The first few sit low enough to show through the open skylight at roof level.
const TREE_BACK = [[846,-1.35,.95],[862,1.45,1.05],[884,-.3,.85],[904,.95,.9],[926,-1.15,1.0],[958,-1.9,1.3],[984,1.85,1.35],[1008,-.95,1.05],[1036,.7,1.2],[1064,2.4,1.2],[1088,-2.45,1.15],
  [1114,-.15,1.3],[1146,1.55,1.1],[1176,-1.55,1.2],[1206,.85,1.1],[1234,2.25,1.05],[1248,-2.15,1.0],[1270,-.55,.95],[1292,1.25,.85]];
const TREE_FRONT = [[972,-.78,.62],[1026,.82,.66],[1094,-.66,.58],[1158,.74,.62],[1222,-.72,.56],[1278,.58,.5]];
// In the tall barn the same trees stand just above its higher roof.
for (const crown of [...TREE_BACK, ...TREE_FRONT]) crown[0] += BARN_EXTRA_COINS;
// Share the painted crowns with the skylight and decode each sprite once.
const oakCrowns = ['oakCrown0', 'oakCrown1'].map(id => {
  const image = new Image();
  image.src = document.getElementById(id).getAttribute('href');
  return image;
});

let treesShown = true;
function drawTreeTops(L){
  if (exteriorTreeLimit <= 0){
    if (treesShown){ tbx.clearRect(0,0,W,H); tfx.clearRect(0,0,W,H); treesShown = false; }
    return;
  }
  treesShown = true;
  tbx.clearRect(0,0,W,H);
  tfx.clearRect(0,0,W,H);
  const cw = coinWidth();
  for (const [list, c, front] of [[TREE_BACK, tbx, false], [TREE_FRONT, tfx, true]]){
    if (exteriorTreeLimit <= 0) continue;
    c.save();
    c.beginPath();
    c.rect(0, 0, W, Math.min(H, exteriorTreeLimit));
    c.clip();
    const visible = list.map(([coins, dx, rr], i) => ({
      x: L.cxm + dx * cw,
      y: stackCoinY(L.floorY, levelOfCoin(coins, L.total) - 1, stackSpriteHeight()),
      width: rr * cw * (front ? 3.9 : 4.3),
      image: oakCrowns[(i + Number(front)) % oakCrowns.length]
    })).sort((a, b) => a.width - b.width);
    for (const {x, y, width, image} of visible){
      if (!image.complete || !image.naturalWidth) continue;
      const height = width * image.naturalHeight / image.naturalWidth;
      if (y + height / 2 < 0 || y - height / 2 > exteriorTreeLimit) continue;
      c.drawImage(image, x - width / 2, y - height / 2, width, height);
    }
    c.restore();
  }
}
