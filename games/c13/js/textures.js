'use strict';
/* 手続き生成テクスチャ：フローリング（ラグ込み）・壁紙・布 */
(function () {
  const C = window.C13;
  const R = C.R;
  const T = (C.Tex = {});

  T.FX0 = -2.0;
  T.FX1 = 5.4;
  T.FZ0 = 0.2;
  T.FZ1 = 3.25;
  T.TPM = 256;

  T.build = function () {
    T.floor = buildFloor();
    T.wall = buildWallNoise();
  };

  function buildFloor() {
    const tpm = T.TPM;
    const W = Math.ceil((T.FX1 - T.FX0) * tpm);
    const H = Math.ceil((T.FZ1 - T.FZ0) * tpm);
    const cv = C.canvas(W, H);
    const g = cv.getContext('2d');
    const rnd = C.mulberry(1313);
    const U = (x) => (x - T.FX0) * tpm;
    const Vv = (z) => (z - T.FZ0) * tpm;

    // 板（奥行き方向に伸びる）
    const pw = 0.125 * tpm;
    const cols = Math.ceil(W / pw) + 1;
    for (let i = 0; i < cols; i++) {
      const x0 = i * pw;
      let v = -rnd() * 1.4 * tpm;
      while (v < H) {
        const len = (0.9 + rnd() * 1.0) * tpm;
        const k = 0.86 + rnd() * 0.26;
        const hueShift = rnd() * 16 - 8;
        const base = [172 * k + hueShift, 124 * k + hueShift * 0.6, 82 * k];
        g.fillStyle = C.col(base);
        g.fillRect(x0, v, pw, len);
        // 板の中の明暗
        const lg = g.createLinearGradient(x0, 0, x0 + pw, 0);
        lg.addColorStop(0, 'rgba(60,30,10,0.10)');
        lg.addColorStop(0.3 + rnd() * 0.3, 'rgba(255,235,200,0.06)');
        lg.addColorStop(1, 'rgba(60,30,10,0.12)');
        g.fillStyle = lg;
        g.fillRect(x0, v, pw, len);
        // 木目
        const lines = 14 + Math.floor(rnd() * 10);
        for (let j = 0; j < lines; j++) {
          const gx = x0 + rnd() * pw;
          const amp = 1 + rnd() * 4;
          const fr = 0.004 + rnd() * 0.01;
          const ph = rnd() * 6.28;
          g.strokeStyle = `rgba(${70 + rnd() * 30},${38 + rnd() * 20},${16},${0.06 + rnd() * 0.16})`;
          g.lineWidth = 0.5 + rnd() * 1.4;
          g.beginPath();
          for (let s = 0; s <= len; s += 12) {
            const xx = gx + Math.sin(ph + s * fr) * amp + Math.sin(s * fr * 3.1) * amp * 0.25;
            const cx = C.clamp(xx, x0 + 1, x0 + pw - 1);
            if (s === 0) g.moveTo(cx, v + s);
            else g.lineTo(cx, v + s);
          }
          g.stroke();
        }
        // 節
        if (rnd() < 0.25) {
          const kx = x0 + pw * (0.25 + rnd() * 0.5),
            ky = v + len * rnd();
          const rg = g.createRadialGradient(kx, ky, 0, kx, ky, 6);
          rg.addColorStop(0, 'rgba(70,35,12,0.55)');
          rg.addColorStop(1, 'rgba(70,35,12,0)');
          g.fillStyle = rg;
          g.beginPath();
          g.ellipse(kx, ky, 4, 9, 0, 0, Math.PI * 2);
          g.fill();
        }
        // 継ぎ目
        g.fillStyle = 'rgba(45,25,12,0.55)';
        g.fillRect(x0, v, pw, 1.2);
        v += len;
      }
      g.fillStyle = 'rgba(40,22,10,0.6)';
      g.fillRect(x0, 0, 1.3, H);
      g.fillStyle = 'rgba(255,235,200,0.08)';
      g.fillRect(x0 + 1.3, 0, 1, H);
    }

    // 家具の下の暗がり（環境遮蔽）
    const ao = (x0, z0, x1, z1, a, blur) => {
      g.save();
      g.filter = 'none';
      const bx = U(x0),
        by = Vv(z0),
        bw = U(x1) - bx,
        bh = Vv(z1) - by;
      for (let i = 0; i < 6; i++) {
        const e = blur * (i / 5);
        g.fillStyle = `rgba(20,10,5,${a / 6})`;
        g.fillRect(bx - e, by - e, bw + e * 2, bh + e * 2);
      }
      g.restore();
    };
    ao(R.sofa.x0, R.sofa.z0 + 0.02, R.sofa.x1, R.wallZ, 0.85, 26);
    ao(T.FX0, R.wallZ - 0.06, T.FX1, R.wallZ + 0.1, 0.4, 16);
    ao(T.FX0, T.FZ0, R.leftX + 0.02, T.FZ1, 0.5, 14);
    ao(R.rightX - 0.02, T.FZ0, T.FX1, T.FZ1, 0.5, 14);
    // テーブル脚
    const tb = R.table;
    [
      [tb.x0 + 0.05, tb.z0 + 0.05],
      [tb.x1 - 0.05, tb.z0 + 0.05],
      [tb.x0 + 0.05, tb.z1 - 0.05],
      [tb.x1 - 0.05, tb.z1 - 0.05],
    ].forEach(([x, z]) => {
      const rg = g.createRadialGradient(U(x), Vv(z), 0, U(x), Vv(z), 18);
      rg.addColorStop(0, 'rgba(20,10,5,0.35)');
      rg.addColorStop(1, 'rgba(20,10,5,0)');
      g.fillStyle = rg;
      g.fillRect(U(x) - 20, Vv(z) - 20, 40, 40);
    });
    {
      const bx = U(tb.x0),
        by = Vv(tb.z0),
        bw = U(tb.x1) - bx,
        bh = Vv(tb.z1) - by;
      const rg = g.createRadialGradient(bx + bw / 2, by + bh / 2, 10, bx + bw / 2, by + bh / 2, bw * 0.7);
      rg.addColorStop(0, 'rgba(20,10,5,0.12)');
      rg.addColorStop(1, 'rgba(20,10,5,0)');
      g.fillStyle = rg;
      g.fillRect(bx - bw * 0.3, by - bh * 0.5, bw * 1.6, bh * 2);
    }

    // ラグ（ほのかな織り柄）
    drawRug(g, U, Vv, rnd);
    return cv;
  }

  function drawRug(g, U, Vv, rnd) {
    const rg = R.rug;
    const x0 = U(rg.x0),
      x1 = U(rg.x1),
      y0 = Vv(rg.z0),
      y1 = Vv(rg.z1);
    const w = x1 - x0,
      h = y1 - y0;
    // 影（厚み）
    g.fillStyle = 'rgba(30,15,5,0.35)';
    g.fillRect(x0 - 3, y0 - 2, w + 6, h + 4);
    g.fillStyle = '#e4dccb';
    g.fillRect(x0, y0, w, h);
    // ふち
    const b = 0.055 * T.TPM;
    g.fillStyle = '#b86c4e';
    g.fillRect(x0 + b * 0.5, y0 + b * 0.5, w - b, b * 0.55);
    g.fillRect(x0 + b * 0.5, y1 - b * 1.05, w - b, b * 0.55);
    g.fillRect(x0 + b * 0.5, y0 + b * 0.5, b * 0.55, h - b);
    g.fillRect(x1 - b * 1.05, y0 + b * 0.5, b * 0.55, h - b);
    g.fillStyle = '#3f4b63';
    const b2 = b * 1.35;
    g.fillRect(x0 + b2, y0 + b2, w - b2 * 2, 3);
    g.fillRect(x0 + b2, y1 - b2 - 3, w - b2 * 2, 3);
    g.fillRect(x0 + b2, y0 + b2, 3, h - b2 * 2);
    g.fillRect(x1 - b2 - 3, y0 + b2, 3, h - b2 * 2);
    // 中のひし形
    g.save();
    g.beginPath();
    g.rect(x0 + b2 + 6, y0 + b2 + 6, w - (b2 + 6) * 2, h - (b2 + 6) * 2);
    g.clip();
    const step = 0.14 * T.TPM;
    for (let yy = y0; yy < y1 + step; yy += step) {
      for (let xx = x0; xx < x1 + step; xx += step) {
        const cx = xx + ((Math.round((yy - y0) / step) % 2) * step) / 2;
        g.strokeStyle = 'rgba(176,140,98,0.55)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx, yy - step * 0.42);
        g.lineTo(cx + step * 0.3, yy);
        g.lineTo(cx, yy + step * 0.42);
        g.lineTo(cx - step * 0.3, yy);
        g.closePath();
        g.stroke();
        g.fillStyle = 'rgba(184,108,78,0.45)';
        g.beginPath();
        g.arc(cx, yy, 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    // 毛足のざらつき
    const img = g.getImageData(x0 | 0, y0 | 0, w | 0, h | 0);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 26;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    g.putImageData(img, x0 | 0, y0 | 0);
    // 房
    g.strokeStyle = 'rgba(236,228,212,0.95)';
    g.lineWidth = 1.6;
    for (let xx = x0 + 3; xx < x1 - 2; xx += 4.5) {
      const l1 = 0.03 * T.TPM + rnd() * 6;
      g.beginPath();
      g.moveTo(xx, y0);
      g.lineTo(xx + (rnd() - 0.5) * 4, y0 - l1);
      g.stroke();
      g.beginPath();
      g.moveTo(xx, y1);
      g.lineTo(xx + (rnd() - 0.5) * 4, y1 + l1);
      g.stroke();
    }
  }

  function buildWallNoise() {
    const cv = C.canvas(256, 256);
    const g = cv.getContext('2d');
    const rnd = C.mulberry(99);
    g.fillStyle = '#ebe6dc';
    g.fillRect(0, 0, 256, 256);
    const img = g.getImageData(0, 0, 256, 256);
    const d = img.data;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        const n = (rnd() - 0.5) * 10 + Math.sin(x * 0.7) * 1.5;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n - 1;
      }
    }
    g.putImageData(img, 0, 0);
    return cv;
  }
})();
