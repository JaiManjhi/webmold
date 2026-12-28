// `check` against a planted reference and three rebuilds of it: a faithful one, a longer one in other colors, and one with planted mistakes.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check } from '../src/check.js';
import { hostPage } from '../src/host.js';
import { readBlueprint } from '../src/blueprint.js';
import { scan } from '../src/scan.js';

const folder = mkdtempSync(join(tmpdir(), 'webmold-')), source = readFileSync(new URL('./pages/shop.html', import.meta.url), 'utf8');
let reference, results = {};
/** A rebuild: the reference without its own motion, with our labels and player. */
function rebuild(name, print, { css = '', drop = [], motion = m => m, words = t => t } = {}) {
  const home = join(folder, name), marks = print.measured.labels.desktop, list = [...Object.entries(marks.scenes).map(([id, keys]) => ['scene', id, keys]), ...marks.sections.map((k, i) => ['section', String(i + 1).padStart(2, '0'), [k]]), ...Object.entries(marks.anchors).map(([id, keys]) => ['anchor', id, keys])].filter(q => !drop.includes(q[1]));
  const label = `const find = path => path.split('>').filter(Boolean).reduce((n, step) => [...n.children].filter(c => !/SCRIPT|STYLE/.test(c.tagName))[+step.split(':')[1]], document.body); for (const [kind, id, keys] of ${JSON.stringify(list)}) for (const k of keys) { const el = find(k); el.dataset[kind] = [el.dataset[kind], id].filter(Boolean).join(' '); }`;
  mkdirSync(home, { recursive: true }); copyFileSync(new URL('../player/player.js', import.meta.url), join(home, 'player.js')); writeFileSync(join(home, 'motion.json'), JSON.stringify(motion(structuredClone(print.motion))));
  writeFileSync(join(home, 'index.html'), words(source.replace(/<(style|script) data-motion>[\s\S]*?<\/\1>/g, '')).replace('</head>', `<style>${css}</style></head>`).replace('</body>', `<script>${label}</script><script src="player.js" data-motion="motion.json"></script></body>`));
  return home;
}
const own = t => t.replace('Plantedshop', 'Mine').replace(/A headline[^<]*/, 'My own words up here').replace(/A line of[^<]*/, 'Something else entirely').replace('Proof comes in as you scroll', 'Mine').replace(/A box with[^<]*/, 'Mine too').replace(/Card (\w+) says something/g, 'Mine $1');
before(async () => {
  reference = await hostPage(new URL('./pages/shop.html', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
  await scan(reference.url, { folder, sizes: ['desktop'] }); const print = readBlueprint(folder, reference.url), run = async (name, how) => { results[name] = await check({ folder, url: reference.url, target: rebuild(name, print, how) }); };
  await run('same', { words: own });
  await Promise.all([
    run('longer', { words: own, css: '#top{height:1100px}#proof{height:1200px}body{background:#101418;color:#fff}', motion: m => JSON.parse(JSON.stringify(m).replaceAll('rgb(150, 150, 150)', 'rgb(60, 90, 160)').replaceAll('rgb(20, 20, 20)', 'rgb(255, 120, 60)')) }),
    run('broken', { motion: m => { const all = m.views.desktop.scenes, slide = all.find(s => s.type === 'scroll'), [list] = all.filter(s => s.type === 'sequence'), reveal = all.find(s => s.type === 'reveal' && s.trigger !== 'load'); slide.ch[0].ramps[0].to *= .8; reveal.parts.forEach(p => { p.duration *= 1.6; }); list.trigger.px -= 90; return m; }, css: '#menu{top:260px}', drop: print.motion.views.desktop.scenes.filter(s => s.type === 'sequence').slice(1, 2).map(s => `${s.id}.2`) }),
  ]);
});
after(() => { reference.close(); rmSync(folder, { recursive: true, force: true }); });
const told = r => r.rows.map(q => `${q.pass ? 'pass' : 'FAIL'} ${q.id} ${q.type} ${(q.error * 100).toFixed(1)}% ${q.pass ? '' : q.note}`).join('\n'), bad = type => results.broken.rows.find(r => r.type === type && !r.pass);

test('the scan found enough to judge', () => assert.ok(results.same.total >= 6, told(results.same)));
test('a faithful rebuild passes everywhere', () => { assert.equal(results.same.pass, results.same.total, told(results.same)); assert.equal(results.same.unjudged.length, 0); });
test('a longer page in other colors passes too', () => assert.equal(results.longer.pass, results.longer.total, told(results.longer)));
test('a slide that goes 20% too short fails', () => assert.match(bad('scroll')?.note ?? told(results.broken), /average error/));
test('a reveal that takes 60% longer fails', () => assert.match(bad('reveal')?.note ?? told(results.broken), /curve is/));
test('a list that switches 90px late fails', () => assert.match(bad('sequence')?.note ?? told(results.broken), /of a screen away/));
test('a block pinned at the wrong height fails', () => assert.match(bad('pin')?.note ?? told(results.broken), /your page 26\dpx/));
test('a missing label fails and says which one', () => assert.ok(results.broken.rows.some(r => !r.pass && /not labelled: D\d+\.2/.test(r.note)), told(results.broken)));
test('the header still passes on the broken page', () => assert.ok(results.broken.rows.find(r => r.type === 'bar')?.pass, told(results.broken)));
test('finds copied sentences and the old name', () => { assert.ok(results.broken.leftovers.sentences.length >= 3); assert.equal(results.same.leftovers.sentences.length, 0, results.same.leftovers.sentences.join('; ')); });
test('keeps the first score for good', () => { assert.equal(results.same.first, null); assert.equal(results.longer.first.pass, results.same.pass); assert.equal(JSON.parse(readFileSync(join(folder, '.webmold/proof/' + readBlueprint(folder).slug + '/first-try.json'))).pass, results.same.pass); });
