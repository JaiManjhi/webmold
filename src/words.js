// Puts scenes and notes into short, plain words for the agent and the person reading page.md.
import { sayRule } from './rules.js';

const PARTS = { tx: 'moves sideways', ty: 'moves', tz: 'moves in depth', sx: 'width scale', sy: 'height scale', rz: 'rotates', ry: 'turns (Y)', rx: 'tilts (X)', op: 'opacity', blur: 'blur', dash: 'line drawing', bgX: 'background x', bgY: 'background y', w: 'width', h: 'height' };
const UNIT = { tx: 'px', ty: 'px', tz: 'px', rz: '°', ry: '°', rx: '°', blur: 'px', dash: 'px', bgX: 'px', bgY: 'px', w: 'px', h: 'px' };
const tidy = n => +(+n).toFixed(Math.abs(n) < 3 ? 2 : 0);

function linkedParts(ch) {
  const said = [], has = n => ch.find(c => c.c === n), same = (a, b) => a && b && JSON.stringify(a.ramps.map(r => [tidy(r.from), tidy(r.to)])) === JSON.stringify(b.ramps.map(r => [tidy(r.from), tidy(r.to)]));
  const even = same(has('sx'), has('sy')); let color = 0;
  for (const c of ch) {
    if (even && c.c === 'sy') continue;
    if (/^(bg[RGBA]|ink[RGBA])$/.test(c.c)) { color |= c.c.startsWith('bg') ? 1 : 2; continue; }
    if (/^c[1-4]$/.test(c.c)) { if (!said.includes('clip shape')) said.push('clip shape'); continue; }
    said.push(`${even && c.c === 'sx' ? 'scale' : PARTS[c.c] || c.c} ${[c.ramps[0].from, ...c.ramps.map(r => r.to)].map(tidy).join(' → ')}${UNIT[c.c] || ''}`);
  }
  if (color & 1) said.push('background color'); if (color & 2) said.push('text color');
  return said.join(', ');
}

const PROP = { filter: 'blur', backgroundColor: 'background color', color: 'text color', clipPath: 'clip shape', strokeDashoffset: 'line drawing', boxShadow: 'shadow' };
/** What a timed move looks like. Exact curves stay in motion.json, because the player reads them from there. */
function frameWords(part) {
  const a = part.frames[0], z = part.frames[part.frames.length - 1], said = [];
  for (const k of Object.keys(a).filter(q => q !== 'offset' && q !== 'easing')) {
    if (k === 'opacity') { said.push(+a[k] < +z[k] ? 'fades in' : 'fades out'); continue; }
    if (k !== 'transform' && k !== 'translate' && k !== 'scale') { said.push(PROP[k] || k); continue; }
    const text = String(a[k] === 'none' ? z[k] : a[k]), move = /translate(?:3d|X|Y)?\(([^)]*)\)/.exec(text), size = /scale(?:3d|X|Y)?\(([\d.]+)/.exec(text), turn = /rotate[XYZ]?\((-?[\d.]+)deg/.exec(text);
    const far = move && move[1].split(',').map(q => q.trim()).filter(q => parseFloat(q));
    if (far?.length) said.push(`moves ${far[0].replace('-', '')}`); if (size && +size[1] !== 1) said.push(`scales from ${+(+size[1]).toFixed(2)}`); if (turn && +turn[1]) said.push(`turns ${Math.round(turn[1])}°`);
  }
  return { said: said.join(' and ') || 'changes', time: `${Math.round(part.duration)}ms` };
}
function timedWords(parts) {
  const by = new Map(); for (const { said, time } of parts.map(frameWords)) by.set(time, [...(by.get(time) || []), said]);
  return [...by].map(([time, said]) => `${said.join(' and ')}, ${time}`).join('; ');
}

/** Which element a scene is about: its size and place on the page. */
export function sceneItem(scene) {
  const n = scene.items.length, [x, y, w, h] = scene.items[0].box;
  return `${n > 1 ? `${n} x ` : ''}${w}x${h} at ${x},${y}`;
}

/** The parts of a sequence one by one, because each needs a label of its own. Look-alikes in a row share a line. */
export function sceneParts(scene, most = 14) {
  const rows = []; scene.items.forEach((item, i) => {
    const said = timedWords(scene.steps.filter(q => q.i === i).flatMap(q => q.parts)), [x, y, w, h] = item.box, last = rows.at(-1);
    if (last && last.said === said && Math.abs(last.w - w) <= 40 && Math.abs(last.h - h) <= 4) last.to = i + 1; else rows.push({ from: i + 1, to: i + 1, said, w, h, x, y });
  });
  return [...rows.slice(0, most).map(r => `  .${r.from}${r.to > r.from ? ` to .${r.to}` : ''}: ${r.to > r.from ? `${r.to - r.from + 1} x ` : ''}${r.w}x${r.h} at ${r.x},${r.y}, ${r.said}`), ...(rows.length > most ? [`  and ${rows.length - most} more like these, further down`] : [])];
}

/** What a scene does, in one line. */
export function sceneLine(scene, names) {
  const say = r => sayRule(r, names);
  if (scene.type === 'bar') return `stays on screen. CSS: ${scene.fixed ? 'position: fixed' : 'position: sticky'}; ${scene.css}`;
  if (scene.type === 'pin') return `pinned for ${scene.y1 - scene.y0}px of scroll. CSS: position: sticky; ${scene.css}`;
  if (scene.type === 'steps') return `one active at a time, ${scene.prop === 'opacity' ? 'opacity' : PROP[scene.prop] || scene.prop}, ${Math.round(scene.duration)}ms. Next when ${say(scene.rules[0])}`;
  if (scene.type === 'scroll') { const first = scene.ch[0].ramps[0], last = scene.ch[0].ramps[scene.ch[0].ramps.length - 1]; return `with the scroll: ${linkedParts(scene.ch)}. From ${say(first.start)} to ${say(last.end).replace(/^scroll /, '')}${scene.lag > 60 ? `, trailing by ${scene.lag}ms` : ''}`; }
  if (scene.type === 'sequence') {
    const last = Math.max(...scene.steps.map(q => q.delay));
    return `a sequence of ${scene.items.length} part${scene.items.length > 1 ? 's' : ''}${last >= 100 ? ` over ${(last / 1000).toFixed(1)}s` : ''}, ${scene.trigger === 'load' ? '' : scene.replay ? 'each time ' : 'once '}${say(scene.trigger)}`;
  }
  const waits = [...new Set(scene.delays)].filter(Boolean);
  return `${timedWords(scene.parts)}${waits.length ? `, one after another` : ''}, ${scene.trigger === 'load' ? '' : scene.replay ? 'each time ' : 'once '}${say(scene.trigger)}`;
}

const TECH = [[/splinecode|spline\.design|splinetool/i, 'Spline'], [/\.riv$|rive[-.@/]/i, 'Rive'], [/\.lottie$|lottie/i, 'Lottie'], [/unicorn\.?studio/i, 'Unicorn Studio'], [/three(\.module|\.core)?(\.min)?\.js/i, 'three.js'], [/babylon/i, 'Babylon.js'], [/pixi/i, 'PixiJS'], [/ogl/i, null]];
const GLOBALS = { __THREE__: 'three.js', THREE: 'three.js', BABYLON: 'Babylon.js', PIXI: 'PixiJS', UnicornStudio: 'Unicorn Studio', bodymovin: 'Lottie', lottie: 'Lottie' };
const TAGS = { 'spline-viewer': 'Spline', 'rive-canvas': 'Rive', 'dotlottie-player': 'Lottie', 'dotlottie-wc': 'Lottie', 'lottie-player': 'Lottie', 'model-viewer': '<model-viewer>' };
const MODELS = /\.(glb|gltf|drc|ktx2|basis|hdr|exr|usdz|obj|fbx)$/i;

export function technology({ things, files }) {
  const names = new Set([...things.globals.map(g => GLOBALS[g]), ...things.tags.map(t => TAGS[t]), ...TECH.filter(([re]) => files.some(f => re.test(f))).map(q => q[1])].filter(Boolean));
  return { names: [...names], models: files.filter(f => MODELS.test(f)).length };
}

const amount = v => v > .4 ? 'moves a lot' : v > .08 ? 'clearly moves' : v > .01 ? 'moves slightly' : 'barely moves';
const place = (box, stays, view) => `${box[2]}x${box[3]}${stays ? ', stays on screen' : ''}${box[2] * box[3] > .7 * view.width * view.height ? ', covers most of the screen' : ''}`;

/** Everything we found but will not mold, in words. Returns [{ id, where, text, picture }]. */
export function cannotMold({ look, view, coarse, sectionOf }) {
  const { things, stills } = look, tech = technology(look), out = [], used = things.canvases.length ? tech.names : [];
  const mostly = things.canvases.find(c => c.box[2] * c.box[3] > .7 * view.width * view.height);
  for (const c of things.canvases) {
    if (c.box[2] * c.box[3] < 4000) continue;
    const s = stills.find(q => q.key === c.key), kind = /webgl|webgpu/.test(c.kind) ? '3D (WebGL)' : c.kind === '2d' ? 'canvas drawing' : c.kind === 'offscreen' ? 'canvas drawn in the background' : 'canvas';
    out.push({ what: 'canvas', key: c.key, where: sectionOf(c.box, c.key), picture: s?.picture, text: `${kind}${used.length ? `, made with ${used.join(' and ')}` : ''}${tech.models && /webgl/.test(c.kind) ? `, loads ${tech.models} 3D model or texture files` : ''}. ${place(c.box, c.stays, view)}.${s ? ` Main colors ${s.colors.join(' ')}. Left alone, it ${amount(s.own)}.` : ''} Make something original instead: a still image, a CSS gradient or your own scene.` });
  }
  for (const v of things.videos) {
    const rows = coarse.videos.find(q => q.key === v.key)?.rows || [], scrubbed = rows.length > 3 && rows.every(r => r[2]) && new Set(rows.map(r => r[1])).size > 3;
    out.push({ what: 'video', key: v.key, where: sectionOf(v.box, v.key), text: `Video, ${place(v.box, v.stays, view)}${v.seconds ? `, ${v.seconds}s` : ''}${v.loop ? ', loops' : ''}. ${scrubbed ? 'The scroll drives its playback, which WebMold cannot mold yet.' : 'Use your own video or a photo in the same frame.'}` });
  }
  for (const f of things.frames) out.push({ what: 'embed', key: f.key, where: sectionOf(f.box, f.key), text: `Embedded page (iframe), ${place(f.box, f.stays, view)}. WebMold cannot see inside it.` });
  for (const g of [...things.gifs, ...things.drawn]) out.push({ what: 'picture', key: g.key, where: sectionOf(g.box, g.key), text: `Moving picture (GIF or animated SVG), ${place(g.box, g.stays, view)}. Its movement is not read.` });
  const alone = look.wheel?.moves && things.end < view.height * .3;
  const verdict = alone ? `The page does not scroll. A script listens to the wheel and moves ${mostly ? 'a 3D scene' : 'the picture'} instead. WebMold cannot mold that motion.`
    : things.inner && things.end < view.height * .3 ? 'The page scrolls inside an inner box, not as a page. WebMold cannot read that motion yet.'
    : things.end < view.height * .3 && mostly ? 'The page does not scroll, and one canvas covers most of it. WebMold cannot mold what the canvas draws.'
    : mostly?.stays && /webgl|webgpu|offscreen/.test(mostly.kind) ? 'A 3D scene fills the screen behind this page. WebMold molds only the HTML in front of it.' : null;
  return { notes: out, verdict, tech };
}

/** A part of the page that plays by itself, such as a product demo or typing text. */
export const demoLine = d => `Plays by itself on a clock, not with the scroll: ${d.box[2]}x${d.box[3]}, at least ${d.parts} part${d.parts === 1 ? '' : 's'} changing. Its steps are not read. Rebuild it as your own small demo or a video.`;

/** A dense grid of tiny look-alikes. One line, however many there are. */
export const patternLine = p => `Decorative pattern of ${p.count} tiny look-alike ${p.tag} shapes, ${p.box[2]}x${p.box[3]}. Not individually tracked. Draw your own with a CSS background or one image.`;
/** Small moving parts inside a card. */
export const cardLine = (card, parts) => `Small animated illustration inside a ${card.box[2]}x${card.box[3]} card, ${parts} moving part${parts === 1 ? '' : 's'}. Not promised: put your own product picture there.`;

/** Motion nobody sees, because it plays above or far below the screen. */
/** No fixed copy can match a random order. */
export const counterLine = ({ from, to, y, endless }) => endless ? 'A number keeps changing by itself. Not promised: change it with a few lines of your own script.' : `A number counts from ${from} to ${to} when ${y < 2 ? 'the page opens' : 'it comes into view'}. Not promised: count up with a few lines of your own script.`;
export const randomLine = parts => `${parts} parts, such as the words of a headline, come in one after another in a random order that is different on every visit. Not promised. Write your own random stagger.`;
export const unseenLine = parts => `${parts} part${parts === 1 ? '' : 's'} play${parts === 1 ? 's' : ''} while off the screen, so visitors never see it. Not promised: just let ${parts === 1 ? 'it' : 'them'} be there.`;

/** Movement that repeats on its own, such as a moving strip. */
export function loopLines(coarse, run) {
  return coarse.loops.map(l => {
    const a = run.animations.find(q => q.key === l.key && q.endless), speed = Object.entries(l.speed).slice(0, 2).map(([c, v]) => `${PARTS[c] || c} ${v}${UNIT[c] || ''} per second`).join(', ');
    return { key: l.key, box: l.box, text: `Repeats on its own: ${l.box[2]}x${l.box[3]}, ${a ? `${Math.round(a.duration / 100) / 10}s loop` : 'script-driven'}${speed ? `, ${speed}` : ''}. Rebuild it with a CSS animation.` };
  });
}
