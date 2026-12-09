'use strict';
/* 音：すべて Web Audio で合成（外部ファイルなし） */
(function () {
  const C = window.C13;
  const A = (C.Audio = { ctx: null, ready: false });
  let master, comp, noiseBuf, breathG, breathBP, breathBP2, breathG2, rollG, rollLP, purrG;

  A.init = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (A.ctx = new AC());
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    comp.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // 鼻息（ループするノイズを帯域通過）
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf;
    ns.loop = true;
    breathBP = ctx.createBiquadFilter();
    breathBP.type = 'bandpass';
    breathBP.frequency.value = 900;
    breathBP.Q.value = 0.9;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 280;
    breathG = ctx.createGain();
    breathG.gain.value = 0;
    ns.connect(breathBP);
    breathBP.connect(hp);
    hp.connect(breathG);
    breathG.connect(master);
    // 鼻っぽい共鳴
    breathBP2 = ctx.createBiquadFilter();
    breathBP2.type = 'bandpass';
    breathBP2.frequency.value = 2600;
    breathBP2.Q.value = 4;
    breathG2 = ctx.createGain();
    breathG2.gain.value = 0;
    ns.connect(breathBP2);
    breathBP2.connect(breathG2);
    breathG2.connect(master);

    // 転がる音
    const ns2 = ctx.createBufferSource();
    ns2.buffer = noiseBuf;
    ns2.loop = true;
    ns2.playbackRate.value = 0.7;
    rollLP = ctx.createBiquadFilter();
    rollLP.type = 'lowpass';
    rollLP.frequency.value = 260;
    rollG = ctx.createGain();
    rollG.gain.value = 0;
    ns2.connect(rollLP);
    rollLP.connect(rollG);
    rollG.connect(master);

    // ゴロゴロ（猫）
    const ns3 = ctx.createBufferSource();
    ns3.buffer = noiseBuf;
    ns3.loop = true;
    const plp = ctx.createBiquadFilter();
    plp.type = 'lowpass';
    plp.frequency.value = 140;
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 24;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.5;
    lfo.connect(lfoG);
    lfoG.connect(am.gain);
    purrG = ctx.createGain();
    purrG.gain.value = 0;
    ns3.connect(plp);
    plp.connect(am);
    am.connect(purrG);
    purrG.connect(master);

    ns.start();
    ns2.start();
    ns3.start();
    lfo.start();
    A.ready = true;
  };

  const now = () => A.ctx.currentTime;

  function env(g, t0, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }
  function noiseSrc(rate) {
    const s = A.ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.playbackRate.value = rate || 1;
    s.loop = true;
    return s;
  }
  function panTo(node, pan) {
    if (A.ctx.createStereoPanner) {
      const p = A.ctx.createStereoPanner();
      p.pan.value = C.clamp(pan || 0, -1, 1);
      node.connect(p);
      p.connect(master);
    } else node.connect(master);
  }

  A.breath = function (s, sniffing) {
    if (!A.ready) return;
    const t = now();
    const g = sniffing ? 0 : Math.pow(s, 1.4) * 0.55;
    breathG.gain.setTargetAtTime(g, t, 0.03);
    breathG2.gain.setTargetAtTime(g * 0.22, t, 0.03);
    breathBP.frequency.setTargetAtTime(600 + 900 * s, t, 0.05);
  };

  A.puff = function (s) {
    if (!A.ready) return;
    const t = now();
    const src = noiseSrc(1);
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.exponentialRampToValueAtTime(1400, t + 0.1);
    bp.Q.value = 1.4;
    const g = A.ctx.createGain();
    env(g, t, 0.012, 0.5 * s + 0.15, 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.3);
  };

  A.sniff = function () {
    if (!A.ready) return;
    const t = now();
    const src = noiseSrc(1.3);
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, t);
    bp.frequency.linearRampToValueAtTime(3600, t + 0.4);
    bp.Q.value = 2.2;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.08);
    g.gain.setValueAtTime(0.3, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    // 小刻みな揺れ
    const lfo = A.ctx.createOscillator();
    lfo.frequency.value = 18;
    const lg = A.ctx.createGain();
    lg.gain.value = 0.08;
    lfo.connect(lg);
    lg.connect(g.gain);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.55);
    lfo.start(t);
    lfo.stop(t + 0.55);
  };

  // ピンポン玉が床で跳ねる「コッ」
  A.bounce = function (v, soft) {
    if (!A.ready) return;
    const t = now();
    const vol = C.clamp(v / 1.6, 0.05, 1) * (soft ? 0.25 : 0.6);
    const o = A.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(soft ? 520 : 1250 + Math.random() * 120, t);
    o.frequency.exponentialRampToValueAtTime(soft ? 380 : 900, t + 0.05);
    const g = A.ctx.createGain();
    env(g, t, 0.002, vol, soft ? 0.05 : 0.07);
    o.connect(g);
    const o2 = A.ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = soft ? 900 : 2700;
    const g2 = A.ctx.createGain();
    env(g2, t, 0.001, vol * 0.35, 0.025);
    o2.connect(g2);
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = soft ? 900 : 6000;
    g.connect(lp);
    g2.connect(lp);
    lp.connect(master);
    o.start(t);
    o.stop(t + 0.12);
    o2.start(t);
    o2.stop(t + 0.06);
  };

  A.roll = function (v, onRug) {
    if (!A.ready) return;
    const t = now();
    rollG.gain.setTargetAtTime(C.clamp(v, 0, 1.2) * (onRug ? 0.05 : 0.11), t, 0.05);
    rollLP.frequency.setTargetAtTime(onRug ? 160 : 240 + v * 200, t, 0.05);
  };

  // 段ボールに落ちる「コトン」
  A.boxDrop = function (v) {
    if (!A.ready) return;
    const t = now();
    const vol = C.clamp(v / 1.5, 0.2, 1);
    const src = noiseSrc(1);
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 2.5;
    const g = A.ctx.createGain();
    env(g, t, 0.003, 0.9 * vol, 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.25);
    const o = A.ctx.createOscillator();
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.12);
    const g2 = A.ctx.createGain();
    env(g2, t, 0.003, 0.5 * vol, 0.14);
    o.connect(g2);
    g2.connect(master);
    o.start(t);
    o.stop(t + 0.2);
  };

  // 入った！の小さなチャイム（オルゴール風）
  A.chime = function (k) {
    if (!A.ready) return;
    const t = now() + 0.05;
    const base = [1046.5, 1318.5, 1568, 2093];
    const shift = Math.pow(2, ((k || 0) % 3) * 2 / 12);
    base.forEach((f, i) => {
      const tt = t + i * 0.11;
      [1, 2.76].forEach((m, j) => {
        const o = A.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f * shift * m;
        const g = A.ctx.createGain();
        env(g, tt, 0.004, j ? 0.025 : 0.12, j ? 0.25 : 1.1);
        o.connect(g);
        panTo(g, (i - 1.5) * 0.25);
        o.start(tt);
        o.stop(tt + 1.4);
      });
    });
  };

  A.boop = function () {
    if (!A.ready) return;
    const t = now();
    const o = A.ctx.createOscillator();
    o.frequency.setValueAtTime(620, t);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.1);
    const g = A.ctx.createGain();
    env(g, t, 0.004, 0.22, 0.11);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.15);
  };

  // 猫の鳴き声（短い「ミャ」）
  A.meow = function (pan, small) {
    if (!A.ready) return;
    const t = now();
    const dur = small ? 0.3 : 0.55;
    const o = A.ctx.createOscillator();
    o.type = 'sawtooth';
    const f0 = small ? 680 : 560;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 1.35, t + dur * 0.35);
    o.frequency.linearRampToValueAtTime(f0 * 0.85, t + dur);
    const f1 = A.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 5;
    f1.frequency.setValueAtTime(700, t);
    f1.frequency.linearRampToValueAtTime(1200, t + dur * 0.4);
    f1.frequency.linearRampToValueAtTime(800, t + dur);
    const f2 = A.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 6;
    f2.frequency.setValueAtTime(1700, t);
    f2.frequency.linearRampToValueAtTime(2300, t + dur * 0.4);
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.06);
    g.gain.setValueAtTime(0.28, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f1);
    o.connect(f2);
    f1.connect(g);
    f2.connect(g);
    panTo(g, pan);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  // 「プルルッ」
  A.trill = function (pan) {
    if (!A.ready) return;
    const t = now();
    const o = A.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(330, t);
    o.frequency.linearRampToValueAtTime(470, t + 0.3);
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const g = A.ctx.createGain();
    g.gain.value = 0;
    const am = A.ctx.createOscillator();
    am.type = 'square';
    am.frequency.value = 26;
    const amg = A.ctx.createGain();
    amg.gain.value = 0.09;
    am.connect(amg);
    amg.connect(g.gain);
    const g2 = A.ctx.createGain();
    env(g2, t, 0.03, 1, 0.32);
    o.connect(lp);
    lp.connect(g);
    g.connect(g2);
    panTo(g2, pan);
    o.start(t);
    o.stop(t + 0.4);
    am.start(t);
    am.stop(t + 0.4);
  };

  A.purr = function (on) {
    if (!A.ready) return;
    purrG.gain.setTargetAtTime(on ? 0.5 : 0, now(), on ? 0.15 : 0.4);
  };

  // カーテンレールの「シャーッ」
  A.curtain = function (dur) {
    if (!A.ready) return;
    const t = now();
    const src = noiseSrc(1);
    const hp = A.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 5200;
    hp.Q.value = 0.8;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.08);
    g.gain.setValueAtTime(0.18, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lfo = A.ctx.createOscillator();
    lfo.frequency.value = 22;
    const lg = A.ctx.createGain();
    lg.gain.value = 0.08;
    lfo.connect(lg);
    lg.connect(g.gain);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.1);
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
    // 布のふわっ
    const src2 = noiseSrc(0.6);
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.linearRampToValueAtTime(1300, t + dur);
    const g2 = A.ctx.createGain();
    env(g2, t, dur * 0.4, 0.25, dur * 0.8);
    src2.connect(bp);
    bp.connect(g2);
    g2.connect(master);
    src2.start(t);
    src2.stop(t + dur * 1.3);
  };

  // 日差しがさしこむ時のあたたかい和音
  A.sunSwell = function () {
    if (!A.ready) return;
    const t = now();
    [261.6, 392, 523.3, 659.3, 784].forEach((f, i) => {
      const o = A.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
      const g = A.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05 - i * 0.006, t + 1.0 + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      o.connect(g);
      panTo(g, (i - 2) * 0.3);
      o.start(t);
      o.stop(t + 4.6);
    });
  };

  // 外の小鳥
  A.birds = function () {
    if (!A.ready) return;
    const t0 = now();
    const n = 2 + Math.floor(Math.random() * 4);
    const pan = Math.random() * 1.4 - 0.7;
    const base = 2800 + Math.random() * 1200;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.09 + Math.random() * 0.06);
      const o = A.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), t + 0.05);
      o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.08);
      const g = A.ctx.createGain();
      env(g, t, 0.006, 0.04, 0.07);
      o.connect(g);
      panTo(g, pan);
      o.start(t);
      o.stop(t + 0.1);
    }
  };

  A.whoosh = function () {
    if (!A.ready) return;
    const t = now();
    const src = noiseSrc(0.8);
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(1600, t + 0.35);
    const g = A.ctx.createGain();
    env(g, t, 0.15, 0.18, 0.4);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.7);
  };

  // 猫の足音（とても小さく）
  A.paw = function () {
    if (!A.ready) return;
    const t = now();
    const src = noiseSrc(1);
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 1.5;
    const g = A.ctx.createGain();
    env(g, t, 0.003, 0.05, 0.05);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.1);
  };
})();
