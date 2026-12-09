'use strict';
// ---------- painted animals (parts in a 1024x1024 sheet per animal) ----------
// cells: 0 body (0,0,512,512), 1 head open (512,0), 2 head closed (0,512), small 256 cells: 3 (512,512) 4 (768,512) 5 (512,768) 6 (768,768)
const CELL = { body: [0, 0, 512, 512], head: [512, 0, 512, 512], headC: [0, 512, 512, 512], s0: [512, 512, 256, 256], s1: [768, 512, 256, 256], s2: [512, 768, 256, 256], s3: [768, 768, 256, 256] };
const cellUV = (r) => [r[0] / 1024, 1 - (r[1] + r[3]) / 1024, (r[0] + r[2]) / 1024, 1 - r[1] / 1024];

const AP = { // animal painter helpers
  rng: mulberry32(1234),
  part(w, h, fn) { const c = mkCanvas(w, h), x = c.getContext('2d'); fn(x, w, h); return c; },
  // fur: strokes inside path, pointing along dir(px,py) with colour col(px,py) -> [h,s,l]
  fur(x, path, o) {
    const r = AP.rng;
    const bb = o.bb; // [x0,y0,x1,y1]
    let made = 0, tries = 0;
    x.lineCap = 'round';
    while (made < o.n && tries < o.n * 6) {
      tries++;
      const px = bb[0] + r() * (bb[2] - bb[0]), py = bb[1] + r() * (bb[3] - bb[1]);
      if (!x.isPointInPath(path, px, py)) continue;
      made++;
      const a = o.dir(px, py) + (r() - 0.5) * (o.spread || 0.5);
      const L = o.len * (0.55 + r() * 0.8);
      const c = o.col(px, py);
      const l = c[2] + (r() - 0.5) * (o.lvar || 12);
      x.strokeStyle = `hsla(${c[0] + (r() - 0.5) * 6},${c[1]}%,${l}%,${o.alpha || (0.35 + r() * 0.4)})`;
      x.lineWidth = (o.width || 1.6) * (0.6 + r() * 0.8);
      const ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L;
      const bend = (r() - 0.5) * L * 0.4;
      x.beginPath(); x.moveTo(px, py);
      x.quadraticCurveTo((px + ex) / 2 - Math.sin(a) * bend, (py + ey) / 2 + Math.cos(a) * bend, ex, ey); x.stroke();
    }
  },
  // volume shading only where something is drawn
  shade(x, w, h, lx, ly, rad, darkAmt = 0.35, lightAmt = 0.18) {
    x.save(); x.globalCompositeOperation = 'source-atop';
    const g = x.createRadialGradient(lx, ly, 0, lx, ly, rad);
    g.addColorStop(0, `rgba(255,250,240,${lightAmt})`); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(40,25,15,${darkAmt})`);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.restore();
  },
  ell(cx, cy, rx, ry, rot = 0) { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); return p; },
  out(cx, cy) { return (px, py) => Math.atan2(py - cy, px - cx); },
  // glossy animal eye
  eye(x, cx, cy, rx, ry, iris, pupil, opt = {}) {
    x.save();
    x.fillStyle = opt.rim || 'rgba(30,18,10,0.85)';
    x.beginPath(); x.ellipse(cx, cy, rx * 1.12, ry * 1.12, opt.rot || 0, 0, Math.PI * 2); x.fill();
    const g = x.createRadialGradient(cx, cy + ry * 0.45, 0, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, iris[0]); g.addColorStop(0.7, iris[1]); g.addColorStop(1, iris[2] || iris[1]);
    x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, rx, ry, opt.rot || 0, 0, Math.PI * 2); x.fill();
    if (pupil) {
      x.fillStyle = pupil.col || '#0b0806';
      x.beginPath(); x.ellipse(cx + (pupil.dx || 0), cy + (pupil.dy || 0), pupil.rx, pupil.ry, 0, 0, Math.PI * 2); x.fill();
    }
    // top lid shadow
    x.save(); x.beginPath(); x.ellipse(cx, cy, rx, ry, opt.rot || 0, 0, Math.PI * 2); x.clip();
    const sg = x.createLinearGradient(0, cy - ry, 0, cy); sg.addColorStop(0, 'rgba(0,0,0,0.45)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = sg; x.fillRect(cx - rx, cy - ry, rx * 2, ry);
    x.restore();
    // highlights
    x.fillStyle = 'rgba(255,255,255,0.95)';
    x.beginPath(); x.ellipse(cx - rx * 0.32, cy - ry * 0.38, rx * 0.26, ry * 0.24, -0.4, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.55)';
    x.beginPath(); x.ellipse(cx + rx * 0.35, cy + ry * 0.38, rx * 0.11, ry * 0.1, 0, 0, Math.PI * 2); x.fill();
    x.restore();
  },
  closedEye(x, cx, cy, rx, col = 'rgba(35,22,14,0.9)', w = 4) {
    x.save(); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(cx - rx, cy + 2); x.quadraticCurveTo(cx, cy - rx * 0.75, cx + rx, cy + 2); x.stroke();
    x.restore();
  },
  whiskers(x, cx, cy, side, n, len, col) {
    x.save(); x.strokeStyle = col; x.lineWidth = 1.4; x.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 0.16;
      x.beginPath(); x.moveTo(cx, cy + i * 5);
      x.quadraticCurveTo(cx + side * len * 0.5, cy + i * 5 + Math.sin(a) * len * 0.3 - 4, cx + side * len, cy + i * 5 + Math.sin(a) * len * 0.8 + 6); x.stroke();
    }
    x.restore();
  },
};

const ANIMAL_DEFS = {};

// ===== Shiba inu =====
ANIMAL_DEFS.shiba = {
  S: 0.78, // meters per 512 px cell
  paint(x) {
    const orange = [27, 62, 52], cream = [36, 50, 92];
    const body = AP.part(512, 512, (c, w, h) => {
      // haunches
      const hp = new Path2D(); hp.ellipse(256, 430, 170, 95, 0, 0, Math.PI * 2);
      c.fillStyle = 'hsl(26,60%,48%)'; c.fill(hp);
      AP.fur(c, hp, { bb: [80, 330, 432, 530], n: 2600, len: 16, width: 2, dir: AP.out(256, 470), col: () => orange });
      // torso
      const tp = new Path2D(); tp.moveTo(150, 512); tp.bezierCurveTo(140, 380, 170, 250, 256, 230); tp.bezierCurveTo(342, 250, 372, 380, 362, 512); tp.closePath();
      c.fillStyle = 'hsl(27,62%,52%)'; c.fill(tp);
      AP.fur(c, tp, { bb: [130, 220, 380, 512], n: 3200, len: 18, width: 2, dir: (px, py) => Math.PI / 2 + (px - 256) * 0.004, col: () => orange });
      // white chest bib
      const bp = new Path2D(); bp.moveTo(200, 500); bp.bezierCurveTo(185, 380, 205, 270, 256, 250); bp.bezierCurveTo(307, 270, 327, 380, 312, 500); bp.closePath();
      c.fillStyle = 'hsl(38,45%,90%)'; c.fill(bp);
      AP.fur(c, bp, { bb: [180, 240, 330, 510], n: 2600, len: 17, width: 1.8, dir: (px, py) => Math.PI / 2 + (px - 256) * 0.006, col: () => cream, lvar: 8 });
      // front legs
      for (const lx of [214, 298]) {
        const lp = new Path2D(); lp.moveTo(lx - 26, 505); lp.bezierCurveTo(lx - 30, 430, lx - 24, 370, lx - 18, 340); lp.lineTo(lx + 18, 340); lp.bezierCurveTo(lx + 24, 370, lx + 30, 430, lx + 26, 505); lp.closePath();
        c.fillStyle = 'hsl(38,40%,88%)'; c.fill(lp);
        AP.fur(c, lp, { bb: [lx - 32, 335, lx + 32, 510], n: 800, len: 10, width: 1.5, dir: () => Math.PI / 2, col: () => cream, lvar: 10 });
        // paw
        c.fillStyle = 'hsl(38,35%,86%)'; c.beginPath(); c.ellipse(lx, 498, 31, 15, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(120,90,60,0.4)'; c.lineWidth = 2;
        for (const t of [-10, 0, 10]) { c.beginPath(); c.moveTo(lx + t, 492); c.lineTo(lx + t, 508); c.stroke(); }
      }
      AP.shade(c, w, h, 210, 280, 330, 0.38, 0.12);
    });
    const head = (closed) => AP.part(512, 512, (c, w, h) => {
      // ears
      for (const s of [-1, 1]) {
        const ep = new Path2D(); ep.moveTo(256 + s * 60, 190); ep.quadraticCurveTo(256 + s * 120, 60, 256 + s * 138, 62); ep.quadraticCurveTo(256 + s * 170, 120, 256 + s * 165, 225); ep.closePath();
        c.fillStyle = 'hsl(25,62%,47%)'; c.fill(ep);
        AP.fur(c, ep, { bb: [256 + Math.min(s * 60, s * 175), 55, 256 + Math.max(s * 60, s * 175), 230], n: 700, len: 9, width: 1.6, dir: () => -Math.PI / 2 + s * 0.3, col: () => [25, 60, 46] });
        const ip = new Path2D(); ip.moveTo(256 + s * 85, 195); ip.quadraticCurveTo(256 + s * 125, 95, 256 + s * 137, 92); ip.quadraticCurveTo(256 + s * 152, 140, 256 + s * 148, 210); ip.closePath();
        c.fillStyle = 'hsl(30,45%,80%)'; c.fill(ip);
        AP.fur(c, ip, { bb: [256 + Math.min(s * 85, s * 155), 90, 256 + Math.max(s * 85, s * 155), 215], n: 300, len: 12, width: 1.3, dir: () => -Math.PI / 2 - s * 0.6, col: () => [34, 45, 88] });
      }
      // skull
      const hp = new Path2D(); hp.ellipse(256, 272, 150, 128, 0, 0, Math.PI * 2);
      c.fillStyle = 'hsl(27,62%,52%)'; c.fill(hp);
      AP.fur(c, hp, { bb: [100, 140, 412, 410], n: 4200, len: 13, width: 1.8, dir: AP.out(256, 300), col: (px, py) => [27, 62, 54 - (py - 200) * 0.02] });
      // white cheeks + muzzle (urajiro)
      const mp = new Path2D();
      mp.moveTo(130, 300); mp.bezierCurveTo(150, 260, 200, 255, 230, 275); mp.quadraticCurveTo(256, 268, 282, 275);
      mp.bezierCurveTo(312, 255, 362, 260, 382, 300); mp.bezierCurveTo(380, 380, 320, 400, 256, 402); mp.bezierCurveTo(192, 400, 132, 380, 130, 300); mp.closePath();
      c.fillStyle = 'hsl(38,45%,91%)'; c.fill(mp);
      AP.fur(c, mp, { bb: [125, 250, 390, 410], n: 2600, len: 11, width: 1.5, dir: AP.out(256, 300), col: () => cream, lvar: 7 });
      // muzzle bump
      const zp = AP.ell(256, 330, 62, 48);
      c.fillStyle = 'hsl(38,40%,93%)'; c.fill(zp);
      AP.fur(c, zp, { bb: [190, 280, 320, 380], n: 700, len: 7, width: 1.2, dir: AP.out(256, 312), col: () => [36, 40, 92], lvar: 6 });
      // eyebrow spots
      for (const s of [-1, 1]) { c.fillStyle = 'hsla(38,50%,88%,0.85)'; c.beginPath(); c.ellipse(256 + s * 52, 222, 15, 9, s * 0.2, 0, Math.PI * 2); c.fill(); }
      AP.shade(c, w, h, 215, 210, 260, 0.30, 0.16);
      // eyes
      if (!closed) {
        for (const s of [-1, 1]) AP.eye(c, 256 + s * 54, 258, 19, 16, ['#5a3418', '#2a160a', '#1a0d06'], { rx: 10, ry: 10, dx: 0, dy: 1 }, { rot: s * 0.18 });
      } else {
        for (const s of [-1, 1]) AP.closedEye(c, 256 + s * 54, 262, 19, 'rgba(40,22,12,0.9)', 4.5);
      }
      // nose
      const ng = c.createRadialGradient(248, 300, 2, 256, 308, 30); ng.addColorStop(0, '#5a5550'); ng.addColorStop(0.4, '#1d1a18'); ng.addColorStop(1, '#0d0b0a');
      c.fillStyle = ng; c.beginPath(); c.moveTo(226, 298); c.quadraticCurveTo(256, 286, 286, 298); c.quadraticCurveTo(284, 322, 256, 328); c.quadraticCurveTo(228, 322, 226, 298); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(246, 297, 8, 4, -0.2, 0, Math.PI * 2); c.fill();
      // mouth
      c.strokeStyle = 'rgba(40,25,18,0.85)'; c.lineWidth = 3.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(256, 328); c.lineTo(256, 345); c.stroke();
      c.beginPath(); c.moveTo(222, 346); c.quadraticCurveTo(240, 362, 256, 345); c.quadraticCurveTo(272, 362, 290, 346); c.stroke();
      if (closed) { c.fillStyle = '#e57b86'; c.beginPath(); c.moveTo(242, 352); c.quadraticCurveTo(256, 392, 270, 352); c.closePath(); c.fill(); }
    });
    const tail = AP.part(256, 256, (c, w, h) => {
      const tp = new Path2D(); tp.arc(128, 128, 88, 0, Math.PI * 2); tp.arc(128, 128, 40, 0, Math.PI * 2, true);
      c.fillStyle = 'hsl(27,60%,50%)'; c.fill(tp, 'evenodd');
      AP.fur(c, tp, { bb: [30, 30, 226, 226], n: 2000, len: 14, width: 1.8, dir: (px, py) => Math.atan2(py - 128, px - 128) + Math.PI / 2, col: (px, py) => (py > 150 ? cream : orange) });
      AP.shade(c, w, h, 100, 80, 160, 0.3, 0.15);
    });
    return { body, head: head(false), headC: head(true), s0: tail };
  },
  parts: [
    { cell: 's0', size: 0.39, at: [0.2, 0.3], pivot: [0.2, 0.3], anim: 'wag' },
    { cell: 'body', size: 0.78, at: [0, 0.39], pivot: [0, 0] },
    { cell: 'head', size: 0.78, at: [0, 0.505], pivot: [0, -0.06], anim: 'head' },
  ],
  voice: 'dog',
};

// ===== Cat (grey tabby) =====
ANIMAL_DEFS.cat = {
  S: 0.56,
  paint(x) {
    const grey = [30, 8, 58], white = [40, 10, 93];
    const stripes = (c, path, bb, cx, cy, n, horizontal) => {
      c.save(); c.clip(path);
      c.strokeStyle = 'rgba(55,50,45,0.55)'; c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        c.lineWidth = 7 + AP.rng() * 6;
        c.beginPath();
        if (horizontal) { const y = bb[1] + (i + 0.5) / n * (bb[3] - bb[1]); c.moveTo(bb[0], y + 10); c.quadraticCurveTo(cx, y - 18, bb[2], y + 10); }
        else { const xx = bb[0] + (i + 0.5) / n * (bb[2] - bb[0]); c.moveTo(xx, bb[1]); c.quadraticCurveTo(xx + (xx - cx) * 0.3, cy, xx + (xx - cx) * 0.1, bb[3]); }
        c.stroke();
      }
      c.restore();
    };
    const body = AP.part(512, 512, (c, w, h) => {
      const tp = new Path2D(); tp.moveTo(150, 505); tp.bezierCurveTo(130, 380, 175, 230, 256, 215); tp.bezierCurveTo(337, 230, 382, 380, 362, 505); tp.closePath();
      c.fillStyle = 'hsl(30,7%,56%)'; c.fill(tp);
      stripes(c, tp, [130, 230, 382, 505], 256, 380, 6, true);
      AP.fur(c, tp, { bb: [125, 210, 390, 510], n: 4200, len: 12, width: 1.6, dir: (px, py) => Math.PI / 2 + (px - 256) * 0.005, col: () => grey, alpha: 0.45 });
      const bp = new Path2D(); bp.moveTo(210, 480); bp.bezierCurveTo(200, 360, 220, 260, 256, 245); bp.bezierCurveTo(292, 260, 312, 360, 302, 480); bp.closePath();
      c.fillStyle = 'hsl(40,10%,92%)'; c.fill(bp);
      AP.fur(c, bp, { bb: [195, 240, 320, 490], n: 1800, len: 11, width: 1.4, dir: () => Math.PI / 2, col: () => white, lvar: 6 });
      for (const lx of [222, 290]) {
        const lp = new Path2D(); lp.moveTo(lx - 20, 505); lp.lineTo(lx - 15, 350); lp.lineTo(lx + 15, 350); lp.lineTo(lx + 20, 505); lp.closePath();
        c.fillStyle = 'hsl(40,10%,90%)'; c.fill(lp);
        AP.fur(c, lp, { bb: [lx - 22, 345, lx + 22, 508], n: 500, len: 8, width: 1.2, dir: () => Math.PI / 2, col: () => white, lvar: 6 });
        c.fillStyle = 'hsl(40,10%,93%)'; c.beginPath(); c.ellipse(lx, 500, 24, 12, 0, 0, Math.PI * 2); c.fill();
      }
      // tail wrapped around the paws
      c.strokeStyle = 'hsl(30,8%,48%)'; c.lineWidth = 34; c.lineCap = 'round';
      c.beginPath(); c.moveTo(355, 470); c.quadraticCurveTo(330, 525, 230, 508); c.stroke();
      c.strokeStyle = 'rgba(50,45,40,0.6)'; c.lineWidth = 8;
      for (const t of [0.25, 0.5, 0.75]) { const px = lerp(350, 240, t), py = lerp(480, 510, t) + Math.sin(t * Math.PI) * 18; c.beginPath(); c.moveTo(px, py - 16); c.lineTo(px - 4, py + 16); c.stroke(); }
      AP.shade(c, w, h, 210, 260, 320, 0.40, 0.12);
    });
    const head = (closed) => AP.part(512, 512, (c, w, h) => {
      for (const s of [-1, 1]) {
        const ep = new Path2D(); ep.moveTo(256 + s * 50, 175); ep.lineTo(256 + s * 125, 60); ep.quadraticCurveTo(256 + s * 150, 120, 256 + s * 148, 225); ep.closePath();
        c.fillStyle = 'hsl(30,8%,52%)'; c.fill(ep);
        AP.fur(c, ep, { bb: [256 + Math.min(s * 45, s * 155), 55, 256 + Math.max(s * 45, s * 155), 230], n: 600, len: 8, width: 1.4, dir: () => -Math.PI / 2, col: () => grey });
        const ip = new Path2D(); ip.moveTo(256 + s * 75, 180); ip.lineTo(256 + s * 122, 92); ip.quadraticCurveTo(256 + s * 135, 140, 256 + s * 132, 205); ip.closePath();
        c.fillStyle = 'hsl(350,45%,78%)'; c.fill(ip);
        AP.fur(c, ip, { bb: [256 + Math.min(s * 75, s * 140), 90, 256 + Math.max(s * 75, s * 140), 210], n: 200, len: 14, width: 1.1, dir: () => -Math.PI / 2 - s * 0.7, col: () => [40, 10, 92], alpha: 0.7 });
      }
      const hp = new Path2D(); hp.ellipse(256, 270, 140, 118, 0, 0, Math.PI * 2);
      c.fillStyle = 'hsl(30,8%,57%)'; c.fill(hp);
      // forehead stripes (vertical) and cheek stripes
      c.save(); c.clip(hp);
      c.strokeStyle = 'rgba(50,45,40,0.6)'; c.lineCap = 'round';
      for (const dx of [-36, -12, 12, 36]) { c.lineWidth = 8; c.beginPath(); c.moveTo(256 + dx * 1.2, 160); c.quadraticCurveTo(256 + dx, 190, 256 + dx * 0.8, 220); c.stroke(); }
      for (const s of [-1, 1]) for (const dy of [0, 22]) { c.lineWidth = 7; c.beginPath(); c.moveTo(256 + s * 135, 270 + dy); c.quadraticCurveTo(256 + s * 110, 265 + dy, 256 + s * 92, 280 + dy); c.stroke(); }
      c.restore();
      AP.fur(c, hp, { bb: [110, 145, 402, 395], n: 3800, len: 10, width: 1.4, dir: AP.out(256, 300), col: () => grey, alpha: 0.4 });
      // white muzzle & chin
      const mp = new Path2D(); mp.ellipse(256, 330, 78, 56, 0, 0, Math.PI * 2);
      c.fillStyle = 'hsl(40,10%,93%)'; c.fill(mp);
      AP.fur(c, mp, { bb: [175, 270, 340, 390], n: 900, len: 8, width: 1.2, dir: AP.out(256, 310), col: () => white, lvar: 5 });
      AP.shade(c, w, h, 210, 210, 250, 0.30, 0.16);
      if (!closed) {
        for (const s of [-1, 1]) AP.eye(c, 256 + s * 56, 262, 27, 25, ['#d8d26a', '#8cab3c', '#5e7d24'], { rx: 15, ry: 21 }, { rot: s * 0.12 });
      } else {
        for (const s of [-1, 1]) AP.closedEye(c, 256 + s * 56, 266, 24, 'rgba(45,40,35,0.95)', 4.5);
      }
      // nose
      c.fillStyle = '#d9838f'; c.beginPath(); c.moveTo(240, 304); c.quadraticCurveTo(256, 298, 272, 304); c.quadraticCurveTo(264, 318, 256, 320); c.quadraticCurveTo(248, 318, 240, 304); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(251, 305, 5, 2.5, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(70,50,45,0.85)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(256, 320); c.lineTo(256, 332); c.stroke();
      c.beginPath(); c.moveTo(234, 334); c.quadraticCurveTo(246, 344, 256, 332); c.quadraticCurveTo(266, 344, 278, 334); c.stroke();
      AP.whiskers(c, 212, 330, -1, 3, 110, 'rgba(255,255,255,0.85)');
      AP.whiskers(c, 300, 330, 1, 3, 110, 'rgba(255,255,255,0.85)');
    });
    const tail = AP.part(256, 256, (c, w, h) => {
      c.strokeStyle = 'hsl(30,8%,50%)'; c.lineWidth = 30; c.lineCap = 'round';
      c.beginPath(); c.moveTo(60, 240); c.bezierCurveTo(60, 150, 170, 140, 175, 40); c.stroke();
      c.strokeStyle = 'rgba(50,45,40,0.65)'; c.lineWidth = 9;
      for (let t = 0.15; t < 0.95; t += 0.18) {
        const p = [Math.pow(1 - t, 3) * 60 + 3 * Math.pow(1 - t, 2) * t * 60 + 3 * (1 - t) * t * t * 170 + t * t * t * 175, Math.pow(1 - t, 3) * 240 + 3 * Math.pow(1 - t, 2) * t * 150 + 3 * (1 - t) * t * t * 140 + t * t * t * 40];
        c.beginPath(); c.moveTo(p[0] - 14, p[1] - 4); c.lineTo(p[0] + 14, p[1] + 4); c.stroke();
      }
      AP.shade(c, w, h, 90, 80, 200, 0.3, 0.1);
    });
    return { body, head: head(false), headC: head(true), s0: tail };
  },
  parts: [
    { cell: 's0', size: 0.28, at: [0.13, 0.16], pivot: [-0.1, -0.14], anim: 'swish' },
    { cell: 'body', size: 0.56, at: [0, 0.28], pivot: [0, 0] },
    { cell: 'head', size: 0.56, at: [0, 0.36], pivot: [0, -0.04], anim: 'head' },
  ],
  voice: 'cat',
};

// ===== Rabbit (white) =====
ANIMAL_DEFS.rabbit = {
  S: 0.5,
  paint(x) {
    const white = [40, 12, 94];
    const body = AP.part(512, 512, (c, w, h) => {
      const bp = new Path2D(); bp.ellipse(256, 410, 175, 110, 0, 0, Math.PI * 2);
      c.fillStyle = 'hsl(40,12%,92%)'; c.fill(bp);
      AP.fur(c, bp, { bb: [70, 290, 440, 525], n: 4200, len: 11, width: 1.5, dir: AP.out(256, 450), col: () => white, lvar: 8 });
      for (const lx of [222, 290]) { const fp = AP.ell(lx, 488, 26, 18); c.fillStyle = 'hsl(40,12%,95%)'; c.fill(fp); AP.fur(c, fp, { bb: [lx - 28, 468, lx + 28, 508], n: 200, len: 6, width: 1, dir: () => Math.PI / 2, col: () => white, lvar: 5 }); }
      AP.shade(c, w, h, 200, 330, 290, 0.40, 0.10);
    });
    const head = (closed) => AP.part(512, 512, (c, w, h) => {
      const hp = new Path2D(); hp.ellipse(256, 300, 132, 112, 0, 0, Math.PI * 2);
      c.fillStyle = 'hsl(40,12%,93%)'; c.fill(hp);
      // cheek puffs
      for (const s of [-1, 1]) { const cp = AP.ell(256 + s * 70, 345, 70, 52); c.fill(cp); }
      AP.fur(c, hp, { bb: [120, 185, 392, 415], n: 3400, len: 9, width: 1.3, dir: AP.out(256, 320), col: () => white, lvar: 7 });
      for (const s of [-1, 1]) AP.fur(c, AP.ell(256 + s * 70, 345, 70, 52), { bb: [256 + s * 70 - 72, 290, 256 + s * 70 + 72, 400], n: 700, len: 9, width: 1.3, dir: AP.out(256 + s * 70, 345), col: () => white, lvar: 7 });
      AP.shade(c, w, h, 215, 240, 250, 0.32, 0.12);
      if (!closed) for (const s of [-1, 1]) AP.eye(c, 256 + s * 70, 290, 20, 22, ['#4a2a1c', '#1d0f08', '#120804'], { rx: 12, ry: 13 }, { rot: 0 });
      else for (const s of [-1, 1]) AP.closedEye(c, 256 + s * 70, 294, 19, 'rgba(60,45,40,0.9)', 4);
      // nose & mouth
      c.fillStyle = '#e79aa6'; c.beginPath(); c.moveTo(244, 330); c.quadraticCurveTo(256, 324, 268, 330); c.quadraticCurveTo(262, 342, 256, 344); c.quadraticCurveTo(250, 342, 244, 330); c.fill();
      c.strokeStyle = 'rgba(150,100,100,0.8)'; c.lineWidth = 2.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(256, 344); c.lineTo(256, 356); c.stroke();
      c.beginPath(); c.moveTo(240, 360); c.quadraticCurveTo(250, 366, 256, 356); c.quadraticCurveTo(262, 366, 272, 360); c.stroke();
      AP.whiskers(c, 205, 352, -1, 3, 80, 'rgba(200,190,180,0.7)');
      AP.whiskers(c, 307, 352, 1, 3, 80, 'rgba(200,190,180,0.7)');
    });
    const ear = (s) => AP.part(256, 256, (c, w, h) => {
      const ep = new Path2D(); ep.ellipse(128, 128, 42, 122, s * 0.05, 0, Math.PI * 2);
      c.fillStyle = 'hsl(40,12%,92%)'; c.fill(ep);
      AP.fur(c, ep, { bb: [80, 4, 176, 252], n: 1200, len: 8, width: 1.2, dir: () => -Math.PI / 2, col: () => white, lvar: 7 });
      const ip = new Path2D(); ip.ellipse(128, 120, 22, 96, s * 0.05, 0, Math.PI * 2);
      const g = c.createLinearGradient(0, 30, 0, 230); g.addColorStop(0, 'hsl(350,60%,84%)'); g.addColorStop(1, 'hsl(350,50%,74%)');
      c.fillStyle = g; c.fill(ip);
      AP.fur(c, ip, { bb: [100, 20, 156, 220], n: 200, len: 6, width: 0.9, dir: () => -Math.PI / 2, col: () => [350, 40, 88], alpha: 0.4 });
      AP.shade(c, w, h, 100, 60, 200, 0.25, 0.1);
    });
    return { body, head: head(false), headC: head(true), s0: ear(-1), s1: ear(1) };
  },
  parts: [
    { cell: 'body', size: 0.5, at: [0, 0.25], pivot: [0, 0] },
    { cell: 's0', size: 0.25, at: [-0.05, 0.47], pivot: [0, -0.11], anim: 'earL', parent: 2 },
    { cell: 's1', size: 0.25, at: [0.05, 0.47], pivot: [0, -0.11], anim: 'earR', parent: 2 },
    { cell: 'head', size: 0.5, at: [0, 0.27], pivot: [0, -0.03], anim: 'head' },
  ],
  voice: 'rabbit',
};

// ===== Sheep =====
ANIMAL_DEFS.sheep = {
  S: 0.95,
  paint(x) {
    const wool = (c, path, bb, n, rad, base) => {
      c.fillStyle = `hsl(${base[0]},${base[1]}%,${base[2] - 6}%)`; c.fill(path);
      const r = AP.rng;
      for (let i = 0; i < n; i++) {
        const px = bb[0] + r() * (bb[2] - bb[0]), py = bb[1] + r() * (bb[3] - bb[1]);
        if (!c.isPointInPath(path, px, py)) continue;
        const rr = rad * (0.6 + r() * 0.7);
        const g = c.createRadialGradient(px - rr * 0.3, py - rr * 0.35, 0, px, py, rr);
        g.addColorStop(0, `hsl(${base[0]},${base[1]}%,${base[2] + 6}%)`); g.addColorStop(0.7, `hsl(${base[0]},${base[1]}%,${base[2]}%)`); g.addColorStop(1, `hsl(${base[0]},${base[1] + 5}%,${base[2] - 14}%)`);
        c.fillStyle = g; c.beginPath(); c.arc(px, py, rr, 0, Math.PI * 2); c.fill();
      }
    };
    const body = AP.part(512, 512, (c, w, h) => {
      // legs
      for (const lx of [190, 236, 282, 326]) {
        const g = c.createLinearGradient(lx - 12, 0, lx + 12, 0); g.addColorStop(0, '#3e3833'); g.addColorStop(0.5, '#5c544d'); g.addColorStop(1, '#2e2925');
        c.fillStyle = g; c.fillRect(lx - 11, 400, 22, 108);
        c.fillStyle = '#1f1b18'; c.beginPath(); c.ellipse(lx, 506, 14, 7, 0, 0, Math.PI * 2); c.fill();
      }
      const bp = new Path2D(); bp.ellipse(256, 330, 205, 120, 0, 0, Math.PI * 2);
      wool(c, bp, [45, 205, 470, 455], 900, 30, [42, 30, 88]);
      AP.shade(c, w, h, 190, 240, 320, 0.38, 0.10);
    });
    const head = (closed) => AP.part(512, 512, (c, w, h) => {
      // ears sticking out sideways
      for (const s of [-1, 1]) {
        c.save(); c.translate(256 + s * 92, 250); c.rotate(s * 0.35);
        const g = c.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, 'hsl(30,25%,82%)'); g.addColorStop(1, 'hsl(30,25%,62%)');
        c.fillStyle = g; c.beginPath(); c.ellipse(s * 48, 0, 56, 21, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'hsl(350,35%,72%)'; c.beginPath(); c.ellipse(s * 50, 2, 38, 10, 0, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      // face (long, pale)
      const fp = new Path2D(); fp.moveTo(256, 170); fp.bezierCurveTo(340, 170, 352, 280, 330, 350); fp.bezierCurveTo(315, 400, 290, 420, 256, 420); fp.bezierCurveTo(222, 420, 197, 400, 182, 350); fp.bezierCurveTo(160, 280, 172, 170, 256, 170); fp.closePath();
      const fg = c.createRadialGradient(240, 250, 10, 256, 300, 170); fg.addColorStop(0, 'hsl(35,30%,90%)'); fg.addColorStop(1, 'hsl(30,25%,72%)');
      c.fillStyle = fg; c.fill(fp);
      AP.fur(c, fp, { bb: [160, 165, 352, 425], n: 2600, len: 5, width: 1.1, dir: AP.out(256, 260), col: (px, py) => [33, 25, 86 - (py - 200) * 0.03], lvar: 6, alpha: 0.5 });
      // wool tuft on top
      const tp = new Path2D(); tp.ellipse(256, 175, 110, 62, 0, 0, Math.PI * 2);
      wool(c, tp, [140, 110, 372, 240], 240, 24, [42, 30, 90]);
      AP.shade(c, w, h, 215, 210, 260, 0.30, 0.12);
      if (!closed) for (const s of [-1, 1]) AP.eye(c, 256 + s * 58, 270, 18, 17, ['#6a4a2a', '#2a1a0e', '#150c06'], { rx: 12, ry: 8 }, { rot: s * -0.1 });
      else for (const s of [-1, 1]) AP.closedEye(c, 256 + s * 58, 273, 17, 'rgba(70,50,40,0.9)', 4);
      // nose & mouth
      c.fillStyle = 'hsl(350,30%,62%)';
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(256 + s * 16, 372, 9, 6, s * 0.4, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = 'rgba(110,70,65,0.8)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(256, 378); c.lineTo(256, 392); c.stroke();
      c.beginPath(); c.moveTo(236, 398); c.quadraticCurveTo(248, 404, 256, 392); c.quadraticCurveTo(264, 404, 276, 398); c.stroke();
    });
    return { body, head: head(false), headC: head(true) };
  },
  parts: [
    { cell: 'body', size: 0.95, at: [0.06, 0.475], pivot: [0, 0] },
    { cell: 'head', size: 0.62, at: [-0.16, 0.68], pivot: [0, -0.08], anim: 'head' },
  ],
  voice: 'sheep',
};

// ===== Duck (white) =====
ANIMAL_DEFS.duck = {
  S: 0.56,
  paint(x) {
    const white = [45, 15, 95];
    const body = AP.part(512, 512, (c, w, h) => {
      // feet
      for (const lx of [215, 300]) {
        c.fillStyle = '#f29a2e'; c.beginPath(); c.moveTo(lx, 455); c.lineTo(lx - 34, 505); c.quadraticCurveTo(lx, 495, lx + 34, 505); c.closePath(); c.fill();
        c.fillStyle = '#e9861f'; c.fillRect(lx - 5, 420, 10, 45);
      }
      const bp = new Path2D(); bp.moveTo(140, 360); bp.bezierCurveTo(120, 260, 230, 210, 290, 230); bp.bezierCurveTo(390, 250, 430, 300, 440, 250); bp.bezierCurveTo(450, 330, 420, 440, 300, 460); bp.bezierCurveTo(200, 470, 150, 430, 140, 360); bp.closePath();
      c.fillStyle = 'hsl(45,15%,93%)'; c.fill(bp);
      AP.fur(c, bp, { bb: [115, 200, 455, 470], n: 3000, len: 10, width: 1.6, dir: () => 0.25, col: () => white, lvar: 6, alpha: 0.4 });
      // wing feathers
      c.strokeStyle = 'rgba(160,160,150,0.45)'; c.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(230 + i * 14, 300 + i * 6); c.quadraticCurveTo(320 + i * 10, 330 + i * 8, 390 + i * 4, 330 + i * 12); c.stroke(); }
      AP.shade(c, w, h, 220, 250, 300, 0.35, 0.12);
    });
    const head = (closed) => AP.part(512, 512, (c, w, h) => {
      // neck
      const np = new Path2D(); np.moveTo(200, 500); np.bezierCurveTo(195, 400, 215, 330, 240, 300); np.lineTo(300, 300); np.bezierCurveTo(305, 360, 300, 430, 320, 500); np.closePath();
      c.fillStyle = 'hsl(45,15%,93%)'; c.fill(np);
      AP.fur(c, np, { bb: [190, 290, 330, 505], n: 1300, len: 8, width: 1.3, dir: () => Math.PI / 2, col: () => white, lvar: 5, alpha: 0.4 });
      const hp = AP.ell(265, 250, 92, 82);
      c.fillStyle = 'hsl(45,15%,94%)'; c.fill(hp);
      AP.fur(c, hp, { bb: [170, 165, 360, 335], n: 2000, len: 7, width: 1.2, dir: AP.out(265, 260), col: () => white, lvar: 5, alpha: 0.45 });
      AP.shade(c, w, h, 230, 200, 230, 0.32, 0.12);
      // bill (3/4 view)
      const bg = c.createLinearGradient(0, 250, 0, 320); bg.addColorStop(0, '#ffb547'); bg.addColorStop(1, '#e98a1c');
      c.fillStyle = bg; c.beginPath(); c.moveTo(215, 272); c.quadraticCurveTo(250, 262, 300, 272); c.quadraticCurveTo(330, 290, 318, 312); c.quadraticCurveTo(270, 330, 210, 312); c.quadraticCurveTo(195, 292, 215, 272); c.fill();
      c.strokeStyle = 'rgba(150,80,20,0.6)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(212, 296); c.quadraticCurveTo(265, 306, 322, 294); c.stroke();
      c.fillStyle = 'rgba(120,60,20,0.6)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(265 + s * 16, 280, 4, 2.5, 0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(250, 274, 22, 5, 0, 0, Math.PI * 2); c.fill();
      if (!closed) for (const s of [-1, 1]) AP.eye(c, 265 + s * 46, 232, 11, 12, ['#3a2a1c', '#0f0a06'], null, {});
      else for (const s of [-1, 1]) AP.closedEye(c, 265 + s * 46, 235, 11, 'rgba(40,30,25,0.9)', 3.5);
    });
    return { body, head: head(false), headC: head(true) };
  },
  parts: [
    { cell: 'body', size: 0.56, at: [0.04, 0.28], pivot: [0, 0] },
    { cell: 'head', size: 0.42, at: [-0.05, 0.42], pivot: [0, -0.1], anim: 'head' },
  ],
  voice: 'duck',
};

// ===== Chicks (three) =====
ANIMAL_DEFS.chicks = {
  S: 0.2,
  paint(x) {
    const chick = (closed) => AP.part(512, 512, (c, w, h) => {
      const yellow = [48, 90, 66];
      // feet
      c.strokeStyle = '#e8902a'; c.lineWidth = 9; c.lineCap = 'round';
      for (const lx of [220, 292]) { c.beginPath(); c.moveTo(lx, 440); c.lineTo(lx, 490); c.moveTo(lx, 490); c.lineTo(lx - 22, 505); c.moveTo(lx, 490); c.lineTo(lx + 22, 505); c.moveTo(lx, 490); c.lineTo(lx, 508); c.stroke(); }
      const bp = AP.ell(256, 340, 150, 125);
      c.fillStyle = 'hsl(48,92%,62%)'; c.fill(bp);
      AP.fur(c, bp, { bb: [100, 210, 412, 470], n: 3800, len: 16, width: 2, dir: AP.out(256, 360), col: () => yellow, lvar: 12, alpha: 0.5 });
      const hp = AP.ell(256, 205, 105, 95);
      c.fillStyle = 'hsl(50,92%,66%)'; c.fill(hp);
      AP.fur(c, hp, { bb: [145, 105, 367, 305], n: 2600, len: 14, width: 1.8, dir: AP.out(256, 215), col: () => [50, 92, 70], lvar: 10, alpha: 0.5 });
      // wings
      for (const s of [-1, 1]) { const wp = AP.ell(256 + s * 130, 350, 40, 70, s * -0.5); c.fillStyle = 'hsl(46,90%,60%)'; c.fill(wp); AP.fur(c, wp, { bb: [256 + s * 130 - 60, 280, 256 + s * 130 + 60, 420], n: 400, len: 12, width: 1.6, dir: () => Math.PI / 2 + s * 0.4, col: () => [46, 90, 58], alpha: 0.5 }); }
      AP.shade(c, w, h, 215, 170, 330, 0.30, 0.15);
      if (!closed) for (const s of [-1, 1]) AP.eye(c, 256 + s * 42, 200, 15, 17, ['#2a1e14', '#0a0604'], null, {});
      else for (const s of [-1, 1]) AP.closedEye(c, 256 + s * 42, 204, 15, 'rgba(60,40,20,0.9)', 4.5);
      c.fillStyle = '#f0952a'; c.beginPath(); c.moveTo(236, 232); c.lineTo(276, 232); c.lineTo(256, 262); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.ellipse(252, 236, 10, 3, 0, 0, Math.PI * 2); c.fill();
    });
    return { body: chick(false), head: chick(true) };
  },
  parts: [],
  voice: 'chick',
  multi: 3,
};

const ANIMAL_ORDER = ['shiba', 'cat', 'rabbit', 'sheep', 'duck', 'chicks'];

const Animals = {
  sheets: {},
  init() {
    for (const k of ANIMAL_ORDER) {
      const def = ANIMAL_DEFS[k];
      const parts = def.paint();
      const sheet = mkCanvas(1024, 1024), sx = sheet.getContext('2d');
      const map = { body: CELL.body, head: CELL.head, headC: CELL.headC, s0: CELL.s0, s1: CELL.s1, s2: CELL.s2, s3: CELL.s3 };
      for (const name in parts) { const r = map[name]; sx.drawImage(parts[name], r[0], r[1], r[2], r[3]); }
      this.sheets[k] = { canvas: sheet, tex: G.texture(sheet, { premul: true }), parts };
    }
  },
  // icon canvas of the head (for door plates)
  icon(k) { const p = this.sheets[k].parts; return k === 'chicks' ? p.body : p.head; },
};

// runtime animal at a door
class Critter {
  constructor(kind, door) {
    this.kind = kind; this.def = ANIMAL_DEFS[kind];
    this.door = door; // {side, z}
    this.state = 'hidden'; this.t = 0;
    this.out = 0;      // 0 hidden in room .. 1 peeking in the doorway
    this.blink = 0; this.nextBlink = 1 + Math.random() * 3;
    this.tilt = 0; this.tiltT = 0;
    this.look = 0;
    this.hop = 0; this.hopV = 0;
    this.earL = 0; this.earR = 0; this.nextEar = Math.random() * 3;
    this.happy = 0;
    this.seed = Math.random() * 100;
    this.batch = new SpriteBatch(Animals.sheets[kind].tex);
    this.pos = [0, 0, 0];
    this.visible = false;
    this.chicks = [0, 1, 2].map(i => ({ ox: (i - 1) * 0.17 + (Math.random() - 0.5) * 0.03, oz: (i === 1 ? -0.08 : 0.05), ph: Math.random() * 6, hop: 0, hopV: 0, blink: 0, nb: Math.random() * 3 }));
  }
  appear(delay) { if (this.state === 'hidden') { this.state = 'coming'; this.t = -delay; } }
  bounce(strength = 1) { if (this.hop <= 0.001) this.hopV = 1.6 * strength; this.happy = 1.2; for (const c of this.chicks) if (c.hop <= 0.001) c.hopV = 1.3 * strength * (0.7 + Math.random() * 0.5); }
  update(dt, ctx) {
    this.t += dt;
    if (this.state === 'coming' && this.t > 0) {
      this.out = Math.min(1, this.out + dt / 0.9);
      if (this.out >= 1) { this.state = 'peek'; this.bounce(0.7); }
    }
    // blink
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.blink = 0.16; this.nextBlink = 1.8 + Math.random() * 3.5; }
    this.blink = Math.max(0, this.blink - dt);
    this.happy = Math.max(0, this.happy - dt);
    // hop physics
    this.hopV -= 9.8 * dt; this.hop += this.hopV * dt; if (this.hop < 0) { this.hop = 0; this.hopV = 0; }
    for (const c of this.chicks) { c.hopV -= 9.8 * dt; c.hop += c.hopV * dt; if (c.hop < 0) { c.hop = 0; c.hopV = 0; } c.nb -= dt; if (c.nb < 0) { c.blink = 0.15; c.nb = 1.5 + Math.random() * 3; } c.blink = Math.max(0, c.blink - dt); }
    // ears
    this.nextEar -= dt;
    if (this.nextEar < 0) { this.nextEar = 1.5 + Math.random() * 3; if (Math.random() < 0.5) this.earL = 1; else this.earR = 1; }
    this.earL = Math.max(0, this.earL - dt * 3); this.earR = Math.max(0, this.earR - dt * 3);
    // head tilt (curious)
    this.tiltT -= dt;
    if (this.tiltT < 0) { this.tiltT = 2 + Math.random() * 3; this.tiltTarget = (Math.random() - 0.5) * 0.5; }
    this.tilt = damp(this.tilt, this.tiltTarget || 0, 2.5, dt);
    // look towards the balloon (screen-side offset)
    if (ctx && ctx.balloon) {
      const dz = ctx.balloon.pos[2] - this.pos[2];
      const dx = ctx.balloon.pos[0] - this.pos[0];
      const target = clamp(Math.atan2(dx, -dz) * 0.0 + (dz > 0 ? 0.6 : -0.6) * this.door.side * 0.4, -0.5, 0.5);
      this.look = damp(this.look, target, 3, dt);
    }
  }
  // world anchor position
  place() {
    const d = this.door, HW = WORLD.HW;
    if (this.windowPose) return this.windowPose.p;
    const e = easeOut(this.out);
    const xIn = d.side * (HW + 1.1), xOut = d.side * (HW - (this.kind === 'sheep' ? 0.22 : 0.14));
    this.pos = [lerp(xIn, xOut, e), 0, d.z - 0.12 + (this.kind === 'sheep' ? 0.05 : 0)];
    return this.pos;
  }
  build(eye, time) {
    const B = this.batch; B.clear();
    if (this.state === 'hidden' && !this.windowPose) { this.visible = false; return; }
    this.visible = true;
    const p = this.place();
    const toCam = v3.norm([eye[0] - p[0], 0, eye[2] - p[2]]);
    const right = v3.norm(v3.cross([0, 1, 0], toCam));
    const up = [0, 1, 0];
    const def = this.def, sheet = Animals.sheets[this.kind];
    const breath = Math.sin(time * 2.2 + this.seed) * 0.012;
    const hop = this.hop * 0.12;
    const closed = this.blink > 0 || this.happy > 0.4;
    const lookOff = this.look * 0.03;
    if (this.kind === 'chicks') {
      // three chicks, each own little bob
      const order = this.chicks.slice().sort((a, b) => a.oz - b.oz);
      for (const c of order) {
        const cp = v3.add(p, v3.add(v3.scale(right, c.ox), v3.scale(toCam, c.oz)));
        cp[1] += c.hop * 0.08 + Math.abs(Math.sin(time * 3 + c.ph)) * 0.008;
        const uv = cellUV((c.blink > 0 || this.happy > 0.4) ? CELL.head : CELL.body);
        const rot = Math.sin(time * 1.7 + c.ph) * 0.12;
        B.bb(cp, right, up, 0.2, 0.2, uv, [1.08, 1.08, 1.08, 1], 1, false, rot, 1);
      }
      return;
    }
    // parts
    let headCenter = null, headRot = 0;
    for (const part of def.parts) {
      const size = part.size;
      let ax = part.at[0], ay = part.at[1];
      let rot = 0;
      let cell = CELL[part.cell];
      let sc = 1;
      if (part.cell === 'body') { sc = 1 + breath; }
      if (part.anim === 'head') {
        rot = this.tilt + Math.sin(time * 1.3 + this.seed) * 0.03 + (this.happy > 0 ? Math.sin(time * 14) * 0.08 * Math.min(1, this.happy) : 0);
        ax += lookOff; ay += breath * size * 0.6;
        if (closed) cell = CELL.headC;
        headRot = rot;
      }
      if (part.anim === 'wag') rot = Math.sin(time * (this.happy > 0 ? 16 : 5)) * (this.happy > 0 ? 0.35 : 0.12);
      if (part.anim === 'swish') rot = Math.sin(time * 1.4 + this.seed) * 0.25;
      if (part.anim === 'earL' || part.anim === 'earR') {
        const tw = part.anim === 'earL' ? this.earL : this.earR;
        rot = headRot + (part.anim === 'earL' ? -1 : 1) * (0.08 + Math.sin(tw * Math.PI) * 0.25) + this.tilt * 0.3;
        ax += lookOff;
      }
      // pivot: rotate around (ax + pivot) ; centre of quad at (ax, ay)
      const pvx = part.pivot[0], pvy = part.pivot[1];
      const cr = Math.cos(rot), sr = Math.sin(rot);
      // centre relative to pivot point
      const px0 = -pvx, py0 = -pvy;
      const cx = ax + pvx + (px0 * cr - py0 * sr), cy = ay + pvy + (px0 * sr + py0 * cr);
      const c = v3.add(p, v3.add(v3.scale(right, cx), [0, cy + hop, 0]));
      B.bb(c, right, up, size, size * sc, cellUV(cell), [1.05, 1.05, 1.05, 1], 1, false, rot, 0);
    }
  }
}
