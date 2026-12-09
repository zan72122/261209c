'use strict';
/* 猫（茶トラ）：のぞく・歩く・ちょいちょい・すわる・日なたぼっこ */
(function () {
  const C = window.C13;
  const R = C.R,
    V = C.V;
  const SX = C.SX,
    SY = C.SY;

  const Cat = (C.Cat = {
    x: 0.9, z: 2.9, dir: -1,
    state: 'hidden', st: 0, timer: 6,
    // ポーズ
    sit: 0, crouch: 0, loaf: 1, walkAmt: 0, ph: 0,
    headFront: 0, headTilt: 0, earFlat: 0, blink: 0, blinkT: 3, squint: 0,
    paw: 0, pawPh: 0, tailPh: 0, tailUp: 0, mouth: 0, wiggle: 0,
    path: null, speed: 0.35, visible: false, peekK: 0,
    hide: null, pats: 0, petT: 0, lookBall: 0, played: 0, nextGoal: null,
    windBlown: 0, sunSpot: null, groom: 0, stretch: 0,
  });

  // かくれ場所（side：物かげから横に顔を出す / gap：カーテンの合わせ目から顔を出す）
  const HIDES = {
    sofa: { x: 0.2, z: 2.62, type: 'under' },
    curtain: { x: 3.25, z: 3.16, type: 'gap' },
    plant: { x: 4.92, z: 3.02, peekDir: -1, type: 'side', edge: () => C.SX(4.72 - 0.13, 2.95) },
  };
  Cat.HIDES = HIDES;

  /* ---------- 行動 ---------- */
  Cat.walkTo = function (x, z, speed, next) {
    Cat.path = { x, z };
    Cat.speed = speed || 0.35;
    Cat.state = 'walk';
    Cat.st = 0;
    Cat.nextGoal = next || null;
    Cat.visible = true;
  };

  Cat.goHide = function (name) {
    const h = HIDES[name];
    Cat.hide = name;
    Cat.walkTo(h.x, h.z, 0.4, 'hidden');
  };

  Cat.place = function (name) {
    const h = HIDES[name];
    Cat.hide = name;
    Cat.x = h.x;
    Cat.z = h.z;
    Cat.state = 'hidden';
    Cat.visible = false;
    Cat.peekK = 0;
  };

  Cat.pet = function () {
    if (!Cat.visible || Cat.state === 'curtain' || Cat.state === 'hidden') return false;
    Cat.petT = 1.8;
    Cat.squint = 1;
    C.Audio && C.Audio.purr(true);
    if (Math.random() < 0.5) C.Audio && C.Audio.meow(panOf(), true);
    return true;
  };
  function panOf() {
    return C.clamp((SX(Cat.x, Cat.z) / V.W) * 2 - 1, -1, 1) * 0.8;
  }

  // 画面上で猫に触れたか
  Cat.hit = function (sx, sy) {
    if (!Cat.visible || Cat.state === 'hidden' || Cat.state === 'curtain') return false;
    const s = C.SC(Cat.z);
    const cx = SX(Cat.x, Cat.z),
      cy = SY(0.15, Cat.z);
    return Math.abs(sx - cx) < 0.25 * s && Math.abs(sy - cy) < 0.17 * s;
  };

  Cat.update = function (dt, S) {
    Cat.st += dt;
    const B = C.Ball;
    const G = C.Girl;
    Cat.tailPh += dt * (Cat.state === 'crouch' ? 5 : 1.4);
    Cat.blinkT -= dt;
    if (Cat.blinkT < 0) {
      Cat.blink = 1;
      Cat.blinkT = 2 + Math.random() * 4;
    }
    Cat.blink = Math.max(0, Cat.blink - dt * 6);
    if (Cat.petT > 0) {
      Cat.petT -= dt;
      if (Cat.petT <= 0) C.Audio && C.Audio.purr(false);
    }

    // 鼻息が猫に当たる → 目を細めて耳をふせる
    let blown = 0;
    if (Cat.visible && Math.abs(Cat.z - R.laneZ) < 0.4) {
      const w = C.windAt(Cat.x - Cat.dir * 0.05, 0.12);
      if (w) blown = C.clamp(Math.hypot(w.wx, w.wy) / 1.2, 0, 1);
    }
    Cat.windBlown += (blown - Cat.windBlown) * (1 - Math.exp(-dt / 0.1));

    const ease = (key, target, tau) => {
      Cat[key] += (target - Cat[key]) * (1 - Math.exp(-dt / tau));
    };

    let tSit = 0,
      tCrouch = 0,
      tLoaf = 0,
      tWalk = 0,
      tFront = 0,
      tPaw = 0,
      tEar = Cat.windBlown * 0.9,
      tSquint = Math.max(Cat.windBlown, Cat.petT > 0 ? 1 : 0),
      tTailUp = 0,
      tWig = 0,
      tStretch = 0;

    switch (Cat.state) {
      case 'hidden': {
        Cat.visible = false;
        Cat.peekK = 0;
        tLoaf = 1;
        break;
      }
      case 'peek': {
        // かくれ場所から顔だけ出す
        Cat.visible = true;
        tFront = 1;
        tLoaf = 1;
        {
          const hh = HIDES[Cat.hide];
          Cat.dir = hh && hh.type === 'side' ? hh.peekDir : 1;
        }
        const k = C.smooth(0, 0.6, Cat.st) * (1 - C.smooth(Cat.peekDur - 0.4, Cat.peekDur, Cat.st));
        Cat.peekK = k;
        Cat.headTilt = Math.sin(Cat.st * 1.7) * 0.18;
        if (Cat.st > Cat.peekDur) {
          Cat.peekK = 0;
          if (Cat.afterPeek) {
            const f = Cat.afterPeek;
            Cat.afterPeek = null;
            f();
          } else {
            Cat.state = 'hidden';
            Cat.st = 0;
          }
        }
        break;
      }
      case 'walk': {
        Cat.visible = true;
        Cat.peekK = 0;
        const p = Cat.path;
        const dx = p.x - Cat.x,
          dz = p.z - Cat.z;
        const d = Math.hypot(dx, dz);
        tWalk = 1;
        tTailUp = 0.8;
        if (Math.abs(dx) > 0.02) Cat.dir = dx > 0 ? 1 : -1;
        const sp = Cat.speed * C.smooth(0, 0.3, Cat.st);
        if (d < 0.02) {
          Cat.x = p.x;
          Cat.z = p.z;
          const n = Cat.nextGoal;
          Cat.nextGoal = null;
          Cat.st = 0;
          if (typeof n === 'function') n();
          else if (n === 'hidden') {
            Cat.state = 'hidden';
            Cat.timer = 3 + Math.random() * 4;
          } else Cat.state = n || 'sit';
        } else {
          const step = Math.min(d, sp * dt);
          Cat.x += (dx / d) * step;
          Cat.z += (dz / d) * step;
          const prev = Cat.ph;
          Cat.ph += (step / 0.2) * Math.PI;
          if (Math.floor(prev / Math.PI) !== Math.floor(Cat.ph / Math.PI)) C.Audio && Cat.speed > 0.6 && C.Audio.paw();
        }
        break;
      }
      case 'crouch': {
        // ねらいを定める（おしりふりふり）
        Cat.visible = true;
        tCrouch = 1;
        tWig = 1;
        Cat.dir = B.x > Cat.x ? 1 : -1;
        if (Cat.st > 1.1) {
          Cat.state = 'pat';
          Cat.st = 0;
          Cat.pats = 0;
          Cat.patMax = 2 + Math.floor(Math.random() * 2);
          Cat.pawPh = 0;
          C.Audio && C.Audio.trill(panOf());
        }
        break;
      }
      case 'pat': {
        Cat.visible = true;
        tCrouch = 0.7;
        tSit = 0.3;
        Cat.dir = B.x > Cat.x ? 1 : -1;
        const prev = Cat.pawPh;
        Cat.pawPh += dt / 0.42;
        const u = Cat.pawPh % 1;
        tPaw = 1;
        Cat.pawU = u;
        // ちょん、と触れた瞬間
        if (Math.floor(prev) !== Math.floor(Cat.pawPh) || (prev % 1 < 0.55 && u >= 0.55)) {
          if (u >= 0.55 && prev % 1 < 0.55) {
            const reach = Math.abs(B.x - (Cat.x + Cat.dir * 0.22));
            if (reach < 0.1 && B.state === 'lane') {
              Cat.pats++;
              let vx;
              const last = Cat.pats >= Cat.patMax;
              if (last) {
                // 最後はちょっと強めに。たいていは箱の方へ
                vx = Math.random() < 0.6 ? C.rand(0.25, 0.45) : C.rand(-0.4, -0.2);
              } else vx = Cat.dir * -1 * C.rand(0.05, 0.12) + C.rand(-0.04, 0.04);
              if (B.x > R.box.ramp0 - 0.45) vx = Math.min(vx, 0.1);
              B.kick = [vx, last && Math.random() < 0.5 ? 0.55 : 0.15];
              C.Audio && C.Audio.bounce(0.35, false);
            }
          }
        }
        if (Cat.pawPh >= Cat.patMax + 0.2) {
          Cat.state = 'sit';
          Cat.st = 0;
          Cat.sitDur = 2 + Math.random() * 2;
          Cat.played++;
        }
        break;
      }
      case 'sit': {
        Cat.visible = true;
        tSit = 1;
        tFront = Math.sin(Cat.st * 0.7) > 0.2 ? 1 : 0;
        Cat.lookBall = 1;
        if (Cat.st > (Cat.sitDur || 3)) {
          Cat.st = 0;
          C.catDecide && C.catDecide();
        }
        break;
      }
      case 'loaf': {
        // 日なたでまるくなる
        Cat.visible = true;
        tLoaf = 1;
        tFront = 0.8;
        tSquint = Math.max(tSquint, S.light > 0.5 ? 0.85 : 0.4);
        if (Cat.st > (Cat.loafDur || 8)) {
          Cat.st = 0;
          C.catDecide && C.catDecide();
        }
        break;
      }
      case 'stretch': {
        Cat.visible = true;
        tStretch = Math.sin(C.clamp(Cat.st / 2.2, 0, 1) * Math.PI);
        tCrouch = tStretch * 0.6;
        tFront = 0;
        tSquint = 1;
        Cat.mouth = Math.sin(C.clamp((Cat.st - 0.4) / 1.2, 0, 1) * Math.PI);
        if (Cat.st > 2.4) {
          Cat.st = 0;
          Cat.state = 'sit';
          Cat.sitDur = 2.5;
        }
        break;
      }
      case 'curtain': {
        // カーテンの向こうを走る（大きな変化）
        Cat.visible = true;
        tWalk = 1;
        tTailUp = 1;
        break;
      }
    }
    if (Cat.state !== 'stretch') Cat.mouth = Math.max(0, Cat.mouth - dt * 3);

    ease('sit', tSit, 0.18);
    ease('crouch', tCrouch, 0.15);
    ease('loaf', tLoaf, 0.3);
    ease('walkAmt', tWalk, 0.12);
    ease('headFront', tFront, 0.12);
    ease('paw', tPaw, 0.1);
    ease('earFlat', tEar, 0.1);
    ease('squint', tSquint, 0.2);
    ease('tailUp', tTailUp, 0.3);
    ease('wiggle', tWig, 0.2);
    ease('stretch', tStretch, 0.15);
    if (Cat.state !== 'peek') Cat.headTilt *= 1 - dt * 3;
    if (Cat.state === 'sit' && Cat.headFront < 0.5) Cat.headTilt = Math.sin(Cat.st * 0.9) * 0.08;
  };

  /* ---------- 描画（横向き：右向きが基準、単位メートル、y上向き） ---------- */
  const FUR = [222, 140, 66],
    FUR_D = [176, 96, 40],
    FUR_L = [244, 196, 140],
    WHITE = [246, 238, 226],
    STRIPE = 'rgba(150,70,22,0.55)';

  let sprite = null,
    sctx = null,
    tint = null,
    tctx = null;
  function ensureSprite(w, h) {
    const dpr = V.dpr;
    const W = Math.ceil(w * dpr),
      H = Math.ceil(h * dpr);
    if (!sprite || sprite.width < W || sprite.height < H) {
      sprite = C.canvas(Math.max(W, sprite ? sprite.width : 0), Math.max(H, sprite ? sprite.height : 0));
      sctx = sprite.getContext('2d');
      tint = C.canvas(sprite.width, sprite.height);
      tctx = tint.getContext('2d');
    }
  }

  function blend(a, b, t) {
    return [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t)];
  }

  // 骨格
  function skeleton() {
    const c = Cat;
    let H = [-0.12, 0.165],
      S = [0.1, 0.17],
      Hd = [0.195, 0.235],
      arch = 0.012;
    let rr = [0.062, 0.054, 0.064];
    const mixP = (P, w) => {
      H = blend(H, P.H, w);
      S = blend(S, P.S, w);
      Hd = blend(Hd, P.Hd, w);
      arch = C.lerp(arch, P.arch, w);
      rr = rr.map((v, i) => C.lerp(v, P.rr[i], w));
    };
    if (c.crouch > 0.001) mixP({ H: [-0.115, 0.12], S: [0.085, 0.088], Hd: [0.175, 0.11], arch: 0.018, rr: [0.06, 0.05, 0.058] }, c.crouch);
    if (c.sit > 0.001) mixP({ H: [-0.06, 0.075], S: [0.035, 0.2], Hd: [0.07, 0.295], arch: -0.004, rr: [0.08, 0.062, 0.058] }, c.sit);
    if (c.loaf > 0.001) mixP({ H: [-0.11, 0.075], S: [0.075, 0.078], Hd: [0.135, 0.13], arch: 0.012, rr: [0.07, 0.07, 0.068] }, c.loaf);
    if (c.stretch > 0.001) mixP({ H: [-0.12, 0.17], S: [0.12, 0.07], Hd: [0.23, 0.11], arch: -0.01, rr: [0.06, 0.05, 0.058] }, c.stretch);
    // 呼吸と歩き
    const br = Math.sin(C.S.t * 2.4) * 0.0025;
    const wb = Math.sin(c.ph * 2) * 0.004 * c.walkAmt;
    H = [H[0], H[1] + wb];
    S = [S[0], S[1] + wb];
    Hd = [Hd[0], Hd[1] + wb * 0.5 + br];
    // ふりふり
    if (c.wiggle > 0.01) H = [H[0], H[1] + Math.sin(C.S.t * 16) * 0.008 * c.wiggle];
    return { H, S, Hd, arch, rr, br };
  }

  function bodyPath(ctx, sk, inflate) {
    const { H, S, arch, rr } = sk;
    const mx = (H[0] + S[0]) / 2,
      my = (H[1] + S[1]) / 2;
    let tx = S[0] - H[0],
      ty = S[1] - H[1];
    const tl = Math.hypot(tx, ty);
    tx /= tl;
    ty /= tl;
    const nx = -ty,
      ny = tx;
    const cp = [mx + nx * arch * 2, my + ny * arch * 2];
    const N = 14;
    const top = [],
      bot = [];
    const infl = inflate || 0;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = [
        (1 - u) * (1 - u) * H[0] + 2 * (1 - u) * u * cp[0] + u * u * S[0],
        (1 - u) * (1 - u) * H[1] + 2 * (1 - u) * u * cp[1] + u * u * S[1],
      ];
      const d = [2 * (1 - u) * (cp[0] - H[0]) + 2 * u * (S[0] - cp[0]), 2 * (1 - u) * (cp[1] - H[1]) + 2 * u * (S[1] - cp[1])];
      const dl = Math.hypot(d[0], d[1]);
      const n = [-d[1] / dl, d[0] / dl];
      const r = (u < 0.5 ? C.lerp(rr[0], rr[1], u * 2) : C.lerp(rr[1], rr[2], (u - 0.5) * 2)) + infl;
      const belly = r * (1 + 0.08 * Math.sin(u * Math.PI));
      top.push([p[0] + n[0] * r, p[1] + n[1] * r]);
      bot.push([p[0] - n[0] * belly, p[1] - n[1] * belly]);
    }
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(top[i][0], top[i][1]);
    // 胸の丸み
    const a1 = Math.atan2(top[N][1] - S[1], top[N][0] - S[0]);
    const a2 = Math.atan2(bot[N][1] - S[1], bot[N][0] - S[0]);
    ctx.arc(S[0], S[1], Math.hypot(top[N][0] - S[0], top[N][1] - S[1]), a1, a2, true);
    for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    const b1 = Math.atan2(bot[0][1] - H[1], bot[0][0] - H[0]);
    const b2 = Math.atan2(top[0][1] - H[1], top[0][0] - H[0]);
    ctx.arc(H[0], H[1], Math.hypot(top[0][0] - H[0], top[0][1] - H[1]), b1, b2, true);
    ctx.closePath();
    return { top, bot, cp, n: [nx, ny] };
  }

  function legStroke(ctx, pts, ws, col) {
    C.tubePath(ctx, pts, ws);
    ctx.fillStyle = col;
    ctx.fill();
  }

  function paw(ctx, x, y, col, ang) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x + 0.006, y + 0.008, 0.018, 0.01, ang || 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 前脚：肩から足先へ
  function frontLeg(ctx, sk, far, ph, colLeg, colPaw) {
    const c = Cat;
    const J = [sk.S[0] - 0.005, sk.S[1] - 0.025];
    let P;
    const stride = 0.055 * c.walkAmt;
    const pphase = ph + (far ? Math.PI : 0);
    let px = sk.S[0] + 0.02 + Math.sin(pphase) * stride;
    let py = 0.01 + Math.max(0, Math.cos(pphase)) * 0.03 * c.walkAmt;
    // すわり：前脚はまっすぐ下
    px = C.lerp(px, sk.S[0] + 0.035 + (far ? 0.01 : 0), c.sit);
    // ふせ：前脚はたたむ
    px = C.lerp(px, sk.S[0] + 0.06, c.loaf * 0.9);
    py = C.lerp(py, 0.012, c.loaf);
    // かまえ：前へ
    px = C.lerp(px, sk.S[0] + 0.055 + (far ? 0.02 : 0), c.crouch);
    // のび
    px = C.lerp(px, sk.S[0] + 0.12, c.stretch);
    // ちょいちょい（手前の前脚）
    if (!far && c.paw > 0.01) {
      const u = c.pawU || 0;
      const reachX = sk.S[0] + 0.15;
      let tx, ty;
      if (u < 0.4) {
        const k = Math.sin(((u / 0.4) * Math.PI) / 2);
        tx = C.lerp(sk.S[0] + 0.05, reachX, k);
        ty = 0.012 + 0.09 * k;
      } else if (u < 0.6) {
        const k = (u - 0.4) / 0.2;
        tx = reachX;
        ty = C.lerp(0.1, 0.048, k * k);
      } else {
        const k = (u - 0.6) / 0.4;
        tx = C.lerp(reachX, sk.S[0] + 0.05, k);
        ty = C.lerp(0.048, 0.012, k) + Math.sin(k * Math.PI) * 0.03;
      }
      px = C.lerp(px, tx, c.paw);
      py = C.lerp(py, ty, c.paw);
    }
    P = [px, py];
    if (c.loaf > 0.6) {
      // 香箱座り：前脚は胸の下にかくれる
      return;
    }
    const kn = C.ik(J[0], J[1], P[0], P[1], 0.085, 0.1, 1);
    const pts = [J, [kn.x, kn.y], [kn.px, kn.py]];
    // 太さ
    legStroke(ctx, [J, [(J[0] + kn.x) / 2, (J[1] + kn.y) / 2], [kn.x, kn.y], [(kn.x + kn.px) / 2, (kn.y + kn.py) / 2], [kn.px, kn.py + 0.004]], [0.05, 0.04, 0.03, 0.024, 0.022], colLeg);
    paw(ctx, kn.px, kn.py - 0.004, colPaw, 0);
    void pts;
  }

  function hindLeg(ctx, sk, far, ph, colLeg, colPaw) {
    const c = Cat;
    const J = [sk.H[0] + 0.012, sk.H[1] - 0.015];
    const stride = 0.05 * c.walkAmt;
    const pphase = ph + Math.PI * 0.5 + (far ? Math.PI : 0);
    let px = sk.H[0] - 0.005 + Math.sin(pphase) * stride;
    let py = 0.01 + Math.max(0, Math.cos(pphase)) * 0.025 * c.walkAmt;
    px = C.lerp(px, sk.H[0] + 0.06 + (far ? 0.012 : 0), c.sit);
    px = C.lerp(px, sk.H[0] + 0.05, c.crouch);
    px = C.lerp(px, sk.H[0] - 0.02, c.stretch);
    py = C.lerp(py, 0.012, c.sit);
    // かかと（ホック）
    let hk = [px - 0.038, py + 0.055];
    hk = blend(hk, [px - 0.075, 0.016], Math.max(c.sit, c.crouch * 0.8, c.loaf));
    if (c.loaf > 0.6) return;
    const kn = C.ik(J[0], J[1], hk[0], hk[1], 0.085, 0.085, 1);
    legStroke(ctx, [J, [kn.x, kn.y], [kn.px, kn.py], [px, py + 0.004]], [0.055, 0.035, 0.024, 0.022], colLeg);
    paw(ctx, px, py - 0.004, colPaw, 0);
  }

  function haunch(ctx, sk, col) {
    const c = Cat;
    const rx = C.lerp(0.052, 0.068, Math.max(c.sit, c.loaf)),
      ry = C.lerp(0.062, 0.06, c.sit);
    const hx = sk.H[0] + 0.01 + c.sit * 0.02,
      hy = sk.H[1] - 0.01 - c.sit * 0.01;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(hx, hy, rx, ry, -0.4 + c.sit * 0.5, 0, Math.PI * 2);
    ctx.fill();
    // ももの縞
    ctx.strokeStyle = STRIPE;
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    ctx.arc(hx, hy, rx * 0.7, 2.0, 3.2);
    ctx.stroke();
  }

  function tail(ctx, sk, col) {
    const c = Cat;
    const T = [sk.H[0] - 0.045, sk.H[1] + 0.01];
    const sw = Math.sin(c.tailPh) * 0.035 + (c.state === 'crouch' ? Math.sin(c.tailPh * 2.3) * 0.02 : 0);
    // 立ち
    let p1 = [T[0] - 0.08, T[1] + 0.03],
      p2 = [T[0] - 0.14 + sw * 0.5, T[1] + 0.12],
      p3 = [T[0] - 0.12 + sw, T[1] + 0.22];
    // 歩き：しっぽを立てる
    const up = c.tailUp;
    p1 = blend(p1, [T[0] - 0.05, T[1] + 0.06], up * 0.5);
    p2 = blend(p2, [T[0] - 0.08 + sw * 0.3, T[1] + 0.18], up * 0.5);
    p3 = blend(p3, [T[0] - 0.05 + sw, T[1] + 0.27], up * 0.5);
    // すわり・ふせ：体に巻きつける
    const wrap = Math.max(c.sit, c.loaf);
    if (wrap > 0.01) {
      p1 = blend(p1, [T[0] - 0.03, 0.02], wrap);
      p2 = blend(p2, [T[0] + 0.08, 0.008], wrap);
      p3 = blend(p3, [T[0] + 0.2 + sw * 0.3, 0.02 + Math.max(0, sw) * 0.3], wrap);
    }
    // かまえ：後ろへ低く
    if (c.crouch > 0.01) {
      p1 = blend(p1, [T[0] - 0.08, T[1] - 0.01], c.crouch);
      p2 = blend(p2, [T[0] - 0.17, T[1] - 0.05], c.crouch);
      p3 = blend(p3, [T[0] - 0.27, T[1] - 0.06 + sw], c.crouch);
    }
    const pts = [];
    for (let i = 0; i <= 16; i++) pts.push(C.bez3(T, p1, p2, p3, i / 16));
    const ws = pts.map((_, i) => 0.032 - i * 0.0011);
    C.tubePath(ctx, pts, ws);
    ctx.fillStyle = col;
    ctx.fill();
    // 縞
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = STRIPE;
    for (let i = 3; i < 16; i += 3) {
      const a = pts[i],
        b = pts[i + 1];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(a[0] - Math.cos(ang) * 0.03, a[1] - Math.sin(ang) * 0.03);
      ctx.lineTo(a[0] + Math.cos(ang) * 0.03, a[1] + Math.sin(ang) * 0.03);
      ctx.stroke();
    }
    ctx.restore();
  }

  function eyeShape(ctx, ex, ey, rx, ry, open, pupilW, look) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    const g = ctx.createRadialGradient(ex, ey - ry * 0.2, 0, ex, ey, rx);
    g.addColorStop(0, '#e8d36a');
    g.addColorStop(0.7, '#c9b24a');
    g.addColorStop(1, '#8a7a2a');
    ctx.fillStyle = g;
    ctx.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
    ctx.fillStyle = '#140c06';
    ctx.beginPath();
    ctx.ellipse(ex + look * rx * 0.25, ey, pupilW, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(ex - rx * 0.25, ey + ry * 0.35, rx * 0.22, 0, Math.PI * 2);
    ctx.fill();
    // まぶた
    const closed = 1 - open;
    if (closed > 0.02) {
      ctx.fillStyle = C.col(FUR);
      ctx.fillRect(ex - rx * 1.2, ey + ry - closed * ry * 2.05, rx * 2.4, ry * 2.2);
      ctx.fillStyle = C.col(FUR_L);
      ctx.fillRect(ex - rx * 1.2, ey - ry - 0.01, rx * 2.4, closed * ry * 0.4 + 0.0);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(40,20,8,0.85)';
    ctx.lineWidth = 0.002;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (closed > 0.5) {
      ctx.strokeStyle = 'rgba(40,20,8,0.9)';
      ctx.lineWidth = 0.0025;
      ctx.beginPath();
      const yy = ey + ry - closed * ry * 2;
      ctx.moveTo(ex - rx, yy + 0.001);
      ctx.quadraticCurveTo(ex, yy - 0.003, ex + rx, yy + 0.001);
      ctx.stroke();
    }
  }

  function pupilWidth() {
    // 明るいと細く、暗いとまるく
    const L = C.S.light;
    return C.lerp(0.0085, 0.0022, C.smooth(0.2, 0.9, L));
  }

  function headFront(ctx, S) {
    const c = Cat;
    const open = 1 - Math.max(c.blink, c.squint * 0.75);
    const ef = c.earFlat;
    // 耳
    for (const sgn of [-1, 1]) {
      const bx0 = sgn * 0.052,
        bx1 = sgn * 0.012;
      const tip = [sgn * (0.046 + ef * 0.03), 0.088 - ef * 0.035];
      ctx.fillStyle = C.col(FUR_D);
      ctx.beginPath();
      ctx.moveTo(bx0, 0.018);
      ctx.quadraticCurveTo(sgn * 0.058, 0.06, tip[0], tip[1]);
      ctx.quadraticCurveTo(sgn * 0.026, 0.06, bx1, 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(232,160,150,0.85)';
      ctx.beginPath();
      ctx.moveTo(sgn * 0.044, 0.028);
      ctx.quadraticCurveTo(sgn * 0.05, 0.058, tip[0] * 0.95, tip[1] - 0.01);
      ctx.quadraticCurveTo(sgn * 0.03, 0.055, sgn * 0.022, 0.04);
      ctx.closePath();
      ctx.fill();
      // 耳の毛
      ctx.strokeStyle = 'rgba(255,240,225,0.7)';
      ctx.lineWidth = 0.0015;
      ctx.beginPath();
      ctx.moveTo(sgn * 0.036, 0.032);
      ctx.lineTo(sgn * 0.04, 0.05);
      ctx.moveTo(sgn * 0.03, 0.034);
      ctx.lineTo(sgn * 0.032, 0.054);
      ctx.stroke();
    }
    // 顔
    const g = ctx.createRadialGradient(0, 0.015, 0.005, 0, 0, 0.065);
    g.addColorStop(0, C.col(FUR_L));
    g.addColorStop(0.6, C.col(FUR));
    g.addColorStop(1, C.col(FUR_D));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0.004, 0.054, 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -0.014, 0.06, 0.032, 0, 0, Math.PI * 2);
    ctx.fill();
    // ほおの毛
    ctx.fillStyle = C.col(FUR);
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sgn * 0.05, -0.002);
      ctx.lineTo(sgn * 0.068, -0.02);
      ctx.lineTo(sgn * 0.05, -0.024);
      ctx.lineTo(sgn * 0.06, -0.034);
      ctx.lineTo(sgn * 0.04, -0.034);
      ctx.closePath();
      ctx.fill();
    }
    // おでこの縞（M）
    ctx.strokeStyle = STRIPE;
    ctx.lineWidth = 0.0055;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0.045);
    ctx.lineTo(0, 0.028);
    ctx.moveTo(-0.013, 0.043);
    ctx.lineTo(-0.009, 0.027);
    ctx.moveTo(0.013, 0.043);
    ctx.lineTo(0.009, 0.027);
    ctx.moveTo(-0.045, 0.0);
    ctx.lineTo(-0.035, -0.004);
    ctx.moveTo(0.045, 0.0);
    ctx.lineTo(0.035, -0.004);
    ctx.moveTo(-0.047, -0.012);
    ctx.lineTo(-0.036, -0.014);
    ctx.moveTo(0.047, -0.012);
    ctx.lineTo(0.036, -0.014);
    ctx.stroke();
    // 口元の白
    ctx.fillStyle = C.col(WHITE);
    ctx.beginPath();
    ctx.ellipse(-0.011, -0.022, 0.016, 0.012, 0.2, 0, Math.PI * 2);
    ctx.ellipse(0.011, -0.022, 0.016, 0.012, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -0.034, 0.012, 0.008, 0, 0, Math.PI * 2);
    ctx.fill();
    // 目
    const pw = pupilWidth();
    eyeShape(ctx, -0.021, 0.006, 0.0125, 0.011, open, pw, 0);
    eyeShape(ctx, 0.021, 0.006, 0.0125, 0.011, open, pw, 0);
    // 鼻
    ctx.fillStyle = '#d98b84';
    ctx.beginPath();
    ctx.moveTo(-0.007, -0.009);
    ctx.lineTo(0.007, -0.009);
    ctx.quadraticCurveTo(0.002, -0.015, 0, -0.017);
    ctx.quadraticCurveTo(-0.002, -0.015, -0.007, -0.009);
    ctx.fill();
    // 口
    ctx.strokeStyle = 'rgba(90,50,40,0.8)';
    ctx.lineWidth = 0.0018;
    ctx.beginPath();
    ctx.moveTo(0, -0.017);
    ctx.lineTo(0, -0.022);
    ctx.quadraticCurveTo(-0.005, -0.027, -0.011, -0.024);
    ctx.moveTo(0, -0.022);
    ctx.quadraticCurveTo(0.005, -0.027, 0.011, -0.024);
    ctx.stroke();
    if (c.mouth > 0.05) {
      ctx.fillStyle = '#7a3a3a';
      ctx.beginPath();
      ctx.ellipse(0, -0.028, 0.008, 0.009 * c.mouth, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e08a8a';
      ctx.beginPath();
      ctx.ellipse(0, -0.032, 0.005, 0.004 * c.mouth, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // ひげ
    ctx.strokeStyle = 'rgba(255,252,245,0.85)';
    ctx.lineWidth = 0.0012;
    const wv = Math.sin(S.t * 3) * 0.002 + c.windBlown * 0.01;
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(sgn * 0.018, -0.02 - i * 0.003);
        ctx.quadraticCurveTo(sgn * 0.05, -0.016 - i * 0.006 + wv, sgn * 0.085, -0.012 - i * 0.012 + wv * 2);
        ctx.stroke();
      }
    }
  }

  function headProfile(ctx, S) {
    const c = Cat;
    const open = 1 - Math.max(c.blink, c.squint * 0.75);
    const ef = c.earFlat;
    // 奥の耳
    ctx.fillStyle = C.col(FUR_D, 1);
    ctx.beginPath();
    ctx.moveTo(-0.032, 0.026);
    ctx.lineTo(-0.036 - ef * 0.03, 0.082 - ef * 0.035);
    ctx.lineTo(-0.008, 0.036);
    ctx.closePath();
    ctx.fill();
    // 頭
    const g = ctx.createRadialGradient(0.0, 0.015, 0.005, 0, 0, 0.06);
    g.addColorStop(0, C.col(FUR_L));
    g.addColorStop(0.6, C.col(FUR));
    g.addColorStop(1, C.col(FUR_D));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0.004, 0.05, 0.043, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0.004, -0.016, 0.044, 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
    // マズル
    ctx.fillStyle = C.col(WHITE);
    ctx.beginPath();
    ctx.ellipse(0.04, -0.017, 0.022, 0.015, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0.03, -0.031, 0.014, 0.008, 0, 0, Math.PI * 2);
    ctx.fill();
    // 鼻
    ctx.fillStyle = '#d98b84';
    ctx.beginPath();
    ctx.moveTo(0.054, -0.002);
    ctx.lineTo(0.063, -0.004);
    ctx.lineTo(0.06, -0.011);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,40,0.75)';
    ctx.lineWidth = 0.0016;
    ctx.beginPath();
    ctx.moveTo(0.058, -0.012);
    ctx.quadraticCurveTo(0.05, -0.024, 0.038, -0.023);
    ctx.stroke();
    if (c.mouth > 0.05) {
      ctx.fillStyle = '#7a3a3a';
      ctx.beginPath();
      ctx.moveTo(0.056, -0.018);
      ctx.lineTo(0.03, -0.024);
      ctx.lineTo(0.05, -0.024 - 0.012 * c.mouth);
      ctx.closePath();
      ctx.fill();
    }
    // 手前の耳
    const tip = [-0.006 - ef * 0.04, 0.088 - ef * 0.04];
    ctx.fillStyle = C.col(FUR_D);
    ctx.beginPath();
    ctx.moveTo(-0.028, 0.03);
    ctx.quadraticCurveTo(-0.022, 0.07, tip[0], tip[1]);
    ctx.quadraticCurveTo(0.008, 0.066, 0.016, 0.038);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(232,160,150,0.8)';
    ctx.beginPath();
    ctx.moveTo(-0.016, 0.036);
    ctx.quadraticCurveTo(-0.012, 0.066, tip[0] + 0.002, tip[1] - 0.012);
    ctx.quadraticCurveTo(0.004, 0.062, 0.008, 0.04);
    ctx.closePath();
    ctx.fill();
    // 縞
    ctx.strokeStyle = STRIPE;
    ctx.lineWidth = 0.0055;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.01, 0.042);
    ctx.lineTo(0.0, 0.03);
    ctx.moveTo(-0.022, 0.04);
    ctx.lineTo(-0.014, 0.026);
    ctx.moveTo(-0.034, 0.03);
    ctx.lineTo(-0.024, 0.02);
    ctx.moveTo(-0.01, -0.006);
    ctx.lineTo(0.008, -0.002);
    ctx.stroke();
    // 目
    eyeShape(ctx, 0.028, 0.008, 0.009, 0.0095, open, pupilWidth() * 0.8, 0.6);
    // ひげ
    ctx.strokeStyle = 'rgba(255,252,245,0.85)';
    ctx.lineWidth = 0.0012;
    const wv = Math.sin(S.t * 3) * 0.002 - c.windBlown * 0.012;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0.045, -0.016 - i * 0.003);
      ctx.quadraticCurveTo(0.075, -0.012 - i * 0.006 + wv, 0.105 + wv, -0.008 - i * 0.012 + wv * 2);
      ctx.stroke();
    }
  }

  function drawCatLocal(ctx, S) {
    const c = Cat;
    const sk = skeleton();
    const ph = c.ph;
    const farLeg = C.col(C.mulc(FUR, 0.78)),
      farPaw = C.col(C.mulc(WHITE, 0.8));
    // 奥の脚
    if (c.loaf < 0.6) {
      hindLeg(ctx, sk, true, ph, farLeg, farPaw);
      frontLeg(ctx, sk, true, ph, farLeg, farPaw);
    }
    // しっぽ（体のうしろ）
    if (Math.max(c.sit, c.loaf) < 0.5) tail(ctx, sk, C.col(FUR));
    // 首
    const neck = [sk.S, [(sk.S[0] + sk.Hd[0]) / 2, (sk.S[1] + sk.Hd[1]) / 2 - 0.005], [sk.Hd[0] - 0.01, sk.Hd[1] - 0.01]];
    legStroke(ctx, neck, [0.11, 0.085, 0.07], C.col(FUR));
    // 胴
    const bp = bodyPath(ctx, sk, 0);
    const bg = ctx.createLinearGradient(0, sk.S[1] + 0.07, 0, Math.min(sk.H[1], sk.S[1]) - 0.08);
    bg.addColorStop(0, C.col(FUR_D));
    bg.addColorStop(0.45, C.col(FUR));
    bg.addColorStop(1, C.col(FUR_L));
    ctx.fillStyle = bg;
    ctx.fill();
    // 胴の縞
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = STRIPE;
    ctx.lineCap = 'round';
    const { H, S: Sh } = sk;
    for (let i = 0; i < 6; i++) {
      const u = 0.12 + i * 0.14;
      const px = C.lerp(H[0], Sh[0], u),
        py = C.lerp(H[1], Sh[1], u) + bp.n[1] * 0.01;
      ctx.lineWidth = 0.011;
      ctx.beginPath();
      ctx.moveTo(px + bp.n[0] * 0.08, py + bp.n[1] * 0.08);
      ctx.quadraticCurveTo(px + bp.n[0] * 0.02 - 0.012, py + bp.n[1] * 0.02, px - bp.n[0] * 0.03 - 0.02, py - bp.n[1] * 0.03);
      ctx.stroke();
    }
    // 背中のこい線
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.moveTo(bp.top[1][0], bp.top[1][1]);
    for (let i = 2; i < bp.top.length - 1; i++) ctx.lineTo(bp.top[i][0], bp.top[i][1]);
    ctx.stroke();
    ctx.restore();
    // 胸の白
    ctx.fillStyle = C.col(WHITE);
    ctx.beginPath();
    ctx.ellipse(sk.S[0] + 0.035 - c.sit * 0.005, sk.S[1] - 0.025 + c.sit * 0.01, 0.03, 0.04 + c.sit * 0.02, 0.3 - c.sit * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // 後ろ脚のもも
    haunch(ctx, sk, C.col(FUR));
    // 手前の脚
    if (c.loaf < 0.6) {
      hindLeg(ctx, sk, false, ph, C.col(FUR), C.col(WHITE));
      frontLeg(ctx, sk, false, ph, C.col(FUR), C.col(WHITE));
    } else {
      // 香箱：前足先だけちょこんと
      paw(ctx, sk.S[0] + 0.06, 0.01, C.col(WHITE), 0);
    }
    if (Math.max(c.sit, c.loaf) >= 0.5) tail(ctx, sk, C.col(FUR));
    // 頭
    ctx.save();
    ctx.translate(sk.Hd[0], sk.Hd[1]);
    ctx.rotate(c.headTilt + (c.lookDown || 0));
    if (c.headFront > 0.5) headFront(ctx, S);
    else headProfile(ctx, S);
    ctx.restore();
  }

  // 猫をスプライトへ描いて返す（光の色をのせる）
  function renderSprite(S, s) {
    const c = Cat;
    const wM = 1.0,
      hM = 0.62;
    const w = wM * s,
      h = hM * s;
    ensureSprite(w, h);
    const dpr = V.dpr;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, Math.ceil(w * dpr) + 2, Math.ceil(h * dpr) + 2);
    const ox = w * 0.5,
      oy = h * 0.9;
    sctx.setTransform(dpr * s * c.dir, 0, 0, -dpr * s, dpr * ox, dpr * oy);
    drawCatLocal(sctx, S);
    // 光
    const lit = C.sunLit(c.x, 0.15, c.z);
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.globalCompositeOperation = 'source-atop';
    if (lit > 0.01) {
      const g = sctx.createLinearGradient(0, 0, 0, h * dpr);
      g.addColorStop(0, `rgba(255,214,140,${0.45 * lit})`);
      g.addColorStop(1, `rgba(255,190,110,${0.15 * lit})`);
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, w * dpr, h * dpr);
    }
    sctx.globalCompositeOperation = 'source-over';
    return { w, h, ox, oy };
  }

  Cat.draw = function (ctx, S) {
    const c = Cat;
    if (!c.visible) return;
    const s = C.SC(c.z);
    const ax = SX(c.x, c.z),
      ay = SY(0, c.z);
    if (ax < -0.6 * s || ax > V.W + 0.6 * s) return;
    // 床の影
    if (c.state !== 'peek') {
      const rg = ctx.createRadialGradient(ax, ay, 0, ax, ay, 0.2 * s);
      rg.addColorStop(0, 'rgba(25,15,8,0.38)');
      rg.addColorStop(1, 'rgba(25,15,8,0)');
      ctx.save();
      ctx.translate(ax, ay);
      ctx.scale(1, 0.18);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 0.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const sp = renderSprite(S, s);
    if (c.state === 'peek') {
      const h = HIDES[c.hide];
      const sk = skeleton();
      const W = Math.ceil(sp.w * V.dpr),
        Hh = Math.ceil(sp.h * V.dpr);
      ctx.save();
      if (h.type === 'under') {
        ctx.restore();
        return; // ソファの描画の中で描く
      }
      if (h.type === 'gap') {
        // カーテンの合わせ目から、顔だけ
        const zz = 3.06;
        const s2 = C.SC(zz);
        const hx = SX(3.25, zz),
          hy = SY(0.125, zz);
        const k = c.peekK;
        ctx.globalAlpha = C.clamp(k * 1.5, 0, 1);
        const sc = (0.75 + 0.25 * k) * (s2 / s);
        ctx.beginPath();
        ctx.rect(hx - 0.075 * s2, 0, 0.15 * s2, SY(0.07, zz));
        ctx.clip();
        ctx.translate(hx, hy + (1 - k) * 0.03 * s2);
        ctx.scale(sc, sc);
        const lx = -sk.Hd[0] * s * c.dir,
          ly = sk.Hd[1] * s;
        ctx.drawImage(sprite, 0, 0, W, Hh, lx - sp.ox, ly - sp.oy, W / V.dpr, Hh / V.dpr);
        ctx.restore();
        // 顔のまわりの布の合わせ目
        ctx.save();
        ctx.globalAlpha = C.clamp(k * 1.5, 0, 1);
        ctx.strokeStyle = 'rgba(40,48,66,0.55)';
        ctx.lineWidth = 0.008 * s2;
        for (const sg of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(hx + sg * 0.01 * s2, SY(0.3, zz));
          ctx.quadraticCurveTo(hx + sg * 0.075 * s2, hy, hx + sg * 0.012 * s2, SY(0.0, zz));
          ctx.stroke();
        }
        ctx.restore();
        return;
      }
      c.dir = h.peekDir;
      const edgeX = h.edge();
      const headScreen = edgeX + h.peekDir * (c.peekK * 0.075 - 0.035) * s;
      const ax2 = headScreen - h.peekDir * sk.Hd[0] * s;
      ctx.beginPath();
      if (h.peekDir > 0) ctx.rect(edgeX, 0, V.W, V.H);
      else ctx.rect(0, 0, edgeX, V.H);
      ctx.clip();
      ctx.drawImage(sprite, 0, 0, W, Hh, ax2 - sp.ox, ay - sp.oy, W / V.dpr, Hh / V.dpr);
      ctx.restore();
      return;
    }
    ctx.drawImage(sprite, 0, 0, Math.ceil(sp.w * V.dpr), Math.ceil(sp.h * V.dpr), ax - sp.ox, ay - sp.oy, Math.ceil(sp.w * V.dpr) / V.dpr, Math.ceil(sp.h * V.dpr) / V.dpr);
  };

  // ソファの下の暗がりから顔を出す（目が光る）
  C.Room.underSofa = function (ctx) {
    const c = Cat;
    if (!(c.state === 'peek' && c.hide === 'sofa') || c.peekK <= 0.01) return;
    const S = C.S;
    const k = c.peekK;
    const zz = C.lerp(2.75, 2.42, k);
    const s = C.SC(zz);
    c.dir = 1;
    const sp = renderSprite(S, s);
    const sk = skeleton();
    const hx = SX(0.2, zz),
      hy = SY(0.058, zz);
    const W = Math.ceil(sp.w * V.dpr),
      Hh = Math.ceil(sp.h * V.dpr);
    ctx.save();
    // ソファの台座の下だけ
    ctx.beginPath();
    ctx.rect(0, SY(0.13, 2.38), V.W, V.H);
    ctx.clip();
    ctx.globalAlpha = C.clamp(k * 1.4, 0, 1);
    ctx.translate(hx, hy);
    const lx = -sk.Hd[0] * s,
      ly = sk.Hd[1] * s;
    ctx.drawImage(sprite, 0, 0, W, Hh, lx - sp.ox, ly - sp.oy, W / V.dpr, Hh / V.dpr);
    // 暗がりのかげ（奥ほど暗い）
    ctx.globalAlpha = 0.55 * (1 - k * 0.6);
    ctx.fillStyle = '#0c0806';
    ctx.fillRect(-0.12 * s, -0.12 * s, 0.24 * s, 0.24 * s);
    // 目の光
    ctx.globalAlpha = C.clamp(k * 1.4, 0, 1) * (1 - Math.max(c.blink, c.squint));
    ctx.globalCompositeOperation = 'lighter';
    for (const sg of [-1, 1]) {
      const ex = sg * 0.021 * s,
        ey = -0.006 * s;
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 0.014 * s);
      g.addColorStop(0, 'rgba(230,240,140,0.55)');
      g.addColorStop(1, 'rgba(230,240,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, 0.014 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // カーテンの向こうの猫の影（布に映る）
  Cat.drawSilhouette = function (ctx, S, alpha) {
    const c = Cat;
    const s = C.SC(c.z);
    const ax = SX(c.x, c.z),
      ay = SY(0, c.z);
    const sp = renderSprite(S, s);
    const W = Math.ceil(sp.w * V.dpr),
      H = Math.ceil(sp.h * V.dpr);
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, W + 2, H + 2);
    tctx.globalCompositeOperation = 'source-over';
    tctx.drawImage(sprite, 0, 0);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = 'rgb(30,30,45)';
    tctx.fillRect(0, 0, W, H);
    tctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(tint, 0, 0, W, H, ax - sp.ox, ay - sp.oy, W / V.dpr, H / V.dpr);
    ctx.restore();
  };

  Cat.shadows = function (S, out) {
    const c = Cat;
    if (!c.visible || S.light <= 0 || c.state === 'peek' || c.state === 'curtain' || c.z > 3.0) return;
    const pts = [];
    const hgt = 0.22 - Math.max(c.sit * -0.05, c.loaf * 0.08, c.crouch * 0.08);
    const hs = c.sit > 0.5 ? 0.3 : hgt;
    [
      [-0.17, 0],
      [-0.17, hgt * 0.9],
      [0.0, hs],
      [0.15, hs + 0.05],
      [0.24, hgt * 0.7],
      [0.2, 0],
    ].forEach(([lx, ly]) => {
      for (const dz of [-0.06, 0.06]) {
        const f = C.shadowFloor(c.x + lx * c.dir, ly, c.z + dz);
        pts.push(C.P(f[0], 0, Math.max(0.3, f[1])));
      }
    });
    out.push({ a: 0.65, pts: C.hull(pts) });
  };
})();
