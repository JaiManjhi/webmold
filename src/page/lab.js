// Picture work, done inside a blank browser page so WebMold needs no image library.

/** Loads the helpers into the blank page once. */
export function setup() {
  const open = async b64 => createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
  const pixels = (img, w = img.width, h = img.height) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  window.lab = { open, pixels, last: null };
}

/**
 * Compares this screenshot with the previous one, after undoing the scroll between them.
 * Returns the areas that changed and that no mask covers, as [x, y, width, height].
 */
export async function compare({ shot, dy, masks, keep = true }) {
  const { open, pixels } = window.lab, CELL = 12, img = await open(shot), W = img.width, H = img.height, now = pixels(img), before = window.lab.last;
  if (keep) window.lab.last = { now, W, H };
  if (!before || before.W !== W || before.H !== H || Math.abs(dy) > H * .85) return { regions: [], changed: 0 };
  const cols = Math.floor(W / CELL), rows = Math.floor(H / CELL), hot = new Uint8Array(cols * rows); let changed = 0, compared = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = c * CELL, y0 = r * CELL; if (y0 + dy < 0 || y0 + CELL + dy > H) continue;
    let sum = 0;
    for (let y = y0; y < y0 + CELL; y += 2) for (let x = x0; x < x0 + CELL; x += 2) {
      const a = (y * W + x) * 4, b = ((y + dy) * W + x) * 4;
      sum += Math.max(Math.abs(now[a] - before.now[b]), Math.abs(now[a + 1] - before.now[b + 1]), Math.abs(now[a + 2] - before.now[b + 2]));
    }
    compared++;
    if (sum / 36 < 5) continue;
    changed++;
    if (!masks.some(m => x0 + CELL > m[0] && x0 < m[2] && y0 + CELL > m[1] && y0 < m[3])) hot[r * cols + c] = 1;
  }
  // Join neighbouring cells into areas.
  const regions = [], seen = new Uint8Array(cols * rows);
  for (let i = 0; i < hot.length; i++) {
    if (!hot[i] || seen[i]) continue;
    const todo = [i]; seen[i] = 1; let n = 0, x0 = cols, x1 = 0, y0 = rows, y1 = 0;
    while (todo.length) {
      const q = todo.pop(), r = Math.floor(q / cols), c = q % cols; n++;
      x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, r); y1 = Math.max(y1, r);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const rr = r + a, cc = c + b, k = rr * cols + cc; if (rr >= 0 && rr < rows && cc >= 0 && cc < cols && hot[k] && !seen[k]) { seen[k] = 1; todo.push(k); } }
    }
    if (n >= 3) regions.push({ n, box: [x0 * CELL, y0 * CELL, (x1 - x0 + 1) * CELL, (y1 - y0 + 1) * CELL] });
  }
  return { regions: regions.sort((a, b) => b.n - a.n).slice(0, 6).map(r => r.box), changed: compared ? changed / compared : 0 };
}

/** Puts several screenshots side by side in one small picture and reads its main colors. */
export async function strip({ shots, width, quality = .72 }) {
  const { open, pixels } = window.lab, imgs = await Promise.all(shots.map(open)), gap = 6, h = Math.max(...imgs.map(i => Math.round(i.height * width / i.width)));
  const c = new OffscreenCanvas(imgs.length * (width + gap) - gap, h), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high'; imgs.forEach((i, k) => x.drawImage(i, k * (width + gap), 0, width, Math.round(i.height * width / i.width)));
  const bins = new Map();
  for (const i of imgs) { const p = pixels(i, 48, 48); for (let k = 0; k < p.length; k += 4) { const id = [p[k], p[k + 1], p[k + 2]].map(v => Math.round(v / 40)).join(), b = bins.get(id) || [0, 0, 0, 0]; b[0]++; b[1] += p[k]; b[2] += p[k + 1]; b[3] += p[k + 2]; bins.set(id, b); } }
  const colors = [...bins.values()].sort((a, b) => b[0] - a[0]).slice(0, 5).map(b => '#' + b.slice(1).map(v => Math.round(v / b[0]).toString(16).padStart(2, '0')).join(''));
  const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality })).arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { data: btoa(s), width: c.width, height: c.height, colors };
}
