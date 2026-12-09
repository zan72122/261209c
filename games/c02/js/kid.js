'use strict';
// ------------------------------------------------------------
//  キックボードに乗る子ども（女の子・仲間の影）とマフラーの布物理
// ------------------------------------------------------------
const Kid = (() => {
  const SCALE = 1.5;
  const LOOK = {
    skin: '#ffd9c4', skinSh: '#f2b9a2', cheek: 'rgba(255,110,120,0.42)', hair: '#4a2e22', hairHi: '#7a4a34',
    helmet: '#8dd8c8', helmetSh: '#55a898', coat: '#f37d8e', coatSh: '#c9566b', coatHi: '#ffb6c0',
    legs: '#3e4372', legsSh: '#2c3058', shoes: '#d8433c', shoesSh: '#a8302c', sole: '#f6efe6', mitten: '#fff0a6',
    deck: '#9d84e2', deckSh: '#6a55b4', column: '#d4d8e2', columnSh: '#8c92a6', grip: '#ff8fb8', tire: '#3c3a4a',
    eye: '#2a1c18', scarf: '#e64a3c', scarfSt: '#ffe0bf', led: '#ff8ccf',
  };

  function ik(hx, hy, fx, fy, l1, l2, dir) {
    const dx = fx - hx, dy = fy - hy;
    let d = Math.hypot(dx, dy);
    const maxd = l1 + l2 - 0.05;
    if (d > maxd) { fx = hx + dx / d * maxd; fy = hy + dy / d * maxd; d = maxd; }
    if (d < 0.01) d = 0.01;
    const a = Math.atan2(fy - hy, fx - hx);
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const ang = a - dir * Math.acos(c);
    return { kx: hx + Math.cos(ang) * l1, ky: hy + Math.sin(ang) * l1, fx, fy };
  }

  const KEYS = [[0, -16, -14], [0.2, -5, -1], [0.55, -37, 0], [0.8, -31, -13], [1, -16, -14]];
  function kickFoot(p) {
    for (let i = 0; i < KEYS.length - 1; i++) {
      const a = KEYS[i], b = KEYS[i + 1];
      if (p <= b[0]) { const t = smooth((p - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
    }
    return [KEYS[4][1], KEYS[4][2]];
  }

  // 姿勢 → 骨格
  function skeleton(P) {
    const air = P.air || 0, stand = P.stand || 0;
    let dip = 0, kl = 0, kf = null;
    if (P.kick >= 0) {
      const k = P.kick;
      dip = Math.sin(Math.min(1, k / 0.6) * Math.PI) * 3.5 * (1 - air);
      kl = Math.sin(k * Math.PI) * 0.06;
      kf = kickFoot(k);
      kf[1] -= 9 * air;
    }
    const hipX = -3 + air * 2 - stand * 2;
    const hipY = -43.5 + (P.squash || 0) * 4 + air * 3 + dip + stand * 6 + Math.sin(P.breathe || 0) * 0.5;
    const lean = 0.07 + air * 0.14 + kl - stand * 0.05;
    const neckX = hipX + Math.sin(lean) * 23, neckY = hipY - Math.cos(lean) * 23;
    const sF = [1.5 - air * 2, -13];
    let fF = [lerp(-17, -8, stand), lerp(-13.5, 0, stand)];
    fF = [lerp(fF[0], -31, air), lerp(fF[1], -21, air)];
    if (kf) fF = kf;
    const sLeg = ik(hipX + 1, hipY, sF[0], sF[1], 18, 18, 1);
    const fLeg = ik(hipX - 1, hipY, fF[0], fF[1], 18, 18, 1);
    const shX = neckX - 0.5, shY = neckY + 3.5;
    const hand = [19.5, -64.5];
    const arm = ik(shX, shY, hand[0], hand[1], 11.5, 12, -1);
    const armF = ik(shX - 1.2, shY + 0.5, hand[0] - 1.2, hand[1] + 0.6, 11.5, 12, -1);
    const hc = [neckX + Math.sin(lean) * 10.5 + 2.5, neckY - Math.cos(lean) * 10.5 - 1.5];
    return { hipX, hipY, lean, neckX, neckY, sLeg, fLeg, shX, shY, arm, armF, hc, headAng: lean * 0.5 + (P.headTilt || 0) };
  }

  function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

  function wheel(g, x, y, rot, col, sil, ledA) {
    g.fillStyle = sil || css(hexc(LOOK.led), 0.55 + 0.45 * (ledA || 0));
    g.beginPath(); g.arc(x, y, 5.2, 0, TAU); g.fill();
    g.strokeStyle = col('tire');
    g.lineWidth = 2.8;
    g.beginPath(); g.arc(x, y, 6.2, 0, TAU); g.stroke();
    if (!sil) {
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = 1;
      for (let i = 0; i < 3; i++) { const a = rot + i * TAU / 3; line(g, x, y, x + Math.cos(a) * 4.6, y + Math.sin(a) * 4.6); }
      g.fillStyle = '#f4f4f8';
      g.beginPath(); g.arc(x, y, 1.4, 0, TAU); g.fill();
    }
  }

  function leg(g, hx, hy, L, col, far) {
    g.strokeStyle = col(far ? 'legsSh' : 'legs');
    g.lineWidth = 6.4; line(g, hx, hy, L.kx, L.ky);
    g.lineWidth = 5.6; line(g, L.kx, L.ky, L.fx, L.fy);
    // くつ
    g.fillStyle = col(far ? 'shoesSh' : 'shoes');
    g.beginPath(); g.ellipse(L.fx + 2.6, L.fy - 1.6, 5.3, 2.9, 0, 0, TAU); g.fill();
    g.fillStyle = col('sole');
    g.fillRect(L.fx - 2.4, L.fy + 0.3, 10, 1.4);
  }

  function arm(g, K, A, col, far) {
    g.strokeStyle = col(far ? 'coatSh' : 'coat');
    const ox = far ? -1.2 : 0, oy = far ? 0.5 : 0;
    g.lineWidth = 6; line(g, K.shX + ox, K.shY + oy, A.kx, A.ky);
    g.lineWidth = 5.4; line(g, A.kx, A.ky, A.fx, A.fy);
    g.fillStyle = col('mitten');
    g.beginPath(); g.arc(A.fx, A.fy, 3, 0, TAU); g.fill();
  }

  function torso(g, K, col, sil) {
    g.save();
    g.translate(K.hipX, K.hipY);
    g.rotate(K.lean);
    g.fillStyle = col('coat');
    g.beginPath();
    g.moveTo(-9.5, 4);
    g.quadraticCurveTo(-10.5, -10, -7, -21);
    g.quadraticCurveTo(0, -25.5, 7, -21.5);
    g.quadraticCurveTo(10.5, -10, 9, 4);
    g.quadraticCurveTo(0, 6.5, -9.5, 4);
    g.closePath();
    g.fill();
    if (!sil) {
      g.fillStyle = col('coatSh');
      g.globalAlpha = 0.6;
      g.beginPath();
      g.moveTo(-9.5, 4); g.quadraticCurveTo(-10.5, -10, -7, -21); g.lineTo(-3, -22); g.quadraticCurveTo(-6, -8, -4, 5); g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = col('coatSh');
      g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(-9.6, -6); g.quadraticCurveTo(0, -4, 9.8, -6.5); g.stroke();
      g.beginPath(); g.moveTo(-8.6, -14); g.quadraticCurveTo(0, -12, 9.2, -14.5); g.stroke();
      g.strokeStyle = col('coatHi');
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(7.5, -18); g.quadraticCurveTo(9.8, -9, 8.6, 1); g.stroke();
    }
    g.restore();
  }

  function head(g, K, P, col, sil) {
    const v = P.variant || {};
    g.save();
    g.translate(K.hc[0], K.hc[1]);
    g.rotate(K.headAng);
    // 後ろ髪
    g.fillStyle = col('hair');
    g.beginPath(); g.ellipse(-4, 1.5, 9.5, 10, 0, 0, TAU); g.fill();
    const sw = Math.sin(G.T * 6 + (P.seed || 0)) * 1.2 + (P.hairBlow || 0);
    if (v.hair === 'pony' || v.hair === undefined) {
      g.beginPath();
      g.moveTo(-9, -3);
      g.quadraticCurveTo(-17 - sw, -1, -16 - sw * 1.5, 8);
      g.quadraticCurveTo(-13, 4, -8, 3);
      g.closePath(); g.fill();
    } else if (v.hair === 'twin') {
      g.beginPath(); g.ellipse(-11 - sw * 0.5, 6, 3.2, 5.5, 0.4, 0, TAU); g.fill();
    }
    // 顔
    g.fillStyle = col('skin');
    g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill();
    g.beginPath(); g.arc(10.4, 1.8, 1.5, 0, TAU); g.fill();
    if (!sil) {
      g.fillStyle = col('skinSh');
      g.beginPath(); g.arc(-3.2, 2, 2.6, 0, TAU); g.fill();
      // 前髪
      g.fillStyle = col('hair');
      g.beginPath();
      g.moveTo(-2, -9); g.quadraticCurveTo(7, -9.5, 10.5, -3.5); g.quadraticCurveTo(5, -5.5, 1, -4.5); g.closePath(); g.fill();
      // 目
      const blink = (Math.sin(G.T * 0.9 + 1.3) > 0.985) ? 0.25 : 1;
      g.fillStyle = col('eye');
      g.beginPath(); g.ellipse(6.4, -0.6, 1.55, 2.1 * blink, 0, 0, TAU); g.fill();
      if (blink > 0.5) { g.fillStyle = '#fff'; g.beginPath(); g.arc(6.9, -1.4, 0.6, 0, TAU); g.fill(); }
      g.fillStyle = LOOK.cheek;
      g.beginPath(); g.arc(5.6, 4.4, 2.7, 0, TAU); g.fill();
      g.strokeStyle = '#a2544c';
      g.lineWidth = 0.8;
      g.beginPath(); g.arc(8.6, 5.4, 1.6, 0.3, 1.9); g.stroke();
    }
    // かぶりもの
    if (v.hat === 'knit') {
      g.fillStyle = col('helmet');
      g.beginPath(); g.ellipse(0, -4.5, 12, 10, 0, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.fill();
      g.fillRect(-12, -6, 24, 3.5);
      g.beginPath(); g.arc(-1, -15.5, 3.8, 0, TAU); g.fill();
    } else if (v.hat === 'cap') {
      g.fillStyle = col('helmet');
      g.beginPath(); g.ellipse(0, -4, 11.6, 9, 0, Math.PI, TAU); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(11, -4.2, 6, 1.6, 0.1, 0, TAU); g.fill();
    } else {
      const hg = sil ? col('helmet') : (() => {
        const gr = g.createLinearGradient(0, -16, 0, -2);
        gr.addColorStop(0, '#b8f0e2'); gr.addColorStop(1, LOOK.helmet);
        return gr;
      })();
      g.fillStyle = hg;
      g.beginPath();
      g.moveTo(-13, -2.5);
      g.bezierCurveTo(-13, -19, 13, -20, 14.5, -4.5);
      g.quadraticCurveTo(14.6, -2.6, 12.5, -2.8);
      g.quadraticCurveTo(0, -4.5, -13, -2.5);
      g.closePath();
      g.fill();
      if (!sil) {
        g.strokeStyle = col('helmetSh');
        g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(-12.5, -3); g.quadraticCurveTo(0, -4.8, 12.5, -3); g.stroke();
        g.lineWidth = 1.3;
        for (const vx of [-4, 1, 6]) line(g, vx, -15, vx + 1.5, -11);
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.beginPath(); g.ellipse(-3, -12.5, 5, 1.8, -0.25, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(70,140,128,0.75)';
        g.lineWidth = 0.7;
        line(g, -3, 0, 1.5, 9.5);
      }
    }
    g.restore();
  }

  // 子どもを描く（原点＝車輪の接地点、右向き）
  function draw(g, P, look) {
    const sil = look && look.sil;
    const L = look || LOOK;
    const col = k => sil || L[k] || LOOK[k];
    const K = P.K || skeleton(P);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    wheel(g, -26, -6.4, P.wheelRot || 0, col, sil, P.led);
    wheel(g, 27, -6.4, P.wheelRot || 0, col, sil, P.led);
    g.fillStyle = col('deckSh');
    rrect(g, -33, -13, 56, 5, 2.4); g.fill();
    g.fillStyle = col('deck');
    rrect(g, -33, -14, 56, 3.4, 1.7); g.fill();
    g.strokeStyle = col('deckSh');
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(-26, -6.4, 9, Math.PI * 1.08, Math.PI * 1.72); g.stroke();
    leg(g, K.hipX + 1, K.hipY, K.sLeg, col, true);
    g.strokeStyle = col('columnSh');
    g.lineWidth = 3.8; line(g, 27, -6.4, 20.3, -65);
    if (!sil) { g.strokeStyle = col('column'); g.lineWidth = 1.6; line(g, 27.6, -8, 21, -64); }
    g.strokeStyle = col('columnSh');
    g.lineWidth = 3; line(g, 15.5, -66, 24, -66.4);
    arm(g, K, K.armF, col, true);
    leg(g, K.hipX - 1, K.hipY, K.fLeg, col, false);
    torso(g, K, col, sil);
    // 首のマフラー
    g.save();
    g.translate(K.neckX, K.neckY);
    g.rotate(K.lean);
    g.fillStyle = sil ? (P.scarfCol || sil) : (P.scarfCol || LOOK.scarf);
    rrect(g, -7.2, -1.8, 14.4, 6.6, 3); g.fill();
    if (!sil) {
      g.fillStyle = P.scarfSt || LOOK.scarfSt;
      g.fillRect(-3.5, -1.4, 2.2, 5.8);
      g.fillRect(2, -1.4, 2.2, 5.8);
    }
    g.restore();
    head(g, K, P, col, sil);
    arm(g, K, K.arm, col, false);
  }

  // ------------------------------------------------------------
  //  マフラー（ベルレ積分のひも）
  // ------------------------------------------------------------
  class Scarf {
    constructor(n, seg) {
      this.n = n; this.seg = seg; this.p = []; this.acc = 0; this.t = Math.random() * 10; this.wave = 0;
      for (let i = 0; i < n; i++) this.p.push({ x: 0, y: 0, px: 0, py: 0 });
    }
    reset(x, y) {
      for (let i = 0; i < this.n; i++) { const q = this.p[i]; q.x = q.px = x - i * this.seg; q.y = q.py = y + i * 1.5; }
    }
    shift(dx, dy) { for (const q of this.p) { q.x += dx; q.px += dx; q.y += dy; q.py += dy; } }
    impulse(ix, iy) {
      for (let i = 1; i < this.n; i++) { const q = this.p[i]; const k = i / this.n; q.px -= ix * k; q.py -= iy * k; }
    }
    update(dt, ax, ay, airX, airY, opt) {
      opt = opt || {};
      this.acc += dt;
      const h = 1 / 120;
      let steps = 0;
      while (this.acc >= h && steps < 10) { this.acc -= h; steps++; this.step(h, ax, ay, airX, airY, opt); }
      if (steps >= 10) this.acc = 0;
      this.wave *= Math.exp(-dt * 1.2);
    }
    step(h, ax, ay, airX, airY, opt) {
      const P = this.p, n = this.n;
      this.t += h;
      P[0].px = P[0].x; P[0].py = P[0].y;
      P[0].x = ax; P[0].y = ay;
      const grav = opt.gravity === undefined ? 240 : opt.gravity;
      const drag = opt.drag || 5.5;
      const flutterK = opt.flutter || 0;
      const sc = opt.scale || 1;
      for (let i = 1; i < n; i++) {
        const q = P[i], prev = P[i - 1];
        const vx = (q.x - q.px) / h, vy = (q.y - q.py) / h;
        const rx = airX - vx, ry = airY - vy;
        let fx = rx * drag, fy = ry * drag + grav;
        let sx = q.x - prev.x, sy = q.y - prev.y;
        const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;
        const rel = Math.hypot(airX, airY);
        const ph = this.t * (6 + rel * 0.012 / sc) - i * 0.36;
        const fl = (Math.sin(ph) + 0.3 * Math.sin(ph * 2.3 + 1.1)) * (rel * 0.42 + 70 * sc + flutterK + this.wave * 200 * sc) * Math.pow(i / n, 1.3);
        fx += -sy * fl; fy += sx * fl;
        const nx = q.x + (q.x - q.px) * 0.993 + fx * h * h;
        const ny = q.y + (q.y - q.py) * 0.993 + fy * h * h;
        q.px = q.x; q.py = q.y; q.x = nx; q.y = ny;
      }
      for (let it = 0; it < 2; it++) {
        for (let i = 1; i < n; i++) {
          const a = P[i - 1], b = P[i];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const k = this.seg / d;
          b.x = a.x + dx * k; b.y = a.y + dy * k;
        }
      }
      if (opt.floor) {
        for (let i = 1; i < n; i++) {
          const q = P[i];
          const fy = opt.floor(q.x) - 1;
          if (q.y > fy) { q.y = fy; q.px = lerp(q.px, q.x, 0.3); }
        }
      }
    }
    // 画面へ描く。tx(x), ty(y) は座標変換、w は幅
    draw(g, tx, ty, w, color, stripe, glow, glowCol) {
      const P = this.p, n = this.n;
      const L = [], R = [], C = [];
      for (let i = 0; i < n; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
        let dx = tx(b.x) - tx(a.x), dy = ty(b.y) - ty(a.y);
        const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const tw = Math.abs(Math.cos(this.t * 2.6 + i * 0.42));
        const ww = w * (1 - 0.12 * i / n) * (0.62 + 0.38 * tw) * 0.5;
        const cx = tx(P[i].x), cy = ty(P[i].y);
        C.push([cx, cy]);
        L.push([cx - dy * ww, cy + dx * ww]);
        R.push([cx + dy * ww, cy - dx * ww]);
      }
      if (glow > 0.02) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round'; g.lineJoin = 'round';
        const gc = glowCol || [255, 220, 150];
        for (const pass of [[w * 4.2, 0.12], [w * 2.2, 0.22], [w * 1.1, 0.35]]) {
          g.strokeStyle = css(gc, pass[1] * glow);
          g.lineWidth = pass[0];
          g.beginPath();
          g.moveTo(C[0][0], C[0][1]);
          for (let i = 1; i < n; i++) g.lineTo(C[i][0], C[i][1]);
          g.stroke();
        }
        g.restore();
      }
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(L[0][0], L[0][1]);
      for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]);
      for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
      g.closePath();
      g.fill();
      if (stripe) {
        g.fillStyle = stripe;
        for (const i of [n - 5, n - 3]) {
          const f = 0.55;
          const l0 = L[i], l1 = [lerp(L[i][0], L[i + 1][0], f), lerp(L[i][1], L[i + 1][1], f)];
          const r0 = R[i], r1 = [lerp(R[i][0], R[i + 1][0], f), lerp(R[i][1], R[i + 1][1], f)];
          g.beginPath();
          g.moveTo(l0[0], l0[1]); g.lineTo(l1[0], l1[1]);
          g.lineTo(r1[0], r1[1]); g.lineTo(r0[0], r0[1]);
          g.closePath(); g.fill();
        }
        // 編み目のかげ
        g.strokeStyle = 'rgba(60,10,20,0.22)';
        g.lineWidth = Math.max(0.5, w * 0.08);
        g.beginPath();
        g.moveTo(C[0][0], C[0][1]);
        for (let i = 1; i < n; i++) g.lineTo(C[i][0], C[i][1]);
        g.stroke();
      }
      // ふさ
      const e = C[n - 1], e2 = C[n - 2];
      let dx = e[0] - e2[0], dy = e[1] - e2[1];
      const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      g.strokeStyle = color;
      g.lineWidth = Math.max(0.6, w * 0.13);
      g.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        const ox = -dy * k * w * 0.16, oy = dx * k * w * 0.16;
        const wig = Math.sin(this.t * 9 + k) * w * 0.15;
        g.beginPath();
        g.moveTo(e[0] + ox, e[1] + oy);
        g.lineTo(e[0] + ox + dx * w * 0.8 - dy * wig, e[1] + oy + dy * w * 0.8 + dx * wig);
        g.stroke();
      }
      if (glow > 0.05) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        const sp = GlowSprite([255, 240, 200]);
        for (let k = 0; k < 3; k++) {
          const tpos = ((this.t * 0.6 + k / 3) % 1) * (n - 1);
          const i = Math.floor(tpos), f = tpos - i;
          const x = lerp(C[i][0], C[Math.min(n - 1, i + 1)][0], f), y = lerp(C[i][1], C[Math.min(n - 1, i + 1)][1], f);
          g.globalAlpha = glow * 0.9;
          g.drawImage(sp, x - w * 1.6, y - w * 1.6, w * 3.2, w * 3.2);
        }
        g.restore();
      }
    }
  }

  return { SCALE, LOOK, skeleton, draw, Scarf };
})();
