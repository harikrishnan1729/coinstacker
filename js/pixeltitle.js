// Titles in the loading screen's lettering: Lobster drawn small, with hard pixel edges, then enlarged without smoothing.
(() => {
  const SELECTOR = '.brand-title,#storeLabel,#collectionTitle,#toolsTitle,#enhTitle,#recordsLabel,.records h3,dialog h2,#visitTitle';
  const SCALE = 1.5;          // each drawn pixel becomes 1.5 screen pixels: a light pixel texture, not a blocky one
  const busy = new WeakSet(), seen = new WeakMap();
  function draw(el, text){
    const cs = getComputedStyle(el), size = parseFloat(cs.fontSize) || 24, small = Math.max(8, Math.round(size / SCALE));
    const font = `400 ${small}px Lobster, cursive`;
    const probe = document.createElement('canvas').getContext('2d'); probe.font = font; probe.letterSpacing = '0.6px';
    const w = Math.ceil(probe.measureText(text).width) + 3, h = Math.ceil(small * 1.3) + 1;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', {willReadFrequently: true}); g.font = font; g.letterSpacing = '0.6px'; g.textBaseline = 'alphabetic';
    const y = Math.round(small * 1.05);
    g.fillStyle = cs.color; g.fillText(text, 0, y);
    const img = g.getImageData(0, 0, w, h), d = img.data;     // soft edges kept, in a few steps
    for (let i = 3; i < d.length; i += 4) d[i] = Math.round(d[i] / 85) * 85;   // four soft steps of edge
    g.putImageData(img, 0, 0);
    c.style.cssText = `width:${w * SCALE}px;height:${h * SCALE}px;image-rendering:pixelated;vertical-align:middle;display:inline-block;margin:-6px 0`;
    c.setAttribute('aria-hidden', 'true');
    return c;
  }
  function render(el){
    if (busy.has(el)) return;
    const text = (el.dataset.pxText ?? el.textContent).trim();
    if (!text) return;
    busy.add(el);
    el.dataset.pxText = text;
    const sr = document.createElement('span');
    sr.textContent = text; sr.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
    el.replaceChildren(sr, draw(el, text));
    el.dataset.px = '1';
    seen.set(el, text);
    setTimeout(() => busy.delete(el), 0);
  }
  const watcher = new MutationObserver(records => {
    for (const r of records){
      const el = r.target.closest ? r.target.closest(SELECTOR) : r.target.parentElement?.closest(SELECTOR);
      if (!el || busy.has(el)) continue;
      const sr = el.firstElementChild;
      // the text was replaced from outside (a new name for the visit window): draw it again
      if (!(sr && sr.tagName === 'SPAN' && el.lastElementChild?.tagName === 'CANVAS' && el.childNodes.length === 2)){ delete el.dataset.pxText; render(el); }
    }
  });
  async function start(){
    try { await document.fonts.load('24px Lobster', 'Coin Stacker'); } catch (e) {}
    document.querySelectorAll(SELECTOR).forEach(el => { render(el); watcher.observe(el, {childList: true}); });
  }
  start();
})();
