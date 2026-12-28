/*
 * WebMold player. Plays the scenes in motion.json on your own page. No dependencies.
 *
 * Label the elements that move:   <div data-scene="D5">        (several ids are fine: "D5 M2")
 * In a sequence each has a number: <div data-scene="D7.1">  <div data-scene="D7.2">
 * Label what the rules mention:   <section data-section="02">  <div data-anchor="A1">
 * Then load this file with a script tag that has data-motion="motion.json", or call WebMold.play(motion).
 *
 * Pins and bars are plain CSS (position: sticky or fixed), so the player leaves them alone.
 */
(() => {
  const EDGE = { top: 0, middle: .5, bottom: 1 };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const all = (attr, id) => [...document.querySelectorAll(`[${attr}~="${id}"]`)];

  function along(points, x) {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      if (x <= b[0]) return b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    }
    return points[points.length - 1][1];
  }

  // The scanner uses these same three functions to replay every scene before it writes it down. If they change, its proof changes too.
  const math = {
    /** The scroll position a rule points to. `page` is { vh, end }, the box is the element the rule hangs on. */
    positionOf(rule, top, height, page) {
      if (rule.a === 'page') return rule.screens !== undefined ? rule.screens * page.vh : rule.at !== undefined ? rule.at * page.end : rule.e === 'bottom' ? page.end - rule.px : rule.px;
      if (rule.progress !== undefined) return top + rule.progress * height;
      if (rule.through !== undefined) return top + rule.through * (height - page.vh);
      return top + height * EDGE[rule.e] - rule.at * page.vh - rule.px;
    },
    /** One value at scroll y. Each ramp comes with `a` and `b`, the scroll positions its rules point to. */
    valueAt(ramps, y, screens) {
      let value = ramps[0].from;
      for (const r of ramps) {
        const a = r.a, b = Math.max(a + 1, r.b); if (y < a && r !== ramps[0]) break;
        const move = (r.to - r.from) * (r.unit === 'screen' ? screens : r.unit === 'scroll' ? (b - a) / r.span : 1);
        value = r.from + move * along(r.keys, clamp((y - a) / (b - a), 0, 1));
      }
      return value;
    },
    /** Starts everything one element does. `steps` are [{ delay, parts }]. A later step on the same property waits its turn. */
    animate(el, steps) {
      const used = new Set(), list = steps.flatMap(s => s.parts.map(p => ({ p, delay: s.delay + p.delay }))).sort((a, b) => a.delay - b.delay);
      return list.map(({ p, delay }) => {
        const props = propsOf(p), again = props.some(k => used.has(k)); props.forEach(k => used.add(k));
        return el.animate(p.frames, { duration: p.duration, delay, easing: p.easing, fill: again ? 'forwards' : 'both' });
      });
    },
  };
  const propsOf = part => [...new Set(part.frames.flatMap(f => Object.keys(f)))].filter(k => k !== 'offset' && k !== 'easing');

  /** Top and height in page pixels, ignoring transforms. */
  function place(el) {
    if (el.offsetHeight === undefined) { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, height: r.height }; }
    let top = 0;
    for (let n = el; n; n = n.offsetParent) top += n.offsetTop;
    return { top, height: el.offsetHeight };
  }

  /** Runs fn with sticky parents at their natural place, so positions do not depend on the scroll. */
  function unstuck(elements, fn) {
    const held = new Map();
    for (const el of elements) for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (held.has(n) || getComputedStyle(n).position !== 'sticky') continue;
      held.set(n, n.getAttribute('style'));
      n.style.setProperty('position', 'relative', 'important'); n.style.setProperty('inset', 'auto', 'important');
    }
    try { return fn(); } finally { for (const [n, style] of held) style === null ? n.removeAttribute('style') : n.setAttribute('style', style); }
  }

  function paint(el, v, scene) {
    const s = el.style, has = (...c) => c.some(q => q in v), n = (c, rest) => v[c] ?? rest;
    if (has('rx', 'ry')) {
      s.transform = `${scene.perspective ? `perspective(${scene.perspective}px) ` : ''}translate3d(${n('tx', 0)}px,${n('ty', 0)}px,${n('tz', 0)}px) rotateZ(${n('rz', 0)}deg) rotateY(${n('ry', 0)}deg) rotateX(${n('rx', 0)}deg) scale(${n('sx', 1)},${n('sy', 1)})`;
    } else {
      if (has('tx', 'ty', 'tz')) s.translate = `${n('tx', 0)}px ${n('ty', 0)}px ${n('tz', 0)}px`;
      if (has('sx', 'sy')) s.scale = `${n('sx', 1)} ${n('sy', 1)}`;
      if (has('rz')) s.rotate = `${v.rz}deg`;
    }
    if (has('op')) s.opacity = v.op;
    if (has('blur')) s.filter = `blur(${v.blur}px)`;
    if (has('bgR', 'bgG', 'bgB', 'bgA')) s.backgroundColor = `rgba(${n('bgR', 0)},${n('bgG', 0)},${n('bgB', 0)},${n('bgA', 1)})`;
    if (has('inkR', 'inkG', 'inkB', 'inkA')) s.color = `rgba(${n('inkR', 0)},${n('inkG', 0)},${n('inkB', 0)},${n('inkA', 1)})`;
    if (has('dash')) s.strokeDashoffset = `${v.dash}px`;
    if (has('bgX', 'bgY')) s.backgroundPosition = `${n('bgX', 0)}px ${n('bgY', 0)}px`;
    if (has('c1', 'c2', 'c3', 'c4') && scene.clip) { let i = 0; s.clipPath = scene.clip.replace(/#/g, () => n('c' + ++i, 0)); }
    if (has('w')) s.width = `${v.w}px`;
    if (has('h')) s.height = `${v.h}px`;
  }

  function play(motion) {
    let running = null;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const pick = () => calm.matches ? null : motion.views[innerWidth < 768 && motion.views.mobile ? 'mobile' : 'desktop'] || Object.values(motion.views)[0];
    const start = () => { const view = pick(); if (running?.view === view) return running?.measure(); running?.stop(); running = view ? run(view) : null; };
    let timer; const later = () => { clearTimeout(timer); timer = setTimeout(start, 120); };
    start();
    addEventListener('resize', later); calm.addEventListener('change', later);
    const grow = new ResizeObserver(later); grow.observe(document.body);
    return { refresh: start, stop() { removeEventListener('resize', later); calm.removeEventListener('change', later); grow.disconnect(); running?.stop(); running = null; } };
  }

  function run(view) {
    const scenes = [], missing = [], undo = [];
    const anchors = new Map();
    const anchor = id => {
      if (!anchors.has(id)) { const found = id[0] === 'S' ? all('data-section', id.slice(1)) : all('data-anchor', id); if (!found.length) missing.push(id); anchors.set(id, found); }
      return anchors.get(id);
    };
    const keep = (el, props) => { const old = props.map(p => [p, el.style[p]]); undo.push(() => old.forEach(([p, v]) => { el.style[p] = v; })); };

    for (const scene of view.scenes) {
      const items = scene.type === 'sequence' ? Array.from({ length: scene.n }, (_, i) => all('data-scene', `${scene.id}.${i + 1}`)[0]) : all('data-scene', scene.id);
      if (!items.some(Boolean) || !MAKE[scene.type]) continue;
      scenes.push(MAKE[scene.type](scene, items, keep));
    }
    for (const s of scenes) for (const r of s.rules) if (r.rule.a !== 'self' && r.rule.a !== 'page') anchor(r.rule.a);
    if (missing.length) console.warn(`WebMold: nothing on the page is labelled ${missing.join(', ')}. The scenes that use it follow their own position instead.`);

    /** Turns every rule into a scroll position on this page, at this size. */
    function measure() {
      const end = document.documentElement.scrollHeight - innerHeight, vh = innerHeight;
      const target = r => r.rule.a === 'self' ? r.el : (anchor(r.rule.a)[r.item ?? 0] || anchor(r.rule.a)[0] || r.el);
      const rules = scenes.flatMap(s => s.rules), used = new Set(rules.filter(r => r.rule.a !== 'page').map(target));
      const boxes = unstuck(used, () => new Map([...used].map(el => [el, place(el)])));
      for (const r of rules) {
        const { rule } = r;
        const b = rule.a === 'page' ? {} : boxes.get(target(r));
        r.y = math.positionOf(rule, b.top, b.height, { vh, end });
      }
      for (const [el, moves] of turns) for (const [k, list] of Object.entries(moves)) { list.sort((a, b) => a.rule.y - b.rule.y); if (!list.some(c => c.on)) settle(el, [k]); }
      tick(true);
    }

    const again = () => { last = null; }; // another scene let go of a style: write ours again
    let last = null, before = performance.now(), frame;
    function tick(force) {
      const y = scrollY, now = performance.now(), dt = now - before; before = now;
      if (force === true || y !== last || scenes.some(s => s.busy)) for (const s of scenes) s.update(y, dt, force === true, view, again);
      last = y;
    }
    const loop = () => { tick(); frame = requestAnimationFrame(loop); };
    measure(); loop();
    return { view, measure, stop() { cancelAnimationFrame(frame); scenes.forEach(s => s.stop?.()); undo.reverse().forEach(fn => fn()); turns.clear(); } };
  }

  // One element may move more than once, such as in and later out again. Its moves take turns: the last one set off holds the element,
  // and before any of them has played the first one does.
  const turns = new Map(); // element -> { property: its moves, top to bottom }
  function settle(el, props) {
    for (const k of props) {
      const list = turns.get(el)[k], card = list.findLast(c => c.on) ?? list[0];
      // Hand back to the page's own styles, except where the motion can still reverse or ends somewhere new.
      el.style[k] = card.on ? (card.keeps ? card.last[k] : '') : card.first[k];
    }
  }

  const MAKE = {
    /** Values tied directly to the scroll. */
    scroll(scene, items, keep) {
      const rules = [], parts = items.map((el, i) => {
        keep(el, ['translate', 'scale', 'rotate', 'transform', 'opacity', 'filter', 'backgroundColor', 'color', 'strokeDashoffset', 'backgroundPosition', 'clipPath', 'width', 'height', 'transformOrigin']);
        if (scene.origin) el.style.transformOrigin = scene.origin;
        return { el, ch: scene.ch.map(c => ({ c: c.c, ramps: c.ramps.map(r => {
          const start = { el, rule: r.starts?.[i % r.starts.length] ?? r.start }, end = { el, rule: r.ends?.[i % r.ends.length] ?? r.end };
          rules.push(start, end); return { ...r, start, end };
        }) })) };
      });
      const self = { rules, busy: false, update(y, dt, force, view) {
        if (scene.lag && self.at !== undefined && !force) { self.at += (y - self.at) * (1 - Math.exp(-dt / (scene.lag / 2.3))); self.busy = Math.abs(y - self.at) > .3; if (!self.busy) self.at = y; } else self.at = y;
        for (const { el, ch } of parts) {
          const v = { ...scene.still };
          for (const { c, ramps } of ch) {
            for (const r of ramps) { r.a = r.start.y; r.b = r.end.y; }
            v[c] = +math.valueAt(ramps, self.at, innerHeight / view.height).toFixed(4);
          }
          paint(el, v, scene);
        }
      } };
      return self;
    },

    /** Plays over time once a rule is met. In a reveal every item does the same; in a sequence each item has steps of its own. */
    reveal(scene, items, keep) {
      const lead = items[scene.lead || 0] || items.find(Boolean);
      const rules = items.map(el => ({ el: scene.each ? el : lead, rule: scene.trigger === 'load' ? { a: 'page', px: -1 } : scene.trigger }));
      const cards = items.map((el, i) => {
        if (!el) return null; // a step the page has no element for
        const steps = scene.steps ? scene.steps.filter(s => s.i === i) : [{ delay: scene.delays[i % scene.delays.length] || 0, parts: scene.parts }];
        const parts = steps.flatMap(s => s.parts.map(p => ({ p, at: s.delay + p.delay }))).sort((a, b) => a.at - b.at).map(q => q.p), props = [...new Set(parts.flatMap(propsOf))];
        keep(el, [...props, 'transformOrigin']);
        const origin = scene.origins?.[i] ?? scene.origin; if (origin) el.style.transformOrigin = origin;
        const first = {}, last = {}; for (const p of parts) for (const k of propsOf(p)) { const f = p.frames.filter(q => k in q); first[k] ??= f[0][k]; last[k] = f[f.length - 1][k]; }
        const card = { el, steps, parts, props, first, last, on: false, live: [], rule: rules[i], keeps: scene.replay || scene.stay };
        const mine = turns.get(el) ?? turns.set(el, {}).get(el); props.forEach(k => (mine[k] ??= []).push(card));
        return card;
      });
      let again = () => {};
      const go = (card, forward) => {
        card.on = forward;
        // A move of this element that is still under way stops here. Otherwise it would show again once this one is over.
        for (const other of new Set(card.props.flatMap(k => turns.get(card.el)[k]))) if (other.live.length) { other.live.forEach(a => a.cancel()); other.live = []; if (other !== card) settle(other.el, other.props); }
        const back = p => ({ ...p, frames: card.steps.length > 1 ? [card.last, card.first].map((f, k) => Object.fromEntries([...propsOf(p).map(q => [q, f[q]]), ['offset', k]])) : [...p.frames].reverse().map(f => ({ ...f, offset: 1 - f.offset })) });
        const live = card.live = math.animate(card.el, forward ? card.steps : card.steps.length > 1 ? [{ delay: 0, parts: card.parts.filter((p, k) => card.parts.findIndex(q => propsOf(q).join() === propsOf(p).join()) === k).map(p => ({ ...back(p), delay: 0 })) }] : card.steps.map(s => ({ ...s, parts: s.parts.map(back) })));
        Promise.all(live.map(a => a.finished)).then(() => {
          settle(card.el, card.props); live.forEach(a => a.cancel()); again();
        }).catch(() => {});
      };
      return { rules, update(y, dt, force, view, retry) { again = retry; cards.forEach((card, i) => { if (!card) return; const past = y >= rules[i].y; if (past && !card.on) go(card, true); else if (!past && card.on && scene.replay) go(card, false); }); }, stop() { cards.forEach(c => c?.live.forEach(a => a.cancel())); } };
    },

    /** A list where one item at a time is active. */
    steps(scene, items, keep) {
      items.forEach(el => keep(el, [scene.prop]));
      const rules = scene.rules.map((rule, k) => ({ el: items[k + 1] || items[items.length - 1], rule, item: rule.a[0] === 'A' && scene.set ? k + 1 : 0 }));
      const paintItem = (i, on) => { items[i].style[scene.prop] = on ? scene.active : scene.idle; };
      let now = 0;
      items.forEach((_, i) => paintItem(i, i === 0));
      return { rules, update(y, dt, force) {
        const next = rules.filter(r => y >= r.y).length; if (next === now) return;
        for (const [i, on] of [[now, false], [next, true]]) {
          if (!items[i]) continue;
          const from = getComputedStyle(items[i])[scene.prop]; paintItem(i, on);
          if (!force) items[i].animate([{ [scene.prop]: from }, { [scene.prop]: on ? scene.active : scene.idle }], { duration: scene.duration, delay: scene.delay, easing: scene.easing, fill: 'backwards' });
        }
        now = next;
      } };
    },
  };

  MAKE.sequence = MAKE.reveal;

  globalThis.WebMold = { play, math };
  const tag = globalThis.document?.currentScript, file = tag?.dataset.motion;
  if (file) fetch(file).then(r => r.json()).then(play);
})();
