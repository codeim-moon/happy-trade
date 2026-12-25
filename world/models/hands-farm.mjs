// 양털 깎기와 귤 따기의 모형: 양, 털 뭉치, 가위, 바구니, 귤나무, 귤. 카메라가 3~4m 앞까지 다가간다. 바닥 가운데가 원점, 앞이 +z.
// 색은 삽화(ui-sheep, ui-orchard, person-farmer)에서 쟀다. 무대가 집 그늘에 있어서 볕과 그늘을 색으로 함께 칠한다.
import { THREE, MAT, orb, torus, drum, lathe, at, rngOf, lerp, clamp, ease } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, group } from './hands-kit.mjs';

const { sin, cos, abs, max, exp, sqrt, PI } = Math;
const TAU = PI * 2;
const V3 = THREE.Vector3;
export const step = (a, b, x) => ease(clamp((x - a) / (b - a)));
export const tone = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k); // k가 1을 넘으면 그늘에서도 환하다

// ── 겉면 만들기 ───────────────────────────────────────────────────────
// 감싼 겉면 하나: fn(t, a) → [x, y, z, 덧칠할 정도]. t는 처음 고리(0)에서 끝 고리(1), a는 한 바퀴. 이음매가 없고, 끝 고리가 한 점이면 막힌다. loop면 t도 한 바퀴 이어진다
export function hull(rings, sides, fn, loop = false) {
  const [pos, k, idx] = [[], [], []];
  const rows = loop ? rings : rings + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
    const [x, y, z, w = 0] = fn(j / rings, (i / sides) * TAU);
    pos.push(x, y, z);
    k.push(w);
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const [a, next, b] = [j * sides, (i + 1) % sides, ((j + 1) % rows) * sides];
    idx.push(a + i, a + next, b + next, a + i, b + next, b + i);
  }
  // 겉이 바깥을 보게: 가운데에서 잰 부피가 음수면 뒤집는다
  const v = (i) => new V3().fromArray(pos, i * 3);
  const mid = new V3();
  for (let i = 0; i < k.length; i++) mid.addScaledVector(v(i), 1 / k.length);
  let volume = 0;
  for (let i = 0; i < idx.length; i += 3) volume += v(idx[i]).sub(mid).dot(v(idx[i + 1]).sub(mid).cross(v(idx[i + 2]).sub(mid)));
  if (volume < 0) idx.reverse();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 한 점으로 모인 끝은 법선을 고르게(별 모양 얼룩이 지지 않게)
  const n = g.attributes.normal;
  for (const j of loop ? [] : [0, rings * sides]) {
    if (v(j).distanceTo(v(j + (sides >> 1))) > 1e-5) continue;
    const sum = new V3();
    for (let i = 0; i < sides; i++) sum.add(new V3().fromBufferAttribute(n, j + i));
    sum.normalize();
    for (let i = 0; i < sides; i++) n.setXYZ(j + i, sum.x, sum.y, sum.z);
  }
  g.userData.k = k;
  return g;
}
// 표의 줄 사이를 매끈하게 잇는다. t: 0(첫 줄) ~ 1(끝 줄)
export function along(rows, t) {
  const f = t * (rows.length - 1);
  const i = clamp(Math.floor(f), 0, rows.length - 2);
  const u = f - i;
  const [a, b, c, d] = [rows[max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(rows.length - 1, i + 2)]];
  return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3));
}
// 길을 따라가는 대롱. path(t) → [x, y, z], rad(t, a) → 굵기 또는 [굵기, 덧칠할 정도]. up: 길이 놓인 면에 곧은 방향
export function tube(rings, sides, path, rad, { loop = false, up = [0, 0, 1] } = {}) {
  return hull(rings, sides, (t, a) => {
    const c = new V3(...path(t));
    const dir = new V3(...path(t + 1e-3)).sub(new V3(...path(t - 1e-3))).normalize();
    const n = new V3(...up).cross(dir).normalize();
    const b = dir.clone().cross(n);
    const [r, k] = [rad(t, a)].flat();
    return [...c.addScaledVector(n, cos(a) * r).addScaledVector(b, sin(a) * r), k];
  }, loop);
}
// 덧칠: 자리마다 color 쪽으로 k(x, y, z, 법선)만큼. k가 없으면 hull에서 받은 정도를 쓴다
export function wash(g, color, k) {
  const c = new THREE.Color(color);
  const { position: P, normal: N, color: C } = g.attributes;
  for (let i = 0; i < P.count; i++) {
    const w = clamp(k ? k(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)) : g.userData.k[i]);
    C.setXYZ(i, lerp(C.getX(i), c.r, w), lerp(C.getY(i), c.g, w), lerp(C.getZ(i), c.b, w));
  }
  return g;
}
// 덩어리들이 따로 노는 공으로 보이지 않게, 꼭짓점마다 몸 전체의 겉면이 보는 쪽(look)을 섞는다. tint: 그 쪽의 색을 곱한다
export function together(g, look, tint) {
  const { position: P, normal: N, color: C } = g.attributes;
  const [q, n] = [new V3(), new V3()];
  for (let i = 0; i < P.count; i++) {
    const to = look(q.fromBufferAttribute(P, i));
    n.fromBufferAttribute(N, i).lerp(to, 0.6).normalize();
    N.setXYZ(i, n.x, n.y, n.z);
    if (!tint) continue;
    const c = tint(to);
    C.setXYZ(i, C.getX(i) * c.r, C.getY(i) * c.g, C.getZ(i) * c.b);
  }
  return g;
}
// 고르게 흩은 방향 n개(위에서 아래로 돌려 심는다)
export const spread = (n, turn = 0) => Array.from({ length: n }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const c = sqrt(1 - y * y);
  return [cos(i * 2.39996 + turn) * c, y, sin(i * 2.39996 + turn) * c];
});
// 몽글몽글한 덩어리: 공 겉에 둥근 혹 n개가 이어져 솟는다(공을 따로 붙이면 팝콘처럼 보인다). 혹 사이 골이 덧칠할 자리다
export function lumpy({ x = 0, y = 0, z = 0, r, s = [1, 1, 1] }, n, high, { rings = 10, sides = 16, turn = 0 } = {}) {
  const dirs = spread(n, turn);
  const wide = 2.6 / n; // 혹 하나의 너비
  return hull(rings, sides, (t, a) => {
    const d = [cos(a) * sin(t * PI), sin(a) * sin(t * PI), -cos(t * PI)];
    const near = max(...dirs.map((o) => exp(-(1 - o[0] * d[0] - o[1] * d[1] - o[2] * d[2]) / wide)));
    const h = r * (1 - high + high * 1.6 * near);
    return [x + d[0] * h * s[0], y + d[1] * h * s[1], z + d[2] * h * s[2], 1 - step(0.25, 0.8, near)];
  });
}

// ── 솜송이 ───────────────────────────────────────────────────────────
// 송이 하나 = 늘 화면을 보는 네모 한 장. 숲의 솜송이(plants.mjs)는 크기와 밝기가 땅에 고정돼 있어서, 날아가며 돌고 작아지는 털에는 맞지 않는다.
// 그래서 같은 송이 그림을 모형을 따라 커지고 돌게 다시 만들었다. 밝기는 송이가 아니라 덩어리 겉면이 보는 쪽을 따른다(왼쪽 앞 위에서 한 방향)
export function fluffMat(key, { dark, lift, soft, pull = '0.0', shape = '', detail = '' }) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aPuff; // 네모의 모서리, 크기, 씨앗\nvarying vec4 vPuff;')
      .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      mvPosition.xyz += vec3(aPuff.xy, ${pull}) * aPuff.z * length(modelMatrix[0].xyz); // pull: 속 덩어리에 베이지 않게 카메라 쪽으로 당긴다
      gl_Position = projectionMatrix * mvPosition;
      transformedNormal.z = abs(transformedNormal.z); // 뭉치가 뒤집혀도 보이는 송이는 카메라 쪽을 본다(바구니 속 털이 얼룩지지 않는다)
      vNormal = normalize(transformedNormal);
      vPuff = vec4(aPuff.xy, aPuff.w, dot(vNormal, mat3(viewMatrix) * vec3(-0.36, 0.83, 0.42)));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vPuff;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float rad = length(vPuff.xy), a = atan(vPuff.y, vPuff.x), seed = vPuff.z;
        float edge = 0.95 + 0.025 * sin(a * 3.0 + seed * 40.0) + 0.018 * sin(a * 8.0 - seed * 25.0);
        ${shape}
        float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233)) + seed * 91.0) * 43758.5453);
        diffuseColor.a = min(1.0, (1.0 - smoothstep(edge - ${soft}, edge, rad)) * (1.2 + 0.9 * grain));
        if (diffuseColor.a < 0.12) discard;
        diffuseColor.rgb *= mix(vec3(${dark}), vec3(1.0), smoothstep(-0.6, 0.8, vPuff.w + 0.24 * vPuff.y - 0.1 * vPuff.x));
        ${detail}
      }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${lift};`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, vec3(vPuff.xy, 0.6), 0.2));');
  };
  m.customProgramCacheKey = () => `hands-fluff-${key}`;
  return m;
}
// 털은 송이마다 옅은 곱슬이 세 갈래로 돈다(고리 무늬는 거품처럼 보인다)
const WOOL_FLUFF = fluffMat('wool', { dark: '0.78, 0.69, 0.56', lift: '0.14', soft: '0.48', pull: '0.6', detail: 'diffuseColor.rgb *= 1.0 + 0.09 * sin((seed > 0.5 ? 3.0 : -3.0) * a + rad * 6.0 + seed * 19.0) * smoothstep(0.05, 0.4, rad);' });
// 잎은 송이마다 작은 잎 다섯 장이 모인 모양이다(동그란 송이를 겹치면 가까이서 동전처럼 보인다)
const LEAF_FLUFF = fluffMat('leaf', { dark: '0.42, 0.52, 0.5', lift: '0.4', soft: '0.34', shape: 'float leafy = sqrt(abs(sin(a * 2.5 + seed * 19.0))); edge -= 0.2 * (1.0 - leafy);', detail: 'diffuseColor.rgb *= 0.8 + 0.3 * leafy * smoothstep(0.05, 0.7, rad) + 0.12 * (1.0 - smoothstep(0.0, 0.3, rad));' });
// list: [x, y, z, 크기, 색, 겉면이 보는 쪽 셋]
export function puffMesh(list, material) {
  const [pos, nor, col, puff, idx] = [[], [], [], [], []];
  list.forEach(([x, y, z, r, c, ...n], i) => {
    for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x, y, z);
      nor.push(...n);
      col.push(c.r, c.g, c.b);
      puff.push(...corner, r, (i * 0.618) % 1);
    }
    idx.push(...[0, 1, 2, 0, 2, 3].map((q) => i * 4 + q));
  });
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aPuff', puff, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 0.2;
  return new THREE.Mesh(g, material);
}
// 한 덩어리의 두 모습. 고화질은 속 덩어리 + 솜송이, 가벼운 화면은 결을 그려 넣은 몽글몽글한 덩어리(송이는 겹쳐 그려서 무겁다)
export function fluffy(lumps, skin, hearts, puffs, material) {
  const [plain, heart, fluff] = [mesh(lumps, skin), mesh(hearts), puffMesh(puffs, material)];
  plain.userData.only = 'light';
  heart.userData.only = fluff.userData.only = 'high';
  return group(plain, heart, fluff);
}
// 덩어리 겉에 송이를 고르게 심는다. color(방향, 자리, 주사위) → 색(없으면 건너뛴다). lean: 덩어리가 보는 쪽(송이들이 한 겉면처럼 밝아진다)
export function puffsOn({ x = 0, y = 0, z = 0, r, s = [1, 1, 1] }, n, size, color, { seed = 1, lean = null, vary = 0.38 } = {}) {
  const rand = rngOf(seed);
  return spread(n, seed).flatMap((d) => {
    const rr = r * (0.88 + rand() * 0.2);
    const q = [x + d[0] * rr * s[0], y + d[1] * rr * s[1], z + d[2] * rr * s[2]];
    const c = color(d, q, rand);
    if (!c) return [];
    return [[...q, size * (1.03 + (rand() - 0.5) * vary), c, ...(lean ? new V3(...lean).lerp(new V3(...d), 0.4).normalize() : d)]];
  });
}
// fluffy의 두 모습 가운데 지금 화면의 것만 보인다. 화면이 바뀌어도(G 글쇠) 따라가게 장면이 매번 부른다. probe: 공용 재질로 된 메시 하나
export function showFluff(root, probe) {
  const now = probe.material.isMeshLambertMaterial ? 'light' : 'high';
  root.traverse((o) => o.userData.only && (o.visible = o.userData.only === now));
}

// ── 결이 있는 재질 ─────────────────────────────────────────────────────
// 꼭짓점 색에 잔무늬를 곱한다(꼭짓점만으로는 땀구멍이나 가위 자국이 나오지 않는다). 작은 모형에만 쓰므로 두 화면이 같은 것을 쓴다
export function grained(base, key, color, shine = '') {
  const m = base.clone();
  m.onBeforeCompile = (sh) => {
    base.onBeforeCompile(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vSun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;\nvSun = normalize(vec3(-0.36, 0.83, 0.42) * mat3(modelMatrix));');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
      varying vec3 vAt, vSun;
      float hh(vec3 q) { q = fract(q * 0.3183099 + 0.1); q *= 17.0; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
      float nn(vec3 q) {
        vec3 i = floor(q), f = fract(q);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hh(i), hh(i + vec3(1, 0, 0)), f.x), mix(hh(i + vec3(0, 1, 0)), hh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hh(i + vec3(0, 0, 1)), hh(i + vec3(1, 0, 1)), f.x), mix(hh(i + vec3(0, 1, 1)), hh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      // 그려 넣는 솜송이: 둥근 송이들이 차례로 겹친 결. 드러난 송이의 가운데에서 벗어난 쪽(xyz)과 그 거리의 제곱(w)
      vec4 puffAt(vec3 q) {
        vec4 sum = vec4(0.0, 0.0, 0.0, 6e-4); // 송이가 없는 틈은 어둡게
        float all = 1e-3;
        for (int i = 0; i < 8; i++) {
          vec3 c = floor(q - 0.5) + vec3(i & 1, (i >> 1) & 1, i >> 2);
          vec3 h = vec3(hh(c), hh(c + 19.0), hh(c + 47.0));
          vec3 d = q - c - 0.5 - 0.5 * (h - 0.5);
          float k = (1.0 - smoothstep(0.45, 0.75, length(d))) * exp(6.0 * fract(h.x * 7.0 + h.y * 3.0)); // 뒤의 곱: 겹치는 차례
          sum += vec4(d, dot(d, d)) * k;
          all += k;
        }
        return sum / all;
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${color} }`)
      .replace('#include <opaque_fragment>', `${shine}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `hands-${key}`;
  return m;
}
// 깎은 몸: 등에서 배까지 가위가 지나간 줄(위는 밝고 아래로 그늘)과 짧게 남은 털
const CROP = grained(MAT.toy, 'crop', `
  float row = atan(vAt.y - 0.66, abs(vAt.x)) * 4.8 + 0.3 * sin(vAt.z * 6.0) + 0.16 * abs(sin(vAt.z * 13.0)) + 0.3 * nn(vAt * 9.0);
  float k = fract(row);
  float stub = nn(vec3(vAt.xy * 74.0, vAt.z * 30.0));
  diffuseColor.rgb *= 0.86 + 0.14 * smoothstep(0.0, 0.2, k) * (1.0 - 0.8 * smoothstep(0.4, 1.0, k)) + 0.32 * (stub - 0.42);`);
// 가벼운 화면의 털과 잎: 덩어리 위에 솜송이를 그려 넣는다. 송이마다 볕 받는 쪽이 밝고 사이 골은 어둡다
const FLEECE = grained(MAT.plain, 'fleece', 'vec4 f = puffAt(vAt * 15.0); diffuseColor.rgb *= mix(vec3(1.06), vec3(0.84, 0.76, 0.65), smoothstep(0.12, 0.55, f.w)) * (1.0 + 0.42 * dot(f.xyz, vSun));');
const FOLIAGE = grained(MAT.plain, 'foliage', 'vec4 f = puffAt(vAt * 6.0); diffuseColor.rgb *= mix(vec3(1.1), vec3(0.55, 0.66, 0.6), smoothstep(0.1, 0.55, f.w)) * (1.0 + 0.6 * dot(f.xyz, vSun)) * (0.92 + 0.16 * nn(vAt * 22.0));');
// 과일 겉: 볕 받은 자리가 넓고 부드럽게 반짝인다(하얀 점을 붙이지 않는다)
export const SHINE = 'float hi = max(0.0, dot(normalize(normal), vec3(-0.34, 0.62, 0.706))); outgoingLight += diffuseColor.rgb * 0.16 + vec3(1.0, 0.93, 0.78) * (0.07 * pow(hi, 6.0) + 0.34 * pow(hi, 34.0));';
const PEEL = grained(MAT.plain, 'peel', 'diffuseColor.rgb *= (0.97 + 0.06 * nn(vAt * 26.0)) * (1.0 - 0.12 * smoothstep(0.5, 0.85, nn(vAt * 88.0)));', SHINE);
const APPLE = grained(MAT.plain, 'apple', 'diffuseColor.rgb *= 0.91 + 0.18 * nn(vec3(atan(vAt.x, vAt.z) * 8.0, vAt.y * 8.0, 2.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.72, 0.42), 0.08 * smoothstep(0.72, 0.86, nn(vAt * 92.0)));', SHINE);
const GLOSS = grained(MAT.plain, 'leaf', '', SHINE);

// ── 양털 깎기 ─────────────────────────────────────────────────────────
export const SHEEP = { s: 1.75, y: 0.68, r: [0.3, 0.27, 0.44], wool: [0.4, 0.36, 0.52] }; // 깎은 몸과 털이 붙는 자리의 반지름
const WOOL = { light: tone('#FFFDF5', 1.2), mid: tone('#FBEFD8', 1.08), heart: tone('#FFF4E0', 1.3), dark: '#CDB994' };
const SKIN = { face: tone('#C49A7E', 1.12), muzzle: tone('#F6D9C0', 1.08), dark: '#5A3F35', hoof: '#4A3833', lid: '#A47F6B' };
// 털 덩어리 여럿. n: 혹의 수, count: 송이 수, size: 송이 크기(덩어리의 몇 배), lean: 덩어리가 보는 쪽
const woolly = (balls, { n = 8, rings = 7, sides = 11, count = 32, size = 0.36, lean = null, keep = () => true } = {}) => fluffy(
  balls.map((b, i) => {
    const g = wash(p(lumpy(b, n, 0.15, { rings, sides, turn: i }), WOOL.light, lean ? 0.03 : 0.12, 0.01), WOOL.dark);
    return lean ? together(g, () => new V3(...lean)) : g;
  }),
  FLEECE,
  balls.map(({ x = 0, y = 0, z = 0, r, s = [1, 1, 1] }) => p(at(orb(r * 0.84, 10, 7), x, y, z, { s }), WOOL.heart, 0.2)),
  balls.flatMap((b, i) => puffsOn(b, count, b.r * size, (d) => keep(d) && ((lean ? d[2] : d[1]) > -0.3 ? WOOL.light : WOOL.mid), { seed: i + 3, lean, vary: 0.75 })),
  WOOL_FLUFF,
);
// 털 뭉치 하나(clone해서 쓴다). 바깥쪽이 +z. 스무 개가 이어져 한 벌의 털옷이 되게 송이들이 거의 같은 쪽을 본다
export const woolTuft = () => woolly([{ r: 0.162, s: [1, 1, 0.78] }], { n: 9, rings: 7, sides: 13, count: 60, size: 0.29, lean: [0, 0, 1], keep: (d) => d[2] > -0.75 });

// 얼굴의 겉 윤곽: [앞뒤 자리, 가운데 높이, 옆 반지름, 위 반지름, 아래 반지름]. 이마에서 주둥이로 갈수록 갸름하고 코끝은 둥글다
const FACE = [[-0.03, 0.03, 0, 0, 0], [-0.005, 0.03, 0.085, 0.09, 0.08], [0.06, 0.04, 0.138, 0.142, 0.125], [0.14, 0.045, 0.16, 0.16, 0.142], [0.22, 0.034, 0.151, 0.148, 0.138], [0.29, 0.006, 0.124, 0.12, 0.118], [0.35, -0.02, 0.107, 0.099, 0.1], [0.41, -0.036, 0.104, 0.09, 0.092], [0.455, -0.044, 0.086, 0.074, 0.075], [0.482, -0.048, 0.05, 0.043, 0.043], [0.49, -0.049, 0, 0, 0]];
// 얼굴을 앞에서 볼 때 (x, y) 자리의 겉면 점
function onFace(x, y) {
  let [lo, hi] = [0.4, 1];
  for (let i = 0; i < 22; i++) {
    const t = (lo + hi) / 2;
    const [, cy, rx, up, down] = along(FACE, t);
    if ((x / max(1e-4, rx)) ** 2 + ((y - cy) / max(1e-4, y > cy ? up : down)) ** 2 < 1) lo = t;
    else hi = t;
  }
  return new V3(x, y, along(FACE, lo)[0]);
}
// 얼굴 겉면에 납작하게 붙인다(앞이 +z인 도형). lift만큼 띄우고 roll만큼 돌린다
function stick(g, x, y, lift = 0, roll = 0) {
  const o = onFace(x, y);
  const n = onFace(x + 4e-3, y).sub(o).cross(onFace(x, y + 4e-3).sub(o)).normalize();
  g.rotateZ(roll);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n));
  return g.translate(...o.addScaledVector(n, lift));
}
// 얼굴 겉면을 따라가는 가는 선(입)
const faceLine = (points) => flat(tube(10, 6, (t) => onFace(...along(points, t)).toArray(), (t) => 0.0052 * sqrt(max(0, 1 - (2 * t - 1) ** 8))), SKIN.dark);

function sheepHead() {
  const skull = p(hull(24, 28, (t, a) => {
    const [z, cy, rx, up, down] = along(FACE, t);
    return [max(0, rx) * cos(a), cy + max(0, sin(a) > 0 ? up : down) * sin(a), z];
  }), SKIN.face, 0.1, 0.008);
  wash(skull, SKIN.muzzle, (x, y, z) => step(0.25, 0.36, z - 0.55 * y)); // 주둥이와 턱은 밝게
  for (const s of [1, -1]) wash(skull, '#EE9C8C', (x, y, z) => 0.6 * exp(-(((x - s * 0.13) / 0.05) ** 2 + ((y + 0.03) / 0.04) ** 2 + ((z - 0.25) / 0.055) ** 2))); // 옅은 볼
  wash(skull, '#C98F80', (x, y, z) => 0.6 * step(0.458, 0.48, z) * step(-0.07, -0.05, y)); // 코
  const l = [skull, faceLine([[0, -0.056], [0, -0.07], [0, -0.085]])]; // Y자 입: 코밑에서 내려와 양쪽으로 살짝 올라간다
  for (const s of [1, -1]) {
    l.push(faceLine([[0, -0.083], [s * 0.022, -0.095], [s * 0.046, -0.09], [s * 0.064, -0.072]]));
    l.push(flat(stick(at(orb(0.0125, 8, 5), 0, 0, 0, { s: [0.5, 1.2, 0.35] }), s * 0.027, -0.033, 0.001, s * 1.05), SKIN.dark)); // 콧구멍
    // 납작한 점 눈, 옅은 반짝임, 반쯤 내려온 눈꺼풀과 눈 끝 선
    const eye = [s * 0.104, 0.062];
    l.push(flat(stick(at(orb(0.034, 14, 6), 0, 0, 0, { s: [0.88, 1.14, 0.32] }), ...eye), '#2A1C18'));
    l.push(flat(stick(at(orb(0.0105, 8, 5), -0.008, 0.007, 0.0105, { s: [1, 1.1, 0.4] }), ...eye), '#FFF7EA'));
    l.push(p(stick(at(new THREE.SphereGeometry(0.0372, 14, 5, 0, TAU, 0, PI * 0.33), 0, 0, 0, { s: [0.97, 1.16, 0.5] }), ...eye, 0, s * -0.16), SKIN.lid, 0.12));
    l.push(flat(stick(tube(12, 5, (t) => [0.0318 * cos(t * PI), 0.0214, 0.0166 * sin(t * PI)], () => 0.0032, { up: [0, 1, 0] }), ...eye, 0, s * -0.16), SKIN.dark));
    // 옆으로 처진 귀: 잎처럼 길쭉하고 앞이 살짝 오목하다. 안쪽은 분홍
    const ear = hull(11, 12, (q, a) => {
      const t = 1 - (1 - q) ** 1.6; // 귀 끝은 촘촘하게 둥글린다
      const w = q === 1 ? 0 : 0.054 * sin(PI * (t * 0.9 + 0.1) ** 1.15) ** 0.62;
      const inner = max(0, sin(a));
      const c = cos(a) * w;
      return [s * (0.112 + 0.17 * t - 0.03 * t * t + c * 0.6), 0.1 + 0.01 * t - 0.15 * t * t + c * 0.8, 0.17 - 0.02 * t + sin(a) * Math.min(0.014, w * 0.4) - inner * inner * w * 0.42, inner * step(0.95, 0.55, abs(cos(a))) * step(0.06, 0.28, t) * step(1, 0.82, t)];
    });
    l.push(wash(p(ear, SKIN.face, 0.08), '#F0A79D'));
  }
  const head = mesh(l);
  head.add(woolly([[0, 0.192, 0.185, 0.066], [0.075, 0.186, 0.135, 0.07], [-0.075, 0.186, 0.135, 0.07], [0, 0.205, 0.08, 0.092], [0.1, 0.135, 0.02, 0.085], [-0.1, 0.135, 0.02, 0.085]].map(([x, y, z, r]) => ({ x, y, z, r })))); // 이마로 내려온 앞머리
  head.position.set(0, 0.84, 0.46);
  return head;
}
// 다리: [높이, 앞뒤 자리, 옆 반지름, 앞뒤 반지름]. 앞다리는 무릎이 앞으로, 뒷다리는 뒤꿈치가 뒤로 나온다
const LEG = {
  front: [[0.53, 0, 0.06, 0.068], [0.42, 0, 0.054, 0.06], [0.33, 0.003, 0.042, 0.045], [0.265, 0.011, 0.0445, 0.047], [0.21, 0.004, 0.036, 0.037], [0.13, 0, 0.0335, 0.035], [0.075, 0.003, 0.0415, 0.043], [0.045, 0.008, 0.038, 0.043]],
  back: [[0.53, 0, 0.08, 0.095], [0.42, -0.008, 0.064, 0.078], [0.33, -0.03, 0.044, 0.053], [0.265, -0.052, 0.042, 0.048], [0.21, -0.042, 0.036, 0.038], [0.13, -0.018, 0.0335, 0.035], [0.075, -0.003, 0.0415, 0.043], [0.045, 0.004, 0.038, 0.043]],
};
const HOOF = [[0.06, 0, 0.004], [0.056, 0.016, 0.004], [0.03, 0.0215, 0.012], [0.005, 0.0245, 0.02], [0, 0.021, 0.02], [0, 0, 0.02]]; // [높이, 반지름, 앞뒤 자리]
function sheepLeg(kind) {
  const shank = p(hull(14, 10, (t, a) => {
    const [y, z, rx, rz] = along(LEG[kind], t);
    return [cos(a) * rx, y, z + sin(a) * rz];
  }), SKIN.face, 0);
  const toe = (s) => p(hull(6, 9, (t, a) => {
    const [y, r, z] = along(HOOF, t);
    return [s * 0.0215 + cos(a) * r * 0.84, y, z + sin(a) * r * 1.35];
  }), SKIN.hoof, 0.3);
  return [wash(shank, SKIN.dark, (x, y) => 0.5 * step(0.3, 0.05, y)), toe(1), toe(-1)]; // 갈라진 발굽 둘
}
// 털을 깎고 나면 드러나는 몸: [앞뒤 자리, 가운데 높이, 옆 반지름, 위아래 반지름]. 목이 머리 쪽으로 이어 올라간다
const BODY = [[-0.45, 0.7, 0, 0], [-0.428, 0.7, 0.115, 0.115], [-0.33, 0.69, 0.224, 0.212], [-0.16, 0.676, 0.285, 0.262], [0.04, 0.668, 0.298, 0.27], [0.2, 0.682, 0.272, 0.26], [0.31, 0.718, 0.214, 0.224], [0.39, 0.768, 0.163, 0.18], [0.45, 0.815, 0.13, 0.145], [0.49, 0.845, 0.1, 0.11], [0.5, 0.85, 0, 0]];
export function shearSheep() {
  const hide = p(hull(20, 24, (t, a) => {
    const [z, cy, rx, ry] = along(BODY, t);
    return [max(0, rx) * cos(a), cy + max(0, ry) * sin(a), z];
  }), tone('#F7E9D6', 1.08), 0.2, 0.008);
  wash(hide, '#E9C3AE', (x, y) => 0.3 * step(0.62, 0.42, y)); // 배 쪽은 살빛이 옅게 비친다
  const head = sheepHead();
  const spots = [[0.14, 0.22, 'front'], [-0.14, 0.22, 'front'], [0.14, -0.22, 'back'], [-0.14, -0.22, 'back']];
  const legs = mesh(spots.flatMap(([x, z, kind]) => sheepLeg(kind).map((g) => at(g, x, 0, z))));
  const bits = woolly([{ y: 0.8, z: -0.47, r: 0.088, s: [0.9, 1.1, 0.9] }, ...spots.map(([x, z, kind]) => ({ x, y: 0.375, z: z + (kind === 'back' ? -0.018 : 0), r: 0.084, s: [1, 0.62, 1.08] }))]); // 꼬리와 다리 끝동
  const g = group(legs, mesh([hide], CROP), head, bits);
  g.scale.setScalar(SHEEP.s);
  g.userData.head = head;
  return g;
}

// 가위: 끝이 -z를 보고, 두 날이 벌어졌다 닫힌다. 손잡이도 함께 벌어진다
export function scissors(handle = '#D9483B') {
  const half = (k) => {
    // 날: 등 쪽은 도톰하고 안쪽(자르는 쪽)은 얇게 갈려 있다
    const blade = hull(12, 6, (t, a) => {
      const [edge, back, th] = [lerp(0.03, -0.002, t ** 1.2), lerp(-0.05, -0.004, t ** 2.2), lerp(0.0095, 0.003, t)];
      const [mid, spine] = [lerp(edge, back, 0.45), lerp(edge, back, 0.93)];
      const [x, y] = [[edge, 0], [mid, th], [spine, th * 0.9], [back, 0], [spine, -th * 0.9], [mid, -th]][Math.round((a / TAU) * 6)];
      return [k * x, k * 0.0095 + y, 0.035 - 0.575 * t];
    }).toNonIndexed();
    blade.computeVertexNormals();
    wash(p(blade, '#B9C5CE', 0, 0.004), '#FFFFFF', (x, y, z, nx) => (k * nx > 0.12 ? 0.9 : 0.25 * step(0, -0.5, z)));
    // 손잡이: 손가락이 닿는 쪽이 도톰한 고리와, 날을 감싸 쥔 목
    const ring = p(tube(30, 8, (t) => [k * (0.103 + 0.07 * cos(t * TAU)), 0, 0.222 + 0.102 * sin(t * TAU)], (t) => 0.0235 + 0.0105 * step(-0.2, 1, cos(t * TAU - 0.5)) + 0.0025 * cos(t * TAU * 3), { loop: true, up: [0, 1, 0] }), handle, 0.2, 0.004);
    const neck = p(tube(7, 8, (t) => along([[k * 0.004, 0, -0.012], [k * 0.02, 0, 0.05], [k * 0.052, 0, 0.1], [k * 0.098, 0, 0.128]], t), (t) => (t ? 0.0235 : 0.0005), { up: [0, 1, 0] }), handle, 0.2, 0.004);
    return mesh([blade, ring, neck], MAT.glossy);
  };
  const [a, b] = [half(1), half(-1)];
  // 가운데 나사: 테두리 고리와 일자 홈
  const screw = mesh([p(at(drum(0.027, 0.027, 0.066, { bevel: 0.008, seg: 14 }), 0, 0, 0), '#DDE4EA', 0.1), p(at(torus(0.027, 0.0055, 20, 5), 0, 0.022, 0, { rx: PI / 2 }), '#8C98A3', 0), flat(at(cbox(0.036, 0.004, 0.007, 0.001), 0, 0.0325, 0, { ry: 0.7 }), '#4C5661')], MAT.glossy);
  const pair = group(a, b, screw);
  pair.rotation.x = 1.12;
  pair.position.set(0, -0.46, 0.2);
  const g = group(pair);
  g.rotation.z = 0.6;
  g.userData.open = (k) => {
    a.rotation.y = 0.34 * k;
    b.rotation.y = -0.34 * k;
  };
  return g;
}

// 바구니: 세로대 사이로 띠가 안팎을 번갈아 지나는 엮은 결, 꼬아 만든 테두리와 손잡이
export function bigBasket(r = 0.42, h = 0.4) {
  const [ROWS, WAVES] = [7, 11];
  const wall = (y) => r * (0.77 + 0.2 * max(0, y / h) ** 0.8 + 0.035 * sin((y / h) * PI));
  const weave = hull(ROWS * 3, WAVES * 6, (t, a) => {
    const j = Math.round(t * ROWS * 3);
    const bulge = j % 3 ? 0.94 : 0; // 띠 하나의 둥근 단면
    const over = cos(a * WAVES + Math.floor(j / 3) * PI); // 1: 세로대 앞으로, -1: 뒤로
    const rr = wall(t * h) + bulge * (0.013 + 0.013 * over);
    return [sin(a) * rr, t * h, cos(a) * rr, 1 - bulge * (0.62 + 0.42 * over)];
  });
  const l = [wash(p(weave, tone('#CD955C', 1.12), 0.16, 0.05, 4), '#6B4020')];
  // 세로대: 띠가 뒤로 들어간 칸에서 드러난다
  for (let i = 0; i < WAVES * 2; i++) {
    const a = (i * PI) / WAVES;
    l.push(p(tube(2, 3, (t) => [sin(a) * (wall(t * h) + 0.008), t * h, cos(a) * (wall(t * h) + 0.008)], () => 0.0115, { up: [cos(a), 0, -sin(a)] }), '#B67B46', 0.16, 0.03, i + 1));
  }
  l.push(p(lathe([[r * 0.95, h], [wall(h * 0.5) - 0.012, h * 0.5], [wall(0) - 0.01, 0.03], [0.001, 0.025]], 26), '#8A5A30', 0.55, 0.05, 7)); // 안쪽
  // 두 가닥을 꼰 줄: 굵기가 비스듬히 돌아가며 골이 진다
  const twist = (size, turns) => (t, a) => {
    const c = cos(2 * a + turns * t * TAU);
    return [size * (0.82 + 0.2 * c), 0.75 * step(0.1, -1, c)];
  };
  const rope = (g, seed) => wash(p(g, tone('#C98F55', 1.1), 0.06, 0.02, seed), '#6B4020');
  l.push(rope(tube(100, 6, (t) => [r * cos(t * TAU), h + 0.004, r * sin(t * TAU)], twist(0.032, 20), { loop: true, up: [0, 1, 0] }), 2));
  l.push(rope(tube(60, 6, (t) => [r * 0.98 * cos(t * PI), h - 0.05 + (r + 0.05) * sin(t * PI), 0], twist(0.027, 14)), 3));
  // 손잡이 밑동을 감은 끈
  for (const s of [1, -1]) for (const y of [0.035, 0.065]) l.push(p(at(torus(0.031, 0.011, 10, 4), s * r * 0.975, h + y, 0, { rx: PI / 2 }), '#9A6636', 0.1));
  return mesh(l);
}

// ── 귤 따기 ───────────────────────────────────────────────────────────
const TREE = { x: 1.62, y: 1.2, z: 0.95, at: 1.42 };
// 가지에 앉을 자리: 나무 겉면의 (가로, 높이) → 앞쪽 깊이
export const onTree = (x, y) => sqrt(max(0.02, 1 - (x / TREE.x) ** 2 - ((y - TREE.at) / TREE.y) ** 2)) * TREE.z;
const LEAVES = ['#5B9E48', '#478A3A', '#86BE58', '#2C6A30'];
const BARK = tone('#8D6B48', 1.15);
// 잎 뭉치 [가로, 높이, 반지름]: 앞면이 onTree에 닿는다. 밑은 비워 줄기와 가지가 보인다
const LOBES = [[0, 2.06, 0.55], [-0.66, 1.87, 0.53], [0.68, 1.84, 0.53], [-1.1, 1.34, 0.5], [1.12, 1.32, 0.5], [-0.46, 1.29, 0.52], [0.48, 1.26, 0.52], [0, 1.7, 0.54], [0.03, 1.02, 0.42]];
// 잎 색: 그늘(0)은 짙은 잎, 볕(1)은 밝은 잎으로 천천히 바뀐다
const leafTone = (leaves, t, k = 1) => {
  const [r, g, b] = along([3, 1, 0, 2].map((i) => new THREE.Color(leaves[i]).toArray()), clamp(t));
  return new THREE.Color().setRGB(r * 1.22 * k, g * 1.02 * k, b * 0.72 * k); // 그늘의 푸른빛을 덜어 삽화의 따뜻한 초록으로
};
// 귤나무: 짙은 속 + 솜송이 수관(plants.mjs의 나무와 같은 결). 가벼운 화면에서는 몽글몽글한 잎 덩어리
export function fruitTree(leaves = LEAVES) {
  const wood = [wash(p(tube(8, 16, (t) => along([[0.02, -0.04, -0.1], [0, 0.1, -0.1], [-0.01, 0.24, -0.1], [0, 0.4, -0.1], [0, 0.62, -0.08]], t), (t, a) => {
    const rib = 0.5 + 0.5 * cos(6 * a + 4 * sin(t * 5)); // 구불구불한 껍질 골
    return [lerp(0.165, 0.1, sqrt(max(0, t))) * (1 + (1 - t) ** 3 * (0.35 + 0.22 * cos(5 * a))) * (1 - 0.07 * rib), 0.6 * rib];
  }), BARK, 0.34, 0.06), '#4A3423')];
  for (const [i, x, y, z] of [[1, -1.0, 1.2, 0.12], [2, 0.98, 1.16, 0.1], [3, -0.46, 1.25, 0.3], [4, 0.42, 1.2, 0.32], [5, 0.05, 1.5, -0.1]]) {
    wood.push(p(tube(7, 7, (t) => along([[0, 0.2, -0.1], [x * 0.3, 0.5, lerp(-0.1, z, 0.35)], [x * 0.66, 0.78, lerp(-0.1, z, 0.75)], [x, y, z]], t), (t) => lerp(0.082, 0.026, t)), BARK, 0.24, 0.06, i));
  }
  const balls = LOBES.map(([x, y, r]) => ({ x, y, z: onTree(x, y) - r, r }));
  // 송이가 보는 쪽: 나무 가운데에서 바깥 60% + 뭉치 가운데에서 바깥 40%. 볕은 위에서 한 방향
  const face = (d, q) => new V3(q[0] / TREE.x, (q[1] - TREE.at) / TREE.y, q[2] / TREE.z).normalize().multiplyScalar(0.6).addScaledVector(new V3(...d), 0.4);
  const sunny = (n) => 0.45 + 0.52 * (n.x * -0.2 + n.y * 0.86 + n.z * 0.24);
  const hidden = (b, q) => balls.some((o) => o !== b && Math.hypot(q[0] - o.x, q[1] - o.y, q[2] - o.z) < o.r * 0.78);
  const puffs = balls.flatMap((b, i) => puffsOn(b, Math.round(6.4 * (b.r / 0.125) ** 2), 0.13, (d, q, rand) => {
    if (d[2] < -0.45 || d[1] < -0.86 || hidden(b, q)) return null;
    return leafTone(leaves, sunny(face(d, q)) + (rand() - 0.5) * 0.07);
  }, { seed: i + 1 })).map((one) => [...one.slice(0, 5), ...face(one.slice(5), one).normalize()]);
  const hearts = [p(at(orb(0.8, 12, 8), 0, 1.5, -0.3, { s: [1.5, 1, 0.8] }), leafTone(leaves, 0.1), 0.3), ...balls.map((b, i) => p(at(orb(b.r * 0.91, 12, 8), b.x, b.y, b.z), leafTone(leaves, 0.45, 1.7), 0.3, 0.02, i + 1))];
  const lumps = balls.map((b, i) => {
    const g = p(lumpy(b, 14, 0.12, { rings: 13, sides: 20, turn: i }), '#FFFFFF', 0.2, 0.03, i + 1);
    const look = ({ x, y, z }) => face([(x - b.x) / b.r / 3, (y - b.y) / b.r / 3, (z - b.z) / b.r / 3], [x, y, z]); // 뭉치마다 따로 밝아지면 브로콜리처럼 보인다
    return wash(together(g, look, (to) => leafTone(leaves, sunny(to) + 0.08, 1.6)), leafTone(leaves, 0.55, 1.3));
  });
  return group(mesh(wood), fluffy(lumps, FOLIAGE, hearts, puffs, LEAF_FLUFF));
}
// 잎 한 장: 밑동이 원점, +y로 뻗고 앞이 +z. 가운데 잎맥을 따라 접히고 끝이 처진다. 잎맥은 밝게 칠한다
export function leaf(len, wide, bend, color, { both = false, seed = 1 } = {}) {
  const g = sheet(4, 5, (u, v) => {
    const c = u * 2 - 1;
    const w = wide * 0.5 * sin(PI * (v * 0.97 + 0.03) ** 0.9) ** 0.7;
    return [c * w, len * v, abs(c) ** 1.4 * w * 0.45 - bend * len * v * v];
  }, { flip: true, both });
  return wash(p(g, color, 0.12, 0.02, seed), '#B9D870', (x) => 0.55 * step(0.006, 0, abs(x)));
}
// 과일이 달리는 잔가지: 윤기 있는 작은 귤잎 다섯 장이 어긋나게 달린다(한 점에서 퍼지면 별 모양 풀로 보인다). 과일의 꼭지가 원점
export function fruitSprig(leaves = LEAVES) {
  const twig = [[-0.13, 0.17, -0.26], [-0.105, 0.135, -0.05], [-0.05, 0.075, 0], [0, 0.004, 0]];
  const l = [p(tube(6, 6, (t) => along(twig, t), (t) => lerp(0.016, 0.009, t)), '#7C7040', 0.1)];
  // [가지의 어디, 기울기(0 위, + 왼쪽), 길이, 앞뒤, 볕]
  for (const [i, [t, a, len, z, sun]] of [[0.44, 0.75, 0.2, 0.04, 0.6], [0.52, -0.45, 0.2, 0.05, 0.78], [0.66, 1.75, 0.19, 0.03, 0.68], [0.82, -1.3, 0.21, 0.03, 0.72], [0.92, 2.5, 0.17, -0.05, 0.42]].entries()) {
    const [x, y, z0] = along(twig, t);
    l.push(at(leaf(len, len * 0.53, 0.22, leafTone(leaves, sun, 1.3), { seed: i + 1 }), x, y, z0 + z, { rz: a, rx: -0.1 }));
  }
  return mesh(l, GLOSS);
}
// 과일 하나: 꼭지가 원점. 귤은 위아래가 눌리고 꼭지 둘레가 오목하며 골이 옅다. green: 아직 덜 익은 것
export function fruitOn(color, { apple = false, green = false } = {}) {
  const R = 0.15;
  const [y0, tall, dent] = [-R * 0.94, R * (apple ? 0.98 : 0.86), apple ? 0.05 : 0.026];
  const body = p(hull(14, 20, (t, a) => {
    const th = t * PI;
    let x = apple ? R * 1.05 * sin(th) * (1 + 0.07 * cos(th)) : R * 1.1 * sin(th) ** 0.94;
    const [up, down] = [step(0.5, 0.3, t), step(0.6, 0.8, t)];
    const y = y0 + tall * cos(th) - dent * exp(-((x / 0.052) ** 2)) * up + dent * 0.46 * exp(-((x / 0.045) ** 2)) * down;
    const rib = (0.5 - 0.5 * cos((apple ? 5 : 9) * a)) * (apple ? step(0.6, 1, t) : exp(-(th ** 2)));
    x *= 1 - 0.035 * rib;
    return [sin(a) * x, y, cos(a) * x, 0.35 * rib + 0.3 * exp(-((x / 0.03) ** 2)) * up];
  }), tone(color, 1.12), 0.42, 0.012);
  // 귤은 골과 꼭지 둘레가 짙고 덜 익은 것은 밑이 살짝 노랗다. 사과는 꼭지 둘레가 노랗고 덜 익은 것은 한쪽 볼이 붉어지려 한다
  if (apple) wash(body, green ? '#F0A58A' : '#F2C24E', (x, y, z) => (green ? 0.4 * step(0.02, 0.14, x) : 0.85 * step(0.085, 0.02, Math.hypot(x, z)) * step(-0.12, -0.05, y)));
  else if (green) wash(body, '#F2CF45', (x, y) => 0.8 * step(-0.15, -0.26, y));
  else wash(body, '#C8701A');
  const top = y0 + tall - dent;
  const l = [p(tube(4, 6, (t) => along([[0, top - 0.004, 0], [0.004, top * 0.5, 0], [0.01, 0.028, -0.008]], t), () => 0.0095), apple ? '#6E5132' : '#7B8A45', 0.1)];
  l.push(at(leaf(0.155, 0.074, 0.3, green ? '#6FA64A' : '#4F9140', { both: true, seed: 3 }), 0.006, -0.008, 0, { rz: -1.15, rx: -0.35, ry: 0.25 }));
  if (!apple) {
    l.push(p(at(orb(0.024, 8, 4), 0, top + 0.003, 0, { s: [1, 0.42, 1] }), '#8D9A52', 0.2)); // 작은 단추 꼭지
    l.push(at(leaf(0.12, 0.058, 0.3, '#5E9E47', { both: true, seed: 5 }), 0, 0, 0, { rz: 0.75, rx: -0.3 }));
  }
  return group(mesh([body], apple ? APPLE : PEEL), mesh(l, GLOSS));
}
