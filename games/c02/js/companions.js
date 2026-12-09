'use strict';
// ------------------------------------------------------------
//  遠くを滑空する仲間の影。近づくと布が共鳴して光の輪が広がる
// ------------------------------------------------------------
const Companions = (() => {
  const list = [];
  const COLORS = [[255, 206, 72], [104, 204, 246], [140, 218, 120], [250, 146, 210], [255, 168, 80], [190, 160, 255]];
  const VARIANTS = [
    { hat: 'knit', hair: 'bob' }, { hat: 'helmet', hair: 'twin' }, { hat: 'cap', hair: 'bob' },
    { hat: 'knit', hair: 'pony' }, { hat: 'helmet', hair: 'bob' }, { hat: 'cap', hair: 'twin' },
  ];
  let count = 0, nextSpawn = 4;

  function skyAt(sy) {
    const C = G.C;
    const t = clamp((sy - (G.oy - 120)) / 500, 0, 1);
    return t < 0.6 ? mixc(C.skyMid, C.skyLow, t / 0.6) : mixc(C.skyLow, C.skyHor, (t - 0.6) / 0.4);
  }

  class Comp {
    constructor(first) {
      this.id = count++;
      this.first = first;
      this.color = COLORS[this.id % COLORS.length];
      this.variant = VARIANTS[this.id % VARIANTS.length];
      const sc = Sound.SCALE;
      this.note = [sc[0], sc[2], sc[4], sc[1], sc[3], sc[5]][this.id % 6] * (this.id % 2 ? 1 : 0.5);
      this.size = 0.88 + hash1(this.id * 7.1 + 3) * 0.2;
      this.seed = hash1(this.id * 3.7) * 10;
      this.z = 1;
      this.phase = 'far';
      this.pt = 0; this.age = 0;
      this.dur = { far: first ? 2.5 : 4, approach: first ? 19 : 11 + Math.random() * 5, together: first ? 46 : 28 + Math.random() * 14, leave: 14 };
      this.sx = G.VW * (0.6 + Math.random() * 0.25);
      this.sy = G.oy + 140 + Math.random() * 70;
      this.svx = (Math.random() < 0.5 ? -1 : 1) * 10; this.svy = 0;
      this.alpha = 0; this.glow = 0.3; this.face = this.svx < 0 ? -1 : 1; this.tilt = 0;
      this.kickP = -1; this.kickQ = -1; this.wheelRot = 0;
      this.nextCall = first ? 1.0 : 2.5; this.resCool = 0; this.respondT = -1; this.grew = false;
      this.slot = 0; this.leaveDir = Math.random() < 0.5 ? -1 : 1; this.z0 = 0.1;
      this.scarf = new Kid.Scarf(15, 6.2);
      this.updateDerived();
      this.K = Kid.skeleton(this.pose());
      const a = this.anchor();
      this.scarf.seg = 6.2 * this.k / 1.22;
      this.scarf.reset(a[0], a[1]);
    }
    updateDerived() {
      this.p = lerp(1, 0.12, this.z);
      this.pv = lerp(1, 0.18, this.z);
      this.sc = lerp(1, 0.32, this.z) * this.size;
      this.k = this.sc * Kid.SCALE;
    }
    pose() {
      return { kick: this.kickP, air: 1, stand: 0, squash: 0, breathe: G.T * 2, headTilt: 0, wheelRot: this.wheelRot, led: 1, variant: this.variant, seed: this.seed, hairBlow: 1.5, scarfCol: null };
    }
    local(lx, ly) {
      const k = this.k, c = Math.cos(this.tilt), s = Math.sin(this.tilt);
      const X = lx * k * this.face, Y = ly * k;
      return [this.sx + X * c - Y * s, this.sy + X * s + Y * c];
    }
    anchor() { return this.local(this.K.neckX - 5.5, this.K.neckY + 2); }
    chest() { return this.local(this.K.neckX + 1, this.K.neckY + 8); }

    nearTarget() {
      const sp = clamp(Girl.vx / 220, 0, 1);
      const a = this.age, s = this.seed;
      let ox, oy;
      if (this.slot === 0) {
        ox = lerp(Math.cos(a * 0.5 + s) * 170, 165 + Math.sin(a * 0.7) * 30, sp);
        oy = lerp(-190 + Math.sin(a * 1.0 + s) * 26, -175 + Math.sin(a * 1.3) * 18, sp);
      } else {
        ox = lerp(Math.cos(a * 0.42 + s + 2.6) * 210, -150 + Math.sin(a * 0.6) * 30, sp);
        oy = lerp(-275 + Math.sin(a * 0.9 + s) * 26, -255 + Math.sin(a * 1.1) * 20, sp);
      }
      const tx = clamp(Girl.sx + ox, 60, G.VW - 60);
      const ty = clamp(Girl.sy + oy, 70 + 150 * this.sc, Math.max(70 + 150 * this.sc, Girl.sy - 60));
      return [tx, ty];
    }
    wanderTarget() {
      const a = this.age, s = this.seed;
      return [G.VW * (0.58 + 0.24 * Math.cos(a * 0.2 + s)), G.oy + 175 + 50 * Math.sin(a * 0.37 + s)];
    }

    update(dt) {
      this.age += dt; this.pt += dt;
      // カメラ移動による視差
      const ddx = -G.camDX * this.p, ddy = -G.camDY * this.pv;
      this.sx += ddx; this.sy += ddy;
      this.scarf.shift(ddx, ddy);
      let tgt, k1, k2;
      const D = this.dur;
      if (this.phase === 'far') {
        this.z = 1; tgt = this.wanderTarget(); k1 = 0.5; k2 = 1.2;
        this.alpha = Math.min(1, this.alpha + dt / 2.5);
        if (this.pt > D.far) { this.phase = 'approach'; this.pt = 0; }
      } else if (this.phase === 'approach') {
        const u = clamp(this.pt / D.approach, 0, 1);
        this.z = lerp(1, 0.1, smooth(u));
        const w = this.wanderTarget(), n = this.nearTarget();
        const b = Math.pow(smooth(u), 1.3);
        tgt = [lerp(w[0], n[0], b), lerp(w[1], n[1], b)];
        k1 = lerp(0.5, 1.6, u); k2 = lerp(1.2, 2.2, u);
        this.alpha = Math.min(1, this.alpha + dt / 2.5);
        if (u >= 1) { this.phase = 'together'; this.pt = 0; }
      } else if (this.phase === 'together') {
        this.z = 0.1 + 0.04 * Math.sin(this.age * 0.4);
        tgt = this.nearTarget(); k1 = 2.0; k2 = 2.6;
        this.alpha = 1;
        if (this.pt > D.together && (G.change || !this.first)) { this.phase = 'leave'; this.pt = 0; this.z0 = this.z; }
      } else {
        const u = clamp(this.pt / D.leave, 0, 1);
        this.z = lerp(this.z0, 1, smooth(u));
        tgt = [G.VW * (0.5 + 0.42 * this.leaveDir), G.oy + 110 + 30 * Math.sin(this.age * 0.5)];
        k1 = 0.6; k2 = 1.3;
        this.alpha = 1 - smooth((u - 0.7) / 0.3);
      }
      this.updateDerived();
      // ゆるやかな上下（滑空）
      tgt[1] += Math.sin(this.age * 1.5 + this.seed) * 6;
      const ff = G.camVX * this.p;
      this.svx += ((tgt[0] - this.sx) * k1 + (ff - this.svx) * k2) * dt;
      this.svy += ((tgt[1] - this.sy) * k1 + (0 - this.svy) * k2) * dt;
      const vmax = 600 * this.p;
      this.svx = clamp(this.svx, -vmax - Math.abs(ff), vmax + Math.abs(ff));
      this.svy = clamp(this.svy, -vmax, vmax);
      this.sx += this.svx * dt; this.sy += this.svy * dt;
      // 向き・傾き
      const wvx = this.svx / this.p;
      if (Math.abs(wvx) > 30) this.face += ((wvx > 0 ? 1 : -1) - this.face) * (1 - Math.exp(-dt * 5));
      if (Math.abs(this.face) < 0.15) this.face = this.face < 0 ? -0.15 : 0.15;
      const tl = clamp(this.svy / (900 * this.p), -0.25, 0.2) * Math.sign(this.face);
      this.tilt += (tl - this.tilt) * (1 - Math.exp(-dt * 4));
      this.wheelRot += Math.abs(wvx) * dt / 9;
      if (this.kickQ >= 0) { this.kickQ -= dt; if (this.kickQ < 0) { this.kickP = 0; this.svy -= 110 * this.p; } }
      if (this.kickP >= 0) { this.kickP += dt / 0.48; if (this.kickP >= 1) this.kickP = -1; }
      this.glow *= Math.exp(-dt * 0.7);
      this.resCool -= dt;
      // 呼びかけ
      if (this.phase === 'together') {
        this.nextCall -= dt;
        const dist = Math.hypot(this.sx - Girl.sx, this.sy - (Girl.sy - 60));
        if (this.nextCall <= 0 && dist < 360) { this.nextCall = 4.6 + Math.random() * 2.2; this.call(true); }
      }
      if (this.respondT >= 0) { this.respondT -= dt; if (this.respondT < 0) resonate(this); }
      // マフラー
      const P = this.pose();
      this.K = Kid.skeleton(P);
      this.P = P; P.K = this.K;
      this.scarf.seg = 6.2 * this.k / 1.22;
      const a = this.anchor();
      this.scarf.update(dt, a[0], a[1], G.wind * this.p - this.svx, -this.svy * 0.5, { gravity: 230 * this.sc, flutter: this.glow * 90 * this.sc, scale: this.sc });
    }

    call(selfInitiated) {
      const a = this.anchor();
      FX.ring(a[0], a[1], this.p, { r1: 90 * this.sc + 20, life: 1.1, w: 2 + this.sc * 1.5, col: this.color, a: 0.8 });
      Sound.bell(this.note, 0, 0.07, clamp(a[0] / G.VW * 2 - 1, -1, 1));
      this.glow = Math.max(this.glow, 0.6);
      if (selfInitiated && this.resCool <= 0) this.respondT = 0.45;
    }

    draw(g) {
      if (this.alpha <= 0.01) return;
      const C = G.C, N = G.N;
      const haze = skyAt(this.sy);
      const body = mixc(C.silh, haze, this.z * 0.28);
      const rim = mixc(C.rim, haze, this.z * 0.55);
      const scol = mixc(this.color, body, 0.12 + this.z * 0.35);
      g.save();
      g.globalAlpha = this.alpha;
      const glow = Math.max(this.glow, 0.2 + N * 0.35) * this.alpha;
      const stripe = css(mixc(scol, [255, 255, 255], 0.45), 0.8);
      this.scarf.draw(g, x => x, y => y, 9 * this.k / 1.22, css(scol), stripe, glow, this.color);
      g.globalAlpha = this.alpha;
      const P = this.P;
      P.scarfCol = css(scol);
      const k = this.k;
      const ro = 1.3 * clamp(this.sc, 0.3, 1);
      // 縁の光（夕日側）
      g.save();
      g.translate(this.sx + ro, this.sy - ro);
      g.rotate(this.tilt);
      g.scale(this.face * k, k);
      Kid.draw(g, P, { sil: css(rim, 0.9) });
      g.restore();
      g.save();
      g.translate(this.sx, this.sy);
      g.rotate(this.tilt);
      g.scale(this.face * k, k);
      Kid.draw(g, P, { sil: css(body) });
      g.restore();
      g.restore();
      // 光る車輪
      if (N > 0.05 || this.glow > 0.2) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = this.alpha * Math.max(N, this.glow * 0.6) * 0.8;
        const sp = GlowSprite(this.color);
        for (const wx of [-26, 27]) {
          const p = this.local(wx, -6.4);
          const r = 14 * this.sc + 4;
          g.drawImage(sp, p[0] - r, p[1] - r, r * 2, r * 2);
        }
        g.restore();
      }
    }
  }

  function resonate(c) {
    if (c.resCool > 0) return;
    c.resCool = 1.6;
    const A = Girl.anchor(), As = [wsx(A[0]), wsy(A[1])];
    const B = c.anchor();
    const mid = [(As[0] + B[0]) / 2, (As[1] + B[1]) / 2];
    const mixCol = mixc(c.color, [255, 228, 180], 0.5);
    FX.ring(As[0], As[1], 1, { r1: 150, life: 1.5, w: 3.5, col: [255, 222, 168] });
    FX.ring(B[0], B[1], c.p, { r1: 150 * c.sc + 10, life: 1.5, w: 3.5, col: c.color });
    FX.ring(mid[0], mid[1], (1 + c.p) / 2, { r0: 20, r1: 320, life: 2.2, w: 5, col: mixCol, a: 0.9 });
    FX.bridge(() => { const a = Girl.anchor(); return [wsx(a[0]), wsy(a[1])]; }, () => c.anchor(), mixCol);
    FX.sparkle(As[0], As[1], 1, 10, [255, 226, 180], 110);
    FX.sparkle(B[0], B[1], c.p, 8, c.color, 90);
    Girl.boost(!c.grew);
    c.grew = true;
    c.glow = 1;
    c.scarf.wave = 1;
    c.kickQ = 0.05;
    Sound.resonance(Girl.note(), c.note);
    if (!G.change) triggerChange(mid[0], mid[1]);
  }

  const M = {};
  M.list = list;
  M.update = function (dt) {
    const T = G.T;
    if (!count && T > nextSpawn) { const c = new Comp(true); c.slot = 0; list.push(c); nextSpawn = T + 30; }
    if (G.change && T > nextSpawn && list.length < 2) {
      const c = new Comp(false);
      c.slot = list.some(o => o.slot === 0) ? 1 : 0;
      list.push(c);
      nextSpawn = T + 16 + Math.random() * 14;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      c.update(dt);
      if (c.phase === 'leave' && c.pt > c.dur.leave) list.splice(i, 1);
    }
  };
  // 女の子が呼びかけたら、近くの仲間が応える
  M.onGirlCall = function () {
    for (const c of list) {
      if (c.phase !== 'together' && !(c.phase === 'approach' && c.z < 0.3)) continue;
      const d = Math.hypot(c.sx - Girl.sx, c.sy - (Girl.sy - 60));
      if (d < 380) {
        c.kickQ = 0.18 + Math.random() * 0.12;
        if (c.resCool <= 0 && c.respondT < 0) { c.respondT = 0.3; c.call(false); }
      }
    }
  };
  M.lookTarget = function () {
    let best = null, bd = 1e9;
    for (const c of list) {
      if (c.z > 0.7 || c.alpha < 0.3) continue;
      const d = Math.abs(c.sx - Girl.sx);
      if (d < bd) { bd = d; best = [c.sx, c.sy]; }
    }
    return best;
  };
  // 60秒以内に必ず変化が起こるように、最初の仲間を呼び寄せる
  M.hurry = function () {
    let c = list[0];
    if (!c) { c = new Comp(true); list.push(c); count = Math.max(count, 1); nextSpawn = G.T + 30; }
    if (c.phase === 'far') { c.phase = 'approach'; c.pt = 0; }
    if (c.phase === 'approach' && c.pt < c.dur.approach - 3) c.pt = c.dur.approach - 3;
    if (c.phase === 'together') c.nextCall = Math.min(c.nextCall, 0.5);
  };
  M.drawFar = function (g) { for (const c of list) if (c.z > 0.45) c.draw(g); };
  M.drawNear = function (g) {
    const arr = list.filter(c => c.z <= 0.45).sort((a, b) => b.z - a.z);
    for (const c of arr) c.draw(g);
  };
  return M;
})();
