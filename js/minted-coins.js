'use strict';
/* Original engravings inspired by circulation and collector coins. Coordinates use a 100-unit face. */
function mintedCoins(copper, silver, gold){
  const bronze = ['#42261a','#7d5231','#aa794d','#cda474','#f4d6a8'];
  const nickel = ['#35382f','#5e6355','#8a8e7b','#b6bda9','#ebedda'];
  const designs = [
    ['Canadian cent','1¢','CANADA','Twin maple leaves on a twig, the cent drawn by G. E. Kruger Gray. This one is a 1964 coin.',bronze,0,'M50 25l5 13 8-5-2 12 10-2-4 8 6 3-17 8 1 6-7-2-7 2 1-6-17-8 6-3-4-8 10 2-2-12 8 5z M50 49v25'],
    ['Australian kangaroos','A$1','AUSTRALIA','Five kangaroos on the Australian one-dollar coin.',gold,0,'M24 60q10-3 19-14l11-4 9-9 1-11 4 10 7-7-1 12-8 7 7 2 4 6-5 3-7-5-8 7-1 7 8 6h-10l-6-8-9 2-14-2z M43 60l-6 11h-8'],
    ['Swiss franc','1 FR','HELVETIA','Helvetia with her spear and shield on the silver franc of 1967.',silver,0,'M46 34h8v11h11v8H54v11h-8V53H35v-8h11z M46 72Q24 59 27 39m27 33Q76 59 73 39M28 47l8 4m-5 5 8 2m-3 6 7 1m29-18-8 4m5 5-8 2m3 6-7 1'],
    ['South African Krugerrand','1 oz','SOUTH AFRICA','A springbok bounding across a one-ounce silver Krugerrand, 2022.',silver,0,'M24 50l8 2 10-6 18 1 5-7 1-10 6-4 7 4-6 5-3 12-9 12-19 1-9 8-9 2 6-6 6-10m24 5 4 7 10-1m-13-6-4 11h-7m17-40-2-8m6 7 1-8'],
    ['Brazilian hummingbird real','R$1','BRASIL','A hummingbird on the bimetal real struck for the currency’s 25th anniversary, 2019.',copper,0,'M25 52l17-3q5-8 13-4l8 3 14-6-10 10q-3 10-15 9l-12 10 6-13z M49 46l-8-19 11 6 6 12m-4-2 8-14 3 12-5 6m12 18q-9-9-12 1 5 9 12-1z'],
    ['Norwegian krone','1 KR','NORGE','A crowned monogram ringed by a wreath on the holed krone of 1940.',nickel,0,'M31 36q2-10 10-8l25 27q6 7 0 14-7 6-14-2L30 45q-5-5 1-9z M69 36q-2-10-10-8L34 55q-6 7 0 14 7 6 14-2l22-22q5-5-1-9z',{hole:true}],
    ['Czech lion','2 Kč','ČESKO','The crowned double-tailed lion on the Czech two-koruna coin.',nickel,0,'M45 35l2-10 5 5 4-6 4 7 5-4-2 10-10 3-6-3z M48 41l-8 6-7-6-5 4 9 11 11-4-2 8-12 6 3 5 14-5 7-9 7 4 2 9 7-1-2-14-12-7 1-9m1 13q17 1 13-10t-2-11m-9 21q13-3 7-12t-2-10',{sides:11}],
    ['Mexican peso','1 PESO','MÉXICO','The rayed cap of liberty on the silver peso of 1909.',bronze,0,'M50 25l6 13 13-7-6 13 13 6-13 6 6 13-13-7-6 13-6-13-13 7 6-13-13-6 13-6-6-13 13 7z M43 46h3m8 0h3m-7 1v5m-7 4q7 6 14 0',{center:silver}],
    ['Chinese peony yuan','1 YUAN','ZHONGGUO','A peony spray beside the numeral on the Chinese one-yuan coin.',nickel,0,'M49 71q8-13 7-28M50 63q-5-14-15-16 1 12 15 16zm3-7q13-9 21-4-7 10-21 4zM55 43q-16 3-14-8 7-5 13 4-3-13 5-15 8 5 1 14 10-9 15-1-2 10-15 6-2 11-8 8-5-4 3-8z'],
    ['South Korean crane','500 WON','KOREA','A red-crowned crane in flight on the silver-coloured 500 won.',silver,0,'M24 54l19-7-15-15 20 6 10 10 8-8 4-10 8-2 8 4-11 2-6 15-10 8-13 3-22 12 9-11z M39 45l12 7m-21 9 15-4m4-17 6 7'],
    ['Singapore koi','S$1','SINGAPORE','A koi carp and lotus pod on the one-tenth ounce gold Singapore dollar.',gold,90,'M29 56q4-19 21-25l12 2 10 10-12 1 13 7-10 3 6 4-11 1 7 9-14-3-5 9-5-11-10 3 4-9z M49 38q-9 6-12 16m14-11-6 12m12-11h3',{center:silver}],
    ['New Zealand koruru','10¢','AOTEAROA','The carved Māori koruru face on New Zealand’s 10 cent coin.',copper,155,'M40 34q1-11 11-10 12 1 14 13l-6 10-12-1z M47 36h2m9 1h2m-11 4 7 1m-6 4-9 9-7 12 5 4 9-9 3 9 6-1 2-10 8 9 6-4-10-15-7-5m-10 10 11 2'],
    ['Thai temple','10 BAHT','THAILAND','A layered skyline inspired by the temple on the ten-baht coin.',silver,290,'M31 69h38m-34-4h30m-27-5h24m-20-4h16l-3-5H45zm4-5h8l-2-6h-4zm2-6h4L50 29z M29 64l3-14 3 14m30 0 3-15 3 15m-32-6 2-11 2 9m14 0 2-9 2 11',{center:gold}],
    ['UAE dirham','1 AED','EMIRATES','A dallah coffee pot on the one-dirham coin.',silver,390,'M41 57q1-12 8-19h9q9 9 10 23-1 8-16 9-13-1-13-7z M46 38l3-6h8l5 6zM53 33v-7m12 18q13-3 10 8l-8 8m-25-4Q30 48 25 42l3-4 14 9'],
    ['Turkish lira','1 LIRA','TÜRKİYE','The gold ring and silver centre of the Turkish one-lira coin, 2024.',bronze,540,'M57 31a19 19 0 1 0 1 33 15 15 0 1 1-1-33z M63 40l3 7 8 1-6 5 2 7-7-4-6 4 2-7-6-5 8-1z',{center:silver}],
    ['Egyptian World Food Day pound','1 EGP','EGYPT','The silver pound of 1981 for World Food Day, with a harvest scene in the style of ancient Egyptian relief.',silver,650,'M35 62l6-17-3-7 3-9 9-4 9 4 3 9-3 7 6 17-10 6H45z M43 38l3 10 4 4 4-4 3-10m-12 1 3 1m4 0 3-1m-5 13-2 9h4zm-8-5-5 15m8-11-3 14m16-18 5 15m-8-11 3 14',{center:gold}],
    ['Kenyan shilling','20 KSH','KENYA','The coat of arms on the bimetal Kenyan 20 shilling coin, 1998.',silver,880,'M27 55l5-6 13-1 8-6 3-8 8-3 7 4 5 7-7 4-5-1-4 10-9 4-2 9h-7l3-11-9 2-5 10h-7l6-11z M30 52q-12-3-10-12m44 5 4-8m-7 13 5-3',{center:bronze}],
    ['Canadian loonie','C$1','CANADA','The loon on the eleven-sided Canadian dollar, here the 1867–1992 commemorative.',gold,1250,'M24 56l12 2q4-8 16-6l7 3 1-12q2-9 9-8l10 4-11 3-1 12 7 6q-5 7-22 8-20 0-28-12z M29 72h12m5 2h15m4-3h10m-34-9 12-4 8 4',{sides:11}],
    ['Icelandic Leifur Eiríksson','1000 KR','ÍSLAND','Leifur Eiríksson on the 2000 silver commemorative, struck for a thousand years since he reached North America.',nickel,1850,'M25 46l11 4q5-8 20-11l9-8 2 9q9 2 13 7-6 9-19 12l-8 7-2-6q-11-1-16-6l-10 7 3-8z M60 43q-5 6-2 11m10-8h2m-19 0-7 7m-17 12q6 3 12 0t12 0'],
    ['Peruvian half sol de oro','½ SOL','PERÚ','The coat of arms on the copper-coloured half sol de oro of 1976.',gold,3200,'M50 26l3 10 8-7-1 11 10-4-5 9 10 1-8 6 8 5-10 1 5 9-10-4 1 11-8-7-3 10-3-10-8 7 1-11-10 4 5-9-10-1 8-5-8-6 10-1-5-9 10 4-1-11 8 7z M44 47h2m8 0h2m-6 1v6m-6 3q6 5 12 0']
  ];
  return designs.map(([name, value, legend, description, rim, unlock, engraving, shape]) =>
    ({name, value, legend, description, rim, unlock, engraving, ...shape}));
}

function mintCoinFace(coin, index){
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 400;
  const c = canvas.getContext('2d');
  c.scale(4, 4);
  function outline(radius, sides){
    const p = new Path2D();
    if (!sides) p.arc(50, 50, radius, 0, Math.PI * 2);
    else {
      for (let n = 0; n < sides; n++){
        const a = (n / sides - .25) * Math.PI * 2;
        p[n ? 'lineTo' : 'moveTo'](50 + Math.cos(a) * radius, 50 + Math.sin(a) * radius);
      }
      p.closePath();
    }
    return p;
  }
  function metal(radius, palette, sides, stops){
    const p = outline(radius, sides), l = c.createLinearGradient(15, 10, 84, 94);
    stops.forEach(([at, shade]) => l.addColorStop(at, palette[shade]));
    c.fillStyle = l; c.fill(p);
    c.strokeStyle = palette[0]; c.lineWidth = .85; c.stroke(p);
  }
  metal(49, coin.rim, coin.sides, [[0,4],[.32,2],[.51,4],[.81,1],[1,3]]);
  metal(45, coin.rim, coin.sides, [[0,3],[.29,2],[.53,3],[.79,2],[1,1]]);
  if (coin.center) metal(32, coin.center, 0, [[0,4],[.45,3],[.7,2],[1,1]]);

  c.save();
  c.clip(outline(44, coin.sides));
  let seed = index + 17;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  for (let i = 0; i < 2100; i++){
    const x = rand() * 100, y = rand() * 100;
    c.fillStyle = i % 2 ? '#fff2cc18' : '#30180c17';
    c.fillRect(x, y, .12 + rand() * .38, .2);
  }
  c.restore();
  for (let i = 0; i < 64; i++){
    const a = i / 64 * Math.PI * 2;
    const r = coin.sides ? 42.7 : 43.7, x = 50 + Math.cos(a)*r, y = 50 + Math.sin(a)*r;
    c.fillStyle = coin.rim[1]; c.fillRect(x, y, .7, .7);
    c.fillStyle = coin.rim[4]; c.fillRect(x - .26, y - .3, .54, .54);
  }
  const relief = coin.center || coin.rim, mark = new Path2D(coin.engraving);
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = 2.4;
  c.strokeStyle = relief[4]; c.stroke(mark);
  c.translate(.52, .7);
  c.strokeStyle = relief[0]; c.lineWidth = 1.15; c.stroke(mark);
  c.translate(-.52, -.7);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [text, y, size] of [[coin.legend, 20.5, 6.5], [coin.value, 80.5, 8.7]]){
    c.font = `bold ${size}px Georgia, serif`;
    c.fillStyle = relief[4]; c.fillText(text, 50, y, 62);
    c.fillStyle = relief[0]; c.fillText(text, 50 + .32, y + .53, 62);
  }
  if (coin.hole){
    c.strokeStyle = relief[4]; c.lineWidth = 1.4; c.stroke(outline(8.4));
    c.globalCompositeOperation = 'destination-out';
    c.fill(outline(7.6));
  }
  return canvas;
}
