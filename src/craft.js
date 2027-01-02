// The craft score: does your page hold up as design next to the reference? Type, structure, contrast, the phone, pictures, links, and the habits
// that give a generated page away. Both pages are opened and read with the same eyes. It is a score of its own and never touches the motion score.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openPage, VIEWS } from './browser.js';
import { audit, plainButtons } from './page/audit.js';
import { contents } from './page/leftovers.js';
import { style } from './page/style.js';
import { css, lch, over, ratio } from './scanner/color.js';
import { DEFAULTS, licence, plainName, SAMPLE, standIns } from './scanner/fonts.js';
import { tokens } from './scanner/tokens.js';

export const LIMITS = { size: .1, line: .12, height: .15, side: .2, container: .04, contrast: 4.5, large: 3, tap: 40 };
const near = (a, b, share, least = 0) => Math.abs(a - b) <= Math.max(Math.abs(b) * share, least), pct = n => `${Math.round(n * 100)}%`, many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`, by = of => (a, b) => of(b) - of(a), two = i => String(i + 1).padStart(2, '0');

/**
 * Returns { pass, total, percent, rows, left, pictures }. A row is { group, place, view, pass, text }: `text` says what is wrong and what would be right.
 * `sections` are the reference's section keys, `shelves` its files from the motion walk, `section` limits everything to one section and photographs it on both pages.
 */
export async function craft({ print, target, section = null, shelves = {}, seen = [], tell = () => {} }) {
  const browser = await launch({ pictures: true }), pictures = [];
  try {
    const names = Object.keys(print.measured.views), views = await Promise.all(names.map(async name => {
      const view = VIEWS[name], keys = print.measured.labels[name].sections, [theirs, mine] = await Promise.all([look(browser, print.url, view, keys, shelves[name], null), look(browser, target, view, keys, null, section)]); tell('craft', name);
      if (section) for (const [who, page] of [['reference', theirs], ['yours', mine]]) { const at = keys[+section - 1], shot = at && await page.shoot(at).catch(() => null); if (!shot) continue; const file = join(print.proof, `section-${section}-${name}-${who}.jpg`); mkdirSync(print.proof, { recursive: true }); writeFileSync(file, shot); pictures.push(file); }
      await Promise.all([theirs.close(), mine.close()]); return { name, view, theirs, mine, count: keys.length };
    }));
    const rows = views.flatMap(v => sectionsOf(v, section)), whole = section ? [] : [...page(views), ...habits(views, seen)], all = [...rows, ...whole];
    return { ...count(all), rows: all, left: [], pictures };
  } finally { await browser.close(); }
}
export const count = rows => { const pass = rows.filter(r => r.pass).length, total = rows.length; return { pass, total, percent: total ? Math.floor(pass / total * 100) : null }; }; // rounded down, so 100% means every check

// ---------- reading a page ----------
async function look(browser, url, view, keys, shelf, section) {
  const o = await openPage(browser, url, view, { clock: true, shelf, pictures: true }), { page } = o, mine = shelf === null, names = keys.map((_, i) => `@${two(i)}`);
  if (mine) await page.evaluate(() => { const W = window.__webmold, own = W.find; W.find = k => k?.[0] === '@' ? document.querySelector(`[data-section~="${k.slice(1)}"]`) : own(k); });
  const list = mine ? names : keys; await page.evaluate(async () => { const W = window.__webmold; await W.opened; await W.calm(4000); }); await visit(page);
  const facts = await page.evaluate(style, { sections: list, sample: SAMPLE }), marks = await page.evaluate(audit, { sections: list, texts: facts.texts.map(t => t.key), phone: view.touch }), words = await page.evaluate(contents);
  if (mine && !view.touch) marks.idle = await idleButtons(page).catch(() => null);
  return { facts, marks, words, close: o.close, shoot: key => photograph(page, mine ? `@${two(keys.indexOf(key))}` : key, view) };
}
/** Goes down the page once, as a visitor would. Some pages add a part of a section, or load its pictures, only when it comes near, and grow by it. */
async function visit(page) {
  const go = (y, ms) => page.evaluate(async ([y, ms]) => { const W = window.__webmold; W.jump(Math.min(y, W.scrollEnd())); await W.wait(ms, 33); return y < W.scrollEnd(); }, [y, ms]), step = await page.evaluate(() => innerHeight * .6);
  for (let i = 0; i < 80 && await go(i * step, 240); i++) await page.waitForTimeout(40); await go(0, 600); await page.evaluate(() => window.__webmold.calm(1500));
}
/** Buttons that nothing listens to. Frameworks listen high up, and then nobody can tell from outside, so nothing is said. */
async function idleButtons(page) {
  const cdp = await page.context().newCDPSession(page), on = async code => { const { result } = await cdp.send('Runtime.evaluate', { expression: code }); if (!result.objectId) return false; const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId, depth: 0 }); return listeners.some(l => /^(click|pointerdown|pointerup|mousedown|mouseup|touchend|pointerenter|mouseenter)$/.test(l.type)); };
  for (const high of ['window', 'document', 'document.documentElement', 'document.body', 'document.body.firstElementChild']) if (await on(high)) return null;
  const n = await page.evaluate(`(window.__buttons = (${plainButtons})()).length`), out = [];
  for (let i = 0; i < n; i++) { let heard = false; for (let up = 0; up < 4 && !heard; up++) heard = await on(`window.__buttons[${i}]${'?.parentElement'.repeat(up)}`); if (!heard) out.push(await page.evaluate(i => { const b = window.__buttons[i], W = window.__webmold, at = b.closest('[data-section]')?.dataset.section; return { name: W.name(b), says: (b.innerText || b.getAttribute('aria-label') || 'no words').trim().slice(0, 30), section: at ? parseInt(at, 10) - 1 : -1 }; }, i)); }
  return out;
}
async function photograph(page, key, view) {
  const box = await page.evaluate(async k => { const W = window.__webmold, el = W.find(k); if (!el) return null; W.jump(Math.max(0, el.getBoundingClientRect().top + scrollY - 60)); await W.wait(1200, 33); const r = el.getBoundingClientRect(); return { y: Math.max(0, r.top + scrollY), h: r.height, at: scrollY }; }, key); if (!box || box.h < 2) return null;
  const cdp = await page.context().newCDPSession(page), tall = Math.min(box.h, view.height); return Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 84, clip: { x: 0, y: box.at, width: view.width, height: Math.max(tall, view.height * .5), scale: 1 } })).data, 'base64');
}

// ---------- section by section ----------
const place = i => i < 0 ? 'page' : `section-${two(i)}`, spot = (i, t) => { const name = tagOf(t); return `${place(i)}${name[0] === '.' ? ' ' : '.'}${name}`; }, tagOf = t => /^h[1-6]$/.test(t.tag) ? t.tag : t.name?.replace(/^\w+(?=[.#])/, '') || t.tag;
/** The text that leads a section, and the text most of its words are set in. */
function voices(facts, i) { const all = facts.texts.filter(t => t.section === i && !t.stays && t.chars > 2), head = [...all].sort(by(t => t.size * (/^h[1-3]$/.test(t.tag) ? 1.08 : 1) + (t.chars > 6 ? .5 : 0)))[0], body = all.filter(t => t !== head && t.size < 23 && t.chars >= 24 && t.place !== 'press').sort(by(t => t.chars))[0]; return { head, body, x: t => facts.fonts.find(f => f.family === t.family)?.x ?? .5 }; }
const set = t => `${+t.size.toFixed(1)}px`;

function sectionsOf({ name, view, theirs, mine, count }, only) {
  const rows = [], at = `at ${view.width}`; let missing = [];
  // The side most sections of the reference share. Centered blocks start anywhere, so only the sections that keep to it are compared.
  const sides = theirs.facts.room.filter(Boolean).map(r => Math.min(r.left, r.right)).filter(v => v >= 8 && v < view.width * .3), edge = sides.map(v => [v, sides.filter(q => near(q, v, .06, 4)).length]).sort((p, q) => q[1] - p[1])[0];
  for (let i = 0; i < count; i++) {
    const id = two(i), ref = theirs.facts.room[i], own = mine.facts.room[i]; if ((only && id !== only) || !ref || ref.box[3] < 24) continue;
    const put = (group, pass, text, where = place(i)) => rows.push({ group, place: where, section: id, view: name, pass: Boolean(pass), text: pass ? '' : text });
    const a = voices(theirs.facts, i), b = own ? voices(mine.facts, i) : {}; if (!own) { missing.push(id); for (const group of ['type', 'structure', 'contrast', 'assets']) rows.push({ group, place: place(i), section: id, view: name, pass: false, quiet: true, text: `no element is labelled data-section="${id}"` }); continue; }
    // type
    if (a.head) {
      if (!b.head) put('type', false, `has no headline ${at}. The reference opens with ${set(a.head)}`); else {
        const same = near(b.head.size, a.head.size, LIMITS.size) || near(b.head.size * b.x(b.head), a.head.size * a.x(a.head), LIMITS.size);
        put('type', same, `is ${set(b.head)} ${at}, the reference ${set(a.head)}. Set it to ${set({ size: a.head.size * Math.min(1.1, Math.max(.9, a.x(a.head) / b.x(b.head))) })}`, spot(i, b.head));
        if (a.head.lines > 1 || b.head.lines > 1) { const p = a.head.line / a.head.size, q = b.head.line / b.head.size; put('type', near(q, p, LIMITS.line), `line-height is ${q.toFixed(2)} ${at}, the reference ${p.toFixed(2)}`, spot(i, b.head)); }
      }
    }
    if (a.body && b.body) put('type', near(b.body.size, a.body.size, LIMITS.size, 1) || near(b.body.size * b.x(b.body), a.body.size * a.x(a.body), LIMITS.size), `running text is ${set(b.body)} ${at}, the reference ${set(a.body)}`, spot(i, b.body));
    // structure
    const want = ref.box[3] - ref.text + own.text, high = own.box[3]; put('structure', near(high, want, LIMITS.height, 32) || near(high, ref.box[3], LIMITS.height, 32), `is ${high}px high ${at}. The reference is ${ref.box[3]}px, about ${Math.round(want)}px with your words: ${high < want ? `${Math.round(want - high)}px too short` : `${Math.round(high - want)}px too tall`}`);
    if (ref.columns > 1 && ref.even || view.touch && theirs.facts.room[i].columns === 1 && own.columns > 1 && own.even) put('structure', view.touch ? own.columns <= ref.columns : own.columns === ref.columns, `shows ${many(own.columns, 'column')} ${at}, the reference ${ref.columns}`);
    const p = Math.min(ref.left, ref.right), q = Math.min(own.left, own.right); if (edge?.[1] > 1 && near(p, edge[0], .06, 4)) put('structure', near(q, p, LIMITS.side, view.touch ? 8 : 24), `starts ${q}px from the side ${at}, the reference ${p}px`);
    // contrast
    const [weak, all] = [mine, theirs].map(o => faint(o, i)), other = all; if (weak.tried) { const w = weak.list[0]; put('contrast', !w, w && `contrast is ${w.ratio.toFixed(1)}:1 ${at}, below ${w.needs}:1 (${css(w.ink)} on ${css(w.on)})${weak.list.length > 1 ? `, and ${many(weak.list.length - 1, 'more text')} here` : ''}${other.list.length ? '. The reference is weak here too. Yours still has to be readable' : ''}`, w ? spot(i, w) : place(i)); }
    // cut off, on top of each other, too small to tap
    const m = mine.marks, r = theirs.marks, here = (list, k = i) => list.filter(q => q.section === k), excess = key => { const mineHere = here(m[key]); return mineHere.length > here(r[key]).length ? mineHere : []; }, group = view.touch ? 'mobile' : 'structure';
    const cut = excess('cut'), clash = excess('clash'); put(group, !cut.length && !clash.length, cut.length ? `${cut[0].name} is cut off by ${cut[0].by}px ${at}${more(cut)}` : clash.length ? `${clash[0].name} lies on top of ${clash[0].with} ${at}${more(clash)}` : '');
    if (view.touch) { const small = here(m.taps); put('mobile', !small.length, small.length && `${small[0].name} is ${small[0].size.join('x')}px to a finger, below ${LIMITS.tap}px${more(small)}${here(r.taps).length ? '. The reference is small here too' : ''}`); }
    // pictures and links
    if (!view.touch) {
      const blank = excess('blank'), bad = here(m.broken)[0] ? `${here(m.broken)[0].file} does not load${more(here(m.broken))}` : here(m.stock)[0] ? `${here(m.stock)[0].file} is a placeholder picture${more(here(m.stock))}` : blank[0] ? `${blank[0].name} is an empty ${blank[0].size.join('x')}px box${more(blank)}. Build what belongs there, see shots.md` : here(m.blurry)[0] ? `${here(m.blurry)[0].file} is ${here(m.blurry)[0].has}px wide and shown at ${here(m.blurry)[0].needs}px, so it is blurry${more(here(m.blurry))}` : null; put('assets', !bad, bad);
      const dead = [...here(m.dead).map(d => ({ ...d, text: `link "${d.says}" ${d.why}` })), ...here(m.idle ?? []).map(d => ({ ...d, text: `button "${d.says}" does nothing` }))]; if (dead.length || mine.facts.boxes.some(q => q.section === i && /link|button/.test(q.kind))) put('assets', !dead.length, dead.length && `${dead[0].text}${more(dead)}`);
    }
  }
  if (missing.length) rows.push({ group: 'structure', place: missing.map(id => `section-${id}`).join(', '), section: missing[0], view: name, pass: false, text: `not there ${at}. No element is labelled data-section="${missing.join('", "')}"` });
  return rows;
}
const more = list => list.length > 1 ? `, and ${list.length - 1} more` : '';
/** Texts a reader has trouble with, the worst first. The ink is the one seen in the middle of the screen, where some lines light up. */
function faint({ facts, marks }, i) {
  const tried = facts.texts.filter(t => t.section === i && t.sure && t.chars > 1).map(t => { const ink = marks.inks[t.key] ?? t.ink; return { ...t, ink, ratio: ratio(over(ink, t.on), t.on), needs: t.size >= 24 || (t.size >= 18.66 && t.weight >= 700) ? LIMITS.large : LIMITS.contrast }; }).filter(t => t.ink[3] > .12);
  return { tried: tried.length, list: tried.filter(t => t.ratio < t.needs - .05).sort((a, b) => a.ratio / a.needs - b.ratio / b.needs) };
}

// ---------- the page as a whole ----------
function page(views) {
  const rows = [], put = (group, place, view, pass, text) => rows.push({ group, place, section: null, view, pass: Boolean(pass), text: pass ? '' : text }), wide = views.find(v => v.name === 'desktop') ?? views[0];
  for (const { name, view, theirs, mine } of views) {
    const { over: far, causes } = mine.marks; put(name === 'mobile' ? 'mobile' : 'structure', causes[0] ? place(causes[0].section) : 'page', name, far <= 1, `horizontal overflow of ${far}px at ${view.width}px${causes[0] ? `, caused by ${causes[0].name}${more(causes)}` : ''}`);
    if (name === 'mobile') { const small = mine.marks.taps.filter(t => t.section < 0); put('mobile', 'header', name, !small.length, small.length && `${small[0].name} is ${small[0].size.join('x')}px to a finger, below ${LIMITS.tap}px${more(small)}`); }
    const weak = faint(mine, -1); if (weak.tried) { const w = weak.list[0]; put('contrast', w ? `header.${tagOf(w)}` : 'header', name, !w, w && `contrast is ${w.ratio.toFixed(1)}:1 at ${view.width}, below ${w.needs}:1 (${css(w.ink)} on ${css(w.on)})`); }
  }
  const { theirs, mine, view } = wide, sum = mine.facts.fonts.reduce((n, f) => n + f.chars, 0) || 1, lost = mine.facts.fonts.filter(f => f.missing && f.chars / sum > .02);
  put('type', lost[0] ? plainName(lost[0].first) : 'fonts', wide.name, !lost.length, lost.length && `"${lost[0].first}" never loaded, "${lost[0].real}" is shown instead. Load the font file, or take it out of the list${more(lost)}`);
  const [room, own] = [theirs, mine].map(o => tokens({ [wide.name]: o.facts }).room); if (room.container < view.width * .97) put('structure', 'container', wide.name, near(own.container, room.container, LIMITS.container, 16), `the content is ${own.container}px wide, the reference ${room.container}px`);
  const dead = mine.marks.dead.filter(d => d.section < 0), idle = (mine.marks.idle ?? []).filter(d => d.section < 0); if (dead.length + idle.length || mine.facts.texts.some(t => t.place === 'nav')) put('assets', 'header', wide.name, !(dead.length + idle.length), dead[0] ? `link "${dead[0].says}" ${dead[0].why}${more(dead)}` : idle[0] && `button "${idle[0].says}" does nothing${more(idle)}`);
  return rows;
}
/** What gives a generated page away. Each is measured against the reference: a habit it has itself is part of its look. */
function habits(views, seen) {
  const rows = [], { name, theirs, mine } = views.find(v => v.name === 'desktop') ?? views[0], put = (place, pass, text) => rows.push({ group: 'habits', place, section: null, view: name, pass: Boolean(pass), text: pass ? '' : text });
  const lead = facts => [...facts.texts].filter(t => t.chars > 6 && t.size >= 26).sort(by(t => t.size * Math.sqrt(t.chars)))[0] ?? [...facts.texts].sort(by(t => t.chars))[0], font = (facts, t) => facts.fonts.find(f => f.family === t?.family), [a, b] = [theirs, mine].map(o => ({ t: lead(o.facts), f: font(o.facts, lead(o.facts)) }));
  if (a.f && b.f) { const plain = f => DEFAULTS.test(plainName(f.real)), what = licence(a.f.real, a.f), use = what.licence === 'open' ? [{ name: what.name, weight: a.t.weight, track: a.t.track }] : standIns({ x: a.f.x, width: a.f.weights[a.t.weight] ?? Object.values(a.f.weights)[0], weight: a.t.weight, track: a.t.track }, what); put(spot(b.t.section, b.t), !plain(b.f) || plain(a.f), `is set in "${plainName(b.f.real)}", the font a page gets when nobody chooses one. The reference uses "${what.name}"${what.licence === 'paid' ? ' (paid)' : ''}.${use[0] ? ` Try "${use[0].name}" ${use[0].weight} with ${use[0].track.toFixed(3)}em` : ''}`); }
  const violet = g => { const q = lch(g.color); return q.c > .06 && q.h > 255 && q.h < 335; }, glows = o => o.facts.glows.filter(violet), gm = glows(mine), gt = glows(theirs); put('glow', gm.length <= gt.length, `${many(gm.length, 'purple or blue glow')}, the reference has ${gt.length || 'none'}. Light things the way the reference does`);
  const bright = o => o.facts.texts.filter(t => t.rainbow && t.size >= 24), rm = bright(mine), rt = bright(theirs); put('headings', rm.length <= rt.length, `${many(rm.length, 'headline is', 'headlines are')} filled with a gradient, on the reference ${rt.length || 'none'}. Use a solid color`);
  const frost = o => o.facts.glass.filter(g => !g.stays && g.box[2] * g.box[3] > 12000).length, fm = frost(mine), ft = frost(theirs); put('glass', fm <= ft + 1, `${fm} frosted cards, the reference has ${ft}. Give them a solid surface and a hairline`);
  const brows = o => { const heads = o.facts.texts.filter(t => t.size >= 24); return o.facts.texts.filter(t => /uppercase|typed caps/.test(t.case) && t.size <= 16 && t.lines === 1 && heads.some(h => { const gap = h.box[1] - (t.box[1] + t.box[3]); return gap >= -4 && gap <= 64 && Math.abs(h.box[0] - t.box[0]) < 60; })).length; }, bm = brows(mine), bt = brows(theirs); put('eyebrows', bm <= Math.max(2, bt + 1), `${bm} small uppercase labels sit above headlines, the reference has ${bt}. Drop most of them`);
  const filler = /lorem ipsum|dolor sit amet|your (text|headline|tagline|company|logo) here|john doe|jane doe|acme (inc|corp)/i.exec(mine.words.text)?.[0]; put('words', !filler, `"${filler}" is filler. Write the real words`);
  if (theirs.words.host !== mine.words.host) {
    const site = theirs.words.host.replace(/^www\./, '').split('.').slice(-2).join('.'), mail = new RegExp(`[\\w.+-]+@[\\w.-]*${site.replace('.', '\\.')}`, 'i').exec(mine.words.text)?.[0], old = seen.find(Boolean), brand = theirs.words.name.length > 2 ? theirs.words.name : null, right = brand && new RegExp(`©[^\\n]{0,40}${brand.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}`, 'iu').test(mine.words.text);
    put('leftovers', !mail && !old && !right, right ? `the copyright line still names ${brand}` : mail ? `${mail} belongs to the reference` : old);
  }
  return rows;
}
