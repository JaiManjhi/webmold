#!/usr/bin/env node
// Step 1: takes a reference apart into labelled pictures, its colors, and where it moves.
//   node frames.mjs <video or link> <folder> [--every 0.5] [--from 0] [--to 24]
// A video is read by the second. A link is read by scroll depth, at 1440 and 390 wide.
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SIZES, address, goTo, launch, read, sheet, stop, visit } from './shared.mjs';

const { words: [source, folder], every, from = 0, to } = read(process.argv.slice(2));
if (!source || !folder) stop('Use: node frames.mjs <video or link> <folder> [--every 0.5] [--from 0] [--to 24]');
mkdirSync(folder, { recursive: true });
const browser = await launch(), isVideo = existsSync(source) && statSync(source).isFile() && /\.(mp4|webm|mov|m4v)$/i.test(source);

/** Every picture, scaled down, so that colors and movement can be counted. Runs in a blank page. */
const count = (pictures) => {
  const load = async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob());
    const pen = new OffscreenCanvas(240, Math.round(240 * bitmap.height / bitmap.width)).getContext('2d'); pen.drawImage(bitmap, 0, 0, pen.canvas.width, pen.canvas.height);
    return pen.getImageData(0, 0, pen.canvas.width, pen.canvas.height).data;
  };
  return (async () => {
    const bins = new Map(), moves = []; let before = null, all = 0;
    for (const one of pictures) {
      const px = await load(one); let sum = 0;
      for (let i = 0; i < px.length; i += 4) {
        const key = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4, bin = bins.get(key) ?? [0, 0, 0, 0];
        bin[0]++; bin[1] += px[i]; bin[2] += px[i + 1]; bin[3] += px[i + 2]; bins.set(key, bin); all++;
        if (before) sum += Math.abs(px[i] - before[i]) + Math.abs(px[i + 1] - before[i + 1]) + Math.abs(px[i + 2] - before[i + 2]);
      }
      moves.push(before ? sum / (px.length / 4) / 7.65 : 0); before = px;
    }
    // Neighbouring bins that hold the same color to the eye become one.
    const colors = [];
    for (const [n, r, g, b] of [...bins.values()].sort((a, b) => b[0] - a[0])) {
      const c = [r / n, g / n, b / n], near = colors.find((o) => Math.hypot(o.c[0] - c[0], o.c[1] - c[1], o.c[2] - c[2]) < 30);
      if (near) near.n += n; else colors.push({ c, n });
    }
    return { moves, colors: colors.map(({ c, n }) => ({ hex: `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`, share: n / all, vivid: Math.max(...c) - Math.min(...c) })) };
  })();
};

async function save(name, shots) {
  const blank = await browser.newPage(), { moves, colors } = await blank.evaluate(count, shots.map((s) => s.picture.toString('base64'))); await blank.close();
  const top = Math.max(...moves, 0.01), files = [];
  shots.forEach((s, i) => { s.label = `${s.label}   moves ${'|'.repeat(Math.round(moves[i] / top * 20)) || '-'}`; writeFileSync(join(folder, `${name}-${String(i).padStart(3, '0')}.jpg`), s.picture); });
  for (let i = 0; i < shots.length; i += 12) { const file = join(folder, `sheet-${name}-${i / 12 + 1}.jpg`); await sheet(browser, shots.slice(i, i + 12), file, name === 'phone' ? { columns: 6, width: 330 } : {}); files.push(file); }
  writeFileSync(join(folder, `${name}.json`), JSON.stringify(shots.map((s) => s.share)));
  const pct = (c) => `${c.hex} ${(c.share * 100).toFixed(1)}%`;
  console.log(`\n${name}: ${shots.length} pictures. Look at every sheet:\n  ${files.join('\n  ')}`);
  console.log(`  largest colors   ${colors.slice(0, 7).map(pct).join('  ')}`);
  console.log(`  strongest colors ${colors.filter((c) => c.vivid > 60 && c.share > 0.0004).sort((a, b) => b.vivid - a.vivid).slice(0, 5).map(pct).join('  ') || 'none'}`);
}

if (isVideo) {
  const page = await browser.newPage(); await page.route('http://reference.test/**', (r) => r.request().url().endsWith('video') ? r.fulfill({ path: resolve(source), contentType: 'video/mp4' }) : r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><video muted style="display:block">' }));
  await page.goto('http://reference.test/');
  const film = await page.evaluate(async () => {
    const v = document.querySelector('video'); v.src = URL.createObjectURL(await (await fetch('/video')).blob());
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('This browser cannot play the video.')); });
    return { width: v.videoWidth, height: v.videoHeight, seconds: v.duration };
  }).catch((e) => stop(e.message));
  console.log(`${film.width}x${film.height}, ${film.seconds.toFixed(1)} seconds`); await page.setViewportSize({ width: film.width, height: film.height });
  const end = Math.min(to ?? film.seconds, film.seconds), step = Number(every ?? Math.max(0.5, film.seconds / 72)), shots = [];
  for (let t = Number(from); t < end + 0.001; t += step) {
    await page.evaluate((t) => new Promise((ok) => { const v = document.querySelector('video'); v.onseeked = () => requestAnimationFrame(() => requestAnimationFrame(ok)); v.currentTime = t; }), Math.min(t, film.seconds - 0.03));
    shots.push({ picture: await page.screenshot({ type: 'jpeg', quality: 90 }), label: `${t.toFixed(2)} s  ${Math.round(t / film.seconds * 100)}%`, share: t / film.seconds });
  }
  await save('video', shots);
} else {
  const url = address(source), count = Math.round(1 / Number(every ?? 0.04));
  for (const [name, shots] of await Promise.all(Object.entries(SIZES).map(async ([name, size]) => {
    const page = await visit(browser, url, size), shots = [];
    for (let i = 0; i <= count; i++) { await goTo(page, i / count, 600); shots.push({ picture: await page.screenshot({ type: 'jpeg', quality: 90 }), label: `${Math.round(i / count * 100)}%`, share: i / count }); }
    return [name, shots];
  }))) await save(name, shots);
  console.log('\nFor exact colors, fonts, hovers and distances of a live page, also run: npx webmold scan <link>');
}
await browser.close();
