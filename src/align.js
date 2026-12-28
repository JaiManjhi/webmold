// Lays a recording of your page over a recording of the reference, one scene at a time.
//
// Your page may be longer or shorter. "Starts when section 03 comes into view" is then at another scroll position, and rightly so. Every
// scene's rule says where it belongs on either page, so those two spots are laid on top of each other before the referee compares anything.
import { crossedAt, positionOf } from './rules.js';

/** The name an element of your page has in our recording: a part of a scene, or a block that a rule mentions. */
export const partName = (s, i) => `${s.id}#${i}`;
export const blockName = key => '@' + key;

/** The rules one element follows, as [rule, which part `self` means, which block of a set]. */
function rulesOf(s, i) {
  if (s.type === 'scroll') return s.ch.flatMap(c => c.ramps.flatMap(r => [[r.starts?.[i % r.starts.length] ?? r.start, i, 0], [r.ends?.[i % r.ends.length] ?? r.end, i, 0]]));
  if (s.type === 'steps') return s.rules.map((rule, k) => [rule, Math.min(k + 1, s.items.length - 1), k + 1]);
  return !s.trigger || s.trigger === 'load' ? [] : [[s.trigger, s.each ? i : s.lead || 0, 0]];
}
/** Where a rule points on both pages: [reference, yours]. */
function spot(s, [rule, i, k], live, mine) { // NaN where your page lacks the block
  const set = rule.a.startsWith('set:') ? rule.a.slice(4).split('|') : null, key = set ? set[k] ?? set[0] : rule.a;
  const names = key === 'page' ? [] : key === 'self' ? [s.items[i].key, partName(s, i)] : [key, blockName(key)];
  return [positionOf(rule, live.boxes[names[0]], live), positionOf(rule, mine.boxes[names[1]], mine)];
}
/** Blocks this scene's rules mention that your page does not have. */
export const lostBlocks = (s, mine) => [...new Set(s.items.flatMap((_, i) => rulesOf(s, i)).map(([rule, , k]) => { const set = rule.a.startsWith('set:') ? rule.a.slice(4).split('|') : null; return set ? set[k] ?? set[0] : rule.a; }).filter(key => key !== 'self' && key !== 'page' && !mine.boxes[blockName(key)]))];

/** Turns pairs of spots into a map between the pages. Between two spots it runs straight, outside them a pixel is a pixel. Spots that come in another order on your page are left out, as few as possible. */
export function between(spots) {
  const all = spots.filter(q => q.every(Number.isFinite)).sort((a, b) => a[0] - b[0] || a[1] - b[1]), best = []; let last = -1;
  for (let i = 0; i < all.length; i++) { best[i] = { n: 1, from: -1 }; for (let j = 0; j < i; j++) if (all[i][0] > all[j][0] + 1 && all[i][1] > all[j][1] + 1 && best[j].n + 1 > best[i].n) best[i] = { n: best[j].n + 1, from: j }; if (last < 0 || best[i].n > best[last].n) last = i; }
  const knots = []; for (let i = last; i >= 0; i = best[i].from) knots.unshift(all[i]);
  const map = (from, to) => y => {
    if (!knots.length) return y;
    if (y <= knots[0][from]) return knots[0][to] + y - knots[0][from];
    for (let i = 1; i < knots.length; i++) { const [a, b] = [knots[i - 1], knots[i]]; if (y <= b[from]) return a[to] + (b[to] - a[to]) * (y - a[from]) / (b[from] - a[from]); }
    return knots.at(-1)[to] + y - knots.at(-1)[from];
  };
  return { toMine: map(0, 1), toReference: map(1, 0) };
}
export const layOver = (s, i, live, mine) => between(rulesOf(s, i).map(r => spot(s, r, live, mine)));

/** Every pair of spots that belong together: the top, each place where a rule is met, the bottom. */
export function meeting(scenes, live, mine) {
  const inside = ([a, b]) => a > 0 && b > 0 && a < live.end && b < mine.end;
  return [[0, 0], ...scenes.filter(s => !lostBlocks(s, mine).length).flatMap(s => s.items.flatMap((_, i) => rulesOf(s, i).map(r => spot(s, r, live, mine)))).filter(inside), [live.end, mine.end]];
}

/**
 * The steps the reference was walked in, for your page: the same number, the same pauses, and every rule met at the same step. Only then does "a
 * tenth of a second later" mean the same on both.
 */
export function sameWalk(script, scenes, live, mine) {
  const { toMine } = between(meeting(scenes, live, mine)), at = y => y === null ? null : Math.round(Math.max(0, Math.min(mine.end, toMine(y)))), steps = list => list.map(([y, pause, every, half]) => [at(y), pause, every, at(half)]);
  return { down: steps(script.down), up: steps(script.up) };
}

/** For motion tied to the scroll: your page's value at every place where the reference was read. */
export function atSamePlaces(s, i, live, mine, channels) {
  const name = partName(s, i), key = s.items[i].key, calm = mine.calm?.[name]; if (calm) return calm; // read at the matching places already
  const seen = mine.down[name], at = channels.map(c => seen?.channels.indexOf(c) ?? -1); if (!seen || s.ch.some(c => at[channels.indexOf(c.c)] < 0)) return null;
  const rows = [...new Map([...seen.rows, ...(seen.early ?? [])].sort((a, b) => a[1] - b[1]).map(r => [r[0], r]))].map(q => q[1]).sort((a, b) => a[0] - b[0]);
  const value = (y, n) => { if (n < 0) return 0; const j = rows.findIndex(r => r[0] >= y); if (j <= 0) return (j ? rows.at(-1) : rows[0])[2 + n]; const [a, b] = [rows[j - 1], rows[j]]; return a[2 + n] + (b[2 + n] - a[2 + n]) * (y - a[0]) / (b[0] - a[0]); };
  const { toMine } = layOver(s, i, live, mine), theirs = live.down[key], places = theirs ? [...new Set([...theirs.rows, ...(theirs.early ?? [])].map(r => r[0]))] : [];
  return places.map(y => [y, at.map(n => value(toMine(y), n))]);
}

/**
 * For motion that plays over time: your recording on the reference's clock, counted from the moment its rule was met. Both pages were walked in the same
 * steps, so a moment also says how far the reference had scrolled by then. `i` is the part whose rule sets it off.
 */
export function onReference(s, i, live, mine) {
  const { toReference } = layOver(s, i, live, mine), rule = s.type === 'steps' ? null : rulesOf(s, i)[0], spots = rule && spot(s, rule, live, mine);
  const moment = (run, y) => (crossedAt(run.stops, Math.min(y, run.stops.at(-1)[0])) ?? run.stops[0][1]) - run.stops[0][1];
  const begin = spots ? live.stops[0][1] : 0, later = (spots ? moment(live, spots[0]) - moment(mine, spots[1]) + begin : 0) - mine.stops[0][1];
  const row = ([y, t, ...rest]) => [Math.round(toReference(y)), t + later, ...rest], rows = seen => seen && { channels: seen.channels, rows: seen.rows.map(row), ...(seen.early ? { early: seen.early.map(row) } : {}) };
  const pick = (from, to = q => q) => Object.fromEntries(s.items.map((item, k) => [item.key, to(from?.[partName(s, k)])]).filter(q => q[1]));
  return { stops: spots ? live.stops : [[0, 0, 0], ...mine.stops.map(row)], down: pick(mine.down, rows), up: pick(mine.up, rows), replay: pick(mine.replay), opening: s.items.flatMap((item, k) => { const film = mine.opening.find(o => o.key === mine.keys[partName(s, k)]); return film ? [{ ...film, key: item.key }] : []; }) };
}

// ---------- colors ----------
const PAINT = [['bgR', 'bgG', 'bgB', 'bgA'], ['inkR', 'inkG', 'inkB', 'inkA']], FULL = 255;
/** Colors are yours to choose. What has to match is how far a color has changed, and when. This turns every color into that: 0 is the first one seen, 255 the one furthest from it. */
function share(list, at) {
  const points = list.map(v => { const a = at[3] < 0 ? 1 : v[at[3]]; return [...at.slice(0, 3).map(n => n < 0 ? 0 : v[n] * a), a * FULL]; }), gap = p => p.reduce((sum, v, k) => sum + (v - points[0][k]) ** 2, 0);
  const far = points.reduce((best, p) => gap(p) > gap(best) ? p : best, points[0]), size = gap(far);
  return points.map(p => size < 64 ? 0 : p.reduce((sum, v, k) => sum + (v - points[0][k]) * (far[k] - points[0][k]), 0) / size * FULL);
}
export function withoutColors(run, channels) {
  for (const names of PAINT) {
    for (const seen of [...Object.values(run.down), ...Object.values(run.up)]) {
      const at = names.map(c => seen.channels.indexOf(c)); if (at.every(n => n < 0)) continue;
      const all = [...seen.rows, ...(seen.early ?? [])].sort((a, b) => a[1] - b[1]), values = share(all.map(r => r.slice(2)), at);
      all.forEach((r, n) => { r.push(values[n]); for (const k of at.filter(k => k >= 0).sort((a, b) => b - a)) r.splice(2 + k, 1); });
      seen.channels = [...seen.channels.filter(c => !names.includes(c)), names[0]];
    }
    const at = names.map(c => channels.indexOf(c)), flat = list => { const values = share(list, at); list.forEach((v, n) => { at.forEach(k => { v[k] = 0; }); v[at[0]] = values[n]; }); };
    for (const list of Object.values(run.calm ?? {})) flat(list.map(q => q[1]));
    for (const film of run.opening) flat(film.points.map(q => q[1]));
    for (const list of Object.values(run.replay)) list.forEach(a => flat(a.values));
  }
  return run;
}
/** The same for a scene that ties a color to the scroll. */
export function plainScene(s) {
  if (s.type !== 'scroll') return s; const ch = [];
  for (const c of s.ch) { const names = PAINT.find(q => q.includes(c.c)), had = names && ch.find(q => q.c === names[0]); if (!names) ch.push(c); else if (had) had.ramps.push(...c.ramps); else ch.push({ c: names[0], travel: FULL, ramps: [...c.ramps] }); }
  return { ...s, ch };
}
