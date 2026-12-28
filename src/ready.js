// Decides when a page is awake. Before its scripts have run a page stands still, and a page that stands still would pass every test we have.
// So nothing is read until the site's own scripts and styles have arrived, the page has started, and it has stopped building itself.

export const PATIENCE = 15000; // how long nothing new may arrive before we give up
const LONGEST = 30000; // and how long a slow page that does make progress may take in all
const BUILDS = new Set(['script', 'stylesheet']), RESTLESS = 3000; // some pages never stop adding elements, for example while a demo plays

/** Follows the files the page is built from. Files from other companies, such as a chat window, are not worth waiting for. */
export function watchFiles(page, address) {
  const coming = new Map(), failed = new Set(), served = new Map(), status = new Map(), news = { at: Date.now() }, host = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } }, home = host(address);
  // The site's own address, and whichever address most of its scripts come from.
  const ours = u => host(u) === home || host(u) === host(page.url()) || host(u) === [...served].sort((a, b) => b[1] - a[1])[0]?.[0];
  page.on('response', r => { status.set(r.request(), r.status()); });
  page.on('request', r => { if (!BUILDS.has(r.resourceType())) return; coming.set(r, r.url()); if (r.resourceType() === 'script') served.set(host(r.url()), (served.get(host(r.url())) || 0) + 1); });
  // A script the site refuses to hand out counts as failed. The browser itself reports that as "aborted", just like one the page no longer wants.
  const end = (r, lost) => { if (!coming.delete(r)) return; const s = status.get(r) ?? 200; if (ours(r.url())) news.at = Date.now(); if (s >= 500 || s === 429 || s === 403 || lost) failed.add(r.url()); else failed.delete(r.url()); };
  page.on('requestfinished', r => end(r)); page.on('requestfailed', r => end(r, !/ABORTED|BLOCKED_BY|inspector|csp/i.test(r.failure()?.errorText ?? '')));
  return { news, coming: () => [...coming.values()].filter(ours), failed: () => [...failed].filter(ours) };
}

/** Runs in the page. Sites built with React or Vue arrive as a finished picture first. They work once the library has taken over its elements. */
function pulse() {
  const all = document.getElementsByTagName('*'), some = [document, ...[...all].slice(0, 400)], has = (el, start) => Object.keys(el).some(k => k.startsWith(start));
  const react = window.__next_f || window.__NEXT_DATA__ || document.querySelector('#__next,#___gatsby,[data-reactroot],[data-framer-hydrate-v2]'), vue = document.querySelector('#__nuxt');
  return { size: all.length, asleep: (react && !some.some(el => has(el, '__react'))) || (!react && vue && !has(vue, '__vue')) || false };
}

/** Waits until the page is awake. Returns null, or the reason why it is not. */
export async function wakeUp(page, files) {
  const begun = files.news.at = Date.now(); let size = -1, calm = 0, since = 0;
  for (;;) {
    const now = await page.evaluate(pulse).catch(() => ({ asleep: true })), late = files.coming(), broken = files.failed();
    if (!late.length && broken.length) return { failed: true, text: `${broken.length} of its scripts or style files failed to load, the first being ${broken[0].slice(0, 100)}` };
    if (!late.length && !now.asleep) {
      since ||= Date.now(); calm = now.size === size ? calm + 1 : 0; size = now.size;
      if (calm >= 2 || Date.now() - since > RESTLESS) return null;
    } else since = calm = 0;
    const spent = Math.round((Date.now() - begun) / 1000);
    if (Date.now() - files.news.at > PATIENCE || spent > LONGEST / 1000) return { text: late.length ? `after ${spent} seconds ${late.length} of its scripts or style files had still not arrived` : `its scripts arrived, but after ${spent} seconds the page had still not started` };
    await new Promise(go => setTimeout(go, 100));
  }
}
