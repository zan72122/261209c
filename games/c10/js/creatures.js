'use strict';
// 庭の小さな生きものたち（上から見た姿）
(function (G) {
  const SPEC = {
    pillbug: { len: 34, wid: 21, gap: 10, walk: 0.42 },
    pillbaby: { len: 22, wid: 14, gap: 8, walk: 0.6 },
    ladybug: { len: 25, wid: 21, gap: 9, walk: 0.62 },
    ladybug2: { len: 24, wid: 20, gap: 9, walk: 0.62 },
    snail: { len: 54, wid: 30, gap: 8, walk: 0.3 },
    ant: { len: 17, wid: 8, gap: 5, walk: 0.95 },
  };

  class Creature {
    constructor(kind, x, y, h) {
      const sp = SPEC[kind];
      this.kind = kind;
      this.x = x; this.y = y; this.h = h || 0;
      this.len = sp.len; this.wid = sp.wid; this.gap = sp.gap; this.walk = sp.walk;
      this.legPhase = Math.random() * 10;
      this.moveAmt = 0;
      this.antPh = Math.random() * 10;
      this.curl = 0; this.curlT = 0; this.curlHold = 0;
      this.wing = 0; this.wingT = 0; this.wingHold = 0;
      this.retract = 0; this.retractT = 0; this.retractHold = 0;
      this.spin = 0;
      this.look = 0; this.lookT = 0; this.lookTimer = 1 + Math.random() * 3;
      this.z = 0;
      this.hidden = false;
      this.mode = 'idle';
      this.s = 0; this.offset = 0;
      this.carry = false;
      this.happy = 0;
      this.id = Creature.nid++;
    }
    isPill() { return this.kind === 'pillbug' || this.kind === 'pillbaby'; }
    isLady() { return this.kind === 'ladybug' || this.kind === 'ladybug2'; }

    // 目標へ歩く（着いたら true）
    stepToward(tx, ty, speed, dt, turn) {
      const dx = tx - this.x, dy = ty - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.6) { this.moved(0, dt); return true; }
      const want = Math.atan2(dy, dx);
      const da = G.angDiff(this.h, want);
      const tr = (turn || 7) * dt;
      this.h += G.clamp(da, -tr, tr);
      const slow = Math.abs(da) > 1.2 ? 0.35 : 1;
      const step = Math.min(d, speed * dt * slow);
      this.x += (dx / d) * step;
      this.y += (dy / d) * step;
      this.moved(step, dt);
      return d - step < 0.6;
    }
    moved(dist, dt) {
      this.legPhase += dist * this.walk;
      this.moveAmt = G.lerp(this.moveAmt, dist > 0.02 ? 1 : 0, 1 - Math.exp(-dt * 9));
    }
    faceToward(a, dt, rate) {
      const da = G.angDiff(this.h, a);
      const tr = (rate || 4) * dt;
      this.h += G.clamp(da, -tr, tr);
    }

    tap() {
      if (this.isPill()) {
        if (this.curlT === 0) G.audio.curl();
        this.curlT = 1; this.curlHold = 1.3;
      } else if (this.isLady()) {
        G.audio.boop(1.3);
        this.wingT = 0.45; this.wingHold = 0.6;
      } else if (this.kind === 'snail') {
        G.audio.boop(0.8);
        this.retractT = 1; this.retractHold = 1.5;
      } else {
        G.audio.boop(1.6);
        this.spin = 1;
      }
      this.happy = 1;
    }
    busy() { return this.curl > 0.3 || this.retract > 0.4; }

    update(dt, t) {
      // 丸まる
      if (this.curlHold > 0) { this.curlHold -= dt; if (this.curlHold <= 0) this.curlT = 0; }
      this.curl = this.curlT > this.curl ? Math.min(this.curlT, this.curl + dt * 5) : Math.max(this.curlT, this.curl - dt * 1.3);
      if (this.wingHold > 0) { this.wingHold -= dt; if (this.wingHold <= 0) this.wingT = 0; }
      this.wing = G.lerp(this.wing, this.wingT, 1 - Math.exp(-dt * 8));
      if (this.retractHold > 0) { this.retractHold -= dt; if (this.retractHold <= 0) this.retractT = 0; }
      this.retract = this.retractT > this.retract ? Math.min(1, this.retract + dt * 4) : Math.max(0, this.retract - dt * 0.8);
      if (this.spin > 0) { this.spin -= dt * 1.2; this.h += dt * 9 * Math.max(0, this.spin); }
      this.happy = Math.max(0, this.happy - dt * 0.5);
      // きょろきょろ
      this.lookTimer -= dt;
      if (this.lookTimer < 0) { this.lookTimer = 1.5 + Math.random() * 3; this.lookT = (Math.random() - 0.5) * 1.4; }
      this.look = G.lerp(this.look, this.moveAmt > 0.5 ? 0 : this.lookT, 1 - Math.exp(-dt * 3));
      if (this.moveAmt < 0.3 && !this.hidden) this.moveAmt *= Math.exp(-dt * 4);
    }

    draw(x, t, sun) {
      if (this.hidden === 'gone') return;
      const zz = this.z;
      // 影
      const so = 1.5 + sun * 3.5 + zz * 40, sa = (0.32 + sun * 0.18) * (1 - zz * 0.55);
      const sl = this.isPill() ? G.lerp(this.len, this.wid * 1.1, this.curl) : this.len;
      x.save();
      x.translate(this.x + so * 0.7, this.y + so);
      x.rotate(this.h);
      x.globalAlpha = sa;
      const sk = 1 - zz * 0.25;
      x.drawImage(G.art.soft, -sl * 0.62 * sk, -this.wid * 0.62 * sk, sl * 1.24 * sk, this.wid * 1.24 * sk);
      x.restore();
      x.save();
      x.translate(this.x, this.y - zz * 6);
      x.rotate(this.h);
      const sc = 1 + zz * 0.3;
      if (sc !== 1) x.scale(sc, sc);
      x.lineCap = 'round';
      x.lineJoin = 'round';
      switch (this.kind) {
        case 'pillbug': case 'pillbaby': drawPill(x, this, t); break;
        case 'ladybug': drawLady(x, this, t, false); break;
        case 'ladybug2': drawLady(x, this, t, true); break;
        case 'snail': drawSnail(x, this, t); break;
        case 'ant': drawAnt(x, this, t); break;
      }
      x.restore();
    }
  }
  Creature.nid = 1;
  Creature.SPEC = SPEC;
  G.Creature = Creature;

  function superellipse(x, a, b, n) {
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * G.TAU;
      const c = Math.cos(th), s = Math.sin(th);
      const px = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      const py = b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath();
  }

  // ダンゴムシ
  function drawPill(x, c, t) {
    const k = c.len / 34;
    x.scale(k, k);
    const L = 17, W = 10.5;
    const curl = c.curl;
    const R = 11.2;
    const hl = G.lerp(L, R, curl), hw = G.lerp(W, R, curl);
    const la = Math.pow(1 - curl, 2);
    if (la > 0.02) {
      x.strokeStyle = `rgba(165,155,145,${0.9 * la})`;
      x.lineWidth = 1.15;
      for (let i = 0; i < 7; i++) {
        const lx = hl * 0.62 - i * (hl * 1.2 / 6);
        const sw = Math.sin(c.legPhase * 3 - i * 0.9) * 2.4 * c.moveAmt;
        for (const sg of [-1, 1]) {
          x.beginPath();
          x.moveTo(lx, sg * hw * 0.7);
          x.lineTo(lx + sw + 1.2, sg * (hw + 3.4));
          x.stroke();
        }
      }
      const wig = Math.sin(t * 3 + c.antPh) * 0.25 + c.moveAmt * Math.sin(t * 10 + c.antPh) * 0.12;
      x.strokeStyle = `rgba(60,62,68,${la})`;
      x.lineWidth = 1.6;
      for (const sg of [-1, 1]) {
        const a1 = sg * (0.5 + wig * sg) + c.look * 0.4;
        const bx = hl * 0.86, by = sg * hw * 0.32;
        const mx = bx + Math.cos(a1) * 7.5 * la, my = by + Math.sin(a1) * 7.5 * la;
        const a2 = a1 - sg * 0.65 + Math.sin(t * 2.3 + sg + c.antPh) * 0.18;
        const ex = mx + Math.cos(a2) * 6.5 * la, ey = my + Math.sin(a2) * 6.5 * la;
        x.beginPath(); x.moveTo(bx, by); x.lineTo(mx, my); x.lineTo(ex, ey); x.stroke();
      }
    }
    x.beginPath();
    superellipse(x, hl, hw, 2.3);
    const g = x.createRadialGradient(-hl * 0.25, -hw * 0.4, 1, 0, 0, Math.max(hl, hw) * 1.15);
    g.addColorStop(0, '#8a8e96');
    g.addColorStop(0.45, '#4d5159');
    g.addColorStop(1, '#22242a');
    x.fillStyle = g;
    x.fill();
    x.save();
    x.clip();
    const nseg = 9;
    const span = hl * 1.7;
    for (let i = 0; i <= nseg; i++) {
      const sx = hl * 0.8 - (i * span) / nseg;
      const bow = 2.4 + curl * 3;
      x.strokeStyle = 'rgba(18,19,23,0.6)';
      x.lineWidth = 1.05;
      x.beginPath();
      x.moveTo(sx - bow, -hw * 1.1);
      x.quadraticCurveTo(sx + bow, 0, sx - bow, hw * 1.1);
      x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.13)';
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(sx - bow - 1.3, -hw * 1.1);
      x.quadraticCurveTo(sx + bow - 1.3, 0, sx - bow - 1.3, hw * 1.1);
      x.stroke();
      if (i < nseg) {
        x.fillStyle = 'rgba(215,195,150,0.22)';
        for (const sg of [-1, 1]) {
          x.beginPath();
          x.ellipse(sx - span / nseg / 2, sg * hw * 0.74, 1.2, 0.9, 0, 0, G.TAU);
          x.fill();
        }
      }
    }
    x.fillStyle = 'rgba(25,26,30,0.45)';
    x.fillRect(hl * 0.8, -hw, hl, hw * 2);
    const hg = x.createRadialGradient(-hl * 0.15, -hw * 0.45, 0, -hl * 0.15, -hw * 0.45, hl * 0.7);
    hg.addColorStop(0, 'rgba(255,255,255,0.3)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = hg;
    x.fillRect(-hl, -hw, hl * 2, hw * 2);
    x.restore();
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.beginPath();
    x.ellipse(-hl * 0.1, -hw * 0.5, hl * 0.42, hw * 0.12, 0, 0, G.TAU);
    x.fill();
    if (la > 0.3) {
      x.fillStyle = '#0d0d10';
      for (const sg of [-1, 1]) { x.beginPath(); x.arc(hl * 0.86, sg * hw * 0.5, 1.1, 0, G.TAU); x.fill(); }
    }
  }

  // てんとう虫
  function drawLady(x, c, t, two) {
    const k = c.len / 25;
    x.scale(k, k);
    const wing = Math.max(c.wing, c.z > 0.02 ? 1 : 0);
    // 脚
    if (c.z < 0.3) {
      x.strokeStyle = '#17110e';
      x.lineWidth = 1.3;
      const legs = [[5, 5, 9, 10.5], [0.5, 6, 1, 12.2], [-4, 6, -7.5, 11.2]];
      legs.forEach((l, i) => {
        for (const sg of [-1, 1]) {
          const ph = (i + (sg > 0 ? 1 : 0)) % 2 ? 0 : Math.PI;
          const sw = Math.sin(c.legPhase * 3.2 + ph) * 2 * c.moveAmt;
          x.beginPath();
          x.moveTo(l[0], sg * l[1]);
          x.lineTo((l[0] + l[2]) / 2 + sw, sg * (l[1] + l[3]) * 0.55);
          x.lineTo(l[2] + sw, sg * l[3]);
          x.stroke();
        }
      });
    }
    // 後ろばね
    if (wing > 0.3) {
      const fl = c.z > 0.02 ? Math.sin(t * 60) * 0.5 : 0;
      for (const sg of [-1, 1]) {
        x.save();
        x.translate(1, sg * 2);
        x.rotate(sg * (2.1 + fl * 0.4));
        x.fillStyle = `rgba(210,190,160,${0.35 * wing})`;
        x.strokeStyle = `rgba(90,60,40,${0.4 * wing})`;
        x.lineWidth = 0.6;
        x.beginPath();
        x.ellipse(9, 0, 10, 4.2, 0, 0, G.TAU);
        x.fill();
        x.stroke();
        x.restore();
      }
    }
    // 頭と前胸
    x.fillStyle = '#141110';
    x.beginPath(); x.ellipse(9.4, 0, 3.2, 4.3, 0, 0, G.TAU); x.fill();
    x.fillStyle = 'rgba(255,250,235,0.9)';
    for (const sg of [-1, 1]) { x.beginPath(); x.arc(10.4, sg * 2.3, 0.8, 0, G.TAU); x.fill(); }
    x.strokeStyle = '#141110';
    x.lineWidth = 0.9;
    const aw = Math.sin(t * 4 + c.antPh) * 0.2;
    for (const sg of [-1, 1]) {
      x.beginPath(); x.moveTo(11.5, sg * 1.5); x.lineTo(14, sg * (2.8 + aw)); x.stroke();
    }
    x.fillStyle = '#18130f';
    x.beginPath(); x.ellipse(5.6, 0, 3.9, 7.4, 0, 0, G.TAU); x.fill();
    x.fillStyle = 'rgba(250,245,232,0.95)';
    for (const sg of [-1, 1]) { x.beginPath(); x.ellipse(6.6, sg * 4.6, 1.7, 2.1, sg * 0.3, 0, G.TAU); x.fill(); }
    // さやばね
    for (const sg of [-1, 1]) {
      x.save();
      x.translate(5, sg * 0.4);
      x.rotate(-sg * wing * 0.95);
      x.translate(-5, -sg * 0.4);
      x.beginPath();
      if (sg > 0) x.ellipse(-3.4, 0, 9.4, 9.8, 0, 0, Math.PI, false);
      else x.ellipse(-3.4, 0, 9.4, 9.8, 0, Math.PI, Math.PI * 2, false);
      x.closePath();
      const g = x.createRadialGradient(-1, -4, 0.5, -3.4, 0, 11);
      if (!two) {
        g.addColorStop(0, '#ff6a4a');
        g.addColorStop(0.45, '#e2301e');
        g.addColorStop(1, '#9e160c');
      } else {
        g.addColorStop(0, '#4a3c34');
        g.addColorStop(0.5, '#15100d');
        g.addColorStop(1, '#050303');
      }
      x.fillStyle = g;
      x.fill();
      x.save();
      x.clip();
      if (!two) {
        x.fillStyle = '#120d0b';
        for (const [sx, sy, sr] of [[1.6, 5.5, 2.0], [-4.2, 3.6, 2.5], [-8.6, 5.4, 1.8]]) {
          x.beginPath(); x.arc(sx, sg * sy, sr, 0, G.TAU); x.fill();
        }
        x.beginPath(); x.arc(4.6, 0, 2.3, 0, G.TAU); x.fill();
      } else {
        const rg = x.createRadialGradient(-2.6, sg * 4.6, 0.3, -2.6, sg * 4.6, 3.4);
        rg.addColorStop(0, '#ff7a3a');
        rg.addColorStop(0.75, '#e2381c');
        rg.addColorStop(1, '#a8200e');
        x.fillStyle = rg;
        x.beginPath(); x.arc(-2.6, sg * 4.6, 3.3, 0, G.TAU); x.fill();
      }
      x.restore();
      x.strokeStyle = 'rgba(20,10,8,0.7)';
      x.lineWidth = 0.6;
      x.stroke();
      if (sg < 0) {
        x.fillStyle = 'rgba(255,255,255,0.75)';
        x.beginPath(); x.ellipse(-0.5, -4.6, 2.6, 1.2, -0.25, 0, G.TAU); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.18)';
        x.beginPath(); x.ellipse(-4, -3.8, 5, 2.6, -0.1, 0, G.TAU); x.fill();
      }
      x.restore();
    }
  }

  // かたつむり
  function drawSnail(x, c, t) {
    const k = c.len / 54;
    x.scale(k, k);
    const ext = 1 - c.retract;
    const str = 1 + Math.sin(c.legPhase * 0.9) * 0.05 * c.moveAmt;
    const headX = 2 + 21 * ext * str, tailX = -18 - 8 * ext;
    // からだ
    x.beginPath();
    x.moveTo(tailX, 0);
    x.bezierCurveTo(tailX + 6, -5, headX - 12, -8.2, headX - 3, -6.6);
    x.bezierCurveTo(headX + 3, -5.5, headX + 4, 5.5, headX - 3, 6.6);
    x.bezierCurveTo(headX - 12, 8.2, tailX + 6, 5, tailX, 0);
    x.closePath();
    const g = x.createLinearGradient(0, -8, 0, 8);
    g.addColorStop(0, '#cbbca8');
    g.addColorStop(0.5, '#b4a28c');
    g.addColorStop(1, '#8d7c68');
    x.fillStyle = g;
    x.fill();
    x.save();
    x.clip();
    x.fillStyle = 'rgba(90,72,55,0.35)';
    for (let i = 0; i < 40; i++) {
      const px = tailX + ((i * 37) % 100) / 100 * (headX - tailX), py = (((i * 53) % 100) / 100 - 0.5) * 12;
      x.fillRect(px, py, 0.9, 0.7);
    }
    x.strokeStyle = 'rgba(255,255,255,0.35)';
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(tailX + 4, -2.5); x.quadraticCurveTo(0, -6, headX - 3, -4.2); x.stroke();
    x.restore();
    // 触角
    if (ext > 0.15) {
      const e = Math.pow(ext, 1.5);
      const sway = Math.sin(t * 1.6 + c.antPh) * 0.15;
      x.strokeStyle = '#8f7d69';
      for (const sg of [-1, 1]) {
        const a = sg * (0.32 + sway * sg) + c.look * 0.3;
        const bx = headX - 3, by = sg * 2.6;
        const ex = bx + Math.cos(a) * 14 * e, ey = by + Math.sin(a) * 14 * e;
        x.lineWidth = 2.3;
        x.beginPath(); x.moveTo(bx, by); x.lineTo(ex, ey); x.stroke();
        x.fillStyle = '#7d6b58';
        x.beginPath(); x.arc(ex, ey, 1.9, 0, G.TAU); x.fill();
        x.fillStyle = '#231a12';
        x.beginPath(); x.arc(ex + Math.cos(a) * 0.5, ey + Math.sin(a) * 0.5, 1.1, 0, G.TAU); x.fill();
        x.lineWidth = 1.5;
        const a2 = sg * 0.75;
        x.beginPath(); x.moveTo(headX - 0.5, sg * 2); x.lineTo(headX - 0.5 + Math.cos(a2) * 4.5 * e, sg * 2 + Math.sin(a2) * 4.5 * e); x.stroke();
      }
    }
    // から
    const cx = -6, cy = 0.5, R = 15.5;
    x.fillStyle = 'rgba(0,0,0,0.25)';
    x.beginPath(); x.arc(cx + 1.5, cy + 1.5, R, 0, G.TAU); x.fill();
    const sg = x.createRadialGradient(cx - 5, cy - 5, 1, cx, cy, R);
    sg.addColorStop(0, '#e9bd7e');
    sg.addColorStop(0.5, '#b97a3c');
    sg.addColorStop(1, '#6e3f1e');
    x.fillStyle = sg;
    x.beginPath(); x.arc(cx, cy, R, 0, G.TAU); x.fill();
    const ax = cx + 2, ay = cy + 1.5;
    const b = 0.112, th0 = 0.8;
    x.strokeStyle = 'rgba(80,40,15,0.28)';
    x.lineWidth = 3;
    x.beginPath();
    for (let th = 0; th < 17.5; th += 0.15) {
      const r = (R - 3) * Math.exp(-b * th);
      const px = ax + Math.cos(th + th0) * r - (ax - cx) * Math.exp(-b * th) * 0, py = ay + Math.sin(th + th0) * r;
      if (th === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    x.strokeStyle = 'rgba(70,35,12,0.75)';
    x.lineWidth = 1.2;
    x.beginPath();
    for (let th = 0; th < 17.5; th += 0.12) {
      const r = (R - 0.5) * Math.exp(-b * th);
      const px = ax + Math.cos(th + th0) * r, py = ay + Math.sin(th + th0) * r;
      if (th === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    x.strokeStyle = 'rgba(255,235,200,0.12)';
    x.lineWidth = 0.6;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * G.TAU;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * R * 0.45, cy + Math.sin(a) * R * 0.45);
      x.lineTo(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95);
      x.stroke();
    }
    x.strokeStyle = 'rgba(255,255,255,0.55)';
    x.lineWidth = 2;
    x.beginPath(); x.arc(cx, cy, R - 3, -2.6, -1.5); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.8)';
    x.beginPath(); x.ellipse(cx - 6, cy - 7.5, 2.2, 1.2, -0.6, 0, G.TAU); x.fill();
  }

  // あり
  function drawAnt(x, c, t) {
    const k = c.len / 17;
    x.scale(k, k);
    x.strokeStyle = '#1a120e';
    x.lineWidth = 0.95;
    for (let i = 0; i < 3; i++) {
      for (const sg of [-1, 1]) {
        const ph = (i + (sg > 0 ? 1 : 0)) % 2 ? 0 : Math.PI;
        const sw = Math.sin(c.legPhase * 3.6 + ph) * 2.2 * c.moveAmt;
        const bx = 3 - i * 1.4;
        const kx = bx + (1 - i) * 3 + sw * 0.5, ky = sg * 4.2;
        const fx = bx + (1 - i) * 6.5 + sw, fy = sg * 7.4;
        x.beginPath(); x.moveTo(bx, sg * 0.8); x.lineTo(kx, ky); x.lineTo(fx, fy); x.stroke();
      }
    }
    const body = (ex, ey, rx, ry) => {
      const g = x.createRadialGradient(ex - rx * 0.3, ey - ry * 0.4, 0.2, ex, ey, Math.max(rx, ry));
      g.addColorStop(0, '#5a3a28');
      g.addColorStop(0.6, '#1f1410');
      g.addColorStop(1, '#0b0705');
      x.fillStyle = g;
      x.beginPath(); x.ellipse(ex, ey, rx, ry, 0, 0, G.TAU); x.fill();
    };
    body(-4.6, 0, 4.3, 3.3);
    body(-0.5, 0, 1.2, 1.0);
    body(2.4, 0, 2.9, 1.5);
    body(6.6, 0, 2.4, 2.2);
    x.fillStyle = 'rgba(255,255,255,0.4)';
    x.beginPath(); x.ellipse(-5.4, -1.4, 1.6, 0.7, -0.2, 0, G.TAU); x.fill();
    x.strokeStyle = '#1a120e';
    x.lineWidth = 0.8;
    const aw = Math.sin(t * 7 + c.antPh) * 0.3;
    for (const sg of [-1, 1]) {
      x.beginPath();
      x.moveTo(8, sg * 0.9);
      x.lineTo(9.8, sg * 3);
      x.lineTo(12.8, sg * (2.2 + aw * sg));
      x.stroke();
    }
    if (c.carry) {
      x.fillStyle = '#efe4c8';
      x.beginPath(); x.ellipse(10.2, 0, 2.2, 1.6, 0, 0, G.TAU); x.fill();
      x.fillStyle = 'rgba(160,130,80,0.6)';
      x.beginPath(); x.ellipse(10.6, 0.5, 1, 0.7, 0, 0, G.TAU); x.fill();
    }
  }
})(window.G);
