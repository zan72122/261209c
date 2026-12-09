'use strict';
// ちびっこたち：見た目と動き
G.kids = (function () {
  const K = { list: [], nextId: 1, followers: [] };
  const SMOCK = [[150, 198, 236], [246, 172, 192], [172, 220, 176], [204, 184, 236], [255, 196, 150], [244, 244, 238], [140, 210, 220]];
  const BOTTOM = [[52, 64, 104], [204, 72, 84], [112, 112, 124], [82, 112, 164], [236, 130, 160]];
  const HAIR = [[34, 26, 22], [56, 38, 28], [78, 54, 38], [44, 32, 26]];
  const SKIN = [[255, 224, 200], [246, 208, 180], [236, 196, 164], [250, 216, 188]];
  const SHOE = [[220, 64, 70], [70, 110, 200], [250, 150, 180], [245, 245, 245], [250, 200, 60], [90, 170, 120]];
  const PARKHAT = [[245, 245, 240], [240, 150, 176], [110, 160, 225], [140, 200, 150]];

  K.spawn = function (o) {
    const k = {
      id: K.nextId++, x: o.x, y: o.y, vx: 0, vy: 0, tx: o.x, ty: o.y,
      face: o.face || 1, side: 0.5, back: 0, phase: Math.random() * 6, walk: 0,
      state: 'enter', st: 0, t: Math.random() * 10, path: o.path || [], pi: 0,
      fruit: null, ready: false, pose: 'swing', poseT: 0, jump: 0, jv: 0,
      blink: 0, blinkT: G.rand(1, 4), think: G.rand(0.5, 2), spd: G.rand(0.9, 1.12),
      parade: !!o.parade, cheer: 0, fade: o.fade ? 0 : 1, look: 0, slot: 0, pushCD: 0,
      pal: {
        smock: G.pick(SMOCK), bottom: G.pick(BOTTOM), hair: G.pick(HAIR), skin: G.pick(SKIN), shoe: G.pick(SHOE),
        hat: o.hat || (o.yochien ? [248, 206, 44] : G.pick(PARKHAT)),
        style: G.pick(['short', 'bob', 'twin', 'pony', 'short', 'twin']), skirt: Math.random() < 0.45,
        tie: G.pick([[240, 90, 120], [90, 160, 230], [250, 200, 60]])
      }
    };
    K.list.push(k); return k;
  };

  // ───────── 見た目 ─────────
  K.drawShadow = function (ctx, k, light) {
    if (k.state === 'ride') return;
    ctx.globalAlpha = k.fade;
    const s = k.sc || G.L.scaleAt(k.y), u = G.L.A * s, j = G.clamp(1 - k.jump / 30, 0.5, 1);
    ctx.fillStyle = `rgba(60,40,20,${(0.15 + 0.17 * light) * j})`;
    ctx.beginPath(); ctx.ellipse(k.x - 5 * u * light, k.y + 0.6 * u, 10 * u * j, 3.2 * u * j, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  };

  function arm(ctx, P, sx, sy, hx, hy) {
    ctx.strokeStyle = G.rgb(P.skin); ctx.lineWidth = 3.1;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = G.rgb(P.smock); ctx.lineWidth = 3.9;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (hx - sx) * 0.42, sy + (hy - sy) * 0.42); ctx.stroke();
    ctx.fillStyle = G.rgb(P.skin); ctx.beginPath(); ctx.arc(hx, hy, 1.9, 0, 7); ctx.fill();
  }

  K.draw = function (ctx, k, time) {
    const L = G.L, s = k.sc || L.scaleAt(k.y), u = L.A * s, P = k.pal;
    const walk = k.walk, sw = Math.sin(k.phase), bob = Math.abs(Math.cos(k.phase)) * 1.2 * walk;
    const side = k.side, face = k.face, back = k.back > 0.5;
    const breath = Math.sin(time * 2.2 + k.id) * 0.35;
    const by = -bob + (k.state === 'ride' ? 0 : 0);
    ctx.save();
    if (k.fade < 1) ctx.globalAlpha = G.smooth(k.fade);
    ctx.translate(k.x, k.y - k.jump * u);
    ctx.scale(u, u);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const sitting = k.state === 'ride';
    // 足
    for (let i = 0; i < 2; i++) {
      const sg = i ? 1 : -1, s2 = i ? -sw : sw;
      if (sitting) {
        const fx = face * (6 + i * 2), fy = -8 + i * 1.2 + Math.sin(time * 3 + i) * 0.6;
        ctx.strokeStyle = G.rgb(P.skin); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sg * 2, -15); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.fillStyle = G.rgb(P.shoe); ctx.beginPath(); ctx.ellipse(fx + face, fy + 1.5, 3, 1.8, 0, 0, 7); ctx.fill();
        continue;
      }
      const lift = Math.max(0, s2) * 2.6 * walk;
      const hipX = sg * 3.1 * (1 - side * 0.5);
      const footX = hipX + face * side * s2 * 3.8 * walk;
      const fy = -lift;
      ctx.strokeStyle = G.rgb(G.shade(P.skin, i ? 1 : 0.94)); ctx.lineWidth = 4.1;
      ctx.beginPath(); ctx.moveTo(hipX, -15 + by); ctx.lineTo(footX, fy - 4); ctx.stroke();
      ctx.strokeStyle = 'rgb(246,246,242)'; ctx.lineWidth = 4.3;
      ctx.beginPath(); ctx.moveTo(footX, fy - 5); ctx.lineTo(footX, fy - 2.6); ctx.stroke();
      ctx.fillStyle = G.rgb(P.shoe);
      ctx.beginPath(); ctx.ellipse(footX + face * side * 1.3, fy - 1.4, 3.1 + side * 0.9, 1.9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(footX + face * side * 1.3 + 0.8, fy - 2.3, 1.3, 0.5, 0, 0, 7); ctx.fill();
    }
    // 下の服
    ctx.fillStyle = G.rgb(P.bottom);
    ctx.beginPath();
    if (P.skirt) { ctx.moveTo(-7.5, -21 + by); ctx.lineTo(7.5, -21 + by); ctx.lineTo(10.5, -12.5 + by); ctx.quadraticCurveTo(0, -11 + by, -10.5, -12.5 + by); }
    else { ctx.moveTo(-8, -21 + by); ctx.lineTo(8, -21 + by); ctx.lineTo(8.6, -13 + by); ctx.lineTo(-8.6, -13 + by); }
    ctx.fill();
    // スモック
    const bTop = -36 + by + breath * 0.3;
    ctx.fillStyle = G.rgb(P.smock);
    ctx.beginPath(); ctx.moveTo(-6.2, bTop);
    ctx.quadraticCurveTo(-8.6, -29 + by, -10.2, -16.5 + by); ctx.quadraticCurveTo(0, -14 + by, 10.2, -16.5 + by);
    ctx.quadraticCurveTo(8.6, -29 + by, 6.2, bTop); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,20,60,0.12)';
    ctx.beginPath(); ctx.moveTo(-6.2, bTop); ctx.quadraticCurveTo(-8.6, -29 + by, -10.2, -16.5 + by);
    ctx.quadraticCurveTo(-6, -15.2 + by, -3, -15 + by); ctx.quadraticCurveTo(-4.5, -27 + by, -2.5, bTop); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.ellipse(4.5, -28 + by, 1.6, 6, -0.15, 0, 7); ctx.fill();
    if (!back) {
      ctx.fillStyle = 'rgb(250,250,246)';
      ctx.beginPath(); ctx.ellipse(face * side * 1.5, bTop + 0.6, 4.6, 1.9, 0, 0, 7); ctx.fill();
    }
    // 腕
    const shY = -33 + by;
    let hl, hr;
    if (k.pose === 'up' || k.pose === 'toss') {
      const tt = k.pose === 'toss' ? G.clamp(k.poseT / 0.3, 0, 1) : 0;
      hl = [-3.6 + face * tt * 4, -59 + by + tt * 8]; hr = [3.6 + face * tt * 4, -59 + by + tt * 8];
    } else if (k.pose === 'cheer') {
      const w = Math.sin(time * 14 + k.id) * 2;
      hl = [-11, -54 + by + w]; hr = [11, -54 + by - w];
    } else if (k.pose === 'reach') {
      hl = [-3 + face * side * 5, -16 + by]; hr = [3 + face * side * 5, -15 + by];
    } else if (sitting) {
      hl = [face * 7 - 2, -30]; hr = [face * 7 + 2, -30];
    } else if (k.pose === 'wave') {
      const w = Math.sin(time * 10 + k.id) * 3;
      hl = [-7.8, -21 + by]; hr = [11 + w * 0.4, -50 + by + w];
    } else {
      const as = -face * side * sw * 3.2 * walk;
      hl = [-7.6 + as, -20.5 + by + (1 - side) * sw * 0.8 * walk]; hr = [7.6 + as * (side > 0.5 ? -1 : 1), -20.5 + by - (1 - side) * sw * 0.8 * walk];
    }
    arm(ctx, P, -5.8, shY, hl[0], hl[1]);
    arm(ctx, P, 5.8, shY, hr[0], hr[1]);
    // 頭
    const hx = face * side * 0.7, hy = -46.5 + by + breath * 0.4;
    ctx.fillStyle = G.rgb(P.hair);
    if (P.style === 'bob' || back) { ctx.beginPath(); ctx.ellipse(hx, hy + 1.5, 11, 10.2, 0, 0, 7); ctx.fill(); }
    if (P.style === 'twin') {
      for (const sx of [-1, 1]) {
        ctx.fillStyle = G.rgb(P.hair); ctx.beginPath(); ctx.ellipse(hx + sx * 11.2, hy + 4, 3, 4.2, sx * 0.4, 0, 7); ctx.fill();
        ctx.fillStyle = G.rgb(P.tie); ctx.beginPath(); ctx.arc(hx + sx * 10, hy + 1, 1.5, 0, 7); ctx.fill();
      }
    } else if (P.style === 'pony') {
      ctx.fillStyle = G.rgb(P.hair); ctx.beginPath(); ctx.ellipse(hx - face * 10.5, hy + 3, 3.4, 5.2, -face * 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = G.rgb(P.tie); ctx.beginPath(); ctx.arc(hx - face * 9, hy - 1, 1.5, 0, 7); ctx.fill();
    }
    const sk = ctx.createRadialGradient(hx + 3, hy - 4, 1, hx, hy, 11);
    sk.addColorStop(0, G.rgb(G.mix(P.skin, [255, 255, 255], 0.25))); sk.addColorStop(1, G.rgb(G.shade(P.skin, 0.9)));
    ctx.fillStyle = sk; ctx.beginPath(); ctx.arc(hx, hy, 10, 0, 7); ctx.fill();
    if (back) {
      ctx.fillStyle = G.rgb(P.hair); ctx.beginPath(); ctx.ellipse(hx, hy - 0.5, 10.6, 9.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(hx + 3, hy - 3, 4, 2.4, -0.4, 0, 7); ctx.fill();
    } else {
      // 耳
      ctx.fillStyle = G.rgb(G.shade(P.skin, 0.95));
      if (side < 0.7 || face < 0) { ctx.beginPath(); ctx.arc(hx + 9.6 - side * face * 3, hy + 1, 2, 0, 7); ctx.fill(); }
      if (side < 0.7 || face > 0) { ctx.beginPath(); ctx.arc(hx - 9.6 - side * face * 3, hy + 1, 2, 0, 7); ctx.fill(); }
      // 前髪
      ctx.fillStyle = G.rgb(P.hair);
      ctx.beginPath(); ctx.moveTo(hx - 10, hy - 2); ctx.quadraticCurveTo(hx - 10, hy - 10, hx, hy - 10.5);
      ctx.quadraticCurveTo(hx + 10, hy - 10, hx + 10, hy - 2);
      const fx0 = hx + face * side * 2;
      ctx.quadraticCurveTo(fx0 + 6, hy - 5.5, fx0 + 3, hy - 4.5); ctx.quadraticCurveTo(fx0, hy - 6, fx0 - 3, hy - 4.2);
      ctx.quadraticCurveTo(fx0 - 6, hy - 5.5, hx - 10, hy - 2); ctx.fill();
      // 顔
      const fx = hx + face * side * 3.2 + k.look;
      const sp = 3.5 * (1 - side * 0.2), ey = hy + 0.8;
      if (k.blink > 0) {
        ctx.strokeStyle = 'rgb(50,34,26)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(fx - sp - 1.3, ey); ctx.lineTo(fx - sp + 1.3, ey); ctx.moveTo(fx + sp - 1.3, ey); ctx.lineTo(fx + sp + 1.3, ey); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgb(40,28,22)';
        ctx.beginPath(); ctx.ellipse(fx - sp, ey, 1.35, 1.75, 0, 0, 7); ctx.ellipse(fx + sp, ey, 1.35, 1.75, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(fx - sp + 0.45, ey - 0.6, 0.45, 0, 7); ctx.arc(fx + sp + 0.45, ey - 0.6, 0.45, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,120,120,0.32)';
      ctx.beginPath(); ctx.arc(fx - sp - 2.3, ey + 3.6, 2, 0, 7); ctx.arc(fx + sp + 2.3, ey + 3.6, 2, 0, 7); ctx.fill();
      if (k.pose === 'cheer' || k.cheer > 0) {
        ctx.fillStyle = 'rgb(176,60,60)'; ctx.beginPath(); ctx.ellipse(fx, ey + 5, 1.7, 1.4, 0, 0, 7); ctx.fill();
      } else {
        ctx.strokeStyle = 'rgb(150,70,60)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(fx, ey + 3.6, 1.6, 0.25, Math.PI - 0.25); ctx.stroke();
      }
    }
    // 帽子の影
    ctx.fillStyle = 'rgba(80,40,20,0.13)';
    ctx.beginPath(); ctx.ellipse(hx, hy - 6.5, 9.4, 2.6, 0, 0, 7); ctx.fill();
    // 帽子
    const H = P.hat, cy = hy - 9.2;
    ctx.fillStyle = G.rgb(G.shade(H, 0.8));
    ctx.beginPath(); ctx.ellipse(hx, cy + 1.2, 13.4, 3.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = G.rgb(G.mix(H, [255, 255, 255], 0.12));
    ctx.beginPath(); ctx.ellipse(hx, cy + 0.2, 13, 3.1, 0, Math.PI, Math.PI * 2); ctx.fill();
    const hg = ctx.createLinearGradient(hx - 8, 0, hx + 8, 0);
    hg.addColorStop(0, G.rgb(G.shade(H, 0.82))); hg.addColorStop(0.65, G.rgb(G.mix(H, [255, 255, 255], 0.25))); hg.addColorStop(1, G.rgb(H));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(hx - 8.6, cy + 0.4); ctx.bezierCurveTo(hx - 8.6, cy - 10.5, hx + 8.6, cy - 10.5, hx + 8.6, cy + 0.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = G.rgb(G.shade(H, 0.75)); ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(hx - 8.4, cy - 1); ctx.quadraticCurveTo(hx, cy + 0.4, hx + 8.4, cy - 1); ctx.stroke();
    ctx.restore();
  };

  // ───────── 動き ─────────
  K.available = k => k.state === 'idle' || k.state === 'follow' || (k.state === 'enter' && !k.parade && k.pi > 0);

  K.release = function (k) {
    if (k.fruit) {
      const f = k.fruit;
      f.claim = f.claim.filter(c => c !== k);
      f.carriers = f.carriers.filter(c => c !== k);
    }
    k.fruit = null; k.ready = false;
  };
  K.goFruit = function (k, f) {
    K.release(k);
    if (k.state === 'follow') K.followers = K.followers.filter(c => c !== k);
    k.fruit = f; k.state = 'toFruit'; k.st = 0; k.ready = false;
    k.slot = f.claim.length; f.claim.push(k);
  };
  K.need = f => {
    const w = G.FT[f.type].w;
    return Math.max(0, (w === 1 ? 1 : w + 1) - f.claim.length);
  };
  K.findFruit = function (x, y, maxD, prioOnly) {
    let best = null, bs = Infinity;
    for (const f of G.fruits.list) {
      if (f.state !== 'ground' || K.need(f) <= 0) continue;
      if (prioOnly && !f.prio) continue;
      const d = Math.sqrt(G.d2(x, y, f.x, f.y));
      if (d > maxD && !f.prio) continue;
      const sc = d - (f.prio ? 600 : 0) - (f.claim.length ? 120 : 0);
      if (sc < bs) { bs = sc; best = f; }
    }
    return best;
  };
  K.dispatch = function (f) {
    f.ring = 1; f.prio = 1;
    let need = K.need(f) + (G.FT[f.type].w > 1 ? 1 : 0);
    const cands = K.list.filter(K.available).sort((a, b) => G.d2(a.x, a.y, f.x, f.y) - G.d2(b.x, b.y, f.x, f.y));
    for (const k of cands) { if (need-- <= 0) break; K.goFruit(k, f); k.jv = 45; }
    return cands.length > 0;
  };

  function detour(x, y, tx, ty) {
    const L = G.L, half = L.ssLen / 2 + 16 * L.A * L.ssS;
    const s1 = y - L.ssY, s2 = ty - L.ssY;
    if (s1 * s2 < 0) {
      const t = s1 / (s1 - s2), cx = x + (tx - x) * t;
      if (Math.abs(cx - L.ssX) < half) return { x: L.ssX + (cx < L.ssX ? -half : half), y: L.ssY + Math.sign(s1) * 3 };
    }
    return null;
  }

  function moveTo(k, tx, ty, speed, dt) {
    const dd = detour(k.x, k.y, tx, ty);
    if (dd) { tx = dd.x; ty = dd.y; }
    const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
    let vx = 0, vy = 0;
    if (d > 1) { const v = Math.min(speed, d * 4); vx = dx / d * v; vy = dy / d * v; }
    k.vx = G.approach(k.vx, vx, 10, dt); k.vy = G.approach(k.vy, vy, 10, dt);
    return d;
  }

  K.update = function (dt, W) {
    const L = G.L, S = G.seesaw;
    for (const k of K.list) {
      k.t += dt; k.st += dt; k.think -= dt; k.pushCD -= dt;
      if (k.fade < 1) k.fade = Math.min(1, k.fade + dt * 2.5);
      k.blinkT -= dt; if (k.blinkT < 0) { k.blink = 0.13; k.blinkT = G.rand(2, 5.5); }
      if (k.blink > 0) k.blink -= dt;
      if (k.cheer > 0) k.cheer -= dt;
      if (k.jump > 0 || k.jv > 0) { k.jv -= 170 * dt; k.jump += k.jv * dt; if (k.jump <= 0) { k.jump = 0; k.jv = 0; } }
      const s = L.scaleAt(k.y), u = L.A * s;
      const base = 46 * u * k.spd * W.hustle;
      k.sc = 0;
      let carryControlled = false;
      switch (k.state) {
        case 'enter': {
          const p = k.path[k.pi];
          if (!p) { k.state = 'idle'; k.st = 0; k.think = G.rand(0.2, 1.5); break; }
          const d = moveTo(k, p.x, p.y, base * (k.parade ? 0.9 : 1.25), dt);
          if (d < 6 * u) { k.pi++; if (k.pi >= k.path.length && !k.parade) { k.state = 'idle'; k.st = 0; G.audio.arrive(); } }
          if (k.parade && k.pi >= k.path.length) { k.parade = false; k.state = 'idle'; k.st = 0; k.think = G.rand(0, 1.2); }
          k.pose = k.parade ? 'wave' : 'swing';
          if (k.parade && k.id % 3) k.pose = 'swing';
          break;
        }
        case 'idle': {
          k.pose = k.cheer > 0 ? 'cheer' : 'swing';
          if (k.think <= 0) {
            k.think = G.rand(0.8, 2.6) / W.hustle;
            const pf = K.findFruit(k.x, k.y, 9999, true);
            const f = pf || (Math.random() < W.autonomy ? K.findFruit(k.x, k.y, (200 + 400 * W.autonomy) * L.K, false) : null);
            if (f) { K.goFruit(k, f); break; }
            if (Math.random() < 0.55) {
              const a = Math.random() * 6.28, r = G.rand(15, 70) * u;
              const p = G.inPlaza(k.x + Math.cos(a) * r, k.y + Math.sin(a) * r * 0.5);
              k.tx = p.x; k.ty = p.y;
            }
            k.look = G.rand(-1.5, 1.5);
          }
          moveTo(k, k.tx, k.ty, base * 0.55, dt);
          break;
        }
        case 'follow': {
          const p = W.trailPoint((K.followers.indexOf(k) + 1) * 13 * L.A);
          if (!p) { k.state = 'idle'; break; }
          moveTo(k, p.x, p.y, base * 1.6, dt);
          k.pose = 'swing';
          break;
        }
        case 'toFruit': {
          const f = k.fruit;
          if (!f || f.dead || (f.state !== 'ground' && f.state !== 'carried' && f.state !== 'air') ||
            (f.state === 'carried' && f.carriers.length >= G.FT[f.type].w * 2)) {
            K.release(k); k.state = 'idle'; k.think = 0.2; break;
          }
          const w = G.FT[f.type].w, n = Math.max(1, f.claim.length);
          const ox = w === 1 ? 0 : (k.slot - (Math.min(n, 4) - 1) / 2) * 11 * u, oy = w === 1 ? 2 * u : (k.slot % 2 ? -2 : 2) * u;
          const tp = G.inPlaza(f.x + ox, f.y + oy);
          if (Math.abs(tp.x - L.ssX) < L.ssLen / 2 + 6 * u && Math.abs(tp.y - L.ssY) < 6 * u) tp.y = L.ssY + (tp.y < L.ssY ? -6 : 6) * u;
          const d = moveTo(k, tp.x, tp.y, base * 1.35, dt);
          k.pose = d < 10 * u ? 'reach' : 'swing';
          if (k.st > 25 || (k.ready && k.st > 16)) { K.release(k); k.state = 'idle'; k.think = G.rand(0.5, 2); break; }
          if (k.ready && k.st > 3 && f.state === 'ground') f.prio = 1;
          if (d < 7 * u) {
            if (f.state === 'carried') { f.carriers.push(k); k.state = 'carry'; k.pose = 'up'; }
            else if (f.state === 'ground') {
              k.ready = true;
              const ready = f.claim.filter(c => c.ready);
              if (ready.length >= w) G.carry.start(f, ready, W);
            }
          }
          break;
        }
        case 'carry': carryControlled = true; k.pose = 'up'; break;
        case 'toss':
          k.poseT += dt; k.pose = 'toss';
          k.vx *= 0.8; k.vy *= 0.8;
          if (k.poseT > 0.35) {
            k.state = 'idle'; k.cheer = 0.6; k.jv = 38; k.think = G.rand(0.6, 1.4);
            const p = G.inPlaza(k.x + G.rand(-50, 50) * u, k.y + G.rand(30, 70) * u * (k.y < L.ssY ? -0.5 : 1)); k.tx = p.x; k.ty = p.y;
          }
          break;
        case 'cheer':
          k.pose = 'cheer'; k.vx *= 0.9; k.vy *= 0.9;
          if (k.st > k.cheerT) { k.state = 'idle'; k.think = G.rand(0, 1); }
          break;
        case 'toSeat': {
          const side = k.seat, px = L.ssX + side * (L.ssLen / 2 - 18 * L.A * L.ssS), py = L.ssY + 6 * L.A * L.ssS;
          const d = moveTo(k, px, py, base, dt); k.pose = 'swing';
          if (S.riders[side > 0 ? 1 : 0] !== k) { k.state = 'idle'; break; }
          if (d < 5 * u) { k.state = 'ride'; k.st = 0; k.rideT = G.rand(9, 16); k.face = -side; }
          break;
        }
        case 'ride': {
          const side = k.seat, p = S.plankPoint(side * (S.geo.len / 2 - 18 * S.geo.k), 3 * S.geo.k);
          k.x = p.x; k.y = p.y + 13 * L.A * L.ssS; k.vx = 0; k.vy = 0; k.sc = L.ssS; k.side = 1; k.back = 0; k.face = -side;
          k.pose = 'ride'; k.walk = 0;
          const down = S.th * side >= S.geo.max * 0.97;
          if (down && Math.abs(S.w) < 0.35 && k.pushCD <= 0) { S.w = -side * G.rand(1.0, 1.25); k.pushCD = 0.8; k.jv = 20; G.audio.creak(); }
          if (k.st > k.rideT && down) {
            S.riders[side > 0 ? 1 : 0] = null; k.state = 'idle'; k.y = L.ssY + 12 * u; k.x = p.x; k.think = 1;
          }
          continue;
        }
      }
      if (carryControlled) continue;
      // 押し合わない
      for (const o of K.list) {
        if (o === k || o.state === 'ride' || o.state === 'carry') continue;
        const dx = k.x - o.x, dy = (k.y - o.y) * 2, d2 = dx * dx + dy * dy, m = 9 * u;
        if (d2 < m * m && d2 > 0.01) { const d = Math.sqrt(d2), p = (m - d) / m * 40 * u; k.vx += dx / d * p * dt * 6; k.vy += dy / d * p * dt * 3; }
      }
      k.x += k.vx * dt; k.y += k.vy * dt;
      if (k.state !== 'enter') { const p = G.inPlaza(k.x, k.y); k.x = p.x; k.y = p.y; }
      // シーソーの板にめりこまない
      const half = L.ssLen / 2 + 6 * u;
      if (Math.abs(k.x - L.ssX) < half && Math.abs(k.y - L.ssY) < 5 * u) k.y = L.ssY + (k.y < L.ssY ? -5 : 5) * u;
      K.animate(k, dt, u);
    }
  };

  K.animate = function (k, dt, u) {
    const sp = Math.hypot(k.vx, k.vy);
    k.walk = G.approach(k.walk, G.clamp(sp / (25 * u), 0, 1), 8, dt);
    const prev = k.phase;
    k.phase += sp / (8.5 * u) * dt * Math.PI * 0.5;
    if (Math.floor(prev / Math.PI) !== Math.floor(k.phase / Math.PI) && sp > 8 * u && k.state !== 'ride') {
      G.scene.footprint(k.x + (Math.floor(k.phase / Math.PI) % 2 ? 2 : -2) * u, k.y, G.L.scaleAt(k.y));
    }
    if (sp > 6 * u) {
      const nx = k.vx / sp, ny = k.vy / sp;
      if (Math.abs(nx) > 0.2) k.face = nx > 0 ? 1 : -1;
      k.side = G.approach(k.side, Math.abs(nx), 6, dt);
      k.back = G.approach(k.back, ny < -0.55 ? 1 : 0, 8, dt);
    } else {
      k.side = G.approach(k.side, 0.35, 2, dt);
      k.back = G.approach(k.back, 0, 4, dt);
    }
  };
  return K;
})();

// 運ぶ（ひとりでも、みんなでも）
G.carry = (function () {
  const C = { list: [] };
  C.start = function (f, kids, W) {
    const L = G.L, S = G.seesaw;
    f.state = 'carried'; f.prio = 0; f.ring = 0;
    f.carriers = kids.slice();
    for (const k of kids) { k.state = 'carry'; k.pose = 'up'; }
    f.claim = f.claim.filter(k => k.state === 'toFruit' || k.state === 'carry');
    const behind = f.y < L.ssY;
    const lim = S.geo.stop * 0.82;
    const uu = G.clamp((f.x - L.ssX) * 0.55 + G.rand(-25, 25) * L.A, -lim, lim);
    const sp = { u: uu, x: L.ssX + uu * Math.cos(S.th), y: L.ssY + (behind ? -9 : 14) * L.A * L.ssS };
    f.spot = sp;
    G.audio.pop(G.FT[f.type].w > 1 ? 0.8 : 1.1);
    C.list.push(f);
  };
  C.update = function (dt, W) {
    const L = G.L;
    for (const f of C.list) {
      if (f.state !== 'carried') { f.done = true; continue; }
      const w = G.FT[f.type].w;
      f.carriers = f.carriers.filter(k => k.state === 'carry' && k.fruit === f);
      const n = f.carriers.length;
      const s = L.scaleAt(f.y), u = L.A * s, r = G.FT[f.type].r * u;
      if (n < w) {
        f.state = 'ground'; f.z = 0; f.done = true;
        for (const k of f.carriers) { k.state = 'toFruit'; k.ready = false; }
        continue;
      }
      const sp = 46 * u * W.hustle * (w === 1 ? 0.95 : G.clamp(0.45 + 0.28 * n / w, 0.5, 1.15));
      let tx = f.spot.x, ty = f.spot.y;
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy);
      let vx = 0, vy = 0;
      if (d < 3 * u) {
        C.toss(f); continue;
      } else { const v = Math.min(sp, d * 5); vx = dx / d * v; vy = dy / d * v; }
      f.x += vx * dt; f.y += vy * dt;
      f.z = 58.5 * u + r * 0.25 + Math.abs(Math.sin(f.t * 9)) * 0.8 * u;
      f.rot = Math.sin(f.t * 4) * 0.08;
      f.carriers.forEach((k, i) => {
        const ox = n === 1 ? 0 : (i - (n - 1) / 2) * 10.5 * u, oy = n === 1 ? -0.5 * u : (i % 2 ? -1.6 : 1.4) * u;
        k.x = f.x + ox; k.y = f.y + oy; k.vx = vx; k.vy = vy;
        G.kids.animate(k, dt, u);
      });
    }
    C.list = C.list.filter(f => !f.done);
  };
  C.toss = function (f) {
    const S = G.seesaw, L = G.L, u = L.A * L.scaleAt(f.y), r = G.FT[f.type].r * u;
    const target = f.spot.u;
    f.state = 'thrown'; f.vr = G.rand(-6, 6); f.done = true;
    f.fl = {
      t: 0, dur: 0.42, x0: f.x, y0: f.y - r * 0.8 - f.z, h: 16 * u,
      end: () => S.plankPoint(target, G.FT[f.type].r * S.geo.k * 0.85),
      done: ff => { S.land(ff, target); G.world.onDeliver(ff); }
    };
    for (const k of f.carriers) { k.state = 'toss'; k.poseT = 0; k.fruit = null; k.ready = false; }
    f.carriers = []; f.claim = [];
  };
  return C;
})();
