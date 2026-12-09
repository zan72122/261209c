'use strict';
// ------------------------------------------------------------
//  演出：光の輪・きらめき・土ぼこり・白い息・落ち葉・風の筋
//  （すべて画面座標。p はカメラ移動に対する追従率＝奥行き）
// ------------------------------------------------------------
const FX = (() => {
  const rings = [], parts = [], leaves = [], streaks = [], bridges = [];
  let leafT = 0;

  function drift(o, p) { o.x -= G.camDX * p; o.y -= G.camDY * p; }

  const F = {};
  F.ring = function (x, y, p, o) {
    rings.push({ x, y, p, r0: o.r0 || 4, r1: o.r1 || 100, life: o.life || 1.2, t: 0, w: o.w || 3, col: o.col || [255, 226, 170], a: o.a === undefined ? 1 : o.a });
  };
  F.sparkle = function (x, y, p, n, col, spd) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = (0.3 + Math.random()) * (spd || 90);
      parts.push({ k: 0, x, y, p, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.8 + Math.random() * 1.2, t: 0, s: 3 + Math.random() * 5, col: col || [255, 230, 180] });
    }
  };
  F.dust = function (x, y, n) {
    for (let i = 0; i < n; i++) parts.push({ k: 1, x: x + (Math.random() - 0.5) * 10, y: y - 2, p: 1, vx: -30 - Math.random() * 50, vy: -10 - Math.random() * 20, life: 0.7 + Math.random() * 0.5, t: 0, s: 3 + Math.random() * 4 });
  };
  F.breath = function (x, y) {
    for (let i = 0; i < 4; i++) parts.push({ k: 2, x: x + i * 1.5, y: y - i * 0.5, p: 1, vx: 14 + i * 5 + Math.random() * 6, vy: -3 - Math.random() * 4, life: 1.1 + Math.random() * 0.5, t: -i * 0.07, s: 1.6 + i * 0.5 });
  };
  // 仲間との光の橋（両端は関数で毎フレーム取得）
  F.bridge = function (fromFn, toFn, col) {
    bridges.push({ from: fromFn, to: toFn, t: 0, life: 1.8, col: col || [255, 230, 180], seed: Math.random() * 10 });
  };

  F.update = function (dt) {
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; drift(r, r.p); r.t += dt; if (r.t > r.life) rings.splice(i, 1); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      drift(q, q.p);
      q.t += dt;
      if (q.t < 0) continue;
      if (q.k === 0) { q.vx *= Math.exp(-dt * 1.5); q.vy = q.vy * Math.exp(-dt * 1.5) - 8 * dt; }
      else if (q.k === 1) { q.vx *= Math.exp(-dt * 2); q.vy *= Math.exp(-dt * 3); }
      else { q.vx += G.wind * 0.2 * dt; q.vy -= 3 * dt; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.t > q.life) parts.splice(i, 1);
    }
    for (let i = bridges.length - 1; i >= 0; i--) { const b = bridges[i]; b.t += dt; if (b.t > b.life) bridges.splice(i, 1); }
    // 落ち葉：柿の木のそばや、速く走ったあとに舞う
    leafT -= dt;
    if (leafT <= 0 && leaves.length < 26) {
      leafT = 0.5 + Math.random() * 0.9;
      const k = Math.round((Girl.x + G.VW * 0.3) / Road.KAKI_SP);
      const fast = Girl.vx > 200;
      if (fast || Math.random() < 0.6) {
        const sx = fast ? G.VW * (0.45 + Math.random() * 0.6) : G.VW * (0.2 + Math.random() * 0.9);
        const sy = fast ? Girl.sy - 20 - Math.random() * 60 : wsy(Road.gy(G.camX + sx)) - 120 - Math.random() * 160;
        leaves.push({ x: sx, y: sy, vx: -20, vy: 10, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 6, ph: Math.random() * TAU, s: 3.2 + Math.random() * 2.2, c: Math.random(), life: 9, t: 0 });
      }
      void k;
    }
    for (let i = leaves.length - 1; i >= 0; i--) {
      const l = leaves[i];
      drift(l, 1);
      l.t += dt;
      const ground = wsy(Road.gy(G.camX + l.x)) + 4;
      if (l.y < ground) {
        l.vx += ((G.wind * (0.8 + G.gust * 0.8)) - l.vx) * dt * 1.6;
        l.vy += (26 - l.vy) * dt * 1.2 + Math.sin(l.t * 3 + l.ph) * 30 * dt;
        l.rot += l.vr * dt;
      } else { l.y = ground; l.vx *= Math.exp(-dt * 4); l.vy = 0; }
      l.x += l.vx * dt; l.y += l.vy * dt;
      if (l.x < -40 || l.t > l.life) leaves.splice(i, 1);
    }
    // 風の筋
    const sp = Girl.speed();
    const want = Math.floor(4 + clamp(sp / 60, 0, 10));
    if (streaks.length < want) streaks.push({ x: G.VW + Math.random() * 200, y: Math.random() * G.VH * 0.8, len: 40 + Math.random() * 90, a: 0.05 + Math.random() * 0.08, v: 1 });
    for (let i = streaks.length - 1; i >= 0; i--) {
      const s = streaks[i];
      s.x -= (Math.max(0, -G.wind) * 2 + sp * 1.4 + 40) * dt;
      s.y += Math.sin(G.T + i) * 6 * dt;
      if (s.x + s.len < -20) streaks.splice(i, 1);
    }
  };

  F.drawBack = function (g) {
    // 土ぼこり・白い息（人物の後ろ）
    for (const q of parts) {
      if (q.t < 0 || q.k === 0) continue;
      const u = q.t / q.life;
      const r = q.s * (1 + u * (q.k === 2 ? 1.6 : 2.5));
      if (q.k === 1) g.fillStyle = css(mixc([200, 180, 170], [110, 110, 140], G.N), 0.32 * (1 - u));
      else g.fillStyle = css(mixc([255, 236, 214], [220, 230, 255], G.N), 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.3)));
      g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill();
    }
  };

  F.drawFront = function (g) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    // 光の輪
    for (const r of rings) {
      const u = r.t / r.life;
      const rad = lerp(r.r0, r.r1, easeOut(u));
      const a = r.a * Math.pow(1 - u, 1.4);
      g.strokeStyle = css(r.col, a * 0.16); g.lineWidth = r.w * 4.5;
      g.beginPath(); g.arc(r.x, r.y, rad, 0, TAU); g.stroke();
      g.strokeStyle = css(r.col, a * 0.45); g.lineWidth = r.w * 1.6;
      g.beginPath(); g.arc(r.x, r.y, rad, 0, TAU); g.stroke();
      g.strokeStyle = css([255, 255, 245], a * 0.75); g.lineWidth = r.w * 0.5;
      g.beginPath(); g.arc(r.x, r.y, rad, 0, TAU); g.stroke();
    }
    // 光の橋
    for (const b of bridges) {
      const A = b.from(), B = b.to();
      if (!A || !B) continue;
      const u = b.t / b.life;
      const env = Math.sin(Math.PI * Math.min(1, u * 1.2));
      const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2 - 40 - Math.abs(A[0] - B[0]) * 0.15;
      const sp = GlowSprite(b.col);
      for (let k = 0; k < 16; k++) {
        const t = ((k / 16) + b.t * 0.8) % 1;
        const x = (1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * mx + t * t * B[0];
        const y = (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * my + t * t * B[1];
        const s = 10 + 6 * Math.sin(k * 1.7 + b.t * 6);
        g.globalAlpha = 0.55 * env;
        g.drawImage(sp, x - s, y - s, s * 2, s * 2);
      }
      g.globalAlpha = 1;
    }
    // きらめき
    for (const q of parts) {
      if (q.k !== 0 || q.t < 0) continue;
      const u = q.t / q.life;
      const a = (1 - u) * (0.6 + 0.4 * Math.sin(q.t * 20));
      g.globalAlpha = a;
      g.drawImage(GlowSprite(q.col), q.x - q.s, q.y - q.s, q.s * 2, q.s * 2);
    }
    g.globalAlpha = 1;
    g.restore();
    // 落ち葉
    for (const l of leaves) {
      const c = l.c < 0.45 ? [214, 98, 46] : l.c < 0.75 ? [222, 160, 64] : [150, 96, 58];
      g.fillStyle = css(mixc(c, shade(c, 0.35), G.N * 0.8));
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.rot);
      g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(l.t * 4 + l.ph)));
      g.beginPath(); g.ellipse(0, 0, l.s, l.s * 0.55, 0, 0, TAU); g.fill();
      g.restore();
    }
    // 風の筋
    g.lineCap = 'round';
    for (const s of streaks) {
      const gr = g.createLinearGradient(s.x, 0, s.x + s.len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, css([255, 250, 240], s.a * (0.6 + 0.4 * (1 - G.N))));
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = gr;
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + s.len, s.y); g.stroke();
    }
  };

  // 大きな変化の光の輪と閃光
  F.drawChange = function (g) {
    if (!G.change) return;
    const t = G.T - G.change.t0;
    const rr = revealRadius();
    const diag = Math.hypot(G.VW, G.VH);
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (t < 1.6) {
      g.fillStyle = css([255, 228, 180], 0.32 * Math.exp(-t * 2.6));
      g.fillRect(0, 0, G.VW, G.VH);
    }
    if (rr < diag + 300) {
      const a = 1 - smooth((rr - diag * 0.6) / (diag * 0.6));
      const cx = G.change.cx, cy = G.change.cy;
      const passes = [[90, 0.05], [44, 0.1], [18, 0.22], [6, 0.5], [2, 0.85]];
      for (const p of passes) {
        g.strokeStyle = css([255, 222, 170], p[1] * a);
        g.lineWidth = p[0];
        g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke();
      }
      g.strokeStyle = css([180, 210, 255], 0.12 * a);
      g.lineWidth = 30;
      g.beginPath(); g.arc(cx, cy, Math.max(1, rr - 40), 0, TAU); g.stroke();
    }
    g.restore();
  };

  return F;
})();
