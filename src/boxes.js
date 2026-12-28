// Builds a page of plain boxes: the reference's geometry and labels, none of its content. The player supplies all motion.
import { readFileSync } from 'node:fs';

const PLAYER = readFileSync(new URL('../player/player.js', import.meta.url), 'utf8');
const depth = k => k.split('>').length;

/** Every element the boxes page needs: scene items, sections, anchors and whatever a pin is held by. */
export function wantedKeys(labels, scenes) {
  const pins = scenes.filter(s => s.type === 'pin' || s.type === 'bar').map(s => s.parent);
  return [...new Set([...Object.values(labels.scenes).flat(), ...labels.sections, ...Object.values(labels.anchors).flat(), ...pins])].filter(k => k !== null && k !== undefined && k !== '');
}

export function boxesPage({ motion, view, labels, scenes, boxes, pageHeight }) {
  const end = pageHeight - view.height; // the boxes were measured at the end of the page, where a fixed block sits this far down
  const held = new Map(scenes.filter(s => s.type === 'pin' || s.type === 'bar').map(s => [s.items[0].key, s]));
  const nodes = new Map(wantedKeys(labels, scenes).filter(k => boxes[k]).map(k => [k, { key: k, box: boxes[k], kids: [], tags: { scene: [], section: [], anchor: [] } }]));
  for (const [id, keys] of Object.entries(labels.scenes)) keys.forEach(k => nodes.get(k)?.tags.scene.push(id));
  labels.sections.forEach((k, i) => boxes[k] && nodes.get(k)?.tags.section.push(String(i + 1).padStart(2, '0')));
  for (const [id, keys] of Object.entries(labels.anchors)) keys.forEach(k => nodes.get(k)?.tags.anchor.push(id));

  const roots = [];
  for (const n of [...nodes.values()].sort((a, b) => depth(a.key) - depth(b.key))) {
    let up = n.key;
    do { up = up.includes('>') ? up.slice(0, up.lastIndexOf('>')) : null; } while (up !== null && !nodes.has(up));
    n.parent = held.get(n.key)?.fixed || up === null ? null : nodes.get(up);
    (n.parent ? n.parent.kids : roots).push(n);
  }
  // A finished page has its own colors. Where one ends in a new color, the box rests in that color, as the finished page would.
  const rest = scenes.filter(s => ['reveal', 'sequence'].includes(s.type) && !s.replay).flatMap(s => s.items.map((q, i) => {
    const ends = (s.steps ? s.steps.filter(p => p.i === i).flatMap(p => p.parts.map(z => ({ z, at: p.delay + z.delay }))) : s.parts.map(z => ({ z, at: z.delay }))).sort((a, b) => a.at - b.at).map(p => p.z.frames[p.z.frames.length - 1]), css = Object.entries({ color: 'color', backgroundColor: 'background-color' }).flatMap(([k, name]) => { const f = ends.findLast(e => e[k]); return f ? [`${name}:${f[k]}`] : []; });
    return css.length ? `[data-was="${q.key}"]{${css.join(';')}}` : '';
  })).join('');
  // Labels are found in document order, so keep the reference's order.
  const place = k => k.split('>').map(p => +p.slice(p.lastIndexOf(':') + 1)), before = (a, b) => { const p = place(a.key), q = place(b.key); for (let i = 0; i < Math.min(p.length, q.length); i++) if (p[i] !== q[i]) return p[i] - q[i]; return p.length - q.length; };
  roots.sort(before); nodes.forEach(n => n.kids.sort(before));
  const html = n => {
    const [x, y, w, h] = n.box, [px, py] = n.parent ? n.parent.box : [0, 0], left = x - px, top = y - (held.get(n.parent?.key)?.fixed && y < end ? py - end : py), pin = held.get(n.key);
    const tags = Object.entries(n.tags).filter(([, v]) => v.length).map(([k, v]) => `data-${k}="${v.join(' ')}"`).join(' ') + ` data-was="${n.key}"`;
    const inside = (n.tags.scene.join(' ') || n.tags.section.map(s => 'section ' + s).join() || '.') + n.kids.map(html).join('');
    if (pin) {
      const at = pin.css;
      if (pin.fixed) return `<div class="b" ${tags} style="position:fixed;left:${x}px;${at};width:${w}px;height:${h}px;z-index:9">${inside}</div>`;
      return `<div style="position:absolute;left:${left}px;top:0;width:${w}px;height:100%"><div style="height:${Math.max(0, top)}px"></div><div class="b" ${tags} style="position:sticky;${at};width:${w}px;height:${h}px">${inside}</div></div>`;
    }
    return `<div class="b" ${tags} style="position:absolute;left:${left}px;top:${top}px;width:${w}px;height:${h}px">${inside}</div>`;
  };
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>html,body{margin:0;overflow-x:clip}body{position:relative;height:${pageHeight}px;background:#f4f4f1}.b{box-sizing:border-box;outline:1px solid #2b6b5e55;background:#2b6b5e0d;font:11px/13px monospace;color:#2b6b5e}${rest}</style></head><body>${roots.map(html).join('')}<script>${PLAYER}</script><script>WebMold.play(${JSON.stringify(motion).replace(/</g, '\\u003c')})</script></body></html>`;
}
