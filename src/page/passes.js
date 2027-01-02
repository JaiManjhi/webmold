// The passes that drive the probe. Each function runs inside the page, so it can only use window.__webmold.

/** Pass 1: stop every `step` pixels, wait for things to settle, and find everything that moves. */
export async function coarse({ step, budget }) {
  const W = window.__webmold, real = window.__clock?.real.now ?? (() => performance.now()), begun = real();
  // How long it takes is counted in frames of 10ms, so a busy computer finds the same stops as a free one. Only a very slow page is judged by the real clock.
  const work = () => Math.max((window.__clock?.ticks ?? 0) * 10, (real() - begun) * (window.__clock ? .35 : 1));
  await W.opened; await W.calm(2500); W.opening.done = true;
  await W.go(0); await W.go(1); await W.go(0);
  W.samples.clear(); W.series.length = 0;

  // Heavy pages take longer at each stop, so the stops move further apart to stay on time.
  let cut = null, stride = step; const down = work(), ys = [], stops = [];
  for (let y = 0; ; y = Math.min(W.scrollEnd(), y + stride)) {
    ys.push(await W.go(y)); stops.push([W.place.y, Math.round(W.place.t), W.place.from]);
    const spent = work() - down, each = spent / ys.length;
    if (y >= W.scrollEnd()) break;
    while (stride < innerHeight * .55 && (W.scrollEnd() - y) / stride * each > budget - spent) stride = Math.ceil(stride * 1.15);
    if (spent > budget * 1.7) { cut = y; break; }
  }

  const phases = { down: work() - down }; const spread = (rows, i) => { let lo = Infinity, hi = -Infinity; for (const [, v] of rows) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); } return hi - lo; };
  const moves = rows => rows.length > 1 && W.FLOOR.some((min, i) => spread(rows, i) >= min);
  const movers = [...W.samples].filter(([el, s]) => !W.looping.has(el) && !W.inBlock(el) && el.isConnected && W.hasArea(el) && moves(s.down)).map(([el]) => el), gone = new Map();
  const pseudo = W.pseudos.filter(p => p.el.isConnected && moves(p.down));

  // Going back up only where something changed tells one-time motion from motion tied to the scroll.
  const hot = new Set();
  for (const rows of [...movers.map(el => W.samples.get(el).down), ...pseudo.map(p => p.down)]) {
    for (let i = 1; i < rows.length; i++) if (W.FLOOR.some((min, c) => Math.abs(rows[i][1][c] - rows[i - 1][1][c]) > min * .1)) hot.add(rows[i][0]).add(rows[i - 1][0]);
  }
  const back = work(); W.forgetNear();
  for (let i = ys.length - 1; i > 0; i--) {
    const u = Math.round((ys[i] + ys[i - 1]) / 2); if (![...hot].some(h => Math.abs(h - u) <= 3.2 * stride)) continue;
    await W.go(u, { only: movers, dir: 'up' });
    if (work() - back > budget * .5) break;
  }
  if ([...hot].some(h => h <= step)) await W.go(0, { only: movers, dir: 'up' }); // the very top matters: headers often change there
  W.jump(0); await W.wait(200, 33); phases.up = work() - back;
  // Elements the page has since deleted still count if they moved while they were there.
  for (const [el, s] of W.samples) if (!el.isConnected && !W.looping.has(el) && s.key !== null && s.box[2] * s.box[3] > 0 && !gone.has(s.key) && moves(s.down)) gone.set(s.key, { key: s.key, name: W.name(el), parent: s.key.split('>').slice(0, -1).join('>'), box: s.box, look: {}, down: s.down, up: s.up });

  const index = new Map(movers.map((el, i) => [el, i]));
  const rows = list => list.map(([at, v]) => [at, W.round(v)]);
  const look = el => { // the fixed settings a moving element needs to move the same way
    const s = getComputedStyle(el), [x, y] = W.numbers(s.transformOrigin), w = W.box(el)[2] || 1, h = W.tall(el) || 1, up = el.parentElement ? getComputedStyle(el.parentElement).perspective : 'none'; // the page may have deleted it by now
    const origin = [x / w, y / h].map(q => Math.round(q * 100)), clip = W.clips.get(el); let n = 0;
    return { ...(origin.join() !== '50,50' && Number.isFinite(origin[0] + origin[1]) ? { origin: origin.map(q => q + '%').join(' ') } : {}), ...(up !== 'none' ? { perspective: parseFloat(up) } : {}), ...(clip ? { clip: clip.replace(/-?\d*\.?\d+(?:e-?\d+)?/g, q => n++ < 4 ? '#' : q) } : {}) };
  };
  const loops = [];
  for (const [el] of [...W.looping].slice(0, 400)) {
    if (!el.isConnected || [...W.looping.keys()].some(o => o !== el && o.contains(el))) continue;
    loops.push(el);
  }
  const loopRows = [], looped = real();
  for (const el of loops.slice(0, 24)) {
    const b = W.box(el); W.jump(Math.max(0, b[1] - innerHeight / 3)); await W.wait(100, 33);
    const a = W.read(el), t0 = performance.now(); await W.wait(400, 100);
    if (!el.isConnected) continue; // deleted while we watched
    const z = W.read(el), seconds = (performance.now() - t0) / 1000;
    const speed = {}; W.CHANNELS.forEach(([n], i) => { if (Math.abs(z[i] - a[i]) > .05) speed[n] = +((z[i] - a[i]) / seconds).toFixed(1); });
    loopRows.push({ key: W.key(el), name: W.name(el), parent: W.key(el.parentElement), box: b, speed });
  }
  // Content that is deleted and made anew while the page stands still: a new element at an old address, on a timer.
  function swapped() {
    const seen = new Map(), out = new Map(); for (const a of W.animations) if (a.key && !a.pseudo) seen.set(a.key, [...(seen.get(a.key) || []), a]);
    for (const [key, list] of seen) if (new Set(list.map(a => a.id)).size > 1 && list.some(a => a.wait > 60)) { const el = W.find(key.split('>').slice(0, -1).join('>')); if (!el || el === document.body) continue; const top = W.frameOf(el); out.set(key, { key, name: list[0].name, box: list[0].box, parts: 1, swapped: true, frame: { key: W.key(top), name: W.name(top), box: W.box(top) } }); }
    return [...out.values()];
  }
  W.jump(0); W.rename(); phases.loops = real() - looped;
  return {
    phases,
    channels: W.CHANNELS.map(([n, , , floor]) => [n, floor]), barKeys: [...W.bars].filter(([el, r]) => el.isConnected && r.some(q => q[3])).map(([el]) => W.key(el)),
    end: W.scrollEnd(), cut, seconds: (real() - begun) / 1000, ys, stops, stride, elements: document.body.querySelectorAll('*').length,
    movers: [...movers.map(el => ({ key: W.key(el), name: W.name(el), parent: W.key(el.parentElement || el), box: W.box(el), look: look(el), down: rows(W.samples.get(el).down), up: rows(W.samples.get(el).up) })), ...[...gone.values()].filter(g => !movers.some(el => W.key(el) === g.key)).map(g => ({ ...g, down: rows(g.down), up: rows(g.up) }))],
    pseudo: pseudo.filter(p => p.el.isConnected).map(p => ({ key: W.key(p.el), name: W.name(p.el) + p.pseudo, box: W.box(p.el), down: rows(p.down), up: rows(p.up) })),
    series: W.series.filter(s => index.has(s.el)).map(s => ({ i: index.get(s.el), y: s.y, dir: s.dir, t: s.t, points: s.points.map(([t, v]) => [t, W.round(v)]) })),
    animations: W.animations.filter(a => !a.endless && a.duration && a.key !== null).map(({ el, ref, ...a }) => ({ ...a, ...(a.wait > 60 && a.dir === 'down' && el.isConnected ? { home: W.box(W.frameOf(el)) } : {}) })), // home: where whatever set it off must have come into view
    // Jumped away and came back to where it was. Two readings at rest show nothing, so it is told apart from what stood still.
    brief: [...new Set(W.series.filter(s => s.dir === 'down' && !index.has(s.el) && s.el.isConnected && !W.looping.has(s.el) && !W.inBlock(s.el) && W.hasArea(s.el) && W.FLOOR.some((min, i) => spread(s.points, i) >= min)).map(s => s.el))].map(el => ({ key: W.key(el), name: W.name(el), box: W.box(el), text: 'moves for a moment while scrolling and ends where it began' })).filter(b => b.key),
    loops: loopRows,
    videos: [...W.videos].filter(([v]) => v.isConnected).map(([v, r]) => ({ key: W.key(v), box: W.box(v), rows: r })),
    bars: [...W.bars].filter(([el, r]) => el.isConnected && r.some(q => q[3])).map(([el, r]) => ({ key: W.key(el), rows: r.slice().sort((a, b) => a[0] - b[0]) })),
    swapped: swapped(), cookies: W.cookies(), filled: W.filledList(), patterns: W.patternList(), counters: W.counters(),
    demos: [...W.blocks].filter(([el]) => el.isConnected).map(([el, parts]) => { const top = W.frameOf(el); return { key: W.key(el), name: W.name(el), box: W.box(el), parts, frame: { key: W.key(top), name: W.name(top), box: W.box(top) } }; }).filter(d => d.key),
    warnings: W.warnings,
  };
}

/** What played by itself when the page opened. */
export function opening() {
  const W = window.__webmold, out = [];
  for (const [el, rows] of W.opening) {
    if (rows.length < 3 || !el.isConnected || W.looping.has(el)) continue;
    const first = rows[0][1], last = rows[rows.length - 1][1];
    if (!W.FLOOR.some((min, i) => Math.abs(first[i] - last[i]) >= min)) continue;
    out.push({ key: W.key(el), name: W.name(el), box: W.box(el), points: rows.map(([t, v]) => [Math.round(t), W.round(v)]), unseen: Math.round(W.unseen.get(el) ?? 0), rest: Math.round((W.opening.ended ?? performance.now()) - rows[rows.length - 1][0]) });
  }
  return out;
}

/**
 * Pass 2: a slow walk down the page. Small steps where the first pass saw something change, big steps where nothing did.
 * `keys` are always read, `more` only near the screen. `ranges` are [from, to, step]. Two frames of the page's own time pass at every stop.
 * `fine` reads what is on screen after both frames, for changes that are over in a tenth of a second.
 * `back` lists the stretches to read slowly on the way up, or null to stay down.
 * `halfway` hands over what the way down showed before the way up begins.
 * Every stop and pause is written down as a script. Given such a `script`, a second page is walked in exactly the same way.
 */
export async function track({ keys, more = [], barKeys = [], step, wide = 120, ranges = null, back = null, settled = 5000, script = null, fine = false, halfway = false }) {
  const W = window.__webmold, real = window.__clock?.real.now ?? (() => performance.now()), cost = {}, since = real(), spent = name => { cost[name] = Math.round(real() - since); };
  await W.opened; spent('opened'); W.collect(); W.jump(0); await W.wait(300, 33); await W.calm(settled); spent('calm');
  W.opening.done = true; W.noteAnimations('load');
  const list = [...keys.map(k => [k, W.find(k), true]), ...more.map(k => [k, W.find(k), false])], stops = [];
  const inked = el => { if (el) W.texted.add(el); }; list.forEach(q => inked(q[1])); // icons take their color from the element around them, even without a word in it
  const rows = { down: new Map(list.map(([k]) => [k, []])), up: new Map(list.map(([k]) => [k, []])) };
  const early = dir => { const at = Math.round(scrollY), t = Math.round(performance.now()); for (const [k, el] of list) if (el?.isConnected && W.onScreen(el, .1)) rows[dir].get(k).push([at, t, W.read(el), true]); };
  let size = 0; const last = { down: null, up: null }, note = dir => {
    const at = Math.round(scrollY), t = Math.round(performance.now()), busy = W.playing();
    const all = keys.length <= 160; // also read parts below the screen: groups often start together
    // Pages add and delete elements as you scroll, and then an address can point to something else.
    if (!script && size !== document.body.querySelectorAll('*').length) { size = document.body.querySelectorAll('*').length; const now = W.findAll(list.map(q => q[0])); list.forEach((q, i) => inked(q[1] = now[i] ?? (q[1]?.isConnected ? q[1] : null))); }
    for (const [k, el, first] of list) if (el) {
      const r = rows[dir].get(k), before = r[r.length - 1], here = !before || (all && first) || W.onScreen(el, 1.2); if (!here && !busy.has(el)) continue;
      if (busy.has(el) && before && last[dir] && before[1] < last[dir][1]) r.push([...last[dir], before[2]]); // it starts to play far from the screen: until the last stop it stood still
      r.push([at, t, W.read(el)]);
    }
    last[dir] = [at, t]; W.noteBars(at);
  };
  for (const k of barKeys) { const el = W.find(k); if (el && !W.bars.has(el)) W.bars.set(el, []); }
  W.bars.forEach(r => { r.length = 0; });
  // Measured after the way down, because pictures that load late change the layout.
  const layout = () => W.unstuck(() => {
    const out = {};
    for (const el of document.body.querySelectorAll('*')) {
      if (W.isTile(el) || W.tall(el) === undefined || (W.tall(el) < 24 && !keys.includes(W.key(el)))) continue;
      out[W.key(el)] = W.box(el);
    }
    for (const [k, el] of list) if (el?.isConnected) out[k] ??= W.box(el);
    for (const a of W.animations) if (a.key && !a.pseudo) out[a.key] ??= a.el.isConnected ? W.box(a.el) : a.box; // drawings, and parts that are gone again
    return out;
  });
  const walked = { down: [], up: [] }; // [scroll, frames of pause, how often to read during the pause, the halfway point if there was one]
  const land = async (y, dir) => { W.place.from = Math.round(scrollY); W.place.t = performance.now(); W.jump(y); await W.frame(); W.place.y = Math.round(scrollY); if (dir === 'down') stops.push([W.place.y, Math.round(W.place.t), W.place.from]); W.noteAnimations(dir); };
  // Two frames per stop. Where nothing follows the scroll, each frame covers half the way, so we see twice as exactly where something is set off.
  const visit = async (y, dir, half = null) => {
    walked[dir].push([Math.round(y), 0, 1, half]); await land(half ?? y, dir); if (fine) early(dir);
    if (half === null) { await W.frame(); W.noteAnimations(dir); } else await land(y, dir);
    note(dir);
  };
  const pause = async (dir, n, every) => { for (let i = 0; i < n; i++) { await W.frame(33); W.noteAnimations(dir); if (i % every === 0 || i === n - 1) note(dir); } Object.assign(walked[dir][walked[dir].length - 1], [Math.round(scrollY), n, every]); };
  const again = async dir => { for (const [y, n, every, half] of script[dir]) { await visit(y, dir, half); if (n) await pause(dir, n, every); } };
  const stride = y => { if (!ranges) return step; let best = wide; for (const [a, b, s] of ranges) if (y >= a && y < b) best = Math.min(best, s); else if (a > y) best = Math.min(best, Math.max(4, a - y)); return best; };
  // When we leave an active stretch, whatever it set off gets time to play before we rush on.
  let y = 0, before = 0;
  if (script) await again('down'); else {
    while (y < W.scrollEnd()) { await visit(y, 'down', fine && before > step / 2 + 1 ? Math.round(y - before / 2) : null); const s = stride(y); if (s > step * 2 && before && before <= step * 2) await pause('down', 12, 1); before = s; y += s; }
    await visit(W.scrollEnd(), 'down'); await pause('down', 26, 3);
  }
  spent('down'); W.rename(); if (halfway) W.reached({ down: slim(rows.down), animations: W.animations.map(({ el, ref, frames, ...a }) => ({ ...a, frames: frames && [frames[0], frames.at(-1)] })) });
  const boxes = script ? {} : layout(), end = W.scrollEnd(), held = new Map([...W.bars].map(([el, r]) => [el, r.slice()])); // the way down only
  // Parts the page has since deleted belong to the card their nearest remaining parent is in.
  const cards = {}, nearest = k => { for (let p = k; p; p = p.slice(0, Math.max(0, p.lastIndexOf('>')))) { const el = W.find(p); if (el) return [el, p !== k]; } return []; };
  W.rename(); if (!script) for (const k of new Set([...list.map(q => q[0]), ...W.animations.map(a => a.key)])) { const [el, gone] = nearest(k), c = el && W.cardOf(el, gone); if (c) cards[k] = c; }
  if (back && script) await again('up'); else if (back) { for (let y = W.scrollEnd(); y > 0;) { await visit(y, 'up'); let s = wide; for (const [a, b, q] of back) if (y > a && y <= b) s = Math.min(s, q); else if (b < y) s = Math.min(s, Math.max(4, y - b)); y -= s; } await visit(0, 'up'); await pause('up', 26, 3); }

  spent('up'); function slim(map) { return Object.fromEntries([...map].map(([k, r]) => {
    const used = W.CHANNELS.map((_, i) => i).filter(i => r.some(q => Math.abs(q[2][i] - r[0][2][i]) > W.FLOOR[i] * .2));
    const pick = list => list.map(([y, t, v]) => [y, t, ...used.map(i => +v[i].toFixed(3))]), first = r.filter(q => q[3]);
    return [k, !r.length || !used.length ? { channels: [] } : { channels: used.map(i => W.CHANNELS[i][0]), rows: pick(r.filter(q => !q[3])), ...(first.length ? { early: pick(first) } : {}) }];
  }).filter(q => q[1].channels.length)); }
  return {
    vw: innerWidth, vh: innerHeight, end, boxes, stops, script: walked, cards, cost, cookies: W.cookies(), filled: W.filledList(), warnings: W.warnings, down: slim(rows.down), up: slim(rows.up),
    animations: W.animations.filter(a => a.key !== null).map(({ el, ref, ...a }) => ({ ...a, box: el.isConnected ? W.box(el) : a.box })),
    bars: [...held].filter(([el, r]) => el.isConnected && r.some(q => q[3])).map(([el, r]) => ({ key: W.key(el), name: W.name(el), parent: W.key(W.holderOf(el)), box: W.box(el), rows: r })),
  };
}

/** What the walk down showed, while the same walk is still on its way back up. */
export const halfway = () => window.__webmold.halfway;

/** Pass 3, for motion that lags behind the scroll. Stops at every place in `stops`, lets everything there finish and reads it. `quiet` is how long nothing may change before a stop counts as finished. With `ends`, transitions finish at once. Everything starts from rest, two screens above the first stop. */
export async function settle({ stops }) {
  const W = window.__webmold, out = {};
  await W.opened; await W.calm(5000); // let the page finish its opening first
  const all = [...new Set(stops.flatMap(s => s.keys))].map(W.find).filter(Boolean); if (stops.length) await W.go(Math.max(0, stops[0].y - 2 * innerHeight), { only: all, anywhere: true, cap: 2500, quiet: 160, after: 300 });
  for (const { y, keys, quiet = 160, ends = false } of stops) {
    const live = keys.map(k => [k, W.find(k)]).filter(q => q[1]);
    const at = await W.go(y, { only: live.map(q => q[1]), anywhere: true, cap: 2500, quiet, after: ends ? 60 : quiet * 2, ends });
    for (const [k, el] of live) (out[k] ??= []).push([at, W.round(W.read(el))]);
  }
  return out;
}

/** Plays the page-opening animations again on their own clock, so a slow page load cannot blur the reading. */
export function replay({ keys }) {
  const W = window.__webmold, out = {};
  for (const k of keys) {
    const el = W.find(k), mine = W.animations.filter(a => (a.el === el || (a.key === k && !a.el.isConnected)) && a.dir === 'load' && !a.endless && !a.pseudo && a.duration); if (!mine.length) continue;
    out[k] = mine.map(a => {
      let on = a.el.isConnected ? a.el : el, stand = null; // something that left after its opening is played on a stand-in of the same size
      if (!on) { on = stand = document.createElement('div'); stand.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;width:${a.box[2]}px;height:${a.box[3]}px`; document.body.append(stand); W.texted.add(stand); }
      const copy = on.animate(a.ref.effect.getKeyframes(), { duration: a.duration, easing: a.easing, fill: 'both' }), values = [];
      copy.pause();
      for (let i = 0; i <= 40; i++) { copy.currentTime = a.duration * i / 40; values.push(W.round(W.read(on))); }
      copy.cancel(); stand?.remove();
      return { t: a.t, delay: a.delay, duration: a.duration, values };
    });
  }
  return out;
}

/** Pass 4: walks down in jumps that each cross a few triggers, and records every frame of what plays. */
export async function record({ moments }) {
  const W = window.__webmold, out = {};
  await W.opened; W.collect(); await W.calm(2500); W.opening.done = true;
  for (const { y, keys, ms } of moments) {
    await W.wait(200, 33);
    const live = keys.map(k => [k, W.find(k)]), rows = live.map(([, el]) => el ? [[0, W.round(W.read(el))]] : []);
    W.jump(y + 50); await W.frame();
    const start = performance.now() - .1; // from the first frame drawn, so a slow page is not taken for a delay
    live.forEach((q, i) => { if (q[1]?.isConnected) rows[i].push([.1, W.round(W.read(q[1]))]); });
    while (performance.now() - start < ms) {
      await W.frame(); const t = +(performance.now() - start).toFixed(1);
      live.forEach((q, i) => { if (!q[1]?.isConnected) q[1] = W.find(q[0]); if (q[1]) rows[i].push([t, W.round(W.read(q[1]))]); });
    }
    live.forEach(([k], i) => { if (rows[i].length) (out[k] ??= []).push({ y, rows: rows[i] }); });
  }
  return out;
}

/** Makes every section a little taller, the way different words and photos would. */
export async function stretch({ keys, amounts }) {
  const W = window.__webmold, before = W.scrollEnd();
  keys.forEach((k, i) => {
    const el = W.find(k); if (!el) return;
    const height = W.tall(el), extra = amounts[i % amounts.length], add = extra <= 1 ? Math.round(height * extra) : extra, before = [el.style.getPropertyValue('padding-bottom'), el.style.getPropertyPriority('padding-bottom')];
    el.style.setProperty('padding-bottom', (parseFloat(getComputedStyle(el).paddingBottom) || 0) + add + 'px', 'important');
    if (W.tall(el) - height < add * .5) { el.style.setProperty('padding-bottom', ...before); el.style.setProperty('margin-bottom', add + 'px', 'important'); }
  });
  dispatchEvent(new Event('resize')); await W.wait(700, 33);
  return W.scrollEnd() - before;
}

/** The page's sections, top to bottom, as element paths. */
export function sections() {
  const W = window.__webmold, bar = c => W.bars.has(c) && W.tall(c) < innerHeight * .5;
  const kids = el => [...W.kids(el)].filter(c => W.tall(c) >= 40 && !bar(c) && getComputedStyle(c).position !== 'fixed' && !['SCRIPT', 'STYLE'].includes(c.tagName));
  // A layer that is fixed from top to bottom, such as the dimmer behind a menu, lies over the page. It does not hold the page in place.
  const layer = c => W.bars.get(c).length > 0 && W.bars.get(c).every(r => r[4]);
  const pinned = el => [...el.querySelectorAll(':scope > *, :scope > * > *')].some(c => W.bars.has(c) && W.tall(c) > innerHeight * .5 && !layer(c));
  // One below the other. A section may be pulled up over the end of the one before it, if it starts clearly further down, goes on below it, and is no column beside it.
  const beside = (p, q) => Math.min(p[0] + p[2], q[0] + q[2]) - Math.max(p[0], q[0]) < .5 * Math.min(p[2], q[2]);
  const follows = (p, q) => q[1] >= p[1] + p[3] * .7 || (q[1] >= p[1] + p[3] * .3 && q[1] + q[3] > p[1] + p[3] && !beside(p, q));
  const stacked = list => list.map(W.box).sort((p, q) => p[1] - q[1]).every((q, i, b) => !i || follows(b[i - 1], q));
  const within = (c, o) => { const a = W.box(c), b = W.box(o); return Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > .7 * a[3]; };
  const split = (el, depth) => {
    let list = kids(el); list = list.filter(c => getComputedStyle(c).position !== 'absolute' || !list.some(o => W.tall(o) > W.tall(c) && within(c, o))); // a picture or shape laid over a section
    const tall = list.filter(c => W.tall(c) > W.tall(el) * .7);
    if (tall.length === 1) list = list.filter(c => c === tall[0] || !within(c, tall[0])); // small things lying on top of the main block
    if (depth > 14 || !list.length) return [el];
    if (list.length === 1 || (tall.length === 1 && stacked(list))) return list.flatMap(c => (c === tall[0] || list.length === 1) && W.tall(c) > innerHeight * 1.2 ? split(c, depth + 1) : [c]);
    const big = list.filter(c => W.tall(c) > innerHeight * .35);
    if (W.tall(el) > innerHeight * 2.4 && big.length >= 2 && stacked(list) && !pinned(el)) return list.flatMap(c => W.tall(c) > innerHeight * 4 ? split(c, depth + 1) : [c]);
    return [el];
  };
  return W.unstuck(() => {
    const found = split(document.body, 0).filter(el => el !== document.body || !kids(el).length);
    const rows = (found.length ? found : [document.body]).map(el => ({ key: W.key(el), box: W.box(el) })).filter(q => q.box[3] >= 60).sort((a, b) => a.box[1] - b.box[1]);
    // A block that lies on top of a bigger one is part of it, not a section of its own.
    const own = rows.filter((q, i) => !rows.some((o, j) => j !== i && (o.box[3] > q.box[3] || (o.box[3] === q.box[3] && j < i)) && Math.min(o.box[1] + o.box[3], q.box[1] + q.box[3]) - Math.max(o.box[1], q.box[1]) > .8 * q.box[3]));
    // Where everything is fixed or laid on top, the body itself has no height. The page is still one section, as large as the screen.
    return own.length ? own : [{ key: W.key(document.body), box: [0, 0, innerWidth, innerHeight + W.scrollEnd()] }];
  });
}

/**
 * Stands still in front of every window that holds timed parts, lets everything finish, then lists what changes anyway.
 * Such parts run on a clock, not on the scroll: product demos, typing text, rotating quotes.
 */
export async function idle({ keys, most = 18, rest = 1800, watch = 3000 }) {
  const W = window.__webmold, found = new Map(), windows = new Map(); let hits = null, writes = null;
  await W.calm(4000); W.collect();
  for (const el of keys.map(k => W.find(k))) if (el) { const top = W.frameOf(el); windows.set(top, (windows.get(top) || 0) + 1); }
  const stops = []; for (const [top] of [...windows].sort((a, b) => b[1] - a[1])) { const b = W.box(top), y = Math.round(Math.max(0, Math.min(W.scrollEnd(), b[1] - (innerHeight - b[3]) / 2))); if (stops.length < most && !stops.some(q => Math.abs(q - y) < innerHeight * .25)) stops.push(y); }
  stops.sort((a, b) => a - b);
  const note = el => { if (hits && el?.isConnected && el !== document.body && W.tall(el) !== 0 && W.onScreen(el, 0) && W.box(el)[3] < innerHeight) hits.add(el); };
  const text = new MutationObserver(list => list.forEach(m => { const el = m.target.nodeType === 3 ? m.target.parentElement : m.target; note(el); if (writes && el) writes.set(el, (writes.get(el) || 0) + 1); }));
  text.observe(document.body, { childList: true, characterData: true, subtree: true });
  for (const y of stops) {
    hits = writes = null; W.jump(y); const start = performance.now();
    let n = 0; while (performance.now() - start < rest) { await W.frame(100, n++ < 2 || n % 2 === 0); W.noteAnimations('idle'); }
    const live = keys.map(k => W.find(k)).filter(el => el && W.onScreen(el, 0)), first = live.map(el => W.read(el)), from = W.animations.length; hits = new Set(); writes = new Map();
    while (performance.now() - start < rest + watch) {
      await W.frame(100, n++ % 2 === 0); W.noteAnimations('idle');
      live.forEach((el, i) => { const v = W.read(el); if (W.FLOOR.some((min, c) => Math.abs(v[c] - first[i][c]) >= min)) note(el); });
    }
    for (const a of W.animations.slice(from)) if (!a.endless) note(a.el);
    // Parts that share a block no taller than the screen are one demo. Name the smallest block that holds them all.
    const blocks = new Map();
    for (const el of hits) { if (!el.isConnected) continue; const top = W.frameOf(el); blocks.set(top, [...(blocks.get(top) || []), el]); }
    for (const [top, parts] of blocks) { let holds = parts[0]; while (!parts.every(p => holds.contains(p))) holds = holds.parentElement; const k = W.key(holds), old = found.get(k), typed = [...writes].reduce((n, [el, w]) => n + (holds.contains(el) ? w : 0), 0) >= 8, count = Math.max(parts.length, typed ? 3 : 0); // text being typed is one part, but clearly a demo
      if (k && (!old || old.parts < count)) found.set(k, { key: k, name: W.name(holds), box: W.box(holds), parts: count, frame: { key: W.key(top), name: W.name(top), box: W.box(top) } }); }
  }
  text.disconnect();
  const all = [...found.values()];
  return all.filter(d => !all.some(o => o !== d && d.key.startsWith(o.key + '>')));
}
