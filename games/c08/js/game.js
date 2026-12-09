'use strict';
// 進行・リズム判定・動物の動き・描画のまとめ
(function () {
  const G = window.G, U = G.U, A = G.A, T = G.T, AN = G.AN, S = G.S;
  const GY = G.GY, BI = G.BI;
  const ctx = G.ctx;

  // ---------- 登場するもの ----------
  const KINDS = ['bear', 'dog', 'cat', 'rabbit', 'mouse'];
  const LINE = [];
  {
    let prev = null;
    for (const k of KINDS) {
      const a = AN.make(k, 0, GY, 1);
      a.lean = 0.14;
      if (!prev) a.x = 690;
      else {
        AN.frame(prev);
        AN.frame(a);
        const shx = a.F.sh[0];
        a.x = prev.F.back[0] + a.sp.arm * 0.66 - shx;
      }
      AN.frame(a);
      LINE.push(a);
      a.pulses = []; a.wob = 0; a.wobV = 0; a.fallT0 = -1; a.getT0 = -1; a.landed = false; a.armUp = 0;
      prev = a;
    }
  }
  const DRUM = { x: 1378, y: GY - 42, sc: 0.95, flash: 0, head: [0, 0] };
  DRUM.head = [DRUM.x + 38 * DRUM.sc, DRUM.y - 92 * DRUM.sc];
  const TAN = AN.make('tanuki', 1508, GY - 42, 0.92);
  TAN.pulses = []; TAN.lean = -0.04;
  G.LINE = LINE; G.TAN = TAN; G.DRUM = DRUM;

  // ---------- 状態 ----------
  G.state = 'pull';
  G.P = 0; G.combo = 0; G.glow = 0;
  G.lastClaim = -99; G.lastTapSong = -99; G.lastAuto = -99;
  G.drumOff = [1e9, 1e9];
  G.popSong = -1; G.climaxSong = -1; G.celebSong = -1;
  G.shx = 0; G.shy = 0; G.excite = 0; G.dusk = 0;
  G.drumOnAt = k => { const t = k * BI; return !(t >= G.drumOff[0] - 0.01 && t < G.drumOff[1] - 0.01); };
  const EV = [];
  const later = (dt, fn) => EV.push({ t: G.t + dt, fn });
  const PARTS = [];
  let lastBeat = -1;
  let melody = 0;
  const MEL = [7, 8, 9, 8, 7, 5, 6, 7, 5, 6, 7, 8, 9, 10, 9, 7, 8, 7, 5, 6, 4, 5, 6, 7];

  // ---------- 粒（土・ほこり・光） ----------
  function soil(x, y, n, pw, gy) {
    for (let i = 0; i < n; i++) {
      PARTS.push({ k: 'soil', x: x + (Math.random() - 0.5) * 40, y, vx: (Math.random() - 0.5) * 2 * pw * 0.45, vy: -pw * (0.4 + Math.random() * 0.7), r: 3 + Math.random() * 7, gy: (gy || GY) + Math.random() * 40, life: 2.5 + Math.random(), age: 0, c: Math.random() < 0.5 ? '#7a5032' : '#5a3a22', rot: Math.random() * 3 });
    }
  }
  function dust(x, y, n, size) {
    for (let i = 0; i < n; i++) {
      PARTS.push({ k: 'dust', x: x + (Math.random() - 0.5) * size, y: y - Math.random() * 10, vx: (Math.random() - 0.5) * 120, vy: -20 - Math.random() * 40, r: size * (0.25 + Math.random() * 0.3), life: 0.9 + Math.random() * 0.6, age: 0 });
    }
  }
  function sparks(x, y, n, spread) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const v = 140 + Math.random() * 260;
      PARTS.push({ k: 'spark', x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 3.5, life: 0.8 + Math.random() * 0.7, age: 0 });
    }
  }
  function ring(x, y, r0, life, col) { PARTS.push({ k: 'ring', x, y, r: r0, life, age: 0, col }); }

  // ---------- 引く ----------
  const pulseShape = u => u < 0 ? 0 : u < 0.09 ? U.easeOut(u / 0.09) : Math.exp(-(u - 0.09) * 4.2);
  function pull(q, strength, stagger, jitter) {
    const now = G.t;
    LINE.forEach((a, i) => {
      const d = stagger * i + (jitter ? Math.random() * jitter : 0);
      a.pulses.push({ t0: now + d, s: strength * (0.9 + Math.random() * 0.2) });
      a.strainT = now + d + 0.35;
      a.q = q;
    });
    const amp = strength * (1 + Math.min(G.combo, 8) * 0.12) * (0.8 + G.P * 0.8);
    later(0.07, () => {
      T.av += amp * 1.6; T.leafKickV += amp * 6; T.liftV -= amp * 260;
      if (G.P > 0.25 && q !== 'auto') soil(T.X0 + (Math.random() - 0.5) * 220, GY + 4, 3 + (G.P * 5 | 0), 260, GY);
    });
  }
  function judge(songT) {
    const k = Math.round(songT / BI);
    const err = songT - k * BI;
    const ae = Math.abs(err);
    return { k, err, q: ae <= 0.11 ? 'perfect' : ae <= 0.21 ? 'good' : 'off' };
  }

  function onTap(ts, wx, wy) {
    const songT = (ts - G.songStart) / 1000 - 0.015;
    const j = judge(songT);
    const when = A.ctx ? A.ctx.currentTime + 0.005 : 0;
    G.lastTapSong = songT;
    if (G.state === 'pull') {
      if (j.k === G.lastClaim) {   // 同じ拍で何度もたたいた → 1匹だけ小さく引く
        const a = LINE[1 + (Math.random() * 4 | 0)];
        a.pulses.push({ t0: G.t, s: 0.08 }); a.strainT = G.t + 0.2;
        G.P = Math.min(1, G.P + 0.004);
        A.pon(when, 0.12);
        return;
      }
      G.lastClaim = j.k;
      const c = Math.min(G.combo, 8);
      if (j.q === 'perfect') {
        G.combo++; G.P += 0.03 + 0.0025 * c;
        pull('perfect', 0.34, 0, 0);
        A.marimba(when, A.note(2 + Math.min(G.combo, 8)), 0.42, -0.2);
        A.creak(when, 0.32, 0.1 + G.P * 0.08, 58, 70 + G.P * 30);
        A.rustle(when + 0.04, 0.1);
        later(0.08, () => { const cr = T.crown(); sparks(cr[0], cr[1] - 10, 8 + c, 60); ring(T.X0, GY - 20, 60, 0.5, 'warm'); });
      } else if (j.q === 'good') {
        G.combo++; G.P += 0.022 + 0.0015 * c;
        pull('good', 0.28, 0.035, 0.02);
        A.marimba(when, A.note(2 + Math.min(G.combo, 8)), 0.34, -0.2);
        A.creak(when, 0.28, 0.08 + G.P * 0.06, 58, 68 + G.P * 25);
        later(0.1, () => { const cr = T.crown(); sparks(cr[0], cr[1] - 10, 4, 50); });
      } else {
        G.combo = Math.max(0, G.combo - 2); G.P += 0.016;
        pull('off', 0.2, 0.09, 0.05);
        A.pon(when, 0.2);
        const a = LINE[1 + (Math.random() * 4 | 0)];
        a.wobV += 2.2;
        later(0.2, () => dust(a.x, GY, 3, 30 * a.sc));
      }
      if (G.P > 0.45) A.crumble(when + 0.08, 0.05 + G.P * 0.12);
      if (G.P >= 1) startClimax();
    } else if (G.state === 'after' || G.state === 'celebrate') {
      if (j.k === G.lastClaim) { A.pon(when, 0.1); hopOne(); return; }
      G.lastClaim = j.k;
      const vj = j.q === 'perfect' ? 640 : j.q === 'good' ? 560 : 440;
      const st = j.q === 'perfect' ? 0 : j.q === 'good' ? 0.04 : 0.1;
      LINE.forEach((a, i) => later(st * i, () => jump(a, vj)));
      later(0.02, () => { T.sqv += j.q === 'perfect' ? 1.4 : 0.8; T.av += (Math.random() - 0.5) * 0.6; });
      if (j.q !== 'off') {
        G.combo++;
        A.marimba(when, A.note(MEL[melody % MEL.length]), 0.4, 0);
        if (j.q === 'perfect') A.marimba(when, A.note(MEL[melody % MEL.length] - 3), 0.2, 0.2);
        melody++;
        sparks(T.x, T.y - 60, j.q === 'perfect' ? 12 : 6, 160);
      } else { G.combo = 0; A.pon(when, 0.18); }
    }
  }
  function hopOne() { const a = LINE[Math.random() * 5 | 0]; jump(a, 380); }
  function jump(a, v) {
    if (a.jy < -2) return;
    a.jv = -v; a.armUp = 1; a.happyT = G.t + 0.8;
    if (A.live() && Math.random() < 0.3) A.boing(A.now() + 0.01, 0.06);
  }

  // ---------- 大きな変化 ----------
  function startClimax() {
    if (G.state !== 'pull') return;
    G.state = 'climax';
    G.P = 1;
    G.climaxSong = G.songT;
    G.drumOff = [G.songT, 1e9];
    if (A.live()) {
      const w = A.now() + 0.02;
      A.roll(w, 0.9);
      A.creak(w, 0.95, 0.22, 55, 150);
    }
    later(0.95, doPop);
  }
  function doPop() {
    G.state = 'pop';
    G.popSong = G.songT;
    T.launch();
    const now = A.live() ? A.now() + 0.005 : 0;
    A.pop(now); A.whoosh(now + 0.05, 0.85);
    G.shake = 16;
    soil(T.X0, GY - 10, 70, 1150, GY);
    dust(T.X0, GY, 14, 140);
    sparks(T.X0, GY - 80, 24, 200);
    G.excite = 1.2;
    LINE.forEach((a, i) => { a.fallT0 = G.t + 0.04 + i * 0.07; a.landed = false; a.getT0 = G.t + 2.1 + i * 0.13; a.pulses = []; });
    // お祝いは拍にそろえる
    const cs = Math.ceil((G.songT + 3.3) / BI) * BI;
    G.celebSong = cs;
    G.drumOff = [G.climaxSong, cs];
  }
  T.onLand = function (kind, imp) {
    const big = imp > 900;
    G.shake = Math.max(G.shake, big ? 20 : 6);
    if (A.live()) A.thud(A.now() + 0.005, big ? 1 : 0.4, big ? 62 : 80, -0.3);
    dust(T.x, T.yLand, big ? 18 : 6, big ? 200 : 100);
    if (big) { soil(T.x, T.yLand - 10, 18, 500, T.yLand); }
  };

  // ---------- 更新 ----------
  function updateLine(dt, t) {
    const st = G.state;
    const ph = G.songT / BI - Math.floor(G.songT / BI);
    const toNext = (1 - ph) * BI;
    LINE.forEach((a, i) => {
      // 小さなゆれ（ころびそう）
      a.wobV += (-90 * a.wob - 6 * a.wobV) * dt; a.wob += a.wobV * dt;
      // 拍のうなずき
      const bob = Math.exp(-ph * BI * 9) * 0.05;
      a.nod = -bob + Math.sin(t * 1.1 + a.ph) * 0.02;
      a.earFlop = bob * 2;
      // まばたき
      a.blinkT -= dt; if (a.blinkT < 0) { a.blink = 0.12; a.blinkT = 2 + Math.random() * 3.5; }
      a.blink = Math.max(0, a.blink - dt);
      a.tailWag = Math.sin(t * 6 + a.ph) * (st === 'after' || st === 'celebrate' ? 1 : 0.25);
      const breath = Math.sin(t * 2.1 + a.ph) * 0.012;
      if (st === 'pull' || st === 'climax') {
        let v = 0;
        for (let k = a.pulses.length - 1; k >= 0; k--) { const p = a.pulses[k]; const u = t - p.t0; if (u > 1.6) a.pulses.splice(k, 1); else v += pulseShape(u) * p.s; }
        v = Math.min(v, 0.5);
        const antic = (G.drumOnAt(Math.ceil(G.songT / BI)) && toNext < 0.16) ? -0.025 * (1 - toNext / 0.16) : 0;
        let lean = 0.12 + v + breath + antic + a.wob;
        if (st === 'climax') { const u = U.clamp((G.songT - G.climaxSong) / 0.4, 0, 1); lean = U.lerp(lean, 0.5, u) + Math.sin(t * 46 + i) * 0.018; v = 0.4; }
        a.lean = lean; a.crouch = U.clamp(v * 1.6, 0, 0.6);
        const straining = t < (a.strainT || 0) || st === 'climax';
        a.eye = straining && (a.q === 'perfect' || a.q === 'good' || st === 'climax') ? 'squeeze' : straining && a.q === 'off' ? 'wide' : 'open';
        a.mouth = straining ? 'strain' : 'n';
        a.blush = U.lerp(a.blush, straining ? 1 : G.glow * 0.5, dt * 5);
        a.fall = 0;
      } else {
        // 抜けたあと：ころぶ → 起きる → よろこぶ
        let f = 0;
        const u = t - a.fallT0;
        if (a.fallT0 > 0 && u > 0) {
          if (u < 0.36) f = U.easeIn(u / 0.36);
          else f = 1 + 0.12 * Math.sin((u - 0.36) * 15) * Math.exp(-(u - 0.36) * 6);
          if (!a.landed && u >= 0.36) {
            a.landed = true;
            dust(a.x + a.sp.bodyH * 0.5 * a.sc, GY, 4, 50 * a.sc + 20);
            if (A.live()) { A.thud(A.now() + 0.005, 0.2 + 0.4 * a.sc * a.sp.bodyH / 128, 110 - a.sp.bodyH * 0.3, 0.2); if (a.kind === 'mouse') A.squeak(A.now() + 0.1); }
          }
        }
        const gu = t - a.getT0;
        if (a.getT0 > 0 && gu > 0) {
          f *= 1 - U.easeInOut(gu / 0.55);
          if (gu > 0.55 && !a.gotUp) { a.gotUp = true; a.jv = -300; a.slide = 78 - i * 14; }
        }
        a.fall = f;
        if (a.slide > 0) { const m = Math.min(a.slide, dt * 260); a.x += m; a.slide -= m; }
        a.kick += dt * (f > 0.5 ? 1 : 0);
        a.lean = U.lerp(a.lean, f > 0.01 ? 0.12 : 0.02 + breath + a.wob, dt * 6);
        a.crouch = U.lerp(a.crouch, 0, dt * 5);
        const lying = f > 0.5;
        const happy = t < (a.happyT || 0) || st === 'celebrate';
        a.eye = lying ? (a.kick < 0.9 ? 'dizzy' : 'open') : happy ? 'happy' : 'open';
        a.mouth = lying ? 'o' : happy ? 'open' : 'n';
        a.blush = U.lerp(a.blush, happy ? 0.9 : 0.3, dt * 4);
      }
      // ジャンプ
      if (a.jv !== 0 || a.jy < 0) {
        a.jv += 2600 * dt; a.jy += a.jv * dt;
        if (a.jy >= 0) { a.jy = 0; if (a.jv > 300) { a.sq = 0.1; } a.jv = 0; }
      }
      a.sq *= Math.pow(0.002, dt);
      a.armUp = U.lerp(a.armUp, a.jy < -4 || G.state === 'celebrate' ? 1 : 0, dt * 6);
    });
    // 姿勢と手の位置（前から順に）
    LINE.forEach((a, i) => {
      const F = AN.frame(a);
      const sc = a.sc, arm = a.sp.arm * sc;
      let h1, h2;
      if (G.state === 'pull' || G.state === 'climax') {
        if (i === 0) {
          h1 = [F.sh[0] - arm * 0.74, F.sh[1] + arm * 0.24];
          h2 = [h1[0] + 8, h1[1] - 6];
          T.hand = h1;
        } else {
          const b = LINE[i - 1].F.back;
          h1 = [b[0] + 2, b[1] + 4]; h2 = [b[0] + 7, b[1] - 5];
        }
      } else {
        const f = U.clamp(a.fall, 0, 1);
        const w = Math.sin(a.kick * 11 + i) * 0.4 * f;
        const flail = U.rot(-arm * 0.45, -arm * 0.7, F.ang + w);
        const rest = [-arm * 0.28, arm * 0.62];
        const up = [arm * 0.3, -arm * 0.82 + Math.sin(G.t * 9 + i) * arm * 0.05];
        const st = [U.lerp(rest[0], up[0], a.armUp), U.lerp(rest[1], up[1], a.armUp)];
        h1 = [U.lerp(F.sh[0] + st[0], F.sh[0] + flail[0], f), U.lerp(F.sh[1] + st[1], F.sh[1] + flail[1], f)];
        h2 = [h1[0] - 16 * sc * a.armUp + 10 * sc * (1 - a.armUp), h1[1] - 4 * sc];
        // 抜けた瞬間は手が前に残る
        const u = G.t - a.fallT0;
        if (u < 0.25 && a.hand) { const k = U.clamp(u / 0.25, 0, 1); h1 = [U.lerp(a.hand[0], h1[0], k), U.lerp(a.hand[1], h1[1], k)]; h2 = [h1[0] + 8, h1[1] - 6]; }
      }
      a.hand = h1; a.hand2 = h2;
    });
  }
  function updateTanuki(dt, t) {
    const a = TAN;
    const songT = G.songT;
    const k = Math.floor(songT / BI);
    const roll = G.state === 'climax';
    const muted = !G.drumOnAt(k) && !roll;
    a.blinkT -= dt; if (a.blinkT < 0) { a.blink = 0.12; a.blinkT = 2 + Math.random() * 3; }
    a.blink = Math.max(0, a.blink - dt);
    const ph = songT / BI - k;
    a.lean = -0.05 + Math.exp(-ph * BI * 8) * 0.04 * (muted ? 0 : 1) + Math.sin(t * 2) * 0.01;
    a.nod = muted ? -0.1 : Math.exp(-ph * BI * 8) * 0.06;
    a.eye = muted ? 'wide' : (G.state === 'after' || G.state === 'celebrate') ? 'happy' : 'open';
    a.mouth = muted ? 'o' : (G.state === 'after' || G.state === 'celebrate') ? 'open' : 'n';
    a.tailWag = Math.sin(t * 3);
    AN.frame(a);
    const hd = DRUM.head;
    const hands = [];
    for (let j = 0; j < 2; j++) {
      let h;
      if (roll) h = 0.35 + 0.35 * Math.sin(t * 38 + j * Math.PI);
      else if (muted) h = 1.05;
      else {
        // この腕が最後にたたいた拍
        let kk = k; if (((kk % 2) + 2) % 2 !== j) kk -= 1;
        const u = (songT - kk * BI) / (2 * BI);
        if (u < 0.1) h = 0.6 * U.easeOut(u / 0.1);
        else if (u < 0.75) h = 0.6 - 0.15 * U.smooth((u - 0.1) / 0.65);
        else if (u < 0.93) h = 0.45 + 0.6 * U.smooth((u - 0.75) / 0.18);
        else h = 1.05 * (1 - U.easeIn((u - 0.93) / 0.07));
      }
      const hit = [hd[0] + 50 + j * 8, hd[1] - 20 - j * 6];
      const up = [hit[0] + 18, hit[1] - 46];
      const hx = U.lerp(hit[0], up[0], h), hy = U.lerp(hit[1], up[1], h);
      const angHit = Math.atan2(hd[1] - hit[1] + j * 6, hd[0] - hit[0]);
      const ang = U.lerp(angHit, -2.25, U.clamp(h, 0, 1));
      hands.push([[hx, hy], ang]);
    }
    a.hand = hands[0][0]; a.stick = hands[0][1];
    a.hand2 = hands[1][0]; a.stick2 = hands[1][1];
    // 皮の光
    if (!muted && !roll) DRUM.flash = Math.exp(-ph * BI * 10);
    else if (roll) DRUM.flash = 0.5 + 0.5 * Math.sin(t * 60);
    else DRUM.flash *= Math.pow(0.01, dt);
  }

  function update(dt) {
    const t = G.t;
    // 予定していたこと
    for (let i = EV.length - 1; i >= 0; i--) if (EV[i].t <= t) { const e = EV[i]; EV.splice(i, 1); e.fn(); }
    // 拍が進んだ
    const k = Math.floor(G.songT / BI);
    if (k !== lastBeat) {
      lastBeat = k;
      if (G.drumOnAt(k)) {
        ring(DRUM.head[0], DRUM.head[1], 20, 0.7, 'drum');
        if (G.state === 'pull') {
          if (k - 1 > G.lastClaim && G.lastClaim >= 0 && G.combo > 0) G.combo = Math.max(0, G.combo - 1);
          // しばらくタップがない時は、みんなで自分たちで引く
          if (G.songT - G.lastTapSong > 2 * BI && k % 2 === 0 && G.songT > 1.5) {
            pull('auto', 0.15, 0.07, 0.03);
            G.P = Math.min(1, G.P + 0.027);
            if (A.live()) A.rustle(A.now() + 0.02, 0.05);
            if (G.P >= 1) startClimax();
          }
        } else if (G.state === 'after' && G.songT - G.lastTapSong > 6 && k % 8 === 0) {
          LINE.forEach((a, i) => later(i * 0.05, () => jump(a, 360)));
        }
      }
      if (G.state === 'celebrate' && (k * BI >= G.celebSong + 4 * BI - 0.01)) G.state = 'after';
    }
    // 60秒の保証
    if (G.state === 'pull' && t > 47) { G.P = 1; startClimax(); }
    // お祝い開始
    if (G.state === 'pop' && G.songT >= G.celebSong - 0.005) {
      G.state = 'celebrate';
      A.festive = true;
      if (A.live()) A.fanfare(A.songToCtx(G.celebSong));
      LINE.forEach((a, i) => { jump(a, 620); later(BI * 2, () => jump(a, 620)); });
      sparks(T.x, T.y - 80, 30, 260);
    }
    G.glow = U.lerp(G.glow, G.state === 'pull' ? Math.min(G.combo, 8) / 8 : 0, dt * 3);
    // かぶ
    if (T.state === 'buried') {
      T.liftV += (-140 * T.lift - 9 * T.liftV) * dt; T.lift += T.liftV * dt;
      T.rise = U.lerp(T.rise, G.P * 52, dt * 3);
      T.jit = G.state === 'climax' ? Math.sin(t * 57) * 3.5 : G.P > 0.85 ? Math.sin(t * 40) * (G.P - 0.85) * 8 : 0;
      T.y = GY + 36 - T.rise + T.lift;
      if (G.state === 'climax') T.y -= U.clamp((G.songT - G.climaxSong) / 0.9, 0, 1) * 18;
    }
    T.update(dt, (kind, imp) => T.onLand(kind, imp));
    updateLine(dt, t);
    updateTanuki(dt, t);
    // 太陽と夕暮れ
    S.sunY = 236 + t * 0.62;
    G.dusk = 0.86 * U.smooth((t - 25) / 260);
    const ridge = S.farY(S.sunX);
    G.sunUp = U.clamp((ridge - S.sunY) / 70, 0, 1);
    G.excite = Math.max(0, G.excite - dt);
    S.update(dt, t, G.excite);
    // 粒
    for (let i = PARTS.length - 1; i >= 0; i--) {
      const p = PARTS[i];
      p.age += dt;
      if (p.age > p.life) { PARTS.splice(i, 1); continue; }
      if (p.k === 'soil') {
        p.vy += 2400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vx * dt * 0.02;
        if (p.y > p.gy) { p.y = p.gy; p.vy *= -0.25; p.vx *= 0.5; if (Math.abs(p.vy) < 40) p.vy = 0; }
      } else if (p.k === 'dust') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.2, dt); p.r += dt * 30; }
      else if (p.k === 'spark') { p.vy += 120 * dt; p.vx *= Math.pow(0.3, dt); p.vy *= Math.pow(0.5, dt); p.x += p.vx * dt; p.y += p.vy * dt; }
    }
    if (PARTS.length > 500) PARTS.splice(0, PARTS.length - 500);
    // ゆれ
    G.shake *= Math.pow(0.004, dt);
    G.shx = (Math.random() - 0.5) * G.shake; G.shy = (Math.random() - 0.5) * G.shake;
    if (A.live()) A.tick();
  }

  // ---------- 描画 ----------
  function drawShadows(c, sun) {
    const L = 0.3 + sun * 0.7;
    c.fillStyle = 'rgba(32,18,36,' + (0.16 + 0.16 * sun) + ')';
    for (const a of LINE.concat([TAN])) {
      const h = (a.sp.legH + a.sp.bodyH + a.sp.headR * 2) * a.sc;
      const rx = a.sp.bodyW * 0.5 * a.sc + h * 0.55 * L;
      const lift = U.clamp(-a.jy / 120, 0, 0.6);
      c.beginPath(); c.ellipse(a.x - h * 0.45 * L + a.sp.bodyH * 0.3 * a.sc * a.fall, a.y + 3, rx * (1 - lift * 0.4), 9 * a.sc + 3, 0, 0, 7); c.fill();
    }
    const d = DRUM;
    c.beginPath(); c.ellipse(d.x - 60 * L, d.y + 3, 50 + 50 * L, 8, 0, 0, 7); c.fill();
    if (T.state === 'buried') { c.beginPath(); c.ellipse(T.X0 - 120 * L, GY + 10, 150 + 100 * L, 16, 0, 0, 7); c.fill(); }
  }
  function drawParts(c) {
    for (const p of PARTS) {
      const k = 1 - p.age / p.life;
      if (p.k === 'soil') {
        c.globalAlpha = Math.min(1, k * 2.5);
        c.fillStyle = p.c; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.7, p.rot, 0, 7); c.fill();
        c.fillStyle = 'rgba(190,140,100,0.5)'; c.beginPath(); c.ellipse(p.x - p.r * 0.2, p.y - p.r * 0.25, p.r * 0.45, p.r * 0.25, p.rot, 0, 7); c.fill();
      } else if (p.k === 'dust') {
        c.globalAlpha = 0.35 * k;
        const g = c.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
        g.addColorStop(0, 'rgba(196,160,128,1)'); g.addColorStop(1, 'rgba(196,160,128,0)');
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
      } else if (p.k === 'ring' && p.col === 'drum') {
        const u = p.age / p.life;
        c.globalAlpha = 0.45 * (1 - u);
        c.strokeStyle = '#fff0cf'; c.lineWidth = 3 * (1 - u) + 0.5;
        c.beginPath(); c.ellipse(p.x, p.y, p.r * 0.35 + u * 50, p.r + u * 110, 0, 0, 7); c.stroke();
      }
    }
    c.globalAlpha = 1;
  }
  function drawGlowParts(c) {
    c.globalCompositeOperation = 'lighter';
    for (const p of PARTS) {
      const k = 1 - p.age / p.life;
      if (p.k === 'spark') {
        const tw = 0.6 + 0.4 * Math.sin(p.age * 30 + p.x);
        const r = p.r * 3;
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, 'rgba(255,240,190,' + k * tw + ')'); g.addColorStop(0.35, 'rgba(255,190,100,' + 0.5 * k * tw + ')'); g.addColorStop(1, 'rgba(255,160,80,0)');
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
      } else if (p.k === 'ring' && p.col === 'warm') {
        const u = p.age / p.life;
        c.globalAlpha = 0.5 * (1 - u);
        c.strokeStyle = 'rgba(255,210,140,1)'; c.lineWidth = 6 * (1 - u);
        c.beginPath(); c.ellipse(p.x, p.y, 150 + u * 160, 40 + u * 40, 0, 0, 7); c.stroke();
        c.globalAlpha = 1;
      }
    }
    // 息が合っているときの足もとのあたたかい光
    if (G.glow > 0.02) {
      const x0 = T.X0, x1 = LINE[4].x;
      const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 + 120;
      c.save(); c.translate(cx, GY); c.scale(1, 0.12);
      const g = c.createRadialGradient(0, 0, 10, 0, 0, rx);
      const pulse = 0.75 + 0.25 * Math.exp(-((G.songT / BI) % 1) * 4);
      g.addColorStop(0, 'rgba(255,190,110,' + 0.32 * G.glow * pulse + ')'); g.addColorStop(1, 'rgba(255,170,90,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 7); c.fill();
      c.restore();
    }
    c.globalCompositeOperation = 'source-over';
  }

  function render() {
    const v = G.view, t = G.t;
    const light = 0.12 + 0.88 * G.sunUp;
    G.setScreen(ctx);
    ctx.clearRect(0, 0, v.cw, v.ch);
    G.setWorld(ctx, G.shx, G.shy);
    S.drawSky(ctx, t, G.dusk);
    S.drawBack(ctx);
    S.drawCrows(ctx, t);
    T.drawGround(ctx, G.P);
    drawShadows(ctx, G.sunUp);
    T.drawShadow(ctx, G.sunUp);
    // 奥から順に
    const items = [];
    for (const r of S.rows) if (r.plants.length && !r.baked) items.push({ y: r.y, f: () => S.drawRow(ctx, r, t) });
    items.push({ y: GY - 42, f: () => {
      AN.drawDrum(ctx, DRUM, t, light);
      AN.drawStick(ctx, TAN.hand2, TAN.stick2, TAN.sc);
      AN.draw(ctx, TAN, t, light);
    } });
    if (T.state === 'buried') items.push({ y: GY - 0.5, f: () => T.drawBuried(ctx, G.P, light, t) });
    items.push({ y: GY, f: () => {
      LINE.forEach((a, i) => {
        const extra = (i === 0 && T.state === 'buried') ? () => T.drawGripBlades(ctx, a.hand[0], a.hand[1], t) : null;
        AN.draw(ctx, a, t, light, extra);
      });
    } });
    if (T.state !== 'buried') items.push({ y: T.yLand, f: () => T.drawFree(ctx, light, t) });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.f();
    drawParts(ctx);
    S.drawFlies(ctx, t);
    S.drawLight(ctx, t, G.dusk);
    drawGlowParts(ctx);
  }

  // ---------- 入力 ----------
  const drags = {};
  function onDown(e) {
    e.preventDefault();
    A.unlock();
    let ts = e.timeStamp;
    if (!(ts > 0) || Math.abs(ts - performance.now()) > 1000) ts = performance.now();
    const w = G.toWorld(e.clientX, e.clientY);
    onTap(ts, w[0], w[1]);
    if (T.hitTest(w[0], w[1])) { drags[e.pointerId] = { x0: w[0] }; }
    try { G.cv.setPointerCapture(e.pointerId); } catch (er) { /* noop */ }
  }
  function onMove(e) {
    const d = drags[e.pointerId];
    if (!d) return;
    const w = G.toWorld(e.clientX, e.clientY);
    T.drag = U.clamp((w[0] - d.x0) / 260, -0.45, 0.45);
  }
  function onUp(e) { A.unlock(); if (drags[e.pointerId]) { delete drags[e.pointerId]; T.drag = 0; } }
  G.cv.addEventListener('pointerdown', onDown, { passive: false });
  G.cv.addEventListener('pointermove', onMove);
  G.cv.addEventListener('pointerup', onUp);
  G.cv.addEventListener('pointercancel', onUp);
  window.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('touchend', () => A.unlock(), { passive: true });
  document.addEventListener('touchstart', e => { if (e.target === G.cv) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.ctx) { A.ctx.resume(); A.resync(true); } });

  // ---------- 起動 ----------
  S.init();
  G.onResize = () => S.render();
  window.addEventListener('resize', G.resize);
  G.resize();
  let last = performance.now();
  function frame(now) {
    // 遅い端末でも時間がずれないよう、細かく区切って進める
    const all = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    const n = Math.max(1, Math.ceil(all / 0.021));
    const song = (now - G.songStart) / 1000;
    try {
      for (let i = 0; i < n; i++) {
        G.t += all / n;
        G.songT = song - (n - 1 - i) * all / n;
        update(all / n);
      }
      render();
    } catch (e) { if (!G.errShown) { G.errShown = true; console.error(e); } }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 確認用（画面には何も出ない）
  window.__c08 = {
    tapNow(offsetSec) { const ts = performance.now() + (offsetSec || 0) * 1000; onTap(ts, 800, 500); },
    tapOnBeat() { const k = Math.round(((performance.now() - G.songStart) / 1000) / BI); onTap(G.songStart + k * BI * 1000, 800, 500); },
    info() { return { audio: A.ctx ? A.ctx.state : 'none', state: G.state, P: +G.P.toFixed(3), combo: G.combo, t: +G.t.toFixed(2), song: +G.songT.toFixed(2), dusk: +G.dusk.toFixed(2), sunUp: +G.sunUp.toFixed(2), turnip: T.state }; },
    skip(sec) { G.t += sec; },
    positions() { return LINE.map(a => ({ k: a.kind, x: Math.round(a.x), back: a.F.back.map(Math.round), sh: a.F.sh.map(Math.round) })); }
  };
})();
