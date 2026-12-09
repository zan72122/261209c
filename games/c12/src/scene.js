// 台所の床まわり（床・システムキッチンの下戸棚・マット・ふきん・窓からの光）
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { floorTextures, ginghamTexture, matTexture, tileTexture, WindowCookie } from './textures.js';

export const CABINET_Z = -0.40;   // 戸棚の扉の前面
export const MAT = { x0: 0.66, x1: 1.46, z0: -0.37, z1: 0.08, t: 0.006 };

export function buildKitchen(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.36;
  scene.background = new THREE.Color(0xcfc8bb);

  // ---- 床
  const ft = floorTextures();
  const rep = 8 / 1.2;
  for (const t of [ft.map, ft.bump, ft.rough]) t.repeat.set(rep, rep);
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: ft.map, roughnessMap: ft.rough, roughness: 0.62, bumpMap: ft.bump, bumpScale: 0.8,
    clearcoat: 0.55, clearcoatRoughness: 0.16, color: 0xffffff,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.6);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- システムキッチンの下戸棚
  const kitchen = new THREE.Group();
  scene.add(kitchen);
  const doorMat = new THREE.MeshPhysicalMaterial({ color: 0xf2ede4, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.22 });
  const carcass = new THREE.MeshStandardMaterial({ color: 0x24221f, roughness: 0.9 });
  const kickMat = new THREE.MeshStandardMaterial({ color: 0x55524d, roughness: 0.75 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xd4d7db, metalness: 1, roughness: 0.3 });
  const steelBrushed = new THREE.MeshPhysicalMaterial({ color: 0xc8ccd1, metalness: 1, roughness: 0.38 });
  const Z = CABINET_Z;
  const x0 = -3.0, x1 = 3.0, dw = 0.45;
  const back = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.8, 0.6), carcass);
  back.position.set(0, 0.4, Z - 0.02 - 0.3);
  back.receiveShadow = true; kitchen.add(back);
  const kick = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.098, 0.02), kickMat);
  kick.position.set(0, 0.049, Z - 0.055);
  kick.receiveShadow = true; kitchen.add(kick);
  const doorGeo = new THREE.BoxGeometry(dw - 0.004, 0.70, 0.019);
  // 角を少し丸めたように見せる細い面取り
  const handleGeo = new THREE.CylinderGeometry(0.0058, 0.0058, 0.26, 20).rotateZ(Math.PI / 2);
  const postGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.028, 12).rotateX(Math.PI / 2);
  const doors = [];
  for (let x = x0 + dw / 2; x < x1; x += dw) {
    const d = new THREE.Mesh(doorGeo, doorMat);
    d.position.set(x, 0.10 + 0.35, Z - 0.0095);
    d.castShadow = true; d.receiveShadow = true;
    kitchen.add(d); doors.push(d);
    const h = new THREE.Mesh(handleGeo, steel);
    h.position.set(x, 0.745, Z + 0.028);
    h.castShadow = true; h.receiveShadow = true;
    kitchen.add(h);
    for (const s of [-0.1, 0.1]) {
      const p = new THREE.Mesh(postGeo, steel);
      p.position.set(x + s, 0.745, Z + 0.014);
      kitchen.add(p);
    }
  }
  // 天板（ステンレス）
  const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.04, 0.68), steelBrushed);
  top.position.set(0, 0.82, Z + 0.02 - 0.34);
  top.castShadow = true; top.receiveShadow = true;
  kitchen.add(top);
  // 壁のタイル
  const tt = tileTexture(); tt.repeat.set(30, 8);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.25 }));
  wall.position.set(0, 0.84 + 0.8, Z - 0.66);
  wall.receiveShadow = true;
  kitchen.add(wall);

  // ---- キッチンマット
  const mt = matTexture(); mt.repeat.set(1.2, 1);
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(MAT.x1 - MAT.x0, MAT.t, MAT.z1 - MAT.z0),
    new THREE.MeshStandardMaterial({ map: mt, roughness: 1 })
  );
  matMesh.position.set((MAT.x0 + MAT.x1) / 2, MAT.t / 2, (MAT.z0 + MAT.z1) / 2);
  matMesh.receiveShadow = true;
  scene.add(matMesh);

  // ---- 取っ手にかけたふきん（ゆれる）
  const towelX = 0.675 - 0.45 * 0; // 右寄りの扉
  const towelGeo = new THREE.PlaneGeometry(0.2, 0.34, 8, 14);
  const tg = ginghamTexture(); tg.repeat.set(1.4, 2.4);
  const towel = new THREE.Mesh(towelGeo, new THREE.MeshStandardMaterial({ map: tg, roughness: 0.95, side: THREE.DoubleSide }));
  towel.position.set(towelX + 0.0, 0.745 - 0.17 + 0.006, Z + 0.036);
  towel.castShadow = true; towel.receiveShadow = true;
  kitchen.add(towel);
  const towelBase = towelGeo.attributes.position.array.slice();
  // ふきんの折り返し（取っ手の上の丸み）
  const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.2, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2),
    towel.material);
  fold.position.set(towelX, 0.745, Z + 0.028);
  fold.castShadow = true;
  kitchen.add(fold);

  // ---- 光
  const cookie = new WindowCookie();
  const sun = new THREE.SpotLight(0xfff2de, 4.0, 0, 0.25, 0.0, 0);
  sun.position.set(-2.45, 2.05, 1.3);
  sun.target.position.set(0.05, 0.0, -0.05);
  sun.map = cookie.tex;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1.5;
  sun.shadow.camera.far = 5.5;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.015;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xe9eefc, 0x9b7b5a, 0.45);
  scene.add(hemi);
  const fill = new THREE.DirectionalLight(0xfff4e8, 0.32);
  fill.position.set(1.6, 2.6, 2.4);
  scene.add(fill);

  let towelEnergy = 0;
  function update(t, heat, kick) {
    // ふきんがかすかに揺れる
    towelEnergy = Math.max(towelEnergy * 0.985, kick || 0);
    const p = towelGeo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const bx = towelBase[i], by = towelBase[i + 1];
      const k = (0.17 - by) / 0.34; // 0=上 1=下
      const a = (0.004 + towelEnergy * 0.02) * k * k;
      p[i] = bx + Math.sin(t * 1.1 + by * 9) * a * 0.6;
      p[i + 2] = towelBase[i + 2] + (Math.sin(t * 0.9 + bx * 20 + by * 6) * 0.5 + 0.5) * a * 1.2 + k * k * 0.006;
    }
    towelGeo.attributes.position.needsUpdate = true;
    towelGeo.computeVertexNormals();
  }

  return { sun, hemi, fill, cookie, floor, update, doors };
}
