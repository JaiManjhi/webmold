// Tries on your page what the scan found on the reference: hovers, tabs, folds, menus, the phone drawer, and reduced motion.
// A count of its own next to the motion score. It never changes that score.
import { launch, openPage, VIEWS } from './browser.js';
import { install } from './page/touch.js';
import { guard, hover, interactions, toggle } from './scanner/interactions.js';

const SLACK = { ms: 90, share: .35 }, family = p => /transform|translate|scale|rotate/.test(p) ? 'movement' : /shadow/.test(p) ? 'shadow' : /opacity|filter|clip/.test(p) ? 'fade' : /decoration|underline/.test(p) ? 'underline' : /radius/.test(p) ? 'corners' : /width|height|gap|padding|spacing/.test(p) ? 'size' : 'color';
const WHAT = { tabs: 'the tab does not switch', fold: 'the fold does not open', menu: 'the menu does not open', dialog: 'the dialog does not open', drawer: 'the phone menu does not open' };
const slower = (mine, theirs) => { const a = mine?.duration ?? 0, b = theirs?.duration ?? 0; return Math.abs(a - b) <= Math.max(SLACK.ms, b * SLACK.share) ? null : a ? `takes ${a} ms, the reference ${b} ms` : `changes at once, the reference takes ${b} ms`; };

/** `found` is interactions.json. Returns { pass, total, rows }, a row being { id, name, section, view, pass, note }, or null when the scan has no such file. */
export async function states({ target, found, names, section = null }) {
  if (!found) return null; const browser = await launch({ pictures: true }), rows = [], here = q => !section || (q.sections ?? [q.section]).includes(section);
  const put = (id, name, where, view, note) => rows.push({ id, name, section: where ?? null, view, pass: !note, note: note ?? '' });
  try {
    await Promise.all([...names.map(async name => {
      const view = VIEWS[name], mine = found.states.filter(s => (s.screen === 'phone') === view.touch && here(s)), hovers = view.touch ? [] : found.hovers.slice(0, 14).filter(here); if (!mine.length && !hovers.length) return;
      const { page, close } = await openPage(browser, target, view, { clock: true, pictures: true }), cdp = await page.context().newCDPSession(page), pass = ms => page.evaluate(n => window.__webmold.wait(n, 33), ms);
      try {
        await page.evaluate(async () => { const W = window.__webmold; await W.opened; await W.calm(3000); }); await guard(page, cdp); await page.evaluate(install, { sections: [] });
        for (const h of hovers) put(h.id, h.name, h.sections[0], name, await tryHover(page, h, view).catch(e => `could not be tried: ${e.message.split('\n')[0]}`));
        for (const s of mine) put(s.id, s.name, s.section, name, await tryState(page, pass, s, view).catch(e => `could not be tried: ${e.message.split('\n')[0]}`));
      } finally { await close(); }
    }), ...(section ? [] : [stillness(browser, target, names.includes('desktop') ? 'desktop' : names[0]).then(note => put('still', 'Reduced motion', null, 'both', note))])]);
  } finally { await browser.close(); }
  const order = r => (r.id === 'still' ? 1e6 : (r.id[0] === 'S' ? 1e3 : 0) + +r.id.slice(1)); rows.sort((a, b) => order(a) - order(b)); return { pass: rows.filter(r => r.pass).length, total: rows.length, rows };
}

/** What is wrong with it, or null. Colors are yours, so only that something changes, what moves and how long it takes are compared. */
async function tryHover(page, h, view) {
  const p = await page.evaluate(id => window.__webmold.touch.labelled(id), h.id); if (!p) return `no element is labelled data-touch="${h.id}"`;
  const seen = await hover(page, p, { press: h.press.length > 0, focus: false }); if (!seen) return 'is covered by something, so the pointer cannot reach it';
  const mine = interactions([{ view, touch: { hovers: [{ ...p, ...seen }], states: [], ambient: [], scroll: null, turns: [], skipped: 0 }, idOf: () => null }]).hovers[0]; if (h.changes.length && !mine?.changes.length) return 'nothing changes under the pointer';
  // The element itself and what is inside it count apart: an arrow that moves does not stand in for a button that lifts.
  const signs = list => new Set((list ?? []).map(c => `${family(c.property)}${c.part === 'itself' ? '' : ' inside'}`)), want = signs(h.changes), got = signs(mine?.changes), gone = [...want].filter(f => !got.has(f)); if (gone.length > want.size / 2) return `the change of ${gone.join(' and ')} is missing. On the reference: ${h.does.slice(0, 3).join(', ')}`;
  if (h.follows_pointer && !mine.follows_pointer) return `does not follow the pointer. On the reference it ${h.follows_pointer.how}`; if (h.press.length && !mine.press.length) return `does not answer a press. On the reference: ${h.press[0]}`; return h.changes.length ? slower(mine.time, h.time) : null;
}
async function tryState(page, pass, s, view) {
  await page.evaluate(() => window.__webmold.jump(0)); await pass(200); const t = await page.evaluate(([id, type]) => window.__webmold.touch.opener(id, type), [s.id, s.kind]); if (!t) return `no element is labelled data-touch="${s.id}"`;
  const broad = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), seen = await toggle(page, pass, async () => null, view, { ...t, type: s.kind }); if (!seen) return WHAT[s.kind];
  if (seen.wide && !broad) return 'opens, but makes the page wider than the screen'; if (!seen.restored) return s.kind === 'tabs' ? 'the first tab does not come back' : 'opens, but does not close again'; if (s.locks_page && !seen.locked) return 'the page behind still scrolls while it is open';
  const mine = interactions([{ view, touch: { hovers: [], states: [seen], ambient: [], scroll: null, turns: [], skipped: 0 }, idOf: () => null }]).states[0]; if (s.marker && !mine.marker) return 'no marker slides under the active tab'; return s.time ? slower(mine.time, s.time) : null;
}
/** With reduced motion everything has to be there, and nothing may keep moving. */
async function stillness(browser, target, name) {
  const { page, close } = await openPage(browser, target, VIEWS[name], { clock: true, reduced: true });
  try {
    return await page.evaluate(async () => {
      const W = window.__webmold; await W.opened; const vh = innerHeight, end = W.scrollEnd(), scenes = [...document.querySelectorAll('[data-scene]')], was = new Map(), moved = new Set(), blank = new Map(), at = e => getComputedStyle(e).transform + getComputedStyle(e).translate;
      for (let y = 0; y <= end + vh * .5; y += vh * .5) {
        W.jump(Math.min(end, y)); await W.wait(400, 33); for (const e of scenes) { const v = at(e); if (was.has(e) && was.get(e) !== v) moved.add(e); was.set(e, v); }
        for (const s of document.querySelectorAll('[data-section]')) { const r = s.getBoundingClientRect(); if (r.top > vh * .4 || r.bottom < vh * .6 || s.innerText.trim().length < 20) continue; const any = [...s.querySelectorAll('h1,h2,h3,h4,p,li,a,span')].some(e => { const q = e.getBoundingClientRect(); return e.innerText?.trim() && q.bottom > 0 && q.top < vh && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); }); const id = s.dataset.section; blank.set(id, blank.get(id) || any); }
      }
      const gone = [...blank].filter(q => !q[1]).map(q => q[0]); if (gone.length) return `with reduced motion, section ${gone.join(', ')} stays empty`;
      const loops = document.getAnimations().filter(a => a.effect?.getTiming().iterations === Infinity && a.playState === 'running' && a.effect.getKeyframes().some(k => k.transform && k.transform !== 'none' || k.translate && k.translate !== 'none')); if (loops.length) return `with reduced motion, ${loops.length > 1 ? `${loops.length} loops keep` : 'one loop keeps'} running: ${W.name(loops[0].effect.target)}`;
      return moved.size > 1 ? `with reduced motion, ${moved.size} elements still move with the scroll` : null;
    });
  } finally { await close(); }
}
