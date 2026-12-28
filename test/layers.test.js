// Things that lie over each other: a see-through layer on the whole page, a section pulled up over another, bars that show nothing, a snap that hides a drift.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan } from '../src/scan.js';

let r, one, folder; const at = n => `div:0>section:${n}>`;
before(async () => { folder = mkdtempSync(join(tmpdir(), 'webmold-')); r = await scan(new URL('./pages/layers.html', import.meta.url).href, { folder, sizes: ['desktop'] }); one = r.results[0]; });
after(() => rmSync(folder, { recursive: true, force: true }));

const holding = key => one.scenes.filter(s => s.items.some(i => i.key === key || i.key.startsWith(key + '>'))), why = () => JSON.stringify(one.review.map(q => [q.id, q.type, q.reason])), odd = () => r.honest[0].unexplained;
const fine = s => { assert.ok(s, why()); assert.ok(s.proof.proven && s.proof.height_resilient, JSON.stringify(s.proof)); };
test('a see-through layer over the page does not hide its sections', () => assert.equal(one.sections.length, 8, JSON.stringify(one.sections.map(s => [s.key, s.box]))));
test('a section pulled up over another is a section, and what is in it belongs to it', () => { const s = holding(at(3) + 'div:0')[0]; fine(s); assert.equal(one.sections[s.section].key, 'div:0>section:3', JSON.stringify(one.sections.map(q => q.key))); });
test('a menu mark hangs on its section and survives other heights', () => { const s = holding('div:0>nav:1>a:1').find(q => q.type !== 'bar'); fine(s); assert.ok(s.trigger.a.startsWith('div:0>section:'), JSON.stringify(s.trigger)); });
test('a list that goes up one line at a time is set off three times', () => { const s = holding('div:0>nav:1>div:2>div:0'); assert.deepEqual(s.map(q => q.type), ['reveal', 'reveal', 'reveal'], JSON.stringify([s.map(q => q.type), why()])); s.forEach(fine); });
test('bars that show nothing are not counted', () => { assert.deepEqual(one.scenes.concat(one.review).filter(s => s.type === 'bar').map(s => s.items[0].key), ['div:0>nav:1']); });
test('a snap is set off, and the drift that follows it is scroll motion', () => { const s = holding(at(6) + 'div:0'); assert.deepEqual(s.map(q => q.type).sort(), ['reveal', 'scroll'], why()); s.forEach(fine); const drift = s.find(q => q.type === 'scroll').ch[0]; assert.ok(drift.travel > 8 && drift.travel < 16, JSON.stringify(drift)); });
test('a drift that cannot be told apart from its snap is said out loud', () => { assert.ok(!holding(at(8) + 'div:0').some(s => s.type === 'scroll')); assert.ok(odd().some(u => u.keys.includes(at(8) + 'div:0') && /also follows the scroll/.test(u.text)), JSON.stringify(odd())); });
test('an editor that fills itself is mentioned, line numbers included', () => { const told = [...odd().flatMap(u => u.keys), ...r.honest[0].notes.map(n => n.key)]; for (const k of ['div:0', 'code:1']) assert.ok(told.some(q => q && (at(7) + 'figure:0>' + k).startsWith(q)), JSON.stringify(told)); });
test('nothing fails', () => assert.deepEqual(one.review.map(s => s.reason), []));
