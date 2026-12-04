/* Coin Stacker's deep-sky layer. Classic script, painted images where we have them. */
(() => {
  'use strict';

  const destinations = [
    [1e5, 'Low Earth orbit', 'orbit'], [2e5, 'Satellites', 'satellites'],
    [4.2e5, 'Space Station', 'station'], [3.6e7, 'Ring station', 'ring'], [3.844e8, 'Moon', 'moon'],
    [8e10, 'Mars', 'mars'], [3.3e11, 'Asteroid belt', 'asteroid'],
    [6.3e11, 'Jupiter', 'jupiter'], [1.3e12, 'Saturn', 'saturn'],
    [2.7e12, 'Uranus', 'uranus'], [4.4e12, 'Neptune', 'neptune'],
    [6.4e12, 'Kuiper belt', 'kuiper'], [4e16, 'Nearby stars', 'stars'],
    [9e16, 'Nebula', 'nebula'], [1.6e17, 'Deep space', 'galaxies']
  ];
  window.SPACE_MILESTONES = destinations.map(([metres, label]) => [metres, label]);
  const logs = destinations.map(([metres]) => Math.log10(metres));
  const edges = logs.slice(1).map((m, i) => i === logs.length - 2 ? m : (logs[i] + m) / 2);

  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const clamp = n => Math.min(1, Math.max(0, n));
  const blend = (a, b, p) => a + (b - a) * p;
  const ease = p => { p = clamp(p); return p * p * (3 - 2 * p); };
  const clampColor = n => Math.min(255, Math.max(0, n));
  const cache = new Map();

  function hash(x, y, seed) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 69069);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function noise(x, y, seed) {
    const u = Math.floor(x), v = Math.floor(y);
    const fx = ease(x - u), fy = ease(y - v);
    return blend(blend(hash(u, v, seed), hash(u + 1, v, seed), fx),
      blend(hash(u, v + 1, seed), hash(u + 1, v + 1, seed), fx), fy);
  }

  function terrain(x, y, seed) {
    return noise(x, y, seed) * .58 + noise(x * 2.37 + 11, y * 2.37 - 9, seed + 11) * .28 +
      noise(x * 5.31 - 3, y * 5.31 + 14, seed + 29) * .14;
  }

  function ball(x, y, rx, ry) {
    return ((x / rx) ** 2 + (y / ry) ** 2);
  }

  function canvas(w, h) {
    const surface = document.createElement('canvas');
    surface.width = w;
    surface.height = h;
    return surface;
  }

  function bake(key, make) {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  }

  function raster(w, h, sample) {
    const image = canvas(w, h);
    const context = image.getContext('2d');
    const pixels = context.createImageData(w, h);
    const rgba = [0, 0, 0, 0];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        rgba[3] = 0;
        sample(x, y, rgba);
        if (!rgba[3]) continue;
        const ix = 4 * (y * w + x);
        pixels.data[ix] = rgba[0];
        pixels.data[ix + 1] = rgba[1];
        pixels.data[ix + 2] = rgba[2];
        pixels.data[ix + 3] = rgba[3];
      }
    }
    context.putImageData(pixels, 0, 0);
    return image;
  }

  const lunarCraters = [
    [-.36, -.34, .17, .93], [.27, -.48, .12, .73], [-.01, -.11, .108, .68],
    [-.44, .26, .097, 1], [-.20, .49, .12, .94], [.27, .28, .226, .71],
    [.53, .14, .10, .82], [.44, -.17, .081, .78], [.06, -.72, .089, .84],
    [-.49, -.06, .063, .77], [-.21, .23, .049, 1], [.06, .57, .063, .83],
    [-.61, .40, .066, 1], [.12, .16, .049, .72], [-.52, -.52, .083, .86]
  ];

  function craterShade(x, y) {
    let tone = 0;
    for (const [cx, cy, r, round] of lunarCraters) {
      const dx = (x - cx) / r, dy = (y - cy) / (r * round);
      if (Math.abs(dx) > 1.2 || Math.abs(dy) > 1.2) continue;
      const d = Math.hypot(dx, dy);
      const rim = Math.max(0, 1 - Math.abs(d - .99) * 7);
      const wall = Math.max(0, 1 - Math.abs(d - .77) * 3.9);
      // The inner wall faces the opposite way to the outer lip.
      tone += rim * (10 - (dx + dy) * 9) + wall * (-6 + (dx + dy) * 28) - ease(1 - d) * 17;
    }
    return tone;
  }

  const bands = {
    jupiter: [[207,165,124], [221,186,150], [160,108,85], [191,144,109], [221,190,153], [235,204,156], [171,116,89], [191,153,120], [229,198,158], [175,136,110]],
    saturn: [[172,151,109], [206,181,126], [220,195,143], [184,157,105], [223,198,142], [204,176,123], [191,167,120]],
    uranus: [[86,155,155], [123,187,179], [118,184,178], [102,166,171], [132,192,183], [109,176,169]],
    neptune: [[76,116,161], [103,149,185], [52,99,152], [64,113,170], [87,134,176], [48,87,145], [81,125,170]]
  };

  function planet(key) {
    return bake(key, () => {
      const size = key === 'earth' ? 640 : 480;   // drawn large, so painted large
      const r = size * .477;
      return raster(size, size, (px, py, rgb) => {
        const x = (px + .5 - size / 2) / r;
        const y = (py + .5 - size / 2) / r;
        const d = x * x + y * y;
        if (d > 1.02) return;
        const z = Math.sqrt(Math.max(0, 1 - d));
        const localLight = Math.max(0, -.56 * x - .54 * y + .63 * z);
        const light = .105 + Math.min(1, localLight) * .93;
        const u = Math.atan2(x, z) * .72;
        const v = Math.asin(Math.max(-1, Math.min(1, y))) * .72;
        const grain = (hash(px, py, 91) - .5) * 9;
        let red, green, blue;

        if (key === 'earth') {
          const landmass = terrain(u * 4.3 + 21, v * 5.7 - 15, 90);
          const shelf = ease((landmass - .49) * 16);
          const land = ease((landmass - .565 + .07 * (1 - Math.abs(v))) * 27);
          const dry = terrain(u * 9 + 4, v * 7 - 4, 44);
          red = blend(25 + shelf * 21, 66 + dry * 111, land);
          green = blend(72 + shelf * 39, 104 + dry * 49, land);
          blue = blend(126 + shelf * 48, 79 + dry * 33, land);
          const weather = terrain(u * 9 + v * 4 + noise(u * 4, v * 4, 31) * 3,
            v * 23 + noise(u * 5, v * 3, 42) * 4, 70);
          const cloud = ease((weather - .48) * 5.1);
          const ice = ease((Math.abs(y + (dry - .5) * .23) - .75) * 4.6) * .8;
          const haze = Math.max(cloud, ice);
          red = blend(red, 224, haze);
          green = blend(green, 232, haze);
          blue = blend(blue, 232, haze);
        } else if (key === 'moon' || key === 'mars' || key === 'pluto') {
          const rock = terrain(u * 9.2 + 14, v * 8.9 - 13, key === 'mars' ? 11 : 89);
          const dust = grain + (rock - .5) * 57;
          if (key === 'moon') {
            const seas = ease((.64 - terrain(u * 4.8 + 9, v * 4 - 7, 66)) * 7) * 37;
            const craters = craterShade(x, y);
            red = 190 - seas + dust + craters;
            green = 183 - seas + dust + craters;
            blue = 161 - seas * .78 + dust + craters;
          } else if (key === 'mars') {
            const terrainTone = ease((rock - .37) * 3.35);
            const cap = ease((-y - .68 + rock * .17) * 7);
            const canyon = ease((.10 - Math.abs(y + .16 + .13 * Math.sin(x * 4.9))) * 8) *
              ease((.67 - Math.abs(x + .09)) * 2) * ease((.5 - rock) * 4);
            red = blend(140 + terrainTone * 83 - canyon * 64, 223, cap);
            green = blend(66 + terrainTone * 64 - canyon * 40, 209, cap);
            blue = blend(48 + terrainTone * 41 - canyon * 22, 181, cap);
          } else {
            const plain = ease((.82 - ball(x + .22, y - .12, .47, .53) + dust * .011) * 1.2);
            red = 125 + plain * 70 + dust;
            green = 120 + plain * 52 + dust;
            blue = 123 + plain * 35 + dust;
          }
        } else {
          const palette = bands[key];
          const turbulent = terrain(u * 6 + 17, v * 20 - 9, 56);
          const curl = noise(u * 3 - 7, v * 3 + 3, 64);
          const latitude = clamp(.49 + y * .52 + (turbulent - .5) * .10 + (curl - .5) * .07) * (palette.length - 1);
          const j = Math.min(palette.length - 2, Math.floor(latitude));
          const f = ease(latitude - j);
          const cycloneX = (x + .24) / .194, cycloneY = (y - .235 + .06 * x) / .091;
          const distance = Math.hypot(cycloneX, cycloneY);
          const storm = key === 'jupiter' ? ease((1 - distance + (turbulent - .5) * .13) * 5) :
            key === 'neptune' ? ease((1 - ball(x + .21, y + .065 + .12 * x, .14, .066)) * 2.5) : 0;
          const filament = (turbulent - .5) * (key === 'uranus' ? 16 : 37) + grain;
          // Small bands curl inside the red spot and merge with the atmospheric grain.
          const eddy = 9 * Math.cos(distance * 16 + Math.atan2(cycloneY, cycloneX) * 1.1 + turbulent * 2);
          const spot = key === 'jupiter' ? [174 + eddy, 99 + 1.3 * eddy, 64 + eddy] : [39, 72, 108];
          red = blend(blend(palette[j][0], palette[j + 1][0], f), spot[0], storm) + filament;
          green = blend(blend(palette[j][1], palette[j + 1][1], f), spot[1], storm) + filament;
          blue = blend(blend(palette[j][2], palette[j + 1][2], f), spot[2], storm) + filament;
        }

        const air = (key === 'earth' || key === 'uranus' || key === 'neptune')
          ? (1 - z) ** 4 * Math.min(1, localLight * 1.6) : 0;
        // Ordered steps put visible pigment clusters into the shade without flicker.
        const dither = ((px + py) % 2) * 3 + grain * .42;
        rgb[0] = clampColor(Math.floor((red * light + air * 27 + dither) / 4) * 4);
        rgb[1] = clampColor(Math.floor((green * light + air * 69 + dither) / 4) * 4);
        rgb[2] = clampColor(Math.floor((blue * light + air * 117 + dither) / 4) * 4 + 4);
        rgb[3] = clamp((1.009 - Math.sqrt(d)) * r * 1.12) * 255;
      });
    });
  }

  function stamp(c, image, x, y, w, h = w) {
    c.drawImage(image, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
  }

  function disc(c, x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  }

  function ellipse(c, rx, ry, a, b, width, color) {
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, a, b);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }

  function rockSprite(seed, ice) {
    return bake('rock' + seed + ice, () => {
      const size = 50, radius = 21.5;
      return raster(size, size, (px, py, rgb) => {
        const x = (px - size / 2) / radius, y = (py - size / 2) / radius;
        const a = Math.atan2(y, x), d = Math.hypot(x, y);
        const rim = .89 + Math.cos(a * 5 + seed) * .077 + Math.sin(a * 3 - seed) * .081;
        if (d > rim + .014) return;
        const z = Math.sqrt(Math.max(0, 1 - (d / (rim + .02)) ** 2));
        const n = terrain(x * 6 + 12, y * 6 - 10, seed);
        const faceted = Math.floor((-.54 * x - .55 * y + .62 * z + (n - .5) * .75) * 7) / 7;
        const light = .23 + Math.max(0, faceted) * .8;
        rgb[0] = (ice ? 141 : 167) * light + n * 20;
        rgb[1] = (ice ? 173 : 140) * light + n * 18;
        rgb[2] = (ice ? 180 : 118) * light + n * 15;
        rgb[3] = clamp((rim + .025 - d) * radius) * 255;
      });
    });
  }

  function ringed(c, x, y, size, key) {
    const saturn = key === 'saturn';
    const ring = saturn ? [
      [1.16, .022, '#6d6151'], [1.24, .081, '#a2835f'], [1.34, .126, '#dec08d'],
      [1.435, .061, '#c6a977'], [1.53, .11, '#d7bd8b'], [1.66, .086, '#8f7b68'],
      [1.75, .03, '#bca989'], [1.80, .013, '#776c5f']
    ] : [[1.38, .014, '#5f7b80'], [1.55, .027, '#819e9c'], [1.61, .013, '#708d92']];
    const tilt = saturn ? -.35 : -.75;
    const flatten = saturn ? .33 : .58;
    const r = size * .475;
    const drawRings = (front, alpha) => {
      c.save();
      c.translate(x, y);
      c.rotate(tilt);
      c.scale(1, flatten);
      c.globalAlpha *= alpha;
      for (const [radius, width, color] of ring) {
        ellipse(c, r * radius, r * radius, front ? 0 : Math.PI, front ? Math.PI : TAU, r * width, color);
        if (saturn) ellipse(c, r * (radius + width * .2), r * (radius + width * .2),
          front ? .64 : 3.54, front ? Math.PI : 5.1, Math.max(.55, r * .011), '#edcf99');
      }
      c.restore();
    };
    drawRings(false, .65);
    stamp(c, planet(key), x, y, size, saturn ? size * .94 : size);
    drawRings(true, .88);
  }

  function polygon(c, points, fill) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  function craft(station) {
    return bake(station ? 'iss' : 'sat', () => {
      const image = canvas(216, 108);
      const c = image.getContext('2d');
      c.translate(108, 54);
      const rows = station ? [-34, 10] : [-12];
      const arms = station ? [-94, -63, 32, 63] : [-64, 34];
      c.fillStyle = '#96a39d';
      c.fillRect(-93, -3, 187, 5);
      c.fillStyle = '#303b42';
      c.fillRect(-93, 2, 187, 3);
      for (const left of arms) {
        for (const top of rows) {
          c.fillStyle = '#110f12';
          c.fillRect(left - 2, top - 2, 32, 29);
          c.fillStyle = '#baa374';
          c.fillRect(left, top, 28, 25);
          for (let row = 0; row < 5; row++)
            for (let col = 0; col < 4; col++) {
              c.fillStyle = ['#2d4666', '#435b79', '#607995', '#394967'][(row * 3 + col + (left < 0 ? 1 : 0)) % 4];
              c.fillRect(left + 1 + col * 7, top + 1 + row * 5, 6, 4);
            }
          c.fillStyle = '#e1c791';
          c.fillRect(left, top, 28, 1);
        }
      }
      if (station) {
        c.rotate(-.82);
        for (const [x, y, w, h] of [[-28,-8,31,15],[-3,-13,39,22],[-4,8,24,14],[-13,-24,13,11]]) {
          polygon(c, [x,y+4,x+5,y,x+w-4,y,x+w,y+5,x+w,y+h-3,x+w-4,y+h,x,y+h-3], '#7e8683');
          c.fillStyle = '#cecbbb';
          c.fillRect(x + 4, y + 3, w - 9, 4);
          c.fillStyle = '#505d63';
          c.fillRect(x + w - 6, y + 4, 3, h - 6);
        }
      } else {
        polygon(c, [-25,-10,-15,-20,13,-20,26,-10,23,14,9,20,-14,16,-24,7], '#9b8464');
        polygon(c, [-26,-8,-18,-15,15,-18,25,-9,13,3,-14,5], '#d9c399');
        c.fillStyle = '#5b5b59';
        c.fillRect(-10, -2, 9, 18);
        c.rotate(-.55);
        c.fillStyle = '#d8d0ac';
        c.fillRect(-1, -27, 3, 20);
        c.fillStyle = '#f2dfae';
        c.beginPath();
        c.ellipse(0, -28, 13, 5, 0, 0, TAU);
        c.fill();
      }
      return image;
    });
  }

  // The Earth starts to show well below orbit: it rises from under the view and thickens as you climb.
  const REVEAL_FROM_M = 25000, REVEAL_TO_M = 800000;
  window.SPACE_REVEAL_FROM_M = REVEAL_FROM_M;

  function earth(c, log, opacity, w, h, span) {
    const climb = log - logs[0];
    const foreground = ease(climb / .93);
    const retreat = ease((climb - .60) / 1.65);
    const size = Math.max(w * 1.75, h * 1.55);
    const reveal = ease((log - Math.log10(REVEAL_FROM_M)) / Math.log10(REVEAL_TO_M / REVEAL_FROM_M));
    const y = h * (.59 + .215 * foreground + .13 * retreat + .42 * (1 - reveal)) + size * .472;
    const x = w * .45 - span * .065 * foreground;
    c.save();
    c.globalAlpha *= opacity * reveal;
    c.imageSmoothingEnabled = true;
    c.save();
    // The atmosphere is a thin illuminated limb, strongest at the same upper-left sun angle.
    c.translate(x, y);
    ellipse(c, size * .482, size * .482, 3.59, 5.35, Math.max(1.25, span * .008), '#335e7e95');
    ellipse(c, size * .479, size * .479, 3.70, 5.24, Math.max(1, span * .0031), '#78b3c6c8');
    c.restore();
    stamp(c, planet('earth'), x, y, size);
    c.restore();
  }

  // The satellite is painted art; the drawn one below stands in until it has loaded.
  const satellite = new Image();
  satellite.src = 'assets/img/satellite.webp';

  // Painted art for the station and the far destinations, fetched the first time space needs it.
  // The drawn versions stand in until a picture has loaded.
  const paintings = {};
  function painting(key) {
    const file = {station: 'iss', ring: 'station', asteroid: 'asteroids', kuiper: 'kuiper',
      stars: 'stars', nebula: 'nebula', galaxies: 'galaxies'}[key];
    if (!file) return null;
    if (!paintings[key]) { paintings[key] = new Image(); paintings[key].src = `assets/img/space-${file}.webp`; }
    const art = paintings[key];
    return art.complete && art.naturalWidth ? art : null;
  }

  function paint(c, art, x, y, wide, angle) {
    const tall = wide * art.naturalHeight / art.naturalWidth;
    c.save();
    c.translate(x, y);
    c.rotate(angle || 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(art, -wide / 2, -tall / 2, wide, tall);
    c.restore();
  }

  function orbital(c, key, flight, t, w, h, span) {
    const ship = key === 'station', sway = t * .14;
    const across = (ship ? .64 : .34) + flight * .27;
    const breadth = span * (ship ? .54 : key === 'orbit' ? .17 : .41);
    const draw = (station, x, y, breadth, angle) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      if (!station && satellite.complete && satellite.naturalWidth) {
        const wide = breadth * 1.15, tall = wide * satellite.naturalHeight / satellite.naturalWidth;
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = 'high';
        c.drawImage(satellite, -wide / 2, -tall / 2, wide, tall);
      } else stamp(c, craft(station), 0, 0, breadth, breadth / 2);
      c.restore();
    };
    if (key === 'orbit') {
      c.save();
      c.globalAlpha *= .7;
      draw(false, w * .72 + flight * span * .1, h * .38, breadth, -.51);
      c.restore();
    } else if (ship && painting('station')) {   // the International Space Station
      paint(c, painting('station'), w * (.50 + flight * .2) + Math.sin(sway) * span * .02,
        h * (.28 + flight * .23), span * 1.04, -.13 + .025 * Math.sin(sway * 1.4));
      c.save();
      c.globalAlpha *= .66;
      draw(false, w * .2 + flight * span * .08, h * (.60 + flight * .12), .16 * span, .25);
      c.restore();
    } else {
      draw(ship, w * across + Math.sin(sway) * span * .027, h * (.29 + flight * .23),
        breadth, -.36 + .055 * Math.sin(sway * 1.4));
      c.save();
      c.globalAlpha *= .66;
      draw(false, w * (ship ? .22 : .72) + flight * span * .08, h * (.56 + flight * .12),
        .16 * span, .25);
      c.restore();
    }
  }

  function clipped(c, w, h, draw) {
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    draw();
    c.restore();
  }

  function belt(c, ice, flight, t, w, h, span) {
    const count = ice ? 16 : 21;
    if (ice) stamp(c, planet('pluto'), w * .73 + flight * span * .15, h * (.42 + flight * .21), span * .30);
    for (let i = 0; i < count; i++) {
      const depth = (i + 5) / (count + 4);
      const rx = hash(i, 12, 33), ry = hash(i, 13, 72);
      const px = (rx * 1.03 - .015) * w + flight * (.26 + depth * .34) * span + Math.sin(t * (.06 + depth * .05) + i) * 12 * depth;
      const py = h * (.21 + rx * .43 + (ry - .5) * (.16 + depth * .26) + flight * .42 * depth);
      const radius = (3 + depth ** 2 * (ice ? 51 : 84) * (.29 + .71 * ry)) * span / 520;
      c.save();
      c.globalAlpha *= .43 + depth * .53;
      stamp(c, rockSprite(i % 5 + 1, ice), px, py, 2.4 * radius);
      c.restore();
    }
  }

  function sun(key, hot) {
    return bake(key, () => raster(145, 145, (px, py, rgb) => {
      const x = (px - 72) / 72, y = (py - 72) / 72;
      const d = Math.hypot(x, y);
      if (d > 1) return;
      const turbulence = terrain(x * 39 + 8, y * 39 - 7, 651);
      const limb = .33 + (turbulence - .5) * .035;
      const sphere = ease((limb - d) * 61);
      const corona = Math.max(0, 1 - d) ** 4 * (.32 + .37 * turbulence);
      const rayX = Math.max(0, 1 - Math.abs(y) * 182) * Math.max(0, 1 - Math.abs(x)) ** 1.7;
      const rayY = Math.max(0, 1 - Math.abs(x) * 189) * Math.max(0, 1 - Math.abs(y)) ** 2.6;
      const granule = turbulence * 26;
      rgb[0] = hot ? 195 + sphere * 40 + granule : 127 + sphere * 88 + granule;
      rgb[1] = hot ? 113 + sphere * 103 + granule : 175 + sphere * 53 + granule;
      rgb[2] = hot ? 64 + sphere * 116 + granule : 203 + sphere * 30 + granule;
      rgb[3] = Math.min(255, (sphere + corona + .44 * (rayX + rayY)) * 255);
    }));
  }

  function nebula() {
    return bake('nebula', () => raster(300, 218, (px, py, rgb) => {
      const u = px / 299, v = py / 217;
      const lobe = Math.sin(u * 9 - .52) * .104 + Math.sin(u * 21 + 1.1) * .043;
      const ridge = v - (.71 - u * .50 + lobe);
      const broad = terrain(u * 10 + 12, v * 10 - 8, 511);
      const warped = terrain(u * 18 + broad * 3, v * 27 + broad * 6, 97);
      const rip = ridge + (broad - .5) * .22 + (warped - .5) * .083;
      const mask = ease(u * 6) * ease((1 - u) * 5.5) * ease(v * 7) * ease((1 - v) * 8);
      const warm = ease((.14 - Math.abs(rip + .027)) * 6.7) * clamp(warped * 1.65 - .19) *
        (.5 + .5 * ease((.78 - u) * 2.3));
      const front = ease((.031 - Math.abs(rip - .014)) * 29) * ease((warped - .24) * 2.8);
      const cool = ease((.34 - Math.abs(rip - .122)) * 2.9) * ease((broad - .25) * 2.65);
      const dust = ease((warped - .46) * 4.5) * ease((.15 - Math.abs(rip - .047)) * 6);
      const fine = hash(px, py, 11);
      const mixLight = clamp(warm * 1.26 + front * .51);
      rgb[0] = 34 + mixLight * 177 + fine * 7;
      rgb[1] = 77 + mixLight * 49 + fine * 6;
      rgb[2] = 90 - mixLight * 25 + fine * 7;
      rgb[3] = 231 * mask * clamp(cool * .62 + warm * .8 + front * .6 - dust * .52);
    }));
  }

  function galaxy() {
    return bake('galaxy', () => raster(208, 208, (px, py, rgb) => {
      const x = (px - 103.5) / 104, y = (py - 103.5) / 104;
      const r = Math.hypot(x, y);
      if (r >= 1) return;
      const theta = Math.atan2(y, x);
      const gas = terrain(x * 19 + 7, y * 19 - 13, 481);
      const angle = theta * 2 - Math.log(1 + 12 * r) * 6.55 + gas * .88;
      const arm = (.5 + .5 * Math.cos(angle)) ** 5;
      const lane = (.5 + .5 * Math.cos(angle - .86)) ** 10;
      const core = Math.exp(-13 * r);
      const edge = (1 - r) ** 1.7;
      const gasLight = (arm * .75 + .14) * edge * Math.max(.12, gas * 1.7 - lane * .5);
      rgb[0] = 107 + core * 135 + gas * 30;
      rgb[1] = 139 + core * 93 + gas * 24;
      rgb[2] = 155 + core * 44 + gas * 25;
      rgb[3] = Math.min(255, (Math.sqrt(core) * edge + 1.52 * gasLight) * 253);
    }));
  }

  function starLayer(c, w, h, span, flight, t, key) {
    const travel = flight * span;
    if (key === 'stars') {
      stamp(c, sun('amber', true), w * .38 + travel * .29, h * .47 + travel * .29, span * .53);
      stamp(c, sun('steel', false), w * .74 + travel * .14, h * .26 + travel * .12, span * .22);
      stamp(c, sun('amber', true), w * .71 + travel * .07, h * .69 + travel * .10, span * .087);
    } else if (key === 'nebula') {
      stamp(c, nebula(), w * .50 + travel * .19, h * .49 + travel * .14, Math.max(w, h) * 1.18, h * .88);
    } else {
      const spiral = galaxy();
      const flies = [
        [.67,.38,.71,.44,-.48,.19], [.26,.68,.40,.22,.29,.30], [.29,.23,.28,.071,-.42,.07]
      ];
      for (const [x, y, s, flatten, turn, depth] of flies) {
        c.save();
        c.translate(x * w + travel * depth, y * h + travel * depth * .8);
        c.rotate(turn + Math.sin(t * .018) * .024);
        stamp(c, spiral, 0, 0, s * span, flatten * span);
        c.restore();
      }
    }

    // Sparse foreground pinpoints and diffraction on only the brightest of these stars.
    c.save();
    for (let i = 0; i < 19; i++) {
      const px = w * (.07 + hash(i, 55, 66) * .86) + travel * (i % 3 + 1) * .023;
      const py = h * (.11 + hash(i, 68, 66) * .79) + travel * .055;
      const radius = (i % 5 === 0 ? 1.6 : .75) * Math.max(.8, span / 620);
      c.fillStyle = i % 3 === 0 ? '#f5d19c' : '#b8d5df';
      if (i % 5 === 0) {
        const r = radius * 3.7;
        c.globalAlpha *= .57;
        polygon(c, [px-r,py,px-.45,py-.45,px,py-r,px+.45,py-.45,px+r,py,px+.45,py+.45,px,py+r,px-.45,py+.45], c.fillStyle);
        c.globalAlpha /= .57;
      }
      c.fillRect(Math.round(px), Math.round(py), radius, radius);
    }
    c.restore();
  }

  // big and partly out of frame, so each planet reads as massive beside the stack
  const poses = {
    moon: [.80,.40,1.05], mars: [.20,.43,1.15], jupiter: [.86,.46,1.75],
    saturn: [.70,.42,1.12], uranus: [.17,.46,1.08], neptune: [.83,.42,1.18]
  };

  function flyby(c, key, opacity, flight, time, w, h, span) {
    c.save();
    c.globalAlpha *= opacity;
    c.imageSmoothingEnabled = true;
    if (key === 'ring' && painting('ring')) {     // the great ring station, higher up
      paint(c, painting('ring'), w * (.62 + flight * .2) + Math.sin(time * .14) * span * .02,
        h * (.31 + flight * .3), span * 1.15, -.08 + .025 * Math.sin(time * .2));
      c.restore();
      return;
    }
    const art = key !== 'station' && painting(key);
    if (art) {
      const belt = key === 'asteroid' || key === 'kuiper';
      // black-backed skies are added as light, so only their stars and gas show
      if (!belt) c.globalCompositeOperation = 'screen';
      paint(c, art, w * .5 + span * (flight * .33 + Math.sin(time * .07) * .015),
        h * .40 + span * flight * .42, Math.max(w * 1.5, h * 1.1), 0);
    } else if (key in poses) {
      const [lane, height, scale] = poses[key];
      const x = w * lane + span * (flight * .33 + Math.sin(time * .11) * .023);
      const y = h * height + span * (flight * .48 + Math.sin(time * .08) * .014);
      const size = span * scale * (1 + .12 * flight);
      if (key === 'saturn' || key === 'uranus') ringed(c, x, y, size, key);
      else stamp(c, planet(key), x, y, size, key === 'jupiter' ? size * .95 : size);
      if (key === 'jupiter' || key === 'neptune') {
        const moonX = x - span * (.37 - .048 * Math.sin(time * .19));
        const moonY = y + span * .22;
        disc(c, moonX, moonY, span * .015, '#686d70');
        disc(c, moonX - span * .003, moonY - span * .003, span * .010, '#b99d77');
      }
    } else if (key === 'asteroid' || key === 'kuiper') {
      belt(c, key === 'kuiper', flight, time, w, h, span);
    } else if (key === 'stars' || key === 'nebula' || key === 'galaxies') {
      starLayer(c, w, h, span, flight, time, key);
    } else {
      orbital(c, key, flight, time, w, h, span);
    }
    c.restore();
  }

  function flightAt(log, i) {
    const left = edges[i - 1] ?? logs[0] - .15;
    const right = edges[i] ?? logs[i] + .8;
    // The log midpoint between milestones controls the blend. Each landmark centers at its own mark.
    return log < logs[i] ? -clamp((logs[i] - log) / Math.max(.08, logs[i] - left))
      : clamp((log - logs[i]) / Math.max(.08, right - logs[i]));
  }

  window.drawDeepSpace = function drawDeepSpace(ctx, t, metres, width, height) {
    if (!(metres > REVEAL_FROM_M) || !(width > 0 && height > 0)) return;
    const m = Math.log10(metres);
    const still = media.matches || document.body?.classList.contains('reduce');
    const time = still || !Number.isFinite(t) ? 0 : t;
    const span = Math.min(width, height * 1.34);
    let i = 0;
    while (i < edges.length && m > edges[i]) i++;
    // Let the final sequence begin at 5e17. Earlier transitions straddle their log waypoint midpoint.
    let j = -1, phase = 0;
    for (let k = Math.max(0, i - 1); k <= Math.min(i, edges.length - 1); k++) {
      const edge = edges[k], last = k === edges.length - 1;
      const half = Math.min(.17, (logs[k + 1] - logs[k]) * .29);
      const enter = last ? edge : edge - half;
      const leave = edge + half;
      if (m >= enter && m <= leave) { j = k; phase = ease((m - enter) / (leave - enter)); break; }
    }
    const draw = (index, opacity) => {
      if (opacity <= 0) return;
      flyby(ctx, destinations[index][2], opacity, still ? 0 : flightAt(m, index), time, width, height, span);
    };
    clipped(ctx, width, height, () => {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      // Keep one continuous horizon while successive craft cross-fade over it.
      const earthOpacity = j === -1 ? Number(i < 3) : (j < 3 ? (j === 2 ? 1 - phase : 1) : 0);
      if (earthOpacity > 0) earth(ctx, still ? logs[0] : m, earthOpacity, width, height, span);
      // the first satellite fades in too, instead of popping up at 100 km
      const arrive = ease((m - logs[0] + .15) / .35);
      if (j === -1) draw(i, i === 0 ? arrive : 1);
      else { draw(j, 1 - phase); draw(j + 1, phase); }
    });
  };
})();
