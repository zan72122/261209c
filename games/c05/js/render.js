'use strict';
// ============ 描画 ============
let lb = null, lctx = null, gl = null, glx = null;
let HITS = [], BEAMS = [];
const MOTES = []; for (let i = 0; i < 90; i++) MOTES.push({ x: 260 + Math.random() * 1080, y: 120 + Math.random() * 860, vx: 0, vy: 0, r: 0.6 + Math.random() * 1.7, ph: Math.random() * TAU });
const PARTS = [];

function pushHit(kind, ref, bb, poly, pad) { HITS.push({ kind, ref, bb, poly, pad }); }
function objK(o) { return o.state === 'hover' ? 0.25 + 0.75 * easeOutBack(o.popT / 0.55) : 1; }

function objBB(o, x, h, z, k) {
  const d = o.def;
  if (d.kind === 'wall') {
    if (o.onWall) { const p = P(x, h, ZB), s = o.wsc || SW; return [p[0] - d.w / 2 * s, p[1] - d.h / 2 * s, p[0] + d.w / 2 * s, p[1] + d.h / 2 * s]; }
    const p = P(x, h, z), s = F / z * k; return [p[0] - d.w / 2 * s, p[1] - d.h * s, p[0] + d.w / 2 * s, p[1]];
  }
  if (o.type === 'rug') { if (o.rolled) { const p = P(x, h, z), s = F / z * k; return [p[0] - d.r * s, p[1] - 80 * s, p[0] + d.r * s, p[1]]; } return bboxOf(rugPoly(x, z, d.r, h, 16)); }
  if (IS3D[o.type]) { const w = d.w * k / 2, dd = d.d * k / 2, H2 = d.h * k; return bboxOf([P(x - w, h, z - dd), P(x + w, h, z - dd), P(x - w, h + H2, z + dd), P(x + w, h + H2, z + dd), P(x - w, h + H2, z - dd), P(x + w, h + H2, z - dd)]); }
  const p = P(x, h, z), s = F / z * k; return [p[0] - d.w / 2 * s, p[1] - d.h * s, p[0] + d.w / 2 * s, p[1]];
}

function drawObj(c, o, kOverride) {
  const k = kOverride || objK(o), sq = o.sq || 0, sx = 1 + sq * 0.5, sy = 1 - sq;
  const x = o.x, h = o.h + (o.hopH || 0), z = o.z;
  switch (o.type) {
    case 'sofa': drawSofa(c, o, x, h, z, k * sx, k * sy); break;
    case 'table': drawTable(c, o, x, h, z, k * sx, k * sy); break;
    case 'shelf': drawShelf(c, o, x, h, z, k * sx, k * sy); break;
    case 'books': drawBooks(c, o, x, h, z, k * sx, k * sy); break;
    case 'rug': if (o.rolled) bill(c, x, h, z, k, cc => drawRugRoll(cc, o.def.r, 36)); else drawRug(c, o, x, z, h); break;
    case 'clock': case 'art':
      if (o.onWall) { const p = P(x, h, ZB); drawWallItem(c, o, p[0], p[1], o.wsc || SW, o.swing || 0); }
      else { const p = P(x, h, z), s = F / z * k; drawWallItem(c, o, p[0], p[1] - o.def.h / 2 * s, s, Math.sin(G.t * 1.6 + o.id) * 0.04); }
      break;
    default: drawBill(c, o, x, h, z, k, sx, sy, o.tilt || 0);
  }
  if (!SHMODE) o.bb = objBB(o, x, h, z, k);
}

function contactShadow(c, x, h, z, w, d, a) {
  const pf = P(x, h, z - d / 2), pb = P(x, h, z + d / 2), s = F / z;
  const rx = w / 2 * s * 1.08, ry = Math.max(2, (pf[1] - pb[1]) / 2 * 1.15), cy = (pf[1] + pb[1]) / 2;
  c.save(); c.translate(pf[0], cy); c.scale(1, ry / rx);
  c.fillStyle = rg(c, 0, 0, rx * 0.15, rx, [[0, `rgba(35,22,12,${a})`], [0.65, `rgba(35,22,12,${a * 0.55})`], [1, 'rgba(35,22,12,0)']]);
  c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
}
function footW(o) { const d = o.def; return [(d.fw || d.w), (d.fd || d.d)]; }

// ---- 影（光バッファへ） ----
function shadowCubs(o, x, h, z) {
  switch (o.type) {
    case 'sofa': return [[x - 310, x + 310, h + 40, h + 214, z - 165, z + 165], [x - 230, x + 230, h + 150, h + 330, z + 70, z + 165], [x - 310, x - 228, h + 40, h + 252, z - 165, z + 165], [x + 228, x + 310, h + 40, h + 252, z - 165, z + 165]];
    case 'table': { const L = [[x - 210, x + 210, h + 150, h + 172, z - 130, z + 130]]; for (const lx of [x - 184, x + 184]) for (const lz of [z - 104, z + 104]) L.push([lx - 13, lx + 13, h, h + 150, lz - 13, lz + 13]); return L; }
    case 'shelf': return [[x - 190, x + 190, h, h + 320, z - 70, z + 70]];
    case 'books': return [[x - 65, x + 65, h, h + 46, z - 48, z + 48]];
  }
  return [];
}
function cubShadow(c, q) {
  const pts = [];
  for (const xx of [q[0], q[1]]) for (const zz of [q[4], q[5]]) for (const hh of [q[2], q[3]]) pts.push([xx - hh * SUN.lxly, zz - hh * SUN.lzly]);
  let hl = clipHalf(hull(pts), p => p[1] - 520); if (hl.length < 3) return;
  fillP(c, hl.map(p => P(p[0], 0, p[1])), '#000');
}
function billShadow(c, x, h, z, Hh, fn) {
  const ox = x - h * SUN.lxly, oz = z - h * SUN.lzly; if (oz < 560) return;
  const tz = Math.max(380, z - (h + Hh) * SUN.lzly), tx = x - (h + Hh) * SUN.lxly;
  const O = P(ox, 0, oz), U = P(ox + 100, 0, oz), T = P(tx, 0, tz);
  c.save(); c.transform((U[0] - O[0]) / 100, (U[1] - O[1]) / 100, -(T[0] - O[0]) / Hh, -(T[1] - O[1]) / Hh, O[0], O[1]); fn(c); c.restore();
}
function castShadow(c, o) {
  if (o.def.kind === 'wall' || o.type === 'rug') return;
  const h = o.h + (o.hopH || 0);
  if (IS3D[o.type]) { for (const q of shadowCubs(o, o.x, h, o.z)) cubShadow(c, q); }
  else billShadow(c, o.x, h, o.z, o.def.h, cc => BILL[o.type](cc, o));
}

// ---- 光バッファ ----
function buildLight(roots, extra) {
  const c = lctx;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, lb.width, lb.height);
  c.setTransform(K * LBS, 0, 0, K * LBS, OX * LBS, OY * LBS);
  BEAMS = [];
  const zg = ZB + WD, I = SUN.I;
  const worldPolys = [];
  for (const [a, b] of apertures()) {
    const wq = [[a, GH0], [b, GH0], [b, GH1], [a, GH1]];
    let fl = wq.map(([x, h]) => [x - h * SUN.lxly, zg - h * SUN.lzly]);
    fl = clipHalf(fl, p => p[1] - 520); fl = clipHalf(fl, p => p[0] + RHW); fl = clipHalf(fl, p => RHW - p[0]); fl = clipHalf(fl, p => ZB - p[1]);
    if (fl.length < 3) continue;
    const fs = fl.map(p => P(p[0], 0, p[1])), ws = wq.map(([x, h]) => P(x, h, zg));
    BEAMS.push({ win: ws, floor: fs, hull: hull(ws.concat(fs)) });
    worldPolys.push(fl);
    fillP(c, fs, rgb(SUN.col, I));
  }
  if (worldPolys.length) {
    // 木もれ日（窓の外の葉の影）
    let mx = 0, mz = 0, n = 0; for (const wp of worldPolys) for (const p of wp) { mx += p[0]; mz += p[1]; n++; } mx /= n; mz /= n;
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 8; i++) {
      const wx = mx + Math.sin(G.t * 0.21 + i * 2.3) * 200 + Math.sin(G.t * 0.7 + i) * 18, wz = mz + Math.cos(G.t * 0.17 + i * 1.7) * 160 + Math.cos(G.t * 0.6 + i * 3) * 14;
      if (wz < 600) continue;
      const p = P(wx, 0, wz), s = F / wz, r = (50 + (i % 3) * 22) * s;
      c.save(); c.translate(p[0], p[1]); c.scale(1, 0.42);
      c.fillStyle = rg(c, 0, 0, 0, r, [[0, `rgba(0,0,0,${0.32 * (1 - LS.tod * 0.6)})`], [1, 'rgba(0,0,0,0)']]); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore();
    }
    // 物の影
    c.globalAlpha = 0.84; SHMODE = true;
    for (const o of roots) castShadow(c, o);
    for (const o of extra) castShadow(c, o);
    billShadow(c, CAT_X, SILL_H, CAT_Z, 170, cc => { const p = CAT.stretch; void p; drawCat(cc, '#000'); });
    for (const o of objs) if (o.parent === SILL && o.state === 'placed') castShadow(c, o);
    SHMODE = false; c.globalAlpha = 1;
  }
  // スタンドライトの光だまり
  c.globalCompositeOperation = 'lighter';
  for (const o of objs) if (o.type === 'lamp' && o.lampT > 0.01 && o.state !== 'hover') {
    const p = P(o.x, 0, o.z), s = F / o.z, r = 360 * s;
    c.save(); c.translate(p[0], p[1]); c.scale(1, 0.36);
    c.fillStyle = rg(c, 0, 0, 0, r, [[0, `rgba(255,196,120,${0.42 * o.lampT})`], [1, 'rgba(255,196,120,0)']]); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore();
  }
  // 手前の物で光をさえぎる
  c.globalCompositeOperation = 'destination-out'; SHMODE = true;
  for (const b of boxes) if (b.state !== 'gone') drawCardboard(c, b);
  for (const o of roots) { drawObj(c, o); for (const ch of childrenOf(o)) drawObj(c, ch); }
  for (const o of extra) drawObj(c, o);
  SHMODE = false;
  c.globalCompositeOperation = 'source-over';
}

function childrenOf(owner) {
  const L = [];
  for (const o of objs) if ((o.parent === owner && o.state === 'placed') || (o.state === 'fall' && o.fall && o.fall.owner === owner)) L.push(o);
  return L.sort((a, b) => b.z - a.z);
}

function drawFloorReflection(c) {
  const I = SUN.I * LS.open; if (I < 0.02) return;
  const a = P(GX0, 0, ZB), b = P(GX1, 0, ZB), y = a[1];
  c.save(); c.globalCompositeOperation = 'screen';
  c.fillStyle = lg(c, 0, y, 0, y + 170, [[0, rgb(mix(SUN.col, [255, 255, 255], 0.3), 0.16 * I)], [1, rgb(SUN.col, 0)]]);
  c.beginPath(); c.moveTo(a[0], y); c.lineTo(b[0], y); c.lineTo(b[0] + 20, y + 170); c.lineTo(a[0] - 20, y + 170); c.fill();
  c.restore();
}

function surfacePoly(sf) { return [P(sf.x0, sf.h, sf.z1), P(sf.x1, sf.h, sf.z1), P(sf.x1, sf.h, sf.z0), P(sf.x0, sf.h, sf.z0)]; }

function render(dt) {
  computeLight();
  HITS = [];
  const c = ctx;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.fillStyle = '#1b1713'; c.fillRect(0, 0, cv.width, cv.height);
  stageT(c);
  drawOutside(c, dt);
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0); stageT(c);
  drawGlass(c);
  drawFloorReflection(c);

  // ラグ
  for (const o of objs) if (o.type === 'rug' && !o.rolled && (o.state === 'placed' || o.state === 'fall')) {
    drawRug(c, o, o.x, o.z, 0); const poly = rugPoly(o.x, o.z, o.def.r, 9, 24); o.bb = bboxOf(poly); pushHit('obj', o, o.bb, poly, 4);
  }
  // 床の物
  const roots = [];
  for (const o of objs) {
    if (o.def.kind === 'wall' || o.type === 'rug' || o.parent) continue;
    if (o.state === 'placed' || (o.state === 'fall' && !o.fall.owner)) roots.push(o);
  }
  // 接地の影
  for (const b of boxes) if (b.state !== 'gone') contactShadow(c, b.x, 0, b.z, b.w, b.d, 0.42 * (b.alpha ?? 1));
  for (const o of roots) { const [fw, fd] = footW(o); contactShadow(c, o.x, 0, o.z, fw, fd, 0.4 * clamp(1 - o.h / 300, 0.2, 1)); }
  // 壁の物
  for (const o of objs) if (o.def.kind === 'wall' && o.onWall && o.state !== 'drag') { drawObj(c, o); pushHit('obj', o, o.bb); }
  // 窓台とねこ
  const sill = objs.filter(o => (o.parent === SILL && o.state === 'placed') || (o.state === 'fall' && o.fall && o.fall.owner === SILL)).sort((a, b) => b.z - a.z);
  for (const o of sill) { const [fw, fd] = footW(o); contactShadow(c, o.x, SILL_H, o.z, fw * 0.9, fd * 0.6, 0.35); drawObj(c, o); pushHit('obj', o, o.bb); }
  drawCatAt(c, null); pushHit('cat', CAT, CAT.bb, null, 8);
  drawCurtains(c);
  for (const poly of CUR_POLYS) pushHit('curtain', null, bboxOf(poly), null, 0);
  // 床の物を奥から順に
  const L = [];
  for (const b of boxes) if (b.state !== 'gone') L.push({ z: b.z, b });
  for (const o of roots) L.push({ z: o.z, o });
  L.sort((a, b) => b.z - a.z);
  for (const e of L) {
    if (e.b) {
      c.save(); c.globalAlpha = e.b.alpha ?? 1; drawCardboard(c, e.b); c.restore();
      if (e.b.state !== 'fold') pushHit('box', e.b, e.b.bb, null, 16);
    } else {
      drawObj(c, e.o); pushHit('obj', e.o, e.o.bb);
      if (e.o.def.surf) for (const ch of childrenOf(e.o)) {
        const [fw, fd] = footW(ch); contactShadow(c, ch.x, e.o.h + e.o.def.surf.h, ch.z, fw * 0.9, fd * 0.7, 0.35);
        drawObj(c, ch); pushHit('obj', ch, ch.bb);
      }
    }
  }
  // 手に持っている物・箱から出た物（いちばん手前）
  const top = objs.filter(o => o.state === 'hover' || o.state === 'drag').sort((a, b) => (a.state === 'drag') - (b.state === 'drag') || b.z - a.z);
  for (const o of top) {
    if (o.state === 'hover') {
      const b = o.box; contactShadow(c, o.x, b.h, b.z, Math.min(b.w, footW(o)[0]) * 0.8, b.d * 0.6, 0.3 * clamp(o.popT * 2, 0, 1));
    } else if (o.def.kind === 'small' && o.land) {
      const ld = o.land, [fw, fd] = footW(o);
      if (ld.sf) { const sp = surfacePoly(ld.sf), pulse = 0.5 + 0.5 * Math.sin(G.t * 6); c.save(); fillP(c, sp, `rgba(255,236,190,${0.12 + 0.1 * pulse})`); c.strokeStyle = `rgba(255,226,160,${0.5 + 0.3 * pulse})`; c.lineWidth = 2.5; c.stroke(); c.restore(); }
      contactShadow(c, ld.x, ld.h, ld.z, fw, fd, 0.45 * clamp(1 - (o.h - ld.h) / 500, 0.25, 1));
    } else if (o.def.kind !== 'wall') {
      const [fw, fd] = o.type === 'rug' ? [o.def.r * 2, o.def.r * 2] : footW(o);
      contactShadow(c, o.x, 0, o.z, fw, fd, 0.45 * clamp(1 - o.h / 500, 0.25, 1));
    }
    drawObj(c, o); pushHit('obj', o, o.bb, null, 18);
  }
  // 手がかり（ゴースト）
  if (HINT.ghost) drawGhost(c);

  // ---- 環境光（乗算） ----
  const A = SUN.amb;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (A[0] < 0.995 || A[1] < 0.995 || A[2] < 0.995) { c.globalCompositeOperation = 'multiply'; c.fillStyle = rgb(mul(A, 255)); c.fillRect(0, 0, cv.width, cv.height); }
  // ---- 日なた ----
  buildLight(roots.concat(objs.filter(o => o.parent && o.parent !== SILL && o.state === 'placed')), top);
  c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.95; c.drawImage(lb, 0, 0, cv.width, cv.height);
  c.restore();
  lightPass(c);
  drawParts(c, dt);
  // ビネット
  c.save(); c.globalCompositeOperation = 'source-over';
  const vx = (VIS.x0 + VIS.x1) / 2, vy = (VIS.y0 + VIS.y1) / 2, vr = Math.hypot(VIS.x1 - VIS.x0, VIS.y1 - VIS.y0) / 2;
  c.fillStyle = rg(c, vx, vy, vr * 0.55, vr * 1.05, [[0, 'rgba(25,14,6,0)'], [1, 'rgba(25,14,6,0.34)']]); c.fillRect(VIS.x0, VIS.y0, VIS.x1 - VIS.x0, VIS.y1 - VIS.y0);
  c.restore();
}

function lightPass(c) {
  c.save();
  const wc = P(-400, 580, ZB), I = SUN.I * (0.35 + 0.65 * LS.open);
  const full = () => c.fillRect(VIS.x0, VIS.y0, VIS.x1 - VIS.x0, VIS.y1 - VIS.y0);
  c.globalCompositeOperation = 'screen';
  c.fillStyle = rg(c, wc[0], wc[1], 40, 640, [[0, rgb(SUN.col, 0.16 * I)], [1, rgb(SUN.col, 0)]]); full();
  // 閉じたカーテン越しの光
  const cg = 1 - LS.open;
  if (cg > 0.01) {
    for (const poly of CUR_POLYS) {
      c.save(); path(c, poly); c.clip(); const b = bboxOf(poly);
      c.fillStyle = lg(c, 0, b[1], 0, b[3], [[0, `rgba(255,238,205,${0.5 * cg})`], [0.75, `rgba(255,228,190,${0.36 * cg})`], [1, `rgba(255,220,180,${0.18 * cg})`]]); c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      c.restore();
    }
    c.save(); c.globalCompositeOperation = 'source-over'; c.beginPath();
    for (const poly of CUR_POLYS) { c.moveTo(poly[0][0], poly[0][1]); for (let i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]); c.closePath(); }
    c.clip(); c.globalAlpha = 0.4 * cg; const keep = CAT.bb.slice(); drawCatAt(c, '#5a463c'); CAT.bb = keep; c.restore();
  }
  // 光の筋
  for (const B of BEAMS) {
    const wcx = B.win.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]);
    const fc = B.floor.reduce((s, p) => [s[0] + p[0] / B.floor.length, s[1] + p[1] / B.floor.length], [0, 0]);
    fillP(c, B.hull, lg(c, wcx[0], wcx[1], fc[0], fc[1], [[0, rgb(SUN.col, 0.17 * SUN.I)], [1, rgb(SUN.col, 0.03 * SUN.I)]]));
  }
  // スタンドライト
  for (const o of objs) if (o.type === 'lamp' && o.lampT > 0.01) {
    const s = F / o.z * objK(o), p = P(o.x, o.h + 570 * objK(o), o.z);
    c.fillStyle = rg(c, p[0], p[1], 10 * s, 520 * s, [[0, `rgba(255,214,150,${0.42 * o.lampT})`], [0.3, `rgba(255,190,120,${0.16 * o.lampT})`], [1, 'rgba(255,180,110,0)']]); full();
  }
  // 夕焼けの染まり
  if (LS.bloom > 0.001) {
    c.fillStyle = rg(c, wc[0], wc[1] + 120, 30, 1200, [[0, `rgba(255,180,100,${0.32 * LS.bloom})`], [0.55, `rgba(255,150,86,${0.14 * LS.bloom})`], [1, `rgba(255,140,90,${0.06 * LS.bloom})`]]); full();
  }
  // 置いたときの輪
  for (const p of PARTS) if (p.type === 'ring') {
    const u = p.life / p.max, r = p.r0 + (p.r1 - p.r0) * easeOut(u);
    const poly = rugPoly(p.x, p.z, r, p.h, 32); c.strokeStyle = `rgba(255,226,170,${0.55 * (1 - u)})`; c.lineWidth = 3; path(c, poly); c.stroke();
  }
  // ゴーストの行き先
  if (HINT.ghost && HINT.ghost.to) {
    const T = HINT.ghost.to, pulse = 0.5 + 0.5 * Math.sin(G.t * 5), a = 0.35 * sstep(0, 0.4, HINT.ghost.t) * (1 - sstep(1.5, 1.9, HINT.ghost.t));
    if (T.kind === 'wall') { const p = P(T.x, T.h, ZB), s = SW; c.fillStyle = rg(c, p[0], p[1], 4, 120 * s + 20 * pulse, [[0, `rgba(255,236,190,${a})`], [1, 'rgba(255,236,190,0)']]); full(); }
    else { const poly = rugPoly(T.x, T.z, 90 + 20 * pulse, T.h, 28); fillP(c, poly, `rgba(255,236,190,${a * 0.7})`); }
  }
  // ほこりの粒
  c.globalCompositeOperation = 'lighter';
  for (const m of MOTES) {
    let inb = 0; for (const B of BEAMS) if (inPoly(m.x, m.y, B.hull)) { inb = 1; break; }
    const tw = 0.6 + 0.4 * Math.sin(G.t * 2 + m.ph), a = (0.035 + inb * 0.55 * SUN.I) * tw;
    if (a < 0.02) continue;
    ell(c, m.x, m.y, m.r, m.r, 0, rgb(SUN.col, a));
  }
  c.restore();
}

function drawParts(c, dt) {
  for (let i = PARTS.length - 1; i >= 0; i--) {
    const p = PARTS[i]; p.life += dt; if (p.life >= p.max) { PARTS.splice(i, 1); continue; }
    const u = p.life / p.max;
    if (p.type === 'puff') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
      c.fillStyle = rg(c, p.x, p.y, 0, p.r * (1 + u * 1.5), [[0, `rgba(235,220,200,${0.35 * (1 - u)})`], [1, 'rgba(235,220,200,0)']]);
      c.beginPath(); c.arc(p.x, p.y, p.r * (1 + u * 1.5), 0, TAU); c.fill();
    } else if (p.type === 'glow') {
      p.x += p.vx * dt + Math.sin(G.t * 3 + p.ph) * 0.3; p.y += p.vy * dt;
      c.save(); c.globalCompositeOperation = 'lighter';
      const a = Math.sin(u * Math.PI) * 0.7;
      c.fillStyle = rg(c, p.x, p.y, 0, p.r, [[0, `rgba(255,240,200,${a})`], [0.4, `rgba(255,210,140,${a * 0.4})`], [1, 'rgba(255,200,120,0)']]);
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); c.restore();
    }
  }
}
function puffs(x, h, z, w, n) {
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + Math.random() * 0.5, px = x + Math.cos(a) * w * 0.5, pz = z + Math.sin(a) * w * 0.3, p = P(px, h, pz), s = F / pz;
    PARTS.push({ type: 'puff', x: p[0], y: p[1], vx: Math.cos(a) * 60 * s, vy: -10 - Math.random() * 20, r: (14 + Math.random() * 12) * s, life: 0, max: 0.7 + Math.random() * 0.4 });
  }
}
function glows(bb, n) {
  for (let i = 0; i < n; i++) PARTS.push({ type: 'glow', x: lerp(bb[0], bb[2], Math.random()), y: lerp(bb[1], bb[3], 0.3 + Math.random() * 0.7), vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 30, r: 8 + Math.random() * 10, life: 0, max: 1.4 + Math.random() * 1, ph: Math.random() * TAU });
}

// ============ ゴースト（どこへ置くかの手がかり） ============
const HINT = { ghost: null, gt: 0, bt: 0 };
function drawGhost(c) {
  const gh = HINT.ghost, o = gh.o, T = gh.to; if (!T) return;
  const u = easeInOut(clamp(gh.t / 1.4, 0, 1)), a = 0.5 * sstep(0, 0.3, gh.t) * (1 - sstep(1.4, 1.9, gh.t));
  if (a <= 0.01) return;
  const save = { x: o.x, h: o.h, z: o.z, onWall: o.onWall, wsc: o.wsc, rolled: o.rolled, state: o.state };
  glx.setTransform(1, 0, 0, 1, 0, 0); glx.clearRect(0, 0, gl.width, gl.height); stageT(glx);
  if (T.kind === 'wall') {
    const p0 = P(save.x, save.h + o.def.h / 2, save.z), p1 = P(T.x, T.h, ZB), X = lerp(p0[0], p1[0], u), Y = lerp(p0[1], p1[1], u);
    drawWallItem(glx, o, X, Y, lerp(F / save.z, SW, u), 0);
  } else {
    o.x = lerp(save.x, T.x, u); o.z = lerp(save.z, T.z, u); o.h = lerp(save.h, T.h, u) + Math.sin(u * Math.PI) * 120;
    o.state = 'placed'; const sb = o.bb.slice(); drawObj(glx, o, 1); o.bb = sb;
  }
  Object.assign(o, save);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.drawImage(gl, 0, 0); c.restore();
}
