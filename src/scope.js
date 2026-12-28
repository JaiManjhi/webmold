// What version 1 promises: motion tied to the scroll, pinned blocks, bars that stay on screen, and sections that appear.
//
// Everything else that moves is listed as "not promised", with the reason: small animated illustrations inside cards, demos that run on
// a clock, decorative grids, cookie notices, parts that come in a new random order every time, and motion that plays where nobody can see it. This is decided part by part, from what a part
// is and where it sits, before anything is replayed. It never looks at a score, so a failure cannot hide here.
import { beat } from './demos.js';

const within = (key, k) => key === k || key.startsWith(k + '>');
const area = b => b[2] * b[3];
const LONG = 5000; // a section is done appearing within a few seconds. What still goes on after five is a demo playing itself
const lasts = s => Math.max(...(s.steps ?? s.delays.map(delay => ({ delay, parts: s.parts }))).flatMap(q => q.parts.map(p => q.delay + p.delay + p.duration)));

/** The same scene with fewer parts. A rule that hung on a part that left still points to it. */
export function keepParts(s, keep) {
  const kept = [...s.items.keys()].filter(keep), at = i => kept.indexOf(i), lead = s.lead || 0; if (kept.length === s.items.length) return s;
  const { lead: _, ...out } = { ...s, items: kept.map(i => s.items[i]) };
  if (s.steps) out.steps = s.steps.filter(q => keep(q.i)).map(q => ({ ...q, i: at(q.i) })); if (s.delays) out.delays = kept.map(i => s.delays[i]);
  if (s.trigger?.a === 'self' && !s.each && !keep(lead)) out.trigger = { ...s.trigger, a: s.items[lead].key }; else if (at(lead) > 0) out.lead = at(lead);
  return out;
}

/** A part of a drawing or of a picture made from small parts, inside a card. Headings, links, buttons and paragraphs are real content, so they stay in scope. */
export function inIllustration(key, box, cards) {
  const card = cards[key]; if (!card || card.copy) return null;
  // Something that fills its card is the card's picture appearing, and that is a reveal. A layer that hangs over the edge is a clipped piece of a drawing.
  const fills = area(box) >= .6 * area(card.box), over = i => Math.max(card.box[i] - box[i], box[i] + box[i + 2] - card.box[i] - card.box[i + 2]) > .05 * card.box[i + 2], sticksOut = over(0) || over(1);
  return fills && !sticksOut ? null : card;
}

/** Splits what was found into { scenes, review } that version 1 promises, and `left`: what it does not, with the reason. */
export function sortOut({ scenes, review, random = [] }, { demos, frames, coarse, visits, cookies, cards, view }) {
  // How often the same property of one element was set off on the way down. A reveal plays once. A demo comes round again.
  const plays = key => Math.max(0, ...visits.map(v => { const n = {}; for (const a of v.animations) if (a.key === key && a.dir === 'down' && !a.pseudo && a.duration) for (const p of new Set(a.frames.flatMap(f => Object.keys(f)))) n[p] = (n[p] || 0) + 1; const { offset, easing, ...own } = n; return Math.max(0, ...Object.values(own)); }));
  // The first pass stands still at every stop. What played there only after leaving the screen, or more than a screen before reaching it, was seen by nobody.
  const down = (key, v) => v.animations.filter(a => a.key === key && a.dir === 'down' && !a.pseudo && a.duration);
  const outOfSight = key => { let own = down(key, coarse); if (!own.length) own = visits.flatMap(v => down(key, v)); return own.length > 0 && own.every(a => a.top + a.box[3] < 0 || a.top > 2 * view.height); };
  // Set off again more than a second later, with the page still at its very top: a timer, not an opening.
  const ticks = key => visits.some(v => { const n = {}; for (const a of v.animations) if (a.key === key && !a.pseudo && a.duration && (a.dir === 'load' || (a.dir === 'down' && a.y <= 1))) for (const p of new Set(a.frames.flatMap(f => Object.keys(f)))) if (p !== 'offset' && p !== 'easing') (n[p] ??= []).push(a.t); return Object.values(n).some(t => Math.max(...t) - Math.min(...t) > 1000); });
  // The same beat on two visits that were walked at different speeds: a clock sets it off, not the scroll.
  const clockwork = key => { const beats = visits.map(v => { const n = {}; for (const a of v.animations) if (a.key === key && !a.pseudo && a.duration) for (const p of Object.keys(a.frames[0] ?? {})) if (p !== 'offset' && p !== 'easing') (n[p] ??= []).push(a.t); return Math.max(0, ...Object.values(n).map(t => beat(t))); }).filter(Boolean); return beats.some((a, i) => beats.some((b, j) => j > i && Math.abs(a - b) <= .1 * a)); };
  const holds = (list, key) => list.find(d => within(key, d.key)), left = [];
  /** Why version 1 does not promise this part, or null. */
  const why = (s, q) => {
    if (holds(cookies, q.key)) return ['cookie', 'it belongs to the cookie notice'];
    if (!['reveal', 'sequence', 'steps'].includes(s.type)) return null; // tied to the scroll, pinned or always there: promised, wherever it is
    // An address that points to a different element every few seconds cannot be labelled.
    if (holds(demos.filter(d => d.swapped), q.key)) return ['demo', 'its content is deleted and made anew on a timer'];
    if (holds(demos, q.key)) return ['demo', plays(q.key) > 1 ? 'it plays again and again on a timer' : 'it kept changing while the scroll stood still'];
    if ((s.trigger === 'load' && ticks(q.key)) || clockwork(q.key)) return ['demo', 'it plays again and again on a timer'];
    if (s.trigger !== 'load') {
      const window = holds(frames, q.key); if (window && area(q.box) <= .6 * area(window.box)) return ['demo', 'it is a step inside a demo window'];
      if (outOfSight(q.key)) return ['unseen', 'it plays while it is off the screen, where nobody can see it'];
    }
    return inIllustration(q.key, q.box, cards) ? ['illustration', 'it is a small animated part inside a card'] : null;
  };
  const leave = (s, [kind, reason], items) => {
    const first = items[0].key, home = kind === 'demo' && (holds(frames, first) || holds(demos, first)); if (home) home.took = (home.took || 0) + 1;
    left.push({ id: s.id, type: s.type, kind, reason, box: items[0].box, elements: items.length, keys: items.map(i => i.key), cards: kind === 'illustration' ? [...new Map(items.map(i => [cards[i.key].key, cards[i.key]])).values()] : [] });
  };
  for (const items of random) left.push({ id: '', type: 'sequence', kind: 'random', reason: 'its parts come in a random order, different on every visit', box: items[0].box, elements: items.length, keys: items.map(i => i.key), cards: [] });
  const sort = list => list.flatMap(s => {
    const reasons = s.items.map(q => why(s, q)), whole = reasons.every(Boolean); if (!whole && !['reveal', 'sequence'].includes(s.type)) return [s]; // the others only make sense as a whole
    const groups = new Map(); reasons.forEach((r, i) => { if (r) groups.set(r[1], [...(groups.get(r[1]) || []), i]); });
    for (const list of groups.values()) leave(s, reasons[list[0]], list.map(i => s.items[i]));
    if (whole) return [];
    const rest = keepParts(s, i => !reasons[i]); if (!['reveal', 'sequence'].includes(s.type) || s.trigger === 'load' || lasts(rest) <= LONG) return [rest];
    leave(s, ['demo', `it keeps playing for ${Math.round(lasts(rest) / 1000)} seconds after one trigger`], rest.items); return [];
  });
  return { scenes: sort(scenes), review: sort(review), left };
}
