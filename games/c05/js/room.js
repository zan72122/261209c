'use strict';
// ============ 光の状態 ============
const LS = { open: 0, tod: 0, warm: 0, warmT: 0, cloud: 1, cloudT: -1, cloudNext: 22, bloom: 0, curKick: 0 };
const SUN = { L: [0, 1, 1], lxly: 0, lzly: 1, col: [255, 243, 222], I: 0.6, amb: [1, 1, 1] };
const G = { t: 0, phase: 'intro', introT: 0, revealT: -1, endT: -1, idle: 0, placed: 0, total: 12, lastPlaced: null, lastPlacedT: -10, flags: {} };

function computeLight() {
  const td = LS.tod;
  const drift = Math.sin(G.t * 0.004) * 3;
  const el = lerp(40 + drift * 0.4, 21, td) * DEG, az = lerp(-24 + drift, 12, td) * DEG;
  const L = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  SUN.L = L; SUN.lxly = L[0] / L[1]; SUN.lzly = L[2] / L[1];
  SUN.col = mix([255, 244, 224], [255, 128, 46], sstep(0, 1, td));
  SUN.I = lerp(0.6, 0.78, td) * lerp(LS.cloud, 1, td);
  const dim = [0.42, 0.47, 0.6];
  const day = mix([0.95, 0.97, 1.0], [1.0, 0.975, 0.93], LS.warm);
  let a = mix(dim, day, LS.open);
  a = mix(a, [1.0, 0.76, 0.56], td);
  SUN.amb = a;
}

// 窓・カーテンの開き具合
function curtainEdges() {
  const o = LS.open;
  return { l: [CR0, lerp(CM - 12, CR0 + 150, o)], r: [lerp(CM + 12, CR1 - 150, o), CR1] };
}
function apertures() {
  const e = curtainEdges(), ax0 = Math.max(GX0, e.l[1]), ax1 = Math.min(GX1, e.r[0]), out = [];
  for (const p of PANES) { const a = Math.max(p[0], ax0), b = Math.min(p[1], ax1); if (b - a > 1) out.push([a, b]); }
  return out;
}

// ============ 部屋の背景（焼き付け） ============
let bg = null;
function bakeBG() {
  bg = mkCanvas(cv.width, cv.height); const g = bg.getContext('2d'); stageT(g);
  const pat = {}; makePatterns(g, pat);
  const ZN = 70;
  // 天井
  const ceil = [P(-RHW, CEIL, ZB), P(RHW, CEIL, ZB), P(RHW, CEIL, ZN), P(-RHW, CEIL, ZN)];
  const cy = P(0, CEIL, ZB)[1];
  fillP(g, ceil, lg(g, 0, cy, 0, cy - 400, [[0, '#d6d2ca'], [1, '#ebe9e3']]));
  // 左右の壁
  const lw = [P(-RHW, 0, ZB), P(-RHW, CEIL, ZB), P(-RHW, CEIL, ZN), P(-RHW, 0, ZN)];
  const rw = [P(RHW, 0, ZB), P(RHW, CEIL, ZB), P(RHW, CEIL, ZN), P(RHW, 0, ZN)];
  const lx = P(-RHW, 0, ZB)[0], rx = P(RHW, 0, ZB)[0];
  fillP(g, lw, lg(g, lx, 0, lx - 500, 0, [[0, '#d5cfc5'], [1, '#e2ddd3']])); texP(g, lw, pat.paper, 0.5);
  fillP(g, rw, lg(g, rx, 0, rx + 500, 0, [[0, '#d9d3c9'], [1, '#e6e1d8']])); texP(g, rw, pat.paper, 0.5);
  // 奥の壁
  const bw = [P(-RHW, CEIL, ZB), P(RHW, CEIL, ZB), P(RHW, 0, ZB), P(-RHW, 0, ZB)];
  const by0 = bw[0][1], by1 = bw[2][1];
  fillP(g, bw, lg(g, 0, by0, 0, by1, [[0, '#dbd6cd'], [0.3, '#eae6de'], [1, '#e2ddd4']])); texP(g, bw, pat.paper, 0.55);
  // 角の陰
  const bx0 = bw[0][0], bx1 = bw[1][0];
  g.fillStyle = lg(g, bx0, 0, bx0 + 40, 0, [[0, 'rgba(60,45,30,0.16)'], [1, 'rgba(60,45,30,0)']]); g.fillRect(bx0, by0, 40, by1 - by0);
  g.fillStyle = lg(g, bx1, 0, bx1 - 40, 0, [[0, 'rgba(60,45,30,0.16)'], [1, 'rgba(60,45,30,0)']]); g.fillRect(bx1 - 40, by0, 40, by1 - by0);
  g.fillStyle = lg(g, 0, by0, 0, by0 + 30, [[0, 'rgba(60,45,30,0.14)'], [1, 'rgba(60,45,30,0)']]); g.fillRect(bx0, by0, bx1 - bx0, 30);
  g.fillStyle = lg(g, bx0, 0, bx0 - 50, 0, [[0, 'rgba(60,45,30,0.14)'], [1, 'rgba(60,45,30,0)']]); g.fillRect(bx0 - 50, -2000, 50, 4000);
  g.fillStyle = lg(g, bx1, 0, bx1 + 50, 0, [[0, 'rgba(60,45,30,0.14)'], [1, 'rgba(60,45,30,0)']]); g.fillRect(bx1, -2000, 50, 4000);

  // 床（フローリング）
  const zFront = Math.max(420, floorZ(VIS.y1 + 40));
  const fl = [P(-RHW, 0, ZB), P(RHW, 0, ZB), P(RHW, 0, zFront), P(-RHW, 0, zFront)];
  fillP(g, fl, '#a87b52');
  const r = rng(42), PW = 48, base = [182, 137, 92];
  for (let x = -RHW; x < RHW; x += PW) {
    let zA = ZB, first = true;
    while (zA > zFront) {
      const len = first ? 150 + r() * 700 : 620 + r() * 520; first = false;
      const zB2 = Math.max(zFront, zA - len);
      const tone = mul(base, 0.86 + r() * 0.22); tone[0] += r() * 8; tone[2] -= r() * 8;
      const q = [P(x, 0, zA), P(x + PW, 0, zA), P(x + PW, 0, zB2), P(x, 0, zB2)];
      fillP(g, q, rgb(tone));
      g.lineWidth = 0.7;
      for (let k = 0; k < 3; k++) {
        const xg = x + 6 + r() * (PW - 12), a = P(xg, 0, zA), b = P(xg + (r() - 0.5) * 8, 0, zB2);
        g.strokeStyle = `rgba(80,48,22,${0.06 + r() * 0.08})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
      if (r() < 0.35) { // 節
        const kz = lerp(zA, zB2, 0.2 + r() * 0.6), kx = x + 10 + r() * (PW - 20), kp = P(kx, 0, kz), s = F / kz;
        ell(g, kp[0], kp[1], 5 * s, 2 * s, 0, 'rgba(90,55,25,0.25)');
      }
      const e0 = P(x, 0, zB2), e1 = P(x + PW, 0, zB2);
      g.strokeStyle = 'rgba(55,32,14,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(e0[0], e0[1]); g.lineTo(e1[0], e1[1]); g.stroke();
      zA = zB2;
    }
    const s0 = P(x, 0, ZB), s1 = P(x, 0, zFront);
    g.strokeStyle = 'rgba(55,32,14,0.3)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(s1[0], s1[1]); g.stroke();
  }
  texP(g, fl, pat.wood, 0.25);
  const fy0 = P(0, 0, ZB)[1], fy1 = P(0, 0, zFront)[1];
  path(g, fl); g.fillStyle = lg(g, 0, fy0, 0, Math.min(fy1, 1400), [[0, 'rgba(255,240,220,0.12)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(30,15,5,0.16)']]); g.fill();
  g.fillStyle = lg(g, 0, fy0, 0, fy0 + 22, [[0, 'rgba(40,25,10,0.28)'], [1, 'rgba(40,25,10,0)']]); g.fillRect(bx0 - 3000, fy0, 7000, 22);
  // 幅木
  fillP(g, [P(-RHW, 30, ZB - 1), P(RHW, 30, ZB - 1), P(RHW, 0, ZB - 1), P(-RHW, 0, ZB - 1)], '#efebe4');
  let a = P(-RHW, 30, ZB - 1), b = P(RHW, 30, ZB - 1);
  g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  for (const sx of [-1, 1]) {
    const X = sx * RHW;
    fillP(g, [P(X, 0, ZB), P(X, 30, ZB), P(X, 30, ZN + 300), P(X, 0, ZN + 300)], '#e6e1d9');
  }
  // コンセント
  { const p = P(560, 115, ZB), s = SW; g.fillStyle = '#f4f2ee'; g.fillRect(p[0] - 17 * s, p[1] - 25 * s, 34 * s, 50 * s);
    g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 0.8; g.strokeRect(p[0] - 17 * s, p[1] - 25 * s, 34 * s, 50 * s);
    g.fillStyle = '#8b877f'; for (const dy of [-10, 10]) { g.fillRect(p[0] - 7 * s, p[1] + dy * s - 3 * s, 2.5 * s, 6 * s); g.fillRect(p[0] + 4.5 * s, p[1] + dy * s - 3 * s, 2.5 * s, 6 * s); } }
  // 右の壁のドア
  { const X = RHW - 1, z0 = 2330, z1 = 2690;
    fillP(g, [P(X, 0, z0 - 26), P(X, 846, z0 - 26), P(X, 846, z1 + 26), P(X, 0, z1 + 26)], '#ddd6ca');
    fillP(g, [P(X, 0, z0), P(X, 820, z0), P(X, 820, z1), P(X, 0, z1)], '#ebe5da');
    const pz = [[z0 + 40, z1 - 40, 470, 780], [z0 + 40, z1 - 40, 90, 420]];
    for (const q of pz) { const pp = [P(X, q[3], q[0]), P(X, q[3], q[1]), P(X, q[2], q[1]), P(X, q[2], q[0])]; g.strokeStyle = 'rgba(120,105,85,0.35)'; g.lineWidth = 1.2; path(g, pp); g.stroke(); }
    const hp = P(X, 420, z0 + 50), hp2 = P(X, 420, z0 + 110);
    g.strokeStyle = '#8f8a83'; g.lineWidth = 4 * F / z0; g.lineCap = 'round'; g.beginPath(); g.moveTo(hp[0], hp[1]); g.lineTo(hp2[0], hp2[1]); g.stroke(); }
  // 左の壁のエアコン
  { const x0 = -RHW, x1 = -RHW + 95, z0 = 2380, z1 = 2700, h0 = 790, h1 = 899;
    fillP(g, [P(x1, h1, z0), P(x1, h1, z1), P(x1, h0, z1), P(x1, h0, z0)], '#f1f0ec');
    fillP(g, [P(x0, h1, z0), P(x1, h1, z0), P(x1, h0, z0), P(x0, h0, z0)], '#e1dfd9');
    const a1 = P(x1, h0 + 22, z0 + 10), a2 = P(x1, h0 + 22, z1 - 10);
    g.strokeStyle = 'rgba(90,90,90,0.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a1[0], a1[1]); g.lineTo(a2[0], a2[1]); g.stroke(); }

  // 窓まわり
  fillP(g, [P(WX0, WH1, ZB), P(WX0, WH1, ZB + WD), P(WX0, WH0, ZB + WD), P(WX0, WH0, ZB)], '#cdc6bb');
  const ZG = ZB + WD;
  const rect = (x0, x1, h0, h1, col) => fillP(g, [P(x0, h1, ZG), P(x1, h1, ZG), P(x1, h0, ZG), P(x0, h0, ZG)], col);
  rect(WX0, WX1, WH0, WH1, '#a9a8a3');
  rect(-422, WX1 - 8, WH0 + 8, WH1 - 8, '#b3b2ad'); // 右の障子（奥）
  rect(WX0 + 8, -378, WH0 + 8, WH1 - 8, '#c4c3be'); // 左の障子（手前）
  g.globalCompositeOperation = 'destination-out';
  rect(GX0, -400, GH0, GH1, '#000'); rect(-378, GX1, GH0, GH1, '#000');
  g.globalCompositeOperation = 'source-over';
  rect(-422, -400, GH0, GH1, 'rgba(150,150,146,0.9)'); // ガラス越しの奥の框
  // 框のハイライト
  { const p0 = P(WX0 + 8, WH1 - 8, ZG), p1 = P(-378, WH1 - 8, ZG); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
  // クレセント錠
  { const p = P(-389, 575, ZG), s = F / ZG; g.fillStyle = '#d8d6d0'; g.fillRect(p[0] - 6 * s, p[1] - 14 * s, 12 * s, 28 * s); ell(g, p[0] + 2 * s, p[1] - 8 * s, 9 * s, 5 * s, 0.4, '#bdbbb5'); }
  // 窓台
  const sTop = [P(SILL_X0, SILL_H, ZB), P(SILL_X1, SILL_H, ZB), P(SILL_X1, SILL_H, SILL_Z0), P(SILL_X0, SILL_H, SILL_Z0)];
  const sIn = [P(WX0, SILL_H, ZG), P(WX1, SILL_H, ZG), P(WX1, SILL_H, ZB), P(WX0, SILL_H, ZB)];
  fillP(g, sIn, '#cfb08a'); fillP(g, sTop, '#d6b791'); texP(g, sTop, pat.wood, 0.45); texP(g, sIn, pat.wood, 0.45);
  const sF = [P(SILL_X0, SILL_H, SILL_Z0), P(SILL_X1, SILL_H, SILL_Z0), P(SILL_X1, SILL_H - 26, SILL_Z0), P(SILL_X0, SILL_H - 26, SILL_Z0)];
  fillP(g, sF, '#b18e69');
  fillP(g, [P(SILL_X1, SILL_H, SILL_Z0), P(SILL_X1, SILL_H, ZB), P(SILL_X1, SILL_H - 26, ZB), P(SILL_X1, SILL_H - 26, SILL_Z0)], '#a38160');
  { const y = sF[2][1]; g.fillStyle = lg(g, 0, y, 0, y + 18, [[0, 'rgba(50,35,20,0.25)'], [1, 'rgba(50,35,20,0)']]); g.fillRect(sF[3][0], y, sF[2][0] - sF[3][0], 18); }
  { const p0 = sTop[3], p1 = sTop[2]; g.strokeStyle = 'rgba(255,240,215,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
  // カーテンレール
  { const s = F / CUR_Z, a1 = P(CR0 - 50, ROD_H, CUR_Z), a2 = P(CR1 + 50, ROD_H, CUR_Z);
    for (const bx of [CR0 - 20, CR1 + 20]) { const p = P(bx, ROD_H, CUR_Z); g.fillStyle = '#7a5c40'; g.fillRect(p[0] - 4 * s, p[1] - 22 * s, 8 * s, 22 * s); }
    g.fillStyle = lg(g, 0, a1[1] - 9 * s, 0, a1[1] + 9 * s, [[0, '#b08a63'], [0.4, '#8a6847'], [1, '#5f4630']]);
    g.fillRect(a1[0], a1[1] - 8 * s, a2[0] - a1[0], 16 * s);
    for (const p of [a1, a2]) { ell(g, p[0], p[1], 14 * s, 14 * s, 0, rg(g, p[0] - 4 * s, p[1] - 4 * s, 1, 14 * s, [[0, '#c39d75'], [1, '#6a4e35']])); } }
}

// ============ 窓の外 ============
const CLOUDS = []; { const r = rng(7); for (let i = 0; i < 5; i++) CLOUDS.push({ x: r() * 1.5 - 0.25, y: 0.06 + r() * 0.32, s: 0.45 + r() * 0.55, v: 0.004 + r() * 0.005, b: Array.from({ length: 7 }, () => [r() - 0.5, r() * 0.3 - 0.12, 0.16 + r() * 0.18]) }); }
const TOWN = (() => {
  const r = rng(123), T = { mtn: [], bld: [], house: [], tree: [] };
  for (let i = 0; i <= 14; i++) T.mtn.push([i / 14, 0.6 + r() * 0.04 - Math.sin(i / 14 * Math.PI * 1.3 + 0.4) * 0.07]);
  let u = -0.03; while (u < 1.03) { const w = 0.05 + r() * 0.09; T.bld.push({ u, w, h: 0.06 + r() * 0.18, seed: (r() * 1e6) | 0 }); u += w + r() * 0.025; }
  u = -0.08; while (u < 1.05) { const w = 0.13 + r() * 0.08; T.house.push({ u, w, h: 0.07 + r() * 0.04, roof: 0.05 + r() * 0.03, base: 0.93 + r() * 0.05, c: r() }); u += w + 0.015 + r() * 0.03; }
  for (let i = 0; i < 7; i++) T.tree.push({ u: r(), v: 0.82 + r() * 0.08, r: 0.035 + r() * 0.035 });
  return T;
})();
const BIRDS = []; let birdNext = 6, sparrow = { on: 0, t: 0, u: 0.4, next: 18 };

function drawOutside(c, dt) {
  const a = P(WX0, WH1, ZB + WD), b = P(WX1, WH0, ZB + WD);
  const x0 = a[0], y0 = a[1], w = b[0] - a[0], h = b[1] - a[1], td = LS.tod, t = G.t;
  const U = (u, v) => [x0 + u * w, y0 + v * h];
  c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
  c.fillStyle = lg(c, 0, y0, 0, y0 + h, [[0, rgb(mix([96, 152, 210], [72, 82, 148], td))], [0.55, rgb(mix([160, 200, 232], [236, 140, 104], td))], [0.8, rgb(mix([206, 226, 240], [255, 196, 128], td))]]);
  c.fillRect(x0, y0, w, h);
  // 夕日
  if (td > 0.01) {
    const sx = x0 + w * 0.72, sy = lerp(y0 - 50, y0 + h * 0.5, easeOut(td)) + Math.sin(t * 0.05) * 2;
    c.fillStyle = rg(c, sx, sy, 2, w * 0.7, [[0, `rgba(255,236,180,${0.9 * td})`], [0.15, `rgba(255,170,90,${0.5 * td})`], [1, 'rgba(255,120,60,0)']]);
    c.fillRect(x0, y0, w, h);
    ell(c, sx, sy, w * 0.05, w * 0.05, 0, `rgba(255,246,214,${td})`);
  } else {
    c.fillStyle = rg(c, x0 + w * 0.05, y0, 2, w * 0.6, [[0, 'rgba(255,255,240,0.5)'], [1, 'rgba(255,255,240,0)']]); c.fillRect(x0, y0, w, h);
  }
  // 雲
  for (const cl of CLOUDS) {
    let u = ((cl.x + t * cl.v * 0.1) % 1.6 + 1.6) % 1.6 - 0.3; const cx = x0 + u * w, cy = y0 + cl.y * h, s = cl.s * w * 0.35;
    const lit = mix([255, 255, 255], [255, 205, 168], td), sh = mix([210, 222, 236], [176, 118, 146], td);
    for (const bl of cl.b) {
      const bx = cx + bl[0] * s * 1.6, by = cy + bl[1] * s, r = bl[2] * s * 1.2;
      c.fillStyle = rg(c, bx, by - r * 0.3, r * 0.1, r, [[0, rgb(lit, 0.95)], [0.6, rgb(mix(lit, sh, 0.5), 0.8)], [1, rgb(sh, 0)]]);
      c.beginPath(); c.arc(bx, by, r, 0, TAU); c.fill();
    }
  }
  // 遠くの山
  c.fillStyle = rgb(mix([150, 172, 196], [140, 104, 150], td));
  c.beginPath(); c.moveTo(x0, y0 + h); for (const m of TOWN.mtn) { const p = U(m[0], m[1]); c.lineTo(p[0], p[1]); } c.lineTo(x0 + w, y0 + h); c.fill();
  // ビル
  const bc = mix([176, 190, 204], [104, 84, 116], td);
  for (const B of TOWN.bld) {
    const p = U(B.u, 0.72 - B.h); c.fillStyle = rgb(bc); c.fillRect(p[0], p[1], B.w * w, h);
    const rr = rng(B.seed);
    for (let yy = 0.015; yy < B.h - 0.01; yy += 0.03) for (let xx = 0.008; xx < B.w - 0.008; xx += 0.016) {
      const lit = rr() < 0.4; const q = U(B.u + xx, 0.72 - B.h + yy);
      c.fillStyle = lit && td > 0.3 ? `rgba(255,214,140,${(td - 0.3) * 1.2})` : rgb(mul(bc, 0.9), 0.8);
      c.fillRect(q[0], q[1], w * 0.007, h * 0.012);
    }
  }
  // 木
  for (const T of TOWN.tree) { const p = U(T.u, T.v); ell(c, p[0], p[1], T.r * w, T.r * w * 0.85, 0, rgb(mix([104, 140, 92], [62, 52, 70], td))); }
  // 家並み
  for (const Ho of TOWN.house) {
    const wall = mix(mix([222, 214, 202], [200, 208, 214], Ho.c), [120, 92, 112], td);
    const roof = mix(mix([110, 92, 84], [86, 104, 124], Ho.c), [70, 52, 74], td);
    const l = U(Ho.u, Ho.base - Ho.h), rr = U(Ho.u + Ho.w, Ho.base);
    c.fillStyle = rgb(wall); c.fillRect(l[0], l[1], rr[0] - l[0], h);
    const top = U(Ho.u + Ho.w / 2, Ho.base - Ho.h - Ho.roof);
    c.fillStyle = rgb(roof); c.beginPath(); c.moveTo(l[0] - w * 0.012, l[1] + 2); c.lineTo(top[0], top[1]); c.lineTo(rr[0] + w * 0.012, l[1] + 2); c.closePath(); c.fill();
    const wp = U(Ho.u + Ho.w * 0.3, Ho.base - Ho.h * 0.6);
    c.fillStyle = td > 0.4 ? `rgba(255,210,140,${(td - 0.4) * 1.5})` : 'rgba(90,110,130,0.6)'; c.fillRect(wp[0], wp[1], w * 0.025, h * 0.025);
  }
  // 電柱と電線
  const pc = rgb(mix([120, 116, 110], [46, 38, 48], td));
  const pl = U(0.86, 0.3), pb = U(0.86, 1.05);
  c.fillStyle = pc; c.fillRect(pl[0] - w * 0.009, pl[1], w * 0.018, pb[1] - pl[1]);
  const ca = U(0.8, 0.34), cb = U(0.92, 0.34); c.fillRect(ca[0], ca[1] - 1, cb[0] - ca[0], h * 0.012);
  c.strokeStyle = pc; c.lineWidth = 0.8;
  for (const [ux, sag] of [[0.81, 0.07], [0.91, 0.09], [0.86, 0.05]]) {
    const p0 = U(ux, 0.345), p1 = U(-0.1, 0.32 + sag * 0.3);
    c.beginPath(); c.moveTo(p0[0], p0[1]); c.quadraticCurveTo((p0[0] + p1[0]) / 2, p0[1] + sag * h, p1[0], p1[1]); c.stroke();
  }
  // 電線のスズメ
  sparrow.next -= dt;
  if (!sparrow.on && sparrow.next < 0 && td < 0.5 && LS.open > 0.5) { sparrow.on = 1; sparrow.t = 0; sparrow.u = 0.3 + Math.random() * 0.35; }
  if (sparrow.on) {
    sparrow.t += dt; if (sparrow.t > 11) { sparrow.on = 0; sparrow.next = 20 + Math.random() * 20; }
    const p0 = U(0.86, 0.345), p1 = U(-0.1, 0.32 + 0.015), tt = (U(sparrow.u, 0)[0] - p0[0]) / (p1[0] - p0[0]);
    const qy = (1 - tt) * (1 - tt) * p0[1] + 2 * tt * (1 - tt) * (p0[1] + 0.05 * h) + tt * tt * p1[1];
    const sx = U(sparrow.u, 0)[0], hop = Math.abs(Math.sin(sparrow.t * 3)) < 0.1 ? -1 : 0;
    const sc = w * 0.012;
    ell(c, sx, qy - sc * 0.9 + hop, sc * 1.2, sc * 0.85, 0, rgb(mix([120, 92, 70], [50, 40, 50], td)));
    ell(c, sx - sc * 0.9, qy - sc * 1.5 + hop, sc * 0.6, sc * 0.6, 0, rgb(mix([110, 80, 60], [50, 40, 50], td)));
    c.fillStyle = rgb(mix([90, 70, 55], [40, 32, 40], td)); c.beginPath(); c.moveTo(sx + sc, qy - sc); c.lineTo(sx + sc * 2.2, qy - sc * 0.3); c.lineTo(sx + sc * 1.1, qy - sc * 0.5); c.fill();
  }
  // 飛ぶ鳥
  birdNext -= dt;
  if (birdNext < 0 && LS.open > 0.5) { birdNext = 14 + Math.random() * 18; const n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) BIRDS.push({ u: -0.1 - i * 0.06, v: 0.15 + Math.random() * 0.2 + i * 0.03, vu: 0.11 + Math.random() * 0.04, ph: Math.random() * TAU }); }
  for (let i = BIRDS.length - 1; i >= 0; i--) {
    const B = BIRDS[i]; B.u += B.vu * dt; B.v += Math.sin(t * 2 + B.ph) * 0.004 * dt;
    if (B.u > 1.2) { BIRDS.splice(i, 1); continue; }
    const p = U(B.u, B.v), s = w * 0.014, f = Math.sin(t * 12 + B.ph);
    c.strokeStyle = rgb(mix([70, 70, 80], [40, 30, 40], td)); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(p[0] - s, p[1] - f * s * 0.6); c.quadraticCurveTo(p[0] - s * 0.4, p[1] - s * 0.2, p[0], p[1]); c.quadraticCurveTo(p[0] + s * 0.4, p[1] - s * 0.2, p[0] + s, p[1] - f * s * 0.6); c.stroke();
  }
  // 窓辺の枝
  c.save(); const bp = U(-0.02, -0.02); c.translate(bp[0], bp[1]); c.rotate(Math.sin(t * 0.8) * 0.03 + Math.sin(t * 1.9) * 0.01);
  c.strokeStyle = rgb(mix([96, 74, 56], [40, 30, 36], td)); c.lineCap = 'round';
  c.lineWidth = w * 0.022; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * 0.12, h * 0.06, w * 0.26, h * 0.05); c.stroke();
  c.lineWidth = w * 0.01; c.beginPath(); c.moveTo(w * 0.12, h * 0.055); c.quadraticCurveTo(w * 0.16, h * 0.13, w * 0.2, h * 0.17); c.stroke();
  const lc1 = mix([92, 140, 70], [52, 44, 52], td), lc2 = mix([130, 176, 92], [150, 90, 60], td);
  const LV = [[0.05, 0.03], [0.1, 0.07], [0.16, 0.03], [0.22, 0.07], [0.27, 0.04], [0.18, 0.15], [0.21, 0.19], [0.08, 0.1], [0.14, 0.11], [0.25, 0.1]];
  LV.forEach((L, i) => { const sw = Math.sin(t * 2.1 + i) * 0.15; ell(c, L[0] * w, L[1] * h, w * 0.03, w * 0.017, 0.5 + sw + i, rgb(i % 2 ? lc1 : lc2)); });
  c.restore();
  c.restore();
}
// ガラスのつや
function drawGlass(c) {
  for (const pn of [[GX0, -422], [-378, GX1]]) {
    const a = P(pn[0], GH1, ZB + WD), b = P(pn[1], GH0, ZB + WD);
    c.save(); c.beginPath(); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.clip();
    c.fillStyle = 'rgba(200,220,235,0.08)'; c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    c.globalAlpha = 0.07; c.fillStyle = '#fff';
    const w = b[0] - a[0];
    for (const [o, ww] of [[0.15, 0.12], [0.36, 0.05]]) { c.beginPath(); c.moveTo(a[0] + w * o, b[1]); c.lineTo(a[0] + w * (o + ww), b[1]); c.lineTo(a[0] + w * (o + ww + 0.35), a[1]); c.lineTo(a[0] + w * (o + 0.35), a[1]); c.fill(); }
    c.restore();
  }
}

// ============ カーテン ============
const CUR_COL = [236, 226, 208];
function curtainPanel(c, xa, xb, side, full) {
  const s = F / CUR_Z, top = P(0, CUR_TOP, CUR_Z)[1], bot = P(0, CUR_BOT, CUR_Z)[1];
  const X0 = CX + xa * s, X1 = CX + xb * s, wv = X1 - X0;
  const comp = clamp(1 - wv / (full * s), 0, 1), N = 9, pw = wv / N, t = G.t;
  const kick = LS.curKick;
  const bx = [];
  for (let i = 0; i <= N; i++) {
    const free = side < 0 ? i / N : 1 - i / N; // 開く側の端ほど揺れる
    bx.push(X0 + i * pw + Math.sin(t * 0.7 + i * 0.9 + side) * (1.2 + kick * 6) * free + Math.sin(t * 0.33 + i * 2.1) * 0.6);
  }
  const pts = [];
  for (let i = 0; i < N; i++) {
    const xa_ = X0 + i * pw, xb_ = X0 + (i + 1) * pw, ba = bx[i], bb = bx[i + 1];
    const dark = 0.8 - comp * 0.18;
    if (SHMODE) c.fillStyle = '#000';
    else c.fillStyle = lg(c, xa_, 0, xb_, 0, [[0, rgb(mul(CUR_COL, dark + 0.1))], [0.45, rgb(mul(CUR_COL, 1.02))], [0.8, rgb(mul(CUR_COL, dark + 0.05))], [1, rgb(mul(CUR_COL, dark))]]);
    c.beginPath(); c.moveTo(xa_, top); c.lineTo(xb_, top); c.lineTo(bb, bot); c.quadraticCurveTo((ba + bb) / 2, bot + 5 + comp * 3, ba, bot); c.closePath(); c.fill();
    pts.push([xa_, top], [xb_, top]);
  }
  const poly = [[X0, top], [X1, top], [bx[N], bot + 4], [bx[0], bot + 4]];
  if (!SHMODE) {
    texP(c, poly, PAT.fabric, 0.35);
    c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(X0, top, wv, 10 * s);
    for (let i = 0; i <= N; i++) { const p = X0 + i * pw; ell(c, p, top - 4 * s, 6 * s, 6 * s, 0, null); c.strokeStyle = '#8b7356'; c.lineWidth = 2 * s; c.stroke(); }
  }
  return poly;
}
let CUR_POLYS = [];
function drawCurtains(c) {
  const e = curtainEdges();
  CUR_POLYS = [curtainPanel(c, e.l[0], e.l[1], -1, CM - CR0), curtainPanel(c, e.r[0], e.r[1], 1, CR1 - CM)];
}

// ============ ねこ ============
const CAT = { breath: 0, tail: 0, blink: 0, blinkT: 2, earT: 4, ear: 0, look: 0, happy: 0, stretch: 0, tilt: 0, bb: [0, 0, 0, 0], purrT: 0, content: 0 };
const CATC = { fur: [222, 150, 78], dark: [176, 102, 44], white: [247, 240, 230], pink: [226, 150, 150] };
function drawCat(c, sil) {
  const st = CAT, br = 1 + 0.016 * Math.sin(st.breath), sy = br * (1 + st.stretch * 0.09);
  const F1 = sil ? sil : rgb(CATC.fur), F2 = sil ? sil : rgb(CATC.dark), WH = sil ? sil : rgb(CATC.white);
  c.lineCap = 'round'; c.lineJoin = 'round';
  // しっぽ
  const sw = Math.sin(st.tail) * 26 * (1 - st.content * 0.5);
  c.beginPath(); c.moveTo(34, -10); c.bezierCurveTo(90, -2, 104 + sw * 0.3, -34, 84 + sw, -78 + Math.abs(sw) * 0.25);
  c.strokeStyle = F1; c.lineWidth = 17; c.stroke();
  if (!sil) { c.setLineDash([9, 11]); c.strokeStyle = F2; c.lineWidth = 17; c.stroke(); c.setLineDash([]); }
  // 体
  c.save(); c.scale(1, sy);
  c.beginPath(); c.moveTo(-52, 0); c.bezierCurveTo(-60, -40, -46, -86, -24, -98); c.lineTo(24, -98); c.bezierCurveTo(46, -86, 60, -40, 52, 0); c.closePath();
  c.fillStyle = sil ? sil : lg(c, -50, -100, 50, 0, [[0, rgb(mul(CATC.fur, 1.08))], [1, rgb(mul(CATC.fur, 0.86))]]); c.fill();
  if (!sil) {
    c.strokeStyle = rgb(CATC.dark, 0.55); c.lineWidth = 6;
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(k * (30 + i * 6), -70 + i * 22); c.quadraticCurveTo(k * (44 + i * 4), -62 + i * 22, k * (50 + i * 2), -46 + i * 22); c.stroke(); }
  }
  ell(c, -36, -22, 24, 22, 0, F1); ell(c, 36, -22, 24, 22, 0, F1);
  // 前足
  for (const k of [-1, 1]) {
    c.beginPath(); c.moveTo(k * 4, -70); c.quadraticCurveTo(k * 22, -72, k * 21, -40); c.lineTo(k * 20, -6); c.lineTo(k * 5, -6); c.quadraticCurveTo(k * 3, -40, k * 4, -70); c.closePath();
    c.fillStyle = sil ? sil : rgb(mul(CATC.fur, 1.04)); c.fill();
  }
  if (!sil) { c.strokeStyle = rgb(CATC.dark, 0.35); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -60); c.lineTo(0, -8); c.stroke(); }
  // 胸の白い毛
  c.beginPath(); c.moveTo(-17, -96); c.quadraticCurveTo(0, -102, 17, -96); c.quadraticCurveTo(16, -70, 0, -56); c.quadraticCurveTo(-16, -70, -17, -96); c.closePath();
  c.fillStyle = sil ? sil : lg(c, 0, -100, 0, -56, [[0, rgb(CATC.white)], [1, rgb(mul(CATC.white, 0.93))]]); c.fill();
  ell(c, -12, -5, 11, 7, 0, WH); ell(c, 12, -5, 11, 7, 0, WH);
  if (!sil) { c.strokeStyle = 'rgba(150,120,100,0.5)'; c.lineWidth = 1; for (const k of [-1, 1]) for (const dx of [-4, 0, 4]) { c.beginPath(); c.moveTo(k * 12 + dx, -9); c.lineTo(k * 12 + dx, -3); c.stroke(); } }
  c.restore();
  // 頭
  const hx = st.look * 7, hy = -112 * sy - st.stretch * 8;
  c.save(); c.translate(hx, hy); c.rotate(st.tilt + Math.sin(G.t * 0.5) * 0.03);
  const earA = st.ear * Math.sin(G.t * 40) * 0.25;
  for (const k of [-1, 1]) {
    c.save(); c.translate(k * 22, -22); c.rotate(k < 0 ? earA : 0);
    c.beginPath(); c.moveTo(-k * 12 - 6, 6); c.lineTo(k * 6, -26); c.lineTo(k * 18, 4); c.closePath(); c.fillStyle = F1; c.fill();
    if (!sil) { c.beginPath(); c.moveTo(-k * 6 - 2, 2); c.lineTo(k * 5, -17); c.lineTo(k * 12, 1); c.closePath(); c.fillStyle = rgb(CATC.pink); c.fill(); }
    c.restore();
  }
  c.beginPath(); c.moveTo(-38, 2); c.bezierCurveTo(-40, -26, -22, -36, 0, -36); c.bezierCurveTo(22, -36, 40, -26, 38, 2); c.bezierCurveTo(36, 24, 16, 32, 0, 32); c.bezierCurveTo(-16, 32, -36, 24, -38, 2); c.closePath();
  c.fillStyle = sil ? sil : rg(c, -10, -16, 4, 44, [[0, rgb(mul(CATC.fur, 1.1))], [1, rgb(mul(CATC.fur, 0.88))]]); c.fill();
  if (!sil) {
    c.strokeStyle = rgb(CATC.dark, 0.7); c.lineWidth = 3.5;
    for (const dx of [-8, 0, 8]) { c.beginPath(); c.moveTo(dx, -34); c.lineTo(dx * 0.8, -22); c.stroke(); }
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 36, -2); c.lineTo(k * 26, 0); c.stroke(); c.beginPath(); c.moveTo(k * 35, 6); c.lineTo(k * 26, 6); c.stroke(); }
    ell(c, -8, 15, 11, 9, 0, rgb(CATC.white)); ell(c, 8, 15, 11, 9, 0, rgb(CATC.white));
    const lx = st.look * 3, op = st.happy > 0.5 || st.content > 0.5 ? 0 : (1 - Math.sin(clamp(st.blink, 0, 1) * Math.PI));
    for (const k of [-1, 1]) {
      const ex = k * 15 + lx, ey = -4;
      if (op < 0.15) { c.strokeStyle = '#4a2f1d'; c.lineWidth = 2.5; c.beginPath(); c.arc(ex, ey - 3, 7, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); }
      else {
        c.save(); c.beginPath(); c.ellipse(ex, ey, 9, 7 * op, 0, 0, TAU); c.clip();
        c.fillStyle = lg(c, 0, ey - 7, 0, ey + 7, [[0, '#a7a83a'], [1, '#d8c056']]); c.fillRect(ex - 10, ey - 8, 20, 16);
        ell(c, ex + lx * 0.3, ey, 2.6, 6.5, 0, '#1d1510'); ell(c, ex + 2.5, ey - 2.5, 1.8, 1.8, 0, 'rgba(255,255,255,0.9)');
        c.restore(); c.strokeStyle = '#4a2f1d'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(ex, ey, 9, 7 * op, 0, 0, TAU); c.stroke();
      }
    }
    c.fillStyle = rgb(CATC.pink); c.beginPath(); c.moveTo(-4 + lx * 0.5, 7); c.lineTo(4 + lx * 0.5, 7); c.lineTo(lx * 0.5, 12); c.closePath(); c.fill();
    c.strokeStyle = '#7a4a35'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(lx * 0.5, 12); c.lineTo(lx * 0.5, 16); c.moveTo(-6, 19); c.quadraticCurveTo(-3, 21, lx * 0.5, 16); c.quadraticCurveTo(3, 21, 6, 19); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1;
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(k * 14, 14 + i * 3); c.quadraticCurveTo(k * 32, 10 + i * 5, k * 46, 8 + i * 8); c.stroke(); }
  }
  c.restore();
}
function catPos() { return P(CAT_X, SILL_H, CAT_Z); }
function drawCatAt(c, sil) {
  const p = catPos(), s = F / CAT_Z;
  c.save(); c.translate(p[0], p[1]); c.scale(s, s);
  if (CAT.purrT > 0) c.translate(Math.sin(G.t * 90) * 0.6, 0);
  drawCat(c, sil); c.restore();
  CAT.bb = [p[0] - 60 * s, p[1] - 175 * s, p[0] + 100 * s, p[1]];
}
function updateCat(dt, lookX) {
  CAT.breath += dt * 1.7 * (1 - CAT.content * 0.4); CAT.tail += dt * (0.7 + CAT.happy * 0.6);
  CAT.blinkT -= dt; if (CAT.blinkT < 0) { CAT.blink = 1; CAT.blinkT = 2.5 + Math.random() * 4; }
  CAT.blink = Math.max(0, CAT.blink - dt * 6.5);
  CAT.earT -= dt; if (CAT.earT < 0) { CAT.ear = 1; CAT.earT = 4 + Math.random() * 7; }
  CAT.ear = Math.max(0, CAT.ear - dt * 4);
  CAT.happy = Math.max(0, CAT.happy - dt * 0.35); CAT.purrT = Math.max(0, CAT.purrT - dt);
  const cx = catPos()[0], target = lookX === null ? Math.sin(G.t * 0.17) * 0.6 + Math.sin(G.t * 0.41) * 0.3 : clamp((lookX - cx) / 300, -1, 1);
  CAT.look = lerp(CAT.look, target, 1 - Math.exp(-dt * 4));
  CAT.tilt = lerp(CAT.tilt, CAT.happy > 0.3 ? 0.15 : 0, 1 - Math.exp(-dt * 4));
}
