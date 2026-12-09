/* 音：すべて WebAudio で合成（くすくす笑い、チョキン、ピアノ、木の音、ベル、くす玉、鳥のさえずり） */
(function () {
  'use strict';
  const G = window.G;
  const S = (G.Snd = {});
  let ac = null, master = null, comp = null, noiseBuf = null, verb = null;

  S.ready = () => !!ac;

  S.init = function () {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    master = ac.createGain();
    master.gain.value = 0.8;
    master.connect(comp);
    comp.connect(ac.destination);
    const len = ac.sampleRate * 2;
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // 部屋の響き（短いリバーブ）
    verb = ac.createConvolver();
    const rl = Math.floor(ac.sampleRate * 1.1);
    const ir = ac.createBuffer(2, rl, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch);
      for (let i = 0; i < rl; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.2);
    }
    verb.buffer = ir;
    const vg = ac.createGain();
    vg.gain.value = 0.22;
    verb.connect(vg);
    vg.connect(master);
    if (ac.state === 'suspended') ac.resume();
  };

  function out(wet) {
    const g = ac.createGain();
    g.connect(master);
    if (wet) {
      const s = ac.createGain();
      s.gain.value = wet;
      g.connect(s);
      s.connect(verb);
    }
    return g;
  }
  function env(g, t, a, peak, dec, sus) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus || 0.0001), t + a + dec);
  }
  function noise(t, dur, f, q, type, vol, wet, ftEnd) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = 1;
    const flt = ac.createBiquadFilter();
    flt.type = type || 'bandpass';
    flt.frequency.setValueAtTime(f, t);
    if (ftEnd) flt.frequency.exponentialRampToValueAtTime(ftEnd, t + dur);
    flt.Q.value = q || 1;
    const g = ac.createGain();
    env(g, t, 0.003, vol, dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(out(wet));
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }
  function tone(t, f, dur, type, vol, wet, fEnd, attack) {
    const o = ac.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    const g = ac.createGain();
    env(g, t, attack || 0.004, vol, dur);
    o.connect(g);
    g.connect(out(wet));
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  // くすくす笑い（声の高さ: rabbit 高め / bear 低め）
  S.giggle = function (pitch, big) {
    if (!ac) return;
    const t0 = ac.currentTime + 0.01;
    const n = big ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.085 + Math.random() * 0.02);
      const f = pitch * (1.25 - i * 0.05) * (1 + (Math.random() - 0.5) * 0.06);
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.07);
      const f1 = ac.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = pitch * 3.2;
      f1.Q.value = 2.5;
      const g = ac.createGain();
      env(g, t, 0.008, 0.22, 0.075);
      o.connect(f1);
      f1.connect(g);
      const g2 = ac.createGain();
      env(g2, t, 0.008, 0.07, 0.07);
      o.connect(g2);
      const o2 = out(0.15);
      g.connect(o2);
      g2.connect(o2);
      o.start(t);
      o.stop(t + 0.12);
      noise(t, 0.05, pitch * 5, 1.5, 'bandpass', 0.05, 0.1);
    }
  };

  // はさみが紙を進む音
  S.choki = function () {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.045, 3400, 1.2, 'bandpass', 0.16, 0.05);
    noise(t + 0.01, 0.03, 6500, 2, 'bandpass', 0.07);
  };
  // 刃が閉じる金属音
  S.snipAir = function () {
    if (!ac) return;
    const t = ac.currentTime;
    tone(t, 4200, 0.03, 'sine', 0.025);
    noise(t, 0.015, 7000, 3, 'bandpass', 0.04);
  };
  // 切れた瞬間「チョキン」
  S.snip = function () {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.06, 3000, 1, 'bandpass', 0.25, 0.1);
    tone(t + 0.02, 5200, 0.09, 'sine', 0.06, 0.2);
    tone(t + 0.02, 7800, 0.06, 'sine', 0.03, 0.2);
    noise(t + 0.03, 0.02, 9000, 4, 'bandpass', 0.08);
  };
  // 紙がひらひら
  S.flutter = function () {
    if (!ac) return;
    const t = ac.currentTime;
    for (let i = 0; i < 3; i++) noise(t + i * 0.09, 0.08, 1800 + Math.random() * 1200, 0.8, 'bandpass', 0.035);
  };
  // 着地
  S.land = function (v, kind) {
    if (!ac) return;
    const t = ac.currentTime;
    const vol = Math.min(1, v / 900);
    if (vol < 0.08) return;
    if (kind === 'wood') {
      tone(t, 720, 0.09, 'sine', 0.22 * vol, 0.2);
      tone(t, 1430, 0.05, 'sine', 0.08 * vol, 0.2);
      noise(t, 0.04, 1500, 2, 'bandpass', 0.12 * vol, 0.15);
    } else if (kind === 'piano') {
      tone(t, 140, 0.12, 'sine', 0.2 * vol, 0.3, 90);
      noise(t, 0.05, 900, 1, 'bandpass', 0.08 * vol, 0.2);
    } else {
      tone(t, 130, 0.1, 'sine', 0.22 * vol, 0.1, 70);
      noise(t, 0.05, 1300, 0.8, 'bandpass', 0.12 * vol, 0.1);
    }
  };
  // ジャンプの「ぴょん」
  S.boing = function (h) {
    if (!ac) return;
    const t = ac.currentTime;
    const f = 300 + Math.min(500, h) * 0.6;
    tone(t, f, 0.16, 'sine', 0.08, 0.2, f * 2.1, 0.01);
    noise(t, 0.08, 2400, 1, 'bandpass', 0.04, 0, 5200);
  };
  // ピアノの音
  S.piano = function (midi, vol) {
    if (!ac) return;
    const t = ac.currentTime;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    vol = vol || 0.2;
    const parts = [
      [1, 1, 1.4],
      [2, 0.45, 1.0],
      [3, 0.22, 0.7],
      [4, 0.12, 0.5],
      [5, 0.06, 0.4],
    ];
    for (const [h, a, d] of parts) {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * h * (1 + (h - 1) * 0.0008);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(vol * a * 0.3, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d * (1.4 - midi / 160));
      o.connect(g);
      g.connect(out(0.35));
      o.start(t);
      o.stop(t + 2);
    }
    noise(t, 0.02, 2500, 1, 'bandpass', vol * 0.15);
  };
  // ハンドベル
  S.bell = function (f) {
    if (!ac) return;
    const t = ac.currentTime;
    f = f || 1320;
    const ps = [
      [1, 0.25, 2.2],
      [2.76, 0.12, 1.2],
      [5.4, 0.06, 0.6],
      [8.93, 0.03, 0.35],
    ];
    for (const [m, a, d] of ps) tone(t, f * m, d, 'sine', a, 0.4, null, 0.002);
  };
  // かちっ（合体）
  S.click = function () {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.025, 2500, 3, 'bandpass', 0.35, 0.1);
    tone(t + 0.005, 1800, 0.05, 'square', 0.04);
    [1046, 1318, 1568, 2093].forEach((f, i) => tone(t + 0.06 + i * 0.055, f, 0.35, 'sine', 0.09, 0.4, null, 0.003));
  };
  // ぺたっ（重ねたとき）
  S.pat = function () {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.05, 900, 1, 'bandpass', 0.18, 0.1);
    tone(t, 520, 0.08, 'sine', 0.06, 0.1, 380);
  };
  // くす玉がわれる＋ファンファーレ
  S.kusudama = function () {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.25, 1800, 0.6, 'lowpass', 0.6, 0.3, 400);
    tone(t, 90, 0.3, 'sine', 0.35, 0.2, 45);
    // 紙ふぶきのさらさら
    for (let i = 0; i < 14; i++) noise(t + 0.1 + i * 0.12, 0.12, 3000 + Math.random() * 3000, 1, 'bandpass', 0.05, 0.2);
    const seq = [
      [0.15, [60, 64, 67]],
      [0.42, [62, 65, 69]],
      [0.69, [64, 67, 72]],
      [1.05, [65, 69, 72, 77]],
      [1.6, [67, 72, 76, 79, 84]],
    ];
    for (const [dt, notes] of seq) {
      for (const m of notes) {
        const f = 440 * Math.pow(2, (m - 69) / 12);
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = f * 4;
        const g = ac.createGain();
        const dur = dt > 1.5 ? 1.6 : 0.3;
        g.gain.setValueAtTime(0.0001, t + dt);
        g.gain.linearRampToValueAtTime(0.06, t + dt + 0.02);
        g.gain.setValueAtTime(0.05, t + dt + dur * 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dt + dur);
        o.connect(lp);
        lp.connect(g);
        g.connect(out(0.35));
        o.start(t + dt);
        o.stop(t + dt + dur + 0.1);
      }
      tone(t + dt, 2093, 0.4, 'sine', 0.04, 0.4);
    }
  };
  // 紙を新しくする「しゃらっ」
  S.fresh = function () {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.35, 1500, 0.7, 'bandpass', 0.15, 0.2, 5000);
    [784, 988, 1175, 1568].forEach((f, i) => tone(t + 0.15 + i * 0.07, f, 0.3, 'sine', 0.06, 0.4));
  };
  // 鳥のさえずり（遠く）
  S.bird = function () {
    if (!ac) return;
    const t = ac.currentTime;
    const base = 2600 + Math.random() * 900;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.13;
      tone(tt, base, 0.08, 'sine', 0.018, 0.5, base * 1.35, 0.01);
    }
  };
  // ぴかっ（きらきら）
  S.sparkle = function () {
    if (!ac) return;
    const t = ac.currentTime;
    [1568, 2093, 2637].forEach((f, i) => tone(t + i * 0.05, f, 0.2, 'sine', 0.04, 0.5));
  };
  // タンバリン風（紙ふぶきのあとに）
  S.shaker = function () {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.12, 7000, 1, 'highpass', 0.08, 0.2);
  };
  // ぽんっ（離れる）
  S.pop = function () {
    if (!ac) return;
    const t = ac.currentTime;
    tone(t, 520, 0.09, 'sine', 0.12, 0.2, 980, 0.003);
  };
})();
