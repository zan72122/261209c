'use strict';
// ------------------------------------------------------------
//  メイン：入力・カメラ・時間の流れ・描画順
// ------------------------------------------------------------
const cv = document.getElementById('c');
const ctx = cv.getContext('2d', { alpha: false });

(function readParams() {
  const q = new URLSearchParams(location.search);
  const ts = parseFloat(q.get('ts'));
  if (ts > 0 && ts <= 8) G.timeScale = ts;
  const dpr = parseFloat(q.get('dpr'));
  if (dpr > 0) G.dprCap = dpr;
})();

let vignette = null;
function buildVignette() {
  const w = 160, h = Math.max(60, Math.round(160 * G.VH / G.VW));
  vignette = makeCanvas(w, h);
  const g = vignette.getContext('2d');
  const gr = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.25, w / 2, h * 0.5, Math.hypot(w, h) * 0.62);
  gr.addColorStop(0, 'rgba(10,8,30,0)');
  gr.addColorStop(1, 'rgba(10,8,30,0.38)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}

let resizeTimer = 0, lastW = 0, lastH = 0;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  G.dpr = Math.min(window.devicePixelRatio || 1, G.dprCap);
  cv.width = Math.round(w * G.dpr);
  cv.height = Math.round(h * G.dpr);
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  G.S = w >= h ? h / 720 : Math.max(w / 760, h / 1150);
  G.VW = w / G.S;
  G.VH = h / G.S;
  G.oy = Math.max(0, (G.VH - 720) * 0.8);
  if (w !== lastW || h !== lastH || !Scenery.built || Math.abs(Scenery.built.R - Math.min(G.S * G.dpr, 2.2)) > 0.01) {
    Scenery.build();
  }
  lastW = w; lastH = h;
  buildVignette();
}
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); });

// ---------------- 入力 ----------------
const pointers = new Map();
function toDesign(e) { return [e.clientX / G.S, e.clientY / G.S]; }
function onDown(e) {
  e.preventDefault();
  Sound.init();
  const p = toDesign(e);
  pointers.set(e.pointerId, p);
  if (G.firstInput < 0) G.firstInput = G.T;
  Girl.lastInput = G.T;
  if (!Girl.holding) { Girl.holding = true; Girl.holdT = G.T; }
  Girl.ptrY = p[1];
  Girl.kick();
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
}
function onMove(e) {
  if (!pointers.has(e.pointerId)) return;
  e.preventDefault();
  const p = toDesign(e);
  pointers.set(e.pointerId, p);
  Girl.ptrY = p[1];
  Girl.lastInput = G.T;
}
function onUp(e) {
  pointers.delete(e.pointerId);
  if (!pointers.size) Girl.holding = false;
  Girl.lastInput = G.T;
}
cv.addEventListener('pointerdown', onDown, { passive: false });
cv.addEventListener('pointermove', onMove, { passive: false });
cv.addEventListener('pointerup', onUp);
cv.addEventListener('pointercancel', onUp);
document.addEventListener('touchstart', e => { if (e.target === cv) e.preventDefault(); }, { passive: false });
document.addEventListener('touchend', () => Sound.init(), { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------------- 大きな変化 ----------------
function triggerChange(cx, cy) {
  if (G.change) return;
  G.change = { t0: G.T, cx, cy };
  Sound.swell();
  FX.sparkle(cx, cy, 0.5, 26, [255, 230, 190], 220);
}

// ---------------- 更新 ----------------
let lookAhead = 0;
const WALL0 = performance.now();
function update(dt) {
  G.T += dt;
  const T = G.T;
  G.gust = 0.5 + 0.5 * noise1(T * 0.41 + 5.2);
  G.wind = -(34 + 22 * (0.5 + 0.5 * noise1(T * 0.23)) + 46 * G.gust * G.gust);
  // 時間の流れ（太陽はゆっくり沈み、変化のときに山の向こうへ）
  if (G.change) {
    const ct = T - G.change.t0;
    G.N = smooth((ct - 0.2) / 5);
    G.sunY = lerp(262 + Math.min(G.change.t0, 60) * 1.5, 440, smooth(ct / 4.5));
  } else {
    G.N = 0;
    G.sunY = 262 + Math.min(T, 60) * 1.5;
  }
  updatePalette();

  Girl.update(dt);
  // カメラ
  const anchor = G.VW >= G.VH ? 0.34 : 0.3;
  lookAhead += (clamp(Girl.vx * 0.22, 0, 110) - lookAhead) * (1 - Math.exp(-dt * 1.5));
  const targetX = Girl.x - G.VW * anchor + lookAhead;
  const gyv = Road.gy(Girl.x);
  const alt = gyv - Girl.y;
  const targetY = (gyv - Road.BASE) * 0.85 - Math.max(0, alt - 100) * 0.78;
  const ox = G.camX, oyc = G.camY;
  G.camX += (targetX - G.camX) * (1 - Math.exp(-dt * 5));
  G.camY += (targetY - G.camY) * (1 - Math.exp(-dt * 2.6));
  G.camDX = G.camX - ox; G.camDY = G.camY - oyc;
  G.camVX = dt > 0 ? G.camDX / dt : 0;
  Girl.sx = wsx(Girl.x); Girl.sy = wsy(Girl.y);

  Scenery.update(dt);
  Road.update(dt);
  Companions.update(dt);
  FX.update(dt);

  // 60秒以内に必ず大きな変化を見せる
  // （遅い端末でゲーム内時間が遅れても、実時間でも保証する）
  if (!G.change) {
    const wall = (performance.now() - WALL0) / 1000;
    if (T > 44 || wall > 42) Companions.hurry();
    if (T > 54 || wall > 52) triggerChange(Girl.sx, Girl.sy - 80);
  }

  Sound.update({ airspeed: Math.hypot(Girl.vx - G.wind, Girl.vy), speed: Girl.vx, ground: Girl.ground, gust: G.gust });
}

// ---------------- ヒントの手（文字のかわりに） ----------------
function drawHand(g, x, y, s, press) {
  g.save();
  g.translate(x, y + press * 6 * s);
  g.scale(s * (1 - press * 0.06), s * (1 - press * 0.06));
  g.fillStyle = 'rgba(20,16,40,0.25)';
  g.beginPath(); g.ellipse(4, 40, 20, 6, 0, 0, TAU); g.fill();
  g.fillStyle = '#fffaf2';
  g.strokeStyle = 'rgba(90,70,90,0.55)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-4, -26);
  g.quadraticCurveTo(-4, -32, 1, -32);
  g.quadraticCurveTo(6, -32, 6, -26);
  g.lineTo(6, -6);
  g.quadraticCurveTo(9, -11, 13, -8);
  g.quadraticCurveTo(17, -12, 21, -7);
  g.quadraticCurveTo(26, -9, 27, -3);
  g.lineTo(27, 14);
  g.quadraticCurveTo(26, 30, 12, 34);
  g.lineTo(0, 34);
  g.quadraticCurveTo(-10, 30, -16, 16);
  g.lineTo(-22, 4);
  g.quadraticCurveTo(-24, -1, -19, -2);
  g.quadraticCurveTo(-14, -2, -10, 4);
  g.lineTo(-4, 10);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath(); g.moveTo(6, -6); g.lineTo(6, 6); g.moveTo(13, -8); g.lineTo(13, 4); g.moveTo(21, -7); g.lineTo(20, 5); g.stroke();
  g.restore();
}

function drawHint(g) {
  const T = G.T;
  let a = 0;
  if (G.firstInput < 0 && T > 2.2) a = smooth((T - 2.2) / 0.8);
  else if (G.firstInput >= 0 && T - Girl.lastInput > 30) a = smooth((T - Girl.lastInput - 30) / 1) * 0.8;
  if (a <= 0.01) return;
  const cyc = (T * 0.8) % 1;
  const press = cyc < 0.25 ? Math.sin(cyc / 0.25 * Math.PI) : 0;
  const x = Girl.sx + 150, y = Girl.sy - 40;
  g.save();
  g.globalAlpha = a;
  if (cyc > 0.1 && cyc < 0.85) {
    const u = (cyc - 0.1) / 0.75;
    g.strokeStyle = css([255, 250, 235], 0.7 * (1 - u));
    g.lineWidth = 3;
    g.beginPath(); g.arc(x + 1, y - 34, 6 + u * 46, 0, TAU); g.stroke();
  }
  drawHand(g, x, y, 1.25, press);
  g.restore();
}

// ---------------- 描画 ----------------
function render() {
  const R = G.S * G.dpr;
  ctx.setTransform(R, 0, 0, R, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  Scenery.drawSky(ctx);
  Scenery.drawClouds(ctx);
  Scenery.drawMountains(ctx);
  Scenery.drawTown(ctx);
  Scenery.drawSunHaze(ctx);
  Scenery.drawFlocks(ctx);
  Companions.drawFar(ctx);
  Scenery.drawForest(ctx);
  Road.drawFar(ctx);
  Road.drawSurface(ctx);
  Road.drawLampLight(ctx);
  Girl.drawShadow(ctx);
  FX.drawBack(ctx);
  Companions.drawNear(ctx);
  Girl.drawScarf(ctx);
  Girl.draw(ctx);
  FX.drawFront(ctx);
  Road.drawForeground(ctx);
  FX.drawChange(ctx);
  ctx.drawImage(vignette, 0, 0, G.VW, G.VH);
  drawHint(ctx);
}

// ---------------- ループ ----------------
let last = performance.now();
let perfN = 0, perfSum = 0, perfDone = 0;
function frame(now) {
  let raw = (now - last) / 1000;
  last = now;
  if (raw > 0.25) raw = 0.016;
  const dt = Math.min(raw, 1 / 24) * G.timeScale;
  // 重い端末では解像度を少し下げる
  if (perfDone < 2 && G.T > 1.5) {
    perfN++; perfSum += raw;
    if (perfN >= 90) {
      const avg = perfSum / perfN;
      if (avg > 0.028 && G.dpr > 1.05) { G.dprCap = Math.max(1, G.dpr * 0.72); resize(); }
      perfN = 0; perfSum = 0; perfDone++;
    }
  }
  const steps = Math.max(1, Math.ceil(dt / (1 / 30)));
  for (let i = 0; i < steps; i++) update(dt / steps);
  render();
  requestAnimationFrame(frame);
}

resize();
Girl.init();
G.camX = Girl.x - G.VW * 0.34;
G.camY = (Road.gy(Girl.x) - Road.BASE) * 0.85;
Girl.sx = wsx(Girl.x); Girl.sy = wsy(Girl.y);
requestAnimationFrame(frame);

// 動作確認用
window.__c02 = { G, Girl, Companions, triggerChange };
