'use strict';
// 落ち葉（地面・手の中・空中・水面）
(function (G) {
  let nid = 1;
  class Leaf {
    constructor(type, x, y, rot) {
      this.type = type || G.pick(G.art.leafTypes);
      const arr = G.art.leaves[this.type];
      this.spr = arr[Math.floor(Math.random() * arr.length)];
      this.x = x; this.y = y;
      this.rot = rot === undefined ? Math.random() * G.TAU : rot;
      this.sc = 0.92 + Math.random() * 0.16;
      this.r = this.spr.r * this.sc;
      this.state = 'ground';
      this.z = 0;
      this.vx = 0; this.vy = 0; this.vr = 0;
      this.puddle = null; this.slot = null;
      this.frozen = false;
      this.bob = Math.random() * G.TAU;
      this.dip = 0; this.dipT = 0;
      this.wig = 0;
      this.air = null;
      this.flipX = 1;
      this.id = nid++;
      this.reserved = false;
      this.hold = null;
      this.landT = 0;
    }
    grabbable() {
      if (this.state === 'ground' || this.state === 'air') return true;
      if (this.state === 'float') return !this.frozen;
      return false;
    }
    // 空中の動き（タップで飛ぶ・手を離す・木から落ちる・ヒントでぴょん）
    fly(ex, ey, dur, zPeak, kind, onLand) {
      this.air = { sx: this.x, sy: this.y, ex, ey, t: 0, dur, zPeak, kind, onLand, z0: this.z, r0: this.rot, spin: (Math.random() - 0.5) * (kind === 'fall' ? 5 : 3), ph: Math.random() * G.TAU };
      this.state = 'air';
    }
    updateAir(dt) {
      const a = this.air;
      a.t += dt / a.dur;
      const t = Math.min(1, a.t);
      let px, py, z;
      if (a.kind === 'fall') {
        const e = t;
        px = G.lerp(a.sx, a.ex, e) + Math.sin(t * 9 + a.ph) * 26 * (1 - t);
        py = G.lerp(a.sy, a.ey, e) + Math.cos(t * 6 + a.ph) * 10 * (1 - t);
        z = a.z0 * (1 - G.easeIn(t) * 0.35 - t * 0.65);
        this.flipX = Math.cos(t * 10 + a.ph);
        this.rot = a.r0 + a.spin * t + Math.sin(t * 7 + a.ph) * 0.6;
      } else {
        const e = a.kind === 'drop' ? G.easeOut(t) : G.easeInOut(t);
        px = G.lerp(a.sx, a.ex, e);
        py = G.lerp(a.sy, a.ey, e);
        z = G.lerp(a.z0, 0, t) + Math.sin(Math.PI * t) * a.zPeak;
        if (a.kind === 'toss') {
          this.rot = a.r0 + a.spin * t;
          this.flipX = Math.cos(t * Math.PI * 2);
          px += Math.sin(t * Math.PI * 3 + a.ph) * 10 * Math.sin(Math.PI * t);
        } else {
          this.rot = a.r0 + a.spin * 0.2 * t;
          this.flipX = G.lerp(this.flipX, 1, Math.min(1, dt * 10));
        }
      }
      this.x = px; this.y = py; this.z = Math.max(0, z);
      if (t >= 1) {
        this.z = 0;
        this.flipX = 1;
        const cb = a.onLand;
        this.air = null;
        if (cb) cb(this); else this.state = 'ground';
      }
    }
    // 描画
    draw(x, t, sun, layer) {
      const s = this.spr;
      const st = this.state;
      const floating = st === 'float';
      const zz = this.z;
      let k = s.k * this.sc * (1 + zz * 0.22);
      let rot = this.rot, ox = 0, oy = 0;
      if (floating) {
        const b = Math.sin(t * 1.6 + this.bob);
        k *= 1 + 0.012 * b - 0.035 * this.dip;
        rot += Math.sin(t * 0.9 + this.bob) * 0.025;
        ox = Math.sin(t * 0.7 + this.bob) * 0.6;
        oy = Math.cos(t * 0.8 + this.bob) * 0.6;
      } else if (st === 'ground' && this.wig > 0) {
        rot += Math.sin(t * 22) * 0.06 * this.wig;
        ox = Math.sin(t * 17) * 1.2 * this.wig;
      }
      const fx = this.flipX;
      // 影
      const pad = s.shadowPad;
      const sh = s.shadow;
      if (floating) {
        // 水面との接触（ぬれた縁）
        x.save();
        x.translate(this.x + ox, this.y + oy);
        x.rotate(rot);
        x.scale(k * 1.04, k * 1.04);
        x.globalAlpha = 0.45 + this.dip * 0.2;
        x.drawImage(sh, -s.pivot[0] - pad, -s.pivot[1] - pad);
        x.restore();
        if (sun > 0.05) {
          x.save();
          x.translate(this.x + ox + 3 * sun, this.y + oy + 5 * sun);
          x.rotate(rot);
          x.scale(k, k);
          x.globalAlpha = 0.25 * sun;
          x.drawImage(sh, -s.pivot[0] - pad, -s.pivot[1] - pad);
          x.restore();
        }
      } else {
        const so = 1 + sun * 2.5 + zz * 70;
        x.save();
        x.translate(this.x + ox + so * 0.6, this.y + oy + so);
        x.rotate(rot);
        x.scale(k * fx * (1 - zz * 0.2), k * (1 - zz * 0.2));
        x.globalAlpha = (0.32 + sun * 0.2) * (1 - Math.min(0.7, zz * 0.6));
        x.drawImage(sh, -s.pivot[0] - pad, -s.pivot[1] - pad);
        x.restore();
      }
      x.save();
      x.translate(this.x + ox, this.y + oy - zz * 10);
      x.rotate(rot);
      x.scale(k * (Math.abs(fx) < 0.08 ? 0.08 * Math.sign(fx || 1) : fx), k);
      x.drawImage(s.img, -s.pivot[0], -s.pivot[1]);
      x.restore();
      if (floating && this.dip > 0.05) {
        // 沈んだ縁に水がのる
        x.save();
        x.translate(this.x + ox, this.y + oy);
        x.rotate(rot);
        x.scale(k, k);
        x.globalAlpha = 0.18 * this.dip;
        x.drawImage(sh, -s.pivot[0] - pad, -s.pivot[1] - pad);
        x.restore();
      }
    }
  }
  G.Leaf = Leaf;
})(window.G);
