/* c01 — small helpers: SVG elements, tweens, a frame loop and particles */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const FX = { tweens: [], tickers: [], parts: [], layer: null, now: 0 };

  FX.el = function (tag, attrs, parent, html) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (html) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  };
  FX.g = (attrs, parent, html) => FX.el('g', attrs, parent, html);
  let uid = 0;
  FX.uid = (p) => (p || 'u') + (++uid);

  FX.ease = {
    lin: (t) => t,
    out: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    in: (t) => t * t * t,
  };
  // tween(durMs, onUpdate(k), ease) -> promise
  FX.tween = function (dur, fn, ease) {
    return new Promise((res) => {
      FX.tweens.push({ t0: performance.now(), dur, fn, ease: ease || FX.ease.out, res });
    });
  };
  FX.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  FX.addTicker = (fn) => { FX.tickers.push(fn); return () => { FX.tickers = FX.tickers.filter((f) => f !== fn); }; };

  FX.setT = (el, x, y, s, r) => el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(s == null ? 1 : s).toFixed(4)})${r ? ` rotate(${r.toFixed(2)})` : ''}`);

  // particles: {el, x, y, vx, vy, g, life, age, spin, rot, s, s2, fade}
  FX.spawn = function (p) {
    if (!FX.layer) return;
    p.el = FX.g({}, FX.layer, p.html);
    p.age = 0; p.rot = p.rot || 0; p.spin = p.spin || 0; p.g = p.g == null ? 900 : p.g; p.s = p.s || 1; p.s2 = p.s2 == null ? p.s : p.s2;
    FX.parts.push(p);
    return p;
  };
  const COLS = ['#ff5d7a', '#ffd93b', '#5fd38a', '#4aa3ff', '#c3a6ff', '#ff9f43', '#ff8cc6'];
  FX.colors = COLS;
  FX.starPath = 'M0 -10 L2.9 -4 L9.5 -3.1 L4.7 1.5 L5.9 8.1 L0 5 L-5.9 8.1 L-4.7 1.5 L-9.5 -3.1 L-2.9 -4 Z';
  FX.burst = function (x, y, n, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (opts.speed || 520) * (0.4 + Math.random() * 0.8);
      const col = opts.colors ? opts.colors[i % opts.colors.length] : COLS[i % COLS.length];
      const star = Math.random() < (opts.stars == null ? 0.5 : opts.stars);
      FX.spawn({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 200),
        life: (opts.life || 1.1) * (0.7 + Math.random() * 0.6), g: opts.g == null ? 900 : opts.g,
        spin: (Math.random() - 0.5) * 720, s: (opts.size || 1.6) * (0.7 + Math.random() * 0.6), s2: 0.2,
        html: star ? `<path d="${FX.starPath}" fill="${col}" stroke="#3f2d2a" stroke-width="1.2"/>`
          : `<rect x="-5" y="-8" width="10" height="16" rx="3" fill="${col}"/>`,
      });
    }
  };

  function frame(now) {
    const dt = Math.min(0.05, (now - (FX.now || now)) / 1000);
    FX.now = now;
    const tw = FX.tweens; FX.tweens = [];
    for (const t of tw) {
      const k = Math.min(1, (now - t.t0) / t.dur);
      try { t.fn(t.ease(k), k); } catch (e) { console.error(e); }
      if (k >= 1) t.res(); else FX.tweens.push(t);
    }
    for (const f of FX.tickers.slice()) { try { f(dt, now); } catch (e) { console.error(e); } }
    const ps = FX.parts; FX.parts = [];
    for (const p of ps) {
      p.age += dt;
      if (p.age >= p.life || !p.el.isConnected) { p.el.remove(); continue; }
      p.vy += p.g * dt; p.vx *= p.drag || 0.99;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
      const k = p.age / p.life, s = p.s + (p.s2 - p.s) * k;
      p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)}) scale(${s.toFixed(3)})`);
      if (k > 0.6) p.el.setAttribute('opacity', (1 - (k - 0.6) / 0.4).toFixed(2));
      if (p.update) p.update(p, dt);
      FX.parts.push(p);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.FX = FX;
})();
