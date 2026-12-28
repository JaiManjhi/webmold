// Uses a page the way a visitor does: points at it, presses it, opens what can be opened. Then says how each of these moves, in words and in CSS.
// The page is one of our own and guarded, see page/touch.js. Every try may fail on its own. A page that answers nothing is a finding too.
import { install } from '../page/touch.js';
import { css as inkOf, luminance } from './color.js';

const MOST = 30, STEPS = [50, 100, 150, 200, 300, 450, 700, 1100], r1 = n => +(+n).toFixed(1), r2 = n => +(+n).toFixed(2), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const T = (page, fn, arg) => page.evaluate(fn, arg), upper = s => s[0].toUpperCase() + s.slice(1);
/** Colors the way people write them. Shadows lose their empty layers, and the color goes last. */
const ink = text => /px.*px/.test(text) && /^rgba?\(/.test(text) ? paint(String(text).split(/,\s*(?=rgba?\()/).filter(l => !/^rgba?\([^)]*\)( 0px){4}/.test(l)).map(l => l.replace(/^(rgba?\([^)]*\)) (.*?)( inset)?$/, (_, c, n, i) => `${i ? 'inset ' : ''}${n.replace(/\b0px/g, '0')} ${c}`)).join(', ')) || 'none' : paint(text);
const paint = text => String(text).replace(/rgba?\([^()]*\)/g, c => { const n = c.match(/[\d.]+/g).map(Number); return inkOf([n[0], n[1], n[2], n[3] ?? 1]); });

/** Nothing we click may take us to another page. The browser refuses it, whatever the page's own scripts try. */
export async function guard(page, cdp) {
  page.on('dialog', d => d.dismiss().catch(() => {})); page.on('popup', p => p.close().catch(() => {}));
  const main = (await cdp.send('Page.getFrameTree')).frameTree.frame.id;
  cdp.on('Fetch.requestPaused', e => cdp.send(e.frameId === main ? 'Fetch.failRequest' : 'Fetch.continueRequest', { requestId: e.requestId, ...(e.frameId === main ? { errorReason: 'Aborted' } : {}) }).catch(() => {}));
  await cdp.send('Fetch.enable', { patterns: [{ resourceType: 'Document' }] });
}

/** Everything that answers a visitor on one screen size. `loops` are the moving strips the motion scan found, `turns` the elements that scale or rotate in scenes. */
export async function explore({ page, cdp, pass, shoot, view, sections, hide, loops = [], turns = [], left, warn }) {
  await guard(page, cdp); await T(page, install, { sections, hide }); const out = { hovers: [], states: [], ambient: [], scroll: null, turns: [], skipped: 0 }, attempt = async (what, job) => { try { return await job(); } catch (e) { warn(what, e.message); return null; } };
  const wide = view.width > 700;
  out.ambient = await attempt('loops', async () => idle(page, pass, await T(page, () => window.__webmold.touch.ambient()), loops, wide)) ?? [];
  if (turns.length) out.turns = await attempt('turning points', async () => (await T(page, keys => window.__webmold.touch.stage(keys), turns)).filter(t => t.perspective || t.origin.some(v => Math.abs(v - 50) > 2))) ?? [];
  if (wide) {
    out.scroll = await attempt('smooth scrolling', () => gliding(page, view));
    const patterns = await attempt('things that answer the pointer', () => T(page, () => window.__webmold.touch.patterns())) ?? []; let pressed = 0, focused = 0;
    for (const p of patterns.slice(0, MOST)) {
      if (left() < 7000) { out.skipped = patterns.length - patterns.indexOf(p); break; } // keep time for menus and tabs
      const h = await attempt(`hover on ${p.name}`, () => hover(page, p, { press: !p.menu && /button|card|navigation/.test(p.kind) && pressed < 8, focus: !p.menu && p.kind !== 'card' && focused < 6 })); if (!h) { out.skipped++; continue; } if (h.press) pressed++; if (h.focus) focused++; out.hovers.push({ ...p, ...h });
    }
    out.skipped += Math.max(0, patterns.length - MOST);
  }
  const toggles = await attempt('things that open', async () => { await T(page, () => window.__webmold.jump(0)); await pass(300); return T(page, () => window.__webmold.touch.toggles()); }) ?? [];
  for (const t of toggles) { if (left() < 1500) { out.skipped++; continue; } const s = await attempt(`${t.type} ${t.name}`, () => toggle(page, pass, shoot, view, t)); if (s) out.states.push(s); }
  return out;
}

// ---------- pointing, pressing, tabbing ----------
export async function hover(page, p, { press, focus }) {
  const at = await T(page, k => window.__webmold.touch.aim(k), p.key); if (!at) return null; const rest = await T(page, () => window.__webmold.touch.nowhere()); await page.mouse.move(rest.x, rest.y);
  // What changes while nobody touches it is not an answer.
  const noise = await T(page, async () => { const W = window.__webmold, t = W.touch; t.parts = null; t.rested = null; await W.wait(300, 33); t.take('a'); t.calm(); await W.wait(170, 33); t.take('rest'); return t.compare('a', 'rest'); });
  await page.mouse.move(at.x, at.y); const last = `h${STEPS.at(-1)}`;
  const seen = await T(page, async ({ steps, noise, last }) => { const t = window.__webmold.touch; await t.watch('h', steps); const changes = t.compare('rest', last, noise); return { changes, course: t.course('rest', 'h', steps, changes) }; }, { steps: STEPS, noise, last });
  let from = last, linked = []; if (seen.changes.some(c => /transform|translate|rotate|backgroundPosition|backgroundImage/.test(c.prop))) { // does it follow the pointer, or only answer it?
    const p2 = await T(page, a => window.__webmold.touch.second(a), at); if (p2) {
      // A real follower has a third place: neither at rest nor where it was under the first point.
      await page.mouse.move(p2.x, p2.y, { steps: 3 }); linked = await T(page, async ({ noise, last }) => { const W = window.__webmold, t = W.touch, id = c => `${c.part}|${c.prop}`; await W.wait(420, 33); t.take('p2'); const off = new Set(t.compare('rest', 'p2', noise).map(id)); return t.compare(last, 'p2', noise).filter(c => off.has(id(c)) && /transform|translate|rotate|backgroundPosition|backgroundImage/.test(c.prop)); }, { noise, last }); from = 'p2'; } }
  const res = { changes: seen.changes.map((c, i) => ({ ...c, time: c.time ?? byScript(seen.course[i]) })).map(c => ({ ...c, back: c.back ?? (c.time?.by === 'script' ? c.time : null) })), linked };
  if (press) { await T(page, () => { window.__webmold.touch.deaf = true; }); await page.mouse.down(); res.press = await T(page, async ({ noise, from }) => { const W = window.__webmold; await W.wait(180, 16); W.touch.take('down'); return W.touch.compare(from, 'down', noise); }, { noise, from }); if (res.press.some(c => c.from === 'rgb(0, 0, 238)')) res.press = res.press.filter(c => !/color|fill|stroke/i.test(c.prop)); await page.mouse.up(); await T(page, async () => { await window.__webmold.wait(60, 16); window.__webmold.touch.deaf = false; }); }
  await page.mouse.move(rest.x, rest.y);
  if (focus) res.focus = await T(page, async noise => { const W = window.__webmold, t = W.touch; await W.wait(500, 33); t.take('r2'); if (!t.focus(true)) return null; await W.wait(260, 33); t.take('f'); const c = t.compare('r2', 'f', noise); t.focus(false); return c; }, noise);
  return res;
}
/** A script moved it: the timing is read from how far it had come at each step. */
function byScript(course) { if (!course || Math.abs(1 - course[0]) < .03) return null; let at = STEPS.at(-1); for (let i = 0; i < STEPS.length; i++) if (course.slice(i).every(v => Math.abs(1 - v) < .03)) { const a = course[i - 1] ?? 0, t0 = STEPS[i - 1] ?? 0; at = a >= .97 ? t0 : t0 + (STEPS[i] - t0) * Math.min(1, (.97 - a) / Math.max(.01, course[i] - a)); break; } const half = course[Math.max(0, STEPS.findIndex(s => s >= at / 2))] ?? 1; return { duration: Math.round(at / 10) * 10, delay: 0, easing: course.some(v => v > 1.03) ? 'cubic-bezier(0.34, 1.4, 0.64, 1)' : half > .72 ? 'cubic-bezier(0.16, 1, 0.3, 1)' : half > .56 ? 'ease-out' : 'ease-in-out', by: 'script' }; }

// ---------- opening and closing ----------
export async function toggle(page, pass, shoot, view, t) {
  const point = back => T(page, ([i, b]) => window.__webmold.touch.point(i, b), [t.i, back]), away = async () => { const r = await T(page, () => { window.__webmold.touch.now = null; return window.__webmold.touch.nowhere(); }); await page.mouse.move(r.x, r.y); }, look = () => T(page, i => window.__webmold.touch.changed(i), t.i), opened = c => c.roots.length || c.taller || c.slid;
  await away(); await pass(400); let at = await point(false); if (!at) return null; await pass(200); await T(page, () => window.__webmold.touch.before()); const stood = await T(page, () => scrollY);
  let by = 'click', seen = null; if (t.type === 'menu') { await page.mouse.move(at.x, at.y); await pass(700); seen = await look(); if (opened(seen)) by = 'hover'; } if (by === 'click') { await page.mouse.click(at.x, at.y); await pass(1300); seen = await look(); } if (!opened(seen)) { await page.keyboard.press('Escape'); return null; }
  const picture = await shoot({ x: 0, y: await T(page, () => scrollY), width: view.width, height: view.height });
  const close = async () => { if (by === 'hover') { await away(); await pass(900); } else { const b = await point(true); if (b) { await page.mouse.click(b.x, b.y); await pass(1100); } } const c = await look(); if (t.type !== 'tabs' && c.roots.length) { await page.keyboard.press('Escape'); await pass(900); } return t.type === 'tabs' ? T(page, i => window.__webmold.touch.chosen(i), t.i) : !(await look()).roots.length; };
  const restored = await close(), keys = { root: seen.roots[0]?.key, second: seen.roots[1]?.key, taller: seen.taller?.key, slid: seen.slid?.key }; for (const k of Object.keys(keys)) if (!keys[k]) delete keys[k]; let film = { rows: [], anims: [] };
  // Now that we know which parts move, open it once more and follow them from the first frame.
  if (restored || t.type === 'tabs') { await away(); await pass(300); await T(page, y => window.__webmold.jump(y), stood); at = await point(false); if (at) { if (by === 'hover') await page.mouse.move(at.x, at.y); else await page.mouse.click(at.x, at.y); film = await T(page, ([k, ms]) => window.__webmold.touch.follow(k, ms), [keys, 1200]); await close(); } }
  return { ...t, by, ...seen, film, restored, picture };
}

// ---------- never still ----------
async function idle(page, pass, list, loops, wide) {
  const out = list.map(a => ({ ...a, ...recipe(a) })).filter(a => a.what);
  if (wide) for (const m of out.filter(a => a.what === 'marquee').slice(0, 2)) { // does a strip wait for the reader?
    await T(page, y => window.__webmold.jump(Math.max(0, y)), m.box[1] - 300); await pass(120); const p = await T(page, k => { const r = window.__webmold.find(k)?.getBoundingClientRect(); return r && { x: Math.min(innerWidth - 40, Math.max(40, r.left + 200)), y: r.top + r.height / 2 }; }, m.key); if (p) { await page.mouse.move(p.x, p.y); await pass(80); m.waits = await T(page, k => window.__webmold.touch.paused(k), m.key); await page.mouse.move(2, 2); } }
  // Strips that a script moves have no style sheet to read. The motion scan measured their speed.
  for (const l of loops) if (!out.some(a => a.key === l.key || a.key.startsWith(l.key + '>') || l.key.startsWith(a.key + '>')) && Math.abs(l.speed?.tx ?? 0) > 8 && l.box[2] > 200) {
    const speed = Math.abs(l.speed.tx), way = l.speed.tx < 0 ? 'left' : 'right', twin = out.find(a => a.script && Math.abs(a.box[3] - l.box[3]) < a.box[3] * .3 && Math.abs(a.box[1] - l.box[1]) < 900); if (!twin) { out.push({ key: l.key, box: l.box, section: null, n: 1, what: 'marquee', speed, speeds: [speed], direction_: way, script: true }); continue; }
    twin.n++; twin.speeds.push(speed); if (way !== twin.direction_) twin.both = true; } // rows of one block are one pattern
  return out;
}
const move = f => { const n = /matrix\(([^)]*)\)/.exec(f?.transform)?.[1].split(',').map(Number); const px = (re, t) => { const m = re.exec(t ?? ''); return m ? [parseFloat(m[1]), m[2]] : [0, 'px']; }; return { x: n ? [n[4], 'px'] : px(/translate(?:X|3d)?\(\s*(-?[\d.]+)(px|%)?/, f?.transform)[0] ? px(/translate(?:X|3d)?\(\s*(-?[\d.]+)(px|%)?/, f?.transform) : px(/^(-?[\d.]+)(px|%)/, f?.translate), y: n ? [n[5], 'px'] : px(/translateY\(\s*(-?[\d.]+)(px|%)?/, f?.transform)[0] ? px(/translateY\(\s*(-?[\d.]+)(px|%)?/, f?.transform) : px(/translate(?:3d)?\([^,)]+,\s*(-?[\d.]+)(px|%)?/, f?.transform), turn: px(/rotate(?:Z)?\(\s*(-?[\d.]+)(deg|turn)?/, f?.transform)[0] || parseFloat(f?.rotate) || 0, size: n ? Math.hypot(n[0], n[1]) : +(/scale(?:3d)?\(\s*([\d.]+)/.exec(f?.transform)?.[1] ?? f?.scale ?? 1) }; };
/** What an endless animation is for, judged by what its keyframes do. */
function recipe(a) {
  const k = a.frames.map(move), span = of => Math.max(...k.map(of)) - Math.min(...k.map(of)), has = p => new Set(a.frames.map(f => f[p]).filter(v => v !== undefined)).size > 1, x = span(q => q.x[0]), y = span(q => q.y[0]), unit = k.find(q => q.x[0])?.x[1] ?? 'px', far = unit === '%' ? x / 100 * a.box[2] : x, back = /alternate/.test(a.direction) || (a.frames.length > 2 && JSON.stringify(a.frames[0].transform ?? a.frames[0].opacity) === JSON.stringify(a.frames.at(-1).transform ?? a.frames.at(-1).opacity)), size = a.box[2] * a.box[3];
  if (far > 120 && !back && (a.clipped || a.box[2] > 900)) return { what: 'marquee', speed: r1(far / a.duration * 1000), direction_: (k.at(-1).x[0] < k[0].x[0]) !== /reverse/.test(a.direction) ? 'left' : 'right' };
  if (span(q => q.turn) >= 180 || a.frames.some(f => /360deg|1turn/.test(`${f.transform} ${f.rotate}`))) return { what: size < 1600 ? 'spinner' : 'slow turn' }; if (has('offsetDistance')) return { what: 'runs along a path' }; if (has('strokeDashoffset')) return { what: 'line that keeps drawing' };
  if (has('backgroundPosition')) return { what: size > 60000 ? 'gradient drift' : 'shimmer' }; if (span(q => q.size) > .01 || has('boxShadow')) return { what: size < 3000 ? 'pulsing dot' : 'breathing' }; if (y > 0 || (x > 0 && back)) return { what: size < 90000 ? 'floating' : 'slow drift' }; if (has('opacity')) return { what: size < 3000 ? 'blinking dot' : 'glow that comes and goes' };
  return { what: has('filter') ? 'filter that keeps changing' : null };
}
async function gliding(page, view) {
  const s = await T(page, () => window.__webmold.touch.scroller()); if (!s.library) return s; await T(page, () => window.__webmold.jump(0)); await page.mouse.move(view.width / 2, view.height / 2); await page.mouse.wheel(0, 700); const rows = await T(page, () => window.__webmold.touch.glide()), end = rows.at(-1), rest = rows.map(y => Math.abs(end - y)), steps = rest.slice(1).map((v, i) => [rest[i], v]).filter(([a, b]) => a < end * .85 && a > end * .06 && b < a).map(([a, b]) => b / a).sort((a, b) => a - b);
  if (steps.length <= 5) return { ...s, library: null, idle: s.library }; // it is loaded, but the wheel moves the page at once
  return { ...s, ...(steps.length > 5 ? { measured_lerp: r2(1 - steps[steps.length >> 1]), settles: Math.round(rest.findIndex(v => v < end * .02) * 16.7) } : {}) };
}

// ---------- into words ----------
const shift = v => { const m = /matrix(3d)?\(([^)]*)\)/.exec(v); if (!m) { const t = (v ?? '').match(/-?[\d.]+/g)?.map(Number) ?? [0, 0]; return { x: t[0] || 0, y: t[1] || 0, size: 1, turn: 0 }; } const n = m[2].split(',').map(Number); return m[1] ? { x: n[12], y: n[13], size: Math.hypot(n[0], n[1], n[2]), turn: Math.atan2(n[1], n[0]) * 57.3, deep: Math.abs(n[2]) > .01 || Math.abs(n[6]) > .01 } : { x: n[4], y: n[5], size: Math.hypot(n[0], n[1]), turn: Math.atan2(n[1], n[0]) * 57.3, wide: Math.hypot(n[0], n[1]), high: Math.hypot(n[2], n[3]) }; };
const blurOf = v => Math.max(0, ...(String(v).match(/-?[\d.]+px/g) ?? []).map(parseFloat)), light = c => { const n = String(c).match(/[\d.]+/g)?.map(Number) ?? []; return n.length < 3 ? null : luminance(n) * (n[3] ?? 1); };
/** One change in plain words. */
function word(c) {
  const it = { itself: '', icon: 'the icon ', picture: 'the picture ', label: 'the label ' }[c.who] ?? (c.who.startsWith('::') ? 'a drawn layer ' : 'an inner part '), from = ink(c.from), to = ink(c.to);
  if (/^(transform|translate|scale|rotate)$/.test(c.prop)) {
    const a = c.prop === 'scale' ? { x: 0, y: 0, turn: 0, size: parseFloat(c.from) || 1 } : c.prop === 'rotate' ? { x: 0, y: 0, size: 1, turn: parseFloat(c.from) || 0 } : shift(c.from), b = c.prop === 'scale' ? { x: 0, y: 0, turn: 0, size: parseFloat(c.to) || 1 } : c.prop === 'rotate' ? { x: 0, y: 0, size: 1, turn: parseFloat(c.to) || 0 } : shift(c.to), dx = r1(b.x - a.x), dy = r1(b.y - a.y), ds = b.size / (a.size || 1), dt = Math.round(b.turn - a.turn), out = [];
    if (b.deep) out.push('tilts in depth'); if (Math.abs(dy) >= .5) out.push(c.who === 'itself' && dy < 0 ? `lifts ${-dy}px` : `moves ${Math.abs(dy)}px ${dy < 0 ? 'up' : 'down'}`); if (Math.abs(dx) >= .5) out.push(`moves ${Math.abs(dx)}px to the ${dx > 0 ? 'right' : 'left'}`); if (a.size < .05 && b.size > .5) out.push('draws in'); else if (Math.abs(ds - 1) > .004) out.push(`${ds > 1 ? 'grows' : 'shrinks'} to ${r2(b.size)}`); if (Math.abs(dt) >= 1) out.push(`turns ${dt} degrees`); return out.length ? it + out.join(' and ') : null;
  }
  if (c.prop === 'opacity' && Math.abs(c.to - c.from) < .03) return null; // nobody sees that
  if (c.prop === 'color' || c.prop === 'fill' || c.prop === 'stroke') return `${it || 'the text '}goes from ${from} to ${to}`; if (c.prop === 'backgroundColor') return `${it}${/, 0\)$/.test(from) || from === 'rgba(0, 0, 0, 0)' ? `gets a background of ${to}` : `background goes from ${from} to ${to}`}`;
  if (/^border(Top|Bottom)Color/.test(c.prop)) return `${it}border goes from ${from} to ${to}`; if (c.prop === 'boxShadow') return `${it}${to === 'none' ? 'shadow goes away' : from === 'none' ? 'gets a shadow' : blurOf(c.to) > blurOf(c.from) ? 'shadow grows' : 'shadow changes'}`; if (c.prop === 'opacity') return +c.to > +c.from ? `${it || 'it '}${+c.from < .05 ? 'fades in' : `gets stronger, opacity ${r2(c.from)} to ${r2(c.to)}`}` : `${it || 'it '}${+c.to < .05 ? 'fades out' : `gets fainter, opacity ${r2(c.from)} to ${r2(c.to)}`}`;
  if (c.prop === 'filter') return `${it}filter goes from ${from} to ${to}`; if (c.prop === 'backgroundPosition') return `${it}${c.gradient ? 'a sheen sweeps across' : 'background slides'}`; if (c.prop === 'backgroundImage') return `${it}gradient changes`; if (c.prop === 'backgroundSize') return `${it}an underline or fill draws in`; if (c.prop === 'textDecorationLine') return to === 'none' ? 'the underline goes away' : 'an underline appears'; if (c.prop === 'textDecorationColor') return 'the underline changes color'; if (c.prop === 'clipPath') return `${it}wipes open`;
  if (/^(width|height)$/.test(c.prop)) return `${it}${c.prop} goes from ${r1(parseFloat(c.from))} to ${r1(parseFloat(c.to))}px`; if (c.prop === 'borderTopLeftRadius') return `${it}corners go from ${from} to ${to}`; if (c.prop === 'letterSpacing') return `${it}tracking opens`; if (c.prop === 'columnGap') return `the gap goes from ${from} to ${to}`; return null;
}
const ease = (t, back) => !t ? `at once${back?.duration ? `, and back in ${back.duration} ms ${back.easing}` : ''}` : `${t.duration} ms ${t.easing}${t.delay ? `, ${t.delay} ms later` : ''}${back?.duration && Math.abs(back.duration - t.duration) > 30 ? `, and back in ${back.duration} ms` : ''}`;
/** The timing most of the changes share. */
function timing(changes, of = 'time') { const m = new Map(); for (const c of changes) if (c[of]) { const k = JSON.stringify(c[of]); m.set(k, (m.get(k) ?? 0) + (c.who === 'itself' ? 2 : 1)); } const top = [...m].sort((a, b) => b[1] - a[1])[0]?.[0]; return top ? JSON.parse(top) : null; }
const kebab = p => p === 'borderTopColor' ? 'border-color' : p === 'borderTopLeftRadius' ? 'border-radius' : p.replace(/[A-Z]/g, c => '-' + c.toLowerCase()), PART = who => who === 'itself' ? '' : who === 'icon' ? ' svg' : who === 'picture' ? ' img' : who === 'label' ? ' span' : who.startsWith('::') && !who.includes(' of ') ? who : ' > *';
/** A CSS value a person would write. */
const written = c => c.prop === 'transform' && c.to !== 'none' ? (() => { const b = shift(c.to); if (b.deep) return c.to; const out = [Math.abs(b.x) >= .05 || Math.abs(b.y) >= .05 ? `translate(${r2(b.x)}px, ${r2(b.y)}px)` : '', Math.abs((b.wide ?? b.size) - 1) > .002 || Math.abs((b.high ?? b.size) - 1) > .002 ? (Math.abs((b.wide ?? b.size) - (b.high ?? b.size)) < .003 ? `scale(${+b.size.toFixed(3)})` : `scale(${+b.wide.toFixed(3)}, ${+b.high.toFixed(3)})`) : '', Math.abs(b.turn) > .3 ? `rotate(${r1(b.turn)}deg)` : ''].filter(Boolean).join(' '); return out || 'none'; })() : ink(c.to);
function code(id, changes, press) {
  const label = `[data-touch="${id}"]`, parts = new Map(); for (const c of changes) { if (/^(width|height|visibility|outline)/.test(c.prop) && c.who === 'itself') continue; const k = PART(c.who), p = parts.get(k) ?? new Map(); if (!p.has(kebab(c.prop))) p.set(kebab(c.prop), c); parts.set(k, p); }
  const down = press?.filter(c => c.who === 'itself' && !/^(width|height|outline)/.test(c.prop)) ?? [], own = parts.get('') ?? (down.length ? parts.set('', new Map()).get('') : null), step = (k, t) => t?.duration ? `${k} ${t.duration}ms ${t.easing}${t.delay ? ` ${t.delay}ms` : ''}` : null, moves = list => list.filter(Boolean).join(', ') || 'none';
  // The way in is written on :hover, the way back on the element itself. Most pages use the same for both.
  const rows = []; for (const [part, p] of [...parts].sort((a, b) => a[0].length - b[0].length)) { const list = [...p], extra = p === own ? down.filter(c => !p.has(kebab(c.prop))).map(c => step(kebab(c.prop), c.time ?? c.back)) : [], back = moves([...list.map(([k, c]) => step(k, c.back ?? c.time)), ...extra]), into = moves([...list.map(([k, c]) => step(k, c.time)), ...extra]); if (back !== 'none') rows.push(`${label}${part} { transition: ${back}; }`); if (list.length) rows.push(`${label}:hover${part} { ${list.map(([k, c]) => `${k}: ${written(c)};`).join(' ')}${into !== back ? ` transition: ${into};` : ''} }`); } if (down.length) rows.push(`${label}:active { ${down.map(c => `${kebab(c.prop)}: ${written(c)};`).join(' ')} }`); return rows.join('\n');
}

const NAMES = { button: 'Button', navigation: 'Navigation link', card: 'Card', tab: 'Tab', 'icon button': 'Icon button', 'text link': 'Text link', 'footer link': 'Footer link', fold: 'Fold header', input: 'Input' };
/** Patterns that answer in the same way become one, so an agent writes one rule and not five. */
function hovers(list, idOf) {
  const out = [], sign = h => h.kind + JSON.stringify(h.changes.map(c => [c.who, c.prop, /color|background|shadow|fill|stroke/i.test(c.prop) ? '' : c.to, c.time?.duration])); let quiet = 0;
  for (const h of list) { if (!h.changes.length && !h.press?.length) { quiet += h.seen; continue; } const s = sign(h), had = out.find(o => o.s === s); if (had) { had.h.seen += h.seen; had.h.sections = [...new Set([...had.h.sections, ...h.sections])]; } else out.push({ s, h: { ...h } }); }
  return { quiet, list: out.map(({ h }, i) => {
    const id = `H${i + 1}`, time = timing(h.changes), back = timing(h.changes, 'back'), words = [...new Set(h.changes.map(word).filter(Boolean))], down = [...new Set((h.press ?? []).map(word).filter(Boolean))], ring = (h.focus ?? []).filter(c => /outline|boxShadow|border/.test(c.prop)), pull = h.linked.length ? h.linked.map(c => ({ c, a: shift(c.from), b: shift(c.to) })) : [], tilt = pull.some(q => q.b.deep), far = Math.max(0, ...pull.filter(q => /transform|translate/.test(q.c.prop)).map(q => Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y)));
    return { id, kind: h.kind, name: `${NAMES[h.kind]}`, seen: h.seen, sections: h.sections.map(idOf).filter(Boolean), box: h.box, look: Object.fromEntries(Object.entries(h.look ?? {}).map(([k, v]) => [k, typeof v === 'string' ? ink(v) : v])), element: h.name, does: words, time, back, by: time?.by ?? 'css', follows_pointer: h.linked.length ? { how: tilt ? 'tilts toward the pointer' : far > 1 ? `is pulled ${r1(far)}px toward the pointer` : 'light moves with the pointer' } : null, press: down, focus: ring.length ? ink(ring.find(c => c.prop === 'boxShadow')?.to ?? `${ring.find(c => c.prop === 'outlineWidth')?.to ?? '2px'} outline ${ring.find(c => c.prop === 'outlineColor')?.to ?? ''}`).trim() : null,
      changes: h.changes.map(c => ({ part: c.who, property: kebab(c.prop), from: ink(c.from), to: ink(c.to), ...(c.time ? { duration: c.time.duration, delay: c.time.delay, easing: c.time.easing } : { duration: 0 }) })), css: code(id, h.changes, h.press) };
  }) };
}

/** Where a part started, where it ended and how long it took. */
function course(film, name) {
  const rows = film.rows.map(r => ({ t: r.t, v: r[name] })).filter(r => r.v && r.v[2] > 3); if (rows.length < 2) return null; const a = rows[0].v, z = rows.at(-1).v, late = rows[0].t, reach = i => { const all = Math.abs(z[i] - a[i]); return all < 1e-3 ? 0 : rows.find((r, k) => rows.slice(k).every(q => Math.abs(q.v[i] - z[i]) <= all * .02)).t; };
  const by = { x: r1(z[0] - a[0]), y: r1(z[1] - a[1]), w: r1(z[2] - a[2]), h: r1(z[3] - a[3]), opacity: r2(z[4] - a[4]) }, idx = { x: 0, y: 1, w: 2, h: 3, opacity: 4 }, main = Object.keys(by).filter(k => k === 'opacity' ? Math.abs(by[k]) > .1 : Math.abs(by[k]) > 3), time = Math.max(0, ...main.map(k => reach(idx[k]))); return { by, main, time: time ? time - late + 33 : 0, from: a, to: z, clip: rows[0].v[5] !== rows.at(-1).v[5] ? [rows[0].v[5], rows.at(-1).v[5]] : null, blur: rows[0].v[6] !== rows.at(-1).v[6] ? rows[0].v[6] : null };
}
const TYPES = { tabs: 'Tabs', fold: 'Fold', menu: 'Menu', dialog: 'Dialog', drawer: 'Phone menu' };
/** One thing that opens, as a recipe. */
function state(s, id, view, sectionId) {
  const c = course(s.film, s.type === 'fold' && s.taller ? 'taller' : 'root'), pill = s.slid && course(s.film, 'slid'), mine = s.film.anims.filter(a => a.of === (s.type === 'fold' && s.taller ? 'taller' : 'root')), own = mine.find(a => a.self && a.duration > 60) ?? mine.find(a => a.duration > 60 && !(s.type === 'fold' && a.inside && c?.main.includes('h'))) /* a fade inside a fold is not the time the fold takes */, root = s.roots[0], vw = view.width, vh = view.height, does = [], time = own ? { duration: own.duration, easing: own.easing } : c?.time ? { duration: Math.round(c.time / 10) * 10, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', guess: true } : null;
  const enters = () => { if (!c) return 'appears'; const { by } = c, out = []; if (Math.abs(by.opacity) > .1) out.push('fades in'); if (Math.abs(by.y) > 3) out.push(`comes from ${Math.abs(by.y)}px ${by.y > 0 ? 'above' : 'below'}`); if (Math.abs(by.x) > 3) out.push(`slides in from the ${by.x > 0 ? 'left' : 'right'}, ${Math.abs(by.x)}px`); if (Math.abs(by.w) > 3 && Math.abs(by.h) > 3) out.push(`grows from ${r2(c.from[2] / c.to[2])} of its size`); else if (by.h > 6) out.push(`unrolls from ${Math.round(c.from[3])} to ${Math.round(c.to[3])}px high`); if (c.clip) out.push('wipes open with clip-path'); if (c.blur && c.blur !== 'none') out.push(`sharpens from ${c.blur}`); return out.length ? out.join(', ') : 'appears at once'; };
  // Children that start one after another.
  const later = [...new Set(mine.filter(a => a.inside && a.duration > 60).map(a => a.at + a.delay))].sort((a, b) => a - b), gaps = later.slice(1).map((v, i) => v - later[i]).filter(v => v > 12 && v < 250), step = later.length > 2 && gaps.length > 1 ? gaps.sort((a, b) => a - b)[gaps.length >> 1] : null;
  if (s.type === 'tabs') { does.push(`${s.count} tabs. The panel ${enters()}`); does.push(pill && Math.abs(pill.by.x) > 6 ? `a marker slides under the active tab in ${pill.time} ms` : 'no marker slides: the active tab only changes its own look'); }
  else if (s.type === 'fold') { const grown = s.taller ? s.taller.rect[3] - s.taller.was[3] : root?.rect[3]; does.push(`${many(s.count, 'fold')}. It opens ${grown ? `by ${Math.round(grown)}px` : ''}${c?.main.includes('h') ? ', height animated' : ', without animating its height'}`); if (s.turned) { const turn = Math.round(shift(s.turned.to).turn - shift(s.turned.from).turn); if (Math.abs(turn) > 5) does.push(`its icon turns ${Math.abs(turn)} degrees`); } }
  else if (root) { const [x, y, w, h] = root.rect, full = w > vw * .94 && h > vh * .85, shape = full ? 'a full-screen sheet' : h > vh * .8 && w < vw * .94 ? `a sheet at the ${x < 4 ? 'left' : 'right'}, ${w}px wide` : w > vw * .94 ? `a panel across the screen, ${h}px high` : `a panel of ${w}x${h}`; does.push(`${s.by === 'hover' ? 'Opens on hover: ' : 'Opens '}${shape} that ${enters()}`); if (/blur/.test(root.blur ?? '')) does.push(`its background is ${root.blur}`); if (s.shade && (s.shade.bg[3] > .02 || /blur/.test(s.shade.blur))) does.push(`the page behind is ${[s.shade.bg[3] > .02 && `covered with ${inkOf(s.shade.bg)}`, /blur/.test(s.shade.blur) && `blurred, ${s.shade.blur}`].filter(Boolean).join(' and ')}`); if (s.type !== 'menu') does.push(s.locked ? 'the page behind stands still' : 'the page behind still scrolls'); if (s.type === 'drawer') does.push(`${many(root.links, 'link')} inside`); }
  if (step) does.push(`its parts follow each other, ${Math.round(step)} ms apart`); const origin = root?.origin?.split(' ').slice(0, 2).map(parseFloat);
  return { id, kind: s.type, name: TYPES[s.type], screen: vw > 700 ? 'desktop' : 'phone', section: sectionId, element: s.name, box: s.box, count: s.count, opens_by: s.by, does, time, stagger: step ? Math.round(step) : null, panel: root ? { size: root.rect.slice(2), position: root.fixed, background: root.bg?.[3] ? inkOf(root.bg) : null, blur: root.blur !== 'none' ? root.blur : null, ...(origin && c?.main.includes('w') ? { origin: origin.map((v, i) => `${Math.round(v / root.rect[i + 2] * 100)}%`).join(' ') } : {}) } : null, height: c?.main.includes('h') ? [Math.round(s.type === 'fold' && s.taller ? s.taller.was[3] : c.from[3]), Math.round(s.type === 'fold' && s.taller ? s.taller.rect[3] : c.to[3])] : null, locks_page: s.locked, too_wide: s.wide, marker: pill && Math.abs(pill.by.x) > 6 ? { distance: s.slid.was ? s.slid.rect[0] - s.slid.was[0] : pill.by.x, time: pill.time } : null, restored: s.restored, picture: s.picture };
}
const SPEC = { spinner: 'spins', 'slow turn': 'turns slowly', floating: 'floats', 'slow drift': 'drifts', 'pulsing dot': 'pulses', 'blinking dot': 'blinks', breathing: 'breathes', shimmer: 'shimmers', 'gradient drift': 'lets its gradient drift', 'glow that comes and goes': 'comes and goes', 'line that keeps drawing': 'keeps drawing its line', 'runs along a path': 'runs along a path', 'filter that keeps changing': 'keeps changing its filter' };
function ambient(a, id, idOf) {
  const sec = r1(a.duration / 1000), keep = f => Object.entries(f).filter(([k, v]) => k !== 'at' && v !== undefined && v !== 'none' && v !== 'normal' && v !== 'auto').map(([k, v]) => `${kebab(k)}: ${ink(v)}`).join('; '), base = { id, kind: a.what, section: a.where ?? idOf(a.section), element: a.name ?? null, seen: a.n, box: a.box };
  if (a.what === 'marquee') return { ...base, direction: a.direction_, speed: Math.round(a.speed), loop: a.duration ? sec : null, pauses_on_hover: a.waits ?? null, edge_mask: a.mask ?? null, spec: `marquee: ${a.n > 1 && a.script ? `${a.n} rows, ` : ''}infinite linear${a.duration ? ` ${sec}s` : `, ${a.speeds?.length > 1 ? `${Math.round(Math.min(...a.speeds))} to ${Math.round(Math.max(...a.speeds))}` : Math.round(a.speed)}px per second`}, direction: ${a.both ? 'left and right in turn' : a.direction_}, pause-on-hover: ${a.waits ?? 'not seen'}, edge-mask: ${a.mask ?? 'none'}${a.script ? ', moved by a script there, a CSS animation does the same' : ''}`, css: `@keyframes ${id} { to { transform: translateX(${a.direction_ === 'left' ? '-50%' : '50%'}); } } /* the content twice, side by side */\n.${id} { width: max-content; animation: ${id} ${a.duration ? sec : Math.max(8, Math.round(a.box[2] / 2 / Math.max(10, a.speed)))}s linear infinite${a.direction_ === 'right' ? ' reverse' : ''}; }` };
  const steps = a.frames.map(f => [f.at, keep(f)]).filter(q => q[1]); return { ...base, loop: sec, spec: `${a.what}: ${a.n > 1 ? `${a.n} elements, ` : ''}${a.box[2]}x${a.box[3]}, ${SPEC[a.what]}, ${sec}s ${a.easing}${a.direction !== 'normal' ? ` ${a.direction}` : ''}`, css: steps.length ? `@keyframes ${id} { ${steps.map(([t, v]) => `${Math.round(t * 100)}% { ${v} }`).join(' ')} }\n.${id} { animation: ${id} ${sec}s ${a.easing} infinite${a.direction !== 'normal' ? ` ${a.direction}` : ''}; }` : null };
}

/** Which patterns a section uses, as one short line for its file. */
export function inSection(t, id) { const h = t.hovers.filter(q => q.sections.includes(id)).slice(0, 7).map(q => `${q.id} ${q.name.toLowerCase()}`), rest = [...t.states, ...t.ambient].filter(q => q.section === id).map(q => `${q.id} ${(q.name ?? q.kind).toLowerCase()}`); return [...h, ...rest].join(', '); }

/** Puts both screen sizes together. `views` is [{ view, touch, idOf }], the larger first. */
export function interactions(views) {
  const wide = views.find(v => v.view.width > 700), h = wide ? hovers(wide.touch.hovers, wide.idOf) : { list: [], quiet: 0 }; let n = 0, m = 0;
  const states = views.flatMap(v => v.touch.states.map(s => state(s, `S${++n}`, v.view, v.idOf(s.section)))), first = views[0], loops = first.touch.ambient.slice(0, 14).map(a => ambient(a, `A${++m}`, first.idOf)), s = first.touch.scroll;
  const modal = states.find(q => /menu|dialog|drawer/.test(q.kind) && q.time) ?? states.find(q => q.time), common = timing(h.list.filter(q => q.time).map(q => ({ who: q.kind === 'button' ? 'itself' : '', time: { duration: q.time.duration, delay: 0, easing: q.time.easing } })));
  const scroll = !s ? null : { library: s.library, css: s.css, snap: s.snap, lerp: s.options?.lerp ?? s.measured_lerp ?? null, duration: s.options?.duration ?? null, settles: s.settles ?? null };
  return { pointed: !!wide, hovers: h.list, quiet: h.quiet, states, ambient: loops, scroll, turns: first.touch.turns ?? [], skipped: views.reduce((k, v) => k + v.touch.skipped, 0), motion: { ...(common ? { 'state-change': { duration: common.duration, delay: 0, easing: common.easing } } : {}), ...(modal ? { 'surface-enter': { duration: modal.time.duration, delay: 0, easing: modal.time.easing } } : {}) } };
}
const whole = l => l ? `${l.library ? `**${l.library}** smooths the wheel${l.lerp ? `, lerp ${l.lerp}` : l.duration ? `, duration ${l.duration} s` : ''}${l.settles ? `, about ${l.settles} ms to settle` : ''}. WebMold's player works with it: load it once, and stop it with reduced motion.` : ''}${l.css ? ' `scroll-behavior: smooth` for links inside the page.' : ''}${l.snap ? ` Scroll snap: \`${l.snap}\`.` : ''}`.trim() : '';
/** A line for each finding, for DESIGN.md. */
export const lines = t => [...t.hovers.slice(0, 6).map(h => `${h.name}: ${h.does.slice(0, 3).join(', ') || h.press.join(', ')} (${ease(h.time, h.back)})`), ...t.states.map(s => `${s.name}: ${s.does[0].replace(/^./, c => c.toLowerCase())} (${ease(s.time)})`), ...t.ambient.slice(0, 3).map(a => upper(a.spec)), ...(whole(t.scroll) ? [whole(t.scroll)] : [])];

/** The file for the agent. */
export function interactionsFile(t, host) {
  const at = q => q.sections?.length ? `, section ${q.sections.slice(0, 6).join(', ')}` : q.section ? `, section ${q.section}` : '';
  const out = [`# What answers a visitor`, `Measured on ${host} with a real pointer. Build every pattern once and use it everywhere it is listed. Put the label on your element, such as \`data-touch="H1"\`, so that \`webmold check\` can try it.`, 'Change the colors to yours. Keep what moves, how far and how fast.', '', '## Pointer, press and keyboard'];
  if (!t.pointed) out.push('Only the phone page was read. A phone has no pointer, so nothing was tried here.'); else if (!t.hovers.length) out.push('Nothing on the page changes under the pointer.');
  for (const h of t.hovers.slice(0, 14)) out.push('', `### ${h.id}: ${h.name}, ${h.seen} on the page${at(h)}`, `- Hover: ${h.does.length ? h.does.join('; ') : 'nothing'}. ${upper(ease(h.time, h.back))}${h.by === 'script' ? ', moved by a script and read from its course' : ''}.`, ...(h.follows_pointer ? [`- It ${h.follows_pointer.how}. Follow with a short delay, and let go when the pointer leaves. Not on touch screens.`] : []), ...(h.press.length ? [`- Press: ${h.press.join('; ')}.`] : []), ...(h.focus ? [`- Keyboard focus: ${h.focus}.`] : []), '```css', h.css, '```');
  if (t.hovers.length > 14) out.push('', `${t.hovers.length - 14} rarer patterns are in interactions.json.`);
  if (t.quiet) out.push('', `${many(t.quiet, 'other link or button', 'other links and buttons')} did not change at all.`); out.push('', '## Things that open');
  if (!t.states.length) out.push('No tabs, folds or menus were found that could be opened safely.');
  for (const s of t.states) out.push('', `### ${s.id}: ${s.name} on the ${s.screen}${at(s)}`, ...s.does.map(d => `- ${upper(d)}`), `- Timing: ${ease(s.time)}${s.time?.guess ? ' (measured, the curve is a guess)' : ''}`, ...(s.file ? [`- Open state: ${s.file}`] : []), `- Label: \`data-touch="${s.id}"\` on the ${s.kind === 'tabs' ? 'second tab' : 'button that opens it'}`);
  if (t.states.length) out.push('', 'Each of them also needs: Escape closes it, `aria-expanded` or `aria-selected` stays true to what is seen, and the focus goes back to the button.'); out.push('', '## Never still');
  if (!t.ambient.length) out.push('Nothing moves by itself.'); for (const a of t.ambient) out.push('', `### ${a.id}: ${a.spec}${at(a)}`, ...(a.css ? ['```css', a.css, '```'] : []));
  if (whole(t.scroll)) out.push('', '## How the page scrolls', whole(t.scroll)); if (t.turns.length) out.push('', '## Turning points', 'These scenes do not turn around their middle. Set this on the element, or the movement looks wrong.', ...t.turns.slice(0, 12).map(q => `- ${q.label ?? q.key}: transform-origin ${q.origin.map(v => v + '%').join(' ')}${q.perspective ? `, perspective ${q.perspective} on its parent` : ''}${q.solid ? ', preserve-3d' : ''}`));
  if (t.skipped) out.push('', `${many(t.skipped, 'rarer pattern was', 'rarer patterns were')} not tried: covered by something, or out of time.`); return out.join('\n') + '\n';
}
