// The honest count. Every moving part of the page lands in exactly one bucket, so nothing can go missing in silence.
const ALIAS = { opacity: ['op'], transform: ['tx', 'ty', 'tz', 'sx', 'sy', 'rz', 'ry', 'rx'], translate: ['tx', 'ty'], scale: ['sx', 'sy'], rotate: ['rz'], filter: ['blur'], backgroundColor: ['bgR', 'bgG', 'bgB', 'bgA'], color: ['inkR', 'inkG', 'inkB', 'inkA'], height: ['h'], maxHeight: ['h'], gridTemplateRows: ['h'], width: ['w'], clipPath: ['c1', 'c2', 'c3', 'c4'], strokeDashoffset: ['dash'] };
const FAMILY = { tx: 'position', ty: 'position', tz: 'position', sx: 'size', sy: 'size', rz: 'rotation', ry: 'rotation', rx: 'rotation', op: 'opacity', blur: 'blur', dash: 'line drawing', w: 'width', h: 'height' };
const familyOf = c => FAMILY[c] || (c.startsWith('bg') ? (/[XY]$/.test(c) ? 'background position' : 'background') : c.startsWith('ink') ? 'text color' : 'clip shape');
const under = (key, set) => { for (const k of set) if (k && (k === key || key.startsWith(k + '>'))) return true; return false; };
const keysOf = list => list.flatMap(s => s.items.map(i => i.key));

/** Which kinds of change the scenes on one element already describe. */
function told(scenes) {
  const map = new Map(), add = (key, c) => { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(familyOf(c)); };
  for (const s of scenes) s.items.forEach((item, i) => {
    if (s.type === 'scroll') s.ch.forEach(c => add(item.key, c.c));
    else if (s.type === 'steps') (ALIAS[s.prop] || []).forEach(c => add(item.key, c));
    else (s.steps ? s.steps.filter(q => q.i === i).flatMap(q => q.parts) : s.parts || []).forEach(p => p.frames.forEach(f => Object.keys(f).forEach(k => (ALIAS[k] || []).forEach(c => add(item.key, c)))));
  });
  return map;
}
/** Changes on a molded element that no scene describes. A part that is only half explained must not count as explained. */
export function halfTold(r) {
  const all = [...r.scenes, ...r.review], known = told(all), scrolled = new Set(keysOf(all.filter(s => s.type === 'scroll'))), out = [];
  const kinds = classes => [...new Set(classes.map(c => familyOf(c.ch)))];
  for (const m of r.movers) {
    const have = known.get(m.key), say = text => out.push({ key: m.key, name: m.name, box: m.box, text }); if (!have) continue;
    const rest = kinds(m.classes).filter(f => !have.has(f));
    // What still follows the scroll after a snap counts as told only when it got a scroll scene of its own.
    const drifts = kinds(m.classes.filter(c => c.drift || (c.snap && c.kind === 'linked' && !scrolled.has(m.key))));
    if (rest.length) say(`also changes ${rest.join(', ')}, which its scene does not include`);
    if (drifts.length) say(`also follows the scroll a little (${drifts.join(', ')}) after its scene has played, which that scene does not include`);
  }
  return out;
}

/** What version 1 does not promise, and what no version can mold. Both are listed one by one in the notes. */
const NOT_PROMISED = { illustration: 'card_illustrations', pattern: 'decorative_patterns', demo: 'self_running_demos', unseen: 'plays_out_of_sight', loop: 'loops', random: 'random_order', counter: 'counting_numbers', cookie: 'cookie_notices' };
const UNMOLDABLE = { canvas: 'canvas', video: 'video', embed: 'embed', picture: 'moving_picture', pseudo: 'decoration' };

export function count(r, { notes, unexplained, warnings }) {
  const both = (...types) => { const has = list => list.filter(s => types.includes(s.type)), good = has(r.scenes); return { detected: good.length + has(r.review).length, proven: good.length, height_resilient: good.filter(s => s.proof.height_resilient).length }; };
  const tally = names => { const out = Object.fromEntries(Object.entries(names).map(([what, name]) => [name, notes.filter(n => n.what === what).length])); return { total: Object.values(out).reduce((a, b) => a + b, 0), ...out }; };
  const good = new Set(keysOf(r.scenes)), review = new Set(keysOf(r.review)), left = [...notes.filter(n => n.what in NOT_PROMISED).map(n => n.key), ...r.left.flatMap(p => p.keys), ...r.demos.map(d => d.key), ...r.frames.map(f => f.key), ...r.coarse.loops.map(l => l.key)], lost = new Set(unexplained.flatMap(u => u.keys));
  const parts = { total: 0, in_proven_scenes: 0, needs_review: 0, not_promised: 0, unclassified: 0 };
  for (const key of new Set([...r.movers.map(m => m.key), ...good, ...review, ...left, ...lost])) { parts.total++; parts[good.has(key) && !lost.has(key) ? 'in_proven_scenes' : review.has(key) ? 'needs_review' : under(key, left) ? 'not_promised' : 'unclassified']++; }
  const opens = list => list.filter(s => s.trigger === 'load').length;
  return {
    all_scenes: both('scroll', 'steps', 'pin', 'bar', 'reveal', 'sequence'),
    scroll_motion: both('scroll', 'steps'), pinned_blocks: both('pin'), bars: both('bar'), section_reveals: both('reveal', 'sequence'),
    page_opening: { detected: opens(r.scenes) + opens(r.review), proven: opens(r.scenes) }, // part of the section reveals above: set off by loading, not by scrolling
    not_promised: { ...tally(NOT_PROMISED), timed_pieces_inside: r.left.length }, unmoldable: tally(UNMOLDABLE),
    unclassified_movers: lost.size, moving_parts: parts, capture_warnings: warnings.length,
  };
}
