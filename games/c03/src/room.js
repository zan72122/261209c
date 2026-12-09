/* おゆうぎ室：壁・腰板・フローリング・窓・カーテン・ピアノ・大型積み木・画用紙の束・
   貼り紙・柱。日ざし・ほこり・雲の動きなどの描画。 */
(function () {
  'use strict';
  const G = window.G;
  const L = (G.L = {
    W: 1600,
    H: 900,
    FLOOR: 785,
    WALLBASE: 692,
    win: { x0: 360, y0: 70, x1: 860, y1: 470 },
    poster: { x0: 905, y0: 160, x1: 1075, y1: 412 },
    piano: { x0: 1110, x1: 1545, top: 370, keys: 594, kx0: 1140, kx1: 1515 },
    blocks: [
      { x0: 70, x1: 330, y0: 710, y1: 785 },
      { x0: 70, x1: 200, y0: 635, y1: 710 },
    ],
    stack: { x0: 352, x1: 452, y: 785 },
    kusu: { x: 1330, y: 92, r: 40 },
    bell: { x: 1497, y: 370 },
  });
  const Room = (G.Room = {});

  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }
  // 決まった乱数（毎回同じ模様にする）
  let seed = 12345;
  function srnd() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }
  function sr(a, b) {
    return a + srnd() * (b - a);
  }

  function noiseCanvas(size, base, amp, alpha) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    const img = x.createImageData(size, size);
    const d = img.data;
    for (let i = 0; i < size * size; i++) {
      const n = (Math.random() - 0.5) * amp;
      d[i * 4] = base[0] + n;
      d[i * 4 + 1] = base[1] + n;
      d[i * 4 + 2] = base[2] + n;
      d[i * 4 + 3] = alpha;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  let plasterTex = null, grainTex = null;
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  Room.rr = rr;

  // ぼかした影（shadowBlur を使う）
  function softShape(ctx, pathFn, color, blur, k) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * k;
    ctx.shadowOffsetX = 10000 * k;
    ctx.shadowOffsetY = 0;
    ctx.translate(-10000, 0);
    pathFn();
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
  }
  Room.softShape = softShape;

  function woodGrain(ctx, x0, y0, x1, y1, color, dark, n, horiz) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();
    ctx.strokeStyle = dark;
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = sr(0.05, 0.16);
      ctx.lineWidth = sr(0.5, 1.6);
      ctx.beginPath();
      if (horiz) {
        const y = sr(y0, y1);
        const amp = sr(0.5, 2.5), f = sr(0.005, 0.02), ph = sr(0, 6);
        ctx.moveTo(x0, y);
        for (let x = x0; x <= x1; x += 12) ctx.lineTo(x, y + Math.sin(x * f + ph) * amp);
      } else {
        const x = sr(x0, x1);
        const amp = sr(0.5, 2), f = sr(0.01, 0.03), ph = sr(0, 6);
        ctx.moveTo(x, y0);
        for (let y = y0; y <= y1; y += 8) ctx.lineTo(x + Math.sin(y * f + ph) * amp, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ===== 背景（動かない部分）を描く =====
  Room.drawStatic = function (ctx, k) {
    seed = 4242;
    if (!plasterTex) plasterTex = noiseCanvas(256, [235, 226, 210], 10, 40);
    const win = L.win;
    // 天井
    ctx.fillStyle = '#f3eee5';
    ctx.fillRect(-2000, -1400, 5600, 1400);
    // 壁（窓の穴をあける）
    ctx.save();
    ctx.beginPath();
    ctx.rect(-2000, 0, 5600, L.WALLBASE);
    ctx.rect(win.x0, win.y0, win.x1 - win.x0, win.y1 - win.y0);
    ctx.clip('evenodd');
    let g = ctx.createLinearGradient(0, 0, 0, L.WALLBASE);
    g.addColorStop(0, '#e6dbc7');
    g.addColorStop(0.5, '#eee5d3');
    g.addColorStop(1, '#e8dcc6');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, 0, 5600, L.WALLBASE);
    const pat = ctx.createPattern(plasterTex, 'repeat');
    if (pat.setTransform) pat.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0]));
    ctx.fillStyle = pat;
    ctx.fillRect(-2000, 0, 5600, L.WALLBASE);
    // 窓からのやわらかい照り返し
    g = ctx.createRadialGradient(610, 300, 50, 610, 300, 700);
    g.addColorStop(0, 'rgba(255,248,225,0.45)');
    g.addColorStop(1, 'rgba(255,248,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-500, -100, 2400, 900);
    // 部屋のすみは少し暗い
    g = ctx.createLinearGradient(0, 0, 0, 60);
    g.addColorStop(0, 'rgba(90,70,50,0.18)');
    g.addColorStop(1, 'rgba(90,70,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, 0, 5600, 60);
    ctx.restore();
    // まわり縁
    g = ctx.createLinearGradient(0, -4, 0, 12);
    g.addColorStop(0, '#b48a5e');
    g.addColorStop(0.6, '#d0a679');
    g.addColorStop(1, '#8d6643');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, -4, 5600, 14);

    // 腰板
    const wy0 = 560, wy1 = 682;
    g = ctx.createLinearGradient(0, wy0, 0, wy1);
    g.addColorStop(0, '#d9b583');
    g.addColorStop(1, '#c9a06d');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, wy0, 5600, wy1 - wy0);
    woodGrain(ctx, -2000, wy0, 3600, wy1, '#c9a06d', '#7a5330', 220, false);
    for (let x = -2000; x < 3600; x += 64) {
      ctx.fillStyle = 'rgba(90,60,30,0.35)';
      ctx.fillRect(x, wy0, 1.4, wy1 - wy0);
      ctx.fillStyle = 'rgba(255,240,210,0.35)';
      ctx.fillRect(x + 1.4, wy0, 1, wy1 - wy0);
    }
    // 腰板の上の見切り
    g = ctx.createLinearGradient(0, wy0 - 9, 0, wy0 + 4);
    g.addColorStop(0, '#e6c495');
    g.addColorStop(0.5, '#c79b67');
    g.addColorStop(1, '#8e6640');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, wy0 - 9, 5600, 13);
    // 幅木
    g = ctx.createLinearGradient(0, wy1, 0, L.WALLBASE + 2);
    g.addColorStop(0, '#9a6f48');
    g.addColorStop(1, '#6e4c2f');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, wy1, 5600, L.WALLBASE + 2 - wy1);

    // フローリング
    drawFloor(ctx);

    // 窓まわり
    drawWindowFrame(ctx);
    // 貼り紙
    drawPoster(ctx, k);
  };
  // 家具（日ざしより手前）
  Room.drawStaticFront = function (ctx, k) {
    seed = 777;
    // 左の棚
    drawShelf(ctx, k);
    // 右の柱と引き戸
    drawRightSide(ctx, k);
    // ピアノ
    drawPiano(ctx, k);
    // 大型積み木
    for (const b of L.blocks.slice().reverse()) drawBlock(ctx, b, k);
    // 画用紙の束（いちばん上の紙以外）
    drawStack(ctx, k);
  };

  function drawFloor(ctx) {
    const y0 = L.WALLBASE;
    let g = ctx.createLinearGradient(0, y0, 0, 1000);
    g.addColorStop(0, '#a9794b');
    g.addColorStop(0.35, '#c08c58');
    g.addColorStop(1, '#c99764');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, y0, 5600, 3000);
    const VPX = 800, VPY = 250;
    let y = y0, kk = 0;
    const rows = [];
    while (y < 2600) {
      const h = 8 + kk * 1.9 + kk * kk * 0.05;
      rows.push([y, y + h]);
      y += h;
      kk++;
    }
    for (const [a, b] of rows) {
      const h = b - a;
      // 板ごとの色ムラ（継ぎ目ごと）
      const plank = 330 * ((a - VPY) / (L.FLOOR - VPY));
      let x = -2000 - sr(0, plank);
      while (x < 3600) {
        const w = plank * sr(0.7, 1.3);
        const tone = sr(-1, 1);
        ctx.fillStyle = tone > 0 ? 'rgba(255,235,200,' + (tone * 0.09).toFixed(3) + ')' : 'rgba(70,40,15,' + (-tone * 0.1).toFixed(3) + ')';
        const xb0 = VPX + (x - VPX) * ((b - VPY) / (a - VPY));
        const xb1 = VPX + (x + w - VPX) * ((b - VPY) / (a - VPY));
        ctx.beginPath();
        ctx.moveTo(x, a);
        ctx.lineTo(x + w, a);
        ctx.lineTo(xb1, b);
        ctx.lineTo(xb0, b);
        ctx.closePath();
        ctx.fill();
        // 継ぎ目
        ctx.strokeStyle = 'rgba(60,35,15,0.35)';
        ctx.lineWidth = Math.max(0.5, h * 0.04);
        ctx.beginPath();
        ctx.moveTo(x, a);
        ctx.lineTo(xb0, b);
        ctx.stroke();
        x += w;
      }
      // 木目
      ctx.save();
      ctx.beginPath();
      ctx.rect(-2000, a, 5600, h);
      ctx.clip();
      const n = Math.min(14, 3 + Math.floor(h / 3));
      for (let i = 0; i < n; i++) {
        const yy = a + sr(0.1, 0.9) * h;
        ctx.strokeStyle = 'rgba(90,55,25,' + sr(0.05, 0.14).toFixed(3) + ')';
        ctx.lineWidth = Math.max(0.4, h * sr(0.01, 0.04));
        ctx.beginPath();
        const amp = h * sr(0.03, 0.12), f = sr(0.003, 0.012), ph = sr(0, 6);
        ctx.moveTo(-2000, yy);
        for (let xx = -2000; xx <= 3600; xx += 20) ctx.lineTo(xx, yy + Math.sin(xx * f + ph) * amp + Math.sin(xx * f * 3.1) * amp * 0.3);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(55,30,12,0.45)';
      ctx.fillRect(-2000, a, 5600, Math.max(0.6, h * 0.035));
      ctx.fillStyle = 'rgba(255,235,200,0.18)';
      ctx.fillRect(-2000, a + Math.max(0.6, h * 0.035), 5600, Math.max(0.5, h * 0.03));
    }
    // 壁ぎわの陰
    g = ctx.createLinearGradient(0, y0, 0, y0 + 26);
    g.addColorStop(0, 'rgba(40,20,5,0.35)');
    g.addColorStop(1, 'rgba(40,20,5,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, y0, 5600, 26);
    // 手前は少し暗く
    g = ctx.createLinearGradient(0, 820, 0, 1300);
    g.addColorStop(0, 'rgba(40,20,5,0)');
    g.addColorStop(1, 'rgba(40,20,5,0.3)');
    ctx.fillStyle = g;
    ctx.fillRect(-2000, 820, 5600, 480);
    ctx.fillStyle = 'rgba(40,20,5,0.3)';
    ctx.fillRect(-2000, 1300, 5600, 2400);
  }

  function drawWindowFrame(ctx) {
    const w = L.win;
    // 窓の外枠の影
    ctx.save();
    ctx.shadowColor = 'rgba(60,40,20,0.3)';
    ctx.shadowBlur = 14 * G.view.k;
    ctx.shadowOffsetY = 4 * G.view.k;
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#d9d6d0';
    ctx.strokeRect(w.x0 - 6, w.y0 - 6, w.x1 - w.x0 + 12, w.y1 - w.y0 + 12);
    ctx.restore();
    // アルミサッシ
    const metal = (x, y, ww, hh, vertical) => {
      const g = vertical ? ctx.createLinearGradient(x, 0, x + ww, 0) : ctx.createLinearGradient(0, y, 0, y + hh);
      g.addColorStop(0, '#f2f1ee');
      g.addColorStop(0.45, '#c9c7c2');
      g.addColorStop(0.55, '#b8b6b0');
      g.addColorStop(1, '#e2e0db');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, ww, hh);
    };
    metal(w.x0 - 12, w.y0 - 12, w.x1 - w.x0 + 24, 14, false);
    metal(w.x0 - 12, w.y1 - 4, w.x1 - w.x0 + 24, 16, false);
    metal(w.x0 - 12, w.y0 - 12, 14, w.y1 - w.y0 + 24, true);
    metal(w.x1 - 2, w.y0 - 12, 14, w.y1 - w.y0 + 24, true);
    const mid = (w.x0 + w.x1) / 2;
    metal(mid - 9, w.y0, 9, w.y1 - w.y0, true);
    metal(mid, w.y0, 9, w.y1 - w.y0, true);
    // 障子のような横桟はなし。ガラス戸の框
    metal(w.x0 + 2, w.y0 + 2, mid - w.x0 - 10, 7, false);
    metal(mid + 8, w.y0 + 2, w.x1 - mid - 10, 7, false);
    metal(w.x0 + 2, w.y1 - 12, mid - w.x0 - 10, 8, false);
    metal(mid + 8, w.y1 - 12, w.x1 - mid - 10, 8, false);
    // クレセント錠
    ctx.fillStyle = '#9b9893';
    rr(ctx, mid - 6, 262, 12, 22, 3);
    ctx.fill();
    // 窓台
    let g = ctx.createLinearGradient(0, w.y1 + 10, 0, w.y1 + 26);
    g.addColorStop(0, '#e9c99c');
    g.addColorStop(1, '#a87b4f');
    ctx.fillStyle = g;
    ctx.save();
    ctx.shadowColor = 'rgba(50,30,10,0.35)';
    ctx.shadowBlur = 8 * G.view.k;
    ctx.shadowOffsetY = 5 * G.view.k;
    ctx.fillRect(w.x0 - 26, w.y1 + 10, w.x1 - w.x0 + 52, 14);
    ctx.restore();
    // カーテンレール
    g = ctx.createLinearGradient(0, 48, 0, 60);
    g.addColorStop(0, '#f5f2ea');
    g.addColorStop(1, '#a9a49a');
    ctx.fillStyle = g;
    ctx.save();
    ctx.shadowColor = 'rgba(50,30,10,0.3)';
    ctx.shadowBlur = 6 * G.view.k;
    ctx.shadowOffsetY = 3 * G.view.k;
    rr(ctx, w.x0 - 60, 46, w.x1 - w.x0 + 120, 12, 5);
    ctx.fill();
    ctx.restore();
    // 窓台の鉢植え（小さなチューリップ）
    drawPot(ctx, 790, w.y1 + 10);
  }

  function drawPot(ctx, x, y) {
    // 葉とくき
    ctx.strokeStyle = '#4f8a3b';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const stems = [[-8, -58, '#e0393f'], [6, -66, '#f2c230'], [16, -52, '#e85f8a']];
    for (const [dx, h, col] of stems) {
      ctx.beginPath();
      ctx.moveTo(x + dx * 0.4, y - 20);
      ctx.quadraticCurveTo(x + dx * 0.7, y - 20 + h * 0.5, x + dx, y - 20 + h);
      ctx.stroke();
      const fx = x + dx, fy = y - 20 + h;
      const g = ctx.createLinearGradient(fx - 8, fy - 10, fx + 8, fy + 8);
      g.addColorStop(0, '#fff3');
      g.addColorStop(0.2, col);
      g.addColorStop(1, shade(col, -40));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(fx - 8, fy - 8);
      ctx.lineTo(fx - 4, fy - 2);
      ctx.lineTo(fx, fy - 10);
      ctx.lineTo(fx + 4, fy - 2);
      ctx.lineTo(fx + 8, fy - 8);
      ctx.quadraticCurveTo(fx + 9, fy + 7, fx, fy + 8);
      ctx.quadraticCurveTo(fx - 9, fy + 7, fx - 8, fy - 8);
      ctx.fill();
    }
    ctx.fillStyle = '#5b9a45';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 20);
      ctx.quadraticCurveTo(x + s * 22, y - 40, x + s * 10, y - 58);
      ctx.quadraticCurveTo(x + s * 6, y - 36, x, y - 20);
      ctx.fill();
    }
    // 鉢
    const g = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
    g.addColorStop(0, '#a4512e');
    g.addColorStop(0.4, '#d07a4c');
    g.addColorStop(1, '#8a3f22');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 19, y - 24);
    ctx.lineTo(x + 19, y - 24);
    ctx.lineTo(x + 14, y);
    ctx.lineTo(x - 14, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b8653c';
    ctx.fillRect(x - 21, y - 27, 42, 6);
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  Room.shade = shade;

  // クレヨンの線
  function crayon(ctx, pts, color, w, passes) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let p = 0; p < (passes || 3); p++) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = w * sr(0.7, 1.1);
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = pts[i][0] + sr(-0.8, 0.8), y = pts[i][1] + sr(-0.8, 0.8);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  Room.crayon = crayon;
  function scribbleCircle(ctx, cx, cy, rx, ry, color, w, turns) {
    const pts = [];
    const n = Math.floor(turns * 26);
    for (let i = 0; i < n; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = 1 - (i / n) * 0.9;
      pts.push([cx + Math.cos(a) * rx * r + sr(-1.5, 1.5), cy + Math.sin(a) * ry * r + sr(-1.5, 1.5)]);
    }
    crayon(ctx, pts, color, w, 2);
  }

  function drawPoster(ctx, k) {
    const p = L.poster;
    const w = p.x1 - p.x0, h = p.y1 - p.y0;
    ctx.save();
    ctx.shadowColor = 'rgba(60,40,20,0.3)';
    ctx.shadowBlur = 8 * k;
    ctx.shadowOffsetX = 3 * k;
    ctx.shadowOffsetY = 4 * k;
    ctx.fillStyle = '#fbf8f0';
    ctx.beginPath();
    ctx.moveTo(p.x0, p.y0);
    ctx.lineTo(p.x1, p.y0 + 1);
    ctx.lineTo(p.x1 + 1, p.y1);
    ctx.lineTo(p.x0 - 1, p.y1 + 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(p.x0, p.y0, p.x1, p.y1);
    g.addColorStop(0, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(120,100,70,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x0, p.y0, w, h);
    // 地面
    const gx0 = p.x0 + 12, gx1 = p.x1 - 12, gy = p.y1 - 30;
    for (let i = 0; i < 4; i++) {
      const pts = [];
      for (let x = gx0; x <= gx1; x += 8) pts.push([x, gy + i * 5 + sr(-2, 2)]);
      crayon(ctx, pts, '#5aa83c', 3.2, 2);
    }
    // 幹
    const tx = (p.x0 + p.x1) / 2;
    for (let i = 0; i < 7; i++) {
      const ox = -9 + i * 3;
      crayon(ctx, [[tx + ox, gy + 2], [tx + ox * 0.8, gy - 50], [tx + ox * 0.6, gy - 95]], '#7a4a26', 3.4, 2);
    }
    crayon(ctx, [[tx - 2, gy - 70], [tx - 30, gy - 100]], '#7a4a26', 4, 2);
    crayon(ctx, [[tx + 2, gy - 80], [tx + 30, gy - 112]], '#7a4a26', 4, 2);
    // 葉っぱのかたまり
    const blobs = [[tx, p.y0 + 78, 56, 44], [tx - 38, p.y0 + 110, 34, 28], [tx + 38, p.y0 + 108, 34, 28], [tx, p.y0 + 122, 40, 26]];
    for (const [cx, cy, rx, ry] of blobs) scribbleCircle(ctx, cx, cy, rx, ry, '#4f9e36', 5, 5);
    for (const [cx, cy, rx, ry] of blobs) scribbleCircle(ctx, cx - 4, cy - 4, rx * 0.6, ry * 0.6, '#7cc456', 4, 3);
    // 太陽
    scribbleCircle(ctx, p.x1 - 24, p.y0 + 24, 12, 12, '#f2a024', 4, 3);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      crayon(ctx, [[p.x1 - 24 + Math.cos(a) * 17, p.y0 + 24 + Math.sin(a) * 17], [p.x1 - 24 + Math.cos(a) * 24, p.y0 + 24 + Math.sin(a) * 24]], '#f2a024', 2.5, 2);
    }
    // 画びょう
    const pins = [[p.x0 + 8, p.y0 + 8, '#e04848'], [p.x1 - 8, p.y0 + 8, '#3c7fd6'], [p.x0 + 8, p.y1 - 8, '#f0c020'], [p.x1 - 8, p.y1 - 8, '#3fae5a']];
    for (const [x, y, c] of pins) drawPin(ctx, x, y, c, k);
  }
  function drawPin(ctx, x, y, c, k) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 3 * k;
    ctx.shadowOffsetX = 2 * k;
    ctx.shadowOffsetY = 2 * k;
    const g = ctx.createRadialGradient(x - 2, y - 2, 0.5, x, y, 6);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.3, c);
    g.addColorStop(1, shade(c, -60));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  Room.drawPin = drawPin;

  function drawShelf(ctx, k) {
    const x0 = -360, x1 = 45, y0 = 400, y1 = L.FLOOR;
    // 影
    softShape(ctx, () => {
      ctx.beginPath();
      ctx.rect(x1 - 20, y0 + 10, 30, y1 - y0 - 10);
    }, 'rgba(40,20,5,0.4)', 20, k);
    let g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#c89d6a');
    g.addColorStop(1, '#d9b07c');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    woodGrain(ctx, x0, y0, x1, y1, '#c89d6a', '#6e4a28', 120, true);
    // 仕切り
    const cols = 3, rows = 3;
    const cw = (x1 - x0 - 24) / cols, ch = (y1 - y0 - 40) / rows;
    const bags = ['#d8453f', '#3f7fd0', '#f0b82c', '#4fae5b', '#e47cab', '#f08a2c', '#6a5acd', '#2bb0b0', '#c0392b'];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const bx = x0 + 12 + c * cw + 6, by = y0 + 16 + r * ch + 6, bw = cw - 12, bh = ch - 12;
        g = ctx.createLinearGradient(0, by, 0, by + bh);
        g.addColorStop(0, '#5a3c22');
        g.addColorStop(1, '#8a6440');
        ctx.fillStyle = g;
        ctx.fillRect(bx, by, bw, bh);
        // 布の袋
        const col = bags[(r * 3 + c) % bags.length];
        const bagW = bw * 0.62, bagH = bh * 0.78;
        const cx = bx + bw / 2 + sr(-8, 8), btm = by + bh;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 6 * k;
        ctx.shadowOffsetX = 2 * k;
        ctx.beginPath();
        ctx.moveTo(cx - bagW / 2, btm);
        ctx.lineTo(cx - bagW / 2 + 4, btm - bagH + 14);
        ctx.quadraticCurveTo(cx, btm - bagH + 4, cx + bagW / 2 - 4, btm - bagH + 14);
        ctx.lineTo(cx + bagW / 2, btm);
        ctx.closePath();
        const bg = ctx.createLinearGradient(cx - bagW / 2, 0, cx + bagW / 2, 0);
        bg.addColorStop(0, shade(col, -30));
        bg.addColorStop(0.4, col);
        bg.addColorStop(1, shade(col, -45));
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - bagW / 2 + 6, btm - bagH + 18);
        ctx.quadraticCurveTo(cx, btm - bagH + 26, cx + bagW / 2 - 6, btm - bagH + 18);
        ctx.stroke();
      }
    // 天板の光
    ctx.fillStyle = 'rgba(255,240,210,0.5)';
    ctx.fillRect(x0, y0, x1 - x0, 3);
    ctx.fillStyle = 'rgba(80,50,20,0.4)';
    ctx.fillRect(x1 - 4, y0, 4, y1 - y0);
    // 棚の上の植木鉢
    drawPlant(ctx, -20, y0);
  }
  function drawPlant(ctx, x, y) {
    ctx.fillStyle = '#3f7d34';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.28;
      const L2 = sr(40, 70);
      ctx.save();
      ctx.translate(x, y - 34);
      ctx.rotate(a + Math.PI / 2);
      const g = ctx.createLinearGradient(0, 0, 0, -L2);
      g.addColorStop(0, '#2f6a28');
      g.addColorStop(1, '#6db54e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(12, -L2 * 0.5, 0, -L2);
      ctx.quadraticCurveTo(-12, -L2 * 0.5, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    const g = ctx.createLinearGradient(x - 22, 0, x + 22, 0);
    g.addColorStop(0, '#e9e4da');
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(1, '#bdb6aa');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 24, y - 38);
    ctx.lineTo(x + 24, y - 38);
    ctx.lineTo(x + 18, y);
    ctx.lineTo(x - 18, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawRightSide(ctx, k) {
    // 引き戸（横長の画面のときに見える）
    const dx0 = 1650, dx1 = 1950, dy0 = 120;
    ctx.fillStyle = '#b58b5c';
    ctx.fillRect(dx0 - 10, dy0 - 10, dx1 - dx0 + 20, L.WALLBASE - dy0 + 10);
    for (const [a, b] of [[dx0, (dx0 + dx1) / 2], [(dx0 + dx1) / 2, dx1]]) {
      const g = ctx.createLinearGradient(a, 0, b, 0);
      g.addColorStop(0, '#d8b48a');
      g.addColorStop(1, '#c39a6b');
      ctx.fillStyle = g;
      ctx.fillRect(a + 2, dy0, b - a - 4, L.WALLBASE - dy0);
      ctx.fillStyle = 'rgba(235,240,240,0.85)';
      ctx.fillRect(a + 18, dy0 + 20, b - a - 40, 300);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(a + 18, dy0 + 20, (b - a - 40) * 0.3, 300);
    }
    // 柱
    const px0 = 1555, px1 = 1597;
    softShape(ctx, () => {
      ctx.beginPath();
      ctx.rect(px0 - 6, 0, 10, L.FLOOR);
    }, 'rgba(40,20,5,0.35)', 16, k);
    const g = ctx.createLinearGradient(px0, 0, px1, 0);
    g.addColorStop(0, '#9c7247');
    g.addColorStop(0.25, '#d2a674');
    g.addColorStop(0.6, '#c0935f');
    g.addColorStop(1, '#8a6238');
    ctx.fillStyle = g;
    ctx.fillRect(px0, -1400, px1 - px0, 1400 + L.FLOOR);
    woodGrain(ctx, px0, -1400, px1, L.FLOOR, '#c0935f', '#5d3b1c', 26, false);
    // 柱の足元
    ctx.fillStyle = 'rgba(40,20,5,0.3)';
    ctx.fillRect(px0 - 4, L.FLOOR - 4, px1 - px0 + 8, 8);
  }

  // ===== ピアノ =====
  const KEYS = [];
  Room.KEYS = KEYS;
  function drawPiano(ctx, k) {
    const p = L.piano;
    const x0 = p.x0, x1 = p.x1, top = p.top;
    // 床と壁への影
    softShape(ctx, () => {
      ctx.beginPath();
      ctx.rect(x0 + 10, top + 15, x1 - x0, L.FLOOR - top - 15);
    }, 'rgba(30,15,5,0.45)', 26, k);
    softShape(ctx, () => {
      ctx.beginPath();
      ctx.ellipse((x0 + x1) / 2 + 10, L.FLOOR + 2, (x1 - x0) / 2 + 20, 10, 0, 0, Math.PI * 2);
    }, 'rgba(20,10,0,0.55)', 10, k);
    const black = (x, y, w, h, light) => {
      const g = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
      g.addColorStop(0, light ? '#3a3437' : '#252022');
      g.addColorStop(0.5, '#141113');
      g.addColorStop(1, '#0c0a0b');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    };
    // 上の板
    black(x0, top + 14, x1 - x0, 170, true);
    // 窓の映りこみ
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, top + 14, x1 - x0, 170);
    ctx.clip();
    let g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.13)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.02)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, top + 14);
    ctx.lineTo(x0 + 260, top + 14);
    ctx.lineTo(x0 + 200, top + 184);
    ctx.lineTo(x0 - 60, top + 184);
    ctx.fill();
    // 面取りのふち
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 18, top + 30, x1 - x0 - 36, 135);
    ctx.restore();
    // 屋根（ふた）
    g = ctx.createLinearGradient(0, top - 2, 0, top + 16);
    g.addColorStop(0, '#4a4346');
    g.addColorStop(0.3, '#1d191b');
    g.addColorStop(1, '#0d0b0c');
    ctx.fillStyle = g;
    rr(ctx, x0 - 10, top - 2, x1 - x0 + 20, 18, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x0 - 6, top - 1, x1 - x0 + 12, 1.5);
    // 鍵盤ふた（開いている）の奥
    const ky = 548;
    g = ctx.createLinearGradient(0, ky, 0, ky + 20);
    g.addColorStop(0, '#0c0a0b');
    g.addColorStop(1, '#2a2427');
    ctx.fillStyle = g;
    ctx.fillRect(x0 + 26, ky, x1 - x0 - 52, 20);
    ctx.fillStyle = '#8b1c22';
    ctx.fillRect(x0 + 30, ky + 15, x1 - x0 - 60, 3);
    // 鍵盤
    const kx0 = p.kx0, kx1 = p.kx1;
    const nW = 22;
    const kw = (kx1 - kx0) / nW;
    const wy0 = 567, wy1 = 600;
    KEYS.length = 0;
    const scale = [0, 2, 4, 5, 7, 9, 11];
    for (let i = 0; i < nW; i++) {
      const x = kx0 + i * kw;
      g = ctx.createLinearGradient(0, wy0, 0, wy1);
      g.addColorStop(0, '#d9d4c8');
      g.addColorStop(0.15, '#fbf9f2');
      g.addColorStop(0.85, '#f4f1e8');
      g.addColorStop(1, '#c9c3b5');
      ctx.fillStyle = g;
      ctx.fillRect(x + 0.6, wy0, kw - 1.2, wy1 - wy0);
      const oct = Math.floor(i / 7), deg = i % 7;
      KEYS.push({ x0: x, x1: x + kw, midi: 60 + oct * 12 + scale[deg], black: false });
    }
    // 黒鍵
    for (let i = 0; i < nW - 1; i++) {
      const deg = i % 7;
      if (deg === 2 || deg === 6) continue;
      const x = kx0 + (i + 1) * kw - kw * 0.3;
      g = ctx.createLinearGradient(0, wy0, 0, wy0 + 20);
      g.addColorStop(0, '#000');
      g.addColorStop(0.8, '#2a2628');
      g.addColorStop(1, '#4a4446');
      ctx.fillStyle = g;
      ctx.fillRect(x, wy0, kw * 0.6, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x + 1.5, wy0 + 2, 1.5, 16);
    }
    // 拍子木（鍵盤のまえ）
    black(x0 + 22, wy1, x1 - x0 - 44, 12, true);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x0 + 22, wy1, x1 - x0 - 44, 1.2);
    // 腕木（両わき）
    for (const ax of [x0, x1 - 30]) {
      g = ctx.createLinearGradient(ax, 0, ax + 30, 0);
      g.addColorStop(0, '#2b2629');
      g.addColorStop(0.5, '#141113');
      g.addColorStop(1, '#070606');
      ctx.fillStyle = g;
      rr(ctx, ax, 540, 30, 76, 5);
      ctx.fill();
    }
    // 下の板
    black(x0 + 8, 612, x1 - x0 - 16, 160, false);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 30, 628, x1 - x0 - 60, 110);
    // ペダル
    const cx = (x0 + x1) / 2;
    for (const dx of [-32, 0, 32]) {
      g = ctx.createLinearGradient(0, 752, 0, 766);
      g.addColorStop(0, '#fff2b8');
      g.addColorStop(0.5, '#c99a32');
      g.addColorStop(1, '#7a5a14');
      ctx.fillStyle = g;
      rr(ctx, cx + dx - 10, 752, 20, 13, 4);
      ctx.fill();
    }
    // 脚
    for (const lx of [x0 + 8, x1 - 32]) {
      black(lx, 760, 24, L.FLOOR - 760, true);
      ctx.fillStyle = '#c9a24a';
      ctx.fillRect(lx + 2, L.FLOOR - 6, 20, 5);
    }
  }

  function drawBlock(ctx, b, k) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0;
    softShape(ctx, () => {
      ctx.beginPath();
      ctx.rect(b.x0 + 8, b.y0 + 6, w, h);
    }, 'rgba(40,20,5,0.4)', 16, k);
    let g = ctx.createLinearGradient(0, b.y0, 0, b.y1);
    g.addColorStop(0, '#f0d6a4');
    g.addColorStop(0.08, '#e8c993');
    g.addColorStop(1, '#d4ad75');
    ctx.fillStyle = g;
    rr(ctx, b.x0, b.y0, w, h, 6);
    ctx.fill();
    woodGrain(ctx, b.x0, b.y0, b.x1, b.y1, '#e8c993', '#9a6a36', Math.floor(w / 8), true);
    // 角の面取り
    ctx.strokeStyle = 'rgba(255,245,220,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x0 + 6, b.y0 + 1.5);
    ctx.lineTo(b.x1 - 6, b.y0 + 1.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(110,70,30,0.45)';
    ctx.lineWidth = 1.5;
    rr(ctx, b.x0 + 0.75, b.y0 + 0.75, w - 1.5, h - 1.5, 6);
    ctx.stroke();
    // 持ち手の穴
    const hw = Math.min(70, w * 0.4), hh = 16;
    const hx = (b.x0 + b.x1) / 2 - hw / 2, hy = b.y0 + h * 0.42 - hh / 2;
    g = ctx.createLinearGradient(0, hy, 0, hy + hh);
    g.addColorStop(0, '#3a2412');
    g.addColorStop(1, '#6a4524');
    ctx.fillStyle = g;
    rr(ctx, hx, hy, hw, hh, hh / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hx + hh / 2, hy + hh + 1);
    ctx.lineTo(hx + hw - hh / 2, hy + hh + 1);
    ctx.stroke();
  }

  const STACK_COLORS = ['#ffffff', '#f9c58a', '#f6b4c4', '#a8d8a0', '#9fd1ef', '#f6e27a'];
  Room.STACK_COLORS = STACK_COLORS;
  function drawStack(ctx, k) {
    const s = L.stack;
    softShape(ctx, () => {
      ctx.beginPath();
      ctx.ellipse((s.x0 + s.x1) / 2 + 6, s.y - 2, (s.x1 - s.x0) / 2 + 10, 7, 0, 0, Math.PI * 2);
    }, 'rgba(30,15,0,0.45)', 8, k);
    let y = s.y;
    for (let i = 0; i < STACK_COLORS.length - 1; i++) {
      const off = sr(-3, 3);
      const col = STACK_COLORS[i];
      // 前の厚み
      ctx.fillStyle = shade(col, -25);
      ctx.fillRect(s.x0 + off, y - 2.6, s.x1 - s.x0, 2.6);
      y -= 2.6;
      // 上の面
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(s.x0 + off, y);
      ctx.lineTo(s.x1 + off, y);
      ctx.lineTo(s.x1 + off - 5, y - 16);
      ctx.lineTo(s.x0 + off + 5, y - 16);
      ctx.closePath();
      ctx.fill();
    }
    Room.stackTopY = y;
  }

  // ===== 外の景色（毎フレーム） =====
  let cloudSprites = null, treeSprite = null, hedgeSprite = null;
  function makeCloud(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const cx = w * (0.15 + Math.random() * 0.7), cy = h * (0.45 + Math.random() * 0.3);
      const r = h * (0.18 + Math.random() * 0.25);
      const g = x.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.6, 'rgba(250,252,255,0.7)');
      g.addColorStop(1, 'rgba(235,242,250,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    }
    // 下側の陰
    x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, h * 0.4, 0, h);
    g.addColorStop(0, 'rgba(180,195,215,0)');
    g.addColorStop(1, 'rgba(160,175,200,0.45)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    return c;
  }
  function makeTree() {
    const c = document.createElement('canvas');
    c.width = 420;
    c.height = 420;
    const x = c.getContext('2d');
    // 幹
    x.fillStyle = '#5b4330';
    x.beginPath();
    x.moveTo(200, 420);
    x.lineTo(222, 420);
    x.quadraticCurveTo(220, 300, 238, 200);
    x.lineTo(226, 198);
    x.quadraticCurveTo(205, 300, 200, 420);
    x.fill();
    x.strokeStyle = '#5b4330';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(214, 300);
    x.quadraticCurveTo(170, 250, 140, 220);
    x.stroke();
    // 葉
    for (let i = 0; i < 420; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      const cx = 215 + Math.cos(a) * 170 * r, cy = 170 + Math.sin(a) * 125 * r;
      const rr2 = 8 + Math.random() * 18;
      const light = (cy < 150 ? 0.25 : 0) + (cx < 200 ? 0.15 : 0) + Math.random() * 0.25;
      const gcol = 'rgb(' + Math.floor(50 + light * 90) + ',' + Math.floor(105 + light * 100) + ',' + Math.floor(40 + light * 40) + ')';
      x.fillStyle = gcol;
      x.globalAlpha = 0.85;
      x.beginPath();
      x.arc(cx, cy, rr2, 0, Math.PI * 2);
      x.fill();
    }
    return c;
  }
  function makeHedge(w) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = 120;
    const x = c.getContext('2d');
    // 遠くの木
    for (let i = 0; i < 60; i++) {
      const cx = Math.random() * w, cy = 40 + Math.random() * 30, r = 20 + Math.random() * 30;
      x.fillStyle = 'rgba(' + Math.floor(90 + Math.random() * 30) + ',' + Math.floor(135 + Math.random() * 30) + ',' + Math.floor(100 + Math.random() * 20) + ',0.9)';
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    }
    // 生け垣
    for (let i = 0; i < 140; i++) {
      const cx = Math.random() * w, cy = 78 + Math.random() * 14, r = 8 + Math.random() * 12;
      x.fillStyle = 'rgb(' + Math.floor(50 + Math.random() * 40) + ',' + Math.floor(110 + Math.random() * 40) + ',' + Math.floor(45 + Math.random() * 25) + ')';
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = '#5c8f3f';
    x.fillRect(0, 88, w, 12);
    // 園庭の土
    const g = x.createLinearGradient(0, 98, 0, 120);
    g.addColorStop(0, '#d9c49a');
    g.addColorStop(1, '#cdb487');
    x.fillStyle = g;
    x.fillRect(0, 98, w, 22);
    return c;
  }

  const birds = [];
  Room.drawOutside = function (ctx, t, sun) {
    const w = L.win;
    if (!cloudSprites) {
      cloudSprites = [makeCloud(260, 110), makeCloud(200, 90), makeCloud(320, 120)];
      treeSprite = makeTree();
      hedgeSprite = makeHedge(560);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0);
    ctx.clip();
    const g = ctx.createLinearGradient(0, w.y0, 0, w.y1);
    g.addColorStop(0, '#6fa8e0');
    g.addColorStop(0.65, '#a9d0f0');
    g.addColorStop(1, '#d9ecf8');
    ctx.fillStyle = g;
    ctx.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0);
    // 雲
    const span = w.x1 - w.x0 + 400;
    for (let i = 0; i < 3; i++) {
      const sp = cloudSprites[i];
      const x = w.x0 - 200 + ((t * (6 + i * 3) + i * 230) % span);
      ctx.drawImage(sp, x, w.y0 + 20 + i * 48, sp.width, sp.height);
    }
    // 鳥
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.x += b.vx * (1 / 60);
      b.ph += 0.35;
      if (b.x > w.x1 + 30 || b.x < w.x0 - 30) {
        birds.splice(i, 1);
        continue;
      }
      const y = b.y + Math.sin(b.x * 0.05) * 4;
      const fl = Math.sin(b.ph) * 4;
      ctx.strokeStyle = 'rgba(40,40,50,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(b.x - 6, y - fl);
      ctx.quadraticCurveTo(b.x - 3, y - 2, b.x, y);
      ctx.quadraticCurveTo(b.x + 3, y - 2, b.x + 6, y - fl);
      ctx.stroke();
    }
    // 遠景
    ctx.drawImage(hedgeSprite, w.x0 - 30, w.y1 - 120, hedgeSprite.width, 120);
    // 木（風にゆれる）
    ctx.save();
    ctx.translate(w.x0 + 150, w.y1 + 20);
    ctx.rotate(Math.sin(t * 0.8) * 0.012 + Math.sin(t * 1.7) * 0.006);
    ctx.drawImage(treeSprite, -215, -420);
    ctx.restore();
    // 日のあたり
    ctx.fillStyle = 'rgba(255,240,200,' + (0.08 * sun).toFixed(3) + ')';
    ctx.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0);
    // ガラスの映りこみ
    ctx.globalAlpha = 0.18;
    const rg = ctx.createLinearGradient(w.x0, w.y0, w.x0 + 200, w.y0 + 300);
    rg.addColorStop(0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.45, 'rgba(255,255,255,0.9)');
    rg.addColorStop(0.55, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0);
    ctx.globalAlpha = 1;
    ctx.restore();
  };
  Room.addBird = function () {
    const w = L.win;
    const dir = Math.random() < 0.5 ? 1 : -1;
    birds.push({ x: dir > 0 ? w.x0 - 20 : w.x1 + 20, y: w.y0 + 60 + Math.random() * 150, vx: dir * (60 + Math.random() * 50), ph: 0 });
  };

  // ===== カーテン =====
  Room.curtainKick = [0, 0];
  Room.drawCurtains = function (ctx, t, k) {
    const w = L.win;
    const sides = [
      { x0: w.x0 - 50, x1: w.x0 + 34, dir: 1 },
      { x0: w.x1 - 34, x1: w.x1 + 50, dir: -1 },
    ];
    for (let si = 0; si < 2; si++) {
      const s = sides[si];
      const kick = Room.curtainKick[si];
      const top = 54, bot = 520;
      const folds = 6;
      const fw = (s.x1 - s.x0) / folds;
      ctx.save();
      const sway = (y) => {
        const f = (y - top) / (bot - top);
        return f * f * (Math.sin(t * 0.9 + si * 2) * 3 + Math.sin(t * 2.1 + si) * 1.2 + kick * Math.sin(t * 7) * 14);
      };
      // 布の形
      ctx.beginPath();
      ctx.moveTo(s.x0, top);
      ctx.lineTo(s.x1, top);
      for (let y = top; y <= bot; y += 20) ctx.lineTo(s.x1 + sway(y) + (y - top) * 0.02 * s.dir, y);
      for (let i = folds; i >= 0; i--) {
        const x = s.x0 + i * fw + sway(bot);
        ctx.quadraticCurveTo(x - fw / 2, bot + (i % 2 ? 6 : -2), x - fw, bot + 2);
      }
      for (let y = bot; y >= top; y -= 20) ctx.lineTo(s.x0 + sway(y), y);
      ctx.closePath();
      // 壁に落ちるやわらかい影（ぼかさず2回ずらして重ねる）
      ctx.save();
      ctx.fillStyle = 'rgba(60,40,20,0.08)';
      ctx.translate(4, 2);
      ctx.fill();
      ctx.translate(4, 2);
      ctx.fill();
      ctx.restore();
      const g = ctx.createLinearGradient(s.x0, 0, s.x1, 0);
      for (let i = 0; i <= folds * 2; i++) {
        const f = i / (folds * 2);
        const l = i % 2 ? 0.0 : 1;
        g.addColorStop(f, l ? '#f7ecc8' : '#d9c48e');
      }
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      // 窓側からの透け光
      ctx.save();
      ctx.globalAlpha = 0.25;
      const g2 = ctx.createLinearGradient(0, top, 0, bot);
      g2.addColorStop(0, 'rgba(255,250,220,0.8)');
      g2.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(s.x0, top, s.x1 - s.x0, bot - top);
      ctx.restore();
      // タッセル
      ctx.fillStyle = '#c9a75a';
      ctx.fillRect(s.x0 + sway(300) - 2, 296, s.x1 - s.x0 + 4, 7);
    }
    if (Room.curtainKick[0] > 0) Room.curtainKick[0] *= 0.985;
    if (Room.curtainKick[1] > 0) Room.curtainKick[1] *= 0.985;
  };

  // ===== 日ざし =====
  let lightCanvas = null;
  Room.buildLight = function () {
    const sc = 0.5;
    const c = document.createElement('canvas');
    c.width = 1800 * sc;
    c.height = 1100 * sc;
    const x = c.getContext('2d');
    x.scale(sc, sc);
    const draw = (pts, col, blur) => {
      x.save();
      x.shadowColor = col;
      x.shadowBlur = blur * sc;
      x.shadowOffsetX = 5000 * sc;
      x.translate(-5000, 0);
      x.beginPath();
      x.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
      x.closePath();
      x.fillStyle = '#000';
      x.fill();
      x.restore();
    };
    // 床の日だまり（2枚のガラス）
    const proj = (wx, wy) => {
      // 窓の点を床へ（光は左上から）
      const f = (wy - 60) / 420;
      return [wx + 240 + (1 - f) * 380, 700 + (1 - f) * 260];
    };
    const w = L.win;
    const mid = (w.x0 + w.x1) / 2;
    for (const [a, b] of [[w.x0 + 4, mid - 9], [mid + 9, w.x1 - 4]]) {
      const p1 = proj(a, w.y1 - 10), p2 = proj(b, w.y1 - 10), p3 = proj(b, w.y0 + 10), p4 = proj(a, w.y0 + 10);
      draw([p1, p2, p3, p4], 'rgba(255,236,180,0.55)', 14);
    }
    // 光の筋（空気中）
    for (const [a, b] of [[w.x0 + 4, mid - 9], [mid + 9, w.x1 - 4]]) {
      const pts = [[a, w.y0 + 10], [b, w.y0 + 10], proj(b, w.y0 + 10), proj(a, w.y1 - 10)];
      draw(pts, 'rgba(255,240,200,0.07)', 40);
    }
    lightCanvas = c;
  };
  Room.drawLight = function (ctx, sun, t) {
    if (!lightCanvas) Room.buildLight();
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.max(0, Math.min(1, sun));
    const drift = Math.sin(t * 0.01) * 20;
    ctx.drawImage(lightCanvas, drift, 0, 1800, 1100);
    ctx.restore();
  };

  // ほこり
  const motes = [];
  for (let i = 0; i < 46; i++) motes.push({ x: rnd(400, 1300), y: rnd(80, 760), vx: rnd(-4, 4), vy: rnd(-3, 3), r: rnd(0.8, 2), ph: rnd(0, 6) });
  Room.drawMotes = function (ctx, sun, t, dt) {
    ctx.save();
    for (const m of motes) {
      m.ph += dt;
      m.x += (m.vx + Math.sin(m.ph * 0.7) * 3) * dt;
      m.y += (m.vy + Math.cos(m.ph * 0.5) * 2) * dt;
      if (m.x < 380) m.x = 1300;
      if (m.x > 1320) m.x = 400;
      if (m.y < 70) m.y = 760;
      if (m.y > 770) m.y = 80;
      // 光の筋の中だけ光る
      const f = (m.y - 60) / 640;
      const bx = 360 + f * 600;
      const inBeam = m.x > bx - 40 && m.x < bx + 560 ? 1 : 0.15;
      const a = (0.35 + 0.35 * Math.sin(m.ph * 2)) * inBeam * sun;
      if (a < 0.03) continue;
      ctx.fillStyle = 'rgba(255,250,230,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // 縦長の小さな画面：スマホを横にする動き（絵だけ）
  Room.drawRotateHint = function (ctx, vw, vh, t) {
    if (!(vh > vw * 1.15 && vw < 760)) return;
    const cx = vw / 2, cy = Math.min(vh * 0.2, 170);
    const ph = (t % 3) / 3;
    const ang = ph < 0.25 ? 0 : ph < 0.55 ? ((ph - 0.25) / 0.3) * (Math.PI / 2) : ph < 0.9 ? Math.PI / 2 : (1 - (ph - 0.9) / 0.1) * (Math.PI / 2);
    const e = ang;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(e);
    ctx.fillStyle = '#3b3b44';
    rr(ctx, -24, -42, 48, 84, 9);
    ctx.fill();
    ctx.fillStyle = '#bfe3ff';
    rr(ctx, -19, -34, 38, 66, 4);
    ctx.fill();
    ctx.fillStyle = '#f2a5b7';
    ctx.beginPath();
    ctx.arc(0, 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Room.drawVignette = function (ctx, vw, vh) {
    const g = ctx.createRadialGradient(vw / 2, vh * 0.45, Math.min(vw, vh) * 0.35, vw / 2, vh * 0.5, Math.max(vw, vh) * 0.8);
    g.addColorStop(0, 'rgba(30,15,0,0)');
    g.addColorStop(1, 'rgba(30,15,0,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);
  };
})();
