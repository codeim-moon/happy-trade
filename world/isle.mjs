// 섬 하나 짓기: 땅, 건물과 소품(재질별로 한 덩어리로 합침), 나무와 밭, 걷는 길, 누를 수 있는 대상, 지진 모습.
import * as THREE from 'three';
import { MAT, PAL, merge, paint, at, rbox, rngOf } from './kit.mjs';
import { LOT, BRIDGE_LINK, lookoutOf, CENTER, DECK, GROVE, layoutOf, heightAt, forward, mooring, dNorm, RAIL, MASSIF, keepClear } from './geo.mjs';
import { buildTerrainGeometry, makeTerrainMaterial, setGroundClimate, buildDecor, buildCrack } from './terrain.mjs';
import { plantIsland, plantGrove, plantPark, addRoundTree, addFruitTree, addConifer, addPalm } from './plants.mjs';
import { Occupancy, createNav } from './walk.mjs';
import { buildMassif } from './mountain.mjs';

const HOLE = /* glsl */ `
if (uHole.z > 0.0 || uNear > 0.0) {
  vec2 hp = mod(floor(gl_FragCoord.xy), 4.0); // 4x4 고른 무늬. 제멋대로 찍은 점은 고장 난 화면처럼 보인다
  vec2 hq = floor(hp * 0.5);
  vec2 hs = mod(hp, 2.0);
  float hn = (4.0 * (2.0 * abs(hs.x - hs.y) + hs.y) + 2.0 * abs(hq.x - hq.y) + hq.y + 0.5) / 16.0;
  if (uNear > 0.0 && hn >= smoothstep(uNear * 0.9, uNear, 1.0 / gl_FragCoord.w)) discard;
  if (uHole.z > 0.0 && gl_FragCoord.z < uHole.w) {
    vec2 hd = (gl_FragCoord.xy - uHole.xy) / uHole.z;
    hd.y *= 0.72;
    float hr = length(hd);
    if (hr < 1.0 && hn > smoothstep(0.5, 1.0, hr) + 0.08) discard;
  }
}`;

const SHADE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // 그림자만 만드는 것

// 공용 재질에 "주인공이 가려지면 동그랗게 뚫리는 창"을 더한 것. 섬의 움직이지 않는 것들이 쓴다.
// 추운 곳: 지붕처럼 높고 위를 보는 면에 눈이 얹힌다(땅에서 1.5m 아래는 그대로 둔다. 가게에 놓인 물건과 울타리는 덮지 않는다)
const SNOW_VERT = /* glsl */ `#include <begin_vertex>
{
  vec4 snowAt = modelMatrix * vec4(transformed, 1.0);
  vSnow = vec3(normalize(mat3(modelMatrix) * objectNormal).y, snowAt.y, snowAt.x * 1.7 + snowAt.z * 2.3);
}`;
const SNOW_FRAG = /* glsl */ `#include <color_fragment>
{
  float snowK = smoothstep(0.38, 0.7, vSnow.x + 0.07 * sin(vSnow.z)) * smoothstep(2.55, 3.3, vSnow.y + 0.12 * sin(vSnow.z * 0.6));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.86, 0.93), snowK);
}`;

// 고화질의 건물·소품: 매끈한 단색 면에 넓은 얼룩과 위아래로 긴 잔결을 옅게 입힌다(가벼운 화면 재질에는 넣지 않는다)
const GRAIN_HEAD = /* glsl */ `#include <common>
varying vec3 vGrain;
float grHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(grHash(i), grHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(grHash(i + vec3(0.0, 1.0, 0.0)), grHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(grHash(i + vec3(0.0, 0.0, 1.0)), grHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(grHash(i + vec3(0.0, 1.0, 1.0)), grHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}`;
const GRAIN_FRAG = /* glsl */ `#include <color_fragment>
{
  float grNear = 1.0 - smoothstep(14.0, 42.0, length(vViewPosition));
  float grFine = grNear > 0.01 ? grNoise(vGrain * vec3(12.0, 4.0, 12.0)) - 0.5 : 0.0;
  diffuseColor.rgb *= 1.0 + (grNoise(vGrain * 1.6 + 3.0) - 0.5) * 0.15 + grFine * 0.15 * grNear;
}`;

export function makeSkins(shared) {
  // hi: 고화질에서만 쓰는 재질(구름 그림자, 창·등불 빛 번짐을 look.mjs의 shared.hiSkin이 더한다)
  const hole = (base, key, snow = false, hi = false) => {
    const material = base.clone();
    const prev = base.onBeforeCompile;
    const grain = base === MAT.toy || base === MAT.glossy;
    material.onBeforeCompile = (shader, renderer) => {
      prev?.call(base, shader, renderer);
      shader.uniforms.uHole = shared.uHole;
      shader.uniforms.uNear = shared.uNear;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uHole;\nuniform float uNear;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${HOLE}`);
      if (grain) {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = transformed;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', GRAIN_HEAD).replace('#include <color_fragment>', GRAIN_FRAG);
      }
      if (hi) shared.hiSkin?.(shader, base === MAT.glow);
      if (!snow) return;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnow;').replace('#include <begin_vertex>', SNOW_VERT);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnow;').replace('#include <color_fragment>', SNOW_FRAG);
    };
    material.customProgramCacheKey = () => `hole-${key}${snow ? '-snow' : ''}${hi ? '-hi' : ''}`;
    return material;
  };
  const toy = hole(MAT.toy, 'toy', false, true);
  const glossy = hole(MAT.glossy, 'glossy', false, true);
  const glow = hole(MAT.glow, 'glow');
  const plain = hole(MAT.plain, 'plain');
  const toySnow = hole(MAT.toy, 'toy', true, true);
  const glossySnow = hole(MAT.glossy, 'glossy', true, true);
  const plainSnow = hole(MAT.plain, 'plain', true);
  const glowHi = hole(MAT.glow, 'glow', false, true);
  const plainHi = hole(MAT.plain, 'plain', false, true);
  const plainSnowHi = hole(MAT.plain, 'plain', true, true);
  const glass = new Map();
  // 주인공만: 해 쪽 테두리에 따뜻한 빛이 걸려 배경에 묻히지 않는다(모든 물건에 있는 옅은 하늘빛 테두리에 더한다)
  const rim = (base) => {
    const material = base.clone();
    material.onBeforeCompile = (shader, renderer) => {
      base.onBeforeCompile?.(shader, renderer);
      shader.uniforms.uSunDir = shared.uSunDir;
      shader.uniforms.uSunCol = shared.uSunCol;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunDir, uSunCol;').replace('#include <opaque_fragment>', `{
          float side = smoothstep(-0.25, 0.5, dot(normalize(normal), normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz)));
          float thin = smoothstep(0.4, 0.9, 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0));
          outgoingLight += uSunCol * side * thin * 0.9;
        }
        #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `${base.customProgramCacheKey()}-rim`;
    return material;
  };
  return {
    // 연구소 유리 지붕처럼 비치는 재질도 같은 창을 쓴다
    glassOf: (base) => glass.get(base) ?? glass.set(base, hole(base, 'glass')).get(base),
    high: new Map([[MAT.toy, toy], [MAT.glossy, glossy], [MAT.glow, glowHi], [MAT.plain, plainHi]]),
    light: new Map([[MAT.toy, plain], [MAT.glossy, plain], [MAT.glow, glow], [MAT.plain, plain]]),
    // 추운 섬의 건물과 나무 속이 쓰는 것
    snow: {
      high: new Map([[MAT.toy, toySnow], [MAT.glossy, glossySnow], [MAT.glow, glowHi], [MAT.plain, plainSnowHi]]),
      light: new Map([[MAT.toy, plainSnow], [MAT.glossy, plainSnow], [MAT.glow, glow], [MAT.plain, plainSnow]]),
    },
    person: { high: new Map(), light: new Map([[MAT.toy, MAT.plain], [MAT.glossy, MAT.plain]]) },
    hero: { high: new Map([[MAT.toy, rim(MAT.toy)], [MAT.glossy, rim(MAT.glossy)]]), light: new Map([[MAT.toy, MAT.plain], [MAT.glossy, MAT.plain]]) },
  };
}
export function applySkin(root, table) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    const base = node.userData.kit ?? node.material;
    if (!node.userData.kit && ![MAT.toy, MAT.glossy, MAT.glow, MAT.plain].includes(base)) return;
    node.userData.kit = base;
    node.material = table.get(base) ?? base;
  });
}
export function shadows(root, cast = true, receive = true) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    const glow = (node.userData.kit ?? node.material) === MAT.glow;
    node.castShadow = cast && !glow;
    node.receiveShadow = receive && !glow;
  });
}

const FLAGS = ['dynamic', 'spin', 'sway', 'anim', 'animate', 'keep', 'moving', 'update', 'tick'];
function isDynamic(node, root) {
  for (let n = node; n; n = n.parent) {
    const u = n.userData;
    if (u && n !== root && FLAGS.some((k) => u[k])) return true;
    if (n === root) break;
  }
  return false;
}

// 여러 모델의 움직이지 않는 조각을 재질별로 하나씩으로 합친다. 합친 조각은 원래 모델에서 숨긴다.
export function bake(models, inverse, extra = []) {
  const lists = new Map([[MAT.toy, [...extra]], [MAT.glossy, []], [MAT.glow, []]]);
  const m = new THREE.Matrix4();
  for (const model of models) {
    model.updateMatrixWorld(true);
    model.traverse((node) => {
      if (!node.isMesh || node.isInstancedMesh || node.isSkinnedMesh || !node.visible) return;
      const base = node.userData.kit ?? node.material;
      const list = lists.get(base === MAT.plain ? MAT.toy : base);
      if (!list || isDynamic(node, model)) return;
      const g = node.geometry.clone();
      g.applyMatrix4(m.multiplyMatrices(inverse, node.matrixWorld));
      list.push(g);
      node.visible = false;
      node.userData.baked = true;
    });
  }
  const out = [];
  for (const [material, list] of lists) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(merge(list), material);
    mesh.userData.kit = material;
    out.push(mesh);
  }
  return out;
}

// 멀리서 볼 때 쓰는 거친 모양: 꼭짓점을 칸에 모으고, 납작해진 세모는 버린다(둥근 모서리의 잔 세모가 사라진다)
export function coarse(geometry, cell = 0.16) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = src.attributes.position.array;
  const count = pos.length / 3;
  const keys = new Int32Array(count);
  const sums = new Map();
  for (let i = 0; i < count; i++) {
    const kx = (Math.round(pos[i * 3] / cell) + 512) & 1023;
    const ky = (Math.round(pos[i * 3 + 1] / cell) + 512) & 1023;
    const kz = (Math.round(pos[i * 3 + 2] / cell) + 512) & 1023;
    const key = kx | (ky << 10) | (kz << 20);
    keys[i] = key;
    let s = sums.get(key);
    if (!s) sums.set(key, (s = [0, 0, 0, 0]));
    s[0] += pos[i * 3];
    s[1] += pos[i * 3 + 1];
    s[2] += pos[i * 3 + 2];
    s[3]++;
  }
  const keep = [];
  for (let t = 0; t + 2 < count; t += 3) if (keys[t] !== keys[t + 1] && keys[t + 1] !== keys[t + 2] && keys[t] !== keys[t + 2]) keep.push(t);
  const out = new THREE.BufferGeometry();
  const p = new Float32Array(keep.length * 9);
  for (let n = 0; n < keep.length; n++) {
    for (let v = 0; v < 3; v++) {
      const s = sums.get(keys[keep[n] + v]);
      p[n * 9 + v * 3] = s[0] / s[3];
      p[n * 9 + v * 3 + 1] = s[1] / s[3];
      p[n * 9 + v * 3 + 2] = s[2] / s[3];
    }
  }
  out.setAttribute('position', new THREE.BufferAttribute(p, 3));
  for (const name of Object.keys(src.attributes)) {
    if (name === 'position') continue;
    const a = src.attributes[name];
    const size = a.itemSize;
    const arr = new a.array.constructor(keep.length * 3 * size);
    for (let n = 0; n < keep.length; n++) arr.set(a.array.subarray(keep[n] * size, (keep[n] + 3) * size), n * 3 * size);
    out.setAttribute(name, new THREE.BufferAttribute(arr, size, a.normalized));
  }
  return out;
}
// 모델의 메시마다 가까이·멀리 두 모양을 마련해 둔다 / 골라 끼운다
export function lodify(root, cell = 0.2) {
  root.traverse((node) => {
    if (!node.isMesh || node.isInstancedMesh || node.isSkinnedMesh || node.userData.lod || node.userData.baked) return;
    const g = node.geometry;
    const n = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
    if (n < 150) return;
    node.userData.lod = { full: g, far: coarse(g, cell) };
  });
  return root;
}
// lod.light: 가벼운 화면에서는 가까이서도 거친 모양을 쓴다(양)
export function setDetail(root, far, light = false) {
  root.traverse((node) => {
    const lod = node.userData?.lod;
    if (lod) node.geometry = far || (light && lod.light) ? lod.far : lod.full;
  });
}

// 움직이는 조각(풍차 날개, 깃발…)이 스스로 움직이게 하는 함수를 모은다
export function collectTickers(root, into) {
  root.traverse((node) => {
    const fn = node.userData?.update ?? node.userData?.tick;
    if (typeof fn === 'function') into.push((dt, t) => fn.call(node.userData, dt, t, node));
    else if (node.userData?.spin) into.push((dt) => (node.rotation[node.userData.axis ?? 'z'] += dt * (typeof node.userData.spin === 'number' ? node.userData.spin : 0.9)));
  });
}

const SIGN_AT = 4.3; // 못 지은 것의 팻말이 서는 곳: 건물과 앞줄 사이 마당
let ghosts = null;
function ghostMaterials() {
  const see = (opacity, color) => new THREE.MeshLambertMaterial({ vertexColors: true, color, transparent: true, opacity, depthWrite: false, emissive: '#5b7f96', emissiveIntensity: 0.35 });
  return { depth: new THREE.MeshBasicMaterial({ colorWrite: false }), clear: see(0.66, '#f2fbff'), faint: see(0.3, '#e8f4fb') };
}
function stakes(w, d) {
  const rand = rngOf(w * 10 + d);
  const parts = [];
  const hx = w / 2;
  const hz = d / 2;
  const box = (bw, bh, bd) => new THREE.BoxGeometry(bw, bh, bd);
  for (const [x, z] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]) parts.push(paint(at(new THREE.CylinderGeometry(0.075, 0.095, 0.95, 6), x, 0.45, z, { rz: (rand() - 0.5) * 0.1, rx: (rand() - 0.5) * 0.1 }), PAL.wood[1], { shade: 0.3 }));
  for (const [x, z, len, ry] of [[0, -hz, w, Math.PI / 2], [0, hz, w, Math.PI / 2], [-hx, 0, d, 0], [hx, 0, d, 0]]) parts.push(paint(at(box(0.05, 0.05, len), x, 0.7, z, { ry }), PAL.cloth.white, { shade: 0 }));
  // 쌓아 둔 널빤지와 작은 깃발
  for (let i = 0; i < 4; i++) parts.push(paint(at(box(0.36, 0.1, 2.3), -0.5 + (i % 2) * 0.4, 0.07 + Math.floor(i / 2) * 0.11, 0.2, { ry: 0.5 + (rand() - 0.5) * 0.15 }), PAL.wood[i % 3], { shade: 0.15 }));
  const flags = Math.round(w / 1.6);
  for (let i = 0; i < flags; i++) parts.push(paint(at(box(0.02, 0.2, 0.2), -hx + ((i + 0.5) * w) / flags, 0.58, hz, { ry: Math.PI / 2 }), i % 2 ? PAL.cloth.yellow : PAL.cloth.red, { shade: 0 }));
  return merge(parts);
}

const TYPES = ['granny', 'boy', 'uncle', 'girl', 'auntie', 'bro', 'grandpa', 'sis'];

export function buildIsland(id, ctx) {
  const { M, shared, skins, materials } = ctx;
  const layout = layoutOf(id);
  const s = layout.side;
  const group = new THREE.Group();
  group.name = `island-${id}`;
  group.position.set(CENTER[id][0], 0, CENTER[id][1]);
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const Y = (x, z) => heightAt(id, x, z);
  const plant = new Occupancy(); // 심을 때 비워 둘 곳
  const solid = new Occupancy(); // 걸을 때 막는 것
  const tall = []; // 주인공을 가릴 수 있는 큰 것들
  const tickers = [];
  const smokes = [];
  const isle = { id, layout, group, solid, tall, tickers, smokes, slots: [], residents: [], extras: [], blockers: [], broken: false, shown: {} };
  isle.climate = ctx.climate?.(id) ?? 'mild';
  // 이 섬이 쓰는 재질 표: 추운 섬은 높은 곳 윗면에 눈이 얹히는 것을 쓴다
  const skinOf = (mode = ctx.mode()) => (isle.climate === 'cold' ? skins.snow : skins)[mode];
  isle.skin = skinOf;

  // 건물 크기 배율(집·작업장·공장·연구소에만 쓴다. 소품과 선착장은 그대로)
  const K = ctx.buildScale ?? 1;
  isle.buildScale = K;
  // 공장·연구소 터의 줄 친 자리. 새 땅은 건물 둘레에 마당이 남게 더 넓다
  const lot = id === 'N' ? LOT : { w: 6.2, d: 5.2 };
  const sizeOf = (obj, fallback) => (obj.userData?.size ?? fallback).map((v) => v * obj.scale.x);
  const topOf = (obj, fallback) => (obj.userData?.anchor ?? fallback) * obj.scale.x;
  const put = (obj, p, lift = 0) => {
    obj.position.set(p.x, Y(p.x, p.z) + lift, p.z);
    obj.rotation.y = p.ry ?? 0;
    group.add(obj);
    return obj;
  };
  const building = (obj, p, fallback, tag) => {
    put(obj, p);
    obj.scale.setScalar(K);
    const [w, d] = sizeOf(obj, fallback);
    plant.rect(p.x, p.z, w / 2 + 0.7, d / 2 + 0.7, p.ry, tag);
    solid.rect(p.x, p.z, w / 2 + 0.1, d / 2 + 0.1, p.ry, tag);
    tall.push({ x: p.x, z: p.z, r: Math.hypot(w, d) * 0.36, room: 2.6, bottom: 0, top: Y(p.x, p.z) + topOf(obj, 6) - 0.6 });
    for (const v of obj.userData?.smoke ?? []) smokes.push({ obj, at: v.clone ? v.clone() : new THREE.Vector3(...v), size: 0.42 * K });
    return obj;
  };

  // 건물
  const statics = [];
  // 작업장은 그 섬의 물건이 바뀌면 다시 지으므로 섬 덩어리에 합치지 않는다
  isle.workshop = layout.workshop && building(M.buildWorkshop(id, ctx.icon?.(id)), layout.workshop, [6, 5], 'workshop');
  isle.icon = ctx.icon?.(id);
  isle.houses = layout.houses.map((h, i) => building(M.buildHouse({ island: id, variant: i }), h, [7, 6], `house-${i}`));
  statics.push(...isle.houses);
  isle.board = put(M.buildProp('board', { island: id }), layout.board);
  plant.circle(layout.board.x, layout.board.z, 1.3, 'board');
  solid.circle(layout.board.x, layout.board.z, 0.75, 'board');
  statics.push(isle.board);

  // 길, 광장, 밭, 터, 주민 자리, 선착장 비탈은 비워 둔다
  plant.circle(layout.plaza.x, layout.plaza.z, layout.plaza.r + 0.4, 'plaza');
  for (const [x1, z1, x2, z2] of layout.paths) plant.segment(x1, z1, x2, z2, 1.55, 'path');
  plant.segment(layout.dock.base[0] * 0.72, layout.dock.base[1] * 0.72, layout.dock.base[0], layout.dock.base[1], 2.6, 'path');
  const f = layout.field;
  const crop = layout.theme === 'field' || layout.theme === 'pasture';
  if (crop) {
    plant.rect(f.x, f.z, f.hx + 0.9, f.hz + 0.9, 0, 'field');
    solid.rect(f.x, f.z, f.hx + 0.45, f.hz + 0.45, 0, 'field');
  }
  for (const [x1, z1, x2, z2] of layout.walls) {
    plant.segment(x1, z1, x2, z2, 0.6, 'wall');
    solid.segment(x1, z1, x2, z2, 0.32, 'wall');
  }
  layout.slots.forEach((slot, i) => plant.rect(slot.x, slot.z, (lot.w / 2 + 1.1) * K, (lot.d / 2 + 1.2) * K, slot.ry, `slot-${i}`));
  plant.circle(layout.plot.x, layout.plot.z, 1.2, 'plot');
  layout.residents.forEach((r, i) => {
    plant.circle(r.x, r.z, 1.0, 'resident');
    solid.circle(r.x, r.z, 0.5, `resident-${i}`);
  });
  const camp = id === 'N' ? [] : [
    { name: 'tent', x: s * 8.29, z: -0.93, ry: s * -0.5, r: 1.7 },
    { name: 'tent', x: s * 0.03, z: 13.63, ry: s * 0.4, r: 1.7 },
    { name: 'campfire', x: s * 5.68, z: -1.08, ry: 0, r: 0.7 },
    { name: 'soup', x: s * 7.05, z: -2.94, ry: 0, r: 0.5 },
  ];
  for (const c of camp) plant.circle(c.x, c.z, c.r + 0.5, 'camp');

  // 섬마다 다른 소품(기본 좌표, x는 선착장 쪽이 +)
  const props = [];
  const prop = (name, gx, gz, ry = 0, r = 0.6, opts = {}) => {
    const p = { x: s * gx, z: gz, ry: s * ry };
    if (dNorm(id, p.x, p.z) > 0.8) return null;
    const obj = put(M.buildProp(name, { island: id, ...opts }), p);
    plant.circle(p.x, p.z, r + 0.5, 'prop');
    if (r > 0) solid.circle(p.x, p.z, r, 'prop');
    props.push(obj);
    // 장면 카메라가 피해 갈 것(낮은 소품은 주민을 가리지 않으므로 뺀다)
    if (!['bench', 'crate', 'barrel', 'flowerbox'].includes(name)) isle.blockers.push({ x: p.x, z: p.z, r: Math.max(0.35, r) + 0.3 });
    if (name === 'well') tall.push({ x: p.x, z: p.z, r: 1.1, bottom: 0, top: obj.position.y + 3.4 }); // 지붕이 주인공을 통째로 가린다
    if (name === 'lamp') tall.push({ x: p.x, z: p.z, r: 0.15, room: 0.2, bottom: 0, top: obj.position.y + 3.2 }); // 기둥이 얼굴을 세로로 가른다
    return obj;
  };
  // 절벽 위 전망 자리의 긴 의자(마을 밖이라 prop의 테두리 검사를 거치지 않는다)
  const lookout = lookoutOf(id);
  props.push(put(M.buildProp('bench', { island: id }), lookout));
  plant.circle(lookout.x, lookout.z, 2.4, 'prop');
  solid.circle(lookout.x, lookout.z, 0.75, 'prop');
  if (layout.theme === 'meadow') {
    // 새 땅에 막 닿은 사람들의 살림: 천막과 모닥불, 선착장 앞에 부려 놓은 이삿짐
    prop('tent', -11.4, 18.8, 0.9, 1.7);
    prop('tent', -5.4, 20.6, -0.3, 1.7);
    prop('campfire', -7.9, 17.6, 0, 0.7);
    prop('laundry', -16.4, 16.8, 0.5, 0.5);
    prop('soup', -8.6, 20.0, 0, 0.5);
    prop('cart', 4.8, 18.4, -0.7, 0.9);
    for (const [name, x, z, ry, r] of [['crate', 2.7, 17.2, 0.3, 0.55], ['crate', 2.9, 18.7, 1.0, 0.55], ['barrel', 1.6, 18.0, 0, 0.45], ['hay', 0.2, 20.2, 0.4, 1.1], ['bench', -2.7, 9.6, 2.8, 0.7], ['lamp', -3.0, -3.4, 0, 0.3], ['lamp', 3.1, -3.3, 0, 0.3], ['lamp', 5.4, 10.4, 0, 0.3], ['flowerbox', 1.9, -2.1, 0, 0.4], ['flowerbox', -1.9, -2.1, 0, 0.4], ['well', 0, -9.4, 0.3, 0.95]]) prop(name, x, z, ry, r);
  } else {
  prop('lamp', 8.06, 5.19, 0, 0.3); // 출발 자리 옆(화면 아래 단추에 가리지 않는 곳)
  prop('sign', 15.8, 4.74, -0.5, 0.35, { text: 'dock' });
  prop('crate', 17.68, 1.1, 0.3, 0.55);
  prop('barrel', 18.76, 0.47, 0, 0.45);
  prop('flowerbox', -8.0, -6.14, 0.45, 0.4);
  }
  if (layout.theme === 'field') {
    const sc = prop('scarecrow', f.x * s + 1.2, f.z - 0.4, 0.5, 0.4);
    if (sc) sc.position.y += 0.05;
    prop('cart', -2.81, 6.62, 1.2, 0.9);
    prop('well', -2.11, -2.36, 0.4, 0.95);
    prop('barrel', -3.6, -10.6, 0, 0.45);
    prop('crate', -6.87, -10.21, 0.4, 0.55);
    prop('bench', 5.55, -3.33, -0.4, 0.7);
  } else if (layout.theme === 'pasture') {
    // 울타리 안: 건초 더미와 물통(양은 여기를 비켜 다닌다)
    const inside = [['hay', 3.4, -3.3, 0.5, 1.15], ['hay', -3.5, 2.9, -0.7, 1.15], ['trough', 0.7, -3.7, 0.1, 1.1]];
    for (const [name, dx, dz, ry] of inside) prop(name, f.x * s + dx, f.z + dz, ry, 0);
    const flock = M.buildFlock({ n: 7, hx: f.hx - 0.9, hz: f.hz - 0.9, ground: (x, z) => Y(f.x + x, f.z + z), keep: inside.map(([, dx, dz, , r]) => [s * dx, dz, r]) });
    flock.position.set(f.x, 0, f.z);
    group.add(flock);
    isle.extras.push(flock);
    collectTickers(flock, tickers);
    prop('laundry', -1.58, -1.73, 1.25, 0.5);
    prop('windmill', -16.86, -7.05, 0.6, 1.5);
    prop('cart', -2.46, 6.36, 1.2, 0.9);
    prop('crate', 4.66, -9.1, 0.2, 0.55);
    prop('bench', 8.58, -3.58, -0.4, 0.7);
  } else if (layout.theme === 'forest') {
    prop('well', -1.79, -1.95, 0.4, 0.95);
    prop('bench', 8.43, -3.63, -0.4, 0.7);
    prop('flowerbox', 4.21, -9.3, 0.1, 0.4);
    prop('lamp', -0.47, -6.98, 0, 0.3);
  } else if (layout.theme === 'beach') {
    prop('lamp', -0.47, -6.98, 0, 0.3);
    prop('bench', -1.31, -3.64, Math.PI, 0.7);
    prop('bench', 6.08, -4.14, Math.PI, 0.7);
    prop('barrel', 4.87, -9.25, 0, 0.45);
    prop('cart', -2.36, 6.23, 1.2, 0.9, { icon: 'farmer' });
  }
  for (const p of props) {
    if (p.userData?.name === 'windmill' || (p.userData?.anchor ?? 0) > 4) tall.push({ x: p.position.x, z: p.position.z, r: 1.6, bottom: 0, top: p.position.y + (p.userData.anchor ?? 5) });
  }
  // 트럭 타는 곳의 팻말. 심는 자리 표(plant)에는 넣지 않는다(나무·풀을 놓는 주사위 순서가 바뀌지 않게. 대신 심은 뒤에 keepClear로 골라 뺀다)
  const truckAt = layout.truck;
  if (truckAt && M.buildTruckSign) {
    isle.truckSign = put(M.buildTruckSign({ island: id }), truckAt.sign);
    solid.circle(truckAt.sign.x, truckAt.sign.z, 0.3, 'truck-sign');
    isle.blockers.push({ x: truckAt.sign.x, z: truckAt.sign.z, r: 0.6 });
    props.push(isle.truckSign);
  }
  if (BRIDGE_LINK.includes(id)) solid.rect(truckAt.x, truckAt.road.at(-1)[3] + truckAt.side * 3, 2.3, 3.5, 0, 'bridge'); // 다리는 트럭으로만 건넌다
  // 앞길 끝의 작은 역과 승강장, 팻말. 레일 위로는 걷지 못한다
  const railAt = layout.rail;
  if (railAt) {
    if (M.buildStation) {
      const house = put(M.buildStation({ island: id }), railAt.house);
      const [w, d] = house.userData?.size ?? [4.6, 2.8];
      solid.rect(railAt.house.x, railAt.house.z, w / 2 + 0.1, d / 2 + 0.1, railAt.house.ry, 'station');
      isle.blockers.push({ x: railAt.house.x, z: railAt.house.z, r: Math.hypot(w, d) / 2 });
      props.push(house);
      isle.station = house;
      for (const v of house.userData?.smoke ?? []) smokes.push({ obj: house, at: v.clone(), size: 0.36 });
    }
    if (M.buildPlatform) props.push(put(M.buildPlatform({ island: id }), { x: railAt.platform.x, z: railAt.platform.z, ry: 0 }));
    if (M.buildTrainSign) {
      props.push(put(M.buildTrainSign({ island: id }), railAt.sign));
      solid.circle(railAt.sign.x, railAt.sign.z, 0.3, 'station');
      isle.blockers.push({ x: railAt.sign.x, z: railAt.sign.z, r: 0.6 });
    }
    solid.rect(s * (RAIL.head + 9.4), railAt.z, 10, 0.95, 0, 'rail');
  }
  const clear = truckAt || railAt || id === MASSIF.on ? (x, z, pad) => keepClear(id, x, z, pad) : null;
  statics.push(...props);

  // 선착장(지진 때 바꿔 끼우므로 합치지 않는다)
  const dockAt = { x: layout.dock.x, z: layout.dock.z, ry: layout.dock.ry };
  const setDock = (broken) => {
    if (isle.dock) group.remove(isle.dock);
    const dock = M.buildDock({ broken, island: id });
    dock.position.set(dockAt.x, DECK - (dock.userData?.deckY ?? 0.65), dockAt.z);
    dock.rotation.y = dockAt.ry;
    applySkin(dock, skinOf());
    shadows(dock);
    lodify(dock);
    if (isle.far) setDetail(dock, true);
    group.add(dock);
    isle.dock = dock;
  };
  setDock(false);
  isle.setDock = setDock;

  // 땅
  const terrainMaterials = { high: makeTerrainMaterial(id, layout, shared, true, isle.climate), light: makeTerrainMaterial(id, layout, shared, false, isle.climate) };
  for (const m of Object.values(terrainMaterials)) m.userData.uniforms.uCenter.value.set(CENTER[id][0], CENTER[id][1]);
  const terrain = new THREE.Mesh(buildTerrainGeometry(id), terrainMaterials.light);
  terrain.userData.lod = { full: terrain.geometry, far: buildTerrainGeometry(id, true) };
  terrain.receiveShadow = true;
  group.add(terrain);
  isle.terrain = terrain;

  // 움직이지 않는 것 합치기(건물과 소품). 나무줄기와 바위는 아래 dress가 여기에 더 합친다
  for (const model of statics) collectTickers(model, tickers);
  isle.merged = bake(statics, inverse);
  let ground = isle.merged.find((mesh) => mesh.userData.kit === MAT.toy);
  if (!ground) {
    ground = new THREE.Mesh(new THREE.BufferGeometry(), MAT.toy);
    ground.userData.kit = MAT.toy;
    isle.merged.push(ground);
  }
  const built = ground.geometry; // 건물과 소품만 합친 것. 기후를 바꿀 때 다시 쓴다
  for (const mesh of isle.merged) {
    mesh.castShadow = mesh.userData.kit !== MAT.glow;
    mesh.receiveShadow = mesh.userData.kit !== MAT.glow;
    group.add(mesh);
  }
  for (const model of statics) {
    applySkin(model, skinOf());
    shadows(model);
    lodify(model);
  }
  for (const mesh of isle.merged) if (mesh !== ground) lodify(mesh);

  // 땅 위 작은 것과 심기. 기후가 바뀌면 치우고 다시 한다(나무와 덤불의 자리는 같다)
  // 심은 것을 메시로 만든다. isle.greens에 넣어 두면 refreshPlants가 화면과 거리에 맞는 것만 보인다
  isle.greens = [];
  const raise = (planted) => {
    // 나무 그림자를 만드는 둥근 덩어리. 화면에는 그리지 않는다(잎 송이는 그림자를 만들지 않는다)
    const shade = new THREE.Mesh(merge(planted.shade), SHADE);
    // 고화질에서만 그리는 낮은 울타리와 침엽수의 속
    const cores = new THREE.Mesh(merge(planted.core), MAT.toy);
    // 가벼운 화면에서 송이 대신 쓰는 둥근 잎 덩어리
    const lightCanopy = new THREE.Mesh(merge(planted.light), MAT.plain);
    for (const mesh of [shade, cores, lightCanopy]) mesh.castShadow = true;
    for (const mesh of [cores, lightCanopy]) mesh.userData.kit = mesh.material;
    const canopy = planted.puffs.mesh(materials.puff);
    const canopyFar = planted.far.mesh(materials.puff); // 멀리 있는 섬은 뭉치마다 큰 송이 몇 개로
    canopyFar.visible = false;
    const small = planted.small.mesh(materials.puff);
    // 멀리 있는 섬: 가벼운 화면은 모가 적은 잎 덩어리로, 고화질은 울타리와 나무의 속(큰 송이 사이를 메우고 그림자도 만든다)을 합쳐 한 번에 그린다
    lightCanopy.userData.lod = { full: lightCanopy.geometry, far: merge(planted.lightFar) };
    cores.userData.lod = { full: cores.geometry, far: merge([planted.core.length ? coarse(cores.geometry, 0.2) : null, ...planted.heart]) };
    if (isle.far) for (const mesh of [lightCanopy, cores]) setDetail(mesh, true);
    return { shade, cores, lightCanopy, canopy, canopyFar, plants: planted.meshes, meshes: [shade, cores, lightCanopy, canopy, canopyFar, small, ...planted.meshes] };
  };
  const green = { tall: [] };
  const dress = () => {
    for (const mesh of isle.greens[0]?.meshes ?? []) {
      group.remove(mesh);
      for (const g of [mesh.geometry, mesh.userData.lod?.full, mesh.userData.lod?.far]) g?.dispose();
    }
    for (const t of green.tall) tall.splice(tall.indexOf(t), 1);
    for (const tag of ['tree', 'bush', 'skip', 'rock', 'fence']) {
      plant.remove(tag);
      solid.remove(tag);
    }
    const decor = buildDecor(id, layout, (x, z) => plant.free(x, z, -0.25, (tag) => tag === 'field'), isle.climate);
    const planted = plantIsland(id, layout, plant, shared, materials, isle.climate, clear);
    for (const item of plant.items) {
      if (item.tag === 'tree' || item.tag === 'bush') solid.circle(item.x, item.z, item.tag === 'tree' ? 0.5 : 0.45, item.tag);
      else if (item.tag === 'rock' || item.tag === 'fence') solid.items.push(item);
    }
    for (const [x, z, r] of decor.blocks) solid.circle(x, z, r, 'rock');
    green.tall = planted.tall.map((t) => ({ x: t.x, z: t.z, r: t.r * 3.6, bottom: t.top - 5.2, top: t.top }));
    tall.push(...green.tall);
    if (ground.geometry !== built) ground.geometry.dispose();
    ground.userData.lod?.far.dispose();
    ground.userData.lod = null;
    ground.geometry = merge([built, ...decor, ...planted.solid]);
    lodify(ground);
    if (isle.far) setDetail(ground, true);
    isle.greens[0] = raise(planted);
    group.add(...isle.greens[0].meshes);
  };
  dress();

  // 건물에 딸린 나무(모형의 userData.trees: [종류, x, z, 크기]). 섬 좌표로 심고 건물에 붙여, 지을 때 함께 솟아오르게 한다. 심은 것(없으면 null)을 돌려준다
  const TREE = {
    round: (out, x, z, s, seed) => addRoundTree(out, id, x, z, { s, seed }),
    blossom: (out, x, z, s, seed) => addRoundTree(out, id, x, z, { s, seed, leaves: PAL.blossom }),
    fruit: (out, x, z, s, seed) => addFruitTree(out, id, x, z, { s, seed, climate: isle.climate }),
    pine: (out, x, z, s, seed) => addConifer(out, id, x, z, { s, seed, snow: isle.climate === 'cold' }),
    palm: (out, x, z, s, seed) => addPalm(out, id, x, z, { s, seed }),
  };
  const plantBy = (obj, spot) => {
    const grove = obj.userData.name === 'grove', list = obj.userData.trees ?? [];
    if (!grove && !list.length) return null;
    const [c, sn] = [Math.cos(spot.ry), Math.sin(spot.ry)];
    const on = (x, z) => [spot.x + (x * c + z * sn), spot.z + (z * c - x * sn)];
    const planted = grove ? plantGrove(id, GROVE.yard.map((q) => on(...q)), isle.climate) : plantPark(id, []);
    list.forEach(([kind, x, z, size = 0.62], i) => TREE[kind](planted, ...on(x * K, z * K), size, 470 + i));
    const trunks = new THREE.Mesh(merge(planted.solid), MAT.toy);
    trunks.castShadow = trunks.receiveShadow = true;
    const green = raise(planted);
    isle.greens.push(green);
    obj.updateMatrix();
    const trees = new THREE.Group().add(trunks, ...green.meshes);
    trees.applyMatrix4(obj.matrix.clone().invert());
    applySkin(trees, skinOf());
    obj.add(trees);
    refreshPlants();
    return green;
  };
  const dropGreen = (green) => green && isle.greens.splice(isle.greens.indexOf(green), 1);
  let workGreen = null;

  const dressWorkshop = (obj) => {
    applySkin(obj, skinOf());
    shadows(obj);
    lodify(obj);
    setDetail(obj, isle.far, ctx.mode() === 'light');
    collectTickers(obj, tickers);
    workGreen = plantBy(obj, layout.workshop);
  };
  isle.setProduct = (icon, again = false) => {
    if (!icon || (icon === isle.icon && !again) || !isle.workshop) return false;
    isle.icon = icon;
    const old = isle.workshop;
    dropGreen(workGreen);
    for (let i = smokes.length - 1; i >= 0; i--) if (smokes[i].obj === old) smokes.splice(i, 1);
    group.remove(old);
    const obj = put(M.buildWorkshop(id, icon), layout.workshop);
    obj.scale.setScalar(K);
    for (const v of obj.userData?.smoke ?? []) smokes.push({ obj, at: v.clone ? v.clone() : new THREE.Vector3(...v), size: 0.42 * K });
    dressWorkshop(obj);
    isle.workshop = obj;
    return true;
  };
  // 공장·연구소 터
  layout.slots.forEach((slot, i) => {
    const mark = new THREE.Mesh(stakes(lot.w * K, lot.d * K), MAT.toy);
    mark.userData.kit = MAT.toy;
    mark.receiveShadow = true;
    put(mark, slot);
    isle.slots.push({ ...slot, index: i, mark, obj: null });
  });

  // 주민 자리
  layout.residents.forEach((spot, i) => isle.residents.push({ key: `${id}${i + 1}`, index: i, spot, type: TYPES[i], person: null, bubble: null, bubbleKind: null, happy: 0, met: false, hop: 0 }));

  // 매어 둔 배 자리
  isle.mooring = mooring(id);
  isle.camp = camp;
  isle.campGroup = null;
  isle.nav = createNav(id, layout, solid);

  // 멀리 있는 섬은 거친 모양으로(세모 수를 크게 줄인다). 풀 포기는 숨기고 밀은 가벼운 모양으로.
  isle.far = false;
  const refreshPlants = () => {
    const mode = ctx.mode();
    const skin = skinOf(mode);
    for (const g of isle.greens) {
      g.canopy.visible = g.shade.visible = mode === 'high' && !isle.far;
      g.canopyFar.visible = mode === 'high' && isle.far;
      g.lightCanopy.visible = mode === 'light';
      g.lightCanopy.material = skin.get(MAT.plain);
      g.cores.visible = mode === 'high';
      g.cores.material = skin.get(MAT.toy);
      for (const mesh of g.plants) {
        if (mesh.userData.role === 'tuft') mesh.visible = mode === 'high' && !isle.far;
        if (mesh.userData.geo) mesh.geometry = mesh.userData.geo[isle.far ? 'light' : mode];
        if (mesh.userData.full) mesh.count = isle.far ? Math.ceil(mesh.userData.full / 2) : mesh.userData.full;
      }
    }
  };
  if (isle.workshop) dressWorkshop(isle.workshop);
  isle.setFar = (far) => {
    if (isle.far === far) return;
    isle.far = far;
    setDetail(group, far, ctx.mode() === 'light');
    refreshPlants();
  };
  // 대관골 뒤의 산: 고화질·가벼운 모양을 따로 두고(처음 쓸 때 만든다) 화면에 맞는 것만 보인다
  const massif = {};
  isle.massif = massif;
  const useMassif = (mode) => {
    if (id !== MASSIF.on) return;
    if (!massif[mode]) {
      const m = (massif[mode] = buildMassif({ quality: mode, climate: isle.climate, puff: materials.puff }));
      group.add(m.group);
      if (isle.far) setDetail(m.group, true);
      tickers.push((dt, t) => m.group.visible && m.update(t));
    }
    for (const [key, m] of Object.entries(massif)) m.group.visible = key === mode;
    applySkin(massif[mode].group, skinOf(mode));
  };
  // 트럭이 타는 곳에 서 있을 때만 그 자리를 막는다(stage.mjs가 부른다)
  isle.parkTruck = (on) => {
    if (!truckAt || !!isle.truckParked === !!on) return;
    isle.truckParked = !!on;
    solid.remove('truck');
    if (on) solid.rect(truckAt.x, truckAt.z, 0.95, 1.8, 0, 'truck');
    isle.nav?.rebuild();
  };
  isle.setMode = (mode) => {
    const skin = skinOf(mode);
    useMassif(mode);
    terrain.material = terrainMaterials[mode];
    for (const mesh of isle.merged) mesh.material = skin.get(mesh.userData.kit) ?? mesh.userData.kit;
    setDetail(group, isle.far, mode === 'light');
    refreshPlants();
    for (const obj of [isle.workshop, isle.dock, isle.campGroup, ...statics, ...isle.slots.map((x) => x.obj), ...isle.slots.map((x) => x.mark), ...isle.slots.map((x) => x.ghost), ...isle.extras]) if (obj) applySkin(obj, skin);
  };
  // 기후 바꾸기: 땅빛을 바꾸고 나무·덤불·꽃·풀을 다시 심는다. 건물과 걷는 길은 그대로다. 바뀌었으면 true
  isle.setClimate = (climate) => {
    if (!climate || climate === isle.climate) return false;
    isle.climate = climate;
    for (const m of Object.values(terrainMaterials)) setGroundClimate(m, id, climate);
    dress();
    // 산은 눈의 양과 나무 빛깔만 바뀐다
    for (const m of Object.values(massif)) {
      m.setClimate(climate);
      if (isle.far) setDetail(m.group, true);
    }
    // 건물에 딸린 나무도 새 기후로 다시 심는다
    if (workGreen) isle.setProduct(isle.icon, true);
    for (const slot of isle.slots) {
      if (!slot.green) continue;
      isle.clearSlot(slot.index);
      isle.buildSlot(slot.index);
    }
    isle.setMode(ctx.mode());
    isle.nav.rebuild();
    return true;
  };

  // 공장·연구소 짓기(있으면 그대로 둔다)
  isle.buildSlot = (i) => {
    const slot = isle.slots[i];
    if (!slot || slot.obj) return slot?.obj ?? null;
    const obj = slot.town ? M.buildTown(slot.town) : slot.what === 'lab' ? M.buildLab({ island: id }) : M.buildFactory({ island: id, icon: isle.icon });
    put(obj, slot);
    obj.scale.setScalar(K);
    const [w, d] = sizeOf(obj, [7, 6]);
    solid.rect(slot.x, slot.z, w / 2 + 0.1, d / 2 + 0.1, slot.ry, `slot-${i}`);
    slot.tall = { x: slot.x, z: slot.z, r: Math.hypot(w, d) * 0.36, room: 2.6, bottom: 0, top: Y(slot.x, slot.z) + topOf(obj, 6) - 0.6 };
    tall.push(slot.tall);
    slot.smokes = (obj.userData?.smoke ?? []).map((v) => ({ obj, at: v.clone ? v.clone() : new THREE.Vector3(...v), size: (slot.what === 'factory' ? 0.6 : 0.4) * K, grey: slot.what === 'factory' }));
    smokes.push(...slot.smokes);
    applySkin(obj, skinOf());
    obj.traverse((node) => node.isMesh && node.material.transparent && (node.material = skins.glassOf(node.material)));
    shadows(obj);
    lodify(obj);
    setDetail(obj, isle.far, ctx.mode() === 'light');
    collectTickers(obj, tickers);
    slot.green = plantBy(obj, slot);
    slot.obj = obj;
    slot.mark.visible = false;
    isle.nav.rebuild();
    return obj;
  };
  isle.clearSlot = (i) => {
    const slot = isle.slots[i];
    if (!slot?.obj) return;
    group.remove(slot.obj);
    slot.obj = null;
    dropGreen(slot.green);
    slot.green = null;
    slot.mark.visible = true;
    solid.remove(`slot-${i}`);
    tall.splice(tall.indexOf(slot.tall), 1);
    for (const sm of slot.smokes) smokes.splice(smokes.indexOf(sm), 1);
    isle.nav.rebuild();
  };

  // 새 땅의 빈 땅에 비치는 모습: 짓기 전 미리 보기(진하게)와 못 지은 것(흐리게, 팻말과 함께)
  isle.setGhost = (i, kind = null, faint = false) => {
    const slot = isle.slots[i];
    if (!slot || slot.ghostKind === (kind && `${kind}${faint}`)) return;
    if (slot.ghost) {
      group.remove(slot.ghost);
      solid.remove(`ghost-${i}`);
    }
    slot.ghost = null;
    slot.ghostKind = kind && `${kind}${faint}`;
    if (kind) {
      const obj = new THREE.Group();
      const shape = M.buildTown(kind);
      const skin = (ghosts ??= ghostMaterials());
      const tint = faint ? skin.faint : skin.clear;
      for (const mesh of [...shape.children]) {
        if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.geometry.attributes.position.count) continue;
        // 깊이만 먼저 그려서, 비치는 건물의 안쪽 벽이 겹쳐 보이지 않게 한다
        const [deep, face] = [new THREE.Mesh(mesh.geometry, skin.depth), new THREE.Mesh(mesh.geometry, tint)];
        deep.renderOrder = 3;
        face.renderOrder = 4;
        obj.add(deep, face);
      }
      obj.userData.anchor = shape.userData.anchor;
      put(obj, slot);
      obj.scale.setScalar(K);
      slot.ghost = obj;
      if (faint) {
        const sign = M.buildWishSign(kind);
        const [fx, fz] = [Math.sin(slot.ry), Math.cos(slot.ry)];
        const at = { x: slot.x + fx * SIGN_AT, z: slot.z + fz * SIGN_AT };
        sign.position.set(0, (Y(at.x, at.z) - Y(slot.x, slot.z)) / K, SIGN_AT / K);
        sign.scale.setScalar(1.05 / K);
        applySkin(sign, skinOf());
        shadows(sign);
        obj.add(sign);
        solid.rect(at.x, at.z, 0.95, 0.25, slot.ry, `ghost-${i}`);
      }
    }
    isle.nav.rebuild();
  };

  // 지진 모습: 기운 선착장, 길에 난 금, 천막과 모닥불
  isle.setBroken = (broken) => {
    if (isle.broken === broken) return;
    isle.broken = broken;
    setDock(broken);
    if (broken) {
      const g = new THREE.Group();
      const parts = [];
      for (const c of camp) {
        const obj = M.buildProp(c.name, { island: id });
        obj.position.set(c.x, Y(c.x, c.z), c.z);
        obj.rotation.y = c.ry;
        g.add(obj);
        parts.push(obj);
        solid.circle(c.x, c.z, c.r, 'camp');
      }
      for (const [name, gx, gz, ry] of [['rubble', 17.5, 5.2, 0.4], ['plank', 19.2, 4.7, 1.1], ['rubble', 3.5, -8.7, 0.2], ['plank', -3.1, -9.1, 0.7]]) {
        const obj = M.buildProp(name, { island: id });
        obj.position.set(s * gx, Y(s * gx, gz), gz);
        obj.rotation.y = s * ry;
        g.add(obj);
        parts.push(obj);
      }
      group.add(g);
      g.updateMatrixWorld(true);
      for (const obj of parts) collectTickers(obj, tickers);
      const baked = bake(parts, inverse);
      for (const mesh of baked) {
        mesh.castShadow = mesh.userData.kit !== MAT.glow;
        mesh.receiveShadow = mesh.castShadow;
        g.add(mesh);
        mesh.applyMatrix4(new THREE.Matrix4()); // 섬 기준 그대로
      }
      g.add(buildCrack(id, layout.crack.x, layout.crack.z, 3), buildCrack(id, s * 1.68, -7.4, 8));
      applySkin(g, skinOf());
      lodify(g);
      if (isle.far) setDetail(g, true);
      isle.campGroup = g;
      isle.fire = parts[2];
    } else if (isle.campGroup) {
      group.remove(isle.campGroup);
      isle.campGroup = null;
      isle.fire = null;
      solid.remove('camp');
    }
    isle.nav.rebuild();
    ctx.onBroken?.(id, broken); // 산길과 기찻길도 함께 막히고 풀린다(world.mjs)
  };

  // 누를 수 있는 대상의 자리
  isle.target = (kind, arg) => {
    const world = (x, y, z) => new THREE.Vector3(CENTER[id][0] + x, y, CENTER[id][1] + z);
    const front = (p, dist) => {
      const [fx, fz] = forward(p.ry ?? 0);
      return [p.x + fx * dist, p.z + fz * dist];
    };
    if (kind === 'resident') {
      const r = isle.residents[arg];
      if (!r) return null;
      const h = r.person?.group.userData.anchor ?? r.person?.height ?? 2;
      return { anchor: world(r.spot.x, Y(r.spot.x, r.spot.z) + h + 0.25, r.spot.z), stand: front(r.spot, 1.45), look: [r.spot.x, r.spot.z], radius: 1.2 };
    }
    if (kind === 'dock') return { anchor: world(layout.dock.tip[0], DECK + 2.3, layout.dock.tip[1]), stand: [layout.dock.tip[0] - layout.dock.dir[0] * 0.9, layout.dock.tip[1] - layout.dock.dir[1] * 0.9], look: [layout.dock.tip[0] + layout.dock.dir[0] * 3, layout.dock.tip[1] + layout.dock.dir[1] * 3], radius: 2.6, centre: world(layout.dock.x, DECK + 0.4, layout.dock.z) };
    // 기차역(새 땅에는 없다. 없으면 null)
    if (kind === 'station') {
      if (!railAt) return null;
      return { anchor: world(railAt.x, RAIL.y + 3.3, railAt.z), stand: railAt.stand, look: [railAt.x, railAt.z], radius: 2.8, centre: world(railAt.x, RAIL.y + 1.1, railAt.z) };
    }
    // 트럭 타는 곳(새 땅에는 없다. 없으면 null)
    if (kind === 'truck') {
      if (!truckAt) return null;
      return { anchor: world(truckAt.x, Y(truckAt.x, truckAt.z) + 3.1, truckAt.z), stand: truckAt.stand, look: [truckAt.x, truckAt.z], radius: 2.6, centre: world(truckAt.x, Y(truckAt.x, truckAt.z) + 1.1, truckAt.z) };
    }
    // 새 땅의 빈 땅 한 칸
    if (kind === 'lot') {
      const p = id === 'N' ? isle.slots[arg] : null;
      if (!p) return null;
      return { anchor: world(p.x, Y(p.x, p.z) + (p.obj || p.ghost ? topOf(p.obj ?? p.ghost, 5) : 1.7), p.z), stand: front(p, (lot.d / 2) * K + 0.9), look: [p.x, p.z], radius: 4.4, centre: world(p.x, Y(p.x, p.z) + 0.9, p.z) };
    }
    // 1차시에 지은 시설. arg는 새 땅에서 지은 칸 번호
    if (kind === 'town') {
      const p = isle.slots.find((x) => x.town && x.lot === arg);
      if (!p?.obj) return null;
      return { anchor: world(p.x, Y(p.x, p.z) + topOf(p.obj, 5), p.z), stand: p.stand, look: [p.x, p.z], radius: 3.4, centre: world(p.x, Y(p.x, p.z) + 1.6, p.z) };
    }
    if (kind === 'workshop' && !layout.workshop) return null;
    if (kind === 'plot' && id === 'N') return null;
    if (kind === 'workshop') {
      const p = layout.workshop;
      const [, d] = sizeOf(isle.workshop, [6, 5]);
      return { anchor: world(p.x, Y(p.x, p.z) + topOf(isle.workshop, 5.2), p.z), stand: front(p, d / 2 + 1.25), look: [p.x, p.z], radius: 3.3, centre: world(p.x, Y(p.x, p.z) + 2, p.z) };
    }
    if (kind === 'board') {
      const p = layout.board;
      return { anchor: world(p.x, Y(p.x, p.z) + (isle.board.userData?.anchor ?? 2.3), p.z), stand: front(p, 1.4), look: [p.x, p.z], radius: 1.2, centre: world(p.x, Y(p.x, p.z) + 1, p.z) };
    }
    if (kind === 'plot') {
      const next = isle.slots.find((x) => !x.obj) ?? isle.slots[0];
      return { anchor: world(next.x, Y(next.x, next.z) + (next.obj ? 6 * K : 2.4), next.z), stand: next.stand ?? (next.index === 2 ? [layout.labStand.x, layout.labStand.z] : [layout.plot.x, layout.plot.z]), look: [next.x, next.z], radius: 3.2, centre: world(next.x, Y(next.x, next.z) + 1, next.z), slots: isle.slots };
    }
    if (kind === 'spot') {
      if (arg === 'dock') return { anchor: world(layout.dock.base[0], DECK + 2.2, layout.dock.base[1]), stand: [layout.dock.base[0] - layout.dock.dir[0] * 2.2, layout.dock.base[1] - layout.dock.dir[1] * 2.2], look: layout.dock.base, radius: 2.2 };
      if (arg === 'workshop') {
        const t = isle.target('workshop');
        return { ...t, stand: [t.stand[0] + s * 1.2, t.stand[1] + 0.4], radius: 0 };
      }
      const c = layout.crack;
      return { anchor: world(c.x, Y(c.x, c.z) + 1.8, c.z), stand: [c.x + s * 0.4, c.z + 1.5], look: [c.x, c.z], radius: 1.6 };
    }
    if (kind === 'island') return { anchor: world(0, 9, 0), stand: null, look: [0, 0], radius: 0 };
    return null;
  };

  if (id !== 'N') isle.slots.forEach((slot, i) => slot.town && isle.buildSlot(i)); // 1차시에 지은 마을

  isle.dispose = () => {
    group.traverse((node) => {
      if (node.isMesh) node.geometry?.dispose?.();
    });
    terrainMaterials.high.dispose();
    terrainMaterials.light.dispose();
  };
  return isle;
}
