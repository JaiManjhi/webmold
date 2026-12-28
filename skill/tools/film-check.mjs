#!/usr/bin/env node
// Step 4: checks a scroll-driven page and lays it next to the reference.
//   node film-check.mjs <page> <folder> [--ref <folder from frames.mjs>] [--not "Old Name,Old Product"]
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SIZES, address, goTo, launch, read, sheet, stop, visit } from './shared.mjs';

const { words: [target, folder], ref, not = '' } = read(process.argv.slice(2));
if (!target || !folder) stop('Use: node film-check.mjs <page> <folder> [--ref <folder>] [--not "Old Name,Old Product"]');
mkdirSync(folder, { recursive: true });
const url = address(target), browser = await launch(), STOPS = Array.from({ length: 13 }, (_, i) => i / 12); let failed = 0;
const say = (good, name, text) => { if (good === false) failed++; console.log(`${good === null ? '!   ' : good ? 'ok  ' : 'FAIL'}  ${name.padEnd(24)} ${text}`); };

/** Share of pixels that differ between two pictures, in percent. Runs in the page. */
const differ = async ([a, b]) => {
  const load = async (d) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob()), g = new OffscreenCanvas(i.width, i.height).getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
  const [x, y] = await Promise.all([load(a), load(b)]); let n = 0;
  for (let k = 0; k < x.length; k += 4) if (Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2]) > 24) n++;
  return n / (x.length / 4) * 100;
};

/** What a visitor would notice at one place: text off the screen, and things too small for a finger. */
const measure = (width) => { // the real width: a phone zooms out to fit what is too wide, and then innerWidth hides the fault
  const phone = width < 500;
  const off = [], small = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const shown = (e) => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
  if (phone) {
    while (walk.nextNode()) {
      const n = walk.currentNode, e = n.parentElement; if (!n.data.trim() || !shown(e) || e.closest('dialog:not([open]),svg,script,style,thead')) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const q of r.getClientRects()) if (q.width > 1 && q.bottom > 0 && q.top < innerHeight && (q.right > width + 1 || q.left < -1)) off.push(n.data.trim().slice(0, 30));
    }
    for (const e of document.querySelectorAll('a,button,input,select')) { const r = e.getBoundingClientRect(); if (shown(e) && r.width && r.bottom > 0 && r.top < innerHeight && r.height < 40) small.push(`${(e.textContent || e.name || e.tagName).trim().slice(0, 20)} ${Math.round(r.height)}px`); }
  }
  return { off, small, over: document.documentElement.scrollWidth - width };
};

// Pictures on the way down, and again on the way back up. With reduced motion, so that only the scrollbar moves things.
const views = await Promise.all(Object.entries(SIZES).map(async ([name, size]) => {
  const errors = [], outside = new Set(), page = await browser.newPage({ viewport: { width: size.width, height: size.height }, isMobile: size.isMobile, hasTouch: size.hasTouch, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('request', (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).host !== new URL(url).host) outside.add(new URL(r.url()).host); });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => !document.documentElement.classList.contains('waiting'), null, { timeout: 60000 }).catch(() => stop('The page never finished loading.')); await page.waitForTimeout(1500);
  const down = [], up = [], off = new Set(), small = new Set(); let over = 0;
  for (const s of STOPS) { await goTo(page, s); down.push(await page.screenshot()); const m = await page.evaluate(measure, size.width); m.off.forEach((t) => off.add(t)); m.small.forEach((t) => small.add(t)); over = Math.max(over, m.over); }
  for (const s of STOPS.toReversed()) { await goTo(page, s); up.unshift(await page.screenshot()); }
  const blank = await browser.newPage(), pair = (a, b) => blank.evaluate(differ, [a.toString('base64'), b.toString('base64')]);
  const back = await Promise.all(down.map((p, i) => pair(p, up[i]))), moved = await Promise.all(down.slice(1).map((p, i) => pair(down[i], p)));
  const text = await page.evaluate(() => `${document.title} ${document.documentElement.textContent} ${[...document.querySelectorAll('[alt],[aria-label],[content]')].map((e) => ['alt', 'aria-label', 'content'].map((a) => e.getAttribute(a)).join(' ')).join(' ')}`);
  await page.close(); await blank.close(); return { name, errors, outside, down, back, moved, off, small, over, text };
}));

for (const v of views) {
  console.log(`\n${v.name}, ${SIZES[v.name].width}x${SIZES[v.name].height}`);
  say(!v.errors.length, 'No errors', v.errors.slice(0, 3).join(' / ').slice(0, 200) || 'none');
  say(v.over <= 0, 'No sideways scrolling', v.over > 0 ? `${v.over} px too wide` : '0 px');
  const still = v.moved.filter((m) => m < 0.05).length, worst = Math.max(...v.back), at = Math.round(STOPS[v.back.indexOf(worst)] * 100);
  say(still > 9 ? null : worst < 1, 'Same picture going back', still > 9 ? 'Not measured: nothing moves with reduced motion on. Keep the scroll film, stop only the loops' : `worst ${worst.toFixed(2)}% of the pixels differ, at ${at}%`);
  if (v.name === 'phone') { say(!v.off.size, 'Text stays on screen', [...v.off].slice(0, 5).join(' / ') || 'all of it'); say(!v.small.size, 'Easy to tap', [...v.small].slice(0, 5).join(' / ') || 'everything 40 px or taller'); }
  const cells = (await jpegs(v.down)).map((picture, i) => ({ picture, label: `${v.name} ${Math.round(STOPS[i] * 100)}%` }));
  await sheet(browser, cells, join(folder, `${v.name}.jpg`), v.name === 'phone' ? { columns: 7, width: 300 } : {}); v.cells = cells;
}
const names = not.split(',').map((n) => n.trim()).filter(Boolean), left = names.filter((n) => views[0].text.toLowerCase().includes(n.toLowerCase()));
console.log('\nboth sizes'); if (names.length) say(!left.length, 'Nothing left behind', left.length ? `still on the page: ${left.join(', ')}` : `${names.length} names searched, none found`); else say(null, 'Nothing left behind', 'Not checked. Give the old names with --not "Name,Name"');
const hosts = [...views[0].outside]; say(hosts.length ? null : true, 'Works on its own', hosts.length ? `asks ${hosts.join(', ')}` : 'asks no other server');

// How smooth it is. One size at a time, with nothing else running.
for (const [name, size] of Object.entries(SIZES)) {
  const page = await visit(browser, url, size), r = await page.evaluate(async () => {
    const gaps = [], end = document.documentElement.scrollHeight - innerHeight, begun = performance.now(); let last = begun;
    await new Promise((done) => { const f = () => { const now = performance.now(), k = (now - begun) / 7000; gaps.push([now - last, k]); last = now; if (k >= 1) return done(); scrollTo({ top: end * k, behavior: 'instant' }); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const g = gaps.slice(3).sort((a, b) => b[0] - a[0]); return { slow: g[Math.floor(g.length * 0.05)][0], worst: g[0] };
  });
  say(r.slow < 20 && r.worst[0] < 50, `Smooth, ${name}`, `95 of 100 frames under ${r.slow.toFixed(0)} ms, slowest ${r.worst[0].toFixed(0)} ms at ${Math.round(r.worst[1] * 100)}%`); await page.close();
}

const files = ['wide.jpg', 'phone.jpg'];
const beside = ref && ['video', 'wide'].find((n) => existsSync(join(ref, `${n}.json`)));
if (beside) {
  const shares = JSON.parse(readFileSync(join(ref, `${beside}.json`))), cells = [];
  for (const [i, s] of STOPS.entries()) { const k = shares.reduce((best, v, j) => Math.abs(v - s) < Math.abs(shares[best] - s) ? j : best, 0); cells.push({ picture: readFileSync(join(ref, `${beside}-${String(k).padStart(3, '0')}.jpg`)), label: `reference ${Math.round(shares[k] * 100)}%` }, views[0].cells[i]); }
  await sheet(browser, cells, join(folder, 'beside.jpg'), { columns: 4, width: 640 }); files.push('beside.jpg');
}
await browser.close();
console.log(`\n${failed ? `${failed} to fix.` : 'No failures.'} Now look at the pictures yourself, the numbers cannot see taste:\n  ${files.map((f) => join(folder, f)).join('\n  ')}`);
process.exitCode = failed ? 1 : 0;

async function jpegs(pngs) {
  const page = await browser.newPage(), list = await Promise.all(pngs.map((png) => page.evaluate(async (d) => {
    const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob()), c = new OffscreenCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0);
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer()); let s = ''; for (let k = 0; k < bytes.length; k += 32768) s += String.fromCharCode(...bytes.subarray(k, k + 32768)); return btoa(s);
  }, png.toString('base64'))));
  await page.close(); return list.map((d) => Buffer.from(d, 'base64'));
}
