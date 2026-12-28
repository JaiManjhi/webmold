// The scan command: opens the page at two sizes, reads motion, looks at screenshots, writes the blueprint.
import { freemem } from 'node:os';
import { launch, openPage, newShelf, refuseIfNeeded, Refusal, VIEWS } from './browser.js';
import { scanMotion } from './motion.js';
import { look } from './look.js';
import { craft } from './page/craft.js';
import { odd } from './page/look.js';
import { changedNames, keepNames, sectionList, toMotion } from './motionfile.js';
import { inIllustration } from './scope.js';
import { cannotMold, cardLine, counterLine, demoLine, loopLines, patternLine, randomLine, technology, unseenLine } from './words.js';
import { lastScan, pageFolder, setAside, writeBlueprint } from './blueprint.js';
import { count, halfTold } from './coverage.js';
import { design, living } from './living.js';

export const pageName = url => new URL(url).pathname.replace(/^\/+|\/+$/g, '').replace(/[^\w-]+/g, '-').toLowerCase() || 'home';

/** `tell(event, data)` reports progress as it happens. */
export async function scan(url, { folder, sizes = ['desktop', 'mobile'], tell = () => {} }) {
  const begun = Date.now(), seconds = () => +((Date.now() - begun) / 1000).toFixed(1), warnings = [];
  // One browser measures, the other takes the pictures.
  const [browser, camera] = await Promise.all([launch(), launch({ pictures: true })]), shelf = newShelf(), gate = limiter(Math.max(3, Math.min(12, Math.floor(freemem() / PAGE) - 2)), () => freemem() > 2 * PAGE);
  try {
    const one = async name => {
      const view = VIEWS[name], warn = (what, error) => { if (warnings.length < 200) warnings.push({ size: name, what, error: String(error).split('\n')[0].slice(0, 160) }); };
      let release, pictures, craftNow, wanted; gate(() => new Promise(done => { release = done; }));
      const first = await openPage(browser, url, view, { clock: true, shelf }).catch(e => { release(); throw e; });
      try {
        if (name === sizes[0]) await refuseIfNeeded(first);
        const things = await first.page.evaluate(odd); if (name === sizes[0]) tell('open', { things, answered: first.answered, tech: technology({ things, files: [...first.files] }), title: await first.page.title() });
        const home = first.url, motion = await scanMotion(browser, home, view, first, { // home: where the site sent us, so later visits go straight there
          tell, gate, warn, shelf,
          // Pictures and craft run beside the slow passes, so they cost almost no extra time.
          meanwhile: (coarse, sections) => {
            craftNow = first.page.evaluate(craft, { keys: sections.map(s => s.key) }).catch(e => { warn('layout details', e.message); return { system: {}, outline: [] }; });
            wanted = first.page.evaluate(odd).then(now => now.canvases.filter(c => c.box[1] < view.height).length, () => 0);
            pictures = wanted.then(canvases => gate(() => look(camera, home, view, coarse, sections, canvases, warn, stage => tell('stage', { view: name, name: stage }), shelf))).catch(e => { warn('pictures', e.message); return NOTHING_SEEN(things); });
          },
          freed: async () => { await Promise.all([craftNow, wanted]); await first.close(); release(); }, // makes room for a page that is still waiting
        });
        const done = { ...motion, answered: first.answered, look: await pictures, craft: await craftNow }; done.times.all = seconds();
        done.second = await living({ camera, url: home, view, sections: motion.sections.map(s => s.key), hide: motion.coarse.cookies.map(c => c.key), loops: motion.coarse.loops, turns: turning(motion.scenes), shelf, gate, warn, media: name === sizes[0] }); done.times.second = seconds();
        tell('motion', { view: name, scenes: motion.scenes, review: motion.review });
        return done;
      } finally { await first.close(); release(); }
    };
    // One screen size failing must not take the other one with it. A page can delete something just as we look at it, so a crash gets a second try.
    const tries = await Promise.allSettled(sizes.map(name => one(name).catch(e => { if (e instanceof Refusal) throw e; return one(name); }))), results = tries.filter(t => t.status === 'fulfilled').map(t => t.value), refused = tries.find(t => t.reason instanceof Refusal);
    if (refused) throw refused.reason; if (!results.length) throw tries[0].reason;
    const missing = sizes.filter((_, k) => tries[k].status === 'rejected'), partly = missing.length ? `The ${missing.join(' and ')} size was NOT scanned: ${String(tries.find(t => t.reason).reason.message).split('\n')[0].slice(0, 160)}. Nothing here speaks for it.` : null;

    const page = pageFolder(folder, url, pageName(url)), old = lastScan(folder, page); keepNames(results, old); const renamed = old ? changedNames(results, old) : []; if (renamed.length) setAside(folder, page);
    const list = sectionList(results), { motion, labels } = toMotion(url, results, old);
    // Craft was read in each size's own section order. Put it in the shared order.
    const crafts = Object.fromEntries(results.map(r => [r.view.name, { system: r.craft.system, outline: list.map(s => { const i = r.sections.findIndex(q => q.key === s.key); return i < 0 ? null : r.craft.outline[i] ?? null; }) }]));
    const honest = results.map(r => leftovers(r, list, warnings.filter(w => w.size === r.view.name)));
    const notes = merge(honest.flatMap(h => h.notes)), made = design({ results, list, labels, notes, warn: (what, error) => warnings.push({ size: 'both', what, error: String(error).slice(0, 160) }) });
    const written = writeBlueprint({ folder, url, page, results, list, motion, labels, craft: crafts, made, notes, verdict: [partly, honest[0].verdict].filter(Boolean).join(' ') || null, unexplained: honest.flatMap(h => h.unexplained), coverage: Object.fromEntries(honest.map(h => [h.view, h.coverage])), warnings, seconds: Math.round(seconds()) });
    return { page, renamed, results, list, motion, labels, honest, warnings, missing, partly, made, seconds: seconds(), answered: +(Math.max(...results.map(r => r.answered ?? 0)) / 1000).toFixed(1), ...written };
  } finally { await Promise.all([browser.close(), camera.close()]); }
}

/** The parts of scenes that turn, tilt or grow: for these it matters around which point. */
const turning = scenes => scenes.filter(s => /"(rx|ry|rz|sx|sy)"/.test(JSON.stringify([s.ch, s.parts]))).flatMap(s => s.items.map(i => i.key)).slice(0, 60);

/** What one open page of a heavy site takes, in bytes. A browser that runs out of memory drops pages. */
const PAGE = 9e8;
/** Runs at most `most` jobs at once, first come first served. Without `room` a job waits, but never longer than 20 seconds: whoever holds the memory may be waiting for it. */
function limiter(most, room) {
  let busy = 0, timer = null; const line = [];
  const next = () => { while (line.length && busy < most && (busy < 3 || room() || Date.now() - line[0].since > 20000)) { busy++; line.shift().go(); } if (line.length && !timer) timer = setTimeout(() => { timer = null; next(); }, 500); };
  return async job => { await new Promise(go => { line.push({ go, since: Date.now() }); next(); }); try { return await job(); } finally { busy--; next(); } };
}
const NOTHING_SEEN = things => ({ things, files: [], wheel: null, stills: [], pictures: [], unexplained: [], comings: [], lost: ['the whole page'] });

/** The same thing seen at both sizes, or repeated in a row, becomes one note. */
function merge(notes) {
  const out = [];
  for (const n of notes) {
    const same = out.find(o => o.what === n.what && (o.key === n.key || (o.size === n.size && o.where === n.where && o.shape === shape(n)))); if (!same) { out.push({ ...n, shape: shape(n), keys: [n.key] }); continue; }
    if (!same.keys.includes(n.key)) same.keys.push(n.key); if (!same.size.includes(n.size)) same.size += ' and ' + n.size;
  }
  return out.map(n => ({ ...n, text: n.keys.length > 1 ? `${n.keys.length} of these. ${n.text}` : n.text }));
}
const shape = n => n.text.replace(/-?[\d.]+px per second/, '').replace(/\d+/g, d => Math.round(d / 40));

/** Everything that moves or draws but did not become a scene. Nothing is dropped without a word. */
function leftovers(r, list, warnings) {
  const { view, coarse, scenes, review, sections, movers } = r, size = view.name;
  const sectionOf = (box, key) => { const mid = box[1] + Math.min(box[3], view.height) / 2, s = sections.find(q => key?.startsWith(q.key + '>')) || sections.find(q => mid < q.box[1] + q.box[3]) || sections[sections.length - 1]; return s ? list.find(q => q.key === s.key).id : null; };
  const { notes, verdict, tech } = cannotMold({ look: r.look, view, coarse, sectionOf });
  const inside = (key, set) => set.some(k => k === key || (k && key.startsWith(k + '>'))), windows = r.frames.map(f => f.key), loops = coarse.loops.map(l => l.key);
  for (const l of loopLines(coarse, r.runs.base)) if (!inside(l.key, windows)) notes.push({ what: 'loop', key: l.key, where: sectionOf(l.box, l.key), text: l.text });
  for (const d of [...r.frames, ...r.demos.filter(d => !inside(d.key, windows))]) if (d.parts > 1 || d.took) notes.push({ what: 'demo', key: d.key, where: sectionOf(d.box, d.key), text: demoLine(d) });
  // Dense grids of tiny shapes, and small animated drawings inside cards: found, counted, and not promised.
  for (const p of coarse.patterns) notes.push({ what: 'pattern', key: p.key, where: sectionOf(p.box, p.key), text: patternLine(p), count: p.count, box: p.box, tag: p.tag });
  const drawings = new Map(), draw = (card, key) => { const d = drawings.get(card.key) ?? { card, parts: new Set() }; d.parts.add(key); drawings.set(card.key, d); };
  for (const s of r.left) if (s.kind === 'illustration') s.keys.forEach(k => draw(s.cards.find(c => inside(k, [c.key])), k));
  for (const m of [...movers, ...r.dropped]) { const card = inIllustration(m.key, m.box, r.cards), timed = !m.classes || m.classes.every(c => c.kind !== 'linked'); if (card && timed && !inside(m.key, [...windows, ...r.demos.map(d => d.key)])) draw(card, m.key); }
  // What plays out of sight: one line per section.
  const hidden = new Map(); for (const s of r.left) if (s.kind === 'unseen') { const at = sectionOf(s.box, s.key), h = hidden.get(at) ?? { key: s.keys[0], box: s.box, keys: new Set() }; s.keys.forEach(k => h.keys.add(k)); hidden.set(at, h); }
  for (const [where, h] of hidden) notes.push({ what: 'unseen', key: h.key, where, text: unseenLine(h.keys.size), box: h.box });
  for (const s of r.left) if (s.kind === 'random') notes.push({ what: 'random', key: s.keys[0], where: sectionOf(s.box, s.key), text: randomLine(s.elements), box: s.box });
  for (const { card, parts } of drawings.values()) notes.push({ what: 'illustration', key: card.key, where: sectionOf(card.box, card.key), text: cardLine(card, parts.size), box: card.box });
  for (const c of coarse.counters) if (!inside(c.key, windows)) notes.push({ what: 'counter', key: c.key, where: sectionOf(c.box, c.key), text: counterLine(c), box: c.box });
  for (const c of coarse.cookies) notes.push({ what: 'cookie', key: c.key, where: null, text: 'The cookie notice was left out on purpose. Use your own if you need one.', box: c.box });
  for (const p of coarse.pseudo) notes.push({ what: 'pseudo', key: p.key, where: sectionOf(p.box, p.key), text: `A decoration drawn with ::before or ::after changes while scrolling (${p.name.split('::')[1]} of a ${p.box[2]}x${p.box[3]} element). Not scored.` });

  // A grid's note speaks only for its tiles, and a card's note for the small drawings in it.
  const keysOf = list => list.flatMap(s => s.items.map(i => i.key)), told = keysOf([...scenes, ...review]), noted = [...notes.filter(n => !windows.includes(n.key) && n.what !== 'pattern').map(n => n.key), ...r.demos.map(d => d.key), ...loops, ...r.left.flatMap(p => p.keys)], held = [...keysOf([...scenes, ...review].filter(s => s.type === 'bar' || s.type === 'pin')), ...coarse.cookies.map(c => c.key)], unexplained = [];
  // A scene explains the things inside it only if it is a normal-sized block that moves while scrolling. A page-wide fade explains nothing.
  const covers = keysOf(scenes.filter(s => s.trigger !== 'load' && s.type !== 'bar' && s.type !== 'pin' && s.items.every(i => i.box[3] < view.height * 1.5)));
  for (const d of r.dropped) if (!inside(d.key, windows) && !told.includes(d.key) && !inside(d.key, noted)) unexplained.push({ key: d.key, where: sectionOf(d.box, d.key), text: `a ${d.box[2]}x${d.box[3]} element (${d.name}) ${d.text}` });
  // Inside a demo's window, only motion tied to the scroll still needs an explanation.
  const free = m => inside(m.key, windows) && m.classes.every(c => c.kind !== 'linked');
  for (const m of movers) if (!free(m) && !told.includes(m.key) && !inside(m.key, noted) && !unexplained.some(u => u.key === m.key)) unexplained.push({ key: m.key, where: sectionOf(m.box, m.key), text: `a ${m.box[2]}x${m.box[3]} element (${m.name}) changes ${[...new Set(m.classes.map(c => WORD[c.ch] || c.ch))].join(', ')} while scrolling, but no rule fits` });
  for (const h of halfTold(r)) if (!inside(h.key, windows)) unexplained.push({ key: h.key, where: sectionOf(h.box, h.key), text: `a ${h.box[2]}x${h.box[3]} element (${h.name}) ${h.text}` });
  // The same goes for notes and unexplained parts: one that spans the page must not hide what is inside it.
  const sized = keys => keys.filter(k => k && (r.runs.base.boxes[k]?.[3] ?? 0) < view.height * 1.5);
  const tiny = u => coarse.patterns.some(p => u.key === p.key || (inside(u.key, [p.key]) && Math.max(u.box[2], u.box[3]) <= 48));
  for (const u of r.look.unexplained) if (u.key && tiny(u)) continue; else if (!u.key || !(u.kind === 'own' && inside(u.key, windows)) && !(told.includes(u.key) || [...noted, ...unexplained.map(q => q.key)].includes(u.key) || inside(u.key, [...covers, ...sized(noted), ...sized(unexplained.map(q => q.key))]))) unexplained.push({ key: u.key, where: sectionOf([0, u.from + u.area[1], 0, u.area[3]]), text: `${u.key ? `a ${u.box[2]}x${u.box[3]} element (${u.name})` : 'the page background'} changes ${u.kind === 'own' ? 'on its own' : 'while scrolling'}, seen ${u.times > 1 ? `${u.times} times between scroll ${u.from} and ${u.to}` : `once near scroll ${u.from}`}` });
  for (const b of r.runs.base.bars) if (!inside(b.key, [...drawings.keys()]) && !(inside(b.key, held) && !apart(b, r.runs.base.bars, held)) && stays(b.rows)) unexplained.push({ key: b.key, where: sectionOf(b.box, b.key), text: `a ${b.box[2]}x${b.box[3]} element (${b.name}) stays on screen for part of the page, but no rule fits` });
  for (const c of r.look.comings) if (!inside(c.key, [...covers, ...sized(unexplained.map(q => q.key))])) unexplained.push({ key: c.key, where: sectionOf(c.box, c.key), text: `inside a bar that stays on screen, a ${c.box[2]}x${c.box[3]} element (${c.name}) ${c.kind} near scroll ${c.y}` });
  for (const f of coarse.filled) if (!inside(f.key, [...windows, ...covers, ...sized(noted), ...sized(unexplained.map(q => q.key))])) unexplained.push({ key: f.key, where: sectionOf(f.box, f.key), text: `a ${f.box[2]}x${f.box[3]} element (${f.name}) is filled in by a script while on screen` });
  if (r.look.lost.length) warnings.push({ size, what: 'double-check with pictures', error: `not done near scroll ${r.look.lost.slice(0, 6).join(', ')}` });
  if (coarse.cut) unexplained.push({ key: '', where: null, text: `the scan ran out of time at scroll ${coarse.cut} of ${coarse.end}, so nothing below that was read` });
  const rest = gather(unexplained).map(u => ({ ...u, size }));
  return { view: size, notes: notes.map(n => ({ ...n, size })), unexplained: rest, verdict, tech, coverage: count(r, { notes, unexplained: rest, warnings }) };
}
/** Many small pieces that move the same way, such as letters, become one line. */
function gather(list) {
  const out = [];
  for (const u of list) {
    const kind = u.text.replace(/^a \d+x\d+ element \(.*?\) /, ''), same = u.key && out.find(o => o.kind === kind && o.where === u.where);
    if (same) same.keys.push(u.key); else out.push({ ...u, kind, keys: [u.key] });
  }
  return out.map(({ kind, ...u }) => u.keys.length > 1 ? { ...u, text: `${u.keys.length} elements, the first being ${u.text}` } : u);
}
/** Did it hold its place on the screen for a while? Rows are [scroll, top, bottom, shown, fixed]. */
const stays = rows => rows.reduce((sum, r, i) => sum + (i && r[3] && Math.abs(r[1] - rows[i - 1][1]) <= 1 ? r[0] - rows[i - 1][0] : 0), 0) > 160;
/** Does a part that stays on screen keep a place of its own, although it sits inside another bar? */
function apart(b, bars, held) {
  const around = !held.includes(b.key) && bars.find(o => o !== b && held.includes(o.key) && b.key.startsWith(o.key + '>')); if (!around) return false;
  const top = new Map(around.rows.map(r => [r[0], r[1]])), gaps = b.rows.filter(r => r[3] && top.has(r[0])).map(r => r[1] - top.get(r[0])); return Math.max(...gaps) - Math.min(...gaps) > 4;
}
const WORD = { op: 'opacity', tx: 'position', ty: 'position', tz: 'depth', sx: 'size', sy: 'size', rz: 'rotation', rx: 'tilt', ry: 'tilt', blur: 'blur', w: 'width', h: 'height', dash: 'line drawing', bgR: 'background', bgG: 'background', bgB: 'background', bgA: 'background', inkR: 'text color', inkG: 'text color', inkB: 'text color', inkA: 'text color', c1: 'clip shape', c2: 'clip shape', c3: 'clip shape', c4: 'clip shape', bgX: 'background position', bgY: 'background position' };
