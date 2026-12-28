// Runs every measuring pass for one screen size and returns its scenes.
import { openPage } from './browser.js';
import * as passes from './page/passes.js';
import { classify, unmaskSnaps, laggards, buildScenes, scriptChange } from './scenes.js';
import { level, ramps } from './curves.js';
import { settleClashes } from './clash.js';
import { referee } from './referee.js';
import { keepParts, sortOut } from './scope.js';
import { beat, joinDemos, demoFrames } from './demos.js';

const STEP = 180;        // pixels between stops on the first, coarse pass
const TRACK = 20;       // pixels between readings where something is active
// At one speed, "waits 300ms" and "starts 180px later" look the same. Each version is walked at its own speed, so only the true one fits all three.
const PACE = { base: 1, tall: 2, long: 1.6, fresh: 1.6 };
const GROW = .2;         // every section 20% taller, to test our rules

/**
 * `first` is a page that is already open. `meanwhile` starts other work once the first pass is done.
 * `gate` keeps the number of open pages down, and `freed` says that the first page is no longer needed.
 */
export async function scanMotion(...given) {
  const plan = {}; plan.known = new Promise((ready, failed) => { Object.assign(plan, { ready, failed }); }); plan.known.catch(() => {});
  try { return await measure(plan, ...given); } catch (e) { plan.failed(e); throw e; } // nobody may keep waiting for a plan that will not come
}
async function measure(plan, browser, url, view, first, { gate, shelf, tell = () => {}, meanwhile = () => {}, freed = () => {}, warn = () => {} }) {
  const { page } = first, taller = Math.round(view.height * .2), times = {}, begun = Date.now(), mark = (name, cost) => { times[name] = +((Date.now() - begun) / 1000).toFixed(1); tell('stage', { view: view.name, name, at: times[name], cost }); };
  // The same page three ways: as it is, on a taller screen, and with every section 20% taller. The fourth visit is for the referee only. The rules never see it.
  // They are opened while the first pass is still walking, because loading them is what takes longest. Their clocks stand still until we know what to look for.
  const shapes = { base: view, tall: { ...view, height: view.height + taller }, long: view, fresh: view }, runs = {}, calm = {};
  const visits = Object.fromEntries(Object.keys(shapes).map(name => [name, visit(name)])); Object.values(visits).forEach(v => v.catch(() => {})); // looked at below
  const coarse = await page.evaluate(passes.coarse, { step: STEP, budget: 15000 }); mark('coarse');
  const opening = await page.evaluate(passes.opening), sections = await page.evaluate(passes.sections);
  coarse.warnings.forEach(w => warn(w.what, w.error));
  tell('found', { view: view.name, movers: coarse.movers.length, sections: sections.length });
  meanwhile(coarse, sections);

  const at = Object.fromEntries(coarse.channels.map(([n], i) => [n, i]));
  const movers = coarse.movers.map(m => ({ ...m, at, classes: classify(m, coarse.channels) })).filter(m => m.classes.length && m.key !== null);
  dropInherited(movers);
  // Something that had already played by the time we first saw it is known only from its declared animation. The referee needs readings of it too.
  const keys = movers.map(m => m.key), more = [...new Set(coarse.animations.filter(a => a.shown && a.dir !== 'load').map(a => a.key))].filter(k => !keys.includes(k)), active = activeRanges(coarse, movers, view);

  const ranges = {
    base: active, fresh: active,
    tall: active.map(([a, b, s]) => [a - taller - TRACK, b + TRACK, Math.max(s, TRACK)]),
    long: active.map(([a, b, s]) => [a + grown(a) - TRACK, b + grown(b + view.height) + TRACK, Math.max(s, TRACK)]),
  };
  function grown(y) { return sections.reduce((sum, q) => sum + (q.box[1] + q.box[3] <= y ? Math.round(q.box[3] * GROW) : 0), 0); }
  // A page whose opening never ends, because a demo keeps playing, is only watched as long as its real opening lasted.
  const own = ownMotion(coarse), settledAt = Math.min(5500, Math.max(2500, 900 + Math.max(0, ...coarse.animations.filter(a => a.dir === 'load' && !own(a)).map(a => a.t + a.delay + a.duration), ...opening.filter(o => o.points.length < 120 && !own(o)).map(o => o.points[o.points.length - 1][0]))));
  const back = returning(coarse, movers);
  const standing = standStill(page, view, coarse, movers).catch(e => { warn('standing still', e.message); return []; }).finally(() => mark('idle'));
  plan.ready();
  await Promise.all(Object.entries(visits).map(([name, v]) => v.catch(async e => {
    warn(`visit "${name}"`, e.message);
    if (name !== 'base' && name !== 'fresh') return; // a scene can still be proven at the same size, it just cannot be called height-resilient
    await visit(name).catch(again => { if (name === 'fresh') return warn('visit "fresh"', again.message); markBase(null); throw again; });
  })));
  if (runs.long && runs.long.grew < 40) delete runs.long;
  for (const m of movers) if (calm.base?.[m.key]) m.lag = lagTime(coarse, m);
  for (const kind of ['cookies', 'filled']) for (const c of runs.base[kind]) if (!coarse[kind].some(q => q.key === c.key)) coarse[kind].push(c); // some notices only come later

  const recorded = { view, coarse, opening, sections, movers, runs, calm, demos: joinDemos([...await standing, ...coarse.demos, ...coarse.swapped]) }; tell('recorded', recorded);
  const decided = await decide({ browser, url, recorded, warn, mark });
  times.walks = Object.fromEntries(Object.entries(runs).map(([k, r]) => [k, r.cost]));
  // How the referee's visit walked. `check` walks the live page the same way again.
  const walk = { ...pathOf('fresh'), back: back.length ? back : null, settled: settledAt, calmStops: runs.fresh?.calmStops ?? null };
  return { ...recorded, ...decided, walk, times };
  function pathOf(name) { const pace = PACE[name]; return { step: TRACK * pace, ranges: [[0, 400, TRACK], ...ranges[name]].map(([a, b, step]) => [a, b, Math.round(step * pace)]) }; }

  // One slow walk down the page. Everything it needs to know is ready once the plan is.
  function visit(name) { return gate(async () => {
    const start = Date.now(), open = await openPage(browser, url, shapes[name], { clock: true, shelf, opening: name === 'long' ? 1200 : 5500 }), opened = Date.now() - start;
    try {
      await plan.known; let grew = null;
      if (name !== 'long') await open.page.evaluate(ms => { window.__webmold.opening.limit = ms; }, settledAt);
      else { await open.page.evaluate(() => window.__webmold.opened); grew = await stretch(open.page, { keys: sections.map(q => q.key), amounts: [GROW] }); }
      const pace = PACE[name];
      const walking = open.page.evaluate(passes.track, { halfway: name === 'base', keys, more, barKeys: coarse.barKeys, ...pathOf(name), back: name === 'base' || (name === 'fresh' && back.length) ? back : null, fine: name !== 'base' });
      // The other visits wait for one answer from this one, so it is given as soon as the way down is done, with the help of the first page.
      walking.catch(() => {}); // awaited below
      if (name === 'base') { const seen = await Promise.race([open.page.evaluate(passes.halfway), walking]); await standing; await checkDoubtful(page, seen, movers.filter(m => !own(m))); unmaskSnaps(seen, movers, coarse.channels); markBase(seen); freed(); }
      const run = await walking; if (grew !== null) run.grew = grew; run.blur = TRACK * (pace - 1) / 2 + (pace > 1 ? TRACK / 2 : 0);
      run.warnings.forEach(w => warn(w.what, w.error));
      run.opening = await open.page.evaluate(passes.opening);
      const slow = laggards(movers, await baseReady());
      if (name === 'base') { await refine(open.page, run, movers.filter(m => !slow.has(m.key))); }
      if (name === 'fresh') run.replay = await open.page.evaluate(passes.replay, { keys: [...new Set(coarse.animations.filter(a => a.dir === 'load').map(a => a.key))] });
      // Motion that trails behind by a script needs time at every stop. A transition says itself when it is over.
      for (const eased of [false, true]) {
        const list = movers.filter(m => slow.has(m.key) && m.classes.some(c => c.eased) === eased); if (!list.length) continue;
        const [still, stops] = await settleRamps(open.page, run, list, (name === 'base' ? 60 : 36) * (eased ? 3 : 1), eased);
        calm[name] = { ...calm[name], ...still }; run.calmStops = [...(run.calmStops || []), ...stops].sort((a, b) => a.y - b.y);
      }
      run.cost = { open: opened, ...run.cost, stops: run.stops.length, all: Date.now() - start }; runs[name] = run; mark(name, run.cost);
    } finally { await open.close(); }
  }); }

  // Whether an element lags is decided once, on the normal page, and shared with the other two runs.
  function baseReady() { return (baseReady.promise ??= new Promise(done => { baseReady.done = done; })).then(run => { if (!run) throw new Error('the normal page could not be read'); return run; }); }
  function markBase(run) { baseReady().catch(() => {}); baseReady.done(run); }
}

/** From recordings to judged scenes. Needs no visit to the site, so the same recording can be judged again after a change. */
export async function decide({ browser, url, recorded, warn = () => {}, mark = () => {} }) {
  const { view, coarse, opening, sections, movers, runs, calm, demos } = recorded, { fresh, ...seen } = runs, ordered = Object.fromEntries(['base', 'tall', 'long'].filter(k => seen[k]).map(k => [k, seen[k]]));
  const built = buildScenes({ view, coarse, movers, opening, runs: ordered, calm, sections, demos });
  // First what version 1 promises, then the referee. Nobody else can call a scene proven.
  const frames = demoFrames(demos), cards = ordered.base.cards, scoped = sortOut(built, { demos, frames, coarse, visits: [coarse, ...Object.values(ordered)], cookies: coarse.cookies, cards, view });
  const { scenes: tries, lost } = settleClashes(scoped.scenes), scenes = [], review = [...scoped.review, ...lost].map(s => ({ ...s, proof: { proven: false, height_resilient: false, error: 1, reason: s.reason } }));
  const visits = Object.fromEntries(Object.entries({ fresh, tall: runs.tall, long: runs.long }).filter(q => q[1]).map(([k, r]) => [k, { ...r, calm: calm[k] }]));
  const verdicts = await referee({ browser, url, view, sections, scenes: tries, visits, channels: coarse.channels.map(c => c[0]), warn }); mark('referee');
  // One bad part does not sink the others. It leaves the scene and counts as a failed scene of its own.
  for (const s of tries) {
    const { bad = [], ...proof } = verdicts[s.id], out = new Set(bad.map(b => b.i));
    if (proof.proven) scenes.push({ ...keepParts(s, i => !out.has(i)), proof }); else review.push({ ...s, proof, reason: proof.reason });
    for (const b of bad) review.push({ ...keepParts(s, i => i === b.i), id: `${s.id}.${b.i + 1}`, reason: b.reason, proof: { proven: false, height_resilient: false, error: b.error, reason: b.reason } });
  }
  return { scenes, review, left: scoped.left, cards, dropped: [...built.dropped, ...(recorded.coarse.brief ?? []).filter(b => !built.dropped.some(d => d.key === b.key))], frames, runs: ordered };
}

/** Where on the page anything happens, from the coarse pass: [from, to, step]. The slow walk hurries through the rest. */
function activeRanges(coarse, movers, view) {
  const out = [];
  for (const m of movers) for (const c of m.classes) {
    const n = m.at[c.ch], rows = [...m.down, ...m.up].sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i][1][n] - rows[i - 1][1][n]) > .012 * (c.drift || c.travel)) out.push([rows[i - 1][0] - TRACK, rows[i][0] + TRACK, c.kind === 'linked' ? TRACK / 2 : TRACK]);
  }
  const own = ownMotion(coarse);
  for (const a of coarse.animations) if (a.dir === 'down' && !own(a)) out.push([a.from - TRACK, a.y + TRACK, TRACK]);
  // Motion that waited on a timer was set off earlier, most likely when the block around it came into view.
  for (const top of new Set(coarse.animations.filter(a => a.home && !own(a)).map(a => a.home[1]))) out.push([Math.max(0, top - view.height - TRACK), Math.max(0, top - view.height * .3), TRACK * 2]);
  // Something that starts or stops holding its place, appears or disappears.
  for (const b of coarse.bars) for (let i = 2; i < b.rows.length; i++) {
    const [p, q, r] = [b.rows[i - 2], b.rows[i - 1], b.rows[i]], holds = (x, y) => Math.abs(y[1] - x[1]) <= 2 || Math.abs(y[2] - x[2]) <= 2;
    if (holds(p, q) !== holds(q, r) || q[3] !== r[3]) out.push([p[0] - TRACK, r[0] + TRACK, TRACK]);
  }
  // Overlapping stretches become one, keeping the smallest step.
  const merged = []; for (const r of out.sort((a, b) => a[0] - b[0])) { const last = merged[merged.length - 1]; if (last && r[0] <= last[1] && r[2] === last[2]) last[1] = Math.max(last[1], r[1]); else merged.push([...r]); }
  return merged;
}

/** Straight stretches need few readings, bends need many. Reads again close to every spot where the speed changes or reverses. */
async function refine(page, run, movers) {
  const stops = new Map();
  for (const m of movers) for (const c of m.classes.filter(q => q.kind === 'linked')) {
    const seen = run.down[m.key], i = seen?.channels.indexOf(c.ch) ?? -1; if (i < 0) continue;
    for (const r of ramps(level(seen.rows.map(q => [q[0], q[2 + i]]), c.snap), c.travel)) for (const [p] of r.keys) for (const d of [-7, -3, 3, 7]) { const y = Math.round(r.y0 + (r.y1 - r.y0) * p + d); if (y < 0 || y > run.end) continue; if (!stops.has(y)) stops.set(y, new Set()); stops.get(y).add(m.key); }
  }
  const list = [...stops].sort((a, b) => a[0] - b[0]).filter((_, i, all) => all.length <= 220 || i % Math.ceil(all.length / 220) === 0).map(([y, k]) => ({ y, keys: [...k] })); if (!list.length) return;
  const extra = await page.evaluate(passes.settle, { stops: list.map(s => ({ ...s, quiet: SOFT })) });
  for (const m of movers) { const seen = run.down[m.key]; if (!extra[m.key] || !seen) continue; seen.extra = extra[m.key].map(([y, v]) => [y, ...seen.channels.map(c => v[m.at[c]])]); }
}

/** Is it inside something already known to run by itself? */
function ownMotion(coarse) {
  const starts = new Map(); for (const a of coarse.animations) starts.set(a.key, [...(starts.get(a.key) || []), a.t]);
  const playing = [...coarse.demos, ...coarse.loops, ...[...starts].filter(([, t]) => beat([...new Set(t)], 4)).map(([key]) => ({ key }))].map(d => d.key); return a => playing.some(k => a.key === k || a.key?.startsWith(k + '>')); }

/** Where something plays again on the way back up. The walk up hurries through the rest. */
function returning(coarse, movers) {
  const own = ownMotion(coarse), out = coarse.animations.filter(a => a.dir === 'up' && !a.endless && !own(a)).map(a => [a.y - TRACK, a.from + TRACK, TRACK * 1.5]);
  for (const m of movers) for (const c of m.classes.filter(q => q.kind === 'toggle')) { const n = m.at[c.ch], rows = [...m.up].sort((a, b) => a[0] - b[0]); for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i][1][n] - rows[i - 1][1][n]) > .05 * c.travel) out.push([rows[i - 1][0] - TRACK, rows[i][0] + TRACK, TRACK * 1.5]); }
  return out.sort((a, b) => a[0] - b[0]);
}

/** With the scroll frozen, which parts keep changing? Only looks where something seemed to be set off by the scroll. */
async function standStill(page, view, coarse, movers) {
  const known = [...coarse.demos, ...coarse.loops].map(d => d.key), inKnown = m => known.some(k => m.key === k || m.key?.startsWith(k + '>'));
  const timed = [...movers.filter(m => m.classes.some(c => c.kind !== 'linked')), ...coarse.animations.filter(a => a.dir !== 'load')].filter(m => !inKnown(m) && m.box[3] < view.height * 1.5);
  return timed.length ? page.evaluate(passes.idle, { keys: [...new Set(timed.map(m => m.key))].slice(0, 400) }) : [];
}
/** Text color passes down to children. Keep the change on the outermost element only. */
function dropInherited(movers) {
  const ink = c => c.ch.startsWith('ink'), colored = movers.filter(m => m.classes.some(ink)).map(m => m.key);
  for (const m of movers) if (colored.some(k => m.key.startsWith(k + '>'))) m.classes = m.classes.filter(c => !ink(c));
}

const GRID = 15, FINE = 5; // how close together the stops for settled readings may be, in pixels. Fine: for words that light up within twenty
const SOFT = 90; // a script hears of the scroll, tells the part, and the part starts its transition: that takes up to three frames

/**
 * A short change can look the same whether the scroll drives it or merely sets it off. So we stop every few pixels inside it and let
 * everything finish: if it stays partway there, the scroll drives it. Something on a timer is always done by then.
 * Many sites soften such motion with a short transition, so that every bit of scroll starts a new one. Those are asked too.
 */
async function checkDoubtful(page, run, movers) {
  const declared = new Map(), asked = [], families = new Map(), MOST = 90, EARLY = 60;
  for (const a of run.animations) if (a.dir === 'down' && !a.scrollDriven && !a.endless) declared.set(a.key, [...(declared.get(a.key) || []), a]);
  const pace = key => String([...new Set((declared.get(key) ?? []).map(a => a.duration + a.easing))]);
  for (const m of movers) for (const c of m.classes.filter(q => q.kind !== 'linked')) {
    const list = declared.get(m.key) ?? [], starts = new Set(list.map(a => a.y)); if (!run.down[m.key] || starts.size === 1) continue; // a reveal is declared once, and that settles it
    const change = scriptChange(run.down[m.key], c); if (!change || change.end - change.before > run.vh) continue;
    const told = steered(list, change);
    if (told) { const id = [m.parent, c.ch, pace(m.key)].join(); families.set(id, [...(families.get(id) || []), { m, c, change, eased: true, grid: FINE, a: told[0] - EARLY, b: told.at(-1) + FINE }]); }
    else if (change.end - change.before >= 30) asked.push({ m, c, change, eased: starts.size > 1, grid: GRID, a: change.before, b: change.end });
  }
  // The words of a headline are all told in the same way, so three of them can answer for the rest.
  for (const [id, all] of families) { const three = [...new Set([all[0], all[all.length >> 1], all.at(-1)])]; families.set(id, three); asked.push(...three); }
  if (!asked.length) return;
  const stops = grid => { const at = new Set(); for (const q of asked) if (q.grid === grid) for (let y = Math.ceil(q.a / grid) * grid, each = Math.max(grid, Math.ceil((q.b - q.a) / 15 / grid) * grid); y < q.b; y += each) if (y >= 0) at.add(y); return [...at].filter((_, i, all) => i % Math.ceil(all.length / MOST) === 0); };
  const list = [...new Set([...stops(FINE), ...stops(GRID)])].sort((a, b) => a - b).map(y => ({ y, quiet: SOFT, ends: asked.every(q => q.eased), keys: [...new Set(asked.filter(q => y > q.a - GRID && y < q.b + GRID).map(q => q.m.key))] }));
  const seen = await page.evaluate(passes.settle, { stops: list });
  for (const q of asked) {
    const { m, c, change, eased, grid } = q, rows = seen[m.key] || [], share = rows.map(([, v]) => (v[m.at[c.ch]] - change.from) / (change.to - change.from));
    if (share.filter(p => p > .08 && p < .92).length < (grid === FINE ? 1 : 2) || share.some((p, i) => i && p < share[i - 1] - .05)) continue;
    const from = share.findLastIndex(p => p < .08), to = share.findIndex(p => p > .92); q.span = from >= 0 && to > from ? rows[to][0] - rows[from][0] : 1e4; // how much scroll the whole move takes
    Object.assign(c, { kind: 'linked', eased });
  }
  for (const three of families.values()) {
    const yes = three.filter(q => q.span); if (yes.length <= three.length / 2) continue;
    const { m: { key, parent }, c: { ch } } = yes[0], span = Math.min(...yes.map(q => q.span));
    for (const m of movers) if (m.parent === parent && pace(m.key) === pace(key)) for (const c of m.classes) if (c.ch === ch) Object.assign(c, { kind: 'linked', eased: true, span });
  }
}

/** Where a transition was started again and again within a few pixels, each time with a goal further along: something is telling the part, bit by bit, how far to go. A list on a timer goes back as well. */
function steered(list, { before, end }) {
  const near = list.filter(a => a.y > before - TRACK && a.y < end + TRACK && a.frames).sort((a, b) => a.t - b.t), numbers = v => (String(v).match(/-?[\d.]+/g) || []).map(Number);
  const way = (p, q) => { const k = q.findIndex((n, i) => n !== p[i]); return k < 0 ? 0 : Math.sign(q[k] - p[k]); };
  const further = p => { const goals = [near[0].frames[0][p], ...near.map(a => a.frames.at(-1)[p])].filter(v => v !== undefined).map(numbers), ways = goals.slice(1).map((g, i) => way(goals[i], g)).filter(Boolean); return ways.length > 1 && new Set(ways).size === 1; };
  return near.length > 1 && Object.keys(near[0].frames.at(-1)).some(p => p !== 'offset' && p !== 'easing' && further(p)) ? near.map(a => a.y).sort((a, b) => a - b) : null;
}

/** Motion that trails behind the scroll is measured again, waiting at each stop. */
async function settleRamps(page, run, movers, most, eased) {
  // A softened move is seen late by the walk. When its first transition was set off, it had only just begun.
  const begun = (key, r) => Math.min(r.y0, ...run.animations.filter(a => eased && a.key === key && a.dir === 'down' && !a.endless && a.y > r.y0 - 300 && a.y < r.y1).map(a => a.y));
  const spans = movers.flatMap(m => m.classes.filter(c => c.kind === 'linked').flatMap(c => {
    const seen = run.down[m.key], i = seen?.channels.indexOf(c.ch) ?? -1;
    return i < 0 ? [] : ramps(level(seen.rows.map(r => [r[0], r[2 + i]]), c.snap), c.travel).map(r => ({ key: m.key, a: Math.max(0, begun(m.key, r) - 60), b: Math.min(run.end, r.y1 + 30), long: c.span ?? Math.max(0, r.y1 - r.y0 - 90) }));
  })); // the walk sees a softened move up to 90px longer than it is
  // One set of stops serves everything that moves there. Two readings on the way are the least that tells where a word sets out and arrives.
  const stretches = []; for (const s of spans.sort((p, q) => p.a - q.a)) { const last = stretches.at(-1); if (last && s.a <= last.b) { last.b = Math.max(last.b, s.b); last.long = Math.min(last.long, s.long); } else stretches.push({ ...s }); }
  const wish = s => eased ? Math.max(s.long / 5, Math.min(s.long / 2.5, 7)) : Math.max(GRID, s.long / 5), all = stretches.reduce((n, s) => n + (s.b - s.a) / wish(s) + 1, 0), stops = new Set();
  for (const s of stretches) { const n = Math.max(5, Math.ceil((s.b - s.a) / wish(s) * Math.min(1, most / all))); for (let i = 0; i <= n; i++) stops.add(Math.round(s.a + (s.b - s.a) * i / n)); }
  // Whatever is on its way at a stop is read there, no matter which part asked for the stop.
  const list = [...stops].sort((a, b) => a - b).map(y => ({ y, quiet: eased ? SOFT : 160, ends: eased, keys: [...new Set(spans.filter(s => y >= s.a - 15 && y <= s.b + 15).map(s => s.key))] }));
  return [await page.evaluate(passes.settle, { stops: list }), list];
}

/** Makes sections taller and lets the page measure itself again. Scripts on a phone only do that when the window gets wider or narrower, because a phone's address bar changes the height all the time. */
export async function stretch(page, how) {
  const grew = await page.evaluate(passes.stretch, how), size = page.viewportSize(), pass = ms => page.evaluate(n => window.__webmold.wait(n, 33), ms);
  if (size.width < 768) { for (const width of [size.width + 1, size.width]) { await page.setViewportSize({ ...size, width }); await pass(100); } await pass(600); }
  return grew;
}

/** Roughly how long the motion takes to catch up after the scroll stops, in milliseconds. */
function lagTime(coarse, mover) {
  const i = coarse.movers.findIndex(m => m.key === mover.key), c = mover.classes.find(q => q.kind === 'linked'); if (i < 0 || !c) return 0;
  const n = mover.at[c.ch], times = coarse.series.filter(s => s.i === i).map(s => {
    const a = s.points[0][1][n], z = s.points[s.points.length - 1][1][n]; if (Math.abs(z - a) < .05 * c.travel) return null;
    return s.points.find(p => Math.abs(p[1][n] - a) >= .9 * Math.abs(z - a))?.[0];
  }).filter(Boolean).sort((a, b) => a - b);
  return times.length ? Math.round(times[times.length >> 1]) : 0;
}
