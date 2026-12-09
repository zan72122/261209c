'use strict';
/* ---------- ゲーム本体 ---------- */

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });

const ROUNDS = [
  { need: 6, birds: 7, size: 0.42, sp: ['sparrow', 'sparrow', 'sparrow', 'tit', 'sparrow', 'sparrow', 'sparrow'] },
  { need: 8, birds: 11, size: 0.70, sp: ['longtail', 'longtail', 'whiteeye', 'longtail', 'tit', 'whiteeye', 'longtail', 'longtail', 'tit', 'whiteeye', 'longtail'] },
  { need: 9, birds: 17, size: 1.0, sp: ['sparrow', 'tit', 'whiteeye', 'longtail', 'bulbul', 'sparrow', 'longtail', 'whiteeye', 'tit', 'sparrow', 'longtail', 'bulbul', 'whiteeye', 'sparrow', 'longtail', 'tit', 'sparrow'] },
];
const MIX = ['sparrow', 'sparrow', 'tit', 'whiteeye', 'longtail', 'longtail', 'bulbul'];
function roundDef(r) {
  if (r < ROUNDS.length) return ROUNDS[r];
  return { need: 8, birds: 18, size: 1.0, sp: null };
}
function roundStartSize(r) { return r === 0 ? 0.1 : roundDef(r - 1).size; }

const G = {
  t: 0, state: 'build', round: 0, delivered: 0, queued: 0,
  items: [], carpet: [], storm: [], parts: [], birds: [], nestBirds: [], ripples: [],
  carpetCv: null, carpetG: null, carpetDirty: true,
  drags: new Map(),
  lastDeliver: 0, lastActivity: 0, userDelivered: 0, delivTotal: 0,
  ct: 0, climaxStep: 0,
  hint: null, hintNext: 2.6,
  treeShake: 0, treeCool: 0, fallTimer: 1, supplyTimer: 4,
  helperCount: 0,
  ambientCall: 3,
};
let ITEM_ID = 1;

function persp(y) { return lerp(0.8, 1.12, clamp((y - L.groundY) / (H - L.groundY), 0, 1)); }
function groundSq(kind) { return kind === 'acorn' || kind === 'cone' ? 0.92 : 0.58; }
function behindTrunk(x, y) { return Math.abs(x - L.tx) < 92 * S && y < L.gb + 14 * S; }
function randGroundPos(minY) {
  for (let i = 0; i < 40; i++) {
    const y = lerp(minY || L.itemTop, L.itemBot, Math.pow(Math.random(), 0.9));
    const x = rand(26 * S, W - 26 * S);
    if (Math.abs(x - L.tx) < 140 * S && y < L.gb + 36 * S) continue;
    return { x: x, y: y };
  }
  return { x: rand(30 * S, W * 0.3), y: L.itemBot - 10 * S };
}

/* ---------- アイテム ---------- */
function itemSize(kind) {
  if (kind === 'leaf') return rand(21, 26) * S;
  if (kind === 'acorn') return rand(12, 14) * S;
  if (kind === 'twig') return rand(48, 58) * S;
  return rand(20, 23) * S;
}
function newItem(kind, spr, x, y) {
  spr = spr || (kind === 'leaf' ? randomLeafSprite() : kind === 'acorn' ? pick(SPR.acorns) : kind === 'twig' ? pick(SPR.twigs) : pick(SPR.cones));
  const it = {
    id: ITEM_ID++, kind: kind, spr: spr, x: x, y: y, floorY: y, tx: x, ty: y,
    rot: 0, sq: groundSq(kind), fl: 1, state: 'ground', vx: 0, vy: 0, vr: 0,
    lift: 0, ph: rand(TAU), phs: rand(2.2, 4), swayA: rand(30, 60) * S, term: rand(48, 80) * S,
    inT: 0, reserved: null, pk: 1, abs: null, ambient: false, wob: 0, pid: null,
  };
  it.size = itemSize(kind);
  it.k = it.size / spr.R;
  if (kind === 'acorn' || kind === 'cone') it.rot = (chance(0.5) ? 1 : -1) * (Math.PI / 2 + rand(-0.45, 0.45));
  else it.rot = rand(TAU);
  return it;
}

function startFall(it, vx, vy, floorY) {
  it.state = 'fall';
  it.vx = vx || 0; it.vy = vy || 0;
  it.vr = it.kind === 'leaf' ? rand(-1, 1) : rand(-6, 6);
  it.floorY = floorY !== undefined ? floorY : clamp(it.y + rand(10, 60) * S, L.itemTop, L.itemBot);
  if (it.y > it.floorY) it.floorY = clamp(it.y, L.itemTop, L.itemBot);
  it.bounces = 0;
}

function updateItem(it, dt) {
  if (it.state === 'ground') {
    it.sq = approach(it.sq, groundSq(it.kind), 10, dt);
    it.fl = approach(it.fl, 1, 10, dt);
    it.lift = approach(it.lift, 0, 10, dt);
    if (it.kind === 'leaf' && WIND.gust > 0.5 && chance(dt * 0.15 * WIND.gust)) {
      // 風でふわっと
      startFall(it, WIND.dir * rand(40, 90) * S, -rand(80, 160) * S, clamp(it.y + rand(-10, 20) * S, L.itemTop, L.itemBot));
    }
    return;
  }
  if (it.state === 'drag') {
    it.x = approach(it.x, it.tx, 26, dt);
    it.y = approach(it.y, it.ty, 26, dt);
    it.lift = approach(it.lift, 1, 12, dt);
    it.sq = approach(it.sq, 1, 10, dt);
    const vx = (it.tx - it.x);
    if (it.kind === 'leaf') it.rot = angLerp(it.rot, it.rot0 + clamp(vx / (60 * S), -0.6, 0.6), dt * 8);
    it.fl = approach(it.fl, 0.85 + 0.15 * Math.sin(G.t * 5 + it.ph), 6, dt);
    // 巣への吸い寄せ
    const g = nestGeom();
    const nx = g.x, ny = g.y + g.depth * 0.3;
    const R = Math.max(g.rx * 1.25, 95 * S);
    const d = dist(it.x, it.y, nx, ny);
    if (d < R * 2.2) {
      const pull = (1 - d / (R * 2.2)) * 3.5 * dt;
      it.x += (nx - it.x) * pull; it.y += (ny - it.y) * pull;
    }
    if (d < R * 0.9) { it.inT += dt; if (it.inT > 0.22) { endDrag(it.pid, true); } }
    else it.inT = 0;
    return;
  }
  if (it.state === 'fall') {
    if (it.kind === 'leaf') {
      it.vy = approach(it.vy, it.term, 2.2, dt);
      it.ph += it.phs * dt;
      const sway = Math.sin(it.ph) * it.swayA;
      it.x += (sway + WIND.v * 26 * S * WIND.dir + it.vx) * dt;
      it.vx = approach(it.vx, 0, 1.2, dt);
      it.y += it.vy * dt * (0.7 + 0.6 * Math.abs(Math.sin(it.ph)));
      it.rot += (Math.cos(it.ph) * 1.1 + it.vr) * dt;
      it.fl = Math.cos(it.ph * 0.5 + it.id);
      it.sq = approach(it.sq, 1, 6, dt);
      if (it.x < 10 * S) it.vx += 60 * S * dt; else if (it.x > W - 10 * S) it.vx -= 60 * S * dt;
      if (it.y >= it.floorY) {
        it.y = it.floorY; it.state = 'ground'; it.fl = 1;
        if (it.ambient) { addCarpet(it.spr, it.x, it.y, it.rot, it.size, true); it.dead = true; }
        else AUDIO.softLand(it.x / W);
      }
    } else {
      it.vy += 1700 * S * dt;
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.rot += it.vr * dt;
      it.sq = approach(it.sq, groundSq(it.kind), 4, dt);
      it.fl = 1;
      it.x = clamp(it.x, 12 * S, W - 12 * S);
      if (it.y >= it.floorY) {
        it.y = it.floorY;
        const rest = it.kind === 'twig' ? 0.22 : it.kind === 'cone' ? 0.3 : 0.38;
        if (it.vy > 140 * S && it.bounces < 4) {
          if (it.kind === 'twig') AUDIO.snap(it.x / W); else AUDIO.tok(it.x / W, it.vy / (900 * S));
          it.vy = -it.vy * rest; it.vx *= 0.65; it.vr *= 0.55; it.bounces++;
        } else {
          it.state = 'ground'; it.vy = 0; it.vx = 0;
        }
      }
    }
    return;
  }
  if (it.state === 'absorb') {
    const A = it.abs;
    A.t += dt / A.dur;
    const u = clamp(A.t, 0, 1);
    const e = easeInCubic(u) * 0.6 + u * 0.4;
    const g = nestGeom();
    const tx = g.x + A.ox * g.rx, ty = g.y + g.ry * 0.4;
    it.x = lerp(A.x0, tx, e);
    it.y = lerp(A.y0, ty, e) - Math.sin(Math.PI * u) * 40 * S;
    it.absScale = lerp(1, 0.6, u);
    it.rot += dt * 3;
    if (u >= 1) { it.dead = true; finishAbsorb(it); }
    return;
  }
  if (it.state === 'carried') {
    const b = it.carrier;
    if (!b || b.dead) { startFall(it); return; }
    const p = b.beakTip();
    it.x = p.x; it.y = p.y + it.size * 0.25;
    it.rot = b.dir > 0 ? 0.3 : Math.PI - 0.3;
    it.sq = 1; it.fl = 1;
    return;
  }
}

function drawItem(it) {
  const s = it.spr;
  const pk = it.state === 'drag' || it.state === 'absorb' || it.state === 'carried' ? it.pk : persp(it.floorY);
  if (it.state === 'ground' || it.state === 'fall') it.pk = pk;
  const k = it.k * pk * (1 + it.lift * 0.16) * (it.absScale || 1) * (it.state === 'carried' ? 0.8 : 1);
  if (it.state !== 'carried' && it.state !== 'absorb') {
    let h = 0, sx = it.x, sy = it.y;
    if (it.state === 'fall') { h = Math.max(0, it.floorY - it.y); sy = it.floorY; }
    else if (it.state === 'drag') { h = 40 * S * it.lift; sy = it.y + h; }
    const a = clamp(0.5 - h / (260 * S), 0.06, 0.5);
    drawSpr(ctx, s.sh.cv, s.ax + s.sh.pad, s.ay + s.sh.pad, sx + 2 * S + h * 0.2, sy + 2.5 * S, it.rot, k * (1 - Math.min(0.4, h / (700 * S))), groundSq(it.kind), 1, a);
  }
  drawSpr(ctx, s.cv, s.ax, s.ay, it.x, it.y, it.rot, k, it.sq, it.fl);
}

/* ---------- 地面の落ち葉（キャッシュ） ---------- */
function addCarpet(spr, x, y, rot, size, incremental) {
  if (behindTrunk(x, y)) { x += (x < L.tx ? -1 : 1) * 110 * S; }
  const c = { spr: spr, x: x, y: y, rot: rot, size: size, sq: rand(0.55, 0.64) };
  G.carpet.push(c);
  if (G.carpet.length > 420) { G.carpet.shift(); G.carpetDirty = true; }
  if (incremental && !G.carpetDirty && G.carpetG) drawCarpetLeaf(G.carpetG, c);
  else G.carpetDirty = true;
  return c;
}
function drawCarpetLeaf(g, c) {
  const s = c.spr;
  const k = c.size / s.R * persp(c.y);
  drawSpr(g, s.sh.cv, s.ax + s.sh.pad, s.ay + s.sh.pad, c.x + 1.5 * S, c.y + 2 * S, c.rot, k, c.sq, 1, 0.42);
  drawSpr(g, s.cv, s.ax, s.ay, c.x, c.y, c.rot, k, c.sq, 1);
}
function rebuildCarpet() {
  if (!G.carpetCv || G.carpetCv.width !== Math.ceil(W * DPR) || G.carpetCv.height !== Math.ceil(H * DPR)) {
    G.carpetCv = makeCanvas(W * DPR, H * DPR);
    G.carpetG = G.carpetCv.getContext('2d');
  }
  const g = G.carpetG;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, G.carpetCv.width, G.carpetCv.height);
  G.carpet.sort((a, b) => a.y - b.y);
  for (const c of G.carpet) drawCarpetLeaf(g, c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  G.carpetDirty = false;
}

function seedGround() {
  G.carpet = [];
  const n = Math.round(clamp(W * (H - L.groundY) / (S * S * 900), 160, 380));
  for (let i = 0; i < n; i++) {
    let p;
    if (i < n * 0.4) {
      // 木の下に多め
      const a = rand(TAU), d = Math.sqrt(rand());
      p = { x: L.tx + Math.cos(a) * d * 430 * S, y: clamp(L.groundY + 50 * S + Math.sin(a) * d * 90 * S, L.groundY + 4 * S, H - 6 * S) };
      if (behindTrunk(p.x, p.y)) continue;
    } else {
      p = { x: rand(-10 * S, W + 10 * S), y: rand(L.groundY + 2 * S, H + 4 * S) };
      if (behindTrunk(p.x, p.y)) continue;
    }
    addCarpet(randomLeafSprite(), p.x, p.y, rand(TAU), rand(16, 21) * S, false);
  }
  G.carpetDirty = true;
  G.items = [];
  const kinds = ['acorn', 'acorn', 'acorn', 'acorn', 'acorn', 'acorn', 'twig', 'twig', 'twig', 'twig', 'twig', 'cone', 'cone', 'leaf', 'leaf', 'leaf', 'leaf', 'leaf'];
  for (const k of kinds) {
    const p = randGroundPos();
    G.items.push(newItem(k, null, p.x, p.y));
  }
}

/* ---------- 粒子 ---------- */
function burst(x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI, 0), v = rand(80, 260) * S;
    G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.5, 1.1), t: 0, len: rand(3, 8) * S, rot: rand(TAU), vr: rand(-10, 10), col: pick(colors) });
  }
}
function sparkle(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(TAU), v = rand(20, 90) * S;
    G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30 * S, life: rand(0.6, 1.4), t: 0, glow: true, r: rand(2, 5) * S });
  }
}
function updateParts(dt) {
  for (const p of G.parts) {
    p.t += dt;
    if (p.glow) { p.vy -= 10 * S * dt; p.vx *= 0.97; p.vy *= 0.97; }
    else { p.vy += 900 * S * dt; p.rot += p.vr * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  G.parts = G.parts.filter(p => p.t < p.life);
}
function drawParts() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.lineCap = 'round';
  for (const p of G.parts) {
    const a = 1 - p.t / p.life;
    if (p.glow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * 0.8;
      ctx.drawImage(CACHE.fleck, p.x - p.r * 2, p.y - p.r * 2, p.r * 4, p.r * 4);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.col;
      ctx.lineWidth = 1.4 * S;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(p.rot) * p.len / 2, p.y - Math.sin(p.rot) * p.len / 2);
      ctx.lineTo(p.x + Math.cos(p.rot) * p.len / 2, p.y + Math.sin(p.rot) * p.len / 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* ---------- 鳥の管理 ---------- */
function spawnBird(name, from) {
  const b = new Bird(name);
  if (from === 'top') { b.x = rand(W * 0.1, W * 0.9); b.y = -50 * S; }
  else {
    const side = from === 'left' ? -1 : from === 'right' ? 1 : (chance(0.5) ? -1 : 1);
    b.x = side < 0 ? -50 * S : W + 50 * S;
    b.y = rand(H * 0.04, H * 0.32);
  }
  b.dir = b.x < W / 2 ? 1 : -1;
  G.birds.push(b);
  return b;
}
function freePerch() {
  const free = L.perches.filter(p => !p.used);
  return free.length ? pick(free) : null;
}
function releasePerch(b) { if (b.perch) { if (b.perch.used === b) b.perch.used = null; b.perch = null; } }
function goPerch(b, p) {
  releasePerch(b);
  p.used = b; b.perch = p;
  b.task = null;
  b.flyTo(p.x, p.y, { onArrive: bb => { bb.mode = 'perch'; bb.x = p.x; bb.y = p.y; bb.dir = chance(0.5) ? 1 : -1; bb.chirp(); } });
}
function leaveScene(b) {
  releasePerch(b);
  b.task = 'leave';
  const side = b.x < W / 2 ? -1 : 1;
  b.flyTo(side < 0 ? -80 * S : W + 80 * S, rand(-60, H * 0.2), { land: false, lift: 60 * S, onArrive: bb => { bb.dead = true; } });
}
function slotOf(b) {
  const i = G.nestBirds.indexOf(b);
  if (i < 0) return null;
  const sl = G._slots || (G._slots = nestSlots(G.nestBirds.length));
  return sl[i];
}
function joinNest(b) {
  if (G.nestBirds.indexOf(b) < 0) G.nestBirds.push(b);
  G._slots = null;
}
function nestArrive(b) {
  b.mode = 'nest';
  b.task = null;
  b.legs = 0;
  b.chirp(true);
  nestKick(2.5);
  AUDIO.flutter(b.x / W, 3, 0.6);
  sparkle(b.x, b.y - 10 * S, 3);
}
function nextSpecies() {
  const R = roundDef(G.round);
  if (R.sp) return R.sp[G.nestBirds.length % R.sp.length];
  return pick(MIX);
}
/* 巣に鳥を呼ぶ */
function callBirdToNest() {
  let b = null;
  const perched = G.birds.filter(x => x.mode === 'perch' && x.perch && !x.task && x !== G.waiter);
  if (G.waiter && !G.waiter.dead && G.waiter.mode === 'perch') b = G.waiter, G.waiter = null;
  else if (perched.length > 2 && chance(0.6)) b = pick(perched);
  if (!b) b = spawnBird(nextSpecies());
  releasePerch(b);
  b.task = 'toNest';
  joinNest(b);
  b.flyTo(L.nestX, L.nestY - 60 * S, { getTarget: () => slotOf(b), onArrive: nestArrive, speed: 380 });
  return b;
}

/* ---------- 運ぶ ---------- */
function absorb(it, by) {
  it.state = 'absorb';
  it.by = by;
  const g = nestGeom();
  it.pk = it.pk || 1;
  it.abs = { x0: it.x, y0: it.y, t: 0, dur: by === 'bird' ? 0.25 : 0.38, ox: rand(-0.5, 0.5) };
  NEST.glow = 1;
  AUDIO.rustle(it.x / W, 0.7);
}
function finishAbsorb(it) {
  nestAddItem(it.spr, it.kind);
  nestKick(5.5);
  const g = nestGeom();
  burst(g.x + rand(-0.4, 0.4) * g.rx, g.y + g.ry * 0.3, 7, ['#6e5238', '#8a6b4a', '#b59a64', '#c4a96e']);
  sparkle(g.x, g.y, 6);
  onDeliver(it.by, it.helper);
}
function onDeliver(by, helper) {
  G.delivTotal++;
  G.lastDeliver = G.t;
  G.lastActivity = G.t;
  if (by === 'user') G.userDelivered++;
  if (helper) { joinNest(helper); nestArrive(helper); }
  if (G.state !== 'build') {
    G.queued++;
    AUDIO.weave(G.queued + 1, 0.5);
    return;
  }
  const R = roundDef(G.round);
  G.delivered++;
  AUDIO.weave(G.delivered, 0.5);
  NEST.size = lerp(roundStartSize(G.round), R.size, Math.min(1, G.delivered / R.need));
  const want = Math.min(R.birds, Math.round(G.delivered * R.birds / R.need));
  let n = want - G.nestBirds.length;
  for (let i = 0; i < n; i++) setTimeout(() => callBirdToNest(), i * 350);
  if (G.delivered >= R.need) { G.state = 'gather'; G.gatherT = 0; }
}

/* お手伝いの鳥 */
function chooseHelperItem(near) {
  let best = null, bd = 1e9;
  for (const it of G.items) {
    if (it.state !== 'ground' || it.reserved || it.ambient) continue;
    const d = near ? dist(it.x, it.y, near.x, near.y) : Math.abs(it.x - L.tx) + (it.kind === 'twig' ? -120 * S : 0);
    if (d < bd) { bd = d; best = it; }
  }
  if (!best && G.carpet.length) {
    const c = G.carpet[G.carpet.length - 1 - randi(0, Math.min(20, G.carpet.length - 1))];
    best = carpetToItem(c);
  }
  return best;
}
function carpetToItem(c) {
  const i = G.carpet.indexOf(c);
  if (i >= 0) G.carpet.splice(i, 1);
  G.carpetDirty = true;
  const it = newItem('leaf', c.spr, c.x, c.y);
  it.size = c.size * 1.1; it.k = it.size / c.spr.R; it.rot = c.rot; it.sq = c.sq;
  G.items.push(it);
  return it;
}
function startHelper(item) {
  item = item || chooseHelperItem();
  if (!item) return false;
  let b = null;
  const perched = G.birds.filter(x => x.mode === 'perch' && x.perch && !x.task && x !== G.waiter && x.sp !== 'dove');
  if (G.waiter && !G.waiter.dead && G.waiter.mode === 'perch') { b = G.waiter; G.waiter = null; }
  else if (perched.length) b = pick(perched);
  else b = spawnBird(nextSpecies());
  releasePerch(b);
  item.reserved = b;
  b.task = 'help';
  b.helpItem = item;
  G.helperCount++;
  const side = b.x < item.x ? -1 : 1;
  b.flyTo(item.x + side * 16 * S, item.y + 2 * S, {
    getTarget: () => (item.state === 'ground' && item.reserved === b) ? { x: item.x + side * 16 * S, y: item.y + 2 * S } : null,
    onArrive: bb => helperAtItem(bb),
  });
  b.chirp();
  return true;
}
function helperAtItem(b) {
  const it = b.helpItem;
  b.mode = 'ground';
  b.legs = 1;
  if (!it || it.state !== 'ground' || it.reserved !== b) {
    // 取られちゃった → 別のを探す
    const other = chooseHelperItem(b);
    if (other && G.state === 'build') {
      other.reserved = b; b.helpItem = other;
      const side = b.x < other.x ? -1 : 1;
      b.flyTo(other.x + side * 16 * S, other.y + 2 * S, { lift: 30 * S, onArrive: bb => helperAtItem(bb) });
      return;
    }
    G.helperCount--;
    b.task = null;
    const p = freePerch(); if (p) goPerch(b, p); else leaveScene(b);
    return;
  }
  b.dir = it.x > b.x ? 1 : -1;
  b.peckT = 0.45;
  b.task = 'pick';
  b.headT = 0.5;
  setTimeout(() => {
    if (b.dead) return;
    if (it.state !== 'ground' || it.reserved !== b) { helperAtItem(b); return; }
    it.state = 'carried';
    it.carrier = b;
    it.pk = persp(it.y);
    AUDIO.pickup(it.kind, it.x / W);
    b.task = 'carry';
    b.headT = 0;
    b.flyTo(L.nestX, L.nestY - 40 * S, {
      speed: 360,
      getTarget: () => { const g = nestGeom(); return { x: g.x + (b.x < g.x ? -0.2 : 0.2) * g.rx, y: g.y + g.ry * 0.2 }; },
      onArrive: bb => {
        G.helperCount--;
        it.helper = bb;
        absorb(it, 'bird');
        it.x = bb.beakTip().x; it.y = bb.beakTip().y;
      },
    });
  }, 450);
}

/* ---------- 入力 ---------- */
function toLocal(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

function findItemAt(x, y) {
  const R = Math.max(56 * S, 34);
  let best = null, bd = R;
  for (const it of G.items) {
    if (it.dead || (it.state !== 'ground' && it.state !== 'fall')) continue;
    let d = dist(x, y, it.x, it.y);
    if (it.kind === 'twig') d -= 22 * S;
    if (it.kind === 'leaf' && it.state === 'fall') d -= 14 * S;
    if (d < bd) { bd = d; best = it; }
  }
  if (best) return best;
  // 地面の落ち葉
  let bc = null; bd = R * 0.95;
  for (let i = G.carpet.length - 1; i >= 0; i--) {
    const c = G.carpet[i];
    const d = dist(x, y, c.x, c.y);
    if (d < bd - 2 * S) { bd = d; bc = c; }
  }
  if (bc) return carpetToItem(bc);
  return null;
}
function findBirdAt(x, y) {
  let best = null, bd = 1e9;
  for (const b of G.birds) {
    if (b.dead || b.mode === 'fly') continue;
    const cy = b.y - 14 * b.sc;
    const d = dist(x, y, b.x, cy);
    if (d < 28 * b.sc && d < bd) { bd = d; best = b; }
  }
  return best;
}
function inNest(x, y) {
  const g = nestGeom();
  return Math.abs(x - g.x) < g.rx * 1.1 && y > g.y - g.ry - 30 * S && y < L.nestY + 10 * S;
}
function inTree(x, y) {
  if (y < L.canopyBottom + 20 * S) {
    for (const c of L.clusters) if (dist(x, y, c.x, c.y) < c.R) return true;
  }
  if (Math.abs(x - L.tx) < 80 * S && y > L.cy - 40 * S && y < L.gb) return true;
  return false;
}

function onDown(e) {
  e.preventDefault();
  AUDIO.init();
  const p = toLocal(e);
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  G.lastActivity = G.t;
  if (G.hint) G.hint.fade = true;
  // 鳥
  const b = findBirdAt(p.x, p.y);
  const it = findItemAt(p.x, p.y);
  if (b && (!it || dist(p.x, p.y, b.x, b.y - 14 * b.sc) < 18 * b.sc)) {
    if (it && it.state === 'ground') { /* 鳥を優先 */ }
    pokeBird(b);
    G.drags.set(e.pointerId, { none: true });
    return;
  }
  if (it) {
    if (it.reserved) { const hb = it.reserved; it.reserved = null; if (hb.helpItem === it) hb.helpItem = null; }
    it.state = 'drag';
    it.ambient = false;
    it.pid = e.pointerId;
    it.tx = p.x; it.ty = p.y;
    it.rot0 = it.rot;
    it.pk = persp(it.y);
    it.inT = 0;
    it.downT = G.t; it.downX = p.x; it.downY = p.y; it.moved = 0;
    G.drags.set(e.pointerId, { item: it });
    AUDIO.pickup(it.kind, p.x / W);
    return;
  }
  G.drags.set(e.pointerId, { none: true });
  if (inNest(p.x, p.y)) {
    nestKick(4);
    AUDIO.rustle(p.x / W, 0.6);
    for (const nb of G.nestBirds) if (nb.mode === 'nest' && chance(0.5)) { nb.hopV = -rand(150, 260) * S; nb.headT = -0.3; if (chance(0.5)) nb.chirp(); }
    return;
  }
  if (inTree(p.x, p.y)) { shakeTree(p.x, p.y); return; }
  // 空や地面
  G.ripples.push({ x: p.x, y: p.y, t: 0 });
  if (p.y < L.groundY) { WIND.gust = Math.max(WIND.gust, 0.6); if (WIND.gustDur === 0) { WIND.gustDur = 1.6; WIND.gustT = 0.4; WIND.dir = p.x < W / 2 ? 1 : -1; } }
}
function onMove(e) {
  const d = G.drags.get(e.pointerId);
  if (!d || !d.item) return;
  e.preventDefault();
  const p = toLocal(e);
  const it = d.item;
  it.moved = Math.max(it.moved, dist(p.x, p.y, it.downX, it.downY));
  it.tx = clamp(p.x, 4, W - 4);
  it.ty = clamp(p.y, 4, H - 4);
  G.lastActivity = G.t;
}
function onUp(e) {
  const d = G.drags.get(e.pointerId);
  G.drags.delete(e.pointerId);
  if (!d || !d.item) return;
  endDrag(e.pointerId, false);
}
function endDrag(pid, auto) {
  let it = null;
  for (const x of G.items) if (x.pid === pid && x.state === 'drag') it = x;
  if (!it) return;
  it.pid = null;
  G.drags.delete(pid);
  const g = nestGeom();
  const nx = g.x, ny = g.y + g.depth * 0.3;
  const R = Math.max(g.rx * 1.25, 95 * S);
  const d = dist(it.x, it.y, nx, ny);
  if (auto || d < R * 1.3) { absorb(it, 'user'); return; }
  // タップだけ：ぴょんと跳ねて、鳥が取りに来る
  if (it.moved < 10 * S && G.t - it.downT < 0.4) {
    if (it.kind === 'leaf') startFall(it, rand(-40, 40) * S, -rand(140, 220) * S, clamp(it.downY, L.itemTop, L.itemBot));
    else startFall(it, rand(-30, 30) * S, -rand(360, 460) * S, clamp(it.downY, L.itemTop, L.itemBot));
    if ((G.state === 'build') && G.helperCount < 2) {
      setTimeout(() => { if (it.state === 'ground' && !it.reserved && G.state === 'build') startHelper(it); }, 600);
    }
    return;
  }
  const vx = (it.tx - it.x) * 4;
  startFall(it, clamp(vx, -300 * S, 300 * S), it.kind === 'leaf' ? -40 * S : 0, it.y > L.groundY ? clamp(it.y + 8 * S, L.itemTop, L.itemBot) : undefined);
}

function pokeBird(b) {
  b.chirp(true);
  b.wingFlick = 1;
  b.fluff = 0.6;
  b.headT = -0.25;
  if (b.mode === 'nest' || b.mode === 'perch') { b.hopV = -rand(240, 320) * S; if (chance(0.4)) b.dir *= -1; }
  if (b.mode === 'ground') {
    if (b.sp === 'dove') doveFlee(b, true);
    else b.hopV = -260 * S;
  }
  AUDIO.flutter(b.x / W, 2, 0.5);
}

function shakeTree(x, y) {
  G.treeShake = 1;
  AUDIO.tree(x / W);
  const n = randi(3, 5);
  for (let i = 0; i < n; i++) dropFromCanopy(x + rand(-80, 80) * S, 'leaf');
  if (G.treeCool <= 0 && chance(0.6)) {
    dropFromCanopy(x + rand(-60, 60) * S, chance(0.75) ? 'acorn' : 'twig');
    G.treeCool = 1.2;
  }
  for (const b of G.birds) if (b.mode === 'perch' && dist(b.x, b.y, x, y) < 220 * S) { b.hopV = -200 * S; b.chirp(); }
}
function dropFromCanopy(x, kind) {
  const cl = L.clusters.filter(c => !c.front || true);
  let best = cl[0], bd = 1e9;
  for (const c of cl) { const d = Math.abs(c.x - x); if (d < bd) { bd = d; best = c; } }
  const sx = clamp(x, 20 * S, W - 20 * S);
  const sy = clamp(best.y + best.R * rand(0.2, 0.55), -20 * S, L.canopyBottom);
  let spr = null;
  if (kind === 'leaf') {
    const types = ['oak', 'oak', 'oak', 'cherry', 'maple'];
    spr = pick(SPR.leaves[pick(types)]);
  }
  const it = newItem(kind, spr, sx, sy);
  it.ambient = kind === 'leaf';
  it.sq = 1;
  const floor = randGroundPos().y;
  startFall(it, rand(-30, 30) * S, kind === 'leaf' ? rand(0, 30) * S : rand(0, 60) * S, floor);
  G.items.push(it);
  return it;
}

/* ---------- キジバト ---------- */
function doveFlee(b, scared) {
  b.task = 'flee';
  const p = randGroundPos(L.groundY + 40 * S);
  b.flyTo(p.x, p.y, { lift: 70 * S, onArrive: bb => { bb.mode = 'ground'; bb.task = null; bb.walkT = 0; } });
  AUDIO.flutter(b.x / W, 6, 1);
}
function updateDove(b, dt) {
  if (b.mode !== 'ground' || b.task) return;
  if (!b.walk) b.walk = { tx: b.x, ty: b.y, wait: rand(1, 3), peck: 0 };
  const w = b.walk;
  if (w.peck > 0) {
    w.peck -= dt;
    const ph = 1 - w.peck / 0.5;
    b.tilt = Math.sin(Math.PI * clamp(ph, 0, 1)) * 0.45;
    return;
  }
  const d = dist(b.x, b.y, w.tx, w.ty);
  if (d < 4 * S) {
    w.wait -= dt;
    b.tilt = approach(b.tilt, 0, 8, dt);
    if (w.wait <= 0) {
      if (chance(0.5)) { w.peck = 0.5; }
      const p = randGroundPos(L.groundY + 30 * S);
      const lim = 140 * S;
      w.tx = clamp(b.x + clamp(p.x - b.x, -lim, lim), 20 * S, W - 20 * S);
      w.ty = clamp(b.y + clamp(p.y - b.y, -lim * 0.4, lim * 0.4), L.itemTop, L.itemBot);
      if (behindTrunk(w.tx, w.ty) || Math.abs(w.tx - L.tx) < 150 * S) w.tx = b.x;
      w.wait = rand(1, 4);
    }
  } else {
    const sp = 34 * S;
    b.dir = w.tx > b.x ? 1 : -1;
    b.x += (w.tx - b.x) / d * sp * dt;
    b.y += (w.ty - b.y) / d * sp * dt;
    b.walkPh += dt * 11;
    b.headBob = Math.sin(b.walkPh) * 1.6;
    b.tilt = approach(b.tilt, 0, 8, dt);
  }
  // 指が近づいたら逃げる
  for (const it of G.items) if (it.state === 'drag' && dist(it.x, it.y, b.x, b.y) < 70 * S) { doveFlee(b); break; }
}

/* ---------- 盛り上がり（全員で羽ばたき） ---------- */
function startClimax() {
  G.state = 'climax';
  G.ct = 0;
  G.climaxStep = 0;
  for (const b of G.nestBirds) { b.headT = -0.3; }
}
function updateClimax(dt) {
  G.ct += dt;
  const ct = G.ct;
  NEST.glow = approach(NEST.glow, ct < 6 ? 1 : 0, 3, dt);
  if (G.climaxStep === 0) {
    G.climaxStep = 1;
    G.nestBirds.forEach((b, i) => setTimeout(() => b.chirp(true), i * 70));
  }
  if (G.climaxStep === 1 && ct > 0.7) {
    G.climaxStep = 2;
    AUDIO.wingsChorus(1.5);
    for (const b of G.nestBirds) { b.mode = 'hover'; b.flapBoost = 0.7; b.hov = 0; }
  }
  if (G.climaxStep >= 2 && G.climaxStep < 4) {
    for (const b of G.nestBirds) b.flapBoost = lerp(0.7, 1.9, clamp((ct - 0.7) / 1.3, 0, 1));
  }
  if (G.climaxStep === 2 && ct > 1.0) {
    G.climaxStep = 3;
    beginStorm();
  }
  if (G.climaxStep === 3 && ct > 2.1) {
    G.climaxStep = 4;
    AUDIO.whoosh();
    LIGHT.flashT = 1;
    for (const s of G.storm) if (s.mode === 'tremble') s.mode = 'rise';
    // 鳥たちも空へ
    G.nestBirds.forEach((b, i) => {
      b.mode = 'circle';
      b.circ = { t: 0, x0: b.x, y0: b.y, ang: rand(TAU), w: rand(1.1, 1.6), rx: rand(0.2, 0.44) * Math.max(W, 700 * S), ry: rand(30, 80) * S, cy: lerp(L.cy - 150 * S, L.cy + 20 * S, rand()) };
    });
    for (const b of G.birds) if (b.sp === 'dove' && b.mode === 'ground') { b.task = 'away'; b.flyTo(b.x < W / 2 ? -80 * S : W + 80 * S, H * 0.2, { land: false, onArrive: bb => { bb.away = true; bb.mode = 'gone'; } }); }
    for (const b of G.birds) if (b.mode === 'perch' && b.perch) { b.hopV = -200 * S; b.chirp(); }
  }
  if (G.climaxStep === 4 && ct > 6.2) {
    G.climaxStep = 5;
    // 鳥たちは枝へ、または旅へ
    const list = G.nestBirds.slice();
    G.nestBirds = []; G._slots = null;
    list.forEach((b, i) => {
      const p = i < 6 ? freePerch() : null;
      setTimeout(() => { if (p && !p.used) goPerch(b, p); else leaveScene(b); }, i * 120);
    });
  }
  if (G.climaxStep === 5 && ct > 7.2) {
    G.climaxStep = 6;
    // 次のラウンドへ
    G.round++;
    G.delivered = 0;
    G.state = 'build';
    G.lastDeliver = G.t;
    const q = G.queued; G.queued = 0;
    for (let i = 0; i < q; i++) onDeliver('queued');
    G.delivTotal -= q;
    // 材料の補充
    replenish();
  }
}
function replenish() {
  const solid = G.items.filter(it => it.kind !== 'leaf' && it.state === 'ground').length;
  for (let i = solid; i < 9; i++) setTimeout(() => dropFromCanopy(rand(L.tx - 500 * S, L.tx + 500 * S), pick(['acorn', 'acorn', 'acorn', 'twig', 'twig', 'cone'])), i * 260);
  // 帰ってくるキジバト
  setTimeout(() => {
    for (const b of G.birds) if (b.sp === 'dove' && b.away) {
      b.away = false;
      b.x = b.x < W / 2 ? -60 * S : W + 60 * S; b.y = H * 0.3;
      const p = randGroundPos(L.groundY + 40 * S);
      b.task = 'back';
      b.flyTo(p.x, p.y, { onArrive: bb => { bb.mode = 'ground'; bb.task = null; bb.walk = null; } });
    }
  }, 6000);
}

function beginStorm() {
  // 地面の葉をすべて粒子に
  const cx = L.tx;
  const add = (spr, x, y, rot, size, sq) => {
    const dx = x - cx;
    const s = {
      spr: spr, x: x, y: y, rot: rot, size: size, sq: sq, fl: 1, mode: 'tremble',
      ang: dx >= 0 ? rand(-0.4, 0.5) : Math.PI + rand(-0.5, 0.4), rad: Math.abs(dx) + rand(5, 30) * S,
      radT: rand(0.12, 0.75) * Math.max(W, 800 * S), tx: rand(-0.02, 1.02) * W, up: 0, upMax: rand(420, 720) * S,
      w: rand(2.0, 3.4), delay: clamp(Math.abs(dx) / (1500 * S) + rand(0, 0.35), 0, 0.9), y0: y,
      vr: rand(-6, 6), ph: rand(TAU), phs: rand(3, 7), front: true, t: 0, top: lerp(-0.05 * H, L.horizonY - 80 * S, Math.pow(rand(), 0.9)),
      vx: 0, vy: 0, swayA: rand(25, 55) * S, term: rand(40, 68) * S,
    };
    s.dirW = chance(0.82) ? 1 : -1;
    G.storm.push(s);
  };
  for (const c of G.carpet) add(c.spr, c.x, c.y, c.rot, c.size, c.sq);
  G.carpet = []; G.carpetDirty = true;
  for (const it of G.items) {
    if (it.kind === 'leaf' && (it.state === 'ground' || it.state === 'fall') && !it.reserved) {
      add(it.spr, it.x, it.y, it.rot, it.size, it.sq);
      it.dead = true;
    }
  }
}

function updateStorm(dt) {
  const cx = L.tx + Math.sin(G.t * 0.8) * 16 * S;
  let landed = 0;
  for (const s of G.storm) {
    s.t += dt;
    if (s.mode === 'tremble') {
      s.jx = (Math.random() - 0.5) * 2.2 * S; s.jy = (Math.random() - 0.5) * 1.6 * S;
      s.rot += (Math.random() - 0.5) * 0.08;
      continue;
    }
    if (s.mode === 'rise') {
      if (s.delay > 0) { s.delay -= dt; s.jx = (Math.random() - 0.5) * 3 * S; s.jy = (Math.random() - 0.5) * 2 * S; continue; }
      s.jx = s.jy = 0;
      s.up = approach(s.up, s.upMax, 1.6, dt);
      s.y -= s.up * dt;
      const prog = clamp((s.y0 - s.y) / (H * 0.9), 0, 1);
      s.rad = approach(s.rad, lerp(Math.max(60 * S, s.rad), s.radT, prog), 1.2, dt);
      s.ang += s.w * s.dirW * dt * (0.6 + 0.6 * (1 - prog));
      const nx = cx + Math.cos(s.ang) * s.rad;
      s.vx = (nx - s.x) / Math.max(dt, 1e-3);
      s.x = nx;
      s.front = Math.sin(s.ang) * s.dirW > -0.2;
      s.rot += s.vr * dt;
      s.ph += s.phs * dt;
      s.fl = Math.cos(s.ph);
      s.sq = approach(s.sq, 1, 5, dt);
      s.zk = 1 + Math.sin(s.ang) * s.dirW * 0.12;
      if (s.y < s.top) {
        s.mode = 'drift';
        s.vx = clamp(s.vx * 0.5, -320 * S, 320 * S) + (s.tx - s.x) * 0.6;
        s.vy = -s.up * 0.22;
        s.front = true;
        s.floorY = s.landY || clamp(rand(L.groundY + 4 * S, H + 2 * S), L.groundY + 2 * S, H);
      }
      continue;
    }
    if (s.mode === 'drift') {
      s.vy = approach(s.vy, s.term, s.vy < 0 ? 2.6 : 1.0, dt);
      s.vx = approach(s.vx, WIND.v * 20 * S * WIND.dir + (s.tx - s.x) * 0.35, 0.6, dt);
      s.ph += s.phs * 0.5 * dt;
      s.x += (s.vx + Math.sin(s.ph) * s.swayA) * dt;
      if (s.x < -20 * S) s.vx += 50 * S * dt; if (s.x > W + 20 * S) s.vx -= 50 * S * dt;
      s.y += s.vy * dt * (0.7 + 0.6 * Math.abs(Math.sin(s.ph)));
      s.rot += Math.cos(s.ph) * 1.2 * dt;
      s.fl = Math.cos(s.ph * 0.5);
      s.zk = approach(s.zk || 1, 1, 2, dt);
      if (s.y >= s.floorY && s.vy > 0) {
        s.mode = 'done';
        addCarpet(s.spr, s.x, s.floorY, s.rot, s.size, true);
        landed++;
      }
    }
  }
  if (landed && chance(0.3)) AUDIO.softLand(0.5);
  G.storm = G.storm.filter(s => s.mode !== 'done');
}
function drawStorm(front) {
  for (const s of G.storm) {
    if (s.front !== front) continue;
    const sp = s.spr;
    const k = s.size / sp.R * (s.mode === 'tremble' ? persp(s.y) : (s.zk || 1) * 1.05);
    drawSpr(ctx, sp.cv, sp.ax, sp.ay, s.x + (s.jx || 0), s.y + (s.jy || 0), s.rot, k, s.sq, s.fl);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* ---------- 鳥の更新 ---------- */
function updateBirds(dt) {
  G._slots = null;
  for (const b of G.birds) {
    if (b.dead || b.mode === 'gone') continue;
    b.update(dt, G.t);
    if (b.mode === 'nest') {
      const sl = slotOf(b);
      if (sl) {
        const dx = sl.x - b.x, dy = sl.y - b.y;
        const far = Math.hypot(dx, dy);
        b.x = approach(b.x, sl.x, 5, dt);
        b.y = approach(b.y, sl.y, 5, dt);
        if (far > 14 * S && b.hop === 0 && chance(dt * 4)) b.hopV = -160 * S;
        b.scaleK = approach(b.scaleK, sl.sc * (1 + 0.14 * smoothstep(0.45, 1, NEST.shown)), 4, dt);
      }
      idleLife(b, dt, true);
    } else if (b.mode === 'perch') {
      if (b.perch) { b.x = b.perch.x; b.y = b.perch.y; }
      idleLife(b, dt, false);
      // ときどき別の枝へ
      if (!b.task && b.perch && chance(dt * 0.02)) { const p = freePerch(); if (p) goPerch(b, p); }
    } else if (b.mode === 'hover') {
      const sl = slotOf(b);
      b.hov = (b.hov || 0) + dt;
      if (sl) {
        b.x = approach(b.x, sl.x, 5, dt);
        b.y = approach(b.y, sl.y - 10 * S * Math.min(1, b.hov) - Math.abs(Math.sin(b.wingPh)) * 4 * S, 8, dt);
      }
      b.headT = -0.25;
      b.tilt = approach(b.tilt, -0.15, 5, dt);
      b.legs = 0;
    } else if (b.mode === 'circle') {
      const c = b.circ;
      c.t += dt;
      c.ang += c.w * dt;
      const tx = L.tx + Math.cos(c.ang) * c.rx, ty = c.cy + Math.sin(c.ang) * c.ry - c.t * 8 * S;
      const blend = smoothstep(0, 1.2, c.t);
      const nx = lerp(c.x0, tx, blend), ny = lerp(c.y0 - c.t * 120 * S * (1 - blend), ty, blend);
      const vx = nx - b.x;
      b.x = nx; b.y = ny;
      if (Math.abs(vx) > 0.2) b.dir = vx > 0 ? 1 : -1;
      b.tilt = approach(b.tilt, 0.15, 4, dt);
      b.legs = 0;
    } else if (b.mode === 'ground') {
      if (b.sp === 'dove') updateDove(b, dt);
      else if (b.peckT > 0) { b.peckT -= dt; b.tilt = Math.sin(Math.PI * clamp(1 - b.peckT / 0.45, 0, 1)) * 0.5; }
      else b.tilt = approach(b.tilt, 0, 8, dt);
    }
  }
  G.birds = G.birds.filter(b => !b.dead);
}

function idleLife(b, dt, inNest) {
  b.turnTimer -= dt;
  if (b.turnTimer <= 0) {
    b.turnTimer = rand(2.5, 7);
    if (chance(0.6)) { b.dir *= -1; b.hopV = -rand(90, 150) * S; }
    else if (chance(0.5)) b.fluff = 1;
  }
  b.tilt = approach(b.tilt, 0, 6, dt);
}

/* ---------- ヒント（ゆびのお手本） ---------- */
function updateHint(dt) {
  if (G.hint) {
    const h = G.hint;
    h.t += dt;
    if (h.fade) h.a = approach(h.a, 0, 10, dt); else h.a = approach(h.a, 1, 6, dt);
    if (h.t > 2.6 || (h.fade && h.a < 0.02)) { G.hint = null; G.hintNext = G.t + (G.userDelivered < 2 ? 5.5 : 16); }
    return;
  }
  if (G.state !== 'build' || G.drags.size > 0) return;
  const idle = G.t - Math.max(G.lastActivity, G.lastDeliver);
  const need = G.userDelivered < 2 ? 3 : 12;
  if (G.t > G.hintNext && idle > need) {
    let best = null, bd = 1e9;
    for (const it of G.items) {
      if (it.state !== 'ground' || it.reserved || it.kind === 'leaf') continue;
      const d = Math.abs(it.x - L.tx) + Math.abs(it.y - L.groundY) * 0.5;
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) return;
    G.hint = { t: 0, a: 0, it: best, x0: best.x, y0: best.y };
  }
}
function drawHint() {
  const h = G.hint;
  if (!h) return;
  const g = nestGeom();
  const tx = g.x, ty = g.y + g.depth * 0.2;
  const u = clamp((h.t - 0.45) / 1.4, 0, 1);
  const e = easeInOutSine(u);
  const c = { x: (h.x0 + tx) / 2 + (h.x0 < tx ? -40 : 40) * S, y: Math.min(h.y0, ty) - 80 * S };
  const p = bez2({ x: h.x0, y: h.y0 }, c, { x: tx, y: ty }, e);
  let a = h.a * (h.t > 2.0 ? clamp(1 - (h.t - 2.0) / 0.5, 0, 1) : 1);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // 半透明のお手本アイテム
  if (h.t > 0.35) {
    const it = h.it;
    const k = it.k * persp(h.y0) * 1.15;
    drawSpr(ctx, it.spr.cv, it.spr.ax, it.spr.ay, p.x, p.y, it.rot, k, lerp(groundSq(it.kind), 1, Math.min(1, (h.t - 0.35) * 4)), 1, a * 0.7);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  // ゆび（白い光の丸）
  const press = h.t < 0.45 ? h.t / 0.45 : 1;
  const r = Math.max(22 * S, 14) * (1.25 - 0.25 * press);
  ctx.globalAlpha = a * 0.3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(p.x + 5 * S, p.y + 9 * S, r * 1.5, 0, TAU); ctx.fill();
  ctx.globalAlpha = a * 0.85;
  const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.7)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
  if (h.t < 0.6) {
    const rr = r * (1 + h.t * 3);
    ctx.globalAlpha = a * (1 - h.t / 0.6) * 0.8;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 * S;
    ctx.beginPath(); ctx.arc(h.x0, h.y0, rr, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawRipples(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const r of G.ripples) {
    r.t += dt;
    const a = 1 - r.t / 0.6;
    if (a <= 0) continue;
    ctx.globalAlpha = a * 0.5;
    ctx.strokeStyle = '#fffbe8';
    ctx.lineWidth = 2 * S;
    ctx.beginPath(); ctx.arc(r.x, r.y, (10 + r.t * 70) * S, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  G.ripples = G.ripples.filter(r => r.t < 0.6);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/* ---------- 世界の進行 ---------- */
function update(dt) {
  G.t += dt;
  const t = G.t;
  updateWind(t, dt);
  G.treeShake = approach(G.treeShake, 0, 2.5, dt);
  G.treeCool -= dt;
  updateNest(dt);
  NEST.glow = approach(NEST.glow, 0, 2, dt);
  // ドラッグ中は巣がよろこぶ
  for (const it of G.items) if (it.state === 'drag') {
    const g = nestGeom();
    const d = dist(it.x, it.y, g.x, g.y);
    NEST.glow = Math.max(NEST.glow, clamp(1.4 - d / (g.rx * 3 + 120 * S), 0, 1));
    if (d < g.rx * 3 && chance(dt * 1.5)) { const nb = pick(G.nestBirds); if (nb && nb.mode === 'nest') { nb.dir = it.x > nb.x ? 1 : -1; nb.chirp(); } }
  }
  for (const it of G.items) updateItem(it, dt);
  G.items = G.items.filter(it => !it.dead);
  updateBirds(dt);
  updateParts(dt);
  updateStorm(dt);
  updateHint(dt);

  // 木から葉が落ちる
  G.fallTimer -= dt * (1 + WIND.gust * 3 + G.treeShake * 4);
  if (G.fallTimer <= 0) {
    G.fallTimer = rand(1.2, 3.2);
    const c = pick(L.clusters);
    dropFromCanopy(c.x + rand(-0.6, 0.6) * c.R, 'leaf');
  }
  // 材料が少なくなったら補充
  G.supplyTimer -= dt;
  if (G.supplyTimer <= 0) {
    G.supplyTimer = rand(5, 9);
    const solid = G.items.filter(it => it.kind !== 'leaf' && it.state === 'ground').length;
    if (solid < 7 && G.state === 'build') dropFromCanopy(rand(L.tx - 450 * S, L.tx + 450 * S), pick(['acorn', 'acorn', 'twig', 'cone']));
  }
  // ときどき鳴く
  G.ambientCall -= dt;
  if (G.ambientCall <= 0) {
    G.ambientCall = rand(2.5, 6);
    const cand = G.birds.filter(b => b.mode === 'perch' || b.mode === 'nest' || (b.mode === 'ground' && b.sp === 'dove' && chance(0.15)));
    if (cand.length) pick(cand).chirp();
  }

  if (G.state === 'build') {
    // お手伝い（ずっと何もしなくても60秒以内に大きな変化が起きるように）
    const R = roundDef(G.round);
    const since = t - G.lastDeliver;
    let delay, maxH;
    if (G.round === 0) { delay = t < 22 ? 5 : 1.4; maxH = t < 22 ? 1 : 2; }
    else { delay = 9; maxH = 1; }
    if (G.userDelivered >= 3 && G.round > 0) delay = 12;
    const inFlight = G.nestBirds.length;
    if (since > delay && G.helperCount < maxH && G.delivered + G.helperCount < R.need && G.drags.size === 0) {
      if (startHelper()) G.lastDeliver = t - delay + 2.5;
    }
  } else if (G.state === 'gather') {
    G.gatherT += dt;
    const all = G.nestBirds.every(b => b.mode === 'nest');
    if ((all && G.gatherT > 0.9) || G.gatherT > 6) startClimax();
  } else if (G.state === 'climax') {
    updateClimax(dt);
  }
  // 光
  if (LIGHT.flashT > 0) {
    LIGHT.flash = approach(LIGHT.flash, 1, 8, dt);
    LIGHT.flashT -= dt * 0.35;
  } else LIGHT.flash = approach(LIGHT.flash, 0, 0.7, dt);
  AUDIO.updateAmbient(WIND.v, G.storm.length ? Math.min(1, G.storm.length / 200) * (G.state === 'climax' && G.ct < 6 ? 1 : 0.3) : 0);
}

/* ---------- 描画 ---------- */
function render(dt) {
  const t = G.t;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(CACHE.sky, 0, 0);
  drawClouds(ctx, dt);
  ctx.drawImage(CACHE.scenery, 0, 0);
  // 地面
  if (G.carpetDirty) rebuildCarpet();
  ctx.drawImage(G.carpetCv, 0, 0);
  drawCanopy(ctx, t + G.treeShake * Math.sin(t * 30) * 0.3, false);
  drawStorm(false);
  ctx.drawImage(CACHE.tree, 0, 0);
  drawCanopy(ctx, t + G.treeShake * Math.sin(t * 30) * 0.3, true);
  // 巣
  drawNestBackdrop(ctx, t);
  drawNestLayer(ctx, 'back');
  const nb = G.birds.filter(b => b.mode === 'nest' || b.mode === 'hover' || (b.task === 'toNest' && b.path && b.path.t > 0.82));
  nb.sort((a, b) => a.y - b.y);
  for (const b of nb) b.draw(ctx);
  drawNestLayer(ctx, 'front');
  // 枝の鳥
  for (const b of G.birds) if (b.mode === 'perch') b.draw(ctx);
  // 地面のもの（奥から）
  const ground = [];
  for (const it of G.items) if (it.state === 'ground' || (it.state === 'fall' && it.kind !== 'leaf')) ground.push({ y: it.state === 'fall' ? it.floorY : it.y, it: it });
  for (const b of G.birds) if (b.mode === 'ground') ground.push({ y: b.y, b: b });
  ground.sort((a, b) => a.y - b.y);
  for (const o of ground) {
    if (o.it) drawItem(o.it);
    else {
      // 鳥の影
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.fillStyle = 'rgba(30,20,10,0.22)';
      ctx.beginPath(); ctx.ellipse(o.b.x, o.b.y + 1 * S, 14 * o.b.sc / S * S, 3.5 * S, 0, 0, TAU); ctx.fill();
      o.b.draw(ctx);
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawFlecks(ctx, t);
  // 舞う葉っぱ
  for (const it of G.items) if (it.state === 'fall' && it.kind === 'leaf') drawItem(it);
  drawStorm(true);
  // 飛んでいる鳥
  for (const b of G.birds) {
    if (b.mode === 'gone' || b.mode === 'nest' || b.mode === 'hover' || b.mode === 'perch' || b.mode === 'ground') continue;
    if (b.task === 'toNest' && b.path && b.path.t > 0.82) continue;
    b.draw(ctx);
  }
  for (const it of G.items) if (it.state === 'carried' || it.state === 'absorb') drawItem(it);
  drawParts();
  for (const it of G.items) if (it.state === 'drag') drawItem(it);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawRays(ctx, t, LIGHT.flash);
  if (LIGHT.flash > 0.01) {
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(255,205,120,' + (LIGHT.flash * 0.15).toFixed(3) + ')';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.drawImage(CACHE.vignette, 0, 0);
  drawRipples(dt);
  drawHint();
}

/* ---------- 初期化・リサイズ ---------- */
function buildAll() {
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  buildSky();
  buildClouds();
  buildScenery();
  buildTree();
  buildCanopy();
  buildLight();
  NEST.dirty = true;
}

let OLD = null;
function snapshotLayout() { return { W: W, H: H, S: S, tx: L.tx, cy: L.cy, groundY: L.groundY }; }
function remapPt(x, y, o) {
  const nx = L.tx + (x - o.tx) / o.S * S;
  let ny;
  if (y >= o.groundY) ny = L.groundY + (y - o.groundY) / Math.max(1, o.H - o.groundY) * (H - L.groundY);
  else ny = L.cy + (y - o.cy) / o.S * S;
  return { x: clamp(nx, -100, W + 100), y: ny };
}
function onResize() {
  const o = snapshotLayout();
  computeLayout();
  if (Math.abs(o.W - W) < 1 && Math.abs(o.H - H) < 1) return;
  buildAll();
  for (const c of G.carpet) { const p = remapPt(c.x, c.y, o); c.x = clamp(p.x, 0, W); c.y = clamp(p.y, L.groundY, H); c.size *= S / o.S; }
  G.carpetDirty = true;
  for (const it of G.items) {
    const p = remapPt(it.x, it.y, o); it.x = p.x; it.y = p.y; it.tx = p.x; it.ty = p.y;
    it.floorY = clamp(remapPt(it.x, it.floorY, o).y, L.itemTop, L.itemBot);
    it.size *= S / o.S; it.k = it.size / it.spr.R;
    if (it.state === 'ground') it.y = clamp(it.y, L.itemTop, L.itemBot);
  }
  for (const s of G.storm) { const p = remapPt(s.x, s.y, o); s.x = p.x; s.y = p.y; s.size *= S / o.S; }
  const oldPerches = G.birds.map(b => b.perch);
  for (const p of L.perches) p.used = null;
  G.birds.forEach((b, i) => {
    const p = remapPt(b.x, b.y, o); b.x = p.x; b.y = p.y;
    if (b.mode === 'perch' || (b.perch && b.mode === 'fly')) {
      const np = freePerch();
      if (np) { np.used = b; b.perch = np; if (b.mode === 'perch') { b.x = np.x; b.y = np.y; } else if (b.path) { b.path.p1 = { x: np.x, y: np.y }; } }
      else { b.perch = null; leaveScene(b); }
    }
    if (b === G.waiter) { b.perch = null; b.x = L.nestPerch.x; b.y = L.nestPerch.y; }
    if (b.path) { b.path.p0 = remapPt(b.path.p0.x, b.path.p0.y, o); b.path.c = remapPt(b.path.c.x, b.path.c.y, o); }
  });
}

function init() {
  computeLayout();
  buildSprites();
  buildBirdParts();
  buildAll();
  seedGround();
  rebuildCarpet();
  renderNest();
  // 最初の一羽：巣のそばで待っているスズメ
  const w = new Bird('sparrow');
  w.x = L.nestPerch.x; w.y = L.nestPerch.y; w.dir = 1; w.mode = 'perch';
  G.birds.push(w);
  G.waiter = w;
  // 地面のキジバト
  for (let i = 0; i < 2; i++) {
    const d = new Bird('dove');
    const p = randGroundPos(L.groundY + 40 * S);
    d.x = i === 0 ? clamp(L.tx - rand(260, 420) * S, 40 * S, W * 0.4) : clamp(L.tx + rand(280, 460) * S, W * 0.6, W - 40 * S);
    d.y = p.y; d.mode = 'ground'; d.dir = i === 0 ? 1 : -1;
    G.birds.push(d);
  }
  window.addEventListener('resize', () => { clearTimeout(G.rz); G.rz = setTimeout(onResize, 120); });
  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('pointermove', onMove, { passive: false });
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (!AUDIO.ctx) return;
    if (document.hidden) AUDIO.ctx.suspend(); else AUDIO.ctx.resume();
  });
  let last = performance.now();
  const SPEED = clamp(parseFloat(new URLSearchParams(location.search).get('speed')) || 1, 0.25, 8);
  const frame = (now) => {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    dt *= SPEED;
    if (dt > 0) {
      // 大きな dt は分割
      const steps = Math.ceil(dt / 0.025);
      for (let i = 0; i < steps; i++) update(dt / steps);
      render(dt);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__c16 = { G: G, L: L, NEST: NEST, nestGeom: nestGeom, get S() { return S; } };
}

init();
