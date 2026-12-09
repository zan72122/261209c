/* 紙の動物：画用紙の形（デザイン）、紙の質感、パーツと顔の描画 */
(function () {
  'use strict';
  const G = window.G;
  const Geo = G.Geo;
  const Paper = (G.Paper = {});

  const DESIGNS = {
    rabbit: {
      id: 'rabbit',
      color: '#f2a5b7',
      edge: 'rgba(150,70,90,0.55)',
      voice: 640,
      shapes: [
        { x: 0, y: -36, rx: 41, ry: 36 },
        { x: 0, y: -85, rx: 34, ry: 30 },
        { x: -13, y: -127, rx: 10.5, ry: 27, r: -0.16 },
        { x: 13, y: -127, rx: 10.5, ry: 27, r: 0.16 },
        { x: -20, y: -5, rx: 15, ry: 7 },
        { x: 20, y: -5, rx: 15, ry: 7 },
        { x: -37, y: -45, rx: 9, ry: 13, r: 0.5 },
        { x: 37, y: -45, rx: 9, ry: 13, r: -0.5 },
      ],
      decor: [
        { x: -13, y: -126, rx: 5, ry: 18, r: -0.16, color: '#fbe4ea' },
        { x: 13, y: -126, rx: 5, ry: 18, r: 0.16, color: '#fbe4ea' },
        { x: 0, y: -31, rx: 23, ry: 21, color: '#fff5ef' },
      ],
      face: { x: 0, y: -84 },
    },
    bear: {
      id: 'bear',
      color: '#c98747',
      edge: 'rgba(90,50,20,0.55)',
      voice: 430,
      shapes: [
        { x: 0, y: -35, rx: 47, ry: 35 },
        { x: 0, y: -82, rx: 38, ry: 33 },
        { x: -28, y: -108, rx: 13, ry: 13 },
        { x: 28, y: -108, rx: 13, ry: 13 },
        { x: -24, y: -5, rx: 17, ry: 7 },
        { x: 24, y: -5, rx: 17, ry: 7 },
        { x: -42, y: -46, rx: 11, ry: 15, r: 0.45 },
        { x: 42, y: -46, rx: 11, ry: 15, r: -0.45 },
      ],
      decor: [
        { x: -28, y: -108, rx: 7, ry: 7, color: '#f1d2a2' },
        { x: 28, y: -108, rx: 7, ry: 7, color: '#f1d2a2' },
        { x: 0, y: -30, rx: 27, ry: 21, color: '#f3d9ac' },
      ],
      face: { x: 0, y: -79 },
    },
  };
  Paper.DESIGNS = DESIGNS;

  // 形を作る（なめらかに結合した楕円の輪郭）
  const SCALE = 1.22;
  Paper.build = function () {
    for (const k in DESIGNS) {
      const d = DESIGNS[k];
      d.fs = SCALE;
      for (const e of d.shapes.concat(d.decor)) {
        e.x *= SCALE;
        e.y *= SCALE;
        e.rx *= SCALE;
        e.ry *= SCALE;
      }
      d.face.x *= SCALE;
      d.face.y *= SCALE;
      const f = (x, y) => {
        let v = Infinity;
        for (const e of d.shapes) {
          const s = Geo.sdEllipse(x, y, e);
          v = v === Infinity ? s : Geo.smin(v, s, 9);
        }
        return v;
      };
      let poly = Geo.contour(f, -100, -235, 100, 25, 1.6);
      poly = Geo.simplify(poly, 0.35);
      // 底を y=0 にそろえる
      const bb = Geo.bbox(poly);
      for (const p of poly) p[1] -= bb.y1;
      for (const e of d.decor) e.y -= bb.y1;
      d.face.y -= bb.y1;
      d.poly = Geo.orient(poly);
      const pr = Geo.props(d.poly);
      const bb2 = Geo.bbox(d.poly);
      d.A0 = pr.A;
      d.H0 = bb2.y1 - bb2.y0;
      d.W0 = bb2.x1 - bb2.x0;
    }
  };

  // 画用紙のテクスチャ
  const texCache = {};
  function hexRGB(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function makeTexture(color, size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    const [r, g, b] = hexRGB(color);
    const img = x.createImageData(size, size);
    const d = img.data;
    // ゆるいムラ
    const blobs = [];
    for (let i = 0; i < 14; i++) blobs.push([Math.random() * size, Math.random() * size, 20 + Math.random() * 60, (Math.random() - 0.5) * 10]);
    for (let y = 0; y < size; y++)
      for (let xx = 0; xx < size; xx++) {
        let m = 0;
        for (const bl of blobs) {
          let dx = Math.abs(xx - bl[0]), dy = Math.abs(y - bl[1]);
          dx = Math.min(dx, size - dx);
          dy = Math.min(dy, size - dy);
          const q = (dx * dx + dy * dy) / (bl[2] * bl[2]);
          if (q < 1) m += bl[3] * (1 - q) * (1 - q);
        }
        const n = (Math.random() - 0.5) * 14 + m;
        const i = (y * size + xx) * 4;
        d[i] = Math.max(0, Math.min(255, r + n));
        d[i + 1] = Math.max(0, Math.min(255, g + n));
        d[i + 2] = Math.max(0, Math.min(255, b + n * 0.9));
        d[i + 3] = 255;
      }
    x.putImageData(img, 0, 0);
    // 繊維
    for (let i = 0; i < 260; i++) {
      const px = Math.random() * size, py = Math.random() * size;
      const a = Math.random() * Math.PI;
      const L = 3 + Math.random() * 9;
      x.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.07)';
      x.lineWidth = 0.6 + Math.random() * 0.6;
      x.beginPath();
      for (let ox = -size; ox <= size; ox += size)
        for (let oy = -size; oy <= size; oy += size) {
          x.moveTo(px + ox, py + oy);
          x.quadraticCurveTo(px + ox + Math.cos(a) * L * 0.5 + 1, py + oy + Math.sin(a) * L * 0.5 + 1, px + ox + Math.cos(a) * L, py + oy + Math.sin(a) * L);
        }
      x.stroke();
    }
    return c;
  }
  Paper.pattern = function (ctx, color) {
    let e = texCache[color];
    if (!e) {
      e = texCache[color] = { canvas: makeTexture(color, 256), pat: null, k: 0 };
    }
    if (!e.pat) e.pat = ctx.createPattern(e.canvas, 'repeat');
    const k = G.view.k;
    if (e.k !== k && e.pat.setTransform) {
      e.pat.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0]));
      e.k = k;
    }
    return e.pat;
  };

  function polyPath(ctx, poly) {
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
  }
  Paper.polyPath = polyPath;

  // パーツを描く（ctx はボディ座標になっている前提）
  Paper.drawPart = function (ctx, body, part, opt) {
    const d = part.paper;
    const k = G.view.k;
    ctx.save();
    ctx.translate(part.xf.x, part.xf.y);
    ctx.rotate(part.xf.a);
    if (opt && opt.lift) ctx.translate(0, -opt.lift);
    const sh = opt && opt.shadow != null ? opt.shadow : 1;
    if (opt && opt.cheapShadow) {
      // 紙くず：ぼかさない軽い影
      const wa = body.a + part.xf.a;
      const c = Math.cos(-wa), s = Math.sin(-wa);
      ctx.save();
      ctx.translate(c * 4 - s * 3, s * 4 + c * 3);
      polyPath(ctx, part.poly);
      ctx.fillStyle = 'rgba(70,40,20,0.16)';
      ctx.fill();
      ctx.restore();
    }
    polyPath(ctx, part.poly);
    if (sh > 0 && !(opt && opt.cheapShadow)) {
      ctx.shadowColor = 'rgba(70,40,20,' + (0.3 * sh).toFixed(3) + ')';
      ctx.shadowBlur = 9 * k;
      ctx.shadowOffsetX = 6 * k * sh;
      ctx.shadowOffsetY = 4 * k * sh;
    }
    ctx.fillStyle = Paper.pattern(ctx, d.color);
    ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.save();
    ctx.clip();
    // 貼りつけた紙（耳の内側・おなか）
    for (const e of d.decor) {
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.r) ctx.rotate(e.r);
      ctx.beginPath();
      ctx.ellipse(0.7, 1.1, e.rx + 0.4, e.ry + 0.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(60,30,10,0.16)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, e.rx, e.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = Paper.pattern(ctx, e.color);
      ctx.fill();
      ctx.restore();
    }
    // 光のあたり方（窓は左上）
    const wa = body.a + part.xf.a;
    const lx = -0.45, ly = -0.9;
    const c = Math.cos(-wa), s = Math.sin(-wa);
    const dx = c * lx - s * ly, dy = s * lx + c * ly;
    const bb = part._bb || (part._bb = Geo.bbox(part.poly));
    const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
    const R = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) * 0.6;
    const gr = ctx.createLinearGradient(cx + dx * R, cy + dy * R, cx - dx * R, cy - dy * R);
    gr.addColorStop(0, 'rgba(255,250,235,0.22)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(60,30,10,0.13)');
    ctx.fillStyle = gr;
    ctx.fillRect(bb.x0 - 5, bb.y0 - 5, bb.x1 - bb.x0 + 10, bb.y1 - bb.y0 + 10);
    // 切っている途中の切れ目
    if (part.slit && part.slit.length > 1) {
      ctx.beginPath();
      ctx.moveTo(part.slit[0][0], part.slit[0][1]);
      for (let i = 1; i < part.slit.length; i++) ctx.lineTo(part.slit[i][0], part.slit[i][1]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(50,25,15,0.65)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 0.8;
      ctx.translate(0.9, 0.9);
      ctx.stroke();
    }
    if (part.slitFade && part.slitFade.a > 0) {
      const sf = part.slitFade;
      ctx.beginPath();
      ctx.moveTo(sf.pts[0][0], sf.pts[0][1]);
      for (let i = 1; i < sf.pts.length; i++) ctx.lineTo(sf.pts[i][0], sf.pts[i][1]);
      ctx.strokeStyle = 'rgba(50,25,15,' + (0.6 * sf.a).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    // 紙のふち
    polyPath(ctx, part.poly);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = d.edge;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // 顔
    if (part.face && !(opt && opt.noFace)) {
      Paper.drawFace(ctx, d.id, part.face, opt || {});
    }
    ctx.restore();
  };

  const INK = '#2a201c';
  function crayonLine(ctx, w) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = w;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  Paper.drawFace = function (ctx, kind, face, opt) {
    const expr = opt.expr || 'normal';
    const look = opt.look || [0, 0];
    ctx.save();
    ctx.translate(face.x, face.y);
    ctx.scale(face.s, face.s);
    if (opt.faceTilt) ctx.rotate(opt.faceTilt);
    const k = G.view.k;
    // ほっぺ
    for (const sx of [-1, 1]) {
      const gx = sx * (kind === 'bear' ? 22 : 21), gy = kind === 'bear' ? 6 : 6;
      const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 8);
      const blush = expr === 'laugh' || expr === 'happy' ? 0.75 : 0.5;
      rg.addColorStop(0, 'rgba(240,90,110,' + blush + ')');
      rg.addColorStop(1, 'rgba(240,90,110,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(gx, gy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === 'bear') {
      ctx.beginPath();
      ctx.ellipse(0.7, 8.1, 15.4, 11.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(60,30,10,0.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 7, 15, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = Paper.pattern(ctx, '#f3d9ac');
      ctx.fill();
    }
    // 目
    const ex = kind === 'bear' ? 13 : 12, ey = kind === 'bear' ? -5 : -4;
    for (const sx of [-1, 1]) {
      const x = sx * ex, y = ey;
      ctx.beginPath();
      if (expr === 'laugh' || expr === 'happy') {
        ctx.moveTo(x - 4.5, y + 1.5);
        ctx.quadraticCurveTo(x, y - 5, x + 4.5, y + 1.5);
        crayonLine(ctx, 2.2);
      } else if (expr === 'blink') {
        ctx.moveTo(x - 4.2, y);
        ctx.quadraticCurveTo(x, y + 3, x + 4.2, y);
        crayonLine(ctx, 2);
      } else {
        const big = expr === 'wow' ? 1.3 : 1;
        ctx.ellipse(x + look[0] * 1.4, y + look[1] * 1.4, 3.6 * big, 4.7 * big, 0, 0, Math.PI * 2);
        ctx.fillStyle = INK;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + look[0] * 1.4 - 1.2, y + look[1] * 1.4 - 1.8, 1.25 * big, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fill();
      }
    }
    // 鼻と口
    if (kind === 'bear') {
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 5, 3.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#3b2418';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-1.4, 1.4, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-3, 1.2);
      ctx.lineTo(3, 1.2);
      ctx.lineTo(0, 4.4);
      ctx.closePath();
      ctx.fillStyle = '#d0506e';
      ctx.fill();
    }
    const my = kind === 'bear' ? 6.5 : 5;
    if (expr === 'laugh') {
      ctx.beginPath();
      ctx.moveTo(-6, my + 1);
      ctx.quadraticCurveTo(0, my + 13, 6, my + 1);
      ctx.closePath();
      ctx.fillStyle = '#7a2a2e';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, my + 6.5, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e57b86';
      ctx.fill();
    } else if (expr === 'wow') {
      ctx.beginPath();
      ctx.ellipse(0, my + 4, 3, 3.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7a2a2e';
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, my - 1);
      ctx.lineTo(0, my + 1);
      ctx.moveTo(-5.5, my + 0.5);
      ctx.quadraticCurveTo(-2.7, my + 4.2, 0, my + 1);
      ctx.quadraticCurveTo(2.7, my + 4.2, 5.5, my + 0.5);
      crayonLine(ctx, 1.6);
    }
    ctx.restore();
  };

  // 顔の置き場所を探しなおす
  Paper.fitFace = function (part) {
    if (!part.face) return;
    const f = part.face;
    const fs = part.paper.fs || 1;
    const R = 27 * fs;
    const c0 = Geo.inside(part.poly, f.hx, f.hy) ? Geo.distBoundary(part.poly, f.hx, f.hy) : 0;
    if (c0 >= R) {
      f.tx = f.hx;
      f.ty = f.hy;
      f.ts = fs;
      return;
    }
    const sp = Geo.bestSpot(part.poly, [f.hx, f.hy], 0.12);
    f.tx = sp.x;
    f.ty = sp.y;
    f.ts = fs * Math.max(0.42, Math.min(1, sp.c / R));
  };
})();
