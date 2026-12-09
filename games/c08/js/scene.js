'use strict';
// 背景：夕焼けの空・山・村・畑のうね・小さなかぶの苗・からす・赤とんぼ
(function () {
  const G = window.G, U = G.U;
  const S = G.S = {};
  const HZ = G.HZ, C = G.C, GY = G.GY;
  const zY = z => HZ + C / z;
  S.farY = x => HZ - 92 - 52 * (0.5 + 0.5 * (0.55 * Math.sin(x * 0.0029 + 1.9) + 0.3 * Math.sin(x * 0.0071 + 0.4) + 0.15 * Math.sin(x * 0.019 + 2)));
  S.nearY = x => HZ - 18 - 34 * (0.5 + 0.5 * (0.6 * Math.sin(x * 0.0041 + 3.1) + 0.28 * Math.sin(x * 0.011 + 1.7) + 0.12 * Math.sin(x * 0.027)));
  S.sunX = 1190;
  const HOUSES = [{ x: 70, z: 13, w: 1 }, { x: 900, z: 19, w: 0.8 }, { x: 1010, z: 17, w: 1.1 }, { x: 1560, z: 12, w: 1 }];
  const POLES = []; for (let x = -700; x < 2400; x += 360) POLES.push(x);
  const MARGIN = 40;

  // ---------- 苗のスプライト ----------
  const SPR = [];
  function makeSprites() {
    for (let v = 0; v < 3; v++) {
      const c = document.createElement('canvas'); c.width = 220; c.height = 180;
      const x = c.getContext('2d');
      const r = U.rng(100 + v);
      const n = 5 + v;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * (0.38 + r() * 0.05) + (r() - 0.5) * 0.15;
        const len = 95 + r() * 45, w = 24 + r() * 8;
        G.drawLeaf(x, 110 + (i - n / 2) * 3, 150, a, len, w, 0.18 * Math.cos(a), 0.3);
      }
      // 白い肩
      const g = x.createRadialGradient(118, 146, 2, 110, 154, 20);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9c6cc');
      x.fillStyle = g; x.beginPath(); x.ellipse(110, 156, 20, 12, 0, Math.PI, 0); x.fill();
      x.fillStyle = 'rgba(80,52,30,0.9)'; x.beginPath(); x.ellipse(110, 160, 32, 7, 0, 0, 7); x.fill();
      SPR.push(c);
    }
    // 遠くの苗はもやで色をうすく
    for (let h = 1; h <= 2; h++) {
      for (let v = 0; v < 3; v++) {
        const c = document.createElement('canvas'); c.width = 220; c.height = 180;
        const x = c.getContext('2d');
        x.drawImage(SPR[v], 0, 0);
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = h === 1 ? 'rgba(150,120,130,0.28)' : 'rgba(170,130,140,0.5)';
        x.fillRect(0, 0, 220, 180);
        SPR.push(c);
      }
    }
  }
  // ---------- 雲 ----------
  const CLOUDS = [];
  function makeClouds() {
    const r = U.rng(9);
    for (let k = 0; k < 6; k++) {
      const c = document.createElement('canvas'); c.width = 640; c.height = 160;
      const x = c.getContext('2d');
      const n = 60 + (r() * 30 | 0);
      const len = 380 + r() * 200;
      for (let i = 0; i < n; i++) {
        const u = r();
        const cx = 320 + (u - 0.5) * len;
        const hgt = Math.sin(u * Math.PI);
        const cy = 92 - hgt * 26 * r() + (r() - 0.5) * 14;
        const rx = 30 + r() * 60, ry = 7 + r() * 12 * (0.5 + hgt);
        const g = x.createRadialGradient(cx, cy, 1, cx, cy, rx);
        const low = cy > 85;
        g.addColorStop(0, low ? 'rgba(255,196,150,0.22)' : 'rgba(250,186,180,0.18)');
        g.addColorStop(1, 'rgba(240,170,180,0)');
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx); x.translate(-cx, -cy);
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rx, 0, 7); x.fill();
        x.restore();
      }
      // 下側のふち光
      x.globalCompositeOperation = 'source-atop';
      const lg = x.createLinearGradient(0, 60, 0, 120);
      lg.addColorStop(0, 'rgba(160,120,170,0.5)'); lg.addColorStop(0.6, 'rgba(255,170,130,0.2)'); lg.addColorStop(1, 'rgba(255,215,160,0.9)');
      x.fillStyle = lg; x.fillRect(0, 0, 640, 160);
      CLOUDS.push({ c, x: -300 + k * 360 + r() * 120, y: 60 + r() * 190, yf: r(), s: 0.8 + r() * 0.6, v: 2 + r() * 3 });
    }
  }
  // ---------- 苗の並び ----------
  const ROWS = [];
  function makeRows() {
    const r = U.rng(3);
    for (let m = -14; m <= 11; m++) {
      const z = 2 * Math.pow(1.13, m + 0.5), y = zY(z);
      const row = { z, y, plants: [], baked: z > 2.6 };
      const near = y > GY + 100;
      const sp = 125 * 2 / z * (near ? 1.25 : 1.05);
      const haze = z < 2.6 ? 0 : z < 4.5 ? 1 : 2;
      for (let x = -600 + r() * sp; x < 2200; x += sp * (0.8 + r() * 0.4)) {
        if (y > GY - 75 && y < GY + 100 && x > 120 && x < 1620) continue;
        if (near && r() < 0.3) continue;
        row.plants.push({ x, v: (r() * 3 | 0) + haze * 3, s: (0.85 + r() * 0.3) * (near ? 0.8 : 0.85) / z, f: r() < 0.5 ? -1 : 1, ph: r() * 6 });
      }
      ROWS.push(row);
    }
  }
  S.rows = ROWS;
  // ---------- 星・とんぼ・からす ----------
  const STARS = [];
  { const r = U.rng(41); for (let i = 0; i < 90; i++) STARS.push([-400 + r() * 2400, -1500 + r() * 1700, 0.6 + r() * 1.4, r() * 6]); }
  const FLIES = [];
  function newTarget(d) { d.tx = 140 + Math.random() * 1320; d.ty = 230 + Math.random() * 380; d.wait = 0.6 + Math.random() * 2.5; }
  for (let i = 0; i < 6; i++) { const d = { x: 200 + i * 230, y: 300 + Math.random() * 250, vx: 0, vy: 0, ph: Math.random() * 6, dir: 1, sc: 0.85 + Math.random() * 0.3 }; newTarget(d); FLIES.push(d); }
  S.flies = FLIES;
  const CROWS = [];
  let crowT = 4;

  S.init = function () { makeSprites(); makeClouds(); makeRows(); };

  // ---------- 背景の焼き付け（山・村・うね） ----------
  S.back = document.createElement('canvas');
  S.render = function () {
    const v = G.view, cv = S.back;
    for (const cl of CLOUDS) cl.y = U.lerp(Math.max(v.y0 + 40, -700), 250, Math.sqrt(cl.yf));
    cv.width = Math.round((v.cw + MARGIN * 2) * v.dpr); cv.height = Math.round((v.ch + MARGIN * 2) * v.dpr);
    const c = cv.getContext('2d');
    G.setWorld(c, MARGIN, MARGIN);
    const x0 = v.x0 - MARGIN / v.s - 10, x1 = v.x1 + MARGIN / v.s + 10, y1 = v.y1 + MARGIN / v.s + 10;
    // 遠い山
    c.beginPath(); c.moveTo(x0, HZ + 20);
    for (let x = x0; x <= x1; x += 6) c.lineTo(x, S.farY(x));
    c.lineTo(x1, HZ + 20); c.closePath();
    let g = c.createLinearGradient(0, HZ - 150, 0, HZ);
    g.addColorStop(0, '#8b78a6'); g.addColorStop(1, '#c99aa0');
    c.fillStyle = g; c.fill();
    // もや
    g = c.createLinearGradient(0, HZ - 70, 0, HZ + 4);
    g.addColorStop(0, 'rgba(255,190,160,0)'); g.addColorStop(1, 'rgba(255,196,160,0.55)');
    c.fillStyle = g; c.fillRect(x0, HZ - 70, x1 - x0, 80);
    // 近い山（木々のでこぼこ）
    c.beginPath(); c.moveTo(x0, HZ + 20);
    for (let x = x0; x <= x1; x += 4) c.lineTo(x, S.nearY(x) - Math.abs(Math.sin(x * 0.09)) * 5 - Math.abs(Math.sin(x * 0.23 + 1)) * 3);
    c.lineTo(x1, HZ + 20); c.closePath();
    g = c.createLinearGradient(0, HZ - 60, 0, HZ + 10);
    g.addColorStop(0, '#4f4669'); g.addColorStop(1, '#6d5468');
    c.fillStyle = g; c.fill();
    // 地面のもと
    g = c.createLinearGradient(0, HZ, 0, y1);
    g.addColorStop(0, '#8a6458'); g.addColorStop(0.08, '#7c5440');
    g.addColorStop(Math.min(0.95, (GY - HZ) / (y1 - HZ)), '#7a4d2e'); g.addColorStop(1, '#55341c');
    c.fillStyle = g; c.fillRect(x0, HZ, x1 - x0, y1 - HZ);
    // 遠くの畑（緑のすじ）
    for (let z = 60; z > 8.5; z /= 1.1) {
      const y = zY(z), th = Math.max(0.6, 6 / z);
      c.fillStyle = 'rgba(70,110,50,' + U.clamp(0.25 + 3 / z, 0, 0.6) + ')';
      c.fillRect(x0, y - th * 0.5, x1 - x0, th);
    }
    // 農道
    const ry = zY(7.4);
    c.fillStyle = '#a07e62'; c.fillRect(x0, ry - 4, x1 - x0, 9);
    c.fillStyle = 'rgba(255,220,180,0.25)'; c.fillRect(x0, ry - 4, x1 - x0, 2);
    // 家・木
    for (const h of HOUSES) drawHouse(c, h);
    // 電柱と電線
    const pz = 7.0, py = zY(pz), ph = 560 * 2 / pz;
    c.strokeStyle = '#3c3036'; c.lineWidth = 1.3;
    for (let i = 0; i < POLES.length - 1; i++) {
      for (let k = 0; k < 2; k++) {
        const ax = POLES[i], bx = POLES[i + 1], yy = py - ph + 8 + k * 9;
        c.beginPath(); c.moveTo(ax, yy); c.quadraticCurveTo((ax + bx) / 2, yy + 26, bx, yy); c.stroke();
      }
    }
    for (const x of POLES) {
      c.fillStyle = '#4a3c40'; c.fillRect(x - 3.5, py - ph, 7, ph);
      c.fillRect(x - 18, py - ph + 8, 36, 3.5);
      c.fillStyle = 'rgba(255,190,140,0.5)'; c.fillRect(x + 1.5, py - ph, 2, ph);
    }
    // うね
    for (let m = -17; m <= 18; m++) {
      const z = 2 * Math.pow(1.13, m + 0.5), y = zY(z);
      if (y > y1 + 40) continue;
      const dy = (C / z) * 0.115;
      const top = y - dy * 0.42, bot = y + dy * 0.12;
      g = c.createLinearGradient(0, top, 0, bot + dy * 0.3);
      g.addColorStop(0, 'rgba(176,122,80,0.85)'); g.addColorStop(0.35, 'rgba(126,84,52,0.6)'); g.addColorStop(0.7, 'rgba(70,44,26,0.55)'); g.addColorStop(1, 'rgba(70,44,26,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x0, bot + dy * 0.3);
      for (let x = x0; x <= x1; x += 12) c.lineTo(x, top + Math.sin(x * 0.04 * z / 2 + m) * dy * 0.05);
      c.lineTo(x1, bot + dy * 0.3); c.closePath(); c.fill();
    }
    // 土くれ
    const r = U.rng(11);
    for (let i = 0; i < 1400; i++) {
      const y = HZ + 20 + Math.pow(r(), 0.6) * (y1 - HZ);
      const z = C / Math.max(1, y - HZ), x = x0 + r() * (x1 - x0);
      const s = U.clamp(2 * 3.2 / z, 0.4, 9) * (0.5 + r());
      c.fillStyle = r() < 0.5 ? 'rgba(160,112,74,0.55)' : 'rgba(56,34,20,0.45)';
      c.beginPath(); c.ellipse(x, y, s * 1.4, s * 0.7, 0, 0, 7); c.fill();
    }
    // 遠くの苗は動かないので焼き付ける
    for (const row of ROWS) if (row.baked) S.drawRow(c, row, 0, MARGIN, MARGIN, true);
  };
  function drawHouse(c, h) {
    const y = zY(h.z), k = 2 / h.z * h.w, x = h.x;
    // 木
    c.fillStyle = '#3d3a44';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + (i - 1) * 150 * k + 190 * k, y - 120 * k - i * 10 * k, 90 * k, 0, 7); c.fill(); }
    const w = 300 * k, hh = 120 * k;
    c.fillStyle = '#c9b9a6'; c.fillRect(x - w / 2, y - hh, w, hh);
    c.fillStyle = 'rgba(255,200,150,0.35)'; c.fillRect(x + w * 0.3, y - hh, w * 0.2, hh);
    c.fillStyle = '#3b3442';
    c.beginPath(); c.moveTo(x - w * 0.62, y - hh); c.lineTo(x - w * 0.36, y - hh - 95 * k); c.lineTo(x + w * 0.36, y - hh - 95 * k); c.lineTo(x + w * 0.62, y - hh); c.closePath(); c.fill();
    c.fillStyle = '#5a3e33'; c.fillRect(x - w * 0.35, y - hh * 0.62, w * 0.2, hh * 0.35); c.fillRect(x + w * 0.1, y - hh * 0.62, w * 0.2, hh * 0.35);
  }

  // ---------- 毎フレームの更新 ----------
  S.update = function (dt, t, excite) {
    for (const cl of CLOUDS) { cl.x += cl.v * dt; if (cl.x > 2100) cl.x = -1000; }
    for (const d of FLIES) {
      d.wait -= dt;
      if (d.wait < 0 || excite > 0) {
        if (excite > 0 && Math.random() < excite * dt * 3) { d.tx = d.x + (Math.random() - 0.5) * 600; d.ty = 200 + Math.random() * 250; d.wait = 1 + Math.random(); }
        else if (d.wait < 0) newTarget(d);
      }
      const dx = d.tx - d.x, dy = d.ty - d.y, L = Math.hypot(dx, dy);
      const sp = L > 30 ? 260 : 0;
      const ax = L > 1 ? dx / L * sp : 0, ay = L > 1 ? dy / L * sp : 0;
      d.vx += (ax - d.vx) * Math.min(1, dt * 3); d.vy += (ay - d.vy) * Math.min(1, dt * 3);
      d.x += d.vx * dt + Math.sin(t * 3 + d.ph) * 0.3; d.y += d.vy * dt + Math.cos(t * 2.3 + d.ph) * 0.25;
      if (Math.abs(d.vx) > 20) d.dir = d.vx > 0 ? 1 : -1;
    }
    crowT -= dt;
    if (crowT < 0) {
      crowT = 9 + Math.random() * 9;
      const n = 1 + (Math.random() * 3 | 0), y = 140 + Math.random() * 140, dir = Math.random() < 0.7 ? 1 : -1;
      for (let i = 0; i < n; i++) CROWS.push({ x: dir > 0 ? G.view.x0 - 60 - i * 70 : G.view.x1 + 60 + i * 70, y: y + i * 18, dir, ph: Math.random() * 6, s: 0.8 + Math.random() * 0.3 });
    }
    for (let i = CROWS.length - 1; i >= 0; i--) {
      const c = CROWS[i]; c.x += c.dir * 70 * dt; c.y += Math.sin(t * 0.8 + c.ph) * 4 * dt;
      if (c.x < G.view.x0 - 400 || c.x > G.view.x1 + 400) CROWS.splice(i, 1);
    }
  };

  // ---------- 描画 ----------
  S.drawSky = function (ctx, t, d) {
    const v = G.view;
    const top = Math.min(v.y0, -200);
    const g = ctx.createLinearGradient(0, top, 0, HZ);
    const f = (v.y0 < 0 ? (0 - top) / (HZ - top) : 0);
    g.addColorStop(0, U.mixc('#3c4f8e', '#151a40', d));
    g.addColorStop(U.clamp(f + 0.25 * (1 - f), 0, 1), U.mixc('#7d88bc', '#2f2f66', d));
    g.addColorStop(U.clamp(f + 0.62 * (1 - f), 0, 1), U.mixc('#eaa8a2', '#76508a', d));
    g.addColorStop(U.clamp(f + 0.85 * (1 - f), 0, 1), U.mixc('#ffc48c', '#c96478', d));
    g.addColorStop(1, U.mixc('#ffe0a6', '#e88a6e', d));
    ctx.fillStyle = g;
    ctx.fillRect(v.x0 - 50, v.y0 - 50, v.x1 - v.x0 + 100, HZ + 60 - v.y0);
    // 太陽
    const sy = S.sunY;
    const gg = ctx.createRadialGradient(S.sunX, sy, 10, S.sunX, sy, 420);
    gg.addColorStop(0, 'rgba(255,214,150,' + 0.6 * (1 - d * 0.7) + ')'); gg.addColorStop(0.3, 'rgba(255,170,110,' + 0.25 * (1 - d * 0.7) + ')'); gg.addColorStop(1, 'rgba(255,150,110,0)');
    ctx.fillStyle = gg; ctx.fillRect(S.sunX - 420, sy - 420, 840, 840);
    const sg = ctx.createRadialGradient(S.sunX - 6, sy - 6, 2, S.sunX, sy, 36);
    sg.addColorStop(0, '#fff8de'); sg.addColorStop(0.6, '#ffd98e'); sg.addColorStop(1, '#ff9e5a');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(S.sunX, sy, 36, 0, 7); ctx.fill();
    // 雲
    for (const cl of CLOUDS) {
      ctx.globalAlpha = 0.9 - d * 0.3;
      ctx.drawImage(cl.c, cl.x, cl.y, 640 * cl.s, 160 * cl.s);
    }
    ctx.globalAlpha = 1;
  };
  S.drawBack = function (ctx) {
    const v = G.view;
    G.setScreen(ctx);
    ctx.drawImage(S.back, -MARGIN + G.shx, -MARGIN + G.shy, v.cw + MARGIN * 2, v.ch + MARGIN * 2);
    G.setWorld(ctx, G.shx, G.shy);
  };
  S.drawCrows = function (ctx, t) {
    ctx.fillStyle = '#231c26';
    for (const c of CROWS) {
      const fl = Math.sin(t * 9 + c.ph), s = c.s;
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.dir * s, s);
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 4, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -1.5, 3.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(13, -2); ctx.lineTo(18, -0.5); ctx.lineTo(13, 0.5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-17, -3); ctx.lineTo(-17, 3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-3, -1); ctx.quadraticCurveTo(-6, -14 * fl - 4, -16, -20 * fl); ctx.lineTo(4, -1); ctx.fill();
      ctx.restore();
    }
  };
  S.drawRow = function (ctx, row, t, ox, oy, still) {
    const v = G.view;
    if (ox === undefined) { ox = G.shx; oy = G.shy; }
    for (const p of row.plants) {
      if (p.x < v.x0 - 120 || p.x > v.x1 + 120) continue;
      const sw = still ? 0 : Math.sin(t * 1.3 + p.x * 0.006 + p.ph * 0.3) * 0.07;
      const s = p.s;
      G.setWorld(ctx, ox, oy);
      ctx.translate(p.x, row.y + 4 * s);
      ctx.transform(p.f * s, 0, sw * s, s, 0, 0);
      ctx.drawImage(SPR[p.v], -110, -158);
    }
    G.setWorld(ctx, ox, oy);
  };
  S.drawFlies = function (ctx, t) {
    for (const d of FLIES) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.dir * d.sc, d.sc);
      ctx.rotate(U.clamp(d.vy / 900, -0.3, 0.3) * d.dir);
      const fl = Math.sin(t * 60 + d.ph);
      ctx.fillStyle = 'rgba(235,240,255,' + (0.3 + 0.15 * fl) + ')';
      ctx.beginPath(); ctx.ellipse(2, -4 - fl * 2, 4, 15, 0.25, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-3, -4 + fl * 2, 4, 14, -0.25, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c8402a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-24, 1); ctx.stroke();
      ctx.fillStyle = '#9a3a24'; ctx.beginPath(); ctx.ellipse(5, 0, 4, 3.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a2414'; ctx.beginPath(); ctx.arc(8.5, -0.5, 2.8, 0, 7); ctx.fill();
      ctx.restore();
    }
  };
  // 光（夕暮れの暗さ）・星・家の明かり
  S.drawLight = function (ctx, t, d) {
    const v = G.view;
    G.setScreen(ctx);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = U.mixc('#fff6ee', '#6f74ad', d);
    ctx.fillRect(0, 0, v.cw, v.ch);
    ctx.globalCompositeOperation = 'source-over';
    G.setWorld(ctx, G.shx, G.shy);
    // 星
    const sa = U.clamp((d - 0.35) * 2.2, 0, 1);
    if (sa > 0) {
      for (const s of STARS) {
        if (s[1] > HZ - 190) continue;
        const a = sa * (0.55 + 0.45 * Math.sin(t * 1.7 + s[3]));
        ctx.fillStyle = 'rgba(255,250,235,' + a + ')';
        ctx.beginPath(); ctx.arc(s[0], s[1], s[2], 0, 7); ctx.fill();
      }
    }
    // 家の明かり
    const wa = U.clamp((d - 0.2) * 2.5, 0, 1);
    if (wa > 0) {
      for (const h of HOUSES) {
        const y = zY(h.z), k = 2 / h.z * h.w, w = 300 * k, hh = 120 * k;
        ctx.fillStyle = 'rgba(255,200,110,' + wa * 0.9 + ')';
        ctx.fillRect(h.x - w * 0.35, y - hh * 0.62, w * 0.2, hh * 0.35); ctx.fillRect(h.x + w * 0.1, y - hh * 0.62, w * 0.2, hh * 0.35);
        const g = ctx.createRadialGradient(h.x, y - hh * 0.45, 2, h.x, y - hh * 0.45, w * 0.7);
        g.addColorStop(0, 'rgba(255,190,110,' + wa * 0.35 + ')'); g.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = g; ctx.fillRect(h.x - w, y - hh * 1.4, w * 2, hh * 2);
      }
    }
    // 周辺減光
    G.setScreen(ctx);
    const vg = ctx.createRadialGradient(v.cw / 2, v.ch * 0.55, Math.min(v.cw, v.ch) * 0.35, v.cw / 2, v.ch * 0.55, Math.max(v.cw, v.ch) * 0.8);
    vg.addColorStop(0, 'rgba(20,10,30,0)'); vg.addColorStop(1, 'rgba(20,10,30,0.32)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, v.cw, v.ch);
    G.setWorld(ctx, G.shx, G.shy);
  };
})();
