'use strict';
// 全体の流れ：入力・時間・ひかり・大きな変化
(function () {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  let dpr = 1;
  const W = G.world = {
    time: 0, light: 0.06, cover: 0.92, wind: 0.15, hustle: 1, boost: 0, autonomy: 0.3,
    progress: 0, delivered: 0, eventAt: -1, seesawTaps: 0, fruitTaps: 0, lastInput: -100,
    dropT: 1.5, regrowT: 4, riderT: 6, fadeT: 0, cloudShadow: null, cloudT: 14,
    tasks: [], trail: [], dragId: null, pointers: new Map(), hintA: 0, hintX: 0, hintY: 0
  };

  // ───────── 画面サイズ ─────────
  let prev = null;
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const old = prev ? { ...G.L } : null;
    G.layout(w, h);
    G.scene.build(dpr);
    const oldLen = G.seesaw.geo ? G.seesaw.geo.len : 0;
    G.seesaw.layout();
    if (old) remap(old, oldLen);
    prev = true;
  }
  function remap(o, oldLen) {
    const L = G.L;
    const mx = x => x / o.W * L.W, my = y => L.gTop + (y - o.gTop) / (o.H - o.gTop) * (L.H - L.gTop);
    for (const k of G.kids.list) { k.x = mx(k.x); k.y = my(k.y); k.tx = mx(k.tx); k.ty = my(k.ty); k.path = k.path.map(p => ({ x: mx(p.x), y: my(p.y) })); }
    for (const f of G.fruits.list) {
      if (f.state === 'board') f.u *= G.seesaw.geo.len / (oldLen || 1);
      else if (f.state === 'pile') { const s = G.seesaw.slots[f.x < L.ssX ? 0 : 1][f.slot] || { x: f.x, y: f.y, z: f.z }; f.x = s.x; f.y = s.y; f.z = s.z; }
      else { f.x = mx(f.x); f.y = my(f.y); if (f.spot) { f.spot.x = mx(f.spot.x); f.spot.y = my(f.spot.y); } }
    }
    for (const b of G.life.birds) { b.x = mx(b.x); b.y = my(b.y); }
    G.life.leaves.length = 0;
  }
  window.addEventListener('resize', resize);

  function later(sec, fn) { W.tasks.push({ at: W.time + sec, fn }); }

  // ───────── はじまり ─────────
  function gatePath(end) {
    const L = G.L, k = L.K;
    return [{ x: L.gateX, y: L.gTop - 16 * k }, { x: L.gateX + G.rand(-6, 6) * k, y: L.gTop + 22 * k }, end];
  }
  function spawnKid(from, yochien) {
    const L = G.L, end = G.randomSpot(30 * L.K);
    let start, path;
    if (from === 'gate') { path = gatePath(end).slice(1); start = { x: L.gateX, y: L.gTop - 6 * L.K }; }
    else {
      const sx = from === 'left' ? -30 : L.W + 30, y = G.rand(L.ssY, L.H - 30 * L.K);
      start = { x: sx, y }; path = [{ x: from === 'left' ? 20 * L.K : L.W - 20 * L.K, y }, end];
    }
    const k = G.kids.spawn({ x: start.x, y: start.y, path, yochien, fade: from === 'gate', face: start.x < L.W / 2 ? 1 : -1 });
    k.state = 'enter';
    return k;
  }
  function init() {
    resize();
    const L = G.L;
    const spots = [[0.3, 0.75], [0.66, 0.68], [0.42, 0.2]];
    for (const s of spots) {
      const k = G.kids.spawn({ x: L.W * s[0], y: L.gTop + (L.H - L.gTop) * s[1] });
      k.state = 'idle'; k.path = [];
    }
    G.kids.list[0].face = 1; G.kids.list[1].face = -1;
    const seed = [['donguri', 0.14, 0.35], ['kuri', 0.22, 0.62], ['kaki', 0.84, 0.4], ['donguri', 0.75, 0.86], ['matsu', 0.3, 0.9], ['donguri', 0.9, 0.7]];
    for (const s of seed) G.fruits.make(s[0], L.W * s[1], L.gTop + (L.H - L.gTop) * s[2]);
    G.life.initBirds(4);
  }

  // ───────── 実が落ちる ─────────
  function dropFrom(tr, up) {
    const L = G.L, d = tr.def;
    let sx, sy, type;
    if (tr.kind === 'kaki') {
      const ripe = tr.fruits.filter(f => f.grow >= 0.95);
      if (!ripe.length) return up === undefined && W.eventAt >= 0 ? dropFrom(G.scene.trees[0]) : null;
      const tf = G.pick(ripe), i = tr.fruits.indexOf(tf), cl = tr.clusters[tf.ci];
      tr.fruits.splice(i, 1);
      sx = cl.x + tf.dx; sy = cl.y + tf.dy; type = 'kaki';
    } else {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * d.r * 0.7;
      sx = d.cx + Math.cos(a) * r; sy = d.cy + Math.sin(a) * r * 0.5; type = Math.random() < 0.75 ? 'donguri' : 'kuri';
    }
    const gx = G.clamp(sx + G.rand(-0.35, 0.35) * d.r + (up ? W.wind * 120 * L.K : 0), L.minX + 10, L.maxX - 10);
    const gy = G.rand(L.gTop + 24 * L.K, L.gTop + (L.H - L.gTop) * 0.75);
    return G.fruits.drop(type, sx, sy, gx, gy, up || 0);
  }
  function shakeTree(tr) {
    if (tr.shake > 0.5) return;
    tr.shake = 1;
    G.audio.rustle(1);
    G.life.leafBurst(tr, 6, W.wind);
    const n = 1 + (Math.random() * 2 | 0);
    for (let i = 0; i < n; i++) later(i * 0.14, () => dropFrom(tr, 0));
  }

  // ───────── 大きな変化：お日さまと、ようちえんの行列 ─────────
  function startEvent() {
    if (W.eventAt >= 0) return;
    W.eventAt = W.time;
    W.preLight = W.light; W.preCover = W.cover;
    const L = G.L;
    G.audio.whoosh();
    G.audio.jingle();
    for (const tr of G.scene.trees) { tr.shake = 1; G.life.leafBurst(tr, 30, 1); }
    // 実がたくさん降ってくる
    for (let i = 0; i < 28; i++) {
      later(0.5 + i * 0.07, () => {
        const p = G.randomSpot(20 * L.K);
        if (i % 4 === 3) {
          G.fruits.drop('matsu', p.x - G.rand(40, 160) * L.K, -20, p.x, p.y, 0);
        } else {
          const tr = G.scene.trees[i % 2];
          const d = tr.def, a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * d.r * 0.7;
          const type = tr.kind === 'kaki' ? (Math.random() < 0.6 ? 'kaki' : 'donguri') : (Math.random() < 0.7 ? 'donguri' : 'kuri');
          G.fruits.drop(type, d.cx + Math.cos(a) * r, d.cy + Math.sin(a) * r * 0.5, p.x, p.y, G.rand(100, 260) * L.K);
        }
      });
    }
    // ようちえんの子たちが列になってやってくる
    const P = [
      { x: L.gateX, y: L.gTop + 24 * L.K },
      { x: L.W * 0.16, y: L.ssY + (L.H - L.ssY) * 0.35 },
      { x: L.W * 0.34, y: L.H - 34 * L.K },
      { x: L.W * 0.6, y: L.H - 30 * L.K },
      { x: L.W * 0.8, y: L.ssY + (L.H - L.ssY) * 0.4 }
    ];
    for (let i = 0; i < 16; i++) {
      later(1.4 + i * 0.38, () => {
        const k = G.kids.spawn({ x: L.gateX, y: L.gTop - 6 * L.K, fade: true, path: P.map((p, j) => j < P.length - 1 ? { x: p.x + G.rand(-3, 3) * L.K, y: p.y + G.rand(-3, 3) * L.K } : G.inPlaza(p.x + G.rand(-90, 60) * L.A, p.y + G.rand(-30, 40) * L.A)), yochien: true, parade: true });
        k.state = 'enter'; k.spd = 1;
        if (i % 3 === 0) G.audio.arrive();
      });
    }
    later(0.9, () => {
      for (const k of G.kids.list) if (k.state === 'idle') { k.state = 'cheer'; k.st = 0; k.cheerT = G.rand(1.2, 2); k.jv = 55; }
    });
  }

  W.onBump = function (side, imp) {
    W.progress++; W.boost = Math.min(0.7, W.boost + 0.18);
    const cap = W.eventAt < 0 ? 9 : 64;
    if (G.kids.list.length < cap) {
      const from = G.pick(['gate', 'gate', 'left', 'right']);
      spawnKid(from, W.eventAt >= 0 || Math.random() < 0.3);
    }
    for (const k of G.kids.list) if (k.state === 'idle' && Math.random() < 0.5) { k.jv = 36; k.cheer = 0.5; }
  };
  W.onRideBump = function () { };
  W.onDeliver = function (f) {
    W.delivered++; W.progress++;
    G.life.spark(f.sx, f.sy, [255, 236, 170]);
  };

  // ───────── 指 ─────────
  W.trailPoint = function (dist) {
    const t = W.trail;
    if (!t.length) return null;
    for (let i = 1; i < t.length; i++) {
      if (t[i].d >= dist) {
        const a = t[i - 1], b = t[i], f = (dist - a.d) / Math.max(0.001, b.d - a.d);
        return { x: G.lerp(a.x, b.x, f), y: G.lerp(a.y, b.y, f) };
      }
    }
    const last = t[t.length - 1];
    return { x: last.x + Math.sin(dist) * 6, y: last.y + Math.cos(dist * 1.3) * 3 };
  };
  function pushTrail(x, y) {
    const p = G.inPlaza(x, Math.max(y, G.L.gTop + 12 * G.L.K));
    const t = W.trail;
    if (t.length && G.d2(t[0].x, t[0].y, p.x, p.y) < 9) { t[0].x = p.x; t[0].y = p.y; }
    else t.unshift({ x: p.x, y: p.y, d: 0 });
    for (let i = 1; i < t.length; i++) t[i].d = t[i - 1].d + Math.hypot(t[i].x - t[i - 1].x, t[i].y - t[i - 1].y);
    while (t.length > 2 && t[t.length - 1].d > 1400 * G.L.K) t.pop();
  }
  function pos(e) { return { x: e.clientX, y: e.clientY }; }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    G.audio.init();
    try { cv.setPointerCapture(e.pointerId); } catch (_) { }
    const p = pos(e);
    W.pointers.set(e.pointerId, { sx: p.x, sy: p.y, x: p.x, y: p.y, drag: false, t: W.time });
    W.lastInput = W.time;
  });
  cv.addEventListener('pointermove', e => {
    const P = W.pointers.get(e.pointerId);
    if (!P) return;
    const p = pos(e); P.x = p.x; P.y = p.y;
    if (!P.drag && Math.hypot(p.x - P.sx, p.y - P.sy) > 16 * G.L.K && W.dragId === null && P.sy > G.L.gTop - 20) {
      P.drag = true; W.dragId = e.pointerId; W.trail = []; pushTrail(P.sx, P.sy);
    }
    if (P.drag && W.dragId === e.pointerId) { pushTrail(p.x, p.y); W.lastInput = W.time; }
  });
  function end(e, cancel) {
    const P = W.pointers.get(e.pointerId);
    if (!P) return;
    W.pointers.delete(e.pointerId);
    if (P.drag && W.dragId === e.pointerId) {
      W.dragId = null;
      const fl = G.kids.followers.slice();
      G.kids.followers = [];
      for (const k of fl) {
        if (k.state !== 'follow') continue;
        k.state = 'idle'; k.tx = k.x; k.ty = k.y; k.think = 9;
        const f = G.kids.findFruit(k.x, k.y, 340 * G.L.K, false);
        if (f) G.kids.goFruit(k, f); else { k.cheer = 0.5; k.jv = 30; k.think = G.rand(1, 2.5); }
      }
      W.trail = [];
    } else if (!P.drag && !cancel) tap(P.x, P.y);
  }
  cv.addEventListener('pointerup', e => end(e, false));
  cv.addEventListener('pointercancel', e => end(e, true));
  cv.addEventListener('contextmenu', e => e.preventDefault());

  function tap(x, y) {
    const L = G.L;
    const side = G.seesaw.hit(x, y);
    if (side) { G.seesaw.push(side); W.seesawTaps++; return; }
    const f = G.fruits.hit(x, y, 40 * L.A);
    if (f) { G.kids.dispatch(f); W.fruitTaps++; G.audio.pop(1.3); return; }
    const b = G.life.birdHit(x, y);
    if (b) { G.life.scare(b, x); return; }
    const tr = G.scene.canopyHit(x, y);
    if (tr) { shakeTree(tr); return; }
    if (y > L.gTop) {
      const p = G.inPlaza(x, y);
      G.life.spark(p.x, p.y);
      G.audio.tick();
      const c = G.kids.list.filter(k => k.state === 'idle').sort((a, b2) => G.d2(a.x, a.y, p.x, p.y) - G.d2(b2.x, b2.y, p.x, p.y)).slice(0, 3);
      c.forEach((k, i) => { k.tx = p.x + (i - 1) * 12 * L.K; k.ty = p.y + (i % 2) * 6 * L.K; k.think = 2.5; k.jv = 25; });
    } else {
      G.audio.chirp();
    }
  }

  // ───────── 毎フレーム ─────────
  function update(dt) {
    W.time += dt;
    const L = G.L, t = W.time;
    if (W.tasks.length) {
      const due = W.tasks.filter(k => k.at <= t);
      W.tasks = W.tasks.filter(k => k.at > t);
      for (const k of due) k.fn();
    }
    if (W.eventAt < 0 && (W.progress >= 8 || t > 32)) startEvent();
    let windT = 0.12 + 0.12 * (G.noise(t * 0.25) * 0.5 + 0.5);
    if (W.eventAt >= 0) {
      const e = t - W.eventAt;
      W.light = G.lerp(W.preLight, 1, G.smooth((e - 0.5) / 3));
      W.cover = G.lerp(W.preCover, 0.1, G.smooth((e - 0.2) / 3.2));
      if (e < 4) windT = 1; else windT += 0.12;
      W.autonomy = 0.8;
    } else {
      W.light = G.approach(W.light, 0.06 + Math.min(0.2, W.progress * 0.025), 1, dt);
      W.cover = G.approach(W.cover, 0.92 - Math.min(0.15, W.progress * 0.02), 1, dt);
    }
    W.wind = G.approach(W.wind, windT, windT > W.wind ? 3 : 0.8, dt);
    G.audio.setWind(W.wind);
    W.boost = Math.max(0, W.boost - dt * 0.12);
    W.hustle = 1 + 0.45 * Math.min(1, G.kids.list.length / 45) + W.boost;

    for (const tr of G.scene.trees) tr.shake = Math.max(0, tr.shake - dt * 1.6);
    // 実が落ちてくる
    W.dropT -= dt;
    const nk = G.kids.list.length, gc = G.fruits.groundCount();
    if (W.dropT <= 0) {
      const after = W.eventAt >= 0;
      W.dropT = after ? Math.max(0.3, 1.9 - nk * 0.03) : 2.8;
      if (gc < (after ? Math.min(38, 10 + nk * 0.5) : 8)) {
        const tr = G.scene.trees[Math.random() < 0.55 ? 0 : 1];
        if (dropFrom(tr) && Math.random() < 0.5) G.life.leafBurst(tr, 1, W.wind);
      }
    }
    W.regrowT -= dt;
    const kaki = G.scene.trees[1];
    if (W.regrowT <= 0) { W.regrowT = W.eventAt >= 0 ? 1.4 : 5; if (kaki.fruits.length < 12) G.scene.addTreeFruit(kaki); }
    for (const tf of kaki.fruits) tf.grow = Math.min(1, tf.grow + dt * 0.5);
    if (Math.random() < dt * (0.25 + W.wind * 2)) G.life.leafBurst(G.pick(G.scene.trees), 1, W.wind);

    // 指についてくる子
    if (W.dragId !== null && W.trail.length) {
      const h = W.trail[0];
      for (const k of G.kids.list) {
        if ((k.state === 'idle' || (k.state === 'enter' && !k.parade && k.pi > 0)) && G.d2(k.x, k.y, h.x, h.y) < (170 * L.K) ** 2) {
          G.kids.release(k); k.state = 'follow'; k.st = 0; k.jv = 30; G.kids.followers.push(k); G.audio.pop(1.5);
        }
      }
    }
    // シーソーに乗る子（大きな変化のあと）
    W.riderT -= dt;
    const S = G.seesaw;
    if (W.eventAt >= 0 && W.riderT <= 0) {
      W.riderT = G.rand(4, 8);
      for (const idx of [0, 1]) {
        if (S.riders[idx]) continue;
        if (Math.random() < 0.6) {
          const side = idx ? 1 : -1, sx = L.ssX + side * L.ssLen / 2;
          const c = G.kids.list.filter(k => k.state === 'idle').sort((a, b) => G.d2(a.x, a.y, sx, L.ssY) - G.d2(b.x, b.y, sx, L.ssY))[0];
          if (c) { c.state = 'toSeat'; c.seat = side; S.riders[idx] = c; }
        }
      }
    }
    for (const idx of [0, 1]) { const r = S.riders[idx]; if (r && r.state !== 'ride' && r.state !== 'toSeat') S.riders[idx] = null; }

    G.kids.update(dt, W);
    G.carry.update(dt, W);
    G.fruits.update(dt);
    S.update(dt, W);
    G.life.update(dt, W);

    // 足あとは少しずつ消える
    W.fadeT -= dt;
    if (W.fadeT <= 0) { W.fadeT = 1.2; G.scene.fadeGround(0.05); }
    // 雲の影（晴れてから）
    W.cloudT -= dt;
    if (W.eventAt >= 0 && W.cloudT <= 0 && !W.cloudShadow) {
      W.cloudShadow = { x: -L.W * 0.5, y: G.rand(L.gTop, L.H), r: L.W * G.rand(0.3, 0.45), v: L.W * 0.05 };
      W.cloudT = G.rand(18, 30);
    }
    if (W.cloudShadow) { W.cloudShadow.x += W.cloudShadow.v * dt; if (W.cloudShadow.x > L.W * 1.5) W.cloudShadow = null; }
    updateHint(dt);
  }

  function updateHint(dt) {
    const S = G.seesaw, t = W.time;
    let target = null;
    if (t > 1.2 && W.seesawTaps === 0) {
      const p = S.plankPoint((S.th >= 0 ? -1 : 1) * S.geo.len * 0.36, 6 * S.geo.k);
      target = p;
    } else if (W.seesawTaps > 0 && W.fruitTaps === 0 && t - W.lastInput > 5 && W.dragId === null) {
      const f = G.fruits.list.filter(f => f.state === 'ground' && G.kids.need(f) > 0).sort((a, b) => Math.abs(a.x - G.L.ssX) - Math.abs(b.x - G.L.ssX))[0];
      if (f) target = { x: f.x, y: f.y - G.fruits.radius(f) };
    } else if (t - W.lastInput > 24 && W.dragId === null) {
      target = S.plankPoint((S.th >= 0 ? -1 : 1) * S.geo.len * 0.36, 6 * S.geo.k);
    }
    if (target) { W.hintX = G.approach(W.hintX || target.x, target.x, 6, dt); W.hintY = G.approach(W.hintY || target.y, target.y, 6, dt); }
    W.hintA = G.approach(W.hintA, target ? 1 : 0, target ? 2 : 6, dt);
  }

  // ───────── 描く ─────────
  function render() {
    const L = G.L, t = W.time, light = W.light;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.scene.drawSky(ctx, light, W.cover, t);
    G.scene.drawGround(ctx);
    G.scene.drawBack(ctx);
    // 木かげ
    for (const tr of G.scene.trees) {
      const d = tr.def, cx = d.cx - 40 * L.K * light, cy = d.y + 8 * L.K;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, d.r * 1.1);
      g.addColorStop(0, `rgba(40,46,24,${0.1 + 0.2 * light})`); g.addColorStop(1, 'rgba(40,46,24,0)');
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.32); ctx.translate(-cx, -cy);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, d.r * 1.1, 0, 7); ctx.fill();
      if (light > 0.3) {
        ctx.fillStyle = `rgba(255,236,190,${0.12 * light})`;
        for (let i = 0; i < 9; i++) {
          const o = G.scene.treeSway(tr, tr.clusters[i], t, W.wind);
          const a = i * 2.4 + 1, rr = d.r * (0.25 + (i % 4) * 0.17);
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr + o.x * 2, cy + Math.sin(a) * rr + o.y * 2, d.r * 0.05, 0, 7); ctx.fill();
        }
      }
      ctx.restore();
    }
    // 雲の影
    if (W.cloudShadow) {
      const c = W.cloudShadow, g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      g.addColorStop(0, 'rgba(30,40,60,0.13)'); g.addColorStop(1, 'rgba(30,40,60,0)');
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1, 0.4); ctx.translate(-c.x, -c.y);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill(); ctx.restore();
    }
    G.life.drawGroundLeaves(ctx);
    // 影
    G.seesaw.drawShadow(ctx, light);
    for (const k of G.kids.list) G.kids.drawShadow(ctx, k, light);
    for (const f of G.fruits.list) G.fruits.drawShadow(ctx, f, light);
    for (const b of G.life.birds) G.life.drawBirdShadow(ctx, b, light);
    // 奥から手前へ
    const items = [];
    const S = G.seesaw;
    for (const tr of G.scene.trees) items.push({ y: tr.def.y, d: () => G.scene.drawTrunk(ctx, tr) });
    items.push({ y: L.ssY, d: () => { S.draw(ctx, t); for (const r of S.riders) if (r && r.state === 'ride') G.kids.draw(ctx, r, t); } });
    items.push({ y: L.ssY + 14 * L.K * L.ssS, d: () => { S.drawPile(ctx, -1); S.drawPile(ctx, 1); } });
    for (const k of G.kids.list) if (k.state !== 'ride') items.push({ y: k.y, d: () => G.kids.draw(ctx, k, t) });
    for (const f of G.fruits.list) {
      if (f.state === 'ground' || f.state === 'air') items.push({ y: f.y, d: () => G.fruits.draw(ctx, f) });
      else if (f.state === 'carried') items.push({ y: f.y + 1.8 * L.K * L.scaleAt(f.y), d: () => G.fruits.draw(ctx, f) });
      else if (f.state === 'thrown' || f.state === 'toPile') items.push({ y: L.ssY + 0.5, d: () => G.fruits.draw(ctx, f) });
    }
    for (const b of G.life.birds) items.push({ y: b.y, d: () => G.life.drawBird(ctx, b, t) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.d();
    // 木の葉
    for (const tr of G.scene.trees) G.scene.drawCanopy(ctx, tr, t, W.wind);
    G.life.drawAir(ctx);
    // ひかり
    if (light < 0.999) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgba(168,180,200,${0.5 * (1 - light)})`; ctx.fillRect(0, 0, L.W, L.H);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (light > 0.01) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = `rgba(255,200,130,${0.32 * light})`; ctx.fillRect(0, 0, L.W, L.H);
      ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createRadialGradient(L.sunX, L.sunY, 0, L.sunX, L.sunY, Math.max(L.W, L.H) * 0.7);
      sg.addColorStop(0, `rgba(255,236,190,${0.18 * light})`); sg.addColorStop(0.4, `rgba(255,220,160,${0.05 * light})`); sg.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, L.W, L.H);
      // 光の筋
      ctx.save(); ctx.translate(L.sunX, L.sunY);
      for (let i = 0; i < 6; i++) {
        const a = 1.3 + i * 0.2 + Math.sin(t * 0.15 + i) * 0.04, len = Math.max(L.W, L.H) * 0.75;
        const gr = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        gr.addColorStop(0, `rgba(255,240,200,${0.06 * light})`); gr.addColorStop(0.6, `rgba(255,240,200,${0.015 * light})`); gr.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.035) * len, Math.sin(a - 0.035) * len); ctx.lineTo(Math.cos(a + 0.035) * len, Math.sin(a + 0.035) * len); ctx.fill();
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    }
    const vg = ctx.createRadialGradient(L.W / 2, L.H * 0.55, Math.min(L.W, L.H) * 0.45, L.W / 2, L.H * 0.55, Math.max(L.W, L.H) * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(30,20,10,0.22)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, L.W, L.H);
    // 指のしるし
    G.life.drawSparks(ctx);
    if (W.dragId !== null && W.trail.length) G.life.drawCall(ctx, W.trail[0].x, W.trail[0].y, t);
    G.life.drawHand(ctx, W.hintX, W.hintY, W.hintA, t);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    try { update(dt); render(); } catch (err) { console.error(err); }
    requestAnimationFrame(frame);
  }
  init();
  // テスト用：時間を早送りする（?ff=秒）
  const ff = +(new URLSearchParams(location.search).get('ff') || 0);
  for (let i = 0; i < ff * 30; i++) update(1 / 30);
  G.debug = { W, tap, update, render, startEvent };
  requestAnimationFrame(frame);
})();
