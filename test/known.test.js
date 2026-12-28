// Pages with planted answers. Anything planted that the scan neither molds nor mentions is a silent miss.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan } from '../src/scan.js';

const page = name => new URL(`./pages/${name}.html`, import.meta.url).href, folders = [];
const run = async (name, sizes) => { const folder = mkdtempSync(join(tmpdir(), 'webmold-')); folders.push(folder); const r = await scan(page(name), { folder, sizes }); return { ...r, text: readFileSync(join(r.home, 'page.md'), 'utf8') }; };
let known, wheel, sealed;
before(async () => { [known, wheel, sealed] = await Promise.all([run('known', ['desktop']), run('wheel', ['desktop']), run('sealed', ['desktop'])]); });
after(() => folders.forEach(f => rmSync(f, { recursive: true, force: true })));

const scenes = () => known.results[0].scenes, odd = () => known.honest[0].unexplained.map(u => u.text).join('\n'), notes = () => known.honest[0].notes;
test('finds the scroll-linked box and where it stops', () => { const s = scenes().find(q => q.type === 'scroll' && q.ch[0].c === 'ty'); assert.ok(s); assert.ok(Math.abs(s.ch[0].ramps[0].to - 200) < 4); assert.ok(Math.abs(s.ch[0].ramps[0].end.px - 500) < 15); });
test('finds the timed reveal, its timing and its rule', () => { const s = scenes().find(q => q.type === 'reveal' && q.trigger !== 'load'); assert.ok(s); assert.equal(Math.round(s.parts[0].duration), 600); assert.ok(s.off <= 40, `off by ${s.off}px`); });
test('finds the pinned box', () => assert.ok(scenes().some(q => q.type === 'pin' && /top: 120px/.test(q.css))));
test('reports the box moved with left', () => assert.match(odd(), /#sneaky/));
test('reports the circle moved inside the drawing', () => assert.match(odd(), /ring|circle/));
test('reports the counter that changes on its own', () => assert.match(notes().find(n => n.what === 'counter')?.text ?? odd(), /keeps changing by itself/));
test('notes the WebGL canvas, the strip and the decoration', () => { for (const what of ['canvas', 'loop', 'pseudo']) assert.ok(notes().some(n => n.what === what), what); });
test('invents nothing', () => { assert.ok(known.honest[0].unexplained.length <= 5, odd()); });
test('says plainly that a wheel-only 3D page cannot be molded', () => { assert.match(wheel.text, /does not scroll/); assert.match(wheel.text, /3D/); assert.match(wheel.text, /three\.js/); });
test('sees a 3D canvas that is sealed away and appears late', () => { assert.match(sealed.text, /does not scroll/); assert.match(sealed.text, /3D/); });
test('calls a demo that runs on a clock what it is', () => { const demo = notes().find(n => n.what === 'demo'); assert.ok(demo); assert.match(demo.text, /by itself/); assert.ok(!scenes().some(s => s.items.some(i => i.key.startsWith(demo.key + '>')))); });
test('section files stay under 700 tokens', () => assert.ok(Math.max(...known.sectionTokens) <= 700));
test('finds the bar that never moves', () => assert.ok(scenes().some(q => q.type === 'bar' && /top: 0px/.test(q.css))));
test('reports the button that appears inside the bar', () => assert.match(odd(), /#late.*appears/));
test('finds the bar that becomes sticky late', () => assert.ok(scenes().some(q => q.type === 'bar' && /top: 60px/.test(q.css))));
