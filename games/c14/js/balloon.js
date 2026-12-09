'use strict';
// ---------- latex balloon: shape, deformation, mesh ----------
const BALLOON_COLORS = [
  [0.86, 0.06, 0.08],   // red
  [0.98, 0.42, 0.62],   // pink
  [0.10, 0.36, 0.92],   // blue
  [0.98, 0.70, 0.04],   // yellow
  [0.18, 0.66, 0.24],   // green
  [0.98, 0.40, 0.05],   // orange
  [0.55, 0.22, 0.85],   // purple
];

class Balloon {
  constructor() {
    this.NA = 56; this.NR = 36;
    this.pos = [0, 0.2, -1.2];
    this.yaw = 1.2; this.pitch = 0.15; this.roll = 0;
    this.V = 0.5;           // air volume 0..1
    this.color = BALLOON_COLORS[0];
    this.flap = 0;          // neck flap amplitude 0..1
    this.flapPh = 0;
    this.wob = 0;           // body wobble amplitude
    this.wobPh = 0;
    this.squash = 0; this.squashV = 0;
    this.pinch = 0;         // finger pinching the neck
    this.tremble = 0;
    this.seed = Math.random() * 100;
    this.time = 0;
    const nv = this.NA * (this.NR + 1);
    this.data = new Float32Array(nv * 8);
    const idx = [];
    for (let i = 0; i < this.NA - 1; i++) for (let j = 0; j < this.NR; j++) {
      const a = i * (this.NR + 1) + j, b = a + 1, c = a + this.NR + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const gl = G.gl;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    this.icount = idx.length;
    gl.bindVertexArray(null);
    this.prof = { a: new Float32Array(this.NA), r: new Float32Array(this.NA), neck: new Float32Array(this.NA) };
  }
  get R() { return 0.062 + 0.138 * Math.sqrt(clamp(this.V, 0, 1)); }
  get infl() { return smooth(0.0, 0.42, this.V); }
  // vertical half height of the body (for resting on the floor)
  get halfH() { const k = this.infl; return this.R * (0.66 + 0.34 * k) * (1 - 0.18 * this.squash); }

  buildProfile() {
    const R = this.R, k = this.infl, P = this.prof;
    const neckR = 0.0105 + 0.002 * (1 - k), neckLen = 0.042 * (1 - this.pinch * 0.25);
    const NB = 40, NN = 8, NL = this.NA - NB - NN;
    let lastA = 0;
    for (let i = 0; i < NB; i++) {
      const th = (i / (NB - 1)) * Math.PI * 0.955;
      const back = smooth(Math.PI * 0.45, Math.PI, th);
      let rho = R * Math.sin(th) * (1 - 0.30 * back * back);
      let a = R * Math.cos(th);
      if (a < 0) a *= 1.10 + 0.10 * k;
      rho = Math.max(rho, i > 0 ? neckR * smooth(0, Math.PI * 0.15, th) : 0);
      P.a[i] = a; P.r[i] = rho; P.neck[i] = smooth(Math.PI * 0.8, Math.PI * 0.955, th);
      lastA = a;
    }
    for (let j = 0; j < NN; j++) {
      const t = (j + 1) / NN;
      P.a[NB + j] = lastA - t * neckLen; P.r[NB + j] = neckR * (1 + 0.12 * t * t); P.neck[NB + j] = 1;
    }
    const aN = lastA - neckLen, rN = neckR * 1.12;
    // rolled lip, ending inward (open mouth)
    for (let j = 0; j < NL; j++) {
      const t = (j + 1) / NL;
      const ang = t * Math.PI * 1.15;
      const lr = 0.0055;
      P.a[NB + NN + j] = aN - lr * Math.sin(ang);
      P.r[NB + NN + j] = rN + lr * (1 - Math.cos(ang)) * 0.9 - (t > 0.8 ? (t - 0.8) * 0.02 : 0);
      P.neck[NB + NN + j] = 1;
    }
  }

  // writes world-space vertices
  update(dt) {
    this.time += dt;
    this.flapPh += dt * (8.5 + 3 * this.flap) * Math.PI * 2;
    this.wobPh += dt * 2.3 * Math.PI * 2;
    // squash spring
    const acc = -90 * this.squash - 6 * this.squashV;
    this.squashV += acc * dt; this.squash += this.squashV * dt;
    this.buildProfile();
    const P = this.prof, NA = this.NA, NR = this.NR, d = this.data;
    const k = this.infl, R = this.R;
    // frame
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const F = [sy * cp, sp, -cy * cp];                 // forward (from neck to top)
    let U = v3.norm(v3.sub([0, 1, 0], v3.scale(F, F[1])));
    let S = v3.cross(F, U);
    const cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    const U2 = v3.add(v3.scale(U, cr), v3.scale(S, sr)), S2 = v3.sub(v3.scale(S, cr), v3.scale(U, sr));
    const slack = 1 - k;
    const sqz = this.squash;
    const t = this.time, seed = this.seed;
    const trem = this.tremble;
    const pos = this.pos;
    // neck flap: lateral bend of the neck end
    const fl = this.flap;
    const flx = Math.sin(this.flapPh) * fl * 0.6, fly = Math.cos(this.flapPh * 0.71) * fl * 0.45;
    const wob = this.wob * Math.sin(this.wobPh);
    const pinch = this.pinch;
    let vi = 0;
    for (let i = 0; i < NA; i++) {
      const a = P.a[i], rho0 = P.r[i], nk = P.neck[i];
      const s = i / (NA - 1);
      for (let j = 0; j <= NR; j++) {
        const ph = (j / NR) * Math.PI * 2;
        let rho = rho0;
        // slack wrinkles & folds
        if (slack > 0.01 && nk < 1) {
          const wr = Math.sin(ph * 5 + s * 7 + seed) * Math.sin(s * 11 + ph * 2 + seed * 0.7) + 0.5 * Math.sin(ph * 9 - s * 15 + seed * 1.3);
          rho *= 1 + slack * 0.11 * wr * Math.sin(s * Math.PI);
        }
        // trembling when fully stretched / pinched
        if (trem > 0) rho *= 1 + trem * 0.012 * Math.sin(t * 60 + ph * 3 + s * 5);
        let lx = Math.cos(ph) * rho, ly = Math.sin(ph) * rho, la = a;
        // flatten when slack (rests on the floor), squash spring
        const flat = (1 - 0.34 * slack) * (1 - 0.18 * sqz);
        ly *= flat; lx *= (1 + 0.18 * slack) * (1 + 0.10 * sqz);
        la *= (1 + 0.08 * sqz) * (1 + wob * 0.05 * Math.cos(ph));
        // neck bending (flap) grows towards the mouth
        if (nk > 0) {
          const bend = Math.pow(nk, 2) * clamp((-a - R * 0.7) / 0.08, 0, 1.5);
          lx += flx * 0.05 * bend; ly += fly * 0.05 * bend;
          // pinch: neck squeezed flat by a finger
          if (pinch > 0) { const pz = nk * pinch; ly *= 1 - 0.55 * pz; lx *= 1 + 0.25 * pz; }
        }
        // body wobble: off-axis sway
        lx += wob * 0.04 * R * Math.sin(s * Math.PI * 2);
        d[vi] = pos[0] + F[0] * la + S2[0] * lx + U2[0] * ly;
        d[vi + 1] = pos[1] + F[1] * la + S2[1] * lx + U2[1] * ly;
        d[vi + 2] = pos[2] + F[2] * la + S2[2] * lx + U2[2] * ly;
        d[vi + 6] = nk; d[vi + 7] = s;
        vi += 8;
      }
    }
    // normals by finite differences
    const W = NR + 1;
    const p = (i, j) => { const o = (i * W + j) * 8; return [d[o], d[o + 1], d[o + 2]]; };
    for (let i = 0; i < NA; i++) for (let j = 0; j <= NR; j++) {
      const i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, NA - 1);
      const j0 = (j - 1 + NR) % NR, j1 = (j + 1) % NR;
      const da = v3.sub(p(i1, j), p(i0, j));
      const dp = v3.sub(p(i, j1), p(i, j0));
      let n = v3.cross(dp, da);
      const l = v3.len(n);
      if (l < 1e-9) n = i < 2 ? F : v3.scale(F, -1); else n = v3.scale(n, 1 / l);
      const o = (i * W + j) * 8;
      d[o + 3] = n[0]; d[o + 4] = n[1]; d[o + 5] = n[2];
    }
    // make sure normals point outward (compare with radial direction)
    {
      const o = (Math.floor(NA * 0.3) * W) * 8;
      const rad = [d[o] - pos[0], d[o + 1] - pos[1], d[o + 2] - pos[2]];
      if (rad[0] * d[o + 3] + rad[1] * d[o + 4] + rad[2] * d[o + 5] < 0) for (let q = 0; q < d.length; q += 8) { d[q + 3] *= -1; d[q + 4] *= -1; d[q + 5] *= -1; }
    }
    const gl = G.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    // neck tip position (for air puffs)
    const last = (NA - 1) * W * 8;
    this.mouth = [d[last], d[last + 1], d[last + 2]];
    this.fwd = F;
  }
  draw() {
    const gl = G.gl;
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.icount, gl.UNSIGNED_SHORT, 0);
  }
}
