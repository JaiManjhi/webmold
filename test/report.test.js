// The page for people, the shot list and init. Made from small made-up scans, so no browser is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { init } from '../src/init.js';
import { address } from '../src/host.js';
import { easing, plot, drawing } from '../src/report/plot.js';
import { report } from '../src/report/report.js';
import { shots, shotsFile } from '../src/report/shots.js';

const run = { vw: 1440, vh: 900, end: 4000, boxes: {} }, item = box => ({ key: 'k', box }), proof = { proven: true, error: .01, height_resilient: true };
const slide = { id: 'D1', type: 'scroll', section: 0, y: 100, proof, items: [item([0, 100, 400, 300])], ch: [{ c: 'ty', ramps: [{ from: 0, to: -120, keys: [[0, 0], [1, 1]], start: { a: 'page', px: 100 }, end: { a: 'page', px: 700 } }] }] };
const odd = { ...slide, id: 'D2', reason: 'it <b>jumps</b>', proof: { proven: false } }, none = { total: 0, canvas: 0, video: 0, embed: 0, moving_picture: 0, decoration: 0, card_illustrations: 0, decorative_patterns: 0, self_running_demos: 0, loops: 0, plays_out_of_sight: 0 };
const list = [{ key: 's', id: '01', boxes: { desktop: [0, 0, 1440, 900] } }], notes = [{ what: 'video', key: 'v', where: '01', size: 'desktop', text: 'Video, 800x450, 12s, loops. <script>alert(1)</script>', box: [0, 200, 800, 450] }];
const craft = { desktop: { outline: [{ box: [0, 0, 1440, 900], ground: '#0b0b0d', items: [{ kind: 'video', box: [0, 200, 800, 450] }, { kind: 'image', box: [900, 200, 400, 500] }] }] } };
const facts = { url: 'https://www.example.com/', results: [{ view: { name: 'desktop' }, scenes: [slide], review: [odd], sections: [{ key: 's' }], runs: { base: run } }], list, notes, unexplained: [], verdict: null, coverage: { desktop: { all_scenes: { detected: 2, proven: 1, height_resilient: 1 }, unmoldable: { ...none, total: 1, video: 1 }, not_promised: none, unclassified_movers: 0 } }, scanned: '2026-01-01', pictured: new Set() };

test('a scene becomes a curve with its own numbers', () => { const p = plot(slide, run); assert.equal(p.title, 'Moves with the scroll'); assert.deepEqual(p.range, [100, 700]); assert.match(p.lines[0].text, /-120 px/); assert.match(drawing(p), /^<svg[\s\S]*class="ink"/); });
test('curves run from 0 to 1', () => { for (const name of ['linear', 'ease', 'ease-in-out', 'cubic-bezier(0.16, 1, 0.3, 1)']) { const f = easing(name); assert.ok(Math.abs(f(0)) < .01 && Math.abs(f(1) - 1) < .01, name); } });
test('the shot list gives every slot a shape, a light and a focal point', () => {
  const brief = shots(list, craft, notes), text = shotsFile(brief, 'example.com'); assert.deepEqual(brief.list.map(q => q.kind), ['video', 'photo']); assert.equal(brief.list[0].ratio, '16:9'); assert.match(brief.list[0].instead, /12 s/);
  for (const q of brief.list) { assert.ok(q.focus.at.every(v => v > 0 && v < 1)); assert.match(q.light, /low light/); } assert.equal(text.match(/^- Subject: $/gm).length, 2);
});
test('the report says what is proven, and nothing from the reference can run in it', () => {
  const page = report({ ...facts, shots: shots(list, craft, notes) }).replaceAll('&nbsp;', ' '); assert.match(page, /1 of 2 scenes proven/); assert.match(page, /1 part can't be molded/); assert.match(page, /Not proven/);
  assert.doesNotMatch(page, /<script>alert|<b>jumps/); assert.doesNotMatch(page, /(src|href)="https?:|url\(http|@import/); assert.doesNotMatch(page, /undefined|NaN/);
});
test('a page where nothing moves still gets a report', () => assert.match(report({ ...facts, results: [{ ...facts.results[0], scenes: [], review: [] }], shots: { list: [], left: 0 } }), /Nothing on this page moves/));
test('init keeps scans out of git, once', () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')), file = join(folder, '.gitignore'), git = () => init(folder).find(r => r.name === 'Git').done, text = () => readFileSync(file, 'utf8');
  try {
    assert.equal(git(), 'written'); assert.match(text(), /^\.webmold\/$/m); assert.equal(git(), 'unchanged');
    writeFileSync(file, 'dist'); assert.equal(git(), 'updated'); assert.match(text(), /^dist\n\n#.*\n\.webmold\/\n$/); for (const old of ['.webmold', '/.webmold/', 'a\r\n.webmold/\r\nb']) { writeFileSync(file, old); assert.equal(git(), 'unchanged'); assert.equal(text(), old); }
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('init brings the whole skill, and every file the skill names is there', () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')), home = join(folder, '.claude/skills/webmold'), claude = () => init(folder).find(r => r.name === 'Claude Code').done;
  try {
    assert.equal(claude(), 'written'); assert.equal(claude(), 'unchanged');
    const main = readFileSync(join(home, 'SKILL.md'), 'utf8'), clone = readFileSync(join(home, 'CHOREOGRAPHY-CLONE.md'), 'utf8'); assert.match(main, /CHOREOGRAPHY-CLONE\.md/); for (const word of ['clone', 'mold', 'rebuild', 'video']) assert.match(main.split('---')[1], new RegExp(word, 'i'));
    const named = [...clone.matchAll(/tools\/[\w-]+\.mjs/g)].map(m => m[0]); assert.ok(named.length >= 2); for (const file of [...named, 'tools/shared.mjs']) assert.ok(existsSync(join(home, file)), file);
    writeFileSync(join(home, 'tools/frames.mjs'), 'old'); assert.equal(claude(), 'updated'); writeFileSync(join(home, 'SKILL.md'), '# Mine'); assert.equal(claude(), 'kept');
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('addresses can be typed short', () => { assert.equal(address('linear.app'), 'https://linear.app/'); assert.equal(address('localhost:3000'), 'http://localhost:3000/'); assert.equal(address('https://a.b/c'), 'https://a.b/c'); });
