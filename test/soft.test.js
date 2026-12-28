// Scroll motion that is softened by a transition or a script, beside timed reveals that look just like it. And motion no copy can match.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan } from '../src/scan.js';

let r, one, folder; const at = Object.fromEntries(['words', 'lerp', 'timed', 'mixed', 'added', 'list', 'ghost', 'count'].map((n, i) => [n, `section:${i + 1}>${{ list: 'ul', count: 'p' }[n] ?? 'div'}:0`]));
before(async () => { folder = mkdtempSync(join(tmpdir(), 'webmold-')); r = await scan(new URL('./pages/soft.html', import.meta.url).href, { folder, sizes: ['desktop'] }); one = r.results[0]; });
after(() => rmSync(folder, { recursive: true, force: true }));

const inside = (s, key) => s.items.some(i => i.key === key || i.key.startsWith(key + '>'));
const holding = key => one.scenes.filter(s => inside(s, key)), failed = key => one.review.filter(s => inside(s, key)).map(s => `${s.type}: ${s.reason}`), left = key => one.left.filter(s => s.keys.some(k => k === key || k.startsWith(key + '>')));
const fine = (s, key) => { assert.ok(s, `not found. ${failed(key).join(' / ')}`); assert.ok(s.proof.proven && s.proof.height_resilient, JSON.stringify(s.proof)); assert.deepEqual(failed(key), []); };
test('words softened by a transition follow the scroll', () => { const list = holding(at.words); fine(list[0], at.words); assert.ok(list.every(s => s.type === 'scroll'), list.map(s => `${s.type} ${s.items.length}`).join()); assert.equal(new Set(list.flatMap(s => s.items.map(i => i.key))).size, 6); });
test('so does a box that trails behind', () => { const list = holding(at.lerp); fine(list[0], at.lerp); assert.equal(list.length, 1); assert.equal(list[0].type, 'scroll'); });
test('the same words set off once are still a timed reveal', () => { const list = holding(at.timed); fine(list[0], at.timed); assert.ok(list.every(s => s.type === 'sequence' || s.type === 'reveal'), list.map(s => s.type).join()); assert.equal(list.reduce((n, s) => n + s.items.length, 0), 7); });
test('words in a random order are not promised, and that is said', () => { assert.deepEqual(holding(at.mixed).map(s => s.type), []); assert.deepEqual(failed(at.mixed), []); assert.equal(left(at.mixed)[0]?.kind, 'random'); assert.ok(r.honest[0].notes.some(n => n.what === 'random')); assert.equal(r.honest[0].coverage.not_promised.random_order, 1, JSON.stringify(r.honest[0].coverage.not_promised)); });
test('a part that is added while we watch is found', () => { const list = holding(at.added); fine(list[0], at.added); assert.equal(list[0].type, 'reveal'); });
test('a list on a timer is never a scene', () => { assert.deepEqual(holding(at.list).map(s => s.type), []); assert.deepEqual(failed(at.list), []); });
test('what moves unseen is left alone', () => { assert.deepEqual(holding(at.ghost).map(s => s.type), []); assert.deepEqual(failed(at.ghost), []); });
test('a number that counts up is never silent', () => { const n = r.honest[0].notes.find(q => q.what === 'counter'); assert.equal(n?.key, at.count + '>b:0', JSON.stringify(r.honest[0].notes)); assert.match(n.text, /from 0 to 12,500 when it comes into view/); assert.equal(r.honest[0].coverage.not_promised.counting_numbers, 1); });
