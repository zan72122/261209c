/* c15 — ゲームの進行（物理・入力・あいての動き・息が合ったときの舞い上がり） */
(function () {
  'use strict';
  const C = window.C15;
  const P = C.P;
  const A = C.audio;
  const TAU = Math.PI * 2;

  const canvas = document.getElementById('c');
  const g = canvas.getContext('2d');

  /* ------------------------------------------------------------------
   *  状態
   * ------------------------------------------------------------------ */
  const S = (C.S = {
    t: 0,
    cool: 0, // 0=むっとした暑さ 1=風が通る
    coolStart: -1,
    transformed: false,
    rally: 0,
    need: 6,
    phase: 'play',
    soarT: 0,
    soar: null,
    lastL: 0,
    lastR: -99,
    played: false,
    breeze: 0,
    gust: 0,
    flash: 0,
    hint: 0,
    demo: false,
    events: [],
    trail: [],
    syncCount: 0,
    firstSyncAt: -1,
  });

  const girl = (C.girl = C.makeChar('girl', -1.36, 3.3, 1));
  const oba = (C.oba = C.makeChar('oba', 1.4, 3.3, -1));
  const chars = [girl, oba];

  const pl = (C.plane = {
    x: -0.74,
    y: 0.036,
    z: 3.3,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    yawT: 0,
    yawRate: 0,
    pitch: 0,
    roll: 0.2,
    rest: true,
    restT: 0,
    side: -1,
    tint: [1, 1, 1],
  });

  const puffs = [];
  C.GLIDE = { g: 1.5, lift: 1.3, cap: 1.45, sink: 2.4, climb: 1.4, drag: 0.4, puff: 2.1, kd: 2.8, vmax: 1.7 };

  const FURIN = [
    { hx: -1.74, hy: RMv('oTop'), hz: 5.95, L1: 0.12, pattern: 0, strip: '#a6d3f0', mark: '#2f7de0', freq: 2349 },
    { hx: -0.87, hy: RMv('oTop'), hz: 5.95, L1: 0.16, pattern: 1, strip: '#f7bcd2', mark: '#d7458c', freq: 2637 },
    { hx: 0.0, hy: RMv('oTop'), hz: 5.95, L1: 0.11, pattern: 2, strip: '#fbe48e', mark: '#ff7a2a', freq: 2960 },
    { hx: 0.87, hy: RMv('oTop'), hz: 5.95, L1: 0.15, pattern: 3, strip: '#bfe6ad', mark: '#3c9a3c', freq: 3520 },
    { hx: 1.74, hy: RMv('oTop'), hz: 5.95, L1: 0.12, pattern: 4, strip: '#dccaf2', mark: '#7b52c9', freq: 3136 },
    { hx: -1.22, hy: 2.4, hz: 5.0, L1: 0.3, pattern: 5, strip: '#ffd2ad', mark: '#e05a2a', freq: 1976 },
    { hx: 1.22, hy: 2.4, hz: 5.0, L1: 0.33, pattern: 0, strip: '#b2e4e2', mark: '#1f8a8a', freq: 2217 },
  ];
  function RMv(k) {
    return C.RM[k];
  }
  FURIN.forEach((f, i) => {
    f.th1 = 0;
    f.v1 = 0;
    f.th2 = 0;
    f.v2 = 0;
    f.tw = (i % 3) * 0.3 - 0.3;
    f.twv = 0;
    f.bend = 0;
    f.glint = 0;
    f.cd = 0;
    f.seed = i * 3.7 + 1;
    f.om1 = Math.sqrt(9.8 / (f.L1 + 0.05));
    f.om2 = Math.sqrt(9.8 / 0.3);
  });
  C.FURIN = FURIN;
  // 少しずつ増えていく順番（真ん中から外へ）
  const RING_ORDER = [2, 1, 3, 0, 4, 5, 6];

  const lamp = (C.lamp = { z: 5.0, a: 0, av: 0, b: 0, bv: 0 });

  const smoke = [];
  let smokeAcc = 0;
  const dust = [];
  (function () {
    const r = C.rng(1717);
    for (let i = 0; i < 90; i++)
      dust.push({
        x: -2.1 + r() * 4.4,
        y: 0.1 + r() * 2.0,
        z: 2.7 + r() * 3.2,
        vx: 0,
        vy: 0,
        vz: 0,
        ph: r() * 100,
        sz: 0.6 + r() * 1.1,
      });
  })();

  /* ------------------------------------------------------------------
   *  画面サイズとレイヤー
   * ------------------------------------------------------------------ */
  const L = {};
  let OUTR = null; // 外レイヤーの設計座標上の範囲

  function resize() {
    const W = window.innerWidth,
      H = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W * H * dpr * dpr > 4.2e6) dpr = Math.sqrt(4.2e6 / (W * H));
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    const core = W >= H ? { x0: 180, x1: 1420, y0: 58, y1: 862 } : { x0: 215, x1: 1385, y0: 58, y1: 862 };
    const scale = Math.min(W / (core.x1 - core.x0), H / (core.y1 - core.y0));
    const ox = W / 2 - ((core.x0 + core.x1) / 2) * scale;
    const oy = H / 2 - ((core.y0 + core.y1) / 2) * scale;
    Object.assign(C.view, {
      scale: scale,
      ox: ox,
      oy: oy,
      dpr: dpr,
      W: W,
      H: H,
      vx0: -ox / scale,
      vy0: -oy / scale,
      vx1: (W - ox) / scale,
      vy1: (H - oy) / scale,
    });
    buildLayers();
  }

  function devRect(x0, y0, x1, y1) {
    const v = C.view;
    const k = v.scale * v.dpr;
    const a = Math.floor(x0 * k + v.ox * v.dpr),
      b = Math.floor(y0 * k + v.oy * v.dpr);
    const c = Math.ceil(x1 * k + v.ox * v.dpr),
      d = Math.ceil(y1 * k + v.oy * v.dpr);
    return { x: a, y: b, w: c - a, h: d - b };
  }

  function buildLayers() {
    const v = C.view;
    const Wp = canvas.width,
      Hp = canvas.height;
    C.envInit();
    // 部屋
    L.room = C.makeCanvas(Wp, Hp);
    const rg = L.room.getContext('2d');
    C.applyView(rg);
    C.drawRoom(rg);
    // 外（開口部のまわりだけ）
    const OP = C.OP;
    OUTR = devRect(OP.x0 - 10, OP.y0 - 36, OP.x1 + 10, OP.y1 + 12);
    for (const key of ['outHot', 'outCool']) {
      L[key] = C.makeCanvas(OUTR.w, OUTR.h);
      const og = L[key].getContext('2d');
      og.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, v.ox * v.dpr - OUTR.x, v.oy * v.dpr - OUTR.y);
      C.drawOutside(og, key === 'outCool');
    }
    // 光（半分の解像度）
    L.lightBase = C.makeCanvas(Wp / 2, Hp / 2);
    const lg = L.lightBase.getContext('2d');
    C.applyView(lg, 0.5);
    C.drawLightBase(lg);
    L.light = C.makeCanvas(Wp / 2, Hp / 2);
  }

  /* ------------------------------------------------------------------
   *  風（うちわが送る空気のかたまり）
   * ------------------------------------------------------------------ */
  const W4 = [0, 0, 0, 0];
  function windAt(x, y, z, out) {
    let wx = 0,
      wy = 0,
      wz = 0,
      cov = 0;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const dx = x - p.x,
        dy = y - p.y,
        dz = (z - p.z) * 0.8;
      const d2 = dx * dx + dy * dy + dz * dz;
      const r2 = p.r * p.r;
      if (d2 > r2 * 6) continue;
      const f = p.str * Math.exp(-d2 / r2);
      wx += p.vx * f;
      wy += p.vy * f;
      wz += p.vz * f;
      cov += f;
    }
    out[0] = wx;
    out[1] = wy;
    out[2] = wz;
    out[3] = cov;
    return out;
  }

  function emitPuff(ch) {
    const fw = C.fanWorld(ch);
    const aimLow = ch.aim < 0.32;
    const lift = 0.3 + Math.min(0.25, S.rally * 0.05) + (aimLow ? 0.55 : 0);
    const sp = C.GLIDE.puff * ch.strokePow;
    puffs.push({
      x: fw.X + ch.dir * 0.07,
      y: C.lerp(fw.Y, ch.aim + 0.03, 0.92),
      z: ch.Z + (Math.random() - 0.5) * 0.05,
      vx: ch.dir * sp,
      vy: lift * ch.strokePow,
      vz: (Math.random() - 0.5) * 0.15,
      r: 0.17,
      s0: 1,
      str: 1,
      age: 0,
      life: 1.15,
      dir: ch.dir,
    });
  }

  function updatePuffs(dt) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        puffs.splice(i, 1);
        continue;
      }
      const k = Math.exp(-1.0 * dt);
      p.vx *= k;
      p.vy *= k;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.r += 0.5 * dt;
      p.str = p.s0 * Math.pow(1 - p.age / p.life, 1.3);
    }
  }

  /* ------------------------------------------------------------------
   *  人の動き
   * ------------------------------------------------------------------ */
  const REST_A = 0.12;

  function startStroke(ch, pow) {
    if (ch.stroke >= 0 && ch.stroke < 0.12) return false;
    ch.strokeFrom = ch.fanA;
    ch.stroke = 0;
    ch.strokePow = pow;
    ch.emitted = 0;
    const dxp = Math.abs(pl.x - ch.X);
    ch.aim = dxp < 2.2 && S.phase === 'play' ? C.clamp(pl.y, 0.04, 1.4) : 0.65;
    ch.selfB = 0;
    A.whoosh(pow, ch.dir > 0 ? -0.45 : 0.45);
    return true;
  }
  C.startStroke = startStroke;

  function updateChar(ch, dt) {
    const t = S.t;
    const cf = C.CFG[ch.kind];
    ch.breath += dt * (1.5 + (ch.kind === 'oba' ? -0.3 : 0));
    // まばたき
    ch.blinkT -= dt;
    if (ch.blinkT < 0) {
      ch.blinkT = 2.4 + Math.random() * 3.6;
      ch.blinkP = 0;
    }
    if (ch.blinkP != null) {
      ch.blinkP += dt;
      ch.blink = Math.sin(C.clamp(ch.blinkP / 0.17, 0, 1) * Math.PI);
      if (ch.blinkP > 0.17) {
        ch.blinkP = null;
        ch.blink = 0;
      }
    }
    // あおぐ動き
    if (ch.stroke >= 0) {
      ch.stroke += dt;
      const T1 = 0.15,
        T2 = 0.5;
      const top = 0.95 + 0.1 * (ch.strokePow - 1);
      if (ch.stroke < T1) {
        const u = ch.stroke / T1;
        ch.fanA = C.lerp(ch.strokeFrom, top, C.easeOut(u));
        ch.push = Math.sin(u * Math.PI * 0.5);
      } else if (ch.stroke < T2) {
        const u = (ch.stroke - T1) / (T2 - T1);
        ch.fanA = C.lerp(top, REST_A, C.easeInOut(u));
        ch.push = 1 - C.easeInOut(u);
      } else {
        ch.stroke = -1;
        ch.fanA = REST_A;
        ch.push = 0;
      }
      const times = [0.02, 0.07, 0.12];
      while (ch.emitted < 3 && ch.stroke >= times[ch.emitted]) {
        emitPuff(ch);
        ch.emitted++;
      }
    } else {
      // 自分をあおぐ（暑いとき・ひまなとき）
      let wantSelf = 0;
      if (ch.kind === 'oba') {
        const busy = S.phase !== 'play' || (pl.x > 0.2 && !pl.rest) || t - S.lastR < 4;
        wantSelf = busy ? 0 : C.noise(t * 0.15 + 3) > 0.35 - 0.25 * (1 - S.cool) ? 1 : 0;
      } else {
        const idle = t - S.lastL;
        wantSelf = idle > 5 && idle < 14 && pl.x > 0.1 && S.cool < 0.5 && C.noise(t * 0.2 + 9) > 0.5 ? 1 : 0;
      }
      ch.selfB += (wantSelf - ch.selfB) * Math.min(1, dt * 2.5);
      ch.selfPh += dt * 8;
      const selfA = -0.2 + 0.3 * Math.sin(ch.selfPh);
      const target = C.lerp(REST_A + 0.04 * Math.sin(t * 1.3 + ch.X), selfA, ch.selfB);
      ch.fanA += (target - ch.fanA) * Math.min(1, dt * 10);
      ch.push *= Math.exp(-dt * 8);
    }
    // ねらう高さ（紙飛行機が低いと手を下げる）
    const near = (pl.x - ch.X) * ch.dir < 1.8 && S.phase === 'play';
    const aimT = ch.stroke >= 0 ? ch.aim : near ? C.clamp(pl.y, 0.04, 1.2) : 0.65;
    const off = C.clamp((aimT - (cf.seat + cf.rest[1] + 0.13)) * 0.45, -0.16, 0.09) * (1 - ch.selfB);
    ch.aimOff += (off - ch.aimOff) * Math.min(1, dt * 7);
    // 残像
    ch.hist.unshift(ch.fanA);
    if (ch.hist.length > 3) ch.hist.length = 3;
    const spd = Math.abs(ch.hist[0] - (ch.hist[2] == null ? ch.hist[0] : ch.hist[2]));
    if (spd < 0.05) ch.hist.length = 0;
    // 視線：紙飛行機を見る
    const hw = C.headWorld(ch);
    const dx = Math.max(0.15, (pl.x - hw.X) * ch.dir + (pl.z - ch.Z) * 0.4);
    const ang = Math.atan2(pl.y - hw.Y, dx);
    const tiltT = C.clamp(ang * 0.55, -0.22, 0.5) + ch.awe * 0.1;
    ch.tilt += (tiltT - ch.tilt) * Math.min(1, dt * 4);
    ch.gaze += (C.clamp(ang, -0.6, 0.8) * 0.8 - ch.gaze) * Math.min(1, dt * 6);
    // 顔に当たる風
    windAt(hw.X, hw.Y, hw.Z, W4);
    const bx = S.breeze * 0.9;
    const toward = -(W4[0] + bx) * ch.dir;
    const fromPartner = -W4[0] * ch.dir;
    ch.bangs += (C.clamp(toward / 1.3, 0, 1) - ch.bangs) * Math.min(1, dt * 6);
    if (fromPartner > 0.35) ch.happyHold = 0.9;
    ch.happyHold = (ch.happyHold || 0) - dt;
    const happyT = ch.happyHold > 0 ? 1 : 0;
    ch.happy += (happyT - ch.happy) * Math.min(1, dt * 6);
    ch.awe *= Math.exp(-dt * 0.7);
    ch.hot += (1 - S.cool - ch.hot) * Math.min(1, dt * 2);
    // おさげ・袖のゆれ
    const pigT = 0.1 + C.clamp(toward * 0.55, -0.35, 1.0) + 0.12 * ch.push;
    ch.pigV += ((pigT - ch.pig) * 28 - ch.pigV * 3.5 + Math.abs(toward) * 6 * C.sn(t * 7 + ch.X, 4)) * dt;
    ch.pig += ch.pigV * dt;
    const slT = -0.25 * ch.push + C.clamp(toward * 0.25, -0.2, 0.4) + 0.05 * Math.sin(t * 1.1 + ch.X);
    ch.sleeveV += ((slT - ch.sleeve) * 30 - ch.sleeveV * 4) * dt;
    ch.sleeve += ch.sleeveV * dt;
  }

  // あいて（おばあちゃん）・デモ中の女の子の自動の動き
  function autoFan(ch, dt, slow) {
    ch.cd = (ch.cd || 0) - dt;
    if (S.phase !== 'play' || ch.cd > 0) return;
    if (ch.stroke >= 0 && ch.stroke < 0.32) return;
    const d = (pl.x - ch.X) * ch.dir;
    const approaching = pl.vx * ch.dir < -0.05;
    // 真ん中で止まったときに両方があおいで打ち消し合わないよう、受け持ちをはっきり分ける
    const mySide = ch.dir > 0 ? pl.x < 0 : pl.x >= 0;
    const reach = slow ? 0.72 : 0.76;
    let go = false;
    if (!pl.rest && approaching && d < reach) go = true;
    else if (mySide && (pl.rest || Math.abs(pl.vx) < 0.12) && pl.restT > (slow ? 1.1 : 0.55) && d < 1.75) go = true;
    if (go) {
      startStroke(ch, slow ? 0.95 : 1.0);
      ch.cd = 0.6;
    }
  }

  /* ------------------------------------------------------------------
   *  紙飛行機
   * ------------------------------------------------------------------ */
  function updatePlane(dt) {
    const t = S.t;
    if (S.phase !== 'sync' && S.trail.length) S.trail.splice(0, 2);
    if (S.phase === 'sync') {
      followSoar(dt);
      return;
    }
    windAt(pl.x, pl.y, pl.z, W4);
    const cov = Math.min(1, W4[3]);
    const Kd = 0.4 + C.GLIDE.kd * cov;
    let ax = Kd * (W4[0] - pl.vx * Math.min(1, cov + 0.25) * (cov > 0.02 ? 1 : 1));
    if (cov < 0.02) ax = -C.GLIDE.drag * pl.vx;
    let ay = Kd * (W4[1] - pl.vy * Math.min(1, cov));
    let az = Kd * (W4[2] - pl.vz) * cov - 2.4 * (pl.z - 3.3) - 1.8 * pl.vz;
    const hs = Math.hypot(pl.vx, pl.vz);
    const lift = C.GLIDE.lift * Math.min(C.GLIDE.cap, hs * hs);
    ay += -C.GLIDE.g + lift;
    ay -= (pl.vy < 0 ? C.GLIDE.sink : C.GLIDE.climb) * pl.vy;
    // 遊んでいる間は天井まで行かない（息が合ったときだけ舞い上がる）
    if (pl.y > 1.0) ay -= (pl.y - 1.0) * 5;
    // ほんの少しの空気のゆらぎ（止まっていても生きているように）
    ay += 0.15 * C.sn(t * 1.7, 11) * (pl.rest ? 0 : 1);
    pl.vx += ax * dt;
    pl.vy += ay * dt;
    pl.vz += az * dt;
    const sp = Math.hypot(pl.vx, pl.vy);
    if (sp > C.GLIDE.vmax) {
      pl.vx *= C.GLIDE.vmax / sp;
      pl.vy *= C.GLIDE.vmax / sp;
    }
    const prevX = pl.x;
    pl.x += pl.vx * dt;
    pl.y += pl.vy * dt;
    pl.z += pl.vz * dt;
    // 人のところで止まる（ふんわり押し返し）
    const lim = 1.02;
    if (pl.x > lim) pl.vx -= (pl.x - lim) * 22 * dt;
    if (pl.x < -lim) pl.vx -= (pl.x + lim) * 22 * dt;
    if (pl.x > 1.1) {
      pl.x = 1.1;
      pl.vx = -Math.abs(pl.vx) * 0.2;
    }
    if (pl.x < -1.1) {
      pl.x = -1.1;
      pl.vx = Math.abs(pl.vx) * 0.2;
    }
    if (pl.y > 2.2) {
      pl.y = 2.2;
      pl.vy = Math.min(0, pl.vy);
    }
    // 床
    if (pl.y <= 0.036) {
      pl.y = 0.036;
      if (pl.vy < 0) {
        if (pl.vy < -0.22) A.paperTap(-pl.vy);
        pl.vy = 0;
      }
      const fr = Math.exp(-7 * dt * (1 - cov));
      pl.vx *= fr;
      pl.vz *= fr;
      pl.rest = true;
    } else pl.rest = pl.y < 0.05 && Math.abs(pl.vy) < 0.05;
    if (pl.rest || Math.hypot(pl.vx, pl.vy) < 0.12) pl.restT += dt;
    else pl.restT = 0;
    // ラリー（真ん中をこえたら1回）
    if (pl.x > 0.12 && pl.side < 0) {
      pl.side = 1;
      if (pl.y > 0.12) onCross();
    } else if (pl.x < -0.12 && pl.side > 0) {
      pl.side = -1;
      if (pl.y > 0.12) onCross();
    }
    orientPlane(dt, prevX);
  }

  function orientPlane(dt) {
    const t = S.t;
    const hs = Math.hypot(pl.vx, pl.vz);
    if (!pl.rest && hs > 0.15) pl.yawT = Math.atan2(-pl.vz, pl.vx);
    let d = C.angDiff(pl.yaw, pl.yawT);
    if (Math.abs(Math.abs(d) - Math.PI) < 0.4) d = Math.abs(d);
    const rate = S.phase === 'sync' ? 9 : 5.5;
    pl.yawRate = C.clamp(d * 7, -rate, rate);
    pl.yaw += pl.yawRate * dt;
    if (pl.yaw > Math.PI) pl.yaw -= TAU;
    if (pl.yaw < -Math.PI) pl.yaw += TAU;
    const pitchT = pl.rest ? 0 : C.clamp(Math.atan2(pl.vy, hs + 0.35) * 0.9, -0.5, 0.7);
    pl.pitch += (pitchT - pl.pitch) * Math.min(1, dt * 6);
    // 翼の上面が見えるよう、少し手前に傾けて飛ぶ
    const show = -0.42 * Math.cos(pl.yaw);
    const rollT = pl.rest
      ? 0.34
      : show + 0.12 * Math.sin(t * 4.7) * Math.min(1, hs) - pl.yawRate * 0.1 + (S.phase === 'sync' ? S.soarBank || 0 : 0);
    pl.roll += (rollT - pl.roll) * Math.min(1, dt * 5);
  }

  /* ------------------------------------------------------------------
   *  ラリーと「息が合った」瞬間
   * ------------------------------------------------------------------ */
  function ringFurin(f, vel, delay) {
    if (delay) {
      S.events.push({ t: S.t + delay, fn: () => ringFurin(f, vel, 0) });
      return;
    }
    if (f.cd > 0) return;
    f.cd = 0.055;
    f.glint = Math.max(f.glint, 0.35 + vel * 0.65);
    A.furin(f.freq, vel, C.clamp(f.hx / 2.2, -0.8, 0.8));
  }

  function onCross() {
    S.rally++;
    if (S.rally >= S.need) {
      startSync();
      return;
    }
    // ひとつずつ風鈴が増えていく
    const n = Math.min(S.rally, 5);
    for (let i = 0; i < n; i++) {
      const f = FURIN[RING_ORDER[i]];
      const kick = 2.2 + 0.25 * i;
      S.events.push({
        t: S.t + i * 0.09,
        fn: () => {
          f.v2 += (i % 2 ? -1 : 1) * kick;
          ringFurin(f, 0.32 + 0.06 * n, 0);
        },
      });
    }
  }

  function circlePt(sp, a) {
    return [sp.c[0] + sp.rx * Math.cos(a), sp.c[1], sp.c[2] + sp.rz * Math.sin(a)];
  }
  function circleTan(sp, a) {
    return [-sp.rx * Math.sin(a) * sp.spin * sp.om, 0, sp.rz * Math.cos(a) * sp.spin * sp.om];
  }
  function hermite(p0, m0, p1, m1, u) {
    const u2 = u * u,
      u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1,
      h10 = u3 - 2 * u2 + u,
      h01 = -2 * u3 + 3 * u2,
      h11 = u3 - u2;
    return [0, 1, 2].map((i) => h00 * p0[i] + h10 * m0[i] + h01 * p1[i] + h11 * m1[i]);
  }

  function startSync() {
    S.phase = 'sync';
    S.soarT = 0;
    S.syncCount++;
    if (S.firstSyncAt < 0) S.firstSyncAt = S.t;
    const left = pl.x < 0;
    const sp = {
      p0: [pl.x, pl.y, pl.z],
      v0: [pl.vx, pl.vy, pl.vz],
      c: [0, 2.08, 5.15],
      rx: 0.92,
      rz: 0.42,
      a0: left ? Math.PI : 0,
      spin: left ? 1 : -1,
      T1: 1.35,
      T2: 2.8,
      T3: 1.9,
    };
    sp.om = TAU / sp.T2;
    sp.end = [-0.5, 0.95, 3.32];
    sp.endV = [-0.55, -0.12, -0.05];
    S.soar = sp;
    // ふたりで「せーの」と大きくあおぐ
    startStroke(girl, 1.25);
    startStroke(oba, 1.25);
    girl.awe = 1;
    oba.awe = 1;
    A.rise();
    // 風鈴がいっせいに鳴る
    const order = FURIN.slice().sort((a, b) => (left ? a.hx - b.hx : b.hx - a.hx));
    order.forEach((f, i) => {
      const t0 = 1.05 + i * 0.075;
      S.events.push({
        t: S.t + t0,
        fn: () => {
          f.v2 += (Math.random() < 0.5 ? -1 : 1) * (4.2 + Math.random() * 1.6);
          f.v1 += (Math.random() - 0.5) * 1.2;
          ringFurin(f, 0.85, 0);
        },
      });
      for (let k = 1; k <= 3; k++) {
        S.events.push({ t: S.t + t0 + k * (0.11 + Math.random() * 0.06), fn: () => ringFurin(f, 0.7 - k * 0.15, 0) });
      }
    });
    S.events.push({
      t: S.t + 1.05,
      fn: () => {
        S.flash = 1;
        S.gust = 1.3;
        if (!S.transformed) {
          S.transformed = true;
          S.coolStart = S.t;
        }
      },
    });
  }

  function followSoar(dt) {
    const sp = S.soar;
    S.soarT += dt;
    const t = S.soarT;
    let pos;
    const T1 = sp.T1,
      T2 = sp.T2,
      T3 = sp.T3;
    if (t < T1) {
      const u = t / T1;
      const m0 = [sp.v0[0] * T1 * 0.6, 2.4, 0.6];
      const m1 = circleTan(sp, sp.a0).map((v) => v * T1);
      pos = hermite(sp.p0, m0, circlePt(sp, sp.a0), m1, C.easeInOut(u) * 0.35 + u * 0.65);
      S.soarBank = 0;
    } else if (t < T1 + T2) {
      const u = (t - T1) / T2;
      const a = sp.a0 + sp.spin * TAU * u;
      pos = circlePt(sp, a);
      pos[1] += 0.06 * Math.sin(u * TAU * 2);
      S.soarBank = -0.5 * sp.spin;
    } else if (t < T1 + T2 + T3) {
      const u = (t - T1 - T2) / T3;
      const m0 = circleTan(sp, sp.a0).map((v) => v * T3 * 0.7);
      const m1 = sp.endV.map((v) => v * T3);
      pos = hermite(circlePt(sp, sp.a0), m0, sp.end, m1, u);
      S.soarBank = -0.3 * sp.spin * (1 - u);
    } else {
      // 終わり：ふつうの遊びにもどる
      S.phase = 'play';
      S.rally = 0;
      S.need = 7;
      pl.vx = sp.endV[0];
      pl.vy = sp.endV[1];
      pl.vz = sp.endV[2];
      pl.side = pl.x < 0 ? -1 : 1;
      return;
    }
    const vx = (pos[0] - pl.x) / dt,
      vy = (pos[1] - pl.y) / dt,
      vz = (pos[2] - pl.z) / dt;
    pl.vx += (vx - pl.vx) * Math.min(1, dt * 20);
    pl.vy += (vy - pl.vy) * Math.min(1, dt * 20);
    pl.vz += (vz - pl.vz) * Math.min(1, dt * 20);
    pl.x = pos[0];
    pl.y = pos[1];
    pl.z = pos[2];
    S.trail.push([pl.x, pl.y, pl.z]);
    if (S.trail.length > 70) S.trail.shift();
    pl.rest = false;
    pl.restT = 0;
    orientPlane(dt);
  }

  /* ------------------------------------------------------------------
   *  風鈴・照明・けむり・ほこり
   * ------------------------------------------------------------------ */
  function updateFurin(dt) {
    const t = S.t;
    for (const f of FURIN) {
      let wind = S.breeze * 1.15 * (0.75 + 0.6 * C.sn(t * 1.9 + f.seed, 2) + 0.25 * C.sn(t * 5.3 + f.seed, 6));
      // 紙飛行機が近くを通ると風がおこる
      const sy = f.hy - f.L1 - 0.25;
      const dx = pl.x - f.hx,
        dy = pl.y - sy,
        dz = pl.z - f.hz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.5) wind += pl.vx * 0.9 * (1 - Math.sqrt(d2) / 0.71);
      const sv = f.v2 * 0.3;
      const a2 = -f.om2 * f.om2 * Math.sin(f.th2) - 1.0 * f.v2 + 11 * (wind - sv) * Math.cos(f.th2);
      const a1 = -f.om1 * f.om1 * Math.sin(f.th1) - 1.6 * f.v1 + 0.15 * f.om1 * f.om1 * (f.th2 - f.th1);
      f.v2 += a2 * dt;
      f.v1 += a1 * dt;
      f.th2 += f.v2 * dt;
      f.th1 += f.v1 * dt;
      // 舌がふちに当たる
      const rel = f.th2 - f.th1;
      const lim = 0.3;
      if (Math.abs(rel) > lim) {
        const sgn = rel > 0 ? 1 : -1;
        const rv = (f.v2 - f.v1) * sgn;
        if (rv > 0) {
          const imp = Math.abs(f.v2 - f.v1);
          if (imp > 0.25) ringFurin(f, C.clamp(imp / 4, 0.08, 0.9), 0);
          f.v2 = f.v1 - (f.v2 - f.v1) * 0.45;
          f.v1 += sgn * imp * 0.1;
        }
        f.th2 = f.th1 + sgn * lim;
      }
      // 短冊のねじれ
      const tf = (Math.abs(wind) + Math.abs(f.v2) * 0.4) * 9 * C.sn(t * 3.1 + f.seed, 2);
      f.twv += (-10 * f.tw - 1.2 * f.twv + tf) * dt;
      f.tw += f.twv * dt;
      f.bend += (C.clamp((wind - f.v2 * 0.3) * 0.22, -0.35, 0.35) - f.bend) * Math.min(1, dt * 6);
      f.glint *= Math.exp(-dt * 2.6);
      f.cd -= dt;
    }
  }

  function updateLamp(dt) {
    let force = S.breeze * 0.25 * (0.6 + 0.4 * C.sn(S.t * 1.3, 8));
    const dx = pl.x,
      dy = pl.y - 2.0,
      dz = pl.z - lamp.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < 0.5) force += pl.vx * 0.9 * (1 - Math.sqrt(d2) / 0.71);
    lamp.av += (-24 * Math.sin(lamp.a) - 0.7 * lamp.av + force * 3) * dt;
    lamp.a += lamp.av * dt;
    lamp.bv += (-30 * Math.sin(lamp.b) - 1.2 * lamp.bv - 6 * lamp.av * 0.4 + force * 4) * dt;
    lamp.b += lamp.bv * dt;
  }

  // 風があるときは煙が早くちぎれて消える
  function smokeLife() {
    return 6.5 - 3.6 * Math.min(1, S.breeze);
  }

  function updateSmoke(dt) {
    smokeAcc += dt;
    const m = C.PIG_MOUTH();
    while (smokeAcc > 0.045) {
      smokeAcc -= 0.045;
      smoke.push({ x: m[0] + 0.012, y: m[1] + 0.02, z: m[2], vx: 0, vy: 0.08, vz: 0, age: 0 });
    }
    const t = S.t;
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.age += dt;
      if (p.age > smokeLife() + 0.5 || p.y > 1.9) {
        smoke.splice(i, 1);
        continue;
      }
      windAt(p.x, p.y, p.z, W4);
      const bz = Math.min(1, S.breeze);
      const curl = (0.03 + 0.05 * Math.min(1, p.age / 2)) * (1 + bz * 2.2);
      // 位置に依存するゆらぎ：ひものように波打ってほどける
      const wob = 0.03 + bz * 0.17 * Math.min(1, p.age / 1.2);
      const tx =
        W4[0] * 0.45 +
        S.breeze * 0.14 +
        curl * C.sn(t * 0.9 + p.age * 1.3 + i * 0.002, 3) +
        wob * 0.6 * C.sn(p.y * 8 + t * 1.1, 9);
      p.stir = Math.min(1, (p.stir || 0) + W4[3] * dt * 3);
      const ty = 0.1 + W4[1] * 0.35 - p.age * 0.006 + wob * C.sn(p.x * 9 - t * 1.6, 5);
      const tz = W4[2] * 0.5 - S.breeze * 0.04;
      p.vx += (tx - p.vx) * Math.min(1, dt * 3.2);
      p.vy += (ty - p.vy) * Math.min(1, dt * 2.2);
      p.vz += (tz - p.vz) * Math.min(1, dt * 2);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
  }

  function updateDust(dt) {
    const t = S.t;
    for (const d of dust) {
      windAt(d.x, d.y, d.z, W4);
      const tx = W4[0] * 0.7 + S.breeze * 0.25 + 0.03 * C.sn(t * 0.3 + d.ph, 1);
      const ty = W4[1] * 0.7 + 0.02 * (1 - S.cool) + 0.03 * C.sn(t * 0.25 + d.ph, 2);
      const tz = 0.02 * C.sn(t * 0.2 + d.ph, 4) - S.breeze * 0.08;
      d.vx += (tx - d.vx) * Math.min(1, dt * 2);
      d.vy += (ty - d.vy) * Math.min(1, dt * 2);
      d.vz += (tz - d.vz) * Math.min(1, dt * 2);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.x > 2.4) d.x -= 4.6;
      if (d.x < -2.2) d.x += 4.6;
      if (d.y > 2.2) d.y -= 2.05;
      if (d.y < 0.1) d.y += 2.0;
      if (d.z > 6) d.z -= 3.2;
      if (d.z < 2.7) d.z += 3.2;
    }
  }

  /* ------------------------------------------------------------------
   *  1ステップ
   * ------------------------------------------------------------------ */
  function step(dt) {
    S.t += dt;
    const t = S.t;
    // 予定のできごと
    for (let i = S.events.length - 1; i >= 0; i--) {
      if (S.events[i].t <= t) {
        const e = S.events[i];
        S.events.splice(i, 1);
        e.fn();
      }
    }
    if (S.coolStart >= 0) S.cool = C.smooth((t - S.coolStart) / 3.2);
    S.breeze = S.cool * (0.32 + 0.45 * C.noise(t * 0.21) + 0.45 * Math.max(0, C.noise(t * 0.57 + 7) - 0.55)) + S.gust;
    S.gust *= Math.exp(-dt * 0.55);
    S.flash *= Math.exp(-dt * 2.2);

    updatePuffs(dt);

    // あいての自動の動き
    const twoPlayer = t - S.lastR < 5;
    if (!twoPlayer || (pl.x > 0.15 && pl.restT > 2.5)) autoFan(oba, dt, false);
    // しばらく触らないと女の子もひとりで遊び出す
    S.demo = t - S.lastL > 16;
    if (S.demo) autoFan(girl, dt, true);

    for (const ch of chars) updateChar(ch, dt);
    updatePlane(dt);
    updateFurin(dt);
    updateLamp(dt);
    updateSmoke(dt);
    updateDust(dt);

    // ヒント
    const idleL = t - S.lastL;
    const need = pl.x < 0.05 && (pl.rest || pl.vx < 0.05) && S.phase === 'play';
    const show = need && idleL > (S.played ? 7 : 2.2);
    S.hint += ((show ? 1 : 0) - S.hint) * Math.min(1, dt * 3);
  }

  /* ------------------------------------------------------------------
   *  描画
   * ------------------------------------------------------------------ */
  function drawOutsideLayers(t) {
    const v = C.view;
    const k = v.scale * v.dpr;
    const R = OUTR;
    if (S.cool > 0.001) g.drawImage(L.outCool, R.x, R.y);
    if (S.cool < 0.999) {
      g.globalAlpha = 1 - S.cool;
      const ys = Math.floor(330 * k + v.oy * v.dpr) - R.y;
      g.drawImage(L.outHot, 0, 0, R.w, ys, R.x, R.y, R.w, ys);
      const step = Math.max(2, Math.round(3 * k));
      for (let y = ys; y < R.h; y += step) {
        const hgt = Math.min(step, R.h - y);
        const dy = y / k;
        const off = (Math.sin(dy * 0.21 + t * 4.1) * 0.8 + Math.sin(dy * 0.53 - t * 6.3) * 0.5) * k * 1.1;
        g.drawImage(L.outHot, 0, y, R.w, hgt, R.x + off, R.y + y, R.w, hgt);
      }
      g.globalAlpha = 1;
    }
  }

  function renderLight(t, leafWind) {
    const lc = L.light.getContext('2d');
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, L.light.width, L.light.height);
    lc.drawImage(L.lightBase, 0, 0);
    C.applyView(lc, 0.5);
    lc.globalCompositeOperation = 'destination-out';
    C.leafShadows(lc, t, leafWind, 1);
    lc.globalCompositeOperation = 'source-over';
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = C.lerp(0.75, 0.58, S.cool);
    g.drawImage(L.light, 0, 0, canvas.width, canvas.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  function drawDust(lo, hi) {
    for (const d of dust) {
      if (d.z < lo || d.z >= hi) continue;
      const sun = C.inSun(d.x, d.y, d.z);
      const p = P(d.x, d.y, d.z);
      const tw = 0.6 + 0.4 * Math.sin(S.t * 2.3 + d.ph);
      const a = (sun > 0 ? 0.55 * sun * tw : 0.1) * (1 - 0.35 * S.cool);
      if (a < 0.03) continue;
      g.fillStyle = 'rgba(255,246,220,' + a + ')';
      g.beginPath();
      g.arc(p.x, p.y, d.sz * (p.s / 300), 0, TAU);
      g.fill();
    }
  }

  function drawSmoke() {
    if (smoke.length < 2) return;
    const life = smokeLife();
    g.lineCap = 'round';
    for (let i = 1; i < smoke.length; i++) {
      const a = smoke[i - 1],
        b = smoke[i];
      const age = b.age;
      const al = Math.min(1, age / 0.4) * Math.max(0, 1 - age / life) * 0.32;
      if (al < 0.01) continue;
      const ddx = a.x - b.x,
        ddy = a.y - b.y,
        ddz = a.z - b.z;
      if (ddx * ddx + ddy * ddy + ddz * ddz > 0.012) continue;
      const pa = P(a.x, a.y, a.z),
        pb = P(b.x, b.y, b.z);
      g.strokeStyle = 'rgba(214,218,226,' + al * (1 - 0.7 * (b.stir || 0)) + ')';
      g.lineWidth = (0.0025 + age * 0.0028) * pb.s;
      g.beginPath();
      g.moveTo(pa.x, pa.y);
      g.lineTo(pb.x, pb.y);
      g.stroke();
    }
  }

  // 舞い上がるときの空気のすじ
  function drawTrail() {
    const tr = S.trail;
    if (tr.length < 3) return;
    g.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const k = i / tr.length;
      const a = P(tr[i - 1][0], tr[i - 1][1], tr[i - 1][2]),
        b = P(tr[i][0], tr[i][1], tr[i][2]);
      g.strokeStyle = 'rgba(255,255,250,' + 0.38 * k * k + ')';
      g.lineWidth = Math.max(1, 0.012 * b.s * k);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
  }

  function drawPuffs() {
    g.lineCap = 'round';
    for (const p of puffs) {
      const a = p.str * 0.22 * Math.min(1, p.age / 0.08);
      if (a < 0.02) continue;
      const c = P(p.x, p.y, p.z);
      const r = p.r * c.s;
      g.strokeStyle = 'rgba(255,255,255,' + a + ')';
      g.lineWidth = Math.max(1, 0.006 * c.s);
      const d = p.dir;
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        const y = c.y + k * r * 0.45;
        g.moveTo(c.x - d * r * 0.7, y + r * 0.08);
        g.quadraticCurveTo(c.x, y - r * 0.12 * (1 + k * 0.3), c.x + d * r * (0.5 - Math.abs(k) * 0.15), y);
        g.stroke();
      }
    }
  }

  function render() {
    const t = S.t;
    const v = C.view;
    const Wp = canvas.width,
      Hp = canvas.height;
    const leafWind = 0.03 + S.breeze * 0.95;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#1e150d';
    g.fillRect(0, 0, Wp, Hp);

    // 外
    drawOutsideLayers(t);
    C.applyView(g);
    C.drawOutsideDynamic(g, t, leafWind, S.cool);
    // 部屋
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(L.room, 0, 0);
    // 日だまり
    renderLight(t, leafWind);
    C.applyView(g);
    g.globalCompositeOperation = 'screen';
    C.drawHaze(g, 1 - 0.45 * S.cool);
    g.globalCompositeOperation = 'source-over';

    // 床の影
    C.drawPlaneShadow(g, pl);
    drawDust(3.6, 99);

    // 奥のもの（風鈴・照明・高く舞った紙飛行機）
    const back = [];
    for (const f of FURIN) back.push({ z: f.hz, fn: () => C.drawFurin(g, f, t) });
    back.push({ z: lamp.z + 0.001, fn: () => C.drawLamp(g, lamp) });
    const planeDeep = pl.z > 3.75;
    if (planeDeep)
      back.push({
        z: pl.z,
        fn: () => {
          drawTrail();
          C.drawPlane(g, pl);
        },
      });
    back.sort((a, b) => b.z - a.z);
    for (const d of back) d.fn();

    // 人
    for (const ch of chars) C.drawZabuton(g, ch);
    C.drawChar(g, oba, t);
    C.drawChar(g, girl, t);
    if (!planeDeep) {
      drawTrail();
      C.drawPlane(g, pl);
    }
    drawDust(0, 3.6);

    // 手前
    drawSmoke();
    C.drawTray(g, t, S.cool);
    C.drawPig(g, t);
    drawPuffs();

    // 色合い（暑い⇄涼しい）
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (S.cool < 1) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = 'rgba(255,214,160,' + 0.3 * (1 - S.cool) + ')';
      g.fillRect(0, 0, Wp, Hp);
      g.globalCompositeOperation = 'screen';
      g.fillStyle = 'rgba(255,238,205,' + 0.09 * (1 - S.cool) + ')';
      g.fillRect(0, 0, Wp, Hp);
    }
    if (S.cool > 0) {
      g.globalCompositeOperation = 'screen';
      g.fillStyle = 'rgba(205,228,255,' + 0.05 * S.cool + ')';
      g.fillRect(0, 0, Wp, Hp);
    }
    if (S.flash > 0.01) {
      g.globalCompositeOperation = 'screen';
      g.fillStyle = 'rgba(255,255,240,' + 0.22 * S.flash + ')';
      g.fillRect(0, 0, Wp, Hp);
    }
    g.globalCompositeOperation = 'source-over';
    // 周辺減光
    const cx = Wp / 2,
      cy = Hp * 0.46;
    const vg = g.createRadialGradient(cx, cy, Math.min(Wp, Hp) * 0.35, cx, cy, Math.hypot(Wp, Hp) * 0.62);
    vg.addColorStop(0, 'rgba(20,12,5,0)');
    vg.addColorStop(1, 'rgba(20,12,5,0.42)');
    g.fillStyle = vg;
    g.fillRect(0, 0, Wp, Hp);

    // ヒント
    if (S.hint > 0.01) {
      C.applyView(g);
      const f = C.fanWorld(girl);
      const p = P(f.X + 0.12, f.Y - 0.16, f.Z);
      C.drawHint(g, p.x, p.y, t, S.hint * 0.9);
    }
  }

  /* ------------------------------------------------------------------
   *  入力（タップ・ドラッグ）
   * ------------------------------------------------------------------ */
  const ptrs = new Map();
  function sideOf(clientX) {
    return clientX < C.view.W / 2 ? 'L' : 'R';
  }
  function onInput(side, pow) {
    A.init();
    const ch = side === 'L' ? girl : oba;
    if (side === 'L') {
      S.lastL = S.t;
      S.played = true;
    } else S.lastR = S.t;
    startStroke(ch, pow);
  }
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* 無視 */
    }
    const side = sideOf(e.clientX);
    ptrs.set(e.pointerId, { side: side, x: e.clientX, y: e.clientY, acc: 0, lastT: performance.now() });
    onInput(side, 1);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    const d = Math.hypot(dx, dy) / C.view.scale;
    p.acc += d;
    p.x = e.clientX;
    p.y = e.clientY;
    const now = performance.now();
    if (p.acc > 55 && now - p.lastT > 170) {
      const spd = p.acc / ((now - p.lastT) / 1000);
      p.acc = 0;
      p.lastT = now;
      const ch = p.side === 'L' ? girl : oba;
      if (p.side === 'L') S.lastL = S.t;
      else S.lastR = S.t;
      startStroke(ch, C.clamp(0.8 + spd / 2500, 0.8, 1.25));
    }
  });
  const endPtr = (e) => {
    ptrs.delete(e.pointerId);
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('lostpointercapture', endPtr);
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (!A.ctx) return;
    if (document.hidden) A.ctx.suspend();
    else A.ctx.resume();
  });

  /* ------------------------------------------------------------------
   *  ループ
   * ------------------------------------------------------------------ */
  window.addEventListener('resize', resize);
  resize();
  let last = performance.now(),
    acc = 0;
  const H = 1 / 120;
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    acc += dt;
    while (acc >= H) {
      step(H);
      acc -= H;
    }
    render();
    A.update(S.t, S.cool, S.breeze);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 自動テスト用（画面には何も出さない）
  C.debug = { step: step, render: render, puffs: puffs };
})();
