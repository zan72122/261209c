'use strict';
/* リビングの描画：壁・床・窓・カーテン・家具・日差し・ほこり */
(function () {
  const C = window.C13;
  const R = C.R,
    V = C.V;
  const Room = (C.Room = {});
  const SX = C.SX,
    SY = C.SY;

  /* ---------- 天井・壁 ---------- */
  Room.drawWalls = function (ctx, S) {
    const W = V.W,
      H = V.H;
    const zw = R.wallZ;
    // 天井
    ctx.fillStyle = '#d9d4ca';
    ctx.fillRect(0, 0, W, H);
    const yCeil = SY(R.ceilY, zw);
    if (yCeil > 0) {
      const g = ctx.createLinearGradient(0, 0, 0, yCeil);
      g.addColorStop(0, '#cfc9be');
      g.addColorStop(1, '#e2ddd3');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, yCeil);
    }
    // 奥の壁
    const xl = SX(R.leftX, zw),
      xr = SX(R.rightX, zw);
    const yb = SY(0, zw);
    const top = Math.max(-10, yCeil);
    const pat = ctx.createPattern(C.Tex.wall, 'repeat');
    if (pat.setTransform && window.DOMMatrix) pat.setTransform(new DOMMatrix().translate(SX(0, zw), 0));
    ctx.fillStyle = pat;
    ctx.fillRect(xl, top, xr - xl, yb - top);
    // 窓から離れるほど少し暗く（窓の光が壁を照らす）
    const wc = SX((R.win.x0 + R.win.x1) / 2, zw);
    const rg = ctx.createRadialGradient(wc, yb - 40, 10, wc, yb - 40, Math.max(W, H) * 1.1);
    rg.addColorStop(0, 'rgba(255,250,240,0.0)');
    rg.addColorStop(1, 'rgba(60,50,40,0.35)');
    ctx.fillStyle = rg;
    ctx.fillRect(xl, top, xr - xl, yb - top);
    // 天井際の影
    if (yCeil > 0) {
      const g = ctx.createLinearGradient(0, yCeil, 0, yCeil + 40);
      g.addColorStop(0, 'rgba(60,50,40,0.18)');
      g.addColorStop(1, 'rgba(60,50,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(xl, yCeil, xr - xl, 40);
    }

    drawWindow(ctx, S);
    drawOutlet(ctx, 1.05, 0.22);

    // 幅木
    const bh = SY(0.065, zw);
    ctx.fillStyle = '#efe9df';
    ctx.fillRect(xl, bh, xr - xl, yb - bh);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(xl, yb - 1.5, xr - xl, 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(xl, bh, xr - xl, 1);
  };

  Room.drawSideWalls = function (ctx) {
    const zw = R.wallZ,
      zn = 0.2;
    const side = (x, col) => {
      const p = [C.P(x, R.ceilY, zw), C.P(x, 0, zw), C.P(x, 0, zn), C.P(x, R.ceilY, zn)];
      C.poly(ctx, p);
      const g = ctx.createLinearGradient(p[1][0], 0, p[2][0], 0);
      g.addColorStop(0, col[0]);
      g.addColorStop(1, col[1]);
      ctx.fillStyle = g;
      ctx.fill();
      // 幅木
      const q = [C.P(x, 0.065, zw), C.P(x, 0, zw), C.P(x, 0, zn), C.P(x, 0.065, zn)];
      C.poly(ctx, q);
      ctx.fillStyle = '#e4ddd1';
      ctx.fill();
      // 角の線
      ctx.strokeStyle = 'rgba(40,30,20,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      ctx.lineTo(p[1][0], p[1][1]);
      ctx.stroke();
    };
    if (SX(R.leftX, R.wallZ) > -5) side(R.leftX, ['#d8d1c5', '#bfb7aa']);
    if (SX(R.rightX, R.wallZ) < V.W + 5) side(R.rightX, ['#e2dcd2', '#c9c1b4']);
  };

  function drawOutlet(ctx, x, y) {
    const z = R.wallZ;
    const s = C.SC(z);
    const cx = SX(x, z),
      cy = SY(y, z);
    const w = 0.07 * s,
      h = 0.11 * s;
    ctx.fillStyle = '#f6f3ee';
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b3833';
    for (const dy of [-0.022, 0.022]) {
      ctx.fillRect(cx - 0.012 * s, cy + dy * s - 0.006 * s, 0.004 * s, 0.012 * s);
      ctx.fillRect(cx + 0.008 * s, cy + dy * s - 0.006 * s, 0.004 * s, 0.012 * s);
    }
  }

  /* ---------- 掃き出し窓と外の景色 ---------- */
  function drawWindow(ctx, S) {
    const w = R.win,
      z = R.wallZ;
    const x0 = SX(w.x0, z),
      x1 = SX(w.x1, z),
      y0 = SY(w.y1, z),
      y1 = SY(w.y0, z);
    if (x1 < 0 || x0 > V.W) return;
    // 見えている部分だけ描く（カーテンの開き）
    const ox0 = SX(Math.max(w.x0, S.curtain.l - 0.02), z),
      ox1 = SX(Math.min(w.x1, S.curtain.r + 0.02), z);
    if (ox1 > ox0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox0, y0, ox1 - ox0, y1 - y0);
      ctx.clip();
      drawOutside(ctx, S);
      // ガラスの映り込み
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(255,255,255,0.10)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.0)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.08)');
      g.addColorStop(1, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      // サッシ
      const fr = '#c7c9c6',
        frd = '#9fa29f';
      const rectW = (xa, xb, ya, yb, c) => {
        const a = C.P(xa, yb, z),
          b = C.P(xb, ya, z);
        ctx.fillStyle = c;
        ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      };
      rectW(w.x0, w.x1, w.y0, w.y0 + 0.06, frd); // レール
      rectW(w.x0, w.x1, w.y0 + 0.06, w.y0 + 0.075, fr);
      rectW(w.x0, w.x0 + 0.04, w.y0, w.y1, fr);
      rectW(w.x1 - 0.04, w.x1, w.y0, w.y1, fr);
      rectW(w.mid - 0.045, w.mid + 0.045, w.y0, w.y1, fr);
      rectW(w.mid - 0.004, w.mid + 0.004, w.y0, w.y1, frd);
      rectW(w.x0, w.x1, w.y1 - 0.04, w.y1, fr);
      // クレセント錠
      rectW(w.mid - 0.02, w.mid + 0.02, 0.88, 0.93, '#b4b6b3');
      // 光の縁
      if (S.light > 0) {
        ctx.globalAlpha = 0.35 * S.light;
        rectW(w.x0 + 0.04, w.x0 + 0.05, w.y0 + 0.07, w.y1 - 0.04, '#fff6dc');
        rectW(w.mid + 0.045, w.mid + 0.055, w.y0 + 0.07, w.y1 - 0.04, '#fff6dc');
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }

  function drawOutside(ctx, S) {
    const W = V.W;
    const w = R.win;
    const y0 = SY(w.y1, R.wallZ) - 5,
      y1 = SY(w.y0, R.wallZ) + 5;
    // 空
    const zs = 40;
    const g = ctx.createLinearGradient(0, SY(6, zs), 0, SY(0, zs));
    g.addColorStop(0, '#6ea6dc');
    g.addColorStop(0.7, '#b9d7ee');
    g.addColorStop(1, '#e8f1f2');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, W, y1 - y0);
    const t = S.t;
    // 雲
    for (let i = 0; i < 5; i++) {
      const cz = 60;
      const cxw = ((i * 9.7 + t * 0.12) % 46) - 18;
      const cyw = 9 + (i % 3) * 2.5;
      const sx = SX(cxw, cz),
        sy = SY(cyw, cz),
        sc = C.SC(cz);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.ellipse(sx + (k - 1.5) * 1.3 * sc, sy - (k % 2) * 0.5 * sc, 1.6 * sc, 0.9 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 木（まるい樹冠を重ねる）
    const crowns = (z, n, seed, yb, rad, col, hi) => {
      const rnd = C.mulberry(seed);
      for (let i = 0; i < n; i++) {
        const wx = -14 + i * (34 / n) + rnd() * 1.2;
        const r0 = rad * (0.75 + rnd() * 0.5);
        const wy = yb + r0 * (1.1 + rnd() * 0.6);
        const sway = Math.sin(t * 0.6 + i) * 0.02 * r0;
        const sx = SX(wx + sway, z),
          sy = SY(wy, z),
          rp = r0 * C.SC(z);
        if (sx < -rp * 2 || sx > V.W + rp * 2) continue;
        const g2 = ctx.createRadialGradient(sx - rp * 0.3, sy - rp * 0.4, rp * 0.1, sx, sy, rp * 1.1);
        g2.addColorStop(0, hi);
        g2.addColorStop(1, col);
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(sx, sy, rp, 0, Math.PI * 2);
        ctx.arc(sx - rp * 0.7, sy + rp * 0.35, rp * 0.75, 0, Math.PI * 2);
        ctx.arc(sx + rp * 0.7, sy + rp * 0.3, rp * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(sx - rp * 1.4, sy + rp * 0.3, rp * 2.8, SY(yb - 1, z) - sy);
      }
    };
    crowns(30, 22, 5, 0.5, 2.2, '#86a68a', '#b4cdb0');
    crowns(16, 16, 9, -0.2, 1.4, '#5e8a57', '#93b882');
    // 生け垣
    {
      const z = 7;
      const sxl = SX(w.x0 - 3, z),
        sxr = SX(w.x1 + 3, z);
      const top = 0.7;
      ctx.fillStyle = '#4d7a41';
      ctx.fillRect(sxl, SY(top - 0.05, z), sxr - sxl, SY(-0.45, z) - SY(top - 0.05, z));
      const rp = 0.17 * C.SC(z);
      for (let wx = w.x0 - 3; wx < w.x1 + 3; wx += 0.22) {
        const sx = SX(wx, z),
          sy = SY(top + 0.03 * Math.sin(wx * 7.3), z);
        const g2 = ctx.createRadialGradient(sx - rp * 0.3, sy - rp * 0.4, rp * 0.1, sx, sy, rp);
        g2.addColorStop(0, '#86b061');
        g2.addColorStop(1, '#4d7a41');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(sx, sy, rp, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 芝生
    {
      const ya = SY(-0.4, 7),
        yb2 = SY(-0.4, 4);
      const gg = ctx.createLinearGradient(0, ya, 0, yb2);
      gg.addColorStop(0, '#7fa452');
      gg.addColorStop(1, '#9cbc5a');
      ctx.fillStyle = gg;
      ctx.fillRect(0, ya, W, Math.max(1, yb2 - ya + 40));
    }
    // ウッドデッキ
    {
      const za = 3.25,
        zb = 4.3,
        yd = -0.04;
      const p = [C.P(w.x0 - 1, yd, zb), C.P(w.x1 + 1, yd, zb), C.P(w.x1 + 1, yd, za), C.P(w.x0 - 1, yd, za)];
      C.poly(ctx, p);
      ctx.fillStyle = '#a77d55';
      ctx.fill();
      ctx.strokeStyle = 'rgba(70,45,25,0.45)';
      ctx.lineWidth = 1;
      for (let zz = za; zz < zb; zz += 0.11) {
        ctx.beginPath();
        ctx.moveTo(SX(w.x0 - 1, zz), SY(yd, zz));
        ctx.lineTo(SX(w.x1 + 1, zz), SY(yd, zz));
        ctx.stroke();
      }
      // デッキの縁
      const e = [C.P(w.x0 - 1, yd, zb), C.P(w.x1 + 1, yd, zb), C.P(w.x1 + 1, yd - 0.06, zb), C.P(w.x0 - 1, yd - 0.06, zb)];
      C.poly(ctx, e);
      ctx.fillStyle = '#7c5a3a';
      ctx.fill();
    }
    // 鉢植えの花
    drawFlowerPot(ctx, 3.0, 3.85, S.t);
    drawFlowerPot(ctx, 4.05, 3.75, S.t + 2);
  }

  function drawFlowerPot(ctx, x, z, t) {
    const s = C.SC(z);
    const cx = SX(x, z),
      by = SY(-0.04, z);
    ctx.fillStyle = '#b5653f';
    ctx.beginPath();
    ctx.moveTo(cx - 0.11 * s, by - 0.2 * s);
    ctx.lineTo(cx + 0.11 * s, by - 0.2 * s);
    ctx.lineTo(cx + 0.08 * s, by);
    ctx.lineTo(cx - 0.08 * s, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(cx - 0.11 * s, by - 0.2 * s, 0.22 * s, 0.025 * s);
    // 葉
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.32 + Math.sin(t * 1.3 + i) * 0.04;
      const L = (0.12 + (i % 3) * 0.03) * s;
      ctx.fillStyle = i % 2 ? '#3f7a3a' : '#4d8b44';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * L * 0.6, by - 0.2 * s + Math.sin(a) * L * 0.6, L * 0.5, L * 0.22, a, 0, Math.PI * 2);
      ctx.fill();
    }
    // 花
    for (let i = 0; i < 5; i++) {
      const fx = cx + (i - 2) * 0.045 * s + Math.sin(t + i) * 0.004 * s,
        fy = by - (0.32 + (i % 2) * 0.04) * s;
      ctx.fillStyle = i % 2 ? '#e0414b' : '#ec5a62';
      ctx.beginPath();
      ctx.arc(fx, fy, 0.03 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,220,0.5)';
      ctx.beginPath();
      ctx.arc(fx - 0.008 * s, fy - 0.01 * s, 0.01 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* ---------- 床 ---------- */
  Room.drawFloor = function (ctx) {
    const tex = C.Tex.floor,
      T = C.Tex;
    const tw = tex.width;
    const yTop = Math.max(0, Math.floor(SY(0, R.wallZ)));
    const step = 1;
    for (let sy = yTop; sy < V.H; sy += step) {
      const yy = sy + 0.5 - V.hY - V.bobY;
      if (yy <= 0) continue;
      let z = (V.hc * V.f) / yy;
      if (z > R.wallZ) continue;
      if (z < T.FZ0 + 0.002) z = T.FZ0 + 0.002;
      const xL = V.camX + ((0 - V.cx) * z) / V.f,
        xR = V.camX + ((V.W - V.cx) * z) / V.f;
      let u0 = (xL - T.FX0) * T.TPM,
        u1 = (xR - T.FX0) * T.TPM;
      const v = (z - T.FZ0) * T.TPM;
      let d0 = 0,
        d1 = V.W;
      const k = V.W / (u1 - u0);
      if (u0 < 0) {
        d0 = -u0 * k;
        u0 = 0;
      }
      if (u1 > tw) {
        d1 = V.W - (u1 - tw) * k;
        u1 = tw;
      }
      if (u1 - u0 < 1) continue;
      ctx.drawImage(tex, u0, v, u1 - u0, 1, d0, sy, d1 - d0, step + 0.6);
    }
  };

  // つやのある床に映る窓の明るさ
  Room.drawFloorSheen = function (ctx, S) {
    const z = R.wallZ;
    const yb = SY(0, z);
    const glow = 0.1 + 0.32 * S.light;
    const xa = SX(Math.max(R.win.x0, S.curtain.l - 0.05) - 0.1, z),
      xb = SX(Math.min(R.win.x1, S.curtain.r + 0.05) + 0.1, z);
    const xc0 = SX(2.25, z),
      xc1 = SX(4.6, z);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    // カーテン（閉）の淡い映り込み
    const h = (SY(-1.2, z) - yb) * 1.0;
    let g = ctx.createLinearGradient(0, yb, 0, yb + h);
    g.addColorStop(0, `rgba(170,185,215,${0.16 * (1 - S.light)})`);
    g.addColorStop(1, 'rgba(170,185,215,0)');
    ctx.fillStyle = g;
    ctx.fillRect(xc0, yb, xc1 - xc0, h);
    if (xb > xa) {
      g = ctx.createLinearGradient(0, yb, 0, yb + h * 1.3);
      g.addColorStop(0, `rgba(255,240,210,${glow})`);
      g.addColorStop(0.5, `rgba(255,240,210,${glow * 0.3})`);
      g.addColorStop(1, 'rgba(255,240,210,0)');
      ctx.fillStyle = g;
      ctx.fillRect(xa, yb, xb - xa, h * 1.3);
    }
    ctx.restore();
  };

  /* ---------- 日差し（床の光だまり） ---------- */
  Room.panes = function (S) {
    const w = R.win;
    const o0 = Math.max(w.x0 + 0.04, S.curtain.l),
      o1 = Math.min(w.x1 - 0.04, S.curtain.r);
    const out = [];
    const ya = w.y0 + 0.075,
      yb = w.y1 - 0.04;
    const a0 = o0,
      a1 = Math.min(o1, w.mid - 0.045);
    if (a1 > a0 + 0.002) out.push([a0, a1, ya, yb]);
    const b0 = Math.max(o0, w.mid + 0.045),
      b1 = o1;
    if (b1 > b0 + 0.002) out.push([b0, b1, ya, yb]);
    return out;
  };

  Room.patchPolys = function (S) {
    return Room.panes(S).map(([xa, xb, ya, yb]) => {
      const p = [C.sunFloor(xa, ya), C.sunFloor(xb, ya), C.sunFloor(xb, yb), C.sunFloor(xa, yb)];
      return p.map(([x, z]) => C.P(x, 0, z));
    });
  };

  // 光のバッファ（半解像度）に光だまりを描き、影を抜く
  Room.renderLight = function (lctx, lw, lh, S, shadows) {
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, lw, lh);
    if (S.light <= 0.003) return false;
    const k = lw / V.W;
    lctx.setTransform(k, 0, 0, k, 0, 0);
    const polys = Room.patchPolys(S);
    if (!polys.length) return false;
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(255,214,150,${S.sunI})`;
    for (const p of polys) {
      C.poly(lctx, p);
      lctx.fill();
    }
    // 影
    lctx.globalCompositeOperation = 'destination-out';
    for (const sh of shadows) {
      lctx.fillStyle = `rgba(0,0,0,${sh.a})`;
      C.poly(lctx, sh.pts);
      lctx.fill();
    }
    lctx.globalCompositeOperation = 'source-over';
    return true;
  };

  // 床の楕円（影）をスクリーン座標の多角形に
  Room.floorEllipse = function (x, z, ra, rb, ang, n) {
    n = n || 18;
    const pts = [];
    const ca = Math.cos(ang),
      sa = Math.sin(ang);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const u = Math.cos(t) * ra,
        v = Math.sin(t) * rb;
      const wx = x + u * ca - v * sa,
        wz = z + u * sa + v * ca;
      pts.push(C.P(wx, 0, Math.max(0.25, wz)));
    }
    return pts;
  };
  // 球の日なたの影
  Room.sunShadowOfSphere = function (x, y, z, r) {
    const [sx, sz] = C.shadowFloor(x, y, z);
    const ang = Math.atan2(-1, R.sun.dx);
    const el = 1 / Math.sin(Math.atan2(-R.sun.dy, Math.hypot(R.sun.dx, 1)));
    return Room.floorEllipse(sx, sz, r * el, r, ang);
  };

  /* ---------- 光の筋（ゴッドレイ） ---------- */
  Room.drawRays = function (ctx, S) {
    if (S.light <= 0.003) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const z = R.wallZ;
    const panes = Room.panes(S);
    const t = S.t;
    for (const [xa, xb, ya, yb] of panes) {
      const top = [
        [xa, ya],
        [xb, ya],
        [xb, yb],
        [xa, yb],
      ];
      const pts = [];
      top.forEach(([x, y]) => {
        pts.push(C.P(x, y, z));
        const f = C.sunFloor(x, y);
        pts.push(C.P(f[0], 0, f[1]));
      });
      const hull = C.hull(pts);
      const wa = C.P((xa + xb) / 2, (ya + yb) / 2, z);
      const fb = C.sunFloor((xa + xb) / 2, (ya + yb) * 0.6);
      const fa = C.P(fb[0], 0, fb[1]);
      const g = ctx.createLinearGradient(wa[0], wa[1], fa[0], fa[1]);
      const a = 0.11 * S.sunI * S.light;
      g.addColorStop(0, `rgba(255,226,170,${a})`);
      g.addColorStop(0.6, `rgba(255,220,160,${a * 0.5})`);
      g.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = g;
      C.poly(ctx, hull);
      ctx.fill();
      // 細い筋
      for (let i = 0; i < 4; i++) {
        const u = (i + 0.5) / 4 + Math.sin(t * 0.3 + i * 1.7) * 0.06;
        const xm = xa + (xb - xa) * u;
        const hw = (xb - xa) * 0.05;
        const q = [];
        [
          [xm - hw, ya],
          [xm + hw, ya],
          [xm + hw, yb],
          [xm - hw, yb],
        ].forEach(([x, y]) => {
          q.push(C.P(x, y, z));
          const f = C.sunFloor(x, y);
          q.push(C.P(f[0], 0, f[1]));
        });
        const hq = C.hull(q);
        const aa = a * 0.5 * (0.5 + 0.5 * Math.sin(t * 0.5 + i * 2.3));
        const g2 = ctx.createLinearGradient(wa[0], wa[1], fa[0], fa[1]);
        g2.addColorStop(0, `rgba(255,235,190,${aa})`);
        g2.addColorStop(1, 'rgba(255,235,190,0)');
        ctx.fillStyle = g2;
        C.poly(ctx, hq);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  /* ---------- ほこり（日差しの中できらきら） ---------- */
  const motes = [];
  Room.initMotes = function () {
    for (let i = 0; i < 110; i++) {
      motes.push({
        x: C.rand(-1.5, 5),
        y: C.rand(0.02, 1.3),
        z: C.rand(0.7, 3.0),
        p: Math.random() * 100,
        vx: 0,
        vy: 0,
        s: C.rand(0.6, 1.4),
      });
    }
  };
  Room.updateMotes = function (dt, S, windFn) {
    const t = S.t;
    for (const m of motes) {
      m.vx += (C.snoise(t * 0.2 + m.p) * 0.01 - m.vx * 0.5) * dt;
      m.vy += (C.snoise(t * 0.17 + m.p * 1.3) * 0.008 - 0.002 - m.vy * 0.5) * dt;
      if (windFn && m.z < 1.4) {
        const w = windFn(m.x, m.y);
        if (w) {
          m.vx += w.wx * 0.8 * dt;
          m.vy += w.wy * 0.8 * dt;
        }
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      // 画面の範囲にまわす
      const half = (V.W / V.f) * m.z * 0.55 + 0.2;
      if (m.x < V.camX - half) m.x += half * 2;
      if (m.x > V.camX + half) m.x -= half * 2;
      if (m.y < 0.01) m.y = 1.3;
      if (m.y > 1.35) m.y = 0.02;
    }
  };
  Room.drawMotes = function (ctx, S) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const lit = C.sunLit(m.x, m.y, m.z);
      const tw = 0.6 + 0.4 * Math.sin(S.t * 3 + m.p * 7);
      const a = (0.05 + lit * 0.85) * tw;
      if (a < 0.03) continue;
      const sx = SX(m.x, m.z),
        sy = SY(m.y, m.z);
      if (sx < -5 || sx > V.W + 5 || sy < -5 || sy > V.H + 5) continue;
      const r = Math.max(0.6, 0.0011 * m.s * C.SC(m.z));
      ctx.fillStyle = `rgba(255,240,210,${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  /* ---------- カーテン ---------- */
  Room.drawDrapes = function (ctx, S, behindFn) {
    const z = R.drapeZ;
    const L0 = 2.22,
      R1 = 4.58;
    const t = S.t;
    const sway = S.drapeSway || 0;
    drawPanel(ctx, L0, S.curtain.l, z, t, 0, S, sway, behindFn, true);
    drawPanel(ctx, S.curtain.r, R1, z, t, 2.1, S, sway, behindFn, false);
    // レール（縦画面なら見える）
    const ry = SY(2.18, z);
    if (ry > 0) {
      ctx.fillStyle = '#d8d6d0';
      ctx.fillRect(SX(L0 - 0.05, z), ry - 0.02 * C.SC(z), SX(R1 + 0.05, z) - SX(L0 - 0.05, z), 0.02 * C.SC(z));
      ctx.fillStyle = 'rgba(90,85,80,0.35)';
      ctx.fillRect(SX(L0 - 0.05, z), ry - 0.004 * C.SC(z), SX(R1 + 0.05, z) - SX(L0 - 0.05, z), 0.004 * C.SC(z));
    }
  };

  function drawPanel(ctx, xa, xb, z, t, ph, S, sway, behindFn, isLeft) {
    if (xb - xa < 0.01) return;
    const X0 = SX(xa, z),
      X1 = SX(xb, z);
    if (X1 < -20 || X0 > V.W + 20) return;
    const yT = SY(2.19, z); // レールから下がる
    const yB = SY(0.012, z);
    const width = xb - xa;
    const folds = 7;
    const gather = C.clamp(1 - (width - 0.4) / 0.8, 0, 1); // 1=まとまっている
    const amp = (0.006 + 0.012 * gather) * C.SC(z);
    const base = [96, 112, 140];
    const lit = S.light;
    const swayA = Math.sin(t * 0.7 + ph) * 0.15 + sway * 0.6;
    // 折り目の明暗
    const g = ctx.createLinearGradient(X0, 0, X1, 0);
    const N = folds * 6;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const c = Math.cos((u * folds + 0.25) * Math.PI * 2 + swayA * 0.6);
      const k = 0.62 + 0.3 * (0.5 + 0.5 * c) + 0.08 * (1 - Math.abs(u - 0.5) * 2);
      const col = C.mulc(base, k);
      g.addColorStop(u, C.col(col));
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(X0, yT);
    ctx.lineTo(X1, yT);
    // 裾の波
    const n = 40;
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      const x = X0 + (X1 - X0) * u;
      const c = Math.cos((u * folds + 0.25) * Math.PI * 2 + swayA * 0.6);
      const y = yB - amp * (0.5 + 0.5 * c) + Math.sin(t * 1.1 + u * 4 + ph) * amp * 0.25;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    // 外の光が透ける（閉じている時は布全体がほんのり光る）
    const glow = ctx.createLinearGradient(0, yB - 2.0 * C.SC(z), 0, yB);
    const ga = 0.28 * (1 - lit * 0.6);
    glow.addColorStop(0, `rgba(255,232,190,${ga})`);
    glow.addColorStop(0.7, `rgba(255,232,190,${ga * 0.55})`);
    glow.addColorStop(1, `rgba(255,232,190,${ga * 0.25})`);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = glow;
    ctx.fillRect(X0, yT, X1 - X0, yB - yT);
    ctx.globalCompositeOperation = 'source-over';
    // 布の向こうの猫の影
    if (behindFn) behindFn(ctx, xa, xb);
    // 合わせ目の光
    const edgeX = isLeft ? X1 : X0;
    const eg = ctx.createLinearGradient(edgeX + (isLeft ? -14 : 14), 0, edgeX, 0);
    eg.addColorStop(0, 'rgba(255,240,210,0)');
    eg.addColorStop(1, `rgba(255,240,210,${0.35 + 0.2 * lit})`);
    ctx.fillStyle = eg;
    ctx.fillRect(Math.min(edgeX, edgeX + (isLeft ? -14 : 14)), yT, 14, yB - yT);
    // 床際の影
    const sg = ctx.createLinearGradient(0, yB - 0.12 * C.SC(z), 0, yB);
    sg.addColorStop(0, 'rgba(20,20,30,0)');
    sg.addColorStop(1, 'rgba(20,20,30,0.28)');
    ctx.fillStyle = sg;
    ctx.fillRect(X0, yB - 0.12 * C.SC(z), X1 - X0, 0.12 * C.SC(z) + 2);
    ctx.restore();
  }

  // 閉じたカーテンの隙間からの細い光（床）
  Room.drawSliver = function (ctx, S) {
    const gap = S.curtain.r - S.curtain.l;
    if (gap > 0.15) return;
    const xm = (S.curtain.l + S.curtain.r) / 2;
    const hw = 0.009 + gap * 0.5;
    const ya = R.win.y0 + 0.08,
      yb = R.win.y1 - 0.04;
    const pts = [
      [xm - hw, ya],
      [xm + hw, ya],
      [xm + hw, yb],
      [xm - hw, yb],
    ].map(([x, y]) => {
      const f = C.sunFloor(x, y);
      return C.P(f[0], 0, f[1]);
    });
    const a = 0.55 * (1 - C.smooth(0.04, 0.15, gap));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
    g.addColorStop(0, `rgba(255,220,160,${a})`);
    g.addColorStop(1, `rgba(255,220,160,${a * 0.5})`);
    ctx.fillStyle = g;
    C.poly(ctx, pts);
    ctx.fill();
    ctx.restore();
  };

  /* ---------- ソファ ---------- */
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  }
  function frontRect(ctx, xa, xb, ya, yb, z, rad, fill) {
    const s = C.SC(z);
    const X = SX(xa, z),
      Y = SY(yb, z);
    rrect(ctx, X, Y, (xb - xa) * s, (yb - ya) * s, rad * s);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function vgrad(ctx, ya, yb, z, c0, c1) {
    const g = ctx.createLinearGradient(0, SY(yb, z), 0, SY(ya, z));
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    return g;
  }

  Room.drawSofa = function (ctx, S) {
    const s0 = R.sofa;
    const zf = s0.z0;
    if (SX(s0.x1, zf) < -10 || SX(s0.x0, 3.15) > V.W + 10) return;
    const fab = '#9b9285',
      fabL = '#b5ad9f',
      fabD = '#6f675c';
    // 背もたれのフレーム
    frontRect(ctx, s0.x0 + 0.05, s0.x1 - 0.05, 0.1, 0.84, 3.1, 0.06, vgrad(ctx, 0.1, 0.84, 3.1, fabL, fabD));
    // 背クッション
    const zc = 2.9;
    const half = (s0.x0 + s0.x1) / 2;
    frontRect(ctx, s0.x0 + 0.2, half - 0.005, 0.42, 0.8, zc, 0.07, vgrad(ctx, 0.42, 0.8, zc, '#beb6a8', '#8e8679'));
    frontRect(ctx, half + 0.005, s0.x1 - 0.2, 0.42, 0.8, zc, 0.07, vgrad(ctx, 0.42, 0.8, zc, '#beb6a8', '#8e8679'));
    // 置きクッション（からし色）
    {
      const z = 2.72,
        s = C.SC(z);
      const cx = SX(0.18, z),
        cy = SY(0.58, z);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.12 + Math.sin(S.t * 0.4) * 0.003);
      const w = 0.36 * s,
        h = 0.34 * s;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2);
      ctx.quadraticCurveTo(0, -h / 2 + 0.03 * s, w / 2, -h / 2);
      ctx.quadraticCurveTo(w / 2 - 0.03 * s, 0, w / 2, h / 2);
      ctx.quadraticCurveTo(0, h / 2 - 0.03 * s, -w / 2, h / 2);
      ctx.quadraticCurveTo(-w / 2 + 0.03 * s, 0, -w / 2, -h / 2);
      const g = ctx.createRadialGradient(-w * 0.15, -h * 0.2, 2, 0, 0, w * 0.7);
      g.addColorStop(0, '#dcae52');
      g.addColorStop(1, '#a87a26');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
    // 座面
    const seatZ = 2.37;
    frontRect(ctx, s0.x0 + 0.2, half - 0.004, 0.25, 0.45, seatZ, 0.05, vgrad(ctx, 0.25, 0.45, seatZ, '#c2baac', '#8c8477'));
    frontRect(ctx, half + 0.004, s0.x1 - 0.2, 0.25, 0.45, seatZ, 0.05, vgrad(ctx, 0.25, 0.45, seatZ, '#c2baac', '#8c8477'));
    // 台座
    frontRect(ctx, s0.x0 + 0.02, s0.x1 - 0.02, 0.13, 0.27, seatZ + 0.01, 0.02, vgrad(ctx, 0.13, 0.27, seatZ, fab, fabD));
    // 脚
    for (const lx of [s0.x0 + 0.07, s0.x1 - 0.07]) {
      const z = 2.42,
        s = C.SC(z);
      ctx.fillStyle = '#4a3322';
      ctx.beginPath();
      ctx.moveTo(SX(lx - 0.02, z), SY(0.13, z));
      ctx.lineTo(SX(lx + 0.02, z), SY(0.13, z));
      ctx.lineTo(SX(lx + 0.012, z), SY(0, z));
      ctx.lineTo(SX(lx - 0.012, z), SY(0, z));
      ctx.closePath();
      ctx.fill();
    }
    // 右のひじ掛け：外側面
    if (V.camX > s0.x1) {
      const p = [C.P(s0.x1, 0.62, 2.36), C.P(s0.x1, 0.62, 3.12), C.P(s0.x1, 0.13, 3.12), C.P(s0.x1, 0.13, 2.36)];
      C.poly(ctx, p);
      const g = ctx.createLinearGradient(p[0][0], 0, p[1][0], 0);
      g.addColorStop(0, '#77706a');
      g.addColorStop(1, '#4a453f');
      ctx.fillStyle = g;
      ctx.fill();
    }
    if (V.camX < s0.x0) {
      const p = [C.P(s0.x0, 0.62, 2.36), C.P(s0.x0, 0.62, 3.12), C.P(s0.x0, 0.13, 3.12), C.P(s0.x0, 0.13, 2.36)];
      C.poly(ctx, p);
      ctx.fillStyle = '#6a635a';
      ctx.fill();
    }
    // ひじ掛け前面
    frontRect(ctx, s0.x0, s0.x0 + 0.21, 0.13, 0.62, 2.35, 0.08, vgrad(ctx, 0.13, 0.62, 2.35, fabL, fabD));
    frontRect(ctx, s0.x1 - 0.21, s0.x1, 0.13, 0.62, 2.35, 0.08, vgrad(ctx, 0.13, 0.62, 2.35, fabL, fabD));
    // 縫い目
    ctx.strokeStyle = 'rgba(60,50,40,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(SX(half, seatZ), SY(0.44, seatZ));
    ctx.lineTo(SX(half, seatZ), SY(0.26, seatZ));
    ctx.stroke();
    // ソファの下の暗がり
    {
      const z = 2.4;
      const g = ctx.createLinearGradient(0, SY(0.13, z), 0, SY(0, z));
      g.addColorStop(0, 'rgba(12,8,6,0.92)');
      g.addColorStop(1, 'rgba(12,8,6,0.6)');
      ctx.fillStyle = g;
      ctx.fillRect(SX(s0.x0 + 0.03, z), SY(0.13, z), SX(s0.x1 - 0.03, z) - SX(s0.x0 + 0.03, z), SY(0, z) - SY(0.13, z));
    }
    // ソファの下からのぞく猫
    if (Room.underSofa) Room.underSofa(ctx);
  };

  /* ---------- ローテーブル ---------- */
  const TW = '#7a5236',
    TWL = '#94684a',
    TWD = '#4f3423';
  function leg(ctx, x, z, h) {
    const w = 0.022;
    const p = [C.P(x - w, h, z), C.P(x + w, h, z), C.P(x + w, 0, z), C.P(x - w, 0, z)];
    C.poly(ctx, p);
    const g = ctx.createLinearGradient(p[0][0], 0, p[1][0], 0);
    g.addColorStop(0, TWD);
    g.addColorStop(0.4, TWL);
    g.addColorStop(1, TWD);
    ctx.fillStyle = g;
    ctx.fill();
  }
  Room.drawTableBack = function (ctx) {
    const tb = R.table;
    leg(ctx, tb.x0 + 0.06, tb.z1 - 0.06, tb.h - tb.t);
    leg(ctx, tb.x1 - 0.06, tb.z1 - 0.06, tb.h - tb.t);
  };
  Room.drawTableFront = function (ctx, S) {
    const tb = R.table;
    const yb = tb.h - tb.t;
    // 天板の上のマグカップ（見える部分だけ）
    {
      const z = 1.92,
        x = 1.55,
        s = C.SC(z);
      const cx = SX(x, z);
      const top = SY(tb.h + 0.095, z),
        bot = SY(tb.h, z);
      const w = 0.085 * s;
      const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
      g.addColorStop(0, '#d9dbe0');
      g.addColorStop(0.35, '#f7f8fa');
      g.addColorStop(1, '#a9adb5');
      ctx.fillStyle = g;
      ctx.fillRect(cx - w / 2, top, w, bot - top);
      ctx.fillStyle = '#e9ebef';
      ctx.beginPath();
      ctx.ellipse(cx, top, w / 2, 0.006 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d2d5db';
      ctx.lineWidth = 0.012 * s;
      ctx.beginPath();
      ctx.arc(cx + w / 2 + 0.012 * s, (top + bot) / 2, 0.022 * s, -1.3, 1.3);
      ctx.stroke();
      // 湯気（ゆらゆら）
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 0.008 * s;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        for (let k = 0; k <= 10; k++) {
          const yy = top - k * 0.012 * s;
          const xx = cx + (i - 0.5) * 0.02 * s + Math.sin(S.t * 1.5 + k * 0.6 + i * 2) * 0.008 * s;
          if (k === 0) ctx.moveTo(xx, yy);
          else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
      }
    }
    // 天板の裏（カメラが低いので見える）
    const u = [C.P(tb.x0, yb, tb.z0), C.P(tb.x1, yb, tb.z0), C.P(tb.x1, yb, tb.z1), C.P(tb.x0, yb, tb.z1)];
    C.poly(ctx, u);
    ctx.fillStyle = '#3a271b';
    ctx.fill();
    // 側面
    if (V.camX > tb.x1) {
      const p = [C.P(tb.x1, tb.h, tb.z0), C.P(tb.x1, tb.h, tb.z1), C.P(tb.x1, yb, tb.z1), C.P(tb.x1, yb, tb.z0)];
      C.poly(ctx, p);
      ctx.fillStyle = TWD;
      ctx.fill();
    }
    if (V.camX < tb.x0) {
      const p = [C.P(tb.x0, tb.h, tb.z0), C.P(tb.x0, tb.h, tb.z1), C.P(tb.x0, yb, tb.z1), C.P(tb.x0, yb, tb.z0)];
      C.poly(ctx, p);
      ctx.fillStyle = TWD;
      ctx.fill();
    }
    // 前の脚
    leg(ctx, tb.x0 + 0.06, tb.z0 + 0.06, yb);
    leg(ctx, tb.x1 - 0.06, tb.z0 + 0.06, yb);
    // 天板の前面
    const f = [C.P(tb.x0, tb.h, tb.z0), C.P(tb.x1, tb.h, tb.z0), C.P(tb.x1, yb, tb.z0), C.P(tb.x0, yb, tb.z0)];
    C.poly(ctx, f);
    const g = ctx.createLinearGradient(0, f[0][1], 0, f[2][1]);
    g.addColorStop(0, TWL);
    g.addColorStop(1, TW);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,230,200,0.25)';
    ctx.fillRect(f[0][0], f[0][1], f[1][0] - f[0][0], 1);
  };

  /* ---------- 観葉植物 ---------- */
  Room.drawMonstera = function (ctx, S) {
    const x = -1.22,
      z = 2.95;
    const s = C.SC(z);
    const cx = SX(x, z),
      by = SY(0, z);
    if (cx < -0.8 * s || cx > V.W + 0.8 * s) return;
    // 鉢
    const pw = 0.34 * s,
      ph = 0.36 * s;
    const g = ctx.createLinearGradient(cx - pw / 2, 0, cx + pw / 2, 0);
    g.addColorStop(0, '#cfcac0');
    g.addColorStop(0.35, '#f1eee8');
    g.addColorStop(1, '#a9a399');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - pw / 2, by - ph);
    ctx.lineTo(cx + pw / 2, by - ph);
    ctx.lineTo(cx + pw * 0.42, by);
    ctx.lineTo(cx - pw * 0.42, by);
    ctx.closePath();
    ctx.fill();
    // 葉
    const leaves = [
      [-0.9, 0.78, 0.2],
      [-0.4, 0.95, 0.24],
      [0.2, 0.9, 0.22],
      [0.7, 0.72, 0.2],
      [-1.2, 0.55, 0.17],
      [1.1, 0.5, 0.17],
      [0.0, 0.62, 0.19],
    ];
    leaves.forEach(([a, hgt, sz], i) => {
      const sw = Math.sin(S.t * 0.6 + i * 1.3) * 0.03 + C.snoise(S.t * 0.3 + i) * 0.02;
      const ang = a * 0.55 + sw;
      const lx = cx + Math.sin(ang) * hgt * 0.6 * s,
        ly = by - ph - Math.cos(ang) * hgt * 0.75 * s;
      // 茎
      ctx.strokeStyle = '#3f6b33';
      ctx.lineWidth = 0.012 * s;
      ctx.beginPath();
      ctx.moveTo(cx + a * 0.02 * s, by - ph);
      ctx.quadraticCurveTo(cx + a * 0.08 * s, by - ph - hgt * 0.4 * s, lx, ly);
      ctx.stroke();
      // 葉身（切れ込み入りのハート形）
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + (a > 0 ? 0.5 : -0.5));
      const L = sz * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(L * 0.7, -L * 0.1, L * 0.65, -L * 0.85, 0, -L);
      ctx.bezierCurveTo(-L * 0.65, -L * 0.85, -L * 0.7, -L * 0.1, 0, 0);
      const lg = ctx.createLinearGradient(-L * 0.5, 0, L * 0.5, -L);
      lg.addColorStop(0, '#2f5a2a');
      lg.addColorStop(1, '#4d8540');
      ctx.fillStyle = lg;
      ctx.fill();
      // 切れ込み
      ctx.strokeStyle = 'rgba(0,0,0,0)';
      ctx.globalCompositeOperation = 'destination-out';
      ctx.restore();
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + (a > 0 ? 0.5 : -0.5));
      ctx.strokeStyle = 'rgba(150,140,120,0.9)';
      ctx.lineWidth = Math.max(1, 0.006 * s);
      for (let k = 1; k <= 3; k++) {
        const yy = -L * (0.25 + k * 0.17);
        ctx.beginPath();
        ctx.moveTo(L * 0.62 - k * 0.04 * L, yy);
        ctx.lineTo(L * 0.25, yy + L * 0.06);
        ctx.moveTo(-L * 0.62 + k * 0.04 * L, yy);
        ctx.lineTo(-L * 0.25, yy + L * 0.06);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(160,200,120,0.5)';
      ctx.lineWidth = Math.max(1, 0.004 * s);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -L * 0.95);
      ctx.stroke();
      ctx.restore();
    });
  };

  Room.drawSnakePlant = function (ctx, S) {
    const x = 4.72,
      z = 2.95;
    const s = C.SC(z);
    const cx = SX(x, z),
      by = SY(0, z);
    if (cx < -0.5 * s || cx > V.W + 0.5 * s) return;
    // 鉢（黒っぽい陶器）
    const pw = 0.26 * s,
      ph = 0.3 * s;
    const g = ctx.createLinearGradient(cx - pw / 2, 0, cx + pw / 2, 0);
    g.addColorStop(0, '#3b3a38');
    g.addColorStop(0.35, '#6a6863');
    g.addColorStop(1, '#2a2927');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(cx - pw / 2, by - ph, pw, ph, 0.03 * s);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i - 3.5) * 0.11 + Math.sin(S.t * 0.5 + i) * 0.01;
      const L = (0.55 + ((i * 37) % 5) * 0.07) * s;
      const bx = cx + (i - 3.5) * 0.022 * s;
      ctx.save();
      ctx.translate(bx, by - ph + 0.02 * s);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-0.022 * s, 0);
      ctx.quadraticCurveTo(-0.035 * s, -L * 0.6, 0, -L);
      ctx.quadraticCurveTo(0.035 * s, -L * 0.6, 0.022 * s, 0);
      ctx.closePath();
      const lg = ctx.createLinearGradient(-0.03 * s, 0, 0.03 * s, 0);
      lg.addColorStop(0, '#2e5a33');
      lg.addColorStop(0.5, '#4f7f45');
      lg.addColorStop(1, '#2a4f2c');
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,190,90,0.7)';
      ctx.lineWidth = Math.max(1, 0.004 * s);
      ctx.stroke();
      ctx.restore();
    }
  };

  // フロアランプ（柱だけ見える）
  Room.drawLamp = function (ctx) {
    const x = 4.35,
      z = 2.98;
    const s = C.SC(z);
    const cx = SX(x, z);
    if (cx < -50 || cx > V.W + 50) return;
    ctx.fillStyle = '#2d2c2a';
    ctx.beginPath();
    ctx.ellipse(cx, SY(0.01, z), 0.13 * s, 0.012 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(cx - 0.01 * s, 0, cx + 0.01 * s, 0);
    g.addColorStop(0, '#222');
    g.addColorStop(0.5, '#8d8a85');
    g.addColorStop(1, '#222');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 0.01 * s, SY(2.0, z), 0.02 * s, SY(0, z) - SY(2.0, z));
  };

  /* ---------- かご（ピンポン玉入り）・積み木 ---------- */
  Room.drawBasket = function (ctx, S, extraBalls) {
    const x = -0.36,
      z = 1.34;
    const s = C.SC(z);
    const cx = SX(x, z),
      by = SY(0, z),
      ty = SY(0.13, z);
    if (cx < -0.3 * s || cx > V.W + 0.3 * s) return;
    const w = 0.26 * s;
    // 中の玉（上だけ見える）
    const balls = [
      [-0.06, 0.13],
      [0.0, 0.14],
      [0.06, 0.128],
      [-0.03, 0.15],
      [0.035, 0.152],
    ].slice(0, Math.max(0, extraBalls));
    // 奥のふち
    ctx.fillStyle = '#7b5a35';
    ctx.beginPath();
    ctx.ellipse(cx, ty, w / 2, 0.03 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3e2c19';
    ctx.beginPath();
    ctx.ellipse(cx, ty, w / 2 - 0.01 * s, 0.024 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    balls.forEach(([bx, byy], i) => {
      const r = 0.02 * s;
      const px = cx + bx * s,
        py = SY(byy, z + 0.02);
      const g = ctx.createRadialGradient(px - r * 0.3, py - r * 0.4, r * 0.1, px, py, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#e9e6df');
      g.addColorStop(1, '#bdb8ae');
      ctx.fillStyle = i === 2 ? '#f4a640' : g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
    // かご本体
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, ty);
    ctx.lineTo(cx - w * 0.44, by);
    ctx.ellipse(cx, by, w * 0.44, 0.022 * s, 0, Math.PI, 0, true);
    ctx.lineTo(cx + w / 2, ty);
    ctx.ellipse(cx, ty, w / 2, 0.03 * s, 0, 0, Math.PI, false);
    ctx.closePath();
    const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    g.addColorStop(0, '#8a6236');
    g.addColorStop(0.4, '#c39a62');
    g.addColorStop(1, '#6e4c28');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(70,45,20,0.45)';
    ctx.lineWidth = Math.max(1, 0.004 * s);
    for (let yy = ty; yy < by + 10; yy += 0.016 * s) {
      ctx.beginPath();
      ctx.ellipse(cx, yy + 0.02 * s, w / 2, 0.03 * s, 0, 0, Math.PI);
      ctx.stroke();
    }
    for (let k = -6; k <= 6; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * 0.02 * s, ty);
      ctx.lineTo(cx + k * 0.018 * s, by + 0.03 * s);
      ctx.stroke();
    }
    ctx.restore();
  };

  Room.drawBlocks = function (ctx, S) {
    // 赤い立方体
    const cube = (x, z, a, col) => {
      const h = a;
      const p = [C.P(x, h, z), C.P(x + a, h, z), C.P(x + a, 0, z), C.P(x, 0, z)];
      // 上面（カメラが上にあるので見える）
      const tp = [C.P(x, h, z), C.P(x + a, h, z), C.P(x + a, h, z + a), C.P(x, h, z + a)];
      C.poly(ctx, tp);
      ctx.fillStyle = C.col(C.mulc(col, 1.12));
      ctx.fill();
      if (V.camX > x + a) {
        const sp = [C.P(x + a, h, z), C.P(x + a, h, z + a), C.P(x + a, 0, z + a), C.P(x + a, 0, z)];
        C.poly(ctx, sp);
        ctx.fillStyle = C.col(C.mulc(col, 0.7));
        ctx.fill();
      } else {
        const sp = [C.P(x, h, z), C.P(x, h, z + a), C.P(x, 0, z + a), C.P(x, 0, z)];
        C.poly(ctx, sp);
        ctx.fillStyle = C.col(C.mulc(col, 0.7));
        ctx.fill();
      }
      C.poly(ctx, p);
      ctx.fillStyle = C.col(col);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    cube(0.66, 1.62, 0.055, [230, 182, 52]);
    cube(0.71, 1.56, 0.055, [58, 104, 170]);
    cube(0.62, 1.48, 0.055, [196, 62, 48]);
  };

  /* ---------- 手前のぼけた座布団 ---------- */
  Room.drawForeground = function (ctx, S) {
    const x = 2.75,
      z = 0.48;
    const s = C.SC(z);
    const cx = SX(x, z);
    if (cx < -0.5 * s || cx > V.W + 0.5 * s) return;
    const cy = SY(0.03, z);
    ctx.save();
    ctx.shadowColor = 'rgba(160,80,60,0.95)';
    ctx.shadowBlur = 0.03 * s;
    ctx.fillStyle = '#a65844';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 0.3 * s, 0.05 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
})();
