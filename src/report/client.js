// The little the report does by itself: switch tabs and the screen size, read the timeline under the pointer, and run the small models.
const body = document.body, buttons = [...document.querySelectorAll('[data-show]')];
const show = name => { body.dataset.view = name; buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.show === name)); };
buttons.forEach(b => b.addEventListener('click', () => show(b.dataset.show)));
for (const figure of document.querySelectorAll('.timeline')) {
  const cuts = figure.querySelector('.cuts'), line = cuts.querySelector('u');
  figure.addEventListener('pointermove', e => { const r = cuts.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, on = x >= 0 && x <= 1; line.hidden = !on; if (on) { line.style.left = `${x * 100}%`; line.dataset.at = Math.round(x * figure.dataset.end).toLocaleString('en-US'); line.classList.toggle('late', x > .9); } });
  figure.addEventListener('pointerleave', () => { line.hidden = true; }); line.hidden = true;
}
// A link to something inside a tab opens that tab first.
const tabs = [...document.querySelectorAll('nav [data-tab]')], open = () => { const at = document.getElementById(location.hash.slice(1)), tab = at?.closest('.panel-tab')?.id ?? 'motion', was = body.dataset.tab; body.dataset.tab = tab; tabs.forEach(t => t.setAttribute('aria-current', t.dataset.tab === tab)); if (at && at.id !== tab) at.scrollIntoView(); else if (was && was !== tab) scrollTo({ top: 0, behavior: 'instant' }); };
addEventListener('hashchange', open); open();
for (const m of document.querySelectorAll('[data-model]')) {
  const buttons = [...m.querySelectorAll('button')], kind = m.dataset.model;
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    if (kind === 'open') { b.textContent = m.classList.toggle('on') ? 'Close' : 'Open'; return; }
    if (kind === 'fold') { b.parentElement.classList.toggle('on'); return; }
    buttons.forEach((q, k) => q.setAttribute('aria-pressed', k === i)); m.querySelector('.pill').style.transform = `translateX(${i * 72}px)`; const p = m.querySelector('.pane'); p.replaceWith(p.cloneNode(true));
  }));
}
