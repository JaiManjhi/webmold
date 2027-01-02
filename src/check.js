// Compares a rebuilt page with the live reference. It never looks at our own summary for that: both pages are opened, walked and read the
// same way, and the referee's rules decide. Your colors, words, fonts and pictures are yours, so they are not compared.
// After that come two other looks at your page, craft.js and states.js. They have their own numbers, and whatever happens there cannot change the motion score.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { launch, newShelf, openPage, Refusal, VIEWS } from './browser.js';
import * as passes from './page/passes.js';
import { contents } from './page/leftovers.js';
import { atSamePlaces, blockName, layOver, lostBlocks, meeting, onReference, partName, plainScene, sameWalk, withoutColors } from './align.js';
import { judge, opens } from './referee.js';
import { readBlueprint } from './blueprint.js';
import { craft } from './craft.js';
import { hostPage } from './host.js';
import { states } from './states.js';

const ENOUGH = .6, TRIES = 4;
const holds = s => s.type === 'pin' || s.type === 'bar';

/** Returns { print, target, pass, total, rows, unjudged, sections, leftovers, meeting, first, craft, states, seconds }. The first numbers are the motion score. `craft` and `states` are { failed } when they could not be read. `section` limits the check to one section, and then no score is saved. `shelves` receives the reference's files, for whoever opens it next. */
export async function check({ folder, url, target, section = null, shelves = {}, tell = () => {} }) {
  const started = Date.now(), print = readBlueprint(folder, url), names = Object.keys(print.measured.views), page = await hostPage(target), browser = await launch().catch(e => { page.close(); throw e; }); let result;
  try {
    const done = await Promise.all(names.map(name => checkView({ browser, print, name, target: page.url, section, shelves, tell }))), rows = done.flatMap(d => d.rows);
    if (section && !names.some(n => +section >= 1 && +section <= print.measured.labels[n].sections.length)) throw new Refusal(`There is no section ${section}. This page has ${Math.max(...names.map(n => print.measured.labels[n].sections.length))}.`);
    const judged = rows.filter(r => !r.unjudged); result = { print, target, pass: judged.filter(r => r.pass).length, total: judged.length, rows: judged, unjudged: rows.filter(r => r.unjudged), sections: done.map(d => ({ view: d.name, lost: d.lost })).filter(d => d.lost.length), leftovers: leftovers(done.map(d => d.words)), meeting: Object.fromEntries(done.filter(d => d.meeting).map(d => [d.name, d.meeting])) };
  } catch (e) { page.close(); throw e; } finally { await browser.close(); }
  try {
    tell('look', null); const lost = what => e => ({ failed: `${what}: ${String(e.message).split('\n')[0].slice(0, 160)}` }), file = join(print.home, 'interactions.json'), found = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null, { name, sentences, pictures } = result.leftovers;
    const seen = [name && `the name "${name}" is still on the page`, sentences.length && `${sentences.length} of its sentences are still here, such as "${sentences[0].slice(0, 50)}"`, pictures.length && `${pictures[0].split('/').pop()} is a picture of the reference`];
    [result.craft, result.states] = await Promise.all([craft({ print, target: page.url, section, shelves, seen, tell }).catch(lost('craft')), states({ target: page.url, found, names, section }).catch(lost('interactions'))]);
  } finally { page.close(); }
  result.seconds = Math.round((Date.now() - started) / 1000); return section ? result : { ...result, first: save(print, result) };
}

async function checkView({ browser, print, name, target, section, shelves, tell }) {
  const { scenes: all, sections, walk } = print.measured.views[name], labels = print.measured.labels[name], where = new Map(print.motion.views[name].scenes.map(s => [s.id, s.section]));
  const scenes = all.filter(s => !section || where.get(s.id) === section).map(plainScene), view = VIEWS[name], order = labels.sections.map((key, i) => ({ key, id: String(i + 1).padStart(2, '0') })).filter(q => sections.some(s => s.key === q.key));
  if (!scenes.length) return { name, rows: [], lost: [], words: null };
  const reference = walkReference({ browser, url: print.url, view, scenes, labels, walk, shelves }).then(r => { tell('reference', name); return r; });
  const names = labelled(scenes, labels), mine = await walkMine({ browser, target, view, scenes, names, walk, reference }).catch(async e => { await reference.catch(() => {}); throw e; }), live = await reference; tell('mine', name);
  const facts = { live, mine, channels: live.channels, scenes }; [live, mine].forEach(run => withoutColors(run, live.channels));
  const lost = order.filter(q => (!section || q.id === section) && !mine.boxes[blockName(q.key)]).map(q => q.id);
  const row = (s, seen) => ({ id: s.id, view: name, type: s.type, section: where.get(s.id), ...compare(s, seen, labels) }); let rows = scenes.map(s => row(s, facts));
  // How soon a page starts its opening depends on how busy the computer is. An opening that starts at another moment is looked at again, twice at most, with both pages opened anew.
  for (let turn = 1; turn < 3; turn++) {
    const late = scenes.filter((s, i) => s.trigger === 'load' && /\bwaits \d/.test(rows[i].note)); if (!late.length) break;
    const [a, b] = await Promise.all([openReference({ browser, url: print.url, view, walk, shelves }).then(o => openingOf(o, opens(late))), openMine({ browser, target, view, names, walk }).then(o => openingOf(o, late.flatMap(s => s.items.map((_, i) => partName(s, i)))))]); [a, b].forEach(run => withoutColors({ down: {}, up: {}, ...run }, live.channels));
    rows = scenes.map((s, i) => late.includes(s) ? row(s, { ...facts, live: { ...live, ...a }, mine: { ...mine, ...b } }) : rows[i]);
  }
  return { name, lost, words: [live.words, mine.words], meeting: meeting(scenes, live, mine), rows };
}

// ---------- the two walks ----------
const openReference = ({ browser, url, view, walk, shelves }) => openPage(browser, url, view, { clock: true, shelf: shelves[view.name], opening: walk.settled });
/** Your page answers to its labels, not to the reference's addresses. One element may carry several labels, and may be read under each of them. */
async function openMine({ browser, target, view, names, walk }) {
  const o = await openPage(browser, target, view, { clock: true, opening: walk.settled });
  await o.page.evaluate(list => { const W = window.__webmold, names = new Map(list); W.find = k => { const q = names.get(k); return q ? document.querySelectorAll(`[${q[0]}~="${q[1]}"]`)[q[2]] ?? null : null; }; W.findAll = keys => keys.map(k => W.find(k)); }, [...names]);
  return o;
}
/** Which label belongs to which part of a scene, section or anchor. */
function labelled(scenes, labels) {
  const names = new Map(scenes.flatMap(s => s.items.map((_, i) => [partName(s, i), s.type === 'sequence' ? ['data-scene', `${s.id}.${i + 1}`, 0] : ['data-scene', s.id, i]])));
  labels.sections.forEach((key, i) => names.set(blockName(key), ['data-section', String(i + 1).padStart(2, '0'), 0]));
  for (const [id, keys] of Object.entries(labels.anchors)) keys.forEach((key, i) => names.has(blockName(key)) || names.set(blockName(key), ['data-anchor', id, i]));
  return names;
}
/** Only the opening of a page, then closes it. */
async function openingOf({ page, close }, keys) {
  try { await page.evaluate(async () => { const W = window.__webmold; await W.opened; await W.calm(5000); }); return { opening: await page.evaluate(passes.opening), replay: await page.evaluate(passes.replay, { keys }) }; } finally { await close(); }
}
async function walkReference({ browser, url, view, scenes, labels, walk, shelves }) {
  const parts = [...new Map(scenes.flatMap(s => s.items).filter(i => i.box).map(i => [i.key, i.box[2]]))], keys = [...new Set(scenes.flatMap(s => s.items.map(i => i.key)))], open = () => openReference({ browser, url, view, walk, shelves });
  // Some sites hand out one of several home pages at random. Only the one that was scanned can be compared. This first visit also fetches the files: like in the scan, the page is judged once they are at hand, or a slow line would count as a late start.
  for (let turn = 1; ; turn++) {
    shelves[view.name] = newShelf(); const { page, close } = await open();
    try {
      const found = await page.evaluate(async parts => { const W = window.__webmold; await W.opened; return parts.filter(([key, wide]) => { const el = W.find(key); return el && Math.abs(W.box(el)[2] - wide) <= 3; }).length; }, parts);
      if (found >= parts.length * ENOUGH) break; if (turn === TRIES) throw new Refusal(`The reference has changed since the scan: only ${found} of its ${parts.length} moving parts are still where they were (${view.name}). Scan it again: webmold scan ${url}`);
    } finally { await close(); }
  }
  const { page, close } = await open();
  try {
    const run = await page.evaluate(passes.track, { keys, more: [...labels.sections, ...Object.values(labels.anchors).flat()], barKeys: scenes.filter(holds).map(s => s.items[0].key), step: walk.step, ranges: walk.ranges, back: walk.back, fine: true });
    return await finish(page, run, scenes, (walk.calmStops ?? []).map(q => ({ ...q, keys: q.keys.filter(k => keys.includes(k)) })).filter(q => q.keys.length));
  } finally { await close(); }
}
/** Runs in your page: goes down once, so late pictures are in, and measures every labelled block. */
async function wherePartsAre(names) {
  const W = window.__webmold; await W.opened; for (let y = 0; y < W.scrollEnd(); y += 400) { W.jump(y); await W.wait(66, 33); } W.jump(W.scrollEnd()); await W.wait(600, 33);
  return { end: W.scrollEnd(), vh: innerHeight, boxes: W.unstuck(() => Object.fromEntries(names.map(k => [k, W.find(k)]).filter(q => q[1]).map(([k, el]) => [k, W.box(el)]))) };
}
async function finish(page, run, scenes, stops, names = opens(scenes)) {
  run.opening = await page.evaluate(passes.opening); run.replay = await page.evaluate(passes.replay, { keys: names });
  if (stops.length) run.calm = await page.evaluate(passes.settle, { stops });
  run.channels = await page.evaluate(() => window.__webmold.CHANNELS.map(c => c[0])); run.words = await page.evaluate(contents);
  return run;
}

/** Your page is opened twice: once to see where everything is, once to walk it in the reference's own steps. */
async function walkMine({ browser, target, view, scenes, names, walk, reference }) {
  const parts = [...names.keys()].filter(k => k[0] !== '@'), open = () => openMine({ browser, target, view, names, walk });
  const first = await open(), places = await first.page.evaluate(wherePartsAre, [...names.keys()]).finally(first.close), live = await reference, { page, close } = await open();
  try {
    const script = sameWalk(live.script, scenes, live, places), run = await page.evaluate(passes.track, { keys: parts, barKeys: scenes.filter(holds).map(s => partName(s, 0)), step: walk.step, back: script.up.length ? [] : null, fine: true, script });
    run.boxes = places.boxes;
    run.keys = await page.evaluate(parts => { const W = window.__webmold; return Object.fromEntries(parts.map(k => [k, W.find(k)]).filter(q => q[1]).map(([k, el]) => [k, W.key(el)])); }, parts);
    // Motion that trails behind the scroll is read at rest, at the places that match those of the reference.
    const stops = [], marks = {};
    for (const s of scenes.filter(s => s.type === 'scroll')) s.items.forEach((item, i) => { const name = partName(s, i), list = live.calm?.[item.key]; if (!list || !run.boxes[name] || lostBlocks(s, run).length) return; const { toMine } = layOver(s, i, live, run); marks[name] = []; for (const [y] of list) stops.push({ y: Math.round(Math.max(0, Math.min(run.end, toMine(y)))), was: y, keys: [name] }); });
    stops.sort((a, b) => a.y - b.y).forEach(q => marks[q.keys[0]].push(q.was));
    await finish(page, run, scenes, stops.map(({ y, keys }) => ({ y, keys })), scenes.filter(s => s.trigger === 'load').flatMap(s => s.items.map((_, i) => partName(s, i))));
    for (const [name, list] of Object.entries(run.calm ?? {})) list.forEach((row, n) => { row[0] = marks[name][n]; });
    return run;
  } finally { await close(); }
}

// ---------- one scene ----------
const OURS = [[/the boxes page/g, 'your page'], [/on the boxes page/g, 'on your page'], [/boxes page/g, 'your page'], [/the live page/g, 'the reference'], [/on the live your page/g, 'on the reference']];
const say = note => note === 'does not play again' ? 'does not play again when you scroll back' : OURS.reduce((s, [from, to]) => s.replace(from, to), note);
/** The reference itself did not do it this time, so there is nothing to compare with. That is no fault of your page, and no pass either. */
const SILENT = /on a fresh visit|never held still on the live page/;

function compare(s, { live, mine, channels, scenes }, labels) {
  const fail = note => ({ pass: false, error: 1, note }), gone = s.items.map((_, i) => i).filter(i => !(partName(s, i) in mine.keys)), n = s.items.length;
  if (gone.length === n) return fail(`no element is labelled ${s.type === 'sequence' ? `${s.id}.1` : s.id}`);
  if (gone.length) return fail(s.type === 'sequence' ? `not labelled: ${gone.map(i => `${s.id}.${i + 1}`).join(', ')}` : `${n} elements are needed, ${n - gone.length} are labelled ${s.id}`);
  const blocks = lostBlocks(s, mine).map(key => labels.sections.includes(key) ? `data-section="${String(labels.sections.indexOf(key) + 1).padStart(2, '0')}"` : `data-anchor="${Object.keys(labels.anchors).find(id => labels.anchors[id].includes(key))}"`);
  if (blocks.length) return fail(`its rule needs a block labelled ${[...new Set(blocks)].join(' and ')}`);
  const facts = box => ({ live, box, channels, scenes }), every = new Set(s.items.keys());
  let r; if (holds(s)) {
    // A bar that stays for the whole page stays longer on a longer page. A pin has to hold for the same distance.
    const rows = mine.bars.find(b => b.key === mine.keys[partName(s, 0)])?.rows ?? [], scale = s.type === 'bar' ? live.end / mine.end : 1;
    r = judge(s, facts({ bars: [{ key: s.items[0].key, rows: rows.map(([y, ...rest]) => [y * scale, ...rest]) }] }));
    if (scale !== 1 && !r.pass) r.note += ', counted in the length of the reference';
  } else if (s.type === 'scroll') {
    const picks = [...new Set([0, n >> 1, n - 1])], calm = Object.fromEntries(picks.map(i => [s.items[i].key, atSamePlaces(s, i, live, mine, channels)]));
    r = picks.some(i => !calm[s.items[i].key]) ? { pass: false, error: 1, note: 'does not move on your page' } : judge(s, facts({ calm }));
  } else if (s.each && s.type === 'reveal' && s.trigger !== 'load') {
    const each = s.items.map((_, i) => judge(s, facts(onReference(s, i, live, mine)), new Set([i]))), bad = each.filter(q => !q.pass);
    r = bad.length ? { pass: false, error: Math.max(...bad.map(q => q.error)), note: (n > 1 ? `${bad.length} of ${n} parts: ` : '') + (bad.find(q => !SILENT.test(q.note)) ?? bad[0]).note } : { pass: true, error: Math.max(...each.map(q => q.error)), note: 'agrees' };
  } else r = judge(s, facts(onReference(s, 0, live, mine)), every);
  return { pass: r.pass, error: +Math.min(1, r.error).toFixed(4), note: say(r.note), ...(!r.pass && SILENT.test(r.note) ? { unjudged: true } : {}) };
}

// ---------- what was left behind, and the score ----------
function leftovers(pages) {
  const out = { sentences: new Set(), pictures: new Set(), name: null };
  for (const [theirs, mine] of pages.filter(Boolean)) {
    if (theirs.host === mine.host) continue; const lines = new Set(theirs.lines), files = new Set(theirs.pictures.map(u => u.split('/').pop()).filter(f => f.length > 8));
    mine.lines.filter(l => lines.has(l)).forEach(l => out.sentences.add(l));
    mine.pictures.filter(u => new URL(u).host === theirs.host || theirs.pictures.includes(u) || files.has(u.split('/').pop())).forEach(u => out.pictures.add(u));
    if (theirs.name.length > 2 && new RegExp(`(^|[^\\p{L}])${theirs.name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(mine.text)) out.name = theirs.name;
  }
  return { sentences: [...out.sentences], pictures: [...out.pictures], name: out.name };
}
/** The very first full score is kept for good, next to the latest one. A new scan starts a new count, because its scenes are others. */
function save(print, { target, pass, total, rows, unjudged, craft, states }) {
  const file = name => join(print.proof, name), scan = createHash('sha256').update(readFileSync(join(print.home, 'measured.json'))).digest('hex').slice(0, 12), read = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
  const score = { scan, reference: print.url, target, checked: new Date().toISOString(), pass, total, rows: rows.map(({ id, view, section, pass, error, note }) => ({ id, view, section, pass, error, note })), unjudged: unjudged.map(({ id, view, note }) => ({ id, view, note })), craft: craft.failed ? craft : { pass: craft.pass, total: craft.total, percent: craft.percent, rows: craft.rows }, states }, text = JSON.stringify(score, null, 2);
  mkdirSync(print.proof, { recursive: true }); writeFileSync(file('latest.json'), text);
  const before = existsSync(file('first-try.json')) ? read(file('first-try.json')) : null; if (before?.scan === scan) return { pass: before.pass, total: before.total, craft: before.craft?.percent ?? null };
  writeFileSync(file('first-try.json'), text); return null;
}
