'use strict';
// ------------------------------------------------------------
//  プレイヤー：キックボードの女の子
// ------------------------------------------------------------
const Girl = (() => {
  const S = {
    x: 0, y: 0, vx: 0, vy: 0, ground: true,
    kickP: -1, kickApplied: false,
    air: 0, stand: 1, squash: 0, angle: 0, wheelRot: 0, headTilt: 0,
    level: 0, seg: 6.2, glow: 0, ledA: 0,
    lastKick: -9, lastInput: -99, holding: false, holdT: 0, ptrY: 0,
    breathT: 2.5, noteI: 3, taps: 0, held: 0,
    scarf: null, K: null, pose: null, sx: 0, sy: 0,
  };
  const VMAX = 470;
  const KS = Kid.SCALE / 1.22;   // マフラーの太さ・長さの倍率
  const BOX = 196;
  let fig = null, figG = null;

  S.maxAlt = () => 190 + S.level * 36;
  S.speed = () => Math.hypot(S.vx, S.vy);
  S.alt = () => Road.gy(S.x) - S.y;

  function pose() {
    return {
      kick: S.kickP, air: S.air, stand: S.stand, squash: S.squash, breathe: G.T * 1.9,
      headTilt: S.headTilt, wheelRot: S.wheelRot, led: S.ledA, hairBlow: clamp(S.vx / 120, 0, 3),
      variant: { hat: 'helmet', hair: 'pony' },
    };
  }
  // ローカル座標（右向き・接地点原点）→ 世界座標
  function toWorld(lx, ly) {
    const sc = Kid.SCALE, c = Math.cos(S.angle), s = Math.sin(S.angle);
    const x = lx * sc, y = ly * sc;
    return [S.x + x * c - y * s, S.y + x * s + y * c];
  }
  S.toWorld = toWorld;
  S.anchor = function () { const K = S.K; return toWorld(K.neckX - 5.5, K.neckY + 2); };
  S.chest = function () { const K = S.K; return toWorld(K.neckX + 1, K.neckY + 8); };
  S.mouth = function () { const K = S.K; return toWorld(K.hc[0] + 11, K.hc[1] + 4); };

  S.init = function () {
    S.x = 0; S.y = Road.gy(0);
    S.pose = pose();
    S.K = Kid.skeleton(S.pose);
    S.scarf = new Kid.Scarf(18, S.seg * KS);
    const a = S.anchor();
    S.scarf.reset(a[0], a[1]);
  };

  S.fingerY = () => S.ptrY - G.oy + G.camY;

  function nextNote() {
    S.noteI = clamp(S.noteI + [-2, -1, 1, 1, 2][Math.floor(Math.random() * 5)], 0, Sound.SCALE.length - 1);
    return Sound.SCALE[S.noteI];
  }
  S.note = () => Sound.SCALE[S.noteI];

  function groundPush() {
    S.vx = Math.min(S.vx + 120, VMAX);
    S.vy = -(270 + S.level * 14);
    S.ground = false;
    const f = toWorld(S.K.fLeg.fx, S.K.fLeg.fy);
    FX.dust(wsx(f[0]), wsy(Road.gy(f[0])), 5);
    Sound.whoosh(0.8);
    S.scarf.impulse(-40 / 120, -70 / 120);
  }

  S.kick = function () {
    const T = G.T;
    if (T - S.lastKick < 0.12) return;
    S.lastKick = T;
    S.taps++;
    S.kickP = 0;
    S.kickApplied = false;
    if (S.ground) {
      Sound.kick(1);
    } else {
      S.vy = Math.min(S.vy, -(220 + S.level * 12));
      S.vx = Math.min(S.vx + 35, VMAX);
      S.kickApplied = true;
      Sound.whoosh(0.6);
      S.scarf.impulse(-20 / 120, -80 / 120);
    }
    // 小さな「呼びかけ」の音と光
    const a = S.anchor();
    const f = nextNote();
    Sound.bell(f, 0.02, 0.06, clamp(wsx(a[0]) / G.VW * 2 - 1, -1, 1));
    FX.ring(wsx(a[0]), wsy(a[1]), 1, { r1: 70, life: 0.9, w: 2.2, col: [255, 226, 170], a: 0.6 });
    S.glow = Math.max(S.glow, 0.35);
    Companions.onGirlCall();
  };

  // 共鳴による浮き上がりとマフラーの成長
  S.boost = function (grow) {
    if (S.ground) { S.ground = false; S.vy = -200; S.vx = Math.max(S.vx, 80); }
    else S.vy = Math.min(S.vy, -180);
    S.glow = 1;
    S.scarf.wave = 1;
    if (grow && S.level < 5) S.level++;
  };

  S.update = function (dt) {
    const T = G.T;
    if (S.kickP >= 0) {
      S.kickP += dt / 0.48;
      if (!S.kickApplied && S.kickP >= 0.22) { S.kickApplied = true; if (S.ground) groundPush(); }
      if (S.kickP >= 1) S.kickP = -1;
    }
    const holdOn = S.holding && T - S.holdT > 0.18;
    if (S.holding) S.held += dt;
    const maxAlt = S.maxAlt();
    if (S.ground) {
      const sl = Road.slope(S.x);
      const ax = 330 * sl - (16 + S.vx * 0.09);
      S.vx = clamp(S.vx + ax * dt, 0, VMAX);
      if (S.vx < 24 && T - S.lastInput > 1.0 && S.kickP < 0) S.vx *= Math.exp(-dt * 3);
      if (S.vx < 1.5) S.vx = 0;
      S.x += S.vx * dt;
      S.y = Road.gy(S.x);
      S.vy = sl * S.vx;
      if (holdOn && S.fingerY() + 70 < S.y - 30) {
        S.ground = false; S.vy = -150; S.vx = Math.max(S.vx, 90); Sound.whoosh(0.7);
      }
    } else {
      S.vy += (S.vy < 0 ? 520 : 380) * dt;
      let sink = 62 - S.level * 6;
      const gyv = Road.gy(S.x);
      if (holdOn) {
        const ty = clamp(S.fingerY() + 70, gyv - maxAlt, gyv + 60);
        const dy = ty - S.y;
        if (dy < -10) { S.vy = Math.max(S.vy - 900 * dt, -240); sink = 10; }
        else if (dy > 25) sink = 150;
        else { sink = 10; S.vy *= Math.exp(-dt * 3); }
        S.vx = Math.max(S.vx, 140);
      }
      if (S.vy > sink) S.vy = lerp(S.vy, sink, 1 - Math.exp(-dt * 6));
      const alt = gyv - S.y;
      if (alt > maxAlt) S.vy += (alt - maxAlt) * 10 * dt;
      S.vx -= S.vx * 0.04 * dt;
      if (S.vx < 60) S.vx += (60 - S.vx) * dt * 0.8;
      S.x += S.vx * dt;
      S.y += S.vy * dt;
      const g2 = Road.gy(S.x);
      if (S.y >= g2) {
        const impact = S.vy - Road.slope(S.x) * S.vx;
        S.y = g2; S.ground = true;
        if (impact > 30) {
          S.squash = Math.min(1, impact / 220);
          Sound.land(Math.min(1, impact / 180));
          FX.dust(wsx(S.x - 30), wsy(g2), 3);
          FX.dust(wsx(S.x + 30), wsy(g2), 2);
        }
      }
    }
    S.squash *= Math.exp(-dt * 7);
    const gyNow = Road.gy(S.x);
    const airT = S.ground ? 0 : clamp((gyNow - S.y) / 28, 0, 1);
    S.air += (airT - S.air) * (1 - Math.exp(-dt * 8));
    const standT = (S.ground && S.vx < 8 && S.kickP < 0) ? 1 : 0;
    S.stand += (standT - S.stand) * (1 - Math.exp(-dt * (standT ? 4 : 12)));
    const gAng = Math.atan(Road.slope(S.x));
    const aAng = clamp(S.vy / 1000, -0.22, 0.16);
    const tAng = S.ground ? gAng : lerp(gAng, aAng, S.air);
    S.angle += (tAng - S.angle) * (1 - Math.exp(-dt * 6));
    S.wheelRot += S.vx * dt / 7.6;
    S.ledA = clamp(S.vx / 250, 0, 1);
    S.glow *= Math.exp(-dt * 0.8);
    const segT = 6.2 + S.level * 1.5;
    S.seg += (segT - S.seg) * (1 - Math.exp(-dt * 1.2));
    S.scarf.seg = S.seg * KS;
    // 仲間の方を見上げる
    const look = Companions.lookTarget();
    let tilt = 0;
    if (look) {
      const dx = look[0] - S.sx, dy = look[1] - (S.sy - 95);
      if (dx > -30) tilt = clamp(Math.atan2(dy, Math.max(30, dx)) * 0.5, -0.45, 0.15);
    }
    S.headTilt += (tilt - S.headTilt) * (1 - Math.exp(-dt * 3));
    // 白い息
    if (S.speed() < 120) {
      S.breathT -= dt;
      if (S.breathT <= 0) { S.breathT = 3 + Math.random() * 1.5; const m = S.mouth(); FX.breath(wsx(m[0]), wsy(m[1])); }
    }
    S.pose = pose();
    S.K = Kid.skeleton(S.pose);
    S.pose.K = S.K;
    S.sx = wsx(S.x); S.sy = wsy(S.y);
    const a = S.anchor();
    S.scarf.update(dt, a[0], a[1], G.wind - S.vx, -S.vy * 0.5, { gravity: 165, flutter: S.glow * 90, floor: x => Road.gy(x) - 2 });
  };

  // すすきを押し分ける
  S.pushAt = function (sx, sy) {
    const dx = sx - S.sx, dy = sy - S.sy;
    if (Math.abs(dx) > 160 || dy < -40 || dy > 260) return 0;
    return clamp(1 - Math.abs(dx) / 160, 0, 1) * clamp(S.vx / 300, 0, 1);
  };

  S.drawShadow = function (g) {
    const alt = Road.gy(S.x) - S.y;
    const k = clamp(1 - alt / 260, 0, 1);
    if (k <= 0) return;
    const sx = wsx(S.x), sy = wsy(Road.gy(S.x));
    g.save();
    const len = lerp(150, 34, G.N);
    g.translate(sx - len * 0.45 - alt * 0.25 * (1 - G.N), sy + 2);
    g.scale(1, 0.09);
    const r = len * 0.6;
    const sg = g.createRadialGradient(0, 0, 0, 0, 0, r);
    sg.addColorStop(0, css([30, 20, 50], 0.36 * k));
    sg.addColorStop(1, css([30, 20, 50], 0));
    g.fillStyle = sg;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.restore();
  };

  S.drawScarf = function (g) {
    const N = G.N;
    const col = mixc(G.C.scarf, [255, 150, 120], S.glow * 0.4);
    S.scarf.draw(g, wsx, wsy, 9 * KS, css(col), css(G.C.scarfSt), Math.max(S.glow, N * 0.25), [255, 200, 150]);
  };

  S.draw = function (g) {
    const R = G.S * G.dpr;
    const W = Math.ceil(BOX * R);
    if (!fig) { fig = makeCanvas(W, W); figG = fig.getContext('2d'); }
    if (fig.width !== W) { fig.width = W; fig.height = W; }
    figG.setTransform(1, 0, 0, 1, 0, 0);
    figG.clearRect(0, 0, W, W);
    figG.setTransform(R * Kid.SCALE, 0, 0, R * Kid.SCALE, W * 0.5, W * 0.84);
    Kid.draw(figG, S.pose, null);
    // ライティング（夕日は右奥から、夜は街灯）
    figG.setTransform(1, 0, 0, 1, 0, 0);
    figG.globalCompositeOperation = 'source-atop';
    const N = G.N;
    const lg = figG.createLinearGradient(W * 0.25, 0, W * 0.75, 0);
    lg.addColorStop(0, css([60, 40, 100], 0.3 * (1 - N)));
    lg.addColorStop(0.55, css([60, 40, 100], 0));
    lg.addColorStop(1, css([255, 170, 90], 0.3 * (1 - N)));
    figG.fillStyle = lg;
    figG.fillRect(0, 0, W, W);
    if (N > 0) {
      figG.fillStyle = css([22, 28, 74], 0.36 * N);
      figG.fillRect(0, 0, W, W);
      const lamp = Road.lampNear(S.x) * N;
      if (lamp > 0) {
        const rg = figG.createLinearGradient(0, 0, 0, W);
        rg.addColorStop(0, css([255, 214, 150], 0.38 * lamp));
        rg.addColorStop(1, css([255, 214, 150], 0.08 * lamp));
        figG.fillStyle = rg;
        figG.fillRect(0, 0, W, W);
      }
    }
    if (S.glow > 0.05) {
      figG.fillStyle = css([255, 220, 170], 0.1 * S.glow);
      figG.fillRect(0, 0, W, W);
    }
    figG.globalCompositeOperation = 'source-over';
    g.save();
    g.translate(wsx(S.x), wsy(S.y));
    g.rotate(S.angle);
    g.drawImage(fig, -BOX * 0.5, -BOX * 0.84, BOX, BOX);
    g.restore();
    // 光る車輪
    const glowA = S.ledA * (0.25 + 0.75 * N);
    if (glowA > 0.02) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = glowA;
      const sp = GlowSprite([255, 120, 210]);
      for (const wx of [-26, 27]) {
        const p = toWorld(wx, -6.4);
        g.drawImage(sp, wsx(p[0]) - 16, wsy(p[1]) - 16, 32, 32);
      }
      g.restore();
    }
  };

  return S;
})();
