// The outside referee, and the only place that may call a scene proven.
//
// It never sees how a rule was found. It plays the finished motion file on a page of plain boxes, walks that page with exactly the same
// steps as a live visit, and compares what the two browsers rendered. The visit that decides was kept away from the rules.
//
//   scroll      average error 5% of the travel or less, moving and still parts judged apart
//   timed       same shape within 5%, set off within 5% of a screen give or take one frame, waits between its parts within 120ms. Every part is judged by itself:
//               when no more than half fail they are taken out and counted as failed scenes of their own
//   step lists  the same, and the same number of switches
//   pins, bars  held within 5% of a screen of the right place, and for the right distance within 5%
import { openPage } from './browser.js';
import * as passes from './page/passes.js';
import { boxesPage, wantedKeys } from './boxes.js';
import { level, snapOnly } from './curves.js';
import { toMotion } from './motionfile.js';
import { crossedAt, positionOf } from './rules.js';

const LIMIT = .05, WAIT = 120, FRAME = 17, BOXES = 'http://boxes.webmold.invalid/';
const SAY = { tall: 'on a taller screen', long: 'with 20% taller sections' };
const FLOOR = { op: .05, tx: 1.5, ty: 1.5, sx: .008, sy: .008, rz: .8, blur: .5, bgR: 8, bgG: 8, bgB: 8, bgA: .05, inkR: 8, inkG: 8, inkB: 8, inkA: .05, h: 6, w: 6, dash: 3 };
const ALIAS = { opacity: ['op'], transform: ['tx', 'ty', 'sx', 'sy', 'rz'], translate: ['tx', 'ty'], scale: ['sx', 'sy'], rotate: ['rz'], filter: ['blur'], backgroundColor: ['bgR', 'bgG', 'bgB', 'bgA'], color: ['inkR', 'inkG', 'inkB', 'inkA'], height: ['h'], width: ['w'], strokeDashoffset: ['dash'] };
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0, pct = v => `${(v * 100).toFixed(1)}%`;

/**
 * `visits` are live recordings: { fresh, tall, long }. Returns { [scene id]: { proven, error, reason, height_resilient, height_reason, bad } }, where `bad`
 * lists parts that have to leave the scene: [{ i, error, reason }].
 * A visit that could not be compared proves nothing.
 */
export async function referee({ browser, url, view, sections, scenes, visits, channels, warn = () => {} }) {
  const { motion, labels } = toMotion(url, [{ view, scenes, sections }]), marks = labels[view.name], walks = {}, facts = v => ({ ...walks[v], channels, scenes });
  await Promise.all(Object.entries(visits).map(async ([name, live]) => {
    try { walks[name] = { live, box: await replay({ browser, view, scenes, motion, marks, live }) }; }
    catch (e) { warn(`referee, ${name} visit`, e.message); }
  }));
  return Object.fromEntries(scenes.map(s => {
    const first = walks.fresh ? judge(s, facts('fresh')) : { pass: false, error: 1, note: 'the referee had no fresh visit to compare with' }, only = first.bad && new Set(s.items.keys()).difference(new Set(first.bad.map(b => b.i)));
    // Something that plays when the page opens does not depend on how tall its section is.
    const others = (s.trigger === 'load' ? ['tall'] : ['tall', 'long']).map(v => [v, first.pass && walks[v] ? judge(s, facts(v), only) : null]), bad = others.find(([, r]) => !r?.pass);
    return [s.id, { proven: first.pass, error: +Math.min(1, first.error).toFixed(4), ...(first.pass ? {} : { reason: first.note }), height_resilient: first.pass && !bad, ...(first.pass && bad ? { height_reason: `${SAY[bad[0]]}: ${bad[1]?.note ?? 'not compared'}` } : {}), ...(first.bad ? { bad: first.bad } : {}) }];
  }));
}
/** Which way a change went: up, down, or there and back again. */
const heading = (q, floor) => Math.abs(q.to - q.from) < floor ? 0 : Math.sign(q.to - q.from);
export const judge = (s, facts, only) => { try { const r = JUDGE[s.type](s, facts, only); return Number.isFinite(r.error) ? r : { pass: false, error: 1, note: 'its error could not be worked out' }; } catch (e) { return { pass: false, error: 1, note: `could not be compared (${String(e.message).slice(0, 80)})` }; } };

/** Builds the boxes page from the live page's own geometry and walks it the way the live page was walked. */
async function replay({ browser, view, scenes, motion, marks, live }) {
  // Tiny parts are not in the visit's own list of boxes, so they rest where the scene found them.
  const boxes = { ...Object.fromEntries(scenes.flatMap(s => s.items.map(i => [i.key, i.box]))), ...live.boxes };
  const size = { ...view, height: live.vh }, html = boxesPage({ motion, view: size, labels: marks, scenes, boxes, pageHeight: live.end + live.vh });
  const shelf = { files: new Map([[BOXES, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body: html }]]), size: Infinity };
  const { page, close } = await openPage(browser, BOXES, size, { clock: true, shelf });
  try {
    // On this page every box answers to the address its original has on the live page.
    await page.evaluate(() => { const W = window.__webmold, all = new Map([...document.querySelectorAll('[data-was]')].map(e => [e.dataset.was, e])); W.find = k => all.get(k) ?? null; W.key = e => e.dataset?.was ?? null; });
    await page.evaluate(() => new Promise(go => { const { raf } = window.__clock.real; raf(() => raf(() => { window.__clock.drawn = false; go(); })); }));
    const run = await page.evaluate(passes.track, { fine: true, keys: wantedKeys(marks, scenes), barKeys: scenes.filter(s => s.type === 'pin' || s.type === 'bar').map(s => s.items[0].key), step: 20, back: live.script.up.length ? [] : null, script: live.script });
    run.opening = await page.evaluate(passes.opening);
    run.replay = await page.evaluate(passes.replay, { keys: opens(scenes) });
    if (live.calm) run.calm = await page.evaluate(passes.settle, { stops: live.calmStops.map(({ y, keys }) => ({ y, keys })) }); // our own player softens by a script, so it gets the full wait
    return run;
  } finally { await close(); }
}
/** Elements that play when the page opens. */
export const opens = scenes => [...new Set(scenes.filter(s => s.trigger === 'load').flatMap(s => s.items.map(i => i.key)))];

// ---------- reading a recording ----------
/** Every change that plays out over time. Rows are [scroll, ms, value]. */
function changes(rows, floor) {
  const out = []; if (rows.length < 2) return out;
  let hold = rows[0][2];
  for (let i = 1; i < rows.length; i++) {
    if (Math.abs(rows[i][2] - hold) <= floor * .3) continue;
    let j = i;
    const calm = k => { for (let q = k + 1; q < rows.length && rows[q][1] - rows[k][1] < 80; q++) if (Math.abs(rows[q][2] - rows[k][2]) > floor * .1) return false; return true; };
    while (j + 1 < rows.length && !calm(j)) j++;
    // A full turn or a there-and-back ends where it began. Its size is how far it went, not where it stopped.
    const to = rows[j][2], away = Math.max(...rows.slice(i, j + 1).map(r => Math.abs(r[2] - hold))), travel = Math.abs(to - hold) < floor && away >= floor * 3 ? away : Math.abs(to - hold);
    if (travel >= floor) {
      const part = rows.slice(i - 1, j + 1), begin = part.find(r => Math.abs(r[2] - hold) > .04 * travel) || part[1];
      out.push({ y: begin[0], t: begin[1], from: hold, to, travel, curve: part.map(r => [r[1] - part[0][1], r[2]]) });
    }
    hold = to; i = j;
  }
  return out;
}
const read = (curve, t) => { if (t <= curve[0][0]) return curve[0][1]; for (let i = 1; i < curve.length; i++) if (t <= curve[i][0]) { const [a, b] = [curve[i - 1], curve[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0] || 1); } return curve[curve.length - 1][1]; };
/** Average gap between two changes over their whole length, each from its own start. Readings are about 16ms apart, so that much shift is allowed. */
function curveGap(a, b) {
  const length = Math.max(a.curve[a.curve.length - 1][0], b.curve[b.curve.length - 1][0]); let best = Infinity;
  if (length <= 2 * FRAME + 2) return Math.min(1, (Math.abs(a.from - b.from) + Math.abs(a.to - b.to)) / a.travel); // over within two frames: it has no shape, only two ends
  for (let shift = -20; shift <= 20; shift += 4) { let sum = 0; for (let k = 0; k <= 50; k++) sum += Math.abs(read(a.curve, length * k / 50) - read(b.curve, length * k / 50 + shift)); best = Math.min(best, sum / 51 / a.travel); }
  return Math.min(1, best);
}
/** One value of one element over a walk, with time counted from the first stop. */
const track = (run, key, ch, dir = 'down') => { const seen = run[dir][key], i = seen ? seen.channels.indexOf(ch) : -1; return i < 0 ? [] : [...seen.rows, ...(seen.early || [])].sort((a, b) => a[1] - b[1]).map(r => [r[0], r[1] - run.stops[0][1], r[2 + i]]); };
/** When the live element could not be seen at all, up to the frame in which it shows. Where an invisible element is does not matter. */
function hidden(live, key) { const rows = track(live, key, 'op'); if (!rows.some(r => r[2] <= .02)) return () => false; return t => { let i = rows.length - 1; while (i > 0 && rows[i][1] > t - FRAME) i--; return rows[i][2] <= .02; }; }
/** The same value by scroll position. Motion that trails behind the scroll is read after it has caught up. */
function byScroll(run, key, ch, channels) { return new Map(run.calm?.[key] ? run.calm[key].map(([y, v]) => [y, v[channels.indexOf(ch)]]) : track(run, key, ch).map(r => [r[0], r[2]])); }
/** The page-opening move of one value, on its own clock where the browser declared one. */
function opened(run, key, ch, channels) {
  const n = channels.indexOf(ch), floor = FLOOR[ch] ?? 1, all = (run.replay?.[key] || []).map(a => { const line = a.values.map(v => v[n]); return { a, line, travel: Math.max(...line) - Math.min(...line) }; }).filter(q => q.travel >= floor).sort((x, y) => y.travel - x.travel);
  if (all.length) { const { a, line, travel } = all[0]; return { t: a.t + a.delay, travel, curve: line.map((v, i) => [a.duration * i / 40, v]) }; }
  const film = run.opening?.find(q => q.key === key);
  return film ? changes(film.points.map(([t, v]) => [0, t, v[n]]), floor).sort((a, b) => b.travel - a.travel)[0] ?? null : null;
}

// ---------- what a scene should do ----------
const partsOf = (s, i) => s.type === 'sequence' ? s.steps.filter(q => q.i === i).flatMap(q => q.parts.map(p => ({ ...p, delay: p.delay + q.delay }))) : s.parts.map(p => ({ ...p, delay: p.delay + (s.delays[i] || 0) }));
const valuesOf = parts => [...new Set(parts.flatMap(p => p.frames.flatMap(f => Object.keys(f))))].flatMap(p => ALIAS[p] || []);

const JUDGE = {
  scroll(s, { live, box, channels }) {
    const moving = [], still = []; let missing = null;
    for (const i of new Set([0, s.items.length >> 1, s.items.length - 1])) for (const { c, travel, snap } of s.ch) { // a snap on the way is judged with its own scene
      const key = s.items[i].key, [a, b] = [live, box].map(run => new Map(level([...byScroll(run, key, c, channels)], snap))), pairs = [...a].filter(([y]) => b.has(y)).map(([y, v]) => [v, b.get(y)]);
      if (pairs.length < 4) { missing = a.size < 4 ? 'did not move on a fresh visit' : 'did not move on the boxes page'; continue; }
      const lo = Math.min(...pairs.map(p => p[0])), hi = Math.max(...pairs.map(p => p[0])), span = hi - lo;
      if (span < .5 * travel) { missing = 'moved less than half as far on a fresh visit'; continue; }
      for (const [x, y] of pairs) (x > lo + .02 * span && x < hi - .02 * span ? moving : still).push(Math.abs(x - y) / span);
    }
    const m = mean(moving), h = mean(still), error = missing && !moving.length ? 1 : Math.max(m, h);
    return { pass: !missing && error <= LIMIT, error, note: missing ?? `average error ${pct(m)} while moving and ${pct(h)} at rest, limit 5%` };
  },

  /** Judges every part by itself, then the parts together. `only` leaves out parts that already failed on the fresh visit. */
  reveal(s, facts, only = null) {
    const { live, box } = facts, ids = [...s.items.keys()].filter(i => !only || only.has(i)), each = new Map(ids.map(i => [i, judgePart(s, i, facts)]));
    // The waits between parts are measured from the first part that counts.
    const wait = list => { const all = list.flatMap(i => each.get(i).waits); if (!all.length) return []; const a0 = Math.min(...all.map(w => w[0])), b0 = Math.min(...all.map(w => w[1])); return list.map(i => mean(each.get(i).waits.map(([a, b]) => Math.abs(a - a0 - (b - b0))))); };
    let good = ids.filter(i => !each.get(i).note); wait(good).forEach((ms, k) => { if (ms > WAIT) Object.assign(each.get(good[k]), { note: `waits ${Math.round(ms)}ms more or less than on the live page, limit ${WAIT}ms`, error: 1 }); });
    good = good.filter(i => !each.get(i).note);
    const bad = ids.filter(i => each.get(i).note).map(i => ({ i, error: +Math.min(1, each.get(i).error).toFixed(4), reason: each.get(i).note })), error = good.length ? Math.max(...good.map(i => each.get(i).error)) : 1;
    if (good.length && s.replay && live.script.up.length) { // both pages must play it again on the way back up
      const again = run => good.some(i => valuesOf(partsOf(s, i)).some(ch => changes(snapOnly(track(run, s.items[i].key, ch, 'up'), snapOf(facts.scenes, s.items[i].key, ch)), FLOOR[ch] ?? 1).length));
      if (!again(live) || !again(box)) return { pass: false, error: 1, note: again(live) ? 'does not play again' : 'did not play again on a fresh visit' };
    }
    if (!bad.length) return { pass: true, error, note: 'agrees' };
    const all = `${bad.length} of ${ids.length} parts: ${bad[0].reason}`, lost = s.trigger.a === 'self' && !s.each && bad.some(b => b.i === (s.lead || 0)); // the part that carries the rule is wrong
    if (only || lost || bad.length > ids.length / 2) return { pass: false, error: Math.max(...bad.map(b => b.error)), note: ids.length > 1 ? all : bad[0].reason };
    return { pass: true, error, note: 'agrees', bad };
  },

  steps(s, { live, box }) {
    const gaps = [], starts = []; let wrong = 0;
    for (const { key } of s.items) for (const ch of ALIAS[s.prop] || []) {
      const a = changes(track(live, key, ch), FLOOR[ch] ?? 1), b = changes(track(box, key, ch), FLOOR[ch] ?? 1); if (a.length !== b.length) { wrong++; continue; }
      a.forEach((x, k) => { gaps.push(curveGap(x, b[k])); starts.push(apart(live, box, x.t, b[k].t) / live.vh); });
    }
    const error = gaps.length ? mean(gaps) : 1, start = starts.length ? Math.max(...starts) : 1;
    return { pass: !wrong && error <= LIMIT && start <= LIMIT, error: wrong ? 1 : Math.max(error, start), note: wrong ? 'switches a different number of times on the live page' : `curve ${pct(error)} off, switches ${pct(start)} of a screen off, limit 5%` };
  },

  pin(s, { live, box }) {
    const col = s.edge === 'bottom' ? 2 : 1, a = longest(live, s.items[0].key, col), b = longest(box, s.items[0].key, col); if (!a || !b) return { pass: false, error: 1, note: `never held still on the ${a ? 'boxes' : 'live'} page` };
    const place = Math.abs(a.at - b.at) / live.vh, held = Math.abs((a.y1 - a.y0) - (b.y1 - b.y0)) / Math.max(1, a.y1 - a.y0);
    return { pass: place <= LIMIT && held <= LIMIT, error: Math.max(place, held), note: `the live page holds it ${a.at}px from the edge for ${a.y1 - a.y0}px of scroll, the boxes page ${b.at}px for ${b.y1 - b.y0}px` };
  },
};
JUDGE.bar = JUDGE.pin; JUDGE.sequence = JUDGE.reveal;

/** How far apart in scroll two starts are. One frame of delay is not counted: a page may hear about a scroll one frame before or after our script does. */
const placeAt = (run, t) => run.stops[Math.max(0, run.stops.findLastIndex(q => q[1] - run.stops[0][1] <= t + 1))][0];
const apart = (live, box, a, b) => Math.min(...[-FRAME, 0, FRAME].map(d => Math.abs(placeAt(live, a) - placeAt(box, b + d))));
/** Some parts snap into place and then drift with the scroll. The drift is judged with its scroll scene, the snap with the timed one. */
const snapOf = (scenes, key, ch) => scenes.find(o => o.type === 'scroll' && o.items.some(q => q.key === key) && o.ch.some(c => c.c === ch && c.snap))?.ch.find(c => c.c === ch).snap;
/** One part of a timed scene: { error, note, waits }. No note means it agrees. */
function judgePart(s, i, { live, box, channels, scenes }) {
  const item = s.items[i], load = s.trigger === 'load', parts = partsOf(s, i), length = Math.max(...parts.map(p => p.delay + p.duration)), near = load ? null : windowOf(s, i, live, length), dark = load ? null : hidden(live, item.key), gaps = [], starts = [], waits = [], notes = new Set(); let extra = false;
  const scroll = scenes.filter(o => o.type === 'scroll' && o.items.some(q => q.key === item.key)).flatMap(o => o.ch.filter(c => !c.snap).map(c => c.c)); // judged with the scroll scene
  for (const ch of valuesOf(parts)) {
    if (scroll.includes(ch)) continue; const floor = FLOOR[ch] ?? 1;
    const pick = (run, slack) => load ? [opened(run, item.key, ch, channels)].filter(Boolean) : changes(snapOnly(track(run, item.key, ch), snapOf(scenes, item.key, ch)).filter(r => ch === 'op' || !dark(r[1])), floor).filter(q => q.t <= near.to + slack && (q.t >= near.from - slack || q.t + q.curve[q.curve.length - 1][0] > near.from + 60)); // one that is still under way runs into this one, and the two are compared as one
    const left = pick(live, near?.slack ?? 0), read = load ? [] : track(live, item.key, ch).map(r => r[1]);
    for (const b of pick(box, 60)) {
      const a = left.filter(q => load || heading(q, floor) === heading(b, floor)).sort((p, q) => Math.abs(p.t - b.t) - Math.abs(q.t - b.t))[0];
      if (!a) { if (b.travel > floor * 1.5 && (load || !read.length || read.some(t => Math.abs(t - b.t) < 150))) extra = true; continue; } // only where the live page was being read as well
      left.splice(left.indexOf(a), 1); gaps.push(curveGap(a, b)); waits.push([a.t, b.t]); if (!load) starts.push(apart(live, box, a.t, b.t) / live.vh);
    }
    // A move on the live page, at the right moment, that our copy does not make.
    if (left.some(a => load || (a.t >= near.from - 60 && a.t <= near.to + 60))) notes.add('misses a move the live page makes');
  }
  if (!waits.length) return { error: 1, waits, note: [...notes].join() || 'did not play on a fresh visit' };
  if (extra) notes.add('makes a move the live page does not make');
  const error = mean(gaps), start = Math.max(0, ...starts);
  if (error > LIMIT) notes.add(`its curve is ${pct(error)} off, limit 5%`); if (start > LIMIT) notes.add(`set off ${pct(start)} of a screen away from the live page, limit 5%`);
  return { error: notes.size && error <= LIMIT && start <= LIMIT ? 1 : Math.max(error, start), waits, note: [...notes].join(', ') };
}
/** When the rule sets this part off, counted from the first stop, and how long it plays. `slack` is the time it takes to walk 30% of a screen. */
function windowOf(s, i, live, length) {
  const rule = s.trigger, b = rule.a === 'page' ? null : live.boxes[rule.a === 'self' ? (s.each ? s.items[i] : s.items[s.lead || 0]).key : rule.a], y = b || rule.a === 'page' ? positionOf(rule, b, live) : 0, t0 = live.stops[0][1];
  const last = live.stops[live.stops.length - 1][0], when = q => (crossedAt(live.stops, Math.min(q, last)) ?? t0) - t0, from = when(y);
  return { from, to: from + length + 100, slack: Math.max(300, when(y + .3 * live.vh) - from, from - when(y - .3 * live.vh)) };
}
/**
 * The longest stretch of scroll during which a bar kept its place. Rows are [scroll, from the top, from the bottom, shown, fixed].
 * Before and after, a block moves one pixel per pixel of scroll, so the reading next to the stretch tells exactly where it began or ended.
 */
function longest(run, key, col) {
  const rows = run.bars.find(b => b.key === key)?.rows; if (!rows) return null; let best = null;
  for (let i = 0; i < rows.length;) { let j = i; while (j + 1 < rows.length && Math.abs(rows[j + 1][col] - rows[i][col]) <= 2) j++; if (j > i && (!best || rows[j][0] - rows[i][0] > best.y1 - best.y0)) best = { y0: rows[i][0], y1: rows[j][0], at: rows[i][col] }; i = Math.max(i + 1, j); }
  if (!best) return null; const sign = col === 1 ? 1 : -1, i = rows.findIndex(r => r[0] === best.y0), j = rows.findLastIndex(r => r[0] === best.y1), exact = (r, from, to) => { const y = r && r[3] ? r[0] + sign * (r[col] - best.at) : NaN; return y >= from - 2 && y <= to + 2 ? y : null; };
  return { ...best, y0: Math.round(exact(rows[i - 1], rows[i - 1]?.[0], best.y0) ?? best.y0), y1: Math.round(exact(rows[j + 1], best.y1, rows[j + 1]?.[0]) ?? best.y1) };
}
