// Looks at the page the way a person does, through screenshots.
//  1. Finds movement that the other passes cannot explain, so nothing is missed in silence.
//  2. Writes a recreation note for 3D and canvas areas: a few stills, main colors, rough movement.
//  3. Takes one picture of every section for the agent.
import { openPage } from './browser.js';
import * as inPage from './page/look.js';
import * as lab from './page/lab.js';

export async function openLab(browser) {
  const context = await browser.newContext(), page = await context.newPage();
  await page.evaluate(lab.setup);
  return { compare: a => a.shot ? page.evaluate(lab.compare, a) : page.evaluate(() => { window.lab.last = null; return { regions: [], changed: 0 }; }), strip: a => page.evaluate(lab.strip, a), close: () => context.close() };
}

const MOST = 50000; // the pictures may take this long in all
/** A promise that gives up. Some captures on heavy pages never answer. */
const soon = (job, ms) => { let timer; return Promise.race([job, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no answer after ${ms / 1000}s`)), ms); })]).finally(() => clearTimeout(timer)); };
const under = (key, list) => list.some(k => key === k || (k && key.startsWith(k + '>')));

/** `coarse` is the first pass of the motion scan: what we already know is moving. */
export async function look(browser, url, view, coarse, sections, wanted, warn = () => {}, mark = () => {}, shelf = null) {
  const [open, tools] = await Promise.all([openPage(browser, url, view, { clock: true, shelf, pictures: true }), openLab(browser)]), { page } = open;
  const cdp = await page.context().newCDPSession(page);
  // A clip is measured from the top of the page, not the top of the screen.
  // Exact pixels for comparing: JPEG blocks shift with the scroll and look like movement.
  // Chrome sometimes fails to take a picture of a heavy page. Try again, then go on without it and say so.
  const rest = ms => new Promise(done => setTimeout(done, ms)), lost = [], started = Date.now(), shoot = async clip => {
    if (lost.length >= 3 || Date.now() - started > MOST) { lost.push(null); return null; } // some 3D pages cannot be photographed. The scan says so and goes on
    for (let i = 0; i < 2; i++) { try { return (await soon(cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }), 5000)).data; } catch { await rest(250 * (i + 1)); } }
    const y = await page.evaluate(() => Math.round(scrollY)).catch(() => null); lost.push(y); warn('screenshot', `Chrome could not take a picture near scroll ${y}`); return null;
  };
  const pass = ms => page.evaluate(n => window.__webmold.wait(n, 33), ms); // lets the page's own time pass
  try {
    await pass(1200);
    // A 3D scene can take seconds to appear. The first page has had time, so wait until this one shows as many canvases.
    const top = q => q.canvases.filter(c => c.box[1] < view.height).length; let things = await page.evaluate(inPage.odd);
    for (let i = 0; i < 24 && top(things) < wanted; i++) { await pass(500); await rest(60); things = await page.evaluate(inPage.odd); }
    const drawn = [...things.canvases, ...things.videos, ...things.frames, ...things.gifs, ...things.drawn].map(q => q.key);
    const always = [...new Set([...coarse.barKeys, ...coarse.loops.map(l => l.key), ...coarse.pseudo.map(p => p.key), ...drawn])], movers = coarse.movers.map(m => m.key);

    const found = [], comings = [], end = things.end, begun = Date.now(); let stride = Math.min(Math.round(view.height * .45 / 4) * 4, Math.max(160, Math.ceil(end / 48 / 4) * 4));
    const report = async (regions, kind, y) => {
      if (!regions.length) return;
      const hits = (await page.evaluate(inPage.identify, { regions })).map((r, i) => ({ ...r, kind, y, area: regions[i] })), size = h => h.box[2] * h.box[3];
      // When a box moves, the background it uncovers changes too. Name the box, not the background.
      found.push(...hits.filter(h => !hits.some(o => o !== h && size(h) > 2.5 * size(o) && (h.key === '' || o.key.startsWith(h.key + '>')))));
    };
    let lastOwn = -Infinity;
    let failed = 0; const compareAt = async y => {
      const at = await page.evaluate(inPage.step, { y, movers, always, bars: coarse.barKeys }), shot = await shoot(), diff = await tools.compare({ shot, dy: at.dy, masks: at.masks });
      if (y) for (const c of at.changes) comings.push({ ...c, y: at.at });
      if (!at.jumped) await report(diff.regions, 'scroll', at.at);
      if (at.at - lastOwn >= view.height * .55) { // does anything move while we stand still?
        lastOwn = at.at; await pass(300);
        const still = await page.evaluate(inPage.step, { y: at.at, movers, always }), again = await tools.compare({ shot: await shoot(), dy: 0, masks: still.masks });
        await report(again.regions, 'own', at.at);
      }
    };
    for (let y = 0; ; y = Math.min(end, y + stride)) {
      try { await soon(compareAt(y), 15000); } catch (e) { warn('picture comparison', `scroll ${y}: ${e.message}`); lost.push(y); if (++failed >= 3) break; }
      if (y >= end) break;
      while (y > stride * 2 && stride < view.height * .7 && (end - y) / stride * (Date.now() - begun) / (y / stride + 1) > 30000 - (Date.now() - begun)) stride = Math.ceil(stride * 1.15 / 4) * 4;
    }
    mark('compared'); await page.evaluate(() => window.__clock.hush(false)); // from here on videos may be seen
    // Each of these may fail on its own. The scan goes on without it and says so.
    const attempt = (what, job, other) => soon(job, 15000).catch(e => { warn(what, e.message); return other; });
    const wheel = end < view.height * .3 ? await attempt('wheel test', tryWheel(page, shoot, tools), null) : null;
    const stills = await attempt('stills of 3D areas', canvasStills(page, shoot, tools, things, view, wheel), []);
    mark('stills');
    const pictures = await attempt('section pictures', sectionPictures(page, shoot, tools, sections, view), []); mark('pictures');
    return { things, files: [...open.files], wheel, stills, pictures, unexplained: group(found, drawn), comings, lost: [...new Set(lost.map(y => y ?? 'the rest of the page'))] };
  } finally { await Promise.all([open.close(), tools.close()]); }
}

/** One line per element, not one per screenshot. */
function group(found, drawn) {
  const out = [];
  for (const f of found) {
    if (under(f.key, drawn)) continue;
    const same = out.find(o => (o.key === f.key || (o.key && f.key.startsWith(o.key + '>')) || (f.key && o.key.startsWith(f.key + '>'))));
    if (!same) { out.push({ key: f.key, name: f.name, box: f.box, kind: f.kind, from: f.y, to: f.y, times: 1, area: f.area }); continue; }
    if (f.kind === 'own') same.kind = 'own';
    if (f.key.length < same.key.length) Object.assign(same, { key: f.key, name: f.name, box: f.box });
    same.to = Math.max(same.to, f.y); same.from = Math.min(same.from, f.y); same.times++;
  }
  return out.sort((a, b) => a.from - b.from);
}

/** Some pages never scroll: a script listens to the wheel and moves a picture instead. */
async function tryWheel(page, shoot, tools) {
  const pass = ms => page.evaluate(n => window.__webmold.wait(n), ms);
  const { width, height } = page.viewportSize();
  await tools.compare({ shot: await shoot(), dy: 0, masks: [] }); await pass(700);
  const alone = (await tools.compare({ shot: await shoot(), dy: 0, masks: [] })).changed;
  await page.mouse.move(width / 2, height / 2);
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 160); await pass(80); }
  await pass(500);
  const turned = (await tools.compare({ shot: await shoot(), dy: 0, masks: [] })).changed;
  return { moves: turned > .12 && turned > alone * 1.8, alone: +alone.toFixed(2), turned: +turned.toFixed(2) };
}

async function canvasStills(page, shoot, tools, things, view, wheel) {
  const pass = ms => page.evaluate(n => window.__webmold.wait(n, 33), ms);
  const out = [];
  for (const c of [...things.canvases].filter(q => q.box[2] * q.box[3] >= 10000).sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3]).slice(0, 4)) {
    const top = c.stays ? 0 : Math.max(0, c.box[1] - view.height * .6), last = c.stays ? things.end : Math.min(things.end, c.box[1] + c.box[3] - view.height * .4), shots = [], moves = []; let own = 0;
    for (let i = 0; i < 5; i++) {
      if (things.end > 50) await page.evaluate(y => { window.__webmold.jump(y); }, Math.round(top + (Math.max(top, last) - top) * i / 4));
      else if (i && wheel?.moves) for (let k = 0; k < 5; k++) { await page.mouse.wheel(0, 200); await pass(40); }
      await pass(320);
      const r = await page.evaluate(k => { const e = window.__webmold.spots.get(k) || window.__webmold.find(k); if (!e) return null; const b = e.getBoundingClientRect(), x = Math.max(0, b.left), y = Math.max(0, b.top); return { x: x + scrollX, y: y + scrollY, width: Math.min(innerWidth, b.right) - x, height: Math.min(innerHeight, b.bottom) - y }; }, c.key);
      if (!r || r.width < 24 || r.height < 24) continue;
      const shot = await shoot(r); if (!shot) continue; shots.push(shot);
      if (i === 1) { await tools.compare({ shot: shots[shots.length - 1], dy: 0, masks: [] }); await pass(300); own = (await tools.compare({ shot: await shoot(r), dy: 0, masks: [] })).changed; }
    }
    if (shots.length) { const s = await tools.strip({ shots, width: Math.min(300, Math.round(view.width * .4)) }); out.push({ key: c.key, frames: shots.length, colors: s.colors, own: +own.toFixed(2), picture: s.data }); }
  }
  return out;
}

async function sectionPictures(page, shoot, tools, sections, view) {
  const out = [], n = s => Math.min(3, Math.max(1, Math.round(s.box[3] / view.height)));
  for (const s of sections) {
    const shots = [], count = n(s), room = Math.max(0, s.box[3] - view.height);
    for (let i = 0; i < count; i++) {
      const r = await page.evaluate(async ({ y, top, height }) => { const W = window.__webmold; W.jump(y); await W.frame(); await W.calm(900); await W.wait(60); const a = Math.max(0, top - scrollY), b = Math.min(innerHeight, top + height - scrollY); return { x: 0, y: a + scrollY, width: innerWidth, height: b - a }; }, { y: Math.round(s.box[1] + (count > 1 ? room * i / (count - 1) : 0)), top: s.box[1], height: s.box[3] });
      const shot = r.height >= 40 && await shoot(r); if (shot) shots.push(shot);
    }
    out.push(shots.length ? await tools.strip({ shots, width: view.touch ? 220 : shots.length === 1 ? 860 : 460 }) : null);
  }
  return out;
}
