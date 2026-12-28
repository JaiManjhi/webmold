// Turns "it happened at scroll 1340" into a rule that survives different words, photos and screen sizes.
//
// We watch the same event on three versions of the page: as it is, on a taller screen, and with taller sections.
// A rule is a guess such as "when the card's top is 41% down the screen". The guess that explains all three wins.

import '../player/player.js';

const EDGES = [['top', 0, 0], ['bottom', 1, .5], ['middle', .5, 2.5]]; // name, share of the height, how much we would rather not use it
const NEAR = [-.6, 1.6]; // an anchor must be on or near the screen when it acts, in screen heights. Anything further is a coincidence.
const median = list => [...list].sort((a, b) => a - b)[list.length >> 1];

/** Where on the page an edge of an element sits. */
const edgeAt = (box, share) => box[1] + box[3] * share;

/** The scroll position a rule points to on a given version of the page. `box` is the anchor's box. The player's own math. */
export const positionOf = (rule, box, view) => globalThis.WebMold.math.positionOf(rule, box?.[1], box?.[3], view);

const roundShare = f => [Math.round(f * 20) / 20, Math.round(f * 100) / 100, +f.toFixed(3)];

/** Every guess for one anchor. `events` are [{ y: { view: scroll }, self }], `boxOf(view, event)` gives the anchor's box. */
function guesses(ref, boxOf, events, views) {
  const out = [], base = 'base';
  const each = fn => median(events.filter(e => e.y[base] !== undefined && boxOf(base, e)).map(fn));
  const known = events.some(e => e.y[base] !== undefined && boxOf(base, e));
  if (!known) return out;
  const vh = views[base].vh;
  for (const [e, share, dislike] of EDGES) {
    const down = each(q => edgeAt(boxOf(base, q), share) - q.y[base]); // how far down the screen the edge is
    for (const [at, cost] of [[0, 2], [1, 2], [.5, 3]]) {
      const px = down - at * vh;
      if (down < NEAR[0] * vh || down > NEAR[1] * vh) continue;
      if (Math.abs(px) <= 14) out.push([{ a: ref, e, at, px: 0 }, dislike]);
      out.push([{ a: ref, e, at, px: Math.round(px) }, cost + dislike]);
    }
    roundShare(down / vh).forEach((at, i) => { if (at >= NEAR[0] && at <= NEAR[1]) out.push([{ a: ref, e, at, px: 0 }, 1 + i + dislike]); });
  }
  if (each(q => boxOf(base, q)[3]) > vh * 1.15) {
    const p = each(q => (q.y[base] - boxOf(base, q)[1]) / (boxOf(base, q)[3] - vh));
    if (p > -.6 && p < 1.6) roundShare(p).forEach((through, i) => out.push([{ a: ref, through }, i + (Math.abs(p - Math.round(p)) < .02 ? 0 : 1.5)]));
    const part = each(q => (q.y[base] - boxOf(base, q)[1]) / boxOf(base, q)[3]); // how much of the block has gone past
    if (part > -.3 && part < 1) roundShare(part).forEach((progress, i) => out.push([{ a: ref, progress }, i + 1.8]));
  }
  return out;
}

function pageGuesses(events, views) {
  const y = median(events.map(e => e.y.base)), end = views.base.end;
  const screens = roundShare(y / views.base.vh).filter(s => s > 0 && s <= 4).map((s, i) => [{ a: 'page', screens: s }, (Math.abs(s - Math.round(s)) < .001 ? -2 : 1.5) + i]);
  const vh = views.base.vh, out = [[{ a: 'page', at: +(y / end).toFixed(3) }, 4]];
  if (y <= vh * 1.25) out.push(...screens, [{ a: 'page', e: 'top', px: Math.round(y) }, y < vh / 2 ? -3 : 2]);
  if (end - y <= vh) out.push([{ a: 'page', e: 'bottom', px: Math.round(end - y) }, 3]);
  return out;
}

/**
 * Finds the best rule for a set of events that share one cause.
 * Timed motion is set off when an edge reaches a line on the screen, so `timed` allows only a small extra distance. With more freedom almost any noise fits.
 * anchors: [{ ref, cost, boxOf(view, event) }]. Returns { rule, off, checked } where off is the worst miss in pixels.
 */
export function findRule(events, anchors, views, { usePage = true, timed = false, weight = 1 } = {}) {
  events = events.filter(e => e.y.base !== undefined);
  if (!events.length) return null;
  const score = (rule, boxOf) => {
    let sum = 0, worst = 0, n = 0; const seen = new Set();
    for (const e of events) for (const v of Object.keys(e.y)) {
      const box = rule.a === 'page' ? null : boxOf(v, e);
      if (e.y[v] === undefined || (!box && rule.a !== 'page')) continue;
      // A visit walked in bigger steps cannot be read more finely than its blur.
      const miss = Math.abs(positionOf(rule, box, views[v]) - e.y[v]);
      sum += Math.max(0, miss - (views[v].blur || 0)); worst = Math.max(worst, miss); n++; seen.add(v);
    }
    return n ? { mean: sum / n, worst, checked: seen.size } : null;
  };
  const all = [];
  for (const { ref, cost, boxOf } of anchors) for (const [rule, extra] of guesses(ref, boxOf, events, views)) {
    if (timed && Math.abs(rule.px ?? 0) > views.base.vh * .35) continue;
    const s = score(rule, boxOf); if (s) all.push({ rule, off: Math.round(s.worst), checked: s.checked, total: s.mean * weight + cost + extra });
  }
  if (usePage) for (const [rule, extra] of pageGuesses(events, views)) {
    const s = score(rule); if (s) all.push({ rule, off: Math.round(s.worst), checked: s.checked, total: s.mean * weight + 2 + extra });
  }
  all.sort((a, b) => a.total - b.total);
  return all[0] || null;
}

/** When a visit first passed scroll position y. Stops are [scroll, time, scroll before]. Null when it was already past from the start. */
export function crossedAt(stops, y) { if (!stops?.length || y <= stops[0][0]) return null; let lo = 0, hi = stops.length - 1; if (y > stops[hi][0]) return null; while (lo < hi) { const mid = (lo + hi) >> 1; if (stops[mid][0] >= y) hi = mid; else lo = mid + 1; } return stops[lo][1]; }

const LINES = [...[1, .9, .8, .75, .85, .95, .7, .6, .65, .5, .55, .4, .45, .3, .35, .25, .2, .1, 0].map((at, i) => ['top', at, 0, i * .12]), ...[1, .75, .5].map((at, i) => ['middle', at, 0, 1 + i * .3]), ...[1, .75, .5].map((at, i) => ['bottom', at, 0, 1.2 + i * .3]), ...[-50, -100, -150, -200].map((px, i) => ['top', 1, px, 1 + i * .1])];
/**
 * For motion that waits on a timer: which spot, once passed, explains every start as "that moment plus a fixed wait"?
 * The first visit can tell a wait from a distance, because it stood still at every stop. A part it never saw needs all three walks, which go at different speeds.
 * parts: [{ times: { first, base, tall, long } }], visits: { name: { stops, view } }. Returns { rule, waits, good, total } or null, where total without the bonus for good parts can be held against findRule's.
 */
export function findClockRule(parts, anchors, visits, self) {
  let best = null;
  for (const { ref, cost, boxOf } of anchors) for (const [e, at, px, dislike] of LINES) {
    const rule = { a: ref, e, at, px }, passed = {};
    for (const [v, q] of Object.entries(visits)) { const b = boxOf(q.like ?? v, { self }); if (b) { const t = crossedAt(q.stops, positionOf(rule, b, q.view)); if (t !== null) passed[v] = t; } }
    if (passed.base === undefined || (passed.first === undefined && parts.some(p => p.times.first !== undefined))) continue;
    const waits = parts.map(p => { const d = Object.keys(passed).filter(v => p.times[v] !== undefined).map(v => p.times[v] - passed[v]); return d.length >= 3 && Math.min(...d) > -35 && Math.max(...d) - Math.min(...d) <= 90 ? { wait: Math.max(0, median(d)), spread: Math.max(...d) - Math.min(...d) } : null; });
    const good = waits.filter(Boolean); if (!good.length) continue;
    const total = -20 * good.length + cost + dislike + good.reduce((a, w) => a + w.spread, 0) / good.length / 8 + Math.min(...good.map(w => w.wait)) / 150;
    if (!best || total < best.total) best = { rule, waits: waits.map(w => w && w.wait), good: good.length, total, fit: total + 20 * good.length };
  }
  return best;
}

/**
 * Same, for a ramp: its start and end should hang on the same anchor when that explains them about as well.
 * A miss of 15 pixels is nothing on a long ramp and a fifth of one that is over in 75, so short ramps count their misses for more.
 */
export function findRampRules(starts, ends, anchors, views, alone = false) {
  const weight = Math.max(1, Math.min(4, 200 / Math.max(1, Math.abs(ends[0].y.base - starts[0].y.base))));
  let best = null;
  const tryWith = (list, usePage, cost) => {
    const start = findRule(starts, list, views, { usePage, weight }), end = findRule(ends, list, views, { usePage, weight });
    if (start && end && (!best || start.total + end.total + cost < best.total)) best = { start, end, total: start.total + end.total + cost };
  };
  for (const anchor of anchors) tryWith([anchor], false, 0);
  if (alone) return best; // only these anchors, not the page
  tryWith([], true, 0);
  tryWith(anchors, true, 8);
  return best;
}

const pct = f => `${Math.round(f * 100)}%`;
const edgeWords = { top: 'top', bottom: 'bottom', middle: 'middle' };

/** The rule in words, for the agent. `names` maps anchor ids to words such as "section 02". */
export function sayRule(rule, names = {}) {
  if (rule === 'load') return 'when the page opens';
  if (rule.a === 'page') {
    if (rule.screens !== undefined) return `scroll ${pct(rule.screens)} of the screen height`;
    if (rule.at !== undefined) return `${pct(rule.at)} of the way down the page`;
    return rule.e === 'bottom' ? `${rule.px}px before the end of the page` : `scroll ${rule.px}px`;
  }
  const who = rule.a === 'self' ? 'its' : `${names[rule.a] || rule.a}'s`;
  if (rule.progress !== undefined) return `${pct(rule.progress)} of ${rule.a === 'self' ? 'itself' : names[rule.a] || rule.a} has scrolled past`;
  if (rule.through !== undefined) return `${pct(rule.through)} through ${rule.a === 'self' ? 'itself' : names[rule.a] || rule.a}`;
  const where = rule.px === 0
    ? (rule.at === 0 ? 'at the top of the screen' : rule.at === 1 ? 'at the bottom of the screen' : rule.at > 1 ? `${pct(rule.at - 1)} below the screen` : rule.at < 0 ? `${pct(-rule.at)} above the screen` : `${pct(rule.at)} down the screen`)
    : rule.at === 0 ? `${rule.px}px from the top of the screen` : rule.at === 1 ? `${Math.abs(rule.px)}px ${rule.px > 0 ? 'below' : 'above'} the bottom of the screen` : `${Math.abs(rule.px)}px ${rule.px > 0 ? 'below' : 'above'} the middle of the screen`;
  return `${who} ${edgeWords[rule.e]} is ${where}`;
}
