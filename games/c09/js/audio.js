'use strict';
// ---------- 音（その場で合成。録音ファイルは使わない） ----------
const AU = { ctx: null, ok: false };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  AU.ctx = ctx;
  const master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
  master.connect(comp); comp.connect(ctx.destination);
  AU.master = master;
  // ノイズ
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 * 0.6 + w * 0.08; }
  AU.noiseBuf = buf;
  const wbuf = ctx.createBuffer(1, len, ctx.sampleRate), wd = wbuf.getChannelData(0);
  for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
  AU.whiteBuf = wbuf;
  // 風
  const wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
  const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 500;
  const wg = ctx.createGain(); wg.gain.value = 0.0;
  wind.connect(wf); wf.connect(wg); wg.connect(master); wind.start();
  AU.windF = wf; AU.windG = wg;
  // ブランコが空気を切る音
  const sw = ctx.createBufferSource(); sw.buffer = wbuf; sw.loop = true;
  const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 700; sf.Q.value = 0.8;
  const sg = ctx.createGain(); sg.gain.value = 0;
  sw.connect(sf); sf.connect(sg); sg.connect(master); sw.start();
  AU.swF = sf; AU.swG = sg;
  // ためる音
  const ch = ctx.createBufferSource(); ch.buffer = wbuf; ch.loop = true;
  const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 300; cf.Q.value = 3;
  const cg = ctx.createGain(); cg.gain.value = 0;
  ch.connect(cf); cf.connect(cg); cg.connect(master); ch.start();
  AU.chF = cf; AU.chG = cg;
  AU.ok = true;
}
function audioUpdate(W, v, charge, holding) {
  if (!AU.ok) return;
  const t = AU.ctx.currentTime;
  AU.windG.gain.setTargetAtTime(0.03 + 0.22 * W * W, t, 0.3);
  AU.windF.frequency.setTargetAtTime(350 + 1400 * W, t, 0.3);
  const av = Math.abs(v);
  AU.swG.gain.setTargetAtTime(Math.min(0.12, 0.012 * av * av), t, 0.05);
  AU.swF.frequency.setTargetAtTime(400 + 260 * av, t, 0.05);
  AU.chG.gain.setTargetAtTime(holding ? 0.02 + 0.07 * charge : 0, t, holding ? 0.08 : 0.15);
  AU.chF.frequency.setTargetAtTime(220 + 700 * charge, t, 0.1);
}
function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
// くさりの「キー」「コー」と、金属の「チャリ」
function sndCreak(high, amt) {
  if (!AU.ok) return;
  const ctx = AU.ctx, t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'triangle';
  const f0 = high ? 1180 : 860;
  o.frequency.setValueAtTime(f0 * 0.94, t); o.frequency.linearRampToValueAtTime(f0 * (high ? 1.04 : 0.9), t + 0.22);
  const vib = ctx.createOscillator(); vib.frequency.value = 38; const vg = ctx.createGain(); vg.gain.value = 18;
  vib.connect(vg); vg.connect(o.frequency);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f0; bp.Q.value = 6;
  const g = ctx.createGain(); env(g, t, 0.03, 0.025 * amt, 0.25);
  o.connect(bp); bp.connect(g); g.connect(AU.master);
  o.start(t); vib.start(t); o.stop(t + 0.35); vib.stop(t + 0.35);
  // チャリ
  for (const f of [2310, 3170, 4420]) {
    const p = ctx.createOscillator(); p.type = 'sine'; p.frequency.value = f * (0.98 + Math.random() * 0.04);
    const pg = ctx.createGain(); env(pg, t + 0.02, 0.003, 0.012 * amt, 0.12);
    p.connect(pg); pg.connect(AU.master); p.start(t); p.stop(t + 0.25);
  }
}
function sndWhoosh(amt) {
  if (!AU.ok) return;
  const ctx = AU.ctx, t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = AU.whiteBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
  f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1400, t + 0.35); f.frequency.exponentialRampToValueAtTime(500, t + 0.9);
  const g = ctx.createGain(); env(g, t, 0.08, 0.05 + 0.12 * amt, 0.8);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); s.stop(t + 1.2);
}
function sndStep() {
  if (!AU.ok) return;
  const ctx = AU.ctx, t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = AU.whiteBuf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  const g = ctx.createGain(); env(g, t, 0.005, 0.05, 0.09);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + 0.15);
}
// いちばん高いところ：ふわっ
function sndFloat(big) {
  if (!AU.ok) return;
  const ctx = AU.ctx, t = ctx.currentTime;
  const notes = big ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [783.99, 1046.5, 1318.5];
  notes.forEach((fr, i) => {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
    const g = ctx.createGain(); const tt = t + i * (big ? 0.09 : 0.06);
    g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(big ? 0.05 : 0.025, tt + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, tt + (big ? 3.2 : 1.2));
    o.connect(g); g.connect(AU.master); o.start(tt); o.stop(tt + 3.4);
  });
  if (big) {
    // あたたかい和音
    [261.63, 329.63, 392, 493.88].forEach((fr) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fr;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
      o.connect(lp); lp.connect(g); g.connect(AU.master); o.start(t); o.stop(t + 6.2);
    });
  }
}
// ハトの羽音
function sndFlap(n) {
  if (!AU.ok) return;
  const ctx = AU.ctx, t0 = ctx.currentTime;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.07 + Math.random() * 0.03;
    const s = ctx.createBufferSource(); s.buffer = AU.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 600; f.Q.value = 1.2;
    const g = ctx.createGain(); env(g, t, 0.01, 0.06, 0.06);
    s.connect(f); f.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + 0.1);
  }
}
// スズメのさえずり（ときどき）
function sndChirp() {
  if (!AU.ok) return;
  const ctx = AU.ctx, t0 = ctx.currentTime;
  const n = 2 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.13;
    const o = ctx.createOscillator(); o.type = 'sine';
    const f = 3800 + Math.random() * 900;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.03); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.07);
    const g = ctx.createGain(); env(g, t, 0.006, 0.012, 0.06);
    o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + 0.1);
  }
}
