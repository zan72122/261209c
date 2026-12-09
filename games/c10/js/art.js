'use strict';
// 画像素材をすべてコードで描いて、オフスクリーンに用意する
(function (G) {
  const ART = (G.art = {});
  const SS = 1.5; // 葉っぱスプライトの解像度倍率

  // ---------- 葉っぱ ----------
  function serrate(pts, amp, toothLen, mask) {
    const n = pts.length;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const sign = area > 0 ? 1 : -1;
    const out = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      if (i > 0) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      const nx = ty * sign, ny = -tx * sign;
      const ph = (s / toothLen) % 1;
      const tooth = ph < 0.72 ? ph / 0.72 : (1 - ph) / 0.28;
      const m = mask ? mask(p) : 1;
      const off = amp * (tooth - 0.55) * m;
      out.push([p[0] + nx * off, p[1] + ny * off]);
    }
    return out;
  }

  const SHAPES = {
    maple(rand) {
      const cx = 128, cy = 124, R = 106;
      const lobes = [[0, 1], [0.76, 0.92], [-0.76, 0.92], [1.5, 0.7], [-1.5, 0.7], [2.22, 0.4], [-2.22, 0.4]]
        .map(([a, L]) => [a + (rand() - 0.5) * 0.1, L * (0.94 + rand() * 0.1)]);
      const sig = 0.56, pw = 0.72;
      const pts = [];
      const N = 900;
      for (let i = 0; i < N; i++) {
        const th = -Math.PI + (G.TAU * i) / N;
        let r = 0.3;
        for (const [a, L] of lobes) {
          const xx = Math.abs(G.angDiff(th, a)) / sig;
          if (xx < 1) { const v = L * Math.pow(1 - xx, pw); if (v > r) r = v; }
        }
        pts.push([cx + Math.sin(th) * r * R, cy - Math.cos(th) * r * R]);
      }
      return {
        pts, pivot: [cx, cy + 6], bladePx: 140, worldSize: 66, r: 31,
        serr: { amp: 2.6, len: 7.5, mask: (p) => G.sstep(0.5 * R, 0.66 * R, Math.hypot(p[0] - cx, p[1] - cy)) },
        veins(x, pal) {
          for (const [a, L] of lobes) {
            const tx = cx + Math.sin(a) * L * R * 0.92, ty = cy - Math.cos(a) * L * R * 0.92;
            x.strokeStyle = G.withAlpha(pal.vein, 0.5);
            x.lineWidth = 1.7;
            x.beginPath();
            x.moveTo(cx, cy + R * 0.1);
            x.quadraticCurveTo(cx + Math.sin(a) * L * R * 0.45 + (rand() - 0.5) * 5, cy - Math.cos(a) * L * R * 0.45, tx, ty);
            x.stroke();
            x.lineWidth = 0.8;
            x.strokeStyle = G.withAlpha(pal.vein, 0.32);
            for (const t of [0.38, 0.55, 0.7, 0.82]) {
              const vx = cx + Math.sin(a) * L * R * t, vy = cy - Math.cos(a) * L * R * t;
              for (const sgn of [-1, 1]) {
                const aa = a + sgn * 0.75;
                const ll = 13 * L * (1.1 - t);
                x.beginPath();
                x.moveTo(vx, vy);
                x.lineTo(vx + Math.sin(aa) * ll, vy - Math.cos(aa) * ll);
                x.stroke();
              }
            }
          }
        },
        stem(x, pal) {
          x.strokeStyle = pal.stem;
          x.lineWidth = 3.4;
          x.beginPath();
          x.moveTo(cx, cy + R * 0.16);
          x.quadraticCurveTo(cx + 5, cy + R * 0.62, cx + (rand() - 0.5) * 16, cy + R * 1.18);
          x.stroke();
          x.strokeStyle = 'rgba(255,230,200,0.25)';
          x.lineWidth = 1;
          x.stroke();
        },
      };
    },
    ginkgo(rand) {
      const bx = 128, by = 206, R = 140, a0 = 0.94;
      const ph = rand() * 10;
      const notch = 0.05 + rand() * 0.1;
      const edgeR = (th) => R * (1 + 0.022 * Math.sin(th * 15 + ph) + 0.012 * Math.sin(th * 41 + ph * 2)) *
        (1 - notch * Math.exp(-Math.pow(th / 0.05, 2))) * (1 - 0.06 * Math.pow(th / a0, 4));
      const P = (th, r) => [bx + Math.sin(th) * r, by - Math.cos(th) * r];
      const pts = [];
      const sL = P(-a0, edgeR(-a0)), sR = P(a0, edgeR(a0));
      const ctrl = (s) => [G.lerp(bx, s[0], 0.5) * 0.85 + bx * 0.15, G.lerp(by, s[1], 0.5) + 6];
      const cL = ctrl(sL), cR = ctrl(sR);
      for (let i = 0; i <= 30; i++) {
        const t = i / 30, u = 1 - t;
        pts.push([u * u * bx + 2 * u * t * cL[0] + t * t * sL[0], u * u * (by - 4) + 2 * u * t * cL[1] + t * t * sL[1]]);
      }
      for (let i = 1; i < 200; i++) { const th = -a0 + (2 * a0 * i) / 200; pts.push(P(th, edgeR(th))); }
      for (let i = 0; i <= 30; i++) {
        const t = i / 30, u = 1 - t;
        pts.push([u * u * sR[0] + 2 * u * t * cR[0] + t * t * bx, u * u * sR[1] + 2 * u * t * cR[1] + t * t * (by - 4)]);
      }
      return {
        pts, pivot: [bx, by - R * 0.55], bladePx: 226, worldSize: 70, r: 30, serr: null,
        veins(x, pal) {
          x.lineWidth = 0.7;
          for (let k = 0; k <= 46; k++) {
            const th = -a0 * 0.97 + (2 * a0 * 0.97 * k) / 46;
            const e = P(th, edgeR(th) * 0.985);
            x.strokeStyle = G.withAlpha(pal.vein, 0.18 + rand() * 0.12);
            x.beginPath();
            x.moveTo(bx, by - 8);
            x.quadraticCurveTo(bx + Math.sin(th) * R * 0.3, by - 8 - Math.cos(th) * R * 0.3, e[0], e[1]);
            x.stroke();
          }
        },
        stem(x, pal) {
          x.strokeStyle = pal.stem;
          x.lineWidth = 3.6;
          x.beginPath();
          x.moveTo(bx, by - 6);
          x.quadraticCurveTo(bx + 3, by + 22, bx + (rand() - 0.5) * 14, by + 42);
          x.stroke();
        },
      };
    },
    cherry(rand) {
      const bx = 128, by = 212, tipY = 14, Lp = by - tipY;
      const W = 54 * (0.92 + rand() * 0.12);
      const asym = (rand() - 0.5) * 0.12;
      const wAt = (s) => {
        let w = W * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.85)), 0.8) * (1 - 0.1 * s);
        if (s > 0.78) w *= 1 - 0.55 * G.smooth((s - 0.78) / 0.22);
        return w;
      };
      const right = [], left = [];
      const N = 160;
      for (let i = 0; i <= N; i++) {
        const s = i / N, y = by - s * Lp, w = wAt(s);
        right.push([bx + w * (1 + asym), y]);
        left.push([bx - w * (1 - asym), y]);
      }
      const pts = right.concat(left.reverse());
      return {
        pts, pivot: [bx, by - Lp * 0.5], bladePx: Lp, worldSize: 78, r: 30,
        serr: { amp: 2.3, len: 5.5, mask: (p) => G.sstep(by - 6, by - 26, p[1]) },
        veins(x, pal) {
          x.strokeStyle = G.withAlpha(pal.vein, 0.55);
          x.lineWidth = 2.2;
          x.beginPath();
          x.moveTo(bx, by);
          x.quadraticCurveTo(bx + 3, by - Lp * 0.5, bx, tipY + 6);
          x.stroke();
          x.lineWidth = 1;
          x.strokeStyle = G.withAlpha(pal.vein, 0.36);
          for (let k = 1; k <= 8; k++) {
            const s0 = 0.06 + k * 0.095;
            const y0 = by - s0 * Lp;
            for (const sg of [-1, 1]) {
              const w1 = wAt(Math.min(0.98, s0 + 0.12)) * 0.86;
              x.beginPath();
              x.moveTo(bx, y0);
              x.quadraticCurveTo(bx + sg * w1 * 0.5, y0 - Lp * 0.03, bx + sg * w1, y0 - Lp * 0.13);
              x.stroke();
            }
          }
        },
        stem(x, pal) {
          x.strokeStyle = pal.stem;
          x.lineWidth = 3;
          x.beginPath();
          x.moveTo(bx, by - 4);
          x.quadraticCurveTo(bx - 2, by + 20, bx + (rand() - 0.5) * 10, 254);
          x.stroke();
        },
      };
    },
    oak(rand) {
      const bx = 128, by = 214, tipY = 16, Lp = by - tipY;
      const W = 58 * (0.9 + rand() * 0.14);
      const wAt = (s) => {
        let w = W * 1.62 * Math.pow(s, 0.62) * Math.pow(1 - s, 0.42);
        if (s > 0.86) w *= 1 - 0.4 * G.smooth((s - 0.86) / 0.14);
        return w;
      };
      const right = [], left = [];
      const N = 160;
      for (let i = 0; i <= N; i++) {
        const s = i / N, y = by - s * Lp, w = wAt(s);
        right.push([bx + w, y]);
        left.push([bx - w, y]);
      }
      const pts = right.concat(left.reverse());
      return {
        pts, pivot: [bx, by - Lp * 0.52], bladePx: Lp, worldSize: 76, r: 30,
        serr: { amp: 7, len: 15, mask: (p) => G.sstep(by - 14, by - 46, p[1]) * G.sstep(tipY + 4, tipY + 22, p[1]) },
        veins(x, pal) {
          x.strokeStyle = G.withAlpha(pal.vein, 0.55);
          x.lineWidth = 2.4;
          x.beginPath();
          x.moveTo(bx, by);
          x.quadraticCurveTo(bx - 3, by - Lp * 0.5, bx, tipY + 8);
          x.stroke();
          x.lineWidth = 1.1;
          x.strokeStyle = G.withAlpha(pal.vein, 0.4);
          for (let k = 1; k <= 10; k++) {
            const s0 = 0.04 + k * 0.083;
            const y0 = by - s0 * Lp;
            for (const sg of [-1, 1]) {
              const w1 = wAt(Math.min(0.97, s0 + 0.08)) * 0.95;
              x.beginPath();
              x.moveTo(bx, y0);
              x.quadraticCurveTo(bx + sg * w1 * 0.55, y0 - Lp * 0.025, bx + sg * w1, y0 - Lp * 0.08);
              x.stroke();
            }
          }
        },
        stem(x, pal) {
          x.strokeStyle = pal.stem;
          x.lineWidth = 3;
          x.beginPath();
          x.moveTo(bx, by - 4);
          x.lineTo(bx + (rand() - 0.5) * 6, by + 24);
          x.stroke();
        },
      };
    },
  };

  const PAL = {
    maple: [
      { c1: '#d8341f', c2: '#a3170f', edge: '#6e0c08', vein: '#f08a5a', mott: ['#e0582a', '#b5180f', '#8c1209', '#e8762f'], stem: '#8a2a14' },
      { c1: '#ec6a28', c2: '#c8401a', edge: '#8a2810', vein: '#f8b070', mott: ['#f39a35', '#d6481c', '#b8331a'], stem: '#9a4a1a' },
      { c1: '#f0b83c', c2: '#de8424', edge: '#a55a14', vein: '#f8dc8a', mott: ['#f5cf5a', '#e89a30', '#d8742a', '#c8b040'], stem: '#a8742a' },
    ],
    ginkgo: [
      { c1: '#f8d43a', c2: '#eab21e', edge: '#b88310', vein: '#c99a14', mott: ['#fbe06a', '#f0c02a', '#e2a818'], stem: '#b99232' },
      { c1: '#f2d84e', c2: '#d8c032', edge: '#9a8a1e', vein: '#b9a828', mott: ['#c8cc4a', '#f4dc5a', '#b8c040'], stem: '#9aa040' },
      { c1: '#f0bc2c', c2: '#d99a1a', edge: '#9a6a10', vein: '#b8841a', mott: ['#f6cf48', '#e4a020', '#c68a22'], stem: '#a8822a' },
    ],
    cherry: [
      { c1: '#e0602e', c2: '#b83a1e', edge: '#7a2412', vein: '#f0a070', mott: ['#e89a38', '#c93a22', '#a83018', '#d8b048'], stem: '#7a3a1a', spots: true },
      { c1: '#eaa03a', c2: '#d8702a', edge: '#9a4a18', vein: '#f8d090', mott: ['#f0c050', '#e0602e', '#c8862a', '#a8a83a'], stem: '#8a5a2a', spots: true },
      { c1: '#c84a2a', c2: '#8e2c1c', edge: '#5a1a10', vein: '#e08a5a', mott: ['#d8642e', '#9a3020', '#b8502a', '#7a2a1a'], stem: '#6a2a14', spots: true },
    ],
    oak: [
      { c1: '#b88444', c2: '#8e5e2c', edge: '#5a3a1a', vein: '#d8b078', mott: ['#c89a54', '#9a6a34', '#7a5028'], stem: '#6a4a2a' },
      { c1: '#c89a48', c2: '#a07032', edge: '#6a4a1e', vein: '#e8c888', mott: ['#d8b060', '#b08038', '#9a8a3a'], stem: '#7a5a2a' },
      { c1: '#9a6434', c2: '#704420', edge: '#4a2a12', vein: '#c08a5a', mott: ['#a8703a', '#80502a', '#5a3a1e'], stem: '#5a3a1e' },
    ],
  };

  function droplet(x, px, py, r) {
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.beginPath();
    x.ellipse(px + r * 0.28, py + r * 0.34, r * 1.02, r * 0.95, 0, 0, G.TAU);
    x.fill();
    const g = x.createRadialGradient(px - r * 0.3, py - r * 0.35, r * 0.1, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.9, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(60,40,20,0.25)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, r, 0, G.TAU);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.92)';
    x.beginPath();
    x.ellipse(px - r * 0.38, py - r * 0.42, r * 0.26, r * 0.18, -0.6, 0, G.TAU);
    x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.4)';
    x.lineWidth = Math.max(0.6, r * 0.14);
    x.beginPath();
    x.arc(px, py, r * 0.7, 0.2, 1.4);
    x.stroke();
  }

  function leafSprite(type, pal, seed) {
    const rand = G.rng(seed);
    const def = SHAPES[type](rand);
    let pts = G.resampleClosed(def.pts, 1.1);
    if (def.serr) pts = serrate(pts, def.serr.amp, def.serr.len, def.serr.mask);
    const c = G.canvas(256 * SS, 256 * SS);
    const x = c.getContext('2d');
    x.scale(SS, SS);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    def.stem(x, pal);
    const path = G.polyPath2D(pts);
    const [px, py] = def.pivot;
    const g = x.createRadialGradient(px, py, 4, px, py, def.bladePx * 0.6);
    g.addColorStop(0, pal.c1);
    g.addColorStop(1, pal.c2);
    x.fillStyle = g;
    x.fill(path);
    x.save();
    x.clip(path);
    for (let i = 0; i < 28; i++) {
      const mx = px + (rand() - 0.5) * def.bladePx, my = py + (rand() - 0.5) * def.bladePx;
      const r = 10 + rand() * 36;
      const col = G.pick(pal.mott, rand);
      const gg = x.createRadialGradient(mx, my, 0, mx, my, r);
      gg.addColorStop(0, G.withAlpha(col, 0.3 + rand() * 0.35));
      gg.addColorStop(1, G.withAlpha(col, 0));
      x.fillStyle = gg;
      x.fillRect(mx - r, my - r, 2 * r, 2 * r);
    }
    if (pal.spots) {
      const ns = 2 + Math.floor(rand() * 5);
      for (let i = 0; i < ns; i++) {
        const mx = px + (rand() - 0.5) * def.bladePx * 0.6, my = py + (rand() - 0.5) * def.bladePx * 0.7;
        const r = 1.5 + rand() * 3.5;
        const gg = x.createRadialGradient(mx, my, 0, mx, my, r * 1.8);
        gg.addColorStop(0, 'rgba(70,35,15,0.55)');
        gg.addColorStop(0.55, 'rgba(90,45,20,0.3)');
        gg.addColorStop(1, 'rgba(90,45,20,0)');
        x.fillStyle = gg;
        x.fillRect(mx - r * 2, my - r * 2, r * 4, r * 4);
      }
    }
    x.strokeStyle = G.withAlpha(pal.edge, 0.32);
    x.lineWidth = 16;
    x.stroke(path);
    x.strokeStyle = G.withAlpha(pal.edge, 0.5);
    x.lineWidth = 6;
    x.stroke(path);
    def.veins(x, pal);
    const lg = x.createLinearGradient(px - 90, py - 90, px + 90, py + 90);
    lg.addColorStop(0, 'rgba(255,255,255,0.02)');
    lg.addColorStop(0.32, 'rgba(255,255,255,0.17)');
    lg.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    lg.addColorStop(1, 'rgba(0,0,0,0.14)');
    x.fillStyle = lg;
    x.fillRect(0, 0, 256, 256);
    x.restore();
    x.strokeStyle = G.withAlpha(pal.edge, 0.75);
    x.lineWidth = 1.1;
    x.stroke(path);
    // しずく
    const nd = 2 + Math.floor(rand() * 4);
    let tries = 0, placed = 0;
    while (placed < nd && tries < 200) {
      tries++;
      const qx = px + (rand() - 0.5) * def.bladePx * 0.8, qy = py + (rand() - 0.5) * def.bladePx * 0.8;
      const r = 2.6 + rand() * 5.5;
      if (!G.pointInPoly(qx, qy, pts) || G.distToPoly(qx, qy, pts) < r + 3) continue;
      droplet(x, qx, qy, r);
      placed++;
    }
    const k = def.worldSize / def.bladePx / SS;
    return {
      img: c,
      shadow: G.blurSilhouette(c, 7 * SS, 14 * SS),
      shadowPad: 14 * SS,
      pivot: [def.pivot[0] * SS, def.pivot[1] * SS],
      k, r: def.r, type,
    };
  }

  ART.leafTypes = ['maple', 'ginkgo', 'cherry', 'oak'];
  ART.leaves = {};
  ART.initLeaves = function () {
    let seed = 101;
    for (const t of ART.leafTypes) {
      ART.leaves[t] = [];
      PAL[t].forEach((pal) => {
        ART.leaves[t].push(leafSprite(t, pal, seed++ * 7919));
        ART.leaves[t].push(leafSprite(t, pal, seed++ * 7919));
      });
    }
  };

  // ---------- 汎用の影・光 ----------
  ART.initMisc = function () {
    const rand = G.rng(4242);
    // やわらかい楕円影
    {
      const c = G.canvas(64, 64), x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,0.8)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      ART.soft = c;
    }
    // 雲（水たまりに映る）
    ART.clouds = [];
    for (let k = 0; k < 4; k++) {
      const c = G.canvas(360, 200), x = c.getContext('2d');
      for (let i = 0; i < 34; i++) {
        const t = rand();
        const cx = 50 + t * 260;
        const cy = 110 - Math.sin(t * Math.PI) * 40 + (rand() - 0.5) * 30;
        const r = 22 + rand() * 46 * Math.sin(t * Math.PI + 0.3);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(4, r));
        g.addColorStop(0, 'rgba(255,255,255,0.55)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.25)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, 360, 200);
      }
      ART.clouds.push(c);
    }
    // 木もれ日の影
    {
      const s = 768, C = s / 2;
      const c = G.canvas(s, s), x = c.getContext('2d');
      x.fillStyle = '#000';
      const n = G.noise1(rand, 12);
      // 枝ごとの葉のかたまり
      for (let k = 0; k < 40; k++) {
        const a0 = rand() * G.TAU;
        const lim0 = 330 * (0.78 + 0.25 * n((a0 / G.TAU) * 12));
        const rr0 = Math.sqrt(rand()) * lim0;
        const cx = C + Math.cos(a0) * rr0, cy = C + Math.sin(a0) * rr0;
        const cr = 30 + rand() * 50;
        for (let i = 0; i < 70; i++) {
          const a = rand() * G.TAU, rr = Math.sqrt(rand()) * cr;
          const r = 3 + rand() * 7;
          x.beginPath();
          x.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, r, r * (0.45 + rand() * 0.4), rand() * G.TAU, 0, G.TAU);
          x.fill();
        }
      }
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 360; i++) {
        const a = rand() * G.TAU, rr = Math.sqrt(rand()) * 300;
        x.beginPath();
        x.arc(C + Math.cos(a) * rr, C + Math.sin(a) * rr, 2 + rand() * 6, 0, G.TAU);
        x.fill();
      }
      ART.canopy = G.blurSilhouette(c, 4, 10);
    }
    // 水たまりに映る枝
    {
      const s = 512;
      const c = G.canvas(s, s), x = c.getContext('2d');
      x.lineCap = 'round';
      x.strokeStyle = '#1c2218';
      x.fillStyle = '#1c2218';
      const branch = (px, py, ang, len, w, d) => {
        const ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len;
        x.lineWidth = w;
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo((px + ex) / 2 + (rand() - 0.5) * len * 0.2, (py + ey) / 2 + (rand() - 0.5) * len * 0.2, ex, ey);
        x.stroke();
        if (d <= 0 || w < 1) {
          for (let i = 0; i < 7; i++) {
            x.beginPath();
            x.ellipse(ex + (rand() - 0.5) * 30, ey + (rand() - 0.5) * 30, 5 + rand() * 7, 3 + rand() * 4, rand() * G.TAU, 0, G.TAU);
            x.fill();
          }
          return;
        }
        const k = 2 + (rand() < 0.4 ? 1 : 0);
        for (let i = 0; i < k; i++) branch(ex, ey, ang + (rand() - 0.5) * 1.3, len * (0.62 + rand() * 0.18), w * 0.66, d - 1);
      };
      branch(-10, 520, -0.85, 170, 26, 6);
      ART.branches = G.blurSilhouette(c, 2.5, 6, 'rgba(28,34,24,1)');
    }
    // 太陽のきらめき
    {
      const c = G.canvas(160, 160), x = c.getContext('2d');
      const g = x.createRadialGradient(80, 80, 0, 80, 80, 80);
      g.addColorStop(0, 'rgba(255,255,250,1)');
      g.addColorStop(0.08, 'rgba(255,252,235,0.95)');
      g.addColorStop(0.25, 'rgba(255,240,200,0.35)');
      g.addColorStop(1, 'rgba(255,240,200,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 160, 160);
      x.strokeStyle = 'rgba(255,255,245,0.55)';
      x.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4 + 0.3;
        x.lineWidth = i % 2 ? 1.2 : 2;
        x.beginPath();
        x.moveTo(80 - Math.cos(a) * 70, 80 - Math.sin(a) * 70);
        x.lineTo(80 + Math.cos(a) * 70, 80 + Math.sin(a) * 70);
        x.stroke();
      }
      ART.glint = c;
    }
    // 小さなきらめき
    {
      const c = G.canvas(48, 48), x = c.getContext('2d');
      const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.2, 'rgba(255,255,240,0.6)');
      g.addColorStop(1, 'rgba(255,255,240,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 48, 48);
      x.strokeStyle = 'rgba(255,255,255,0.8)';
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(24, 2); x.lineTo(24, 46);
      x.moveTo(2, 24); x.lineTo(46, 24);
      x.stroke();
      ART.spark = c;
    }
    // 小鳥の影
    ART.initGrain(rand);
  };

  // ---------- 地面の細かい粒（繰り返し模様） ----------
  ART.GRAIN_UNITS = 256; // ワールド単位での1タイルの大きさ
  ART.initGrain = function (rand) {
    const s = 1024;
    const c = G.canvas(s, s), x = c.getContext('2d');
    const wrapDraw = (px, py, r, fn) => {
      const xs = [0], ys = [0];
      if (px < r) xs.push(s); if (px > s - r) xs.push(-s);
      if (py < r) ys.push(s); if (py > s - r) ys.push(-s);
      for (const dx of xs) for (const dy of ys) fn(px + dx, py + dy);
    };
    for (let i = 0; i < 20000; i++) {
      const px = rand() * s, py = rand() * s;
      const r = 0.6 + rand() * 1.6;
      const dark = rand() < 0.62;
      x.fillStyle = dark ? `rgba(18,10,4,${0.12 + rand() * 0.25})` : `rgba(${150 + rand() * 40},${125 + rand() * 30},${95 + rand() * 30},${0.04 + rand() * 0.1})`;
      x.fillRect(px, py, r, r);
    }
    const pcols = ['#6a5a48', '#7d6d5a', '#5e5044', '#827767', '#5d5650', '#86705a', '#4e4038'];
    const pebble = (px, py, r, col, rot, ar) => {
      x.save();
      x.translate(px, py);
      x.rotate(rot);
      x.fillStyle = 'rgba(10,6,2,0.35)';
      x.beginPath();
      x.ellipse(r * 0.25, r * 0.3, r, r * ar, 0, 0, G.TAU);
      x.fill();
      const g = x.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
      g.addColorStop(0, G.shade(col, 1.18));
      g.addColorStop(0.7, col);
      g.addColorStop(1, G.shade(col, 0.7));
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(0, 0, r, r * ar, 0, 0, G.TAU);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.16)';
      x.beginPath();
      x.ellipse(-r * 0.35, -r * 0.35 * ar, r * 0.3, r * 0.18, -0.6, 0, G.TAU);
      x.fill();
      x.restore();
    };
    for (let i = 0; i < 900; i++) {
      const px = rand() * s, py = rand() * s, r = 1.4 + rand() * 3.6;
      const col = G.pick(pcols, rand), rot = rand() * G.TAU, ar = 0.6 + rand() * 0.4;
      wrapDraw(px, py, r + 2, (qx, qy) => pebble(qx, qy, r, col, rot, ar));
    }
    for (let i = 0; i < 110; i++) {
      const px = rand() * s, py = rand() * s, r = 5 + rand() * 9;
      const col = G.pick(pcols, rand), rot = rand() * G.TAU, ar = 0.55 + rand() * 0.4;
      wrapDraw(px, py, r + 3, (qx, qy) => pebble(qx, qy, r, col, rot, ar));
    }
    // 細い枯れ草や根のかけら
    x.lineCap = 'round';
    for (let i = 0; i < 140; i++) {
      const px = rand() * s, py = rand() * s, l = 10 + rand() * 26, a = rand() * G.TAU;
      const w = 0.8 + rand() * 1.4;
      const col = rand() < 0.5 ? `rgba(40,26,14,${0.35 + rand() * 0.3})` : `rgba(150,120,80,${0.25 + rand() * 0.3})`;
      wrapDraw(px, py, l + 2, (qx, qy) => {
        x.strokeStyle = col;
        x.lineWidth = w;
        x.beginPath();
        x.moveTo(qx, qy);
        x.quadraticCurveTo(qx + Math.cos(a + 0.4) * l * 0.5, qy + Math.sin(a + 0.4) * l * 0.5, qx + Math.cos(a) * l, qy + Math.sin(a) * l);
        x.stroke();
      });
    }
    ART.grain = c;
  };

  // ---------- 石 ----------
  ART.stoneSprite = function (r, rand, flat) {
    const PX = 3, pad = 4;
    const W = (r * 1.35 + pad) * 2;
    const c = G.canvas(W * PX, W * PX), x = c.getContext('2d');
    x.scale(PX, PX);
    const cx = W / 2, cy = W / 2;
    const n = G.noise1(rand, 9);
    const ex = 1 + (rand() - 0.5) * (flat ? 0.5 : 0.35), rot = rand() * G.TAU;
    const pts = [];
    for (let i = 0; i < 80; i++) {
      const th = (i / 80) * G.TAU;
      const rr = r * (1 + n((i / 80) * 9) * 0.13);
      const lx = Math.cos(th) * rr * ex, ly = Math.sin(th) * rr / ex;
      pts.push([cx + lx * Math.cos(rot) - ly * Math.sin(rot), cy + lx * Math.sin(rot) + ly * Math.cos(rot)]);
    }
    const cols = flat ? ['#8a7f70', '#7b7266', '#958877'] : ['#8e8174', '#a09282', '#7d7266', '#94826e', '#6f655b', '#867868', '#9a8b76'];
    const base = G.pick(cols, rand);
    const path = G.smoothPath2D(pts);
    const g = x.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.1, cx, cy, r * 1.25);
    g.addColorStop(0, G.shade(base, flat ? 1.15 : 1.3));
    g.addColorStop(0.55, base);
    g.addColorStop(1, G.shade(base, flat ? 0.75 : 0.55));
    x.fillStyle = g;
    x.fill(path);
    x.save();
    x.clip(path);
    for (let i = 0; i < r * r * 1.2; i++) {
      const a = rand() * G.TAU, rr = Math.sqrt(rand()) * r * 1.3;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      x.fillStyle = rand() < 0.5 ? `rgba(30,25,20,${0.1 + rand() * 0.2})` : `rgba(240,235,225,${0.08 + rand() * 0.18})`;
      const s = 0.25 + rand() * 0.6;
      x.fillRect(px, py, s, s);
    }
    // ぬれた光沢
    const hg = x.createRadialGradient(cx - r * 0.4, cy - r * 0.45, 0, cx - r * 0.4, cy - r * 0.45, r * 0.6);
    hg.addColorStop(0, 'rgba(255,255,255,0.32)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = hg;
    x.fillRect(0, 0, W, W);
    x.strokeStyle = 'rgba(20,16,12,0.35)';
    x.lineWidth = r * 0.22;
    x.stroke(path);
    x.restore();
    x.strokeStyle = 'rgba(20,16,12,0.4)';
    x.lineWidth = 0.5;
    x.stroke(path);
    return { img: c, size: W };
  };

  // ---------- 花（パンジー） ----------
  ART.pansySprite = function (cols, rand) {
    const S = 160;
    const c = G.canvas(S, S), x = c.getContext('2d');
    x.translate(S / 2, S / 2);
    const petal = (ang, d, len, wid, col, blotch) => {
      x.save();
      x.rotate(ang);
      x.translate(d, 0);
      const g = x.createRadialGradient(-len * 0.6, 0, 2, -len * 0.2, 0, len * 1.1);
      g.addColorStop(0, G.shade(col, 0.75));
      g.addColorStop(0.5, col);
      g.addColorStop(1, G.shade(col, 1.12));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-len * 0.75, 0);
      x.bezierCurveTo(-len * 0.4, -wid * 1.05, len * 0.85, -wid * 1.1, len * 0.95, 0);
      x.bezierCurveTo(len * 0.85, wid * 1.1, -len * 0.4, wid * 1.05, -len * 0.75, 0);
      x.fill();
      x.strokeStyle = G.withAlpha('#ffffff', 0.15);
      x.lineWidth = 1;
      x.stroke();
      if (blotch) {
        const bg = x.createRadialGradient(-len * 0.6, 0, 0, -len * 0.5, 0, len * 0.9);
        bg.addColorStop(0, G.withAlpha(blotch, 0.95));
        bg.addColorStop(0.55, G.withAlpha(blotch, 0.75));
        bg.addColorStop(1, G.withAlpha(blotch, 0));
        x.fillStyle = bg;
        x.beginPath();
        x.ellipse(-len * 0.3, 0, len * 0.62, wid * 0.72, 0, 0, G.TAU);
        x.fill();
        x.strokeStyle = G.withAlpha(blotch, 0.8);
        x.lineWidth = 0.9;
        for (let i = -2; i <= 2; i++) {
          x.beginPath();
          x.moveTo(-len * 0.7, 0);
          x.lineTo(-len * 0.1, i * wid * 0.2);
          x.stroke();
        }
      }
      x.restore();
    };
    const L = 30, W = 25;
    petal(-2.05, 22, L, W, cols.top, null);
    petal(-1.1, 22, L, W, cols.top, null);
    petal(2.85, 20, L * 0.92, W * 0.85, cols.side, cols.blotch);
    petal(0.3, 20, L * 0.92, W * 0.85, cols.side, cols.blotch);
    petal(1.57, 24, L * 1.05, W * 1.05, cols.low, cols.blotch);
    x.fillStyle = '#f6d34a';
    x.beginPath();
    x.ellipse(0, 5, 5, 4, 0, 0, G.TAU);
    x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(0, 2, 2.4, 0, G.TAU);
    x.fill();
    return { img: c, size: 40 };
  };

  // 葉の塊（花壇の葉、クローバー、タンポポ）
  ART.foliageSprite = function (kind, rand, radius) {
    const PX = 3;
    const W = radius * 2 + 30;
    const c = G.canvas(W * PX, W * PX), x = c.getContext('2d');
    x.scale(PX, PX);
    x.translate(W / 2, W / 2);
    if (kind === 'clover') {
      const n = Math.round(radius * radius / 70);
      for (let i = 0; i < n; i++) {
        const a = rand() * G.TAU, rr = Math.sqrt(rand()) * radius * 0.85;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        const s = 6 + rand() * 3.5;
        const rot = rand() * G.TAU;
        x.save();
        x.translate(px, py);
        x.rotate(rot);
        x.strokeStyle = 'rgba(90,120,60,0.7)';
        x.lineWidth = 0.9;
        x.beginPath(); x.moveTo(0, 0); x.lineTo(s * 0.4, s * 1.4); x.stroke();
        for (let k = 0; k < 3; k++) {
          x.save();
          x.rotate((k * G.TAU) / 3);
          const g = x.createRadialGradient(0, -s * 0.5, 0, 0, -s * 0.5, s * 0.75);
          const base = rand() < 0.5 ? '#4f8a35' : '#5b9840';
          g.addColorStop(0, G.shade(base, 1.18));
          g.addColorStop(1, G.shade(base, 0.8));
          x.fillStyle = g;
          // ハート形の小葉
          x.beginPath();
          x.moveTo(0, -0.5);
          x.bezierCurveTo(-s * 0.55, -s * 0.15, -s * 0.75, -s * 0.95, -s * 0.25, -s * 1.02);
          x.quadraticCurveTo(-s * 0.02, -s * 1.02, 0, -s * 0.82);
          x.quadraticCurveTo(s * 0.02, -s * 1.02, s * 0.25, -s * 1.02);
          x.bezierCurveTo(s * 0.75, -s * 0.95, s * 0.55, -s * 0.15, 0, -0.5);
          x.fill();
          x.strokeStyle = 'rgba(220,240,200,0.45)';
          x.lineWidth = 0.7;
          x.beginPath();
          x.moveTo(-s * 0.3, -s * 0.72); x.lineTo(0, -s * 0.5); x.lineTo(s * 0.3, -s * 0.72);
          x.stroke();
          x.restore();
        }
        x.restore();
      }
    } else if (kind === 'dandelion') {
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * G.TAU + rand() * 0.3;
        const L = radius * (0.75 + rand() * 0.3);
        x.save();
        x.rotate(a);
        const g = x.createLinearGradient(0, 0, L, 0);
        g.addColorStop(0, '#3f6b2a');
        g.addColorStop(1, '#5d8f3a');
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(0, 0);
        const teeth = 5;
        for (let k = 0; k <= teeth; k++) {
          const t = k / teeth;
          const w = (3 + 7 * Math.sin(Math.PI * Math.pow(t, 0.8))) * (1 - t * 0.3);
          x.lineTo(t * L - 4, -w * 0.5);
          x.lineTo(t * L + 2, -w * 1.25);
        }
        x.lineTo(L + 4, 0);
        for (let k = teeth; k >= 0; k--) {
          const t = k / teeth;
          const w = (3 + 7 * Math.sin(Math.PI * Math.pow(t, 0.8))) * (1 - t * 0.3);
          x.lineTo(t * L + 2, w * 1.25);
          x.lineTo(t * L - 4, w * 0.5);
        }
        x.closePath();
        x.fill();
        x.strokeStyle = 'rgba(200,220,160,0.5)';
        x.lineWidth = 0.9;
        x.beginPath(); x.moveTo(2, 0); x.lineTo(L, 0); x.stroke();
        x.restore();
      }
    } else if (kind === 'bed') {
      // パンジーの葉
      const n = Math.round(radius * radius / 45);
      for (let i = 0; i < n; i++) {
        const a = rand() * G.TAU, rr = Math.sqrt(rand()) * radius;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.8;
        const L = 10 + rand() * 9, rot = rand() * G.TAU;
        x.save();
        x.translate(px, py);
        x.rotate(rot);
        const base = G.pick(['#355f27', '#3f6e2c', '#2f5422', '#4a7a33'], rand);
        const g = x.createLinearGradient(-L, 0, L, 0);
        g.addColorStop(0, G.shade(base, 0.85));
        g.addColorStop(1, G.shade(base, 1.15));
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(-L * 0.2, 0);
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          const w = L * 0.45 * Math.sin(Math.PI * t) * (1 + 0.08 * Math.sin(t * 40));
          x.lineTo(-L * 0.2 + t * L * 1.2, -w);
        }
        for (let k = 12; k >= 0; k--) {
          const t = k / 12;
          const w = L * 0.45 * Math.sin(Math.PI * t) * (1 + 0.08 * Math.sin(t * 40 + 1));
          x.lineTo(-L * 0.2 + t * L * 1.2, w);
        }
        x.fill();
        x.strokeStyle = 'rgba(190,220,160,0.35)';
        x.lineWidth = 0.6;
        x.beginPath(); x.moveTo(-L * 0.2, 0); x.lineTo(L, 0); x.stroke();
        x.fillStyle = 'rgba(255,255,255,0.12)';
        x.beginPath(); x.ellipse(L * 0.3, -L * 0.12, L * 0.25, L * 0.08, 0, 0, G.TAU); x.fill();
        x.restore();
      }
    }
    return { img: c, size: W };
  };

  // ありの巣の入り口
  ART.antholeSprite = function (rand) {
    const PX = 3, W = 60;
    const c = G.canvas(W * PX, W * PX), x = c.getContext('2d');
    x.scale(PX, PX);
    x.translate(W / 2, W / 2);
    for (let i = 0; i < 420; i++) {
      const a = rand() * G.TAU, rr = 4 + Math.pow(rand(), 0.7) * 22;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      const s = 0.6 + rand() * 1.4;
      const v = 90 + rand() * 70;
      x.fillStyle = `rgba(${v + 30},${v + 10},${v - 20},${0.5 + rand() * 0.5})`;
      x.beginPath();
      x.arc(px, py, s, 0, G.TAU);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.18)';
      x.fillRect(px - s * 0.5, py - s * 0.6, s * 0.5, s * 0.4);
    }
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 6);
    g.addColorStop(0, 'rgba(8,4,2,1)');
    g.addColorStop(0.6, 'rgba(20,12,6,0.9)');
    g.addColorStop(1, 'rgba(20,12,6,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, 6, 0, G.TAU);
    x.fill();
    return { img: c, size: W };
  };

  // 赤いバケツ
  ART.bucketSprite = function () {
    const PX = 3, W = 110;
    const c = G.canvas(W * PX, W * PX), x = c.getContext('2d');
    x.scale(PX, PX);
    x.translate(W / 2, W / 2);
    const R = 40;
    let g = x.createRadialGradient(-12, -12, 4, 0, 0, R);
    g.addColorStop(0, '#f2504a');
    g.addColorStop(0.8, '#d32a26');
    g.addColorStop(1, '#a51a18');
    x.fillStyle = g;
    x.beginPath(); x.arc(0, 0, R, 0, G.TAU); x.fill();
    // 内側（水が少したまっている）
    x.fillStyle = '#a81c1a';
    x.beginPath(); x.arc(0, 0, R - 5, 0, G.TAU); x.fill();
    g = x.createRadialGradient(4, 4, 2, 0, 0, R - 6);
    g.addColorStop(0, '#8a1412');
    g.addColorStop(1, '#5e0c0b');
    x.fillStyle = g;
    x.beginPath(); x.arc(2, 2, R - 9, 0, G.TAU); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.45)';
    x.lineWidth = 2;
    x.beginPath(); x.arc(0, 0, R - 2.5, -2.6, -1.2); x.stroke();
    // 取っ手
    x.strokeStyle = '#2a64c8';
    x.lineWidth = 3;
    x.beginPath(); x.moveTo(-R + 2, 0); x.bezierCurveTo(-R + 10, R + 6, R - 10, R + 6, R - 2, 0); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.4)';
    x.lineWidth = 1;
    x.stroke();
    return { img: c, size: W, R, sh: G.blurSilhouette(c, 18, 30), shPad: 30 };
  };
  // 黄色いスコップ
  ART.shovelSprite = function () {
    const PX = 3, W = 120;
    const c = G.canvas(W * PX, W * PX), x = c.getContext('2d');
    x.scale(PX, PX);
    x.translate(W / 2, W / 2);
    x.rotate(-0.5);
    let g = x.createLinearGradient(-50, -10, 50, 10);
    g.addColorStop(0, '#f6c931');
    g.addColorStop(1, '#e3a81a');
    x.fillStyle = g;
    // 柄
    x.beginPath();
    x.roundRect ? x.roundRect(4, -4, 46, 8, 4) : x.rect(4, -4, 46, 8);
    x.fill();
    x.beginPath();
    x.ellipse(48, 0, 7, 9, 0, 0, G.TAU);
    x.fill();
    x.fillStyle = '#3e2f25';
    x.beginPath(); x.ellipse(48, 0, 3, 4.5, 0, 0, G.TAU); x.fill();
    // さじ部分
    g = x.createRadialGradient(-22, -4, 2, -20, 0, 26);
    g.addColorStop(0, '#ffe066');
    g.addColorStop(1, '#e0a419');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(6, -6);
    x.bezierCurveTo(-10, -17, -44, -16, -48, 0);
    x.bezierCurveTo(-44, 16, -10, 17, 6, 6);
    x.closePath();
    x.fill();
    x.fillStyle = 'rgba(120,80,20,0.25)';
    x.beginPath();
    x.ellipse(-22, 1, 18, 9, 0, 0, G.TAU);
    x.fill();
    x.fillStyle = 'rgba(70,50,35,0.55)';
    x.beginPath();
    x.ellipse(-26, 3, 9, 4, 0.1, 0, G.TAU);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.45)';
    x.beginPath(); x.ellipse(-30, -8, 8, 2, -0.1, 0, G.TAU); x.fill();
    return { img: c, size: W, sh: G.blurSilhouette(c, 12, 24), shPad: 24 };
  };
  // 素焼きの植木鉢（上から）
  ART.potSprite = function () {
    const PX = 3, W = 100;
    const c = G.canvas(W * PX, W * PX), x = c.getContext('2d');
    x.scale(PX, PX);
    x.translate(W / 2, W / 2);
    const R = 38;
    let g = x.createRadialGradient(-14, -14, 4, 0, 0, R);
    g.addColorStop(0, '#e68a5a');
    g.addColorStop(0.75, '#c4653a');
    g.addColorStop(1, '#93452a');
    x.fillStyle = g;
    x.beginPath(); x.arc(0, 0, R, 0, G.TAU); x.fill();
    x.fillStyle = '#a8522f';
    x.beginPath(); x.arc(0, 0, R - 6, 0, G.TAU); x.fill();
    g = x.createRadialGradient(3, 3, 2, 0, 0, R - 8);
    g.addColorStop(0, '#3a2a1e');
    g.addColorStop(1, '#22170f');
    x.fillStyle = g;
    x.beginPath(); x.arc(1.5, 1.5, R - 8, 0, G.TAU); x.fill();
    x.strokeStyle = 'rgba(255,220,190,0.45)';
    x.lineWidth = 1.6;
    x.beginPath(); x.arc(0, 0, R - 2, -2.7, -1.0); x.stroke();
    return { img: c, size: W, R };
  };
})(window.G);
