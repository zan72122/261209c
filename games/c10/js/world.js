'use strict';
// 庭のレイアウト（水たまり・道すじ・石・草・落ち葉の置き場所）をつくる
(function (G) {
  const SP = 56; // 足場1枚ぶんの間隔

  function puddleShape(c, ang, a, b, rand, opts) {
    opts = opts || {};
    const dir = [Math.cos(ang), Math.sin(ang)], perp = [-Math.sin(ang), Math.cos(ang)];
    const n1 = G.noise1(rand, 12), n2 = G.noise1(rand, 7);
    const bend = opts.round ? 0 : (rand() - 0.5) * 0.6 * a;
    const skew = (rand() - 0.5) * 0.3;
    const pts = [];
    const N = 110;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * G.TAU;
      const cu = Math.cos(t), sv = Math.sin(t);
      const mask = opts.round ? 1 : 0.2 + 0.8 * Math.abs(sv);
      const r = 1 + (n1((t / G.TAU) * 12) * 0.11 + n2((t / G.TAU) * 7) * 0.07) * mask;
      let u = cu * a * r;
      const v = sv * b * r * (1 + skew * cu);
      u += bend * (v / b) * (v / b);
      pts.push([c[0] + dir[0] * u + perp[0] * v, c[1] + dir[1] * u + perp[1] * v]);
    }
    return { pts, dir, perp };
  }

  function makePuddle(pts, extra) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, cx = 0, cy = 0;
    for (const p of pts) {
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
      cx += p[0]; cy += p[1];
    }
    cx /= pts.length; cy /= pts.length;
    return Object.assign({
      pts, path: G.smoothPath2D(pts), bbox: { x0, y0, x1, y1 }, cx, cy,
      leaves: [], slots: null, bridged: false, stage: -1, seed: Math.random() * 1000,
    }, extra || {});
  }

  G.buildWorld = function (portrait) {
    const rand = G.rng(20261209);
    const T = portrait ? (p) => [p[1], p[0]] : (p) => [p[0], p[1]];
    const TA = portrait ? (a) => Math.PI / 2 - a : (a) => a;
    const defs = [
      { c: [520, 330], ang: 0, n: 2, b: 175, friend: 'ladybug' },
      { c: [1160, 300], ang: -0.06, n: 3, b: 190, friend: 'snail' },
      { c: [1830, 440], ang: 0.62, n: 3, b: 195, friend: 'ants' },
      { c: [1990, 1060], ang: 1.62, n: 4, b: 210, friend: 'pillbaby' },
      { c: [1290, 1240], ang: Math.PI, n: 4, b: 200, friend: 'ladybug2' },
      { c: [640, 960], ang: -Math.PI / 2 - 0.12, n: 5, b: 215, friend: null },
    ];
    const P0 = T([250, 330]);
    const F = T([1190, 700]);
    const world = { portrait, P0, F, stages: [], extras: [], puddles: [] };

    // ステージの水たまり
    defs.forEach((d, k) => {
      const c = T(d.c), ang = TA(d.ang);
      const a = (d.n * SP) / 2;
      const sh = puddleShape(c, ang, a, d.b, rand);
      const pd = makePuddle(sh.pts, { stage: k });
      const dir = sh.dir, perp = sh.perp;
      const march = (sg) => {
        let s = 0;
        while (s < 600 && G.pointInPoly(c[0] + dir[0] * s * sg, c[1] + dir[1] * s * sg, sh.pts)) s += 1;
        return [c[0] + dir[0] * s * sg, c[1] + dir[1] * s * sg];
      };
      const A = march(-1), B = march(1);
      const Ap = [A[0] - dir[0] * 26, A[1] - dir[1] * 26];
      const Bp = [B[0] + dir[0] * 26, B[1] + dir[1] * 26];
      const slots = [];
      for (let j = 1; j <= d.n; j++) {
        const f = (j - 0.5) / d.n;
        slots.push({
          i: j - 1,
          x: A[0] + (B[0] - A[0]) * f + perp[0] * (rand() - 0.5) * 8,
          y: A[1] + (B[1] - A[1]) * f + perp[1] * (rand() - 0.5) * 8,
          rot: ang + Math.PI / 2 + (j % 2 ? 0 : Math.PI) + (rand() - 0.5) * 0.7,
          leaf: null, settled: false,
        });
      }
      pd.slots = slots;
      const st = { k, c, ang, dir, perp, a, b: d.b, n: d.n, A, B, Ap, Bp, slots, puddle: pd, friendKind: d.friend };
      world.stages.push(st);
      world.puddles.push(pd);
    });
    const S = world.stages;
    const last = S[S.length - 1];
    // 花壇の手前（ゴール地点）
    {
      const dx = last.Bp[0] - F[0], dy = last.Bp[1] - F[1], l = Math.hypot(dx, dy);
      world.Fend = [F[0] + (dx / l) * 150, F[1] + (dy / l) * 150];
    }

    // 道すじ（陸の上の歩くルート）
    const land = [];
    {
      const s0 = S[0];
      land.push(G.sampleBezier(P0, [P0[0] + s0.dir[0] * 40, P0[1] + s0.dir[1] * 40], [s0.Ap[0] - s0.dir[0] * 50, s0.Ap[1] - s0.dir[1] * 50], s0.Ap, 14));
      for (let k = 0; k < S.length - 1; k++) {
        const a = S[k], b = S[k + 1];
        const d = G.dist(a.Bp[0], a.Bp[1], b.Ap[0], b.Ap[1]);
        const L = d * 0.38;
        land.push(G.sampleBezier(a.Bp, [a.Bp[0] + a.dir[0] * L, a.Bp[1] + a.dir[1] * L], [b.Ap[0] - b.dir[0] * L, b.Ap[1] - b.dir[1] * L], b.Ap, 14));
      }
      const d = G.dist(last.Bp[0], last.Bp[1], world.Fend[0], world.Fend[1]);
      const fx = world.Fend[0] - F[0], fy = world.Fend[1] - F[1], fl = Math.hypot(fx, fy);
      land.push(G.sampleBezier(last.Bp, [last.Bp[0] + last.dir[0] * d * 0.4, last.Bp[1] + last.dir[1] * d * 0.4],
        [world.Fend[0] + (fx / fl) * d * 0.35, world.Fend[1] + (fy / fl) * d * 0.35], world.Fend, 14));
    }
    world.land = land; // land[0]: スタート→1つめ, land[k+1]: k の向こう岸→k+1
    const corridor = [];
    land.forEach((seg, i) => {
      seg.forEach((p) => corridor.push(p));
      if (i < S.length) { corridor.push(S[i].A); corridor.push(S[i].B); }
    });
    world.corridor = corridor;
    const nearRoute = (x, y) => {
      let m = 1e9;
      for (const seg of land) m = Math.min(m, G.distToPolyline(x, y, seg));
      for (const s of S) m = Math.min(m, G.distToSeg(x, y, s.Ap[0], s.Ap[1], s.Bp[0], s.Bp[1]));
      return m;
    };
    world.nearRoute = nearRoute;

    // 仲間の居場所
    S.forEach((s, k) => {
      if (!s.friendKind) return;
      const next = land[k + 1];
      let best = null, bestD = -1;
      for (const side of [-1, 1]) {
        const p = [s.Bp[0] + s.dir[0] * 34 + s.perp[0] * side * 52, s.Bp[1] + s.dir[1] * 34 + s.perp[1] * side * 52];
        const dd = G.distToPolyline(p[0], p[1], next);
        if (dd > bestD) { bestD = dd; best = p; }
      }
      s.perch = best;
    });

    const inAnyPuddle = (x, y, m) => {
      for (const p of world.puddles) {
        if (x < p.bbox.x0 - m || x > p.bbox.x1 + m || y < p.bbox.y0 - m || y > p.bbox.y1 + m) continue;
        if (G.sdPoly(x, y, p.pts) < m) return true;
      }
      return false;
    };
    world.inAnyPuddle = inAnyPuddle;

    // 全体の範囲
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    const grow = (x, y, m) => { bx0 = Math.min(bx0, x - m); by0 = Math.min(by0, y - m); bx1 = Math.max(bx1, x + m); by1 = Math.max(by1, y + m); };
    world.puddles.forEach((p) => { grow(p.bbox.x0, p.bbox.y0, 0); grow(p.bbox.x1, p.bbox.y1, 0); });
    grow(P0[0], P0[1], 120); grow(F[0], F[1], 200);
    world.core = { x0: bx0, y0: by0, x1: bx1, y1: by1 };

    // 飾りの水たまり
    {
      let tries = 0;
      while (world.extras.length < 7 && tries < 3000) {
        tries++;
        const x = G.lerp(bx0 - 60, bx1 + 60, rand()), y = G.lerp(by0 - 60, by1 + 60, rand());
        const r = 44 + rand() * 46;
        if (nearRoute(x, y) < r + 60) continue;
        if (G.dist(x, y, F[0], F[1]) < r + 210) continue;
        if (G.dist(x, y, P0[0], P0[1]) < r + 160) continue;
        if (inAnyPuddle(x, y, r + 70)) continue;
        if (S.some((s) => s.perch && G.dist(x, y, s.perch[0], s.perch[1]) < r + 70)) continue;
        const sh = puddleShape([x, y], rand() * G.TAU, r, r * (0.7 + rand() * 0.6), rand, { round: true });
        const pd = makePuddle(sh.pts, { stage: -1 });
        world.extras.push(pd);
        world.puddles.push(pd);
      }
    }

    // 石・草・小枝・どんぐり
    const blockers = []; // {x,y,r}
    const free = (x, y, r, routeM) => {
      if (inAnyPuddle(x, y, r + 8)) return false;
      if (nearRoute(x, y) < r + (routeM === undefined ? 30 : routeM)) return false;
      if (G.dist(x, y, F[0], F[1]) < r + 160) return false;
      if (G.dist(x, y, P0[0], P0[1]) < r + 50) return false;
      for (const s of S) if (s.perch && G.dist(x, y, s.perch[0], s.perch[1]) < r + 55) return false;
      for (const b of blockers) if (G.dist(x, y, b.x, b.y) < r + b.r + 4) return false;
      return true;
    };
    world.stones = [];
    const addStone = (x, y, r, flat) => {
      const spr = G.art.stoneSprite(r, rand, flat);
      world.stones.push({ x, y, r, spr, rot: rand() * G.TAU });
      blockers.push({ x, y, r });
    };
    // 水たまりの端の近くの石（水には入れない）
    S.forEach((s) => {
      for (const sg of [-1, 1]) {
        const r = 16 + rand() * 18;
        const side = (rand() - 0.5) * 2;
        const ex = s.c[0] + s.perp[0] * (s.b + r + 18) * sg + s.dir[0] * side * s.a;
        const ey = s.c[1] + s.perp[1] * (s.b + r + 18) * sg + s.dir[1] * side * s.a;
        if (rand() < 0.75 && free(ex, ey, r, 24)) addStone(ex, ey, r);
      }
    });
    // 仲間の居場所の石
    if (S[1].perch) addStone(S[1].perch[0] + 6, S[1].perch[1] + 4, 34, true);
    // 大きな石と小石
    {
      let tries = 0, big = 0;
      while (big < 4 && tries < 2000) {
        tries++;
        const x = G.lerp(bx0, bx1, rand()), y = G.lerp(by0, by1, rand()), r = 50 + rand() * 26;
        if (!free(x, y, r, 50)) continue;
        addStone(x, y, r);
        big++;
      }
      let small = 0;
      tries = 0;
      while (small < 46 && tries < 4000) {
        tries++;
        const x = G.lerp(bx0 - 150, bx1 + 150, rand()), y = G.lerp(by0 - 150, by1 + 150, rand()), r = 5 + Math.pow(rand(), 1.6) * 20;
        if (!free(x, y, r, 22)) continue;
        addStone(x, y, r);
        small++;
      }
    }
    // 草むら
    world.grass = [];
    {
      let tries = 0;
      while (world.grass.length < 70 && tries < 6000) {
        tries++;
        let x, y;
        if (rand() < 0.55) {
          // 周りのふち寄り
          const side = Math.floor(rand() * 4);
          const m = 40 + rand() * 260;
          x = side === 0 ? bx0 - m + 120 : side === 1 ? bx1 + m - 120 : G.lerp(bx0 - 200, bx1 + 200, rand());
          y = side === 2 ? by0 - m + 120 : side === 3 ? by1 + m - 120 : G.lerp(by0 - 200, by1 + 200, rand());
        } else {
          const b = blockers[Math.floor(rand() * blockers.length)];
          const a = rand() * G.TAU;
          x = b.x + Math.cos(a) * (b.r + 12);
          y = b.y + Math.sin(a) * (b.r + 12);
        }
        const r = 18;
        if (inAnyPuddle(x, y, 14)) continue;
        if (nearRoute(x, y) < 40) continue;
        if (G.dist(x, y, F[0], F[1]) < 170) continue;
        if (G.dist(x, y, P0[0], P0[1]) < 70) continue;
        if (S.some((s) => s.perch && G.dist(x, y, s.perch[0], s.perch[1]) < 60)) continue;
        if (world.grass.some((g) => G.dist(x, y, g.x, g.y) < 30)) continue;
        const nb = 20 + Math.floor(rand() * 16);
        const blades = [];
        const dry = rand() < 0.3;
        const lean = rand() * G.TAU, leanK = 0.3 + rand() * 0.5;
        for (let i = 0; i < nb; i++) {
          const col = dry && rand() < 0.5 ? G.pick(['#a39a52', '#b0a060', '#8f8a4a'], rand) : G.pick(['#5d8a3a', '#6e9a42', '#4f7a32', '#88a24a', '#7a9a3a', '#66903c', '#577f34'], rand);
          // 片側に流れるように
          let a = rand() * G.TAU;
          a += G.angDiff(a, lean) * leanK * rand();
          const ba = rand() * G.TAU, br = rand() * 7;
          blades.push({
            ox: Math.cos(ba) * br, oy: Math.sin(ba) * br,
            a, l: 18 + rand() * 34, w: 2 + rand() * 2.4, c: (rand() < 0.5 ? -1 : 1) * (0.2 + rand() * 0.55),
            col, ph: rand() * G.TAU,
          });
        }
        blades.sort((p, q) => q.l - p.l);
        world.grass.push({ x, y, blades, ph: rand() * G.TAU });
      }
    }
    world.twigs = [];
    world.acorns = [];
    {
      let tries = 0;
      while (world.twigs.length < 12 && tries < 2000) {
        tries++;
        const x = G.lerp(bx0, bx1, rand()), y = G.lerp(by0, by1, rand());
        if (!free(x, y, 30, 24)) continue;
        const a = rand() * G.TAU, l = 40 + rand() * 60;
        const pts = [[x, y]];
        let cx = x, cy = y, aa = a;
        for (let i = 0; i < 5; i++) { aa += (rand() - 0.5) * 0.4; cx += Math.cos(aa) * l / 5; cy += Math.sin(aa) * l / 5; pts.push([cx, cy]); }
        const br = [];
        if (rand() < 0.7) { const i = 1 + Math.floor(rand() * 3); br.push({ i, a: aa + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.5), l: 10 + rand() * 18 }); }
        world.twigs.push({ pts, w: 2.2 + rand() * 2.2, br, col: G.pick(['#5a3e28', '#4a3322', '#6b4a30'], rand) });
      }
      tries = 0;
      while (world.acorns.length < 16 && tries < 3000) {
        tries++;
        const x = G.lerp(bx0, bx1, rand()), y = G.lerp(by0, by1, rand());
        if (!free(x, y, 10, 18)) continue;
        world.acorns.push({ x, y, rot: rand() * G.TAU, s: 0.85 + rand() * 0.3, cap: rand() < 0.7 });
        blockers.push({ x, y, r: 8 });
      }
    }
    // こけ
    world.moss = [];
    world.stones.forEach((s) => { if (rand() < 0.55) world.moss.push({ x: s.x + (rand() - 0.5) * s.r, y: s.y + (rand() - 0.5) * s.r, r: s.r * (1.2 + rand() * 1.4) }); });
    for (let i = 0; i < 14; i++) {
      const x = G.lerp(bx0 - 200, bx1 + 200, rand()), y = G.lerp(by0 - 200, by1 + 200, rand());
      if (inAnyPuddle(x, y, 20)) continue;
      world.moss.push({ x, y, r: 40 + rand() * 90 });
    }

    // 花壇とゴール
    world.bed = { x: F[0], y: F[1], r: 132, foliage: G.art.foliageSprite('bed', rand, 132), flowers: [] };
    world.pot = { x: F[0] + 8, y: F[1] - 6, spr: G.art.potSprite(), R: 50 };
    {
      const pcols = [
        { top: '#7b4bc4', side: '#8f5fd6', low: '#8f5fd6', blotch: '#2a1048' },
        { top: '#f3d64a', side: '#f6dc52', low: '#f6dc52', blotch: '#6a2a12' },
        { top: '#f5f2ff', side: '#f0ecfa', low: '#f0ecfa', blotch: '#5a3a8a' },
        { top: '#e88a2e', side: '#f29a36', low: '#f29a36', blotch: '#5a1a0a' },
        { top: '#5a72d8', side: '#8aa0f0', low: '#8aa0f0', blotch: '#1a1a5a' },
        { top: '#b03a6a', side: '#f3d64a', low: '#f3d64a', blotch: '#5a1a3a' },
      ];
      const sprites = pcols.map((pc) => G.art.pansySprite(pc, rand));
      world.pansySprites = sprites;
      let tries = 0;
      while (world.bed.flowers.length < 13 && tries < 600) {
        tries++;
        const a = rand() * G.TAU, rr = 60 + Math.sqrt(rand()) * 72;
        const x = F[0] + Math.cos(a) * rr, y = F[1] + Math.sin(a) * rr * 0.85;
        if (world.bed.flowers.some((f) => G.dist(x, y, f.x, f.y) < 34)) continue;
        world.bed.flowers.push({ x, y, spr: G.pick(sprites, rand), rot: rand() * G.TAU, s: 0.95 + rand() * 0.25, ph: rand() * G.TAU, inPot: false });
      }
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * G.TAU + 0.4;
        world.bed.flowers.push({ x: world.pot.x + Math.cos(a) * 18, y: world.pot.y + Math.sin(a) * 18, spr: sprites[i], rot: rand() * G.TAU, s: 1, ph: rand() * G.TAU, inPot: true });
      }
    }
    // 仲間の居場所の飾り
    S.forEach((s) => {
      if (!s.perch) return;
      if (s.friendKind === 'ladybug') s.deco = { kind: 'clover', spr: G.art.foliageSprite('clover', rand, 46) };
      if (s.friendKind === 'ants') s.deco = { kind: 'anthole', spr: G.art.antholeSprite(rand) };
      if (s.friendKind === 'ladybug2') s.deco = { kind: 'dandelion', spr: G.art.foliageSprite('dandelion', rand, 44) };
      if (s.friendKind === 'pillbaby') s.deco = { kind: 'clover', spr: G.art.foliageSprite('clover', rand, 34) };
    });

    // バケツとスコップ（スタート地点の近く）
    {
      const d0 = S[0].dir, p0 = S[0].perp;
      world.bucket = { x: P0[0] - d0[0] * 120 + p0[0] * 150, y: P0[1] - d0[1] * 120 + p0[1] * 150, spr: G.art.bucketSprite(), s: 1.55 };
      world.shovel = { x: world.bucket.x + d0[0] * 120 + p0[0] * 60, y: world.bucket.y + d0[1] * 120 + p0[1] * 60, spr: G.art.shovelSprite(), s: 1.45, rot: 0.4 };
    }

    // 落ち葉の置き場所
    world.leafSpots = [];
    const leafFree = (x, y, m) => {
      if (inAnyPuddle(x, y, 26)) return false;
      if (G.dist(x, y, F[0], F[1]) < 150) return false;
      for (const st of world.stones) if (G.dist(x, y, st.x, st.y) < st.r + 22) return false;
      for (const l of world.leafSpots) if (G.dist(x, y, l.x, l.y) < m) return false;
      for (const s of S) if (s.perch && G.dist(x, y, s.perch[0], s.perch[1]) < 50) return false;
      if (G.dist(x, y, world.bucket.x, world.bucket.y) < 80) return false;
      return true;
    };
    // スタートの葉（下にダンゴムシ）
    world.leafSpots.push({ x: P0[0], y: P0[1], stage: 0, cover: true, type: 'maple' });
    S.forEach((s, k) => {
      const want = s.n + (k === 0 ? 1 : 2);
      let got = 0, tries = 0;
      while (got < want && tries < 3000) {
        tries++;
        const u = -40 - rand() * 210, v = (rand() - 0.5) * 2 * (s.b * 0.9);
        let x = s.Ap[0] + s.dir[0] * u + s.perp[0] * v;
        let y = s.Ap[1] + s.dir[1] * u + s.perp[1] * v;
        if (k === 0 && got === 0) { // 最初の1枚は岸のすぐそば
          x = s.Ap[0] - s.dir[0] * 30 + s.perp[0] * 75;
          y = s.Ap[1] - s.dir[1] * 30 + s.perp[1] * 75;
        }
        if (!leafFree(x, y, 58)) continue;
        if (nearRoute(x, y) < 18 && rand() < 0.6) continue;
        if (G.dist(x, y, s.Ap[0], s.Ap[1]) > 300) continue;
        world.leafSpots.push({ x, y, stage: k });
        got++;
      }
    });
    {
      let tries = 0, got = 0;
      while (got < 46 && tries < 5000) {
        tries++;
        const x = G.lerp(bx0 - 120, bx1 + 120, rand()), y = G.lerp(by0 - 120, by1 + 120, rand());
        if (!leafFree(x, y, 46)) continue;
        world.leafSpots.push({ x, y, stage: -1 });
        got++;
      }
    }

    // 木（木もれ日と水面に映る枝）
    world.trees = [T([-380, -300]), T([2520, 760]), T([700, 1620])].map((p, i) => ({ x: p[0], y: p[1], r: 560 - i * 60, ph: i * 1.7 }));

    // 地面の範囲
    world.ground = { x0: bx0 - 900, y0: by0 - 900, x1: bx1 + 900, y1: by1 + 900 };
    renderGround(world, rand);
    return world;
  };

  function renderGround(world, rand) {
    const GR = 0.5;
    const r = world.ground;
    const W = (r.x1 - r.x0) * GR, H = (r.y1 - r.y0) * GR;
    const c = G.canvas(W, H), x = c.getContext('2d');
    x.scale(GR, GR);
    x.translate(-r.x0, -r.y0);
    x.fillStyle = '#4a3a2d';
    x.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
    const cols = ['#3c2e23', '#5c4a3e', '#6a5640', '#42342a', '#5a3e2c', '#5a4e3e', '#352820', '#6e5c46', '#74624a'];
    const area = (r.x1 - r.x0) * (r.y1 - r.y0);
    const nb = Math.round(area / 9000);
    for (let i = 0; i < nb; i++) {
      const px = G.lerp(r.x0, r.x1, rand()), py = G.lerp(r.y0, r.y1, rand());
      const rr = 40 + rand() * 200;
      const col = G.pick(cols, rand);
      const g = x.createRadialGradient(px, py, 0, px, py, rr);
      g.addColorStop(0, G.withAlpha(col, 0.18 + rand() * 0.2));
      g.addColorStop(1, G.withAlpha(col, 0));
      x.fillStyle = g;
      x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    // こけ
    for (const m of world.moss) {
      const n = Math.round(m.r * 1.6);
      for (let i = 0; i < n; i++) {
        const a = rand() * G.TAU, rr = Math.sqrt(rand()) * m.r;
        const px = m.x + Math.cos(a) * rr, py = m.y + Math.sin(a) * rr;
        const s = 6 + rand() * 16;
        const col = G.pick(['#4d6a2a', '#5f7d30', '#3e5824', '#6f8a38', '#556b2e'], rand);
        const g = x.createRadialGradient(px, py, 0, px, py, s);
        g.addColorStop(0, G.withAlpha(col, 0.55 + rand() * 0.3));
        g.addColorStop(1, G.withAlpha(col, 0));
        x.fillStyle = g;
        x.fillRect(px - s, py - s, s * 2, s * 2);
      }
      for (let i = 0; i < n * 3; i++) {
        const a = rand() * G.TAU, rr = Math.sqrt(rand()) * m.r * 0.9;
        x.fillStyle = rand() < 0.5 ? 'rgba(150,180,80,0.45)' : 'rgba(40,60,20,0.4)';
        x.fillRect(m.x + Math.cos(a) * rr, m.y + Math.sin(a) * rr, 2, 2);
      }
    }
    // 石の周りの湿り
    for (const s of world.stones) {
      const g = x.createRadialGradient(s.x, s.y, s.r * 0.5, s.x, s.y, s.r * 1.6);
      g.addColorStop(0, 'rgba(20,14,8,0.35)');
      g.addColorStop(1, 'rgba(20,14,8,0)');
      x.fillStyle = g;
      x.fillRect(s.x - s.r * 2, s.y - s.r * 2, s.r * 4, s.r * 4);
    }
    // 水たまりのまわりの濡れた土
    x.lineJoin = 'round';
    for (const p of world.puddles) {
      for (const [w, a] of [[70, 0.12], [44, 0.16], [24, 0.22], [10, 0.25]]) {
        x.strokeStyle = `rgba(20,13,7,${a})`;
        x.lineWidth = w;
        x.stroke(p.path);
      }
    }
    // 花壇の土（少し黒っぽく、ふかふか）
    {
      const b = world.bed;
      const g = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 1.3);
      g.addColorStop(0, 'rgba(32,22,14,0.85)');
      g.addColorStop(0.75, 'rgba(36,25,16,0.65)');
      g.addColorStop(1, 'rgba(36,25,16,0)');
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(b.x, b.y, b.r * 1.3, b.r * 1.15, 0, 0, G.TAU);
      x.fill();
    }
    // 小さな葉のかけら
    for (let i = 0; i < area / 2500; i++) {
      const px = G.lerp(r.x0, r.x1, rand()), py = G.lerp(r.y0, r.y1, rand());
      x.fillStyle = G.pick(['rgba(140,60,30,0.5)', 'rgba(170,120,40,0.45)', 'rgba(90,60,30,0.5)', 'rgba(160,140,60,0.4)'], rand);
      x.beginPath();
      x.ellipse(px, py, 2 + rand() * 5, 1 + rand() * 3, rand() * G.TAU, 0, G.TAU);
      x.fill();
    }
    world.groundCanvas = c;
    world.groundScale = GR;
  }

  // 点がどの水たまりの上か（tol 以内なら近くの水たまりにスナップ）
  G.puddleAt = function (world, x, y, tol) {
    let best = null, bd = 1e9;
    for (const p of world.puddles) {
      if (x < p.bbox.x0 - tol || x > p.bbox.x1 + tol || y < p.bbox.y0 - tol || y > p.bbox.y1 + tol) continue;
      const sd = G.sdPoly(x, y, p.pts);
      if (sd < tol && sd < bd) { bd = sd; best = p; }
    }
    return best ? { p: best, sd: bd } : null;
  };
  // 水たまりの内側へ押し込む
  G.pushInside = function (p, x, y, margin) {
    let px = x, py = y;
    for (let i = 0; i < 60; i++) {
      if (G.sdPoly(px, py, p.pts) < -margin) break;
      const dx = p.cx - px, dy = p.cy - py, l = Math.hypot(dx, dy) || 1;
      px += (dx / l) * 3;
      py += (dy / l) * 3;
    }
    return [px, py];
  };
})(window.G);
