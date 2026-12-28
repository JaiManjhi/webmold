// The design system, against a page whose values are known.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { briefs } from '../src/scanner/visuals.js';
import { scan } from '../src/scan.js';
import { ratio } from '../src/scanner/color.js';
import { licence, standIns } from '../src/scanner/fonts.js';

let folder, r, t, md, visuals;
before(async () => { folder = mkdtempSync(join(tmpdir(), 'webmold-')); r = await scan(new URL('./pages/craft.html', import.meta.url).href, { folder }); const read = n => readFileSync(join(r.home, n), 'utf8'); t = JSON.parse(read('design.json')); md = read('DESIGN.md'); visuals = JSON.parse(read('visuals.json')); });
after(() => rmSync(folder, { recursive: true, force: true }));
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`);

test('names every color by its job', () => {
  const is = (name, value) => assert.equal(t.colors[name]?.value, value, name); assert.equal(t.mode, 'dark');
  is('bg.canvas', '#0b0b0d'); is('bg.surface', '#16161a'); is('bg.inverse', '#f4f3f0'); is('text.primary', '#f4f3f0'); is('text.secondary', '#a5a29b'); is('text.muted', '#6d6a64'); is('text.inverse', '#0b0b0d'); is('accent.primary', '#e98a63'); is('border.hairline', 'rgba(255, 255, 255, 0.08)');
  assert.equal(t.colors['bg.glass'].blur, 14); assert.equal(t.colors['bg.glass'].saturate, 1.4);
});
test('does not claim colors the page does not have', () => assert.ok(!Object.keys(t.colors).some(k => k.startsWith('status.'))));
test('measures the contrast of pairs that are really there', () => { const weak = t.contrast.filter(c => !c.passes); assert.deepEqual(weak.map(c => c.text), ['text.muted']); near(t.contrast.find(c => c.text === 'text.primary' && c.on === 'bg.canvas').ratio, ratio([244, 243, 240, 1], [11, 11, 13, 1]), .02); });
test('gives every type size its role, on both screens', () => {
  const size = n => [t.type[n].fontSize.desktop, t.type[n].fontSize.mobile]; assert.deepEqual(size('display.xl'), [72, 40]); assert.deepEqual(size('heading.section'), [44, 30]); assert.equal(size('heading.card')[0], 20); assert.equal(size('body.base')[0], 17); assert.equal(size('body.lg')[0], 22); assert.equal(size('button.label')[0], 15); assert.equal(size('label.eyebrow')[0], 12);
  near(t.type['display.xl'].lineHeight.desktop, 1.02, .01); assert.equal(t.type['display.xl'].letterSpacing, '-0.03em'); assert.equal(t.type['label.eyebrow'].textTransform, 'uppercase');
});
test('reads corners, depth and room', () => { assert.equal(t.radius.card, 14); assert.equal(t.radius.button, 999); assert.ok(Object.entries(t.depth).some(([k, d]) => /^shadow/.test(k) && /inset/.test(d.css) && /48px/.test(d.css))); assert.equal(t.room.container, 1200); assert.equal(t.room.desktop.sectionPadding, 120); assert.equal(t.room.mobile.side, 20); assert.equal(t.room.gridGap, 24); assert.equal(t.room.columns[1], 3); assert.equal(t.room.columnsMobile[1], 1); });
test('tells free fonts from paid ones and finds a stand-in of the same width', () => {
  assert.equal(licence('Inter').licence, 'open'); assert.equal(licence('sohne-var').licence, 'paid'); const [best] = standIns({ x: .525, width: .53, weight: 400, track: 0 }, { kind: 'sans' }); assert.ok(best.size > .9 && best.size < 1.12); assert.ok(!/^(Inter|Geist|Roboto)$/.test(best.name));
});
test('DESIGN.md follows the open format: front matter first, then the sections in order', () => {
  assert.match(md, /^---\nversion: alpha\nname: /); const heads = [...md.matchAll(/^## (.+)$/gm)].map(m => m[1]), order = ['Overview', 'Colors', 'Typography', 'Layout', 'Elevation & Depth', 'Shapes', "Do's and Don'ts"], at = order.map(h => heads.indexOf(h));
  assert.ok(at.every((v, i) => v >= 0 && (!i || v > at[i - 1])), heads.join(', ')); assert.equal(new Set(heads).size, heads.length); const keys = md.split('---')[1].split('\n').filter(l => /^\S.*:/.test(l)); assert.equal(new Set(keys).size, keys.length); assert.match(md, /--bg-canvas: #0b0b0d;/);
});
test('writes a brief and a recipe for the canvas', () => { const v = visuals.find(q => q.source === 'canvas'); assert.equal(v?.kind, 'glow'); assert.equal(v.recipe, 'glow.js'); assert.match(v.energy, /by itself/); assert.ok(existsSync(join(folder, '.webmold', 'recipes', 'glow.js'))); assert.ok(existsSync(join(r.home, v.file))); assert.match(readFileSync(join(r.home, 'shots.md'), 'utf8'), /### V\d: Field of light/); });
test('keeps system.json as it was, with the jobs added', () => { const s = JSON.parse(readFileSync(join(folder, '.webmold', 'system.json'), 'utf8')); for (const k of ['fonts', 'text', 'surfaces', 'type', 'corners', 'shadows', 'roles']) assert.ok(k in s, k); });
test('names what a canvas shows, and gives each kind its own way to be built', () => {
  const look = { blank: false, sharp: .05, flat: .4, straight: .2, specks: 0, light: .3, vivid: .1, warm: 0, colors: ['#101114', '#c9d2e0'], changes: [] }, part = (kind, more = {}, own = {}) => ({ kind, key: `${kind}:${JSON.stringify(own)}`, section: 0, signs: [], box: [100, 100, 600, 500], frame: 'centered', blend: 'normal', opacity: 1, radius: 0, words: 0, look: { ...look, ...more }, ...own });
  const kinds = list => briefs({ list }).map(v => v.kind), screen = { sharp: .08, flat: .8, straight: .6 };
  assert.deepEqual(kinds([part('canvas')]), ['object']); assert.deepEqual(kinds([part('canvas', { sharp: .004 })]), ['glow']); assert.deepEqual(kinds([part('canvas', { specks: 4, flat: .9 })]), ['stars']); assert.deepEqual(kinds([part('canvas', screen)]), ['interface']);
  assert.deepEqual(kinds([part('canvas', screen, { frame: 'full width' })]), ['object']); assert.deepEqual(kinds([part('video')]), ['film']); assert.deepEqual(kinds([part('video', screen)]), ['interface']); assert.deepEqual(kinds([part('canvas', { blank: true })]), ['unknown']);
  for (const q of briefs({ list: [part('canvas'), part('video'), part('drawing', {}, { layers: 3 })] })) assert.ok(q.build.length && q.build.every(s => !/undefined|NaN/.test(s)), q.kind);
});
