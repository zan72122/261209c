// 空き缶のモデル（アルミ缶・缶コーヒー・食品缶）
import * as THREE from 'three';
import { canLabel, lidTexture } from './textures.js';

// 寸法は実物に合わせる（m）
export const CAN_TYPES = {
  soda:   { r: 0.033,  h: 0.122, mass: 0.015, freq: [1350, 1750], mat: 'alu' },
  coffee: { r: 0.0268, h: 0.104, mass: 0.030, freq: [1650, 2100], mat: 'steel' },
  food:   { r: 0.0378, h: 0.110, mass: 0.060, freq: [880, 1150],  mat: 'steel' },
};

export const DESIGNS = {
  soda: ['cider', 'orange', 'melon', 'peach', 'grape', 'lemon', 'stripe'],
  coffee: ['coffee_brown', 'coffee_navy'],
  food: ['tomato', 'corn', 'peachcan', 'mikan'],
};

const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

let shared = null;
function getShared() {
  if (shared) return shared;
  const lid = lidTexture();
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xdfe2e6, metalness: 1, roughness: 0.2, side: THREE.DoubleSide });
  const tin = new THREE.MeshPhysicalMaterial({ color: 0xcfd2d6, metalness: 1, roughness: 0.28, side: THREE.DoubleSide });
  const tinInside = new THREE.MeshPhysicalMaterial({ color: 0xe2d6b8, metalness: 1, roughness: 0.22, side: THREE.DoubleSide });
  const lidMat = new THREE.MeshPhysicalMaterial({ map: lid, metalness: 1, roughness: 0.24, color: 0xffffff });

  const geo = {};
  // ---- アルミ缶 350ml
  {
    const T = CAN_TYPES.soda;
    geo.soda = {
      body: new THREE.CylinderGeometry(T.r, T.r, 0.091, 64, 1, true).translate(0, 0.012 + 0.0455, 0),
      neck: lathe([[0.033, 0.103], [0.0329, 0.1055], [0.0322, 0.1085], [0.0306, 0.1115], [0.0287, 0.1140], [0.0272, 0.1158],
        [0.0270, 0.1172], [0.0275, 0.1188], [0.0276, 0.1206], [0.0268, 0.1219], [0.0257, 0.1214], [0.0251, 0.1192], [0.0247, 0.1183]]),
      bottom: lathe([[0.0, 0.0088], [0.010, 0.0083], [0.018, 0.0066], [0.0228, 0.0038], [0.0242, 0.0012], [0.0256, 0.0],
        [0.0272, 0.0009], [0.0296, 0.0038], [0.0316, 0.0078], [0.0327, 0.0105], [0.033, 0.012]]),
      lid: new THREE.CircleGeometry(0.0248, 40).rotateX(-Math.PI / 2).translate(0, 0.1183, 0),
    };
  }
  // ---- 缶コーヒー 185g（スチール）
  {
    const T = CAN_TYPES.coffee;
    geo.coffee = {
      body: new THREE.CylinderGeometry(T.r - 0.0003, T.r - 0.0003, 0.088, 56, 1, true).translate(0, 0.0075 + 0.044, 0),
      neck: lathe([[0.0265, 0.0955], [0.0262, 0.0985], [0.0250, 0.1005], [0.0256, 0.1016], [0.0266, 0.1022], [0.0268, 0.1034],
        [0.0262, 0.1040], [0.0250, 0.1036], [0.0245, 0.1022], [0.0240, 0.1015]]),
      bottom: lathe([[0.0, 0.0030], [0.020, 0.0028], [0.0245, 0.0018], [0.0258, 0.0], [0.0268, 0.0008], [0.0269, 0.0042],
        [0.0265, 0.0062], [0.0265, 0.0075]]),
      lid: new THREE.CircleGeometry(0.0241, 40).rotateX(-Math.PI / 2).translate(0, 0.1015, 0),
    };
  }
  // ---- 食品缶（ふたを開けた缶詰）
  {
    const T = CAN_TYPES.food;
    const pts = [[0.0, 0.0032], [0.030, 0.0032], [0.0340, 0.0028], [0.0365, 0.0005], [0.0374, 0.0], [0.0379, 0.0016],
      [0.0379, 0.0056], [0.0369, 0.0074], [0.0369, 0.0102]];
    // 胴のビード（ラベルに隠れる部分）
    for (let y = 0.012; y < 0.098; y += 0.006) pts.push([0.0366, y], [0.0369, y + 0.003]);
    pts.push([0.0369, 0.1004], [0.0369, 0.1030], [0.0379, 0.1046], [0.0379, 0.1084], [0.0372, 0.1100], [0.0362, 0.1096],
      [0.0356, 0.1076]);
    const inner = [[0.0356, 0.1074], [0.0356, 0.0070], [0.0345, 0.0052], [0.030, 0.0046], [0.0, 0.0046]];
    geo.food = {
      shell: lathe(pts, 56),
      inner: lathe(inner, 56),
      body: new THREE.CylinderGeometry(0.03725, 0.03725, 0.088, 64, 1, true).translate(0, 0.0105 + 0.044, 0),
    };
  }
  shared = { geo, alu, tin, tinInside, lidMat, labelCache: new Map() };
  return shared;
}

function labelMaterial(type, design) {
  const S = getShared();
  const key = type + ':' + design;
  if (S.labelCache.has(key)) return S.labelCache.get(key);
  const { map, metal } = canLabel(design);
  let m;
  if (type === 'food') {
    m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.62, metalness: 0, sheen: 0.2, sheenRoughness: 0.8 });
  } else {
    m = new THREE.MeshPhysicalMaterial({
      map, metalnessMap: metal, metalness: 1, roughness: 0.3,
      clearcoat: 1, clearcoatRoughness: 0.12,
    });
  }
  S.labelCache.set(key, m);
  return m;
}

// 缶1本の見た目を作る（原点=底面中心）
export function buildCanMesh(type, design) {
  const S = getShared();
  const g = new THREE.Group();
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const G = S.geo[type];
  if (type === 'food') {
    add(G.shell, S.tin);
    add(G.inner, S.tinInside);
    add(G.body, labelMaterial(type, design));
  } else {
    const metal = type === 'soda' ? S.alu : S.tin;
    add(G.body, labelMaterial(type, design));
    add(G.neck, metal);
    add(G.bottom, metal);
    add(G.lid, S.lidMat);
  }
  return g;
}

// 缶の高さ y での外半径（積み上げ・接触用の近似）
export function radiusAt(type) {
  return CAN_TYPES[type].r;
}
