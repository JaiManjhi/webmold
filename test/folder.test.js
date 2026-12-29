// `scan` and `check` both take a folder. It means the page inside it, never the browser's list of files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hostPage } from '../src/host.js';

const bin = fileURLToPath(new URL('../bin/webmold.js', import.meta.url)), run = (folder, ...args) => new Promise(done => execFile(process.execPath, [bin, ...args], { cwd: folder }, (error, out, err) => done({ code: error?.code ?? 0, text: out + err })));

test('scan opens the page inside a folder, and says so when there is none', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')); mkdirSync(join(folder, 'site')); mkdirSync(join(folder, 'empty'));
  writeFileSync(join(folder, 'site', 'index.html'), '<!doctype html><title>The page inside</title><body style="margin:0"><section style="height:1400px"><h1>Here</h1></section><section style="height:900px"><h2>There</h2></section>');
  const [good, bad] = await Promise.all([run(folder, 'scan', 'site'), run(folder, 'scan', 'empty')]); rmSync(folder, { recursive: true, force: true });
  assert.match(good.text, /The page inside/); assert.equal(good.code, 0, good.text); assert.match(bad.text, /There is no index\.html in/); assert.notEqual(bad.code, 0);
});

test('a page in a folder is found without the last slash, with its styles', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'webmold-')); mkdirSync(join(folder, 'page')); for (const f of ['index.html', 'page/index.html']) writeFileSync(join(folder, f), '<link rel="stylesheet" href="a.css">');
  const home = await hostPage(folder), answer = await fetch(`${home.url}page?a=1`); home.close(); rmSync(folder, { recursive: true, force: true });
  assert.equal(answer.status, 200); assert.match(answer.url, /\/page\/\?a=1$/);
});
