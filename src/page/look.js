// Page-side half of the screenshot pass. Runs inside the page being scanned.

/** Moves to y, waits for things to settle and lists the areas whose movement we can already explain. */
export async function step({ y, movers, always, bars = [] }) {
  const W = window.__webmold;
  const L = W.look ??= (() => {
    const l = { prev: new Map(), inBar: new Map(), loaded: new Set(), y: 0, height: 0 };
    document.addEventListener('load', e => { if (e.target instanceof Element) l.loaded.add(e.target); }, true);
    const s = document.createElement('style'); s.textContent = '*{pointer-events:auto!important}'; document.head.append(s); // so we can name what is under a point
    return l;
  })();
  W.jump(y); await W.frame(); await W.calm(700); await W.wait(90);
  const at = Math.round(scrollY), dy = at - L.y, masks = [], first = !L.height;
  // The area an element covers, including children that stick out of it.
  const area = el => {
    const r = el.getBoundingClientRect(), a = [r.left, r.top, r.right, r.bottom]; let n = 0;
    for (const c of el.querySelectorAll('*')) { if (++n > 40) break; const q = c.getBoundingClientRect(); if (q.width && q.height) { a[0] = Math.min(a[0], q.left); a[1] = Math.min(a[1], q.top); a[2] = Math.max(a[2], q.right); a[3] = Math.max(a[3], q.bottom); } }
    return a;
  };
  const add = (a, shift = 0) => { if (a[2] - a[0] > 0 && a[3] - a[1] > 0) masks.push([a[0] - 14, a[1] - shift - 14, a[2] + 14, a[3] - shift + 14].map(Math.round)); };
  for (const k of movers) {
    const el = W.find(k); if (!el) continue;
    const v = W.read(el), a = area(el), p = L.prev.get(k); L.prev.set(k, { v, a });
    if (p && (W.differs(p.v, v) || Math.abs(p.a[1] - dy - a[1]) > 1.5 || Math.abs(p.a[0] - a[0]) > 1.5 || Math.abs(p.a[3] - p.a[1] - a[3] + a[1]) > 1.5)) { add(p.a, dy); add(a); }
  }
  for (const k of always) {
    const el = W.find(k); if (!el) continue;
    const a = area(el), p = L.prev.get('!' + k); L.prev.set('!' + k, { a }); add(a); if (p) add(p.a, dy);
  }
  // Screenshots cannot judge a see-through bar, so list what comes and goes inside it.
  const changes = [], shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  for (const k of bars) {
    const bar = W.find(k); if (!bar) continue;
    const now = new Map(); let n = 0;
    if (shown(bar)) for (const el of bar.querySelectorAll('*')) { if (++n > 400) break; const r = el.getBoundingClientRect(); if (r.width * r.height >= 300 && shown(el)) now.set(el, { key: W.key(el), name: W.name(el), box: W.box(el), up: el.parentElement }); }
    const old = L.inBar.get(k); L.inBar.set(k, now); if (!old) continue;
    for (const [a, b, kind] of [[now, old, 'appears'], [old, now, 'disappears']]) for (const [el, d] of a) if (!b.has(el) && !(a.has(d.up) && !b.has(d.up))) changes.push({ key: d.key, name: d.name, box: d.box, kind });
  }
  for (const el of L.loaded) if (el.isConnected) add(area(el));
  L.loaded.clear();
  const height = document.documentElement.scrollHeight, jumped = !first && Math.abs(height - L.height) > 4;
  L.y = at; L.height = height;
  return { at, dy, masks, jumped, changes: changes.slice(0, 6) };
}

/** Names the element behind each area that changed. */
export function identify({ regions }) {
  const W = window.__webmold;
  return regions.map(([x, y, w, h]) => {
    const seen = new Set();
    for (const [fx, fy] of [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]]) for (const el of document.elementsFromPoint(x + w * fx, y + h * fy)) seen.add(el);
    let best = null, inside = null;
    for (const el of seen) {
      const r = el.getBoundingClientRect(), cover = Math.max(0, Math.min(r.right, x + w) - Math.max(r.left, x)) * Math.max(0, Math.min(r.bottom, y + h) - Math.max(r.top, y)) / (w * h), size = r.width * r.height;
      if (cover >= .55 && (!best || size < best.size)) best = { el, size };
      // The area holds where something was and where it is now, so a part that moved far fills less than half of it, but lies inside it.
      if (cover >= .25 && size <= w * h && cover * w * h >= .8 * size && (!inside || cover > inside.cover)) inside = { el, size, cover };
    }
    if (inside && (!best || best.size > 4 * w * h)) best = inside;
    const el = best?.el || document.body;
    return { key: el === document.body ? '' : W.key(el), name: el === document.body ? 'page background' : W.name(el), tag: el.tagName.toLowerCase(), box: W.box(el) };
  });
}

/** Everything on the page that is drawn by something other than HTML and CSS. */
export function odd() {
  const W = window.__webmold, shown = el => { const r = el.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 && el.checkVisibility(); };
  const fixed = el => { for (let n = el; n && n !== document.body; n = n.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(n).position)) return true; return false; };
  const row = el => ({ key: W.key(el), name: W.name(el), box: W.box(el), stays: fixed(el) });
  const all = q => [...document.querySelectorAll(q)].filter(shown);
  const inner = [...document.body.querySelectorAll('*')].find(el => el.scrollHeight > innerHeight * 1.5 && el.clientHeight > innerHeight * .7 && el.clientWidth > innerWidth * .7 && /auto|scroll/.test(getComputedStyle(el).overflowY));
  return {
    canvases: [...all('canvas').map(c => ({ ...row(c), kind: W.contexts.get(c) || 'unknown' })), ...W.sealed().filter(shown).map(c => { const host = W.hostOf(c), r = c.getBoundingClientRect(); W.spots.set(W.key(host), c); return { ...row(host), box: [r.left, r.top + scrollY, r.width, r.height].map(Math.round), kind: W.contexts.get(c) }; })],
    videos: all('video').map(v => ({ ...row(v), autoplay: v.autoplay, loop: v.loop, seconds: Number.isFinite(v.duration) ? Math.round(v.duration) : null })),
    frames: all('iframe').map(row),
    gifs: all('img').filter(i => /\.gif(\?|$)/i.test(i.currentSrc)).map(row),
    drawn: all('svg').filter(s => s.querySelector('animate,animateTransform,animateMotion')).map(row),
    globals: ['__THREE__', 'THREE', 'BABYLON', 'PIXI', 'UnicornStudio', 'bodymovin', 'lottie', 'gsap', 'ScrollTrigger', 'Lenis', 'lenis', 'locomotive'].filter(k => k in window),
    tags: ['spline-viewer', 'rive-canvas', 'dotlottie-player', 'dotlottie-wc', 'lottie-player', 'model-viewer'].filter(t => document.querySelector(t)),
    end: W.scrollEnd(), inner: inner ? { ...row(inner), end: inner.scrollHeight - inner.clientHeight } : null, vh: innerHeight, vw: innerWidth,
  };
}
