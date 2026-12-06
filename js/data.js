'use strict';
/* Icons, upgrade definitions and achievements */

/* ---------- test mode ----------
   The Test mode button in the header switches between two games (the choice is remembered and the page restarts):
     test mode on   everything is free, the barn is its short self (skylight 820 coins up), jump-to-height buttons
                    show and shining coins turn up every half minute or so
     test mode off  the real game: real prices and a tall barn. Striking at the safe pace of 4 coins a second with
                    no upgrades, it takes 45 minutes to reach the skylight.
   The tall barn repeats one storey of the barn wall (a beam and the planks below it) BARN_STOREYS times. */
const VISIT_MODE = new URLSearchParams(location.search).has('visit');
// A stack visit opened from test mode (?visit=1&demo=1) uses the same short test barn as the visitor.
// Test tools exist only on a local copy (localhost or a file): on the hosted site there is no test mode at all.
const LOCAL_COPY = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
const TEST_MODE = LOCAL_COPY && (VISIT_MODE ? new URLSearchParams(location.search).has('demo') : (() => { try { return localStorage.getItem('cs.testMode') === '1'; } catch (e) { return false; } })());
const BARN_STOREYS = TEST_MODE ? 0 : 123;
// Each storey is 276 rows of the 1,740-row climb from table to skylight in the painting (820 coins), about 130 coins.
// HEIGHT_SCALE is how many times taller the barn is than in test mode; heights that belong to the barn scale with it.
const HEIGHT_SCALE = 1 + BARN_STOREYS * 276 / 1740;

/* ---------- icons (lucide-style, 24 grid, 1.5 stroke) ---------- */
const ICON = {
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  hammer:'<path d="m15 12-8.5 8.5a2.12 2.12 0 0 1-3-3L12 9"/><path d="M17.64 15 22 10.64"/><path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/>',
  factory:'<path d="M2 20V9l6 4V9l6 4V4h6v16Z"/><path d="M7 17h1M12 17h1M17 17h1"/>',
  cylinder:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/>',
  cog:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  landmark:'<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4Z"/>',
  pointer:'<path d="m9 9 5 12 1.8-5.2L21 14Z"/><path d="M7.2 2.2 8 5.1M5.1 8l-2.9-.8M14 4.1 12 6M6 12l-1.9 2"/>',
  base:'<path d="M3 21h18"/><rect x="5" y="15" width="14" height="4" rx="1"/><rect x="8" y="9" width="8" height="4" rx="1"/><path d="M12 3v4"/>',
  book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M9 7h6M9 11h4"/>',
  scale:'<path d="M12 3v18M7 21h10M5 7h14"/><path d="m5 7-3 7a3 3 0 0 0 6 0Z"/><path d="m19 7-3 7a3 3 0 0 0 6 0Z"/>',
  stamp:'<path d="M5 22h14"/><path d="M19.27 13.73A2.5 2.5 0 0 0 17.5 13h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1.5c0-.66-.26-1.3-.73-1.77Z"/><path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13"/>',
  zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9Z"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M16 8h.01M8 8h.01M8 16h.01M16 16h.01M12 12h.01"/>',
  shield:'<path d="M20 13c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V5l8-3 8 3Z"/>',
  chev:'<path d="m6 9 6 6 6-6"/>',
  vol:'<path d="M11 5 6 9H2v6h4l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  volx:'<path d="M11 5 6 9H2v6h4l5 4Z"/><path d="m22 9-6 6M16 9l6 6"/>'
};
const apprenticeIcon = 'assets/icons/apprentice-palms-192.webp';
const svg = (name, cls='i') => name === 'palms' ? `<img class="${cls} apprentice-icon" src="${apprenticeIcon}" alt="" />` : `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;

/* ---------- content ---------- */
const CATS = {
  auto:  {name:'Stacking tools', color:'var(--brass)', shape:'circle', growth:1.16},
  mult:  {name:'Multipliers', color:'var(--steel)', shape:'square', growth:1.6},
  chance:{name:'Chance bonuses', color:'var(--pale)', shape:'diamond', growth:1.7}
};
/* Economy, tuned on Cookie Clicker's numbers (see README):
   - tools cost 16% more for each one you own (helpers, gloves and fairies have set price lists), so the next one is always a little further off
   - each tier costs roughly 13 to 19 times the one before and pays itself back about twice as slowly,
     so a new tier arrives about twice as late as the last: ~1, 2, 9, 24, 46, 90 minutes for a keen player
   - every tool has four "twice as fast" upgrades, unlocked at 1, 5, 25 and 50 owned, priced at 10, 50, 500
     and 50,000 times the tool's base price: big doublings, but each one is earned and costs more than the last */
// Only this many helpers can be hired in a run; each one hangs in the stack scene.
const MAX_HELPERS = 7;
const TOOLS = [
  // id, name, icon, base price, coins per second, description
  ['apprentice', 'Helper', 'palms', 50, .5, 'Silent hands that stack for a small payout, and do your buying'],
  ['handpress', 'Hand press', 'hammer', 1500, 8, 'Strikes blanks one at a time'],
  ['steampress', 'Steam press', 'factory', 8200, 50, 'Keeps striking while you rest'],
  ['crane', 'Crane', 'factory', 2e9, 25000, 'Swings whole pallets of coins up to the top of the stack'],
  ['mill', 'Rolling mill', 'cylinder', 3e5, 300, 'Rolls metal into blanks by the sheet'],
  ['line', 'Minting line', 'cog', 5e6, 2000, 'A full line from blank to finished coin'],
  ['night', 'Night shift', 'moon', 8e7, 12000, 'Keeps every press running until morning'],
  ['vault', 'Vault', 'landmark', 9e8, 80000, 'Lends its reserve to your stack'],
  ['cart', 'Rail cart', 'layers', 1.7e11, 280000, 'Brings loaded wagons up a winding rail'],
  ['airship', 'Mint airship', 'cog', 3.8e12, 1000000, 'Ferries coin crates under a lifting balloon'],
  ['dragon', 'Mint dragon', 'zap', 2.2e13, 3700000, 'Carries whole vaults in its claws'],
  ['spaceship', 'Orbital freighter', 'zap', 1.3e14, 14000000, 'Winches cargo down from orbit'],
  ['foundry', 'Ringworld foundry', 'cog', 9e14, 52000000, 'Runs a ring of mints around the tower']
];
/* The long game. Each tool on sale has a long upgrade ladder: you spend most of your time improving what you have,
   and every upgrade of a tool costs less than the next new tool. A new tool is a rare event (roughly 45 minutes,
   then 4, 12, 27, 49, 82 and 134 hours with the game on screen, buying well and never toppling). */
const LADDER = ['steampress', 'crane', 'cart', 'airship', 'dragon', 'spaceship', 'foundry'];   // tools on sale, cheapest first
const LADDER_GROWTH = 1.22;        // each extra copy of a tool costs 22% more, so upgrading beats hoarding
const LADDER_LEVELS = 25;
const LADDER_FIRST = 4;            // the first upgrade costs up to 4 times the tool
const LADDER_TOP = .5;             // the last one costs half of the next tool
// levels 1 to 4 each double the tool (as they always have); every later level adds 12%
const upgradeMult = (id, level) => Math.pow(2, Math.min(level, 4)) * Math.pow(1.12, Math.max(0, level - 4));
// How many of the tool each level asks for: 1 at first, rising to as many as can be bought for under half the next
// new tool (24 at most), so no upgrade ever waits on a copy that costs more than something new.
const ladderReqs = (base, next) => {
  const most = Math.max(1, Math.min(24, 1 + Math.floor(Math.log(next * LADDER_TOP / base) / Math.log(LADDER_GROWTH))));
  return Array.from({length: LADDER_LEVELS}, (_, i) => 1 + Math.floor((most - 1) * Math.pow(i / (LADDER_LEVELS - 1), 2)));
};
const NUMERALS = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII'];
function ladderUpgrade(tool, base){
  const i = LADDER.indexOf(tool);
  const baseOf = id => TOOLS.find(t => t[0] === id)[3];
  const next = i + 1 < LADDER.length ? baseOf(LADDER[i + 1]) : base * 40;
  const first = Math.min(base * LADDER_FIRST, next * LADDER_TOP / 10), step = Math.pow(next * LADDER_TOP / first, 1 / (LADDER_LEVELS - 1));
  return {base: first, prices: Array.from({length: LADDER_LEVELS}, (_, n) => +(first * Math.pow(step, n)).toPrecision(3)),
    max: LADDER_LEVELS, reqs: ladderReqs(base, next),
    levelNames: Array.from({length: LADDER_LEVELS}, (_, n) => TOOL_UPGRADE_NAMES[tool][n % 4] + NUMERALS[Math.floor(n / 4)])};
}
// Tools not on sale keep four doublings: [owned needed, price as a multiple of base]
const TOOL_TIERS = [[1, 8], [5, 30], [15, 180], [30, 1200]];
const TOOL_UPGRADE_NAMES = {
  apprentice: ['Patient hands', 'Quiet hands', 'Tireless hands', 'Bound hands'],
  fairy: ['Fairy dust', 'Moonlit wings', 'Fairy ring', 'Fairy court'],
  handpress: ['Oiled lever', 'Iron dies', 'Twin dies', 'Press guild'],
  steampress: ['Copper boiler', 'Pressure valve', 'Coal cart', 'Engine house'],
  crane: ['Steel cable', 'Counterweight', 'Long jib', 'Sky crane'],
  mill: ['Steel rollers', 'Water wheel', 'Ingot chute', 'Mill town'],
  line: ['Conveyor belt', "Inspector's eye", 'Second line', 'Minting hall'],
  night: ['Lantern oil', 'Strong coffee', 'Double shift', 'Sleepless town'],
  vault: ['Iron door', 'Deep cellar', "Lenders' guild", 'Bottomless vault'],
  cart: ['Steel axles', 'Double wagons', 'Elevated tracks', 'Gold rail'],
  airship: ['Silk envelope', 'Twin propellers', 'Cargo gondola', 'Royal flotilla'],
  dragon: ['Bronze saddle', 'Ember harness', 'Twin vaults', 'Crown of embers'],
  spaceship: ['Ion thrusters', 'Cargo clamps', 'Orbital dock', 'Sunward fleet'],
  foundry: ['Heat shields', 'Twin rings', 'Stellar furnaces', 'Crown of mints']
};
// Prices set by hand, one per purchase (the last repeats if more could be bought)
const HELPER_PRICES = [50, 200, 1000, 4000, 15000, 50000, 140000];
// Helper upgrade, the arrow on the Helper button: each level makes helpers place coins 50% faster
const HELPER_UP_STEP = 1.5, HELPER_UP_PRICES = [100, 300, 1000, 3000, 10000, 30000, 1e5, 3e5, 1e6, 3e6];
// Gloves: each pair adds 25% to the coins every click places (compounding). Priced like helpers, a little gentler.
const GLOVES_STEP = 1.25, GLOVES_PRICES = [40, 90, 160, 300, 600, 1200, 2500, 7000, 18000, 40000, 85000, 180000];
// Coin fairies: rare and dear. Each one multiplies coins per second by 1.5; later fairies ask for progressively larger reserves.
const MUSIC_PRICES = [120, 300, 700, 1600, 3600, 8500, 20000, 50000];   // music box: steady clicking builds a tune
const MUSIC_PER_NOTE = .02, MUSIC_MAX_NOTES = 10;   // each box: +2% per note, up to 10 notes, so +20% a box in full swing
const FAIRY_STEP = 1.5, FAIRY_PRICES = [7777, 80000, 1000000, 16000000, 300000000, 6500000000, 160000000000];
const TOOL_PLURALS = {apprentice:'Helpers', fairy:'Coin fairies', handpress:'Hand presses', steampress:'Steam presses', mill:'Rolling mills', crane:'Cranes', line:'Minting lines', night:'Night shifts', vault:'Vaults', cart:'Rail carts', airship:'Mint airships', dragon:'Mint dragons', spaceship:'Orbital freighters', foundry:'Ringworld foundries'};
const ALL_UPGRADES = [
  // the tools list runs Helper, Gloves, Support sticks, Coin fairy, then the presses and the rest.
  // Gloves, sticks and the fairy show as ??? until you have earned a third of their price.
  ...TOOLS.map(([id, name, icon, base, cps, desc]) => ({id, cat:'auto', name, icon, base, growth: LADDER.includes(id) ? LADDER_GROWTH : 1.16, max: id === 'apprentice' ? MAX_HELPERS : 40, cps, desc,
    prices: id === 'apprentice' ? HELPER_PRICES : undefined,
    effect: id === 'apprentice' ? `Up to ${MAX_HELPERS} helpers in all` : ''})).flatMap(u => u.id !== 'apprentice' ? [u] : [u,
    {id:'spacesuit', cat:'auto', name:'Spacesuits', icon:'pointer', base:2e7, max:1, reveal:true, effect:'Sold once your stack reaches space (100 km). Your helpers suit up and work 50% faster', desc:'Pressurised, polished and ready for the long way up'},
    {id:'gloves', cat:'auto', name:'Gloves', icon:'pointer', base:GLOVES_PRICES[0], prices:GLOVES_PRICES, max:GLOVES_PRICES.length, reveal:true, effect:'+25% coins per click each pair', desc:'Golden gloves. Every pair you wear makes each strike land heavier'},
    {id:'musicbox', cat:'auto', name:'Music box', icon:'pointer', base:MUSIC_PRICES[0], prices:MUSIC_PRICES, max:MUSIC_PRICES.length, reveal:true, effect:'Steady clicking builds a tune: +2% coins per click for each note (up to 10), for each box', desc:'A little wind-up tune. Strike in time with it and every note makes the next one land heavier'},
    {id:'sticks', cat:'auto', name:'Support sticks', icon:'layers', base:250, growth:1.6, max:10, reveal:true, effect:'8% less wobble and 5% less lean each', desc:'Build a pair of supports, then reinforce it with stronger wood and metalwork'},
    {id:'fairy', cat:'auto', name:'Coin fairy', icon:'pointer', base:FAIRY_PRICES[0], prices:FAIRY_PRICES, max:FAIRY_PRICES.length, reveal:true, effect:'Coins per second ×1.5 each, and rare coins 10% more often', desc:'A rare winged thing. Few ever see one; those who do find their whole stack quickening'}]),
  // the arrow on the Helper button: not a tile of its own
  {id:'helperup', cat:'auto', name:'Faster helpers', icon:'pointer', base:HELPER_UP_PRICES[0], prices:HELPER_UP_PRICES, max:HELPER_UP_PRICES.length, inline:'apprentice',
    effect:'Helpers place coins 50% faster each level', desc:'Teach your helpers a quicker hand'},
  {id:'hands', cat:'mult', name:'Steady hands', icon:'pointer', base:50, growth:1.8, max:3, effect:'+1 safe click per second and 3% less wobble, each (7 a second always topples)', desc:'A charm that sets the palms firm. Steadier hands, and they stay that way for good'},
  {id:'lucky', cat:'chance', name:'Lucky strike', icon:'zap', base:2000, growth:1.7, max:10, effect:'+2% chance of a ×10 click', desc:'Some clicks strike ten coins at once', reveal:true},
  {id:'assay', cat:'mult', name:'Assay scale', icon:'scale', base:5e4, growth:100, max:3, effect:'Each click also earns 1% of your per second', desc:'Weighs every strike against the work of your tools', reveal:true},
  // Each tool's four doubling upgrades: one arrow on the tool's tile with four levels, each unlocked by owning
  // 1, 5, 15 and 30 of that tool and priced at 8, 30, 180 and 1,200 times its base price.
  ...TOOLS.filter(([tool]) => tool !== 'apprentice').map(([tool, toolName, icon, base]) => ({
    id: tool + '_up', cat:'auto', name: toolName + ' upgrades', icon, base: base * TOOL_TIERS[0][1], prices: TOOL_TIERS.map(([, m]) => base * m),
    max: TOOL_TIERS.length, reqs: TOOL_TIERS.map(([req]) => req), levelNames: TOOL_UPGRADE_NAMES[tool], inline: tool,
    effect: `Each level makes ${TOOL_PLURALS[tool].toLowerCase()} twice as fast`, desc: `Unlocked by owning ${TOOL_TIERS.map(([r]) => r).join(', ')} ${TOOL_PLURALS[tool].toLowerCase()}`,
    ...(LADDER.includes(tool) ? {...ladderUpgrade(tool, base),
      effect: `Levels 1 to 4 make ${TOOL_PLURALS[tool].toLowerCase()} twice as fast; later levels add 12% each`,
      desc: 'Improve the ones you have while you save for something new'} : {})
  })),
  // Empty slots for tools and enchantments still to come: always "???", never buyable. Fill one in by giving it
  // a real id, name, price and effect (and drop the placeholder flag).
  ...Array.from({length: 8}, (_, i) => ({id: 'slot_tool_' + (i + 1), cat:'auto', name:'Coming soon', icon:'pointer', base:0, max:1, placeholder:true, desc:'A tool still to be added'})),
  // Wild enchantments: bought once and kept until the stack falls. Those with a cooldown are cast from their tile.
  // newest enchantments first
  {id:'timespell', cat:'mult', name:'Time Spell', icon:'zap', base:1e5, max:1, cd:240, effect:'Cast: time freezes for 15 s. The stack holds still and cannot topple', desc:'One quiet moment, all to yourself'},
  {id:'rainspell', cat:'mult', name:'Rain Spell', icon:'zap', base:4e5, max:1, cd:240, effect:'Cast: 10 s of coin rain. Sweep over the coins to collect them', desc:'Hold out your hands'},
  {id:'crewspell', cat:'mult', name:'Crew Spell', icon:'zap', base:4e6, max:1, cd:300, effect:'Cast: seven ghost helpers join for 60 s. Everything earns 60% more', desc:'Old hands, back for one more shift'},
  {id:'gambler', cat:'mult', name:"Gambler's Spell", icon:'dice', base:2e7, max:1, cd:600, effect:'Cast: heads doubles your coins, tails halves them (at most 30 minutes of earnings either way)', desc:'Feeling lucky?'},
  {id:'featherfall', cat:'mult', name:'Featherfall', icon:'zap', base:2e8, max:1, cd:1800, passive:true, effect:'A falling stack floats down: stack and coins are lost, tools are kept. Recharges in 30 minutes', desc:'Lighter than bad luck'},
  {id:'mighty', cat:'mult', name:'Production Spell', icon:'zap', base:5000, max:1, effect:'Every helper glows and works twice as fast', desc:'A bottled boost for the whole crew'},
  {id:'phoenix', cat:'mult', name:'Phoenix Coin', icon:'zap', base:20000, max:1, cd:600, passive:true, effect:'A falling stack rises again at half height and keeps everything. Recharges in 10 minutes', desc:'A coin that has been through the fire and came back'},
  // kept for later, not in the store
  {id:'base', cat:'mult', name:'Wider base', icon:'base', base:300, max:10, effect:'+1 safe click per second', desc:'The stack takes one more click per second before it leans'},
  {id:'ledger', cat:'mult', name:'Ledger', icon:'book', base:500, max:20, effect:'+5% all output', desc:'Careful books add 5% to everything you earn'},
  {id:'mark', cat:'mult', name:'Mint mark', icon:'stamp', base:20000, max:10, effect:'+25% click power', desc:'Stamped coins are worth a quarter more'},
  {id:'nerves', cat:'chance', name:'Steady nerves', icon:'shield', base:3000, max:5, effect:'+10% chance a fast click adds no lean', desc:'Some rushed clicks land clean'},
  {id:'misprint', cat:'chance', name:'Misprint', icon:'dice', base:8000, max:10, effect:'+0.5% chance per click', desc:'A rare flawed coin is worth a minute of output'}
];
// Every price in the store, set price lists included, times this. The one knob for how long the game takes:
// at 5 a perfect player reaches the skylight in about 11 minutes and the first hand press in about 14.
const PRICE_SCALE = 5;
for (const u of ALL_UPGRADES){
  if (u.prices) u.prices = u.prices.map(p => p * PRICE_SCALE);
  u.base *= PRICE_SCALE;
}
// Tools and their upgrades cost 15% less (enchantments keep their price). worker/economy.mjs holds the same numbers.
const TOOL_PRICE = .85;
// upgrades (the arrow buttons, including more gloves, sticks and fairies) take a further 15% off
const UPGRADE_PRICE = .85;
const isUpgrade = u => !!u.inline || ['gloves', 'sticks', 'fairy'].includes(u.id);
// every tool price is a round number: steps of 50 under 1,000, then steps of 100
const roundPrice = p => p < 1000 ? Math.max(50, Math.round(p / 50) * 50) : Math.round(p / 100) * 100;
for (const u of ALL_UPGRADES){
  if (u.cat !== 'auto' || u.placeholder) continue;
  const off = TOOL_PRICE * (isUpgrade(u) ? UPGRADE_PRICE : 1);
  if (u.prices){ u.prices = u.prices.map(p => roundPrice(p * off)); u.base = u.prices[0]; }
  else u.base = u.growth ? Math.round(u.base * off) : roundPrice(u.base * off);   // growing prices are rounded as they are worked out
}
// A new tool unlocks once you own enough of the one before it. Coin fairies and spacesuits block nothing.
// Only the first purchase is gated, so anything already owned stays. worker/economy.mjs holds the same list.
const TOOL_NEEDS = {gloves:'apprentice', sticks:'gloves', fairy:'sticks', steampress:'sticks', crane:'steampress',
  cart:'crane', airship:'cart', dragon:'airship', spaceship:'dragon', foundry:'spaceship'};
const TOOL_NEEDS_COUNT = 2;
for (const u of ALL_UPGRADES) if (TOOL_NEEDS[u.id]) u.needs = [TOOL_NEEDS[u.id], TOOL_NEEDS_COUNT];
// Everything advances together: a tool may only be a fifth of its maximum ahead of the tool before it (as a share of
// each one's maximum), so no tool races ahead while the others stay low. Helpers set the pace for everything.
const PACE_AHEAD = .2;
for (const u of ALL_UPGRADES) if (TOOL_NEEDS[u.id]) u.pace = [TOOL_NEEDS[u.id], PACE_AHEAD];
// The store sells tools only (with their upgrade arrows). The enhancements and the music box are kept here for later.
// Tools still waiting for their picture are not sold. Give one an icon in ICON_IMAGES (js/store.js), take it off this
// list, and it returns to the store, upgrade arrow and all.
const UNSOLD_TOOLS = ['handpress', 'mill', 'line', 'night', 'vault'];
const STORE_IDS = ALL_UPGRADES.filter(u => u.cat === 'auto' && !u.placeholder && u.id !== 'musicbox' && !UNSOLD_TOOLS.includes(u.id) && !UNSOLD_TOOLS.some(t => u.id === t + '_up')).map(u => u.id);
const STORE_TOOLS = TOOLS.map(t => t[0]).filter(id => !UNSOLD_TOOLS.includes(id));   // the tools on sale, in order
const UPGRADES = ALL_UPGRADES.filter(u => STORE_IDS.includes(u.id) || (u.cat === 'mult' && (u.placeholder || u.cd || u.id === 'mighty')));
const U = Object.fromEntries(UPGRADES.map((u,i) => [u.id, Object.assign(u,{index:i})]));
const ACH = [
  {id:'ten', name:'First ten', desc:'Stack 10 coins', target:10, val:s=>s.bestStack, reward:50},
  {id:'hundred', name:'Steady tower', desc:'Stack 100 coins', target:100, val:s=>s.bestStack, reward:500},
  {id:'thousand', name:'High rise', desc:'Stack 1,000 coins', target:1000, val:s=>s.bestStack, reward:8000},
  {id:'topple', name:'Butterfingers', desc:'Topple a stack', target:1, val:s=>s.toppled, reward:100},
  {id:'pocket', name:'Pocket money', desc:'Earn 1,000 coins in total', target:1000, val:s=>s.earnedAll, reward:200},
  {id:'crew', name:'Crew of ten', desc:'Own 10 auto-stackers', target:10, val:()=>autoCount(), reward:1000},
  {id:'million', name:'Millionaire', desc:'Earn 1 million coins in total', target:1e6, val:s=>s.earnedAll, reward:50000},
  {id:'melt', name:'Back to the furnace', desc:'Melt down once', target:1, val:s=>s.meltdowns, reward:10000},
  {id:'shine', name:'Glint in the dust', desc:'Catch a shining coin', target:1, val:s=>s.shines, reward:500}
];
