// Puts encoded H.264 pictures into an .mp4 file that starts playing before it is fully loaded. One video track, a fixed number of frames a second.
const box = (type, ...parts) => { const body = Buffer.concat(parts), head = Buffer.alloc(8); head.writeUInt32BE(body.length + 8); head.write(type, 4, 'latin1'); return Buffer.concat([head, body]); };
const u32 = (...list) => { const b = Buffer.alloc(4 * list.length); list.forEach((v, i) => b.writeUInt32BE(v >>> 0, 4 * i)); return b; };
const u16 = (...list) => { const b = Buffer.alloc(2 * list.length); list.forEach((v, i) => b.writeUInt16BE(v & 0xffff, 2 * i)); return b; };
const zero = n => Buffer.alloc(n), text = s => Buffer.from(s, 'latin1'), SAME = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** `frames` are [{ data, key }] in order, `setup` is what the encoder says about itself (avcC). */
export function mp4({ frames, setup, width, height, fps }) {
  const tick = 1000, scale = fps * tick, length = frames.length * tick, sizes = frames.map(f => f.data.length), keys = frames.flatMap((f, i) => f.key ? [i + 1] : []);
  const sample = box('avc1', zero(6), u16(1), zero(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), zero(32), u16(24, -1), box('avcC', setup));
  const moov = start => box('moov',
    box('mvhd', u32(0, 0, 0, scale, length, 0x10000), u16(0x100, 0), zero(8), SAME, zero(24), u32(2)),
    box('trak', box('tkhd', u32(3, 0, 0, 1, 0, length), zero(8), u16(0, 0, 0, 0), SAME, u32(width << 16, height << 16)),
      box('mdia', box('mdhd', u32(0, 0, 0, scale, length), u16(0x55c4, 0)), box('hdlr', u32(0, 0), text('vide'), zero(12), text('WebMold\0')),
        box('minf', box('vmhd', u32(1), zero(8)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
          box('stbl', box('stsd', u32(0, 1), sample), box('stts', u32(0, 1, frames.length, tick)), box('stss', u32(0, keys.length, ...keys)), box('stsc', u32(0, 1, 1, frames.length, 1)), box('stsz', u32(0, 0, frames.length, ...sizes)), box('stco', u32(0, 1, start)))))));
  const kind = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41'));
  return Buffer.concat([kind, moov(kind.length + moov(0).length + 8), box('mdat', ...frames.map(f => f.data))]);
}
