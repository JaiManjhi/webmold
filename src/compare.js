// Films two pages side by side while both scroll. Nothing is recorded live: time is moved by hand, one frame at a time, and
// each page is photographed at every step. A slow computer takes longer, the video stays smooth. Chrome itself makes the video file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { launch, newShelf, openPage, Refusal, refuseIfNeeded, VIEWS } from './browser.js';
import { between } from './align.js';
import { isScanned } from './blueprint.js';
import { check } from './check.js';
import { notScored } from './commands.js';
import { address, hostPage } from './host.js';
import { mp4 } from './mp4.js';

const FPS = 30, SPEED = 420, HOLD = { start: 1.2, end: 1.2, card: 3.2 }, LONGEST = 45, APART = 300;
/** The film's own size and the room each page gets in it: side by side for a screen, or both on phones in a tall film for a feed. */
const FILM = { wide: { size: { width: 1920, height: 1080 }, pane: { width: 900, height: 700 } }, tall: { size: { width: 1080, height: 1920 }, pane: { width: 484, height: 1048 } } }, GOOD = 90;
const hostOf = url => new URL(url).host.replace(/^www\./, ''), local = url => /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(new URL(url).host);

/** With a scan of the reference the film carries its scores. `phone` makes the tall film of both pages on phones. Any other two pages are filmed as they are, and the film says so. Returns { file, length, megabytes, seconds, score, rest }. */
export async function compare({ folder, url, target, phone = false, tell = () => {} }) {
  const started = Date.now(), film = url && !isScanned(folder, url) ? await unscored({ folder, a: url, b: target, phone, tell }) : await scored({ folder, url, target, phone, tell });
  return { ...film, seconds: Math.round((Date.now() - started) / 1000) };
}

/** Scores the page first, so the badge always belongs to the page that is filmed. */
async function scored({ folder, url, target, phone, tell }) {
  tell('Measuring'); const shelves = {}, score = await check({ folder, url, target, shelves }), { print, pass, total, craft } = score, name = (phone ? ['mobile'] : ['desktop', 'mobile']).find(n => score.meeting[n]), rest = notScored(score);
  if (!name && phone) throw new Refusal('The scan found nothing that moves on the phone, or the phone was not scanned. Film it without --mobile.'); if (!name) throw new Refusal('The scan found nothing that moves, so there is nothing to score. Film the two pages without a scan, from another folder.');
  const brand = JSON.parse(readFileSync(join(folder, '.webmold', 'brand.json'), 'utf8')).name, page = await hostPage(target);
  try {
    const text = { left: ['Reference', local(print.url) ? '' : hostOf(print.url)], right: ['Your Build', brand], badge: `Motion ${pass}/${total}${craft.failed ? '' : ` · Craft ${craft.percent}%`}`, tone: pass === total && craft.percent >= GOOD ? 'good' : 'open', note: craft.failed ? 'Craft could not be read' : 'Measured, not judged by eye', end: { scores: [{ big: `${pass}/${total}`, name: 'Motion', line: 'scenes within 5%' }, ...(craft.failed ? [] : [{ big: `${craft.percent}%`, name: 'Craft', line: `${craft.pass} of ${craft.total} checks` }])], rest: `Not scored: ${rest}` } };
    return { ...await shoot({ left: { url: print.url, shelf: shelves[name] }, right: { url: page.url }, view: VIEWS[name], route: route(score.meeting[name]), text, phone, file: join(print.proof, phone ? 'compare-mobile.mp4' : 'compare.mp4'), tell }), score: text.badge, rest };
  } finally { page.close(); }
}

/** Two pages nobody scanned. Both go from top to bottom in the same time. */
async function unscored({ folder, a, b, phone, tell }) {
  tell('Opening'); const pages = [];
  try { // from the first page on, so that whatever goes wrong closes it again. An open one would keep the command running for ever.
    for (const t of [a, b]) pages.push(await hostPage(address(t))); const shelves = pages.map(newShelf), browser = await launch(), view = phone ? VIEWS.mobile : VIEWS.desktop;
    const seen = await Promise.all(pages.map((p, i) => lookOver(browser, p.url, view, shelves[i]))).finally(() => browser.close()), ends = seen.map(s => s.end), time = Math.min(LONGEST, Math.max(...ends) / SPEED);
    if (Math.max(...ends) < 40) throw new Refusal('Neither page scrolls, so there is nothing to compare.');
    const isLocal = pages.map(p => local(p.url)), label = i => isLocal[i] ? seen[i].title || hostOf(pages[i].url) : hostOf(pages[i].url), mine = !isLocal[0] && isLocal[1], name = i => (existsSync([a, b][i]) ? basename(resolve([a, b][i])).replace(/\.html?$/, '') : hostOf(pages[i].url)).replace(/[^\w.-]+/g, '-');
    const file = `${name(0)}-vs-${name(1)}${phone ? '-mobile' : ''}.mp4`, text = { left: [mine ? 'Reference' : '', label(0)], right: [mine ? 'Your Build' : '', label(1)], badge: 'Not scored', tone: 'none', note: 'Side by side, top to bottom', end: null };
    return { ...await shoot({ left: { url: pages[0].url, shelf: shelves[0] }, right: { url: pages[1].url, shelf: shelves[1] }, view, route: steps(time, share => ends.map(end => Math.round(share * end))), text, phone, file: join(folder, '.webmold', file), tell }), score: null, rest: null };
  } finally { pages.forEach(p => p.close()); }
}
/** Goes down a page once, so late pictures are in and its real length is known. */
async function lookOver(browser, url, view, shelf) {
  const { page, status, close } = await openPage(browser, url, view, { clock: true, shelf });
  try {
    if (!local(url)) await refuseIfNeeded({ page, status });
    return { title: await page.title(), end: await page.evaluate(async () => { const W = window.__webmold; await W.opened; for (let y = 0; y < Math.min(60000, W.scrollEnd()); y += 400) { W.jump(y); await W.wait(66, 33); } await W.wait(300, 33); return Math.min(60000, W.scrollEnd()); }) };
  } finally { await close(); }
}

// ---------- the route ----------
/** Sets off and stops softly, one speed in between. `at` turns a share of the way into two scroll positions. */
function steps(time, at) {
  const ease = t => { const r = .06, v = 1 / (1 - r); return t < r ? v * t * t / (2 * r) : t > 1 - r ? 1 - v * (1 - t) ** 2 / (2 * r) : v * (t - r / 2); };
  return Array.from({ length: Math.round((HOLD.start + time + HOLD.end) * FPS) }, (_, n) => { const share = ease(Math.min(1, Math.max(0, (n / FPS - HOLD.start) / time))); return { share, at: at(share) }; });
}
/** The scroll position of both pages for every frame. Places that belong together are on screen at the same moment, however long each page is. `spots` are such places, first and last included. */
function route(spots) {
  const last = spots.at(-1), knots = [spots[0]]; for (const q of spots.toSorted((p, r) => p[0] - r[0])) if ([knots.at(-1), last].every(k => Math.abs(q[0] - k[0]) > APART && Math.abs(q[1] - k[1]) > APART && Math.sign(q[0] - k[0]) === Math.sign(q[1] - k[1]))) knots.push(q); // too close together and one page would jerk
  const [a, b] = last, { toMine } = between([...knots, last]);
  return steps(Math.min(LONGEST, Math.max(a, b) / SPEED), share => { const y = share * a; return [Math.round(y), Math.round(Math.min(b, toMine(y)))]; });
}

// ---------- the film ----------
async function shoot({ left, right, view, route, text, file, phone = false, tell }) {
  const browser = await launch({ pictures: true }), { size, pane: room } = phone ? FILM.tall : FILM.wide;
  try {
    const both = await Promise.all([left, right].map(({ url, shelf }) => openPage(browser, url, view, { clock: true, shelf, pictures: true })));
    await Promise.all(both.map(({ page }) => page.evaluate(async () => { const W = window.__webmold; await W.opened; await W.wait(400, 33); window.__clock.hush(false); }))); // the film starts once both have opened
    for (const [i, side] of [text.left, text.right].entries()) side[1] ||= await both[i].page.title(); const scale = Math.min(room.width / view.width, room.height / view.height), even = n => Math.round(n / 2) * 2, pane = { width: even(view.width * scale), height: even(view.height * scale) };
    const film = await desk(browser, { ...size, fps: FPS, pane, text }), cameras = await Promise.all(both.map(o => camera(o.page)));
    for (const [n, { share, at }] of route.entries()) {
      const shots = await Promise.all(cameras.map((shot, i) => shot(at[i]))); await film.evaluate(([a, b, share]) => window.studio.add(a, b, share), [...shots, share]);
      if (n % 15 === 0) tell('Filming', n / route.length);
    }
    tell('Finishing'); await film.evaluate(s => window.studio.close(s), HOLD.card);
    const video = await develop(film, size), length = Math.round(route.length / FPS + (text.end ? HOLD.card : 0)); mkdirSync(join(file, '..'), { recursive: true }); writeFileSync(file, video);
    return { file, length, megabytes: +(video.length / 1e6).toFixed(1) };
  } finally { await browser.close(); }
}

/** Moves a page to its next frame and photographs it. When Chrome cannot take one picture, the last one stays. */
async function camera(page) {
  const cdp = await page.context().newCDPSession(page); let last = null, lost = 0;
  return async y => {
    await page.evaluate(async ({ y, ms }) => { window.__webmold.jump(y); await window.__clock.step(ms); await window.__clock.step(ms); }, { y, ms: 500 / FPS });
    const shot = await Promise.race([cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 88, optimizeForSpeed: true }).then(r => r.data, () => null), new Promise(go => setTimeout(go, 6000, null))]);
    if (shot) last = shot; else if (++lost > 10 || !last) throw new Refusal('Chrome could not photograph one of the pages, so there is no video.');
    return last;
  };
}

/** The page that draws and encodes. Chrome only allows encoding on a secure address, and localhost is one. Nothing is loaded from it. */
export async function desk(browser, how) {
  const context = await browser.newContext(), page = await context.newPage(), home = 'http://localhost/webmold-studio';
  await context.route(home, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>studio</title>' })); await page.goto(home);
  await page.addScriptTag({ type: 'module', content: `${readFileSync(new URL('./page/studio.js', import.meta.url), 'utf8')}\nwindow.setup = setup;` }); await page.waitForFunction(() => window.setup);
  await page.evaluate(h => window.setup(h), how); return page;
}
async function develop(page, size) {
  const { count, setup, keys, sizes, ordered } = await page.evaluate(() => window.studio.finish()), frames = []; if (!ordered) throw new Error('the encoder changed the order of the frames');
  for (let from = 0; from < count; from += 60) { const part = Buffer.from(await page.evaluate(([a, b]) => window.studio.part(a, b), [from, from + 60]), 'base64'); let at = 0; for (let i = from; i < Math.min(count, from + 60); i++) { frames.push({ data: part.subarray(at, at + sizes[i]), key: keys[i] }); at += sizes[i]; } }
  return mp4({ frames, setup: Buffer.from(setup, 'base64'), ...size, fps: FPS });
}
