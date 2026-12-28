// Puts a finished scan on one page for people: what moves, how, what is proven, and which pictures are needed.
// The page is a file next to the scan. It loads nothing from the internet.
import { readFileSync } from 'node:fs';
import { drawing, plot } from './plot.js';
import { tally } from './tally.js';
import { systemPanel, touchPanel, visualsPanel } from './panels.js';
import { oneLight, shotName, shotSize } from './shots.js';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`, pct = v => `${+(v * 100).toFixed(2)}%`;
const times = text => text.replace(/(\d) ?x (?=[A-Z])/g, '$1 × ').replace(/(\d) ?x ?(?=\d)/g, '$1&nbsp;×&nbsp;'), units = text => text.replace(/(\d) ?(px|ms)\b/g, '$1&nbsp;$2');
/** A number stays on the line of the word it counts. */
const held = text => text.replace(/(^|[ >])(\d+) (?=[a-z])/g, '$1$2&nbsp;');
/** Colors in a note are shown, not spelled out. */
const swatches = text => times(upper(safe(text))).replace(/ (#[0-9a-f]{6}),/gi, '&nbsp;$1,').replace(/#[0-9a-f]{6}\b/gi, c => `<i class="ink-dot" style="background:${c}" title="${c}"></i>`);

const LANES = ['Stays on screen', 'Holds still', 'Follows the scroll', 'Takes turns', 'Plays on time', 'Needs your own'], LATER = new Set(['illustration', 'pattern', 'demo', 'unseen', 'loop', 'cookie', 'random', 'counter']);
const NOTE = { canvas: '3D or canvas', video: 'Video', embed: 'Embedded page', picture: 'Moving picture', pseudo: 'Decoration', illustration: 'Card illustration', pattern: 'Pattern', demo: 'Self-running demo', unseen: 'Plays unseen', loop: 'Loop', cookie: 'Cookie notice', random: 'Random order', counter: 'Counting number' };
const badge = s => !s.proven ? ['open', 'Not proven'] : s.proof.height_resilient ? ['good', 'Proven'] : ['good', 'Proven at this height'];

/** One screen size: its scenes with their drawings, and its notes, sorted into sections. */
function readView(r, list, notes, unexplained) {
  const name = r.view.name, run = r.runs.base, idOf = key => list.find(l => l.key === key)?.id ?? null, mine = q => q.size.includes(name);
  const scenes = [...r.scenes.map(s => ({ ...s, proven: true })), ...r.review.map(s => ({ ...s, proven: false }))].map(s => ({ ...s, where: idOf(r.sections[s.section]?.key), plot: plot(s, run) })).sort((a, b) => (a.plot?.range[0] ?? a.y) - (b.plot?.range[0] ?? b.y));
  const own = [...notes.filter(mine).map(n => ({ ...n, tone: LATER.has(n.what) ? 'later' : 'never', kind: NOTE[n.what] ?? 'Part' })), ...unexplained.filter(mine).map(u => ({ ...u, tone: 'odd', kind: 'Unexplained' }))];
  return { name, title: name === 'mobile' ? 'Phone' : 'Desktop', run, scenes, own, sections: list.filter(l => l.boxes[name]).map(l => ({ ...l, box: l.boxes[name] })) };
}

// ---------- the page as one timeline ----------
/** Bars that overlap get a row of their own. */
function pack(bars) { const ends = []; for (const b of bars.sort((p, q) => p.from - q.from || q.to - p.to)) { let row = ends.findIndex(e => e <= b.from + 1e-6); if (row < 0) row = ends.length; ends[row] = b.to + .004; b.row = row; } return ends.length; }
/** Stretches of scroll that touch become one. */
const merge = list => list.toSorted((a, b) => a[0] - b[0]).reduce((out, q) => { const last = out.at(-1); if (last && q[0] <= last[1] + .001) last[1] = Math.max(last[1], q[1]); else out.push([...q]); return out; }, []);
function timeline(v) {
  const end = Math.max(1, v.run.end), vh = v.run.vh, at = y => Math.min(1, Math.max(0, y / end)), middle = y => at(y - vh / 2), lanes = LANES.map(label => ({ label, bars: [] })), add = (label, bar) => lanes.find(l => l.label === label).bars.push({ ...bar, to: Math.max(bar.to, Math.min(1, bar.from + .007)), from: Math.min(bar.from, .993) });
  for (const s of v.scenes) if (s.plot) add(s.plot.lane, { from: at(s.plot.range[0]), to: at(s.plot.range[1]), tone: s.proven ? 'good' : 'open', href: `#${v.name}-${s.id}`, text: s.plot.title, active: s.plot.active?.map(q => q.map(at)) });
  for (const n of v.own) { const box = n.box ?? v.run.boxes[n.key] ?? v.sections.find(s => s.id === n.where)?.box; if (box) add('Needs your own', { from: middle(box[1]), to: middle(box[1] + box[3]), tone: n.tone, href: n.where ? `#${v.name}-own-${n.where}` : '#own', text: n.kind }); }
  const rows = lanes.filter(l => l.bars.length).map(l => { const deep = pack(l.bars); return `<div class="lane"><span>${l.label}</span><div class="track" style="--deep:${deep}">${l.bars.map(b => `<a class="bar ${b.tone}${b.active ? ' moves' : ''}" href="${b.href}" style="left:${pct(b.from)};width:${pct(b.to - b.from)};--row:${b.row}" title="${safe(b.text)}">${b.active ? merge(b.active).map(([p, q]) => `<i style="left:${pct((p - b.from) / (b.to - b.from))};width:${pct((q - p) / (b.to - b.from))}"></i>`).join('') : ''}</a>`).join('')}</div></div>`; });
  const cuts = v.sections.map(s => ({ id: s.id, from: middle(s.box[1]) })).sort((a, b) => a.from - b.from).filter((c, i, all) => !i || c.from - all[i - 1].from > .012);
  return `<figure class="timeline" data-for="${v.name}" data-end="${v.run.end}"><div class="lane heads"><span>Section</span><div class="track">${cuts.map(c => `<a href="#${v.name}-${c.id}"${c.from > .94 ? ' class="last"' : ''} style="left:${pct(c.from)}">${c.id}</a>`).join('')}</div></div>${rows.join('')}<div class="lane feet"><span>Scroll</span><div class="track"><b>0</b><b>${v.run.end.toLocaleString('en-US')} px</b></div></div><div class="cuts" aria-hidden="true">${cuts.map(c => `<i style="left:${pct(c.from)}"></i>`).join('')}<u></u></div></figure>`;
}

// ---------- one section ----------
function sceneCard(s, view) {
  const p = s.plot, [tone, word] = badge(s), n = s.items.length, [, , w, h] = s.items[0].box; if (!p) return '';
  const facts = [...(p.when ? [`<p>${units(safe(p.when))}</p>`] : []), ...p.lines?.filter(l => l.name).map(l => `<p><b>${l.name}</b>${l.text ? ` ${l.text}` : ''}</p>`) ?? [], ...(s.proven ? [] : [`<p class="why">${safe(s.reason ?? s.proof?.note ?? 'The second look did not agree')}</p>`])];
  return `<article class="scene" id="${view}-${s.id}" tabindex="0"${p.time ? ` style="--t:${Math.round(Math.min(4000, Math.max(300, p.time)))}ms"` : ''}><header><h3>${safe(p.title)}</h3><span class="badge ${tone}">${word}</span></header>${p.lines?.length || p.rows?.length ? drawing({ ...p, title: safe(p.title) }) : ''}<div class="facts">${facts.join('')}</div><footer><code>${s.id}</code><span>${n > 1 ? `${n} parts, first ` : ''}${w} × ${h}</span></footer></article>`;
}
const ownRow = n => `<li class="${n.tone}"><i class="chip"></i><div><h3>${n.kind}</h3><p>${swatches(n.text)}</p>${n.file ? `<img src="${safe(n.file)}" alt="Stills of it" loading="lazy">` : ''}</div></li>`;
function section(s, v) {
  const scenes = v.scenes.filter(q => q.where === s.id), own = v.own.filter(n => n.where === s.id), good = scenes.filter(q => q.proven).length, picture = `sections/${s.id}.${v.name}.jpg`;
  return `<section class="part" id="${v.name}-${s.id}" data-for="${v.name}"><aside><h2>${s.id}</h2><p>${s.box[2]} × ${s.box[3]}</p><p>${scenes.length ? good === scenes.length ? `${many(good, 'scene')}, all proven` : `${good} of ${scenes.length} scenes proven` : 'Nothing moves'}</p></aside><div class="body">${s.pictured ? `<img class="strip" src="${picture}" alt="Section ${s.id} of the reference" loading="lazy">` : ''}${scenes.length ? `<div class="scenes">${scenes.map(q => sceneCard(q, v.name)).join('')}</div>` : ''}${own.length ? `<ul class="own" id="${v.name}-own-${s.id}">${own.map(ownRow).join('')}</ul>` : ''}</div></section>`;
}

// ---------- the shot list ----------
/** A viewfinder in the true shape of the slot. The lit part is what a phone still shows, the cross is where the subject goes. */
function finder(q) {
  const W = 264, H = 168, k = Math.min(W / q.box[2], H / q.box[3]), w = q.box[2] * k, h = q.box[3] * k, x = 0, y = H - h, [a, b] = q.crop.share, pw = w * a, ph = h * b, px = x + (q.crop.side === undefined ? (w - pw) / 2 : q.crop.side * (w - pw)), py = y + (h - ph) / 2, c = Math.min(14, w / 4, h / 4), r = n => +n.toFixed(1);
  const fx = x + w * q.focus.at[0], fy = y + h * q.focus.at[1], corner = (cx, cy, dx, dy) => `M${r(cx + dx * c)} ${r(cy)}H${r(cx)}V${r(cy + dy * c)}`;
  return `<svg class="finder" viewBox="0 0 ${W} ${H}" role="img" aria-label="Frame ${q.ratio}"><rect class="area" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"/>${q.crop.gone ? '' : `<rect class="phone" x="${r(px)}" y="${r(py)}" width="${r(pw)}" height="${r(ph)}"/>`}<path class="thirds" d="M${r(x + w / 3)} ${r(y)}v${r(h)}M${r(x + w * 2 / 3)} ${r(y)}v${r(h)}M${r(x)} ${r(y + h / 3)}h${r(w)}M${r(x)} ${r(y + h * 2 / 3)}h${r(w)}"/><path class="corners" d="${corner(x, y, 1, 1)}${corner(x + w, y, -1, 1)}${corner(x, y + h, 1, -1)}${corner(x + w, y + h, -1, -1)}"/><path class="focus" d="M${r(fx - 6)} ${r(fy)}h12M${r(fx)} ${r(fy - 6)}v12"/></svg>`;
}
function shotList({ list, left }) {
  if (!list.length) return '<p class="quiet">The page has no large pictures, videos or drawings.</p>';
  const one = oneLight(list), groups = [...new Set(list.map(q => q.section))].map(id => { const mine = list.filter(q => q.section === id); return `<div class="set"><aside><h2>${id}</h2>${one ? '' : `<p>${swatches(mine[0].light)}</p>`}</aside><div class="frames">${mine.map(q => `<article>${finder(q)}<h3><code>${q.id}</code> ${times(shotName(q))}</h3><p class="size">${times(shotSize(q))}</p><dl><dt>Framing</dt><dd>${safe(q.framing)}</dd><dt>Focal point</dt><dd>${safe(q.focus.text)}</dd>${q.instead ? `<dt>Instead</dt><dd>${safe(q.instead)}</dd>` : ''}</dl></article>`).join('')}</div></div>`; });
  return groups.join('') + (left ? `<p class="quiet">${left} smaller slots are not shown.</p>` : '');
}

/** The whole page as text. `pictured` are the picture files that exist, such as "01.desktop.jpg". */
export function report({ url, coverage, results, list, notes, unexplained, verdict, shots, made = null, scanned, pictured }) {
  // One part that cannot be drawn must not take the others with it.
  const draw = job => { try { return job(); } catch { return null; } }, touch = made?.touch && draw(() => touchPanel(made.touch)), system = made?.system && draw(() => systemPanel(made.system)), drawn = draw(() => visualsPanel(made?.drawn ?? [])) ?? '', tabs = [['motion', 'Motion'], ...(touch ? [['touch', 'Interactions']] : []), ...(system ? [['system', 'Design system']] : []), ['visuals', 'Visuals and shots']];
  const views = results.map(r => readView(r, list, notes, unexplained)), host = new URL(url).host.replace(/^www\./, '') || url.split('/').pop(), all = views.flatMap(v => v.scenes), good = all.filter(s => s.proven).length, n = tally(coverage);
  for (const v of views) for (const s of v.sections) s.pictured = pictured.has(`${s.id}.${v.name}.jpg`);
  const never = n.never.total, later = n.later.total, odd = n.odd, rest = [never && `${many(never, 'part')} can't be molded`, later && `${later} ${later === 1 ? 'is' : 'are'} left to you`, odd && `${odd} could not be explained`].filter(Boolean), path = new URL(url).pathname.replace(/\/$/, '');
  const lost = views.map(v => ({ v, own: v.own.filter(n => !v.sections.some(s => s.id === n.where)) })).filter(q => q.own.length);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>How ${safe(host)} moves</title><style>${read('report.css')}${read('panels.css')}${touch?.css ?? ''}</style></head>
<body data-view="${views[0].name}">
<header class="top"><b>webmold</b><nav>${tabs.map(([id, name], i) => `<a href="#${id}" data-tab="${id}" aria-current="${!i}">${name}</a>`).join('')}</nav>${views.length > 1 ? `<div class="switch" role="group" aria-label="Screen size">${views.map((v, i) => `<button type="button" data-show="${v.name}" aria-pressed="${!i}">${v.title}</button>`).join('')}</div>` : ''}</header>
<main>
<div class="panel-tab" id="motion">
<section class="hero"><h1>${safe(host)}${path && url.startsWith('http') ? `<small>${safe(path)}</small>` : ''}</h1><p class="lead"><b>${all.length ? `${good} of ${all.length} scenes proven.` : 'Nothing on this page moves with the scroll.'}</b> ${all.length ? 'Proven means it was rebuilt from this scan and matched the live page within 5%.' : ''}${rest.length ? ` ${held(upper(sentence(rest)))}.` : ''}</p>${verdict ? `<p class="verdict">${safe(verdict)}</p>` : ''}${views.map(timeline).join('')}</section>
<div id="sections">${views.map(v => v.sections.map(s => section(s, v)).join('')).join('')}</div>
${lost.length ? `<section class="part" id="own"><aside><h2>Page</h2><p>Not tied to one section</p></aside><div class="body">${lost.map(({ v, own }) => `<ul class="own" data-for="${v.name}">${own.map(ownRow).join('')}</ul>`).join('')}</div></section>` : ''}
</div>
${touch ? `<div class="panel-tab" id="touch">${touch.html}</div>` : ''}
${system ? `<div class="panel-tab" id="system">${system}</div>` : ''}
<div class="panel-tab" id="visuals">
${drawn ? `<header class="intro"><h2>Drawn and moving parts</h2><p>What cannot be copied, and how to build your own. The recipes are in <code>.webmold/recipes</code>.</p></header>${drawn}` : ''}
<section class="shots" id="shots"><header><h2>The shot list</h2><p>Every place that needs a picture of your own. The lit area is what a phone still shows. The cross is the focal point.</p>${oneLight(shots.list) ? `<p>${swatches(oneLight(shots.list))}</p>` : ''}</header>${shotList(shots)}</section>
</div>
</main>
<footer class="end"><p>Next, tell your coding agent:</p><blockquote>Rebuild ${safe(host)} for my brand with the webmold skill.</blockquote><p class="quiet">Scanned ${scanned}. This page shows pictures of someone else's site. Keep it to yourself.</p></footer>
<script>${read('client.js')}</script>
</body></html>
`;
}
const upper = s => s[0].toUpperCase() + s.slice(1), sentence = list => list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];
