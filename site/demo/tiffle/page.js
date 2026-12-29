// Tabs, folds and the phone menu. Everything that moves with the scroll is played by player.js from motion.json.
(() => {
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
// The three times of day stay hidden until the player has put them in place.
const wait = () => $('.stops li').style.opacity === '' ? requestAnimationFrame(wait) : document.documentElement.classList.add('on');
if (document.documentElement.classList.contains('js')) wait();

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
