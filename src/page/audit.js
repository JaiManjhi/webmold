// Looks at a page like a strict art director: what sticks out, what is cut off, what lies on top of each other, what is too small to tap,
// which pictures are missing, which links go nowhere. Runs inside the page, on the reference and on yours, so a habit of the reference is not held against you.
// `sections` are the section elements' names for W.find. `texts` are the keys page/style.js gave its texts.
export async function audit({ sections, texts, phone }) {
  const W = window.__webmold, vw = document.documentElement.clientWidth, /* a phone's window grows with a page that is too wide, this does not */ vh = innerHeight, round = Math.round, nodes = sections.map(k => W.find(k)), out = { over: 0, causes: [], cut: [], clash: [], taps: [], broken: [], blurry: [], stock: [], blank: [], dead: [], inks: {}, hidden: 0 };
  const css = e => getComputedStyle(e), rect = e => e.getBoundingClientRect(), text = e => (e.innerText ?? '').trim(), shown = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const sectionOf = e => { const i = nodes.findIndex(n => n?.contains(e)); if (i >= 0) return i; const r = rect(e), y = r.top + r.height / 2; return nodes.findIndex(n => { if (!n) return false; const b = rect(n); return y >= b.top && y < b.bottom; }); };
  const solid = e => { let o = 1; for (let n = e; n && n !== document.body; n = n.parentElement) o *= +css(n).opacity; return o; }, stays = e => { for (let n = e; n && n !== document.body; n = n.parentElement) if (/fixed|sticky/.test(css(n).position)) return true; return false; };
  const moves = new WeakSet(); for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations === Infinity && a.effect.target) moves.add(a.effect.target);
  const drifting = e => { for (let n = e; n && n !== document.body; n = n.parentElement) if (moves.has(n)) return true; return false; };
  const note = (list, e, more = {}) => { if (list.length < 40) list.push({ name: W.name(e), section: sectionOf(e), ...more }); };

  // ---------- one slow walk down, so that late pictures are in and everything has been revealed ----------
  const words = texts.map(k => [k, W.find(k)]).filter(q => q[1]), TARGET = 'a[href],button,[role=button],[role=tab],summary,select,textarea,input:not([type=hidden]):not([type=checkbox]):not([type=radio])', tried = new Set(), pairs = new Map(), end = W.scrollEnd();
  for (let y = 0, stop = 0; stop < 170; stop++, y += vh * .3) {
    W.jump(Math.min(y, end)); await W.wait(330, 33); const edge = y === 0 || y >= end; // what stands at the very top or bottom never gets to the middle
    // The color a reader sees: read when the text is in the middle of the screen. Some lines only light up there.
    const near = words.filter(([, e]) => { const r = rect(e), c = r.top + r.height / 2; return r.width > 2 && c > 0 && c < vh; }), at = near.filter(([, e]) => { const r = rect(e), c = r.top + r.height / 2; return edge || (c > vh * .22 && c < vh * .78); });
    for (const [k, e] of at) { const leaf = [e, ...e.querySelectorAll('*')].find(n => [...n.childNodes].some(q => q.nodeType === 3 && q.data.trim())) ?? e, s = css(leaf), ink = [...W.rgba(s.webkitTextFillColor || s.color)]; ink[3] *= solid(leaf); if (!out.inks[k] || out.inks[k][3] < ink[3]) out.inks[k] = ink; }
    const lit = near.filter(([, e]) => shown(e) && solid(e) > .6 && !drifting(e)).map(([k, e]) => { const range = document.createRange(); range.selectNodeContents(e); return { k, e, r: range.getBoundingClientRect() }; }).filter(q => q.r.width > 6 && q.r.height > 6).slice(0, 160);
    for (let i = 0; i < lit.length; i++) for (let j = i + 1; j < lit.length; j++) {
      const a = lit[i], b = lit[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue; const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (w < 6 || h < 6 || w * h < .3 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) continue;
      if (stays(a.e) !== stays(b.e)) continue; const x = Math.max(a.r.left, b.r.left) + w / 2, z = Math.max(a.r.top, b.r.top) + h / 2, pile = document.elementsFromPoint(x, z), p = pile.findIndex(n => a.e.contains(n) || n === a.e), q = pile.findIndex(n => b.e.contains(n) || n === b.e); if (p < 0 || q < 0) continue; if (pile.slice(Math.min(p, q), Math.max(p, q)).some(n => W.rgba(css(n).backgroundColor)[3] > .5)) continue; // one lies on a solid card above the other
      const id = `${a.k}|${b.k}`, seen = pairs.get(id) ?? { n: 0, a: a.e, b: b.e }; seen.n++; pairs.set(id, seen);
    }
    if (phone) for (const e of document.querySelectorAll(TARGET)) {
      if (tried.has(e)) continue; const r = rect(e), cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (r.width < 2 || cy < 24 || cy > vh - 24 || cx < 1 || cx > vw - 1 || !shown(e) || solid(e) < .5) continue; const mine = n => n && (e === n || e.contains(n) || n.closest?.('label')?.contains(e)); if (!mine(document.elementFromPoint(cx, cy))) continue; tried.add(e);
      const s = css(e), own = text(e), around = text(e.parentElement ?? e); if (s.display.startsWith('inline') && !/flex|block|grid/.test(s.display) && around.length > own.length + 12) continue; // a link inside a sentence is as tall as its line
      const reach = (dx, dy) => { let n = 0; while (n < 22 && mine(document.elementFromPoint(cx + dx * (n + 2), cy + dy * (n + 2)))) n += 2; return n; }, high = Math.max(r.height, reach(0, -1) + reach(0, 1)), wide = Math.max(r.width, reach(-1, 0) + reach(1, 0)); if (high >= 39 && wide >= 39) continue;
      // A plain line in a list is fine when no neighbour is closer than a finger is wide.
      const plain = own.length > 1 && W.rgba(s.backgroundColor)[3] < .05 && !(parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none'); if (plain && wide >= 24 && ![...document.querySelectorAll(TARGET)].some(o => { if (o === e || e.contains(o) || o.contains(e)) return false; const q = rect(o); return q.width > 2 && shown(o) && Math.abs(q.top + q.height / 2 - cy) < 39 && q.left < r.right + 4 && q.right > r.left - 4 && Math.abs(q.top + q.height / 2 - cy) > 1; })) continue;
      note(out.taps, e, { size: [round(wide), round(high)] });
    }
    if (y >= end) break;
  }
  for (const { n, a, b } of pairs.values()) if (n > 2 || end < vh) note(out.clash, a, { with: W.name(b) });

  // ---------- too wide, cut off ----------
  out.over = Math.max(0, document.documentElement.scrollWidth - vw);
  if (out.over > 1) { const held = e => { for (let n = e.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) if (css(n).overflowX !== 'visible') return true; return css(e).position === 'fixed'; }; for (const e of document.body.querySelectorAll('*')) { const r = rect(e); if (r.width < 1 || r.right + scrollX <= vw + 1 || held(e) || (e.parentElement !== document.body && rect(e.parentElement).right + scrollX > vw + 1)) continue; note(out.causes, e, { by: round(r.right + scrollX - vw) }); } out.causes.sort((a, b) => b.by - a.by); }
  for (const [, e] of words) {
    if (!shown(e) || drifting(e)) continue; const s = css(e), r = rect(e); if (r.width < 4) continue;
    if (/hidden|clip/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 3 && s.textOverflow !== 'ellipsis' && s.webkitLineClamp === 'none') { note(out.cut, e, { by: e.scrollWidth - e.clientWidth }); continue; }
    if (!/^(H[1-6]|P|A|BUTTON|LI|SPAN|DIV|LABEL)$/.test(e.tagName) || r.left < -2 || r.left > vw * .9) continue; const range = document.createRange(); range.selectNodeContents(e); const past = range.getBoundingClientRect().right - vw; if (past < 3) continue;
    let slides = false; for (let n = e; n && n !== document.body; n = n.parentElement) { const q = css(n); if (/auto|scroll/.test(q.overflowX) || q.transform !== 'none' || q.translate !== 'none' || (n.scrollWidth > vw * 1.3 && n !== e)) { slides = true; break; } } if (!slides) note(out.cut, e, { by: round(past) });
  }

  // ---------- pictures ----------
  for (const i of document.images) {
    const r = rect(i), src = i.currentSrc || i.src; if (r.width < 24 || r.height < 24 || !i.checkVisibility()) continue; const file = src.startsWith('data:') ? 'an inline picture' : src.split(/[?#]/)[0].split('/').pop();
    if (i.complete && !i.naturalWidth) note(out.broken, i, { file: file || 'no address' }); else if (/placehold|placekitten|dummyimage|picsum\.photos|placeholder/i.test(src)) note(out.stock, i, { file }); else if (i.naturalWidth && !/svg/.test(src) && i.naturalWidth < r.width * .87 && css(i).objectFit !== 'contain') note(out.blurry, i, { file, has: i.naturalWidth, needs: round(r.width * Math.min(2, devicePixelRatio || 1)) });
  }
  const chroma = c => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]), under = e => { for (let n = e.parentElement; n; n = n.parentElement) { const c = W.rgba(css(n).backgroundColor); if (c[3] > .5) return c; } return [255, 255, 255, 1]; };
  for (const e of [...document.body.querySelectorAll('div,figure,section,article,span')].slice(0, 6000)) {
    const r = rect(e); if (r.width < 120 || r.height < 80 || r.width * r.height < 24000 || r.width > vw * .98 && r.height > vh * .9 || e.children.length > 3) continue; const s = css(e), c = W.rgba(s.backgroundColor); if (c[3] < .4 || chroma(c) > 26 || s.backgroundImage !== 'none' || !shown(e) || text(e)) continue; const g = under(e); if (Math.abs(c[0] - g[0]) + Math.abs(c[1] - g[1]) + Math.abs(c[2] - g[2]) < 12) continue;
    if ([e, ...e.querySelectorAll('*')].some(n => /^(img|video|canvas|svg|iframe|picture|input)$/i.test(n.tagName) || n !== e && (css(n).backgroundImage !== 'none' || W.rgba(css(n).backgroundColor)[3] > .1) || ['::before', '::after'].some(p => { const q = css2(n, p); return q.content !== 'none' && q.content !== 'normal' && (q.backgroundImage !== 'none' || W.rgba(q.backgroundColor)[3] > .05); }))) continue;
    // Something may be laid over it without being inside it.
    const y = r.top + scrollY; W.jump(Math.max(0, y - vh * .3)); const q = rect(e); if ([[.5, .5], [.25, .3], [.75, .7]].some(([fx, fy]) => { const hit = document.elementFromPoint(q.left + q.width * fx, q.top + q.height * fy); return hit && hit !== e && !hit.contains(e); })) continue; note(out.blank, e, { size: [round(r.width), round(r.height)] });
  }
  function css2(e, p) { return getComputedStyle(e, p); }

  // ---------- links that go nowhere ----------
  for (const a of document.querySelectorAll('a')) { if (!a.checkVisibility() || rect(a).width < 2) continue; const h = a.getAttribute('href'), why = h === null ? 'has no address' : /^(#|)$/.test(h.trim()) ? `goes to "${h.trim()}"` : /^javascript:/i.test(h) ? 'goes to a script' : /^#./.test(h) && h !== '#top' && !document.getElementById(decodeURIComponent(h.slice(1))) ? `goes to ${h}, which is not on the page` : null; if (why && !(h === null && css(a).cursor !== 'pointer')) note(out.dead, a, { why, says: text(a).slice(0, 30) || a.getAttribute('aria-label')?.slice(0, 30) || 'no words' }); }
  W.jump(0); await W.wait(120, 33); return out;
}
/** Buttons without anything that listens. Only fair when nobody higher up listens for them, which the caller finds out. */
export const plainButtons = () => [...document.querySelectorAll('button,[role=button]')].filter(b => b.checkVisibility() && !b.disabled && !b.closest('form,label,summary') && !b.matches('[popovertarget],[commandfor],[onclick]') && !b.querySelector('a')).slice(0, 60);
