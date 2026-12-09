'use strict';
// Web Audio で合成する小さな音たち（素材ファイルなし）
(function (G) {
  let ac = null, master = null, noiseBuf = null;
  let rainGain = null, windGain = null;
  const A = (G.audio = {});

  A.ensure = function () {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      ac = null;
      return;
    }
    master = ac.createGain();
    master.gain.value = 0.6;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    master.connect(comp);
    comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startAmbient();
  };
  A.ready = () => !!ac && ac.state === 'running';

  function now() { return ac.currentTime; }
  function env(g, t0, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }
  function noiseSrc() {
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    return s;
  }
  function osc(type, f) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    return o;
  }

  function startAmbient() {
    // 雨上がりのしずくの気配（ごく小さなホワイトノイズ）
    const n = noiseSrc();
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    rainGain = ac.createGain();
    rainGain.gain.value = 0.012;
    n.connect(hp); hp.connect(rainGain); rainGain.connect(master);
    n.start();
    // そよ風
    const n2 = noiseSrc();
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    windGain = ac.createGain();
    windGain.gain.value = 0.018;
    const lfo = osc('sine', 0.06);
    const lfoG = ac.createGain();
    lfoG.gain.value = 0.012;
    lfo.connect(lfoG); lfoG.connect(windGain.gain);
    n2.connect(lp); lp.connect(windGain); windGain.connect(master);
    n2.start(0, 0.7); lfo.start();
  }

  A.setRain = function (v) {
    if (!ac || !rainGain) return;
    rainGain.gain.setTargetAtTime(0.012 * v + 0.0001, now(), 0.8);
  };

  // 葉っぱが水に落ちる「ぽちゃ」
  A.plop = function (size) {
    if (!ac) return;
    size = size || 1;
    const t = now();
    const f0 = (620 + Math.random() * 260) / size;
    const o = osc('sine', f0);
    o.frequency.setValueAtTime(f0 * 1.7, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + 0.13);
    const g = ac.createGain();
    env(g, t, 0.004, 0.28, 0.16);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.25);
    const o2 = osc('sine', f0 * 2.3);
    o2.frequency.setValueAtTime(f0 * 2.4, t + 0.05);
    o2.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 0.12);
    const g2 = ac.createGain();
    env(g2, t + 0.05, 0.004, 0.08, 0.08);
    o2.connect(g2); g2.connect(master);
    o2.start(t + 0.05); o2.stop(t + 0.2);
    const n = noiseSrc();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.8;
    const gn = ac.createGain();
    env(gn, t, 0.003, 0.07, 0.1);
    n.connect(bp); bp.connect(gn); gn.connect(master);
    n.start(t, Math.random() * 1.5); n.stop(t + 0.18);
  };

  // しずく
  A.drip = function (v) {
    if (!ac) return;
    v = v === undefined ? 1 : v;
    const t = now();
    const f0 = 1400 + Math.random() * 900;
    const o = osc('sine', f0);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.9, t + 0.05);
    const g = ac.createGain();
    env(g, t, 0.002, 0.05 * v, 0.06);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.12);
  };

  // かさかさ
  A.rustle = function (v) {
    if (!ac) return;
    v = v || 1;
    const t = now();
    for (let k = 0; k < 3; k++) {
      const n = noiseSrc();
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600 + Math.random() * 2400;
      bp.Q.value = 1.2;
      const g = ac.createGain();
      const t0 = t + k * (0.03 + Math.random() * 0.04);
      env(g, t0, 0.006, 0.05 * v, 0.06 + Math.random() * 0.06);
      n.connect(bp); bp.connect(g); g.connect(master);
      n.start(t0, Math.random() * 1.5); n.stop(t0 + 0.2);
    }
  };

  // 木琴のような音
  A.note = function (freq, vol, dur, delay) {
    if (!ac) return;
    const t = now() + (delay || 0);
    vol = vol || 0.15;
    dur = dur || 0.6;
    const o = osc('sine', freq);
    const g = ac.createGain();
    env(g, t, 0.004, vol, dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
    const o2 = osc('sine', freq * 4.01);
    const g2 = ac.createGain();
    env(g2, t, 0.002, vol * 0.25, dur * 0.18);
    o2.connect(g2); g2.connect(master);
    o2.start(t); o2.stop(t + dur * 0.3);
    const o3 = osc('triangle', freq * 2);
    const g3 = ac.createGain();
    env(g3, t, 0.003, vol * 0.12, dur * 0.4);
    o3.connect(g3); g3.connect(master);
    o3.start(t); o3.stop(t + dur * 0.5);
  };
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  A.step = function (i) {
    const f = 392 * Math.pow(2, PENTA[Math.min(i, PENTA.length - 1)] / 12);
    A.note(f, 0.11, 0.5);
    A.drip(0.6);
  };
  A.settle = function (i) {
    const f = 523.25 * Math.pow(2, PENTA[(i % 6)] / 12);
    A.note(f, 0.06, 0.35);
  };
  A.chime = function (base) {
    base = base || 523.25;
    [0, 4, 7, 12, 16].forEach((s, k) => A.note(base * Math.pow(2, s / 12), 0.1, 0.8, k * 0.09));
  };
  A.boop = function (p) {
    if (!ac) return;
    p = p || 1;
    const t = now();
    const o = osc('sine', 420 * p);
    o.frequency.setValueAtTime(420 * p, t);
    o.frequency.exponentialRampToValueAtTime(720 * p, t + 0.1);
    const g = ac.createGain();
    env(g, t, 0.006, 0.12, 0.14);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.2);
  };
  A.curl = function () {
    if (!ac) return;
    const t = now();
    const o = osc('sine', 700);
    o.frequency.setValueAtTime(700, t);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.12);
    const g = ac.createGain();
    env(g, t, 0.004, 0.1, 0.12);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.2);
  };
  A.whoosh = function () {
    if (!ac) return;
    const t = now();
    const n = noiseSrc();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.exponentialRampToValueAtTime(1800, t + 0.25);
    bp.frequency.exponentialRampToValueAtTime(700, t + 0.5);
    const g = ac.createGain();
    env(g, t, 0.08, 0.05, 0.4);
    n.connect(bp); bp.connect(g); g.connect(master);
    n.start(t, Math.random()); n.stop(t + 0.6);
  };

  // 晴れ間の和音
  A.sun = function () {
    if (!ac) return;
    const t = now();
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(3200, t + 2.5);
    lp.connect(master);
    [261.63, 329.63, 392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      ['sine', 'triangle'].forEach((ty, j) => {
        const o = osc(ty, f * (j ? 1.003 : 1));
        const g = ac.createGain();
        const v = (j ? 0.018 : 0.03) * (i > 3 ? 0.7 : 1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v, t + 0.9 + i * 0.12);
        g.gain.setValueAtTime(v, t + 2.6);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 6.0);
        o.connect(g); g.connect(lp);
        o.start(t); o.stop(t + 6.2);
      });
    });
    A.chime(783.99);
  };

  // 小鳥のさえずり
  A.bird = function (v) {
    if (!ac) return;
    v = v || 1;
    const t0 = now();
    const n = 2 + Math.floor(Math.random() * 4);
    const base = 2600 + Math.random() * 1400;
    let t = t0;
    for (let i = 0; i < n; i++) {
      const o = osc('sine', base);
      const up = Math.random() < 0.6;
      const d = 0.05 + Math.random() * 0.06;
      o.frequency.setValueAtTime(base * (up ? 0.85 : 1.25), t);
      o.frequency.exponentialRampToValueAtTime(base * (up ? 1.35 : 0.8), t + d);
      const g = ac.createGain();
      env(g, t, 0.008, 0.035 * v, d);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + d + 0.05);
      t += d + 0.04 + Math.random() * 0.05;
    }
  };

  // てんとう虫の羽音
  A.buzz = function (dur) {
    if (!ac) return;
    const t = now();
    dur = dur || 1;
    const o = osc('sawtooth', 120);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.025, t + 0.1);
    g.gain.setValueAtTime(0.025, t + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  };
})(window.G);
