// Plain maths on measured values: easing curves, straight-line fitting, and splitting a scroll curve into ramps.

const bezier = (x1, y1, x2, y2) => x => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) {
    t = (lo + hi) / 2;
    const at = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3;
    if (at < x) lo = t; else hi = t;
  }
  return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
};

// Easings we try when a site animates with script and declares nothing. Written as CSS so the player can use them as they are.
export const EASINGS = {
  'linear': x => x,
  'ease': bezier(.25, .1, .25, 1),
  'ease-out': bezier(0, 0, .58, 1),
  'ease-in-out': bezier(.42, 0, .58, 1),
  'cubic-bezier(0.33,1,0.68,1)': bezier(.33, 1, .68, 1),
  'cubic-bezier(0.25,1,0.5,1)': bezier(.25, 1, .5, 1),
  'cubic-bezier(0.22,1,0.36,1)': bezier(.22, 1, .36, 1),
  'cubic-bezier(0.16,1,0.3,1)': bezier(.16, 1, .3, 1),
  'cubic-bezier(0.32,0,0.67,0)': bezier(.32, 0, .67, 0),
  'cubic-bezier(0.65,0,0.35,1)': bezier(.65, 0, .35, 1),
  'cubic-bezier(0.76,0,0.24,1)': bezier(.76, 0, .24, 1),
  'cubic-bezier(0.87,0,0.13,1)': bezier(.87, 0, .13, 1),
};
const TABLE = Object.entries(EASINGS).map(([name, fn]) => [name, Float64Array.from({ length: 1001 }, (_, i) => fn(i / 1000))]);

/** A CSS easing as a function, or null when it is not one we can work out. */
export function parseEasing(css) {
  const text = String(css || 'linear').trim();
  if (EASINGS[text]) return EASINGS[text];
  if (text === 'ease-in') return bezier(.42, 0, 1, 1);
  let m = /^cubic-bezier\(([^)]+)\)$/.exec(text);
  if (m) return bezier(...m[1].split(',').map(Number));
  m = /^steps\((\d+)/.exec(text);
  if (m) return x => Math.min(1, Math.floor(x * m[1]) / m[1]);
  m = /^linear\((.+)\)$/.exec(text);
  if (!m) return null;
  const points = m[1].split(',').map(q => q.trim().split(/\s+/)).map(([v, at]) => [at ? parseFloat(at) / 100 : null, +v]);
  points[0][0] ??= 0; points[points.length - 1][0] ??= 1;
  for (let i = 1; i < points.length; i++) {
    if (points[i][0] !== null) continue;
    let j = i; while (points[j][0] === null) j++;
    const from = points[i - 1][0], to = points[j][0];
    for (let k = i; k < j; k++) points[k][0] = from + (to - from) * (k - i + 1) / (j - i + 1);
  }
  return x => along(points, x);
}

/** Reads a value off a line made of [x, value] points. */
export function along(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (x <= b[0]) return b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  }
  return points[points.length - 1][1];
}

/** Keeps only the points needed to stay within `slack` of the original line. */
export function simplify(points, slack) {
  if (points.length < 3) return points;
  const ends = [points[0], points[points.length - 1]];
  let worst = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const gap = Math.abs(points[i][1] - along(ends, points[i][0]));
    if (gap > worst) { worst = gap; at = i; }
  }
  return worst > slack ? [...simplify(points.slice(0, at + 1), slack).slice(0, -1), ...simplify(points.slice(at), slack)] : ends;
}

/** Leaves out a single reading that jumps away while the readings on both sides agree: the page was caught drawing something anew. */
export const steady = (points, travel) => points.filter((p, i) => { const [a, b] = [points[i - 1], points[i + 1]]; return !a || !b || Math.abs(a[1] - b[1]) > .05 * travel || Math.min(Math.abs(p[1] - a[1]), Math.abs(p[1] - b[1])) < .3 * travel; });

/** The same readings without a snap in them, so only what the scroll does is left. Before the snap the part counts as resting where it was put. */
export function level(points, snap) {
  if (!snap) return points; const before = p => Math.abs(p[1] - snap.from) < .5 * Math.abs(snap.by), rest = points.find(p => !before(p)); return rest ? points.map(p => before(p) ? [p[0], rest[1]] : p) : points;
}

/** The other half: only the snap, and nothing of what the scroll does afterwards. Rows end with their value. */
export function snapOnly(rows, snap) {
  if (!snap) return rows; const before = r => Math.abs(r.at(-1) - snap.from) < .5 * Math.abs(snap.by), rest = rows.find(r => !before(r)); return rest ? rows.map(r => before(r) ? r : [...r.slice(0, -1), rest.at(-1)]) : rows;
}

/** Sorts by position and averages repeated readings. */
export function tidy(points, apart = 2) {
  const out = [];
  for (const p of [...points].sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[0] - p[0]) < apart) last[1] = (last[1] + p[1]) / 2; else out.push([...p]);
  }
  return out;
}

/**
 * Splits a scroll curve into ramps: stretches where the value changes, separated by stretches where it holds.
 * Each ramp is { y0, y1, from, to, keys } where keys are [progress, share of the change] between its ends.
 */
export function ramps(points, travel, apart, slack = .015) {
  const line = simplify(tidy(points, apart), slack * travel), out = [];
  let open = null;
  const close = () => { if (open) out.push(open); open = null; };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], change = b[1] - a[1], direction = Math.sign(change);
    const holds = Math.abs(change) < .02 * travel || (Math.abs(change) < .04 * travel && b[0] - a[0] > 300);
    if (holds) { close(); continue; }
    if (open && open.direction !== direction) close();
    if (!open) open = { direction, line: [a] };
    open.line.push(b);
  }
  close();
  return out.filter(r => Math.abs(r.line[r.line.length - 1][1] - r.line[0][1]) >= .06 * travel).map(({ line: l }) => {
    const [y0, from] = l[0], [y1, to] = l[l.length - 1];
    return { y0, y1, from, to, keys: l.map(([y, v]) => [+((y - y0) / (y1 - y0)).toFixed(3), +((v - from) / (to - from)).toFixed(3)]) };
  });
}

/**
 * Settled readings are a few pixels apart, so the exact place where a move sets out or arrives lies between two of them.
 * We follow the slope of the move back to the resting value and add that point.
 */
export function corners(points) {
  const out = [], range = Math.max(...points.map(p => p[1])) - Math.min(...points.map(p => p[1])), rests = (a, b) => Math.abs(a[1] - b[1]) < .01 * range;
  const reach = (rest, a, b) => a[1] === b[1] ? null : a[0] + (rest[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]); // where the line through a and b meets the rest
  points.forEach((p, i) => {
    out.push(p); const [before, next, after, last] = [points[i - 1], points[i + 1], points[i + 2], points[i - 2]]; if (!next) return;
    let y = null;
    if (before && after && rests(before, p) && !rests(p, next) && !rests(next, after)) y = reach(p, next, after); // it sets out
    else if (after && last && rests(next, after) && !rests(p, next) && !rests(before, p)) y = reach(next, before, p); // it arrives
    if (y !== null && y > p[0] + .05 && y < next[0] - .05) out.push([Math.round(y * 10) / 10, before && rests(before, p) ? p[1] : next[1]]);
  });
  return out;
}

/** Works out duration, delay and easing from values recorded over time. Points are [[ms, value]]. */
export function fitTime(points) {
  const from = points[0][1], to = points[points.length - 1][1];
  if (Math.abs(to - from) < 1e-6) return null;
  const p = points.map(([t, v]) => [t, (v - from) / (to - from)]).slice(1), first = p[0][0];
  let best = { error: Infinity };
  for (const [easing, table] of TABLE) for (let duration = 100; duration <= 2400; duration += 25) for (const lead of [0, 7, 14, 24, 34]) {
    let sum = 0;
    for (const [t, v] of p) { const gap = table[Math.round(Math.max(0, Math.min(1, (t - first + lead) / duration)) * 1000)] - v; sum += gap * gap; }
    const error = Math.sqrt(sum / p.length);
    if (error < best.error) best = { error, easing, duration, delay: Math.max(0, Math.round(first - lead)) };
  }
  return best;
}

/**
 * Measures a script-made move from a frame-by-frame film. Points are [[ms, values]], ms counted from the jump that set it off.
 * Returns { start, reach, duration, easing, stops } or null. `reach` is when 4% of the way is done.
 * `stops` are [progress, values] to copy when no standard easing describes the move.
 */
export function measureMove(points, lead) {
  const line = points.map(([t, v]) => [t, v[lead]]), end = line[line.length - 1][1], range = Math.max(...line.map(q => q[1])) - Math.min(...line.map(q => q[1]));
  if (points.length < 3 || range < 1e-6) return null;
  const from = line[0][1]; let a = 0, z = line.length - 1;
  while (a < z && Math.abs(line[a + 1][1] - from) <= .015 * range) a++;
  while (z > a + 1 && Math.abs(line[z - 1][1] - end) <= .01 * range) z--;
  const start = line[a][0], duration = Math.max(1, line[z][0] - start), reach = (line.find(q => Math.abs(q[1] - from) > .04 * range) || line[z])[0], move = points.slice(a, z + 1);
  const settles = Math.abs(end - from) > .9 * range, fit = settles && move.length > 4 ? fitTime(move.map(([t, v]) => [t - start, v[lead]])) : null;
  if (fit && fit.error <= .025) {
    const ease = parseEasing(fit.easing), begin = start + fit.delay;
    return { start: begin, reach, duration: fit.duration, easing: fit.easing, stops: [[0, points[a][1]], [1, points[points.length - 1][1]]], range, curve: Array.from({ length: 21 }, (_, k) => [begin + fit.duration * k / 20, from + (end - from) * ease(k / 20)]) };
  }
  // No standard curve fits, for example a spring: keep the shape itself.
  const times = new Set([0, 1]);
  points[0][1].forEach((_, c) => { const l = move.map(([t, v]) => [(t - start) / duration, v[c]]), r = Math.max(...l.map(q => q[1])) - Math.min(...l.map(q => q[1])); if (r > 1e-3) simplify(l, .02 * r).forEach(q => times.add(q[0])); });
  const all = [...times].sort((p, q) => p - q), keep = all.length > 24 ? all.filter((_, i) => i % Math.ceil(all.length / 24) === 0 || i === all.length - 1) : all;
  return { start, reach, duration, easing: 'linear', range, curve: move.map(([t, v]) => [t, v[lead]]), stops: keep.map(p => [p, points[0][1].map((_, c) => along(move.map(([t, v]) => [(t - start) / duration, v[c]]), p))]) };
}

/** How far another recording of the same move strays from our copy, as a share of the move. Rows are [ms, value]. */
export function strays(curve, range, rows) {
  const from = curve[0][0], to = curve[curve.length - 1][0]; let best = Infinity;
  for (let shift = -40; shift <= 40; shift += 8) {
    const part = rows.filter(([t]) => t + shift >= from - 40 && t + shift <= to + 40); if (part.length < 3) continue;
    best = Math.min(best, part.reduce((s, [t, v]) => s + Math.abs(v - along(curve, t + shift)), 0) / part.length / range);
  }
  return best;
}

/** How much of a move may have happened before our first reading, as a share of the move. 0 when it was still at rest then. */
export function missedStart({ points, unseen = 0 }, lead) {
  const line = points.map(p => p[1][lead]), range = Math.max(...line) - Math.min(...line);
  return range ? Math.abs(line[1] - line[0]) / Math.max(1, points[1][0] - points[0][0]) * unseen / range : 0;
}
/** Swings back and forth over a good part of its range. A spring overshoots once or twice by a little; a loop keeps coming back. */
export function swings(points, lead) {
  const line = points.map(p => p[1][lead]), range = Math.max(...line) - Math.min(...line); let n = 0, peak = line[0], way = 0;
  for (const v of line) {
    if (way && Math.sign(v - peak) === way) { peak = v; continue; }
    if (Math.abs(v - peak) > .3 * range) { if (way) n++; way = Math.sign(v - peak); peak = v; }
  }
  return n;
}
/** Scripts often show an element at its final place first, put it somewhere else, then move it back. Returns the reading where that move starts, or 0. */
export function placed(points, lead) {
  const line = points.map(p => p[1][lead]), end = line[line.length - 1]; let far = 0;
  line.forEach((v, k) => { if (Math.abs(v - end) >= Math.abs(line[far] - end) * .999) far = k; });
  return Math.abs(line[0] - end) <= .05 * Math.abs(line[far] - end) ? far : 0; // it began somewhere else, so the far point is only a spring swinging past
}
