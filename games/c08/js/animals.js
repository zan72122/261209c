'use strict';
// 動物たち（くま・いぬ・ねこ・うさぎ・ねずみ）と太鼓をたたくたぬき
(function () {
  const G = window.G, U = G.U;
  const AN = G.AN = {};
  const SP = {
    bear:   { legH: 64, legW: 32, bodyW: 132, bodyH: 128, headR: 50, armW: 30, arm: 118, fur: '#6f4a2c', hi: '#a8774c', lo: '#3a2414', belly: '#94704f', muzzle: '#c29a72', nose: '#1d130c', ear: 'round', earR: 18, inner: '#4a3020', snout: [26, 21], tail: 'stub', eyeR: 0.1 },
    dog:    { legH: 52, legW: 21, bodyW: 86, bodyH: 84, headR: 37, armW: 19, arm: 84, fur: '#c97b3a', hi: '#eaa865', lo: '#7d4420', belly: '#f5ead8', muzzle: '#f6ecdc', nose: '#1b1410', ear: 'tri', earH: 30, earW: 24, inner: '#f2d2b6', snout: [30, 17], tail: 'curl', eyeR: 0.12 },
    cat:    { legH: 40, legW: 16, bodyW: 64, bodyH: 64, headR: 30, armW: 14, arm: 62, fur: '#8f8984', hi: '#c4beb8', lo: '#544f4a', belly: '#f3f0ea', muzzle: '#f2efe9', nose: '#d98b8b', ear: 'tri', earH: 23, earW: 20, inner: '#e8b4ac', snout: [15, 12], tail: 'cat', stripes: true, eyeR: 0.14 },
    rabbit: { legH: 32, legW: 16, bodyW: 58, bodyH: 58, headR: 27, armW: 13, arm: 52, fur: '#f1eee8', hi: '#ffffff', lo: '#b9b1a6', belly: '#ffffff', muzzle: '#fbf8f4', nose: '#e2949c', ear: 'long', earH: 58, earW: 14, inner: '#f2b2b8', snout: [13, 12], tail: 'puff', eyeR: 0.15 },
    mouse:  { legH: 15, legW: 7, bodyW: 36, bodyH: 32, headR: 16, armW: 6, arm: 26, fur: '#968878', hi: '#c4b6a6', lo: '#5d5246', belly: '#ebe2d6', muzzle: '#d8cabb', nose: '#e59ca0', ear: 'round', earR: 10.5, inner: '#f0b6b6', snout: [15, 8], tail: 'thin', eyeR: 0.15, whisk: true },
    tanuki: { legH: 44, legW: 20, bodyW: 84, bodyH: 86, headR: 36, armW: 17, arm: 70, fur: '#8c7860', hi: '#bea98b', lo: '#4c3e31', belly: '#cbb99e', muzzle: '#e9dfca', nose: '#18120e', ear: 'round', earR: 12, inner: '#3a2e24', snout: [20, 15], tail: 'bushy', mask: true, limb: '#3d3128', eyeR: 0.12 }
  };
  AN.SP = SP;

  AN.make = function (kind, x, y, scale) {
    const r = Math.random;
    return {
      kind, sp: SP[kind], x, y, sc: scale || 1,
      lean: 0.12, crouch: 0, fall: 0, kick: 0, jy: 0, jv: 0, sq: 0,
      eye: 'open', mouth: 'n', blinkT: 1 + r() * 3, blink: 0, ph: r() * 6, nod: 0, blush: 0,
      hand: [x - 60, y - 60], hand2: [x - 55, y - 58], F: null, tailWag: 0, earFlop: 0
    };
  };

  // 姿勢の計算（世界座標）
  AN.frame = function (a) {
    const sp = a.sp, sc = a.sc;
    const legH = sp.legH * sc, bw = sp.bodyW * sc, bh = sp.bodyH * sc;
    const piv = [a.x, a.y + a.jy];
    const hipH = legH * (1 - 0.3 * a.crouch);
    const hn = U.rot(0, -hipH, a.lean);
    let hip = [piv[0] + hn[0], piv[1] + hn[1]];
    let ang = a.lean;
    const f = a.fall;
    if (f > 0) {
      const ff = U.clamp(f, 0, 1.15);
      const hf = [a.x + bh * 0.12, a.y - bw * 0.47];
      const e = U.smooth(Math.min(1, ff));
      hip = [U.lerp(hip[0], hf[0], e), U.lerp(hip[1], hf[1], e) + (ff > 1 ? -(ff - 1) * 30 * sc : 0)];
      ang = U.lerp(a.lean, 1.5, ff);
    }
    const B = (lx, ly) => { const p = U.rot(lx, ly, ang); return [hip[0] + p[0], hip[1] + p[1]]; };
    const headAng = ang * (f > 0 ? U.lerp(0.5, 0.85, Math.min(1, f)) : 0.5) + a.nod;
    const neck = B(-bw * 0.12, -bh * 0.9);
    const hp = U.rot(-sp.headR * sc * 0.3, -sp.headR * sc * 0.62, headAng);
    // 足：踏んばり位置 ↔ 寝ころんで宙をける
    const spread = legH * 0.32;
    const plant = [[a.x - spread * 0.9 - a.lean * legH * 0.2, a.y + a.jy], [a.x + spread * 0.3, a.y + a.jy]];
    let feet = plant;
    if (f > 0) {
      const e = U.smooth(Math.min(1, f));
      feet = plant.map((p, i) => {
        const phi = 0.3 + e * 1.15 + Math.sin(a.kick * 9 + i * 2.2) * 0.35 * e;
        const k = B(-legH * 0.92 * Math.sin(phi) + (i ? bw * 0.08 : -bw * 0.02), legH * 0.92 * Math.cos(phi) - legH * 0.1);
        return [U.lerp(p[0], k[0], e), U.lerp(p[1], k[1], e)];
      });
    }
    a.F = {
      hip, ang, headAng, feet,
      head: [neck[0] + hp[0], neck[1] + hp[1]],
      sh: B(-bw * 0.1, -bh * 0.74), sh2: B(-bw * 0.02, -bh * 0.76),
      back: B(bw * 0.4, -bh * 0.42), tail: B(bw * 0.42, -bh * 0.12),
      top: B(0, -bh * 1.1)
    };
    return a.F;
  };

  // ---------- 描画の部品 ----------
  function furGrad(ctx, cx, cy, r, sp, lx, ly) {
    const g = ctx.createRadialGradient(cx + lx * r, cy + ly * r, r * 0.05, cx, cy, r * 1.15);
    g.addColorStop(0, sp.hi); g.addColorStop(0.5, sp.fur); g.addColorStop(1, sp.lo);
    return g;
  }
  function limb(ctx, a, b, w, col, bend, colHi) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const cx = mx + (-dy / L) * bend, cy = my + (dx / L) * bend;
    ctx.lineCap = 'round';
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(cx, cy, b[0], b[1]); ctx.stroke();
    if (colHi) {
      ctx.strokeStyle = colHi; ctx.lineWidth = w * 0.35;
      ctx.beginPath(); ctx.moveTo(a[0] + 0.5, a[1] - w * 0.22); ctx.quadraticCurveTo(cx + 0.5, cy - w * 0.22, b[0], b[1] - w * 0.2); ctx.stroke();
    }
  }
  function paw(ctx, p, r, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
  }
  function eyeDraw(ctx, x, y, r, mode, sp) {
    ctx.lineCap = 'round';
    if (mode === 'blink' || mode === 'dizzy') {
      ctx.strokeStyle = '#1a120c'; ctx.lineWidth = Math.max(1, r * 0.5);
      ctx.beginPath(); ctx.arc(x, y - r * 0.2, r, 0.3, Math.PI - 0.3); ctx.stroke(); return;
    }
    if (mode === 'happy') {
      ctx.strokeStyle = '#1a120c'; ctx.lineWidth = Math.max(1, r * 0.55);
      ctx.beginPath(); ctx.arc(x, y + r * 0.5, r, Math.PI + 0.35, -0.35); ctx.stroke(); return;
    }
    if (mode === 'squeeze') {
      ctx.strokeStyle = '#1a120c'; ctx.lineWidth = Math.max(1, r * 0.5);
      ctx.beginPath(); ctx.moveTo(x - r * 1.1, y - r * 0.6); ctx.lineTo(x + r * 0.4, y); ctx.lineTo(x - r * 1.1, y + r * 0.6); ctx.stroke(); return;
    }
    const rr = mode === 'wide' ? r * 1.3 : r;
    ctx.fillStyle = '#16100b';
    ctx.beginPath(); ctx.ellipse(x, y, rr * 0.92, rr, 0, 0, 7); ctx.fill();
    if (sp && sp.irisRing) { /* なし */ }
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.arc(x - rr * 0.3, y - rr * 0.38, rr * 0.34, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(x + rr * 0.3, y + rr * 0.35, rr * 0.15, 0, 7); ctx.fill();
  }
  function ear(ctx, sp, sc, x, y, near, flop) {
    const col = near ? sp.fur : sp.lo;
    if (sp.ear === 'round') {
      const r = sp.earR * sc;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      if (near) { ctx.fillStyle = sp.inner; ctx.beginPath(); ctx.arc(x - r * 0.1, y + r * 0.08, r * 0.58, 0, 7); ctx.fill(); }
    } else if (sp.ear === 'tri') {
      const h = sp.earH * sc, w = sp.earW * sc;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x - w * 0.55, y + h * 0.25); ctx.quadraticCurveTo(x - w * 0.35, y - h * 0.6, x - w * 0.12, y - h); ctx.quadraticCurveTo(x + w * 0.4, y - h * 0.4, x + w * 0.55, y + h * 0.25); ctx.closePath(); ctx.fill();
      if (near) { ctx.fillStyle = sp.inner; ctx.beginPath(); ctx.moveTo(x - w * 0.3, y + h * 0.1); ctx.quadraticCurveTo(x - w * 0.2, y - h * 0.45, x - w * 0.1, y - h * 0.72); ctx.quadraticCurveTo(x + w * 0.2, y - h * 0.3, x + w * 0.28, y + h * 0.1); ctx.closePath(); ctx.fill(); }
    } else if (sp.ear === 'long') {
      const h = sp.earH * sc, w = sp.earW * sc;
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.22 + flop);
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w, h * 0.55, 0, 0, 7); ctx.fill();
      if (near) { ctx.fillStyle = sp.inner; ctx.beginPath(); ctx.ellipse(-w * 0.15, -h * 0.5, w * 0.5, h * 0.42, 0, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }
  function tail(ctx, a, sp, sc, t) {
    const F = a.F, p = F.tail;
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(F.ang);
    const w = a.tailWag;
    if (sp.tail === 'stub') { ctx.fillStyle = sp.fur; ctx.beginPath(); ctx.arc(6 * sc, 0, 13 * sc, 0, 7); ctx.fill(); }
    else if (sp.tail === 'puff') {
      const g = ctx.createRadialGradient(4 * sc, -3 * sc, 1, 6 * sc, 0, 12 * sc);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9d2c8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(6 * sc, 0, 11 * sc, 0, 7); ctx.fill();
    } else if (sp.tail === 'curl') {
      ctx.lineCap = 'round';
      ctx.strokeStyle = sp.fur; ctx.lineWidth = 15 * sc;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(26 * sc, -10 * sc, 30 * sc + w * 4, -44 * sc, 10 * sc + w * 4, -48 * sc); ctx.stroke();
      ctx.strokeStyle = sp.belly; ctx.lineWidth = 6 * sc;
      ctx.beginPath(); ctx.moveTo(8 * sc, 2 * sc); ctx.bezierCurveTo(30 * sc, -6 * sc, 34 * sc + w * 4, -40 * sc, 14 * sc + w * 4, -46 * sc); ctx.stroke();
    } else if (sp.tail === 'cat') {
      ctx.lineCap = 'round'; ctx.strokeStyle = sp.fur; ctx.lineWidth = 8 * sc;
      const sw = Math.sin(t * 1.3 + a.ph) * 8 * sc + w * 6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(40 * sc, 4 * sc, 46 * sc + sw, -40 * sc, 34 * sc + sw, -62 * sc); ctx.stroke();
      ctx.strokeStyle = 'rgba(70,64,60,0.6)'; ctx.lineWidth = 8.5 * sc; ctx.setLineDash([4 * sc, 7 * sc]);
      ctx.stroke(); ctx.setLineDash([]);
    } else if (sp.tail === 'thin') {
      ctx.lineCap = 'round'; ctx.strokeStyle = '#d9a0a0'; ctx.lineWidth = 2.6 * sc;
      const sw = Math.sin(t * 2 + a.ph) * 6 * sc;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(26 * sc, 10 * sc, 40 * sc + sw, -4 * sc, 52 * sc + sw, -22 * sc); ctx.stroke();
    } else if (sp.tail === 'bushy') {
      ctx.rotate(0.6 + Math.sin(t * 1.4) * 0.08 + w * 0.1);
      const g = ctx.createLinearGradient(0, 0, 48 * sc, 0);
      g.addColorStop(0, sp.fur); g.addColorStop(0.65, sp.hi); g.addColorStop(0.8, sp.lo); g.addColorStop(1, '#2a221b');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(26 * sc, 0, 30 * sc, 15 * sc, 0, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // 1匹を描く（extra：熊のときの葉先など、手前の腕の前に入れる）
  AN.draw = function (ctx, a, t, light, extra) {
    const sp = a.sp, sc = a.sc, F = a.F || AN.frame(a);
    const bw = sp.bodyW * sc, bh = sp.bodyH * sc, hr = sp.headR * sc;
    const limbCol = sp.limb || sp.fur, limbLo = sp.limb ? '#2a211b' : sp.lo;
    const darkLimb = U.mixc(limbCol, '#000000', 0.32);
    // 奥の足・奥の腕
    legDraw(ctx, F.hip, F.feet[1], sp, sc, darkLimb, F.ang, a.fall);
    limb(ctx, F.sh2, a.hand2, sp.armW * sc * 0.92, darkLimb, -sp.arm * sc * 0.12);
    paw(ctx, a.hand2, sp.armW * sc * 0.55, U.mixc(limbLo, '#000000', 0.2));
    tail(ctx, a, sp, sc, t);
    legDraw(ctx, F.hip, F.feet[0], sp, sc, limbCol, F.ang, a.fall);
    // 胴
    ctx.save();
    ctx.translate(F.hip[0], F.hip[1]); ctx.rotate(F.ang);
    const cy = -bh * 0.47;
    ctx.scale(1 + a.sq * 0.6, 1 - a.sq);
    ctx.beginPath(); ctx.ellipse(0, cy, bw / 2, bh / 2, 0, 0, 7);
    ctx.fillStyle = furGrad(ctx, 0, cy, bh * 0.62, sp, 0.35, -0.45); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = sp.belly;
    ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.ellipse(-bw * 0.24, cy + bh * 0.06, bw * 0.3, bh * 0.38, 0.1, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    if (sp.stripes) {
      ctx.strokeStyle = 'rgba(66,60,56,0.55)'; ctx.lineWidth = 5 * sc; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(bw * 0.55, cy - bh * 0.3 + i * bh * 0.2, bw * 0.42, Math.PI * 0.82, Math.PI * 1.02); ctx.stroke(); }
    }
    // ふち光
    const rg = ctx.createLinearGradient(bw * 0.5, 0, bw * 0.12, 0);
    rg.addColorStop(0, 'rgba(255,170,100,' + 0.5 * light + ')'); rg.addColorStop(1, 'rgba(255,170,100,0)');
    ctx.fillStyle = rg; ctx.fillRect(-bw, cy - bh, bw * 2, bh * 2);
    const sg = ctx.createLinearGradient(0, cy + bh * 0.1, 0, cy + bh * 0.5);
    sg.addColorStop(0, 'rgba(30,20,40,0)'); sg.addColorStop(1, 'rgba(30,20,40,0.25)');
    ctx.fillStyle = sg; ctx.fillRect(-bw, cy, bw * 2, bh);
    ctx.restore();
    ctx.restore();
    if (extra) extra();
    // 頭
    drawHead(ctx, a, F, sp, sc, hr, t, light);
    // 手前の腕
    limb(ctx, F.sh, a.hand, sp.armW * sc, limbCol, -sp.arm * sc * 0.14, 'rgba(255,220,180,' + 0.18 * light + ')');
    paw(ctx, a.hand, sp.armW * sc * 0.6, U.mixc(limbCol, '#000000', 0.12));
    if (a.stick) drawStick(ctx, a.hand, a.stick, sc);
    if (a.stick2) { /* 奥のばちは drawStick 済み */ }
  };
  function legDraw(ctx, hip, foot, sp, sc, col, ang, fall) {
    const w = sp.legW * sc;
    limb(ctx, hip, foot, w, col, fall > 0.3 ? 0 : sp.legH * sc * 0.18);
    ctx.save(); ctx.translate(foot[0], foot[1]);
    ctx.rotate(fall > 0 ? ang * Math.min(1, fall) : 0);
    ctx.fillStyle = U.mixc(col, '#000000', 0.15);
    ctx.beginPath(); ctx.ellipse(-w * 0.35, -w * 0.2, w * 0.95, w * 0.5, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  function drawStick(ctx, hand, ang, sc) {
    const L = 62 * sc;
    const x2 = hand[0] + Math.cos(ang) * L, y2 = hand[1] + Math.sin(ang) * L;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d9b98a'; ctx.lineWidth = 6 * sc;
    ctx.beginPath(); ctx.moveTo(hand[0] - Math.cos(ang) * 8 * sc, hand[1] - Math.sin(ang) * 8 * sc); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,210,0.6)'; ctx.lineWidth = 2 * sc;
    ctx.beginPath(); ctx.moveTo(hand[0], hand[1] - 2 * sc); ctx.lineTo(x2, y2 - 2 * sc); ctx.stroke();
  }
  AN.drawStick = drawStick;

  function drawHead(ctx, a, F, sp, sc, hr, t, light) {
    ctx.save();
    ctx.translate(F.head[0], F.head[1]); ctx.rotate(F.headAng);
    // 奥の耳
    ear(ctx, sp, sc, hr * 0.38, -hr * 0.74, false, a.earFlop);
    // 頭
    ctx.beginPath(); ctx.ellipse(0, 0, hr * 1.02, hr * 0.95, 0, 0, 7);
    ctx.fillStyle = furGrad(ctx, 0, 0, hr, sp, 0.35, -0.45); ctx.fill();
    ctx.save(); ctx.clip();
    if (sp.mask) {  // たぬきの目のまわり
      ctx.fillStyle = 'rgba(40,30,24,0.88)';
      ctx.beginPath(); ctx.ellipse(-hr * 0.42, -hr * 0.02, hr * 0.34, hr * 0.22, -0.25, 0, 7); ctx.fill();
    }
    if (sp.stripes) {
      ctx.strokeStyle = 'rgba(66,60,56,0.5)'; ctx.lineWidth = 3 * sc; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-hr * 0.1 + i * hr * 0.2, -hr * 0.95); ctx.lineTo(-hr * 0.05 + i * hr * 0.22, -hr * 0.6); ctx.stroke(); }
    }
    // 頬・口のまわり（明るい毛）
    ctx.fillStyle = sp.muzzle;
    ctx.beginPath(); ctx.ellipse(-hr * 0.5, hr * 0.42, hr * 0.5, hr * 0.38, 0, 0, 7); ctx.fill();
    const rg = ctx.createLinearGradient(hr, 0, hr * 0.3, 0);
    rg.addColorStop(0, 'rgba(255,170,100,' + 0.5 * light + ')'); rg.addColorStop(1, 'rgba(255,170,100,0)');
    ctx.fillStyle = rg; ctx.fillRect(-hr * 1.2, -hr * 1.2, hr * 2.4, hr * 2.4);
    ctx.restore();
    // 手前の耳
    ear(ctx, sp, sc, -hr * 0.05, -hr * 0.84, true, a.earFlop * 1.3);
    // 鼻づら
    const sx = -hr * 0.82, sy = hr * 0.22, sl = sp.snout[0] * sc, sh = sp.snout[1] * sc;
    ctx.fillStyle = sp.muzzle;
    ctx.beginPath(); ctx.ellipse(sx - sl * 0.25, sy, sl * 0.85, sh, sp.ear === 'round' && sp.whisk ? -0.15 : 0, 0, 7); ctx.fill();
    const ng = ctx.createLinearGradient(0, sy - sh, 0, sy + sh);
    ng.addColorStop(0, 'rgba(255,255,255,0.15)'); ng.addColorStop(1, 'rgba(60,40,30,0.18)');
    ctx.fillStyle = ng; ctx.fill();
    // 鼻
    const nx = sx - sl * 1.0, ny = sy - sh * 0.3;
    ctx.fillStyle = sp.nose;
    ctx.beginPath(); ctx.ellipse(nx, ny, Math.max(2, sh * 0.42), Math.max(1.6, sh * 0.32), 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(nx - sh * 0.1, ny - sh * 0.12, Math.max(0.8, sh * 0.1), 0, 7); ctx.fill();
    // 口
    ctx.strokeStyle = 'rgba(40,24,18,0.8)'; ctx.lineWidth = Math.max(1, 2 * sc); ctx.lineCap = 'round';
    const mx = sx - sl * 0.55, my = sy + sh * 0.55;
    if (a.mouth === 'open') {
      ctx.fillStyle = '#5a2422'; ctx.beginPath(); ctx.ellipse(mx + sl * 0.15, my + sh * 0.15, sl * 0.3, sh * 0.42, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e07c80'; ctx.beginPath(); ctx.ellipse(mx + sl * 0.18, my + sh * 0.35, sl * 0.18, sh * 0.2, 0, 0, 7); ctx.fill();
    } else if (a.mouth === 'strain') {
      ctx.beginPath(); ctx.moveTo(mx - sl * 0.15, my); ctx.lineTo(mx + sl * 0.45, my + sh * 0.05); ctx.stroke();
    } else if (a.mouth === 'o') {
      ctx.fillStyle = '#4a2020'; ctx.beginPath(); ctx.ellipse(mx + sl * 0.1, my + sh * 0.1, sl * 0.12, sh * 0.2, 0, 0, 7); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(nx + sh * 0.1, ny + sh * 0.3); ctx.quadraticCurveTo(mx, my + sh * 0.25, mx + sl * 0.35, my); ctx.stroke();
    }
    if (sp.whisk || sp.stripes) {
      ctx.strokeStyle = 'rgba(250,250,250,0.7)'; ctx.lineWidth = Math.max(0.6, 1 * sc);
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(sx - sl * 0.5, sy + i * sh * 0.25); ctx.lineTo(sx - sl * 0.5 - hr * 0.7, sy + i * sh * 0.5 - hr * 0.05); ctx.stroke(); }
    }
    // ほっぺ
    const bl = 0.18 + a.blush * 0.4;
    ctx.fillStyle = 'rgba(240,110,110,' + bl + ')';
    ctx.beginPath(); ctx.ellipse(-hr * 0.28, hr * 0.32, hr * 0.2, hr * 0.12, 0, 0, 7); ctx.fill();
    // 目
    const ex = -hr * 0.42, ey = -hr * 0.12, er = hr * (sp.eyeR || 0.12) * 1.05;
    let mode = a.eye;
    if (mode === 'open' && a.blink > 0) mode = 'blink';
    eyeDraw(ctx, ex, ey, er, mode, sp);
    ctx.restore();
  }

  // ---------- 太鼓 ----------
  AN.drawDrum = function (ctx, d, t, light) {
    const x = d.x, y = d.y, s = d.sc;
    const R = 46 * s, L = 64 * s;
    // 台
    ctx.strokeStyle = '#4a2c18'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 34 * s, y); ctx.lineTo(x + 18 * s, y - 70 * s); ctx.moveTo(x + 34 * s, y); ctx.lineTo(x - 18 * s, y - 70 * s); ctx.stroke();
    ctx.strokeStyle = '#6a4024'; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(x - 26 * s, y - 14 * s); ctx.lineTo(x + 26 * s, y - 14 * s); ctx.stroke();
    // 胴（右を向いた皮）
    const cy = y - 92 * s;
    ctx.save(); ctx.translate(x, cy);
    const wg = ctx.createLinearGradient(0, -R, 0, R);
    wg.addColorStop(0, '#a35a2c'); wg.addColorStop(0.35, '#7a3d1c'); wg.addColorStop(1, '#3e1d0c');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(-L / 2, -R * 0.88); ctx.quadraticCurveTo(0, -R * 1.12, L / 2, -R * 0.88);
    ctx.lineTo(L / 2, R * 0.88); ctx.quadraticCurveTo(0, R * 1.12, -L / 2, R * 0.88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,130,' + 0.25 * light + ')';
    ctx.beginPath(); ctx.ellipse(0, -R * 0.55, L * 0.42, R * 0.18, 0, 0, 7); ctx.fill();
    // 左の皮（奥）
    ctx.fillStyle = '#5a3a24'; ctx.beginPath(); ctx.ellipse(-L / 2, 0, R * 0.22, R * 0.88, 0, Math.PI / 2, Math.PI * 1.5); ctx.fill();
    // 右の皮（たたく面）
    const fl = d.flash;
    const hg = ctx.createRadialGradient(L / 2 - 4 * s, -R * 0.2, 2, L / 2, 0, R);
    hg.addColorStop(0, U.mixc('#f1e2c2', '#fff6e0', fl)); hg.addColorStop(1, U.mixc('#c9b089', '#e8d6b0', fl));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(L / 2, 0, R * 0.26 + fl * 1.5 * s, R * 0.9, 0, 0, 7); ctx.fill();
    // 鋲
    ctx.fillStyle = '#e8c070';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + i / 8 * Math.PI;
      ctx.beginPath(); ctx.arc(L / 2 - 2 * s + Math.cos(a) * R * 0.24, Math.sin(a) * R * 0.92, 2.4 * s, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-L / 2 + Math.cos(a) * R * 0.2 * -1 + 2 * s, Math.sin(a) * R * 0.92, 2 * s, 0, 7); ctx.fill();
    }
    ctx.restore();
    d.head = [x + L / 2 + 6 * s, cy];
  };
})();
