// One lit object that turns with the scroll and leans toward the pointer. Needs three.js, which is free: npm install three
//   import { object } from './object.js';
//   object(document.querySelector('canvas'), { shape: 'slabs', color: '#d8d4cc', light: '#fff3e2', rim: '#e98a63', fov: 28, turn: 1.2 });
// `shape` is only where you start: 'slabs' for hard edges, 'body' for soft ones. Replace build() with something that belongs to the brand.
import * as THREE from 'three';

function build(shape, material) {
  const group = new THREE.Group(), add = (geometry, place) => { const m = new THREE.Mesh(geometry, material); place(m); group.add(m); return m; };
  if (shape === 'slabs') for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(2.2 - i * .16, .16, 1.5 - i * .1, 1, 1, 1), m => { m.position.y = (i - 2) * .3; m.rotation.y = i * .11; });
  else { const g = new THREE.SphereGeometry(1.35, 128, 96), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + .09 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.y * 2.7) + .05 * Math.sin(v.z * 5)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); add(g, () => {}); }
  return group;
}

export function object(canvas, { shape = 'slabs', color = '#d8d4cc', light = '#fff3e2', rim = '#8fb4ff', fov = 28, turn = 1.2, lean = .18, rough = .42, metal = .15 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, .1, 50), still = matchMedia('(prefers-reduced-motion: reduce)').matches, thing = build(shape, new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: .35, clearcoatRoughness: .5 }));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; camera.position.set(0, .7, 7.4); camera.lookAt(0, 0, 0); scene.add(thing);
  // Three lights: a large warm key, a rim from behind that draws the edge, and a little fill so that no side is dead.
  const key = new THREE.DirectionalLight(light, 3.1), back = new THREE.DirectionalLight(rim, 2.4); key.position.set(3, 4, 4); back.position.set(-5, 1.2, -1.6); scene.add(key, back, new THREE.HemisphereLight(light, '#0b0b0d', .55));
  let frame = 0, shown = true; const goal = { x: 0, y: 0 }, eye = { x: 0, y: 0 };
  const along = () => { const r = canvas.getBoundingClientRect(); return Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height))); };
  const draw = () => { eye.x += (goal.x - eye.x) * .07; eye.y += (goal.y - eye.y) * .07; thing.rotation.set(.22 + eye.y * lean, (along() - .5) * turn + eye.x * lean * 2 - .5, 0); renderer.render(scene, camera); };
  const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight); camera.updateProjectionMatrix(); draw(); };
  const run = () => { frame = 0; if (!shown || still) return; draw(); frame = requestAnimationFrame(run); }, move = e => { goal.x = e.clientX / innerWidth - .5; goal.y = e.clientY / innerHeight - .5; };
  const sizes = new ResizeObserver(fit), eyes = new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown && !frame) run(); }); sizes.observe(canvas); eyes.observe(canvas); if (!still) addEventListener('pointermove', move, { passive: true }); fit();
  return { scene, thing, stop() { cancelAnimationFrame(frame); sizes.disconnect(); eyes.disconnect(); removeEventListener('pointermove', move); renderer.dispose(); } };
}
