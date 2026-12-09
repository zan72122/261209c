'use strict';
// 背景：空・雲・遠景（団地と木々）・植え込み・地面・手前の大きな木
G.scene = (function () {
  const S = {};
  let bg, ground, groundBase, gctx, dprK = 1;
  let clouds = [];
  S.trees = [];

  function ctxOf(c) { const x = c.getContext('2d'); x.setTransform(dprK, 0, 0, dprK, 0, 0); return x; }

  // 葉のかたまり（小さな葉を重ねて質感を出す）
  function foliage(ctx, x, y, R, rnd, pal, opt = {}) {
    const dark = pal.dark, n = Math.floor(opt.n || R * 2.2);
    const bg = ctx.createRadialGradient(x + R * 0.3, y - R * 0.3, R * 0.1, x, y, R);
    bg.addColorStop(0, G.rgb(G.shade(dark, 1.35))); bg.addColorStop(1, G.rgb(G.shade(dark, 0.8)));
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(x, y, R * 0.92, R * 0.82, 0, 0, Math.PI * 2); ctx.fill();
    const leaf = opt.leaf || Math.max(1.6, R * 0.13);
    const main = pal.cols[(rnd() * pal.cols.length) | 0];
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * R;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.86;
      // 右上から光が当たる
      const lit = G.clamp(0.5 + ((px - x) * 0.7 - (py - y)) / (R * 2) + (rnd() - 0.5) * 0.35, 0, 1);
      const base = rnd() < 0.72 ? main : pal.cols[(rnd() * pal.cols.length) | 0];
      const c = G.mix(base, [255, 248, 220], lit * lit * 0.22);
      const f = 0.5 + lit * 0.7;
      ctx.fillStyle = G.rgb(G.shade(c, f));
      ctx.save(); ctx.translate(px, py); ctx.rotate(rnd() * Math.PI);
      ctx.beginPath(); ctx.ellipse(0, 0, leaf * (0.75 + rnd() * 0.6), leaf * 0.46, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  S.foliage = foliage;

  function buildClouds(W, H, K) {
    clouds = [];
    const r = G.rng(31);
    for (let i = 0; i < 6; i++) {
      const w = (260 + r() * 260) * K, h = w * 0.5;
      const c = G.canvas(w * dprK, h * dprK), x = ctxOf(c);
      for (let j = 0; j < 26; j++) {
        const rad = h * (0.14 + r() * 0.16);
        const px = G.clamp(w * (0.15 + r() * 0.7), rad, w - rad), py = G.clamp(h * (0.42 + r() * 0.22) - Math.sin((px / w) * Math.PI) * h * 0.16, rad, h - rad);
        const g = x.createRadialGradient(px - rad * 0.2, py - rad * 0.3, rad * 0.1, px, py, rad);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.6, 'rgba(238,241,246,0.75)');
        g.addColorStop(1, 'rgba(210,218,230,0)');
        x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill();
      }
      clouds.push({ img: c, w, h, x: r() * (W + w) - w, y: H * (0.02 + r() * 0.16), v: (4 + r() * 6) * K });
    }
  }

  function buildBack(W, H, K) {
    const L = G.L;
    bg = G.canvas(W * dprK, H * dprK);
    const c = ctxOf(bg), r = G.rng(11);
    // 遠くの団地
    for (let i = 0; i < 9; i++) {
      const bw = W * (0.07 + r() * 0.09), bh = H * (0.06 + r() * 0.1);
      const bx = r() * W, by = L.horizon + H * 0.03;
      const base = [192 + r() * 18, 194 + r() * 14, 196 + r() * 12];
      c.fillStyle = G.rgb(base); c.fillRect(bx, by - bh, bw, bh);
      c.fillStyle = G.rgb(G.shade(base, 0.9)); c.fillRect(bx + bw * 0.86, by - bh, bw * 0.14, bh);
      const rows = Math.max(3, Math.floor(bh / (7 * K))), cols = Math.max(4, Math.floor(bw / (7 * K)));
      for (let y = 0; y < rows; y++) {
        const yy = by - bh + (y + 0.5) * bh / rows;
        c.fillStyle = 'rgba(150,158,168,0.55)'; c.fillRect(bx, yy + 1.2 * K, bw * 0.86, 0.9 * K);
        for (let x = 0; x < cols; x++) {
          if (r() < 0.25) continue;
          c.fillStyle = r() < 0.15 ? 'rgba(235,228,200,0.7)' : 'rgba(120,132,148,0.55)';
          c.fillRect(bx + (x + 0.25) * bw * 0.86 / cols, yy - 1.6 * K, bw * 0.4 / cols, 2.4 * K);
        }
      }
    }
    // 奥の木立
    const back = { dark: [70, 92, 66], cols: [[96, 128, 82], [120, 140, 84], [150, 150, 86], [176, 150, 80], [110, 136, 96]] };
    for (let x = -40; x < W + 60; x += 26 * K + r() * 30 * K) {
      const R = (26 + r() * 30) * K, y = L.horizon + H * 0.02 + r() * 12 * K;
      foliage(c, x, y, R, r, back, { n: R * 1.1 });
    }
    const back2 = { dark: [56, 80, 52], cols: [[84, 116, 70], [104, 130, 74], [140, 140, 74], [168, 134, 64]] };
    for (let x = -30; x < W + 60; x += 22 * K + r() * 26 * K) {
      const R = (22 + r() * 24) * K, y = L.gTop - H * 0.04 + r() * 10 * K;
      foliage(c, x, y, R, r, back2, { n: R * 1.1 });
    }
    // かすみ
    const hz = c.createLinearGradient(0, L.horizon - H * 0.12, 0, L.gTop);
    hz.addColorStop(0, 'rgba(215,222,230,0.35)'); hz.addColorStop(1, 'rgba(215,222,230,0.0)');
    c.fillStyle = hz; c.fillRect(0, L.horizon - H * 0.15, W, L.gTop - L.horizon + H * 0.15);
    drawSlide(c, W * (L.portrait ? 0.8 : 0.74), L.gTop - 4 * K, K * 0.8);
    drawLamp(c, W * 0.6, L.gTop - 2 * K, K);
    // 植え込み（入口の切れ目あり）
    const hedge = { dark: [40, 70, 40], cols: [[58, 98, 52], [70, 112, 58], [52, 88, 50], [84, 120, 62]] };
    const gap = 30 * K;
    // 入口の小道
    c.fillStyle = 'rgb(205,186,156)';
    c.beginPath(); c.moveTo(L.gateX - gap * 0.95, L.gTop + 2); c.lineTo(L.gateX + gap * 0.95, L.gTop + 2);
    c.lineTo(L.gateX + gap * 0.5, L.gTop - 34 * K); c.lineTo(L.gateX - gap * 0.5, L.gTop - 34 * K); c.fill();
    for (let x = -10; x < W + 20; x += 9 * K) {
      if (Math.abs(x - L.gateX) < gap) continue;
      foliage(c, x, L.gTop - 8 * K + r() * 3 * K, (11 + r() * 5) * K, r, hedge, { n: 22, leaf: 3.2 * K });
    }
    // 門柱と車止め
    for (const sx of [-1, 1]) {
      const px = L.gateX + sx * gap * 0.92;
      c.fillStyle = 'rgb(186,184,178)'; c.fillRect(px - 4 * K, L.gTop - 26 * K, 8 * K, 28 * K);
      c.fillStyle = 'rgb(160,158,152)'; c.fillRect(px + (sx > 0 ? 1 : -4) * K, L.gTop - 26 * K, 3 * K, 28 * K);
      c.fillStyle = 'rgb(214,212,206)'; c.fillRect(px - 5 * K, L.gTop - 28 * K, 10 * K, 3 * K);
    }
    c.strokeStyle = 'rgb(230,186,40)'; c.lineWidth = 2.6 * K; c.lineCap = 'round';
    c.beginPath(); c.moveTo(L.gateX - 9 * K, L.gTop + 1); c.lineTo(L.gateX - 9 * K, L.gTop - 12 * K);
    c.arcTo(L.gateX - 9 * K, L.gTop - 17 * K, L.gateX, L.gTop - 17 * K, 5 * K);
    c.arcTo(L.gateX + 9 * K, L.gTop - 17 * K, L.gateX + 9 * K, L.gTop - 12 * K, 5 * K);
    c.lineTo(L.gateX + 9 * K, L.gTop + 1); c.stroke();
    // ベンチ
    drawBench(c, W * (L.portrait ? 0.62 : 0.42), L.gTop + 3 * K, K * 0.9);
  }

  function drawSlide(c, x, y, K) {
    c.save(); c.translate(x, y); c.lineCap = 'round';
    c.strokeStyle = 'rgb(70,120,170)'; c.lineWidth = 3 * K;
    c.beginPath(); c.moveTo(-28 * K, 0); c.lineTo(-22 * K, -56 * K); c.moveTo(-14 * K, 0); c.lineTo(-10 * K, -56 * K); c.stroke();
    c.lineWidth = 1.6 * K;
    for (let i = 1; i < 7; i++) { const yy = -i * 8 * K; c.beginPath(); c.moveTo(-28 * K + i * 0.9 * K, yy); c.lineTo(-14 * K + i * 0.55 * K, yy); c.stroke(); }
    c.fillStyle = 'rgb(200,80,60)'; c.fillRect(-26 * K, -58 * K, 22 * K, 4 * K);
    c.strokeStyle = 'rgb(200,80,60)'; c.lineWidth = 2 * K;
    c.beginPath(); c.moveTo(-26 * K, -58 * K); c.lineTo(-26 * K, -70 * K); c.lineTo(-4 * K, -70 * K); c.lineTo(-4 * K, -58 * K); c.stroke();
    const g = c.createLinearGradient(0, -60 * K, 0, 0);
    g.addColorStop(0, 'rgb(225,230,236)'); g.addColorStop(0.5, 'rgb(170,178,188)'); g.addColorStop(1, 'rgb(215,220,226)');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(-5 * K, -58 * K); c.quadraticCurveTo(22 * K, -30 * K, 46 * K, -4 * K);
    c.lineTo(48 * K, 2 * K); c.lineTo(40 * K, 2 * K); c.quadraticCurveTo(18 * K, -24 * K, -5 * K, -50 * K); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1 * K;
    c.beginPath(); c.moveTo(-3 * K, -56 * K); c.quadraticCurveTo(22 * K, -29 * K, 45 * K, -3 * K); c.stroke();
    c.restore();
  }
  function drawLamp(c, x, y, K) {
    c.fillStyle = 'rgb(120,126,130)'; c.fillRect(x - 1.4 * K, y - 96 * K, 2.8 * K, 96 * K);
    c.fillStyle = 'rgb(90,94,98)'; c.fillRect(x - 7 * K, y - 100 * K, 14 * K, 5 * K);
    c.fillStyle = 'rgb(236,236,226)'; c.fillRect(x - 6 * K, y - 96 * K, 12 * K, 3 * K);
  }
  function drawBench(c, x, y, K) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(60,50,40,0.25)'; c.beginPath(); c.ellipse(0, 1 * K, 30 * K, 3 * K, 0, 0, 7); c.fill();
    c.fillStyle = 'rgb(170,168,160)'; c.fillRect(-24 * K, -11 * K, 5 * K, 11 * K); c.fillRect(19 * K, -11 * K, 5 * K, 11 * K);
    c.fillRect(-24 * K, -24 * K, 4 * K, 13 * K); c.fillRect(20 * K, -24 * K, 4 * K, 13 * K);
    for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? 'rgb(150,100,58)' : 'rgb(166,112,64)'; c.fillRect(-28 * K, -13 * K + i * 1.8 * K, 56 * K, 1.6 * K); }
    for (let i = 0; i < 2; i++) { c.fillStyle = 'rgb(158,106,62)'; c.fillRect(-28 * K, -24 * K + i * 4.2 * K, 56 * K, 3 * K); }
    c.restore();
  }

  function buildGround(W, H, K) {
    const L = G.L;
    groundBase = G.canvas(W * dprK, H * dprK);
    const c = ctxOf(groundBase), r = G.rng(5);
    const top = L.gTop - 6 * K;
    const g = c.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, 'rgb(208,190,160)'); g.addColorStop(0.35, 'rgb(200,176,140)'); g.addColorStop(1, 'rgb(184,154,114)');
    c.fillStyle = g; c.fillRect(0, top, W, H - top);
    // 色むら
    for (let i = 0; i < 40; i++) {
      const x = r() * W, y = top + r() * (H - top), s = L.scaleAt(y), rad = (40 + r() * 120) * K * s;
      const gg = c.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() < 0.5;
      gg.addColorStop(0, dark ? 'rgba(150,118,82,0.16)' : 'rgba(232,214,184,0.18)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gg; c.save(); c.translate(x, y); c.scale(1, 0.4); c.translate(-x, -y);
      c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); c.restore();
    }
    // 砂粒
    const n = Math.min(26000, W * (H - top) / 30);
    for (let i = 0; i < n; i++) {
      const y = top + r() * (H - top), s = L.scaleAt(y), x = r() * W;
      const v = r();
      c.fillStyle = v < 0.5 ? `rgba(120,92,62,${0.15 + r() * 0.25})` : `rgba(245,232,208,${0.15 + r() * 0.3})`;
      const z = (0.6 + r() * 1.3) * s * K;
      c.fillRect(x, y, z, z * 0.8);
    }
    // 小石
    for (let i = 0; i < 220; i++) {
      const y = top + r() * (H - top), s = L.scaleAt(y), x = r() * W, rad = (0.8 + r() * 2.4) * s * K;
      c.fillStyle = 'rgba(90,70,50,0.3)'; c.beginPath(); c.ellipse(x - rad * 0.3, y + rad * 0.4, rad, rad * 0.6, 0, 0, 7); c.fill();
      const tone = 150 + r() * 80;
      c.fillStyle = `rgb(${tone},${tone * 0.95},${tone * 0.88})`; c.beginPath(); c.ellipse(x, y, rad, rad * 0.7, r(), 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x + rad * 0.3, y - rad * 0.25, rad * 0.4, rad * 0.25, 0, 0, 7); c.fill();
    }
    // 端の草
    for (let i = 0; i < 260; i++) {
      const edge = r();
      let x, y;
      if (edge < 0.4) { x = r() * W; y = L.gTop + r() * 14 * K; }
      else if (edge < 0.7) { x = r() * W * 0.06; y = L.gTop + r() * (H - L.gTop); }
      else { x = W - r() * W * 0.06; y = L.gTop + r() * (H - L.gTop); }
      const s = L.scaleAt(y);
      c.strokeStyle = G.rgb(G.pick([[96, 130, 64], [120, 146, 70], [150, 150, 80], [82, 116, 58]]), 0.9);
      c.lineWidth = 1.1 * K * s;
      for (let j = 0; j < 5; j++) {
        c.beginPath(); c.moveTo(x + j * K * s, y);
        c.quadraticCurveTo(x + (j - 2) * 2 * K * s, y - 5 * K * s, x + (j - 2) * 3 * K * s + (r() - 0.5) * 3 * K, y - (6 + r() * 6) * K * s);
        c.stroke();
      }
    }
    // シーソーのタイヤの下のくぼみ
    for (const sx of [-1, 1]) {
      const x = L.ssX + sx * L.ssLen * 0.47, y = L.ssY + 2 * K;
      const gg = c.createRadialGradient(x, y, 0, x, y, 34 * K * L.ssS);
      gg.addColorStop(0, 'rgba(120,90,60,0.35)'); gg.addColorStop(1, 'rgba(120,90,60,0)');
      c.fillStyle = gg; c.save(); c.translate(x, y); c.scale(1, 0.35); c.beginPath(); c.arc(0, 0, 34 * K * L.ssS, 0, 7); c.fill(); c.restore();
    }
    ground = G.canvas(W * dprK, H * dprK);
    gctx = ctxOf(ground);
    gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.drawImage(groundBase, 0, 0); gctx.setTransform(dprK, 0, 0, dprK, 0, 0);
  }

  // 手前の大きな木
  function buildTree(def, kind, seed) {
    const L = G.L, K = L.K, r = G.rng(seed);
    const pal = kind === 'oak'
      ? { dark: [52, 70, 40], cols: [[92, 118, 56], [120, 134, 60], [160, 140, 58], [186, 150, 66], [140, 104, 52], [104, 128, 60]] }
      : { dark: [48, 66, 40], cols: [[86, 112, 54], [110, 124, 56], [196, 104, 46], [210, 140, 56], [168, 86, 40], [96, 120, 58]] };
    const t = { def, kind, clusters: [], fruits: [], shake: 0, regrow: 0 };
    const R = def.r;
    for (let i = 0; i < 24; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.8;
      const cr = R * (0.26 + r() * 0.16);
      const c = G.canvas(cr * 2.4 * dprK, cr * 2.4 * dprK), x = ctxOf(c);
      foliage(x, cr * 1.2, cr * 1.2, cr, r, pal, { leaf: Math.max(2, 5 * K), n: cr * 2.6 });
      t.clusters.push({ img: c, x: def.cx + Math.cos(a) * d, y: def.cy + Math.sin(a) * d * 0.75, r: cr, ph: r() * 6.28, amp: 0.6 + r() * 0.8 });
    }
    t.clusters.sort((a, b) => a.y - b.y);
    // 幹
    const top = def.cy + R * 0.2, h = def.y - top, bw = 21 * K * L.scaleAt(def.y);
    const c = G.canvas((bw * 10) * dprK, (h + 20 * K) * dprK), x = ctxOf(c), ox = bw * 5;
    const grd = x.createLinearGradient(ox - bw, 0, ox + bw, 0);
    grd.addColorStop(0, 'rgb(70,58,48)'); grd.addColorStop(0.55, 'rgb(118,102,86)'); grd.addColorStop(1, 'rgb(92,80,68)');
    x.fillStyle = grd;
    x.beginPath(); x.moveTo(ox - bw * 1.8, h); x.quadraticCurveTo(ox - bw, h - bw, ox - bw * 0.8, h * 0.5);
    x.lineTo(ox - bw * 0.6, 0); x.lineTo(ox + bw * 0.6, 0); x.lineTo(ox + bw * 0.8, h * 0.5);
    x.quadraticCurveTo(ox + bw, h - bw, ox + bw * 1.9, h); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(40,32,26,0.45)'; x.lineWidth = 1.2 * K;
    for (let i = 0; i < 16; i++) {
      const px = ox + (r() - 0.5) * bw * 1.4, y0 = r() * h, len = (10 + r() * 30) * K;
      x.beginPath(); x.moveTo(px, y0); x.quadraticCurveTo(px + (r() - 0.5) * 3 * K, y0 + len / 2, px + (r() - 0.5) * 2 * K, y0 + len); x.stroke();
    }
    // 枝
    x.strokeStyle = 'rgb(88,74,62)'; x.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      x.lineWidth = bw * (0.5 - i * 0.08);
      const dir = i % 2 ? 1 : -1;
      x.beginPath(); x.moveTo(ox, h * (0.15 + i * 0.07)); x.quadraticCurveTo(ox + dir * bw * 2, h * 0.05, ox + dir * bw * (3 + r() * 2), -10 * K); x.stroke();
    }
    t.trunk = { img: c, x: def.x - ox, y: top, w: bw * 10, h: h + 20 * K, bw };
    if (kind === 'kaki') for (let i = 0; i < 12; i++) addTreeFruit(t, r);
    return t;
  }
  function addTreeFruit(t, r = Math.random) {
    const c = t.clusters[(r() * t.clusters.length) | 0];
    t.fruits.push({ ci: t.clusters.indexOf(c), dx: (r() - 0.5) * c.r * 1.2, dy: (r() - 0.2) * c.r * 0.8, grow: 1 });
  }
  S.addTreeFruit = t => { const f = { grow: 0 }; addTreeFruit(t); t.fruits[t.fruits.length - 1].grow = 0; return f; };

  S.build = function (dpr) {
    dprK = dpr;
    const L = G.L;
    buildClouds(L.W, L.H, L.K);
    buildBack(L.W, L.H, L.K);
    buildGround(L.W, L.H, L.K);
    S.trees = [buildTree(L.treeL, 'oak', 21), buildTree(L.treeR, 'kaki', 42)];
  };

  S.drawSky = function (ctx, light, cover, t) {
    const L = G.L;
    const top = G.mix([150, 160, 174], [86, 148, 222], light), hor = G.mix([206, 210, 216], [206, 226, 240], light);
    const g = ctx.createLinearGradient(0, 0, 0, L.gTop);
    g.addColorStop(0, G.rgb(top)); g.addColorStop(1, G.rgb(hor));
    ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.gTop + 2);
    // 太陽
    const sr = 26 * L.K;
    const sg = ctx.createRadialGradient(L.sunX, L.sunY, 0, L.sunX, L.sunY, sr * 9);
    sg.addColorStop(0, 'rgba(255,253,236,1)'); sg.addColorStop(0.08, 'rgba(255,248,214,0.95)');
    sg.addColorStop(0.25, 'rgba(255,236,180,0.35)'); sg.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.fillStyle = sg; ctx.fillRect(L.sunX - sr * 9, L.sunY - sr * 9, sr * 18, sr * 18);
    // 曇り空の雲の層
    if (cover > 0.01) {
      const og = ctx.createLinearGradient(0, 0, 0, L.horizon);
      og.addColorStop(0, `rgba(168,174,184,${0.92 * cover})`); og.addColorStop(1, `rgba(196,200,208,${0.7 * cover})`);
      ctx.fillStyle = og; ctx.fillRect(0, 0, L.W, L.horizon + 2);
    }
    for (const c of clouds) {
      c.x += c.v * (1 + 2 * G.world.wind) / 60;
      if (c.x > L.W + 20) c.x = -c.w - 20;
      ctx.globalAlpha = 0.55 + 0.4 * cover;
      ctx.drawImage(c.img, c.x, c.y, c.w, c.h);
    }
    ctx.globalAlpha = 1;
    if (cover > 0.01) {
      ctx.fillStyle = `rgba(150,156,168,${0.25 * cover})`; ctx.fillRect(0, 0, L.W, L.horizon);
    }
  };
  S.drawGround = function (ctx) { ctx.drawImage(ground, 0, 0, G.L.W, G.L.H); };
  S.drawBack = function (ctx) { ctx.drawImage(bg, 0, 0, G.L.W, G.L.H); };

  // 足あと（広場に道ができていく）
  S.footprint = function (x, y, s, dir) {
    gctx.fillStyle = 'rgba(110,84,56,0.07)';
    gctx.beginPath(); gctx.ellipse(x, y, 2.2 * G.L.K * s, 1.1 * G.L.K * s, 0, 0, 7); gctx.fill();
  };
  S.fadeGround = function (a) {
    gctx.save(); gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.globalAlpha = a; gctx.drawImage(groundBase, 0, 0); gctx.restore();
  };

  S.treeSway = function (tr, cl, t, wind) {
    const k = G.L.K;
    const sh = tr.shake > 0 ? Math.sin(t * 38 + cl.ph) * tr.shake * 6 * k : 0;
    const w = Math.sin(t * (0.9 + wind * 1.6) + cl.ph) * (1.2 + wind * 6) * k * cl.amp + wind * 5 * k;
    return { x: w + sh, y: Math.cos(t * 1.3 + cl.ph) * 0.8 * k + sh * 0.3 };
  };
  S.drawTrunk = function (ctx, tr) { const T = tr.trunk; ctx.drawImage(T.img, T.x, T.y, T.w, T.h); };
  S.drawCanopy = function (ctx, tr, t, wind) {
    for (const cl of tr.clusters) {
      const o = S.treeSway(tr, cl, t, wind);
      ctx.drawImage(cl.img, cl.x - cl.r * 1.2 + o.x, cl.y - cl.r * 1.2 + o.y, cl.r * 2.4, cl.r * 2.4);
    }
    for (const f of tr.fruits) {
      const cl = tr.clusters[f.ci], o = S.treeSway(tr, cl, t, wind);
      G.drawFruit(ctx, 'kaki', cl.x + f.dx + o.x, cl.y + f.dy + o.y, 9 * G.L.A * 0.62 * f.grow, 0, 1);
    }
  };
  S.canopyHit = function (x, y) {
    for (const tr of S.trees) {
      const d = tr.def;
      if (G.d2(x, y, d.cx, d.cy) < (d.r * 1.05) ** 2) return tr;
      const T = tr.trunk;
      if (Math.abs(x - d.x) < T.bw * 1.6 && y > T.y && y < d.y + 6) return tr;
    }
    return null;
  };
  return S;
})();
