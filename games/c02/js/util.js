'use strict';
// ------------------------------------------------------------
//  共通ユーティリティ・グローバル状態
// ------------------------------------------------------------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function hash1(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); }
function hash2(a, b) { const x = Math.sin(a * 127.1 + b * 311.7 + 74.7) * 43758.5453123; return x - Math.floor(x); }
function noise1(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash1(i), hash1(i + 1), u) * 2 - 1;
}
function fbm1(x, oct) {
  oct = oct || 4;
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise1(x * f + i * 17.31); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hexc(h) {
  h = h.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
function css(c, a) {
  if (a === undefined) a = 1;
  a = a < 0 ? 0 : a > 1 ? 1 : a;
  return 'rgba(' + (c[0] < 0 ? 0 : c[0] > 255 ? 255 : c[0] | 0) + ',' + (c[1] < 0 ? 0 : c[1] > 255 ? 255 : c[1] | 0) + ',' + (c[2] < 0 ? 0 : c[2] > 255 ? 255 : c[2] | 0) + ',' + a.toFixed(3) + ')';
}
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// 光のにじみ用スプライト（白い放射グラデーション）
const GlowSprite = (() => {
  const cache = {};
  return function (c) {
    const key = c.join(',');
    if (cache[key]) return cache[key];
    const s = 64, cv = makeCanvas(s, s), g = cv.getContext('2d');
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, css(c, 1));
    gr.addColorStop(0.18, css(c, 0.55));
    gr.addColorStop(0.45, css(c, 0.16));
    gr.addColorStop(1, css(c, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    cache[key] = cv;
    return cv;
  };
})();

// ---------------- 色（夕方 → 夜のブルーアワー） ----------------
const PAL_SRC = {
  skyTop:  ['#3a4e98', '#0b1335'],
  skyMid:  ['#8c84bd', '#1f2b66'],
  skyLow:  ['#ee9e88', '#4a4381'],
  skyHor:  ['#ffcf90', '#c27682'],
  sunGlow: ['#fff0c0', '#f09a72'],
  mtn1:    ['#a28fb2', '#343a6c'],
  mtn2:    ['#82739f', '#282d5c'],
  mtn3:    ['#635884', '#1e2249'],
  haze:    ['#eab5a2', '#3d3e72'],
  road:    ['#5f5a68', '#2a2b40'],
  roadHi:  ['#9a8890', '#3a3d5a'],
  line:    ['#efe5d8', '#a3a9cc'],
  curb:    ['#a29aa2', '#44476a'],
  bankTop: ['#7a7844', '#1c282c'],
  bankBot: ['#34361f', '#0b101b'],
  grassHi: ['#d7b56c', '#4a5a72'],
  rail:    ['#f2e6da', '#9ea6c8'],
  railSh:  ['#a8989e', '#53587c'],
  pole:    ['#8a828c', '#30334c'],
  poleHi:  ['#f0bf92', '#596088'],
  wire:    ['#3b3440', '#11132a'],
  silh:    ['#3a2f4c', '#151836'],
  rim:     ['#ffd49a', '#93aaf0'],
  stem:    ['#8f7d4a', '#262b3a'],
  fgGrass: ['#454e27', '#0a1218'],
  bark:    ['#4c3c44', '#151830'],
  kaki:    ['#f2892c', '#7a4a4c'],
  scarf:   ['#e64a3c', '#c8424e'],
  scarfSt: ['#ffe0bf', '#e8c8d2'],
};
const PAL = {};
for (const k in PAL_SRC) PAL[k] = [hexc(PAL_SRC[k][0]), hexc(PAL_SRC[k][1])];

// ---------------- グローバル状態 ----------------
const G = {
  T: 0,           // 経過時間（ゲーム内秒）
  N: 0,           // 夜の度合い 0=夕焼け 1=ブルーアワー
  S: 1, dpr: 1, dprCap: 2,
  VW: 1280, VH: 720, oy: 0,
  camX: 0, camY: 0, camVX: 0, camDX: 0, camDY: 0,
  change: null,   // 大きな変化（街の灯り）  {t0, cx, cy}
  C: {},          // 現在の色
  wind: -40, gust: 0.5,
  sunY: 262,
  timeScale: 1,
  firstInput: -1,
};
function updatePalette() {
  for (const k in PAL) G.C[k] = mixc(PAL[k][0], PAL[k][1], G.N);
}
updatePalette();

// 変化の光の輪：画面上の点に光が届いてからの秒数（まだなら負）
const REV_V = 430, REV_A = 230;
function revealRadius() {
  if (!G.change) return 0;
  const t = G.T - G.change.t0;
  return REV_V * t + 0.5 * REV_A * t * t;
}
function revealSince(sx, sy) {
  if (!G.change) return -1;
  const d = Math.hypot(sx - G.change.cx, sy - G.change.cy);
  const tau = (-REV_V + Math.sqrt(REV_V * REV_V + 2 * REV_A * d)) / REV_A;
  return (G.T - G.change.t0) - tau;
}
// 世界座標（道の層）→ 画面座標
function wsx(x) { return x - G.camX; }
function wsy(y) { return y - G.camY + G.oy; }
