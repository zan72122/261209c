'use strict';
// 動かない背景を、くもり用(s=0)と晴れ用(s=1)の2通り、あらかじめ絵にしておく

// ---------- 小道具 ----------
function quad(g, x1, y1, x2, y2, w1, w2) {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1e-3, nx = -dy / l, ny = dx / l;
  g.beginPath();
  g.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
  g.lineTo(x2 + nx * w2 / 2, y2 + ny * w2 / 2);
  g.lineTo(x2 - nx * w2 / 2, y2 - ny * w2 / 2);
  g.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
  g.closePath();
  g.fill();
}
function seg(g, x1, y1, x2, y2, w1, w2) {
  quad(g, x1, y1, x2, y2, w1, w2);
  g.beginPath(); g.arc(x2, y2, w2 / 2, 0, TAU); g.fill();
}
function ell(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); }
// 3Dの線分を地面へ落とした影
function shadowLine(g, A, B, wm) {
  const a = shadowPt(A[0], A[1], A[2]), b = shadowPt(B[0], B[1], B[2]);
  const pa = P(a[0], 0, a[2]), pb = P(b[0], 0, b[2]);
  quad(g, pa[0], pa[1], pb[0], pb[1], wm * pa[2] * 0.6, wm * pb[2] * 0.6);
}
function projLine(g, A, B, wm) {
  const pa = P(A[0], A[1], A[2]), pb = P(B[0], B[1], B[2]);
  quad(g, pa[0], pa[1], pb[0], pb[1], wm * pa[2], wm * pb[2]);
  return [pa, pb];
}

// ---------- 雲のスプライト ----------
function cloudSprite(seed, w, h, o) {
  const c = makeCanvas(w, h), g = c.getContext('2d'), r = RNG(seed);
  const base = h * o.base;
  const cells = [];
  for (let i = 0; i < o.nBig; i++) {
    const fx = (i + 0.5) / o.nBig;
    const x = w * (0.14 + 0.72 * fx) + (r() - 0.5) * w * 0.05;
    const hump = Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * fx)), o.peak);
    const rad = h * (o.r0 + o.r1 * hump * (0.75 + 0.5 * r()));
    cells.push([x, base - rad * 0.55, rad]);
  }
  const nb = cells.length;
  for (let i = 0; i < o.nSmall; i++) {
    const p = cells[(r() * nb) | 0];
    const a = -Math.PI * (0.05 + 0.9 * r());
    const rad = p[2] * (0.3 + 0.35 * r());
    cells.push([p[0] + Math.cos(a) * p[2] * 0.78, p[1] + Math.sin(a) * p[2] * 0.7, rad]);
  }
  // 影の色で全体
  for (const [x, y, rad] of cells) {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, css(o.mid, 1)); gr.addColorStop(0.72, css(o.mid, 0.92)); gr.addColorStop(1, css(o.mid, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  // 光の当たる面
  for (const [x, y, rad] of cells) {
    const lx = x + rad * 0.28 * o.lx, ly = y - rad * 0.32;
    const gr = g.createRadialGradient(lx, ly, 0, lx, ly, rad * 0.8);
    gr.addColorStop(0, css(o.lit, o.litA)); gr.addColorStop(0.55, css(o.lit, o.litA * 0.55)); gr.addColorStop(1, css(o.lit, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, rad * 0.8, 0, TAU); g.fill();
  }
  // 底を平らに
  g.globalCompositeOperation = 'destination-out';
  const fg = g.createLinearGradient(0, base - h * o.soft, 0, base + h * 0.06);
  fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fg; g.fillRect(0, base - h * o.soft, w, h);
  // 底の陰
  g.globalCompositeOperation = 'source-atop';
  const sg = g.createLinearGradient(0, base - h * 0.42, 0, base);
  sg.addColorStop(0, css(o.dark, 0)); sg.addColorStop(1, css(o.dark, o.darkA));
  g.fillStyle = sg; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  return c;
}
function makeCloudSprites() {
  const cu = [], deck = [], scud = [];
  for (let i = 0; i < 5; i++) {
    cu.push(cloudSprite(101 + i * 17, 520, 300, { base: 0.82, nBig: 6 + (i % 3), nSmall: 34, r0: 0.13, r1: 0.26, peak: 1.2 + i * 0.2, lx: 1, soft: 0.05,
      mid: hex('#d6dfe9'), lit: hex('#ffffff'), litA: 1, dark: hex('#8ea2ba'), darkA: 0.6 }));
  }
  for (let i = 0; i < 6; i++) {
    deck.push(cloudSprite(301 + i * 23, 560, 220, { base: 0.9, nBig: 7, nSmall: 30, r0: 0.2, r1: 0.18, peak: 0.6, lx: 0, soft: 0.25,
      mid: hex('#aeb4bb'), lit: hex('#c9cdd2'), litA: 0.8, dark: hex('#858c95'), darkA: 0.55 }));
  }
  for (let i = 0; i < 3; i++) {
    scud.push(cloudSprite(501 + i * 29, 420, 220, { base: 0.86, nBig: 5, nSmall: 26, r0: 0.16, r1: 0.22, peak: 1, lx: 0.3, soft: 0.12,
      mid: hex('#a6acb3'), lit: hex('#d6dade'), litA: 0.95, dark: hex('#727a84'), darkA: 0.65 }));
  }
  return { cu, deck, scud };
}

// ---------- 木 ----------
function branchRec(g, r, x, y, ang, len, w, depth, o, tips) {
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  const w2 = w * o.taper;
  seg(g, x, y, x2, y2, w, w2);
  tips.push([x2, y2, depth]);
  if (depth <= 0 || len < o.minLen) return;
  const n = o.n(depth, r);
  for (let i = 0; i < n; i++) {
    let a = ang + (r() - 0.5) * o.spread + (n > 1 ? (i / (n - 1) - 0.5) * o.fan : 0);
    a += (-Math.PI / 2 - a) * o.up;
    branchRec(g, r, x2, y2, a, len * o.lenK * (0.72 + 0.5 * r()), w2 * (0.62 + 0.25 * r()), depth - 1, o, tips);
  }
}

// 葉のかたまり：小さな葉をたくさん重ねる。下と左は暗く、右上は明るく
function leafMass(g, r, x, y, rad, cDk, cMid, cLt, litK, n, dot) {
  const N = Math.max(n, Math.round(Math.pow(rad / dot, 2) * 0.8));
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = r() * TAU, d = Math.pow(r(), 0.65) * rad;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.85;
    const l = ((px - x) * 0.55 - (py - y) * 0.85) / rad;
    const k = clamp(0.42 + 0.5 * l * (0.45 + 0.55 * litK) + (r() - 0.5) * 0.3, 0, 1);
    pts.push([px, py, k, r()]);
  }
  pts.sort((a, b) => a[2] - b[2]);
  g.fillStyle = css(mixc(cDk, cMid, 0.2), 0.95);
  g.beginPath(); g.ellipse(x - rad * 0.08, y + rad * 0.08, rad * 0.7, rad * 0.6, 0, 0, TAU); g.fill();
  for (const [px, py, k, q] of pts) {
    const col = k < 0.5 ? mixc(cDk, cMid, k * 2) : mixc(cMid, cLt, (k - 0.5) * 2);
    g.fillStyle = css(col);
    const dd = dot * (0.7 + q * 0.7);
    g.beginPath(); g.ellipse(px, py, dd, dd * 0.62, q * 6.28, 0, TAU); g.fill();
  }
}

function paintGinkgo(g, s, seed, bx, by, k, H, Wd) {
  const r = RNG(seed);
  const tc = pal('trunk', s), tl = pal('trunkLt', s);
  const cDk = pal('ginkgoDk', s), cMid = pal('ginkgo', s), cLt = pal('ginkgoLt', s);
  const litK = 0.35 + 0.65 * s;
  const topY = by - H * k;
  const crownBot = by - H * 0.22 * k;
  // 幹
  g.fillStyle = css(tc);
  const pts = [];
  let x = bx, y = by;
  const nSeg = 14;
  for (let i = 0; i <= nSeg; i++) {
    const t = i / nSeg;
    pts.push([bx + Math.sin(t * 5 + seed) * 0.25 * k * t, by - t * H * 0.93 * k, (0.55 * (1 - t) + 0.06) * k]);
  }
  for (let i = 0; i < nSeg; i++) seg(g, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2]);
  // 根元の広がり
  g.beginPath(); g.moveTo(bx - 0.6 * k, by); g.quadraticCurveTo(bx - 0.25 * k, by - 0.3 * k, bx - 0.25 * k, by - 1.2 * k);
  g.lineTo(bx + 0.25 * k, by - 1.2 * k); g.quadraticCurveTo(bx + 0.25 * k, by - 0.3 * k, bx + 0.6 * k, by); g.closePath(); g.fill();
  // 幹の明るい面
  g.fillStyle = css(tl, 0.5 + 0.3 * s);
  for (let i = 0; i < nSeg; i++) seg(g, pts[i][0] + pts[i][2] * 0.22, pts[i][1], pts[i + 1][0] + pts[i + 1][2] * 0.22, pts[i + 1][1], pts[i][2] * 0.35, pts[i + 1][2] * 0.35);
  // 枝
  const tips = [];
  g.fillStyle = css(tc);
  const o = { taper: 0.6, minLen: 0.5 * k, n: (d, r) => (d > 1 ? 2 + (r() < 0.4 ? 1 : 0) : 2), spread: 0.7, fan: 0.6, up: 0.12, lenK: 0.62 };
  let side = 1;
  for (let h = by - H * 0.2 * k; h > topY + 1.2 * k; h -= (0.55 + r() * 0.45) * k) {
    const t = (by - h) / (H * k);
    const hw = Wd / 2 * Math.pow(clamp((1 - t) / 0.8, 0, 1), 0.8) * k;
    const ang = side > 0 ? -0.62 - r() * 0.35 : -Math.PI + 0.62 + r() * 0.35;
    const tx = bx + Math.sin(t * 5 + seed) * 0.25 * k * t;
    branchRec(g, r, tx, h, ang, hw * (0.5 + r() * 0.3), (0.16 * (1 - t) + 0.05) * k, 2, o, tips);
    side = -side;
  }
  // 葉のかたまり：外形（円錐ぎみ）の中を埋める
  const clusters = [];
  for (const t of tips) clusters.push([t[0], t[1], (0.55 + r() * 0.45) * k]);
  for (let i = 0; i < 160; i++) {
    const t = Math.pow(r(), 0.85);
    const yy = crownBot - t * (crownBot - topY);
    const tt = (by - yy) / (H * k);
    const hw = Wd / 2 * Math.pow(clamp((1 - tt) / 0.8, 0, 1), 0.8) * smooth(0.15, 0.32, tt) * k;
    const xx = bx + (r() * 2 - 1) * hw * (0.4 + 0.6 * Math.sqrt(r()));
    clusters.push([xx, yy, (0.5 + r() * 0.6) * k]);
  }
  clusters.sort((a, b) => a[1] - b[1] < 0 ? 1 : -1);
  for (const c of clusters) {
    // 内側・左下は暗く
    const rel = clamp(0.5 + (c[0] - bx) / (Wd * k) * 0.8 - (c[1] - (crownBot + topY) / 2) / ((crownBot - topY)) * 0.4, 0, 1);
    const dk = mixc(cDk, cMid, rel * 0.6), lt = mixc(cMid, cLt, rel * litK);
    leafMass(g, r, c[0], c[1], c[2], dk, mixc(dk, lt, 0.5), lt, litK, 20, 0.12 * k);
  }
  // ふちの1枚1枚
  for (let i = 0; i < 260; i++) {
    const t = r();
    const yy = crownBot - t * (crownBot - topY);
    const tt = (by - yy) / (H * k);
    const hw = Wd / 2 * Math.pow(clamp((1 - tt) / 0.8, 0, 1), 0.8) * smooth(0.15, 0.32, tt) * k;
    const sgn = r() < 0.5 ? -1 : 1;
    const xx = bx + sgn * hw * (0.85 + r() * 0.3);
    g.fillStyle = css(sgn > 0 ? mixc(cMid, cLt, litK * 0.8) : cMid, 0.9);
    ell(g, xx, yy + (r() - 0.5) * k, 0.08 * k, 0.06 * k, r() * 3); g.fill();
  }
}

function paintBroadTree(g, s, seed, bx, by, k, H, Wd, kind) {
  // kind: 'zelkova' 冬のケヤキ（葉はまばら・赤茶） / 'camphor' クスノキ（常緑） / 'sakura' 冬のサクラ（ほぼ葉なし）
  const r = RNG(seed);
  const tc = pal('trunk', s), tl = pal('trunkLt', s);
  const tips = [];
  g.fillStyle = css(tc);
  const trunkH = (kind === 'zelkova' ? 0.22 : kind === 'sakura' ? 0.25 : 0.3) * H * k;
  seg(g, bx, by, bx + 0.1 * k, by - trunkH, (kind === 'camphor' ? 0.75 : 0.6) * k, 0.45 * k);
  const nMain = kind === 'zelkova' ? 5 : kind === 'sakura' ? 4 : 4;
  const o = kind === 'zelkova'
    ? { taper: 0.72, minLen: 0.18 * k, n: (d, r) => 2 + (r() < 0.25 ? 1 : 0), spread: 0.5, fan: 0.55, up: 0.08, lenK: 0.74 }
    : kind === 'sakura'
      ? { taper: 0.7, minLen: 0.2 * k, n: (d, r) => 2, spread: 0.9, fan: 0.6, up: -0.02, lenK: 0.72 }
      : { taper: 0.68, minLen: 0.4 * k, n: (d, r) => 2 + (r() < 0.3 ? 1 : 0), spread: 0.8, fan: 0.7, up: 0.03, lenK: 0.7 };
  const depth = kind === 'zelkova' ? 7 : kind === 'sakura' ? 6 : 4;
  for (let i = 0; i < nMain; i++) {
    const f = i / (nMain - 1) - 0.5;
    const ang = -Math.PI / 2 + f * (kind === 'zelkova' ? 1.1 : 1.5) + (r() - 0.5) * 0.2;
    const len = (H * k - trunkH) * (kind === 'zelkova' ? 0.36 : 0.34) * (0.85 + r() * 0.3);
    branchRec(g, r, bx + 0.1 * k, by - trunkH, ang, len, 0.36 * k, depth, o, tips);
  }
  // 細い枝先のもや
  if (kind !== 'camphor') {
    g.strokeStyle = css(mixc(tc, pal('haze', s), 0.35), 0.35);
    g.lineWidth = 0.035 * k;
    for (const t of tips) {
      if (t[2] > 1) continue;
      for (let j = 0; j < 3; j++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.2;
        g.beginPath(); g.moveTo(t[0], t[1]); g.lineTo(t[0] + Math.cos(a) * 0.45 * k, t[1] + Math.sin(a) * 0.45 * k); g.stroke();
      }
    }
  }
  // 幹の明るい面
  g.fillStyle = css(tl, 0.45 + 0.35 * s);
  seg(g, bx + 0.15 * k, by, bx + 0.22 * k, by - trunkH, 0.2 * k, 0.14 * k);
  // 葉
  if (kind === 'zelkova') {
    const cDk = mixc(pal('zelkova', s), BLACK, 0.3), cMid = pal('zelkova', s), cLt = lighten(pal('zelkova', s), 0.25 + 0.2 * s);
    for (const t of tips) {
      if (t[2] > 2 || r() < 0.35) continue;
      const n = 10 + ((r() * 14) | 0);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 0.55 * k;
        const px = t[0] + Math.cos(a) * d, py = t[1] + Math.sin(a) * d * 0.8;
        const kk = clamp(0.5 + (px - bx) / (Wd * k) * (0.4 + 0.6 * s) + (r() - 0.5) * 0.6, 0, 1);
        g.fillStyle = css(kk < 0.5 ? mixc(cDk, cMid, kk * 2) : mixc(cMid, cLt, (kk - 0.5) * 2), 0.9);
        const dd = (0.05 + r() * 0.05) * k;
        g.beginPath(); g.ellipse(px, py, dd, dd * 0.7, r() * 3, 0, TAU); g.fill();
      }
    }
  } else if (kind === 'camphor') {
    const cDk = darken(pal('evergreen', s), 0.25), cMid = pal('evergreen', s), cLt = pal('evergreenLt', s);
    const cy = by - trunkH - (H * k - trunkH) * 0.45;
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU, d = Math.sqrt(r());
      const xx = bx + Math.cos(a) * d * Wd / 2 * k, yy = cy + Math.sin(a) * d * (H * k - trunkH) * 0.5;
      leafMass(g, r, xx, yy, (0.8 + r() * 0.8) * k, cDk, cMid, cLt, 0.4 + 0.6 * s, 22, 0.16 * k);
    }
  }
}

// 木を1本ずつ別の絵にする（風で揺らすため）
const TREE_DEFS = [
  { kind: 'camphor', X: -24, Z: 38, H: 12, W: 10, seed: 11 },
  { kind: 'sakura', X: -19, Z: 27, H: 7, W: 9, seed: 12 },
  { kind: 'ginkgo', X: -15, Z: 35, H: 12, W: 5, seed: 13 },
  { kind: 'zelkova', X: 24, Z: 34, H: 12, W: 11, seed: 14 },
  { kind: 'ginkgo', X: -7.5, Z: 30, H: 15, W: 7, seed: 15 },
  { kind: 'camphor', X: 33, Z: 42, H: 10, W: 9, seed: 16 },
];
function bakeTree(d, s, scale) {
  const k = F / d.Z;
  const [bx, by] = P(d.X, 0, d.Z);
  const halfW = (d.W * 0.95 + 2) * k, top = by - (d.H * 1.4 + 1) * k;
  return bakeSprite(bx - halfW, top, bx + halfW, by + 0.5 * k, scale, (g) => {
    if (d.kind === 'ginkgo') paintGinkgo(g, s, d.seed, bx, by, k, d.H, d.W);
    else paintBroadTree(g, s, d.seed, bx, by, k, d.H, d.W, d.kind);
  });
}

// ---------- 遠景（家並み・電柱） ----------
const HOUSE_WALLS = ['#d9d0c2', '#e6e3dc', '#c9c7c1', '#e0d6b6', '#b49a80', '#d4c6b8', '#efece6', '#a8a9a6'];
const HOUSE_ROOFS = ['#4b5561', '#5e5149', '#3e4a5a', '#6b6f73', '#7a4e3c'];
function paintHouse(g, r, X, Z, s) {
  const k = F / Z;
  const [x, by] = P(X, 0, Z);
  const wm = 7 + r() * 4, hm = 5.6 + r() * 0.8, rm = 1.8 + r() * 1.2;
  const w = wm * k, h = hm * k, rh = rm * k;
  const haze = pal('haze', s);
  const hz = 0.28 - s * 0.08;
  const wall = mixc(mixc(hex(HOUSE_WALLS[(r() * HOUSE_WALLS.length) | 0]), [150, 150, 150], 0.25 * (1 - s)), haze, hz);
  const roof = mixc(hex(HOUSE_ROOFS[(r() * HOUSE_ROOFS.length) | 0]), haze, hz);
  const x0 = x - w / 2, y0 = by - h;
  // 側面（右から光）
  const sideW = w * 0.18;
  g.fillStyle = css(mixc(wall, s > 0.5 ? WHITE : BLACK, s > 0.5 ? 0.12 * s : 0.12));
  g.fillRect(x0 + w, y0 + rh * 0.15, sideW, h - rh * 0.15);
  g.fillStyle = css(wall); g.fillRect(x0, y0, w, h);
  // 壁の横線（サイディング）
  g.strokeStyle = css(darken(wall, 0.12), 0.25); g.lineWidth = 0.05 * k;
  for (let yy = y0 + 0.3 * k; yy < by; yy += 0.3 * k) { g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + w, yy); g.stroke(); }
  // 屋根
  const gable = r() < 0.5;
  g.fillStyle = css(roof);
  g.beginPath();
  if (gable) { g.moveTo(x0 - 0.4 * k, y0 + 0.2 * k); g.lineTo(x + 0.1 * k, y0 - rh); g.lineTo(x0 + w + 0.4 * k, y0 + 0.2 * k); }
  else { g.moveTo(x0 - 0.4 * k, y0 + 0.2 * k); g.lineTo(x0 + w * 0.2, y0 - rh); g.lineTo(x0 + w * 0.8 + sideW, y0 - rh); g.lineTo(x0 + w + sideW + 0.4 * k, y0 + 0.2 * k); }
  g.closePath(); g.fill();
  // 屋根の右半分は明るく
  g.fillStyle = css(lighten(roof, 0.08 + 0.22 * s), 0.8);
  g.beginPath();
  if (gable) { g.moveTo(x + 0.1 * k, y0 - rh); g.lineTo(x0 + w + 0.4 * k, y0 + 0.2 * k); g.lineTo(x + 0.1 * k, y0 + 0.2 * k); }
  else { g.moveTo(x0 + w * 0.8 + sideW, y0 - rh); g.lineTo(x0 + w + sideW + 0.4 * k, y0 + 0.2 * k); g.lineTo(x0 + w * 0.8, y0 + 0.2 * k); }
  g.closePath(); g.fill();
  // 軒の影
  g.fillStyle = css(BLACK, 0.18 + 0.1 * s); g.fillRect(x0, y0 + 0.2 * k, w, 0.25 * k);
  // 窓
  const glassTop = mixc(pal('skyHz', s), haze, 0.3), glassBot = mixc(hex('#55606c'), haze, hz);
  const rows = [[y0 + 0.9 * k, 1.1 * k], [y0 + h * 0.55, 1.6 * k]];
  for (const [wy, wh] of rows) {
    let wx = x0 + 0.7 * k;
    while (wx < x0 + w - 1.6 * k) {
      const ww = (1.2 + r() * 0.8) * k;
      if (r() < 0.8) {
        g.fillStyle = css(lighten(wall, 0.3)); g.fillRect(wx - 0.08 * k, wy - 0.08 * k, ww + 0.16 * k, wh + 0.16 * k);
        const gg = g.createLinearGradient(0, wy, 0, wy + wh); gg.addColorStop(0, css(glassTop)); gg.addColorStop(1, css(glassBot));
        g.fillStyle = gg; g.fillRect(wx, wy, ww, wh);
        if (r() < 0.5) { g.fillStyle = css(mixc(hex('#eee6d6'), haze, hz), 0.85); g.fillRect(wx, wy, ww * 0.35, wh); }
        g.fillStyle = css(lighten(wall, 0.4)); g.fillRect(wx + ww / 2 - 0.03 * k, wy, 0.06 * k, wh);
      }
      wx += ww + (0.8 + r() * 1.2) * k;
    }
  }
  // ベランダ手すり
  if (r() < 0.55) {
    const vy = y0 + h * 0.5;
    g.fillStyle = css(mixc(hex('#9aa0a5'), haze, hz), 0.9);
    g.fillRect(x0 + w * 0.1, vy - 1.0 * k, w * 0.6, 0.06 * k);
    g.fillRect(x0 + w * 0.1, vy - 0.1 * k, w * 0.6, 0.12 * k);
    for (let bx = x0 + w * 0.1; bx <= x0 + w * 0.7; bx += 0.18 * k) g.fillRect(bx, vy - 1.0 * k, 0.03 * k, 0.9 * k);
  }
  // 室外機
  if (r() < 0.6) {
    const ax = x0 + w * (0.65 + r() * 0.2), ay = by - 0.6 * k;
    g.fillStyle = css(mixc(hex('#d8d8d2'), haze, hz)); g.fillRect(ax, ay, 0.8 * k, 0.6 * k);
    g.strokeStyle = css(mixc(hex('#8d8d88'), haze, hz)); g.lineWidth = 0.04 * k;
    g.beginPath(); g.arc(ax + 0.32 * k, ay + 0.3 * k, 0.2 * k, 0, TAU); g.stroke();
  }
}
function paintApartment(g, r, X, Z, s, floors) {
  const k = F / Z;
  const [x, by] = P(X, 0, Z);
  const wm = 22, hm = floors * 2.9 + 0.6;
  const w = wm * k, h = hm * k;
  const haze = pal('haze', s), hz = 0.36 - s * 0.1;
  const wall = mixc(hex('#e8e4dc'), haze, hz);
  const x0 = x - w / 2, y0 = by - h;
  g.fillStyle = css(mixc(wall, s > 0.5 ? WHITE : BLACK, 0.1)); g.fillRect(x0 + w, y0, w * 0.08, h);
  g.fillStyle = css(wall); g.fillRect(x0, y0, w, h);
  g.fillStyle = css(darken(wall, 0.12)); g.fillRect(x0 - 0.2 * k, y0 - 0.3 * k, w + 0.4 * k, 0.35 * k);
  for (let f = 0; f < floors; f++) {
    const fy = by - (f + 1) * 2.9 * k;
    // 奥の窓（暗い）
    g.fillStyle = css(mixc(hex('#5d6670'), haze, hz)); g.fillRect(x0 + 0.5 * k, fy + 0.5 * k, w - 1 * k, 1.9 * k);
    // 手すり
    g.fillStyle = css(mixc(hex('#d9d6cf'), haze, hz)); g.fillRect(x0, fy + 1.5 * k, w, 1.2 * k);
    g.fillStyle = css(darken(wall, 0.18), 0.7); g.fillRect(x0, fy + 2.6 * k, w, 0.15 * k);
    // 仕切り
    for (let i = 1; i < 6; i++) { g.fillStyle = css(darken(wall, 0.06)); g.fillRect(x0 + w * i / 6 - 0.1 * k, fy + 0.4 * k, 0.2 * k, 2.4 * k); }
    // ふとん・洗濯物
    if (r() < 0.35) { const ux = x0 + w * ((r() * 6) | 0) / 6 + 0.5 * k; g.fillStyle = css(mixc(hex(['#e9d8a8', '#c9d8e8', '#f0c8c8', '#ffffff'][(r() * 4) | 0]), haze, hz)); g.fillRect(ux, fy + 1.35 * k, 1.6 * k, 0.9 * k); }
  }
}
function paintPole(g, X, Z, s) {
  const k = F / Z;
  const [x, by] = P(X, 0, Z);
  const haze = pal('haze', s), hz = 0.22;
  const c = mixc(hex('#8d8a83'), haze, hz);
  g.fillStyle = css(c);
  quad(g, x, by, x, by - 12 * k, 0.36 * k, 0.22 * k);
  g.fillStyle = css(lighten(c, 0.15 + 0.15 * s)); quad(g, x + 0.08 * k, by, x + 0.05 * k, by - 12 * k, 0.1 * k, 0.06 * k);
  g.fillStyle = css(darken(c, 0.25));
  g.fillRect(x - 1.1 * k, by - 11.3 * k, 2.2 * k, 0.12 * k);
  g.fillRect(x - 0.9 * k, by - 10.4 * k, 1.8 * k, 0.1 * k);
  // 変圧器
  g.fillStyle = css(mixc(hex('#9fa2a0'), haze, hz));
  g.fillRect(x + 0.2 * k, by - 9.6 * k, 0.7 * k, 1.2 * k);
  return [x, by - 11.3 * k, k];
}
function paintFar(g, s) {
  const r = RNG(4242);
  // 遠くの木々
  const hazeC = pal('haze', s);
  for (let i = 0; i < 40; i++) {
    const X = -40 + r() * 80, Z = 48 + r() * 20, k = F / Z;
    const [x, by] = P(X, 0, Z);
    const h = (5 + r() * 6) * k;
    const c = mixc(r() < 0.6 ? pal('evergreen', s) : pal('zelkova', s), hazeC, 0.45);
    for (let j = 0; j < 7; j++) {
      g.fillStyle = css(mixc(c, hazeC, r() * 0.15), 0.9);
      ell(g, x + (r() - 0.5) * h * 0.5, by - h * (0.5 + r() * 0.35), h * (0.18 + r() * 0.15), h * (0.18 + r() * 0.12)); g.fill();
    }
  }
  // マンション
  paintApartment(g, r, 13, 70, s, 6);
  paintApartment(g, r, -30, 75, s, 5);
  // 家並み
  const houses = [];
  for (let X = -30; X < 30; X += 9 + r() * 4) houses.push([X, 52 + r() * 8]);
  houses.sort((a, b) => b[1] - a[1]);
  for (const [X, Z] of houses) paintHouse(g, r, X, Z, s);
  // 電柱と電線
  const tops = [];
  for (let X = -36; X <= 36; X += 24) tops.push(paintPole(g, X + 4, 42, s));
  g.strokeStyle = css(darken(hazeC, 0.45), 0.7);
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i], b = tops[i + 1];
    for (let w = 0; w < 3; w++) {
      g.lineWidth = 0.045 * a[2];
      const yA = a[1] + w * 0.9 * a[2], yB = b[1] + w * 0.9 * b[2];
      g.beginPath(); g.moveTo(a[0], yA); g.quadraticCurveTo((a[0] + b[0]) / 2, (yA + yB) / 2 + 0.8 * a[2], b[0], yB); g.stroke();
    }
  }
  // かすみ（遠いほど空の色）
  const hg = g.createLinearGradient(0, 40, 0, 275);
  hg.addColorStop(0, css(pal('skyHz', s), 0));
  hg.addColorStop(0.35, css(pal('skyHz', s), 0.3 - s * 0.1));
  hg.addColorStop(1, css(pal('skyHz', s), 0.12));
  g.fillStyle = hg; g.fillRect(-1300, 40, 2600, 240);
}

// ---------- 地面 ----------
function groundLeaf(g, x, y, sz, rot, flat, col) {
  g.save(); g.translate(x, y); g.scale(1, flat); g.rotate(rot);
  g.fillStyle = col;
  g.beginPath(); g.moveTo(0, sz * 0.15); g.lineTo(-sz * 0.55, -sz * 0.55); g.quadraticCurveTo(0, -sz * 0.95, sz * 0.55, -sz * 0.55); g.closePath(); g.fill();
  g.restore();
}
function paintGround(g, s, grain) {
  const r = RNG(77);
  const y0 = 266, y1 = 840;
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, css(pal('groundFar', s)));
  gr.addColorStop(0.1, css(pal('ground', s)));
  gr.addColorStop(0.3, css(mixc(pal('ground', s), pal('groundNear', s), 0.5)));
  gr.addColorStop(0.6, css(pal('groundNear', s)));
  gr.addColorStop(1, css(darken(pal('groundNear', s), 0.1)));
  g.fillStyle = gr; g.fillRect(-1300, y0, 2600, y1 - y0);
  // 芝生（冬の枯れ芝）の帯：奥のフェンス際
  const lawn = mixc(hex('#a39a6c'), hex('#c8b26a'), s);
  const lg = g.createLinearGradient(0, 268, 0, 282);
  lg.addColorStop(0, css(lawn)); lg.addColorStop(1, css(lawn, 0));
  g.fillStyle = lg; g.fillRect(-1300, 266, 2600, 16);
  // まだら模様
  for (let i = 0; i < 260; i++) {
    const Z = 1.2 + Math.pow(r(), 1.3) * 24, X = (r() * 2 - 1) * 1.7 * Z;
    const [x, y, k] = P(X, 0, Z);
    const rx = (0.4 + r() * 1.4) * k;
    g.fillStyle = css(r() < 0.5 ? darken(pal('ground', s), 0.08) : lighten(pal('ground', s), 0.08), 0.18);
    ell(g, x, y, rx, rx * CAMH / Z * 1.2); g.fill();
  }
  // ざらつき
  g.save(); g.globalAlpha = 0.13; g.globalCompositeOperation = 'overlay';
  g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(-1300, y0, 2600, y1 - y0);
  g.restore();
  // ブランコの下のくぼみ（足でけずれた所）
  const hol = [[0, 5.0, 1.25, 0.4], [0, 6.2, 1.1, 0.35]];
  for (const [X, Z, rxm, rzm] of hol) {
    const [x, y, k] = P(X, 0, Z);
    const ry = CAMH * F * rzm / (Z * Z);
    const wg = g.createRadialGradient(x, y, 0, x, y, rxm * k);
    wg.addColorStop(0, css(pal('worn', s), 0.9)); wg.addColorStop(0.6, css(pal('worn', s), 0.55)); wg.addColorStop(1, css(pal('worn', s), 0));
    g.save(); g.translate(x, y); g.scale(1, ry / (rxm * k)); g.translate(-x, -y);
    g.fillStyle = wg; g.beginPath(); g.arc(x, y, rxm * k, 0, TAU); g.fill();
    g.restore();
    // ふちの盛り上がり（奥側が明るい）
    g.strokeStyle = css(lighten(pal('ground', s), 0.12), 0.35); g.lineWidth = 0.05 * k;
    ell(g, x, y - ry * 0.1, rxm * k * 0.9, ry * 0.9); g.stroke();
  }
  // 小石
  for (let Z = 1.0; Z < 16; Z += 0.12) {
    const k = F / Z, wx = 1350 / k + 1;
    const n = Math.round(wx * 2 * 0.12 * 9);
    for (let i = 0; i < n; i++) {
      const X = CAMX + (r() * 2 - 1) * wx, ZZ = Z + r() * 0.12;
      const [x, y, kk] = P(X, 0, ZZ);
      const rad = (0.004 + Math.pow(r(), 3) * 0.02) * kk;
      if (rad < 0.25) continue;
      const tone = r();
      const base = tone < 0.4 ? hex('#8c8278') : tone < 0.7 ? hex('#b5aa9a') : tone < 0.9 ? hex('#ddd3c4') : hex('#6f655c');
      const c = mixc(mixc(base, pal('ground', s), 0.35), [128, 128, 128], 0.15 * (1 - s));
      const fl = Math.max(0.35, CAMH / ZZ * 1.6);
      g.fillStyle = css(darken(c, 0.35), 0.5); ell(g, x + rad * 0.15, y + rad * fl * 0.35, rad, rad * fl); g.fill();
      g.fillStyle = css(c); ell(g, x, y, rad, rad * fl); g.fill();
      g.fillStyle = css(lighten(c, 0.3), 0.6); ell(g, x + rad * 0.25, y - rad * fl * 0.3, rad * 0.45, rad * fl * 0.4); g.fill();
    }
  }
  // 砂場（左）
  {
    const pts = [[-6.6, 8.2], [-4.2, 8.2], [-4.2, 10.4], [-6.6, 10.4]].map(([X, Z]) => P(X, 0.12, Z));
    g.fillStyle = css(mixc(hex('#e2d6bd'), hex('#f1dfb7'), s));
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    g.strokeStyle = css(mixc(hex('#b7b2a8'), hex('#dcd7cc'), s)); g.lineWidth = 0.15 * F / 9;
    g.stroke();
    // 赤いバケツ
    const [bx, by, bk] = P(-5.1, 0.12, 8.9);
    g.fillStyle = css(mixc(hex('#c4504a'), hex('#ee3d36'), s));
    g.beginPath(); g.moveTo(bx - 0.09 * bk, by - 0.16 * bk); g.lineTo(bx + 0.09 * bk, by - 0.16 * bk); g.lineTo(bx + 0.07 * bk, by); g.lineTo(bx - 0.07 * bk, by); g.closePath(); g.fill();
    g.fillStyle = css(mixc(hex('#8e3531'), hex('#b02822'), s)); ell(g, bx, by - 0.16 * bk, 0.09 * bk, 0.025 * bk); g.fill();
  }
  // 落ち葉（イチョウ多め）
  for (let i = 0; i < 1100; i++) {
    const Z = 1.1 + Math.pow(r(), 1.6) * 24;
    const X = CAMX + (r() * 2 - 1) * (1350 * Z / F);
    // ブランコの真下は少なめ
    if (Math.abs(Z - 5) < 0.5 && Math.abs(X) < 1.3 && r() < 0.85) continue;
    if (Math.abs(Z - 6.2) < 0.45 && Math.abs(X) < 1.1 && r() < 0.8) continue;
    const [x, y, k] = P(X, 0, Z);
    const sz = (0.05 + r() * 0.03) * k;
    if (sz < 0.3) continue;
    const isG = r() < 0.78;
    let c = isG ? mixc(pal('ginkgo', s), pal('ginkgoLt', s), r() * 0.6) : mixc(pal('zelkova', s), hex('#7a5a3a'), r() * 0.5);
    if (r() < 0.2) c = mixc(c, hex('#9a7a3a'), 0.4);
    groundLeaf(g, x, y, sz, r() * TAU, Math.max(0.25, CAMH / Z * 1.4), css(c, 0.95));
  }
  // 手前の枯れ草
  for (let i = 0; i < 180; i++) {
    const Z = 1.0 + r() * 1.6, sideX = (r() < 0.5 ? -1 : 1);
    const X = CAMX + sideX * (1.8 + r() * 2.8) * Z / 2;
    const [x, y, k] = P(X, 0, Z);
    const c = mixc(mixc(hex('#8a8052'), hex('#b8a866'), r()), [120, 120, 110], 0.25 * (1 - s));
    g.strokeStyle = css(c, 0.9); g.lineWidth = 0.008 * k;
    for (let j = 0; j < 5; j++) {
      const hh = (0.05 + r() * 0.08) * k, lean = (r() - 0.3) * 0.5 * hh;
      g.beginPath(); g.moveTo(x + (r() - 0.5) * 0.04 * k, y); g.quadraticCurveTo(x + lean * 0.4, y - hh * 0.6, x + lean, y - hh); g.stroke();
    }
  }
  // 足あと
  for (let i = 0; i < 14; i++) {
    const Z = 4.3 + r() * 2.4, X = (r() * 2 - 1) * 1.8;
    const [x, y, k] = P(X, 0, Z);
    g.fillStyle = css(darken(pal('ground', s), 0.15), 0.35);
    ell(g, x, y, 0.08 * k, 0.08 * k * CAMH / Z * 1.3); g.fill();
    ell(g, x + 0.13 * k, y, 0.05 * k, 0.05 * k * CAMH / Z * 1.3); g.fill();
  }
  // 影（晴れのときだけ）と、物の下の暗がり
  paintStaticShadows(g, s);
}

// ブランコの柱・柵などの静止物の3D形状（影と本体で共通）
const FRAME = { Zn: 4.3, Zf: 7.1, top: 2.62, foot: 1.35, pipe: 0.08, beam: 0.09 };
const SAFE = { X: 3.0, Z0: 3.0, Z1: 7.9, h: 0.6 };
function paintStaticShadows(g, s) {
  // 足元の暗がり（両方）
  const ao = [[FRAME.foot, FRAME.Zn], [-FRAME.foot, FRAME.Zn], [FRAME.foot, FRAME.Zf], [-FRAME.foot, FRAME.Zf]];
  for (const [X, Z] of ao) {
    const [x, y, k] = P(X, 0, Z);
    const gg = g.createRadialGradient(x, y, 0, x, y, 0.3 * k);
    gg.addColorStop(0, 'rgba(40,30,25,0.35)'); gg.addColorStop(1, 'rgba(40,30,25,0)');
    g.save(); g.translate(x, y); g.scale(1, CAMH / Z * 1.4); g.translate(-x, -y); g.fillStyle = gg; g.beginPath(); g.arc(x, y, 0.3 * k, 0, TAU); g.fill(); g.restore();
  }
  if (s <= 0) return;
  g.fillStyle = css(pal('shadow', s), 0.42 * s);
  // ブランコの柱
  for (const Z of [FRAME.Zn, FRAME.Zf]) {
    shadowLine(g, [0, FRAME.top, Z], [FRAME.foot, 0, Z], FRAME.pipe);
    shadowLine(g, [0, FRAME.top, Z], [-FRAME.foot, 0, Z], FRAME.pipe);
  }
  shadowLine(g, [0, FRAME.top, FRAME.Zn], [0, FRAME.top, FRAME.Zf], FRAME.beam);
  // 安全柵
  for (const sx of [-1, 1]) {
    shadowLine(g, [sx * SAFE.X, SAFE.h, SAFE.Z0], [sx * SAFE.X, SAFE.h, SAFE.Z1], 0.05);
    shadowLine(g, [sx * SAFE.X, SAFE.h * 0.5, SAFE.Z0], [sx * SAFE.X, SAFE.h * 0.5, SAFE.Z1], 0.04);
    for (let Z = SAFE.Z0; Z <= SAFE.Z1 + 0.01; Z += 1.225) shadowLine(g, [sx * SAFE.X, 0, Z], [sx * SAFE.X, SAFE.h, Z], 0.05);
  }
  // すべり台・ベンチ・ジャングルジム・街灯
  shadowLine(g, [-6.2, 0, 13], [-6.2, 1.6, 13], 0.5);
  shadowLine(g, [-6.0, 1.6, 13], [-3.6, 0.2, 13], 0.5);
  shadowLine(g, [4.2, 0.42, 11], [5.8, 0.42, 11], 0.45);
  shadowLine(g, [2.6, 0, 14], [2.6, 3.8, 14], 0.12);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) shadowLine(g, [6 + i * 0.9, 0, 17.5 + j * 0.9], [6 + i * 0.9, 2.1, 17.5 + j * 0.9], 0.05);
}

// ---------- 公園の奥（フェンス・植え込み・遊具） ----------
function pipe3(g, A, B, wm, c, cl, lx) {
  const pa = P(A[0], A[1], A[2]), pb = P(B[0], B[1], B[2]);
  const w1 = wm * pa[2], w2 = wm * pb[2];
  const dx = pb[0] - pa[0], dy = pb[1] - pa[1], l = Math.hypot(dx, dy) || 1e-3;
  const nx = -dy / l, ny = dx / l, side = (nx * lx - ny * 0.6) >= 0 ? 1 : -1;
  const mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2, rr = (w1 + w2) / 4;
  const gr = g.createLinearGradient(mx - nx * rr * side, my - ny * rr * side, mx + nx * rr * side, my + ny * rr * side);
  gr.addColorStop(0, css(darken(c, 0.3))); gr.addColorStop(0.5, css(c)); gr.addColorStop(0.82, css(cl)); gr.addColorStop(1, css(c));
  g.fillStyle = gr;
  quad(g, pa[0], pa[1], pb[0], pb[1], w1, w2);
}
function paintBack(g, s) {
  const r = RNG(909);
  const haze = pal('haze', s);
  // メッシュフェンス（Z=26）
  {
    const Z = 26, k = F / Z, gy = groundY(Z), top = gy - 1.8 * k;
    const fc = mixc(mixc(hex('#3d6b4a'), hex('#2f7a4a'), s), haze, 0.35);
    g.fillStyle = css(fc, 0.22); g.fillRect(-1300, top, 2600, gy - top);
    g.strokeStyle = css(fc, 0.35); g.lineWidth = 0.025 * k;
    const step = 0.22 * k;
    for (let x = -1300; x < 1300; x += step) {
      g.beginPath(); g.moveTo(x, top); g.lineTo(x + (gy - top), gy); g.stroke();
      g.beginPath(); g.moveTo(x, top); g.lineTo(x - (gy - top), gy); g.stroke();
    }
    g.fillStyle = css(darken(fc, 0.2)); g.fillRect(-1300, top - 0.04 * k, 2600, 0.07 * k);
    for (let X = -60; X < 60; X += 2.5) { const [x] = P(X, 0, Z); g.fillRect(x - 0.03 * k, top, 0.06 * k, gy - top); }
  }
  // 植え込み（ツツジ）Z=25
  {
    const Z = 25, k = F / Z, gy = groundY(Z);
    const cDk = darken(pal('hedge', s), 0.3), cMid = pal('hedge', s), cLt = lighten(pal('hedge', s), 0.15 + 0.15 * s);
    for (let X = -55; X < 55; X += 0.7 + r() * 0.5) {
      const [x] = P(X, 0, Z);
      const h = (0.7 + r() * 0.35) * k;
      leafMass(g, r, x, gy - h * 0.55, h * 0.62, cDk, cMid, cLt, 0.3 + 0.7 * s, 18, 0.07 * k);
    }
    g.fillStyle = css(darken(cDk, 0.2), 0.6); g.fillRect(-1300, gy - 0.12 * k, 2600, 0.14 * k);
  }
  // 街灯（Z=14）
  {
    const Z = 14, k = F / Z;
    const c = mixc(hex('#6f7a7e'), hex('#7d8a90'), s), cl = lighten(c, 0.2 + 0.3 * s);
    pipe3(g, [2.6, 0, Z], [2.6, 3.8, Z], 0.12, c, cl, 1);
    const [x, y] = P(2.6, 3.9, Z);
    g.fillStyle = css(c); ell(g, x, y, 0.32 * k, 0.12 * k); g.fill();
    g.fillStyle = css(mixc(hex('#e9e6dc'), hex('#ffffff'), s), 0.95); ell(g, x, y + 0.08 * k, 0.24 * k, 0.07 * k); g.fill();
  }
  // ジャングルジム（Z=17.5〜19.3）
  {
    const cols = [hex('#d9463c'), hex('#2f7fd0'), hex('#f2c12e'), hex('#3aa156')];
    const lt = (c) => lighten(c, 0.25 + 0.25 * s);
    const dim = (c) => mixc(mixc(c, [128, 128, 128], 0.35 * (1 - s)), haze, 0.2);
    const xs = [6, 6.9, 7.8], zs = [19.3, 18.4, 17.5], ys = [0, 0.7, 1.4, 2.1];
    let ci = 0;
    for (const Z of zs) {
      for (const X of xs) { const c = dim(cols[ci++ % 4]); pipe3(g, [X, 0, Z], [X, 2.1, Z], 0.05, c, lt(c), 1); }
      for (const Y of ys.slice(1)) { const c = dim(cols[ci++ % 4]); pipe3(g, [xs[0], Y, Z], [xs[2], Y, Z], 0.045, c, lt(c), 1); }
      if (Z !== zs[zs.length - 1]) for (const X of xs) for (const Y of ys.slice(1)) { const c = dim(cols[ci++ % 4]); pipe3(g, [X, Y, Z], [X, Y, Z - 0.9], 0.04, c, lt(c), 1); }
    }
  }
  // すべり台（Z=13）
  {
    const Z = 13, k = F / Z;
    const metal = mixc(hex('#a4aaae'), hex('#cfd6dc'), s), mlt = mixc(hex('#c8cdd0'), hex('#ffffff'), s);
    const red = mixc(mixc(hex('#c9554c'), hex('#e8463b'), s), haze, 0.1);
    // はしご
    pipe3(g, [-7.0, 0, Z + 0.25], [-6.4, 1.6, Z + 0.25], 0.06, red, lighten(red, 0.3), 1);
    for (let i = 1; i < 6; i++) { const t = i / 6; pipe3(g, [-7.0 + 0.6 * t, 1.6 * t, Z + 0.25], [-7.0 + 0.6 * t, 1.6 * t, Z - 0.25], 0.035, metal, mlt, 1); }
    pipe3(g, [-7.0, 0, Z - 0.25], [-6.4, 1.6, Z - 0.25], 0.06, red, lighten(red, 0.3), 1);
    // 踊り場
    const pl = [[-6.4, 1.6, Z - 0.35], [-5.8, 1.6, Z - 0.35], [-5.8, 1.6, Z + 0.35], [-6.4, 1.6, Z + 0.35]].map((p) => P(...p));
    g.fillStyle = css(darken(red, 0.1)); g.beginPath(); pl.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    pipe3(g, [-6.4, 1.6, Z - 0.3], [-6.4, 2.4, Z - 0.3], 0.05, red, lighten(red, 0.3), 1);
    pipe3(g, [-5.8, 1.6, Z - 0.3], [-5.8, 2.4, Z - 0.3], 0.05, red, lighten(red, 0.3), 1);
    pipe3(g, [-6.4, 2.4, Z - 0.3], [-5.8, 2.4, Z - 0.3], 0.05, red, lighten(red, 0.3), 1);
    pipe3(g, [-5.9, 0, Z], [-5.9, 1.6, Z], 0.08, red, lighten(red, 0.3), 1);
    // すべる面（ステンレス）
    const a = P(-5.8, 1.6, Z), b = P(-3.5, 0.25, Z), c2 = P(-3.1, 0.22, Z);
    const sg = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    sg.addColorStop(0, css(metal)); sg.addColorStop(0.5, css(mlt)); sg.addColorStop(1, css(metal));
    g.fillStyle = sg;
    g.beginPath(); g.moveTo(a[0], a[1] - 0.12 * k); g.quadraticCurveTo(b[0] - 0.6 * k, b[1] - 0.2 * k, c2[0], c2[1] - 0.12 * k);
    g.lineTo(c2[0], c2[1] + 0.06 * k); g.quadraticCurveTo(b[0] - 0.6 * k, b[1] + 0.05 * k, a[0], a[1] + 0.1 * k); g.closePath(); g.fill();
    g.fillStyle = css(red); g.beginPath(); g.moveTo(a[0], a[1] - 0.2 * k); g.quadraticCurveTo(b[0] - 0.6 * k, b[1] - 0.32 * k, c2[0], c2[1] - 0.18 * k);
    g.lineTo(c2[0], c2[1] - 0.1 * k); g.quadraticCurveTo(b[0] - 0.6 * k, b[1] - 0.22 * k, a[0], a[1] - 0.1 * k); g.closePath(); g.fill();
    pipe3(g, [-3.6, 0, Z], [-3.6, 0.25, Z], 0.06, red, lighten(red, 0.3), 1);
  }
  // ベンチ（Z=11）
  {
    const Z = 11, k = F / Z;
    const wood = mixc(hex('#8a6a4c'), hex('#b07a46'), s), wl = lighten(wood, 0.15 + 0.15 * s);
    const leg = mixc(hex('#4a4f55'), hex('#3c4652'), s);
    for (const X of [4.3, 5.7]) { pipe3(g, [X, 0, Z], [X, 0.42, Z], 0.06, leg, lighten(leg, 0.3), 1); pipe3(g, [X, 0.42, Z + 0.2], [X, 0.85, Z + 0.25], 0.05, leg, lighten(leg, 0.3), 1); }
    for (let i = 0; i < 3; i++) { const [x1, y1] = P(4.1, 0.42, Z - 0.15 + i * 0.12), [x2] = P(5.9, 0.42, Z); g.fillStyle = css(i === 0 ? wl : wood); g.fillRect(x1, y1 - 0.05 * k - i * 0.02 * k, x2 - x1, 0.05 * k); }
    for (let i = 0; i < 2; i++) { const [x1, y1] = P(4.1, 0.62 + i * 0.16, Z + 0.24), [x2] = P(5.9, 0.62, Z + 0.24); g.fillStyle = css(wood); g.fillRect(x1, y1 - 0.05 * k, x2 - x1, 0.09 * k); g.fillStyle = css(wl, 0.6); g.fillRect(x1, y1 - 0.05 * k, x2 - x1, 0.025 * k); }
  }
}

// ---------- まとめて焼く ----------
function bakeAll() {
  const grain = makeGrain(256, 7, 60, 200);
  const B = { far: [], back: [], ground: [], trees: [] };
  for (const s of [0, 1]) {
    B.far.push(bakeLayer(-1300, -40, 1300, 280, 1.1, (g) => paintFar(g, s)));
    B.back.push(bakeLayer(-1300, 120, 1300, 300, 1.6, (g) => paintBack(g, s)));
    B.ground.push(bakeLayer(-1300, 262, 1300, 840, 1.6, (g) => paintGround(g, s, grain)));
  }
  for (const d of TREE_DEFS) {
    const t = { d, spr: [bakeTree(d, 0, 1.4), bakeTree(d, 1, 1.4)] };
    const [bx, by] = P(d.X, 0, d.Z);
    t.bx = bx; t.by = by; t.k = F / d.Z;
    B.trees.push(t);
  }
  B.clouds = makeCloudSprites();
  return B;
}
