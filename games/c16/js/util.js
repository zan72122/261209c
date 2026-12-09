'use strict';
/* ---------- 共通ユーティリティ ---------- */
const TAU = Math.PI * 2;
function rand(a, b) {
  if (a === undefined) return Math.random();
  if (b === undefined) return Math.random() * a;
  return a + Math.random() * (b - a);
}
function randi(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
function chance(p) { return Math.random() < p; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function invLerp(a, b, v) { return clamp((v - a) / (b - a), 0, 1); }
function smoothstep(a, b, v) { const t = invLerp(a, b, v); return t * t * (3 - 2 * t); }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInCubic(t) { return t * t * t; }
function easeInOutSine(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }
function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function approach(v, target, rate, dt) { return target + (v - target) * Math.exp(-rate * dt); }
function angLerp(a, b, t) { let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * t; }

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/* 1次元のなめらかなノイズ（揺れ用） */
const _nz = new Float32Array(1024);
for (let i = 0; i < 1024; i++) _nz[i] = Math.random() * 2 - 1;
function noise1(x) {
  const i = Math.floor(x), f = x - i;
  const a = _nz[i & 1023], b = _nz[(i + 1) & 1023];
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u;
}

/* 色 */
function hexRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(c, a) {
  if (typeof c === 'string') c = hexRgb(c);
  return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')';
}
function mixRgb(c1, c2, t) {
  if (typeof c1 === 'string') c1 = hexRgb(c1);
  if (typeof c2 === 'string') c2 = hexRgb(c2);
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}
/* k>0 で白へ、k<0 で黒へ */
function shadeRgb(c, k) {
  if (typeof c === 'string') c = hexRgb(c);
  if (k >= 0) return mixRgb(c, [255, 255, 255], k);
  return [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)];
}
function warmRgb(c, k) { // 暖色寄せ
  if (typeof c === 'string') c = hexRgb(c);
  return [clamp(c[0] * (1 + 0.12 * k), 0, 255), clamp(c[1] * (1 + 0.03 * k), 0, 255), clamp(c[2] * (1 - 0.1 * k), 0, 255)];
}
function jitterRgb(c, amt, r) {
  r = r || Math.random;
  if (typeof c === 'string') c = hexRgb(c);
  const k = (r() * 2 - 1) * amt;
  return [clamp(c[0] * (1 + k) + (r() - 0.5) * amt * 40, 0, 255), clamp(c[1] * (1 + k) + (r() - 0.5) * amt * 40, 0, 255), clamp(c[2] * (1 + k) + (r() - 0.5) * amt * 30, 0, 255)];
}

/* ベジェ */
function bez3(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}
function bez3d(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
  };
}
function bez2(p0, c, p1, t) {
  const u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y };
}
function bez2d(p0, c, p1, t) {
  const u = 1 - t;
  return { x: 2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x), y: 2 * u * (c.y - p0.y) + 2 * t * (p1.y - c.y) };
}

/* やわらかい丸スプライト（光の斑点やぼかし用） */
function softDot(size, color, inner) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, rgba(color, 1));
  grd.addColorStop(inner === undefined ? 0.35 : inner, rgba(color, 0.55));
  grd.addColorStop(1, rgba(color, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

/* スプライトの影（ぼかした黒シルエット）を作る */
function makeShadow(src, blur, alpha) {
  const pad = Math.ceil(blur * 2.2);
  const c = makeCanvas(src.width + pad * 2, src.height + pad * 2), g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,' + alpha + ')';
  g.shadowBlur = blur;
  g.shadowOffsetX = 4000;
  g.drawImage(src, pad - 4000, pad);
  return { cv: c, pad: pad };
}
