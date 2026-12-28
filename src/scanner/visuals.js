// Canvases, videos, 3D scenes and large drawings cannot be copied. This decides what each one is for and writes a brief for building
// an original one: how it is staged, lit and moved, and which of our small recipes to start from.
import { hueGap, lch } from './color.js';
import { alone, media, sheet, study } from '../page/media.js';

const MOST = 8;
const TECH = [[/three(\.module|\.core)?(\.min)?\.js|three\.js|react-three-fiber/i, 'three.js'], [/react-three-fiber/i, 'React Three Fiber'], [/spline/i, 'Spline'], [/\.riv$|\brive\b|rive-/i, 'Rive'], [/lottie/i, 'Lottie'], [/unicorn\.?studio/i, 'Unicorn Studio'], [/babylon/i, 'Babylon.js'], [/pixi/i, 'PixiJS'], [/ogl(\.min)?\.js/i, 'OGL'], [/gsap/i, 'GSAP']];
/** What the element gives away first, then what the page as a whole has loaded. */
function technology(m, names) {
  const own = TECH.filter(([re]) => m.signs.some(s => re.test(s))).map(q => q[1]); if (own.length) return own; if (m.kind !== 'canvas') return m.scrubbed ? ['moved by the scroll'] : []; const loaded = names.filter(n => n !== 'GSAP');
  return /webgl|webgpu|offscreen/.test(m.context) ? (loaded.length ? loaded : ['raw WebGL']) : m.context === '2d' ? ['Canvas 2D'] : loaded;
}

/** Takes up to three pictures of every such area while the page scrolls past it. One that cannot be photographed keeps the facts we have. */
export async function sample({ page, desk, shoot, pass, sections, view, left, warn }) {
  const found = await page.evaluate(media, { sections }), size = m => Math.min(m.box[2], view.width) * Math.min(m.box[3], view.height), rank = { canvas: 0, video: 1, drawing: 2, embed: 3 };
  // Drawings stacked exactly on top of each other are one picture in several layers.
  for (const m of found) if (m.kind === 'drawing') { const under = found.find(o => o !== m && !o.gone && o.kind === 'drawing' && o.section === m.section && o.box.every((n, i) => Math.abs(n - m.box[i]) < 24)); if (under) { m.gone = true; under.layers = (under.layers ?? 1) + 1; under.parts += m.parts; under.words += m.words; under.moves ||= m.moves; under.gradients += m.gradients; } }
  const list = found.filter(m => !m.gone && size(m) >= 14000 && m.box[0] < view.width && m.box[0] + m.box[2] > 0).sort((a, b) => rank[a.kind] - rank[b.kind] || size(b) - size(a)).slice(0, MOST + 6);
  for (const m of list.slice(0, MOST)) {
    if (m.kind === 'embed' || left() < 2500) continue;
    try {
      await page.evaluate(alone, m.key); // no text, menu or cookie notice in front of it
      const top = m.stays ? 0 : Math.max(0, m.box[1] - view.height * .75), low = m.stays ? view.height * 2 : m.box[1] + m.box[3] - view.height * .25, shots = [], at = y => page.evaluate(async ({ y, key }) => { const W = window.__webmold; W.jump(y); await W.wait(260, 33); const e = W.spots.get(key) || W.find(key); if (!e) return null; const b = e.getBoundingClientRect(), x = Math.max(0, b.left), t = Math.max(0, b.top); return { x: x + scrollX, y: t + scrollY, width: Math.min(innerWidth, b.right) - x, height: Math.min(innerHeight, b.bottom) - t }; }, { y: Math.round(y), key: m.key });
      const take = async y => { const r = await at(y); return r && r.width >= 40 && r.height >= 40 ? { r, shot: await shoot(r) } : null; };
      const middle = await take((top + low) / 2); if (!middle?.shot) continue; shots.push(middle.shot);
      // Does it move by itself, and does it answer the pointer?
      await pass(400); const later = await shoot(middle.r); if (later) m.own = (await desk.evaluate(study, { shots: [middle.shot, later] })).changes[0];
      if (m.kind === 'canvas' && later) { const { x, y, width, height } = middle.r, sy = await page.evaluate(() => scrollY); await page.mouse.move(x + width * .2, y - sy + height * .3); await pass(120); await page.mouse.move(x + width * .8, y - sy + height * .7, { steps: 4 }); await pass(400); const moved = await shoot(middle.r); if (moved) m.pointer = (await desk.evaluate(study, { shots: [later, moved] })).changes[0]; await page.mouse.move(2, view.height / 2); }
      const first = await take(top + (low - top) * .18), last = await take(top + (low - top) * .82); if (first?.shot) shots.unshift(first.shot); if (last?.shot) shots.push(last.shot);
      m.look = await desk.evaluate(study, { shots: shots.length === 1 ? shots : [middle.shot, ...shots.filter(s => s !== middle.shot)] }); m.frames = shots.length; m.picture = await desk.evaluate(sheet, { shots, width: Math.min(300, Math.round(view.width * .4)) });
    } catch (e) { warn(`picture of a ${m.kind}`, e.message); }
    await page.evaluate(alone, null).catch(() => {});
  }
  return list;
}

// ---------- what it is for ----------
const has = v => typeof v === 'number', hexed = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).concat(1);
function archetype(m) {
  const l = m.look; if (m.kind === 'demo') return 'interface'; if (m.kind === 'embed') return 'embed';
  if (m.kind === 'drawing') return m.words >= 4 && m.frame !== 'full width' ? 'interface' : 'drawing';
  if (!l || l.blank) return m.kind === 'video' ? 'film' : 'unknown'; const screen = l.sharp > .012 && l.flat * .6 + l.straight > .8, hues = l.colors.map(c => lch(hexed(c))).filter(c => c.c > .09).reduce((out, c) => out.some(h => hueGap(h, c.h) < 28) ? out : [...out, c.h], []).length; // screens are flat areas with straight edges
  if (m.kind === 'video') return screen ? 'interface' : 'film'; if (l.specks > 2.5 && l.flat > .6) return 'stars'; if (l.sharp < .012 || (hues >= 3 && l.sharp < .1)) return 'glow'; /* soft, or three hues that run into each other */ return screen && m.frame !== 'full width' ? 'interface' : 'object';
}
const LIGHT = l => !l ? null : `${l.light < .22 ? 'Low key, mostly dark' : l.light > .72 ? 'High key, mostly light' : 'Mid tones'}, ${l.vivid < .06 ? 'close to monochrome' : l.warm > .04 ? 'warm' : l.warm < -.04 ? 'cool' : 'neither warm nor cool'}${l.vivid > .3 ? ', strongly colored' : ''}`;
function energy(m) {
  const own = m.own ?? 0, turn = Math.max(0, ...(m.look?.changes ?? [])), out = []; if (m.scrubbed) out.push('the scroll plays it'); if (own > .3) out.push('moves a lot by itself'); else if (own > .05) out.push('drifts by itself'); else if (own > .008) out.push('hardly moves by itself');
  if (has(m.pointer) && m.pointer > Math.max(.03, own * 1.7)) out.push('answers the pointer'); if (!m.scrubbed && m.kind === 'canvas' && turn > Math.max(.08, own * 2)) out.push('changes as you scroll'); return out.length ? out.join(', ') : m.look ? 'stands still' : 'not seen moving';
}
const speed = m => +Math.min(.16, Math.max(.015, (m.own ?? .05) * .3)).toFixed(3);
/** What to build, step by step, and the call that starts the recipe with the measured values. */
function build(kind, m) {
  const [, , w, h] = m.box, l = m.look, alive = energy(m), pointer = /pointer/.test(alive), n = l?.colors.length ?? 3, words = m.headline ? 'A headline stands on it, so keep the third behind the words calm and check the contrast there.' : m.words ? 'Small text stands on it. Keep it quiet there.' : null, off = 'With reduced motion it draws one frame and stops. The recipe does that.';
  if (kind === 'glow') return { recipe: 'glow.js', call: `glow(canvas, { colors: ['var(--bg-canvas)', 'your deep hue', 'your light hue'], speed: ${speed(m)}, scale: ${l && l.sharp < .003 ? 1 : 1.8}${pointer ? ', pointer: true' : ''} })`, steps: [`Fill ${w}x${h} with ${Math.min(3, n)} colors of your own at the same lightness as the ones listed.`, m.masked ? 'Fade its edge out with a mask, as the reference does.' : 'Let it end in the exact background color, so no edge shows.', 'Lay grain.css over it at 4 to 8%, or the soft gradient shows bands.', words, 'Give the canvas a CSS radial gradient as its background. That is what a browser without WebGL shows.', off] };
  if (kind === 'stars') return { recipe: 'stars.js', call: `stars(canvas, { color: 'var(--text-primary)', count: ${Math.round(Math.min(700, Math.max(80, l.specks * w * h / 9000)))}, drift: ${m.own > .05 ? 10 : 3}, twinkle: ${m.own > .01 ? .6 : .2} })`, steps: ['Few bright points, many faint ones. The recipe varies the size with the depth.', words, off] };
  if (kind === 'object') return { recipe: 'object.js', call: `object(canvas, { shape: '${l && l.straight > .45 ? 'slabs' : 'body'}', fov: ${m.fills ? 24 : 30}, turn: ${/scroll/.test(alive) ? 1.6 : .5}, lean: ${pointer ? .22 : .08} })`, steps: ['Choose one thing from the brand\'s own world and build it from a few simple shapes. The starting shape is only there to set the light.', `Frame it ${m.frame === 'full width' ? 'across the whole width, with the subject to one side of the text' : `on the ${m.frame === 'centered' ? 'middle axis' : m.frame}`}, filling about two thirds of the height.`, `Light: ${LIGHT(l)?.toLowerCase() ?? 'one warm key and a rim from behind'}. One key light, one rim light in the accent color, little fill.`, words, 'At most 1.75 times the screen resolution, and nothing drawn while it is off the screen. The recipe does both.', off] };
  if (kind === 'interface') return { recipe: null, call: null, steps: ['Build the real thing in HTML and CSS: live text, real buttons, your own product and your own data. Never a picture of a screen.', `Keep its frame: ${w}x${h}${m.radius ? `, corners ${m.radius >= 999 ? 'round' : `${m.radius}px`}` : ''}. Use the type and surface steps from DESIGN.md, one step smaller than the page around it.`, alive !== 'stands still' && alive !== 'not seen moving' ? 'Let it play a short story of three states, such as empty, working and done, with a pause of 2 seconds on each. Stop it when the pointer is over it.' : 'Give it at least one thing that answers a click or a hover.', 'Every label in it is true. No invented customers, names or numbers.'] };
  if (kind === 'film') return { recipe: null, call: null, steps: [m.scrubbed ? 'The scroll plays this one. Build it as a pinned block with 3 to 5 stills that fade into each other, or as an SVG or CSS drawing with a scroll scene.' : `Use your own footage: ${m.seconds && m.seconds < 12 ? `${m.seconds} s` : '4 to 8 s'}, silent, one slow movement, ending on the frame it began with.`, 'No footage? One strong still with a slow push in, scale 1 to 1.04 over 12 s, does the job.', words, 'Add a poster picture, `muted playsinline`, and do not autoplay with reduced motion.'] };
  if (kind === 'drawing') return { recipe: null, call: null, steps: [m.layers > 1 ? `Draw your own scene in SVG, in ${m.layers} layers from far to near. Move the far ones less than the near ones as the page scrolls: the section file says how much.` : 'Draw your own in SVG, with lines as heavy as the strokes of your headline.', m.moves ? 'The reference moves it. Draw the lines in with stroke-dashoffset once it comes into view.' : null, `Colors from DESIGN.md only: ${m.gradients ? 'one gradient, the rest flat' : 'flat, no gradients'}.`] };
  if (kind === 'embed') return { recipe: null, call: null, steps: ['A page inside the page. Use your own, or a still that links to it.'] };
  return { recipe: 'glow.js', call: null, steps: ['It stayed empty in the scan, so look at it in a browser first. If it is light or fog, start from glow.js. If it is a thing, from object.js.'] };
}
const NAME = { glow: 'Field of light', stars: 'Points of light', object: '3D object', interface: 'Product interface', film: 'Film', drawing: 'Drawing', embed: 'Embedded page', unknown: 'Canvas, not seen' };

/** `list` comes from sample(), `demos` are the self-running parts the motion scan found, `names` the libraries the page has loaded. */
export function briefs({ list, demos = [], names = [], sectionOf = i => i, scrubbed = [] }) {
  const near = (a, b) => Math.abs(a[0] - b[0]) < 40 && Math.abs(a[1] - b[1]) < 60 && Math.abs(a[2] - b[2]) < 60, inside = (a, b) => a.startsWith(b + '>'), own = demos.filter(d => d.box && d.box[2] >= 220 && d.box[3] >= 140 && !list.some(m => near(m.box, d.box) || inside(m.key, d.key))).slice(0, 6).map(d => ({ kind: 'demo', key: d.key, box: d.box, where: d.where, signs: [], blend: 'normal', opacity: 1, radius: 0, frame: 'centered', words: 0, own: .06 }));
  return [...list.filter(m => m.kind !== 'embed' || m.box[2] * m.box[3] > 60000), ...own].sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0]).map((m, i) => {
    m.scrubbed = scrubbed.includes(m.key); const kind = archetype(m), { recipe, call, steps } = build(kind, m);
    return { id: `V${i + 1}`, section: m.where ?? sectionOf(m.section), kind, name: NAME[kind], source: m.kind, ...(m.layers ? { layers: m.layers } : {}), made_with: technology(m, names), box: m.box, ratio: +(m.box[2] / m.box[3]).toFixed(2), frame: m.frame, fills_screen: !!m.fills, stays: !!m.stays, blend: m.blend, opacity: m.opacity, corners: m.radius, fades_at_edge: !!m.masked, text_on_it: m.words, energy: energy(m), light: LIGHT(m.look), colors: m.look?.colors ?? [], ...(m.seconds ? { seconds: m.seconds } : {}), frames: m.frames ?? 0, picture: m.picture, recipe, call, build: steps.filter(Boolean) };
  });
}

/** The part of shots.md about things that cannot be photographed. */
export function visualsText(list, host) {
  if (!list.length) return ''; const out = ['', '## Drawn and moving parts', `What ${host} draws with canvas, video or code, and how to build your own. Same staging, light and pace, another subject. Recipes are in \`.webmold/recipes/\`: copy what you use, then change it until it belongs to the brand.`];
  for (const v of list) out.push('', `### ${v.id}: ${v.name}, section ${v.section ?? '-'}`, `- Was: ${v.source === 'demo' ? 'a part that plays by itself' : v.source}${v.layers ? ` in ${v.layers} layers` : ''}${v.made_with.length ? `, ${v.made_with.join(', ')}` : ''}. ${v.box[2]} x ${v.box[3]} at ${v.box[0]},${v.box[1]}, ${v.frame}${v.stays ? ', stays on screen' : ''}${v.blend !== 'normal' ? `, blend mode ${v.blend}` : ''}${v.opacity < 1 ? `, opacity ${v.opacity}` : ''}`, `- Movement: ${v.energy}`, ...(v.light ? [`- Light: ${v.light}. Colors ${v.colors.join(' ')}`] : []), ...(v.file ? [`- Pictures: ${v.file}`] : []), ...v.build.map((s, i) => `${i + 1}. ${s}`), ...(v.call ? ['', '```js', `import { ${v.recipe.split('.')[0]} } from './${v.recipe}';`, v.call, '```'] : []));
  return out.join('\n') + '\n';
}
