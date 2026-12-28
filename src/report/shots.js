// The shot list: every place on the page that needs a picture, with the light, framing and focus that its measurements ask for.
// What is in the picture is left open on purpose. That comes from the brand, not from the reference.
const RATIOS = [[21, 9], [16, 9], [3, 2], [4, 3], [5, 4], [1, 1], [4, 5], [3, 4], [2, 3], [9, 16]], KINDS = { image: 'photo', video: 'video', canvas: '3d', iframe: 'embed', drawing: 'drawing' };
const SMALL = 110, MOST = 40, near = (a, b) => Math.abs(a - b) <= Math.max(8, .06 * Math.max(a, b));

export function ratio(w, h) { const hit = RATIOS.find(([a, b]) => Math.abs(w / h / (a / b) - 1) < .035); return hit ? hit.join(':') : w >= h ? `${+(w / h).toFixed(2)}:1` : `1:${+(h / w).toFixed(2)}`; }
/** How light a color is, 0 to 1. Null for a gradient. */
export function lightness(color) { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(color ?? ''); return m ? (parseInt(m[1], 16) * .2126 + parseInt(m[2], 16) * .7152 + parseInt(m[3], 16) * .0722) / 255 : null; }

/** One light for a whole section: pictures that share a screen should look like they were taken in one room. */
function light(ground) {
  const l = lightness(ground), on = ground && l !== null ? ground.split(' ')[0] : 'the background';
  if (l === null) return 'One soft light from the side, the same for every picture here. Match its warmth to the background behind it.';
  if (l > .72) return `Soft daylight from one side, open shadows. Keep the picture's own background a shade darker than ${on}, so its edge holds without a border.`;
  if (l < .22) return `One low light from the side, the rest falls away. Let the edges end near ${on}, so the picture sits in the page and not on it.`;
  return `Flat, even light and few colors. ${on} is already loud, so the picture stays quieter than its background.`;
}
/** What a phone still shows of a picture that fills its frame, and where it is cut off. */
function phoneCrop([, , w, h], phone) {
  if (!phone) return { share: [1, 1], text: 'It is not on the phone page.', gone: true };
  const [x, , pw, ph] = phone, a = pw / ph / (w / h), share = [Math.min(1, a), Math.min(1, 1 / a)], seen = Math.min(390, x + pw) - Math.max(0, x);
  if (seen < pw * .08) return { share: [1, 1], text: 'On the phone it waits outside the screen, so compose it for the desktop.' };
  if (seen < pw * .92) return { share: [seen / pw, 1], side: x < 0 ? 1 : 0, text: `The phone cuts it off: only the ${x < 0 ? 'right' : 'left'} ${Math.round(seen / pw * 100)}% shows.` };
  if (share[0] < .9) return { share, text: `The phone keeps the middle ${Math.round(share[0] * 100)}% of the width.` };
  if (share[1] < .9) return { share, text: `The phone keeps the middle ${Math.round(share[1] * 100)}% of the height.` };
  return { share, text: 'The phone shows the same crop.' };
}
function framing([, , w, h], full, words) {
  if (full) return `Fills the screen behind the text. Wide, calm, little detail${words ? `, and nothing busy ${words}` : ''}.`;
  if (Math.max(w, h) < 260) return 'Small on the page. One shape that still reads at the size of a stamp.';
  const r = w / h; return r >= 1.9 ? 'A wide strip. Subject a third in from one side, the rest is air.' : r >= 1.15 ? 'Medium distance. The subject fills about two thirds of the height, off center.' : r > .87 ? 'Straight on. One object, centered, the same margin all around.' : 'Close and upright. One subject, cropped by one edge only.';
}
/** Where the eye should land, as a share of the frame. Always inside what the phone still shows. */
function focal([, , w, h], full, middle, { share: [a, b], side, gone }) {
  const r = w / h, aim = full ? [.5, middle !== null && middle < .36 ? .68 : .34] : r >= 1.15 ? [.36, .5] : [.5, .42], from = [side === undefined ? (1 - a) / 2 : side * (1 - a), (1 - b) / 2], keep = (v, i) => gone ? v : Math.min(from[i] + [a, b][i] * .8, Math.max(from[i] + [a, b][i] * .2, v)), at = aim.map(keep);
  return { at, text: `${at[0] < .44 ? 'Left of the middle' : at[0] > .56 ? 'Right of the middle' : 'In the middle'}, ${at[1] < .45 ? 'a little above half height' : at[1] > .55 ? 'in the lower half' : 'at half height'}.` };
}
/** What takes the place of something that cannot be photographed. */
function instead(kind, note) {
  const seconds = /, (\d+)s/.exec(note ?? '')?.[1], made = /made with (.+?)[.,] /.exec(note ?? '')?.[1];
  if (kind === 'video') return `Was a video${seconds ? ` of ${seconds} s` : ''}. One strong still does the job. If it has to move: 4 to 6 seconds, silent, one movement, ending on the frame it began with.`;
  if (kind === '3d') return `Was a 3D scene or canvas${made ? ` (${made})` : ''}. Use one large still, or one big shape in SVG or CSS with slow light across it. Do not imitate the original.`;
  if (kind === 'demo') return 'Was a demo that plays by itself. Build three steps of your own product in HTML, or show the most telling one as a still.';
  if (kind === 'embed') return 'Was a page inside the page. Use your own, or a still that links to it.';
  if (kind === 'drawing') return 'Was a drawing, perhaps a logo. Draw your own in SVG, with lines as heavy as the strokes of your headline.';
  return null;
}

/** Returns { list: [{ id, section, kind, n, box, phone, ratio, crop, light, framing, focus, instead }], left }. `outline` is what was measured of each section, by screen size. */
export function shots(sections, craft, notes) {
  const out = [], view = craft.desktop ? 'desktop' : Object.keys(craft)[0], big = i => KINDS[i.kind] && Math.min(i.box[2], i.box[3]) >= SMALL / 2 && Math.max(i.box[2], i.box[3]) >= SMALL;
  sections.forEach((s, at) => {
    const wide = craft[view].outline[at], small = view === 'desktop' ? craft.mobile?.outline[at] : null; if (!wide) return;
    const demos = notes.filter(n => n.what === 'demo' && n.where === s.id), pick = o => (o?.items ?? []).filter(big), phones = pick(small), rows = [];
    for (const i of pick(wide)) {
      const over = rows.find(r => r.all.some(b => near(b[0], i.box[0]) && near(b[1], i.box[1]) && near(b[2], i.box[2]) && near(b[3], i.box[3]))); if (over) { if (over.kind === 'photo') { over.kind = KINDS[i.kind]; over.box = i.box; } continue; } // a still under a video or canvas is the same place
      const kind = KINDS[i.kind], twin = rows.find(r => r.kind === kind && near(r.box[2], i.box[2]) && near(r.box[3], i.box[3])); if (twin) twin.all.push(i.box); else rows.push({ kind, box: i.box, all: [i.box] });
    }
    for (const r of rows) {
      const like = pick(wide).filter(i => KINDS[i.kind] === r.kind).findIndex(i => i.box === r.box), phone = phones.filter(i => KINDS[i.kind] === r.kind)[like]?.box ?? null, full = r.box[2] >= wide.box[2] * .9 && r.box[3] >= 700, head = wide.items.filter(i => i.type).sort((a, b) => parseFloat(b.type) - parseFloat(a.type))[0];
      const demo = demos.length && r.kind === 'drawing' && r.box[2] > 600, note = notes.find(n => n.where === s.id && KINDS[n.what] === r.kind && n.text.includes(`${r.box[2]}x${r.box[3]}`))?.text, middle = head ? (head.box[1] + head.box[3] / 2 - wide.box[1]) / wide.box[3] : null, crop = phoneCrop(r.box, phone), focus = focal(r.box, full, middle, crop);
      if (demo) r.kind = 'demo';
      out.push({ section: s.id, kind: r.kind, n: r.all.length, box: r.box, phone, ratio: ratio(r.box[2], r.box[3]), crop, ground: wide.ground, light: light(wide.ground), framing: framing(r.box, full, middle === null ? '' : middle < .36 ? 'in the upper third, where the headline sits' : middle > .64 ? 'in the lower third, where the headline sits' : 'in the middle, where the headline sits'), focus: { at: focus.at, text: craft.mobile || !crop.gone ? `${focus.text} ${crop.text}` : focus.text }, instead: instead(r.kind, note) });
    }
  });
  const list = out.slice(0, MOST); list.forEach((q, i) => { q.id = String(i + 1).padStart(2, '0'); }); return { list, left: out.length - list.length };
}

const NAME = { photo: 'Picture', video: 'Video', '3d': '3D scene', embed: 'Embedded page', drawing: 'Drawing', demo: 'Demo' };
export const shotName = q => `${q.n > 1 ? `${q.n} x ` : ''}${NAME[q.kind]}, ${q.ratio}`;
export const shotSize = q => `${q.box[2]} x ${q.box[3]}${q.phone ? `, phone ${q.phone[2]} x ${q.phone[3]}` : ''}`;

/** The light, when every section asks for the same. */
export const oneLight = list => new Set(list.map(q => q.light)).size === 1 ? list[0].light : null;

/** The brief as a file for the agent. */
export function shotsFile({ list, left }, host) {
  const out = [`# Shot list`, `Measured on ${host}. Every slot needs a picture of your own brand, exported at twice the size. Nothing here may come from ${host}.`, '', 'This is the draft. Add a subject to every slot once the thesis is agreed, and write the finished brief to `shots.md` in the project root.'];
  if (!list.length) out.push('', 'The page has no large pictures, videos or drawings. If your brand needs one, choose the one place where it matters most.');
  const one = oneLight(list); if (one) out.push('', `Light for the whole page: ${one}`);
  for (const section of new Set(list.map(q => q.section))) {
    const mine = list.filter(q => q.section === section); out.push('', `## Section ${section}`, ...(one ? [] : [`Light for the whole section: ${mine[0].light}`]));
    for (const q of mine) out.push('', `### Shot ${q.id}: ${shotName(q)}`, `- Size: ${shotSize(q)}, at ${q.box[0]},${q.box[1]}`, `- Framing: ${q.framing}`, `- Focal point: ${q.focus.text}`, ...(q.instead ? [`- Instead of the original: ${q.instead}`] : []), '- Subject: ');
  }
  if (left) out.push('', `${left} smaller slots are not listed. See the section pictures.`); return out.join('\n') + '\n';
}
