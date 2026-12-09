// WebAudio による音（すべて合成）
const PENTA = [783.99, 880.0, 987.77, 1174.66, 1318.51, 1567.98, 1760.0, 1975.53, 2349.32, 2637.02, 3135.96, 3520.0];

export class Sound {
  constructor() {
    this.ctx = null;
    this.voices = 0;
    this.rollLevel = 0;
    this.lastBird = 0;
  }
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.gain.value = 0.85; this.master.connect(comp);
    // 台所くらいの小さな部屋の残響
    this.verb = ctx.createConvolver();
    this.verb.buffer = this._impulse(0.9, 3.2);
    this.verbGain = ctx.createGain(); this.verbGain.gain.value = 0.22;
    this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
    this.noise = this._noiseBuffer(2);
    this._startAmbient();
    this._startRoll();
    if (ctx.state !== 'running') ctx.resume();
  }
  get ok() { return this.ctx && this.ctx.state === 'running'; }
  _impulse(sec, decay) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 200 ? i / 200 : 1);
    }
    return b;
  }
  _noiseBuffer(sec) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  _bus(pan, wet = 1) {
    const ctx = this.ctx;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.master);
    if (wet > 0) {
      const s = ctx.createGain(); s.gain.value = wet; p.connect(s); s.connect(this.verb);
    }
    return p;
  }

  // 缶をたたいた音（モード合成）
  clink(freq, vol = 0.5, pan = 0, mat = 'alu') {
    if (!this.ok || vol < 0.01) return;
    if (this.voices > 46) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.005;
    const out = this._bus(pan, 0.8);
    const ratios = mat === 'steel' ? [1, 1.52, 2.27, 2.96, 3.88] : [1, 1.59, 2.38, 3.14, 4.27];
    const decays = mat === 'steel' ? [0.55, 0.36, 0.22, 0.15, 0.09] : [0.32, 0.2, 0.13, 0.09, 0.06];
    const amps = [1, 0.55, 0.42, 0.26, 0.18];
    const g0 = vol * 0.16;
    for (let i = 0; i < ratios.length; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq * ratios[i] * (1 + (Math.random() - 0.5) * 0.012);
      const a = g0 * amps[i] * (0.7 + Math.random() * 0.6);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decays[i] * (0.8 + vol * 0.6));
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + decays[i] * 1.5 + 0.05);
      this.voices++;
      o.onended = () => { this.voices--; o.disconnect(); g.disconnect(); };
    }
    // 打撃のクリック
    const n = ctx.createBufferSource(); n.buffer = this.noise;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.12, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    n.connect(hp); hp.connect(ng); ng.connect(out);
    n.start(t, Math.random() * 1.5, 0.03);
  }
  note(i, vol = 0.6, pan = 0, mat = 'alu') {
    const f = PENTA[Math.max(0, Math.min(PENTA.length - 1, i))];
    this.clink(f, vol, pan, mat);
  }
  // 床に当たるコトン
  thud(vol = 0.5, pan = 0) {
    if (!this.ok || vol < 0.02) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.003;
    const out = this._bus(pan, 0.5);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.09);
    g.gain.setValueAtTime(vol * 0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.16);
    const n = ctx.createBufferSource(); n.buffer = this.noise;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(vol * 0.25, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(lp); lp.connect(ng); ng.connect(out); n.start(t, Math.random(), 0.08);
  }
  // ぴょん（缶がもどる）
  hop(pan = 0, up = 0) {
    if (!this.ok) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.005;
    const out = this._bus(pan, 0.4);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    const f0 = 420 + up * 40;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 2.3, t + 0.13);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2);
  }
  // ベルの和音
  chime(notes = [0, 2, 4, 5], gap = 0.07, vol = 0.5) {
    if (!this.ok) return;
    const ctx = this.ctx;
    notes.forEach((ni, k) => {
      const t = ctx.currentTime + 0.01 + k * gap;
      const f = PENTA[ni] * 0.5;
      const out = this._bus((k / (notes.length - 1 || 1) - 0.5) * 0.8, 1.2);
      [[1, 1, 1.6], [2.0, 0.4, 1.0], [3.01, 0.22, 0.6], [4.2, 0.12, 0.35]].forEach(([r, a, d]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f * r;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.09 * a, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
      });
    });
  }
  // ざわっ（崩れる瞬間の空気）
  whoosh(vol = 0.5) {
    if (!this.ok) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = this.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.5);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.12, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    n.connect(bp); bp.connect(g); g.connect(this._bus(0, 1)); n.start(t, 0, 1.0);
  }

  _startRoll() {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 0.9;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    this.rollGain = ctx.createGain(); this.rollGain.gain.value = 0;
    // ころころの凹凸感
    const lfo = ctx.createOscillator(); lfo.frequency.value = 23;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.35;
    this.rollAM = ctx.createGain(); this.rollAM.gain.value = 0.65;
    lfo.connect(lfoG); lfoG.connect(this.rollAM.gain);
    n.connect(bp); bp.connect(lp); lp.connect(this.rollAM); this.rollAM.connect(this.rollGain); this.rollGain.connect(this.master);
    n.start(); lfo.start();
    this.rollLfo = lfo;
  }
  setRoll(level) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const v = Math.min(0.12, level * 0.05);
    this.rollGain.gain.setTargetAtTime(v, t, 0.06);
    this.rollLfo.frequency.setTargetAtTime(12 + Math.min(40, level * 18), t, 0.1);
  }

  _startAmbient() {
    const ctx = this.ctx;
    // 冷蔵庫のかすかなうなり
    const hum = ctx.createGain(); hum.gain.value = 0.0; hum.connect(this.master);
    hum.gain.setTargetAtTime(1, ctx.currentTime, 2.0);
    [[100, 0.010], [200, 0.004], [300, 0.0015]].forEach(([f, a]) => {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = a; o.connect(g); g.connect(hum); o.start();
    });
    const n = ctx.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g = ctx.createGain(); g.gain.value = 0.02;
    n.connect(lp); lp.connect(g); g.connect(hum); n.start();
  }
  // 窓の外の小鳥（ときどき）
  tick(now) {
    if (!this.ok) return;
    if (now - this.lastBird > 7 + Math.random() * 60) {
      this.lastBird = now;
      const ctx = this.ctx;
      const out = this._bus(-0.8, 0.6);
      const k = 2 + Math.floor(Math.random() * 3), base = 2900 + Math.random() * 900;
      for (let i = 0; i < k; i++) {
        const t = ctx.currentTime + 0.05 + i * (0.11 + Math.random() * 0.05);
        const o = ctx.createOscillator(), gg = ctx.createGain();
        o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.05);
        o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.08);
        gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(0.012, t + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        o.connect(gg); gg.connect(out); o.start(t); o.stop(t + 0.1);
      }
    }
  }
}
