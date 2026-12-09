/* c15 — 和室と庭（静的レイヤーの事前描画・外の動くもの・光） */
(function () {
  'use strict';
  const C = window.C15;
  const P = C.P;

  const RM = (C.RM = {
    xl: -2.7,
    xr: 2.7,
    zb: 6.0,
    ceil: 2.4,
    ow: 2.19, // 開口部の半幅
    sill: 0.04, // 敷居の高さ
    oTop: 1.85, // 鴨居の下端
    kamoi: 1.95,
    nageshi: 2.05,
    ranmaTop: 2.33,
    engawaZ: 7.2,
  });

  // 日差しの進む向き（左奥の上から手前右下へ）
  const SUN = (C.SUN = [0.36, -0.55, -0.75]);
  C.sunToFloor = function (X, Y, Z) {
    const t = Y / -SUN[1];
    return [X + SUN[0] * t, 0, (Z == null ? RM.zb : Z) + SUN[2] * t];
  };

  // 開口部（設計座標）
  const OP = (C.OP = (function () {
    const a = P(-RM.ow, RM.oTop, RM.zb),
      b = P(RM.ow, RM.sill, RM.zb);
    return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
  })());
  const ENG_EDGE_Y = P(0, 0, RM.engawaZ).y; // 縁側の外縁

  /* ------------------------------------------------------------------
   *  天井
   * ------------------------------------------------------------------ */
  function drawCeiling(g, zn) {
    const Y = RM.ceil,
      zb = RM.zb;
    const back = P(0, Y, zb);
    g.save();
    g.beginPath();
    C.path3(g, [
      [RM.xl, Y, zn],
      [RM.xr, Y, zn],
      [RM.xr, Y, zb],
      [RM.xl, Y, zb],
    ]);
    const gr = g.createLinearGradient(0, back.y, 0, back.y - 420);
    gr.addColorStop(0, '#c49a6c');
    gr.addColorStop(0.25, '#a07a55');
    gr.addColorStop(0.7, '#6f5238');
    gr.addColorStop(1, '#4a3424');
    g.fillStyle = gr;
    g.fill();
    g.clip();

    const r = C.rng(77);
    // 板目（奥行き方向に並ぶ板の継ぎ目）と木目
    let k = 0;
    for (let z = zb; z > zn; z -= 0.34, k++) {
      const z2 = Math.max(zn, z - 0.34);
      // 板ごとに少し色を変える
      g.beginPath();
      C.path3(g, [
        [RM.xl, Y, z],
        [RM.xr, Y, z],
        [RM.xr, Y, z2],
        [RM.xl, Y, z2],
      ]);
      g.fillStyle = 'rgba(' + (k % 2 ? '60,40,20' : '255,230,190') + ',' + (0.03 + r() * 0.05) + ')';
      g.fill();
      // 木目
      g.lineWidth = 1;
      for (let j = 0; j < 7; j++) {
        const zz = z - (j + 0.5) * (0.34 / 7);
        if (zz < zn) break;
        g.beginPath();
        for (let X = RM.xl; X <= RM.xr + 0.01; X += 0.1) {
          const w = 0.012 * Math.sin(X * 2.1 + j * 1.7 + k) + 0.006 * C.sn(X * 4 + j * 3, k);
          const p = P(X, Y, zz + w);
          if (X === RM.xl) g.moveTo(p.x, p.y);
          else g.lineTo(p.x, p.y);
        }
        g.strokeStyle = 'rgba(70,45,25,' + (0.06 + r() * 0.07) + ')';
        g.stroke();
      }
      // 継ぎ目
      g.beginPath();
      C.line3(g, [RM.xl, Y, z], [RM.xr, Y, z]);
      g.strokeStyle = 'rgba(50,30,15,0.45)';
      g.lineWidth = 1.2;
      g.stroke();
    }
    // 竿縁（手前へ伸びる細い角材）
    for (let X = RM.xl + 0.45; X < RM.xr - 0.05; X += 0.45) {
      g.beginPath();
      C.path3(g, [
        [X - 0.017, Y, zn],
        [X + 0.017, Y, zn],
        [X + 0.017, Y, zb],
        [X - 0.017, Y, zb],
      ]);
      g.fillStyle = '#5a3e27';
      g.fill();
      g.beginPath();
      C.line3(g, [X + (X < 0 ? 0.017 : -0.017), Y, zn], [X + (X < 0 ? 0.017 : -0.017), Y, zb]);
      g.strokeStyle = 'rgba(255,220,170,0.22)';
      g.lineWidth = 1;
      g.stroke();
    }
    // 奥（開口部の上）からの照り返し
    const gl = g.createLinearGradient(0, back.y, 0, back.y - 220);
    gl.addColorStop(0, 'rgba(255,225,170,0.28)');
    gl.addColorStop(1, 'rgba(255,225,170,0)');
    g.fillStyle = gl;
    g.fillRect(-2000, back.y - 400, 6000, 400);
    g.restore();

    // 回り縁
    g.beginPath();
    C.path3(g, [
      [RM.xl, Y, zb],
      [RM.xr, Y, zb],
      [RM.xr, Y - 0.035, zb],
      [RM.xl, Y - 0.035, zb],
    ]);
    g.fillStyle = '#4b3220';
    g.fill();
    for (const sx of [-1, 1]) {
      const X = sx > 0 ? RM.xr : RM.xl;
      g.beginPath();
      C.path3(g, [
        [X, Y, zn],
        [X, Y, zb],
        [X, Y - 0.035, zb],
        [X, Y - 0.035, zn],
      ]);
      g.fillStyle = '#4b3220';
      g.fill();
    }
  }

  /* ------------------------------------------------------------------
   *  漆喰（聚楽）の質感
   * ------------------------------------------------------------------ */
  function speckle(g, x0, y0, x1, y1, seed, n, a) {
    const r = C.rng(seed);
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0),
        y = y0 + r() * (y1 - y0);
      const d = r();
      g.fillStyle = d < 0.5 ? 'rgba(120,95,60,' + a + ')' : 'rgba(255,250,235,' + a * 0.9 + ')';
      g.fillRect(x, y, 1 + r() * 1.2, 1 + r() * 1.2);
    }
  }

  function woodRect(g, x0, y0, x1, y1, base, seed, horizontal) {
    g.fillStyle = base;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    const r = C.rng(seed);
    g.save();
    g.beginPath();
    g.rect(x0, y0, x1 - x0, y1 - y0);
    g.clip();
    g.lineWidth = 1;
    if (horizontal) {
      const n = Math.max(2, Math.floor((y1 - y0) / 2.2));
      for (let i = 0; i < n; i++) {
        const y = y0 + ((i + r()) / n) * (y1 - y0);
        g.beginPath();
        g.moveTo(x0, y);
        for (let x = x0; x <= x1; x += 24) g.lineTo(x, y + Math.sin(x * 0.013 + i) * 0.8 + C.sn(x * 0.02, i + seed) * 0.6);
        g.strokeStyle = 'rgba(60,35,15,' + (0.05 + r() * 0.12) + ')';
        g.stroke();
      }
    } else {
      const n = Math.max(2, Math.floor((x1 - x0) / 2.2));
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + r()) / n) * (x1 - x0);
        g.beginPath();
        g.moveTo(x, y0);
        for (let y = y0; y <= y1; y += 24) g.lineTo(x + Math.sin(y * 0.011 + i) * 0.7 + C.sn(y * 0.02, i + seed) * 0.5, y);
        g.strokeStyle = 'rgba(60,35,15,' + (0.05 + r() * 0.12) + ')';
        g.stroke();
      }
    }
    g.restore();
  }

  /* ------------------------------------------------------------------
   *  奥の壁（開口部・鴨居・欄間・柱・敷居）
   * ------------------------------------------------------------------ */
  function drawBackWall(g) {
    const Z = RM.zb;
    const s = C.CAM.f / Z;
    const sx = (X) => C.CAM.cx + X * s;
    const sy = (Y) => C.CAM.cy - (Y - C.CAM.y) * s;
    const plaster = '#d9caa8';

    // 小壁（欄間の周り）と開口部の両脇
    g.fillStyle = plaster;
    g.fillRect(sx(RM.xl), sy(RM.ceil), sx(RM.xr) - sx(RM.xl), sy(RM.kamoi) - sy(RM.ceil));
    g.fillRect(sx(RM.xl), sy(RM.kamoi), sx(-RM.ow) - sx(RM.xl), sy(0) - sy(RM.kamoi));
    g.fillRect(sx(RM.ow), sy(RM.kamoi), sx(RM.xr) - sx(RM.ow), sy(0) - sy(RM.kamoi));
    speckle(g, sx(RM.xl), sy(RM.ceil), sx(RM.xr), sy(RM.kamoi), 11, 1600, 0.18);
    speckle(g, sx(RM.xl), sy(RM.kamoi), sx(-RM.ow), sy(0), 12, 500, 0.18);
    speckle(g, sx(RM.ow), sy(RM.kamoi), sx(RM.xr), sy(0), 13, 500, 0.18);
    // 壁の明暗：開口部の近くは照り返しで明るい
    for (const side of [-1, 1]) {
      const xa = side < 0 ? sx(RM.xl) : sx(RM.ow),
        xb = side < 0 ? sx(-RM.ow) : sx(RM.xr);
      const gr = g.createLinearGradient(side < 0 ? xb : xa, 0, side < 0 ? xa : xb, 0);
      gr.addColorStop(0, 'rgba(255,235,200,0.0)');
      gr.addColorStop(1, 'rgba(80,55,30,0.28)');
      g.fillStyle = gr;
      g.fillRect(xa, sy(RM.kamoi), xb - xa, sy(0) - sy(RM.kamoi));
    }

    // 欄間（組子・麻の葉）
    const rx0 = -2.12,
      rx1 = 2.12,
      ry0 = RM.nageshi + 0.03,
      ry1 = RM.ranmaTop - 0.02;
    const RX0 = sx(rx0),
      RX1 = sx(rx1),
      RY0 = sy(ry1),
      RY1 = sy(ry0);
    const lg = g.createLinearGradient(0, RY0, 0, RY1);
    lg.addColorStop(0, '#fff7e2');
    lg.addColorStop(1, '#ffeec8');
    g.fillStyle = lg;
    g.fillRect(RX0, RY0, RX1 - RX0, RY1 - RY0);
    g.save();
    g.beginPath();
    g.rect(RX0, RY0, RX1 - RX0, RY1 - RY0);
    g.clip();
    g.strokeStyle = '#6b4a2c';
    g.lineWidth = 1.35;
    g.lineCap = 'round';
    const segs = C.asanohaSegments(rx0, ry0, rx1, ry1, 0.082);
    g.beginPath();
    for (const sg of segs) {
      g.moveTo(sx(sg[0]), sy(sg[1]));
      g.lineTo(sx(sg[2]), sy(sg[3]));
    }
    g.stroke();
    g.restore();
    // 欄間の枠
    g.strokeStyle = '#5a3d24';
    g.lineWidth = 3.2;
    g.strokeRect(RX0, RY0, RX1 - RX0, RY1 - RY0);
    // 欄間を区切る束（つか）
    for (const X of [-0.71, 0.71]) {
      woodRect(g, sx(X) - 2.5, RY0, sx(X) + 2.5, RY1, '#6a4a2d', 30 + X * 10, false);
    }

    // 長押
    woodRect(g, sx(RM.xl), sy(RM.nageshi), sx(RM.xr), sy(RM.kamoi), '#8b6440', 21, true);
    g.fillStyle = 'rgba(255,230,190,0.35)';
    g.fillRect(sx(RM.xl), sy(RM.nageshi), sx(RM.xr) - sx(RM.xl), 1.5);
    g.fillStyle = 'rgba(40,25,10,0.35)';
    g.fillRect(sx(RM.xl), sy(RM.kamoi) - 1.5, sx(RM.xr) - sx(RM.xl), 1.5);
    // 鴨居
    woodRect(g, sx(-RM.ow - 0.06), sy(RM.kamoi), sx(RM.ow + 0.06), sy(RM.oTop), '#9a7049', 22, true);
    // 鴨居の下面（下から見上げているので少し見える）
    {
      const a = P(-RM.ow, RM.oTop, Z),
        b = P(RM.ow, RM.oTop, Z),
        c = P(RM.ow, RM.oTop, Z + 0.1),
        d = P(-RM.ow, RM.oTop, Z + 0.1);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.lineTo(c.x, c.y);
      g.lineTo(d.x, d.y);
      g.closePath();
      g.fillStyle = '#6e4d2f';
      g.fill();
      g.strokeStyle = 'rgba(30,18,8,0.6)';
      g.lineWidth = 1;
      g.beginPath();
      C.line3(g, [-RM.ow, RM.oTop, Z + 0.035], [RM.ow, RM.oTop, Z + 0.035]);
      C.line3(g, [-RM.ow, RM.oTop, Z + 0.065], [RM.ow, RM.oTop, Z + 0.065]);
      g.stroke();
    }

    // 柱
    for (const X of [-RM.ow - 0.06, RM.ow + 0.06]) {
      const x0 = sx(X - 0.06),
        x1 = sx(X + 0.06);
      woodRect(g, x0, sy(RM.ceil), x1, sy(0), '#a27850', 40 + X, false);
      const gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, 'rgba(255,230,190,0.25)');
      gr.addColorStop(0.5, 'rgba(255,230,190,0)');
      gr.addColorStop(1, 'rgba(40,25,10,0.25)');
      g.fillStyle = gr;
      g.fillRect(x0, sy(RM.ceil), x1 - x0, sy(0) - sy(RM.ceil));
      // 開口部側の側面
      const inner = X < 0 ? X + 0.06 : X - 0.06;
      const a = P(inner, RM.ceil, Z - 0.06),
        b = P(inner, RM.ceil, Z + 0.06),
        c = P(inner, 0, Z + 0.06),
        d = P(inner, 0, Z - 0.06);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.lineTo(c.x, c.y);
      g.lineTo(d.x, d.y);
      g.closePath();
      g.fillStyle = '#7b5636';
      g.fill();
    }
    // 角の柱
    for (const X of [RM.xl + 0.055, RM.xr - 0.055]) {
      woodRect(g, sx(X - 0.055), sy(RM.ceil), sx(X + 0.055), sy(0), '#94683f', 50 + X, false);
      g.fillStyle = 'rgba(30,18,8,0.25)';
      g.fillRect(sx(X - 0.055), sy(RM.ceil), sx(X + 0.055) - sx(X - 0.055), sy(0) - sy(RM.ceil));
    }

    // 敷居（上面が見える）
    {
      const a = P(-RM.ow, RM.sill, Z - 0.06),
        b = P(RM.ow, RM.sill, Z - 0.06),
        c = P(RM.ow, RM.sill, Z + 0.06),
        d = P(-RM.ow, RM.sill, Z + 0.06);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.lineTo(c.x, c.y);
      g.lineTo(d.x, d.y);
      g.closePath();
      g.fillStyle = '#b48a5e';
      g.fill();
      g.strokeStyle = 'rgba(60,35,15,0.55)';
      g.lineWidth = 1;
      g.beginPath();
      C.line3(g, [-RM.ow, RM.sill, Z - 0.02], [RM.ow, RM.sill, Z - 0.02]);
      C.line3(g, [-RM.ow, RM.sill, Z + 0.02], [RM.ow, RM.sill, Z + 0.02]);
      g.stroke();
      const f0 = P(-RM.ow, RM.sill, Z - 0.06),
        f1 = P(RM.ow, 0, Z - 0.06);
      g.fillStyle = '#8d6642';
      g.fillRect(f0.x, f0.y, f1.x - f0.x, f1.y - f0.y);
    }
  }

  // 麻の葉の組子の線分（壁面座標）
  C.asanohaSegments = function (x0, y0, x1, y1, a) {
    const h = (a * Math.sqrt(3)) / 2;
    const out = [];
    for (let row = -1; row * h < y1 - y0 + h; row++) {
      const yb = y0 + row * h,
        yt = yb + h;
      const off = (row & 1) * (a / 2);
      for (let x = x0 - a + off - a; x < x1 + a; x += a) {
        // 上向き三角形
        const A = [x, yb],
          B = [x + a, yb],
          T = [x + a / 2, yt];
        const G = [(A[0] + B[0] + T[0]) / 3, (A[1] + B[1] + T[1]) / 3];
        out.push([A[0], A[1], B[0], B[1]], [B[0], B[1], T[0], T[1]], [T[0], T[1], A[0], A[1]]);
        out.push([A[0], A[1], G[0], G[1]], [B[0], B[1], G[0], G[1]], [T[0], T[1], G[0], G[1]]);
        // 下向き三角形
        const D1 = [x + a / 2, yt],
          D2 = [x + a * 1.5, yt],
          Bt = [x + a, yb];
        const G2 = [(D1[0] + D2[0] + Bt[0]) / 3, (D1[1] + D2[1] + Bt[1]) / 3];
        out.push([D1[0], D1[1], G2[0], G2[1]], [D2[0], D2[1], G2[0], G2[1]], [Bt[0], Bt[1], G2[0], G2[1]]);
      }
    }
    return out;
  };

  /* ------------------------------------------------------------------
   *  左右の壁（ふすま）
   * ------------------------------------------------------------------ */
  function drawSideWall(g, side, zn) {
    const X = side < 0 ? RM.xl : RM.xr;
    const zb = RM.zb;
    // 小壁
    g.beginPath();
    C.path3(g, [
      [X, RM.ceil, zn],
      [X, RM.ceil, zb],
      [X, RM.nageshi, zb],
      [X, RM.nageshi, zn],
    ]);
    g.fillStyle = '#cdbd9a';
    g.fill();
    // 長押・鴨居
    C.fill3(g, [
      [X, RM.nageshi, zn],
      [X, RM.nageshi, zb],
      [X, RM.kamoi, zb],
      [X, RM.kamoi, zn],
    ], '#7f5a37');
    C.fill3(g, [
      [X, RM.kamoi, zn],
      [X, RM.kamoi, zb],
      [X, RM.oTop, zb],
      [X, RM.oTop, zn],
    ], '#8d6641');
    // ふすま
    const r = C.rng(side < 0 ? 101 : 202);
    for (let z1 = zb; z1 > zn; z1 -= 0.9) {
      const z0 = z1 - 0.9;
      const zA = Math.max(z0, zn);
      // 縁（黒塗り）
      C.fill3(g, [
        [X, RM.oTop, zA],
        [X, RM.oTop, z1],
        [X, 0.03, z1],
        [X, 0.03, zA],
      ], '#241a14');
      const m = 0.022;
      g.beginPath();
      C.path3(g, [
        [X, RM.oTop - m, Math.max(z0 + m, zn)],
        [X, RM.oTop - m, z1 - m],
        [X, 0.03 + m, z1 - m],
        [X, 0.03 + m, Math.max(z0 + m, zn)],
      ]);
      const pa = P(X, 1, z1),
        pb = P(X, 1, Math.max(z0, zn));
      const gr = g.createLinearGradient(pa.x, 0, pb.x, 0);
      gr.addColorStop(0, '#efe5cf');
      gr.addColorStop(1, '#d8ccb1');
      g.fillStyle = gr;
      g.fill();
      g.save();
      g.clip();
      // 金砂子の霞
      for (let k = 0; k < 3; k++) {
        const yc = 0.35 + k * 0.55 + r() * 0.15;
        g.beginPath();
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const zz = z0 + 0.05 + (i / 10) * 0.8;
          pts.push(P(X, yc + 0.06 * Math.sin(i * 0.9 + k), zz));
        }
        for (let i = 10; i >= 0; i--) {
          const zz = z0 + 0.05 + (i / 10) * 0.8;
          pts.push(P(X, yc - 0.07 - 0.04 * Math.cos(i * 1.1 + k), zz));
        }
        g.moveTo(pts[0].x, pts[0].y);
        for (const p of pts) g.lineTo(p.x, p.y);
        g.closePath();
        g.fillStyle = 'rgba(196,160,90,0.16)';
        g.fill();
      }
      g.restore();
      // 引手
      const hz = side < 0 ? z0 + 0.09 : z1 - 0.09;
      if (hz > zn + 0.05) {
        const p = P(X, 0.82, hz);
        g.beginPath();
        g.ellipse(p.x, p.y, 0.022 * p.s * 0.5, 0.032 * p.s, 0, 0, Math.PI * 2);
        g.fillStyle = '#3a2a1c';
        g.fill();
        g.beginPath();
        g.ellipse(p.x, p.y, 0.016 * p.s * 0.5, 0.025 * p.s, 0, 0, Math.PI * 2);
        g.fillStyle = '#7c6038';
        g.fill();
      }
    }
    // 畳寄せ
    C.fill3(g, [
      [X, 0.03, zn],
      [X, 0.03, zb],
      [X, 0, zb],
      [X, 0, zn],
    ], '#5c4129');
    // 奥ほど明るく
    g.beginPath();
    C.path3(g, [
      [X, RM.ceil, zn],
      [X, RM.ceil, zb],
      [X, 0, zb],
      [X, 0, zn],
    ]);
    const pa = P(X, 1, zb),
      pb = P(X, 1, Math.max(zn, 2.2));
    const gr = g.createLinearGradient(pa.x, 0, pb.x, 0);
    gr.addColorStop(0, 'rgba(255,235,200,0.05)');
    gr.addColorStop(1, 'rgba(40,25,10,0.35)');
    g.fillStyle = gr;
    g.fill();
  }

  /* ------------------------------------------------------------------
   *  畳
   * ------------------------------------------------------------------ */
  const MATS = (function () {
    // 0.9m 単位の格子。i: X(左→右) j: Z(奥→手前)
    const H = (i, j) => ({ i0: i, i1: i + 2, j0: j, j1: j + 1, long: 'x' });
    const V = (i, j) => ({ i0: i, i1: i + 1, j0: j, j1: j + 2, long: 'z' });
    return [
      H(0, 0), H(2, 0), H(4, 0),
      V(0, 1), H(1, 1), H(1, 2), H(3, 1), H(3, 2), V(5, 1),
      V(0, 3), V(1, 3), H(2, 3), H(2, 4), V(4, 3), V(5, 3),
      H(0, 5), H(2, 5), H(4, 5),
      V(0, 6), V(1, 6), H(2, 6), H(2, 7), V(4, 6), V(5, 6),
    ];
  })();

  function drawTatami(g, zn) {
    const r = C.rng(303);
    const u = 0.9;
    for (const m of MATS) {
      const x0 = RM.xl + m.i0 * u,
        x1 = RM.xl + m.i1 * u;
      let z1 = RM.zb - m.j0 * u,
        z0 = RM.zb - m.j1 * u;
      if (z1 <= zn) continue;
      const z0c = Math.max(z0, zn);
      const base = m.long === 'x' ? [204, 190, 122] : [192, 180, 112];
      const v = 0.95 + r() * 0.08;
      const col = [base[0] * v, base[1] * v, base[2] * v];
      g.beginPath();
      C.path3(g, [
        [x0, 0, z0c],
        [x1, 0, z0c],
        [x1, 0, z1],
        [x0, 0, z1],
      ]);
      g.fillStyle = C.css(col);
      g.fill();
      g.save();
      g.clip();
      // 藺草の目（短辺に平行）
      const step = 0.016;
      if (m.long === 'x') {
        for (let X = x0 + step / 2; X < x1; X += step) {
          const p = P(X, 0, z1),
            q = P(X, 0, z0c);
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(q.x, q.y);
          g.strokeStyle = 'rgba(90,80,30,0.16)';
          g.lineWidth = 0.9;
          g.stroke();
        }
      } else {
        for (let Z = z1 - step / 2; Z > z0c; Z -= step) {
          const p = P(x0, 0, Z),
            q = P(x1, 0, Z);
          const sp = (C.CAM.f * 0.65 * step) / (Z * Z);
          if (sp < 1.1) continue;
          const a = C.clamp((sp - 1.1) / 3, 0, 1) * 0.16;
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(q.x, q.y);
          g.strokeStyle = 'rgba(90,80,30,' + a + ')';
          g.lineWidth = 0.9;
          g.stroke();
        }
      }
      // 経糸（長辺方向のかすかな筋）
      g.strokeStyle = 'rgba(255,250,210,0.07)';
      g.lineWidth = 1;
      if (m.long === 'x') {
        for (let Z = z1 - 0.06; Z > z0c; Z -= 0.075) {
          g.beginPath();
          C.line3(g, [x0, 0, Z], [x1, 0, Z]);
          g.stroke();
        }
      } else {
        for (let X = x0 + 0.06; X < x1; X += 0.075) {
          g.beginPath();
          C.line3(g, [X, 0, z0c], [X, 0, z1]);
          g.stroke();
        }
      }
      g.restore();
      // 畳縁（長辺側）
      const bw = 0.034;
      const heri = (pts) => {
        g.beginPath();
        C.path3(g, pts);
        g.fillStyle = '#2f2b22';
        g.fill();
      };
      if (m.long === 'x') {
        if (z0 >= zn)
          heri([
            [x0, 0, z0],
            [x1, 0, z0],
            [x1, 0, z0 + bw],
            [x0, 0, z0 + bw],
          ]);
        heri([
          [x0, 0, z1 - bw],
          [x1, 0, z1 - bw],
          [x1, 0, z1],
          [x0, 0, z1],
        ]);
        g.beginPath();
        C.line3(g, [x0, 0, z1 - bw / 2], [x1, 0, z1 - bw / 2]);
        g.strokeStyle = 'rgba(180,170,140,0.25)';
        g.lineWidth = 1;
        g.stroke();
      } else {
        heri([
          [x0, 0, z0c],
          [x0 + bw, 0, z0c],
          [x0 + bw, 0, z1],
          [x0, 0, z1],
        ]);
        heri([
          [x1 - bw, 0, z0c],
          [x1, 0, z0c],
          [x1, 0, z1],
          [x1 - bw, 0, z1],
        ]);
      }
      // 短辺の継ぎ目
      g.beginPath();
      if (m.long === 'x') {
        C.line3(g, [x0, 0, z0c], [x0, 0, z1]);
        C.line3(g, [x1, 0, z0c], [x1, 0, z1]);
      } else {
        if (z0 >= zn) C.line3(g, [x0, 0, z0], [x1, 0, z0]);
        C.line3(g, [x0, 0, z1], [x1, 0, z1]);
      }
      g.strokeStyle = 'rgba(70,60,30,0.5)';
      g.lineWidth = 1;
      g.stroke();
    }
    // 手前ほど暗く、壁際も少し暗く
    const back = P(0, 0, RM.zb).y;
    g.beginPath();
    C.path3(g, [
      [RM.xl, 0, zn],
      [RM.xr, 0, zn],
      [RM.xr, 0, RM.zb],
      [RM.xl, 0, RM.zb],
    ]);
    const gr = g.createLinearGradient(0, back, 0, back + 420);
    gr.addColorStop(0, 'rgba(255,240,200,0.10)');
    gr.addColorStop(0.35, 'rgba(60,40,15,0.06)');
    gr.addColorStop(1, 'rgba(40,25,10,0.42)');
    g.fillStyle = gr;
    g.fill();
  }

  /* ------------------------------------------------------------------
   *  部屋レイヤー（開口部は透明）
   * ------------------------------------------------------------------ */
  C.drawRoom = function (g) {
    const v = C.view;
    const zFloor = Math.max(0.35, (C.CAM.f * C.CAM.y) / Math.max(60, v.vy1 - C.CAM.cy + 20));
    const zCeil = Math.max(0.35, (C.CAM.f * (RM.ceil - C.CAM.y)) / Math.max(60, C.CAM.cy - v.vy0 + 20));
    drawTatami(g, zFloor);
    drawSideWall(g, -1, Math.max(0.6, zFloor));
    drawSideWall(g, 1, Math.max(0.6, zFloor));
    drawBackWall(g);
    drawCeiling(g, zCeil);
  };

  /* ------------------------------------------------------------------
   *  外（空・雲・遠景・隣家・電柱・生垣・縁側）
   * ------------------------------------------------------------------ */
  function cloudPuffs(seed, cx, baseY, w, h) {
    const r = C.rng(seed);
    const out = [];
    const levels = 16;
    for (let i = 0; i < levels; i++) {
      const t = i / (levels - 1);
      const y = baseY - t * h;
      const width = w * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.9)) * (1 - t * 0.25);
      const n = 3 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const x = cx + (r() - 0.5) * width + Math.sin(t * 5) * w * 0.06;
        const rad = w * (0.13 + r() * 0.1) * (1 - t * 0.35);
        out.push([x, y + (r() - 0.5) * 10, rad, t]);
      }
    }
    return out;
  }

  function drawCloud(g, puffs, hot) {
    // 影色 → 明るい面 の順に重ねて立体感を出す
    const lit = hot ? 'rgba(250,248,240,' : 'rgba(255,255,255,';
    const aMul = hot ? 0.55 : 1;
    for (const p of puffs) {
      const k = p[3] || 0;
      const sc = hot ? [236, 232, 218] : C.mixc([146, 160, 186], [208, 217, 232], Math.min(1, k * 1.6));
      const shade = 'rgba(' + (sc[0] | 0) + ',' + (sc[1] | 0) + ',' + (sc[2] | 0) + ',';
      const gr = g.createRadialGradient(p[0] + p[2] * 0.15, p[1] + p[2] * 0.2, p[2] * 0.2, p[0], p[1], p[2]);
      gr.addColorStop(0, shade + 0.97 * aMul + ')');
      gr.addColorStop(0.8, shade + 0.8 * aMul + ')');
      gr.addColorStop(1, shade + '0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(p[0], p[1], p[2], 0, Math.PI * 2);
      g.fill();
    }
    for (const p of puffs) {
      const ox = -p[2] * 0.26,
        oy = -p[2] * 0.3;
      const gr = g.createRadialGradient(p[0] + ox - p[2] * 0.12, p[1] + oy - p[2] * 0.12, 0, p[0] + ox, p[1] + oy, p[2] * 0.74);
      gr.addColorStop(0, lit + 1 * aMul + ')');
      gr.addColorStop(0.6, lit + 0.85 * aMul + ')');
      gr.addColorStop(1, lit + '0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(p[0] + ox, p[1] + oy, p[2] * 0.82, 0, Math.PI * 2);
      g.fill();
    }
  }

  const BIG_CLOUD = cloudPuffs(55, 830, 418, 300, 300);
  const SMALL_CLOUD = cloudPuffs(66, 600, 402, 110, 40);
  const SMALL_CLOUD2 = cloudPuffs(67, 1150, 300, 90, 26);

  C.drawOutside = function (g, cool) {
    const hot = !cool;
    const x0 = OP.x0 - 6,
      x1 = OP.x1 + 6,
      y0 = OP.y0 - 30,
      y1 = OP.y1 + 10;
    g.save();
    g.beginPath();
    g.rect(x0, y0, x1 - x0, y1 - y0);
    g.clip();

    // 空
    const sky = g.createLinearGradient(0, y0, 0, 470);
    if (hot) {
      sky.addColorStop(0, '#e6e3d2');
      sky.addColorStop(0.6, '#efeadb');
      sky.addColorStop(1, '#f5efdc');
    } else {
      sky.addColorStop(0, '#2f78cf');
      sky.addColorStop(0.55, '#5c9fe0');
      sky.addColorStop(1, '#b4daf3');
    }
    g.fillStyle = sky;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (hot) {
      // 白くかすむ照り返し
      const gl = g.createRadialGradient(360, 200, 10, 360, 200, 520);
      gl.addColorStop(0, 'rgba(255,253,240,0.95)');
      gl.addColorStop(1, 'rgba(255,253,240,0)');
      g.fillStyle = gl;
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
    }

    // 雲
    drawCloud(g, BIG_CLOUD, hot);
    drawCloud(g, SMALL_CLOUD, hot);
    drawCloud(g, SMALL_CLOUD2, hot);

    // 遠くの木立
    const r = C.rng(808);
    const far = hot ? [176, 182, 160] : [66, 104, 70];
    const far2 = hot ? [190, 194, 172] : [92, 132, 86];
    for (let pass = 0; pass < 2; pass++) {
      for (let x = x0 - 20; x < x1 + 20; x += 14 + r() * 16) {
        const top = 392 + 22 * C.fbm(x * 0.006, 3 + pass) + (pass ? 12 : 0);
        const rad = 16 + r() * 18;
        g.beginPath();
        g.arc(x, top + rad, rad, 0, Math.PI * 2);
        g.fillStyle = C.css(pass ? far2 : far);
        g.fill();
      }
      g.fillStyle = C.css(pass ? far2 : far);
      g.fillRect(x0, 420 + pass * 12, x1 - x0, 60);
    }

    // 隣家（瓦屋根と壁）
    {
      const roof = hot ? '#8e9296' : '#4f5966';
      const wall = hot ? '#ece6d8' : '#f1ede4';
      g.fillStyle = wall;
      g.fillRect(990, 356, 300, 110);
      // 窓
      g.fillStyle = hot ? '#b9c0c2' : '#7e9fb8';
      g.fillRect(1070, 380, 70, 46);
      g.strokeStyle = hot ? '#c8c8c4' : '#cfd3d6';
      g.lineWidth = 2;
      g.strokeRect(1070, 380, 70, 46);
      g.beginPath();
      g.moveTo(1105, 380);
      g.lineTo(1105, 426);
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(1074, 383, 12, 40);
      // 軒の影
      g.fillStyle = 'rgba(60,60,70,0.25)';
      g.fillRect(990, 356, 300, 7);
      // 屋根（寄棟）
      g.beginPath();
      g.moveTo(968, 358);
      g.lineTo(1050, 300);
      g.lineTo(1300, 300);
      g.lineTo(1300, 358);
      g.closePath();
      g.fillStyle = roof;
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = hot ? 'rgba(255,255,255,0.18)' : 'rgba(200,215,230,0.22)';
      g.lineWidth = 1;
      for (let x = 960; x < 1310; x += 5.5) {
        g.beginPath();
        g.moveTo(x, 300);
        g.lineTo(x - 6, 358);
        g.stroke();
      }
      g.strokeStyle = 'rgba(20,25,35,0.25)';
      for (let y = 305; y < 358; y += 5) {
        g.beginPath();
        g.moveTo(960, y);
        g.lineTo(1310, y);
        g.stroke();
      }
      // 寄棟の稜線の陰
      g.fillStyle = 'rgba(20,25,35,0.18)';
      g.beginPath();
      g.moveTo(968, 358);
      g.lineTo(1050, 300);
      g.lineTo(1062, 300);
      g.lineTo(990, 358);
      g.closePath();
      g.fill();
      g.restore();
      g.fillStyle = hot ? '#787c80' : '#3b434e';
      g.fillRect(1046, 296, 260, 6);
      g.fillStyle = hot ? '#d9d8d2' : '#c6ccd2';
      g.fillRect(966, 357, 340, 2.5);
    }

    // 電柱と電線
    {
      const px = 968;
      const gr = g.createLinearGradient(px - 7, 0, px + 7, 0);
      gr.addColorStop(0, hot ? '#c9c6bd' : '#a7a49c');
      gr.addColorStop(0.4, hot ? '#e2ded4' : '#cfcbc2');
      gr.addColorStop(1, hot ? '#a9a69e' : '#7f7c75');
      g.fillStyle = gr;
      g.fillRect(px - 6, y0, 12, 470 - y0);
      g.fillStyle = hot ? '#9c9a92' : '#6c6a64';
      g.fillRect(px - 20, 252, 40, 4);
      g.strokeStyle = hot ? 'rgba(90,90,90,0.55)' : 'rgba(25,25,30,0.8)';
      g.lineWidth = 1.1;
      const wire = (ax, ay, bx, by, sag) => {
        g.beginPath();
        g.moveTo(ax, ay);
        g.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by);
        g.stroke();
      };
      wire(px - 18, 253, x0 - 10, 238, 26);
      wire(px - 8, 253, x0 - 10, 262, 30);
      wire(px + 18, 253, x1 + 10, 246, 10);
      wire(px + 8, 253, x1 + 10, 268, 12);
      wire(px - 4, 300, x0 - 10, 318, 24);
    }

    // ひまわりの後ろの生垣
    {
      const top = 447;
      const hedge = hot ? [128, 146, 104] : [52, 98, 46];
      const hedgeL = hot ? [160, 172, 130] : [96, 150, 70];
      g.fillStyle = C.css(hedge);
      g.beginPath();
      g.moveTo(x0, 600);
      for (let x = x0; x <= x1; x += 6) {
        const y = top + 6 * Math.sin(x * 0.045) + 4 * C.sn(x * 0.03, 9);
        g.lineTo(x, y);
      }
      g.lineTo(x1, 600);
      g.closePath();
      g.fill();
      const rr = C.rng(909);
      for (let i = 0; i < 1300; i++) {
        const x = x0 + rr() * (x1 - x0);
        const yTop = top + 6 * Math.sin(x * 0.045) + 4 * C.sn(x * 0.03, 9);
        const y = yTop + 2 + rr() * 110;
        const lit = C.clamp(1 - (y - yTop) / 60, 0, 1);
        const c = C.mixc(hedge, hedgeL, lit * rr());
        g.fillStyle = C.css(rr() < 0.25 ? C.mixc(c, [20, 40, 20], 0.35) : c, 0.9);
        g.beginPath();
        g.ellipse(x, y, 2.2 + rr() * 2, 1.4 + rr() * 1.3, rr() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    // 地面
    g.fillStyle = hot ? '#c9bfa2' : '#a9a184';
    g.fillRect(x0, 556, x1 - x0, 30);
    {
      const rr = C.rng(919);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = rr() < 0.5 ? 'rgba(90,80,60,0.3)' : 'rgba(255,250,230,0.3)';
        g.fillRect(x0 + rr() * (x1 - x0), 557 + rr() * 22, 1.5, 1.2);
      }
    }

    if (hot) {
      // かげろうの白いもや
      const hz = g.createLinearGradient(0, y0, 0, 590);
      hz.addColorStop(0, 'rgba(250,246,230,0.30)');
      hz.addColorStop(0.7, 'rgba(250,244,225,0.42)');
      hz.addColorStop(1, 'rgba(250,244,225,0.25)');
      g.fillStyle = hz;
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
    }

    // 縁側の床
    {
      const zA = RM.zb + 0.06,
        zB = RM.engawaZ;
      g.beginPath();
      C.path3(g, [
        [-4, 0, zA],
        [4, 0, zA],
        [4, 0, zB],
        [-4, 0, zB],
      ]);
      const pA = P(0, 0, zA),
        pB = P(0, 0, zB);
      const gr = g.createLinearGradient(0, pB.y, 0, pA.y);
      gr.addColorStop(0, hot ? '#e8cfa6' : '#d9b789');
      gr.addColorStop(1, hot ? '#b98d5d' : '#a77b4d');
      g.fillStyle = gr;
      g.fill();
      g.strokeStyle = 'rgba(80,50,25,0.35)';
      g.lineWidth = 1;
      for (let z = zA + 0.12; z < zB; z += 0.12) {
        g.beginPath();
        C.line3(g, [-4, 0, z], [4, 0, z]);
        g.stroke();
      }
      // 縁側の外縁
      const e = P(0, 0, zB);
      g.fillStyle = hot ? '#8a6a48' : '#6d4f30';
      g.fillRect(x0, e.y - 1.5, x1 - x0, 3);
    }
    g.restore();
  };

  /* ------------------------------------------------------------------
   *  朝顔のグリーンカーテン（左）・ひまわり・ガラス戸・金魚鉢
   * ------------------------------------------------------------------ */
  const CUR = (C.CURTAIN = (function () {
    const r = C.rng(4242);
    const leaves = [];
    const Zc = 7.45;
    for (let i = 0; i < 190; i++) {
      const X = -2.68 + r() * 1.55;
      const Y = -0.1 + Math.pow(r(), 0.8) * 2.45;
      // 右端は疎らに
      const edge = (X + 1.13) / 0.35;
      if (edge > 0 && r() < edge) continue;
      leaves.push({
        X: X,
        Y: Y,
        Z: Zc + (r() - 0.5) * 0.12,
        size: 0.075 + r() * 0.045,
        ang: (r() - 0.5) * 1.4 + Math.PI,
        tone: r(),
        ph: r() * 100,
      });
    }
    leaves.sort((a, b) => b.Z - a.Z);
    const flowers = [];
    const fl = [
      [-2.4, 1.55],
      [-1.95, 1.1],
      [-2.25, 0.75],
      [-1.55, 1.45],
      [-1.75, 0.55],
      [-2.5, 1.95],
      [-1.4, 0.95],
      [-2.05, 1.8],
    ];
    for (let i = 0; i < fl.length; i++)
      flowers.push({ X: fl[i][0], Y: fl[i][1], Z: Zc - 0.07, ph: r() * 100, hue: i % 3 === 0 ? 'pink' : 'blue', tilt: (r() - 0.5) * 0.8 });
    return { leaves: leaves, flowers: flowers, Z: Zc };
  })());

  // 葉のスプライト
  const LEAF_SPR = [];
  function makeLeafSprites() {
    const tones = [
      ['#b7dc5a', '#86b83a', '#6e9a2c'],
      ['#8fc046', '#66972f', '#4e7a24'],
      ['#5e8f2f', '#456f22', '#355a1a'],
    ];
    for (const t of tones) {
      const c = C.makeCanvas(64, 64);
      const g = c.getContext('2d');
      g.translate(32, 32);
      // ハート形の葉（先がとがる）
      g.beginPath();
      g.moveTo(0, 26);
      g.bezierCurveTo(-8, 14, -28, 6, -24, -12);
      g.bezierCurveTo(-20, -26, -4, -24, 0, -14);
      g.bezierCurveTo(4, -24, 20, -26, 24, -12);
      g.bezierCurveTo(28, 6, 8, 14, 0, 26);
      g.closePath();
      const gr = g.createRadialGradient(-6, -6, 2, 0, 0, 30);
      gr.addColorStop(0, t[0]);
      gr.addColorStop(0.7, t[1]);
      gr.addColorStop(1, t[2]);
      g.fillStyle = gr;
      g.fill();
      g.strokeStyle = 'rgba(40,70,20,0.45)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, -14);
      g.lineTo(0, 24);
      for (const s of [-1, 1]) {
        g.moveTo(0, -4);
        g.quadraticCurveTo(s * 10, -6, s * 18, -12);
        g.moveTo(0, 6);
        g.quadraticCurveTo(s * 9, 6, s * 16, 2);
      }
      g.stroke();
      LEAF_SPR.push(c);
    }
  }

  C.leafSway = function (L, t, wind) {
    const w = 0.004 + wind * 0.035;
    return [
      w * (Math.sin(t * 2.3 + L.ph) * 0.6 + C.sn(t * 1.7 + L.ph, 3) * 0.8),
      w * 0.5 * Math.sin(t * 3.1 + L.ph * 1.3),
      (0.05 + wind * 0.45) * C.sn(t * 2.0 + L.ph, 5),
    ];
  };

  const SUNFLOWERS = [
    { X: -0.95, Z: 11.8, H: 1.55, ph: 1 },
    { X: -0.42, Z: 12.4, H: 1.78, ph: 2.5 },
    { X: 0.18, Z: 11.5, H: 1.38, ph: 4 },
  ];

  function drawSunflower(g, sf, t, wind, cool) {
    const base = P(sf.X, -0.35, sf.Z);
    const sway = (0.01 + wind * 0.06) * Math.sin(t * 1.3 + sf.ph) + wind * 0.05;
    const headW = [sf.X + sway * sf.H, sf.H - 0.35];
    const head = P(headW[0], headW[1], sf.Z);
    const s = head.s;
    const stemC = cool ? '#4d7d2a' : '#7c8f58';
    g.strokeStyle = stemC;
    g.lineWidth = 0.03 * s;
    g.beginPath();
    g.moveTo(base.x, base.y);
    g.quadraticCurveTo(base.x, (base.y + head.y) / 2, head.x, head.y + 0.08 * s);
    g.stroke();
    // 葉
    for (let k = 0; k < 2; k++) {
      const yy = C.lerp(base.y, head.y, 0.45 + k * 0.2);
      const xx = C.lerp(base.x, head.x, 0.45 + k * 0.2);
      const dir = k ? 1 : -1;
      g.beginPath();
      g.ellipse(xx + dir * 0.09 * s, yy + 0.02 * s, 0.1 * s, 0.05 * s, dir * 0.4 + sway * 3, 0, Math.PI * 2);
      g.fillStyle = cool ? '#5c9433' : '#8fa268';
      g.fill();
    }
    // 花（少し上を向いた円盤）
    const R = 0.14 * s;
    g.save();
    g.translate(head.x, head.y);
    g.rotate(sway * 2 - 0.15);
    const petal = cool ? '#ffc81e' : '#e8cf72';
    const petalD = cool ? '#e89d0c' : '#d2b866';
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + layer * 0.17;
        g.save();
        g.scale(1, 0.85);
        g.rotate(a);
        g.beginPath();
        g.ellipse(R * 0.78, 0, R * 0.42, R * 0.13, 0, 0, Math.PI * 2);
        g.fillStyle = layer ? petal : petalD;
        g.fill();
        g.restore();
      }
    }
    g.beginPath();
    g.ellipse(0, 0, R * 0.5, R * 0.43, 0, 0, Math.PI * 2);
    const gr = g.createRadialGradient(-R * 0.1, -R * 0.1, 0, 0, 0, R * 0.5);
    gr.addColorStop(0, cool ? '#6b4010' : '#8d7350');
    gr.addColorStop(1, cool ? '#3b2108' : '#6f5d44');
    g.fillStyle = gr;
    g.fill();
    g.restore();
  }

  function drawMorningGlory(g, f, t, wind) {
    const sw = C.leafSway(f, t, wind);
    const p = P(f.X + sw[0], f.Y + sw[1], f.Z);
    const R = 0.05 * p.s;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(f.tilt + sw[2] * 0.5);
    g.scale(1, 0.82);
    const gr = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
    if (f.hue === 'pink') {
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.3, '#ffd2ea');
      gr.addColorStop(1, '#e0458f');
    } else {
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.3, '#c9c8ff');
      gr.addColorStop(1, '#3a37c2');
    }
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rr = R * (i % 2 ? 0.94 : 1);
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = Math.max(0.6, R * 0.08);
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85);
    }
    g.stroke();
    g.restore();
  }

  function drawCurtain(g, t, wind, cool) {
    const Z = CUR.Z;
    // ネット
    g.strokeStyle = 'rgba(70,90,60,0.35)';
    g.lineWidth = 0.8;
    g.beginPath();
    for (let X = -2.7; X <= -1.1; X += 0.1) C.line3(g, [X, -0.3, Z + 0.03], [X, 2.6, Z + 0.03]);
    for (let Y = -0.3; Y <= 2.6; Y += 0.1) C.line3(g, [-2.7, Y, Z + 0.03], [-1.1, Y, Z + 0.03]);
    g.stroke();
    // つる
    g.strokeStyle = 'rgba(80,110,40,0.7)';
    g.lineWidth = 1.4;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      for (let Y = -0.2; Y < 2.5; Y += 0.08) {
        const X = -2.55 + k * 0.32 + 0.07 * Math.sin(Y * 4 + k * 2) + wind * 0.02 * Math.sin(t * 2 + Y * 3 + k);
        const p = P(X, Y, Z);
        if (Y === -0.2) g.moveTo(p.x, p.y);
        else g.lineTo(p.x, p.y);
      }
      g.stroke();
    }
    for (const L of CUR.leaves) {
      const sw = C.leafSway(L, t, wind);
      const p = P(L.X + sw[0], L.Y + sw[1], L.Z);
      const sz = L.size * p.s;
      const spr = LEAF_SPR[L.tone < 0.45 ? 0 : L.tone < 0.8 ? 1 : 2];
      g.save();
      g.translate(p.x, p.y);
      g.rotate(L.ang + sw[2]);
      g.scale(1, 0.75 + 0.25 * Math.cos(sw[2] * 2));
      g.globalAlpha = cool ? 0.97 : 0.9;
      g.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
      g.restore();
    }
    g.globalAlpha = 1;
    for (const f of CUR.flowers) drawMorningGlory(g, f, t, wind);
  }

  // 縁側の外に寄せたガラス戸
  function drawGlassDoors(g, cool) {
    const Z = RM.engawaZ;
    for (const side of [-1, 1]) {
      const xa = side < 0 ? -2.75 : 1.98,
        xb = side < 0 ? -1.98 : 2.75;
      const a = P(xa, 1.85, Z),
        b = P(xb, 0, Z);
      // ガラス（ほんのり反射）
      g.fillStyle = cool ? 'rgba(220,235,245,0.12)' : 'rgba(255,250,235,0.14)';
      g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      g.strokeStyle = '#7a5632';
      g.lineWidth = 3;
      g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      // 重なった戸の框
      g.lineWidth = 2.2;
      g.beginPath();
      for (let k = 1; k < 3; k++) {
        const xx = C.lerp(a.x, b.x, k / 3);
        g.moveTo(xx, a.y);
        g.lineTo(xx, b.y);
      }
      const ym = P(0, 0.9, Z).y;
      g.moveTo(a.x, ym);
      g.lineTo(b.x, ym);
      g.stroke();
      // 斜めの映り込み
      g.save();
      g.beginPath();
      g.rect(a.x, a.y, b.x - a.x, b.y - a.y);
      g.clip();
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.beginPath();
      g.moveTo(a.x + 10, a.y);
      g.lineTo(a.x + 26, a.y);
      g.lineTo(a.x - 30, b.y);
      g.lineTo(a.x - 46, b.y);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  // 金魚鉢（縁側の上）
  const BOWL = { X: -0.42, Z: 6.55, R: 0.13 };
  const FISH = [
    { ph: 0.3, sp: 0.55, col: '#e8411e', size: 1 },
    { ph: 2.1, sp: 0.42, col: '#f06a2a', size: 0.85 },
  ];
  function drawBowl(g, t, cool) {
    const c = P(BOWL.X, BOWL.R * 0.95, BOWL.Z);
    const R = BOWL.R * c.s;
    // 影
    const fl = P(BOWL.X + 0.05, 0, BOWL.Z);
    g.fillStyle = 'rgba(90,60,30,0.25)';
    g.beginPath();
    g.ellipse(fl.x + R * 0.3, fl.y - 1, R * 1.2, R * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    // 水
    const wy = c.y - R * 0.35;
    g.save();
    g.beginPath();
    g.arc(c.x, c.y, R, 0, Math.PI * 2);
    g.clip();
    const wg = g.createLinearGradient(0, wy, 0, c.y + R);
    wg.addColorStop(0, cool ? 'rgba(150,205,225,0.55)' : 'rgba(200,215,200,0.55)');
    wg.addColorStop(1, cool ? 'rgba(70,140,170,0.6)' : 'rgba(150,170,150,0.6)');
    g.fillStyle = wg;
    g.fillRect(c.x - R, wy, R * 2, R * 2);
    // 水草と石
    g.fillStyle = '#5e8c3a';
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      const bx = c.x - R * 0.4 + k * R * 0.35;
      g.moveTo(bx, c.y + R);
      g.quadraticCurveTo(bx + Math.sin(t * 1.2 + k) * R * 0.15, c.y + R * 0.3, bx + R * 0.05, c.y + R * 0.05);
      g.quadraticCurveTo(bx + R * 0.1, c.y + R * 0.4, bx + R * 0.08, c.y + R);
      g.fill();
    }
    g.fillStyle = '#d9d2c2';
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.ellipse(c.x - R * 0.5 + k * R * 0.2, c.y + R * 0.88, R * 0.12, R * 0.07, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 金魚
    for (const f of FISH) {
      const a = t * f.sp + f.ph;
      const fx = c.x + Math.sin(a) * R * 0.5;
      const fy = c.y + R * 0.15 + Math.sin(a * 1.7 + f.ph) * R * 0.25;
      const dir = Math.cos(a) >= 0 ? 1 : -1;
      const sc = R * 0.2 * f.size;
      g.save();
      g.translate(fx, fy);
      g.scale(dir, 1);
      const wag = Math.sin(t * 9 + f.ph) * 0.4;
      g.fillStyle = 'rgba(255,120,80,0.55)';
      g.beginPath();
      g.moveTo(-sc * 0.6, 0);
      g.quadraticCurveTo(-sc * 1.3, -sc * (0.7 + wag * 0.3), -sc * 1.7, -sc * 0.3 + wag * sc);
      g.quadraticCurveTo(-sc * 1.2, 0, -sc * 1.7, sc * 0.4 + wag * sc);
      g.quadraticCurveTo(-sc * 1.3, sc * 0.7, -sc * 0.6, 0);
      g.fill();
      g.fillStyle = f.col;
      g.beginPath();
      g.ellipse(0, 0, sc * 0.75, sc * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff3e0';
      g.beginPath();
      g.arc(sc * 0.42, -sc * 0.1, sc * 0.11, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#222';
      g.beginPath();
      g.arc(sc * 0.45, -sc * 0.1, sc * 0.06, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();
    // 水面
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(c.x, wy, R * 0.93, R * 0.12, 0, 0, Math.PI * 2);
    g.stroke();
    // ガラスの縁（波打つ口）
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const rr = R * 0.62 + Math.sin(a * 8) * R * 0.05;
      const x = c.x + Math.cos(a) * rr,
        y = c.y - R * 0.78 + Math.sin(a) * rr * 0.22;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    // ガラスの球
    const gg = g.createRadialGradient(c.x - R * 0.35, c.y - R * 0.35, R * 0.05, c.x, c.y, R);
    gg.addColorStop(0, 'rgba(255,255,255,0.35)');
    gg.addColorStop(0.7, 'rgba(255,255,255,0.05)');
    gg.addColorStop(1, 'rgba(120,170,190,0.45)');
    g.fillStyle = gg;
    g.beginPath();
    g.arc(c.x, c.y, R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(c.x, c.y, R * 0.8, Math.PI * 1.05, Math.PI * 1.4);
    g.stroke();
  }

  C.drawOutsideDynamic = function (g, t, wind, cool) {
    g.save();
    g.beginPath();
    g.rect(OP.x0 - 4, OP.y0 - 4, OP.x1 - OP.x0 + 8, ENG_EDGE_Y - OP.y0 + 4);
    g.clip();
    for (const sf of SUNFLOWERS) drawSunflower(g, sf, t, wind, cool > 0.5);
    drawCurtain(g, t, wind, cool > 0.5);
    g.restore();
    g.save();
    g.beginPath();
    g.rect(OP.x0 - 4, OP.y0 - 4, OP.x1 - OP.x0 + 8, OP.y1 - OP.y0 + 8);
    g.clip();
    drawGlassDoors(g, cool > 0.5);
    drawBowl(g, t, cool > 0.5);
    g.restore();
  };

  /* ------------------------------------------------------------------
   *  日だまり（床の光）の事前描画
   * ------------------------------------------------------------------ */
  C.FLOOR_PATCH = [
    [-RM.ow, 0, RM.zb],
    [RM.ow, 0, RM.zb],
    [RM.xr, 0, 4.94],
    [RM.xr, 0, 3.48],
    [-0.98, 0, 3.48],
  ];

  C.drawLightBase = function (g) {
    // 床の日だまり
    g.beginPath();
    C.path3(g, C.FLOOR_PATCH);
    const a = P(0, 0, RM.zb),
      b = P(0, 0, 3.48);
    const gr = g.createLinearGradient(0, a.y, 0, b.y);
    gr.addColorStop(0, 'rgba(255,236,190,1)');
    gr.addColorStop(1, 'rgba(255,226,170,0.85)');
    g.fillStyle = gr;
    g.fill();
    // 右の壁に落ちる光
    g.beginPath();
    C.path3(g, [
      [RM.xr, 0, 4.94],
      [RM.xr, 1.07, 4.94],
      [RM.xr, 0, 3.48],
    ]);
    g.fillStyle = 'rgba(255,230,180,0.8)';
    g.fill();
    // 欄間を抜けた光の帯（麻の葉の影つき）
    const band = [];
    const rx0 = -2.12,
      rx1 = 2.12,
      ry0 = RM.nageshi + 0.03,
      ry1 = RM.ranmaTop - 0.02;
    const c0 = C.sunToFloor(rx0, ry0),
      c1 = C.sunToFloor(rx1, ry0),
      c2 = C.sunToFloor(rx1, ry1),
      c3 = C.sunToFloor(rx0, ry1);
    band.push(c0, c1, c2, c3);
    g.save();
    g.beginPath();
    C.path3(g, [
      [RM.xl, 0, 0.5],
      [RM.xr, 0, 0.5],
      [RM.xr, 0, RM.zb],
      [RM.xl, 0, RM.zb],
    ]);
    g.clip();
    g.beginPath();
    C.path3(g, band);
    g.fillStyle = 'rgba(255,232,185,0.75)';
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = 'rgba(0,0,0,0.9)';
    g.lineWidth = 2.6;
    g.beginPath();
    for (const sg of C.asanohaSegments(rx0, ry0, rx1, ry1, 0.082)) {
      const p = C.sunToFloor(sg[0], sg[1]),
        q = C.sunToFloor(sg[2], sg[3]);
      const pp = P(p[0], 0, p[2]),
        qq = P(q[0], 0, q[2]);
      g.moveTo(pp.x, pp.y);
      g.lineTo(qq.x, qq.y);
    }
    g.stroke();
    // 束の影
    g.lineWidth = 7;
    g.beginPath();
    for (const X of [-0.71, 0.71]) {
      const p = C.sunToFloor(X, ry0),
        q = C.sunToFloor(X, ry1);
      const pp = P(p[0], 0, p[2]),
        qq = P(q[0], 0, q[2]);
      g.moveTo(pp.x, pp.y);
      g.lineTo(qq.x, qq.y);
    }
    g.stroke();
    g.restore();
  };

  // 光の筋（空気中のほこりっぽい明るさ）
  C.drawHaze = function (g, k) {
    const a = P(-RM.ow, RM.oTop, RM.zb),
      b = P(RM.ow, RM.oTop, RM.zb);
    const fl = P(-0.98, 0, 3.48);
    const fr = P(2.7, 0, 3.48);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.lineTo(fr.x, fr.y);
    g.lineTo(fl.x, fl.y);
    g.lineTo(a.x, P(0, 0, RM.zb).y);
    g.closePath();
    const gr = g.createLinearGradient(a.x, a.y, fr.x, fr.y);
    gr.addColorStop(0, 'rgba(255,240,205,' + 0.16 * k + ')');
    gr.addColorStop(0.6, 'rgba(255,236,200,' + 0.07 * k + ')');
    gr.addColorStop(1, 'rgba(255,236,200,0)');
    g.fillStyle = gr;
    g.fill();
  };

  // 床に落ちる葉影（カーテンの葉の位置から計算）
  C.leafShadows = function (g, t, wind, k) {
    for (const L of CUR.leaves) {
      if (L.Y < 1.05 || L.Y > 2.35) continue;
      const sw = C.leafSway(L, t, wind);
      const X = L.X + sw[0],
        Y = L.Y + sw[1];
      // 開口部を通るかどうか
      const t6 = (L.Z - RM.zb) / -SUN[2];
      const y6 = Y + SUN[1] * t6,
        x6 = X + SUN[0] * t6;
      if (y6 > RM.oTop || x6 < -RM.ow) continue;
      const f = C.sunToFloor(X, Y, L.Z);
      if (f[2] > RM.zb) continue;
      const p = P(f[0], 0, f[2]);
      const rr = L.size * 1.25 * p.s;
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      gr.addColorStop(0, 'rgba(0,0,0,' + 0.75 * k + ')');
      gr.addColorStop(0.55, 'rgba(0,0,0,' + 0.45 * k + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.save();
      g.translate(p.x, p.y);
      g.scale(1.25, 0.32);
      g.translate(-p.x, -p.y);
      g.beginPath();
      g.arc(p.x, p.y, rr, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  };

  // 粒子（光の中のほこり）が日差しの中にあるか
  C.inSun = function (X, Y, Z) {
    if (Z > RM.zb) return 1;
    const t = (RM.zb - Z) / -SUN[2];
    const Y6 = Y - SUN[1] * t,
      X6 = X - SUN[0] * t;
    if (X6 < -RM.ow || X6 > RM.ow) return 0;
    if (Y6 > RM.sill && Y6 < RM.oTop) return 1;
    if (Y6 > RM.nageshi + 0.03 && Y6 < RM.ranmaTop - 0.02 && Math.abs(X6) < 2.12) return 0.6;
    return 0;
  };

  C.envInit = function () {
    if (!LEAF_SPR.length) makeLeafSprites();
  };
})();
