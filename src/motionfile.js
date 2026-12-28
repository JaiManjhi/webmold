// Gives sections and wrappers short names and writes the scenes in the form the player reads.

const two = n => String(n).padStart(2, '0');

/** One list of sections for all screen sizes. The first size sets the order; sections only another size shows come after. */
export function sectionList(results) {
  const out = [];
  for (const { view, sections } of results) for (const s of sections) {
    let row = out.find(q => q.key === s.key); if (!row) out.push(row = { key: s.key, id: two(out.length + 1), boxes: {} });
    row.boxes[view.name] = s.box;
  }
  return out;
}

/**
 * Takes the scan results for each screen size. Returns
 *  motion: what goes in motion.json
 *  labels: which element of the reference carries which label (for the checker and the tests)
 */
/** Motion that ends somewhere new, such as 42px lower, has to stay there. Otherwise the element jumps back once the player lets go. */
const REST = { translate: /^(none|0(px|%)?( 0(px|%)?)*)$/, rotate: /^(none|0(deg)?)$/, scale: /^(none|1( 1)*)$/, filter: /^(none|blur\(0(px)?\))$/ };
function endsMoved(s) {
  const parts = s.steps ? s.steps.flatMap(q => q.parts) : s.parts;
  return parts.some(p => { const z = p.frames[p.frames.length - 1]; return Object.entries(z).some(([k, v]) => k === 'opacity' ? +v < .97 : k === 'transform' ? moved(String(v)) : REST[k] && !REST[k].test(String(v).trim())); });
}
/** A transform is at rest when every shift and turn is about 0 and every scale about 1. */
export const moved = text => [...text.matchAll(/(\w+)\(([^)]*)\)/g)].some(([, name, list]) => name.startsWith('matrix') ? !/^1, 0, 0, 1, 0, 0$/.test(list) : list.split(',').some(v => Math.abs(parseFloat(v) - (name.startsWith('scale') ? 1 : 0)) > (name.startsWith('scale') ? .01 : name.startsWith('rotate') ? .5 : 1)));

/**
 * The names of scenes are already in somebody's page once they have built it. So a scene that was in the last scan as well, the same elements doing
 * the same kind of thing, keeps its name, and a new one gets a number that was not used before. `old` is what the last scan left for the checker.
 */
export function keepNames(results, old) {
  const kind = s => [s.type, s.trigger === 'load' ? 'load' : '', ...s.items.map(i => i.key), ...(s.ch ?? []).map(c => c.c), s.prop ?? '', ...(s.parts ?? []).flatMap(p => Object.keys(p.frames[0]))].join('|'), number = id => +id.slice(1).split('.')[0];
  for (const r of results) {
    const before = old?.views[r.view.name]?.scenes; if (!before) continue;
    const free = [...before], names = new Map(); let next = Math.max(0, ...before.map(s => number(s.id)));
    for (const s of r.scenes) { const at = free.findIndex(o => kind(o) === kind(s)); if (at >= 0) names.set(s.id, free.splice(at, 1)[0].id); }
    for (const s of [...r.scenes, ...r.review, ...r.left]) { const [id, part] = s.id.split('.'); if (!names.has(id)) names.set(id, id[0] + ++next); s.id = names.get(id) + (part ? `.${part}` : ''); }
    r.scenes.sort((a, b) => number(a.id) - number(b.id));
  }
}

/** Labels of the last scan that mean nothing any more. A page that was built with them needs new ones. */
export const changedNames = (results, old) => results.flatMap(r => (old.views[r.view.name]?.scenes ?? []).map(s => s.id).filter(id => !r.scenes.some(s => s.id === id)));

export function toMotion(url, results, old = null) {
  const motion = { version: 1, source: url, anchors: {}, views: {} }, labels = {}, list = sectionList(results), names = new Map(list.map(s => [s.key, 'S' + s.id]));
  const before = Object.assign({}, ...Object.values(old?.labels ?? {}).map(l => l.anchors)), known = new Map(Object.entries(before).map(([id, keys]) => [keys.join('|'), id])); let next = Math.max(0, ...Object.keys(before).map(id => +id.slice(1)));
  for (const { view, scenes, sections, review = [] } of results) {
    const marks = { scenes: {}, sections: list.map(s => s.key), anchors: {} };
    const short = ref => {
      if (ref === 'self' || ref === 'page') return ref;
      const keys = ref.startsWith('set:') ? ref.slice(4).split('|') : [ref];
      if (!names.has(ref)) { const id = known.get(keys.join('|')) ?? 'A' + ++next; names.set(ref, id); motion.anchors[id] = { count: keys.length }; }
      const id = names.get(ref); if (id[0] === 'A') marks.anchors[id] = keys;
      return id;
    };
    const rule = r => r === 'load' ? r : { ...r, a: short(r.a) };
    motion.views[view.name] = {
      width: view.width, height: view.height,
      scenes: scenes.map(s => {
        // Every element of a sequence has a part of its own, so each gets its own label: D5.1, D5.2 and so on.
        if (s.type === 'sequence') s.items.forEach((q, i) => { marks.scenes[`${s.id}.${i + 1}`] = [q.key]; }); else marks.scenes[s.id] = s.items.map(i => i.key);
        const lead = s.lead ? { lead: s.lead } : {};
        const head = { id: s.id, type: s.type, section: list.find(q => q.key === sections[s.section].key).id, n: s.items.length, proven: !!s.proof?.proven, height_resilient: !!s.proof?.height_resilient, error: s.proof?.error };
        if (s.type === 'scroll') return { ...head, ...(s.lag > 60 ? { lag: s.lag } : {}), ...s.look, ...(s.still ? { still: s.still } : {}), ch: s.ch.map(c => ({ c: c.c, ramps: c.ramps.map(r => ({ from: r.from, to: r.to, unit: r.unit, ...(r.span ? { span: r.span } : {}), keys: r.keys, start: rule(r.start), end: rule(r.end), ...(r.starts ? { starts: r.starts.map(rule), ends: r.ends.map(rule) } : {}) })) })) };
        if (s.type === 'steps') return { ...head, prop: s.prop, active: s.active, idle: s.idle, duration: s.duration, delay: s.delay, easing: s.easing, rules: s.rules.map(rule), ...(s.shared ? { set: true } : {}) };
        if (s.type === 'sequence') return { ...head, ...lead, trigger: rule(s.trigger), replay: s.replay, ...(endsMoved(s) ? { stay: true } : {}), steps: s.steps };
        if (s.type === 'reveal') return { ...head, ...lead, trigger: rule(s.trigger), each: s.each, replay: s.replay, ...(endsMoved(s) ? { stay: true } : {}), delays: s.delays, parts: s.parts };
        return { ...head, css: s.css, length: s.y1 - s.y0, ...(s.fixed ? { fixed: true } : {}) };
      }),
      // Found, but the referee did not agree. The player leaves these alone.
      review: review.map(s => ({ id: s.id, type: s.type, n: s.items.length, proven: false, error: s.proof.error, reason: s.reason })),
    };
    labels[view.name] = marks;
  }
  return { motion, labels };
}
