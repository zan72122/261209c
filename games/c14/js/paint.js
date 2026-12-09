'use strict';
// ---------- procedural painted textures (canvas 2D) ----------
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

const Paint = {};

// wood plank floor: 1024 x 2048 covers 2.5m (x) x 5m (z). alpha = gloss
Paint.floor = function () {
  const W = 1024, H = 2048, c = mkCanvas(W, H), x = c.getContext('2d');
  const R = mulberry32(11);
  const n = 20, pw = W / n;
  x.fillStyle = '#7a5434'; x.fillRect(0, 0, W, H);
  const planks = [];
  for (let i = 0; i < n; i++) {
    const y0 = -R() * H * 0.5;
    let y = y0;
    while (y < y0 + H - 1) {
      let len = (0.75 + R() * 1.05) / 5 * H;
      if (y + len > y0 + H - 0.3 / 5 * H) len = y0 + H - y;
      planks.push({ x: i * pw, y, w: pw, h: len, seed: (R() * 1e9) | 0 });
      y += len;
    }
  }
  const drawPlank = (p, oy) => {
    const r = mulberry32(p.seed);
    const y0 = p.y + oy;
    if (y0 > H || y0 + p.h < 0) return;
    x.save();
    x.beginPath(); x.rect(p.x, y0, p.w, p.h); x.clip();
    const hue = 30 + r() * 8, sat = 42 + r() * 16, lig = 50 + r() * 15;
    const g = x.createLinearGradient(p.x, 0, p.x + p.w, 0);
    g.addColorStop(0, hsl(hue, sat, lig - 2)); g.addColorStop(0.5, hsl(hue + 1, sat, lig + 2)); g.addColorStop(1, hsl(hue, sat, lig - 3));
    x.fillStyle = g; x.fillRect(p.x, y0, p.w, p.h);
    // long soft colour streaks
    for (let k = 0; k < 5; k++) {
      x.fillStyle = hsl(hue + r() * 6 - 3, sat, lig + (r() * 10 - 5), 0.18);
      const sx = p.x + r() * p.w; x.fillRect(sx, y0, 3 + r() * 10, p.h);
    }
    // grain lines
    const lines = 16 + (r() * 10) | 0;
    const ph = r() * 100, fr = 0.004 + r() * 0.006;
    for (let k = 0; k < lines; k++) {
      const bx = p.x + (k + r() * 0.8) / lines * p.w;
      const amp = 1 + r() * 3.5;
      const dark = r() < 0.7;
      x.strokeStyle = dark ? hsl(hue - 4, sat + 8, lig - 20 - r() * 10, 0.10 + r() * 0.16) : hsl(hue + 4, sat - 6, lig + 10, 0.10);
      x.lineWidth = 0.6 + r() * 1.5;
      x.beginPath();
      for (let yy = y0 - 10; yy <= y0 + p.h + 10; yy += 14) {
        const xx = bx + Math.sin(yy * fr + ph + k * 0.4) * amp + Math.sin(yy * 0.031 + k) * 0.5;
        if (yy === y0 - 10) x.moveTo(xx, yy); else x.lineTo(xx, yy);
      }
      x.stroke();
    }
    // cathedral figure
    if (r() < 0.45) {
      const cx = p.x + p.w * (0.3 + r() * 0.4), cy = y0 + p.h * (0.2 + r() * 0.6);
      for (let k = 0; k < 7; k++) {
        const wdt = 4 + k * 3.2, ht = 40 + k * 26;
        x.strokeStyle = hsl(hue - 5, sat + 10, lig - 22, 0.13); x.lineWidth = 1 + r();
        x.beginPath(); x.ellipse(cx, cy, wdt, ht, 0, 0, Math.PI * 2); x.stroke();
      }
    }
    if (r() < 0.12) { // small knot
      const kx = p.x + p.w * (0.25 + r() * 0.5), ky = y0 + r() * p.h;
      const kg = x.createRadialGradient(kx, ky, 0, kx, ky, 7);
      kg.addColorStop(0, hsl(hue - 8, 50, 22, 0.8)); kg.addColorStop(1, hsl(hue - 8, 50, 30, 0));
      x.fillStyle = kg; x.beginPath(); x.ellipse(kx, ky, 5, 9, 0, 0, Math.PI * 2); x.fill();
    }
    x.restore();
    // joints & gaps
    x.fillStyle = 'rgba(40,24,12,0.75)';
    x.fillRect(p.x, y0, 1.6, p.h);
    x.fillRect(p.x, y0, p.w, 1.6);
    x.fillStyle = 'rgba(255,236,200,0.16)';
    x.fillRect(p.x + 1.6, y0 + 1.6, 1.2, p.h - 1.6);
  };
  for (const p of planks) { drawPlank(p, 0); drawPlank(p, H); drawPlank(p, -H); }
  // overall wear / slight darkening along the walls (outer 10%)
  const g = x.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(60,35,15,0.10)'); g.addColorStop(0.12, 'rgba(60,35,15,0)'); g.addColorStop(0.88, 'rgba(60,35,15,0)'); g.addColorStop(1, 'rgba(60,35,15,0.10)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // gloss in alpha: per pixel image data
  const id = x.getImageData(0, 0, W, H), d = id.data;
  const gr = mulberry32(5);
  const glossCol = new Float32Array(n * 64);
  for (let i = 0; i < glossCol.length; i++) glossCol[i] = 0.72 + gr() * 0.25;
  for (let yy = 0; yy < H; yy++) {
    const yb = (yy / 32) | 0;
    for (let xx = 0; xx < W; xx++) {
      const i = (yy * W + xx) * 4;
      const col = (xx / pw) | 0;
      let gl = glossCol[(col * 64 + yb) & (glossCol.length - 1)] * 0.5 + glossCol[(col * 7 + 3) % glossCol.length] * 0.5;
      // wear path in the middle of the hall: slightly duller
      const cx = Math.abs(xx / W - 0.5);
      gl *= 0.86 + 0.14 * Math.min(1, cx * 3.2);
      d[i + 3] = (clamp(gl, 0.5, 1) * 255) | 0;
    }
  }
  return id;
};

Paint.plaster = function (base = [236, 229, 214]) {
  const W = 512, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(21);
  x.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 260; i++) {
    const px = r() * W, py = r() * W, rad = 20 + r() * 70;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    const l = r() < 0.5 ? 'rgba(255,252,245,0.06)' : 'rgba(170,150,120,0.045)';
    g.addColorStop(0, l); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { x.save(); x.translate(ox, oy); x.fillRect(px - rad, py - rad, rad * 2, rad * 2); x.restore(); }
  }
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = r() < 0.5 ? 'rgba(120,105,85,0.08)' : 'rgba(255,255,255,0.10)';
    x.fillRect(r() * W, r() * W, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  return c;
};

// vertical board wainscot: 512 x 512 covers 1m x 1m
Paint.wainscot = function () {
  const W = 512, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(31);
  const bw = W / 10;
  for (let i = 0; i < 10; i++) {
    const hue = 36 + r() * 6, sat = 38 + r() * 12, lig = 66 + r() * 8;
    x.fillStyle = hsl(hue, sat, lig); x.fillRect(i * bw, 0, bw, W);
    for (let k = 0; k < 14; k++) {
      const bx = i * bw + (k + r()) / 14 * bw;
      x.strokeStyle = hsl(hue - 4, sat + 8, lig - 18 - r() * 8, 0.12 + r() * 0.12);
      x.lineWidth = 0.6 + r() * 1.2;
      x.beginPath();
      const ph = r() * 9;
      for (let y = 0; y <= W; y += 16) { const xx = bx + Math.sin(y * 0.012 + ph) * 1.6; if (!y) x.moveTo(xx, y); else x.lineTo(xx, y); }
      x.stroke();
    }
    x.fillStyle = 'rgba(70,45,20,0.55)'; x.fillRect(i * bw, 0, 2, W);
    x.fillStyle = 'rgba(255,240,215,0.35)'; x.fillRect(i * bw + 2, 0, 1.5, W);
    x.fillStyle = 'rgba(70,45,20,0.12)'; x.fillRect(i * bw + bw - 4, 0, 4, W);
  }
  return c;
};

// ceiling: 512 covers 1.2 m (two 0.6 m tiles)
Paint.ceiling = function () {
  const W = 512, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(41);
  x.fillStyle = '#f1efe9'; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 2600; i++) {
    const px = r() * W, py = r() * W;
    x.strokeStyle = `rgba(110,105,95,${0.10 + r() * 0.12})`; x.lineWidth = 0.8 + r() * 0.8;
    x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + r() * 6 - 3, py + r() * 6 - 3, px + r() * 8 - 4, py + r() * 8 - 4); x.stroke();
  }
  x.fillStyle = '#e4e2dc';
  x.fillRect(0, 0, W, 5); x.fillRect(0, W / 2 - 2.5, W, 5); x.fillRect(0, 0, 5, W); x.fillRect(W / 2 - 2.5, 0, 5, W);
  x.fillStyle = 'rgba(0,0,0,0.08)';
  x.fillRect(0, 5, W, 2); x.fillRect(0, W / 2 + 2.5, W, 2); x.fillRect(5, 0, 2, W); x.fillRect(W / 2 + 2.5, 0, 2, W);
  return c;
};

// natural wood for trims
Paint.wood = function (hue = 30, lig = 52, seed = 51) {
  const W = 256, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(seed);
  x.fillStyle = hsl(hue, 45, lig); x.fillRect(0, 0, W, W);
  for (let k = 0; k < 40; k++) {
    const by = r() * W;
    x.strokeStyle = hsl(hue - 3, 50, lig - 15 - r() * 10, 0.15 + r() * 0.15); x.lineWidth = 0.6 + r() * 1.4;
    x.beginPath();
    for (let xx = 0; xx <= W; xx += 16) { const yy = by + Math.sin(xx * 0.02 + k) * 2; if (!xx) x.moveTo(xx, yy); else x.lineTo(xx, yy); }
    x.stroke();
  }
  return c;
};

// sliding classroom door: 512 x 1024 = 0.95 x 1.93 m. upper part frosted glass (handled in shader)
Paint.door = function (seed, side) {
  const W = 512, H = 1024, c = mkCanvas(W, H), x = c.getContext('2d');
  const r = mulberry32(seed);
  const pxm = W / 0.95; // px per meter
  const hue = 32 + r() * 4;
  // base wood
  const wood = (x0, y0, w, h, vertical, l = 60) => {
    x.fillStyle = hsl(hue, 42, l + r() * 4); x.fillRect(x0, y0, w, h);
    const n = vertical ? (w / 5) | 0 : (h / 5) | 0;
    for (let k = 0; k < n; k++) {
      x.strokeStyle = hsl(hue - 3, 48, l - 18 - r() * 10, 0.12 + r() * 0.12); x.lineWidth = 0.6 + r() * 1.2;
      x.beginPath();
      if (vertical) { const bx = x0 + r() * w; for (let yy = y0; yy <= y0 + h; yy += 20) { const xx = bx + Math.sin(yy * 0.015 + k) * 1.5; if (yy === y0) x.moveTo(xx, yy); else x.lineTo(xx, yy); } }
      else { const by = y0 + r() * h; for (let xx = x0; xx <= x0 + w; xx += 20) { const yy = by + Math.sin(xx * 0.02 + k) * 1.2; if (xx === x0) x.moveTo(xx, yy); else x.lineTo(xx, yy); } }
      x.stroke();
    }
  };
  const Y = m => H - m * pxm; // meters from bottom -> canvas y
  const st = 0.075 * pxm;
  wood(0, 0, W, H, true, 58);
  // lower panel (inset)
  const p0 = Y(0.88), p1 = Y(0.16);
  wood(st + 6, p0 + 6, W - 2 * st - 12, p1 - p0 - 12, true, 62);
  x.strokeStyle = 'rgba(60,35,15,0.35)'; x.lineWidth = 4; x.strokeRect(st + 4, p0 + 4, W - 2 * st - 8, p1 - p0 - 8);
  x.strokeStyle = 'rgba(255,235,205,0.3)'; x.lineWidth = 2; x.strokeRect(st + 9, p0 + 9, W - 2 * st - 18, p1 - p0 - 18);
  // rails
  wood(0, Y(0.16), W, 0.16 * pxm, false, 56);
  wood(0, Y(0.98), W, 0.10 * pxm, false, 56);
  wood(0, 0, W, Y(1.86), false, 56);
  // stiles over rails
  wood(0, 0, st, H, true, 57); wood(W - st, 0, st, H, true, 57);
  // glass area (frosted; shader overrides, but paint a neutral base)
  x.fillStyle = '#dfe3e6'; x.fillRect(st, Y(1.86), W - 2 * st, Y(0.98) - Y(1.86));
  // glazing bead shadow
  x.strokeStyle = 'rgba(50,30,10,0.5)'; x.lineWidth = 5; x.strokeRect(st, Y(1.86), W - 2 * st, Y(0.98) - Y(1.86));
  // joints
  x.fillStyle = 'rgba(60,35,15,0.4)';
  x.fillRect(st - 1, 0, 2, H); x.fillRect(W - st - 1, 0, 2, H);
  // recessed pull (引き手)
  const hx = side > 0 ? W - st * 0.5 - 4 : st * 0.5 + 4, hy = Y(0.86);
  const pull = (cx, cy) => {
    x.fillStyle = '#5c5a55'; x.beginPath(); x.ellipse(cx, cy, 13, 34, 0, 0, Math.PI * 2); x.fill();
    const g = x.createLinearGradient(cx - 13, 0, cx + 13, 0);
    g.addColorStop(0, '#2b2a28'); g.addColorStop(0.5, '#4a4844'); g.addColorStop(1, '#8d8b85');
    x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, 9, 29, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(cx, cy, 13, 34, 0, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
  };
  pull(hx, hy);
  // edge darkening
  const eg = x.createLinearGradient(0, 0, W, 0);
  eg.addColorStop(0, 'rgba(50,30,10,0.18)'); eg.addColorStop(0.05, 'rgba(0,0,0,0)'); eg.addColorStop(0.95, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(50,30,10,0.18)');
  x.fillStyle = eg; x.fillRect(0, 0, W, H);
  return c;
};

Paint.white = function (col = '#ffffff') { const c = mkCanvas(8, 8), x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 8, 8); return c; };

Paint.fabric = function () {
  const W = 256, c = mkCanvas(W, W), x = c.getContext('2d');
  const r = mulberry32(61);
  x.fillStyle = '#f4f1e6'; x.fillRect(0, 0, W, W);
  for (let i = 0; i < W; i += 2) {
    x.fillStyle = `rgba(150,140,110,${0.05 + r() * 0.05})`; x.fillRect(0, i, W, 1);
    x.fillStyle = `rgba(150,140,110,${0.04 + r() * 0.05})`; x.fillRect(i, 0, 1, W);
  }
  // subtle woven small dots pattern (lace like)
  for (let yy = 8; yy < W; yy += 32) for (let xx = 8; xx < W; xx += 32) {
    x.fillStyle = 'rgba(255,255,255,0.5)'; x.beginPath(); x.arc(xx + ((yy / 32) % 2) * 16, yy, 3, 0, Math.PI * 2); x.fill();
  }
  return c;
};

// small room interior wall
Paint.roomWall = function () {
  const c = Paint.plaster([228, 236, 230]);
  const x = c.getContext('2d');
  return c;
};

// ---------- fx atlas (4x4 cells of 128) ----------
// 0 soft blob (shadow) 1 dust dot 2 lamp glow 3 leaf 4 wisp 5 sparkle 6 ray 7 petal
Paint.fx = function () {
  const W = 512, c = mkCanvas(W, W), x = c.getContext('2d');
  const cell = (i) => [(i % 4) * 128, ((i / 4) | 0) * 128];
  const rad = (i, stops) => {
    const [cx, cy] = cell(i); const g = x.createRadialGradient(cx + 64, cy + 64, 0, cx + 64, cy + 64, 62);
    for (const [o, col] of stops) g.addColorStop(o, col);
    x.fillStyle = g; x.fillRect(cx, cy, 128, 128);
  };
  rad(0, [[0, 'rgba(0,0,0,1)'], [0.35, 'rgba(0,0,0,0.75)'], [0.7, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0)']]);
  rad(1, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
  rad(2, [[0, 'rgba(255,250,240,0.9)'], [0.2, 'rgba(255,245,230,0.35)'], [0.6, 'rgba(255,240,220,0.08)'], [1, 'rgba(255,240,220,0)']]);
  { // leaf
    const [cx, cy] = cell(3);
    x.save(); x.translate(cx + 64, cy + 64); x.rotate(-0.6);
    const g = x.createLinearGradient(-40, 0, 40, 0); g.addColorStop(0, '#6f9b3a'); g.addColorStop(1, '#3f6e22');
    x.fillStyle = g; x.beginPath(); x.moveTo(-50, 0); x.quadraticCurveTo(0, -30, 50, 0); x.quadraticCurveTo(0, 30, -50, 0); x.fill();
    x.strokeStyle = 'rgba(220,240,180,0.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-46, 0); x.lineTo(46, 0); x.stroke();
    x.restore();
  }
  { // wisp
    const [cx, cy] = cell(4);
    for (let i = 0; i < 6; i++) {
      const g = x.createRadialGradient(cx + 64 + (i - 3) * 6, cy + 64, 0, cx + 64 + (i - 3) * 6, cy + 64, 40 - Math.abs(i - 3) * 6);
      g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(cx, cy, 128, 128);
    }
  }
  { // sparkle
    const [cx, cy] = cell(5);
    const g = x.createRadialGradient(cx + 64, cy + 64, 0, cx + 64, cy + 64, 60);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,250,220,0.5)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = g; x.fillRect(cx, cy, 128, 128);
    x.fillStyle = 'rgba(255,255,255,0.9)';
    x.beginPath(); x.moveTo(cx + 64, cy + 6); x.lineTo(cx + 68, cy + 60); x.lineTo(cx + 122, cy + 64); x.lineTo(cx + 68, cy + 68); x.lineTo(cx + 64, cy + 122); x.lineTo(cx + 60, cy + 68); x.lineTo(cx + 6, cy + 64); x.lineTo(cx + 60, cy + 60); x.closePath(); x.fill();
  }
  { // god ray (vertical soft bar)
    const [cx, cy] = cell(6);
    const g = x.createLinearGradient(cx, 0, cx + 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(cx, cy, 128, 128);
    const g2 = x.createLinearGradient(0, cy, 0, cy + 128);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.15, 'rgba(0,0,0,1)'); g2.addColorStop(0.85, 'rgba(0,0,0,1)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = g2; x.fillRect(cx, cy, 128, 128); x.globalCompositeOperation = 'source-over';
  }
  { // petal (pale pink)
    const [cx, cy] = cell(7);
    x.save(); x.translate(cx + 64, cy + 64);
    const g = x.createRadialGradient(0, 10, 0, 0, 0, 50); g.addColorStop(0, '#fff3f6'); g.addColorStop(1, '#f6bfd0');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, 48); x.bezierCurveTo(-46, 20, -34, -40, -6, -44); x.lineTo(0, -34); x.lineTo(6, -44); x.bezierCurveTo(34, -40, 46, 20, 0, 48); x.fill();
    x.restore();
  }
  { // feather-ish soft streak for speed lines (cell 8)
    const [cx, cy] = cell(8);
    const g = x.createLinearGradient(cx, 0, cx + 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(cx, cy + 58, 128, 12);
  }
  return c;
};
Paint.fxUV = (i) => { const u = (i % 4) * 0.25, v = 1 - (((i / 4) | 0) + 1) * 0.25; return [u, v, u + 0.25, v + 0.25]; };
