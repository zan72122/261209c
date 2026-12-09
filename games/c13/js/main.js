'use strict';
/* 進行・入力・カメラ・猫の気まぐれ・大きな変化・描画のまとめ */
(function () {
  const C = window.C13;
  const R = C.R,
    V = C.V;
  const A = C.Audio,
    Room = C.Room,
    B = C.Ball,
    G = C.Girl,
    Cat = C.Cat,
    Box = C.Box;

  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  let lcv = C.canvas(4, 4),
    lctx = lcv.getContext('2d');
  let rcv = C.canvas(4, 4),
    rctx = rcv.getContext('2d');

  const CLOSED_L = 3.24,
    CLOSED_R = 3.26,
    OPEN_L = 2.62,
    OPEN_R = 4.18;

  const S = (C.S = {
    t: 0,
    light: 0,
    sunI: 1,
    curtain: { l: CLOSED_L, r: CLOSED_R },
    drapeSway: 0,
    drapeSwayV: 0,
    changed: false,
    change: null,
    phase: 'play',
    phaseT: 0,
    delivered: 0,
    lastInputT: -999,
    longPresses: 0,
    flash: 0,
    hintA: 0,
    hintT: 0,
    birdT: 5,
    camOv: null,
    lastPlayT: -99,
    paused: false,
  });

  /* ---------- 画面サイズ ---------- */
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth,
      H = window.innerHeight;
    V.dpr = dpr;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    C.layout(W, H);
    lcv = C.canvas(Math.ceil(W / 2), Math.ceil(H / 2));
    lctx = lcv.getContext('2d');
    rcv = C.canvas(Math.ceil(W / 5), Math.ceil(H / 5));
    rctx = rcv.getContext('2d');
  }
  window.addEventListener('resize', resize);

  /* ---------- 入力（タップ・長押し・ドラッグ） ---------- */
  const blowing = new Set();
  function pos(e) {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    A.init();
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    const [x, y] = pos(e);
    S.lastInputT = S.t;
    if (Cat.hit(x, y)) {
      Cat.pet();
      return;
    }
    // カーテンをさわると、ゆれる
    if (!S.changed) {
      const z = R.drapeZ;
      if (x > C.SX(2.22, z) && x < C.SX(4.58, z) && y < C.SY(0, z)) {
        S.drapeSwayV += 2.5;
        C.Audio.whoosh();
      }
    }
    blowing.add(e.pointerId);
    G.press();
  });
  const up = (e) => {
    if (blowing.has(e.pointerId)) {
      blowing.delete(e.pointerId);
      if (blowing.size === 0) {
        if (G.holdT > 0.5) S.longPresses++;
        G.release();
      }
    }
    S.lastInputT = S.t;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('lostpointercapture', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
    },
    { passive: false }
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      blowing.clear();
      G.release();
    }
  });

  /* ---------- 猫の気まぐれ ---------- */
  function ballPlayable() {
    return S.phase === 'play' && B.state === 'lane' && B.x < R.box.ramp0 - 0.55 && B.x > -0.25 && !(S.change && S.change.active);
  }
  function catPeek(name) {
    Cat.place(name);
    Cat.state = 'peek';
    Cat.st = 0;
    Cat.peekDur = 2.0 + Math.random() * 1.2;
    Cat.visible = true;
    if (Math.random() < 0.6) Cat.meowAt = S.t + 0.6;
    Cat.afterPeek = () => {
      const h = Cat.HIDES[name];
      Cat.x = h.x;
      Cat.z = h.z;
      if (ballPlayable() && S.t - S.lastPlayT > 7) catPlay();
      else if (S.light > 0.5) catSun();
      else {
        Cat.state = 'hidden';
        Cat.visible = false;
        Cat.place(name);
        Cat.timer = 5 + Math.random() * 5;
      }
    };
  }
  function catPlay() {
    S.lastPlayT = S.t;
    Cat.chase = true;
    Cat.chaseT = 0;
    Cat.walkTo(B.x + 0.24, R.laneZ + 0.045, 0.45, () => {
      Cat.chase = false;
      if (B.state === 'lane' && B.x < R.box.ramp0 - 0.4 && S.phase === 'play') {
        Cat.state = 'crouch';
        Cat.st = 0;
      } else {
        Cat.state = 'sit';
        Cat.st = 0;
        Cat.sitDur = 1.5;
      }
    });
  }
  function catSun() {
    const spots = [
      [3.0, 2.2],
      [3.75, 1.95],
      [2.7, 2.45],
    ];
    const sp = spots[Math.floor(Math.random() * spots.length)];
    Cat.walkTo(sp[0], sp[1], 0.33, () => {
      Cat.st = 0;
      if (Math.random() < 0.4) {
        Cat.state = 'stretch';
      } else {
        Cat.state = 'loaf';
        Cat.loafDur = 8 + Math.random() * 7;
      }
    });
  }
  function catHide() {
    const names = S.changed ? ['sofa', 'plant'] : ['sofa', 'plant', 'curtain'];
    const n = names[Math.floor(Math.random() * names.length)];
    const h = Cat.HIDES[n];
    Cat.walkTo(h.out[0], h.out[1], 0.38, () => {
      Cat.walkTo(h.x, h.z, 0.3, () => {
        Cat.place(n);
        Cat.timer = 5 + Math.random() * 6;
      });
    });
  }
  C.catDecide = function () {
    if (S.change && S.change.active) return;
    if (ballPlayable() && S.t - S.lastPlayT > 6 && Math.random() < 0.7) catPlay();
    else if (S.light > 0.5 && Math.random() < 0.75) catSun();
    else catHide();
  };
  // 猫のかくれ場所の出入り口
  Cat.HIDES.sofa.out = [0.25, 2.3];
  Cat.HIDES.plant.out = [4.45, 2.7];
  Cat.HIDES.curtain.out = [3.25, 2.9];

  function catBrain(dt) {
    if (Cat.meowAt && S.t >= Cat.meowAt) {
      Cat.meowAt = 0;
      A.meow(C.clamp((C.SX(Cat.x, Cat.z) / V.W) * 2 - 1, -1, 1) * 0.7, true);
    }
    if (S.change && S.change.active) return;
    // 玉を追いかける
    if (Cat.chase && Cat.state === 'walk') {
      Cat.chaseT += dt;
      Cat.path.x = B.x + 0.24;
      if (Cat.chaseT > 9 || B.state !== 'lane' || B.x > R.box.ramp0 - 0.4) {
        Cat.chase = false;
        Cat.path.x = Cat.x + 0.1;
        Cat.path.z = Math.max(Cat.z, 1.3);
        Cat.nextGoal = 'sit';
        Cat.sitDur = 1.5;
      }
    }
    if (Cat.state === 'hidden') {
      Cat.timer -= dt;
      if (Cat.timer <= 0) {
        // 見える場所からのぞく
        let name = Cat.hide || 'sofa';
        const vis = (n) => {
          const h = Cat.HIDES[n];
          const sx = C.SX(h.x, h.z);
          return sx > V.W * 0.1 && sx < V.W * 0.9;
        };
        const cands = ['sofa', 'plant', 'curtain'].filter((n) => (n !== 'curtain' || !S.changed) && vis(n));
        if (cands.length) name = cands[Math.floor(Math.random() * cands.length)];
        else if (ballPlayable()) {
          // 画面外から歩いてくる
          Cat.x = B.x + (Math.random() < 0.5 ? 1.0 : 0.9);
          Cat.z = 2.6;
          Cat.visible = true;
          catPlay();
          return;
        }
        catPeek(name);
      }
    }
    // 鼻息をあびて逃げる
    if ((Cat.state === 'sit' || Cat.state === 'crouch') && Cat.windBlown > 0.55) {
      Cat.blownT = (Cat.blownT || 0) + dt;
      if (Cat.blownT > 0.45) {
        Cat.blownT = 0;
        A.meow(0, true);
        Cat.walkTo(Math.min(Cat.x + 0.45, R.box.ramp0 - 0.05), Cat.z + 0.4, 0.8, 'sit');
        Cat.sitDur = 2;
      }
    } else Cat.blownT = 0;
    // 遊んでいる最中に玉が遠くへ行ったら
    if (Cat.state === 'crouch' && Math.abs(B.x + 0.22 - Cat.x) > 0.06) {
      // じりじり寄る
      Cat.x += C.clamp(B.x + 0.22 - Cat.x, -0.15, 0.15) * dt * 2;
      if (Math.abs(B.x + 0.22 - Cat.x) > 0.35 || B.state !== 'lane') {
        Cat.state = 'sit';
        Cat.st = 0;
        Cat.sitDur = 1.5;
      }
    }
  }

  /* ---------- 大きな変化：カーテンが開いて日差しがあふれる ---------- */
  function startChange() {
    if (S.changed) return;
    S.changed = true;
    const ch = (S.change = { active: true, t: 0, step: 'toCurtain', total: 0 });
    const goRun = () => {
      Cat.x = 3.25;
      Cat.z = 3.16;
      Cat.state = 'curtain';
      Cat.visible = true;
      Cat.dir = -1;
      ch.step = 'runL';
      ch.t = 0;
      A.curtain(1.0);
      A.meow(0.2, false);
    };
    ch.goRun = goRun;
    if (Cat.state === 'hidden' && Cat.hide === 'curtain') {
      goRun();
      return;
    }
    if (!Cat.visible || Cat.state === 'hidden' || Cat.state === 'peek') {
      const h = Cat.HIDES[Cat.hide || 'sofa'];
      Cat.x = h.out[0];
      Cat.z = h.out[1];
    }
    Cat.visible = true;
    A.trill(0);
    Cat.walkTo(3.25, 2.95, 1.1, () => Cat.walkTo(3.25, 3.16, 0.8, goRun));
  }

  function updateChange(dt) {
    const ch = S.change;
    if (!ch) return;
    ch.t += dt;
    ch.total += dt;
    const tgt = C.clamp((B.state === 'lane' ? B.x : 3.4) * 0.45 + 3.3 * 0.55, 1.2, 3.6);
    if (ch.active) S.camOv = { x: tgt, zoom: 0.76 };
    const runPh = (speed) => {
      Cat.ph += ((speed * dt) / 0.2) * Math.PI;
    };
    switch (ch.step) {
      case 'toCurtain':
        if (ch.t > 4.5) ch.goRun();
        break;
      case 'runL': {
        const u = C.clamp(ch.t / 0.95, 0, 1);
        const e = C.ease(u);
        Cat.x = C.lerp(3.25, 2.42, e);
        Cat.dir = -1;
        runPh(1.2);
        S.curtain.l = C.lerp(CLOSED_L, OPEN_L, C.ease(C.clamp(u * 1.1, 0, 1)));
        S.drapeSwayV += dt * 6;
        if (u >= 1) {
          ch.step = 'runR';
          ch.t = 0;
          A.curtain(1.3);
        }
        break;
      }
      case 'runR': {
        const u = C.clamp(ch.t / 1.35, 0, 1);
        const e = C.ease(u);
        Cat.x = C.lerp(2.42, 4.38, e);
        Cat.dir = 1;
        runPh(1.6);
        S.curtain.r = Math.max(S.curtain.r, C.clamp(C.lerp(CLOSED_R, OPEN_R, C.smooth(3.05, 4.3, Cat.x)), CLOSED_R, OPEN_R));
        S.drapeSwayV += dt * 6;
        if (u >= 1) {
          S.curtain.r = OPEN_R;
          ch.step = 'out';
          ch.t = 0;
          Cat.state = 'walk';
          Cat.walkTo(3.78, 1.95, 0.42, () => {
            Cat.state = 'stretch';
            Cat.st = 0;
            ch.step = 'settle';
            ch.t = 0;
          });
        }
        break;
      }
      case 'out':
        if (ch.t > 6) {
          Cat.x = 3.78;
          Cat.z = 1.95;
          Cat.state = 'stretch';
          Cat.st = 0;
          ch.step = 'settle';
          ch.t = 0;
        }
        break;
      case 'settle':
        if (ch.t > 2.6 && ch.active) {
          ch.active = false;
          S.camOv = null;
          Cat.state = 'loaf';
          Cat.st = 0;
          Cat.loafDur = 6;
        }
        break;
    }
  }

  function updateLight(dt) {
    const o = ((CLOSED_L - S.curtain.l) / (CLOSED_L - OPEN_L) + (S.curtain.r - CLOSED_R) / (OPEN_R - CLOSED_R)) / 2;
    const prev = S.light;
    S.light = C.smooth(0, 1, o);
    if (prev < 0.3 && S.light >= 0.3) {
      A.sunSwell();
      S.flash = 1;
    }
    S.flash = Math.max(0, S.flash - dt * 0.7);
    if (S.changed) S.sunI = 0.86 + 0.14 * C.noise(S.t * 0.08 + 3);
    // カーテンのゆれ（ばね）
    S.drapeSwayV += (-S.drapeSway * 9 - S.drapeSwayV * 2.2) * dt;
    S.drapeSway += S.drapeSwayV * dt;
    if (S.light > 0.5) {
      S.birdT -= dt;
      if (S.birdT <= 0) {
        A.birds();
        S.birdT = 3 + Math.random() * 7;
      }
    }
  }

  /* ---------- 玉が箱に入った ---------- */
  C.onDelivered = function (b) {
    S.delivered++;
    G.happy();
    A.chime(S.delivered);
    Box.wobV += 3;
    if (S.delivered % 4 === 0) b.orange = true;
    S.phase = 'celebrate';
    S.phaseT = 0;
    if (!S.changed) S.pendingChange = S.t + 0.7;
    else if (Cat.visible && Cat.state !== 'walk') {
      Cat.headFront = 1;
      if (Math.random() < 0.5) A.trill(0.3);
    }
  };

  function updatePhase(dt) {
    S.phaseT += dt;
    switch (S.phase) {
      case 'celebrate':
        if (S.phaseT > 2.2 && !(S.change && S.change.active)) {
          S.phase = 'return';
          S.phaseT = 0;
          G.targetOverride = R.startX - 0.155;
        }
        break;
      case 'return':
        if (Math.abs(G.x - G.targetOverride) < 0.03 || S.phaseT > 6) {
          S.phase = 'spawn';
          S.phaseT = 0;
          B.reset(R.startX);
          B.state = 'spawn';
          B.spawnT = 0;
          A.bounce(0.5, false);
        }
        break;
      case 'spawn':
        B.spawnT += dt;
        if (Math.floor((B.spawnT - dt) / 0.3) !== Math.floor(B.spawnT / 0.3) && B.spawnT < 0.9) A.bounce(0.4 - B.spawnT * 0.3, false);
        if (B.spawnT > 0.9) {
          B.state = 'lane';
          G.targetOverride = null;
          S.phase = 'play';
          S.phaseT = 0;
        }
        break;
    }
  }

  /* ---------- カメラ ---------- */
  function updateCamera(dt) {
    let tx, tz;
    if (S.camOv) {
      tx = S.camOv.x;
      tz = S.camOv.zoom;
    } else if (S.phase === 'return') {
      tx = G.x - 0.05; // 進む先を見せて、女の子を画面に残す
      tz = 1;
    } else if (S.phase === 'spawn') {
      tx = G.x + 0.27;
      tz = 1;
    } else {
      const bx = B.state === 'lane' ? B.x : (R.box.x0 + R.box.x1) / 2 - 0.1;
      tx = Math.min(Math.max(bx + 0.1, G.x + 0.26), G.x + 0.4);
      tz = 1;
    }
    tx = C.clamp(tx, -0.4, 3.8);
    const k = 1 - Math.exp(-dt * (S.camOv ? 1.6 : S.phase === 'return' ? 3.2 : 2.4));
    V.camX += (tx - V.camX) * k;
    V.zoom += (tz - V.zoom) * (1 - Math.exp(-dt * 1.5));
    C.applyZoom();
    V.bobY = Math.sin(S.t * 0.9) * 0.6;
  }

  /* ---------- 更新 ---------- */
  function update(dt) {
    S.t += dt;
    updatePhase(dt);
    updateChange(dt);
    updateLight(dt);
    G.update(dt, S, B.state === 'lane' || B.state === 'spawn' ? B.x : R.box.ramp0, true);
    G.lookY = C.clamp((B.y - 0.03) * 20, -1, 1);
    // 物理は細かく
    const n = Math.ceil(dt / (1 / 240));
    for (let i = 0; i < n; i++) B.step(dt / n, S);
    A.roll(B.state === 'lane' && B.onGround ? Math.abs(B.vx) : 0, B.onRug(B.x));
    Box.update(dt);
    Cat.update(dt, S);
    catBrain(dt);
    Room.updateMotes(dt, S, C.windAt);
    updateCamera(dt);
    if (S.pendingChange && S.t >= S.pendingChange) {
      S.pendingChange = 0;
      startChange();
    }
    // 大きな変化は、どんなに遅くとも開始から50秒で
    if (!S.changed && S.t > 48) startChange();
    // ヒント
    const idle = S.t - S.lastInputT;
    const wantHint = (S.longPresses === 0 && S.t > 2.5 && idle > 2.5) || (idle > 14 && S.phase === 'play' && !(S.change && S.change.active));
    S.hintA += ((wantHint ? 1 : 0) - S.hintA) * (1 - Math.exp(-dt / 0.35));
    if (wantHint) S.hintT += dt;
    else if (S.hintA < 0.02) S.hintT = 0;
  }

  /* ---------- 描画 ---------- */
  function render() {
    const dpr = V.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    Room.drawWalls(ctx, S);
    Room.drawFloor(ctx);
    Room.drawFloorSheen(ctx, S);
    // 床の光だまり
    const shadows = [];
    B.shadows(S, shadows);
    Box.shadows(S, shadows);
    G.shadows(S, shadows);
    Cat.shadows(S, shadows);
    if (Room.renderLight(lctx, lcv.width, lcv.height, S, shadows)) {
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.9 * S.light;
      ctx.drawImage(lcv, 0, 0, lcv.width, lcv.height, 0, 0, V.W, V.H);
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.42 * S.light;
      ctx.drawImage(lcv, 0, 0, lcv.width, lcv.height, 0, 0, V.W, V.H);
      ctx.restore();
    }
    Room.drawSliver(ctx, S);
    Room.drawSideWalls(ctx);
    Box.drawContact(ctx);

    // 奥から順に
    const list = [
      { z: R.sofa.z0, d: () => Room.drawSofa(ctx, S) },
      { z: 2.96, d: () => Room.drawMonstera(ctx, S) },
      { z: 2.95, d: () => Room.drawSnakePlant(ctx, S) },
      { z: 2.98, d: () => Room.drawLamp(ctx) },
      {
        z: R.drapeZ,
        d: () =>
          Room.drawDrapes(ctx, S, (c2, xa, xb) => {
            if (Cat.visible && Cat.z > R.drapeZ && Cat.x > xa - 0.35 && Cat.x < xb + 0.35 && Cat.state !== 'peek') Cat.drawSilhouette(c2, S, 0.4);
          }),
      },
      { z: R.table.z1 - 0.06, d: () => Room.drawTableBack(ctx) },
      { z: R.table.z0, d: () => Room.drawTableFront(ctx, S) },
      { z: 1.5, d: () => Room.drawBlocks(ctx, S) },
      { z: 1.34, d: () => Room.drawBasket(ctx, S, 5) },
      { z: R.box.z1 + 0.01, d: () => Box.drawBack(ctx, S) },
      { z: 1.001, d: () => Box.drawBalls(ctx, S) },
      { z: 1.0, d: () => B.draw(ctx, S) },
      { z: R.box.z0, d: () => Box.drawFront(ctx, S) },
      { z: R.girlZ, d: () => G.draw(ctx, S) },
    ];
    let cz = Cat.z;
    if (Cat.state === 'pat' || Cat.state === 'crouch') cz = 0.995;
    if (Cat.state === 'peek' && Cat.hide === 'curtain') cz = 3.0;
    list.push({ z: cz, d: () => Cat.draw(ctx, S) });
    list.sort((a, b) => b.z - a.z);
    for (const o of list) o.d();

    G.drawBreath(ctx, S);
    if (S.light > 0.003) {
      // 光の筋は低解像度に描いて、やわらかく広げる
      rctx.setTransform(1, 0, 0, 1, 0, 0);
      rctx.clearRect(0, 0, rcv.width, rcv.height);
      rctx.setTransform(rcv.width / V.W, 0, 0, rcv.height / V.H, 0, 0);
      Room.drawRays(rctx, S);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(rcv, 0, 0, rcv.width, rcv.height, 0, 0, V.W, V.H);
      ctx.restore();
    }
    Room.drawMotes(ctx, S);
    Room.drawForeground(ctx, S);

    // 色調：カーテンが閉じた朝の青っぽい薄暗さ → 日差しのあたたかさ
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const dim = C.mixc([142, 152, 186], [255, 250, 242], S.light);
    ctx.fillStyle = C.col(dim);
    ctx.fillRect(0, 0, V.W, V.H);
    // 周辺減光
    const vg = ctx.createRadialGradient(V.W / 2, V.H * 0.55, Math.min(V.W, V.H) * 0.35, V.W / 2, V.H * 0.55, Math.max(V.W, V.H) * 0.8);
    vg.addColorStop(0, 'rgb(255,255,255)');
    vg.addColorStop(1, C.col(C.mixc([150, 145, 150], [205, 195, 185], S.light)));
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, V.W, V.H);
    ctx.restore();
    // 窓からのにじむ光
    if (S.light > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const wx = C.SX((S.curtain.l + S.curtain.r) / 2, R.wallZ),
        wy = C.SY(0.4, R.wallZ);
      const rg = ctx.createRadialGradient(wx, wy, 10, wx, wy, V.W * 0.6);
      rg.addColorStop(0, `rgba(255,236,200,${0.28 * S.light * S.sunI})`);
      rg.addColorStop(1, 'rgba(255,236,200,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, V.W, V.H);
      ctx.restore();
    }
    if (S.flash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,240,215,${0.35 * Math.pow(S.flash, 1.5)})`;
      ctx.fillRect(0, 0, V.W, V.H);
      ctx.restore();
    }
    drawHint(ctx);
  }

  /* ---------- ヒント（文字なし：指が長押しする絵） ---------- */
  function drawHint(ctx) {
    if (S.hintA < 0.02) return;
    const t = S.hintT % 2.8;
    const z = R.girlZ;
    const ax = C.SX(G.x + 0.09, z),
      ay = C.SY(0.0, z) + 0.04 * C.SC(z);
    const sc = Math.min(V.W, V.H) / 600;
    let a = S.hintA,
      off = 0,
      press = 0;
    if (t < 0.4) {
      off = (1 - C.easeOut(t / 0.4)) * 40;
      a *= t / 0.4;
    } else if (t < 1.9) press = 1;
    else if (t < 2.3) {
      off = C.easeOut((t - 1.9) / 0.4) * 20;
      a *= 1 - (t - 1.9) / 0.4;
    } else a = 0;
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    // 押しているあいだの波紋
    if (press) {
      const pt = t - 0.4;
      for (let i = 0; i < 3; i++) {
        const u = ((pt + i * 0.5) % 1.5) / 1.5;
        ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - u)})`;
        ctx.lineWidth = 3 * sc;
        ctx.beginPath();
        ctx.arc(ax, ay, (10 + u * 50) * sc, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 長押しの輪
      const k = C.clamp(pt / 1.3, 0, 1);
      ctx.strokeStyle = 'rgba(255,220,120,0.95)';
      ctx.lineWidth = 5 * sc;
      ctx.beginPath();
      ctx.arc(ax, ay, 22 * sc, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      ctx.stroke();
    }
    // 手
    ctx.translate(ax + off * sc, ay + off * sc + (press ? 3 * sc : 0));
    ctx.scale(sc * (press ? 0.95 : 1), sc * (press ? 0.95 : 1));
    ctx.rotate(-0.45);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = 'rgba(120,100,80,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    // 人さし指
    ctx.moveTo(-8, 4);
    ctx.lineTo(-8, 52);
    ctx.lineTo(8, 52);
    ctx.lineTo(8, 4);
    ctx.arc(0, 4, 8, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // にぎった指と手のひら
    ctx.beginPath();
    ctx.roundRect(-10, 40, 46, 50, 14);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.roundRect(8, 44, 14, 20, 7);
    ctx.roundRect(20, 48, 14, 20, 7);
    ctx.stroke();
    // 親指
    ctx.beginPath();
    ctx.ellipse(-14, 66, 9, 16, 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fffaf2';
    ctx.fill();
    ctx.stroke();
    // 爪
    ctx.strokeStyle = 'rgba(200,170,150,0.7)';
    ctx.beginPath();
    ctx.arc(0, 6, 4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- ループ ---------- */
  let last = 0;
  function frame(now) {
    if (!S.paused) {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      update(dt);
      render();
    }
    last = now;
    requestAnimationFrame(frame);
  }

  function boot() {
    resize();
    C.Tex.build();
    Room.initMotes();
    B.reset(R.startX);
    V.camX = B.x + 0.26;
    Cat.place('sofa');
    Cat.timer = 6.5;
    requestAnimationFrame(frame);
  }
  boot();

  // 検証用（スクリーンショット撮影に使う）
  window.__c13 = {
    S, B, G, Cat, Box, V,
    startChange,
    press: () => G.press(),
    release: () => G.release(),
    advance(sec, holding) {
      const steps = Math.round(sec * 60);
      for (let i = 0; i < steps; i++) {
        if (holding !== undefined) {
          if (holding && !G.holding) G.press();
          if (!holding && G.holding) G.release();
        }
        update(1 / 60);
      }
      render();
    },
    pause(p) {
      S.paused = p;
    },
    render,
    catPlay,
    catPeek,
  };
})();
