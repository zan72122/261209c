'use strict';
// ---------- 落ち葉・舞う葉 ----------
const LEAVES = [];
const LEAF_MAX = 260;
const lr = RNG(555);
function newLeaf(X, Y, Z, state) {
  return {
    X, Y, Z, vx: 0, vy: 0, vz: 0, rot: lr() * TAU, rv: (lr() - 0.5) * 6, flip: lr() * TAU, fv: 3 + lr() * 6,
    size: 0.05 + lr() * 0.03, type: lr() < 0.8 ? 0 : 1, tone: lr(), state, seed: lr() * 100, rest: 0,
  };
}
function leavesInit() {
  // ブランコのまわりに落ちている葉（風でまいあがる）
  for (let i = 0; i < 90; i++) {
    const Z = 3.2 + lr() * 5, X = (lr() * 2 - 1) * 2.8;
    if (Math.abs(Z - 5) < 0.4 && Math.abs(X) < 1.0 && lr() < 0.7) continue;
    LEAVES.push(newLeaf(X, 0, Z, 1));
  }
}
function windAt(X, Y, Z, t, W) {
  const n = fbm1(t * 0.6 + X * 0.25 + Z * 0.7);
  const gust = 0.7 + 0.5 * fbm1(t * 0.23 + 3.1);
  return [W * 7.5 * gust * (0.8 + 0.4 * n), W * 2.2 * fbm1(t * 0.9 + Z + X * 0.3) + W * 0.6, W * 1.2 * fbm1(t * 0.5 + X)];
}
function leavesStep(dt, t, W, swingInfo, view) {
  // 木から・画面の外（風上）から飛んでくる
  const spawnRate = 0.4 + 26 * W * W;
  let nAir = 0;
  for (const l of LEAVES) if (l.state === 0) nAir++;
  if (LEAVES.length < LEAF_MAX && lr() < spawnRate * dt) {
    const fromTree = lr() < 0.35;
    let L;
    if (fromTree) {
      const tr = lr() < 0.7 ? TREE_DEFS[4] : TREE_DEFS[2];
      L = newLeaf(tr.X + (lr() - 0.5) * tr.W * 0.7, tr.H * (0.35 + lr() * 0.55), tr.Z + (lr() - 0.5) * 3, 0);
    } else {
      const Z = 1.6 + lr() * 9;
      const xEdge = view.x0 - 30;
      const X = xEdge * Z / F + CAMX;
      L = newLeaf(X, 0.6 + lr() * 4, Z, 0);
      L.vx = 2;
    }
    LEAVES.push(L);
  }
  for (let i = LEAVES.length - 1; i >= 0; i--) {
    const l = LEAVES[i];
    if (l.state === 1) {
      // 地面：強い風やブランコの風でまいあがる
      let kick = 0;
      if (swingInfo) {
        const dX = l.X - swingInfo.footX, dZ = l.Z - SW.Z;
        if (swingInfo.footY < 0.3 && Math.abs(dX) < 0.6 && Math.abs(dZ) < 0.8 && Math.abs(swingInfo.v) > 1.2) kick = 1;
      }
      const wl = W - 0.3;
      if (kick || (wl > 0 && lr() < wl * 0.5 * dt)) {
        l.state = 0;
        l.vy = 1 + lr() * (kick ? 2.5 : 1.5);
        l.vx = kick ? swingInfo.v * (0.5 + lr()) : 1 + lr() * 2;
        l.vz = (lr() - 0.5) * 1.5;
      }
      continue;
    }
    const w = windAt(l.X, l.Y, l.Z, t + l.seed, W);
    const drag = 2.2;
    l.vx += (drag * (w[0] - l.vx)) * dt;
    l.vy += (drag * (w[1] - l.vy) - 3.2) * dt;
    l.vz += (drag * (w[2] - l.vz)) * dt;
    // ひらひら（横すべり）
    const fl = Math.sin(l.flip);
    l.vx += fl * 0.8 * dt * 6; l.vy += Math.abs(fl) * 0.6 * dt * 4;
    l.X += l.vx * dt; l.Y += l.vy * dt; l.Z += l.vz * dt;
    l.rot += l.rv * dt * (0.5 + W); l.flip += l.fv * dt * (0.5 + W * 1.5);
    if (l.Z < 1.2) { l.Z = 1.2; l.vz = Math.abs(l.vz); }
    if (l.Y <= 0) {
      l.Y = 0; l.state = 1; l.vx = l.vy = l.vz = 0;
    }
    const px = (l.X - CAMX) * F / l.Z;
    if (px > view.x1 + 200 || l.Y > 30 || px < view.x0 - 600) {
      LEAVES.splice(i, 1);
    }
  }
  // 地面の葉が多すぎたら古いものから消す
  if (LEAVES.length > LEAF_MAX) {
    for (let i = 0; i < LEAVES.length && LEAVES.length > LEAF_MAX; i++) if (LEAVES[i].state === 1 && (LEAVES[i].Z > 8.5 || Math.abs(LEAVES[i].X) > 3)) { LEAVES.splice(i, 1); i--; }
  }
}
function drawLeaf(g, l, s) {
  const [x, y, k] = P(l.X, l.Y, l.Z);
  const sz = l.size * k;
  if (sz < 0.25) return;
  let col;
  if (l.type === 0) col = mixc(pal('ginkgo', s), pal('ginkgoLt', s), l.tone * 0.7);
  else col = mixc(pal('zelkova', s), hex('#7a5233'), l.tone * 0.5);
  g.save(); g.translate(x, y);
  if (l.state === 1) { g.scale(1, Math.max(0.25, CAMH / l.Z * 1.4)); g.rotate(l.rot); }
  else { g.rotate(l.rot); g.scale(Math.cos(l.flip), 1); }
  const shadeK = l.state === 0 ? 0.25 * (1 - Math.abs(Math.cos(l.flip))) : 0;
  g.fillStyle = css(darken(col, shadeK));
  g.beginPath();
  if (l.type === 0) {
    g.moveTo(0, sz * 0.3); g.lineTo(-sz * 0.55, -sz * 0.45); g.quadraticCurveTo(-sz * 0.2, -sz * 0.75, 0, -sz * 0.6); g.quadraticCurveTo(sz * 0.2, -sz * 0.75, sz * 0.55, -sz * 0.45); g.closePath();
    g.fill();
    g.strokeStyle = css(darken(col, 0.3), 0.8); g.lineWidth = Math.max(0.3, sz * 0.06);
    g.beginPath(); g.moveTo(0, sz * 0.3); g.lineTo(0, sz * 0.75); g.stroke();
  } else {
    g.ellipse(0, 0, sz * 0.25, sz * 0.5, 0, 0, TAU); g.fill();
  }
  g.restore();
}
function drawLeaves(g, s, front) {
  for (const l of LEAVES) {
    if (front ? l.Z > SW.Z - 0.05 : l.Z <= SW.Z - 0.05) continue;
    drawLeaf(g, l, s);
  }
}

// ---------- ハト ----------
const PIGEONS = [];
const pr = RNG(808);
function pigeonsInit() {
  const spots = [[-1.6, 9.2], [-0.8, 9.8], [0.5, 9.0], [1.6, 10.2], [2.4, 9.4]];
  for (const [X, Z] of spots) PIGEONS.push({ X, Z, Y: 0, dir: pr() < 0.5 ? -1 : 1, state: 'walk', t: pr() * 3, vx: 0, vy: 0, vz: 0, ph: pr() * TAU, peck: 0, home: [X, Z], tone: pr(), wing: 0 });
}
function pigeonsScare(strength) {
  for (const p of PIGEONS) {
    if (p.state === 'fly' || p.state === 'away') continue;
    if (pr() < strength) { p.state = 'fly'; p.t = 0; p.vy = 2 + pr(); p.vx = (p.X < 0.5 ? -1 : 1) * (2.5 + pr() * 2); p.dir = Math.sign(p.vx); p.vz = 1 + pr() * 2; }
  }
}
function pigeonsStep(dt) {
  for (const p of PIGEONS) {
    p.t += dt;
    if (p.state === 'walk' || p.state === 'peck') {
      if (p.state === 'walk') {
        p.ph += dt * 7;
        p.X += p.dir * 0.22 * dt * (0.5 + 0.5 * Math.max(0, Math.sin(p.ph)));
        if (p.t > 1.5 + pr() * 4) { p.state = pr() < 0.6 ? 'peck' : 'walk'; p.t = 0; if (pr() < 0.4) p.dir = -p.dir; }
        if (Math.abs(p.X - p.home[0]) > 1.4) p.dir = Math.sign(p.home[0] - p.X);
      } else {
        p.peck = Math.max(0, Math.sin(p.t * 9));
        if (p.t > 0.8 + pr() * 1.5) { p.state = 'walk'; p.t = 0; p.peck = 0; }
      }
    } else if (p.state === 'fly') {
      p.wing += dt * 22;
      p.vy += 1.5 * dt;
      p.X += p.vx * dt; p.Y += p.vy * dt; p.Z += p.vz * dt;
      if (p.Y > 9 || p.t > 6) { p.state = 'away'; p.t = 0; }
    } else if (p.state === 'away') {
      if (p.t > 10 + pr() * 10) {
        p.state = 'land'; p.t = 0;
        p.X = p.home[0] + (pr() < 0.5 ? -6 : 6); p.Y = 5; p.Z = p.home[1] + 2;
        p.dir = Math.sign(p.home[0] - p.X);
      }
    } else if (p.state === 'land') {
      p.wing += dt * (p.Y > 1 ? 6 : 20);
      const tx = p.home[0], tz = p.home[1];
      p.X += (tx - p.X) * dt * 0.8; p.Z += (tz - p.Z) * dt * 0.8; p.Y += (0 - p.Y) * dt * 1.2 - dt * 0.3;
      if (p.Y <= 0.02) { p.Y = 0; p.state = 'walk'; p.t = 0; }
    }
  }
}
function drawPigeon(g, p, s) {
  if (p.state === 'away') return;
  const [x, y, k] = P(p.X, p.Y, p.Z);
  const u = k * 0.01; // 1cm
  const [gx, gy] = P(p.X, 0, p.Z);
  // 足元の影
  g.fillStyle = css(BLACK, 0.18 * (1 - Math.min(1, p.Y / 3)));
  ell(g, gx - s * 8 * u, gy, 12 * u, 2.5 * u); g.fill();
  g.save(); g.translate(x, y); g.scale(p.dir, 1);
  const body = mixc(mixc(hex('#8c939e'), hex('#9aa2ae'), s), hex('#7f858c'), p.tone * 0.5);
  const dark = darken(body, 0.35), lt = lighten(body, 0.2 + 0.15 * s);
  const flying = p.state === 'fly' || p.state === 'land';
  if (!flying) {
    // 足
    g.strokeStyle = css(mixc(hex('#c0707a'), hex('#e0707e'), s)); g.lineWidth = 1.2 * u;
    const st = p.state === 'walk' ? Math.sin(p.ph) * 2.5 * u : 0;
    g.beginPath(); g.moveTo(0, -6 * u); g.lineTo(st, 0); g.moveTo(0, -6 * u); g.lineTo(-st, 0); g.stroke();
  }
  g.rotate(p.peck * 0.6);
  // しっぽ
  g.fillStyle = css(dark);
  g.beginPath(); g.moveTo(-8 * u, -12 * u); g.lineTo(-22 * u, -10 * u); g.lineTo(-21 * u, -7 * u); g.lineTo(-7 * u, -8 * u); g.closePath(); g.fill();
  // 体
  const bg = g.createLinearGradient(0, -20 * u, 0, -4 * u);
  bg.addColorStop(0, css(lt)); bg.addColorStop(1, css(darken(body, 0.1)));
  g.fillStyle = bg; ell(g, 0, -12 * u, 12 * u, 7 * u, -0.1); g.fill();
  // 首（にじ色）
  const bob = p.state === 'walk' ? Math.cos(p.ph) * 2.5 * u : 0;
  g.fillStyle = css(mixc(hex('#5f7a6c'), hex('#4f8f74'), s)); ell(g, 7 * u + bob * 0.5, -17 * u, 5 * u, 5.5 * u, 0.3); g.fill();
  g.fillStyle = css(mixc(hex('#7a6a85'), hex('#9a6aa5'), s), 0.7); ell(g, 8 * u + bob * 0.5, -15 * u, 3.5 * u, 3 * u); g.fill();
  // 頭
  g.fillStyle = css(darken(body, 0.05)); g.beginPath(); g.arc(11 * u + bob, -23 * u, 4.4 * u, 0, TAU); g.fill();
  g.fillStyle = css(hex('#e08a2a')); g.beginPath(); g.arc(12.6 * u + bob, -24 * u, 1.2 * u, 0, TAU); g.fill();
  g.fillStyle = css(hex('#2b2b2b')); g.beginPath(); g.moveTo(15 * u + bob, -24 * u); g.lineTo(19 * u + bob, -23 * u); g.lineTo(15 * u + bob, -22 * u); g.fill();
  g.fillStyle = css(hex('#eeeeee')); g.beginPath(); g.arc(15.3 * u + bob, -24.2 * u, 0.9 * u, 0, TAU); g.fill();
  // つばさ
  if (flying) {
    const wa = Math.sin(p.wing);
    g.fillStyle = css(mixc(body, dark, 0.3));
    g.beginPath(); g.moveTo(-2 * u, -15 * u); g.quadraticCurveTo(-6 * u, -15 * u - wa * 22 * u, -16 * u, -14 * u - wa * 26 * u); g.lineTo(4 * u, -14 * u); g.closePath(); g.fill();
  } else {
    g.fillStyle = css(mixc(body, lt, 0.3)); ell(g, -3 * u, -13 * u, 9 * u, 4.5 * u, -0.1); g.fill();
    g.strokeStyle = css(hex('#2e3033'), 0.8); g.lineWidth = 1.1 * u;
    g.beginPath(); g.moveTo(-6 * u, -15 * u); g.lineTo(-1 * u, -16 * u); g.moveTo(-7 * u, -12 * u); g.lineTo(-2 * u, -13 * u); g.stroke();
  }
  g.restore();
}

// ---------- 雲 ----------
const SKY = { deck: [], cu: [], deckTiles: null, reveal: -1, revealC: [0, 0], reach: null, scud: null };
function cloudsInit(B) {
  const r = RNG(3131);
  // くもり空：雲をすきまなく敷きつめる
  for (let y = -900; y < 230; y += 75) {
    for (let x = -1500; x < 1400; x += 230) {
      const fy = (y + 900) / 1130;
      const sc = lerp(2.4, 0.55, Math.pow(fy, 0.8)) * (0.85 + r() * 0.35);
      SKY.deck.push({ x: x + (r() - 0.5) * 160, y: y + (r() - 0.5) * 40, sc, spr: B.clouds.deck[(r() * B.clouds.deck.length) | 0], a: 1, vx: 0, vy: 0, d: 0 });
    }
  }
  SKY.deck.sort((a, b) => a.y - b.y);
  // 晴れの雲
  const spots = [[-520, -330, 1.15], [-130, -520, 1.5], [520, -420, 1.3], [-760, -90, 0.8], [200, -80, 0.7], [760, -170, 0.9], [-350, 20, 0.5], [880, 30, 0.55]];
  spots.forEach(([x, y, sc], i) => SKY.cu.push({ x, y, sc, spr: B.clouds.cu[i % B.clouds.cu.length], vx: 4 + r() * 4 }));
  // 手のとどきそうな雲
  SKY.reach = { x: 260, y: -120, sc: 0.62, spr: B.clouds.cu[3], a: 0 };
  SKY.scud = { x: 260, y: -110, split: 0, parts: [
    { dx: -48, dy: 6, sc: 0.5, spr: B.clouds.scud[0], dir: -1 },
    { dx: 46, dy: -6, sc: 0.56, spr: B.clouds.scud[1], dir: 1 },
    { dx: 0, dy: 14, sc: 0.42, spr: B.clouds.scud[2], dir: 0.2 },
  ] };
  // くもり空はまとめて焼く
  SKY.deckTiles = bakeLayer(-1700, -1100, 1700, 330, 0.5, (g) => { for (const c of SKY.deck) drawCloud(g, c, 1); });
}
function drawCloud(g, c, a) {
  const w = c.spr.width * c.sc * 0.62, h = c.spr.height * c.sc * 0.62;
  g.globalAlpha = a;
  g.drawImage(c.spr, c.x - w / 2, c.y - h / 2, w, h);
  g.globalAlpha = 1;
}

// ---------- 手のかたちのヒント（文字の代わり） ----------
function drawHintHand(g, x, y, press, alpha, scale) {
  if (alpha <= 0.01) return;
  g.save(); g.globalAlpha = alpha; g.translate(x, y); g.scale(scale, scale);
  // 押しているところの波紋
  if (press > 0) {
    g.strokeStyle = 'rgba(255,255,255,' + (0.7 * press).toFixed(3) + ')'; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, 14 + (1 - press) * 26, 0, TAU); g.stroke();
  }
  g.rotate(-0.35);
  g.translate(-6, 4 + (1 - press) * 6);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  handPath(g, 4, 6); g.fill();
  const gr = g.createLinearGradient(-20, 0, 30, 60);
  gr.addColorStop(0, '#fff7f0'); gr.addColorStop(1, '#f1ddd0');
  g.fillStyle = gr; handPath(g, 0, 0); g.fill();
  g.strokeStyle = 'rgba(140,110,100,0.55)'; g.lineWidth = 2; handPath(g, 0, 0); g.stroke();
  g.restore();
}
function handPath(g, ox, oy) {
  g.beginPath();
  g.moveTo(ox + 0, oy + 0);
  g.quadraticCurveTo(ox + 6, oy - 2, ox + 8, oy + 6);
  g.lineTo(ox + 9, oy + 30);
  g.quadraticCurveTo(ox + 16, oy + 24, ox + 21, oy + 30);
  g.quadraticCurveTo(ox + 28, oy + 27, ox + 31, oy + 34);
  g.quadraticCurveTo(ox + 38, oy + 32, ox + 40, oy + 40);
  g.quadraticCurveTo(ox + 42, oy + 62, ox + 30, oy + 76);
  g.lineTo(ox + 6, oy + 78);
  g.quadraticCurveTo(ox - 6, oy + 66, ox - 14, oy + 50);
  g.quadraticCurveTo(ox - 18, oy + 41, ox - 10, oy + 40);
  g.quadraticCurveTo(ox - 5, oy + 41, ox - 1, oy + 48);
  g.lineTo(ox - 2, oy + 6);
  g.quadraticCurveTo(ox - 2, oy + 0, ox + 0, oy + 0);
  g.closePath();
}
