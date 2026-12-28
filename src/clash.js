// Two scenes may not drive the same property of one element at the same time. Of such a pair one has to go, and it is listed with the reason.
// Timed moves set off at different places, such as in and later out again, simply take turns.
const STYLE = c => /^t[xyz]$/.test(c) ? 'translate' : /^s[xy]$/.test(c) ? 'scale' : c === 'rz' ? 'rotate' : /^r[xy]$/.test(c) ? 'transform' : { op: 'opacity', blur: 'filter', w: 'width', h: 'height', dash: 'strokeDashoffset' }[c] || (c.startsWith('ink') ? 'color' : /^bg[XY]/.test(c) ? 'backgroundPosition' : c.startsWith('bg') ? 'backgroundColor' : 'clipPath');
const RANK = { scroll: 0, steps: 1, sequence: 2, reveal: 3 }, APART = 40;
const partsOf = (s, i) => s.type === 'sequence' ? s.steps.filter(q => q.i === i).flatMap(q => q.parts) : s.parts;
const drives = (s, i) => s.type === 'scroll' ? s.ch.map(c => STYLE(c.c)) : s.type === 'steps' ? [s.prop] : partsOf(s, i).flatMap(p => Object.keys(p.frames[0]).filter(k => k !== 'offset' && k !== 'easing'));

/** Why this scene has to go, or null. */
function reason(s, all) {
  if (RANK[s.type] === undefined) return null;
  for (const o of all) {
    if (o === s || RANK[o.type] === undefined || (RANK[o.type] - RANK[s.type] || all.indexOf(o) - all.indexOf(s)) > 0) continue; // then the other one goes
    if (RANK[o.type] > 1 && RANK[s.type] > 1 && Math.abs(o.y - s.y) > APART) continue;
    for (const [i, item] of s.items.entries()) { const k = o.items.findIndex(q => q.key === item.key), same = k >= 0 && drives(s, i).find(p => drives(o, k).includes(p)); if (same) return `scene ${o.id} already drives the ${same} of this element`; }
  }
  return null;
}
/** Returns { scenes, lost }. */
export function settleClashes(all) {
  const lost = []; return { scenes: all.filter(s => { const why = reason(s, all); if (why) lost.push({ ...s, reason: why }); return !why; }), lost };
}
