// c12 ゆらゆら缶タワーの連鎖
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { buildKitchen, CABINET_Z } from './scene.js';
import { Game, STEP, floorY } from './game.js';
import { Sound } from './audio.js';
import { Dust, Glints, Blobs } from './fx.js';
import { ballTexture } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);

async function boot() {
  await RAPIER.init();

  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 20);
  const kitchen = buildKitchen(scene, renderer);
  const sound = new Sound();
  const glints = new Glints(scene);
  const dust = new Dust(scene, kitchen.sun);
  const blobs = new Blobs(scene);

  let shakeKick = 0;
  const game = new Game(RAPIER, scene, sound, {
    makeBlob: () => blobs.make(),
    glint: (p, s, d) => glints.spawn(p, s, d),
    collapse: (c) => {
      dust.stir(c, 1.6);
      shakeKick = 1;
    },
    complete: () => { dust.stir(new THREE.Vector3(0, 0, 0), 0.3); },
  });

  // ボール（ゴムボール）
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.034, 48, 32),
    new THREE.MeshPhysicalMaterial({ map: ballTexture(), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 })
  );
  ball.castShadow = true; ball.receiveShadow = true;
  game.makeBall(ball);

  // ------------------------------------------------------------ カメラ（子どもの目の高さ）
  const camBase = new THREE.Vector3();
  const camTarget = new THREE.Vector3(0, 0.27, 0.02);
  let baseFov = 38, camDrop = 0.1;
  let floorLook = 0;
  const lookAt = new THREE.Vector3();
  // fk: 0=タワーを見る / 1=散らばった床を見る
  function poseCamera(fk, jx = 0, jy = 0) {
    camera.position.copy(camBase);
    camera.position.y -= fk * camDrop;
    camera.position.z -= fk * camDrop * 0.5;
    camera.position.x += jx; camera.position.y += jy;
    lookAt.copy(camTarget); lookAt.y -= fk * 0.12; lookAt.z += fk * 0.16;
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
  }
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    baseFov = aspect < 1 ? 46 : 38;
    camera.fov = baseFov;
    const tanV = Math.tan(THREE.MathUtils.degToRad(baseFov / 2));
    const tanH = tanV * aspect;
    const el = THREE.MathUtils.degToRad(aspect < 1 ? 22 : 17), az = THREE.MathUtils.degToRad(-7);
    const d = Math.max(0.5 / tanV, (game.rowHalf + 0.14) / tanH);
    camTarget.set(0, aspect < 1 ? 0.25 : 0.27, aspect < 1 ? 0.14 : 0.06);
    camBase.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(camTarget);
    camDrop = Math.min(0.14, (camBase.y - camTarget.y) * 0.3);
    camera.updateProjectionMatrix();
    // 床を見るときの視野の端に見えない壁（缶が画面の外へ行かないように）
    poseCamera(1);
    const fl = floorAt(-0.94, -0.9), fr = floorAt(0.94, -0.9);
    const ul = floorAt(-0.94, 0.1), ur = floorAt(0.94, 0.1);
    poseCamera(floorLook);
    const back = (a, b) => {
      const k = (CABINET_Z - a.z) / (b.z - a.z);
      return new THREE.Vector3(a.x + (b.x - a.x) * k, 0, CABINET_Z);
    };
    fl.z = Math.min(fl.z, fr.z); fr.z = fl.z;
    game.setBounds(fl, fr, back(fl, ul), back(fr, ur));
  }
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function floorAt(nx, ny, y = 0) {
    ndc.set(nx, ny);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y > -1e-4) return new THREE.Vector3(o.x + d.x * 10, y, o.z + d.z * 10);
    const t = (y - o.y) / d.y;
    return new THREE.Vector3(o.x + d.x * t, y, o.z + d.z * t);
  }
  layout();
  window.addEventListener('resize', layout);

  // ------------------------------------------------------------ 操作（タップとドラッグだけ）
  const pointers = new Map();
  const toNdc = (x, y) => [(x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1];
  const project = (p) => {
    const v = p.clone().project(camera);
    return [(v.x + 1) / 2 * window.innerWidth, (1 - v.y) / 2 * window.innerHeight];
  };
  const tmp = new THREE.Vector3();

  function pick(x, y) {
    const [nx, ny] = toNdc(x, y);
    ndc.set(nx, ny);
    ray.setFromCamera(ndc, camera);
    const objs = game.cans.map((c) => c.mesh);
    if (game.ball) objs.push(game.ball.mesh);
    const hits = ray.intersectObjects(objs, true);
    let found = null;
    if (hits.length) {
      let o = hits[0].object;
      while (o.parent && !objs.includes(o)) o = o.parent;
      found = o === (game.ball && game.ball.mesh) ? game.ball : game.cans.find((c) => c.mesh === o);
    }
    if (!found) {
      // 少しずれていても拾う
      let best = 70, bc = null;
      for (const c of game.cans) {
        if (c.state === 'flying') continue;
        const [sx, sy] = project(c.center(tmp));
        const dd = Math.hypot(sx - x, sy - y);
        if (dd < best) { best = dd; bc = c; }
      }
      if (game.ball) {
        const [sx, sy] = project(game.ball.pos);
        const dd = Math.hypot(sx - x, sy - y);
        if (dd < best) { best = dd; bc = game.ball; }
      }
      found = bc;
    }
    if (found === game.ball && found) return { kind: 'ball', obj: found };
    if (found && found.state === 'stack') return { kind: 'tower', tw: found.home, can: found };
    if (found && found.state === 'free') return { kind: 'can', obj: found };
    // タワーのまわり
    for (const tw of game.towers) {
      if (!tw.stackCount()) continue;
      const [bx, by] = project(tmp.set(tw.x, 0, tw.z));
      const [tx, ty] = project(tmp.set(tw.x, tw.height(), tw.z));
      if (Math.abs(x - (bx + tx) / 2) < 40 && y < by + 30 && y > ty - 30) return { kind: 'tower', tw };
    }
    return { kind: 'floor' };
  }

  function towerDir(tw, x) {
    const [sx] = project(tmp.set(tw.x, tw.height() * 0.5, tw.z));
    const dx = x - sx;
    if (Math.abs(dx) < 4) return Math.random() < 0.5 ? -1 : 1;
    return dx < 0 ? 1 : -1;
  }

  function tap(p) {
    const h = p.hit;
    if (h.kind === 'tower') {
      game.pushTower(h.tw, towerDir(h.tw, p.x), 1);
    } else if (h.kind === 'can') {
      returnGroup(h.obj);
    } else if (h.kind === 'ball') {
      const st = game.standing();
      const b = game.ball;
      let tgt = null, bd = 1e9;
      for (const tw of st) { const d = Math.hypot(tw.x - b.pos.x, tw.z - b.pos.z); if (d < bd) { bd = d; tgt = tw; } }
      game.kickBall(tgt ? tmp.set(tgt.x - b.pos.x, 0, tgt.z - b.pos.z) : tmp.set(Math.random() - 0.5, 0, -1));
      game.firstTouch = true;
    } else {
      // 床：いちばん近い缶をもどす。散らばっていなければ、近くのタワーをそっと押す
      const fp = floorAt(...toNdc(p.x, p.y));
      let bc = null, bd = 1e9;
      for (const c of game.cans) {
        if (c.state !== 'free') continue;
        const d = Math.hypot(c.pos.x - fp.x, c.pos.z - fp.z);
        if (d < bd) { bd = d; bc = c; }
      }
      if (bc) { returnGroup(bc); return; }
      let bt = null; bd = 1e9;
      for (const tw of game.towers) {
        if (!tw.stackCount()) continue;
        const d = Math.abs(tw.x - fp.x) + Math.abs(tw.z - fp.z) * 0.3;
        if (d < bd) { bd = d; bt = tw; }
      }
      if (bt) game.pushTower(bt, towerDir(bt, p.x), 0.9);
    }
  }

  function returnGroup(c) {
    if (!game.returnCan(c)) return;
    const others = game.cans.filter((o) => o !== c && o.state === 'free' && !o.pendingReturn)
      .map((o) => [o, o.pos.distanceTo(c.pos)]).filter(([, d]) => d < 0.4).sort((a, b) => a[1] - b[1]).slice(0, 2);
    others.forEach(([o], k) => game.returnCan(o, 0.13 * (k + 1)));
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
    game.lastInput = game.time;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
    const p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), mode: 'pending', lastT: performance.now() };
    p.hit = pick(e.clientX, e.clientY);
    pointers.set(e.pointerId, p);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const now = performance.now();
    const px = p.x, py = p.y, pt = p.lastT;
    p.x = e.clientX; p.y = e.clientY; p.lastT = now;
    if (p.mode === 'pending' && Math.hypot(p.x - p.x0, p.y - p.y0) > 12) {
      const h = p.hit;
      if (h.kind === 'can' || h.kind === 'ball') {
        p.mode = 'drag';
        const o = h.obj;
        const y = o.isBall ? o.pos.y : o.center(tmp).y;
        p.planeY = y;
        game.startDrag(o, y);
        game.firstTouch = true;
      } else if (h.kind === 'tower') {
        p.mode = 'tower';
      } else {
        p.mode = 'sweep';
      }
    }
    if (p.mode === 'drag') {
      game.moveDrag(p.hit.obj, floorAt(...toNdc(p.x, p.y), p.planeY));
    } else if (p.mode === 'tower' && !p.pushed) {
      const dx = p.x - p.x0;
      if (Math.abs(dx) > 18) {
        p.pushed = true;
        const sp = Math.abs(dx) / Math.max(30, now - p.t0) ; // px/ms
        game.pushTower(p.hit.tw, Math.sign(dx), THREE.MathUtils.clamp(0.7 + sp * 0.5, 0.7, 1.4));
      }
    } else if (p.mode === 'sweep') {
      // 手でなでるように：ふれた缶は転がり、タワーは押される
      const a = floorAt(...toNdc(px, py)), b = floorAt(...toNdc(p.x, p.y));
      const dt = Math.max(8, now - pt) / 1000;
      const vx = (b.x - a.x) / dt, vz = (b.z - a.z) / dt;
      const sp = Math.min(1.6, Math.hypot(vx, vz));
      if (sp < 0.05) return;
      for (const c of game.cans) {
        if (c.state !== 'free') continue;
        const d = Math.hypot(c.pos.x - b.x, c.pos.z - b.z);
        if (d < 0.09) {
          const k = sp / Math.hypot(vx, vz);
          c.body.applyImpulse({ x: vx * k * c.mass * 0.6, y: 0, z: vz * k * c.mass * 0.6 }, true);
        }
      }
      for (const tw of game.towers) {
        if (!tw.stackCount() || (p.swept && p.swept.has(tw))) continue;
        const d = Math.hypot(tw.x - b.x, tw.z - b.z);
        if (d < 0.07) {
          (p.swept || (p.swept = new Set())).add(tw);
          game.pushTower(tw, Math.sign(vx) || 1, 1);
        }
      }
    }
  });
  const up = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (p.mode === 'pending') tap(p);
    else if (p.mode === 'drag') game.endDrag(p.hit.obj);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // iOS では指をはなしたときでないと音が出せないことがある
  const unlockAgain = () => sound.unlock();
  window.addEventListener('touchend', unlockAgain, { passive: true });
  window.addEventListener('pointerup', unlockAgain, { passive: true });
  window.addEventListener('click', unlockAgain, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (sound.ctx) { if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume(); }
  });

  // ------------------------------------------------------------ ループ
  const cool = new THREE.Color(0xf2f4ff), warm = new THREE.Color(0xffc27a);
  const hemiCool = new THREE.Color(0x9b7b5a), hemiWarm = new THREE.Color(0xc08a52);
  let last = performance.now(), acc = 0, cookieT = 0, t = 0;
  const ctr = new THREE.Vector3();

  function updateBlob(o, r, h) {
    const b = o.blob; if (!b) return;
    const u = o.up;
    const lying = Math.min(1, Math.sqrt(u.x * u.x + u.z * u.z));
    const c = o.isBall ? ctr.copy(o.pos) : o.center(ctr);
    const fy = floorY(c.x, c.z);
    const ymin = o.isBall ? c.y - r - fy : c.y - (Math.abs(u.y) * h / 2 + lying * r) - fy;
    const op = 0.62 * Math.exp(-Math.max(0, ymin) / 0.022);
    if (op < 0.02) { b.visible = false; return; }
    b.visible = true;
    b.position.set(c.x, fy + 0.0008, c.z);
    if (o.isBall) { b.scale.set(r * 2.6, 1, r * 2.6); } else {
      b.rotation.y = Math.atan2(u.x, u.z);
      b.scale.set(2 * r * 1.45, 1, lying * h + 2 * r * 1.35);
    }
    b.material.opacity = op;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    t += dt;
    acc += dt;
    let n = 0;
    if (window.__c12 && window.__c12.paused) acc = 0;
    while (acc >= STEP && n < 8) {
      // もどる予約
      for (const c of game.cans) if (c.pendingReturn && game.time >= c.pendingReturn) { c.pendingReturn = 0; game.returnCan(c); }
      game.step(STEP); acc -= STEP; n++;
    }
    if (n >= 8) acc = 0;

    for (const c of game.cans) {
      c.mesh.position.copy(c.pos);
      c.mesh.quaternion.copy(c.quat);
      updateBlob(c, c.r, c.h);
    }
    if (game.ball && game.ballSpawned) {
      game.ball.mesh.position.copy(game.ball.pos);
      game.ball.mesh.quaternion.copy(game.ball.quat);
      updateBlob(game.ball, game.ball.r, 0);
    }

    // 光と熱量
    const heat = game.heat;
    const cloud = 0.9 + 0.07 * Math.sin(t * 0.07) + 0.05 * Math.sin(t * 0.19 + 1.3);
    const S = kitchen.sun;
    S.color.copy(cool).lerp(warm, Math.min(1, heat * 0.95));
    S.intensity = 4.6 * cloud * (1 + 0.32 * heat);
    kitchen.hemi.groundColor.copy(hemiCool).lerp(hemiWarm, heat);
    kitchen.hemi.intensity = 0.45 + heat * 0.12;
    renderer.toneMappingExposure = 1.0 + 0.08 * heat;
    cookieT += dt;
    if (cookieT > 1 / 12) { cookieT = 0; kitchen.cookie.update(t); }
    kitchen.update(t, heat, game.lastCollapse > game.time - 0.1 ? 1 : 0);
    dust.update(dt, t, heat);
    glints.update(dt);

    // カメラ：ほんの少しの呼吸と、盛り上がりの揺れ
    const sh = Math.max(game.shake, shakeKick) * 0.0045;
    shakeKick *= Math.exp(-dt * 4);
    let nFree = 0;
    for (const c of game.cans) if (c.state === 'free') nFree++;
    const lookDown = game.complete ? 0 : Math.min(1, nFree / (game.cans.length * 0.6));
    floorLook += (lookDown - floorLook) * (1 - Math.exp(-dt * (lookDown > floorLook ? 0.9 : 1.1)));
    const fk = floorLook * floorLook * (3 - 2 * floorLook);
    poseCamera(fk, Math.sin(t * 0.31) * 0.006 + (Math.random() - 0.5) * sh, Math.sin(t * 0.23) * 0.004 + (Math.random() - 0.5) * sh);
    const zoom = game.cascade.on ? (game.cascade.phase === 'climax' ? 0.93 : 0.97) : 1;
    camera.fov += (baseFov * zoom - camera.fov) * (1 - Math.exp(-dt * 1.5));
    camera.updateProjectionMatrix();

    sound.setRoll(game.rollLevel || 0);
    sound.tick(t);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  document.body.classList.add('ready');

  // スクリーンショット用の小さな窓口（画面には何も出さない）
  window.__c12 = {
    game, camera,
    push: (i, dir = 1) => game.pushTower(game.towers[i], dir, 1),
    returnAll: () => game.cans.forEach((c, k) => game.returnCan(c, 0.05 * k + 0.01)),
    advance: (sec) => {
      const n = Math.round(sec / STEP);
      for (let i = 0; i < n; i++) {
        for (const c of game.cans) if (c.pendingReturn && game.time >= c.pendingReturn) { c.pendingReturn = 0; game.returnCan(c); }
        game.step(STEP);
      }
    },
  };
}

boot().catch((e) => { console.error(e); document.body.classList.add('ready'); });
