// c07 磁石カーとにょきにょきタウン
import * as THREE from 'three';
import { makeTextures } from './textures.js';
import { FH, MAXH, hash3, BASE, buildColumn, buildArch, buildIronBridge, WALLS, ROOFS, Acc, M, COL } from './geo.js';
import { Sound } from './audio.js';

// ================= 基本 =================
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutBack = (t) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261207);
const R = Math.random;
const key = (x, z) => x + ',' + z;

const SEA_Y = -0.3;
const ROAD_Z = 0.78;      // 道路のまんなか
const BOUNDS = { x0: -12, x1: 12, z0: -15, z1: -1 };
const QS = new URLSearchParams(location.search);
const TIME_SCALE = Number(QS.get('speed') || 1);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: QS.has('shot') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xb8c1c8, 30, 200);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 900);
const TX = makeTextures(renderer, rnd);
const sound = new Sound();

// 金属の映り込み用のかんたんな環境
{
  const pm = new THREE.PMREMGenerator(renderer);
  const es = new THREE.Scene();
  const sk = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.55,0.5,0.42), vec3(0.75,0.85,0.95), smoothstep(-0.2,0.3,h)); c += vec3(1.0,0.95,0.85)*pow(max(dot(normalize(vP), normalize(vec3(0.4,0.8,0.5))),0.0),40.0)*3.0; gl_FragColor = vec4(c,1.0); }',
  }));
  es.add(sk);
  scene.environment = pm.fromScene(es, 0.04).texture;
  pm.dispose();
}

// ================= 光 =================
const hemi = new THREE.HemisphereLight(0xc9cfd4, 0x6f6550, 1.4);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ================= 空 =================
const NOISE_GLSL = `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x), mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x), u.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
`;
const skyU = {
  uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 0.9, 0.8) },
  uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
  uCloud: { value: 1 }, uGloom: { value: 1 }, uTime: { value: 0 }, uNight: { value: 0 }, uWarm: { value: 0 },
};
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: NOISE_GLSL + `
uniform vec3 uTop, uHorizon, uSunDir, uSunColor, uMoonDir;
uniform float uCloud, uGloom, uTime, uNight, uWarm;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.5, h));
  float sd = max(dot(d, uSunDir), 0.0);
  float vis = 1.0 - uGloom*0.92;
  col += uSunColor * (pow(sd, 900.0)*8.0 + pow(sd, 14.0)*0.35*(0.4+uWarm)) * vis * step(-0.05, uSunDir.y);
  float md = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.9,0.92,1.0) * (smoothstep(0.9993, 0.9996, md)*1.6 + pow(md, 60.0)*0.15) * uNight;
  float c = 0.0;
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.15) * 1.3 + vec2(uTime*0.012, uTime*0.004);
    float n = fbm(uv);
    float cov = mix(0.42, 0.98, uCloud);
    c = smoothstep(1.0 - cov, 1.0 - cov + 0.32, n) * smoothstep(0.0, 0.1, h);
    vec3 cc = mix(vec3(1.0,0.99,0.97), vec3(0.66,0.69,0.73), uGloom);
    cc *= mix(0.8, 1.04, smoothstep(0.35, 0.85, n));
    cc = mix(cc, cc*vec3(1.0,0.72,0.55)+vec3(0.15,0.05,0.0), uWarm);
    cc = mix(cc, vec3(0.16,0.19,0.3), uNight*0.85);
    col = mix(col, cc, c*0.94);
    vec2 sp = d.xz/(h+0.25)*90.0;
    float s = step(0.9965, hash(floor(sp)));
    s *= 0.6 + 0.4*sin(uTime*2.0 + hash(floor(sp)+3.1)*40.0);
    col += vec3(s) * uNight * smoothstep(0.03, 0.25, h) * (1.0-c);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
}));
sky.renderOrder = 1000;
scene.add(sky);

// ================= 海 =================
const MASK = { x0: -48, z0: -56, w: 96, h: 96, n: 192 };
const maskData = new Uint8Array(MASK.n * MASK.n * 4);
const maskTex = new THREE.DataTexture(maskData, MASK.n, MASK.n, THREE.RGBAFormat);
maskTex.magFilter = THREE.LinearFilter; maskTex.minFilter = THREE.LinearFilter;
maskTex.needsUpdate = true;
const seaU = {
  uTime: { value: 0 }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() },
  uSky: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() },
  uFogColor: { value: new THREE.Color() }, uFogNear: { value: 30 }, uFogFar: { value: 200 },
  uGloom: { value: 1 }, uMask: { value: maskTex }, uMaskRect: { value: new THREE.Vector4(MASK.x0, MASK.z0, MASK.w, MASK.h) },
  uRain: { value: 1 }, uNight: { value: 0 },
};
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200, 160, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: seaU,
  vertexShader: `
uniform float uTime; varying vec3 vW;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float fall = 1.0 - smoothstep(60.0, 160.0, length(wp.xz));
  wp.y += (sin(wp.x*0.8 + uTime*1.1)*0.03 + sin(wp.z*1.1 - uTime*0.9)*0.025 + sin((wp.x+wp.z)*1.9 + uTime*1.7)*0.01) * fall;
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
  fragmentShader: NOISE_GLSL + `
uniform float uTime, uGloom, uFogNear, uFogFar, uRain, uNight;
uniform vec3 uDeep, uShallow, uSky, uSunDir, uSunColor, uFogColor;
uniform sampler2D uMask; uniform vec4 uMaskRect;
varying vec3 vW;
vec2 wv(vec2 p, vec2 d, float f, float s, float a){ return d * f * a * cos(dot(d,p)*f + uTime*s); }
void main(){
  vec2 p = vW.xz;
  vec2 g = vec2(0.0);
  g += wv(p, normalize(vec2(1.0,0.35)), 0.8, 1.1, 0.06);
  g += wv(p, normalize(vec2(-0.3,1.0)), 1.15, -0.9, 0.05);
  g += wv(p, normalize(vec2(0.7,0.7)), 2.3, 1.9, 0.025);
  g += wv(p, normalize(vec2(-0.8,0.45)), 4.1, 2.6, 0.012);
  float e = 0.05;
  vec2 q = p*2.2 + vec2(uTime*0.25, -uTime*0.18);
  float n0 = noise(q), nx = noise(q+vec2(e,0.0)), nz = noise(q+vec2(0.0,e));
  g += vec2(nx-n0, nz-n0)/e * 0.035;
  vec2 q2 = p*6.0 + vec2(-uTime*0.4, uTime*0.3);
  float m0 = noise(q2), mx = noise(q2+vec2(e,0.0)), mz = noise(q2+vec2(0.0,e));
  g += vec2(mx-m0, mz-m0)/e * (0.012 + 0.02*uRain);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.04 + 0.96*pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec2 muv = (p - uMaskRect.xy) / uMaskRect.zw;
  float land = texture2D(uMask, muv).r;
  vec3 water = mix(uDeep, uShallow, smoothstep(0.02, 0.5, land));
  vec3 col = mix(water, uSky, clamp(fres*1.1, 0.0, 1.0));
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(n, H), 0.0), 320.0) * 5.0 + pow(max(dot(n, H), 0.0), 40.0) * 0.12;
  col += uSunColor * spec * (1.0 - uGloom*0.85) * step(0.0, uSunDir.y);
  float fn = noise(p*2.6 + vec2(uTime*0.2, uTime*0.13));
  float band = smoothstep(0.3, 0.52, land) * (1.0 - smoothstep(0.62, 0.8, land));
  float foam = band * smoothstep(0.35, 0.7, fn + 0.25*sin(uTime*1.4 - land*14.0));
  col = mix(col, vec3(0.92,0.95,0.96)*mix(1.0,0.7,uGloom)*mix(1.0,0.32,uNight), foam*0.75);
  float dist = length(cameraPosition - vW);
  col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
}));
sea.position.y = SEA_Y;
scene.add(sea);

// ================= 世界のデータ =================
const cells = new Map();     // 陸のマス
let colorIdx = 0;
function H(x, z) { const c = cells.get(key(x, z)); return c ? c.h : 0; }
function isLand(x, z) { return cells.has(key(x, z)); }

const world = new THREE.Group(); scene.add(world);
const buildingsRoot = new THREE.Group(); world.add(buildingsRoot);

// 材質
function worldUV(mat, scale) {
  mat.customProgramCacheKey = () => 'wuv' + scale;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    #ifdef USE_INSTANCING
      vMapUv = (modelMatrix * instanceMatrix * vec4(position,1.0)).xz * ${scale.toFixed(3)};
    #else
      vMapUv = (modelMatrix * vec4(position,1.0)).xz * ${scale.toFixed(3)};
    #endif`);
  };
  return mat;
}
const MAT = {
  wall: new THREE.MeshStandardMaterial({ map: TX.plaster, vertexColors: true, roughness: 0.92 }),
  roof: new THREE.MeshStandardMaterial({ map: TX.roof, vertexColors: true, roughness: 0.72, metalness: 0.05 }),
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x2b3f52, roughness: 0.08, metalness: 0.2, emissive: 0xffc777, emissiveIntensity: 0.3, vertexColors: true }),
  sheet: new THREE.MeshStandardMaterial({ map: TX.sheet, roughness: 0.55, metalness: 0.35 }),
  dirt: worldUV(new THREE.MeshStandardMaterial({ map: TX.dirt, roughness: 0.97 }), 0.22),
  grass: worldUV(new THREE.MeshStandardMaterial({ map: TX.grass, roughness: 0.95 }), 0.25),
  pave: worldUV(new THREE.MeshStandardMaterial({ map: TX.pave, roughness: 0.85 }), 0.5),
  concrete: new THREE.MeshStandardMaterial({ map: TX.concrete, roughness: 0.9 }),
  asphalt: worldUV(new THREE.MeshStandardMaterial({ map: TX.asphalt, roughness: 0.9 }), 0.3),
  seawall: new THREE.MeshStandardMaterial({ map: TX.seawall, roughness: 0.9 }),
  puddle: new THREE.MeshStandardMaterial({ color: 0x8f9aa2, roughness: 0.06, metalness: 0.75, transparent: true, opacity: 0.85 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.7 }),
};
// 窓：頂点カラーの赤 = 夜に灯るかどうか
MAT.glass.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <color_fragment>', '')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.r;');
};

// ================= 陸のマス（インスタンス） =================
const CAP = 640;
const landGeo = new THREE.BoxGeometry(1, 1.6, 1).translate(0, -0.8, 0);
const landMesh = new THREE.InstancedMesh(landGeo, [MAT.sheet, MAT.sheet, MAT.dirt, MAT.sheet, MAT.sheet, MAT.sheet], CAP);
landMesh.count = 0; landMesh.receiveShadow = true; landMesh.castShadow = true;
landMesh.frustumCulled = false;
world.add(landMesh);
const grassMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 1), MAT.grass, CAP);
grassMesh.count = 0; grassMesh.receiveShadow = true; grassMesh.frustumCulled = false; world.add(grassMesh);
const paveMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.026, 1), MAT.pave, CAP);
paveMesh.count = 0; paveMesh.receiveShadow = true; paveMesh.frustumCulled = false; world.add(paveMesh);
const copeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.07, 0.1), MAT.concrete, CAP * 4);
copeMesh.count = 0; copeMesh.receiveShadow = true; copeMesh.castShadow = true; copeMesh.frustumCulled = false; world.add(copeMesh);
const puddleMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2), MAT.puddle, CAP);
puddleMesh.count = 0; puddleMesh.frustumCulled = false; world.add(puddleMesh);
const flowerMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ roughness: 0.7 }), 3000);
flowerMesh.count = 0; flowerMesh.frustumCulled = false; world.add(flowerMesh);
const weedMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.12, 5).translate(0, 0.06, 0), new THREE.MeshStandardMaterial({ color: 0x6d7f3a, roughness: 0.9 }), 1500);
weedMesh.count = 0; weedMesh.frustumCulled = false; weedMesh.castShadow = true; world.add(weedMesh);

const _o = new THREE.Object3D();
const FLOWER_COLS = ['#e94b5a', '#f7d046', '#ffffff', '#f08cc0', '#a77de0', '#ff9a3c'].map((s) => new THREE.Color(s));

// 1マスぶんのデータ
function makeCell(x, z, born) {
  const c = {
    x, z, h: 0, k: key(x, z), born, rise: born < 0 ? 1 : 0,
    wallColor: WALLS[(colorIdx++) % WALLS.length], roofColor: ROOFS[0],
    group: null, meshes: [], pop: { s: 1, v: 0 }, gType: 'dirt', gT: 0, gStart: -1,
    smoke: [], laundry: [], tree: null, lamp: null, puddle: hash3(x, z, 21) < 0.26,
    flowers: hash3(x, z, 22) < 0.55,
  };
  return c;
}

// ================= 家 =================
const smokeEmitters = [];
const laundryMeshes = [];
const clothGeo = new THREE.PlaneGeometry(0.13, 0.16).translate(0, -0.08, 0);
const clothMats = COL.cloth.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide }));

function roofComponentColor(c) {
  // 同じ高さでつながっている屋根は同じ色に
  const seen = new Set([c.k]);
  const q = [c];
  let minK = null, mx = 1e9, mz = 1e9;
  while (q.length) {
    const a = q.pop();
    if (a.x < mx || (a.x === mx && a.z < mz)) { mx = a.x; mz = a.z; minK = a; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const b = cells.get(key(a.x + dx, a.z + dz));
      if (b && b.h === c.h && !seen.has(b.k)) { seen.add(b.k); q.push(b); }
    }
    if (seen.size > 80) break;
  }
  return ROOFS[Math.floor(hash3(mx, mz, 5) * ROOFS.length)];
}

function disposeColumn(c) {
  if (!c.group) return;
  for (const m of c.meshes) { if (!m.userData.shared) m.geometry.dispose(); c.group.remove(m); }
  c.meshes = [];
  for (const e of c.smoke) { const i = smokeEmitters.indexOf(e); if (i >= 0) smokeEmitters.splice(i, 1); }
  c.smoke = [];
  for (const l of c.laundry) { const i = laundryMeshes.indexOf(l); if (i >= 0) laundryMeshes.splice(i, 1); }
  c.laundry = [];
}

function rebuildColumn(c) {
  unmerge(c);
  c.lastChange = now;
  disposeColumn(c);
  if (c.h <= 0) return null;
  if (!c.group) {
    c.group = new THREE.Group();
    c.group.position.set(c.x, 0, c.z);
    c.group.userData.cell = c;
    buildingsRoot.add(c.group);
  }
  c.roofColor = roofComponentColor(c);
  const out = buildColumn(c, H);
  for (const [k, mat] of [['wall', MAT.wall], ['roof', MAT.roof], ['glass', MAT.glass]]) {
    const g = out.A[k].geometry();
    if (!g) continue;
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = k !== 'glass';
    mesh.receiveShadow = true;
    mesh.userData.cell = c;
    mesh.userData.part = k;
    c.group.add(mesh);
    c.meshes.push(mesh);
  }
  for (const p of out.smoke) {
    const e = { c, local: p, t: R() * 2 };
    c.smoke.push(e); smokeEmitters.push(e);
  }
  for (const L of out.laundry) {
    for (let i = 0; i < L.n; i++) {
      const m = new THREE.Mesh(clothGeo, clothMats[Math.abs(L.seed + i * 7) % clothMats.length]);
      m.position.set(-0.2 + i * 0.2, L.y, 0);
      m.castShadow = true;
      m.userData.phase = R() * 6;
      m.userData.shared = true;
      c.group.add(m); c.meshes.push(m);
      c.laundry.push(m); laundryMeshes.push(m);
    }
  }
  const prevType = c.roofType;
  c.roofType = out.roofType;
  return prevType !== undefined && prevType !== out.roofType;
}

function popCell(c, from, kick = 0) {
  unmerge(c);
  c.lastChange = now;
  c.pop.s = from; c.pop.v = kick;
}

// ================= 落ちついた家はまとめて描く（描画の回数をへらす） =================
const CH = 4;
const chunks = new Map();
const chunkKey = (c) => Math.floor(c.x / CH) + ':' + Math.floor(c.z / CH);
function getChunk(k) {
  let ch = chunks.get(k);
  if (!ch) { ch = { members: new Set(), meshes: [], dirty: false }; chunks.set(k, ch); }
  return ch;
}
function unmerge(c) {
  if (!c.merged) return;
  c.merged = false;
  for (const m of c.meshes) if (m.userData.part) m.layers.set(0);
  const ch = getChunk(chunkKey(c));
  ch.members.delete(c);
  ch.dirty = true;
}
function tryMerge(c) {
  if (c.merged || !c.group || c.h <= 0) return;
  if (now - (c.lastChange || 0) < 1.5) return;
  if (Math.abs(c.pop.s - 1) > 0.002 || Math.abs(c.pop.v) > 0.02) return;
  c.pop.s = 1; c.pop.v = 0; c.group.scale.set(1, 1, 1);
  c.merged = true;
  for (const m of c.meshes) if (m.userData.part) m.layers.set(1);
  const ch = getChunk(chunkKey(c));
  ch.members.add(c);
  ch.dirty = true;
}
const noRay = () => {};
function rebuildChunk(ch) {
  ch.dirty = false;
  for (const m of ch.meshes) { buildingsRoot.remove(m); m.geometry.dispose(); }
  ch.meshes = [];
  if (!ch.members.size) return;
  for (const [k, mat] of [['wall', MAT.wall], ['roof', MAT.roof], ['glass', MAT.glass]]) {
    const parts = [];
    let n = 0;
    for (const c of ch.members) {
      const m = c.meshes.find((mm) => mm.userData.part === k);
      if (m) { parts.push([c, m.geometry]); n += m.geometry.attributes.position.count; }
    }
    if (!n) continue;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3);
    let o = 0;
    for (const [c, g] of parts) {
      const cnt = g.attributes.position.count;
      const gp = g.attributes.position.array;
      for (let i = 0; i < cnt; i++) {
        P[(o + i) * 3] = gp[i * 3] + c.x; P[(o + i) * 3 + 1] = gp[i * 3 + 1]; P[(o + i) * 3 + 2] = gp[i * 3 + 2] + c.z;
      }
      N.set(g.attributes.normal.array, o * 3);
      U.set(g.attributes.uv.array, o * 2);
      C.set(g.attributes.color.array, o * 3);
      o += cnt;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = k !== 'glass'; mesh.receiveShadow = true;
    mesh.raycast = noRay;
    buildingsRoot.add(mesh);
    ch.meshes.push(mesh);
  }
}
function updateChunks() {
  for (const c of cells.values()) if (!c.merged && c.group && c.h > 0) tryMerge(c);
  for (const ch of chunks.values()) if (ch.dirty) rebuildChunk(ch);
}

// ================= 橋 =================
const bridges = new Map();
function refreshBridges(withFx) {
  const want = new Map();
  for (const c of cells.values()) {
    if (c.h !== 0) continue;
    const { x, z } = c;
    if (H(x - 1, z) >= 2 && H(x + 1, z) >= 2) want.set('a' + c.k, { type: 'arch', axis: 'x', x, z, a: cells.get(key(x - 1, z)) });
    else if (H(x, z - 1) >= 2 && H(x, z + 1) >= 2) want.set('a' + c.k, { type: 'arch', axis: 'z', x, z, a: cells.get(key(x, z - 1)) });
  }
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x++) {
    for (let z = BOUNDS.z0; z <= BOUNDS.z1; z++) {
      if (isLand(x, z)) continue;
      const lx = isLand(x - 1, z) && isLand(x + 1, z), lz = isLand(x, z - 1) && (isLand(x, z + 1) || z + 1 > BOUNDS.z1);
      if (lx) want.set('i' + key(x, z), { type: 'iron', axis: 'x', x, z });
      else if (lz) want.set('i' + key(x, z), { type: 'iron', axis: 'z', x, z });
    }
  }
  let added = 0;
  for (const [k, b] of bridges) {
    const w = want.get(k);
    if (!w || w.axis !== b.axis || (w.type === 'arch' && w.a && w.a.wallColor !== b.wallColor)) {
      b.dying = true;
      bridges.delete(k);
      dyingBridges.push(b);
    }
  }
  for (const [k, w] of want) {
    if (bridges.has(k)) continue;
    const A = w.type === 'arch' ? buildArch(w.axis, w.a.wallColor, w.a.roofColor || ROOFS[0], w.x * 17 + w.z) : buildIronBridge(w.axis);
    const g = new THREE.Group();
    g.position.set(w.x, 0, w.z);
    for (const [kk, mat] of [['wall', MAT.wall], ['roof', MAT.roof], ['glass', MAT.glass]]) {
      const geo = A[kk].geometry();
      if (!geo) continue;
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = kk !== 'glass'; m.receiveShadow = true;
      m.userData.bridge = w;
      g.add(m);
    }
    g.userData.bridge = w;
    buildingsRoot.add(g);
    const b = { group: g, axis: w.axis, type: w.type, wallColor: w.a ? w.a.wallColor : null, s: 0, v: 0, dying: false };
    bridges.set(k, b);
    if (withFx) {
      b.s = 0.01;
      added++;
      sparkleAt(new THREE.Vector3(w.x, w.type === 'arch' ? FH * 1.6 : 0.3, w.z), 10);
    } else b.s = 1;
  }
  if (added && withFx) sound.bridge();
}
const dyingBridges = [];

// ================= 地面の飾り =================
const treeGeo = (() => {
  const a = new Acc();
  a.add(BASE.cyl8, M(0, 0.18, 0, 0.07, 0.36, 0.07), new THREE.Color('#6b4a32'));
  a.add(BASE.ico1, M(0, 0.48, 0, 0.5, 0.42, 0.5), new THREE.Color('#4c8a3c'));
  a.add(BASE.ico1, M(0.1, 0.66, 0.05, 0.36, 0.32, 0.36), new THREE.Color('#5c9b45'));
  a.add(BASE.ico1, M(-0.1, 0.6, -0.08, 0.3, 0.28, 0.3), new THREE.Color('#437d36'));
  return a.geometry();
})();
const lampGeo = (() => {
  const a = new Acc();
  a.add(BASE.cyl8, M(0, 0.35, 0, 0.035, 0.7, 0.035), new THREE.Color('#2e3b36'));
  a.add(BASE.cyl8, M(0, 0.03, 0, 0.08, 0.06, 0.08), new THREE.Color('#2e3b36'));
  a.add(BASE.box, M(0, 0.82, 0, 0.11, 0.02, 0.11), new THREE.Color('#2e3b36'));
  return a.geometry();
})();
const lampGlobeGeo = new THREE.SphereGeometry(0.055, 12, 8).translate(0, 0.76, 0);
const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const lampGlobeMat = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffd28a, emissiveIntensity: 0.2, roughness: 0.3 });
const glowMat = new THREE.SpriteMaterial({ map: TX.dot, color: 0xffcf7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
const lamps = [];
const trees = [];

const bloom = { state: 'before', t0: 0, origin: new THREE.Vector3() };

function groundTypeFor(c) {
  if (bloom.state === 'before') return 'dirt';
  if (c.h > 0) return 'pave';
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (H(c.x + dx, c.z + dz) > 0) return 'pave';
  return 'grass';
}
function refreshGround() {
  for (const c of cells.values()) {
    const t = groundTypeFor(c);
    if (t !== c.gType) {
      c.gType = t;
      c.gT = 0;
      if (c.gStart < 0 || bloom.state === 'after') c.gStart = Math.max(c.gStart, now);
    }
    // 木
    const wantTree = t === 'grass' && hash3(c.x, c.z, 30) < 0.24;
    if (wantTree && !c.tree) {
      const m = new THREE.Mesh(treeGeo, treeMat);
      const s = 0.75 + hash3(c.x, c.z, 31) * 0.5;
      m.position.set(c.x + (hash3(c.x, c.z, 32) - 0.5) * 0.4, 0.02, c.z + (hash3(c.x, c.z, 33) - 0.5) * 0.4);
      m.rotation.y = hash3(c.x, c.z, 34) * 6;
      m.castShadow = true; m.receiveShadow = true;
      m.userData = { s: 0, target: s, cell: c, delay: 0 };
      m.scale.setScalar(0.001);
      world.add(m); trees.push(m); c.tree = m;
    } else if (!wantTree && c.tree) {
      c.tree.userData.target = 0; c.tree.userData.dying = true; c.tree = null;
    }
    const wantLamp = t === 'pave' && c.h === 0 && hash3(c.x, c.z, 40) < 0.3;
    if (wantLamp && !c.lamp) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(lampGeo, treeMat); post.castShadow = true;
      const globe = new THREE.Mesh(lampGlobeGeo, lampGlobeMat);
      const glow = new THREE.Sprite(glowMat); glow.position.y = 0.76; glow.scale.setScalar(0.7);
      g.add(post, globe, glow);
      g.position.set(c.x + 0.36, 0.02, c.z + 0.36);
      g.userData = { s: 0, target: 1, cell: c };
      g.scale.setScalar(0.001);
      world.add(g); lamps.push(g); c.lamp = g;
    } else if (!wantLamp && c.lamp) {
      c.lamp.userData.target = 0; c.lamp.userData.dying = true; c.lamp = null;
    }
  }
  refreshFlowers();
}
function refreshFlowers() {
  let n = 0, w = 0;
  for (const c of cells.values()) {
    if (c.gType === 'dirt' && hash3(c.x, c.z, 80) < 0.5) {
      for (let i = 0; i < 3; i++) {
        if (w >= 1500) break;
        _o.position.set(c.x + (hash3(c.x, c.z, 81 + i) - 0.5) * 0.9, 0, c.z + (hash3(c.x, c.z, 91 + i) - 0.5) * 0.9);
        _o.scale.set(1, 0.6 + hash3(c.x, c.z, 95 + i), 1);
        _o.rotation.set((hash3(c.x, c.z, 97 + i) - 0.5) * 0.5, 0, (hash3(c.x, c.z, 99 + i) - 0.5) * 0.5);
        _o.updateMatrix();
        weedMesh.setMatrixAt(w++, _o.matrix);
      }
    }
  }
  void n;
  weedMesh.count = w;
  weedMesh.instanceMatrix.needsUpdate = true;
}

// 陸の縁（コンクリートのふち石）と海のマスク
function refreshEdges() {
  let n = 0;
  const solid = (x, z) => { const c = cells.get(key(x, z)); return c && c.rise >= 1; };
  for (const c of cells.values()) {
    if (c.rise < 1) continue;
    for (const [dx, dz, ry] of [[1, 0, Math.PI / 2], [-1, 0, Math.PI / 2], [0, -1, 0], [0, 1, 0]]) {
      if (solid(c.x + dx, c.z + dz)) continue;
      if (dz === 1 && c.z + 1 > BOUNDS.z1) continue;
      _o.position.set(c.x + dx * 0.45, 0.035, c.z + dz * 0.45);
      _o.rotation.set(0, ry, 0);
      _o.scale.set(1.0, 1, 1);
      _o.updateMatrix();
      copeMesh.setMatrixAt(n++, _o.matrix);
    }
  }
  copeMesh.count = n;
  copeMesh.instanceMatrix.needsUpdate = true;
  // 海のマスク
  const N = MASK.n, img = new Float32Array(N * N);
  const s = N / MASK.w;
  for (let j = 0; j < N; j++) {
    const wz = MASK.z0 + (j + 0.5) / s;
    for (let i = 0; i < N; i++) {
      const wx = MASK.x0 + (i + 0.5) / s;
      let v = 0;
      if (wz > -0.5) v = 1;
      else if (isLand(Math.round(wx), Math.round(wz))) v = 1;
      else if (breakwaterHit(wx, wz)) v = 1;
      img[j * N + i] = v;
    }
  }
  const tmp = new Float32Array(N * N);
  const blur = (src, dst, r, horiz) => {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let sum = 0, cnt = 0;
      for (let k = -r; k <= r; k++) {
        const ii = horiz ? i + k : i, jj = horiz ? j : j + k;
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
        sum += src[jj * N + ii]; cnt++;
      }
      dst[j * N + i] = sum / cnt;
    }
  };
  for (let it = 0; it < 2; it++) { blur(img, tmp, 3, true); blur(tmp, img, 3, false); }
  for (let i = 0; i < N * N; i++) {
    const v = Math.round(clamp(img[i], 0, 1) * 255);
    maskData[i * 4] = v; maskData[i * 4 + 1] = v; maskData[i * 4 + 2] = v; maskData[i * 4 + 3] = 255;
  }
  maskTex.needsUpdate = true;
}
function breakwaterHit(x, z) {
  return (x > -27 && x < -15.5 && Math.abs(z + 19) < 0.7) || (Math.hypot(x + 15.5, z + 19) < 1.1);
}

// ================= 陸を足す・家を建てる =================
let landDirty = true;
function addLand(x, z, delay = 0) {
  if (isLand(x, z)) return null;
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return null;
  const c = makeCell(x, z, now + delay);
  cells.set(c.k, c);
  if (bloom.state !== 'before') { c.gType = 'none'; c.gStart = now + delay + 0.4; }
  landDirty = true;
  return c;
}

function neighborsOf(c, diag = true) {
  const out = [];
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    if (!dx && !dz) continue;
    if (!diag && dx && dz) continue;
    const b = cells.get(key(c.x + dx, c.z + dz));
    if (b) out.push(b);
  }
  return out;
}

let houseCount = 0;
function raise(c, withFx = true) {
  if (c.h >= MAXH) return false;
  const before = new Map();
  const around = [c, ...neighborsOf(c)];
  // 同じ高さの屋根仲間（色をそろえるため）も作り直す
  for (const b of around) before.set(b.k, b.roofType);
  c.h++;
  if (c.h === 1) { houseCount++; c.wallColor = pickWallColor(c); }
  const touch = new Set(around);
  for (const b of around) if (b.h > 0) collectComponent(b, touch);
  collectComponent(c, touch);
  let morphed = 0;
  for (const b of touch) {
    if (b.h <= 0) continue;
    const changed = rebuildColumn(b);
    if (b !== c && changed && withFx) { popCell(b, 0.9, 0); morphed++; sparkleAt(new THREE.Vector3(b.x, b.h * FH + 0.3, b.z), 5); }
  }
  if (withFx) {
    if (c.h === 1) popCell(c, 0.02, 0);
    else popCell(c, (c.h - 1) / c.h, 0);
    sound.grow(c.h - 1);
    if (morphed) setTimeout(() => sound.morph(), 140);
  }
  refreshBridges(withFx);
  refreshGround();
  return true;
}
let wallPick = 0;
function pickWallColor(c) {
  const used = new Set();
  for (const b of neighborsOf(c, false)) if (b.h > 0) used.add(b.wallColor);
  for (let i = 0; i < WALLS.length; i++) {
    const col = WALLS[(wallPick + i * 3) % WALLS.length];
    if (!used.has(col)) { wallPick = (wallPick + i * 3 + 7) % WALLS.length; return col; }
  }
  return WALLS[(wallPick++) % WALLS.length];
}
function collectComponent(c, set) {
  const q = [c]; const seen = new Set([c.k]);
  while (q.length && seen.size < 60) {
    const a = q.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const b = cells.get(key(a.x + dx, a.z + dz));
      if (b && b.h === c.h && b.h > 0 && !seen.has(b.k)) { seen.add(b.k); q.push(b); set.add(b); }
    }
  }
}

// 町がいっぱいになったら、まわりの海をうめたてて広げる
function maybeExpand() {
  let land = 0, built = 0;
  for (const c of cells.values()) { land++; if (c.h > 0) built++; }
  if (built / land < 0.55) return;
  const cand = new Set();
  for (const c of cells.values()) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const x = c.x + dx, z = c.z + dz;
      if (!isLand(x, z) && x >= BOUNDS.x0 && x <= BOUNDS.x1 && z >= BOUNDS.z0 && z <= BOUNDS.z1) cand.add(key(x, z));
    }
  }
  if (!cand.size) return;
  const list = [...cand].map((k) => k.split(',').map(Number));
  const cx = car.pos.x;
  list.sort((a, b) => Math.abs(a[0] - cx) + Math.abs(a[1]) - (Math.abs(b[0] - cx) + Math.abs(b[1])));
  list.forEach(([x, z], i) => addLand(x, z, 0.4 + i * 0.05));
  sound.honk();
  setTimeout(() => sound.splash(0.8), 450);
}

// ================= 磁石カー =================
const car = {
  root: new THREE.Group(), body: new THREE.Group(), boom: new THREE.Group(), magnet: new THREE.Group(),
  pos: new THREE.Vector3(-4, 0, ROAD_Z - 0.28), heading: 0, dir: 1, speed: 0, turn: null, targetX: null, hold: 0,
  wheels: [], dist: 0, pend: { a: 0, v: 0, b: 0, w: 0 }, lastVel: 0, slots: [], boomYaw: 0, boomT: 0, boomHold: 0,
  bounce: 0, honkT: 0, headMat: null,
};
const STEEL = new THREE.MeshStandardMaterial({ color: 0xa3abb3, metalness: 0.85, roughness: 0.32 });
const RUST = new THREE.MeshStandardMaterial({ color: 0x8a5634, metalness: 0.45, roughness: 0.8 });
const REDP = new THREE.MeshStandardMaterial({ color: 0xc23b30, metalness: 0.35, roughness: 0.45 });
const BLUEP = new THREE.MeshStandardMaterial({ color: 0x3b6fb3, metalness: 0.35, roughness: 0.45 });
const PART_MATS = [STEEL, STEEL, RUST, REDP, BLUEP];
const PART_GEOS = (() => {
  const nut = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 6);
  const bolt = (() => { const a = new Acc(); a.add(BASE.cyl8, M(0, 0, 0, 0.035, 0.13, 0.035), COL.white); a.add(BASE.cyl6, M(0, 0.07, 0, 0.085, 0.035, 0.085), COL.white); return a.geometry(); })();
  const beam = (() => { const a = new Acc(); a.add(BASE.box, M(0, 0.04, 0, 0.2, 0.014, 0.07), COL.white); a.add(BASE.box, M(0, -0.04, 0, 0.2, 0.014, 0.07), COL.white); a.add(BASE.box, M(0, 0, 0, 0.2, 0.08, 0.014), COL.white); return a.geometry(); })();
  const pipe = new THREE.CylinderGeometry(0.035, 0.035, 0.18, 12, 1, true);
  const plate = new THREE.BoxGeometry(0.15, 0.016, 0.1);
  const gear = (() => { const a = new Acc(); a.add(BASE.cyl12, M(0, 0, 0, 0.12, 0.03, 0.12), COL.white); for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; a.add(BASE.box, M(Math.cos(an) * 0.065, 0, Math.sin(an) * 0.065, 0.03, 0.03, 0.025, 0, -an, 0), COL.white); } return a.geometry(); })();
  return [nut, bolt, beam, pipe, plate, gear];
})();
function makePart(i = Math.floor(R() * PART_GEOS.length)) {
  const m = new THREE.Mesh(PART_GEOS[i], PART_MATS[Math.floor(R() * PART_MATS.length)]);
  m.castShadow = true;
  return m;
}
const sheetPileGeo = (() => {
  const a = new Acc();
  for (let i = 0; i < 4; i++) a.add(BASE.box, M(-0.15 + i * 0.1, 0, (i % 2) * 0.03, 0.1, 0.32, 0.012, 0, (i % 2 ? 1 : -1) * 0.5, 0), COL.white);
  return a.geometry();
})();

function buildCar() {
  const C = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45, metalness: 0.1, ...o });
  const yellow = C(0xf2b417, { roughness: 0.35 }), dark = C(0x2b2e33, { roughness: 0.7 }), glass = C(0x1c2a38, { roughness: 0.05, metalness: 0.4 });
  const grey = C(0x9aa1a8, { metalness: 0.6, roughness: 0.4 }), black = C(0x161616, { roughness: 0.9 }), chrome = C(0xdddddd, { metalness: 0.95, roughness: 0.2 });
  const add = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const b = car.body;
  // 車体（前が +x）
  add(b, new THREE.BoxGeometry(0.98, 0.08, 0.44), dark, 0, 0.14, 0);
  const cab = add(b, new THREE.BoxGeometry(0.32, 0.3, 0.46), yellow, 0.3, 0.33, 0);
  void cab;
  add(b, new THREE.BoxGeometry(0.06, 0.1, 0.46), yellow, 0.47, 0.24, 0);
  add(b, new THREE.BoxGeometry(0.02, 0.15, 0.38), glass, 0.465, 0.38, 0);
  add(b, new THREE.BoxGeometry(0.18, 0.13, 0.005), glass, 0.3, 0.39, 0.232);
  add(b, new THREE.BoxGeometry(0.18, 0.13, 0.005), glass, 0.3, 0.39, -0.232);
  add(b, new THREE.BoxGeometry(0.34, 0.03, 0.48), yellow, 0.3, 0.49, 0);
  // ライト
  car.headMat = C(0xfff6d8, { emissive: 0xfff0c0, emissiveIntensity: 0.4 });
  add(b, new THREE.BoxGeometry(0.02, 0.05, 0.07), car.headMat, 0.5, 0.24, 0.15);
  add(b, new THREE.BoxGeometry(0.02, 0.05, 0.07), car.headMat, 0.5, 0.24, -0.15);
  const tail = C(0xd02020, { emissive: 0x800000, emissiveIntensity: 0.5 });
  add(b, new THREE.BoxGeometry(0.02, 0.04, 0.05), tail, -0.49, 0.2, 0.17);
  add(b, new THREE.BoxGeometry(0.02, 0.04, 0.05), tail, -0.49, 0.2, -0.17);
  add(b, new THREE.BoxGeometry(0.04, 0.04, 0.46), chrome, 0.5, 0.15, 0);
  // 荷台
  add(b, new THREE.BoxGeometry(0.56, 0.03, 0.46), grey, -0.2, 0.2, 0);
  add(b, new THREE.BoxGeometry(0.56, 0.12, 0.02), grey, -0.2, 0.27, 0.22);
  add(b, new THREE.BoxGeometry(0.56, 0.12, 0.02), grey, -0.2, 0.27, -0.22);
  add(b, new THREE.BoxGeometry(0.02, 0.12, 0.46), grey, -0.48, 0.27, 0);
  add(b, new THREE.BoxGeometry(0.02, 0.16, 0.46), grey, 0.09, 0.29, 0);
  // 荷台の鉄くず
  for (let i = 0; i < 16; i++) {
    const p = makePart();
    p.position.set(-0.42 + R() * 0.44, 0.24 + R() * 0.07, -0.17 + R() * 0.34);
    p.rotation.set(R() * 6, R() * 6, R() * 6);
    b.add(p);
  }
  // タイヤ
  const tg = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 18).rotateX(Math.PI / 2);
  const hg = new THREE.CylinderGeometry(0.05, 0.05, 0.085, 10).rotateX(Math.PI / 2);
  for (const [x, z] of [[0.3, 0.2], [0.3, -0.2], [-0.28, 0.2], [-0.28, -0.2]]) {
    const w = new THREE.Group(); w.position.set(x, 0.1, z);
    add(w, tg, black, 0, 0, 0); add(w, hg, chrome, 0, 0, 0);
    const bolt = add(w, new THREE.BoxGeometry(0.02, 0.02, 0.09), dark, 0.03, 0.0, 0);
    void bolt;
    b.add(w); car.wheels.push(w);
  }
  // クレーン
  const post = add(b, new THREE.CylinderGeometry(0.04, 0.05, 0.36, 10), yellow, 0.02, 0.4, 0);
  void post;
  car.boom.position.set(0.02, 0.58, 0);
  b.add(car.boom);
  add(car.boom, new THREE.SphereGeometry(0.055, 12, 8), yellow, 0, 0, 0);
  const arm = add(car.boom, new THREE.BoxGeometry(0.5, 0.06, 0.07), yellow, -0.22, 0.12, 0, 0, 0, -0.48);
  void arm;
  add(car.boom, new THREE.BoxGeometry(0.5, 0.012, 0.075), dark, -0.22, 0.155, 0, 0, 0, -0.48);
  // 先端から磁石をつるす
  const tip = new THREE.Group(); tip.position.set(-0.44, 0.24, 0); car.boom.add(tip);
  add(tip, new THREE.CylinderGeometry(0.025, 0.025, 0.08, 10).rotateX(Math.PI / 2), dark, 0, 0, 0);
  tip.add(car.magnet);
  const cable = add(car.magnet, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), black, 0, -0.15, 0);
  void cable;
  for (const s of [-1, 1]) add(car.magnet, new THREE.CylinderGeometry(0.005, 0.005, 0.14, 4), black, s * 0.06, -0.34, 0, 0, 0, s * 0.45);
  const mg = new THREE.Group(); mg.position.y = -0.42; car.magnet.add(mg);
  add(mg, new THREE.CylinderGeometry(0.17, 0.17, 0.08, 28), C(0x3a3d42, { metalness: 0.8, roughness: 0.35 }), 0, 0, 0);
  add(mg, new THREE.CylinderGeometry(0.175, 0.175, 0.025, 28), C(0xe0582a, { roughness: 0.4 }), 0, 0.03, 0);
  add(mg, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), chrome, 0, 0.05, 0);
  add(mg, new THREE.TorusGeometry(0.03, 0.008, 6, 12), chrome, 0, 0.075, 0);
  car.magnetHead = mg;
  // 磁石にくっついた部品
  const slotPos = [[0, 0], [0.09, 0.04], [-0.08, 0.06], [0.04, -0.1], [-0.07, -0.07], [0.11, -0.04]];
  for (const [sx, sz] of slotPos) {
    const slot = { pos: new THREE.Vector3(sx, -0.065, sz), part: null, refill: 0 };
    car.slots.push(slot);
    attachPart(slot);
  }
  // 影の落ちる地面（車の下）
  car.root.add(b);
  car.root.position.copy(car.pos);
  scene.add(car.root);
}
function attachPart(slot) {
  const p = makePart();
  p.position.copy(slot.pos);
  p.rotation.set((R() - 0.5) * 0.8, R() * 6, (R() - 0.5) * 0.8);
  p.userData.base = p.rotation.clone();
  car.magnetHead.add(p);
  slot.part = p;
  slot.snap = 1;
}
buildCar();

// ================= 飛んでいく鉄 =================
const flyers = [];
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
function magnetWorldPos(out) { car.magnetHead.updateWorldMatrix(true, false); return out.setFromMatrixPosition(car.magnetHead.matrixWorld); }
function launch(target, kind, payload) {
  // クレーンをそちらへ向ける
  const local = car.root.worldToLocal(_v.copy(target));
  car.boomT = clamp(Math.atan2(local.z, -local.x) * 0.6, -1.1, 1.1);
  car.boomHold = 1.2;
  car.pend.v += 2.5; car.pend.w += (R() - 0.5) * 3;
  const slots = car.slots.filter((s) => s.part);
  let mesh;
  const from = new THREE.Vector3();
  if (kind === 'land') {
    mesh = new THREE.Mesh(sheetPileGeo, STEEL);
    mesh.castShadow = true;
    magnetWorldPos(from);
    scene.add(mesh);
  } else if (slots.length) {
    const s = slots[Math.floor(R() * slots.length)];
    mesh = s.part; s.part = null; s.refill = 0.5 + R() * 0.4;
    mesh.getWorldPosition(from);
    scene.attach(mesh);
  } else {
    mesh = makePart(); magnetWorldPos(from); from.y -= 0.08; scene.add(mesh);
  }
  const dist = from.distanceTo(target);
  const dur = clamp(0.42 + dist * 0.028, 0.45, 0.95);
  const ctrl = new THREE.Vector3().addVectors(from, target).multiplyScalar(0.5);
  ctrl.y = Math.max(from.y, target.y) + 0.9 + dist * 0.14;
  flyers.push({ mesh, from, to: target.clone(), ctrl, t: 0, dur, kind, payload, spin: new THREE.Vector3(R() * 10 - 5, R() * 10 - 5, R() * 10 - 5) });
  sound.zing();
}
function updateFlyers(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i];
    f.t += dt / f.dur;
    const t = Math.min(f.t, 1);
    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
    f.mesh.position.set(a * f.from.x + b * f.ctrl.x + c * f.to.x, a * f.from.y + b * f.ctrl.y + c * f.to.y, a * f.from.z + b * f.ctrl.z + c * f.to.z);
    f.mesh.rotation.x += f.spin.x * dt; f.mesh.rotation.y += f.spin.y * dt; f.mesh.rotation.z += f.spin.z * dt;
    if (f.t >= 1) {
      flyers.splice(i, 1);
      scene.remove(f.mesh);
      land(f);
    }
  }
}
function land(f) {
  const p = f.to;
  if (f.kind === 'build') {
    const c = f.payload;
    sound.clink();
    if (!cells.has(c.k)) return;
    if (c.rise < 1) { c.queued = (c.queued || 0) + 1; return; }
    if (c.h >= MAXH) { celebrate(c); return; }
    dustAt(new THREE.Vector3(c.x, c.h * FH, c.z), bloom.state === 'before' ? 0x9a7a58 : 0xf2f0ea, 8);
    raise(c);
    afterBuild();
  } else if (f.kind === 'land') {
    const { x, z } = f.payload;
    sound.splash();
    splashAt(new THREE.Vector3(x, SEA_Y, z), 1);
    const c = addLand(x, z, 0);
    if (c) setTimeout(() => sound.thud(), 250);
  }
}
function afterBuild() {
  firstActions++;
  maybeExpand();
  checkBloom();
}
function celebrate(c) {
  sound.wiggle();
  popCell(c, 1.12, -2);
  sparkleAt(new THREE.Vector3(c.x, c.h * FH + 0.6, c.z), 16);
}

// ================= 小さな演出（粒） =================
// 粒はまとめて1回で描く（Points）
class PSys {
  constructor(max, tex, additive) {
    this.max = max;
    this.list = [];
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: tex }, uScale: { value: 400 } },
      vertexShader: `attribute float psize; attribute vec4 pcolor; varying vec4 vC; uniform float uScale;
        void main(){ vC = pcolor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = psize * uScale * projectionMatrix[1][1] / max(-mv.z, 0.1); }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }
  spawn(pos, vel, life, s0, s1, color, opts = {}) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x: pos.x, y: pos.y, z: pos.z, vel, life, age: 0, s0, s1, r: color.r, g: color.g, b: color.b, grav: opts.g || 0, a0: opts.a0 ?? 1, drag: opts.drag || 0 });
  }
  update(dt) {
    const L = this.list;
    let w = 0;
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      s.age += dt;
      const t = s.age / s.life;
      if (t >= 1) continue;
      s.vel.y -= s.grav * dt;
      if (s.drag) s.vel.multiplyScalar(Math.max(0, 1 - s.drag * dt));
      s.x += s.vel.x * dt; s.y += s.vel.y * dt; s.z += s.vel.z * dt;
      this.pos[w * 3] = s.x; this.pos[w * 3 + 1] = s.y; this.pos[w * 3 + 2] = s.z;
      this.col[w * 4] = s.r; this.col[w * 4 + 1] = s.g; this.col[w * 4 + 2] = s.b;
      this.col[w * 4 + 3] = s.a0 * (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
      this.size[w] = lerp(s.s0, s.s1, t);
      L[w++] = s;
    }
    L.length = w;
    this.geo.setDrawRange(0, w);
    for (const k of ['position', 'pcolor', 'psize']) this.geo.attributes[k].needsUpdate = true;
    this.mat.uniforms.uScale.value = renderer.domElement.height * 0.5;
  }
}
const softP = new PSys(1500, TX.dot, false);
const glowP = new PSys(600, TX.star, true);
const dotMat = (color) => ({ color: new THREE.Color(color), sys: softP });
const starMatBase = { color: new THREE.Color(0xfff6c8), sys: glowP };
function spawnSprite(mat, pos, vel, life, s0, s1, opts = {}) {
  mat.sys.spawn(pos, vel, life, s0, s1, mat.color, opts);
}
function updateSprites(dt) {
  softP.update(dt);
  glowP.update(dt);
}
const dustMats = new Map();
function dustAt(p, color, n) {
  if (!dustMats.has(color)) dustMats.set(color, dotMat(color));
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, sp = 0.6 + R() * 0.8;
    spawnSprite(dustMats.get(color), _v.set(p.x + Math.cos(a) * 0.3, p.y + 0.05, p.z + Math.sin(a) * 0.3), new THREE.Vector3(Math.cos(a) * sp, 0.4 + R() * 0.6, Math.sin(a) * sp), 0.7 + R() * 0.4, 0.15, 0.55, { drag: 3, a0: 0.7 });
  }
}
function sparkleAt(p, n) {
  for (let i = 0; i < n; i++) {
    spawnSprite(starMatBase, _v.set(p.x + (R() - 0.5) * 0.6, p.y + (R() - 0.5) * 0.4, p.z + (R() - 0.5) * 0.6), new THREE.Vector3((R() - 0.5) * 1.2, 0.8 + R() * 1.2, (R() - 0.5) * 1.2), 0.8 + R() * 0.5, 0.25, 0.05, { drag: 1.5, g: 0.4 });
  }
}
const splashMat = dotMat(0xe8f4f8);
const rings = [];
const ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function ringAt(p, size, life, color = 0xffffff, op = 0.8) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: TX.ring, color, transparent: true, depthWrite: false, opacity: op, fog: false }));
  m.position.copy(p); m.scale.setScalar(0.01);
  scene.add(m);
  rings.push({ m, age: 0, life, size, op });
}
function updateRings(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.age += dt;
    const t = r.age / r.life;
    if (t >= 1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); continue; }
    r.m.scale.setScalar(r.size * (0.2 + 0.8 * Math.sqrt(t)));
    r.m.material.opacity = r.op * (1 - t);
  }
}
function splashAt(p, k = 1) {
  for (let i = 0; i < 14 * k; i++) {
    const a = R() * Math.PI * 2, sp = 0.5 + R() * 1.2;
    spawnSprite(splashMat, _v.set(p.x, p.y + 0.05, p.z), new THREE.Vector3(Math.cos(a) * sp, 2 + R() * 2.2, Math.sin(a) * sp), 0.7 + R() * 0.3, 0.12, 0.05, { g: 7 });
  }
  ringAt(_v.set(p.x, SEA_Y + 0.04, p.z), 1.6 * k, 1.2);
}

// ================= 雨 =================
const RAIN_N = 900;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_N * 6);
const rainVel = new Float32Array(RAIN_N);
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0xdfe8ef, transparent: true, opacity: 0.4, depthWrite: false });
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
scene.add(rain);
let rainAmt = 1;
function resetDrop(i, cx, cz, span, top) {
  const x = cx + (R() - 0.5) * span, z = cz + (R() - 0.5) * span, y = R() * top;
  rainPos.set([x, y, z, x - 0.02, y + 0.28, z - 0.01], i * 6);
  rainVel[i] = 7 + R() * 3;
}
function updateRain(dt) {
  rain.visible = rainAmt > 0.01;
  rainMat.opacity = 0.42 * rainAmt;
  if (!rain.visible) return;
  const cx = cam.target.x, cz = cam.target.z, span = Math.max(18, cam.dist * 1.2), top = 12;
  for (let i = 0; i < RAIN_N; i++) {
    let y = rainPos[i * 6 + 1];
    if (y > 50 || Math.abs(rainPos[i * 6] - cx) > span || Math.abs(rainPos[i * 6 + 2] - cz) > span) { resetDrop(i, cx, cz, span * 1.6, top); continue; }
    const d = rainVel[i] * dt;
    rainPos[i * 6 + 1] -= d; rainPos[i * 6 + 4] -= d;
    rainPos[i * 6] -= d * 0.07; rainPos[i * 6 + 3] -= d * 0.07;
    y = rainPos[i * 6 + 1];
    if (y < 0) {
      if (R() < 0.04 * rainAmt) {
        const x = rainPos[i * 6], z = rainPos[i * 6 + 2];
        const onLand = isLand(Math.round(x), Math.round(z)) || z > -0.5;
        ringAt(_v.set(x, onLand ? 0.03 : SEA_Y + 0.03, z), 0.22, 0.5, 0xffffff, 0.5);
      }
      resetDrop(i, cx, cz, span * 1.6, top);
      rainPos[i * 6 + 1] = top; rainPos[i * 6 + 4] = top + 0.28;
    }
  }
  rainGeo.attributes.position.needsUpdate = true;
}
for (let i = 0; i < RAIN_N; i++) resetDrop(i, 0, -3, 30, 12);

// ================= 虹 =================
const rainbow = new THREE.Mesh(new THREE.RingGeometry(1, 1.13, 96, 1, 0, Math.PI), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  uniforms: { uOp: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform float uOp; varying vec2 vP;
  vec3 hsv(float h){ vec3 k = clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); return k; }
  void main(){ float r = length(vP); float t = (r-1.0)/0.13; float edge = smoothstep(0.0,0.12,t)*smoothstep(1.0,0.88,t);
    vec3 c = hsv(0.78*t); float lift = smoothstep(0.0, 0.25, vP.y);
    gl_FragColor = vec4(c*edge*uOp*lift, 1.0);
    #include <colorspace_fragment>
  }`,
}));
rainbow.renderOrder = -5;
scene.add(rainbow);


// ================= 本土（道路・電柱・松） =================
const lighthouse = {};
const mainland = new THREE.Group(); world.add(mainland);
{
  const ml = new THREE.Mesh(new THREE.BoxGeometry(200, 2.2, 60), [MAT.concrete, MAT.concrete, MAT.grass, MAT.concrete, MAT.concrete, MAT.concrete]);
  ml.position.set(0, -1.1, 29.5);
  ml.receiveShadow = true;
  mainland.add(ml);
  const swg = new THREE.PlaneGeometry(200, 2.2);
  const uva = swg.attributes.uv;
  for (let i = 0; i < uva.count; i++) uva.setX(i, uva.getX(i) * 200 / 2.2);
  const sw = new THREE.Mesh(swg.rotateY(Math.PI), MAT.seawall);
  sw.position.set(0, -1.1, -0.505); sw.receiveShadow = true;
  mainland.add(sw);
  // 護岸の前面の uv を高さに合わせる
  const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 1.4).rotateX(-Math.PI / 2), MAT.asphalt);
  road.position.set(0, 0.006, ROAD_Z); road.receiveShadow = true; mainland.add(road);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(200, 0.5).rotateX(-Math.PI / 2), MAT.concrete);
  walk.position.set(0, 0.012, ROAD_Z + 0.95); walk.receiveShadow = true; mainland.add(walk);
  MAT.concrete.map.repeat.set(1, 1);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.6 });
  for (const z of [ROAD_Z - 0.64, ROAD_Z + 0.64]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(200, 0.04).rotateX(-Math.PI / 2), lineMat);
    l.position.set(0, 0.009, z); l.receiveShadow = true; mainland.add(l);
  }
  const dash = new Acc();
  for (let x = -80; x < 80; x += 1) dash.add(BASE.plane, M(x, 0.01, ROAD_Z, 0.5, 0.04, 1, -Math.PI / 2), COL.white);
  const dm = new THREE.Mesh(dash.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  dm.receiveShadow = true; mainland.add(dm);
  // 本土の海ぞいのふち石
  const cope = new THREE.Mesh(new THREE.BoxGeometry(200, 0.07, 0.12), MAT.concrete);
  cope.position.set(0, 0.035, -0.44); cope.receiveShadow = true; cope.castShadow = true; mainland.add(cope);

  // 電柱と電線
  const pa = new Acc();
  const poleC = new THREE.Color('#9b9a94'), armC = new THREE.Color('#5b5f63'), insC = new THREE.Color('#dcdcd2');
  const poles = [];
  for (let x = -62; x <= 62; x += 4.5) {
    if (Math.abs(x) < 20) continue;
    const px = x + (hash3(x | 0, 2, 3) - 0.5) * 0.4, pz = ROAD_Z + 1.35;
    poles.push(new THREE.Vector3(px, 0, pz));
    pa.add(BASE.cyl8, M(px, 1.45, pz, 0.09, 2.9, 0.09), poleC);
    pa.add(BASE.box, M(px, 2.65, pz, 0.04, 0.04, 0.7), armC);
    for (const dz of [-0.3, 0, 0.3]) pa.add(BASE.cyl8, M(px, 2.7, pz + dz, 0.035, 0.07, 0.035), insC);
    if (hash3(x | 0, 5, 1) < 0.4) pa.add(BASE.cyl12, M(px - 0.14, 2.2, pz, 0.16, 0.26, 0.16), armC);
  }
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i], b = poles[i + 1];
    if (b.x - a.x > 6) continue;
    for (const dz of [-0.3, 0, 0.3]) {
      const N = 8;
      for (let k = 0; k < N; k++) {
        const t0 = k / N, t1 = (k + 1) / N;
        const y0 = 2.73 - Math.sin(Math.PI * t0) * 0.22, y1 = 2.73 - Math.sin(Math.PI * t1) * 0.22;
        const x0 = lerp(a.x, b.x, t0), x1 = lerp(a.x, b.x, t1);
        const len = Math.hypot(x1 - x0, y1 - y0);
        pa.add(BASE.box, M((x0 + x1) / 2, (y0 + y1) / 2, a.z + dz, len, 0.012, 0.012, 0, 0, Math.atan2(y1 - y0, x1 - x0)), armC);
      }
    }
  }
  const pm = new THREE.Mesh(pa.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  pm.castShadow = true; pm.receiveShadow = true; mainland.add(pm);

  // 歩道ぞいのあじさい
  {
    const ha = new Acc();
    const leafC = [new THREE.Color('#3f7a3a'), new THREE.Color('#4a8a40')];
    const flC = [new THREE.Color('#6f8fe0'), new THREE.Color('#9a7bd8'), new THREE.Color('#e48fc0'), new THREE.Color('#8fb3f0')];
    for (let x = -16; x <= 16; x += 1.3) {
      if (rnd() < 0.25) continue;
      const bx = x + (rnd() - 0.5) * 0.5, bz = ROAD_Z + 1.55 + rnd() * 0.25;
      ha.add(BASE.ico1, M(bx, 0.14, bz, 0.55, 0.32, 0.45), leafC[Math.floor(rnd() * 2)]);
      const fc = flC[Math.floor(rnd() * flC.length)];
      for (let k = 0; k < 8; k++) ha.add(BASE.ico1, M(bx + (rnd() - 0.5) * 0.42, 0.24 + rnd() * 0.08, bz + (rnd() - 0.5) * 0.32, 0.17, 0.15, 0.17), k % 3 ? fc : fc.clone().multiplyScalar(0.85));
    }
    const hm = new THREE.Mesh(ha.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    hm.castShadow = true; hm.receiveShadow = true; mainland.add(hm);
  }
  // 黒松
  const ta = new Acc();
  const trunkC = new THREE.Color('#5d4635'), needleC = [new THREE.Color('#2f5a35'), new THREE.Color('#3a6b3c'), new THREE.Color('#284d2e')];
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (19 + rnd() * 30), z = ROAD_Z + 2.2 + rnd() * 9;
    const hgt = 1.6 + rnd() * 1.6, lean = (rnd() - 0.5) * 0.4;
    ta.add(BASE.cyl8, M(x + lean * hgt * 0.5, hgt / 2, z, 0.12, hgt, 0.12, 0, 0, -lean), trunkC);
    for (let k = 0; k < 4; k++) {
      const yy = hgt * (0.55 + k * 0.15), r = 0.9 - k * 0.15;
      ta.add(BASE.ico1, M(x + lean * yy + (rnd() - 0.5) * 0.5, yy, z + (rnd() - 0.5) * 0.5, r * 1.3, 0.32, r * 1.1), needleC[k % 3]);
    }
  }
  const tm = new THREE.Mesh(ta.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  tm.castShadow = true; tm.receiveShadow = true; mainland.add(tm);

  // 防波堤と灯台・テトラポッド
  const bw = new Acc();
  const concC = new THREE.Color('#c4c0b6');
  bw.add(BASE.box, M(-21.25, -0.4, -19, 11.5, 1.0, 1.2), concC);
  for (let i = 0; i < 22; i++) {
    const x = -26.5 + i * 0.52, z = -19 + (i % 2 ? 0.95 : -0.95);
    for (let k = 0; k < 4; k++) {
      const an = (k / 4) * Math.PI * 2;
      bw.add(BASE.cone8, M(x + Math.cos(an) * 0.12, SEA_Y + 0.05, z + Math.sin(an) * 0.12, 0.22, 0.45, 0.22, Math.cos(an) * 1.1, 0, Math.sin(an) * 1.1), shadeC(concC, 0.9 + hash3(i, k, 3) * 0.15));
    }
  }
  bw.add(BASE.cyl12, M(-15.5, -0.3, -19, 2.2, 1.0, 2.2), concC);
  const bwm = new THREE.Mesh(bw.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  bwm.castShadow = true; bwm.receiveShadow = true; mainland.add(bwm);
  const lh = new THREE.Group(); lh.position.set(-15.5, 0.2, -19); mainland.add(lh);
  const red = new THREE.MeshStandardMaterial({ color: 0xc8322a, roughness: 0.5 });
  const wht = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.5 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.6, 20), red); tower.position.y = 1.3; tower.castShadow = true; lh.add(tower);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 20), wht); deck.position.y = 2.64; lh.add(deck);
  lighthouse.lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 16), new THREE.MeshStandardMaterial({ color: 0xfff5d0, emissive: 0xfff0b0, emissiveIntensity: 0.2, roughness: 0.2 }));
  lighthouse.lamp.position.y = 2.86; lh.add(lighthouse.lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.3, 16), red); cap.position.y = 3.18; lh.add(cap);
  const beamGeo = new THREE.ConeGeometry(0.9, 14, 20, 1, true).translate(0, -7, 0).rotateZ(Math.PI / 2);
  lighthouse.beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { opacity: { value: 0 } },
    vertexShader: 'varying float vT; void main(){ vT = position.x / 14.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float opacity; varying float vT; void main(){ float a = pow(1.0 - clamp(vT,0.0,1.0), 2.2) * opacity; gl_FragColor = vec4(vec3(1.0,0.93,0.72)*a, 1.0); }',
  }));
  lighthouse.beam.position.y = 2.86; lh.add(lighthouse.beam);
}
function shadeC(c, k) { return c.clone().multiplyScalar(k); }

// ================= 船・ブイ・かもめ =================
const boat = new THREE.Group();
{
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2c5f9e, roughness: 0.5 });
  const shape = new THREE.Shape();
  shape.moveTo(-1.1, 0.3); shape.lineTo(1.3, 0.3); shape.quadraticCurveTo(1.2, -0.05, 0.6, -0.2); shape.lineTo(-1.0, -0.2); shape.lineTo(-1.1, 0.3);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false }).translate(0, 0, -0.4), hullMat);
  hull.castShadow = true; boat.add(hull);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.82), blueMat); stripe.position.set(0.05, 0.2, 0); boat.add(stripe);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), hullMat); cabin.position.set(-0.4, 0.55, 0); cabin.castShadow = true; boat.add(cabin);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.5), new THREE.MeshStandardMaterial({ color: 0x1c2a38, roughness: 0.1 })); win.position.set(-0.4, 0.66, 0); boat.add(win);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1), hullMat); mast.position.set(-0.4, 1.2, 0); boat.add(mast);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), new THREE.MeshStandardMaterial({ color: 0xe23b3b, side: THREE.DoubleSide })); flag.position.set(-0.25, 1.65, 0); boat.add(flag);
  boat.userData.flag = flag;
  boat.scale.setScalar(0.8);
  scene.add(boat);
}
const buoys = [];
{
  const bm = new THREE.MeshStandardMaterial({ color: 0xf26b1d, roughness: 0.5 });
  for (const [x, z] of [[9, -19], [-6, -22], [16, -12]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), bm);
    b.position.set(x, SEA_Y, z); b.castShadow = true; b.userData.ph = R() * 6;
    scene.add(b); buoys.push(b);
  }
}
const gulls = [];
{
  const wm = new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.8, side: THREE.DoubleSide });
  const tipM = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8).rotateZ(Math.PI / 2), wm); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), wm); head.position.set(0.15, 0.03, 0); g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 6).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2c23a })); beak.position.set(0.22, 0.02, 0); g.add(beak);
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.34).translate(0, 0, 0).rotateX(-Math.PI / 2).translate(0, 0, s * 0.17), wm);
      const tp = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1).rotateX(-Math.PI / 2).translate(-0.02, 0.001, s * 0.3), tipM);
      w.add(wg, tp);
      g.add(w); wings.push({ w, s });
    }
    g.userData = { wings, r: 4 + R() * 6, h: 2.2 + R() * 1.4, sp: (0.25 + R() * 0.2) * (R() < 0.5 ? 1 : -1), ph: R() * 6, flap: R() * 6, cx: (R() - 0.5) * 6, cz: -5 + (R() - 0.5) * 6 };
    g.visible = false;
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(g); gulls.push(g);
  }
}

// ================= ヒント（さわる場所のしるし） =================
const hint = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
const hintDot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
scene.add(hint, hintDot);
let lastTapAt = 0, tapCount = 0, demoCount = 0, firstActions = 0;
let hintCell = null;

// ================= カメラ =================
const portrait = () => innerWidth / innerHeight < 0.9;
const baseYaw = () => (portrait() ? 0.16 : 0.36);
const basePitch = () => (portrait() ? 0.7 : 0.55);
const cam = { yaw: baseYaw(), yawT: baseYaw(), pitch: basePitch(), pitchT: basePitch(), zoom: 1, zoomT: 1, dist: 16, target: new THREE.Vector3(0, 0, -2), fitDist: 16, shift: 0, fitShift: 0, panX: 0, panZ: 0, lastUser: -100 };
const tmpCam = new THREE.PerspectiveCamera();
const rainbowAnchor = { pos: new THREE.Vector3(), dir: new THREE.Vector3(), r: 10, eye: new THREE.Vector3() };
const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
const bbox = { x0: 0, x1: 0, z0: 0, z1: 0, y1: 0 };
function computeBBox() {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, y1 = 1;
  for (const c of cells.values()) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); y1 = Math.max(y1, c.h * FH + 0.5); }
  const mx = portrait() ? 0.45 : 1.5;
  bbox.x0 = x0 - mx; bbox.x1 = x1 + mx; bbox.z0 = z0 - 0.6; bbox.z1 = ROAD_Z + 0.15; bbox.y1 = y1;
}
function camOffset(d, yaw, pitch, out) {
  return out.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
}
function fitCamera() {
  const ctr = new THREE.Vector3((bbox.x0 + bbox.x1) / 2, 0, (bbox.z0 + bbox.z1) / 2);
  let k = 0;
  for (const x of [bbox.x0, bbox.x1]) for (const z of [bbox.z0, bbox.z1]) for (const y of [0, bbox.y1]) corners[k++].set(x, y, z);
  tmpCam.fov = camera.fov; tmpCam.aspect = camera.aspect; tmpCam.near = 0.1; tmpCam.far = 900; tmpCam.updateProjectionMatrix();
  const fits = (d) => {
    tmpCam.position.copy(ctr).add(camOffset(d, cam.yaw, cam.pitch, _v2));
    tmpCam.lookAt(ctr); tmpCam.updateMatrixWorld();
    let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9;
    for (const c of corners) {
      _v.copy(c).applyMatrix4(tmpCam.matrixWorldInverse);
      if (_v.z > -0.2) return { ok: false };
      _v.applyMatrix4(tmpCam.projectionMatrix);
      xa = Math.min(xa, _v.x); xb = Math.max(xb, _v.x); ya = Math.min(ya, _v.y); yb = Math.max(yb, _v.y);
    }
    const ok = xb - xa <= 1.9 && yb - ya <= 1.62;
    return { ok, yc: (ya + yb) / 2 };
  };
  let lo = 3, hi = 260;
  for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (fits(mid).ok) hi = mid; else lo = mid; }
  cam.fitDist = hi;
  // ずらし量は「ズームしていない」構図で決める（ズームしても町が画面から逃げない）
  const f = fits(hi);
  let ya = 1e9;
  for (const c of corners) { _v.copy(c).project(tmpCam); ya = Math.min(ya, _v.y); }
  void f;
  cam.fitShift = -0.86 - ya;
  // 虹を立てる場所：その構図で画面の上のほうに見える海
  const W = innerWidth, Hh = innerHeight;
  tmpCam.setViewOffset(W, Hh, 0, cam.fitShift * Hh / 2, W, Hh);
  tmpCam.updateProjectionMatrix();
  ray.setFromCamera(ndc.set(0, 0.32), tmpCam);
  const hit = ray.ray.intersectPlane(seaPlane, _v2);
  const hc = tmpCam.position.y - SEA_Y;
  const toCtr = Math.hypot(ctr.x - tmpCam.position.x, ctr.z - tmpCam.position.z);
  let Dh = hit ? Math.hypot(hit.x - tmpCam.position.x, hit.z - tmpCam.position.z) : 4.3 * hc;
  Dh = clamp(Dh, toCtr + (ctr.z - bbox.z0) + 3, toCtr + 60);
  const hfov = Math.atan(Math.tan(tmpCam.fov * Math.PI / 360) * tmpCam.aspect);
  rainbowAnchor.dir.set(ctr.x - tmpCam.position.x, 0, ctr.z - tmpCam.position.z).normalize();
  rainbowAnchor.pos.set(tmpCam.position.x, 0, tmpCam.position.z).addScaledVector(rainbowAnchor.dir, Dh);
  rainbowAnchor.pos.y = SEA_Y - hc * 0.05;
  rainbowAnchor.r = Math.min(Dh * Math.tan(hfov) * 0.5, Dh * 0.5);
  rainbowAnchor.eye.copy(tmpCam.position);
  tmpCam.clearViewOffset();
  return ctr;
}
function updateCamera(dt) {
  computeBBox();
  const idle = now - cam.lastUser > 18;
  if (idle) {
    const k = dt * 0.3;
    cam.zoomT = lerp(cam.zoomT, 1, k); cam.panX = lerp(cam.panX, 0, k); cam.panZ = lerp(cam.panZ, 0, k);
    cam.yawT = lerp(cam.yawT, baseYaw(), k); cam.pitchT = lerp(cam.pitchT, basePitch(), k);
  }
  cam.yaw = lerp(cam.yaw, cam.yawT, 1 - Math.exp(-dt * 6));
  cam.pitch = lerp(cam.pitch, cam.pitchT, 1 - Math.exp(-dt * 6));
  cam.zoom = lerp(cam.zoom, cam.zoomT, 1 - Math.exp(-dt * 6));
  const ctr = fitCamera();
  const want = cam.fitDist * cam.zoom;
  cam.dist = lerp(cam.dist, want, 1 - Math.exp(-dt * 1.8));
  ctr.x += cam.panX; ctr.z += cam.panZ;
  cam.target.lerp(ctr, 1 - Math.exp(-dt * 2.5));
  const breathe = Math.sin(now * 0.07) * 0.02;
  camera.position.copy(cam.target).add(camOffset(cam.dist, cam.yaw + breathe, cam.pitch, _v2));
  camera.lookAt(cam.target);
  camera.updateMatrixWorld();
  // 町が画面の少し下に来るようにずらす（上に空を見せる）
  cam.shift = lerp(cam.shift, cam.fitShift, 1 - Math.exp(-dt * 3));
  const W = innerWidth, Hh = innerHeight;
  camera.setViewOffset(W, Hh, 0, cam.shift * Hh / 2, W, Hh);
  camera.updateProjectionMatrix();
}

// ================= 入力 =================
const ray = new THREE.Raycaster();
ray.layers.enableAll();
const ndc = new THREE.Vector2();
const pointers = new Map();
let pinch = null;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), moved: false });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y), z0: cam.zoomT, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (!p.moved && Math.hypot(p.x - p.x0, p.y - p.y0) > 14) p.moved = true;
  if (!p.moved) return;
  cam.lastUser = now;
  if (pointers.size >= 2 && pinch) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    cam.zoomT = clamp(pinch.z0 * pinch.d0 / Math.max(d, 10), 0.4, 1.5);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const s = cam.dist / innerHeight * 0.9;
    const ddx = mx - pinch.mx, ddy = my - pinch.my;
    pinch.mx = mx; pinch.my = my;
    cam.panX -= (Math.cos(cam.yaw) * ddx - Math.sin(cam.yaw) * ddy) * s * 0.5;
    cam.panZ -= (-Math.sin(cam.yaw) * ddx - Math.cos(cam.yaw) * ddy) * s * 0.5;
    const lim = Math.max(4, (bbox.x1 - bbox.x0) / 2);
    cam.panX = clamp(cam.panX, -lim, lim); cam.panZ = clamp(cam.panZ, -lim, lim);
  } else if (pointers.size === 1) {
    cam.yawT = clamp(cam.yawT - dx * 0.006, baseYaw() - 1.25, baseYaw() + 1.25);
    cam.pitchT = clamp(cam.pitchT + dy * 0.003, 0.26, 1.0);
  }
});
const endPointer = (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (e.type === 'pointerup') sound.unlock();
  if (!p.moved && performance.now() - p.t0 < 900 && e.type === 'pointerup') tap(p.x, p.y);
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const seaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SEA_Y);
function tap(sx, sy) {
  ndc.set((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  lastTapAt = now;
  tapCount++;
  // 車
  const hc = ray.intersectObject(car.root, true)[0];
  if (hc) { tapCar(); return; }
  // 家・橋
  const hb = ray.intersectObject(buildingsRoot, true)[0];
  if (hb) {
    let o = hb.object;
    while (o && !o.userData.cell && !o.userData.bridge) o = o.parent;
    if (o && o.userData.cell) { tapCell(o.userData.cell, hb.point); return; }
    if (o && o.userData.bridge) {
      const b = o.userData.bridge;
      const c = cells.get(key(b.x, b.z));
      if (c) { tapCell(c, hb.point); return; }
      tapSea(b.x, b.z, hb.point); return;
    }
  }
  const p = ray.ray.intersectPlane(groundPlane, new THREE.Vector3());
  if (!p) { sound.pop(); return; }
  const gx = Math.round(p.x), gz = Math.round(p.z);
  if (p.z > -0.5) {
    // 本土・道路
    dustAt(p, 0xd8d2c4, 5);
    ringAt(_v.set(p.x, 0.03, p.z), 0.8, 0.6);
    car.targetX = clamp(p.x, carRange().a, carRange().b); car.hold = 0;
    sound.pop();
    return;
  }
  const c = cells.get(key(gx, gz));
  if (c && c.rise > 0.6) { tapCell(c, p); return; }
  const ps = ray.ray.intersectPlane(seaPlane, new THREE.Vector3()) || p;
  tapSea(Math.round(ps.x), Math.round(ps.z), ps);
}
function tapCell(c, point) {
  ringAt(_v.set(c.x, c.h * FH + 0.04, c.z), 1.1, 0.5);
  if (c.h >= MAXH) { celebrate(c); return; }
  car.targetX = clamp(c.x, carRange().a, carRange().b); car.hold = 0;
  launch(new THREE.Vector3(c.x, c.h * FH + 0.05, c.z), 'build', c);
  void point;
}
function tapSea(x, z, p) {
  // 陸のすぐとなりなら、うめたてる
  const adj = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => isLand(x + dx, z + dz)) || (z === -1 && x >= BOUNDS.x0 && x <= BOUNDS.x1);
  const inB = x >= BOUNDS.x0 && x <= BOUNDS.x1 && z >= BOUNDS.z0 && z <= BOUNDS.z1;
  if (adj && inB && !isLand(x, z) && !pendingLand.has(key(x, z))) {
    pendingLand.add(key(x, z));
    launch(new THREE.Vector3(x, SEA_Y, z), 'land', { x, z });
    setTimeout(() => pendingLand.delete(key(x, z)), 1500);
    return;
  }
  splashAt(p, 0.6);
  sound.splash(0.6);
  jumpFish(p);
}
const pendingLand = new Set();
function tapCar() {
  sound.honk();
  car.bounce = 1;
  car.honkT = 0.6;
  car.pend.v += 3;
  for (const s of car.slots) if (s.part) s.snap = 0.6;
}

// 魚がはねる
const fishGeo = (() => {
  const a = new Acc();
  a.add(BASE.ico1, M(0, 0, 0, 0.32, 0.1, 0.08), new THREE.Color('#9fb3c2'));
  a.add(BASE.box, M(-0.19, 0, 0, 0.08, 0.1, 0.01, 0, 0, 0), new THREE.Color('#8aa0b0'));
  a.add(BASE.ico, M(0.11, 0.015, 0.03, 0.025, 0.025, 0.02), new THREE.Color('#111111'));
  a.add(BASE.ico, M(0.11, 0.015, -0.03, 0.025, 0.025, 0.02), new THREE.Color('#111111'));
  return a.geometry();
})();
const fishMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.3 });
const fishes = [];
function jumpFish(p) {
  const m = new THREE.Mesh(fishGeo, fishMat);
  m.castShadow = true;
  const a = R() * Math.PI * 2;
  m.userData = { p0: new THREE.Vector3(p.x, SEA_Y, p.z), dir: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), t: 0 };
  scene.add(m); fishes.push(m);
  sound.fish();
}
function updateFish(dt) {
  for (let i = fishes.length - 1; i >= 0; i--) {
    const f = fishes[i]; const u = f.userData;
    u.t += dt / 0.9;
    const t = u.t;
    f.position.copy(u.p0).addScaledVector(u.dir, t * 1.2);
    f.position.y = SEA_Y + Math.sin(Math.PI * t) * 1.0 - 0.1;
    f.rotation.set(0, Math.atan2(-u.dir.z, u.dir.x), Math.cos(Math.PI * t) * 1.1);
    f.scale.setScalar(t < 0.1 ? t / 0.1 : t > 0.92 ? (1 - t) / 0.08 : 1);
    if (t >= 1) { splashAt(f.position.clone().setY(SEA_Y), 0.4); scene.remove(f); fishes.splice(i, 1); }
  }
}

// ================= 晴れる（大きな変化） =================
function checkBloom() {
  if (bloom.state !== 'before') return;
  if ((houseCount >= 4 && now > 14) || now > 36) startBloom();
}
function startBloom() {
  if (bloom.state !== 'before') return;
  bloom.state = 'trans';
  bloom.t0 = now;
  bloom.origin.copy(car.pos);
  sound.fanfare();
  for (const c of cells.values()) {
    const d = Math.hypot(c.x - bloom.origin.x, c.z - bloom.origin.z);
    c.gStart = now + 0.8 + d / 5.5;
  }
  refreshGround();
  setTimeout(() => sound.gull(), 2500);
}

// ================= 1日のめぐり =================
const CYCLE = 330;
const KEY = {
  overcast: { top: new THREE.Color('#7f8b97'), hor: new THREE.Color('#aeb7be'), deep: new THREE.Color('#3a565f'), sh: new THREE.Color('#62817f') },
  day: { top: new THREE.Color('#3f86d8'), hor: new THREE.Color('#c4e3f4'), deep: new THREE.Color('#11607e'), sh: new THREE.Color('#2fb8b0') },
  sunset: { top: new THREE.Color('#41538f'), hor: new THREE.Color('#f5a462'), deep: new THREE.Color('#2b4a6a'), sh: new THREE.Color('#5a8f9a') },
  night: { top: new THREE.Color('#0d1838'), hor: new THREE.Color('#2b3c6b'), deep: new THREE.Color('#0b2236'), sh: new THREE.Color('#1a4a5a') },
};
function sunState(c) {
  const deg = Math.PI / 180;
  if (c < 200) { const u = c / 200; return { az: lerp(0.55, 2.0, u), el: lerp(52, 20, Math.pow(u, 1.3)) * deg }; }
  if (c < 240) { const u = (c - 200) / 40; return { az: lerp(2.0, 2.55, u), el: lerp(20, -3, u) * deg }; }
  if (c < 300) { const u = (c - 240) / 60; return { az: 2.6, el: lerp(-3, -12, Math.min(u * 3, 1)) * deg }; }
  const u = (c - 300) / 30;
  return { az: lerp(0.0, 0.55, u), el: lerp(-6, 52, u * u * (3 - 2 * u)) * deg };
}
const MOON_DIR = new THREE.Vector3(-0.35, 0.45, -0.82).normalize();
const L = { gloom: 1, night: 0, warm: 0, day: 1, sunDir: new THREE.Vector3(), cyc: 0 };
const tc1 = new THREE.Color(), tc2 = new THREE.Color();
function mixKey(field, warm, night, gloom, out) {
  out.copy(KEY.day[field]).lerp(KEY.sunset[field], warm).lerp(KEY.night[field], night).lerp(KEY.overcast[field], gloom);
  return out;
}
function updateLighting(dt) {
  let gloom = 1;
  if (bloom.state === 'trans' || bloom.state === 'after') gloom = 1 - smooth(0, 4.5, now - bloom.t0);
  if (bloom.state === 'trans' && now - bloom.t0 > 5) bloom.state = 'after';
  L.gloom = gloom;
  const cyc = bloom.state === 'before' ? 0 : ((now - bloom.t0) + 0) % CYCLE;
  L.cyc = cyc;
  const s = sunState(cyc);
  const sinE = Math.sin(s.el);
  const day = smooth(-0.07, 0.16, sinE);
  const night = 1 - day;
  const warm = (1 - smooth(0.12, 0.42, sinE)) * day + night * 0.0;
  L.night = night; L.warm = warm; L.day = day;
  L.sunDir.set(Math.sin(s.az) * Math.cos(s.el), sinE, Math.cos(s.az) * Math.cos(s.el));
  const moonDir = MOON_DIR;
  // 空
  skyU.uTop.value.copy(mixKey('top', warm, night, gloom, tc1));
  skyU.uHorizon.value.copy(mixKey('hor', warm, night, gloom, tc2));
  skyU.uSunDir.value.copy(L.sunDir);
  skyU.uMoonDir.value.copy(moonDir);
  skyU.uSunColor.value.setRGB(1, lerp(0.92, 0.62, warm), lerp(0.82, 0.4, warm));
  skyU.uCloud.value = lerp(0.12, 1, gloom);
  skyU.uGloom.value = gloom; skyU.uNight.value = night; skyU.uWarm.value = warm;
  skyU.uTime.value = now;
  scene.fog.color.copy(skyU.uHorizon.value);
  renderer.setClearColor(scene.fog.color);
  // 海
  seaU.uTime.value = now;
  seaU.uDeep.value.copy(mixKey('deep', warm, night, gloom, tc1));
  seaU.uShallow.value.copy(mixKey('sh', warm, night, gloom, tc1));
  seaU.uSky.value.copy(skyU.uHorizon.value).lerp(skyU.uTop.value, 0.35);
  seaU.uSunDir.value.copy(L.sunDir);
  seaU.uSunColor.value.copy(skyU.uSunColor.value);
  seaU.uFogColor.value.copy(scene.fog.color);
  seaU.uGloom.value = gloom;
  seaU.uNight.value = night;
  seaU.uRain.value = rainAmt;
  // 光
  const useMoon = day < 0.35;
  const ld = useMoon ? moonDir : L.sunDir;
  sun.position.copy(cam.target).addScaledVector(ld, 50);
  sun.target.position.copy(cam.target);
  {
    const size = Math.max(bbox.x1 - bbox.x0, bbox.z1 - bbox.z0) * 0.62 + 2.5;
    const sc = sun.shadow.camera;
    if (Math.abs(sc.right - size) > 0.3) {
      sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 5; sc.far = 110;
      sc.updateProjectionMatrix();
    }
  }
  if (useMoon) { sun.color.setRGB(0.6, 0.7, 1.0); sun.intensity = 0.55 * (1 - day / 0.35) * night; }
  else { sun.color.setRGB(1, lerp(0.95, 0.64, warm), lerp(0.88, 0.42, warm)); sun.intensity = lerp(2.7, 0.35, gloom) * smooth(0.35, 0.6, day); }
  hemi.color.setRGB(lerp(lerp(0.74, 1.0, warm), 0.3, night), lerp(lerp(0.84, 0.82, warm), 0.38, night), lerp(lerp(1.0, 0.72, warm), 0.62, night)).lerp(tc1.setRGB(0.82, 0.85, 0.88), gloom);
  hemi.groundColor.setRGB(lerp(0.5, 0.12, night), lerp(0.45, 0.13, night), lerp(0.36, 0.18, night));
  hemi.intensity = lerp(lerp(1.0, 0.8, warm), 0.75, night) + gloom * 0.5;
  scene.environmentIntensity = lerp(1, 0.2, night) * lerp(1, 0.75, gloom);
  const flash = bloom.state === 'trans' ? Math.sin(clamp((now - bloom.t0) / 3, 0, 1) * Math.PI) * 0.22 : 0;
  renderer.toneMappingExposure = lerp(1.0, 1.25, night) + gloom * 0.05 + flash;
  const win = 0.25 * gloom + 2.6 * night + 0.5 * warm;
  MAT.glass.emissiveIntensity = win;
  lampGlobeMat.emissiveIntensity = 0.1 + 3 * night;
  glowMat.opacity = 0.75 * night;
  car.headMat.emissiveIntensity = 0.4 + 2.5 * night + (car.honkT > 0 ? 3 : 0);
  lighthouse.lamp.material.emissiveIntensity = 0.3 + 3 * night;
  lighthouse.beam.material.uniforms.opacity.value = 0.35 * night;
  lighthouse.beam.rotation.y = now * 0.9;
  // 雨
  rainAmt = bloom.state === 'before' ? 1 : 1 - smooth(0, 2.2, now - bloom.t0);
  sound.ambient(now, rainAmt);
  const bt = bloom.state === 'before' ? 0 : now - bloom.t0;
  // 虹
  const ra = bt > 0 ? smooth(1.5, 5, bt) * (1 - smooth(26, 40, bt)) : 0;
  rainbow.visible = ra > 0.003;
  if (rainbow.visible) {
    rainbow.material.uniforms.uOp.value = ra * 0.5;
    // 町のむこうの海に立つ（ズームしても動かない）
    rainbow.position.lerp(rainbowAnchor.pos, rainbow.userData.init ? 1 - Math.exp(-dt * 2) : 1);
    const sc = lerp(rainbow.scale.x, rainbowAnchor.r, rainbow.userData.init ? 1 - Math.exp(-dt * 2) : 1);
    rainbow.scale.setScalar(sc);
    rainbow.userData.init = true;
    rainbow.lookAt(rainbowAnchor.eye.x, rainbow.position.y, rainbowAnchor.eye.z);
  }
  void dt;
}

// ================= 毎フレーム =================
let now = 0, last = performance.now();
const carRange = () => {
  let x0 = 1e9, x1 = -1e9;
  for (const c of cells.values()) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); }
  return { a: x0 - 1.1, b: x1 + 1.1 };
};
const LANE = 0.28;
function updateCar(dt) {
  const r = carRange();
  const prevPos = car.pos.clone();
  if (car.turn) {
    const t = car.turn;
    t.p += dt * 0.9;
    const ph = -Math.PI / 2 + Math.PI * Math.min(t.p, 1);
    const d = t.dir;
    car.pos.set(t.xe + d * 0.75 * Math.cos(ph), 0, ROAD_Z + d * LANE * Math.sin(ph));
    const tx = -d * 0.75 * Math.sin(ph), tz = d * LANE * Math.cos(ph);
    car.heading = Math.atan2(-tz, tx);
    car.speed = 0.8;
    if (t.p >= 1) { car.dir = -d; car.turn = null; car.pos.z = ROAD_Z - car.dir * LANE; car.heading = car.dir > 0 ? 0 : Math.PI; }
  } else {
    let goal = car.targetX != null ? car.targetX : (car.dir > 0 ? r.b : r.a);
    const ahead = (goal - car.pos.x) * car.dir;
    if (ahead < -0.3 && car.speed < 0.6) {
      car.turn = { p: 0, xe: car.pos.x, dir: car.dir };
    } else {
      const want = ahead > 0.05 ? Math.min(car.targetX != null ? 1.8 : 0.8, ahead * 1.4 + 0.15) : 0;
      car.speed = lerp(car.speed, want, 1 - Math.exp(-dt * (want < car.speed ? 3 : 1.6)));
      car.pos.x += car.dir * car.speed * dt;
      car.pos.z = lerp(car.pos.z, ROAD_Z - car.dir * LANE, 1 - Math.exp(-dt * 4));
      car.heading = car.dir > 0 ? 0 : Math.PI;
      if (ahead <= 0.05) {
        if (car.targetX != null) { car.hold += dt; if (car.hold > 2.5) car.targetX = null; }
        else if (car.speed < 0.1) car.turn = { p: 0, xe: car.pos.x, dir: car.dir };
      }
    }
  }
  const moved = car.pos.distanceTo(prevPos);
  car.dist += moved;
  for (const w of car.wheels) w.rotation.z = -car.dist / 0.1;
  const vel = moved / Math.max(dt, 1e-4);
  const acc = clamp((vel - car.lastVel) / Math.max(dt, 1e-4), -6, 6);
  car.lastVel = vel;
  // 磁石のふりこ
  const P = car.pend, g = 9.8, Lc = 0.4;
  P.v += (-(g / Lc) * Math.sin(P.a) + (acc / Lc) * Math.cos(P.a) * 0.6 - 1.4 * P.v) * dt;
  P.a += P.v * dt;
  const lat = car.turn ? 0.8 * 0.8 / 0.5 : 0;
  P.w += (-(g / Lc) * Math.sin(P.b) - (lat / Lc) * 0.5 - 1.4 * P.w) * dt;
  P.b += P.w * dt;
  car.magnet.rotation.set(P.b, 0, P.a);
  // クレーンの向き
  car.boomHold -= dt;
  if (car.boomHold < 0) car.boomT = Math.sin(now * 0.4) * 0.12;
  car.boomYaw = lerp(car.boomYaw, car.boomT, 1 - Math.exp(-dt * 5));
  car.boom.rotation.y = car.boomYaw;
  // 車体のゆれ
  car.bounce = Math.max(0, car.bounce - dt * 2.5);
  car.honkT = Math.max(0, car.honkT - dt);
  car.body.position.y = Math.sin(now * 18) * 0.004 * Math.min(car.speed, 1) + Math.sin(car.bounce * 12) * car.bounce * 0.04;
  car.body.rotation.z = -acc * 0.006;
  car.root.position.copy(car.pos);
  car.root.rotation.y = car.heading;
  // 部品の補充（荷台から磁石へ「カチッ」）
  for (const s of car.slots) {
    if (!s.part) {
      s.refill -= dt;
      if (s.refill <= 0) { attachPart(s); s.snap = 0; s.from = new THREE.Vector3(R() * 0.1, -0.25, R() * 0.1); sound.click(); }
    } else if (s.snap < 1) {
      s.snap = Math.min(1, s.snap + dt * 4);
      if (s.from) s.part.position.lerpVectors(s.from, s.pos, s.snap * s.snap);
    } else {
      s.part.position.copy(s.pos);
      s.part.rotation.x = s.part.userData.base.x + Math.sin(now * 7 + s.pos.x * 30) * 0.04 * (Math.abs(P.v) + 0.1);
    }
  }
}

let lastPopSound = 0;
function updateCells(dt) {
  let li = 0, gi = 0, pi = 0, qi = 0, fi = 0;
  for (const c of cells.values()) {
    // うまれる陸：海からせり上がる
    if (c.rise < 1) {
      const t = (now - c.born) / 0.7;
      if (t >= 0) {
        if (c.rise === 0 && t >= 0) { splashAt(new THREE.Vector3(c.x, SEA_Y, c.z), 0.5); }
        c.rise = Math.min(1, Math.max(t, 0.0001));
        if (c.rise >= 1) {
          landDirty = true;
          if (c.queued) { const q = c.queued; c.queued = 0; for (let i = 0; i < q; i++) if (c.h < MAXH) raise(c); }
          refreshGround();
        }
      }
    }
    const ry = c.rise >= 1 ? 0 : -1.4 * (1 - easeOutBack(Math.max(c.rise, 0)));
    if (c.rise > 0) {
      _o.position.set(c.x, ry, c.z); _o.rotation.set(0, 0, 0); _o.scale.set(1.004, 1, 1.004); _o.updateMatrix();
      landMesh.setMatrixAt(li++, _o.matrix);
    }
    // 地面の色（土 → 芝生・石だたみ）
    if (bloom.state === 'trans' && !c.sparked && c.gStart >= 0 && now >= c.gStart) {
      c.sparked = true;
      sparkleAt(_v.set(c.x, 0.3, c.z), 2);
      if (now - lastPopSound > 0.12) { lastPopSound = now; sound.pop(); }
    }
    if (c.gType === 'grass' || c.gType === 'pave') {
      const t = c.gStart >= 0 ? clamp((now - c.gStart) / 0.55, 0, 1) : 1;
      c.gT = t;
      if (t > 0 && c.rise >= 1) {
        const s = Math.max(0.001, easeOutBack(t));
        _o.position.set(c.x, c.gType === 'grass' ? 0.016 : 0.014, c.z); _o.rotation.set(0, 0, 0); _o.scale.set(s, 1, s); _o.updateMatrix();
        if (c.gType === 'grass') grassMesh.setMatrixAt(gi++, _o.matrix); else paveMesh.setMatrixAt(pi++, _o.matrix);
      }
    }
    // 花
    if (c.gType === 'grass' && c.flowers && c.gT > 0 && c.rise >= 1) {
      const s = easeOutBack(clamp(c.gT * 1.4 - 0.4, 0, 1));
      for (let i = 0; i < 6 && fi < 3000; i++) {
        if (s <= 0.001) break;
        _o.position.set(c.x + (hash3(c.x, c.z, 50 + i) - 0.5) * 0.85, 0.05, c.z + (hash3(c.x, c.z, 60 + i) - 0.5) * 0.85);
        _o.scale.setScalar(s); _o.rotation.set(0, 0, 0); _o.updateMatrix();
        flowerMesh.setMatrixAt(fi, _o.matrix);
        flowerMesh.setColorAt(fi, FLOWER_COLS[Math.floor(hash3(c.x, c.z, 70 + i) * FLOWER_COLS.length)]);
        fi++;
      }
    }
    // 水たまり
    if (c.puddle && c.rise >= 1) {
      let s = 1;
      if (bloom.state !== 'before') s = 1 - clamp((now - (c.gStart >= 0 ? c.gStart : now) + 0.3) / 0.6, 0, 1);
      if (s > 0.01 && c.h === 0) {
        _o.position.set(c.x + (hash3(c.x, c.z, 23) - 0.5) * 0.3, 0.004, c.z + (hash3(c.x, c.z, 24) - 0.5) * 0.3);
        _o.rotation.set(0, hash3(c.x, c.z, 25) * 3, 0);
        _o.scale.set(s * (0.5 + hash3(c.x, c.z, 26) * 0.4), 1, s * (0.35 + hash3(c.x, c.z, 27) * 0.3));
        _o.updateMatrix();
        puddleMesh.setMatrixAt(qi++, _o.matrix);
      }
    }
    // 家のぴょこん（ばね）
    if (c.group && !c.merged) {
      const P = c.pop;
      P.v += ((1 - P.s) * 140 - P.v * 11) * dt;
      P.s += P.v * dt;
      const sy = Math.max(0.01, P.s);
      const sxz = 1 + (1 - sy) * 0.35;
      c.group.scale.set(clamp(sxz, 0.85, 1.25), sy, clamp(sxz, 0.85, 1.25));
    }
  }
  landMesh.count = li; grassMesh.count = gi; paveMesh.count = pi; puddleMesh.count = qi; flowerMesh.count = fi;
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  landMesh.instanceMatrix.needsUpdate = true; grassMesh.instanceMatrix.needsUpdate = true;
  paveMesh.instanceMatrix.needsUpdate = true; puddleMesh.instanceMatrix.needsUpdate = true;
  if (landDirty) { landDirty = false; refreshEdges(); refreshBridges(false); }
  // 木・街灯
  for (const arr of [trees, lamps]) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const m = arr[i]; const u = m.userData;
      const c = u.cell;
      const ready = !u.dying && c.gStart >= 0 && now > c.gStart + 0.25;
      const tgt = u.dying ? 0 : ready ? (u.target || 1) : 0;
      u.s = lerp(u.s, tgt, 1 - Math.exp(-dt * 7));
      const s = u.s;
      m.scale.setScalar(Math.max(0.001, s));
      if (u.dying && s < 0.02) { world.remove(m); arr.splice(i, 1); }
    }
  }
  // 橋のぴょこん
  for (const b of bridges.values()) {
    b.v += ((1 - b.s) * 120 - b.v * 10) * dt; b.s += b.v * dt;
    b.group.scale.set(1, Math.max(0.01, b.s), 1);
  }
  for (let i = dyingBridges.length - 1; i >= 0; i--) {
    const b = dyingBridges[i];
    b.s -= dt * 5;
    b.group.scale.set(1, Math.max(0.01, b.s), 1);
    if (b.s <= 0) { buildingsRoot.remove(b.group); b.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); dyingBridges.splice(i, 1); }
  }
}

const smokeMat = dotMat(0xe9e9e6);
function updateAmbient(dt) {
  // けむり
  smokeMat.color.setScalar(lerp(0.92, 0.32, L.night));
  for (const e of smokeEmitters) {
    e.t -= dt;
    if (e.t <= 0) {
      e.t = 0.5 + R() * 0.5;
      if (!e.c.group) continue;
      const p = e.local.clone();
      p.x *= e.c.group.scale.x; p.y *= e.c.group.scale.y; p.z *= e.c.group.scale.z;
      p.add(e.c.group.position);
      spawnSprite(smokeMat, p, new THREE.Vector3(0.12 + R() * 0.05, 0.35 + R() * 0.1, (R() - 0.5) * 0.05), 3 + R(), 0.12, 0.65, { a0: 0.45 * (1 - L.night * 0.7) });
    }
  }
  // せんたくもの
  for (const m of laundryMeshes) m.rotation.x = 0.25 + Math.sin(now * 3.2 + m.userData.phase) * 0.25;
  // 船
  const bx = ((now * 0.55 + 30) % 90) - 45;
  boat.position.set(bx, SEA_Y + Math.sin(now * 1.3) * 0.05, -27 + Math.sin(now * 0.05) * 2);
  boat.rotation.set(Math.sin(now * 1.1) * 0.05, 0, Math.sin(now * 0.9) * 0.04);
  boat.userData.flag.rotation.y = Math.sin(now * 4) * 0.3;
  for (const b of buoys) { b.position.y = SEA_Y + Math.sin(now * 1.4 + b.userData.ph) * 0.06; b.rotation.z = Math.sin(now * 1.2 + b.userData.ph) * 0.15; }
  // かもめ
  for (const g of gulls) {
    g.visible = bloom.state !== 'before' && L.night < 0.5;
    if (!g.visible) continue;
    const u = g.userData;
    u.ph += u.sp * dt * (6 / u.r);
    const cx = cam.target.x + u.cx, cz = cam.target.z + u.cz;
    g.position.set(cx + Math.cos(u.ph) * u.r, u.h + Math.sin(now * 0.5 + u.r) * 0.4, cz + Math.sin(u.ph) * u.r * 0.6);
    const tx = -Math.sin(u.ph) * u.sp, tz = Math.cos(u.ph) * 0.6 * u.sp;
    g.rotation.set(0, Math.atan2(-tz, tx), Math.sign(u.sp) * 0.25);
    u.flap += dt * (Math.sin(now * 0.3 + u.r) > 0.3 ? 9 : 1.5);
    const fa = Math.sin(u.flap) * 0.55 + 0.1;
    for (const { w, s } of u.wings) w.rotation.x = -s * fa;
  }
  if (bloom.state === 'after' && R() < dt * 0.08) sound.gull();
}

function updateHint(dt) {
  const early = now < 70 && tapCount < 3;
  let op = 0;
  if (early && now - lastTapAt > 2.0 && flyers.length === 0) {
    if (!hintCell || hintCell.h > 0) {
      // まだ家のないマス
      const order = [[0, -2], [1, -2], [-1, -2], [0, -3], [2, -2], [-2, -3], [1, -3]];
      hintCell = null;
      for (const [x, z] of order) { const c = cells.get(key(x, z)); if (c && c.h === 0) { hintCell = c; break; } }
    }
    if (hintCell) {
      op = smooth(2.0, 2.8, now - lastTapAt);
      const ph = (now * 1.1) % 1;
      hint.position.set(hintCell.x, 0.05, hintCell.z);
      hint.scale.setScalar(0.6 + ph * 1.4);
      hint.material.opacity = op * (1 - ph) * 0.9;
      hintDot.position.set(hintCell.x, 0.05, hintCell.z);
      const press = Math.max(0, Math.sin(now * Math.PI * 2 * 1.1));
      hintDot.scale.setScalar(0.8 + press * 0.3);
      hintDot.material.opacity = op * 0.55;
      // しばらく何もしなければ、磁石カーがお手本を見せる
      if (now - lastTapAt > 7 && demoCount < 3) {
        demoCount++;
        lastTapAt = now - 1.0;
        launch(new THREE.Vector3(hintCell.x, hintCell.h * FH + 0.05, hintCell.z), 'build', hintCell);
      }
    }
  }
  if (!op) { hint.material.opacity = Math.max(0, hint.material.opacity - dt * 3); hintDot.material.opacity = Math.max(0, hintDot.material.opacity - dt * 3); }
}

// ================= はじまり =================
for (let x = -3; x <= 3; x++) for (let z = -4; z <= -1; z++) { const c = addLand(x, z, 0); c.rise = 1; c.born = -10; }
refreshGround();
refreshEdges();

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w / h < 1 ? 55 : 45;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// テスト用：URL に ?shot をつけると自動で操作（スクリーンショット用）
const auto = QS.has('auto') ? QS.get('auto') : null;
window.__game = { cells, raise: (x, z) => { const c = cells.get(key(x, z)); if (c) { raise(c); afterBuild(); } }, startBloom, setTime: (t) => { now = t; }, get now() { return now; }, skip: (sec) => { now += sec; }, tapWorld: (x, z) => { const v = new THREE.Vector3(x, 0, z).project(camera); tap((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight); }, addLand, bloom, cam, launch, camera, renderer, V3: THREE.Vector3 };

function step(dt) {
  now += dt;
  updateLighting(dt);
  updateCar(dt);
  updateFlyers(dt);
  updateCells(dt);
  updateChunks();
  updateSprites(dt);
  updateRings(dt);
  updateRain(dt);
  updateFish(dt);
  updateAmbient(dt);
  updateHint(dt);
  checkBloom();
  updateCamera(dt);
}
// 重い端末では解像度を少し下げる
const perf = { acc: 0, n: 0, pr: renderer.getPixelRatio(), checked: 0 };
function adapt(real) {
  if (QS.has('shot')) return;
  perf.acc += real; perf.n++;
  if (perf.n < 90) return;
  const avg = perf.acc / perf.n;
  perf.acc = 0; perf.n = 0;
  if (avg > 0.026 && perf.pr > 1) {
    perf.pr = Math.max(1, perf.pr - 0.35);
    renderer.setPixelRatio(perf.pr);
    renderer.setSize(innerWidth, innerHeight);
  } else if (avg > 0.04 && sun.shadow.mapSize.x > 1024) {
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.map?.dispose(); sun.shadow.map = null;
  }
}
function frame() {
  const t = performance.now();
  adapt(Math.min(0.2, (t - last) / 1000));
  const total = Math.min(0.05, (t - last) / 1000) * TIME_SCALE;
  last = t;
  const n = Math.max(1, Math.ceil(total / 0.034));
  for (let i = 0; i < n; i++) step(total / n);
  sky.position.copy(camera.position);
  seaU.uFogNear.value = scene.fog.near = cam.dist * 1.4;
  seaU.uFogFar.value = scene.fog.far = cam.dist * 5 + 80;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
void auto;
document.addEventListener('visibilitychange', () => { if (sound.ctx) { if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume(); } last = performance.now(); });
