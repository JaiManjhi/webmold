// What answers a visitor, against a page whose answers are known. The page also tries to leave and to send data when it is clicked.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scan } from '../src/scan.js';

let folder, r, t, md, server; const asked = [];
before(async () => {
  const page = readFileSync(new URL('./pages/touch.html', import.meta.url)); server = createServer((q, a) => { asked.push(`${q.method} ${q.url}`); a.writeHead(200, { 'content-type': 'text/html' }).end(q.url === '/' ? page : 'elsewhere'); }); await new Promise(go => server.listen(0, '127.0.0.1', go));
  folder = mkdtempSync(join(tmpdir(), 'webmold-')); r = await scan(`http://127.0.0.1:${server.address().port}/`, { folder }); t = JSON.parse(readFileSync(join(r.home, 'interactions.json'), 'utf8')); md = readFileSync(join(r.home, 'interactions.md'), 'utf8');
});
after(() => { server.closeAllConnections(); server.close(); rmSync(folder, { recursive: true, force: true }); });
const hover = re => t.hovers.find(h => re.test(h.element)), has = (h, re) => assert.ok(h.does.some(d => re.test(d)), `${re} is not in: ${h.does.join('; ')}`), near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not near ${b}`);

test('reads the button: color, lift, arrow, press and exact timing', () => { const h = hover(/cta/); has(h, /background goes from #1a4d3a to #226349/); has(h, /lifts 2px/); has(h, /icon moves 4px to the right/); assert.equal(h.time.duration, 180); assert.equal(h.time.easing, 'cubic-bezier(0.2, 0.7, 0.2, 1)'); assert.ok(h.press.some(p => /0.97/.test(p)), h.press.join()); assert.match(h.css, /:hover \{[^}]*translate\(0px, -2px\)/); assert.match(h.css, /:active \{ transform: scale\(0\.97\)/); });
test('finds a card that is no link, through its hover rule', () => { const h = t.hovers.find(q => q.kind === 'card'); assert.ok(h); has(h, /border goes from #dddddd to #1a4d3a/); has(h, /shadow/); assert.equal(h.time.duration, 240); });
test('knows a button that follows the pointer from one that only answers it', () => { assert.match(hover(/pull/)?.follows_pointer?.how ?? '', /pulled/); assert.equal(hover(/cta/).follows_pointer, null); });
test('navigation links that look alike are one pattern', () => { const h = t.hovers.find(q => q.kind === 'navigation'); assert.equal(h.seen, 3); has(h, /#666666 to #111111/); assert.equal(h.time.duration, 150); });
test('reads the tabs: panel and sliding marker', () => { const s = t.states.find(q => q.kind === 'tabs'); assert.ok(s); assert.equal(s.count, 3); assert.equal(s.marker?.distance, 120); near(s.marker.time, 240, 50, 'marker'); assert.match(s.does[0], /fades in/); assert.equal(s.time.duration, 200); });
test('reads the fold: height, time and icon', () => { const s = t.states.find(q => q.kind === 'fold'); assert.ok(s); near(s.height[1] - s.height[0], 96, 3, 'height'); assert.deepEqual(s.time, { duration: 300, easing: 'ease' }); assert.match(s.does.join(), /turns 180 degrees/); });
test('reads the phone menu: side, time, order of its links, page locked', () => { const s = t.states.find(q => q.kind === 'drawer'); assert.ok(s); assert.match(s.does[0], /at the right, 300px wide/); assert.equal(s.time.duration, 320); assert.equal(s.stagger, 40); assert.equal(s.locks_page, true); assert.equal(s.restored, true); assert.ok(existsSync(join(r.home, `state-${s.id}.jpg`))); });
test('writes the strip and the floating card as recipes', () => { const m = t.ambient.find(a => a.kind === 'marquee'); assert.ok(m); assert.equal(m.loop, 28); assert.equal(m.direction, 'left'); assert.equal(m.pauses_on_hover, true); assert.match(m.edge_mask, /linear-gradient/); const f = t.ambient.find(a => a.kind === 'floating'); assert.equal(f.loop, 3); assert.match(md, /marquee: infinite linear 28s, direction: left, pause-on-hover: true/); });
test('never leaves the page and never sends anything', () => assert.deepEqual(asked.filter(q => /away|sent|POST/.test(q)), []));
test('sections say what answers in them', () => assert.match(readFileSync(join(r.home, 'sections', '01.md'), 'utf8'), /Answers a visitor, see interactions\.md: H\d/));
test('the design system carries the common timing', () => assert.match(readFileSync(join(r.home, 'DESIGN.md'), 'utf8'), /^motion:\n {2}state-change:\n {4}duration: \d+ms/m));
