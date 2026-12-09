'use strict';
// ============ 物と箱 ============
const SILL = { sill: true, x: 0, z: 0, h: 0 };
const objs = [], boxes = [];
let UID = 1;
function makeObj(type, box) {
  const def = DEFS[type];
  const o = {
    id: UID++, type, def, state: 'inbox', box, x: box.x, h: 0, z: box.z, parent: null, lx: 0, lz: 0,
    popT: 0, sq: 0, sqV: 0, swing: 0, swingV: 0, tilt: 0, tiltV: 0, placedOnce: false, rolled: type === 'rug', unroll: 1,
    on: false, lampT: 0, rustle: 0, hopH: 0, hopV: 0, nudge: 0, excite: 0, spin: 0, ripple: 0, seed: (Math.random() * 1e6) | 0,
    bb: [0, 0, 0, 0], fall: null, land: null, onWall: false, wsc: SW, sunlit: 0,
  };
  if (type === 'fish') { o.fishes = [{ a: 0, sp: 0.7, r: 30, c: '#f2652b' }, { a: 2.6, sp: -0.55, r: 22, c: '#ff8a2a' }]; o.bubbles = []; }
  if (type === 'shelf') o.books = genShelfBooks(o.seed);
  objs.push(o); return o;
}
for (const bd of BOXDEF) {
  const b = { ...bd, items: [], state: 'closed', openT: 0, hover: null, wig: 0, foldT: 0, alpha: 1, bb: [0, 0, 0, 0], tape: true, flags: {} };
  for (const k of bd.items) b.items.push(makeObj(k, b));
  boxes.push(b);
}

// ============ 置き場所の計算 ============
function zNear() { return Math.max(1180, floorZ(VIS.y1 - 14)); }
function clampFloor(o, x, z) {
  const d = o.def; let hw, hd;
  if (d.kind === 'rug') { hw = d.r + 4; hd = d.r * 0.4; z = clamp(z, zNear() + hd, ZB - d.r - 6); }
  else { hw = (d.fw || d.w) / 2; hd = (d.fd || d.d) / 2; z = clamp(z, zNear() + hd, ZB - hd - 4); }
  const s = F / Math.max(600, z - hd);
  const vx0 = (VIS.x0 + 12 - CX) / s + hw, vx1 = (VIS.x1 - 12 - CX) / s - hw;
  let a = Math.max(-RHW + hw + 4, vx0), b = Math.min(RHW - hw - 4, vx1); if (a > b) a = b = (a + b) / 2;
  return { x: clamp(x, a, b), z };
}
function fp(o, x, z) { const d = o.def, hw = (d.fw || d.w) / 2, hd = (d.fd || d.d) / 2; return [x - hw, x + hw, z - hd, z + hd]; }
function floorBlockers(o) {
  const L = [];
  for (const p of objs) {
    if (p === o || p.parent || p.def.kind === 'rug' || p.def.kind === 'wall') continue;
    if (p.state === 'placed') L.push(fp(p, p.x, p.z));
    else if (p.state === 'fall' && !p.fall.owner) L.push(fp(p, p.fall.tx, p.fall.tz));
  }
  for (const b of boxes) if (b.state !== 'gone' && b.state !== 'fold') L.push([b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2]);
  return L;
}
function resolveFloor(o, x, z) {
  if (o.def.kind === 'rug') return clampFloor(o, x, z);
  const L = floorBlockers(o);
  for (let it = 0; it < 40; it++) {
    let moved = false; const a = fp(o, x, z);
    for (const b of L) {
      const px = Math.min(a[1] - b[0], b[1] - a[0]), pz = Math.min(a[3] - b[2], b[3] - a[2]);
      if (px > 0 && pz > 0) {
        if (px < pz) x += ((a[0] + a[1]) < (b[0] + b[1]) ? -1 : 1) * (px + 6);
        else z += ((a[2] + a[3]) < (b[2] + b[3]) ? -1 : 1) * (pz + 6);
        const c = clampFloor(o, x, z); x = c.x; z = c.z; moved = true; break;
      }
    }
    if (!moved) break;
  }
  return { x, z };
}
function surfaces(excl) {
  const L = [{ owner: SILL, h: SILL_H, x0: -705, x1: -95, z0: ZB - 56, z1: ZB - 16, zc: ZB - 36 }];
  for (const o of objs) {
    if (o === excl || o.state !== 'placed' || !o.def.surf || o.parent) continue;
    const s = o.def.surf; L.push({ owner: o, h: o.h + s.h, x0: o.x + s.x0, x1: o.x + s.x1, z0: o.z + s.z0, z1: o.z + s.z1, zc: o.z });
  }
  return L;
}
function surfRegion(sf) {
  if (sf.owner === SILL) { const a = P(GX0, GH1, ZB), b = P(GX1, SILL_H - 30, SILL_Z0); return [a[0] - 10, a[1] + 30, b[0] + 10, b[1] + 64]; }
  const bb = sf.owner.bb; return [bb[0] - 18, bb[1] - 70, bb[2] + 18, bb[3] + 6];
}
function avoidCat(x, hw) {
  const c0 = CAT_X - 72 - hw, c1 = CAT_X + 72 + hw, lo = -705 + hw, hi = -95 - hw;
  if (x > c0 && x < c1) x = (c0 >= lo && x - c0 < c1 - x) ? c0 : c1;
  return clamp(x, lo, hi);
}
function onSurface(sf, X, Y, o) {
  const hw = o.def.w * 0.38, hd = o.def.d * 0.38;
  const p = planeAt(X, Math.max(Y, P(0, sf.h, sf.z1)[1] + 1), sf.h);
  const mz = Math.min(hd, (sf.z1 - sf.z0) / 2);
  let x = sf.x1 - sf.x0 < 2 * hw ? (sf.x0 + sf.x1) / 2 : clamp(p.x, sf.x0 + hw, sf.x1 - hw);
  const z = clamp(p.z, sf.z0 + mz, sf.z1 - mz);
  if (sf.owner === SILL) x = avoidCat(x, hw);
  x = spaceOnSurface(sf, x, z, o);
  return { sf, x, z, h: sf.h };
}
// 同じ台の上の物と重ならない、いちばん近い横位置
function spaceOnSurface(sf, x, z, o) {
  const hw = o.def.w * 0.38;
  const kids = objs.filter(q => q !== o && ((q.parent === sf.owner && q.state === 'placed') || (q.state === 'fall' && q.fall && q.fall.owner === sf.owner)));
  if (!kids.length) return x;
  const lo = sf.x1 - sf.x0 < 2 * hw ? (sf.x0 + sf.x1) / 2 : sf.x0 + hw, hi = sf.x1 - sf.x0 < 2 * hw ? lo : sf.x1 - hw;
  const ok = cx => (sf.owner !== SILL || avoidCat(cx, hw) === cx) && kids.every(q => {
    const qx = q.state === 'fall' ? q.fall.tx : q.x;
    return Math.abs(cx - qx) >= (o.def.w + q.def.w) * 0.4;
  });
  if (ok(x)) return x;
  for (let d = 8; d < 900; d += 8) for (const cx of [x - d, x + d]) if (cx >= lo && cx <= hi && ok(cx)) return cx;
  return x;
}
function smallLanding(o, Xb, Yb) {
  let best = null;
  for (const sf of surfaces(o)) {
    const r = surfRegion(sf);
    if (Xb >= r[0] && Xb <= r[2] && Yb >= r[1] && Yb <= r[3] && (!best || sf.zc < best.zc)) best = sf;
  }
  if (best) return onSurface(best, Xb, Yb, o);
  const hd = (o.def.fd || o.def.d) / 2, Y = Math.max(Yb, P(0, 0, ZB - hd - 8)[1]);
  const z = floorZ(Y), c = clampFloor(o, (Xb - CX) * z / F, z);
  return { sf: null, x: c.x, z: c.z, h: 0 };
}
function clampWall(o, x, h) {
  const hw = o.def.w / 2, hh = o.def.h / 2;
  const topVis = CAMH - (VIS.y0 + 12 - VPY) / SW;
  h = clamp(h, 300 + hh, Math.min(CEIL - 24, topVis) - hh);
  const vx0 = (VIS.x0 + 10 - CX) / SW + hw, vx1 = (VIS.x1 - 10 - CX) / SW - hw;
  const lo = Math.max(-RHW + hw + 14, vx0), hi = Math.min(RHW - hw - 14, vx1);
  x = clamp(x, lo, hi);
  const zx0 = CR0 - 24, zx1 = CR1 + 24;
  if (x + hw > zx0 && x - hw < zx1) {
    const left = zx0 - hw, right = zx1 + hw;
    x = (left >= lo && Math.abs(x - left) < Math.abs(x - right)) ? left : right;
  }
  return { x, h };
}
function wallHit(o, c) {
  for (const q of objs) {
    if (q === o || q.def.kind !== 'wall' || !q.onWall || q.state === 'drag') continue;
    if (Math.abs(c.x - q.x) < (o.def.w + q.def.w) / 2 + 16 && Math.abs(c.h - q.h) < (o.def.h + q.def.h) / 2 + 16) return true;
  }
  return false;
}
function resolveWall(o, x, h) {
  const c0 = clampWall(o, x, h);
  if (!wallHit(o, c0)) return c0;
  // 近い順に空いている場所をさがす（左右・上下）
  let best = null, bd = 1e18;
  for (let dx = -1400; dx <= 1400; dx += 20) for (let dh = -240; dh <= 240; dh += 40) {
    const c = clampWall(o, c0.x + dx, c0.h + dh);
    const dd = (c.x - c0.x) ** 2 + 1.6 * (c.h - c0.h) ** 2;
    if (dd < bd && !wallHit(o, c)) { bd = dd; best = c; }
  }
  return best || c0;
}

// ============ 箱が家具のうしろに隠れたら、見える所へすべり出る ============
function boxSBB(b, x, z) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const xx of [x - b.w / 2, x + b.w / 2]) for (const zz of [z - b.d / 2, z + b.d / 2]) for (const hh of [0, b.h + 60]) {
    const q = P(xx, hh, zz); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
  }
  return [x0, y0, x1, y1];
}
function boxCover(b, x, z, self) {
  const B = boxSBB(b, x, z), area = (B[2] - B[0]) * (B[3] - B[1]);
  let cov = 0;
  for (const o of objs) {
    if (o === self || o.parent || o.def.kind === 'wall' || o.type === 'rug' || o.state !== 'placed' || !o.bb || o.z >= z) continue;
    const ox = Math.min(B[2], o.bb[2]) - Math.max(B[0], o.bb[0]), oy = Math.min(B[3], o.bb[3]) - Math.max(B[1], o.bb[1]);
    if (ox > 0 && oy > 0) cov = Math.max(cov, ox * oy / area);
  }
  for (const q of boxes) {
    if (q === b || q.state === 'gone' || q.state === 'fold' || q.z >= z) continue;
    const Q = boxSBB(q, q.slide ? q.slide.tx : q.x, q.slide ? q.slide.tz : q.z);
    const ox = Math.min(B[2], Q[2]) - Math.max(B[0], Q[0]), oy = Math.min(B[3], Q[3]) - Math.max(B[1], Q[1]);
    if (ox > 0 && oy > 0) cov = Math.max(cov, ox * oy / area * 0.8);
  }
  return cov;
}
function boxFree(b, x, z) {
  const a = [x - b.w / 2 - 20, x + b.w / 2 + 20, z - b.d / 2 - 20, z + b.d / 2 + 20];
  const L = floorBlockers(null);
  for (const q of boxes) if (q !== b && q.slide) L.push([q.slide.tx - q.w / 2, q.slide.tx + q.w / 2, q.slide.tz - q.d / 2, q.slide.tz + q.d / 2]);
  for (const r of L) {
    if (Math.abs((r[0] + r[1]) / 2 - b.x) < 1 && Math.abs((r[2] + r[3]) / 2 - b.z) < 1) continue; // 自分
    if (a[1] > r[0] && a[0] < r[1] && a[3] > r[2] && a[2] < r[3]) return false;
  }
  return true;
}
function relocateBox(b) {
  const pseudo = { def: { kind: 'floor', w: b.w, d: b.d } };
  let best = null, bd = 1e18;
  for (let x = -RHW; x <= RHW; x += 40) for (let z = 1000; z <= ZB; z += 40) {
    const c = clampFloor(pseudo, x, z);
    if (Math.abs(c.x - x) > 1 || Math.abs(c.z - z) > 1) continue;
    const dd = (x - b.x) ** 2 + (z - b.z) ** 2;
    if (dd >= bd || !boxFree(b, x, z) || boxCover(b, x, z) > 0.25) continue;
    bd = dd; best = { x, z };
  }
  if (!best) return;
  b.slide = { x0: b.x, z0: b.z, tx: best.x, tz: best.z, t: 0, dur: 0.6 + Math.min(0.5, Math.sqrt(bd) / 1600) };
  SFX.swoosh();
}

// ============ 手がかりの行き先 ============
function findSurfaceFor(key, o) {
  const all = surfaces(o);
  if (key === 'sill') return all[0];
  return all.find(s => s.owner !== SILL && s.owner.type === key) || null;
}
function suggestTarget(o) {
  const d = o.def, sg = SUG[o.type];
  if (d.kind === 'wall') { const c = resolveWall(o, sg.x, sg.h); return { kind: 'wall', x: c.x, h: c.h }; }
  if (d.kind === 'small') {
    for (const key of sg) {
      const sf = findSurfaceFor(key, o); if (!sf) continue;
      const kids = objs.filter(q => q !== o && ((q.parent === sf.owner && q.state === 'placed')));
      const cands = [0.5, 0.25, 0.75, 0.12, 0.88].map(u => lerp(sf.x0, sf.x1, u));
      let bx = cands[0], bd = -1;
      for (const cx of cands) { let dmin = 1e9; for (const q of kids) dmin = Math.min(dmin, Math.abs(q.x - cx)); if (dmin > bd) { bd = dmin; bx = cx; } }
      let x = bx; if (sf.owner === SILL) x = avoidCat(x, d.w * 0.38);
      x = spaceOnSurface(sf, x, (sf.z0 + sf.z1) / 2, o);
      return { kind: 'surf', x, z: (sf.z0 + sf.z1) / 2, h: sf.h };
    }
    const c = resolveFloor(o, 150, 2000); return { kind: 'floor', x: c.x, z: c.z, h: 0 };
  }
  let c = clampFloor(o, sg.x, sg.z); c = resolveFloor(o, c.x, c.z);
  if (o.type !== 'rug' && objCover(o, c.x, c.z) > 0.35) {
    // 手前の家具に隠れる場所なら、近くの見える場所にする
    const L = floorBlockers(o); let bd = 1e18;
    for (let x = -RHW; x <= RHW; x += 40) for (let z = 1100; z <= ZB; z += 40) {
      const q = clampFloor(o, x, z); if (Math.abs(q.x - x) > 1 || Math.abs(q.z - z) > 1) continue;
      const dd = (x - sg.x) ** 2 + 2 * (z - sg.z) ** 2; if (dd >= bd) continue;
      const a = fp(o, x, z); if (L.some(r => a[1] > r[0] - 10 && a[0] < r[1] + 10 && a[3] > r[2] - 10 && a[2] < r[3] + 10)) continue;
      if (objCover(o, x, z) > 0.3) continue;
      bd = dd; c = { x, z };
    }
  }
  return { kind: 'floor', x: c.x, z: c.z, h: 0 };
}
function objCover(o, x, z) { return boxCover({ w: (o.def.fw || o.def.w), d: (o.def.fd || o.def.d), h: o.def.h - 60 }, x, z, o); }

// ============ 動作 ============
function startReveal() { if (G.revealT >= 0) return; G.revealT = 0; CAT.ear = 1; }
function tapBox(b) {
  if (b.state === 'closed') { b.state = 'open'; b.openT = 0; b.tape = true; SFX.rip(); }
  else if (b.state === 'open') {
    if (b.hover) { b.hover.nudge = 1; b.wig = 0.5; SFX.rattle(); }
    else if (b.items.length) popItem(b);
  }
}
function popItem(b) {
  const o = b.items.shift(); if (!o) return;
  o.state = 'hover'; o.popT = 0; b.hover = o; o.x = b.x; o.z = b.z - 6; o.h = b.h * 0.4; SFX.pop();
}
function checkBoxEmpty(b) { if (b && !b.hover && b.items.length === 0 && b.state === 'open') { b.state = 'fold'; b.foldT = -0.6; } }
function tapObj(o) {
  if (o.state === 'hover') { o.nudge = 1; if (o.box) o.box.wig = 0.4; SFX.tap(); return; }
  switch (o.type) {
    case 'lamp': o.on = !o.on; SFX.click(); break;
    case 'teddy': o.hopV = 620; SFX.squeak(); break;
    case 'plant': o.rustle = 1; SFX.rustle(); break;
    case 'vase': o.rustle = 1; SFX.land('glass', 0.35); break;
    case 'fish': o.excite = 1; SFX.blup(); setTimeout(SFX.blup, 120); setTimeout(SFX.blup, 260); for (let i = 0; i < 6; i++) o.bubbles.push({ x: (Math.random() - 0.5) * 50, y: -20 - Math.random() * 10, r: 2 + Math.random() * 3 }); break;
    case 'clock': o.spin = 1; SFX.ding(); break;
    case 'art': o.swingV += 1.8; SFX.land('wall', 0.4); break;
    case 'sofa': o.sqV += 2.4; SFX.land('soft', 0.7); break;
    case 'table': case 'shelf': o.sqV += 1.2; SFX.knock(); break;
    case 'books': o.sqV += 1.6; SFX.land('paper', 0.6); break;
    case 'rug': o.ripple = 1; SFX.land('rug', 0.5); break;
  }
  CAT.ear = 1;
}
function tapCat() { CAT.happy = 1; CAT.purrT = 2.2; SFX.purr(2.2); if (Math.random() < 0.4) setTimeout(SFX.meow, 600); }
function tapEmpty(x, y) {
  if (y > P(0, 0, ZB)[1]) { const z = floorZ(y), xw = (x - CX) * z / F; puffs(xw, 0, z, 60, 4); }
  SFX.tap();
}
function onPlaced(o) {
  G.lastPlaced = o; G.lastPlacedT = G.t;
  const ph = o.def.kind === 'wall' ? null : o.h;
  if (ph !== null) PARTS.push({ type: 'ring', x: o.x, z: o.z, h: ph + 2, r0: 40, r1: Math.max(o.def.w, o.def.d || 0) * 0.75 + 60, life: 0, max: 0.9 });
  if (!o.placedOnce) {
    o.placedOnce = true; G.placed++; LS.warmT = G.placed / G.total;
    glows(o.bb, 7); SFX.sparkle();
    if (o.type === 'lamp') { setTimeout(() => { o.on = true; SFX.click(); }, 500); }
    if (o.type === 'plant' || o.type === 'vase') o.rustle = 0.8;
    if (o.type === 'fish') o.excite = 1;
    if (o.type === 'clock') setTimeout(SFX.ding, 300);
    if (o.type === 'teddy') o.hopV = 380;
    if (G.placed % 4 === 0 && G.placed < G.total) setTimeout(SFX.meow, 700);
    if (G.placed >= G.total) startEnding();
  }
}
function startEnding() { if (G.endT >= 0) return; G.phase = 'ending'; G.endT = 0; }
function startFall(o, tx, th, tz, owner) {
  const fh = o.h;
  o.state = 'fall'; o.fall = { fx: o.x, fh, fz: o.z, tx, th, tz, owner, t: 0, dur: clamp(Math.sqrt(2 * Math.max(1, fh - th) / GRAV), 0.12, 0.6) };
}
function landObj(o) {
  const f = o.fall; o.state = 'placed'; o.x = f.tx; o.h = f.th; o.z = f.tz; o.fall = null;
  if (f.owner && f.owner !== SILL && f.owner.state !== 'placed') { o.h = 0; const c = resolveFloor(o, o.x, Math.max(o.z, zNear() + 40)); o.x = c.x; o.z = c.z; f.owner = null; }
  o.parent = f.owner || null;
  if (o.parent === SILL) { o.lx = o.x; o.lz = o.z; }
  else if (o.parent) { o.lx = o.x - o.parent.x; o.lz = o.z - o.parent.z; }
  const v = Math.sqrt(2 * GRAV * Math.max(1, f.fh - f.th));
  o.sqV += clamp(v / 700, 0.5, 2.6);
  SFX.land(o.def.mat, v / 1100 + 0.3);
  if (o.def.kind !== 'small' || !o.parent) puffs(o.x, o.h, o.z, Math.max(80, (o.def.fw || o.def.w) * 0.9), o.def.kind === 'small' ? 4 : 8);
  if (o.parent && o.parent !== SILL) o.parent.sqV += 0.5;
  onPlaced(o);
}

// ============ 入力 ============
const PTR = new Map();
function stagePt(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - OX) / K, (e.clientY - r.top - OY) / K]; }
function hitTest(x, y) {
  for (let i = HITS.length - 1; i >= 0; i--) {
    const h = HITS[i], b = h.bb, pad = h.pad ?? 12;
    if (!b || x < b[0] - pad || x > b[2] + pad || y < b[1] - pad || y > b[3] + pad) continue;
    if (h.poly && !inPoly(x, y, h.poly)) continue;
    if (h.kind === 'obj' && (h.ref.state === 'drag' || [...PTR.values()].some(r => r.o === h.ref))) continue;
    return h;
  }
  return null;
}
function anchorOf(o) { return o.def.kind === 'wall' && o.onWall ? P(o.x, o.h, ZB) : P(o.x, o.h, o.z); }
function beginDrag(rec) {
  const o = rec.o;
  if (o.state === 'hover') { const b = o.box; b.hover = null; o.box = null; checkBoxEmpty(b); }
  if (o.state === 'fall') o.fall = null;
  o.parent = null;
  if (o.def.kind === 'wall' && !o.onWall) {
    const p = P(o.x, o.h + o.def.h / 2, o.z); o.wsc = F / o.z * objK(o); o.onWall = true;
    const w = planeAt(p[0], p[1], 0); void w;
    o.x = (p[0] - CX) / SW; o.h = CAMH - (p[1] - VPY) / SW;
  }
  const A = anchorOf(o);
  rec.off = [A[0] - rec.x0, A[1] - rec.y0];
  rec.s0 = o.def.kind === 'wall' ? (o.wsc || SW) : F / o.z;
  rec.lift = o.def.kind === 'small' ? 0 : (o.type === 'rug' && !o.rolled ? 24 : 56);
  if (o.def.kind !== 'small' && o.def.kind !== 'wall' && o.state !== 'hover') o.h = Math.max(o.h, 1);
  o.state = 'drag'; o.dragRec = rec; rec.drag = true; o.land = null; o.popT = 1;
  SFX.lift();
}
function updDrag(rec, dt) {
  const o = rec.o, d = o.def;
  const vx = (rec.x - (rec.px ?? rec.x)) / Math.max(dt, 1e-3); rec.px = rec.x; rec.vx = lerp(rec.vx || 0, vx, 0.3);
  if (d.kind === 'wall') {
    o.wsc = lerp(o.wsc, SW, 1 - Math.exp(-dt * 8));
    const k = o.wsc / rec.s0, cx = rec.x + rec.off[0] * k, cy = rec.y + rec.off[1] * k;
    const c = clampWall(o, (cx - CX) / SW, CAMH - (cy - VPY) / SW), a = 1 - Math.exp(-dt * 20);
    o.x = lerp(o.x, c.x, a); o.h = lerp(o.h, c.h, a); o.z = ZB;
    o.swing = lerp(o.swing, clamp(-rec.vx * 0.0004, -0.3, 0.3), 1 - Math.exp(-dt * 6));
  } else if (d.kind === 'small') {
    const k = (F / o.z) / rec.s0, bx = rec.x + rec.off[0] * k, by = rec.y + rec.off[1] * k;
    const land = smallLanding(o, bx, by); o.land = land;
    o.z = lerp(o.z, land.z, 1 - Math.exp(-dt * 12)); const s2 = F / o.z;
    o.x = (bx - CX) / s2; o.h = Math.max(land.h + 24, CAMH - (by - VPY) / s2);
    o.tilt = lerp(o.tilt, clamp(rec.vx * 0.0005, -0.35, 0.35), 1 - Math.exp(-dt * 8));
  } else {
    const k = (F / o.z) / rec.s0, bx = rec.x + rec.off[0] * k, by = rec.y + rec.off[1] * k;
    // 見えている底の位置が指についてくるように（いまの高さの面で逆算）
    const pl = planeAt(bx, Math.max(by, VPY + 4), o.h);
    const c = clampFloor(o, pl.x, pl.z), a = 1 - Math.exp(-dt * 22);
    o.x = lerp(o.x, c.x, a); o.z = lerp(o.z, c.z, a); o.h = lerp(o.h, rec.lift, 1 - Math.exp(-dt * 5));
    if (!IS3D[o.type] && o.type !== 'rug') o.tilt = lerp(o.tilt, clamp(rec.vx * 0.0003, -0.2, 0.2), 1 - Math.exp(-dt * 8));
  }
}
function endDrag(rec) {
  const o = rec.o, d = o.def; o.dragRec = null; o.tilt = 0;
  if (d.kind === 'wall') {
    const c = resolveWall(o, o.x, o.h); o.state = 'placed'; o.wallTo = c; o.swingV += clamp(rec.vx * 0.0015, -1.5, 1.5) + 0.9; o.wsc = SW;
    SFX.land('wall', 0.7); onPlaced(o); return;
  }
  if (d.kind === 'small') {
    const s = F / o.z, A = [CX + o.x * s, VPY + (CAMH - o.h) * s];
    let land = smallLanding(o, rec.x + rec.off[0] * (s / rec.s0), rec.y + rec.off[1] * (s / rec.s0)); void A;
    if (!land.sf) { const c = resolveFloor(o, land.x, land.z); land = { sf: null, x: c.x, z: c.z, h: 0 }; }
    startFall(o, land.x, land.h, land.z, land.sf ? land.sf.owner : null); return;
  }
  if (o.type === 'rug') {
    const c = clampFloor(o, o.x, o.z); o.x = c.x; o.z = c.z;
    if (o.rolled) { o.rolled = false; o.unroll = 0; o.h = 0; o.state = 'placed'; SFX.land('rug', 1); puffs(o.x, 0, o.z, 500, 10); onPlaced(o); return; }
    startFall(o, c.x, 0, c.z, null); return;
  }
  const c = resolveFloor(o, o.x, o.z);
  startFall(o, c.x, 0, c.z, null);
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); audioInit(); G.idle = 0;
  const [x, y] = stagePt(e);
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  if (G.phase === 'intro') { startReveal(); return; }
  const hit = hitTest(x, y);
  const rec = { x0: x, y0: y, x, y, hit, drag: false, o: null, done: false };
  PTR.set(e.pointerId, rec);
  if (!hit) { tapEmpty(x, y); rec.done = true; }
  else if (hit.kind === 'box') { tapBox(hit.ref); rec.done = true; }
  else if (hit.kind === 'cat') { tapCat(); rec.done = true; }
  else if (hit.kind === 'curtain') { LS.curKick = 1; noise(0.5, { f: 700, f2: 1200, q: 0.6, vol: 0.06, att: 0.1 }); rec.done = true; }
  else rec.o = hit.ref;
});
cv.addEventListener('pointermove', e => {
  const rec = PTR.get(e.pointerId); if (!rec) return; e.preventDefault();
  const [x, y] = stagePt(e); rec.x = x; rec.y = y; G.idle = 0;
  if (rec.o && !rec.drag && !rec.done && Math.hypot(x - rec.x0, y - rec.y0) > 7) beginDrag(rec);
});
function ptrEnd(e) {
  const rec = PTR.get(e.pointerId); if (!rec) return; PTR.delete(e.pointerId);
  if (rec.drag) endDrag(rec);
  else if (rec.o && !rec.done) tapObj(rec.o);
}
cv.addEventListener('pointerup', ptrEnd);
cv.addEventListener('pointercancel', ptrEnd);
cv.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

// ============ 更新 ============
let birdT = 3, lastSec = -1, bubT = 3;
function update(dt) {
  G.t += dt; G.idle += dt;
  if (G.phase === 'intro') { G.introT += dt; if (G.revealT < 0 && G.introT > 7.5) startReveal(); }
  if (G.revealT >= 0 && G.revealT < 5) {
    const r = (G.revealT += dt);
    LS.open = easeInOut((r - 0.6) / 1.6);
    CAT.stretch = sstep(0.05, 0.45, r) * (1 - sstep(1.5, 2.3, r));
    if (!G.flags.sw && r > 0.6) { G.flags.sw = 1; SFX.swoosh(); }
    if (!G.flags.mw && r > 1.6) { G.flags.mw = 1; SFX.meow(); }
    if (!G.flags.bd && r > 2.4) { G.flags.bd = 1; SFX.chirp(); }
    if (G.phase === 'intro' && r > 2.3) { G.phase = 'play'; G.idle = 0; }
  }
  if (G.endT >= 0) {
    const e = (G.endT += dt);
    LS.tod = easeInOut((e - 0.8) / 7.5); LS.bloom = sstep(1.5, 8, e);
    if (!G.flags.mus && e > 0.9) { G.flags.mus = 1; SFX.music(); }
    if (!G.flags.lamp && e > 3.6) { G.flags.lamp = 1; for (const o of objs) if (o.type === 'lamp' && !o.on) { o.on = true; SFX.click(); } }
    if (!G.flags.purr && e > 7.5) { G.flags.purr = 1; CAT.content = 1; SFX.purr(3); }
    if (e > 9.5 && G.phase === 'ending') G.phase = 'done';
  }
  LS.warm = lerp(LS.warm, LS.warmT, 1 - Math.exp(-dt * 1.5));
  LS.curKick = Math.max(0, LS.curKick - dt * 0.8);
  // 雲が日をさえぎる
  if (G.phase === 'play') {
    LS.cloudNext -= dt;
    if (LS.cloudNext < 0 && LS.cloudT < 0) { LS.cloudT = 0; LS.cloudNext = 25 + Math.random() * 25; }
  }
  if (LS.cloudT >= 0) { LS.cloudT += dt; LS.cloud = 1 - 0.3 * Math.sin(Math.PI * clamp(LS.cloudT / 7, 0, 1)); if (LS.cloudT > 7) { LS.cloudT = -1; LS.cloud = 1; } }
  // 箱
  for (const b of boxes) {
    b.wig = Math.max(0, b.wig - dt * 1.6);
    if (b.state === 'open') {
      const prev = b.openT; b.openT += dt;
      if (prev < 0.2 && b.openT >= 0.2) SFX.flap();
      if (prev < 0.4 && b.openT >= 0.4 && !b.hover && b.items.length && !b.flags.first) { b.flags.first = 1; popItem(b); }
    } else if (b.state === 'fold') {
      const prev = b.foldT; b.foldT += dt;
      if (prev < 0 && b.foldT >= 0) { SFX.fold(); }
      if (prev < 0.8 && b.foldT >= 0.8) puffs(b.x, 0, b.z, b.w, 6);
      b.alpha = 1 - sstep(0.9, 1.4, b.foldT);
      if (b.foldT > 1.45) b.state = 'gone';
    }
  }
  G.boxCheck = (G.boxCheck || 0) - dt;
  if (G.boxCheck <= 0) {
    G.boxCheck = 0.5;
    for (const b of boxes) if (!b.slide && (b.state === 'closed' || (b.state === 'open' && (b.items.length || b.hover))) && boxCover(b, b.x, b.z) > 0.45) relocateBox(b);
  }
  for (const b of boxes) if (b.slide) {
    const s = b.slide; s.t += dt; const u = easeInOut(clamp(s.t / s.dur, 0, 1));
    b.x = lerp(s.x0, s.tx, u); b.z = lerp(s.z0, s.tz, u); b.hop = Math.sin(u * Math.PI) * 26;
    if (u >= 1) { b.slide = null; b.hop = 0; b.wig = 0.4; SFX.land('paper', 0.5); }
  }
  // 物
  for (const o of objs) {
    if (o.state === 'hover') {
      const b = o.box; o.popT += dt;
      const u = clamp(o.popT / 0.55, 0, 1), rise = easeOutBack(u), bob = Math.sin(G.t * 2.2 + o.id) * 8 * u + (o.nudge > 0 ? Math.sin(o.nudge * 22) * 16 * o.nudge : 0);
      const d = o.def, half = (d.kind === 'rug' ? d.r : d.w / 2) * F / b.z, X = clamp(P(b.x, 0, b.z)[0], VIS.x0 + half + 10, VIS.x1 - half - 10);
      o.x = (X - CX) * b.z / F; o.z = b.z - 6; o.h = lerp(b.h * 0.4, b.h + 34, rise) + bob;
      o.nudge = Math.max(0, o.nudge - dt * 2);
    } else if (o.state === 'fall') {
      const f = o.fall; f.t += dt; const u = clamp(f.t / f.dur, 0, 1);
      o.x = lerp(f.fx, f.tx, easeOut(u)); o.z = lerp(f.fz, f.tz, easeOut(u)); o.h = lerp(f.fh, f.th, u * u);
      if (u >= 1) landObj(o);
    } else if (o.state === 'placed' && o.def.kind === 'wall' && o.wallTo) {
      const a = 1 - Math.exp(-dt * 14); o.x = lerp(o.x, o.wallTo.x, a); o.h = lerp(o.h, o.wallTo.h, a);
    }
    o.sqV += (-o.sq * 260 - o.sqV * 10) * dt; o.sq += o.sqV * dt;
    if (o.def.kind === 'wall') { o.swingV += (-o.swing * 26 - o.swingV * 1.4) * dt; if (o.state !== 'drag') o.swing += o.swingV * dt; }
    if (o.hopV || o.hopH > 0) { o.hopH += o.hopV * dt; o.hopV -= GRAV * 0.5 * dt; if (o.hopH <= 0) { o.hopH = 0; o.hopV = Math.abs(o.hopV) > 120 ? -o.hopV * 0.3 : 0; if (o.hopV) o.sqV += 0.8; } }
    o.rustle = Math.max(0, o.rustle - dt * 0.7); o.excite = Math.max(0, o.excite - dt * 0.5); o.spin = Math.max(0, o.spin - dt * 0.8); o.ripple = Math.max(0, o.ripple - dt * 1.2);
    if (o.type === 'lamp') o.lampT = lerp(o.lampT, o.on ? 1 : 0, 1 - Math.exp(-dt * (o.on ? 5 : 8))) * (o.on && o.lampT < 0.9 ? 0.97 + Math.random() * 0.03 : 1);
    if (o.type === 'rug' && o.unroll < 1) o.unroll = Math.min(1, o.unroll + dt / 0.95);
    if (o.type === 'fish') {
      for (const f of o.fishes) f.a += f.sp * dt * (1 + o.excite * 2.5);
      if (o.state === 'placed' && Math.random() < dt * 0.6) o.bubbles.push({ x: -20 + Math.random() * 12, y: -14, r: 1.5 + Math.random() * 2.5 });
      for (let i = o.bubbles.length - 1; i >= 0; i--) { const b = o.bubbles[i]; b.y -= dt * 32; b.x += Math.sin(G.t * 5 + i) * 0.2; if (b.y < -94) o.bubbles.splice(i, 1); }
    }
    if (o.def.kind !== 'wall' && o.state !== 'drag') o.tilt = lerp(o.tilt, 0, 1 - Math.exp(-dt * 6));
  }
  // 子（上に乗っている物）
  for (const o of objs) {
    if (!o.parent || o.state !== 'placed') continue;
    if (o.parent === SILL) { o.x = o.lx; o.z = o.lz; o.h = SILL_H; }
    else { const p = o.parent; o.x = p.x + o.lx; o.z = p.z + o.lz; o.h = p.h + (p.hopH || 0) + p.def.surf.h * (1 - (p.sq || 0)); }
  }
  // 日なたにいるか
  for (const o of objs) o.sunlit = sunlitAt(o.x, o.h + o.def.h * 0.8, o.z);
  for (const b of boxes) b.sunlit = sunlitAt(b.x, b.h, b.z);
  // ドラッグ
  for (const rec of PTR.values()) if (rec.drag) updDrag(rec, dt);
  // ねこ
  let lookX = null;
  for (const rec of PTR.values()) if (rec.drag) lookX = rec.x;
  if (lookX === null && G.lastPlaced && G.t - G.lastPlacedT < 3) lookX = (G.lastPlaced.bb[0] + G.lastPlaced.bb[2]) / 2;
  if (lookX === null) { const hv = objs.find(o => o.state === 'hover'); if (hv && hv.popT < 2.5) lookX = (hv.bb[0] + hv.bb[2]) / 2; }
  updateCat(dt, lookX);
  // ほこり
  for (const m of MOTES) {
    m.vx += (Math.random() - 0.5) * 30 * dt; m.vy += (Math.random() - 0.5) * 30 * dt - 1.5 * dt;
    m.vx *= 0.985; m.vy *= 0.985; m.x += m.vx * dt; m.y += m.vy * dt;
    if (m.x < 250) m.x = 1340; if (m.x > 1350) m.x = 260; if (m.y < 110) m.y = 970; if (m.y > 980) m.y = 120;
  }
  updateHints(dt);
  // 環境音
  if (LS.open > 0.5 && LS.tod < 0.4) { birdT -= dt; if (birdT < 0) { SFX.chirp(); birdT = 4 + Math.random() * 9; } }
  const clk = objs.find(o => o.type === 'clock' && o.placedOnce);
  if (clk) { const s = new Date().getSeconds(); if (s !== lastSec) { lastSec = s; SFX.tick(); } }
  const fish = objs.find(o => o.type === 'fish' && o.placedOnce);
  if (fish) { bubT -= dt; if (bubT < 0) { bubT = 3 + Math.random() * 5; SFX.blup(); } }
}
function sunlitAt(x, h, z) {
  if (LS.open < 0.05) return 0;
  const t = (ZB + WD - z) / Math.max(0.05, SUN.L[2]), hx = x + t * SUN.L[0], hh = h + t * SUN.L[1];
  if (hh < GH0 - 40 || hh > GH1 + 40) return 0;
  let best = 0; for (const [a, b] of apertures()) best = Math.max(best, sstep(a - 60, a + 20, hx) * (1 - sstep(b - 20, b + 60, hx)));
  return best * sstep(GH0 - 40, GH0 + 20, hh) * (1 - sstep(GH1 - 20, GH1 + 40, hh));
}
function updateHints(dt) {
  if (G.phase !== 'play' && G.phase !== 'done') { HINT.ghost = null; return; }
  if (PTR.size > 0) { HINT.ghost = null; HINT.gt = 0.5; return; }
  const hov = objs.find(o => o.state === 'hover' && o.popT > 0.6);
  if (hov) {
    if (G.idle > 4.5) { HINT.gt -= dt; if (!HINT.ghost && HINT.gt <= 0) { HINT.ghost = { o: hov, to: suggestTarget(hov), t: 0 }; HINT.gt = 4; } }
  } else if (G.idle > 4) {
    HINT.bt -= dt;
    if (HINT.bt <= 0) {
      const b = boxes.find(b => b.state === 'closed' || (b.state === 'open' && b.items.length && !b.hover));
      if (b) { b.wig = 1; SFX.rattle(); }
      HINT.bt = 3.4;
    }
  }
  if (HINT.ghost) { HINT.ghost.t += dt; if (HINT.ghost.t > 1.9 || HINT.ghost.o.state !== 'hover') HINT.ghost = null; }
}

// ============ 画面サイズ ============
// 遅い端末では解像度を少しずつ下げて、動きのなめらかさを保つ
const PERF = { cap: 2, acc: 0, n: -60, locked: false };
function resize() {
  W = window.innerWidth; H = window.innerHeight; DPR = Math.min(PERF.cap, window.devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  K = Math.min(W / 1260, H / 960); OX = W / 2 - 800 * K; OY = H / 2 - 520 * K;
  VIS.x0 = -OX / K; VIS.y0 = -OY / K; VIS.x1 = (W - OX) / K; VIS.y1 = (H - OY) / K;
  lb = mkCanvas(W * LBS, H * LBS); lctx = lb.getContext('2d');
  gl = mkCanvas(cv.width, cv.height); glx = gl.getContext('2d');
  makePatterns(ctx, PAT); bakeBG(); bakeSprites();
  // 画面からはみ出た物を戻す
  for (const o of objs) if (o.state === 'placed' && !o.parent) {
    if (o.def.kind === 'wall') { const c = clampWall(o, o.x, o.h); o.x = c.x; o.h = c.h; o.wallTo = c; }
    else { const c = clampFloor(o, o.x, o.z); o.x = c.x; o.z = c.z; }
  }
}
let rzT = null;
window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(resize, 120); });
resize();

// ============ ループ ============
let lastTs = null;
function frame(ts) {
  const raw = lastTs === null ? 1 / 60 : (ts - lastTs) / 1000, dt = clamp(raw, 0, 0.05); lastTs = ts;
  if (!PERF.locked && raw < 0.4 && DPR > 1) {
    PERF.n++; if (PERF.n > 0) PERF.acc += raw;
    if (PERF.n >= 90) { if (PERF.acc / PERF.n > 0.034) { PERF.cap = Math.max(1, DPR - 0.5); resize(); } PERF.acc = 0; PERF.n = 0; }
  }
  try { update(dt); render(dt); } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ============ 検証用（画面には何も出さない） ============
window.__c05 = {
  G, LS, objs, boxes, CAT,
  step(sec, fps = 30) { const n = Math.round(sec * fps); for (let i = 0; i < n; i++) update(1 / fps); render(1 / fps); },
  reveal() { startReveal(); },
  lockRes() { PERF.locked = true; PERF.cap = 2; resize(); },
  stagePt(x, y) { return [x * K + OX, y * K + OY]; },
  boxScreen(i) { const b = boxes[i].bb; return this.stagePt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); },
  objScreen(type) { const o = objs.find(q => q.type === type); const b = o.bb; return this.stagePt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); },
  // 箱から出して手がかりどおりに置く（テスト用）
  placeNext() {
    let o = objs.find(q => q.state === 'hover');
    if (!o) { const b = boxes.find(b => b.state === 'closed' || (b.state === 'open' && b.items.length)); if (!b) return false; if (b.state === 'closed') { b.state = 'open'; b.openT = 0.5; b.flags.first = 1; } popItem(b); o = b.hover; o.popT = 1; }
    const T = suggestTarget(o), b = o.box; b.hover = null; o.box = null; checkBoxEmpty(b);
    if (T.kind === 'wall') { o.onWall = true; o.x = T.x; o.h = T.h; o.z = ZB; o.state = 'placed'; o.wallTo = T; o.wsc = SW; onPlaced(o); }
    else if (o.type === 'rug') { o.x = T.x; o.z = T.z; o.h = 0; o.rolled = false; o.unroll = 0; o.state = 'placed'; onPlaced(o); }
    else { const owner = T.kind === 'surf' ? (findSurfaceFor(SUG[o.type].find(k => findSurfaceFor(k, o)), o) || {}).owner : null; o.x = T.x; o.z = T.z; o.h = T.h + 200; startFall(o, T.x, T.h, T.z, owner || null); }
    return true;
  },
};
