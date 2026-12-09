'use strict';
// ============ 品物の定義 ============
const DEFS = {
  sofa: { kind: 'floor', w: 620, d: 330, h: 330, mat: 'soft', surf: { h: 212, x0: -200, x1: 200, z0: -140, z1: 50 } },
  rug: { kind: 'rug', r: 300, w: 600, d: 600, h: 8, mat: 'rug' },
  teddy: { kind: 'small', w: 120, d: 100, h: 160, mat: 'soft' },
  lamp: { kind: 'floor', w: 220, d: 150, h: 640, fw: 150, fd: 150, mat: 'metal' },
  plant: { kind: 'floor', w: 340, d: 180, h: 540, fw: 170, fd: 170, mat: 'pot' },
  vase: { kind: 'small', w: 110, d: 70, h: 220, mat: 'glass' },
  table: { kind: 'floor', w: 420, d: 260, h: 172, mat: 'wood', surf: { h: 172, x0: -190, x1: 190, z0: -108, z1: 108 } },
  books: { kind: 'small', w: 130, d: 95, h: 46, mat: 'paper' },
  fish: { kind: 'small', w: 130, d: 120, h: 128, mat: 'glass' },
  shelf: { kind: 'floor', w: 380, d: 140, h: 320, mat: 'wood', surf: { h: 320, x0: -172, x1: 172, z0: -52, z1: 52 } },
  clock: { kind: 'wall', w: 150, h: 150, mat: 'wall' },
  art: { kind: 'wall', w: 270, h: 210, mat: 'wall' },
};
const IS3D = { sofa: 1, table: 1, shelf: 1, books: 1 };
const BOXDEF = [
  { x: 430, z: 1800, w: 270, d: 200, h: 200, items: ['sofa', 'rug', 'teddy'] },
  { x: 840, z: 2150, w: 210, d: 200, h: 250, items: ['lamp', 'plant', 'vase'] },
  { x: -240, z: 1730, w: 290, d: 210, h: 160, items: ['table', 'books', 'fish'] },
  { x: 60, z: 2250, w: 240, d: 190, h: 210, items: ['shelf', 'clock', 'art'] },
];
const SUG = {
  sofa: { x: 330, z: ZB - 185 }, rug: { x: 260, z: 2120 }, table: { x: 290, z: 2110 }, lamp: { x: 820, z: ZB - 100 },
  plant: { x: -880, z: ZB - 105 }, shelf: { x: -430, z: ZB - 80 }, clock: { x: 800, h: 745 }, art: { x: 330, h: 645 },
  teddy: ['sofa', 'shelf', 'sill', 'table'], vase: ['table', 'shelf', 'sill'], books: ['table', 'shelf', 'sill'], fish: ['shelf', 'sill', 'table'],
};

// ============ 立方体 ============
function cuboidFaces(x0, x1, h0, h1, z0, z1) {
  const f = [];
  if (h1 < CAMH) f.push({ n: 'top', p: [P(x0, h1, z1), P(x1, h1, z1), P(x1, h1, z0), P(x0, h1, z0)] });
  if (x0 > 0) f.push({ n: 'left', p: [P(x0, h1, z1), P(x0, h1, z0), P(x0, h0, z0), P(x0, h0, z1)] });
  if (x1 < 0) f.push({ n: 'right', p: [P(x1, h1, z0), P(x1, h1, z1), P(x1, h0, z1), P(x1, h0, z0)] });
  f.push({ n: 'front', p: [P(x0, h1, z0), P(x1, h1, z0), P(x1, h0, z0), P(x0, h0, z0)] });
  return f;
}
function cub(c, x0, x1, h0, h1, z0, z1, col, o = {}) {
  const S = (o.sun || 0) * SUN.I;
  for (const fc of cuboidFaces(x0, x1, h0, h1, z0, z1)) {
    if (SHMODE) { fillP(c, fc.p, '#000'); continue; }
    let k;
    if (fc.n === 'top') k = (o.top || 1.0) + S * SUN.L[1] * 0.35;
    else if (fc.n === 'front') k = o.front || 0.8;
    else k = (o.side || 0.88) + S * Math.max(0, fc.n === 'left' ? -SUN.L[0] : SUN.L[0]) * 0.5;
    const cc = mul(fc.n === 'top' && o.topCol ? o.topCol : fc.n !== 'top' && o.sideCol ? o.sideCol : col, k);
    let st = rgb(cc);
    if (o.grad && fc.n !== 'top') { const b = bboxOf(fc.p); st = lg(c, 0, b[1], 0, b[3], [[0, rgb(mul(cc, 1.1))], [1, rgb(mul(cc, 0.84))]]); }
    else if (o.grad && fc.n === 'top') { const b = bboxOf(fc.p); st = lg(c, 0, b[1], 0, b[3], [[0, rgb(mul(cc, 0.93))], [1, rgb(mul(cc, 1.07))]]); }
    fillP(c, fc.p, st);
    if (o.round) { c.lineJoin = 'round'; c.lineWidth = o.round * F / ((z0 + z1) / 2); c.strokeStyle = st; c.stroke(); }
    if (o.tex) texP(c, fc.p, o.tex, o.texA || 0.45);
  }
  if (o.edge && !SHMODE) { const a = P(x0, h1, z0), b = P(x1, h1, z0); c.strokeStyle = rgb(mul(col, 1.2), 0.55); c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
}

// ============ ソファ ============
const SOFA_COL = [104, 150, 160];
function drawSofa(c, o, X, Hh, Z, kx, ky) {
  const w = 620 * kx, d = 330 * kx, x0 = X - w / 2, x1 = X + w / 2, z0 = Z - d / 2, z1 = Z + d / 2, sun = o.sunlit || 0;
  const fab = SOFA_COL, T = { tex: PAT.fabric, texA: 0.5, sun };
  const legC = [86, 60, 40];
  for (const [lx, lz] of [[x0 + 36 * kx, z1 - 36 * kx], [x1 - 36 * kx, z1 - 36 * kx], [x0 + 36 * kx, z0 + 36 * kx], [x1 - 36 * kx, z0 + 36 * kx]])
    cub(c, lx - 11 * kx, lx + 11 * kx, Hh, Hh + 42 * ky, lz - 11 * kx, lz + 11 * kx, legC, {});
  cub(c, x0 + 4, x1 - 4, Hh + 40 * ky, Hh + 150 * ky, z0 + 4, z1, mul(fab, 0.86), { ...T, round: 8 });
  cub(c, x0 + 80 * kx, x1 - 80 * kx, Hh + 150 * ky, Hh + 330 * ky, z1 - 95 * kx, z1, fab, { ...T, round: 18, grad: 1 });
  const armL = [x0, x0 + 82 * kx], armR = [x1 - 82 * kx, x1], nearLeft = X > 0;
  const arm = a => cub(c, a[0], a[1], Hh + 40 * ky, Hh + 252 * ky, z0, z1, mul(fab, 1.02), { ...T, round: 22, grad: 1, edge: 1 });
  arm(nearLeft ? armR : armL);
  const sx0 = x0 + 82 * kx, sx1 = x1 - 82 * kx, sm = (sx0 + sx1) / 2;
  for (const [a, b] of nearLeft ? [[sm, sx1], [sx0, sm]] : [[sx0, sm], [sm, sx1]])
    cub(c, a + 3, b - 3, Hh + 148 * ky, Hh + 214 * ky, z0 + 8, z1 - 92 * kx, mul(fab, 1.06), { ...T, round: 16, grad: 1, edge: 1 });
  if (!SHMODE) {
    pillow(c, sx0 + 92 * kx, Hh + 212 * ky, z1 - 104 * kx, kx, [222, 172, 72], -0.12);
    pillow(c, sx1 - 92 * kx, Hh + 212 * ky, z1 - 104 * kx, kx, [226, 162, 160], 0.14);
  }
  arm(nearLeft ? armL : armR);
}
function pillow(c, x, h, z, k, col, rot) {
  const p = P(x, h, z), s = F / z * k;
  c.save(); c.translate(p[0], p[1]); c.scale(s, s); c.rotate(rot);
  c.beginPath(); c.moveTo(-58, -4); c.quadraticCurveTo(-48, -60, -62, -112); c.quadraticCurveTo(0, -100, 62, -112); c.quadraticCurveTo(48, -60, 58, -4); c.quadraticCurveTo(0, 6, -58, -4); c.closePath();
  c.fillStyle = rg(c, -10, -70, 6, 80, [[0, rgb(mul(col, 1.12))], [1, rgb(mul(col, 0.82))]]); c.fill();
  c.save(); c.clip(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5; c.fillStyle = PAT.fabric; c.fillRect(-70, -120, 140, 130); c.restore();
  c.strokeStyle = rgb(mul(col, 0.75), 0.5); c.lineWidth = 2; c.stroke();
  c.restore();
}

// ============ ローテーブル ============
function drawTable(c, o, X, Hh, Z, kx, ky) {
  const w = 420 * kx, d = 260 * kx, h = 172 * ky, x0 = X - w / 2, x1 = X + w / 2, z0 = Z - d / 2, z1 = Z + d / 2;
  const wood = [200, 150, 98], leg = [176, 128, 82];
  for (const lz of [z1 - 26 * kx, z0 + 26 * kx]) for (const lx of X > 0 ? [x1 - 26 * kx, x0 + 26 * kx] : [x0 + 26 * kx, x1 - 26 * kx])
    cub(c, lx - 13 * kx, lx + 13 * kx, Hh, Hh + h - 22 * ky, lz - 13 * kx, lz + 13 * kx, leg, { tex: PAT.wood, texA: 0.4 });
  cub(c, x0, x1, Hh + h - 22 * ky, Hh + h, z0, z1, wood, { tex: PAT.wood, texA: 0.55, top: 1.06, front: 0.78, edge: 1, sun: o.sunlit || 0, round: 3 });
  if (!SHMODE) { // 天板のつや
    const q = [P(x0, Hh + h, z1), P(x1, Hh + h, z1), P(x1, Hh + h, z0), P(x0, Hh + h, z0)];
    c.save(); path(c, q); c.clip(); const b = bboxOf(q);
    c.fillStyle = lg(c, b[0], b[1], b[2], b[3], [[0, 'rgba(255,255,255,0)'], [0.45, 'rgba(255,250,235,0.16)'], [0.55, 'rgba(255,250,235,0.0)']]); c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); c.restore();
  }
}

// ============ 本棚 ============
function genShelfBooks(seed) {
  const r = rng(seed | 0), cols = [[200, 70, 61], [226, 179, 63], [63, 120, 181], [92, 154, 90], [233, 139, 163], [138, 98, 168], [240, 230, 210], [47, 79, 106], [217, 115, 58]];
  const comps = [];
  for (let ci = 0; ci < 4; ci++) {
    if (ci === 3) { comps.push({ toy: true }); continue; }
    const L = []; let x = 4 + r() * 10;
    while (x < 120) { const th = 12 + r() * 13; L.push({ x, th, h: 64 + r() * 44, col: cols[(r() * cols.length) | 0], d: 76 + r() * 16 }); x += th + 1 + r() * 2; }
    comps.push({ books: L });
  }
  return comps;
}
function drawShelf(c, o, X, Hh, Z, kx, ky) {
  const w = 380 * kx, d = 140 * kx, h = 320 * ky, x0 = X - w / 2, x1 = X + w / 2, z0 = Z - d / 2, z1 = Z + d / 2, h0 = Hh, h1 = Hh + h;
  const wood = [214, 176, 128];
  for (const f of cuboidFaces(x0, x1, h0, h1, z0, z1)) {
    if (f.n === 'front') continue;
    if (SHMODE) { fillP(c, f.p, '#000'); continue; }
    const k = f.n === 'top' ? 1.06 + (o.sunlit || 0) * 0.2 : 0.84; fillP(c, f.p, rgb(mul(wood, k))); texP(c, f.p, PAT.wood, 0.5);
  }
  const fr = [P(x0, h1, z0), P(x1, h1, z0), P(x1, h0, z0), P(x0, h0, z0)];
  if (SHMODE) { fillP(c, fr, '#000'); return; }
  fillP(c, fr, rgb(mul(wood, 0.9))); texP(c, fr, PAT.wood, 0.5);
  const t = 18 * kx, pl = 18 * ky, xm = X;
  const hb = h0 + pl + t * 0.5, ht = h1 - t, hm = (hb + ht) / 2;
  const cols = [[x0 + t, xm - t / 2], [xm + t / 2, x1 - t]], rows = [[hb, hm - t / 2], [hm + t / 2, ht]];
  let ci = 0;
  for (const rw of rows) for (const cl of cols) {
    const [cx0, cx1] = cl, [ch0, ch1] = rw, comp = o.books ? o.books[ci++] : null;
    const op = [P(cx0, ch1, z0), P(cx1, ch1, z0), P(cx1, ch0, z0), P(cx0, ch0, z0)];
    c.save(); path(c, op); c.clip();
    fillP(c, [P(cx0, ch1, z1), P(cx1, ch1, z1), P(cx1, ch0, z1), P(cx0, ch0, z1)], '#5b4430');
    fillP(c, [P(cx0, ch0, z0), P(cx1, ch0, z0), P(cx1, ch0, z1), P(cx0, ch0, z1)], rgb(mul(wood, 0.78)));
    if (cx0 > 0) fillP(c, [P(cx1, ch1, z0), P(cx1, ch1, z1), P(cx1, ch0, z1), P(cx1, ch0, z0)], '#7d5f42');
    else if (cx1 < 0) fillP(c, [P(cx0, ch1, z1), P(cx0, ch1, z0), P(cx0, ch0, z0), P(cx0, ch0, z1)], '#7d5f42');
    if (comp && comp.books) {
      const bl = comp.books.slice(); if (X > 0) bl.reverse();
      for (const b of bl) {
        const bx0 = cx0 + b.x * kx, bx1 = bx0 + b.th * kx; if (bx1 > cx1 - 2) continue;
        const bh = Math.min(b.h * ky, ch1 - ch0 - 4);
        cub(c, bx0, bx1, ch0, ch0 + bh, z1 - 6 - b.d * kx, z1 - 6, b.col, { front: 0.92, side: 0.75, top: 1.05 });
        const fp = P(bx0, ch0 + bh * 0.82, z1 - 6 - b.d * kx), fq = P(bx1, ch0 + bh * 0.72, z1 - 6 - b.d * kx);
        c.fillStyle = 'rgba(255,245,220,0.55)'; c.fillRect(fp[0] + 1, fp[1], fq[0] - fp[0] - 2, fq[1] - fp[1]);
      }
    } else if (comp && comp.toy) {
      const bp = P((cx0 + cx1) / 2, ch0, z1 - 60), s = F / (z1 - 60), r = 40 * kx * s;
      ell(c, bp[0], bp[1] - 2 * s, r * 1.1, r * 0.25, 0, 'rgba(0,0,0,0.25)');
      ell(c, bp[0], bp[1] - r, r, r, 0, rg(c, bp[0] - r * 0.35, bp[1] - r * 1.35, r * 0.1, r * 1.1, [[0, '#ff8f7a'], [0.5, '#e0453a'], [1, '#9b231c']]));
      c.save(); ell(c, bp[0], bp[1] - r, r, r); c.clip(); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(bp[0] - r, bp[1] - r * 1.18, r * 2, r * 0.36); c.restore();
      const bp2 = P((cx0 + cx1) / 2 + 30 * kx, ch0, z1 - 25);
      cub(c, (cx0 + cx1) / 2 - 50 * kx, (cx0 + cx1) / 2 + 60 * kx, ch0, ch0 + 22 * ky, z1 - 100 * kx, z1 - 10, [120, 170, 200], { top: 1.1 });
      void bp2;
    }
    const b = bboxOf(op); c.fillStyle = lg(c, 0, b[1], 0, b[1] + (b[3] - b[1]) * 0.6, [[0, 'rgba(30,18,8,0.45)'], [1, 'rgba(30,18,8,0)']]); c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    c.restore();
  }
  const e0 = P(x0, h1, z0), e1 = P(x1, h1, z0); c.strokeStyle = 'rgba(255,245,225,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(e0[0], e0[1]); c.lineTo(e1[0], e1[1]); c.stroke();
}

// ============ えほん（3冊） ============
function drawBooks(c, o, X, Hh, Z, kx, ky) {
  const B = [[130, 95, 15, [47, 109, 181], 0, 0], [120, 88, 17, [232, 181, 58], 6, -3], [112, 82, 14, [210, 73, 63], -5, 3]];
  let h = Hh;
  for (let i = 0; i < 3; i++) {
    const [w, d, th, col, dx, dz] = B[i]; const ww = w * kx, dd = d * kx, tt = th * ky;
    const x0 = X + dx * kx - ww / 2, x1 = x0 + ww, z0 = Z + dz * kx - dd / 2, z1 = z0 + dd;
    for (const f of cuboidFaces(x0, x1, h, h + tt, z0, z1)) {
      if (SHMODE) { fillP(c, f.p, '#000'); continue; }
      if (f.n === 'top' || f.n === 'left') fillP(c, f.p, rgb(mul(col, f.n === 'top' ? 1.05 : 0.8)));
      else { fillP(c, f.p, f.n === 'front' ? '#efe6d0' : '#e2d8c0'); const a = f.p[0], b = f.p[3]; c.strokeStyle = 'rgba(150,130,100,0.35)'; c.lineWidth = 0.6; c.beginPath(); for (let j = 1; j < 4; j++) { const u = j / 4; c.moveTo(lerp(a[0], b[0], u), lerp(a[1], b[1], u)); c.lineTo(lerp(f.p[1][0], f.p[2][0], u), lerp(f.p[1][1], f.p[2][1], u)); } c.stroke(); }
    }
    h += tt;
    if (i === 2 && !SHMODE) { // 表紙の絵
      const A = P(x0, h, z1), Bq = P(x1, h, z1), D = P(x0, h, z0);
      c.save(); c.transform(Bq[0] - A[0], Bq[1] - A[1], D[0] - A[0], D[1] - A[1], A[0], A[1]);
      c.fillStyle = '#fff3d6'; c.fillRect(0.12, 0.12, 0.76, 0.76); c.beginPath(); c.rect(0.12, 0.12, 0.76, 0.76); c.clip();
      ell(c, 0.65, 0.35, 0.13, 0.13, 0, '#f4b324'); ell(c, 0.4, 0.95, 0.5, 0.35, 0, '#6db35c'); ell(c, 0.3, 0.5, 0.08, 0.1, 0, '#e85a4f');
      c.restore();
    }
  }
}

// ============ ラグ ============
function rugPoly(x, z, r, h, n = 44) { const pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; pts.push(P(x + Math.cos(a) * r, h, z + Math.sin(a) * r)); } return pts; }
const RUG_RINGS = [[1, '#a85c40'], [0.88, '#ebdfc8'], [0.76, '#d59b48'], [0.64, '#ebdfc8'], [0.5, '#6f9d99'], [0.37, '#ebdfc8'], [0.22, '#d8846c']];
function drawRug(c, o, x, z, h) {
  const R = o.def.r, un = o.unroll;
  const rip = o.ripple > 0 ? Math.sin(G.t * 18) * 4 * o.ripple : 0;
  if (un < 1) { const zr = z + R - 2 * R * easeOut(un); const Y = P(0, h, zr)[1]; c.save(); c.beginPath(); c.rect(-9000, -9000, 20000, Y + 9000); c.clip(); }
  fillP(c, rugPoly(x, z, R, h), SHMODE ? '#000' : '#6d3d29');
  for (const [f, col] of RUG_RINGS) fillP(c, rugPoly(x, z, R * f, h + 9 + rip * f), SHMODE ? '#000' : col);
  if (!SHMODE) {
    const outer = rugPoly(x, z, R, h + 9); texP(c, outer, PAT.fabric, 0.55);
    c.lineWidth = 1; c.strokeStyle = 'rgba(90,50,30,0.25)';
    for (let f = 0.97; f > 0.05; f -= 0.06) { path(c, rugPoly(x, z, R * f, h + 9, 36)); c.stroke(); }
  }
  if (un < 1) {
    c.restore();
    const zr = z + R - 2 * R * easeOut(un), dz = zr - z, half = Math.sqrt(Math.max(0, R * R - dz * dz));
    const rt = lerp(38, 8, un);
    bill(c, x, h, zr, 1, cc => drawRugRoll(cc, Math.max(half, R * 0.35), rt), null);
  }
}
function drawRugRoll(c, half, rt) {
  c.beginPath(); c.moveTo(-half, -rt * 2); c.lineTo(half, -rt * 2); c.ellipse(half, -rt, rt * 0.4, rt, 0, -Math.PI / 2, Math.PI / 2); c.lineTo(-half, 0); c.ellipse(-half, -rt, rt * 0.4, rt, 0, Math.PI / 2, Math.PI * 1.5); c.closePath();
  if (SHMODE) { c.fillStyle = '#000'; c.fill(); return; }
  c.fillStyle = lg(c, 0, -rt * 2, 0, 0, [[0, '#d38a6c'], [0.35, '#b86a4c'], [1, '#6e3c28']]); c.fill();
  c.save(); c.clip(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.5; c.fillStyle = PAT.fabric; c.fillRect(-half - rt, -rt * 2, half * 2 + rt * 2, rt * 2); c.restore();
  ell(c, half, -rt, rt * 0.4, rt, 0, '#e3d3b6');
  c.strokeStyle = 'rgba(120,70,40,0.6)'; c.lineWidth = 1.5;
  c.beginPath(); for (let i = 0; i < 30; i++) { const a = i * 0.6, r = rt * (1 - i / 30); const px = half + Math.cos(a) * r * 0.4, py = -rt + Math.sin(a) * r; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
}

// ============ ビルボード（正面向きの品物） ============
function bill(c, x, h, z, k, fn, ex) {
  const p = P(x, h, z), s = F / z * k;
  c.save(); c.translate(p[0], p[1]);
  if (ex && ex.rot) { c.translate(0, -ex.piv * s); c.rotate(ex.rot); c.translate(0, ex.piv * s); }
  c.scale(s * (ex && ex.sx || 1), s * (ex && ex.sy || 1)); fn(c); c.restore();
}
function leaf(c, x, y, a, len, wid, c1, c2) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.3, -wid * 0.6, len * 0.75, -wid * 0.55, len, 0); c.bezierCurveTo(len * 0.75, wid * 0.55, len * 0.3, wid * 0.6, 0, 0); c.fillStyle = c1; c.fill();
  if (!SHMODE) {
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.3, -wid * 0.6, len * 0.75, -wid * 0.55, len, 0); c.closePath(); c.fillStyle = c2; c.fill();
    c.strokeStyle = 'rgba(225,240,190,0.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(3, 0); c.lineTo(len * 0.9, 0); c.stroke();
  }
  c.restore();
}
const BILL = {
  lamp(c, o) {
    const on = o.lampT || 0;
    ell(c, 0, -7, 72, 16, 0, '#2a2a2c'); ell(c, 0, -13, 68, 13, 0, SHMODE ? '#000' : lg(c, -68, 0, 68, 0, [[0, '#3a3a3e'], [0.4, '#77777d'], [1, '#2a2a2c']]));
    c.fillStyle = SHMODE ? '#000' : lg(c, -6, 0, 6, 0, [[0, '#55555a'], [0.4, '#d6d6db'], [1, '#4a4a4e']]); c.fillRect(-5.5, -508, 11, 498);
    c.beginPath(); c.moveTo(-68, -640); c.lineTo(68, -640); c.lineTo(106, -500); c.ellipse(0, -500, 106, 16, 0, 0, Math.PI); c.lineTo(-68, -640); c.closePath();
    const sc = mix([232, 222, 200], [255, 236, 190], on);
    c.fillStyle = SHMODE ? 'rgba(0,0,0,0.85)' : lg(c, -106, 0, 106, 0, [[0, rgb(mul(sc, 0.8))], [0.4, rgb(mul(sc, 1.04))], [1, rgb(mul(sc, 0.74))]]); c.fill();
    if (!SHMODE) {
      if (on > 0.01) { c.fillStyle = `rgba(255,214,140,${0.45 * on})`; c.fill(); }
      c.strokeStyle = 'rgba(120,100,80,0.18)'; c.lineWidth = 1; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 15, -640); c.lineTo(i * 23, -500); c.stroke(); }
      ell(c, 0, -640, 68, 10, 0, on > 0.2 ? `rgba(255,236,190,${0.5 + on * 0.5})` : '#5b5248');
      if (on > 0.01) { ell(c, 0, -500, 104, 15, 0, `rgba(255,240,200,${0.5 * on})`); }
    }
  },
  plant(c, o) {
    const t = G.t, rs = o.rustle || 0;
    ell(c, 0, -175, 86, 16, 0, '#3f2c1f');
    c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      c.beginPath(); for (let i = 0; i <= 12; i++) { const y = -168 - i * 17, x = Math.sin(i * 0.7 + k * 2.09) * 9; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = SHMODE ? '#000' : (k === 1 ? '#7a5c41' : '#94724f'); c.lineWidth = 9; c.stroke();
    }
    const CL = [[-150, -335, -1.35], [150, -350, 1.25], [-118, -405, -0.85], [112, -420, 0.8], [-52, -478, -0.35], [44, -492, 0.25], [0, -430, 0]];
    CL.forEach(([cx, cy, ang], i) => {
      const sw = Math.sin(t * 1.1 + i * 1.7) * 0.05 + rs * Math.sin(t * 15 + i) * 0.14;
      const px = cx + Math.sin(t * 0.9 + i) * 4 + rs * Math.sin(t * 13 + i * 2) * 8, py = cy;
      c.strokeStyle = SHMODE ? '#000' : '#5c7a37'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -370); c.quadraticCurveTo(px * 0.5, (py - 370) / 2 - 30, px, py); c.stroke();
      const n = 5;
      for (let j = 0; j < n; j++) {
        const a = -Math.PI / 2 + ang + (j - (n - 1) / 2) * 0.46 + sw, len = 80 - Math.abs(j - 2) * 9;
        leaf(c, px, py, a, len, 25, SHMODE ? '#000' : (i % 2 ? '#3f7a34' : '#4b8a3a'), SHMODE ? '#000' : (i % 2 ? '#62a048' : '#6fb052'));
      }
    });
    c.beginPath(); c.moveTo(88, -175); c.lineTo(68, -4); c.quadraticCurveTo(0, 6, -68, -4); c.lineTo(-88, -175); c.ellipse(0, -175, 88, 16, 0, Math.PI, 0, true); c.closePath();
    c.fillStyle = SHMODE ? '#000' : lg(c, -88, 0, 88, 0, [[0, '#d98a5f'], [0.35, '#c96f45'], [1, '#8d4426']]); c.fill();
    if (!SHMODE) {
      c.beginPath(); c.ellipse(0, -175, 92, 18, 0, 0, Math.PI); c.ellipse(0, -160, 90, 16, 0, Math.PI, 0, true); c.closePath(); c.fillStyle = '#d27a50'; c.fill();
      c.strokeStyle = 'rgba(255,220,190,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-60, -150); c.lineTo(-48, -20); c.stroke();
    }
  },
  teddy(c, o) {
    const fur = [176, 122, 74], li = [224, 178, 126], dk = [110, 70, 40];
    const C = v => SHMODE ? '#000' : rgb(v);
    ell(c, -30, -17, 25, 18, 0, C(fur)); ell(c, 30, -17, 25, 18, 0, C(fur));
    ell(c, -40, -64, 15, 29, 0.55, C(mul(fur, 0.92))); ell(c, 40, -64, 15, 29, -0.55, C(mul(fur, 0.92)));
    ell(c, 0, -54, 43, 45, 0, SHMODE ? '#000' : rg(c, -12, -70, 5, 50, [[0, rgb(mul(fur, 1.12))], [1, rgb(mul(fur, 0.82))]]));
    ell(c, 0, -46, 25, 28, 0, C(li));
    ell(c, -34, -15, 13, 11, 0, C(li)); ell(c, 34, -15, 13, 11, 0, C(li));
    ell(c, -27, -140, 14, 14, 0, C(fur)); ell(c, 27, -140, 14, 14, 0, C(fur)); ell(c, -27, -140, 7, 7, 0, C(li)); ell(c, 27, -140, 7, 7, 0, C(li));
    ell(c, 0, -112, 37, 35, 0, SHMODE ? '#000' : rg(c, -10, -125, 4, 42, [[0, rgb(mul(fur, 1.14))], [1, rgb(mul(fur, 0.84))]]));
    if (SHMODE) return;
    c.save(); ell(c, 0, -54, 43, 45); ell(c, 0, -112, 37, 35); c.clip(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.6; c.fillStyle = PAT.fur; c.fillRect(-50, -150, 100, 150); c.restore();
    ell(c, 0, -100, 17, 13, 0, rgb(li)); ell(c, 0, -105, 6.5, 4.8, 0, rgb([50, 32, 22]));
    c.strokeStyle = rgb(dk); c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -100); c.lineTo(0, -94); c.moveTo(-6, -92); c.quadraticCurveTo(-3, -90, 0, -94); c.quadraticCurveTo(3, -90, 6, -92); c.stroke();
    for (const k of [-1, 1]) { ell(c, k * 13, -117, 4.4, 4.6, 0, '#1b120c'); ell(c, k * 13 + 1.5, -118.5, 1.4, 1.4, 0, 'rgba(255,255,255,0.9)'); }
    c.fillStyle = '#c8414b'; c.beginPath(); c.moveTo(0, -76); c.lineTo(-20, -86); c.lineTo(-18, -66); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, -76); c.lineTo(20, -86); c.lineTo(18, -66); c.closePath(); c.fill();
    ell(c, 0, -76, 5, 5, 0, '#a8323b');
  },
  vase(c, o) {
    const t = G.t, rs = o.rustle || 0;
    const ST = [[-16, -205, -0.2, [214, 52, 58]], [10, -218, 0.12, [241, 154, 176]], [-2, -192, -0.02, [243, 195, 60]], [22, -184, 0.34, [246, 238, 226]], [-28, -178, -0.42, [232, 86, 106]]];
    const stemTops = ST.map(([x, y, a, col], i) => { const sw = Math.sin(t * 1.3 + i * 1.9) * 0.03 + rs * Math.sin(t * 16 + i) * 0.1; const L = -y - 30, an = a + sw; return [Math.sin(an) * L, -30 - Math.cos(an) * L, an, col]; });
    c.lineCap = 'round';
    stemTops.forEach(([tx, ty], i) => { c.strokeStyle = SHMODE ? '#000' : '#5f8f3c'; c.lineWidth = 3.4; c.beginPath(); c.moveTo((i - 2) * 4, -10); c.quadraticCurveTo((i - 2) * 3 + tx * 0.2, -110, tx, ty); c.stroke(); });
    leaf(c, -6, -100, -2.0 + Math.sin(t * 1.2) * 0.04, 70, 18, SHMODE ? '#000' : '#5e9440', SHMODE ? '#000' : '#7ab156');
    leaf(c, 6, -96, -1.1 + Math.sin(t * 1.4) * 0.04, 64, 16, SHMODE ? '#000' : '#548a38', SHMODE ? '#000' : '#73aa50');
    c.beginPath(); c.moveTo(-28, -118); c.quadraticCurveTo(-34, -60, -30, -4); c.quadraticCurveTo(0, 4, 30, -4); c.quadraticCurveTo(34, -60, 28, -118); c.closePath();
    c.fillStyle = SHMODE ? 'rgba(0,0,0,0.35)' : 'rgba(205,232,240,0.32)'; c.fill();
    if (!SHMODE) {
      c.save(); c.clip(); c.fillStyle = 'rgba(150,200,212,0.35)'; c.fillRect(-40, -78, 80, 80); ell(c, 0, -78, 31, 5, 0, 'rgba(230,248,252,0.6)'); c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-21, -108); c.quadraticCurveTo(-26, -60, -22, -14); c.stroke();
      c.strokeStyle = 'rgba(160,190,200,0.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-28, -118); c.quadraticCurveTo(-34, -60, -30, -4); c.quadraticCurveTo(0, 4, 30, -4); c.quadraticCurveTo(34, -60, 28, -118); c.stroke();
      ell(c, 0, -118, 28, 5, 0, null); c.stroke(); ell(c, 0, -6, 26, 5, 0, 'rgba(200,230,240,0.5)');
    }
    stemTops.forEach(([tx, ty, an, col]) => {
      c.save(); c.translate(tx, ty); c.rotate(an);
      const C = f => SHMODE ? '#000' : rgb(mul(col, f));
      ell(c, -7, -10, 9, 15, -0.2, C(0.8)); ell(c, 7, -10, 9, 15, 0.2, C(0.8));
      c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(-13, -16, -4, -26); c.quadraticCurveTo(0, -18, 4, -26); c.quadraticCurveTo(13, -16, 10, 0); c.quadraticCurveTo(0, 6, -10, 0); c.fillStyle = SHMODE ? '#000' : lg(c, -10, 0, 10, 0, [[0, rgb(mul(col, 0.92))], [0.5, rgb(mul(col, 1.12))], [1, rgb(mul(col, 0.85))]]); c.fill();
      c.restore();
    });
  },
  fish(c, o) {
    const R = 62, cy = -62, t = G.t;
    c.save(); c.beginPath(); c.arc(0, cy, R, 0, TAU); c.clip();
    c.fillStyle = SHMODE ? 'rgba(0,0,0,0.35)' : 'rgba(215,236,242,0.28)'; c.fillRect(-R, cy - R, R * 2, R * 2);
    c.fillStyle = SHMODE ? 'rgba(0,0,0,0.25)' : lg(c, 0, cy - 34, 0, cy + R, [[0, 'rgba(170,222,232,0.55)'], [1, 'rgba(96,170,186,0.65)']]); c.fillRect(-R, cy - 34, R * 2, R * 2);
    if (!SHMODE) {
      const r = rng(5); for (let i = 0; i < 34; i++) { const px = (r() - 0.5) * 80, py = -4 - r() * 12; if (Math.hypot(px, py - cy) < R - 4) ell(c, px, py, 4 + r() * 3, 3 + r() * 2, 0, ['#d9cbb4', '#b8a58c', '#e8dfcf', '#a9b7c4', '#c9a58e'][(r() * 5) | 0]); }
      c.strokeStyle = '#4f9a48'; c.lineWidth = 3; c.lineCap = 'round';
      for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-26 + k * 8, -10); for (let i = 1; i <= 6; i++) c.lineTo(-26 + k * 8 + Math.sin(t * 1.5 + i + k) * 4, -10 - i * 10); c.stroke(); }
      const F2 = o.fishes || [];
      const order = F2.slice().sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
      for (const f of order) {
        const fx = Math.cos(f.a) * f.r, fy = cy + 6 + Math.sin(f.a * 1.7) * 11, dep = Math.sin(f.a), sc = 0.85 + 0.17 * dep;
        const dir = -Math.sin(f.a) * Math.sign(f.sp) >= 0 ? 1 : -1;
        goldfish(c, fx, fy, sc, dir, t + f.a, f.c, dep < 0 ? 0.75 : 1);
      }
      for (const b of o.bubbles || []) { ell(c, b.x, b.y, b.r, b.r, 0, null); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1; c.stroke(); }
      ell(c, 0, cy - 34, 51, 7, 0, 'rgba(235,252,255,0.55)');
    }
    c.restore();
    if (!SHMODE) {
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, cy, R, -0.95 * Math.PI, -0.05 * Math.PI, true); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 4; c.beginPath(); c.arc(0, cy, R - 9, 1.05 * Math.PI, 1.35 * Math.PI); c.stroke();
      ell(c, 36, cy - 30, 5, 3, 0.6, 'rgba(255,255,255,0.7)');
      ell(c, 0, cy - R * 0.8, 38, 7, 0, null); c.strokeStyle = 'rgba(220,240,245,0.8)'; c.lineWidth = 2; c.stroke();
    }
  },
};
function goldfish(c, x, y, s, dir, t, col, a) {
  c.save(); c.translate(x, y); c.scale(s * dir, s); c.globalAlpha *= a;
  const tw = Math.sin(t * 9) * 0.35;
  c.save(); c.translate(-11, 0); c.rotate(tw);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-8, -12, -20, -16, -22, -8); c.quadraticCurveTo(-14, -2, -20, 6); c.bezierCurveTo(-18, 14, -8, 10, 0, 0); c.fillStyle = 'rgba(255,150,90,0.75)'; c.fill(); c.restore();
  ell(c, 0, 0, 14, 8, 0, lg(c, 0, -8, 0, 8, [[0, '#ff9d4a'], [1, col]]));
  c.fillStyle = 'rgba(255,170,110,0.8)'; c.beginPath(); c.moveTo(-4, -7); c.quadraticCurveTo(2, -14, 6, -7); c.fill();
  ell(c, 8, -2, 1.8, 1.8, 0, '#111');
  c.restore();
}
function drawBill(c, o, x, h, z, k, sx, sy, rot) {
  bill(c, x, h, z, k, cc => BILL[o.type](cc, o), { sx, sy, rot, piv: o.def.h * 0.55 });
}

// ============ 壁の品物（スプライト） ============
const SPR = {};
function bakeSprites() {
  const R = 1.0 * K * DPR; // 1単位あたりのピクセル
  for (const key of ['clock', 'art']) {
    const d = DEFS[key], pad = 10;
    const cvs = mkCanvas((d.w + pad * 2) * R, (d.h + pad * 2) * R), g = cvs.getContext('2d');
    g.setTransform(R, 0, 0, R, pad * R, pad * R);
    if (key === 'clock') drawClockFace(g, d); else drawArt(g, d);
    SPR[key] = { c: cvs, pad };
  }
}
function drawClockFace(g, d) {
  const cx = d.w / 2, cy = d.h / 2;
  ell(g, cx, cy, 75, 75, 0, rg(g, cx - 20, cy - 25, 10, 80, [[0, '#c08a58'], [0.7, '#8e5d36'], [1, '#5d3b22']]));
  ell(g, cx, cy, 66, 66, 0, '#6e4a2c');
  ell(g, cx, cy, 63, 63, 0, rg(g, cx - 15, cy - 20, 5, 66, [[0, '#fffdf8'], [1, '#ebe5da']]));
  g.strokeStyle = '#2e2a26'; g.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU, big = i % 5 === 0, r0 = big ? 47 : 54, r1 = 58;
    g.lineWidth = big ? (i % 15 === 0 ? 4.5 : 3) : 1;
    g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); g.stroke();
  }
}
function crayon(g, r, pts, col, w, passes = 3) {
  for (let p = 0; p < passes; p++) {
    g.beginPath(); pts.forEach((q, i) => { const jx = (r() - 0.5) * w * 0.6, jy = (r() - 0.5) * w * 0.6; i ? g.lineTo(q[0] + jx, q[1] + jy) : g.moveTo(q[0] + jx, q[1] + jy); });
    g.strokeStyle = col; g.globalAlpha = 0.5; g.lineWidth = w * (0.6 + r() * 0.5); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }
  g.globalAlpha = 1;
}
function scrib(g, r, x0, y0, x1, y1, col, w, dens) { const pts = []; let y = y0, dir = 1; while (y < y1) { pts.push([dir > 0 ? x0 : x1, y]); y += dens; dir *= -1; } crayon(g, r, pts, col, w, 2); }
function circ(cx, cy, rx, ry, n = 18) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; }
function drawArt(g, d) {
  const r = rng(77), W2 = d.w, H2 = d.h;
  g.fillStyle = lg(g, 0, 0, W2, H2, [[0, '#b07a4c'], [0.5, '#8c5a34'], [1, '#6b4326']]); g.fillRect(0, 0, W2, H2);
  g.fillStyle = 'rgba(255,230,190,0.25)'; g.fillRect(0, 0, W2, 4); g.fillRect(0, 0, 4, H2);
  g.fillStyle = '#f7f3ea'; g.fillRect(14, 14, W2 - 28, H2 - 28);
  const x0 = 22, y0 = 22, w = W2 - 44, h = H2 - 44;
  g.fillStyle = '#fdfaf1'; g.fillRect(x0, y0, w, h);
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  scrib(g, r, x0 + 4, y0 + 4, x0 + w - 4, y0 + h * 0.5, '#86c3ea', 5, 7);
  // 虹
  ['#e8473e', '#f39a2f', '#f5d33c', '#5cb85c', '#4a8fd8'].forEach((col, i) => { const pts = []; for (let k = 0; k <= 16; k++) { const a = Math.PI + k / 16 * Math.PI; pts.push([x0 + 46 + Math.cos(a) * (52 - i * 6), y0 + h * 0.64 + Math.sin(a) * (52 - i * 6)]); } crayon(g, r, pts, col, 5, 2); });
  // 太陽
  const sx = x0 + w * 0.84, sy = y0 + 28;
  for (let k = 0; k < 4; k++) crayon(g, r, circ(sx, sy, 15 - k * 4, 15 - k * 4), '#f6c531', 6, 1);
  crayon(g, r, circ(sx, sy, 16, 16), '#f08a2b', 2.5, 1);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; crayon(g, r, [[sx + Math.cos(a) * 21, sy + Math.sin(a) * 21], [sx + Math.cos(a) * 30, sy + Math.sin(a) * 30]], '#f08a2b', 3, 1); }
  // 草
  scrib(g, r, x0, y0 + h * 0.74, x0 + w, y0 + h, '#78c25a', 5, 6);
  // 家
  const hx = x0 + w * 0.36, hy = y0 + h * 0.44, hw = 58, hh = 46;
  scrib(g, r, hx + 2, hy + 2, hx + hw - 2, hy + hh, '#f4d36b', 5, 5);
  crayon(g, r, [[hx, hy], [hx + hw, hy], [hx + hw, hy + hh], [hx, hy + hh], [hx, hy]], '#9a6a3c', 3, 1);
  scrib(g, r, hx - 4, hy - 26, hx + hw + 4, hy - 2, '#e2473f', 4, 4);
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(hx - 8, hy - 30); g.lineTo(hx + hw / 2, hy - 30); g.lineTo(hx - 8, hy); g.fill(); g.beginPath(); g.moveTo(hx + hw + 8, hy - 30); g.lineTo(hx + hw / 2, hy - 30); g.lineTo(hx + hw + 8, hy); g.fill(); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#86c3ea'; g.fillRect(hx + hw / 2 - 12, hy - 30, 24, 3); // 空の塗り直し
  crayon(g, r, [[hx - 6, hy], [hx + hw / 2, hy - 28], [hx + hw + 6, hy]], '#b8322d', 3, 1);
  scrib(g, r, hx + 8, hy + 14, hx + 24, hy + 28, '#7ac0ef', 3, 3);
  scrib(g, r, hx + 34, hy + 20, hx + 48, hy + hh, '#8a5a32', 4, 3);
  // 人（お母さん・女の子）とねこ
  const person = (px, base, sc, dress, hair, pig) => {
    const hy2 = base - 62 * sc;
    crayon(g, r, [[px - 14 * sc, base - 18 * sc], [px, hy2 + 14 * sc], [px + 14 * sc, base - 18 * sc], [px - 14 * sc, base - 18 * sc]], dress, 5 * sc, 3);
    scrib(g, r, px - 9 * sc, hy2 + 18 * sc, px + 9 * sc, base - 20 * sc, dress, 4 * sc, 3 * sc);
    crayon(g, r, [[px - 5 * sc, base - 18 * sc], [px - 6 * sc, base]], '#6b4a30', 2.5, 1); crayon(g, r, [[px + 5 * sc, base - 18 * sc], [px + 6 * sc, base]], '#6b4a30', 2.5, 1);
    crayon(g, r, circ(px, hy2, 9 * sc, 9 * sc), '#f2c49e', 5 * sc, 2);
    crayon(g, r, circ(px, hy2, 10 * sc, 10 * sc, 14).slice(8, 15), hair, 4 * sc, 2);
    if (pig) { crayon(g, r, circ(px - 12 * sc, hy2 - 2 * sc, 3 * sc, 4 * sc), hair, 3, 1); crayon(g, r, circ(px + 12 * sc, hy2 - 2 * sc, 3 * sc, 4 * sc), hair, 3, 1); }
    else crayon(g, r, [[px - 10 * sc, hy2], [px - 12 * sc, hy2 + 16 * sc]], hair, 4 * sc, 2);
    g.fillStyle = '#3a2a20'; g.fillRect(px - 4 * sc, hy2 - 2 * sc, 2, 2); g.fillRect(px + 3 * sc, hy2 - 2 * sc, 2, 2);
    crayon(g, r, [[px - 3 * sc, hy2 + 4 * sc], [px, hy2 + 5.5 * sc], [px + 3 * sc, hy2 + 4 * sc]], '#d0504a', 1.2, 1);
    return hy2;
  };
  const base = y0 + h * 0.9;
  const m = person(x0 + w * 0.66, base, 1.0, '#9b6fc0', '#6b4226', false);
  const gq = person(x0 + w * 0.79, base, 0.7, '#f08ab0', '#4a2e1c', true);
  crayon(g, r, [[x0 + w * 0.66 + 12, m + 30], [x0 + w * 0.79 - 9, gq + 26]], '#f2c49e', 2.5, 1);
  const cx = x0 + w * 0.92, cb = base;
  crayon(g, r, circ(cx, cb - 8, 7, 8), '#f09a3e', 4, 2); crayon(g, r, circ(cx, cb - 20, 6, 6), '#f09a3e', 4, 2);
  crayon(g, r, [[cx - 5, cb - 24], [cx - 4, cb - 30], [cx - 1, cb - 25]], '#f09a3e', 2, 1); crayon(g, r, [[cx + 5, cb - 24], [cx + 4, cb - 30], [cx + 1, cb - 25]], '#f09a3e', 2, 1);
  crayon(g, r, [[cx + 6, cb - 4], [cx + 13, cb - 10], [cx + 12, cb - 18]], '#f09a3e', 2.5, 1);
  for (let i = 0; i < 5; i++) { const fx = x0 + 18 + i * 30 + r() * 10, fy = y0 + h * 0.82 + r() * 10; crayon(g, r, [[fx, fy], [fx, fy + 12]], '#3f8f3a', 2, 1); crayon(g, r, circ(fx, fy, 3, 3, 8), ['#e8473e', '#f5d33c', '#ef7fb0'][i % 3], 4, 1); }
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.35; g.fillStyle = g.createPattern(TEX.paper, 'repeat'); g.fillRect(x0, y0, w, h);
  g.restore();
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; g.strokeRect(14, 14, W2 - 28, H2 - 28);
}
function drawWallItem(c, o, X, Y, sc, rot) {
  const d = o.def, sp = SPR[o.type]; if (!sp) return;
  c.save(); c.translate(X, Y - d.h / 2 * sc); c.rotate(rot || 0);
  if (!SHMODE) { c.shadowColor = 'rgba(40,25,10,0.32)'; c.shadowBlur = 9 * K * DPR * sc / SW; c.shadowOffsetX = 2 * K * DPR; c.shadowOffsetY = 5 * K * DPR * sc / SW; }
  c.drawImage(sp.c, -(d.w / 2 + sp.pad) * sc, -sp.pad * sc, (d.w + sp.pad * 2) * sc, (d.h + sp.pad * 2) * sc);
  c.shadowColor = 'rgba(0,0,0,0)'; c.shadowBlur = 0; c.shadowOffsetX = 0; c.shadowOffsetY = 0;
  if (o.type === 'clock' && !SHMODE) {
    const dt = new Date(), spin = (o.spin || 0) * TAU * 2;
    const s = dt.getSeconds() + Math.min(1, (dt.getMilliseconds() / 1000) * 8) - 1 + 1;
    const mm = dt.getMinutes() + dt.getSeconds() / 60, hh = dt.getHours() % 12 + mm / 60;
    c.translate(0, d.h / 2 * sc); c.scale(sc, sc);
    const hand = (a, len, w2, col, tail) => { c.save(); c.rotate(a); c.strokeStyle = col; c.lineWidth = w2; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, tail); c.lineTo(0, -len); c.stroke(); c.restore(); };
    c.shadowColor = 'rgba(0,0,0,0.25)'; c.shadowOffsetY = 2 * K * DPR; c.shadowBlur = 2 * K * DPR;
    hand(hh / 12 * TAU + spin * 0.5, 33, 5.5, '#2a2622', 6);
    hand(mm / 60 * TAU + spin, 48, 3.6, '#2a2622', 8);
    hand(s / 60 * TAU + spin * 2, 52, 1.5, '#c43c31', 14);
    c.shadowColor = 'rgba(0,0,0,0)';
    ell(c, 0, 0, 4, 4, 0, '#2a2622'); ell(c, 0, 0, 1.8, 1.8, 0, '#c43c31');
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 54, 1.1 * Math.PI, 1.45 * Math.PI); c.stroke();
  }
  c.restore();
}

// ============ 段ボール ============
const KRAFT = [196, 152, 104], KRAFT_IN = [214, 184, 142];
function drawCardboard(c, b) {
  const fold = b.state === 'fold' ? clamp(b.foldT, 0, 2) : 0;
  const wig = b.wig, dx = Math.sin(G.t * 38) * 7 * wig, hop = Math.abs(Math.sin(G.t * 19)) * 10 * wig + (b.hop || 0);
  const flat = easeInOut((fold - 0.3) / 0.6);
  const x = b.x + dx, z = b.z, w = b.w * (1 + flat * 0.3), d = b.d * (1 + flat * 0.2), h = b.h * (1 - flat * 0.95);
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, h0 = hop, h1 = h0 + h, zc = z;
  const ot = b.state === 'closed' ? 0 : b.openT;
  let tb = 200 * easeOut(ot / 0.45), tf = 205 * easeOut((ot - 0.08) / 0.45), ts = 112 * easeOut((ot - 0.15) / 0.45);
  if (fold > 0) { const u = easeInOut(fold / 0.5); tb = lerp(tb, 180, u); tf = lerp(tf, 180, u); ts = lerp(ts, 180, u); }
  const RAD = DEG, L = d / 2, Ls = Math.min(w, d) * 0.45;
  const flapQ = (A, B, dir) => [A, B, [B[0] + dir[0], B[1] + dir[1], B[2] + dir[2]], [A[0] + dir[0], A[1] + dir[1], A[2] + dir[2]]];
  const flaps = [];
  { const th = tb * RAD; flaps.push({ id: 'b', q: flapQ([x0, h1, z1], [x1, h1, z1], [0, Math.sin(th) * L, -Math.cos(th) * L]), n: [0, Math.cos(th), Math.sin(th)], out: tb > 90 }); }
  { const th = tf * RAD; flaps.push({ id: 'f', q: flapQ([x0, h1, z0], [x1, h1, z0], [0, Math.sin(th) * L, Math.cos(th) * L]), n: [0, Math.cos(th), -Math.sin(th)], out: tf > 90 }); }
  if (ot > 0) {
    const th = ts * RAD;
    flaps.push({ id: 'l', q: flapQ([x0, h1, z0 + 6], [x0, h1, z1 - 6], [Math.cos(th) * Ls, Math.sin(th) * Ls, 0]), n: [-Math.sin(th), Math.cos(th), 0], out: ts > 90, side: 'left' });
    flaps.push({ id: 'r', q: flapQ([x1, h1, z0 + 6], [x1, h1, z1 - 6], [-Math.cos(th) * Ls, Math.sin(th) * Ls, 0]), n: [Math.sin(th), Math.cos(th), 0], out: ts > 90, side: 'right' });
  }
  const leftVis = x0 > 0, rightVis = x1 < 0;
  const drawFlap = (f) => {
    const sp = f.q.map(p => P(p[0], p[1], p[2]));
    if (SHMODE) { fillP(c, sp, '#000'); return; }
    const m = [(f.q[0][0] + f.q[2][0]) / 2, (f.q[0][1] + f.q[2][1]) / 2, (f.q[0][2] + f.q[2][2]) / 2];
    const v = [-m[0], CAMH - m[1], -m[2]], outer = f.n[0] * v[0] + f.n[1] * v[1] + f.n[2] * v[2] > 0;
    const lit = 0.72 + 0.3 * Math.max(0, outer ? f.n[1] : -f.n[1]);
    fillP(c, sp, rgb(mul(outer ? KRAFT : KRAFT_IN, lit))); texP(c, sp, PAT.card, outer ? 0.6 : 0.3);
    c.strokeStyle = 'rgba(90,60,30,0.35)'; c.lineWidth = 0.8; path(c, sp); c.stroke();
    if (outer && (f.id === 'b' || f.id === 'f') && b.tape) { // テープの半分
      const tq = [lerp(0, 1, 0)];
      void tq;
      const A = f.q[0], B = f.q[1], Cq = f.q[2], D = f.q[3], u0 = 1 - 25 / L;
      const T1 = [lerp(A[0], D[0], u0), lerp(A[1], D[1], u0), lerp(A[2], D[2], u0)], T2 = [lerp(B[0], Cq[0], u0), lerp(B[1], Cq[1], u0), lerp(B[2], Cq[2], u0)];
      fillP(c, [P(...T1), P(...T2), P(...Cq), P(...D)], 'rgba(170,120,70,0.75)');
    }
  };
  const hidden = f => f.side && f.out && ((f.side === 'left' && !leftVis) || (f.side === 'right' && !rightVis));
  // 後ろ側のふた
  for (const f of flaps) if ((f.id === 'b' && f.out) || hidden(f)) drawFlap(f);
  // 箱本体
  for (const fc of cuboidFaces(x0, x1, h0, h1, z0, z1)) {
    if (fc.n === 'top') continue;
    if (SHMODE) { fillP(c, fc.p, '#000'); continue; }
    const k = fc.n === 'front' ? 0.86 : 0.74 + (b.sunlit || 0) * 0.1;
    fillP(c, fc.p, rgb(mul(KRAFT, k))); texP(c, fc.p, PAT.card, 0.6);
    c.strokeStyle = 'rgba(80,50,25,0.3)'; c.lineWidth = 0.8; path(c, fc.p); c.stroke();
  }
  if (!SHMODE && b.tape) { // 横のテープ
    for (const sx of [x0, x1]) {
      if ((sx === x0 && !leftVis) || (sx === x1 && !rightVis)) continue;
      fillP(c, [P(sx, h1, zc - 25), P(sx, h1, zc + 25), P(sx, h1 - 60, zc + 25), P(sx, h1 - 60, zc - 25)], 'rgba(170,120,70,0.75)');
    }
  }
  const top = [P(x0, h1, z1), P(x1, h1, z1), P(x1, h1, z0), P(x0, h1, z0)];
  if (ot > 0 && h > 6) {
    if (SHMODE) fillP(c, top, '#000');
    else {
      c.save(); path(c, top); c.clip();
      const fl = clamp(flat * 1.6, 0, 1);
      fillP(c, top, fl > 0 ? rgb(mix([58, 40, 23], mul(KRAFT_IN, 0.82), fl)) : '#3a2817');
      if (fl > 0.6) { c.restore(); texP(c, top, PAT.card, 0.4); c.save(); path(c, top); c.clip(); }
      if (fl < 0.6) {
      fillP(c, [P(x0, h1, z1 - 2), P(x1, h1, z1 - 2), P(x1, h0 + 4, z1 - 2), P(x0, h0 + 4, z1 - 2)], lg(c, 0, P(0, h1, z1)[1], 0, P(0, h0, z1)[1], [[0, '#8a6440'], [1, '#3e2a18']]));
      if (x0 > 0) fillP(c, [P(x1 - 2, h1, z0), P(x1 - 2, h1, z1), P(x1 - 2, h0 + 4, z1), P(x1 - 2, h0 + 4, z0)], '#6a4a2c');
      else if (x1 < 0) fillP(c, [P(x0 + 2, h1, z1), P(x0 + 2, h1, z0), P(x0 + 2, h0 + 4, z0), P(x0 + 2, h0 + 4, z1)], '#6a4a2c');
      }
      c.restore();
      c.strokeStyle = '#e2c79e'; c.lineWidth = 1.6; path(c, top); c.stroke();
    }
  }
  for (const f of flaps) if (!((f.id === 'b' && f.out) || hidden(f))) {
    if (ot === 0 && (f.id === 'b' || f.id === 'f')) { // 閉じた状態
      drawFlap(f);
    } else drawFlap(f);
  }
  if (ot === 0 && !SHMODE && b.tape) {
    fillP(c, [P(x0 - 1, h1 + 0.5, zc + 25), P(x1 + 1, h1 + 0.5, zc + 25), P(x1 + 1, h1 + 0.5, zc - 25), P(x0 - 1, h1 + 0.5, zc - 25)], 'rgba(170,120,70,0.78)');
    const a = P(x0, h1, zc - 25), bq = P(x1, h1, zc - 25); c.strokeStyle = 'rgba(255,235,200,0.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(bq[0], bq[1]); c.stroke();
    const s0 = P(x0, h1, zc), s1 = P(x1, h1, zc); c.strokeStyle = 'rgba(70,45,20,0.3)'; c.beginPath(); c.moveTo(s0[0], s0[1]); c.lineTo(s1[0], s1[1]); c.stroke();
  }
  // 当たり判定用
  const all = [P(x0, h0, z0), P(x1, h0, z0), P(x0, h1, z1), P(x1, h1, z1), P(x0, h1, z0), P(x1, h1, z0)];
  for (const f of flaps) for (const p of f.q) all.push(P(p[0], p[1], p[2]));
  b.bb = bboxOf(all);
}
