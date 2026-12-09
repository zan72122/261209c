'use strict';
// ---------- sounds, all synthesised with Web Audio ----------
const Snd = {
  ctx: null, master: null, ok: false,
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    this.master = c.createGain(); this.master.gain.value = 0.9;
    this.master.connect(comp); comp.connect(c.destination);
    // noise buffer
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    this.noiseBuf = buf;
    const wbuf = c.createBuffer(1, len, c.sampleRate), wd = wbuf.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    this.whiteBuf = wbuf;
    this.ok = true;
    this.initAmbience();
    this.initInflate();
    this.initJet();
  },
  noise(white) { const s = this.ctx.createBufferSource(); s.buffer = white ? this.whiteBuf : this.noiseBuf; s.loop = true; s.loopStart = Math.random(); return s; },
  initAmbience() {
    const c = this.ctx;
    const n = this.noise(); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = c.createGain(); g.gain.value = 0.05;
    n.connect(f); f.connect(g); g.connect(this.master); n.start();
    this.roomTone = g;
    // outside wind (heard more when outside)
    const wn = this.noise(); const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.6;
    const wg = c.createGain(); wg.gain.value = 0.0;
    wn.connect(wf); wf.connect(wg); wg.connect(this.master); wn.start();
    this.wind = { g: wg, f: wf };
  },
  initInflate() {
    const c = this.ctx;
    const n = this.noise(true); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.9;
    const g = c.createGain(); g.gain.value = 0;
    n.connect(f); f.connect(g); g.connect(this.master); n.start();
    // rubber stretch tone
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 220;
    const og = c.createGain(); og.gain.value = 0;
    o.connect(og); og.connect(this.master); o.start();
    this.inf = { g, f, o, og };
  },
  initJet() {
    const c = this.ctx;
    // buzzing neck: sawtooth with flutter AM
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120;
    const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 121;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 2;
    const am = c.createGain(); am.gain.value = 0.5;
    const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 23;
    const lfoG = c.createGain(); lfoG.gain.value = 0.5;
    lfo.connect(lfoG); lfoG.connect(am.gain);
    const g = c.createGain(); g.gain.value = 0;
    const g2 = c.createGain(); g2.gain.value = 0.35;
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(am); am.connect(g); g.connect(this.master);
    o.start(); o2.start(); lfo.start();
    // hiss
    const n = this.noise(true); const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2200; nf.Q.value = 0.7;
    const ng = c.createGain(); ng.gain.value = 0;
    n.connect(nf); nf.connect(ng); ng.connect(this.master); n.start();
    this.jet = { o, o2, lp, lfo, g, ng, nf };
  },
  // continuous controls (called every frame)
  setInflate(on, V) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, I = this.inf;
    I.g.gain.setTargetAtTime(on ? 0.16 * (1 - V * 0.5) : 0, t, on ? 0.05 : 0.04);
    I.f.frequency.setTargetAtTime(700 + V * 900, t, 0.1);
    I.og.gain.setTargetAtTime(on ? 0.018 + V * 0.02 : 0, t, 0.06);
    I.o.frequency.setTargetAtTime(160 + V * 260 + Math.random() * 12, t, 0.05);
  },
  setJet(flow, V) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, J = this.jet;
    const on = flow > 0.01;
    const f = 70 + 190 * Math.sqrt(Math.max(V, 0)) + (Math.random() - 0.5) * 25;
    J.o.frequency.setTargetAtTime(f, t, 0.02);
    J.o2.frequency.setTargetAtTime(f * 1.007, t, 0.02);
    J.lfo.frequency.setTargetAtTime(14 + 18 * flow + Math.random() * 4, t, 0.05);
    J.lp.frequency.setTargetAtTime(600 + 1800 * flow, t, 0.05);
    J.g.gain.setTargetAtTime(on ? 0.22 * Math.min(1, flow * 1.4) : 0, t, on ? 0.015 : 0.05);
    J.ng.gain.setTargetAtTime(on ? 0.05 * flow : 0, t, 0.04);
  },
  setOutside(k) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.wind.g.gain.setTargetAtTime(0.012 + 0.08 * k, t, 0.5);
    this.wind.f.frequency.setTargetAtTime(380 + 300 * Math.sin(t * 0.3), t, 0.5);
    this.roomTone.gain.setTargetAtTime(0.05 * (1 - k), t, 0.5);
  },
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); },
  tone(freq, dur, type = 'sine', vol = 0.2, when = 0, glide) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    const g = c.createGain(); this.env(g, t, 0.008, vol, dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  bell(freq, when = 0, vol = 0.12) {
    if (!this.ok) return;
    for (const [m, v, d] of [[1, 1, 1.4], [2.76, 0.35, 0.6], [5.4, 0.15, 0.3], [2, 0.25, 0.9]]) this.tone(freq * m, d, 'sine', vol * v, when);
  },
  marimba(freq, when = 0, vol = 0.18) {
    if (!this.ok) return;
    this.tone(freq, 0.45, 'sine', vol, when); this.tone(freq * 4, 0.08, 'sine', vol * 0.25, when); this.tone(freq * 10, 0.03, 'sine', vol * 0.08, when);
  },
  pfft() { // last puff of air
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const n = this.noise(true); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 1;
    const g = c.createGain(); this.env(g, t, 0.01, 0.12, 0.18);
    n.connect(f); f.connect(g); g.connect(this.master); n.start(t); n.stop(t + 0.3);
    this.tone(140, 0.12, 'sawtooth', 0.05, 0, 70);
  },
  squeak() { this.tone(900 + Math.random() * 700, 0.09, 'sine', 0.03, 0, 1300 + Math.random() * 900); },
  bump(v = 1) { this.tone(90, 0.12, 'sine', 0.12 * v, 0, 50); },
  door() {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const n = this.noise(); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
    const am = c.createGain(); am.gain.value = 0.6;
    const lfo = c.createOscillator(); lfo.frequency.value = 17; const lg = c.createGain(); lg.gain.value = 0.4; lfo.connect(lg); lg.connect(am.gain);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.08); g.gain.setValueAtTime(0.35, t + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    n.connect(f); f.connect(am); am.connect(g); g.connect(this.master); n.start(t); lfo.start(t); n.stop(t + 0.8); lfo.stop(t + 0.8);
    this.tone(260, 0.06, 'triangle', 0.07, 0.72);
  },
  // simple formant voice
  voice(kind, when = 0) {
    if (!this.ok) return;
    const c = this.ctx;
    const mk = (t, dur, f0, f1, form, q, vol, vib = 0, vibR = 6, type = 'sawtooth') => {
      const o = c.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      if (vib) { const l = c.createOscillator(); l.frequency.value = vibR; const lg = c.createGain(); lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
      const outs = [];
      const g = c.createGain(); this.env(g, t, 0.02, vol, dur);
      for (const [ff, qq, vv] of form) {
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = qq;
        if (Array.isArray(ff)) { bp.frequency.setValueAtTime(ff[0], t); bp.frequency.linearRampToValueAtTime(ff[1], t + dur * 0.5); bp.frequency.linearRampToValueAtTime(ff[2] || ff[1], t + dur); }
        else bp.frequency.value = ff;
        const bg = c.createGain(); bg.gain.value = vv;
        o.connect(bp); bp.connect(bg); bg.connect(g);
      }
      g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
    };
    const t = c.currentTime + when;
    if (kind === 'dog') { mk(t, 0.13, 820, 520, [[1100, 4, 1.4], [2300, 6, 0.6]], 0, 0.5); mk(t + 0.2, 0.13, 860, 540, [[1100, 4, 1.4], [2300, 6, 0.6]], 0, 0.5); }
    else if (kind === 'cat') mk(t, 0.6, 620, 560, [[[600, 1300, 800], 5, 1.5], [[1800, 2600, 2000], 8, 0.6]], 0, 0.45, 12, 5);
    else if (kind === 'sheep') mk(t, 0.75, 420, 380, [[[700, 900, 800], 5, 1.4], [2100, 7, 0.5]], 0, 0.42, 40, 9);
    else if (kind === 'duck') { mk(t, 0.14, 340, 300, [[1300, 9, 2.0], [2600, 9, 0.8]], 0, 0.5); mk(t + 0.2, 0.14, 330, 290, [[1300, 9, 2.0], [2600, 9, 0.8]], 0, 0.5); }
    else if (kind === 'chick') { for (let i = 0; i < 3; i++) this.tone(2600 + Math.random() * 400, 0.09, 'sine', 0.08, when + i * 0.13, 3600); }
    else if (kind === 'rabbit') { this.tone(1700, 0.06, 'sine', 0.05, when, 2300); this.tone(110, 0.1, 'sine', 0.12, when + 0.12, 60); this.tone(110, 0.1, 'sine', 0.12, when + 0.3, 60); }
  },
  bird() { // distant little bird outside
    if (!this.ok) return;
    const n = 2 + (Math.random() * 3) | 0, base = 3000 + Math.random() * 1500;
    for (let i = 0; i < n; i++) this.tone(base * (1 + Math.random() * 0.2), 0.07, 'sine', 0.025, i * 0.11, base * 1.35);
  },
  whoosh() {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const n = this.noise(true); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2500, t + 0.8); f.frequency.exponentialRampToValueAtTime(600, t + 1.8);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
    n.connect(f); f.connect(g); g.connect(this.master); n.start(t); n.stop(t + 2.1);
  },
  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((f, i) => this.bell(f, 0.15 + i * 0.12, 0.09));
    this.bell(2093, 0.95, 0.06);
  },
  chime(i) { const sc = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]; this.marimba(sc[i % sc.length]); },
};
