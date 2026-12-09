/* c15 うちわの風こうかん — 共通ユーティリティと投影 */
(function () {
  'use strict';
  const C = (window.C15 = window.C15 || {});

  // 設計上の画面座標（1600x900）。実画面へは view 変換で拡大縮小する。
  C.DW = 1600;
  C.DH = 900;

  // 一点透視のカメラ。座った子どもの目の高さ(0.65m)から奥を見ている。
  const CAM = (C.CAM = { cx: 800, cy: 470, f: 1200, y: 0.65 });

  // ワールド(m) → 設計座標(px)
  C.P = function (X, Y, Z) {
    const s = CAM.f / Z;
    return { x: CAM.cx + X * s, y: CAM.cy - (Y - CAM.y) * s, s: s };
  };

  C.lerp = (a, b, t) => a + (b - a) * t;
  C.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  C.smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  C.easeOut = (t) => 1 - Math.pow(1 - C.clamp(t, 0, 1), 3);
  C.easeInOut = (t) => {
    t = C.clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  C.angDiff = (a, b) => {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  C.rng = function (seed) {
    let s = seed | 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const R0 = C.rng(9137);
  const TAB = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) TAB[i] = R0();
  // 0..1 のなめらかな値ノイズ
  C.noise = function (x) {
    const i = Math.floor(x),
      f = x - i,
      u = f * f * (3 - 2 * f);
    return TAB[i & 1023] * (1 - u) + TAB[(i + 1) & 1023] * u;
  };
  // -1..1
  C.sn = (x, seed) => C.noise(x + (seed || 0) * 61.7) * 2 - 1;
  C.fbm = (x, seed) =>
    C.sn(x, seed) * 0.6 + C.sn(x * 2.3, (seed || 0) + 3) * 0.3 + C.sn(x * 5.1, (seed || 0) + 7) * 0.1;

  C.hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  C.mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  C.css = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')';
  C.mixHex = (h1, h2, t, a) => C.css(C.mixc(C.hex(h1), C.hex(h2), t), a);

  // 3D 多角形のパス
  C.path3 = function (g, pts) {
    for (let i = 0; i < pts.length; i++) {
      const p = C.P(pts[i][0], pts[i][1], pts[i][2]);
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.closePath();
  };
  C.fill3 = function (g, pts, style) {
    g.beginPath();
    C.path3(g, pts);
    g.fillStyle = style;
    g.fill();
  };
  C.line3 = function (g, a, b) {
    const p = C.P(a[0], a[1], a[2]),
      q = C.P(b[0], b[1], b[2]);
    g.moveTo(p.x, p.y);
    g.lineTo(q.x, q.y);
  };

  // 2D 点列をなめらかに通る閉じた/開いた曲線
  C.smoothPath = function (g, pts, closed) {
    const n = pts.length;
    if (n < 2) return;
    if (!closed) {
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < n - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2,
          my = (pts[i][1] + pts[i + 1][1]) / 2;
        g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      g.lineTo(pts[n - 1][0], pts[n - 1][1]);
      return;
    }
    const m0x = (pts[n - 1][0] + pts[0][0]) / 2,
      m0y = (pts[n - 1][1] + pts[0][1]) / 2;
    g.moveTo(m0x, m0y);
    for (let i = 0; i < n; i++) {
      const a = pts[i],
        b = pts[(i + 1) % n];
      g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    g.closePath();
  };

  C.makeCanvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  // 画面表示の変換（resize で更新）
  C.view = { scale: 1, ox: 0, oy: 0, dpr: 1, W: 1, H: 1, vx0: 0, vy0: 0, vx1: 1600, vy1: 900 };
  C.applyView = function (g, k) {
    const v = C.view;
    k = k || 1;
    g.setTransform(v.scale * v.dpr * k, 0, 0, v.scale * v.dpr * k, v.ox * v.dpr * k, v.oy * v.dpr * k);
  };
})();
