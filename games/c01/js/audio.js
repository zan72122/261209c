/* c01 — sound: English voice files (Web Audio), synthesized sound effects,
 * playback of the child's own voice, and a speechSynthesis fallback.
 */
(function () {
  'use strict';
  const META = window.AUDIO_META || { sentences: {}, frames: {}, guide: {} };
  const AU = {
    ctx: null, master: null, voiceBus: null, voiceAn: null, echoBus: null, echoAn: null, sfxBus: null,
    buffers: {}, loading: {}, current: [], muted: false, log: [],
  };

  function fileOf(name) {          // name: 's:red', 'f:its', 'g:turn'
    const [kind, id] = name.split(':');
    return `audio/${kind}_${id}.mp3`;
  }
  function textOf(name) {
    const [kind, id] = name.split(':');
    const tbl = kind === 's' ? META.sentences : kind === 'f' ? META.frames : META.guide;
    return tbl[id] ? tbl[id].text : '';
  }
  AU.durOf = function (name) {
    const b = AU.buffers[name];
    if (b) return b.duration;
    const [kind, id] = name.split(':');
    const tbl = kind === 's' ? META.sentences : kind === 'f' ? META.frames : META.guide;
    return tbl[id] ? tbl[id].dur : 1;
  };
  AU.splitOf = function (id) { const m = META.sentences[id]; return m && m.split ? m.split : (m ? m.dur * 0.4 : 0.4); };

  AU.init = function () {             // call inside a user gesture
    if (AU.ctx) { if (AU.ctx.state !== 'running') AU.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    AU.ctx = ctx;
    AU.master = ctx.createGain(); AU.master.gain.value = 1; AU.master.connect(ctx.destination);
    AU.voiceBus = ctx.createGain(); AU.voiceAn = ctx.createAnalyser(); AU.voiceAn.fftSize = 512;
    AU.voiceBus.connect(AU.voiceAn); AU.voiceAn.connect(AU.master);
    AU.echoBus = ctx.createGain(); AU.echoAn = ctx.createAnalyser(); AU.echoAn.fftSize = 512;
    AU.echoBus.connect(AU.echoAn); AU.echoAn.connect(AU.master);
    AU.sfxBus = ctx.createGain(); AU.sfxBus.gain.value = 0.55; AU.sfxBus.connect(AU.master);
    // iOS unlock: play one silent sample inside the gesture
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
    if (ctx.state !== 'running') ctx.resume();
    try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { /* ignore */ }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && AU.ctx && AU.ctx.state !== 'running') AU.ctx.resume(); });
  };
  AU.resume = function () { if (AU.ctx && AU.ctx.state !== 'running') AU.ctx.resume(); };

  function decode(ab) {
    return new Promise((res, rej) => {
      const p = AU.ctx.decodeAudioData(ab, res, rej);
      if (p && p.then) p.then(res, rej);
    });
  }
  AU.load = function (name) {
    if (AU.buffers[name]) return Promise.resolve(AU.buffers[name]);
    if (AU.loading[name]) return AU.loading[name];
    if (!AU.ctx) return Promise.resolve(null);
    AU.loading[name] = fetch(fileOf(name)).then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
      .then(decode).then((buf) => { AU.buffers[name] = buf; return buf; })
      .catch(() => null);
    return AU.loading[name];
  };
  AU.preload = function (names) { return Promise.all(names.map(AU.load)); };
  AU.allNames = function () {
    return [...Object.keys(META.sentences).map((k) => 's:' + k), ...Object.keys(META.frames).map((k) => 'f:' + k), ...Object.keys(META.guide).map((k) => 'g:' + k)];
  };

  function track(stopper) { AU.current.push(stopper); return () => { AU.current = AU.current.filter((s) => s !== stopper); }; }
  AU.stopAll = function () {
    const list = AU.current.slice(); AU.current = [];
    list.forEach((s) => { try { s(); } catch (e) { /* ignore */ } });
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  };

  // play a voice file; resolves when finished (or stopped). opts.onStart(dur)
  AU.say = async function (name, opts) {
    opts = opts || {};
    AU.log.push({ t: Date.now(), name });
    let buf = null;
    try { buf = await AU.load(name); } catch (e) { buf = null; }
    if (opts.cancelled && opts.cancelled()) return;
    if (buf && AU.ctx) {
      AU.resume();
      return new Promise((res) => {
        const src = AU.ctx.createBufferSource();
        src.buffer = buf; src.connect(AU.voiceBus);
        let done = false;
        const fin = () => { if (done) return; done = true; untrack(); res(); };
        const untrack = track(() => { try { src.stop(); } catch (e) { /* ignore */ } fin(); });
        src.onended = fin;
        src.start();
        if (opts.onStart) opts.onStart(buf.duration);
        setTimeout(fin, buf.duration * 1000 + 400);       // safety net
      });
    }
    return speak(textOf(name), name.startsWith('g:') ? 1 : 0.85, opts);
  };

  function speak(text, rate, opts) {
    return new Promise((res) => {
      if (!text || !window.speechSynthesis) { setTimeout(res, 600); return; }
      let done = false;
      const fin = () => { if (done) return; done = true; untrack(); res(); };
      const untrack = track(() => { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } fin(); });
      const u = new SpeechSynthesisUtterance(text.replace('...', ''));
      u.lang = 'en-US'; u.rate = rate;
      const v = speechSynthesis.getVoices().find((x) => /en[-_]US/i.test(x.lang) && /Samantha|Google US|Female|Aria|Jenny/i.test(x.name)) ||
        speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
      if (v) u.voice = v;
      u.onend = fin; u.onerror = fin;
      speechSynthesis.speak(u);
      const est = 0.45 + text.split(' ').length * 0.42 / rate;
      if (opts.onStart) opts.onStart(est);
      setTimeout(fin, est * 1000 + 2500);
    });
  }

  // the child's recorded voice
  AU.playSamples = function (samples, rate) {
    if (!AU.ctx || !samples || !samples.length) return Promise.resolve();
    AU.log.push({ t: Date.now(), name: 'echo', dur: samples.length / rate });
    AU.resume();
    let peak = 0;
    for (let i = 0; i < samples.length; i++) { const a = Math.abs(samples[i]); if (a > peak) peak = a; }
    const g = Math.min(6, peak > 0 ? 0.85 / peak : 1);
    const buf = AU.ctx.createBuffer(1, samples.length, rate);
    const ch = buf.getChannelData(0);
    const fade = Math.min(400, samples.length >> 3);
    for (let i = 0; i < samples.length; i++) {
      let v = samples[i] * g;
      if (i < fade) v *= i / fade; else if (i > samples.length - fade) v *= (samples.length - i) / fade;
      ch[i] = v;
    }
    return new Promise((res) => {
      const src = AU.ctx.createBufferSource(); src.buffer = buf; src.connect(AU.echoBus);
      let done = false;
      const fin = () => { if (done) return; done = true; untrack(); res(); };
      const untrack = track(() => { try { src.stop(); } catch (e) { /* ignore */ } fin(); });
      src.onended = fin; src.start();
      setTimeout(fin, buf.duration * 1000 + 400);
    });
  };

  const tmp = new Float32Array(512);
  function levelOf(an) {
    if (!an) return 0;
    an.getFloatTimeDomainData(tmp);
    let s = 0; for (let i = 0; i < tmp.length; i++) s += tmp[i] * tmp[i];
    return Math.min(1, Math.sqrt(s / tmp.length) * 5);
  }
  AU.voiceLevel = () => levelOf(AU.voiceAn);
  AU.echoLevel = () => levelOf(AU.echoAn);

  // ---------------------------------------------------------------- sound effects (synthesized)
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(f, when, dur, type, peak, f2) {
    if (!AU.ctx || AU.muted) return;
    const c = AU.ctx, t = c.currentTime + (when || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, 0.008, peak || 0.3, dur);
    o.connect(g); g.connect(AU.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(when, dur, peak, fFrom, fTo) {
    if (!AU.ctx || AU.muted) return;
    const c = AU.ctx, t = c.currentTime + (when || 0);
    const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(fFrom || 800, t); f.frequency.exponentialRampToValueAtTime(fTo || 3000, t + dur);
    env(g, t, 0.02, peak || 0.2, dur);
    s.connect(f); f.connect(g); g.connect(AU.sfxBus); s.start(t); s.stop(t + dur + 0.05);
  }
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  AU.sfx = {
    tap: () => tone(880, 0, 0.06, 'triangle', 0.15),
    pop: () => { tone(700, 0, 0.14, 'sine', 0.45, 160); noise(0, 0.08, 0.12, 2000, 600); },
    splash: () => { noise(0, 0.45, 0.25, 400, 4000); [72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), 0.05 + i * 0.05, 0.3, 'triangle', 0.18)); },
    ding: (i) => { const f = NOTE(84 + [0, 4, 7, 12, 16, 19][(i || 0) % 6]); tone(f, 0, 0.9, 'sine', 0.3); tone(f * 2.76, 0, 0.4, 'sine', 0.06); },
    turn: () => { tone(NOTE(79), 0, 0.14, 'triangle', 0.25); tone(NOTE(84), 0.12, 0.26, 'triangle', 0.25); },
    sparkle: () => { for (let i = 0; i < 6; i++) tone(NOTE(88 + Math.floor(Math.random() * 10)), i * 0.05, 0.18, 'sine', 0.1); },
    whoosh: () => noise(0, 0.35, 0.18, 300, 2500),
    boing: () => tone(300, 0, 0.3, 'sine', 0.3, 700),
    jingle: () => {
      [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => tone(NOTE(n), i * 0.13, 0.32, 'triangle', 0.22));
      [72, 76, 79].forEach((n) => tone(NOTE(n), 0.95, 1.2, 'sine', 0.12));
    },
    locked: () => { tone(220, 0, 0.12, 'square', 0.06); tone(196, 0.12, 0.16, 'square', 0.06); },
    whistle: () => { [0, 0.5].forEach((w) => { tone(NOTE(81), w, 0.4, 'triangle', 0.16); tone(NOTE(85), w, 0.4, 'triangle', 0.12); }); noise(0.9, 0.5, 0.15, 600, 300); noise(1.3, 0.5, 0.15, 600, 300); },
  };

  window.AU = AU;
})();
