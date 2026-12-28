// Turns raw measurements into scenes: what moves, how, and the rule that starts it.
import { moved } from './motionfile.js';
import { corners, level, ramps, fitTime, steady, tidy, measureMove, missedStart, placed, strays, swings } from './curves.js';
import { findRule, findRampRules, findClockRule, crossedAt, positionOf } from './rules.js';
import { homeIn } from './demos.js';

const COLOR = { bg: ['bgR', 'bgG', 'bgB', 'bgA'], ink: ['inkR', 'inkG', 'inkB', 'inkA'] };
const ALIAS = { opacity: ['op'], transform: ['tx', 'ty', 'tz', 'sx', 'sy', 'rz', 'ry', 'rx'], translate: ['tx', 'ty'], scale: ['sx', 'sy'], rotate: ['rz'], filter: ['blur'], backgroundColor: COLOR.bg, color: COLOR.ink, height: ['h'], width: ['w'], clipPath: ['c1', 'c2', 'c3', 'c4'], strokeDashoffset: ['dash'] };
const FRAME_PROPS = new Set([...Object.keys(ALIAS), 'boxShadow', 'borderColor', 'borderRadius', 'maxHeight', 'gridTemplateRows', 'letterSpacing', 'fill', 'stroke', 'backdropFilter', 'backgroundPosition', 'top', 'left', 'right', 'bottom', 'maskPosition', 'visibility']);

/** Coarse look at one mover: is each value tied to the scroll, a one-time change, or something that comes and goes? */
export function classify({ down, up }, channels) {
  const out = [], op = channels.findIndex(q => q[0] === 'op'), dark = row => op >= 0 && row[1][op] <= .03;
  channels.forEach(([ch, floor], c) => {
    const D = down.map(([y, v]) => [y, v[c]]).sort((a, b) => a[0] - b[0]), U = up.map(([y, v]) => [y, v[c]]);
    const all = [...D, ...U].map(q => q[1]);
    if (!all.length) return;
    const lo = Math.min(...all), hi = Math.max(...all), travel = hi - lo;
    if (travel < floor) return;
    const alpha = /^(bg|ink)[RGB]$/.test(ch) ? channels.findIndex(q => q[0] === ch.slice(0, -1) + 'A') : -1; // a see-through color cannot be seen changing
    if (alpha >= 0 && Math.max(...[...down, ...up].map(q => q[1][alpha])) < .03) return;
    // It changed only while the part was see-through, so nobody could see it.
    if (c !== op && [down, up].every(l => l.every((r, i) => !i || Math.abs(r[1][c] - l[i - 1][1][c]) < .07 * travel || (dark(r) && dark(l[i - 1]))))) return;
    let agree = 0, compared = 0;
    for (const [y, u] of U) {
      const i = D.findIndex(q => q[0] >= y);
      if (i < 0 || (i === 0 && D[0][0] - y > 60)) continue;
      const pair = i ? [D[i - 1][1], D[i][1]] : [D[i][1]];
      compared++;
      if (u >= Math.min(...pair) - .06 * travel && u <= Math.max(...pair) + .06 * travel) agree++;
    }
    const between = all.filter(v => v > lo + .07 * travel && v < hi - .07 * travel).length;
    const upSpread = U.length ? Math.max(...U.map(q => q[1])) - Math.min(...U.map(q => q[1])) : 0;
    const kind = !U.length ? 'once' : upSpread < .1 * travel ? 'once' : compared && agree / compared >= .85 && between >= 2 ? 'linked' : 'toggle';
    const leaps = D.some((q, i) => i && Math.abs(q[1] - D[i - 1][1]) >= SNAP.share * travel), drift = kind === 'linked' && !leaps ? 0 : driftOf(D, U, travel, floor);
    out.push({ ch, kind, travel, ...(drift ? { drift } : {}) });
  });
  return out;
}

/** What a channel still does with the scroll once its one big change is over, in its own unit. A phone on a shelf snaps into place, then drifts a little. 0 when it holds still. */
function driftOf(D, U, travel, floor) {
  let k = 1; for (let i = 2; i < D.length; i++) if (Math.abs(D[i][1] - D[i - 1][1]) > Math.abs(D[k][1] - D[k - 1][1])) k = i;
  const down = D.slice(k), up = U.filter(q => q[0] > D[k]?.[0]).sort((a, b) => a[0] - b[0]), spread = l => Math.max(...l.map(q => q[1])) - Math.min(...l.map(q => q[1])); if (down.length < 3 || up.length < 2) return 0;
  const size = spread(down); if (size < floor || size > .5 * travel || spread(up) < .4 * size) return 0;
  const near = up.filter(([y, u]) => { const i = down.findIndex(q => q[0] >= y), pair = i > 0 ? [down[i - 1][1], down[i][1]] : [down.at(i)[1]]; return u >= Math.min(...pair) - .15 * size && u <= Math.max(...pair) + .15 * size; });
  return near.length >= .85 * up.length ? +size.toFixed(2) : 0;
}

/**
 * Most of a change between two neighbouring readings of the slow walk: something switched it, the scroll did not drive it, however gently it goes on afterwards.
 * So it is set off, once or each time. The same goes for a list that moves up one line at a time.
 * Where a part also drifts on with the scroll, the two are told apart: positions add up, so the snap and the drift each get a scene.
 * Anything else that drifts keeps a note of it.
 */
export function unmaskSnaps(run, movers, channels) {
  for (const m of movers) for (const c of [...m.classes]) {
    const seen = run.down[m.key], i = seen?.channels.indexOf(c.ch) ?? -1; if (i < 0 || c.eased) continue;
    if (c.kind === 'linked' && staircase(run, m.key, c, seen.rows.map(r => [r[1], r[2 + i]]))) { Object.assign(c, { kind: 'toggle', drift: 0, stairs: true }); continue; }
    const rows = seen.rows.map(r => [r[0], r[2 + i]]), range = Math.max(...rows.map(r => r[1])) - Math.min(...rows.map(r => r[1])), k = rows.findIndex(([y, v], n) => n && range > .5 * c.travel && y - rows[n - 1][0] <= SNAP.within && Math.abs(v - rows[n - 1][1]) >= SNAP.share * range); if (k < 0) { if (c.kind === 'linked') c.drift = 0; continue; }
    const up = m.up.map(q => q[1][m.at[c.ch]]), by = rows[k][1] - rows[k - 1][1];
    Object.assign(c, { kind: Math.max(...up) - Math.min(...up) >= .5 * c.travel ? 'toggle' : 'once', drift: driftAfter(rows.slice(k), c.travel, channels.find(q => q[0] === c.ch)[1]) });
    if (!c.drift || !/^t[xy]$/.test(c.ch)) continue;
    const snap = { from: rows[k - 1][1], by }; m.classes.push({ ch: c.ch, kind: 'linked', travel: c.drift, snap }); Object.assign(c, { travel: Math.abs(by), snap, drift: 0 });
  }
}
const SNAP = { share: .8, within: 20 }; // of the travel, within this many pixels of scroll: two readings of the slow walk
/** How far a part goes on moving after its snap, on the slow walk. It has to do so gently and over a good stretch of scroll. The referee walks at another speed, so a mere timer would fail there. */
function driftAfter(rows, travel, floor) {
  const values = rows.map(r => r[1]), size = Math.max(...values) - Math.min(...values); if (size < floor || size > .5 * travel) return 0;
  const from = rows.findIndex(r => Math.abs(r[1] - rows[0][1]) > .05 * size), to = rows.findIndex(r => Math.abs(r[1] - rows.at(-1)[1]) < .05 * size);
  return to > from && rows[to][0] - rows[from][0] >= 400 && rows.every((r, n) => !n || Math.abs(r[1] - rows[n - 1][1]) <= .35 * size) ? +size.toFixed(2) : 0;
}
/** Every change belongs to a short move the browser declared, and most of the time nothing moves. Rows are [ms, value]. */
function staircase(run, key, c, rows) {
  const moves = run.animations.filter(a => a.key === key && a.dir === 'down' && a.duration && !a.endless && !a.scrollDriven).filter(a => propsOf(realFrames(a.frames) ?? []).some(p => ALIAS[p]?.includes(c.ch))).map(a => [a.t, a.t + Math.max(0, a.delay) + a.duration]).sort((a, b) => a[0] - b[0]);
  if (moves.length < 2 || moves.reduce((n, [a, z]) => n + z - a, 0) > .5 * (moves.at(-1)[1] - moves[0][0])) return false;
  return rows.every(([t, v], n) => !n || Math.abs(v - rows[n - 1][1]) <= .02 * c.travel || moves.some(([a, z]) => t > a - 40 && rows[n - 1][0] < z + 40));
}

/** Movers whose settled value differs from the value during a steady scroll: they follow with a delay. */
export function laggards(movers, base) {
  const out = new Set(movers.filter(m => m.classes.some(c => c.eased)).map(m => m.key));
  for (const m of movers) {
    const seen = base.down[m.key];
    if (!seen) continue;
    for (const c of m.classes.filter(q => q.kind === 'linked' && !q.snap)) { // a drift of a few pixels is read best on the walk
      const i = seen.channels.indexOf(c.ch); if (i < 0) continue;
      const line = seen.rows.map(r => [r[0], r[2 + i]]); let sum = 0, n = 0;
      for (const [y, row] of m.down) {
        const v = row[m.at[c.ch]];
        const near = line.reduce((a, b) => Math.abs(b[0] - y) < Math.abs(a[0] - y) ? b : a, [Infinity, 0]);
        if (Math.abs(near[0] - y) > 12) continue;
        sum += Math.abs(near[1] - v) / c.travel; n++;
      }
      if (n > 2 && sum / n > .03) { out.add(m.key); break; }
    }
  }
  return out;
}

const series = (run, key, ch, calm) => {
  const still = calm?.[key];
  if (still) return corners(still.map(([y, v]) => [y, v[ch.index]]));
  const seen = run.down[key], i = seen ? seen.channels.indexOf(ch.name) : -1;
  return i < 0 ? [] : [...seen.rows.map(r => [r[0], r[2 + i]]), ...(seen.extra || []).map(r => [r[0], r[1 + i]])].sort((a, b) => a[0] - b[0]);
};
/** Document order, because that is the order in which labels are found on a page. */
const inOrder = (a, b) => { const p = a.key.split('>'), q = b.key.split('>'); for (let i = 0; i < Math.min(p.length, q.length); i++) { const d = parseInt(p[i].slice(p[i].lastIndexOf(':') + 1)) - parseInt(q[i].slice(q[i].lastIndexOf(':') + 1)); if (d) return d; } return p.length - q.length; };

const parents = key => { const p = key.split('>'), out = []; for (let i = p.length - 1; i > 0; i--) out.push(p.slice(0, i).join('>')); return out; };

export function buildScenes({ view, coarse, movers, opening, runs, calm, sections, demos = [] }) {
  const views = Object.fromEntries(Object.entries(runs).map(([k, r]) => [k, { vh: r.vh, end: r.end, blur: r.blur }]));
  const names = Object.keys(runs), base = runs.base, vh = base.vh;
  const boxIn = (v, key) => runs[v].boxes[key] || null;
  const index = Object.fromEntries(coarse.channels.map(([n], i) => [n, i]));
  const sectionOf = (box, key) => { const own = sections.findIndex(s => key?.startsWith(s.key + '>')); if (own >= 0) return own; /* sections may overlap */ const mid = box[1] + Math.min(box[3], vh) / 2; const i = sections.findIndex(s => mid < s.box[1] + s.box[3]); return i < 0 ? sections.length - 1 : i; };

  // Anchors an element can hang on: itself, any section, or a wrapper around it. Something that sticks to the screen has no
  // useful place of its own, so what is inside it hangs on the nearest block that really scrolls.
  const sticks = runs.base.bars.filter(b => b.rows.some((r, i) => i && Math.abs(r[1] - b.rows[i - 1][1]) <= 1 && r[0] - b.rows[i - 1][0] >= 10)).map(b => b.key);
  const stuck = key => sticks.some(k => key === k || key.startsWith(k + '>'));
  const anchorsFor = key => {
    const list = [{ ref: 'self', cost: stuck(key) ? 8 : 0, boxOf: (v, e) => boxIn(v, e.self) }], used = new Set();
    sections.forEach(s => { if (stuck(s.key)) return; list.push({ ref: s.key, cost: key.startsWith(s.key) ? 1.5 : 4, boxOf: v => boxIn(v, s.key) }); used.add(s.key); });
    let depth = 0, last = JSON.stringify(boxIn('base', key));
    for (const p of parents(key)) {
      const b = boxIn('base', p), id = JSON.stringify(b);
      if (!b || used.has(p) || id === last || stuck(p)) continue;
      last = id; list.push({ ref: p, cost: 2.5 + .25 * depth++, boxOf: v => boxIn(v, p) });
    }
    return list;
  };
  /** The biggest block around an element that still fits on the screen. Things in one window are often set off together. */
  const windowOf = key => { let top = key; for (const p of parents(key)) { const b = boxIn('base', p); if (b && b[3] > vh * .95) break; if (b) top = p; } return top; };
  const scenes = [];

  // ---------- tied to the scroll ----------
  const linked = [];
  for (const m of movers) {
    const channels = [];
    for (const c of m.classes.filter(q => q.kind === 'linked')) {
      const ch = { name: c.ch, index: index[c.ch] };
      const per = Object.fromEntries(names.map(v => [v, ramps(steady(level(series(runs[v], m.key, ch, calm[v]), c.snap), c.travel), c.travel, calm[v]?.[m.key] ? .05 : 2, c.snap ? .04 : undefined)])); // a drift is a few pixels long, and many sites round it to half a pixel
      if (!per.base.length) continue;
      channels.push({ c: c.ch, travel: c.travel, per, snap: c.snap });
    }
    if (!channels.length || !boxIn('base', m.key)) continue; // left without a scene, so it is listed as unclassified
    // Channels that move together share one set of rules.
    const anchors = anchorsFor(m.key), family = m.classes.some(c => c.eased) && movers.filter(q => q.parent === m.parent && q.classes.some(c => c.eased)).length > 2 ? anchors.filter(a => a.ref === m.parent) : [], cache = new Map(), out = [], sharp = Object.fromEntries(Object.entries(views).map(([v, q]) => [v, calm[v]?.[m.key] ? { ...q, blur: 0 } : q])); // settled readings are not blurred by the walk
    for (const { c, travel, per, snap } of channels) {
      const list = per.base.map((r, i) => {
        const at = side => ({ y: Object.fromEntries(names.filter(v => per[v].length === per.base.length).map(v => [v, per[v][i][side]])), self: m.key });
        const id = [r.y0, r.y1].map(q => Math.round(q / 15)).join();
        // The words of one headline follow the headline, not each its own place, if that explains them.
        const shared = family.length && !cache.has(id) ? findRampRules([at('y0')], [at('y1')], family, sharp, true) : null, found = cache.get(id) || (shared && Math.max(shared.start.off, shared.end.off) <= Math.max(1.5, .04 * (r.y1 - r.y0)) ? shared : findRampRules([at('y0')], [at('y1')], anchors, sharp));
        cache.set(id, found);
        const others = names.filter(v => v !== 'base' && per[v].length === per.base.length).map(v => ({ v, r: per[v][i] }));
        const unit = unitFor(r, others, views, travel);
        return { from: r.from, to: r.to, unit, ...(unit === 'scroll' ? { span: r.y1 - r.y0 } : {}), keys: r.keys, start: found.start.rule, end: found.end.rule, off: Math.max(found.start.off, found.end.off), checked: found.start.checked };
      });
      out.push({ c, travel, snap, ramps: list });
    }
    linked.push({ key: m.key, name: m.name, parent: m.parent, box: m.box, lag: m.lag || 0, look: m.look, still: stillValues(m, out.map(c => c.c), index), ch: out });
  }
  // The same motion on several elements is one scene.
  const shape = s => JSON.stringify(s.ch.map(c => [c.c, c.ramps.map(r => [Math.round(r.from * 20), Math.round(r.to * 20), r.unit, r.start, r.end])]));
  const loose = s => s.parent + JSON.stringify(s.ch.map(c => [c.c, c.ramps.map(r => [Math.round(r.from * 20), Math.round(r.to * 20), r.unit, { ...r.start, px: 0, at: 0, through: 0 }, { ...r.end, px: 0, at: 0, through: 0 }])]));
  for (const group of groupBy(groupBy(linked, shape).map(g => ({ ...g[0], all: g })), loose)) {
    const items = group.flatMap(g => g.all).sort(inOrder), first = group[0];
    const vary = group.length > 1; // same motion, one after another
    const ch = first.ch.map((c, ci) => ({ c: c.c, travel: c.travel, ...(c.snap ? { snap: c.snap } : {}), ramps: c.ramps.map((r, ri) => ({ ...r, keys: r.keys, ...(vary ? { starts: items.map(q => q.ch[ci].ramps[ri].start), ends: items.map(q => q.ch[ci].ramps[ri].end) } : {}), off: Math.max(...items.map(q => q.ch[ci].ramps[ri].off)) })) }));
    scenes.push({ type: 'scroll', y: Math.min(...ch.flatMap(c => c.ramps.map(r => ruleY(r.start, first.key)))), items: items.map(q => ({ key: q.key, box: q.box })), lag: first.lag, look: first.look, still: first.all[0].still, ch, off: Math.max(...ch.flatMap(c => c.ramps.map(r => r.off))), checked: Math.min(...ch.flatMap(c => c.ramps.map(r => r.checked))) });
  }
  function ruleY(rule, key) {
    const b = boxIn('base', rule.a === 'self' ? key : rule.a);
    return rule.a === 'page' ? (rule.e === 'bottom' ? base.end - rule.px : rule.px ?? rule.at * base.end) : b ? b[1] - vh : 0;
  }

  // ---------- plays over time ----------
  const entries = timedEntries({ view, runs, names, movers, opening, index, coarse });
  for (const d of entries.dropped.filter(q => q.restless)) if (!demos.some(q => d.key === q.key || d.key.startsWith(q.key + '>'))) demos.push({ key: d.key, name: d.name, box: d.box, parts: 1, took: 1, frame: null });
  entries.dropped = entries.dropped.filter(q => !q.restless);
  entries.lost = entries.dropped; const random = []; const stepScenes = findSteps(entries, { boxIn, views, sections, anchorsFor, keys: Object.keys(base.boxes) });
  scenes.push(...stepScenes, ...findReveals(Object.assign(entries.filter(e => !e.used), { lost: entries.dropped, random }), { boxIn, views, anchorsFor: key => anchorsFor(key).filter(a => a.ref === 'self' || key === a.ref || key.startsWith(a.ref + '>') || (stuck(key) && sections.some(s => s.key === a.ref))) /* a bar changes when some section slides under it */, sectionOf, home: key => homeIn(key, demos), windowOf,
    visits: { first: { stops: coarse.stops, view: views.base, like: 'base' }, ...Object.fromEntries(names.map(v => [v, { stops: runs[v].stops, view: views[v] }])) } }));

  // ---------- stays in place ----------
  scenes.push(...findPins({ runs, names, boxIn }));

  // What we cannot stand behind is moved to the review list, with the reason. Nothing is dropped without a word.
  const review = [], reject = (i, reason) => { const s = scenes.splice(i, 1)[0]; review.push({ ...s, reason }); };
  const timed = s => ((s.type === 'reveal' || s.type === 'sequence') && s.trigger !== 'load') || s.type === 'steps', within = (key, d) => key === d.key || key.startsWith(d.key + '>');
  // Something that would need three or more separate triggers is not set off by the scroll either, unless it takes every step back on the way up.
  const stairs = new Set(movers.filter(m => m.classes.some(c => c.stairs)).map(m => m.key));
  const times = new Map(); for (const s of scenes) if (timed(s) && s.type !== 'steps') for (const q of s.each ? [] : s.items) if (!stairs.has(q.key)) times.set(q.key, (times.get(q.key) || 0) + 1);
  for (let i = scenes.length - 1; i >= 0; i--) if (timed(scenes[i]) && scenes[i].type !== 'steps' && scenes[i].items.every(q => (times.get(q.key) || 0) >= 3)) {
    const s = scenes.splice(i, 1)[0]; for (const q of s.items) if (!demos.some(d => within(q.key, d))) demos.push({ key: q.key, name: movers.find(m => m.key === q.key)?.name || 'element', box: q.box, parts: 1, took: 1, frame: null });
  }
  // Inside a strip that the scroll slides sideways, things play when they slide into view from the side. We have no rule for that yet, so we say so.
  const strips = scenes.filter(s => s.type === 'scroll' && s.ch.some(c => c.c === 'tx' && c.ramps.some(r => Math.abs(r.to - r.from) > view.width * .5))).flatMap(s => s.items).filter(i => i.box[2] > view.width * 1.3).map(i => i.key + '>');
  for (let i = scenes.length - 1; i >= 0; i--) if (timed(scenes[i]) && scenes[i].items.every(q => strips.some(k => q.key.startsWith(k)))) reject(i, 'plays inside a strip that slides sideways while scrolling, and WebMold cannot time those yet');

  const order = { bar: 0, pin: 1, scroll: 2, steps: 3, sequence: 4, reveal: 5 };
  scenes.sort((a, b) => order[a.type] - order[b.type] || (a.y ?? 0) - (b.y ?? 0));
  [...scenes, ...review].forEach((s, i) => { s.id = view.prefix + (i + 1); s.section = sectionOf(boxIn('base', s.items[0].key) || s.items[0].box, s.items[0].key); });
  return { scenes, review, random, dropped: entries.dropped };
}

/** A color or clip shape is written as a whole, so its unchanging parts are needed too. */
function stillValues(m, channels, index) {
  const out = {};
  for (const group of [...Object.values(COLOR), ALIAS.clipPath]) {
    if (!channels.some(c => group.includes(c))) continue;
    const seen = m.down.find(q => group === ALIAS.clipPath ? group.some(c => q[1][index[c]]) : q[1][index[group[3]]] > 0) || m.down[0];
    for (const c of group) if (!channels.includes(c)) out[c] = seen[1][index[c]];
  }
  return Object.keys(out).length ? out : undefined;
}

/** Is the distance fixed in pixels, a share of the screen, or as long as the scroll itself (a pin made with transforms)? */
function unitFor(ramp, others, views, travel) {
  const move = ramp.to - ramp.from, tests = [
    ['px', () => move],
    ['screen', v => move / views.base.vh * views[v].vh],
    ['scroll', (v, r) => move / (ramp.y1 - ramp.y0) * (r.y1 - r.y0)],
  ];
  if (!others.length) return 'px';
  const miss = tests.map(([name, want]) => [name, others.reduce((sum, { v, r }) => sum + Math.abs(want(v, r) - (r.to - r.from)), 0) / others.length / travel]);
  if (miss[0][1] <= .04) return 'px';
  return miss.sort((a, b) => a[1] - b[1])[0][0];
}

function groupBy(list, fn) { const m = new Map(); for (const q of list) { const k = fn(q); if (!m.has(k)) m.set(k, []); m.get(k).push(q); } return [...m.values()]; }

// ---------- timed motion ----------
/** Newer sites animate translate, scale and rotate on their own. We write them as one transform, and keep the others free for scroll motion. */
const joined = f => {
  if (f.transform !== undefined || !['translate', 'scale', 'rotate'].some(k => k in f)) return f;
  const { translate, scale, rotate, ...rest } = f, list = v => v.trim().split(/\s+(?![^(]*\))/), out = [];
  if (translate !== undefined && translate !== 'none') out.push(`translate(${list(translate).slice(0, 2).join(', ')})`);
  if (rotate !== undefined && rotate !== 'none') out.push(`rotate(${rotate})`);
  if (scale !== undefined && scale !== 'none') out.push(`scale(${list(scale).slice(0, 2).join(', ')})`);
  return { ...rest, transform: out.join(' ') || 'none' };
};
const cleanFrames = frames => frames.map(joined).map(f => Object.fromEntries(Object.entries(f).filter(([k, v]) => k === 'offset' || k === 'easing' || (FRAME_PROPS.has(k) && !/url\(/.test(v)))));
const propsOf = frames => [...new Set(frames.flatMap(f => Object.keys(f)))].filter(k => k !== 'offset' && k !== 'easing').sort();
const big = (p, a, b) => {
  if (a === undefined || b === undefined || a === b) return false;
  if (p === 'opacity') return Math.abs(a - b) > .05;
  const x = String(a).match(/-?[\d.]+/g)?.map(Number) || [], y = String(b).match(/-?[\d.]+/g)?.map(Number) || [];
  if (p === 'transform') return a === 'none' || b === 'none' ? moved(String(a === 'none' ? b : a)) : x.some((n, i) => Math.abs(n - (y[i] ?? 0)) > (Math.abs(n) < 3 ? .008 : 1)) || x.length !== y.length;
  if (x.length && x.length === y.length) return x.some((n, i) => Math.abs(n - y[i]) >= (/color|fill|stroke|shadow/i.test(p) ? (n <= 1 && y[i] <= 1 ? .05 : 6) : p === 'filter' ? .3 : 1.5)); // too small to see
  return true;
};
/** Frames worth keeping: only properties that really change. */
function realFrames(frames) {
  const clean = cleanFrames(frames), keep = propsOf(clean).filter(p => clean.some(f => big(p, clean[0][p], f[p]) || big(p, f[p], clean[0][p])));
  return keep.length ? clean.map(f => Object.fromEntries(Object.entries(f).filter(([k]) => k === 'offset' || k === 'easing' || keep.includes(k)))) : null;
}

/** The stop during which something was set off, as the middle of the scroll distance covered by that stop. */
function stopAt(run, t) {
  const stops = run.stops; let i = stops.length - 1; while (i > 0 && stops[i][1] > t + 9) i--;
  return Math.round((stops[i][0] + stops[i][2]) / 2);
}

function timedEntries({ view, runs, names, movers, opening, index, coarse }) {
  const table = {}, declared = new Map(), dropped = [];
  const add = (run, dir, key, id, y, data) => { const t = (table[dir] ??= new Map()), k = key + '|' + id; if (!t.has(k)) t.set(k, {}); (t.get(k)[run] ??= []).push({ y, ...data }); };
  // Steps can wait on a timer before they start. During the walk down that wait looks like scroll distance, so the first pass
  // measured it while standing still, where a page hears two frames after the jump what came into view. We take the wait off again to find the moment that set the step off.
  const waits = new Map(); for (const a of coarse.animations) if (a.dir === 'down' && !a.pseudo) { const f = realFrames(a.frames); if (!f) continue; const k = a.key + '|' + propsOf(f).join(); const wait = a.wait > 62 ? a.wait - 33 : 0; waits.set(k, [...(waits.get(k) || []), { wait, t: a.t - wait, delay: Math.max(0, a.delay) + wait }]); }
  // An element added near the top moves every address below it. The same thing at the same place under a new address is not a second scene.
  const eased = new Set(movers.flatMap(m => m.classes.filter(c => c.eased).map(c => m.key + '|' + c.ch))), softened = (key, frames) => propsOf(frames).some(p => (ALIAS[p] || []).some(c => eased.has(key + '|' + c))); // each step of a softened scroll motion is a short transition of its own
  const twin = (a, id) => [...table.load ?? []].some(([k, t]) => !k.startsWith(a.key + '|') && (id === undefined || k.endsWith('|' + id)) && t.base?.some(q => q.name === a.name && String(q.box) === String(a.box)));
  const nth = new Map(), waitOf = (v, k) => { const n = nth.get(v + k) || 0; nth.set(v + k, n + 1); const w = waits.get(k); return { wait: w ? w[Math.min(n, w.length - 1)].wait : 0, first: w?.[n]?.t, firstDelay: w?.[n]?.delay }; };
  for (const v of names) for (const a of runs[v].animations) {
    if (a.endless || a.scrollDriven || a.pseudo || !a.duration || !a.shown || !a.box) continue;
    const frames = realFrames(a.frames); if (!frames || softened(a.key, frames)) continue;
    const id = propsOf(frames).join(), part = { frames, duration: a.duration, delay: Math.max(0, a.delay), easing: a.easing };
    if (v === 'base') { if (!declared.has(a.key)) declared.set(a.key, new Set()); propsOf(frames).forEach(p => (ALIAS[p] || []).forEach(c => declared.get(a.key).add(c))); }
    if (a.dir === 'load' && a.top > view.height) continue; // it is over before anyone can scroll to it
    if (a.dir === 'load') {
      // Some sites redraw while opening and lose an animation. All visits count for motion that plays on opening.
      if (v !== 'base' && twin(a, id)) continue;
      if (v !== 'base' && !table.load?.get(a.key + '|' + id)?.base) add('base', 'load', a.key, id, 0, { key: a.key, name: a.name, box: a.box, top: a.top, t: a.t, visit: v, part });
      add(v, 'load', a.key, id, 0, { key: a.key, name: a.name, box: a.box, top: a.top, t: a.t, visit: v, part }); continue;
    }
    if (a.dir === 'up') { add(v, 'up', a.key, id, a.y, {}); continue; }
    const { wait, first, firstDelay } = waitOf(v, a.key + '|' + id);
    add(v, 'down', a.key, id, stopAt(runs[v], a.t - wait), { key: a.key, name: a.name, box: a.box, top: a.top, t: a.t - wait, first, firstDelay, part: { ...part, delay: part.delay + wait } });
  }
  for (const a of coarse.animations.filter(q => q.dir === 'load')) { // the very first visit is evidence too
    const frames = realFrames(a.frames), id = frames && propsOf(frames).join(); if (!frames || !a.shown || a.top > view.height || a.pseudo || a.scrollDriven || table.load?.get(a.key + '|' + id)?.base || twin(a, id)) continue;
    add('base', 'load', a.key, id, 0, { key: a.key, name: a.name, box: a.box, top: a.top, t: a.t, visit: 'first', part: { frames, duration: a.duration, delay: Math.max(0, a.delay), easing: a.easing } });
  }
  // One visit can miss an animation that another visit caught. Keep every declared timing we saw anywhere.
  const elsewhere = new Map();
  for (const a of [...coarse.animations, ...names.flatMap(v => runs[v].animations)]) {
    if (a.endless || a.scrollDriven || a.pseudo || !a.duration || a.dir === 'load') continue;
    const frames = realFrames(a.frames); if (!frames) continue;
    if (!elsewhere.has(a.key)) elsewhere.set(a.key, []);
    elsewhere.get(a.key).push({ channels: propsOf(frames).flatMap(p => ALIAS[p] || []), part: { frames, duration: a.duration, delay: Math.max(0, a.delay), easing: a.easing } });
  }
  // Motion made by script: nothing is declared, so timing comes from the values we recorded.
  const films = new Map(); // the first pass filmed every move after each jump
  for (const s of coarse.series) if (s.dir === 'down') { const k = coarse.movers[s.i].key; if (!films.has(k)) films.set(k, []); films.get(k).push(Object.assign(s.points, { t: s.t })); }
  for (const m of movers) {
    for (const c of m.classes.filter(q => q.snap && q.kind !== 'linked')) for (const v of names) {
      const at = runs[v].down[m.key] && scriptChange(runs[v].down[m.key], c), box = runs[v].boxes[m.key] || m.box; if (!at) continue;
      add(v, 'down', m.key, 'snap ' + c.ch, Math.round((at.y + at.before) / 2), { key: m.key, name: m.name, box, top: box[1] - at.y, t: at.t, part: { frames: scriptFrames(m, [{ ch: c.ch, from: -c.snap.by, to: 0 }], index), duration: 1, delay: 0, easing: 'linear', measured: true } });
      if (c.kind === 'toggle' && v === 'base') add('base', 'up', m.key, 'snap ' + c.ch, at.y, {});
    }
    const own = m.classes.filter(c => c.kind !== 'linked' && !c.snap && !declared.get(m.key)?.has(c.ch) && !['w', 'h'].includes(c.ch));
    if (!own.length) continue;
    const replay = own.some(c => c.kind === 'toggle'), filmed = filmedParts(m, own, films.get(m.key), index);
    if (filmed) {
      // Trust the film only if our other visits saw the same move.
      const gaps = names.map(v => { const seen = runs[v].down[m.key], at = seen && scriptChange(seen, filmed.lead), i = seen ? seen.channels.indexOf(filmed.lead.ch) : -1; return at ? strays(filmed.lead.curve, filmed.lead.range, seen.rows.map(r => [r[1] - (at.t - filmed.reach), r[2 + i]])) : null; }).filter(g => g !== null).sort((a, b) => a - b);
      if (!gaps.length || gaps[gaps.length >> 1] > .08) continue;
      for (const v of names) {
        const seen = runs[v].down[m.key], at = seen && scriptChange(seen, filmed.lead); if (!at) continue;
        const y = stopAt(runs[v], at.t - filmed.reach - 29);
        for (const p of filmed.parts) add(v, 'down', m.key, propsOf(p.frames).join() + ' filmed', y, { key: m.key, name: m.name, box: runs[v].boxes[m.key] || m.box, t: at.t - filmed.reach, first: filmed.t, part: p });
      }
      if (replay) for (const p of filmed.parts) add('base', 'up', m.key, propsOf(p.frames).join() + ' filmed', 0, {});
      continue;
    }
    for (const v of names) {
      const seen = runs[v].down[m.key]; if (!seen) continue;
      const found = own.map(c => scriptChange(seen, c)).filter(Boolean);
      if (!found.length) continue;
      const lead = found.sort((a, b) => b.share - a.share)[0];
      const frames = scriptFrames(m, found, index), known = elsewhere.get(m.key)?.find(q => found.every(f => q.channels.includes(f.ch)));
      if (!known && !propsOf(frames).length) continue; // nothing we could write down as CSS
      add(v, 'down', m.key, 'script', Math.round((lead.y + lead.before) / 2), { key: m.key, name: m.name, box: runs[v].boxes[m.key] || m.box, top: (runs[v].boxes[m.key] || m.box)[1] - lead.y, t: lead.t, part: known?.part ?? { frames, duration: lead.duration, delay: 0, easing: lead.easing, measured: true, rough: lead.error > .08 } });
      if (replay && v === 'base') add('base', 'up', m.key, 'script', lead.y, {});
    }
  }
  const seenLoad = new Set((table.load ? [...table.load.keys()] : []).map(k => k.split('|')[0]));
  for (let o of opening) {
    if (seenLoad.has(o.key) || twin(o)) continue;
    const pick = Object.entries(index).map(([ch, i]) => ({ ch, i, d: Math.abs(o.points[0][1][i] - o.points[o.points.length - 1][1][i]) })).filter(q => ['op', 'tx', 'ty', 'sx', 'blur'].includes(q.ch) && q.d > { op: .06, tx: 4, ty: 4, sx: .015, blur: .5 }[q.ch]);
    if (!pick.length) continue;
    const lead = pick[0].i, tell = (text, more) => dropped.push({ key: o.key, name: o.name, box: o.box, text, ...more });
    if (o.rest < 900 || swings(o.points, lead) >= 3) { tell('keeps moving by itself from the moment the page opens', { restless: true }); continue; }
    // A part that was already moving when we first read it has an unknown start. Use the visit that caught it best, or say so.
    const films = [o, ...names.map(v => runs[v].opening.find(q => q.key === o.key)).filter(q => q && q.points.length > 2)].map(q => ({ q, missed: placed(q.points, lead) ? 0 : missedStart(q, lead) })), best = films[0].missed <= .1 ? films[0] : films.reduce((a, b) => b.missed < a.missed ? b : a);
    if (best.missed > .1) { tell('was already moving when it could first be read, so its start is unknown'); continue; }
    o = { ...best.q, name: o.name, box: o.box };
    // Scripts first place an element, then move it. The move starts where it is furthest from its final place.
    const film = o.points.slice(placed(o.points, lead)), move = measureMove(film.map(([t, v]) => [t - film[0][0], v]), pick[0].i); if (!move || move.duration < 60) continue;
    const times = {}, again = names.map(v => [v, runs[v].opening.find(q => q.key === o.key)]).filter(q => q[1]).map(([v, q]) => {
      const cut = q.points.map(([t, v]) => [t, v[lead]]).slice(placed(q.points, lead)), first = cut.find(([, v]) => Math.abs(v - cut[0][1]) > .04 * move.range); if (first) times[v] = first[0] - move.reach + move.start; return first ? strays(move.curve, move.range, cut.map(([t, v]) => [t - first[0] + move.reach, v])) : Infinity;
    });
    if (!again.some(g => g <= .06)) { dropped.push({ key: o.key, name: o.name, box: o.box, text: 'plays when the page opens, but not the same way twice', best: Math.min(1, ...again) }); continue; }
    add('base', 'load', o.key, 'script', 0, { key: o.key, name: o.name, box: o.box, top: o.box[1], times, t: times.base ?? film[0][0] + move.start, part: { frames: move.stops.map(([p, v]) => cssFrame(Object.fromEntries(Object.entries(index).map(([ch, i]) => [ch, v[i]])), pick.map(q => q.ch), +p.toFixed(3))), duration: move.duration, delay: 0, easing: move.easing, measured: true } });
  }

  const entries = [];
  for (const dir of ['load', 'down']) for (const [k, per] of table[dir] || []) (per.base || []).forEach((first, i) => {
    const seen = names.filter(v => per[v]?.[i] && per[v].length === per.base.length), y = Object.fromEntries(seen.map(v => [v, per[v][i].y]));
    entries.push({ ...first, dir, id: k, y0: first.y, y: { base: first.y, ...y }, times: first.times ?? Object.fromEntries([...seen.map(v => [v, per[v][i].t]), ...(dir === 'down' && first.first !== undefined ? [['first', first.first]] : [])]), waits: Object.fromEntries([...seen.map(v => [v, per[v][i].part?.delay ?? 0]), ['first', first.firstDelay ?? 0]]), replay: !!table.up?.get(k)?.base });
  });
  // Parts that start together on one element belong together.
  const merged = []; merged.dropped = dropped;
  for (const e of entries) {
    const same = merged.find(q => q.key === e.key && q.dir === e.dir && Math.abs(q.y0 - e.y0) <= 45);
    if (!same) { merged.push({ ...e, parts: [e.part] }); continue; }
    // Each part starts a little after the first one on the same element, even when it was noticed at the same stop.
    const part = e.dir === 'load' && Number.isFinite(e.t - same.t) && e.visit === same.visit && e.t - same.t > 40 ? { ...e.part, delay: e.part.delay + e.t - same.t } : e.part;
    const twin = same.parts.find(p => propsOf(p.frames).join() === propsOf(part.frames).join());
    if (!twin || (part.delay - twin.delay > 60 && JSON.stringify(part.frames) !== JSON.stringify(twin.frames))) { same.parts.push(part); same.replay ||= e.replay; }
  }
  return merged;
}

/** Exact timing for script-made motion, one part per CSS property, taken from the film where most of the change happens. */
function filmedParts(m, own, films, index) {
  if (!films) return null;
  const groups = Object.values({ opacity: ALIAS.opacity, transform: ALIAS.transform, filter: ALIAS.filter, bg: COLOR.bg, ink: COLOR.ink, dash: ALIAS.strokeDashoffset }), parts = []; let lead = null;
  const range = (film, i) => Math.max(...film.map(q => q[1][i])) - Math.min(...film.map(q => q[1][i]));
  for (const group of groups) {
    const mine = own.filter(c => group.includes(c.ch)).sort((a, b) => b.travel - a.travel); if (!mine.length) continue;
    const first = mine[0], i = index[first.ch], film = films.reduce((a, b) => range(b, i) > range(a, i) * 1.05 ? b : a); if (range(film, i) < .6 * first.travel) return null;
    const move = measureMove(film, i); if (!move) return null;
    const names = mine.map(c => c.ch), still = stillValues(m, names, index);
    parts.push({ frames: move.stops.map(([p, v]) => cssFrame({ ...still, ...Object.fromEntries(names.map(n => [n, +v[index[n]].toFixed(3)])) }, names, +p.toFixed(3))), duration: Math.round(move.duration), delay: Math.max(0, Math.round(move.start)), easing: move.easing, measured: true });
    if (!lead || move.reach < lead.reach) lead = { t: film.t, ch: first.ch, travel: first.travel, reach: move.reach, curve: move.curve, range: move.range };
  }
  return parts.length ? { parts: parts.filter(p => propsOf(p.frames).length), lead, t: lead.t, reach: lead.reach } : null;
}
/** Finds one change in a slow-scroll recording: where it starts, where it is done, and how it looks as a timed move. */
export function scriptChange(seen, c) {
  const i = seen.channels.indexOf(c.ch); if (i < 0) return null;
  const rows = seen.rows.map(r => [r[0], r[1], r[2 + i]]), first = rows[0][2];
  const a = rows.findIndex(r => Math.abs(r[2] - first) > .04 * c.travel); if (a < 1) return null;
  const goal = rows.slice(a).reduce((m, r) => Math.abs(r[2] - first) > Math.abs(m - first) ? r[2] : m, rows[a][2]);
  let z = rows.findIndex((r, k) => k >= a && Math.abs(r[2] - goal) < .01 * c.travel); if (z < 0) z = rows.length - 1;
  const part = rows.slice(a - 1, z + 1), t0 = part[0][1];
  const fit = part.length > 2 ? fitTime(part.map(r => [r[1] - t0, r[2]])) : null;
  return { ch: c.ch, y: rows[a][0], before: rows[a - 1][0], end: rows[z][0], t: rows[a][1], from: first, to: goal, share: Math.abs(goal - first) / c.travel, duration: fit?.duration ?? 1, easing: fit?.easing ?? 'linear', error: fit?.error ?? 0 };
}
function scriptFrames(m, found, index) {
  const still = stillValues(m, found.map(f => f.ch), index), val = side => ({ ...still, ...Object.fromEntries(found.map(f => [f.ch, f[side]])) });
  return [cssFrame(val('from'), found.map(f => f.ch), 0), cssFrame(val('to'), found.map(f => f.ch), 1)];
}
const REST = { tx: 0, ty: 0, tz: 0, sx: 1, sy: 1, rz: 0, ry: 0, rx: 0 };
function cssFrame(values, channels, offset) {
  const v = { ...REST, ...values }, f = { offset, easing: 'linear' }, has = list => list.some(c => channels.includes(c));
  if (has(['op'])) f.opacity = String(v.op);
  if (has(Object.keys(REST))) f.transform = `translate3d(${v.tx}px, ${v.ty}px, ${v.tz}px) rotateZ(${v.rz}deg) rotateY(${v.ry}deg) rotateX(${v.rx}deg) scale(${v.sx}, ${v.sy})`;
  if (has(['blur'])) f.filter = `blur(${v.blur}px)`;
  if (has(COLOR.bg)) f.backgroundColor = `rgba(${COLOR.bg.map(c => v[c] ?? 0).join(', ')})`;
  if (has(COLOR.ink)) f.color = `rgba(${COLOR.ink.map(c => v[c] ?? (c === 'inkA' ? 1 : 0)).join(', ')})`;
  if (has(['dash'])) f.strokeDashoffset = `${v.dash}px`;
  return f;
}

const familyName = name => name.replace(/\d+/g, '');
const timing = p => [Math.round(p.duration), String(p.easing).replace(/\s+/g, '')].join();

/** Lists where one item at a time is active, such as numbered steps beside a picture. */
function findSteps(entries, { boxIn, views, sections, anchorsFor, keys }) {
  const out = [], groups = new Map();
  for (const e of entries.filter(q => q.replay && q.dir === 'down')) for (const p of e.parts) for (const prop of propsOf(p.frames)) {
    const a = p.frames[0][prop], b = p.frames[p.frames.length - 1][prop];
    const id = [familyName(e.name), prop, [a, b].sort().join('~'), timing(p)].join('|');
    if (!groups.has(id)) groups.set(id, { prop, part: p, items: new Map() });
    const items = groups.get(id).items;
    if (!items.has(e.key)) items.set(e.key, []);
    items.get(e.key).push({ e, a, b });
  }
  const settled = new Map();
  for (const { prop, part, items } of groups.values()) {
    if (items.size < 2) continue;
    const list = [...items].sort((p, q) => p[1][0].e.box[1] - q[1][0].e.box[1] || p[1][0].e.box[0] - q[1][0].e.box[0]);
    const turns = distinct(list.flatMap(([, h]) => h.map(q => q.e.y0)), 40);
    if (turns.length !== list.length - 1 || !list.slice(1).every(([, h], k) => h.some(q => Math.abs(q.e.y0 - turns[k]) <= 40 && list[k][1].some(o => Math.abs(o.e.y0 - turns[k]) <= 40 && o.a === q.b && o.b === q.a)))) continue; // one goes on as the one before it goes off
    const on = list[1][1].find(q => Math.abs(q.e.y0 - turns[0]) <= 40), events = turns.map((_, k) => {
      const hit = list[k + 1][1].find(q => Math.abs(q.e.y0 - turns[k]) <= 40).e; return { y: hit.y, self: hit.key, k: k + 1 };
    });
    const turnId = turns.map(y => Math.round(y / 40)).join();
    if (!settled.has(turnId)) settled.set(turnId, {
      found: findRule(events, matchingSets(list.length, list.map(q => q[0]), { boxIn, sections, keys }), views, { usePage: false }),
      single: events.map(ev => findRule([ev], anchorsFor(ev.self).filter(q => q.ref !== 'self'), views)),
    });
    const { found, single } = settled.get(turnId), shared = found && found.off <= Math.max(45, ...single.map(s => s.off + 10));
    for (const [, h] of list) for (const q of h) q.e.parts = q.e.parts.filter(p => p !== part && !(propsOf(p.frames).join() === prop && timing(p) === timing(part)));
    out.push({
      type: 'steps', y: turns[0], items: list.map(([key, h]) => ({ key, box: h[0].e.box })), prop, active: on.b, idle: on.a, turns,
      duration: part.duration, delay: part.delay, easing: part.easing,
      rules: shared ? turns.map(() => found.rule) : single.map(s => s.rule), shared: !!shared, off: shared ? found.off : Math.max(...single.map(s => s.off)), checked: shared ? found.checked : Math.min(...single.map(s => s.checked)),
      set: shared ? found.rule.a : null,
    });
  }
  for (const e of entries) if (!e.parts.length) e.used = true;
  return out;
}
const distinct = (list, gap) => [...list].sort((a, b) => a - b).filter((y, i, z) => !i || y - z[i - 1] > gap);

/** Groups of exactly n look-alike elements in the same part of the page, such as three cards beside three steps. */
function matchingSets(n, own, { boxIn, sections, keys }) {
  const home = sections.find(s => own[0].startsWith(s.key + '>')) || { key: '' };
  const groups = new Map();
  for (const key of keys) {
    if (!key.startsWith(home.key) || own.includes(key) || (boxIn('base', key)?.[3] ?? 0) < 60) continue;
    const parts = key.split('>'), from = home.key ? home.key.split('>').length : 0;
    for (let i = from; i < parts.length; i++) {
      const cut = parts[i].lastIndexOf(':'), id = [...parts.slice(0, i), parts[i].slice(0, cut) + ':*', ...parts.slice(i + 1)].join('>');
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(key);
    }
  }
  return [...groups].filter(([, g]) => g.length === n).map(([id, g]) => ({ ref: 'set:' + g.join('|'), cost: 2 + id.split('>').length * .05, boxOf: (v, e) => boxIn(v, g[e.k]) }));
}

/** Do the parts of a group swap places from visit to visit? Parts that the scroll sets off one by one keep their order at any speed. */
function shuffled(group) {
  const visits = ['first', 'base', 'tall', 'long'].filter(v => group.filter(e => e.times[v] !== undefined).length >= 5); if (visits.length < 3) return false;
  const at = (e, v) => e.times[v] + (e.waits?.[v] ?? 0), swapped = (a, b) => { const list = group.filter(e => e.times[a] !== undefined && e.times[b] !== undefined); let n = 0, turned = 0; list.forEach((p, i) => list.slice(i + 1).forEach(q => { const x = at(p, a) - at(q, a), y = at(p, b) - at(q, b); if (Math.abs(x) < 60 || Math.abs(y) < 60) return; n++; if (x * y < 0) turned++; })); return n >= 6 && turned / n >= .2; };
  const pairs = visits.flatMap((a, i) => visits.slice(i + 1).map(b => swapped(a, b))); return pairs.filter(Boolean).length >= pairs.length * .6; // two visits may look alike by luck
}

/** Fades, slides and similar that start once an element reaches some point on the screen. */
const middle = list => list.length ? [...list].sort((a, b) => a - b)[list.length >> 1] : undefined;
function findReveals(entries, { boxIn, views, anchorsFor, sectionOf, home, windowOf, visits }) {
  // Does the rule also hold on the first visit, where the page stood still at every stop?
  const holds = (rule, parts, lead) => {
    const b = rule.a === 'page' ? null : boxIn('base', rule.a === 'self' ? lead : rule.a), y = b || rule.a === 'page' ? positionOf(rule, b, views.base) : null, known = parts.filter(p => p.item.times?.first !== undefined); if (y === null || !known.length) return true;
    const near = [-24, 0, 24].map(d => crossedAt(visits.first.stops, y + d)).filter(t => t !== null); if (!near.length) return true;
    return known.filter(p => near.some(t => Math.abs(p.item.times.first - t) <= 120)).length >= known.length * .6;
  };
  const clusters = [];
  // The words of a headline that fade in one by one, in a new order each time.
  for (const group of groupBy(entries.filter(e => e.dir === 'down'), e => familyName(e.name) + windowOf(e.key))) if (shuffled(group)) { entries.random.push(group.map(e => ({ key: e.key, box: e.box }))); entries = Object.assign(entries.filter(e => !group.includes(e)), { lost: entries.lost, random: entries.random }); }
  for (const e of entries) {
    const first = Math.min(...e.parts.map(p => p.delay));
    const look = JSON.stringify([e.dir, e.replay, e.parts.map(p => [timing(p), Math.round(p.delay - first), p.frames.map(f => Object.entries(f).filter(([k]) => k !== 'offset').map(([k, v]) => k + String(v).replace(/\d+\.\d+/g, n => (+n).toFixed(1))))])]);
    // Measured moves are never identical to the millisecond, so "about the same" is enough for them.
    const rough = e.parts.every(p => p.measured) && { props: e.parts.map(p => propsOf(p.frames).join()).join(';') + e.dir + e.replay + familyName(e.name) + e.key.split('>').length, ends: e.parts.flatMap(p => [p.frames[0], p.frames[p.frames.length - 1]].flatMap(f => String(f.opacity ?? '') + ' ' + (f.transform ?? '') + ' ' + (f.color ?? '') + ' ' + (f.backgroundColor ?? '')).join(' ').match(/-?[\d.]+/g)?.map(Number) || []), times: e.parts.flatMap(p => [p.duration, p.delay - first]) };
    const alike = c => c.rough && rough && c.rough.props === rough.props && c.rough.ends.length === rough.ends.length && c.rough.ends.every((n, i) => Math.abs(n - rough.ends[i]) <= Math.max(.06, .08 * Math.abs(n))) && c.rough.times.every((n, i) => Math.abs(n - rough.times[i]) <= Math.max(60, .12 * n));
    const same = clusters.find(c => (c.look === look || alike(c)) && Math.abs(c.y0 - e.y0) <= (rough ? 70 : 40));
    const item = { key: e.key, name: e.name, box: e.box, y: e.y, y0: e.y0, delay: Math.round(first), t: e.t, times: e.times };
    if (same) same.items.push(item); else clusters.push({ look, rough, dir: e.dir, replay: e.replay, y0: e.y0, items: [item], parts: e.parts.map(p => ({ ...p, delay: p.delay - first })) });
  }
  // The same reveal repeated further down the page is one rule, if that rule explains every copy.
  const out = [], opens = [], loose = [], made = [];
  for (const group of groupBy(clusters, c => c.dir === 'load' ? c.look : c.look + '|' + c.items.length + '|' + familyName(c.items[0].name) + '|' + c.items.map(i => i.delay).join())) {
    if (group[0].dir === 'load') { opens.push(...group); continue; }
    const solo = group.flatMap(c => c.items).map(i => ({ y: i.y, self: i.key })), self = [{ ref: 'self', cost: 0, boxOf: (v, e) => boxIn(v, e.self) }];
    const sameDelay = group.every(c => c.items.every(i => i.delay === c.items[0].delay));
    const every = group.length > 1 && sameDelay && findRule(solo, self, views, { usePage: false, timed: true });
    if (every && every.off <= 45 && group.filter(c => c.items.every(item => holds(every.rule, [{ item }], item.key))).length >= group.length * .6) { out.push(reveal(group, every, true)); continue; }
    loose.push(...group);
  }
  // Everything else that one scroll position sets off is one scene: a shared trigger, and steps with their own waits.
  const late = new Map(); loose.sort((a, b) => a.y0 - b.y0);
  while (loose.length) {
    const first = loose.shift(), mates = [first], close = c => c.replay === first.replay && home(c.items[0].key) === home(first.items[0].key) && Math.abs(c.y0 - first.y0) <= 32 && Object.entries(c.items[0].y).every(([v, y]) => first.items[0].y[v] === undefined || Math.abs(y - first.items[0].y[v]) <= 45);
    for (let i = 0; i < loose.length;) if (close(loose[i])) mates.push(loose.splice(i, 1)[0]); else i++;
    // The best rule may hang on any of the parts. The one that carries it becomes the first item.
    const parts = mates.flatMap(c => c.items.map(item => ({ item, c }))), y = Object.fromEntries(Object.keys(views).map(v => [v, middle(parts.map(p => p.item.y[v]).filter(q => q !== undefined))]).filter(q => q[1] !== undefined));
    let best = null;
    for (const p of [...parts].sort((a, b) => a.item.delay - b.item.delay || b.item.box[2] * b.item.box[3] - a.item.box[2] * a.item.box[3]).slice(0, 8)) { const found = findRule([{ y, self: p.item.key }], anchorsFor(p.item.key), views, { timed: true }); if (found && (!best || found.total + .5 < best.found.total)) best = { found, p }; }
    if (!best) { for (const p of parts) entries.lost.push({ key: p.item.key, name: p.item.name, box: p.item.box, text: `plays once near scroll ${Math.round(p.item.y0)}, but no rule fits` }); continue; }
    const scene = { parts, lead: best.p.item.key, rest: { y: first.y0, trigger: best.found.rule, replay: first.replay, off: best.found.off, checked: best.found.checked } };
    // Never seen from a standstill: it may have started long after it was set off. A wait covers more scroll on a faster walk, a distance does not.
    const timer = parts.every(p => p.item.times?.first === undefined) && findClockRule(parts.map(p => p.item), anchorsFor(scene.lead), visits, scene.lead), waited = timer && timer.good === parts.length && Math.min(...timer.waits) > 250 && timer.fit < best.found.total;
    if (!waited && best.found.off <= 45 && holds(best.found.rule, parts, scene.lead)) { made.push([scene.parts, scene.lead, scene.rest]); continue; }
    const w = windowOf(scene.lead) + first.replay; late.set(w, [...(late.get(w) || []), scene]);
  }
  // No spot on the page explains these, so they wait on a timer. Look for the one moment that set off everything in the same window.
  for (const group of late.values()) {
    let left = group.flatMap(g => g.parts);
    for (let round = 0; round < 4 && left.length; round++) {
      let best = null; const times = left.map(p => p.item), leads = [...new Map([...left].sort((a, b) => a.item.y0 - b.item.y0).map(p => [p.item.key, p])).keys()].slice(0, 6);
      leads.forEach((lead, i) => { const found = findClockRule(times, i ? anchorsFor(lead).filter(a => a.ref === 'self') : anchorsFor(lead), visits, lead); if (found && (!best || found.total < best.found.total)) best = { found, lead }; });
      if (!best) break;
      const mine = left.map((p, i) => [p, best.found.waits[i]]).filter(q => q[1] !== null).map(([p, wait]) => ({ ...p, item: { ...p.item, delay: p.item.delay + (wait > 25 ? wait : 0) } }));
      const done = new Set(left.filter((_, i) => best.found.waits[i] !== null)); left = left.filter(p => !done.has(p));
      made.push([mine, mine.some(p => p.item.key === best.lead) ? best.lead : null, { y: mine[0].item.y0, trigger: best.found.rule.a === 'self' && !mine.some(p => p.item.key === best.lead) ? { ...best.found.rule, a: best.lead } : best.found.rule, replay: group[0].rest.replay, off: 0, checked: 3 }]);
    }
    for (const g of group) { const rest = g.parts.filter(p => left.includes(p)); if (rest.length) made.push([rest, rest.some(p => p.item.key === g.lead) ? g.lead : null, g.rest]); }
  }
  // One threshold is one scene. Two rules that point at the same spot on every version of the page are the same trigger, even if one part waits seconds longer.
  const spots = ([parts, lead, { trigger }]) => Object.entries(views).map(([v, view]) => { const b = trigger.a === 'page' ? null : boxIn(v, trigger.a === 'self' ? lead ?? parts[0].item.key : trigger.a); return b || trigger.a === 'page' ? positionOf(trigger, b, view) : null; });
  for (let i = 0; i < made.length; i++) for (let k = i + 1; k < made.length;) {
    const [a, b] = [made[i], made[k]], x = spots(a), y = spots(b), same = a[2].replay === b[2].replay && home(a[0][0].item.key) === home(b[0][0].item.key) && x.every((q, n) => q !== null && y[n] !== null && Math.abs(q - y[n]) <= 24);
    if (same) { a[0].push(...b[0]); made.splice(k, 1); } else k++;
  }
  out.push(...made.map(m => sequence(...m)));
  // Motion that plays when the page opens: one scene per section, as long as the waits between its parts were the same on two visits.
  const base = opens.flatMap(c => c.items.map(item => ({ item, c }))), t0 = Math.min(...base.map(p => p.item.t));
  const steady = p => Object.entries(p.item.times || {}).filter(([v]) => v !== 'base').some(([v, t]) => { const gaps = base.filter(q => q !== p && q.item.times?.[v] !== undefined).map(q => (t - q.item.times[v]) - (p.item.t - q.item.t)); return gaps.length && Math.abs(middle(gaps)) <= 70; });
  for (const group of groupBy(base.filter(steady), p => sectionOf(p.item.box, p.item.key))) {
    group.forEach(p => { p.item = { ...p.item, delay: p.item.delay + Math.max(0, p.item.t - t0) }; });
    out.push(sequence(group, null, { y: -1, trigger: 'load', replay: false, off: 0, checked: 1 }));
  }
  for (const c of opens) { const items = c.items.filter(i => !base.some(p => p.item.key === i.key && p.c === c && steady(p))); items.sort(inOrder); if (items.length) { const s0 = Math.min(...items.map(i => i.t)); out.push({ type: 'reveal', y: -1, items: slim(items), trigger: 'load', each: false, replay: false, delays: items.map(i => i.delay + (i.t - s0 > 30 ? i.t - s0 : 0)), parts: c.parts, off: 0, checked: 1 }); } }
  return out;
  function slim(items) { return items.map(({ key, box }) => ({ key, box })); }
  /** One trigger, several elements, each with its own waits and moves. */
  function sequence(parts, leader, rest) {
    const items = []; for (const p of parts) if (!items.some(i => i.key === p.item.key)) items.push(p.item);
    items.sort(inOrder); parts = [...parts].sort((a, b) => inOrder(a.item, b.item)); if (leader && items[0].key !== leader) rest.lead = items.findIndex(i => i.key === leader);
    const looks = new Set(parts.map(p => p.c)), steps = parts.map(p => ({ i: items.findIndex(i => i.key === p.item.key), delay: Math.round(p.item.delay), parts: p.c.parts }));
    if (looks.size === 1 && items.length === parts.length) return { type: 'reveal', items: slim(items), each: false, delays: steps.map(q => q.delay), parts: parts[0].c.parts, ...rest };
    return { type: 'sequence', items: slim(items), steps, ...rest };
  }
  function reveal(group, found, each) {
    const items = group.flatMap(c => c.items).sort(inOrder);
    return { type: 'reveal', y: group[0].y0, items: slim(items), trigger: found.rule, each, replay: group[0].replay, delays: items.map(i => i.delay), parts: group[0].parts, off: found.off, checked: found.checked };
  }
}

/** Elements that stay in place while the page scrolls past. */
function findPins({ runs, names, boxIn }) {
  const out = [], done = new Set();
  const longest = (rows, side) => {
    let best = null;
    for (let i = 0; i < rows.length;) {
      let j = i;
      while (j + 1 < rows.length && Math.abs(rows[j + 1][side] - rows[i][side]) <= 2) j++;
      if (j - i >= 2 && (!best || rows[j][0] - rows[i][0] > best.y1 - best.y0)) best = { y0: rows[i][0], y1: rows[j][0], at: rows[i][side] };
      i = Math.max(i + 1, j);
    }
    return best;
  };
  for (const bar of runs.base.bars) {
    if ([...done].some(k => bar.key.startsWith(k + '>'))) continue;
    const shown = bar.rows.filter(r => r[3]); if (!shown.length) continue;
    const h = boxIn('base', bar.key)?.[3] ?? bar.box[3], sides = [];
    // Held from the top or the bottom, by pixels or by a share of the screen: keep what fits every version of the page.
    for (const [edge, col] of [['top', 1], ['bottom', 2]]) {
      const p = longest(bar.rows, col); if (!p || p.y1 - p.y0 < 80 || Math.abs(p.at) > runs.base.vh) continue;
      const seen = names.filter(v => v !== 'base').map(v => { const b = runs[v].bars.find(q => q.key === bar.key), q = b && longest(b.rows, col); return q && { at: q.at, vh: runs[v].vh }; }).filter(Boolean);
      const share = p.at / runs.base.vh, miss = want => seen.reduce((s, o) => s + Math.abs(o.at - want(o)), 0);
      const far = Math.abs(p.at) / runs.base.vh, length = p.y1 - p.y0;
      sides.push({ edge, p, checked: 1 + seen.length, offset: { px: p.at }, cost: miss(() => p.at) + far - length / 30 }, { edge, p, checked: 1 + seen.length, offset: { share: +share.toFixed(3) }, cost: miss(o => share * o.vh) + far + 3 - length / 30 });
    }
    if (!sides.length) continue;
    const { edge, p, offset, checked } = sides.sort((a, b) => a.cost - b.cost)[0];
    done.add(bar.key);
    const whole = p.y1 - p.y0 > .9 * runs.base.end || (bar.rows.every(r => r[4]) && shown.length === bar.rows.length);
    // A bar at the bottom of the screen may really be held from the top, with top: calc(100vh - its height).
    const natural = boxIn('base', bar.key), fromTop = edge === 'bottom' && natural && offset.px !== undefined && Math.abs(natural[1] + h - (p.y1 + runs.base.vh - offset.px)) > 40;
    // Let go before the end of its block? Then the block has padding there, and the copy needs the same gap.
    const type = whole && bar.rows[0][3] ? 'bar' : bar.rows.every(r => r[4]) ? 'bar' : 'pin', block = boxIn('base', bar.parent), next = bar.rows[bar.rows.findLastIndex(r => r[0] === p.y1) + 1], letGo = next && next[0] + next[1] - p.at >= p.y1 - 2 ? Math.min(next[0], next[0] + next[1] - p.at) : p.y1, // it moves with the page again from there, so the next reading tells exactly where
      left = type === 'pin' && edge === 'top' && block ? Math.round(block[1] + block[3] - (letGo + p.at + h)) : 0, gap = left > 24 && left < block[3] * .5 && p.y1 < runs.base.end - 40 ? left : 0;
    out.push({
      type, gap, y: p.y0, items: [{ key: bar.key, box: bar.box }], parent: bar.parent, edge,
      offset, css: fromTop ? `top: calc(100vh - ${h + offset.px}px)${p.y0 <= 5 ? `; bottom: ${offset.px}px` : ''}` : `${edge}: ${offset.share !== undefined ? `${+(offset.share * 100).toFixed(1)}vh` : `${offset.px}px`}${gap ? `; margin-bottom: ${gap}px` : ''}`, y0: p.y0, y1: p.y1, height: h, off: 0, checked,
      fixed: bar.rows.every(r => r[4]), seen: [shown[0][0], shown[shown.length - 1][0]],
    });
  }
  return out;
}
