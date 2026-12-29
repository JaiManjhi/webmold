// The whole page in one file. No library: the scroll position goes in, a few transforms come out.
(() => {
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const moving = document.documentElement.classList.contains('js');
const clamp = (v) => Math.max(0, Math.min(1, v)), part = (p, from, to) => clamp((p - from) / (to - from));
const soft = (t) => t * t * (3 - 2 * t); // starts and ends gently

if (moving) {
  const climb = $('.climb'), track = $('.track'), world = $('.world'), far = $('.far'), mid = $('.mid'), tip = $('.tip'), ball = $('.ball'), spin = $('svg', ball), hello = $('.hello'), stops = $$('.stops li'), flat = $('.flat'), inner = $('.inner');
  const when = [[.17, .23, .34, .40], [.45, .51, .62, .68], [.78, .84, 2, 3]]; // each height: starts to come, is here, starts to go, has gone
  let size, waiting = false;
  const measure = () => {
    const css = getComputedStyle(climb), px = (name) => parseFloat(css.getPropertyValue(name)) / 100 * stageHeight;
    const stageHeight = $('.stage').offsetHeight;
    size = { top: climb.offsetTop, run: track.offsetHeight - stageHeight, ext: px('--ext'), rise: px('--rise'), flat: flat.offsetTop + $('.back').offsetTop, slide: innerWidth < 768 ? .62 : .72, wide: $('.outer').getBoundingClientRect().width, vh: innerHeight };
  };
  const draw = () => {
    waiting = false;
    const p = clamp((scrollY - size.top) / size.run), one = soft(part(p, .28, .54)), two = soft(part(p, .60, .86));
    mid.style.transform = `translateY(${-one * size.ext}px)`;
    tip.style.transform = `translateY(${-two * size.ext}px)`;
    world.style.transform = `translateY(${(one + two) * size.rise}px)`;
    far.style.transform = `translateY(${(one + two) * size.rise * .35}px)`;
    const roll = part(p, .88, 1); ball.style.transform = `translateX(${-roll * size.vh * .16}px)`; spin.style.transform = `rotate(${-roll * 170}deg)`;
    const gone = part(p, .06, .15); hello.style.opacity = 1 - gone; hello.style.transform = `translateY(${-gone * 48}px)`; hello.style.visibility = gone === 1 ? 'hidden' : '';
    stops.forEach((el, k) => { const [a, b, c, d] = when[k], come = part(p, a, b), go = part(p, c, d); el.style.opacity = come * (1 - go); el.style.transform = `translateY(${(1 - come) * 48 - go * 48}px)`; });
    const home = part(scrollY, size.flat - size.vh * .85, size.flat - size.vh * .85 + size.vh * .5); inner.style.transform = `translateX(${(1 - home) * size.wide * size.slide}px)`;
  };
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
  measure(); draw();
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { measure(); ask(); });
  document.fonts.ready.then(() => { measure(); ask(); });
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { e.target.classList.add('in'); me.disconnect(); } }, { rootMargin: '0px 0px -22% 0px' }).observe($('.cards'));
}

// Tabs
const list = $('.tabs'), tabs = $$('[role="tab"]', list), mark = $('i', list);
let now = tabs[0];
const place = () => { mark.style.transform = `translateX(${now.offsetLeft}px) scaleX(${now.offsetWidth / 100})`; };
const show = (tab) => { now = tab; for (const t of tabs) { t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = t !== tab; } place(); };
list.addEventListener('click', (e) => { const t = e.target.closest('[role="tab"]'); if (t && t !== now) { $('.panes').classList.add('live'); show(t); } });
list.addEventListener('keydown', (e) => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step) { const t = tabs[(tabs.indexOf(now) + step + tabs.length) % tabs.length]; $('.panes').classList.add('live'); show(t); t.focus(); } });
show(now); document.fonts.ready.then(place); new ResizeObserver(place).observe(list);
requestAnimationFrame(() => requestAnimationFrame(() => list.classList.add('live')));

// Folds
$('.folds').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', open); b.nextElementSibling.inert = !open; });

// The phone menu
const menu = $('.menu'), button = $('.menu-open');
const set = (open, focus) => { menu.classList.toggle('open', open); menu.inert = !open; button.setAttribute('aria-expanded', open); button.textContent = open ? 'Close' : 'Menu'; document.documentElement.style.overflow = open ? 'hidden' : ''; if (focus) button.focus(); };
button.addEventListener('click', () => set(!menu.classList.contains('open')));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) set(false, true); });
matchMedia('(min-width: 768px)').addEventListener('change', () => set(false));
})();
