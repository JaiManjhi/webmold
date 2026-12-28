// Reads the static craft of a page: type, color, spacing, corners, shadows, and an outline of each section.
// It notes the role and length of words, never the words themselves.
export function craft({ keys }) {
  const W = window.__webmold, px = n => Math.round(parseFloat(n) || 0);
  const tally = () => { const m = new Map(); return { add: (k, n = 1) => k && m.set(k, (m.get(k) || 0) + n), top: n => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(q => q[0]) }; };
  const hex = c => { const n = W.rgba(c); if (n.length < 3 || (n[3] ?? 1) < .03) return null; const h = '#' + n.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); return (n[3] ?? 1) < .98 ? `${h} at ${Math.round(n[3] * 100)}%` : h; };
  const tint = v => v.replace(/(rgba?|oklch|oklab|lab|lch|color)\([^()]*\)/g, c => hex(c) || 'transparent');
  const font = s => s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
  const fonts = tally(), ink = tally(), paint = tally(), sizes = tally(), corners = tally(), shadows = tally(), gradients = tally(), glass = tally(), gaps = tally(), pads = tally(), widths = tally();
  const seen = el => { const r = [el.offsetWidth || 0, el.offsetHeight || 0]; return el.checkVisibility({ visibilityProperty: true }) && (r[0] > 2 || el instanceof SVGElement); };

  const outline = keys.map(k => {
    const root = W.find(k); if (!root) return null;
    const items = [], s0 = getComputedStyle(root), done = new Set();
    let ground = null; for (let n = root; n && !ground; n = n.parentElement) { const s = getComputedStyle(n); ground = s.backgroundImage.includes('gradient') ? tint(s.backgroundImage) : hex(s.backgroundColor); }
    const visit = el => {
      if (items.length > 220 || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName.toUpperCase()) || !seen(el)) return;
      const s = getComputedStyle(el), tag = el.tagName.toLowerCase(), box = W.box(el), [, , w, h] = box;
      const words = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join('');
      if (['img', 'video', 'canvas', 'iframe', 'picture'].includes(tag) || (tag === 'svg' && w * h !== 0) || (tag === 'svg' && el.getBoundingClientRect().width > 0)) {
        const r = el.getBoundingClientRect(), b = tag === 'svg' ? [box[0], box[1], Math.round(r.width), Math.round(r.height)] : box;
        items.push({ kind: tag === 'img' || tag === 'picture' ? 'image' : tag === 'svg' ? (b[2] <= 48 ? 'icon' : 'drawing') : tag, box: b, radius: px(s.borderRadius) }); return;
      }
      const bg = hex(s.backgroundColor), grad = s.backgroundImage.includes('gradient') ? tint(s.backgroundImage) : null, photo = /url\(/.test(s.backgroundImage), shadow = s.boxShadow !== 'none' ? tint(s.boxShadow) : null, border = px(s.borderTopWidth) && s.borderTopStyle !== 'none' ? `${px(s.borderTopWidth)}px ${hex(s.borderTopColor) || ''}`.trim() : null, blur = s.backdropFilter && s.backdropFilter !== 'none' ? s.backdropFilter : null;
      if (bg) paint.add(bg, w * h); if (grad) gradients.add(grad); if (shadow) shadows.add(shadow); if (blur) glass.add(blur);
      if (px(s.borderTopLeftRadius) && w > 20) corners.add(px(s.borderTopLeftRadius) > 500 ? 'full' : px(s.borderTopLeftRadius) + 'px');
      if (/flex|grid/.test(s.display)) { if (px(s.columnGap)) gaps.add(px(s.columnGap)); if (px(s.rowGap)) gaps.add(px(s.rowGap)); }
      for (const p of [s.paddingTop, s.paddingLeft]) if (px(p) > 3) pads.add(px(p));
      if (s.maxWidth.endsWith('px') && px(s.maxWidth) > 600) widths.add(px(s.maxWidth), w);
      const press = tag === 'button' || (tag === 'a' && (bg || border || grad));
      if (el !== root && w >= 24 && h >= 20 && (press || bg || grad || photo || shadow || border)) items.push({ kind: press ? 'button' : photo ? 'image' : 'panel', box, bg: grad || bg, border, shadow, blur, radius: px(s.borderTopLeftRadius) });
      if (words && !done.has(el.parentElement)) {
        const all = el.innerText?.trim() ?? words, size = parseFloat(s.fontSize), line = parseFloat(s.lineHeight) || size * 1.2, inner = Math.max(line, h - px(s.paddingTop) - px(s.paddingBottom)); done.add(el);
        const type = `${+size.toFixed(1)}/${+line.toFixed(1)}`, track = parseFloat(s.letterSpacing) || 0;
        fonts.add(font(s), all.length); ink.add(hex(s.color), all.length); sizes.add([type, s.fontWeight, track ? `${+(track / size).toFixed(3)}em` : 0, font(s)].join('|'), all.length);
        items.push({ kind: /^h[1-6]$/.test(tag) ? tag : size >= 28 ? 'headline' : 'text', box, type, weight: +s.fontWeight, track: track ? +(track / size).toFixed(3) : 0, font: font(s), color: hex(s.color), align: ['center', 'right', 'end'].includes(s.textAlign) ? s.textAlign : '', upper: s.textTransform === 'uppercase', chars: all.length, lines: Math.max(1, Math.round(inner / line)) });
        if (![...el.children].some(c => ['block', 'flex', 'grid'].includes(getComputedStyle(c).display))) return;
      }
      for (const c of el.children) visit(c);
    };
    visit(root);
    const inner = [...root.querySelectorAll('*')].slice(0, 60).map(el => ({ el, s: getComputedStyle(el) })).find(q => /flex|grid/.test(q.s.display) && q.el.children.length > 1 && q.el.offsetHeight > root.offsetHeight * .4);
    const layout = inner && (inner.s.display.includes('grid') ? `grid of ${inner.s.gridTemplateColumns.split(' ').length} columns` : inner.s.flexDirection.startsWith('row') ? `${inner.el.children.length} side by side` : 'one column') + (px(inner.s.columnGap) || px(inner.s.rowGap) ? `, gap ${px(inner.s.rowGap)}/${px(inner.s.columnGap)}` : '');
    return { box: W.unstuck(() => W.box(root)), tag: root.tagName.toLowerCase(), ground, pad: [px(s0.paddingTop), px(s0.paddingBottom), px(s0.paddingLeft)], layout, items };
  });
  return {
    outline, title: document.title.length,
    system: { fonts: fonts.top(4), text: ink.top(6), surfaces: paint.top(8), gradients: gradients.top(4), type: sizes.top(12).map(t => { const [size, weight, track, family] = t.split('|'); return { size, weight: +weight, letterSpacing: track === '0' ? 0 : track, family }; }), corners: corners.top(6), shadows: shadows.top(4), glass: glass.top(2), gaps: gaps.top(6), padding: pads.top(8), container: widths.top(2) },
  };
}
