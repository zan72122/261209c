'use strict';
// ------------------------------------------------------------
//  音（すべて WebAudio で合成。音源ファイルなし）
// ------------------------------------------------------------
const Sound = (() => {
  let ac = null, master, revIn, pinkBuf, whiteBuf;
  let windG, windBP, whistleG, whistleBP, rollG, rollLP, droneG;
  let nextPad = 0, night = false;
  const S = {};

  // D メジャー・ペンタトニック
  const NOTE = {
    D3: 146.83, E3: 164.81, Fs3: 185.0, A3: 220.0, B3: 246.94,
    D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440.0, B4: 493.88,
    D5: 587.33, E5: 659.26, Fs5: 739.99, A5: 880.0, B5: 987.77,
    D6: 1174.66, E6: 1318.5, Fs6: 1479.98,
  };
  S.NOTE = NOTE;
  S.SCALE = [NOTE.D5, NOTE.E5, NOTE.Fs5, NOTE.A5, NOTE.B5, NOTE.D6, NOTE.E6];

  function makePink(sec) {
    const len = Math.floor(ac.sampleRate * sec);
    const b = ac.createBuffer(1, len, ac.sampleRate);
    const d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return b;
  }
  function makeWhite(sec) {
    const len = Math.floor(ac.sampleRate * sec);
    const b = ac.createBuffer(1, len, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function makeIR(sec) {
    const len = Math.floor(ac.sampleRate * sec);
    const b = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * t);
        d[i] = lp * Math.pow(1 - t, 2.4) * (i < 300 ? i / 300 : 1) * 1.4;
      }
    }
    return b;
  }
  function gain(v) { const g = ac.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; return b; }
  function chain() { for (let i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); }
  function panner(p) {
    if (ac.createStereoPanner) { const n = ac.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; }
    return gain(1);
  }
  function src(buf, loop) { const s = ac.createBufferSource(); s.buffer = buf; s.loop = !!loop; return s; }

  S.ready = () => !!ac;

  S.init = function () {
    if (ac) { if (ac.state !== 'running') { try { ac.resume(); } catch (e) { /* noop */ } } return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { ac = null; return; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3.5;
    comp.attack.value = 0.008; comp.release.value = 0.35;
    comp.connect(ac.destination);
    master = gain(0);
    master.connect(comp);
    master.gain.setTargetAtTime(0.9, ac.currentTime, 0.8);

    const conv = ac.createConvolver();
    conv.buffer = makeIR(3.6);
    revIn = gain(1);
    const revOut = gain(0.5);
    chain(revIn, conv, revOut, master);

    pinkBuf = makePink(4);
    whiteBuf = makeWhite(1.5);

    // 風（いつも吹いている）
    const w = src(pinkBuf, true);
    windBP = filt('bandpass', 420, 0.6);
    windG = gain(0);
    chain(w, windBP, windG, master);
    whistleBP = filt('bandpass', 1200, 5);
    whistleG = gain(0);
    chain(w, whistleBP, whistleG, master);
    whistleG.connect(revIn);
    w.start();

    // 車輪がアスファルトを転がる音
    const r = src(pinkBuf, true);
    rollLP = filt('lowpass', 240, 0.9);
    const rollHP = filt('highpass', 60, 0.7);
    rollG = gain(0);
    chain(r, rollHP, rollLP, rollG, master);
    r.start(0, 1.3);

    // 低いドローン（D と A）
    droneG = gain(0);
    const o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = 73.42;
    const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = 110.1;
    const o3 = ac.createOscillator(); o3.type = 'triangle'; o3.frequency.value = 146.6;
    const g3 = gain(0.25);
    o1.connect(droneG); o2.connect(droneG); chain(o3, g3, droneG);
    droneG.connect(master); droneG.connect(revIn);
    o1.start(); o2.start(); o3.start();
    droneG.gain.setTargetAtTime(0.022, ac.currentTime, 3);

    // iOS のロック解除
    const sb = ac.createBuffer(1, 1, 22050); const ss = src(sb); ss.connect(ac.destination); ss.start(0);
    nextPad = ac.currentTime + 1.2;

    document.addEventListener('visibilitychange', () => {
      if (!ac) return;
      if (document.hidden) ac.suspend(); else ac.resume();
    });
  };

  // ふんわりしたパッド（生成的に鳴らし続ける）
  function padNote(freq, t, dur, vol) {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator();
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.value = freq; o2.frequency.value = freq * 2.003; o1.detune.value = -5;
    const lp = filt('lowpass', night ? 1500 : 950, 0.3);
    const g2 = gain(0.22);
    const g = gain(0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o1.connect(lp); chain(o2, g2, lp); lp.connect(g);
    g.connect(master); g.connect(revIn);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  }

  // 鈴（共鳴の音）
  function bell(freq, when, vol, pan, rev) {
    const t = ac.currentTime + (when || 0);
    const out = gain(vol);
    const pn = panner(pan || 0);
    chain(out, pn);
    pn.connect(master);
    const send = gain(rev === undefined ? 0.8 : rev);
    pn.connect(send); send.connect(revIn);
    const parts = [[1, 1, 2.8], [2.0, 0.3, 1.6], [3.0, 0.1, 0.9], [4.2, 0.05, 0.5], [0.5, 0.12, 2.0]];
    for (const p of parts) {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq * p[0];
      const g = gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(p[1], t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
      chain(o, g, out);
      o.start(t); o.stop(t + p[2] + 0.05);
    }
  }
  S.bell = function (freq, when, vol, pan) { if (ac) bell(freq, when, vol, pan); };

  S.kick = function (power) {
    if (!ac) return;
    const t = ac.currentTime; power = power || 1;
    const n = src(whiteBuf);
    const bp = filt('bandpass', 1500, 0.9);
    const g = gain(0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09 * power, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    chain(n, bp, g, master);
    n.start(t, Math.random() * 0.8, 0.3);
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    const og = gain(0);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.11 * power, t + 0.01);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    chain(o, og, master);
    o.start(t); o.stop(t + 0.2);
  };

  S.whoosh = function (str) {
    if (!ac) return;
    const t = ac.currentTime; str = str || 1;
    const n = src(pinkBuf);
    const bp = filt('bandpass', 300, 1.3);
    bp.frequency.setValueAtTime(320, t);
    bp.frequency.exponentialRampToValueAtTime(1500, t + 0.35);
    bp.frequency.exponentialRampToValueAtTime(650, t + 0.9);
    const g = gain(0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22 * str, t + 0.13);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    chain(n, bp, g, master);
    const s = gain(0.3); g.connect(s); s.connect(revIn);
    n.start(t, Math.random() * 2, 1.1);
  };

  S.land = function (v) {
    if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
    const og = gain(0);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.1 * v, t + 0.008);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    chain(o, og, master);
    o.start(t); o.stop(t + 0.16);
    const n = src(whiteBuf);
    const hp = filt('highpass', 2600, 0.8);
    const g = gain(0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05 * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    chain(n, hp, g, master);
    n.start(t, Math.random(), 0.08);
  };

  // スズメのさえずり
  S.chirp = function (pan) {
    if (!ac) return;
    const t0 = ac.currentTime;
    const k = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < k; i++) {
      const t = t0 + i * 0.085 + Math.random() * 0.03;
      const o = ac.createOscillator(); o.type = 'sine';
      const f = 3300 + Math.random() * 900;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.035);
      o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.06);
      const g = gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.022, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      const p = panner(pan || 0);
      chain(o, g, p, master);
      o.start(t); o.stop(t + 0.08);
    }
  };

  // 遠くの電車（ガタン ゴトン）
  S.clack = function (vol) {
    if (!ac) return;
    const t0 = ac.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = t0 + i * 0.13;
      const n = src(whiteBuf);
      const lp = filt('lowpass', 420, 1.2);
      const g = gain(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * (i ? 0.8 : 1), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      chain(n, lp, g, master);
      const s = gain(0.6); g.connect(s); s.connect(revIn);
      n.start(t, Math.random(), 0.12);
    }
  };

  // 仲間と共鳴したときの和音
  S.resonance = function (f1, f2) {
    if (!ac) return;
    bell(f1, 0, 0.13, -0.2);
    bell(f2, 0.18, 0.12, 0.3);
    bell(f1 * 1.5, 0.36, 0.06, 0);
    bell(f2 * 2, 0.62, 0.035, 0.1);
  };

  // 大きな変化（街に灯りがともる）
  S.swell = function () {
    if (!ac) return;
    const t = ac.currentTime;
    night = true;
    const n = src(pinkBuf, true);
    const hp = filt('highpass', 3200, 0.7);
    const g = gain(0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.07, t + 1.4);
    g.gain.linearRampToValueAtTime(0.0001, t + 6);
    chain(n, hp, g);
    g.connect(revIn); g.connect(master);
    n.start(t); n.stop(t + 6.2);
    [NOTE.D3, NOTE.A3, NOTE.Fs4, NOTE.A4, NOTE.D5].forEach((f, i) => padNote(f, t + i * 0.09, 10, 0.034));
    const seq = [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.B5, NOTE.D6, NOTE.E6, NOTE.Fs6, NOTE.D6, NOTE.A5, NOTE.B5, NOTE.Fs5, NOTE.A5, NOTE.D6, NOTE.E6];
    seq.forEach((f, i) => bell(f, 0.35 + i * 0.2 + Math.random() * 0.06, 0.07 * (1 - i / 18), (Math.random() - 0.5) * 1.4));
    droneG.gain.setTargetAtTime(0.03, t, 2);
  };

  // 毎フレームの連続音
  S.update = function (p) {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime;
    const air = Math.min(1, p.airspeed / 480);
    windG.gain.setTargetAtTime(0.035 + 0.11 * air + p.gust * 0.02, t, 0.25);
    windBP.frequency.setTargetAtTime(360 + air * 900 + p.gust * 120, t, 0.3);
    whistleG.gain.setTargetAtTime((p.ground ? 0.2 : 1) * air * 0.02, t, 0.3);
    whistleBP.frequency.setTargetAtTime(900 + air * 800 + Math.sin(t * 0.7) * 120, t, 0.4);
    rollG.gain.setTargetAtTime(p.ground ? Math.min(1, p.speed / 380) * 0.12 : 0, t, 0.05);
    rollLP.frequency.setTargetAtTime(160 + p.speed * 0.9, t, 0.1);
    if (t > nextPad) {
      const pool = night
        ? [NOTE.D4, NOTE.E4, NOTE.Fs4, NOTE.A4, NOTE.B4, NOTE.D5, NOTE.A3]
        : [NOTE.D3, NOTE.E3, NOTE.Fs3, NOTE.A3, NOTE.B3, NOTE.D4, NOTE.E4];
      const f = pool[Math.floor(Math.random() * pool.length)];
      padNote(f, t + 0.05, 7 + Math.random() * 4, 0.022);
      if (Math.random() < 0.35) padNote(f * 1.5, t + 0.6, 7, 0.012);
      if (night && Math.random() < 0.3) bell(S.SCALE[Math.floor(Math.random() * 5)] * 2, 0.4, 0.018, (Math.random() - 0.5) * 1.6);
      nextPad = t + 2.6 + Math.random() * 2.6;
    }
  };

  return S;
})();
