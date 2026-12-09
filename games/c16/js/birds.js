'use strict';
/* ---------- 鳥（公園にいる本物の鳥たち） ---------- */

const BPX = 4; // 部品キャッシュの解像度（1単位あたりpx）

const SPECIES = {
  sparrow: {
    size: 1.0, box: [-32, -40, 26, 6],
    body: { x: 0, y: -12.5, rx: 15, ry: 11.5, rot: -0.35 },
    head: { x: 10.5, y: -24, r: 9.2 }, neck: { x: 6, y: -19 },
    tail: [[-9, -14], [-26, -6], [-27.5, -2.5], [-25.5, 0], [-10, -6]], tailCol: '#5d4128', tailEdge: '#9a7a55',
    back: '#8b6440', belly: '#ddd4c5', flank: '#c4b49c',
    wing: { s: [6, -19], t: [-19, -7], w: 9, col: '#7d5636', dark: '#3c2a1a', edge: '#caa87b', bar: '#f1ece2' },
    span: 25, chord: 11,
    beak: { x: 18.4, y: -23.5, len: 5.6, h: 4.8, col: '#2e2b28', low: '#45403b' },
    eye: { x: 13.6, y: -25.8, r: 1.95 },
    legCol: '#a5867a', flap: 5.5, call: 'sparrow',
  },
  tit: {
    size: 0.98, box: [-34, -40, 26, 6],
    body: { x: 0, y: -12.5, rx: 14, ry: 11, rot: -0.33 },
    head: { x: 10, y: -24, r: 9 }, neck: { x: 6, y: -19 },
    tail: [[-9, -13.5], [-29, -6], [-30, -2.5], [-28, 0], [-10, -6]], tailCol: '#4f5966', tailEdge: '#e8ecef',
    back: '#7e8a96', belly: '#eef0ea', flank: '#d9dcd4',
    wing: { s: [6, -19], t: [-19, -7], w: 8.5, col: '#6c7886', dark: '#3a414a', edge: '#b9c3cc', bar: '#f6f7f4' },
    span: 24, chord: 10.5,
    beak: { x: 18.2, y: -23.6, len: 4.6, h: 3.6, col: '#1d1d1f', low: '#2b2b2e' },
    eye: { x: 13.4, y: -25.6, r: 1.85 },
    legCol: '#7d8590', flap: 5.8, call: 'tit',
  },
  whiteeye: {
    size: 0.86, box: [-32, -40, 28, 6],
    body: { x: 0, y: -12, rx: 13.5, ry: 10.5, rot: -0.32 },
    head: { x: 9.8, y: -23.2, r: 8.6 }, neck: { x: 6, y: -18.5 },
    tail: [[-9, -13], [-26, -6], [-27, -3], [-25, -0.5], [-10, -6]], tailCol: '#5e7026', tailEdge: '#8ea03a',
    back: '#8fa236', belly: '#eceade', flank: '#cdbd9c',
    wing: { s: [6, -18.5], t: [-18, -7], w: 8.5, col: '#73862c', dark: '#4a5a1e', edge: '#a6b84a', bar: null },
    span: 23, chord: 10,
    beak: { x: 17.6, y: -23, len: 6.2, h: 3.2, col: '#3b3d3f', low: '#55585a' },
    eye: { x: 12.8, y: -24.6, r: 1.85 },
    legCol: '#6c7078', flap: 6, call: 'whiteeye',
  },
  longtail: {
    size: 0.92, box: [-48, -40, 24, 6],
    body: { x: 0, y: -12.5, rx: 13, ry: 12, rot: -0.15 },
    head: { x: 8.2, y: -22.5, r: 8.8 }, neck: { x: 5, y: -18 },
    tail: [[-9, -14], [-43, -11], [-44.5, -8.5], [-43, -6.5], [-10, -8]], tailCol: '#252223', tailEdge: '#f2f0ee',
    back: '#2a2728', belly: '#fbf8f4', flank: '#f1dcd8',
    wing: { s: [4, -19.5], t: [-17, -9], w: 8, col: '#2c2a2b', dark: '#121112', edge: '#e9e4e0', bar: null },
    span: 22, chord: 10,
    beak: { x: 16.6, y: -22.6, len: 3.2, h: 3.6, col: '#1a1a1a', low: '#2a2a2a' },
    eye: { x: 12.4, y: -24, r: 1.8 },
    legCol: '#5e5a5a', flap: 6.5, call: 'longtail',
  },
  bulbul: {
    size: 1.22, box: [-38, -42, 30, 6],
    body: { x: 0, y: -13, rx: 17, ry: 11, rot: -0.42 },
    head: { x: 12, y: -26, r: 9.4 }, neck: { x: 7, y: -20 },
    tail: [[-11, -12], [-34, -2], [-35, 1.5], [-33, 3.5], [-12, -5]], tailCol: '#575c66', tailEdge: '#6e7480',
    back: '#7a818f', belly: '#9aa0aa', flank: '#8a8f98',
    wing: { s: [7, -20], t: [-22, -5], w: 9.5, col: '#686e79', dark: '#454a52', edge: '#8e94a0', bar: null },
    span: 30, chord: 12,
    beak: { x: 20.6, y: -26, len: 8, h: 4, col: '#2a2a2c', low: '#3a3a3c' },
    eye: { x: 15.4, y: -27.8, r: 2.0 },
    legCol: '#4a4a4e', flap: 4.6, call: 'bulbul',
  },
  dove: {
    size: 1.5, box: [-40, -44, 32, 6],
    body: { x: 0, y: -14, rx: 21, ry: 13.5, rot: -0.12 },
    head: { x: 19, y: -29, r: 7.8 }, neck: { x: 13, y: -22 },
    tail: [[-15, -16], [-37, -12], [-38, -8], [-36, -6], [-16, -9]], tailCol: '#55504c', tailEdge: '#e8e4de',
    back: '#8e7c70', belly: '#b89a8c', flank: '#a68a7c',
    wing: { s: [10, -20], t: [-22, -12], w: 12, col: '#8a6e5c', dark: '#3e3029', edge: '#c07c4a', bar: null },
    span: 36, chord: 15,
    beak: { x: 26, y: -29.5, len: 6, h: 3, col: '#6a6266', low: '#7a7276' },
    eye: { x: 22, y: -30.8, r: 1.7 },
    legCol: '#c06a6a', flap: 3.8, call: 'dove',
  },
};

function bodyPath(g, sp) {
  const b = sp.body;
  g.beginPath();
  g.ellipse(b.x, b.y, b.rx, b.ry, b.rot, 0, TAU);
}

function paintTail(g, sp) {
  const t = sp.tail;
  g.beginPath();
  g.moveTo(t[0][0], t[0][1]);
  for (let i = 1; i < t.length; i++) g.lineTo(t[i][0], t[i][1]);
  g.closePath();
  const gr = g.createLinearGradient(t[0][0], t[0][1], t[2][0], t[2][1]);
  gr.addColorStop(0, sp.tailCol);
  gr.addColorStop(1, rgba(shadeRgb(sp.tailCol, -0.2)));
  g.fillStyle = gr;
  g.fill();
  // 羽の線
  g.strokeStyle = rgba(sp.tailEdge, 0.7);
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(t[4][0], t[4][1]); g.lineTo(t[3][0], t[3][1]);
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.moveTo(t[0][0] - 2, (t[0][1] + t[4][1]) / 2); g.lineTo(t[2][0] + 1, t[2][1]); g.stroke();
}

function paintBody(g, sp, name) {
  paintTail(g, sp);
  const b = sp.body;
  // 下地（おなか）
  bodyPath(g, sp);
  const bg = g.createLinearGradient(b.x - b.rx, b.y - b.ry, b.x + b.rx * 0.4, b.y + b.ry);
  bg.addColorStop(0, sp.belly);
  bg.addColorStop(1, rgba(shadeRgb(sp.flank, -0.1)));
  g.fillStyle = bg;
  g.fill();
  g.save();
  bodyPath(g, sp);
  g.clip();
  // 背中
  const backPath = (grow) => {
    g.beginPath();
    g.ellipse(b.x - 4, b.y - b.ry * 0.62, b.rx * 1.12 + grow, b.ry * 0.82 + grow, b.rot - 0.06, 0, TAU);
  };
  if (name === 'longtail') {
    // 白い体・黒い背中・ピンクの肩羽
    g.fillStyle = '#efc8c4';
    backPath(1.4); g.fill();
    g.fillStyle = sp.back;
    g.beginPath(); g.ellipse(b.x - 5, b.y - b.ry * 0.9, b.rx * 1.1, b.ry * 0.55, b.rot - 0.05, 0, TAU); g.fill();
    g.fillStyle = 'rgba(232,180,178,0.6)';
    g.beginPath(); g.ellipse(b.x - 3, b.y + b.ry * 0.7, b.rx * 0.7, b.ry * 0.35, 0, 0, TAU); g.fill();
  } else {
    g.fillStyle = rgba(sp.back, 0.5);
    backPath(1.5); g.fill();
    g.fillStyle = sp.back;
    backPath(0); g.fill();
  }
  if (name === 'sparrow') {
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const x = b.x - 12 + (i % 7) * 3.6 + (i > 6 ? 1.6 : 0), y = b.y - 8 + (i > 6 ? 4 : 0) + (i % 2);
      g.strokeStyle = 'rgba(52,34,20,0.8)'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(x + 2, y - 0.8); g.lineTo(x - 2.5, y + 0.8); g.stroke();
      g.strokeStyle = 'rgba(214,180,130,0.55)'; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(x + 2.5, y + 0.6); g.lineTo(x - 1.5, y + 2); g.stroke();
    }
    // 胸の黒（のど）
    g.fillStyle = '#2a2420';
    g.beginPath(); g.ellipse(b.x + 11, b.y - 7.5, 4, 3.4, -0.4, 0, TAU); g.fill();
  }
  if (name === 'tit') {
    g.fillStyle = '#95a75e';
    g.beginPath(); g.ellipse(b.x + 3, b.y - b.ry * 0.75, b.rx * 0.6, b.ry * 0.45, b.rot, 0, TAU); g.fill();
    // ネクタイ
    g.strokeStyle = '#18181a';
    g.lineWidth = 5.5;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(b.x, b.y, b.rx - 2.4, b.ry - 2.2, b.rot, -0.55, 0.95);
    g.stroke();
  }
  if (name === 'whiteeye') {
    g.fillStyle = 'rgba(226,214,72,0.9)';
    g.beginPath(); g.ellipse(b.x + 10, b.y - 6.5, 5, 4, -0.5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(190,165,120,0.55)';
    g.beginPath(); g.ellipse(b.x - 2, b.y + 4, 8, 4, -0.2, 0, TAU); g.fill();
  }
  if (name === 'bulbul') {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * TAU, d = Math.random();
      const x = b.x + 4 + Math.cos(a) * d * 10, y = b.y + 3 + Math.sin(a) * d * 6;
      g.fillStyle = 'rgba(235,238,242,0.55)';
      g.beginPath(); g.ellipse(x, y, 1.1, 0.7, 0, 0, TAU); g.fill();
    }
  }
  if (name === 'dove') {
    // 首の縞模様
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? '#8a9aaa' : '#2a2a30';
      g.beginPath(); g.ellipse(b.x + 12 - i * 1.6, b.y - 8 + i * 1.2, 1.1, 3.6, 0.5, 0, TAU); g.fill();
    }
  }
  // 羽毛のふわふわ
  for (let i = 0; i < 50; i++) {
    const a = Math.random() * TAU, d = Math.sqrt(Math.random());
    const x = b.x + Math.cos(a) * d * b.rx * 0.9, y = b.y + Math.sin(a) * d * b.ry * 0.9;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
    g.lineWidth = 0.6;
    g.beginPath(); g.arc(x, y, 1.6, 0.3, 2.6); g.stroke();
  }
  // 陰影
  const sh = g.createRadialGradient(b.x - b.rx * 0.35, b.y - b.ry * 0.5, 1, b.x, b.y, b.rx * 1.3);
  sh.addColorStop(0, 'rgba(255,250,235,0.22)');
  sh.addColorStop(0.55, 'rgba(255,250,235,0)');
  sh.addColorStop(1, 'rgba(20,12,5,0.38)');
  g.fillStyle = sh;
  g.fillRect(b.x - b.rx * 2, b.y - b.ry * 2, b.rx * 4, b.ry * 4);
  g.restore();
}

function wingFoldPath(g, sp) {
  const w = sp.wing;
  const [sx, sy] = w.s, [tx, ty] = w.t;
  const mx = (sx + tx) / 2, my = (sy + ty) / 2;
  const dx = tx - sx, dy = ty - sy, dl = Math.hypot(dx, dy);
  const nx = -dy / dl, ny = dx / dl; // 下向き法線
  g.beginPath();
  g.moveTo(sx, sy);
  g.bezierCurveTo(mx - nx * w.w * 0.9 + dx * -0.1, my - ny * w.w * 0.9, tx - nx * 2 - dx * 0.15, ty - ny * 2, tx, ty);
  g.bezierCurveTo(tx + nx * 2.5 - dx * 0.25, ty + ny * 2.5, mx + nx * w.w * 0.55, my + ny * w.w * 0.55, sx + nx * 3, sy + ny * 3);
  g.closePath();
  return { sx, sy, tx, ty, nx, ny, dx, dy };
}

function paintWingFold(g, sp, name) {
  const w = sp.wing;
  const p = wingFoldPath(g, sp);
  const gr = g.createLinearGradient(p.sx, p.sy - 4, p.tx, p.ty + 4);
  gr.addColorStop(0, w.col);
  gr.addColorStop(1, rgba(shadeRgb(w.col, -0.25)));
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  // 風切羽
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const f = 0.25 + i * 0.13;
    const x0 = lerp(p.sx, p.tx, f) + p.nx * 4, y0 = lerp(p.sy, p.ty, f) + p.ny * 4;
    g.strokeStyle = rgba(w.dark, 0.85);
    g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(x0 - p.nx * 6, y0 - p.ny * 6); g.lineTo(x0 + p.dx * 0.35, y0 + p.dy * 0.35); g.stroke();
    g.strokeStyle = rgba(w.edge, 0.8);
    g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(x0 - p.nx * 5 + 1.6, y0 - p.ny * 5 + 1.2); g.lineTo(x0 + p.dx * 0.35 + 1.2, y0 + p.dy * 0.35 + 1.4); g.stroke();
  }
  // 雨覆
  for (let i = 0; i < 5; i++) {
    const f = 0.1 + i * 0.09;
    const x0 = lerp(p.sx, p.tx, f), y0 = lerp(p.sy, p.ty, f);
    g.fillStyle = rgba(shadeRgb(w.col, name === 'sparrow' ? -0.2 : 0.06), 0.9);
    g.beginPath(); g.ellipse(x0 + p.nx * 1.5, y0 + p.ny * 1.5, 3.6, 2.6, Math.atan2(p.dy, p.dx), 0, TAU); g.fill();
    g.strokeStyle = rgba(w.edge, 0.6); g.lineWidth = 0.6;
    g.beginPath(); g.ellipse(x0 + p.nx * 1.5, y0 + p.ny * 1.5, 3.6, 2.6, Math.atan2(p.dy, p.dx), 0.2, 2.8); g.stroke();
  }
  if (w.bar) {
    g.strokeStyle = w.bar; g.lineWidth = 1.6;
    for (const f of [0.22, 0.4]) {
      const x0 = lerp(p.sx, p.tx, f), y0 = lerp(p.sy, p.ty, f);
      g.beginPath(); g.moveTo(x0 - p.nx * 3.5, y0 - p.ny * 3.5); g.lineTo(x0 + p.nx * 4, y0 + p.ny * 4); g.stroke();
    }
  }
  if (name === 'dove') {
    // うろこ模様
    for (let i = 0; i < 14; i++) {
      const f = 0.08 + (i % 7) * 0.1, side = i < 7 ? -2 : 3;
      const x0 = lerp(p.sx, p.tx, f) + p.nx * side, y0 = lerp(p.sy, p.ty, f) + p.ny * side;
      g.fillStyle = '#3e3029';
      g.beginPath(); g.ellipse(x0, y0, 2.6, 2, 0, 0, TAU); g.fill();
      g.strokeStyle = '#c07c4a'; g.lineWidth = 1;
      g.beginPath(); g.arc(x0, y0, 2.7, -0.2, Math.PI + 0.2); g.stroke();
    }
  }
  if (name === 'longtail') {
    g.strokeStyle = 'rgba(240,236,232,0.9)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(lerp(p.sx, p.tx, 0.45) + p.nx * 3, lerp(p.sy, p.ty, 0.45) + p.ny * 3); g.lineTo(lerp(p.sx, p.tx, 0.85) + p.nx * 2, lerp(p.sy, p.ty, 0.85) + p.ny * 2); g.stroke();
  }
  const sh = g.createLinearGradient(p.sx, p.sy - 6, p.sx + p.nx * 8, p.sy + p.ny * 8);
  sh.addColorStop(0, 'rgba(255,250,235,0.16)');
  sh.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = sh;
  g.fillRect(-60, -60, 120, 120);
  g.restore();
  g.strokeStyle = 'rgba(20,12,6,0.35)'; g.lineWidth = 0.6;
  wingFoldPath(g, sp); g.stroke();
}

function paintHead(g, sp, name, blink) {
  const h = sp.head, e = sp.eye;
  const n = sp.neck;
  // 首（体とつなぐ）
  g.fillStyle = name === 'tit' ? '#1a1a1c' : name === 'longtail' ? '#fbf8f4' : name === 'sparrow' ? '#efe9de' : name === 'whiteeye' ? '#9bb03c' : name === 'dove' ? '#a08c84' : sp.back;
  g.beginPath(); g.ellipse((h.x + n.x) / 2 - 1, (h.y + n.y) / 2 + 2, h.r * 0.8, h.r * 0.75, -0.6, 0, TAU); g.fill();
  g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU);
  const base = { sparrow: '#efe9de', tit: '#1b1b1e', whiteeye: '#93a83a', longtail: '#fbf8f4', bulbul: '#80879a', dove: '#a3908a' }[name];
  g.fillStyle = base;
  g.fill();
  g.save();
  g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU);
  g.ellipse((h.x + n.x) / 2 - 1, (h.y + n.y) / 2 + 2, h.r * 0.8, h.r * 0.75, -0.6, 0, TAU);
  g.clip();
  if (name === 'sparrow') {
    g.fillStyle = '#8a4b2b';
    g.beginPath(); g.ellipse(h.x - 2.5, h.y - 5.5, h.r * 1.15, h.r * 0.62, -0.25, 0, TAU); g.fill();
    g.fillStyle = 'rgba(138,75,43,0.6)';
    g.beginPath(); g.ellipse(h.x - 7, h.y + 2, 4.5, 6, 0.2, 0, TAU); g.fill();
    g.fillStyle = '#211c19';
    g.beginPath(); g.ellipse(h.x + 0.8, h.y + 1.6, 2.6, 2.2, 0, 0, TAU); g.fill(); // 頬の黒点
    g.beginPath(); g.ellipse(h.x + 6.5, h.y + 6.2, 4.2, 3.6, -0.3, 0, TAU); g.fill(); // のど
    g.beginPath(); g.ellipse(h.x + 6.4, h.y - 0.6, 2.4, 1.3, 0.2, 0, TAU); g.fill(); // 目先
  } else if (name === 'tit') {
    const gg = g.createRadialGradient(h.x - 2, h.y - 5, 0, h.x, h.y, h.r);
    gg.addColorStop(0, 'rgba(90,100,130,0.6)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg; g.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
    g.fillStyle = '#f7f7f3';
    g.beginPath(); g.ellipse(h.x - 0.5, h.y + 2.4, 5.4, 3.7, -0.15, 0, TAU); g.fill();
    g.fillStyle = 'rgba(245,245,240,0.85)';
    g.beginPath(); g.ellipse(h.x - 7.5, h.y - 3.5, 2.2, 1.6, 0.4, 0, TAU); g.fill();
  } else if (name === 'whiteeye') {
    g.fillStyle = '#e1d64a';
    g.beginPath(); g.ellipse(h.x + 5, h.y + 6, 5.5, 4.2, -0.4, 0, TAU); g.fill();
    g.fillStyle = 'rgba(80,95,30,0.35)';
    g.beginPath(); g.ellipse(h.x - 2, h.y - 5, 8, 4, -0.2, 0, TAU); g.fill();
  } else if (name === 'longtail') {
    g.fillStyle = '#1c1a1a';
    g.beginPath();
    g.moveTo(h.x + 5.5, h.y - 4.2);
    g.quadraticCurveTo(h.x - 2, h.y - 6.5, h.x - 10, h.y - 2.5);
    g.lineTo(h.x - 10, h.y + 1.2);
    g.quadraticCurveTo(h.x - 2, h.y - 2.6, h.x + 5.2, h.y - 1.2);
    g.closePath();
    g.fill();
  } else if (name === 'bulbul') {
    g.fillStyle = '#8a5a40';
    g.beginPath(); g.ellipse(h.x + 0.5, h.y + 2.5, 4.2, 3.2, -0.2, 0, TAU); g.fill();
    g.fillStyle = '#6a7080';
    g.beginPath(); g.ellipse(h.x - 2, h.y - 5, 8, 4, -0.2, 0, TAU); g.fill();
  } else if (name === 'dove') {
    g.fillStyle = 'rgba(140,150,160,0.5)';
    g.beginPath(); g.ellipse(h.x - 2, h.y - 3, 6, 4, 0, 0, TAU); g.fill();
  }
  const sh = g.createRadialGradient(h.x - h.r * 0.4, h.y - h.r * 0.5, 0.5, h.x, h.y, h.r * 1.3);
  sh.addColorStop(0, 'rgba(255,252,240,0.28)');
  sh.addColorStop(0.5, 'rgba(255,252,240,0)');
  sh.addColorStop(1, 'rgba(20,12,5,0.3)');
  g.fillStyle = sh;
  g.fillRect(h.x - h.r * 2, h.y - h.r * 2, h.r * 4, h.r * 4);
  g.restore();
  if (name === 'bulbul') {
    // ぼさぼさの冠羽
    g.strokeStyle = '#80879a'; g.lineWidth = 1.6; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = -2.2 + i * 0.22;
      g.beginPath(); g.moveTo(h.x + Math.cos(a) * h.r * 0.8, h.y + Math.sin(a) * h.r * 0.8);
      g.lineTo(h.x + Math.cos(a - 0.3) * (h.r + 2.6), h.y + Math.sin(a - 0.3) * (h.r + 2.6)); g.stroke();
    }
  }
  // 目
  if (name === 'whiteeye') {
    g.fillStyle = '#fbfbf7';
    g.beginPath(); g.arc(e.x, e.y, e.r + 1.5, 0, TAU); g.fill();
  }
  if (name === 'longtail') {
    g.fillStyle = '#e8b64a';
    g.beginPath(); g.arc(e.x, e.y, e.r + 0.7, 0, TAU); g.fill();
  }
  if (name === 'dove') {
    g.fillStyle = '#d9682a';
    g.beginPath(); g.arc(e.x, e.y, e.r + 0.8, 0, TAU); g.fill();
  }
  if (blink) {
    g.strokeStyle = name === 'tit' ? '#3a3a40' : 'rgba(40,30,20,0.85)';
    g.lineWidth = 0.9;
    g.beginPath(); g.arc(e.x, e.y - 0.4, e.r * 0.95, 0.25, Math.PI - 0.25); g.stroke();
  } else {
    g.fillStyle = '#0e0c0b';
    g.beginPath(); g.arc(e.x, e.y, e.r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.arc(e.x + e.r * 0.3, e.y - e.r * 0.38, e.r * 0.36, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.beginPath(); g.arc(e.x - e.r * 0.35, e.y + e.r * 0.4, e.r * 0.16, 0, TAU); g.fill();
  }
}

/* 開いた翼：肩(0,0)から後ろ(-x)へ */
function paintWingOpen(g, sp, name, far) {
  const L = sp.span, C = sp.chord;
  const w = sp.wing;
  g.beginPath();
  g.moveTo(1, -1.5);
  g.bezierCurveTo(-L * 0.3, -C * 0.55, -L * 0.75, -C * 0.45, -L, -C * 0.05);
  // 風切（指）
  const fingers = 5;
  for (let i = 0; i < fingers; i++) {
    const f = i / fingers;
    const x = lerp(-L, -L * 0.55, f), y = lerp(-C * 0.05, C * 0.62, f);
    g.quadraticCurveTo(x + 2.2, y + 2.4, x + L * 0.07, y + C * 0.14);
  }
  g.bezierCurveTo(-L * 0.4, C * 0.95, -L * 0.1, C * 0.8, 0, C * 0.45);
  g.closePath();
  const base = far ? shadeRgb(w.col, -0.32) : hexRgb(w.col);
  const gr = g.createLinearGradient(0, -C * 0.5, 0, C);
  gr.addColorStop(0, rgba(shadeRgb(base, 0.12)));
  gr.addColorStop(1, rgba(shadeRgb(base, -0.22)));
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  g.lineCap = 'round';
  // 風切羽の線
  for (let i = 0; i < 11; i++) {
    const f = i / 10;
    const x0 = lerp(-L * 0.95, -L * 0.08, f), y0 = lerp(C * 0.15, C * 0.7, f);
    g.strokeStyle = rgba(far ? shadeRgb(w.dark, -0.3) : w.dark, 0.7);
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x0 + L * 0.06, y0 - C * 0.45); g.lineTo(x0 - L * 0.02, y0 + C * 0.4); g.stroke();
    if (!far) {
      g.strokeStyle = rgba(w.edge, 0.5); g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(x0 + L * 0.06 + 1.2, y0 - C * 0.4); g.lineTo(x0 + 1.0, y0 + C * 0.4); g.stroke();
    }
  }
  // 雨覆
  g.fillStyle = rgba(shadeRgb(base, 0.1), 0.9);
  g.beginPath(); g.ellipse(-L * 0.28, -C * 0.12, L * 0.3, C * 0.28, -0.12, 0, TAU); g.fill();
  if (w.bar && !far) {
    g.strokeStyle = w.bar; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-L * 0.08, C * 0.1); g.lineTo(-L * 0.55, C * 0.08); g.stroke();
  }
  if (name === 'longtail' && !far) {
    g.strokeStyle = 'rgba(240,235,232,0.85)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(-L * 0.1, C * 0.55); g.lineTo(-L * 0.4, C * 0.62); g.stroke();
  }
  g.restore();
}

/* 部品のキャッシュ */
const BIRD_PARTS = {};
function buildBirdParts() {
  for (const name in SPECIES) {
    const sp = SPECIES[name];
    const [x0, y0, x1, y1] = sp.box;
    const w = (x1 - x0) * BPX, h = (y1 - y0) * BPX;
    const mk = (fn) => {
      const c = makeCanvas(w, h), g = c.getContext('2d');
      g.setTransform(BPX, 0, 0, BPX, -x0 * BPX, -y0 * BPX);
      g.lineJoin = 'round';
      fn(g);
      return c;
    };
    const L = sp.span, C = sp.chord;
    const ww = (L + 6) * BPX, wh = (C * 2.2 + 6) * BPX;
    const mkWing = (far) => {
      const c = makeCanvas(ww, wh), g = c.getContext('2d');
      g.setTransform(BPX, 0, 0, BPX, (L + 3) * BPX, (C * 0.8 + 3) * BPX);
      paintWingOpen(g, sp, name, far);
      return c;
    };
    BIRD_PARTS[name] = {
      ox: -x0 * BPX, oy: -y0 * BPX,
      body: mk(g => paintBody(g, sp, name)),
      wing: mk(g => paintWingFold(g, sp, name)),
      head: mk(g => paintHead(g, sp, name, false)),
      headB: mk(g => paintHead(g, sp, name, true)),
      wOpen: mkWing(false), wFar: mkWing(true),
      wox: (L + 3) * BPX, woy: (C * 0.8 + 3) * BPX,
    };
  }
}

/* ---------- 鳥オブジェクト ---------- */
let BIRD_ID = 1;
class Bird {
  constructor(name) {
    this.id = BIRD_ID++;
    this.sp = name;
    this.def = SPECIES[name];
    this.x = 0; this.y = 0;
    this.dir = 1;
    this.scaleK = 1;
    this.tilt = 0;
    this.mode = 'perch';
    this.flying = false;
    this.wingPh = Math.random() * TAU;
    this.wingA = 0;
    this.wingFlick = 0;
    this.headA = 0; this.headT = 0; this.headTimer = rand(0.5, 2);
    this.headBob = 0;
    this.beak = 0; this.beakT = 0;
    this.blink = 0; this.blinkTimer = rand(1, 5);
    this.breath = Math.random() * TAU;
    this.hop = 0; this.hopV = 0;
    this.turnTimer = rand(3, 8);
    this.chirpTimer = rand(3, 10);
    this.fluff = 0;
    this.legs = 1;
    this.walkPh = 0;
    this.peck = 0;
    this.path = null;
    this.target = null;
    this.carry = null;
    this.alpha = 1;
    this.task = null;
    this.layer = 'top';
  }
  get sc() { return S * this.def.size * this.scaleK * 1.25; }

  /* 体のローカル座標 → 画面座標 */
  toWorld(lx, ly) {
    const c = Math.cos(this.tilt), s = Math.sin(this.tilt);
    const x = lx * c - ly * s, y = lx * s + ly * c;
    return { x: this.x + x * this.dir * this.sc, y: this.y + this.hop + y * this.sc };
  }
  beakTip() {
    const b = this.def.beak, n = this.def.neck;
    // 頭の回転
    const ca = Math.cos(this.headA), sa = Math.sin(this.headA);
    const lx = b.x + b.len * 0.8 - n.x, ly = b.y + 1 - n.y;
    return this.toWorld(n.x + lx * ca - ly * sa, n.y + lx * sa + ly * ca + this.headBob);
  }

  flyTo(tx, ty, opts) {
    opts = opts || {};
    const p0 = { x: this.x, y: this.y + this.hop };
    const d = Math.hypot(tx - p0.x, ty - p0.y);
    const lift = opts.lift !== undefined ? opts.lift : Math.min(160 * S, d * 0.35);
    const c = { x: (p0.x + tx) / 2 + (opts.cx || 0), y: Math.min(p0.y, ty) - lift };
    const speed = (opts.speed || 430) * S;
    this.path = { p0: p0, c: c, p1: { x: tx, y: ty }, t: 0, dur: clamp(d / speed, opts.minDur || 0.55, 3.2), getTarget: opts.getTarget || null, onArrive: opts.onArrive || null, land: opts.land !== false };
    this.mode = 'fly';
    this.flying = true;
    this.hop = 0;
    this.legs = 0;
    if (Math.abs(tx - p0.x) > 4) this.dir = tx > p0.x ? 1 : -1;
  }

  chirp(force) {
    if (this.beakT > 0 && !force) return;
    this.beakT = 0.32;
    if (typeof AUDIO !== 'undefined') AUDIO.call(this.def.call, this.x / W);
  }

  update(dt, t) {
    // まばたき
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) { this.blink = 0.13; this.blinkTimer = rand(2, 6); }
    if (this.blink > 0) this.blink -= dt;
    // くちばし
    if (this.beakT > 0) { this.beakT -= dt; this.beak = Math.abs(Math.sin(this.beakT * 30)) * 0.9; } else this.beak = approach(this.beak, 0, 20, dt);
    this.breath += dt * 2.4;
    this.wingFlick = approach(this.wingFlick, 0, 8, dt);
    this.fluff = approach(this.fluff, 0, 3, dt);
    // 頭のきょろきょろ（鳥らしく素早く）
    this.headTimer -= dt;
    if (this.headTimer <= 0 && !this.flying) {
      this.headT = pick([-0.35, -0.2, -0.1, 0, 0.08, 0.15, 0.25]);
      this.headTimer = rand(0.5, 2.2);
    }
    this.headA = approach(this.headA, this.headT, 18, dt);

    if (this.mode === 'fly') this.updateFly(dt, t);
    else {
      // ぴょん（ホップ）
      if (this.hopV !== 0 || this.hop < 0) {
        this.hopV += 1800 * S * dt;
        this.hop += this.hopV * dt;
        if (this.hop >= 0) { this.hop = 0; this.hopV = 0; }
      }
      this.flying = this.mode === 'hover' || this.mode === 'circle';
      if (this.mode === 'hover' || this.mode === 'circle') {
        this.wingPh += dt * TAU * this.def.flap * (this.flapBoost || 1);
        this.wingA = 0.35 + 1.15 * Math.sin(this.wingPh);
      } else {
        this.wingA = approach(this.wingA, 0, 10, dt);
      }
    }
  }

  updateFly(dt, t) {
    const P = this.path;
    if (!P) { this.mode = 'perch'; return; }
    if (P.getTarget) { const tg = P.getTarget(); if (tg) { P.p1.x = tg.x; P.p1.y = tg.y; } }
    P.t += dt / P.dur;
    const u = clamp(P.t, 0, 1);
    const e = easeInOutSine(u);
    const p = bez2(P.p0, P.c, P.p1, e);
    const d = bez2d(P.p0, P.c, P.p1, e);
    this.x = p.x; this.y = p.y;
    if (Math.abs(d.x) > 1) this.dir = d.x > 0 ? 1 : -1;
    const ang = Math.atan2(d.y, Math.abs(d.x));
    const landing = P.land && u > 0.8;
    this.tilt = landing ? approach(this.tilt, -0.35, 10, dt) : approach(this.tilt, clamp(ang * 0.5 + 0.28, -0.4, 0.8), 8, dt);
    // 羽ばたき（スズメ類は波状飛行）
    const sp = this.def;
    let freq = sp.flap;
    if (landing) freq *= 1.6;
    const bounding = (this.sp === 'sparrow' || this.sp === 'tit' || this.sp === 'longtail') && !landing && u > 0.15;
    const cyc = (t * 1.6 + this.id * 0.37) % 1;
    if (bounding && cyc > 0.72) {
      this.wingA = approach(this.wingA, -0.2, 14, dt); // 一瞬たたむ
    } else {
      this.wingPh += dt * TAU * freq;
      this.wingA = (landing ? 0.9 : 0.35) + (landing ? 0.8 : 1.2) * Math.sin(this.wingPh);
    }
    this.legs = landing ? 1 : 0;
    if (P.t >= 1) {
      this.path = null;
      this.flying = false;
      this.tilt = 0;
      this.legs = 1;
      this.wingFlick = 1;
      this.mode = 'perch';
      if (P.onArrive) P.onArrive(this);
    }
  }

  draw(ctx) {
    const P = BIRD_PARTS[this.sp];
    const sp = this.def;
    const k = this.sc / BPX;
    const br = 1 + Math.sin(this.breath) * 0.018 + this.fluff * 0.08;
    const c = Math.cos(this.tilt), s = Math.sin(this.tilt);
    // 基本行列：translate(x, y+hop) * scale(dir*k, k*br) * rotate(tilt)
    const d = DPR;
    const a0 = d * this.dir * k * c, b0 = d * k * br * s, c0 = -d * this.dir * k * s, d0 = d * k * br * c;
    const e0 = d * this.x, f0 = d * (this.y + this.hop);
    // 部品のローカル(px)をそのまま描く（原点はP.ox,P.oy）
    const setBase = () => ctx.setTransform(a0, b0, c0, d0, e0, f0);
    const setLocal = (px, py, ang, sx, sy) => {
      // ローカル単位座標 px,py で回転 ang・倍率 sx,sy
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const X = px * BPX, Y = py * BPX;
      // M = base * T(X,Y) * R(ang) * S(sx,sy)
      const ma = a0 * ca + c0 * sa, mb = b0 * ca + d0 * sa;
      const mc = -a0 * sa + c0 * ca, md = -b0 * sa + d0 * ca;
      ctx.setTransform(ma * sx, mb * sx, mc * sy, md * sy, a0 * X + c0 * Y + e0, b0 * X + d0 * Y + f0);
    };
    if (this.alpha < 1) ctx.globalAlpha = this.alpha;
    const sh = sp.wing.s;
    // 奥の翼
    if (this.flying) {
      setLocal(sh[0] - 3, sh[1] - 1.5, this.wingA * 0.9 + 0.15, 0.92, 0.92);
      ctx.drawImage(P.wFar, -P.wox, -P.woy);
    }
    setBase();
    // 脚
    if (this.legs > 0.5 && this.mode !== 'nest') {
      ctx.setTransform(d * this.dir * k * BPX, 0, 0, d * k * BPX, e0, f0);
      ctx.strokeStyle = sp.legCol;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      const walk = this.walkPh;
      const l1 = Math.sin(walk) * 2.5, l2 = -l1;
      ctx.beginPath();
      ctx.moveTo(-1, -5); ctx.lineTo(-1 + l1, 0); ctx.lineTo(-1 + l1 + 3, 0.3);
      ctx.moveTo(3, -5); ctx.lineTo(3 + l2, 0); ctx.lineTo(3 + l2 + 3, 0.3);
      ctx.moveTo(-1 + l1, 0); ctx.lineTo(-1 + l1 - 2.2, 0.4);
      ctx.moveTo(3 + l2, 0); ctx.lineTo(3 + l2 - 2.2, 0.4);
      ctx.stroke();
      setBase();
    }
    ctx.drawImage(P.body, -P.ox, -P.oy);
    // たたんだ翼
    if (!this.flying || this.wingA < -0.1) {
      setLocal(sh[0], sh[1], -this.wingFlick * 0.25, 1, 1);
      ctx.drawImage(P.wing, -P.ox - sh[0] * BPX, -P.oy - sh[1] * BPX);
    }
    // 頭
    const n = sp.neck;
    setLocal(n.x, n.y + this.headBob, this.headA, 1, 1);
    ctx.drawImage(this.blink > 0 ? P.headB : P.head, -P.ox - n.x * BPX, -P.oy - n.y * BPX);
    // くちばし
    const bk = sp.beak;
    const bx = (bk.x - n.x) * BPX, by = (bk.y - n.y) * BPX;
    ctx.fillStyle = bk.low;
    const open = this.beak * 0.45;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(open);
    ctx.beginPath();
    ctx.moveTo(-1.5 * BPX, 0); ctx.lineTo(bk.len * 0.92 * BPX, 0.2 * BPX); ctx.lineTo(-1.2 * BPX, bk.h * 0.5 * BPX);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-open * 0.35);
    ctx.fillStyle = bk.col;
    ctx.beginPath();
    ctx.moveTo(-1.5 * BPX, -bk.h * 0.55 * BPX);
    ctx.quadraticCurveTo(bk.len * 0.5 * BPX, -bk.h * 0.45 * BPX, bk.len * BPX, 0.3 * BPX);
    ctx.lineTo(-1.5 * BPX, 0.35 * BPX);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(bk.len * 0.25 * BPX, -bk.h * 0.25 * BPX, bk.len * 0.25 * BPX, 0.4 * BPX, -0.1, 0, TAU); ctx.fill();
    ctx.restore();
    // 手前の翼
    if (this.flying && this.wingA >= -0.1) {
      setLocal(sh[0], sh[1], this.wingA, 1, 1);
      ctx.drawImage(P.wOpen, -P.wox, -P.woy);
    }
    if (this.alpha < 1) ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
