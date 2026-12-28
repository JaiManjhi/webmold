// The probe runs inside the page being scanned. It only reads what the browser has already rendered.
(() => {
  if (window.__webmold || window.top !== window) return;

  // Remember how each canvas is drawn. Asking later could change the page.
  const contexts = new WeakMap(), canvases = [], draw = HTMLCanvasElement.prototype.getContext, handOver = HTMLCanvasElement.prototype.transferControlToOffscreen;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { const c = draw.call(this, kind, ...rest); if (c && !contexts.has(this)) { contexts.set(this, String(kind)); canvases.push(new WeakRef(this)); } return c; };
  if (handOver) HTMLCanvasElement.prototype.transferControlToOffscreen = function () { contexts.set(this, 'offscreen'); canvases.push(new WeakRef(this)); return handOver.call(this); };

  /** Canvases inside a closed shadow root. A normal search cannot see them, but we saw them being drawn on. */
  const sealed = () => canvases.map(r => r.deref()).filter(c => c?.isConnected && c.getRootNode() !== document);
  const hostOf = el => { let n = el; while (n.getRootNode() !== document) n = n.getRootNode().host; return n; };

  // name, value at rest, change that is just noise, smallest total change worth reporting
  const CHANNELS = [
    ['tx', 0, .2, 4], ['ty', 0, .2, 4], ['tz', 0, .3, 4],
    ['sx', 1, .001, .015], ['sy', 1, .001, .015],
    ['rz', 0, .05, 1], ['ry', 0, .1, 1], ['rx', 0, .1, 1],
    ['op', 1, .004, .06], ['blur', 0, .1, .5],
    ['bgR', 0, 2, 10], ['bgG', 0, 2, 10], ['bgB', 0, 2, 10], ['bgA', 0, .02, .1],
    ['inkR', 0, 2, 10], ['inkG', 0, 2, 10], ['inkB', 0, 2, 10], ['inkA', 0, .02, .1],
    ['dash', 0, .5, 3], ['bgX', 0, .3, 2], ['bgY', 0, .3, 2],
    ['c1', 0, .2, 1], ['c2', 0, .2, 1], ['c3', 0, .2, 1], ['c4', 0, .2, 1],
    ['w', 0, 1, 8], ['h', 0, 1, 8],
  ];
  const AT = Object.fromEntries(CHANNELS.map(([name], i) => [name, i]));
  const REST = CHANNELS.map(c => c[1]), NOISE = CHANNELS.map(c => c[2]), FLOOR = CHANNELS.map(c => c[3]);
  const IGNORE = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'BR', 'TEMPLATE', 'SOURCE', 'TITLE', 'DEFS', 'DESC', 'NEXT-ROUTE-ANNOUNCER']);
  const DEG = 180 / Math.PI;

  const clock = window.__clock; // measuring pages run on a clock we move by hand, see clock.js
  const frame = (ms, draw) => clock ? clock.step(ms, draw) : new Promise(done => requestAnimationFrame(done));
  /** Lets the page's time pass. Bigger grains cost less, for moments when nobody is measuring. Of those only every other one is drawn, and the last. */
  const wait = async (ms, grain) => { if (!clock) return new Promise(done => setTimeout(done, ms)); let n = 0; for (const end = performance.now() + ms - 1; performance.now() < end;) { const rest = Math.max(1, end + 1 - performance.now()), one = grain || clock.FRAME; await clock.step(Math.min(one, rest), one < 33 || rest <= one || n++ % 2 === 0); } };
  const numbers = text => (text.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number);
  // Colors come back as lab(), oklch() or color() while a modern stylesheet fades them. Those numbers are not red, green and blue, so the browser converts them.
  const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }), mixed = new Map();
  const color = text => {
    if (text.startsWith('rgb')) return numbers(text);
    if (!mixed.has(text)) {
      const alpha = /\/\s*([\d.e-]+)(%?)/.exec(text), a = alpha ? alpha[1] / (alpha[2] ? 100 : 1) : 1;
      paint.fillStyle = '#000'; paint.fillStyle = text.replace(/\s*\/[^)]*/, ''); paint.fillRect(0, 0, 1, 1); // painted without see-through, which would blur the numbers
      if (mixed.size > 4000) mixed.clear(); mixed.set(text, [...paint.getImageData(0, 0, 1, 1).data.slice(0, 3), a]);
    }
    return mixed.get(text);
  };
  const round = values => values.map(v => +v.toFixed(3));
  const scrollEnd = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const jump = y => scrollTo({ top: y, behavior: 'instant' });

  // ---------- reading one element ----------
  const splitTop = text => { // splits on spaces that are not inside brackets
    const parts = ['']; let depth = 0;
    for (const ch of text) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ' ' && !depth) parts.push(''); else parts[parts.length - 1] += ch;
    }
    return parts;
  };
  const length = (text = '', size) => { // "calc(-50% + 40px)" to pixels
    let total = 0;
    for (const [, sign, n, unit] of text.matchAll(/([+-])?\s*(\d*\.?\d+(?:e-?\d+)?)(px|%)/g)) {
      total += (sign === '-' ? -1 : 1) * n * (unit === '%' ? size / 100 : 1);
    }
    return total;
  };
  const sized = new WeakSet(), texted = new WeakSet(), clips = new WeakMap();

  function read(el, pseudo = null) {
    try { return readNow(el, pseudo); } catch (e) { guard('element ' + el?.tagName, () => { throw e; }); return REST.slice(); }
  }
  function readNow(el, pseudo) {
    const s = getComputedStyle(el, pseudo), v = REST.slice();
    if (!pseudo && (s.position === 'fixed' || s.position === 'sticky') && !bars.has(el)) bars.set(el, []); // some become sticky only after the page wakes up
    if (s.transform !== 'none') {
      const m = numbers(s.transform.slice(s.transform.indexOf('(')));
      if (m.length === 6) {
        [v[AT.tx], v[AT.ty]] = [m[4], m[5]];
        v[AT.sx] = Math.hypot(m[0], m[1]); v[AT.sy] = Math.hypot(m[2], m[3]);
        if (v[AT.sx] > .001) v[AT.rz] = Math.atan2(m[1], m[0]) * DEG;
      } else if (m.length === 16) {
        [v[AT.tx], v[AT.ty], v[AT.tz]] = [m[12], m[13], m[14]];
        v[AT.sx] = Math.hypot(m[0], m[1], m[2]); v[AT.sy] = Math.hypot(m[4], m[5], m[6]);
        if (v[AT.sx] > .001) {
          v[AT.rz] = Math.atan2(m[1], m[0]) * DEG;
          v[AT.ry] = Math.asin(Math.max(-1, Math.min(1, -m[2] / v[AT.sx]))) * DEG;
          v[AT.rx] = Math.atan2(m[6], m[10]) * DEG;
        }
      }
    }
    // The separate translate, scale and rotate properties apply on top of transform.
    const own = q => s[q] && s[q] !== 'none';
    if (own('translate') || own('scale') || own('rotate')) {
      const sc = own('scale') ? numbers(s.scale) : [1], kx = sc[0], ky = sc[1] ?? sc[0];
      const turn = own('rotate') ? numbers(s.rotate)[0] || 0 : 0, a = turn / DEG;
      const [px, py] = own('translate') ? splitTop(s.translate) : [];
      const w = pseudo ? parseFloat(s.width) : wide(el), h = pseudo ? parseFloat(s.height) : tall(el) || 0;
      const x = v[AT.tx] * kx, y = v[AT.ty] * ky;
      v[AT.tx] = length(px, w) + x * Math.cos(a) - y * Math.sin(a);
      v[AT.ty] = length(py, h) + x * Math.sin(a) + y * Math.cos(a);
      v[AT.sx] *= kx; v[AT.sy] *= ky; v[AT.rz] += turn;
    }
    v[AT.op] = +s.opacity;
    if (s.filter !== 'none') v[AT.blur] = +(/blur\(([\d.]+)/.exec(s.filter)?.[1] || 0);
    const bg = color(s.backgroundColor);
    v[AT.bgA] = bg[3] ?? 1;
    if (v[AT.bgA] > .02) [v[AT.bgR], v[AT.bgG], v[AT.bgB]] = bg;
    if (texted.has(el)) { const ink = color(s.color); [v[AT.inkR], v[AT.inkG], v[AT.inkB]] = ink; v[AT.inkA] = ink[3] ?? 1; }
    v[AT.dash] = parseFloat(s.strokeDashoffset) || 0;
    if (s.backgroundImage !== 'none') { const n = numbers(s.backgroundPosition); v[AT.bgX] = n[0] || 0; v[AT.bgY] = n[1] || 0; }
    if (s.clipPath !== 'none') {
      if (!/url|path/.test(s.clipPath) && s.clipPath.length > (clips.get(el) || '').length) clips.set(el, s.clipPath); // the fullest form we see
      const n = numbers(s.clipPath); for (let i = 0; i < 4; i++) v[AT.c1 + i] = n[i] || 0; }
    if (pseudo) { v[AT.w] = parseFloat(s.width) || 0; v[AT.h] = parseFloat(s.height) || 0; }
    else if (sized.has(el)) { v[AT.w] = wide(el); v[AT.h] = tall(el) || 0; }
    for (let i = 0; i < v.length; i++) if (!Number.isFinite(v[i])) v[i] = REST[i];
    return v;
  }
  const differs = (a, b) => { for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > NOISE[i]) return true; return false; };

  // A form field called "children" or "offsetHeight" hides the form's own property of that name. Ask the browser directly.
  const own = (proto, name) => { const get = Object.getOwnPropertyDescriptor(proto, name).get; return el => get.call(el); };
  const kids = own(Element.prototype, 'children'), left = own(HTMLElement.prototype, 'offsetLeft'), topOf = own(HTMLElement.prototype, 'offsetTop'), width = own(HTMLElement.prototype, 'offsetWidth'), height = own(HTMLElement.prototype, 'offsetHeight'), holder = own(HTMLElement.prototype, 'offsetParent');
  const wide = el => el instanceof HTMLElement ? width(el) : 0, tall = el => el instanceof HTMLElement ? height(el) : undefined;

  // ---------- naming and finding elements ----------
  // Scripts and styles are added in a different number and order on every visit. They are not counted, or every address after them would shift.
  const extras = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE']), counted = el => [...kids(el)].filter(c => !extras.has(c.tagName));
  const key = el => {
    const path = [];
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (!n.parentElement) return null;
      let place = 0; for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (!extras.has(s.tagName)) place++;
      path.unshift(n.tagName.toLowerCase() + ':' + place);
    }
    return path.join('>');
  };
  const find = path => {
    if (path === null || path === undefined) return null;
    let n = document.body;
    for (const step of path.split('>').filter(Boolean)) {
      const cut = step.lastIndexOf(':');
      n = n && counted(n)[+step.slice(cut + 1)];
      if (!n || n.tagName.toLowerCase() !== step.slice(0, cut)) return null;
    }
    return n;
  };
  /** Finds many addresses at once. They share most of their path, so each step is looked up only once. */
  const findAll = paths => {
    const seen = new Map([['', document.body]]), lists = new Map();
    const get = path => { if (seen.has(path)) return seen.get(path); const at = path.lastIndexOf('>'), up = get(at < 0 ? '' : path.slice(0, at)), step = path.slice(at + 1), cut = step.lastIndexOf(':'); if (up && !lists.has(up)) lists.set(up, counted(up)); const el = up && lists.get(up)[+step.slice(cut + 1)], ok = el && el.tagName.toLowerCase() === step.slice(0, cut) ? el : null; seen.set(path, ok); return ok; };
    return paths.map(get);
  };
  const name = el => {
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : cls ? '.' + cls : '');
  };

  // ---------- watching ----------
  const now = new Map();        // element -> last values
  const samples = new Map();    // element -> { down: [[y, values]], up: [...] }
  const series = [];            // { el, y, dir, points: [[ms, values]] } for changes that play over time
  const looping = new Map();    // element -> y where it kept moving on its own
  const blocks = new Map();     // block that keeps playing while the scroll stands still -> how many parts of it moved
  const inBlock = el => { for (let n = el; n; n = n.parentElement) if (blocks.has(n)) return true; return false; };
  const warnings = [];          // things we could not read. Said out loud, never fatal.
  const guard = (what, fn, other = null) => { try { return fn(); } catch (e) { if (warnings.length < 40) warnings.push({ what, error: String(e?.message || e).slice(0, 120) }); return other; } };
  const bars = new Map();       // fixed and sticky elements -> [[y, top, bottom, visible, fixed]]
  const videos = new Map();
  const pseudos = [];
  const known = new Set();
  let near = new Set();

  // Dense grids of tiny look-alikes: dots, squares, tiles. Each grid is one decoration, never thousands of moving parts.
  const PATTERN = { least: 25, size: 40 }, tiles = new WeakSet(), patterns = new Map(); // patterns: block that holds the grid -> { tag, count }
  const isTile = el => tiles.has(el) || (!!el.parentElement && tiles.has(el.parentElement));
  /** A tile is tiny, holds no words and has no more than one thing inside. Letters of a headline are words, so they never count. */
  const tileKind = el => {
    if (extras.has(el.tagName) || kids(el).length > 1 || el.textContent.trim()) return null;
    const r = el instanceof SVGGraphicsElement ? el.getBBox() : { width: wide(el), height: tall(el) || 0 };
    return r.width > 0 && r.height > 0 && Math.max(r.width, r.height) <= PATTERN.size ? `${el.tagName} ${Math.round(r.width)}x${Math.round(r.height)}` : null;
  };
  function findPatterns() {
    let fresh = false;
    for (const up of [document.body, ...document.body.querySelectorAll('*')]) {
      const n = up.childElementCount; if (n < 5 || (patterns.get(up)?.seen === n && patterns.get(up).one.isConnected) || isTile(up)) continue; // pages make their grids anew now and then
      guard('repeating pattern', () => {
        // All tiles in one block, or even rows of tiles inside one block.
        const own = [...kids(up)], each = own[0].childElementCount, rows = n * each > PATTERN.least && each >= 5 && own.every(c => c.childElementCount === each) ? own.flatMap(c => [...kids(c)]) : [];
        for (const list of [own, rows]) {
          if (list.length <= PATTERN.least || tiles.has(list[0])) continue;
          const by = new Map(); for (const el of list) { const k = tileKind(el); if (k) by.set(k, [...(by.get(k) || []), el]); else if (!by.size && el === list[8]) break; }
          for (const same of by.values()) if (same.length > PATTERN.least) { fresh = true; same.forEach(el => { tiles.add(el); el.setAttribute(QUIET, ''); }); patterns.set(up, { tag: same[0].tagName.toLowerCase(), count: Math.max(patterns.get(up)?.count || 0, same.length), seen: n, one: same[0] }); }
        }
      });
    }
    if (fresh && !document.adoptedStyleSheets.includes(still)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, still];
    if (fresh) for (const a of document.getAnimations()) if (a.effect?.target && isTile(a.effect.target)) retire(a);
  }
  // Tiles stand still while we measure. The rule is only added on pages that have such a grid.
  const still = new CSSStyleSheet(), QUIET = 'data-webmold-tile'; still.replaceSync(`[${QUIET}]{animation:none!important;transition:none!important;opacity:1!important}`);
  /** A tile's scripted animation goes straight to its end and leaves the browser's list. Thousands of them would slow every single frame. */
  function retire(a) {
    if (a instanceof CSSTransition || a instanceof CSSAnimation) return; // the rule above already stopped it
    try { if (a.effect.getComputedTiming().endTime !== Infinity) { a.finish(); a.commitStyles(); } } catch { /* not drawn right now */ }
    a.cancel();
  }
  /** One line per grid for the report. */
  const patternList = () => [...patterns].filter(([el]) => el.isConnected).map(([el, { tag, count }]) => ({ key: key(el), name: name(el), box: box(el), tag, count }));

  // Numbers that count up, such as "13,024 outages prevented". Nothing about their style changes, so they are found by their words.
  const counting = new Map(), figure = text => { const m = /^\D{0,6}(\d[\d.,\s]*)\D{0,6}$/.exec((text ?? '').trim()); return m ? parseFloat(m[1].replace(/[\s.,](?=\d{3}(\D|$))/g, '').replace(',', '.')) : NaN; };
  new MutationObserver(list => {
    for (const m of list) {
      const el = m.type === 'characterData' ? m.target.parentElement : m.target; if (!el?.isConnected || el.childElementCount) continue;
      const now = figure(el.textContent), was = figure(m.type === 'characterData' ? m.oldValue : m.removedNodes[0]?.data); if (Number.isNaN(now)) continue;
      if (!counting.has(el)) counting.set(el, { y: 0, values: Number.isNaN(was) ? [] : [was] });
      const q = counting.get(el); if (q.values.at(-1) === now) continue; q.values.push(now); q.t = performance.now(); if (q.values.length === 2) q.y = Math.round(scrollY);
    }
  }).observe(document, { subtree: true, childList: true, characterData: true, characterDataOldValue: true });
  /** Numbers that went one way in at least four steps. The key is the largest element around it that holds nothing but the number. */
  const counters = () => [...counting].filter(([el, { values: v }]) => el.isConnected && hasArea(el) && v.length > 4 && Math.abs(v.slice(1).reduce((n, q, i) => n + Math.sign(q - v[i]), 0)) >= .8 * (v.length - 1)).map(([el, { y, t, values }]) => {
    let top = el; while (top.parentElement !== document.body && /^[\s\d.,+%$€£₹x×kmb-]*$/i.test(top.parentElement.textContent)) top = top.parentElement;
    return { key: key(top), name: name(top), box: box(top), y, from: values[0], to: el.textContent.trim(), endless: performance.now() - t < 2000 };
  });

  // Content that a script adds while people look at it, such as the lines of a code editor. Nothing about it moves, so nobody else would notice.
  const added = new Set(), filled = new Map();
  new MutationObserver(list => { if (opening.done) for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1 || n.data?.trim()) added.add(n); }).observe(document, { childList: true, subtree: true });
  function noteFilled(at) {
    for (const n of added) { const el = n.nodeType === 1 ? n : n.parentElement, up = n.parentElement; if (up && up !== document.body && !filled.has(up) && !isTile(el) && document.body.contains(up) && hasArea(el) && onScreen(el, 0) && paints(el)) filled.set(up, at); }
    added.clear();
  }
  const filledList = () => [...filled.keys()].filter(el => el.isConnected && ![...filled.keys()].some(o => o !== el && o.contains(el))).map(el => ({ key: key(el), name: name(el), box: box(el) }));

  // The cookie notice belongs to the site's owner, not to its design. We leave it out, and say so.
  function cookies() {
    const parents = el => { const out = []; for (let n = el.parentElement; n; n = n.parentElement) out.push(n); return out; };
    const list = [...bars.keys(), ...document.querySelectorAll('[role=dialog],[role=alertdialog],[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i]')].filter(el => el.isConnected && el !== document.body && box(el)[3] < innerHeight * .8 && el.textContent.length < 2500 && /\bcookies?\b/i.test(el.textContent) && !el.querySelector('nav') && [el, ...parents(el)].some(q => getComputedStyle(q).position === 'fixed'));
    return list.filter(el => !list.some(o => o !== el && o.contains(el))).map(el => ({ key: key(el), name: name(el), box: box(el) }));
  }

  function collect() {
    const out = []; findPatterns();
    for (const el of document.body.querySelectorAll('*')) {
      if (IGNORE.has(el.tagName.toUpperCase()) || isTile(el)) continue;
      out.push(el);
      if (!known.has(el)) {
        known.add(el);
        const s = getComputedStyle(el);
        if (s.position === 'fixed' || s.position === 'sticky') bars.set(el, []);
        if (/(^|[ ,-])(height|width)|grid-template/.test(s.transitionProperty) || el.style?.height || el.style?.width) sized.add(el);
        if ([...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) texted.add(el);
        for (const pseudo of ['::before', '::after']) {
          const p = getComputedStyle(el, pseudo);
          if (p.content !== 'none' && p.content !== 'normal' && p.display !== 'none') pseudos.push({ el, pseudo, down: [], up: [] });
        }
      }
      if (out.length >= 7000) break;
    }
    return out;
  }
  const onScreen = (el, margin = .5) => guard('place of ' + el?.tagName, () => {
    const r = el.getBoundingClientRect();
    return (r.width || r.height) && r.bottom > -margin * innerHeight && r.top < (1 + margin) * innerHeight;
  }, false);

  /** False for empty elements that take no space, because nobody can see them move. */
  const hasArea = el => guard('size of ' + el?.tagName, () => { const r = el.getBoundingClientRect(); return (r.width > 0 && r.height > 0) || [...kids(el)].some(c => { const q = c.getBoundingClientRect(); return q.width > 0 && q.height > 0; }); }, false);
  /** Waits until nothing with an end is still playing. */
  async function calm(most) {
    const start = performance.now();
    while (performance.now() - start < most && document.getAnimations().some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity && (!a.timeline || a.timeline === document.timeline) && !(a.effect?.target && inBlock(a.effect.target)))) await wait(60, 33);
  }

  // Every animation the browser itself is running, with its declared timing.
  const animations = [], seen = new WeakSet(), ids = new WeakMap(); let lastId = 0, listed = 0;
  const idOf = el => { if (!ids.has(el)) ids.set(el, ++lastId); return ids.get(el); };
  const SKIP_PROPS = new Set(['offset', 'easing', 'composite', 'computedOffset', 'backgroundImage']);
  const place = { y: 0, from: 0, t: 0 }; // the current stop: where we are, where we came from, and when we left there
  /** Frames such as "calc(-50% + var(--x))" only mean something on this page. Ask the browser what they come to, in pixels. */
  function resolveFrames(el, frames) {
    if (!frames.some(f => Object.entries(f).some(([k, v]) => !SKIP_PROPS.has(k) && /calc\(|var\(|min\(|max\(|clamp\(/.test(v)))) return frames;
    return frames.map(f => {
      const props = Object.keys(f).filter(k => !SKIP_PROPS.has(k)), still = Object.fromEntries(props.map(k => [k, f[k]])), probe = el.animate([still, still], { duration: 1000, fill: 'both' });
      seen.add(probe); probe.pause(); const cs = getComputedStyle(el), v = read(el), out = { ...f };
      for (const k of props) out[k] = k === 'translate' ? `${v[AT.tx].toFixed(2)}px ${v[AT.ty].toFixed(2)}px` : cs[k];
      probe.cancel(); return out;
    });
  }
  /**
   * Reading an element is the expensive part, and most elements stand still. Script-made motion writes to the element's own style
   * or class, and declared motion shows up in the browser's list. Everything else gets a full reading every fourth time.
   */
  const marks = new WeakMap(); let rounds = 0;
  const playing = () => { const out = new Set(); for (const a of document.getAnimations()) if (a.playState === 'running' && a.effect?.target) out.add(a.effect.target); return out; };
  const stirred = (el, active, full) => { const mark = (el.getAttribute('style') || '') + '|' + (el.getAttribute('class') || '') + (el.getAttribute('transform') || ''), old = marks.get(el); if (mark !== old) marks.set(el, mark); return full || mark !== old || active.has(el); };
  function noteAnimations(dir) {
    // An element that is just opening up has no size yet when its animation starts. Look again for a moment before calling it invisible.
    for (let i = animations.length - 1; i >= 0 && i > animations.length - 60; i--) { const a = animations[i]; if (!a.shown && performance.now() - a.t < 500 && a.el.isConnected && hasArea(a.el)) { a.shown = true; a.box = box(a.el); } }
    let all = document.getAnimations(); if (all.length > listed + 60) { findPatterns(); all = document.getAnimations(); } listed = all.length; // a grid that just appeared starts thousands at once
    for (const a of all) {
      if (seen.has(a)) continue;
      seen.add(a);
      guard('one animation', () => noteOne(a, dir));
    }
  }
  /** A banner that arrives late moves every address below it. So addresses are written down again at the end. */
  const rename = () => { for (const a of animations) if (a.el.isConnected) a.key = key(a.el); };
  function noteOne(a, dir) {
    const effect = a.effect, el = effect?.target;
    if (!el) return; if (isTile(el)) { retire(a); return; }
    const timing = effect.getTiming(), endless = timing.iterations === Infinity;
    const frames = guard('animation frames', () => { const f = effect.getKeyframes(); return effect.pseudoElement ? f : resolveFrames(el, f); }); if (!frames) return;
    if (endless && !effect.pseudoElement) looping.set(el, Math.round(scrollY));
    const r = el.getBoundingClientRect(), t = performance.now() - (a.currentTime || 0);
    animations.push({
      el, id: idOf(el), key: key(el), name: name(el), box: box(el), ref: a, dir, y: Math.round(scrollY), from: place.from, wait: Math.round(Math.max(0, t - place.t)), t: Math.round(t), top: Math.round(r.top), shown: hasArea(el),
      duration: typeof timing.duration === 'number' ? timing.duration : 0, delay: timing.delay, easing: timing.easing,
      endless, pseudo: effect.pseudoElement || null, scrollDriven: !!(a.timeline && a.timeline !== document.timeline),
      frames: frames.map(f => Object.fromEntries([['offset', f.computedOffset], ['easing', f.easing], ...Object.entries(f).filter(([k]) => !SKIP_PROPS.has(k))])),
    });
  }

  /**
   * Goes to y and then stands still, watching every frame. With the scroll frozen, whatever still changes runs on a clock.
   *   quiet  how long nothing may change before we move on
   *   after  the same, once something has started to play: the next step of a sequence may still be waiting
   *   anywhere  also wait for the parts in `only` that are far from the screen. Read too early, a list on a timer looks as if it followed the scroll
   *   ends   only where things end up matters: a transition that was set off is told to finish, and few frames are drawn
   *   cap    parts still changing after this long will never settle. They belong to a demo or a loop.
   */
  async function go(y, how = {}) {
    try { return await goNow(y, how); } catch (e) { guard('stop at scroll ' + Math.round(y), () => { throw e; }); near = new Set(); return Math.round(scrollY); } // one bad stop costs that stop, not the scan
  }
  async function goNow(y, { cap = 3200, quiet = 260, after = 760, only = null, dir = 'down', ends = false, anywhere = false } = {}) {
    place.from = Math.round(scrollY); place.t = performance.now();
    jump(y);
    const list = (only || collect()).filter(el => !looping.has(el) && !inBlock(el) && (anywhere || onScreen(el)));
    const moved = new Map(), late = new Map();
    // drawn: when the first frame after the jump appeared. scripted: when something moved that the browser had not declared. Only that has to be filmed frame by frame.
    let last = 0, drawn = 0, played = false, scripted = 0, was = 0, quietly = 0, size = document.getElementsByTagName('*').length; const born = new Map();
    for (;;) {
      const spent = drawn ? performance.now() - drawn : 0;
      was = performance.now(); await frame(!drawn || (was - scripted < 100 && spent <= 1400) ? undefined : spent > 2600 || was - last > 400 ? 50 : 33, ends ? spent < 30 : spent < 200 || was - last < 100 || quietly++ % 2 === 0); // bigger steps while nothing moves, and for the long tail. Then half of them need no drawing
      const t = performance.now(); if (!drawn) { drawn = last = scripted = t; place.y = Math.round(scrollY); }
      noteAnimations(dir);
      if (ends) for (const el of list) for (const a of el.getAnimations()) if (a instanceof CSSTransition) a.finish();
      let changing = false; const active = playing(), full = t === drawn || rounds++ % 4 === 0;
      // Parts that are added while we stand here, for example the words of a headline, are watched from the moment they exist.
      const count = document.getElementsByTagName('*').length; if (!only && count !== size) { size = count; for (const el of collect()) if (!near.has(el) && !now.has(el) && !looping.has(el) && !inBlock(el) && onScreen(el)) { list.push(el); born.set(el, read(el)); } }
      for (const el of list) {
        const before = now.get(el); if (before && near.has(el) && !stirred(el, active, full || t - (moved.get(el)?.seen ?? -1e9) < 150)) continue;
        const v = read(el);
        if (!before || !near.has(el)) { now.set(el, v); near.add(el); if (!samples.has(el)) born.set(el, v); continue; } // stops can lie so far apart that a part comes near and plays within one
        if (!differs(before, v)) { const m = moved.get(el); if (m && t - m.seen < 60) m.points.push([+(t - drawn).toFixed(1), v]); continue; }
        now.set(el, v);
        if (looping.has(el)) continue;
        changing = true;
        if (!moved.has(el)) moved.set(el, { points: [[0, before]], seen: 0 });
        const m = moved.get(el); if (m.points.length === 1 && t - drawn > 20) m.points.push([+(was - drawn).toFixed(1), before]); // the last moment it was still
        m.points.push([Math.max(.1, +(t - drawn).toFixed(1)), v]); m.seen = t;
        if (!active.has(el)) scripted = t;
        if (t - drawn > 40) played = true;
        if (t - drawn > cap * .6) late.set(el, (late.get(el) || 0) + 1);
      }
      if (changing) last = t;
      if (t - last > (played ? after : quiet)) break;
      if (t - drawn > cap) { if (late.size) noteDemo([...late.keys()], place.y); break; }
    }
    near = new Set(list);
    const at = Math.round(scrollY);
    for (const el of list) {
      if (!samples.has(el)) samples.set(el, { down: [], up: [], key: key(el), box: box(el) }); // named now, because pages delete elements
      if (born.has(el) && moved.has(el)) samples.get(el)[dir].push([place.from, born.get(el)]);
      samples.get(el)[dir].push([at, now.get(el)]);
    }
    for (const [el, { points }] of moved) if (points.length >= 4) series.push({ el, y: at, dir, points, t: Math.round(drawn) });
    for (const p of pseudos) if (onScreen(p.el)) p[dir].push([at, read(p.el, p.pseudo)]);
    noteBars(at);
    for (const v of document.querySelectorAll('video')) {
      if (!onScreen(v, 0)) continue;
      if (!videos.has(v)) videos.set(v, []);
      videos.get(v).push([at, +v.currentTime.toFixed(2), v.paused]);
    }
    return at;
  }
  /** The block a sticky element is held by: the nearest parent that takes up space. A wrapper with display: contents does not. */
  const holderOf = el => { let up = el.parentElement; while (up && up !== document.body && getComputedStyle(up).display === 'contents') up = up.parentElement; return up || document.body; };
  /**
   * The framed block an element sits in, such as a feature card or a product window: smaller than the screen, with an edge you can see.
   * With `gone`, el is the nearest thing left around a part the page has since deleted. A drawing (svg) frames its own parts. `copy` says whether the element holds real content: a heading, a link, a button or a paragraph.
   */
  function cardOf(el, gone = false) {
    const phone = innerWidth < 768, painted = c => !/^transparent$|, 0\)$/.test(c), COPY = 'h1,h2,h3,h4,h5,h6,a[href],button';
    let card = null; for (let n = gone ? el : el.parentElement; n && n !== document.body; n = n.parentElement) {
      if (n instanceof SVGSVGElement && !n.ownerSVGElement) { card ??= n; continue; }
      if (!(n instanceof HTMLElement)) continue; if (tall(n) > innerHeight * .95) break;
      if (tall(n) < 60 || wide(n) < 80 || wide(n) > innerWidth * (phone ? .97 : .7)) continue;
      const s = getComputedStyle(n); let up = n.parentElement; while (up && up !== document.body && !painted(getComputedStyle(up).backgroundColor)) up = up.parentElement;
      const edge = (parseFloat(s.borderTopWidth) > 0 && painted(s.borderTopColor)) || s.boxShadow !== 'none' || (s.backgroundImage !== 'none') || (parseFloat(s.borderTopLeftRadius) > 0 && s.overflow !== 'visible') || (painted(s.backgroundColor) && s.backgroundColor !== getComputedStyle(up || document.body).backgroundColor);
      if (edge) card = n;
    }
    if (!card) return null;
    const near = el.closest(COPY), copy = (near && near !== card && card.contains(near)) || (!gone && (!!el.querySelector(COPY) || (el.textContent || '').trim().length >= 80)), r = card instanceof HTMLElement ? box(card) : [card.getBoundingClientRect()].map(q => [q.left, q.top + scrollY, q.width, q.height].map(Math.round))[0];
    return { key: key(card), name: name(card), box: r, copy: !!copy };
  }
  /** The biggest block around an element that still fits on the screen: for a piece of a product demo, that is the demo's window. */
  const frameOf = el => { let top = el; while (top.parentElement && top.parentElement !== document.body && box(top.parentElement)[3] <= innerHeight * .95) top = top.parentElement; return top; };
  /** Parts that never settle while the scroll stands still. One alone is a loop; several in one block are a demo. */
  function noteDemo(parts, y) {
    const groups = new Map();
    for (const el of parts) { if (!el.isConnected) continue; const top = frameOf(el); groups.set(top, [...(groups.get(top) || []), el]); }
    for (const list of groups.values()) {
      let holds = list[0]; while (!list.every(p => holds.contains(p))) holds = holds.parentElement;
      if (list.length === 1) looping.set(list[0], y); else blocks.set(holds, Math.max(blocks.get(holds) || 0, list.length));
    }
  }
  /** Is there anything to see in it? A fixed list that waits for messages shows nothing, and so does a menu whose parts are all see-through. */
  const MEDIA = /^(img|video|canvas|svg|iframe|embed|object|input|textarea|select|progress|meter)$/i, clear = c => /^transparent$|^rgba\(.*, 0\)$|\/ 0\)$/.test(c);
  function paints(el) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect(); if (s.display === 'none' || +s.opacity < .02) return false;
    const coated = q => !clear(q.backgroundColor) || q.backgroundImage !== 'none' || q.boxShadow !== 'none' || (q.backdropFilter ?? 'none') !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].some(d => parseFloat(q[`border${d}Width`]) && !clear(q[`border${d}Color`]));
    if (s.visibility === 'visible' && r.width > 2 && r.height > 2 && (MEDIA.test(el.tagName) || coated(s) || [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim()))) return true;
    if (['::before', '::after'].some(p => { const q = getComputedStyle(el, p); return q.content !== 'none' && q.content !== 'normal' && q.display !== 'none' && (coated(q) || /[^"\s]/.test(q.content)); })) return true;
    return [...kids(el)].some(paints);
  }
  function noteBars(at) {
    noteFilled(at);
    for (const [el, rows] of bars) {
      const r = el.getBoundingClientRect(), shown = r.width >= 40 && r.height >= 14 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && paints(el);
      const slide = shown ? read(el)[AT.ty] : 0; // its own movement is a scene of its own
      rows.push([at, Math.round(r.top - slide), Math.round(innerHeight - r.bottom + slide), shown ? 1 : 0, getComputedStyle(el).position === 'fixed' ? 1 : 0]);
    }
  }

  // ---------- layout without motion ----------
  /** Runs fn while sticky elements sit at their natural place, so positions do not depend on the scroll. */
  function unstuck(fn) {
    const held = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (getComputedStyle(el).position !== 'sticky') continue;
      held.push([el, el.getAttribute('style')]);
      el.style.setProperty('position', 'relative', 'important');
      el.style.setProperty('inset', 'auto', 'important');
    }
    try { return fn(); } finally { for (const [el, style] of held) style === null ? el.removeAttribute('style') : el.setAttribute('style', style); }
  }
  /** [left, top, width, height] in page pixels, ignoring transforms. */
  const box = el => guard('position of ' + el?.tagName, () => boxNow(el), [0, 0, 0, 0]);
  function boxNow(el) {
    const rough = () => { const r = el.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round); };
    if (!(el instanceof HTMLElement)) return rough();
    let x = 0, top = 0;
    for (let n = el; n; n = holder(n)) { if (!(n instanceof HTMLElement)) return rough(); x += left(n); top += topOf(n); } // HTML inside a drawing has the drawing as its parent
    if (getComputedStyle(el).position === 'fixed') top += scrollY;
    return [x, top, width(el), height(el)];
  }
  const boxes = paths => unstuck(() => paths.map(p => { const el = find(p); return el ? box(el) : null; }));

  // ---------- motion that plays when the page opens ----------
  const opening = new Map(), lastSeen = new Map(), unseen = new WeakMap(); // unseen: how long an element may have been moving before our first reading
  /** Resolves once the page is awake and nothing has changed for a second, or `ms` after it woke up. */
  async function watchOpening(ms = 9000) {
    while (!document.body) await frame();
    const start = performance.now(), real = clock?.real.now ?? (() => performance.now()); const all = document.getElementsByTagName('*'); let list = [], n = 0, last = start, ready = 0, rest = 0, size = 0, round = 0;
    const over = () => ready ? performance.now() >= (opening.limit ? Math.max(start + Math.min(ms, opening.limit), ready + 900) : ready + ms) : performance.now() - start > 4 * ms; // later visits stop when the first one had settled
    while (!over() && !opening.done) {
      // While the page is still loading it needs the processor more than we do, so we watch for a third of the time at most.
      if (real() < rest && (!clock || clock.live)) { await frame(); continue; }
      const began = real(); noteAnimations('load'); const t = performance.now(), before = last; if (!ready && (clock ? clock.loaded : document.readyState === 'complete')) ready = t;
      if (ready && t - ready > 1400 && t - last > 1000) break;
      if (n++ % 12 === 0 || all.length > size) { size = all.length; if (all.length > known.size) findPatterns(); list = [...document.body.querySelectorAll('*')].filter(el => !IGNORE.has(el.tagName.toUpperCase()) && !isTile(el) && onScreen(el, 0)).slice(0, 900); } // new parts often start moving the moment they are added
      const active = playing(), full = n % 4 === 1;
      for (const el of list) {
        const rows = opening.get(el); if (rows && !stirred(el, active, full || t - rows[rows.length - 1][0] < 150)) { lastSeen.set(el, performance.now()); continue; }
        const v = read(el);
        if (!rows) { opening.set(el, [[performance.now(), v]]); unseen.set(el, performance.now() - round); }
        else if (differs(rows[rows.length - 1][1], v)) {
          if (lastSeen.get(el) > rows[rows.length - 1][0]) rows.push([lastSeen.get(el), rows[rows.length - 1][1]]); // the last moment it was still
          rows.push([performance.now(), v]); if (rows.length < 160) last = t; // something that never stops must not keep us here
        }
        lastSeen.set(el, performance.now());
      }
      round = t; rest = real() + (real() - began) * (opening.limit ? .5 : 2); // later visits load from memory, so we can look more often
      const age = t - start; // most openings are over within three seconds. What still plays then is long, and long motion needs fewer readings
      await frame(clock?.live ? undefined : age > 5000 ? 50 : (before === last && t - last > 200) || age > 3000 ? 33 : undefined);
    }
    opening.done = true; opening.ended = performance.now();
  }
  const opened = watchOpening(); let reached; const halfway = new Promise(done => { reached = done; });

  window.__webmold = {
    CHANNELS, AT, FLOOR, read, differs, key, find, findAll, halfway, reached, name, collect, onScreen, go, jump, frame, wait, box, boxes, unstuck, noteAnimations, noteBars, hasArea, calm,
    scrollEnd, round, numbers, now, samples, series, looping, bars, videos, pseudos, animations, opening, unseen, sized, texted, contexts, clips, sealed, hostOf, spots: new Map(),
    place, blocks, inBlock, isTile, patternList, counters, cookies, filledList, warnings, guard, opened, noteDemo, frameOf, holderOf, cardOf, rename, playing, kids, tall, forgetNear: () => { near = new Set(); },
  };
})();
