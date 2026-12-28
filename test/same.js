// Some sites hand out one of several home pages at random. A judge has to look at the one that was scanned. Not part of the product.
const ENOUGH = .6;

/** Opens the live page until its parts are the ones the scan saw, five times at most. `other` says that it never was. */
export async function openScanned(open, result) {
  const parts = [...result.scenes, ...result.review].flatMap(s => s.items).filter(i => i.box).map(i => [i.key, i.box[2]]);
  for (let turn = 1; ; turn++) {
    const o = await open(), found = await o.page.evaluate(async parts => { const W = window.__webmold; await W.opened; return parts.filter(([key, wide]) => { const el = W.find(key); return el && Math.abs(W.box(el)[2] - wide) <= 3; }).length; }, parts);
    if (!parts.length || found >= parts.length * ENOUGH) return o;
    if (turn === 5) return Object.assign(o, { other: `only ${found} of the ${parts.length} parts are there` });
    await o.close();
  }
}
