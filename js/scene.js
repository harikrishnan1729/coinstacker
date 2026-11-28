'use strict';
/* Canvas and layer references, painted sky */

/* ---------- stack canvas ---------- */
const cv = $('stackCanvas'), cx2 = cv.getContext('2d');
const ghost = $('stackGhost'), gx = ghost.getContext('2d');
const scaleCv = $('stackScale'), sx = scaleCv.getContext('2d');
const treesBack = $('treesBack'), tbx = treesBack.getContext('2d');
const treesFront = $('treesFront'), tfx = treesFront.getContext('2d');
const tabletop = $('stage').parentElement;
// Layers moved by the camera, written directly so a camera step only touches these elements.
const farmhouseLayers = [...tabletop.querySelectorAll('.farmhouse-picture')];
const tablePropsEl = tabletop.querySelector('.table-props'), floorEl = tabletop.querySelector('.farmhouse-floor');
let farmhouseX = 0, cvRect = null;
const canvasRect = () => cvRect || (cvRect = cv.getBoundingClientRect());
addEventListener('scroll', () => { cvRect = null; }, {capture: true, passive: true});

/* ---------- sky: realistic cumulus drawn once into a tileable texture ---------- */
(() => {
  const TW = 960, TH = 1280;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rand = rng(20261128);
  const puff = (c, x, y, r, inner, outer) => {
    const g = c.createRadialGradient(x - r * .22, y - r * .28, r * .08, x, y, r);
    g.addColorStop(0, inner); g.addColorStop(.62, inner); g.addColorStop(1, outer);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  };
  function cumulus(w, h) {
    const pad = 40, cnv = document.createElement('canvas');
    cnv.width = Math.ceil(w + pad * 2); cnv.height = Math.ceil(h * 1.5 + pad * 2);
    const c = cnv.getContext('2d'), cx = cnv.width / 2, base = pad + h * 1.15;
    const n = Math.round(34 + w / 9), pts = [];
    for (let i = 0; i < n; i++) {
      const u = rand() * 2 - 1, dome = Math.sqrt(Math.max(0, 1 - u * u * .94));
      const lift = Math.pow(rand(), .8) * dome * h * 1.0;
      pts.push({x: cx + u * w * .5, y: base - lift - h * .1, r: h * (.12 + .27 * dome * (.45 + rand() * .65))});
    }
    pts.sort((a, b) => b.y - a.y);
    // body: soft white puffs with feathered edges
    for (const q of pts) puff(c, q.x, q.y, q.r, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'source-atop';
    // lighting: cool blue-grey in the lower body, fading to pure white on top
    const shade = c.createLinearGradient(0, base - h * 1.05, 0, base + h * .05);
    shade.addColorStop(0, 'rgba(120,150,195,0)'); shade.addColorStop(.45, 'rgba(120,150,195,.16)'); shade.addColorStop(1, 'rgba(98,126,172,.7)');
    c.fillStyle = shade; c.fillRect(0, 0, cnv.width, cnv.height);
    // crevices between puffs give the cauliflower texture
    for (let i = 0; i < n * .8; i++) {
      const q = pts[Math.floor(rand() * pts.length)];
      puff(c, q.x + q.r * .35, q.y + q.r * .5, q.r * .5, 'rgba(150,172,208,.38)', 'rgba(150,172,208,0)');
    }
    // sunlit rims on the upper left, slightly warm
    for (const q of pts) if (q.y < base - h * .3) puff(c, q.x - q.r * .3, q.y - q.r * .38, q.r * .52, 'rgba(255,251,238,.95)', 'rgba(255,251,238,0)');
    // flatten and feather the base like a real cumulus
    c.globalCompositeOperation = 'destination-out';
    const fade = c.createLinearGradient(0, base - h * .16, 0, base + h * .14);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = fade; c.fillRect(0, base - h * .16, cnv.width, h * .7);
    return cnv;
  }
  function wisp(len, th, a) {
    const cnv = document.createElement('canvas');
    cnv.width = len + 80; cnv.height = th * 8 + 40;
    const c = cnv.getContext('2d'); c.filter = 'blur(' + Math.max(2, th * .35) + 'px)';
    for (let i = 0; i < 5; i++) {
      const x = 40 + len * (.1 + rand() * .7), w = len * (.3 + rand() * .45), y = cnv.height / 2 + (rand() - .5) * th * 3;
      const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, w / 2, th * (.5 + rand() * .6), (rand() - .5) * .08, 0, Math.PI * 2); c.fill();
    }
    return cnv;
  }
  const tile = document.createElement('canvas'); tile.width = TW; tile.height = TH;
  const t = tile.getContext('2d');
  const place = (img, x, y) => {
    for (const dx of [-TW, 0, TW]) for (const dy of [-TH, 0, TH]) {
      const px = x + dx, py = y + dy;
      if (px + img.width > 0 && px < TW && py + img.height > 0 && py < TH) t.drawImage(img, px, py);
    }
  };
  // thin high cloud first, then big cumulus in front of it
  for (let i = 0; i < 7; i++) place(wisp(300 + rand() * 360, 8 + rand() * 10, .26 + rand() * .22), rand() * TW, i * (TH / 7) + rand() * 60);
  const sizes = [[430, 150], [310, 110], [520, 175], [260, 92], [380, 135], [470, 160], [300, 105], [350, 120], [240, 86]];
  sizes.forEach(([w, h], i) => {
    const img = cumulus(w, h);
    place(img, (i * 337 + rand() * 180) % TW - img.width / 2, (i + .35) * (TH / sizes.length) - img.height * .55);
  });
  tile.toBlob(blob => { if (blob) document.querySelector('.tabletop').style.setProperty('--sky-clouds', `url(${URL.createObjectURL(blob)})`); });
})();
