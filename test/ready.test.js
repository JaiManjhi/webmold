// Pages that wake up late, or never. The scan must wait for the first kind and refuse the second. It may never call a sleeping page "all proven".
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, openPage, VIEWS } from '../src/browser.js';
import { scan } from '../src/scan.js';

const page = head => `<!doctype html><meta charset="utf-8"><title>Waking up</title><style>section{height:900px}#box{width:300px;height:200px;background:#246}</style>${head}<section><h1>One</h1></section><section><div id="box"></div></section><section><h2>End</h2></section>`;
const REVEAL = `box.style.cssText = 'opacity:0;transform:translateY(80px);transition:opacity .6s ease-out,transform .6s ease-out'; new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); box.style.opacity = 1; box.style.transform = 'none'; } }, { rootMargin: '0px 0px -20% 0px' }).observe(box);`;
let server, other, browser, folder, home, away, flaky = 0;
const listen = handler => new Promise(go => { const s = createServer(handler).listen(0, '127.0.0.1', () => go(s)); }), address = s => `http://127.0.0.1:${s.address().port}`;
before(async () => {
  other = await listen((q, r) => { r.statusCode = 503; r.end(); }); away = address(other);
  const pages = {
    '/late': page('<script defer src="/slow.js"></script>'), '/chain': page('<script defer src="/chain.js"></script>'), '/never': page('<script async src="/hang.js"></script>'), '/broken': page('<script defer src="/broken.js"></script>'),
    '/flaky': page('<script defer src="/flaky.js"></script>'), '/asleep': page('<div id="__next"></div><script defer src="/fine.js"></script>'), '/foreign': page(`<script defer src="/fine.js"></script><script async src="${away}/chat.js"></script>`),
  };
  const js = (r, body) => { r.setHeader('content-type', 'text/javascript'); r.end(body); };
  server = await listen((q, r) => {
    if (pages[q.url]) { r.setHeader('content-type', 'text/html'); return r.end(pages[q.url]); }
    if (q.url === '/slow.js') return setTimeout(() => js(r, REVEAL), 5000);
    if (q.url === '/chain.js') return setTimeout(() => js(r, `const s = document.createElement('script'); s.src = '/slow.js'; document.head.append(s);`), 1500); // a script that loads the script that matters
    if (q.url === '/hang.js') return; // never answers
    if (q.url === '/fine.js') return js(r, REVEAL);
    if (q.url === '/flaky.js' && flaky++) return js(r, REVEAL);
    r.statusCode = 503; r.end();
  });
  home = address(server); browser = await launch(); folder = mkdtempSync(join(tmpdir(), 'webmold-'));
});
after(async () => { await browser.close(); for (const s of [server, other]) { s.closeAllConnections(); s.close(); } rmSync(folder, { recursive: true, force: true }); });

const open = path => openPage(browser, home + path, VIEWS.desktop, { clock: true }), hidden = p => p.evaluate(() => getComputedStyle(document.querySelector('#box')).opacity === '0');
const refused = reason => e => e.code === 'page_not_ready' && /^page_not_ready: /.test(e.message) && reason.test(e.message);
const all = { concurrency: true };
test('waking up', all, async t => {
  await Promise.all([
    t.test('a script that takes 5 seconds is waited for, and its motion is found', async () => { const r = await scan(home + '/late', { folder, sizes: ['desktop'] }), s = r.results[0].scenes; assert.equal(s.length, 1, JSON.stringify(r.honest[0].coverage.all_scenes)); assert.equal(s[0].type, 'reveal'); assert.ok(s[0].proof.proven); }),
    t.test('so is a script that another script asks for', async () => { const o = await open('/chain'); assert.ok(await hidden(o.page)); await o.close(); }),
    t.test('a script that never arrives stops the whole scan', async () => { await assert.rejects(scan(home + '/never', { folder, sizes: ['desktop'] }), refused(/1 of its scripts or style files had still not arrived/)); }),
    t.test('so does a script that fails twice', async () => { await assert.rejects(open('/broken'), refused(/failed to load.*broken\.js/)); }),
    t.test('one that fails only once does not', async () => { const o = await open('/flaky'); assert.ok(await hidden(o.page)); await o.close(); }),
    t.test('a page whose library never takes over is not ready', async () => { await assert.rejects(open('/asleep'), refused(/still not started/)); }),
    t.test('another company\'s broken chat window does not matter', async () => { const o = await open('/foreign'); assert.ok(await hidden(o.page)); await o.close(); }),
  ]);
});
