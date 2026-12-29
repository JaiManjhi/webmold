// Your page can be a web address, a folder or an html file. A folder is served on this computer only, for as long as the command runs.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { Refusal } from './browser.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff': 'font/woff', '.woff2': 'font/woff2' };

/** The whole address of what someone typed. A file or folder stays as it is. */
export const address = text => existsSync(text) ? text : new URL(/^\w+:\/\//.test(text) ? text : `${/^(localhost|127\.|\[::1\])/.test(text) ? 'http' : 'https'}://${text}`).href;

/** Returns { url, close }. */
export async function hostPage(target) {
  if (/^https?:\/\//.test(target) || !existsSync(target)) {
    const url = /^https?:\/\//.test(target) ? target : /^[\w.-]+(:\d+)?(\/|$)/.test(target) ? `http://${target}` : null; if (!url) throw new Refusal(`${target} is not a web address, a folder or a file.`);
    await fetch(url, { signal: AbortSignal.timeout(15000) }).catch(() => { throw new Refusal(`Nothing answers at ${url}. Is your site running? You can also give a folder, such as .\\site`); });
    return { url, close() {} };
  }
  const whole = resolve(target), folder = statSync(whole).isDirectory(), root = folder ? whole : dirname(whole), start = folder ? '' : basename(whole);
  if (folder && !existsSync(join(root, 'index.html'))) throw new Refusal(`There is no index.html in ${target}.`);
  const server = createServer((ask, answer) => {
    let file; try { file = resolve(root, '.' + decodeURIComponent(new URL(ask.url, 'http://x').pathname)); } catch { file = ''; }
    if (file !== root && !file.startsWith(root.endsWith(sep) ? root : root + sep)) { answer.writeHead(404).end(); return; } // nothing outside the folder
    const inside = existsSync(file) && statSync(file).isDirectory(), at = new URL(ask.url, 'http://x');
    if (inside && !at.pathname.endsWith('/')) { answer.writeHead(301, { location: `${at.pathname}/${at.search}` }).end(); return; } // without the slash, the page would look for its styles one folder too high
    if (inside) file = join(file, 'index.html');
    if (!existsSync(file)) { answer.writeHead(404).end(); return; }
    // A video can only loop or jump when the browser may ask for a part of the file.
    const { size } = statSync(file), part = /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? ''), first = part ? +part[1] : 0, end = Math.min(size, part?.[2] ? +part[2] + 1 : size), head = { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    if (part && first >= end) { answer.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; }
    answer.writeHead(part ? 206 : 200, { ...head, 'content-length': end - first, ...(part ? { 'content-range': `bytes ${first}-${end - 1}/${size}` } : {}) }); if (size) createReadStream(file, { start: first, end: end - 1 }).pipe(answer); else answer.end();
  });
  await new Promise((ready, no) => server.once('error', no).listen(0, '127.0.0.1', ready));
  return { url: `http://127.0.0.1:${server.address().port}/${encodeURIComponent(start)}`, close() { server.closeAllConnections(); server.close(); } };
}
