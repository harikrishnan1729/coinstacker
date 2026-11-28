'use strict';
/* Icons, upgrade definitions and achievements */

/* ---------- icons (lucide-style, 24 grid, 1.5 stroke) ---------- */
const ICON = {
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
const apprenticeIcon = 'assets/icons/apprentice-palms.png';
const svg = (name, cls='i') => name === 'palms' ? `<img class="${cls} apprentice-icon" src="${apprenticeIcon}" alt="" />` : `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;

/* ---------- content ---------- */
const CATS = {
  auto:  {name:'Stacking tools', color:'var(--brass)', shape:'circle', growth:1.15},
  mult:  {name:'Multipliers', color:'var(--steel)', shape:'square', growth:1.6},
  chance:{name:'Chance bonuses', color:'var(--pale)', shape:'diamond', growth:1.7}
};
const ALL_UPGRADES = [
  {id:'apprentice', cat:'auto', name:'Helper', icon:'palms', base:700, max:100, cps:3, desc:'Silent hands that stack for a small payout, and do your buying'},
  {id:'sticks', cat:'auto', name:'Support sticks', icon:'layers', base:200, max:10, effect:'8% less wobble and 5% less lean each', desc:'Plain wooden props, the old way to steady a stack. Weak, but they help a little'},
  {id:'handpress', cat:'auto', name:'Hand press', icon:'hammer', base:1100, max:80, cps:6, desc:'Strikes blanks one at a time'},
  {id:'steampress', cat:'auto', name:'Steam press', icon:'factory', base:12000, max:80, cps:40, desc:'Keeps striking while you rest'},
  {id:'mill', cat:'auto', name:'Rolling mill', icon:'cylinder', base:130000, max:60, cps:220, desc:'Rolls metal into blanks by the sheet'},
  {id:'line', cat:'auto', name:'Minting line', icon:'cog', base:1.4e6, max:60, cps:1200, desc:'A full line from blank to finished coin'},
  {id:'night', cat:'auto', name:'Night shift', icon:'moon', base:2e7, max:50, cps:7000, desc:'Keeps every press running until morning'},
  {id:'vault', cat:'auto', name:'Vault', icon:'landmark', base:3.3e8, max:50, cps:45000, desc:'Lends its reserve to your stack'},
  {id:'hands', cat:'mult', name:'Steady hands', icon:'pointer', base:50, max:25, effect:'1% less wobble when placing a coin, each', desc:'A charm that sets the palms firm. Steadier hands, and they stay that way for good'},
  {id:'base', cat:'mult', name:'Wider base', icon:'base', base:300, max:10, effect:'+1 safe click per second', desc:'The stack takes one more click per second before it leans'},
  {id:'ledger', cat:'mult', name:'Ledger', icon:'book', base:500, max:20, effect:'+5% all output', desc:'Careful books add 5% to everything you earn'},
  {id:'assay', cat:'mult', name:'Assay scale', icon:'scale', base:5000, max:10, effect:'+1% of per second on each click', desc:'Each click also earns a share of your per second output'},
  {id:'mark', cat:'mult', name:'Mint mark', icon:'stamp', base:20000, max:10, effect:'+25% click power', desc:'Stamped coins are worth a quarter more'},
  {id:'lucky', cat:'chance', name:'Lucky strike', icon:'zap', base:1000, max:10, effect:'+2% chance of a ×10 click', desc:'Some clicks strike ten coins at once'},
  {id:'nerves', cat:'chance', name:'Steady nerves', icon:'shield', base:3000, max:5, effect:'+10% chance a fast click adds no lean', desc:'Some rushed clicks land clean'},
  {id:'misprint', cat:'chance', name:'Misprint', icon:'dice', base:8000, max:10, effect:'+0.5% chance per click', desc:'A rare flawed coin is worth a minute of output'}
];
// The store currently offers two tools and one enhancement; add ids here to bring others back.
const STORE_IDS = ['apprentice', 'sticks', 'hands'];
const UPGRADES = ALL_UPGRADES.filter(u => STORE_IDS.includes(u.id));
const U = Object.fromEntries(UPGRADES.map((u,i) => [u.id, Object.assign(u,{index:i})]));
const ACH = [
  {id:'ten', name:'First ten', desc:'Stack 10 coins', target:10, val:s=>s.bestStack, reward:50},
  {id:'hundred', name:'Steady tower', desc:'Stack 100 coins', target:100, val:s=>s.bestStack, reward:500},
  {id:'thousand', name:'High rise', desc:'Stack 1,000 coins', target:1000, val:s=>s.bestStack, reward:8000},
  {id:'topple', name:'Butterfingers', desc:'Topple a stack', target:1, val:s=>s.toppled, reward:100},
  {id:'pocket', name:'Pocket money', desc:'Earn 1,000 coins in total', target:1000, val:s=>s.earnedAll, reward:200},
  {id:'crew', name:'Crew of ten', desc:'Own 10 auto-stackers', target:10, val:()=>autoCount(), reward:1000},
  {id:'million', name:'Millionaire', desc:'Earn 1 million coins in total', target:1e6, val:s=>s.earnedAll, reward:50000},
  {id:'melt', name:'Back to the furnace', desc:'Melt down once', target:1, val:s=>s.meltdowns, reward:10000}
];
