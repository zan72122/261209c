'use strict';
// ---------- ブランコの物理 ----------
// 振り子：θ（前が＋）、ω。At は「目標の振れ幅」。漕ぐと At が増え、エネルギーが少しずつ足される。
const SW = {
  Z: 5.0, Z2: 6.15,
  chainL: 2.26,
  w0: Math.sqrt(9.8 / 1.95),
  th: 0, om: 0, At: 0,
  walk: false, walkTarget: 0,
  // 2つ目（だれも乗っていない）
  th2: 0.02, om2: 0,
  AMAX: 84 * DEG,
};
function swingAmp(th, om) {
  const w0 = SW.w0;
  const c = Math.cos(th) - (om * om) / (2 * w0 * w0);
  return Math.acos(clamp(c, -1, 1));
}
function swingEnergy(th, om) { return (om * om) / (2 * SW.w0 * SW.w0) + (1 - Math.cos(th)); }

function swingStep(dt, wind, assistK) {
  const w0 = SW.w0, w02 = w0 * w0;
  const n = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    if (SW.walk) {
      // 指で後ろへ引いている：やわらかいバネで目標の角度へ
      const k = 26;
      const acc = k * (SW.walkTarget - SW.th) - 2 * Math.sqrt(k) * SW.om;
      SW.om += acc * h; SW.th += SW.om * h;
    } else {
      const e = swingEnergy(SW.th, SW.om);
      const et = 1 - Math.cos(SW.At);
      const om = SW.om;
      const gain = et > e ? 2.6 * (assistK || 1) : 0.9;
      const u = gain * w02 * (et - e) * om / (om * om + 0.09);
      // 風がほんの少し押す
      const wf = wind * 0.05 * w02 * Math.cos(SW.th);
      SW.om += (-w02 * Math.sin(SW.th) + u + wf) * h;
      SW.th += SW.om * h;
    }
    // 2つ目：風と、フレームの小さなゆれで動く
    const wb = wind * 0.09 * w02;
    SW.om2 += (-w02 * Math.sin(SW.th2) - 0.22 * SW.om2 + wb * (0.6 + 0.4 * Math.sin(perfT * 0.7)) - 0.012 * w02 * Math.sin(SW.th)) * h;
    SW.th2 += SW.om2 * h;
  }
  // 空気でゆっくり弱まる
  SW.At = Math.max(0, SW.At - (0.016 * SW.At + 0.003) * dt);
  if (SW.th > 1.55) { SW.th = 1.55; SW.om = Math.min(SW.om, 0); }
  if (SW.th < -1.55) { SW.th = -1.55; SW.om = Math.max(SW.om, 0); }
}
let perfT = 0;

// ---------- 描画：鉄パイプ・くさり ----------
function pipe2D(g, x1, y1, x2, y2, w1, w2, c, cl, cd, lx, ly) {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1e-3;
  const nx = -dy / l, ny = dx / l;
  const side = nx * lx + ny * ly >= 0 ? 1 : -1;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, rr = (w1 + w2) / 4;
  const gr = g.createLinearGradient(mx - nx * rr * side, my - ny * rr * side, mx + nx * rr * side, my + ny * rr * side);
  gr.addColorStop(0, css(cd)); gr.addColorStop(0.45, css(c)); gr.addColorStop(0.78, css(cl)); gr.addColorStop(1, css(mixc(c, cl, 0.3)));
  g.fillStyle = gr;
  quad(g, x1, y1, x2, y2, w1, w2);
}
function pipe3D(g, A, B, wm, c, cl, cd, L) {
  const a = P(A[0], A[1], A[2]), b = P(B[0], B[1], B[2]);
  pipe2D(g, a[0], a[1], b[0], b[1], wm * a[2], wm * b[2], c, cl, cd, L[0], L[1]);
}

// くさり：輪を1つずつ
function drawChain(g, x1, y1, x2, y2, k, s, dark) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len, uy = dy / len, ang = Math.atan2(dy, dx);
  const pitch = 0.034 * k;
  const n = Math.max(1, Math.round(len / pitch));
  const st = len / n;
  const c = dark ? darken(pal('chain', s), 0.25) : pal('chain', s);
  const cl = dark ? pal('chain', s) : pal('chainLt', s);
  const cd = pal('chainDk', s);
  const lw = Math.max(0.6, 0.009 * k);
  // 影側
  g.lineCap = 'round';
  g.strokeStyle = css(cd); g.lineWidth = lw * 1.25;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const cx = x1 + ux * st * (i + 0.5), cy = y1 + uy * st * (i + 0.5);
    if (i % 2 === 0) { g.moveTo(cx + Math.cos(ang) * st * 0.62 + Math.cos(ang + 1.57) * st * 0.26, cy + Math.sin(ang) * st * 0.62 + Math.sin(ang + 1.57) * st * 0.26); g.ellipse(cx, cy, st * 0.66, st * 0.27, ang, 0, TAU); }
    else { g.moveTo(cx - ux * st * 0.62, cy - uy * st * 0.62); g.lineTo(cx + ux * st * 0.62, cy + uy * st * 0.62); }
  }
  g.stroke();
  g.strokeStyle = css(c); g.lineWidth = lw;
  g.beginPath();
  for (let i = 0; i < n; i += 2) {
    const cx = x1 + ux * st * (i + 0.5), cy = y1 + uy * st * (i + 0.5);
    g.moveTo(cx + Math.cos(ang) * st * 0.62, cy + Math.sin(ang) * st * 0.62);
    g.ellipse(cx, cy, st * 0.62, st * 0.24, ang, 0, TAU);
  }
  g.stroke();
  // ひかり
  g.strokeStyle = css(cl, 0.8); g.lineWidth = lw * 0.5;
  g.beginPath();
  for (let i = 1; i < n; i += 2) {
    const cx = x1 + ux * st * (i + 0.5), cy = y1 + uy * st * (i + 0.5);
    g.moveTo(cx - ux * st * 0.45, cy - uy * st * 0.45); g.lineTo(cx + ux * st * 0.3, cy + uy * st * 0.3);
  }
  g.stroke();
  g.lineCap = 'butt';
}

// 3D位置：ブランコのくさりの点（pivotから d m）
function chainPt(Zc, th, d) {
  return P(Math.sin(th) * d, FRAME.top - 0.02 - Math.cos(th) * d, Zc);
}

// 背景側：奥の柱、はり、安全柵
function drawFrameBack(g, s, L) {
  const c = pal('frame', s), cl = pal('frameLt', s), cd = pal('frameDk', s);
  // 安全柵（黄色）
  const fc = pal('fence', s), fl = lighten(fc, 0.35 + 0.2 * s), fd = pal('fenceDk', s);
  for (const sx of [-1, 1]) {
    for (let Z = SAFE.Z1; Z >= SAFE.Z0 - 0.01; Z -= 1.225) pipe3D(g, [sx * SAFE.X, 0, Z], [sx * SAFE.X, SAFE.h, Z], 0.05, fc, fl, fd, L);
    pipe3D(g, [sx * SAFE.X, SAFE.h * 0.5, SAFE.Z1], [sx * SAFE.X, SAFE.h * 0.5, SAFE.Z0], 0.04, fc, fl, fd, L);
    pipe3D(g, [sx * SAFE.X, SAFE.h, SAFE.Z1], [sx * SAFE.X, SAFE.h, SAFE.Z0], 0.05, fc, fl, fd, L);
  }
  // 奥のA型の柱
  const Zf = FRAME.Zf;
  pipe3D(g, [0, FRAME.top, Zf], [-FRAME.foot, 0, Zf], FRAME.pipe, c, cl, cd, L);
  pipe3D(g, [0, FRAME.top, Zf], [FRAME.foot, 0, Zf], FRAME.pipe, c, cl, cd, L);
  // はり（奥から手前へ）
  pipe3D(g, [0, FRAME.top + 0.02, Zf + 0.1], [0, FRAME.top + 0.02, FRAME.Zn - 0.1], FRAME.beam, c, cl, cd, L);
  // 吊り金具
  const mc = mixc(hex('#7b8186'), hex('#a7adb3'), s);
  for (const Z of [SW.Z - 0.21, SW.Z + 0.21, SW.Z2 - 0.21, SW.Z2 + 0.21]) {
    const a = P(0, FRAME.top - 0.02, Z);
    g.fillStyle = css(mc); g.fillRect(a[0] - 0.025 * a[2], a[1] - 0.06 * a[2], 0.05 * a[2], 0.07 * a[2]);
    g.fillStyle = css(lighten(mc, 0.4), 0.7); g.fillRect(a[0] + 0.005 * a[2], a[1] - 0.06 * a[2], 0.012 * a[2], 0.07 * a[2]);
  }
}
function drawFrameFront(g, s, L) {
  const c = pal('frame', s), cl = pal('frameLt', s), cd = pal('frameDk', s);
  const Zn = FRAME.Zn;
  pipe3D(g, [0, FRAME.top, Zn], [-FRAME.foot, 0, Zn], FRAME.pipe, c, cl, cd, L);
  pipe3D(g, [0, FRAME.top, Zn], [FRAME.foot, 0, Zn], FRAME.pipe, c, cl, cd, L);
  // 頂点の金具
  const a = P(0, FRAME.top + 0.02, Zn);
  g.fillStyle = css(cd); g.beginPath(); g.arc(a[0], a[1], 0.085 * a[2], 0, TAU); g.fill();
  g.fillStyle = css(c); g.beginPath(); g.arc(a[0] - 0.01 * a[2], a[1] - 0.01 * a[2], 0.07 * a[2], 0, TAU); g.fill();
  g.fillStyle = css(cl, 0.7); g.beginPath(); g.arc(a[0] + 0.02 * a[2], a[1] - 0.025 * a[2], 0.03 * a[2], 0, TAU); g.fill();
}

// 座板（横から見た形）。中心 Zc、角度 th
function drawSeat(g, Zc, th, s, empty) {
  const near = chainPt(Zc - 0.21, th, SW.chainL), far = chainPt(Zc + 0.21, th, SW.chainL);
  const k = (near[2] + far[2]) / 2;
  const ca = Math.cos(th), sa = Math.sin(th);
  const hw = 0.11, th_ = 0.035;
  const col = pal('seat', s), lt = lighten(col, 0.25 + 0.2 * s);
  // 上の面（奥と手前をつなぐ）
  const pts = (p, kk, d) => [p[0] - ca * hw * kk + sa * d * kk, p[1] + sa * hw * kk + ca * d * kk, p[0] + ca * hw * kk + sa * d * kk, p[1] - sa * hw * kk + ca * d * kk];
  const nT = pts(near, near[2], 0), fT = pts(far, far[2], 0);
  g.fillStyle = css(lt);
  g.beginPath(); g.moveTo(fT[0], fT[1]); g.lineTo(fT[2], fT[3]); g.lineTo(nT[2], nT[3]); g.lineTo(nT[0], nT[1]); g.closePath(); g.fill();
  // 手前の側面
  const nB = pts(near, near[2], th_);
  g.fillStyle = css(col);
  g.beginPath(); g.moveTo(nT[0], nT[1]); g.lineTo(nT[2], nT[3]); g.lineTo(nB[2], nB[3]); g.lineTo(nB[0], nB[1]); g.closePath(); g.fill();
  // 金具
  g.fillStyle = css(pal('chainDk', s));
  g.beginPath(); g.arc(near[0], near[1], 0.018 * near[2], 0, TAU); g.fill();
  return { near, far };
}
