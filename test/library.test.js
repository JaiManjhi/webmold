// The taste library: every file is installed and named, every recipe in it runs, and the photo tool does what the text says.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { init } from '../src/init.js';
import { launch } from '../skill/tools/shared.mjs';

const skill = fileURLToPath(new URL('../skill/', import.meta.url)), text = file => readFileSync(join(skill, file), 'utf8').replaceAll('\r', '');
const library = readdirSync(join(skill, 'library')), folder = mkdtempSync(join(tmpdir(), 'webmold-')), browser = await launch();
after(async () => { await browser.close(); rmSync(folder, { recursive: true, force: true }); });

test('init installs the library, and every file that is named exists', () => {
  init(folder);
  const home = join(folder, '.claude/skills/webmold');
  for (const file of library) { assert.equal(readFileSync(join(home, 'library', file), 'utf8'), readFileSync(join(skill, 'library', file), 'utf8')); assert.ok(text('SKILL.md').includes(`library/${file}`), `${file} is not in the table of SKILL.md`); }
  for (const file of ['SKILL.md', 'CHOREOGRAPHY-CLONE.md', ...library.map(f => `library/${f}`)]) {
    for (const [, name] of text(file).matchAll(/`(?:library\/)?([A-Z][A-Z-]+\.md)`/g)) assert.ok(['BRIEF.md', 'DESIGN.md'].includes(name) || library.includes(name) || existsSync(join(home, name)), `${file} names ${name}`);
    for (const [name] of text(file).matchAll(/tools\/[\w-]+\.mjs/g)) assert.ok(existsSync(join(home, name)), `${file} names ${name}`);
  }
});

const root = text('library/MICRO-CRAFT.md').match(/```css\n(:root[\s\S]*?)```/)[1], dot = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
for (const file of library) for (const [, name, code] of text(`library/${file}`).matchAll(/```html\n<!-- recipe: ([\w-]+) -->\n([\s\S]*?)```/g)) test(`recipe ${name} runs, answers and fits a phone`, async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 700 } }), faults = [];
  page.on('pageerror', e => faults.push(e.message)); page.on('console', m => m.type() === 'error' && faults.push(m.text()));
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width"><style>${root} body { margin: 0; padding: 20px; background: var(--paper); font: 15px/1.45 sans-serif; }</style>${code.replaceAll('photo.jpg', dot)}`);
  const first = page.locator('button, a, input').first();
  if (await first.count()) { await first.hover({ force: true }); await first.focus(); }
  if (await page.locator('button').count()) await page.locator('button').first().click();
  await page.waitForTimeout(250);
  assert.deepEqual(faults, []); assert.ok(await page.evaluate(() => [...document.body.children].some(e => e.getBoundingClientRect().height > 15)), 'nothing to see');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390); await page.close();
});

test('the photo tool turns a cream background into the page, and keeps the original', async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }), photo = join(folder, 'mug.png');
  await page.setContent('<body style="margin:0;background:#f0e2c8"><div style="position:absolute;left:400px;top:250px;width:380px;height:420px;border-radius:40px;background:#33302c;box-shadow:20px 30px 40px rgba(60,40,10,.5)">');
  writeFileSync(photo, await page.screenshot()); const before = readFileSync(photo);
  const { stdout } = await promisify(execFile)(process.execPath, [join(skill, 'tools/photo.mjs'), photo, join(folder, 'out'), '--paper', '#c5c8bf', '--ink', '#11140f']);
  assert.match(stdout, /1200 x 900\. Sharp up to 600 px/); assert.match(stdout, /plain and light/); assert.match(stdout, /lamp +warm/); assert.match(stdout, /no frame/); assert.ok(before.equals(readFileSync(photo)));
  const [corner, mug] = await page.evaluate(async data => { const i = new Image(); i.src = data; await i.decode(); const c = new OffscreenCanvas(1200, 900).getContext('2d'); c.drawImage(i, 0, 0); return [[20, 20], [590, 460]].map(([x, y]) => [...c.getImageData(x, y, 1, 1).data].slice(0, 3)); }, `data:image/webp;base64,${readFileSync(join(folder, 'out/mug-match.webp')).toString('base64')}`);
  corner.forEach((v, k) => assert.ok(Math.abs(v - [197, 200, 191][k]) <= 2, `corner is ${corner}`)); assert.ok(Math.max(...mug) < 80, `the mug is ${mug}`); await page.close();
});
