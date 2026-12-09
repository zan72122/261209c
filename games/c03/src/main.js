/* くすぐり切り紙ジャンプ：ゲームの進行・入力・切る／重ねる／合体・ヒント */
(function () {
  'use strict';
  const G = window.G;
  const Geo = G.Geo, P = G.Phys, Paper = G.Paper, Room = G.Room, Props = G.Props, Snd = G.Snd, L = G.L;

  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const view = (G.view = { S: 1, OX: 0, OY: 0, dpr: 1, k: 1, w: 0, h: 0 });
  let bg = null, fg = null;

  const g = P.GRAV;
  const W = P.world;
  W.floor = L.FLOOR;
  const PLAT = {
    blockLow: { id: 'blockLow', x0: 70, x1: 330, y: 710, kind: 'wood' },
    blockHigh: { id: 'blockHigh', x0: 70, x1: 200, y: 635, kind: 'wood' },
    keys: { id: 'keys', x0: L.piano.kx0, x1: L.piano.kx1, y: L.piano.keys, kind: 'keys', keys: true },
    pianoTop: { id: 'pianoTop', x0: 1102, x1: 1553, y: L.piano.top, kind: 'piano' },
  };
  W.plats = [PLAT.blockLow, PLAT.blockHigh, PLAT.keys, PLAT.pianoTop];

  const S = (G.state = {
    t: 0,
    bodies: [],
    zc: 0,
    sun: 1,
    lastInput: -100,
    everScissors: false,
    everTickle: false,
    everCut: false,
    everPerch: false,
    bigDone: false,
    bigQueued: false,
    big: null,
    cele: null,
    assist: null,
    hint: null,
    hintNext: 3.5,
    keyLast: [],
    birdNext: 6,
    chokiAcc: 0,
    refreshQ: [],
    bright: 0,
  });
  const bodies = S.bodies;

  // ===== 画面の大きさ =====
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const sc = Math.min(w / L.W, h / L.H);
    view.S = sc;
    view.OX = (w - L.W * sc) / 2;
    view.OY = (h - L.H * sc) * 0.42;
    view.dpr = dpr;
    view.k = sc * dpr;
    view.w = w;
    view.h = h;
    bg = document.createElement('canvas');
    bg.width = canvas.width;
    bg.height = canvas.height;
    const b = bg.getContext('2d');
    b.setTransform(view.k, 0, 0, view.k, view.OX * dpr, view.OY * dpr);
    Room.drawStatic(b, view.k);
    fg = document.createElement('canvas');
    fg.width = canvas.width;
    fg.height = canvas.height;
    const f = fg.getContext('2d');
    f.setTransform(view.k, 0, 0, view.k, view.OX * dpr, view.OY * dpr);
    Room.drawStaticFront(f, view.k);
  }
  function stageXY(e) {
    return [(e.clientX - view.OX) / view.S, (e.clientY - view.OY) / view.S];
  }

  // ===== 動物をつくる =====
  function newPart(d) {
    return {
      paper: d,
      poly: d.poly.map((p) => [p[0], p[1]]),
      xf: { a: 0, x: 0, y: 0 },
      face: { hx: d.face.x, hy: d.face.y, x: d.face.x, y: d.face.y, s: d.fs, tx: d.face.x, ty: d.face.y, ts: d.fs },
      alive: true,
      aid: d.id,
      expr: 'normal',
      exprT: 0,
      blinkT: 1 + Math.random() * 3,
      blink: 0,
      look: [0, 0],
      cut: null,
      slit: null,
    };
  }
  const parts = {};
  function makeBody(part, x, y, a) {
    const b = new P.Body(part.alive ? 'animal' : 'scrap');
    b.parts.push(part);
    b.x = x;
    b.y = y;
    b.a = a || 0;
    b.rebuild();
    b.pair = null;
    b.z = ++S.zc;
    b.lastTouch = S.t;
    b.idleNext = S.t + 8 + Math.random() * 8;
    bodies.push(b);
    return b;
  }
  function removeBody(b) {
    const i = bodies.indexOf(b);
    if (i >= 0) bodies.splice(i, 1);
  }
  function bodyOf(part) {
    for (const b of bodies) if (b.parts.indexOf(part) >= 0) return b;
    return null;
  }
  function otherPart(part) {
    return part === parts.rabbit ? parts.bear : parts.rabbit;
  }

  // 重ねる（T を B の上に）
  function perch(T, B) {
    const tp = T.parts[0];
    const wp = T.toWorld(tp.xf.x, tp.xf.y);
    const lp = B.toLocal(wp[0], wp[1]);
    tp.xf = { a: T.a + tp.xf.a - B.a, x: lp[0], y: lp[1] };
    B.parts.push(tp);
    removeBody(T);
    B.pair = 'loose';
    B.base = B.parts[0];
    B.top = tp;
    B.rebuild();
    computeOverlap(B);
    B.z = ++S.zc;
    B.lastTouch = S.t;
    B.wob = 1;
    S.everPerch = true;
    Snd.pat();
    for (const p of B.parts) {
      p.expr = 'happy';
      p.exprT = 0.8;
    }
    return B;
  }
  // 重なっている場所（ベースのデザイン座標の点の集まり）
  function computeOverlap(C) {
    const B = C.base, T = C.top;
    const ov = [];
    const bb = Geo.bbox(B.poly);
    const step = 5;
    for (let y = bb.y0; y <= bb.y1; y += step)
      for (let x = bb.x0; x <= bb.x1; x += step) {
        if (!Geo.inside(B.poly, x, y)) continue;
        const w = C.designToWorld(B, x, y);
        const d = C.toDesign(T, w[0], w[1]);
        if (Geo.inside(T.poly, d[0], d[1])) ov.push([x, y]);
      }
    // ほとんど重なっていない（くぼみにぴったり）ときは、つなぎ目を切る場所にする
    if (ov.length < 8) {
      const ts = Geo.subdivide(T.poly, 4);
      for (const q of ts) {
        const w = C.designToWorld(T, q[0], q[1]);
        const d = C.toDesign(B, w[0], w[1]);
        if (Geo.inside(B.poly, d[0], d[1]) || Geo.distBoundary(B.poly, d[0], d[1]) < 6) ov.push(d);
      }
      C.seam = true;
    } else C.seam = false;
    C.ov = ov;
    return ov.length * step * step;
  }
  // T のふちが B のふちにどれだけ沿っているか
  function seamCount(T, B) {
    const tw = Geo.subdivide(T.partWorld(T.parts[0]), 4);
    const bw = B.partWorld(B.parts[0]);
    let n = 0;
    for (const q of tw) if (Geo.inside(bw, q[0], q[1]) || Geo.distBoundary(bw, q[0], q[1]) < 7) n++;
    return n;
  }
  function overlapCenterWorld(C) {
    if (!C.ov || !C.ov.length) return [C.x, C.y];
    let sx = 0, sy = 0;
    for (const p of C.ov) {
      sx += p[0];
      sy += p[1];
    }
    return C.designToWorld(C.base, sx / C.ov.length, sy / C.ov.length);
  }

  // 分ける
  function splitBody(C) {
    const out = [];
    for (const part of C.parts) {
      const b = new P.Body('animal');
      const w = C.toWorld(part.xf.x, part.xf.y);
      b.x = w[0];
      b.y = w[1];
      b.a = C.a + part.xf.a;
      const rx = w[0] - C.x, ry = w[1] - C.y;
      b.vx = C.vx - C.w * ry;
      b.vy = C.vy + C.w * rx;
      b.w = C.w;
      part.xf = { a: 0, x: 0, y: 0 };
      b.parts.push(part);
      b.rebuild();
      b.pair = null;
      b.z = ++S.zc;
      b.lastTouch = S.t;
      b.idleNext = S.t + 8 + Math.random() * 8;
      bodies.push(b);
      out.push(b);
    }
    removeBody(C);
    return out;
  }

  // 紙くず
  function spawnScrap(C, part, poly, push) {
    const A = Geo.area(poly);
    if (A < 22) return null;
    const b = new P.Body('scrap');
    b.parts.push({ paper: part.paper, poly: Geo.simplify(poly, 0.4), xf: { a: 0, x: 0, y: 0 }, face: null, alive: false });
    const w = C.toWorld(part.xf.x, part.xf.y);
    b.x = w[0];
    b.y = w[1];
    b.a = C.a + part.xf.a;
    const rx = w[0] - C.x, ry = w[1] - C.y;
    b.vx = C.vx - C.w * ry;
    b.vy = C.vy + C.w * rx;
    b.w = C.w;
    b.rebuild();
    const dx = b.x - C.x, dy = b.y - C.y;
    const d = Math.hypot(dx, dy) || 1;
    b.vx += (dx / d) * push + (Math.random() - 0.5) * 30;
    b.vy += (dy / d) * push * 0.5 - 30;
    b.w += (Math.random() - 0.5) * 4;
    b.born = S.t;
    b.alpha = 1;
    b.z = 0;
    bodies.push(b);
    // 多すぎたら古いものから消える
    const scraps = bodies.filter((x) => x.kind === 'scrap' && !x.fade);
    if (scraps.length > 22) scraps[0].fade = true;
    return b;
  }

  // ===== 切る =====
  function applyCut(C, part, chord) {
    const sp = Geo.splitByChord(part.poly, chord);
    if (!sp) return false;
    const a0 = Geo.area(sp[0]), a1 = Geo.area(sp[1]);
    const keep = a0 >= a1 ? sp[0] : sp[1];
    const drop = a0 >= a1 ? sp[1] : sp[0];
    part.poly = Geo.simplify(keep, 0.3);
    part._bb = null;
    Paper.fitFace(part);
    spawnScrap(C, part, drop, 50);
    C.rebuild();
    Snd.snip();
    setTimeout(() => Snd.flutter(), 120);
    S.everCut = true;
    for (const p of C.parts) {
      p.expr = 'laugh';
      p.exprT = 0.9;
    }
    C.giggleT = 0.6;
    C.lastTouch = S.t;
    Snd.giggle(part.paper.voice, false);
    // 合体・重なりのつながりを確かめる
    if (C.parts.length > 1) {
      const l1 = C.partLocal(C.parts[0]), l2 = C.partLocal(C.parts[1]);
      if (Geo.polyDist(l1, l2) > 3) {
        splitBody(C);
        return true;
      }
      if (C.pair === 'loose') {
        computeOverlap(C);
        if (C.ov.length < 3) splitBody(C);
      }
    }
    // 小さくなりすぎたら新しい紙に
    if (part.alive) {
      const ratio = Geo.area(part.poly) / part.paper.A0;
      if (ratio < 0.3 && !S.refreshQ.some((r) => r.part === part)) S.refreshQ.push({ part, t: S.t + 1.1 });
    }
    return true;
  }

  function partCutStart(b, part, wx, wy) {
    const d = b.toDesign(part, wx, wy);
    const inside = Geo.inside(part.poly, d[0], d[1]);
    part.cut = { inside, chord: null, ignore: inside };
  }

  function processPartSegment(b, part, p0, p1) {
    let p = b.toDesign(part, p0[0], p0[1]);
    const q = b.toDesign(part, p1[0], p1[1]);
    if (!part.cut) {
      const ins = Geo.inside(part.poly, p[0], p[1]);
      part.cut = { inside: ins, chord: null, ignore: ins };
    }
    const st = part.cut;
    for (let guard = 0; guard < 6; guard++) {
      const hits = Geo.segPolyHits(part.poly, p, q);
      let restart = false;
      for (const h of hits) {
        if (!st.inside) {
          st.inside = true;
          st.ignore = false;
          st.chord = [h.pt];
        } else {
          if (st.chord && !st.ignore && st.chord.length >= 1) {
            Geo.chordAppend(st.chord, h.pt, true);
            const C = bodyOf(part);
            const ok = C ? applyCut(C, part, st.chord) : false;
            st.chord = null;
            part.slit = null;
            if (ok) {
              const dx = q[0] - p[0], dy = q[1] - p[1];
              const L2 = Math.hypot(dx, dy) || 1;
              p = [h.pt[0] + (dx / L2) * 0.05, h.pt[1] + (dy / L2) * 0.05];
              st.inside = Geo.inside(part.poly, p[0], p[1]);
              st.ignore = st.inside;
              restart = true;
              break;
            }
          }
          st.inside = false;
          st.ignore = false;
          st.chord = null;
        }
      }
      if (restart) continue;
      if (st.inside && st.chord) Geo.chordAppend(st.chord, q);
      const real = Geo.inside(part.poly, q[0], q[1]);
      if (real !== st.inside) {
        st.inside = real;
        st.chord = null;
        st.ignore = real;
      }
      break;
    }
    part.slit = st.inside && st.chord && st.chord.length > 1 ? st.chord : null;
    return st.inside && !st.ignore;
  }

  // はさみの1区間
  function scissorsSegment(p0, p1) {
    let cutting = false;
    const list = bodies.filter((b) => b.kind === 'animal' && !b.frozen && !b.script && !b.autoJumpAt);
    for (const b of list) {
      if (bodies.indexOf(b) < 0) continue;
      const dist = Geo.distSeg(b.x, b.y, p0[0], p0[1], p1[0], p1[1]);
      if (dist > b.radius + 8) {
        for (const part of b.parts) {
          if (part.cut && part.cut.inside) part.cut = null;
          part.slit = null;
        }
        continue;
      }
      // 重なっているところを切ったら合体
      if (b.pair === 'loose' && nearOverlap(b, p1)) {
        if (merge(b)) continue;
      }
      for (const part of b.parts.slice()) {
        if (processPartSegment(b, part, p0, p1)) cutting = true;
      }
    }
    return cutting;
  }
  function nearOverlap(C, w) {
    if (!C.ov || !C.ov.length) return false;
    const d = C.toDesign(C.base, w[0], w[1]);
    for (const p of C.ov) if (Math.abs(p[0] - d[0]) < 22 && Math.abs(p[1] - d[1]) < 22) return true;
    return false;
  }

  // ===== 合体 =====
  function merge(C, force) {
    const B = C.base, T = C.top;
    const ct = Math.cos(T.xf.a), st = Math.sin(T.xf.a);
    const cb = Math.cos(-B.xf.a), sb = Math.sin(-B.xf.a);
    const Tin = T.poly.map((p) => {
      const lx = ct * p[0] - st * p[1] + T.xf.x, ly = st * p[0] + ct * p[1] + T.xf.y;
      const dx = lx - B.xf.x, dy = ly - B.xf.y;
      return [cb * dx - sb * dy, sb * dx + cb * dy];
    });
    const res = Geo.subtract(B.poly, Tin);
    if (res && res.keep.length && res.removed.length) {
      res.keep.sort((a, b) => Geo.area(b) - Geo.area(a));
      B.poly = Geo.simplify(res.keep[0], 0.3);
      B._bb = null;
      for (let i = 1; i < res.keep.length; i++) spawnScrap(C, B, res.keep[i], 40);
      for (const r of res.removed) {
        const s = spawnScrap(C, B, r, 10);
        if (s) {
          s.vy = 60;
          s.z = -1;
          s.behind = 0.25;
        }
      }
    } else {
      // すでにくぼみにぴったり：くっつくだけ
      if (!force && Geo.polyDist(B.poly, Tin) > 5) return false;
    }
    Paper.fitFace(B);
    C.pair = 'merged';
    C.mergeT = 0;
    C.ov = null;
    C.rebuild();
    for (const p of C.parts) {
      p.cut = { inside: true, chord: null, ignore: true };
      p.slit = null;
      p.expr = 'laugh';
      p.exprT = 1.4;
    }
    C.lastTouch = S.t;
    C.z = ++S.zc;
    Snd.snip();
    setTimeout(() => {
      Snd.click();
      const c = C.toWorld(0, 0);
      Props.sparkle(c[0], c[1] - 20, 22);
      Props.ring(c[0], c[1] - 20, 'rgba(255,240,170,0.9)');
    }, 260);
    setTimeout(() => {
      Snd.giggle(T.paper.voice, true);
      Snd.giggle(B.paper.voice * 0.98, true);
    }, 420);
    S.everMerge = true;
    if (!S.bigDone && !S.bigQueued) {
      S.bigQueued = true;
      C.noTouch = true;
      C.autoJumpAt = S.t + 1.0;
    }
    return true;
  }

  // ===== ジャンプ =====
  function launchTo(b, tx, surfY, clear) {
    const bb = b.aabb();
    const bottom = bb.y1;
    let apexB = Math.min(bottom, surfY) - clear;
    // 天井にぶつからない
    const H = bb.y1 - bb.y0;
    if (apexB - H < W.ceil + 12) apexB = W.ceil + 12 + H;
    const rise = Math.max(4, bottom - apexB);
    const vy = -Math.sqrt(2 * g * rise);
    const tUp = -vy / g;
    const tDown = Math.sqrt(Math.max(0, (2 * (surfY - apexB)) / g));
    const T = tUp + tDown;
    let a = b.a;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    b.vx = (tx - b.x) / T;
    b.vy = vy;
    b.w = -a / T;
    b.noDrag = true;
    b.stick = true;
    b.held = null;
    Snd.boing(rise);
  }

  function partDesignHW(part) {
    const bb = part._bb || (part._bb = Geo.bbox(part.poly));
    return [bb.y1 - bb.y0, bb.x1 - bb.x0];
  }
  function localHW(b) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < b.pts.length; i += 2) {
      const x = b.pts[i], y = b.pts[i + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    return [y1 - y0, x1 - x0];
  }
  function jumpHeight(b) {
    if (b.pair === 'merged') {
      const [H] = localHW(b);
      return Math.max(480, 300 + 0.8 * H);
    }
    if (b.pair === 'loose') return 42;
    const part = b.parts[0];
    const [H, Wd] = partDesignHW(part);
    const ratio = b.area / part.paper.A0;
    const h = 80 * Math.pow(H / Math.max(20, Wd), 0.8) * Math.pow(1 / Math.max(0.2, ratio), 0.3);
    return Math.max(40, Math.min(205, h));
  }
  G.jumpHeight = jumpHeight;

  function chooseLanding(b, h, vx) {
    const bb = b.aabb();
    const bottom = bb.y1;
    const apexB = bottom - h;
    let best = null;
    for (const p of W.plats) {
      if (b.ground === p) continue;
      if (p.y >= bottom - 5) continue;
      if (apexB > p.y - 10) continue;
      const tUp = Math.sqrt((2 * h) / g);
      const tD = Math.sqrt((2 * (p.y - apexB)) / g);
      const T = tUp + tD;
      const half = Math.min((bb.x1 - bb.x0) * (p.kind === 'piano' ? 0.75 : 0.36), (p.x1 - p.x0) / 2 - 4);
      const lo = p.x0 + half, hi = p.x1 - half;
      const natural = b.x + vx * T;
      const tx = Math.max(lo, Math.min(hi, natural));
      const need = (tx - b.x) / T;
      const allow = b.pair === 'merged' ? 720 : 270;
      if (Math.abs(need - vx) > allow) continue;
      if (!best || p.y < best.p.y) best = { p, vx: need };
    }
    return best;
  }

  function tickle(b, part, wx, wy) {
    if (b.frozen || b.script || b.noTouch) return;
    S.everTickle = true;
    b.lastTouch = S.t;
    b.z = ++S.zc;
    for (const p of b.parts) {
      p.expr = 'laugh';
      p.exprT = 1.0;
    }
    b.giggleT = 0.7;
    if (b.parts.length > 1) {
      Snd.giggle(b.parts[0].paper.voice, b.pair === 'merged');
      setTimeout(() => Snd.giggle(b.parts[1].paper.voice, b.pair === 'merged'), 70);
    } else Snd.giggle(part.paper.voice, false);
    Props.sparkle(wx, wy, 5, '#ffffff');
    if (!b.ground || b.pending) {
      b.w += (Math.random() - 0.5) * 4;
      return;
    }
    let h = jumpHeight(b);
    const bb = b.aabb();
    h = Math.min(h, bb.y0 - (W.ceil + 14));
    const half = Math.max(20, (bb.x1 - bb.x0) / 2);
    const side = Math.max(-1, Math.min(1, (b.x - wx) / half));
    let vx = side * 240;
    const plan = chooseLanding(b, h, vx);
    if (plan) vx = plan.vx;
    const vy = -Math.sqrt(2 * g * h);
    const T = (2 * -vy) / g;
    let a = b.a;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    let w;
    // まるい形ほど回って転がる
    const rnd = b.parts.length === 1 ? Geo.roundness(b.parts[0].poly) : 0.5;
    const spin = Math.max(0, Math.min(1, (rnd - 0.68) / 0.18));
    if (Math.abs(a) > 0.3 && spin < 0.5) w = -a / (T * 0.85);
    else w = plan ? -a / T : side * (0.5 + 4.5 * spin);
    if (!plan && spin < 0.5) vx *= 0.8;
    b.pending = { t: 0.11, vx, vy, w, h, stick: !!plan };
  }

  // ===== 新しい紙にする =====
  function refreshAnimal(part) {
    let b = bodyOf(part);
    if (!b || b.script || b.frozen) return false;
    if (b.parts.length > 1) {
      const bs = splitBody(b);
      b = bs.find((x) => x.parts[0] === part);
    }
    b.held = null;
    b.noTouch = true;
    const tx = (L.stack.x0 + L.stack.x1) / 2;
    launchTo(b, tx, W.floor, 40);
    b.script = {
      kind: 'refresh',
      onLand: (bb) => {
        const d = part.paper;
        part.poly = d.poly.map((p) => [p[0], p[1]]);
        part._bb = null;
        part.face.tx = part.face.hx;
        part.face.ty = part.face.hy;
        part.face.ts = d.fs;
        part.xf = { a: 0, x: 0, y: 0 };
        // 足もとをそろえて作りなおす
        const bot = bb.aabb().y1;
        bb.x = tx;
        bb.y = bot;
        bb.a = 0;
        bb.vx = bb.vy = bb.w = 0;
        bb.rebuild();
        bb.pop = 0;
        Snd.fresh();
        Props.flapSheet(9);
        Props.sparkle(tx, W.floor - 60, 18);
        part.expr = 'happy';
        part.exprT = 1.2;
        setTimeout(() => {
          if (bodies.indexOf(bb) >= 0 && !bb.held && !bb.script && !bb.frozen && bb.parts.length === 1) {
            launchTo(bb, tx + 220, W.floor, 50);
            bb.script = { kind: 'hop', onLand: () => {} };
          }
        }, 700);
      },
    };
    return true;
  }
  function wornest() {
    let best = null, br = 2;
    for (const id of ['rabbit', 'bear']) {
      const p = parts[id];
      const r = Geo.area(p.poly) / p.paper.A0;
      if (r < br) {
        br = r;
        best = p;
      }
    }
    return br < 0.97 ? best : null;
  }

  // 合体したふたりをピアノの上へ（届かなかったらもう一度）
  function jumpToPiano(b, tries) {
    b.dropThrough = false;
    launchTo(b, 1330, PLAT.pianoTop.y, 42);
    b.noTouch = true;
    b.script = {
      kind: 'toPiano',
      onLand: (bb) => {
        if (bb.ground !== PLAT.pianoTop && !S.big && !S.bigDone && bodies.indexOf(bb) >= 0) {
          if (tries < 2) {
            bb.pending = null;
            bb.noTouch = true;
            bb.pianoTries = tries + 1;
            bb.autoJumpAt = S.t + 0.25;
          } else {
            // 最後はそっとピアノの上に乗せる
            const a = bb.aabb();
            bb.x = 1330;
            bb.y -= a.y1 - PLAT.pianoTop.y;
            bb.a = 0;
            bb.vx = bb.vy = bb.w = 0;
            startCelebration(bb);
          }
        }
      },
    };
  }

  // ===== 大きな変化（くす玉） =====
  function startCelebration(C) {
    C.frozen = true;
    C.vx = C.vy = C.w = 0;
    C.noTouch = true;
    if (!S.bigDone && !S.big) {
      S.big = { t: 0, C, stage: 'pull' };
    } else {
      S.cele = { t: 0, C, did: 0 };
      Props.ringBell();
      Props.burst(L.kusu.x, L.kusu.y + 20, 50, 2.6, 300);
      Snd.shaker();
    }
    for (const p of C.parts) {
      p.expr = 'happy';
      p.exprT = 3;
    }
  }
  function hopDown(C) {
    C.frozen = false;
    const bs = C.pair ? splitBody(C) : [C];
    bs.sort((a, b) => a.x - b.x);
    bs.forEach((b, i) => {
      b.noTouch = true;
      b.dropThrough = true;
      launchTo(b, 880 + i * 150, W.floor, 40 + i * 30);
      b.script = { kind: 'hop', onLand: () => {} };
      for (const p of b.parts) {
        p.expr = 'laugh';
        p.exprT = 0.8;
      }
    });
    Snd.pop();
  }

  // ===== 入力 =====
  const pointers = new Map();
  const SC = (S.sc = { x: 612, y: 772, a: -0.12, open: 0.12, lift: 0, held: null, rest: true, vy: 0, phase: 0, dir: -0.12, jig: 0, auto: null });

  function scissorsHit(x, y) {
    const cx = SC.x - Math.cos(SC.a) * 18, cy = SC.y - Math.sin(SC.a) * 18;
    return Math.hypot(x - cx, (y - cy) * 1.3) < 80;
  }
  function animalAt(x, y) {
    const list = bodies.filter((b) => b.kind === 'animal').sort((a, b) => b.z - a.z);
    for (const b of list) {
      // 前にある紙（後ろの配列）から
      for (let i = b.parts.length - 1; i >= 0; i--) {
        const part = b.parts[i];
        const d = b.toDesign(part, x, y);
        if (Geo.inside(part.poly, d[0], d[1])) return { b, part };
      }
    }
    for (const b of list) {
      const part = b.containsWorld(x, y, 16);
      if (part) return { b, part };
    }
    return null;
  }
  function scrapAt(x, y) {
    for (const b of bodies) if (b.kind === 'scrap' && b.containsWorld(x, y, 10)) return b;
    return null;
  }

  function grabScissors(pid, x, y) {
    SC.held = pid;
    SC.rest = false;
    SC.lastCut = [x, y];
    SC.px = x;
    SC.py = y;
    S.everScissors = true;
    for (const b of bodies) if (b.kind === 'animal') for (const part of b.parts) partCutStart(b, part, x, y);
    Snd.snipAir();
  }
  function moveScissors(x, y) {
    const dx = x - SC.px, dy = y - SC.py;
    const d = Math.hypot(dx, dy);
    if (d > 2) {
      const target = Math.atan2(dy, dx);
      let da = target - SC.dir;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      SC.dir += da * Math.min(1, d / 60);
    }
    SC.phase += d * 0.16;
    SC.px = x;
    SC.py = y;
    const cutting = scissorsSegment(SC.lastCut, [x, y]);
    SC.lastCut = [x, y];
    if (cutting) {
      S.chokiAcc += d;
      if (S.chokiAcc > 20) {
        S.chokiAcc = 0;
        Snd.choki();
        for (const b of bodies)
          if (b.kind === 'animal')
            for (const p of b.parts)
              if (p.cut && p.cut.inside && !p.cut.ignore) {
                p.expr = 'laugh';
                p.exprT = 0.5;
                b.giggleT = 0.3;
              }
      }
    }
  }
  function releaseScissors() {
    // 途中で止めたら、近ければ最後まで切る
    for (const b of bodies.slice()) {
      if (b.kind !== 'animal') continue;
      for (const part of b.parts.slice()) {
        const st = part.cut;
        if (st && st.inside && st.chord && !st.ignore && st.chord.length > 1) {
          const ch = st.chord;
          const a = ch[ch.length - 2], z = ch[ch.length - 1];
          const dx = z[0] - a[0], dy = z[1] - a[1];
          const dl = Math.hypot(dx, dy) || 1;
          const far = [z[0] + (dx / dl) * 90, z[1] + (dy / dl) * 90];
          const hits = Geo.segPolyHits(part.poly, z, far);
          if (hits.length) {
            Geo.chordAppend(ch, hits[0].pt, true);
            const C = bodyOf(part);
            if (C) applyCut(C, part, ch);
          } else {
            part.slitFade = { pts: ch.slice(), a: 1 };
          }
        }
        part.cut = null;
        part.slit = null;
      }
    }
    SC.held = null;
    SC.vy = 0;
    // 置いた向き（寝かせる）
    let a = SC.dir;
    while (a > Math.PI / 2) a -= Math.PI;
    while (a < -Math.PI / 2) a += Math.PI;
    SC.restA = Math.max(-0.5, Math.min(0.5, a));
  }

  function holdTarget(b, x, y, grab) {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    let tx = x - (c * grab[0] - s * grab[1]);
    let ty = y - (s * grab[0] + c * grab[1]);
    const bb = b.aabb();
    const below = bb.y1 - b.y;
    const minY = 450 - below;
    if (ty < minY) ty = minY;
    const maxY = W.floor - below + 2;
    if (ty > maxY) ty = maxY;
    tx = Math.max(W.wallL + 20, Math.min(W.wallR - 20, tx));
    return [tx, ty];
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Snd.init();
    const [x, y] = stageXY(e);
    S.lastInput = S.t;
    if (S.hint) S.hint.fade = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    const pt = { id: e.pointerId, x, y, sx: x, sy: y, t0: S.t, moved: 0, target: null };
    pointers.set(e.pointerId, pt);
    if (S.assist && S.assist.lock) return;
    if (!SC.held && !SC.auto && scissorsHit(x, y)) {
      pt.target = { type: 'scissors' };
      grabScissors(e.pointerId, x, y);
      moveScissors(x, y);
      return;
    }
    const hit = animalAt(x, y);
    if (hit && !hit.b.noTouch && !hit.b.frozen && !hit.b.script) {
      pt.target = { type: 'body', b: hit.b, part: hit.part, grab: hit.b.toLocal(x, y), drag: false };
      return;
    }
    if (hit) {
      pt.target = { type: 'none' };
      return;
    }
    const sc = scrapAt(x, y);
    if (sc) {
      sc.vy -= 380 + Math.random() * 200;
      sc.vx += (Math.random() - 0.5) * 200;
      sc.w += (Math.random() - 0.5) * 10;
      Snd.flutter();
      pt.target = { type: 'none' };
      return;
    }
    if (Props.stackHit(x, y)) {
      const p = wornest();
      Props.flapSheet(5);
      if (p && !refreshAnimal(p)) S.refreshQ.push({ part: p, t: S.t + 0.4, force: true });
      else {
        Props.flapSheet(8);
        Snd.flutter();
      }
      pt.target = { type: 'none' };
      return;
    }
    if (Props.bellHit(x, y)) {
      Props.ringBell();
      pt.target = { type: 'none' };
      return;
    }
    if (y > 560 && y < 605 && x > L.piano.kx0 && x < L.piano.kx1) {
      const i = Math.floor(((x - L.piano.kx0) / (L.piano.kx1 - L.piano.kx0)) * Room.KEYS.length);
      playKey(i, 0.22);
      pt.target = { type: 'keys', last: i };
      return;
    }
    if (Props.kusuHit(x, y)) {
      Props.kusu.swayV += (x < L.kusu.x ? -1 : 1) * 2.5;
      if (Props.kusu.opened) Props.burst(L.kusu.x, L.kusu.y + 10, 14, 2, 200);
      Snd.shaker();
      pt.target = { type: 'none' };
      return;
    }
    const w = L.win;
    if (x > w.x0 - 60 && x < w.x1 + 60 && y > 40 && y < 530) {
      if (x < (w.x0 + w.x1) / 2) Room.curtainKick[0] = 1;
      else Room.curtainKick[1] = 1;
      Snd.flutter();
      pt.target = { type: 'none' };
      return;
    }
    Props.ring(x, y, 'rgba(255,255,255,0.5)');
    pt.target = { type: 'none' };
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = pointers.get(e.pointerId);
    if (!pt) return;
    e.preventDefault();
    const [x, y] = stageXY(e);
    pt.moved = Math.max(pt.moved, Math.hypot(x - pt.sx, y - pt.sy));
    pt.x = x;
    pt.y = y;
    S.lastInput = S.t;
    const tg = pt.target;
    if (!tg) return;
    if (tg.type === 'scissors' && SC.held === e.pointerId) {
      moveScissors(x, y);
    } else if (tg.type === 'body') {
      if (!tg.drag && pt.moved > 10) {
        let b = tg.b;
        if (bodies.indexOf(b) < 0 || b.frozen || b.script) {
          pt.target = { type: 'none' };
          return;
        }
        // 重ねてあるだけなら、上の子を引きはがす
        if (b.pair === 'loose' && tg.part === b.top) {
          const bs = splitBody(b);
          b = bs.find((q) => q.parts[0] === tg.part);
          Snd.pop();
          tg.grab = b.toLocal(pt.sx, pt.sy);
        }
        tg.b = b;
        tg.drag = true;
        b.stick = false;
        b.pending = null;
        b.held = { tx: b.x, ty: b.y, ta: 0 };
        b.dropThrough = true;
        b.z = ++S.zc;
        b.noDrag = false;
        for (const p of b.parts) {
          p.expr = 'happy';
          p.exprT = 0.4;
        }
      }
      if (tg.drag) {
        const b = tg.b;
        const [tx, ty] = holdTarget(b, x, y, tg.grab);
        b.held.tx = tx;
        b.held.ty = ty;
        b.held.ta = Math.max(-0.35, Math.min(0.35, b.vx * 0.0004));
        b.lastTouch = S.t;
        for (const p of b.parts) {
          p.expr = 'happy';
          p.exprT = 0.3;
        }
      }
    } else if (tg.type === 'keys') {
      if (y > 560 && y < 605 && x > L.piano.kx0 && x < L.piano.kx1) {
        const i = Math.floor(((x - L.piano.kx0) / (L.piano.kx1 - L.piano.kx0)) * Room.KEYS.length);
        if (i !== tg.last) {
          tg.last = i;
          playKey(i, 0.18);
        }
      }
    }
  });

  function endPointer(e) {
    const pt = pointers.get(e.pointerId);
    if (!pt) return;
    pointers.delete(e.pointerId);
    const tg = pt.target;
    if (!tg) return;
    if (tg.type === 'scissors' && SC.held === e.pointerId) {
      releaseScissors();
    } else if (tg.type === 'body') {
      const b = tg.b;
      if (!tg.drag) {
        if (bodies.indexOf(b) >= 0 && S.t - pt.t0 < 0.6) tickle(b, tg.part, pt.x, pt.y);
      } else if (bodies.indexOf(b) >= 0) {
        b.held = null;
        b.dropThrough = false;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 900) {
          b.vx *= 900 / sp;
          b.vy *= 900 / sp;
        }
        if (b.vy < -480) b.vy = -480;
        b.w *= 0.5;
        tryPerch(b);
      }
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function tryPerch(T) {
    if (T.parts.length !== 1 || bodies.indexOf(T) < 0) return false;
    const other = bodyOf(otherPart(T.parts[0]));
    if (!other || other === T || other.parts.length !== 1 || other.frozen || other.script) return false;
    const pw = T.partWorld(T.parts[0]);
    const ow = other.partWorld(other.parts[0]);
    const ov = Geo.overlapArea(pw, ow, 4);
    const minA = Math.min(T.area, other.area);
    if (ov < minA * 0.07) {
      // くぼみにはまるように上に乗せたとき
      if (!(T.y < other.y - 25 && seamCount(T, other) >= 10)) return false;
    }
    // ほとんど全部かさなっていたら少し上へずらす
    for (let i = 0; i < 40; i++) {
      const ovT = Geo.overlapArea(T.partWorld(T.parts[0]), other.partWorld(other.parts[0]), 5);
      if (ovT < T.area * 0.55 && ovT < other.area * 0.6) break;
      T.y -= 4;
    }
    T.vx = T.vy = T.w = 0;
    other.vx *= 0.3;
    perch(T, other);
    return true;
  }

  function playKey(i, vol) {
    const K = Room.KEYS;
    if (i < 0 || i >= K.length) return;
    Snd.piano(K[i].midi, vol);
    Props.pressKey(i);
  }

  // ===== 毎ステップのあと =====
  function postStep() {
    for (const b of bodies) {
      if (b.impact > 0) {
        const v = b.impact;
        b.impact = 0;
        if (b.kind === 'animal') {
          const pl = b.impactPlat;
          const kind = pl && pl.kind === 'wood' ? 'wood' : pl && (pl.kind === 'piano' || pl.kind === 'keys') ? 'piano' : 'floor';
          if (v > 120) Snd.land(v, kind);
          b.landSq = Math.min(1, v / 1000);
          if (v > 520) {
            const bb = b.aabb();
            Props.puff(b.x, bb.y1, 6);
          }
          if (pl && pl.kind === 'keys') {
            /* 鍵盤の音は下で */
          }
        }
      }
      if (b.keyHits && b.kind === 'animal') {
        const K = Room.KEYS;
        const seen = {};
        for (const x of b.keyHits) {
          const i = Math.floor(((x - L.piano.kx0) / (L.piano.kx1 - L.piano.kx0)) * K.length);
          if (i < 0 || i >= K.length || seen[i]) continue;
          seen[i] = 1;
          if (!(S.keyLast[i] > S.t - 0.22)) playKey(i, 0.16);
          S.keyLast[i] = S.t;
          Props.pressKey(i);
        }
      }
    }
  }

  // ===== 更新 =====
  let acc = 0;
  function update(dt) {
    S.t += dt;
    const t = S.t;
    acc += dt;
    const h = 1 / 120;
    let n = 0;
    while (acc >= h && n < 8) {
      P.step(bodies, h, t);
      postStep();
      acc -= h;
      n++;
    }
    if (n >= 8) acc = 0;

    for (const b of bodies.slice()) {
      // しゃがんでからジャンプ
      if (b.pending) {
        b.pending.t -= dt;
        if (b.pending.t <= 0) {
          const pj = b.pending;
          b.pending = null;
          if (!b.held && !b.frozen) {
            b.vx = pj.vx;
            b.vy = pj.vy;
            b.w = pj.w;
            b.noDrag = true;
            b.stick = !!pj.stick;
            Snd.boing(pj.h);
          }
        }
      }
      if (b.noDrag && b.ground && b.air === 0 && !b.pending && b.groundT > 0.05) b.noDrag = false;
      // 台本つきの動き
      if (b.script) {
        b.scriptT = (b.scriptT || 0) + dt;
        const sc = b.script;
        if (sc.kind === 'perchOn') {
          const base = sc.base;
          const bb = b.aabb();
          if (bodies.indexOf(base) < 0 || base.parts.length !== 1) {
            b.script = null;
            b.noTouch = false;
          } else if (b.vy > 0 && bb.y1 >= sc.y) {
            b.script = null;
            b.noTouch = false;
            b.noDrag = false;
            b.vx = b.vy = b.w = 0;
            perch(b, base);
          }
        } else if (b.scriptT > 0.15 && b.ground && b.groundT > 0.02) {
          const fn = sc.onLand;
          b.script = null;
          b.scriptT = 0;
          b.noTouch = false;
          b.noDrag = false;
          b.dropThrough = false;
          if (fn) fn(b);
        } else if (b.scriptT > 4) {
          b.script = null;
          b.noTouch = false;
          b.dropThrough = false;
        }
      }
      // 合体したら自動で大ジャンプ（最初の1回）
      if (b.autoJumpAt && t >= b.autoJumpAt) {
        b.autoJumpAt = 0;
        if (bodies.indexOf(b) >= 0) {
          for (const p of b.parts) {
            p.expr = 'laugh';
            p.exprT = 1.2;
          }
          b.pending = null;
          jumpToPiano(b, b.pianoTries || 0);
        }
      }
      // ピアノの上に合体で乗った
      if (b.pair === 'merged' && !b.frozen && b.ground === PLAT.pianoTop && b.groundT > 0.03 && !b.held) {
        startCelebration(b);
      }
      // 合体のまま長くさわられないと、離れる
      if (b.pair && !b.frozen && !b.script && !b.held && b.ground && t - b.lastTouch > (b.pair === 'merged' ? 22 : 30)) {
        const bs = splitBody(b);
        const top = bs[bs.length - 1];
        if (top) {
          launchTo(top, top.x + (top.x < 800 ? 160 : -160), W.floor, 40);
          top.script = { kind: 'hop', onLand: () => {} };
          top.noTouch = true;
        }
        Snd.pop();
      }
      if (b.giggleT > 0) b.giggleT -= dt;
      if (b.landSq > 0) b.landSq = Math.max(0, b.landSq - dt * 5);
      if (b.wob > 0) b.wob = Math.max(0, b.wob - dt * 0.6);
      if (b.mergeT != null && b.mergeT < 1) b.mergeT = Math.min(1, b.mergeT + dt * 1.6);
      if (b.pop != null && b.pop < 1) b.pop = Math.min(1, b.pop + dt * 3);
      // 紙くず
      if (b.kind === 'scrap') {
        if (b.fade) {
          b.alpha -= dt * 0.8;
          if (b.alpha <= 0) removeBody(b);
        }
        if (b.behind > 0) b.behind -= dt;
        if (b.y > 2000) removeBody(b);
      }
      // 動物の顔
      for (const p of b.parts) {
        if (!p.alive) continue;
        const f = p.face;
        f.x += (f.tx - f.x) * Math.min(1, dt * 6);
        f.y += (f.ty - f.y) * Math.min(1, dt * 6);
        f.s += (f.ts - f.s) * Math.min(1, dt * 6);
        if (p.exprT > 0) {
          p.exprT -= dt;
          if (p.exprT <= 0) p.expr = 'normal';
        }
        p.blinkT -= dt;
        if (p.blinkT <= 0) {
          p.blink = 0.13;
          p.blinkT = 2 + Math.random() * 3.5;
        }
        if (p.blink > 0) p.blink -= dt;
        if (p.slitFade && p.slitFade.a > 0) p.slitFade.a -= dt * 0.8;
        // 目線
        let tx = null;
        if (SC.held != null || SC.auto) tx = [SC.x, SC.y];
        else {
          for (const pt of pointers.values()) tx = [pt.x, pt.y];
          if (!tx) {
            const ob = bodyOf(otherPart(p));
            if (ob && ob !== b) tx = [ob.x, ob.y - 40];
          }
        }
        if (tx) {
          const fw = b.designToWorld(p, f.x, f.y);
          const dx = tx[0] - fw[0], dy = tx[1] - fw[1];
          const dl = Math.hypot(dx, dy) || 1;
          const ang = -(b.a + p.xf.a);
          const c = Math.cos(ang), s = Math.sin(ang);
          const lx = ((c * dx - s * dy) / dl), ly = ((s * dx + c * dy) / dl);
          p.look[0] += (lx - p.look[0]) * Math.min(1, dt * 5);
          p.look[1] += (ly - p.look[1]) * Math.min(1, dt * 5);
        }
      }
      // 横に倒れたままなら、自分で起きあがる
      if (b.kind === 'animal' && !b.pair && !b.held && !b.script && !b.frozen && !b.pending && b.ground && Math.abs(b.w) < 0.6 && Math.hypot(b.vx, b.vy) < 30) {
        let a = b.a;
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        if (Math.abs(a) > 0.45) {
          b.tiltT = (b.tiltT || 0) + dt;
          if (b.tiltT > 1.4) {
            b.tiltT = 0;
            const vy = -Math.sqrt(2 * g * 55);
            const T = (2 * -vy) / g;
            b.pending = { t: 0.12, vx: 0, vy, w: -a / (T * 0.9), h: 55, stick: true };
            b.parts[0].expr = 'happy';
            b.parts[0].exprT = 0.8;
          }
        } else b.tiltT = 0;
      }
      // ひとりで遊ぶ（放っておいても動く）
      if (b.kind === 'animal' && !b.pair && !b.held && !b.script && !b.frozen && !b.pending && b.ground && t > b.idleNext) {
        b.idleNext = t + 7 + Math.random() * 9;
        if (t - b.lastTouch > 4) {
          const r = Math.random();
          if (r < 0.55) {
            b.pending = { t: 0.12, vx: (Math.random() - 0.5) * 120, vy: -Math.sqrt(2 * g * (18 + Math.random() * 14)), w: -b.a * 2, h: 25 };
            b.parts[0].expr = 'happy';
            b.parts[0].exprT = 0.8;
          } else {
            b.giggleT = 0.4;
            b.parts[0].expr = 'happy';
            b.parts[0].exprT = 1;
          }
        }
      }
    }

    // 小さくなった子を新しい紙に
    for (let i = S.refreshQ.length - 1; i >= 0; i--) {
      const r = S.refreshQ[i];
      if (t < r.t) continue;
      const b = bodyOf(r.part);
      if (!b || b.held || b.frozen || b.script || SC.held != null) {
        r.t = t + 0.5;
        continue;
      }
      S.refreshQ.splice(i, 1);
      if (r.force || Geo.area(r.part.poly) / r.part.paper.A0 < 0.3) refreshAnimal(r.part);
    }

    // はさみ（置いてあるとき）
    if (SC.held == null && !SC.auto) {
      SC.lift = Math.max(0, SC.lift - dt * 4);
      if (SC.y < 772) {
        SC.vy += 2200 * dt;
        SC.y = Math.min(772, SC.y + SC.vy * dt);
        if (SC.y >= 772) {
          SC.vy = 0;
          Snd.land(300, 'floor');
        }
      }
      if (SC.restA != null) {
        SC.a += (SC.restA - SC.a) * Math.min(1, dt * 8);
        SC.dir = SC.a;
      }
      SC.open += (0.12 - SC.open) * Math.min(1, dt * 6);
      // 重ねてあるときは「切って」とはさみがぴょこっ
      const loose = bodies.find((b) => b.pair === 'loose');
      if (loose && !S.bigDone) {
        SC.jig += dt;
        if (SC.jig > 2.6) SC.jig = 0;
      } else SC.jig = 0;
    } else {
      SC.lift = Math.min(1, SC.lift + dt * 6);
      SC.a = SC.dir;
      SC.x = SC.px;
      SC.y = SC.py;
      SC.open = 0.3 + 0.28 * Math.sin(SC.phase);
    }
    SC.x = Math.max(60, Math.min(1540, SC.x));

    updateBig(dt);
    updateAssist(dt);
    updateHint(dt);

    // くす玉・紙ふぶき
    Props.updateKusu(dt);
    Props.updateConfetti(dt);
    // 日ざし（雲がときどき横切る）
    const cloud = 0.5 + 0.5 * Math.sin(t * 0.09) * Math.sin(t * 0.037 + 1);
    const target = 0.78 + 0.22 * (cloud > 0.75 ? 1 - (cloud - 0.75) * 2.4 : 1) + S.bright * 0.12;
    S.sun += (target - S.sun) * Math.min(1, dt * 0.8);
    // 鳥
    if (t > S.birdNext) {
      S.birdNext = t + 9 + Math.random() * 14;
      Room.addBird();
      if (Math.random() < 0.7) setTimeout(() => Snd.bird(), 300);
    }
  }

  function updateBig(dt) {
    const B = S.big;
    if (B) {
      B.t += dt;
      const C = B.C;
      if (B.stage === 'pull') {
        Props.kusu.pull = Math.min(1, B.t / 0.4);
        if (B.t > 0.45) {
          Props.openKusu();
          Snd.kusudama();
          Props.burst(L.kusu.x, L.kusu.y + 10, 340, 3.4, 700);
          Props.sparkle(L.kusu.x, L.kusu.y, 30, '#fff3b0');
          Props.startDeco();
          Props.kusu.swayV += 3;
          B.stage = 'party';
          B.t = 0;
          S.bright = 1;
        }
      } else if (B.stage === 'party') {
        if (B.t > 0.3 && !B.s1) {
          B.s1 = 1;
          for (const p of C.parts) {
            p.expr = 'laugh';
            p.exprT = 2.5;
          }
          Snd.giggle(C.parts[0].paper.voice, true);
          setTimeout(() => Snd.giggle(C.parts[1] ? C.parts[1].paper.voice : 600, true), 120);
        }
        if (B.t > 1.6 && !B.s2) {
          B.s2 = 1;
          Props.ringBell();
          const pos = Props.addSticker();
          Props.sparkle(pos[0], pos[1], 12);
          Snd.sparkle();
        }
        if (B.t > 3.4) {
          S.big = null;
          S.bigDone = true;
          S.bigAt = S.t;
          S.hintNext = S.t + 12;
          if (bodies.indexOf(C) >= 0) hopDown(C);
        }
      }
    }
    const Ce = S.cele;
    if (Ce) {
      Ce.t += dt;
      if (Ce.t > 0.9 && !Ce.did) {
        Ce.did = 1;
        const pos = Props.addSticker();
        Props.sparkle(pos[0], pos[1], 12);
        Snd.sparkle();
      }
      if (Ce.t > 2.4) {
        S.cele = null;
        if (bodies.indexOf(Ce.C) >= 0) hopDown(Ce.C);
      }
    }
  }

  // ===== 60秒までに必ず大きな変化を見せる（お手伝いの手） =====
  function updateAssist(dt) {
    const t = S.t;
    // 合体の予定がなくなっていたら、やりなおせるようにする
    if (S.bigQueued && !S.big && !S.bigDone) {
      const alive = bodies.some(
        (b) => b.pair === 'merged' && (b.autoJumpAt || (b.script && b.script.kind === 'toPiano') || b.frozen || b.ground === PLAT.pianoTop)
      );
      if (!alive) {
        S.bigQueued = false;
        if (S.assist) S.assist.stage = 'start';
      }
    }
    if (!S.assist) {
      if (S.bigDone || S.bigQueued || t < 42) return;
      S.assist = { stage: 'start', t: 0, lock: false };
    }
    const A = S.assist;
    A.t += dt;
    if (S.bigQueued || S.bigDone || S.big) {
      A.hand = Math.max(0, (A.hand || 0) - dt * 2);
      if (A.hand <= 0) A.done = true;
      A.lock = false;
      if (SC.auto) {
        SC.auto = null;
        SC.held = null;
        releaseScissors();
      }
      return;
    }
    const rb = bodyOf(parts.rabbit), bb = bodyOf(parts.bear);
    if (!rb || !bb) return;
    if (A.stage === 'start') {
      // 子どもが持っているものを離す
      for (const pt of pointers.values()) {
        if (pt.target && pt.target.type === 'body' && pt.target.drag) {
          const b = pt.target.b;
          b.held = null;
          b.dropThrough = false;
        }
        if (pt.target && pt.target.type === 'scissors') releaseScissors();
        pt.target = { type: 'none' };
      }
      A.lock = true;
      if (rb === bb && rb.pair === 'merged' && !rb.frozen && !rb.script) {
        S.bigQueued = true;
        rb.noTouch = true;
        rb.autoJumpAt = S.t + 0.3;
        return;
      }
      if (rb === bb && rb.pair === 'loose') {
        A.stage = 'cut';
        A.t = 0;
      } else if (rb === bb) {
        // ありえないがねんのため
        A.stage = 'cut';
        A.t = 0;
      } else if (!A.refreshed && [rb, bb].some((q) => q.parts.length === 1 && Geo.area(q.parts[0].poly) / q.parts[0].paper.A0 < 0.35)) {
        // 小さくなりすぎた子は、先に新しい紙に
        A.refreshed = true;
        for (const q of [rb, bb]) {
          const pt = q.parts[0];
          if (Geo.area(pt.poly) / pt.paper.A0 < 0.35) {
            q.script = null;
            q.frozen = false;
            q.held = null;
            S.refreshQ = S.refreshQ.filter((r) => r.part !== pt);
            refreshAnimal(pt);
          }
        }
        A.t = -3;
      } else if (A.t > 2.5 || (!rb.script && !rb.frozen && !bb.script && !bb.frozen && rb.ground && bb.ground)) {
        for (const q of [rb, bb]) {
          q.script = null;
          q.frozen = false;
          q.held = null;
          q.pending = null;
        }
        const bbb = bb.aabb();
        rb.held = null;
        rb.noTouch = true;
        launchTo(rb, bb.x, bbb.y0 + 26, 50);
        rb.script = { kind: 'perchOn', base: bb, y: bbb.y0 + 24 };
        A.stage = 'gather';
        A.t = 0;
      }
    } else if (A.stage === 'gather') {
      const C = bodyOf(parts.rabbit);
      if (C && C.pair === 'loose' && C.ground) {
        A.stage = 'cut';
        A.t = 0;
      } else if (A.t > 3) {
        A.stage = 'start';
        A.t = 0;
      }
    } else if (A.stage === 'cut') {
      const C = bodyOf(parts.rabbit);
      if (!C || C.pair !== 'loose') {
        A.stage = 'start';
        A.t = 0;
        return;
      }
      if (!A.path) {
        const oc = overlapCenterWorld(C);
        A.path = [
          [SC.x, SC.y],
          [oc[0] - 110, oc[1] + 6],
          [oc[0] + 110, oc[1] - 6],
        ];
        A.hand = 0;
      }
      A.hand = Math.min(1, A.hand + dt * 3);
      const T1 = 0.8, T2 = 2.2;
      let p;
      if (A.t < T1) {
        const f = ease(A.t / T1);
        p = lerp2(A.path[0], A.path[1], f);
        if (!SC.auto) {
          SC.auto = true;
          SC.held = 'auto';
          grabScissors('auto', SC.x, SC.y);
        }
      } else {
        const f = Math.min(1, ease((A.t - T1) / (T2 - T1)));
        p = lerp2(A.path[1], A.path[2], f);
      }
      if (SC.auto) moveScissors(p[0], p[1]);
      A.hx = p[0];
      A.hy = p[1];
      if (A.t > T2 + 0.3) {
        SC.auto = null;
        releaseScissors();
        A.path = null;
        A.t = 0;
        // うまく切れなかったときは、そのままくっつける
        const C2 = bodyOf(parts.rabbit);
        if (C2 && C2.pair === 'loose' && merge(C2, true)) return;
        A.stage = 'start';
      }
    }
  }
  function ease(f) {
    return f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
  }
  function lerp2(a, b, f) {
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  // ===== ヒントの手（ことばを使わず、動きで見せる） =====
  function updateHint(dt) {
    const t = S.t;
    const H = S.hint;
    if (H) {
      H.t += dt;
      if (H.fade) H.alpha = Math.max(0, H.alpha - dt * 3);
      else H.alpha = Math.min(1, H.alpha + dt * 3);
      if ((H.fade && H.alpha <= 0) || H.t > H.dur) {
        S.hint = null;
        S.hintNext = t + (S.bigDone ? 13 : 5);
      }
      return;
    }
    if (S.assist && !S.assist.done) return;
    if (pointers.size || SC.held != null) return;
    if (t < S.hintNext || t - S.lastInput < (S.bigDone ? 10 : 3)) return;
    if (S.big || S.cele) return;
    const rb = bodyOf(parts.rabbit), bb = bodyOf(parts.bear);
    if (!rb || !bb) return;
    let kind;
    if (!S.bigDone) {
      if (rb === bb && rb.pair === 'loose') kind = 'cutOverlap';
      else if (rb !== bb) kind = 'stack';
      else return;
    } else {
      const opts = [];
      if (rb !== bb) {
        opts.push('tickle');
        opts.push('stack');
      } else if (rb.pair === 'loose') opts.push('cutOverlap');
      else opts.push('tickle');
      if (rb !== bb) opts.push('cutEdge');
      if (wornest()) opts.push('paper');
      S.hintIdx = (S.hintIdx || 0) + 1;
      kind = opts[S.hintIdx % opts.length];
    }
    S.hint = { kind, t: 0, alpha: 0, dur: kind === 'tickle' || kind === 'paper' ? 2.4 : 3.2 };
  }
  // ヒントの手の位置を計算
  function hintPose(H) {
    const rb = bodyOf(parts.rabbit), bb = bodyOf(parts.bear);
    if (!rb || !bb) return null;
    const t = H.t;
    if (H.kind === 'cutOverlap') {
      const C = rb;
      if (C.pair !== 'loose') return null;
      const oc = overlapCenterWorld(C);
      const a = [SC.x - 10, SC.y], b = [oc[0] - 110, oc[1] + 6], c = [oc[0] + 110, oc[1] - 6];
      if (t < 0.8) return { x: a[0], y: a[1], press: Math.min(1, t / 0.4), sc: null };
      if (t < 1.4) {
        const p = lerp2(a, b, ease((t - 0.8) / 0.6));
        return { x: p[0], y: p[1], press: 1, sc: p };
      }
      const p = lerp2(b, c, ease(Math.min(1, (t - 1.4) / 1.4)));
      return { x: p[0], y: p[1], press: 1, sc: p, cut: true };
    }
    if (H.kind === 'stack') {
      // うさぎをくまの上へ
      const rbb = rb.aabb(), bbb = bb.aabb();
      const a = [rb.x, rb.y], b = [bb.x, bbb.y0 - (rbb.y1 - rb.y) + 26];
      if (t < 0.6) return { x: a[0], y: a[1], press: Math.min(1, t / 0.3), ghost: rb, gx: 0, gy: 0 };
      const f = ease(Math.min(1, (t - 0.6) / 1.6));
      const p = lerp2(a, b, f);
      return { x: p[0], y: p[1], press: 1, ghost: rb, gx: p[0] - a[0], gy: p[1] - a[1] };
    }
    if (H.kind === 'tickle') {
      const b = rb;
      const bbx = b.aabb();
      const x = bbx.x0 + (bbx.x1 - bbx.x0) * 0.2, y = (bbx.y0 + bbx.y1) / 2;
      const ph = (t % 0.8) / 0.8;
      return { x, y, press: ph < 0.3 ? ph / 0.3 : Math.max(0, 1 - (ph - 0.3) / 0.3) };
    }
    if (H.kind === 'cutEdge') {
      const bbx = bb.aabb();
      const a = [SC.x - 10, SC.y], b = [bbx.x1 + 40, bbx.y0 + 30], c = [bbx.x1 - 40, bbx.y0 - 30];
      if (t < 0.8) return { x: a[0], y: a[1], press: Math.min(1, t / 0.4) };
      if (t < 1.6) {
        const p = lerp2(a, b, ease((t - 0.8) / 0.8));
        return { x: p[0], y: p[1], press: 1, sc: p };
      }
      const p = lerp2(b, c, ease(Math.min(1, (t - 1.6) / 1.2)));
      return { x: p[0], y: p[1], press: 1, sc: p };
    }
    if (H.kind === 'paper') {
      const x = (L.stack.x0 + L.stack.x1) / 2, y = L.FLOOR - 16;
      const ph = (t % 0.9) / 0.9;
      return { x, y, press: ph < 0.3 ? ph / 0.3 : Math.max(0, 1 - (ph - 0.3) / 0.3) };
    }
    return null;
  }

  // ===== 描画 =====
  function shadowOnly(pathFn, k, ox, oy, blur, col) {
    const m = ctx.getTransform();
    ctx.save();
    const SH = 20000;
    ctx.setTransform(new DOMMatrix().translate(-SH, 0).multiply(m));
    ctx.shadowColor = col;
    ctx.shadowBlur = blur * k;
    ctx.shadowOffsetX = SH + ox * k;
    ctx.shadowOffsetY = oy * k;
    pathFn();
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
  }

  function groundBelow(x, y) {
    let best = W.floor;
    for (const p of W.plats) if (x > p.x0 && x < p.x1 && p.y >= y - 3 && p.y < best) best = p.y;
    return best;
  }

  function drawContactShadow(b, k) {
    const bb = b.aabb();
    const gy = groundBelow(b.x, bb.y1);
    const dist = Math.max(0, gy - bb.y1);
    const a = (b.kind === 'scrap' ? 0.2 : 0.38) * Math.max(0, 1 - dist / 320) * (b.alpha != null ? b.alpha : 1);
    if (a < 0.02) return;
    const w = (bb.x1 - bb.x0) * 0.55 * (1 + dist / 500);
    const g2 = ctx.createRadialGradient(b.x + 4, gy, 1, b.x + 4, gy, w);
    g2.addColorStop(0, 'rgba(40,20,5,' + a.toFixed(3) + ')');
    g2.addColorStop(1, 'rgba(40,20,5,0)');
    ctx.save();
    ctx.translate(b.x + 4, gy);
    ctx.scale(1, 0.16);
    ctx.translate(-(b.x + 4), -gy);
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(b.x + 4, gy, w, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBody(b, k, t) {
    const bb = b.aabb();
    let sx = 1, sy = 1, rot = 0;
    if (b.kind === 'animal') {
      const br = Math.sin(t * 2.3 + b.id * 1.7);
      sy += 0.014 * br;
      sx -= 0.007 * br;
      if (b.pending) {
        const f = 1 - b.pending.t / 0.12;
        sy -= 0.16 * f;
        sx += 0.1 * f;
      } else if (b.vy < -200 && !b.ground) {
        const f = Math.min(1, -b.vy / 1600);
        sy += 0.12 * f;
        sx -= 0.07 * f;
      }
      if (b.landSq > 0) {
        sy -= 0.14 * b.landSq;
        sx += 0.09 * b.landSq;
      }
      if (b.giggleT > 0) rot = Math.sin(t * 46) * 0.05 * Math.min(1, b.giggleT * 3);
      if (S.big && S.big.C === b && S.big.stage === 'party') {
        const f = Math.abs(Math.sin(S.big.t * 7));
        sy += 0.08 * f;
        sx -= 0.05 * f;
      }
      if (S.cele && S.cele.C === b) {
        const f = Math.abs(Math.sin(S.cele.t * 7));
        sy += 0.06 * f;
      }
      if (b.pop != null && b.pop < 1) {
        const f = b.pop;
        const s = 0.4 + 0.6 * f + Math.sin(f * Math.PI) * 0.25;
        sx *= s;
        sy *= s;
      }
    }
    ctx.save();
    if (b.alpha != null && b.alpha < 1) ctx.globalAlpha = Math.max(0, b.alpha);
    ctx.translate(b.x, bb.y1);
    ctx.scale(sx, sy);
    ctx.translate(-b.x, -bb.y1);
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a + rot);
    if (b.pair === 'merged') {
      for (const part of b.parts) {
        shadowOnly(() => {
          ctx.save();
          ctx.translate(part.xf.x, part.xf.y);
          ctx.rotate(part.xf.a);
          Paper.polyPath(ctx, part.poly);
          ctx.restore();
        }, k, 6, 4, 9, 'rgba(70,40,20,0.3)');
      }
      const lift = b.mergeT != null && b.mergeT < 1 ? Math.sin(Math.min(1, b.mergeT * 2.2) * Math.PI) * 16 : 0;
      for (let i = 0; i < b.parts.length; i++) {
        const part = b.parts[i];
        Paper.drawPart(ctx, b, part, faceOpt(b, part, { shadow: 0, lift: i === b.parts.length - 1 ? lift : 0 }));
      }
    } else {
      for (let i = 0; i < b.parts.length; i++) {
        const part = b.parts[i];
        const opt = faceOpt(b, part, { shadow: 1, cheapShadow: b.kind === 'scrap' });
        if (b.pair === 'loose' && part === b.top) {
          // 乗っているだけなので少しゆらゆら
          const wob = Math.sin(t * 5.5) * 0.025 + Math.sin(t * 17) * 0.05 * b.wob;
          const c = Geo.props(part.poly);
          ctx.save();
          const lc = [part.xf.x + Math.cos(part.xf.a) * c.cx - Math.sin(part.xf.a) * c.cy, part.xf.y + Math.sin(part.xf.a) * c.cx + Math.cos(part.xf.a) * c.cy];
          ctx.translate(lc[0], lc[1] + 30);
          ctx.rotate(wob);
          ctx.translate(-lc[0], -lc[1] - 30);
          Paper.drawPart(ctx, b, part, opt);
          ctx.restore();
        } else Paper.drawPart(ctx, b, part, opt);
      }
      if (b.pair === 'loose' && !SC.held) drawCutGuide(b, t);
    }
    ctx.restore();
  }
  function faceOpt(b, part, o) {
    if (!part.alive) {
      o.noFace = true;
      return o;
    }
    let expr = part.expr;
    if (expr === 'normal' && part.blink > 0) expr = 'blink';
    o.expr = expr;
    o.look = part.look;
    return o;
  }
  // 重なりのふち（ここを切ると合体）をきらきら点線で
  function drawCutGuide(C, t) {
    const B = C.base, T = C.top;
    const lt = C.partLocal(T);
    const segs = [];
    let cur = null;
    for (let i = 0; i <= lt.length; i++) {
      const p = lt[i % lt.length];
      const c = Math.cos(-B.xf.a), s = Math.sin(-B.xf.a);
      const dx = p[0] - B.xf.x, dy = p[1] - B.xf.y;
      const d = [c * dx - s * dy, s * dx + c * dy];
      if (Geo.inside(B.poly, d[0], d[1])) {
        if (!cur) {
          cur = [];
          segs.push(cur);
        }
        cur.push(p);
      } else cur = null;
    }
    const pulse = 0.45 + 0.4 * Math.sin(t * 4);
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -t * 30;
    ctx.lineCap = 'round';
    for (const sg of segs) {
      if (sg.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(sg[0][0], sg[0][1]);
      for (let i = 1; i < sg.length; i++) ctx.lineTo(sg[i][0], sg[i][1]);
      ctx.strokeStyle = 'rgba(255,255,255,' + pulse.toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,200,80,' + (pulse * 0.6).toFixed(3) + ')';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function render(dt) {
    const k = view.k, t = S.t;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#e8dcc6';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, view.OX * view.dpr, view.OY * view.dpr);
    Room.drawOutside(ctx, t, S.sun);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(k, 0, 0, k, view.OX * view.dpr, view.OY * view.dpr);
    Room.drawCurtains(ctx, t, k);
    Props.drawStickers(ctx, dt, k);
    Room.drawLight(ctx, S.sun, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(fg, 0, 0);
    ctx.setTransform(k, 0, 0, k, view.OX * view.dpr, view.OY * view.dpr);
    Props.drawSheet(ctx, t, dt);
    Props.drawKeys(ctx, dt);
    Props.drawDeco(ctx, t, dt, k);
    Props.drawRested(ctx);
    Props.drawBell(ctx, dt, k);
    Props.drawKusu(ctx, t, k);
    // はさみ（床に置いてあるとき）
    if (SC.held == null && !SC.auto) {
      const jig = SC.jig > 2.2 ? Math.sin(((SC.jig - 2.2) / 0.4) * Math.PI) : 0;
      Props.drawScissors(ctx, { x: SC.x, y: SC.y - jig * 10, a: SC.a, open: SC.open + jig * 0.4, lift: SC.lift + jig * 0.3 }, k);
    }
    // 影
    for (const b of bodies) drawContactShadow(b, k);
    // 紙くず（うしろ）→ 動物
    const order = bodies.slice().sort((a, b) => {
      const za = a.kind === 'scrap' ? (a.behind > 0 ? -2 : -1) : a.z;
      const zb = b.kind === 'scrap' ? (b.behind > 0 ? -2 : -1) : b.z;
      return za - zb;
    });
    for (const b of order) drawBody(b, k, t);
    Room.drawMotes(ctx, S.sun, t, dt);
    // はさみ（持っているとき）
    if (SC.held != null || SC.auto) {
      Props.drawScissors(ctx, { x: SC.x - Math.cos(SC.a) * 8, y: SC.y - Math.sin(SC.a) * 8, a: SC.a, open: SC.open, lift: SC.lift }, k);
    }
    Props.drawConfetti(ctx);
    Props.drawFx(ctx, dt);
    // ヒント
    if (S.hint) {
      const pose = hintPose(S.hint);
      if (pose) {
        if (pose.ghost) {
          ctx.save();
          ctx.globalAlpha = 0.35 * S.hint.alpha;
          ctx.translate(pose.gx, pose.gy);
          drawBody(pose.ghost, k, t);
          ctx.restore();
        }
        if (pose.sc) Props.drawScissors(ctx, { x: pose.sc[0], y: pose.sc[1], a: 0.1, open: 0.3 + 0.25 * Math.sin(t * 14), lift: 1 }, k, 0.5 * S.hint.alpha);
        Props.drawHand(ctx, pose.x + 6, pose.y + 8, pose.press, 0.85 * S.hint.alpha, k);
      }
    }
    if (S.assist && S.assist.hand > 0 && S.assist.hx != null) {
      Props.drawHand(ctx, S.assist.hx + 6, S.assist.hy + 8, 1, 0.85 * S.assist.hand, k);
    }
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    Room.drawVignette(ctx, view.w, view.h);
    Room.drawRotateHint(ctx, view.w, view.h, t);
  }

  // ===== はじめ =====
  function init() {
    Paper.build();
    resize();
    window.addEventListener('resize', resize);
    const D = Paper.DESIGNS;
    parts.bear = newPart(D.bear);
    parts.rabbit = newPart(D.rabbit);
    const bear = makeBody(parts.bear, 830, W.floor, 0);
    const bearTop = W.floor - D.bear.H0;
    const rabbit = makeBody(parts.rabbit, 836, bearTop + 26, 0);
    perch(rabbit, bear);
    bear.wob = 0;
    S.lastInput = 0;
    let last = performance.now();
    function frame(now) {
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.05) dt = 0.05;
      if (dt < 0) dt = 0;
      update(dt);
      render(dt);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // テスト用（画面には何も出さない）
  window.__c03 = {
    S,
    bodies,
    parts,
    G,
    advance(sec, step) {
      step = step || 1 / 60;
      for (let x = 0; x < sec; x += step) update(step);
      render(step);
    },
    merge,
    tickle,
    applyCut,
    splitBody,
    perch,
    bodyOf,
    jumpHeight,
    stage: stageXY,
  };

  init();
})();
