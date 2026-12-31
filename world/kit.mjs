// 3D 공용 도구: 색, 재질, 둥근 도형, 색칠, 합치기.
// 세계(world.mjs)와 모델 공방(models/*)이 함께 쓴다. 있는 함수의 이름과 쓰임은 바꾸지 않고 더하기만 한다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// 색은 다섯 갈래 안에서만 고른다: 섬 색(지붕), 풀·나무, 흙·나무·벽, 바다, 불빛.
export const PAL = {
  island: { A: '#E8833A', B: '#4C86D9', C: '#2F7D4F', D: '#9A5BB5' },
  roof: {
    A: ['#E8833A', '#DE7430', '#F0954E', '#CF6829'],
    B: ['#4C86D9', '#4179CB', '#5F97E4', '#386CB8'],
    C: ['#3C9160', '#2F7D4F', '#4AA370', '#276B43'],
    D: ['#A768C2', '#9A5BB5', '#B67DD0', '#864CA1'],
  },
  grass: ['#8CC152', '#7DB648', '#A0CE63', '#6FA83F'],
  leaf: ['#5FA24B', '#4C8F43', '#79B857', '#3F7D3D'],
  blossom: ['#F4A9C4', '#EE93B4', '#FAC3D6', '#E37FA4'],
  wheat: ['#F0C24B', '#E3AE36', '#F8D670', '#D39A2A'],
  cotton: ['#FFFFFF', '#F4F1EA', '#E6EEF5'],
  sand: ['#EBD3A0', '#E2C68E', '#F3E0B8', '#D4B479'],
  soil: ['#C79A62', '#B88850', '#D6AD78', '#9C713F'],
  wood: ['#A06A3C', '#8B5830', '#B87F4C', '#6F4526'],
  plaster: ['#F6E9CF', '#EEDDBD', '#FBF2DF'],
  stone: ['#9BA0A3', '#868C90', '#B2B7B9', '#747A7E'],
  basalt: ['#8B857D', '#7B756E', '#9A938A', '#6E6963'], // 검은 돌(제주 돌담). 그늘에서 더 어두워지므로 조금 밝게 둔다
  brick: ['#C4614A', '#B4553F', '#D3745B', '#9E4835'],
  metal: ['#8FA3AD', '#7A8F9A', '#B6C5CC'],
  cloth: { red: '#D9534A', white: '#FBF7EF', sky: '#8CC7E8', yellow: '#F6C445', mint: '#8FD3C1', navy: '#33466B', pink: '#F2A7BD' },
  skin: ['#F6CFAE', '#EDBB94', '#D9A07A', '#B97F5C'],
  hair: ['#5B3A26', '#2C2622', '#8A5A36', '#EDE7DF'],
  sea: { shallow: '#A9E8DA', mid: '#5CC2C7', deep: '#2E8FA8', foam: '#FFFFFF' },
  glow: '#FFC970',
  ink: '#24324A',
};

export const rngOf = (seed = 1) => {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const pick = (list, rand) => list[Math.floor(rand() * list.length) % list.length];

// ── 재질 ─────────────────────────────────────────────────────────────
// 대부분의 모델은 꼭짓점 색 + 재질 하나(toy)로 그린다. 그래야 한 섬의 건물을 통째로 합칠 수 있다.
// 가장자리에 옅은 하늘빛을 더해 말랑한 점토·펠트처럼 보이게 한다.
function softEdge(material, strength) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEdge = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uEdge;')
      .replace(
        '#include <opaque_fragment>',
        `float edge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
        outgoingLight += diffuseColor.rgb * edge * uEdge + vec3(0.62, 0.78, 0.95) * edge * uEdge * 0.18;
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `soft-edge-${strength}`;
  return material;
}
const shared = {};
export const MAT = {
  get toy() {
    return (shared.toy ??= softEdge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }), 0.55));
  },
  get glossy() {
    return (shared.glossy ??= softEdge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 }), 0.4));
  },
  // 불 켜진 창, 등불. 색은 꼭짓점 색을 그대로 빛으로 쓴다.
  get glow() {
    return (shared.glow ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  },
  // 가벼운 화면용
  get plain() {
    return (shared.plain ??= new THREE.MeshLambertMaterial({ vertexColors: true }));
  },
};

// ── 도형 ─────────────────────────────────────────────────────────────
export const rbox = (w, h, d, r = 0.12, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
export const ball = (r = 0.5, detail = 2) => new THREE.IcosahedronGeometry(r, detail);
export const orb = (r = 0.5, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
export const cone = (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg);
export const torus = (r, tube, seg = 24, tubeSeg = 10, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, tubeSeg, seg, arc);
// 위아래 모서리를 둥글린 기둥
export const drum = (rTop, rBottom, h, { bevel = 0.06, seg = 18 } = {}) => {
  const b = Math.min(bevel, h / 2.1, rTop * 0.9, rBottom * 0.9);
  const pts = [new THREE.Vector2(0, -h / 2)];
  for (let i = 0; i <= 3; i++) {
    const t = (i / 3) * (Math.PI / 2);
    pts.push(new THREE.Vector2(rBottom - b + Math.sin(t) * b, -h / 2 + b - Math.cos(t) * b));
  }
  for (let i = 0; i <= 3; i++) {
    const t = (i / 3) * (Math.PI / 2);
    pts.push(new THREE.Vector2(rTop - b + Math.cos(t) * b, h / 2 - b + Math.sin(t) * b));
  }
  pts.push(new THREE.Vector2(0, h / 2));
  return new THREE.LatheGeometry(pts, seg);
};
export const capsule = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 6, seg);
export const lathe = (points, seg = 20) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// ── 놓기와 색칠 ───────────────────────────────────────────────────────
const M = new THREE.Matrix4();
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
export function at(geometry, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
  const v = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  geometry.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), v));
  return geometry;
}

// 색칠: 한 가지 색에 위는 밝게 아래는 어둡게(shade), 꼭짓점마다 조금씩 다르게(jitter).
export function paint(geometry, color, { shade = 0.16, jitter = 0.025, seed = 1, top = null } = {}) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const base = new THREE.Color(color);
  const upper = top ? new THREE.Color(top) : null;
  const out = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const span = Math.max(1e-4, max.y - min.y);
  const seen = new Map();
  const rand = rngOf(seed);
  for (let i = 0; i < pos.count; i++) {
    const h = (pos.getY(i) - min.y) / span;
    c.copy(base);
    if (upper) c.lerp(upper, h);
    // 같은 자리의 꼭짓점은 같은 값을 쓴다(모서리가 갈라져 보이지 않게)
    let j = 0;
    if (jitter) { // 1cm까지 같은 자리를 수 하나로(글자로 만들면 느린 기기에서 섬 짓는 시간의 10%를 여기서 쓴다)
      const key = ((Math.round(pos.getX(i) * 100) + 32768) * 65536 + Math.round(pos.getY(i) * 100) + 32768) * 65536 + Math.round(pos.getZ(i) * 100);
      j = seen.get(key);
      if (j === undefined) seen.set(key, (j = (rand() - 0.5) * 2 * jitter));
    }
    const facing = nor ? nor.getY(i) * 0.05 : 0;
    const k = 1 - shade / 2 + shade * h + j + facing;
    out[i * 3] = c.r * k;
    out[i * 3 + 1] = c.g * k;
    out[i * 3 + 2] = c.b * k;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geometry;
}

// 합치기: 색칠한 도형들을 하나로. uv가 모두 있으면 남기고, 하나라도 없으면 뺀다.
export function merge(list) {
  const flat = list.flat(Infinity).filter(Boolean);
  if (!flat.length) return new THREE.BufferGeometry();
  const keepUv = flat.every((g) => g.attributes.uv);
  const ready = flat.map((g) => {
    const one = g.index ? g.toNonIndexed() : g;
    if (!one.attributes.color) paint(one, '#ffffff');
    for (const name of Object.keys(one.attributes)) {
      if (!['position', 'normal', 'color'].includes(name) && !(name === 'uv' && keepUv)) one.deleteAttribute(name);
    }
    one.morphAttributes = {};
    return one;
  });
  const merged = mergeGeometries(ready, false);
  merged.computeBoundingSphere();
  return merged;
}

// 여러 부분을 재질별로 합쳐 Group 하나로: solid(toy), shiny(glossy), glow
export function build({ solid = [], shiny = [], glow = [] }, { cast = true, receive = true } = {}) {
  const group = new THREE.Group();
  for (const [list, material, shadow] of [
    [solid, MAT.toy, true],
    [shiny, MAT.glossy, true],
    [glow, MAT.glow, false],
  ]) {
    if (!list.flat(Infinity).filter(Boolean).length) continue;
    const mesh = new THREE.Mesh(merge(list), material);
    mesh.castShadow = cast && shadow;
    mesh.receiveShadow = receive && shadow;
    group.add(mesh);
  }
  return group;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t) => t * t * (3 - 2 * t);
export { THREE };
