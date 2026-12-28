// Turns one scene into a small drawing and a few plain words. In every drawing the line goes where the thing goes.
import { positionOf, sayRule } from '../rules.js';

const W = 320, H = 104, PAD = 10, SAMPLES = 40;
const tidy = n => +(+n).toFixed(Math.abs(n) < 3 ? 2 : 0), number = n => Math.round(n).toLocaleString('en-US'), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;

const CHANNEL = { tx: ['Sideways', 'move', 'px'], ty: ['Position', 'move', 'px'], tz: ['Depth', 'move', 'px'], sx: ['Width', 'stretch'], sy: ['Height', 'stretch'], rz: ['Rotation', 'turn', '°'], ry: ['Turn', 'turn', '°'], rx: ['Tilt', 'tilt', '°'], op: ['Opacity', 'fade'], blur: ['Blur', 'blur', 'px'], dash: ['Line', 'draw a line', 'px'], bgX: ['Background', 'slide the background', 'px'], bgY: ['Background', 'slide the background', 'px'], w: ['Width', 'change width', 'px'], h: ['Height', 'open', 'px'] };
const PROP = { filter: 'sharpen', backgroundColor: 'change color', color: 'change color', clipPath: 'are uncovered', height: 'open', maxHeight: 'open', gridTemplateRows: 'open', width: 'change width', strokeDashoffset: 'draw a line', boxShadow: 'change shadow', rotate: 'turn', scale: 'scale' };
const upper = s => s[0].toUpperCase() + s.slice(1), join = list => { const all = [...new Set(list)].slice(0, 3); return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? 'change'; };
/** One part moves, several parts move. */
const say = (verbs, n) => join(verbs.map(v => n > 1 ? v : v.replace(/^\w+/, w => w === 'are' ? 'is' : /(ch|sh)$/.test(w) ? `${w}es` : `${w}s`)));
/** What a timed part does, from its first and last frame. */
function deeds({ frames }) {
  const a = frames[0], z = frames.at(-1), size = v => parseFloat(/translate(?:Y|3d)?\((?:[^,)]*,)?\s*(-?[\d.]+)/.exec(v ?? '')?.[1] ?? 0);
  return Object.keys(a).filter(k => k !== 'offset' && k !== 'easing').flatMap(k => {
    if (k === 'opacity') return [+a[k] <= +z[k] ? 'fade in' : 'fade out']; if (k !== 'transform' && k !== 'translate') return [PROP[k] ?? 'change'];
    const text = `${a[k]} ${z[k]}`, way = size(a[k]) - size(z[k]); return [/translate(Y|3d|\()/.test(text) && Math.abs(way) > 1 ? `slide ${way > 0 ? 'up' : 'down'}` : /translate/.test(text) ? 'slide in' : null, /scale/.test(text) ? 'scale' : null, /rotate/.test(text) ? 'turn' : null].filter(Boolean);
  });
}

/** A CSS easing as a function from 0..1 to 0..1. */
export function easing(text = 'linear') {
  const named = { ease: [.25, .1, .25, 1], 'ease-in': [.42, 0, 1, 1], 'ease-out': [0, 0, .58, 1], 'ease-in-out': [.42, 0, .58, 1] }, bezier = named[text] ?? /^cubic-bezier\((.*)\)$/.exec(text)?.[1].split(',').map(Number);
  if (bezier) {
    const [a, b, c, d] = bezier, at = (p, q, t) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3;
    return x => { if (x <= 0 || x >= 1) return Math.min(1, Math.max(0, x)); let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (at(a, c, mid) < x) lo = mid; else hi = mid; } return at(b, d, lo); };
  }
  const stops = /^linear\((.*)\)$/.exec(text)?.[1].split(',').map(s => s.trim().split(/\s+/)); if (!stops) return x => x;
  const knots = stops.map(([v, p], i) => [p ? parseFloat(p) / 100 : i / (stops.length - 1), +v]);
  return x => { const i = knots.findIndex(k => k[0] >= x); if (i <= 0) return knots[i < 0 ? knots.length - 1 : 0][1]; const [p, q] = [knots[i - 1], knots[i]]; return p[1] + (q[1] - p[1]) * ((x - p[0]) / (q[0] - p[0] || 1)); };
}

/** Where a rule points on the scanned page. */
function spot(rule, scene, run, item = 0, turn = 0) {
  const set = rule.a.startsWith('set:') ? rule.a.slice(4).split('|') : null, key = set ? set[turn] ?? set[0] : rule.a === 'self' ? scene.items[item].key : rule.a;
  const y = positionOf(rule, key === 'page' ? null : run.boxes[key], run); return Number.isFinite(y) ? y : null;
}

// ---------- the four kinds of drawing ----------
/** Follows the scroll: one line for each thing that changes. */
function scrolled(s, run) {
  const same = (a, b) => a && b && JSON.stringify(a.ramps.map(r => [tidy(r.from), tidy(r.to)])) === JSON.stringify(b.ramps.map(r => [tidy(r.from), tidy(r.to)])), has = c => s.ch.find(q => q.c === c), even = same(has('sx'), has('sy')), lines = [], verbs = [], seen = new Set(), active = [];
  for (const c of s.ch) {
    const group = /^bg[RGBA]$/.test(c.c) ? 'Background color' : /^ink[RGBA]$/.test(c.c) ? 'Text color' : /^c[1-4]$/.test(c.c) ? 'Cut-out' : null; if (even && c.c === 'sy' || group && seen.has(group)) continue; if (group) seen.add(group);
    const points = [];
    for (const r of c.ramps) { const from = spot(r.starts?.[0] ?? r.start, s, run), to = spot(r.ends?.[0] ?? r.end, s, run); if (from === null || to === null) return null; active.push([Math.min(from, to), Math.max(from, to)]); for (const [p, v] of r.keys) points.push([from + (to - from) * p, r.from + (r.to - r.from) * v]); }
    const [name, verb, unit = ''] = group ? [group, group === 'Cut-out' ? 'are uncovered' : 'change color'] : even && c.c === 'sx' ? ['Scale', 'scale'] : CHANNEL[c.c] ?? [c.c, 'change'];
    verbs.push(verb); lines.push({ name, text: group ? '' : `${[c.ramps[0].from, ...c.ramps.map(r => r.to)].map(v => unit === 'px' && Math.abs(v) < .5 ? 0 : tidy(v)).join(' → ')}${unit && (unit === '°' ? unit : ` ${unit}`)}`, points: points.sort((a, b) => a[0] - b[0]), down: c.c === 'ty' });
  }
  const all = lines.flatMap(l => l.points.map(p => p[0])), from = Math.min(...all), to = Math.max(...all), room = Math.max(40, (to - from) * .08), left = Math.max(0, from - room), right = Math.min(run.end, to + room);
  for (const l of lines) { const v = l.points.map(p => p[1]), lo = Math.min(...v), size = Math.max(...v) - lo || 1, level = q => l.down ? 1 - (q - lo) / size : (q - lo) / size; l.points = [[left, level(v[0])], ...l.points.map(p => [p[0], level(p[1])]), [Math.max(right, to), level(v.at(-1))]]; }
  const n = s.items.length; return { title: `${n > 1 ? `${n} parts ${say(verbs, n)}` : upper(say(verbs, 1))} with the scroll`, lines, active, range: [from, to], domain: [left, Math.max(right, to)], ends: [`${number(from)}`, `${number(to)} px`], marks: [from, to] };
}
/** Plays on time: a curve for each part, later ones further right. */
function timed(s, run) {
  const parts = s.steps ? s.steps.flatMap(q => q.parts.map(p => ({ ...p, delay: (p.delay || 0) + q.delay }))) : s.items.flatMap((_, i) => s.parts.map(p => ({ ...p, delay: (p.delay || 0) + (s.delays?.[i] ?? 0) })));
  const fans = new Map(); for (const p of parts) { const id = [p.delay, p.duration, p.easing, p.frames[0].easing].join('|'); if (!fans.has(id)) fans.set(id, p); }
  const lines = [...fans.values()].sort((a, b) => a.delay - b.delay || a.duration - b.duration).slice(0, 14).map(p => {
    const whole = easing(p.easing), step = easing(p.frames[0].easing), points = p.frames.length > 2 ? p.frames.map((f, i) => [p.delay + p.duration * (f.offset ?? i / (p.frames.length - 1)), i / (p.frames.length - 1)]) : Array.from({ length: SAMPLES + 1 }, (_, i) => [p.delay + p.duration * i / SAMPLES, step(whole(i / SAMPLES))]);
    return { points };
  });
  const last = Math.max(1, ...parts.map(p => p.delay + p.duration)), n = s.items.length, verbs = say(parts.flatMap(deeds), n), at = s.trigger === 'load' ? 0 : Math.max(0, s.y ?? 0);
  for (const l of lines) l.points = [[0, l.points[0][1]], ...l.points, [last, l.points.at(-1)[1]]];
  return { title: n > 1 ? s.steps ? `${many(n, 'part')} arrive one by one` : `${n} parts ${verbs}` : upper(verbs), when: `${s.trigger === 'load' ? 'When the page opens' : upper(sayTrigger(s.trigger))}${s.trigger !== 'load' && s.replay ? ', every time' : ''}`, lines, range: [at, at], domain: [0, last], ends: ['0', last >= 1000 ? `${+(last / 1000).toFixed(1)} s` : `${Math.round(last)} ms`], time: last, opens: s.trigger === 'load' };
}
const sayTrigger = rule => rule.a !== 'page' ? `when ${sayRule(rule, rule.a === 'self' ? {} : { [rule.a]: 'its block' })}` : rule.screens !== undefined ? `after ${rule.screens === 1 ? 'one full screen' : `${Math.round(rule.screens * 100)}% of a screen`} of scroll` : rule.at !== undefined ? `${Math.round(rule.at * 100)}% of the way down the page` : rule.e === 'bottom' ? `${rule.px} px before the end of the page` : `at scroll ${rule.px} px`;
/** Holds still: comes in with the page, waits, leaves with the page. */
function held(s, run) {
  const off = s.offset?.share !== undefined ? s.offset.share * run.vh : s.offset?.px ?? 0, top = s.edge === 'bottom' ? run.vh - off - (s.height || 0) : off, whole = s.y0 <= 1 && s.y1 >= run.end - 1, left = whole ? 0 : Math.max(0, s.y0 - run.vh * .5), right = whole ? run.end : Math.min(run.end, s.y1 + run.vh * .5), place = y => 1 - (top + Math.max(0, s.y0 - y) - Math.max(0, y - s.y1)) / run.vh;
  const where = off < 2 ? `at the ${s.edge}` : `${Math.round(off)} px from the ${s.edge}`;
  return { title: s.type === 'pin' ? `Holds still for ${number(s.y1 - s.y0)} px` : whole ? 'Always on screen' : 'Stays on screen', when: `${upper(where)} of the screen`, lines: [{ points: [left, s.y0, s.y1, right].map(y => [y, place(y)]) }], fixed: true, range: [s.y0, s.y1], domain: [left, right], ends: [number(s.y0), `${number(s.y1)} px`], marks: whole ? [] : [s.y0, s.y1] };
}
/** Takes turns: one row for each part, bright while it is the active one. */
function turns(s, run) {
  const at = s.turns, gap = at.length > 1 ? at[1] - at[0] : run.vh, left = Math.max(0, at[0] - gap), right = Math.min(run.end, at.at(-1) + gap), edges = [left, ...at, right], n = s.items.length;
  return { title: `${many(n, 'part')} take turns`, when: `Each ${say([s.prop === 'opacity' ? 'fade' : PROP[s.prop] ?? 'change'], 1)} in ${Math.round(s.duration)} ms`, rows: s.items.slice(0, 8).map((_, i) => [edges[i] ?? right, edges[i + 1] ?? right]), range: [at[0], at.at(-1)], domain: [left, right], ends: at.length > 1 ? [number(at[0]), `${number(at.at(-1))} px`] : ['', `${number(at[0])} px`], marks: at };
}

/** Everything the report shows about a scene, or null when a rule points nowhere. */
export function plot(scene, run) {
  const kind = { scroll: scrolled, steps: turns, pin: held, bar: held, reveal: timed, sequence: timed }[scene.type]; if (!kind) return null;
  const p = kind(scene, run); return p && p.domain[1] > p.domain[0] ? { ...p, lane: { scroll: 'Follows the scroll', steps: 'Takes turns', pin: 'Holds still', bar: 'Stays on screen' }[scene.type] ?? 'Plays on time' } : p && { ...p, lines: [], rows: [], lane: 'Plays on time' };
}

/** The drawing itself. The bright copy is drawn over a faint one, so it can be drawn again, at its real speed, under the pointer. */
export function drawing({ lines = [], rows, domain: [a, b], marks = [], ends, fixed, title }) {
  const x = v => +(PAD + (Math.min(b, Math.max(a, v)) - a) / (b - a || 1) * (W - 2 * PAD)).toFixed(1), values = lines.flatMap(l => l.points.map(p => p[1])), lo = fixed ? 0 : Math.min(0, ...values), hi = fixed ? 1 : Math.max(1, ...values), y = v => +(H - PAD - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * (H - 2 * PAD)).toFixed(1);
  const path = pts => 'M' + pts.map(p => `${x(p[0])} ${y(p[1])}`).join('L'), guides = [...new Set(marks.map(x))].map(v => `<path class="guide" d="M${v} 4V${H - 4}"/>`).join('');
  const strokes = rows ? rows.map(([p, q], i) => { const h = H / (rows.length + 1) * (i + 1); return `<path class="track" d="M${PAD} ${h}H${W - PAD}"/><path class="line" d="M${x(p) + (i ? 3 : 0)} ${h}H${x(q) - (i < rows.length - 1 ? 3 : 0)}"/>`; }).join('') : lines.map((l, i) => `<path class="line" style="--n:${lines.length > 3 ? +(1 - i / lines.length * .72).toFixed(2) : [1, .55, .32][i]}" d="${path(l.points)}"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">${guides}<g class="rest">${strokes}</g><g class="ink">${strokes}</g></svg>${axis(ends, marks.length ? [x(marks[0]), x(marks.at(-1))] : [PAD, W - PAD])}`;
}
/** The two numbers under a drawing stand below the moments they name, and step aside when those are close together. */
function axis([from, to], [a, b]) {
  const at = v => `${+(v / W * 100).toFixed(1)}%`, tight = b - a < W * .34, left = tight && b > W * .6 ? `right:${at(W - a + 4)}` : `left:${at(a)}`, right = tight && b <= W * .6 ? `left:${at(b)}` : `right:${at(W - b)}`;
  return `<div class="axis"><span style="${left}">${tight && b <= W * .6 && b - a < W * .16 ? '' : from}</span><span style="${right}">${to}</span></div>`;
}
