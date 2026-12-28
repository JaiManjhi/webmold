// Many small points of light that drift and twinkle. For star fields, dust and particles.
//   import { stars } from './stars.js';
//   stars(document.querySelector('canvas'), { color: '#f4f3f0', count: 240, drift: 6, twinkle: .6, depth: .4 });
export function stars(canvas, { color = '#fff', count = 240, drift = 6, twinkle = .6, depth = .4, size = 1.3, seed = 7 } = {}) {
  const x = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let s = seed, frame = 0, shown = true, before = 0, clock = 0;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647, dots = Array.from({ length: count }, () => ({ x: random(), y: random(), z: .25 + random() * .75, at: random() * 6.28, pace: .4 + random() })); // the same sky on every visit
  const draw = () => {
    const w = canvas.width, h = canvas.height, k = w / canvas.clientWidth, lift = scrollY * depth * k; x.clearRect(0, 0, w, h); x.fillStyle = color;
    for (const d of dots) { x.globalAlpha = d.z * (1 - twinkle * .5 + twinkle * .5 * Math.sin(clock * d.pace + d.at)); const py = ((d.y * h - lift * d.z - clock * drift * d.z * k) % h + h) % h; x.beginPath(); x.arc(d.x * w, py, size * d.z * k, 0, 6.3); x.fill(); } x.globalAlpha = 1;
  };
  const fit = () => { const k = Math.min(devicePixelRatio, 2); canvas.width = Math.max(2, canvas.clientWidth * k); canvas.height = Math.max(2, canvas.clientHeight * k); draw(); };
  const run = now => { frame = 0; if (!shown || still) return; clock += Math.min(.05, (now - (before || now)) / 1000); before = now; draw(); frame = requestAnimationFrame(run); };
  const sizes = new ResizeObserver(fit), eyes = new IntersectionObserver(([e]) => { shown = e.isIntersecting; before = 0; if (shown && !frame) frame = requestAnimationFrame(run); }); sizes.observe(canvas); eyes.observe(canvas); fit();
  return { stop() { cancelAnimationFrame(frame); sizes.disconnect(); eyes.disconnect(); } };
}
