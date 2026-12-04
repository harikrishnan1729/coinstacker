'use strict';
/* Test mode only: a made-up ranking with a stack to visit for each player, so the Visit button can be
   tried without real players or a server. Heights fit the short test barn (skylight 820 coins up). */
const DEMO_PLAYERS = [
  ['Aiko', 'JP', 9200, 3, 10], ['Maya', 'US', 3100, 2, 8], ['Ravi', 'IN', 1500, 2, 6], ['Lena', 'DE', 980, 1, 5],
  ['Sven', 'SE', 640, 1, 4], ['Chloe', 'FR', 410, 0, 3], ['Tomas', 'BR', 210, 0, 2], ['Nia', 'NG', 60, 0, 1]
];
function demoBoard(kind){
  const types = Math.min(WORLD_COINS.length, 7);
  const rows = DEMO_PLAYERS.map(([name, country, stack, ingots, helpers], i) => {
    const coins = stack * 40 + 5000, seconds = 1800 + i * 600;
    const batches = [];
    for (let k = 0, first = 0; k < 4; k++){
      const end = Math.max(first + 1, Math.round(stack * (k + 1) / 4));
      batches.push({first, end, type: (i + k * 2) % types}); first = end;
    }
    const owned = {apprentice: helpers, gloves: Math.min(12, helpers + 1), handpress: helpers > 3 ? helpers - 3 : 0, fairy: stack > 3000 ? 1 : 0};
    const value = {rating: ratingOf(coins, seconds, stack), stack, coins}[kind] ?? ratingOf(coins, seconds, stack);
    return {name, country, value, online: i % 3 === 0, highest: stack, me: false, snapshot: {stack, coins: Math.round(coins / 3), earnedRun: coins, ingots, owned, batches, collection: {}}};
  }).sort((a, b) => b.value - a.value);
  rows.forEach((r, i) => r.rank = i + 1);
  return Promise.resolve({top: rows, total: rows.length, you: null, online: rows.filter(r => r.online).length, page: 1, pages: 1});
}
