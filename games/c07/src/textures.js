// 手続き生成テクスチャ（画像ファイルを使わず canvas で描く）
import * as THREE from 'three';

export function makeTextures(renderer, rnd) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cv = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  };
  const tex = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    t.needsUpdate = true;
    return t;
  };
  const wrapDraw = (w, h, x, y, r, fn) => {
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const X = x + ox * w, Y = y + oy * h;
      if (X + r < 0 || X - r > w || Y + r < 0 || Y - r > h) continue;
      fn(X, Y);
    }
  };
  const fade = (c) => c.replace(/[\d.]+\)$/, '0)');
  const blot = (g, w, h, n, rgba, r0, r1) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * (r1 - r0);
      const c = typeof rgba === 'function' ? rgba() : rgba;
      wrapDraw(w, h, x, y, r, (X, Y) => {
        const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
        gr.addColorStop(0, c);
        gr.addColorStop(1, fade(c));
        g.fillStyle = gr;
        g.fillRect(X - r, Y - r, r * 2, r * 2);
      });
    }
  };
  const speck = (g, w, h, n, colorFn, s0, s1) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = colorFn();
      const s = s0 + rnd() * (s1 - s0);
      g.fillRect(rnd() * w, rnd() * h, s, s);
    }
  };
  const T = {};

  // しっくい壁（白基調。頂点カラーで色をつける）
  {
    const [c, g] = cv(256, 256);
    g.fillStyle = '#f7f6f3'; g.fillRect(0, 0, 256, 256);
    blot(g, 256, 256, 34, () => (rnd() < 0.55 ? 'rgba(120,108,92,0.06)' : 'rgba(255,255,255,0.10)'), 12, 48);
    speck(g, 256, 256, 3200, () => (rnd() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.12)'), 1, 2);
    // 下のほうに雨だれのうすいすじ
    for (let i = 0; i < 14; i++) {
      const x = rnd() * 256, w = 2 + rnd() * 5, len = 40 + rnd() * 120;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(90,85,75,0.07)');
      gr.addColorStop(1, 'rgba(90,85,75,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, len);
    }
    T.plaster = tex(c);
  }

  // かわら屋根
  {
    const [c, g] = cv(256, 256);
    const rows = 6, cols = 5, rh = 256 / rows, cw = 256 / cols;
    g.fillStyle = '#5c5c5c'; g.fillRect(0, 0, 256, 256);
    for (let r = 0; r < rows; r++) {
      for (let k = -1; k <= cols; k++) {
        const x0 = (k + (r % 2) * 0.5) * cw, y0 = r * rh;
        const gr = g.createLinearGradient(0, y0, 0, y0 + rh);
        const b = 0.86 + rnd() * 0.14;
        const s = (v) => Math.round(v * b);
        gr.addColorStop(0, `rgb(${s(170)},${s(170)},${s(170)})`);
        gr.addColorStop(0.7, `rgb(${s(238)},${s(238)},${s(238)})`);
        gr.addColorStop(0.9, `rgb(${s(255)},${s(255)},${s(255)})`);
        gr.addColorStop(1, `rgb(${s(120)},${s(120)},${s(120)})`);
        g.fillStyle = gr;
        g.beginPath();
        if (g.roundRect) g.roundRect(x0 + 1.5, y0, cw - 3, rh - 1, [0, 0, 8, 8]);
        else g.rect(x0 + 1.5, y0, cw - 3, rh - 1);
        g.fill();
      }
    }
    speck(g, 256, 256, 2500, () => (rnd() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'), 1, 2);
    T.roof = tex(c);
  }

  // 更地の土
  {
    const [c, g] = cv(512, 512);
    g.fillStyle = '#86684a'; g.fillRect(0, 0, 512, 512);
    blot(g, 512, 512, 70, 'rgba(66,46,28,0.20)', 20, 90);
    blot(g, 512, 512, 50, 'rgba(176,146,108,0.18)', 15, 70);
    speck(g, 512, 512, 12000, () => {
      const v = 80 + rnd() * 90;
      return `rgba(${v + 30},${v + 8},${v - 20},0.35)`;
    }, 1, 2.5);
    // 小石
    for (let i = 0; i < 260; i++) {
      const x = rnd() * 512, y = rnd() * 512, r = 1 + rnd() * 2.2;
      g.fillStyle = 'rgba(40,30,20,0.35)';
      g.beginPath(); g.arc(x + 0.8, y + 0.9, r, 0, Math.PI * 2); g.fill();
      const v = 110 + rnd() * 60;
      g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // タイヤのあと
    for (let k = 0; k < 2; k++) {
      const y = 120 + k * 260;
      for (let j = 0; j < 2; j++) {
        g.fillStyle = 'rgba(60,42,26,0.16)';
        g.fillRect(0, y + j * 34, 512, 12);
      }
    }
    T.dirt = tex(c);
  }

  // 芝生
  {
    const [c, g] = cv(512, 512);
    g.fillStyle = '#5a8f3c'; g.fillRect(0, 0, 512, 512);
    blot(g, 512, 512, 50, () => (rnd() < 0.5 ? 'rgba(40,80,25,0.25)' : 'rgba(150,190,90,0.18)'), 20, 80);
    for (let i = 0; i < 16000; i++) {
      const x = rnd() * 512, y = rnd() * 512;
      const hue = 85 + rnd() * 30, sat = 35 + rnd() * 25, lig = 24 + rnd() * 28;
      g.strokeStyle = `hsl(${hue},${sat}%,${lig}%)`;
      g.lineWidth = 1 + rnd();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2, y - 2 - rnd() * 4); g.stroke();
    }
    T.grass = tex(c);
  }

  // 石だたみ
  {
    const [c, g] = cv(512, 512);
    g.fillStyle = '#6f6a62'; g.fillRect(0, 0, 512, 512);
    const n = 8, s = 512 / n;
    for (let r = 0; r < n; r++) {
      for (let k = -1; k <= n; k++) {
        const x0 = (k + (r % 2) * 0.5) * s + (rnd() - 0.5) * 3, y0 = r * s + (rnd() - 0.5) * 3;
        const l = 58 + rnd() * 16, sat = 6 + rnd() * 10, hue = 25 + rnd() * 20;
        const gr = g.createLinearGradient(x0, y0, x0 + s, y0 + s);
        gr.addColorStop(0, `hsl(${hue},${sat}%,${l + 8}%)`);
        gr.addColorStop(1, `hsl(${hue},${sat}%,${l - 8}%)`);
        g.fillStyle = gr;
        g.beginPath();
        if (g.roundRect) g.roundRect(x0 + 4, y0 + 4, s - 8, s - 8, 12);
        else g.rect(x0 + 4, y0 + 4, s - 8, s - 8);
        g.fill();
      }
    }
    speck(g, 512, 512, 6000, () => (rnd() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.10)'), 1, 2);
    T.pave = tex(c);
  }

  // アスファルト
  {
    const [c, g] = cv(256, 256);
    g.fillStyle = '#55585b'; g.fillRect(0, 0, 256, 256);
    speck(g, 256, 256, 7000, () => {
      const v = 50 + rnd() * 70;
      return `rgba(${v},${v},${v + 3},0.6)`;
    }, 1, 2);
    blot(g, 256, 256, 18, 'rgba(30,30,32,0.15)', 10, 40);
    T.asphalt = tex(c);
  }

  // 鋼矢板（波形の鉄の壁）。v=0.733 あたりが水面
  {
    const W = 256, H = 256;
    const [c, g] = cv(W, H);
    for (let x = 0; x < W; x++) {
      const ph = (x / W) * 4 * Math.PI * 2;
      const b = 0.66 + 0.24 * Math.sin(ph) + 0.08 * Math.sin(ph * 2);
      g.fillStyle = `rgb(${Math.round(104 * b)},${Math.round(112 * b)},${Math.round(112 * b)})`;
      g.fillRect(x, 0, 1, H);
    }
    for (let i = 0; i < 30; i++) {
      const x = rnd() * W, w = 2 + rnd() * 6, len = 30 + rnd() * 150;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(150,78,36,0.40)');
      gr.addColorStop(1, 'rgba(150,78,36,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, len);
    }
    speck(g, W, H, 2500, () => (rnd() < 0.5 ? 'rgba(120,60,30,0.25)' : 'rgba(255,255,255,0.08)'), 1, 2);
    const wl = H * 0.19;
    const gr = g.createLinearGradient(0, wl - 6, 0, H);
    gr.addColorStop(0, 'rgba(30,40,30,0)');
    gr.addColorStop(0.06, 'rgba(28,40,30,0.55)');
    gr.addColorStop(1, 'rgba(20,30,25,0.8)');
    g.fillStyle = gr; g.fillRect(0, wl - 6, W, H - wl + 6);
    speck(g, W, 26, 400, () => 'rgba(230,230,220,0.35)', 1, 2);
    T.sheet = tex(c);
  }

  // コンクリート
  {
    const [c, g] = cv(256, 256);
    g.fillStyle = '#bcb8ae'; g.fillRect(0, 0, 256, 256);
    blot(g, 256, 256, 30, () => (rnd() < 0.5 ? 'rgba(90,85,75,0.10)' : 'rgba(255,255,255,0.12)'), 10, 40);
    speck(g, 256, 256, 4000, () => (rnd() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.10)'), 1, 2);
    T.concrete = tex(c);
  }

  // 本土側の護岸（上が陸、下が海）
  {
    const W = 256, H = 256;
    const [c, g] = cv(W, H);
    g.fillStyle = '#b7b3a8'; g.fillRect(0, 0, W, H);
    blot(g, W, H, 30, 'rgba(90,85,75,0.12)', 10, 40);
    speck(g, W, H, 4000, () => (rnd() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.10)'), 1, 2);
    for (let x = 0; x < W; x += 64) { g.fillStyle = 'rgba(60,55,50,0.35)'; g.fillRect(x, 0, 2, H); }
    const wl = H * 0.14;
    const gr = g.createLinearGradient(0, wl - 4, 0, H);
    gr.addColorStop(0, 'rgba(40,50,40,0)');
    gr.addColorStop(0.05, 'rgba(40,52,40,0.55)');
    gr.addColorStop(1, 'rgba(25,35,30,0.85)');
    g.fillStyle = gr; g.fillRect(0, wl - 4, W, H);
    T.seawall = tex(c);
  }

  // ふわっとした丸（ほこり・けむり・光）
  {
    const [c, g] = cv(64, 64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    T.dot = tex(c);
  }

  // きらきら（十字の光）
  {
    const [c, g] = cv(64, 64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 14);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.moveTo(32, 2); g.lineTo(35, 32); g.lineTo(32, 62); g.lineTo(29, 32); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(2, 32); g.lineTo(32, 29); g.lineTo(62, 32); g.lineTo(32, 35); g.closePath(); g.fill();
    T.star = tex(c);
  }

  // 水面の輪
  {
    const [c, g] = cv(128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 7;
    g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(64, 64, 40, 0, Math.PI * 2); g.stroke();
    T.ring = tex(c);
  }

  for (const k of ['dot', 'star', 'ring']) T[k].wrapS = T[k].wrapT = THREE.ClampToEdgeWrapping;
  return T;
}
