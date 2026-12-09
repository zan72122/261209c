// 手続き生成テクスチャ（文字・数字は一切描かない）
import * as THREE from 'three';

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function toTex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

// ---------------------------------------------------------------- 床（フローリング）
export function floorTextures() {
  const S = 2048;
  const col = mkCanvas(S, S), bump = mkCanvas(S, S), rough = mkCanvas(S, S);
  const c = col.getContext('2d'), b = bump.getContext('2d'), r = rough.getContext('2d');
  const R = rng(7);
  const planks = 10; // 1.2m / 0.12m
  const pw = S / planks;
  b.fillStyle = '#fff'; b.fillRect(0, 0, S, S);
  r.fillStyle = 'rgb(110,110,110)'; r.fillRect(0, 0, S, S);

  for (let i = 0; i < planks; i++) {
    const x0 = i * pw;
    let y = -R() * S;
    while (y < S) {
      const len = S * (0.45 + R() * 0.5);
      drawPlank(c, r, x0, y, pw, len, R);
      // 継ぎ目（縦）
      for (const yy of [y, y + S, y - S]) {
        b.fillStyle = '#000'; b.fillRect(x0, yy - 2, pw, 4);
        c.fillStyle = 'rgba(40,22,10,0.55)'; c.fillRect(x0, yy - 1.5, pw, 3);
        c.fillStyle = 'rgba(255,240,215,0.18)'; c.fillRect(x0, yy + 1.5, pw, 2);
      }
      y += len;
    }
    // 目地（板の間）
    b.fillStyle = '#000'; b.fillRect(x0 - 2, 0, 4, S);
    c.fillStyle = 'rgba(35,18,8,0.6)'; c.fillRect(x0 - 1.5, 0, 3, S);
    c.fillStyle = 'rgba(255,240,215,0.15)'; c.fillRect(x0 + 1.5, 0, 2, S);
    r.fillStyle = 'rgb(200,200,200)'; r.fillRect(x0 - 2, 0, 4, S);
  }
  return {
    map: toTex(col, { repeat: true, aniso: 16 }),
    bump: toTex(bump, { srgb: false, repeat: true, aniso: 16 }),
    rough: toTex(rough, { srgb: false, repeat: true, aniso: 16 }),
  };
}

function drawPlank(c, r, x0, y0, w, len, R) {
  const S = c.canvas.height;
  const hue = 30 + R() * 6, sat = 38 + R() * 14, lit = 56 + R() * 10;
  const segs = [[y0, len]];
  // 上下ループ用に複製描画
  for (const off of [0, S, -S]) {
    const y = y0 + off;
    if (y > S || y + len < 0) continue;
    c.save();
    c.beginPath(); c.rect(x0, y, w, len); c.clip();
    const g = c.createLinearGradient(x0, y, x0, y + len);
    g.addColorStop(0, hsl(hue, sat, lit - 2));
    g.addColorStop(0.5, hsl(hue + 2, sat + 4, lit + 2));
    g.addColorStop(1, hsl(hue - 1, sat, lit - 3));
    c.fillStyle = g; c.fillRect(x0, y, w, len);
    // 木目（板目のアーチ）
    const cx = x0 + w * (0.3 + R() * 0.4);
    const arcs = 7 + Math.floor(R() * 6);
    const pr = R;
    for (let k = 0; k < arcs; k++) {
      const ww = (k + 1) * w * 0.07;
      const top = y + len * (0.15 + pr() * 0.5);
      c.beginPath();
      c.moveTo(cx - ww, y + len);
      c.bezierCurveTo(cx - ww, top + ww * 2, cx - ww * 0.3, top, cx, top - ww * 0.4);
      c.bezierCurveTo(cx + ww * 0.3, top, cx + ww, top + ww * 2, cx + ww, y + len);
      c.strokeStyle = hsl(hue - 4, sat + 10, lit - 18, 0.10 + pr() * 0.1);
      c.lineWidth = 1 + pr() * 2.5;
      c.stroke();
    }
    // 柾目の細線
    for (let k = 0; k < 46; k++) {
      const gx = x0 + pr() * w;
      c.beginPath();
      c.moveTo(gx, y);
      const amp = 2 + pr() * 6, f = 1 + pr() * 3;
      for (let t = 0; t <= 1.0001; t += 0.05) {
        c.lineTo(gx + Math.sin(t * f * 6.28 + k) * amp, y + t * len);
      }
      c.strokeStyle = hsl(hue - 6, sat + 8, lit - 22, 0.04 + pr() * 0.07);
      c.lineWidth = 0.6 + pr() * 1.6;
      c.stroke();
    }
    // 斑点
    for (let k = 0; k < 220; k++) {
      c.fillStyle = hsl(hue - 8, sat, lit - 25, 0.06);
      c.fillRect(x0 + pr() * w, y + pr() * len, 1 + pr() * 3, 1 + pr() * 6);
    }
    // 節（たまに）
    if (pr() < 0.25) {
      const kx = x0 + w * (0.2 + pr() * 0.6), ky = y + len * (0.2 + pr() * 0.6);
      const kg = c.createRadialGradient(kx, ky, 1, kx, ky, 14);
      kg.addColorStop(0, hsl(hue - 8, sat + 10, lit - 35, 0.8));
      kg.addColorStop(1, hsl(hue - 8, sat + 10, lit - 35, 0));
      c.fillStyle = kg; c.beginPath(); c.ellipse(kx, ky, 9, 16, 0, 0, 6.29); c.fill();
    }
    c.restore();
    // 粗さのばらつき
    r.fillStyle = `rgb(${95 + R() * 40 | 0},${95 + R() * 40 | 0},${95 + R() * 40 | 0})`;
    r.fillRect(x0 + 2, Math.max(0, y + 2), w - 4, Math.min(len - 4, S));
  }
  return segs;
}

// ---------------------------------------------------------------- 缶のラベル
// u: 円周方向, v: 高さ方向。canvas の上が缶の上。
export function canLabel(design) {
  const W = 1024, H = 460;
  const cv = mkCanvas(W, H), c = cv.getContext('2d');
  const mv = mkCanvas(64, 32), m = mv.getContext('2d'); // metalness 用（小さくて十分）
  m.fillStyle = 'rgb(90,90,90)'; m.fillRect(0, 0, 64, 32);
  const R = rng(design.length * 131 + design.charCodeAt(0) * 7);
  const twice = (fn) => { fn(0); fn(W / 2); };

  switch (design) {
    case 'cider': {
      const g = c.createLinearGradient(0, H, 0, 0);
      g.addColorStop(0, '#0f5fb8'); g.addColorStop(0.6, '#3ea0e6'); g.addColorStop(1, '#bfe6ff');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      // 白い波
      c.fillStyle = 'rgba(255,255,255,0.95)';
      c.beginPath(); c.moveTo(0, H * 0.62);
      for (let x = 0; x <= W; x += 8) c.lineTo(x, H * 0.62 + Math.sin(x / W * 6.283 * 3) * 18);
      c.lineTo(W, H * 0.72); for (let x = W; x >= 0; x -= 8) c.lineTo(x, H * 0.72 + Math.sin(x / W * 6.283 * 3 + 0.8) * 14);
      c.closePath(); c.fill();
      // 泡
      for (let i = 0; i < 70; i++) {
        const x = R() * W, y = H * (0.05 + R() * 0.5), rr = 4 + R() * 22;
        c.beginPath(); c.arc(x, y, rr, 0, 6.29);
        c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2 + rr * 0.08; c.stroke();
        c.beginPath(); c.arc(x - rr * 0.35, y - rr * 0.35, rr * 0.22, 0, 6.29);
        c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill();
      }
      for (let i = 0; i < 40; i++) {
        c.beginPath(); c.arc(R() * W, H * (0.78 + R() * 0.2), 3 + R() * 8, 0, 6.29);
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.fill();
      }
      break;
    }
    case 'orange': {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#ffb12b'); g.addColorStop(1, '#f2701a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      twice((ox) => { orangeSlice(c, ox + 150, H * 0.52, 105); leaf(c, ox + 260, H * 0.3, 40, -0.6, '#2f8f2a'); orangeSlice(c, ox + 360, H * 0.72, 60); });
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, H * 0.06, W, 10); c.fillRect(0, H * 0.92, W, 10);
      break;
    }
    case 'melon': {
      c.fillStyle = '#7fd46a'; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = 0.9;
      for (let x = -H; x < W + H; x += 70) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 26, 0); c.lineTo(x + 26 + H * 0.6, H); c.lineTo(x + H * 0.6, H); c.closePath();
        c.fillStyle = '#c9f2b6'; c.fill();
      }
      c.restore();
      twice((ox) => {
        for (let i = 0; i < 5; i++) {
          const x = ox + 180 + Math.cos(i * 1.3) * 55, y = H * 0.5 + Math.sin(i * 1.3) * 55;
          ball(c, x, y, 38, '#9fe07d', '#4ea83a');
        }
        c.beginPath(); c.ellipse(ox + 180, H * 0.5, 120, 115, 0, 0, 6.29);
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 10; c.stroke();
      });
      break;
    }
    case 'peach': {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#ffe3ea'); g.addColorStop(1, '#ffb8c8');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(R() * W, R() * H, 4 + R() * 5, 0, 6.29); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill(); }
      twice((ox) => { peach(c, ox + 160, H * 0.55, 95); peach(c, ox + 360, H * 0.4, 55); });
      break;
    }
    case 'grape': {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#6a2a8c'); g.addColorStop(1, '#3a1150');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      twice((ox) => {
        const cx = ox + 200, cy = H * 0.38;
        const rows = [4, 4, 3, 3, 2, 1];
        rows.forEach((n, ri) => {
          for (let k = 0; k < n; k++) {
            const x = cx + (k - (n - 1) / 2) * 44, y = cy + ri * 38;
            ball(c, x, y, 24, '#b77ad6', '#7d3ea6');
          }
        });
        leaf(c, cx + 40, cy - 40, 46, 0.4, '#5bb04a');
        c.strokeStyle = '#6b4a2a'; c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy - 20); c.lineTo(cx + 6, cy - 60); c.stroke();
      });
      c.fillStyle = '#f2d26a'; c.fillRect(0, H * 0.88, W, 12);
      break;
    }
    case 'lemon': {
      c.fillStyle = '#fff3a6'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(255,214,0,0.35)'; c.beginPath(); c.arc((i * 97) % W, (i * 53) % H, 10, 0, 6.29); c.fill(); }
      twice((ox) => { lemon(c, ox + 170, H * 0.5, 100); leaf(c, ox + 270, H * 0.32, 36, -0.4, '#3d9a30'); lemon(c, ox + 380, H * 0.7, 55); });
      c.fillStyle = '#3d9a30'; c.fillRect(0, H * 0.04, W, 14);
      break;
    }
    case 'stripe': { // 地金を見せるデザイン
      c.fillStyle = '#d6d9de'; c.fillRect(0, 0, W, H);
      m.fillStyle = 'rgb(255,255,255)'; m.fillRect(0, 0, 64, 32);
      const bands = [['#e23b3b', 0.18, 0.08], ['#2b62c9', 0.3, 0.05], ['#e23b3b', 0.62, 0.05], ['#2b62c9', 0.7, 0.08]];
      for (const [col, y, h] of bands) {
        c.fillStyle = col; c.fillRect(0, H * y, W, H * h);
        m.fillStyle = 'rgb(80,80,80)'; m.fillRect(0, 32 * y, 64, 32 * h + 0.5);
      }
      twice((ox) => {
        c.fillStyle = '#ffffff'; star(c, ox + 250, H * 0.48, 48);
        m.fillStyle = 'rgb(80,80,80)'; m.beginPath(); m.arc((ox + 250) / 16, 32 * 0.48, 3, 0, 6.29); m.fill();
      });
      break;
    }
    case 'coffee_brown': {
      c.fillStyle = '#f3e6cf'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#5a3420'; c.fillRect(0, H * 0.55, W, H * 0.45);
      c.fillStyle = '#c99a3c'; c.fillRect(0, H * 0.52, W, 12);
      twice((ox) => {
        bean(c, ox + 140, H * 0.3, 40, 0.5); bean(c, ox + 230, H * 0.25, 30, -0.3); bean(c, ox + 320, H * 0.34, 36, 0.9);
        // 湯気のようなカーブ（カップの絵）
        cup(c, ox + 240, H * 0.78, 70);
      });
      break;
    }
    case 'coffee_navy': {
      c.fillStyle = '#1d2c5e'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(0, H * 0.75);
      for (let x = 0; x <= W; x += 16) c.lineTo(x, H * 0.75 - Math.abs(((x / 128) % 2) - 1) * 70);
      c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
      c.fillStyle = '#c9a54a'; c.fillRect(0, H * 0.08, W, 10); c.fillRect(0, H * 0.9, W, 10);
      twice((ox) => { bean(c, ox + 180, H * 0.36, 46, 0.3); bean(c, ox + 290, H * 0.3, 34, -0.5); });
      break;
    }
    case 'tomato': {
      c.fillStyle = '#fbf3e2'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#2f8f3a'; c.fillRect(0, H * 0.84, W, H * 0.16);
      c.fillStyle = '#d8312a'; c.fillRect(0, 0, W, H * 0.1);
      twice((ox) => { tomato(c, ox + 150, H * 0.5, 100); tomato(c, ox + 345, H * 0.58, 70); });
      break;
    }
    case 'corn': {
      c.fillStyle = '#2f7d3a'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#f7d23a'; c.fillRect(0, H * 0.06, W, 10); c.fillRect(0, H * 0.9, W, 10);
      twice((ox) => { corn(c, ox + 250, H * 0.5); });
      break;
    }
    case 'peachcan': {
      c.fillStyle = '#fff8f0'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#f28aa0'; c.fillRect(0, 0, W, H * 0.12); c.fillRect(0, H * 0.88, W, H * 0.12);
      twice((ox) => {
        // シロップの器
        c.fillStyle = 'rgba(150,200,255,0.35)';
        c.beginPath(); c.ellipse(ox + 250, H * 0.6, 170, 70, 0, 0, 6.29); c.fill();
        peachHalf(c, ox + 190, H * 0.52, 70); peachHalf(c, ox + 310, H * 0.56, 62);
      });
      break;
    }
    case 'mikan': {
      c.fillStyle = '#2860b5'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffffff'; c.fillRect(0, H * 0.78, W, H * 0.06);
      twice((ox) => {
        for (let i = 0; i < 6; i++) segment(c, ox + 120 + i * 50, H * 0.45 + Math.sin(i) * 30, 44, -0.6 + i * 0.25);
      });
      break;
    }
  }
  // 印刷のにじみ・擦れ
  c.globalAlpha = 0.05;
  for (let i = 0; i < 400; i++) { c.fillStyle = R() < 0.5 ? '#000' : '#fff'; c.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2); }
  c.globalAlpha = 1;
  return { map: toTex(cv), metal: toTex(mv, { srgb: false }) };
}

function ball(c, x, y, r, light, dark) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.4, r * 0.2, 0, 6.29); c.fill();
}
function leaf(c, x, y, s, rot, col) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = col; c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(s * 0.6, -s * 0.5, s * 1.4, 0); c.quadraticCurveTo(s * 0.6, s * 0.5, 0, 0); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, 0); c.lineTo(s * 1.2, 0); c.stroke();
  c.restore();
}
function orangeSlice(c, x, y, r) {
  c.fillStyle = '#ff9a12'; c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill();
  c.fillStyle = '#fff4d6'; c.beginPath(); c.arc(x, y, r * 0.9, 0, 6.29); c.fill();
  for (let i = 0; i < 9; i++) {
    const a0 = i / 9 * 6.283 + 0.06, a1 = (i + 1) / 9 * 6.283 - 0.06;
    c.beginPath(); c.moveTo(x + Math.cos((a0 + a1) / 2) * r * 0.1, y + Math.sin((a0 + a1) / 2) * r * 0.1);
    c.arc(x, y, r * 0.82, a0, a1); c.closePath();
    c.fillStyle = '#ffb02e'; c.fill();
  }
}
function peach(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.2, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffd2a8'); g.addColorStop(0.6, '#ff9eaa'); g.addColorStop(1, '#ef6f8a');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(x, y - r * 0.85);
  c.bezierCurveTo(x + r * 1.15, y - r * 1.05, x + r * 1.1, y + r * 0.9, x, y + r);
  c.bezierCurveTo(x - r * 1.1, y + r * 0.9, x - r * 1.15, y - r * 1.05, x, y - r * 0.85);
  c.fill();
  c.strokeStyle = 'rgba(200,70,100,0.45)'; c.lineWidth = r * 0.05;
  c.beginPath(); c.moveTo(x, y - r * 0.8); c.quadraticCurveTo(x - r * 0.25, y, x, y + r * 0.9); c.stroke();
  leaf(c, x + 4, y - r * 0.85, r * 0.45, -0.5, '#4aa13d');
}
function peachHalf(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff0c8'); g.addColorStop(1, '#ffb35c');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0, 0, 6.29); c.fill();
  c.fillStyle = 'rgba(255,140,120,0.7)'; c.beginPath(); c.ellipse(x + r * 0.1, y, r * 0.35, r * 0.28, 0, 0, 6.29); c.fill();
}
function lemon(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#fffbb0'); g.addColorStop(1, '#f5c400');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.68, 0.2, 0, 6.29); c.fill();
  c.beginPath(); c.ellipse(x + r * 0.98, y + r * 0.2, r * 0.12, r * 0.08, 0.2, 0, 6.29); c.fill();
}
function star(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
}
function bean(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
  g.addColorStop(0, '#9a6236'); g.addColorStop(1, '#4a2612');
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r, r * 0.7, 0, 0, 6.29); c.fill();
  c.strokeStyle = '#2a1406'; c.lineWidth = r * 0.12;
  c.beginPath(); c.moveTo(-r * 0.8, 0); c.bezierCurveTo(-r * 0.3, -r * 0.25, r * 0.3, r * 0.25, r * 0.8, 0); c.stroke();
  c.restore();
}
function cup(c, x, y, s) {
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(x - s * 0.6, y - s * 0.3); c.lineTo(x + s * 0.6, y - s * 0.3);
  c.quadraticCurveTo(x + s * 0.55, y + s * 0.45, x, y + s * 0.45);
  c.quadraticCurveTo(x - s * 0.55, y + s * 0.45, x - s * 0.6, y - s * 0.3); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = s * 0.1;
  c.beginPath(); c.arc(x + s * 0.65, y, s * 0.2, -1.4, 1.4); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = s * 0.06;
  for (let i = -1; i <= 1; i++) {
    c.beginPath(); c.moveTo(x + i * s * 0.25, y - s * 0.4);
    c.bezierCurveTo(x + i * s * 0.25 - 10, y - s * 0.6, x + i * s * 0.25 + 10, y - s * 0.75, x + i * s * 0.25, y - s * 0.95); c.stroke();
  }
}
function tomato(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#ff8a70'); g.addColorStop(0.55, '#e8352a'); g.addColorStop(1, '#a8160f');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.88, 0, 0, 6.29); c.fill();
  c.fillStyle = '#2f8a2c';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * 1.2566;
    c.beginPath(); c.moveTo(x, y - r * 0.8);
    c.quadraticCurveTo(x + Math.cos(a - 0.3) * r * 0.25, y - r * 0.8 + Math.sin(a - 0.3) * r * 0.18, x + Math.cos(a) * r * 0.4, y - r * 0.8 + Math.sin(a) * r * 0.3);
    c.quadraticCurveTo(x + Math.cos(a + 0.3) * r * 0.25, y - r * 0.8 + Math.sin(a + 0.3) * r * 0.18, x, y - r * 0.8);
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(x - r * 0.4, y - r * 0.3, r * 0.18, r * 0.1, -0.6, 0, 6.29); c.fill();
}
function corn(c, x, y) {
  c.save(); c.translate(x, y); c.rotate(-0.35);
  // 皮
  c.fillStyle = '#8fcf5a';
  c.beginPath(); c.moveTo(-40, 140); c.quadraticCurveTo(-110, 20, -60, -120); c.quadraticCurveTo(-40, 20, 0, 140); c.fill();
  c.beginPath(); c.moveTo(40, 140); c.quadraticCurveTo(110, 20, 60, -120); c.quadraticCurveTo(40, 20, 0, 140); c.fill();
  // 粒
  for (let row = 0; row < 11; row++) {
    for (let k = -2; k <= 2; k++) {
      const yy = -120 + row * 22, w = 44 * Math.sin((row + 1) / 12 * Math.PI) + 10;
      const xx = k * w / 5;
      const g = c.createRadialGradient(xx - 3, yy - 3, 1, xx, yy, 11);
      g.addColorStop(0, '#fff6a8'); g.addColorStop(1, '#f2b81c');
      c.fillStyle = g; c.beginPath(); c.ellipse(xx, yy, w / 11 + 3, 10, 0, 0, 6.29); c.fill();
    }
  }
  c.restore();
}
function segment(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const g = c.createRadialGradient(-r * 0.2, -r * 0.3, 2, 0, 0, r);
  g.addColorStop(0, '#ffd27a'); g.addColorStop(1, '#ff8f12');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r * 1.1, r, 0); c.quadraticCurveTo(0, -r * 0.35, -r, 0); c.fill();
  c.restore();
}

// ---------------------------------------------------------------- 缶のふた（開いたプルタブ）
export function lidTexture() {
  const S = 256, cv = mkCanvas(S, S), c = cv.getContext('2d');
  const cx = S / 2, cy = S / 2, R = S / 2;
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
  g.addColorStop(0, '#d8dbe0'); g.addColorStop(0.7, '#c8ccd2'); g.addColorStop(0.86, '#aeb3ba'); g.addColorStop(0.9, '#e6e9ec'); g.addColorStop(1, '#9aa0a8');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  // 同心円の微細なすじ
  for (let r = 6; r < R * 0.86; r += 3) {
    c.strokeStyle = `rgba(${r % 2 ? 255 : 0},${r % 2 ? 255 : 0},${r % 2 ? 255 : 0},0.05)`;
    c.beginPath(); c.arc(cx, cy, r, 0, 6.29); c.stroke();
  }
  // 飲み口（開いた穴）
  c.fillStyle = '#0d0d0e';
  c.beginPath();
  c.moveTo(cx - 26, cy - 52);
  c.quadraticCurveTo(cx, cy - 96, cx + 26, cy - 52);
  c.quadraticCurveTo(cx + 22, cy - 38, cx, cy - 36);
  c.quadraticCurveTo(cx - 22, cy - 38, cx - 26, cy - 52);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.stroke();
  // プルタブ
  c.save();
  c.fillStyle = '#e9ecef'; c.strokeStyle = '#8c939b'; c.lineWidth = 3;
  roundRect(c, cx - 22, cy - 30, 44, 92, 20); c.fill(); c.stroke();
  c.fillStyle = '#9aa1a9'; roundRect(c, cx - 11, cy + 18, 22, 32, 10); c.fill();
  c.restore();
  // リベット
  c.fillStyle = '#b5bac0'; c.beginPath(); c.arc(cx, cy - 18, 8, 0, 6.29); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.5; c.stroke();
  return toTex(cv);
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}

// ---------------------------------------------------------------- 影・光の小物
export function blobTexture() {
  const S = 128, cv = mkCanvas(S, S), c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  return toTex(cv, { srgb: false });
}

export function glintTexture() {
  const S = 128, cv = mkCanvas(S, S), c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,248,230,0.8)'); g.addColorStop(0.4, 'rgba(255,230,190,0.12)'); g.addColorStop(1, 'rgba(255,220,180,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  c.globalCompositeOperation = 'lighter';
  for (const [a, len, w] of [[0, 0.5, 3], [Math.PI / 2, 0.5, 3], [Math.PI / 4, 0.28, 1.5], [-Math.PI / 4, 0.28, 1.5]]) {
    c.save(); c.translate(S / 2, S / 2); c.rotate(a);
    const lg = c.createLinearGradient(-S * len, 0, S * len, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.9)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = lg; c.fillRect(-S * len, -w, S * len * 2, w * 2);
    c.restore();
  }
  return toTex(cv);
}

export function dotTexture() {
  const S = 64, cv = mkCanvas(S, S), c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  return toTex(cv);
}

// ---------------------------------------------------------------- 布（ふきん・マット）
export function ginghamTexture() {
  const S = 256, cv = mkCanvas(S, S), c = cv.getContext('2d');
  c.fillStyle = '#fbfbf7'; c.fillRect(0, 0, S, S);
  const n = 8, w = S / n;
  for (let i = 0; i < n; i += 2) {
    c.fillStyle = 'rgba(52,104,190,0.55)'; c.fillRect(i * w, 0, w, S); c.fillRect(0, i * w, S, w);
  }
  // 織り目
  c.globalAlpha = 0.08;
  for (let y = 0; y < S; y += 2) { c.fillStyle = y % 4 ? '#000' : '#fff'; c.fillRect(0, y, S, 1); }
  for (let x = 0; x < S; x += 2) { c.fillStyle = x % 4 ? '#000' : '#fff'; c.fillRect(x, 0, 1, S); }
  c.globalAlpha = 1;
  return toTex(cv, { repeat: true });
}

export function matTexture() {
  const W = 512, H = 512, cv = mkCanvas(W, H), c = cv.getContext('2d');
  const R = rng(99);
  c.fillStyle = '#d9cdb6'; c.fillRect(0, 0, W, H);
  const stripes = ['#c8b898', '#7b8fa8', '#d9cdb6', '#e8dfcc', '#a6896a', '#d9cdb6', '#7b8fa8'];
  let y = 0, i = 0;
  while (y < H) { const h = 20 + R() * 50; c.fillStyle = stripes[i++ % stripes.length]; c.fillRect(0, y, W, h); y += h; }
  // 織り（ループパイル風）
  for (let yy = 0; yy < H; yy += 4) {
    for (let xx = 0; xx < W; xx += 4) {
      c.fillStyle = `rgba(0,0,0,${0.04 + R() * 0.08})`; c.fillRect(xx + ((yy / 4) % 2) * 2, yy, 2, 3);
      c.fillStyle = `rgba(255,255,255,${R() * 0.06})`; c.fillRect(xx + 1, yy + 1, 1, 1);
    }
  }
  return toTex(cv, { repeat: true });
}

export function tileTexture() {
  const S = 512, cv = mkCanvas(S, S), c = cv.getContext('2d');
  const R = rng(5);
  c.fillStyle = '#b9b4aa'; c.fillRect(0, 0, S, S);
  const n = 4, w = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = 92 + R() * 4;
    const g = c.createLinearGradient(x * w, y * w, x * w + w, y * w + w);
    g.addColorStop(0, `hsl(40,20%,${l}%)`); g.addColorStop(1, `hsl(40,15%,${l - 4}%)`);
    c.fillStyle = g; c.fillRect(x * w + 3, y * w + 3, w - 6, w - 6);
  }
  return toTex(cv, { repeat: true });
}

// ---------------------------------------------------------------- 窓から差し込む光（クッキー）
export class WindowCookie {
  constructor() {
    this.S = 512;
    this.base = mkCanvas(this.S, this.S);
    this.cv = mkCanvas(this.S, this.S);
    this.tex = toTex(this.cv);
    this.leaves = [];
    const R = rng(21);
    for (let i = 0; i < 60; i++) {
      this.leaves.push({
        x: 0.05 + R() * 0.55, y: 0.0 + R() * 0.45, r: 0.02 + R() * 0.05,
        ph: R() * 6.28, sp: 0.4 + R() * 0.8, amp: 0.006 + R() * 0.012,
      });
    }
    this._drawBase();
    this.update(0);
  }
  _drawBase() {
    const S = this.S, c = this.base.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, S, S);
    // 窓ガラス4枚（少しぼかし）
    const fx0 = 0.1 * S, fy0 = 0.14 * S, fw = 0.8 * S, fh = 0.72 * S, bar = 0.035 * S;
    const panes = [];
    const pw = (fw - bar) / 2, ph = (fh - bar) / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) panes.push([fx0 + i * (pw + bar), fy0 + j * (ph + bar), pw, ph]);
    for (let k = 6; k >= 0; k--) {
      c.fillStyle = `rgba(255,248,236,${k === 0 ? 1 : 0.12})`;
      for (const [x, y, w, h] of panes) c.fillRect(x - k * 1.5, y - k * 1.5, w + k * 3, h + k * 3);
    }
  }
  update(t) {
    const S = this.S, c = this.cv.getContext('2d');
    c.globalCompositeOperation = 'source-over';
    c.drawImage(this.base, 0, 0);
    c.globalCompositeOperation = 'multiply';
    for (const L of this.leaves) {
      const x = (L.x + Math.sin(t * L.sp + L.ph) * L.amp + Math.sin(t * 0.23) * 0.01) * S;
      const y = (L.y + Math.cos(t * L.sp * 0.8 + L.ph) * L.amp) * S;
      const r = L.r * S;
      const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, 'rgba(120,130,110,1)'); g.addColorStop(1, 'rgba(255,255,255,1)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    this.tex.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- ボール
export function ballTexture() {
  const W = 512, H = 256, cv = mkCanvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#e8322b'; c.fillRect(0, 0, W, H / 2);
  c.fillStyle = '#f6c51b'; c.fillRect(0, H / 2, W, H / 2);
  c.fillStyle = '#ffffff'; c.fillRect(0, H / 2 - 14, W, 28);
  c.fillStyle = '#2b6fd6'; c.fillRect(0, H / 2 - 5, W, 10);
  // 星マーク
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) star(c, (i + 0.5) * W / 4, H * 0.27, 20);
  return toTex(cv);
}
