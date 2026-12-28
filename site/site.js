// WebMold landing page. No libraries. The scroll position drives everything that is tied to it, in one place, once a frame.
const $ = (s, from = document) => from.querySelector(s), all = (s, from = document) => [...from.querySelectorAll(s)];
const clamp = v => Math.max(0, Math.min(1, v)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = matchMedia('(max-width: 767px)');
const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), get = name => fetch(`data/${name}.json`).then(r => r.json());
const drawn = []; /** Functions that want to know the scroll position. */
let waiting = false; const draw = () => { waiting = false; for (const f of drawn) f(scrollY, innerHeight); }, ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);

// ---------- copy, links, arrival ----------
document.addEventListener('click', async e => {
  const button = e.target.closest('[data-copy]'); if (button) {
    const label = $('span', button) ?? button, before = button.dataset.word ??= label.textContent;
    const ok = await navigator.clipboard.writeText(button.dataset.copy).then(() => true, () => false);
    label.textContent = ok ? 'Copied' : 'Press Ctrl C'; $('.said').textContent = ok ? `Copied: ${button.dataset.copy}` : ''; button.classList.add('done'); clearTimeout(button.timer); button.timer = setTimeout(() => { label.textContent = before; button.classList.remove('done'); }, 1600); return;
  }
  const link = e.target.closest('a[href^="#"]'), goal = link && $(link.hash); if (!goal) return;
  e.preventDefault(); goal.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); history.replaceState(null, '', link.hash); if (link.matches('.skip')) { goal.tabIndex = -1; goal.focus({ preventScroll: true }); }
});
const arrive = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { e.target.classList.add('in'); arrive.unobserve(e.target); } }, { rootMargin: '0px 0px -14% 0px' });
const watch = () => all('.rise:not(.in)').forEach(e => arrive.observe(e));

// ---------- header, film, drifting panels ----------
const bar = $('.bar'), film = $('.film'), tabs = all('.bar nav a').map(a => [a, $(a.hash)]);
drawn.push((y, vh) => { bar.classList.toggle('folded', y > 80); for (const [a, s] of tabs) { const r = s.getBoundingClientRect(); a.classList.toggle('here', r.top < vh * .4 && r.bottom > vh * .4); } });
/** Moves `el` from `far` px below its place to its place while its top crosses the screen from `from` to `to`. */
const place = el => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
const drifts = [...all('.drift').map(el => ({ el, far: 70, from: 1, to: .3 })), ...all('.phones figure').map((el, i) => ({ el, far: [120, 260][i], from: 1, to: .1, on: $('.pair') }))];
if (!calm) drawn.push((y, vh) => {
  if (!small.matches) film.style.transform = `scale(${(.92 + .08 * clamp(y / 420)).toFixed(4)})`; else film.style.transform = '';
  for (const { el, far, from, to, on } of drifts) { const top = place(on ?? el) - y, p = clamp((from * vh - top) / ((from - to) * vh)); el.style.transform = `translateY(${((1 - p) * far * (small.matches ? .5 : 1)).toFixed(1)}px)`; }
});
const video = $('.film video'), toggle = $('#film-toggle'); let held = calm; const label = () => { toggle.textContent = held ? 'Play' : 'Pause'; }; label();
new IntersectionObserver(([e]) => { if (e.isIntersecting && !held) video.play().catch(() => { held = true; label(); }); else video.pause(); }, { threshold: .2 }).observe(video);
/** On a phone the two halves of the film stand below each other: the video shows the left one, this canvas the right one. */
const right = $('.film canvas'), half = right.getContext('2d'); function halve() { if (small.matches) half.drawImage(video, 938, 0, 926, 578, 0, 0, 926, 578); video.requestVideoFrameCallback(halve); } video.requestVideoFrameCallback?.(halve);
toggle.addEventListener('click', () => { held = !held; label(); if (held) video.pause(); else video.play(); });

// ---------- the live pair ----------
/** What moves on the phone version of Corvane, where on its page, and how far Ostrel is off. The numbers are the check's own. */
const PARTS = [['M1', 'The header stays', 0, 1, 0], ['M6', 'The opening holds still', 0, .24, 0], ['M8', 'The dial turns', 0, .24, .7], ['3D', 'The heart, and the tool', 0, .873, 'not scored'], ['M16', 'The first note hands over', .07, .11, .6], ['M17', 'The second note hands over', .15, .19, .3], ['M9', 'Side lines grow down', .288, .464, 2.4], ['M10', 'Side lines grow up', .288, .464, 0], ['M7', 'The drawing holds still', .553, .873, 0], ['M11', 'Four status bars, M11 to M14', .906, 1, 'other data']];
/** Both pages have the same scenes, but Ostrel's tool is taller than the heart, so its page is a little longer. The scroll goes from scene to scene, so both are always at the same one. */
const stops = new Map(), measure = f => { const w = f.contentWindow, d = f.contentDocument, end = d ? d.documentElement.scrollHeight - w.innerHeight : 0; stops.delete(f); if (end > 0) stops.set(f, [0, ...all('main > section + section, .process', d).map(e => Math.min(end, e.getBoundingClientRect().top + w.scrollY)), end]); };
const across = (from, to, y) => { const i = Math.max(0, from.findIndex((v, k) => y <= from[k + 1])), long = from[i + 1] - from[i]; return to[i] + (long ? (y - from[i]) / long : 0) * (to[i + 1] - to[i]); };
const pair = $('.pair'), list = $('.scenes'), frames = all('.phone iframe'); list.innerHTML = PARTS.map(([id, name, , , off]) => `<li data-part="A line of the list lights up"><code>${id}</code><span>${name}</span><i>${off.toFixed ? `${off.toFixed(1)}%` : off}</i></li>`).join('');
const size = () => { const wide = document.documentElement.clientWidth; $('.phones').style.setProperty('--scale', small.matches ? ((wide - 66) / 2 / 390).toFixed(4) : Math.min(.8, (innerHeight - 170) / 844, wide * .52 / 806).toFixed(4)); }; size(); addEventListener('resize', size);
drawn.push((y, vh) => {
  const r = pair.getBoundingClientRect(); if (r.top > vh || r.bottom < 0) return; const p = clamp(-r.top / (r.height - vh));
  const lead = stops.get(frames[0]); for (const f of frames) { const own = stops.get(f); if (own) f.contentWindow.scrollTo(0, lead ? across(lead, own, p * lead.at(-1)) : p * own.at(-1)); }
  const now = PARTS.map(([, , a, b]) => p >= a && p <= b), last = now.lastIndexOf(true); all('li', list).forEach((li, i) => li.classList.toggle('now', small.matches ? i === last : now[i]));
});
/** The pages show every scene to the graphics chip once while they load, and scroll back. After that they take the place the visitor is at. */
frames.forEach(f => f.addEventListener('load', () => { const page = f.contentDocument?.documentElement, ready = () => { measure(f); ask(); }; ready(); if (page) new MutationObserver(ready).observe(page, { attributes: true, attributeFilter: ['class'] }); }));
addEventListener('resize', () => { frames.forEach(measure); ask(); });

// ---------- the scan of this page ----------
const STATE = { good: ['good', 'Proven ≤5%'], open: ['open', 'Not proven'], later: ['', 'Not scored'], never: ['never', 'Unmoldable'] };
function report(scan) {
  const home = $('.report'), view = scan.views[small.matches ? 'mobile' : 'desktop'], bars = view.lanes.flatMap(l => l.bars), number = n => Math.round(n).toLocaleString('en-US'); let chosen, points, away = 0;
  const count = tone => bars.filter(b => b.tone === tone).length, key = ['good', 'later', 'never', ...(count('open') ? ['open'] : [])].map(t => `<span><i class="chip ${STATE[t][0]}"></i><b>${count(t)}</b>${STATE[t][1]}</span>`).join('') + (view.odd ? `<span><i class="chip open"></i><b>${view.odd}</b>Unexplained</span>` : '');
  home.innerHTML = `<div class="key">${key}<span>${small.matches ? 'Phone' : 'Desktop'} size, scanned ${scan.date}</span></div><div class="lanes">${view.lanes.map((l, i) => `<div class="lane"><span>${l.label}</span><div class="track" style="--deep:${l.deep}">${l.bars.map(b => `<button class="scene ${b.tone} ${/later|never/.test(b.tone) ? 'note' : ''}" data-n="${bars.indexOf(b)}" style="left:${b.from * 100}%;width:${(b.to - b.from) * 100}%;--row:${b.row}" aria-label="${safe(b.name)}"></button>`).join('')}</div></div>`).join('')}<div class="lane feet"><span>Scroll</span><div><b>0</b><b>${number(view.end)} px</b></div></div><div class="you" aria-hidden="true"><i data-part="The orange line, which is you"></i></div></div>
    <div class="curve"><div class="plot"><svg viewBox="0 0 1000 250" preserveAspectRatio="none" aria-hidden="true"></svg><i class="dot"></i><div class="read"><span></span><b></b><span></span></div></div><div class="facts" aria-live="polite"></div></div>`;
  const plot = $('.plot', home), svg = $('svg', plot), dot = $('.dot', plot), read = all('.read > *', plot), you = $('.you i', home);
  const X = v => (v - chosen.domain[0]) / (chosen.domain[1] - chosen.domain[0]) * 1000, Y = v => 236 - (v - lo) / (hi - lo) * 222, path = pts => 'M' + pts.map(([a, b]) => `${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join('L'); let lo = 0, hi = 1;
  const value = at => { const i = points.findIndex(p => p[0] >= at); if (i < 0) return points.at(-1)[1]; if (!i) return points[0][1]; const [a, b] = [points[i - 1], points[i]]; return a[1] + (b[1] - a[1]) * ((at - a[0]) / (b[0] - a[0] || 1)); };
  /** Puts the dot on the curve and says where it is. */
  function point(at) { if (!points || at < chosen.domain[0] || at > chosen.domain[1]) { dot.style.opacity = 0; read[1].textContent = ''; return; } const v = value(at), box = svg.getBoundingClientRect(), out = plot.getBoundingClientRect(); dot.style.opacity = 1; dot.style.transform = `translate(${(box.left - out.left + X(at) / 1000 * box.width).toFixed(1)}px,${(box.top - out.top + Y(v) / 250 * box.height).toFixed(1)}px)`; read[1].textContent = `${chosen.time ? `${number(at)} ms` : `scroll ${number(at)} px`}, ${chosen.fixed ? (v > .001 ? 'on screen' : 'gone') : `${Math.round(v * 100)}% there`}`; }
  /** A curve that plays on time runs once, at its real speed. */
  function run() { cancelAnimationFrame(away); if (!chosen.time || calm) return; const from = performance.now(), step = t => { point(Math.min(chosen.domain[1], t - from)); if (t - from < chosen.domain[1]) away = requestAnimationFrame(step); }; away = requestAnimationFrame(step); }
  function choose(b) {
    if (b === chosen) return; chosen = b; points = b.lines?.[0]; all('.scene', home).forEach(s => s.classList.toggle('on', bars[s.dataset.n] === b)); const values = (b.lines ?? []).flat().map(p => p[1]); lo = Math.min(0, ...values); hi = Math.max(1, ...values);
    svg.innerHTML = `<path class="grid" d="M0 14H1000M0 125H1000M0 236H1000"/>${points ? `<path class="limit" d="${path(points.map(([a, v]) => [a, v + .05]))}L${path(points.map(([a, v]) => [a, v - .05]).reverse()).slice(1)}Z"/>` : ''}${(b.lines ?? []).map((l, i) => `<path class="way ${['', 'second', 'third'][Math.min(2, i)]}" d="${path(l)}"/>`).join('')}`;
    read[0].textContent = b.ends?.[0] ?? ''; read[2].textContent = b.ends?.[1] ?? ''; const [chip, word] = STATE[b.tone];
    $('.facts', home).innerHTML = `<h3>${safe(b.name)}</h3><p>${safe(b.title)}.</p>${b.when ? `<p>${safe(b.when)}.</p>` : ''}${b.facts.map(f => `<p>${safe(f)}</p>`).join('')}<p class="state"><i class="chip ${chip}"></i>${word}</p>`; point(chosen.time ? -1 : scrollY); run();
  }
  const pick = e => { const s = e.target.closest?.('.scene'); if (s) choose(bars[s.dataset.n]); }; for (const kind of ['pointerover', 'focusin', 'click']) home.addEventListener(kind, pick);
  svg.addEventListener('pointermove', e => { cancelAnimationFrame(away); const r = svg.getBoundingClientRect(); if (points) point(chosen.domain[0] + (e.clientX - r.left) / r.width * (chosen.domain[1] - chosen.domain[0])); }); svg.addEventListener('pointerleave', () => { if (chosen.time) run(); else point(scrollY); });
  drawn.push((y, vh) => { you.style.setProperty('--at', clamp(y / (document.documentElement.scrollHeight - vh)).toFixed(4)); if (!chosen.time && !svg.matches(':hover')) point(y); });
  choose(bars.find(b => b.name.startsWith(scan.first)) ?? bars[0]); ask();
}
get('page').then(report).catch(() => {});

// ---------- the four commands ----------
get('runs').then(runs => {
  const list = $('.desk .list'), screen = $('.screen'), tint = line => safe(line).replace(/^ok\b/, '<b class="ok">ok</b>').replace(/^(FAIL|!)/, '<b class="no">$1</b>').replace(/^(\d+ of \d+ |Motion |Craft |Interactions ).*$/, '<b>$&</b>');
  list.innerHTML = runs.map((r, i) => `<div class="row"><button role="tab" id="tab-${i}"><code>npx <b>${safe(r.command)}</b></code><small>${safe(r.what)}</small></button><button class="copy" data-copy="npx ${safe(r.command)}" aria-label="Copy npx ${safe(r.command)}"><span>Copy</span></button></div>`).join('');
  const rows = all('.row', list), show = n => { rows.forEach((r, i) => { r.classList.toggle('on', i === n); const t = $('[role=tab]', r); t.ariaSelected = i === n; t.tabIndex = i === n ? 0 : -1; }); screen.setAttribute('aria-labelledby', `tab-${n}`); screen.innerHTML = `<pre>${runs[n][small.matches ? 'narrow' : 'output'].map((l, i) => `<span style="--n:${i}">${i ? tint(l) : `<b>${safe(l)}</b>`}</span>`).join('')}</pre>`; };
  rows.forEach((r, i) => $('[role=tab]', r).addEventListener('click', () => show(i)));
  list.addEventListener('keydown', e => { const go = { ArrowDown: 1, ArrowUp: -1 }[e.key], n = rows.findIndex(r => r.classList.contains('on')); if (!go) return; e.preventDefault(); const next = (n + go + rows.length) % rows.length; show(next); $('[role=tab]', rows[next]).focus(); }); show(1);
}).catch(() => {});

// ---------- the numbers: one tick for every scene or test ----------
const COUNTS = [
  { big: '160', of: '/161', yes: 160, all: 161, text: '<b>Automatic tests passed in the last full run.</b> They try WebMold on pages we wrote ourselves, where we know the right answer. The one that failed times an opening fold, and is 30 milliseconds off now and then.' },
  { big: '89', of: '%', yes: 281, all: 315, text: '<b>281 of 315 moving parts proven</b> on the 14 sites we practiced on. Good, but we had seen them before.' },
  { big: '65', of: '%', yes: 37, all: 57, text: '<b>37 of 57 proven</b> on the last five sites it had never seen. Expect this one, not the one above.' },
  { big: '3', of: '', yes: 0, all: 3, text: '<b>Three moving parts were missed without a warning</b> on those five sites: one small button, counted at both sizes, and the arrow bar of a gallery. We look for these first, because a tool that is wrong and quiet is worse than one that is wrong.' },
];
$('.rows').innerHTML = COUNTS.map(({ big, of, yes, all: total, text }) => {
  const across = small.matches ? 45 : 63, W = 11, H = 23, ticks = Array.from({ length: total }, (_, i) => `<rect class="${i < yes ? 'yes' : yes ? 'no-mark' : 'lost'}" x="${i % across * W + 1}" y="${Math.floor(i / across) * H + 1}" width="5" height="16" rx="1.5"/>`).join('');
  return `<div class="count"><p class="big rise" data-part="A number rises">${big}${of ? `<small>${of}</small>` : ''}</p><div class="rise" data-part="Its ticks rise" style="--i:1"><svg viewBox="0 0 ${across * W - 4} ${Math.ceil(total / across) * H - 5}" role="img" aria-label="${yes} of ${total}">${ticks}</svg><p>${text}</p></div></div>`;
}).join('');

watch(); draw();
