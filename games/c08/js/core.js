'use strict';
// 共通：世界座標・ユーティリティ・キャンバス
(function () {
  const G = window.G = {};
  G.W0 = 1600; G.H0 = 900;
  G.HZ = 430;          // 地平線
  G.GY = 700;          // 動物たちの足もと
  G.C = 540;           // 遠近：y = HZ + C / z（z=2 が動物の列）
  G.BPM = 80; G.BI = 60 / G.BPM;
  G.t = 0; G.songT = 0; G.songStart = performance.now();
  G.view = { s: 1, ox: 0, oy: 0, cw: 1, ch: 1, dpr: 1, x0: 0, y0: 0, x1: 1600, y1: 900 };
  G.shake = 0;

  const U = G.U = {};
  U.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.inv = (a, b, v) => U.clamp((v - a) / (b - a), 0, 1);
  U.smooth = t => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  U.easeOut = t => 1 - Math.pow(1 - U.clamp(t, 0, 1), 3);
  U.easeIn = t => Math.pow(U.clamp(t, 0, 1), 2);
  U.easeInOut = t => { t = U.clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  U.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  const cache = {};
  U.hex = h => {
    if (cache[h]) return cache[h];
    const n = parseInt(h.slice(1), 16);
    return (cache[h] = [n >> 16 & 255, n >> 8 & 255, n & 255]);
  };
  U.mix = (a, b, t) => {
    const A = typeof a === 'string' ? U.hex(a) : a, B = typeof b === 'string' ? U.hex(b) : b;
    return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  };
  U.css = (c, al) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (al === undefined ? 1 : al) + ')';
  U.mixc = (a, b, t, al) => U.css(U.mix(a, b, U.clamp(t, 0, 1)), al);
  U.rgba = (h, al) => U.css(U.hex(h), al);
  // 回転
  U.rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  U.dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // 1次元のなめらかなノイズ
  U.noise1 = (x, seed) => {
    const s = seed || 0;
    return 0.5 * Math.sin(x * 1.0 + s) + 0.3 * Math.sin(x * 2.17 + s * 1.7) + 0.2 * Math.sin(x * 4.33 + s * 2.9);
  };

  // キャンバス
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  G.cv = cv; G.ctx = ctx;
  G.resize = function () {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, window.innerWidth), ch = Math.max(1, window.innerHeight);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    const portrait = ch > cw * 1.1;
    const s = portrait ? Math.min(cw / 1250, ch / 740) : Math.min(cw / 1540, ch / 740);
    const ox = cw / 2 - (portrait ? 770 : 815) * s;
    let oy = ch / 2 - 530 * s;
    if (portrait) oy = ch * 0.62 - G.GY * s;          // 縦長：足もとを画面の6割の高さに
    else if ((ch - oy) / s > 1000) oy = ch - 1000 * s; // 横長：下端を y=1000 にそろえる
    Object.assign(G.view, { s, ox, oy, cw, ch, dpr, x0: -ox / s, y0: -oy / s, x1: (cw - ox) / s, y1: (ch - oy) / s });
    if (G.onResize) G.onResize();
  };
  G.toWorld = (px, py) => [(px - G.view.ox) / G.view.s, (py - G.view.oy) / G.view.s];
  G.setWorld = function (c, sx, sy) {
    const v = G.view;
    c.setTransform(v.s * v.dpr, 0, 0, v.s * v.dpr, (v.ox + (sx || 0)) * v.dpr, (v.oy + (sy || 0)) * v.dpr);
  };
  G.setScreen = function (c) { const d = G.view.dpr; c.setTransform(d, 0, 0, d, 0, 0); };
})();
