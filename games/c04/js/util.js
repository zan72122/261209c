'use strict';
// 共通ユーティリティとレイアウト
const G = window.G = {};

G.rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
G.smooth = t => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
G.pick = arr => arr[(Math.random() * arr.length) | 0];
G.d2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
G.approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

G.rng = function (seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

G.mix = (c1, c2, t) => [
  c1[0] + (c2[0] - c1[0]) * t,
  c1[1] + (c2[1] - c1[1]) * t,
  c1[2] + (c2[2] - c1[2]) * t
];
G.rgb = (c, a) => a === undefined
  ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
  : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
G.shade = (c, f) => [G.clamp(c[0] * f, 0, 255), G.clamp(c[1] * f, 0, 255), G.clamp(c[2] * f, 0, 255)];

G.canvas = function (w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
};

// なめらかな1次元ノイズ（風など）
G.noise = (function () {
  const r = G.rng(7), p = [];
  for (let i = 0; i < 256; i++) p.push(r() * 2 - 1);
  return function (x) {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return p[i & 255] * (1 - u) + p[(i + 1) & 255] * u;
  };
})();

// 画面レイアウト
G.L = {};
G.layout = function (W, H) {
  const L = G.L;
  L.W = W; L.H = H;
  L.K = G.clamp(Math.min(Math.sqrt(W * H) / 980, W / 680, H / 440), 0.42, 1.7);
  L.portrait = H > W * 1.05;
  L.A = L.K * (L.portrait ? 1.7 : 1.55);   // 人や木の実の大きさ
  L.horizon = H * (L.portrait ? 0.30 : 0.33);
  L.gTop = H * (L.portrait ? 0.40 : 0.44);   // 広場の土の奥の端
  L.gBot = H;
  L.scaleAt = y => 0.6 + 0.52 * G.clamp((y - L.gTop) / (H - L.gTop), -0.2, 1.1);
  // シーソー
  L.ssX = W * 0.5;
  L.ssY = L.gTop + (H - L.gTop) * (L.portrait ? 0.46 : 0.43);
  L.ssS = L.scaleAt(L.ssY);
  L.ssLen = Math.min(W * (L.portrait ? 0.78 : 0.5), 265 * L.A * L.ssS);
  // 入口（植え込みの切れ目）
  L.gateX = W * (L.portrait ? 0.3 : 0.25);
  L.gateY = L.gTop - 2;
  // 木
  const cr = Math.min(Math.max(W, H) * 0.2, Math.min(W * 0.26, H * 0.36));
  L.treeL = { x: W * 0.06, y: L.gTop + (H - L.gTop) * 0.2, cx: W * 0.09, cy: H * 0.17, r: cr };
  L.treeR = { x: W * 0.94, y: L.gTop + (H - L.gTop) * 0.16, cx: W * 0.91, cy: H * 0.15, r: cr * 0.92 };
  // 太陽
  L.sunX = W * 0.68; L.sunY = H * 0.07;
  // 歩ける範囲
  L.minX = W * 0.035; L.maxX = W * 0.965;
  L.minY = L.gTop + 10 * L.K; L.maxY = H - 8 * L.K;
};

G.inPlaza = (x, y) => {
  const L = G.L;
  return { x: G.clamp(x, L.minX, L.maxX), y: G.clamp(y, L.minY, L.maxY) };
};

// 広場のランダムな地点（シーソーの周りは避ける）
G.randomSpot = function (margin = 0) {
  const L = G.L;
  for (let i = 0; i < 30; i++) {
    const x = G.rand(L.minX + margin, L.maxX - margin);
    const y = G.rand(L.minY + margin * 0.3, L.maxY - margin * 0.5);
    const s = L.scaleAt(y);
    if (Math.abs(y - L.ssY) < 34 * L.A * s && Math.abs(x - L.ssX) < L.ssLen * 0.5 + 40 * L.A * s) continue;
    return { x, y };
  }
  return { x: L.W * 0.3, y: L.ssY + 60 * L.A };
};
