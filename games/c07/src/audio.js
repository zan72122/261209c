// 音はすべてその場で合成する（音声ファイルなし）
export class Sound {
  constructor() {
    this.ctx = null;
    this.ok = false;
    this.rain = 1;
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4;
      comp.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = 0.75;
      this.master.connect(comp);
      // かるい残響（ディレイ）
      this.fx = ctx.createGain(); this.fx.gain.value = 0.22;
      const d = ctx.createDelay(1); d.delayTime.value = 0.17;
      const fb = ctx.createGain(); fb.gain.value = 0.32;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
      this.fx.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.master);
      // ノイズ
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.noise = buf;
      // 波の音
      const wn = ctx.createBufferSource(); wn.buffer = buf; wn.loop = true;
      const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 520;
      this.waveGain = ctx.createGain(); this.waveGain.gain.value = 0.0;
      wn.connect(wf); wf.connect(this.waveGain); this.waveGain.connect(this.master);
      wn.start();
      // 雨の音
      const rn = ctx.createBufferSource(); rn.buffer = buf; rn.loop = true; rn.playbackRate.value = 0.93;
      const rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 2400;
      this.rainGain = ctx.createGain(); this.rainGain.gain.value = 0;
      rn.connect(rf); rf.connect(this.rainGain); this.rainGain.connect(this.master);
      rn.start();
      this.ok = true;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
  get t() { return this.ctx ? this.ctx.currentTime : 0; }
  ambient(time, rain) {
    if (!this.ok) return;
    const w = 0.05 + 0.035 * (0.5 + 0.5 * Math.sin(time * 0.55)) + 0.02 * Math.sin(time * 0.21);
    this.waveGain.gain.setTargetAtTime(w, this.t, 0.3);
    this.rainGain.gain.setTargetAtTime(0.05 * rain, this.t, 0.4);
  }
  env(g, t0, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  osc(type, f0, f1, t0, dur, vol, a = 0.006, fx = 0.4) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.8);
    const g = ctx.createGain();
    this.env(g, t0, a, vol, dur);
    o.connect(g); g.connect(this.master);
    if (fx) { const s = ctx.createGain(); s.gain.value = fx; g.connect(s); s.connect(this.fx); }
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  noiseBurst(t0, dur, vol, type, f0, f1, q = 1) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain();
    this.env(g, t0, 0.01, vol, dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  // 鉄が「カン」と当たる音
  clink(vol = 1) {
    if (!this.ok) return;
    const t = this.t, b = 1100 + Math.random() * 500;
    for (const [r, v, d] of [[1, 0.09, 0.35], [2.76, 0.05, 0.25], [5.4, 0.03, 0.16], [8.93, 0.015, 0.1]]) {
      this.osc('sine', b * r, b * r, t, d, v * vol, 0.002, 0.5);
    }
  }
  // 磁石からはなれる「ぴゅん」
  zing() {
    if (!this.ok) return;
    const t = this.t;
    this.osc('sine', 1900 + Math.random() * 300, 700, t, 0.16, 0.035, 0.004, 0.3);
  }
  // 家が「にょきっ」
  grow(level = 0) {
    if (!this.ok) return;
    const t = this.t, base = 240 * Math.pow(1.19, level) * (0.95 + Math.random() * 0.1);
    this.osc('sine', base, base * 2.3, t, 0.22, 0.16, 0.01, 0.35);
    this.osc('triangle', base * 2, base * 4.2, t + 0.02, 0.16, 0.04, 0.01, 0.2);
    this.noiseBurst(t, 0.08, 0.05, 'bandpass', 1800, 900, 2);
  }
  // 屋根がかわる「ぽろん」
  morph() {
    if (!this.ok) return;
    const t = this.t;
    const n = [1046.5, 1318.5, 1568];
    n.forEach((f, i) => this.osc('sine', f, f, t + 0.05 + i * 0.06, 0.5, 0.035, 0.005, 0.6));
  }
  bridge() {
    if (!this.ok) return;
    const t = this.t;
    [784, 988, 1175, 1568].forEach((f, i) => this.osc('triangle', f, f, t + i * 0.08, 0.5, 0.045, 0.005, 0.6));
  }
  splash(vol = 1) {
    if (!this.ok) return;
    const t = this.t;
    this.noiseBurst(t, 0.45, 0.18 * vol, 'bandpass', 700, 2600, 0.8);
    this.noiseBurst(t + 0.05, 0.3, 0.1 * vol, 'highpass', 3000, 5000, 0.5);
  }
  thud() {
    if (!this.ok) return;
    const t = this.t;
    this.osc('sine', 120, 50, t, 0.3, 0.25, 0.005, 0.1);
  }
  honk() {
    if (!this.ok) return;
    const t = this.t;
    for (const k of [0, 0.2]) {
      for (const f of [392, 494]) this.osc('square', f, f, t + k, 0.15, 0.03, 0.01, 0.1);
    }
  }
  click() {
    if (!this.ok) return;
    const t = this.t;
    this.osc('square', 2400, 1800, t, 0.03, 0.02, 0.001, 0);
  }
  gull() {
    if (!this.ok) return;
    const t = this.t;
    for (let i = 0; i < 2; i++) this.osc('sine', 1450 + Math.random() * 200, 980, t + i * 0.28, 0.24, 0.018, 0.02, 0.5);
  }
  pop() {
    if (!this.ok) return;
    const t = this.t;
    this.osc('sine', 600, 1300, t, 0.1, 0.06, 0.004, 0.3);
  }
  fish() {
    if (!this.ok) return;
    const t = this.t;
    this.osc('sine', 500, 900, t, 0.12, 0.05, 0.004, 0.3);
    this.noiseBurst(t + 0.55, 0.25, 0.08, 'bandpass', 1500, 900, 1);
  }
  // 晴れたときのファンファーレ
  fanfare() {
    if (!this.ok) return;
    const t = this.t;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.5, 1567.98, 2093];
    notes.forEach((f, i) => {
      this.osc('sine', f, f, t + i * 0.11, 1.2, 0.06, 0.005, 0.7);
      this.osc('sine', f * 2, f * 2, t + i * 0.11, 0.5, 0.015, 0.005, 0.5);
    });
    [261.63, 329.63, 392].forEach((f) => this.osc('triangle', f, f, t + 0.9, 2.2, 0.05, 0.3, 0.6));
  }
  wiggle() {
    if (!this.ok) return;
    const t = this.t;
    [1318.5, 1568, 2093, 2637].forEach((f, i) => this.osc('sine', f, f, t + i * 0.05, 0.35, 0.03, 0.004, 0.6));
  }
}
