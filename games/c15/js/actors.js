/* c15 — 登場するもの（女の子・おばあちゃん・うちわ・紙飛行機・風鈴・照明・蚊遣り豚・すいか） */
(function () {
  'use strict';
  const C = window.C15;
  const P = C.P;
  const TAU = Math.PI * 2;

  /* ==================================================================
   *  人物の骨組み
   * ================================================================== */
  const CFG = (C.CFG = {
    girl: {
      seat: 0.08,
      shoulder: [0.0, 0.405],
      up: 0.118,
      fore: 0.112,
      rest: [0.15, 0.395],
      self: [0.155, 0.45],
      R: 0.095,
      handle: 0.055,
      neck: [0.006, 0.462],
      head: [0.0, 0.56],
      fist: 0.019,
    },
    oba: {
      seat: 0.08,
      shoulder: [0.0, 0.53],
      up: 0.165,
      fore: 0.155,
      rest: [0.2, 0.515],
      self: [0.215, 0.575],
      R: 0.118,
      handle: 0.07,
      neck: [0.012, 0.59],
      head: [0.0, 0.69],
      fist: 0.023,
    },
  });

  C.makeChar = function (kind, X, Z, dir) {
    return {
      kind: kind,
      X: X,
      Z: Z,
      dir: dir,
      breath: Math.random() * 10,
      blinkT: 2 + Math.random() * 3,
      blink: 0,
      fanA: 0.12,
      stroke: -1,
      strokeFrom: 0.12,
      strokePow: 1,
      emitted: 0,
      push: 0,
      aim: 0.6,
      aimOff: 0,
      selfB: 0,
      selfPh: 0,
      tilt: 0,
      gaze: 0,
      happy: 0,
      awe: 0,
      hot: 1,
      pig: 0.05,
      pigV: 0,
      sleeve: 0,
      sleeveV: 0,
      bangs: 0,
      hist: [],
      cool: 0,
    };
  };

  function ik(S, H, l1, l2) {
    let dx = H[0] - S[0],
      dy = H[1] - S[1];
    let d = Math.hypot(dx, dy);
    const dmax = (l1 + l2) * 0.995;
    if (d > dmax) {
      H = [S[0] + (dx / d) * dmax, S[1] + (dy / d) * dmax];
      d = dmax;
    }
    const base = Math.atan2(dy, dx);
    const a = Math.acos(C.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const ang = base - a;
    return { E: [S[0] + Math.cos(ang) * l1, S[1] + Math.sin(ang) * l1], H: H };
  }

  C.handPos = function (ch) {
    const cf = CFG[ch.kind];
    let hx = cf.rest[0] + ch.push * 0.04,
      hy = cf.rest[1] + ch.aimOff;
    hx = C.lerp(hx, cf.self[0], ch.selfB);
    hy = C.lerp(hy, cf.self[1] + 0.008 * Math.sin(ch.selfPh), ch.selfB);
    return [hx, hy];
  };

  // うちわの面の中心（ローカル）と向き
  C.fanLocal = function (ch) {
    const cf = CFG[ch.kind];
    const H = C.handPos(ch);
    const a = ch.fanA;
    const h = [Math.sin(a), Math.cos(a)];
    const c = [H[0] + h[0] * (0.035 + cf.R), H[1] + h[1] * (0.035 + cf.R)];
    return { H: H, h: h, c: c, a: a };
  };
  C.fanWorld = function (ch) {
    const f = C.fanLocal(ch);
    return { X: ch.X + ch.dir * f.c[0], Y: CFG[ch.kind].seat + f.c[1], Z: ch.Z };
  };
  C.headWorld = function (ch) {
    const cf = CFG[ch.kind];
    return { X: ch.X + ch.dir * (cf.head[0] + 0.05), Y: cf.seat + cf.head[1], Z: ch.Z };
  };

  /* ==================================================================
   *  座布団
   * ================================================================== */
  C.drawZabuton = function (g, ch) {
    const X = ch.X + ch.dir * 0.04,
      Z = ch.Z,
      w = 0.27,
      h = 0.07;
    const col = ch.kind === 'girl' ? ['#a3404a', '#7a2a31', '#bf5a62', '#5c1d22'] : ['#c39a49', '#94702e', '#dcb866', '#6f5220'];
    // 影
    const sh = P(X, 0, Z);
    g.save();
    g.translate(sh.x, sh.y + 2);
    g.scale(1, 0.2);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, w * 1.5 * sh.s);
    gr.addColorStop(0, 'rgba(40,25,10,0.5)');
    gr.addColorStop(1, 'rgba(40,25,10,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, w * 1.5 * sh.s, 0, TAU);
    g.fill();
    g.restore();
    const q = (x, y, z) => P(X + x, y, Z + z);
    // 角
    const tFL = q(-w, h, -w),
      tFR = q(w, h, -w),
      tBR = q(w, h, w),
      tBL = q(-w, h, w);
    const bFL = q(-w, 0.005, -w),
      bFR = q(w, 0.005, -w),
      bBR = q(w, 0.005, w),
      bBL = q(-w, 0.005, w);
    // 内側の側面（部屋の中央に向いた面）
    const inner = ch.dir > 0 ? [tFR, tBR, bBR, bFR] : [tFL, tBL, bBL, bFL];
    g.beginPath();
    g.moveTo(inner[0].x, inner[0].y);
    g.quadraticCurveTo((inner[0].x + inner[1].x) / 2 + ch.dir * 3, (inner[0].y + inner[1].y) / 2, inner[1].x, inner[1].y);
    g.lineTo(inner[2].x, inner[2].y);
    g.quadraticCurveTo((inner[2].x + inner[3].x) / 2 + ch.dir * 3, (inner[2].y + inner[3].y) / 2, inner[3].x, inner[3].y);
    g.closePath();
    g.fillStyle = col[1];
    g.fill();
    // 前の面（ふっくら丸く）
    const bulge = (h * 0.35) * tFL.s;
    g.beginPath();
    g.moveTo(tFL.x + 2, tFL.y);
    g.lineTo(tFR.x - 2, tFR.y);
    g.quadraticCurveTo(tFR.x + bulge * 0.4, (tFR.y + bFR.y) / 2, bFR.x - 4, bFR.y);
    g.quadraticCurveTo((bFR.x + bFL.x) / 2, bFR.y + bulge * 0.3, bFL.x + 4, bFL.y);
    g.quadraticCurveTo(tFL.x - bulge * 0.4, (tFL.y + bFL.y) / 2, tFL.x + 2, tFL.y);
    g.closePath();
    const fg = g.createLinearGradient(0, tFL.y, 0, bFL.y);
    fg.addColorStop(0, col[0]);
    fg.addColorStop(1, col[3]);
    g.fillStyle = fg;
    g.fill();
    // 上の面（まんなかがふくらむ）
    g.beginPath();
    const c = q(0, h + 0.012, 0);
    g.moveTo(tFL.x + 3, tFL.y);
    g.quadraticCurveTo(c.x, tFL.y + 2, tFR.x - 3, tFR.y);
    g.quadraticCurveTo(tFR.x + 2, (tFR.y + tBR.y) / 2, tBR.x - 2, tBR.y);
    g.quadraticCurveTo(c.x, tBR.y - 3, tBL.x + 2, tBL.y);
    g.quadraticCurveTo(tBL.x - 2, (tBL.y + tFL.y) / 2, tFL.x + 3, tFL.y);
    g.closePath();
    const tg = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, (tFR.x - tFL.x) * 0.6);
    tg.addColorStop(0, col[2]);
    tg.addColorStop(1, col[0]);
    g.fillStyle = tg;
    g.fill();
    // ふちのパイピング
    g.strokeStyle = 'rgba(255,235,210,0.35)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(tFL.x + 3, tFL.y);
    g.quadraticCurveTo(c.x, tFL.y + 2, tFR.x - 3, tFR.y);
    g.stroke();
    // 綴じ糸
    g.strokeStyle = 'rgba(255,240,220,0.85)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(c.x - 5, c.y - 1);
    g.lineTo(c.x + 5, c.y + 1);
    g.moveTo(c.x + 3, c.y - 2);
    g.lineTo(c.x - 3, c.y + 2);
    g.stroke();
  };

  /* ==================================================================
   *  うちわ
   * ================================================================== */
  function fanOutline(g, R) {
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const th = (i / 48) * TAU;
      const s = Math.sin(th);
      let r = R * (1 - 0.1 * Math.pow(Math.max(0, -s), 4));
      const u = Math.cos(th) * r * (1 + 0.03 * Math.max(0, s));
      const v = s * r * (s < 0 ? 0.92 : 1);
      if (i === 0) g.moveTo(u, v);
      else g.lineTo(u, v);
    }
    g.closePath();
  }

  function drawFanDesign(g, kind, R) {
    if (kind === 'girl') {
      // 白い紙に赤い金魚と水紋
      g.strokeStyle = 'rgba(70,140,210,0.65)';
      g.lineWidth = R * 0.045;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.ellipse(-R * 0.15 + k * R * 0.2, -R * 0.35 + k * R * 0.12, R * 0.25, R * 0.07, 0, 0, TAU);
        g.stroke();
      }
      const fish = (x, y, s, rot) => {
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.fillStyle = '#e23b2b';
        g.beginPath();
        g.ellipse(0, 0, s * 0.55, s * 0.32, 0, 0, TAU);
        g.fill();
        g.beginPath();
        g.moveTo(-s * 0.45, 0);
        g.quadraticCurveTo(-s * 0.9, -s * 0.55, -s * 1.15, -s * 0.3);
        g.quadraticCurveTo(-s * 0.85, 0, -s * 1.15, s * 0.35);
        g.quadraticCurveTo(-s * 0.9, s * 0.55, -s * 0.45, 0);
        g.fillStyle = 'rgba(240,80,60,0.85)';
        g.fill();
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(s * 0.3, s * 0.05, s * 0.09, 0, TAU);
        g.fill();
        g.fillStyle = '#222';
        g.beginPath();
        g.arc(s * 0.32, s * 0.05, s * 0.05, 0, TAU);
        g.fill();
        g.restore();
      };
      fish(R * 0.05, R * 0.18, R * 0.55, 0.25);
      fish(-R * 0.35, -R * 0.08, R * 0.32, -0.3);
    } else {
      // 渋うちわ：骨が透ける茶色
      g.strokeStyle = 'rgba(255,220,160,0.22)';
      g.lineWidth = R * 0.03;
      for (let k = -9; k <= 9; k++) {
        const a = Math.PI / 2 + k * 0.165;
        g.beginPath();
        g.moveTo(0, -R * 0.85);
        g.lineTo(Math.cos(a) * R * 1.1, -R * 0.85 + Math.sin(a) * R * 1.9);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,240,210,0.16)';
      g.beginPath();
      g.arc(R * 0.25, R * 0.3, R * 0.22, 0, TAU);
      g.fill();
    }
  }

  // ローカル座標（y上向き）で描く
  function drawUchiwa(g, ch, a, center, alpha, withDesign) {
    const cf = CFG[ch.kind];
    const R = cf.R;
    const h = [Math.sin(a), Math.cos(a)];
    const p = [Math.cos(a), -Math.sin(a)];
    const fs = 0.5 + 0.14 * Math.sin(a + 0.4);
    g.save();
    g.globalAlpha = alpha;
    // 柄
    const bot = [center[0] - h[0] * (R + 0.035 + 0.06), center[1] - h[1] * (R + 0.035 + 0.06)];
    const top = [center[0] - h[0] * R * 0.75, center[1] - h[1] * R * 0.75];
    if (withDesign) {
      g.strokeStyle = ch.kind === 'girl' ? '#d8b77a' : '#6e4a26';
      g.lineWidth = 0.011;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(bot[0], bot[1]);
      g.lineTo(top[0], top[1]);
      g.stroke();
    }
    g.transform(p[0] * fs, p[1] * fs, h[0], h[1], center[0], center[1]);
    fanOutline(g, R);
    if (ch.kind === 'girl') {
      const gr = g.createLinearGradient(-R, 0, R, 0);
      gr.addColorStop(0, '#f4f0e6');
      gr.addColorStop(1, '#ddd6c7');
      g.fillStyle = withDesign ? gr : 'rgba(240,236,226,1)';
    } else {
      const gr = g.createLinearGradient(-R, 0, R, 0);
      gr.addColorStop(0, '#9b6432');
      gr.addColorStop(1, '#6f4220');
      g.fillStyle = withDesign ? gr : 'rgba(130,85,45,1)';
    }
    g.fill();
    if (withDesign) {
      g.save();
      g.clip();
      drawFanDesign(g, ch.kind, R);
      // 骨（girl のうちわは紙越しにうっすら）
      if (ch.kind === 'girl') {
        g.strokeStyle = 'rgba(150,120,80,0.18)';
        g.lineWidth = R * 0.02;
        for (let k = -8; k <= 8; k++) {
          const aa = Math.PI / 2 + k * 0.18;
          g.beginPath();
          g.moveTo(0, -R * 0.85);
          g.lineTo(Math.cos(aa) * R * 1.2, -R * 0.85 + Math.sin(aa) * R * 2);
          g.stroke();
        }
      }
      g.restore();
      fanOutline(g, R);
      g.strokeStyle = ch.kind === 'girl' ? 'rgba(150,110,70,0.8)' : 'rgba(60,35,15,0.9)';
      g.lineWidth = 0.006 / fs;
      g.stroke();
    }
    g.restore();
  }

  /* ==================================================================
   *  女の子
   * ================================================================== */
  const SKIN = '#f5d2b6',
    SKIN_D = '#e2ad8e',
    HAIR = '#2a1c15';

  const GIRL_BODY = [
    [0.03, 0.458],
    [0.052, 0.432],
    [0.067, 0.39],
    [0.073, 0.33],
    [0.071, 0.27],
    [0.076, 0.2],
    [0.072, 0.163],
    [0.13, 0.152],
    [0.19, 0.137],
    [0.219, 0.1],
    [0.216, 0.04],
    [0.19, 0.004],
    [0.0, 0.0],
    [-0.11, 0.0],
    [-0.14, 0.03],
    [-0.146, 0.08],
    [-0.127, 0.15],
    [-0.097, 0.21],
    [-0.09, 0.28],
    [-0.092, 0.35],
    [-0.077, 0.403],
    [-0.042, 0.44],
    [-0.018, 0.458],
  ];
  const OBA_BODY = [
    [0.04, 0.588],
    [0.072, 0.556],
    [0.096, 0.5],
    [0.102, 0.43],
    [0.097, 0.36],
    [0.1, 0.25],
    [0.094, 0.2],
    [0.17, 0.186],
    [0.24, 0.166],
    [0.272, 0.12],
    [0.268, 0.05],
    [0.236, 0.004],
    [0.0, 0.0],
    [-0.14, 0.0],
    [-0.176, 0.035],
    [-0.182, 0.1],
    [-0.157, 0.18],
    [-0.123, 0.26],
    [-0.113, 0.36],
    [-0.114, 0.46],
    [-0.097, 0.53],
    [-0.052, 0.574],
    [-0.02, 0.59],
  ];

  function bodyPath(g, pts) {
    g.beginPath();
    C.smoothPath(g, pts, true);
  }

  function rimLight(g, pts, w, a) {
    g.save();
    bodyPath(g, pts);
    g.clip();
    g.strokeStyle = 'rgba(255,232,190,' + a + ')';
    g.lineWidth = w;
    g.translate(0, 0.004);
    bodyPath(g, pts);
    g.stroke();
    g.restore();
  }

  function flower5(g, x, y, r, col) {
    g.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      g.beginPath();
      g.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.48, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#f7d65a';
    g.beginPath();
    g.arc(x, y, r * 0.3, 0, TAU);
    g.fill();
  }

  function drawGirlBody(g, ch) {
    // 足の裏（正座）
    g.fillStyle = SKIN;
    g.beginPath();
    g.ellipse(-0.142, 0.026, 0.024, 0.02, -0.3, 0, TAU);
    g.fill();
    g.fillStyle = SKIN_D;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(-0.158 + i * 0.002, 0.04 - i * 0.008, 0.0045, 0, TAU);
      g.fill();
    }
    // 浴衣
    bodyPath(g, GIRL_BODY);
    g.fillStyle = '#22305c';
    g.fill();
    g.save();
    bodyPath(g, GIRL_BODY);
    g.clip();
    // 柄（ピンクと白の花）
    const r = C.rng(31);
    for (let y = 0.0; y < 0.47; y += 0.045) {
      for (let x = -0.16; x < 0.24; x += 0.05) {
        const xx = x + (r() - 0.5) * 0.02 + ((y * 22) % 2 ? 0.025 : 0),
          yy = y + (r() - 0.5) * 0.015;
        if (yy > 0.21 && yy < 0.3) continue;
        flower5(g, xx, yy, 0.011 + r() * 0.004, r() < 0.5 ? '#f3a0ba' : '#f3efe6');
      }
    }
    // 陰影
    const sg = g.createLinearGradient(0, 0.46, 0, 0.0);
    sg.addColorStop(0, 'rgba(255,240,220,0.10)');
    sg.addColorStop(0.5, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(10,10,30,0.35)');
    g.fillStyle = sg;
    g.fillRect(-0.2, 0, 0.45, 0.47);
    // 兵児帯
    const og = g.createLinearGradient(0, 0.29, 0, 0.215);
    og.addColorStop(0, '#f5a3b7');
    og.addColorStop(1, '#e05a78');
    g.fillStyle = og;
    g.fillRect(-0.2, 0.215, 0.45, 0.077);
    g.strokeStyle = 'rgba(160,40,70,0.35)';
    g.lineWidth = 0.003;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(-0.1, 0.228 + k * 0.016);
      g.quadraticCurveTo(0.0, 0.232 + k * 0.016 + 0.004, 0.09, 0.226 + k * 0.016);
      g.stroke();
    }
    // ひざの布のしわ
    g.strokeStyle = 'rgba(0,0,20,0.35)';
    g.lineWidth = 0.004;
    g.beginPath();
    g.moveTo(0.075, 0.16);
    g.quadraticCurveTo(0.12, 0.12, 0.2, 0.12);
    g.moveTo(0.05, 0.06);
    g.quadraticCurveTo(0.12, 0.05, 0.19, 0.03);
    g.stroke();
    g.restore();
    rimLight(g, GIRL_BODY, 0.012, 0.35);
    // 衿
    g.strokeStyle = '#17213f';
    g.lineWidth = 0.012;
    g.beginPath();
    g.moveTo(0.026, 0.455);
    g.quadraticCurveTo(0.05, 0.39, 0.066, 0.3);
    g.stroke();
    // 帯のリボン（背中）
    const rb = (x, y, rx, ry, rot) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      const gr = g.createRadialGradient(-rx * 0.2, ry * 0.3, 0, 0, 0, Math.max(rx, ry));
      gr.addColorStop(0, '#fbc3cf');
      gr.addColorStop(1, '#e46683');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(170,40,80,0.3)';
      g.lineWidth = 0.003;
      g.beginPath();
      g.moveTo(-rx * 0.7, 0);
      g.quadraticCurveTo(0, ry * 0.4, rx * 0.7, -ry * 0.1);
      g.stroke();
      g.restore();
    };
    const sw = ch.sleeve * 0.3;
    rb(-0.135 - sw * 0.02, 0.215, 0.016, 0.04, 0.3 + sw);
    rb(-0.128, 0.325, 0.045, 0.033, -0.45);
    rb(-0.13, 0.265, 0.041, 0.029, 0.45);
    rb(-0.098, 0.292, 0.02, 0.024, 0);
  }

  function drawOutlinePts(g, pts, fill) {
    g.beginPath();
    C.smoothPath(g, pts, true);
    g.fillStyle = fill;
    g.fill();
  }

  const GIRL_HEAD = [
    [0.0, 0.649],
    [0.05, 0.638],
    [0.078, 0.612],
    [0.086, 0.585],
    [0.087, 0.566],
    [0.095, 0.547],
    [0.103, 0.536],
    [0.092, 0.527],
    [0.094, 0.516],
    [0.088, 0.508],
    [0.091, 0.499],
    [0.083, 0.485],
    [0.068, 0.471],
    [0.045, 0.467],
    [0.02, 0.47],
    [-0.03, 0.476],
    [-0.075, 0.5],
    [-0.093, 0.55],
    [-0.081, 0.61],
    [-0.045, 0.641],
  ];

  function drawEye(g, ch, x, y, size, kind) {
    const closed = Math.max(ch.blink, ch.happy * 0.95);
    if (closed > 0.55) {
      // にっこり閉じた目
      g.strokeStyle = '#2b1a12';
      g.lineWidth = size * 0.32;
      g.lineCap = 'round';
      g.beginPath();
      if (ch.happy > ch.blink) {
        g.moveTo(x - size * 1.0, y - size * 0.05);
        g.quadraticCurveTo(x - size * 0.1, y + size * 0.85, x + size * 0.75, y + size * 0.05);
      } else {
        g.moveTo(x - size * 1.0, y - size * 0.1);
        g.quadraticCurveTo(x - size * 0.1, y - size * 0.45, x + size * 0.75, y - size * 0.05);
      }
      g.stroke();
      return;
    }
    const gaze = ch.gaze;
    // 白目
    g.fillStyle = '#fffaf4';
    g.beginPath();
    g.ellipse(x - size * 0.1, y, size * 0.95, size * 1.05 * (1 - closed), 0, 0, TAU);
    g.fill();
    g.save();
    g.beginPath();
    g.ellipse(x - size * 0.1, y, size * 0.95, size * 1.05 * (1 - closed), 0, 0, TAU);
    g.clip();
    g.fillStyle = kind === 'girl' ? '#3a2216' : '#2b2018';
    g.beginPath();
    g.ellipse(x + size * 0.2, y + gaze * size * 0.35, size * 0.62, size * 0.9, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#120a06';
    g.beginPath();
    g.ellipse(x + size * 0.28, y + gaze * size * 0.35, size * 0.32, size * 0.5, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.arc(x + size * 0.42, y + size * 0.35 + gaze * size * 0.3, size * 0.2, 0, TAU);
    g.fill();
    g.restore();
    // まつげ
    g.strokeStyle = '#1d120c';
    g.lineWidth = size * 0.28;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - size * 1.05, y + size * 0.55 * (1 - closed) - size * 0.1);
    g.quadraticCurveTo(x - size * 0.1, y + size * 1.25 * (1 - closed), x + size * 0.85, y + size * 0.6 * (1 - closed));
    g.stroke();
    if (kind === 'girl') {
      g.beginPath();
      g.moveTo(x - size * 0.95, y + size * 0.6 * (1 - closed));
      g.lineTo(x - size * 1.45, y + size * 0.95 * (1 - closed));
      g.stroke();
    }
  }

  function drawGirlHead(g, ch, t) {
    const cf = CFG.girl;
    // 首
    g.fillStyle = SKIN_D;
    g.beginPath();
    g.moveTo(-0.025, 0.43);
    g.lineTo(0.03, 0.43);
    g.lineTo(0.032, 0.49);
    g.lineTo(-0.03, 0.49);
    g.closePath();
    g.fill();
    g.save();
    g.translate(cf.neck[0], cf.neck[1]);
    g.rotate(ch.tilt);
    g.translate(-cf.neck[0], -cf.neck[1]);

    // 奥のおさげ
    drawPigtail(g, -0.07, 0.585, ch.pig * 0.85 + 0.1, 0.11, '#1c120d', t, ch);
    // 顔
    g.beginPath();
    C.smoothPath(g, GIRL_HEAD, true);
    const fg = g.createRadialGradient(0.04, 0.55, 0.01, 0.0, 0.56, 0.11);
    fg.addColorStop(0, '#fbdcc4');
    fg.addColorStop(1, SKIN_D);
    g.fillStyle = fg;
    g.fill();
    // 後ろ髪
    const hairBack = [
      [0.07, 0.628],
      [0.04, 0.659],
      [-0.012, 0.67],
      [-0.07, 0.648],
      [-0.101, 0.592],
      [-0.099, 0.53],
      [-0.076, 0.488],
      [-0.046, 0.494],
      [-0.03, 0.53],
      [-0.022, 0.572],
      [0.02, 0.598],
      [0.05, 0.602],
    ];
    drawOutlinePts(g, hairBack, HAIR);
    // ほっぺ
    g.beginPath();
    g.ellipse(0.058, 0.516, 0.031, 0.027, 0, 0, TAU);
    g.fillStyle = '#f8d6bd';
    g.fill();
    const blush = 0.25 + 0.35 * ch.hot + 0.2 * ch.happy;
    const bg = g.createRadialGradient(0.058, 0.518, 0, 0.058, 0.518, 0.03);
    bg.addColorStop(0, 'rgba(245,120,120,' + blush + ')');
    bg.addColorStop(1, 'rgba(245,120,120,0)');
    g.fillStyle = bg;
    g.beginPath();
    g.arc(0.058, 0.518, 0.03, 0, TAU);
    g.fill();
    // 耳
    g.fillStyle = '#efc1a2';
    g.beginPath();
    g.ellipse(-0.006, 0.545, 0.017, 0.025, 0.15, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(170,100,80,0.6)';
    g.lineWidth = 0.003;
    g.beginPath();
    g.arc(-0.004, 0.546, 0.01, -1.2, 1.6);
    g.stroke();
    // 目・まゆ
    drawEye(g, ch, 0.067, 0.556, 0.0115, 'girl');
    g.strokeStyle = 'rgba(70,40,25,0.75)';
    g.lineWidth = 0.0035;
    g.beginPath();
    g.moveTo(0.054, 0.588 + ch.awe * 0.004);
    g.quadraticCurveTo(0.07, 0.594 + ch.awe * 0.006, 0.083, 0.589);
    g.stroke();
    // 口
    if (ch.awe > 0.3) {
      g.fillStyle = '#8f2f2f';
      g.beginPath();
      g.ellipse(0.087, 0.508, 0.006, 0.006 + ch.awe * 0.004, 0, 0, TAU);
      g.fill();
    } else {
      g.strokeStyle = '#b5544c';
      g.lineWidth = 0.003;
      g.beginPath();
      g.moveTo(0.078, 0.51 + ch.happy * 0.003);
      g.quadraticCurveTo(0.086, 0.505 - ch.happy * 0.002, 0.091, 0.509);
      g.stroke();
    }
    // 汗（暑いとき）
    if (ch.hot > 0.05) {
      const sy = 0.61 - ((t * 0.01) % 0.03);
      g.fillStyle = 'rgba(200,230,255,' + 0.75 * ch.hot + ')';
      g.beginPath();
      g.moveTo(0.032, sy + 0.012);
      g.quadraticCurveTo(0.024, sy - 0.002, 0.032, sy - 0.008);
      g.quadraticCurveTo(0.04, sy - 0.002, 0.032, sy + 0.012);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,' + 0.9 * ch.hot + ')';
      g.beginPath();
      g.arc(0.03, sy - 0.002, 0.002, 0, TAU);
      g.fill();
    }
    // 前髪（風でふわっと持ち上がる）
    const b = ch.bangs;
    const bangs = [
      [0.028, 0.655],
      [0.07, 0.645],
      [0.092 - b * 0.012, 0.616 + b * 0.01],
      [0.095 - b * 0.018, 0.592 + b * 0.022],
      [0.084 - b * 0.012, 0.599 + b * 0.016],
      [0.079 - b * 0.014, 0.588 + b * 0.022],
      [0.067 - b * 0.01, 0.598 + b * 0.014],
      [0.058 - b * 0.01, 0.59 + b * 0.02],
      [0.046, 0.603 + b * 0.01],
      [0.034, 0.622],
    ];
    drawOutlinePts(g, bangs, HAIR);
    // 髪のつや
    g.strokeStyle = 'rgba(255,240,220,0.22)';
    g.lineWidth = 0.007;
    g.beginPath();
    g.arc(-0.01, 0.57, 0.085, 0.55, 1.75);
    g.stroke();
    // 手前のおさげ
    drawPigtail(g, -0.086, 0.572, ch.pig, 0.12, HAIR, t, ch);
    // 髪ゴム（赤い玉）
    for (const o of [
      [-0.088, 0.582],
      [-0.079, 0.569],
    ]) {
      const gr = g.createRadialGradient(o[0] - 0.003, o[1] + 0.003, 0, o[0], o[1], 0.011);
      gr.addColorStop(0, '#ff8f8f');
      gr.addColorStop(1, '#c4182b');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(o[0], o[1], 0.011, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  function drawPigtail(g, x, y, ang, L, col, t, ch) {
    const wig = 0.04 * Math.sin(t * 2 + x * 40) * (0.2 + ch.bangs);
    const a = ang + wig;
    const tipx = x - Math.sin(a) * L,
      tipy = y - Math.cos(a) * L;
    const mx = x - Math.sin(a * 0.6) * L * 0.55 - 0.012,
      my = y - Math.cos(a * 0.6) * L * 0.55;
    const w = 0.019;
    // 太さを持たせた房
    const nx = Math.cos(a),
      ny = -Math.sin(a);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x + nx * w * 0.6, y + ny * w * 0.6);
    g.quadraticCurveTo(mx + nx * w * 1.25, my + ny * w * 1.25, tipx + nx * 0.002, tipy + ny * 0.002);
    g.quadraticCurveTo(tipx - 0.004, tipy - 0.006, tipx - nx * 0.003, tipy - ny * 0.003);
    g.quadraticCurveTo(mx - nx * w * 1.1, my - ny * w * 1.1, x - nx * w * 0.6, y - ny * w * 0.6);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,240,220,0.14)';
    g.lineWidth = 0.004;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(mx + nx * 0.006, my + ny * 0.006, tipx, tipy);
    g.stroke();
  }

  /* ==================================================================
   *  おばあちゃん
   * ================================================================== */
  const OBA_HEAD = [
    [0.0, 0.792],
    [0.055, 0.781],
    [0.086, 0.75],
    [0.095, 0.716],
    [0.097, 0.697],
    [0.11, 0.673],
    [0.122, 0.656],
    [0.107, 0.645],
    [0.105, 0.633],
    [0.098, 0.625],
    [0.1, 0.615],
    [0.094, 0.598],
    [0.074, 0.585],
    [0.04, 0.585],
    [0.0, 0.59],
    [-0.04, 0.6],
    [-0.085, 0.64],
    [-0.099, 0.69],
    [-0.086, 0.75],
    [-0.05, 0.781],
  ];

  function drawObaBody(g, ch) {
    g.fillStyle = '#efc8ad';
    g.beginPath();
    g.ellipse(-0.175, 0.03, 0.027, 0.022, -0.3, 0, TAU);
    g.fill();
    bodyPath(g, OBA_BODY);
    g.fillStyle = '#5b7aa3';
    g.fill();
    g.save();
    bodyPath(g, OBA_BODY);
    g.clip();
    // 縞
    for (let x = -0.2; x < 0.3; x += 0.018) {
      g.fillStyle = 'rgba(225,235,245,0.38)';
      g.fillRect(x, 0, 0.004, 0.6);
      g.fillStyle = 'rgba(30,45,80,0.25)';
      g.fillRect(x + 0.009, 0, 0.0025, 0.6);
    }
    const sg = g.createLinearGradient(0, 0.6, 0, 0.0);
    sg.addColorStop(0, 'rgba(255,245,230,0.10)');
    sg.addColorStop(0.5, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(10,15,40,0.35)');
    g.fillStyle = sg;
    g.fillRect(-0.25, 0, 0.55, 0.6);
    // 帯
    g.fillStyle = '#3b3550';
    g.fillRect(-0.25, 0.3, 0.55, 0.13);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(-0.25, 0.3, 0.55, 0.02);
    g.strokeStyle = '#e8e2d4';
    g.lineWidth = 0.006;
    g.beginPath();
    g.moveTo(-0.12, 0.365);
    g.lineTo(0.105, 0.362);
    g.stroke();
    g.strokeStyle = 'rgba(10,15,40,0.35)';
    g.lineWidth = 0.004;
    g.beginPath();
    g.moveTo(0.1, 0.2);
    g.quadraticCurveTo(0.16, 0.15, 0.26, 0.15);
    g.moveTo(0.06, 0.07);
    g.quadraticCurveTo(0.16, 0.06, 0.24, 0.03);
    g.stroke();
    g.restore();
    rimLight(g, OBA_BODY, 0.014, 0.3);
    // お太鼓
    g.fillStyle = '#3b3550';
    g.beginPath();
    g.moveTo(-0.11, 0.27);
    g.lineTo(-0.185, 0.27);
    g.quadraticCurveTo(-0.2, 0.36, -0.185, 0.45);
    g.quadraticCurveTo(-0.15, 0.47, -0.112, 0.45);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 0.004;
    g.stroke();
    // 半衿と衿
    g.strokeStyle = '#f2eee6';
    g.lineWidth = 0.012;
    g.beginPath();
    g.moveTo(0.036, 0.588);
    g.quadraticCurveTo(0.06, 0.53, 0.085, 0.46);
    g.stroke();
    g.strokeStyle = '#3f5a82';
    g.lineWidth = 0.013;
    g.beginPath();
    g.moveTo(0.028, 0.585);
    g.quadraticCurveTo(0.055, 0.5, 0.09, 0.43);
    g.stroke();
  }

  function drawObaHead(g, ch, t) {
    const cf = CFG.oba;
    g.fillStyle = '#e3b59a';
    g.beginPath();
    g.moveTo(-0.03, 0.55);
    g.lineTo(0.035, 0.55);
    g.lineTo(0.04, 0.61);
    g.lineTo(-0.035, 0.61);
    g.closePath();
    g.fill();
    g.save();
    g.translate(cf.neck[0], cf.neck[1]);
    g.rotate(ch.tilt);
    g.translate(-cf.neck[0], -cf.neck[1]);
    // 顔
    g.beginPath();
    C.smoothPath(g, OBA_HEAD, true);
    const fg = g.createRadialGradient(0.05, 0.68, 0.01, 0.0, 0.69, 0.12);
    fg.addColorStop(0, '#f6d3bb');
    fg.addColorStop(1, '#ddab8f');
    g.fillStyle = fg;
    g.fill();
    // 後ろ髪とおだんご
    const hairBack = [
      [0.072, 0.758],
      [0.04, 0.792],
      [-0.02, 0.8],
      [-0.075, 0.78],
      [-0.105, 0.72],
      [-0.1, 0.655],
      [-0.075, 0.615],
      [-0.045, 0.625],
      [-0.03, 0.66],
      [-0.02, 0.7],
      [0.02, 0.728],
      [0.055, 0.738],
    ];
    drawOutlinePts(g, hairBack, '#b9b4ab');
    const bun = g.createRadialGradient(-0.105, 0.765, 0.005, -0.1, 0.755, 0.05);
    bun.addColorStop(0, '#d6d1c8');
    bun.addColorStop(1, '#9f9a91');
    g.fillStyle = bun;
    g.beginPath();
    g.ellipse(-0.103, 0.752, 0.045, 0.04, 0.3, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(110,100,90,0.5)';
    g.lineWidth = 0.003;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(-0.103, 0.752, 0.012 + k * 0.009, 0.3 + k, 2.5 + k);
      g.stroke();
    }
    // かんざし
    g.strokeStyle = '#6b3d1f';
    g.lineWidth = 0.006;
    g.beginPath();
    g.moveTo(-0.15, 0.78);
    g.lineTo(-0.06, 0.73);
    g.stroke();
    g.fillStyle = '#c23b3b';
    g.beginPath();
    g.arc(-0.152, 0.781, 0.008, 0, TAU);
    g.fill();
    const blush = 0.18 + 0.2 * ch.hot + 0.12 * ch.happy;
    const bg = g.createRadialGradient(0.066, 0.645, 0, 0.066, 0.645, 0.028);
    bg.addColorStop(0, 'rgba(235,120,110,' + blush + ')');
    bg.addColorStop(1, 'rgba(235,120,110,0)');
    g.fillStyle = bg;
    g.beginPath();
    g.arc(0.066, 0.645, 0.028, 0, TAU);
    g.fill();
    // 耳
    g.fillStyle = '#e4b598';
    g.beginPath();
    g.ellipse(-0.006, 0.672, 0.018, 0.03, 0.15, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(160,95,75,0.6)';
    g.lineWidth = 0.003;
    g.beginPath();
    g.arc(-0.004, 0.673, 0.011, -1.2, 1.6);
    g.stroke();
    // 目（いつもにこにこ）
    const eyeOpen = ch.awe > 0.3 && ch.blink < 0.5;
    g.strokeStyle = '#3a2a20';
    g.lineCap = 'round';
    g.lineWidth = 0.0035;
    g.beginPath();
    if (eyeOpen) {
      g.fillStyle = '#2b2018';
      g.ellipse(0.08, 0.692, 0.005, 0.007, 0, 0, TAU);
      g.fill();
    } else {
      g.moveTo(0.069, 0.694);
      g.quadraticCurveTo(0.079, 0.684, 0.089, 0.692);
      g.stroke();
    }
    // 目じりのしわ・ほうれい線
    g.strokeStyle = 'rgba(150,90,70,0.45)';
    g.lineWidth = 0.0025;
    g.beginPath();
    g.moveTo(0.066, 0.688);
    g.lineTo(0.058, 0.682);
    g.moveTo(0.066, 0.694);
    g.lineTo(0.057, 0.696);
    g.moveTo(0.094, 0.64);
    g.quadraticCurveTo(0.085, 0.628, 0.09, 0.615);
    g.stroke();
    // まゆ
    g.strokeStyle = 'rgba(150,140,130,0.9)';
    g.lineWidth = 0.004;
    g.beginPath();
    g.moveTo(0.066, 0.717);
    g.quadraticCurveTo(0.08, 0.722, 0.093, 0.716);
    g.stroke();
    // 口
    if (ch.awe > 0.3) {
      g.fillStyle = '#7a2c2a';
      g.beginPath();
      g.ellipse(0.097, 0.622, 0.005, 0.006 + ch.awe * 0.003, 0, 0, TAU);
      g.fill();
    } else {
      g.strokeStyle = '#a3564c';
      g.lineWidth = 0.003;
      g.beginPath();
      g.moveTo(0.086, 0.626);
      g.quadraticCurveTo(0.094, 0.618, 0.101, 0.624);
      g.stroke();
    }
    // めがね
    g.strokeStyle = '#b08a3e';
    g.lineWidth = 0.003;
    g.beginPath();
    g.moveTo(0.095, 0.697);
    g.lineTo(0.003, 0.69);
    g.stroke();
    g.beginPath();
    g.ellipse(0.1, 0.69, 0.006, 0.02, 0.05, 0, TAU);
    g.fillStyle = 'rgba(220,240,255,0.25)';
    g.fill();
    g.stroke();
    // 前髪（なでつけ）
    const b = ch.bangs;
    const front = [
      [0.03, 0.79],
      [0.07, 0.774],
      [0.09 - b * 0.006, 0.752 + b * 0.006],
      [0.08, 0.742],
      [0.055, 0.748],
      [0.03, 0.742],
      [0.0, 0.735],
      [-0.03, 0.75],
      [-0.02, 0.79],
    ];
    drawOutlinePts(g, front, '#c6c1b8');
    g.strokeStyle = 'rgba(120,112,104,0.5)';
    g.lineWidth = 0.0025;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.moveTo(0.075 - k * 0.012, 0.77 - k * 0.002);
      g.quadraticCurveTo(0.0 - k * 0.01, 0.79 - k * 0.006, -0.09 + k * 0.005, 0.74 - k * 0.01);
      g.stroke();
    }
    // ほつれ毛
    g.strokeStyle = 'rgba(200,195,185,0.8)';
    g.lineWidth = 0.002;
    g.beginPath();
    g.moveTo(0.02, 0.73);
    g.quadraticCurveTo(0.012 - b * 0.02, 0.7, 0.018 - b * 0.03, 0.68 + b * 0.01);
    g.stroke();
    g.restore();
  }

  /* ==================================================================
   *  腕とうちわ（手前の腕）
   * ================================================================== */
  function drawArm(g, ch, cf, skin, sleeveCol, sleeveCol2) {
    const f = C.fanLocal(ch);
    const res = ik(cf.shoulder, f.H, cf.up, cf.fore);
    const E = res.E,
      H = res.H;
    const S = cf.shoulder;
    // うちわの残像
    for (let i = 0; i < ch.hist.length; i++) {
      const a = ch.hist[i];
      const hh = [Math.sin(a), Math.cos(a)];
      const c = [H[0] + hh[0] * (0.035 + cf.R), H[1] + hh[1] * (0.035 + cf.R)];
      drawUchiwa(g, ch, a, c, 0.12 - i * 0.03, false);
    }
    // 前腕
    g.strokeStyle = skin;
    g.lineCap = 'round';
    g.lineWidth = ch.kind === 'girl' ? 0.03 : 0.036;
    g.beginPath();
    g.moveTo(E[0], E[1]);
    g.lineTo(H[0], H[1]);
    g.stroke();
    // 袖（たもと）
    const ux = E[0] - S[0],
      uy = E[1] - S[1];
    const ul = Math.hypot(ux, uy);
    const fx = H[0] - E[0],
      fy = H[1] - E[1];
    const fl = Math.hypot(fx, fy);
    const open = [E[0] + (fx / fl) * fl * 0.35, E[1] + (fy / fl) * fl * 0.35];
    const drop = ch.kind === 'girl' ? 0.15 : 0.19;
    const sw = ch.sleeve;
    const hang = [open[0] - 0.01 + Math.sin(sw) * drop * 0.6, open[1] - drop * Math.cos(sw * 0.5)];
    const hangB = [S[0] - 0.015 + Math.sin(sw) * drop * 0.4, Math.min(S[1], E[1]) - drop * 0.95 * Math.cos(sw * 0.5)];
    g.beginPath();
    g.moveTo(S[0] - 0.03, S[1] + 0.02);
    g.quadraticCurveTo(S[0] + ux * 0.5, S[1] + uy * 0.5 + 0.03, open[0], open[1] + 0.02);
    g.quadraticCurveTo(open[0] + 0.012, (open[1] + hang[1]) / 2, hang[0], hang[1] + 0.02);
    g.quadraticCurveTo(hang[0] - 0.005, hang[1], hang[0] - 0.03, hang[1]);
    g.quadraticCurveTo((hang[0] + hangB[0]) / 2, (hang[1] + hangB[1]) / 2 - 0.01, hangB[0] + 0.02, hangB[1]);
    g.quadraticCurveTo(hangB[0] - 0.01, hangB[1], hangB[0] - 0.012, hangB[1] + 0.03);
    g.quadraticCurveTo(S[0] - 0.04, (S[1] + hangB[1]) / 2, S[0] - 0.03, S[1] + 0.02);
    g.closePath();
    g.fillStyle = sleeveCol;
    g.fill();
    g.save();
    g.clip();
    if (ch.kind === 'girl') {
      const r = C.rng(77);
      for (let y = 0.15; y < 0.5; y += 0.04)
        for (let x = -0.08; x < 0.25; x += 0.045) flower5(g, x + (r() - 0.5) * 0.02, y + (r() - 0.5) * 0.015, 0.011, r() < 0.5 ? '#f3a0ba' : '#f3efe6');
    } else {
      for (let x = -0.2; x < 0.35; x += 0.018) {
        g.fillStyle = 'rgba(225,235,245,0.38)';
        g.fillRect(x, 0, 0.004, 0.7);
      }
    }
    const sg = g.createLinearGradient(0, S[1] + 0.04, 0, hang[1]);
    sg.addColorStop(0, 'rgba(255,240,220,0.12)');
    sg.addColorStop(1, 'rgba(10,10,30,0.35)');
    g.fillStyle = sg;
    g.fillRect(-0.2, hang[1] - 0.05, 0.5, 0.5);
    g.restore();
    g.strokeStyle = sleeveCol2;
    g.lineWidth = 0.004;
    g.beginPath();
    g.moveTo(open[0], open[1] + 0.02);
    g.quadraticCurveTo(open[0] + 0.012, (open[1] + hang[1]) / 2, hang[0], hang[1] + 0.02);
    g.stroke();
    // うちわ
    drawUchiwa(g, ch, f.a, f.c, 1, true);
    // 手（にぎりこぶし）
    const r = cf.fist;
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(H[0], H[1], r * 1.05, r * 0.95, f.a, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(160,90,70,0.5)';
    g.lineWidth = 0.0025;
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      const ox = Math.cos(f.a) * r * 0.55,
        oy = -Math.sin(f.a) * r * 0.55;
      const hx = Math.sin(f.a) * k * r * 0.5,
        hy = Math.cos(f.a) * k * r * 0.5;
      g.moveTo(H[0] + hx + ox * 0.2, H[1] + hy + oy * 0.2);
      g.lineTo(H[0] + hx + ox, H[1] + hy + oy);
      g.stroke();
    }
  }

  C.drawChar = function (g, ch, t) {
    const cf = CFG[ch.kind];
    const base = P(ch.X, cf.seat, ch.Z);
    g.save();
    g.translate(base.x, base.y);
    g.scale(base.s * ch.dir, -base.s);
    const br = 1 + 0.01 * Math.sin(ch.breath);
    g.scale(1, br);
    if (ch.kind === 'girl') {
      drawGirlBody(g, ch);
      drawGirlHead(g, ch, t);
      drawArm(g, ch, cf, '#f2c9ab', '#22305c', '#17213f');
    } else {
      drawObaBody(g, ch);
      drawObaHead(g, ch, t);
      drawArm(g, ch, cf, '#ecc1a4', '#5b7aa3', '#3f5a82');
    }
    g.restore();
  };

  /* ==================================================================
   *  紙飛行機
   * ================================================================== */
  const PL_V = {
    N: [0.16, 0, 0],
    TC: [-0.16, 0, 0],
    TL: [-0.16, 0.018, -0.11],
    TR: [-0.16, 0.018, 0.11],
    K: [-0.142, -0.044, 0],
    FL: [-0.16, 0.008, -0.037],
    FR: [-0.16, 0.008, 0.037],
  };
  const PL_F = [
    { v: ['N', 'TC', 'TL'], c: [255, 254, 248], fold: ['N', 'FL'], deco: 'L' },
    { v: ['N', 'TR', 'TC'], c: [255, 254, 248], fold: ['N', 'FR'], deco: 'R' },
    { v: ['N', 'K', 'TC'], c: [242, 240, 230], off: -0.002 },
    { v: ['N', 'TC', 'K'], c: [242, 240, 230], off: 0.002 },
  ];

  function rot(pl, v) {
    let x = v[0],
      y = v[1],
      z = v[2];
    // roll (X軸)
    let c = Math.cos(pl.roll),
      s = Math.sin(pl.roll);
    let y1 = y * c - z * s,
      z1 = y * s + z * c;
    y = y1;
    z = z1;
    // pitch (Z軸)
    c = Math.cos(pl.pitch);
    s = Math.sin(pl.pitch);
    let x1 = x * c - y * s;
    y1 = x * s + y * c;
    x = x1;
    y = y1;
    // yaw (Y軸)
    c = Math.cos(pl.yaw);
    s = Math.sin(pl.yaw);
    x1 = x * c + z * s;
    z1 = -x * s + z * c;
    return [x1, y, z1];
  }

  C.planeWorldPts = function (pl) {
    const out = {};
    for (const k in PL_V) {
      const r = rot(pl, PL_V[k]);
      out[k] = [pl.x + r[0], pl.y + r[1], pl.z + r[2]];
    }
    return out;
  };

  C.drawPlaneShadow = function (g, pl) {
    const f = P(pl.x, 0, pl.z);
    const h = pl.y;
    const a = 0.32 * C.clamp(1 - h / 2.4, 0, 1);
    if (a <= 0.01) return;
    const r = (0.1 + h * 0.06) * f.s;
    g.save();
    g.translate(f.x, f.y);
    g.scale(1, 0.22);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, 'rgba(40,25,10,' + a + ')');
    gr.addColorStop(1, 'rgba(40,25,10,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.restore();
  };

  C.drawPlane = function (g, pl) {
    const W = C.planeWorldPts(pl);
    const faces = [];
    for (const f of PL_F) {
      const pts = f.v.map((k) => {
        const w = W[k];
        return [w[0], w[1], w[2] + (f.off || 0)];
      });
      const zAvg = (pts[0][2] + pts[1][2] + pts[2][2]) / 3;
      // 法線
      const ax = pts[1][0] - pts[0][0],
        ay = pts[1][1] - pts[0][1],
        az = pts[1][2] - pts[0][2];
      const bx = pts[2][0] - pts[0][0],
        by = pts[2][1] - pts[0][1],
        bz = pts[2][2] - pts[0][2];
      let nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      // カメラ方向（カメラ→面）
      const vx = pts[0][0],
        vy = pts[0][1] - C.CAM.y,
        vz = pts[0][2];
      const facing = nx * vx + ny * vy + nz * vz < 0;
      if (!facing) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const L = [0.1, 0.85, 0.5];
      const lam = C.clamp(nx * L[0] + ny * L[1] + nz * L[2], 0, 1);
      faces.push({ f: f, pts: pts, z: zAvg, shade: 0.74 + 0.26 * lam, front: facing });
    }
    faces.sort((a, b) => b.z - a.z);
    for (const F of faces) {
      const pp = F.pts.map((w) => P(w[0], w[1], w[2]));
      g.beginPath();
      g.moveTo(pp[0].x, pp[0].y);
      g.lineTo(pp[1].x, pp[1].y);
      g.lineTo(pp[2].x, pp[2].y);
      g.closePath();
      const c = F.f.c.map((v) => v * F.shade * (F.front ? 1 : 0.93));
      g.fillStyle = C.css([c[0] * pl.tint[0], c[1] * pl.tint[1], c[2] * pl.tint[2]]);
      g.fill();
      g.strokeStyle = 'rgba(105,92,72,0.75)';
      g.lineWidth = 1.15;
      g.stroke();
      if (F.f.fold) {
        const a = P(W[F.f.fold[0]][0], W[F.f.fold[0]][1], W[F.f.fold[0]][2]);
        const b = P(W[F.f.fold[1]][0], W[F.f.fold[1]][1], W[F.f.fold[1]][2]);
        g.strokeStyle = 'rgba(150,140,120,0.45)';
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
      if (F.f.deco) {
        // クレヨンで描いたお日さま（右の翼）と ハート（左の翼）
        const side = F.f.deco === 'R' ? 1 : -1;
        const pts = [];
        const cx = -0.08,
          cz = side * 0.052;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU;
          const r = side > 0 ? 0.021 : 0.017 * (1 + 0.25 * Math.sin(a * 2));
          const v = rot(pl, [cx + Math.cos(a) * r, 0.0105, cz + Math.sin(a) * r]);
          pts.push(P(pl.x + v[0], pl.y + v[1], pl.z + v[2]));
        }
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.closePath();
        g.fillStyle = side > 0 ? 'rgba(240,80,50,0.85)' : 'rgba(80,140,230,0.8)';
        g.fill();
      }
    }
  };

  /* ==================================================================
   *  風鈴
   * ================================================================== */
  function bellPath(g, R, H) {
    g.beginPath();
    g.moveTo(-R * 0.2, 0);
    g.bezierCurveTo(-R * 0.75, 0.0, -R * 1.02, H * 0.45, -R, H);
    g.lineTo(R, H);
    g.bezierCurveTo(R * 1.02, H * 0.45, R * 0.75, 0.0, R * 0.2, 0);
    g.closePath();
  }

  function bellPattern(g, kind, R, H) {
    switch (kind) {
      case 0: // 金魚
        for (const f of [
          [-R * 0.35, H * 0.55, 1],
          [R * 0.4, H * 0.7, -1],
        ]) {
          g.save();
          g.translate(f[0], f[1]);
          g.scale(f[2], 1);
          g.fillStyle = 'rgba(225,50,40,0.9)';
          g.beginPath();
          g.ellipse(0, 0, R * 0.26, R * 0.15, 0, 0, TAU);
          g.fill();
          g.beginPath();
          g.moveTo(-R * 0.2, 0);
          g.lineTo(-R * 0.48, -R * 0.16);
          g.lineTo(-R * 0.42, 0);
          g.lineTo(-R * 0.48, R * 0.16);
          g.closePath();
          g.fill();
          g.restore();
        }
        g.strokeStyle = 'rgba(60,130,210,0.7)';
        g.lineWidth = R * 0.07;
        g.beginPath();
        g.moveTo(-R, H * 0.92);
        for (let x = -R; x <= R; x += R * 0.25) g.lineTo(x, H * 0.92 + Math.sin(x * 20) * R * 0.05);
        g.stroke();
        break;
      case 1: // 朝顔
        for (const f of [
          [-R * 0.4, H * 0.6, '#4b4ad0'],
          [R * 0.35, H * 0.45, '#d7458c'],
        ]) {
          const gr = g.createRadialGradient(f[0], f[1], 0, f[0], f[1], R * 0.3);
          gr.addColorStop(0, '#fff');
          gr.addColorStop(1, f[2]);
          g.fillStyle = gr;
          g.beginPath();
          g.arc(f[0], f[1], R * 0.3, 0, TAU);
          g.fill();
        }
        g.fillStyle = 'rgba(80,150,60,0.85)';
        g.beginPath();
        g.ellipse(R * 0.1, H * 0.85, R * 0.22, R * 0.1, -0.5, 0, TAU);
        g.fill();
        break;
      case 2: // 花火
        for (const f of [
          [-R * 0.35, H * 0.45, '#ff5a3c'],
          [R * 0.35, H * 0.62, '#3c8cff'],
          [0, H * 0.85, '#ffc800'],
        ]) {
          g.strokeStyle = f[2];
          g.lineWidth = R * 0.05;
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU;
            g.moveTo(f[0] + Math.cos(a) * R * 0.06, f[1] + Math.sin(a) * R * 0.06);
            g.lineTo(f[0] + Math.cos(a) * R * 0.25, f[1] + Math.sin(a) * R * 0.25);
          }
          g.stroke();
        }
        break;
      case 3: // 波
        g.strokeStyle = 'rgba(30,90,200,0.85)';
        g.lineWidth = R * 0.08;
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          for (let x = -R * 1.1; x <= R * 1.1; x += R * 0.1) {
            const y = H * (0.45 + k * 0.2) + Math.sin(x / R * 5 + k) * R * 0.08;
            if (x === -R * 1.1) g.moveTo(x, y);
            else g.lineTo(x, y);
          }
          g.stroke();
        }
        break;
      case 4: // 水玉
        for (let i = 0; i < 9; i++) {
          g.fillStyle = ['#e8413a', '#2f7de0', '#f0b51c'][i % 3];
          g.beginPath();
          g.arc(-R * 0.75 + (i % 4) * R * 0.5 + (Math.floor(i / 4) % 2) * R * 0.25, H * (0.4 + Math.floor(i / 4) * 0.22), R * 0.11, 0, TAU);
          g.fill();
        }
        break;
      default: // 赤い帯と金魚
        g.fillStyle = 'rgba(220,40,40,0.75)';
        g.fillRect(-R, H * 0.08, R * 2, H * 0.12);
        g.fillStyle = 'rgba(240,120,30,0.9)';
        g.beginPath();
        g.ellipse(0, H * 0.62, R * 0.28, R * 0.16, 0.2, 0, TAU);
        g.fill();
        break;
    }
  }

  C.drawFurin = function (g, f, t) {
    const hook = P(f.hx, f.hy, f.hz);
    const s = hook.s;
    const R = 0.074 * s,
      H = 0.09 * s;
    const b1 = [Math.sin(f.th1), Math.cos(f.th1)];
    const top = { x: hook.x + b1[0] * f.L1 * s, y: hook.y + b1[1] * f.L1 * s };
    const b2 = [Math.sin(f.th2), Math.cos(f.th2)];
    // 糸
    g.strokeStyle = 'rgba(70,50,35,0.7)';
    g.lineWidth = Math.max(0.8, 0.0025 * s);
    g.beginPath();
    g.moveTo(hook.x, hook.y);
    g.lineTo(top.x, top.y);
    // 舌から短冊までの糸
    const clap = { x: top.x + b2[0] * 0.094 * s, y: top.y + b2[1] * 0.094 * s };
    const stripTop = { x: top.x + b2[0] * 0.2 * s, y: top.y + b2[1] * 0.2 * s };
    g.moveTo(clap.x, clap.y);
    g.lineTo(stripTop.x, stripTop.y);
    g.stroke();
    // 短冊
    const L = 0.34 * s,
      Wd = 0.082 * s;
    const twist = Math.cos(f.tw);
    const bend = f.bend || 0;
    g.save();
    g.translate(stripTop.x, stripTop.y);
    g.rotate(-f.th2);
    const w2 = (Wd / 2) * Math.max(0.08, Math.abs(twist));
    g.beginPath();
    g.moveTo(-w2, 0);
    g.lineTo(w2, 0);
    g.quadraticCurveTo(w2 + bend * L * 0.25, L * 0.5, w2 + bend * L * 0.3, L);
    g.lineTo(-w2 + bend * L * 0.3, L);
    g.quadraticCurveTo(-w2 + bend * L * 0.25, L * 0.5, -w2, 0);
    g.closePath();
    const sc = C.hex(f.strip);
    const shade = twist >= 0 ? 1 : 0.82;
    const grd = g.createLinearGradient(0, 0, 0, L);
    grd.addColorStop(0, C.css(sc.map((v) => v * shade)));
    grd.addColorStop(1, C.css(sc.map((v) => v * shade * 0.9)));
    g.fillStyle = grd;
    g.fill();
    g.strokeStyle = 'rgba(80,60,40,0.25)';
    g.lineWidth = 0.7;
    g.stroke();
    // 短冊の模様（小さな絵）
    if (Math.abs(twist) > 0.3) {
      g.globalAlpha = 0.55 * Math.abs(twist);
      g.fillStyle = f.stripMark;
      g.beginPath();
      g.arc(bend * L * 0.12, L * 0.62, w2 * 0.55, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    }
    g.restore();
    // 鐘
    g.save();
    g.translate(top.x, top.y);
    g.rotate(-f.th1);
    // 内側（ふちの奥）
    g.beginPath();
    g.ellipse(0, H, R, R * 0.2, 0, Math.PI, TAU);
    g.fillStyle = 'rgba(80,110,120,0.35)';
    g.fill();
    // 舌（ガラス棒）
    g.restore();
    g.save();
    g.translate(clap.x, clap.y);
    g.rotate(-f.th2);
    g.fillStyle = 'rgba(220,240,250,0.85)';
    g.fillRect(-0.005 * s, -0.015 * s, 0.01 * s, 0.03 * s);
    g.restore();
    g.save();
    g.translate(top.x, top.y);
    g.rotate(-f.th1);
    bellPath(g, R, H);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fill();
    g.save();
    bellPath(g, R, H);
    g.clip();
    g.globalAlpha = 0.9;
    bellPattern(g, f.pattern, R, H);
    g.globalAlpha = 1;
    // ガラスの縁の屈折
    const eg = g.createLinearGradient(-R, 0, R, 0);
    eg.addColorStop(0, 'rgba(60,90,100,0.45)');
    eg.addColorStop(0.18, 'rgba(255,255,255,0.05)');
    eg.addColorStop(0.82, 'rgba(255,255,255,0.05)');
    eg.addColorStop(1, 'rgba(60,90,100,0.4)');
    g.fillStyle = eg;
    g.fillRect(-R * 1.2, 0, R * 2.4, H);
    // ハイライト
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath();
    g.ellipse(-R * 0.48, H * 0.45, R * 0.09, H * 0.32, 0.15, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(R * 0.55, H * 0.55, R * 0.05, H * 0.2, -0.1, 0, TAU);
    g.fill();
    g.restore();
    bellPath(g, R, H);
    g.strokeStyle = 'rgba(70,95,105,0.55)';
    g.lineWidth = Math.max(0.7, 0.002 * s);
    g.stroke();
    // ふち（ギザギザに切ったガラス）
    g.beginPath();
    g.ellipse(0, H, R, R * 0.2, 0, 0, Math.PI);
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = Math.max(0.9, 0.003 * s);
    g.stroke();
    // 上のつまみ
    g.beginPath();
    g.ellipse(0, -0.002 * s, R * 0.22, R * 0.14, 0, 0, TAU);
    g.fillStyle = 'rgba(230,245,250,0.8)';
    g.fill();
    // 鳴ったときのきらめき
    if (f.glint > 0.02) {
      const gl = f.glint;
      const gr = g.createRadialGradient(0, H * 0.5, 0, 0, H * 0.5, R * 2.2);
      gr.addColorStop(0, 'rgba(255,255,245,' + 0.55 * gl + ')');
      gr.addColorStop(1, 'rgba(255,255,245,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, H * 0.5, R * 2.2, 0, TAU);
      g.fill();
      // 十字のきらり
      g.strokeStyle = 'rgba(255,255,255,' + 0.9 * gl + ')';
      g.lineWidth = Math.max(1, 0.003 * s);
      const sx = -R * 0.5,
        sy = H * 0.3,
        len = R * (0.6 + gl * 0.9);
      g.beginPath();
      g.moveTo(sx - len, sy);
      g.lineTo(sx + len, sy);
      g.moveTo(sx, sy - len);
      g.lineTo(sx, sy + len);
      g.stroke();
    }
    g.restore();
  };

  /* ==================================================================
   *  天井の照明（和紙のペンダント）
   * ================================================================== */
  C.drawLamp = function (g, lamp) {
    const hook = P(0, 2.4, lamp.z);
    const s = hook.s;
    const Lc = 0.3;
    const dir = [Math.sin(lamp.a), Math.cos(lamp.a)];
    const top = { x: hook.x + dir[0] * Lc * s, y: hook.y + dir[1] * Lc * s };
    g.strokeStyle = '#3a2a1e';
    g.lineWidth = Math.max(1, 0.006 * s);
    g.beginPath();
    g.moveTo(hook.x, hook.y);
    g.lineTo(top.x, top.y);
    g.stroke();
    // 天井のつけ根
    g.fillStyle = '#e9e1d0';
    g.beginPath();
    g.ellipse(hook.x, hook.y + 2, 0.05 * s, 0.012 * s, 0, 0, TAU);
    g.fill();
    g.save();
    g.translate(top.x, top.y);
    g.rotate(-lamp.a);
    const w = 0.19 * s,
      h = 0.15 * s;
    // 下の口（下から見えるので楕円）
    g.beginPath();
    g.ellipse(0, h, w, w * 0.22, 0, 0, TAU);
    g.fillStyle = '#7d6a55';
    g.fill();
    g.beginPath();
    g.ellipse(0, h, w * 0.9, w * 0.18, 0, 0, TAU);
    g.fillStyle = '#efe3c6';
    g.fill();
    g.beginPath();
    g.arc(0, h - 0.01 * s, 0.035 * s, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fill();
    // 側面（和紙）
    g.beginPath();
    g.moveTo(-w * 0.82, 0);
    g.lineTo(w * 0.82, 0);
    g.lineTo(w, h);
    g.lineTo(-w, h);
    g.closePath();
    const gr = g.createLinearGradient(-w, 0, w, 0);
    gr.addColorStop(0, '#d9cbb0');
    gr.addColorStop(0.45, '#f4ecdb');
    gr.addColorStop(1, '#c4b597');
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = 'rgba(90,60,35,0.75)';
    g.lineWidth = Math.max(1, 0.005 * s);
    g.beginPath();
    for (let k = -3; k <= 3; k++) {
      g.moveTo(k * w * 0.27, 0);
      g.lineTo(k * w * 0.33, h);
    }
    g.stroke();
    g.fillStyle = '#5b3f26';
    g.fillRect(-w * 0.85, -0.012 * s, w * 1.7, 0.016 * s);
    g.fillRect(-w * 1.02, h - 0.008 * s, w * 2.04, 0.016 * s);
    g.restore();
    // 引きひも
    const cd = [Math.sin(lamp.b), Math.cos(lamp.b)];
    const bot = { x: top.x + Math.sin(lamp.a) * 0.15 * s, y: top.y + Math.cos(lamp.a) * 0.15 * s };
    const end = { x: bot.x + cd[0] * 0.28 * s, y: bot.y + cd[1] * 0.28 * s };
    g.strokeStyle = '#a2814f';
    g.lineWidth = Math.max(0.8, 0.003 * s);
    g.beginPath();
    g.moveTo(bot.x, bot.y);
    g.lineTo(end.x, end.y);
    g.stroke();
    g.fillStyle = '#7b4d2a';
    g.beginPath();
    g.ellipse(end.x, end.y + 0.012 * s, 0.011 * s, 0.016 * s, -lamp.b, 0, TAU);
    g.fill();
  };

  /* ==================================================================
   *  手前の小物：すいかと麦茶・蚊遣り豚
   * ================================================================== */
  C.TRAY = { X: -0.6, Z: 2.28 };
  C.PIG = { X: 0.42, Z: 2.32 };

  C.drawTray = function (g, t, cool) {
    const c = P(C.TRAY.X, 0, C.TRAY.Z);
    const s = c.s;
    // 影
    g.fillStyle = 'rgba(40,25,10,0.3)';
    g.beginPath();
    g.ellipse(c.x + 0.02 * s, c.y + 2, 0.2 * s, 0.045 * s, 0, 0, TAU);
    g.fill();
    // お盆
    const ry = 0.04 * s;
    g.fillStyle = '#5a2418';
    g.beginPath();
    g.ellipse(c.x, c.y - 0.012 * s, 0.18 * s, ry, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#7a3324';
    g.beginPath();
    g.ellipse(c.x, c.y - 0.018 * s, 0.17 * s, ry * 0.92, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,220,200,0.18)';
    g.beginPath();
    g.ellipse(c.x - 0.05 * s, c.y - 0.024 * s, 0.07 * s, ry * 0.3, 0, 0, TAU);
    g.fill();
    // すいか（三角に切ったもの）
    const slice = (x, y, w, h, flip) => {
      g.save();
      g.translate(x, y);
      g.scale(flip, 1);
      // 皮
      g.fillStyle = '#2d5a24';
      g.beginPath();
      g.moveTo(-w / 2, 0);
      g.quadraticCurveTo(0, h * 0.22, w / 2, 0);
      g.lineTo(w / 2 - w * 0.02, -h * 0.08);
      g.lineTo(-w / 2 + w * 0.02, -h * 0.08);
      g.closePath();
      g.fill();
      g.fillStyle = '#d9ecc0';
      g.fillRect(-w / 2 + w * 0.02, -h * 0.14, w - w * 0.04, h * 0.07);
      // 果肉
      const gr = g.createLinearGradient(0, -h, 0, -h * 0.12);
      gr.addColorStop(0, '#f04a52');
      gr.addColorStop(1, '#f7838a');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-w / 2 + w * 0.02, -h * 0.13);
      g.lineTo(w / 2 - w * 0.02, -h * 0.13);
      g.lineTo(w * 0.06, -h);
      g.closePath();
      g.fill();
      // 種
      g.fillStyle = '#1c1410';
      for (const sd of [
        [-0.12, 0.35],
        [0.1, 0.38],
        [-0.02, 0.55],
        [0.08, 0.7],
        [-0.2, 0.25],
        [0.22, 0.22],
      ]) {
        g.beginPath();
        g.ellipse(sd[0] * w, -sd[1] * h, w * 0.025, w * 0.04, 0.3, 0, TAU);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.moveTo(-w * 0.3, -h * 0.2);
      g.lineTo(-w * 0.05, -h * 0.75);
      g.lineTo(-w * 0.15, -h * 0.2);
      g.closePath();
      g.fill();
      g.restore();
    };
    slice(c.x - 0.075 * s, c.y - 0.02 * s, 0.13 * s, 0.11 * s, 1);
    slice(c.x + 0.0 * s, c.y - 0.01 * s, 0.12 * s, 0.1 * s, -1);
    // 麦茶のグラス
    const gx = c.x + 0.1 * s,
      gb = c.y - 0.02 * s,
      gw = 0.034 * s,
      gh = 0.1 * s;
    g.fillStyle = 'rgba(40,25,10,0.25)';
    g.beginPath();
    g.ellipse(gx + 4, gb + 2, gw * 1.2, gw * 0.3, 0, 0, TAU);
    g.fill();
    const tea = gb - gh * 0.78;
    g.fillStyle = 'rgba(150,80,25,0.85)';
    g.beginPath();
    g.moveTo(gx - gw * 0.95, tea);
    g.lineTo(gx - gw * 0.9, gb);
    g.ellipse(gx, gb, gw * 0.9, gw * 0.22, 0, Math.PI, 0, true);
    g.lineTo(gx + gw * 0.95, tea);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(190,120,50,0.9)';
    g.beginPath();
    g.ellipse(gx, tea, gw * 0.95, gw * 0.24, 0, 0, TAU);
    g.fill();
    // 氷
    for (const ic of [
      [-0.35, 0.02, 0.2],
      [0.3, -0.03, -0.3],
    ]) {
      g.save();
      g.translate(gx + ic[0] * gw, tea + ic[1] * gw);
      g.rotate(ic[2]);
      g.fillStyle = 'rgba(255,250,240,0.6)';
      g.fillRect(-gw * 0.3, -gw * 0.25, gw * 0.6, gw * 0.45);
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 1;
      g.strokeRect(-gw * 0.3, -gw * 0.25, gw * 0.6, gw * 0.45);
      g.restore();
    }
    // ガラス
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(gx - gw, gb - gh);
    g.lineTo(gx - gw * 0.9, gb);
    g.moveTo(gx + gw, gb - gh);
    g.lineTo(gx + gw * 0.9, gb);
    g.stroke();
    g.beginPath();
    g.ellipse(gx, gb - gh, gw, gw * 0.25, 0, 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(gx - gw * 0.7, gb - gh * 0.92, gw * 0.18, gh * 0.85);
    // 水滴
    const r = C.rng(5);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(gx - gw * 0.6 + r() * gw * 1.3, gb - gh * 0.1 - r() * gh * 0.7, 0.8 + r() * 1.2, 0, TAU);
      g.fill();
    }
  };

  C.drawPig = function (g, t) {
    const c = P(C.PIG.X, 0, C.PIG.Z);
    const s = c.s;
    g.fillStyle = 'rgba(40,25,10,0.3)';
    g.beginPath();
    g.ellipse(c.x + 0.02 * s, c.y + 2, 0.11 * s, 0.028 * s, 0, 0, TAU);
    g.fill();
    // 足
    g.fillStyle = '#9e5f36';
    for (const lx of [-0.05, -0.015, 0.03, 0.06]) {
      g.beginPath();
      g.ellipse(c.x + lx * s, c.y - 0.008 * s, 0.012 * s, 0.01 * s, 0, 0, TAU);
      g.fill();
    }
    // 胴体（樽形・やや斜め前を向く）
    const by = c.y - 0.06 * s;
    const gr = g.createRadialGradient(c.x - 0.02 * s, by - 0.03 * s, 0.01 * s, c.x, by, 0.09 * s);
    gr.addColorStop(0, '#e6a978');
    gr.addColorStop(0.7, '#c47d4b');
    gr.addColorStop(1, '#8f5530');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(c.x + 0.01 * s, by, 0.085 * s, 0.055 * s, 0, 0, TAU);
    g.fill();
    // しっぽ
    g.strokeStyle = '#a8653a';
    g.lineWidth = 0.006 * s;
    g.beginPath();
    g.arc(c.x + 0.098 * s, by - 0.01 * s, 0.01 * s, Math.PI, Math.PI * 2.6);
    g.stroke();
    // 耳
    g.fillStyle = '#b8703f';
    for (const ex of [-0.04, -0.005]) {
      g.beginPath();
      g.moveTo(c.x + ex * s, by - 0.045 * s);
      g.lineTo(c.x + (ex - 0.012) * s, by - 0.075 * s);
      g.lineTo(c.x + (ex + 0.022) * s, by - 0.05 * s);
      g.closePath();
      g.fill();
    }
    // 口（大きな開口・中に蚊取り線香）
    const mx = c.x - 0.055 * s,
      my = by + 0.002 * s;
    g.fillStyle = '#7d4524';
    g.beginPath();
    g.ellipse(mx, my, 0.035 * s, 0.042 * s, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#2a170c';
    g.beginPath();
    g.ellipse(mx - 0.004 * s, my, 0.027 * s, 0.034 * s, 0, 0, TAU);
    g.fill();
    g.strokeStyle = '#3f6b3a';
    g.lineWidth = 0.004 * s;
    g.beginPath();
    for (let a = 0; a < 12; a += 0.3) {
      const rr = 0.003 * s * a * 0.75;
      const x = mx - 0.004 * s + Math.cos(a) * rr * 0.75,
        y = my + Math.sin(a) * rr;
      if (a === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    const ember = 0.6 + 0.4 * Math.sin(t * 3.1);
    const eg = g.createRadialGradient(mx + 0.012 * s, my - 0.018 * s, 0, mx + 0.012 * s, my - 0.018 * s, 0.008 * s);
    eg.addColorStop(0, 'rgba(255,160,60,' + ember + ')');
    eg.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = eg;
    g.beginPath();
    g.arc(mx + 0.012 * s, my - 0.018 * s, 0.008 * s, 0, TAU);
    g.fill();
    // ふちの艶
    g.strokeStyle = 'rgba(255,220,180,0.5)';
    g.lineWidth = 0.004 * s;
    g.beginPath();
    g.ellipse(mx, my, 0.035 * s, 0.042 * s, 0, -1.9, 0.2);
    g.stroke();
    g.fillStyle = 'rgba(255,240,220,0.35)';
    g.beginPath();
    g.ellipse(c.x + 0.0 * s, by - 0.03 * s, 0.03 * s, 0.01 * s, -0.2, 0, TAU);
    g.fill();
  };

  C.PIG_MOUTH = function () {
    return [C.PIG.X - 0.055, 0.065, C.PIG.Z - 0.02];
  };

  /* ==================================================================
   *  ヒント（やさしく指さす手）
   * ================================================================== */
  C.drawHint = function (g, x, y, t, alpha) {
    if (alpha <= 0.01) return;
    const ph = (t % 1.4) / 1.4;
    const press = ph < 0.25 ? Math.sin((ph / 0.25) * Math.PI) : 0;
    g.save();
    g.globalAlpha = alpha;
    // 波紋
    if (ph > 0.12 && ph < 0.8) {
      const k = (ph - 0.12) / 0.68;
      g.strokeStyle = 'rgba(255,255,255,' + (1 - k) * 0.8 + ')';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, 10 + k * 46, 0, TAU);
      g.stroke();
    }
    g.translate(x + 8, y + 6 + press * 8 - 6);
    g.rotate(-0.35);
    g.scale(1 - press * 0.06, 1 - press * 0.06);
    g.shadowColor = 'rgba(0,0,0,0.35)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.strokeStyle = 'rgba(120,110,100,0.9)';
    g.lineWidth = 2;
    // 人さし指
    g.beginPath();
    g.moveTo(-7, 2);
    g.lineTo(-7, -34);
    g.arc(0, -34, 7, Math.PI, 0);
    g.lineTo(7, 2);
    // 手のひら
    g.bezierCurveTo(16, -4, 28, 0, 28, 12);
    g.bezierCurveTo(30, 30, 22, 46, 4, 48);
    g.bezierCurveTo(-14, 48, -24, 36, -26, 22);
    g.bezierCurveTo(-28, 12, -22, 8, -16, 12);
    g.lineTo(-7, 18);
    g.closePath();
    g.fill();
    g.shadowColor = 'transparent';
    g.stroke();
    g.beginPath();
    g.moveTo(7, 10);
    g.quadraticCurveTo(13, 6, 18, 12);
    g.moveTo(14, 20);
    g.quadraticCurveTo(20, 16, 25, 22);
    g.stroke();
    g.restore();
  };
})();
