'use strict';
/* 女の子：床に腹ばいになり、鼻息で玉を運ぶ（横顔） */
(function () {
  const C = window.C13;
  const R = C.R,
    V = C.V;
  const SX = C.SX,
    SY = C.SY;

  // 原点＝あごの下の床（両手を重ねてあごをのせている）
  const NOSE = [0.048, 0.088];
  const NOSTRIL = [0.039, 0.081];

  const G = (C.Girl = {
    x: R.startX - 0.17, // 鼻先の位置（世界座標）
    vx: 0,
    holding: false,
    holdT: 0,
    blowT: 0,
    strength: 0,
    air: 1,
    phase: 'idle',
    phaseT: 0,
    jetAng: -0.2,
    nostrilX: 0,
    nostrilY: 0.06,
    tilt: 0,
    tiltV: 0,
    blink: 0,
    blinkT: 2,
    mood: 'normal',
    moodT: 0,
    flare: 0,
    crawl: 0,
    crawlAmt: 0,
    breathPh: 0,
    hairA: 0,
    hairV: 0,
    lookX: 1,
    effort: 0,
    minPuff: 0,
    follow: true,
    targetOverride: null,
    puffSnd: 0,
    wiggle: 0,
    particles: [],
  });

  G.chinX = () => G.x - NOSE[0];

  G.press = function () {
    G.holding = true;
    G.holdT = 0;
    if (G.phase !== 'sniff') startBlow();
  };
  G.release = function () {
    G.holding = false;
  };
  function startBlow() {
    G.phase = 'blow';
    G.blowT = 0;
    G.minPuff = 0.24;
    C.Audio && C.Audio.puff(0.6);
    G.hairV -= 0.8;
    G.tiltV += 0.25;
  }

  G.boop = function (v) {
    if (G.mood === 'happy') return;
    G.mood = 'boop';
    G.moodT = 0.7;
    G.tiltV += 0.9 * Math.min(1, v * 3);
    G.hairV += 1.5;
    C.Audio && C.Audio.boop();
  };
  G.happy = function () {
    G.mood = 'happy';
    G.moodT = 2.2;
  };

  // 玉の高さ y における顔の前端（世界x）。顔より上なら null
  const prof = [
    [-0.01, 0.05],
    [0.004, 0.058],
    [0.016, 0.062],
    [0.03, 0.054],
    [0.04, 0.036],
    [0.052, 0.036],
    [0.064, 0.038],
    [0.078, 0.038],
    [0.088, 0.048],
    [0.1, 0.032],
    [0.12, 0.037],
    [0.145, 0.024],
  ];
  function profX(y) {
    if (y <= prof[0][0]) return prof[0][1];
    for (let i = 1; i < prof.length; i++) {
      if (y <= prof[i][0]) {
        const a = prof[i - 1],
          b = prof[i];
        return C.lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0]));
      }
    }
    return null;
  }
  G.faceFrontX = function (y) {
    const r = R.ballR;
    let m = -1;
    for (const dy of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const p = profX(y + dy * r);
      if (p !== null) m = Math.max(m, p - (1 - Math.sqrt(1 - dy * dy)) * r);
    }
    if (m < 0) return null;
    return G.chinX() + m;
  };

  G.update = function (dt, S, ballX, canFollow) {
    G.phaseT += dt;
    if (G.holding) G.holdT += dt;
    // --- 息 ---
    let target = 0;
    if (G.phase === 'blow') {
      G.blowT += dt;
      G.minPuff -= dt;
      if (!G.holding && G.minPuff <= 0) {
        G.phase = 'idle';
      } else {
        const ramp = C.smooth(0, 1.3, G.holding ? G.holdT : G.blowT);
        target = 0.48 + 0.52 * ramp;
        G.air -= dt * (0.12 + 0.26 * G.strength);
        if (G.air <= 0.03) {
          G.phase = 'sniff';
          G.phaseT = 0;
          C.Audio && C.Audio.sniff();
          G.tiltV += 0.5;
        }
      }
    } else if (G.phase === 'sniff') {
      target = 0;
      G.air = Math.min(1, G.air + dt * 2.2);
      if (G.phaseT > 0.55) {
        G.air = 1;
        if (G.holding) {
          G.holdT = 0.7;
          startBlow();
        } else G.phase = 'idle';
      }
    } else {
      G.air = Math.min(1, G.air + dt * 0.45);
    }
    const k = target > G.strength ? 1 - Math.exp(-dt / 0.07) : 1 - Math.exp(-dt / 0.12);
    G.strength += (target - G.strength) * k;
    if (G.strength < 0.002) G.strength = 0;
    C.Audio && C.Audio.breath(G.strength, G.phase === 'sniff');

    G.effort += ((G.phase === 'blow' ? C.smooth(0.55, 1, G.strength) : 0) - G.effort) * (1 - Math.exp(-dt / 0.15));
    G.flare += ((G.phase === 'blow' ? 0.35 + 0.65 * G.strength : G.phase === 'sniff' ? 0.15 : 0) - G.flare) * (1 - Math.exp(-dt / 0.06));

    // --- 頭の傾き（ばね） ---
    let tiltT = 0.0 + 0.05 * G.effort;
    if (G.phase === 'sniff') tiltT = 0.07;
    if (G.mood === 'happy') tiltT = 0.08 + Math.sin(S.t * 9) * 0.03;
    if (G.mood === 'boop') tiltT = 0.05;
    tiltT += Math.sin(G.breathPh) * 0.006;
    G.tiltV += ((tiltT - G.tilt) * 60 - G.tiltV * 9) * dt;
    G.tilt += G.tiltV * dt;

    // --- 髪のゆれ ---
    G.hairV += (-G.hairA * 40 - G.hairV * 4 - G.vx * 6) * dt;
    G.hairA += G.hairV * dt;

    // --- 鼻の位置と風の向き ---
    const ct = Math.cos(G.tilt),
      st = Math.sin(G.tilt);
    const cx = G.chinX();
    G.nostrilX = cx + NOSTRIL[0] * ct - NOSTRIL[1] * st;
    G.nostrilY = NOSTRIL[0] * st + NOSTRIL[1] * ct;
    G.jetAng = -0.37 + G.tilt * 0.8 + 0.16 * C.smooth(0.55, 1, G.strength);

    // --- まばたき・表情 ---
    G.blinkT -= dt;
    if (G.blinkT <= 0) {
      G.blink = 1;
      G.blinkT = 2.5 + Math.random() * 3;
    }
    G.blink = Math.max(0, G.blink - dt * 7);
    if (G.moodT > 0) {
      G.moodT -= dt;
      if (G.moodT <= 0) G.mood = 'normal';
    }
    G.breathPh += dt * (G.phase === 'idle' ? 2.1 : 3);

    // --- ほふく前進：玉のうしろについていく ---
    if (canFollow) {
      let tx = G.targetOverride !== null ? G.targetOverride : ballX - 0.155;
      tx = C.clamp(tx, R.leftX + 0.5, R.box.ramp0 - 0.16);
      const maxSp = G.targetOverride !== null ? 0.9 : G.phase === 'blow' ? 0.3 : 0.55;
      const dx = tx - G.x;
      const v = C.clamp(dx * 3.2, -maxSp, maxSp);
      G.vx += (v - G.vx) * (1 - Math.exp(-dt / 0.12));
    } else G.vx *= 1 - Math.min(1, dt * 6);
    G.x += G.vx * dt;
    G.crawlAmt += (C.clamp(Math.abs(G.vx) / 0.25, 0, 1) - G.crawlAmt) * (1 - Math.exp(-dt / 0.2));
    G.crawl += Math.abs(G.vx) * dt * 22;

    // --- 鼻息のすじ（見える空気） ---
    if (G.strength > 0.05) {
      const n = G.strength * 70 * dt;
      let m = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      while (m-- > 0) {
        const a = G.jetAng + (Math.random() - 0.5) * 0.35;
        const sp = (0.5 + Math.random() * 0.5) * (0.5 + G.strength * 1.3);
        G.particles.push({
          x: G.nostrilX + 0.004,
          y: G.nostrilY - 0.002,
          z: R.girlZ + 0.05 + (Math.random() - 0.5) * 0.04,
          vx: Math.cos(a) * sp + G.vx,
          vy: Math.sin(a) * sp,
          life: 0,
          max: 0.3 + Math.random() * 0.3,
          w: 0.6 + Math.random(),
        });
      }
    }
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life += dt;
      p.vx *= 1 - 4.5 * dt;
      p.vy *= 1 - 4.5 * dt;
      p.vy += (Math.random() - 0.5) * 0.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < 0.004) {
        p.y = 0.004;
        p.vy = Math.abs(p.vy) * 0.3;
      }
      if (p.life > p.max) G.particles.splice(i, 1);
    }
  };

  /* ---------- 描画 ---------- */
  const SKIN = [246, 212, 188],
    SKIN_D = [214, 166, 140],
    HAIR = [64, 38, 24],
    SHIRT = [242, 208, 96],
    SHIRT_D = [196, 156, 58];

  G.draw = function (ctx, S) {
    const z = R.girlZ;
    const s = C.SC(z);
    const cx = SX(G.chinX(), z),
      cy = SY(0, z);
    if (cx < -0.4 * s || cx - 1.5 * s > V.W) return;
    const lit = C.sunLit(G.chinX() - 0.03, 0.12, z);
    const L = (c, k) => {
      let m = k ? C.mulc(c, k) : c;
      if (lit > 0) m = C.mixc(m, C.mulc([255, 222, 170], (m[0] + m[1] + m[2]) / 600 + 0.3), lit * 0.28);
      return C.col(m);
    };
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, -s);

    // 床の影（いつも）
    {
      const rg = ctx.createRadialGradient(-0.2, 0, 0.01, -0.2, 0, 0.5);
      rg.addColorStop(0, 'rgba(25,15,8,0.35)');
      rg.addColorStop(1, 'rgba(25,15,8,0)');
      ctx.save();
      ctx.scale(1, 0.12);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(-0.2, 0, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const breathe = Math.sin(G.breathPh) * 0.003 + (G.phase === 'sniff' ? 0.007 * Math.sin(Math.min(1, G.phaseT / 0.5) * Math.PI) : 0);
    // --- 奥の腕（ほとんど見えない） ---
    ctx.fillStyle = L(SKIN_D, 0.85);
    ctx.beginPath();
    ctx.moveTo(-0.16, 0.0);
    ctx.lineTo(-0.16, 0.022);
    ctx.quadraticCurveTo(-0.06, 0.02, 0.0, 0.017);
    ctx.quadraticCurveTo(0.05, 0.018, 0.066, 0.008);
    ctx.quadraticCurveTo(0.07, 0.0, 0.06, 0.0);
    ctx.closePath();
    ctx.fill();

    // --- からだ（Tシャツの背中） ---
    ctx.beginPath();
    ctx.moveTo(-0.06, 0.02);
    ctx.lineTo(-0.085, 0.06);
    ctx.bezierCurveTo(-0.12, 0.12 + breathe, -0.17, 0.148 + breathe, -0.24, 0.15 + breathe);
    ctx.bezierCurveTo(-0.42, 0.155 + breathe, -0.7, 0.14, -1.0, 0.125);
    ctx.lineTo(-1.6, 0.115);
    ctx.lineTo(-1.6, 0);
    ctx.lineTo(-0.1, 0);
    ctx.closePath();
    let gr = ctx.createLinearGradient(0, 0.15, 0, 0);
    gr.addColorStop(0, L(SHIRT, 1.05));
    gr.addColorStop(0.55, L(SHIRT));
    gr.addColorStop(1, L(SHIRT_D, 0.88));
    ctx.fillStyle = gr;
    ctx.fill();
    // しわ
    ctx.strokeStyle = 'rgba(150,110,30,0.3)';
    ctx.lineWidth = 0.004;
    ctx.beginPath();
    ctx.moveTo(-0.33, 0.13);
    ctx.quadraticCurveTo(-0.37, 0.08, -0.35, 0.03);
    ctx.moveTo(-0.5, 0.13);
    ctx.quadraticCurveTo(-0.55, 0.09, -0.52, 0.04);
    ctx.stroke();
    // 首
    ctx.fillStyle = L(SKIN_D, 0.95);
    ctx.beginPath();
    ctx.moveTo(-0.02, 0.035);
    ctx.lineTo(-0.075, 0.05);
    ctx.lineTo(-0.1, 0.1);
    ctx.lineTo(-0.06, 0.1);
    ctx.closePath();
    ctx.fill();
    // えり
    ctx.strokeStyle = L(SHIRT_D, 0.85);
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.moveTo(-0.08, 0.045);
    ctx.quadraticCurveTo(-0.1, 0.09, -0.12, 0.118);
    ctx.stroke();

    // --- 手前の腕（ひじを床について、手をあごの下へ） ---
    const cr = G.crawl;
    const handOff = G.crawlAmt * Math.sin(cr) * 0.012;
    ctx.save();
    ctx.translate(handOff, 0);
    gr = ctx.createLinearGradient(0, 0.036, 0, 0.0);
    gr.addColorStop(0, L(SKIN, 1.05));
    gr.addColorStop(0.5, L(SKIN));
    gr.addColorStop(1, L(SKIN_D, 0.88));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(-0.17, 0.004);
    ctx.lineTo(-0.17, 0.036);
    ctx.bezierCurveTo(-0.11, 0.038, -0.06, 0.03, -0.025, 0.029); // 手首へ細く
    // 手の甲とこぶし
    ctx.quadraticCurveTo(0.008, 0.04, 0.03, 0.035);
    ctx.quadraticCurveTo(0.052, 0.031, 0.062, 0.022);
    ctx.quadraticCurveTo(0.068, 0.014, 0.06, 0.01);
    ctx.lineTo(0.02, 0.011);
    ctx.bezierCurveTo(-0.02, 0.006, -0.08, 0.002, -0.17, 0.004);
    ctx.closePath();
    ctx.fill();
    // ひじ側の影
    gr = ctx.createLinearGradient(-0.17, 0, -0.08, 0);
    gr.addColorStop(0, 'rgba(120,70,60,0.22)');
    gr.addColorStop(1, 'rgba(120,70,60,0)');
    ctx.fillStyle = gr;
    ctx.fill();
    // 指のすじ
    ctx.strokeStyle = 'rgba(170,110,90,0.55)';
    ctx.lineWidth = 0.0014;
    ctx.beginPath();
    ctx.moveTo(0.032, 0.033);
    ctx.quadraticCurveTo(0.05, 0.026, 0.06, 0.014);
    ctx.moveTo(0.026, 0.026);
    ctx.quadraticCurveTo(0.044, 0.02, 0.054, 0.011);
    ctx.stroke();
    // 親指
    ctx.fillStyle = L(SKIN, 1.0);
    ctx.beginPath();
    ctx.ellipse(0.018, 0.017, 0.016, 0.0065, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,110,90,0.45)';
    ctx.beginPath();
    ctx.moveTo(0.004, 0.013);
    ctx.quadraticCurveTo(0.02, 0.009, 0.032, 0.016);
    ctx.stroke();
    ctx.restore();
    // 袖（まるい袖口）
    ctx.beginPath();
    ctx.moveTo(-0.23, 0.0);
    ctx.lineTo(-0.235, 0.1);
    ctx.quadraticCurveTo(-0.17, 0.112 + breathe, -0.14, 0.06);
    ctx.bezierCurveTo(-0.125, 0.045, -0.123, 0.012, -0.135, 0.0);
    ctx.closePath();
    gr = ctx.createLinearGradient(0, 0.1, 0, 0);
    gr.addColorStop(0, L(SHIRT, 1.06));
    gr.addColorStop(1, L(SHIRT_D, 0.95));
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,110,30,0.35)';
    ctx.lineWidth = 0.002;
    ctx.beginPath();
    ctx.moveTo(-0.145, 0.055);
    ctx.bezierCurveTo(-0.132, 0.042, -0.131, 0.014, -0.14, 0.004);
    ctx.stroke();
    // --- 頭 ---
    ctx.save();
    const wig = G.mood === 'happy' ? Math.sin(S.t * 14) * 0.004 : 0;
    ctx.translate(wig, 0);
    ctx.rotate(G.tilt);
    drawHead(ctx, S, L, lit);
    ctx.restore();

    ctx.restore();
  };

  function drawHead(ctx, S, L, lit) {
    const ha = G.hairA;
    // ふたつ結び（後ろ側）
    {
      const b0 = [-0.118, 0.13];
      const tip = [-0.17 + ha * 0.02, 0.035 + Math.abs(ha) * 0.005];
      const pts = [];
      for (let i = 0; i <= 12; i++) pts.push(C.bez3(b0, [-0.155 + ha * 0.01, 0.125], [-0.185 + ha * 0.02, 0.075], tip, i / 12));
      const ws = pts.map((p, i) => 0.032 * (1 - (i / 12) * 0.75) + 0.004);
      C.tubePath(ctx, pts, ws);
      const g = ctx.createLinearGradient(-0.2, 0.12, -0.12, 0.03);
      g.addColorStop(0, L(HAIR, 1.2));
      g.addColorStop(1, L(HAIR, 0.8));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,105,70,0.35)';
      ctx.lineWidth = 0.0015;
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) {
        ctx.moveTo(b0[0] + k * 0.005, b0[1]);
        ctx.quadraticCurveTo(-0.165 + k * 0.006 + ha * 0.015, 0.09, tip[0] + k * 0.003, tip[1] + 0.01);
      }
      ctx.stroke();
    }
    // 髪（後頭部のかたまり：ボブ）
    ctx.beginPath();
    ctx.moveTo(0.0, 0.15);
    ctx.bezierCurveTo(0.0, 0.205, -0.06, 0.225, -0.09, 0.21);
    ctx.bezierCurveTo(-0.14, 0.19, -0.145, 0.12, -0.12, 0.075);
    ctx.quadraticCurveTo(-0.1, 0.05, -0.07, 0.052);
    ctx.quadraticCurveTo(-0.04, 0.056, -0.022, 0.075);
    ctx.lineTo(-0.01, 0.12);
    ctx.closePath();
    let g = ctx.createLinearGradient(-0.06, 0.22, -0.06, 0.05);
    g.addColorStop(0, L(HAIR, 1.2));
    g.addColorStop(0.6, L(HAIR));
    g.addColorStop(1, L(HAIR, 0.75));
    ctx.fillStyle = g;
    ctx.fill();

    // 顔の肌
    const nt = G.phase === 'sniff' ? 0.0025 : 0;
    ctx.beginPath();
    ctx.moveTo(-0.012, 0.14);
    ctx.quadraticCurveTo(0.02, 0.15, 0.033, 0.128); // おでこ
    ctx.quadraticCurveTo(0.037, 0.112, 0.031, 0.104); // 眉間
    ctx.quadraticCurveTo(0.036, 0.096, NOSE[0], NOSE[1] + nt); // 鼻すじ→鼻先
    ctx.quadraticCurveTo(0.05, 0.08, 0.038, 0.0785 + nt * 0.5); // 鼻の下
    ctx.lineTo(0.033, 0.077);
    if (G.mood === 'happy') {
      ctx.quadraticCurveTo(0.039, 0.071, 0.037, 0.066);
      ctx.lineTo(0.029, 0.06);
      ctx.quadraticCurveTo(0.037, 0.055, 0.035, 0.05);
    } else if (G.mood === 'boop') {
      ctx.quadraticCurveTo(0.04, 0.071, 0.038, 0.066);
      ctx.lineTo(0.034, 0.061);
      ctx.quadraticCurveTo(0.039, 0.056, 0.035, 0.051);
    } else {
      const pr = G.effort * 0.003;
      ctx.quadraticCurveTo(0.039 + pr, 0.071, 0.037 + pr, 0.065); // 上くちびる
      ctx.lineTo(0.034 + pr * 0.5, 0.062);
      ctx.quadraticCurveTo(0.037 + pr, 0.058, 0.035, 0.054); // 下くちびる
    }
    ctx.bezierCurveTo(0.032, 0.05, 0.036, 0.042, 0.033, 0.036); // あご
    ctx.quadraticCurveTo(0.028, 0.029, 0.016, 0.03);
    ctx.quadraticCurveTo(-0.03, 0.03, -0.055, 0.045); // あごの線
    ctx.quadraticCurveTo(-0.075, 0.06, -0.075, 0.09);
    ctx.lineTo(-0.04, 0.14);
    ctx.closePath();
    g = ctx.createRadialGradient(0.0, 0.085, 0.01, -0.01, 0.085, 0.085);
    g.addColorStop(0, L(SKIN, 1.04));
    g.addColorStop(0.7, L(SKIN));
    g.addColorStop(1, L(SKIN_D, 0.97));
    ctx.fillStyle = g;
    ctx.fill();
    // ほっぺ
    const blush = 0.32 + G.effort * 0.35 + (G.mood === 'happy' ? 0.2 : 0);
    g = ctx.createRadialGradient(0.006, 0.07, 0.002, 0.006, 0.07, 0.026);
    g.addColorStop(0, `rgba(242,118,118,${blush})`);
    g.addColorStop(1, 'rgba(242,118,118,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0.006, 0.07, 0.026, 0, Math.PI * 2);
    ctx.fill();

    // 鼻の穴と小鼻 — 息を吹くと、ぷくっと広がる
    const fl = G.flare;
    ctx.strokeStyle = `rgba(200,130,110,${0.35 + fl * 0.35})`;
    ctx.lineWidth = 0.0016;
    ctx.beginPath();
    ctx.arc(0.039, 0.084 + nt, 0.0055 + fl * 0.0028, Math.PI * 0.55, Math.PI * 1.15);
    ctx.stroke();
    ctx.fillStyle = `rgba(120,58,48,${0.45 + fl * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(0.0405, 0.0805 + nt, 0.0028 + fl * 0.0024, 0.0013 + fl * 0.0013, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,230,0.65)';
    ctx.beginPath();
    ctx.arc(0.0425, 0.0905 + nt, 0.0022, 0, Math.PI * 2);
    ctx.fill();

    // 口
    if (G.mood === 'happy') {
      ctx.fillStyle = 'rgba(130,45,45,0.9)';
      ctx.beginPath();
      ctx.moveTo(0.036, 0.066);
      ctx.quadraticCurveTo(0.02, 0.063, 0.022, 0.057);
      ctx.quadraticCurveTo(0.03, 0.053, 0.032, 0.056);
      ctx.closePath();
      ctx.fill();
    } else if (G.mood === 'boop') {
      ctx.fillStyle = 'rgba(130,45,45,0.85)';
      ctx.beginPath();
      ctx.ellipse(0.034, 0.061, 0.003, 0.004, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const pr = G.effort;
      ctx.strokeStyle = 'rgba(160,75,65,0.8)';
      ctx.lineWidth = 0.0017;
      ctx.beginPath();
      ctx.moveTo(0.034 + pr * 0.002, 0.0625);
      ctx.quadraticCurveTo(0.027, 0.061 + (1 - pr) * 0.002 - pr * 0.0015, 0.023, 0.0635 + (1 - pr) * 0.0015);
      ctx.stroke();
    }

    // 耳（髪から少し出る）
    ctx.fillStyle = L(SKIN_D, 1.0);
    ctx.beginPath();
    ctx.ellipse(-0.045, 0.088, 0.012, 0.017, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(175,115,95,0.6)';
    ctx.lineWidth = 0.0016;
    ctx.beginPath();
    ctx.arc(-0.045, 0.088, 0.0075, -1.2, 1.9);
    ctx.stroke();

    // 目
    drawEye(ctx, S);

    // 前髪と横の髪（耳の上をおおう）
    ctx.beginPath();
    ctx.moveTo(0.038, 0.123);
    ctx.quadraticCurveTo(0.033, 0.13, 0.027, 0.127);
    ctx.quadraticCurveTo(0.021, 0.134, 0.013, 0.129);
    ctx.quadraticCurveTo(0.005, 0.135, -0.004, 0.13);
    ctx.quadraticCurveTo(-0.02, 0.125, -0.03, 0.108); // こめかみ
    ctx.quadraticCurveTo(-0.034, 0.1, -0.03, 0.094);
    ctx.quadraticCurveTo(-0.045, 0.108, -0.06, 0.1); // 耳の上
    ctx.quadraticCurveTo(-0.07, 0.085, -0.066, 0.068);
    ctx.quadraticCurveTo(-0.09, 0.07, -0.1, 0.1);
    ctx.bezierCurveTo(-0.11, 0.16, -0.07, 0.205, -0.02, 0.205);
    ctx.bezierCurveTo(0.02, 0.205, 0.045, 0.175, 0.045, 0.148);
    ctx.quadraticCurveTo(0.045, 0.132, 0.037, 0.124);
    ctx.closePath();
    g = ctx.createLinearGradient(-0.02, 0.21, 0.0, 0.1);
    g.addColorStop(0, L(HAIR, 1.25));
    g.addColorStop(0.5, L(HAIR));
    g.addColorStop(1, L(HAIR, 0.88));
    ctx.fillStyle = g;
    ctx.fill();
    // つや（天使の輪）
    ctx.strokeStyle = `rgba(185,145,115,${0.3 + lit * 0.3})`;
    ctx.lineWidth = 0.006;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-0.035, 0.12, 0.068, -0.15, 1.1);
    ctx.stroke();
    // 毛の流れ
    ctx.strokeStyle = 'rgba(25,12,6,0.3)';
    ctx.lineWidth = 0.0014;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      ctx.moveTo(0.02 - i * 0.022, 0.2 - i * 0.004);
      ctx.quadraticCurveTo(-0.0 - i * 0.025, 0.16, 0.012 - i * 0.02, 0.128 - i * 0.004);
    }
    ctx.stroke();
    // ヘアゴムのぼんぼり
    ctx.fillStyle = L([214, 64, 70]);
    ctx.beginPath();
    ctx.arc(-0.118, 0.135, 0.011, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,190,0.7)';
    ctx.beginPath();
    ctx.arc(-0.121, 0.139, 0.004, 0, Math.PI * 2);
    ctx.fill();
    // 逆光のふち
    if (lit > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,200,140,${0.45 * lit})`;
      ctx.lineWidth = 0.004;
      ctx.beginPath();
      ctx.moveTo(-0.13, 0.09);
      ctx.bezierCurveTo(-0.14, 0.16, -0.09, 0.21, -0.03, 0.208);
      ctx.bezierCurveTo(0.02, 0.206, 0.045, 0.175, 0.045, 0.148);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEye(ctx, S) {
    const ex = 0.019,
      ey = 0.1;
    const closed = Math.max(G.blink, G.phase === 'sniff' ? 0.6 : 0);
    // まゆ
    ctx.strokeStyle = 'rgba(80,48,30,0.85)';
    ctx.lineWidth = 0.0026;
    ctx.lineCap = 'round';
    const by = 0.118 + G.effort * 0.004 + (G.mood === 'boop' ? 0.004 : 0);
    ctx.beginPath();
    ctx.moveTo(0.008, by - 0.001);
    ctx.quadraticCurveTo(0.018, by + 0.004, 0.028, by - 0.0005);
    ctx.stroke();
    if (G.mood === 'happy') {
      ctx.strokeStyle = 'rgba(50,28,18,0.95)';
      ctx.lineWidth = 0.0026;
      ctx.beginPath();
      ctx.moveTo(0.009, 0.098);
      ctx.quadraticCurveTo(0.018, 0.107, 0.028, 0.099);
      ctx.stroke();
      return;
    }
    if (G.effort > 0.45 || G.mood === 'boop') {
      // ぎゅっ（＞）
      ctx.strokeStyle = 'rgba(50,28,18,0.95)';
      ctx.lineWidth = 0.0026;
      ctx.beginPath();
      ctx.moveTo(0.01, 0.106);
      ctx.lineTo(0.027, 0.1);
      ctx.lineTo(0.01, 0.094);
      ctx.stroke();
      return;
    }
    const eyePath = () => {
      ctx.beginPath();
      ctx.moveTo(0.009, 0.101);
      ctx.quadraticCurveTo(0.018, 0.111, 0.028, 0.102);
      ctx.quadraticCurveTo(0.02, 0.091, 0.009, 0.101);
    };
    eyePath();
    ctx.fillStyle = '#fbf8f4';
    ctx.fill();
    ctx.save();
    eyePath();
    ctx.clip();
    const look = C.clamp(G.lookY || 0, -1, 1);
    ctx.fillStyle = '#3e2618';
    ctx.beginPath();
    ctx.ellipse(ex + 0.0045, ey + look * 0.0015, 0.0055, 0.0078, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120804';
    ctx.beginPath();
    ctx.ellipse(ex + 0.0055, ey + look * 0.0015, 0.0028, 0.0042, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(ex + 0.0065, ey + 0.0032, 0.0017, 0, Math.PI * 2);
    ctx.fill();
    if (closed > 0.02) {
      ctx.fillStyle = 'rgb(240,200,176)';
      ctx.fillRect(0.005, 0.113 - closed * 0.022, 0.028, 0.022);
    }
    ctx.restore();
    // まつげ
    ctx.strokeStyle = 'rgba(40,22,14,0.95)';
    ctx.lineWidth = 0.0024;
    ctx.beginPath();
    ctx.moveTo(0.008, 0.101 - closed * 0.003);
    ctx.quadraticCurveTo(0.018, 0.111 - closed * 0.011, 0.0285, 0.1015 - closed * 0.002);
    ctx.stroke();
    ctx.lineWidth = 0.0013;
    ctx.beginPath();
    ctx.moveTo(0.0275, 0.1025);
    ctx.lineTo(0.033, 0.106);
    ctx.moveTo(0.025, 0.105 - closed * 0.004);
    ctx.lineTo(0.029, 0.109 - closed * 0.004);
    ctx.stroke();
  }

  // 鼻息のすじ
  G.drawBreath = function (ctx, S) {
    if (!G.particles.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (const p of G.particles) {
      const a = Math.sin((p.life / p.max) * Math.PI) * 0.38;
      const lit = S.light > 0 ? C.sunLit(p.x, p.y, p.z) : 0;
      const sx = SX(p.x, p.z),
        sy = SY(p.y, p.z);
      const ex = SX(p.x - p.vx * 0.035, p.z),
        ey = SY(p.y - p.vy * 0.035, p.z);
      ctx.strokeStyle = `rgba(255,${248 - lit * 20},${240 - lit * 50},${a * (0.7 + lit * 0.6)})`;
      ctx.lineWidth = p.w * 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  };

  G.shadows = function (S, out) {
    if (S.light <= 0) return;
    const x = G.chinX() - 0.03;
    const pts = [];
    [
      [x - 0.12, 0.0],
      [x - 0.13, 0.18],
      [x - 0.06, 0.22],
      [x + 0.04, 0.2],
      [x + 0.075, 0.09],
      [x + 0.09, 0.0],
    ].forEach(([px, py]) => {
      for (const dz of [-0.06, 0.06]) {
        const f = C.shadowFloor(px, py, R.girlZ + dz);
        pts.push(C.P(f[0], 0, Math.max(0.3, f[1])));
      }
    });
    out.push({ a: 0.7, pts: C.hull(pts) });
  };
})();
