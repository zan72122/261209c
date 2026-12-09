'use strict';
// ---------- 基本ユーティリティ ----------
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function RNG(seed) {
  let s = (seed | 0) || 1;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash1(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash1(i) * (1 - u) + hash1(i + 1) * u) * 2 - 1; }
function fbm1(x) { return noise1(x) * 0.55 + noise1(x * 2.17 + 13.1) * 0.3 + noise1(x * 4.9 + 71.3) * 0.15; }

// ---------- 色 ----------
function hex(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function css(c, a) {
  if (a === undefined || a >= 1) return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
  return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a < 0 ? 0 : a).toFixed(3) + ')';
}
const WHITE = [255, 255, 255], BLACK = [0, 0, 0];
function lighten(c, k) { return mixc(c, WHITE, k); }
function darken(c, k) { return mixc(c, BLACK, k); }

// くもり(0) と 晴れ(1) の2つの色を持つパレット
const PAL = {};
function defPal(name, over, sun) { PAL[name] = [hex(over), hex(sun)]; }
function pal(name, s) { const p = PAL[name]; return mixc(p[0], p[1], s); }
function palc(name, s, a) { return css(pal(name, s), a); }

defPal('skyTop', '#8e98a4', '#3a78c9');
defPal('skyMid', '#aab1b9', '#79aee0');
defPal('skyHz', '#c9ccd0', '#cfe2f0');
defPal('haze', '#bfc3c7', '#d6e4ee');
defPal('ground', '#a79a88', '#d3b893');
defPal('groundFar', '#b3aa9e', '#d9cbb3');
defPal('groundNear', '#958671', '#c39d73');
defPal('worn', '#7b6a58', '#a07a55');
defPal('ginkgo', '#c2a03e', '#f4c22c');
defPal('ginkgoDk', '#8a7330', '#c48a12');
defPal('ginkgoLt', '#d6bb62', '#ffe680');
defPal('zelkova', '#8f6a4c', '#c9773a');
defPal('trunk', '#544b45', '#5e4a3e');
defPal('trunkLt', '#7a6f66', '#a08670');
defPal('evergreen', '#46553f', '#3f6b36');
defPal('evergreenLt', '#5e6d55', '#6f9a4e');
defPal('hedge', '#4a5843', '#41703a');
defPal('frame', '#3f6680', '#2a78ad');
defPal('frameLt', '#6a8aa0', '#7fc0ea');
defPal('frameDk', '#2b4658', '#164a70');
defPal('chain', '#8e959b', '#b9bec3');
defPal('chainLt', '#c5c9cd', '#ffffff');
defPal('chainDk', '#5d6368', '#646a70');
defPal('seat', '#3a4150', '#27324a');
defPal('fence', '#c7a64a', '#f0c02a');
defPal('fenceDk', '#8f7735', '#b8861a');
defPal('jacket', '#d6676b', '#f45f69');
defPal('jacketLt', '#e58a8c', '#ff9a9c');
defPal('jacketDk', '#a54a51', '#b8394a');
defPal('pants', '#373d52', '#2d3557');
defPal('pantsLt', '#4f566c', '#4c5a8a');
defPal('skin', '#eec7ae', '#ffd3b5');
defPal('skinDk', '#d3a68c', '#e7a484');
defPal('hair', '#2a211d', '#2e1f17');
defPal('hairLt', '#4e423b', '#7a5236');
defPal('shoe', '#e48aa6', '#ff7fab');
defPal('sole', '#e2ded9', '#ffffff');
defPal('shadow', '#6f6a66', '#5a4a6a');

// ---------- 3D → 絵の平面 への投影 ----------
// 単位：m。カメラは高さ CAMH、ブランコの面から 5m 手前、少し右（CAMX）
const F = 700, HZ = 252, CAMH = 0.8, CAMX = 0.6;
function P(X, Y, Z) { const s = F / Z; return [(X - CAMX) * s, HZ - (Y - CAMH) * s, s]; }
function groundY(Z) { return HZ + CAMH * F / Z; }
// 太陽の向き（右上・少し手前から）
const SUN = { x: 0.8, y: 0.5, z: -0.35 };
function shadowPt(X, Y, Z) { return [X - Y * SUN.x / SUN.y, 0, Z - Y * SUN.z / SUN.y]; }

// ---------- オフスクリーン ----------
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// 世界座標の矩形をタイルに焼く。paint(g) は世界座標で描く（毎回同じ結果になること）
const TILE_PX = 2048;
function bakeLayer(x0, y0, x1, y1, scale, paint) {
  const tiles = [];
  const tw = (TILE_PX - 4) / scale;
  for (let ty = y0; ty < y1; ty += tw) {
    for (let tx = x0; tx < x1; tx += tw) {
      const w = Math.min(tw, x1 - tx), h = Math.min(tw, y1 - ty);
      const pw = Math.ceil(w * scale) + 4, ph = Math.ceil(h * scale) + 4;
      const c = makeCanvas(pw, ph);
      const g = c.getContext('2d');
      g.translate(2, 2);
      g.scale(scale, scale);
      g.translate(-tx, -ty);
      paint(g);
      tiles.push({ c, x: tx, y: ty, w, h, sw: w * scale, sh: h * scale });
    }
  }
  return tiles;
}
function drawTiles(ctx, tiles, view) {
  for (const t of tiles) {
    if (view && (t.x > view.x1 || t.x + t.w < view.x0 || t.y > view.y1 || t.y + t.h < view.y0)) continue;
    ctx.drawImage(t.c, 2, 2, t.sw, t.sh, t.x, t.y, t.w, t.h);
  }
}

// スプライト（世界座標の原点 ox,oy を持つ）
function bakeSprite(x0, y0, x1, y1, scale, paint) {
  const w = x1 - x0, h = y1 - y0;
  const c = makeCanvas(w * scale, h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  g.translate(-x0, -y0);
  paint(g);
  return { c, x: x0, y: y0, w, h };
}

// 細かいざらつきのパターン
function makeGrain(size, seed, lo, hi) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  const im = g.createImageData(size, size), d = im.data, r = RNG(seed);
  for (let i = 0; i < size * size; i++) {
    const v = lo + (hi - lo) * r();
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

// 2本のボーンのIK。肩a→手t、長さl1,l2。bendSign で肘の向き
function ik2(ax, ay, tx, ty, l1, l2, bendSign) {
  let dx = tx - ax, dy = ty - ay;
  let d = Math.hypot(dx, dy);
  const maxd = l1 + l2 - 0.01;
  if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
  if (d < 1e-3) d = 1e-3;
  const a = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const ang = a + bendSign * Math.acos(cosA);
  const ex = ax + Math.cos(ang) * l1, ey = ay + Math.sin(ang) * l1;
  return [ex, ey, ax + dx, ay + dy];
}

// 先細りの棒（カプセル）を、光の向きに合わせた陰影で描く
function capsule(g, x1, y1, x2, y2, r1, r2, base, lit, dark, lx, ly) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-3;
  const nx = -dy / len, ny = dx / len;
  const a = Math.atan2(dy, dx);
  g.beginPath();
  g.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2);
  g.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
  g.closePath();
  const side = nx * lx + ny * ly >= 0 ? 1 : -1;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, rr = (r1 + r2) / 2;
  const gr = g.createLinearGradient(mx - nx * rr * side, my - ny * rr * side, mx + nx * rr * side, my + ny * rr * side);
  gr.addColorStop(0, css(dark));
  gr.addColorStop(0.45, css(base));
  gr.addColorStop(0.85, css(lit));
  gr.addColorStop(1, css(mixc(lit, base, 0.4)));
  g.fillStyle = gr;
  g.fill();
}
