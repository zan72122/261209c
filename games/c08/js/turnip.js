'use strict';
// 大きなかぶ：葉っぱ・本体・土・穴・飛び出す物理
(function () {
  const G = window.G, U = G.U;
  const T = G.T = {};
  const GY = G.GY;
  T.X0 = 300; T.rx = 150; T.ry = 128;
  T.TOP = -T.ry * 0.86; T.BOT = T.ry * 1.08;
  T.state = 'buried';
  T.x = T.X0; T.y = GY + 52; T.ang = 0; T.av = 0; T.vx = 0; T.vy = 0;
  T.sq = 0; T.sqv = 0; T.rise = 0; T.jit = 0; T.leafKick = 0; T.leafKickV = 0; T.lift = 0; T.liftV = 0;
  T.rootBend = 0; T.rest = -0.3; T.yLand = GY + 64; T.drag = 0;
  T.hand = [560, GY - 140];

  // ---------- 葉 ----------
  const LEAF = { base0: '#b9d77f', base1: '#5f9b36', base2: '#3b7426', shade: 'rgba(18,48,10,0.24)', rib: 'rgba(225,242,195,0.6)' };
  T.LEAF = LEAF;
  G.drawLeaf = function (ctx, x0, y0, ang, len, w, bend, stemFrac, tone) {
    tone = tone || LEAF;
    stemFrac = stemFrac === undefined ? 0.3 : stemFrac;
    const N = 26, ca = Math.cos(ang), sa = Math.sin(ang);
    const L = [], R = [], M = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const px = s * len, py = bend * len * s * s;
      const tx = len, ty = 2 * bend * len * s, tl = Math.hypot(tx, ty);
      const nx = -ty / tl, ny = tx / tl;
      let wd;
      if (s < stemFrac) wd = w * 0.07;
      else {
        const u = (s - stemFrac) / (1 - stemFrac);
        wd = w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.035)), 0.7);
        wd *= 1 + 0.2 * Math.sin(u * 23 + len * 0.1) * (u < 0.6 ? 1.3 : 0.5);
        if (u < 0.3) wd *= 0.55 + 0.45 * u / 0.3;
        wd = Math.max(wd, w * 0.07);
      }
      const wx = x0 + px * ca - py * sa, wy = y0 + px * sa + py * ca;
      const wnx = nx * ca - ny * sa, wny = nx * sa + ny * ca;
      L.push(wx + wnx * wd, wy + wny * wd); R.push(wx - wnx * wd, wy - wny * wd); M.push(wx, wy);
    }
    const tipx = M[N * 2], tipy = M[N * 2 + 1];
    const gr = ctx.createLinearGradient(x0, y0, tipx, tipy);
    gr.addColorStop(0, tone.base0); gr.addColorStop(Math.min(0.9, stemFrac + 0.15), tone.base1); gr.addColorStop(1, tone.base2);
    ctx.beginPath();
    ctx.moveTo(L[0], L[1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(L[i * 2], L[i * 2 + 1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(R[i * 2], R[i * 2 + 1]);
    ctx.closePath(); ctx.fillStyle = gr; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(M[0], M[1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(M[i * 2], M[i * 2 + 1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(R[i * 2], R[i * 2 + 1]);
    ctx.closePath(); ctx.fillStyle = tone.shade; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(M[0], M[1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(M[i * 2], M[i * 2 + 1]);
    ctx.strokeStyle = tone.rib; ctx.lineWidth = Math.max(0.8, w * 0.07); ctx.lineCap = 'round'; ctx.stroke();
  };
  const droopBend = (ang, d) => d * Math.cos(ang);

  // ---------- かぶの形 ----------
  const OUT = [];
  for (let i = 0; i < 64; i++) {
    const th = i / 64 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    const narrow = s > 0 ? 1 - 0.24 * Math.pow(s, 2.2) : 1 - 0.04 * s * s;
    OUT.push([T.rx * c * narrow, s < 0 ? T.ry * s * 0.86 : T.ry * s * 1.08]);
  }
  function bulbPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(OUT[0][0], OUT[0][1]);
    for (let i = 1; i < OUT.length; i++) {
      const p = OUT[i], q = OUT[(i + 1) % OUT.length];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  }
  T.lowest = function (ang) {   // 回転したときの一番下（中心から）
    const c = Math.cos(ang), s = Math.sin(ang);
    let m = -1e9;
    for (const p of OUT) { const y = p[0] * s + p[1] * c; if (y > m) m = y; }
    return m;
  };
  function rootPath(ctx, b, len) {
    const y0 = T.BOT - 14;
    ctx.beginPath();
    ctx.moveTo(-26, y0 - 6);
    ctx.quadraticCurveTo(-10 + b * 30, y0 + len * 0.45, b * len * 0.92, y0 + len * (1 - b * 0.55));
    ctx.quadraticCurveTo(10 + b * 40, y0 + len * 0.3 - b * 8, 26, y0 - 6);
    ctx.closePath();
  }
  // 本体を描く（ローカル座標。原点＝かぶの中心）
  function drawBody(ctx, light, soil) {
    const rx = T.rx, ry = T.ry;
    // ひげ根
    ctx.save();
    ctx.strokeStyle = 'rgba(214,205,190,0.8)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    const b = T.rootBend;
    for (let i = 0; i < 5; i++) {
      const u = 0.3 + i * 0.13, y = T.BOT - 14 + 120 * u * (1 - b * 0.5);
      const x = b * 120 * u * 0.9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (i % 2 ? 14 : -14), y + 10, x + (i % 2 ? 22 : -20), y + 22 - b * 14); ctx.stroke();
    }
    ctx.restore();
    // 主根
    rootPath(ctx, b, 128);
    const rg = ctx.createLinearGradient(-20, 0, 30, 0);
    rg.addColorStop(0, '#bdb7ae'); rg.addColorStop(0.6, '#ece6da'); rg.addColorStop(1, '#d8cbb8');
    ctx.fillStyle = rg; ctx.fill();
    // 胴体
    bulbPath(ctx);
    const g = ctx.createRadialGradient(rx * 0.32, -ry * 0.38, rx * 0.05, rx * 0.05, 0, rx * 1.25);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#f7f4ee'); g.addColorStop(0.62, '#e4e0d8');
    g.addColorStop(0.86, '#c3bfca'); g.addColorStop(1, '#a29fb6');
    ctx.fillStyle = g; ctx.fill();
    ctx.save();
    bulbPath(ctx); ctx.clip();
    // 夕日のふち光（右から）
    const lg = ctx.createLinearGradient(rx, 0, rx * 0.35, 0);
    lg.addColorStop(0, 'rgba(255,184,120,' + (0.55 * light) + ')'); lg.addColorStop(1, 'rgba(255,190,130,0)');
    ctx.fillStyle = lg; ctx.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.6);
    // 上のうす緑
    const cg = ctx.createRadialGradient(0, T.TOP, 4, 0, T.TOP, rx * 0.7);
    cg.addColorStop(0, 'rgba(176,206,120,0.85)'); cg.addColorStop(0.5, 'rgba(206,226,160,0.35)'); cg.addColorStop(1, 'rgba(220,235,190,0)');
    ctx.fillStyle = cg; ctx.fillRect(-rx, T.TOP - 10, rx * 2, rx);
    // 成長のすじ
    ctx.strokeStyle = 'rgba(120,110,140,0.09)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const yy = -ry * 0.5 + i * ry * 0.26;
      ctx.beginPath(); ctx.ellipse(0, yy - 40, rx * (0.95 - Math.abs(i - 2) * 0.05), 48, 0, 0.25, Math.PI - 0.25); ctx.stroke();
    }
    // 土のよごれ
    if (soil > 0) {
      const sg = ctx.createLinearGradient(0, ry * 0.2, 0, ry * 1.1);
      sg.addColorStop(0, 'rgba(110,72,40,0)'); sg.addColorStop(1, 'rgba(96,62,34,' + 0.55 * soil + ')');
      ctx.fillStyle = sg; ctx.fillRect(-rx, 0, rx * 2, ry * 1.2);
      ctx.fillStyle = 'rgba(92,60,34,' + 0.8 * soil + ')';
      for (const c of CLUMPS) { ctx.beginPath(); ctx.ellipse(c[0], c[1], c[2], c[2] * 0.7, c[3], 0, 7); ctx.fill(); }
    }
    // つや
    const hg = ctx.createRadialGradient(rx * 0.42, -ry * 0.45, 2, rx * 0.42, -ry * 0.45, rx * 0.32);
    hg.addColorStop(0, 'rgba(255,255,255,0.75)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, -ry, rx, ry);
    ctx.restore();
    // くぼみ（葉の付け根）
    ctx.fillStyle = 'rgba(120,150,80,0.55)';
    ctx.beginPath(); ctx.ellipse(0, T.TOP + 4, 22, 6, 0, 0, 7); ctx.fill();
  }
  const CLUMPS = [];
  { const r = U.rng(31); for (let i = 0; i < 14; i++) { const a = 0.3 + r() * 2.5; CLUMPS.push([Math.cos(a) * T.rx * (0.5 + r() * 0.4), T.ry * (0.35 + r() * 0.6), 3 + r() * 6, r() * 3]); } }

  // ---------- 割れ目と土 ----------
  const CRACKS = [];
  {
    const r = U.rng(77);
    for (let i = 0; i < 11; i++) {
      const phi = (i / 10) * Math.PI * 1.0 + (r() - 0.5) * 0.2;
      let x = Math.cos(phi) * 1.0, y = Math.sin(phi);
      let dir = phi + (r() - 0.5) * 0.5;
      const pts = [[x, y]];
      let L = 0;
      for (let k = 0; k < 7; k++) {
        const st = 0.12 + r() * 0.1;
        dir += (r() - 0.5) * 0.9;
        x += Math.cos(dir) * st; y += Math.sin(dir) * st * 0.6 + 0.02;
        L += st; pts.push([x, y, L]);
      }
      CRACKS.push({ pts, th: (i % 5) * 0.12 + r() * 0.1, len: L });
    }
  }
  const LUMPS = [];
  { const r = U.rng(5); for (let i = 0; i < 18; i++) LUMPS.push([-1.12 + i / 17 * 2.24 + (r() - 0.5) * 0.05, 7 + r() * 9, r()]); }

  function halfWidthAtGround() {
    const y = GY - T.y;  // かぶ中心から地面までの距離（ローカル）
    if (y < 0) { const s = y / (T.ry * 0.86); return T.rx * Math.sqrt(Math.max(0, 1 - s * s)); }
    const s = y / (T.ry * 1.08); return T.rx * Math.sqrt(Math.max(0, 1 - s * s)) * (1 - 0.24 * Math.pow(s, 2.2));
  }
  T.crown = function () {   // 葉の付け根（世界座標）
    if (T.state === 'buried') {
      const piv = [T.X0, GY + 60];
      const p = U.rot(T.x - piv[0] + T.jit, T.y + T.TOP - piv[1], T.ang);
      return [piv[0] + p[0], piv[1] + p[1]];
    }
    const p = U.rot(0, T.TOP * (1 - T.sq), T.ang);
    return [T.x + p[0], T.y + p[1]];
  };

  // 地面の穴まわり（地面と同じ層に描く）
  T.drawGround = function (ctx, P) {
    const hw = T.state === 'buried' ? halfWidthAtGround() : 140;
    if (T.state === 'buried') {
      const g = ctx.createRadialGradient(T.X0, GY + 6, 20, T.X0, GY + 6, hw + 80);
      g.addColorStop(0, 'rgba(58,36,22,0.85)'); g.addColorStop(0.7, 'rgba(70,44,26,0.55)'); g.addColorStop(1, 'rgba(70,44,26,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(T.X0, GY + 6, hw + 80, 36, 0, 0, 7); ctx.fill();
      return;
    }
    // 抜けたあとの穴
    const cx = T.X0, cy = GY + 8;
    ctx.fillStyle = 'rgba(66,42,24,0.7)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 2, 215, 44, 0, 0, 7); ctx.fill();
    const pg = ctx.createRadialGradient(cx, cy - 10, 10, cx, cy, 150);
    pg.addColorStop(0, '#120a06'); pg.addColorStop(0.55, '#24160d'); pg.addColorStop(1, '#4a3020');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(cx, cy, 148, 30, 0, 0, 7); ctx.fill();
    // 手前の内壁の明るさ
    ctx.fillStyle = 'rgba(120,80,48,0.55)';
    ctx.beginPath(); ctx.ellipse(cx, cy - 6, 140, 22, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.ellipse(cx, cy - 14, 120, 12, 0, Math.PI * 1.95, Math.PI * 1.05, true); ctx.fill();
    // ふちの土くれ
    for (let i = 0; i < LUMPS.length; i++) {
      const L = LUMPS[i], a = (i / LUMPS.length) * Math.PI * 2;
      const x = cx + Math.cos(a) * 158, y = cy + Math.sin(a) * 34;
      const r = L[1] * 1.2;
      const lg = ctx.createRadialGradient(x + r * 0.3, y - r * 0.4, 1, x, y, r);
      lg.addColorStop(0, '#9c6c44'); lg.addColorStop(1, '#553620');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(x, y, r * 1.3, r * 0.8, 0, 0, 7); ctx.fill();
    }
  };

  // 埋まっている状態のかぶ（葉の茎・葉・本体・土のえり・割れ目）
  T.drawBuried = function (ctx, P, light, t) {
    const cr = T.crown();
    const hand = T.hand;
    // 自由な葉（うしろ）
    const FREE = [[-2.5, 210, 46], [-2.1, 238, 52], [-1.68, 232, 50], [-1.26, 196, 44]];
    for (let i = 0; i < FREE.length; i++) {
      const f = FREE[i];
      const a = f[0] + T.ang * 1.3 + Math.sin(t * 1.6 + i * 1.7) * 0.045 + T.leafKick * (0.6 + i * 0.15);
      G.drawLeaf(ctx, cr[0] + (i - 1.5) * 6, cr[1] + 4, a, f[1], f[2], droopBend(a, 0.16), 0.28);
    }
    // 熊がにぎる茎
    for (let i = 0; i < 5; i++) {
      const sx = cr[0] + (i - 2) * 7, sy = cr[1] + 2;
      const hx = hand[0] + (i - 2) * 2.5, hy = hand[1] + (i - 2) * 1.5;
      const mx = (sx + hx) / 2, my = (sy + hy) / 2 + 16 - T.leafKick * 30;
      const gr = ctx.createLinearGradient(sx, sy, hx, hy);
      gr.addColorStop(0, '#d9e8b0'); gr.addColorStop(1, '#8dbd57');
      ctx.strokeStyle = gr; ctx.lineWidth = 6.5 - Math.abs(i - 2); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
    }
    // 本体（地面より上だけ）
    const hw = halfWidthAtGround();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(T.X0 - hw - 60, -3000); ctx.lineTo(T.X0 - hw - 60, GY);
    ctx.lineTo(T.X0 - hw, GY);
    for (let i = 0; i <= 20; i++) { const u = -1 + i / 10; ctx.lineTo(T.X0 + u * hw, GY + 10 * Math.sqrt(Math.max(0, 1 - u * u))); }
    ctx.lineTo(T.X0 + hw + 60, GY); ctx.lineTo(T.X0 + hw + 60, -3000); ctx.closePath();
    ctx.clip();
    const piv = [T.X0, GY + 60];
    ctx.translate(piv[0], piv[1]); ctx.rotate(T.ang); ctx.translate(T.x - piv[0] + T.jit, T.y - piv[1]);
    drawBody(ctx, light, 0.15);
    // 地面際の影
    const sg = ctx.createLinearGradient(0, GY - T.y - 40, 0, GY - T.y + 10);
    sg.addColorStop(0, 'rgba(60,40,30,0)'); sg.addColorStop(1, 'rgba(60,40,30,0.45)');
    ctx.fillStyle = sg; ctx.fillRect(-T.rx * 1.2, GY - T.y - 40, T.rx * 2.4, 60);
    ctx.restore();
    // 土のえり
    for (let i = 0; i < LUMPS.length; i++) {
      const L = LUMPS[i];
      const u = L[0] * (1 + P * 0.12);
      const x = T.X0 + u * hw, y = GY + 9 * Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))) + 2 - P * L[2] * 3;
      const r = L[1] * (1 + P * 0.25);
      const lg = ctx.createRadialGradient(x + r * 0.3, y - r * 0.5, 1, x, y, r * 1.2);
      lg.addColorStop(0, '#a87650'); lg.addColorStop(0.6, '#6e4729'); lg.addColorStop(1, '#4a2f1b');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(x, y, r * 1.35, r * 0.75, 0, 0, 7); ctx.fill();
    }
    // 割れ目
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const c of CRACKS) {
      const vis = U.clamp((P - c.th) / 0.45, 0, 1);
      if (vis <= 0) continue;
      const lim = vis * c.len;
      ctx.strokeStyle = 'rgba(34,20,12,0.85)'; ctx.lineWidth = 3.2;
      ctx.beginPath();
      const p0 = c.pts[0];
      ctx.moveTo(T.X0 + p0[0] * (hw + 6), GY + 8 + p0[1] * 10);
      for (let k = 1; k < c.pts.length; k++) {
        const p = c.pts[k], q = c.pts[k - 1];
        let f = 1;
        if (p[2] > lim) f = U.clamp((lim - (q[2] || 0)) / (p[2] - (q[2] || 0)), 0, 1);
        const x = q[0] + (p[0] - q[0]) * f, y = q[1] + (p[1] - q[1]) * f;
        ctx.lineTo(T.X0 + x * (hw + 6), GY + 8 + y * 10 + (y > 0 ? y * 9 : 0));
        if (f < 1) break;
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(170,120,80,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    }
  };
  // 熊の手の先から出る葉先
  T.drawGripBlades = function (ctx, hx, hy, t) {
    const B = [[-2.85, 150, 40], [-2.55, 168, 44], [-2.25, 160, 42], [-1.95, 140, 38], [-1.7, 118, 34]];
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      const a = b[0] + Math.sin(t * 1.9 + i) * 0.05 - T.leafKick * 0.5;
      G.drawLeaf(ctx, hx + (i - 2) * 3, hy - 4, a, b[1], b[2], droopBend(a, 0.3), 0.12);
    }
  };

  // 抜けたあと・飛んでいる間
  const FLY = [[-2.65, 212, 46], [-2.35, 240, 52], [-2.08, 252, 54], [-1.83, 246, 52], [-1.6, 236, 50], [-1.36, 248, 52], [-1.1, 230, 48], [-0.85, 210, 46], [-0.6, 190, 42]];
  T.drawFree = function (ctx, light, t) {
    ctx.save();
    ctx.translate(T.x, T.y); ctx.rotate(T.ang); ctx.scale(1 + T.sq, 1 - T.sq);
    const lag = U.clamp(T.vy / 3000, -0.5, 0.5);
    for (let i = 0; i < FLY.length; i++) {
      const f = FLY[i];
      const sway = Math.sin(t * 1.5 + i * 1.3) * 0.05 + T.leafKick * (i - 4) * 0.08;
      const la = f[0] + sway + lag * (f[0] < -1.6 ? -1 : 1) * 0.6;
      const wa = la + T.ang;
      G.drawLeaf(ctx, (i - 4) * 6, T.TOP + 6, la, f[1], f[2], droopBend(wa, 0.22 + lag * 0.4), 0.28);
    }
    drawBody(ctx, light, 1);
    ctx.restore();
  };
  // 地面の影（抜けたあと）
  T.drawShadow = function (ctx, sun) {
    if (T.state === 'buried') return;
    const h = U.clamp(1 - (T.yLand - (T.y + T.lowest(T.ang))) / 500, 0.2, 1);
    ctx.fillStyle = 'rgba(30,18,30,' + (0.3 * h * (0.4 + 0.6 * sun)) + ')';
    ctx.beginPath(); ctx.ellipse(T.x - 90 * sun, T.yLand + 2, 150 + 120 * sun, 20, 0, 0, 7); ctx.fill();
  };

  // ---------- 物理 ----------
  T.launch = function () {
    T.state = 'fly';
    const cr = T.crown();
    // 埋まっている時の見た目の位置から出発
    T.x = T.X0 + (T.x - T.X0); T.y = T.y;
    T.vx = 150; T.vy = -1500; T.av = 0;
    const tl = 0.95;
    T.av = (Math.PI * 2 + T.rest - T.ang) / tl;
    T.rootBend = 0.1;
    return cr;
  };
  T.update = function (dt, ctxEvents) {
    // 葉のゆれ（ばね）
    T.leafKickV += (-50 * T.leafKick - 5 * T.leafKickV) * dt;
    T.leafKick += T.leafKickV * dt;
    if (T.state === 'buried') {
      T.av += (-58 * T.ang - 4.2 * T.av) * dt;
      T.ang += T.av * dt;
      T.ang = U.clamp(T.ang, -0.22, 0.22);
      return;
    }
    if (T.state === 'fly') {
      T.vy += 3000 * dt;
      T.x += T.vx * dt; T.y += T.vy * dt; T.ang += T.av * dt;
      T.rootBend = U.lerp(T.rootBend, 0.25, dt * 2);
      const low = T.y + T.lowest(T.ang);
      if (T.vy > 0 && low >= T.yLand) {
        T.y -= low - T.yLand;
        const imp = T.vy;
        T.vy = -T.vy * 0.3; T.vx *= 0.5; T.av *= 0.25;
        T.sqv += imp * 0.00025;
        if (ctxEvents) ctxEvents('land', imp);
        if (Math.abs(T.vy) < 160) { T.state = 'rest'; T.vy = 0; }
      }
      return;
    }
    // rest：ゆれて落ち着く（ドラッグで傾けられる）
    const full = Math.PI * 2;
    const target = full + T.rest + T.drag;
    T.av += (-38 * (T.ang - target) - 5.5 * T.av) * dt;
    T.ang += T.av * dt;
    T.vx *= Math.pow(0.02, dt); T.x += T.vx * dt;
    T.vy += 3000 * dt; T.y += T.vy * dt;
    const low = T.y + T.lowest(T.ang);
    if (low > T.yLand) { T.y -= low - T.yLand; if (T.vy > 0) T.vy = T.vy > 200 ? -T.vy * 0.25 : 0; }
    T.rootBend = U.lerp(T.rootBend, 1, dt * 3);
    T.sqv += (-260 * T.sq - 14 * T.sqv) * dt; T.sq += T.sqv * dt;
    T.sq = U.clamp(T.sq, -0.15, 0.15);
  };
  T.hitTest = function (wx, wy) {
    if (T.state === 'buried') return false;
    return Math.hypot((wx - T.x) / (T.rx * 1.1), (wy - T.y) / (T.ry * 1.2)) < 1;
  };
})();
