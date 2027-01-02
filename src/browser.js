// Opens pages in the Chrome or Edge that is already on this computer. Downloads nothing.
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { PATIENCE, wakeUp, watchFiles } from './ready.js';

const inPage = name => fileURLToPath(new URL(`./page/${name}.js`, import.meta.url));

export const VIEWS = {
  desktop: { name: 'desktop', prefix: 'D', width: 1440, height: 900, touch: false },
  mobile: { name: 'mobile', prefix: 'M', width: 390, height: 844, touch: true },
};

/** A stop we want the user to read, not a crash. */
export class Refusal extends Error {}
/** The page never woke up. Scanning it anyway would report a page that stands still, and call that proven. */
export class NotReady extends Refusal { code = 'page_not_ready'; }

/** Frames are drawn as fast as the computer can, because we move the page's clock by hand. A browser that only measures draws tiny pictures, and the processor alone is quicker at that. Without QUIC: some home connections let a page with hundreds of files stall on it. */
export async function launch({ pictures = false } = {}) {
  for (const channel of ['chrome', 'msedge']) {
    try { return await chromium.launch({ channel, headless: true, args: ['--disable-quic', '--disable-frame-rate-limit', '--disable-gpu-vsync', ...(pictures ? [] : ['--disable-gpu-compositing'])] }); } catch { /* try the next one */ }
  }
  throw new Refusal('WebMold needs Google Chrome or Microsoft Edge on this computer. Neither was found.');
}

// Visitor counting changes nothing on screen, so we skip it. It saves time and keeps our visits out of the site's numbers.
const COUNTERS = ['*googletagmanager.com*', '*google-analytics.com*', '*doubleclick.net*', '*connect.facebook.net*', '*hotjar.com*', '*clarity.ms*', '*fullstory.com*', '*px.ads.linkedin.com*', '*snap.licdn.com*', '*bat.bing.com*', '*analytics.tiktok.com*', '*static.ads-twitter.com*'];
/** Files that can change the layout or the motion once they arrive. */
const MATTERS = new Set(['document', 'stylesheet', 'script', 'fetch', 'xhr', 'font', 'image']);

/**
 * We open the same page many times. The files from the first visit are kept in memory and handed to the later ones, so the site
 * is asked for each file once or twice, not ten times: the page itself, scripts, styles, fonts and pictures. Data that scripts ask for
 * is always fetched again. The page keeps the cookies it came with: without them some sites do not know the visitor's country and show their cookie notice. Without the shelf, ten visits at once look like an attack to some sites, and they stop answering.
 */
const KEEP = new Set(['document', 'script', 'stylesheet', 'font', 'image']), SHELF = 80e6;
export const newShelf = () => ({ files: new Map(), size: 0 });
function fill(shelf, page) {
  page.on('response', async r => {
    const q = r.request(), url = r.url(); if (r.status() !== 200 || q.method() !== 'GET' || !KEEP.has(q.resourceType()) || shelf.files.has(url) || !url.startsWith('http')) return;
    try {
      const body = await r.body(), headers = Object.fromEntries(Object.entries(await r.allHeaders()).filter(([k]) => !/^(content-encoding|content-length|transfer-encoding)$|^:/.test(k) && (k !== 'set-cookie' || q.resourceType() === 'document')));
      if (body.length && shelf.size + body.length < SHELF && !shelf.files.has(url)) { shelf.files.set(url, { status: 200, headers, body }); shelf.size += body.length; }
    } catch { /* gone already. The next visit asks the site again */ }
  });
}
const serve = (shelf, context) => context.route(url => shelf.files.has(url.href), route => { const hit = shelf.files.get(route.request().url()); return (hit && route.request().method() === 'GET' && !route.request().headers().range ? route.fulfill(hit) : route.continue()).catch(() => {}); });

/**
 * Opens a page with the probe already inside it, so motion that plays on load is recorded too.
 * With `clock` the page's time is ours to move, see page/clock.js.
 * Without `pictures` nobody will look at it, so the browser draws it very small. The page itself still sees its full size. This halves the memory a page needs.
 */
export async function openPage(browser, url, view, { clock = false, shelf = null, opening = 0, pictures = false, reduced = false, again = false } = {}) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, isMobile: view.touch, hasTouch: view.touch, ...(reduced ? { reducedMotion: 'reduce' } : {}) });
  try {
    if (clock) await context.addInitScript({ path: inPage('clock') });
    await context.addInitScript({ path: inPage('probe') });
    await context.addInitScript({ path: inPage('colors') });
    if (opening) await context.addInitScript(ms => { if (window.__webmold) window.__webmold.opening.limit = ms; }, opening);
    if (shelf?.files.size) await serve(shelf, context);
    const page = await context.newPage(), files = new Set(), waiting = new Map(), built = watchFiles(page, url);
    await context.newCDPSession(page).then(async cdp => { await cdp.send('Network.enable'); await cdp.send('Network.setBlockedURLs', { urls: COUNTERS }); if (!pictures) await cdp.send('Emulation.setDeviceMetricsOverride', { width: view.width, height: view.height, screenWidth: view.width, screenHeight: view.height, deviceScaleFactor: 1, mobile: view.touch, screenOrientation: view.width > view.height ? { type: 'landscapePrimary', angle: view.touch ? 90 : 0 } : { type: 'portraitPrimary', angle: 0 }, scale: .1 }); }).catch(() => {});
    if (shelf) fill(shelf, page);
    // While files are arriving the page's clock may not run ahead of them. A picture or some data that hangs stops counting after 3 seconds, a script or style after 15.
    let busy = 0, telling = false;
    const tell = () => { if (!clock || telling) return; telling = true; setTimeout(() => { telling = false; const now = waiting.size ? 1 : 0; if (now !== busy) { busy = now; page.evaluate(n => { if (window.__clock) window.__clock.busy = n; }, now).catch(() => {}); } }, 15); };
    const over = r => { if (!waiting.has(r)) return; clearTimeout(waiting.get(r)); waiting.delete(r); tell(); };
    page.on('request', r => { files.add(r.url().split('?')[0]); if (clock && MATTERS.has(r.resourceType())) { waiting.set(r, setTimeout(() => over(r), /script|stylesheet/.test(r.resourceType()) ? PATIENCE : 3000)); tell(); } });
    page.on('requestfinished', over); page.on('requestfailed', over);
    let response, answered = null; const asked = Date.now(); page.once('response', () => { answered = Date.now() - asked; });
    try { response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 240000 }); }
    catch (error) { throw new Refusal(`Could not open ${url}: ${String(error.message).split('\n')[0]}`); }
    // The page is ready once it says so, or once nothing that matters has been arriving for a while. A long video can hold back "loaded" for ever.
    let done = false, still = 0; page.waitForLoadState('load', { timeout: 9000 }).catch(() => {}).then(() => { done = true; });
    for (let i = 0; i < 90 && !done && still < 7; i++) { await new Promise(go => setTimeout(go, 100)); still = waiting.size ? 0 : still + 1; }
    const asleep = await wakeUp(page, built);
    if (asleep?.failed && !again) { waiting.forEach(clearTimeout); await context.close(); return openPage(browser, url, view, { clock, shelf, opening, pictures, reduced, again: true }); } // one bad moment on the line is not the site's fault
    if (asleep) throw new NotReady(`page_not_ready: ${url} did not finish starting: ${asleep.text}. Nothing was scanned, because a page that is not awake looks like a page without motion. Try again in a minute.`);
    if (clock) await page.evaluate(() => { window.__clock.hush(); window.__clock.loaded = true; return window.__clock.take(); });
    return { page, files, url: response?.url() ?? url, status: response?.status() ?? 200, answered, close: () => { waiting.forEach(clearTimeout); return context.close().catch(() => {}); } };
  } catch (error) { await context.close().catch(() => {}); throw error; }
}

/** Says no, clearly, to pages we should not or cannot read. */
export async function refuseIfNeeded({ page, status }) {
  // Heavy pages can take a while to draw anything at all.
  const blank = () => page.evaluate(() => !(document.body?.innerText.trim() || document.querySelector('img,svg,canvas,video') || window.__webmold.sealed().length));
  for (let i = 0; i < 40 && await blank(); i++) { await page.evaluate(() => window.__webmold.wait(300)); await new Promise(done => setTimeout(done, 60)); }
  const seen = await page.evaluate(() => {
    // Many ordinary pages carry a hidden sign-in popup, so only a field in plain view counts.
    const shown = q => [...document.querySelectorAll(q)].some(e => { const r = e.getBoundingClientRect(); return e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && r.width > 60 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && [e, e.closest('form')].includes(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
    return {
      title: document.title,
      login: shown('input[type=password]'),
      payment: shown('input[autocomplete^="cc-"]'),
      text: document.body.innerText.trim().length,
      pictures: document.querySelectorAll('img,svg,canvas,video').length + window.__webmold.sealed().length,
    };
  });
  if (status >= 400 || /just a moment|attention required|access denied|are you a robot/i.test(seen.title)) {
    throw new Refusal(`This site blocked the scan (status ${status}, "${seen.title}"). WebMold does not work around blocks.`);
  }
  if ((seen.login && seen.text < 1500) || seen.payment) {
    throw new Refusal(`This looks like a ${seen.login ? 'login' : 'payment'} page. WebMold does not scan those.`);
  }
  if (!seen.text && !seen.pictures) throw new Refusal('Nothing appeared on the page within 12 seconds, so there is nothing to scan.');
}
