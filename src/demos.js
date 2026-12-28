// Product demos, typing text and rotating quotes run on a clock. They often start when they come into view, so their pieces look
// like scroll motion until the scroll stands still and they carry on. This file keeps those two apart.
const within = (key, k) => key === k || key.startsWith(k + '>');
const ENOUGH = 3; // parts that kept changing before we treat the whole window around them as one demo

/** The same demo seen by both checks is one demo, and a demo inside a demo is part of it. */
export function joinDemos(list) {
  const out = [];
  for (const d of [...list].sort((a, b) => a.key.length - b.key.length)) { const same = out.find(o => within(d.key, o.key)); if (same) { same.parts = Math.max(same.parts, d.parts); same.swapped ||= d.swapped; } else out.push({ ...d }); }
  return out;
}
/** The windows those demos play in: { key, name, box, parts, took }. */
export function demoFrames(demos) {
  const out = new Map();
  for (const d of demos) if (d.frame?.key) { const f = out.get(d.frame.key) || { ...d.frame, parts: 0, took: 0 }; f.parts += d.parts; f.took += d.took || 0; out.set(d.frame.key, f); }
  return [...out.values()].filter(f => f.parts >= ENOUGH);
}
/** The gap between starts that come at a steady beat, three times or more in a row, or 0. */
export function beat(times, least = 3) {
  const t = [...times].sort((a, b) => a - b), gaps = t.slice(1).map((q, i) => q - t[i]);
  for (let i = 0; i + least - 1 <= gaps.length; i++) { const run = gaps.slice(i, i + least - 1), mid = run.reduce((a, b) => a + b, 0) / run.length; if (mid > 800 && run.every(g => Math.abs(g - mid) <= .1 * mid)) return mid; }
  return 0;
}
/** Which demo window an element is in, if any. */
export const homeIn = (key, demos) => demos.find(d => d.frame?.key && within(key, d.frame.key))?.frame.key ?? null;
