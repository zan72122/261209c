// 缶タワーの揺れ・連鎖・崩壊・積み直し
import * as THREE from 'three';
import { CAN_TYPES, DESIGNS, buildCanMesh } from './cans.js';
import { MAT, CABINET_Z } from './scene.js';
import { rng } from './textures.js';

export const STEP = 1 / 120;
const GAP = 0.02;           // タワーどうしのすき間
const A0 = 0.088;           // 最初のひと押しの揺れ（rad）
const AMAX = 0.13;          // 連鎖の最後の揺れ
const ACLIMAX = 0.16;       // 全体が大きく揺れるとき
const MU = 2.4;             // 揺れを保つ力
const KAPPA = 0.8;
const UP = new THREE.Vector3(0, 1, 0);
const RIM_TOP = { soda: 0.0272, coffee: 0.0262, food: 0.0376 };
const RIM_BOT = { soda: 0.0256, coffee: 0.0258, food: 0.0374 };

const LAYOUT = [
  ['food', 'soda', 'soda', 'coffee'],
  ['soda', 'soda', 'soda', 'soda', 'soda'],
  ['food', 'food', 'food'],
  ['soda', 'soda', 'soda', 'soda', 'soda', 'coffee'],
  ['food', 'soda', 'soda', 'soda', 'soda'],
  ['coffee', 'coffee', 'coffee', 'coffee', 'coffee'],
  ['food', 'food', 'soda', 'soda', 'soda', 'soda'],
  ['soda', 'soda', 'soda'],
  ['food', 'soda', 'coffee', 'soda', 'soda'],
  ['food', 'food', 'soda', 'coffee'],
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (e) => e * e * (3 - 2 * e);
const _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), _r = new THREE.Matrix4();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _ax = new THREE.Vector3(), _s = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

export function floorY(x, z) {
  return (x > MAT.x0 && x < MAT.x1 && z > MAT.z0 && z < MAT.z1) ? MAT.t : 0;
}

class Can {
  constructor(game, type, design, home, R) {
    this.game = game;
    this.type = type; this.T = CAN_TYPES[type]; this.home = home;
    this.mesh = buildCanMesh(type, design);
    this.state = 'stack';
    this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.prevPos = new THREE.Vector3(); this.prevQuat = new THREE.Quaternion();
    this.up = new THREE.Vector3(0, 1, 0);
    this.slotMat = new THREE.Matrix4();
    this.freq = this.T.freq[0] + R() * (this.T.freq[1] - this.T.freq[0]);
    this.yaw = R() * Math.PI * 2;
    this.jx = (R() - 0.5) * 0.004; this.jz = (R() - 0.5) * 0.004;
    this.flight = null;
    this.fAvg = 0; this.lastSnd = -1;
    this.drag = null;
    this.mass = this.T.mass;
  }
  get r() { return this.T.r; }
  get h() { return this.T.h; }
  center(out) { return out.copy(this.up).multiplyScalar(this.T.h / 2).add(this.pos); }
}

class Tower {
  constructor(i, x, z, types) {
    this.i = i; this.x = x; this.z = z;
    this.types = types; this.slotCount = types.length;
    this.cans = [];
    this.tx = 0; this.vx = 0; this.tz = 0; this.vz = 0;
    this.active = false; this.A = 0; this.order = -1; this.actT = 0;
    this.lean = 0; this.W = 6;
    this.H = 64; this.hx = new Float32Array(this.H); this.hz = new Float32Array(this.H); this.hp = 0;
    this.seed = Math.random() * 100;
    this.bx = 0; this.bz = 0;
    this.lastHit = -10; this.passKick = -1;
  }
  stackCount() { let n = 0; for (const c of this.cans) if (c.state === 'stack') n++; return n; }
  height() { let h = 0; for (const c of this.cans) h += c.T.h; return h; }
  inertia() { let I = 0, y = 0; for (const c of this.cans) { y += c.T.h * 0.5; I += c.mass * (y * y + 0.002); y += c.T.h * 0.5; } return Math.max(I, 1e-5); }
  updateW() {
    const H = Math.max(0.15, this.height());
    this.W = 2 * Math.PI * clamp(1.0 * Math.sqrt(0.45 / H), 0.72, 1.6);
  }
  push() { this.hp = (this.hp + 1) % this.H; this.hx[this.hp] = this.tx; this.hz[this.hp] = this.tz; }
  hist(lag) { const k = (this.hp - lag + this.H * 4) % this.H; return k; }
  shift(dx) { for (let i = 0; i < this.H; i++) this.hx[i] += dx; }
  reset() {
    this.tx = this.vx = this.tz = this.vz = 0; this.active = false; this.A = 0; this.order = -1; this.lean = 0;
    this.hx.fill(0); this.hz.fill(0);
  }
}

export class Game {
  constructor(RAPIER, scene, sound, hooks) {
    this.R = RAPIER; this.scene = scene; this.sound = sound; this.hooks = hooks;
    this.time = 0;
    this.towers = []; this.cans = [];
    this.heat = 0; this.heatTarget = 0;
    this.cascade = { on: false };
    this.firstTouch = false;
    this.everCascade = false;
    this.lastCollapse = -100;
    this.nextInvite = 4.0;
    this.lastInput = 0;
    this.nextHint = 0;
    this.ballSpawned = false;
    this.pairSnd = new Float32Array(16).fill(-1);
    this.colMap = new Map();
    this.bounds = null;
    this.complete = true;
    this.shake = 0;
    this._initPhysics();
    this._build();
  }

  // ------------------------------------------------------------ 物理
  _initPhysics() {
    const R = this.R;
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    this.eq = new R.EventQueue(true);
    const fixed = (desc, kind) => { const c = this.world.createCollider(desc); this.colMap.set(c.handle, { kind }); return c; };
    fixed(R.ColliderDesc.cuboid(10, 0.5, 10).setTranslation(0, -0.5, 0).setFriction(0.55).setRestitution(0.2), 'floor');
    fixed(R.ColliderDesc.cuboid(10, 0.6, 0.5).setTranslation(0, 0.6, CABINET_Z - 0.5).setFriction(0.3).setRestitution(0.3), 'wall');
    fixed(R.ColliderDesc.cuboid((MAT.x1 - MAT.x0) / 2, MAT.t / 2, (MAT.z1 - MAT.z0) / 2)
      .setTranslation((MAT.x0 + MAT.x1) / 2, MAT.t / 2, (MAT.z0 + MAT.z1) / 2).setFriction(0.9).setRestitution(0.05), 'mat');
    this.wallColliders = [];
  }

  setBounds(fl, fr, bl, br) {
    const R = this.R;
    for (const c of this.wallColliders) { this.colMap.delete(c.handle); this.world.removeCollider(c, false); }
    this.wallColliders = [];
    this.bounds = { fl, fr, bl, br };
    const T = 0.2, Hh = 0.5;
    const wall = (a, b, outward) => {
      const mid = _v.copy(a).add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b) + 0.4;
      const ang = Math.atan2(b.x - a.x, b.z - a.z); // z軸方向に対する角度
      mid.addScaledVector(outward, T);
      const q = new THREE.Quaternion().setFromAxisAngle(UP, ang);
      const d = R.ColliderDesc.cuboid(T, Hh, len / 2).setTranslation(mid.x, Hh, mid.z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setFriction(0.3).setRestitution(0.35)
        .setCollisionGroups((0x0002 << 16) | 0xffff);
      const c = this.world.createCollider(d);
      this.colMap.set(c.handle, { kind: 'wall' });
      this.wallColliders.push(c);
    };
    const outL = new THREE.Vector3(-(bl.z - fl.z), 0, bl.x - fl.x).normalize();
    if (outL.x > 0) outL.negate();
    const outR = new THREE.Vector3(-(br.z - fr.z), 0, br.x - fr.x).normalize();
    if (outR.x < 0) outR.negate();
    wall(bl, fl, outL);
    wall(br, fr, outR);
    wall(fl, fr, new THREE.Vector3(0, 0, 1));
  }

  inside(x, z, m = 0) {
    const B = this.bounds; if (!B) return true;
    if (z > B.fl.z - m || z < CABINET_Z + m) return false;
    return x > this._lineX(B.bl, B.fl, z) + m && x < this._lineX(B.br, B.fr, z) - m;
  }

  clampInside(p, m) {
    const B = this.bounds; if (!B) return p;
    p.z = Math.min(p.z, B.fl.z - m);
    p.z = Math.max(p.z, CABINET_Z + m);
    const xl = this._lineX(B.bl, B.fl, p.z) + m, xr = this._lineX(B.br, B.fr, p.z) - m;
    p.x = clamp(p.x, xl, xr);
    return p;
  }
  _lineX(a, b, z) { const k = (z - a.z) / (b.z - a.z || 1e-6); return a.x + (b.x - a.x) * k; }

  _makeBody(obj, kinematic, shapeDesc) {
    const R = this.R;
    const bd = (kinematic ? R.RigidBodyDesc.kinematicPositionBased() : R.RigidBodyDesc.dynamic())
      .setTranslation(obj.pos.x, obj.pos.y, obj.pos.z)
      .setRotation({ x: obj.quat.x, y: obj.quat.y, z: obj.quat.z, w: obj.quat.w })
      .setLinearDamping(0.12).setAngularDamping(0.26).setCcdEnabled(true);
    obj.body = this.world.createRigidBody(bd);
    obj.collider = this.world.createCollider(shapeDesc
      .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(0.05), obj.body);
    this.colMap.set(obj.collider.handle, { kind: obj.isBall ? 'ball' : 'can', obj });
  }

  // ------------------------------------------------------------ 組み立て
  _build() {
    const R = rng(12);
    const d = { soda: 0, coffee: 0, food: 0 };
    const order = {
      soda: [...DESIGNS.soda].sort(() => R() - 0.5), coffee: DESIGNS.coffee, food: [...DESIGNS.food].sort(() => R() - 0.5),
    };
    // 並べる位置
    const radii = LAYOUT.map((L) => Math.max(...L.map((t) => CAN_TYPES[t].r)));
    const xs = []; let x = 0;
    for (let i = 0; i < LAYOUT.length; i++) {
      if (i > 0) x += radii[i - 1] + radii[i] + GAP;
      xs.push(x);
    }
    const mid = (xs[0] + xs[xs.length - 1]) / 2;
    LAYOUT.forEach((types, i) => {
      const tw = new Tower(i, xs[i] - mid, (R() - 0.5) * 0.01, types);
      this.towers.push(tw);
      for (const type of types) {
        const list = order[type];
        const design = list[d[type]++ % list.length];
        const c = new Can(this, type, design, tw, R);
        this.scene.add(c.mesh);
        tw.cans.push(c);
        this.cans.push(c);
      }
      tw.updateW();
    });
    for (const tw of this.towers) this._chain(tw);
    for (const c of this.cans) {
      this._poseFromSlot(c);
      c.prevPos.copy(c.pos); c.prevQuat.copy(c.quat);
      const T = c.T;
      this._makeBody(c, true, this.R.ColliderDesc.roundCylinder(T.h / 2 - 0.0035, T.r - 0.0025, 0.0025)
        .setTranslation(0, T.h / 2, 0).setMass(T.mass).setFriction(0.45).setRestitution(0.28));
      c.blob = this.hooks.makeBlob();
    }
    this.rowHalf = (xs[xs.length - 1] - xs[0]) / 2 + 0.05;
  }

  _poseFromSlot(c) {
    c.slotMat.decompose(c.pos, c.quat, _s);
    c.up.set(0, 1, 0).applyQuaternion(c.quat);
  }

  // タワーの各缶の姿勢（縁を支点にした揺れの連なり）
  _chain(tw) {
    const n = tw.cans.length;
    if (!n) return;
    _m.makeTranslation(tw.x, 0, tw.z);
    for (let k = 0; k < n; k++) {
      const c = tw.cans[k];
      const hk = tw.hist(Math.round(k * 1.6));
      const w = n === 1 ? 1 : (k === 0 ? 0.45 : 0.65 / (n - 1));
      const ax = (tw.hx[hk] + tw.bx) * w, az = (tw.hz[hk] + tw.bz) * w;
      const mag = Math.hypot(ax, az);
      if (mag > 1e-7) {
        const dx = ax / mag, dz = az / mag;
        const rp = k === 0 ? RIM_BOT[c.type] : Math.min(RIM_TOP[tw.cans[k - 1].type], RIM_BOT[c.type]);
        _t.makeTranslation(dx * rp, 0, dz * rp); _m.multiply(_t);
        _ax.set(dz, 0, -dx); _r.makeRotationAxis(_ax, mag); _m.multiply(_r);
        _t.makeTranslation(-dx * rp, 0, -dz * rp); _m.multiply(_t);
      }
      _t.makeTranslation(c.jx, 0, c.jz); _m.multiply(_t);
      _r.makeRotationY(c.yaw);
      c.slotMat.multiplyMatrices(_m, _r);
      _t.makeTranslation(0, c.T.h, 0); _m.multiply(_t);
    }
  }

  // ------------------------------------------------------------ 操作の入口
  standing() { return this.towers.filter((t) => t.stackCount() > 0); }

  pushTower(tw, dir, strength = 1) {
    this.firstTouch = true;
    if (!tw.stackCount()) return;
    if (this.cascade.on) {
      tw.vx += dir * tw.W * 0.03 * strength;
      if (!tw.active && this.cascade.phase === 'spread') this._activate(tw, null);
      return;
    }
    this._startCascade(tw, dir, strength);
  }

  nudge(tw, dir, amt) { tw.vx += dir * tw.W * amt; }

  _startCascade(tw, dir, strength = 1) {
    const st = this.standing();
    const idx = st.indexOf(tw);
    const far = Math.max(idx, st.length - 1 - idx, 1);
    this.cascade = {
      on: true, phase: 'spread', t0: this.time, count: 0, lastAct: this.time,
      gain: Math.pow(AMAX / A0, 1 / far), tc: 0, passes: [], ended: false,
    };
    this.everCascade = true;
    this._activate(tw, null);
    tw.vx += dir * tw.W * A0 * 0.75 * clamp(strength, 0.6, 1.4);
  }

  _activate(tw, from) {
    const C = this.cascade;
    tw.active = true;
    tw.order = C.count++;
    tw.A = from ? Math.min(AMAX, from.A * C.gain) : A0;
    tw.actT = this.time;
    C.lastAct = this.time;
    const top = tw.cans[tw.cans.length - 1];
    this.sound.note(tw.order, 0.85, this._pan(tw.x), 'alu');
    if (top) this.hooks.glint(top.center(_v).addScaledVector(top.up, top.h * 0.5), 0.09, 0.6);
  }

  _pan(x) { return clamp(x / 0.7, -0.9, 0.9); }

  // ------------------------------------------------------------ 1ステップ
  step(dt) {
    this.time += dt;
    const t = this.time;
    // 誘い・自動のきっかけ
    if (!this.everCascade) {
      if (!this.firstTouch && t > this.nextInvite) {
        this.nextInvite = t + 3.6 + Math.random() * 1.5;
        const st = this.standing();
        const tw = st[Math.floor(Math.random() * st.length)];
        if (tw) {
          this.nudge(tw, Math.random() < 0.5 ? -1 : 1, 0.018);
          const top = tw.cans[tw.cans.length - 1];
          this.hooks.glint(top.center(_v).addScaledVector(top.up, top.h * 0.5), 0.07, 0.7);
          this.sound.clink(top.freq * 1.5, 0.12, this._pan(tw.x), 'alu');
        }
      }
      if (!this.ballSpawned && t > 13) this.spawnBall();
    }

    // 崩れたあと、しばらく触られていなければ「もどせるよ」のきらり
    if (!this.complete && !this.cascade.on && t - this.lastInput > 6 && t - this.lastCollapse > 5 && t > this.nextHint) {
      this.nextHint = t + 2.6 + Math.random() * 1.6;
      const free = this.cans.filter((c) => c.state === 'free' && !c.drag && c.pos.y < 0.06);
      const c = free[Math.floor(Math.random() * free.length)];
      if (c) {
        this.hooks.glint(c.center(_v).addScaledVector(c.up, c.h * 0.45), 0.08, 0.7);
        const end = _v2.copy(c.up).multiplyScalar(c.h * 0.95).add(c.pos);
        c.body.applyImpulseAtPoint({ x: 0, y: c.mass * 0.32, z: 0 }, { x: end.x, y: end.y, z: end.z }, true);
        this.sound.clink(c.freq * 1.4, 0.1, this._pan(c.pos.x), c.T.mat);
      }
    }

    // 揺れの積分
    for (const tw of this.towers) {
      if (!tw.cans.length) continue;
      const W = tw.W;
      const ze = tw.active ? 0.012 : 0.085;
      let ax = -W * W * tw.tx - 2 * ze * W * tw.vx;
      let az = -W * W * (tw.tz - tw.lean) - 2 * 0.1 * W * tw.vz;
      if (tw.active) {
        const A2 = tw.A * tw.A, E = tw.tx * tw.tx + (tw.vx / W) * (tw.vx / W);
        ax += MU * clamp((A2 - E) / A2, -2, 1) * tw.vx;
        az += Math.sin(t * 5.1 + tw.seed) * W * W * 0.003 * (0.5 + this.heat);
      }
      tw.vx += ax * dt; tw.tx += tw.vx * dt;
      tw.vz += az * dt; tw.tz += tw.vz * dt;
      tw.bx = 0.0016 * Math.sin(t * 0.73 + tw.seed) + 0.0007 * Math.sin(t * 1.91 + tw.seed * 2.1);
      tw.bz = 0.0011 * Math.sin(t * 0.57 + tw.seed * 1.3);
      tw.push();
      this._chain(tw);
    }
    // 姿勢の更新（積まれている缶）
    for (const tw of this.towers) {
      for (const c of tw.cans) {
        if (c.state !== 'stack') continue;
        c.prevPos.copy(c.pos); c.prevQuat.copy(c.quat);
        this._poseFromSlot(c);
      }
    }
    this._contacts();
    this._cascadeUpdate(dt);

    // 飛んで戻る缶
    for (const c of this.cans) {
      if (c.state !== 'flying') continue;
      this._flight(c, dt);
    }
    // キネマティックの目標を物理へ
    for (const c of this.cans) {
      if (c.state === 'stack' || c.state === 'flying') {
        c.body.setNextKinematicTranslation(c.pos);
        c.body.setNextKinematicRotation(c.quat);
      } else if (c.drag) {
        this._dragStep(c);
      }
    }
    if (this.ball && this.ball.drag) this._dragStep(this.ball);
    if (this.ball && this.ball.entering && this.inside(this.ball.pos.x, this.ball.pos.z, 0.06)) {
      this.ball.entering = false;
      this.ball.collider.setCollisionGroups((0x0001 << 16) | 0xffff);
    }

    this.world.step(this.eq);
    this.eq.drainContactForceEvents((ev) => {
      const a = this.colMap.get(ev.collider1()), b = this.colMap.get(ev.collider2());
      if (a && b) this._impact(a, b, ev.totalForceMagnitude());
    });

    // 自由な缶・ボールの姿勢
    let roll = 0;
    for (const c of this.cans) {
      if (c.state !== 'free') continue;
      this._readBody(c);
      if (c.up.y < 0.6 && c.pos.y < 0.06) {
        const w = c.body.angvel();
        roll += Math.abs(w.x * c.up.x + w.y * c.up.y + w.z * c.up.z) * c.r;
      }
      c.fAvg *= 0.9;
    }
    if (this.ball) {
      this._readBody(this.ball);
      const w = this.ball.body.angvel();
      if (this.ball.pos.y < 0.05) roll += Math.hypot(w.x, w.y, w.z) * this.ball.r * 0.6;
      this.ball.fAvg *= 0.9;
    }
    this.rollLevel = roll;

    // 熱量
    if (this.cascade.on) {
      const st = this.standing();
      const act = st.filter((x) => x.active).length;
      this.heatTarget = this.cascade.phase === 'climax' ? 1 : 0.18 + 0.55 * act / Math.max(1, st.length);
    } else if (this.complete) {
      this.heatTarget = 0;
    } else {
      this.heatTarget = 0.42;
    }
    const k = this.heatTarget > this.heat ? 1.6 : 0.25;
    this.heat += (this.heatTarget - this.heat) * (1 - Math.exp(-dt * k));
    this.shake *= Math.exp(-dt * 3.5);
  }

  _readBody(o) {
    o.prevPos.copy(o.pos);
    const p = o.body.translation(), q = o.body.rotation(), lv = o.body.linvel();
    o.pos.set(p.x, p.y, p.z); o.quat.set(q.x, q.y, q.z, q.w);
    o.spd = Math.hypot(lv.x, lv.z);
    o.up.set(0, 1, 0).applyQuaternion(o.quat);
  }

  // ------------------------------------------------------------ となりのタワーとの接触
  _contacts() {
    const T = this.towers;
    for (let i = 0; i < T.length - 1; i++) {
      const A = T[i], B = T[i + 1];
      if (!A.cans.length || !B.cans.length) continue;
      let pen = 0, hc = 0, px = 0, pz = 0, any = false;
      for (const ca of A.cans) {
        if (ca.state !== 'stack') continue;
        const ax0 = ca.pos.x, ax1 = ca.pos.x + ca.up.x * ca.h;
        const ay0 = ca.pos.y, ay1 = ca.pos.y + ca.up.y * ca.h;
        const maxX = Math.max(ax0, ax1) + ca.r;
        for (const cb of B.cans) {
          if (cb.state !== 'stack') continue;
          const by0 = cb.pos.y, by1 = cb.pos.y + cb.up.y * cb.h;
          const lo = Math.max(ay0, by0), hi = Math.min(ay1, by1);
          if (hi - lo < 0.005) continue;
          const minX = Math.min(cb.pos.x, cb.pos.x + cb.up.x * cb.h) - cb.r;
          const p = maxX - minX;
          if (!any || p > pen) { pen = p; hc = (lo + hi) / 2; px = (maxX + minX) / 2; pz = (ca.pos.z + cb.pos.z) / 2; any = true; }
        }
      }
      if (!any || pen <= 0) continue;
      const IA = A.inertia(), IB = B.inertia();
      const wA = (1 / IA) / (1 / IA + 1 / IB), wB = 1 - wA;
      const h = Math.max(0.05, KAPPA * hc);
      const dth = pen / h;
      A.tx -= dth * wA; B.tx += dth * wB;
      A.shift(-dth * wA); B.shift(dth * wB);
      const relV = h * (A.vx - B.vx);
      if (relV > 0) {
        const e = this.cascade.on && this.cascade.phase === 'climax' ? 0.45 : 0.32;
        const dv = (1 + e) * relV / h;
        A.vx -= dv * wA; B.vx += dv * wB;
        this._towerTouch(A, B, relV, _v2.set(px, hc, pz));
      }
    }
  }

  _towerTouch(A, B, relV, point) {
    const t = this.time;
    let activated = false;
    if (this.cascade.on && this.cascade.phase === 'spread') {
      if (A.active && !B.active) { this._activate(B, A); activated = true; }
      else if (B.active && !A.active) { this._activate(A, B); activated = true; }
    }
    if (!activated && t - this.pairSnd[A.i] > 0.085 && relV > 0.012) {
      this.pairSnd[A.i] = t;
      const v = clamp(relV / 0.25, 0.08, 0.7);
      const top = A.cans[A.cans.length - 1];
      this.sound.clink((top ? top.freq : 1500) * (0.92 + Math.random() * 0.16), v * 0.55, this._pan(point.x), 'alu');
      if (relV > 0.06) this.hooks.glint(point, 0.05 + v * 0.05, 0.35);
    } else if (activated) {
      this.pairSnd[A.i] = t;
      this.hooks.glint(point, 0.1, 0.5);
    }
  }

  // ------------------------------------------------------------ 連鎖の進行
  _cascadeUpdate(dt) {
    const C = this.cascade;
    if (!C.on) return;
    const t = this.time;
    const st = this.standing();
    if (!st.length) { this.cascade = { on: false }; return; }
    if (C.phase === 'spread') {
      // 届かないときは床を伝わる振動で次へ
      for (let i = 0; i < st.length; i++) {
        const tw = st[i];
        if (!tw.active) continue;
        for (const j of [i - 1, i + 1]) {
          const nb = st[j];
          if (!nb || nb.active) continue;
          const adjacent = Math.abs(nb.i - tw.i) === 1;
          if (t - tw.actT > (adjacent ? 1.45 : 0.9)) {
            const dir = Math.sign(nb.x - tw.x);
            nb.vx += dir * nb.W * 0.05;
            this._activate(nb, tw);
            this.sound.thud(0.4, this._pan(nb.x));
          }
        }
      }
      if (st.every((x) => x.active) && t - C.lastAct > 1.25) {
        C.phase = 'climax'; C.tc = 0;
        C.startA = st.map((x) => x.A);
        C.passDur = 0.15 * st.length + 0.35;
        for (const tw of st) tw.passKick = -1;
      }
    } else if (C.phase === 'climax') {
      C.tc += dt;
      const P = C.passDur;
      const end = 0.3 + P * 2 + 0.45;
      st.forEach((tw, i) => {
        tw.A = C.startA[i] + (ACLIMAX - C.startA[i]) * smooth(clamp(C.tc / (P * 1.2), 0, 1));
        tw.lean = 0.07 * smooth(clamp((C.tc - 0.3) / (end - 0.3), 0, 1));
      });
      // 端から端へ、大きな揺れが順番に走る（往復）
      const passes = [[0.3, 1], [0.3 + P + 0.1, -1]];
      passes.forEach(([s, dir], pi) => {
        const f = (C.tc - s) / P;
        if (f < 0 || f > 1.05) return;
        const n = st.length;
        st.forEach((tw, i) => {
          const pos = dir > 0 ? i / Math.max(1, n - 1) : 1 - i / Math.max(1, n - 1);
          if (f >= pos && tw.passKick < pi) {
            tw.passKick = pi;
            tw.vx += dir * tw.W * 0.07;
            const note = pi === 0 ? 2 + Math.round(pos * 7) : 9 - Math.round(pos * 7) + 1;
            this.sound.note(note, 0.7, this._pan(tw.x), 'alu');
            const top = tw.cans[tw.cans.length - 1];
            if (top) this.hooks.glint(top.center(_v).addScaledVector(top.up, top.h * 0.5), 0.12, 0.5);
            this.shake = Math.max(this.shake, 0.25 + pi * 0.2);
          }
        });
      });
      if (C.tc > end) this.collapse();
    }
  }

  // ------------------------------------------------------------ 一斉に倒れる
  collapse() {
    this.cascade = { on: false };
    this.lastCollapse = this.time;
    this.complete = false;
    const cx = new THREE.Vector3();
    let n = 0;
    for (const tw of this.towers) {
      const m = tw.cans.length;
      const side = Math.sign(tw.tx) || (Math.random() < 0.5 ? -1 : 1);
      const fan = clamp(tw.x / (this.rowHalf || 0.5), -1, 1); // 外側へ扇のように広がる
      tw.cans.forEach((c, k) => {
        const frac = (k + 1) / m;
        const v = _v.copy(c.pos).sub(c.prevPos).multiplyScalar(1 / STEP);
        if (c.state === 'flying') v.set(0, 0, 0);
        v.x += (side * 0.25 + fan * 0.85) * (0.25 + 0.75 * frac) * (0.6 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.3;
        v.z += (0.45 + 1.3 * frac) * (0.6 + Math.random() * 0.75);
        v.y += 0.1 + 0.35 * frac * Math.random();
        const hv = _v2.set(v.x, 0, v.z);
        const w = new THREE.Vector3().crossVectors(UP, hv).multiplyScalar((4.5 + 4 * frac) / Math.max(0.2, hv.length()));
        w.y += (Math.random() - 0.5) * 14;
        this._free(c, v, w);
        cx.add(c.pos); n++;
      });
      tw.cans = [];
      tw.reset();
    }
    if (n) cx.multiplyScalar(1 / n);
    this.sound.whoosh(0.8);
    this.sound.chime([0, 2, 4, 5, 7], 0.06, 0.7);
    this.shake = 1;
    this.hooks.collapse(cx);
  }

  _free(c, v, w) {
    c.state = 'free';
    c.flight = null;
    c.body.setBodyType(this.R.RigidBodyType.Dynamic, true);
    c.body.setLinvel({ x: v.x, y: v.y, z: v.z }, true);
    c.body.setAngvel({ x: w.x, y: w.y, z: w.z }, true);
  }

  // ------------------------------------------------------------ 缶を元のタワーへもどす
  returnCan(c, delay = 0) {
    if (c.state !== 'free' || c.drag) return false;
    if (delay > 0) { c.pendingReturn = this.time + delay; return true; }
    const tw = c.home;
    c.state = 'flying';
    c.body.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true);
    tw.cans.push(c);
    tw.updateW();
    this._chain(tw);
    const tp = _v.setFromMatrixPosition(c.slotMat);
    const dist = tp.distanceTo(c.pos);
    c.flight = {
      t: 0, dur: 0.5 + Math.min(0.3, dist * 0.25), h: 0.1 + Math.min(0.25, dist * 0.3),
      from: c.pos.clone(), fromQ: c.quat.clone(), spin: (Math.random() < 0.5 ? -1 : 1) * Math.PI * 2,
    };
    this.sound.hop(this._pan(c.pos.x), tw.cans.length);
    this.firstTouch = true;
    return true;
  }

  _flight(c, dt) {
    const f = c.flight;
    f.t += dt;
    const e = clamp(f.t / f.dur, 0, 1);
    const s = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
    c.prevPos.copy(c.pos); c.prevQuat.copy(c.quat);
    c.slotMat.decompose(_v, _q, _s);
    c.pos.copy(f.from).lerp(_v, s);
    c.pos.y += f.h * 4 * e * (1 - e);
    c.quat.copy(f.fromQ).slerp(_q, s);
    _q2.setFromAxisAngle(UP, f.spin * (1 - s));
    c.quat.premultiply(_q2);
    c.up.set(0, 1, 0).applyQuaternion(c.quat);
    if (e >= 1) {
      c.state = 'stack';
      c.flight = null;
      const tw = c.home;
      const k = tw.cans.indexOf(c);
      this.sound.clink(c.freq, 0.5, this._pan(tw.x), c.T.mat);
      this.sound.note(Math.min(11, k + 2), 0.35, this._pan(tw.x), 'alu');
      tw.vx += (Math.random() - 0.5) * tw.W * 0.012;
      this.hooks.glint(c.center(_v).addScaledVector(c.up, c.h * 0.5), 0.06, 0.4);
      this._checkComplete();
    }
  }

  _checkComplete() {
    for (const tw of this.towers) {
      if (tw.cans.length !== tw.slotCount) return;
      for (const c of tw.cans) if (c.state !== 'stack') return;
    }
    if (!this.complete) {
      this.complete = true;
      this.sound.chime([5, 4, 2, 0, 2, 4, 7], 0.09, 0.45);
      this.hooks.complete();
    }
  }

  // ------------------------------------------------------------ ドラッグ
  startDrag(o, planeY) { o.drag = { target: o.pos.clone(), y: planeY }; o.body.wakeUp(); }
  moveDrag(o, p) { if (o.drag) o.drag.target.copy(p); }
  endDrag(o) { o.drag = null; }
  _dragStep(o) {
    const d = o.drag;
    const c = o.isBall ? o.pos : o.center(_v2);
    const tgt = this.clampInside(_v.copy(d.target), 0.05);
    const vx = clamp((tgt.x - c.x) * 12, -2.6, 2.6), vz = clamp((tgt.z - c.z) * 12, -2.6, 2.6);
    const lv = o.body.linvel();
    o.body.setLinvel({ x: vx, y: Math.min(lv.y, 0.5), z: vz }, true);
  }

  // ------------------------------------------------------------ 衝突音・タワーへの衝撃
  _impact(a, b, f) {
    const t = this.time;
    const dyn = (x) => x.obj && (x.kind === 'ball' || x.obj.state === 'free');
    const stack = (x) => x.kind === 'can' && x.obj.state === 'stack';
    for (const [p, q] of [[a, b], [b, a]]) {
      if (!dyn(p)) continue;
      const o = p.obj;
      const accel = f / o.mass;
      const isNew = f > o.fAvg * 2.0 + o.mass * 9.81 * 2.5;
      o.fAvg = Math.max(o.fAvg, f);
      if (isNew && t - o.lastSnd > 0.055 && accel > 220) {
        o.lastSnd = t;
        const vol = clamp((accel - 200) / 2400, 0.04, 1);
        const pan = this._pan(o.pos.x);
        // 強くぶつかった瞬間、金属がきらっと光る
        if (vol > 0.45 && t - (this.lastImpactGlint || 0) > 0.07 && !o.isBall) {
          this.lastImpactGlint = t;
          this.hooks.glint(o.center(_v).addScaledVector(o.up, (Math.random() - 0.5) * o.h * 0.8), 0.05 + vol * 0.05, 0.35);
        }
        if (q.kind === 'floor') {
          this.sound.thud(vol * 0.7, pan);
          if (!o.isBall) this.sound.clink(o.freq * (0.95 + Math.random() * 0.1), vol * 0.55, pan, o.T.mat);
        } else if (q.kind === 'mat') {
          this.sound.thud(vol * 0.45, pan);
        } else if (q.kind === 'wall') {
          this.sound.thud(vol * 0.6, pan);
          if (!o.isBall) this.sound.clink(o.freq, vol * 0.4, pan, o.T.mat);
        } else if (q.kind === 'can' || q.kind === 'ball') {
          if (!o.isBall) this.sound.clink(o.freq * (0.96 + Math.random() * 0.08), vol * 0.6, pan, o.T.mat);
          else this.sound.thud(vol * 0.5, pan);
        }
      }
      // 積まれたタワーに当たった
      if (stack(q)) {
        const tw = q.obj.home;
        const lv = o.body.linvel();
        const sp = Math.max(o.spd || 0, Math.hypot(lv.x, lv.z));
        if (sp > 0.12 && t - tw.lastHit > 0.3) {
          tw.lastHit = t;
          const dir = Math.sign(tw.x - o.pos.x) || 1;
          // 積み直しの途中で勝手に連鎖しないよう、全部そろっているときだけ
          if (!this.cascade.on && this.complete && sp > (o.isBall ? 0.4 : 0.6) && t - this.lastCollapse > 1.2) {
            this.pushTower(tw, dir, clamp(sp / 1.0, 0.7, 1.3));
            this.firstTouch = true;
          } else {
            this.nudge(tw, dir, Math.min(0.03, sp * 0.02));
          }
          this.sound.clink(q.obj.freq, clamp(sp, 0.15, 0.8) * 0.6, this._pan(tw.x), q.obj.T.mat);
        }
      }
    }
  }

  // ------------------------------------------------------------ ボール
  makeBall(mesh) {
    const b = {
      isBall: true, mesh, r: 0.034, mass: 0.05, pos: new THREE.Vector3(5, 0.034, 0), quat: new THREE.Quaternion(),
      prevPos: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), fAvg: 0, lastSnd: -1, drag: null, entering: false,
    };
    b.center = (out) => out.copy(b.pos);
    this.ballProto = b;
  }

  spawnBall() {
    if (this.ballSpawned || !this.bounds) return;
    this.ballSpawned = true;
    const b = this.ballProto;
    const st = this.standing();
    const target = st[st.length - 1] || this.towers[this.towers.length - 1];
    const z0 = 0.16;
    const xEdge = this._lineX(this.bounds.br, this.bounds.fr, z0);
    b.pos.set(xEdge + 0.12, b.r, z0);
    const R = this.R;
    this._makeBody(b, false, R.ColliderDesc.ball(b.r).setMass(b.mass).setFriction(0.8).setRestitution(0.55));
    b.body.setAngularDamping(0.25);
    b.body.setLinearDamping(0.15);
    b.collider.setCollisionGroups((0x0001 << 16) | 0xfffd);
    b.entering = true;
    const dir = _v.set(target.x + 0.02 - b.pos.x, 0, target.z + 0.01 - b.pos.z).normalize();
    const sp = 1.05;
    b.body.setLinvel({ x: dir.x * sp, y: 0, z: dir.z * sp }, true);
    const w = _v2.crossVectors(UP, dir).multiplyScalar(sp / b.r);
    b.body.setAngvel({ x: w.x, y: w.y, z: w.z }, true);
    this.scene.add(b.mesh);
    b.blob = this.hooks.makeBlob();
    this.ball = b;
  }

  kickBall(dirScreen) {
    const b = this.ball; if (!b) return;
    const d = _v.set(dirScreen.x, 0, dirScreen.z).normalize();
    b.body.setLinvel({ x: d.x * 1.1, y: 0.4, z: d.z * 1.1 }, true);
    this.sound.thud(0.35, this._pan(b.pos.x));
  }
}
