'use strict';
// 共通ユーティリティ
window.G = window.G || {};
(function (G) {
  const TAU = Math.PI * 2;
  G.TAU = TAU;
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = (t) => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  G.sstep = (a, b, v) => G.smooth((v - a) / (b - a));
  G.easeInOut = (t) => { t = G.clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  G.easeOut = (t) => { t = G.clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
  G.easeIn = (t) => { t = G.clamp(t, 0, 1); return t * t * t; };
  G.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  G.wrapAng = (a) => { a = a % TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
  G.angDiff = (a, b) => G.wrapAng(b - a);

  // 再現可能な乱数
  G.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  G.rand = (a, b) => a + (b - a) * Math.random();
  G.pick = (arr, r) => arr[Math.floor((r ? r() : Math.random()) * arr.length) % arr.length];

  // 周期的な1次元バリューノイズ
  G.noise1 = function (rand, n) {
    const v = [];
    for (let i = 0; i < n; i++) v.push(rand() * 2 - 1);
    return function (x) {
      x = ((x % n) + n) % n;
      const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
      return v[i] + (v[(i + 1) % n] - v[i]) * u;
    };
  };

  G.pointInPoly = function (x, y, p) {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  };
  G.distToSeg = function (px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };
  G.distToPoly = function (x, y, p) {
    let m = 1e9;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const d = G.distToSeg(x, y, p[j][0], p[j][1], p[i][0], p[i][1]);
      if (d < m) m = d;
    }
    return m;
  };
  // 符号付き距離（内側が負）
  G.sdPoly = (x, y, p) => { const d = G.distToPoly(x, y, p); return G.pointInPoly(x, y, p) ? -d : d; };
  G.distToPolyline = function (x, y, p) {
    let m = 1e9;
    for (let i = 1; i < p.length; i++) {
      const d = G.distToSeg(x, y, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]);
      if (d < m) m = d;
    }
    return m;
  };

  // 色
  G.hex2rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  G.rgba = (r, g, b, a) => (a === undefined ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`);
  G.mix = function (h1, h2, t, a) {
    const A = G.hex2rgb(h1), B = G.hex2rgb(h2);
    return G.rgba(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, a);
  };
  G.withAlpha = (h, a) => { const c = G.hex2rgb(h); return G.rgba(c[0], c[1], c[2], a); };
  G.shade = function (h, k) { // k<1 暗く, k>1 明るく
    const c = G.hex2rgb(h);
    if (k <= 1) return G.rgba(c[0] * k, c[1] * k, c[2] * k);
    const t = k - 1;
    return G.rgba(c[0] + (255 - c[0]) * t, c[1] + (255 - c[1]) * t, c[2] + (255 - c[2]) * t);
  };

  G.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // 点列をなめらかな閉じたパスに
  G.smoothPath = function (ctx, pts) {
    const n = pts.length;
    ctx.beginPath();
    ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  };
  G.smoothPath2D = function (pts) {
    const p = new Path2D();
    const n = pts.length;
    p.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    p.closePath();
    return p;
  };
  G.polyPath2D = function (pts) {
    const p = new Path2D();
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    p.closePath();
    return p;
  };

  // 閉じた折れ線を等間隔に再サンプリング
  G.resampleClosed = function (pts, step) {
    const n = pts.length;
    let total = 0;
    const segs = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push(l);
      total += l;
    }
    const m = Math.max(8, Math.round(total / step));
    const out = [];
    let si = 0, acc = 0;
    for (let k = 0; k < m; k++) {
      const target = (k / m) * total;
      while (si < n - 1 && acc + segs[si] < target) { acc += segs[si]; si++; }
      const a = pts[si], b = pts[(si + 1) % n];
      const t = segs[si] ? (target - acc) / segs[si] : 0;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  };

  // 3次ベジェ
  G.bezier = function (p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  };
  G.sampleBezier = function (p0, p1, p2, p3, step) {
    // 概算長さ
    let len = 0, prev = p0;
    for (let i = 1; i <= 40; i++) { const q = G.bezier(p0, p1, p2, p3, i / 40); len += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; }
    const n = Math.max(2, Math.ceil(len / step));
    const out = [];
    for (let i = 0; i <= n; i++) out.push(G.bezier(p0, p1, p2, p3, i / n));
    return out;
  };

  // ぼかしたシルエット（影）を作る
  G.blurSilhouette = function (src, blur, pad, color) {
    const c = G.canvas(src.width + pad * 2, src.height + pad * 2);
    const x = c.getContext('2d');
    const off = c.width + 50;
    x.shadowColor = color || 'rgba(0,0,0,1)';
    x.shadowBlur = blur;
    x.shadowOffsetX = off;
    x.drawImage(src, pad - off, pad);
    return c;
  };
})(window.G);
