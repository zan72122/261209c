// 家・屋根・橋のかたちを、となりの状態から組み立てる
import * as THREE from 'three';

export const FH = 0.66;      // 1階ぶんの高さ
export const MAXH = 5;       // いちばん高い階数
export const INSET = 0.04;   // となりが無い面の壁を少し内側に
export const OH = 0.08;      // 屋根ののきの出
export const RH = 0.4;       // 切妻屋根の高さ

export function hash3(x, z, k = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// ---------- 基本形（インデックスなし） ----------
export const BASE = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  plane: new THREE.PlaneGeometry(1, 1).toNonIndexed(),
  cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8).toNonIndexed(),
  cyl12: new THREE.CylinderGeometry(0.5, 0.5, 1, 12).toNonIndexed(),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6).toNonIndexed(),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  ico1: new THREE.IcosahedronGeometry(0.5, 1),
  pyr: new THREE.ConeGeometry(0.5, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(),
  cone8: new THREE.ConeGeometry(0.5, 1, 10, 1).toNonIndexed(),
  prism: makePrism(),
};

// 三角柱：x方向に長さ1、底辺 z=-0.5..0.5、てっぺん y=1
function makePrism() {
  const pos = [], nor = [], uv = [];
  const A = [-0.5, 0], B = [0.5, 0], C = [0, 1];
  const tri = (p, n, t) => { pos.push(...p); nor.push(...n); uv.push(...t); };
  // 両端の三角
  for (const sx of [-0.5, 0.5]) {
    const n = [sx < 0 ? -1 : 1, 0, 0];
    const pts = sx < 0 ? [A, C, B] : [A, B, C];
    for (const q of pts) tri([sx, q[1], q[0]], n, [q[0] + 0.5, q[1]]);
  }
  // 斜面と底
  const quad = (p0, p1, n) => {
    // p0,p1 は (z,y)。x方向に -0.5..0.5
    const v = [[-0.5, p0], [0.5, p0], [0.5, p1], [-0.5, p1]];
    const idx = [0, 1, 2, 0, 2, 3];
    for (const i of idx) tri([v[i][0], v[i][1][1], v[i][1][0]], n, [v[i][0] + 0.5, i < 2 ? 0 : 1]);
  };
  const l = Math.hypot(0.5, 1);
  quad(B, C, [0, 0.5 / l, 1 / l]);
  quad(C, A, [0, 0.5 / l, -1 / l]);
  quad(A, B, [0, -1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // 法線と巻き方向をそろえる（向きが逆の三角形はひっくり返す）
  fixWinding(g);
  return g;
}

function fixWinding(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cr = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6);
    cr.subVectors(b, a).cross(c.clone().sub(a));
    const dot = cr.x * n[i] + cr.y * n[i + 1] + cr.z * n[i + 2];
    if (dot < 0) {
      for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
      const j = (i / 3) * 2;
      for (let k = 0; k < 2; k++) { const t = u[j + 2 + k]; u[j + 2 + k] = u[j + 4 + k]; u[j + 4 + k] = t; }
    }
  }
}

// ---------- 頂点をためる入れ物 ----------
const _nm = new THREE.Matrix3();
export class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  add(base, m, col) {
    const P = base.attributes.position.array, N = base.attributes.normal.array, U = base.attributes.uv.array;
    const e = m.elements; _nm.getNormalMatrix(m); const ne = _nm.elements;
    const p = this.p, n = this.n, u = this.u, c = this.c;
    const cnt = P.length / 3;
    for (let i = 0; i < cnt; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const a = N[i * 3], b = N[i * 3 + 1], d = N[i * 3 + 2];
      const nx = ne[0] * a + ne[3] * b + ne[6] * d, ny = ne[1] * a + ne[4] * b + ne[7] * d, nz = ne[2] * a + ne[5] * b + ne[8] * d;
      const l = Math.hypot(nx, ny, nz) || 1;
      n.push(nx / l, ny / l, nz / l);
      u.push(U[i * 2], U[i * 2 + 1]);
      c.push(col.r, col.g, col.b);
    }
  }
  geometry() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- 色 ----------
const C = (s) => new THREE.Color(s);
export const COL = {
  white: C('#f4f1ea'), frame: C('#f7f5ef'), sill: C('#e9e4d8'),
  slab: C('#a9a59b'), step: C('#b9b5ab'), brick: C('#94503c'), brickCap: C('#6e3a2c'),
  pot: C('#b5653f'), leaf: C('#4f8a3a'), leaf2: C('#3e7432'),
  red: C('#d84a3f'), pink: C('#ef8fb0'), yellow: C('#f2c94c'), purple: C('#9b7fd1'),
  iron: C('#b8342b'), ironDark: C('#7e221c'), grey: C('#8d9196'), tank: C('#e6e4de'),
  knob: C('#d7b450'), cloth: [C('#ffffff'), C('#8fc1e8'), C('#f6c1c9'), C('#f7e08a'), C('#a8d8a8')],
  lit: C('#ffffff'), unlit: C('#000000'),
};
export const WALLS = ['#f3eee4', '#f2d9a2', '#eab79c', '#bcd7da', '#cadbb3', '#f1c7c2', '#aac5e2', '#e9a97f', '#f6f0c8', '#d9c7e6'].map(C);
export const ROOFS = ['#4b5563', '#b4563a', '#3e5d5e', '#8c3b32', '#5a6f8f', '#6b5a4e'].map(C);
const DOORS = ['#2f5d50', '#284a6b', '#7a3b2e', '#8a6a48', '#3d3d45'].map(C);
const SHUTTERS = ['#3f7a5a', '#3f6a9a', '#a5473b', '#6a8f9f', '#c98a3a'].map(C);
const AWNINGS = ['#c9443b', '#2f7fb5', '#2f8f5b', '#e08b2c'].map(C);

const pm = (a, n) => ((a % n) + n) % n;
const tmpC = new THREE.Color();
export function shade(c, k) { return tmpC.copy(c).multiplyScalar(k).clone(); }
export function tint(c, k) { return tmpC.copy(c).lerp(COL.white, k).clone(); }

// ---------- 置き方の道具 ----------
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function M(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

const SIDES = [
  { dx: 1, dz: 0 },  // E
  { dx: -1, dz: 0 }, // W
  { dx: 0, dz: -1 }, // N（海側）
  { dx: 0, dz: 1 },  // S（道路側）
];
function sideBasis(si, off, pre) {
  const s = SIDES[si];
  const n = new THREE.Vector3(s.dx, 0, s.dz);
  const up = new THREE.Vector3(0, 1, 0);
  const t = new THREE.Vector3().crossVectors(up, n);
  const m = new THREE.Matrix4().makeBasis(t, up, n);
  m.setPosition(n.x * off, 0, n.z * off);
  if (pre) m.premultiply(pre);
  return m;
}
// 面の座標 (u=よこ, v=たて, w=外向き) で置く
function sb(acc, base, basis, u, v, w, du, dv, dw, col, tilt = 0, rz = 0) {
  _m.compose(_p.set(u, v, w), _q.setFromEuler(_e.set(tilt, 0, rz)), _s.set(du, dv, dw));
  _m2.multiplyMatrices(basis, _m);
  acc.add(base, _m2, col);
}

// ---------- 窓 ----------
function windowUnit(A, basis, u, v, ww, wh, seed, opts = {}) {
  const lit = hash3(seed, 3, 1) < 0.72 ? COL.lit : COL.unlit;
  sb(A.trim, BASE.plane, basis, u, v, 0.004, ww + 0.06, wh + 0.06, 1, COL.frame);
  sb(A.glass, BASE.plane, basis, u, v, 0.008, ww, wh, 1, lit);
  sb(A.trim, BASE.plane, basis, u, v, 0.011, 0.018, wh, 1, COL.frame);
  sb(A.trim, BASE.plane, basis, u, v + wh * 0.12, 0.011, ww, 0.018, 1, COL.frame);
  sb(A.trim, BASE.box, basis, u, v - wh / 2 - 0.035, 0.03, ww + 0.1, 0.025, 0.06, COL.sill);
  if (opts.shutter) {
    const sc = opts.shutter;
    for (const sgn of [-1, 1]) {
      sb(A.trim, BASE.box, basis, u + sgn * (ww / 2 + ww * 0.26 + 0.035), v, 0.008, ww * 0.52, wh + 0.04, 0.016, sc);
      for (let k = -2; k <= 2; k++) {
        sb(A.trim, BASE.plane, basis, u + sgn * (ww / 2 + ww * 0.26 + 0.035), v + k * wh * 0.18, 0.017, ww * 0.46, 0.01, 1, shade(sc, 0.75));
      }
    }
  }
  if (opts.flowers) {
    const by = v - wh / 2 - 0.075;
    sb(A.trim, BASE.box, basis, u, by, 0.05, ww + 0.04, 0.05, 0.06, COL.pot);
    const fc = [COL.red, COL.pink, COL.yellow, COL.purple];
    for (let k = 0; k < 5; k++) {
      const fu = u - ww / 2 + 0.02 + (k / 4) * ww;
      sb(A.trim, BASE.ico, basis, fu, by + 0.045, 0.05, 0.045, 0.04, 0.045, COL.leaf);
      sb(A.trim, BASE.ico, basis, fu + 0.01, by + 0.065, 0.055, 0.03, 0.03, 0.03, fc[pm(seed + k, fc.length)]);
    }
  }
}

// ---------- 家の一本（ひとマスぶん） ----------
// H(x,z) はそのマスの階数（家がなければ 0）
export function buildColumn(c, H) {
  const { x, z, h } = c;
  const wa = new Acc();
  const A = { wall: wa, roof: new Acc(), trim: wa, glass: new Acc() }; // 壁と飾りは同じメッシュにまとめる
  const out = { A, smoke: [], laundry: [], roofType: 'hip' };
  const wallC = c.wallColor;
  const band = shade(wallC, 0.86), plinth = shade(wallC, 0.66), cornice = tint(wallC, 0.55);
  const hs = SIDES.map((s) => H(x + s.dx, z + s.dz));
  let doorSide = -1;
  for (const si of [3, 0, 1, 2]) if (hs[si] === 0) { doorSide = si; break; }
  const shop = doorSide === 3 && hash3(x, z, 7) < 0.4;
  const shutterC = hash3(x, z, 8) < 0.45 ? SHUTTERS[Math.floor(hash3(x, z, 9) * SHUTTERS.length)] : null;

  for (let f = 0; f < h; f++) {
    const y0 = f * FH, y1 = y0 + FH;
    const ext = hs.map((nh) => (nh > f ? 0.5 : 0.5 - INSET));
    const xR = ext[0], xL = -ext[1], zF = -ext[2], zB = ext[3];
    A.wall.add(BASE.box, M((xL + xR) / 2, (y0 + y1) / 2, (zF + zB) / 2, xR - xL, FH, zB - zF), wallC);
    for (let i = 0; i < 4; i++) {
      if (hs[i] > f) continue;
      const basis = sideBasis(i, ext[i]);
      let u0, u1;
      if (i === 0) { u0 = -zB; u1 = -zF; } else if (i === 1) { u0 = zF; u1 = zB; } else if (i === 2) { u0 = -xR; u1 = -xL; } else { u0 = xL; u1 = xR; }
      const uc = (u0 + u1) / 2, span = u1 - u0;
      if (f > 0) sb(A.trim, BASE.box, basis, uc, y0, 0.0125, span, 0.03, 0.025, band);
      if (f === 0) sb(A.trim, BASE.box, basis, uc, 0.05, 0.01, span, 0.1, 0.02, plinth);
      if (f === h - 1) sb(A.trim, BASE.box, basis, uc, y1 - 0.025, 0.02, span, 0.05, 0.04, cornice);
      const seed = (x * 131 + z * 71 + f * 13 + i * 5) | 0;
      if (f === 0 && i === doorSide) {
        if (shop) {
          sb(A.trim, BASE.plane, basis, -0.12, 0.27, 0.004, 0.58, 0.36, 1, COL.frame);
          sb(A.glass, BASE.plane, basis, -0.12, 0.27, 0.008, 0.52, 0.3, 1, COL.lit);
          sb(A.trim, BASE.plane, basis, -0.12, 0.27, 0.011, 0.016, 0.3, 1, COL.frame);
          sb(A.trim, BASE.plane, basis, 0.3, 0.23, 0.004, 0.24, 0.46, 1, COL.frame);
          sb(A.trim, BASE.box, basis, 0.3, 0.215, 0.012, 0.19, 0.41, 0.024, DOORS[pm(seed, DOORS.length)]);
          sb(A.glass, BASE.plane, basis, 0.3, 0.3, 0.026, 0.12, 0.14, 1, COL.lit);
          const aw = AWNINGS[Math.floor(hash3(x, z, 10) * AWNINGS.length)];
          for (let k = 0; k < 7; k++) {
            sb(A.trim, BASE.box, basis, -0.42 + k * 0.14, 0.53, 0.12, 0.14, 0.018, 0.25, k % 2 ? COL.white : aw, 0.42);
          }
          sb(A.trim, BASE.box, basis, 0, 0.475, 0.235, 0.98, 0.05, 0.012, aw);
        } else {
          sb(A.trim, BASE.plane, basis, uc, 0.235, 0.004, 0.3, 0.47, 1, COL.frame);
          sb(A.trim, BASE.box, basis, uc, 0.215, 0.012, 0.24, 0.43, 0.024, DOORS[pm(seed, DOORS.length)]);
          sb(A.trim, BASE.box, basis, uc + 0.08, 0.21, 0.03, 0.02, 0.02, 0.02, COL.knob);
          sb(A.glass, BASE.plane, basis, uc, 0.37, 0.026, 0.12, 0.08, 1, COL.lit);
          sb(A.trim, BASE.box, basis, uc, 0.02, 0.05, 0.38, 0.04, 0.1, COL.step);
          sb(A.glass, BASE.box, basis, uc + 0.21, 0.42, 0.03, 0.045, 0.06, 0.045, COL.lit);
        }
        continue;
      }
      const vr = hash3(x * 7 + i, z * 3 + f, 2);
      const v = y0 + FH * 0.56;
      if (f > 0 && i === 3 && vr < 0.22) {
        // バルコニー
        sb(A.trim, BASE.plane, basis, uc, y0 + 0.27, 0.004, 0.3, 0.48, 1, COL.frame);
        sb(A.glass, BASE.plane, basis, uc, y0 + 0.27, 0.008, 0.24, 0.43, 1, hash3(seed, 1, 4) < 0.7 ? COL.lit : COL.unlit);
        sb(A.trim, BASE.plane, basis, uc, y0 + 0.27, 0.011, 0.016, 0.43, 1, COL.frame);
        sb(A.trim, BASE.box, basis, uc, y0 + 0.015, 0.13, 0.62, 0.03, 0.26, COL.sill);
        const rc = COL.ironDark;
        sb(A.trim, BASE.box, basis, uc, y0 + 0.2, 0.255, 0.62, 0.02, 0.02, rc);
        sb(A.trim, BASE.box, basis, uc - 0.3, y0 + 0.2, 0.13, 0.02, 0.02, 0.25, rc);
        sb(A.trim, BASE.box, basis, uc + 0.3, y0 + 0.2, 0.13, 0.02, 0.02, 0.25, rc);
        for (let k = 0; k <= 8; k++) sb(A.trim, BASE.box, basis, uc - 0.3 + k * 0.075, y0 + 0.11, 0.255, 0.012, 0.18, 0.012, rc);
        if (vr < 0.1) {
          sb(A.trim, BASE.box, basis, uc - 0.2, y0 + 0.07, 0.17, 0.07, 0.08, 0.07, COL.pot);
          sb(A.trim, BASE.ico1, basis, uc - 0.2, y0 + 0.15, 0.17, 0.13, 0.12, 0.13, COL.leaf);
        }
      } else if (vr < 0.5) {
        for (const sgn of [-1, 1]) windowUnit(A, basis, uc + sgn * 0.2, v, 0.16, 0.3, seed + sgn, { flowers: f > 0 && vr < 0.2 });
      } else {
        windowUnit(A, basis, uc, v, 0.26, 0.32, seed, { shutter: shutterC, flowers: f > 0 && vr > 0.8 });
      }
    }
  }

  // ---------- 屋根 ----------
  const top = h * FH;
  const run = (dx, dz) => { let n = 0; while (n < 30 && H(x + dx * (n + 1), z + dz * (n + 1)) === h) n++; return n; };
  const sE = hs[0] === h, sW = hs[1] === h, sN = hs[2] === h, sS = hs[3] === h;
  const cxs = sE || sW, czs = sN || sS;
  let type;
  if (cxs && czs) {
    const rx = 1 + run(1, 0) + run(-1, 0), rz = 1 + run(0, 1) + run(0, -1);
    type = rx > rz ? 'gx' : rz > rx ? 'gz' : 'flat';
  } else if (cxs) type = 'gx';
  else if (czs) type = 'gz';
  else if (hs[0] > h || hs[1] > h) type = 'gx';
  else if (hs[2] > h || hs[3] > h) type = 'gz';
  else type = 'hip';
  out.roofType = type;
  const roofC = c.roofColor;
  const ridgeC = shade(roofC, 0.7);

  if (type === 'gx' || type === 'gz') {
    const rot = type === 'gz';
    const Rb = rot ? new THREE.Matrix4().makeRotationY(-Math.PI / 2) : new THREE.Matrix4();
    const nbL = (lx, lz) => (rot ? H(x - lz, z + lx) : H(x + lx, z + lz));
    const hE = nbL(1, 0), hW = nbL(-1, 0), hN = nbL(0, -1), hS = nbL(0, 1);
    const oR = hE >= h ? 0 : OH, oL = hW >= h ? 0 : OH;
    const wR = hE >= h ? 0.5 : 0.5 - INSET, wL = hW >= h ? 0.5 : 0.5 - INSET;
    const hwN = hN >= h ? 0.5 : 0.5 + OH, hwS = hS >= h ? 0.5 : 0.5 + OH;
    const lenX = 1 + oL + oR, cx = (oR - oL) / 2;
    const L = (m) => m.premultiply(Rb);
    A.wall.add(BASE.prism, L(M((wR - wL) / 2, top, 0, wR + wL, RH, 1)), wallC);
    const a = Math.atan2(RH, 0.5), k = RH / 0.5, th = 0.044;
    // 道路側(+z)
    {
      const hw = hwS, ls = hw / Math.cos(a);
      const zc = hw / 2, yc = top + RH - k * hw / 2;
      A.roof.add(BASE.box, L(M(cx, yc + Math.cos(a) * th / 2, zc + Math.sin(a) * th / 2, lenX, th, ls, a, 0, 0)), roofC);
    }
    // 海側(-z)
    {
      const hw = hwN, ls = hw / Math.cos(a);
      const zc = -hw / 2, yc = top + RH - k * hw / 2;
      A.roof.add(BASE.box, L(M(cx, yc + Math.cos(a) * th / 2, zc - Math.sin(a) * th / 2, lenX, th, ls, -a, 0, 0)), roofC);
    }
    A.trim.add(BASE.box, L(M(cx, top + RH + 0.03, 0, lenX, 0.035, 0.08)), ridgeC);
    // 破風板（屋根の端の白い板）
    for (const [open, sx] of [[oR > 0, 0.5 + oR], [oL > 0, -0.5 - oL]]) {
      if (!open) continue;
      for (const sgn of [-1, 1]) {
        const hw = sgn > 0 ? hwS : hwN;
        const ls = hw / Math.cos(a);
        A.trim.add(BASE.box, L(M(sx, top + RH - k * hw / 2 + 0.005, sgn * hw / 2, 0.02, 0.05, ls + 0.02, sgn * a, 0, 0)), COL.frame);
      }
    }
    if (hash3(x, z, 11) > 0.58) {
      const sx = (hash3(x, z, 12) > 0.5 ? 1 : -1) * 0.22;
      const cz = -0.2;
      const by = top + RH - k * 0.2;
      A.trim.add(BASE.box, L(M(cx + sx, by + 0.1, cz, 0.11, 0.34, 0.11)), COL.brick);
      A.trim.add(BASE.box, L(M(cx + sx, by + 0.28, cz, 0.14, 0.03, 0.14)), COL.brickCap);
      out.smoke.push(new THREE.Vector3(cx + sx, by + 0.32, cz).applyMatrix4(Rb));
    }
  } else if (type === 'hip') {
    const s = (0.5 + OH) / Math.SQRT1_2;
    A.roof.add(BASE.pyr, M(0, top + 0.45 / 2 - 0.035, 0, s, 0.45, s), roofC);
    A.trim.add(BASE.ico, M(0, top + 0.42, 0, 0.06, 0.06, 0.06), ridgeC);
    if (hash3(x, z, 11) > 0.62) {
      A.trim.add(BASE.box, M(0.2, top + 0.2, -0.15, 0.1, 0.32, 0.1), COL.brick);
      A.trim.add(BASE.box, M(0.2, top + 0.37, -0.15, 0.13, 0.03, 0.13), COL.brickCap);
      out.smoke.push(new THREE.Vector3(0.2, top + 0.4, -0.15));
    }
  } else {
    // 平らな屋上
    const ext = hs.map((nh) => (nh >= h ? 0.5 : 0.5 - INSET));
    const xR = ext[0], xL = -ext[1], zF = -ext[2], zB = ext[3];
    A.trim.add(BASE.box, M((xL + xR) / 2, top + 0.02, (zF + zB) / 2, xR - xL, 0.04, zB - zF), COL.slab);
    for (let i = 0; i < 4; i++) {
      if (hs[i] >= h) continue;
      const basis = sideBasis(i, ext[i]);
      let u0, u1;
      if (i === 0) { u0 = -zB; u1 = -zF; } else if (i === 1) { u0 = zF; u1 = zB; } else if (i === 2) { u0 = -xR; u1 = -xL; } else { u0 = xL; u1 = xR; }
      sb(A.wall, BASE.box, basis, (u0 + u1) / 2, top + 0.08, -0.025, u1 - u0, 0.16, 0.05, wallC);
      sb(A.trim, BASE.box, basis, (u0 + u1) / 2, top + 0.17, -0.025, u1 - u0 + 0.02, 0.025, 0.07, cornice);
    }
    const kd = hash3(x, z, 13);
    if (kd < 0.3) {
      for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.trim.add(BASE.box, M(lx * 0.09, top + 0.1, lz * 0.09, 0.02, 0.14, 0.02), COL.grey);
      A.trim.add(BASE.cyl12, M(0, top + 0.26, 0, 0.26, 0.2, 0.26), COL.tank);
      A.trim.add(BASE.cyl12, M(0, top + 0.37, 0, 0.2, 0.02, 0.2), shade(COL.tank, 0.85));
    } else if (kd < 0.55) {
      for (const [px, pz] of [[-0.22, 0.2], [0.05, 0.24], [0.24, -0.15]]) {
        A.trim.add(BASE.box, M(px, top + 0.08, pz, 0.09, 0.09, 0.09), COL.pot);
        A.trim.add(BASE.ico1, M(px, top + 0.18, pz, 0.16, 0.15, 0.16), hash3(x + 3, z, px * 10 | 0) < 0.5 ? COL.leaf : COL.leaf2);
      }
    } else if (kd < 0.85) {
      for (const px of [-0.3, 0.3]) A.trim.add(BASE.box, M(px, top + 0.2, 0, 0.02, 0.36, 0.02), COL.grey);
      A.trim.add(BASE.box, M(0, top + 0.37, 0, 0.62, 0.008, 0.008), COL.grey);
      out.laundry.push({ y: top + 0.37, n: 3, seed: x * 31 + z });
    } else {
      A.trim.add(BASE.box, M(0.05, top + 0.25, 0.05, 0.015, 0.42, 0.015), COL.white);
      A.trim.add(BASE.cone8, M(0.05, top + 0.46, 0.05, 0.6, 0.1, 0.6), AWNINGS[Math.floor(kd * 40) % AWNINGS.length]);
      A.trim.add(BASE.cyl12, M(0.05, top + 0.12, 0.05, 0.22, 0.015, 0.22), COL.white);
      A.trim.add(BASE.box, M(0.05, top + 0.07, 0.05, 0.02, 0.1, 0.02), COL.white);
    }
  }
  return out;
}

// ---------- 家と家のあいだの「アーチの橋」 ----------
export function buildArch(axis, wallColor, roofColor, seed) {
  const wa = new Acc();
  const A = { wall: wa, roof: new Acc(), trim: wa, glass: new Acc() }; // 壁と飾りは同じメッシュにまとめる
  const Rb = axis === 'z' ? new THREE.Matrix4().makeRotationY(-Math.PI / 2) : new THREE.Matrix4();
  const L = (m) => m.premultiply(Rb);
  const y0 = FH * 0.42, top = 2 * FH, depth = 0.84;
  const shape = new THREE.Shape();
  shape.moveTo(-0.56, y0);
  shape.lineTo(-0.56, top);
  shape.lineTo(0.56, top);
  shape.lineTo(0.56, y0);
  shape.lineTo(0.5, y0);
  shape.absellipse(0, y0, 0.5, FH * 0.5, 0, Math.PI, false);
  shape.lineTo(-0.56, y0);
  const eg = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 });
  eg.translate(0, 0, -depth / 2);
  const g = eg.index ? eg.toNonIndexed() : eg;
  A.wall.add(g, Rb.clone(), wallColor);
  // かなめ石
  A.trim.add(BASE.box, L(M(0, y0 + FH * 0.5 + 0.02, depth / 2 + 0.005, 0.08, 0.1, 0.02)), tint(wallColor, 0.6));
  A.trim.add(BASE.box, L(M(0, y0 + FH * 0.5 + 0.02, -depth / 2 - 0.005, 0.08, 0.1, 0.02)), tint(wallColor, 0.6));
  for (const si of [2, 3]) {
    const basis = sideBasis(si, depth / 2, Rb);
    windowUnit(A, basis, 0, FH + FH * 0.56, 0.26, 0.3, seed + si, {});
    sb(A.trim, BASE.box, basis, 0, top - 0.025, 0.02, 1.1, 0.05, 0.04, tint(wallColor, 0.55));
  }
  // 屋根（橋の向きにそった切妻）
  const th = 0.044;
  const hw = depth / 2 + OH;
  A.wall.add(BASE.prism, L(M(0, top, 0, 1.1, RH * (depth / 2) / 0.5, depth)), wallColor);
  const a2 = Math.atan2(RH * (depth / 2) / 0.5, depth / 2);
  const rTop = top + RH * (depth / 2) / 0.5;
  for (const sgn of [-1, 1]) {
    const ls = hw / Math.cos(a2);
    const zc = sgn * hw / 2, yc = rTop - Math.tan(a2) * hw / 2;
    A.roof.add(BASE.box, L(M(0, yc + Math.cos(a2) * th / 2, zc + sgn * Math.sin(a2) * th / 2, 1.06, th, ls, sgn * a2, 0, 0)), roofColor);
  }
  A.trim.add(BASE.box, L(M(0, rTop + 0.03, 0, 1.06, 0.035, 0.08)), shade(roofColor, 0.7));
  return A;
}

// ---------- 海の上の「鉄の橋」 ----------
export function buildIronBridge(axis) {
  const wa = new Acc();
  const A = { wall: wa, roof: new Acc(), trim: wa, glass: new Acc() }; // 壁と飾りは同じメッシュにまとめる
  const Rb = axis === 'z' ? new THREE.Matrix4().makeRotationY(-Math.PI / 2) : new THREE.Matrix4();
  const L = (m) => m.premultiply(Rb);
  A.trim.add(BASE.box, L(M(0, -0.03, 0, 1.16, 0.06, 0.46)), COL.step);
  A.trim.add(BASE.box, L(M(0, -0.075, 0, 1.16, 0.04, 0.4)), COL.ironDark);
  const ay = (xx) => 0.3 * (1 - (xx / 0.58) ** 2);
  const N = 10;
  for (const zs of [-0.21, 0.21]) {
    for (let i = 0; i < N; i++) {
      const xa = -0.58 + (i / N) * 1.16, xb = -0.58 + ((i + 1) / N) * 1.16;
      const ya = ay(xa), yb = ay(xb);
      const len = Math.hypot(xb - xa, yb - ya), ang = Math.atan2(yb - ya, xb - xa);
      A.trim.add(BASE.box, L(M((xa + xb) / 2, (ya + yb) / 2 + 0.02, zs, len + 0.01, 0.035, 0.035, 0, 0, ang)), COL.iron);
    }
    for (let i = 1; i < 6; i++) {
      const xx = -0.58 + (i / 6) * 1.16, yy = ay(xx);
      A.trim.add(BASE.box, L(M(xx, yy / 2 + 0.01, zs, 0.018, yy, 0.018)), COL.iron);
    }
    A.trim.add(BASE.box, L(M(0, 0.2, zs, 1.16, 0.02, 0.02)), COL.iron);
    for (const xx of [-0.58, 0.58]) A.trim.add(BASE.box, L(M(xx, 0.1, zs, 0.04, 0.2, 0.04)), COL.ironDark);
  }
  return A;
}
