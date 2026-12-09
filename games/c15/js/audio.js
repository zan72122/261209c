/* c15 — 音（すべて Web Audio で合成：風鈴・うちわの風・セミ・そよ風） */
(function () {
  'use strict';
  const C = window.C15;

  const A = (C.audio = {
    ctx: null,
    ready: false,
    master: null,
    rev: null,
    noise: null,
    brown: null,
    amb: null,
    lastFurin: 0,
  });

  function makeNoise(ctx, sec, brown) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  function makeIR(ctx, sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < 200 ? i / 200 : 1);
      }
    }
    return buf;
  }

  function panner(ctx, pan) {
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = C.clamp(pan || 0, -1, 1);
      return p;
    }
    return ctx.createGain();
  }

  A.init = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (A.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const master = (A.master = ctx.createGain());
    master.gain.value = 0.9;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 9000;
    master.connect(tone);
    tone.connect(comp);
    comp.connect(ctx.destination);

    const rev = ctx.createConvolver();
    rev.buffer = makeIR(ctx, 2.2);
    const revGain = ctx.createGain();
    revGain.gain.value = 0.35;
    rev.connect(revGain);
    revGain.connect(master);
    A.rev = rev;

    A.noise = makeNoise(ctx, 2.5, false);
    A.brown = makeNoise(ctx, 4, true);
    startAmbience();
    A.ready = true;
    if (ctx.state === 'suspended') ctx.resume();
  };

  /* --------------------------- 環境音 --------------------------- */
  function loopNoise(buf) {
    const s = A.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.loopStart = Math.random();
    s.start(0, Math.random() * 1.5);
    return s;
  }

  function cicada(freq, am, pan, level) {
    const ctx = A.ctx;
    const src = loopNoise(A.noise);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 3.2;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.value = freq * 1.05;
    bp2.Q.value = 2.5;
    const amG = ctx.createGain();
    amG.gain.value = 0.55;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = am;
    const oscG = ctx.createGain();
    oscG.gain.value = 0.45;
    osc.connect(oscG);
    oscG.connect(amG.gain);
    osc.start();
    const out = ctx.createGain();
    out.gain.value = 0;
    const p = panner(ctx, pan);
    src.connect(bp);
    bp.connect(bp2);
    bp2.connect(amG);
    amG.connect(out);
    out.connect(p);
    p.connect(A.master);
    return { out: out, level: level, ph: Math.random() * 100 };
  }

  function startAmbience() {
    const ctx = A.ctx;
    const amb = (A.amb = {});
    amb.cic = [cicada(4200, 38, -0.6, 0.05), cicada(3700, 31, 0.55, 0.04), cicada(5200, 46, 0.1, 0.022)];
    // そよ風
    const w = loopNoise(A.brown);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const wg = ctx.createGain();
    wg.gain.value = 0;
    w.connect(lp);
    lp.connect(wg);
    wg.connect(A.master);
    amb.wind = wg;
    amb.windLP = lp;
    // 葉ずれ
    const l = loopNoise(A.noise);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2600;
    hp.Q.value = 0.6;
    const lg = ctx.createGain();
    lg.gain.value = 0;
    l.connect(hp);
    hp.connect(lg);
    lg.connect(A.master);
    amb.leaf = lg;
  }

  // 毎フレーム呼ぶ（cool: 0..1, breeze: 0..1）
  A.update = function (t, cool, breeze) {
    if (!A.ready) return;
    const now = A.ctx.currentTime;
    const amb = A.amb;
    for (const c of amb.cic) {
      const swell = 0.55 + 0.45 * C.noise(t * 0.12 + c.ph);
      const lv = c.level * swell * (1 - cool * 0.6);
      c.out.gain.setTargetAtTime(lv, now, 0.3);
    }
    amb.wind.gain.setTargetAtTime(0.012 + cool * (0.05 + breeze * 0.11), now, 0.25);
    amb.windLP.frequency.setTargetAtTime(380 + breeze * 500, now, 0.3);
    amb.leaf.gain.setTargetAtTime(cool * breeze * 0.018, now, 0.25);
  };

  /* --------------------------- 風鈴 --------------------------- */
  // ガラスの風鈴：非整数倍音＋わずかなうなり＋打撃のクリック
  A.furin = function (f0, vel, pan, delay) {
    if (!A.ready) return;
    const ctx = A.ctx;
    const t = ctx.currentTime + (delay || 0);
    vel = C.clamp(vel, 0.05, 1);
    const out = ctx.createGain();
    out.gain.value = 0.16 * vel;
    const p = panner(ctx, pan);
    out.connect(p);
    p.connect(A.master);
    const send = ctx.createGain();
    send.gain.value = 0.9;
    p.connect(send);
    send.connect(A.rev);
    const parts = [
      [1, 1.0, 2.6],
      [1.0009, 0.55, 2.3],
      [2.71, 0.32, 1.0],
      [2.715, 0.18, 0.9],
      [5.18, 0.12, 0.4],
      [8.3, 0.05, 0.18],
    ];
    for (const pr of parts) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f0 * pr[0];
      const g = ctx.createGain();
      const dec = pr[2] * (0.7 + vel * 0.5);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(pr[1], t + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + dec + 0.05);
    }
    // カチッ（舌がふちに当たる音）
    const n = ctx.createBufferSource();
    n.buffer = A.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.35 * vel, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(out);
    n.start(t, Math.random());
    n.stop(t + 0.03);
  };

  /* --------------------------- うちわの風 --------------------------- */
  A.whoosh = function (strength, pan) {
    if (!A.ready) return;
    const ctx = A.ctx;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = A.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(1100, t);
    bp.frequency.exponentialRampToValueAtTime(380, t + 0.3);
    const g = ctx.createGain();
    const lv = 0.22 * C.clamp(strength, 0.3, 1.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(lv, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    const p = panner(ctx, pan);
    s.connect(bp);
    bp.connect(g);
    g.connect(p);
    p.connect(A.master);
    s.start(t, Math.random() * 2);
    s.stop(t + 0.45);
    // ぱふっ（紙のしなり）
    const s2 = ctx.createBufferSource();
    s2.buffer = A.brown;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(0.5 * lv, t + 0.03);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    s2.connect(lp);
    lp.connect(g2);
    g2.connect(p);
    s2.start(t, Math.random() * 3);
    s2.stop(t + 0.25);
  };

  // 紙飛行機が畳にふれる音
  A.paperTap = function (v) {
    if (!A.ready) return;
    const ctx = A.ctx;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = A.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06 * C.clamp(v, 0.2, 1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(bp);
    bp.connect(g);
    g.connect(A.master);
    s.start(t, Math.random() * 2);
    s.stop(t + 0.07);
  };

  // 舞い上がる風
  A.rise = function () {
    if (!A.ready) return;
    const ctx = A.ctx;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = A.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(260, t);
    bp.frequency.exponentialRampToValueAtTime(1500, t + 1.2);
    bp.frequency.exponentialRampToValueAtTime(600, t + 3.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.12, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
    s.connect(bp);
    bp.connect(g);
    g.connect(A.master);
    s.start(t, 0);
    s.stop(t + 3.7);
    // 低いそよぎ
    const s2 = ctx.createBufferSource();
    s2.buffer = A.brown;
    s2.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(0.35, t + 1.2);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    s2.connect(lp);
    lp.connect(g2);
    g2.connect(A.master);
    s2.start(t);
    s2.stop(t + 4.6);
  };
})();
