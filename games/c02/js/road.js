'use strict';
// ------------------------------------------------------------
//  丘の道：地形・ガードレール・電柱と電線・街灯・柿の木・カーブミラー・すすき
// ------------------------------------------------------------
const Road = (() => {
  const BASE = 560;
  const POLE_SP = 430, POLE_H = 330, LAMP_H = 232;
  const KAKI_SP = 2300, MIRROR_SP = 1900;

  function gy(x) {
    return BASE + 48 * Math.sin(x * 0.00093 + 1.1) + 26 * Math.sin(x * 0.0023 + 0.3) + 11 * Math.sin(x * 0.0061 + 2.2);
  }
  function slope(x) {
    return 48 * 0.00093 * Math.cos(x * 0.00093 + 1.1) + 26 * 0.0023 * Math.cos(x * 0.0023 + 0.3) + 11 * 0.0061 * Math.cos(x * 0.0061 + 2.2);
  }

  const poleX = i => i * POLE_SP + (hash1(i * 3.1 + 0.7) - 0.5) * 70;
  const hasLamp = i => hash1(i * 7.7 + 1.3) < 0.6;
  const kakiX = k => k * KAKI_SP + 500 + hash1(k * 2.9) * 600;
  const hasKaki = k => hash1(k * 5.3 + 0.2) < 0.85;
  const mirrorX = k => k * MIRROR_SP + 1300 + hash1(k * 6.1) * 300;

  // ---------- 柿の木の形（決定論的に生成してキャッシュ） ----------
  const kakiCache = new Map();
  function kakiShape(k) {
    if (kakiCache.has(k)) return kakiCache.get(k);
    const r = rng(1000 + k * 17);
    const segs = [], fruits = [], leaves = [];
    function br(x, y, ang, len, w, depth) {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      segs.push([x, y, x2, y2, w]);
      if (depth === 0 || len < 7) {
        if (r() < 0.75) fruits.push([x2 + (r() - 0.5) * 4, y2 + 3 + r() * 2, 3 + r() * 1.3]);
        if (r() < 0.6) leaves.push([x2 + (r() - 0.5) * 6, y2 + (r() - 0.5) * 6, r() * TAU, r()]);
        return;
      }
      const n = 2 + (r() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = ang + (r() - 0.5) * 1.1 + (i - (n - 1) / 2) * 0.55;
        br(x2, y2, a, len * (0.64 + r() * 0.18), w * 0.64, depth - 1);
      }
      if (depth < 3 && r() < 0.55) fruits.push([lerp(x, x2, 0.6), lerp(y, y2, 0.6) + 4, 3 + r()]);
    }
    br(0, 0, -Math.PI / 2 + (r() - 0.5) * 0.25, 62, 8, 5);
    const s = { segs, fruits, leaves };
    kakiCache.set(k, s);
    if (kakiCache.size > 30) kakiCache.delete(kakiCache.keys().next().value);
    return s;
  }

  // ---------- スズメ ----------
  const flown = new Set();
  const flying = [];
  function spanBirds(i) {
    if (hash1(i * 13.7 + 4.4) > 0.42 || flown.has(i)) return null;
    const n = 2 + Math.floor(hash1(i * 2.2) * 3);
    const arr = [];
    for (let k = 0; k < n; k++) arr.push({ t: 0.25 + 0.5 * hash2(i, k) , face: hash2(k, i) < 0.5 ? -1 : 1, ph: hash2(i * 3, k) * TAU });
    return arr;
  }
  function wireY(xa, ya, xb, yb, t, sag) {
    return [lerp(xa, xb, t), lerp(ya, yb, t) + 4 * sag * t * (1 - t)];
  }
  function lowWire(i) {
    const xa = poleX(i), xb = poleX(i + 1);
    const ya = gy(xa) - 11 - POLE_H + 74, yb = gy(xb) - 11 - POLE_H + 74;
    return [xa, ya, xb, yb];
  }

  function update(dt) {
    const gx = Girl.x, gyy = Girl.y;
    const i = Math.floor((gx + 300) / POLE_SP);
    for (let s = i - 2; s <= i + 1; s++) {
      const birds = spanBirds(s);
      if (!birds) continue;
      const w = lowWire(s);
      for (const b of birds) {
        const p = wireY(w[0], w[1], w[2], w[3], b.t, 16);
        const dx = p[0] - gx, dy = p[1] - (gyy - 60);
        const near = Math.abs(dx) < 260 && (Girl.speed() > 150 || Math.hypot(dx, dy) < 230);
        if (near) {
          flown.add(s);
          for (const bb of birds) {
            const q = wireY(w[0], w[1], w[2], w[3], bb.t, 16);
            flying.push({ x: q[0], y: q[1] - 3, vx: 90 + Math.random() * 120, vy: -60 - Math.random() * 90, ph: Math.random() * TAU, life: 4 });
          }
          Sound.chirp(clamp(wsx(p[0]) / G.VW * 2 - 1, -1, 1));
          break;
        }
      }
    }
    for (let k = flying.length - 1; k >= 0; k--) {
      const f = flying[k];
      f.ph += dt * 26;
      f.vy += (Math.sin(f.ph * 0.2) * 40 - 10) * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) flying.splice(k, 1);
    }
  }

  function drawSparrow(g, x, y, face, ph, col, rimc) {
    const bob = Math.max(0, Math.sin(G.T * 1.3 + ph * 5)) > 0.96 ? 1.2 : 0;
    g.save();
    g.translate(x, y);
    g.scale(face, 1);
    g.fillStyle = col;
    g.beginPath(); g.ellipse(0, -3.2, 4.2, 3.1, -0.25, 0, TAU); g.fill();
    g.beginPath(); g.arc(3.2, -6 + bob, 2.4, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-3, -2.5); g.lineTo(-8, 0.5); g.lineTo(-7, -1.6); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(5.2, -6 + bob); g.lineTo(7, -5.6 + bob); g.lineTo(5.2, -5 + bob); g.fill();
    if (rimc) { g.strokeStyle = rimc; g.lineWidth = 0.7; g.beginPath(); g.arc(3.2, -6 + bob, 2.4, -1.4, 0.4); g.stroke(); }
    g.restore();
  }

  // ---------- 奥側：柿の木・ミラー・電柱・電線・街灯・ガードレール ----------
  function drawFar(g) {
    const C = G.C, camX = G.camX;
    const x0 = camX - 260, x1 = camX + G.VW + 260;
    const rimA = 1 - G.N * 0.7;

    // 柿の木
    for (let k = Math.floor((x0 - 600 - 1100) / KAKI_SP); k <= Math.ceil(x1 / KAKI_SP); k++) {
      if (!hasKaki(k)) continue;
      const kx = kakiX(k);
      if (kx < x0 - 200 || kx > x1 + 200) continue;
      const sh = kakiShape(k);
      const bx = wsx(kx), by = wsy(gy(kx) - 14);
      const sway = Math.sin(G.T * 0.9 + k) * 0.006 + (G.gust - 0.5) * 0.01;
      g.save();
      g.translate(bx, by);
      g.strokeStyle = css(C.bark);
      g.lineCap = 'round';
      for (const s of sh.segs) {
        const k1 = -s[1] * sway, k2 = -s[3] * sway;
        g.lineWidth = s[4];
        g.beginPath(); g.moveTo(s[0] + k1, s[1]); g.lineTo(s[2] + k2, s[3]); g.stroke();
      }
      for (const l of sh.leaves) {
        g.fillStyle = css(mixc(l[3] < 0.5 ? [196, 92, 52] : [150, 110, 60], [40, 40, 70], G.N));
        g.save(); g.translate(l[0] - l[1] * sway, l[1]); g.rotate(l[2]);
        g.beginPath(); g.ellipse(0, 0, 4.2, 2, 0, 0, TAU); g.fill(); g.restore();
      }
      for (const f of sh.fruits) {
        const fx = f[0] - f[1] * sway, fy = f[1];
        g.fillStyle = css(C.kaki);
        g.beginPath(); g.arc(fx, fy, f[2], 0, TAU); g.fill();
        g.fillStyle = css([255, 214, 150], 0.7 * rimA);
        g.beginPath(); g.arc(fx + f[2] * 0.35, fy - f[2] * 0.35, f[2] * 0.4, 0, TAU); g.fill();
        g.fillStyle = css([60, 70, 40], 0.9);
        g.fillRect(fx - 1.2, fy - f[2] - 0.6, 2.4, 1.3);
      }
      g.restore();
    }

    // カーブミラー
    for (let k = Math.floor((x0 - 1600) / MIRROR_SP); k <= Math.ceil(x1 / MIRROR_SP); k++) {
      const mx = mirrorX(k);
      if (mx < x0 || mx > x1) continue;
      const bx = wsx(mx), by = wsy(gy(mx) - 13);
      g.fillStyle = css(mixc([236, 120, 60], [110, 60, 60], G.N));
      g.fillRect(bx - 1.8, by - 150, 3.6, 150);
      const my = by - 158;
      g.fillStyle = css(mixc([236, 120, 60], [110, 60, 60], G.N));
      g.beginPath(); g.ellipse(bx, my, 13.5, 16.5, 0, 0, TAU); g.fill();
      const mg = g.createLinearGradient(0, my - 14, 0, my + 14);
      mg.addColorStop(0, css(mixc(C.skyMid, C.skyLow, 0.3)));
      mg.addColorStop(0.7, css(C.skyHor));
      mg.addColorStop(1, css(C.road));
      g.fillStyle = mg;
      g.beginPath(); g.ellipse(bx, my, 10.5, 13.5, 0, 0, TAU); g.fill();
      g.strokeStyle = css([255, 255, 255], 0.5);
      g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(bx, my, 7, 10, 0, -2.6, -1.6); g.stroke();
    }

    // 電柱・電線
    const i0 = Math.floor(x0 / POLE_SP) - 1, i1 = Math.ceil(x1 / POLE_SP) + 1;
    const wireC = css(C.wire);
    g.strokeStyle = wireC;
    for (let i = i0; i < i1; i++) {
      const xa = poleX(i), xb = poleX(i + 1);
      const ta = gy(xa) - 11 - POLE_H, tb = gy(xb) - 11 - POLE_H;
      const ax = wsx(xa), bx = wsx(xb);
      const wires = [[-14, 8, 1.1, 20], [14, 8, 1.1, 20], [0, 30, 1.0, 22], [0, 74, 2.0, 16]];
      for (const w of wires) {
        const ya = wsy(ta + w[1]), yb = wsy(tb + w[1]);
        g.lineWidth = w[2];
        g.beginPath();
        g.moveTo(ax + w[0], ya);
        g.quadraticCurveTo((ax + bx) / 2, (ya + yb) / 2 + w[3] * 2, bx + w[0], yb);
        g.stroke();
      }
    }
    for (let i = i0; i <= i1; i++) {
      const px = poleX(i), sx = wsx(px);
      const base = wsy(gy(px) - 12), top = base - POLE_H;
      const pg = g.createLinearGradient(sx - 4, 0, sx + 4, 0);
      pg.addColorStop(0, css(shade(C.pole, 0.75)));
      pg.addColorStop(0.6, css(C.pole));
      pg.addColorStop(1, css(C.poleHi, 0.9));
      g.fillStyle = pg;
      g.beginPath();
      g.moveTo(sx - 4.6, base); g.lineTo(sx - 3.4, top); g.lineTo(sx + 3.4, top); g.lineTo(sx + 4.6, base);
      g.closePath(); g.fill();
      g.fillStyle = css(C.wire);
      g.fillRect(sx - 18, top + 6, 36, 3);
      g.fillStyle = css(mixc([220, 220, 225], [90, 95, 130], G.N));
      for (const ox of [-14, 14]) g.fillRect(sx + ox - 1.5, top + 3, 3, 4);
      // 変圧器（ときどき）
      if (hash1(i * 9.9) < 0.3) {
        g.fillStyle = css(mixc([150, 150, 158], [55, 58, 82], G.N));
        rrect(g, sx + 4, top + 40, 11, 18, 2); g.fill();
      }
      if (hasLamp(i)) drawLampHead(g, i, px, sx, base);
    }

    // 電線のスズメ
    const sc = css(mixc([96, 74, 70], [20, 22, 42], G.N));
    const rc = G.N < 0.6 ? css(C.rim, 0.7 * rimA) : null;
    for (let i = i0; i < i1; i++) {
      const birds = spanBirds(i);
      if (!birds) continue;
      const w = lowWire(i);
      for (const b of birds) {
        const p = wireY(w[0], w[1], w[2], w[3], b.t, 16);
        drawSparrow(g, wsx(p[0]), wsy(p[1]), b.face, b.ph, sc, rc);
      }
    }
    for (const f of flying) {
      const x = wsx(f.x), y = wsy(f.y);
      const fl = Math.sin(f.ph);
      g.fillStyle = sc;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(f.vy, f.vx) * 0.5);
      g.beginPath(); g.ellipse(0, 0, 4, 2.3, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(3.6, -0.8, 1.9, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-3, 0); g.lineTo(-7.5, -1.2); g.lineTo(-7, 1.4); g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(-1.5, -0.5);
      g.quadraticCurveTo(-3, -6 * fl - 1, -6, -8 * fl);
      g.quadraticCurveTo(-1, -4 * fl, 1.5, -0.5);
      g.closePath(); g.fill();
      g.restore();
    }

    // ガードレール
    drawGuardrail(g, x0, x1);
  }

  function lampState(i, px) {
    // 0..1 点灯度（変化の光の輪が届いた後に、ちらついて点く）
    const hx = wsx(px + 40), hy = wsy(gy(px) - 12 - LAMP_H);
    const s = revealSince(hx, hy);
    if (s < 0) return 0;
    if (s > 0.55) return 1;
    return hash2(i, Math.floor(s * 22)) > 0.45 ? 1 : 0.15;
  }

  function drawLampHead(g, i, px, sx, base) {
    const ly = base - LAMP_H;
    g.strokeStyle = css(shade(G.C.pole, 0.9));
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(sx + 2, ly + 14);
    g.quadraticCurveTo(sx + 14, ly - 2, sx + 32, ly - 1);
    g.stroke();
    const on = lampState(i, px);
    g.fillStyle = css(mixc([120, 118, 128], [50, 52, 74], G.N));
    rrect(g, sx + 26, ly - 4, 22, 5.5, 2.5); g.fill();
    g.fillStyle = on > 0 ? css(mixc([120, 118, 128], [255, 246, 220], on)) : css(mixc([180, 172, 170], [70, 72, 96], G.N));
    rrect(g, sx + 28, ly + 0.6, 18, 2.4, 1.2); g.fill();
  }

  function drawGuardrail(g, x0, x1) {
    const C = G.C;
    const step = 10;
    const xs0 = Math.floor(x0 / step) * step;
    // 支柱
    g.fillStyle = css(C.railSh);
    for (let x = Math.floor(x0 / 92) * 92; x < x1; x += 92) {
      const sx = wsx(x), b = wsy(gy(x) - 11);
      g.fillRect(sx - 1.8, b - 38, 3.6, 38);
    }
    // ビーム
    const top = [], bot = [];
    for (let x = xs0; x <= x1 + step; x += step) {
      const b = wsy(gy(x) - 11);
      top.push([wsx(x), b - 41]);
      bot.push([wsx(x), b - 28]);
    }
    g.fillStyle = css(C.rail);
    g.beginPath();
    g.moveTo(top[0][0], top[0][1]);
    for (const p of top) g.lineTo(p[0], p[1]);
    for (let k = bot.length - 1; k >= 0; k--) g.lineTo(bot[k][0], bot[k][1]);
    g.closePath(); g.fill();
    g.strokeStyle = css(C.railSh, 0.9);
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k < top.length; k++) { const p = top[k]; if (k) g.lineTo(p[0], p[1] + 6.5); else g.moveTo(p[0], p[1] + 6.5); }
    g.stroke();
    g.strokeStyle = css(mixc(C.rim, [255, 255, 255], 0.3), 0.8 - G.N * 0.5);
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 0; k < top.length; k++) { const p = top[k]; if (k) g.lineTo(p[0], p[1] + 0.6); else g.moveTo(p[0], p[1] + 0.6); }
    g.stroke();
  }

  // ---------- 路面と土手 ----------
  let asphalt = null, asphaltR = 0;
  function asphaltPattern(g) {
    const R = G.S * G.dpr;
    if (!asphalt || asphaltR !== R) {
      const s = 128, c = makeCanvas(s * R, s * R), q = c.getContext('2d');
      q.scale(R, R);
      const r = rng(5);
      for (let i = 0; i < 900; i++) {
        const l = r() < 0.5;
        q.fillStyle = l ? 'rgba(255,255,255,' + (0.05 + r() * 0.1).toFixed(3) + ')' : 'rgba(0,0,0,' + (0.06 + r() * 0.12).toFixed(3) + ')';
        const z = 0.6 + r() * 1.4;
        q.fillRect(r() * s, r() * s, z, z * (0.6 + r() * 0.6));
      }
      asphalt = { c, pat: g.createPattern(c, 'repeat'), s };
      asphaltR = R;
    }
    return asphalt;
  }

  function drawSurface(g) {
    const C = G.C, VW = G.VW, VH = G.VH;
    const step = 8;
    const x0 = G.camX - 16, x1 = G.camX + VW + 16;
    const pts = [];
    for (let x = Math.floor(x0 / step) * step; x <= x1 + step; x += step) pts.push([wsx(x), wsy(gy(x)), x]);
    // 土手
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1] + 14);
    for (const p of pts) g.lineTo(p[0], p[1] + 14);
    g.lineTo(pts[pts.length - 1][0], VH + 4);
    g.lineTo(pts[0][0], VH + 4);
    g.closePath();
    const ry = wsy(BASE);
    const bg = g.createLinearGradient(0, ry, 0, ry + 180);
    bg.addColorStop(0, css(C.bankTop));
    bg.addColorStop(1, css(C.bankBot));
    g.fillStyle = bg;
    g.fill();
    // 路面
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1] - 11);
    for (const p of pts) g.lineTo(p[0], p[1] - 11);
    for (let k = pts.length - 1; k >= 0; k--) g.lineTo(pts[k][0], pts[k][1] + 11);
    g.closePath();
    const rg = g.createLinearGradient(0, ry - 12, 0, ry + 12);
    rg.addColorStop(0, css(C.roadHi));
    rg.addColorStop(0.45, css(C.road));
    rg.addColorStop(1, css(shade(C.road, 0.92)));
    g.fillStyle = rg;
    g.fill();
    const ap = asphaltPattern(g);
    if (ap.pat && ap.pat.setTransform && window.DOMMatrix) {
      const R = G.S * G.dpr;
      const ox = -((G.camX % ap.s) + ap.s) % ap.s;
      ap.pat.setTransform(new DOMMatrix([1 / R, 0, 0, 1 / R, ox, (-G.camY + G.oy) % ap.s]));
      g.fillStyle = ap.pat;
      g.fill();
    }
    // 縁石
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1] + 11);
    for (const p of pts) g.lineTo(p[0], p[1] + 11);
    for (let k = pts.length - 1; k >= 0; k--) g.lineTo(pts[k][0], pts[k][1] + 15);
    g.closePath();
    g.fillStyle = css(C.curb);
    g.fill();
    // 白線（少しかすれている）
    g.lineCap = 'butt';
    g.strokeStyle = css(C.line, 0.85);
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (k) g.lineTo(p[0], p[1] + 8); else g.moveTo(p[0], p[1] + 8); }
    g.stroke();
    g.strokeStyle = css(C.line, 0.6);
    g.lineWidth = 1.3;
    g.beginPath();
    for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (k) g.lineTo(p[0], p[1] - 7.5); else g.moveTo(p[0], p[1] - 7.5); }
    g.stroke();
    // 土手の草
    const sway = G.wind * 0.03;
    g.strokeStyle = css(mixc(C.bankTop, C.grassHi, 0.45));
    g.lineWidth = 1.1;
    g.beginPath();
    for (let x = Math.floor(x0 / 4) * 4; x < x1; x += 4) {
      const h = 3 + hash1(x * 0.37) * 9;
      const sx = wsx(x), sy = wsy(gy(x)) + 15;
      const lean = sway * (0.6 + hash1(x * 0.11)) + Math.sin(G.T * 2 + x * 0.05) * 0.6;
      g.moveTo(sx, sy + 1);
      g.lineTo(sx + lean, sy - h);
    }
    g.stroke();
    g.strokeStyle = css(shade(C.bankTop, 0.7), 0.7);
    g.beginPath();
    for (let x = Math.floor(x0 / 7) * 7; x < x1; x += 7) {
      const sx = wsx(x), sy = wsy(gy(x)) + 26 + hash1(x * 0.7) * 60;
      const h = 4 + hash1(x * 0.21) * 7;
      g.moveTo(sx, sy); g.lineTo(sx + sway * 0.8, sy - h);
    }
    g.stroke();
  }

  // ---------- 街灯の光（夜） ----------
  function drawLampLight(g) {
    if (!G.change) return;
    const x0 = G.camX - 300, x1 = G.camX + G.VW + 300;
    const i0 = Math.floor(x0 / POLE_SP) - 1, i1 = Math.ceil(x1 / POLE_SP) + 1;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = i0; i <= i1; i++) {
      if (!hasLamp(i)) continue;
      const px = poleX(i);
      const on = lampState(i, px);
      if (on <= 0) continue;
      const hx = wsx(px) + 37, base = wsy(gy(px) - 12);
      const hy = base - LAMP_H + 3;
      const ry = wsy(gy(px + 37));
      const a = on;
      // 光の円錐
      const cg = g.createLinearGradient(0, hy, 0, ry);
      cg.addColorStop(0, css([255, 236, 200], 0.16 * a));
      cg.addColorStop(1, css([255, 236, 200], 0.02 * a));
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(hx - 8, hy); g.lineTo(hx + 8, hy);
      g.lineTo(hx + 95, ry); g.lineTo(hx - 95, ry);
      g.closePath(); g.fill();
      // 路面の光だまり
      g.save();
      g.translate(hx, ry);
      g.scale(1, 0.12);
      const pg = g.createRadialGradient(0, 0, 0, 0, 0, 120);
      pg.addColorStop(0, css([255, 226, 180], 0.42 * a));
      pg.addColorStop(1, css([255, 226, 180], 0));
      g.fillStyle = pg;
      g.beginPath(); g.arc(0, 0, 120, 0, TAU); g.fill();
      g.restore();
      // 電球のにじみ
      g.globalAlpha = a;
      g.drawImage(GlowSprite([255, 240, 210]), hx - 46, hy - 46, 92, 92);
      g.drawImage(GlowSprite([255, 250, 240]), hx - 12, hy - 10, 24, 20);
      g.globalAlpha = 1;
    }
    g.restore();
  }

  // 女の子の近くの街灯の明るさ（キャラクターのライティング用）
  function lampNear(x) {
    if (!G.change) return 0;
    const i = Math.round(x / POLE_SP);
    let best = 0;
    for (let k = i - 1; k <= i + 1; k++) {
      if (!hasLamp(k)) continue;
      const px = poleX(k) + 37;
      const f = clamp(1 - Math.abs(px - x) / 170, 0, 1) * lampState(k, poleX(k));
      if (f > best) best = f;
    }
    return best;
  }

  // ---------- 手前のすすき ----------
  let plumes = null, plumeR = 0;
  function plumeSprites() {
    const R = Math.min(G.S * G.dpr, 2);
    if (plumes && plumeR === R) return plumes;
    const mk = (night, seed) => {
      const w = 26, h = 62, c = makeCanvas(w * R, h * R), q = c.getContext('2d');
      q.scale(R, R);
      const r = rng(seed);
      const base = night ? [200, 208, 236] : [255, 226, 168];
      const tip = night ? [230, 236, 255] : [255, 246, 220];
      q.strokeStyle = css(night ? [120, 128, 160] : [176, 140, 96], 0.9);
      q.lineWidth = 0.9;
      q.beginPath(); q.moveTo(w / 2, h); q.quadraticCurveTo(w / 2 + 1, h * 0.5, w / 2 - 1, 2); q.stroke();
      for (let i = 0; i < 70; i++) {
        const t = r();
        const y = 4 + t * (h - 10);
        const side = r() < 0.5 ? -1 : 1;
        const len = (5 + r() * 9) * (0.4 + 0.6 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.95));
        const ang = Math.PI / 2 + side * (0.35 + r() * 0.5);
        q.strokeStyle = css(mixc(base, tip, r()), 0.35 + r() * 0.4);
        q.lineWidth = 0.6 + r() * 0.5;
        q.beginPath();
        q.moveTo(w / 2, y);
        q.quadraticCurveTo(w / 2 + Math.cos(ang) * len * 0.5 * side * -1, y + len * 0.2, w / 2 - Math.cos(ang) * len, y + Math.sin(ang) * len * 0.8);
        q.stroke();
      }
      return { c, w, h };
    };
    plumes = { d: [mk(false, 1), mk(false, 2), mk(false, 3)], n: [mk(true, 1), mk(true, 2), mk(true, 3)] };
    plumeR = R;
    return plumes;
  }

  function drawForeground(g) {
    const PF = 1.22, sp = 230;
    const C = G.C, N = G.N;
    const camF = G.camX * PF;
    const pl = plumeSprites();
    const i0 = Math.floor((camF - 260) / sp), i1 = Math.ceil((camF + G.VW + 260) / sp);
    const gust = (G.gust - 0.5);
    for (let i = i0; i <= i1; i++) {
      if (hash1(i * 9.13 + 2) < 0.22) continue;
      const fx = i * sp + (hash1(i * 3.3) - 0.5) * 140;
      const sx = fx - camF;
      const wx = G.camX + sx;
      const by = gy(wx) + 118 + hash1(i * 1.7) * 30 - G.camY * PF + G.oy;
      if (by - 200 > G.VH) continue;
      const n = 6 + Math.floor(hash1(i * 4.4) * 6);
      // 葉
      g.strokeStyle = css(C.fgGrass);
      g.lineCap = 'round';
      for (let j = 0; j < 7; j++) {
        const a = -Math.PI / 2 + (hash2(i, j + 30) - 0.5) * 2.2;
        const L = 40 + hash2(i, j + 40) * 50;
        const bend = (hash2(i, j + 50) - 0.5) * 1.6 + G.wind * 0.004;
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(sx + (j - 3) * 3, by);
        g.quadraticCurveTo(sx + (j - 3) * 3 + Math.cos(a) * L * 0.6, by + Math.sin(a) * L * 0.6, sx + (j - 3) * 3 + Math.cos(a + bend) * L, by + Math.sin(a + bend) * L);
        g.stroke();
      }
      // 穂
      for (let j = 0; j < n; j++) {
        const a0 = -Math.PI / 2 + (hash2(i, j) - 0.5) * 0.7;
        const L = 70 + hash2(i, j + 10) * 60;
        const sway = Math.sin(G.T * 1.4 + i * 1.7 + j * 0.45) * 0.06 + gust * 0.12 - 0.1 + Girl.pushAt(sx, by) * -0.25;
        const a1 = a0 + sway * 2.2;
        const bx = sx + (j - n / 2) * 2.4;
        const cx = bx + Math.cos(a0) * L * 0.55, cy = by + Math.sin(a0) * L * 0.55;
        const tx = cx + Math.cos(a1) * L * 0.45, ty = cy + Math.sin(a1) * L * 0.45;
        g.strokeStyle = css(C.stem);
        g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(cx, cy, tx, ty); g.stroke();
        const sprI = Math.floor(hash2(i, j + 20) * 3);
        const pw = 0.8 + hash2(i, j + 21) * 0.5;
        g.save();
        g.translate(tx, ty);
        g.rotate(a1 + Math.PI / 2);
        const S1 = pl.d[sprI];
        if (N < 1) { g.globalAlpha = 1 - N; g.drawImage(S1.c, -S1.w * pw / 2, -S1.h * pw + 4, S1.w * pw, S1.h * pw); }
        if (N > 0) { const S2 = pl.n[sprI]; g.globalAlpha = N * 0.85; g.drawImage(S2.c, -S2.w * pw / 2, -S2.h * pw + 4, S2.w * pw, S2.h * pw); }
        g.globalAlpha = 1;
        g.restore();
      }
    }
    // 画面下の草むら
    g.strokeStyle = css(C.fgGrass);
    g.lineWidth = 2.2;
    g.beginPath();
    for (let x = Math.floor((camF - 20) / 6) * 6; x < camF + G.VW + 20; x += 6) {
      const sx = x - camF;
      const by = gy(G.camX + sx) + 160 - G.camY * PF + G.oy;
      if (by - 40 > G.VH) continue;
      const h = 14 + hash1(x * 0.13) * 26;
      const lean = G.wind * 0.08 + Math.sin(G.T * 1.8 + x * 0.03) * 3;
      g.moveTo(sx, by + 10);
      g.quadraticCurveTo(sx + lean * 0.3, by - h * 0.5, sx + lean, by - h);
    }
    g.stroke();
    const by0 = gy(G.camX) + 168 - G.camY * PF + G.oy;
    if (by0 < G.VH) {
      const fg = g.createLinearGradient(0, by0, 0, by0 + 260);
      fg.addColorStop(0, css(C.fgGrass));
      fg.addColorStop(1, css(shade(C.fgGrass, 0.55)));
      g.fillStyle = fg;
      g.fillRect(0, by0, G.VW, G.VH - by0 + 2);
      // 奥行きのある草の段
      g.strokeStyle = css(shade(C.fgGrass, 1.25));
      g.lineWidth = 2.6;
      g.beginPath();
      for (let row = 1; row < 5; row++) {
        const ry = by0 + row * 46;
        if (ry - 50 > G.VH) break;
        const off = camF * (1 + row * 0.12);
        for (let x = Math.floor((off - 20) / 9) * 9; x < off + G.VW + 20; x += 9) {
          const sx = x - off;
          const h = 16 + hash1(x * 0.21 + row * 7) * (22 + row * 6);
          const lean = G.wind * 0.1 + Math.sin(G.T * 1.6 + x * 0.025 + row) * 4;
          g.moveTo(sx, ry + 12);
          g.quadraticCurveTo(sx + lean * 0.3, ry - h * 0.5, sx + lean, ry - h);
        }
      }
      g.stroke();
    }
  }

  return {
    BASE, gy, slope, update, drawFar, drawSurface, drawLampLight, drawForeground, lampNear, kakiX, hasKaki, KAKI_SP,
  };
})();
