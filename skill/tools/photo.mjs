#!/usr/bin/env node
// Makes a raw photo belong to a page: measures it, says which treatment fits, and writes the finished files.
//   node photo.mjs <photo> <folder> --paper "#f3f2ee" --ink "#15161a" [--accent "#b3401f"]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { launch, read, sheet, stop } from './shared.mjs';

const { words: [photo, folder], paper, ink, accent = ink } = read(process.argv.slice(2));
const color = (hex, name) => { const m = /^#?([\da-f]{6})$/i.exec(hex ?? ''); if (!m) stop(`--${name} needs a color such as "#f3f2ee".`); return [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255); };
if (!photo || !folder) stop('Use: node photo.mjs <photo> <folder> --paper "#f3f2ee" --ink "#15161a" [--accent "#b3401f"]');
const look = { paper: color(paper, 'paper'), ink: color(ink, 'ink'), accent: color(accent, 'accent') };
const TYPES = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp', '.avif': 'avif' }, type = TYPES[extname(photo).toLowerCase()];
if (!type) stop('Give a .jpg, .png, .webp or .avif file. A phone\'s .heic has to be saved as .jpg first.');
mkdirSync(folder, { recursive: true });

/** Runs in the page: reads the picture, then writes each version. */
const work = async ([src, { paper, ink, accent }]) => {
  const img = new Image(); img.src = src; await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight, lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
  const get = (w) => { const h = Math.round((H * w) / W), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return { c, g, w, h, d: g.getImageData(0, 0, w, h) }; };
  const { w, h, d: { data } } = get(Math.min(W, 420)), px = (k) => [data[k * 4] / 255, data[k * 4 + 1] / 255, data[k * 4 + 2] / 255];
  const share = (list, p) => list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))];
  const all = Array.from({ length: w * h }, (_, k) => px(k)), light = all.map((c) => lum(...c));
  // The outer edge tells whether the background is plain.
  const rim = all.filter((_, k) => { const x = k % w, y = (k - x) / w, m = Math.max(3, w * 0.03); return x < m || y < m || x >= w - m || y >= h - m; });
  const back = [0, 1, 2].map((c) => share(rim.map((p) => p[c]), 0.5)), far = (p) => Math.max(...p.map((v, c) => Math.abs(v - back[c])));
  const calm = rim.filter((p) => far(p) < 0.14), plain = calm.length / rim.length > 0.82, tone = lum(...back); // a cable may touch the edge
  const low = share([...light], 0.01), mid = share([...light], 0.5), high = share([...light], 0.99);
  // Near-white areas show the color of the lamp.
  const bright = all.filter((_, k) => light[k] > low + (high - low) * 0.8), lamp = [0, 1, 2].map((c) => bright.reduce((s, p) => s + p[c], 0) / bright.length), warm = lamp[0] - lamp[2];
  let side = 0, count = 0; const box = [w, h, 0, 0];
  all.forEach((p, k) => { if (plain && far(p) < 0.16) return; const x = k % w, y = (k - x) / w; side += light[k] * (x / w - 0.5); count += light[k]; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); });

  // On a light page black becomes the ink and white the paper; on a dark page the other way round.
  const [dark, pale] = lum(...paper) > lum(...ink) ? [ink, paper] : [paper, ink], dim = lum(...paper) < 0.5, mix = (a, b, t) => a.map((v, c) => v + (b[c] - v) * t), clip = (v) => Math.min(1, Math.max(0, v));
  const melts = plain && (dim ? tone < 0.2 : tone > 0.72), balance = lamp.map((v) => Math.min(1.3, 1 + (lum(...lamp) / Math.max(0.05, v) - 1) * (plain ? 0.85 : 0.35))); // a wooden desk is orange without any lamp
  const edge = (p) => [0, 1, 2].map((c) => share(calm.map((q) => q[c] * balance[c]), p));
  const to = melts && !dim ? Math.min(...edge(0.04)) : high, from = melts && dim ? Math.max(...edge(0.98)) : low;
  const bend = Math.log(0.42) / Math.log(clip((mid - from) / (to - from)) * 0.96 + 0.02), gamma = melts ? 1 : Math.min(1.25, Math.max(0.6, bend));
  const loud = Math.max(...accent) - Math.min(...accent), centre = mix(mix(dark, pale, 0.5), accent, clip(0.6 - loud * 0.75)); // a loud accent would stain every shadow
  const make = {
    match: (p) => (plain ? p : mix(p, Array(3).fill(lum(...p)), 0.35)).map((v, c) => dark[c] + (pale[c] - dark[c]) * clip((v * balance[c] - from) / (to - from))),
    inks: (p) => { const t = clip((lum(...p.map((v, c) => v * balance[c])) - from) / (to - from)) ** gamma; return t < 0.5 ? mix(dark, centre, t * 2) : mix(centre, pale, t * 2 - 1); },
  };
  const files = {}, full = Math.min(W, 2400);
  for (const [name, turn] of Object.entries(make)) {
    const { c, g, d } = get(full);
    for (let k = 0; k < d.data.length; k += 4) { const out = turn([d.data[k] / 255, d.data[k + 1] / 255, d.data[k + 2] / 255]); for (let q = 0; q < 3; q++) d.data[k + q] = out[q] * 255; }
    g.putImageData(d, 0, 0);
    files[name] = c.toDataURL('image/webp', 0.84).split(',')[1];
  }
  return { W, H, plain, tone, low, high, warm, side: count ? side / count : 0, box: box.map((v, k) => Math.round((v / (k % 2 ? h : w)) * 100)), dim, melts, files };
};

const raw = readFileSync(photo), browser = await launch(), page = await browser.newPage();
const seen = await page.evaluate(work, [`data:image/${type};base64,${raw.toString('base64')}`, look]).catch((e) => stop(`Could not read ${photo}: ${e.message.split('\n')[0]}`));
const name = basename(photo, extname(photo)), css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
for (const [kind, data] of Object.entries(seen.files)) writeFileSync(join(folder, `${name}-${kind}.webp`), Buffer.from(data, 'base64'));

// Raw and finished, side by side on the real page color.
const view = await browser.newPage({ viewport: { width: 640, height: Math.round((560 * seen.H) / seen.W) + 80 } }), cells = [];
for (const [label, data, kind] of [['raw', raw.toString('base64'), type], ['match', seen.files.match, 'webp'], ['inks', seen.files.inks, 'webp']]) {
  await view.setContent(`<body style="margin:0;padding:40px;background:${css(look.paper)}"><img style="width:560px;display:block" src="data:image/${kind};base64,${data}">`);
  await view.evaluate(() => document.images[0].decode());
  cells.push({ label, picture: await view.screenshot({ type: 'jpeg', quality: 90 }) });
}
await sheet(browser, cells, join(folder, `${name}-sheet.jpg`), { columns: 3 });
await browser.close();

const back = seen.plain ? `plain and ${seen.tone > 0.72 ? 'light' : seen.tone < 0.2 ? 'dark' : 'mid-toned'}` : 'busy', side = Math.abs(seen.side) < 0.012 ? 'even, or from the front' : seen.side < 0 ? 'brighter on the left' : 'brighter on the right';
const advice = seen.melts ? `match, no frame: the background becomes the page. Let it run free on the canvas.`
  : seen.plain ? `the background is plain but ${seen.dim ? 'too light for this dark page' : 'too dark for this light page'}. Cut the product out, or show it framed with match.`
    : `framed. Use inks for a proof or a mood, match when the color of the product matters.`;
console.log(`${photo}
  size        ${seen.W} x ${seen.H}. Sharp up to ${Math.floor(seen.W / 2)} px wide on the page.${seen.W < 1200 ? ' Too small for a full-width place.' : ''}
  background  ${back}${seen.plain ? `. The product fills ${seen.box[0]}% to ${seen.box[2]}% across, ${seen.box[1]}% to ${seen.box[3]}% down.` : ''}
  tones       black at ${Math.round(seen.low * 100)}%, white at ${Math.round(seen.high * 100)}%${seen.high - seen.low < 0.55 ? ', flat' : ''}
  lamp        ${seen.warm > 0.06 ? 'warm' : seen.warm < -0.06 ? 'cold' : 'neutral'}
  light       ${side}
  use         ${advice}
Written: ${name}-match.webp, ${name}-inks.webp, ${name}-sheet.jpg in ${folder}. Look at the sheet before you choose.`);
