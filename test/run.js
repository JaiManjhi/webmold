// The internal boxes test. Not part of the product.
//   node test/run.js scan <url> <name>            runs the real scan and keeps its result
//   node test/run.js score <name> <same|tall|long>  scores the boxes page against the live site
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, newShelf, openPage, VIEWS } from '../src/browser.js';
import { toMotion } from '../src/motionfile.js';
import { scan } from '../src/scan.js';
import { scoreView } from './score.js';

const [,, job, a, b] = process.argv, name = job === 'scan' ? b : a;
const CONDITIONS = { same: { name: 'same size' }, tall: { name: 'other screen height', heights: { desktop: 1000, mobile: 760 } }, long: { name: 'sections 20% taller', stretch: [.28, .12, .2] } };
const out = new URL(`./results/${name}/`, import.meta.url), save = (file, data) => writeFileSync(new URL(file, out), JSON.stringify(data, null, 1)); mkdirSync(out, { recursive: true });
const t0 = Date.now(), time = () => +((Date.now() - t0) / 1000).toFixed(1);

if (job === 'scan') {
  const times = {}, r = await scan(a, { folder: fileURLToPath(out), tell: (event, d) => { if (process.env.LOUD) console.error(time(), event, d.view ?? '', d.name ?? ''); if (event !== 'stage') times[`${event}${d.view ? ' ' + d.view : ''}`] = time(); } });
  save('scan.json', { url: a, seconds: r.seconds, answered: r.answered, times, sectionTokens: r.sectionTokens, honest: r.honest.map(h => ({ ...h, notes: h.notes.map(({ picture, ...n }) => n) })), warnings: r.warnings, results: r.results.map(({ view, scenes, review, left, cards, frames, demos, sections, times }) => ({ view, scenes, review, left, cards, frames, demos, sections, times })) });
  const kinds = q => ['bar', 'pin', 'scroll', 'steps', 'sequence', 'reveal'].map(t => `${q.scenes.filter(s => s.type === t).length} ${t}`).join(', ');
  console.log(`${name}: scan ${r.seconds}s (the site sent its first answer after ${r.answered}s) ${JSON.stringify(times)}, longest section file ${Math.max(...r.sectionTokens)} tokens`);
  for (const q of r.results) console.log(`  ${q.view.name}: ${q.sections.length} sections, ${q.scenes.length} scenes (${kinds(q)}), page ${q.coarse.end + q.view.height}px`);
  for (const [i, h] of r.honest.entries()) {
    const c = h.coverage, q = r.results[i];
    const of = q => `${q.proven}/${q.detected}`;
    console.log(`  ${h.view}: PROVEN ${of(c.all_scenes)} (scroll ${of(c.scroll_motion)}, pins ${of(c.pinned_blocks)}, bars ${of(c.bars)}, reveals ${of(c.section_reveals)}, of these at page opening ${of(c.page_opening)}), other heights ${c.all_scenes.height_resilient}/${c.all_scenes.proven}, not promised ${JSON.stringify(c.not_promised)}, unmoldable ${c.unmoldable.total}, unclassified ${c.unclassified_movers}, warnings ${c.capture_warnings}${h.verdict ? `. ${h.verdict}` : ''}`);
    console.log(`    parts ${JSON.stringify(c.moving_parts)} times ${JSON.stringify(q.times)}`);
    if (process.env.ALL) { for (const s of q.review) console.log(`    x ${s.id} ${s.type} ${s.items.length}: ${s.reason}`); for (const s of q.scenes) if (!s.proof.height_resilient) console.log(`    ~ ${s.id} ${s.type}: ${s.proof.height_reason}`); for (const u of h.unexplained) console.log(`    ? ${u.text}`); }
  }
  if (r.partly) console.log(`  ! ${r.partly}`);
  for (const w of r.warnings.slice(0, 12)) console.log(`  ! ${w.size} ${w.what}: ${w.error}`);
} else {
  const { url, results } = JSON.parse(readFileSync(new URL('scan.json', out))), { motion, labels } = toMotion(url, results), c = CONDITIONS[b], browser = await launch(), only = process.env.VIEW;
  // CACHED=1 gives the live page its files from memory, like a returning visitor. A diagnostic: the real score always downloads afresh.
  const shelf = process.env.CACHED ? newShelf() : null; if (shelf) { const first = await openPage(browser, url, VIEWS.desktop, { clock: true, shelf }); await first.page.evaluate(async () => { await window.__webmold.opened; for (let y = 0; y < window.__webmold.scrollEnd(); y += 600) { window.__webmold.jump(y); await window.__webmold.wait(200, 50); } }); await first.close(); }
  const scores = await Promise.all(results.filter(r => !only || r.view.name === only).map(result => scoreView({ browser, url, result, motion, labels: labels[result.view.name], folder: out, shelf, condition: { ...c, height: c.heights?.[result.view.name] } }).catch(e => ({ view: result.view.name, condition: c.name, error: e.stack.slice(0, 500), rows: [] }))));
  await browser.close(); save(`${b}${only ? '-' + only : ''}${shelf ? '-cached' : ''}.json`, scores);
  for (const s of scores) {
    const counted = s.rows.filter(r => !r.skip), ok = counted.filter(r => r.pass).length;
    console.log(`== ${name} ${s.view}, ${s.condition}: ${ok}/${counted.length} pass${s.grew ? `, page grew ${s.grew}px` : ''}${s.rows.length - counted.length ? `, ${s.rows.length - counted.length} not comparable` : ''}${s.other ? `, NOT THE PAGE THAT WAS SCANNED: ${s.other}` : ''}${s.error ? ' ERROR ' + s.error : ''}`);
    for (const r of s.rows) if (!r.pass || process.env.ALL) console.log(`  ${r.skip ? 'SKIP' : r.pass ? 'PASS' : 'FAIL'} ${r.id.padEnd(4)}${r.type.padEnd(7)}${r.note}`);
  }
}
console.log(`done in ${time()}s`);
