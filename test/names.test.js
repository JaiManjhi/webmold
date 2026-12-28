// Scanning a page again must not rename what somebody has already put on their page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { keepNames, toMotion } from '../src/motionfile.js';
import { pageFolder } from '../src/blueprint.js';

const view = { name: 'desktop', width: 1440, height: 900 }, sections = [{ key: 'main', box: [0, 0, 1440, 3000] }];
const reveal = (id, key, a = 'self') => ({ id, type: 'reveal', section: 0, items: [{ key, box: [0, 0, 10, 10] }], trigger: { a, e: 'top', at: .8, px: 0 }, each: false, replay: false, delays: [0], parts: [{ frames: [{ opacity: '0' }, { opacity: '1' }], duration: 300, delay: 0 }] });
const result = scenes => [{ view, sections, scenes, review: [], left: [] }], saved = results => ({ labels: toMotion('http://x/', results).labels, views: { desktop: { scenes: results[0].scenes } } });

test('a scene keeps its name when another one appears before it', () => { const old = saved(result([reveal('D1', 'a'), reveal('D2', 'b')])), now = result([reveal('D1', 'new'), reveal('D2', 'a'), reveal('D3', 'b')]); keepNames(now, old); assert.deepEqual(now[0].scenes.map(s => [s.id, s.items[0].key]), [['D1', 'a'], ['D2', 'b'], ['D3', 'new']]); });
test('a name that is gone is not given to something else', () => { const old = saved(result([reveal('D1', 'a'), reveal('D2', 'b')])), now = result([reveal('D1', 'b'), reveal('D2', 'c')]); keepNames(now, old); assert.deepEqual(now[0].scenes.map(s => s.id), ['D2', 'D3']); });
test('blocks that rules mention keep their names too', () => { const old = saved(result([reveal('D1', 'a', 'wrap'), reveal('D2', 'b', 'box')])), again = toMotion('http://x/', result([reveal('D1', 'b', 'box'), reveal('D2', 'c', 'other')]), old).labels.desktop.anchors; assert.deepEqual(again, { A2: ['box'], A3: ['other'] }); });
test('two sites with a home page each get a folder of their own', () => { const folder = mkdtempSync(join(tmpdir(), 'webmold-')); try { mkdirSync(join(folder, '.webmold')); writeFileSync(join(folder, '.webmold/webmold.json'), JSON.stringify({ pages: { home: { url: 'https://www.one.com/' } } })); assert.equal(pageFolder(folder, 'https://one.com', 'home'), 'home'); assert.equal(pageFolder(folder, 'https://two.app/', 'home'), 'two-app'); assert.equal(pageFolder(folder, 'https://two.app/about', 'about'), 'about'); } finally { rmSync(folder, { recursive: true, force: true }); } });
