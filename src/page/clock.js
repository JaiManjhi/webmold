// The page's own clock. Runs inside the page being measured, before any of its scripts.
//
// Timers, frames, dates and CSS animations all follow one clock that we move by hand, a frame at a time. A busy computer then
// makes the scan slower, but it can no longer bend a curve, and standing still for two seconds takes far less than two seconds.
// Nothing about what the page does is changed, only how fast its time passes.
(() => {
  if (window.__clock) return;
  if (window.top !== window) {
    // A page inside the page, such as a chat window or a player. Nobody molds it, yet it draws as fast as it can and holds up everything else. Four pictures a second will do.
    const draw = requestAnimationFrame.bind(window), later = setTimeout.bind(window); window.requestAnimationFrame = fn => later(() => draw(fn), 250); window.cancelAnimationFrame = clearTimeout.bind(window); return;
  }
  const real = { raf: requestAnimationFrame.bind(window), now: performance.now.bind(performance), Date, timeout: setTimeout.bind(window) };
  const FRAME = 1000 / 60, born = Date.now() - performance.now();
  let time = performance.now(), live = true, ticking = null, last = 0, id = 1e6, pictured = true;
  const timers = new Map(), frames = new Map(), idle = new Map();

  // ---------- what the page's scripts see ----------
  performance.now = () => time;
  window.Date = class extends Date { constructor(...a) { if (a.length) super(...a); else super(born + time); } static now() { return Math.round(born + time); } };
  const call = (fn, args) => { try { typeof fn === 'function' ? fn.apply(window, args) : (0, eval)(String(fn)); } catch (e) { real.timeout(() => { throw e; }); } };
  const later = (fn, ms, args, every) => { timers.set(++id, { fn, args, due: time + Math.max(every ? 4 : 0, +ms || 0), every: every ? Math.max(4, +ms || 0) : 0, n: id }); return id; };
  window.setTimeout = (fn, ms, ...args) => later(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => later(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = n => { timers.delete(n); };
  window.requestAnimationFrame = fn => { frames.set(++id, fn); return id; };
  window.cancelAnimationFrame = n => { frames.delete(n); };
  window.requestIdleCallback = fn => { idle.set(++id, fn); return id; };
  window.cancelIdleCallback = n => { idle.delete(n); };

  // CSS animations and transitions have a clock of their own inside the browser. We hold each one and move it ourselves.
  const A = Animation.prototype, field = name => { const d = Object.getOwnPropertyDescriptor(A, name); return { get: a => d.get.call(a), set: (a, v) => d.set?.call(a, v), d }; };
  const spot = field('currentTime'), began = field('startTime'), state = field('playState'), pause = A.pause, play = A.play, finish = A.finish, cancel = A.cancel, reverse = A.reverse;
  const held = new WeakSet(), owed = new WeakMap(), line = Object.getOwnPropertyDescriptor(AnimationTimeline.prototype, 'currentTime');
  Object.defineProperty(AnimationTimeline.prototype, 'currentTime', { configurable: true, get() { return this === document.timeline ? time : line.get.call(this); } });
  Object.defineProperty(A, 'playState', { configurable: true, get() { return held.has(this) ? 'running' : state.get(this); } });
  Object.defineProperty(A, 'startTime', { configurable: true, get() { return held.has(this) ? time - spot.get(this) / (this.playbackRate || 1) : began.get(this); },
    set(v) { if (v === null || this.timeline !== document.timeline) { held.delete(this); began.set(this, v); return; } hold(this); spot.set(this, (time - v) * this.playbackRate); } });
  A.pause = function () { held.delete(this); return pause.call(this); };
  A.play = function () { held.delete(this); return play.call(this); };
  A.reverse = function () { held.delete(this); return reverse.call(this); };
  A.finish = function () { held.delete(this); return finish.call(this); };
  A.cancel = function () { held.delete(this); return cancel.call(this); };
  const hold = a => { if (!held.has(a)) { held.add(a); const at = spot.get(a); pause.call(a); if (at !== null) spot.set(a, at); } };

  // Endless loops are held too. Left alone, a single one keeps the browser drawing non-stop and slows every other page.
  function moveAnimations(ms) {
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline) continue;
      if (!held.has(a)) {
        if (state.get(a) !== 'running') continue;
        hold(a); continue; // it starts on this frame
      }
      const rate = a.playbackRate, end = a.effect?.getComputedTiming().endTime ?? 0; let pass = ms;
      if (end === Infinity) { pass += owed.get(a) || 0; if (pass < 99) { owed.set(a, pass); continue; } owed.set(a, 0); } // ten steps a second are plenty for a loop
      const next = (spot.get(a) ?? 0) + pass * rate;
      try { if ((rate > 0 && next >= end) || (rate < 0 && next <= 0)) { held.delete(a); finish.call(a); } else spot.set(a, next); } catch { held.delete(a); }
    }
  }

  // A playing video does the same, in real time. Unless we take pictures of them, videos stand still, and the page is not told.
  const M = HTMLMediaElement.prototype, stop = M.pause, paused = Object.getOwnPropertyDescriptor(M, 'paused').get, quiet = new WeakSet(); let hushed = false;
  const still = v => { if (v instanceof HTMLVideoElement && !paused.call(v)) { quiet.add(v); stop.call(v); } };
  Object.defineProperty(M, 'paused', { configurable: true, get() { return quiet.has(this) ? false : paused.call(this); } });
  M.pause = function () { quiet.delete(this); return stop.call(this); };
  addEventListener('play', e => { if (hushed) still(e.target); }, true);
  addEventListener('pause', e => { if (quiet.has(e.target)) e.stopImmediatePropagation(); }, true);
  const hush = (on = true) => { hushed = on; document.querySelectorAll('video').forEach(on ? still : v => { if (quiet.delete(v)) v.play().catch(() => {}); }); };

  // ---------- moving the clock ----------
  const channel = new MessageChannel(), turns = []; channel.port1.onmessage = () => turns.shift()?.();
  const turn = () => new Promise(done => { turns.push(done); channel.port2.postMessage(0); });
  const frame = () => new Promise(done => real.raf(done));

  // Chrome makes a page wait a full 17ms for a frame in which nothing changes. One pixel, too faint to see, moves back and forth, so
  // that every frame counts as a change. A page that stands still is then measured many times faster.
  let dot = null, side = 0;
  const nudge = () => {
    if (live || !document.body) return;
    if (!dot?.isConnected) { dot = document.createElement('i'); dot.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;background:rgba(127,127,127,.01);will-change:transform;pointer-events:none;z-index:2147483647'; document.documentElement.append(dot); }
    dot.style.transform = `translateX(${side ^= 1}px)`;
  };

  async function tick(ms, draw) {
    if (window.__clock.busy) { const rest = last + ms - real.now(); if (rest > 1) await new Promise(done => real.timeout(done, rest)); } // files are still arriving: do not run ahead of them
    last = real.now();
    // What came into view in the last frame is told to the page in a message of its own, right after that frame. Two turns make sure it has arrived before time moves on, however busy the computer is.
    if (!live && pictured) { await turn(); await turn(); }
    pictured = live || (draw && window.__clock.drawn);
    const goal = time + ms;
    for (let n = 0; n < 5000; n++) {
      let next = null; for (const [k, t] of timers) if (t.due <= goal && (!next || t.due < next[1].due || (t.due === next[1].due && t.n < next[1].n))) next = [k, t];
      if (!next) break;
      const [k, t] = next; time = Math.max(time, t.due);
      if (t.every) t.due = time + t.every; else timers.delete(k);
      call(t.fn, t.args); await null;
    }
    time = goal;
    for (const [k, fn] of [...idle]) { idle.delete(k); call(fn, [{ didTimeout: false, timeRemaining: () => 12 }]); }
    if (pictured) { nudge(); await turn(); await frame(); } else await turn(); // on a live page everything below happens inside a real frame
    moveAnimations(ms);
    const due = [...frames]; for (const [k, fn] of due) if (frames.delete(k)) { call(fn, [time]); await null; }
    window.__clock.ticks++;
  }
  // `draw` off: time passes without a picture, which is far cheaper. What the browser itself watches for the page, such as what came into view, then waits for the next drawn frame.
  const step = (ms = FRAME, draw = true) => ticking ??= tick(ms, draw).finally(() => { ticking = null; });
  // `drawn` off: time passes without drawing. Only for our own page of boxes, which listens to nothing but the clock.
  window.__clock = { step, FRAME, real, hush, drawn: true, busy: 0, ticks: 0, get live() { return live; }, take() { live = false; return ticking; } };

  // Until we take over, time passes as usual, except that a long hiccup counts as a single frame.
  (async () => {
    for (let t = real.now(); live;) {
      const rest = FRAME - (real.now() - t); if (rest > 1) await new Promise(done => real.timeout(done, rest));
      const now = real.now(), ms = Math.min(FRAME * 2, Math.max(FRAME, now - t)); t = now; if (live) await step(ms);
    }
  })();
})();
