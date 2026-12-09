// 光のほこり・きらめき・接地影
import * as THREE from 'three';
import { blobTexture, dotTexture, glintTexture } from './textures.js';

// ---------------------------------------------------------------- 差し込む光の中を漂うほこり
export class Dust {
  constructor(scene, sun) {
    this.sun = sun;
    this.N = 320;
    const pos = new Float32Array(this.N * 3), col = new Float32Array(this.N * 3);
    this.vel = new Float32Array(this.N * 3);
    this.ph = new Float32Array(this.N);
    for (let i = 0; i < this.N; i++) {
      this._spawn(pos, i, true);
      this.ph[i] = Math.random() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo = g;
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.0055, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this._v = new THREE.Vector3();
    this._d = new THREE.Vector3();
  }
  _spawn(p, i, any) {
    p[i * 3] = -1.3 + Math.random() * 2.6;
    p[i * 3 + 1] = any ? 0.02 + Math.random() * 1.1 : 1.1;
    p[i * 3 + 2] = -0.38 + Math.random() * 1.2;
  }
  stir(center, power) {
    for (let i = 0; i < this.N; i++) {
      const p = this.geo.attributes.position.array;
      const dx = p[i * 3] - center.x, dz = p[i * 3 + 2] - center.z;
      const d = Math.sqrt(dx * dx + dz * dz) + 0.1;
      const f = power / (d * 3);
      this.vel[i * 3] += (dx / d) * f * 0.06 + (Math.random() - 0.5) * f * 0.05;
      this.vel[i * 3 + 1] += f * 0.06 * Math.random();
      this.vel[i * 3 + 2] += (dz / d) * f * 0.06;
    }
  }
  update(dt, t, heat) {
    const p = this.geo.attributes.position.array, c = this.geo.attributes.color.array;
    const sp = this.sun.position, dir = this._d.copy(this.sun.target.position).sub(sp).normalize();
    const cosA = Math.cos(this.sun.angle), cosB = Math.cos(this.sun.angle * 0.8);
    const bright = 0.35 + heat * 0.55;
    for (let i = 0; i < this.N; i++) {
      const k = i * 3, ph = this.ph[i];
      const vx = this.vel[k], vy = this.vel[k + 1], vz = this.vel[k + 2];
      p[k] += (Math.sin(t * 0.13 + ph) * 0.006 + vx) * dt;
      p[k + 1] += (Math.sin(t * 0.21 + ph * 1.7) * 0.004 - 0.0015 + vy) * dt;
      p[k + 2] += (Math.cos(t * 0.11 + ph * 0.7) * 0.006 + vz) * dt;
      const damp = Math.exp(-dt * 0.9);
      this.vel[k] *= damp; this.vel[k + 1] = this.vel[k + 1] * damp; this.vel[k + 2] *= damp;
      if (p[k + 1] < 0.01 || p[k + 1] > 1.3 || Math.abs(p[k]) > 1.5 || p[k + 2] < -0.39 || p[k + 2] > 0.9) {
        this._spawn(p, i, true);
        this.vel[k] = this.vel[k + 1] = this.vel[k + 2] = 0;
      }
      // 光の円錐の中だけ光る
      this._v.set(p[k] - sp.x, p[k + 1] - sp.y, p[k + 2] - sp.z).normalize();
      const ca = this._v.dot(dir);
      let lit = (ca - cosA) / (cosB - cosA);
      lit = lit < 0 ? 0 : lit > 1 ? 1 : lit;
      const tw = 0.55 + 0.45 * Math.sin(t * (1.3 + (ph % 1.7)) + ph);
      const v = lit * tw * bright;
      c[k] = v; c[k + 1] = v * 0.93; c[k + 2] = v * 0.8;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- きらり（金属の反射のきらめき）
export class Glints {
  constructor(scene) {
    this.pool = [];
    const tex = glintTexture();
    for (let i = 0; i < 24; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, color: 0xffffff,
      }));
      s.visible = false;
      s.renderOrder = 10;
      scene.add(s);
      this.pool.push({ s, t: 0, dur: 1, size: 0.05, rot: 0 });
    }
    this.i = 0;
  }
  spawn(pos, size = 0.06, dur = 0.5) {
    const g = this.pool[this.i++ % this.pool.length];
    g.s.position.copy(pos);
    g.t = 0; g.dur = dur; g.size = size; g.rot = Math.random() * 0.8;
    g.s.visible = true;
  }
  update(dt) {
    for (const g of this.pool) {
      if (!g.s.visible) continue;
      g.t += dt;
      const k = g.t / g.dur;
      if (k >= 1) { g.s.visible = false; continue; }
      const e = Math.sin(k * Math.PI);
      g.s.scale.setScalar(g.size * (0.3 + e));
      g.s.material.opacity = e;
      g.s.material.rotation = g.rot + k * 0.6;
    }
  }
}

// ---------------------------------------------------------------- 接地のやわらかい影
export class Blobs {
  constructor(scene) {
    this.tex = blobTexture();
    this.geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.scene = scene;
  }
  make() {
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({
      map: this.tex, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.5,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    m.renderOrder = 1;
    this.scene.add(m);
    return m;
  }
}
