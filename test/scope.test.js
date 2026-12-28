// What version 1 promises, and what it only lists: a top bar in a wrapper without a box, grids of tiny shapes, drawings inside cards.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan } from '../src/scan.js';

let r, one, folder, saved;
before(async () => { folder = mkdtempSync(join(tmpdir(), 'webmold-')); r = await scan(new URL('./pages/scope.html', import.meta.url).href, { folder, sizes: ['desktop'] }); one = r.results[0]; saved = JSON.parse(readFileSync(join(r.home, 'coverage.json'), 'utf8')); });
after(() => rmSync(folder, { recursive: true, force: true }));

const holding = key => one.scenes.filter(s => s.items.some(i => i.key === key || i.key.startsWith(key + '>'))), notes = what => r.honest[0].notes.filter(n => n.what === what), at = s => `section:${s}>`;
test('a top bar whose wrapper takes up no space is held on the boxes page too', () => { const s = one.scenes.find(q => q.type === 'bar'); assert.ok(s, JSON.stringify(one.review.map(q => q.reason))); assert.ok(s.proof.proven && s.proof.height_resilient, JSON.stringify(s.proof)); assert.equal(s.parent, ''); });
test('1,800 squares are one decorative pattern, not 1,800 parts', () => { const p = notes('pattern').find(n => n.count === 1800); assert.ok(p, JSON.stringify(notes('pattern'))); assert.match(p.text, /Not individually tracked/); assert.ok(!one.movers.some(m => m.key.startsWith(at(6)))); });
test('rows of dots are one pattern as well', () => assert.ok(notes('pattern').some(n => n.count === 80), JSON.stringify(notes('pattern'))));
test('the letters of a headline are never a pattern', () => { assert.ok(holding('section:2>h2:0').length); assert.equal(notes('pattern').length, 2); });
test('a small drawing inside a card is listed, not promised', () => { assert.equal(holding('section:3>div:0').length, 0); const n = notes('illustration'); assert.equal(n.length, 1, JSON.stringify(n)); assert.match(n[0].text, /3 moving parts/); });
test('a heading inside a card, and a card itself, are still promised and proven', () => { for (const k of ['section:4>div:0>h3:0', 'section:5>div:0']) assert.ok(holding(k)[0]?.proof.proven, k + JSON.stringify(one.review.map(q => q.reason))); });
test('colors written the modern way are read as the colors people see', () => { const s = holding(at(8) + 'div:0')[0]; assert.ok(s?.proof.proven, JSON.stringify(one.review.map(q => q.reason))); });
test('one block that fades in, and out again further down, is two scenes that take turns', () => { const s = holding(at(9) + 'div:0'); assert.equal(s.length, 2, JSON.stringify([s.map(q => q.trigger), one.review.map(q => q.reason)])); assert.ok(s.every(q => q.proof.proven && q.proof.height_resilient), JSON.stringify(s.map(q => q.proof))); });
test('one that is gone again before it has fully appeared is proven too', () => { const s = holding(at(10) + 'div:0'); assert.equal(s.length, 2, JSON.stringify([s.map(q => q.trigger), one.review.map(q => q.reason)])); });
test('two links that change color together are one change, not a list of steps', () => { const s = holding('div:0>header:0>a:0').filter(q => q.type !== 'bar'); assert.equal(s.length, 1, JSON.stringify([s.map(q => q.type), one.review.map(q => [q.type, q.reason])])); assert.notEqual(s[0].type, 'steps'); assert.equal(s[0].items.length, 2); });
test('nothing is dropped in silence', () => { assert.equal(r.honest[0].coverage.unclassified_movers, 0, JSON.stringify(r.honest[0].unexplained)); assert.ok(saved.not_promised.some(n => n.kind === 'decorative_pattern' && n.count === 1800 && n.box)); });
test('proven is said by the referee alone', () => { for (const s of one.scenes) assert.equal(s.proof.proven, true); for (const s of one.review) assert.equal(s.proof.proven, false); });
