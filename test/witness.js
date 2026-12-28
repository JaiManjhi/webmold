// Looks for silent misses. Not part of the product.
//   node test/witness.js <name>
// A second pair of eyes: it opens the live page in a plain browser with real time (no page clock, none of the scan's own readings),
// scrolls down like a person, and writes down every element that visibly moves or fades. Then it asks: does the scan's report mention it?
// A line about something large, such as "this section changes while scrolling", or a block that is only held in place, does not speak for the parts inside it.
// Something that shows nothing (no text, picture, colour, line or shadow anywhere in it) is not counted: nobody can see it move. This check is its own, not the scan's.
// Neither does a scene speak for a part inside it that fades by itself, or a part for a block around it that does. Parts that have nothing better are counted apart, as vague.
import { readFileSync, writeFileSync } from 'node:fs';
import { launch, openPage, VIEWS } from '../src/browser.js';
import { openScanned } from './same.js';

const name = process.argv[2], file = f => new URL(`./results/${name}/${f}`, import.meta.url), saved = JSON.parse(readFileSync(file('scan.json')));

/** Runs in the page. Position is measured against the nearest parent that has a box, so a block that carries its children counts once. */
async function watch() {
  const seen = new Map(), key = window.__webmold.key, tick = () => new Promise(go => requestAnimationFrame(go));
  const read = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); let up = el.parentElement, p = up.getBoundingClientRect(); while (!p.width && !p.height && up !== document.body) { up = up.parentElement; p = up.getBoundingClientRect(); } return { x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height, op: +s.opacity, on: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width * r.height > 60, top: r.top }; };
  const clear = c => /^transparent$|^rgba\(.*, 0\)$|\/ 0\)$/.test(c), marks = s => !clear(s.backgroundColor) || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].some(d => parseFloat(s[`border${d}Width`]) > 0 && s[`border${d}Style`] !== 'none' && !clear(s[`border${d}Color`]));
  const shows = top => [top, ...top.querySelectorAll('*')].some(e => {
    const s = getComputedStyle(e), b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1 || s.visibility !== 'visible') return false;
    for (let p = e; p; p = p === top ? null : p.parentElement) if (p !== top && +getComputedStyle(p).opacity < .03) return false;
    if (/^(img|picture|video|canvas|svg|iframe|object|embed|input|textarea|select|button)$/i.test(e.tagName) || (e.ownerSVGElement && !/^(g|defs)$/i.test(e.tagName)) || marks(s) || e.shadowRoot) return true;
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) return true;
    return ['::before', '::after'].some(w => { const q = getComputedStyle(e, w); return q.content !== 'none' && q.content !== 'normal' && (marks(q) || /[^"'\s]/.test(q.content)); });
  });
  const all = () => [...document.body.querySelectorAll('*')].filter(el => !/^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|BR)$/.test(el.tagName)).slice(0, 9000);
  let list = all(), end = document.documentElement.scrollHeight - innerHeight, arrived = [], pictures = [...document.images]; const last = new Map();
  document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement) arrived.push(e.target); }, true); // a picture that arrives late pushes its box open. That is loading, not motion
  const look = y => { arrived.push(...pictures.filter(p => !p.complete && p.naturalWidth)); for (const el of list) { // its size is known before all of it is here
    if (!el.isConnected) continue; const now = read(el), was = last.get(el); last.set(el, now); if (!was || !now.on || !was.on || (now.op < .03 && was.op < .03)) continue;
    const move = Math.hypot(now.x - was.x, now.y - was.y), size = Math.abs(now.w - was.w) + Math.abs(now.h - was.h), fade = Math.abs(now.op - was.op); if (move < 1 && size < 2 && fade < .03) continue;
    if (fade < .03 && arrived.some(p => el.parentElement.contains(p))) continue;
    let q = seen.get(el); if (!q && !shows(el)) continue; if (!q) seen.set(el, q = { key: key(el), name: el.tagName.toLowerCase() + '.' + (el.getAttribute('class') || '').split(/\s+/).slice(0, 2).join('.'), box: [Math.round(now.w), Math.round(now.h)], move: 0, size: 0, fade: 0, from: y, to: y }); q.move += move; q.size += size; q.fade += fade; q.to = y;
  } arrived = []; };
  await new Promise(go => setTimeout(go, 6000)); look(0); // let the opening finish
  for (let y = 0; y < end; y += 90) { scrollTo({ top: y, behavior: 'instant' }); await tick(); await tick(); look(y); if (y % 720 < 90) { for (let i = 0; i < 6; i++) { await new Promise(go => setTimeout(go, 70)); look(y); } list = all(); pictures = [...document.images]; end = Math.min(40000, document.documentElement.scrollHeight - innerHeight); } }
  return [...seen.values()].filter(q => q.key && (q.move > 6 || q.size > 8 || q.fade > .15));
}

const browser = await launch(), out = [];
await Promise.all(saved.results.map(async r => {
  const o = await openScanned(() => openPage(browser, saved.url, VIEWS[r.view.name]), r), found = await o.page.evaluate(watch);
  const told = saved.honest.find(h => h.view === r.view.name), items = l => l.flatMap(s => s.items.map(i => i.key));
  const said = { scene: items(r.scenes), review: items(r.review), note: [...(r.left || []).flatMap(p => p.keys), ...(r.frames || []).map(f => f.key), ...(r.demos || []).map(d => d.key), ...told.notes.filter(n => n.what !== 'pattern').map(n => n.key)], unclassified: told.unexplained.flatMap(u => u.keys || [u.key]) }, every = Object.values(said).flat().filter(Boolean), holding = new Set(r.scenes.concat(r.review).filter(s => s.type === 'pin' || s.type === 'bar').flatMap(s => s.items.map(i => i.key)));
  // A strip or demo that plays by itself is one thing, however large.
  const plays = new Set([...(r.frames || []), ...(r.demos || []), ...told.notes.filter(n => /^(demo|loop|counter)$/.test(n.what))].map(n => n.key)), large = new Set(await o.page.evaluate(keys => keys.filter(k => { const el = window.__webmold.find(k); if (!el) return false; const b = el.getBoundingClientRect(); return b.height > innerHeight * .5 && b.width > innerWidth * .5; }), [...new Set(every)])); await o.close();
  const close = every.filter(k => (plays.has(k) || !large.has(k)) && !holding.has(k));
  // A grid's note speaks only for its own tiny tiles.
  const tile = q => told.notes.some(n => n.what === 'pattern' && q.key.startsWith(n.key + '>') && Math.max(...q.box) <= 48);
  const under = (k, l) => l.some(q => q && (q === k || k.startsWith(q + '>'))), holds = (k, l) => l.some(q => q && q.startsWith(k + '>'));
  // A parent that only grows because something inside it moves is that thing's motion, not its own.
  const outer = list => list.filter(q => !list.some(p => p !== q && q.key.startsWith(p.key + '>'))), scenes = new Set([...said.scene, ...said.review]), fades = q => q.fade > .15, loose = found.filter(q => !tile(q) && !every.includes(q.key) && !under(q.key, fades(q) ? close.filter(k => !scenes.has(k)) : close) && (fades(q) || !holds(q.key, every)));
  const by = q => every.filter(k => q.key.startsWith(k + '>') || k.startsWith(q.key + '>')).slice(0, 1).map(k => `${Object.keys(said).find(n => said[n].includes(k))} ${k.slice(-40)}`)[0];
  out.push({ view: r.view.name, other: o.other, moving: found.length, missed: outer(loose.filter(q => !by(q))), vague: outer(loose.filter(by)).map(q => ({ ...q, by: by(q) })) });
}));
await browser.close(); writeFileSync(file('witness.json'), JSON.stringify(out, null, 1));
for (const o of out) { console.log(`${name} ${o.view}: ${o.moving} moving elements seen, ${o.missed.length} not mentioned in the report, ${o.vague.length} only through a line about something large${o.other ? `. NOT THE PAGE THAT WAS SCANNED: ${o.other}` : ''}`); for (const [how, m] of [...o.missed.map(m => ['SILENT', m]), ...o.vague.map(m => ['vague ', m])].slice(0, 30)) console.log(`   ${how} ${m.box.join('x')} ${m.name.slice(0, 60)} moved ${Math.round(m.move)}px, resized ${Math.round(m.size)}px, faded ${m.fade.toFixed(2)}, scroll ${m.from}-${m.to}  ${m.key.slice(-70)}${m.by ? '  <- ' + m.by : ''}`); }
