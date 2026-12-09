'use strict';
// ============ 基本ツール ============
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
const easeInOut = t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOutBack = t => { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function hexc(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgb(c, a) {
  const r = Math.min(255, Math.max(0, c[0])) | 0, g = Math.min(255, Math.max(0, c[1])) | 0, b = Math.min(255, Math.max(0, c[2])) | 0;
  return a === undefined ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}
const mul = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// ============ 世界（透視投影） ============
// x: 左右, h: 高さ, z: 奥行き(カメラからの距離)。400単位 = 1m。
const CX = 800, VPY = 100, F = 1500, CAMH = 900, ZB = 2760, RHW = 1012, CEIL = 960;
const SW = F / ZB; // 奥の壁の縮尺
function P(x, h, z) { const s = F / z; return [CX + x * s, VPY + (CAMH - h) * s]; }
function floorZ(Y) { return F * CAMH / Math.max(2, Y - VPY); }
function planeAt(X, Y, h) { const z = F * (CAMH - h) / Math.max(2, Y - VPY); return { x: (X - CX) * z / F, z }; }

// 窓（腰窓）
const WX0 = -720, WX1 = -80, WH0 = 360, WH1 = 800, WD = 48;
const GX0 = -690, GX1 = -110, GH0 = 390, GH1 = 770; // ガラス
const PANES = [[-690, -422], [-378, -110]];
const SILL_H = 360, SILL_X0 = -770, SILL_X1 = -30, SILL_Z0 = ZB - 62;
// カーテン
const CR0 = -860, CR1 = 60, CM = -262, CUR_Z = ZB - 74, CUR_TOP = 884, CUR_BOT = 292, ROD_H = 898;
const CAT_X = -555, CAT_Z = ZB - 34;
const GRAV = 4700;

// ============ 画面 ============
let W = 1, H = 1, DPR = 1, K = 1, OX = 0, OY = 0;
const VIS = { x0: 0, y0: 0, x1: 1600, y1: 1000 };
const LBS = 0.5;
function stageT(c) { c.setTransform(DPR * K, 0, 0, DPR * K, DPR * OX, DPR * OY); }

// ============ 図形ヘルパ ============
let SHMODE = false; // 影/遮蔽描画中は質感やグローを省く
function path(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }
function fillP(c, pts, st) { if (!pts || pts.length < 3) return; path(c, pts); c.fillStyle = st; c.fill(); }
function texP(c, pts, pat, a) {
  if (SHMODE || !pat || !pts || pts.length < 3) return;
  c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha *= a; path(c, pts); c.fillStyle = pat; c.fill(); c.restore();
}
function ell(c, x, y, rx, ry, rot, fill) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; }
function rg(c, x, y, r0, r1, stops) { const g = c.createRadialGradient(x, y, r0, x, y, r1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; }
function bboxOf(pts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } return [x0, y0, x1, y1]; }
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop(); return lo.concat(up);
}
function inPoly(x, y, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (((a[1] > y) !== (b[1] > y)) && (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; }
function clipHalf(poly, f) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}

// ============ 質感テクスチャ ============
function hashi(x, y, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
  const w = (a, p) => ((a % p) + p) % p;
  const a = hashi(w(xi, px), w(yi, py), s), b = hashi(w(xi + 1, px), w(yi, py), s), c = hashi(w(xi, px), w(yi + 1, py), s), d = hashi(w(xi + 1, px), w(yi + 1, py), s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
function makeTex(size, fn) {
  const c = mkCanvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = clamp(fn(x, y), 0, 255), i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
const TEX = {};
TEX.paper = makeTex(256, (x, y) => { const n = vnoise(x / 32, y / 32, 8, 8, 1) * .55 + vnoise(x / 8, y / 8, 32, 32, 2) * .3 + vnoise(x / 2, y / 2, 128, 128, 3) * .15; return 226 + n * 29 - (hashi(x, y, 9) > .992 ? 20 : 0); });
TEX.card = makeTex(256, (x, y) => { const n = vnoise(x / 4, y / 32, 64, 8, 4) * .5 + vnoise(x / 16, y / 16, 16, 16, 5) * .5; return 210 + n * 40 + 2.2 * Math.sin(x * TAU / 8) - (hashi(x, y, 10) > .975 ? 30 : 0); });
TEX.fabric = makeTex(128, (x, y) => { const w = ((x >> 1) + (y >> 1)) & 1 ? 7 : -7; return 220 + w + 22 * vnoise(x / 8, y / 8, 16, 16, 6) + 12 * (hashi(x, y, 7) - .5); });
TEX.fur = makeTex(128, (x, y) => 192 + 56 * vnoise(x / 2, y / 8, 64, 16, 8) + 8 * hashi(x, y, 11));
TEX.wood = makeTex(256, (x, y) => { const d = 3 * vnoise(x / 32, y / 32, 8, 8, 13); return 200 + 40 * vnoise(x / 64, y / 4 + d, 4, 64, 12) + 10 * vnoise(x / 4, y / 2, 64, 128, 14); });
const PAT = {};
function makePatterns(c, dst) {
  const base = 1 / (K * DPR);
  const sc = { paper: 1.2, card: 1.6, fabric: 1.1, fur: 1.0, wood: 1.5 };
  for (const k in TEX) {
    const p = c.createPattern(TEX[k], 'repeat');
    try { p.setTransform(new DOMMatrix([base * sc[k], 0, 0, base * sc[k], 0, 0])); } catch (e) { }
    dst[k] = p;
  }
}

// ============ 音（Web Audio 合成） ============
const AU = { c: null, m: null, nb: null, bn: null };
function audioInit() {
  try {
    if (!AU.c) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const a = new AC(); AU.c = a;
      const comp = a.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
      const m = a.createGain(); m.gain.value = 0.8; m.connect(comp); comp.connect(a.destination); AU.m = m;
      const len = a.sampleRate * 2 | 0;
      const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; AU.nb = buf;
      const bb = a.createBuffer(1, len, a.sampleRate), e = bb.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; e[i] = last * 3.5; } AU.bn = bb;
    }
    if (AU.c.state !== 'running') AU.c.resume();
    const s = AU.c.createBufferSource(); s.buffer = AU.c.createBuffer(1, 1, 22050); s.connect(AU.c.destination); s.start(0);
  } catch (e) { }
}
const auOK = () => AU.c && AU.c.state === 'running';
function auOut(pan) {
  if (pan && AU.c.createStereoPanner) { const p = AU.c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(AU.m); return p; }
  return AU.m;
}
function tone(f, dur, o = {}) {
  if (!auOK()) return; const a = AU.c, t = a.currentTime + (o.delay || 0);
  const os = a.createOscillator(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t);
  if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.fdur || dur * (o.f3 ? 0.4 : 1)));
  if (o.f3) os.frequency.exponentialRampToValueAtTime(o.f3, t + dur);
  const g = a.createGain(), v = o.vol || 0.1, at = o.att || 0.005;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, at + 0.01));
  let node = os;
  if (o.lp) { const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; node.connect(fl); node = fl; }
  node.connect(g); g.connect(auOut(o.pan)); os.start(t); os.stop(t + dur + 0.05);
}
function noise(dur, o = {}) {
  if (!auOK()) return; const a = AU.c, t = a.currentTime + (o.delay || 0);
  const s = a.createBufferSource(); s.buffer = o.brown ? AU.bn : AU.nb; s.loop = true;
  const fl = a.createBiquadFilter(); fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1000, t); fl.Q.value = o.q || 1;
  if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  const g = a.createGain(), v = o.vol || 0.1, at = o.att || 0.004;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + at);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, at + 0.01));
  s.connect(fl); fl.connect(g); g.connect(auOut(o.pan)); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
const SFX = {
  rip() { for (let i = 0; i < 8; i++) noise(0.05, { f: 1300 + Math.random() * 1800, q: 1.2, vol: 0.1 + Math.random() * 0.08, delay: i * 0.042 + Math.random() * 0.02 }); noise(0.4, { f: 2300, f2: 900, q: 0.8, vol: 0.07 }); },
  flap() { noise(0.16, { type: 'lowpass', f: 520, vol: 0.22 }); tone(110, 0.12, { vol: 0.1, f2: 70 }); },
  pop() { tone(380, 0.2, { f2: 820, vol: 0.08 }); tone(1240, 0.3, { vol: 0.03, delay: 0.07 }); tone(1660, 0.35, { vol: 0.022, delay: 0.12 }); },
  lift() { tone(300, 0.1, { f2: 420, vol: 0.04 }); },
  land(mat, i) {
    i = clamp(i, 0.25, 1);
    switch (mat) {
      case 'soft': noise(0.24, { type: 'lowpass', f: 260, vol: 0.34 * i }); tone(75, 0.14, { vol: 0.12 * i }); break;
      case 'wood': tone(180, 0.13, { type: 'triangle', vol: 0.2 * i, f2: 150 }); tone(430, 0.07, { vol: 0.06 * i }); noise(0.03, { f: 2400, vol: 0.07 * i }); break;
      case 'glass': tone(2093, 0.5, { vol: 0.045 * i }); tone(3140, 0.32, { vol: 0.026 * i }); tone(4400, 0.2, { vol: 0.015 * i }); noise(0.08, { type: 'lowpass', f: 400, vol: 0.12 * i }); break;
      case 'pot': tone(160, 0.16, { vol: 0.16 * i, f2: 120 }); noise(0.08, { f: 800, q: 1.2, vol: 0.1 * i }); break;
      case 'metal': tone(640, 0.5, { vol: 0.03 * i }); tone(1010, 0.35, { vol: 0.018 * i }); tone(120, 0.12, { vol: 0.12 * i }); break;
      case 'paper': noise(0.12, { f: 1300, q: 0.7, vol: 0.15 * i }); tone(140, 0.08, { vol: 0.07 * i }); break;
      case 'rug': noise(0.55, { type: 'lowpass', f: 900, f2: 180, vol: 0.24 * i }); break;
      case 'wall': tone(300, 0.08, { type: 'triangle', vol: 0.11 * i }); noise(0.03, { f: 2600, vol: 0.05 * i }); break;
    }
  },
  click() { noise(0.02, { type: 'highpass', f: 3000, vol: 0.1 }); tone(1900, 0.03, { vol: 0.04 }); },
  squeak() { tone(880, 0.22, { f2: 1350, f3: 1000, vol: 0.06 }); },
  swoosh() { noise(1.2, { f: 450, f2: 1500, q: 0.6, vol: 0.15, att: 0.3 }); },
  chirp() { const p = Math.random() * 1.2 - 0.9, n = 2 + (Math.random() * 3 | 0), b = 2800 + Math.random() * 1200; for (let i = 0; i < n; i++) tone(b, 0.07, { f2: b * 1.35, vol: 0.018, delay: i * 0.11, pan: p }); },
  tick() { noise(0.012, { type: 'highpass', f: 5000, vol: 0.014 }); },
  blup() { tone(420 + Math.random() * 200, 0.09, { f2: 950, vol: 0.026 }); },
  fold() { noise(0.32, { type: 'lowpass', f: 700, vol: 0.18 }); tone(95, 0.2, { vol: 0.09, f2: 60 }); },
  rattle() { for (let i = 0; i < 3; i++) tone(230 + i * 20, 0.05, { type: 'triangle', vol: 0.06, delay: i * 0.09 }); },
  knock() { tone(200, 0.1, { type: 'triangle', vol: 0.15 }); tone(200, 0.1, { type: 'triangle', vol: 0.12, delay: 0.14 }); },
  ding() { tone(1046, 1.3, { vol: 0.045 }); tone(1568, 1.0, { vol: 0.022 }); },
  rustle() { for (let i = 0; i < 6; i++) noise(0.08, { type: 'highpass', f: 2500 + Math.random() * 2000, vol: 0.035, delay: i * 0.06 }); },
  tap() { tone(330, 0.06, { type: 'triangle', vol: 0.04 }); },
  sparkle() { const b = [1568, 1976, 2349, 2637]; for (let i = 0; i < 3; i++) tone(b[(Math.random() * 4) | 0], 0.5, { vol: 0.016, delay: 0.05 + i * 0.07 }); },
  meow() {
    if (!auOK()) return; const a = AU.c, t = a.currentTime + 0.02;
    const os = a.createOscillator(); os.type = 'sawtooth';
    os.frequency.setValueAtTime(500, t); os.frequency.linearRampToValueAtTime(740, t + 0.18); os.frequency.linearRampToValueAtTime(540, t + 0.55);
    const f1 = a.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 2.5;
    f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1300, t + 0.2); f1.frequency.linearRampToValueAtTime(850, t + 0.55);
    const f2 = a.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 2600;
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.07); g.gain.setValueAtTime(0.08, t + 0.36); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    os.connect(f1); f1.connect(f2); f2.connect(g); g.connect(AU.m); os.start(t); os.stop(t + 0.66);
  },
  purr(d = 2.2) {
    if (!auOK()) return; const a = AU.c, t = a.currentTime;
    const s = a.createBufferSource(); s.buffer = AU.bn; s.loop = true;
    const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 200;
    const am = a.createGain(); am.gain.value = 0.5;
    const lfo = a.createOscillator(); lfo.frequency.value = 24; const lg2 = a.createGain(); lg2.gain.value = 0.5; lfo.connect(lg2); lg2.connect(am.gain);
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.3); g.gain.setValueAtTime(0.3, t + d - 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(am); am.connect(g); g.connect(AU.m); s.start(t, Math.random()); s.stop(t + d + 0.1); lfo.start(t); lfo.stop(t + d + 0.1);
  },
  music() {
    const seq = [[0, 784], [0.34, 988], [0.68, 1175], [1.02, 1568], [1.5, 1318], [1.84, 1175], [2.18, 988], [2.52, 1175], [3.0, 784], [3.34, 988], [3.68, 880], [4.02, 784], [4.6, 587], [4.94, 784], [5.4, 988], [5.9, 1568]];
    for (const [d, f] of seq) { tone(f, 1.7, { vol: 0.045, delay: d }); tone(f * 2, 0.8, { vol: 0.01, delay: d }); tone(f * 3.01, 0.4, { vol: 0.005, delay: d }); }
    for (const f of [196, 247, 294, 392]) tone(f, 7.5, { vol: 0.02, att: 1.8, delay: 0.1, lp: 900 });
  },
};
