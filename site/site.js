// The WebMold site. No libraries. The scroll position goes in, and transform, opacity and clip-path come out.
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)], root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mod = (a, n) => ((a % n) + n) % n, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = matchMedia('(max-width: 760px)');
const near = (el, act, margin = '900px 0px') => new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); act(); } }, { rootMargin: margin }).observe(el);
const inside = (el, act, threshold = 0) => new IntersectionObserver(([e]) => act(e.isIntersecting), { threshold }).observe(el);

// ---------- one scroll listener for everything ----------
const drawn = []; let waiting = false;
const draw = () => { waiting = false; for (const f of drawn) f(scrollY, innerHeight); }, ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);

// ---------- copy ----------
/** For browsers that refuse the usual way. When this one fails too, the text stays selected, so that Ctrl C takes it. */
const copyOld = (text) => {
  const from = document.activeElement, box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true, tabIndex: -1 }); box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.append(box); box.focus({ preventScroll: true }); box.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* refused as well */ }
  if (ok) { box.remove(); from?.focus({ preventScroll: true }); } else box.addEventListener('blur', () => box.remove(), { once: true }); return ok;
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const bar = b.closest('.cmd') ?? b, word = $('.roll span + span', b), text = b.dataset.copy, ok = await (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => true, () => copyOld(text));
  word.textContent = ok ? 'Copied' : 'Ctrl C'; $('#said').textContent = ok ? `Copied: ${text}` : 'Press Ctrl C to copy it';
  bar.classList.remove('done'); void bar.offsetWidth; bar.classList.add('done'); clearTimeout(bar.timer); bar.timer = setTimeout(() => bar.classList.remove('done'), 1700);
});

// ---------- the link typed in step two is carried into steps three and four ----------
{
  const field = $('#link'), lines = $$('[data-line]'), slots = $$('.slot');
  /** A link that is safe to paste in any terminal: no spaces or quotes, and quoted when it has signs a shell would read. */
  const tidy = (raw) => { const s = raw.trim().replace(/[\s"'`$;|<>\\^(){}]/g, ''); return { plain: s, shell: /[&?#*!=%~,[\]]/.test(s) ? `"${s}"` : s }; };
  const fill = () => {
    const { plain, shell } = tidy(field.value), word = plain || 'your-link.com';
    for (const l of lines) l.dataset.copy = l.dataset.line.replace('{}', l.classList.contains('say') ? word : shell || word);
    for (const s of slots) if (s.textContent !== word) { s.textContent = word; s.classList.toggle('set', !!plain); }
  };
  field.addEventListener('input', fill); fill();
}

// ---------- the word: blank blocks get their cuts, and the scroll closes them again ----------
{
  const cast = $('.cast'), hero = $('.hero'), bar = $('.bar'); $$('b', cast).forEach((b, i) => b.style.setProperty('--n', i)); let was = -1;
  drawn.push((y, vh) => { bar.classList.toggle('on', y > hero.offsetHeight * .82); if (calm) return; const shut = clamp((y / vh - .06) / .62); if (shut !== was) { was = shut; cast.style.setProperty('--shut', shut.toFixed(4)); } });
}

// ---------- things that arrive with the scroll, and leave the same way when you go back ----------
{
  const out = (p) => 1 - (1 - p) ** 3, items = []; let busy = false, then = 0;
  /** a and b say where the top of the thing stands in the window when it starts and when it is done. 1 is the lower edge. */
  const add = (el, a, b, set, foot = false) => items.push({ el, a, b, set, foot, now: calm ? 1 : 0, aim: 0, last: -1 });
  const chop = (el, wrap) => { const words = el.textContent.split(/ +/).filter(Boolean); el.textContent = ''; return words.map((w, i) => { if (i) el.append(' '); const s = document.createElement('span'); s.textContent = w; if (wrap) { const box = document.createElement('span'); box.className = 'word-box'; box.append(s); el.append(box); } else el.append(s); return s; }); };
  const share = (list, soft) => (p) => list.forEach((s, i) => { const q = clamp((p * (list.length - 1 + soft) - i) / soft).toFixed(3); if (s.was !== q) { s.was = q; s.style.setProperty('--p', q); } });
  for (const el of $$('[data-in]')) {
    const kind = el.dataset.in, set = (p) => el.style.setProperty('--p', out(p).toFixed(4));
    if (kind === 'words') { if (!calm) { const list = chop(el, true), spread = share(list, 2.2); add(el, .97, .66, (p) => spread(out(p))); } }
    else if (kind === 'open') add(el, 1, .36, set); else if (kind === 'line') add(el, .98, .6, set); else add(el, .98, .74, set);
  }
  if (!calm) for (const el of $$('[data-read]')) add(el, .84, .56, share(chop(el), 5), true);
  for (const li of $$('.steps li')) add(li, .64, .64, (p) => { li.style.setProperty('--done', p.toFixed(4)); li.classList.toggle('on', p > .004); }, true);

  /** Where a thing stands on the page when nothing sticks and nothing has moved yet. */
  const place = (it) => {
    const r = it.el.getBoundingClientRect(), stuck = it.el.closest('.stay, .start-words'); let top = r.top + scrollY - (it.el.dataset.in === 'rise' ? (1 - out(Math.max(0, it.now))) * 34 : 0);
    if (stuck && getComputedStyle(stuck).position === 'sticky') { const home = stuck.parentElement; top += home.getBoundingClientRect().top + parseFloat(getComputedStyle(home).paddingTop) - stuck.getBoundingClientRect().top; }
    return [top, it.el.offsetHeight];
  };
  const measure = () => { const vh = innerHeight, end = root.scrollHeight - vh; for (const it of items) { const [top, h] = place(it); it.s1 = Math.min(end - 2, top + (it.foot ? h : 0) - it.b * vh); it.s0 = Math.min(it.s1 - 40, top - it.a * vh); } };
  const step = (t) => {
    const dt = Math.min(50, t - then || 16), k = calm ? 1 : 1 - Math.exp(-dt / 95); then = t; let more = false;
    for (const it of items) { if (it.now !== it.aim) { it.now += (it.aim - it.now) * k; if (Math.abs(it.aim - it.now) < .0008) it.now = it.aim; else more = true; } if (it.now !== it.last) { it.last = it.now; it.set(it.now); } }
    if (more) requestAnimationFrame(step); else busy = false;
  };
  const aim = (y) => { let any = false; for (const it of items) { it.aim = calm && it.el.dataset.in ? 1 : clamp((y - it.s0) / (it.s1 - it.s0)); any ||= it.aim !== it.now || it.last < 0; } if (any && !busy) { busy = true; then = performance.now(); requestAnimationFrame(step); } };
  measure(); new ResizeObserver(() => { measure(); aim(scrollY); }).observe(document.body); document.fonts.ready.then(() => { measure(); aim(scrollY); }); addEventListener('resize', measure); drawn.push(aim);
}

// ---------- a hand on the page: light in the hairlines, weight in the one main button ----------
if (matchMedia('(hover: hover)').matches) {
  const lit = $$('.lit'); let e = null;
  const shine = () => { const { clientX: x, clientY: y } = e; e = null; for (const el of lit) { const r = el.getBoundingClientRect(), close = r.width && x > r.left - 260 && x < r.right + 260 && y > r.top - 260 && y < r.bottom + 260; if (close || el.lit) { el.lit = close; el.style.setProperty('--x', close ? `${(x - r.left).toFixed(0)}px` : '-400px'); el.style.setProperty('--y', close ? `${(y - r.top).toFixed(0)}px` : '-400px'); } } };
  addEventListener('pointermove', (now) => { if (!e) requestAnimationFrame(shine); e = now; }, { passive: true });
  if (!calm) for (const area of $$('.pull')) {
    const face = area.firstElementChild, at = [0, 0], speed = [0, 0], to = [0, 0]; let last = 0, busy = false;
    const step = (t) => { const dt = Math.min(.032, (t - last) / 1000); last = t; for (const k of [0, 1]) { speed[k] += ((to[k] - at[k]) * 260 - speed[k] * 32) * dt; at[k] += speed[k] * dt; } face.style.translate = `${at[0].toFixed(2)}px ${at[1].toFixed(2)}px`; busy = Math.abs(to[0] - at[0]) + Math.abs(to[1] - at[1]) + Math.abs(speed[0]) + Math.abs(speed[1]) > .05; if (busy) requestAnimationFrame(step); };
    const aim = (x, y) => { [to[0], to[1]] = [x, y]; if (!busy) { busy = true; last = performance.now(); requestAnimationFrame(step); } }, soft = (v) => clamp(v * .18, -6, 6);
    area.addEventListener('pointermove', (m) => { const r = area.getBoundingClientRect(); aim(soft(m.clientX - r.left - r.width / 2), soft(m.clientY - r.top - r.height / 2)); }); area.addEventListener('pointerleave', () => aim(0, 0));
  }
}

// ---------- 1. the stage: scroll, handle and film are one and the same position ----------
fetch('data/proof.json').then((r) => r.json()).then((data) => {
  const zone = $('.proof'), rail = $('.rail'), grip = $('.grip'), v = $('.scrub video'), R = .06, V = 1 / (1 - R); let d, last, aim = 0, now = 0, busy = false, then = 0;
  /** Film seconds for a share of the original's scroll. It is the ease the film was made with, turned around. */
  const second = (s) => d.start + d.film * (s < V * R / 2 ? Math.sqrt(2 * R * s / V) : s / V + R / 2);
  const setup = () => {
    d = data[narrow.matches ? 'mobile' : 'desktop']; const f = `${v.dataset.src}${narrow.matches ? '-tall' : ''}`; last = V * ((d.cut - d.start) / d.film - R / 2) * d.page;
    v.poster = `${f}.jpg`; [v.width, v.height] = narrow.matches ? [780, 820] : [1836, 558]; if (v.src) { v.src = `${f}.mp4`; v.preload = 'auto'; }
    near(zone, () => { v.src = `${f}.mp4`; v.preload = 'auto'; v.load(); });
  };
  const span = () => zone.offsetHeight - innerHeight, top = () => zone.getBoundingClientRect().top + scrollY;
  const seek = () => { if (v.readyState < 1 || v.seeking) return; const t = Math.min(second(now * last / d.page), v.duration - .05); if (Math.abs(v.currentTime - t) > .012) v.currentTime = t; };
  const paint = () => { grip.style.setProperty('--y', `${(now * (rail.offsetHeight - grip.offsetHeight)).toFixed(1)}px`); rail.setAttribute('aria-valuenow', Math.round(now * 100)); seek(); };
  const step = (t) => { const dt = Math.min(50, t - then || 16); then = t; now = calm ? aim : now + (aim - now) * (1 - Math.exp(-dt / 70)); if (Math.abs(aim - now) < .0004) now = aim; paint(); if (now !== aim || v.seeking) requestAnimationFrame(step); else busy = false; };
  const wake = () => { if (!busy) { busy = true; then = performance.now(); requestAnimationFrame(step); } };
  v.addEventListener('seeked', wake); v.addEventListener('loadeddata', wake);
  drawn.push(() => { const p = clamp((scrollY - top()) / span()); if (p !== aim) { aim = p; wake(); } });
  /** The handle does not move the film. It moves the page, and the page moves everything. */
  const drag = (e) => { const r = rail.getBoundingClientRect(), g = grip.offsetHeight; scrollTo({ top: top() + clamp((e.clientY - r.top - g / 2) / (r.height - g)) * span(), behavior: 'instant' }); };
  rail.addEventListener('pointerdown', (e) => { rail.setPointerCapture(e.pointerId); drag(e); }); rail.addEventListener('pointermove', (e) => { if (rail.hasPointerCapture(e.pointerId)) drag(e); });
  rail.addEventListener('keydown', (e) => { const by = { ArrowDown: .02, ArrowRight: .02, ArrowUp: -.02, ArrowLeft: -.02, PageDown: .12, PageUp: -.12, Home: -1, End: 1 }[e.key]; if (by) { e.preventDefault(); scrollTo({ top: top() + clamp(aim + by) * span(), behavior: 'instant' }); } });
  setup(); narrow.addEventListener('change', () => { setup(); paint(); }); paint(); draw();
});

// ---------- 2. the gallery: every film loads late, plays in view, and can be stopped ----------
const wall = $('.wall'), pairs = $$('.pair', wall), N = pairs.length;
for (const film of $$('.film', wall)) {
  const v = $('video', film), b = $('.play', film), wide = [v.dataset.src, v.width, v.height]; let held = calm, seen = false, resting = false;
  const label = () => { b.textContent = held ? 'Play' : 'Pause'; };
  const run = () => { if (!v.src) return; if (seen && !held && !resting) v.play().catch((e) => { if (e.name === 'NotAllowedError') { held = true; label(); } }); else v.pause(); };
  // On a phone the pair is another film: the phone version, or the original on top of ours.
  const cut = () => { const t = narrow.matches && v.dataset.tall, src = t ? `${t}.mp4` : wide[0]; v.dataset.src = src; if (v.poster) v.poster = src.replace('.mp4', '.jpg'); if (v.dataset.tall) { v.width = t ? 780 : wide[1]; v.height = t ? Number(v.dataset.high) : wide[2]; } if (v.src && !v.src.endsWith(src)) { v.src = src; run(); } };
  cut(); narrow.addEventListener('change', cut); label();
  film.fetch = () => { if (!v.src) { v.poster = v.dataset.src.replace('.mp4', '.jpg'); v.src = v.dataset.src; run(); } }; near(film, film.fetch, '500px 0px'); inside(film, (on) => { seen = on; run(); }, .35);
  b.addEventListener('click', () => { held = !held; label(); run(); });
  film.hold = (on) => { held = on; label(); run(); }; film.rest = (on) => { resting = on; run(); };
}

// The row of pairs. It is a ring: what leaves at the top comes back at the bottom, so it never ends and never jumps.
// On a phone the same row lies on its side and is moved by the thumb.
const ring = (() => {
  const titles = $$('.title'), foot = $('.wall-foot'), said = $('.count', foot), hold = $('.hold', foot), films = pairs.map((p) => $('.film', p)), pictures = films.map((f) => $('video', f)), belt = $('.belt', wall), STAY = 7000;
  const names = pairs.map((p, i) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: p.dataset.name }); b.addEventListener('click', () => go(i)); $('.names').append(b); return b; });
  let at = 0, speed = 0, to = 0, dwell = 0, held = calm, seen = false, over = -1, away = false, busy = false, then = 0, step = 0, on = -1, told = null, enter = calm ? 1 : 0;
  const mark = () => { const i = over >= 0 ? over : mod(Math.round(to), N), here = enter > .42; if (i === on && here === told) return; on = i; told = here; titles.forEach((t, k) => t.classList.toggle('on', here && k === i)); pairs.forEach((p, k) => p.classList.toggle('on', k === i)); names.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); said.textContent = `${i + 1} of ${N}`; };
  const place = () => {
    if (narrow.matches) return;
    pairs.forEach((p, i) => {
      let pos = mod(i - at, N); if (pos > N - 1) pos -= N; const shown = pos > -.999 && pos < 1.999, late = (1 - clamp(enter * 1.5 - Math.max(0, pos) * .5)) ** 3, gone = clamp(-pos);
      p.style.transform = `translateY(${((pos + late * .55) * step).toFixed(2)}px) scale(${(1 - gone * .035).toFixed(4)})`; p.style.opacity = ((1 - gone * .75) * (1 - late)).toFixed(3); p.style.visibility = shown ? 'visible' : 'hidden'; if (p.inert === shown) p.inert = !shown;
      pictures[i].style.transform = `translateY(${clamp((.5 - pos) * 2, -3, 3).toFixed(3)}%)`; if (seen && pos < 2.6) films[i].fetch();
    });
  };
  const loop = (t) => {
    const dt = Math.min(48, t - then || 16) / 1000; then = t; let moving = false;
    // Critically damped: it starts softly, lands softly, and never swings over.
    if (at !== to) { if (calm) at = to; else { const w = 5.2; for (let n = 0; n < 4; n++) { speed += (w * w * (to - at) - 2 * w * speed) * dt / 4; at += speed * dt / 4; } if (Math.abs(to - at) < .0006 && Math.abs(speed) < .002) { at = to; speed = 0; } moving = at !== to; } place(); }
    const waits = held || away || over >= 0 || !seen || document.hidden || foot.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    if (!waits && !moving) { dwell += dt * 1000 / STAY; if (dwell >= 1) { to += 1; dwell = 0; mark(); } films[on].style.setProperty('--dwell', Math.max(0, dwell).toFixed(4)); }
    if (seen && !narrow.matches && (moving || !held)) requestAnimationFrame(loop); else busy = false;
  };
  const wake = () => { if (!busy && !narrow.matches) { busy = true; then = performance.now(); requestAnimationFrame(loop); } };
  const card = () => pairs[1].offsetLeft - pairs[0].offsetLeft, lay = (i, soft) => belt.scrollTo({ left: i * card(), behavior: soft && !calm ? 'smooth' : 'instant' });
  const turn = (by) => { if (narrow.matches) { const i = mod(to + by, N); return lay(i, Math.abs(i - to) < 2); } to = Math.round(to) + by; dwell = 0; over = -1; mark(); films[on].style.setProperty('--dwell', 0); if (!seen) at = to; place(); wake(); };
  /** Straight to one pair. It slides in from next door, so sixteen others do not fly past, and it stays longer because somebody asked for it. */
  const go = (i) => { const pos = mod(i - Math.round(to), N); over = -1; if (pos) { const by = pos > N / 2 ? pos - N : pos; to = Math.round(to) + by; speed = 0; at = to - Math.sign(by); if (Math.abs(by) > 1 && !calm) wall.animate({ opacity: [0, 1] }, { duration: 420, easing: 'ease-out' }); } dwell = -1; mark(); films[i].style.setProperty('--dwell', 0); if (!seen) at = to; place(); wake(); };
  belt.addEventListener('scroll', () => { if (!narrow.matches) return; const i = clamp(Math.round(belt.scrollLeft / card()), 0, N - 1); if (i !== to) { to = at = i; mark(); } films[mod(i + 1, N)].fetch(); }, { passive: true });
  const size = () => { if (narrow.matches) { for (const p of pairs) { p.style.cssText = ''; p.inert = false; } for (const v of pictures) v.style.transform = ''; return; } step = wall.offsetHeight - pairs[0].offsetHeight; place(); wake(); };
  pairs.forEach((p, i) => { p.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && Math.abs(to - at) < .2) { over = i; mark(); } }); p.addEventListener('pointerleave', () => { if (over >= 0) { over = -1; dwell = 0; mark(); } }); p.addEventListener('focusin', () => { if ($('.look', p).matches(':focus-visible')) { over = i; mark(); } }); p.addEventListener('focusout', () => { over = -1; mark(); }); });
  foot.addEventListener('click', (e) => { const b = e.target.closest('.step'); if (b) turn(Number(b.dataset.by)); });
  const label = () => { hold.textContent = held ? 'Play' : 'Pause'; }; label();
  hold.addEventListener('click', () => { held = !held; label(); films.forEach((f) => f.hold(held)); wake(); });
  inside(wall, (yes) => { seen = yes; if (yes) { place(); wake(); } }); new ResizeObserver(size).observe(wall); narrow.addEventListener('change', size);
  if (!calm) drawn.push((y, vh) => { const r = wall.getBoundingClientRect(), p = clamp((vh * 1.02 - r.top) / (vh * .62)); if (p !== enter) { enter = p; mark(); place(); } });
  mark(); size();
  return {
    rest(yes) { away = yes; films.forEach((f) => f.rest(yes)); wake(); },
    /** Puts a pair in the window at once, for coming back from the large view. */
    show(i) { if (narrow.matches) return lay(i); const pos = mod(i - to, N); if (pos > 1) { to += pos; at = to; speed = 0; dwell = 0; } over = -1; mark(); place(); },
  };
})();

// The label that follows the hand over a film.
if (matchMedia('(hover: hover)').matches) for (const film of $$('.film', wall)) {
  const tag = $('.look span', film); let x = 0, y = 0, tx = 0, ty = 0, busy = false;
  const step = () => { x += (tx - x) * .2; y += (ty - y) * .2; tag.style.translate = `calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 50%)`; busy = Math.abs(tx - x) + Math.abs(ty - y) > .3; if (busy) requestAnimationFrame(step); };
  const aim = (e, now) => { const r = film.getBoundingClientRect(); tx = clamp(e.clientX - r.left, 64, r.width - 64); ty = clamp(e.clientY - r.top, 26, r.height - 26); if (now || calm) { x = tx; y = ty; } if (!busy) { busy = true; requestAnimationFrame(step); } };
  film.addEventListener('pointerenter', (e) => aim(e, true)); film.addEventListener('pointermove', (e) => aim(e, false));
}

// ---------- one pair, large. Its address is #compare/name ----------
{
  const box = $('.compare'), table = $('.table', box), screen = $('.screen', box), v = $('video', screen), [first, second] = $$('canvas', screen), wipe = $('.wipe', box), run = $('.run', box), bar = $('.time input', box), track = $('.time label', box), hint = $('.time > p', box), touch = matchMedia('(hover: none)').matches;
  const names = pairs.map((p) => p.dataset.film); let now = 0, mode = 'side', kind = 'wide', held = calm, aim = -1, cut = .5, halves = null, pushed = false, busy = false, sweep = 0;
  const HALF = [[0, 0, .5, 1], [.5, 0, .5, 1]], PHONES = [[8 / 780, 8 / 820, 376 / 780, 804 / 820], [400 / 780, 8 / 820, 376 / 780, 804 / 820]];
  const setCut = (p) => { cut = clamp(p); table.style.setProperty('--cut-at', cut.toFixed(4)); wipe.setAttribute('aria-valuenow', Math.round(cut * 100)); };
  const blit = () => { if (mode !== 'over' || !halves || v.readyState < 2) return; const W = v.videoWidth, H = v.videoHeight; [first, second].forEach((c, k) => { const [x, y, w, h] = halves[k], cw = Math.round(w * W), ch = Math.round(h * H); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } c.getContext('2d').drawImage(v, x * W, y * H, w * W, h * H, 0, 0, cw, ch); }); };
  const tell = () => { const p = v.duration ? (aim >= 0 ? aim : v.currentTime) / v.duration : 0; track.style.setProperty('--at', p.toFixed(4)); if (document.activeElement !== bar) bar.value = Math.round(p * 1000); };
  /** A new place is asked for only when the film has reached the last one, so scrubbing stays smooth. */
  const loop = () => { if (aim >= 0 && v.duration && !v.seeking) { const gap = aim - v.currentTime; if (Math.abs(gap) < .02) aim = -1; else v.currentTime = Math.abs(gap) < .06 || calm ? aim : v.currentTime + gap * .34; } blit(); tell(); if (box.open && (!v.paused || aim >= 0 || v.seeking)) requestAnimationFrame(loop); else busy = false; };
  const wake = () => { if (!busy) { busy = true; requestAnimationFrame(loop); } };
  const label = () => { run.textContent = held ? 'Play' : 'Pause'; };
  const hold = (on) => { held = on; label(); if (on) v.pause(); else { aim = -1; v.play().catch(() => {}); } wake(); };
  const scrub = (sec) => { if (!v.duration) return; if (!held) hold(true); aim = clamp((aim >= 0 ? aim : v.currentTime) + sec, 0, v.duration - .05); wake(); };
  const slide = (group) => { const b = $('[aria-pressed=true]', group), i = $('i', group); if (b && b.offsetWidth) i.style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`; };
  const still = (w) => { if (w.readyState < 2) return ''; const c = Object.assign(document.createElement('canvas'), { width: w.videoWidth, height: w.videoHeight }); c.getContext('2d').drawImage(w, 0, 0); return c.toDataURL('image/jpeg', .8); };
  const layout = () => {
    const p = pairs[now], w = $('video', p), d = $('.duo', p), phones = d.classList.contains('phones'), high = narrow.matches || (kind === 'phone' && phones), W = high ? 780 : 1600, H = high ? Number(w.dataset.high) : Math.round(1600 / w.dataset.ratio), c = parseFloat(d.style.getPropertyValue('--cut')), g = parseFloat(d.style.getPropertyValue('--gap')), stacked = high && !phones;
    halves = !high ? HALF : phones ? PHONES : [[0, 0, 1, c], [0, c + g, 1, 1 - c - g]]; const over = mode === 'over', ratio = over ? halves[0][2] * W / (halves[0][3] * H) : W / H;
    box.classList.toggle('over', over); box.classList.toggle('beside', ratio < 2.3); table.classList.toggle('stacked', stacked && !over); table.style.cssText = `--cut:${c || 0};--gap:${g || 0};--cut-at:${cut}`; box.style.setProperty('--ratio', ratio.toFixed(4));
    $$('[data-mode]', box).forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode)); $$('[data-kind]', box).forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === (high ? 'phone' : 'wide'))); $('.size', box).hidden = !phones; $$('.modes', box).forEach(slide);
    hint.textContent = over ? 'Drag the line' : touch ? 'Drag the picture' : 'Scroll or drag the picture'; blit(); return high;
  };
  const show = (i, from = 0, picture = '') => {
    now = mod(i, N); const p = pairs[now], w = $('video', p), high = layout(), src = high ? `${w.dataset.tall}.mp4` : w.dataset.full;
    $('h2', box).textContent = p.dataset.name; $$('.tag', table).forEach((t, k) => { t.innerHTML = $$('.tag', p)[k].innerHTML; }); const facts = $('.facts', p).cloneNode(true); facts.hidden = false; $('.about', box).replaceChildren(facts);
    v.setAttribute('aria-label', w.getAttribute('aria-label')); v.poster = picture || (high ? `${w.dataset.tall}.jpg` : w.dataset.full.replace('.mp4', '.jpg')); aim = -1; for (const c of [first, second]) c.width = c.width;
    v.src = src; if (from) v.addEventListener('loadedmetadata', () => { v.currentTime = Math.min(from, v.duration - .1); }, { once: true }); label(); if (!held) v.play().catch(() => {}); box.scrollTop = 0; tell(); wake();
  };
  const swing = () => { cancelAnimationFrame(sweep); if (calm) return setCut(.5); const t0 = performance.now(), f = (t) => { const p = clamp((t - t0) / 1100), e = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; setCut(1 - e * .5); if (p < 1) sweep = requestAnimationFrame(f); }; f(t0); };
  /** Lets the small film grow into the large one, and back, where the browser can. */
  const morph = (a, z, change) => { if (!document.startViewTransition || calm || narrow.matches || !a) return change(); a.style.viewTransitionName = 'pair'; const t = document.startViewTransition(() => { a.style.viewTransitionName = ''; change(); const to = z(); if (to) to.style.viewTransitionName = 'pair'; }); for (const p of [t.ready, t.updateCallbackDone]) p.catch(() => {}); t.finished.catch(() => {}).then(() => { const to = z(); if (to) to.style.viewTransitionName = ''; }); };
  const open = (i, from) => { mode = 'side'; kind = 'wide'; held = calm; setCut(.5); const w = $('video', pairs[i]), film = from ? $('.film', pairs[i]) : null; morph(film, () => screen, () => { box.showModal(); box.focus({ preventScroll: true }); show(i, w.currentTime, from ? still(w) : ''); ring.rest(true); }); };
  const shut = () => { if (!box.open) return; ring.show(now); if (narrow.matches) wall.scrollIntoView({ block: 'center', behavior: 'instant' }); morph(screen, () => $('.film', pairs[now]), () => box.close()); };
  // The address is the truth: a click changes it, and the back button and a shared link work the same way.
  const route = () => { const i = names.indexOf(location.hash.match(/^#compare\/(\w+)$/)?.[1]); if (i < 0) shut(); else if (!box.open) open(i, false); else if (i !== now) show(i); };
  const leave = () => { if (pushed) { pushed = false; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); shut(); } };
  const go = (by) => { const i = mod(now + by, N); history.replaceState(null, '', `#compare/${names[i]}`); show(i); };
  history.scrollRestoration = 'auto'; addEventListener('popstate', route);
  pairs.forEach((p, i) => $('.look', p).addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); history.pushState(null, '', `#compare/${names[i]}`); pushed = true; open(i, true); }));
  box.addEventListener('close', () => { v.pause(); v.removeAttribute('src'); v.load(); busy = false; ring.rest(false); $('.look', pairs[now]).focus({ preventScroll: true }); });
  box.addEventListener('cancel', (e) => { e.preventDefault(); leave(); }); $('.compare-close', box).addEventListener('click', leave);
  box.addEventListener('click', (e) => { const s = e.target.closest('.step'), m = e.target.closest('[data-mode]'), k = e.target.closest('[data-kind]'); if (s) go(Number(s.dataset.by)); if (m && m.dataset.mode !== mode) { mode = m.dataset.mode; layout(); if (mode === 'over') swing(); wake(); } if (k && k.dataset.kind !== kind) { kind = k.dataset.kind; show(now, 0); } });
  run.addEventListener('click', () => hold(!held));
  v.addEventListener('playing', wake); v.addEventListener('seeked', wake); v.addEventListener('loadeddata', wake);
  bar.addEventListener('input', () => { if (!held) hold(true); aim = bar.value / 1000 * (v.duration || 0); wake(); });
  screen.addEventListener('wheel', (e) => { e.preventDefault(); scrub(e.deltaY * (e.deltaMode ? 16 : 1) / 260); }, { passive: false });
  // One hand on the picture: across moves the line, up and down moves both pages, a tap stops and starts.
  let grab = null;
  screen.addEventListener('pointerdown', (e) => { if (e.button) return; screen.setPointerCapture(e.pointerId); grab = { y: e.clientY, x: e.clientX, far: false }; if (mode === 'over') { cancelAnimationFrame(sweep); } });
  screen.addEventListener('pointermove', (e) => { if (!grab) return; const dy = e.clientY - grab.y, dx = e.clientX - grab.x; if (!grab.far && Math.abs(dy) + Math.abs(dx) < 5) return; grab.far = true; if (mode === 'over') { const r = screen.getBoundingClientRect(); setCut((e.clientX - r.left) / r.width); } else { scrub(-dy / 42); grab.y = e.clientY; } });
  const drop = (e) => { if (grab && !grab.far && e.type === 'pointerup') { if (mode === 'over') { const r = screen.getBoundingClientRect(); setCut((e.clientX - r.left) / r.width); } else hold(!held); } grab = null; }; screen.addEventListener('pointerup', drop); screen.addEventListener('pointercancel', drop);
  wipe.addEventListener('keydown', (e) => { const by = { ArrowRight: .04, ArrowLeft: -.04, Home: -1, End: 1 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); cancelAnimationFrame(sweep); setCut(cut + by); } });
  document.addEventListener('keydown', (e) => { if (!box.open || e.target === bar) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); go(by); } if (e.key === ' ' && !e.target.closest('button, a, input')) { e.preventDefault(); hold(!held); } });
  narrow.addEventListener('change', () => { if (box.open) show(now); }); addEventListener('resize', () => { if (box.open) $$('.modes', box).forEach(slide); });
  route();
}
draw();
