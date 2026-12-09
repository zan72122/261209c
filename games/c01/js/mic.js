/* c01 — microphone: is the child speaking right now?  Also keeps the last few
 * seconds so the game can play the child's own voice back.  Nothing is stored
 * or sent anywhere; the stream is closed as soon as a turn ends.
 */
(function () {
  'use strict';
  const MIC = {
    state: 'unknown',      // unknown | ok | denied | unsupported
    stream: null, src: null, proc: null, mute: null,
    db: -100, floor: -62, voiced: false, hang: 0, level: 0,
    paused: false, onFrame: null,
    rec: [], recLen: 0, recStart: 0, rate: 48000, maxRec: 14,
    stats: { frames: 0, voicedFrames: 0, maxDb: -100 },
  };

  MIC.supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext !== false);

  async function getStream() {
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
  }

  // ask once (at the start screen).  Keeps the stream closed afterwards.
  MIC.request = async function () {
    if (!MIC.supported()) { MIC.state = 'unsupported'; return MIC.state; }
    try {
      const s = await getStream();
      s.getTracks().forEach((t) => t.stop());
      MIC.state = 'ok';
    } catch (e) {
      MIC.state = (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) ? 'denied' : 'unsupported';
    }
    return MIC.state;
  };

  MIC.gen = 0; MIC.opening = null;
  MIC.open = function () {
    if (MIC.state !== 'ok' || !window.AU || !AU.ctx) return Promise.resolve(false);
    if (MIC.stream) return Promise.resolve(true);
    if (MIC.opening) return MIC.opening;
    const gen = MIC.gen;
    MIC.opening = openNow(gen).finally(() => { MIC.opening = null; });
    return MIC.opening;
  };
  async function openNow(gen) {
    let stream;
    try {
      stream = await getStream();
    } catch (e) { if (e && e.name === 'NotAllowedError') MIC.state = 'denied'; return false; }   // other errors: only this turn falls back to "hold the orb"
    if (gen !== MIC.gen) { stream.getTracks().forEach((t) => t.stop()); return false; }   // closed while it was opening
    MIC.stream = stream;
    MIC.paused = false;
    const ctx = AU.ctx;
    AU.resume();
    MIC.rate = ctx.sampleRate;
    MIC.src = ctx.createMediaStreamSource(MIC.stream);
    MIC.proc = ctx.createScriptProcessor(2048, 1, 1);
    MIC.mute = ctx.createGain(); MIC.mute.gain.value = 0;
    MIC.src.connect(MIC.proc); MIC.proc.connect(MIC.mute); MIC.mute.connect(ctx.destination);
    MIC.rec = []; MIC.recLen = 0; MIC.recStart = 0;
    MIC.floor = -62; MIC.voiced = false; MIC.hang = 0; MIC.warm = 0;
    MIC.proc.onaudioprocess = onAudio;
    return true;
  }

  MIC.close = function () {
    MIC.gen++; MIC.paused = false;
    if (MIC.proc) { MIC.proc.onaudioprocess = null; try { MIC.proc.disconnect(); } catch (e) { /* ignore */ } }
    if (MIC.src) { try { MIC.src.disconnect(); } catch (e) { /* ignore */ } }
    if (MIC.mute) { try { MIC.mute.disconnect(); } catch (e) { /* ignore */ } }
    if (MIC.stream) MIC.stream.getTracks().forEach((t) => t.stop());
    MIC.stream = MIC.src = MIC.proc = MIC.mute = null;
    MIC.voiced = false; MIC.level = 0;
  };

  function onAudio(ev) {
    const x = ev.inputBuffer.getChannelData(0);
    const dt = x.length / MIC.rate;
    let s = 0;
    for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    const rms = Math.sqrt(s / x.length);
    const db = rms > 1e-6 ? 20 * Math.log10(rms) : -120;
    MIC.db = db;
    MIC.warm += dt;
    // noise floor: follows quiet quickly, rises slowly
    if (db < MIC.floor) MIC.floor += (db - MIC.floor) * 0.3;
    else MIC.floor += (db - MIC.floor) * (MIC.voiced ? 0.002 : 0.02);
    MIC.floor = Math.max(-75, Math.min(-28, MIC.floor));
    const loud = db > MIC.floor + 11 && db > -52 && MIC.warm > 0.15;
    if (loud) { MIC.voiced = true; MIC.hang = 0.16; } else if (MIC.hang > 0) { MIC.hang -= dt; } else MIC.voiced = false;
    MIC.level = Math.max(0, Math.min(1, (db - MIC.floor - 6) / 30));
    MIC.stats.frames++; if (MIC.voiced) MIC.stats.voicedFrames++; if (db > MIC.stats.maxDb) MIC.stats.maxDb = db;
    if (!MIC.paused) {
      // keep audio for playback (ring of maxRec seconds)
      MIC.rec.push(new Float32Array(x)); MIC.recLen += x.length;
      while (MIC.recLen > MIC.maxRec * MIC.rate && MIC.rec.length > 1) { const a = MIC.rec.shift(); MIC.recLen -= a.length; MIC.recStart += a.length; }
      if (MIC.onFrame) MIC.onFrame({ dt, voiced: MIC.voiced, level: MIC.level, db, pos: MIC.recStart + MIC.recLen });
    }
  }

  // samples between absolute sample positions [a, b)
  MIC.slice = function (a, b) {
    a = Math.max(a, MIC.recStart); b = Math.min(b, MIC.recStart + MIC.recLen);
    if (b <= a) return null;
    const out = new Float32Array(b - a);
    let pos = MIC.recStart, o = 0;
    for (const ch of MIC.rec) {
      const s = Math.max(a, pos), e = Math.min(b, pos + ch.length);
      if (e > s) { out.set(ch.subarray(s - pos, e - pos), o); o += e - s; }
      pos += ch.length;
      if (pos >= b) break;
    }
    return out;
  };

  window.MIC = MIC;
})();
