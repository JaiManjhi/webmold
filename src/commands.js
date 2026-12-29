// The four commands: what they print and how they end. The work itself is in init.js, scan.js, check.js and compare.js.
import { existsSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Refusal } from './browser.js';
import { address } from './host.js';
import { gap, headline, many, next, row, secs, status, title } from './print.js';
import { tally } from './report/tally.js';

const SIZE = { desktop: 'Desktop', mobile: 'Phone' }, STAGE = { Opening: ['Opened', 'both pages'], Measuring: ['Measured', 'both pages'], Filming: ['Filmed', 'frame by frame'], Finishing: ['Finished', 'the video'] }, SHOWN = 16, KIND = { bar: 'Stays on screen', pin: 'Holds still', scroll: 'Follows the scroll', steps: 'Takes turns', reveal: 'Plays on time', sequence: 'Plays on time' };
const near = file => relative(process.cwd(), file).replaceAll('\\', '/'), host = text => URL.canParse(text) ? new URL(text).host.replace(/^www\./, '') || text.split('/').pop() : text, quoted = text => /\s/.test(text) ? `"${text}"` : text;
const ORDER = ['mobile', 'assets', 'contrast', 'type', 'structure', 'habits'], upper = s => s[0].toUpperCase() + s.slice(1);
const listed = (counts, words) => Object.entries(words).filter(([k]) => counts[k]).map(([k, [one, more]]) => many(counts[k], one, more)).join(', ');

export async function init() {
  const { init } = await import('./init.js'), rows = init(process.cwd());
  title('webmold init', 'this folder is ready for your coding agent');
  for (const r of rows) row(r.done === 'kept' ? 'odd' : r.done === 'unchanged' ? 'none' : 'ok', r.name, r.file, r.done === 'kept' ? 'left alone, another skill has this name' : r.done);
  next('Read a page you admire:', 'npx webmold scan <reference-url>'); return 0;
}

/** A folder means the page inside it. Without this the browser shows a list of files, and the scan reads that. */
function inside(path) {
  if (!statSync(path).isDirectory()) return path; const page = join(path, 'index.html');
  if (!existsSync(page)) throw new Refusal(`There is no index.html in ${path}.`); return page;
}

export async function scan([url]) {
  if (!url) throw new Refusal('Which page? For example: npx webmold scan linear.app');
  const { scan } = await import('./scan.js'), whole = existsSync(url) ? pathToFileURL(resolve(inside(url))).href : address(url), begun = Date.now(), name = host(whole), left = new Set(Object.keys(SIZE)); title('webmold scan', name); status('Opening the page');
  const done = await scan(whole, {
    folder: process.cwd(),
    tell(event, d) {
      if (event === 'open') { row('ok', 'Page open', d.title.slice(0, 60), secs(Date.now() - begun)); status('Reading how it moves'); }
      if (event === 'motion') { row('ok', `${SIZE[d.view]} read`, many(d.scenes.length + d.review.length, 'moving scene'), secs(Date.now() - begun)); left.delete(d.view); status(left.size ? `Reading the ${[...left].map(v => SIZE[v].toLowerCase()).join(' and ')} page` : 'Taking pictures'); }
    },
  });
  const n = tally(Object.fromEntries(done.results.map((r, i) => [r.view.name, done.honest[i].coverage]))); gap();
  if (n.found) headline(`${n.proven} of ${n.found} scenes proven`, 'Each was rebuilt from this scan and matched the live page within 5%.'); else headline('Nothing here moves with the scroll', 'Layout, type and colors were read all the same.');
  gap(); if (n.found - n.proven) row('odd', 'Not proven', many(n.found - n.proven, 'scene'));
  if (n.never.total) row('no', "Can't be molded", listed(n.never, { canvas: ['canvas or 3D scene', 'canvases or 3D scenes'], video: ['video'], rest: ['other part'] }), 'use your own');
  if (n.later.total) row('none', 'Left to you', `${many(n.later.total, 'thing')} such as demos, loops and small drawings`);
  if (n.odd) row('odd', 'Unexplained', `${many(n.odd, 'moving part')}. Look at the reference there`);
  if (done.warnings.length) row('odd', 'Warnings', `${many(done.warnings.length, 'picture or reading')} failed. See page.md`);
  if (done.missing.length) row('bad', 'Half a scan', `Only the ${done.results.map(r => SIZE[r.view.name].toLowerCase()).join()} page was read`);
  for (const text of [done.partly, done.honest[0].verdict].filter(Boolean)) row('odd', 'Note', text);
  if (done.renamed.length) row('odd', 'Labels changed', `This page was scanned here before, and some labels are gone: ${done.renamed.join(' ')}. A page you built with them no longer matches. The old scan is in .webmold/before/${done.page}. To go on with it, copy it over .webmold/pages/${done.page}`);
  gap(); if (done.unseen) row('odd', 'Report', `The scan is fine, but its report could not be drawn: ${done.unseen}`); else row('', 'Report', `${near(done.home)}/report.html`, 'open it in your browser'); const { system, touch, drawn } = done.made; if (system) row('', 'Design system', `${near(done.home)}/DESIGN.md`, `${many(Object.keys(system.colors).length, 'color')}, ${many(Object.keys(system.type).length, 'type role')}`);
  if (touch) row('', 'Interactions', `${near(done.home)}/interactions.md`, `${many(touch.hovers.length, 'hover')}, ${many(touch.states.length, 'part')} to open, ${many(touch.ambient.length, 'loop')}`); row('', 'Shot list', `${near(done.home)}/shots.md`, drawn.length ? `and ${many(drawn.length, 'drawn part')} to build yourself` : ''); row('', 'Time', `${done.seconds}s${done.answered > 3 ? `, of which ${done.answered}s waiting for the site` : ''}`);
  next('Tell your coding agent:', `Rebuild ${name} for my brand with the webmold skill.`);
  return done.missing.length ? 4 : 0; // half a scan must not look like a whole one to a script either
}

/** `check <reference> <yours>`, or `check <yours>` when only one page was scanned here. */
function pair(args, command) {
  const words = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--section'), section = args.includes('--section') ? args[args.indexOf('--section') + 1]?.padStart(2, '0') : null;
  if (!words.length) throw new Refusal(`Which pages? For example: npx webmold ${command} linear.app http://localhost:3000`);
  return { folder: process.cwd(), url: words.length > 1 ? address(words[0]) : null, target: words.at(-1), section, phone: args.includes('--mobile') };
}
/** What the score leaves out, from the scan's own notes. */
export function notScored({ print, unjudged, craft }) {
  const n = tally(print.coverage.coverage), open = n.found - n.proven, parts = [listed(n.never, { canvas: ['canvas or 3D scene', 'canvases or 3D scenes'], video: ['video'], rest: ["other part that can't be molded", "other parts that can't be molded"] })];
  if (n.later.total) parts.push(`${many(n.later.total, 'thing')} left to you (demos, loops, small drawings)`); if (open) parts.push(`${many(open, 'scene')} the scan could not prove`); if (n.odd) parts.push(many(n.odd, 'unexplained moving part'));
  if (unjudged.length) parts.push(`${many(unjudged.length, 'scene')} the reference did not play this time`);
  return [...parts.filter(Boolean), craft && !craft.failed ? 'your colors and words' : 'layout, colors and words'].join(', ');
}

export async function check(args) {
  const { check } = await import('./check.js'), ask = pair(args, 'check'), begun = Date.now(); title('webmold check', `${ask.target}${ask.section ? `, section ${ask.section}` : ''}`); status('Measuring both pages');
  const r = await check({ ...ask, tell: (who, view) => { if (who === 'look') return status('Looking at type, layout, contrast and what answers a visitor'); if (who === 'craft') return row('ok', `${SIZE[view]} design`, 'both pages', secs(Date.now() - begun)); row('ok', `${SIZE[view]} read`, who === 'mine' ? 'your build' : 'reference', secs(Date.now() - begun)); status('Measuring both pages'); } }), bad = r.rows.filter(q => !q.pass), all = !bad.length && r.total > 0;
  const { craft: c, states: t } = r; gap(); headline(r.total ? `Motion  ${r.pass} of ${r.total} scenes match` : 'Motion  nothing to score in this section', `Scroll motion within 5% of ${host(r.print.url)}.${ask.section ? '' : r.first ? ` The first try was ${r.first.pass} of ${r.first.total}.` : ' This is the first try, and it is kept for good.'}`); gap();
  if (c.failed) row('odd', 'Craft', `could not be read, and says nothing about your page: ${c.failed}`); else { headline(`Craft  ${c.pass} of ${c.total} checks, ${c.percent}%`, 'Type, structure, contrast, the phone, pictures and links, and the habits that give a generated page away. A score of its own.'); gap(); }
  if (t?.failed) row('odd', 'Interactions', `could not be tried: ${t.failed}`); else if (t?.total) { headline(`Interactions  ${t.pass} of ${t.total} answer as measured`, 'Hovers, tabs, menus, the phone menu and reduced motion, tried on your page.'); gap(); } else if (!t) row('none', 'Interactions', 'not tried. This scan is older than that check, so scan the reference again');
  for (const q of r.rows.filter(q => !q.pass || ask.section)) row(q.pass ? 'ok' : 'bad', '[motion]', `section-${q.section}.${q.id}: ${KIND[q.type]}. ${q.pass ? `Off by ${(q.error * 100).toFixed(1)}%, the limit is 5%` : upper(q.note)}`);
  for (const q of t?.rows ?? []) if (!q.pass || ask.section) row(q.pass ? 'ok' : 'bad', '[interaction]', `${q.section ? `section-${q.section}.` : ''}${q.id === 'still' ? '' : `${q.id} `}${q.name}: ${q.pass ? 'answers as measured' : q.note}`);
  const flaws = (c.rows ?? []).filter(q => !q.pass && !q.quiet).sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group)); for (const q of flaws.slice(0, SHOWN)) row('bad', `[craft/${q.group}]`, `${q.place}: ${q.text}`); if (flaws.length > SHOWN) row('', '', `and ${many(flaws.length - SHOWN, 'more craft line')} in latest.json`);
  for (const s of r.sections) row('bad', 'No label', `No element is labelled data-section="${s.lost.join('", "')}" (${SIZE[s.view].toLowerCase()})`);
  const { sentences, pictures, name } = r.leftovers, left = [sentences.length && `${many(sentences.length, 'sentence')} of the reference, such as "${sentences[0].slice(0, 60)}"`, pictures.length && `${many(pictures.length, 'picture')} of the reference, such as ${pictures[0].split('/').pop()}`, name && `its name, ${name}`].filter(Boolean);
  if (left.length) row('bad', 'Left over', left.join('; ')); for (const file of c.pictures ?? []) row('', file === c.pictures[0] ? 'Look at' : '', near(file));
  row('none', 'Not scored', notScored(r)); for (const q of r.unjudged) row('', '[motion]', `section-${q.section}.${q.id}: ${q.note}`);
  gap(); if (!ask.section) row('', 'Every number', near(`${r.print.proof}/latest.json`)); row('', 'Time', `${r.seconds}s${ask.section ? '. One section only, so no score was saved' : ''}`);
  const fine = all && !left.length && !flaws.length && (!t?.rows || t.pass === t.total);
  if (all && !left.length && !ask.section && !flaws.length) next('Film both pages side by side:', `npx webmold compare ${ask.url ? `${host(r.print.url)}${new URL(r.print.url).pathname.replace(/\/$/, '')} ` : ''}${quoted(ask.target)}`); else next(fine ? 'Build the next section, then check it.' : 'Fix the lines marked with ' + (process.stdout.isTTY ? 'a cross' : 'FAIL') + ', then check again.');
  return bad.length || r.unjudged.length === r.rows.length + r.unjudged.length ? 1 : 0;
}

export async function compare(args) {
  const { compare } = await import('./compare.js'), ask = pair(args, 'compare'), begun = Date.now(); title('webmold compare', `${ask.url ? host(ask.url) : 'the reference'} and ${ask.target}`); let last = null;
  const done = () => { if (last) row('ok', ...STAGE[last], secs(Date.now() - begun)); };
  const r = await compare({ ...ask, tell: (label, share = null) => { if (label !== last) { done(); last = label; } status(`${label} ${STAGE[label][1]}`, share); } }); done();
  gap(); headline(r.score ?? 'Not scored', r.score ? 'Motion is scroll motion within 5%. Craft is design next to the reference. Both measured just now.' : 'This only shows the two pages side by side. For a score, scan the reference and build with its labels.'); gap();
  row('', 'Video', near(r.file), `${r.length}s, ${r.megabytes} MB`); if (r.rest) row('none', 'Not scored', r.rest); row('', 'Time', `${r.seconds}s`); gap();
  return 0;
}
