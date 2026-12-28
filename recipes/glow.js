// A slow field of colored light, drawn by the graphics card. For a hero that glows, where the reference has a canvas or a video that does.
//   import { glow } from './glow.js';
//   glow(document.querySelector('canvas'), { colors: ['#0b0b0d', '#24314f', '#e98a63'], speed: .05, scale: 1.4, grain: .04 });
// The first color is the background. Give the canvas a size in CSS, and a background color for the moment before it draws.
const VERTEX = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const FRAGMENT = `precision highp float; uniform vec2 size; uniform float time, scale, grain; uniform vec2 at; uniform vec3 a, b, c;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p){ float v = 0., w = .62; for (int i = 0; i < 3; i++) { v += w * noise(p); p = mat2(.8, .6, -.6, .8) * p * 1.9 + 17.; w *= .4; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / size, p = (uv - .5) * vec2(size.x / size.y, 1.) * scale + at * .12;
  vec2 bend = vec2(cloud(p + time), cloud(p + 5.2 - time * .7)); float n = cloud(p + bend * 1.6 + vec2(time * .4, 0.)), light = smoothstep(.14, .5, n) * smoothstep(.95, .12, length((uv - vec2(.5, .42)) * vec2(1., 1.15)));
  vec3 color = mix(a, b, light); color = mix(color, c, smoothstep(.36, .62, bend.x * .5 + n * .5) * light);
  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy + time) - .5) * grain, 1.);
}`;
const rgb = text => { const x = new OffscreenCanvas(1, 1).getContext('2d'); x.fillStyle = text; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v / 255); };

export function glow(canvas, { colors, speed = .05, scale = 1.4, grain = .035, pointer = false } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false }); if (!gl) return { stop() {} }; // the CSS background stays
  const part = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; }, program = gl.createProgram();
  gl.attachShader(program, part(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, part(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = name => gl.getUniformLocation(program, name), still = matchMedia('(prefers-reduced-motion: reduce)').matches, eye = [0, 0], goal = [0, 0]; ['a', 'b', 'c'].forEach((n, i) => gl.uniform3fv(at(n), rgb(colors[i] ?? colors.at(-1)))); gl.uniform1f(at('scale'), scale); gl.uniform1f(at('grain'), grain);
  let frame = 0, shown = true, time = 8;
  const draw = () => { for (const i of [0, 1]) eye[i] += (goal[i] - eye[i]) * .06; gl.uniform2f(at('at'), ...eye); gl.uniform1f(at('time'), time); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const fit = () => { const k = Math.min(devicePixelRatio, 1.5) * .6; canvas.width = Math.max(2, canvas.clientWidth * k); canvas.height = Math.max(2, canvas.clientHeight * k); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(at('size'), canvas.width, canvas.height); draw(); }; // soft light needs few pixels
  const run = () => { frame = 0; if (!shown || still) return; time += speed / 60; draw(); frame = requestAnimationFrame(run); };
  const sizes = new ResizeObserver(fit), eyes = new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown && !frame) run(); }), move = e => { goal[0] = e.clientX / innerWidth - .5; goal[1] = .5 - e.clientY / innerHeight; };
  sizes.observe(canvas); eyes.observe(canvas); if (pointer && !still) addEventListener('pointermove', move, { passive: true }); fit();
  return { stop() { cancelAnimationFrame(frame); sizes.disconnect(); eyes.disconnect(); removeEventListener('pointermove', move); } };
}
