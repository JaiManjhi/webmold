// Writes the .webmold folder: short files for the agent, exact data for the player and the checker.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Refusal } from './browser.js';
import { report } from './report/report.js';
import { shots, shotsFile } from './report/shots.js';
import { designFile } from './scanner/designfile.js';
import { inSection, interactionsFile, lines } from './scanner/interactions.js';
import { visualsText } from './scanner/visuals.js';
import { sceneItem, sceneLine, sceneParts } from './words.js';

const PLAYER = fileURLToPath(new URL('../player/player.js', import.meta.url)), RECIPES = fileURLToPath(new URL('../recipes', import.meta.url));
const LIMIT = 700;
/** Notes about things that version 1 does not promise. The other notes are things no version can mold. */
const LEFT = new Set(['illustration', 'pattern', 'demo', 'unseen', 'loop', 'cookie']);
/** A careful guess. Real counts are usually a little lower. */
export const tokens = text => Math.ceil(text.length / 3.1);
const json = v => JSON.stringify(v, null, 2) + '\n', image = b64 => Buffer.from(b64, 'base64');

/** Similar things next to each other become one line. */
function fold(items) {
  const out = [], near = (a, b) => Math.abs(a - b) <= Math.max(6, .06 * Math.max(a, b));
  const same = (a, b) => a.kind === b.kind && a.type === b.type && a.weight === b.weight && a.color === b.color && a.bg === b.bg && a.radius === b.radius && (a.type ? true : near(a.box[2], b.box[2]) && near(a.box[3], b.box[3]));
  for (const i of items) { const g = out.find(q => same(q.first, i)); g ? g.all.push(i) : out.push({ first: i, all: [i] }); }
  return out;
}
const look = i => [i.bg, i.border && `border ${i.border}`, i.radius ? `radius ${i.radius > 500 ? 'full' : i.radius}` : '', i.shadow && 'shadow', i.blur].filter(Boolean).join(', ');
function itemLine({ first: i, all }) {
  const n = all.length > 1 ? `${all.length} x ` : '', [x, y, w, h] = i.box, at = `at ${x},${y}`;
  if (i.type) return `- ${n}${i.kind} ${i.type}, weight ${i.weight}${i.track ? `, ${i.track}em` : ''}, ${i.color || ''}${i.align ? `, ${i.align}` : ''}${i.upper ? ', caps' : ''}, about ${Math.round(all.reduce((s, q) => s + q.chars, 0) / all.length)} characters on ${i.lines} line${i.lines > 1 ? 's' : ''}, ${w} wide ${at}`;
  return `- ${n}${i.kind} ${w}x${h} ${at}${look(i) ? `: ${look(i)}` : ''}`;
}
const weigh = g => (/^h\d|headline/.test(g.first.kind) ? 1e7 : g.first.type ? 3e5 + g.first.box[2] * g.first.box[3] : g.first.kind === 'icon' ? 1e3 : g.first.box[2] * g.first.box[3]) * Math.min(3, all(g));
const all = g => g.all.length;

/** Keeps the most telling lines that fit, in page order. */
function fit(groups, room) {
  const lines = groups.map((g, i) => ({ i, w: weigh(g), line: itemLine(g) })), kept = []; let used = 0;
  for (const l of [...lines].sort((a, b) => b.w - a.w)) { const t = tokens(l.line + '\n'); if (used + t > room) continue; used += t; kept.push(l); }
  const left = lines.length - kept.length;
  return [...kept.sort((a, b) => a.i - b.i).map(l => l.line), ...(left ? [`- and ${left} smaller kinds of item, see the picture`] : [])];
}

function sectionFile(s, { title, views, craft, labels, results, notes, touch }) {
  const answers = touch ? inSection(touch, s.id) : '', head = [`# Section ${s.id}`, `Label the section element: data-section="${s.id}"`, ...(answers ? [`Answers a visitor, see interactions.md: ${answers}`] : [])], motion = [], body = [];
  const names = Object.fromEntries(results.flatMap(r => Object.keys(labels[r.view.name].anchors).map(a => [a, a])));
  const wraps = [], lines = [];
  for (const r of results) {
    const v = r.view.name, mine = r.scenes.filter(q => r.sections[q.section].key === s.key), marks = labels[v]; if (!mine.length) continue;
    const back = new Map([...labels[v].sections.map((k, i) => [k, `section ${String(i + 1).padStart(2, '0')}`]), ...Object.entries(marks.anchors).map(([id, keys]) => [keys.length > 1 ? 'set:' + keys.join('|') : keys[0], id])]);
    // The same element doing the same thing on both sizes is one line with two labels.
    for (const q of mine) { const keys = q.items.map(i => i.key).join(), text = sceneLine(q, Object.fromEntries(back)), twin = lines.find(l => l.keys === keys && l.text === text); if (twin) twin.ids.push(q.id); else lines.push({ ids: [q.id], keys, text, opens: q.trigger === 'load', item: sceneItem(q), n: q.type === 'sequence' ? q.items.length : 0, parts: q.type === 'sequence' ? sceneParts(q) : [], fixed: q.proof && !q.proof.height_resilient }); }
    for (const [id, keys] of Object.entries(marks.anchors)) if (!wraps.some(w => w.id === id) && mine.some(q => JSON.stringify(q).includes(JSON.stringify(keys.length > 1 ? 'set:' + keys.join('|') : keys[0]).slice(1, -1)))) { const b = r.runs.base.boxes[keys[0]]; wraps.push({ id, text: `- ${id}: ${keys.length > 1 ? `each of the ${keys.length} matching blocks` : 'the block'} of ${b ? `${b[2]}x${b[3]} at ${b[0]},${b[1]}` : 'this section'}` }); }
  }
  const say = l => [`- ${l.ids.map(id => l.n ? `${id}.1 to ${id}.${l.n}` : id).join(' ')} | ${l.n ? '' : `${l.item} | `}${l.opens ? l.text.replace(', when the page opens', '') : l.text}${l.fixed && !l.opens ? '. Only proven at this height' : ''}`, ...l.parts].join('\n'), scroll = lines.filter(l => !l.opens), opens = lines.filter(l => l.opens);
  const how = lines.length && `Add data-scene="${lines[0].ids.map(id => lines[0].n ? `${id}.1` : id).join(' ')}" to that element. The player does the rest.${lines.some(l => l.n) ? ' A sequence has a number for every part, as listed.' : ''}`, told = [...scroll.map(say), ...(opens.length ? ['When the page opens:', ...opens.map(say)] : [])], extra = [];
  // A section with very many moves continues in a second file, so no single file gets long.
  if (tokens(told.join('\n')) > 400) { let n = 0; const first = []; while (told.length && n + tokens(told[0]) < 330) { n += tokens(told[0]); first.push(told.shift()); }
    while (told.length) { const part = []; n = 0; while (told.length && (!part.length || n + tokens(told[0]) < LIMIT - 60)) { n += tokens(told[0]); part.push(told.shift()); } extra.push([`# Section ${s.id}, more motion`, how, ...part].join('\n') + '\n'); }
    told.push(...first, `More in ${extra.map((_, i) => `${s.id}.more${i ? i + 1 : ''}.md`).join(', ')}`); }
  if (lines.length) motion.push('', '## Motion (D desktop, M mobile)', how, ...told);
  if (wraps.length) motion.push('', 'Also label these blocks with data-anchor:', ...wraps.map(w => w.text));
  const here = notes.filter(n => n.where === s.id); if (here.length) motion.push('', '## Not molded', ...here.slice(0, 3).map(n => `- ${n.text.split('. ')[0]}. Use your own.`), ...(here.length > 3 ? [`- and ${here.length - 3} more, see page.md`] : []));
  const foot = `\nPictures: ${results.filter(r => s.boxes[r.view.name]).map(r => `${s.id}.${r.view.name}.jpg`).join(', ')}`;
  let room = LIMIT - tokens([...head, ...motion, foot].join('\n')) - 40;
  for (const [i, r] of results.entries()) {
    const o = craft[r.view.name].outline[labels[r.view.name].sections.indexOf(s.key)]; if (!o || !s.boxes[r.view.name]) continue;
    const pad = [['top', o.pad[0]], ['bottom', o.pad[1]], ['sides', o.pad[2]]].filter(q => q[1]).map(([n, v]) => `${v} ${n}`).join(', '), intro = `${o.box[2]}x${o.box[3]}, background ${o.ground || 'none'}${pad ? `, padding ${pad}` : ''}${o.layout ? `, ${o.layout}` : ''}`, groups = fold(o.items);
    const share = Math.max(0, Math.round((room - tokens(intro) - 10) * (i === 0 && results.length > 1 ? .66 : 1)));
    body.push('', `## Layout, ${r.view.name}`, intro, ...(share > 30 ? fit(i ? groups.filter(g => g.first.type || g.first.box[2] > 80) : groups, share) : [])); room -= tokens(body.join('\n'));
  }
  return [[...head, ...body, ...motion, foot].join('\n') + '\n', ...extra];
}

const bare = url => { const u = new URL(url); return u.host.replace(/^www\./, '') + u.pathname.replace(/\/+$/, ''); };
/** Was this address scanned in this folder? */
export function isScanned(folder, url) { try { return Object.values(JSON.parse(readFileSync(join(folder, '.webmold', 'webmold.json'), 'utf8')).pages).some(p => bare(p.url) === bare(url)); } catch { return false; } }
/** Finds a page that was scanned before. Without an address there must be just one. */
export function readBlueprint(folder, url = null) {
  const root = join(folder, '.webmold'), file = join(root, 'webmold.json'), read = f => JSON.parse(readFileSync(f, 'utf8'));
  if (!existsSync(file)) throw new Refusal(`No scan found in ${folder}. Run this first: webmold scan ${url ?? '<reference-url>'}`);
  const pages = Object.entries(read(file).pages), hit = pages.find(([, p]) => url && bare(p.url) === bare(url)) ?? (!url && pages.length === 1 ? pages[0] : null);
  if (!hit) throw new Refusal(url ? `${url} has not been scanned in this folder (found: ${pages.map(p => p[1].url).join(', ')}). Run this first: webmold scan ${url}` : `This folder holds ${pages.length} scanned pages. Say which one: webmold check <reference-url> <your-page>`);
  const [slug, page] = hit, home = join(root, 'pages', slug), measured = read(join(home, 'measured.json'));
  if (!Object.values(measured.views).every(v => v.walk)) throw new Refusal(`The scan in this folder was made by an older version. Run it again: webmold scan ${page.url}`);
  return { slug, url: page.url, home, proof: join(root, 'proof', slug), measured, motion: read(join(home, 'motion.json')), coverage: read(join(home, 'coverage.json')) };
}

/** The folder name of a page. Two sites may both have a home page, so the second one gets its site's name. */
export function pageFolder(folder, url, name) {
  let pages = {}; try { ({ pages } = JSON.parse(readFileSync(join(folder, '.webmold', 'webmold.json'), 'utf8'))); } catch { /* the first scan here */ }
  const known = Object.entries(pages).find(([, p]) => bare(p.url) === bare(url)); if (known) return known[0];
  return pages[name] ? `${bare(url).split('/')[0].replace(/[^\w-]+/g, '-')}${name === 'home' ? '' : `-${name}`}` : name;
}
/** What the last scan of this page left for the checker, if there was one. */
export function lastScan(folder, slug) { try { return JSON.parse(readFileSync(join(folder, '.webmold', 'pages', slug, 'measured.json'), 'utf8')); } catch { return null; } }

/** Keeps the last scan, because a page may have been built with it. */
export function setAside(folder, slug) { const to = join(folder, '.webmold', 'before', slug); rmSync(to, { recursive: true, force: true }); cpSync(join(folder, '.webmold', 'pages', slug), to, { recursive: true }); }

/** Returns what was written, for the closing summary. */
export function writeBlueprint({ folder, url, page: slug, results, list, motion, labels, craft, made = { system: null, drawn: [], touch: null }, notes, verdict, unexplained, coverage, warnings, seconds }) {
  const root = join(folder, '.webmold'), home = join(root, 'pages', slug), parts = join(home, 'sections');
  rmSync(home, { recursive: true, force: true }); mkdirSync(parts, { recursive: true }); // only this page's own scan results
  const old = existsSync(join(root, 'webmold.json')) ? JSON.parse(readFileSync(join(root, 'webmold.json'), 'utf8')) : { version: 1, pages: {} };
  old.pages[slug] = { url, scanned: new Date().toISOString().slice(0, 10), seconds, sizes: results.map(r => `${r.view.width}x${r.view.height}`) };
  writeFileSync(join(root, 'webmold.json'), json(old));
  const host = new URL(url).host.replace(/^www\./, '') || 'the reference';
  writeFileSync(join(root, 'system.json'), json({ ...craft[results[0].view.name].system, ...(made.system ? { roles: made.system } : {}) }));
  if (made.system) { writeFileSync(join(home, 'design.json'), json(made.system)); writeFileSync(join(home, 'DESIGN.md'), designFile({ host, tokens: made.system, touch: made.touch && { motion: made.touch.motion, lines: lines(made.touch) } })); }
  made.drawn.forEach((v, i) => { if (v.picture) { v.file = `visual-${i + 1}.jpg`; writeFileSync(join(home, v.file), image(v.picture)); } delete v.picture; }); writeFileSync(join(home, 'visuals.json'), json(made.drawn)); cpSync(RECIPES, join(root, 'recipes'), { recursive: true });
  if (made.touch) { for (const s of made.touch.states) { if (s.picture) { s.file = `state-${s.id}.jpg`; writeFileSync(join(home, s.file), image(s.picture)); } delete s.picture; } writeFileSync(join(home, 'interactions.json'), json(made.touch)); writeFileSync(join(home, 'interactions.md'), interactionsFile(made.touch, host)); }
  if (!existsSync(join(root, 'brand.json'))) writeFileSync(join(root, 'brand.json'), json({ name: '', tagline: '', thesis: { what: '', who: '', idea: '' }, facts: [], voice: '', colors: { background: '', text: '', accent: '' }, fonts: { headings: '', body: '' }, images: './images' })); // yours: never overwritten
  copyFileSync(PLAYER, join(root, 'player.js'));

  const sizes = [];
  for (const s of list) {
    sectionFile(s, { craft, labels, results, notes, touch: made.touch }).forEach((text, i) => { sizes.push(tokens(text)); writeFileSync(join(parts, `${s.id}${i ? `.more${i > 1 ? i : ''}` : ''}.md`), text); });
    for (const r of results) { const i = r.sections.findIndex(q => q.key === s.key), pic = r.look.pictures[i]; if (pic) writeFileSync(join(parts, `${s.id}.${r.view.name}.jpg`), image(pic.data)); }
  }
  notes.forEach((n, i) => { if (n.picture) { n.file = `note-${i + 1}.jpg`; writeFileSync(join(home, n.file), image(n.picture)); } });
  writeFileSync(join(home, 'motion.json'), JSON.stringify(motion));
  writeFileSync(join(home, 'measured.json'), JSON.stringify({ url, labels, views: Object.fromEntries(results.map(r => [r.view.name, { scenes: r.scenes, sections: r.sections, walk: r.walk }])) })); // for `check` only

  const bySection = key => (key ? `section ${key}` : 'page'), lineUp = list => list.length ? list.map(n => `- ${n.size}, ${bySection(n.where)}: ${n.text}${n.file ? ` Stills: ${n.file}` : ''}`) : ['- Nothing found.'];
  writeFileSync(join(home, 'coverage.json'), json({ coverage, not_promised: notes.filter(n => LEFT.has(n.what)).map(({ size, what, key, count, box, text }) => ({ size, kind: what === 'pattern' ? 'decorative_pattern' : what, key, ...(count ? { count } : {}), ...(box ? { box } : {}), text })), not_promised_timed_pieces: results.flatMap(r => r.left.map(({ cards, ...p }) => ({ size: r.view.name, ...p }))), unmoldable: notes.filter(n => !LEFT.has(n.what)).map(({ size, what, key, text }) => ({ size, kind: what, key, text })), needs_review: results.flatMap(r => r.review.map(q => ({ size: r.view.name, id: q.id, type: q.type, elements: q.items.length, error: q.proof.error, reason: q.reason }))), unclassified_movers: unexplained.map(({ size, key, keys, text }) => ({ size, key, count: keys?.length ?? 1, text })), capture_warnings: warnings }));
  const page = [`# ${slug}`, `Source: ${url}`, ...(verdict ? ['', `**${verdict}**`] : []), ...(made.system ? ['Colors, type, spacing and depth, by the job they do: DESIGN.md'] : []), ...(made.touch ? ['Hovers, menus, tabs and loops, with CSS: interactions.md'] : []), `Pictures this page needs${made.drawn.length ? `, and ${made.drawn.length} drawn or moving parts to build` : ''}: shots.md`, '', '## Sections, top to bottom',
    ...list.map(s => `- ${s.id}: ${results.filter(r => s.boxes[r.view.name]).map(r => `${r.view.name} ${s.boxes[r.view.name][2]}x${s.boxes[r.view.name][3]}, ${r.scenes.filter(q => r.sections[q.section].key === s.key).length} scenes`).join('; ')}`),
    '', '## What was found', ...Object.entries(coverage).map(([size, c]) => `- ${size}: the referee proved ${c.all_scenes.proven} of ${c.all_scenes.detected} scenes, ${c.all_scenes.height_resilient} of them also at other heights. ${c.not_promised.total} things are not promised, ${c.unmoldable.total} can't be molded, ${c.unclassified_movers} moving parts unclassified.`),
    '', '## Needs review: found, but the referee did not agree', ...(results.some(r => r.review.length) ? results.flatMap(r => r.review.map(q => `- ${r.view.name}, section ${labels[r.view.name] ? r.sections[q.section] && String(list.findIndex(l => l.key === r.sections[q.section].key) + 1).padStart(2, '0') : ''}: ${q.type}, ${sceneItem(q)}. ${q.reason}`)) : ['- Nothing.']),
    '', '## Not promised: moves, and left for you to replace', ...lineUp(notes.filter(n => LEFT.has(n.what))), '', "## Can't be molded", ...lineUp(notes.filter(n => !LEFT.has(n.what))),
    '', '## Unexplained: moves, but WebMold could not say how', ...(unexplained.length ? unexplained.map(u => `- ${u.size}, ${bySection(u.where)}: ${u.text}`) : ['- Nothing found.']), ...(warnings.length ? ['', '## Capture warnings', ...warnings.slice(0, 20).map(w => `- ${w.size}, ${w.what}: ${w.error}`)] : []), ''].join('\n');
  writeFileSync(join(home, 'page.md'), page);

  // The blueprint is complete by now. A report that cannot be drawn must not cost anyone the scan.
  const brief = shots(list, craft, notes); for (const q of brief.list) { const v = made.drawn.find(d => d.section === q.section && d.box.every((n, i) => Math.abs(n - q.box[i]) < 60)); if (v) q.instead = `Build ${v.id} below: ${v.name.toLowerCase()}. ${v.energy[0].toUpperCase()}${v.energy.slice(1)}.`; }
  writeFileSync(join(home, 'shots.md'), shotsFile(brief, host) + visualsText(made.drawn, host));
  let unseen = null; try { writeFileSync(join(home, 'report.html'), report({ url, coverage, results, list, notes, unexplained, verdict, shots: brief, made, scanned: old.pages[slug].scanned, pictured: new Set(readdirSync(parts)) })); } catch (e) { unseen = e.message; }
  return { home, sectionTokens: sizes, pageTokens: tokens(page), shots: brief, unseen };
}
