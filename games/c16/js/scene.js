'use strict';
/* ---------- 舞台：公園の大きな木 ---------- */

let W = 0, H = 0, DPR = 1, S = 1;
const L = {};
const CACHE = {};
const WIND = { base: 0.25, gust: 0, v: 0.25, nextGust: 6, gustT: 0, gustDur: 0, dir: 1 };
const LIGHT = { warm: 0, flash: 0, dim: 0 };

function computeLayout() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  L.land = W >= H;
  S = L.land ? Math.min(W / 1280, H / 800) : Math.min(W / 820, H / 1180);
  S = clamp(S, 0.45, 2.4);
  L.groundY = H * (L.land ? 0.70 : 0.71);
  L.horizonY = L.groundY - 54 * S;
  L.tx = W * 0.5;
  L.cy = H * (L.land ? 0.475 : 0.455);
  L.gb = L.groundY + 26 * S; // 幹の根元
  const tx = L.tx, cy = L.cy, gb = L.gb;
  const topY = Math.min(cy - 470 * S, -50 * S);
  L.topY = topY;
  // 枝（3次ベジェ）
  const P = (x, y) => ({ x: x, y: y });
  L.limbs = {};
  L.limbs.trunk = { p: [P(tx + 4 * S, gb + 14 * S), P(tx - 8 * S, gb - 90 * S), P(tx + 10 * S, cy + 80 * S), P(tx, cy + 10 * S)], w0: 150 * S, w1: 100 * S };
  L.limbs.leaderL = { p: [P(tx - 18 * S, cy + 16 * S), P(tx - 62 * S, cy - 90 * S), P(tx - 150 * S, cy - 230 * S), P(tx - 235 * S, topY)], w0: 74 * S, w1: 36 * S };
  L.limbs.leaderR = { p: [P(tx + 20 * S, cy + 16 * S), P(tx + 72 * S, cy - 92 * S), P(tx + 175 * S, cy - 215 * S), P(tx + 275 * S, topY)], w0: 76 * S, w1: 36 * S };
  const sL = bez3(...L.limbs.leaderL.p, 0.40), sR = bez3(...L.limbs.leaderR.p, 0.36);
  L.limbs.branchL = { p: [P(sL.x, sL.y), P(sL.x - 130 * S, sL.y - 46 * S), P(tx - 440 * S, cy - 214 * S), P(tx - 590 * S, cy - 186 * S)], w0: 30 * S, w1: 6 * S };
  L.limbs.branchR = { p: [P(sR.x, sR.y), P(sR.x + 140 * S, sR.y - 40 * S), P(tx + 470 * S, cy - 190 * S), P(tx + 630 * S, cy - 150 * S)], w0: 32 * S, w1: 6 * S };
  const s2L = bez3(...L.limbs.leaderL.p, 0.70), s2R = bez3(...L.limbs.leaderR.p, 0.68);
  L.limbs.branchL2 = { p: [P(s2L.x, s2L.y), P(s2L.x - 90 * S, s2L.y - 30 * S), P(tx - 420 * S, topY + 150 * S), P(tx - 560 * S, topY + 90 * S)], w0: 24 * S, w1: 7 * S };
  L.limbs.branchR2 = { p: [P(s2R.x, s2R.y), P(s2R.x + 100 * S, s2R.y - 30 * S), P(tx + 440 * S, topY + 140 * S), P(tx + 580 * S, topY + 80 * S)], w0: 24 * S, w1: 7 * S };
  // 小枝
  const bl = L.limbs.branchL.p, br = L.limbs.branchR.p;
  const tL = bez3(...bl, 0.62), tR = bez3(...br, 0.6);
  L.limbs.twigL = { p: [P(tL.x, tL.y), P(tL.x - 40 * S, tL.y - 30 * S), P(tL.x - 70 * S, tL.y - 70 * S), P(tL.x - 110 * S, tL.y - 92 * S)], w0: 10 * S, w1: 3 * S };
  L.limbs.twigR = { p: [P(tR.x, tR.y), P(tR.x + 40 * S, tR.y - 28 * S), P(tR.x + 80 * S, tR.y - 64 * S), P(tR.x + 120 * S, tR.y - 84 * S)], w0: 10 * S, w1: 3 * S };
  // 根
  L.roots = [
    { p: [P(tx - 40 * S, gb - 10 * S), P(tx - 100 * S, gb + 2 * S), P(tx - 160 * S, gb + 14 * S), P(tx - 215 * S, gb + 22 * S)], w0: 56 * S, w1: 6 * S },
    { p: [P(tx + 40 * S, gb - 10 * S), P(tx + 110 * S, gb), P(tx + 170 * S, gb + 12 * S), P(tx + 228 * S, gb + 18 * S)], w0: 58 * S, w1: 6 * S },
    { p: [P(tx - 18 * S, gb), P(tx - 40 * S, gb + 18 * S), P(tx - 70 * S, gb + 30 * S), P(tx - 92 * S, gb + 40 * S)], w0: 40 * S, w1: 8 * S },
    { p: [P(tx + 22 * S, gb), P(tx + 46 * S, gb + 16 * S), P(tx + 80 * S, gb + 28 * S), P(tx + 112 * S, gb + 34 * S)], w0: 40 * S, w1: 8 * S },
  ];
  // 巣の場所（股）
  L.nestX = tx;
  L.nestY = cy + 8 * S;
  // とまり木
  L.perches = [];
  const addPerches = (limb, ts) => {
    for (const t of ts) {
      const p = bez3(...limb.p, t), d = bez3d(...limb.p, t);
      const w = lerp(limb.w0, limb.w1, t);
      const ang = Math.atan2(d.y, d.x);
      const nx = Math.sin(ang), ny = -Math.cos(ang); // 上向き法線
      const sgn = ny < 0 ? 1 : -1;
      const x = p.x + nx * w * 0.42 * sgn, y = p.y + ny * w * 0.42 * sgn;
      if (x > 20 * S && x < W - 20 * S && y > 30 * S) L.perches.push({ x: x, y: y, used: null, ang: ang });
    }
  };
  addPerches(L.limbs.branchL, [0.3, 0.45, 0.6, 0.74, 0.86]);
  addPerches(L.limbs.branchR, [0.3, 0.44, 0.58, 0.72, 0.85]);
  addPerches(L.limbs.twigL, [0.55]);
  addPerches(L.limbs.twigR, [0.55]);
  // 巣のそばの待ち合わせ場所（最初のスズメ）
  const nl = bez3(...L.limbs.leaderL.p, 0.25);
  L.nestPerch = { x: nl.x - 6 * S, y: nl.y - 30 * S };
  // 地面
  L.itemTop = L.groundY + 16 * S;
  L.itemBot = H - 22 * S;
  // 樹冠のかたまり
  L.clusters = [];
  const rr = mulberry32(4242);
  const span = Math.max(W * 0.62, 760 * S);
  const nTop = Math.ceil(span * 2 / (150 * S)) + 2;
  for (let i = 0; i < nTop; i++) {
    const u = i / (nTop - 1);
    const x = tx - span + u * span * 2 + (rr() - 0.5) * 60 * S;
    const edge = Math.abs(u - 0.5) * 2;
    const y = lerp(topY + 120 * S, topY + 220 * S, rr()) + edge * edge * 130 * S - 40 * S;
    L.clusters.push({ x: x, y: y, R: (120 + rr() * 60) * S, ph: rr() * TAU, front: false, seed: 10 + i });
  }
  for (let i = 0; i < 9; i++) {
    const x = tx + (rr() - 0.5) * span * 1.7, y = topY + (rr() * 0.7) * 160 * S;
    L.clusters.push({ x: x, y: y, R: (130 + rr() * 70) * S, ph: rr() * TAU, front: false, seed: 60 + i });
  }
  const tipCluster = (limb, R, seed) => {
    let p = limb.p[3];
    // 画面の外に出る枝は、画面のはしで葉をつける
    if (p.x < 30 * S || p.x > W - 30 * S) {
      for (let t = 1; t > 0.3; t -= 0.02) {
        const q = bez3(...limb.p, t);
        if (q.x > 30 * S && q.x < W - 30 * S) { p = q; break; }
      }
    }
    L.clusters.push({ x: p.x, y: p.y - 10 * S, R: R, ph: rr() * TAU, front: true, seed: seed });
  };
  // 主幹にそって葉のかたまり
  for (const [lb, sd] of [[L.limbs.leaderL, 120], [L.limbs.leaderR, 130]]) {
    for (const t of [0.6, 0.74, 0.88]) {
      const q = bez3(...lb.p, t);
      if (q.y > cy - 250 * S) continue;
      L.clusters.push({ x: q.x + (rr() - 0.5) * 60 * S, y: q.y, R: (120 + rr() * 40) * S, ph: rr() * TAU, front: t > 0.8, seed: sd + Math.round(t * 10) });
    }
  }
  tipCluster(L.limbs.branchL, 92 * S, 80);
  tipCluster(L.limbs.branchR, 96 * S, 81);
  tipCluster(L.limbs.branchL2, 120 * S, 82);
  tipCluster(L.limbs.branchR2, 120 * S, 83);
  tipCluster(L.limbs.twigL, 70 * S, 84);
  tipCluster(L.limbs.twigR, 70 * S, 85);
  // 主幹が葉に入るところに小さな葉のかたまり（境目をやわらげる）
  const backCl = L.clusters.slice();
  for (const [lb, sd] of [[L.limbs.leaderL, 140], [L.limbs.leaderR, 150]]) {
    for (let t = 0.35; t < 1; t += 0.01) {
      const q = bez3(...lb.p, t);
      if (backCl.some(c => dist(q.x, q.y, c.x, c.y) < c.R * 0.8)) {
        const q2 = bez3(...lb.p, Math.max(0.3, t - 0.03));
        L.clusters.push({ x: q2.x + 14 * S, y: q2.y, R: 46 * S, ph: rr() * TAU, front: true, seed: sd });
        L.clusters.push({ x: q.x - 20 * S, y: q.y - 18 * S, R: 64 * S, ph: rr() * TAU, front: true, seed: sd + 1 });
        const q3 = bez3(...lb.p, Math.min(1, t + 0.08));
        L.clusters.push({ x: q3.x + 10 * S, y: q3.y, R: 80 * S, ph: rr() * TAU, front: true, seed: sd + 2 });
        break;
      }
    }
  }
  L.clusters.push({ x: L.limbs.leaderL.p[3].x, y: L.limbs.leaderL.p[3].y + 60 * S, R: 150 * S, ph: 1, front: true, seed: 86 });
  L.clusters.push({ x: L.limbs.leaderR.p[3].x, y: L.limbs.leaderR.p[3].y + 60 * S, R: 150 * S, ph: 2, front: true, seed: 87 });
  L.clusters.push({ x: tx + 20 * S, y: topY + 40 * S, R: 170 * S, ph: 3, front: true, seed: 88 });
  L.canopyBottom = Math.max(...L.clusters.map(c => c.y + c.R * 0.6));
  L.sun = { x: W * 0.08, y: -H * 0.06 };
}

/* ---------- 背景キャッシュ ---------- */
function newLayer() {
  const c = makeCanvas(W * DPR, H * DPR), g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { c: c, g: g };
}

function buildSky() {
  const { c, g } = newLayer();
  const grd = g.createLinearGradient(0, 0, 0, L.horizonY);
  grd.addColorStop(0, '#6a9fd6');
  grd.addColorStop(0.45, '#9cc3e6');
  grd.addColorStop(0.85, '#d9e4e6');
  grd.addColorStop(1, '#f1e6cc');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, L.horizonY + 2);
  const sg = g.createRadialGradient(L.sun.x, L.sun.y, 0, L.sun.x, L.sun.y, Math.max(W, H) * 0.7);
  sg.addColorStop(0, 'rgba(255,248,222,0.95)');
  sg.addColorStop(0.15, 'rgba(255,240,200,0.55)');
  sg.addColorStop(0.5, 'rgba(255,236,200,0.12)');
  sg.addColorStop(1, 'rgba(255,236,200,0)');
  g.fillStyle = sg;
  g.fillRect(0, 0, W, H);
  CACHE.sky = c;
}

function makeCloud(seed, w) {
  const r = mulberry32(seed);
  const h = w * 0.42;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const puffs = 16;
  for (let i = 0; i < puffs; i++) {
    const u = i / (puffs - 1);
    const x = w * (0.12 + u * 0.76) + (r() - 0.5) * w * 0.05;
    const top = Math.sin(u * Math.PI);
    const y = h * (0.66 - top * 0.26) + (r() - 0.5) * h * 0.08;
    const rad = h * (0.2 + top * 0.18 + r() * 0.08);
    const gg = g.createRadialGradient(x - rad * 0.2, y - rad * 0.3, rad * 0.1, x, y, rad);
    gg.addColorStop(0, 'rgba(255,255,255,0.95)');
    gg.addColorStop(0.6, 'rgba(250,250,252,0.7)');
    gg.addColorStop(1, 'rgba(240,244,250,0)');
    g.fillStyle = gg;
    g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  // 下側のかげ
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, h * 0.4, 0, h);
  sh.addColorStop(0, 'rgba(150,165,190,0)');
  sh.addColorStop(1, 'rgba(150,165,190,0.45)');
  g.fillStyle = sh;
  g.fillRect(0, 0, w, h);
  return c;
}

function buildClouds() {
  CACHE.clouds = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const w = (220 + Math.random() * 200) * S;
    CACHE.clouds.push({ cv: makeCloud(77 + i * 13, w * DPR), w: w, h: w * 0.42, x: Math.random() * W, y: H * (0.04 + Math.random() * 0.26), v: (4 + Math.random() * 5) * S });
  }
}

function hazeMix(col, k) { return mixRgb(col, '#cdd8df', k); }

function drawCrown(g, x, y, R, col, r, haze) {
  // 影の芯
  g.fillStyle = rgba(hazeMix(shadeRgb(col, -0.35), haze), 0.9);
  g.beginPath(); g.ellipse(x + R * 0.1, y + R * 0.12, R * 0.78, R * 0.7, 0, 0, TAU); g.fill();
  const n = 70;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R * 0.82;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.85;
    const light = clamp(0.5 - (px - x) / R * 0.4 - (py - y) / R * 0.45 + (r() - 0.5) * 0.35, 0, 1);
    const c = hazeMix(shadeRgb(col, (light - 0.5) * 0.55), haze);
    g.fillStyle = rgba(c, 0.95);
    g.beginPath(); g.arc(px, py, R * (0.12 + r() * 0.14), 0, TAU); g.fill();
  }
}

function buildScenery() {
  const { c, g } = newLayer();
  const r = mulberry32(777);
  const hy = L.horizonY;
  // 遠くの団地
  const bcol = [[208, 214, 222], [198, 205, 214], [214, 210, 204]];
  const nb = Math.max(3, Math.round(W / (300 * S)));
  for (let i = 0; i < nb; i++) {
    const bw = (120 + r() * 120) * S, bh = (70 + r() * 70) * S;
    const bx = (i + r() * 0.6) / nb * W - bw * 0.3;
    const col = pick(bcol);
    g.fillStyle = rgba(col, 0.9);
    g.fillRect(bx, hy - bh - 40 * S, bw, bh + 40 * S);
    g.fillStyle = rgba(shadeRgb(col, -0.08), 0.9);
    g.fillRect(bx + bw * 0.92, hy - bh - 40 * S, bw * 0.08, bh + 40 * S);
    g.fillStyle = 'rgba(150,160,175,0.35)';
    const rows = Math.floor(bh / (11 * S));
    for (let k = 0; k < rows; k++) g.fillRect(bx + 3 * S, hy - bh - 40 * S + 6 * S + k * 11 * S, bw * 0.86, 2.2 * S);
  }
  // 遠くの並木
  const crownCols = ['#e2bd3e', '#d0583a', '#c98a3e', '#5f6e45', '#e6c74a', '#b8442e', '#77804a', '#d7a040'];
  let x = -60 * S;
  while (x < W + 60 * S) {
    const R = (34 + r() * 40) * S;
    const y = hy - (18 + r() * 40) * S - R * 0.4;
    g.strokeStyle = rgba(hazeMix('#4a3a2e', 0.5), 0.8);
    g.lineWidth = 3 * S;
    g.beginPath(); g.moveTo(x, y + R * 0.4); g.lineTo(x, hy + 4 * S); g.stroke();
    drawCrown(g, x, y, R, pick(crownCols), r, 0.42);
    x += R * (0.9 + r() * 0.6);
  }
  // 少し手前の木
  x = -40 * S;
  while (x < W + 40 * S) {
    const R = (44 + r() * 36) * S;
    if (Math.abs(x - L.tx) > 260 * S) {
      const y = hy - (6 + r() * 26) * S - R * 0.4;
      g.strokeStyle = rgba(hazeMix('#4a3a2e', 0.35), 0.9);
      g.lineWidth = 4 * S;
      g.beginPath(); g.moveTo(x, y + R * 0.4); g.lineTo(x, hy + 8 * S); g.stroke();
      drawCrown(g, x, y, R, pick(crownCols), r, 0.28);
    }
    x += R * (1.6 + r() * 1.8);
  }
  // 地面（芝生）
  const gg = g.createLinearGradient(0, hy, 0, H);
  gg.addColorStop(0, '#c4bb84');
  gg.addColorStop(0.25, '#b3a868');
  gg.addColorStop(1, '#93884a');
  g.fillStyle = gg;
  g.fillRect(0, hy, W, H - hy);
  // フェンス
  const fy = hy + 4 * S;
  g.strokeStyle = 'rgba(95,115,100,0.55)';
  g.lineWidth = 1.4 * S;
  g.beginPath(); g.moveTo(0, fy - 22 * S); g.lineTo(W, fy - 22 * S); g.stroke();
  g.beginPath(); g.moveTo(0, fy - 2 * S); g.lineTo(W, fy - 2 * S); g.stroke();
  for (let fx = 0; fx < W; fx += 46 * S) { g.beginPath(); g.moveTo(fx, fy - 24 * S); g.lineTo(fx, fy); g.stroke(); }
  g.strokeStyle = 'rgba(95,115,100,0.18)';
  g.lineWidth = 0.8 * S;
  for (let fx = 0; fx < W; fx += 6 * S) { g.beginPath(); g.moveTo(fx, fy - 22 * S); g.lineTo(fx + 6 * S, fy - 2 * S); g.stroke(); g.beginPath(); g.moveTo(fx + 6 * S, fy - 22 * S); g.lineTo(fx, fy - 2 * S); g.stroke(); }
  // 遊具
  drawSwing(g, L.land ? W * 0.13 : W * 0.1, hy + 14 * S, S * 0.9);
  drawSlide(g, L.land ? W * 0.87 : W * 0.9, hy + 12 * S, S * 0.9);
  drawBench(g, L.land ? W * 0.72 : W * 0.78, hy + 30 * S, S * 0.95);
  // 草のテクスチャ
  const n = Math.floor(W * (H - hy) / (14 * S * S) * S * S);
  for (let i = 0; i < Math.min(n, 26000); i++) {
    const py = hy + Math.pow(r(), 0.8) * (H - hy);
    const px = r() * W;
    const depth = (py - hy) / (H - hy);
    const len = (2 + depth * 7) * S * (0.6 + r() * 0.8);
    const col = pick(['#a59a5a', '#bcae6c', '#8d8448', '#c8b97a', '#7f7a3e', '#9d8f52']);
    g.strokeStyle = rgba(col, 0.55 + depth * 0.3);
    g.lineWidth = (0.6 + depth * 0.9) * S;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + (r() - 0.5) * len * 0.6, py - len);
    g.stroke();
  }
  // 木の下の土
  const sx = L.tx, sy = L.groundY + 40 * S;
  const soil = g.createRadialGradient(sx, sy, 10 * S, sx, sy, 420 * S);
  soil.addColorStop(0, 'rgba(118,88,58,0.85)');
  soil.addColorStop(0.55, 'rgba(126,98,64,0.55)');
  soil.addColorStop(1, 'rgba(126,98,64,0)');
  g.save();
  g.translate(sx, sy); g.scale(1.6, 0.42); g.translate(-sx, -sy);
  g.fillStyle = soil;
  g.fillRect(sx - 500 * S, sy - 500 * S, 1000 * S, 1000 * S);
  g.restore();
  for (let i = 0; i < 900; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    const px = sx + Math.cos(a) * d * 520 * S, py = sy + Math.sin(a) * d * 120 * S;
    g.fillStyle = r() < 0.5 ? 'rgba(80,58,38,0.35)' : 'rgba(190,165,130,0.35)';
    g.beginPath(); g.ellipse(px, py, (0.8 + r() * 1.6) * S, (0.6 + r()) * S, 0, 0, TAU); g.fill();
  }
  // 樹冠の影（地面全体を少し暗く）
  const shd = g.createRadialGradient(L.tx + 90 * S, L.groundY + 70 * S, 40 * S, L.tx + 90 * S, L.groundY + 70 * S, Math.max(W, 900 * S) * 0.6);
  shd.addColorStop(0, 'rgba(40,30,20,0.34)');
  shd.addColorStop(0.6, 'rgba(40,30,20,0.18)');
  shd.addColorStop(1, 'rgba(40,30,20,0)');
  g.save();
  g.translate(L.tx + 90 * S, L.groundY + 70 * S); g.scale(1, 0.3); g.translate(-(L.tx + 90 * S), -(L.groundY + 70 * S));
  g.fillStyle = shd;
  g.fillRect(-W, -H * 3, W * 3, H * 7);
  g.restore();
  // 遠景のかすみ
  const hz = g.createLinearGradient(0, hy - 140 * S, 0, hy + 40 * S);
  hz.addColorStop(0, 'rgba(235,232,220,0)');
  hz.addColorStop(0.7, 'rgba(235,232,220,0.25)');
  hz.addColorStop(1, 'rgba(235,232,220,0)');
  g.fillStyle = hz;
  g.fillRect(0, hy - 140 * S, W, 180 * S);
  CACHE.scenery = c;
}

function drawSwing(g, x, y, k) {
  const col = rgba(hazeMix('#c9452f', 0.35));
  const top = y - 78 * k;
  g.strokeStyle = col; g.lineWidth = 3.2 * k; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 62 * k, y); g.lineTo(x - 48 * k, top); g.lineTo(x - 34 * k, y); g.stroke();
  g.beginPath(); g.moveTo(x + 34 * k, y); g.lineTo(x + 48 * k, top); g.lineTo(x + 62 * k, y); g.stroke();
  g.strokeStyle = rgba(hazeMix('#3f6aa8', 0.35)); g.lineWidth = 3.6 * k;
  g.beginPath(); g.moveTo(x - 50 * k, top); g.lineTo(x + 50 * k, top); g.stroke();
  g.strokeStyle = 'rgba(110,115,120,0.7)'; g.lineWidth = 1 * k;
  for (const sx of [-22, 16]) {
    g.beginPath(); g.moveTo(x + sx * k - 6 * k, top); g.lineTo(x + sx * k - 6 * k, y - 22 * k); g.stroke();
    g.beginPath(); g.moveTo(x + sx * k + 6 * k, top); g.lineTo(x + sx * k + 6 * k, y - 22 * k); g.stroke();
    g.fillStyle = rgba(hazeMix('#e0b23a', 0.35));
    g.fillRect(x + sx * k - 9 * k, y - 23 * k, 18 * k, 3.2 * k);
  }
}
function drawSlide(g, x, y, k) {
  g.lineCap = 'round';
  const top = y - 62 * k;
  g.strokeStyle = rgba(hazeMix('#3f7ab0', 0.35)); g.lineWidth = 3 * k;
  g.beginPath(); g.moveTo(x - 30 * k, y); g.lineTo(x - 30 * k, top - 14 * k); g.stroke();
  g.beginPath(); g.moveTo(x - 10 * k, y); g.lineTo(x - 10 * k, top - 14 * k); g.stroke();
  g.lineWidth = 1.6 * k;
  for (let i = 0; i < 6; i++) { const yy = y - (i + 1) * 10 * k; g.beginPath(); g.moveTo(x - 30 * k, yy); g.lineTo(x - 10 * k, yy); g.stroke(); }
  g.fillStyle = rgba(hazeMix('#e8c440', 0.35));
  g.fillRect(x - 32 * k, top - 3 * k, 26 * k, 5 * k);
  g.strokeStyle = rgba(hazeMix('#d9dde2', 0.2)); g.lineWidth = 6 * k;
  g.beginPath(); g.moveTo(x - 8 * k, top); g.quadraticCurveTo(x + 30 * k, top + 20 * k, x + 70 * k, y - 4 * k); g.stroke();
  g.strokeStyle = rgba(hazeMix('#e05a3a', 0.35)); g.lineWidth = 1.8 * k;
  g.beginPath(); g.moveTo(x - 8 * k, top - 4 * k); g.quadraticCurveTo(x + 30 * k, top + 16 * k, x + 70 * k, y - 8 * k); g.stroke();
}
function drawBench(g, x, y, k) {
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.beginPath(); g.ellipse(x + 6 * k, y + 2 * k, 52 * k, 6 * k, 0, 0, TAU); g.fill();
  g.strokeStyle = rgba(hazeMix('#3c4a3c', 0.2)); g.lineWidth = 3 * k; g.lineCap = 'round';
  for (const sx of [-36, 36]) { g.beginPath(); g.moveTo(x + sx * k, y); g.lineTo(x + sx * k, y - 30 * k); g.lineTo(x + sx * k - 4 * k, y - 50 * k); g.stroke(); }
  const wood = hazeMix('#9a6a3e', 0.18);
  for (let i = 0; i < 2; i++) { g.fillStyle = rgba(shadeRgb(wood, -i * 0.12)); g.fillRect(x - 46 * k, y - 22 * k + i * 4 * k, 92 * k, 3.4 * k); }
  for (let i = 0; i < 2; i++) { g.fillStyle = rgba(shadeRgb(wood, -i * 0.1)); g.fillRect(x - 46 * k, y - 50 * k + i * 7 * k, 92 * k, 4.6 * k); }
}

/* ---------- 木 ---------- */
function limbSamples(limb, step) {
  const out = [];
  let prev = bez3(...limb.p, 0), len = 0;
  const pts = [{ x: prev.x, y: prev.y, t: 0 }];
  const N = 200;
  for (let i = 1; i <= N; i++) {
    const p = bez3(...limb.p, i / N);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    pts.push({ x: p.x, y: p.y, t: i / N, l: len });
    prev = p;
  }
  pts[0].l = 0;
  let next = 0;
  for (const p of pts) {
    if (p.l >= next) { out.push(p); next += step; }
  }
  out.total = len;
  return out;
}

function stampLimb(g, limb, cols) {
  const step = Math.max(1, 1.1 * S);
  const sm = limbSamples(limb, step);
  const W0 = limb.w0, W1 = limb.w1;
  const wAt = t => lerp(W0, W1, Math.pow(t, 0.8));
  // 光は左上から：明るい層ほど小さく左上へずらす
  const layers = [[0.5, 0], [0.45, 0.05], [0.38, 0.11], [0.3, 0.17], [0.2, 0.23], [0.1, 0.28]];
  layers.forEach((ly, i) => {
    g.fillStyle = cols[i];
    for (const s of sm) {
      const w = wAt(s.t);
      g.beginPath();
      g.arc(s.x - w * ly[1] * 0.8, s.y - w * ly[1] * 0.55, w * ly[0], 0, TAU);
      g.fill();
    }
  });
  return sm;
}

function barkLines(g, limb, n, r) {
  const sm = limbSamples(limb, 2 * S);
  const wAt = t => lerp(limb.w0, limb.w1, Math.pow(t, 0.8));
  for (let i = 0; i < n; i++) {
    const off = (r() * 2 - 1) * 0.92;
    const t0 = r(), len = 0.05 + r() * 0.3;
    const i0 = Math.floor(t0 * sm.length), i1 = Math.min(sm.length - 1, Math.floor((t0 + len) * sm.length));
    if (i1 - i0 < 3) continue;
    const dark = r() < 0.72;
    g.strokeStyle = dark ? 'rgba(35,25,18,' + (0.25 + r() * 0.35) + ')' : 'rgba(200,185,160,' + (0.12 + r() * 0.18) + ')';
    g.lineWidth = (dark ? 1.2 + r() * 2.2 : 0.8 + r() * 1.2) * S;
    g.beginPath();
    const wob = r() * 10;
    for (let k = i0; k <= i1; k++) {
      const s = sm[k];
      const k2 = Math.min(sm.length - 1, k + 1), k1 = Math.max(0, k - 1);
      const dx = sm[k2].x - sm[k1].x, dy = sm[k2].y - sm[k1].y;
      const dl = Math.hypot(dx, dy) || 1;
      const nx = -dy / dl, ny = dx / dl;
      const w = wAt(s.t);
      // 円柱の見え方：端ほど詰まる
      const o = Math.sin((off + Math.sin(k * 0.15 + wob) * 0.04) * Math.PI / 2) * w * 0.48;
      const x = s.x + nx * o, y = s.y + ny * o;
      if (k === i0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}

const BARK = ['#2f241c', '#3f3127', '#4f3f33', '#5f4d3f', '#70604f', '#857462'];

function trunkHalf(y) {
  const top = L.cy + 2 * S, base = L.gb;
  const u = clamp((y - top) / (base - top), 0, 1.2);
  return (55 + 16 * u) * S + 78 * S * Math.pow(u, 6);
}
function trunkX(y) {
  const top = L.cy + 2 * S, base = L.gb;
  const u = clamp((y - top) / (base - top), 0, 1.2);
  return L.tx + Math.sin(u * 2.4 + 0.4) * 7 * S - 3 * S;
}

function buildTree() {
  const { c, g } = newLayer();
  const r = mulberry32(31337);
  const limbs = [L.limbs.branchL2, L.limbs.branchR2, L.limbs.branchL, L.limbs.branchR, L.limbs.twigL, L.limbs.twigR];
  for (const lb of limbs) stampLimb(g, lb, BARK);
  // 細枝
  g.lineCap = 'round';
  for (const lb of [L.limbs.branchL, L.limbs.branchR, L.limbs.branchL2, L.limbs.branchR2]) {
    for (let i = 0; i < 4; i++) {
      const t = 0.35 + r() * 0.6;
      const p = bez3(...lb.p, t), d = bez3d(...lb.p, t);
      const a = Math.atan2(d.y, d.x) + (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.35);
      const len = (22 + r() * 34) * S;
      const w0 = Math.max(1.4, lerp(lb.w0, lb.w1, t) * 0.32);
      for (const [col, k, oy] of [[BARK[1], 1, 0], [BARK[4], 0.45, -0.3]]) {
        g.strokeStyle = col;
        g.lineWidth = w0 * k;
        g.beginPath(); g.moveTo(p.x, p.y + oy * w0);
        g.quadraticCurveTo(p.x + Math.cos(a) * len * 0.5, p.y + Math.sin(a) * len * 0.5 - 3 * S + oy * w0, p.x + Math.cos(a) * len, p.y + Math.sin(a) * len + 2 * S + oy * w0 * 0.5);
        g.stroke();
      }
    }
  }
  stampLimb(g, L.limbs.leaderL, BARK);
  stampLimb(g, L.limbs.leaderR, BARK);

  // 幹（根元が広がる）
  const top = L.cy - 6 * S, base = L.gb + 8 * S;
  const N = 60;
  const left = [], right = [];
  for (let i = 0; i <= N; i++) {
    const y = lerp(top, base, i / N);
    const hw = trunkHalf(y), x = trunkX(y);
    left.push({ x: x - hw, y: y });
    right.push({ x: x + hw * 1.02, y: y });
  }
  // 根（地面をはう こぶ）
  const roots = [
    { side: -1, len: 78, h: 34, y: 2 }, { side: 1, len: 92, h: 36, y: 4 },
    { side: -1, len: 40, h: 24, y: 16 }, { side: 1, len: 48, h: 22, y: 18 },
  ];
  for (const rt of roots) {
    const x0 = trunkX(L.gb) + rt.side * trunkHalf(L.gb) * 0.55;
    const y0 = L.gb - 30 * S;
    const x1 = x0 + rt.side * (trunkHalf(L.gb) * 0.6 + rt.len * S);
    const y1 = L.gb + rt.y * S + 6 * S;
    g.beginPath();
    g.moveTo(x0, y0);
    g.bezierCurveTo(x0 + rt.side * 50 * S, y0 + 4 * S, x1 - rt.side * 40 * S, y1 - rt.h * S, x1, y1);
    g.bezierCurveTo(x1 - rt.side * 30 * S, y1 + 6 * S, x0 + rt.side * 40 * S, L.gb + 22 * S, x0 - rt.side * 10 * S, L.gb + 16 * S);
    g.closePath();
    const rg = g.createLinearGradient(0, y1 - rt.h * S, 0, y1 + 8 * S);
    rg.addColorStop(0, rt.side < 0 ? BARK[5] : BARK[4]);
    rg.addColorStop(0.45, rt.side < 0 ? BARK[4] : BARK[3]);
    rg.addColorStop(1, BARK[1]);
    g.fillStyle = rg;
    g.fill();
  }
  g.beginPath();
  left.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
  // 地面に入るところは少しでこぼこ
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const x = lerp(left[N].x, right[N].x, u);
    g.lineTo(x, base + Math.sin(u * 17) * 3 * S + Math.sin(u * 5) * 4 * S);
  }
  for (let i = N; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.closePath();
  const tg = g.createLinearGradient(L.tx - 130 * S, 0, L.tx + 130 * S, 0);
  tg.addColorStop(0, BARK[3]);
  tg.addColorStop(0.3, BARK[5]);
  tg.addColorStop(0.45, BARK[4]);
  tg.addColorStop(0.65, BARK[2]);
  tg.addColorStop(0.85, BARK[1]);
  tg.addColorStop(1, BARK[0]);
  g.fillStyle = tg;
  g.fill();

  g.save();
  g.globalCompositeOperation = 'source-atop';
  // 幹の樹皮（縦の割れ目）
  for (let i = 0; i < 300; i++) {
    const s = r() * 2 - 1;
    const y0 = lerp(top, base, r()), len = (30 + r() * 120) * S;
    const dark = r() < 0.7;
    g.strokeStyle = dark ? 'rgba(28,20,14,' + (0.3 + r() * 0.4) + ')' : 'rgba(190,172,148,' + (0.1 + r() * 0.16) + ')';
    g.lineWidth = (dark ? 1.4 + r() * 2.6 : 0.8 + r() * 1.4) * S * (1 - Math.abs(s) * 0.5);
    g.beginPath();
    const wob = r() * 10;
    for (let k = 0; k <= 12; k++) {
      const y = y0 + len * k / 12;
      if (y > base + 4 * S) break;
      const hw = trunkHalf(y);
      const x = trunkX(y) + Math.sin((s + Math.sin(y * 0.05 + wob) * 0.03) * Math.PI / 2) * hw * 0.98;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // 横の小さな割れ目
  for (let i = 0; i < 40; i++) {
    const y = lerp(top + 20 * S, base - 10 * S, r()), s = r() * 1.6 - 0.8;
    const x = trunkX(y) + Math.sin(s * Math.PI / 2) * trunkHalf(y);
    g.strokeStyle = 'rgba(28,20,14,0.35)'; g.lineWidth = 1.2 * S;
    g.beginPath(); g.moveTo(x - 6 * S, y); g.quadraticCurveTo(x, y + 2 * S, x + 7 * S, y - 1 * S); g.stroke();
  }
  barkLines(g, L.limbs.leaderL, 150, r);
  barkLines(g, L.limbs.leaderR, 150, r);
  for (const lb of limbs) barkLines(g, lb, 30, r);
  // 苔（ひかえめに北側＝右下）
  for (let i = 0; i < 26; i++) {
    const y = lerp(L.gb - 120 * S, L.gb, r());
    const x = trunkX(y) + trunkHalf(y) * (0.45 + r() * 0.5);
    const gg = g.createRadialGradient(x, y, 0, x, y, 16 * S);
    gg.addColorStop(0, 'rgba(110,125,70,0.22)'); gg.addColorStop(1, 'rgba(110,125,70,0)');
    g.fillStyle = gg;
    g.fillRect(x - 16 * S, y - 16 * S, 32 * S, 32 * S);
  }
  // 股のかげ
  const cg = g.createRadialGradient(L.tx, L.cy - 6 * S, 0, L.tx, L.cy - 6 * S, 80 * S);
  cg.addColorStop(0, 'rgba(20,12,6,0.55)'); cg.addColorStop(1, 'rgba(20,12,6,0)');
  g.fillStyle = cg;
  g.fillRect(L.tx - 100 * S, L.cy - 110 * S, 200 * S, 200 * S);
  // 根元の暗がり
  const bg = g.createLinearGradient(0, L.gb - 30 * S, 0, L.gb + 30 * S);
  bg.addColorStop(0, 'rgba(25,18,10,0)'); bg.addColorStop(1, 'rgba(25,18,10,0.5)');
  g.fillStyle = bg;
  g.fillRect(0, L.gb - 30 * S, W, 80 * S);
  g.restore();
  // 小さなうろ
  const ky = lerp(top, base, 0.42), kx = trunkX(ky) - trunkHalf(ky) * 0.35;
  const hg = g.createRadialGradient(kx + 1 * S, ky + 2 * S, 0, kx, ky, 10 * S);
  hg.addColorStop(0, 'rgba(15,8,4,0.95)'); hg.addColorStop(0.8, 'rgba(30,20,12,0.8)'); hg.addColorStop(1, 'rgba(30,20,12,0)');
  g.fillStyle = hg;
  g.beginPath(); g.ellipse(kx, ky, 7 * S, 11 * S, 0.1, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(150,130,105,0.45)'; g.lineWidth = 2.2 * S;
  g.beginPath(); g.ellipse(kx, ky, 9 * S, 13.5 * S, 0.1, 0, TAU); g.stroke();
  CACHE.tree = c;
}

/* ---------- 樹冠 ---------- */
function buildCluster(cl) {
  const r = mulberry32(cl.seed * 97 + 5);
  const R = cl.R;
  const pad = 26 * S;
  const size = (R * 2 + pad * 2);
  const c = makeCanvas(size * DPR, size * DPR), g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const o = size / 2;
  // 奥の暗がり
  const core = g.createRadialGradient(o + R * 0.1, o + R * 0.15, R * 0.1, o, o, R * 0.95);
  core.addColorStop(0, 'rgba(70,40,18,0.85)');
  core.addColorStop(0.7, 'rgba(90,55,22,0.55)');
  core.addColorStop(1, 'rgba(90,55,22,0)');
  g.fillStyle = core;
  g.beginPath(); g.arc(o, o, R, 0, TAU); g.fill();
  // 中の小枝
  g.strokeStyle = 'rgba(60,42,30,0.7)';
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = r() * TAU;
    g.lineWidth = (1 + r() * 2) * S;
    g.beginPath(); g.moveTo(o + Math.cos(a) * R * 0.1, o + Math.sin(a) * R * 0.1);
    g.lineTo(o + Math.cos(a) * R * 0.8, o + Math.sin(a) * R * 0.8); g.stroke();
  }
  // 葉
  const n = Math.floor((R / S) * (R / S) * 0.075);
  const leaves = [];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    let d = Math.pow(r(), 0.62) * R;
    // ふちを不規則に
    d *= 0.82 + 0.22 * Math.sin(a * 5 + cl.seed) * 0.5 + 0.18 * Math.sin(a * 11 + cl.seed * 2) * 0.5;
    const x = o + Math.cos(a) * d, y = o + Math.sin(a) * d * 0.92;
    const light = clamp(0.62 - (Math.cos(a) * d / R) * 0.32 - (Math.sin(a) * d / R) * 0.42 + (r() - 0.5) * 0.4, 0, 1);
    leaves.push({ x: x, y: y, l: light, rot: r() * TAU, k: (0.36 + r() * 0.2) * S });
  }
  leaves.sort((a, b) => a.l - b.l);
  const pal = SPR.canopyLeaves;
  const order = [5, 2, 1, 4, 6, 0, 3, 7]; // 暗→明
  for (const lf of leaves) {
    const idx = order[clamp(Math.floor(lf.l * order.length + (r() - 0.5) * 2), 0, order.length - 1)];
    const spr = pal[idx].spr;
    const c2 = Math.cos(lf.rot), s2 = Math.sin(lf.rot);
    g.setTransform(DPR * lf.k * c2, DPR * lf.k * s2, -DPR * lf.k * s2, DPR * lf.k * c2, DPR * lf.x, DPR * lf.y);
    g.globalAlpha = 0.75 + lf.l * 0.25;
    g.drawImage(spr.cv, -spr.ax, -spr.ay);
  }
  g.globalAlpha = 1;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  // 光と影
  g.globalCompositeOperation = 'source-atop';
  const tints = ['rgba(200,90,30,0.16)', 'rgba(230,190,60,0.12)', 'rgba(120,120,40,0.14)', 'rgba(170,70,30,0.12)', 'rgba(0,0,0,0)'];
  g.fillStyle = tints[cl.seed % tints.length];
  g.fillRect(0, 0, size, size);
  const lg = g.createLinearGradient(o - R, o - R, o + R, o + R);
  lg.addColorStop(0, 'rgba(255,236,170,0.22)');
  lg.addColorStop(0.5, 'rgba(255,236,170,0)');
  lg.addColorStop(1, 'rgba(40,20,5,0.32)');
  g.fillStyle = lg;
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'source-over';
  cl.cv = c;
  cl.size = size;
}

function buildCanopy() {
  for (const cl of L.clusters) buildCluster(cl);
  // かたまりを数枚のレイヤーにまとめる（描画を軽く）
  CACHE.canopy = [];
  const groups = [[false, 0], [false, 1], [false, 2], [true, 0], [true, 1]];
  for (const [front, k] of groups) {
    const list = L.clusters.filter((c, i) => c.front === front && (i % (front ? 2 : 3)) === k);
    if (!list.length) continue;
    const pad = 12 * S;
    let y0 = Math.min(...list.map(c => c.y - c.size / 2)) - pad;
    let y1 = Math.max(...list.map(c => c.y + c.size / 2)) + pad;
    y0 = Math.max(y0, -pad * 2); y1 = Math.min(y1, H);
    if (y1 <= y0) continue;
    const cv = makeCanvas((W + pad * 2) * DPR, (y1 - y0) * DPR), g = cv.getContext('2d');
    for (const c of list) g.drawImage(c.cv, (c.x - c.size / 2 + pad) * DPR, (c.y - c.size / 2 - y0) * DPR);
    CACHE.canopy.push({ cv: cv, front: front, x0: -pad, y0: y0, ph: k * 2.1 + (front ? 1.3 : 0) });
  }
  for (const cl of L.clusters) cl.cv = null;
}

function drawCanopy(ctx, t, front) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const wv = WIND.v;
  for (const ly of CACHE.canopy) {
    if (ly.front !== front) continue;
    const sw = Math.sin(t * 0.7 + ly.ph) * (1.5 + wv * 5) * S + noise1(t * 0.5 + ly.ph * 10) * wv * 6 * S;
    const sy = Math.cos(t * 0.9 + ly.ph) * (0.8 + wv * 2) * S;
    ctx.drawImage(ly.cv, Math.round((ly.x0 + sw) * DPR), Math.round((ly.y0 + sy) * DPR));
  }
}

/* ---------- 光 ---------- */
function buildLight() {
  // 光の筋
  const { c, g } = newLayer();
  const sun = L.sun;
  const r = mulberry32(99);
  CACHE.rays = [];
  for (let i = 0; i < 6; i++) {
    const ang = lerp(0.55, 1.05, (i + r() * 0.6) / 6); // 下向き右寄り
    const len = Math.hypot(W, H) * 1.1;
    const wid = (30 + r() * 70) * S;
    const rc = makeCanvas(len * DPR * 0.25, wid * 2 * DPR * 0.25);
    const rg = rc.getContext('2d');
    const gg = rg.createLinearGradient(0, 0, rc.width, 0);
    gg.addColorStop(0, 'rgba(255,240,200,0)');
    gg.addColorStop(0.18, 'rgba(255,240,200,0.55)');
    gg.addColorStop(0.7, 'rgba(255,236,190,0.18)');
    gg.addColorStop(1, 'rgba(255,236,190,0)');
    rg.fillStyle = gg;
    rg.fillRect(0, 0, rc.width, rc.height);
    rg.globalCompositeOperation = 'destination-in';
    const vg = rg.createLinearGradient(0, 0, 0, rc.height);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.5, 'rgba(0,0,0,1)');
    vg.addColorStop(1, 'rgba(0,0,0,0)');
    rg.fillStyle = vg;
    rg.fillRect(0, 0, rc.width, rc.height);
    CACHE.rays.push({ cv: rc, ang: ang, len: len, wid: wid, ph: r() * TAU, sp: 0.1 + r() * 0.15 });
  }
  // 光の筋を2枚のレイヤーに焼き込む（半分の解像度）
  CACHE.rayLayers = [];
  const hk = DPR;
  for (let li = 0; li < 2; li++) {
    const lc = makeCanvas(W * hk, H * hk), lg = lc.getContext('2d');
    lg.setTransform(hk, 0, 0, hk, 0, 0);
    CACHE.rays.forEach((ry, i) => {
      if (i % 2 !== li) return;
      const k = ry.len / ry.cv.width;
      const c = Math.cos(ry.ang), s = Math.sin(ry.ang);
      const kx = k, ky = (ry.wid * 2) / ry.cv.height;
      lg.setTransform(hk * kx * c, hk * kx * s, -hk * ky * s, hk * ky * c, hk * sun.x, hk * sun.y);
      lg.drawImage(ry.cv, 0, -ry.cv.height / 2);
    });
    CACHE.rayLayers.push(lc);
  }
  CACHE.fleck = softDot(64, '#fff3cf', 0.25);
  CACHE.glow = softDot(128, '#fff0c0', 0.2);
  // 木漏れ日の位置
  CACHE.flecks = [];
  const rr = mulberry32(5);
  for (let i = 0; i < 30; i++) {
    CACHE.flecks.push({
      x: L.tx + (rr() - 0.5) * Math.min(W * 1.1, 1300 * S),
      y: L.groundY + rr() * (H - L.groundY),
      r: (14 + rr() * 30) * S,
      ph: rr() * TAU,
      sp: 0.2 + rr() * 0.5,
    });
  }
  // 周辺減光
  const v = newLayer();
  const vg = v.g.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.45, W / 2, H * 0.5, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(20,10,0,0)');
  vg.addColorStop(1, 'rgba(20,10,0,0.28)');
  v.g.fillStyle = vg;
  v.g.fillRect(0, 0, W, H);
  CACHE.vignette = v.c;
}

function drawRays(ctx, t, boost) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'screen';
  CACHE.rayLayers.forEach((ly, i) => {
    const a = (0.2 + 0.14 * Math.sin(t * (0.13 + i * 0.07) + i * 2) + 0.07 * noise1(t * 0.3 + i * 5)) * (1 + boost * 1.6) * (1 - LIGHT.dim);
    if (a <= 0.01) return;
    ctx.globalAlpha = clamp(a, 0, 0.85);
    ctx.drawImage(ly, 0, 0, W * DPR, H * DPR);
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawFlecks(ctx, t) {
  ctx.globalCompositeOperation = 'lighter';
  const fk = CACHE.fleck;
  for (const f of CACHE.flecks) {
    const a = (0.10 + 0.08 * Math.sin(t * f.sp + f.ph) + 0.08 * noise1(t * 0.8 + f.ph * 3) * (0.5 + WIND.v)) * (1 - LIGHT.dim * 0.8);
    if (a <= 0.01) continue;
    const dx = Math.sin(t * 0.4 + f.ph) * 6 * S * (1 + WIND.v * 2);
    ctx.globalAlpha = a;
    const w = f.r * 2, h = f.r * 0.8;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.drawImage(fk, f.x + dx - w / 2, f.y - h / 2, w, h);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawClouds(ctx, dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const cl of CACHE.clouds) {
    cl.x += cl.v * dt * (1 + WIND.v);
    if (cl.x > W + 40 * S) cl.x = -cl.w - 40 * S;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(cl.cv, cl.x * DPR, cl.y * DPR);
  }
  ctx.globalAlpha = 1;
}

function updateWind(t, dt) {
  if (t > WIND.nextGust && WIND.gustDur === 0) {
    WIND.gustDur = 2.5 + Math.random() * 3;
    WIND.gustT = 0;
    WIND.dir = Math.random() < 0.7 ? 1 : -1;
  }
  if (WIND.gustDur > 0) {
    WIND.gustT += dt;
    const u = WIND.gustT / WIND.gustDur;
    WIND.gust = Math.sin(Math.PI * clamp(u, 0, 1)) * (0.7 + 0.3 * Math.sin(WIND.gustT * 4));
    if (u >= 1) { WIND.gustDur = 0; WIND.gust = 0; WIND.nextGust = t + 7 + Math.random() * 12; }
  }
  WIND.v = WIND.base + 0.1 * noise1(t * 0.3) + WIND.gust;
}
