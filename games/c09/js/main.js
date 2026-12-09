'use strict';
// ---------- 全体の流れ ----------
const QS = new URLSearchParams(location.search);
const DBG = {
  S: QS.has('S') ? parseFloat(QS.get('S')) : null,
  amp: QS.has('amp') ? parseFloat(QS.get('amp')) : null,
  th: QS.has('th') ? parseFloat(QS.get('th')) : null,
  freeze: QS.has('freeze'),
  nohint: QS.has('nohint'),
  nodemo: QS.has('nodemo'),
  float: QS.has('float') ? parseFloat(QS.get('float')) : null,
  camw: QS.has('camw') ? parseFloat(QS.get('camw')) : null,
  hq: QS.has('hq'),
};

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let CW = 0, CH = 0, DPR = 1, DPR_CAP = DBG.hq ? 2 : 1.5;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  const w = window.innerWidth, h = window.innerHeight;
  if (!DBG.hq && w * h * DPR * DPR > 2.4e6) DPR = Math.sqrt(2.4e6 / (w * h));
  CW = Math.round(w * DPR); CH = Math.round(h * DPR);
  cv.width = CW; cv.height = CH;
}
window.addEventListener('resize', resize);
resize();

let B = null;
const ST = {
  real: 0, t: 0, S: 0, revealed: false, revealT: -1, revealC: [260, -60],
  W: 0.12, touch: null, charge: 0, lastInput: -100, everTouched: false,
  kick: 0, kickC: 0, floatRaw: 0, floatOn: false, slow: 1,
  demo: null, demoDone: false,
  cam: { x: -60, y: 200, w: 640 }, view: null,
  blinkT: 2, blinkDur: 0,
  dust: [], chirpT: 4,
  stepN: 0, steps: { n: 0, f: 0 }, lastSign: 0, creakHigh: false,
  floatMin: 58 * DEG,
};
window.__game = { ST, SW, GIRL };

// ---------- カメラ ----------
function camUpdate(dt) {
  const A = Math.max(swingAmp(SW.th, SW.om), SW.walk ? Math.abs(SW.th) : 0);
  const a = smooth(0, 70 * DEG, A);
  const piv = P(0, FRAME.top - 0.02, SW.Z);
  const seat = chainPt(SW.Z, SW.th, SW.chainL);
  const restY = piv[1] + SW.chainL * 140;
  let w = DBG.camw || lerp(440, 660, a);
  const f = GIRL.float;
  w *= 1 - 0.24 * f;
  const aspect = CW / CH;
  let h = w / aspect;
  let fx = lerp(0.3, 0.62, a), fy = lerp(0.2, 0.45, a);
  if (h > 820) { h = 820; w = h * aspect; fx = 0.9; }
  if (h < 330 && !DBG.camw) { h = 330; w = h * aspect; }
  let cx = piv[0] + (seat[0] - piv[0]) * fx + 12;
  let cy = lerp(212, 175, a) + (seat[1] - restY) * fy;
  // いちばん高いところでは、手と雲のほうへ
  if (f > 0) { cx = lerp(cx, seat[0] - 20, f * 0.7); cy = lerp(cy, seat[1] - 70, f * 0.7); }
  if (aspect < 1) cy -= (h - w) * 0.22;
  cy = Math.min(cy, 590 - h / 2);
  if (DBG.camw) { cx = seat[0]; cy = seat[1] - 40; }
  const kp = 1 - Math.exp(-dt * 5), kz = 1 - Math.exp(-dt * (f > 0.1 ? 4 : 2.2));
  ST.cam.x += (cx - ST.cam.x) * kp; ST.cam.y += (cy - ST.cam.y) * kp; ST.cam.w += (w - ST.cam.w) * kz;
}
function camApply(g) {
  const sc = CW / ST.cam.w;
  g.setTransform(sc, 0, 0, sc, CW / 2 - ST.cam.x * sc, CH / 2 - ST.cam.y * sc);
  const hh = CH / sc;
  ST.view = { x0: ST.cam.x - ST.cam.w / 2, x1: ST.cam.x + ST.cam.w / 2, y0: ST.cam.y - hh / 2, y1: ST.cam.y + hh / 2, sc };
}
function w2s(x, y) { const v = ST.view; return [(x - v.x0) * v.sc, (y - v.y0) * v.sc]; }
function s2w(x, y) { const v = ST.view; return [x / v.sc + v.x0, y / v.sc + v.y0]; }

// ---------- 入力 ----------
function minDim() { return Math.min(CW, CH); }
function onDown(e) {
  e.preventDefault();
  audioInit();
  if (ST.touch && !ST.touch.demo) return;
  if (ST.touch && ST.touch.demo) {
    // お手本の途中なら、そっと手をはなして交代
    SW.walk = false;
    SW.At = Math.max(SW.At, swingAmp(SW.th, SW.om));
    ST.touch = null;
  }
  ST.demo = null;
  ST.everTouched = true;
  ST.lastInput = ST.real;
  beginTouch(e.clientX * DPR, e.clientY * DPR, e.pointerId, 0);
}
function beginTouch(x, y, id, demo) {
  const A = swingAmp(SW.th, SW.om);
  const mode = A < 14 * DEG ? 'walk' : 'pump';
  ST.touch = { id, x0: x, y0: y, x, y, t0: ST.real, mode, demo, maxBack: 0 };
  if (mode === 'walk') {
    SW.walk = true; SW.walkTarget = SW.th;
    ST.steps.baseX = null;
  }
}
function onMove(e) {
  if (!ST.touch || ST.touch.id !== e.pointerId) return;
  e.preventDefault();
  ST.touch.x = e.clientX * DPR; ST.touch.y = e.clientY * DPR;
  ST.lastInput = ST.real;
}
function onUp(e) {
  if (!ST.touch || ST.touch.id !== e.pointerId) return;
  e.preventDefault();
  endTouch();
}
function touchCharge() {
  const T = ST.touch;
  const md = minDim();
  const dx = (T.x0 - T.x) / (md * 0.34);
  const back = clamp(dx, 0, 1);
  const fwd = clamp(-dx, 0, 1) * 0.35;
  const dist = clamp(Math.hypot(T.x - T.x0, T.y - T.y0) / (md * 0.4), 0, 1) * 0.3;
  const hold = clamp((ST.real - T.t0) / 1.6, 0, 1) * 0.5;
  T.maxBack = Math.max(T.maxBack, back);
  const c = Math.max(back, T.maxBack * 0.85, fwd, dist, hold);
  return T.demo ? c * T.demo : c;
}
function endTouch() {
  const T = ST.touch;
  const c = clamp(ST.charge, 0, 1);
  ST.touch = null;
  const assist = 1 + clamp((ST.real - 30) / 18, 0, 1) * 0.8;
  if (T.mode === 'walk') {
    SW.walk = false;
    const Al = Math.min(SW.AMAX, (14 + 30 * c) * DEG * (0.9 + 0.1 * assist));
    SW.At = Math.max(SW.At, Al);
    const need = 2 * (Math.cos(SW.th) - Math.cos(Al));
    SW.om = need > 0 ? SW.w0 * Math.sqrt(need) * (SW.th <= 0.02 ? 1 : 0.4) : 0;
    // けりだし：砂ぼこり
    if (c > 0.15) puffDust(c);
  } else {
    const A = swingAmp(SW.th, SW.om);
    SW.At = Math.min(SW.AMAX, Math.max(SW.At, A) + (3 + 12 * c) * DEG * assist);
  }
  if (T.demo && T.demo < 1) SW.At = Math.min(SW.At, 26 * DEG);
  ST.kick = 1; ST.kickC = Math.max(0.3, c);
  ST.W = Math.min(1, ST.W + 0.05 + 0.12 * c);
  ST.charge = 0;
  sndWhoosh(c);
}
cv.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', onUp, { passive: false });
window.addEventListener('pointercancel', onUp, { passive: false });
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---------- お手本（さわらないとき、手のかたちが動かしてみせる） ----------
const HINT = { t: 0, on: false, x: 0, y: 0, a: 0, press: 0 };
function hintCycle(dt, active, drive) {
  if (!active) { HINT.a = Math.max(0, HINT.a - dt * 3); HINT.t = 0; return; }
  const per = 2.6;
  // 前へ動いている最中は、うしろへ戻ってくるのを待ってから押す
  if ((HINT.t % per) / per < 0.05 && SW.om > 0.25 && !(ST.touch && ST.touch.demo)) { HINT.a = Math.max(0, HINT.a - dt * 3); return; }
  HINT.t += dt;
  const p = (HINT.t % per) / per;
  const seat = chainPt(SW.Z, SW.th, SW.chainL);
  const [sx, sy] = w2s(seat[0] + 6, seat[1] - 40);
  const md = minDim();
  const drag = md * 0.3;
  let x = sx, press = 0, a = 1;
  if (p < 0.12) { press = p / 0.12; a = p / 0.12; }
  else if (p < 0.62) { press = 1; x = sx - drag * smooth(0.12, 0.62, p); }
  else if (p < 0.75) { press = 1 - (p - 0.62) / 0.13; x = sx - drag; a = 1 - (p - 0.62) / 0.13; }
  else { a = 0; }
  if (drive > 0) {
    // 実際にブランコを動かしてみせる（drive<1 のときは小さく）
    if (p < 0.62 && press >= 1 && !ST.touch) beginTouch(sx, sy, 'demo', drive);
    if (ST.touch && ST.touch.demo) { ST.touch.x = x; ST.touch.y = sy; ST.touch.x0 = ST.touch.x0 || sx; if (p >= 0.62) endTouch(); }
  }
  // 手は、引くあいだはゆっくり女の子についていく
  if (p >= 0.12 && p < 0.62 && HINT.anchor) x = HINT.anchor + (x - sx);
  if (p < 0.12) HINT.anchor = sx;
  HINT.x = x; HINT.y = sy; HINT.press = press; HINT.a = a * 0.85;
}

// ---------- 砂ぼこり ----------
function puffDust(c) {
  const seat = chainPt(SW.Z, SW.th, SW.chainL);
  const [gx, gy] = P(SW.th * 2.0 * 0.8, 0, SW.Z);
  for (let i = 0; i < 10 + c * 14; i++) {
    ST.dust.push({ x: seat[0] + 30 + (Math.random() - 0.5) * 40, y: gy - 2, r: 4 + Math.random() * 6, vx: 30 + Math.random() * 70 * c, vy: -10 - Math.random() * 30, a: 0.35, life: 0 });
  }
  for (const l of LEAVES) {
    if (l.state === 1 && Math.abs(l.Z - SW.Z) < 1 && Math.abs(l.X - SW.th * 2) < 1.2) { l.state = 0; l.vx = 2 + Math.random() * 3 * c; l.vy = 1 + Math.random() * 2; }
  }
  void gx;
}

// ---------- ひらいた空 ----------
function startReveal(hand) {
  ST.revealed = true; ST.revealT = 0; ST.revealC = hand.slice();
  sndFloat(true);
  setTimeout(() => sndFlap(14), 700);
  setTimeout(() => pigeonsScare(1), 650);
  ST.W = 1;
  // 葉がいっせいに
  for (let i = 0; i < 70; i++) {
    const tr = i % 3 === 0 ? TREE_DEFS[2] : TREE_DEFS[4];
    const L = newLeaf(tr.X + (lr() - 0.5) * tr.W, tr.H * (0.3 + lr() * 0.6), tr.Z + (lr() - 0.5) * 3, 0);
    LEAVES.push(L);
  }
  for (let i = 0; i < 40; i++) {
    const Z = 1.8 + lr() * 7, X = (ST.view.x0 - 20 - lr() * 200) * Z / F + CAMX;
    const L = newLeaf(X, 0.5 + lr() * 4, Z, 0); L.vx = 4; LEAVES.push(L);
  }
  for (const l of LEAVES) if (l.state === 1 && lr() < 0.6) { l.state = 0; l.vy = 1 + lr() * 2; l.vx = 2 + lr() * 2; }
}

// 前のいちばん高いところでの手の位置（世界座標）
function reachHandWorld(A) {
  const piv = P(0, FRAME.top - 0.02, SW.Z);
  const wAng = -1.05;
  const shL = [-12, SEAT_Y - 7 - 15 - 38];
  const rl = wAng + A;
  const hl = [shL[0] + Math.cos(rl) * 44, shL[1] + Math.sin(rl) * 44];
  const c = Math.cos(A), s = Math.sin(A);
  return [piv[0] + hl[0] * c + hl[1] * s, piv[1] - hl[0] * s + hl[1] * c];
}

// ---------- 1コマ ----------
let lastNow = 0, started = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (!B) return;
  let dtR = Math.min(0.05, (now - lastNow) / 1000 || 0.016);
  lastNow = now;
  if (DBG.freeze) dtR = 0.0001;
  ST.real += dtR;
  perfT = ST.real;
  // 重いときは解像度を少し下げる
  ST.ftAvg = ST.ftAvg === undefined ? dtR : ST.ftAvg * 0.95 + dtR * 0.05;
  if (ST.real > 3 && ST.ftAvg > 0.03 && DPR_CAP > 1 && !DBG.freeze && !DBG.hq) { DPR_CAP = Math.max(1, DPR_CAP - 0.25); resize(); ST.ftAvg = 0.016; }
  // スローモーション（いちばん高いところ）
  const slowTarget = 1 - ST.floatRaw * (ST.revealed && ST.revealT > 4 ? 0.5 : 0.72);
  ST.slow += (slowTarget - ST.slow) * Math.min(1, dtR * 8);
  const dt = dtR * ST.slow;
  ST.t += dt;
  update(dt, dtR);
  render();
}

function update(dt, dtR) {
  // お手本
  const idle = ST.real - ST.lastInput;
  const Anow = swingAmp(SW.th, SW.om);
  const realTouch = ST.touch && !ST.touch.demo;
  const wantDemo = !DBG.nodemo && !ST.revealed && !realTouch && ST.real > 16 && idle > 10;
  if (wantDemo && !ST.demo) { ST.demo = { t: 0 }; HINT.t = 0; }
  if (ST.revealed && ST.demo && !(ST.touch && ST.touch.demo)) ST.demo = null;
  const hintOn = !DBG.nohint && !realTouch && !ST.demo && ((!ST.everTouched && ST.real > 2.2) || (idle > 7 && Anow < 30 * DEG));
  hintCycle(dtR, hintOn || !!ST.demo, ST.demo ? 1 : (hintOn ? 0.4 : 0));

  // 指でためる
  if (ST.touch) {
    ST.charge = touchCharge();
    if (ST.touch.mode === 'walk') SW.walkTarget = -ST.charge * 24 * DEG;
  }
  // ブランコ
  const assist = 1 + clamp((ST.real - 30) / 18, 0, 1) * 0.8;
  ST.floatMin = lerp(58, 46, clamp((ST.real - 30) / 20, 0, 1)) * DEG;
  if (DBG.amp !== null && !ST._ampSet) { ST._ampSet = true; SW.At = DBG.amp * DEG; SW.th = DBG.th !== null ? DBG.th * DEG : DBG.amp * DEG * 0.999; SW.om = 0; }
  swingStep(dt, ST.W, assist);
  const A = swingAmp(SW.th, SW.om);

  // 風：漕ぐほど強く
  const Wt = 0.1 + 0.6 * smooth(0, 75 * DEG, Math.max(A, SW.At)) + (ST.revealed ? 0.08 : 0) + 0.06 * fbm1(ST.t * 0.2);
  ST.W += (Wt - ST.W) * Math.min(1, dt * (Wt > ST.W ? 1.2 : 0.35));

  // くさりの音（向きが変わるとき）
  const sgn = Math.sign(SW.om);
  if (sgn !== 0 && sgn !== ST.lastSign && A > 8 * DEG && !SW.walk) { sndCreak(sgn < 0, clamp(A / (50 * DEG), 0.3, 1.4)); }
  if (sgn !== 0) ST.lastSign = sgn;

  // ---- 女の子のポーズ ----
  const G = GIRL;
  const p = SW.om / (SW.w0 * Math.max(A, 0.12));
  let legT, leanT, focusT = 0;
  ST.kick = Math.max(0, ST.kick - dt * 1.3);
  if (ST.touch && ST.touch.mode === 'pump') { legT = -0.9; leanT = -0.32; focusT = 1; }
  else if (ST.touch && ST.touch.mode === 'walk') { legT = 0; leanT = -0.2 - ST.charge * 0.15; focusT = 1; }
  else if (ST.kick > 0.05) { legT = ST.kick * ST.kickC * 1.4; leanT = 0.5 * ST.kick * ST.kickC; }
  else if (A > 5 * DEG) {
    const inten = clamp(A / (25 * DEG), 0, 1) * (SW.At > A + 2 * DEG ? 1 : 0.75);
    legT = clamp(p * 1.5, -1, 1) * inten; leanT = legT * 0.38 - 0.06;
  } else {
    legT = 0.18 * Math.sin(ST.t * 2.2) + 0.1 * Math.sin(ST.t * 1.3 + 1);
    leanT = -0.1 + 0.03 * Math.sin(ST.t * 0.8);
  }
  legT = clamp(legT, -1, 1);
  leanT += 0.018 * Math.sin(ST.real * 1.7);
  const kp = Math.min(1, dt * 7);
  G.legExt += (legT - G.legExt) * kp; G.lean += (leanT - G.lean) * kp;
  G.focus += (focusT - G.focus) * Math.min(1, dt * 6);
  // いちばん高いところで、ふわっ
  const fr = (A >= ST.floatMin && SW.th > 0 && !SW.walk) ? smooth(0.8, 0.97, SW.th / A) : 0;
  ST.floatRaw = DBG.float !== null ? DBG.float : fr;
  G.float += (ST.floatRaw - G.float) * Math.min(1, dt * 6);
  G.reach += ((ST.floatRaw > 0.3 ? 1 : 0) - G.reach) * Math.min(1, dt * 5);
  G.reachAng = -1.05 + SW.th;
  G.look = 0.35 * G.float - (A < 5 * DEG ? 0.12 * Math.sin(ST.t * 0.37) : 0);
  const mouthT = Math.max(clamp((A - 22 * DEG) / (25 * DEG), 0, 1), G.float, ST.kick * 0.6);
  G.mouth += (mouthT - G.mouth) * Math.min(1, dt * 4);
  G.happy += ((G.float > 0.55 ? 1 : 0) - G.happy) * Math.min(1, dt * 8);
  ST.blinkT -= dt;
  if (ST.blinkT < 0) { ST.blinkDur = 0.13; ST.blinkT = 2.5 + Math.random() * 3; }
  ST.blinkDur -= dt; G.blink = ST.blinkDur > 0 ? 1 : 0;
  // 足で地面をあるく（引いているとき）
  const walkT = SW.walk ? 1 : 0;
  G.walk += (walkT - G.walk) * Math.min(1, dt * (walkT ? 6 : 10));
  if (G.walk > 0.01) walkFeet(dt);

  // ふわっの始まり
  if (ST.floatRaw > 0.5 && !ST.floatOn) {
    ST.floatOn = true;
    if (!ST.revealed) {
      // 晴れる前：雲に手がとどきそうになり、雲がひらく
      setTimeout(() => { if (!ST.revealed) startReveal(reachHandWorld(swingAmp(SW.th, SW.om))); }, 120);
    } else sndFloat(false);
  }
  if (ST.floatRaw < 0.2) ST.floatOn = false;

  // 空
  if (ST.revealed) ST.revealT += dtR;
  ST.S = DBG.S !== null ? DBG.S : (ST.revealed ? smooth(0.2, 3.2, ST.revealT) : 0);

  // 髪
  const J = girlJoints();
  ST.J = J;
  const toW = localToWorldFn();
  const an = [toW(...headToLocal(J, -16.5, -4)), toW(...headToLocal(J, -14, -9))];
  hairStep(an, dt, ST.W);

  // 葉
  const seatY = FRAME.top - Math.cos(SW.th) * SW.chainL;
  const footY = seatY - 0.45;
  const footX = Math.sin(SW.th) * SW.chainL + 0.35 * Math.cos(SW.th);
  leavesStep(dt, ST.t, ST.W, { footX, footY, v: SW.om * SW.chainL }, ST.view || { x0: -400, x1: 400 });
  pigeonsStep(dt);
  if (!ST.revealed && ST.W > 0.75 && Math.random() < dt * 0.1) { pigeonsScare(0.5); sndFlap(6); }
  // ほこり
  for (let i = ST.dust.length - 1; i >= 0; i--) {
    const d = ST.dust[i]; d.life += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 8 * dt; d.vx *= 0.97; d.r += 12 * dt;
    d.a = 0.35 * (1 - d.life / 1.4);
    if (d.life > 1.4) ST.dust.splice(i, 1);
  }
  // 雲
  for (const c of SKY.cu) { c.x += c.vx * dt * (0.5 + ST.W); if (c.x > 1300) c.x = -1400; }
  const rh = reachHandWorld(Math.max(A, SW.At, 50 * DEG));
  const tx = rh[0] + 58, ty = rh[1] - 62;
  const sc = SKY.scud, rc = SKY.reach;
  if (!sc.init) { sc.init = true; sc.x = tx - 10; sc.y = ty + 22; }
  if (!ST.revealed) { const kk = Math.min(1, dt * 0.8); sc.x += (tx - 10 - sc.x) * kk; sc.y += (ty + 22 - sc.y) * kk; rc.x = tx + 20; rc.y = ty - 30; }
  else { sc.split += dt; rc.x += (tx + 18 + Math.sin(ST.t * 0.13) * 30 - rc.x) * dt * 0.3; rc.y += (ty - 25 - rc.y) * dt * 0.3; }
  // 鳥の声
  ST.chirpT -= dtR;
  if (ST.chirpT < 0) { ST.chirpT = 5 + Math.random() * 9; if (ST.revealed || Math.random() < 0.5) sndChirp(); }

  audioUpdate(ST.W, SW.om * SW.chainL, ST.charge, !!ST.touch);
  camUpdate(dtR);
}

// 引いているときの足：地面を後ろへ歩く
function walkFeet(dt) {
  const G = GIRL;
  const toL = worldToLocalFn();
  const hipX = Math.sin(SW.th) * (SW.chainL - 0.05);
  const st = ST.steps;
  if (st.baseX == null) { st.n = hipX + 0.22; st.f = hipX + 0.08; st.liftN = 0; st.liftF = 0; st.next = 'n'; }
  st.baseX = hipX;
  const reach = 0.16;
  if (st.n - hipX > reach + 0.06 && st.next === 'n') { st.n = hipX + 0.02; st.liftN = 1; st.next = 'f'; sndStep(); }
  if (st.f - hipX > reach + 0.06 && st.next === 'f') { st.f = hipX + 0.02; st.liftF = 1; st.next = 'n'; sndStep(); }
  st.liftN = Math.max(0, st.liftN - dt * 5); st.liftF = Math.max(0, st.liftF - dt * 5);
  const pN = P(st.n, 0.06 + st.liftN * 0.06, SW.Z - 0.08), pF = P(st.f, 0.06 + st.liftF * 0.06, SW.Z + 0.08);
  G.footN = toL(pN[0], pN[1]); G.footF = toL(pF[0], pF[1]);
}
function localToWorldFn() {
  const piv = P(0, FRAME.top - 0.02, SW.Z), c = Math.cos(SW.th), s = Math.sin(SW.th);
  return (x, y) => [piv[0] + x * c + y * s, piv[1] - x * s + y * c];
}
function worldToLocalFn() {
  const piv = P(0, FRAME.top - 0.02, SW.Z), c = Math.cos(SW.th), s = Math.sin(SW.th);
  return (x, y) => { const dx = x - piv[0], dy = y - piv[1]; return [dx * c - dy * s, dx * s + dy * c]; };
}
function worldTo3D(x, y) { return [x / 140 + CAMX, CAMH + (HZ - y) / 140, SW.Z]; }

// ---------- 描く ----------
const PROF = QS.has('prof') ? {} : null;
let profT = 0;
function pm(name) { if (!PROF) return; const n = performance.now(); if (name) PROF[name] = (PROF[name] || 0) + (n - profT); profT = n; }
window.__prof = () => PROF;
function render() {
  const g = ctx;
  pm();
  const S = ST.S;
  g.setTransform(1, 0, 0, 1, 0, 0);
  camApply(g);
  const v = ST.view;
  // 空（画面座標で）
  g.setTransform(1, 0, 0, 1, 0, 0);
  const hz = w2s(0, HZ + 6)[1];
  const top = Math.min(0, hz - CH);
  const sky = g.createLinearGradient(0, top, 0, hz);
  sky.addColorStop(0, palc('skyTop', S)); sky.addColorStop(0.6, palc('skyMid', S)); sky.addColorStop(1, palc('skyHz', S));
  g.fillStyle = sky; g.fillRect(0, 0, CW, CH);
  // 太陽のひかり（画面の右上の外に太陽）
  if (S > 0) {
    const sg = g.createRadialGradient(CW * 1.02, -CH * 0.12, 0, CW * 1.02, -CH * 0.12, Math.max(CW, CH) * 0.95);
    sg.addColorStop(0, 'rgba(255,250,225,' + (0.95 * S).toFixed(3) + ')');
    sg.addColorStop(0.25, 'rgba(255,240,200,' + (0.45 * S).toFixed(3) + ')');
    sg.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sg; g.fillRect(0, 0, CW, CH);
  }
  pm('skybg');
  camApply(g);
  drawSky(g, S); pm('sky');
  // 遠景・木・奥・地面
  layer(g, B.far, S, v); pm('far');
  for (const t of B.trees) drawTree(g, t, S);
  pm('trees');
  layer(g, B.ground, S, v); pm('ground');
  layer(g, B.back, S, v); pm('back');
  for (const p of PIGEONS) drawPigeon(g, p, S);
  pm('pigeons');
  drawLeaves(g, S, false); pm('leavesB');
  drawDynamicShadows(g, S); pm('shadows');
  // ブランコ
  const L = lightDirWorld(S);
  drawFrameBack(g, S, L);
  drawEmptySwing(g, S); pm('frameback');
  drawGirlSwing(g, S, L); pm('girl');
  drawFrameFront(g, S, L);
  // ほこり・手前の葉
  for (const d of ST.dust) { g.fillStyle = css(mixc(hex('#b4a690'), hex('#e2c9a0'), S), d.a); g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill(); }
  drawLeaves(g, S, true);
  // 光の重ね（画面座標）
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (ST.revealed && ST.revealT < 9) drawRays(g, S);
  if (S > 0) {
    g.globalCompositeOperation = 'soft-light';
    const wg = g.createLinearGradient(CW, 0, 0, CH);
    wg.addColorStop(0, 'rgba(255,214,150,' + (0.5 * S).toFixed(3) + ')'); wg.addColorStop(1, 'rgba(255,214,150,0)');
    g.fillStyle = wg; g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'source-over';
  }
  if (S < 1) { g.fillStyle = 'rgba(120,128,140,' + (0.1 * (1 - S)).toFixed(3) + ')'; g.fillRect(0, 0, CW, CH); }
  const vg = g.createRadialGradient(CW / 2, CH * 0.45, Math.min(CW, CH) * 0.45, CW / 2, CH * 0.5, Math.max(CW, CH) * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,15,30,' + (0.22 - 0.06 * S).toFixed(3) + ')');
  g.fillStyle = vg; g.fillRect(0, 0, CW, CH);
  // 指のところのやわらかい光
  if (ST.touch && !ST.touch.demo) {
    const r = minDim() * (0.05 + 0.07 * ST.charge);
    const tg = g.createRadialGradient(ST.touch.x, ST.touch.y, 0, ST.touch.x, ST.touch.y, r);
    tg.addColorStop(0, 'rgba(255,255,255,0.35)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = tg; g.beginPath(); g.arc(ST.touch.x, ST.touch.y, r, 0, TAU); g.fill();
  }
  pm('fg');
  drawHintHand(g, HINT.x, HINT.y, HINT.press, HINT.a, minDim() / 520);
  pm('hint');
}
function layer(g, pair, S, v) {
  if (S < 1) drawTiles(g, pair[0], v);
  if (S > 0) { g.globalAlpha = S; drawTiles(g, pair[1], v); g.globalAlpha = 1; }
}
function lightDirWorld(S) {
  const sx = 0.75, sy = -0.66;
  const x = lerp(0.15, sx, S), y = lerp(-1, sy, S), l = Math.hypot(x, y);
  return [x / l, y / l];
}
function drawTree(g, t, S) {
  const v = ST.view, sp = t.spr[0];
  if (sp.x > v.x1 || sp.x + sp.w < v.x0) return;
  const flex = t.d.kind === 'ginkgo' ? 1 : 0.7;
  const sway = -(ST.W * 0.05 + 0.006) * flex * (0.65 + 0.35 * Math.sin(ST.t * (0.9 + t.d.seed * 0.03) + t.d.seed)) * (0.8 + 0.2 * fbm1(ST.t * 1.7 + t.d.seed));
  g.save();
  g.translate(t.bx, t.by); g.transform(1, 0, sway, 1, 0, 0); g.translate(-t.bx, -t.by);
  if (S < 1) g.drawImage(t.spr[0].c, sp.x, sp.y, sp.w, sp.h);
  if (S > 0) { g.globalAlpha = S; g.drawImage(t.spr[1].c, sp.x, sp.y, sp.w, sp.h); g.globalAlpha = 1; }
  g.restore();
}
function drawSky(g, S) {
  // 晴れの雲
  if (S > 0) for (const c of SKY.cu) drawCloud(g, c, S);
  if (S > 0) drawCloud(g, SKY.reach, S);
  // くもり空
  const sc = SKY.scud;
  if (!ST.revealed) {
    const off = Math.min(900, ST.t * 1.6);
    g.save(); g.translate(off, 0);
    drawTiles(g, SKY.deckTiles, { x0: ST.view.x0 - off, x1: ST.view.x1 - off, y0: ST.view.y0, y1: ST.view.y1 });
    g.restore();
    for (const q of sc.parts) drawCloud(g, { x: sc.x + q.dx, y: sc.y + q.dy, sc: q.sc, spr: q.spr }, 1);
  } else if (ST.revealT < 6) {
    const T = ST.revealT, C = ST.revealC;
    const off = Math.min(900, (ST.t - ST.revealT) * 1.6);
    g.save(); g.translate(off, 0);
    for (const c of SKY.deck) {
      const dx = c.x + off - C[0], dy = c.y - C[1], d = Math.hypot(dx, dy) || 1;
      const delay = d / 1100;
      const tt = Math.max(0, T - delay);
      if (tt > 2.2) continue;
      const push = Math.pow(tt, 1.4) * (220 + d * 0.25);
      const a = 1 - smooth(0.1, 2.0, tt);
      const ox = c.x, oy = c.y;
      c.x = ox + dx / d * push; c.y = oy + dy / d * push * 0.6;
      if (c.x > ST.view.x0 - off - 400 && c.x < ST.view.x1 - off + 400) drawCloud(g, c, a);
      c.x = ox; c.y = oy;
    }
    g.restore();
    // 手のとどきそうな雲が、左右に分かれる
    if (sc.split < 2.6) {
      const sp = Math.pow(sc.split, 1.25) * 140, a = 1 - smooth(0.4, 2.5, sc.split);
      for (const q of sc.parts) drawCloud(g, { x: sc.x + q.dx + q.dir * sp, y: sc.y + q.dy - sp * 0.15, sc: q.sc, spr: q.spr }, a);
    }
    // 雲のすきまから日がさす
    const gk = smooth(0.05, 0.7, T) * (1 - smooth(1.6, 4.5, T));
    if (gk > 0) {
      const C2 = [sc.x, sc.y - 10], R = 160 + T * 60;
      const gg = g.createRadialGradient(C2[0], C2[1], 0, C2[0], C2[1], R);
      gg.addColorStop(0, 'rgba(255,252,235,' + (0.85 * gk).toFixed(3) + ')');
      gg.addColorStop(0.35, 'rgba(255,244,210,' + (0.35 * gk).toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(255,244,210,0)');
      g.fillStyle = gg; g.beginPath(); g.arc(C2[0], C2[1], R, 0, TAU); g.fill();
    }
  }
}
function drawRays(g, S) {
  const T = ST.revealT;
  const k = smooth(0, 0.8, T) * (1 - smooth(2.5, 7, T));
  if (k <= 0) return;
  const [cx, cy] = w2s(ST.revealC[0], ST.revealC[1]);
  const hz = w2s(0, HZ)[1];
  const sx = CW * 1.05, sy = -CH * 0.15;
  const ang = Math.atan2(cy - sy, cx - sx);
  const len = Math.hypot(cx - sx, hz - sy) * 1.1;
  g.save();
  g.beginPath(); g.rect(0, 0, CW, Math.max(0, hz)); g.clip();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const a = ang + (i - 2.5) * 0.07 + Math.sin(T * 0.5 + i * 1.7) * 0.012;
    const w = 0.022 + (i % 3) * 0.012;
    const gr = g.createLinearGradient(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
    gr.addColorStop(0, 'rgba(255,240,200,0)'); gr.addColorStop(0.35, 'rgba(255,238,190,' + (0.1 * k).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,238,190,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a - w) * len, sy + Math.sin(a - w) * len); g.lineTo(sx + Math.cos(a + w) * len, sy + Math.sin(a + w) * len); g.closePath(); g.fill();
  }
  g.restore();
}
// 女の子とブランコ
function drawGirlSwing(g, S, L) {
  const th = SW.th, J = ST.J;
  const toW = localToWorldFn();
  const Ll = rot(L[0], L[1], th);
  const pivF = P(0, FRAME.top - 0.02, SW.Z + 0.21), pivN = P(0, FRAME.top - 0.02, SW.Z - 0.21);
  const endF = chainPt(SW.Z + 0.21, th, SW.chainL), endN = chainPt(SW.Z - 0.21, th, SW.chainL);
  const hF = toW(J.gripF[0], J.gripF[1]), hN = toW(J.gripN[0], J.gripN[1]);
  // 奥のくさり
  drawChain(g, pivF[0], pivF[1], hF[0], hF[1], pivF[2], S, true);
  drawChain(g, hF[0], hF[1], endF[0], endF[1], endF[2], S, true);
  drawSeat(g, SW.Z, th, S, false);
  // 体
  const piv = P(0, FRAME.top - 0.02, SW.Z);
  const toL = worldToLocalFn();
  const hairL = GIRL.hair ? GIRL.hair.map((pts) => pts.map((p) => toL(p.x, p.y))) : [null, null];
  g.save();
  g.translate(piv[0], piv[1]); g.rotate(-th);
  drawGirlBody(g, J, S, Ll, hairL);
  g.restore();
  // 手前のくさり
  if (GIRL.reach > 0.5) drawChain(g, pivN[0], pivN[1], endN[0], endN[1], pivN[2], S, false);
  else { drawChain(g, pivN[0], pivN[1], hN[0], hN[1], pivN[2], S, false); drawChain(g, hN[0], hN[1], endN[0], endN[1], endN[2], S, false); }
  g.save();
  g.translate(piv[0], piv[1]); g.rotate(-th);
  drawGirlNearArm(g, J, S, Ll);
  g.restore();
}
function drawEmptySwing(g, S) {
  const th = SW.th2;
  const pf = P(0, FRAME.top - 0.02, SW.Z2 + 0.21), pn = P(0, FRAME.top - 0.02, SW.Z2 - 0.21);
  const ef = chainPt(SW.Z2 + 0.21, th, SW.chainL), en = chainPt(SW.Z2 - 0.21, th, SW.chainL);
  drawChain(g, pf[0], pf[1], ef[0], ef[1], pf[2], S, true);
  drawSeat(g, SW.Z2, th, S, true);
  drawChain(g, pn[0], pn[1], en[0], en[1], pn[2], S, false);
}
// 地面に落ちる影（晴れ）と、真下の暗がり（くもり）
function drawDynamicShadows(g, S) {
  const J = ST.J; if (!J) return;
  const toW = localToWorldFn();
  const pts3 = (lp) => { const w = toW(lp[0], lp[1]); return worldTo3D(w[0], w[1]); };
  // くもり：真下のぼんやりした暗がり
  const hip3 = pts3(J.hip);
  {
    const [x, y, k] = P(hip3[0], 0, SW.Z);
    const hgt = hip3[1];
    const a = 0.32 * clamp(1.2 - hgt / 2, 0.1, 1) * (1 - S * 0.6);
    const rr = (0.35 + hgt * 0.25) * k;
    const gg = g.createRadialGradient(x, y, 0, x, y, rr);
    gg.addColorStop(0, 'rgba(40,30,25,' + a.toFixed(3) + ')'); gg.addColorStop(1, 'rgba(40,30,25,0)');
    g.save(); g.translate(x, y); g.scale(1, 0.16); g.translate(-x, -y); g.fillStyle = gg; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.restore();
  }
  if (S <= 0.01) return;
  // 影の線分を集める（世界座標）
  const segs = [];
  const add = (A, B, wm) => {
    const a = shadowPt(A[0], A[1], A[2]), b = shadowPt(B[0], B[1], B[2]);
    const pa = P(a[0], 0, a[2]), pb = P(b[0], 0, b[2]);
    segs.push([pa[0], pa[1], pb[0], pb[1], wm * (pa[2] + pb[2]) * 0.5 * 0.75, CAMH / ((a[2] + b[2]) * 0.5) * 1.3]);
  };
  for (const [Zc, th] of [[SW.Z, SW.th], [SW.Z2, SW.th2]]) {
    for (const dz of [-0.21, 0.21]) {
      add([0, FRAME.top - 0.02, Zc + dz], [Math.sin(th) * SW.chainL, FRAME.top - 0.02 - Math.cos(th) * SW.chainL, Zc + dz], 0.016);
    }
    const c = [Math.sin(th) * SW.chainL, FRAME.top - 0.04 - Math.cos(th) * SW.chainL, Zc];
    add([c[0], c[1], Zc - 0.2], [c[0], c[1], Zc + 0.2], 0.2);
  }
  const head = pts3(J.head), sh3 = pts3(J.sh);
  add(hip3, sh3, 0.3);
  add(sh3, head, 0.2);
  add(head, [head[0] + 0.02, head[1] + 0.06, head[2]], 0.24);
  for (const leg of [J.legN, J.legF]) { add(pts3(leg.hip), pts3(leg.knee), 0.13); add(pts3(leg.knee), pts3(leg.ankle), 0.1); }
  for (const arm of [J.armN, J.armF]) { add(pts3(arm.sh), pts3(arm.elbow), 0.09); add(pts3(arm.elbow), pts3(arm.wrist), 0.08); }
  // 画面上の範囲
  const v = ST.view;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const q of segs) { x0 = Math.min(x0, q[0] - q[4], q[2] - q[4]); x1 = Math.max(x1, q[0] + q[4], q[2] + q[4]); y0 = Math.min(y0, q[1] - q[4], q[3] - q[4]); y1 = Math.max(y1, q[1] + q[4], q[3] + q[4]); }
  const sx0 = Math.max(0, Math.floor((x0 - v.x0) * v.sc)), sy0 = Math.max(0, Math.floor((y0 - v.y0) * v.sc));
  const sx1 = Math.min(CW, Math.ceil((x1 - v.x0) * v.sc)), sy1 = Math.min(CH, Math.ceil((y1 - v.y0) * v.sc));
  const sw = sx1 - sx0, shh = sy1 - sy0;
  if (sw <= 0 || shh <= 0) return;
  if (SHC.width < sw || SHC.height < shh) { SHC.width = Math.max(SHC.width, sw); SHC.height = Math.max(SHC.height, shh); }
  shg.setTransform(1, 0, 0, 1, 0, 0);
  shg.clearRect(0, 0, sw, shh);
  shg.setTransform(v.sc, 0, 0, v.sc, -v.x0 * v.sc - sx0, -v.y0 * v.sc - sy0);
  shg.strokeStyle = '#000'; shg.lineCap = 'round';
  for (const q of segs) {
    // 地面に寝た影：縦は少しつぶれる
    const hz = Math.min(1, Math.abs(q[2] - q[0]) / (Math.hypot(q[2] - q[0], q[3] - q[1]) + 1e-3));
    shg.lineWidth = Math.max(0.6, q[4] * lerp(1, Math.max(0.3, q[5]), hz));
    shg.beginPath(); shg.moveTo(q[0], q[1]); shg.lineTo(q[2], q[3]); shg.stroke();
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 0.3 * S;
  g.globalCompositeOperation = 'source-over';
  g.drawImage(SHC, 0, 0, sw, shh, sx0, sy0, sw, shh);
  g.restore();
}
const SHC = makeCanvas(64, 64), shg = SHC.getContext('2d');

// ---------- はじめ ----------
function boot() {
  // 焼くあいだも空は見せておく
  ctx.fillStyle = '#b9bec4'; ctx.fillRect(0, 0, CW, CH);
  setTimeout(() => {
    B = bakeAll();
    cloudsInit(B);
    leavesInit();
    pigeonsInit();
    ST.cam.y = 212;
    camApply(ctx);
    lastNow = performance.now();
    requestAnimationFrame(frame);
  }, 30);
}
boot();
