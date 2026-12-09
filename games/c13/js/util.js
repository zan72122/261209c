'use strict';
/* c13 鼻息ピンポン運び — 共通ユーティリティ・投影・部屋の寸法 */
(function () {
  const C = (window.C13 = {});

  C.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  C.lerp = (a, b, t) => a + (b - a) * t;
  C.smooth = (a, b, x) => {
    let t = (x - a) / (b - a);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  };
  C.ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  C.easeOut = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
  C.rand = (a, b) => a + Math.random() * (b - a);
  C.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  C.mulberry = function (seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const perm = [];
  {
    const r = C.mulberry(77);
    for (let i = 0; i < 1024; i++) perm.push(r());
  }
  C.noise = (x) => {
    const i = Math.floor(x),
      f = x - i,
      u = f * f * (3 - 2 * f);
    return perm[i & 1023] * (1 - u) + perm[(i + 1) & 1023] * u;
  };
  C.snoise = (x) => C.noise(x) * 2 - 1;
  C.col = (c, a) =>
    a === undefined
      ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
      : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  C.mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  C.mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  C.canvas = function (w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w));
    cv.height = Math.max(1, Math.ceil(h));
    return cv;
  };

  // 2-bone IK: 関節位置を返す（bend: +1 / -1 で曲がる向き）
  C.ik = function (jx, jy, px, py, a, b, bend) {
    let dx = px - jx,
      dy = py - jy;
    let d = Math.hypot(dx, dy);
    const maxd = a + b - 1e-4;
    if (d > maxd) {
      px = jx + (dx / d) * maxd;
      py = jy + (dy / d) * maxd;
      dx = px - jx;
      dy = py - jy;
      d = maxd;
    }
    d = Math.max(d, Math.abs(a - b) + 1e-4);
    const ang = Math.acos(C.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const base = Math.atan2(dy, dx);
    const t = base + ang * bend;
    return { x: jx + Math.cos(t) * a, y: jy + Math.sin(t) * a, px, py };
  };

  // 太さが変わる管（脚・しっぽ・首）のパスを作る
  C.tubePath = function (ctx, pts, ws) {
    const n = pts.length;
    const L = [],
      Rr = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[Math.max(0, i - 1)],
        p1 = pts[Math.min(n - 1, i + 1)];
      let tx = p1[0] - p0[0],
        ty = p1[1] - p0[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const w = ws[i] / 2;
      L.push([pts[i][0] - ty * w, pts[i][1] + tx * w]);
      Rr.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
    }
    ctx.beginPath();
    ctx.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
    // 先端の丸
    {
      const p = pts[n - 1],
        q = pts[n - 2];
      const a = Math.atan2(p[1] - q[1], p[0] - q[0]);
      ctx.arc(p[0], p[1], ws[n - 1] / 2, a + Math.PI / 2, a - Math.PI / 2, true);
    }
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(Rr[i][0], Rr[i][1]);
    {
      const p = pts[0],
        q = pts[1];
      const a = Math.atan2(p[1] - q[1], p[0] - q[0]);
      ctx.arc(p[0], p[1], ws[0] / 2, a + Math.PI / 2, a - Math.PI / 2, true);
    }
    ctx.closePath();
  };

  C.bez3 = function (p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  };

  // 凸包（単調連鎖）
  C.hull = function (pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [],
      up = [];
    for (const q of p) {
      while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
      lo.push(q);
    }
    for (let i = p.length - 1; i >= 0; i--) {
      const q = p[i];
      while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
      up.push(q);
    }
    up.pop();
    lo.pop();
    return lo.concat(up);
  };

  C.poly = function (ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  };

  /* ---------- 視点（カメラは床に寝そべった子どもの目の高さ） ---------- */
  const V = (C.V = {
    W: 800, H: 600, dpr: 1, cx: 400, hY: 200, f: 900, camX: 0, hc: 0.34,
    zoom: 1, laneY: 480, baseF: 900, bobY: 0,
  });
  C.SX = (x, z) => V.cx + ((x - V.camX) * V.f) / z;
  C.SY = (y, z) => V.hY + V.bobY + ((V.hc - y) * V.f) / z;
  C.SC = (z) => V.f / z;
  C.P = (x, y, z) => [C.SX(x, z), C.SY(y, z)];
  C.layout = function (W, H) {
    V.W = W;
    V.H = H;
    V.cx = W / 2;
    const land = W >= H * 1.05;
    V.baseF = Math.min(1.567 * H, 0.95 * W);
    V.laneY = H * (land ? 0.8 : 0.7);
    C.applyZoom();
  };
  C.applyZoom = function () {
    V.f = V.baseF * V.zoom;
    V.hY = V.laneY - (V.hc * V.f) / 1.0;
  };

  /* ---------- 部屋（単位：メートル） ---------- */
  const R = (C.R = {
    wallZ: 3.2,
    leftX: -1.7,
    rightX: 5.0,
    ceilY: 2.4,
    laneZ: 1.0,
    ballR: 0.02,
    girlZ: 0.9,
    win: { x0: 2.5, x1: 4.3, y0: 0.03, y1: 2.0, mid: 3.4 },
    sun: { dx: -0.2, dy: -0.8 }, // 窓から手前へ1m進むごとの移動量
    rug: { x0: 1.1, x1: 2.2, z0: 0.5, z1: 2.35, h: 0.008 },
    box: { x0: 3.4, x1: 3.82, z0: 0.82, z1: 1.2, h: 0.09, flap: 0.15 },
    table: { x0: 0.85, x1: 1.8, z0: 1.65, z1: 2.15, h: 0.38, t: 0.03 },
    sofa: { x0: -1.55, x1: 0.55, z0: 2.36, z1: 3.15 },
    drapeZ: 3.1,
    startX: 0.0,
  });
  R.box.ramp0 = R.box.x0 - Math.sqrt(R.box.flap * R.box.flap - R.box.h * R.box.h);

  // 窓のある点を通った日差しが床に落ちる位置
  C.sunFloor = function (xw, yw) {
    const t = yw / -R.sun.dy;
    return [xw + R.sun.dx * t, R.wallZ - t];
  };
  // 物体の点からの日差しの影が床に落ちる位置
  C.shadowFloor = function (x, y, z) {
    const t = y / -R.sun.dy;
    return [x + R.sun.dx * t, z - t];
  };

  // ある3D点にどれだけ日が当たるか（0..1）
  C.sunLit = function (x, y, z) {
    const S = C.S;
    if (!S || S.light <= 0.002) return 0;
    const t = R.wallZ - z;
    if (t < 0) return 0;
    const wx = x - R.sun.dx * t;
    const wy = y - R.sun.dy * t;
    const w = R.win;
    const o0 = Math.max(w.x0 + 0.04, S.curtain.l);
    const o1 = Math.min(w.x1 - 0.04, S.curtain.r);
    if (o1 <= o0) return 0;
    let k = C.smooth(o0 - 0.015, o0 + 0.025, wx) * (1 - C.smooth(o1 - 0.025, o1 + 0.015, wx));
    k *= C.smooth(w.y0 + 0.03, w.y0 + 0.07, wy) * (1 - C.smooth(w.y1 - 0.07, w.y1 - 0.03, wy));
    const m = w.mid;
    k *= 1 - C.smooth(m - 0.065, m - 0.035, wx) * (1 - C.smooth(m + 0.035, m + 0.065, wx));
    return k * S.sunI;
  };
})();
