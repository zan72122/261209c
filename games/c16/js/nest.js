'use strict';
/* ---------- 鳥の巣 ---------- */

const NEST = {
  size: 0.1,       // 目標の大きさ 0..1
  shown: 0.1,     // 見た目の大きさ（なめらかに追従）
  rendered: -1,
  rRx: 1,          // キャッシュを描いたときの rx
  back: null, front: null, ox: 0, oy: 0,
  items: [],
  bounce: 0, bounceV: 0,
  glow: 0,
  D: 0.62, RY: 0.30,
  dirty: true,
};
const NEST_MAX = 760;
let NEST_STRANDS = null;
const NEST_PAL = ['#5b4330', '#6e5238', '#7d6145', '#8a6b4a', '#4c3a2b', '#7a7268', '#8f877b', '#b59a64', '#c4a96e', '#a88d58', '#3a2c20', '#9a7d55', '#6a5a48'].map(hexRgb);
const GRASS_PAL = ['#c9b27a', '#d3bf8a', '#b9a26a', '#ae9a6a'].map(hexRgb);

function nestRxOf(size) { return (30 + 150 * Math.pow(size, 0.85)) * S; }
function nestCount(size) { return Math.min(NEST_MAX, Math.floor(46 + 620 * Math.pow(size, 1.25))); }
function wallA(h) { return (1 + 0.09 * Math.sin(Math.PI * h * 0.9)) * Math.sqrt(Math.max(0, 1 - Math.pow(h, 2.8))); }

function genStrands() {
  const r = mulberry32(2468);
  const rp = (arr) => arr[Math.floor(r() * arr.length)];
  NEST_STRANDS = [];
  for (let i = 0; i < NEST_MAX; i++) {
    const x = i < 10 ? 0.3 : r(); // はじめの数本は土台
    let s;
    if (x < 0.55) {
      const h = i < 10 ? 0.55 + r() * 0.4 : Math.pow(r(), 0.85) * 0.97 + 0.03;
      const len = 0.5 + r() * 1.2;
      const th0 = -0.35 + r() * (Math.PI + 0.7 - len);
      s = { k: 'wall', h: h, th0: th0, len: len, tilt: (r() - 0.5) * 0.12, wob: r() * 0.025, wf: 3 + r() * 5, ph: r() * TAU };
    } else if (x < 0.72) {
      const back = r() < 0.5;
      const len = 0.6 + r() * 1.4;
      const th0 = back ? Math.PI - 0.25 + r() * (Math.PI + 0.5 - len) : -0.25 + r() * (Math.PI + 0.5 - len);
      s = { k: back ? 'rimB' : 'rimF', v: (r() - 0.6) * 0.08, th0: th0, len: len, wob: r() * 0.02, wf: 3 + r() * 4, ph: r() * TAU };
    } else if (x < 0.85) {
      const hin = 0.03 + r() * 0.6;
      const len = 0.5 + r() * 1.3;
      const th0 = Math.PI + 0.02 + r() * (Math.PI - 0.04 - len);
      s = { k: 'inner', h: hin, th0: th0, len: len, wob: r() * 0.02, wf: 3 + r() * 4, ph: r() * TAU };
    } else if (x < 0.94) {
      s = { k: 'stray', u: r(), ang: (r() - 0.5) * 1.4, len: 0.1 + r() * 0.22, bend: (r() - 0.5) * 0.6, top: r() < 0.35 };
    } else {
      const h = r() * 0.85;
      const len = 0.8 + r() * 1.3;
      const th0 = -0.3 + r() * (Math.PI + 0.6 - len);
      s = { k: 'grass', h: h, th0: th0, len: len, tilt: (r() - 0.5) * 0.3, wob: 0.02 + r() * 0.03, wf: 4 + r() * 6, ph: r() * TAU };
    }
    s.col = s.k === 'grass' ? rp(GRASS_PAL) : rp(NEST_PAL);
    s.w = s.k === 'grass' ? 0.8 + r() * 0.8 : 1.3 + r() * 2.4;
    if (s.k === 'rimB' || s.k === 'rimF') s.w += 0.7;
    if (s.k === 'stray') s.w = 1 + r() * 1.6;
    s.lv = (r() - 0.5) * 0.25; // 明るさのばらつき
    NEST_STRANDS.push(s);
  }
}

function strandPoints(s, rx) {
  const RY = NEST.RY, D = NEST.D;
  const n = Math.max(6, Math.ceil(s.len * 10));
  const pts = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    const th = s.th0 + s.len * u;
    let x, y, vis = true, shadeK = 0;
    if (s.k === 'wall' || s.k === 'grass') {
      const a = wallA(s.h);
      x = a * Math.cos(th);
      y = s.h * D + RY * a * Math.sin(th) + s.tilt * (u - 0.5) + s.wob * Math.sin(s.wf * th + s.ph);
      vis = Math.sin(th) > -0.12;
      shadeK = -Math.cos(th) * 0.12 + (1 - s.h) * 0.12 - s.h * s.h * 0.35 + Math.sin(th) * 0.05;
    } else if (s.k === 'rimF' || s.k === 'rimB') {
      const a = 1.0 - s.v * 0.4;
      x = a * Math.cos(th);
      y = RY * a * Math.sin(th) + s.v + s.wob * Math.sin(s.wf * th + s.ph);
      vis = s.k === 'rimF' ? Math.sin(th) > -0.2 : Math.sin(th) < 0.2;
      shadeK = -Math.cos(th) * 0.12 + (s.k === 'rimF' ? 0.12 : 0.02);
    } else if (s.k === 'inner') {
      const a = 0.97 * Math.sqrt(1 - s.h * s.h);
      x = a * Math.cos(th);
      y = s.h * D * 0.8 + RY * a * Math.sin(th) + s.wob * Math.sin(s.wf * th + s.ph);
      shadeK = -0.08 - s.h * 0.55 - Math.cos(th) * 0.05;
    }
    pts.push({ x: x * rx, y: y * rx, vis: vis, sk: shadeK });
  }
  return pts;
}

function strokeStrand(g, s, pts, ox, oy, k) {
  // k: 太さ倍率
  const segs = [];
  let cur = [];
  for (const p of pts) {
    if (p.vis) cur.push(p);
    else if (cur.length) { segs.push(cur); cur = []; }
  }
  if (cur.length) segs.push(cur);
  const w = s.w * S * k;
  for (const seg of segs) {
    if (seg.length < 2) continue;
    let sk = 0;
    for (const p of seg) sk += p.sk;
    sk = sk / seg.length + s.lv;
    const col = shadeRgb(s.col, clamp(sk, -0.7, 0.4));
    // 影
    g.strokeStyle = 'rgba(22,14,8,0.45)';
    g.lineWidth = w + 1.3 * S;
    g.beginPath();
    for (let i = 0; i < seg.length; i++) { const p = seg[i]; if (i === 0) g.moveTo(ox + p.x, oy + p.y + 0.8 * S); else g.lineTo(ox + p.x, oy + p.y + 0.8 * S); }
    g.stroke();
    g.strokeStyle = rgba(col);
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < seg.length; i++) { const p = seg[i]; if (i === 0) g.moveTo(ox + p.x, oy + p.y); else g.lineTo(ox + p.x, oy + p.y); }
    g.stroke();
    if (w > 1.6 * S) {
      g.strokeStyle = rgba(shadeRgb(col, 0.35), 0.45);
      g.lineWidth = w * 0.32;
      g.beginPath();
      for (let i = 0; i < seg.length; i++) { const p = seg[i]; if (i === 0) g.moveTo(ox + p.x, oy + p.y - w * 0.25); else g.lineTo(ox + p.x, oy + p.y - w * 0.25); }
      g.stroke();
    }
  }
}

function nestSilhouette(rx) {
  const RY = NEST.RY, D = NEST.D;
  const H = 40, NX = 64;
  let amax = 0;
  for (let i = 0; i <= H; i++) amax = Math.max(amax, wallA(i / H));
  const up = [], lo = [];
  for (let j = 0; j <= NX; j++) {
    const x = -amax + (j / NX) * amax * 2;
    let ymax = -1e9, ymin = 1e9;
    for (let i = 0; i <= H; i++) {
      const h = i / H, a = wallA(h);
      if (Math.abs(x) > a) continue;
      const s = Math.sqrt(Math.max(0, 1 - (x / a) * (x / a)));
      const yf = h * D + RY * a * s;
      if (yf > ymax) ymax = yf;
      if (yf < ymin) ymin = yf;
    }
    if (ymax < -1e8) continue;
    up.push({ x: x * rx, y: ymin * rx });
    lo.push({ x: x * rx, y: ymax * rx });
  }
  return { up: up, lo: lo, amax: amax };
}

function renderNest() {
  if (!NEST_STRANDS) genStrands();
  const size = NEST.size;
  const rx = nestRxOf(size);
  const RY = NEST.RY, D = NEST.D;
  const K = nestCount(size);
  const pad = 48 * S;
  const cw = rx * 2.6 + pad * 2;
  const ch = rx * (D + RY + 0.5) + pad * 2;
  const ox = cw / 2, oy = pad + rx * 0.42;
  const back = makeCanvas(cw * DPR, ch * DPR), front = makeCanvas(cw * DPR, ch * DPR);
  const gb = back.getContext('2d'), gf = front.getContext('2d');
  for (const g of [gb, gf]) { g.setTransform(DPR, 0, 0, DPR, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round'; }
  const sparse = lerp(0.55, 1, smoothstep(0.06, 0.25, size)); // 小さいうちは まばら

  /* ---- 奥（内側） ---- */
  gb.save();
  gb.beginPath();
  gb.ellipse(ox, oy, rx * 0.99, RY * rx * 0.99, 0, 0, TAU);
  const ig = gb.createLinearGradient(0, oy - RY * rx, 0, oy + RY * rx);
  ig.addColorStop(0, rgba('#6e543a', sparse));
  ig.addColorStop(0.5, rgba('#3f2e1f', sparse));
  ig.addColorStop(1, rgba('#1f150c', sparse));
  gb.fillStyle = ig;
  gb.fill();
  gb.clip();
  for (let i = 0; i < K; i++) {
    const s = NEST_STRANDS[i];
    if (s.k !== 'inner') continue;
    strokeStrand(gb, s, strandPoints(s, rx), ox, oy, 1);
  }
  // 羽毛の内張り（小さな羽根）
  if (size > 0.18) {
    const rr = mulberry32(55);
    const nf = Math.floor(3 + size * 5);
    for (let i = 0; i < nf; i++) {
      const fx = ox + (rr() - 0.5) * rx * 1.0, fy = oy + (rr() * 0.5 + 0.15) * RY * rx;
      const fl = (8 + rr() * 6) * S, fa = (rr() - 0.5) * 2.2;
      gb.save();
      gb.translate(fx, fy);
      gb.scale(1, 0.6);
      gb.rotate(fa);
      const fg = gb.createLinearGradient(0, -fl * 0.3, 0, fl * 0.3);
      fg.addColorStop(0, 'rgba(235,228,214,0.75)');
      fg.addColorStop(1, 'rgba(190,178,160,0.6)');
      gb.fillStyle = fg;
      gb.beginPath();
      gb.moveTo(-fl / 2, 0);
      gb.quadraticCurveTo(-fl * 0.1, -fl * 0.32, fl / 2, -fl * 0.05);
      gb.quadraticCurveTo(-fl * 0.05, fl * 0.3, -fl / 2, 0);
      gb.fill();
      gb.strokeStyle = 'rgba(150,135,115,0.7)';
      gb.lineWidth = 0.8 * S;
      gb.beginPath(); gb.moveTo(-fl * 0.6, 0.5 * S); gb.quadraticCurveTo(0, -fl * 0.06, fl / 2, -fl * 0.05); gb.stroke();
      gb.restore();
    }
  }
  // 入れたもの（中）
  for (const it of NEST.items) if (it.layer === 'in') drawNestItem(gb, it, rx, ox, oy);
  const ao = gb.createLinearGradient(0, oy - RY * rx, 0, oy + RY * rx);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(10,6,2,0.45)');
  gb.fillStyle = ao;
  gb.fillRect(ox - rx, oy - RY * rx, rx * 2, RY * rx * 2);
  gb.restore();
  for (let i = 0; i < K; i++) {
    const s = NEST_STRANDS[i];
    if (s.k !== 'rimB') continue;
    strokeStrand(gb, s, strandPoints(s, rx), ox, oy, 1.05);
  }

  /* ---- 手前（外側の壁） ---- */
  const sil = nestSilhouette(rx);
  gf.save();
  gf.beginPath();
  sil.up.forEach((p, i) => { if (i === 0) gf.moveTo(ox + p.x, oy + p.y); else gf.lineTo(ox + p.x, oy + p.y); });
  for (let i = sil.lo.length - 1; i >= 0; i--) gf.lineTo(ox + sil.lo[i].x, oy + sil.lo[i].y);
  gf.closePath();
  const fg = gf.createLinearGradient(0, oy, 0, oy + D * rx + RY * rx * 0.2);
  fg.addColorStop(0, rgba('#4a3725', sparse));
  fg.addColorStop(1, rgba('#24180e', sparse));
  gf.fillStyle = fg;
  gf.fill();
  gf.restore();

  const items = NEST.items.filter(it => it.layer === 'wall');
  let ii = 0;
  for (let i = 0; i < K; i++) {
    while (ii < items.length && items[ii].idx <= i) { drawNestItem(gf, items[ii], rx, ox, oy); ii++; }
    const s = NEST_STRANDS[i];
    if (s.k !== 'wall' && s.k !== 'grass') continue;
    strokeStrand(gf, s, strandPoints(s, rx), ox, oy, 1);
  }
  while (ii < items.length) { drawNestItem(gf, items[ii], rx, ox, oy); ii++; }
  for (let i = 0; i < K; i++) {
    const s = NEST_STRANDS[i];
    if (s.k !== 'rimF') continue;
    strokeStrand(gf, s, strandPoints(s, rx), ox, oy, 1.05);
  }
  // 縁の上に置いたどんぐり
  for (const it of NEST.items) if (it.layer === 'rim') drawNestItem(gf, it, rx, ox, oy);
  // はみ出した小枝
  for (let i = 0; i < K; i++) {
    const s = NEST_STRANDS[i];
    if (s.k !== 'stray') continue;
    let px, py, nx, ny;
    if (s.top) {
      const th = s.u * Math.PI;
      px = Math.cos(th) * rx; py = RY * Math.sin(th) * rx;
      nx = Math.cos(th) * 0.8; ny = -0.6;
    } else {
      const idx = Math.floor(s.u * (sil.lo.length - 1));
      const p = sil.lo[idx];
      px = p.x; py = p.y;
      const q = sil.lo[Math.min(sil.lo.length - 1, idx + 1)], q0 = sil.lo[Math.max(0, idx - 1)];
      const dx = q.x - q0.x, dy = q.y - q0.y, dl = Math.hypot(dx, dy) || 1;
      nx = dy / dl; ny = -dx / dl;
      if (ny < 0) { nx = -nx; ny = -ny; }
    }
    const a = Math.atan2(ny, nx) + s.ang;
    const len = s.len * rx;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const u = j / 6;
      const aa = a + s.bend * u;
      pts.push({ x: px - Math.cos(a) * len * 0.3 + Math.cos(aa) * len * u, y: py - Math.sin(a) * len * 0.3 + Math.sin(aa) * len * u, vis: true, sk: 0.05 });
    }
    strokeStrand(gf, s, pts, ox, oy, 1);
  }
  // 陰影（左上から光）
  gf.save();
  gf.globalCompositeOperation = 'source-atop';
  const sh = gf.createLinearGradient(ox - rx, oy - rx * 0.2, ox + rx * 0.9, oy + D * rx);
  sh.addColorStop(0, 'rgba(255,235,200,0.10)');
  sh.addColorStop(0.5, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(15,8,2,0.42)');
  gf.fillStyle = sh;
  gf.fillRect(0, 0, cw, ch);
  const bot = gf.createLinearGradient(0, oy + D * rx * 0.4, 0, oy + D * rx + RY * rx * 0.3);
  bot.addColorStop(0, 'rgba(10,5,0,0)');
  bot.addColorStop(1, 'rgba(10,5,0,0.4)');
  gf.fillStyle = bot;
  gf.fillRect(0, 0, cw, ch);
  gf.restore();

  NEST.back = back; NEST.front = front;
  NEST.ox = ox; NEST.oy = oy; NEST.rRx = rx; NEST.rendered = size;
  NEST.dirty = false;
}

function drawNestItem(g, it, rx, ox, oy) {
  const RY = NEST.RY, D = NEST.D;
  let x, y;
  if (it.layer === 'wall') {
    const a = wallA(it.h);
    x = a * Math.cos(it.th) * rx;
    y = (it.h * D + RY * a * Math.sin(it.th)) * rx;
  } else if (it.layer === 'rim') {
    x = Math.cos(it.th) * rx * 0.98;
    y = RY * Math.sin(it.th) * rx - 2 * S;
  } else {
    x = Math.cos(it.th) * rx * it.h;
    y = (RY * Math.sin(it.th) * it.h + 0.05) * rx;
  }
  const spr = it.spr;
  const k = it.wsize / spr.R;
  const c = Math.cos(it.rot), s = Math.sin(it.rot);
  g.save();
  g.translate(ox + x, oy + y);
  g.rotate(it.rot);
  g.scale(k, k * (it.flat || 1));
  g.drawImage(spr.sh.cv, -spr.ax - spr.sh.pad + 2, -spr.ay - spr.sh.pad + 3);
  g.drawImage(spr.cv, -spr.ax, -spr.ay);
  g.restore();
  // 押さえのわら
  if (it.layer === 'wall' && it.bind) {
    for (const bs of it.bind) {
      const pts = strandPoints(bs, rx);
      strokeStrand(g, bs, pts, ox, oy, 1);
    }
  }
}

function nestAddItem(spr, kind) {
  const r = Math.random;
  const it = { spr: spr, kind: kind, idx: nestCount(NEST.size), rot: 0, flat: 1 };
  if (kind === 'acorn') {
    if (r() < 0.55) { it.layer = 'rim'; it.th = 0.35 + r() * (Math.PI - 0.7); it.rot = (r() - 0.5) * 1.2 + Math.PI / 2; it.wsize = 11 * S; }
    else { it.layer = 'in'; it.th = r() * TAU; it.h = r() * 0.6; it.rot = r() * TAU; it.wsize = 11 * S; }
  } else {
    it.layer = 'wall';
    it.th = 0.25 + r() * (Math.PI - 0.5);
    it.h = 0.12 + r() * 0.6;
    if (kind === 'twig') { it.rot = -Math.cos(it.th) * 0.5 + (r() - 0.5) * 0.4 + (r() < 0.5 ? 0 : Math.PI); it.wsize = 38 * S; it.flat = 0.7; }
    else if (kind === 'cone') { it.rot = (r() - 0.5) * 1.6; it.wsize = 14 * S; }
    else { it.rot = (r() - 0.5) * 2.4 + (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2); it.wsize = 17 * S; it.flat = 0.8; }
    // 上から押さえるわら（2本）
    it.bind = [];
    for (let i = 0; i < 2; i++) {
      it.bind.push({ k: 'wall', h: clamp(it.h + (r() - 0.5) * 0.12, 0.02, 0.98), th0: it.th - 0.25 - r() * 0.2, len: 0.5 + r() * 0.3, tilt: (r() - 0.5) * 0.08, wob: 0.01, wf: 4, ph: r() * TAU, col: pick(NEST_PAL), w: 1.4 + r() * 1.4, lv: 0 });
    }
  }
  NEST.items.push(it);
  if (NEST.items.length > 70) NEST.items.shift();
  NEST.dirty = true;
}

/* 現在の幾何（バウンド込み） */
function nestGeom() {
  const rx0 = nestRxOf(NEST.shown);
  const b = NEST.bounce;
  const sx = 1 + b * 0.07, sy = 1 - b * 0.06;
  const rx = rx0 * sx, ryy = rx0 * NEST.RY * sy;
  const depth = rx0 * NEST.D * sy;
  return { x: L.nestX, y: L.nestY - depth, rx: rx, ry: ryy, depth: depth, sx: sx, sy: sy, rx0: rx0 };
}

function updateNest(dt) {
  if (NEST.dirty || NEST.rendered !== NEST.size) renderNest();
  NEST.shown = approach(NEST.shown, NEST.size, 3.2, dt);
  // バネ
  const k = 260, damp = 9;
  NEST.bounceV += (-k * NEST.bounce - damp * NEST.bounceV) * dt;
  NEST.bounce += NEST.bounceV * dt;
}

function nestKick(amount) { NEST.bounceV += amount; }

function drawNestLayer(ctx, which) {
  const cv = which === 'back' ? NEST.back : NEST.front;
  if (!cv) return;
  const g = nestGeom();
  const k = g.rx0 / NEST.rRx;
  const a = k * g.sx, d = k * g.sy;
  const bx = NEST.ox, by = NEST.oy + NEST.D * NEST.rRx; // キャッシュ内の底（CSS px）
  ctx.setTransform(a, 0, 0, d, DPR * L.nestX - bx * DPR * a, DPR * L.nestY - by * DPR * d);
  ctx.drawImage(cv, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawNestBackdrop(ctx, t) {
  const g = nestGeom();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // 枝の上の影
  const sg = ctx.createRadialGradient(g.x, L.nestY + 2 * S, 0, g.x, L.nestY + 2 * S, g.rx * 0.9);
  sg.addColorStop(0, 'rgba(15,8,2,0.45)');
  sg.addColorStop(1, 'rgba(15,8,2,0)');
  ctx.fillStyle = sg;
  ctx.save();
  ctx.translate(g.x, L.nestY + 2 * S); ctx.scale(1, 0.4); ctx.translate(-g.x, -(L.nestY + 2 * S));
  ctx.fillRect(g.x - g.rx, L.nestY - g.rx, g.rx * 2, g.rx * 2);
  ctx.restore();
  if (NEST.glow > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = NEST.glow * (0.35 + 0.1 * Math.sin(t * 6));
    const R = g.rx * 2.4;
    ctx.drawImage(CACHE.glow, g.x - R, g.y + g.depth * 0.3 - R * 0.7, R * 2, R * 1.4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* 巣の中の席 */
function nestSlots(n) {
  const g = nestGeom();
  const rows = n <= 3 ? [n] : n <= 8 ? [Math.ceil(n / 2), Math.floor(n / 2)] : (() => { const a = Math.round(n * 0.3), c = Math.round(n * 0.33); return [a, n - a - c, c]; })();
  let defs;
  if (rows.length === 1) defs = [{ y: 0.75, hw: 0.5, sc: 1 }];
  else if (rows.length === 2) defs = [{ y: -0.3, hw: 0.6, sc: 0.93 }, { y: 1.0, hw: 0.56, sc: 1 }];
  else defs = [{ y: -0.55, hw: 0.58, sc: 0.9 }, { y: 0.3, hw: 0.74, sc: 0.95 }, { y: 1.12, hw: 0.64, sc: 1 }];
  const out = [];
  rows.forEach((m, ri) => {
    const d = defs[ri];
    for (let i = 0; i < m; i++) {
      const u = m === 1 ? 0 : -1 + (i + 0.5) / m * 2;
      const jitter = Math.sin((ri * 7 + i) * 12.9898) * 0.04;
      out.push({ x: g.x + (u * d.hw + jitter) * g.rx, y: g.y + d.y * g.ry, row: ri, sc: d.sc });
    }
  });
  return out;
}
