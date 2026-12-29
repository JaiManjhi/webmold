// The craft score and the interactive checks, each against a copy that is faithful and one with planted mistakes.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check } from '../src/check.js';
import { count } from '../src/craft.js';
import { hostPage } from '../src/host.js';
import { scan } from '../src/scan.js';
import { states } from '../src/states.js';

const folder = mkdtempSync(join(tmpdir(), 'webmold-')), read = f => readFileSync(new URL(`./pages/${f}`, import.meta.url), 'utf8'), open = [], out = {};
const serve = async (name, html) => { mkdirSync(join(folder, name), { recursive: true }); writeFileSync(join(folder, name, 'index.html'), html); const h = await hostPage(join(folder, name)); open.push(h); return h.url; }, swap = (s, pairs) => pairs.reduce((t, [a, b]) => { assert.ok(t.includes(a), `not on the page: ${a}`); return t.replace(a, b); }, s);
// The reference adds a part of its last section only when a visitor comes near, as some pages do. The copies have it from the start.
const LAST = '<h2>The light side</h2>', PART = '<div style="height:420px"></div>', late = swap(read('craft.html'), [['</script></body>', `new IntersectionObserver(([e],o)=>{if(e.isIntersecting){o.disconnect();document.querySelector('#d h2').insertAdjacentHTML('beforebegin','${PART}')}},{rootMargin:'100px'}).observe(document.querySelector('#d'))</script></body>`]]);
// Two things that are easy to read and easy to misread: light words on a dark card inside a light list, and an underline drawn as a thin gradient in the color of the words.
const FAIR = '<ul style="position:absolute;list-style:none;padding:0"><li><div style="background:#16161a;color:#f4f3f0"><span>Light words on a dark card</span></div></li><li><a href="#a" style="color:#0b0b0d;background:linear-gradient(#0b0b0d 0 0) 0 100%/0 2px no-repeat">Dark words with a drawn line</a></li></ul>';
const design = swap(read('craft.html'), [[LAST, PART + LAST + FAIR]]).replace(/<section id="(\w)"/g, (m, id) => `${m} data-section="0${'abcd'.indexOf(id) + 1}"`), touch = read('touch.html');
const flaws = [
  ['h1{font:400 72px/1.02 Georgia', 'h1{font:400 58px/1.3 Nowhere,Arial'], ['.grid{display:grid;grid-template-columns:repeat(3,1fr)', '.grid{display:grid;grid-template-columns:repeat(2,1fr)'], ['.grid{grid-template-columns:1fr}', '.grid{grid-template-columns:1fr;min-width:430px}'],
  ['.quiet{color:#6d6a64', '.quiet{color:#33322f'], ['<a class="cta" href="#b">', '<a class="cta" href="#">'], ['<h3>Second card</h3>', '<img src="gone.png" width="200" height="120" alt=""><h3>Second card</h3>'], ['<canvas id="glow" width="600" height="240"></canvas>', '<div style="height:480px;background:#777"></div><canvas id="glow" hidden></canvas>'],
  ['</header>', '<button style="margin-left:auto;width:24px;height:24px;border:0;background:#555"></button></header>'], ['<h2>The light side</h2>', '<div style="width:min(500px,100%);height:500px;border-radius:50%;filter:blur(80px);background:#7c3aed"></div><h2 style="background:linear-gradient(90deg,#f0f,#0ff);background-clip:text;-webkit-text-fill-color:transparent">The light side</h2><p>Lorem ipsum dolor</p>'],
];
before(async () => {
  const at = await serve('reference', late), two = await serve('answers', touch), [, r] = await Promise.all([scan(at, { folder }), scan(two, { folder: join(folder, 'two') })]), found = JSON.parse(readFileSync(join(r.home, 'interactions.json'), 'utf8'));
  const [same, bad] = [await serve('same', design), await serve('bad', swap(design, flaws))]; out.same = await check({ folder, url: at, target: same }); out.bad = await check({ folder, url: at, target: bad }); out.part = await check({ folder, url: at, target: bad, section: '02' });
  const spot = { navigation: 'header a', card: '.card' }, marks = [...found.hovers.map(h => [h.id, spot[h.kind] ?? (/pull/.test(h.element) ? '#pull' : '.cta')]), ...found.states.map(s => [s.id, { tabs: '[role=tab]:nth-of-type(2)', fold: '#trap', drawer: '#burger' }[s.kind]])], label = `<script>for(const [id,q] of ${JSON.stringify(marks)}){const e=document.querySelector(q);e.dataset.touch=((e.dataset.touch??'')+' '+id).trim()}</script></body>`, names = ['desktop', 'mobile'];
  const good = await serve('good', touch.replace('</body>', label)), worse = await serve('worse', swap(touch, [['.cta:hover{', '.cta.no{'], ['panels[k].hidden=k!==i', 'void 0'], ['.open #sheet{transform:none;visibility:visible;transition:transform 320ms', '.open #sheet{transform:none;visibility:visible;transition:transform 1200ms'], ['@media(prefers-reduced-motion:reduce)', '@media(max-width:1px)']]).replace('</body>', label));
  [out.good, out.worse, out.bare] = await Promise.all([states({ target: good, found, names }), states({ target: worse, found, names }), states({ target: two, found, names })]);
});
after(() => { open.forEach(h => h.close()); rmSync(folder, { recursive: true, force: true }); });
const told = r => r.rows.filter(q => !q.pass && !q.quiet).map(q => `[${q.group ?? q.id}] ${q.place ?? ''} ${q.text ?? q.note}`).join('\n'), says = (group, re) => assert.ok(out.bad.craft.rows.some(r => r.group === group && !r.pass && re.test(`${r.place}: ${r.text}`)), `${group} ${re} is not in:\n${told(out.bad.craft)}`);

test('a faithful copy fails only where the reference breaks a limit itself, and for the words it kept', () => assert.deepEqual([...new Set(out.same.craft.rows.filter(r => !r.pass).map(r => `${r.group} ${r.place}`))].filter(t => !/^(contrast|mobile) /.test(t)), ['habits leftovers'], told(out.same.craft)));
test('a section that grows as a visitor comes near is measured at its full height', () => { const last = out.same.craft.rows.filter(r => r.section === '04' && r.group === 'structure'); assert.ok(last.length >= 2); assert.ok(last.every(r => r.pass), told(out.same.craft)); });
test('says so when the reference has the same weakness', () => assert.ok(out.same.craft.rows.some(r => r.group === 'contrast' && /The reference is weak here too/.test(r.text)), told(out.same.craft)));
test('a wrong headline: size, line height, and a font that never loaded', () => { says('type', /section-01\.h1: is 58px at 1440, the reference 72px/); says('type', /section-01\.h1: line-height is 1\.30/); says('type', /"Nowhere" never loaded, "Arial" is shown/); });
test('a default font is named, with something better to try', () => says('habits', /section-01\.h1: is set in "Arial", the font a page gets when nobody chooses one\. The reference uses "Georgia"/));
test('a card inside a list and a drawn underline are not called hard to read', () => assert.deepEqual(out.same.craft.rows.filter(r => r.group === 'contrast' && r.section === '04' && !r.pass).map(r => r.text), []));
test('a wrong grid', () => says('structure', /section-02: shows 2 columns at 1440, the reference 3/));
test('an overflow on the phone names what causes it', () => says('mobile', /section-02: horizontal overflow of \d+px at 390px, caused by div\.grid/));
test('text that cannot be read', () => says('contrast', /section-03 \.quiet: contrast is 1\.\d:1 at 1440, below 4\.5:1/));
test('a missing picture, a gray box and a dead link', () => { says('assets', /section-02: gone\.png does not load/); says('assets', /section-03: div is an empty \d+x480px box/); says('assets', /section-01: link "Book a cabin" goes to "#"/); });
test('a button too small for a finger', () => says('mobile', /header: button is 24x24px to a finger/));
test('the habits of generated pages', () => { says('habits', /1 purple or blue glow, the reference has none/); says('habits', /1 headline is filled with a gradient/); says('habits', /"Lorem ipsum" is filler/); });
test('craft and motion are two scores', () => { assert.equal(out.bad.pass + out.bad.rows.filter(r => !r.pass).length, out.bad.total); assert.ok(out.bad.rows.every(r => !r.group)); assert.ok(out.bad.craft.percent < out.same.craft.percent); assert.equal(out.bad.craft.total, out.bad.craft.rows.length); });
test('100% means every single check', () => assert.equal(count([...Array(299).fill({ pass: true }), { pass: false }]).percent, 99));
test('one section can be checked alone, with pictures of both pages', () => { assert.ok(out.part.craft.rows.every(r => r.section === '02')); assert.equal(out.part.craft.pictures.length, 4); assert.ok(out.part.craft.pictures.every(existsSync)); });
test('saves both scores next to each other', () => { const s = JSON.parse(readFileSync(join(out.bad.print.proof, 'latest.json'), 'utf8')); assert.equal(s.craft.pass, out.bad.craft.pass); assert.equal(typeof s.pass, 'number'); assert.equal(s.total, out.bad.total); });
test('a faithful copy answers in every way', () => assert.equal(out.good.pass, out.good.total, told(out.good)));
test('finds a hover, tabs, a menu and loops that are wrong', () => { const bad = re => assert.ok(out.worse.rows.some(r => !r.pass && re.test(`${r.name}: ${r.note}`)), `${re} is not in:\n${told(out.worse)}`); bad(/Button: the change of color and movement is missing/); bad(/Tabs: changes at once, the reference takes 200 ms/); bad(/Phone menu: takes 1200 ms, the reference 320 ms/); bad(/2 loops keep running/); });
test('a missing label is said, not guessed', () => assert.match(told(out.bare), /no element is labelled data-touch="H1"/));
