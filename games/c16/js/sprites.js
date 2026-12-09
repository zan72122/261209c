'use strict';
/* ---------- 落ち葉・どんぐり・小枝・まつぼっくり のスプライト生成 ---------- */

const SPR = {
  leaves: { maple: [], ginkgo: [], oak: [], cherry: [] },
  canopyLeaves: [],
  acorns: [],
  twigs: [],
  cones: [],
};

/* 変換行列で高速に描く。x,y は CSS px、k は スプライトpx → CSS px の倍率 */
function drawSpr(ctx, cv, ax, ay, x, y, rot, k, sq, fl, alpha) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const d = DPR;
  sq = sq === undefined ? 1 : sq;
  fl = fl === undefined ? 1 : fl;
  ctx.setTransform(d * k * c, d * k * sq * s, -d * k * fl * s, d * k * fl * sq * c, d * x, d * y);
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.drawImage(cv, -ax, -ay);
  if (alpha !== undefined) ctx.globalAlpha = 1;
}

/* ---- 葉っぱ ---- */
const LEAF_PAL = {
  maple: [
    { a: '#e8552e', b: '#b81f19', vein: '#f7b36a', pet: '#8c2a16' },
    { a: '#f3a232', b: '#d9442a', vein: '#ffd38a', pet: '#9c3a1c' },
    { a: '#f6cf4f', b: '#e58a2a', vein: '#fff0a8', pet: '#a8602a' },
    { a: '#f4c445', b: '#c92d22', vein: '#ffe39a', pet: '#8c2a16' },
    { a: '#b72d22', b: '#7f1815', vein: '#e0745a', pet: '#5e1410' },
  ],
  ginkgo: [
    { a: '#f7d955', b: '#eab72e', vein: '#c9951f', pet: '#a88a2c' },
    { a: '#f9e06a', b: '#f0c33a', vein: '#cfa52a', pet: '#b39a3a' },
    { a: '#e9c23a', b: '#d49a24', vein: '#b07a1c', pet: '#92702a' },
    { a: '#e3d75a', b: '#e9b83a', vein: '#b9a03a', pet: '#8f8a3a' },
  ],
  oak: [
    { a: '#b67a3e', b: '#8c5a2c', vein: '#d6a56a', pet: '#6b4421' },
    { a: '#cf9b52', b: '#a86d34', vein: '#e9c487', pet: '#7c5128' },
    { a: '#d3ad4c', b: '#b07a34', vein: '#eccd7a', pet: '#7c5a28' },
    { a: '#8f5a30', b: '#6a4022', vein: '#b9875a', pet: '#4f301a' },
    { a: '#b8ae52', b: '#a07a36', vein: '#d9cd86', pet: '#6c5a2a' },
  ],
  cherry: [
    { a: '#f0b23a', b: '#d24a26', vein: '#f7cf8a', pet: '#9c2a1a', spot: '#c3271c' },
    { a: '#f2cf55', b: '#e48a2e', vein: '#fbe3a0', pet: '#a3562a', spot: '#d2452a' },
    { a: '#e07a2e', b: '#b8301e', vein: '#f4b07a', pet: '#8a2216', spot: '#9a1c14' },
    { a: '#d9c457', b: '#d68a33', vein: '#efe0a0', pet: '#8a6a2c', spot: '#c84a2a' },
  ],
};

function leafOutline(g, type, R, r) {
  g.beginPath();
  if (type === 'maple') {
    const lobes = 7;
    const lens = [0.52, 0.80, 0.95, 1.0, 0.95, 0.80, 0.52].map(v => v * (0.94 + r() * 0.1));
    const spread = TAU * 0.80, start = -Math.PI / 2 - spread / 2;
    const rs = 0.27 + r() * 0.05;
    const N = 520;
    for (let k = 0; k <= N; k++) {
      const u = k / N, th = start + u * spread;
      const lu = u * lobes, li = Math.min(lobes - 1, Math.floor(lu)), local = lu - li - 0.5;
      const L = lens[li];
      const p = Math.max(0, 1 - Math.abs(local) * 2);
      const prof = Math.pow(p, 0.85);
      const saw = ((lu * 10 + 0.5) % 1);
      let rr = rs + (L - rs) * prof;
      rr += 0.03 * (saw - 0.5) * Math.min(1, prof * 3) * (1 - p * p * 0.6);
      const x = Math.cos(th) * rr * R, y = Math.sin(th) * rr * R;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.lineTo(0, R * 0.12);
    g.closePath();
    return { tipAngles: Array.from({ length: lobes }, (_, i) => start + (i + 0.5) / lobes * spread), lens: lens, base: { x: 0, y: R * 0.1 } };
  }
  if (type === 'ginkgo') {
    const ax = 0, ay = R * 0.38;
    const half = 1.02 + r() * 0.12;
    const notch = 0.12 + r() * 0.2;
    g.moveTo(ax, ay);
    const N = 160;
    const pts = [];
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      const ph = -Math.PI / 2 - half + u * half * 2;
      let rr = 0.98 + 0.025 * Math.sin(u * 46 + r() * 0.5) + 0.02 * Math.sin(u * 13);
      rr -= notch * Math.exp(-Math.pow((u - 0.5) / 0.035, 2));
      rr *= 1 - 0.05 * Math.pow(Math.abs(u - 0.5) * 2, 4);
      pts.push({ x: ax + Math.cos(ph) * rr * R, y: ay + Math.sin(ph) * rr * R * 0.92 });
    }
    // 左の辺（ややくぼんだ曲線）
    const p0 = pts[0];
    g.quadraticCurveTo(ax + (p0.x - ax) * 0.25, ay + (p0.y - ay) * 0.62, p0.x, p0.y);
    for (const p of pts) g.lineTo(p.x, p.y);
    const pn = pts[pts.length - 1];
    g.quadraticCurveTo(ax + (pn.x - ax) * 0.25, ay + (pn.y - ay) * 0.62, ax, ay);
    g.closePath();
    return { apex: { x: ax, y: ay }, half: half, base: { x: ax, y: ay } };
  }
  // oak / cherry : 羽状の葉。根元 y=+, 先端 y=-
  const y0 = R * 0.80, y1 = -R * 0.92;
  const N = 140;
  const right = [], left = [];
  const asym = 0.92 + r() * 0.16;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const y = lerp(y0, y1, t);
    let hw;
    if (type === 'oak') {
      hw = 0.44 * R * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85);
      const tt = (t * 8.5 + 0.25) % 1;
      const tooth = tt < 0.72 ? tt / 0.72 : (1 - tt) / 0.28;
      hw *= 1 + 0.13 * (tooth - 0.5) * smoothstep(0.08, 0.28, t) * (1 - smoothstep(0.86, 1, t));
    } else {
      hw = 0.40 * R * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.72) * (1 - 0.62 * smoothstep(0.7, 1, t));
      const tt = (t * 30) % 1;
      const tooth = tt < 0.75 ? tt / 0.75 : (1 - tt) / 0.25;
      hw *= 1 + 0.035 * (tooth - 0.5) * smoothstep(0.1, 0.3, t);
    }
    right.push({ x: hw, y: y });
    left.push({ x: -hw * asym, y: y });
  }
  g.moveTo(0, y0);
  for (const p of right) g.lineTo(p.x, p.y);
  for (let i = left.length - 1; i >= 0; i--) g.lineTo(left[i].x, left[i].y);
  g.closePath();
  return { y0: y0, y1: y1, right: right, left: left, base: { x: 0, y: y0 } };
}

function makeLeafSprite(type, pal, seed) {
  const r = mulberry32(seed);
  const size = 132, R = 48;
  const c = makeCanvas(size, size), g = c.getContext('2d');
  const cx = size / 2, cy = size / 2 + (type === 'maple' ? -2 : type === 'ginkgo' ? 4 : 0);
  g.translate(cx, cy);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // 葉柄
  g.strokeStyle = pal.pet;
  let petStart, petEnd;
  if (type === 'maple') { petStart = { x: 0, y: R * 0.1 }; petEnd = { x: R * 0.06, y: R * 0.95 }; g.lineWidth = 2.6; }
  else if (type === 'ginkgo') { petStart = { x: 0, y: R * 0.38 }; petEnd = { x: -R * 0.05, y: R * 0.98 }; g.lineWidth = 3; }
  else if (type === 'oak') { petStart = { x: 0, y: R * 0.78 }; petEnd = { x: R * 0.03, y: R * 1.0 }; g.lineWidth = 3; }
  else { petStart = { x: 0, y: R * 0.78 }; petEnd = { x: R * 0.08, y: R * 1.12 }; g.lineWidth = 2.4; }
  g.beginPath();
  g.moveTo(petStart.x, petStart.y);
  g.quadraticCurveTo(petEnd.x * 0.2 + R * 0.04, (petStart.y + petEnd.y) / 2, petEnd.x, petEnd.y);
  g.stroke();

  const info = leafOutline(g, type, R, r);
  g.save();
  g.clip();
  // 下地のグラデーション
  let grd;
  if (type === 'maple') {
    grd = g.createRadialGradient(0, R * 0.05, R * 0.05, 0, 0, R * 1.05);
    grd.addColorStop(0, pal.a); grd.addColorStop(0.55, rgba(mixRgb(pal.a, pal.b, 0.6))); grd.addColorStop(1, pal.b);
  } else if (type === 'ginkgo') {
    grd = g.createRadialGradient(0, R * 0.38, R * 0.05, 0, R * 0.38, R * 1.1);
    grd.addColorStop(0, rgba(mixRgb(pal.a, '#d7d060', 0.25))); grd.addColorStop(0.5, pal.a); grd.addColorStop(1, pal.b);
  } else {
    grd = g.createLinearGradient(-R * 0.4, 0, R * 0.4, 0);
    grd.addColorStop(0, pal.b); grd.addColorStop(0.5, pal.a); grd.addColorStop(1, pal.b);
  }
  g.fillStyle = grd;
  g.fillRect(-size, -size, size * 2, size * 2);

  // まだら模様（桜は特に）
  const nSpots = type === 'cherry' ? 9 : 5;
  for (let i = 0; i < nSpots; i++) {
    const sx = (r() - 0.5) * R * 1.4, sy = (r() - 0.5) * R * 1.6, sr = R * (0.15 + r() * 0.35);
    const col = type === 'cherry' ? pal.spot : (r() < 0.5 ? pal.b : pal.a);
    const gg = g.createRadialGradient(sx, sy, 0, sx, sy, sr);
    gg.addColorStop(0, rgba(col, type === 'cherry' ? 0.55 : 0.22));
    gg.addColorStop(1, rgba(col, 0));
    g.fillStyle = gg;
    g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  // 乾いた縁
  g.lineWidth = 5;
  g.strokeStyle = rgba(shadeRgb(pal.b, -0.35), 0.28);
  leafOutline(g, type, R, mulberry32(seed));
  g.stroke();

  // 葉脈
  g.lineCap = 'round';
  if (type === 'maple') {
    for (let i = 0; i < info.tipAngles.length; i++) {
      const th = info.tipAngles[i], L = info.lens[i] * R * 0.92;
      g.strokeStyle = rgba(pal.vein, 0.5);
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(0, R * 0.08);
      g.lineTo(Math.cos(th) * L, Math.sin(th) * L);
      g.stroke();
      g.lineWidth = 0.6;
      g.strokeStyle = rgba(pal.vein, 0.25);
      for (let j = 1; j < 4; j++) {
        const f = j / 4.2;
        const bx = Math.cos(th) * L * f, by = Math.sin(th) * L * f;
        for (const sgn of [-1, 1]) {
          const a2 = th + sgn * 0.9;
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx + Math.cos(a2) * R * 0.14, by + Math.sin(a2) * R * 0.14);
          g.stroke();
        }
      }
    }
  } else if (type === 'ginkgo') {
    g.lineWidth = 0.55;
    g.strokeStyle = rgba(pal.vein, 0.35);
    const ax = info.apex.x, ay = info.apex.y;
    const n = 34;
    for (let i = 0; i < n; i++) {
      const ph = -Math.PI / 2 - info.half + (i + 0.5) / n * info.half * 2;
      g.beginPath();
      g.moveTo(ax, ay);
      g.quadraticCurveTo(ax + Math.cos(ph) * R * 0.3, ay + Math.sin(ph) * R * 0.45, ax + Math.cos(ph) * R, ay + Math.sin(ph) * R * 0.92);
      g.stroke();
    }
  } else {
    g.strokeStyle = rgba(pal.vein, 0.6);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, info.y0);
    g.quadraticCurveTo(R * 0.03, 0, 0, info.y1 * 0.96);
    g.stroke();
    const nl = type === 'oak' ? 8 : 9;
    g.lineWidth = 0.8;
    g.strokeStyle = rgba(pal.vein, 0.38);
    for (let i = 1; i <= nl; i++) {
      const t = i / (nl + 1.4);
      const idx = Math.min(info.right.length - 1, Math.floor((t + 0.09) * (info.right.length - 1)));
      const y = lerp(info.y0, info.y1, t);
      for (const side of [info.right, info.left]) {
        const e = side[idx];
        g.beginPath();
        g.moveTo(0, y);
        g.quadraticCurveTo(e.x * 0.5, y - (y - e.y) * 0.2 - R * 0.04, e.x * 0.9, e.y);
        g.stroke();
      }
    }
  }
  // 光（左上から）
  const lg = g.createLinearGradient(-R, -R, R, R);
  lg.addColorStop(0, 'rgba(255,250,225,0.22)');
  lg.addColorStop(0.5, 'rgba(255,250,225,0)');
  lg.addColorStop(1, 'rgba(40,20,0,0.16)');
  g.fillStyle = lg;
  g.fillRect(-size, -size, size * 2, size * 2);
  // 細かいざらつき
  for (let i = 0; i < 160; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,240,200,0.07)' : 'rgba(60,30,10,0.07)';
    g.fillRect((r() - 0.5) * R * 2, (r() - 0.5) * R * 2.2, 1.6, 1.6);
  }
  g.restore();
  // 輪郭
  g.lineWidth = 0.9;
  g.strokeStyle = rgba(shadeRgb(pal.b, -0.45), 0.55);
  leafOutline(g, type, R, mulberry32(seed));
  g.stroke();

  const spr = { cv: c, ax: cx, ay: cy, R: R, kind: 'leaf', type: type, pal: pal };
  spr.sh = makeShadow(c, 5, 0.55);
  return spr;
}

/* ---- 樹冠用の小さな葉（コナラ） ---- */
function makeCanopyLeaf(col, seed) {
  const r = mulberry32(seed);
  const size = 40, R = 15;
  const c = makeCanvas(size, size), g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  leafOutline(g, 'oak', R, r);
  const grd = g.createLinearGradient(-R * 0.4, 0, R * 0.4, 0);
  grd.addColorStop(0, rgba(shadeRgb(col, -0.18)));
  grd.addColorStop(0.5, rgba(col));
  grd.addColorStop(1, rgba(shadeRgb(col, -0.2)));
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = rgba(shadeRgb(col, 0.25), 0.6);
  g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(0, R * 0.8); g.lineTo(0, -R * 0.85); g.stroke();
  const spr = { cv: c, ax: size / 2, ay: size / 2, R: R, kind: 'leaf', type: 'oak' };
  return spr;
}

/* ---- どんぐり ---- */
function makeAcorn(variant, seed) {
  const r = mulberry32(seed);
  const size = 120;
  const c = makeCanvas(size * 0.8, size), g = c.getContext('2d');
  const U = 40; // 1単位
  g.translate(size * 0.4, size * 0.5);
  g.lineJoin = 'round';
  const tone = [
    { hi: '#c99258', mid: '#97602c', lo: '#4f2b12' },
    { hi: '#d6a26a', mid: '#a8703a', lo: '#5e3618' },
    { hi: '#b5834e', mid: '#7f4e24', lo: '#3f220e' },
  ][variant % 3];
  const round = variant >= 3; // クヌギ型
  // 本体
  g.save();
  g.beginPath();
  if (!round) {
    g.moveTo(-0.37 * U, -0.18 * U);
    g.bezierCurveTo(-0.42 * U, 0.42 * U, -0.2 * U, 0.88 * U, 0, 0.94 * U);
    g.bezierCurveTo(0.2 * U, 0.88 * U, 0.42 * U, 0.42 * U, 0.37 * U, -0.18 * U);
    g.closePath();
  } else {
    g.arc(0, 0.12 * U, 0.52 * U, 0, TAU);
  }
  const bg = g.createRadialGradient(-0.14 * U, round ? 0 : 0.1 * U, 0.05 * U, 0, 0.3 * U, 0.75 * U);
  bg.addColorStop(0, tone.hi); bg.addColorStop(0.55, tone.mid); bg.addColorStop(1, tone.lo);
  g.fillStyle = bg;
  g.fill();
  g.clip();
  // 縦すじ
  g.strokeStyle = 'rgba(40,20,5,0.12)';
  g.lineWidth = 1;
  for (let i = -4; i <= 4; i++) {
    g.beginPath();
    g.moveTo(i * 0.08 * U, -0.2 * U);
    g.quadraticCurveTo(i * 0.1 * U, 0.4 * U, i * 0.03 * U, 0.95 * U);
    g.stroke();
  }
  // つや
  const hg = g.createRadialGradient(-0.15 * U, 0.12 * U, 0, -0.15 * U, 0.12 * U, 0.22 * U);
  hg.addColorStop(0, 'rgba(255,248,230,0.75)'); hg.addColorStop(1, 'rgba(255,248,230,0)');
  g.fillStyle = hg;
  g.beginPath(); g.ellipse(-0.15 * U, 0.14 * U, 0.08 * U, 0.2 * U, 0.15, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,250,235,0.35)';
  g.beginPath(); g.ellipse(0.2 * U, 0.35 * U, 0.03 * U, 0.12 * U, -0.1, 0, TAU); g.fill();
  g.restore();
  // 先端
  if (!round) {
    g.fillStyle = tone.lo;
    g.beginPath(); g.ellipse(0, 0.93 * U, 0.05 * U, 0.06 * U, 0, 0, TAU); g.fill();
  }
  // 殻斗（ぼうし）
  g.save();
  g.beginPath();
  if (!round) {
    g.moveTo(-0.43 * U, -0.16 * U);
    g.bezierCurveTo(-0.46 * U, -0.42 * U, -0.25 * U, -0.52 * U, 0, -0.52 * U);
    g.bezierCurveTo(0.25 * U, -0.52 * U, 0.46 * U, -0.42 * U, 0.43 * U, -0.16 * U);
    g.quadraticCurveTo(0, -0.08 * U, -0.43 * U, -0.16 * U);
  } else {
    g.moveTo(-0.6 * U, -0.02 * U);
    g.bezierCurveTo(-0.62 * U, -0.42 * U, -0.3 * U, -0.6 * U, 0, -0.6 * U);
    g.bezierCurveTo(0.3 * U, -0.6 * U, 0.62 * U, -0.42 * U, 0.6 * U, -0.02 * U);
    g.quadraticCurveTo(0, 0.08 * U, -0.6 * U, -0.02 * U);
  }
  const cg = g.createLinearGradient(-0.4 * U, -0.5 * U, 0.4 * U, 0);
  cg.addColorStop(0, '#a39271'); cg.addColorStop(1, '#5e533d');
  g.fillStyle = cg;
  g.fill();
  g.clip();
  if (!round) {
    // うろこ
    for (let row = 0; row < 5; row++) {
      const yy = (-0.5 + row * 0.085) * U;
      const n = 6 + row;
      for (let i = 0; i < n; i++) {
        const xx = (-0.45 + (i + (row % 2) * 0.5) / n * 0.9) * U;
        g.fillStyle = r() < 0.5 ? 'rgba(200,185,150,0.55)' : 'rgba(150,135,100,0.6)';
        g.beginPath(); g.ellipse(xx, yy, 0.05 * U, 0.035 * U, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(50,40,25,0.5)'; g.lineWidth = 0.7;
        g.beginPath(); g.arc(xx, yy + 0.01 * U, 0.045 * U, 0.2, Math.PI - 0.2); g.stroke();
      }
    }
  }
  g.restore();
  if (round) {
    // クヌギのもじゃもじゃ
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const a = -Math.PI + r() * Math.PI;
      const rr = (0.25 + r() * 0.4) * U;
      const x0 = Math.cos(a) * rr * 0.95, y0 = -0.1 * U + Math.sin(a) * rr * 0.75;
      const len = (0.1 + r() * 0.14) * U;
      const a2 = a + (r() - 0.5) * 1.2;
      g.strokeStyle = r() < 0.5 ? 'rgba(170,150,110,0.95)' : 'rgba(110,95,65,0.95)';
      g.lineWidth = 1.4 + r() * 1.2;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + Math.cos(a2) * len * 0.8, y0 + Math.sin(a2) * len * 0.8, x0 + Math.cos(a2 + 0.8) * len, y0 + Math.sin(a2 + 0.8) * len);
      g.stroke();
    }
  }
  // へた
  g.fillStyle = '#5a4a32';
  g.beginPath(); g.ellipse(0, (round ? -0.6 : -0.52) * U, 0.05 * U, 0.04 * U, 0, 0, TAU); g.fill();

  const spr = { cv: c, ax: size * 0.4, ay: size * 0.5, R: U * 0.7, kind: 'acorn', round: round };
  spr.sh = makeShadow(c, 4, 0.6);
  return spr;
}

/* ---- 小枝 ---- */
function stampBranch(g, pts, w0, w1, colDark, colLight, r) {
  // pts: 点列。太さは w0→w1
  const total = pts.length - 1;
  const samples = [];
  for (let i = 0; i < total; i++) {
    const a = pts[i], b = pts[i + 1];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(2, Math.ceil(L / 0.8));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      samples.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), u: (i + t) / total });
    }
  }
  samples.push({ x: pts[total].x, y: pts[total].y, u: 1 });
  g.fillStyle = colDark;
  for (const s of samples) { const w = lerp(w0, w1, s.u); g.beginPath(); g.arc(s.x, s.y, w / 2, 0, TAU); g.fill(); }
  g.fillStyle = colLight;
  for (const s of samples) { const w = lerp(w0, w1, s.u); g.beginPath(); g.arc(s.x - w * 0.06, s.y - w * 0.16, w * 0.34, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(255,240,215,0.25)';
  for (const s of samples) { const w = lerp(w0, w1, s.u); g.beginPath(); g.arc(s.x - w * 0.1, s.y - w * 0.27, w * 0.12, 0, TAU); g.fill(); }
  // 皮目
  g.fillStyle = 'rgba(230,215,185,0.5)';
  for (let i = 0; i < samples.length; i += 7) {
    if (r() < 0.5) continue;
    const s = samples[i]; const w = lerp(w0, w1, s.u);
    g.fillRect(s.x, s.y - w * 0.1, 1.2, 0.8);
  }
  return samples;
}

function makeTwig(seed) {
  const r = mulberry32(seed);
  const len = 165 + r() * 35;
  const pts = [];
  let ang = (r() - 0.5) * 0.2, x = 0, y = 0;
  const seg = 8;
  for (let i = 0; i <= seg; i++) {
    pts.push({ x: x, y: y });
    ang = clamp(ang + (r() - 0.5) * 0.28, -0.3, 0.3);
    x += Math.cos(ang) * len / seg;
    y += Math.sin(ang) * len / seg;
  }
  const w0 = 9 + r() * 3;
  const branches = [];
  const nb = 1 + (r() < 0.6 ? 1 : 0);
  for (let b = 0; b < nb; b++) {
    const t = 0.35 + b * 0.3 + r() * 0.1;
    const i = Math.floor(t * seg);
    const p = pts[i];
    const sgn = b === 0 ? -1 : 1;
    let a2 = Math.atan2(pts[i + 1].y - p.y, pts[i + 1].x - p.x) + sgn * (0.45 + r() * 0.3);
    const bl = len * (0.2 + r() * 0.13);
    const bp = [{ x: p.x, y: p.y }];
    let bx = p.x, by = p.y;
    for (let k = 0; k < 3; k++) { a2 += (r() - 0.5) * 0.3; bx += Math.cos(a2) * bl / 3; by += Math.sin(a2) * bl / 3; bp.push({ x: bx, y: by }); }
    branches.push({ pts: bp, w: lerp(w0, 3, t) * 0.62 });
  }
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of pts.concat(...branches.map(b => b.pts))) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const pad = 12;
  const Wd = maxX - minX + pad * 2, Ht = maxY - minY + pad * 2;
  const c = makeCanvas(Wd, Ht), g = c.getContext('2d');
  const ox = pad - minX, oy = pad - minY;
  const sh = (arr) => arr.map(p => ({ x: p.x + ox, y: p.y + oy }));
  const P = sh(pts);
  const dark = rgba(jitterRgb('#5a4330', 0.1, r));
  const light = rgba(jitterRgb('#86684a', 0.1, r));
  for (const b of branches) {
    const bp = sh(b.pts);
    stampBranch(g, bp, b.w, 2.2, dark, light, r);
    const e = bp[bp.length - 1];
    g.fillStyle = '#4a3020';
    g.beginPath(); g.ellipse(e.x, e.y, 2.6, 1.8, 0, 0, TAU); g.fill();
  }
  stampBranch(g, P, w0, 3, dark, light, r);
  const e = P[P.length - 1];
  g.fillStyle = '#4a2e1e';
  g.beginPath(); g.ellipse(e.x + 2, e.y, 3.2, 2.2, ang, 0, TAU); g.fill();
  g.fillStyle = '#d8c39a';
  g.beginPath(); g.ellipse(P[0].x, P[0].y, w0 * 0.22, w0 * 0.45, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(120,90,50,0.6)'; g.lineWidth = 0.8;
  g.beginPath(); g.ellipse(P[0].x, P[0].y, w0 * 0.22, w0 * 0.45, 0, 0, TAU); g.stroke();
  // 重心をアンカーに
  const mid = P[Math.floor(seg / 2)];
  const spr = { cv: c, ax: mid.x, ay: mid.y, R: len / 2, kind: 'twig' };
  spr.sh = makeShadow(c, 4, 0.6);
  return spr;
}

/* ---- まつぼっくり ---- */
function makeCone(seed) {
  const r = mulberry32(seed);
  const Wd = 100, Ht = 128;
  const c = makeCanvas(Wd, Ht), g = c.getContext('2d');
  g.translate(Wd / 2, Ht / 2);
  const U = 44;
  // 芯の影
  g.fillStyle = '#3a2414';
  g.beginPath(); g.ellipse(0, 4, U * 0.6, U * 1.0, 0, 0, TAU); g.fill();
  const rows = 11;
  const scales = [];
  for (let row = 0; row < rows; row++) {
    const v = row / (rows - 1); // 0 下, 1 上
    const y = lerp(U * 0.9, -U * 0.95, v);
    const rw = U * 0.68 * Math.pow(Math.sin(Math.PI * lerp(0.1, 0.95, v)), 0.7);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ph = (i / n) * TAU + row * 0.55;
      const sx = Math.cos(ph) * rw, depth = Math.sin(ph);
      if (depth < -0.15) continue;
      scales.push({ x: sx, y: y + depth * 3, d: depth, s: lerp(0.55, 1, Math.sin(Math.PI * lerp(0.15, 0.95, v))), v: v });
    }
  }
  scales.sort((a, b) => a.d - b.d);
  for (const s of scales) {
    const sw = U * 0.24 * s.s, shh = U * 0.17 * s.s;
    const light = clamp(0.5 + s.d * 0.4 - s.x / U * 0.3, 0.1, 1);
    const base = mixRgb('#5a3a1f', '#b4844f', light);
    g.save();
    g.translate(s.x, s.y);
    g.rotate(s.x / U * 0.5);
    const gg = g.createLinearGradient(0, -shh, 0, shh);
    gg.addColorStop(0, rgba(shadeRgb(base, -0.35)));
    gg.addColorStop(0.7, rgba(base));
    gg.addColorStop(1, rgba(shadeRgb(base, 0.25)));
    g.fillStyle = gg;
    g.beginPath();
    g.moveTo(-sw, -shh * 0.2);
    g.quadraticCurveTo(-sw * 0.9, shh * 0.9, 0, shh);
    g.quadraticCurveTo(sw * 0.9, shh * 0.9, sw, -shh * 0.2);
    g.quadraticCurveTo(0, -shh * 0.9, -sw, -shh * 0.2);
    g.fill();
    g.strokeStyle = 'rgba(40,22,10,0.55)';
    g.lineWidth = 0.9;
    g.stroke();
    g.fillStyle = 'rgba(70,45,25,0.6)';
    g.beginPath(); g.ellipse(0, shh * 0.45, sw * 0.18, shh * 0.14, 0, 0, TAU); g.fill();
    g.restore();
  }
  // 光
  const lg = g.createLinearGradient(-U, -U, U, U);
  lg.addColorStop(0, 'rgba(255,240,210,0.18)');
  lg.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lg;
  g.fillRect(-Wd, -Ht, Wd * 2, Ht * 2);
  g.globalCompositeOperation = 'source-over';
  // 軸
  g.fillStyle = '#5a3a1f';
  g.fillRect(-3, U * 0.95, 6, 8);
  const spr = { cv: c, ax: Wd / 2, ay: Ht / 2, R: U, kind: 'cone' };
  spr.sh = makeShadow(c, 4, 0.6);
  return spr;
}

function buildSprites() {
  let seed = 101;
  for (const type of ['maple', 'ginkgo', 'oak', 'cherry']) {
    for (const pal of LEAF_PAL[type]) {
      for (let k = 0; k < 2; k++) SPR.leaves[type].push(makeLeafSprite(type, pal, seed++));
    }
  }
  const cc = ['#d6a33c', '#c9862f', '#b5652a', '#e0b84c', '#9a8f3d', '#a35a2b', '#cf9a3e', '#e3c35a'];
  for (let i = 0; i < cc.length; i++) SPR.canopyLeaves.push({ col: cc[i], spr: makeCanopyLeaf(cc[i], 900 + i) });
  for (let v = 0; v < 5; v++) SPR.acorns.push(makeAcorn(v, 300 + v));
  for (let i = 0; i < 6; i++) SPR.twigs.push(makeTwig(500 + i * 7));
  for (let i = 0; i < 2; i++) SPR.cones.push(makeCone(700 + i));
}

/* 地面に落ちている葉っぱをランダムに選ぶ（コナラが多い公園） */
function randomLeafSprite() {
  const x = Math.random();
  const type = x < 0.40 ? 'oak' : x < 0.62 ? 'cherry' : x < 0.82 ? 'maple' : 'ginkgo';
  return pick(SPR.leaves[type]);
}
