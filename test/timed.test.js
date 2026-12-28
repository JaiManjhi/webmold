// Time against scroll: planted sequences, demos, calc() and a trap. The scan must tell them apart and admit what it cannot prove.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toMotion } from '../src/motionfile.js';
import { scan } from '../src/scan.js';

let r, one, folder; const at = { sway: 'section:0>div:1', hello: 'section:0>div:2', panel: 'section:1>div:0', slide: 'section:2>div:0', fill: 'section:3>div:0>div:0', chat: 'section:4>div:0', real: 'section:4>div:1', dice: 'section:5>div:0', slow: 'section:6>div:0', held: 'section:7>div:0', moved: 'section:8>div:0' };
before(async () => { folder = mkdtempSync(join(tmpdir(), 'webmold-')); r = await scan(new URL('./pages/timed.html', import.meta.url).href, { folder, sizes: ['desktop'] }); one = r.results[0]; });
after(() => rmSync(folder, { recursive: true, force: true }));

const holding = key => one.scenes.filter(s => s.items.some(i => i.key === key || i.key.startsWith(key + '>')));
const waits = s => Object.fromEntries((s.steps || s.delays.map((delay, i) => ({ i, delay, parts: s.parts }))).map(q => [s.items[q.i].key.slice(-1), q.delay + Math.min(...q.parts.map(p => p.delay))]));
test('one trigger with five waits is one sequence', () => { const list = holding(at.panel); assert.equal(list.length, 1, list.map(s => s.id + ' ' + s.type).join()); assert.equal(list[0].type, 'sequence'); assert.equal(list[0].items.length, 5); });
test('its waits are right, including the long one', () => { const w = waits(holding(at.panel)[0]); [0, 200, 400, 600, 2600].forEach((ms, i) => assert.ok(Math.abs(w[i] - w[0] - ms) <= 70, `part ${i + 1} waits ${w[i] - w[0]}ms, not ${ms}ms`)); });
test('the sequence is proven at every height', () => assert.ok(holding(at.panel)[0].proof.height_resilient, JSON.stringify(holding(at.panel)[0].proof)));
test('a wait before the first part is a wait, not a later trigger', () => { const s = holding(at.slow)[0]; assert.ok(s, 'not found'); const w = waits(s)[0]; assert.ok(Math.abs(w - 420) <= 80, `waits ${w}ms, ${JSON.stringify(s.trigger)}`); assert.ok(s.proof.height_resilient, JSON.stringify(s.proof)); });
test('calc() frames come out as real pixels', () => { const s = holding(at.slide)[0]; assert.ok(s); const text = JSON.stringify(s.parts || s.steps); assert.doesNotMatch(text, /calc|var\(/); assert.match(text, /-170/); });
test('motion tied to a share of its section survives a taller section', () => { const s = holding(at.fill).find(q => q.type === 'scroll'); assert.ok(s); assert.ok(s.proof.height_resilient, JSON.stringify(s.proof)); assert.ok(s.proof.error <= .05); });
test('a chat that rewrites itself is a demo, not a scene', () => { assert.equal(holding(at.chat).length, 0); assert.ok(r.honest[0].notes.some(n => n.what === 'demo' && at.chat.startsWith(n.key.slice(0, at.chat.length).replace(/>$/, '')))); });
test('a real reveal beside that chat is still a scene', () => { const s = holding(at.real)[0]; assert.ok(s); assert.ok(s.proof.proven && s.proof.height_resilient, JSON.stringify(s.proof)); });
test('a reveal set off at random is never called proven', () => { assert.ok(!holding(at.dice).some(s => s.proof.height_resilient)); assert.ok(holding(at.dice).length + one.review.filter(s => s.items.some(i => i.key === at.dice)).length + r.honest[0].unexplained.filter(u => u.keys.includes(at.dice)).length > 0, 'not mentioned anywhere'); });
test('something that sways for ever is never a scene, but is mentioned', () => { assert.equal(holding(at.sway).length, 0); assert.ok(r.honest[0].notes.some(n => at.sway === n.key || at.sway.startsWith(n.key + '>') || n.keys?.includes(at.sway)), JSON.stringify(r.honest[0].notes.map(n => n.key))); });
test('a scripted opening is found, with its real start', () => { const s = holding(at.hello)[0]; assert.ok(s, 'not found'); assert.equal(s.trigger, 'load'); const p = (s.parts || s.steps.find(q => s.items[q.i].key === at.hello).parts)[0]; assert.ok(+p.frames[0].opacity < .05, p.frames[0].opacity); assert.ok(Math.abs(p.duration - 800) < 130, `${p.duration}ms`); });
test('a pinned block lets go where its section has padding', () => { const s = holding(at.held)[0]; assert.equal(s?.type, 'pin'); assert.ok(Math.abs(s.gap - 160) <= 24, s.css); assert.ok(s.proof.height_resilient, JSON.stringify(s.proof)); });
test('motion that ends somewhere new stays there', () => { const { scenes } = toMotion('x', r.results).motion.views.desktop, of = key => scenes.find(q => q.id === holding(key)[0]?.id); assert.equal(of(at.moved)?.stay, true); assert.equal(of(at.real)?.stay, undefined); });
test('the cookie notice is left out, and said so', () => { assert.ok(!one.scenes.some(s => s.type === 'bar')); assert.ok(r.honest[0].notes.some(n => n.what === 'cookie')); });
test('a form that hides its own properties does not stop the scan', () => assert.ok(one.scenes.length >= 4));
test('an element that throws is logged and costs only itself', () => { assert.ok(r.warnings.some(w => /planted fault/.test(w.error)), JSON.stringify(r.warnings)); assert.ok(r.honest[0].coverage.capture_warnings > 0); });
test('the coverage adds up', () => { const c = r.honest[0].coverage, p = c.moving_parts; assert.equal(p.total, p.in_proven_scenes + p.needs_review + p.not_promised + p.unclassified); assert.equal(c.all_scenes.proven, one.scenes.length); assert.equal(c.all_scenes.detected, one.scenes.length + one.review.length); });
