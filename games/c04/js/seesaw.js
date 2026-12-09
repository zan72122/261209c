'use strict';
// シーソー：板の傾き・タイヤへの「とん」・板の上を転がる木の実・両端の実の山
G.seesaw = (function () {
  const S = { th: 0, w: 0, board: [], piles: [[], []], bumpCount: 0, playerPush: 0, lastBump: 0, riders: [null, null] };
  let geo = {};

  S.layout = function () {
    const L = G.L, k = L.A * L.ssS;
    geo = {
      k, len: L.ssLen, px: L.ssX, gy: L.ssY,
      hp: 40 * k, thick: 7 * k, depth: 6 * k, tire: 9 * k,
    };
    geo.py = geo.gy - geo.hp;
    geo.max = Math.asin(G.clamp((geo.hp - geo.thick * 0.5 - geo.tire) / (geo.len / 2), 0.05, 0.4));
    geo.stop = geo.len / 2 - 34 * k;     // 取っ手の位置
    geo.handle = geo.len / 2 - 30 * k;
    if (!S.inited) { S.th = geo.max; S.inited = true; }
    S.th = G.clamp(S.th, -geo.max, geo.max);
    S.geo = geo;
    // 実の山のすき間を計算
    S.slots = [-1, 1].map(side => {
      const out = [], bx = geo.px + side * (geo.len / 2 + 2 * k), by = geo.gy + 16 * k, sp = 10 * k;
      let layer = 0, n = 7, i = 0;
      while (out.length < 64) {
        for (let j = 0; j < n && out.length < 64; j++) {
          const ox = (j - (n - 1) / 2) * sp;
          out.push({ x: bx + ox + side * layer * 1.5 * k, y: by + (layer % 2 ? -2 : 1) * k + (j % 2) * 2 * k, z: layer * sp * 0.62 + (i++ % 3) * 0.6 * k });
        }
        layer++; n = Math.max(2, n - 1);
        if (layer > 6) { layer = 0; n = 6; }
      }
      return out;
    });
  };

  // 板の上の点(u)の画面座標
  function plankPoint(u, lift) {
    const c = Math.cos(S.th), s = Math.sin(S.th);
    const ly = -geo.thick / 2 - geo.depth * 0.5 - (lift || 0);
    return { x: geo.px + u * c - ly * s, y: geo.py + u * s + ly * c };
  }
  S.plankPoint = plankPoint;

  // たたいたとき
  S.push = function (side) {
    let dir = S.th > geo.max * 0.3 ? -1 : S.th < -geo.max * 0.3 ? 1 : (side || 1);
    const tq = Math.abs(torque());
    S.w = dir * (1.0 + Math.sqrt(tq * 0.8));
    S.playerPush = 1.2;
    G.audio.creak();
  };

  function torque() {
    let t = 0;
    for (const f of S.board) t += G.FT[f.type].m * (f.u / (geo.len / 2));
    for (const r of S.riders) if (r && r.state === 'ride') t += r.seat * 10;
    return t * 0.09;
  }

  S.update = function (dt, world) {
    const prev = S.th;
    const a = torque() * 2.2 * Math.cos(S.th);
    S.w += a * dt;
    S.w *= Math.exp(-0.25 * dt);
    S.th += S.w * dt;
    if (S.playerPush > 0) S.playerPush -= dt;
    if (S.th > geo.max || S.th < -geo.max) {
      const side = S.th > 0 ? 1 : -1;
      S.th = side * geo.max;
      const imp = Math.abs(S.w);
      if (imp > 0.22 && S.w * side > 0) bump(side, imp, world);
      S.w = S.w * side > 0 ? -S.w * 0.28 : S.w;
      if (Math.abs(S.w) < 0.08) S.w = 0;
    }
    S.rate = Math.abs(S.th - prev) / Math.max(dt, 1e-3);
    updateBoard(dt);
  };

  function bump(side, imp, world) {
    G.audio.thump(imp * 0.9);
    const p = plankPoint(side * geo.len * 0.47, 0);
    G.life.dust(p.x, geo.gy, imp);
    S.lastBump = world.time;
    for (const f of S.board) {
      const near = 0.3 + Math.abs(f.u) / (geo.len / 2);
      f.vh += imp * near * 230 * geo.k * G.rand(0.7, 1.2);
    }
    if (S.playerPush > 0) { S.playerPush = 0; S.bumpCount++; world.onBump(side, imp); }
    else if (S.riders[0] || S.riders[1]) world.onRideBump(side);
    // 低い側の端の実をときどき山へこぼす
    const cap = capacity();
    let over = S.board.length - cap * 0.6;
    const ends = S.board.filter(f => f.u * side > geo.stop * 0.55).sort((a, b) => b.u * side - a.u * side);
    for (const f of ends) { if (over-- <= 0) break; if (Math.random() < 0.7) spill(f, side); }
  }

  function capacity() {
    const r = G.FT.donguri.r * geo.k * 2.1;
    return Math.floor((geo.stop * 2) / r);
  }

  S.land = function (f, u) {
    f.state = 'board'; f.u = G.clamp(u, -geo.stop + 4, geo.stop - 4); f.h = 6 * geo.k; f.vu = 0; f.vh = 0;
    S.board.push(f);
    G.audio.knock(f.type === 'kaki' ? 0.8 : 1.1);
    if (S.board.length > capacity()) {
      const side = S.th >= 0 ? 1 : -1;
      const end = S.board.slice().sort((a, b) => b.u * side - a.u * side)[0];
      spill(end, side);
    }
  };

  function spill(f, side) {
    S.board = S.board.filter(b => b !== f);
    const pile = S.piles[side > 0 ? 1 : 0], slots = S.slots[side > 0 ? 1 : 0];
    let idx = pile.length;
    if (idx >= slots.length) {
      idx = (Math.random() * slots.length) | 0;
      const old = pile[idx]; if (old) old.dead = true;
    }
    const slot = slots[idx];
    const from = plankPoint(f.u, f.h + G.FT[f.type].r * geo.k);
    f.state = 'toPile'; f.vr = side * 9;
    f.fl = {
      t: 0, dur: 0.5, x0: from.x, y0: from.y, h: 18 * geo.k,
      end: () => ({ x: slot.x, y: slot.y - slot.z - G.FT[f.type].r * geo.k * 0.8 }),
      done: ff => { ff.state = 'pile'; ff.x = slot.x; ff.y = slot.y; ff.z = slot.z; ff.slot = idx; G.audio.tick(); }
    };
    pile[idx] = f;
  }

  function updateBoard(dt) {
    const c = Math.cos(S.th), s = Math.sin(S.th), g = 1500 * G.L.K;
    for (const f of S.board) {
      const r = G.FT[f.type].r * geo.k, roll = f.type === 'kaki' ? 0.45 : f.type === 'matsu' ? 0.35 : 0.62;
      if (f.h <= 0.01) f.vu += g * s * roll * dt;
      f.vu *= Math.exp(-(f.h > 0 ? 0.2 : 1.6) * dt);
      f.u += f.vu * dt;
      f.rot += f.vu * dt / r;
      f.vh -= g * c * dt; f.h += f.vh * dt;
      if (f.h < 0) { if (f.vh < -60 * geo.k) G.audio.tick(); f.h = 0; f.vh = f.vh < -60 * geo.k ? -f.vh * 0.3 : 0; }
      if (f.u > geo.stop - r) { f.u = geo.stop - r; f.vu = -f.vu * 0.2; }
      if (f.u < -geo.stop + r) { f.u = -geo.stop + r; f.vu = -f.vu * 0.2; }
    }
    // となり同士が重ならないように
    const b = S.board.slice().sort((a, b2) => a.u - b2.u);
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < b.length - 1; i++) {
        const A = b[i], B = b[i + 1];
        const min = (G.FT[A.type].r + G.FT[B.type].r) * geo.k * 0.92;
        const d = B.u - A.u;
        if (d < min && Math.abs(A.h - B.h) < min) {
          const push = (min - d) * 0.5;
          A.u -= push; B.u += push;
          const av = (A.vu + B.vu) * 0.5; A.vu = av; B.vu = av;
        }
      }
      for (const f of b) {
        const r = G.FT[f.type].r * geo.k;
        f.u = G.clamp(f.u, -geo.stop + r, geo.stop - r);
      }
    }
  }

  S.hit = function (x, y) {
    const pad = 26 * geo.k;
    if (x < geo.px - geo.len / 2 - pad || x > geo.px + geo.len / 2 + pad) return 0;
    const top = Math.min(geo.py - geo.len / 2 * Math.abs(Math.sin(S.th)), geo.py) - 40 * geo.k;
    if (y < top || y > geo.gy + 22 * geo.k) return 0;
    return x < geo.px ? -1 : 1;
  };

  S.drawShadow = function (ctx, light) {
    const a = 0.14 + 0.2 * light;
    ctx.fillStyle = `rgba(60,40,20,${a})`;
    ctx.beginPath(); ctx.ellipse(geo.px - 8 * geo.k * light, geo.gy + 3 * geo.k, geo.len * 0.52, 7 * geo.k, 0, 0, 7); ctx.fill();
  };

  S.drawPile = function (ctx, side) {
    const pile = S.piles[side > 0 ? 1 : 0];
    // 下の段から順に
    const order = pile.map((f, i) => ({ f, i })).filter(o => o.f && o.f.state === 'pile').sort((a, b) => (a.f.z - b.f.z) || (a.f.y - b.f.y));
    for (const o of order) {
      const f = o.f, r = G.FT[f.type].r * geo.k;
      G.drawFruit(ctx, f.type, f.x, f.y - f.z - r * 0.8, r, f.rot);
    }
  };

  function drawTire(ctx, x) {
    const k = geo.k, y = geo.gy, w = 15 * k, h = geo.tire;
    ctx.fillStyle = 'rgb(38,38,40)';
    ctx.beginPath(); ctx.ellipse(x, y, w, h * 1.05, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgb(62,62,64)';
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.55, h * 0.55, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgb(28,26,24)';
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.4, h * 0.36, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.2 * k;
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.85, h * 0.9, 0, Math.PI * 1.15, Math.PI * 1.7); ctx.stroke();
    ctx.fillStyle = 'rgba(120,96,70,0.6)';
    ctx.fillRect(x - w, y - 1, w * 2, 2.5 * k);
  }

  S.draw = function (ctx, t) {
    const k = geo.k;
    drawTire(ctx, geo.px - geo.len * 0.47);
    drawTire(ctx, geo.px + geo.len * 0.47);
    // 支点の台（奥側の脚）
    const legW = 20 * k;
    ctx.strokeStyle = 'rgb(46,106,70)'; ctx.lineWidth = 5 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(geo.px - legW * 0.8, geo.gy - 4 * k); ctx.lineTo(geo.px - 2 * k, geo.py + 2 * k);
    ctx.lineTo(geo.px + legW * 0.8, geo.gy - 4 * k); ctx.stroke();
    // 板
    ctx.save(); ctx.translate(geo.px, geo.py); ctx.rotate(S.th);
    const L2 = geo.len / 2, th = geo.thick, dp = geo.depth;
    // 上面
    const top = ctx.createLinearGradient(0, -th / 2 - dp, 0, -th / 2);
    top.addColorStop(0, 'rgb(214,170,112)'); top.addColorStop(1, 'rgb(190,142,88)');
    ctx.fillStyle = top;
    ctx.beginPath(); ctx.moveTo(-L2 + 2 * k, -th / 2 - dp); ctx.lineTo(L2 - 2 * k, -th / 2 - dp); ctx.lineTo(L2, -th / 2); ctx.lineTo(-L2, -th / 2); ctx.fill();
    // 側面（木目）
    const side = ctx.createLinearGradient(0, -th / 2, 0, th / 2);
    side.addColorStop(0, 'rgb(176,124,72)'); side.addColorStop(1, 'rgb(128,84,46)');
    ctx.fillStyle = side; ctx.fillRect(-L2, -th / 2, geo.len, th);
    ctx.strokeStyle = 'rgba(90,56,28,0.35)'; ctx.lineWidth = 0.8 * k;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-L2, -th / 2 + (i + 1) * th / 4);
      for (let x = -L2; x <= L2; x += 20 * k) ctx.lineTo(x, -th / 2 + (i + 1) * th / 4 + Math.sin(x * 0.05 + i * 2) * 0.7 * k);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,240,210,0.25)'; ctx.fillRect(-L2, -th / 2, geo.len, 1.2 * k);
    // 座席
    for (const sx of [-1, 1]) {
      const x0 = sx * (L2 - 18 * k);
      ctx.fillStyle = 'rgb(200,64,52)';
      ctx.beginPath(); ctx.roundRect(x0 - 17 * k, -th / 2 - dp - 4 * k, 34 * k, 5 * k + dp, 2 * k); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x0 - 16 * k, -th / 2 - dp - 4 * k, 32 * k, 1.4 * k);
      // 取っ手
      const hx = sx * geo.handle;
      ctx.strokeStyle = 'rgb(236,190,40)'; ctx.lineWidth = 3.2 * k; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx, -th / 2 - dp * 0.5); ctx.lineTo(hx, -th / 2 - 22 * k);
      ctx.moveTo(hx - 7 * k, -th / 2 - 22 * k); ctx.lineTo(hx + 7 * k, -th / 2 - 22 * k); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,230,0.6)'; ctx.lineWidth = 1 * k;
      ctx.beginPath(); ctx.moveTo(hx + 0.8 * k, -th / 2 - dp * 0.5); ctx.lineTo(hx + 0.8 * k, -th / 2 - 21 * k); ctx.stroke();
    }
    // 板の上の実
    for (const f of S.board) {
      const r = G.FT[f.type].r * k;
      G.drawFruit(ctx, f.type, f.u, -th / 2 - dp * 0.5 - r * 0.85 - f.h, r, f.rot);
    }
    ctx.restore();
    // 支点（手前側の脚と軸）
    ctx.strokeStyle = 'rgb(58,128,86)'; ctx.lineWidth = 5.5 * k;
    ctx.beginPath(); ctx.moveTo(geo.px - legW, geo.gy + 1 * k); ctx.lineTo(geo.px, geo.py + 3 * k); ctx.lineTo(geo.px + legW, geo.gy + 1 * k); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,240,210,0.35)'; ctx.lineWidth = 1.4 * k;
    ctx.beginPath(); ctx.moveTo(geo.px + 1 * k, geo.py + 5 * k); ctx.lineTo(geo.px + legW - 2 * k, geo.gy - 1 * k); ctx.stroke();
    ctx.fillStyle = 'rgb(70,74,78)'; ctx.beginPath(); ctx.arc(geo.px, geo.py + 2 * k, 4.2 * k, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgb(170,176,180)'; ctx.beginPath(); ctx.arc(geo.px - 0.8 * k, geo.py + 1.2 * k, 1.6 * k, 0, 7); ctx.fill();
  };
  return S;
})();
