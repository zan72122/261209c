'use strict';
// ---------- outdoor paintings: facade, ground, trees, clouds, hills ----------

// facade covers x in [-5,5] (10 m) and y in [-4, 4] (8 m). u=0 is world +x (seen from outside)
Paint.facade = function () {
  const W = 1024, H = 820, c = mkCanvas(W, H), x = c.getContext('2d');
  const r = mulberry32(901);
  const pxm = W / 10;
  const X = xw => (1 - (xw + 5) / 10) * W;          // world x -> canvas x
  const Y = yw => (1 - (yw + 4) / 8) * H;           // world y -> canvas y
  // plaster
  x.fillStyle = '#efe4cf'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 400; i++) {
    const px = r() * W, py = r() * H, rad = 10 + r() * 50;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, r() < 0.5 ? 'rgba(255,250,240,0.10)' : 'rgba(150,130,100,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 14000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(110,95,70,0.08)' : 'rgba(255,255,255,0.12)'; x.fillRect(r() * W, r() * H, 1.2, 1.2); }
  // soft green band at the floor slab of the 2nd floor
  x.fillStyle = '#a9c89a'; x.fillRect(0, Y(0.05), W, Y(-0.35) - Y(0.05));
  x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(0, Y(-0.35), W, 3);
  // parapet cap and roof edge
  x.fillStyle = '#d9cfbc'; x.fillRect(0, 0, W, Y(3.95));
  x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, Y(3.35), W, Y(3.3) - Y(3.35));
  // base course
  const bg = x.createLinearGradient(0, Y(-3.55), 0, H); bg.addColorStop(0, '#b6b0a6'); bg.addColorStop(1, '#9d978c');
  x.fillStyle = bg; x.fillRect(0, Y(-3.55), W, H - Y(-3.55));
  // window helper (aluminium frame + sky reflecting glass, inner curtains)
  const win = (x0, x1, y0, y1, curtain) => {
    const a = X(x1), b = X(x0), t = Y(y1), bt = Y(y0);
    // sill shadow & frame
    x.fillStyle = '#bfc3c6'; x.fillRect(a - 6, t - 6, b - a + 12, bt - t + 12);
    const g = x.createLinearGradient(0, t, 0, bt);
    g.addColorStop(0, '#9fc0e2'); g.addColorStop(0.55, '#d7e6f2'); g.addColorStop(0.56, '#7f9fb5'); g.addColorStop(1, '#5d7787');
    x.fillStyle = g; x.fillRect(a, t, b - a, bt - t);
    // reflected cloud blobs
    for (let k = 0; k < 4; k++) {
      const cx = a + r() * (b - a), cy = t + (0.1 + r() * 0.35) * (bt - t), rr = 10 + r() * 18;
      const cg = x.createRadialGradient(cx, cy, 0, cx, cy, rr); cg.addColorStop(0, 'rgba(255,255,255,0.65)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = cg; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
    if (curtain) {
      x.fillStyle = curtain; x.globalAlpha = 0.55;
      x.fillRect(a, t, (b - a) * 0.16, bt - t); x.fillRect(b - (b - a) * 0.16, t, (b - a) * 0.16, bt - t);
      x.globalAlpha = 1;
    }
    // sash bars
    x.fillStyle = '#c9cdd0';
    const mid = (a + b) / 2; x.fillRect(mid - 3, t, 6, bt - t);
    x.fillRect(a, t, b - a, 4); x.fillRect(a, bt - 4, b - a, 4); x.fillRect(a, t, 4, bt - t); x.fillRect(b - 4, t, 4, bt - t);
    // highlight streak
    x.fillStyle = 'rgba(255,255,255,0.22)';
    x.beginPath(); x.moveTo(a + 10, bt); x.lineTo(a + 40, t); x.lineTo(a + 55, t); x.lineTo(a + 25, bt); x.fill();
    // sill
    x.fillStyle = '#a9adb0'; x.fillRect(a - 10, bt + 4, b - a + 20, 6);
    // faint rain streak under sill
    const sg = x.createLinearGradient(0, bt + 10, 0, bt + 70); sg.addColorStop(0, 'rgba(120,110,95,0.16)'); sg.addColorStop(1, 'rgba(120,110,95,0)');
    x.fillStyle = sg; x.fillRect(a + 6, bt + 10, b - a - 12, 60);
  };
  win(-4.5, -2.0, 0.8, 2.3, '#f3c7c7');
  win(2.0, 4.5, 0.8, 2.3, '#cfe3b8');
  win(-4.5, -1.6, -3.1, -1.4, '#f5e2a8');
  win(1.6, 4.5, -3.1, -1.4, '#c8dcf0');
  // ground floor glass door in the middle
  {
    const a = X(0.9), b = X(-0.9), t = Y(-1.2), bt = Y(-3.55);
    x.fillStyle = '#bfc3c6'; x.fillRect(a - 6, t - 6, b - a + 12, bt - t + 6);
    const g = x.createLinearGradient(0, t, 0, bt); g.addColorStop(0, '#8eaac0'); g.addColorStop(1, '#4f6170');
    x.fillStyle = g; x.fillRect(a, t, b - a, bt - t);
    x.fillStyle = '#c9cdd0'; x.fillRect((a + b) / 2 - 3, t, 6, bt - t);
    x.fillStyle = '#d0d4d6'; x.fillRect(a - 30, Y(-1.0), b - a + 60, 10); // small canopy
  }
  // hallway window outline (hole is cut by geometry): aluminium surround
  { const a = X(1.0), b = X(-1.0), t = Y(2.3), bt = Y(0.8); x.fillStyle = '#c3c7ca'; x.fillRect(a - 7, t - 7, b - a + 14, bt - t + 14); }
  // downspout
  const dx = X(4.7);
  const pg = x.createLinearGradient(dx - 7, 0, dx + 7, 0); pg.addColorStop(0, '#8d918f'); pg.addColorStop(0.4, '#c9ccca'); pg.addColorStop(1, '#7a7e7c');
  x.fillStyle = pg; x.fillRect(dx - 7, Y(3.3), 14, H - Y(3.3));
  for (let yy = Y(3.0); yy < H; yy += 90) { x.fillStyle = '#7c807e'; x.fillRect(dx - 10, yy, 20, 5); }
  // vent
  x.fillStyle = '#d7d4cc'; x.beginPath(); x.arc(X(-3.2), Y(3.0), 10, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2; x.stroke();
  // soft dark at the very top under the eave
  const eg = x.createLinearGradient(0, Y(3.3), 0, Y(2.7)); eg.addColorStop(0, 'rgba(80,70,55,0.25)'); eg.addColorStop(1, 'rgba(80,70,55,0)');
  x.fillStyle = eg; x.fillRect(0, Y(3.3), W, Y(2.7) - Y(3.3));
  return c;
};

Paint.ground = function () {
  const W = 512, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(333);
  x.fillStyle = '#c9b48e'; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 300; i++) {
    const px = r() * W, py = r() * W, rad = 15 + r() * 60;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, r() < 0.5 ? 'rgba(170,150,115,0.25)' : 'rgba(225,210,180,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { x.fillStyle = g; x.save(); x.translate(ox, oy); x.fillRect(px - rad, py - rad, rad * 2, rad * 2); x.restore(); }
  }
  for (let i = 0; i < 9000; i++) {
    const l = 45 + r() * 40;
    x.fillStyle = `hsla(35,${15 + r() * 20}%,${l}%,0.5)`; x.fillRect(r() * W, r() * W, 1 + r() * 2.5, 1 + r() * 2);
  }
  // a few grass tufts
  for (let i = 0; i < 70; i++) {
    const px = r() * W, py = r() * W;
    for (let k = 0; k < 8; k++) { x.strokeStyle = `hsla(${85 + r() * 25},45%,${30 + r() * 15}%,0.7)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + r() * 8 - 4, py - 4 - r() * 6); x.stroke(); }
  }
  return c;
};

// outdoor atlas 2048 x 2048, premultiplied
Paint.outRects = {
  hills: [0, 0, 1024, 256], town: [1024, 0, 1024, 256],
  cloud1: [0, 256, 512, 256], cloud2: [512, 256, 512, 256], fence: [1024, 256, 1024, 128],
  tree: [0, 1024, 1024, 1024], tree2: [1024, 1024, 1024, 1024],
  bird0: [1024, 384, 128, 64], bird1: [1152, 384, 128, 64], bird2: [1280, 384, 128, 64], bird3: [1408, 384, 128, 64],
};
Paint.outUV = {};
// inset each cell a little so mip filtering never pulls in its neighbour (e.g. hedge bleeding into a cloud edge)
for (const k in Paint.outRects) {
  const [x0, y0, w0, h0] = Paint.outRects[k];
  const ix = Math.min(6, w0 * 0.03), iy = Math.min(6, h0 * 0.03);
  const x = x0 + ix, y = y0 + iy, w = w0 - 2 * ix, h = h0 - 2 * iy;
  Paint.outUV[k] = [x / 2048, 1 - (y + h) / 2048, (x + w) / 2048, 1 - y / 2048];
}

Paint.outdoorAtlas = function () {
  const W = 2048, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(4242);
  const R = Paint.outRects;
  // ---- hills: hazy layered ridges
  {
    const [ox, oy, w, h] = R.hills;
    x.save(); x.beginPath(); x.rect(ox, oy, w, h); x.clip();
    const ridge = (base, amp, col, seed) => {
      const rr = mulberry32(seed);
      const ph = [rr() * 10, rr() * 10, rr() * 10];
      x.fillStyle = col; x.beginPath(); x.moveTo(ox, oy + h);
      for (let i = 0; i <= w; i += 8) {
        const t = i / w;
        const y = base - amp * (0.55 * Math.sin(t * 3.1 + ph[0]) + 0.3 * Math.sin(t * 7.3 + ph[1]) + 0.15 * Math.sin(t * 17 + ph[2])) - amp * 0.4 * Math.sin(t * Math.PI);
        x.lineTo(ox + i, oy + y);
      }
      x.lineTo(ox + w, oy + h); x.closePath(); x.fill();
    };
    ridge(120, 70, 'rgba(150,170,190,1)', 1);
    ridge(160, 50, 'rgba(128,155,160,1)', 2);
    ridge(200, 35, 'rgba(110,140,120,1)', 3);
    // tree texture on near ridge
    for (let i = 0; i < 900; i++) {
      const px = ox + r() * w, py = oy + 175 + r() * 80;
      x.fillStyle = `rgba(${80 + r() * 30},${115 + r() * 30},${90 + r() * 20},0.5)`; x.beginPath(); x.arc(px, py, 2 + r() * 4, 0, Math.PI * 2); x.fill();
    }
    // fade bottom edge
    const g = x.createLinearGradient(0, oy + h - 30, 0, oy + h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(ox, oy + h - 30, w, 30); x.globalCompositeOperation = 'source-over';
    x.restore();
  }
  // ---- town: rows of small houses and trees
  {
    const [ox, oy, w, h] = R.town;
    x.save(); x.beginPath(); x.rect(ox, oy, w, h); x.clip();
    const roofCols = ['#6b7c8f', '#8a5a4a', '#5f6a63', '#7d6f62', '#4f5d70', '#9a7b5f', '#77808a'];
    const wallCols = ['#eae6de', '#e2d8c6', '#d8dcd9', '#efe9dd', '#cfc8bb'];
    for (let row = 0; row < 3; row++) {
      let px = ox - r() * 30;
      const base = oy + 150 + row * 32;
      while (px < ox + w) {
        const bw = 30 + r() * 46, bh = 26 + r() * 30 - row * 4;
        if (r() < 0.2) { // tree clump
          for (let k = 0; k < 14; k++) { x.fillStyle = `hsl(${95 + r() * 30},${25 + r() * 15}%,${28 + r() * 14}%)`; x.beginPath(); x.arc(px + r() * bw, base - r() * bh * 1.2, 6 + r() * 8, 0, Math.PI * 2); x.fill(); }
          px += bw * 0.8; continue;
        }
        x.fillStyle = wallCols[(r() * wallCols.length) | 0]; x.fillRect(px, base - bh, bw, bh + 40);
        // windows
        x.fillStyle = 'rgba(70,85,100,0.55)';
        for (let k = 0; k < 2; k++) x.fillRect(px + 6 + k * bw * 0.45, base - bh + 8, bw * 0.22, bh * 0.22);
        // roof
        x.fillStyle = roofCols[(r() * roofCols.length) | 0];
        x.beginPath(); x.moveTo(px - 4, base - bh); x.lineTo(px + bw * 0.5, base - bh - 10 - r() * 10); x.lineTo(px + bw + 4, base - bh); x.closePath(); x.fill();
        px += bw + 2 + r() * 6;
      }
    }
    // haze
    const g = x.createLinearGradient(0, oy, 0, oy + h); g.addColorStop(0, 'rgba(200,215,230,0.0)'); g.addColorStop(1, 'rgba(200,215,230,0.35)');
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(ox, oy, w, h); x.globalCompositeOperation = 'source-over';
    x.restore();
  }
  // ---- clouds
  const cloud = (rect, seed) => {
    const [ox, oy, w, h] = rect;
    const rr = mulberry32(seed);
    x.save(); x.beginPath(); x.rect(ox, oy, w, h); x.clip();
    const puffs = [];
    for (let i = 0; i < 46; i++) {
      const t = rr();
      const px = ox + w * (0.12 + 0.76 * t), hump = Math.sin(t * Math.PI);
      const py = oy + h * (0.78 - hump * (0.25 + rr() * 0.35));
      const rad = (22 + rr() * 40) * (0.6 + 0.6 * hump);
      puffs.push([px, py, rad]);
    }
    // shadow layer (bottom, bluish gray)
    for (const [px, py, rad] of puffs) {
      const g = x.createRadialGradient(px, py + rad * 0.3, 0, px, py + rad * 0.3, rad);
      g.addColorStop(0, 'rgba(196,206,222,0.9)'); g.addColorStop(0.7, 'rgba(196,206,222,0.5)'); g.addColorStop(1, 'rgba(196,206,222,0)');
      x.fillStyle = g; x.fillRect(px - rad, py - rad * 0.7, rad * 2, rad * 2);
    }
    for (const [px, py, rad] of puffs) {
      const g = x.createRadialGradient(px - rad * 0.2, py - rad * 0.35, 0, px, py - rad * 0.1, rad * 0.95);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(250,252,255,0.75)'); g.addColorStop(1, 'rgba(240,245,252,0)');
      x.fillStyle = g; x.fillRect(px - rad, py - rad * 1.1, rad * 2, rad * 2);
    }
    // flat soft bottom
    const g = x.createLinearGradient(0, oy + h * 0.72, 0, oy + h * 0.92); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(ox, oy + h * 0.72, w, h * 0.28); x.globalCompositeOperation = 'source-over';
    x.restore();
  };
  cloud(R.cloud1, 11); cloud(R.cloud2, 29);
  // ---- hedge / fence along the yard
  {
    const [ox, oy, w, h] = R.fence;
    x.save(); x.beginPath(); x.rect(ox, oy, w, h); x.clip();
    for (let i = 0; i < 1400; i++) {
      const px = ox + r() * w, py = oy + 30 + r() * (h - 30);
      x.fillStyle = `hsl(${95 + r() * 30},${35 + r() * 20}%,${22 + r() * 20}%)`; x.beginPath(); x.ellipse(px, py, 4 + r() * 6, 3 + r() * 4, r() * 3, 0, Math.PI * 2); x.fill();
    }
    x.restore();
  }
  // ---- trees (1024 cells, fine leaves)
  const tree = (rect, seed, hueBase, round) => {
    const [ox, oy, w, h] = rect;
    const rr = mulberry32(seed);
    x.save(); x.beginPath(); x.rect(ox, oy, w, h); x.clip();
    const cx = ox + w / 2, base = oy + h;
    // branches (recursive)
    const branch = (x0, y0, ang, len, wd, depth) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      const g = x.createLinearGradient(x0 - wd, 0, x0 + wd, 0); g.addColorStop(0, '#4a3a2e'); g.addColorStop(0.45, '#7a6553'); g.addColorStop(1, '#3d3027');
      x.strokeStyle = g; x.lineWidth = wd; x.lineCap = 'round';
      x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2 + (rr() - 0.5) * len * 0.3, (y0 + y1) / 2, x1, y1); x.stroke();
      if (depth <= 0) return;
      const n = 2 + (rr() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) branch(x1, y1, ang + (rr() - 0.5) * 1.3 + (i - (n - 1) / 2) * 0.5, len * (0.62 + rr() * 0.2), wd * 0.62, depth - 1);
    };
    // trunk
    const tg = x.createLinearGradient(cx - 40, 0, cx + 40, 0); tg.addColorStop(0, '#463629'); tg.addColorStop(0.4, '#7d6956'); tg.addColorStop(1, '#3a2d23');
    x.fillStyle = tg;
    x.beginPath(); x.moveTo(cx - 44, base); x.quadraticCurveTo(cx - 22, base - h * 0.2, cx - 18, base - h * 0.42); x.lineTo(cx + 18, base - h * 0.42); x.quadraticCurveTo(cx + 24, base - h * 0.2, cx + 46, base); x.fill();
    for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(40,30,22,${0.2 + rr() * 0.3})`; x.lineWidth = 1 + rr() * 2; const bx = cx - 30 + rr() * 60; x.beginPath(); x.moveTo(bx, base - rr() * h * 0.4); x.lineTo(bx + (rr() - 0.5) * 6, base - rr() * h * 0.4); x.stroke(); }
    for (let i = 0; i < 5; i++) branch(cx + (rr() - 0.5) * 10, base - h * 0.40, -Math.PI / 2 + (i - 2) * 0.42 + (rr() - 0.5) * 0.2, h * 0.17, 22, 3);
    // foliage clusters in a dome
    const clusters = [];
    const crownCy = oy + h * (round ? 0.36 : 0.38), crownRx = w * (round ? 0.42 : 0.40), crownRy = h * (round ? 0.31 : 0.33);
    for (let i = 0; i < 46; i++) {
      const a = rr() * Math.PI * 2, d = Math.pow(rr(), 0.6);
      const px = cx + Math.cos(a) * d * crownRx, py = crownCy + Math.sin(a) * d * crownRy * (Math.sin(a) > 0 ? 0.8 : 1);
      clusters.push([px, py, 70 + rr() * 70]);
    }
    clusters.sort((p, q) => p[1] - q[1]);
    for (const [px, py, rad] of clusters) {
      const top = clamp(1 - (py - (crownCy - crownRy)) / (crownRy * 2), 0, 1);
      // shadowed core
      const cg = x.createRadialGradient(px, py + rad * 0.2, 0, px, py, rad);
      cg.addColorStop(0, `hsla(${hueBase},45%,${10 + top * 6}%,0.95)`); cg.addColorStop(0.8, `hsla(${hueBase},45%,${14 + top * 6}%,0.8)`); cg.addColorStop(1, `hsla(${hueBase},45%,16%,0)`);
      x.fillStyle = cg; x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill();
      for (let k = 0; k < 520; k++) {
        const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * rad * 1.02;
        const lx = px + Math.cos(a) * d, ly = py + Math.sin(a) * d;
        const local = (-(ly - py) / rad * 0.55 - (lx - px) / rad * 0.2) * 0.5 + 0.5;
        const lit = clamp(local * 0.7 + top * 0.35 + (rr() - 0.5) * 0.35, 0, 1);
        x.fillStyle = `hsl(${hueBase + (rr() - 0.5) * 16 + lit * 8},${38 + rr() * 22}%,${14 + lit * 40}%)`;
        x.beginPath(); x.ellipse(lx, ly, 3 + rr() * 4, 1.8 + rr() * 2.2, rr() * Math.PI, 0, Math.PI * 2); x.fill();
      }
    }
    // a few sun flecks on top
    for (let i = 0; i < 900; i++) {
      const a = rr() * Math.PI * 2, d = Math.sqrt(rr());
      const lx = cx + Math.cos(a) * d * crownRx * 0.95, ly = crownCy + Math.sin(a) * d * crownRy * 0.95 - crownRy * 0.25;
      if (ly > crownCy) continue;
      x.fillStyle = `hsla(${hueBase - 18 + rr() * 10},65%,${58 + rr() * 15}%,0.75)`;
      x.beginPath(); x.ellipse(lx, ly, 2.5 + rr() * 3, 1.5 + rr() * 1.5, rr() * Math.PI, 0, Math.PI * 2); x.fill();
    }
    x.restore();
  };
  tree(R.tree, 71, 104, false);
  tree(R.tree2, 93, 92, true);
  // ---- birds (4 flap frames)
  for (let f = 0; f < 4; f++) {
    const [ox, oy, w, h] = R['bird' + f];
    const cx = ox + w / 2, cy = oy + h / 2;
    const flap = Math.sin(f / 4 * Math.PI * 2);
    x.fillStyle = '#3b3f46'; x.strokeStyle = '#3b3f46'; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath(); x.ellipse(cx, cy, 13, 6, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.moveTo(cx - 4, cy); x.quadraticCurveTo(cx - 25, cy - 18 * flap - 4, cx - 50, cy - 26 * flap); x.stroke();
    x.beginPath(); x.moveTo(cx + 4, cy); x.quadraticCurveTo(cx + 25, cy - 18 * flap - 4, cx + 50, cy - 26 * flap); x.stroke();
  }
  return c;
};

Paint.lawn = function () {
  const W = 256, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(555);
  x.fillStyle = '#7f9a5a'; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 4000; i++) { x.fillStyle = `hsla(${80 + r() * 30},${30 + r() * 20}%,${30 + r() * 25}%,0.5)`; x.fillRect(r() * W, r() * W, 2, 2); }
  return c;
};
