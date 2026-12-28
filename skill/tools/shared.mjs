// What both tools need: a browser with a real graphics chip, page addresses, and contact sheets.
import { existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SIZES = { wide: { width: 1440, height: 900 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true } };

export async function launch() {
  const { chromium } = await import('playwright-core').catch(() => stop('This tool needs playwright-core. Run: npm install --save-dev playwright-core'));
  const args = ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];
  for (const channel of ['chrome', 'msedge']) try { return await chromium.launch({ channel, headless: true, args }); } catch { /* try the next one */ }
  return stop('Neither Google Chrome nor Microsoft Edge was found on this computer.');
}

export function stop(reason) { console.error(reason); process.exit(2); }

/** Splits `a b --name value` into { words: ['a', 'b'], name: 'value' }. */
export function read(argv) {
  const out = { words: [] };
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[++i]; else out.words.push(argv[i]);
  return out;
}

/** A folder, a file or a web address, as something the browser can open. */
export function address(text) {
  if (!existsSync(text)) return /^https?:\/\//.test(text) ? text : `https://${text}`;
  const path = resolve(text);
  return pathToFileURL(statSync(path).isDirectory() ? [join(path, 'index.html'), join(path, 'dist', 'index.html')].find(existsSync) ?? stop(`No index.html in ${text}`) : path).href;
}

/** Opens a page and waits until it is ready. A page may say "not yet" with the class `waiting` on <html>. */
export async function visit(browser, url, size, more = {}) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, isMobile: size.isMobile, hasTouch: size.hasTouch, ...more });
  const answer = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch((e) => stop(`Could not open ${url}: ${e.message.split('\n')[0]}`));
  if (answer && answer.status() >= 400) stop(`${url} answered with ${answer.status()}. A site that says no is left alone.`);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForFunction(() => !document.documentElement.classList.contains('waiting'), null, { timeout: 60000 }).catch(() => stop('The page never finished loading: <html> still has the class "waiting".'));
  await page.waitForTimeout(2300); // let an opening animation end
  return page;
}

export async function goTo(page, share, wait = 350) {
  await page.evaluate((s) => scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * s), behavior: 'instant' }), share);
  await page.waitForTimeout(wait);
}

/** Lays pictures out in rows with a line of text under each, and saves them as one picture. */
export async function sheet(browser, cells, file, { columns = 4, width = 600 } = {}) {
  const page = await browser.newPage({ viewport: { width: columns * (width + 8) + 8, height: 600 } });
  await page.setContent(`<style>body{margin:8px;display:grid;grid-template-columns:repeat(${columns},${width}px);gap:8px;background:#222;font:600 15px monospace;color:#fff}figure{margin:0}img{width:100%;display:block}figcaption{padding:4px 0}</style>${
    cells.map((c) => `<figure><img src="data:image/jpeg;base64,${c.picture.toString('base64')}"><figcaption>${c.label}</figcaption></figure>`).join('')}`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.screenshot({ path: file, type: 'jpeg', quality: 82, fullPage: true });
  await page.close();
}
