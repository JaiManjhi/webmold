// Finds everything on the page that HTML cannot copy, such as canvases, videos and drawings, and says how each one is staged:
// where it sits, what it is made with, and what stands on top of it. Runs inside the page being scanned.
export function media({ sections }) {
  const W = window.__webmold, vw = innerWidth, vh = innerHeight, nodes = sections.map(k => W.find(k)), round = Math.round, shown = el => { const r = el.getBoundingClientRect(); return r.width >= 60 && r.height >= 40 && el.checkVisibility({ visibilityProperty: true }); };
  const rect = el => { const r = el.getBoundingClientRect(); return [round(r.left + scrollX), round(r.top + scrollY), round(r.width), round(r.height)]; };
  const stays = el => { for (let n = el; n && n !== document.body; n = n.parentElement) if (/fixed|sticky/.test(getComputedStyle(n).position)) return true; return false; };
  const holder = el => el.closest('spline-viewer,rive-canvas,dotlottie-player,dotlottie-wc,lottie-player,model-viewer'), texts = [...document.querySelectorAll('h1,h2,h3,p,a,button')].filter(e => e.checkVisibility({ visibilityProperty: true }) && e.innerText?.trim()).slice(0, 900).map(e => ({ r: rect(e), big: parseFloat(getComputedStyle(e).fontSize) >= 26 }));
  /** What the element itself gives away about how it is drawn. */
  const signs = el => {
    const out = [], host = holder(el); if (host) out.push(host.tagName.toLowerCase());
    if (el.tagName === 'CANVAS') { if (el.dataset.engine) out.push(el.dataset.engine); if (el.__r3f || el.parentElement?.__r3f) out.push('react-three-fiber'); const c = W.contexts.get(el); if (c) out.push(c); }
    if (el.closest('[data-rive],[class*=rive i]')) out.push('rive'); if (el.closest('[class*=lottie i],[data-lottie]') || el.querySelector?.('[id^=__lottie]')) out.push('lottie'); if (el.closest('[class*=spline i]')) out.push('spline'); return out;
  };
  const row = (el, kind, spot = el) => {
    const box = rect(spot), s = getComputedStyle(spot), up = el.closest('figure,[class*=card i],a,li') ?? el.parentElement, us = up && getComputedStyle(up), mid = box[0] + box[2] / 2, on = texts.filter(t => t.r[0] < box[0] + box[2] && t.r[0] + t.r[2] > box[0] && t.r[1] < box[1] + box[3] && t.r[1] + t.r[3] > box[1] && t.r[1] + t.r[3] / 2 > box[1] && t.r[1] + t.r[3] / 2 < box[1] + box[3]);
    const inside = nodes.findIndex(n => n?.contains(el)), at = inside >= 0 ? inside : nodes.findIndex(n => { if (!n) return false; const r = rect(n); return box[1] + box[3] / 2 >= r[1] && box[1] + box[3] / 2 < r[1] + r[3]; }), blend = [spot, spot.parentElement].map(e => e && getComputedStyle(e).mixBlendMode).find(b => b && b !== 'normal') ?? 'normal', mask = [spot, spot.parentElement].map(e => e && getComputedStyle(e).maskImage).find(m => m && m !== 'none' && /gradient/.test(m));
    return { kind, key: W.key(el), box, section: at, stays: stays(el), signs: signs(el), blend, opacity: +s.opacity, radius: round(Math.min(999, Math.max(parseFloat(s.borderTopLeftRadius) || 0, us && /hidden|clip/.test(us.overflow) ? parseFloat(us.borderTopLeftRadius) || 0 : 0))), fit: s.objectFit, masked: mask ? mask.slice(0, 200) : null, frame: box[2] >= vw * .92 ? 'full width' : Math.abs(mid - vw / 2) < vw * .08 ? 'centered' : mid < vw / 2 ? 'left' : 'right', words: on.length, headline: on.some(t => t.big), fills: box[2] >= vw * .9 && box[3] >= vh * .7 };
  };
  const all = q => [...document.querySelectorAll(q)].filter(shown), out = [];
  for (const c of all('canvas')) out.push({ ...row(c, 'canvas'), context: W.contexts.get(c) ?? 'unknown' });
  for (const c of W.sealed().filter(shown)) { const host = W.hostOf(c); W.spots.set(W.key(host), c); out.push({ ...row(host, 'canvas', c), context: W.contexts.get(c) }); }
  for (const v of all('video')) out.push({ ...row(v, 'video'), seconds: Number.isFinite(v.duration) ? round(v.duration * 10) / 10 : null, loop: v.loop, autoplay: v.autoplay, muted: v.muted, controls: v.controls });
  for (const f of all('iframe')) if (!stays(f)) out.push(row(f, 'embed'));
  // A drawing worth a brief: large, and more than a logo or an icon.
  for (const s of all('svg').filter(s => s.getBoundingClientRect().width >= 180 && !s.parentElement.closest('svg'))) { const parts = s.querySelectorAll('path,rect,circle,line,polygon,ellipse,text').length; if (parts >= 6) out.push({ ...row(s, 'drawing'), parts, words: s.querySelectorAll('text').length, gradients: s.querySelectorAll('linearGradient,radialGradient').length, moves: !!s.querySelector('animate,animateTransform,animateMotion') }); }
  return out.filter((m, i) => !out.slice(0, i).some(o => o.key === m.key)).slice(0, 40);
}

/** Hides everything but one element, or shows all of it again. Nothing changes place, and the element is drawn on the page's own background. */
export function alone(key) {
  const W = window.__webmold; W.solo ??= document.head.appendChild(document.createElement('style')); for (const e of document.querySelectorAll('[data-webmold-solo]')) e.removeAttribute('data-webmold-solo');
  W.solo.textContent = key ? 'body *{visibility:hidden!important}body [data-webmold-solo],body [data-webmold-solo] *{visibility:visible!important}' : ''; if (key) W.find(key)?.setAttribute('data-webmold-solo', '');
}

/** Looks at pictures of one area, taken at different moments. Runs in a blank page. Says what kind of image it is in numbers: how flat, how sharp, how bright, which colors. */
export async function study({ shots }) {
  const SIZE = 160, open = async b64 => createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob()), imgs = await Promise.all(shots.map(open)), W = SIZE, H = Math.max(24, Math.min(240, Math.round(SIZE * imgs[0].height / imgs[0].width)));
  const pixels = i => { const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, W, H); return x.getImageData(0, 0, W, H).data; }, frames = imgs.map(pixels), light = (p, i) => p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114;
  const bins = new Map(); let sum = 0, warm = 0, vivid = 0, flat = 0, sharp = 0, straight = 0, specks = 0, n = 0;
  for (const p of frames) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4, l = light(p, i), dx = light(p, i + 4) - light(p, i - 4), dy = light(p, i + W * 4) - light(p, i - W * 4), edge = Math.hypot(dx, dy); n++; sum += l; warm += p[i] - p[i + 2]; vivid += Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
    if (edge < 3) flat++; if (edge > 36) { sharp++; if (Math.min(Math.abs(dx), Math.abs(dy)) < Math.max(Math.abs(dx), Math.abs(dy)) * .12) straight++; }
    if (l > 70 && [i - 8, i + 8, i - W * 8, i + W * 8].every(k => k < 0 || k >= p.length || l - light(p, k) > 42)) specks++;
    const id = (p[i] >> 5) << 10 | (p[i + 1] >> 5) << 5 | p[i + 2] >> 5, b = bins.get(id) ?? [0, 0, 0, 0]; b[0]++; b[1] += p[i]; b[2] += p[i + 1]; b[3] += p[i + 2]; bins.set(id, b);
  }
  const changed = (a, b) => { let c = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 14) c++; return +(c / (a.length / 4)).toFixed(3); }, colors = [];
  for (const b of [...bins.values()].sort((a, b) => b[0] - a[0])) { const c = b.slice(1).map(v => Math.round(v / b[0])); if (colors.every(q => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) > 44)) colors.push(c); if (colors.length === 5) break; }
  return { light: +(sum / n / 255).toFixed(3), warm: +(warm / n / 255).toFixed(3), vivid: +(vivid / n / 255).toFixed(3), flat: +(flat / n).toFixed(3), sharp: +(sharp / n).toFixed(4), straight: sharp ? +(straight / sharp).toFixed(3) : 0, specks: +(specks / n * 1000).toFixed(2), changes: frames.slice(1).map((f, i) => changed(frames[i], f)), colors: colors.map(c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')), blank: flat / n > .995 };
}

/** Puts the moments next to each other in one small picture for the agent. */
export async function sheet({ shots, width }) {
  const imgs = await Promise.all(shots.map(async b => createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b}`)).blob()))), gap = 6, high = i => Math.round(width * i.height / i.width), h = Math.max(...imgs.map(high)), c = new OffscreenCanvas(imgs.length * (width + gap) - gap, h), x = c.getContext('2d'); x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; imgs.forEach((i, k) => x.drawImage(i, k * (width + gap), 0, width, high(i)));
  const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: .74 })).arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s);
}
