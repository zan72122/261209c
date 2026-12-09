/* c01 — Say It! こえで いろぬり : game flow
 * title -> map (6 pages) -> scene (coloring page) -> card (one sentence):
 *   hear (whole sentence / only its start / nothing, by how well it is known)
 *   -> the child says the whole sentence; her voice pours colour into the picture
 *   -> the picture wakes up, her own voice is played back, then the right sentence
 *   -> a star.  All pictures coloured -> the whole page colours in, a medal.
 */
(function () {
  'use strict';
  const A = window.ART, D = window.DATA, NS = 'http://www.w3.org/2000/svg';
  const stage = document.getElementById('stage');
  const world = document.getElementById('world');
  FX.layer = document.getElementById('fxlayer');

  // ------------------------------------------------------------------ save data
  const KEY = 'c01-sayit-v1';
  const save = (() => {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    s = s || {};
    s.m = s.m || {};            // sentence id -> 0 (hear all) / 1 (hear start) / 2 (picture only)
    s.done = s.done || {};      // page id -> times completed
    s.set = Object.assign({ mic: true, echo: true, all: false }, s.set || {});
    return s;
  })();
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
  const round = {};             // page id -> Set of sentence ids coloured in this round (memory only)
  const session = { turns: 0, lastPage: -1 };

  // ------------------------------------------------------------------ screen management
  let token = 0, screenTickers = [], current = { name: 'none' };
  function newScreen(name) {
    token++;
    screenTickers.forEach((f) => f()); screenTickers = [];
    AU.stopAll(); MIC.close(); MIC.onFrame = null;
    world.innerHTML = ''; FX.layer.innerHTML = ''; FX.parts = [];
    current = { name };
    const t = token;
    return () => t !== token;
  }
  const ticker = (fn) => { screenTickers.push(FX.addTicker(fn)); };
  const g = FX.g, el = FX.el;

  function tapHandler(node, fn) {
    node.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); AU.resume(); fn(e); });
    node.style.cursor = 'pointer';
  }
  function iconButton(parent, x, y, r, icon, fn, cls) {
    const b = g({ transform: `translate(${x} ${y})`, class: 'btn ' + (cls || '') }, parent);
    const inner = g({ class: 'btn-in' }, b);
    el('circle', { r, fill: '#ffffff', stroke: A.INK, 'stroke-width': 5 }, inner);
    g({ class: 'colorart', transform: `translate(${-r * 0.7} ${-r * 0.7}) scale(${r * 1.4 / 100})` }, inner, A.icons[icon]());
    tapHandler(b, () => { inner.classList.remove('press'); void inner.getBBox(); inner.classList.add('press'); fn(); });
    return b;
  }

  // ------------------------------------------------------------------ the guide bird
  function makeBird(parent, x, y, s) {
    const wrap = g({ transform: `translate(${x} ${y}) scale(${s})` }, parent);
    const inner = g({ class: 'bird idle' }, wrap, A.bird());
    if ((save.done.train || 0) > 0) inner.querySelector('.b-head').insertAdjacentHTML('beforeend', A.crown());
    const beak = inner.querySelector('.b-beakL');
    let mode = 'idle';
    ticker(() => {
      const lv = mode === 'talk' ? AU.voiceLevel() : 0;
      beak.style.transform = `translateY(${(lv * 9).toFixed(1)}px) scaleY(${(1 + lv * 0.7).toFixed(2)})`;
    });
    return {
      wrap, inner,
      set(m) { mode = m; inner.setAttribute('class', 'bird ' + m); },
      get mode() { return mode; },
    };
  }

  // ------------------------------------------------------------------ title
  function showTitle() {
    newScreen('title');
    const root = g({ class: 'title' }, world);
    g({ class: 'colorart' }, root, A.scenes.park());
    el('rect', { x: -500, y: -400, width: 2440, height: 1800, fill: '#ffffff', 'fill-opacity': 0.45 }, root);
    // a few finished pictures around, awake
    [['balloon', 140, 120, 1.0], ['cat', 1130, 120, 0.95], ['icecream', 1180, 560, 0.95], ['whale', 60, 560, 1.15]].forEach(([a, x, y, s]) =>
      g({ transform: `translate(${x} ${y}) scale(${s})` }, root, `<g class="colorart alive">${A.items[a]()}</g>`));
    const logo = g({ transform: 'translate(720 210)' }, root);
    g({ class: 'logo-in' }, logo, `
      <text x="0" y="0" text-anchor="middle" class="logo-shadow">Say It!</text>
      <text x="0" y="0" text-anchor="middle" class="logo-text"><tspan fill="#ff5d7a">S</tspan><tspan fill="#ffb83b">a</tspan><tspan fill="#5fd38a">y</tspan> <tspan fill="#4aa3ff">I</tspan><tspan fill="#b88cff">t</tspan><tspan fill="#ff8cc6">!</tspan></text>`);
    const b = makeBird(root, 540, 300, 1.8);
    b.inner.classList.add('hop');
    const play = g({ transform: 'translate(720 812)', class: 'btn big', 'data-id': 'play' }, root);
    const pin = g({ class: 'btn-in pulse' }, play);
    g({ class: 'colorart', transform: 'translate(-105 -105) scale(2.1)' }, pin, A.icons.play());
    gear(root);
    let started = false;
    play.style.cursor = 'pointer';
    play.addEventListener('pointerdown', (e) => e.preventDefault());
    // audio may only be unlocked on pointerup / click on iPad (not on a touch pointerdown)
    play.addEventListener('pointerup', async (e) => {
      e.preventDefault(); e.stopPropagation();
      if (started) return; started = true;
      AU.init();
      AU.sfx.tap();
      pin.classList.remove('pulse');
      b.set('listen');
      if (save.set.mic && MIC.state === 'unknown') await MIC.request();
      AU.preload(AU.allNames());
      b.set('talk');
      await AU.say('g:hello');
      showMap(false);
    });
    current.play = play;
  }

  // ------------------------------------------------------------------ parent settings (long press on the gear)
  function gear(parent) {
    const gb = g({ transform: 'translate(1385 58)', class: 'gear', 'data-id': 'gear' }, parent);
    el('circle', { r: 34, fill: '#ffffff', 'fill-opacity': 0.55 }, gb);
    g({ class: 'colorart', transform: 'translate(-24 -24) scale(.48)', opacity: 0.6 }, gb, A.icons.gear());
    const ring = el('circle', { r: 40, fill: 'none', stroke: '#ff5d7a', 'stroke-width': 6, 'stroke-dasharray': '0 260', transform: 'rotate(-90)' }, gb);
    let timer = null, t0 = 0, raf = 0;
    const stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); ring.setAttribute('stroke-dasharray', '0 260'); };
    gb.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); t0 = performance.now();
      const step = () => { const k = Math.min(1, (performance.now() - t0) / 1000); ring.setAttribute('stroke-dasharray', `${(k * 251).toFixed(1)} 260`); if (k < 1) raf = requestAnimationFrame(step); };
      step();
      timer = setTimeout(() => { stop(); openPanel(); }, 1000);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => gb.addEventListener(ev, stop));
  }
  function openPanel() {
    const p = document.getElementById('panel');
    const upd = () => {
      p.querySelectorAll('[data-k]').forEach((b) => {
        const k = b.dataset.k, v = b.dataset.v === 'true';
        b.classList.toggle('on', save.set[k] === v);
      });
      const st = p.querySelector('.micstate');
      st.textContent = { ok: 'マイク：使えます', denied: 'マイク：許可されていません（長押しで話すモードになります）', unsupported: 'マイク：この環境では使えません（長押しで話すモードになります）', unknown: 'マイク：まだ確認していません' }[MIC.state] || '';
    };
    p.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.k) { save.set[b.dataset.k] = b.dataset.v === 'true'; store(); if (b.dataset.k === 'mic' && save.set.mic && MIC.state !== 'ok') MIC.request().then(upd); }
      if (b.dataset.act === 'reset') { if (confirm('進み具合（星・メダル・おぼえた文）をすべて消します。よろしいですか？')) { save.m = {}; save.done = {}; save.set.all = false; for (const k in round) delete round[k]; store(); } }
      if (b.dataset.act === 'close') { p.hidden = true; if (current.name === 'map') showMap(false); return; }
      upd();
    };
    upd();
    p.hidden = false;
  }

  // ------------------------------------------------------------------ map
  const NODES = [[250, 300], [720, 250], [1190, 300], [1190, 720], [720, 770], [250, 720], [720, 515]];
  const unlocked = (i) => save.set.all || i === 0 || (save.done[D.pages[i - 1].id] || 0) > 0;
  function thumb(parent, page, colored, clipId) {
    const t = g({}, parent);
    const defs = el('defs', {}, t);
    const cp = el('clipPath', { id: clipId }, defs);
    el('rect', { x: -125, y: -87, width: 250, height: 174, rx: 26 }, cp);
    const c = g({ 'clip-path': `url(#${clipId})` }, t);
    const s = g({ transform: 'translate(-125 -87) scale(0.1736)' }, c);
    g({ class: colored ? 'colorart' : 'bgline' }, s, A.scenes[page.scene]());
    page.items.forEach((it) => {
      const doneNow = colored || (round[page.id] && round[page.id].has(it.id));
      g({ transform: `translate(${it.x} ${it.y}) scale(${it.s})` }, s, `<g class="${doneNow ? 'colorart' : 'lineart'}">${A.items[it.art]()}</g>`);
    });
    el('rect', { x: -125, y: -87, width: 250, height: 174, rx: 26, fill: 'none', stroke: '#ffffff', 'stroke-width': 10 }, t);
    el('rect', { x: -131, y: -93, width: 262, height: 186, rx: 31, fill: 'none', stroke: A.INK, 'stroke-width': 5 }, t);
    return t;
  }
  function showMap(arrive) {
    const cancelled = newScreen('map');
    const root = g({ class: 'map' }, world);
    el('rect', { x: -500, y: -400, width: 2440, height: 1800, fill: '#cfeeff' }, root);
    g({ class: 'colorart' }, root, `
      <path d="M-500 520 Q 200 430 720 500 Q 1240 430 1940 520 L1940 1400 L-500 1400 Z" class="o" style="fill:#bfe89a"/>
      <path d="M-500 880 Q 300 800 720 860 Q 1140 800 1940 880 L1940 1400 L-500 1400 Z" class="o" style="fill:#a8e07a"/>`);
    [[120, 120, 1.1], [600, 80, 0.9], [1000, 120, 1.2], [1500, 90, 1]].forEach(([x, y, s]) =>
      g({ class: 'colorart drift' }, root, `<path d="M${x} ${y} q -10 -36 26 -36 q 12 -26 44 -12 q 30 -14 44 16 q 30 4 22 32 Z" transform="scale(${s})" class="o" style="fill:#fff"/>`));
    // path between the pages
    const pd = 'M250 300 C 450 180, 520 250, 720 250 C 920 250, 990 180, 1190 300 C 1400 430, 1400 600, 1190 720 C 990 840, 920 770, 720 770 C 520 770, 450 840, 250 720 C 120 640, 300 515, 480 515 L720 515';
    el('path', { d: pd, fill: 'none', stroke: '#fff7e0', 'stroke-width': 46, 'stroke-linecap': 'round' }, root);
    el('path', { d: pd, fill: 'none', stroke: '#e8c98f', 'stroke-width': 8, 'stroke-dasharray': '2 26', 'stroke-linecap': 'round' }, root);

    if ((save.done.train || 0) > 0) {
      ['#ff8a8a', '#ffc46b', '#ffe66b', '#8fe08a', '#8fd3ff', '#c3a6ff'].forEach((c, i) =>
        el('path', { d: `M${330 + i * 22} 520 A ${390 - i * 22} ${300 - i * 22} 0 0 1 ${1110 - i * 22} 520`, fill: 'none', stroke: c, 'stroke-width': 20, opacity: 0.85 }, root));
    }
    let target = D.pages.findIndex((p, i) => unlocked(i) && !(save.done[p.id] > 0));
    if (target < 0) target = session.lastPage >= 0 ? session.lastPage : 0;
    current.nodes = [];
    D.pages.forEach((page, i) => {
      const [x, y] = NODES[i];
      const open = unlocked(i), done = save.done[page.id] || 0;
      const n = g({ transform: `translate(${x} ${y})`, class: 'node', 'data-page': i }, root);
      const inner = g({ class: 'node-in' + (i === target ? ' here' : '') }, n);
      if (page.mix && !page.items.length) pickMix(page);
      thumb(inner, page, done > 0, 'th' + i);
      if (!open) {
        el('rect', { x: -125, y: -87, width: 250, height: 174, rx: 26, fill: '#3a3550', 'fill-opacity': 0.45 }, inner);
        g({ class: 'colorart', transform: 'translate(-40 -44) scale(.8)' }, inner, A.icons.lock());
      }
      // the sentence-start badge of the page
      const bd = g({ transform: 'translate(-118 -82)' }, inner);
      el('circle', { r: 44, fill: '#fff4d6', stroke: A.INK, 'stroke-width': 5 }, bd);
      g({ class: 'colorart', transform: 'translate(-40 -40) scale(.4)' }, bd, A.badges[page.frame]());
      // up to three stars: how many times the page was finished
      for (let k = 0; k < 3; k++) {
        g({ transform: `translate(${-60 + k * 60} 122) scale(2.3)` }, inner,
          `<path d="${FX.starPath}" fill="${k < done ? '#ffd93b' : '#ffffff'}" fill-opacity="${k < done ? 1 : 0.7}" stroke="${A.INK}" stroke-width="2"/>`);
      }
      tapHandler(n, () => {
        if (!open) { AU.sfx.locked(); inner.classList.remove('shake'); void inner.getBBox(); inner.classList.add('shake'); return; }
        AU.sfx.tap();
        showScene(i);
      });
      current.nodes.push(n);
    });
    const [bx, by] = NODES[target];
    const bird = makeBird(root, bx + (bx > 1000 || target === 6 ? -300 : 130), by - 90, 0.8);
    bird.inner.classList.add('hop');
    gear(root);
    if (arrive) { AU.say('g:go', { cancelled }); }
  }

  // ------------------------------------------------------------------ scene (one coloring page)
  const CARD = { x: 300, y: 70, w: 900, h: 650, badge: [470, 395], pic: [640, 140, 2.5], orb: [750, 868] };

  function showScene(pi) {
    const cancelled = newScreen('scene');
    const page = D.pages[pi];
    session.lastPage = pi;
    round[page.id] = round[page.id] || new Set();
    const done = round[page.id];
    if (page.mix && (done.size === 0 || !page.items.length)) { pickMix(page); done.clear(); }
    const S = { page, pi, busy: false, idle: 0, items: [], cancelled };
    current.S = S;

    const root = g({ class: 'scene' }, world);
    const bgLine = g({ class: 'bgline' }, root, A.scenes[page.scene]());
    const defs = el('defs', {}, root);
    const bgClipId = FX.uid('bgc');
    S.bgClip = el('clipPath', { id: bgClipId }, defs);
    g({ class: 'colorart', 'clip-path': `url(#${bgClipId})` }, root, A.scenes[page.scene]());
    const itemsLayer = g({ class: 'items-layer' }, root);

    page.items.forEach((it, idx) => {
      const node = g({ transform: `translate(${it.x} ${it.y}) scale(${it.s})`, class: 'sitem', 'data-id': it.id }, itemsLayer);
      const wig = g({ class: 'wig' }, node);
      const inner = g({}, wig);
      const rec = { it, idx, node, wig, inner };
      S.items.push(rec);
      setItemLook(rec, done.has(it.id));
      if (done.has(it.id)) addBgSpot(S, it, 280, false);
      el('rect', { x: -10, y: -10, width: 220, height: 220, fill: '#000', 'fill-opacity': 0 }, node);
      tapHandler(node, () => { if (!S.busy && !done.has(it.id)) runCard(S, rec); });
    });

    // star tray
    const n = page.items.length;
    S.tray = g({ transform: 'translate(720 62)' }, root);
    el('rect', { x: -n * 44 - 20, y: -44, width: n * 88 + 40, height: 88, rx: 44, fill: '#ffffff', 'fill-opacity': 0.95, stroke: A.INK, 'stroke-width': 4 }, S.tray);
    S.slots = page.items.map((it, i) => {
      const sx = (i - (n - 1) / 2) * 88;
      const sg = g({ transform: `translate(${sx} 0)` }, S.tray);
      const si = g({ class: 'slot' + (done.has(it.id) ? ' full' : '') }, sg, `<path d="${FX.starPath}" transform="scale(3.3)" stroke="${A.INK}" stroke-width="1.4"/>`);
      return { x: 720 + sx, y: 62, el: si };
    });

    S.cardLayer = g({}, root);
    S.bird = makeBird(root, 18, 778, 1.0);
    tapHandler(S.bird.wrap, () => birdTapped(S));
    iconButton(root, 66, 62, 42, 'home', () => showMap(false), 'home');
    S.hand = g({ class: 'hand', opacity: 0 }, root, `<g class="hand-in"><g transform="rotate(-40) translate(-162 -92)"><g class="colorart">${A.badges.its()}</g></g></g>`);

    ticker((dt) => {
      if (S.busy || done.size >= page.items.length) { S.idle = 0; S.hand.setAttribute('opacity', 0); return; }
      S.idle += dt;
      const nxt = S.items.find((r) => !done.has(r.it.id));
      S.items.forEach((r) => r.wig.classList.toggle('suggest', r === nxt));
      if (S.idle > 5 && nxt) {
        const c = itemCenter(nxt.it);
        S.hand.setAttribute('transform', `translate(${c[0] - 10} ${c[1] + 20})`);
        S.hand.setAttribute('opacity', 1);
      } else S.hand.setAttribute('opacity', 0);
    });

    (async () => {
      if (done.size >= page.items.length) { pageComplete(S); return; }
      if (done.size > 0) return;
      S.bird.set('talk');
      await AU.say('g:go', { cancelled });
      if (!cancelled() && S.bird.mode === 'talk') S.bird.set('idle');
    })();
  }

  function pickMix(page) {
    const used = new Set(page.items.map((x) => x.id));
    page.items = D.pages.filter((p) => !p.mix).map((p, i) => {
      const pool = p.items.filter((x) => !used.has(x.id));
      const src = (pool.length ? pool : p.items)[Math.floor(Math.random() * (pool.length || p.items.length))];
      const [x, y] = page.slots[i];
      return Object.assign({}, src, { x, y, s: page.slotScale });
    });
  }
  function itemCenter(it) { return [it.x + 100 * it.s, it.y + 100 * it.s]; }
  function setItemLook(rec, colored) {
    rec.inner.innerHTML = colored ? `<g class="colorart">${A.items[rec.it.art]()}</g>` : `<g class="lineart">${A.items[rec.it.art]()}</g>`;
    rec.wig.classList.toggle('alive', colored);
  }
  // a paint-splash shape of radius ~1 (used inside the clip path of the colour copy of the page)
  function blobPath() {
    const n = 14, pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 0.8 + Math.random() * 0.32; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const f = (v) => v.toFixed(3);
    const pm = pts[n - 1], p0 = pts[0];
    let d = `M${f((pm[0] + p0[0]) / 2)} ${f((pm[1] + p0[1]) / 2)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      d += ` Q${f(p[0])} ${f(p[1])} ${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`;
    }
    return d + 'Z';
  }
  function addSplash(S, cx, cy, r, ms) {
    const c = el('path', { d: blobPath() }, S.bgClip);
    const set = (rr) => c.setAttribute('transform', `translate(${cx} ${cy}) scale(${rr.toFixed(2)})`);
    if (!ms) { set(r); return Promise.resolve(); }
    set(1);
    return FX.tween(ms, (k) => set(1 + k * (r - 1)), FX.ease.out);
  }
  function addBgSpot(S, it, r, animate) {
    const [cx, cy] = itemCenter(it);
    return addSplash(S, cx, cy, r, animate ? 900 : 0);
  }

  function birdTapped(S) {
    if (S.card && S.card.onBird) { S.card.onBird(); return; }
    if (S.busy) return;
    AU.sfx.boing();
    S.bird.set('cheer');
    setTimeout(() => { if (S.bird.mode === 'cheer') S.bird.set('idle'); }, 900);
  }

  // ------------------------------------------------------------------ the card: one sentence
  function wavePath(level, t) {
    const y = 206 - level * 216, amp = level > 0.02 && level < 0.98 ? 5 : 0;
    let d = `M-30 ${y.toFixed(1)}`;
    for (let x = -30; x <= 230; x += 10) d += ` L${x} ${(y + Math.sin(x / 18 + t * 6) * amp).toFixed(1)}`;
    return d + ' L230 240 L-30 240 Z';
  }

  async function runCard(S, rec) {
    const { page, cancelled } = S;
    const it = rec.it, done = round[page.id];
    S.busy = true; S.idle = 0;
    AU.stopAll();
    S.items.forEach((r) => r.wig.classList.remove('suggest'));
    AU.sfx.whoosh();
    const mastery = save.m[it.id] || 0;
    const C = buildCard(S, rec);
    S.card = C;
    // fly the picture in
    const [px, py, ps] = CARD.pic;
    await FX.tween(520, (k) => {
      FX.setT(C.picWrap, it.x + (px - it.x) * k, it.y + (py - it.y) * k, it.s + (ps - it.s) * k);
      C.dim.setAttribute('fill-opacity', (0.45 * k).toFixed(3));
      C.paper.setAttribute('opacity', k.toFixed(3));
    }, FX.ease.inOut);
    rec.node.setAttribute('opacity', 0);
    if (cancelled()) return;
    await FX.sleep(200);

    // 1) hear it: whole sentence / only the start / nothing (picture only)
    const first = session.turns < 3;
    session.turns++;
    if (mastery === 0) {
      if (first) { S.bird.set('talk'); await AU.say('g:listen', { cancelled }); await FX.sleep(150); }
      await sayModel(S, C, it);
    } else if (mastery === 1) {
      await sayFrame(S, C, it);
    } else {
      C.badgeIn.classList.add('hl'); C.picIn.classList.add('nudge');
      AU.sfx.sparkle();
      await FX.sleep(900);
      C.badgeIn.classList.remove('hl'); C.picIn.classList.remove('nudge');
    }
    if (cancelled()) return;

    // 2) your turn (the microphone starts opening at the same time, so the first word is not lost)
    const micP = save.set.mic && MIC.state === 'ok' ? MIC.open() : Promise.resolve(false);
    S.bird.set('talk');
    AU.sfx.turn();
    if (first) await AU.say('g:turn', { cancelled }); else await FX.sleep(250);
    if (cancelled()) { micP.then(() => MIC.close()); return; }
    const res = await listen(S, C, it, mastery, micP);
    if (cancelled()) return;

    // 3) it wakes up
    S.bird.set('cheer');
    C.orb.setAttribute('class', 'orb');
    AU.sfx.splash();
    await FX.tween(350, (k) => C.clipPath.setAttribute('d', wavePath(C.fill + (1.02 - C.fill) * k, FX.now / 1000)));
    if (cancelled()) return;
    C.colorG.removeAttribute('clip-path'); C.lineG.remove();
    C.picIn.classList.add('alive', 'popin');
    FX.burst(890, 390, 34, { speed: 700, size: 2.2 });
    AU.sfx.pop();
    await FX.sleep(650);
    if (cancelled()) return;

    // 4) her own voice, then the right sentence
    if (save.set.echo && res.samples && res.samples.length > MIC.rate * 0.25) {
      S.bird.set('listen');
      C.orb.setAttribute('class', 'orb echo');
      await AU.playSamples(res.samples, res.rate);
      C.orb.setAttribute('class', 'orb');
      if (cancelled()) return;
      await FX.sleep(250);
    }
    await sayModel(S, C, it);
    if (cancelled()) return;

    // 5) a star
    S.bird.set('cheer');
    const slot = S.slots[rec.idx];
    const star = g({}, C.root, `<path d="${FX.starPath}" fill="#ffd93b" stroke="${A.INK}" stroke-width="1.2"/>`);
    AU.say('g:p' + (1 + Math.floor(Math.random() * 5)), { cancelled });
    const sx = 890, sy = 380;
    await FX.tween(850, (k) => {
      const x = sx + (slot.x - sx) * k, y = sy + (slot.y - sy) * k - Math.sin(k * Math.PI) * 220;
      FX.setT(star, x, y, 9 - 5.7 * k, k * 360);
    }, FX.ease.inOut);
    star.remove();
    if (cancelled()) return;
    slot.el.classList.add('full', 'popin');
    AU.sfx.ding(done.size);
    FX.burst(slot.x, slot.y, 12, { speed: 300, size: 1.2, up: 50 });
    done.add(it.id);
    save.m[it.id] = Math.min(2, mastery + 1);
    store();
    if (cancelled()) return;

    // 6) back into the page
    await FX.sleep(300);
    C.root.querySelectorAll('.card-ui').forEach((n) => n.remove());
    await FX.tween(520, (k) => {
      FX.setT(C.picWrap, px + (it.x - px) * k, py + (it.y - py) * k, ps + (it.s - ps) * k);
      C.dim.setAttribute('fill-opacity', (0.45 * (1 - k)).toFixed(3));
    }, FX.ease.inOut);
    if (cancelled()) return;
    setItemLook(rec, true);
    rec.node.setAttribute('opacity', 1);
    C.root.remove();
    S.card = null;
    S.bird.set('idle');
    AU.sfx.sparkle();
    await addBgSpot(S, it, 280, true);
    if (cancelled()) return;
    S.busy = false; S.idle = 0;
    if (done.size >= page.items.length) pageComplete(S);
  }

  function buildCard(S, rec) {
    const it = rec.it, page = S.page;
    const root = g({ class: 'card' }, S.cardLayer);
    const dim = el('rect', { x: -500, y: -400, width: 2440, height: 1800, fill: '#2d2440', 'fill-opacity': 0 }, root);
    const paper = g({ opacity: 0, class: 'card-ui' }, root);
    el('rect', { x: CARD.x, y: CARD.y, width: CARD.w, height: CARD.h, rx: 50, fill: '#fffdf6', stroke: A.INK, 'stroke-width': 6 }, paper);
    el('rect', { x: CARD.x + 16, y: CARD.y + 16, width: CARD.w - 32, height: CARD.h - 32, rx: 38, fill: 'none', stroke: '#f1e4c8', 'stroke-width': 4, 'stroke-dasharray': '14 12' }, paper);
    // the sentence start, as a picture badge
    const bw = g({ transform: `translate(${CARD.badge[0]} ${CARD.badge[1]})` }, paper);
    const badgeIn = g({ class: 'badge' }, bw);
    el('circle', { r: 128, fill: '#ffe9a8', class: 'glow' }, badgeIn);
    el('circle', { r: 112, fill: '#fff4d6', stroke: A.INK, 'stroke-width': 6 }, badgeIn);
    g({ class: 'colorart', transform: 'translate(-100 -100)' }, badgeIn, A.badges[it.frame]());
    // a little arrow: start -> picture
    g({ transform: 'translate(612 395)' }, paper, `<path d="M-14 -22 L10 0 L-14 22" fill="none" stroke="#e0b860" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`);
    // colours page: the paint pot shows the colour word
    let drop = null;
    if (it.colors) {
      const dw = g({ transform: 'translate(1150 600)', class: 'card-ui' }, root);
      drop = g({ class: 'drop' }, dw, `<path d="M0 -78 C 30 -36, 62 -6, 62 26 C 62 62, 34 84, 0 84 C -34 84, -62 62, -62 26 C -62 -6, -30 -36, 0 -78 Z" fill="${it.paint}" stroke="${A.INK}" stroke-width="6"/>
        <ellipse cx="-24" cy="20" rx="10" ry="18" fill="#fff" opacity=".6"/>`);
    }
    // the picture (coloring copy + colour copy poured in by the voice)
    const picWrap = g({}, root);
    FX.setT(picWrap, it.x, it.y, it.s);
    const picIn = g({ class: 'pic' }, picWrap);
    const clipId = FX.uid('pc');
    const defs = el('defs', {}, picIn);
    const cp = el('clipPath', { id: clipId }, defs);
    const clipPath = el('path', { d: wavePath(0, 0) }, cp);
    const lineG = g({ class: 'lineart' }, picIn, A.items[it.art]());
    const colorG = g({ class: 'colorart', 'clip-path': `url(#${clipId})` }, picIn, A.items[it.art]());
    // the voice orb (microphone)
    const ow = g({ transform: `translate(${CARD.orb[0]} ${CARD.orb[1]})`, class: 'card-ui', 'data-id': 'orb' }, root);
    const orb = g({ class: 'orb' }, ow);
    const ring2 = el('circle', { r: 80, class: 'ring r2' }, orb);
    const ring1 = el('circle', { r: 80, class: 'ring r1' }, orb);
    el('circle', { r: 74, class: 'orb-bg' }, orb);
    g({ class: 'colorart', transform: 'translate(-46 -46) scale(.92)' }, orb, A.icons.mic());
    g({ class: 'orb-hand' }, orb, `<g class="orb-hand-in"><g transform="translate(46 40) rotate(30) scale(-.6 .6) translate(-162 -92)"><g class="colorart">${A.badges.its()}</g></g></g>`);
    const C = { root, dim, paper, badgeIn, picWrap, picIn, clipPath, lineG, colorG, drop, orb: orb, orbWrap: ow, ring1, ring2, fill: 0 };
    // while her voice is played back, the orb rings follow it
    const stopEcho = FX.addTicker(() => {
      if (!root.isConnected) { stopEcho(); return; }
      if (!orb.classList.contains('echo')) return;
      const lv = AU.echoLevel();
      ring1.setAttribute('r', (80 + lv * 60).toFixed(1)); ring2.setAttribute('r', (80 + lv * 110).toFixed(1));
      ring1.style.opacity = (0.3 + lv * 0.7).toFixed(2);
    });
    return C;
  }

  async function sayModel(S, C, it) {
    const split = AU.splitOf(it.id);
    let timer = 0;
    S.bird.set('talk');
    C.badgeIn.classList.add('hl');
    await AU.say('s:' + it.id, {
      cancelled: S.cancelled,
      onStart: () => {
        timer = setTimeout(() => { C.badgeIn.classList.remove('hl'); C.picIn.classList.add('hl'); if (C.drop) C.drop.classList.add('hl'); }, split * 1000);
      },
    });
    clearTimeout(timer);
    C.badgeIn.classList.remove('hl'); C.picIn.classList.remove('hl'); if (C.drop) C.drop.classList.remove('hl');
    if (S.bird.mode === 'talk') S.bird.set('idle');
  }
  async function sayFrame(S, C, it) {
    S.bird.set('talk');
    C.badgeIn.classList.add('hl');
    await AU.say('f:' + it.frame, { cancelled: S.cancelled });
    C.badgeIn.classList.remove('hl');
    C.picIn.classList.add('nudge'); if (C.drop) C.drop.classList.add('hl');
    await FX.sleep(500);
    C.picIn.classList.remove('nudge'); if (C.drop) C.drop.classList.remove('hl');
    if (S.bird.mode === 'talk') S.bird.set('idle');
  }

  // listen until the child has said it.  Voice (or holding the orb) pours paint in.
  function listen(S, C, it, mastery, micP) {
    return new Promise(async (resolve) => {
      const dur = AU.durOf('s:' + it.id);
      const target = Math.max(0.45, Math.min(1.0, dur * 0.55));
      const st = { voiced: 0, silence: 0, hint: mastery, hints: 0, busy: false, holding: false, first: null, last: null, t: 0, finished: false };
      current.listen = st; st.target = target;
      const micOn = await micP;
      if (S.cancelled()) { MIC.close(); return; }
      st.mic = micOn;
      C.orb.setAttribute('class', 'orb on' + (micOn ? '' : ' hold'));
      S.bird.set('listen');
      MIC.onFrame = (f) => {
        if (st.busy || st.finished) return;
        if (f.voiced) { st.voiced += f.dt; st.last = f.pos; if (st.first == null) st.first = f.pos - Math.round(f.dt * MIC.rate); }
      };
      const ow = C.orbWrap;
      const down = (e) => { e.preventDefault(); e.stopPropagation(); AU.resume(); st.holding = true; };
      const up = () => { st.holding = false; };
      ow.addEventListener('pointerdown', down);
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => ow.addEventListener(ev, up));
      let dropT = 0;
      const giveHint = async () => {
        st.busy = true; MIC.paused = true; st.hints++;
        C.orb.setAttribute('class', 'orb');
        if (st.hint >= 2) { st.hint = 1; await sayFrame(S, C, it); }
        else { st.hint = 0; await sayModel(S, C, it); if (st.hints >= 3 && !S.cancelled()) { S.bird.set('talk'); await AU.say('g:sayit', { cancelled: S.cancelled }); } }
        if (S.cancelled() || st.finished) return;
        await FX.sleep(250);
        AU.sfx.turn();
        await FX.sleep(200);
        MIC.paused = false; st.busy = false; st.silence = 0;
        C.orb.setAttribute('class', 'orb on' + (st.mic ? '' : ' hold') + (st.hints >= 2 ? ' hold' : ''));
        S.bird.set('listen');
      };
      C.onBird = () => { if (!st.busy && !st.finished) giveHint(); };
      const finish = () => {
        if (st.finished) return;
        st.finished = true;
        stopTick();
        C.onBird = null;
        MIC.onFrame = null;
        let samples = null;
        if (st.first != null && st.last != null) {
          const a = st.first - Math.round(0.25 * MIC.rate), b = Math.min(st.last + Math.round(0.35 * MIC.rate), a + Math.round(5 * MIC.rate));
          samples = MIC.slice(a, b);
        }
        const rate = MIC.rate;
        MIC.close();
        resolve({ samples, rate, voiced: st.voiced, hints: st.hints });
      };
      const stopTick = FX.addTicker((dt) => {
        if (S.cancelled()) { st.finished = true; stopTick(); MIC.close(); return; }
        st.t += dt;
        if (!st.busy && st.holding && !(st.mic && MIC.voiced)) st.voiced += dt * 0.45;   // holding the orb also pours paint (slower than a voice)
        const active = !st.busy && (st.holding || (st.mic && MIC.voiced));
        if (active) st.silence = 0; else if (!st.busy) st.silence += dt;
        const want = Math.min(1, st.voiced / target);
        C.fill += (want - C.fill) * Math.min(1, dt * 7);
        C.clipPath.setAttribute('d', wavePath(C.fill, st.t));
        const lv = st.busy ? 0 : st.holding ? 0.75 : (st.mic ? MIC.level : 0);
        C.ring1.setAttribute('r', (80 + lv * 60).toFixed(1));
        C.ring2.setAttribute('r', (80 + lv * 110).toFixed(1));
        C.ring1.style.opacity = (0.25 + lv * 0.75).toFixed(2);
        if (active && C.fill < 1) {
          dropT += dt * (6 + lv * 30);
          while (dropT > 1) {
            dropT -= 1;
            const T = 0.5, ox = CARD.orb[0] + (Math.random() - 0.5) * 60, oy = CARD.orb[1] - 50;
            const tx = 820 + Math.random() * 140, ty = 600 - C.fill * 380;
            FX.spawn({ x: ox, y: oy, vx: (tx - ox) / T, vy: (ty - oy) / T - 0.5 * 700 * T, g: 700, life: T, drag: 1, s: 1 + lv, s2: 0.6,
              html: `<circle r="9" fill="${it.paint}" stroke="${A.INK}" stroke-width="2.5"/>` });
          }
        }
        if (st.busy) return;
        if (st.voiced >= target && st.silence >= 0.6) finish();
        else if (st.voiced >= target * 0.4 && st.silence >= 1.4) finish();
        else if (st.voiced >= target * 3) finish();
        else if (st.voiced < target * 0.4 && st.hints < 4 && st.silence >= (st.hints === 0 ? 4.5 : 6)) giveHint();
      });
    });
  }

  // ------------------------------------------------------------------ the whole page is done
  async function pageComplete(S) {
    const { page, cancelled } = S;
    S.busy = true;
    current.complete = true;
    save.done[page.id] = (save.done[page.id] || 0) + 1;
    round[page.id] = new Set();      // the next visit starts a fresh coloring page
    store();
    S.bird.set('cheer');
    AU.sfx.jingle();
    addSplash(S, 720, 520, 1900, 1700);
    S.items.forEach((r) => r.wig.classList.add('party'));
    if (page.mix) {
      AU.sfx.whistle();
      world.querySelector('.scene').classList.add('depart');
      const puff = setInterval(() => {
        if (cancelled()) { clearInterval(puff); return; }
        FX.spawn({ x: 1380 + (Math.random() - 0.5) * 20, y: 520, vx: -60 + Math.random() * 40, vy: -120, g: -40, life: 1.6, s: 1, s2: 3, drag: 1,
          html: '<circle r="14" fill="#ffffff" stroke="#3f2d2a" stroke-width="2.5"/>' });
      }, 240);
      setTimeout(() => clearInterval(puff), 1500);
    }
    let fw = 0;
    const fwTimer = setInterval(() => {
      if (cancelled() || fw++ > 9) { clearInterval(fwTimer); return; }
      FX.burst(200 + Math.random() * 1040, 160 + Math.random() * 300, 26, { speed: 520, size: 1.8, up: 0, g: 400 });
      AU.sfx.sparkle();
    }, 380);
    await FX.sleep(700);
    if (cancelled()) return;
    await AU.say('g:done', { cancelled });
    if (cancelled()) return;
    // the medal
    const md = g({ transform: 'translate(720 -200)' }, S.cardLayer);
    g({ class: 'medal' }, md, `
      <path d="M-60 -20 L-100 -150 L-40 -150 L0 -40 Z" fill="#ff5d7a" stroke="${A.INK}" stroke-width="5"/>
      <path d="M60 -20 L100 -150 L40 -150 L0 -40 Z" fill="#4aa3ff" stroke="${A.INK}" stroke-width="5"/>
      <circle r="118" fill="#ffd93b" stroke="${A.INK}" stroke-width="6"/>
      <circle r="96" fill="#fff4d6" stroke="#e0b030" stroke-width="6"/>
      <g class="colorart" transform="translate(-88 -88) scale(.88)">${A.badges[page.frame]()}</g>`);
    AU.sfx.whoosh();
    await FX.tween(900, (k) => FX.setT(md, 720, -200 + k * 580, 1), FX.ease.back);
    if (cancelled()) return;
    AU.sfx.ding(5);
    FX.burst(720, 380, 40, { speed: 800, size: 2 });
    await FX.sleep(900);
    if (cancelled()) return;
    const btns = g({ class: 'endbtns' }, S.cardLayer);
    const again = iconButton(btns, 580, 820, 78, 'again', () => { round[page.id] = new Set(); showScene(S.pi); }, 'again');
    const next = iconButton(btns, 860, 820, 92, 'next', () => showMap(true), 'next pulse-btn');
    again.setAttribute('data-id', 'again'); next.setAttribute('data-id', 'next');
    S.bird.set('idle');
  }

  // ------------------------------------------------------------------ app hidden: stop listening, rebuild the page
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (current.name === 'scene' && current.S && current.S.card) { const pi = current.S.pi; showScene(pi); }
      MIC.close(); AU.stopAll();
    }
  });
  // keep the audio unlocked: iPad only accepts this on the end of a touch
  ['pointerup', 'touchend', 'click'].forEach((ev) => document.addEventListener(ev, () => { if (AU.ctx) AU.resume(); }, { passive: true }));
  // no pinch / double-tap zoom, no long-press menus
  ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('#panel')) e.preventDefault(); }, { passive: false });

  window.__c01 = { save, round, session, get current() { return current; }, showMap, showScene, showTitle, MIC, AU };
  showTitle();
})();
