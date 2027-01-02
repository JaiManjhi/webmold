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
    else if (kind === 'open') add(el, 1, .36, set); else if (kind === 'line') add(el, .98, .6, set); else if (kind === 'part') { const late = $$('.lines [data-in=part]').indexOf(el) % 2 * .07; add(el, 1.02 - late, .86 - late, set); } else add(el, .98, .74, set);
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

/** This film is the heaviest thing on the page. It waits until the moving row above it is playing, or until somebody scrolls. */
const first = (act) => {
  let ready = 0; const go = () => { removeEventListener('scroll', go); document.removeEventListener('canplaythrough', count, true); clearTimeout(late); act(); }, count = () => { if (++ready > 2) go(); }, late = setTimeout(() => { if (calm || navigator.connection?.saveData) go(); }, 3000);
  if (scrollY > 40) return go(); addEventListener('scroll', go, { passive: true }); document.addEventListener('canplaythrough', count, true);
};

// ---------- 1. the stage: scroll, handle and film are one and the same position ----------
fetch('data/proof.json').then((r) => r.json()).then((data) => {
  const zone = $('.proof'), rail = $('.rail'), grip = $('.grip'), v = $('.scrub video'), R = .06, V = 1 / (1 - R); let d, last, aim = 0, now = 0, busy = false, then = 0;
  /** Film seconds for a share of the original's scroll. It is the ease the film was made with, turned around. */
  const second = (s) => d.start + d.film * (s < V * R / 2 ? Math.sqrt(2 * R * s / V) : s / V + R / 2);
  const setup = () => {
    d = data[narrow.matches ? 'mobile' : 'desktop']; const f = `${v.dataset.src}${narrow.matches ? '-tall' : ''}`; last = V * ((d.cut - d.start) / d.film - R / 2) * d.page;
    v.poster = `${f}.jpg`; [v.width, v.height] = narrow.matches ? [780, 820] : [1836, 558]; if (v.src) { v.src = `${f}.mp4`; v.preload = 'auto'; }
    near(zone, () => first(() => { if (!v.src) { v.src = `${f}.mp4`; v.preload = 'auto'; v.load(); } }));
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

// ---------- 2. the showcase: every pair lies open. The films load late and play while they are in view ----------
const pairs = $$('.pair'), N = pairs.length, reels = [], holds = $$('.hold'); let stopped = calm || !!navigator.connection?.saveData, large = false;
const reel = (film) => {
  const v = $('video', film); let seen = false;
  const me = {
    run() { if (!v.src) return; if (seen && !stopped && !large) v.play().catch((e) => { if (e.name === 'NotAllowedError') halt(true); }); else v.pause(); },
    fetch() { if (!v.src) { v.poster = v.dataset.src.replace('.mp4', '.jpg'); v.src = v.dataset.src; me.run(); } },
    see(on) { if (on !== seen) { seen = on; if (on) me.fetch(); me.run(); } },
  };
  reels.push(me); return me;
};
const halt = (on) => { stopped = on; for (const r of reels) r.run(); for (const b of holds) b.textContent = on ? 'Play films' : 'Pause films'; belt.wake(); };
for (const p of pairs) { const film = $('.film', p), me = reel(film); near(film, me.fetch, '500px 0px'); inside(film, me.see, .3); }

// The moving row on the first screen. It is a ring: what leaves on the left comes back on the right.
// It drifts by itself, stops under the pointer, can be thrown by hand, and gets a push from the scroll.
const belt = (() => {
  const box = $('.belt'), track = $('.track', box), DRIFT = 54;
  const order = 'slather bilge largelyair ombra oddglove humhaw tamsin hammer woolly mawkin ostrel gallcomb noctave fairhand pfft twain lamella'.split(' '), place = (p) => (order.indexOf(p.dataset.film) + 99) % 99;
  const tiles = [...pairs].sort((a, b) => place(a) - place(b)).map((p) => {
    const t = document.createElement('div'), film = $('.film', p).cloneNode(true); t.className = 'tile'; film.classList.remove('lit'); film.removeAttribute('data-in'); film.removeAttribute('style');
    t.append(film, ...$$('.tag', p).map((g) => g.cloneNode(true))); for (const a of $$('.tag a', t)) a.replaceWith(a.textContent);
    const look = $('.look', t); look.tabIndex = -1; look.draggable = false; track.append(t); return { t, film, me: reel(film), turn: null };
  });
  let x = 0, v = calm ? 0 : DRIFT, per = 0, wide = 0, seen = false, over = false, busy = false, then = 0, grab = null, thrown = false, was = scrollY;
  const rests = () => stopped || over || large;
  const lay = (fresh) => {
    track.style.transform = `translate3d(${(-x).toFixed(2)}px, 0, 0)`;
    tiles.forEach((o, i) => {
      const turn = Math.ceil((x - 1.5 * per - i * per) / (per * N)), home = (i + turn * N) * per, at = home - x; if (fresh || turn !== o.turn) { o.turn = turn; o.t.style.transform = `translateX(${home}px)`; }
      if (seen && at < wide + per) o.me.fetch(); o.me.see(seen && at < wide - 8 && at + per > 30);
    });
  };
  const loop = (t) => {
    const dt = clamp(t - then || 16, 0, 48) / 1000; then = t;
    if (!grab?.on) { const to = rests() ? 0 : DRIFT; v = to + (v - to) * Math.exp(-dt / (over && Math.abs(v) < 130 ? .16 : .5)); if (!to && Math.abs(v) < .6) v = 0; x += v * dt; }
    lay(); if (seen && !document.hidden && (v || grab?.on)) requestAnimationFrame(loop); else busy = false;
  };
  const wake = () => { if (!busy && seen && !document.hidden && (!rests() || v || grab?.on)) { busy = true; then = performance.now(); requestAnimationFrame(loop); } };
  const size = () => { const old = per, w = tiles[0].t.offsetWidth; if (!w) return; per = w + clamp(innerWidth * .015, 14, 26); wide = box.clientWidth; x = old ? x / old * per : -parseFloat(getComputedStyle($('.hero')).paddingLeft); lay(true); };
  box.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') { over = !!e.target.closest('.film'); wake(); } }); box.addEventListener('pointerleave', () => { over = false; wake(); });
  box.addEventListener('pointerdown', (e) => { thrown = false; if (!e.button) grab = { id: e.pointerId, from: e.clientX, at: x, t: e.timeStamp, on: false }; });
  box.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return; const dx = e.clientX - grab.from; if (!grab.on) { if (Math.abs(dx) < 6) return; grab.on = thrown = true; box.setPointerCapture(e.pointerId); box.classList.add('held'); v = 0; }
    const dt = Math.max(1, e.timeStamp - grab.t) / 1000, to = grab.at - dx; v += ((to - x) / dt - v) * .5; x = to; grab.t = e.timeStamp; wake();
  });
  const drop = (e) => { if (!grab) return; if (grab.on) { v = e.timeStamp - grab.t > 90 || calm ? 0 : clamp(v, -2600, 2600); box.classList.remove('held'); } grab = null; wake(); }; box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  box.addEventListener('click', (e) => { if (thrown) { e.preventDefault(); e.stopPropagation(); } }, true); box.addEventListener('dragstart', (e) => e.preventDefault());
  box.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); x += e.deltaX; lay(); } }, { passive: false });
  inside(box, (on) => { seen = on; lay(); wake(); }); document.addEventListener('visibilitychange', wake); new ResizeObserver(size).observe(box);
  if (!calm) drawn.push((y) => { const by = y - was; was = y; if (seen && !rests() && !grab) { v = clamp(v + by * 2.4, -900, 900); wake(); } });
  size(); return { box, tiles, wake };
})();
for (const b of holds) b.addEventListener('click', () => halt(!stopped)); if (stopped) halt(true);

// The label that follows the hand over a film.
if (matchMedia('(hover: hover)').matches) for (const film of $$('.film')) {
  const tag = $('.look span', film); let x = 0, y = 0, tx = 0, ty = 0, busy = false;
  const step = () => { x += (tx - x) * .2; y += (ty - y) * .2; tag.style.translate = `calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 50%)`; busy = Math.abs(tx - x) + Math.abs(ty - y) > .3; if (busy) requestAnimationFrame(step); };
  const aim = (e, now) => { const r = film.getBoundingClientRect(); tx = clamp(e.clientX - r.left, 64, r.width - 64); ty = clamp(e.clientY - r.top, 26, r.height - 26); if (now || calm) { x = tx; y = ty; } if (!busy) { busy = true; requestAnimationFrame(step); } };
  film.addEventListener('pointerenter', (e) => aim(e, true)); film.addEventListener('pointermove', (e) => aim(e, false));
}

// ---------- one pair, large. Its address is #compare/name ----------
{
  const box = $('.compare'), table = $('.table', box), screen = $('.screen', box), v = $('video', screen), [first, second] = $$('canvas', screen), wipe = $('.wipe', box), run = $('.run', box), bar = $('.time input', box), track = $('.time label', box), hint = $('.time > p', box), touch = matchMedia('(hover: none)').matches;
  const names = pairs.map((p) => p.dataset.film); let now = 0, source = null, mode = 'side', kind = 'wide', held = calm, aim = -1, cut = .5, halves = null, pushed = false, busy = false, sweep = 0;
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
  /** The small films are short cuts of the whole ones, so the large one goes on at the same moment. On a phone it is another film. */
  const since = (w) => narrow.matches ? 0 : w.currentTime + Number(w.dataset.from);
  const rest = (on) => { large = on; for (const r of reels) r.run(); belt.wake(); };
  const open = (i, film) => { mode = 'side'; kind = 'wide'; held = calm; source = film; setCut(.5); const w = $('video', film ?? pairs[i]); morph(film, () => screen, () => { box.showModal(); box.focus({ preventScroll: true }); show(i, film ? since(w) : 0, film && !narrow.matches ? still(w) : ''); rest(true); }); };
  const inRow = () => !!source && belt.box.contains(source), home = () => { if (inRow()) return $('.look', source).hash === `#compare/${names[now]}` ? source : null; return $('.film', pairs[now]); };
  const shut = () => { if (!box.open) return; if (!inRow()) { const r = $('.film', pairs[now]).getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 40) pairs[now].scrollIntoView({ block: 'center', behavior: 'instant' }); } morph(screen, home, () => box.close()); };
  // While it is open the browser may not put the page back where it was: it goes to the pair that was looked at last.
  // The address is the truth: a click changes it, and the back button and a shared link work the same way.
  const route = () => { const i = names.indexOf(location.hash.match(/^#compare\/(\w+)$/)?.[1]); if (i < 0) shut(); else if (!box.open) open(i, null); else if (i !== now) show(i); };
  const leave = () => { if (pushed) { pushed = false; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); shut(); } };
  const go = (by) => { const i = mod(now + by, N); history.replaceState(null, '', `#compare/${names[i]}`); show(i); };
  history.scrollRestoration = 'auto'; addEventListener('popstate', route);
  for (const film of $$('.film')) $('.look', film).addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); const name = e.currentTarget.hash; history.scrollRestoration = 'manual'; history.pushState(null, '', name); pushed = true; open(names.indexOf(name.slice(9)), film); });
  box.addEventListener('close', () => { v.pause(); v.removeAttribute('src'); v.load(); busy = false; rest(false); history.scrollRestoration = 'auto'; if (!inRow()) $('.look', pairs[now]).focus({ preventScroll: true }); });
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
