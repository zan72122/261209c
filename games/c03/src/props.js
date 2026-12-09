/* 小物：はさみ、くす玉、輪飾り・旗・紙テープ、紙ふぶき、シール、ベル、画用紙のいちばん上、ヒントの手、きらきら */
(function () {
  'use strict';
  const G = window.G;
  const L = G.L;
  const Room = G.Room;
  const Props = (G.Props = {});

  // ===== はさみ =====
  Props.drawScissors = function (ctx, s, k, ghost) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);
    const flat = 1 - (s.lift || 0);
    ctx.scale(1.3 + 0.1 * (s.lift || 0), 1.3 * (1 - 0.3 * flat));
    if (ghost) ctx.globalAlpha = ghost;
    const op = s.open;
    // 影
    if (!ghost) {
      const lf = s.lift || 0;
      ctx.save();
      ctx.translate(4 + 10 * lf, 4 + 12 * lf);
      const sg0 = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
      sg0.addColorStop(0, 'rgba(30,15,0,' + (0.28 - 0.12 * lf).toFixed(3) + ')');
      sg0.addColorStop(1, 'rgba(30,15,0,0)');
      ctx.fillStyle = sg0;
      ctx.scale(1, 0.32);
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const side of [1, -1]) {
      ctx.save();
      ctx.rotate(side * op * 0.32);
      // 持ち手（プラスチックの輪）
      ctx.save();
      ctx.translate(-46, side * 13);
      ctx.beginPath();
      ctx.ellipse(0, 0, side > 0 ? 20 : 17, side > 0 ? 13 : 11, side * 0.25, 0, Math.PI * 2);
      ctx.ellipse(0, 0, side > 0 ? 13 : 10.5, side > 0 ? 7 : 5.5, side * 0.25, 0, Math.PI * 2, true);
      const hg = ctx.createLinearGradient(0, -14, 0, 14);
      hg.addColorStop(0, side > 0 ? '#7fc1ff' : '#5aa8f5');
      hg.addColorStop(0.5, '#2a7fdc');
      hg.addColorStop(1, '#1b5aa6');
      ctx.fillStyle = hg;
      ctx.fill();
      ctx.restore();
      // 持ち手と刃をつなぐ部分
      ctx.beginPath();
      ctx.moveTo(-30, side * 6);
      ctx.quadraticCurveTo(-14, side * 3, 0, side * 2.5);
      ctx.lineTo(0, -side * 2);
      ctx.quadraticCurveTo(-16, -side * 0.5, -30, side * 1);
      ctx.closePath();
      ctx.fillStyle = '#2a7fdc';
      ctx.fill();
      // 刃（先が丸い）
      ctx.beginPath();
      ctx.moveTo(-4, -side * 1);
      ctx.lineTo(60, -side * 1.2);
      ctx.quadraticCurveTo(70, side * 0.5, 62, side * 5);
      ctx.lineTo(-4, side * 6);
      ctx.closePath();
      const bg = ctx.createLinearGradient(0, -side * 2, 0, side * 6);
      bg.addColorStop(0, '#fbfcfd');
      bg.addColorStop(0.35, '#c9d0d7');
      bg.addColorStop(0.7, '#8e98a3');
      bg.addColorStop(1, '#d9dee3');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowColor = 'rgba(0,0,0,0)';
    // ねじ
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    const sg = ctx.createRadialGradient(-1, -1, 0.5, 0, 0, 4.2);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(1, '#7d8690');
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,60,60,0.6)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-2.4, -1.2);
    ctx.lineTo(2.4, 1.2);
    ctx.stroke();
    // 刃の光
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, -0.5);
    ctx.lineTo(54, -0.7);
    ctx.stroke();
    ctx.restore();
  };

  // ===== くす玉 =====
  const kusu = (Props.kusu = { sway: 0, swayV: 0, open: 0, openV: 0, opened: false, pull: 0, streamers: [] });
  const STREAM_COL = ['#e8434a', '#f6c232', '#3aa0e0', '#5bbf5b', '#f07fb0', '#ffffff', '#f08a2c'];
  Props.openKusu = function () {
    kusu.opened = true;
    kusu.openV = 7;
    kusu.streamers = [];
    for (let i = 0; i < 9; i++) kusu.streamers.push({ col: STREAM_COL[i % STREAM_COL.length], len: 0, max: 150 + Math.random() * 130, x: (i - 4) * 6, ph: Math.random() * 6 });
  };
  Props.kusuHit = function (x, y) {
    const px = L.kusu.x + Math.sin(kusu.sway) * L.kusu.y, py = L.kusu.y;
    return Math.hypot(x - px, y - py) < L.kusu.r + 18;
  };
  Props.updateKusu = function (dt) {
    kusu.swayV += (-kusu.sway * 9 - kusu.swayV * 0.6) * dt;
    kusu.sway += kusu.swayV * dt;
    if (kusu.opened) {
      kusu.openV += ((1.9 - kusu.open) * 60 - kusu.openV * 5) * dt;
      kusu.open += kusu.openV * dt;
      for (const s of kusu.streamers) s.len = Math.min(s.max, s.len + dt * 260);
    }
  };
  Props.drawKusu = function (ctx, t, k) {
    const hx = L.kusu.x, R = L.kusu.r;
    const sw = kusu.sway + Math.sin(t * 0.9) * 0.012;
    ctx.save();
    ctx.translate(hx, 0);
    ctx.rotate(-sw);
    const cy = L.kusu.y;
    // ひも
    ctx.strokeStyle = '#d8d2c4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, cy - R);
    ctx.stroke();
    // 天井の金具
    ctx.fillStyle = '#b8b2a6';
    ctx.beginPath();
    ctx.arc(0, 6, 4, 0, Math.PI * 2);
    ctx.fill();
    // 紙テープ
    if (kusu.opened) {
      for (const s of kusu.streamers) {
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s.x, cy);
        for (let l = 0; l <= s.len; l += 8) {
          const wv = Math.sin(l * 0.06 + t * 2 + s.ph) * (3 + l * 0.04);
          ctx.lineTo(s.x + wv + l * 0.03 * Math.sign(s.x || 1), cy + l);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else {
      // 引きひも（紅白）とふさ
      const pl = kusu.pull;
      const len = 150 + pl * 18;
      ctx.lineWidth = 3;
      for (let i = 0; i < len; i += 8) {
        ctx.strokeStyle = (i / 8) % 2 ? '#e03a40' : '#f4f1ea';
        ctx.beginPath();
        ctx.moveTo(Math.sin(t * 1.3 + i * 0.02) * 1.5, cy + R + i);
        ctx.lineTo(Math.sin(t * 1.3 + (i + 8) * 0.02) * 1.5, cy + R + i + 8);
        ctx.stroke();
      }
      const ty = cy + R + len;
      const tg = ctx.createLinearGradient(-6, 0, 6, 0);
      tg.addColorStop(0, '#b8262c');
      tg.addColorStop(0.5, '#f05058');
      tg.addColorStop(1, '#a01e24');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(-3, ty);
      ctx.lineTo(3, ty);
      ctx.lineTo(8, ty + 26);
      ctx.lineTo(-8, ty + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d4a63a';
      ctx.fillRect(-5, ty - 2, 10, 6);
    }
    // 玉（左右に割れる）
    const halves = [-1, 1];
    for (const sd of halves) {
      ctx.save();
      ctx.translate(0, cy - R);
      ctx.rotate(sd * kusu.open * 0.55);
      ctx.translate(0, R);
      ctx.beginPath();
      ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, sd < 0);
      ctx.closePath();
      ctx.save();
      ctx.translate(6, 5);
      ctx.fillStyle = 'rgba(40,20,0,0.14)';
      ctx.fill();
      ctx.restore();
      ctx.save();
      const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, 2, 0, 0, R * 1.1);
      g.addColorStop(0, '#fff6d8');
      g.addColorStop(0.35, '#f0c34a');
      g.addColorStop(1, '#a8761c');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.clip();
      // 紅白のしま（紙を貼ったかんじ）
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(225,50,60,0.82)' : 'rgba(255,250,240,0.75)';
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.abs(i) * 6 + 3, R, 0, 0, Math.PI * 2);
        ctx.ellipse(0, 0, Math.max(0.5, Math.abs(i) * 6 - 3), R, 0, 0, Math.PI * 2, true);
        ctx.fill();
      }
      const g2 = ctx.createRadialGradient(-R * 0.4, -R * 0.45, 2, 0, 0, R * 1.05);
      g2.addColorStop(0, 'rgba(255,255,255,0.55)');
      g2.addColorStop(0.5, 'rgba(255,255,255,0)');
      g2.addColorStop(1, 'rgba(60,20,0,0.35)');
      ctx.fillStyle = g2;
      ctx.fillRect(-R, -R, R * 2, R * 2);
      ctx.restore();
      // 割れ目の金のふち
      ctx.strokeStyle = '#c99a32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -R);
      ctx.lineTo(0, R);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };

  // ===== 飾り（輪飾り・旗） =====
  const deco = (Props.deco = { t: -1 });
  const CHAIN_COL = ['#e8434a', '#f6c232', '#3aa0e0', '#5bbf5b', '#f07fb0', '#a070d8', '#f08a2c'];
  const chains = [
    { x0: 40, x1: 560, y: 16, sag: 70, start: 1.0 },
    { x0: 560, x1: 1100, y: 16, sag: 80, start: 0.5 },
    { x0: 1100, x1: 1555, y: 16, sag: 62, start: 0 },
  ];
  const flags = [
    { x0: 60, x1: 820, y: 30, sag: 120, start: 0.7 },
    { x0: 820, x1: 1540, y: 30, sag: 110, start: 0.2 },
  ];
  Props.startDeco = function () {
    deco.t = 0;
  };
  function cat(x0, x1, y, sag, f) {
    const x = x0 + (x1 - x0) * f;
    return [x, y + sag * 4 * f * (1 - f)];
  }
  Props.drawDeco = function (ctx, t, dt, k) {
    if (deco.t < 0) return;
    deco.t += dt;
    ctx.save();
    // 旗
    let ci = 0;
    for (const fl of flags) {
      const prog = Math.max(0, Math.min(1, (deco.t - fl.start) / 1.4));
      if (prog <= 0) continue;
      const n = 13;
      ctx.strokeStyle = '#efe7d6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 40 * prog; i++) {
        const p = cat(fl.x0, fl.x1, fl.y, fl.sag, i / 40);
        if (i === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n;
        if (f > prog) break;
        const p = cat(fl.x0, fl.x1, fl.y, fl.sag, f);
        const sw = Math.sin(t * 1.6 + i) * 0.08;
        ctx.save();
        ctx.translate(p[0], p[1]);
        ctx.rotate(sw);
        ctx.beginPath();
        ctx.moveTo(-17, 0);
        ctx.lineTo(17, 0);
        ctx.lineTo(0, 34);
        ctx.closePath();
        ctx.save();
        ctx.translate(3, 4);
        ctx.fillStyle = 'rgba(60,40,20,0.13)';
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = CHAIN_COL[ci++ % CHAIN_COL.length];
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(-17, 0);
        ctx.lineTo(0, 0);
        ctx.lineTo(0, 34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    // 輪飾り
    ci = 0;
    for (const ch of chains) {
      const prog = Math.max(0, Math.min(1, (deco.t - ch.start) / 1.6));
      if (prog <= 0) continue;
      const n = Math.floor((ch.x1 - ch.x0) / 17);
      for (let i = 0; i < n * prog; i++) {
        const f = i / n;
        const p = cat(ch.x0, ch.x1, ch.y, ch.sag + Math.sin(t * 0.8 + ch.x0) * 2, f);
        const q = cat(ch.x0, ch.x1, ch.y, ch.sag, f + 0.01);
        const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
        ctx.save();
        ctx.translate(p[0], p[1]);
        ctx.rotate(ang);
        const col = CHAIN_COL[(i + ci) % CHAIN_COL.length];
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        if (i % 2) ctx.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2);
        else ctx.ellipse(0, 0, 11, 2.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      ci += 3;
    }
  };

  // ===== 紙ふぶき =====
  const confetti = (Props.confetti = []);
  const rested = (Props.rested = []);
  const CONF_COL = ['#e8434a', '#f6c232', '#3aa0e0', '#5bbf5b', '#f07fb0', '#ffffff', '#f08a2c', '#a070d8'];
  Props.burst = function (x, y, n, spread, up) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (spread || 2.4);
      const sp = (up || 500) * (0.4 + Math.random() * 0.8);
      confetti.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: Math.random() * 6,
        vr: (Math.random() - 0.5) * 10,
        f: Math.random() * 6,
        vf: 6 + Math.random() * 8,
        w: 5 + Math.random() * 5,
        h: 3 + Math.random() * 3,
        col: CONF_COL[(Math.random() * CONF_COL.length) | 0],
        land: 790 + Math.random() * 100,
        sway: Math.random() * 6,
      });
    }
  };
  Props.updateConfetti = function (dt) {
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.vy += 900 * dt;
      c.vx -= c.vx * 2.2 * dt;
      c.vy -= c.vy * 2.6 * dt;
      c.sway += dt * 4;
      c.x += (c.vx + Math.sin(c.sway) * 40) * dt;
      c.y += c.vy * dt;
      c.r += c.vr * dt;
      c.f += c.vf * dt;
      // 床に落ちたら止まる（手前〜奥に散らばる）
      if (c.vy > 0 && c.y >= c.land) {
        c.y = c.land;
        confetti.splice(i, 1);
        rested.push(c);
        if (rested.length > 420) rested.shift();
      }
      // 台の上に乗る
      else if (c.vy > 0) {
        for (const p of G.Phys.world.plats) {
          if (c.x > p.x0 && c.x < p.x1 && c.y >= p.y && c.y - c.vy * dt < p.y && Math.random() < 0.5) {
            c.y = p.y - 1;
            c.land = c.y;
            confetti.splice(i, 1);
            rested.push(c);
            break;
          }
        }
      }
    }
  };
  function drawConf(ctx, c, flatten) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.r);
    const sy = flatten ? 0.45 : Math.abs(Math.cos(c.f));
    ctx.scale(1, Math.max(0.12, sy));
    ctx.fillStyle = c.col;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    if (!flatten && Math.cos(c.f) > 0.6) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * 0.4);
    }
    ctx.restore();
  }
  Props.drawRested = function (ctx) {
    for (const c of rested) drawConf(ctx, c, true);
  };
  Props.drawConfetti = function (ctx) {
    for (const c of confetti) drawConf(ctx, c, false);
  };

  // ===== シール（貼り紙の木に花のシール） =====
  const SPOTS = [
    [0, -50], [-34, -30], [34, -32], [-14, -8], [20, -6], [-46, 2], [46, 0], [0, 14], [-26, 20], [28, 22],
    [-10, -36], [12, -54], [-52, -18], [54, -16],
  ];
  const stickers = (Props.stickers = []);
  const STK_COL = ['#e8434a', '#f6c232', '#f07fb0', '#3aa0e0', '#f08a2c', '#a070d8'];
  Props.addSticker = function () {
    const p = L.poster;
    const cx = (p.x0 + p.x1) / 2, cy = p.y0 + 100;
    const i = stickers.length;
    let pos;
    if (i < SPOTS.length) pos = [cx + SPOTS[i][0], cy + SPOTS[i][1]];
    else pos = [p.x0 + 18 + Math.random() * (p.x1 - p.x0 - 36), p.y0 + 30 + Math.random() * 150];
    stickers.push({ x: pos[0], y: pos[1], t: 0, col: STK_COL[i % STK_COL.length], r: Math.random() * 6 });
    return pos;
  };
  Props.drawStickers = function (ctx, dt, k) {
    for (const s of stickers) {
      s.t += dt;
      const sc = s.t < 0.35 ? 1.6 - Math.cos(s.t * 9) * 0.3 * (1 - s.t / 0.35) - 0.6 * (1 - s.t / 0.35) : 1;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.r);
      ctx.scale(sc, sc);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * 6 + 5.2, Math.sin(a) * 6);
        ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, 5.2, 0, Math.PI * 2);
      }
      ctx.save();
      ctx.translate(1, 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = s.col;
      ctx.fill();
      ctx.fillStyle = '#ffe680';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-4, -5, 3, 1.6, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // ===== ハンドベル =====
  const bell = (Props.bell = { a: 0, v: 0 });
  Props.ringBell = function () {
    bell.v += 9;
    G.Snd.bell(1318);
  };
  Props.bellHit = (x, y) => Math.hypot(x - L.bell.x, y - (L.bell.y - 22)) < 30;
  Props.drawBell = function (ctx, dt, k) {
    bell.v += (-bell.a * 120 - bell.v * 2.2) * dt;
    bell.a += bell.v * dt;
    const x = L.bell.x, y = L.bell.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(5, 0, 19, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(bell.a * 0.12);
    // 鐘
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.quadraticCurveTo(-15, -6, -12, -18);
    ctx.quadraticCurveTo(-10, -30, 0, -31);
    ctx.quadraticCurveTo(10, -30, 12, -18);
    ctx.quadraticCurveTo(15, -6, 17, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(-17, 0, 17, 0);
    g.addColorStop(0, '#8a6a1c');
    g.addColorStop(0.3, '#ffe9a0');
    g.addColorStop(0.55, '#d8a93a');
    g.addColorStop(1, '#7a5a14');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.rotate(bell.a * 0.12);
    // 持ち手
    const hg = ctx.createLinearGradient(-5, 0, 5, 0);
    hg.addColorStop(0, '#6b3e1c');
    hg.addColorStop(0.5, '#b0743e');
    hg.addColorStop(1, '#5a3216');
    ctx.fillStyle = hg;
    Room.rr(ctx, -4.5, -58, 9, 28, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -60, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // ===== 画用紙のいちばん上の1枚 =====
  const sheet = (Props.sheet = { lift: 0, v: 0 });
  Props.flapSheet = function (amt) {
    sheet.v += amt || 6;
  };
  Props.drawSheet = function (ctx, t, dt) {
    sheet.v += (-sheet.lift * 40 - sheet.v * 3) * dt;
    sheet.lift += sheet.v * dt;
    const s = L.stack;
    const y = Room.stackTopY;
    const breeze = Math.max(0, Math.sin(t * 0.6) * Math.sin(t * 1.3)) * 2;
    const lift = Math.max(0, sheet.lift * 10 + breeze);
    ctx.fillStyle = Room.shade(Room.STACK_COLORS[Room.STACK_COLORS.length - 1], -25);
    ctx.fillRect(s.x0, y - 2.6, s.x1 - s.x0, 2.6);
    ctx.fillStyle = Room.STACK_COLORS[Room.STACK_COLORS.length - 1];
    ctx.beginPath();
    ctx.moveTo(s.x0, y - 2.6);
    ctx.lineTo(s.x1, y - 2.6);
    ctx.quadraticCurveTo(s.x1 - 2, y - 10 - lift, s.x1 - 5 - lift * 0.3, y - 18.6 - lift * 1.6);
    ctx.lineTo(s.x0 + 5, y - 18.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fill();
  };
  Props.stackHit = (x, y) => x > L.stack.x0 - 15 && x < L.stack.x1 + 15 && y > L.FLOOR - 50 && y < L.FLOOR + 30;

  // ===== 押された鍵盤 =====
  const keyGlow = (Props.keyGlow = []);
  Props.pressKey = function (i) {
    keyGlow[i] = 1;
  };
  Props.drawKeys = function (ctx, dt) {
    const K = Room.KEYS;
    for (let i = 0; i < K.length; i++) {
      const v = keyGlow[i] || 0;
      if (v <= 0) continue;
      ctx.fillStyle = 'rgba(120,100,70,' + (0.28 * v).toFixed(3) + ')';
      ctx.fillRect(K[i].x0 + 0.6, 567, K[i].x1 - K[i].x0 - 1.2, 33);
      keyGlow[i] = Math.max(0, v - dt * 3);
    }
  };

  // ===== きらきら・波紋 =====
  const fx = (Props.fx = []);
  Props.sparkle = function (x, y, n, col) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 160;
      fx.push({ type: 'star', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.6 + Math.random() * 0.5, t: 0, s: 4 + Math.random() * 5, col: col || '#fff6c0' });
    }
  };
  Props.ring = function (x, y, col) {
    fx.push({ type: 'ring', x, y, t: 0, life: 0.5, col: col || 'rgba(255,255,255,0.8)' });
  };
  Props.puff = function (x, y, n) {
    for (let i = 0; i < n; i++) {
      const sd = i % 2 ? 1 : -1;
      fx.push({ type: 'puff', x: x + sd * Math.random() * 20, y, vx: sd * (40 + Math.random() * 60), vy: -10 - Math.random() * 20, t: 0, life: 0.5 + Math.random() * 0.3, s: 6 + Math.random() * 6 });
    }
  };
  Props.drawFx = function (ctx, dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.t += dt;
      if (p.t >= p.life) {
        fx.splice(i, 1);
        continue;
      }
      const f = p.t / p.life;
      if (p.type === 'star') {
        p.vx *= 1 - dt * 2.5;
        p.vy = p.vy * (1 - dt * 2.5) + 60 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const s = p.s * (1 - f) * (0.7 + 0.3 * Math.sin(p.t * 30));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.t * 3);
        ctx.fillStyle = p.col;
        ctx.globalAlpha = 1 - f * 0.5;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * s * 0.3, Math.sin(a + Math.PI / 4) * s * 0.3);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'ring') {
        ctx.strokeStyle = p.col;
        ctx.globalAlpha = 1 - f;
        ctx.lineWidth = 3 * (1 - f) + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10 + f * 40, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.type === 'puff') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - dt * 3;
        ctx.fillStyle = 'rgba(235,220,195,' + (0.45 * (1 - f)).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s * (0.6 + f), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // ===== ヒントの手 =====
  Props.drawHand = function (ctx, x, y, press, alpha, k) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(-0.45);
    const s = 1 - press * 0.12;
    ctx.scale(s, s);
    ctx.shadowColor = 'rgba(40,20,0,0.35)';
    ctx.shadowBlur = 10 * k;
    ctx.shadowOffsetX = 6 * k;
    ctx.shadowOffsetY = 8 * k;
    ctx.fillStyle = '#fff8f0';
    ctx.strokeStyle = 'rgba(150,110,80,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    // 人さし指（先が (0,0)）
    ctx.moveTo(-9, 8);
    ctx.lineTo(-9, 2);
    ctx.quadraticCurveTo(-9, -10, 0, -10);
    ctx.quadraticCurveTo(9, -10, 9, 2);
    ctx.lineTo(9, 48);
    // 中指・薬指・小指（にぎっている）
    ctx.quadraticCurveTo(18, 40, 25, 47);
    ctx.quadraticCurveTo(34, 44, 38, 54);
    ctx.quadraticCurveTo(48, 53, 49, 64);
    ctx.quadraticCurveTo(52, 90, 40, 104);
    ctx.lineTo(4, 110);
    // 親指
    ctx.quadraticCurveTo(-18, 100, -22, 80);
    ctx.quadraticCurveTo(-30, 62, -22, 56);
    ctx.quadraticCurveTo(-14, 54, -9, 64);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,110,80,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(0, -4, 5, 0);
    ctx.moveTo(25, 47);
    ctx.quadraticCurveTo(24, 56, 27, 62);
    ctx.moveTo(38, 54);
    ctx.quadraticCurveTo(37, 62, 40, 68);
    ctx.stroke();
    ctx.restore();
    if (press > 0.5) {
      ctx.save();
      ctx.globalAlpha = alpha * (press - 0.5) * 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 16 + (1 - press) * 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };
})();
