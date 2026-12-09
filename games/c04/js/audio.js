'use strict';
// 音はすべてその場で合成する（外部ファイルなし）
G.audio = (function () {
  let ac = null, master = null, noiseBuf = null, windGain = null, windFilter = null;
  const last = {};
  function ok(name, gap) {
    const t = performance.now();
    if (last[name] && t - last[name] < gap) return false;
    last[name] = t; return true;
  }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    master = ac.createGain(); master.gain.value = 0.75;
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.5 + b * 2.2; }
    // 風の環境音
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    windFilter = ac.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 420;
    windGain = ac.createGain(); windGain.gain.value = 0.0;
    src.connect(windFilter); windFilter.connect(windGain); windGain.connect(master); src.start();
  }
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(type, f0, f1, dur, vol, delay = 0, attack = 0.005) {
    if (!ac) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, attack, vol, dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + attack + dur + 0.05);
  }
  function noise(dur, vol, type, freq, q = 1, delay = 0, f2) {
    if (!ac) return;
    const t = ac.currentTime + delay;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac.createGain(); env(g, t, Math.min(0.02, dur * 0.3), vol, dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.1);
  }
  return {
    init,
    get ready() { return !!ac; },
    // シーソーの端がタイヤに当たる「とん」
    thump(v) {
      if (!ac || !ok('thump', 70)) return;
      v = G.clamp(v, 0.15, 1.2);
      tone('sine', 120, 52, 0.28, 0.55 * v);
      noise(0.12, 0.25 * v, 'lowpass', 380);
      tone('triangle', 620 + Math.random() * 40, 600, 0.09, 0.035 * v, 0.01);
      tone('triangle', 935, 930, 0.07, 0.025 * v, 0.012);
    },
    creak() {
      if (!ac || !ok('creak', 380)) return;
      const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(170, t); o.frequency.linearRampToValueAtTime(240, t + 0.22);
      f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 9;
      env(g, t, 0.04, 0.05, 0.22);
      o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + 0.35);
    },
    pop(p = 1) { if (!ac || !ok('pop', 40)) return; tone('sine', 480 * p, 880 * p, 0.09, 0.12); },
    knock(p = 1) {
      if (!ac || !ok('knock', 35)) return;
      tone('triangle', 430 * p, 400 * p, 0.07, 0.12);
      noise(0.03, 0.08, 'bandpass', 2200, 2);
    },
    tick() { if (!ac || !ok('tick', 60)) return; tone('triangle', 1500 + Math.random() * 600, 1400, 0.025, 0.03); },
    plop() { if (!ac || !ok('plop', 45)) return; tone('sine', 260 + Math.random() * 60, 170, 0.08, 0.1); noise(0.04, 0.05, 'lowpass', 900); },
    rustle(v = 1) { if (!ac || !ok('rustle', 200)) return; noise(0.5, 0.12 * v, 'bandpass', 2600, 0.7, 0, 1600); },
    chirp() {
      if (!ac) return;
      const n = 2 + (Math.random() * 2 | 0), base = 3600 + Math.random() * 900;
      for (let i = 0; i < n; i++) tone('sine', base, base * 0.72, 0.06, 0.035, i * 0.11);
    },
    arrive() { if (!ac || !ok('arrive', 90)) return; tone('sine', 880, 880, 0.08, 0.07); tone('sine', 1320, 1320, 0.1, 0.07, 0.09); },
    whoosh() { if (!ac) return; noise(2.6, 0.3, 'bandpass', 300, 0.8, 0, 1400); noise(2.2, 0.18, 'lowpass', 500, 1, 0.4, 250); },
    jingle() {
      if (!ac) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
      notes.forEach((f, i) => {
        tone('triangle', f, f, 0.9, 0.09, 0.3 + i * 0.13, 0.01);
        tone('sine', f * 2, f * 2, 0.5, 0.025, 0.3 + i * 0.13, 0.005);
      });
      [523.25, 659.25, 783.99].forEach(f => tone('sine', f, f, 2.4, 0.05, 1.2, 0.2));
    },
    setWind(w) {
      if (!ac || !windGain) return;
      const t = ac.currentTime;
      windGain.gain.setTargetAtTime(0.025 + 0.13 * w, t, 0.4);
      windFilter.frequency.setTargetAtTime(350 + 700 * w, t, 0.5);
    }
  };
})();
