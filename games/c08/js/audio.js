'use strict';
// 音：すべて Web Audio で合成（太鼓・木琴・土の音・虫の声・風）
(function () {
  const G = window.G, U = G.U;
  const A = G.A = { ctx: null, ready: false, lat: 0, off: 0, nextBeat: 0, nextChirp: 0, festive: false };
  let master, verb, noiseBuf;

  function makeNoise(c, sec) {
    const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function makeIR(c, sec) {
    const n = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 200 ? i / 200 : 1);
    }
    return b;
  }
  // 出口：パン＋残響
  function bus(pan, wet) {
    const c = A.ctx;
    const g = c.createGain();
    let last = g;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = U.clamp(pan || 0, -1, 1); g.connect(p); last = p; }
    last.connect(master);
    if (wet) { const w = c.createGain(); w.gain.value = wet; last.connect(w); w.connect(verb); }
    return g;
  }
  function env(g, when, a, peak, d) {
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + a);
    g.gain.exponentialRampToValueAtTime(0.0001, when + a + d);
  }
  function osc(type, f0, f1, when, glide, out, a, peak, d) {
    const c = A.ctx;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, when);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, when + glide);
    const g = c.createGain(); env(g, when, a, peak, d);
    o.connect(g); g.connect(out);
    o.start(when); o.stop(when + a + d + 0.05);
    return o;
  }
  function noise(when, filt, freq, q, out, a, peak, d, f1, glide) {
    const c = A.ctx;
    const s = c.createBufferSource(); s.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = filt; f.frequency.setValueAtTime(freq, when); f.Q.value = q || 0.7;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, when + glide);
    const g = c.createGain(); env(g, when, a, peak, d);
    s.connect(f); f.connect(g); g.connect(out);
    const off = Math.random() * 1.2;
    s.start(when, off); s.stop(when + a + d + 0.05);
  }

  A.unlock = function () {
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = A.ctx = new AC();
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 4;
      comp.connect(c.destination);
      master = c.createGain(); master.gain.value = 0.85; master.connect(comp);
      verb = c.createConvolver(); verb.buffer = makeIR(c, 1.8);
      const vg = c.createGain(); vg.gain.value = 0.5; verb.connect(vg); vg.connect(master);
      noiseBuf = makeNoise(c, 3);
      startWind();
      A.nextBeat = Math.ceil(G.songT / G.BI + 0.05);
      A.nextChirp = 0;
    }
    if (A.ctx.state !== 'running') { try { A.ctx.resume(); } catch (e) { /* noop */ } }
    A.resync(!A.ready);
    A.ready = true;
  };
  A.resync = function (force) {
    if (!A.ctx) return;
    const off = A.ctx.currentTime - performance.now() / 1000;
    if (force || Math.abs(off - A.off) > 0.05) A.off = off; else A.off = A.off * 0.97 + off * 0.03;
    A.lat = Math.min(0.12, (A.ctx.outputLatency || 0) + (A.ctx.baseLatency || 0));
  };
  A.songToCtx = st => st + G.songStart / 1000 + A.off - A.lat;
  A.now = () => (A.ctx ? A.ctx.currentTime : 0);
  A.live = () => A.ctx && A.ctx.state === 'running';

  // ---- 楽器 ----
  A.don = function (when, acc) {
    if (!A.live()) return;
    acc = acc || 1;
    const out = bus(0.3, 0.32);
    osc('sine', 128, 60, when, 0.16, out, 0.004, 0.95 * acc, 0.62);
    osc('sine', 205, 104, when, 0.09, out, 0.003, 0.3 * acc, 0.2);
    osc('triangle', 340, 170, when, 0.05, out, 0.002, 0.08 * acc, 0.08);
    noise(when, 'lowpass', 1100, 0.8, out, 0.002, 0.45 * acc, 0.07);
  };
  A.ka = function (when, v) {
    if (!A.live()) return;
    const out = bus(0.35, 0.2);
    noise(when, 'bandpass', 2900, 5, out, 0.001, (v || 0.25) * 1.4, 0.035);
    osc('square', 1450, 1300, when, 0.02, out, 0.001, (v || 0.25) * 0.12, 0.025);
  };
  const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
  A.note = i => SCALE[U.clamp(i | 0, 0, SCALE.length - 1)];
  A.marimba = function (when, f, v, pan) {
    if (!A.live()) return;
    const out = bus(pan || 0, 0.28);
    osc('sine', f, f, when, 0, out, 0.003, v || 0.4, 0.9);
    osc('sine', f * 3.93, f * 3.93, when, 0, out, 0.002, (v || 0.4) * 0.22, 0.12);
    osc('sine', f * 2, f * 2, when, 0, out, 0.003, (v || 0.4) * 0.12, 0.35);
  };
  A.pon = function (when, v) {   // ずれた時：やわらかい木の音（悪い音にしない）
    if (!A.live()) return;
    const out = bus(-0.1, 0.25);
    osc('sine', 420, 300, when, 0.12, out, 0.004, v || 0.22, 0.28);
    osc('triangle', 840, 600, when, 0.08, out, 0.003, (v || 0.22) * 0.25, 0.12);
  };
  A.creak = function (when, dur, v, f0, f1) {   // 葉っぱ・土がきしむ音
    if (!A.live()) return;
    const c = A.ctx, out = bus(-0.4, 0.15);
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 || 60, when); o.frequency.linearRampToValueAtTime(f1 || 74, when + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 5;
    const g = c.createGain(); env(g, when, 0.03, v || 0.12, dur);
    const tr = c.createOscillator(); tr.frequency.value = 23;
    const tg = c.createGain(); tg.gain.value = 0.5;
    const trem = c.createGain(); trem.gain.value = 0.6;
    tr.connect(tg); tg.connect(trem.gain);
    o.connect(bp); bp.connect(trem); trem.connect(g); g.connect(out);
    o.start(when); o.stop(when + dur + 0.1); tr.start(when); tr.stop(when + dur + 0.1);
  };
  A.rustle = function (when, v) {
    if (!A.live()) return;
    noise(when, 'highpass', 2600, 0.7, bus(-0.45, 0.1), 0.02, v || 0.12, 0.2);
  };
  A.crumble = function (when, v) {  // 土がぽろぽろ
    if (!A.live()) return;
    const out = bus(-0.45, 0.1);
    for (let i = 0; i < 4; i++) noise(when + i * 0.035 + Math.random() * 0.02, 'bandpass', 700 + Math.random() * 900, 2, out, 0.002, (v || 0.15) * (1 - i * 0.18), 0.05);
  };
  A.pop = function (when) {
    if (!A.live()) return;
    const out = bus(-0.3, 0.4);
    osc('sine', 260, 42, when, 0.32, out, 0.004, 1.0, 0.5);
    osc('sine', 1100, 260, when, 0.06, out, 0.001, 0.35, 0.07);
    noise(when, 'lowpass', 1600, 0.8, out, 0.003, 0.8, 0.3);
    noise(when + 0.02, 'bandpass', 900, 1.2, out, 0.01, 0.4, 0.5, 300, 0.5);
  };
  A.whoosh = function (when, dur) {
    if (!A.live()) return;
    noise(when, 'bandpass', 350, 1.3, bus(0, 0.3), dur * 0.45, 0.35, dur * 0.55, 1900, dur * 0.6);
  };
  A.thud = function (when, v, f, pan) {
    if (!A.live()) return;
    const out = bus(pan || 0, 0.3);
    f = f || 70;
    osc('sine', f, f * 0.5, when, 0.3, out, 0.003, v || 0.8, 0.42);
    noise(when, 'lowpass', 380, 0.7, out, 0.003, (v || 0.8) * 0.7, 0.22);
  };
  A.squeak = function (when) {
    if (!A.live()) return;
    const out = bus(0.2, 0.15);
    osc('sine', 2500, 3300, when, 0.06, out, 0.005, 0.07, 0.06);
    osc('sine', 2700, 3500, when + 0.1, 0.06, out, 0.005, 0.06, 0.06);
  };
  A.boing = function (when, v) {
    if (!A.live()) return;
    const c = A.ctx, out = bus(0, 0.2);
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(190, when); o.frequency.exponentialRampToValueAtTime(420, when + 0.14);
    const vib = c.createOscillator(); vib.frequency.value = 28; const vg = c.createGain(); vg.gain.value = 18;
    vib.connect(vg); vg.connect(o.frequency);
    const g = c.createGain(); env(g, when, 0.01, v || 0.16, 0.22);
    o.connect(g); g.connect(out);
    o.start(when); o.stop(when + 0.3); vib.start(when); vib.stop(when + 0.3);
  };
  A.roll = function (when, dur) {   // 抜ける直前の太鼓の連打
    if (!A.live()) return;
    let t = 0, gap = 0.16, i = 0;
    while (t < dur) {
      const acc = 0.35 + 0.65 * (t / dur);
      A.don(when + t, acc);
      t += gap; gap = Math.max(0.055, gap * 0.86); i++;
    }
  };
  A.fanfare = function (when) {
    if (!A.live()) return;
    const seq = [5, 6, 7, 8, 10];
    seq.forEach((n, i) => A.marimba(when + i * 0.1, A.note(n), 0.38, (i - 2) * 0.2));
    A.marimba(when + 0.55, A.note(5), 0.3, -0.3);
    A.marimba(when + 0.55, A.note(8), 0.3, 0.3);
    A.marimba(when + 0.55, A.note(10), 0.35, 0);
    A.don(when, 1); A.don(when + 0.55, 1);
    A.ka(when + 0.275, 0.3); A.ka(when + 0.41, 0.3);
  };
  // こおろぎ（夕方の虫の声）
  function chirp(when, pan, f, n, v) {
    const out = bus(pan, 0.25);
    for (let i = 0; i < n; i++) osc('sine', f, f * 0.995, when + i * 0.052, 0.03, out, 0.006, v, 0.03);
  }
  // 風
  function startWind() {
    const c = A.ctx;
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.4;
    const g = c.createGain(); g.gain.value = 0.035;
    const l = c.createOscillator(); l.frequency.value = 0.07;
    const lg = c.createGain(); lg.gain.value = 180;
    l.connect(lg); lg.connect(f.frequency);
    const l2 = c.createOscillator(); l2.frequency.value = 0.11;
    const lg2 = c.createGain(); lg2.gain.value = 0.018;
    l2.connect(lg2); lg2.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(); l.start(); l2.start();
  }

  // 毎フレーム：太鼓の拍と虫の声を先読みで予約
  A.tick = function () {
    if (!A.live()) return;
    A.resync(false);
    const look = 0.25;
    const BI = G.BI;
    if (A.nextBeat * BI < G.songT - 0.05) A.nextBeat = Math.ceil(G.songT / BI);
    while (A.nextBeat * BI <= G.songT + look) {
      const k = A.nextBeat;
      const when = A.songToCtx(k * BI);
      if (when > A.ctx.currentTime - 0.01 && G.drumOnAt(k)) {
        A.don(Math.max(when, A.ctx.currentTime), k % 4 === 0 ? 1 : 0.78);
        if (G.drumOnAt(k + 0.5)) {
          if (A.festive) {
            if (k % 4 === 3) A.don(A.songToCtx((k + 0.5) * BI), 0.55); else A.ka(A.songToCtx((k + 0.5) * BI), 0.2);
          } else if (k % 2 === 1) A.ka(A.songToCtx((k + 0.5) * BI), 0.16);
        }
      }
      A.nextBeat++;
    }
    const now = A.ctx.currentTime;
    if (now > A.nextChirp) {
      const d = G.dusk || 0;
      if (A.nextChirp > 0) {
        const n = 3 + (Math.random() * 4 | 0);
        chirp(now + 0.05, Math.random() * 1.6 - 0.8, 4100 + Math.random() * 700, n, 0.012 + 0.02 * d);
      }
      A.nextChirp = now + 0.7 + Math.random() * (2.2 - 1.2 * d);
    }
  };
})();
