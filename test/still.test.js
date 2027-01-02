// Two pages that used to stop WebMold with an error: one where everything is fixed, so the body has no height, and one whose name holds a comma, a hyphen or an &.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readBlueprint } from '../src/blueprint.js';
import { check } from '../src/check.js';
import { hostPage } from '../src/host.js';
import { scan } from '../src/scan.js';

const folder = mkdtempSync(join(tmpdir(), 'webmold-')), file = new URL('./pages/still.html', import.meta.url), source = readFileSync(file, 'utf8');
let reference, r, out = {};
/** The same page under another name. `words` says where its section label goes, and can put the old name back. */
function rebuild(name, words = t => t) {
  const home = join(folder, name), own = source.replaceAll('Ben &amp; Co-op, Ltd', 'Morning Loaf').replace(/Bread, since[^<]*/, 'Loaves from a small oven').replace(/We bake[^<]*/, 'Somebody gets up early for this, and it is never the same person twice.');
  mkdirSync(home, { recursive: true }); writeFileSync(join(home, 'index.html'), words(own)); return home;
}
before(async () => {
  reference = await hostPage(file.pathname.replace(/^\/(\w:)/, '$1')); r = await scan(reference.url, { folder });
  const run = async (name, words) => { out[name] = await check({ folder, url: reference.url, target: rebuild(name, words) }); };
  await Promise.all([run('clean', t => t.replace('<div class="stage">', '<main data-section="01"><div class="stage">').replace('</body>', '</main></body>')), run('kept', t => t.replace('class="stage"', 'class="stage" data-section="01"').replace('</p>', ' © 2027 Ben &amp; Co-op, Ltd</p>')),
    run('fallen', t => t.replace('<div class="stage">', '<main data-section="01"></main><div class="stage">'))]);
});
after(() => { reference.close(); rmSync(folder, { recursive: true, force: true }); });

test('a page with everything fixed is one section, as large as the screen', () => { for (const { view, sections } of r.results) { assert.equal(sections.length, 1); assert.deepEqual(sections[0].box, [0, 0, view.width, view.height]); } });
test('its opening is found, proven and filed under that section', () => { const { scenes } = readBlueprint(folder, reference.url).motion.views.desktop; assert.ok(scenes.length >= 1); assert.ok(scenes.every(s => s.proven && s.section === '01'), JSON.stringify(scenes)); });
test('the craft check looks inside that section instead of skipping it', () => { for (const view of ['desktop', 'mobile']) for (const group of ['structure', 'contrast']) assert.ok(out.clean.craft.rows.some(q => q.view === view && q.group === group && q.section === '01'), `${group}, ${view}`); });
test('the label may sit on the fixed block or on a wrapper around it', () => { for (const k of ['clean', 'kept']) assert.deepEqual(out[k].craft.rows.filter(q => !q.pass && q.group === 'structure'), []); });
test('a section that holds nothing is still called too short', () => assert.ok(out.fallen.craft.rows.some(q => !q.pass && /is 0px high at 1440/.test(q.text)), JSON.stringify(out.fallen.craft.rows.filter(q => !q.pass))));
test('a name with a comma, a hyphen and an & does not stop the check', () => { assert.equal(out.clean.leftovers.name, null); assert.ok(out.clean.craft.total > 0, JSON.stringify(out.clean.craft)); });
test('and that name is still found where it was left behind', () => { assert.equal(out.kept.leftovers.name, 'Ben & Co-op, Ltd'); assert.ok(out.kept.craft.rows.some(q => !q.pass && /Ben & Co-op, Ltd/.test(q.text)), JSON.stringify(out.kept.craft.rows.filter(q => !q.pass))); });
