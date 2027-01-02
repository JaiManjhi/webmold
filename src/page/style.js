// Reads how a page looks, as plain facts: every piece of text with the color it stands on, every box with its edges, every section with its room.
// Runs inside the page. The scan reads the reference with it, and the craft check reads both pages with it, so both are judged by the same eyes.
// It notes how long words are, never the words themselves.
export function style({ sections, sample }) {
  const W = window.__webmold, vw = innerWidth, vh = innerHeight, MOST = 9000;
  // ---------- colors ----------
  const color = W.rgba;
  const COLOR = /(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]*\)/g, over = (top, below) => [0, 1, 2].map(i => top[i] * top[3] + below[i] * (1 - top[3])).concat(1), light = c => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;
  const isMedia = e => /^(IMG|VIDEO|CANVAS|PICTURE|IFRAME)$/.test(e.tagName);
  const root = [document.body, document.documentElement].map(e => color(getComputedStyle(e).backgroundColor)).find(c => c[3] > .5) ?? (/dark/.test(getComputedStyle(document.documentElement).colorScheme) ? [18, 18, 18, 1] : [255, 255, 255, 1]);
  const grounds = new Map();
  /** An underline drawn as a thin gradient is a line, not a surface. */
  const line = s => /no-repeat/.test(s.backgroundRepeat) && s.backgroundSize.split(',').every(q => /(^| )[0-7](\.\d+)?px/.test(q.trim()));
  /** The solid color behind an element, with every see-through layer mixed in. `sure` is false where a picture or a strong gradient lies behind it. */
  const groundOf = el => {
    if (!el || el === document.documentElement) return { c: root, sure: true };
    if (grounds.has(el)) return grounds.get(el);
    const s = getComputedStyle(el), own = color(s.backgroundColor), image = line(s) ? 'none' : s.backgroundImage; let g;
    if (own[3] > .98 && image === 'none') g = { c: own.slice(), sure: true };
    else {
      const up = groundOf(el.parentElement ?? el.getRootNode().host); g = { c: own[3] > .01 ? over(own, up.c) : up.c, sure: up.sure };
      if (/url\(/.test(image) && !/noise|grain|texture/i.test(image)) g.sure = false;
      else if (/gradient/.test(image) && !/text/.test(s.webkitBackgroundClip || s.backgroundClip)) { const stops = (image.match(COLOR) ?? []).map(color).map(c => over(c, g.c)), l = stops.map(light); if (stops.length && Math.max(...l) - Math.min(...l) < .08) g.c = [0, 1, 2].map(i => stops.reduce((n, c) => n + c[i], 0) / stops.length).concat(1); else if (stops.length) g.sure = false; }
    }
    grounds.set(el, g); return g;
  };
  /** The same, asked of the browser: what is painted under this point of the screen, from the element `from` down. Many sites paint a section with a layer that is no parent of the text. */
  const under = (x, y, from = null) => {
    const list = document.elementsFromPoint(x, y), first = from ? list.findIndex(e => e === from || from.contains(e)) : 0; if (!list.length || first < 0) return null;
    let sure = first === 0 || !list.slice(0, first).some(e => isMedia(e) || color(getComputedStyle(e).backgroundColor)[3] > .5); const top = [];
    for (const e of list.slice(first)) {
      if (from && e !== from && from.contains(e)) continue;
      const s = getComputedStyle(e), c = color(s.backgroundColor), image = /text/.test(s.webkitBackgroundClip || s.backgroundClip) || line(s) ? 'none' : s.backgroundImage;
      if (isMedia(e) || (e instanceof SVGElement && e.getBoundingClientRect().width > 80)) { sure = false; if (isMedia(e)) break; continue; }
      if (/url\(/.test(image) && !/noise|grain|texture/i.test(image)) sure = false;
      else if (/gradient/.test(image)) { const stops = (image.match(COLOR) ?? []).map(color), l = stops.map(q => light(q[3] > .98 ? q : over(q, c[3] > .5 ? c : [128, 128, 128, 1]))); if (stops.length && stops.every(q => q[3] > .98) && Math.max(...l) - Math.min(...l) < .08) { top.push([0, 1, 2].map(i => stops.reduce((n, q) => n + q[i], 0) / stops.length).concat(1)); break; } if (stops.some(q => q[3] > .06)) sure = false; }
      if (c[3] > .01) top.push(c); if (c[3] > .98) break;
    }
    return { c: top.reduceRight((below, c) => over(c, below), root), sure };
  };
  // ---------- small helpers ----------
  const px = v => parseFloat(v) || 0, round = v => Math.round(v), all = [...document.body.querySelectorAll('*')].slice(0, MOST), nodes = sections.map(k => W.find(k));
  const rect = el => { const r = el.getBoundingClientRect(); return [round(r.left + scrollX), round(r.top + scrollY), round(r.width), round(r.height)]; };
  const sectionAt = (el, box) => { const inside = nodes.findIndex(n => n && n.contains(el)); if (inside >= 0) return inside; const mid = box[1] + box[3] / 2; return nodes.findIndex(n => { if (!n) return false; const r = rect(n); return mid >= r[1] && mid < r[1] + r[3]; }); };
  const shown = el => el.checkVisibility({ visibilityProperty: true }), stays = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return p; } return ''; };
  const layers = text => { const out = ['']; let deep = 0; for (const ch of text) { if (ch === '(') deep++; if (ch === ')') deep--; if (ch === ',' && !deep) out.push(''); else out[out.length - 1] += ch; } return out.map(q => q.trim()).filter(Boolean); };
  const shadowOf = text => text === 'none' ? [] : layers(text).map(l => { const c = color(l.match(COLOR)?.[0]), n = l.replace(COLOR, '').match(/-?[\d.]+px/g)?.map(px) ?? []; return { inset: /inset/.test(l), x: n[0] ?? 0, y: n[1] ?? 0, blur: n[2] ?? 0, spread: n[3] ?? 0, color: c }; }).filter(l => l.color[3] > .004 && (l.x || l.y || l.blur || l.spread));
  const isTop = el => { const nav = el.closest('nav,[role=navigation],[role=banner]'); if (nav) return !nav.closest('footer'); const head = el.closest('header'); if (!head) return false; const r = head.getBoundingClientRect(); return r.top + scrollY < 200 && r.height < 240; };
  const press = 'a[href],button,[role=button],[role=tab],summary,input[type=submit],input[type=button]', TEXTY = /^(H[1-6]|P|LI|A|BUTTON|LABEL|BLOCKQUOTE|FIGCAPTION|DT|DD|TD|TH|SUMMARY|PRE|CODE)$/;

  // ---------- text ----------
  const media = all.filter(e => isMedia(e) && shown(e)).map(e => ({ e, r: rect(e) })).filter(m => m.r[2] > 60 && m.r[3] > 40);
  const texts = [], taken = new Set();
  for (const el of all) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|OPTION)$/i.test(el.tagName) || el instanceof SVGElement || ![...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
    // Headlines are often cut into one element per word or letter. Take the block they belong to.
    let block = el; for (let n = el, i = 0; n && i < 5 && n !== document.body; n = n.parentElement, i++) { const q = getComputedStyle(n); if (TEXTY.test(n.tagName) && q.fontSize === getComputedStyle(el).fontSize) { block = n; if (/^H[1-6]$/.test(n.tagName)) break; } if (color(q.backgroundColor)[3] > .5) break; } // a surface of its own, such as a card in a list, ends the block
    if (taken.has(block) || !shown(block)) continue; taken.add(block);
    const box = rect(block), s = getComputedStyle(el), size = px(s.fontSize), words = block.innerText?.trim() ?? ''; if (box[2] < 3 || box[3] < 3 || !words || size < 5) continue;
    const range = document.createRange(); range.selectNodeContents(block); const rows = new Map(); let wide = 0;
    for (const r of [...range.getClientRects()].slice(0, 400)) if (r.width > .5) { const at = [...rows.keys()].find(y => Math.abs(y - r.top) < size * .6) ?? r.top, q = rows.get(at) ?? [r.left, r.right]; rows.set(at, [Math.min(q[0], r.left), Math.max(q[1], r.right)]); }
    for (const [a, b] of rows.values()) wide = Math.max(wide, b - a);
    const ink = color(s.webkitTextFillColor || s.color), clip = [el, el.parentElement, block].some(e => { const q = getComputedStyle(e); return /text/.test(q.webkitBackgroundClip || q.backgroundClip) && /gradient/.test(q.backgroundImage); }), ground = groundOf(block), op = +s.opacity, hit = block.closest(press), covered = media.some(({ e, r }) => !e.contains(block) && box[0] + box[2] / 2 > r[0] && box[0] + box[2] / 2 < r[0] + r[2] && box[1] + box[3] / 2 > r[1] && box[1] + box[3] / 2 < r[1] + r[3]);
    texts.push({
      key: W.key(block), el: block, tag: block.tagName.toLowerCase(), name: W.name(block), section: sectionAt(block, box), box, chars: words.length, lines: Math.max(1, rows.size), wide: round(wide), size, weight: +s.fontWeight, line: px(s.lineHeight) || size * 1.2, track: +((px(s.letterSpacing)) / size).toFixed(4), family: s.fontFamily, italic: s.fontStyle === 'italic',
      case: s.textTransform === 'none' ? (words.length > 2 && words === words.toUpperCase() && /[A-Z]{3}/.test(words) ? 'typed caps' : 'none') : s.textTransform, align: s.textAlign, ink: op > .2 && op < .98 ? [ink[0], ink[1], ink[2], ink[3] * op] : ink, on: ground.c, sure: ground.sure && !covered && !clip && ink[3] > .04, rainbow: clip,
      place: isTop(block) ? 'nav' : block.closest('footer') ? 'footer' : hit ? 'press' : '', stays: stays(block) !== '',
    });
    if (texts.length >= 700) break;
  }

  // One walk down the page. At every stop the browser says what lies behind each text in view, and which colors fill the screen.
  const free = document.createElement('style'), back = scrollY, view = new Map(), rowsOf = nodes.map(() => new Map()), order = texts.filter(t => !t.stays).sort((a, b) => a.box[1] - b.box[1]); free.textContent = '*{pointer-events:auto!important}'; document.head.append(free);
  const see = (map, c) => { const k = c.map(round).join(); const q = map.get(k) ?? { color: c, n: 0 }; q.n++; map.set(k, q); };
  for (let y = 0, i = 0, end = W.scrollEnd(), stop = 0; stop < 140; stop++, y += vh * .5) {
    W.jump(Math.min(y, end)); const at = scrollY;
    for (const [fx, fy] of [[.02, .2], [.27, .2], [.5, .2], [.73, .2], [.98, .2], [.02, .45], [.27, .45], [.5, .45], [.73, .45], [.98, .45]]) { const g = under(vw * fx, vh * fy); if (g) { see(view, g.c); if (fx < .05 || fx > .95) { const n = nodes.findIndex(q => { if (!q) return false; const r = q.getBoundingClientRect(); return vh * fy >= r.top && vh * fy < r.bottom; }); if (n >= 0) see(rowsOf[n], g.c); } } }
    for (; i < order.length && order[i].box[1] + order[i].box[3] / 2 < at + vh * (y >= end ? 1.01 : .75); i++) { const t = order[i], r = t.el.getBoundingClientRect(), g = under(Math.min(vw - 2, Math.max(1, r.left + Math.min(r.width / 2, t.wide / 2 + 1))), r.top + r.height / 2, t.el); if (g) { t.on = g.c; t.sure = g.sure && !t.rainbow && t.ink[3] > .04; } else t.sure = false; }
    if (y >= end) break;
  }
  W.jump(0); for (const t of texts.filter(q => q.stays)) { const r = t.el.getBoundingClientRect(), g = under(r.left + r.width / 2, r.top + r.height / 2, t.el); if (g) { t.on = g.c; t.sure = g.sure && !t.rainbow; } else t.sure = false; }
  W.jump(back); free.remove(); const seen = [...view.values()].sort((a, b) => b.n - a.n), total = seen.reduce((n, q) => n + q.n, 0);

  // ---------- boxes ----------
  const boxes = [], glows = [], textures = [], glass = [], lines = new Map(), note = (c, n) => { const k = c.map(v => +(+v).toFixed(3)).join(); const q = lines.get(k) ?? { color: c, n: 0, length: 0 }; q.n++; q.length += n; lines.set(k, q); };
  const readBox = (el, s, box, pseudo) => {
    const [, , w, h] = box, bg = color(s.backgroundColor), image = s.backgroundImage, shadow = shadowOf(s.boxShadow), sides = ['Top', 'Right', 'Bottom', 'Left'].map(q => s[`border${q}Style`] === 'none' ? 0 : px(s[`border${q}Width`])), edge = color(s.borderTopColor), backdrop = s.backdropFilter && s.backdropFilter !== 'none' ? s.backdropFilter : '', gradient = /gradient/.test(image) && !/text/.test(s.webkitBackgroundClip || s.backgroundClip) ? image : '';
    ['Top', 'Right', 'Bottom', 'Left'].forEach((q, i) => { const c = color(s[`border${q}Color`]); if (sides[i] > 0 && sides[i] <= 2 && c[3] > .01) note(c, i % 2 ? h : w); });
    for (const l of shadow) if (!l.x && !l.y && !l.blur && l.spread > 0 && l.spread <= 2) note(l.color, 2 * (w + h));
    if (h <= 2 && w > 60 && bg[3] > .01) note(bg, w); if (w <= 2 && h > 40 && bg[3] > .01) note(bg, h);
    const blur = /blur\(([\d.]+)px/.exec(s.filter)?.[1] ?? 0;
    if (/(noise|grain|texture)[^"')]*["')]|feTurbulence/i.test(image)) textures.push({ box, how: 'background', opacity: +s.opacity, blend: s.mixBlendMode, size: s.backgroundSize });
    if (w * h > 9000 && (blur >= 24 || /radial-gradient|conic-gradient/.test(gradient))) glows.push({ box, blur: +blur, image: gradient ? tidy(gradient) : '', color: gradient ? strongest(gradient) : bg, opacity: +s.opacity, blend: s.mixBlendMode, section: sectionAt(el, box), key: W.key(el) });
    if (backdrop) glass.push({ box, fill: bg, blur: +(/blur\(([\d.]+)px/.exec(backdrop)?.[1] ?? 0), saturate: +(/saturate\(([\d.]+)/.exec(backdrop)?.[1] ?? 1), stays: stays(el) !== '' });
    return { bg, gradient, photo: /url\(/.test(image), shadow, edge: Math.max(...sides) ? { width: Math.max(...sides), color: edge, sides: sides.filter(Boolean).length } : null, backdrop, blur: +blur };
  };
  const tidy = image => image.replace(COLOR, c => { const q = color(c); return `rgba(${q.slice(0, 3).map(round).join(', ')}, ${+(+q[3]).toFixed(3)})`; }).slice(0, 600), strongest = image => (image.match(COLOR) ?? []).map(color).filter(c => c[3] > .02).sort((a, b) => (Math.max(...b.slice(0, 3)) - Math.min(...b.slice(0, 3))) * b[3] - (Math.max(...a.slice(0, 3)) - Math.min(...a.slice(0, 3))) * a[3])[0] ?? [0, 0, 0, 0];
  for (const el of all) {
    if (el instanceof SVGElement || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|IMG|VIDEO|CANVAS|IFRAME)$/.test(el.tagName) || !shown(el)) continue;
    const box = rect(el), [, , w, h] = box; if (w < 2 && h < 2) continue;
    const s = getComputedStyle(el), look = readBox(el, s, box);
    if (w * h > 8000 && boxes.length < 2500) for (const p of ['::before', '::after']) { const q = getComputedStyle(el, p); if (q.content !== 'none' && q.content !== 'normal' && q.display !== 'none') readBox(el, q, [box[0], box[1], Math.min(w, px(q.width) || w), Math.min(h, px(q.height) || h)], p); }
    const pressed = el.matches(press), field = el.matches('input:not([type=submit]):not([type=button]):not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select'), painted = look.bg[3] > .02 || look.gradient || look.shadow.length || look.edge || look.backdrop || look.photo;
    if (!painted && !pressed && !field) continue;
    const text = el.innerText?.trim() ?? '', radius = Math.max(px(s.borderTopLeftRadius), px(s.borderBottomRightRadius)), like = el.parentElement ? [...el.parentElement.children].filter(c => c !== el && c.tagName === el.tagName && Math.abs(c.offsetWidth - w) <= 4).length + 1 : 1;
    const kind = field ? 'input' : pressed && painted && h >= 22 && h <= 96 && w <= 520 && text.length <= 48 ? (text.length > 1 || w > h * 1.6 ? 'button' : 'icon button') : pressed && h <= 60 ? 'link' : w >= vw * .98 ? 'band' : stays(el) === 'fixed' && painted ? 'floating' : h <= 40 && w <= 260 && text && text.length <= 32 && (radius || look.edge) ? 'badge' : w >= 130 && h >= 80 && w < vw * .97 ? 'card' : 'part';
    if (kind === 'link' && !painted) { if (boxes.filter(b => b.kind === 'link').length < 160) boxes.push({ kind, key: W.key(el), box, section: sectionAt(el, box), name: W.name(el), text: text.length }); continue; }
    if (boxes.length < 2500) boxes.push({ kind, key: W.key(el), name: W.name(el), box, section: sectionAt(el, box), bg: look.bg, gradient: look.gradient ? tidy(look.gradient) : '', photo: look.photo, shadow: look.shadow, edge: look.edge, backdrop: look.backdrop, radius: Math.min(radius, 9999), full: radius >= Math.min(w, h) / 2 - 1 && radius > 0, pad: [px(s.paddingTop), px(s.paddingRight), px(s.paddingBottom), px(s.paddingLeft)].map(round), on: groundOf(el.parentElement).c, ink: color(s.color), like, stays: stays(el), text: text.length, z: +s.zIndex || 0, position: s.position });
  }
  for (const f of document.querySelectorAll('feTurbulence')) textures.push({ box: null, how: 'svg filter', frequency: f.getAttribute('baseFrequency'), octaves: f.getAttribute('numOctaves') });

  // ---------- the room around things ----------
  // A section whose content is all fixed has no height of its own. It is as large as what it holds, and the body is then as large as the page. See sections() in passes.js.
  const sizeOf = n => {
    const own = W.unstuck(() => rect(n)); if (own[3] >= 60) return own; if (n === document.body) return [0, 0, vw, document.documentElement.scrollHeight];
    const held = all.filter(e => n.contains(e) && getComputedStyle(e).position === 'fixed').map(rect).filter(r => r[2] && r[3]); if (!held.length) return own;
    const top = Math.min(...held.map(r => r[1])); return [own[0], top, own[2] || vw, Math.max(...held.map(r => r[1] + r[3])) - top];
  };
  const room = nodes.map((n, i) => {
    if (!n) return null; const box = sizeOf(n), mine = texts.filter(t => t.section === i && !t.stays), solid = boxes.filter(b => b.section === i && b.box[2] < vw * .97 && b.box[2] > 40 && /card|button|input|badge/.test(b.kind)), pics = media.filter(m => n.contains(m.e) && m.r[2] < vw * .97).map(m => m.r), inner = [...mine.map(t => t.box[2] >= vw * .97 ? [Math.max(0, t.box[0] + (t.box[2] - t.wide) / 2), t.box[1], t.wide, t.box[3]] : t.box), ...solid.map(b => b.box), ...pics].filter(b => b[0] >= 0 && b[0] + b[2] <= vw + 1);
    const s = getComputedStyle(n), left = inner.length ? Math.min(...inner.map(b => b[0])) : 0, right = inner.length ? Math.max(...inner.map(b => b[0] + b[2])) : vw, top = inner.length ? Math.min(...inner.map(b => b[1])) - box[1] : 0, bottom = inner.length ? box[1] + box[3] - Math.max(...inner.map(b => b[1] + b[3])) : 0;
    // Columns: the largest group of neighbours of about the same width that stand side by side.
    let grid = null; for (const p of [n, ...n.querySelectorAll('*')].slice(0, 700)) { const kids = [...p.children].filter(c => c.offsetWidth >= Math.min(110, vw * .28) && c.offsetHeight >= 40 && getComputedStyle(c).position !== 'absolute'); if (kids.length < 2) continue; const r = kids.map(rect), row = r.filter(q => Math.abs(q[1] - r[0][1]) <= 6), wide = r[0][2]; if (row.length < 2 || row.at(-1)[0] + row.at(-1)[2] > vw * 1.05 && row.length > 8) continue; const area = row.reduce((q, b) => q + b[2] * b[3], 0); if (!grid || area > grid.area * 1.05) grid = { area, columns: row.filter(q => q[0] < vw).length, gap: Math.max(0, round(row[1][0] - row[0][0] - row[0][2])), even: row.every(q => Math.abs(q[2] - wide) <= 6), rows: round(r.length / row.length) }; }
    // How much of the height is text: the part of a section that changes with the words in it.
    const bands = mine.map(t => [t.box[1], t.box[1] + t.box[3]]).sort((a, b) => a[0] - b[0]); let tall = 0, end = -Infinity; for (const [a, b] of bands) { tall += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); }
    return { box, left: round(left), right: round(vw - right), top: round(top), bottom: round(bottom), pad: [px(s.paddingTop), px(s.paddingBottom)].map(round), columns: grid?.columns ?? 1, gap: grid?.gap ?? 0, even: grid?.even ?? true, text: round(tall), ground: [...rowsOf[i].values()].sort((a, b) => b.n - a.n)[0]?.color ?? groundOf(n).c };
  });
  const widths = new Map(); for (const el of all.slice(0, 4000)) { const m = getComputedStyle(el).maxWidth; if (m.endsWith('px') && px(m) >= 600 && px(m) <= 2000 && el.offsetWidth >= Math.min(px(m), vw) * .8) widths.set(round(px(m)), (widths.get(round(px(m))) ?? 0) + el.offsetHeight); }

  // ---------- fonts ----------
  const pen = new OffscreenCanvas(8, 8).getContext('2d'), widthOf = (family, weight, text = sample) => { pen.font = `${weight} 100px ${family}`; return pen.measureText(text).width; };
  /** The first font of a list that this browser really draws. A font that is missing measures the same as what comes after it. */
  const drawn = (list, weight) => { for (const f of layers(list)) { if (/^(sans-serif|serif|monospace|system-ui|ui-|-apple-system|BlinkMac)/i.test(f)) return { name: f, generic: true }; if (['monospace', 'serif'].some(g => Math.abs(widthOf(`${f}, ${g}`, weight) - widthOf(g, weight)) > .05)) return { name: f.replace(/["']/g, ''), generic: false }; } return { name: layers(list).at(-1) ?? '', generic: true }; };
  const fonts = [...new Set(texts.map(t => t.family))].slice(0, 24).map(family => {
    const first = layers(family)[0].replace(/["']/g, ''), use = texts.filter(t => t.family === family), main = [...use].sort((a, b) => b.chars - a.chars)[0].weight, real = drawn(family, main), face = real.generic ? real.name : `"${real.name}"`, weights = {};
    for (const w of new Set(use.map(t => t.weight))) weights[w] = +(widthOf(face, w) / sample.length / 100).toFixed(4);
    pen.font = `${main} 200px ${face}`; const x = pen.measureText('x').actualBoundingBoxAscent / 200, cap = pen.measureText('H').actualBoundingBoxAscent / 200, thin = pen.measureText('iiii').width, thick = pen.measureText('MMMM').width;
    return { family, first, real: real.name, missing: !real.generic ? real.name !== first : !/^(sans-serif|serif|monospace|system-ui|ui-|-apple-system|BlinkMac)/i.test(first), chars: use.reduce((n, t) => n + t.chars, 0), x: +x.toFixed(3), cap: +cap.toFixed(3), weights, mono: Math.abs(thin - thick) < 1, serif: /(^|, ?)serif$/.test(family) };
  });
  const faces = [...document.fonts].map(f => ({ family: f.family.replace(/["']/g, ''), weight: f.weight, status: f.status }));

  // Elements themselves cannot leave the page.
  const palette = new Map(); for (const b of boxes) if (b.bg?.[3] > .02) { const k = b.bg.map(v => +(+v).toFixed(3)).join(), q = palette.get(k) ?? { color: b.bg, area: 0, n: 0 }; q.area += Math.min(b.box[2], vw) * b.box[3]; q.n++; palette.set(k, q); }
  return { vw, vh, height: document.documentElement.scrollHeight, root, texts: texts.map(({ el, ...t }) => t), boxes, lines: [...lines.values()].sort((a, b) => b.length - a.length).slice(0, 24), palette: [...palette.values()].sort((a, b) => b.area - a.area).slice(0, 40), view: seen.slice(0, 16).map(q => ({ color: q.color, share: +(q.n / total).toFixed(3) })), glows: glows.slice(0, 24), textures: textures.slice(0, 6), glass: glass.slice(0, 12), room, widths: [...widths].sort((a, b) => b[1] - a[1]).slice(0, 4).map(q => q[0]), fonts, faces };
}
