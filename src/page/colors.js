// One reader for every color notation. Runs inside the page, after the probe. The scan, the pointer pass and the craft check all use it.
(() => {
  const W = window.__webmold; if (!W || W.rgba) return; const known = new Map(); let dot = null;
  /** Any CSS color as [r, g, b, alpha]. Newer notations such as oklch are painted once, so the browser itself converts them. */
  W.rgba = text => {
    if (!text || text === 'none' || text === 'transparent') return [0, 0, 0, 0];
    if (!known.has(text)) {
      if (/^rgba?\(/.test(text)) { const n = text.match(/[\d.]+/g).map(Number); known.set(text, [n[0], n[1], n[2], n[3] ?? 1]); }
      else { dot ??= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }); const a = /\/\s*([\d.e-]+)(%?)/.exec(text); dot.fillStyle = '#000'; dot.fillStyle = text.replace(/\s*\/[^)]*/, ''); dot.fillRect(0, 0, 1, 1); known.set(text, [...dot.getImageData(0, 0, 1, 1).data.slice(0, 3), a ? a[1] / (a[2] ? 100 : 1) : 1]); }
    }
    return known.get(text).slice(); // a copy, so nobody changes it for the next one
  };
})();
