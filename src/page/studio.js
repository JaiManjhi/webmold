// Draws the two pages next to each other and turns the drawings into video. Runs in an empty page of its own.
const INK = { ground: '#0b0b0d', text: '#f4f3f0', soft: '#9b9a9e', edge: 'rgba(255,255,255,.13)', track: 'rgba(255,255,255,.13)', good: '#8cc9a5', open: '#ddb36a' };
const FACE = "'SF Pro Display','Segoe UI Variable Display','Segoe UI',system-ui,sans-serif", EDGE = 48, HEAD = 44, LINE = 44, FOOT = 58;

/** `text` is { left: [role, name], right: [role, name], badge, tone, note, end }. `end` is { scores: [{ big, name, line }], rest }, the closing card, or null. A film that is taller than wide is laid out for a phone's feed. Fails when the browser cannot make video. */
export async function setup({ width, height, fps, pane, text }) {
  const canvas = new OffscreenCanvas(width, height), ctx = canvas.getContext('2d', { alpha: false }), out = { frames: [], setup: null, failed: null };
  const encoder = new VideoEncoder({ output(chunk, more) { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); out.frames.push({ data, key: chunk.type === 'key', at: chunk.timestamp }); if (more?.decoderConfig?.description) out.setup = new Uint8Array(more.decoderConfig.description); }, error(e) { out.failed = e.message; } });
  // The same quality in every frame keeps small print sharp while the pages scroll. Not every computer offers that, so there are two ways to fall back.
  const ways = [{ bitrateMode: 'quantizer' }, { bitrate: 24e6, hardwareAcceleration: 'prefer-software' }, { bitrate: 24e6 }]; let config = null;
  for (const more of ways) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const want = { codec, width, height, framerate: fps, avc: { format: 'avc' }, ...more }; if (!config && (await VideoEncoder.isConfigSupported(want).catch(() => ({}))).supported) config = want; }
  if (!config) throw new Error('This browser cannot make H.264 video.');
  encoder.configure(config);

  // ---------- the frame around the pages ----------
  const tall = height > width, gap = tall ? 32 : pane.width > pane.height ? 24 : 160, start = Math.round((width - pane.width * 2 - gap) / 2), columns = [start, start + pane.width + gap], top = Math.round((height - pane.height - HEAD - LINE - FOOT) / 2) + HEAD, bar = top + pane.height + LINE, foot = bar + FOOT;
  /** Writes one piece of text and returns how wide it is. Tracking is a share of the size, as in CSS. */
  const write = (words, x, y, { size, weight = 400, color = INK.text, align = 'left', track = -.01 }) => { ctx.font = `${weight} ${size}px ${FACE}`; ctx.letterSpacing = `${(track * size).toFixed(2)}px`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(words, x, y); return ctx.measureText(words).width; };
  const fitted = (words, room, how) => { let short = words; ctx.font = `${how.weight ?? 400} ${how.size}px ${FACE}`; while (short.length > 4 && ctx.measureText(short).width > room) short = `${short.slice(0, -2).trimEnd()}…`.replace(/…+$/, '…'); return short; };
  const window_ = x => { ctx.beginPath(); ctx.roundRect(x, top, pane.width, pane.height, tall ? 44 : 14); };
  const dot = (x, y) => { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); if (text.tone === 'good') { ctx.fillStyle = INK.good; ctx.fill(); } else { ctx.strokeStyle = text.tone === 'open' ? INK.open : INK.soft; ctx.lineWidth = 2; ctx.stroke(); } };
  function still() {
    ctx.fillStyle = INK.ground; ctx.fillRect(0, 0, width, height); ctx.textBaseline = 'alphabetic';
    [text.left, text.right].forEach(([role, name], i) => { const x = columns[i], wide = role ? write(role, x, top - 24, { size: 26, weight: 600 }) + 14 : 0, how = role ? { size: 26, color: INK.soft } : { size: 26, weight: 600 }; write(fitted(name, pane.width - wide, how), x + wide, top - 24, how); });
    // A tall film has less room in a line, so the note goes below the badge and the print is larger.
    const size = tall ? 32 : 26; dot(EDGE + 6, foot - size * .35); const wide = write(text.badge, EDGE + 28, foot, { size, weight: 600 }); write(text.note, tall ? EDGE + 28 : EDGE + 28 + wide + 22, tall ? foot + 44 : foot, { size: 26, color: INK.soft }); write('webmold', width - EDGE, foot, { size, weight: 600, color: INK.soft, align: 'right', track: -.02 });
  }
  function progress(share) { ctx.fillStyle = INK.ground; ctx.fillRect(0, bar - 4, width, 8); ctx.fillStyle = INK.track; ctx.fillRect(EDGE, bar - 1, width - EDGE * 2, 2); ctx.fillStyle = INK.text; ctx.fillRect(EDGE, bar - 1, (width - EDGE * 2) * share, 2); }
  function pages(both) { both.forEach((picture, i) => { ctx.save(); window_(columns[i]); ctx.clip(); ctx.drawImage(picture, columns[i], top, pane.width, pane.height); ctx.restore(); window_(columns[i]); ctx.strokeStyle = INK.edge; ctx.lineWidth = 1.5; ctx.stroke(); }); }
  /** The closing card. Everything that was not scored is named here, in full. */
  function card(share) {
    ctx.save(); ctx.globalAlpha = share; ctx.fillStyle = INK.ground; ctx.fillRect(0, 0, width, height); ctx.globalAlpha = share; const middle = width / 2, rise = (1 - share) * 18, { scores } = text.end, big = tall ? 208 : 188, step = tall ? 400 : 0, first = tall ? height / 2 - (scores.length - 1) * step / 2 - 150 : 500;
    // The two scores stand apart and are never added up.
    scores.forEach((s, i) => { const x = tall ? middle : middle + (i - (scores.length - 1) / 2) * 640, y = first + i * step + rise; write(s.name, x, y - big * .98, { size: 34, weight: 500, color: INK.soft, align: 'center' }); write(s.big, x, y, { size: big, weight: 600, align: 'center', track: -.05 }); write(s.line, x, y + 74, { size: 34, weight: 500, align: 'center', track: -.015 }); });
    ctx.font = `400 26px ${FACE}`; const broken = room => text.end.rest.replace(/(\d) /g, '$1\u00a0').split(' ').reduce((rows, word) => { const longer = `${rows.at(-1)} ${word}`.trim(); if (ctx.measureText(longer).width > room) rows.push(word); else rows[rows.length - 1] = longer; return rows; }, ['']);
    let room = tall ? 820 : 1040, lines = broken(room); while (room > 400 && broken(room - 20).length === lines.length) lines = broken(room -= 20); // lines of about the same length
    lines.forEach((words, i) => write(words, middle, (tall ? first + (scores.length - 1) * step + 210 : 716) + i * 38 + rise, { size: 26, color: INK.soft, align: 'center' })); ctx.restore();
  }

  // ---------- frame by frame ----------
  still(); progress(0); let count = 0, last = [];
  const picture = async b64 => createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob());
  async function encode() {
    const frame = new VideoFrame(canvas, { timestamp: Math.round(count * 1e6 / fps), duration: Math.round(1e6 / fps) }); encoder.encode(frame, { keyFrame: count % (fps * 2) === 0, ...(config.bitrateMode ? { avc: { quantizer: 19 } } : {}) }); frame.close(); count++;
    while (encoder.encodeQueueSize > 8) await new Promise(go => setTimeout(go, 2)); if (out.failed) throw new Error(out.failed);
  }
  window.studio = {
    async add(left, right, share) { last.forEach(b => b.close()); last = await Promise.all([left, right].map(picture)); pages(last); progress(share); await encode(); },
    async close(seconds) { if (text.end) for (let n = 1; n <= seconds * fps; n++) { const t = Math.min(1, n / (fps * .7)); still(); pages(last); progress(1); card(1 - (1 - t) ** 3); await encode(); } },
    async finish() { await encoder.flush(); if (out.failed) throw new Error(out.failed); return { count: out.frames.length, setup: out.setup.toBase64?.() ?? btoa(String.fromCharCode(...out.setup)), keys: out.frames.map(f => f.key), sizes: out.frames.map(f => f.data.length), ordered: out.frames.every((f, i) => !i || f.at > out.frames[i - 1].at) }; },
    /** The encoded pictures in pieces, because one very long message is slow. */
    part(from, to) { const list = out.frames.slice(from, to).map(f => f.data), all = new Uint8Array(list.reduce((n, d) => n + d.length, 0)); let at = 0; for (const d of list) { all.set(d, at); at += d.length; } let s = ''; for (let i = 0; i < all.length; i += 32768) s += String.fromCharCode(...all.subarray(i, i + 32768)); return btoa(s); },
    /** The current drawing as a picture. */
    async still() { const data = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < data.length; i += 32768) s += String.fromCharCode(...data.subarray(i, i + 32768)); return btoa(s); },
  };
  return config.codec;
}
