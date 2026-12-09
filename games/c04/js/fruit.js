'use strict';
// 木の実：どんぐり・くり・まつぼっくり・かき
G.FT = {
  donguri: { r: 5.6, w: 1, m: 1 },
  kuri: { r: 6.6, w: 1, m: 1.3 },
  matsu: { r: 7.6, w: 1, m: 0.8 },
  kaki: { r: 10.5, w: 2, m: 3 }
};

G.fruitCache = {};
G.drawFruit = function (ctx, type, x, y, r, rot, alpha) {
  if (r <= 0.3) return;
  const q = Math.max(1, Math.round(r * 2)) / 2, dpr = Math.min(2, window.devicePixelRatio || 1);
  const key = type + q;
  let c = G.fruitCache[key];
  if (!c) {
    const size = Math.ceil(q * 3.2 * dpr) + 2;
    c = G.canvas(size, size);
    const x2 = c.getContext('2d'); x2.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.paintFruit(x2, type, size / dpr / 2, size / dpr / 2, q, 0);
    G.fruitCache[key] = c; c.half = size / dpr / 2;
  }
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  if (alpha !== undefined && alpha < 1) ctx.globalAlpha *= alpha;
  const s = r / q;
  ctx.drawImage(c, -c.half * s, -c.half * s, c.half * 2 * s, c.half * 2 * s);
  ctx.restore();
};
G.paintFruit = function (ctx, type, x, y, r, rot, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
  if (alpha !== undefined && alpha < 1) ctx.globalAlpha *= alpha;
  if (type === 'donguri') {
    const g = ctx.createLinearGradient(r * 0.6, -r, -r * 0.6, r);
    g.addColorStop(0, 'rgb(214,160,86)'); g.addColorStop(0.5, 'rgb(170,108,46)'); g.addColorStop(1, 'rgb(104,62,24)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, r * 1.15);
    ctx.bezierCurveTo(r * 0.95, r * 0.9, r * 0.9, -r * 0.4, r * 0.72, -r * 0.45);
    ctx.lineTo(-r * 0.72, -r * 0.45);
    ctx.bezierCurveTo(-r * 0.9, -r * 0.4, -r * 0.95, r * 0.9, 0, r * 1.15); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,210,0.55)';
    ctx.beginPath(); ctx.ellipse(r * 0.32, r * 0.1, r * 0.16, r * 0.42, -0.2, 0, 7); ctx.fill();
    // 帽子
    ctx.fillStyle = 'rgb(112,88,58)';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.5, r * 0.86, r * 0.52, 0, Math.PI, 0); ctx.lineTo(r * 0.86, -r * 0.42); ctx.lineTo(-r * 0.86, -r * 0.42); ctx.fill();
    ctx.fillStyle = 'rgba(160,136,96,0.9)';
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) {
      ctx.beginPath(); ctx.arc(i * r * 0.3 + j * r * 0.15, -r * 0.62 + j * r * 0.18, r * 0.09, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgb(92,70,44)'; ctx.lineWidth = Math.max(0.8, r * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.08, -r * 1.25); ctx.stroke();
  } else if (type === 'kuri') {
    const g = ctx.createRadialGradient(r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.2);
    g.addColorStop(0, 'rgb(170,86,46)'); g.addColorStop(0.6, 'rgb(112,50,24)'); g.addColorStop(1, 'rgb(70,30,14)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.1);
    ctx.quadraticCurveTo(r * 0.5, -r * 0.7, r * 1.0, r * 0.25);
    ctx.quadraticCurveTo(r * 1.05, r * 0.95, 0, r * 0.95);
    ctx.quadraticCurveTo(-r * 1.05, r * 0.95, -r * 1.0, r * 0.25);
    ctx.quadraticCurveTo(-r * 0.5, -r * 0.7, 0, -r * 1.1); ctx.fill();
    ctx.fillStyle = 'rgb(176,140,96)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.66, r * 0.8, r * 0.28, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,220,0.6)';
    ctx.beginPath(); ctx.ellipse(r * 0.35, -r * 0.2, r * 0.14, r * 0.38, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgb(200,180,140)';
    ctx.beginPath(); ctx.arc(0, -r * 1.05, r * 0.12, 0, 7); ctx.fill();
  } else if (type === 'matsu') {
    ctx.fillStyle = 'rgb(96,64,36)';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.75, r * 1.05, 0, 0, 7); ctx.fill();
    for (let row = 0; row < 6; row++) {
      const yy = -r * 0.85 + row * r * 0.34, wdt = Math.sin((row + 0.7) / 6.4 * Math.PI) * r * 0.78;
      const n = 3 + (row % 2);
      for (let i = 0; i < n; i++) {
        const xx = -wdt + (i + 0.5) * (wdt * 2 / n);
        const lit = (xx > 0 ? 1.1 : 0.85) - row * 0.03;
        ctx.fillStyle = G.rgb(G.shade([164, 112, 62], lit));
        ctx.beginPath(); ctx.moveTo(xx - r * 0.22, yy); ctx.quadraticCurveTo(xx, yy + r * 0.38, xx + r * 0.22, yy);
        ctx.quadraticCurveTo(xx, yy + r * 0.12, xx - r * 0.22, yy); ctx.fill();
      }
    }
  } else { // kaki
    const g = ctx.createRadialGradient(r * 0.35, -r * 0.35, r * 0.05, 0, 0, r * 1.1);
    g.addColorStop(0, 'rgb(255,190,96)'); g.addColorStop(0.45, 'rgb(244,128,36)'); g.addColorStop(1, 'rgb(178,66,14)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.86, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,230,0.7)';
    ctx.beginPath(); ctx.ellipse(r * 0.38, -r * 0.34, r * 0.2, r * 0.13, -0.6, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgb(92,104,48)';
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.translate(0, -r * 0.78); ctx.rotate(i * Math.PI / 2 + 0.4); ctx.scale(1, 0.45);
      ctx.beginPath(); ctx.ellipse(r * 0.28, 0, r * 0.3, r * 0.16, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = 'rgb(70,56,34)'; ctx.fillRect(-r * 0.06, -r * 1.05, r * 0.12, r * 0.25);
  }
  ctx.restore();
};

G.fruits = (function () {
  const F = { list: [], nextId: 1 };
  const GRAV = () => 1500 * G.L.K;

  F.make = function (type, x, y) {
    const f = {
      id: F.nextId++, type, x, y, z: 0, vx: 0, vy: 0, vz: 0, rot: G.rand(-0.4, 0.4), vr: 0,
      state: 'ground', claim: [], carriers: [], prio: 0, ring: 0, t: 0, spot: null, fl: null
    };
    F.list.push(f); return f;
  };
  F.radius = f => G.FT[f.type].r * G.L.A * G.L.scaleAt(f.y);
  F.weight = f => G.FT[f.type].w;

  // 空中から落とす（sx,syの見た目の位置から、地面の gx,gy へ）
  F.drop = function (type, sx, sy, gx, gy, up = 0) {
    const f = F.make(type, sx, gy);
    f.state = 'air';
    f.z = Math.max(0, gy - sy);
    f.vz = up;
    const g = GRAV();
    const T = (f.vz + Math.sqrt(f.vz * f.vz + 2 * g * f.z)) / g;
    f.vx = (gx - sx) / Math.max(0.2, T);
    f.vy = 0;
    f.vr = G.rand(-8, 8);
    return f;
  };

  F.groundCount = () => F.list.reduce((n, f) => n + (f.state === 'ground' || f.state === 'air' ? 1 : 0), 0);

  F.update = function (dt) {
    const g = GRAV(), L = G.L;
    for (const f of F.list) {
      f.t += dt;
      if (f.ring > 0) f.ring = Math.max(0, f.ring - dt * 0.6);
      if (f.state === 'air') {
        f.vz -= g * dt; f.z += f.vz * dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
        if (f.z <= 0) {
          f.z = 0;
          if (Math.abs(f.vz) > 90 * L.K) {
            f.vz = -f.vz * (f.type === 'kaki' ? 0.22 : 0.38);
            f.vx *= 0.55; f.vy *= 0.55; f.vr *= 0.6;
            if (f.vz > 120 * L.K) G.audio.plop();
          } else {
            f.state = 'ground'; f.vz = 0;
            f.roll = f.vx * 0.5;
            const s = L.scaleAt(f.y);
            if (Math.abs(f.y - L.ssY) < 12 * L.A * s && Math.abs(f.x - L.ssX) < L.ssLen / 2 + 10 * L.A * s) f.y = L.ssY + (f.y < L.ssY ? -12 : 14) * L.A * s;
          }
        }
        const p = G.inPlaza(f.x, f.y); f.x = p.x; f.y = p.y;
      } else if (f.state === 'ground') {
        if (f.roll) { f.x += f.roll * dt; f.rot += f.roll * dt / Math.max(2, F.radius(f)); f.roll *= Math.exp(-4 * dt); if (Math.abs(f.roll) < 1) f.roll = 0; }
        f.claim = f.claim.filter(k => k.fruit === f);
      } else if (f.state === 'thrown' || f.state === 'toPile') {
        const fl = f.fl;
        fl.t += dt / fl.dur;
        const end = fl.end();
        const tt = G.clamp(fl.t, 0, 1);
        f.sx = G.lerp(fl.x0, end.x, tt);
        f.sy = G.lerp(fl.y0, end.y, tt) - Math.sin(tt * Math.PI) * fl.h;
        f.rot += f.vr * dt;
        if (fl.t >= 1) fl.done(f);
      }
    }
    F.list = F.list.filter(f => !f.dead);
  };

  F.drawShadow = function (ctx, f, light) {
    if (f.state !== 'ground' && f.state !== 'air' && f.state !== 'carried') return;
    const r = F.radius(f), lift = G.clamp(1 - f.z / (160 * G.L.K), 0.2, 1);
    ctx.fillStyle = `rgba(60,40,20,${(0.16 + 0.18 * light) * lift})`;
    ctx.beginPath(); ctx.ellipse(f.x - r * 0.35 * light, f.y + r * 0.15, r * 1.05 * lift, r * 0.42 * lift, 0, 0, 7); ctx.fill();
  };
  F.draw = function (ctx, f) {
    const r = F.radius(f);
    if (f.state === 'thrown' || f.state === 'toPile') {
      G.drawFruit(ctx, f.type, f.sx, f.sy, G.FT[f.type].r * G.L.A * G.L.ssS, f.rot);
      return;
    }
    const y = f.y - r * 0.8 - f.z;
    if (f.ring > 0 && f.state === 'ground') {
      const a = f.ring, rr = r * (2.2 + (1 - a) * 2.5);
      ctx.strokeStyle = `rgba(255,255,240,${a * 0.9})`; ctx.lineWidth = 2.5 * G.L.K;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, rr, rr * 0.45, 0, 0, 7); ctx.stroke();
    }
    G.drawFruit(ctx, f.type, f.x, y, r, f.rot);
  };

  F.hit = function (x, y, rad) {
    let best = null, bd = rad * rad;
    for (const f of F.list) {
      if (f.state !== 'ground' && f.state !== 'air') continue;
      const r = F.radius(f);
      const d = G.d2(x, y, f.x, f.y - r - f.z);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  };
  return F;
})();
