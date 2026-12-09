'use strict';
/* ---------- 音（すべて合成） ---------- */

const AUDIO = {
  ctx: null, master: null, ready: false, last: {}, muted: false,
  noise: null, brown: null,
  windGain: null, windFilter: null,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.005; comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(comp);
    comp.connect(ctx.destination);
    // ノイズ
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.brown = ctx.createBuffer(1, len * 2, ctx.sampleRate);
    const b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len * 2; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.2; }
    // 風
    const src = ctx.createBufferSource();
    src.buffer = this.brown; src.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass'; this.windFilter.frequency.value = 500;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    src.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
    src.start();
    // 葉ずれ（高い成分）
    const src2 = ctx.createBufferSource();
    src2.buffer = this.noise; src2.loop = true;
    this.leafFilter = ctx.createBiquadFilter();
    this.leafFilter.type = 'bandpass'; this.leafFilter.frequency.value = 3800; this.leafFilter.Q.value = 0.7;
    this.leafGain = ctx.createGain(); this.leafGain.gain.value = 0;
    src2.connect(this.leafFilter); this.leafFilter.connect(this.leafGain); this.leafGain.connect(this.master);
    src2.start();
    this.ready = true;
    if (ctx.state === 'suspended') ctx.resume();
  },

  now() { return this.ctx.currentTime; },
  ok(kind, gap) {
    if (!this.ready || this.ctx.state !== 'running') return false;
    const t = this.ctx.currentTime;
    if (this.last[kind] && t - this.last[kind] < gap) return false;
    this.last[kind] = t;
    return true;
  },
  out(pan) {
    if (pan === undefined || !this.ctx.createStereoPanner) return this.master;
    const p = this.ctx.createStereoPanner();
    p.pan.value = clamp((pan - 0.5) * 1.4, -0.8, 0.8);
    p.connect(this.master);
    return p;
  },

  updateAmbient(wind, storm) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.05 + wind * 0.09 + storm * 0.25, t, 0.3);
    this.windFilter.frequency.setTargetAtTime(380 + wind * 500 + storm * 1500, t, 0.3);
    this.leafGain.gain.setTargetAtTime(0.004 + wind * 0.012 + storm * 0.06, t, 0.3);
  },

  tone(freq0, freq1, start, dur, vol, type, dest, curve) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq0, start);
    if (freq1 !== freq0) {
      if (curve === 'lin') o.frequency.linearRampToValueAtTime(freq1, start + dur);
      else o.frequency.exponentialRampToValueAtTime(freq1, start + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(dest);
    o.start(start); o.stop(start + dur + 0.02);
  },

  noiseBurst(start, dur, vol, ftype, freq, q, dest, freq2) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = ftype; f.frequency.setValueAtTime(freq, start); f.Q.value = q;
    if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.01, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(start, Math.random() * 1.5); s.stop(start + dur + 0.02);
  },

  /* 鳥の声 */
  call(kind, pan) {
    if (!this.ok('call_' + kind, 0.18)) return;
    const t = this.now() + 0.01, o = this.out(pan);
    if (kind === 'sparrow') {
      const n = randi(2, 3);
      for (let i = 0; i < n; i++) {
        const st = t + i * rand(0.1, 0.14), f = rand(3900, 4600);
        this.tone(f, f * 0.68, st, 0.075, 0.07, 'sine', o);
        this.tone(f * 1.5, f * 1.0, st, 0.06, 0.018, 'triangle', o);
        this.noiseBurst(st, 0.04, 0.012, 'bandpass', 4200, 2, o);
      }
    } else if (kind === 'tit') {
      for (let i = 0; i < 3; i++) {
        const st = t + i * 0.22;
        this.tone(5600, 5300, st, 0.06, 0.05, 'sine', o);
        this.tone(4100, 3800, st + 0.075, 0.11, 0.06, 'sine', o);
      }
    } else if (kind === 'whiteeye') {
      const n = randi(5, 8);
      for (let i = 0; i < n; i++) {
        const st = t + i * 0.045, f = rand(4800, 7200);
        this.tone(f, f * rand(0.85, 1.15), st, 0.04, 0.035, 'sine', o);
      }
    } else if (kind === 'longtail') {
      if (Math.random() < 0.5) {
        for (let i = 0; i < 3; i++) this.tone(7600, 7200, t + i * 0.09, 0.05, 0.03, 'sine', o);
      } else {
        // ジュリリ
        const ctx = this.ctx;
        const car = ctx.createOscillator(); car.frequency.value = 3300;
        const mod = ctx.createOscillator(); mod.frequency.value = 55;
        const mg = ctx.createGain(); mg.gain.value = 0.5;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        const am = ctx.createGain(); am.gain.value = 0.5;
        mod.connect(mg); mg.connect(am.gain);
        car.connect(am); am.connect(g); g.connect(o);
        car.start(t); mod.start(t); car.stop(t + 0.3); mod.stop(t + 0.3);
      }
    } else if (kind === 'bulbul') {
      this.tone(2300, 3400, t, 0.16, 0.06, 'sine', o, 'lin');
      this.tone(3400, 2500, t + 0.16, 0.22, 0.06, 'sine', o, 'lin');
      this.tone(4600, 6800, t, 0.16, 0.008, 'sine', o, 'lin');
    } else if (kind === 'dove') {
      const seq = [[0, 0.2], [0.28, 0.2], [0.62, 0.32], [1.0, 0.24]];
      for (const [d, l] of seq) {
        this.tone(470, 430, t + d, l, 0.06, 'sine', o);
        this.tone(940, 860, t + d, l, 0.008, 'sine', o);
      }
    }
  },

  /* 葉っぱ・どんぐり */
  rustle(pan, vol) {
    if (!this.ok('rustle', 0.05)) return;
    const t = this.now(), o = this.out(pan);
    vol = vol || 1;
    this.noiseBurst(t, rand(0.12, 0.22), 0.06 * vol, 'bandpass', rand(3000, 5200), 0.9, o);
    this.noiseBurst(t + 0.03, 0.1, 0.03 * vol, 'highpass', 6000, 0.7, o);
  },
  tok(pan, vol) {
    if (!this.ok('tok', 0.04)) return;
    const t = this.now(), o = this.out(pan);
    vol = clamp(vol || 1, 0.1, 1);
    const f = rand(820, 1050);
    this.tone(f, f * 0.72, t, 0.07, 0.12 * vol, 'triangle', o);
    this.tone(f * 2.7, f * 2.2, t, 0.03, 0.04 * vol, 'sine', o);
    this.noiseBurst(t, 0.02, 0.05 * vol, 'bandpass', 2500, 1.5, o);
  },
  snap(pan) {
    if (!this.ok('snap', 0.06)) return;
    const t = this.now(), o = this.out(pan);
    this.noiseBurst(t, 0.035, 0.08, 'highpass', 1800, 0.8, o);
    this.tone(620, 380, t, 0.05, 0.05, 'triangle', o);
  },
  pickup(kind, pan) {
    if (kind === 'leaf') this.rustle(pan, 0.9);
    else if (kind === 'twig') this.snap(pan);
    else this.tok(pan, 0.5);
  },
  /* 巣に入った音：だんだん高くなる木琴 */
  weave(step, pan) {
    if (!this.ready) return;
    const t = this.now(), o = this.out(pan);
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568, 1760, 2093];
    const f = scale[clamp(step, 0, scale.length - 1)];
    this.tone(f, f, t, 0.6, 0.12, 'sine', o);
    this.tone(f * 4, f * 4, t, 0.09, 0.03, 'sine', o);
    this.tone(f * 2, f * 2, t, 0.25, 0.025, 'sine', o);
    this.noiseBurst(t, 0.18, 0.04, 'bandpass', 2600, 0.8, o);
  },
  flutter(pan, n, vol) {
    if (!this.ok('flutter', 0.08)) return;
    const t = this.now(), o = this.out(pan);
    n = n || 5; vol = vol || 1;
    for (let i = 0; i < n; i++) this.noiseBurst(t + i * 0.07, 0.05, 0.05 * vol, 'bandpass', rand(700, 1300), 1.2, o);
  },
  /* 全員の羽ばたき → 大きな風 */
  wingsChorus(dur) {
    if (!this.ready) return;
    const t = this.now(), o = this.master;
    let tt = 0, k = 0;
    while (tt < dur) {
      const v = 0.05 + 0.1 * (tt / dur);
      this.noiseBurst(t + tt, 0.06, v, 'bandpass', rand(600, 1100), 1, o);
      this.noiseBurst(t + tt + 0.01, 0.05, v * 0.6, 'bandpass', rand(1500, 2400), 1, o);
      tt += lerp(0.15, 0.075, tt / dur);
      k++;
    }
  },
  whoosh() {
    if (!this.ready) return;
    const ctx = this.ctx, t = this.now();
    const s = ctx.createBufferSource(); s.buffer = this.brown;
    const s2 = ctx.createBufferSource(); s2.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6;
    f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(2200, t + 1.4); f.frequency.exponentialRampToValueAtTime(700, t + 4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    s.connect(f); s2.connect(g2); g2.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s2.start(t); s.stop(t + 4.6); s2.stop(t + 4.6);
    // きらめく音階
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093, 2637];
    notes.forEach((nf, i) => {
      const st = t + 0.3 + i * 0.11;
      this.tone(nf, nf, st, 1.4, 0.05, 'sine', this.master);
      this.tone(nf * 2.76, nf * 2.76, st, 0.4, 0.012, 'sine', this.master);
    });
    // あたたかい和音
    [261.63, 329.63, 392, 523.25].forEach((nf) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = nf;
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0.0001, t + 0.5); gg.gain.exponentialRampToValueAtTime(0.03, t + 1.8); gg.gain.exponentialRampToValueAtTime(0.0001, t + 6.5);
      o.connect(gg); gg.connect(this.master); o.start(t + 0.5); o.stop(t + 6.6);
    });
  },
  softLand(pan) {
    if (!this.ok('land', 0.09)) return;
    const t = this.now(), o = this.out(pan);
    this.noiseBurst(t, 0.06, 0.012, 'bandpass', rand(2500, 4500), 1, o);
  },
  tree(pan) {
    if (!this.ok('tree', 0.25)) return;
    const t = this.now(), o = this.out(pan);
    this.noiseBurst(t, 0.6, 0.09, 'bandpass', 2600, 0.5, o, 4200);
    this.noiseBurst(t + 0.1, 0.5, 0.05, 'bandpass', 5200, 0.7, o);
  },
};
