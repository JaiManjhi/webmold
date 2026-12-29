// The WebMold site. No libraries. One scroll position goes in, and every number on the page comes from a real file or a live page.
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(max-width: 600px)');
const safe = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), get = (name) => fetch(`data/${name}.json`).then((r) => r.json()), count = (n) => Math.round(n).toLocaleString('en-US');
const root = document.documentElement, frame = () => new Promise(requestAnimationFrame);

// ---------- one scroll listener for everything ----------
const drawn = []; let waiting = false;
const draw = () => { waiting = false; for (const f of drawn) f(scrollY, innerHeight); }, ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);

// ---------- copy ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const word = $('.roll span + span', b), ok = await navigator.clipboard.writeText(b.dataset.copy).then(() => true, () => false);
  word.textContent = ok ? 'Copied' : 'Press Ctrl C'; $('.said').textContent = ok ? `Copied: ${b.dataset.copy}` : 'Could not copy';
  b.classList.add('done'); clearTimeout(b.timer); b.timer = setTimeout(() => b.classList.remove('done'), 1500);
});

// ---------- tabs: arrow keys and a line that slides under the open one ----------
function tabs(list, open, keys = ['ArrowRight', 'ArrowLeft']) {
  const all = $$('[role=tab]', list), mark = $(':scope > i', list); let now = all.find((t) => t.ariaSelected === 'true') ?? all[0];
  const place = () => { if (mark) mark.style.transform = `translateX(${now.offsetLeft}px) scaleX(${now.offsetWidth / 100})`; };
  const show = (t, quiet) => { now = t; for (const o of all) { o.ariaSelected = String(o === t); o.setAttribute('aria-selected', o === t); o.tabIndex = o === t ? 0 : -1; } place(); if (!quiet) open(all.indexOf(t)); };
  list.addEventListener('click', (e) => { const t = e.target.closest('[role=tab]'); if (t && t !== now) show(t); });
  list.addEventListener('keydown', (e) => { const step = keys.indexOf(e.key); if (step < 0) return; e.preventDefault(); const t = all[(all.indexOf(now) + (step ? -1 : 1) + all.length) % all.length]; show(t); t.focus(); });
  show(now, true); document.fonts.ready.then(place); new ResizeObserver(place).observe(list); setTimeout(() => list.classList.add('live'), 100);
  return (i) => show(all[i]);
}

// ---------- the phone menu ----------
const menu = $('.menu'); $$('nav a', menu).forEach((a, i) => a.style.setProperty('--n', i));
$('.menu-open').addEventListener('click', () => menu.showModal());
menu.addEventListener('click', (e) => { if (e.target.closest('a, .menu-close')) menu.close(); });
matchMedia('(min-width: 901px)').addEventListener('change', () => menu.close());

// ---------- the header and the ruler ----------
const links = $$('.bar nav a').map((a) => [a, $(a.hash)]);
drawn.push((y, vh) => { for (const [a, s] of links) { const r = s.getBoundingClientRect(); a.classList.toggle('here', r.top < vh * .4 && r.bottom > vh * .4); } });
const ruler = $('.ruler'), reading = $('.ruler-now b'); let marks = 0;
new ResizeObserver(() => { const n = Math.floor(root.scrollHeight / 500); if (n === marks || !ruler.offsetWidth) return; $$('span', ruler).forEach((s) => s.remove()); marks = n; for (let k = 1; k < n; k++) ruler.insertAdjacentHTML('beforeend', `<span style="top:${k * 500}px">${k * 500}</span>`); }).observe(document.body);
drawn.push((y, vh) => { if (ruler.offsetWidth) reading.textContent = Math.round(y + vh / 2); });

// ---------- real pages behind glass ----------
/** Desktop pages are 1440 by 900, phone pages 390 by 844, scaled to the glass they sit in. */
const fit = () => { const [w, h] = phone.matches ? [390, 844] : [1440, 900]; for (const g of $$('.glass')) { if (!$('iframe', g)) continue; g.style.setProperty('--fw', `${w}px`); g.style.setProperty('--fh', `${h}px`); g.style.setProperty('--k', g.clientWidth / w); } };
const load = (f) => new Promise((done) => { f.addEventListener('load', async () => { await f.contentDocument.fonts.ready.catch(() => {}); await frame(); await frame(); done(f); }, { once: true }); f.src = f.dataset.src ?? f.dataset.late; });
const go = (f, y) => f.contentWindow.scrollTo({ top: y, behavior: 'instant' });
fit(); addEventListener('resize', fit);

// ---------- 2. by eye or checked ----------
{
  const bench = $('.bench'), flip = $('.flip'), [bad, good] = $$('.bench iframe'), lanes = $('.lanes'), out = $('.delta output'), why = $('.why'); let scene = 0, checked = false, ready = false, inView = false, cards = [], shown = 0, clock = -400, before = 0;
  /** Straight from the check of the two pages. The first number is the copy made by eye, the second the page that passed. */
  const FACTS = () => phone.matches
    ? [{ off: [15.2, .2], long: [1604, 2532] }, { off: [36.7, 0], long: [1604, 2532] }][scene]
    : [{ off: [9.6, 1.8], long: [1710, 2700] }, { off: [36.7, 0], long: [1710, 2700] }][scene];
  const WAITS = [[0, 0, 0, 0], [0, 110, 220, 330]]; let lasts = 700; const AXIS = [1150, 3400];
  const words = () => scene ? (checked ? `Holds for <b>${count(FACTS().long[1])} px</b>, as on the reference.` : `Lets go after <b>${count(FACTS().long[0])} px</b>. The reference holds for ${count(FACTS().long[1])}.`) : (checked ? 'Each card waits <b>110 ms</b> for the one before, as on the reference.' : 'The cards wait <b>0 ms</b> for each other. The reference waits 110.');
  const bars = (n) => scene ? `<i style="--from:0;--to:${FACTS().long[n] / AXIS[1]};--row:0"></i>` : WAITS[n].map((w, i) => `<i style="--from:${w / AXIS[0]};--to:${(w + lasts) / AXIS[0]};--row:${i}"></i>`).join('');
  const strip = () => { const kind = scene ? 'lane one' : 'lane'; lanes.innerHTML = `<p class="${kind} first"><span>Reference</span><span class="bars">${bars(1)}</span></p><p class="${kind}"><span>This page</span><span class="bars">${bars(+checked)}</span></p><div class="head-line"><i></i></div><small>${scene ? `Scroll, 0 to ${count(AXIS[1])} px` : 'Time, 0 to 1,150 ms, shown at half speed'}</small>`; };
  let tween = 0; const roll = () => { cancelAnimationFrame(tween); const from = shown, to = FACTS().off[+checked], t0 = performance.now(); const f = (t) => { const p = calm ? 1 : clamp((t - t0) / 520), e = 1 - (1 - p) ** 4; shown = from + (to - from) * e; out.textContent = `${shown.toFixed(1)}%`; if (p < 1) tween = requestAnimationFrame(f); }; f(performance.now()); };
  const show = () => { strip(); why.innerHTML = words(); roll(); if (ready) { bad.classList.toggle('away', checked); good.classList.toggle('away', !checked); } pose(); };
  const top = (f) => { const c = $('.cards', f.contentDocument), w = f.contentWindow; return c.getBoundingClientRect().top + w.scrollY - w.innerHeight * (phone.matches ? .08 : .2); };
  /** Puts both pages at the same moment, so the switch changes the page and not the time. */
  const pose = () => {
    if (!ready) return; const head = $('.head-line i', lanes);
    if (scene) { const s = calm ? .5 : (1 - Math.cos(clock / 4600 * Math.PI)) / 2, y = 900 + s * 2300; go(bad, y); go(good, y); head.style.setProperty('--at', y / AXIS[1]); }
    else { const t = calm ? 260 : clamp(clock, 0, AXIS[0]); for (const c of cards) c.currentTime = t; head.style.setProperty('--at', t / AXIS[0]); }
  };
  const aim = () => { clock = scene ? 0 : -300; if (ready && !scene) { go(bad, top(bad)); go(good, top(good)); } };
  const loop = (t) => { if (!inView || !ready) return; clock += Math.min(60, t - before) * (scene ? 1 : .5); before = t; if (!scene && clock > 2000) clock = -300; pose(); requestAnimationFrame(loop); };
  const start = () => { if (inView && ready && !calm) { before = performance.now(); requestAnimationFrame(loop); } else pose(); };
  const catchCards = async (f) => { const doc = f.contentDocument; go(f, top(f) - 300); await frame(); await frame(); go(f, top(f)); for (let k = 0; k < 90; k++) { await frame(); const live = doc.getAnimations().filter((a) => a.effect?.target?.closest?.('.cards')); if (live.length >= 4) { live.forEach((a) => a.pause()); return live; } } return []; };
  tabs($('.bench .tabs'), (n) => { scene = n; $('#bench-view').setAttribute('aria-labelledby', n ? 'scene-pin' : 'scene-cards'); aim(); show(); });
  flip.addEventListener('click', () => { checked = !checked; flip.setAttribute('aria-checked', checked); show(); });
  new IntersectionObserver(async ([e], me) => { if (!e.isIntersecting) return; me.disconnect(); await Promise.all([load(bad), load(good)]); fit(); const a = await catchCards(bad), b = await catchCards(good); cards = [...a, ...b]; lasts = Math.max(0, ...b.map((c) => c.effect.getTiming().duration)) || lasts; ready = true; bad.classList.add('ready'); good.classList.add('ready'); aim(); show(); start(); }, { rootMargin: '700px 0px' }).observe(bench);
  new IntersectionObserver(([e]) => { const was = inView; inView = e.isIntersecting; if (inView && !was) start(); }).observe($('.bench .glass'));
  phone.addEventListener('change', show); show();
}

// ---------- 3. the four commands, as they printed ----------
get('runs').then((runs) => {
  const list = $('.commands'), screen = $('.screen'), TIME = ['once', '17 s', '11 s', '42 s'];
  const WHAT = ['Teaches your agent the method', 'Reads the page at desktop and phone size', 'Gives two scores and a line for everything off', 'Films both pages with the scores underneath'];
  const tint = (l) => safe(l).replace(/^(ok|FAIL|Next)\b/, '<b>$1</b>').replace(/^(\d+ of \d+ .*|Motion .*|Craft .*|Interactions  \d.*)$/, '<b>$&</b>');
  list.innerHTML = runs.map((r, i) => `<div class="cmd${i ? '' : ' on'}"><button role="tab" id="cmd-${i}" aria-controls="screen" aria-selected="${!i}"><code>${safe(r.command)}</code><small>${WHAT[i]}</small></button><time>${TIME[i]}</time></div>`).join('');
  const show = (n) => { $$('.cmd', list).forEach((c, i) => c.classList.toggle('on', i === n)); screen.setAttribute('aria-labelledby', `cmd-${n}`); screen.classList.remove('live-screen'); void screen.offsetWidth; screen.classList.add('live-screen'); const lines = runs[n][phone.matches ? 'narrow' : 'output']; screen.innerHTML = `<pre>${lines.map((l, i) => `<span${/^(\s{6}|ok|-)/.test(l) && !phone.matches ? ' class="hang"' : ''} style="--n:${i}">${i ? tint(l) : `<b>${safe(l)}</b>`}</span>`).join('')}</pre><p class="note">Real output, recorded on 29 December 2026 on our practice page.</p>`; screen.scrollTop = 0; };
  tabs(list, show, ['ArrowDown', 'ArrowUp'])(1);
});

// ---------- 4. the report ----------
get('report').then((scan) => {
  const home = $('.panel'), badge = (b) => b.tone === 'good' ? '<span class="badge"><i class="chip"></i>Proven ≤5%</span>' : '<span class="badge"><i class="chip later"></i>Not scored</span>';
  home.innerHTML = `<div class="panel-top"><div class="tabs" role="tablist" aria-label="Parts of the report">${['Motion', 'Interactions', 'Design system', 'Shots'].map((t, i) => `<button role="tab" id="rep-${i}" aria-controls="view-${i}" aria-selected="${!i}">${t}</button>`).join('')}<i aria-hidden="true"></i></div><div class="size" role="group" aria-label="Screen size"><button type="button" data-size="desktop">Desktop</button><button type="button" data-size="mobile">Phone</button></div></div>
    <div class="view on" id="view-0" role="tabpanel" aria-labelledby="rep-0"></div><div class="view" id="view-1" role="tabpanel" aria-labelledby="rep-1"></div><div class="view" id="view-2" role="tabpanel" aria-labelledby="rep-2"></div><div class="view" id="view-3" role="tabpanel" aria-labelledby="rep-3"></div>
    <p class="panel-foot">Scanned on ${scan.date}. Desktop is 1440 by 900, phone is 390 by 844.</p>`;
  const views = $$('.view', home), sizes = $$('.size button', home); let kind = phone.matches ? 'mobile' : 'desktop';
  tabs($('.panel .tabs'), (n) => { views.forEach((v, i) => v.classList.toggle('on', i === n)); $('.size', home).hidden = n > 0; });
  const motion = () => {
    const v = scan.views[kind], bars = v.lanes.flatMap((l) => l.bars), tally = (t) => bars.filter((b) => b.tone === t).length; let now, points, play = 0, lo = 0, hi = 1; sizes.forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === kind));
    views[0].innerHTML = `<div class="key"><span><i class="chip"></i>${tally('good')} proven within 5%</span>${tally('later') ? `<span><i class="chip later"></i>${tally('later')} not scored</span>` : ''}<span>${v.odd} unexplained</span></div><div class="chart">${v.lanes.map((l) => `<div class="way"><span>${l.label}</span><div style="--deep:${l.deep}">${l.bars.map((b) => `<button type="button" class="scene ${b.tone}" data-n="${bars.indexOf(b)}" style="left:${b.from * 100}%;width:${(b.to - b.from) * 100}%;--row:${b.row}" aria-label="${safe(b.name)}"></button>`).join('')}</div></div>`).join('')}<div class="feet"><span>0</span><span>${count(v.end)} px of scroll</span></div></div>
      <div class="curve"><div class="plot"><svg viewBox="0 0 1000 250" preserveAspectRatio="none" aria-hidden="true"></svg><i class="dot"></i><div class="read"><span></span><b></b><span></span></div></div><div class="facts" aria-live="polite"></div></div>`;
    const el = views[0], svg = $('svg', el), dot = $('.dot', el), read = $$('.read > *', el), X = (x) => (x - now.domain[0]) / (now.domain[1] - now.domain[0]) * 1000, Y = (y) => 238 - (y - lo) / (hi - lo) * 226, path = (l) => 'M' + l.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L');
    const value = (x) => { const i = points.findIndex((p) => p[0] >= x); if (i < 0) return points.at(-1)[1]; if (!i) return points[0][1]; const [a, b] = [points[i - 1], points[i]]; return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0] || 1)); };
    /** Puts the dot on the curve and reads it out. */
    const point = (x) => { if (!points) { dot.style.opacity = 0; read[1].textContent = ''; return; } x = clamp(x, ...now.domain); const y = value(x), box = svg.getBoundingClientRect(), out = svg.parentElement.getBoundingClientRect(); dot.style.opacity = 1; dot.style.transform = `translate(${(box.left - out.left + X(x) / 1000 * box.width).toFixed(1)}px,${(box.top - out.top + Y(y) / 250 * box.height).toFixed(1)}px)`; read[1].textContent = `${now.time ? `${count(x)} ms` : `${count(x)} px`}, ${now.fixed ? (y > 1.001 || y < .999 ? 'moving on' : 'holding') : `${Math.round(clamp(y) * 100)}% there`}`; };
    const run = () => { cancelAnimationFrame(play); if (!points) return point(0); if (calm) return point((now.domain[0] + now.domain[1]) / 2); const t0 = performance.now(), long = now.time ? now.domain[1] : 900, f = (t) => { const p = clamp((t - t0) / long); point(now.domain[0] + (now.domain[1] - now.domain[0]) * p * (now.time ? 1 : .62)); if (p < 1) play = requestAnimationFrame(f); }; play = requestAnimationFrame(f); };
    const choose = (b) => {
      if (b === now) return; now = b; points = b.lines[0]; $$('.scene', el).forEach((s) => s.classList.toggle('on', bars[s.dataset.n] === b)); const ys = b.lines.flat().map((p) => p[1]); lo = Math.min(0, ...ys); hi = Math.max(1, ...ys);
      svg.innerHTML = `<path class="net" d="M0 12H1000M0 125H1000M0 238H1000"/>${points ? `<path class="limit" d="${path(points.map(([x, y]) => [x, y + .05]))}L${path(points.map(([x, y]) => [x, y - .05]).reverse()).slice(1)}Z"/>` : ''}${b.lines.slice(0, 2).map((l, i) => `<path class="line${i ? ' second' : ''}" pathLength="1" d="${path(l)}"/>`).join('')}`;
      svg.classList.remove('drawn'); void svg.getBoundingClientRect(); svg.classList.add('drawn'); read[0].textContent = b.ends[0]; read[2].textContent = b.ends[1];
      $('.facts', el).innerHTML = `<h3>${safe(b.name)}</h3><p>${safe(b.title)}${/\.$/.test(b.title) ? '' : '.'}</p>${b.when ? `<p>${safe(b.when)}.</p>` : ''}${b.facts.map((f) => `<p>${safe(f)}</p>`).join('')}<p class="state">${badge(b)}${b.off === null ? '' : `<span>off by ${(b.off * 100).toFixed(1)}%</span>`}</p>`; run();
    };
    for (const type of ['pointerover', 'focusin', 'click']) $('.chart', el).addEventListener(type, (e) => { const s = e.target.closest?.('.scene'); if (s) choose(bars[s.dataset.n]); });
    svg.addEventListener('pointermove', (e) => { cancelAnimationFrame(play); const r = svg.getBoundingClientRect(); point(now.domain[0] + clamp((e.clientX - r.left) / r.width) * (now.domain[1] - now.domain[0])); });
    choose(bars.find((b) => b.name.startsWith('The house sinks')) ?? bars[0]);
  };
  $('.size', home).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.size !== kind) { kind = b.dataset.size; motion(); } }); motion();

  // what answers a hand: the samples run on the css the scan wrote down
  const ms = (t) => t ? `${t.duration} ms, curve ${t.easing.replace(/^cubic-bezier\(|\)$/g, '')}` : 'at once', tidy = (list) => list.map((d) => d[0].toUpperCase() + d.slice(1)).join('. ').replace(/(\d)px/g, '$1 px') + '.', look = (h) => `color:${h.look.color};background-color:${h.look.background};`;
  document.head.insertAdjacentHTML('beforeend', `<style>${scan.hovers.map((h) => h.css).join('\n')}</style>`);
  views[1].innerHTML = `<div class="rows-list">${scan.hovers.map((h) => `<div><h3>${safe(h.name)}</h3><p>${safe(tidy(h.does.filter((d) => !/drawn layer/.test(d)).concat(h.press.map((p) => `pressed, it ${p}`))))}<small>${safe(ms(h.time))}</small></p><div class="try"><button type="button" data-touch="${h.id}" style="${look(h).replace(/background-color:rgba\(0, 0, 0, 0\);/, '')}--c:0">${h.id === 'H2' ? 'Pick a height' : h.id === 'H1' ? 'Footing' : 'Will it reach?'}</button></div></div>`).join('')}${scan.states.filter((s) => s.id !== 'S3' && s.id !== 'S4').map((s) => `<div><h3>${safe({ S1: 'Three tabs', S2: 'Four folds', S5: 'The phone menu' }[s.id])}</h3><p>${safe(tidy(s.does.map((d) => d.replace(/^\d \w+\. /, ''))))}<small>${safe(ms(s.time))}</small></p><p>${s.screen === 'phone' ? 'Phone only' : 'Desktop and phone'}</p></div>`).join('')}</div>`;
  for (const h of scan.hovers) { const b = $(`[data-touch=${h.id}]`, views[1]), css = b.getAttribute('style').replace(/background-color:[^;]+;/, ''); if (h.id === 'H2') { document.head.insertAdjacentHTML('beforeend', `<style>.try [data-touch=H2]{background-color:${h.look.background}}.try [data-touch=H2]:hover{background-color:${h.changes?.[0]?.to ?? '#e23d28'}}</style>`); b.setAttribute('style', css); } if (h.id === 'H3') { b.style.color = ''; document.head.insertAdjacentHTML('beforeend', `<style>.try [data-touch=H3]{color:${h.look.color}}.try [data-touch=H3]:hover{color:#b42a18}</style>`); } if (h.look.on) b.parentElement.style.background = h.look.on; }

  // colors and type, each with the reason the scan gave
  const inks = Object.entries(scan.colors), dark = (c) => { const n = c.match(/[\d.]+/g), [r, g, b] = c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : n.map(Number); return (r * 299 + g * 587 + b * 114) / 1000 < 130; };
  views[2].innerHTML = `<div class="inks">${inks.map(([name, c], i) => `<button type="button" class="ink" data-i="${i}" style="background:${c.value.startsWith('rgba') ? '#3f4a57' : c.value};color:${dark(c.value) ? '#fff' : '#0d1b2a'}">${c.value.startsWith('rgba') ? '#0d1b2a at 72%' : c.value}</button>`).join('')}</div><p class="ink-why" aria-live="polite"></p><div class="faces">${scan.type.map((t) => `<div><code>${t.role}</code><span style="font-family:'${t.fontFamily}';font-weight:${t.fontWeight};--fs:${Math.max(16, Math.min(64, t.fontSize.desktop * .56))}px;line-height:1.1;letter-spacing:${t.letterSpacing}">${/display|heading/.test(t.role) ? 'Nobody owns a tall enough ladder' : 'It leans on the wall and waits for you.'}</span><code>${Math.round(t.fontSize.desktop)} px, phone ${Math.round(t.fontSize.mobile)}, ${t.fontWeight}</code></div>`).join('')}</div>`;
  const reason = (i) => { const [name, c] = inks[i]; $('.ink-why', views[2]).innerHTML = `<code>${name}</code>${safe(c.why[0].toUpperCase() + c.why.slice(1))}`; }; reason(0);
  for (const type of ['pointerover', 'focusin', 'click']) $('.inks', views[2]).addEventListener(type, (e) => { const b = e.target.closest('.ink'); if (b) reason(b.dataset.i); });

  // three of the ten slots of the shot list
  const PICS = { '02': ['shot-2', 'A window'], '03': ['shot-1', 'A string of lights'], '09': ['shot-3', 'A ladder’s feet'] };
  views[3].innerHTML = `<div class="shot-list">${scan.shots.filter((s) => PICS[s.n]).map((s) => `<article><div class="pic" style="background-image:url(pictures/${PICS[s.n][0]}.jpg)"></div><h3>${PICS[s.n][1]}</h3><p>${safe(s.size)}</p><p>${safe(s.framing)}</p><p>${safe(s.focal)}</p><div class="blank">Your picture, in one sentence<i></i></div></article>`).join('')}</div>`;
}).catch(() => { $('.panel').innerHTML = '<p class="wait">The report could not be loaded. Open the page through a web server, for example with npm run site.</p>'; });

// ---------- 1 and 5. films: they load late, play in view, and can be stopped ----------
const tall = matchMedia('(max-width: 760px)');
for (const film of $$('.film')) {
  const v = $('video', film), b = $('.play', film), wide = [v.dataset.src, v.poster, v.width, v.height]; let held = calm;
  // On a phone the pair stands on top of each other, so it is another film.
  const cut = () => { const t = tall.matches && v.dataset.tall, src = t ? `${t}.mp4` : wide[0]; v.dataset.src = src; v.poster = t ? `${t}.jpg` : wide[1]; if (v.dataset.tall) { v.width = t ? 780 : wide[2]; v.height = t ? Number(v.dataset.high) : wide[3]; } if (v.src && !v.src.endsWith(src)) { v.src = src; if (!held) v.play().catch(() => {}); } }; cut(); tall.addEventListener('change', cut); const label = () => { b.textContent = held ? 'Play' : 'Pause'; b.classList.toggle('held', held); }; label();
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); v.src = v.dataset.src; if (!held) v.play().catch(() => {}); } }, { rootMargin: '500px 0px' }).observe(film);
  new IntersectionObserver(([e]) => { if (!v.src) return; if (e.isIntersecting && !held) v.play().catch(() => { held = true; label(); }); else v.pause(); }, { threshold: .2 }).observe(film);
  b.addEventListener('click', () => { held = !held; label(); if (held) v.pause(); else v.play(); });
}

// ---------- the line under each pair: how much both halves move, and where the film is now ----------
get('movement').then((all) => {
  for (const strip of $$('.strip')) {
    const film = $('video', strip.parentElement), bar = $('input', strip), out = $('output', strip), needle = $('.needle', strip), set = all[strip.dataset.film]; let original, ours, busy = false, drag = false, resume = false, seek = -1;
    const path = (v) => v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * 1000).toFixed(1)} ${(93 - y * 64).toFixed(1)}`).join(''), at = (v, p) => { const k = p * (v.length - 1), i = Math.min(v.length - 2, Math.floor(k)); return v[i] + (v[i + 1] - v[i]) * (k - i); };
    // The phone film of a pair is another film, so it has its own two lines.
    const lines = () => { ({ original, ours } = (tall.matches && set.phone) || set); $('.theirs', strip).setAttribute('d', path(original)); $('.line', strip).setAttribute('d', path(ours)); }; lines(); tall.addEventListener('change', lines);
    const tell = (p) => { out.textContent = `${(p * (film.duration || 0)).toFixed(1)} s`; needle.style.setProperty('--at', p.toFixed(4)); needle.style.setProperty('--off', `${((43 - at(ours, p) * 64) / 100 * strip.querySelector('.trace').offsetHeight).toFixed(1)}px`); if (!drag) bar.value = Math.round(p * 1000); };
    const step = () => { if (film.duration && !drag) tell(film.currentTime / film.duration); if (film.paused) { busy = false; return; } requestAnimationFrame(step); };
    const wake = () => { if (!busy) { busy = true; requestAnimationFrame(step); } };
    // A new place is asked for only when the film has reached the last one, so dragging stays smooth.
    const next = () => { if (seek < 0 || film.seeking || !film.duration) return; film.currentTime = seek * film.duration * .999; seek = -1; };
    const load = () => { if (!film.src) film.src = film.dataset.src; if (film.preload !== 'auto') film.preload = 'auto'; };
    film.addEventListener('playing', wake); film.addEventListener('seeked', () => { next(); if (!drag) wake(); }); film.addEventListener('loadedmetadata', () => { next(); wake(); });
    bar.addEventListener('input', () => { load(); if (!drag) { drag = true; resume = !film.paused; film.pause(); } seek = bar.value / 1000; tell(seek); next(); });
    bar.addEventListener('change', () => { drag = false; if (resume) film.play().catch(() => {}); });
    tell(0);
  }
});

// ---------- 6. the transplant ----------
{
  const SHOTS = { mask: ['mask', 'Solder mask covers a circuit board and leaves holes for the parts. Here the tool comes up through one.'], dial: ['dial', 'One click of the dial is one microsecond of the night.'], vias: ['vias', 'Small plated holes carry signals through a board.'], bench: ['bench-photo', 'It looks like a photo. We rendered it, because the tool does not exist.'], board: ['board', 'The tool settles between the traces, and the board starts to record.'] };
  const rows = $$('.matrix tbody tr'), lens = $('.lens'), stack = $('.stack'), note = $('figcaption', lens); stack.innerHTML = Object.values(SHOTS).map(([f]) => `<img src="pictures/${f}.jpg" width="1000" height="800" alt="" loading="lazy">`).join(''); const pics = $$('img', stack); let now = -1;
  const show = (i) => { if (i === now) return; pics.forEach((p, k) => { p.classList.toggle('was', k === now); p.classList.toggle('on', k === i); }); rows.forEach((r, k) => { r.classList.toggle('on', k === i); $('button', r).setAttribute('aria-pressed', k === i); }); note.textContent = SHOTS[rows[i].dataset.shot][1]; if (now >= 0) lens.classList.add('live-lens'); now = i; };
  rows.forEach((r, i) => { r.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(i); }); r.addEventListener('focusin', () => show(i)); r.addEventListener('click', () => show(i)); }); show(0);
}

// ---------- 7. the numbers: 57 marks, 37 filled, tied to the scroll both ways ----------
{
  const svg = $('.ticks'), W = 19; svg.setAttribute('viewBox', `0 0 ${W * 20 - 8} 86`); svg.innerHTML = Array.from({ length: 57 }, (_, i) => `<rect x="${(i % W) * 20 + .5}" y="${Math.floor(i / W) * 30 + .5}" width="11" height="24"/>`).join(''); const all = $$('rect', svg); let was = -1;
  const fill = (n) => { if (n !== was) { all.forEach((r, i) => r.classList.toggle('full', i < n)); was = n; } };
  if (calm) fill(37); else drawn.push((y, vh) => { const r = svg.getBoundingClientRect(); if (r.top < vh * 1.3 && r.bottom > -vh) fill(Math.round(37 * clamp((vh * .96 - r.top) / (vh * .42)))); });
}

// ---------- 8. folds ----------
$$('.folds .fold').forEach((f) => { const b = $('button', f), body = $('.body', f); body.inert = true; b.addEventListener('click', () => { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', open); body.inert = !open; }); });

// ---------- 9. the last call names the address you are on ----------
if (/^http/.test(location.protocol)) { const line = `npx webmold scan ${location.host}${location.pathname.replace(/[^/]*$/, '')}practice-page`; $('#try-line').textContent = line; $('#try-copy').dataset.copy = line; }
draw();
