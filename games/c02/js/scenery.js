'use strict';
// ------------------------------------------------------------
//  遠景：空・太陽・雲・山・谷の街・電車・林・カラス
// ------------------------------------------------------------
const Scenery = (() => {
  const TOWN_W = 2400;
  const TF0 = 360, TF1 = 442;      // 奥の街タイル（設計座標 y）
  const TN0 = 352, TN1 = 612;      // 手前の街タイル
  const RAIL_Y = 429;
  const P_TOWN = 0.085, PV_TOWN = 0.16;
  const FOR_W = 1800, FOR0 = 418, FOR1 = 700;
  const P_FOR = 0.38, PV_FOR = 0.42;

  let built = null;            // 描画済みキャッシュ
  let townRows = null, forestRows = null;
  const stars = [], clouds = [], flocks = [];
  let train = null, nextTrain = 9, nextFlock = 2.5, clackT = 0;

  const RIDGES = [
    { base: 346, amp: 92, f: 0.0011, p: 0.022, pv: 0.05, seed: 3.3, key: 'mtn1', tex: 0.4 },
    { base: 374, amp: 66, f: 0.0018, p: 0.04, pv: 0.08, seed: 11.7, key: 'mtn2', tex: 1.0 },
    { base: 398, amp: 44, f: 0.0029, p: 0.064, pv: 0.11, seed: 29.1, key: 'mtn3', tex: 1.8 },
  ];

  // ---------------- 街のデータ ----------------
  function genTown() {
    const r = rng(20261209);
    const rows = [];
    const NR = 13;
    for (let k = 0; k < NR; k++) {
      const d = k / (NR - 1);
      const y = lerp(392, 556, Math.pow(d, 1.5));
      const s = lerp(0.2, 1.05, Math.pow(d, 1.2));
      const blds = [];
      let x = r() * 10;
      const center = 0.5 + 0.5 * Math.cos(k * 0.7);
      while (x < TOWN_W) {
        const t = r();
        const downtown = Math.max(0, Math.cos((x / TOWN_W) * TAU * 2 + 1.0)) * (1 - d * 0.6) * center;
        let b;
        if (t < 0.6 - downtown * 0.3) {
          const w = (13 + r() * 8) * s, h = (8 + r() * 4) * s, roof = (4 + r() * 3) * s;
          b = { type: 0, w, h, roof, win: [] };
          const nw = r() < 0.5 ? 1 : 2;
          for (let i = 0; i < nw; i++) b.win.push({ x: (0.18 + i * 0.42 + r() * 0.12) * w, y: (0.28 + r() * 0.2) * h, w: 2.6 * s, h: 2.7 * s, lit: r() < 0.75, c: r(), glint: r() < 0.1 });
        } else if (t < 0.9) {
          const w = (26 + r() * 34) * s, fl = 2 + Math.floor(r() * (4 + downtown * 4)), h = fl * 5.6 * s + 2 * s;
          b = { type: 1, w, h, win: [] };
          const cols = Math.max(2, Math.floor(w / (6.4 * s)));
          for (let f = 0; f < fl; f++) for (let c = 0; c < cols; c++) {
            b.win.push({ x: (c + 0.5) * w / cols - 1.6 * s, y: 2.2 * s + f * 5.6 * s, w: 3.2 * s, h: 2.5 * s, lit: r() < 0.58, c: r(), glint: r() < 0.06 });
          }
        } else if (t < 0.96) {
          const w = (16 + r() * 16) * s, h = (36 + r() * 46 + downtown * 40) * s;
          b = { type: 2, w, h, win: [], red: r() < 0.6 };
          const cols = Math.max(2, Math.floor(w / (4.2 * s)));
          const fl = Math.floor((h - 3 * s) / (4.2 * s));
          for (let f = 0; f < fl; f++) for (let c = 0; c < cols; c++) {
            b.win.push({ x: (c + 0.5) * w / cols - 1.1 * s, y: 2.5 * s + f * 4.2 * s, w: 2.2 * s, h: 2.2 * s, lit: r() < 0.5, c: r(), glint: r() < 0.05 });
          }
        } else {
          const w = (12 + r() * 22) * s, h = (6 + r() * 8) * s;
          b = { type: 3, w, h, blobs: [] };
          for (let i = 0; i < 5; i++) b.blobs.push({ x: r() * w, y: -r() * h * 0.6, r: (0.3 + r() * 0.3) * h });
        }
        b.x = x;
        b.v = 1 + (r() - 0.5) * 0.14;
        blds.push(b);
        x += b.w + (0.6 + r() * 3.4) * s;
      }
      const lights = [];
      let lx = r() * 20 * s;
      while (lx < TOWN_W) { lights.push({ x: lx, warm: r() < 0.62 }); lx += (11 + r() * 24) * s; }
      rows.push({ d, y, s, blds, lights });
    }
    return rows;
  }

  const TOWN_D = { wall: hexc('#7b7493'), haze: hexc('#dba7a2'), roof: hexc('#57506e'), edge: hexc('#ffc690'), win: hexc('#4c4866'), glint: hexc('#ffc88e'), ground: hexc('#5f5878') };
  const TOWN_N = { wall: hexc('#1e2246'), haze: hexc('#363a6c'), roof: hexc('#121531'), edge: hexc('#4a5590'), win: hexc('#171a38'), ground: hexc('#131735') };
  const WIN_COL = [hexc('#ffd08a'), hexc('#fff3da'), hexc('#cfe3ff'), hexc('#ffb877')];

  function drawBld(g, b, rw, night, off, glows) {
    const P = night ? TOWN_N : TOWN_D;
    const s = rw.s, hz = 1 - rw.d;
    const x = b.x + off, base = rw.y + 0.5, top = base - b.h;
    const wall = shade(mixc(P.wall, P.haze, hz * (night ? 0.45 : 0.6)), b.v);
    if (b.type === 3) {
      g.fillStyle = css(shade(mixc(night ? hexc('#141a30') : hexc('#4f5262'), P.haze, hz * 0.5), b.v));
      for (const o of b.blobs) { g.beginPath(); g.arc(x + o.x, base + o.y - o.r * 0.4, o.r, 0, TAU); g.fill(); }
      return;
    }
    g.fillStyle = css(wall);
    g.fillRect(x, top, b.w, b.h + 1);
    if (b.type === 0) {
      g.fillStyle = css(shade(mixc(P.roof, P.haze, hz * 0.4), b.v));
      g.beginPath();
      g.moveTo(x - b.w * 0.08, top + 0.3);
      g.lineTo(x + b.w * 0.5, top - b.roof);
      g.lineTo(x + b.w * 1.08, top + 0.3);
      g.closePath();
      g.fill();
      if (!night) {
        g.strokeStyle = css(P.edge, 0.55 * (0.5 + rw.d * 0.5));
        g.lineWidth = Math.max(0.35, 0.7 * s);
        g.beginPath(); g.moveTo(x + b.w * 0.5, top - b.roof); g.lineTo(x + b.w * 1.08, top + 0.3); g.stroke();
      }
    } else {
      if (!night) {
        g.fillStyle = css(P.edge, 0.5 * (0.5 + rw.d * 0.5));
        g.fillRect(x, top - 0.2, b.w, Math.max(0.4, 0.8 * s));
      } else {
        g.fillStyle = css(P.edge, 0.4);
        g.fillRect(x, top, b.w, Math.max(0.3, 0.5 * s));
      }
    }
    for (const w of b.win) {
      if (night) {
        if (w.lit) {
          const c = WIN_COL[w.c < 0.58 ? 0 : w.c < 0.82 ? 1 : w.c < 0.94 ? 2 : 3];
          g.fillStyle = css(c, 0.95);
          if (w.c > 0.4 && w.c < 0.55 && glows) glows.push([x + w.x + w.w / 2, top + w.y + w.h / 2, 5 * s + 2, c]);
        } else g.fillStyle = css(P.win);
      } else {
        g.fillStyle = w.glint ? css(P.glint, 0.9) : css(mixc(P.win, P.haze, hz * 0.4));
      }
      g.fillRect(x + w.x, top + w.y, w.w, w.h);
    }
    if (b.type === 2 && b.red) {
      if (night) { g.fillStyle = '#ff4a3a'; if (glows) glows.push([x + b.w / 2, top - 1, 6 * s + 2, [255, 70, 50]]); }
      else g.fillStyle = css(P.roof);
      g.fillRect(x + b.w / 2 - 0.6 * s, top - 1.6 * s, 1.2 * s + 0.3, 1.4 * s + 0.3);
    }
  }

  function renderTown(R, which, night) {
    const y0 = which === 'far' ? TF0 : TN0, y1 = which === 'far' ? TF1 : TN1;
    const c = makeCanvas(TOWN_W * R, (y1 - y0) * R), g = c.getContext('2d');
    g.scale(R, R); g.translate(0, -y0);
    const P = night ? TOWN_N : TOWN_D;
    const rows = townRows.filter(rw => (which === 'far' ? rw.y < RAIL_Y : rw.y >= RAIL_Y));
    const glows = [];
    if (which === 'far') {
      g.fillStyle = css(mixc(P.ground, P.haze, 0.9));
      g.fillRect(0, rows[0].y, TOWN_W, y1 - rows[0].y);
    }
    for (const rw of rows) {
      for (const b of rw.blds) {
        drawBld(g, b, rw, night, 0, glows);
        if (b.x + b.w > TOWN_W - 2) drawBld(g, b, rw, night, -TOWN_W, glows);
      }
      const gc = mixc(P.ground, P.haze, (1 - rw.d) * 0.7);
      g.fillStyle = css(gc);
      g.fillRect(0, rw.y + 0.5, TOWN_W, y1 - rw.y);
      if (night) {
        for (const L of rw.lights) {
          const col = L.warm ? [255, 178, 96] : [236, 236, 255];
          g.fillStyle = css(col, 0.95);
          const rr = Math.max(0.45, 0.75 * rw.s);
          g.fillRect(L.x - rr, rw.y + 0.8 * rw.s, rr * 2, rr * 2);
          glows.push([L.x, rw.y + 1 * rw.s, 9 * rw.s + 2.5, col]);
        }
      }
    }
    if (which === 'far') {
      g.fillStyle = css(night ? hexc('#0c0f26') : mixc(hexc('#4d4664'), P.haze, 0.2));
      g.fillRect(0, RAIL_Y - 0.6, TOWN_W, 2.4);
      g.fillRect(0, RAIL_Y - 8.5, TOWN_W, 0.45);
      for (let x = 7; x < TOWN_W; x += 36) g.fillRect(x, RAIL_Y - 9, 0.7, 9);
    }
    if (night) {
      g.globalCompositeOperation = 'lighter';
      for (const gl of glows) {
        const sp = GlowSprite(gl[3].map(v => v | 0));
        g.globalAlpha = 0.55;
        g.drawImage(sp, gl[0] - gl[2], gl[1] - gl[2], gl[2] * 2, gl[2] * 2);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    return c;
  }

  // ---------------- 林（道の向こうの斜面） ----------------
  function genForest() {
    const r = rng(424242);
    const rows = [];
    for (let k = 0; k < 3; k++) {
      const d = k / 2;
      const ph1 = r() * TAU, ph2 = r() * TAU;
      const baseY = x => lerp(470, 528, d) + 12 * Math.sin((x / FOR_W) * TAU * 2 + ph1) + 6 * Math.sin((x / FOR_W) * TAU * 5 + ph2);
      const trees = [];
      let x = r() * 8;
      while (x < FOR_W) {
        const s = lerp(0.55, 1.0, d) * (0.8 + r() * 0.4);
        const cedar = r() < 0.55;
        const h = (cedar ? 44 + r() * 30 : 26 + r() * 18) * s;
        const w = (cedar ? 13 + r() * 5 : 24 + r() * 14) * s;
        const t = { x, cedar, h, w, base: baseY(x) + r() * 4, blobs: [], tiers: 4 + Math.floor(r() * 3), jit: [] };
        if (!cedar) for (let i = 0; i < 6; i++) t.blobs.push({ dx: (r() - 0.5) * w * 0.75, dy: -h * (0.35 + r() * 0.45), rr: w * (0.2 + r() * 0.16) });
        for (let i = 0; i < 16; i++) t.jit.push(r());
        trees.push(t);
        x += w * (0.42 + r() * 0.4);
      }
      const houses = [];
      if (k > 0) {
        let hx = r() * 200;
        while (hx < FOR_W) { houses.push({ x: hx, w: 14 + r() * 9, h: 9 + r() * 5, lit: r() < 0.85, c: r() }); hx += 170 + r() * 320; }
      }
      rows.push({ d, trees, baseY, houses });
    }
    return rows;
  }
  const FOR_D = { rows: [hexc('#5d5a70'), hexc('#44464f'), hexc('#2e3433')], rim: hexc('#ffb46c'), rimA: [0.3, 0.45, 0.6] };
  const FOR_N = { rows: [hexc('#1f2445'), hexc('#171c37'), hexc('#10142a')], rim: hexc('#6f84c4'), rimA: [0.12, 0.14, 0.16] };

  function drawTree(g, t, off, col, rim, rimA) {
    const x = t.x + off, b = t.base;
    g.fillStyle = col;
    if (t.cedar) {
      const T = t.tiers, h = t.h, w = t.w;
      const R = [], L = [];
      for (let i = 1; i <= T; i++) {
        const yy = b - h + (h * 0.9) * i / T;
        const ww = (w / 2) * (0.25 + 0.75 * i / T);
        R.push([x + ww * (0.9 + 0.2 * t.jit[i]), yy]);
        if (i < T) R.push([x + ww * 0.5, yy + h * 0.015]);
        L.push([x - ww * (0.9 + 0.2 * t.jit[i + 6]), yy]);
        if (i < T) L.push([x - ww * 0.5, yy + h * 0.015]);
      }
      g.beginPath();
      g.moveTo(x, b - h);
      for (const p of R) g.lineTo(p[0], p[1]);
      g.lineTo(x + w * 0.07, b + 2); g.lineTo(x - w * 0.07, b + 2);
      for (let i = L.length - 1; i >= 0; i--) g.lineTo(L[i][0], L[i][1]);
      g.closePath();
      g.fill();
      if (rim) {
        g.strokeStyle = css(rim, rimA);
        g.lineWidth = 0.9;
        g.beginPath(); g.moveTo(x, b - h);
        for (let i = 0; i < Math.min(R.length, 5); i++) g.lineTo(R[i][0], R[i][1]);
        g.stroke();
      }
    } else {
      for (const o of t.blobs) { g.beginPath(); g.arc(x + o.dx, b + o.dy, o.rr, 0, TAU); g.fill(); }
      g.fillRect(x - t.w * 0.3, b - t.h * 0.4, t.w * 0.6, t.h * 0.4 + 2);
      if (rim) {
        g.strokeStyle = css(rim, rimA);
        g.lineWidth = 0.9;
        for (const o of t.blobs) { g.beginPath(); g.arc(x + o.dx, b + o.dy, o.rr, -1.6, -0.2); g.stroke(); }
      }
    }
  }

  function renderForest(R, night) {
    const c = makeCanvas(FOR_W * R, (FOR1 - FOR0) * R), g = c.getContext('2d');
    g.scale(R, R); g.translate(0, -FOR0);
    const P = night ? FOR_N : FOR_D;
    const glows = [];
    forestRows.forEach((rw, k) => {
      const col = css(P.rows[k]);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, FOR1);
      for (let x = 0; x <= FOR_W; x += 6) g.lineTo(x, rw.baseY(x) + 6);
      g.lineTo(FOR_W, FOR1);
      g.closePath();
      g.fill();
      for (const h of rw.houses) {
        const by = rw.baseY(h.x) + 4;
        g.fillStyle = css(night ? hexc('#2a2f52') : hexc('#7a6f86'));
        g.fillRect(h.x, by - h.h, h.w, h.h);
        g.fillStyle = css(night ? hexc('#151933') : hexc('#4b445e'));
        g.beginPath(); g.moveTo(h.x - 2, by - h.h); g.lineTo(h.x + h.w / 2, by - h.h - 6); g.lineTo(h.x + h.w + 2, by - h.h); g.fill();
        const wc = night && h.lit ? WIN_COL[h.c < 0.7 ? 0 : 1] : (night ? hexc('#11142a') : hexc('#4a4560'));
        g.fillStyle = css(wc);
        g.fillRect(h.x + 3, by - h.h + 3, 3.4, 3); g.fillRect(h.x + h.w - 7, by - h.h + 3, 3.4, 3);
        if (night && h.lit) { glows.push([h.x + 4.7, by - h.h + 4.5, 10, wc]); glows.push([h.x + h.w - 5.3, by - h.h + 4.5, 10, wc]); }
      }
      for (const t of rw.trees) {
        drawTree(g, t, 0, col, P.rim, P.rimA[k]);
        if (t.x + t.w > FOR_W - 2) drawTree(g, t, -FOR_W, col, P.rim, P.rimA[k]);
        if (t.x - t.w < 2) drawTree(g, t, FOR_W, col, P.rim, P.rimA[k]);
      }
    });
    if (night) {
      // 斜面の道の街灯
      for (let x = 40; x < FOR_W; x += 150 + (x % 7) * 20) {
        const y = forestRows[1].baseY(x) + 14;
        glows.push([x, y, 16, [255, 180, 100]]);
        g.fillStyle = '#ffd9a0'; g.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
      }
      g.globalCompositeOperation = 'lighter';
      for (const gl of glows) {
        g.globalAlpha = 0.5;
        g.drawImage(GlowSprite(gl[3].map(v => v | 0)), gl[0] - gl[2], gl[1] - gl[2], gl[2] * 2, gl[2] * 2);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    return c;
  }

  // ---------------- 雲 ----------------
  function renderCloud(seed, kind, night, R) {
    const r = rng(seed);
    const w = kind ? 760 : 470, h = kind ? 70 : 170;
    const c = makeCanvas(w * R, h * R), g = c.getContext('2d');
    g.scale(R, R);
    const n = kind ? 46 : 38;
    for (let i = 0; i < n; i++) {
      const t = r();
      const x = 30 + t * (w - 60);
      const env = Math.sin(t * Math.PI);
      const y = kind ? h * 0.55 + (r() - 0.5) * 10 : h * 0.72 - env * (24 + r() * 36) + r() * 10;
      const rad = kind ? 8 + r() * 14 * env + 4 : 12 + r() * 26 * env + 8;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.32)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.save();
      if (kind) { g.translate(x, y); g.scale(2.6, 0.6); g.translate(-x, -y); }
      g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
      g.restore();
    }
    g.globalCompositeOperation = 'source-atop';
    const lg = g.createLinearGradient(0, 0, 0, h);
    if (!night) {
      lg.addColorStop(0, '#b58fb8');
      lg.addColorStop(0.5, '#eca48e');
      lg.addColorStop(0.85, '#ffd49a');
      lg.addColorStop(1, '#ffe7b8');
    } else {
      lg.addColorStop(0, '#2e3366');
      lg.addColorStop(0.6, '#4a4580');
      lg.addColorStop(1, '#a46482');
    }
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);
    return { c, w, h };
  }

  // ---------------- 構築 ----------------
  function build() {
    const R = Math.min(G.S * G.dpr, 2.2);
    if (!townRows) townRows = genTown();
    if (!forestRows) forestRows = genForest();
    const Rc = Math.min(G.S * G.dpr, 1.6);
    const cl = [];
    for (let i = 0; i < 6; i++) {
      const kind = i >= 4 ? 1 : 0;
      cl.push({ d: renderCloud(101 + i * 37, kind, false, Rc), n: renderCloud(101 + i * 37, kind, true, Rc) });
    }
    built = {
      R,
      farD: renderTown(R, 'far', false), farN: renderTown(R, 'far', true),
      nearD: renderTown(R, 'near', false), nearN: renderTown(R, 'near', true),
      forD: renderForest(R, false), forN: renderForest(R, true),
      clouds: cl,
    };
    if (!stars.length) {
      const r = rng(99);
      for (let i = 0; i < 220; i++) stars.push({ x: r(), y: -420 + r() * 740, s: 0.4 + Math.pow(r(), 3) * 1.6, ph: r() * TAU, sp: 0.6 + r() * 2.2 });
    }
    if (!clouds.length) {
      const r = rng(7);
      const spots = [
        { x: 0.62, y: 150, k: 0 }, { x: 0.2, y: 90, k: 1 }, { x: 0.93, y: 215, k: 2 }, { x: 0.42, y: 60, k: 3 },
        { x: 0.74, y: 290, k: 4 }, { x: 0.1, y: 268, k: 5 }, { x: 1.25, y: 120, k: 0 }, { x: 1.5, y: 240, k: 4 },
      ];
      for (const s of spots) clouds.push({ x: s.x * 1400, y: s.y, k: s.k, sc: 0.75 + r() * 0.5, sp: 3 + r() * 5 });
    }
  }

  // ---------------- 更新 ----------------
  function update(dt) {
    const T = G.T;
    for (const c of clouds) c.x -= c.sp * dt;
    // カラスの群れ（ねぐらへ帰る）
    if (T > nextFlock) {
      nextFlock = T + 11 + Math.random() * 12;
      const dir = Math.random() < 0.75 ? -1 : 1;
      const n = 3 + Math.floor(Math.random() * 6);
      const f = { x: dir < 0 ? G.VW + 60 : -60, y: 90 + Math.random() * 170, vx: dir * (26 + Math.random() * 16), birds: [] };
      for (let i = 0; i < n; i++) f.birds.push({ dx: -dir * (i * 16 + Math.random() * 14), dy: (Math.random() - 0.5) * 28 + Math.abs(i - n / 2) * 3, ph: Math.random() * TAU, s: 5 + Math.random() * 3, fr: 6 + Math.random() * 2 });
      flocks.push(f);
    }
    for (let i = flocks.length - 1; i >= 0; i--) {
      const f = flocks[i];
      f.x += f.vx * dt - G.camDX * 0.12;
      f.y += Math.sin(T * 0.5 + i) * 3 * dt;
      for (const b of f.birds) b.ph += dt * b.fr;
      if (f.x < -400 || f.x > G.VW + 400) flocks.splice(i, 1);
    }
    // 谷を走る電車
    if (!train && T > nextTrain) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const cars = 6 + Math.floor(Math.random() * 5);
      train = { dir, cars, x: dir < 0 ? G.camX * P_TOWN + G.VW + 30 : G.camX * P_TOWN - cars * 25 - 30, sp: 46 + Math.random() * 14 };
    }
    if (train) {
      train.x += train.dir * train.sp * dt;
      const sx = train.x - G.camX * P_TOWN;
      const len = train.cars * 25;
      if (sx < -len - 100 || sx > G.VW + 100) { train = null; nextTrain = T + 26 + Math.random() * 24; }
      else {
        clackT -= dt;
        if (clackT <= 0) { clackT = 0.62 + Math.random() * 0.1; Sound.clack(0.016 + 0.008 * G.N); }
      }
    }
  }

  // ---------------- 描画 ----------------
  function horizonY() { return 372 + G.oy - G.camY * 0.05; }

  function drawSky(g) {
    const C = G.C, VW = G.VW, VH = G.VH, oy = G.oy, N = G.N;
    const shift = -G.camY * 0.05;
    const y0 = -120 + oy + shift, y1 = 380 + oy + shift;
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, css(C.skyTop));
    gr.addColorStop(0.46, css(C.skyMid));
    gr.addColorStop(0.76, css(C.skyLow));
    gr.addColorStop(1, css(C.skyHor));
    g.fillStyle = gr;
    g.fillRect(0, 0, VW, VH);
    // 星
    if (N > 0.25) {
      const a0 = smooth((N - 0.25) / 0.75);
      g.fillStyle = '#fff';
      for (const s of stars) {
        const sy = s.y + oy + shift * 0.5;
        if (sy > y1 - 30 || sy < -5) continue;
        const fade = clamp((y1 - 30 - sy) / 180, 0, 1);
        const tw = 0.55 + 0.45 * Math.sin(G.T * s.sp + s.ph);
        g.globalAlpha = a0 * tw * fade * 0.9;
        const sx = s.x * VW;
        g.fillRect(sx - s.s / 2, sy - s.s / 2, s.s, s.s);
      }
      g.globalAlpha = 1;
    }
    // 月（変化のあと、左の山からゆっくり昇る）
    if (G.change) {
      const mt = G.T - G.change.t0;
      const a = smooth((mt - 1) / 5);
      if (a > 0) {
        const mx = VW * 0.16, my = 330 - Math.min(190, mt * 1.2) + oy + shift * 1.5;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = a * 0.5;
        g.drawImage(GlowSprite([200, 210, 255]), mx - 70, my - 70, 140, 140);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        const mg = g.createRadialGradient(mx - 4, my - 4, 2, mx, my, 15);
        mg.addColorStop(0, css([255, 252, 236], a));
        mg.addColorStop(1, css([226, 222, 206], a));
        g.fillStyle = mg;
        g.beginPath(); g.arc(mx, my, 14, 0, TAU); g.fill();
        g.fillStyle = css([190, 186, 175], a * 0.5);
        g.beginPath(); g.arc(mx - 4, my - 3, 3.4, 0, TAU); g.fill();
        g.beginPath(); g.arc(mx + 4, my + 2, 2.6, 0, TAU); g.fill();
        g.beginPath(); g.arc(mx - 1, my + 6, 2, 0, TAU); g.fill();
      }
    }
    // 太陽
    const sx = VW * 0.7, sy = G.sunY + oy + shift;
    const glowA = 1 - N * 0.65;
    const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 560);
    sg.addColorStop(0, css(C.sunGlow, 0.85 * glowA));
    sg.addColorStop(0.12, css(C.sunGlow, 0.48 * glowA));
    sg.addColorStop(0.4, css(C.sunGlow, 0.14 * glowA));
    sg.addColorStop(1, css(C.sunGlow, 0));
    g.fillStyle = sg;
    g.fillRect(0, 0, VW, VH);
    if (N < 1) {
      const dg = g.createRadialGradient(sx, sy, 0, sx, sy, 25);
      dg.addColorStop(0, css([255, 253, 240], 1 - N));
      dg.addColorStop(0.7, css([255, 236, 190], 1 - N));
      dg.addColorStop(1, css([255, 214, 150], 0));
      g.fillStyle = dg;
      g.beginPath(); g.arc(sx, sy, 25, 0, TAU); g.fill();
    }
  }

  function drawClouds(g) {
    const N = G.N, oy = G.oy;
    const W = G.VW + 900;
    for (const c of clouds) {
      const sp = built.clouds[c.k];
      let x = ((c.x - G.camX * 0.02) % W + W) % W - 450;
      const y = c.y + oy - G.camY * 0.04;
      const w = sp.d.w * c.sc, h = sp.d.h * c.sc;
      if (N < 1) { g.globalAlpha = 1; g.drawImage(sp.d.c, x - w / 2, y - h / 2, w, h); }
      if (N > 0) { g.globalAlpha = N; g.drawImage(sp.n.c, x - w / 2, y - h / 2, w, h); }
      g.globalAlpha = 1;
    }
  }

  function ridgeY(R, lx) {
    return R.base - R.amp * (0.5 + 0.5 * fbm1(lx * R.f + R.seed, 5)) - Math.abs(noise1(lx * 0.09 + R.seed)) * R.tex * 2.2;
  }

  function drawMountains(g) {
    const C = G.C, VW = G.VW, VH = G.VH, oy = G.oy;
    for (const R of RIDGES) {
      const off = G.camX * R.p, yo = oy - G.camY * R.pv;
      g.beginPath();
      g.moveTo(-10, VH);
      for (let x = -10; x <= VW + 10; x += 5) g.lineTo(x, ridgeY(R, x + off) + yo);
      g.lineTo(VW + 10, VH);
      g.closePath();
      const gr = g.createLinearGradient(0, R.base - R.amp + yo, 0, R.base + 70 + yo);
      gr.addColorStop(0, css(C[R.key]));
      gr.addColorStop(1, css(mixc(C[R.key], C.haze, 0.55)));
      g.fillStyle = gr;
      g.fill();
    }
  }

  // 夕日の光の筋とにじみ（山より手前にふわっと重ねる）
  function drawSunHaze(g) {
    const N = G.N;
    const sx = G.VW * 0.7, sy = G.sunY + G.oy - G.camY * 0.05;
    const a = 1 - N;
    if (a <= 0.01) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(sx, sy);
    const n = 16;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + G.T * 0.012 + Math.sin(i * 3.7) * 0.15;
      const wdt = 0.035 + 0.03 * hash1(i * 4.1);
      const len = 900;
      const flick = 0.6 + 0.4 * Math.sin(G.T * 0.4 + i * 1.7);
      const gr = g.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
      gr.addColorStop(0, css([255, 220, 170], 0.07 * a * flick));
      gr.addColorStop(1, css([255, 220, 170], 0));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(ang - wdt) * len, Math.sin(ang - wdt) * len);
      g.lineTo(Math.cos(ang + wdt) * len, Math.sin(ang + wdt) * len);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 0.35 * a;
    g.drawImage(GlowSprite([255, 214, 160]), -260, -260, 520, 520);
    g.restore();
  }

  function tiles(g, imgD, imgN, W, p, y0, h, pv) {
    const sy = y0 + G.oy - G.camY * pv;
    let ox = -((G.camX * p) % W);
    if (ox > 0) ox -= W;
    const N = G.N;
    const rr = revealRadius();
    const diag = Math.hypot(G.VW, G.VH);
    const fullNight = G.change && rr > diag + 40;
    if (!fullNight) for (let x = ox; x < G.VW; x += W) g.drawImage(imgD, x, sy, W, h);
    if (G.change) {
      g.save();
      if (!fullNight) { g.beginPath(); g.arc(G.change.cx, G.change.cy, Math.max(1, rr), 0, TAU); g.clip(); }
      for (let x = ox; x < G.VW; x += W) g.drawImage(imgN, x, sy, W, h);
      g.restore();
    }
    return sy;
  }

  function drawTown(g) {
    const sy = tiles(g, built.farD, built.farN, TOWN_W, P_TOWN, TF0, TF1 - TF0, PV_TOWN);
    // 電車
    if (train) {
      const tx = train.x - G.camX * P_TOWN;
      const ry = RAIL_Y + G.oy - G.camY * PV_TOWN;
      const len = 23, hh = 5.2;
      const lit = revealSince(tx, ry) > 0;
      for (let i = 0; i < train.cars; i++) {
        const x = tx + i * (len + 1.2);
        if (x > G.VW + 30 || x + len < -30) continue;
        g.fillStyle = css(mixc(hexc('#b8b2c4'), hexc('#3a3e60'), G.N));
        g.fillRect(x, ry - hh - 0.8, len, hh);
        g.fillStyle = css(mixc(hexc('#ffd3a6'), hexc('#6670a0'), G.N), 0.9);
        g.fillRect(x, ry - hh - 0.8, len, 0.7);
        g.fillStyle = css(hexc('#2f8f86'), 1 - G.N * 0.5);
        g.fillRect(x, ry - 2.1, len, 0.9);
        if (lit) {
          g.fillStyle = '#fff2cf';
          g.fillRect(x + 1.5, ry - hh + 0.4, len - 3, 1.7);
        } else {
          g.fillStyle = 'rgba(60,58,90,0.9)';
          for (let k = 0; k < 4; k++) g.fillRect(x + 2 + k * 5.4, ry - hh + 0.4, 3.4, 1.6);
        }
      }
      if (lit) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.35;
        const L = train.cars * (len + 1.2);
        const sp = GlowSprite([255, 230, 180]);
        for (let i = 0; i < train.cars; i += 2) g.drawImage(sp, tx + i * (len + 1.2) - 10, ry - 22, len + 20, 30);
        const hx = train.dir < 0 ? tx - 2 : tx + L + 2;
        g.globalAlpha = 0.8;
        g.drawImage(GlowSprite([255, 250, 230]), hx - 12, ry - 15, 24, 24);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
    }
    tiles(g, built.nearD, built.nearN, TOWN_W, P_TOWN, TN0, TN1 - TN0, PV_TOWN);
    // 街あかりのにじみ
    if (G.N > 0) {
      g.globalCompositeOperation = 'lighter';
      const gr = g.createLinearGradient(0, sy - 70, 0, sy + 150);
      gr.addColorStop(0, 'rgba(255,170,110,0)');
      gr.addColorStop(0.55, css([255, 160, 100], 0.12 * G.N));
      gr.addColorStop(1, 'rgba(255,160,100,0)');
      g.fillStyle = gr;
      g.fillRect(0, sy - 70, G.VW, 220);
      g.globalCompositeOperation = 'source-over';
    }
    // 下の隙間
    const yb = TN1 + G.oy - G.camY * PV_TOWN;
    if (yb < G.VH) { g.fillStyle = css(mixc(TOWN_D.ground, TOWN_N.ground, G.N)); g.fillRect(0, yb - 1, G.VW, G.VH - yb + 1); }
  }

  function drawForest(g) {
    tiles(g, built.forD, built.forN, FOR_W, P_FOR, FOR0, FOR1 - FOR0, PV_FOR);
    const yb = FOR1 + G.oy - G.camY * PV_FOR;
    if (yb < G.VH) { g.fillStyle = css(mixc(FOR_D.rows[2], FOR_N.rows[2], G.N)); g.fillRect(0, yb - 1, G.VW, G.VH - yb + 1); }
  }

  function drawCrow(g, x, y, s, ph, col) {
    const f = Math.sin(ph);
    g.fillStyle = col; g.strokeStyle = col;
    g.lineWidth = s * 0.28;
    g.beginPath();
    g.moveTo(x - s * 1.1, y + f * s * 0.9);
    g.quadraticCurveTo(x - s * 0.5, y - s * 0.25 + f * s * 0.35, x, y);
    g.quadraticCurveTo(x + s * 0.5, y - s * 0.25 + f * s * 0.35, x + s * 1.1, y + f * s * 0.9);
    g.stroke();
    g.beginPath(); g.ellipse(x, y + s * 0.08, s * 0.42, s * 0.2, 0, 0, TAU); g.fill();
  }

  function drawFlocks(g) {
    const col = css(mixc(G.C.silh, G.C.skyMid, 0.15));
    for (const f of flocks) for (const b of f.birds) drawCrow(g, f.x + b.dx, f.y + b.dy + G.oy - G.camY * 0.08, b.s, b.ph, col);
  }

  return {
    build, update, drawSky, drawClouds, drawMountains, drawSunHaze, drawTown, drawForest, drawFlocks, horizonY,
    get built() { return built; },
    get train() { return train; },
  };
})();
