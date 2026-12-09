'use strict';
// ---------- wall decorations: children's crayon drawings, hats & bags on hooks, class plates ----------
const DECO_R = {
  d0: [0, 0, 256, 192], d1: [256, 0, 256, 192], d2: [512, 0, 256, 192], d3: [768, 0, 256, 192],
  d4: [0, 192, 256, 192], d5: [256, 192, 256, 192],
  hat: [512, 192, 160, 128], hook: [672, 192, 96, 64],
  b0: [0, 384, 160, 192], b1: [160, 384, 160, 192], b2: [320, 384, 160, 192], b3: [480, 384, 160, 192],
  p0: [0, 576, 224, 112], p1: [224, 576, 224, 112], p2: [448, 576, 224, 112], p3: [672, 576, 224, 112],
  p4: [0, 688, 224, 112], p5: [224, 688, 224, 112],
};
const decoUV = k => { const [x, y, w, h] = DECO_R[k]; return [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024]; };

Paint.deco = function (kinds) {
  const c = mkCanvas(1024, 1024), x = c.getContext('2d');
  const r = mulberry32(777);
  const crayon = (pts, col, w = 6, closed = false) => {
    for (let k = 0; k < 4; k++) {
      x.strokeStyle = col; x.globalAlpha = 0.35 + r() * 0.25; x.lineWidth = w * (0.5 + r() * 0.6); x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath();
      pts.forEach((p, i) => { const px = p[0] + (r() - 0.5) * 2.5, py = p[1] + (r() - 0.5) * 2.5; if (!i) x.moveTo(px, py); else x.lineTo(px, py); });
      if (closed) x.closePath();
      x.stroke();
    }
    x.globalAlpha = 1;
  };
  const scribbleFill = (cx, cy, rx, ry, col, ang = 0.6) => {
    x.save(); x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.clip();
    x.strokeStyle = col; x.lineCap = 'round';
    for (let i = -rx - ry; i < rx + ry; i += 4) {
      x.globalAlpha = 0.35 + r() * 0.3; x.lineWidth = 3 + r() * 2;
      x.beginPath(); x.moveTo(cx + i, cy - ry - 4); x.lineTo(cx + i + Math.tan(ang) * ry * 2, cy + ry + 4); x.stroke();
    }
    x.restore(); x.globalAlpha = 1;
  };
  const circlePts = (cx, cy, rx, ry, n = 24) => { const a = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; a.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return a; };
  const paper = (k, fn) => {
    const [ox, oy, w, h] = DECO_R[k];
    x.save(); x.translate(ox, oy);
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fbf9f3'); g.addColorStop(1, '#eeebe2');
    x.fillStyle = g; x.fillRect(6, 6, w - 12, h - 12);
    x.strokeStyle = 'rgba(0,0,0,0.08)'; x.lineWidth = 2; x.strokeRect(6, 6, w - 12, h - 12);
    fn(w, h);
    // tape corners
    x.fillStyle = 'rgba(240,235,200,0.75)';
    x.save(); x.translate(18, 14); x.rotate(-0.6); x.fillRect(-16, -6, 32, 12); x.restore();
    x.save(); x.translate(w - 18, 14); x.rotate(0.6); x.fillRect(-16, -6, 32, 12); x.restore();
    x.restore();
  };
  // 0 sun & tulips
  paper('d0', (w, h) => {
    scribbleFill(60, 55, 30, 30, '#f2b21c'); crayon(circlePts(60, 55, 30, 30), '#e88a12', 4);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; crayon([[60 + Math.cos(a) * 38, 55 + Math.sin(a) * 38], [60 + Math.cos(a) * 52, 55 + Math.sin(a) * 52]], '#e88a12', 4); }
    for (const [fx, col] of [[140, '#e0384a'], [190, '#f07ab0'], [225, '#7a5ad0']]) {
      crayon([[fx, 170], [fx, 115]], '#3b9a3a', 5);
      crayon([[fx, 150], [fx - 18, 135]], '#3b9a3a', 5);
      scribbleFill(fx, 105, 16, 14, col); crayon([[fx - 16, 100], [fx - 8, 92], [fx, 100], [fx + 8, 92], [fx + 16, 100], [fx + 12, 118], [fx - 12, 118]], col, 3, true);
    }
    crayon([[10, 172], [246, 168]], '#58b04a', 6);
  });
  // 1 house & tree
  paper('d1', (w, h) => {
    scribbleFill(95, 125, 55, 40, '#f4d07a'); crayon([[45, 165], [45, 95], [145, 95], [145, 165]], '#9b5a2a', 4);
    crayon([[35, 98], [95, 50], [155, 98]], '#d6402f', 6, true); scribbleFill(95, 80, 40, 18, '#e15a42');
    scribbleFill(80, 140, 10, 18, '#8a5530'); scribbleFill(120, 118, 12, 10, '#7fc4ee');
    crayon([[200, 168], [200, 110]], '#8a5530', 9);
    scribbleFill(200, 90, 36, 32, '#46a743'); crayon(circlePts(200, 90, 36, 32), '#2f8a36', 3);
    crayon([[10, 172], [246, 170]], '#58b04a', 6);
  });
  // 2 rainbow & cloud
  paper('d2', (w, h) => {
    const cols = ['#e5383b', '#f28c28', '#f6cf2a', '#4bb14a', '#3a7bd5', '#7d4fc4'];
    cols.forEach((col, i) => { const pts = []; for (let k = 0; k <= 20; k++) { const t = Math.PI + k / 20 * Math.PI; pts.push([128 + Math.cos(t) * (100 - i * 10), 160 + Math.sin(t) * (100 - i * 10)]); } crayon(pts, col, 8); });
    scribbleFill(48, 150, 34, 18, '#b9d8f2'); scribbleFill(208, 152, 34, 18, '#b9d8f2');
  });
  // 3 cat face
  paper('d3', (w, h) => {
    scribbleFill(128, 105, 62, 52, '#f0a858');
    crayon(circlePts(128, 105, 62, 52), '#c0702a', 4);
    crayon([[78, 75], [80, 32], [110, 58]], '#c0702a', 4); crayon([[178, 75], [176, 32], [146, 58]], '#c0702a', 4);
    scribbleFill(105, 98, 7, 9, '#2a2a2a'); scribbleFill(151, 98, 7, 9, '#2a2a2a');
    crayon([[118, 120], [128, 128], [138, 120]], '#d0505a', 4);
    for (const s of [-1, 1]) for (const d of [-6, 6]) crayon([[128 + s * 30, 122 + d], [128 + s * 70, 116 + d * 2]], '#6a4a2a', 2.5);
  });
  // 4 fish & sea
  paper('d4', (w, h) => {
    for (let i = 0; i < 4; i++) crayon([[10, 150 + i * 10], [60, 142 + i * 10], [120, 152 + i * 10], [180, 142 + i * 10], [246, 150 + i * 10]], '#4aa0e0', 4);
    scribbleFill(120, 85, 52, 30, '#f26a3a'); crayon(circlePts(120, 85, 52, 30), '#c84a20', 3);
    crayon([[170, 85], [205, 60], [205, 110]], '#c84a20', 4, true); scribbleFill(195, 85, 12, 20, '#f26a3a');
    scribbleFill(92, 78, 6, 6, '#222');
    crayon(circlePts(60, 40, 8, 8, 12), '#7fc0ee', 2); crayon(circlePts(76, 22, 5, 5, 10), '#7fc0ee', 2);
  });
  // 5 smiling family-of-flowers & butterfly
  paper('d5', (w, h) => {
    for (const [fx, col] of [[60, '#f5c518'], [128, '#ef5b7a'], [196, '#ff8c3a']]) {
      crayon([[fx, 172], [fx, 110]], '#3b9a3a', 5);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; scribbleFill(fx + Math.cos(a) * 18, 95 + Math.sin(a) * 18, 12, 12, col); }
      scribbleFill(fx, 95, 10, 10, '#8a5a2a');
    }
    scribbleFill(160, 40, 14, 10, '#6aa8f0'); scribbleFill(182, 40, 14, 10, '#6aa8f0'); crayon([[171, 30], [171, 52]], '#333', 3);
  });
  // hat (yellow kindergarten hat, front)
  {
    const [ox, oy, w, h] = DECO_R.hat;
    x.save(); x.translate(ox + w / 2, oy + 8);
    // elastic string
    x.strokeStyle = 'rgba(245,245,240,0.95)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(-40, 62); x.quadraticCurveTo(0, 125, 40, 62); x.stroke();
    // brim
    const bg = x.createLinearGradient(0, 60, 0, 90); bg.addColorStop(0, '#f6cc1c'); bg.addColorStop(1, '#d9a90c');
    x.fillStyle = bg; x.beginPath(); x.ellipse(0, 72, 72, 18, 0, 0, Math.PI * 2); x.fill();
    // crown
    const cg = x.createRadialGradient(-18, 20, 4, 0, 40, 62); cg.addColorStop(0, '#ffe56a'); cg.addColorStop(0.7, '#f7c816'); cg.addColorStop(1, '#d5a408');
    x.fillStyle = cg; x.beginPath(); x.moveTo(-50, 70); x.bezierCurveTo(-52, 10, 52, 10, 50, 70); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(160,120,0,0.5)'; x.lineWidth = 2;
    for (const s of [-1, 0, 1]) { x.beginPath(); x.moveTo(s * 18, 18); x.quadraticCurveTo(s * 32, 45, s * 30, 70); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.ellipse(-20, 34, 10, 16, -0.4, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  // hook
  {
    const [ox, oy, w, h] = DECO_R.hook;
    x.save(); x.translate(ox + w / 2, oy + 6);
    x.fillStyle = '#b9bcbf'; x.fillRect(-20, 0, 40, 14);
    x.strokeStyle = '#a3a6a9'; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(0, 10); x.lineTo(0, 34); x.quadraticCurveTo(0, 48, 12, 44); x.stroke();
    x.restore();
  }
  // bags (quilted fabric with patterns)
  const bagPat = [
    (w, h) => { x.fillStyle = '#7cc4e8'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,0.8)'; for (let yy = 8; yy < h; yy += 18) for (let xx = 8 + (yy / 18 % 2) * 9; xx < w; xx += 18) { x.beginPath(); x.arc(xx, yy, 4, 0, Math.PI * 2); x.fill(); } },
    (w, h) => { x.fillStyle = '#f7a8b8'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(220,60,90,0.35)'; for (let i = 0; i < w; i += 20) x.fillRect(i, 0, 10, h); for (let i = 0; i < h; i += 20) x.fillRect(0, i, w, 10); },
    (w, h) => { x.fillStyle = '#9ed36a'; x.fillRect(0, 0, w, h); for (let yy = 14; yy < h; yy += 28) for (let xx = 14; xx < w; xx += 28) { for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.arc(xx + Math.cos(a) * 5, yy + Math.sin(a) * 5, 3.5, 0, Math.PI * 2); x.fill(); } x.fillStyle = '#f5c518'; x.beginPath(); x.arc(xx, yy, 2.5, 0, Math.PI * 2); x.fill(); } },
    (w, h) => { x.fillStyle = '#f4d35e'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(230,120,40,0.45)'; for (let i = -h; i < w; i += 16) { x.save(); x.translate(i, 0); x.rotate(0.5); x.fillRect(0, 0, 6, h * 2); x.restore(); } },
  ];
  for (let i = 0; i < 4; i++) {
    const [ox, oy, w, h] = DECO_R['b' + i];
    x.save(); x.translate(ox, oy);
    // handles
    x.strokeStyle = '#d9d3c4'; x.lineWidth = 7;
    x.beginPath(); x.moveTo(w * 0.32, 70); x.quadraticCurveTo(w * 0.5, 2, w * 0.68, 70); x.stroke();
    x.save(); x.beginPath(); x.moveTo(16, 60); x.lineTo(w - 16, 60); x.lineTo(w - 10, h - 8); x.lineTo(10, h - 8); x.closePath(); x.clip();
    x.translate(10, 60); bagPat[i](w - 20, h - 68); x.translate(-10, -60);
    // soft folds
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,0.18)'); g.addColorStop(0.3, 'rgba(255,255,255,0.08)'); g.addColorStop(0.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.2)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.restore();
    x.strokeStyle = 'rgba(0,0,0,0.15)'; x.lineWidth = 2; x.strokeRect(12, 62, w - 24, h - 72);
    x.restore();
  }
  // plates with animal icons
  const plateCols = ['#f28c28', '#7a8a9a', '#f07ab0', '#6ab04a', '#3a9ad9', '#f2c018'];
  kinds.forEach((k, i) => {
    const [ox, oy, w, h] = DECO_R['p' + i];
    x.save(); x.translate(ox, oy);
    const rr = (x0, y0, ww, hh, rad) => { x.beginPath(); x.moveTo(x0 + rad, y0); x.arcTo(x0 + ww, y0, x0 + ww, y0 + hh, rad); x.arcTo(x0 + ww, y0 + hh, x0, y0 + hh, rad); x.arcTo(x0, y0 + hh, x0, y0, rad); x.arcTo(x0, y0, x0 + ww, y0, rad); x.closePath(); };
    x.fillStyle = plateCols[i % plateCols.length]; rr(4, 4, w - 8, h - 8, 18); x.fill();
    x.fillStyle = '#fffdf6'; rr(14, 14, w - 28, h - 28, 12); x.fill();
    const icon = Animals.icon(k);
    const s = (h - 30) / 300;
    x.save(); rr(14, 14, w - 28, h - 28, 12); x.clip();
    x.drawImage(icon, 256 - 180, (k === 'chicks' ? 60 : 110), 360, 300, w / 2 - 180 * s, 16, 360 * s, 300 * s);
    x.restore();
    x.restore();
  });
  return c;
};
