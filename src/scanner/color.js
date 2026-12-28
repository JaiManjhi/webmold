// Small color maths. A color here is [red, green, blue, alpha], as the browser shows it.
const linear = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export const luminance = ([r, g, b]) => .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
/** Puts a see-through color on what is behind it. */
export const over = (top, below) => { const a = top[3] ?? 1; return [0, 1, 2].map(i => top[i] * a + below[i] * (1 - a)).concat(1); };
/** The WCAG contrast between two solid colors, 1 to 21. */
export const ratio = (a, b) => { const [p, q] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (p + .05) / (q + .05); };
const two = v => Math.round(v).toString(16).padStart(2, '0');
export const hex = c => '#' + c.slice(0, 3).map(two).join('');
/** Solid colors as hex, see-through ones as rgba, because the see-through part matters for hairlines and glass. */
export const css = c => (c[3] ?? 1) >= .995 ? hex(c) : `rgba(${c.slice(0, 3).map(Math.round).join(', ')}, ${+(+c[3]).toFixed(3)})`;

/** Lightness 0 to 1, how colorful from 0 to about .37, and the hue in degrees. This is OKLCH. */
export function lch(c) {
  const [r, g, b] = c.slice(0, 3).map(linear), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return { l: .2104542553 * l + .793617785 * m - .0040720468 * s, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360, a: A, b: B };
}
/** How different two colors look. Below .02 most people see no difference. */
export const apart = (a, b) => { const p = lch(a), q = lch(b); return Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b) + Math.abs((a[3] ?? 1) - (b[3] ?? 1)) * .5; };
export const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

/** One word for a hue, for people. */
export function hueName(c) {
  const { l, c: strong, h } = lch(c); if (strong < .025) return l > .93 ? 'white' : l < .22 ? 'black' : 'gray';
  return [[20, 'pink'], [36, 'red'], [75, 'orange'], [112, 'yellow'], [165, 'green'], [215, 'teal'], [270, 'blue'], [310, 'purple'], [361, 'pink']].find(q => h < q[0])[1];
}
