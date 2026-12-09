'use strict';
// ゲーム本体：カメラ・入力・物理・進行・描画
(function (G) {
  const cvs = document.getElementById('c');
  const ctx = cvs.getContext('2d');
  let VW = 800, VH = 600, DPR = 1;

  G.art.initMisc();
  G.art.initLeaves();
  const portrait = window.innerHeight > window.innerWidth * 1.05;
  const W = G.buildWorld(portrait);
  const grainPat = ctx.createPattern(G.art.grain, 'repeat');

  const S = {
    t: 0, sun: 0, sunP: -1, front: -0.4,
    phase: 'start', stage: 0, lastProgress: 0, hintT: 0, lastInput: -99,
    rainT: 0, dripT: 2, fallT: 8, supplyT: 2, birdT: 14, chirpT: 6, joinT: 0, finalT: 0,
    revealed: false, revealT: 0, wigT: 1.5, freeCamT: 0, freeCamI: 0, buzzT: 0,
  };
  const leaves = [];
  const creatures = [];
  const ripples = [];
  const sparks = [];
  const birds = [];
  const pointers = new Map();

  // ---------- 落ち葉の配置 ----------
  function typeAt(x, y) {
    const t = W.trees;
    const w = {
      maple: 1 + 2.5 * Math.exp(-G.dist(x, y, t[0].x, t[0].y) / 700),
      ginkgo: 0.8 + 2.5 * Math.exp(-G.dist(x, y, t[1].x, t[1].y) / 700),
      cherry: 1,
      oak: 0.7 + 1.5 * Math.exp(-G.dist(x, y, t[2].x, t[2].y) / 700),
    };
    let sum = 0;
    for (const k in w) sum += w[k];
    let r = Math.random() * sum;
    for (const k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'cherry';
  }
  for (const sp of W.leafSpots) {
    const l = new G.Leaf(sp.type || typeAt(sp.x, sp.y), sp.x, sp.y);
    l.stageHint = sp.stage;
    if (sp.cover) {
      l.cover = true;
      l.sc = 1.12;
      l.r = l.spr.r * l.sc;
      S.coverLeaf = l;
    }
    leaves.push(l);
  }
  // 飾りの水たまりには最初から少し浮かべておく、底には沈んだ葉
  W.puddles.forEach((p) => {
    p.sunk = [];
    const n = p.stage >= 0 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * G.TAU;
      const px = p.cx + Math.cos(a) * (p.bbox.x1 - p.bbox.x0) * 0.25 * Math.random();
      const py = p.cy + Math.sin(a) * (p.bbox.y1 - p.bbox.y0) * 0.25 * Math.random();
      const l = new G.Leaf(typeAt(px, py), px, py);
      p.sunk.push(l);
    }
    if (p.stage < 0 && Math.random() < 0.8) {
      const l = new G.Leaf(typeAt(p.cx, p.cy), p.cx + (Math.random() - 0.5) * 20, p.cy + (Math.random() - 0.5) * 20);
      leaves.push(l);
      toFloat(l, p, true);
    }
    p.rainbow = p.stage === 0 || p.stage === 2 || p.stage === 4 || (p.stage < 0 && Math.random() < 0.4);
    p.glintU = 0.22 + Math.random() * 0.2;
    p.glintV = 0.22 + Math.random() * 0.2;
  });

  // ---------- 生きもの ----------
  const head = new G.Creature('pillbug', W.P0[0], W.P0[1], W.stages[0].ang);
  head.curl = 1; head.curlT = 1; head.curlHold = 1e9;
  head.hidden = true;
  head.mode = 'head';
  creatures.push(head);
  const P = { members: [head], trail: [], sHead: 0, chain: 0, queue: [] };
  W.stages.forEach((st) => {
    if (!st.perch) return;
    const [px, py] = st.perch;
    const mk = (kind, x, y, h) => {
      const c = new G.Creature(kind, x, y, h);
      c.mode = 'home';
      c.home = { x: px, y: py, r: 16 };
      c.stage = st.k;
      c.homeWait = Math.random() * 2;
      creatures.push(c);
      return c;
    };
    st.friends = [];
    if (st.friendKind === 'ants') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * G.TAU;
        const c = mk('ant', px + Math.cos(a) * 18, py + Math.sin(a) * 18, a + Math.PI / 2);
        c.home.r = 24;
        c.carry = i === 1;
        st.friends.push(c);
      }
    } else if (st.friendKind === 'pillbaby') {
      st.friends.push(mk('pillbaby', px - 8, py, Math.random() * G.TAU));
      st.friends.push(mk('pillbaby', px + 12, py + 8, Math.random() * G.TAU));
    } else {
      const c = mk(st.friendKind, px, py, Math.random() * G.TAU);
      if (st.friendKind === 'snail') c.home.r = 6;
      st.friends.push(c);
    }
  });

  // ---------- ユーティリティ ----------
  const cam = { x: 0, y: 0, z: 1 };
  let camShot = null, camHold = null;
  const camQueue = [];
  const toWorld = (sx, sy) => ({ x: (sx - VW / 2) / cam.z + cam.x, y: (sy - VH / 2) / cam.z + cam.y });
  const toScreen = (wx, wy) => ({ x: (wx - cam.x) * cam.z + VW / 2, y: (wy - cam.y) * cam.z + VH / 2 });
  function viewRect(m) {
    m = m || 0;
    const hw = VW / 2 / cam.z + m, hh = VH / 2 / cam.z + m;
    return { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh };
  }
  const inRect = (x, y, r, m) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;
  const bbHit = (b, r) => !(b.x1 < r.x0 || b.x0 > r.x1 || b.y1 < r.y0 || b.y0 > r.y1);

  // ---------- 波紋・しぶき ----------
  function ripple(x, y, amp, p) {
    if (!p) { const h = G.puddleAt(W, x, y, 0); if (!h) return; p = h.p; }
    ripples.push({ x, y, t: 0, amp, p, life: 1.3 + amp * 0.9 });
    if (ripples.length > 160) ripples.shift();
  }
  function splash(x, y, n, col) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * G.TAU, v = 30 + Math.random() * 70;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 0, vz: 60 + Math.random() * 80, life: 0.6 + Math.random() * 0.3, t: 0, kind: 'drop', col });
    }
  }
  function twinkle(x, y, n, spread) {
    for (let i = 0; i < n; i++) {
      sparks.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, vx: 0, vy: -8, z: 0, vz: 0, life: 0.8 + Math.random() * 0.8, t: -Math.random() * 0.5, kind: 'twinkle', s: 0.6 + Math.random() * 0.8 });
    }
  }

  // ---------- 葉っぱが水たまり・地面に着く ----------
  function toFloat(l, p, silent) {
    l.state = 'float';
    l.puddle = p;
    l.vx = 0; l.vy = 0; l.vr = (Math.random() - 0.5) * 0.6;
    l.frozen = false;
    l.z = 0;
    if (p.leaves.indexOf(l) < 0) p.leaves.push(l);
    if (p.slots && !p.bridged) {
      let best = null, bd = 1e9;
      for (const s of p.slots) {
        if (s.leaf) continue;
        // 手前（スタート側）を優先しつつ近いところ
        const d = G.dist(l.x, l.y, s.x, s.y) + s.i * 25;
        if (d < bd) { bd = d; best = s; }
      }
      if (best) { best.leaf = l; l.slot = best; }
    }
    if (!silent) {
      ripple(l.x, l.y, 1.1, p);
      setTimeout(() => ripple(l.x, l.y, 0.6, p), 180);
      splash(l.x, l.y, 7);
      G.audio.plop(1);
      if (p.stage === S.stage && !p.bridged) S.lastProgress = S.t;
    }
  }
  function landLeaf(l) {
    const hit = G.puddleAt(W, l.x, l.y, 26);
    if (hit) {
      if (hit.sd > -l.r * 0.3) {
        const q = G.pushInside(hit.p, l.x, l.y, l.r * 0.32);
        l.x = q[0]; l.y = q[1];
      }
      toFloat(l, hit.p);
    } else {
      l.state = 'ground';
      l.puddle = null;
      G.audio.rustle(0.5);
    }
  }
  function unFloat(l) {
    if (l.puddle) {
      const i = l.puddle.leaves.indexOf(l);
      if (i >= 0) l.puddle.leaves.splice(i, 1);
    }
    if (l.slot) { l.slot.leaf = null; l.slot.settled = false; l.slot = null; }
    l.puddle = null;
    l.frozen = false;
  }

  function activeStage() {
    if (S.phase === 'start' || S.phase === 'toA' || S.phase === 'bridge' || S.phase === 'travel') {
      const st = W.stages[S.stage];
      if (st && !st.puddle.bridged) return st;
    }
    return null;
  }

  // タップした葉を水たまりへ飛ばす
  function tossLeaf(l) {
    let tx, ty, p = null;
    const st = activeStage();
    if (st && G.dist(l.x, l.y, st.c[0], st.c[1]) < 700) {
      const free = st.slots.filter((s) => !s.leaf);
      if (free.length) {
        free.sort((a, b) => a.i - b.i);
        const s = free[0];
        tx = s.x + (Math.random() - 0.5) * 16;
        ty = s.y + (Math.random() - 0.5) * 16;
        p = st.puddle;
      }
    }
    if (!p) {
      let bd = 1e9;
      for (const q of W.puddles) {
        const d = G.dist(l.x, l.y, q.cx, q.cy);
        if (d < bd) { bd = d; p = q; }
      }
      if (!p || bd > 900) { l.fly(l.x + (Math.random() - 0.5) * 60, l.y + (Math.random() - 0.5) * 60, 0.6, 0.4, 'hop', landLeaf); return; }
      // 島（ほかの葉）の近くへ
      if (p.leaves.length) {
        const o = p.leaves[Math.floor(Math.random() * p.leaves.length)];
        const a = Math.random() * G.TAU;
        tx = o.x + Math.cos(a) * o.r * 1.4;
        ty = o.y + Math.sin(a) * o.r * 1.4;
      } else {
        tx = p.cx + (Math.random() - 0.5) * 30;
        ty = p.cy + (Math.random() - 0.5) * 30;
      }
      const q = G.pushInside(p, tx, ty, l.r * 0.4);
      tx = q[0]; ty = q[1];
    }
    const d = G.dist(l.x, l.y, tx, ty);
    l.fly(tx, ty, 0.55 + Math.min(0.7, d / 600), 0.6 + Math.min(0.6, d / 800), 'toss', landLeaf);
    G.audio.whoosh();
  }

  // ---------- 入力 ----------
  function pickLeaf(wx, wy) {
    const tol = 30 / cam.z;
    let best = null, bs = 1e9;
    for (let i = leaves.length - 1; i >= 0; i--) {
      const l = leaves[i];
      if (!l.grabbable() || l.hold) continue;
      const d = G.dist(wx, wy, l.x, l.y - l.z * 10);
      const lim = l.r + tol;
      if (d < lim) {
        const sc = d / lim - (l.state === 'ground' ? 0 : 0.1);
        if (sc < bs) { bs = sc; best = l; }
      }
    }
    return best;
  }
  function pickCreature(wx, wy) {
    const tol = 26 / cam.z;
    let best = null, bd = 1e9;
    for (const c of creatures) {
      if (c.hidden) continue;
      const d = G.dist(wx, wy, c.x, c.y - c.z * 6);
      if (d < c.len * 0.6 + tol && d < bd) { bd = d; best = c; }
    }
    return best;
  }
  function grab(p, l, w) {
    if (l.state === 'float') unFloat(l);
    l.air = null;
    l.wasFloat = l.state === 'float';
    l.state = 'held';
    l.hold = p;
    p.leaf = l;
    p.offX = l.x - w.x;
    p.offY = l.y - w.y;
    p.rot0 = l.rot;
    l.flipX = 1;
    G.audio.rustle(1);
    if (l.cover && !S.revealed) reveal();
    if (l.cover) S.coverLeaf = null;
    l.cover = false;
  }
  function tapWorld(wx, wy) {
    const c = pickCreature(wx, wy);
    if (c) { c.tap(); return; }
    const hit = G.puddleAt(W, wx, wy, 0);
    if (hit) {
      ripple(wx, wy, 0.9, hit.p);
      splash(wx, wy, 4);
      G.audio.drip(1.4);
      return;
    }
    // 花・草をゆらす
    for (const f of W.bed.flowers) if (G.dist(wx, wy, f.x, f.y) < 30) { f.kick = 1; G.audio.rustle(0.4); }
    for (const g of W.grass) if (G.dist(wx, wy, g.x, g.y) < 40) { g.kick = 1; G.audio.rustle(0.5); }
    splash(wx, wy, 3, 'mud');
  }
  function onDown(e) {
    e.preventDefault();
    G.audio.ensure();
    const r = cvs.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const p = { id: e.pointerId, sx, sy, sx0: sx, sy0: sy, t0: S.t, hist: [{ t: performance.now(), sx, sy }], leaf: null };
    pointers.set(e.pointerId, p);
    try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    const w = toWorld(sx, sy);
    const l = pickLeaf(w.x, w.y);
    if (l) grab(p, l, w); else tapWorld(w.x, w.y);
    S.lastInput = S.t;
  }
  function onMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const r = cvs.getBoundingClientRect();
    p.sx = e.clientX - r.left;
    p.sy = e.clientY - r.top;
    const now = performance.now();
    p.hist.push({ t: now, sx: p.sx, sy: p.sy });
    while (p.hist.length > 2 && now - p.hist[0].t > 120) p.hist.shift();
    S.lastInput = S.t;
  }
  function onUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    const l = p.leaf;
    if (!l) return;
    l.hold = null;
    const held = S.t - p.t0;
    const moved = Math.hypot(p.sx - p.sx0, p.sy - p.sy0);
    if (held < 0.32 && moved < 14 && !l.wasFloat) {
      l.z = Math.max(l.z, 0.3);
      tossLeaf(l);
      return;
    }
    let vx = 0, vy = 0;
    if (p.hist.length >= 2) {
      const a = p.hist[0], b = p.hist[p.hist.length - 1];
      const dt = Math.max(16, b.t - a.t) / 1000;
      vx = (b.sx - a.sx) / dt / cam.z;
      vy = (b.sy - a.sy) / dt / cam.z;
    }
    const sp = Math.hypot(vx, vy);
    let gx = vx * 0.16, gy = vy * 0.16;
    const gl = Math.hypot(gx, gy);
    if (gl > 160) { gx *= 160 / gl; gy *= 160 / gl; }
    l.fly(l.x + gx, l.y + gy, 0.22 + Math.min(0.25, sp / 3000), 0.05, 'drop', landLeaf);
    S.lastInput = S.t;
  }
  cvs.addEventListener('pointerdown', onDown, { passive: false });
  cvs.addEventListener('pointermove', onMove, { passive: false });
  cvs.addEventListener('pointerup', onUp);
  cvs.addEventListener('pointercancel', onUp);
  cvs.addEventListener('lostpointercapture', onUp);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  // iPhone / iPad では指を離したときにも音を有効にする
  window.addEventListener('pointerup', () => G.audio.ensure());
  window.addEventListener('touchend', () => G.audio.ensure(), { passive: true });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  function updateHeld(dt) {
    for (const p of pointers.values()) {
      const l = p.leaf;
      if (!l || l.state !== 'held') continue;
      const w = toWorld(p.sx, p.sy);
      p.offX = G.lerp(p.offX, 0, 1 - Math.exp(-dt * 6));
      p.offY = G.lerp(p.offY, -16 / cam.z, 1 - Math.exp(-dt * 6));
      const tx = w.x + p.offX, ty = w.y + p.offY;
      const ox = l.x;
      l.x = G.lerp(l.x, tx, 1 - Math.exp(-dt * 22));
      l.y = G.lerp(l.y, ty, 1 - Math.exp(-dt * 22));
      const vx = (l.x - ox) / Math.max(dt, 0.001);
      l.z = G.lerp(l.z, 1, 1 - Math.exp(-dt * 10));
      p.rot0 += Math.sin(S.t * 1.3 + l.id) * 0.2 * dt;
      l.rot = G.lerp(l.rot, p.rot0 + G.clamp(vx * 0.0016, -0.55, 0.55), 1 - Math.exp(-dt * 8));
    }
  }

  // ---------- 水面の物理 ----------
  function settle(l) {
    l.frozen = true;
    l.slot.settled = true;
    ripple(l.x, l.y, 0.7, l.puddle);
    G.audio.settle(l.slot.i);
    twinkle(l.x, l.y, 3, l.r);
  }
  function updateFloat(dt) {
    for (const p of W.puddles) {
      const L = p.leaves;
      for (const l of L) {
        l.dip = G.lerp(l.dip, l.dipT, 1 - Math.exp(-dt * 7));
        if (l.frozen) {
          if (l.slot) {
            l.x = G.lerp(l.x, l.slot.x, 1 - Math.exp(-dt * 2));
            l.y = G.lerp(l.y, l.slot.y, 1 - Math.exp(-dt * 2));
            l.rot += G.angDiff(l.rot, l.slot.rot) * (1 - Math.exp(-dt * 1.5));
          }
          continue;
        }
        let fx = 0, fy = 0, tr = 0;
        if (l.slot) {
          const dx = l.slot.x - l.x, dy = l.slot.y - l.y;
          fx += dx * 4.5; fy += dy * 4.5;
          tr = G.angDiff(l.rot, l.slot.rot) * 2.2;
        } else {
          let nb = null, nd = 1e9;
          for (const o of L) {
            if (o === l) continue;
            const d = G.dist(l.x, l.y, o.x, o.y);
            if (d < nd) { nd = d; nb = o; }
          }
          if (nb) {
            const touch = (l.r + nb.r) * 0.8;
            if (nd > touch) {
              fx += ((nb.x - l.x) / nd) * 14;
              fy += ((nb.y - l.y) / nd) * 14;
            } else if (nb.frozen && Math.hypot(l.vx, l.vy) < 10 && (p.bridged || !p.slots)) {
              l.frozen = true;
              ripple(l.x, l.y, 0.4, p);
              continue;
            }
          }
          fx += Math.sin(S.t * 0.37 + l.id) * 3;
          fy += Math.cos(S.t * 0.29 + l.id * 1.3) * 3;
          tr = Math.sin(S.t * 0.2 + l.id) * 0.06;
        }
        for (const o of L) {
          if (o === l) continue;
          const dx = l.x - o.x, dy = l.y - o.y;
          const d = Math.hypot(dx, dy) || 0.01;
          const md = (l.r + o.r) * 0.6;
          if (d < md) {
            if (l.slot && !o.slot) continue;
            const f = (md - d) * 9;
            fx += (dx / d) * f;
            fy += (dy / d) * f;
          }
        }
        const sd = G.sdPoly(l.x, l.y, p.pts);
        const lim = -l.r * 0.3;
        if (sd > lim) {
          const dx = p.cx - l.x, dy = p.cy - l.y, dl = Math.hypot(dx, dy) || 1;
          const f = (sd - lim) * 10;
          fx += (dx / dl) * f;
          fy += (dy / dl) * f;
        }
        l.vx += fx * dt; l.vy += fy * dt;
        const damp = Math.exp(-(l.slot ? 3.2 : 1.4) * dt);
        l.vx *= damp; l.vy *= damp;
        const sp = Math.hypot(l.vx, l.vy);
        if (sp > 110) { l.vx *= 110 / sp; l.vy *= 110 / sp; }
        l.x += l.vx * dt; l.y += l.vy * dt;
        l.vr += tr * dt;
        l.vr *= Math.exp(-2.5 * dt);
        l.rot += l.vr * dt;
        if (l.slot && !l.slot.settled) {
          const d = G.dist(l.x, l.y, l.slot.x, l.slot.y);
          if (d < 5 && sp < 14) settle(l);
        }
      }
      for (const l of L) l.dipT = 0;
    }
  }

  // ---------- 行列（ダンゴムシと仲間） ----------
  function trailPush(x, y) {
    const T = P.trail;
    if (!T.length) { T.push({ x, y, s: 0 }); P.sHead = 0; return; }
    const l = T[T.length - 1];
    const d = Math.hypot(x - l.x, y - l.y);
    if (d >= 1.5) T.push({ x, y, s: l.s + d });
    const q = T[T.length - 1];
    P.sHead = q.s + Math.hypot(x - q.x, y - q.y);
  }
  function trailAt(s) {
    const T = P.trail;
    if (!T.length) return { x: head.x, y: head.y, a: head.h };
    if (s <= 0 || T.length === 1) {
      const a = T.length > 1 ? Math.atan2(T[1].y - T[0].y, T[1].x - T[0].x) : head.h;
      return { x: T[0].x, y: T[0].y, a };
    }
    const last = T[T.length - 1];
    if (s >= last.s) {
      const pv = T[T.length - 2] || last;
      const a = Math.atan2(last.y - pv.y, last.x - pv.x) || head.h;
      const extra = Math.min(s - last.s, P.sHead - last.s);
      const dx = head.x - last.x, dy = head.y - last.y, dl = Math.hypot(dx, dy);
      if (dl > 0.01 && extra > 0) return { x: last.x + (dx / dl) * extra, y: last.y + (dy / dl) * extra, a: Math.atan2(dy, dx) };
      return { x: last.x, y: last.y, a };
    }
    let lo = 0, hi = T.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m].s <= s) lo = m; else hi = m; }
    const A = T[lo], B = T[hi];
    const f = (s - A.s) / Math.max(0.0001, B.s - A.s);
    return { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, a: Math.atan2(B.y - A.y, B.x - A.x) };
  }
  function headSpeed() {
    const st = W.stages[S.stage];
    if (S.phase === 'bridge' && st && G.dist(head.x, head.y, st.c[0], st.c[1]) < st.a + 40) return 46;
    return 62;
  }
  function updateHead(dt) {
    if (head.hidden === true && S.phase === 'start') return;
    if (head.busy()) { head.moved(0, dt); return; }
    const q = P.queue;
    if (q.length) {
      const wp = q[0];
      const arrived = head.stepToward(wp.x, wp.y, headSpeed(), dt, 7);
      trailPush(head.x, head.y);
      if (arrived) {
        q.shift();
        if (wp.leaf) {
          wp.leaf.dipT = 1;
          ripple(wp.leaf.x, wp.leaf.y, 0.8, wp.leaf.puddle);
          G.audio.step(wp.idx + 1);
          S.lastProgress = S.t;
        }
      }
    } else {
      head.moved(0, dt);
    }
  }
  function updateFollowers(dt) {
    const vmax = 100;
    let off = 0, prev = head;
    for (let i = 1; i < P.members.length; i++) {
      const m = P.members[i];
      off += prev.len / 2 + m.len / 2 + m.gap;
      m.offset = off;
      prev = m;
      if (m.busy()) { m.moved(0, dt); continue; }
      const desired = P.sHead - off;
      if (m.mode === 'trail') {
        if (desired > m.s + 0.05) {
          const ns = Math.min(desired, m.s + vmax * dt);
          const mv = ns - m.s;
          m.s = ns;
          const p = trailAt(m.s);
          m.x = p.x; m.y = p.y;
          m.faceToward(p.a, dt, 9);
          m.moved(mv, dt);
        } else m.moved(0, dt);
      } else if (m.mode === 'wait') {
        m.moved(0, dt);
        m.faceToward(Math.atan2(head.y - m.y, head.x - m.x), dt, 3);
        if (desired >= m.joinS) m.mode = 'merge';
      } else if (m.mode === 'merge') {
        const ts = Math.max(desired, m.joinS);
        const p = trailAt(ts);
        if (m.stepToward(p.x, p.y, vmax * 1.05, dt, 9)) { m.mode = 'trail'; m.s = ts; }
      }
    }
  }
  // まだ仲間になっていない子たちのくらし
  function updateHomes(dt) {
    for (const c of creatures) {
      if (c.mode !== 'home' && c.mode !== 'greet') continue;
      if (c.busy()) { c.moved(0, dt); continue; }
      if (c.mode === 'greet') {
        c.faceToward(Math.atan2(head.y - c.y, head.x - c.x), dt, 4);
        c.moved(0, dt);
        continue;
      }
      if (c.kind === 'ant') {
        c.homeA = (c.homeA === undefined ? Math.atan2(c.y - c.home.y, c.x - c.home.x) : c.homeA) + dt * 0.9;
        const r = c.home.r + Math.sin(S.t * 0.7 + c.id) * 6;
        c.stepToward(c.home.x + Math.cos(c.homeA) * r, c.home.y + Math.sin(c.homeA) * r, 45, dt, 10);
        continue;
      }
      if (c.homeWait > 0) {
        c.homeWait -= dt;
        c.moved(0, dt);
        if (!c.homeTarget) continue;
      }
      if (!c.homeTarget || c.homeWait > 0) {
        if (c.homeWait <= 0) {
          const a = Math.random() * G.TAU, r = Math.random() * c.home.r;
          c.homeTarget = { x: c.home.x + Math.cos(a) * r, y: c.home.y + Math.sin(a) * r };
        }
        continue;
      }
      const sp = c.kind === 'snail' ? 5 : 14;
      if (c.stepToward(c.homeTarget.x, c.homeTarget.y, sp, dt, 3)) {
        c.homeTarget = null;
        c.homeWait = 1.5 + Math.random() * 3.5;
      }
    }
  }

  // ---------- 生きものと葉っぱのふれあい（足場がしずむ） ----------
  function updateOnLeaves() {
    for (const c of creatures) {
      if (c.z > 0.05 || c.hidden) { c.onLeaf = null; continue; }
      let found = null;
      for (const p of W.puddles) {
        if (c.x < p.bbox.x0 - 20 || c.x > p.bbox.x1 + 20 || c.y < p.bbox.y0 - 20 || c.y > p.bbox.y1 + 20) continue;
        let bd = 1e9;
        for (const l of p.leaves) {
          const d = G.dist(c.x, c.y, l.x, l.y);
          if (d < l.r * 0.95 && d < bd) { bd = d; found = l; }
        }
      }
      if (found) {
        found.dipT = Math.max(found.dipT, c.kind === 'ant' ? 0.3 : c.kind === 'snail' ? 1 : 0.8);
        if (found !== c.onLeaf && c !== head) {
          ripple(found.x, found.y, c.kind === 'ant' ? 0.25 : 0.5, found.puddle);
          if (Math.random() < 0.5) G.audio.drip(0.5);
        }
      }
      c.onLeaf = found;
    }
  }

  // ---------- 進行 ----------
  function reveal() {
    if (S.revealed) return;
    S.revealed = true;
    S.revealT = S.t;
    head.hidden = false;
    head.curlHold = 1.5;
    S.lastProgress = S.t;
    if (S.coverLeaf && S.coverLeaf.state === 'ground') S.coverLeaf.wig = 1.2;
  }
  function startSun() {
    if (S.sunP >= 0) return;
    S.sunP = 0;
    G.audio.sun();
    G.audio.setRain(0);
    S.birdT = 4;
    S.chirpT = 2.5;
  }
  function stageQueue(k) {
    const st = W.stages[k];
    P.chain = 0;
    return st;
  }
  function joinFriends(st) {
    if (!st.friends) return;
    let extra = 0;
    for (const f of st.friends) {
      f.mode = 'wait';
      f.joinS = P.sHead + 26 + extra;
      extra += 6;
      P.members.push(f);
    }
  }
  function camToStage(k, dur, hold) { camQueue.push({ frame: () => stageFrame(k), dur, hold: hold || 0 }); }
  function camToOverview(dur, hold) { camQueue.push({ frame: overviewFrame, dur, hold: hold || 0 }); }

  function updateStage(dt) {
    const st = W.stages[S.stage];
    switch (S.phase) {
      case 'start': {
        S.wigT -= dt;
        if (S.coverLeaf && S.coverLeaf.state === 'ground' && !S.revealed && S.wigT < 0) {
          S.wigT = 2.4;
          S.coverLeaf.wig = 1;
          G.audio.rustle(0.25);
        }
        if (!S.revealed && S.t > 7.5) {
          // 葉の下から自分で出てくる
          reveal();
        }
        if (S.revealed && S.t - S.revealT > 1.6 && head.curl < 0.05) {
          S.phase = 'toA';
          P.queue = W.land[0].map((p) => ({ x: p[0], y: p[1] }));
          trailPush(head.x, head.y);
        }
        break;
      }
      case 'toA':
      case 'travel':
        if (!P.queue.length) { S.phase = 'bridge'; stageQueue(S.stage); S.lastProgress = S.t; }
        break;
      case 'bridge': {
        if (P.queue.length || head.busy()) break;
        if (P.chain < st.n) {
          const s = st.slots[P.chain];
          if (s.settled && s.leaf) {
            P.queue.push({ x: s.leaf.x, y: s.leaf.y, leaf: s.leaf, idx: P.chain });
            P.chain++;
          } else {
            // 水のほうを見て待つ
            const tx = s.x, ty = s.y;
            head.faceToward(Math.atan2(ty - head.y, tx - head.x) + head.look * 0.6, dt, 2);
          }
        } else if (P.chain === st.n) {
          P.queue.push({ x: st.Bp[0], y: st.Bp[1] });
          P.chain++;
        } else {
          // 渡りきった
          S.phase = 'join';
          S.joinT = 0;
          st.puddle.bridged = true;
          for (const l of st.puddle.leaves) if (!l.slot) l.vx *= 0.3;
          G.audio.chime(S.stage % 2 ? 587.33 : 523.25);
          twinkle(st.Bp[0], st.Bp[1], 8, 50);
          if (st.friends) for (const f of st.friends) { f.mode = 'greet'; f.happy = 1; if (f.isLady()) { f.wingT = 0.35; f.wingHold = 0.7; } }
          if (S.stage === 0) startSun();
        }
        break;
      }
      case 'join': {
        S.joinT += dt;
        if (S.joinT > 1.1 && !S.joined) {
          S.joined = true;
          joinFriends(st);
          const last = S.stage === W.stages.length - 1;
          P.queue = W.land[S.stage + 1].map((p) => ({ x: p[0], y: p[1] }));
          if (!last) {
            const wait = S.stage === 0 ? 2.2 : 0.2;
            camQueue.push({ frame: () => ({ x: cam.x, y: cam.y, z: cam.z }), dur: 0.01, hold: wait });
            camToOverview(2.6, 2.4);
            camToStage(S.stage + 1, 2.6);
            S.stage++;
            S.phase = 'travel';
          } else {
            camQueue.push({ frame: () => ({ x: cam.x, y: cam.y, z: cam.z }), dur: 0.01, hold: 0.3 });
            camQueue.push({ frame: fFrame, dur: 3, hold: 0 });
            S.phase = 'final';
          }
          S.joined = false;
        }
        break;
      }
      case 'final':
        if (!P.queue.length) {
          S.phase = 'free';
          S.finalT = S.t;
          G.audio.chime(659.25);
          setTimeout(() => G.audio.chime(783.99), 500);
          twinkle(W.F[0], W.F[1], 24, 240);
          for (const f of W.bed.flowers) f.kick = 1.5;
          startFree();
          camQueue.push({ frame: fFrame, dur: 1.5, hold: 6 });
          camToOverview(3.5, 8);
          S.freeCamT = 0;
        }
        break;
      case 'free':
        updateFree(dt);
        break;
    }
    if (S.sunP < 0 && S.t > 40) startSun();
  }

  // ---------- 自由に歩きまわる ----------
  function startFree() {
    P.sEnd = P.sHead;
    for (const m of P.members) {
      if (m.mode !== 'trail' && m !== head) m.s = Math.max(0, P.sHead - m.offset);
      if (m === head) m.s = P.sHead;
      m.mode = 'roam';
      m.roam = { target: m.s, wait: 1 + Math.random() * 3, lat: (Math.random() - 0.5) * 12, speed: m.kind === 'snail' ? 12 : m.kind === 'ant' ? 50 : m.isLady() ? 26 : 22 };
      if (m.isLady()) {
        const f = W.bed.flowers[Math.floor(Math.random() * W.bed.flowers.length)];
        flyTo(m, f.x, f.y, f);
      }
    }
  }
  function flyTo(m, ex, ey, flower) {
    m.mode = 'fly';
    m.flight = { sx: m.x, sy: m.y, ex, ey, t: 0, dur: 1.6 + G.dist(m.x, m.y, ex, ey) / 260, flower };
    m.wingT = 1; m.wingHold = 1e9;
    if (inRect(m.x, m.y, viewRect(), 0)) G.audio.buzz(Math.min(2.5, m.flight.dur));
  }
  function nearestS(x, y) {
    const T = P.trail;
    let best = 0, bd = 1e9;
    for (let i = 0; i < T.length; i += 3) {
      const d = (T[i].x - x) ** 2 + (T[i].y - y) ** 2;
      if (d < bd) { bd = d; best = T[i].s; }
    }
    return best;
  }
  function updateFree(dt) {
    for (const m of P.members) {
      if (m.mode === 'fly') {
        const f = m.flight;
        f.t += dt / f.dur;
        const t = Math.min(1, f.t);
        const e = G.easeInOut(t);
        const nx = G.lerp(f.sx, f.ex, e), ny = G.lerp(f.sy, f.ey, e) + Math.sin(t * Math.PI * 3) * 8;
        m.faceToward(Math.atan2(ny - m.y, nx - m.x), dt, 6);
        m.x = nx; m.y = ny;
        m.z = Math.sin(Math.PI * t) * 1.1;
        if (t >= 1) {
          m.z = 0;
          m.wingHold = 0.01;
          if (f.flower) { m.mode = 'perch'; m.perchT = 5 + Math.random() * 7; m.flower = f.flower; }
          else { m.mode = 'roam'; m.s = nearestS(m.x, m.y); m.roam.target = m.s; m.roam.wait = 2; }
        }
        continue;
      }
      if (m.mode === 'perch') {
        m.perchT -= dt;
        m.x = m.flower.x; m.y = m.flower.y;
        m.h += Math.sin(S.t * 0.7 + m.id) * 0.3 * dt;
        m.moved(0, dt);
        if (m.perchT < 0) {
          const ts = Math.random() * P.sEnd;
          const p = trailAt(ts);
          flyTo(m, p.x, p.y, null);
        }
        continue;
      }
      if (m.mode !== 'roam' || m.busy()) { m.moved(0, dt); continue; }
      const R = m.roam;
      if (R.wait > 0) {
        R.wait -= dt;
        m.moved(0, dt);
        if (R.wait <= 0) {
          if (m.isLady() && Math.random() < 0.4) {
            if (Math.random() < 0.5) {
              const f = W.bed.flowers[Math.floor(Math.random() * W.bed.flowers.length)];
              flyTo(m, f.x, f.y, f);
            } else {
              const ts = Math.random() * P.sEnd;
              const p = trailAt(ts);
              flyTo(m, p.x, p.y, null);
            }
            continue;
          }
          const span = Math.random() < 0.3 ? 1400 : 500;
          R.target = G.clamp(m.s + (Math.random() - 0.5) * 2 * span, 0, P.sEnd);
        }
        continue;
      }
      const dsg = Math.sign(R.target - m.s);
      const step = Math.min(Math.abs(R.target - m.s), R.speed * dt);
      const p = trailAt(m.s + dsg * step);
      const nx = -Math.sin(p.a), ny = Math.cos(p.a);
      const tx = p.x + nx * R.lat, ty = p.y + ny * R.lat;
      const d = G.dist(m.x, m.y, tx, ty);
      if (d > 8) {
        m.stepToward(tx, ty, R.speed * 1.8, dt, 8);
      } else {
        m.s += dsg * step;
        m.x = tx; m.y = ty;
        m.faceToward(dsg >= 0 ? p.a : p.a + Math.PI, dt, 8);
        m.moved(step, dt);
      }
      if (Math.abs(R.target - m.s) < 1) R.wait = 1.5 + Math.random() * 5;
    }
    // カメラはときどき見る場所を変える
    S.freeCamT += dt;
    if (!camShot && !camQueue.length && S.freeCamT > 14 && S.t - S.lastInput > 6 && !pointers.size) {
      S.freeCamT = 0;
      S.freeCamI++;
      const opts = ['over', 'F'].concat(W.stages.map((s, i) => i));
      const o = opts[S.freeCamI % opts.length];
      if (o === 'over') camToOverview(3.5, 0);
      else if (o === 'F') camQueue.push({ frame: fFrame, dur: 3.5, hold: 0 });
      else camToStage(o, 3.5, 0);
    }
  }

  // ---------- 環境（雨しずく・落ち葉・小鳥・ヒント） ----------
  function randomPointIn(p) {
    for (let i = 0; i < 12; i++) {
      const x = G.lerp(p.bbox.x0, p.bbox.x1, Math.random()), y = G.lerp(p.bbox.y0, p.bbox.y1, Math.random());
      if (G.pointInPoly(x, y, p.pts)) return [x, y];
    }
    return [p.cx, p.cy];
  }
  function visiblePuddles() {
    const v = viewRect(20);
    return W.puddles.filter((p) => bbHit(p.bbox, v));
  }
  function spawnFalling(tx, ty) {
    if (leaves.length > 320) return;
    const l = new G.Leaf(typeAt(tx, ty), tx + (Math.random() - 0.5) * 120, ty - 90 - Math.random() * 90);
    l.z = 1.7;
    l.fly(tx, ty, 3.2 + Math.random() * 1.5, 0, 'fall', landLeaf);
    leaves.push(l);
  }
  function groundSpotNear(st) {
    const v = viewRect(-40);
    for (let i = 0; i < 30; i++) {
      const u = -30 - Math.random() * 160, w = (Math.random() - 0.5) * 2 * Math.min(st.b, 200);
      const x = st.Ap[0] + st.dir[0] * u + st.perp[0] * w, y = st.Ap[1] + st.dir[1] * u + st.perp[1] * w;
      if (!inRect(x, y, v, 0)) continue;
      if (W.inAnyPuddle(x, y, 30)) continue;
      return [x, y];
    }
    return null;
  }
  function updateAmbient(dt) {
    const vis = visiblePuddles();
    // 雨のなごり
    if (S.sunP < 0) {
      S.rainT -= dt;
      if (S.rainT < 0 && vis.length) {
        S.rainT = 0.06 + Math.random() * 0.14;
        const p = vis[Math.floor(Math.random() * vis.length)];
        const q = randomPointIn(p);
        ripple(q[0], q[1], 0.3 + Math.random() * 0.25, p);
        if (Math.random() < 0.12) G.audio.drip(0.35);
      }
    } else {
      S.dripT -= dt;
      if (S.dripT < 0 && vis.length) {
        S.dripT = 2 + Math.random() * 4;
        const p = vis[Math.floor(Math.random() * vis.length)];
        const q = randomPointIn(p);
        ripple(q[0], q[1], 0.75, p);
        twinkle(q[0], q[1], 2, 10);
        G.audio.drip(0.8);
      }
    }
    // 木から落ちてくる葉
    S.fallT -= dt;
    if (S.fallT < 0) {
      S.fallT = S.phase === 'free' ? 5 + Math.random() * 6 : 9 + Math.random() * 9;
      const v = viewRect(-30);
      for (let i = 0; i < 10; i++) {
        const x = G.lerp(v.x0, v.x1, Math.random()), y = G.lerp(v.y0, v.y1, Math.random());
        // まだ渡っていない水たまりには落とさない（自分で浮かべるため）
        if (W.stages.some((s2) => !s2.puddle.bridged && G.sdPoly(x, y, s2.puddle.pts) < 40)) continue;
        spawnFalling(x, y);
        break;
      }
    }
    // 足りなくなったら補充
    S.supplyT -= dt;
    const st = activeStage();
    if (st && S.supplyT < 0 && (S.phase === 'bridge' || S.phase === 'travel' || S.phase === 'toA')) {
      S.supplyT = 1.5;
      const v = viewRect(-20);
      let avail = 0;
      for (const l of leaves) {
        if ((l.state === 'ground' || l.state === 'held') && inRect(l.x, l.y, v, 0)) avail++;
        else if (l.state === 'air') avail++;
      }
      const need = st.slots.filter((s) => !s.leaf).length;
      if (avail < need + 1 && !camShot) {
        const q = groundSpotNear(st);
        if (q) spawnFalling(q[0], q[1]);
      }
    }
    // ヒント：葉っぱがぴょんと水たまりのほうへ
    if (S.phase === 'bridge' && st && !P.queue.length && !pointers.size && !camShot && S.t - S.lastProgress > 7 && S.t - S.hintT > 6 && S.t - S.lastInput > 4) {
      S.hintT = S.t;
      const free = st.slots.find((s) => !s.leaf);
      if (free) {
        let best = null, bd = 1e9;
        const v = viewRect(-30);
        for (const l of leaves) {
          if (l.state !== 'ground' || !inRect(l.x, l.y, v, 0)) continue;
          const d = G.dist(l.x, l.y, free.x, free.y);
          if (d < bd) { bd = d; best = l; }
        }
        if (best) {
          const dx = free.x - best.x, dy = free.y - best.y, dl = Math.hypot(dx, dy);
          let step = Math.min(60, dl * 0.3);
          let tx = best.x + (dx / dl) * step, ty = best.y + (dy / dl) * step;
          while (W.inAnyPuddle(tx, ty, best.r * 0.4 + 32) && step > 5) { step *= 0.6; tx = best.x + (dx / dl) * step; ty = best.y + (dy / dl) * step; }
          best.fly(tx, ty, 0.75, 0.45, 'hop', landLeaf);
          best.hinted = S.t;
          G.audio.rustle(0.6);
          twinkle(best.x, best.y, 3, best.r);
        }
        head.happy = 1;
        head.lookT = 0;
      }
    }
    // 晴れたら、ぬれた地面がところどころきらっと光る
    if (S.sun > 0.5) {
      S.glitT = (S.glitT || 0) - dt;
      if (S.glitT < 0) {
        S.glitT = 0.25 + Math.random() * 0.4;
        const v = viewRect(-10);
        const x = G.lerp(v.x0, v.x1, Math.random()), y = G.lerp(v.y0, v.y1, Math.random());
        sparks.push({ x, y, vx: 0, vy: 0, z: 0, vz: 0, life: 0.5 + Math.random() * 0.5, t: 0, kind: 'twinkle', s: 0.25 + Math.random() * 0.35 });
      }
    }
    // 小鳥
    if (S.sunP >= 0) {
      S.birdT -= dt;
      if (S.birdT < 0) {
        S.birdT = 14 + Math.random() * 16;
        const v = viewRect(150);
        const a = Math.random() * G.TAU;
        const cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2, R = Math.hypot(v.x1 - v.x0, v.y1 - v.y0) / 2;
        birds.push({ sx: cx + Math.cos(a) * R, sy: cy + Math.sin(a) * R, ex: cx - Math.cos(a + 0.4) * R, ey: cy - Math.sin(a + 0.4) * R, t: 0, dur: 2.2 + Math.random(), s: 1 / Math.max(0.5, cam.z) * 0.6 + 0.7 });
        G.audio.bird(0.8);
      }
      S.chirpT -= dt;
      if (S.chirpT < 0) {
        S.chirpT = 5 + Math.random() * 9;
        G.audio.bird(0.5 + Math.random() * 0.4);
      }
    }
    for (let i = birds.length - 1; i >= 0; i--) {
      birds[i].t += dt / birds[i].dur;
      if (birds[i].t > 1) birds.splice(i, 1);
    }
  }

  // ---------- 太陽 ----------
  function updateSun(dt) {
    if (S.sunP >= 0 && S.sunP < 1) {
      S.sunP = Math.min(1, S.sunP + dt / 4.2);
    }
    if (S.sunP >= 0) {
      S.sun = G.easeInOut((S.sunP - 0.05) / 0.8);
      S.front = G.lerp(-0.4, 1.4, G.easeInOut(S.sunP));
    }
  }

  // ---------- カメラ ----------
  function fit(b, pad, minW, minH) {
    let x0 = b.x0 - pad, x1 = b.x1 + pad, y0 = b.y0 - pad, y1 = b.y1 + pad;
    let w = x1 - x0, h = y1 - y0;
    if (w < minW) { x0 -= (minW - w) / 2; w = minW; }
    if (h < minH) { y0 -= (minH - h) / 2; h = minH; }
    let z = Math.min(VW / w, VH / h);
    z = G.clamp(z, 0.15, 1.9);
    return { x: x0 + w / 2, y: y0 + h / 2, z };
  }
  function bboxOf(pts) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    return { x0, y0, x1, y1 };
  }
  function stageFrame(k) {
    const st = W.stages[k];
    const pts = [
      [st.Ap[0] - st.dir[0] * 80, st.Ap[1] - st.dir[1] * 80],
      [st.Bp[0] + st.dir[0] * 50, st.Bp[1] + st.dir[1] * 50],
    ];
    const lat = Math.min(st.b, 140);
    pts.push([st.c[0] + st.perp[0] * lat, st.c[1] + st.perp[1] * lat]);
    pts.push([st.c[0] - st.perp[0] * lat, st.c[1] - st.perp[1] * lat]);
    if (st.perch) pts.push([st.perch[0], st.perch[1]]);
    if (k === 0) pts.push(W.P0);
    for (const l of leaves) {
      if (l.stageHint === k && l.state === 'ground' && G.dist(l.x, l.y, st.Ap[0], st.Ap[1]) < 300) pts.push([l.x, l.y]);
    }
    const b = bboxOf(pts);
    const minW = VW > VH ? 640 : 400, minH = VW > VH ? 400 : 640;
    return fit(b, 46, minW, minH);
  }
  function overviewFrame() { return fit(W.core, 50, 0, 0); }
  function fFrame() {
    const F = W.F;
    return fit({ x0: F[0] - 210, y0: F[1] - 190, x1: F[0] + 210, y1: F[1] + 190 }, 20, VW > VH ? 560 : 380, VW > VH ? 380 : 560);
  }
  function updateCam(dt) {
    if (!camShot && camQueue.length) {
      const q = camQueue.shift();
      camShot = { from: { x: cam.x, y: cam.y, z: cam.z }, to: q.frame(), fn: q.frame, t: 0, dur: q.dur, hold: q.hold };
    }
    if (camShot) {
      camShot.t += dt;
      const e = G.easeInOut(camShot.t / camShot.dur);
      const f = camShot.from, to = camShot.to;
      // ズームアウトしながら移動するときは少し山なりに
      cam.z = Math.exp(G.lerp(Math.log(f.z), Math.log(to.z), e));
      cam.x = G.lerp(f.x, to.x, e);
      cam.y = G.lerp(f.y, to.y, e);
      if (camShot.t >= camShot.dur + camShot.hold) {
        camHold = { fn: camShot.fn, f: camShot.to };
        camShot = null;
      }
    }
  }

  // ---------- 描画 ----------
  function skyCols() {
    const s = S.sun;
    return [G.mix('#a7aeb2', '#a9d4f4', s), G.mix('#7e878d', '#4f8ccf', s), s];
  }
  function drawGround(v) {
    const g = W.ground;
    ctx.drawImage(W.groundCanvas, g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0);
    const u = G.art.GRAIN_UNITS / 1024;
    ctx.save();
    ctx.scale(u, u);
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = grainPat;
    ctx.fillRect(v.x0 / u, v.y0 / u, (v.x1 - v.x0) / u, (v.y1 - v.y0) / u);
    ctx.restore();
  }
  function puddleBottom(p) {
    if (p.bottom) return p.bottom;
    const area = (p.bbox.x1 - p.bbox.x0) * (p.bbox.y1 - p.bbox.y0);
    const n = Math.round(area / 1400);
    const out = [];
    for (let i = 0; i < n; i++) {
      const q = randomPointIn(p);
      const r = 1.5 + Math.random() * 5;
      out.push({ x: q[0], y: q[1], r, ar: 0.6 + Math.random() * 0.4, rot: Math.random() * G.TAU, c: G.pick(['#6a5a48', '#7d6d5a', '#5a4c40', '#8a7a66', '#4a3e34']) });
    }
    p.bottom = out;
    return out;
  }
  function skyStops(sun) {
    const o = [[214, 219, 222, 0.93], [168, 175, 180, 0.86], [112, 117, 120, 0.72]];
    const c = [[200, 230, 250, 0.93], [118, 176, 232, 0.86], [58, 112, 186, 0.76]];
    return o.map((a, i) => {
      const b = c[i];
      return G.rgba(G.lerp(a[0], b[0], sun), G.lerp(a[1], b[1], sun), G.lerp(a[2], b[2], sun), G.lerp(a[3], b[3], sun));
    });
  }
  function drawPuddle(p, t) {
    const bb = p.bbox;
    const w = bb.x1 - bb.x0, h = bb.y1 - bb.y0;
    const sun = S.sun;
    ctx.save();
    ctx.clip(p.path);
    // 底（泥と小石と沈んだ葉）
    ctx.fillStyle = '#3b3026';
    ctx.fillRect(bb.x0, bb.y0, w, h);
    for (const b of puddleBottom(p)) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r, b.r * b.ar, b.rot, 0, G.TAU);
      ctx.fill();
    }
    for (const l of p.sunk) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      const k = l.spr.k * l.sc * 0.95;
      ctx.scale(k, k);
      ctx.drawImage(l.spr.img, -l.spr.pivot[0], -l.spr.pivot[1]);
      ctx.restore();
    }
    // 空の映りこみ（奥ほど強く映る）
    const st = skyStops(sun);
    const g = ctx.createLinearGradient(0, bb.y0, 0, bb.y1);
    g.addColorStop(0, st[0]);
    g.addColorStop(0.55, st[1]);
    g.addColorStop(1, st[2]);
    ctx.fillStyle = g;
    ctx.fillRect(bb.x0, bb.y0, w, h);
    // 雲
    const drift = t * 5;
    for (let k = 0; k < 4; k++) {
      const cs = G.art.clouds[(k + Math.floor(p.seed)) % G.art.clouds.length];
      const cw = 300 * (0.8 + 0.3 * (k % 3)), ch = cw * 0.55;
      const span = w + cw;
      const cx = bb.x0 - cw + ((p.seed * 53 + k * 197 + drift * (1 + k * 0.15)) % span);
      const cy = bb.y0 + h * (0.05 + 0.27 * k) - ch * 0.4;
      ctx.globalAlpha = G.lerp(0.55, 0.9, sun) * (1 - k * 0.1);
      ctx.drawImage(cs, cx, cy, cw, ch);
      if (sun < 0.9) {
        // 雨雲の濃いところ
        ctx.globalAlpha = 0.3 * (1 - sun);
        ctx.drawImage(G.art.soft, cx + cw * 0.15, cy + ch * 0.5, cw * 0.75, ch * 0.7);
      }
    }
    ctx.globalAlpha = 1;
    // 木の枝の映りこみ
    for (const tr of W.trees) {
      const d = G.dist(tr.x, tr.y, p.cx, p.cy);
      if (d > tr.r + 420) continue;
      const a = Math.atan2(p.cy - tr.y, p.cx - tr.x);
      ctx.save();
      ctx.translate(tr.x + Math.sin(t * 0.4 + tr.ph) * 6, tr.y);
      ctx.rotate(a + Math.PI / 4 + Math.sin(t * 0.3 + tr.ph) * 0.01);
      ctx.globalAlpha = 0.6 * G.clamp(1.2 - d / (tr.r + 420), 0, 1);
      const S2 = 820;
      ctx.drawImage(G.art.branches, 0, -S2 / 2 - 60, S2, S2);
      ctx.restore();
    }
    // 虹
    if (p.rainbow && sun > 0.02) {
      const R = Math.max(w, h) * 1.05;
      const ox = bb.x1 + w * 0.15, oy = bb.y1 + h * 0.45;
      const cols = ['#ff4a3a', '#ff9a2a', '#ffe03a', '#4ad06a', '#3ab0ea', '#5a5ae0', '#a058e0'];
      const bw = R * 0.02;
      cols.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.07 * sun;
        ctx.lineWidth = bw * 3;
        ctx.beginPath();
        ctx.arc(ox, oy, R - i * bw, 0, G.TAU);
        ctx.stroke();
        ctx.globalAlpha = 0.13 * sun;
        ctx.lineWidth = bw * 1.2;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    // 水面の光の筋
    {
      const sg = ctx.createLinearGradient(bb.x0, bb.y0, bb.x0 + w * 0.6, bb.y0 + h * 0.6);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.45, `rgba(255,255,255,${0.1 + 0.08 * sun})`);
      sg.addColorStop(0.6, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(bb.x0, bb.y0, w, h);
    }
    // 太陽のきらめき
    if (sun > 0.02) {
      const gx = bb.x0 + w * p.glintU + Math.sin(t * 0.8 + p.seed) * 3;
      const gy = bb.y0 + h * p.glintV + Math.cos(t * 0.6 + p.seed) * 3;
      if (G.pointInPoly(gx, gy, p.pts)) {
        const tw = 0.85 + 0.15 * Math.sin(t * 7 + p.seed);
        const sz = 120 * tw;
        ctx.globalAlpha = sun;
        ctx.drawImage(G.art.glint, gx - sz / 2, gy - sz / 2, sz, sz);
        ctx.globalAlpha = 1;
      }
    }
    // ふちの浅いところは泥が透けて見える
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(64,48,32,0.1)';
    for (let lw = 60; lw >= 3; lw -= 5) {
      ctx.lineWidth = lw;
      ctx.stroke(p.path);
    }
    // 波紋
    for (const r of ripples) {
      if (r.p !== p) continue;
      const life = r.t / r.life;
      if (life >= 1) continue;
      for (let k = 0; k < 2; k++) {
        const tt = r.t - k * 0.22;
        if (tt <= 0) continue;
        const rad = (5 + tt * 46) * (0.55 + 0.45 * r.amp);
        const a = Math.pow(1 - life, 1.6) * Math.min(1, r.amp) * (k ? 0.5 : 0.9);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = `rgba(255,255,255,${a * (0.55 + 0.35 * sun)})`;
        ctx.beginPath();
        ctx.arc(r.x, r.y - 0.6, rad, 0, G.TAU);
        ctx.stroke();
        ctx.strokeStyle = `rgba(25,22,20,${a * 0.35})`;
        ctx.beginPath();
        ctx.arc(r.x, r.y + 1.6, Math.max(0, rad - 1.5), 0, G.TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
    // 水ぎわ（濡れた縁の光）
    ctx.strokeStyle = 'rgba(30,20,12,0.32)';
    ctx.lineWidth = 1.6;
    ctx.stroke(p.path);
    ctx.save();
    ctx.translate(0, -1.2);
    ctx.strokeStyle = `rgba(255,255,255,${0.16 + 0.2 * sun})`;
    ctx.lineWidth = 1.1;
    ctx.stroke(p.path);
    ctx.restore();
  }
  function drawSoftShadow(x, y, rx, ry, a) {
    ctx.globalAlpha = a;
    ctx.drawImage(G.art.soft, x - rx, y - ry, rx * 2, ry * 2);
    ctx.globalAlpha = 1;
  }
  function drawStones(v, sun) {
    const so = 2 + sun * 5;
    for (const s of W.stones) {
      if (!inRect(s.x, s.y, v, s.r * 2)) continue;
      drawSoftShadow(s.x + so * 0.6 * (s.r / 20) ** 0.5, s.y + so * (s.r / 20) ** 0.5, s.r * 1.25, s.r * 1.15, 0.35 + sun * 0.2);
      ctx.drawImage(s.spr.img, s.x - s.spr.size / 2, s.y - s.spr.size / 2, s.spr.size, s.spr.size);
    }
    // 小枝・どんぐり
    ctx.lineCap = 'round';
    for (const tw of W.twigs) {
      if (!inRect(tw.pts[0][0], tw.pts[0][1], v, 120)) continue;
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass ? tw.col : `rgba(0,0,0,${0.25 + sun * 0.15})`;
        ctx.lineWidth = tw.w;
        ctx.save();
        if (!pass) ctx.translate(1 + sun * 2, 1.5 + sun * 3);
        ctx.beginPath();
        tw.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        for (const b of tw.br) {
          const p = tw.pts[b.i];
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(p[0] + Math.cos(b.a) * b.l, p[1] + Math.sin(b.a) * b.l);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(255,240,220,0.2)';
      ctx.lineWidth = tw.w * 0.3;
      ctx.beginPath();
      tw.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1] - tw.w * 0.25) : ctx.moveTo(p[0], p[1] - tw.w * 0.25)));
      ctx.stroke();
    }
    for (const a of W.acorns) {
      if (!inRect(a.x, a.y, v, 20)) continue;
      ctx.save();
      ctx.translate(a.x, a.y);
      drawSoftShadow(1.5 + sun * 2, 2 + sun * 3, 9 * a.s, 7 * a.s, 0.45);
      ctx.rotate(a.rot);
      ctx.scale(a.s, a.s);
      const g = ctx.createRadialGradient(-2, -2, 0.5, 0, 0, 8);
      g.addColorStop(0, '#c98a4a');
      g.addColorStop(0.6, '#8a5628');
      g.addColorStop(1, '#4e2e14');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(1.5, 0, 8, 5.6, 0, 0, G.TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(1, -2.4, 3, 1, 0, 0, G.TAU);
      ctx.fill();
      if (a.cap) {
        ctx.fillStyle = '#6e5a3c';
        ctx.beginPath();
        ctx.ellipse(-5.5, 0, 3.6, 5.8, 0, 0, G.TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(40,30,20,0.5)';
        for (let i = -2; i <= 2; i++) { ctx.fillRect(-7, i * 2 - 0.4, 3, 0.8); }
      }
      ctx.restore();
    }
    // バケツとスコップ
    for (const o of [W.bucket, W.shovel]) {
      if (!inRect(o.x, o.y, v, 120)) continue;
      const sz = o.spr.size * o.s;
      ctx.save();
      ctx.translate(o.x, o.y);
      if (o.rot) ctx.rotate(o.rot);
      {
        const k = sz / o.spr.img.width, pd = o.spr.shPad * k;
        const ox = o === W.bucket ? 4 + sun * 12 : 2 + sun * 4, oy = o === W.bucket ? 6 + sun * 16 : 3 + sun * 6;
        ctx.globalAlpha = (o === W.bucket ? 0.45 : 0.35) + sun * 0.15;
        ctx.save();
        if (o.rot) ctx.rotate(-o.rot);
        ctx.translate(ox, oy);
        if (o.rot) ctx.rotate(o.rot);
        ctx.drawImage(o.spr.sh, -sz / 2 - pd, -sz / 2 - pd, o.spr.sh.width * k, o.spr.sh.height * k);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(o.spr.img, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    if (W.bucket && inRect(W.bucket.x, W.bucket.y, v, 120)) {
      // バケツの中の水面
      const b = W.bucket, R = b.spr.R * b.s - 10;
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x + 3, b.y + 3, R, 0, G.TAU);
      ctx.clip();
      const [c0, c1] = skyCols();
      ctx.globalAlpha = 0.35;
      const g = ctx.createLinearGradient(b.x - R, b.y - R, b.x + R, b.y + R);
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
      ctx.fillStyle = g;
      ctx.fillRect(b.x - R, b.y - R, R * 2 + 6, R * 2 + 6);
      ctx.restore();
    }
  }
  function drawDecoFlat(v) {
    for (const st of W.stages) {
      if (!st.deco || !inRect(st.perch[0], st.perch[1], v, 120)) continue;
      const d = st.deco;
      ctx.drawImage(d.spr.img, st.perch[0] - d.spr.size / 2, st.perch[1] - d.spr.size / 2, d.spr.size, d.spr.size);
    }
  }
  function bladePath(x0, y0, a, l, w, c) {
    const dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
    const ex = x0 + dx * l, ey = y0 + dy * l;
    const ca = a + c;
    const mx = x0 + Math.cos(ca) * l * 0.55, my = y0 + Math.sin(ca) * l * 0.55;
    ctx.beginPath();
    ctx.moveTo(x0 + px * w * 0.5, y0 + py * w * 0.5);
    ctx.quadraticCurveTo(mx + px * w * 0.32, my + py * w * 0.32, ex, ey);
    ctx.quadraticCurveTo(mx - px * w * 0.32, my - py * w * 0.32, x0 - px * w * 0.5, y0 - py * w * 0.5);
    ctx.closePath();
  }
  function drawGrass(v, t, sun) {
    const o = 2 + sun * 6;
    for (const g of W.grass) {
      if (!inRect(g.x, g.y, v, 60)) continue;
      if (g.kick) g.kick = Math.max(0, g.kick - 0.02);
      const kick = g.kick || 0;
      ctx.fillStyle = `rgba(0,0,0,${0.2 + sun * 0.12})`;
      for (const b of g.blades) {
        const a = b.a + Math.sin(t * 1.3 + g.ph + b.ph * 0.3) * 0.1 + Math.sin(t * 9 + b.ph) * 0.15 * kick;
        bladePath(g.x + b.ox + o * 0.4, g.y + b.oy + o * 0.6, a, b.l + o * 0.5, b.w, b.c);
        ctx.fill();
      }
      drawSoftShadow(g.x + 1, g.y + 2, 10, 9, 0.35);
      for (const b of g.blades) {
        const a = b.a + Math.sin(t * 1.3 + g.ph + b.ph * 0.3) * 0.1 + Math.sin(t * 9 + b.ph) * 0.15 * kick;
        const bx = g.x + b.ox, by = g.y + b.oy;
        bladePath(bx, by, a, b.l, b.w, b.c);
        ctx.fillStyle = b.col;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,220,0.18)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + Math.cos(a + b.c) * b.l * 0.55, by + Math.sin(a + b.c) * b.l * 0.55, bx + Math.cos(a) * b.l * 0.92, by + Math.sin(a) * b.l * 0.92);
        ctx.stroke();
      }
    }
  }
  function drawBed(v, t, sun) {
    const b = W.bed;
    if (!inRect(b.x, b.y, v, 220)) return;
    drawSoftShadow(b.x + 4 + sun * 8, b.y + 6 + sun * 10, b.r * 1.05, b.r * 0.9, 0.3);
    const fs = b.foliage;
    ctx.drawImage(fs.img, b.x - fs.size / 2, b.y - fs.size / 2, fs.size, fs.size);
    const pot = W.pot;
    const ps = pot.spr.size * (pot.R / pot.spr.R);
    drawSoftShadow(pot.x + 6 + sun * 14, pot.y + 8 + sun * 18, pot.R * 1.15, pot.R * 1.1, 0.45 + sun * 0.2);
    ctx.drawImage(pot.spr.img, pot.x - ps / 2, pot.y - ps / 2, ps, ps);
    for (const f of b.flowers) {
      if (f.kick) f.kick = Math.max(0, f.kick - 0.015);
      const kick = f.kick || 0;
      const sw = Math.sin(t * 1.1 + f.ph) * 0.05 + Math.sin(t * 8 + f.ph) * 0.1 * kick;
      const sz = f.spr.size * f.s * (1 + 0.08 * kick);
      ctx.save();
      ctx.translate(f.x + Math.sin(t * 0.9 + f.ph) * 1.2, f.y + Math.cos(t * 0.8 + f.ph) * 0.8);
      ctx.rotate(f.rot + sw);
      drawSoftShadow(2 + sun * 4, 3 + sun * 6, sz * 0.5, sz * 0.48, 0.25 + sun * 0.15);
      ctx.drawImage(f.spr.img, -sz * 0.727, -sz * 0.727, sz * 1.455, sz * 1.455);
      ctx.restore();
    }
  }
  function drawBirds(sun) {
    for (const b of birds) {
      const t = b.t;
      const x = G.lerp(b.sx, b.ex, t), y = G.lerp(b.sy, b.ey, t);
      const a = Math.atan2(b.ey - b.sy, b.ex - b.sx);
      const flap = Math.sin(t * 40);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(b.s * 1.6, b.s * 1.6);
      ctx.fillStyle = `rgba(20,14,8,${0.16 * sun})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 6, 0, 0, G.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(-4, -30 * (0.4 + 0.6 * Math.abs(flap)), -14, -34 * (0.3 + 0.7 * Math.abs(flap)));
      ctx.quadraticCurveTo(-8, -8, -6, 0);
      ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(-4, 30 * (0.4 + 0.6 * Math.abs(flap)), -14, 34 * (0.3 + 0.7 * Math.abs(flap)));
      ctx.quadraticCurveTo(-8, 8, -6, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, 0); ctx.lineTo(-30, -6); ctx.lineTo(-30, 6); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  function drawSparks(dt, sun) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += dt;
      if (s.t > s.life) { sparks.splice(i, 1); continue; }
      if (s.t < 0) continue;
      const f = s.t / s.life;
      if (s.kind === 'drop') {
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vz -= 380 * dt; s.z = Math.max(0, s.z + s.vz * dt);
        ctx.fillStyle = s.col === 'mud' ? `rgba(70,50,30,${0.7 * (1 - f)})` : `rgba(235,245,255,${0.8 * (1 - f)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y - s.z * 0.15, s.col === 'mud' ? 1.6 : 1.8, 0, G.TAU);
        ctx.fill();
      } else {
        s.y += s.vy * dt;
        const a = Math.sin(Math.PI * f);
        const sz = 22 * s.s * (0.6 + 0.4 * a);
        ctx.globalAlpha = a * (0.55 + 0.45 * sun);
        ctx.drawImage(G.art.spark, s.x - sz / 2, s.y - sz / 2, sz, sz);
        ctx.globalAlpha = 1;
      }
    }
  }
  function overlayGrad(rgb, amax) {
    const f = S.front;
    const g = ctx.createLinearGradient(0, 0, VW, VH);
    const a = G.clamp(f - 0.13, 0, 1), b = G.clamp(f + 0.13, 0, 1);
    const col = (al) => `rgba(${rgb},${al})`;
    const alphaAt = (p) => amax * G.sstep(f - 0.13, f + 0.13, p);
    g.addColorStop(0, col(alphaAt(0)));
    if (a > 0 && a < 1) g.addColorStop(a, col(alphaAt(a)));
    if (b > a && b < 1) g.addColorStop(b, col(alphaAt(b)));
    g.addColorStop(1, col(alphaAt(1)));
    return g;
  }
  function drawLighting() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (S.front < 1.27) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = overlayGrad('172,180,194', 1);
      ctx.fillRect(0, 0, VW, VH);
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = overlayGrad('128,128,128', 0.55);
      ctx.fillRect(0, 0, VW, VH);
    }
    if (S.sun > 0) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = 0.3 * S.sun;
      ctx.fillStyle = '#ffd59a';
      ctx.fillRect(0, 0, VW, VH);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.2 * S.sun;
      ctx.fillStyle = '#c4ab90';
      ctx.fillRect(0, 0, VW, VH);
      // 光の帯が通りすぎる瞬間
      if (S.sunP > 0 && S.sunP < 1) {
        const f = S.front;
        const g = ctx.createLinearGradient(0, 0, VW, VH);
        const a = G.clamp(f - 0.18, 0, 1), m = G.clamp(f - 0.04, 0, 1), b = G.clamp(f + 0.05, 0, 1);
        g.addColorStop(0, 'rgba(255,240,200,0)');
        if (a > 0 && a < 1) g.addColorStop(a, 'rgba(255,240,200,0)');
        if (m > a && m < 1) g.addColorStop(m, 'rgba(255,240,200,0.5)');
        if (b > m && b < 1) g.addColorStop(b, 'rgba(255,240,200,0)');
        g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.globalAlpha = Math.sin(Math.PI * S.sunP) * 0.7;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, VW, VH);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.hypot(VW, VH) * 0.62);
    vg.addColorStop(0, 'rgba(20,12,6,0)');
    vg.addColorStop(1, `rgba(20,12,6,${0.32 - S.sun * 0.08})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VW, VH);
  }

  function render(dt) {
    const t = S.t, sun = S.sun;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#4a3a2d';
    ctx.fillRect(0, 0, VW, VH);
    ctx.save();
    ctx.translate(VW / 2, VH / 2);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.x, -cam.y);
    const v = viewRect(10);
    drawGround(v);
    for (const p of W.puddles) if (bbHit(p.bbox, v)) drawPuddle(p, t);
    drawDecoFlat(v);
    drawStones(v, sun);
    // 葉の下にかくれている子
    for (const c of creatures) if (c.hidden && inRect(c.x, c.y, v, 50)) c.draw(ctx, t, sun);
    for (const l of leaves) if (l.state === 'ground' && inRect(l.x, l.y, v, 60)) l.draw(ctx, t, sun);
    for (const p of W.puddles) {
      if (!bbHit(p.bbox, v)) continue;
      for (const l of p.leaves) l.draw(ctx, t, sun);
    }
    for (const c of creatures) if (!c.hidden && c.z <= 0.05 && c.mode !== 'perch' && inRect(c.x, c.y, v, 50)) c.draw(ctx, t, sun);
    drawBed(v, t, sun);
    drawGrass(v, t, sun);
    for (const c of creatures) if (!c.hidden && (c.z > 0.05 || c.mode === 'perch') && inRect(c.x, c.y, v, 80)) c.draw(ctx, t, sun);
    drawSparks(dt, sun);
    for (const l of leaves) if (l.state === 'air' && inRect(l.x, l.y, v, 120)) l.draw(ctx, t, sun);
    for (const l of leaves) if (l.state === 'held') l.draw(ctx, t, sun);
    // 木もれ日・雲の影・鳥の影
    for (const tr of W.trees) {
      const R = tr.r;
      if (!inRect(tr.x, tr.y, v, R)) continue;
      ctx.globalAlpha = 0.05 + 0.3 * sun;
      const sx = Math.sin(t * 0.5 + tr.ph) * 6, sy = Math.cos(t * 0.37 + tr.ph) * 4;
      ctx.drawImage(G.art.canopy, tr.x - R + sx + sun * 40, tr.y - R + sy + sun * 60, R * 2, R * 2);
      ctx.globalAlpha = 1;
    }
    if (sun > 0) {
      for (let k = 0; k < 3; k++) {
        const cw = 1300;
        const span = (W.ground.x1 - W.ground.x0) + cw;
        const cx = W.ground.x0 - cw + ((k * 977 + t * 14) % span);
        const cy = W.core.y0 + (W.core.y1 - W.core.y0) * (0.2 + 0.35 * k);
        drawSoftShadow(cx, cy, cw * 0.5, cw * 0.32, 0.1 * sun);
      }
    }
    drawBirds(sun);
    ctx.restore();
    drawLighting();
  }

  // ---------- 更新 ----------
  function update(dt) {
    S.t += dt;
    updateSun(dt);
    updateCam(dt);
    updateHeld(dt);
    for (const l of leaves) {
      if (l.state === 'air') l.updateAir(dt);
      else if (l.wig > 0) l.wig = Math.max(0, l.wig - dt * 1.4);
    }
    updateFloat(dt);
    updateStage(dt);
    if (S.phase !== 'free') {
      updateHead(dt);
      updateFollowers(dt);
    }
    updateHomes(dt);
    // 葉っぱの下にかくれているあいだ（自分で這い出すときも）
    const cl = S.coverLeaf;
    if (cl && cl.state === 'ground' && (S.phase === 'start' || S.phase === 'toA')) {
      head.hidden = !S.revealed || G.dist(head.x, head.y, cl.x, cl.y) < cl.r * 0.72;
    } else head.hidden = false;
    for (const c of creatures) c.update(dt, S.t);
    updateOnLeaves();
    updateAmbient(dt);
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].t += dt;
      if (ripples[i].t > ripples[i].life) ripples.splice(i, 1);
    }
  }

  // ---------- サイズ ----------
  function resize() {
    VW = window.innerWidth;
    VH = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.round(VW * DPR);
    cvs.height = Math.round(VH * DPR);
    if (camShot) camShot.to = camShot.fn();
    else if (camHold) { const f = camHold.fn(); cam.x = f.x; cam.y = f.y; cam.z = f.z; camHold.f = f; }
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  resize();
  {
    const f = stageFrame(0);
    cam.x = f.x; cam.y = f.y; cam.z = f.z;
    camHold = { fn: () => stageFrame(0), f };
  }

  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    update(dt);
    render(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  // テスト用の窓口（画面には何も出さない）
  window.__c10 = { S, W, P, leaves, creatures, cam, toScreen, toWorld, head, stageFrame, camBusy: () => !!camShot || camQueue.length > 0, activeStage };
})(window.G);
