'use strict';
// ---------- game: states, camera, input, hint, scene assembly ----------
const STOPS = [-1.3, -5.0, -10.5, -16.0];
const LAUNCH_Z = -15.2;      // once the balloon rests beyond this, the next release flies out of the window

const Game = {
  t: 0, state: 'ready', st: 0,
  init() {
    const cv = document.getElementById('gl');
    this.cv = cv;
    const gl = G.init(cv);
    if (!gl) { document.body.classList.add('nogl'); return false; }
    this.ui = document.getElementById('ui');
    this.uix = this.ui.getContext('2d');
    Animals.init();
    World.init(gl);
    Render.init(gl);
    this.balloon = new Balloon();
    // batches
    const tx = World.tex;
    this.kinds = ANIMAL_ORDER.slice();
    this.decoTex = G.texture(Paint.deco(this.kinds), { premul: true });
    this.S = {
      inside: true, roomsVisible: true, balloon: this.balloon, balloonVisible: true,
      farBatch: new SpriteBatch(tx.out), nearOutBatch: new SpriteBatch(tx.out),
      shadowBatch: new SpriteBatch(tx.fx), fxBatch: new SpriteBatch(tx.fx),
      decoBatch: new SpriteBatch(this.decoTex), animalBatches: [],
      flash: 0, fade: 0,
    };
    this.buildDeco();
    this.dust = [];
    const r = mulberry32(99);
    for (let i = 0; i < 90; i++) this.dust.push({ p: [r() * 2.2 - 0.9, 0.1 + r() * 2.3, WORLD.END + 0.2 + r() * 4.5], v: [0, 0, 0], ph: r() * 10, s: 0.004 + r() * 0.007 });
    this.wisps = [];
    this.sparks = [];
    this.leaves = [];
    this.birds = [];
    this.round = 0;
    this.resetRound(true);
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    const loop = (now) => {
      let dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      // test helper: ?speed=N runs the simulation faster (rendering once per frame)
      const sp = this.speed || 1;
      if (sp > 1) { this.skipRender = true; for (let i = 1; i < sp; i++) this.step(Math.min(dt, 0.05)); this.skipRender = false; }
      this.step(dt); requestAnimationFrame(loop);
    };
    const qs = new URLSearchParams(location.search);
    if (qs.get('speed')) this.speed = +qs.get('speed');
    requestAnimationFrame(loop);
    return true;
  },

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.floor(window.innerWidth * dpr), h = Math.floor(window.innerHeight * dpr);
    const maxPx = 2.8e6;
    if (w * h > maxPx) { const s = Math.sqrt(maxPx / (w * h)); w = Math.floor(w * s); h = Math.floor(h * s); }
    this.cv.width = w; this.cv.height = h;
    this.ui.width = Math.floor(window.innerWidth * Math.min(dpr, 2)); this.ui.height = Math.floor(window.innerHeight * Math.min(dpr, 2));
    this.uiScale = this.ui.width / window.innerWidth;
    Render.resize(w, h);
    this.aspect = w / h;
  },

  // ---------------- round setup ----------------
  resetRound(first) {
    const b = this.balloon;
    this.round++;
    b.color = BALLOON_COLORS[(this.round - 1) % BALLOON_COLORS.length];
    b.V = 0.5; b.pos = [0.05, 0, STOPS[0]]; b.yaw = 1.25; b.pitch = 0.12; b.roll = 0;
    b.flap = 0; b.wob = 0; b.pinch = 0; b.tremble = 0; b.squash = 0; b.squashV = 0;
    b.pos[1] = b.halfH;
    this.stopIdx = 0;
    this.state = 'ready'; this.st = 0;
    this.idle = 0; this.hint = null; this.hintCount = 0;
    this.holding = false;
    // doors & animals (shuffle animals each round after the first)
    let kinds = this.kinds.slice();
    if (!first) { const r = mulberry32(this.round * 31); for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } }
    this.critters = [];
    World.doors.forEach((d, i) => {
      d.open = 0; d.target = 0; d.opened = false;
      const c = new Critter(kinds[i], d);
      d.critter = c;
      this.critters.push(c);
    });
    this.doorPairsOpened = 0;
    this.plateKinds = kinds;
    this.buildDeco();
    this.S.animalBatches = this.critters.map(c => c.batch);
    // camera
    this.cam = { eye: [0.3, 1.25, 3.2], at: [0, 0.5, -6], fovBoost: 0 };
    if (!first) { this.cam.eye = [0.2, 1.15, 1.6]; }
    this.S.inside = true; this.S.roomsVisible = true; this.S.balloonVisible = true;
    this.sky = null;
    this.expo = 1.0; this.wasInside = true;
    Render.env.expo = 1.0;
    this.windowCrowd = false;
  },

  // ---------------- decorations ----------------
  buildDeco() {
    if (!this.S) return;
    // rebuild plate texture region when kinds change
    if (this.plateKinds && this.plateKinds.join() !== (this._plates || '')) {
      this._plates = this.plateKinds.join();
      G.gl.deleteTexture(this.decoTex);
      // plate order follows the doors: index = door index
      this.decoTex = G.texture(Paint.deco(this.plateKinds), { premul: true });
      this.S.decoBatch.tex = this.decoTex;
    }
    const HW = WORLD.HW;
    const items = [];
    const doorBlock = [];
    for (const z of WORLD.DOOR_Z) doorBlock.push([z - 0.6, z + 1.6]);
    const free = z => !doorBlock.some(([a, b]) => z > a && z < b);
    let k = 0;
    for (const side of [-1, 1]) {
      // drawings row
      for (let z = 0.6; z > WORLD.END + 0.8; z -= 0.62) {
        const zz = z + (side > 0 ? 0.3 : 0);
        if (!free(zz) || !free(zz + 0.25) || !free(zz - 0.25)) continue;
        items.push({ type: 'draw', side, z: zz, y: 1.66 + (k % 2) * 0.04, w: 0.42, h: 0.315, uv: 'd' + (k % 6), ang: 0, av: 0, rot0: ((k * 7) % 5 - 2) * 0.025 });
        k++;
      }
      // hooks with hats and bags (between doors)
      let j = side > 0 ? 1 : 0;
      for (let z = 1.2; z > WORLD.END + 1.0; z -= 0.42) {
        if (!free(z) || !free(z + 0.2) || !free(z - 0.2)) continue;
        if (z < -19 || (z > -3 && z < -0.4)) continue;
        items.push({ type: 'hook', side, z, y: 1.3, w: 0.09, h: 0.06, uv: 'hook' });
        if (j % 3 !== 2) items.push({ type: 'hang', side, z, y: 1.285, w: 0.25, h: 0.2, uv: 'hat', ang: 0, av: 0 });
        else items.push({ type: 'hang', side, z, y: 1.285, w: 0.2, h: 0.24, uv: 'b' + ((j / 3 | 0) % 4), ang: 0, av: 0 });
        j++;
      }
    }
    this.deco = items;
    // plates
    this.plates = World.doors.map((d, i) => ({ side: d.side, z: d.z + 0.62, uv: 'p' + i }));
  },

  // ---------------- input ----------------
  bindInput() {
    const cv = this.ui.parentElement;
    const pt = e => [e.clientX, e.clientY];
    window.addEventListener('pointerdown', e => {
      e.preventDefault();
      Snd.start();
      this.pointer = pt(e); this.pointerId = e.pointerId;
      this.onDown(this.pointer);
    }, { passive: false });
    window.addEventListener('pointermove', e => { if (e.pointerId === this.pointerId) this.pointer = pt(e); });
    const up = e => { if (e.pointerId === this.pointerId) { this.pointerId = null; this.onUp(); } };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    document.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  },
  onDown(p) {
    this.idle = 0;
    // tapping an animal?
    const hit = this.hitAnimal(p);
    if (hit) { hit.bounce(1); Snd.voice(hit.def.voice); this.tapAnimal = true; return; }
    this.tapAnimal = false;
    if (this.hint) this.cancelHint();
    if (this.state === 'ready') this.beginHold(p);
    else if (this.state === 'sky' && this.st > 6) this.beginReset();
    else if (this.state === 'sky') { this.skyTap(p); }
  },
  onUp() {
    if (this.tapAnimal) { this.tapAnimal = false; return; }
    if (this.state === 'hold' && !this.hint) this.release();
  },
  hitAnimal(p) {
    if (!this.lastCam) return null;
    let best = null, bd = 1e9;
    const W = window.innerWidth, H = window.innerHeight;
    for (const c of this.critters) {
      if (!c.visible || c.out < 0.6) continue;
      const pos = c.windowPose ? c.windowPose.p : c.pos;
      const top = c.kind === 'sheep' ? 0.9 : c.kind === 'chicks' ? 0.2 : c.kind === 'shiba' ? 0.75 : 0.5;
      const a = this.project([pos[0], pos[1] + top * 0.55, pos[2]]);
      if (!a) continue;
      const dist = Math.hypot(a[0] - p[0], a[1] - p[1]);
      const rad = Math.max(40, a[2] * top * 0.6);
      if (dist < rad && dist < bd) { bd = dist; best = c; }
    }
    return best;
  },
  project(p) {
    const v = m4.xform(this.lastCam.vp, p);
    if (v[3] <= 0.01) return null;
    const W = window.innerWidth, H = window.innerHeight;
    const pxPerM = (H / 2) / (Math.tan(this.lastCam.fov / 2) * v[3]);
    return [(v[0] / v[3] * 0.5 + 0.5) * W, (1 - (v[1] / v[3] * 0.5 + 0.5)) * H, pxPerM];
  },

  // ---------------- balloon actions ----------------
  beginHold(p) {
    this.state = 'hold'; this.st = 0; this.holding = true;
    this.holdX0 = p ? p[0] : null;
    this.aimX = this.balloon.pos[0];
    Snd.squeak();
  },
  release() {
    const b = this.balloon;
    this.holding = false;
    const z0 = b.pos[2];
    if (z0 < LAUNCH_Z && b.V > 0.25) { this.beginLaunch(); return; }
    const next = STOPS.find(z => z < z0 - 0.4);
    const targetZ = next === undefined ? Math.max(z0 - 2.5, -19.5) : next;
    const Dmax = Math.max(0.6, z0 - targetZ);
    const c = smooth(0.12, 0.92, b.V);
    const D = lerp(Math.min(1.0, Dmax), Dmax, c);
    // kinematic profile
    const V0 = Math.max(b.V, 0.06);
    const cRate = 1.2;
    const Tj = 2 * Math.sqrt(V0) / cRate;
    const tau = 0.16;
    const dj = Tj - tau * (1 - Math.exp(-Tj / tau));
    const vp = 0.5 * D / Math.max(dj, 0.05);
    this.slide = { z0, x0: b.pos[0], D, V0, Tj, tau, vp, dc: 0.5 * D, t: 0, s: 0, cRate, ph: Math.random() * 6, done: false, flow0: cRate * Math.sqrt(V0), xT: clamp(b.pos[0] + (Math.random() - 0.5) * 0.5, -0.5, 0.5) };
    this.state = 'slide'; this.st = 0;
    b.squashV = 2.5;
  },
  beginLaunch() {
    const b = this.balloon;
    this.state = 'launch'; this.st = 0;
    this.launch = { p0: b.pos.slice(), V0: b.V };
    Snd.whoosh();
    // all animals cheer
    for (const c of this.critters) if (c.state !== 'hidden') c.bounce(1);
    Render.env.wind = 0.6;
  },
  beginSky() {
    this.state = 'sky'; this.st = 0;
    const b = this.balloon;
    this.sky = { vel: [0.15, 0.4, -2.6], spin: 0 };
    Snd.fanfare();
    // animals gather at the window
    const crowd = this.critters.slice();
    const xs = { shiba: -0.62, sheep: 0.55, cat: -0.15, rabbit: 0.2, duck: -0.4, chicks: 0.62 };
    const ys = { shiba: 0.58, sheep: 0.38, cat: 0.72, rabbit: 0.80, duck: 0.62, chicks: 0.82 };
    const zs = { shiba: 0.25, sheep: 0.35, cat: 0.12, rabbit: 0.1, duck: 0.18, chicks: 0.02 };
    crowd.forEach((c, i) => {
      c.windowPose = { p: [xs[c.kind], ys[c.kind] - 0.4, WORLD.END + zs[c.kind]], y1: ys[c.kind], delay: 1.2 + i * 0.35 };
      c.state = 'peek'; c.out = 1;
    });
  },
  beginReset() {
    this.state = 'reset'; this.st = 0;
  },

  cancelHint() { if (this.hint && this.hint.phase === 'press' && this.state === 'hold') { /* user takes over */ } this.hint = null; },

  skyTap(p) {
    // little sparkle where tapped
    Snd.chime((Math.random() * 6) | 0);
    if (this.lastCam) {
      const b = this.balloon;
      for (let i = 0; i < 8; i++) this.sparks.push({ p: v3.add(b.pos, [(Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8]), v: [(Math.random() - 0.5) * 1.5, Math.random() * 1.5, (Math.random() - 0.5) * 1.5], life: 1.2, s: 0.25 });
    }
  },

  // ---------------- per frame ----------------
  step(dt) {
    this.t += dt; this.st += dt;
    const b = this.balloon;
    const E = Render.env;
    E.time = this.t;
    // living light: drifting cloud shadows on the sun, curtain motion
    E.sunI = 2.3 * (0.72 + 0.28 * smooth(-0.4, 0.6, fbm1(this.t * 0.07 + 3)));
    const breeze = 0.5 + 0.5 * fbm1(this.t * 0.25);
    E.curt = [0.24 + 0.07 * Math.sin(this.t * 0.9) * breeze, 0.24 + 0.07 * Math.sin(this.t * 0.8 + 2) * breeze];
    E.wind = damp(E.wind, this.state === 'launch' || this.state === 'sky' ? 0.7 : (this.stopIdx >= 3 ? 0.35 : 0.12 + 0.15 * breeze), 1.5, dt);
    E.lampI = 3.4;

    if (this.state === 'ready') this.updReady(dt);
    else if (this.state === 'hold') this.updHold(dt);
    else if (this.state === 'slide') this.updSlide(dt);
    else if (this.state === 'launch') this.updLaunch(dt);
    else if (this.state === 'sky') this.updSky(dt);
    else if (this.state === 'reset') this.updReset(dt);
    if (this.hint) this.updHint(dt);
    this.lastDt = dt;

    // doors
    World.doors.forEach((d, i) => {
      if (!d.opened && b.pos[2] < d.z + 2.6 && this.state !== 'reset') {
        d.opened = true; d.delay = (d.side > 0 ? 0.25 : 0) + 0.05;
        d.critter.appear(d.delay + 0.45);
      }
      if (d.opened) {
        d.delay -= dt;
        if (d.delay <= 0 && d.target === 0) { d.target = 1; Snd.door(); }
      }
      d.open = damp(d.open, d.target, 3.2, dt);
      d.m.model = m4.translate(0, 0, 0.93 * easeInOut(d.open));
      E.doors.set([d.side, d.z, d.open, 1.0], i * 4);
    });
    // animals
    for (const c of this.critters) {
      const wasComing = c.state === 'coming' && c.t < 0;
      c.update(dt, { balloon: b });
      if (wasComing && c.state === 'coming' && c.t >= 0) { Snd.voice(c.def.voice, 0.35); Snd.chime(World.doors.indexOf(c.door)); }
      if (c.windowPose) {
        const wp = c.windowPose;
        wp.delay -= dt;
        const k = easeOut(clamp(-wp.delay / 0.5, 0, 1));
        wp.p[1] = lerp(wp.y1 - 0.45, wp.y1, k);
        if (wp.delay < 0 && !wp.said) { wp.said = true; c.bounce(1); }
      }
    }
    // balloon mesh
    b.update(dt);
    // hanging items react to the balloon wind
    this.updDeco(dt);
    this.updParticles(dt);
    this.updCamera(dt);
    if (this.skipRender) return;
    this.assemble();
    Render.frame(this.S);
    this.drawUI(dt);
    // audio
    Snd.setOutside(this.state === 'sky' ? clamp(this.st / 2, 0, 1) : (this.state === 'launch' ? clamp(this.st, 0, 1) * 0.5 : 0));
    if (Snd.ok && Math.random() < dt * (this.state === 'sky' ? 0.5 : 0.08)) Snd.bird();
  },

  updReady(dt) {
    const b = this.balloon;
    this.idle += dt;
    // gentle breathing in the breeze
    const ph = this.t;
    b.roll = damp(b.roll, Math.sin(ph * 0.9) * 0.05 * b.infl, 2, dt);
    b.yaw += Math.sin(ph * 0.5) * 0.02 * dt;
    b.pinch = damp(b.pinch, 0, 6, dt);
    b.tremble = damp(b.tremble, 0, 4, dt);
    b.flap = damp(b.flap, 0, 5, dt);
    b.wob = damp(b.wob, 0.04 * b.infl, 2, dt);
    b.pos[1] = damp(b.pos[1], b.halfH, 10, dt);
    b.pitch = damp(b.pitch, 0.1 + 0.08 * (1 - b.infl), 3, dt);
    // hint after a while
    const delay = this.hintCount === 0 ? 3.2 : 5.0;
    if (!this.hint && this.idle > delay && this.st > 1.0) this.startHint();
  },
  updHold(dt) {
    const b = this.balloon;
    // inflate
    const rate = 1.75 * (1.06 - b.V);
    b.V = Math.min(1, b.V + rate * dt);
    if (Math.random() < dt * (2 + 4 * b.V)) Snd.squeak();
    b.pinch = damp(b.pinch, 1, 10, dt);
    b.tremble = damp(b.tremble, smooth(0.85, 1.0, b.V), 4, dt);
    // turn to point down the hall, lift slightly
    b.yaw = damp(b.yaw, 0.42, 4, dt);
    b.pitch = damp(b.pitch, 0.08, 4, dt);
    b.roll = damp(b.roll, 0, 3, dt);
    b.pos[1] = damp(b.pos[1], b.halfH + 0.025 + 0.01 * Math.sin(this.t * 9) * b.tremble, 8, dt);
    // aim with a drag
    if (this.pointer && this.holdX0 !== null && !this.hint) {
      const dx = (this.pointer[0] - this.holdX0) / window.innerWidth;
      this.aimX = clamp(dx * 1.6, -0.55, 0.55);
      b.pos[0] = damp(b.pos[0], this.aimX, 3, dt);
    }
    b.wob = damp(b.wob, 0, 4, dt);
    Snd.setInflate(true, b.V);
  },
  updSlide(dt) {
    const b = this.balloon, S = this.slide;
    Snd.setInflate(false, b.V);
    S.t += dt;
    const t = S.t;
    let v, flow = 0;
    if (t < S.Tj) {
      v = S.vp * (1 - Math.exp(-t / S.tau));
      const sq = Math.max(0, Math.sqrt(S.V0) - S.cRate * t / 2);
      b.V = sq * sq;
      flow = S.cRate * sq / S.flow0;
    } else {
      if (!S.endJet) { S.endJet = true; Snd.pfft(); b.V = 0.0; S.vc = S.vp * (1 - Math.exp(-S.Tj / S.tau)); S.sc0 = S.s; S.dec = (S.vc * S.vc) / (2 * Math.max(0.05, S.D - S.s)); }
      v = Math.max(0, S.vc - S.dec * (t - S.Tj));
    }
    S.s = Math.min(S.D, S.s + v * dt);
    b.pos[2] = S.z0 - S.s;
    // lateral wobble from the flapping neck
    const wobA = 0.4 * flow;
    const head = wobA * Math.sin(t * 2.3 * Math.PI * 2 + S.ph) + 0.15 * flow * Math.sin(t * 5.1 + S.ph * 2);
    b.yaw = damp(b.yaw, head, 10, dt);
    b.pos[0] += Math.sin(b.yaw) * v * dt * 0.6;
    b.pos[0] = damp(b.pos[0], S.xT, 0.6, dt);
    const lim = WORLD.HW - b.R - 0.12;
    if (Math.abs(b.pos[0]) > lim) { b.pos[0] = Math.sign(b.pos[0]) * lim; b.squashV += 1.2; }
    // hops
    const hop = Math.abs(Math.sin(t * 3.4 * Math.PI)) * 0.035 * flow;
    b.pos[1] = b.halfH + hop;
    b.pitch = damp(b.pitch, 0.12 + 0.25 * flow * Math.sin(t * 7), 8, dt);
    b.roll += (v * 0.8 + flow * 4) * dt * 0.3;
    b.flap = flow;
    b.wob = 0.3 * flow;
    b.pinch = damp(b.pinch, 0, 12, dt);
    b.tremble = 0;
    Snd.setJet(flow, b.V);
    // wisps of air from the mouth
    if (flow > 0.05 && Math.random() < dt * 30 && b.mouth) {
      const back = v3.scale(b.fwd, -1);
      this.wisps.push({ p: b.mouth.slice(), v: v3.add(v3.scale(back, 0.9 + Math.random()), [(Math.random() - 0.5) * 0.4, (Math.random() - 0.2) * 0.3, 0]), life: 0.5, max: 0.5, s: 0.06 });
    }
    if (S.endJet && v <= 0.0001) {
      Snd.setJet(0, 0);
      b.squashV -= 1.5;
      this.stopIdx = STOPS.findIndex(z => Math.abs(z - b.pos[2]) < 0.05);
      this.state = 'ready'; this.st = 0; this.idle = 0;
      // animals near the stop get excited
      for (const c of this.critters) if (c.state !== 'hidden' && Math.abs(c.pos[2] - b.pos[2]) < 3) c.bounce(0.8);
    }
  },
  updLaunch(dt) {
    const b = this.balloon, L = this.launch;
    Snd.setInflate(false, b.V);
    const T = 1.75;
    const t = clamp(this.st / T, 0, 1);
    const u = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease in/out (quadratic)
    const s = lerp(t, u, 0.55);
    const p0 = L.p0, p1 = [p0[0] * 0.5 + 0.2, b.halfH + 0.05, p0[2] - 3.5], p2 = [0.5, 0.9, -21.0], p3 = [0.55, 1.55, -23.3];
    const bez = (a, c, d, e, k) => { const m = 1 - k; return a * m * m * m + 3 * c * m * m * k + 3 * d * m * k * k + e * k * k * k; };
    const np = [0, 1, 2].map(i => bez(p0[i], p1[i], p2[i], p3[i], s));
    const vel = v3.scale(v3.sub(np, b.pos), 1 / Math.max(dt, 1e-3));
    b.pos = np;
    const flow = 0.9 * (1 - t * 0.5);
    b.V = Math.max(0.45, L.V0 - t * 0.3);
    const fwd = v3.norm(vel);
    if (v3.len(vel) > 0.1) {
      b.yaw = damp(b.yaw, Math.atan2(fwd[0], -fwd[2]) + 0.3 * Math.sin(this.st * 14), 12, dt);
      b.pitch = damp(b.pitch, Math.asin(clamp(fwd[1], -1, 1)) + 0.2 * Math.sin(this.st * 11), 10, dt);
    }
    b.roll += dt * 6;
    b.flap = flow; b.wob = 0.35 * flow;
    Snd.setJet(flow, b.V);
    if (Math.random() < dt * 30 && b.mouth) {
      const back = v3.scale(b.fwd, -1);
      this.wisps.push({ p: b.mouth.slice(), v: v3.add(v3.scale(back, 1.2), [(Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 0]), life: 0.5, max: 0.5, s: 0.07 });
    }
    if (t >= 1) { this.beginSky(); }
  },
  updSky(dt) {
    const b = this.balloon, K = this.sky;
    const t = this.st;
    // air keeps rushing for a moment, then the wind lifts it
    const flow = Math.max(0, 0.8 - t * 0.45);
    Snd.setJet(flow, 0.5 * flow);
    b.flap = flow; b.wob = 0.25;
    // out of the window, up past the eaves, then away over the roof into the sky
    const z = -23.3 - 1.45 * (1 - Math.exp(-t / 0.6)) + 0.45 * smooth(3, 10, t) + 0.035 * Math.pow(Math.max(0, t - 8), 2);
    const y = 1.6 + 3.2 * smooth(0.15, 4.5, t) + 0.32 * Math.max(0, t - 4.5) + 0.018 * Math.pow(Math.max(0, t - 10), 2);
    const x = 0.55 + 0.35 * Math.sin(t * 0.5) * smooth(0, 3, t);
    const np = [x, y, z];
    // the camera keeps orbiting round where the balloon left the window, not where it drifts to
    K.anchor = [x, y, z - 0.035 * Math.pow(Math.max(0, t - 8), 2)];
    K.vel = v3.scale(v3.sub(np, b.pos), 1 / Math.max(dt, 1e-3));
    b.pos = np;
    b.V = damp(b.V, 0.62, 0.5, dt);
    b.yaw += dt * (0.4 + flow * 3); b.pitch = 0.55 + 0.3 * Math.sin(t * 0.8) + flow * Math.sin(t * 12) * 0.3; b.roll += dt * 0.6;
    // petals & leaves lifted with it
    if (t < 9 && Math.random() < dt * 8) {
      this.leaves.push({ p: v3.add(b.pos, [(Math.random() - 0.5) * 3, -1.5 - Math.random() * 2, (Math.random() - 0.5) * 2 - 0.5]), v: [(Math.random() - 0.5) * 0.6, 1.0 + Math.random(), (Math.random() - 0.5) * 0.4], rot: Math.random() * 6, rv: (Math.random() - 0.5) * 6, life: 7, kind: Math.random() < 0.5 ? 3 : 7, s: 0.05 + Math.random() * 0.04 });
    }
    if (t > 21) this.beginReset();
  },
  updReset(dt) {
    this.S.fade = clamp(this.st / 0.9, 0, 1);
    Snd.setJet(0, 0);
    if (this.st > 1.0 && !this.didReset) {
      this.didReset = true;
      for (const c of this.critters) c.windowPose = null;
      this.leaves.length = 0; this.sparks.length = 0; this.wisps.length = 0;
      this.resetRound(false);
      this.state = 'fadein'; this.st = 0;
    }
  },

  // ---------------- hint hand ----------------
  startHint() {
    this.hint = { phase: 'in', t: 0 };
    this.hintCount++;
  },
  updHint(dt) {
    const H = this.hint;
    H.t += dt;
    if (H.phase === 'in' && H.t > 0.9) { H.phase = 'press'; H.t = 0; this.beginHold(null); }
    else if (H.phase === 'press' && H.t > 1.5) { H.phase = 'out'; H.t = 0; this.release(); }
    if (H.phase === 'out' && H.t > 0.8) this.hint = null;
  },

  // ---------------- decorations motion ----------------
  updDeco(dt) {
    const b = this.balloon;
    const moving = this.state === 'slide' || this.state === 'launch';
    const speed = moving && this.slide ? 1 : 0;
    for (const d of this.deco) {
      if (d.type === 'hook') continue;
      if (d.type === 'hang' || d.type === 'draw') {
        // pendulum
        const k = d.type === 'hang' ? 18 : 40, damping = d.type === 'hang' ? 1.2 : 3;
        d.av += (-k * d.ang - damping * d.av) * dt;
        d.ang += d.av * dt;
        if (moving && Math.abs(b.pos[2] - d.z) < 0.6 && !d.kicked) { d.kicked = true; d.av += (d.type === 'hang' ? 2.2 : 0.8) * (Math.random() < 0.5 ? -1 : 1); }
        if (Math.abs(b.pos[2] - d.z) > 1.0) d.kicked = false;
        // breeze near the window
        if (d.z < -18) d.av += (fbm1(this.t * 0.8 + d.z) * 0.6) * dt;
      }
    }
  },

  // ---------------- particles ----------------
  updParticles(dt) {
    for (const w of this.wisps) { w.life -= dt; w.p = v3.add(w.p, v3.scale(w.v, dt)); w.v = v3.scale(w.v, 1 - 2.5 * dt); w.s += dt * 0.25; }
    this.wisps = this.wisps.filter(w => w.life > 0);
    for (const s of this.sparks) { s.life -= dt; s.p = v3.add(s.p, v3.scale(s.v, dt)); s.v[1] -= 0.5 * dt; }
    this.sparks = this.sparks.filter(s => s.life > 0);
    for (const l of this.leaves) { l.life -= dt; l.p = v3.add(l.p, v3.scale(l.v, dt)); l.v[0] += Math.sin(this.t * 2 + l.rot) * dt * 0.8; l.rot += l.rv * dt; }
    this.leaves = this.leaves.filter(l => l.life > 0);
    // dust drifting in the sunbeam
    for (const d of this.dust) {
      d.p[0] += Math.sin(this.t * 0.31 + d.ph) * 0.02 * dt + (this.state === 'launch' ? 0.3 * dt : 0);
      d.p[1] += (Math.sin(this.t * 0.23 + d.ph * 2) * 0.025 - 0.004) * dt;
      d.p[2] += (Math.cos(this.t * 0.27 + d.ph) * 0.02 + Render.env.wind * 0.03) * dt;
      if (d.p[1] < 0.05) d.p[1] = 2.4; if (d.p[1] > 2.5) d.p[1] = 0.1;
      if (d.p[2] > WORLD.END + 4.8) d.p[2] = WORLD.END + 0.2;
      if (d.p[2] < WORLD.END + 0.15) d.p[2] = WORLD.END + 4.5;
    }
  },

  // ---------------- camera ----------------
  updCamera(dt) {
    const b = this.balloon, C = this.cam;
    let eye, at, rate = 2.2;
    const st = this.state;
    if (st === 'ready' || st === 'hold' || st === 'slide' || st === 'fadein' || (st === 'reset')) {
      const bz = b.pos[2], bx = b.pos[0];
      const hold = st === 'hold' ? smooth(0, 1, this.st) : 0;
      eye = [bx * 0.35 + 0.22 + 0.03 * Math.sin(this.t * 0.4), 1.08 - 0.1 * hold + 0.02 * Math.sin(this.t * 0.31), bz + 2.5 - 0.4 * hold];
      at = [bx * 0.3, 0.52 + 0.05 * hold, bz - 4.2];
      if (st === 'slide') rate = 3.6;
      // keep the camera inside the hall
      eye[2] = Math.min(eye[2], WORLD.BACK - 0.3);
    } else if (st === 'launch') {
      const t = clamp(this.st / 1.75, 0, 1);
      eye = v3.add(b.pos, [0.0, 0.28 + 0.1 * t, 2.3 - 0.6 * t]);
      eye[0] = lerp(eye[0], 0.55, t);
      eye[1] = lerp(1.12, 1.6, easeInOut(t));
      at = v3.add(b.pos, [0, 0.15, -3]);
      rate = 3.2;
    } else if (st === 'sky') {
      const t = this.st;
      const END = WORLD.END;
      const A = this.sky.anchor || b.pos;
      // 1) follow the balloon out of the window
      const follow = v3.add(A, [0.02, -0.12, 1.9]);
      const followAt = v3.add(A, [0, 0.05, -1.5]);
      // 2) orbit round the balloon until we look back at the building
      const u = easeInOut(clamp((t - 1.0) / 3.4, 0, 1));
      const th = u * (Math.PI - 0.42);
      const R = lerp(1.9, 4.9, u);
      const orb = [A[0] + R * Math.sin(th), lerp(A[1] - 0.12, 1.05, u), A[2] + R * Math.cos(th)];
      const mid = [A[0] * 0.5 + 0.2, (A[1] + 1.4) * 0.5 + 0.35, (A[2] + END) * 0.5];
      const orbAt = v3.lerp(A, mid, u);
      const k = smooth(0.7, 1.3, t);
      eye = v3.lerp(follow, orb, k);
      at = v3.lerp(followAt, orbAt, k);
      // 3) slowly back away, then 4) tilt up with the balloon into the sky
      const back = easeInOut(clamp((t - 4.5) / 6, 0, 1));
      eye = v3.add(eye, [0.4 * back, -0.2 * back, -1.6 * back]);
      const up = easeInOut(clamp((t - 10) / 7, 0, 1));
      eye = v3.add(eye, [0.3 * up, -0.3 * up, -1.5 * up]);
      // aim between the waving animals at the window and the shrinking balloon, so both stay in view
      const dW = v3.norm(v3.sub([0.45, 1.0, END], eye)), dB = v3.norm(v3.sub(b.pos, eye));
      const bis = v3.add(eye, v3.scale(v3.norm(v3.add(v3.scale(dW, 0.45), v3.scale(dB, 0.55))), 10));
      at = v3.lerp(at, bis, up);
      rate = 9;
      // pass through the open sash, never through the wall
      if (eye[2] > END - 0.6) { eye[0] = clamp(eye[0], 0.25, 0.8); eye[1] = clamp(eye[1], 1.0, 2.05); }
    }
    if (st === 'reset' && this.didReset) return;
    if (!C.inited) { C.eye = eye; C.at = at; C.inited = true; }
    C.eye = [damp(C.eye[0], eye[0], rate, dt), damp(C.eye[1], eye[1], rate, dt), damp(C.eye[2], eye[2], rate, dt)];
    C.at = [damp(C.at[0], at[0], rate * 1.3, dt), damp(C.at[1], at[1], rate * 1.3, dt), damp(C.at[2], at[2], rate * 1.3, dt)];
    if (st === 'sky' && C.eye[2] > WORLD.END - 0.6) { C.eye[0] = clamp(C.eye[0], 0.25, 0.8); C.eye[1] = clamp(C.eye[1], 1.0, 2.05); }
    if (st === 'launch') {
      // never let the camera cross the wall outside the open sash
      if (C.eye[2] < WORLD.END + 0.35) { C.eye[0] = clamp(C.eye[0], 0.2, 0.85); C.eye[1] = clamp(C.eye[1], 1.0, 2.1); }
    }
  },

  // ---------------- build sprite batches ----------------
  assemble() {
    const S = this.S, C = this.cam, b = this.balloon;
    const inside = C.eye[2] > WORLD.END - 0.05;
    S.inside = inside;
    S.roomsVisible = inside;
    // exposure: eye adaptation (indoor 1.0, outdoor 0.72) with a bright overshoot when stepping out
    const target = inside ? 1.0 : 0.72;
    if (!inside && this.wasInside) this.expo = 1.45;
    this.wasInside = inside;
    this.expo = damp(this.expo === undefined ? 1 : this.expo, target, inside ? 3 : 1.6, this.lastDt || 1 / 60);
    Render.env.expo = this.expo;
    if (this.state === 'fadein') { S.fade = clamp(1 - this.st / 0.9, 0, 1); if (this.st > 1) { this.state = 'ready'; this.st = 0; this.didReset = false; } }
    else if (this.state !== 'reset') S.fade = 0;
    const fov = this.fovFor(this.aspect) * (this.state === 'sky' ? 1.08 : 1);
    S.cam = Render.makeCam(C.eye, C.at, fov, this.aspect, false);
    S.mcam = Render.makeCam(C.eye, C.at, fov, this.aspect, true);
    this.lastCam = S.cam;
    const eye = C.eye;
    const V = S.cam.view;
    const right = [V[0], V[4], V[8]], up = [V[1], V[5], V[9]];
    // --- outdoor
    const far = S.farBatch, near = S.nearOutBatch;
    far.clear(); near.clear();
    const T = this.t;
    for (const s of World.outSprites) {
      if (s.kind === 'fixed') {
        const fr = [Math.cos(s.yaw), 0, Math.sin(s.yaw)];
        const P = (dx, dy) => v3.add(s.p, v3.add(v3.scale(fr, dx), [0, dy, 0]));
        (s.w > 30 ? far : near).quad(P(-s.w / 2, 0), P(s.w / 2, 0), P(s.w / 2, s.h), P(-s.w / 2, s.h), s.uv, [1, 1, 1, 1], [0, 0, -1], 0.85, false);
      } else {
        const toC = v3.norm([eye[0] - s.p[0], 0, eye[2] - s.p[2]]);
        const r = v3.norm(v3.cross([0, 1, 0], toC));
        const sway = Math.sin(T * 0.9 * s.sway + s.p[0]) * 0.025 + Math.sin(T * 2.1 + s.p[2]) * 0.008;
        near.bb(s.p, r, [0, 1, 0], s.w, s.h, s.uv, [1, 1, 1, 1], 0.75, false, sway, 1);
      }
    }
    for (const c of World.clouds) {
      c.ang += c.speed * 0.016;
      const p = [Math.cos(c.ang) * c.dist, c.y, WORLD.END + Math.sin(c.ang) * c.dist];
      const toC = v3.norm(v3.sub(eye, p));
      const r = v3.norm(v3.cross([0, 1, 0], toC)), u = v3.cross(toC, r);
      far.bb(p, r, u, c.s, c.s * 0.5, Paint.outUV[c.u], [1.55, 1.55, 1.6, 0.95], 0, false, 0, 0);
    }
    // birds crossing the sky
    if (this.state === 'sky' || Math.random() < 0.002) {
      if (this.birds.length < 4 && Math.random() < 0.01) {
        const z = WORLD.END - 25 - Math.random() * 40, y = 8 + Math.random() * 18;
        this.birds.push({ p: [-40, y, z], v: [5 + Math.random() * 3, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 2], ph: Math.random() * 4 });
      }
    }
    for (const bd of this.birds) {
      bd.p = v3.add(bd.p, v3.scale(bd.v, 0.016));
      const f = Math.floor((T * 9 + bd.ph)) % 4;
      const toC = v3.norm(v3.sub(eye, bd.p)); const r = v3.norm(v3.cross([0, 1, 0], toC)), u = v3.cross(toC, r);
      far.bb(bd.p, r, u, 0.7, 0.35, Paint.outUV['bird' + f], [1, 1, 1, 1], 0, false, 0, 0);
    }
    this.birds = this.birds.filter(bd => bd.p[0] < 40);
    // --- shadows on the floor
    const sh = S.shadowBatch; sh.clear();
    const blobUV = Paint.fxUV(0);
    if (b.pos[1] < 3 && b.pos[2] > WORLD.END) {
      const h = Math.max(0, b.pos[1] - b.halfH);
      const R = b.R * (1.2 + 0.25 * (1 - b.infl)) * (1 + h * 1.2);
      const a = 0.55 * (1 / (1 + h * 4));
      const c = [b.pos[0] + 0.06, 0.002, b.pos[2] + 0.04];
      sh.quad([c[0] - R, 0.002, c[2] + R * 1.15], [c[0] + R, 0.002, c[2] + R * 1.15], [c[0] + R, 0.002, c[2] - R * 1.15], [c[0] - R, 0.002, c[2] - R * 1.15], blobUV, [0, 0, 0, a], [0, 1, 0], 0, false);
      // tighter contact shadow
      const r2 = R * 0.45;
      sh.quad([c[0] - r2, 0.002, c[2] + r2], [c[0] + r2, 0.002, c[2] + r2], [c[0] + r2, 0.002, c[2] - r2], [c[0] - r2, 0.002, c[2] - r2], blobUV, [0, 0, 0, a * 0.9], [0, 1, 0], 0, false);
    }
    for (const cr of this.critters) {
      if (!cr.visible || cr.windowPose) continue;
      const p = cr.pos; if (Math.abs(p[0]) > WORLD.HW + 0.05) continue;
      const w = cr.kind === 'sheep' ? 0.45 : cr.kind === 'chicks' ? 0.3 : 0.26;
      sh.quad([p[0] - w, 0.002, p[2] + w * 0.6], [p[0] + w, 0.002, p[2] + w * 0.6], [p[0] + w, 0.002, p[2] - w * 0.6], [p[0] - w, 0.002, p[2] - w * 0.6], blobUV, [0, 0, 0, 0.35], [0, 1, 0], 0, false);
    }
    // --- decorations
    const db = S.decoBatch; db.clear();
    const HW = WORLD.HW;
    for (const d of this.deco) {
      const X = d.side * (HW - 0.006);
      const n = [-d.side, 0, 0];
      // wall-plane axes: along hall (u) and up (v); 'left' for a viewer facing the wall
      const along = [0, 0, d.side > 0 ? 1 : -1];
      const uv = decoUV(d.uv);
      if (d.type === 'draw') {
        const ang = d.rot0 + d.ang * 0.15;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const P = (du, dv) => [X, d.y + dv * ca + du * sa, d.z + (du * ca - dv * sa) * along[2]];
        db.quad(P(-d.w / 2, -d.h / 2), P(d.w / 2, -d.h / 2), P(d.w / 2, d.h / 2), P(-d.w / 2, d.h / 2), uv, [1, 1, 1, 1], n, 1, false);
      } else if (d.type === 'hook') {
        const X2 = d.side * (HW - 0.01);
        const P = (du, dv) => [X2, d.y + dv, d.z + du * along[2]];
        db.quad(P(-d.w / 2, -d.h), P(d.w / 2, -d.h), P(d.w / 2, 0), P(-d.w / 2, 0), uv, [1, 1, 1, 1], n, 1, false);
      } else {
        const X2 = d.side * (HW - 0.03);
        const ang = d.ang * 0.35;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const P = (du, dv) => [X2 - d.side * Math.abs(sa) * 0.05, d.y + dv * ca + du * sa, d.z + (du * ca - dv * sa) * along[2]];
        db.quad(P(-d.w / 2, -d.h), P(d.w / 2, -d.h), P(d.w / 2, 0), P(-d.w / 2, 0), uv, [1, 1, 1, 1], n, 1, false);
      }
    }
    for (const p of this.plates) {
      const x0 = p.side * HW, x1 = p.side * (HW - 0.3);
      const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
      db.quad([xa, 2.29, p.z], [xb, 2.29, p.z], [xb, 2.44, p.z], [xa, 2.44, p.z], decoUV(p.uv), [1, 1, 1, 1], [0, 0, 1], 1, false);
      // tiny bracket
      db.quad([xa, 2.44, p.z], [xb, 2.44, p.z], [xb, 2.452, p.z], [xa, 2.452, p.z], decoUV('hook'), [0.6, 0.6, 0.6, 1], [0, 0, 1], 1, false);
    }
    // --- animals
    for (const c of this.critters) c.build(eye, T);
    S.animalBatches = this.critters.filter(c => c.visible).sort((a, b2) => v3.len(v3.sub(b2.pos, eye)) - v3.len(v3.sub(a.pos, eye))).map(c => c.batch);
    // --- fx (additive)
    const fx = S.fxBatch; fx.clear();
    const dotUV = Paint.fxUV(1), glowUV = Paint.fxUV(2), wispUV = Paint.fxUV(4), sparkUV = Paint.fxUV(5), rayUV = Paint.fxUV(6);
    if (inside) {
      for (const z of WORLD.LAMPS) {
        const p = [0, WORLD.HH - 0.03, z];
        fx.bb(p, right, up, 1.6, 1.0, glowUV, [0.35, 0.33, 0.3, 0.55], 0, true, 0, 0);
      }
      // sun beams through the window
      const SUN = [-0.24937, 0.54864, -0.79801];
      const sunK = Render.env.sunI / 2.3;
      for (let i = 0; i < 6; i++) {
        const wx = -0.8 + i * 0.32 + Math.sin(T * 0.2 + i) * 0.04, wy = 1.0 + ((i * 37) % 10) / 10 * 1.2;
        const top = [wx, wy, WORLD.END + 0.02];
        const tt = wy / SUN[1];
        const bot = v3.sub(top, v3.scale(SUN, tt));
        const axis = v3.norm(v3.sub(top, bot));
        const side = v3.norm(v3.cross(axis, v3.norm(v3.sub(eye, top))));
        const w = 0.18 + 0.08 * Math.sin(i * 1.7);
        const a = (0.05 + 0.03 * Math.sin(T * 0.37 + i * 2.1)) * sunK;
        fx.quad(v3.sub(bot, v3.scale(side, w)), v3.add(bot, v3.scale(side, w)), v3.add(top, v3.scale(side, w)), v3.sub(top, v3.scale(side, w)), rayUV, [1, 0.92, 0.75, a], null, 0, true);
      }
      // dust motes, bright only inside the beam
      for (const d of this.dust) {
        const t = (WORLD.END - d.p[2]) / SUN[2];
        const q = [d.p[0] + SUN[0] * t, d.p[1] + SUN[1] * t];
        const inBeam = (q[0] > -0.98 && q[0] < 0.98 && q[1] > 0.82 && q[1] < 2.28) ? 1 : 0.06;
        const tw = 0.6 + 0.4 * Math.sin(T * 2 + d.ph * 5);
        fx.bb(d.p, right, up, d.s, d.s, dotUV, [1, 0.95, 0.85, 0.9 * inBeam * tw * sunK], 0, true, 0, 0);
      }
    }
    for (const w of this.wisps) fx.bb(w.p, right, up, w.s, w.s, wispUV, [1, 1, 1, 0.5 * (w.life / w.max)], 0, true, 0, 0);
    for (const s of this.sparks) fx.bb(s.p, right, up, s.s, s.s, sparkUV, [1, 0.95, 0.8, Math.min(1, s.life)], 0, true, s.life * 2, 0);
    // leaves & petals are lit sprites (non additive) -> put them in the near outdoor batch (fx texture differs) -> draw via fx with alpha
    for (const l of this.leaves) {
      fx.bb(l.p, right, up, l.s * 2, l.s * 2, Paint.fxUV(l.kind), [1, 1, 1, Math.min(1, l.life)], 0.6, false, l.rot, 0);
    }
  },

  fovFor(aspect) {
    const hfov = 72 * Math.PI / 180;
    let f = 2 * Math.atan(Math.tan(hfov / 2) / aspect);
    return clamp(f, 50 * Math.PI / 180, 82 * Math.PI / 180);
  },

  // ---------------- 2D overlay (hint hand) ----------------
  drawUI(dt) {
    const x = this.uix, s = this.uiScale;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, this.ui.width, this.ui.height);
    x.setTransform(s, 0, 0, s, 0, 0);
    // touch ripple while holding
    if (this.state === 'hold' && !this.hint && this.pointer) {
      const k = this.st;
      x.strokeStyle = `rgba(255,255,255,${0.35 * (1 - (k * 1.5 % 1))})`; x.lineWidth = 3;
      x.beginPath(); x.arc(this.pointer[0], this.pointer[1], 20 + (k * 1.5 % 1) * 40, 0, Math.PI * 2); x.stroke();
    }
    if (!this.hint) return;
    const H = this.hint, b = this.balloon;
    if (this.state === 'launch' || this.state === 'sky' || this.state === 'reset') { this.hint = null; return; }
    const W = window.innerWidth, Ht = window.innerHeight;
    let tgt = H.phase === 'out' && H.p0 ? H.p0 : this.project([b.pos[0], b.pos[1] + b.halfH * 0.4, b.pos[2]]);
    if (!tgt) return;
    if (H.phase !== 'out') H.p0 = tgt.slice();
    const start = [W * 0.78, Ht * 1.08];
    let hp, press = 0, alpha = 1;
    if (H.phase === 'in') { const k = easeOut(H.t / 0.9); hp = [lerp(start[0], tgt[0], k), lerp(start[1], tgt[1], k)]; alpha = clamp(H.t / 0.3, 0, 1); }
    else if (H.phase === 'press') { hp = tgt; press = smooth(0, 0.18, H.t); }
    else { const k = easeOut(H.t / 0.8); hp = [lerp(tgt[0], tgt[0] + W * 0.1, k), lerp(tgt[1], tgt[1] + Ht * 0.25, k)]; alpha = 1 - k; }
    const size = Math.min(W, Ht) * 0.16;
    this.drawHand(x, hp[0], hp[1], size, press, alpha);
    if (H.phase === 'press') {
      const k = (H.t * 1.6) % 1;
      x.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; x.lineWidth = 4;
      x.beginPath(); x.arc(tgt[0], tgt[1], 18 + k * 50, 0, Math.PI * 2); x.stroke();
    }
  },
  drawHand(x, px, py, size, press, alpha) {
    x.save();
    x.globalAlpha = alpha;
    x.translate(px, py);
    const sc = size / 100 * (1 - press * 0.08);
    x.scale(sc, sc);
    x.rotate(-0.35);
    // shadow
    x.fillStyle = 'rgba(0,0,0,0.18)';
    x.beginPath(); x.ellipse(8 + press * -4, 12 + press * -6, 18, 10, 0, 0, Math.PI * 2); x.fill();
    const skin = x.createLinearGradient(-30, 0, 40, 0); skin.addColorStop(0, '#f2c6a6'); skin.addColorStop(0.5, '#fcdcc4'); skin.addColorStop(1, '#e8b493');
    x.fillStyle = skin; x.strokeStyle = 'rgba(150,95,70,0.55)'; x.lineWidth = 2.5;
    // index finger pointing up-left to the tip at (0,0)
    x.beginPath();
    x.moveTo(-9, 4); x.quadraticCurveTo(-11, -10, 0, -12); x.quadraticCurveTo(11, -10, 10, 4);
    x.lineTo(12, 60);
    // other fingers folded
    x.quadraticCurveTo(26, 52, 34, 62); x.quadraticCurveTo(44, 58, 48, 72); x.quadraticCurveTo(58, 72, 58, 88);
    x.quadraticCurveTo(62, 120, 40, 140); x.lineTo(-10, 140);
    x.quadraticCurveTo(-28, 120, -26, 92); x.quadraticCurveTo(-30, 74, -12, 70);
    x.closePath(); x.fill(); x.stroke();
    // nail
    x.fillStyle = 'rgba(255,235,225,0.9)'; x.beginPath(); x.ellipse(0, -4, 6, 7, 0, 0, Math.PI * 2); x.fill();
    // knuckle lines
    x.strokeStyle = 'rgba(150,95,70,0.35)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(-6, 30); x.quadraticCurveTo(1, 33, 8, 30); x.stroke();
    x.beginPath(); x.moveTo(26, 62); x.quadraticCurveTo(30, 70, 32, 64); x.stroke();
    x.restore();
  },
};

window.addEventListener('load', () => { Game.init(); });
