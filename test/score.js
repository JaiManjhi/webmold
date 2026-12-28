// Scores the boxes page against the live site by comparing what each browser actually renders.
// Rules fixed before any test site was opened:
//   scroll-linked  average error 5% of travel or less, moving and still parts judged separately
//   timed          curve error 5% or less, set off within 10% of a screen height, delay within 120ms, replays if the reference does
//   sequences      the same for every step of every element
//   steps          same as timed, for every switch
//   pins and bars  offset within 5% of a screen height, pinned length within 5%
import { writeFileSync } from 'node:fs';
import { openPage } from '../src/browser.js';
import * as passes from '../src/page/passes.js';
import { boxesPage, wantedKeys } from '../src/boxes.js';
import { positionOf } from '../src/rules.js';
import { stretch } from '../src/motion.js';
import { openScanned } from './same.js';

const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
const FLOOR = { op: .05, tx: 1.5, ty: 1.5, sx: .008, sy: .008, rz: .8, blur: .5, bgR: 8, bgG: 8, bgB: 8, bgA: .05, inkR: 8, inkG: 8, inkB: 8, inkA: .05, h: 6, w: 6, dash: 3 };

export async function scoreView({ browser, url, result, motion, labels, condition, folder, shelf = null, seed = 11 }) {
  let r = seed; const random = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const view = { ...result.view, height: condition.height || result.view.height }, scenes = result.scenes;
  const grow = page => condition.stretch ? stretch(page, { keys: labels.sections, amounts: condition.stretch }) : null;
  const others = new Set(), visit = target => openPage(browser, target, view, { clock: true, ...(shelf && target === url ? { shelf } : {}) });
  const open = async target => { const o = target === url ? await openScanned(() => visit(url), result) : await visit(target); if (o.other) others.add(o.other); await o.page.evaluate(async () => { await window.__webmold.opened; await window.__webmold.wait(300, 33); }); return o; };

  // Live geometry under this condition, after everything has loaded.
  const live = await open(url), keys = wantedKeys(labels, scenes);
  const freshLive = open(url);
  const grew = await grow(live.page);
  const layout = await live.page.evaluate(async keys => {
    const W = window.__webmold; W.opening.done = true; W.collect();
    for (let y = 0; y <= W.scrollEnd(); y += 380) { W.jump(y); await W.wait(75); }
    const list = W.boxes(keys); return { boxes: Object.fromEntries(keys.map((k, i) => [k, list[i]])), end: W.scrollEnd(), vh: innerHeight };
  }, keys);
  const html = boxesPage({ motion, view, labels, scenes, boxes: layout.boxes, pageHeight: layout.end + layout.vh });
  const file = new URL(`boxes-${result.view.name}-${condition.name.replace(/\W+/g, '-')}.html`, folder);
  writeFileSync(file, html);
  const target = file.href;
  const [boxes, freshBoxes] = await Promise.all([open(target), open(target)]);
  // A sequence is judged as one scene, so its numbered labels are read together.
  labels = { ...labels, scenes: Object.fromEntries(scenes.map(s => [s.id, s.items.map(i => i.key)])) };
  const parts = Object.fromEntries(scenes.map(s => [s.id, s.type === 'sequence' ? s.items.map((_, i) => `${s.id}.${i + 1}`) : [s.id]]));
  const boxKeys = await boxes.page.evaluate(ids => Object.fromEntries(Object.entries(ids).map(([id, list]) => [id, list.flatMap(q => { const all = [...document.querySelectorAll(`[data-scene~="${q}"]`)].map(e => window.__webmold.key(e)); return all.length ? all : [null]; })])), parts);

  // Where to look: around every ramp, plus the rest of the time the element is on screen.
  const stops = new Map(), views = { now: { vh: layout.vh, end: layout.end } };
  const at = (rule, key) => rule.a === 'page' ? positionOf(rule, null, views.now) : layout.boxes[rule.a === 'self' ? key : rule.a] ? positionOf(rule, layout.boxes[rule.a === 'self' ? key : rule.a], views.now) : null;
  const linked = scenes.filter(s => s.type === 'scroll'), crowd = linked.length > 14 ? .6 : 1;
  for (const s of linked) {
    const picks = [...new Set([0, s.items.length >> 1, s.items.length - 1])]; s.picks = picks;
    for (const i of picks) {
      const key = s.items[i].key, box = layout.boxes[key], put = y => { const q = Math.round(Math.max(0, Math.min(layout.end, y)) / 5) * 5; if (!stops.has(q)) stops.set(q, new Set()); stops.get(q).add(`${s.id}|${i}`); };
      if (!box) continue;
      for (const ramp of s.ch[0].ramps) {
        const a = at(ramp.starts?.[i] ?? ramp.start, key), b = at(ramp.ends?.[i] ?? ramp.end, key); if (a === null || b === null) continue;
        const n = Math.round(10 * crowd); for (let k = 0; k < n; k++) put(a + (b - a) * (k + random()) / n);
        put(a - 40 - 120 * random()); put(b + 40 + 120 * random());
      }
      for (let k = 0; k < 4; k++) put(box[1] - 1.3 * layout.vh + (box[3] + 1.6 * layout.vh) * random());
    }
  }
  const ask = pageKeys => ({ stops: [{ y: 0, keys: [] }, ...[...stops].sort((a, b) => a[0] - b[0]).map(([y, who]) => ({ y, keys: [...who].map(w => { const [id, i] = w.split('|'); return pageKeys[id][i]; }).filter(k => k !== undefined) }))] });
  const slow = async (o, pageKeys, stretchIt) => {
    if (stretchIt) await grow(o.page);
    const flat = [...new Set(Object.values(pageKeys).flat())].filter(k => k !== null);
    const run = await o.page.evaluate(passes.track, { keys: flat, barKeys: scenes.filter(s => s.type === 'pin' || s.type === 'bar').map(s => pageKeys[s.id][0]).filter(k => k !== undefined), step: 20, back: condition.name === 'same size' ? [[-1, Infinity, 30]] : null });
    const opening = await o.page.evaluate(passes.opening), first = scenes.filter(s => s.trigger === 'load').flatMap(s => pageKeys[s.id]);
    return { ...run, opening, replay: await o.page.evaluate(passes.replay, { keys: first.filter(k => k !== null) }) };
  };
  /** Finds where each reveal starts on the live page, then films both pages frame by frame at the same places. */
  const momentsOf = run => {
    const starts = new Map();
    for (const s of scenes) {
      if (!TIMED.includes(s.type) || s.trigger === 'load') continue;
      const ms = lengthOf(s) + 300;
      s.items.forEach((_, i) => { const key = labels.scenes[s.id][i]; for (const ch of propsOf(s, i)) for (const c of changes(track(run, key, ch), FLOOR[ch] ?? 1).slice(0, 4)) {
        const at = [...starts.keys()].find(q => Math.abs(q - c.y) <= 40) ?? c.y;
        if (!starts.has(at)) starts.set(at, { y: c.y, items: new Set(), ms: 0 });
        const m = starts.get(at); m.y = Math.max(m.y, c.y); m.items.add(`${s.id}|${i}`); m.ms = Math.min(5000, Math.max(m.ms, ms));
      } });
    }
    return [...starts.values()].sort((a, b) => a.y - b.y).slice(0, 90);
  };
  const film = async (target, pageKeys, list, stretchIt) => {
    if (!list.length) return {};
    const o = await open(target); if (stretchIt) await grow(o.page);
    const soon = m => list.filter(q => q.y >= m.y && q.y < m.y + 800), names = m => [...new Set(soon(m).flatMap(q => [...q.items]))].map(w => { const [id, i] = w.split('|'); return pageKeys[id][i]; }).filter(Boolean);
    const out = await o.page.evaluate(passes.record, { moments: list.map(m => ({ y: m.y + 40, keys: [...new Set(names(m))], ms: Math.max(...soon(m).map(q => q.ms)) })) });
    await o.close(); return out;
  };
  const [liveStill, boxStill, liveRun, boxRun] = await Promise.all([
    live.page.evaluate(passes.settle, ask(labels.scenes)), boxes.page.evaluate(passes.settle, ask(boxKeys)),
    freshLive.then(o => slow(o, labels.scenes, true)), slow(freshBoxes, boxKeys, false),
  ]);
  await freshLive.then(o => o.close()); await freshBoxes.close();
  const list = momentsOf(liveRun);
  [liveRun.film, boxRun.film] = await Promise.all([film(url, labels.scenes, list, true), film(target, boxKeys, list, false)]);
  const channels = await boxes.page.evaluate(() => window.__webmold.CHANNELS.map(c => c[0]));
  await Promise.all([live.close(), boxes.close()]);

  const facts = { labels, boxKeys, channels, liveStill, boxStill, liveRun, boxRun, layout, at, plain: condition.name === 'same size', scenes };
  const rows = scenes.map(s => ({ id: s.id, type: s.type, ...JUDGE[s.type](s, facts) }));
  return { view: result.view.name, condition: condition.name, other: [...others].join(), grew, end: layout.end, rows };
}

// ---------- the judges ----------
const ALIAS = { opacity: ['op'], transform: ['tx', 'ty', 'sx', 'sy', 'rz'], translate: ['tx', 'ty'], scale: ['sx', 'sy'], rotate: ['rz'], filter: ['blur'], backgroundColor: ['bgR', 'bgG', 'bgB', 'bgA'], color: ['inkR', 'inkG', 'inkB', 'inkA'], height: ['h'], width: ['w'], strokeDashoffset: ['dash'] };

/** Every change that plays out over time in one recording. Rows are [scroll, ms, value]. */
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
      // A hitch in the recording can cut one move in two. Same direction with under 150ms between: still one move.
      const last = out[out.length - 1];
      if (last && Math.sign(last.to - last.from) === Math.sign(to - hold) && part[0][1] - last.ended < 150) Object.assign(last, { to, travel: Math.abs(to - last.from), ended: rows[j][1], curve: [...last.curve, ...part.map(r => [r[1] - last.began, r[2]])] });
      else out.push({ y: begin[0], t: begin[1], from: hold, to, travel, began: part[0][1], ended: rows[j][1], curve: part.map(r => [r[1] - part[0][1], r[2]]) });
    }
    hold = to; i = j;
  }
  return out;
}
const read = (curve, t) => { if (t <= curve[0][0]) return curve[0][1]; for (let i = 1; i < curve.length; i++) if (t <= curve[i][0]) { const [a, b] = [curve[i - 1], curve[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0] || 1); } return curve[curve.length - 1][1]; };
/** Average gap between two changes over their whole length. Readings are about 15ms apart, so we allow that much shift. */
function curveGap(a, b) {
  const length = Math.max(a.curve[a.curve.length - 1][0], b.curve[b.curve.length - 1][0]); let best = Infinity;
  for (let shift = -20; shift <= 20; shift += 4) { let sum = 0; for (let k = 0; k <= 50; k++) sum += Math.abs(read(a.curve, length * k / 50) - read(b.curve, length * k / 50 + shift)); best = Math.min(best, sum / 51 / a.travel); }
  return best;
}
const TIMED = ['reveal', 'steps', 'sequence'], partsOf = (s, i) => s.type === 'sequence' ? s.steps.filter(q => i === undefined || q.i === i).flatMap(q => q.parts.map(p => ({ ...p, delay: p.delay + q.delay }))) : (s.parts || []).map(p => ({ ...p, delay: p.delay + (s.delays?.[i] ?? Math.max(...s.delays)) }));
const propsOf = (s, i) => s.type === 'steps' ? ALIAS[s.prop] || [] : [...new Set(partsOf(s, i).flatMap(p => p.frames.flatMap(f => Object.keys(f))))].flatMap(p => ALIAS[p] || []);
const lengthOf = s => s.type === 'steps' ? s.duration + s.delay : Math.max(...partsOf(s).map(p => p.duration + p.delay));
/**
 * Where a change was set off. We take the moment it became visible during the walk down and step back by the wait we filmed
 * while standing still, because a wait covers more scroll on one page than on another.
 */
function startOf(run, key, ch, change, close) {
  const t = change.t - (close && close !== change ? close.t : 0) - 12, stops = run.stops; let i = stops.length - 1; while (i > 0 && stops[i][1] > t + 9) i--;
  return (stops[i][0] + stops[i][2]) / 2;
}
/** The page-opening animation of one value, read off its own clock. */
function opened(f, run, key, ch) {
  const n = f.channels.indexOf(ch), all = (run.replay[key] || []).map(a => ({ ...a, line: a.values.map(v => v[n]) })).map(a => ({ ...a, travel: Math.max(...a.line) - Math.min(...a.line) })).filter(a => a.travel >= (FLOOR[ch] ?? 1));
  if (all.length) { const a = all.sort((x, y) => y.travel - x.travel)[0]; return { t: a.t + a.delay, travel: a.travel, curve: a.line.map((v, i) => [a.duration * i / 40, v]) }; }
  const o = run.opening.find(q => q.key === key);
  return o ? changes(o.points.map(([t, v]) => [0, t, v[n]]), FLOOR[ch] ?? 1).sort((a, b) => b.travel - a.travel)[0] : null;
}
/** The close-up of one change: the frame-by-frame recording nearest to where it started. */
function closeUp(f, run, key, ch, change) {
  const n = f.channels.indexOf(ch), shots = (run.film[key] || []).filter(q => Math.abs(q.y - change.y) <= 750).sort((a, b) => Math.abs(a.y - change.y) - Math.abs(b.y - change.y));
  for (const shot of shots) { const c = changes(shot.rows.map(([t, v]) => [0, t, v[n]]), FLOOR[ch] ?? 1).find(q => Math.sign(q.to - q.from) === Math.sign(change.to - change.from)); if (c) return c; }
  return change;
}
const track = (run, key, ch, dir = 'down') => { const seen = run[dir][key], i = seen ? seen.channels.indexOf(ch) : -1; return i < 0 ? [] : seen.rows.map(r => [r[0], r[1], r[2 + i]]); };

/** A short, readable copy of two curves, kept for scenes that fail. */
const sketch = (a, b) => [a, b].map(c => { const end = c.curve[c.curve.length - 1][0]; return Array.from({ length: 9 }, (_, k) => `${Math.round(end * k / 8)}:${+read(c.curve, end * k / 8).toFixed(2)}`).join(' '); });

const JUDGE = {
  scroll(s, f) {
    const moving = [], still = [], seen = []; let missing = 0;
    for (const { c, travel } of s.ch) for (const i of s.picks) {
      const n = f.channels.indexOf(c), a = f.liveStill[f.labels.scenes[s.id][i]] || [], b = f.boxStill[f.boxKeys[s.id][i]] || [];
      const box = f.layout.boxes[f.labels.scenes[s.id][i]], visible = a.filter(([y]) => box && y > box[1] - f.layout.vh && y < box[1] + box[3]); // what is off the screen nobody can see, and some pages leave it as it was
      const pairs = (visible.length >= 4 ? visible : a).map(([y, v]) => { const o = b.find(q => Math.abs(q[0] - y) <= 2); return o && [v[n], o[1][n]]; }).filter(Boolean);
      if (pairs.length < 4) { missing++; continue; }
      const lo = Math.min(...pairs.map(p => p[0])), hi = Math.max(...pairs.map(p => p[0])), span = hi - lo; seen.push(span / travel);
      if (span < .5 * travel) { missing++; continue; }
      for (const [x, y] of pairs) (x > lo + .02 * span && x < hi - .02 * span ? moving : still).push(Math.abs(x - y) / span);
    }
    const m = mean(moving), h = mean(still), n = moving.length + still.length;
    return { pass: n > 0 && !missing && m <= .05 && h <= .05, error: Math.max(m, h), note: `moving ${(m * 100).toFixed(1)}% still ${(h * 100).toFixed(1)}% over ${n} readings${missing ? `, ${missing} not seen moving on the live page` : ''}` };
  },

  /** Every change of every element: same shape within 5%, set off within 10% of a screen, waits within 120ms. */
  reveal(s, f) {
    const gaps = [], starts = [], waits = [], traces = [], notes = new Set(); let played = 0, unseen = 0;
    const other = new Set(f.scenes.filter(o => o.type === 'scroll').flatMap(o => o.items.flatMap(i => o.ch.filter(c => !c.snap).map(c => i.key + c.c)))), opens = [];
    s.items.forEach((item, i) => {
      const lk = f.labels.scenes[s.id][i], bk = f.boxKeys[s.id][i]; let any = false, moved = false;
      for (const ch of propsOf(s, i)) {
        if (other.has(lk + ch)) continue;
        if (s.trigger === 'load') {
          const a = opened(f, f.liveRun, lk, ch), b = opened(f, f.boxRun, bk, ch); if (!a) continue; any = true; if (!b) { gaps.push(1); continue; } moved = true; opens.push(a.t - b.t); gaps.push(Math.min(1, curveGap(a, b))); traces.push([ch, ...sketch(a, b)]); continue;
        }
        const n = f.channels.indexOf(ch), floor = FLOOR[ch] ?? 1, span = q => Math.max(...q.rows.map(r => r[1][n])) - Math.min(...q.rows.map(r => r[1][n]));
        const shot = (f.liveRun.film[lk] || []).filter(q => span(q) >= floor).sort((a, b) => span(b) - span(a))[0]; if (!shot) continue; any = true;
        
        // A trigger a few pixels off can put the move in the next shot. Where it starts is judged below, so here we compare the move itself.
        const mine = (f.boxRun.film[bk] || []).filter(q => span(q) >= floor).sort((a, b) => Math.abs(a.y - shot.y) - Math.abs(b.y - shot.y))[0], list = q => changes(q.rows.map(([t, v]) => [0, t, v[n]]), floor), A = list(shot), B = mine ? list(mine) : [];
        if (!B.length) { gaps.push(1); notes.add('did not play on the boxes page'); continue; }
        moved = true;
        A.forEach((x, k) => { const z = B[k]; if (!z) { gaps.push(1); return; } gaps.push(Math.min(1, curveGap(x, z))); waits.push(Math.abs(x.t - z.t)); traces.push([ch, ...sketch(x, z)]); });
        if (B.length > A.length) { gaps.push(1); notes.add('moves more often than the live page'); }
        const from = (run, key, c) => { const first = changes(track(run, key, ch), floor).find(q => Math.sign(q.to - q.from) === Math.sign(c.to - c.from)); return first && startOf(run, key, ch, first, c); }, ya = from(f.liveRun, lk, A[0]), yb = from(f.boxRun, bk, B[0]);
        if (ya !== undefined && yb !== undefined) starts.push(Math.abs(ya - yb) / f.layout.vh); else if (ya !== undefined) starts.push(1);
      }
      if (!any) unseen++; if (moved) played++;
    });
    if (!gaps.length) return f.plain ? { pass: false, error: 1, note: 'never seen playing on the live page' } : { skip: true, note: 'already done before scrolling on this version' };
    let replays = true;
    if (s.replay && f.plain && s.trigger !== 'load') { replays = s.items.some((_, i) => propsOf(s, i).some(ch => changes(track(f.boxRun, f.boxKeys[s.id][i], ch, 'up'), FLOOR[ch] ?? 1).length)); if (!replays) notes.add('does not replay'); }
    if (opens.length > 1) { const mid = [...opens].sort((a, b) => a - b)[opens.length >> 1]; waits.push(...opens.map(q => Math.abs(q - mid))); }
    const e = mean(gaps), st = starts.length ? Math.max(...starts) : 0;
    const wait = waits.length ? Math.round(mean(waits)) : 0; if (wait > 120) notes.add(`waits ${wait}ms too long or short`);
    const pass = e <= .05 && st <= .1 && wait <= 120 && replays && !(f.plain && unseen);
    return { pass, error: e, ...(pass ? {} : { traces: traces.slice(0, 6) }), note: `curve ${(e * 100).toFixed(1)}%, start off by ${(st * 100).toFixed(0)}% of a screen, waits ${wait}ms, ${played} of ${s.items.length} played${[...notes].map(n => ', ' + n).join('')}${unseen ? `, ${unseen} not seen live` : ''}` };
  },

  steps(s, f) {
    const props = propsOf(s), gaps = [], starts = [], traces = []; let wrong = 0;
    s.items.forEach((_, i) => { for (const ch of props) {
      const a = changes(track(f.liveRun, f.labels.scenes[s.id][i], ch), FLOOR[ch] ?? 1), b = changes(track(f.boxRun, f.boxKeys[s.id][i], ch), FLOOR[ch] ?? 1);
      if (a.length !== b.length) { wrong++; traces.push([i, ch, ...[a, b].map(l => l.map(q => `${q.y}: ${q.from}>${q.to}`).join(', '))]); continue; }
      a.forEach((x, k) => { gaps.push(Math.min(1, curveGap(closeUp(f, f.liveRun, f.labels.scenes[s.id][i], ch, x), closeUp(f, f.boxRun, f.boxKeys[s.id][i], ch, b[k])))); starts.push(Math.abs(startOf(f.liveRun, f.labels.scenes[s.id][i], ch, x) - startOf(f.boxRun, f.boxKeys[s.id][i], ch, b[k])) / f.layout.vh); });
    } });
    const e = gaps.length ? mean(gaps) : 1, st = starts.length ? Math.max(...starts) : 1;
    return { pass: !wrong && e <= .05 && st <= .1, error: e, traces, note: `curve ${(e * 100).toFixed(1)}%, switches off by ${(st * 100).toFixed(0)}% of a screen, ${gaps.length} changes compared${wrong ? `, ${wrong} with a different number of switches` : ''}` };
  },

  pin(s, f) {
    const col = s.edge === 'bottom' ? 2 : 1, hold = (run, key) => {
      const rows = run.bars.find(b => b.key === key)?.rows; if (!rows) return null; let best = [0, 0, 0];
      for (let i = 0; i < rows.length;) { let j = i; while (j + 1 < rows.length && Math.abs(rows[j + 1][col] - rows[i][col]) <= 2) j++; if (rows[j][0] - rows[i][0] > best[1] - best[0]) best = [rows[i][0], rows[j][0], rows[i][col]]; i = Math.max(i + 1, j); }
      return best;
    };
    const a = hold(f.liveRun, f.labels.scenes[s.id][0]), b = hold(f.boxRun, f.boxKeys[s.id][0]); if (!a || !b) return { pass: false, error: 1, note: `not found on the ${a ? 'boxes' : 'live'} page` };
    const offset = Math.abs(a[2] - b[2]) / f.layout.vh, length = Math.abs((a[1] - a[0]) - (b[1] - b[0])) / Math.max(1, a[1] - a[0]);
    return { pass: offset <= .05 && length <= .05, error: Math.max(offset, length), note: `live ${a[0]}-${a[1]} at ${a[2]}px, boxes ${b[0]}-${b[1]} at ${b[2]}px` };
  },
};
JUDGE.bar = JUDGE.pin; JUDGE.sequence = JUDGE.reveal;
