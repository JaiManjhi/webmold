// Reads a page as a visitor uses it: its design system, what it draws, and what answers the pointer.
// It runs after the motion of this screen size has been measured, on pages of its own. Whatever happens here cannot change a scene,
// and whatever fails here costs one warning, never the scan.
import { openPage } from './browser.js';
import { style } from './page/style.js';
import { SAMPLE } from './scanner/fonts.js';
import { explore, interactions } from './scanner/interactions.js';
import { tokens } from './scanner/tokens.js';
import { briefs, sample } from './scanner/visuals.js';
import { technology } from './words.js';

const BUDGET = { looks: 24000, touch: 26000, thumb: 12000 }; // the longest each part may take, in ms, once its page is open
/** A promise that gives up. */
const soon = (job, ms, what) => { let timer; return Promise.race([job, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${what}: no answer after ${Math.round(ms / 1000)}s`)), ms); })]).finally(() => clearTimeout(timer)); };

/** A page with the tools that all parts share. */
async function studio(camera, url, view, shelf, budget) {
  const open = await openPage(camera, url, view, { clock: true, shelf, pictures: true }), { page } = open, cdp = await page.context().newCDPSession(page), begun = Date.now(), left = () => budget - (Date.now() - begun);
  const pass = ms => soon(page.evaluate(n => window.__webmold.wait(n, 33), ms), 8000, 'waiting');
  const shoot = clip => soon(cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82, optimizeForSpeed: true, clip: { ...clip, scale: Math.min(1, 900 / clip.width) } }), 5000, 'screenshot').then(r => r.data).catch(() => null);
  await pass(1400); return { ...open, cdp, left, pass, shoot };
}

/** `sections` are the keys the motion scan found, top to bottom. Returns { style, media, touch } with null for what could not be read. */
export async function living({ camera, url, view, sections, hide = [], loops = [], turns = [], shelf, gate = job => job(), warn, media = true }) {
  const out = { style: null, media: [], touch: null };
  const looks = gate(async () => {
    const s = await studio(camera, url, view, shelf, BUDGET.looks);
    try {
      out.style = await soon(s.page.evaluate(style, { sections, sample: SAMPLE }), 15000, 'design system').catch(e => { warn('design system', e.message); return null; });
      if (!media) return; await s.page.evaluate(() => window.__clock?.hush(false)); const desk = await (await camera.newContext()).newPage();
      try { out.media = await soon(sample({ page: s.page, desk, shoot: s.shoot, pass: s.pass, sections, view, left: s.left, warn }), Math.max(4000, s.left() + 4000), 'drawn parts'); } finally { await desk.context().close().catch(() => {}); }
    } finally { await s.close(); }
  }).catch(e => warn('second look', e.message));
  // Clicking changes a page, so this one is used for nothing else.
  const touch = gate(async () => {
    const budget = view.width > 700 ? BUDGET.touch : BUDGET.thumb, s = await studio(camera, url, view, shelf, budget);
    try { out.touch = await soon(explore({ ...s, view, sections, hide, loops, turns, warn }), budget + 9000, 'pointer'); } finally { await s.close(); }
  }).catch(e => warn('pointer', e.message));
  await Promise.all([looks, touch]); return out;
}

/** What all sizes together say about the page. Every part may fail on its own and is then null or empty. */
export function design({ results, list, labels, notes, warn }) {
  const attempt = (what, job, other) => { try { return job(); } catch (e) { warn(what, e.message); return other; } }, first = results.find(r => r.second.media.length) ?? results[0], of = name => results.find(r => r.view.name === name)?.second.style ?? undefined;
  const system = of('desktop') || of('mobile') ? attempt('design system', () => tokens({ desktop: of('desktop'), mobile: of('mobile') }), null) : null;
  const drawn = attempt('drawn parts', () => briefs({
    list: first.second.media, names: technology(first.look).names, sectionOf: i => list.find(l => l.key === first.sections[i]?.key)?.id ?? null,
    demos: notes.filter(n => n.what === 'demo' && n.size.includes(first.view.name)).map(n => ({ key: n.key, where: n.where, box: first.runs.base.boxes[n.key] })),
    scrubbed: first.coarse.videos.filter(v => v.rows?.length > 3 && v.rows.every(q => q[2]) && new Set(v.rows.map(q => q[1])).size > 3).map(v => v.key),
  }), []);
  const touched = results.filter(r => r.second.touch).sort((a, b) => b.view.width - a.view.width).map(r => ({ view: r.view, touch: r.second.touch, idOf: i => list.find(l => l.key === r.sections[i]?.key)?.id ?? null }));
  const touch = touched.length ? attempt('what answers a visitor', () => interactions(touched), null) : null, marks = touched.length ? Object.entries(labels[touched[0].view.name].scenes) : [];
  for (const t of touch?.turns ?? []) t.label = marks.find(([, keys]) => keys.includes(t.key))?.[0] ?? null;
  return { system, drawn, touch };
}
