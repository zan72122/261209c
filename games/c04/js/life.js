'use strict';
// 生きている広場：舞う葉っぱ・土ぼこり・スズメ・合図の手・指の輪
G.life = (function () {
  const Li = { parts: [], leaves: [], birds: [], sparks: [] };
  const LEAFC = [[214, 168, 52], [226, 130, 44], [196, 84, 40], [164, 120, 56], [150, 150, 60], [232, 190, 70]];

  Li.dust = function (x, y, imp) {
    const k = G.L.A * G.L.ssS;
    for (let i = 0; i < 10; i++) {
      Li.parts.push({ x: x + G.rand(-10, 10) * k, y: y + G.rand(-2, 3) * k, vx: G.rand(-30, 30) * k, vy: G.rand(-22, -6) * k * imp,
        r: G.rand(3, 6) * k, life: 0, max: G.rand(0.6, 1.1) });
    }
  };
  Li.leaf = function (x, sy, gy, vx) {
    if (Li.leaves.length > 160) Li.leaves.shift();
    Li.leaves.push({ x, y: gy, z: Math.max(0, gy - sy), vx: vx || G.rand(-10, 10), vz: 0, rot: G.rand(0, 6.28), spin: G.rand(-4, 4),
      flip: G.rand(0, 6.28), fs: G.rand(3, 7), ph: G.rand(0, 6.28), c: G.pick(LEAFC), sz: G.rand(4, 6.5), st: 'air', t: 0, life: G.rand(10, 18) });
  };
  Li.leafBurst = function (tr, n, wind) {
    const d = tr.def;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * d.r * 0.8;
      Li.leaf(d.cx + Math.cos(a) * r, d.cy + Math.sin(a) * r * 0.6, G.rand(G.L.gTop + 10, G.L.H - 10), (G.rand(-20, 30) + wind * 120) * G.L.K);
    }
  };
  Li.spark = function (x, y, col) { Li.sparks.push({ x, y, t: 0, col: col || [255, 252, 230] }); };

  // スズメ
  Li.initBirds = function (n) {
    Li.birds = [];
    for (let i = 0; i < n; i++) {
      const p = G.randomSpot(40);
      Li.birds.push({ x: p.x, y: p.y, z: 0, vx: 0, vz: 0, st: 'ground', t: G.rand(0, 2), face: Math.random() < 0.5 ? -1 : 1, peck: 0, hop: 0, gone: 0 });
    }
  };
  Li.scare = function (b, fromX) {
    if (b.st !== 'ground') return;
    b.st = 'fly'; b.vx = (b.x > fromX ? 1 : -1) * G.rand(120, 200) * G.L.K; b.vz = G.rand(160, 220) * G.L.K; b.face = Math.sign(b.vx);
    if (Math.random() < 0.6) G.audio.chirp();
  };
  Li.birdHit = function (x, y) {
    for (const b of Li.birds) if (b.st === 'ground' && G.d2(x, y, b.x, b.y - 6 * G.L.K) < (36 * G.L.K) ** 2) return b;
    return null;
  };

  Li.update = function (dt, W) {
    const L = G.L;
    for (const p of Li.parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 0.96; p.r += dt * 8 * L.K; }
    Li.parts = Li.parts.filter(p => p.life < p.max);
    for (const f of Li.leaves) {
      f.t += dt;
      if (f.st === 'air') {
        f.z -= (34 + 10 * Math.sin(f.t * f.fs)) * L.K * dt;
        f.x += (f.vx + Math.sin(f.t * 2.2 + f.ph) * 26 * L.K + W.wind * 70 * L.K) * dt;
        f.rot += f.spin * dt; f.flip += f.fs * dt;
        if (f.z <= 0) { f.z = 0; f.st = 'rest'; f.t = 0; }
      } else {
        if (W.wind > 0.6 && Math.random() < dt * 0.6) { f.st = 'air'; f.z = 8 * L.K; f.t = 0; }
      }
    }
    Li.leaves = Li.leaves.filter(f => !(f.st === 'rest' && f.t > f.life) && f.x > -40 && f.x < L.W + 40);
    for (const s of Li.sparks) s.t += dt;
    Li.sparks = Li.sparks.filter(s => s.t < 0.7);
    // スズメ
    for (const b of Li.birds) {
      b.t += dt;
      if (b.st === 'ground') {
        b.peck = Math.max(0, b.peck - dt * 4);
        b.hop = Math.max(0, b.hop - dt * 5);
        if (b.t > 0.6) {
          b.t = G.rand(-0.6, 0.3);
          if (Math.random() < 0.45) { b.peck = 1; } else {
            b.face = Math.random() < 0.7 ? b.face : -b.face; b.hop = 1;
            b.x += b.face * G.rand(4, 10) * L.K; b.y += G.rand(-3, 3) * L.K;
            const p = G.inPlaza(b.x, b.y); b.x = p.x; b.y = p.y;
          }
        }
        for (const k of G.kids.list) {
          if (G.d2(k.x, k.y, b.x, b.y) < (34 * L.K * L.scaleAt(b.y)) ** 2) { Li.scare(b, k.x); break; }
        }
      } else if (b.st === 'fly') {
        b.x += b.vx * dt; b.z += b.vz * dt; b.vz += 60 * L.K * dt;
        if (b.y - b.z < -30 || b.x < -30 || b.x > L.W + 30) { b.st = 'gone'; b.gone = G.rand(6, 14); }
      } else if (b.st === 'gone') {
        b.gone -= dt;
        if (b.gone <= 0) {
          const p = G.randomSpot(30);
          let ok = true;
          for (const k of G.kids.list) if (G.d2(k.x, k.y, p.x, p.y) < (90 * L.K) ** 2) { ok = false; break; }
          if (ok) { b.st = 'land'; b.x = p.x + (p.x < L.W / 2 ? -1 : 1) * 200 * L.K; b.y = p.y; b.tx = p.x; b.z = p.y + 40; b.face = Math.sign(p.x - b.x); }
          else b.gone = 2;
        }
      } else if (b.st === 'land') {
        const dx = b.tx - b.x;
        b.x += dx * Math.min(1, dt * 2.2); b.z *= Math.exp(-dt * 2.6);
        if (Math.abs(dx) < 2 && b.z < 2) { b.st = 'ground'; b.z = 0; b.t = 0; }
      }
    }
  };

  Li.drawGroundLeaves = function (ctx) {
    for (const f of Li.leaves) if (f.st === 'rest') drawLeaf(ctx, f, G.clamp((f.life - f.t) / 2, 0, 1));
  };
  Li.drawAir = function (ctx) {
    for (const f of Li.leaves) if (f.st === 'air') drawLeaf(ctx, f, 1);
    for (const p of Li.parts) {
      const a = (1 - p.life / p.max) * 0.45;
      ctx.fillStyle = `rgba(190,162,124,${a})`;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.6, 0, 0, 7); ctx.fill();
    }
  };
  function drawLeaf(ctx, f, a) {
    const s = G.L.scaleAt(f.y), k = G.L.K * s, sz = f.sz * k;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(f.x, f.y - f.z); ctx.rotate(f.rot);
    ctx.scale(1, f.st === 'air' ? Math.cos(f.flip) : 0.45);
    ctx.fillStyle = G.rgb(f.c);
    ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.quadraticCurveTo(0, -sz * 0.6, sz, 0); ctx.quadraticCurveTo(0, sz * 0.6, -sz, 0); ctx.fill();
    ctx.strokeStyle = G.rgb(G.shade(f.c, 0.7)); ctx.lineWidth = 0.6 * k;
    ctx.beginPath(); ctx.moveTo(-sz * 1.2, 0); ctx.lineTo(sz * 0.9, 0); ctx.stroke();
    ctx.restore();
  }

  Li.drawBirdShadow = function (ctx, b, light) {
    if (b.st === 'gone') return;
    const k = G.L.A * 0.8 * G.L.scaleAt(b.y), j = G.clamp(1 - b.z / 120, 0.2, 1);
    ctx.fillStyle = `rgba(60,40,20,${(0.14 + 0.14 * light) * j})`;
    ctx.beginPath(); ctx.ellipse(b.x - 2 * k * light, b.y, 5 * k * j, 1.6 * k * j, 0, 0, 7); ctx.fill();
  };
  Li.drawBird = function (ctx, b, time) {
    if (b.st === 'gone') return;
    const k = G.L.A * 0.8 * G.L.scaleAt(b.y);
    ctx.save(); ctx.translate(b.x, b.y - b.z - b.hop * 3 * k); ctx.scale(b.face * k, k);
    const flying = b.st !== 'ground';
    if (flying) {
      const w = Math.sin(time * 40) * 0.9;
      ctx.fillStyle = 'rgb(120,86,56)';
      ctx.beginPath(); ctx.moveTo(-1, -6); ctx.lineTo(-6, -6 - 7 * w); ctx.lineTo(3, -7); ctx.fill();
    }
    ctx.fillStyle = 'rgb(112,84,58)';
    ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(-10, -2.5); ctx.lineTo(-9.5, -5); ctx.fill();
    ctx.fillStyle = 'rgb(186,160,128)';
    ctx.beginPath(); ctx.ellipse(-0.5, -4.6, 5.6, 3.6, -0.15, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgb(140,98,62)';
    ctx.beginPath(); ctx.ellipse(-1.5, -5.6, 4.4, 2.6, -0.2, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,28,0.6)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(0, -5.4); ctx.moveTo(-4, -4.6); ctx.lineTo(0, -4.2); ctx.stroke();
    const hy = -8 + b.peck * 5, hx = 4 + b.peck * 1.5;
    ctx.fillStyle = 'rgb(128,74,44)'; ctx.beginPath(); ctx.arc(hx, hy, 3, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgb(246,244,236)'; ctx.beginPath(); ctx.ellipse(hx + 0.6, hy + 1.1, 2.1, 1.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgb(30,26,24)'; ctx.beginPath(); ctx.arc(hx + 0.4, hy + 1.3, 0.7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx + 2.2, hy + 2.5, 1, 0.9, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 1.3, hy - 0.4, 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgb(60,50,40)'; ctx.beginPath(); ctx.moveTo(hx + 2.6, hy - 0.4); ctx.lineTo(hx + 4.6, hy + 0.3); ctx.lineTo(hx + 2.6, hy + 0.9); ctx.fill();
    if (!flying) {
      ctx.strokeStyle = 'rgb(150,110,90)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(-1, -1.2); ctx.lineTo(-1.5, 0); ctx.moveTo(1, -1.2); ctx.lineTo(1.2, 0); ctx.stroke();
    }
    ctx.restore();
  };

  // 合図の手（文字のかわり）
  Li.drawHand = function (ctx, x, y, a, time) {
    if (a <= 0.01) return;
    const k = G.L.K, cyc = (time % 1.4) / 1.4;
    const press = cyc < 0.35 ? G.smooth(cyc / 0.35) : cyc < 0.55 ? 1 : 1 - G.smooth((cyc - 0.55) / 0.45);
    ctx.save(); ctx.globalAlpha = a;
    if (press > 0.9) {
      const rr = (8 + (cyc - 0.35) * 60) * k;
      ctx.strokeStyle = `rgba(255,255,240,${0.8 * (1 - (cyc - 0.35) / 0.3)})`; ctx.lineWidth = 3 * k;
      ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.55, 0, 0, 7); ctx.stroke();
    }
    ctx.translate(x + (1 - press) * 12 * k, y + (1 - press) * 16 * k);
    ctx.rotate(-0.45); ctx.scale(k * 1.15, k * 1.15);
    ctx.fillStyle = 'rgba(40,30,20,0.18)';
    ctx.beginPath(); ctx.ellipse(6, 30, 16, 12, 0, 0, 7); ctx.fill();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgb(150,96,70)'; ctx.lineWidth = 2.2;
    ctx.fillStyle = 'rgb(255,228,204)';
    ctx.beginPath();
    ctx.moveTo(-3.5, 2); ctx.arc(0, 0, 3.6, Math.PI, 0); ctx.lineTo(3.6, 15);
    ctx.quadraticCurveTo(7, 12, 10, 15); ctx.quadraticCurveTo(13, 13, 15.5, 16.5); ctx.quadraticCurveTo(19, 16, 19.5, 20);
    ctx.lineTo(19.5, 30); ctx.quadraticCurveTo(18, 40, 8, 41); ctx.quadraticCurveTo(-3, 41, -6, 33);
    ctx.lineTo(-11, 24); ctx.quadraticCurveTo(-13, 20, -9, 19.5); ctx.lineTo(-3.6, 25); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,96,70,0.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(10, 15.5); ctx.lineTo(10, 21); ctx.moveTo(15.4, 17); ctx.lineTo(15.4, 22); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-0.6, 0.5, 1.6, 1, 0, 0, 7); ctx.fill();
    ctx.restore();
  };

  // 指の輪（よんでいるしるし）
  Li.drawCall = function (ctx, x, y, time) {
    const k = G.L.K;
    for (let i = 0; i < 3; i++) {
      const p = ((time * 1.2 + i / 3) % 1), r = (12 + p * 50) * k;
      ctx.strokeStyle = `rgba(255,250,220,${0.55 * (1 - p)})`; ctx.lineWidth = 3 * k;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,250,220,0.5)'; ctx.beginPath(); ctx.ellipse(x, y, 9 * k, 4.5 * k, 0, 0, 7); ctx.fill();
  };
  Li.drawSparks = function (ctx) {
    const k = G.L.K;
    for (const s of Li.sparks) {
      const p = s.t / 0.7, r = (6 + p * 34) * k;
      ctx.strokeStyle = G.rgb(s.col, 0.8 * (1 - p)); ctx.lineWidth = 2.5 * k;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.5, 0, 0, 7); ctx.stroke();
    }
  };
  return Li;
})();
