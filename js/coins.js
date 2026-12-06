'use strict';
/* World coins, their painted faces and which coin comes next */

/* ---------- world coin faces ---------- */
const COPPER = ['#4a261f','#85452f','#b86848','#dc8e63','#ffc29a'];
const SILVER = ['#243440','#536571','#8495a2','#b7c5cc','#eaf4f4'];
const GOLD = ['#4d351f','#8d6028','#c3913c','#e7ba61','#ffeb9e'];
const WORLD_COINS = [
  {name:'US penny', value:'1¢', rim:COPPER},
  {name:'US quarter', value:'25¢', rim:SILVER},
  {name:'UK pound', value:'£1', rim:GOLD, center:SILVER, sides:12},
  {name:'Euro', value:'€2', rim:SILVER, center:GOLD, stars:true},
  {name:'Japanese yen', value:'¥5', rim:GOLD, hole:true},
  {name:'India · Asian Games', value:'Delhi 1982', rim:SILVER, unlock:250},
  {name:'US Revolutionary War quarter', value:'25¢', rim:SILVER, unlock:740},
  {name:'Sacagawea dollar', value:'$1', rim:GOLD, unlock:950},
  // Append new designs so old collection entries, saves and leaderboard snapshots keep their coin IDs.
  ...mintedCoins(COPPER, SILVER, GOLD)
];
// Retired coins never turn up and are not in the collection. They keep their numbers so old saves still make sense.
const RETIRED_COINS = new Set([10, 13, 15, 17]);   // Swiss franc, Norwegian krone, Mexican peso, South Korean crane
const commonCoinIds = [], rareCoinIds = [];
WORLD_COINS.forEach((coin, i) => { if (!RETIRED_COINS.has(i)) (coin.unlock ? rareCoinIds : commonCoinIds).push(i); });
// Photographic face textures, cropped and resized for the game.
 // Penny: US Mint, https://commons.wikimedia.org/wiki/File:United_States_penny,_reverse.jpg
 // Quarter: Arun Kumar Singh (AKS.9955), https://commons.wikimedia.org/wiki/File:United_States_Quarter.jpg
 // Cropped quarter texture distributed under https://creativecommons.org/licenses/by-sa/4.0/
 // Pound: https://en.wikipedia.org/wiki/File:British_12_sided_pound_coin_reverse.png
 // Euro: https://en.wikipedia.org/wiki/File:Common_face_of_two_euro_coin_(2007).jpg
 // Yen: Rafael Pinheiro Aquino, https://commons.wikimedia.org/wiki/File:5_Yen_Heisei.png
 // Yen texture licensed under https://creativecommons.org/licenses/by/4.0/
 // Collector coins use the supplied reference photographs.
const faceSources = window.COIN_FACE_SOURCES;
const coinPhotos = faceSources.map(url => {
  const face = new Image();
  face.src = url;
  return face;
});
const coinFaces = WORLD_COINS.map((coin, i) => coin.engraving ? mintCoinFace(coin, i) : null);

// Flatten the metal into broad tones and ink the recessed edges of the engraving.
function illustratedFace(photo){
  const canvas = document.createElement('canvas');
  canvas.width = photo.naturalWidth;
  canvas.height = photo.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(photo, 0, 0);
  const {width, height} = canvas;
  const frame = ctx.getImageData(0, 0, width, height);
  const pixels = frame.data;
  const light = new Float32Array(width * height);
  for (let i = 0; i < light.length; i++){
    const p = i * 4;
    light[i] = pixels[p]*.299 + pixels[p+1]*.587 + pixels[p+2]*.114;
  }
  const neighbors = [-width-1, -width, -width+1, -1, 1, width-1, width, width+1];
  for (let y = 1; y < height-1; y++) for (let x = 1; x < width-1; x++){
    const i = y*width + x, p = i*4, center = light[i];
    if (!pixels[p+3]) continue;
    let sum = center*2, weight = 2, brightest = center;
    for (const offset of neighbors){
      const n = i + offset;
      if (pixels[n*4+3] < 200) continue;
      const tone = light[n];
      const w = Math.max(0, 1 - Math.abs(tone-center)/42);
      sum += tone*w;
      weight += w;
      brightest = Math.max(brightest, tone);
    }
    const smooth = sum/weight;
    const ink = Math.min(24, Math.max(0, brightest-center-9)*.47);
    const paintedTone = Math.round(smooth/25)*25;
    const shade = smooth*.30 + paintedTone*.70 - ink;
    for (let ch = 0; ch < 3; ch++) pixels[p+ch] = shade + (pixels[p+ch]-center)*1.22;
  }
  ctx.putImageData(frame, 0, 0);
  return canvas;
}
let currentCoin = -1;
// Chance, per strike, that the coin you are striking changes into a different one.
const COIN_CHANGE_CHANCE = .07;
function rollCoin(previous = -1){
  return chooseAtHeight(S.stack, previous, Math.random(), Math.random());
}
// Unlock heights are written for the short (test mode) barn and grow with the barn's height.
const unlockAt = coin => Math.round((coin.unlock || 0) * HEIGHT_SCALE);
function chooseAtHeight(height, previous, chance, choice){
  height /= HEIGHT_SCALE;
  const probability = Math.min(.95, Math.min(.18, .025 + (height-250)*.00012) * rareBoost());
  if (chance < probability){
    const pool = rareCoinIds.filter(i => i !== previous && WORLD_COINS[i].unlock <= height);
    if (pool.length) return pool[Math.floor(choice * pool.length)];
  }
  const skip = commonCoinIds.indexOf(previous);
  const pick = Math.floor(choice * (commonCoinIds.length - Number(skip >= 0)));
  return commonCoinIds[skip >= 0 && pick >= skip ? pick + 1 : pick];
}
function showStrikeCoin(index){
  currentCoin = index;
  const coin = WORLD_COINS[index], canvas = $('strikeArt');
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  if (coinFaces[index]) c.drawImage(coinFaces[index], 16, 16, 480, 480);
  $('coinName').textContent = (coin.unlock ? 'Rare · ' : '') + coin.name + ' · ' + coin.value;
  $('coin').setAttribute('aria-label', `Strike ${coin.name} (${coin.value})`);
  const q = $('quickArt'); if (q) { const qc = q.getContext('2d'); qc.clearRect(0, 0, q.width, q.height); qc.drawImage(canvas, 0, 0, q.width, q.height); }
}
