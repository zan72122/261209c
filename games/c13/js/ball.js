'use strict';
/* ピンポン玉（物理と描画）と段ボール箱 */
(function () {
  const C = window.C13;
  const R = C.R,
    V = C.V;
  const SX = C.SX,
    SY = C.SY;
  const r = R.ballR;
  const g = 9.8;
  const BX = R.box;

  const Ball = (C.Ball = {
    x: 0, y: r, vx: 0, vy: 0, z: R.laneZ,
    rot: 0, n0: null, state: 'lane', tIn: 0, still: 0, visible: true,
    spawnT: 0, lastBounce: 0, assist: 0, onGround: true,
  });
  const box = (C.Box = { balls: [], wob: 0, wobV: 0, slots: [] });

  Ball.reset = function (x) {
    Ball.x = x;
    Ball.y = r;
    Ball.vx = 0;
    Ball.vy = 0;
    Ball.state = 'lane';
    Ball.tIn = 0;
    Ball.still = 0;
    Ball.visible = true;
    const a = Math.random() * Math.PI * 2,
      b = Math.random() * 0.8 - 0.4;
    Ball.n0 = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
  };

  /* ---------- 地面の高さ ---------- */
  function groundH(x) {
    let h = 0;
    const rg = R.rug,
      e = 0.012;
    if (x > rg.x0 - e && x < rg.x1 + e) h = rg.h * C.smooth(rg.x0 - e, rg.x0 + e * 0.3, x) * (1 - C.smooth(rg.x1 - e * 0.3, rg.x1 + e, x));
    if (x > BX.ramp0 && x <= BX.x0 + 0.001) h = Math.max(h, ((x - BX.ramp0) / (BX.x0 - BX.ramp0)) * BX.h);
    return h;
  }
  Ball.groundH = groundH;
  // 球の中心が地形にめりこまない高さ（角を自然に乗りこえる）
  function restY(x) {
    let m = 0;
    for (let i = -6; i <= 6; i++) {
      const dx = (i / 6) * r * 0.98;
      const v = groundH(x + dx) + Math.sqrt(r * r - dx * dx);
      if (v > m) m = v;
    }
    return m;
  }
  Ball.restY = restY;
  const onRug = (x) => x > R.rug.x0 && x < R.rug.x1;
  Ball.onRug = onRug;

  /* ---------- 鼻息の風 ---------- */
  // 鼻の位置・強さ・角度から、ある点の風速を返す
  C.windAt = function (px, py) {
    const G = C.Girl;
    const s = G.strength;
    if (s < 0.01) return null;
    const nx = G.nostrilX,
      ny = G.nostrilY,
      th = G.jetAng;
    const ux = Math.cos(th),
      uy = Math.sin(th);
    const rx = px - nx,
      ry = py - ny;
    let al = rx * ux + ry * uy;
    const pe = -rx * uy + ry * ux;
    if (al < -0.01) return null;
    al = Math.max(al, 0.02);
    const U = s * 4.6 * Math.pow(Math.min(1, 0.06 / al), 0.85);
    const w = 0.016 + 0.2 * al;
    const prof = Math.exp(-(pe * pe) / (w * w));
    const W = U * prof;
    return { wx: W * ux, wy: W * uy, prof, al, pe, w, U };
  };

  /* ---------- 物理 ---------- */
  Ball.step = function (dt, S) {
    if (Ball.state === 'spawn' || Ball.state === 'done') return;
    if (Ball.state === 'inbox') return stepInBox(dt, S);
    const G = C.Girl;
    let fx = 0,
      fy = 0;
    const wd = C.windAt(Ball.x, Ball.y);
    const s = G.strength;
    if (wd) {
      const rvx = wd.wx - Ball.vx,
        rvy = wd.wy - Ball.vy;
      const m = Math.hypot(rvx, rvy);
      fx += 0.95 * m * rvx;
      fy += 0.95 * m * rvy;
    }
    // 箱の手前ではふわっと持ち上げてあげる（正確な操作はいらない）
    const ax0 = BX.ramp0 - 0.32;
    let a = 0;
    if (Ball.x > ax0 && Ball.x < BX.x0 + 0.05 && s > 0.25 && wd && wd.al < 0.6) {
      a = C.smooth(ax0, ax0 + 0.12, Ball.x) * C.clamp((s - 0.25) / 0.4, 0, 1);
      const u = C.clamp((Ball.x - ax0) / (BX.x0 + 0.02 - ax0), 0, 1);
      const targetY = r + (BX.h + 0.07) * Math.sin((u * Math.PI) / 2);
      fy += a * ((targetY - Ball.y) * 60 - Ball.vy * 10 + g);
      fx += a * (0.42 - Ball.vx) * 4;
    }
    Ball.assist = a;
    // 強い息で、ふわりと浮く
    if (wd && s > 0.55 && a < 0.99) {
      const k = (s - 0.55) / 0.45;
      const prox = C.clamp((0.34 - wd.al) / 0.16, 0, 1);
      const prof2 = Math.exp(-(wd.pe * wd.pe) / (wd.w * wd.w * 4));
      const hcap = 1 - C.smooth(0.045, 0.1, Ball.y);
      fy += 17 * k * prox * prof2 * hcap * (1 - a);
      if (Ball.y > r + 0.003) Ball.vy *= 1 - Math.min(0.5, 3.0 * dt * prox); // 気流の中でゆらゆら
    }
    // ねこの手
    if (Ball.kick) {
      Ball.vx += Ball.kick[0];
      Ball.vy += Ball.kick[1];
      Ball.kick = null;
    }
    // 空気抵抗
    const sp = Math.hypot(Ball.vx, Ball.vy);
    fx -= 0.15 * sp * Ball.vx;
    fy -= 0.15 * sp * Ball.vy;

    const rest = restY(Ball.x);
    const sl = (restY(Ball.x + 0.002) - restY(Ball.x - 0.002)) / 0.004;
    const cosA = 1 / Math.sqrt(1 + sl * sl),
      sinA = sl * cosA;
    const grounded = Ball.y <= rest + 0.0009 && Ball.vy <= 0.05;
    if (grounded && fy < g * 0.98) {
      // 転がる（中空の球：慣性で 3/5）
      const at = 0.6 * (fx * cosA + (fy - g) * sinA);
      const crr = (onRug(Ball.x) ? 0.075 : 0.02) * g;
      let v = Ball.vx / cosA;
      v += at * dt;
      if (Math.abs(v) > 0.003) v -= Math.sign(v) * Math.min(Math.abs(v), crr * dt);
      else if (Math.abs(at) < crr) v = 0;
      Ball.vx = v * cosA;
      Ball.x += Ball.vx * dt;
      const ny = restY(Ball.x);
      Ball.vy = C.clamp((ny - Ball.y) / dt, -1, 1.2);
      Ball.y = ny;
      Ball.onGround = true;
    } else {
      Ball.vx += fx * dt;
      Ball.vy += (fy - g) * dt;
      Ball.vy = Math.min(Ball.vy, 1.6);
      Ball.x += Ball.vx * dt;
      Ball.y += Ball.vy * dt;
      Ball.onGround = false;
      const ry = restY(Ball.x);
      if (Ball.y < ry) {
        const sl2 = (restY(Ball.x + 0.002) - restY(Ball.x - 0.002)) / 0.004;
        Ball.y = ry;
        if (Ball.vy < -0.22) {
          const rug = onRug(Ball.x);
          const e = rug ? 0.3 : 0.74;
          const v = -Ball.vy;
          Ball.vy = v * e;
          if (sl2 > 0.1) Ball.vx -= v * 0.25;
          Ball.vx *= rug ? 0.85 : 0.97;
          if (C.Audio && S.t - Ball.lastBounce > 0.04) {
            C.Audio.bounce(v, rug);
            Ball.lastBounce = S.t;
          }
        } else Ball.vy = 0;
      }
    }

    // 壁
    if (Ball.x < R.leftX + r) {
      Ball.x = R.leftX + r;
      Ball.vx = Math.abs(Ball.vx) * 0.5;
    }
    // 女の子の顔にぶつかる
    const face = G.faceFrontX(Ball.y);
    if (face !== null && Ball.x - r < face) {
      Ball.x = face + r;
      if (Ball.vx < 0) {
        if (Ball.vx < -0.08) G.boop(-Ball.vx);
        Ball.vx = -Ball.vx * 0.35;
      }
    }
    // 箱の中へ
    if (Ball.x >= BX.x0 + 0.004) {
      if (Ball.y >= BX.h + r * 0.4) {
        Ball.state = 'inbox';
        Ball.tIn = 0;
        Ball.still = 0;
      } else {
        Ball.x = BX.x0 + 0.003;
        Ball.vx = -Math.abs(Ball.vx) * 0.4;
      }
    }
    if (Ball.x > BX.x1 - r) {
      Ball.x = BX.x1 - r;
      Ball.vx = -Math.abs(Ball.vx) * 0.4;
    }
    Ball.rot += (-Ball.vx / r) * dt * (Ball.onGround ? 1 : 0.35);
  };

  function stepInBox(dt, S) {
    Ball.tIn += dt;
    const floorY = 0.008 + r + Math.min(0.03, box.balls.length * 0.0006);
    const xa = BX.x0 + 0.007 + r,
      xb = BX.x1 - 0.007 - r;
    Ball.vy -= g * dt;
    const sp = Math.hypot(Ball.vx, Ball.vy);
    Ball.vx -= 0.15 * sp * Ball.vx * dt;
    Ball.x += Ball.vx * dt;
    Ball.y += Ball.vy * dt;
    if (Ball.y < floorY) {
      Ball.y = floorY;
      if (Ball.vy < -0.2) {
        const v = -Ball.vy;
        Ball.vy = v * 0.45;
        if (Ball.tIn < 0.15 || v > 0.6) {
          C.Audio && C.Audio.boxDrop(v);
          box.wobV += v * 3.5;
        } else C.Audio && C.Audio.bounce(v * 0.6, true);
      } else Ball.vy = 0;
      Ball.vx *= 1 - 2.5 * dt;
    }
    const top = BX.h + r * 0.4;
    if (Ball.y < top + 0.15) {
      if (Ball.x < xa && Ball.y < top) {
        Ball.x = xa;
        Ball.vx = Math.abs(Ball.vx) * 0.5;
        C.Audio && C.Audio.bounce(0.3, true);
      }
      // 右側は立てたふたが壁になる
      if (Ball.x > xb) {
        Ball.x = xb;
        Ball.vx = -Math.abs(Ball.vx) * 0.5;
        C.Audio && C.Audio.bounce(0.3, true);
      }
    }
    if (Ball.x < BX.x0 - 0.005 && Ball.y > top) {
      // 外へこぼれた
      Ball.state = 'lane';
      return;
    }
    Ball.rot += (-Ball.vx / r) * dt;
    if (Math.abs(Ball.vy) < 0.05 && Ball.y <= floorY + 0.002 && Math.abs(Ball.vx) < 0.12) Ball.still += dt;
    if (Ball.still > 0.25 || Ball.tIn > 1.8) {
      Ball.state = 'done';
      const slot = box.addBall(Ball.x);
      Ball.visible = false;
      C.onDelivered && C.onDelivered(slot);
    }
  }

  /* ---------- 箱：玉の置き場所 ---------- */
  {
    const cols = Math.floor((BX.x1 - BX.x0 - 0.02) / 0.041);
    const rows = Math.floor((BX.z1 - BX.z0 - 0.02) / 0.041);
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < cols - layer; i++) {
        for (let j = 0; j < rows - layer; j++) {
          box.slots.push({
            x: BX.x0 + 0.011 + r + i * 0.041 + layer * 0.0205 + (Math.random() - 0.5) * 0.004,
            z: BX.z0 + 0.011 + r + j * 0.041 + layer * 0.0205 + (Math.random() - 0.5) * 0.004,
            y: 0.008 + r + layer * 0.029,
            layer,
            used: false,
          });
        }
      }
    }
  }
  box.addBall = function (x) {
    let best = null,
      bd = 1e9;
    for (const s of box.slots) {
      if (s.used) continue;
      // 下の段から、奥の方から埋める（見えやすい）
      const d = s.layer * 10 + Math.abs(s.x - x) * 1.2 + (BX.z1 - s.z) * 0.8;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (!best) best = box.slots[Math.floor(Math.random() * box.slots.length)];
    best.used = true;
    const b = {
      x: x, y: Ball.y, z: R.laneZ, tx: best.x, ty: best.y, tz: best.z, t: 0,
      rot: Ball.rot, n0: Ball.n0, orange: false,
    };
    box.balls.push(b);
    return b;
  };
  box.update = function (dt) {
    // ふたのばね
    box.wobV += (-box.wob * 120 - box.wobV * 7) * dt;
    box.wob += box.wobV * dt;
    for (const b of box.balls) {
      if (b.t < 1) {
        b.t = Math.min(1, b.t + dt / 0.5);
        const e = C.easeOut(b.t);
        const nx = C.lerp(b.x, b.tx, e);
        b.rot += (-(nx - (b._px || b.x)) / r) * 1;
        b._px = nx;
      }
    }
  };
  const ballPos = (b) => {
    const e = C.easeOut(b.t);
    return [C.lerp(b.x, b.tx, e), C.lerp(b.y, b.ty, e), C.lerp(b.z, b.tz, e)];
  };

  /* ---------- 描画 ---------- */
  function seamDir(n0, rot) {
    const c = Math.cos(rot),
      s = Math.sin(rot);
    // z軸まわりの回転
    return [n0[0] * c - n0[1] * s, n0[0] * s + n0[1] * c, n0[2]];
  }

  C.drawBallAt = function (ctx, x, y, z, rot, n0, S, opts) {
    opts = opts || {};
    const s = C.SC(z);
    const cx = SX(x, z),
      cy = SY(y, z);
    const rp = r * s;
    const lit = C.sunLit(x, y + 0.01, z);
    const dim = 1 - S.light;
    // からだ
    const g = ctx.createRadialGradient(cx - rp * 0.3, cy - rp * 0.42, rp * 0.05, cx, cy, rp * 1.02);
    if (opts.orange) {
      g.addColorStop(0, '#ffd59a');
      g.addColorStop(0.55, '#f4a43c');
      g.addColorStop(1, '#b46818');
    } else {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#f4f2ec');
      g.addColorStop(0.85, '#d9d5cc');
      g.addColorStop(1, '#b9b3a8');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rp, 0, Math.PI * 2);
    ctx.fill();
    // 床からの照り返し（下側をほんのり暖色に）
    const g2 = ctx.createLinearGradient(0, cy, 0, cy + rp);
    g2.addColorStop(0, 'rgba(190,140,90,0)');
    g2.addColorStop(1, 'rgba(190,140,90,0.25)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(cx, cy, rp, 0, Math.PI * 2);
    ctx.fill();
    // 継ぎ目（転がると回る）
    if (n0) {
      const n = seamDir(n0, rot);
      // n に垂直な基底
      let ux = -n[1],
        uy = n[0],
        uz = 0;
      let ul = Math.hypot(ux, uy, uz);
      if (ul < 1e-3) {
        ux = 1;
        uy = 0;
        uz = 0;
        ul = 1;
      }
      ux /= ul;
      uy /= ul;
      uz /= ul;
      const vx = n[1] * uz - n[2] * uy,
        vy = n[2] * ux - n[0] * uz,
        vz = n[0] * uy - n[1] * ux;
      ctx.strokeStyle = 'rgba(150,145,135,0.55)';
      ctx.lineWidth = Math.max(0.6, rp * 0.05);
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= 48; i++) {
        const t = (i / 48) * Math.PI * 2;
        const px = Math.cos(t) * ux + Math.sin(t) * vx,
          py = Math.cos(t) * uy + Math.sin(t) * vy,
          pz = Math.cos(t) * uz + Math.sin(t) * vz;
        if (pz < 0.02) {
          const sx = cx + px * rp * 0.98,
            sy = cy - py * rp * 0.98;
          if (!pen) {
            ctx.moveTo(sx, sy);
            pen = true;
          } else ctx.lineTo(sx, sy);
        } else pen = false;
      }
      ctx.stroke();
    }
    // 日差し：ふちが光り、うっすら透ける
    if (lit > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(cx + rp * 0.35, cy - rp * 0.5, rp * 0.2, cx + rp * 0.2, cy - rp * 0.3, rp * 1.25);
      rg.addColorStop(0, `rgba(255,220,150,${0.55 * lit})`);
      rg.addColorStop(0.6, `rgba(255,190,110,${0.25 * lit})`);
      rg.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, rp, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // ハイライト
    ctx.fillStyle = `rgba(255,255,255,${0.75 + 0.25 * lit})`;
    ctx.beginPath();
    ctx.ellipse(cx - rp * 0.32, cy - rp * 0.45, rp * 0.2, rp * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();
    if (dim > 0) {
      ctx.fillStyle = `rgba(255,255,255,${0.2 * dim})`;
      ctx.beginPath();
      ctx.arc(cx + rp * 0.55, cy - rp * 0.55, rp * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // 玉の下の接地影（いつも）
  C.drawContactShadow = function (ctx, x, y, z, gh) {
    const s = C.SC(z);
    const hgt = Math.max(0, y - r - gh);
    const k = C.clamp(1 - hgt * 9, 0, 1);
    if (k <= 0.01) return;
    const cx = SX(x, z),
      cy = SY(gh, z);
    const rx = r * s * (1.05 + hgt * 6),
      ry = rx * 0.28;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    rg.addColorStop(0, `rgba(25,15,8,${0.5 * k})`);
    rg.addColorStop(1, 'rgba(25,15,8,0)');
    ctx.fillStyle = rg;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Ball.draw = function (ctx, S) {
    if (!Ball.visible) return;
    let x = Ball.x,
      y = Ball.y,
      z = Ball.z;
    if (Ball.state === 'spawn') {
      // かごから飛び出して転がってくる
      const t = C.clamp(Ball.spawnT / 0.9, 0, 1);
      const sx = -0.34,
        sz = 1.34,
        sy = 0.15;
      x = C.lerp(sx, Ball.x, t);
      z = C.lerp(sz, R.laneZ, t);
      y = r + Math.max(0, sy * (1 - t) + Math.sin(t * Math.PI) * 0.06 * (1 - t) + Math.abs(Math.sin(t * Math.PI * 3)) * 0.03 * (1 - t));
    }
    const gh = Ball.state === 'inbox' ? 0.008 : groundH(x);
    if (Ball.state !== 'inbox') C.drawContactShadow(ctx, x, y, z, gh);
    C.drawBallAt(ctx, x, y, z, Ball.rot, Ball.n0, S);
  };

  Ball.shadows = function (S, out) {
    if (!Ball.visible || S.light <= 0) return;
    if (Ball.state === 'lane') {
      out.push({ a: 0.75, pts: C.Room.sunShadowOfSphere(Ball.x, Ball.y, Ball.z, r) });
    }
  };

  /* ---------- 段ボール箱 ---------- */
  const CB = [196, 154, 108],
    CBd = [150, 112, 74],
    CBi = [120, 88, 56];
  function shade(c, k, lit) {
    const m = C.mulc(c, k);
    if (lit) return C.col(C.mixc(m, [255, 214, 150], lit * 0.35));
    return C.col(m);
  }
  function face(ctx, pts, fill) {
    C.poly(ctx, pts.map((p) => C.P(p[0], p[1], p[2])));
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function edge(ctx, a, b, col, w) {
    const p = C.P(a[0], a[1], a[2]),
      q = C.P(b[0], b[1], b[2]);
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  }
  box.litAmt = function () {
    return C.sunLit((BX.x0 + BX.x1) / 2, BX.h, (BX.z0 + BX.z1) / 2);
  };

  // 奥側：坂のふた・内側の壁・奥のふた
  box.drawBack = function (ctx, S) {
    const { x0, x1, z0, z1, h } = BX;
    const lit = box.litAmt();
    const wob = box.wob;
    // 奥のふた（後ろへ倒れて床につく）
    const fl = (z1 - z0) / 2;
    const backZ = z1 + Math.sqrt(fl * fl - h * h);
    face(ctx, [[x0, h, z1], [x1, h, z1], [x1, 0, backZ], [x0, 0, backZ]], shade(CB, 0.95, lit));
    // 内側：奥の壁
    face(ctx, [[x0, h, z1], [x1, h, z1], [x1, 0, z1], [x0, 0, z1]], shade(CBi, 0.9, lit * 0.6));
    // 内側：左右の壁
    if (V.camX > x0) face(ctx, [[x0, h, z0], [x0, h, z1], [x0, 0, z1], [x0, 0, z0]], shade(CBi, 0.75, lit * 0.3));
    if (V.camX < x1) face(ctx, [[x1, h, z0], [x1, h, z1], [x1, 0, z1], [x1, 0, z0]], shade(CBi, 0.75, lit * 0.3));
    // 底
    face(ctx, [[x0, 0.006, z0], [x1, 0.006, z0], [x1, 0.006, z1], [x0, 0.006, z1]], shade(CBi, 0.6, 0));
    // 内側の影（奥の壁の下を暗く）
    {
      const p = C.P(x0, h, z1),
        q = C.P(x1, 0, z1);
      const gr = ctx.createLinearGradient(0, p[1], 0, q[1]);
      gr.addColorStop(0, 'rgba(30,18,8,0)');
      gr.addColorStop(1, 'rgba(30,18,8,0.45)');
      ctx.fillStyle = gr;
      ctx.fillRect(p[0], p[1], q[0] - p[0], q[1] - p[1]);
    }
    // 立てた右のふた（玉の止まり）
    const fr = BX.flap * 1.0;
    const ang = 0.12 + wob * 0.02;
    const tx = x1 + Math.sin(ang) * fr,
      ty = h + Math.cos(ang) * fr;
    face(ctx, [[x1, h, z0], [x1, h, z1], [tx, ty, z1], [tx, ty, z0]], shade(CB, V.camX < x1 ? 0.78 : 1.0, lit));
    edge(ctx, [tx, ty, z0], [tx, ty, z1], 'rgba(120,85,50,0.8)', 1.5);
    // 左のふた＝坂（前へ倒れて床につく）
    {
      const pts = [[x0, h, z0], [x0, h, z1], [BX.ramp0, 0, z1], [BX.ramp0, 0, z0]].map((p) => C.P(p[0], p[1], p[2]));
      C.poly(ctx, pts);
      const gr = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[3][0], pts[3][1]);
      gr.addColorStop(0, shade(CB, 1.0, lit));
      gr.addColorStop(1, shade(CB, 0.8, lit));
      ctx.fillStyle = gr;
      ctx.fill();
      ctx.strokeStyle = 'rgba(95,65,35,0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // 段ボールのすじ
      ctx.strokeStyle = 'rgba(120,85,50,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 1; k < 8; k++) {
        const zz = z0 + ((z1 - z0) * k) / 8;
        const a = C.P(x0, h, zz),
          b = C.P(BX.ramp0, 0, zz);
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
    }
    // 坂のふちの段ボールの断面
    edge(ctx, [BX.ramp0, 0.001, z0], [BX.ramp0, 0.001, z1], 'rgba(110,78,45,0.9)', 2);
    edge(ctx, [x0, h, z0], [x0, h, z1], 'rgba(240,215,175,0.8)', 1.5);
    // ガムテープのあと
    {
      const p = [
        [BX.ramp0 + 0.02, 0.012, z0 + 0.15],
        [BX.ramp0 + 0.02, 0.012, z0 + 0.23],
        [x0, h, z0 + 0.23],
        [x0, h, z0 + 0.15],
      ];
      face(ctx, p, 'rgba(222,196,140,0.6)');
    }
    // 箱の左外側（坂の下にかくれる部分）
  };

  // 箱の中の玉
  box.drawBalls = function (ctx, S) {
    const list = box.balls.map((b) => ({ b, p: ballPos(b) })).sort((a, c) => c.p[2] - a.p[2]);
    for (const { b, p } of list) C.drawBallAt(ctx, p[0], p[1], p[2], b.rot, b.n0, S, { orange: b.orange });
  };

  // 手前側：手前の面・手前のふた
  box.drawFront = function (ctx, S) {
    const { x0, x1, z0, z1, h } = BX;
    const lit = box.litAmt();
    // 右の外側
    if (V.camX > x1) face(ctx, [[x1, h, z0], [x1, h, z1], [x1, 0, z1], [x1, 0, z0]], shade(CBd, 0.9, lit * 0.5));
    // 手前の面
    {
      const pts = [[x0, h, z0], [x1, h, z0], [x1, 0, z0], [x0, 0, z0]].map((p) => C.P(p[0], p[1], p[2]));
      C.poly(ctx, pts);
      const gr = ctx.createLinearGradient(0, pts[0][1], 0, pts[2][1]);
      gr.addColorStop(0, shade(CB, 0.98, lit * 0.7));
      gr.addColorStop(1, shade(CB, 0.78, lit * 0.4));
      ctx.fillStyle = gr;
      ctx.fill();
      // 縦のすじ（段ボールの中の波）
      ctx.strokeStyle = 'rgba(110,75,40,0.07)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = x0 + 0.01; x < x1; x += 0.012) {
        const a = C.P(x, h, z0),
          b = C.P(x, 0, z0);
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
      // 角のつぶれ
      ctx.strokeStyle = 'rgba(90,60,30,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.stroke();
    }
    // 手前の面のガムテープと汚れ
    {
      const a = C.P(x0 + 0.17, h, z0),
        b = C.P(x0 + 0.25, 0, z0);
      ctx.fillStyle = 'rgba(214,180,120,0.55)';
      ctx.fillRect(a[0], a[1], b[0] - a[0], (b[1] - a[1]) * 0.45);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(a[0], a[1], b[0] - a[0], 1.5);
    }
    // 縁（段ボールの断面）
    edge(ctx, [x0, h, z0], [x1, h, z0], 'rgba(235,210,170,0.9)', 1.5);
    edge(ctx, [x0, h - 0.004, z0], [x1, h - 0.004, z0], 'rgba(110,78,45,0.5)', 1);
    // 手前のふた（床へ倒れる）
    const fl = (z1 - z0) / 2;
    const fz = z0 - Math.sqrt(fl * fl - h * h);
    const wob = box.wob * 0.004;
    face(ctx, [[x0, h, z0], [x1, h, z0], [x1, wob, fz], [x0, wob, fz]], shade(CB, 0.82, lit * 0.6));
    edge(ctx, [x0, 0.001, fz], [x1, 0.001, fz], 'rgba(110,78,45,0.9)', 2);
    // 段ボールの波（断面）
    const p = C.P(x0, 0.002, fz),
      q = C.P(x1, 0.002, fz);
    ctx.strokeStyle = 'rgba(90,60,30,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = p[0]; x < q[0]; x += 3) {
      ctx.moveTo(x, p[1] - 1);
      ctx.lineTo(x + 1.5, p[1] + 1);
    }
    ctx.stroke();
  };

  box.shadows = function (S, out) {
    if (S.light <= 0) return;
    const { x0, x1, z0, z1, h } = BX;
    const pts = [];
    const add = (x, y, z) => {
      const f = C.shadowFloor(x, y, z);
      pts.push(C.P(f[0], 0, Math.max(0.3, f[1])));
    };
    [
      [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1],
      [x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1],
    ].forEach((p) => add(p[0], p[1], p[2]));
    out.push({ a: 0.8, pts: C.hull(pts) });
    // 立てたふた
    const fr = BX.flap;
    const tx = x1 + Math.sin(0.12) * fr,
      ty = h + Math.cos(0.12) * fr;
    const p2 = [];
    [
      [x1, h, z0], [x1, h, z1], [tx, ty, z1], [tx, ty, z0],
    ].forEach((p) => {
      const f = C.shadowFloor(p[0], p[1], p[2]);
      p2.push(C.P(f[0], 0, Math.max(0.3, f[1])));
    });
    out.push({ a: 0.8, pts: C.hull(p2) });
  };

  // 箱の接地影（いつも）
  box.drawContact = function (ctx) {
    const { x0, x1, z0, z1 } = BX;
    const fl = (z1 - z0) / 2;
    const pts = [C.P(x0 - 0.13, 0, z0 - 0.17), C.P(x1 + 0.02, 0, z0 - 0.17), C.P(x1 + 0.03, 0, z1 + 0.2), C.P(x0 - 0.13, 0, z1 + 0.2)];
    ctx.save();
    ctx.fillStyle = 'rgba(25,15,8,0.22)';
    ctx.shadowColor = 'rgba(25,15,8,0.4)';
    ctx.shadowBlur = 14;
    C.poly(ctx, pts);
    ctx.fill();
    ctx.restore();
  };
})();
