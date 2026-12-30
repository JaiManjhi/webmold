// Films two pages nobody scanned, and reads the video back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compare } from '../src/compare.js';

test('any two pages make a film without a score', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')), page = (name, tall) => { mkdirSync(join(folder, name)); writeFileSync(join(folder, name, 'index.html'), `<!doctype html><title>${name}</title><body style="margin:0;height:${tall}px;background:linear-gradient(#fff,#246)">`); return join(folder, name); };
  try {
    const said = [], r = await compare({ folder, url: page('one', 1500), target: page('two', 1200), tell: t => said.push(t) }), film = readFileSync(r.file);
    assert.equal(r.score, null); assert.match(r.file, /[\\/]\.webmold[\\/]one-vs-two\.mp4$/); assert.equal(film.subarray(4, 8).toString(), 'ftyp'); assert.ok(r.length >= 3 && r.length <= 5, `${r.length}s`); assert.deepEqual([...new Set(said)], ['Opening', 'Filming', 'Finishing']);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('--mobile makes a tall film of both pages on phones', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')), page = name => { mkdirSync(join(folder, name)); writeFileSync(join(folder, name, 'index.html'), `<!doctype html><meta name="viewport" content="width=device-width"><title>${name}</title><body style="margin:0;height:1500px;background:linear-gradient(#fff,#246)">`); return join(folder, name); };
  try {
    const r = await compare({ folder, url: page('one'), target: page('two'), phone: true }), film = readFileSync(r.file), at = film.indexOf('avc1', film.indexOf('stsd')); assert.match(r.file, /one-vs-two-mobile\.mp4$/); assert.deepEqual([film.readUInt16BE(at + 28), film.readUInt16BE(at + 30)], [1080, 1920]);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('two pages that do not scroll are refused in plain words', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')); writeFileSync(join(folder, 'index.html'), '<!doctype html><title>still</title><p>Hi');
  try { await assert.rejects(compare({ folder, url: folder, target: folder }), /Neither page scrolls/); } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('compare says what is wrong with a page, and then ends', () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')), tool = fileURLToPath(new URL('../bin/webmold.js', import.meta.url)); mkdirSync(join(folder, 'one')); mkdirSync(join(folder, 'empty')); writeFileSync(join(folder, 'one', 'index.html'), '<!doctype html><title>one</title>');
  try {
    for (const [wrong, words] of [['./empty', /There is no index\.html in/], ['no page', /That is not a web address/]]) { const r = spawnSync(process.execPath, [tool, 'compare', './one', wrong], { cwd: folder, encoding: 'utf8', timeout: 20000 }); assert.equal(r.error, undefined, 'it kept running'); assert.equal(r.status, 2); assert.match(r.stderr, words); }
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
