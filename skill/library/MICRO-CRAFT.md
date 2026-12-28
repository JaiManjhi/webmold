# Micro-craft

Small parts that make a page feel made by hand: how things move, how they answer a hand, and what to draw where a picture is missing.

Every block below starts with `<!-- recipe: name -->` and runs as it stands. The test `test/library.test.js` pulls each one out of this file and runs it in Chrome. All of them read the same names:

```css
:root {
  --paper: #f3f2ee; --surface: #fbfaf7; --ink: #15161a; --soft: rgba(21, 22, 26, .66); --hair: rgba(21, 22, 26, .14); --accent: #b3401f;
  --detent: linear(0, 0.124, 0.371, 0.62, 0.815, 0.943, 1.013, 1.042, 1.045, 1.037, 1.025, 1.014, 1.006, 1.001, 0.999, 0.998, 1);
  --editorial: cubic-bezier(.16, 1, .3, 1);
  --quick: cubic-bezier(.25, .46, .45, .94);
  --drawer: cubic-bezier(.32, .72, 0, 1);
}
```

Pick two or three per page. A page with all of them is a demo of effects.

## 1. Four ways to move

Choose one as the voice of the page and one for controls. The reference decides: listen to it before you pick.

| Personality | Feels like | Exact values | Use it for | Not for |
|---|---|---|---|---|
| **Hardware detent** | A knob that clicks into place | `.32s var(--detent)`: a spring with damping 0.7 and response 0.22 s, which overshoots by 4.6% | Tab marks, switches, steps, counters, anything with fixed positions | Text, large blocks, fades |
| **Editorial deceleration** | A page being laid on a table | `.7s` to `.9s var(--editorial)`, moves 16 to 40 px, 60 to 80 ms between neighbours | A headline or a picture arriving, once | Anything a person does twice a minute |
| **Silky scrub** | A film pulled by hand | Position tied to scroll, `ease: 'none'` for the whole, `sine.inOut` for each move inside. Follow with `x += (to - x) * (1 - Math.exp(-dt / 90))`, dt in ms | Pinned scenes, a travelling object | Hovers, menus |
| **Subtle magnetic pull** | Weight | Spring, stiffness 260, damping 28. It covers 0.18 of the distance to the pointer, 6 px at most | One button per page | Links in text, lists, touch |

Rules that hold for all four:

- **Hovers take 0.1 to 0.2 s.** On the measured sites that was the common range. Use `--quick`. Anything a person repeats must not make them wait.
- **Coming in is slower than leaving.** Leave in about 60% of the time.
- **Never ease in on an entrance.** It starts slowly, and a slow start reads as lag.
- **Move `transform` and `opacity`, nothing else,** except where a recipe below says why.
- **Press is instant:** `:active { transform: scale(.97) }` with `transition-duration: .1s`.
- **Hover styles live in `@media (hover: hover)`.** On a phone they stick after a tap.
- **Move the child, listen on the parent.** If the thing that moves is also the thing you hover, it slips out from under the pointer and flickers.
- **Loops stop when nobody sees them,** with an `IntersectionObserver`, and never start under `prefers-reduced-motion`.

## 2. Things people touch

### Tabs with a sliding mark

The mark scales instead of changing its width, so nothing is laid out again. Arrow keys work.

```html
<!-- recipe: tabs -->
<div class="tabs" role="tablist" aria-label="What to read">
  <button role="tab" id="tab-a" aria-controls="pane-a" aria-selected="true">Specs</button>
  <button role="tab" id="tab-b" aria-controls="pane-b">In the box</button>
  <button role="tab" id="tab-c" aria-controls="pane-c">Care</button>
  <i aria-hidden="true"></i>
</div>
<p role="tabpanel" id="pane-a" aria-labelledby="tab-a">Milled from one block, 96 grams.</p>
<p role="tabpanel" id="pane-b" aria-labelledby="tab-b" hidden>One tool, sixteen clips, one cable.</p>
<p role="tabpanel" id="pane-c" aria-labelledby="tab-c" hidden>Wipe it with a dry cloth.</p>
<style>
.tabs { position: relative; display: flex; gap: 4px; border-bottom: 1px solid var(--hair); }
.tabs button { min-height: 44px; padding: 0 14px; border: 0; background: none; font: inherit; color: var(--soft); cursor: pointer; transition: color .15s; }
.tabs [aria-selected="true"] { color: var(--ink); }
.tabs i { position: absolute; left: 0; bottom: -1px; width: 100px; height: 2px; background: var(--accent); transform-origin: 0 0; }
.tabs.live i { transition: transform .32s var(--detent); }
@media (prefers-reduced-motion: reduce) { .tabs.live i { transition: none; } }
</style>
<script type="module">
for (const list of document.querySelectorAll('.tabs')) {
  const tabs = [...list.querySelectorAll('[role="tab"]')], mark = list.querySelector('i');
  let now = tabs.find((t) => t.ariaSelected === 'true') ?? tabs[0];
  const place = () => { mark.style.transform = `translateX(${now.offsetLeft}px) scaleX(${now.offsetWidth / 100})`; };
  const show = (tab) => {
    now = tab;
    for (const t of tabs) {
      t.ariaSelected = String(t === tab); t.tabIndex = t === tab ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = t !== tab;
    }
    place();
  };
  list.addEventListener('click', (e) => { const t = e.target.closest('[role="tab"]'); if (t) show(t); });
  list.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(now) + step + tabs.length) % tabs.length];
    show(next); next.focus();
  });
  show(now);
  new ResizeObserver(place).observe(list);
  requestAnimationFrame(() => requestAnimationFrame(() => list.classList.add('live'))); // the first placement does not slide
}
</script>
```

### An arrow that stretches

The words stay still. The shaft grows by 5 px and the head rides on its end.

```html
<!-- recipe: arrow -->
<a class="go" href="#specs">See what it measures <svg viewBox="0 0 22 12" aria-hidden="true"><path class="shaft" d="M0 6h15"/><path class="head" d="M10.500 1.500 15 6l-4.500 4.500"/></svg></a>
<style>
.go { display: inline-flex; align-items: center; gap: 9px; min-height: 44px; color: var(--ink); text-decoration: none; }
.go svg { width: 22px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.5; }
.go path { transition: transform .16s var(--quick); }
@media (hover: hover) { .go:hover .shaft { transform: scaleX(1.33); } .go:hover .head { transform: translateX(5px); } }
.go:focus-visible .shaft { transform: scaleX(1.33); } .go:focus-visible .head { transform: translateX(5px); }
</style>
```

### A border that lights up near the pointer

The light sits only in the 1 px line. One listener on the group lights the neighbours too, which is what makes it look like light and not like a hover.

```html
<!-- recipe: border-light -->
<div class="lit-group">
  <article class="lit"><h3>Twelve bit</h3><p>Four thousand steps between low and high.</p></article>
  <article class="lit"><h3>Nine hours</h3><p>One night on one charge.</p></article>
</div>
<style>
.lit-group { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
.lit { position: relative; padding: 20px; border-radius: 8px; background: var(--surface); }
.lit h3, .lit p { margin: 0; font-size: 15px; } .lit p { margin-top: 6px; color: var(--soft); }
.lit::before { content: ""; position: absolute; inset: 0; padding: 1px; border-radius: inherit; pointer-events: none;
  background: radial-gradient(220px circle at var(--x, -300px) var(--y, -300px), var(--ink), transparent 70%), var(--hair);
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
</style>
<script type="module">
if (matchMedia('(hover: hover)').matches) for (const group of document.querySelectorAll('.lit-group')) {
  const cards = [...group.querySelectorAll('.lit')];
  group.addEventListener('pointermove', (e) => { for (const c of cards) { const r = c.getBoundingClientRect(); c.style.setProperty('--x', `${e.clientX - r.left}px`); c.style.setProperty('--y', `${e.clientY - r.top}px`); } });
  group.addEventListener('pointerleave', () => { for (const c of cards) c.style.setProperty('--x', '-300px'); });
}
</script>
```

### Accordion with a true height

A grid row from `0fr` to `1fr` finds the height by itself. This is the one place where layout may move: it is short, rare, and asked for.

```html
<!-- recipe: accordion -->
<div class="fold">
  <button aria-expanded="false" aria-controls="fold-1">Does it work without a laptop?</button>
  <div id="fold-1" class="fold-body" inert><div><p>Yes. It records on its own and you read it later.</p></div></div>
</div>
<style>
.fold { border-block: 1px solid var(--hair); }
.fold button { display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: 52px; padding: 0; border: 0; background: none; font: inherit; color: var(--ink); text-align: left; cursor: pointer; }
.fold button::after { content: ""; flex: none; width: 13px; height: 13px; background: linear-gradient(currentColor 0 0) 50% / 100% 1.5px no-repeat, linear-gradient(currentColor 0 0) 50% / 1.5px 100% no-repeat; transition: transform .28s var(--detent); }
.fold [aria-expanded="true"]::after { transform: rotate(45deg); }
.fold-body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .28s var(--drawer); }
.fold-body > div { overflow: hidden; } .fold-body p { margin: 0; padding: 0 40px 18px 0; color: var(--soft); max-width: 60ch; }
.fold [aria-expanded="true"] + .fold-body { grid-template-rows: 1fr; }
@media (prefers-reduced-motion: reduce) { .fold button::after, .fold-body { transition: none; } }
</style>
<script type="module">
document.addEventListener('click', (e) => {
  const button = e.target.closest('.fold button');
  if (!button) return;
  const open = button.ariaExpanded !== 'true';
  button.ariaExpanded = String(open);
  button.nextElementSibling.inert = !open; // a closed answer is not reachable with Tab
});
</script>
```

### A menu for small screens

A real `<dialog>`: Escape, focus and the layer above everything come free. Large words, one column, the one action at the bottom where the thumb is.

```html
<!-- recipe: drawer -->
<button class="menu-open" type="button">Menu</button>
<dialog class="menu" aria-label="Menu">
  <button class="menu-close" type="button">Close</button>
  <nav><a href="#how">How it works</a><a href="#specs">Specs</a><a href="#questions">Questions</a></nav>
  <a class="menu-action" href="#order">Order one</a>
</dialog>
<style>
.menu-open, .menu-close { min-height: 44px; padding: 0 4px; border: 0; background: none; font: inherit; color: var(--ink); cursor: pointer; }
.menu { box-sizing: border-box; width: min(360px, 100vw); max-width: none; height: 100dvh; max-height: none; margin: 0 0 0 auto; padding: 12px 20px max(20px, env(safe-area-inset-bottom)); border: 0; border-left: 1px solid var(--hair); background: var(--paper); color: var(--ink); overscroll-behavior: contain;
  transform: translateX(100%); transition: transform .22s var(--drawer), overlay .22s allow-discrete, display .22s allow-discrete; }
.menu[open] { display: flex; flex-direction: column; transform: none; transition-duration: .36s; }
@starting-style { .menu[open] { transform: translateX(100%); } }
.menu::backdrop { background: rgba(10, 10, 12, .32); }
.menu-close { align-self: flex-end; }
.menu nav { display: grid; margin: auto 0; }
.menu nav a { padding: 12px 0; border-top: 1px solid var(--hair); font-size: 28px; line-height: 1.15; letter-spacing: -.02em; color: inherit; text-decoration: none; }
.menu-action { display: grid; place-items: center; min-height: 52px; background: var(--ink); color: var(--paper); text-decoration: none; }
html:has(.menu[open]) { overflow: hidden; }
@media (prefers-reduced-motion: reduce) { .menu { transition: none; } }
</style>
<script type="module">
const menu = document.querySelector('.menu');
document.querySelector('.menu-open').addEventListener('click', () => menu.showModal());
menu.addEventListener('click', (e) => { if (e.target === menu || e.target.closest('a, .menu-close')) menu.close(); });
</script>
```

### One button with weight

```html
<!-- recipe: magnetic -->
<a class="pull" href="#order"><span>Order one</span></a>
<style>
.pull { display: inline-block; padding: 14px; margin: -14px; text-decoration: none; } /* the still, larger area that listens */
.pull span { display: grid; place-items: center; min-height: 48px; padding: 0 24px; background: var(--ink); color: var(--paper); }
.pull:active span { scale: .97; }
</style>
<script type="module">
if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) for (const area of document.querySelectorAll('.pull')) {
  const face = area.firstElementChild, at = [0, 0], speed = [0, 0], to = [0, 0];
  let last = 0, running = false;
  const step = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000); last = now;
    for (const k of [0, 1]) { speed[k] += ((to[k] - at[k]) * 260 - speed[k] * 28) * dt; at[k] += speed[k] * dt; }
    face.style.translate = `${at[0].toFixed(2)}px ${at[1].toFixed(2)}px`;
    running = Math.abs(to[0] - at[0]) + Math.abs(to[1] - at[1]) + Math.abs(speed[0]) + Math.abs(speed[1]) > 0.05;
    if (running) requestAnimationFrame(step);
  };
  const aim = (x, y) => { to[0] = x; to[1] = y; if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } };
  const near = (v) => Math.max(-6, Math.min(6, v * 0.18));
  area.addEventListener('pointermove', (e) => { const r = area.getBoundingClientRect(); aim(near(e.clientX - r.left - r.width / 2), near(e.clientY - r.top - r.height / 2)); });
  area.addEventListener('pointerleave', () => aim(0, 0));
}
</script>
```

### A status line that is true

A blinking "All systems go" that never changes is a lie the visitor can feel. Show something the page can really know: opening hours in your own time zone, the date of the last release, stock from your own data. If there is nothing true to show, leave the line out.

```html
<!-- recipe: status -->
<p class="status" data-zone="Asia/Kolkata" data-days="1,2,3,4,5" data-from="10" data-to="18"><i aria-hidden="true"></i><span></span></p>
<style>
.status { display: inline-flex; align-items: center; gap: 8px; margin: 0; font-variant-numeric: tabular-nums; color: var(--soft); }
.status i { width: 7px; height: 7px; background: var(--hair); }
.status.on i { background: var(--accent); animation: tick 2s steps(1) infinite; }
@keyframes tick { 0%, 88% { opacity: 1; } 89%, 100% { opacity: .25; } }
@media (prefers-reduced-motion: reduce) { .status i { animation: none !important; } }
</style>
<script type="module">
for (const line of document.querySelectorAll('.status')) {
  const { zone, days, from, to } = line.dataset, text = line.querySelector('span');
  const tell = () => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), hour = +parts.hour, open = days.split(',').includes(String(day)) && hour >= +from && hour < +to;
    line.classList.toggle('on', open);
    text.textContent = open ? `Workshop open until ${to}:00. It is ${parts.hour}:${parts.minute} here.` : `Workshop closed. It is ${parts.hour}:${parts.minute} here.`;
  };
  tell(); setInterval(tell, 20000);
}
</script>
```

## 3. Surfaces

### Moving film grain

Only where the reference has it, or over light that fades. On a plain flat page it is dirt. One small tile, moved in steps, about 10 times a second. For grain that stands still, `grain.css` from the kit's recipes is enough. Strength: 0.03 to 0.06. If you can see it at arm's length, halve it.

```html
<!-- recipe: grain -->
<div class="film" aria-hidden="true"></div>
<style>
.film { position: fixed; inset: -90px; z-index: 50; pointer-events: none; opacity: .05; mix-blend-mode: multiply; animation: film .9s steps(1) infinite; } /* on a dark page: screen */
@keyframes film { 0% { translate: 0 0; } 11% { translate: -41px 23px; } 22% { translate: 37px -58px; } 33% { translate: -72px -17px; } 44% { translate: 18px 66px; } 55% { translate: 63px 9px; } 66% { translate: -26px -74px; } 77% { translate: 51px 44px; } 88% { translate: -60px 57px; } }
@media (prefers-reduced-motion: reduce) { .film { animation: none; } }
</style>
<script type="module">
const tile = document.createElement('canvas'), size = tile.width = tile.height = 180, pen = tile.getContext('2d'), dots = pen.createImageData(size, size);
for (let k = 0; k < dots.data.length; k += 4) { dots.data.fill(Math.random() * 255, k, k + 3); dots.data[k + 3] = 255; }
pen.putImageData(dots, 0, 0);
document.querySelector('.film').style.backgroundImage = `url(${tile.toDataURL()})`;
</script>
```

### A quiet light behind things

One light, one place, a reason to be there: behind the object it lights. The many stops follow a soft curve, so no edge shows. On a dark page keep it under 14%. Lay grain over it, or it shows bands. Never fake it on a light page with a gray cloud: that reads as dirt.

```html
<!-- recipe: spotlight -->
<section class="stage"><p>The object stands here.</p></section>
<style>
.stage { --lx: 50%; --ly: 38%; display: grid; place-items: center; min-height: 260px; background-color: var(--paper);
  --l: rgba(255, 255, 255, .85); /* on a dark page: .12 */
  background-image: radial-gradient(60% 75% at var(--lx) var(--ly), var(--l), color-mix(in oklab, var(--l) 74%, transparent) 22%, color-mix(in oklab, var(--l) 38%, transparent) 45%, color-mix(in oklab, var(--l) 11%, transparent) 70%, transparent); }
</style>
<script type="module">
const stage = document.querySelector('.stage');
if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
  let x = 50, y = 38, tx = x, ty = y, last = 0, on = false;
  const follow = (now) => { // the light trails the pointer by about a quarter of a second
    const k = 1 - Math.exp(-(now - last) / 260); last = now;
    x += (tx - x) * k; y += (ty - y) * k;
    stage.style.setProperty('--lx', `${x.toFixed(2)}%`); stage.style.setProperty('--ly', `${y.toFixed(2)}%`);
    on = Math.abs(tx - x) + Math.abs(ty - y) > 0.05;
    if (on) requestAnimationFrame(follow);
  };
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); tx = 35 + 30 * (e.clientX - r.left) / r.width; ty = 28 + 24 * (e.clientY - r.top) / r.height; if (!on) { on = true; last = performance.now(); requestAnimationFrame(follow); } });
}
</script>
```

### Registration marks

Corner marks and crosses say "this was measured". They need something worth measuring inside: a product, a drawing, a table. Around plain text they are decoration.

```html
<!-- recipe: marks -->
<figure class="marked"><p>96 x 64 x 21 mm</p></figure>
<style>
.marked { --m: 14px; --c: linear-gradient(var(--ink) 0 0); margin: 0; min-height: 180px; display: grid; place-items: center; position: relative;
  background: var(--c) 0 0 / var(--m) 1px, var(--c) 0 0 / 1px var(--m), var(--c) 100% 0 / var(--m) 1px, var(--c) 100% 0 / 1px var(--m), var(--c) 0 100% / var(--m) 1px, var(--c) 0 100% / 1px var(--m), var(--c) 100% 100% / var(--m) 1px, var(--c) 100% 100% / 1px var(--m); background-repeat: no-repeat; }
.marked::before, .marked::after { content: ""; position: absolute; top: 50%; width: 11px; height: 11px; translate: 0 -50%; background: var(--c) 50% / 100% 1px no-repeat, var(--c) 50% / 1px 100% no-repeat; opacity: .5; }
.marked::before { left: 22%; } .marked::after { right: 22%; }
</style>
```

## 4. When a picture is missing

A gray box says "unfinished". One of these says something about the subject, from facts you already have.

### An exploded drawing from a parts list

Give it real part names. It draws the stack, the leader lines and the labels, and draws itself once when it comes into view.

```html
<!-- recipe: exploded -->
<svg class="parts" role="img" aria-label="The parts of the tool, from top to bottom" data-parts='[["disc","Time ring",52,12],["plate","Front, milled",70,14],["plate","Sample core",60,5],["plate","Battery",50,16],["plate","Back, milled",70,14]]'></svg>
<style>
.parts { display: block; width: 100%; max-width: 520px; height: auto; }
.parts path, .parts ellipse { fill: var(--paper); stroke: var(--ink); stroke-width: 1.2; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.parts .lead { fill: none; stroke: var(--accent); stroke-width: 1; } .parts text { font: 500 11px ui-monospace, monospace; fill: var(--ink); }
.parts .axis { fill: none; stroke: var(--hair); stroke-dasharray: 3 4; }
.parts g { opacity: 0; translate: 0 -14px; transition: opacity .5s, translate .8s var(--editorial); transition-delay: calc(var(--k) * 70ms); }
.parts.seen g { opacity: 1; translate: 0 0; }
@media (prefers-reduced-motion: reduce) { .parts g { transition: none; } }
</style>
<script type="module">
for (const svg of document.querySelectorAll('.parts')) {
  const parts = JSON.parse(svg.dataset.parts), gap = 26, mid = 130; let y = 50, art = [];
  for (const [kind, name, r, thick] of parts) {
    const d = r * 0.5, n = art.length;
    const body = kind === 'disc'
      ? `<path d="M${mid - r} ${y}v${thick}a${r} ${d} 0 0 0 ${2 * r} 0v${-thick}"/><ellipse cx="${mid}" cy="${y}" rx="${r}" ry="${d}"/><ellipse cx="${mid}" cy="${y}" rx="${r * 0.72}" ry="${d * 0.72}"/>`
      : `<path d="M${mid - r * 1.3} ${y}v${thick}l${r * 1.3} ${d * 1.3}l${r * 1.3} ${-d * 1.3}v${-thick}M${mid} ${y + d * 1.3}v${thick}"/><path d="M${mid} ${y - d * 1.3}l${r * 1.3} ${d * 1.3}l${-r * 1.3} ${d * 1.3}l${-r * 1.3} ${-d * 1.3}Z"/>`;
    const edge = mid + r * (kind === 'disc' ? 1 : 1.3);
    art.push(`<g style="--k:${n}">${body}<path class="lead" d="M${edge - 2} ${y + thick / 2}H246"/><text x="254" y="${y + thick / 2 + 4}">${String(n + 1).padStart(2, '0')}  ${name}</text></g>`);
    y += thick + gap + d * 0.55;
  }
  svg.setAttribute('viewBox', `0 0 400 ${Math.round(y + 24)}`);
  svg.innerHTML = `<path class="axis" d="M${mid} 4V${Math.round(y + 20)}"/>${art.reverse().join('')}`; // the lowest part first, so each one covers the next
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { svg.classList.add('seen'); me.disconnect(); } }, { threshold: 0.25 }).observe(svg);
}
</script>
```

### A background with the right subject

The rings, grids and cells behind a reference belong to **its** subject. Swap the pattern, keep the strength. Four kinds from one function: `sound`, `contour`, `trace`, `blueprint`. It draws in the current text color and never changes between visits.

```html
<!-- recipe: pattern -->
<canvas class="pattern" data-kind="contour" aria-hidden="true"></canvas>
<style>.pattern { display: block; width: 100%; height: 280px; color: var(--ink); opacity: .34; }</style>
<script type="module">
const KINDS = {
  sound(g, w, h) { // a voice: thin bars under two envelopes
    for (let x = 2; x < w; x += 5) { const t = x / w, a = Math.abs(Math.sin(t * 47) * 0.55 + Math.sin(t * 113 + 1) * 0.45) * (Math.exp(-(((t - 0.32) / 0.17) ** 2)) + 0.7 * Math.exp(-(((t - 0.7) / 0.13) ** 2))); g.moveTo(x, h / 2 - 1 - a * h * 0.46); g.lineTo(x, h / 2 + 1 + a * h * 0.46); }
  },
  contour(g, w, h) { // height lines: marching squares on a few soft hills
    const s = 7, at = (x, y) => [[0.24, 0.4, 0.2, 1], [0.62, 0.62, 0.26, 0.9], [0.86, 0.2, 0.18, 0.7], [0.45, 0.05, 0.16, -0.5]].reduce((v, [cx, cy, r, p]) => v + p * Math.exp(-(((x / w - cx) ** 2 + ((y - cy * h) / w) ** 2) / (r * r))), 0) + 0.04 * Math.sin(x / 41) * Math.sin(y / 33);
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      const c = [at(x, y), at(x + s, y), at(x + s, y + s), at(x, y + s)], p = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
      for (let level = -0.3; level < 1.1; level += 0.075) {
        const cross = [];
        for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; if (a < level !== b < level) { const t = (level - a) / (b - a), q = p[(k + 1) % 4]; cross.push([p[k][0] + (q[0] - p[k][0]) * t, p[k][1] + (q[1] - p[k][1]) * t]); } }
        for (let k = 0; k + 1 < cross.length; k += 2) { g.moveTo(...cross[k]); g.lineTo(...cross[k + 1]); }
      }
    }
  },
  trace(g, w, h) { // copper: bundles in lanes that turn by 45 degrees and end in a hole
    let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let top = 12; top + 66 < h; top += 82) for (let x = rnd() * 90 - 40; x < w - 90;) {
      const turn = rnd() < 0.5 ? 1 : -1, run = 50 + rnd() * 150, drop = 14 + rnd() * 20, tail = 30 + rnd() * 50;
      for (let k = 0; k < 5; k++) { const y = top + (turn < 0 ? 34 : 0) + k * 7, x1 = x + run - turn * k * 2.9, x2 = x1 + drop, end = x2 + tail + ((k * 3) % 5) * 7; g.moveTo(x, y); g.lineTo(x1, y); g.lineTo(x2, y + turn * drop); g.lineTo(end, y + turn * drop); g.moveTo(end + 5, y + turn * drop); g.arc(end + 2.5, y + turn * drop, 2.5, 0, 7); }
      x += run + drop + tail + 74;
    }
  },
  blueprint(g, w, h) { // a grid with a heavier line every fifth, and one dimension
    for (let x = 0.5, k = 0; x < w; x += 16, k++) { g.moveTo(x, k % 5 ? h : 0); g.lineTo(x, k % 5 ? h - 6 : h); }
    for (let y = 0.5; y < h; y += 80) { g.moveTo(0, y); g.lineTo(w, y); }
    const y = h * 0.42, a = w * 0.2, b = w * 0.8; g.moveTo(a, y - 9); g.lineTo(a, y + 9); g.moveTo(b, y - 9); g.lineTo(b, y + 9); g.moveTo(a, y); g.lineTo(b, y); g.moveTo(a + 8, y - 4); g.lineTo(a, y); g.lineTo(a + 8, y + 4); g.moveTo(b - 8, y - 4); g.lineTo(b, y); g.lineTo(b - 8, y + 4);
  },
};
for (const c of document.querySelectorAll('.pattern')) new ResizeObserver(() => {
  const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio), g = c.getContext('2d');
  c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr); g.strokeStyle = getComputedStyle(c).color; g.lineWidth = 1; g.beginPath();
  KINDS[c.dataset.kind](g, w, h); g.stroke();
}).observe(c);
</script>
```

### Three small demos for a card

A card with a picture tells. A card with a control proves. One per page is enough.

**A product with a control:** a real range input under a drawn dial, so keys and screen readers work.

```html
<!-- recipe: dial -->
<label class="dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" class="ring"/><g class="knob"><circle cx="60" cy="60" r="42"/><path d="M60 24v14"/></g></svg>
  <span>Window <output>10 ms</output></span><input type="range" min="0" max="4" step="1" value="2" aria-label="Time window"></label>
<style>
.dial { position: relative; display: inline-grid; justify-items: center; gap: 12px; }
.dial svg { width: 150px; fill: none; stroke: var(--ink); stroke-width: 1.5; } .dial .ring { stroke: var(--accent); stroke-width: 6; stroke-dasharray: 1.5 57.150 1.5 57.150 1.5 57.150 1.5 57.150 1.5 116; transform: rotate(150deg); transform-origin: 60px 60px; }
.dial .knob { transform-origin: 60px 60px; rotate: var(--a, 0deg); transition: rotate .32s var(--detent); } .dial .knob circle { fill: var(--surface); } .dial .knob path { stroke: var(--accent); stroke-width: 3; }
.dial output { display: inline-block; min-width: 7ch; font-variant-numeric: tabular-nums; } .dial input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; }
.dial:has(:focus-visible) svg { outline: 2px solid var(--accent); outline-offset: 6px; }
</style>
<script type="module">
const WINDOWS = ['100 \u00b5s', '1 ms', '10 ms', '100 ms', '1 s'];
for (const dial of document.querySelectorAll('.dial')) { const input = dial.querySelector('input'); const set = () => { dial.style.setProperty('--a', `${(input.value - 2) * 60}deg`); dial.querySelector('output').textContent = input.ariaValueText = WINDOWS[input.value]; }; input.addEventListener('input', set); set(); }
</script>
```

**Software:** the visitor runs one real command with real output. Never fake a number here.

```html
<!-- recipe: run -->
<div class="run"><p><code>tap find "no answer"</code><button type="button">Run</button></p><pre role="status" data-out="searching 9 h 02 min of wire 5&#10;1 match at 03:12:44.018&#10;address 0x48 stopped answering"></pre></div>
<style>
.run { border: 1px solid var(--hair); background: var(--surface); font: 13px/1.6 ui-monospace, monospace; } .run p { display: flex; justify-content: space-between; align-items: center; margin: 0; padding: 4px 4px 4px 14px; border-bottom: 1px solid var(--hair); }
.run button { min-height: 40px; padding: 0 16px; border: 0; background: var(--ink); color: var(--paper); font: inherit; cursor: pointer; } .run button:disabled { opacity: .5; }
.run pre { margin: 0; padding: 12px 14px; min-height: 5.200em; font: inherit; color: var(--soft); white-space: pre-wrap; } .run pre:empty::before { content: "Press Run to see what it finds."; }
</style>
<script type="module">
for (const box of document.querySelectorAll('.run')) { const button = box.querySelector('button'), out = box.querySelector('pre');
  button.addEventListener('click', async () => { button.disabled = true; out.textContent = ''; for (const line of out.dataset.out.split('\n')) { await new Promise((r) => setTimeout(r, 260)); out.textContent += `${line}\n`; } button.disabled = false; button.textContent = 'Run again'; }); }
</script>
```

**A service:** before and after, with the user's own two photos taken from the same spot.

```html
<!-- recipe: compare -->
<div class="compare" style="--at:50%"><div class="after" role="img" aria-label="After"></div><div class="before" role="img" aria-label="Before"></div><input type="range" min="0" max="100" value="50" aria-label="Show more of the before picture"></div>
<style>
.compare { position: relative; aspect-ratio: 3 / 2; overflow: hidden; background: var(--hair); } .compare > div { position: absolute; inset: 0; background-size: cover; background-position: 50%; }
.compare .after { background-image: linear-gradient(120deg, #cfc8bb, #8f8a80); } .compare .before { background-image: linear-gradient(120deg, #6d675d, #36332e); clip-path: inset(0 calc(100% - var(--at)) 0 0); } /* put the two photos here */
.compare::after { content: ""; position: absolute; left: var(--at); top: 0; bottom: 0; width: 1px; background: #fff; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .25); pointer-events: none; }
.compare input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: pan-y; } .compare:has(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 3px; }
</style>
<script type="module">
for (const box of document.querySelectorAll('.compare')) box.querySelector('input').addEventListener('input', (e) => box.style.setProperty('--at', `${e.target.value}%`));
</script>
```

For a 3D object, stars or a glow as the centrepiece, the kit has `object.js`, `stars.js` and `glow.js`. A scan copies them to `.webmold/recipes/`.
