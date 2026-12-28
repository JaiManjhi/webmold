// Turns the raw facts of page/style.js into a design system: every color, type size, corner and shadow is named by the job it does.
// Where a page gives no evidence for a job, the job is left out. Nothing here is filled in to look complete.
import { apart, css, hueGap, hueName, lch, luminance, over, ratio } from './color.js';
import { licence, plainName, standIns, widthAt } from './fonts.js';

const sum = (list, of) => list.reduce((n, q) => n + of(q), 0), by = of => (a, b) => of(b) - of(a), r2 = (n, d = 2) => +(+n).toFixed(d);
/** The value most of a list agrees on. */
const mode = (list, weight = () => 1) => { const m = new Map(); for (const [i, v] of list.entries()) m.set(v, (m.get(v) ?? 0) + weight(i)); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; };
const middle = list => { const s = list.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
/** Puts look-alike colors together. Each item has a `color` and a `weight`. */
function families(items, near = .02) { const out = []; for (const i of [...items].sort(by(q => q.weight))) { const same = out.find(o => apart(o.color, i.color) < near); if (same) { same.weight += i.weight; same.n++; } else out.push({ ...i, n: 1 }); } return out.sort(by(q => q.weight)); }

// ---------- colors ----------
function colors(page) {
  const out = {}, put = (name, color, why, more = {}) => { if (color) out[name] = { value: css(color), rgba: color.map(v => r2(v, 3)), hue: hueName(color), why, ...more }; };
  const canvas = page.view[0]?.color ?? page.root, dark = lch(canvas).l < .55, sameSide = c => (lch(c).l < .55) === dark, colorful = c => lch(c).c > .06, solid = b => over(b.bg, b.on);
  put('bg.canvas', canvas, `covers ${Math.round((page.view[0]?.share ?? 1) * 100)}% of what a visitor sees`);

  const inky = c => { const q = lch(c); return q.c < .07 || q.l < .42 || q.l > .94; };
  const painted = page.boxes.filter(b => b.bg?.[3] > .02 && !b.photo), cards = painted.filter(b => b.kind === 'card' || (b.kind === 'part' && b.box[2] * b.box[3] > 24000)), weigh = b => Math.sqrt(b.box[2] * b.box[3]) * Math.min(3, b.like);
  const surfaces = families([...cards.map(b => ({ color: solid(b), given: b.bg, weight: weigh(b) })), ...page.view.slice(1).filter(v => v.share > .03).map(v => ({ color: v.color, given: v.color, weight: v.share * 6000 }))].filter(q => sameSide(q.color) && !colorful(q.color) && apart(q.color, canvas) > .007));
  put('bg.surface', surfaces[0]?.given, surfaces[0] && `cards and panels, ${surfaces[0].n} places`);
  const above = families(painted.filter(b => (b.kind === 'floating' || (/absolute|fixed/.test(b.position) && b.shadow.some(s => !s.inset && s.blur >= 12))) && b.box[2] > 90 && b.bg[3] > .6 && b.box[2] < page.vw).map(b => ({ color: solid(b), given: b.bg, weight: weigh(b) })).concat(cards.filter(b => surfaces[0] && apart(b.on, surfaces[0].color) < .01 && apart(solid(b), b.on) > .007).map(b => ({ color: solid(b), given: b.bg, weight: weigh(b) * .7 }))).filter(q => sameSide(q.color) && !colorful(q.color)));
  const high = above.filter(q => apart(q.color, canvas) > .004); put('bg.elevated', high.find(q => !surfaces[0] || apart(q.color, surfaces[0].color) > .004)?.given ?? high[0]?.given, 'floats over the page, or sits on a surface');
  const glass = [...page.glass].sort(by(g => g.blur * (g.stays ? 2 : 1)))[0]; if (glass && glass.fill[3] > .02) put('bg.glass', glass.fill, 'see-through, blurs what is behind it', { /* without a fill it is no color, and depth has it */ css: `background: ${css(glass.fill)}; backdrop-filter: blur(${glass.blur}px)${glass.saturate !== 1 ? ` saturate(${glass.saturate})` : ''};`, blur: glass.blur, saturate: glass.saturate });
  const flip = page.view.find(v => v.share > .008 && !sameSide(v.color) && !colorful(v.color)) ?? families(painted.filter(b => b.box[2] * b.box[3] > 60000 && !sameSide(solid(b)) && lch(solid(b)).c < .1).map(b => ({ color: solid(b), weight: weigh(b) })))[0]; put('bg.inverse', flip?.color, `the ${dark ? 'light' : 'dark'} side of the page`);

  const edges = families(page.lines.map(l => ({ color: l.color, weight: l.length })), .012).filter(l => apart(over(l.color, canvas), canvas) > .006), force = l => ratio(over(l.color, canvas), canvas);
  const hair = edges.filter(l => force(l) < 2.2)[0] ?? edges[0]; put('border.hairline', hair?.color, hair && `1px lines, ${Math.round(hair.weight).toLocaleString('en-US')}px of them`);
  if (hair) put('border.strong', edges.filter(l => l !== hair && force(l) > force(hair) * 1.12)[0]?.color, 'a firmer edge than the hairline');

  // Text is ranked by how strongly it stands out from what is behind it.
  const said = page.texts.filter(t => t.sure && t.ink[3] > .1), weight = t => Math.sqrt(t.chars) * t.size, usual = t => (luminance(over(t.ink, t.on)) > luminance(t.on)) === dark;
  const own = families(said.filter(t => usual(t) && inky(t.ink)).map(t => ({ color: t.ink, weight: weight(t), force: ratio(over(t.ink, t.on), t.on) })), .025), all = sum(own, q => q.weight) || 1, strong = [...own].filter(q => q.weight / all > .12).sort(by(q => q.force)), first = strong[0] ?? own[0];
  put('text.primary', first?.color, 'headlines and what must be read'); const rest = own.filter(q => q !== first && q.force < (first?.force ?? 0) * .93 && q.weight / all > .012), low = [...rest].sort((a, b) => a.force - b.force)[0], second = rest.filter(q => q !== low)[0] ?? low;
  put('text.secondary', second?.color, 'running text'); if (low && low !== second) put('text.muted', low.color, 'the quietest text on the page');
  put('text.inverse', families(said.filter(t => !usual(t) && inky(t.ink)).map(t => ({ color: t.ink, weight: weight(t) })))[0]?.color, `on the ${dark ? 'light' : 'dark'} side and on filled buttons`);

  // An accent earns its name on buttons first, then in colored words, then in colored fields.
  const buttons = page.boxes.filter(b => b.kind === 'button' && b.bg?.[3] > .3), hot = families([...buttons.filter(b => colorful(solid(b)) && !inky(solid(b))).map(b => ({ color: solid(b), weight: 9, from: 'buttons' })), ...said.filter(t => !inky(t.ink) && colorful(t.ink)).map(t => ({ color: over(t.ink, t.on), weight: Math.min(6, t.chars / 12 + (t.place === 'press' ? 1 : 0)), from: 'colored words' })), ...page.view.filter(v => colorful(v.color) && !inky(v.color)).map(v => ({ color: v.color, weight: v.share * 90, from: 'a colored field' })), ...cards.filter(b => lch(solid(b)).c > .1).map(b => ({ color: solid(b), weight: 1.5, from: 'colored cards' }))], .05);
  const main = pickButton(page); if (hot[0]) put('accent.primary', hot[0].color, `used on ${hot[0].from}`); else if (main) put('accent.primary', solid(main), 'the page has no color of its own: its accent is the filled button', { plain: true });
  const h = hot[0] && lch(hot[0].color).h; put('accent.secondary', hot.slice(1).find(q => hueGap(lch(q.color).h, h) > 25)?.color, 'a second hue');
  const light = [...page.glows.map(g => ({ color: g.color, weight: Math.sqrt(g.box[2] * g.box[3]) * (g.color[3] ?? 1) * (g.opacity || 1) })), ...page.boxes.flatMap(b => b.shadow ?? []).filter(s => s.blur > 20 && lch(s.color).c > .1).map(s => ({ color: s.color, weight: 40 }))].filter(q => q.color[3] > .02 && lch(q.color).c > .03); put('accent.glow', families(light, .05)[0]?.color, 'light behind things, never a fill');

  // A status color needs a reason: a name that says so, or a small dot.
  const signs = page.boxes.filter(b => b.bg?.[3] > .4 && ((b.full && b.box[2] <= 14 && b.box[3] <= 14) || /success|online|live|positive|error|danger|fail|warn|alert|status/i.test(b.name))).map(b => solid(b)).filter(c => lch(c).c > .09), hue = (c, a, b) => lch(c).h >= a && lch(c).h <= b;
  for (const [name, a, b] of [['success', 128, 170], ['warning', 62, 105], ['danger', 12, 36]]) { const c = signs.find(q => hue(q, a, b)); if (c) put(`status.${name}`, c, 'a small dot or badge'); }
  return { roles: out, dark, canvas };
}
/** The one button the page wants pressed: filled, high up, and far from its background. */
export function pickButton(page) {
  const all = page.boxes.filter(b => b.kind === 'button' && b.bg?.[3] > .5), filled = all.filter(b => b.box[1] < page.vh * 1.6); return filled.map(b => ({ b, s: ratio(over(b.bg, b.on), b.on) + lch(b.bg).c * 90 + Math.min(4, all.filter(q => apart(q.bg, b.bg) < .02).length) + (b.box[1] < page.vh ? 4 : 0) + (b.stays ? 0 : 2) + Math.min(3, b.box[3] / 16) })).sort(by(q => q.s))[0]?.b ?? null;
}
/** Every text color on every background it was really seen on. */
function contrasts(page, roles) {
  const names = Object.entries(roles), of = (c, group) => names.filter(([n]) => n.startsWith(group)).map(([n, v]) => [n, apart(v.rgba, c)]).sort((a, b) => a[1] - b[1])[0], pairs = new Map();
  for (const t of page.texts.filter(q => q.sure && q.ink[3] > .1)) {
    const [ink, d1] = of(t.ink, 'text.') ?? [], [accent, d3] = of(over(t.ink, t.on), 'accent.') ?? [], on = names.filter(([n]) => /^(bg|accent)\./.test(n) && !/glass|glow/.test(n)).map(([n, v]) => [n, apart(over(v.rgba, page.view[0]?.color ?? page.root), t.on)]).sort((a, b) => a[1] - b[1])[0];
    const text = d1 < .03 ? ink : d3 < .05 ? accent : css(t.ink), ground = on?.[1] < .03 ? on[0] : css(t.on), key = `${text}|${ground}`, big = t.size >= 24 || (t.size >= 18.66 && t.weight >= 700), q = pairs.get(key) ?? { text, on: ground, ratio: r2(ratio(over(t.ink, t.on), t.on)), chars: 0, small: false }; q.chars += t.chars; q.small ||= !big; pairs.set(key, q);
  }
  return [...pairs.values()].sort(by(q => q.chars)).slice(0, 14).map(({ small, ...q }) => ({ ...q, needs: small ? 4.5 : 3, passes: q.ratio >= (small ? 4.5 : 3) - .005 }));
}

// ---------- type ----------
const HEAD = /^h[1-4]$/;
function type(page, other) {
  const groups = new Map(), buttons = page.boxes.filter(b => b.kind === 'button').map(b => b.key), inButton = t => buttons.some(k => t.key === k || t.key?.startsWith(k + '>'));
  for (const t of page.texts) { if (t.size < 9) continue; const k = [Math.round(t.size * 2) / 2, t.weight, t.track, t.family, t.case].join('|'), g = groups.get(k) ?? { ...t, list: [] }; g.list.push(t); groups.set(k, g); }
  const all = [...groups.values()].map(g => ({ ...g, n: g.list.length, chars: sum(g.list, t => t.chars), long: sum(g.list, t => t.chars) / g.list.length, sections: new Set(g.list.map(t => t.section)).size, mono: page.fonts.find(f => f.family === g.family)?.mono ?? false, heads: g.list.filter(t => HEAD.test(t.tag)).length, pressed: g.list.filter(inButton).length, nav: g.list.filter(t => t.place === 'nav').length }));
  const roles = {}, used = new Set(), take = (name, g) => { if (!g || used.has(g)) return; used.add(g); roles[name] = describe(g, page, other); };
  const heads = all.filter(g => !g.mono && g.pressed < g.n && g.nav < g.n && (g.heads || g.size >= 28) && g.long <= 160 && g.long >= 8 && (g.ink[3] > .04 || g.rainbow)).sort(by(g => g.size)), steps = []; for (const g of heads) { const s = steps.find(q => Math.abs(q[0].size / g.size - 1) < .07); if (s) s.push(g); else steps.push([g]); }
  const best = step => [...step].sort(by(g => g.sections * 40 + g.chars + g.heads * 20))[0], sizes = steps.map(best), counted = sizes.filter(g => g.size >= 22), common = [...counted].sort(by(g => new Set(steps.find(s => s.includes(g)).flatMap(q => q.list.map(t => t.section))).size * 10 + g.size / 20))[0];
  // The headline a visitor sees first is the display size, even where later headlines are larger.
  const hero = heads.filter(g => g.list.some(t => t.box[1] < page.vh)).sort(by(g => g.size))[0]; take('display.xl', sizes[0] === common && hero && hero.size < sizes[0].size * .93 && hero.size >= 26 ? hero : sizes[0]?.size >= 34 ? sizes[0] : null); take('display.lg', counted.find(g => !used.has(g) && g !== common && g.size >= 34 && (!common || g.size > common.size))); take('heading.section', common && !used.has(common) ? common : counted.find(g => !used.has(g)));
  const under = roles['heading.section']?.fontSize.desktop ?? 40; const small_ = all.filter(g => !used.has(g) && !g.mono && g.size >= 14 && g.size < under * .93 && g.pressed < g.n && (g.heads || g.weight >= 500) && g.long <= 90 && g.nav < g.n / 2); take('heading.card', small_.sort(by(g => (g.heads ? 40 : 0) + Math.min(10, g.heads) * 3 + Math.min(8, g.n) + g.size))[0]);
  const run = all.filter(g => !used.has(g) && !g.mono && g.long >= 36 && g.pressed < g.n / 2), base = run.filter(g => g.size >= 13 && g.size < 18.5).sort(by(g => g.chars))[0] ?? run.sort(by(g => g.chars))[0]; take('body.base', base); take('body.lg', run.filter(g => base && g.size > base.size * 1.08 && g.size <= 28).sort(by(g => g.chars))[0]);
  take('button.label', all.filter(g => g.pressed).sort(by(g => g.pressed / g.n * 10 + g.pressed))[0]); take('mono.code', all.filter(g => g.mono && !used.has(g)).sort(by(g => g.chars))[0]); take('label.ui', all.filter(g => !used.has(g) && g.size <= 17 && g.long <= 28 && g.size >= 10).sort(by(g => g.nav * 5 + g.n))[0]);
  // An eyebrow is a small line right above a much bigger one.
  const tops = page.texts.filter(t => t.size >= 22), small = page.texts.filter(t => t.size <= 18 && t.chars <= 44 && t.lines === 1), brows = small.filter(t => tops.some(h => t.size <= h.size * .62 && h.box[1] - (t.box[1] + t.box[3]) <= 60 && h.box[1] - (t.box[1] + t.box[3]) >= -4 && (Math.abs(h.box[0] - t.box[0]) <= 30 || Math.abs(h.box[0] + h.box[2] / 2 - t.box[0] - t.box[2] / 2) <= 40)));
  const brow = all.map(g => ({ g, n: g.list.filter(t => brows.includes(t)).length })).filter(q => q.n && q.n >= q.g.n * .3).sort(by(q => q.n))[0]; if (brow) roles['label.eyebrow'] = { ...describe(brow.g, page, other), above: brow.n };
  return roles;
}
function describe(g, page, other) {
  const keys = new Set(g.list.map(t => t.key)), twins = other?.texts.filter(t => keys.has(t.key)) ?? [], small = twins.length ? mode(twins.map(t => t.size), i => twins[i].chars) : null, size = small >= Math.min(9, g.size) ? small : null /* a whole picture of an app, shrunk to fit a phone, is no type size */, twin = twins.find(t => t.size === size), font = page.fonts.find(f => f.family === g.family), wrapped = g.list.filter(t => t.lines > 1), letter = (font?.weights[g.weight] ?? .5) + g.track;
  return {
    fontFamily: plainName(font?.real ?? g.family.split(',')[0]), stack: g.family, fontSize: { desktop: r2(g.size), mobile: size && r2(size) }, fontWeight: g.weight, lineHeight: { desktop: r2(g.line / g.size), mobile: twin ? r2(twin.line / twin.size) : null }, letterSpacing: `${r2(g.track, 3)}em`, textTransform: g.case === 'typed caps' ? 'uppercase' : g.case, ...(g.italic ? { fontStyle: 'italic' } : {}),
    letterWidth: r2(letter, 3), charactersPerLine: wrapped.length ? Math.round(middle(wrapped.map(t => t.chars / t.lines))) : null, lines: middle(g.list.map(t => t.lines)), seen: g.n, tags: [...new Set(g.list.map(t => t.tag))].slice(0, 4),
  };
}
/** Every typeface, whether it is free, and the free font that keeps the line breaks. */
function fonts(page, roles) {
  const out = [], main = [...page.fonts].sort(by(f => f.chars)); for (const f of main) {
    const what = licence(f.real, f), known = out.find(q => q.family === what.name); if (known) { known.share += f.chars; continue; }
    const mine = Object.entries(roles).filter(([, r]) => r.fontFamily === plainName(f.real)), top = mine.sort(by(q => q[1].fontSize.desktop))[0]?.[1], weight = top?.fontWeight ?? +Object.keys(f.weights)[0], track = parseFloat(top?.letterSpacing ?? 0), free = what.licence === 'open' ? [] : standIns({ x: f.x, width: f.weights[weight] ?? Object.values(f.weights)[0], weight, track, weights: Object.keys(f.weights).map(Number) }, what);
    out.push({ family: what.name, licence: what.licence, kind: what.kind, share: f.chars, weights: Object.keys(f.weights).map(Number).sort((a, b) => a - b), xHeight: f.x, fellBack: f.missing, use: free });
  }
  const total = sum(out, f => f.share) || 1; for (const f of out) f.share = r2(f.share / total);
  // The same stand-in for the whole family, but the tracking of every role is worked out on its own.
  for (const r of Object.values(roles)) { const f = out.find(q => q.family === licence(r.fontFamily).name), use = f?.use[0], font = page.fonts.find(q => plainName(q.real) === r.fontFamily); if (!use || !font) continue; const k = use.size, w = nearest(use.name, r.fontWeight); r.standIn = { fontFamily: use.name, fontWeight: w.weight, fontSize: { desktop: r2(r.fontSize.desktop * k, 1), mobile: r.fontSize.mobile && r2(r.fontSize.mobile * k, 1) }, letterSpacing: `${r2(r.letterWidth / k - w.width, 3)}em` }; }
  return out;
}
function nearest(name, weight) { const f = standIns.table.find(q => q.name === name), at = [300, 400, 500, 600, 700, 800].filter((_, i) => f.widths[i]).reduce((a, b) => Math.abs(b - weight) < Math.abs(a - weight) ? b : a); return { weight: at, width: widthAt(f, at) }; }

// ---------- corners, depth, room ----------
function corners(page) {
  const of = (kinds, test = () => true) => mode(page.boxes.filter(b => kinds.includes(b.kind) && b.radius > 0 && test(b)).map(b => b.full && b.radius >= 14 ? 999 : Math.round(b.radius))), out = {};
  for (const [name, value] of [['card', of(['card', 'floating'])], ['button', of(['button'])], ['input', of(['input'])], ['badge', of(['badge', 'icon button'])]]) if (value) out[name] = value;
  if (page.boxes.some(b => b.full && b.box[2] > b.box[3] * 1.4 && b.box[3] >= 18)) out.pill = 999; return out;
}
const layer = s => `${s.inset ? 'inset ' : ''}${[s.x, s.y, s.blur, s.spread].map(v => v ? `${r2(v)}px` : '0').join(' ')} ${css(s.color)}`;
function depth(page) {
  const seen = new Map(); for (const b of page.boxes) if (b.shadow?.length) { const k = b.shadow.map(layer).join(', '), q = seen.get(k) ?? { css: k, layers: b.shadow, on: [], weight: 0 }; q.on.push(b.kind); q.weight += Math.min(4, b.like) + (b.box[2] * b.box[3] > 20000 ? 2 : 0); seen.set(k, q); }
  const list = [...seen.values()].sort(by(q => q.weight)), out = {}, name = q => { const drop = q.layers.filter(s => !s.inset && s.blur > 0), far = Math.max(0, ...drop.map(s => s.blur)); return !drop.length ? (q.layers.some(s => s.inset) ? 'highlight.inner' : 'ring.hairline') : far < 12 ? 'shadow.low' : far < 40 ? 'shadow.raised' : 'shadow.floating'; };
  for (const q of list) { const n = name(q); if (!out[n]) out[n] = { css: `box-shadow: ${q.css};`, layers: q.layers.length, on: mode(q.on), seen: q.on.length }; }
  const lights = page.boxes.filter(b => b.gradient).map(b => ({ image: b.gradient, area: b.box[2] * b.box[3] })).concat(page.glows.filter(g => g.image).map(g => ({ image: g.image, area: g.box[2] * g.box[3], blur: g.blur, blend: g.blend, opacity: g.opacity }))).sort(by(q => q.area)), kind = i => { const round = (i.match(/radial-gradient/g) ?? []).length; return round > 1 ? 'gradient.mesh' : /conic/.test(i) ? 'gradient.sweep' : round ? 'gradient.spotlight' : /, 0\)/.test(i) ? 'gradient.fade' : 'gradient.fill'; };
  for (const q of lights) { const n = kind(q.image); if (!out[n]) out[n] = { css: `background: ${q.image};${q.blur ? ` filter: blur(${q.blur}px);` : ''}${q.blend && q.blend !== 'normal' ? ` mix-blend-mode: ${q.blend};` : ''}`, seen: lights.filter(l => kind(l.image) === n).length }; }
  const bare = page.glass.filter(g => g.fill[3] <= .02 && g.blur >= 8).sort(by(g => g.blur))[0]; if (bare) out['blur.backdrop'] = { css: `backdrop-filter: blur(${bare.blur}px);`, seen: page.glass.filter(g => g.fill[3] <= .02).length };
  const soft = page.glows.find(g => !g.image && g.blur); if (soft) out['glow.blurred'] = { css: `background: ${css(soft.color)}; filter: blur(${soft.blur}px); opacity: ${soft.opacity};`, seen: page.glows.filter(g => !g.image).length };
  if (page.textures.length) { const t = page.textures[0]; out['texture.grain'] = { css: `a fine noise layer${t.opacity ? `, opacity ${r2(t.opacity)}` : ''}${t.blend && t.blend !== 'normal' ? `, mix-blend-mode ${t.blend}` : ''}`, seen: page.textures.length }; }
  return out;
}
function room(page, other) {
  const side = p => { const sides = p.room.filter(Boolean).flatMap(r => [r.left, r.right]).filter(v => v >= 8 && v < p.vw * .36); return mode(sides) !== null && sides.filter(v => v === mode(sides)).length > 1 ? mode(sides) : middle(sides); }, gaps = p => p.room.filter(Boolean).flatMap(r => [r.top, r.bottom]).filter(v => v >= 24 && v <= 420), cards = page.boxes.filter(b => b.kind === 'card' && b.pad[3] >= 8 && b.box[2] < 900), pad = mode(cards.map(b => b.pad[3])), like = cards.find(b => b.pad[3] === pad), hold = p => ({ side: side(p), sectionPadding: middle(gaps(p)) });
  const between = page.room.filter(r => r?.gap > 0 && r.gap < 120), all = [...between.map(r => r.gap), ...cards.flatMap(b => b.pad), ...gaps(page)].filter(v => v > 3), base = [8, 4].find(n => all.filter(v => v % n === 0).length > all.length * .66) ?? null;
  // The side of a page ends where its container begins. Text may start further in.
  const content = page.vw - 2 * (side(page) ?? 0), container = page.widths.find(w => w >= content * .97 && w <= content * 1.14) ?? content, desktop = hold(page); if (desktop.side > (page.vw - container) / 2 && container < page.vw) desktop.side = Math.round((page.vw - container) / 2);
  return { container, desktop, mobile: other ? hold(other) : null, gridGap: mode(between.map(r => r.gap)), columns: page.room.map(r => r?.columns ?? null), columnsMobile: other?.room.map(r => r?.columns ?? null) ?? null, cardPadding: pad, cardPaddingRatio: like ? r2(pad / like.box[2], 3) : null, base };
}

/** `views` holds the facts of one or both screen sizes. The larger one leads. */
export function tokens(views) {
  const page = views.desktop ?? views.mobile, other = views.desktop ? views.mobile ?? null : null, c = colors(page), type_ = type(page, other), faces = fonts(page, type_), main = pickButton(page);
  return {
    mode: c.dark ? 'dark' : 'light', colors: Object.fromEntries(Object.entries(c.roles).map(([k, { rgba, ...v }]) => [k, v])), contrast: contrasts(page, c.roles), type: type_, fonts: faces, radius: corners(page), depth: depth(page), room: room(page, other),
    button: main && { background: css(main.bg), color: css(main.ink), height: main.box[3], padding: `${main.pad[0]}px ${main.pad[1]}px`, radius: main.full && main.radius >= 14 ? 999 : Math.round(main.radius), ...(main.shadow.length ? { shadow: main.shadow.map(layer).join(', ') } : {}) },
    cover: page.view.slice(0, 4).map(v => ({ value: css(v.color), share: v.share })),
    fields: page.view.filter(v => v.share > .01 && lch(v.color).c > .08).slice(0, 6).map(v => ({ value: css(v.color), hue: hueName(v.color), share: v.share, light: r2(luminance(v.color)) })),
  };
}
