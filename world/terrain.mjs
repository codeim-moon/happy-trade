// 섬의 땅: 둥글게 말려 내려가는 풀밭, 그 아래 흙과 모래, 흙길과 밭. 색은 조각 셰이더에서 칠한다.
import * as THREE from 'three';
import { PAL, rngOf, pick, at, paint } from './kit.mjs';
import { LOT, BUILD_SCALE, R, GROW, BEACH, SIDE, CENTER, LAND_LINK, SEAM, COAST, COASTS, landOf, rimPoint, shoreKind, shoreEdge, shoreReach, MASSIF, PASS, ROAD, clamp, lerp, sstep, outline, heightAt, dockAngle, dNorm, grassAmount, forward, mainDist, mainNorm, plainHeight, linkHeight, massifHeight, passCx, passHalf, passDist, passHeight, roadDist, roadNear } from './geo.mjs';
import { CLOUD_GLSL } from './look.mjs';
import { rockGeo, shellGeo, starGeo, SHELLS, cliffParts, beachParts } from './shore.mjs';
import { coastTexture, COAST_GAP_GLSL } from './sea.mjs';

const RINGS_FAR = [0, 0.18, 0.34, 0.5, 0.63, 0.72, 0.785, 0.82, 0.844, 0.864, 0.876, 0.9, 0.93, 0.96, 0.99, 1.02, 1.13, 1.42, 1.6];
const RINGS_FULL = [0, 0.03, 0.1, 0.18, 0.26, 0.34, 0.42, 0.5, 0.57, 0.63, 0.68, 0.72, 0.755, 0.785, 0.805, 0.82, 0.832, 0.844, 0.855, 0.864, 0.871, 0.876, 0.885, 0.9, 0.915, 0.93, 0.945, 0.96, 0.975, 0.99, 1.0, 1.02, 1.06, 1.13, 1.25, 1.42, 1.6];
const SEGS_FULL = 120;
const NPATH = 24; // 섬의 흙길 18줄 + 지은 마을의 샛길 2줄 + 트럭 타는 곳 가는 길 2줄 + 기차역 가는 길 2줄

// 높이 h(x, z)가 정하는 매끈한 법선. 물에 잠긴 비탈은 위를 보게 해서 해가 안 드는 쪽 물가가 어둡게 비치지 않게 한다
function slopeNormal(h, x, y, z) {
  const e = 0.12;
  const dry = 1 - clamp((0.12 - y) / 0.3);
  const nx = (h(x - e, z) - h(x + e, z)) * dry;
  const nz = (h(x, z - e) - h(x, z + e)) * dry;
  const len = Math.hypot(nx, 2 * e, nz);
  return [nx / len, (2 * e) / len, nz / len];
}
// spots: [섬 안 x, z, 가장자리를 재는 값(0.875부터 풀밭이 말려 내려가고 1이 물가), 낮출 만큼]
function groundGeometry(id, spots, index) {
  const h = (x, z) => heightAt(id, x, z);
  const pos = new Float32Array(spots.length * 3);
  const nor = new Float32Array(spots.length * 3);
  const edge = new Float32Array(spots.length);
  const kind = new Float32Array(spots.length);
  spots.forEach(([x, z, d, sink = 0], i) => {
    const y = h(x, z);
    pos.set([x, y - sink, z], i * 3);
    nor.set(slopeNormal(h, x, y, z), i * 3);
    edge[i] = d;
    kind[i] = shoreKind(x + CENTER[id][0], z + CENTER[id][1]);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geometry.setAttribute('aD', new THREE.BufferAttribute(edge, 1));
  geometry.setAttribute('aK', new THREE.BufferAttribute(kind, 1));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

// ── 땅(geo.mjs의 COASTS): 큰 땅(지평들 – 산길 – 대관골)과 섬 둘 ─────────────────────────────
// 마을 땅 둘과 산길 땅이 저마다 제 몫을 그리고, 세계 |z| = SEAM인 줄에서 만난다. 그 줄의 점(seamRow)과 높이, 색을 칠하는 식이 양쪽이 같아서 이음새가 보이지 않는다.
// 점을 모아 둔다. 이미 있는 점에 gap보다 가까우면 버린다. still: 자리를 흩뜨리지 않는 점(이음새 줄)
function pointNet() {
  const px = [];
  const pz = [];
  const still = [];
  const cells = new Map();
  const cellOf = (v) => Math.floor(v / 2);
  const crowded = (x, z, gap) => {
    for (let i = cellOf(x - gap); i <= cellOf(x + gap); i++) {
      for (let j = cellOf(z - gap); j <= cellOf(z + gap); j++) {
        for (const k of cells.get(`${i},${j}`) ?? []) if (Math.hypot(px[k] - x, pz[k] - z) < gap) return true;
      }
    }
    return false;
  };
  return {
    px,
    pz,
    add(x, z, gap = 0, fix = false) {
      if (gap && crowded(x, z, gap)) return;
      const key = `${cellOf(x)},${cellOf(z)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(px.length);
      still.push(fix);
      // 아주 조금 흩뜨린다(네 점이 한 원에 놓이면 세모를 고르지 못한다)
      px.push(fix ? x : x + (vhash(px.length, 3) - 0.5) * 0.004);
      pz.push(fix ? z : z + (vhash(px.length, 8) - 0.5) * 0.004);
    },
    // 가장 통통한 세모들로 잇는다. 이음새 줄의 점은 세모를 고를 때만 흩뜨리고 자리는 그대로 둔다
    triangles: () => triangulate(px.map((x, i) => (still[i] ? x + (vhash(i, 3) - 0.5) * 0.004 : x)), pz.map((z, i) => (still[i] ? z + (vhash(i, 8) - 0.5) * 0.004 : z))),
  };
}
// 물가를 따라가는 줄들: 해안선까지의 거리(땅 안쪽이 -). 풀밭이 말려 내려가는 곳, 흙 둑, 모래, 물속 치마가 이 줄에서 갈린다
const shoreRows = (far) => (far ? RINGS_FAR : RINGS_FULL).filter((d) => d > 0.8 && d < 1.2).map((d) => (d - 1) * R);
// every: 해안선 점을 몇 개에 하나씩 쓰는가. ok(x, z): 점을 놓아도 되는 곳
function addShore(net, rows, every, ok, coast = COAST) {
  for (const row of rows) {
    let last = null;
    for (let i = 0; i < coast.n; i += every) {
      const off = shoreReach(coast.kind[i], row); // 모래사장에서는 넓게, 절벽에서는 촘촘히
      const x = coast.x[i] + coast.nx[i] * off;
      const z = coast.z[i] + coast.nz[i] * off;
      if (!ok(x, z) || Math.abs(mainDist(x, z) - off) > 0.1 + Math.abs(off) * 0.03) continue; // 굽은 곳에서 접혀 들어간 점은 버린다
      if (last && Math.hypot(x - last[0], z - last[1]) < every * 0.4) continue;
      last = [x, z];
      net.add(x, z, 0.05);
    }
  }
}
// 이음새 줄(세계 z)에 놓는 점들의 x: 물가에서는 위의 줄들과 같은 자리, 가운데는 1.3m쯤마다
const seams = {};
function seamRow(wz) {
  if (seams[wz]) return seams[wz];
  const reach = (side, off) => {
    let [a, b] = [-66 + side * 10, -66 + side * 40];
    for (let i = 0; i < 40; i++) {
      const m = (a + b) / 2;
      if (mainDist(m, wz) < off) a = m;
      else b = m;
    }
    return a;
  };
  const rows = shoreRows(false);
  const west = rows.map((off) => reach(-1, off)).reverse();
  const east = rows.map((off) => reach(1, off));
  const [from, to] = [west[west.length - 1], east[0]];
  const n = Math.round((to - from) / 1.3);
  return (seams[wz] = [...west, ...Array.from({ length: n - 1 }, (_, i) => lerp(from, to, (i + 1) / n)), ...east]);
}
const SEAM_GAP = 0.66; // 이음새 줄에서 이만큼 안에는 다른 점을 놓지 않는다(그 줄이 세모의 변으로 남게)
const SEA_EDGE = 3.4; // 물가에서 이만큼 나가면 물속이라 보이지 않는다

// 마을 쪽 몫: 마을 안은 둥근 고리, 물가는 해안선을 따라가는 줄, 그 사이 새 땅은 흩뿌린 점
// far: 멀리서 볼 때 쓰는 성긴 땅(세모 4분의 1)
export function buildTerrainGeometry(id, far = false) {
  const [cx, cz] = CENTER[id];
  const linked = LAND_LINK.includes(id);
  const side = Math.sign(cz);
  const net = pointNet();
  const inside = (z, gap) => !linked || z * side > SEAM + gap;
  if (linked) for (const x of seamRow(side * SEAM)) {
    net.add(x, side * SEAM, 0, true);
    net.add(x, side * (SEAM - 0.4), 0, true); // 산길 땅 밑으로 조금 들어간 자락(실금이 비치지 않게)
  }
  for (const d of far ? RINGS_FAR : RINGS_FULL) {
    if (d > 0.8) break;
    const n = d ? clamp(Math.round((d * R * 6.283) / (far ? 2.2 : 1.1)), 6, far ? 60 : SEGS_FULL) : 1;
    for (let j = 0; j < n; j++) {
      const th = (j / n) * Math.PI * 2;
      const r = d * outline(id, th);
      net.add(cx + Math.cos(th) * r, cz + Math.sin(th) * r);
    }
  }
  addShore(net, shoreRows(far), far ? 4 : 2, (x, z) => inside(z, SEAM_GAP) && dNorm(id, x - cx, z - cz) > 0.795, COASTS[landOf(id)]);
  const g = far ? 2.9 : 1.5;
  const [left, top] = linked ? [-105, SEAM] : [cx - 40, side * cz - 40];
  for (let j = 0; j * g < 82; j++) {
    for (let i = 0; i * g < 82; i++) {
      const x = left + (i + (j % 2) * 0.5 + (vhash(i + 7, j) - 0.5) * 0.6) * g;
      const z = side * (top + (j + 0.6 + (vhash(i + 31, j + 17) - 0.5) * 0.6) * g);
      if (inside(z, SEAM_GAP) && shoreEdge(x, z) < -5.2 && dNorm(id, x - cx, z - cz) > 0.81) net.add(x, z, g * 0.6);
    }
  }
  const { px, pz } = net;
  const tris = net.triangles();
  const index = [];
  for (let k = 0; k < tris.length; k += 3) {
    const x = (px[tris[k]] + px[tris[k + 1]] + px[tris[k + 2]]) / 3;
    const z = (pz[tris[k]] + pz[tris[k + 1]] + pz[tris[k + 2]]) / 3;
    if (!inside(z, -0.4) || shoreEdge(x, z) > SEA_EDGE) continue;
    if (id === MASSIF.on && massifHeight(x - cx, z - cz) > 3.2) continue; // 뒷산 밑에 묻혀 보이지 않는 곳
    index.push(tris[k], tris[k + 1], tris[k + 2]);
  }
  return groundGeometry(id, px.map((x, i) => [x - cx, pz[i] - cz, mainNorm(x, pz[i]), inside(pz[i], -0.1) ? 0 : 0.07]), index);
}

// 마을 땅과 산길 땅이 함께 쓰는 식: 이음새 양쪽에서 무늬와 빛깔이 똑같이 나온다
const LAND_GLSL = /* glsl */ `
float ghash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ghash(i), ghash(i + vec2(1.0, 0.0)), f.x), mix(ghash(i + vec2(0.0, 1.0)), ghash(i + vec2(1.0, 1.0)), f.x), f.y);
}
#ifdef ISLE_HIGH
// 풀잎 결: 칸마다 자리·기울기·길이가 다른 잎을 두 겹으로
float bladeLayer(vec2 g, float keep) {
  vec2 cell = floor(g);
  float r1 = ghash(cell), r2 = ghash(cell + 17.3);
  float t = fract(g.y) / (0.7 + 0.3 * r2);
  float side = abs(fract(g.x) - 0.5 - (r1 - 0.5) * 0.3 - (r2 - 0.5) * 0.9 * t);
  float leaf = (1.0 - smoothstep(0.30 * (1.0 - t), 0.46 * (1.0 - t), side)) * step(t, 1.0) * step(r1, keep);
  return mix(-0.05, -0.05 + t * 0.2, leaf);
}
#endif
// 풀 아래: 젖은 모래 → 모래 → 흙 둑. h: 높이
vec3 sandColor(float h, float n2, vec3 wet, vec3 dry) { return mix(wet, dry, smoothstep(0.03, 0.22, h)) * (0.95 + 0.1 * n2); }
vec3 soilColor(float h, float n1, vec3 soil, vec3 dark) { return mix(soil, dark, clamp(0.25 + 0.5 * n1 + 0.25 * sin(h * 38.0 + n1 * 5.0), 0.0, 1.0)); }
float bankAmount(float h, float n2) { return smoothstep(0.36, 0.5, h + (n2 - 0.5) * 0.07); }
// 풀밭. m: 가장자리에서 안쪽으로 0~1(말려 내려가는 가장자리는 조금 짙게). tune: 두 번째 땅빛을 섞는 양, 얼룩의 세기, 풀잎 결의 세기
vec3 lawnColor(vec2 p, float n1, float n2, float m, vec3 grass, vec3 grass2, vec3 tune, out float blade) {
  vec3 g = grass;
  blade = 0.0;
  #ifdef ISLE_HIGH
    float big = gnoise(p * 0.17 + 3.0);
    g *= mix(vec3(1.0), mix(vec3(0.8, 0.93, 0.9), vec3(1.1, 1.07, 0.8), smoothstep(0.22, 0.78, big)), tune.y);
    g *= 0.93 + 0.14 * gnoise(p * 0.5 + 20.0);
    g = mix(g, grass2 * (0.92 + 0.16 * n2), tune.x * smoothstep(0.42, 0.66, gnoise(p * 0.33 + 9.0) * 0.75 + n1 * 0.25));
    vec2 q = vec2(p.x + n1 * 0.6, -p.y);
    blade = (bladeLayer(q * vec2(5.5, 2.6), 1.0) + bladeLayer(q * vec2(9.0, 4.4) + 7.7, 0.4)) * tune.z;
    float bright = clamp(blade * 6.0 + 0.5, 0.0, 1.0);
    g *= (1.0 + blade) * mix(vec3(0.96, 0.97, 1.03), vec3(1.03, 1.02, 0.95), bright);
  #else
    g *= 0.94 + 0.12 * n1;
  #endif
  return g * (1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.5, m)));
}
// 풀밭 g 위에 흙길을 그린다. seg: 길 가운데 줄까지, plaza: 광장 가장자리까지(길뿐이면 큰 값). path: 길이 덮은 정도
vec3 trackColor(vec3 g, vec2 p, float plaza, float seg, float n1, float n2, vec3 dirt, out float path) {
  float pd = min(plaza, seg);
  float w = 1.15 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.3;
  vec3 pc = dirt * (0.9 + 0.16 * n2);
  #ifdef ISLE_HIGH
    // 가장자리는 풀이 들쭉날쭉 덮는다(흐릿한 띠 대신 잘게 갈라진 경계)
    float fray = gnoise(p * 6.5 + 13.0);
    path = 1.0 - smoothstep(w - 0.2, w + 0.02, pd + (fray - 0.5) * 0.3);
    // 부드러운 얼룩과 잔 자국(칸이 보이지 않게 매끈한 잡음으로)
    pc *= 0.93 + 0.13 * smoothstep(0.25, 0.75, gnoise(p * 1.5 + 5.0));
    pc *= 1.0 - 0.07 * smoothstep(0.62, 0.8, gnoise(p * 8.0 + 31.0)) + 0.05 * smoothstep(0.68, 0.88, gnoise(p * 12.0 + 3.0));
    pc *= 1.0 - 0.1 * smoothstep(w - 0.6, w - 0.1, pd); // 길가는 조금 짙은 흙
    // 수레바퀴 자국 두 줄과 그 사이에 난 풀(광장 안에서는 사라지고, 군데군데 끊긴다)
    float lane = smoothstep(0.1, 0.7, plaza - seg) * (1.0 - smoothstep(0.7, 0.9, seg));
    float rut = (1.0 - smoothstep(0.05, 0.13, abs(seg - 0.37 + (n2 - 0.5) * 0.07))) * lane * smoothstep(0.3, 0.6, gnoise(p * 0.7 + 50.0));
    pc *= 1.0 - 0.16 * rut;
    float strip = (1.0 - smoothstep(0.04, 0.2, seg + (fray - 0.5) * 0.18)) * lane * smoothstep(0.42, 0.7, gnoise(p * 1.1 + 80.0));
    pc = mix(pc, g * 0.95, strip * 0.5);
    // 자갈: 밝은 잔돌과 그 옆의 옅은 그늘
    pc *= 1.0 + 0.1 * smoothstep(0.72, 0.84, gnoise(p * 19.0 + 70.0)) - 0.06 * smoothstep(0.7, 0.8, gnoise(p * 19.0 + vec2(70.4, 69.7)));
    pc = mix(pc, g, smoothstep(0.62, 0.8, gnoise(p * 2.3 + 40.0)) * smoothstep(w - 0.9, w, pd) * 0.8);
  #else
    path = 1.0 - smoothstep(w - 0.3, w + 0.06, pd);
  #endif
  return mix(g, pc, path);
}
`;

const GROUND_GLSL = /* glsl */ `
uniform float uBeach, uSide, uDockTh, uTime;
uniform vec4 uPath[${NPATH}];
uniform float uPathEnd[${NPATH}];
uniform vec3 uPlaza;
uniform vec4 uPatch[2];
#ifdef ISLE_LOTS
uniform vec4 uLot[ISLE_LOTS]; // 새 땅의 빈 땅: 가운데 x, z와 돌린 각의 cos, sin
uniform vec2 uLotHalf;
#endif
uniform vec3 uPatchCol, uGrass, uSoil, uSoilDark, uSand, uSandWet, uPathCol;
uniform vec3 uGrass2; // 기후에 따라 얼룩져 섞이는 두 번째 땅빛(눈밭 사이 풀, 모래땅 사이 마른 풀)
uniform vec3 uTune; // 섞는 양, 누런·푸른 얼룩의 세기, 풀잎 결의 세기
uniform vec2 uCenter;
varying vec2 vLp;
varying float vH;
varying float vK; // 물가의 종류: -1 모래사장, 0 흙 둑, 1 절벽
uniform vec3 uRock;
varying float vD; // 가장자리를 재는 값: 0.875부터 풀밭이 말려 내려가고 1이 물가
uniform vec3 uFoam;
${COAST_GAP_GLSL}
${LAND_GLSL}
// 선분까지의 거리. tip이 1이면 끝으로 갈수록 멀다고 쳐서 길이 가늘어지며 풀밭으로 스민다
float segDist(vec2 p, vec4 s, float tip) {
  vec2 pa = p - s.xy, ba = s.zw - s.xy;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) + tip * smoothstep(0.3, 1.0, h) * 0.95;
}
vec3 groundColor() {
  vec2 p = vLp;
  float d = vD;
  float n1 = gnoise(p * 0.9);
  float n2 = gnoise(p * 3.7 + 11.0);
  float m = clamp((0.875 - d) / 0.06, 0.0, 1.0);
  if (uBeach > 0.5) {
    float gx = uSide * p.x;
    m = min(m, clamp((${BEACH.at.toFixed(2)} + ${BEACH.a1.toFixed(2)} * sin(gx * ${BEACH.f1.toFixed(3)} + 1.0) + ${BEACH.a2.toFixed(2)} * sin(gx * ${BEACH.f2.toFixed(3)} + 0.4) - p.y) / 1.8, 0.0, 1.0));
  }
  float da = abs(atan(p.y, p.x) - uDockTh);
  da = min(da, 6.2831853 - da);
  float ramp = (1.0 - smoothstep(1.5, 2.9, da * length(p))) * smoothstep(0.62, 0.72, d);
  m *= 1.0 - ramp;
  float grass = smoothstep(0.0, 0.09, m + (n2 - 0.5) * 0.05);

  vec3 ground = sandColor(vH, n2, uSandWet, uSand);
  float sandy = max(uBeach * step(-0.3, -vK), smoothstep(0.12, 0.6, -vK));
  float rocky = smoothstep(0.1, 0.4, vK) * smoothstep(0.93, 0.8, abs(d - 0.93) + 0.8);
  if (sandy > 0.01) {
    // 바닷가 모래: 바람이 남긴 옅은 물결 무늬와 잔 알갱이
    float rip = sin(p.y * 10.5 + sin(p.x * 0.85 + n1 * 4.0) * 2.3 + n2 * 2.2);
    float ripK = smoothstep(0.3, 0.62, gnoise(p * 0.33 + 7.0)) * smoothstep(0.3, 0.6, vH) * sandy;
    ground *= 1.0 + 0.055 * rip * ripK;
    ground *= 0.975 + 0.05 * gnoise(p * 13.0);
    // 모래 위로 얇게 올라왔다 나가는 물: 젖은 자국과 흰 거품. 땅 그물의 각진 물가 선도 이 띠가 덮는다
    if (vH < 0.7) {
      float gap = -coastGap(p + uCenter) + (n2 - 0.5) * 0.34;
      float reach = 0.62 + 0.36 * sin(uTime * 0.85 + gnoise((p + uCenter) * 0.16) * 9.0);
      ground = mix(ground, uSandWet * 0.86, (1.0 - smoothstep(0.75, 1.5, gap)) * 0.75 * sandy);
      float lace = gnoise(p * 5.2 + uTime * 0.12);
      ground = mix(ground, uFoam * vec3(0.9, 0.915, 0.9), (1.0 - smoothstep(reach - 0.1, reach, gap)) * mix(1.0, smoothstep(0.2, 0.42, lace), smoothstep(reach - 0.45, reach, gap)) * sandy);
    }
  }
  ground = mix(ground, soilColor(vH, n1, uSoil, uSoilDark), bankAmount(vH, n2) * (1.0 - sandy));
  ground = mix(ground, uRock * (0.72 + 0.3 * n1 + 0.16 * sin(vH * 9.0 + n1 * 3.0)), rocky * smoothstep(0.05, 0.4, vH));
  ground = mix(ground, uPathCol * (0.9 + 0.2 * n2), ramp * step(0.3, vH));
  ground *= 1.0 - 0.3 * smoothstep(0.02, 0.0, m) * smoothstep(0.52, 0.64, vH) * (1.0 - ramp);

  float blade;
  vec3 g = lawnColor(p, n1, n2, m, uGrass, uGrass2, uTune, blade);

  // 밭(갈아 놓은 흙)
  float tilledK = 0.0;
  for (int i = 0; i < 2; i++) {
    vec2 b = abs(p - uPatch[i].xy) - uPatch[i].zw;
    float sd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.7 + (n1 - 0.5) * 0.7;
    tilledK = max(tilledK, 1.0 - smoothstep(-0.25, 0.15, sd));
  }
  vec3 tilled = uPatchCol * (0.88 + 0.16 * n2) * (0.92 + 0.08 * sin(p.y * 6.5 + n1 * 2.0));
  g = mix(g, tilled, tilledK);

  #ifdef ISLE_LOTS
  // 새 땅의 빈 땅: 고르게 다진 밝은 흙. 가장자리는 풀이 들쭉날쭉 덮고, 안에도 풀이 조금 남는다
  float lotD = 99.0;
  for (int i = 0; i < ISLE_LOTS; i++) {
    vec2 q = p - uLot[i].xy;
    q = abs(vec2(q.x * uLot[i].z - q.y * uLot[i].w, q.y * uLot[i].z + q.x * uLot[i].w)) - uLotHalf;
    lotD = min(lotD, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
  }
  if (lotD < 1.0) {
    float worn = gnoise(p * 0.55 + 60.0) * 0.7 + n2 * 0.3;
    vec3 yard = mix(uPathCol, uSand, 0.42) * (0.92 + 0.1 * n2 + 0.05 * n1);
    #ifdef ISLE_HIGH
      yard *= 1.0 + 0.09 * smoothstep(0.72, 0.84, gnoise(p * 17.0 + 70.0)) - 0.06 * smoothstep(0.66, 0.8, gnoise(p * 9.0 + 31.0));
    #endif
    float yardK = 1.0 - smoothstep(-0.55, 0.1, lotD + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.5);
    yardK *= 1.0 - 0.75 * smoothstep(0.62, 0.78, worn);
    g = mix(g, yard, yardK * 0.92);
  }
  #endif

  // 흙길과 광장
  float pdPlaza = length(p - uPlaza.xy) - uPlaza.z + 1.15;
  float pdSeg = 99.0;
  for (int i = 0; i < ${NPATH}; i++) pdSeg = min(pdSeg, segDist(p, uPath[i], uPathEnd[i]));
  float path;
  g = trackColor(g, p, pdPlaza, pdSeg, n1, n2, uPathCol, path);
  ground = mix(ground, ground * mix(vec3(0.9, 0.87, 0.82), vec3(0.955, 0.94, 0.905), uBeach), path * (1.0 - grass) * 0.8);
  if (uBeach > 0.5 && p.y > 12.0) { // 서귤섬 앞 모래밭: 역과 다리로 가는 길은 다져진 흙길로 또렷하게
    float onSand;
    ground = mix(ground, trackColor(ground, p, 99.0, pdSeg, n1, n2, mix(uPathCol, uSand, 0.4), onSand), smoothstep(12.0, 15.0, p.y));
  }

  vec3 c = mix(ground, g, grass);
  #ifdef ISLE_HIGH
    float cl = gnoise((p + uCenter) * 0.03 + uTime * vec2(0.014, 0.008));
    c *= 1.0 - 0.15 * smoothstep(0.52, 0.8, cl);
  #endif
  return c;
}
`;

// 고화질 땅: 구름 그림자를 바다·나무·건물과 같은 식(look.mjs의 cloudShade)으로 바꾼다. 가벼운 화면 글은 위 그대로다
// 땅 꼭짓점은 1~2m 간격이고 구름 무늬는 수십 m라서 꼭짓점에서 한 번 세어 넘긴다(점마다 세지 않아 덜 무겁다)
const OLD_CLOUD = `    float cl = gnoise((p + uCenter) * 0.03 + uTime * vec2(0.014, 0.008));
    c *= 1.0 - 0.15 * smoothstep(0.52, 0.8, cl);`;
if (!GROUND_GLSL.includes(OLD_CLOUD)) console.warn('땅 구름 그림자 자리를 찾지 못했어요');
const GROUND_HIGH_GLSL = 'varying float vCloudT;\n' + GROUND_GLSL.replace(OLD_CLOUD, '    c *= vCloudT;');
const GROUND_HIGH_VERT = `varying float vCloudT;\nuniform float uTime;\nuniform vec2 uCenter;\n${CLOUD_GLSL}`;

// 기후마다 다른 땅빛. 따뜻한 곳(mild)은 처음 값 그대로다.
// mix: 두 번째 땅빛을 얼룩으로 섞는 양, vary: 누런·푸른 얼룩의 세기, blade: 풀잎 결의 세기(고화질에서만 쓰인다)
function groundLook(id, climate, high) {
  const mild = {
    grass: high ? (id === 'C' ? '#86A052' : '#96A254') : id === 'C' ? '#7FA552' : '#8CAA50', // 아침 햇빛을 받으면 누런 올리브빛이 되는 풀색(파랑이 0으로 떨어지지 않게)
    grass2: '#96A254',
    soil: PAL.soil[1],
    soilDark: PAL.soil[3],
    sand: high && id === 'D' ? '#F7DDA6' : PAL.sand[0], // 바닷가 섬은 밝고 따뜻한 모래빛(넓은 갈색 판은 진흙처럼 보인다)
    sandWet: high && id === 'D' ? '#E2C286' : PAL.sand[3],
    path: PAL.soil[2],
    mix: 0,
    vary: 1,
    blade: 1,
  };
  if (climate === 'hot') return { ...mild, grass: high ? '#86A250' : '#80A852', grass2: '#6B8C4A', mix: 0.5, soil: '#B27C55', soilDark: '#8B5B3E', sand: '#F6E3B6', sandWet: '#DEC694', path: '#C29266' };
  if (climate === 'dry') return { ...mild, grass: high ? '#CDB77E' : '#CBB67C', grass2: '#A9A562', mix: 0.55, vary: 0.6, soil: '#C59B69', soilDark: '#A37D51', sand: '#EDCD92', sandWet: '#D0AF76', path: '#B98B5E' };
  if (climate === 'cold') return { ...mild, grass: '#CBD5DE', grass2: '#8F9A6E', mix: 0.4, vary: 0.25, blade: 0.4, soil: '#8E8378', soilDark: '#6E655C', sand: '#BCC4CB', sandWet: '#929EA8', path: '#A89A8A' };
  return mild;
}
const TONES = { uGrass: 'grass', uGrass2: 'grass2', uSoil: 'soil', uSoilDark: 'soilDark', uSand: 'sand', uSandWet: 'sandWet', uPathCol: 'path' };
function fillTones(u, look) {
  for (const [name, key] of Object.entries(TONES)) u[name].value.set(look[key]);
  u.uTune.value.set(look.mix, look.vary, look.blade);
}
// 마을마다 땅빛 묶음 하나. 산길 땅의 재질도 같은 묶음을 쓴다(마을의 기후가 바뀌면 이어진 들도 함께 바뀐다)
function tonesOf(shared, id, high) {
  const all = (shared.landTones ??= {});
  const key = `${id}-${high ? 'high' : 'light'}`;
  if (!all[key]) {
    all[key] = { uTune: { value: new THREE.Vector3(0, 1, 1) } };
    for (const name of Object.keys(TONES)) all[key][name] = { value: new THREE.Color() };
    fillTones(all[key], groundLook(id, 'mild', high));
  }
  return all[key];
}
// 이미 만든 땅 재질의 빛깔만 기후에 맞게 바꾼다
export function setGroundClimate(material, id, climate) {
  fillTones(material.userData.uniforms, groundLook(id, climate, material.userData.high));
}

export function makeTerrainMaterial(id, layout, shared, high, climate = 'mild') {
  const material = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const paths = [];
  const ends = [];
  const lines = [...layout.paths, ...(layout.truck?.road ?? []), ...(layout.rail?.road ?? [])]; // 트럭 길과 역 가는 길은 layout.paths에 넣지 않는다(돌·풀을 놓는 주사위 순서가 바뀌지 않게)
  for (let i = 0; i < NPATH; i++) {
    const s = lines[i] ?? [99, 99, 99, 99, 0];
    paths.push(new THREE.Vector4(s[0], s[1], s[2], s[3]));
    ends.push(s[4] ?? 0);
  }
  const f = layout.field;
  const patches = [new THREE.Vector4(99, 99, 0, 0), new THREE.Vector4(99, 99, 0, 0)];
  if (layout.theme === 'field') patches[0].set(f.x, f.z, f.hx, f.hz);
  const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
  const uniforms = {
    ...tonesOf(shared, id, high), // 빛깔은 setGroundClimate가 채운다
    uBeach: { value: id === 'D' ? 1 : 0 },
    uRock: { value: c({ A: '#8A6E4E', B: '#7C6C59', C: '#6E6963', D: '#4C4F58', N: '#8A7A60' }[id]) },
    uSide: { value: SIDE[id] },
    uDockTh: { value: dockAngle(id) > Math.PI ? dockAngle(id) - Math.PI * 2 : dockAngle(id) },
    uTime: shared.uTime,
    uCoast: { value: coastTexture() },
    uFoam: { value: c(PAL.sea.foam) },
    uPath: { value: paths },
    uPathEnd: { value: ends },
    uPlaza: { value: new THREE.Vector3(layout.plaza.x, layout.plaza.z, layout.plaza.r) },
    uPatch: { value: patches },
    uPatchCol: { value: c('#B58A3C') }, // 밀밭 바닥은 짚빛(위에서 보아도 금빛으로 읽히게)
    uCenter: { value: new THREE.Vector2() },
  };
  const lots = id === 'N' ? layout.slots.length : 0;
  if (lots) {
    uniforms.uLot = { value: layout.slots.map((s) => new THREE.Vector4(s.x, s.z, Math.cos(s.ry), Math.sin(s.ry))) };
    uniforms.uLotHalf = { value: new THREE.Vector2((LOT.w / 2) * BUILD_SCALE, (LOT.d / 2) * BUILD_SCALE) };
  }
  material.userData.uniforms = uniforms;
  material.userData.high = high;
  setGroundClimate(material, id, climate);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aD, aK;\nvarying float vK;\nvarying vec2 vLp;\nvarying float vH;\nvarying float vD;${high ? `\n${GROUND_HIGH_VERT}` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLp = transformed.xz;\nvH = transformed.y;\nvD = aD;\nvK = aK;${high ? '\nvCloudT = cloudShade(transformed.xz + uCenter, uTime);' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${lots ? `#define ISLE_LOTS ${lots}\n` : ''}${high ? `#define ISLE_HIGH\n${GROUND_HIGH_GLSL}` : GROUND_GLSL}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = groundColor();');
  };
  material.customProgramCacheKey = () => `isle-ground-${high ? 'high' : 'light'}${lots ? '-lots' : ''}`;
  return material;
}

// ── 땅 위의 작은 것들(움직이지 않는 것, 섬의 한 덩어리로 합쳐진다) ─────────────
// climate: 메마른 곳은 바위가 모래빛이고 땅에 돌이 더 구른다. 추운 곳은 바위에 눈이 얹히고 눈 더미가 있다.
export function buildDecor(id, layout, free, climate = 'mild') {
  const rand = rngOf(id.charCodeAt(0) * 7 + 3);
  const solid = [];
  const y = (x, z) => heightAt(id, x, z);
  const stones = climate === 'dry' ? ['#C9A77C', '#B8956A', '#D6B98E', '#A88762'] : PAL.stone;
  const cap = climate === 'cold' ? { top: '#EDF2F7' } : {};
  // 트럭이 다니는 흙길이나 기찻길에 걸리는 자리인가(섬 안 좌표). 산길 땅(|z| < SEAM)이 덮은 옛 물가도 뺀다: 바위가 비탈에 올라앉아 고갯길 카메라 앞을 막는다
  const linked = LAND_LINK.includes(id);
  const onRoad = (x, z, r) => (linked && (Math.abs(z + CENTER[id][1]) < SEAM || roadDist(x + CENTER[id][0], z + CENTER[id][1]) < PASS.road + 0.9 + r)) || (!linked && !!layout.truck && layout.truck.side * z > 0 && Math.abs(x - layout.truck.x) < 1.7 + r) || (!!layout.rail && layout.rail.side * x > 3 && Math.abs(z - layout.rail.z) < 1.3 + r);
  // 물가 바위. blocks: 걸음을 막는 바위 [x, z, 둘레]
  const blocks = (solid.blocks = []);
  const rocks = id === 'D' ? 9 : 6;
  for (let i = 0; i < rocks; i++) {
    const th = rand() * Math.PI * 2;
    if (Math.abs(th - dockAngle(id)) < 0.5) continue;
    const d = 0.94 + rand() * 0.22;
    const [x, z] = linked ? [Math.cos(th) * outline(id, th) * d, Math.sin(th) * outline(id, th) * d] : rimPoint(id, th, d);
    const size = 0.45 + rand() * 0.75;
    const rock = paint(at(rockGeo(size, i + 1, 2), x, Math.max(y(x, z), -0.25) + size * 0.2, z, { ry: rand() * 6 }), pick(stones, rand), { shade: 0.3, jitter: 0.04, seed: i + 5, ...cap });
    if (!onRoad(x, z, size)) solid.push(rock), blocks.push([x, z, size * 0.85]); // 산길이나 기찻길 위에 놓인 바위는 뺀다(주사위는 그대로 굴린다)
    if (rand() < 0.6) {
      const s2 = size * 0.5;
      const x2 = x + (rand() - 0.5) * 2;
      const z2 = z + (rand() - 0.5) * 2;
      const rock2 = paint(at(rockGeo(s2, i + 31, 2), x2, Math.max(y(x2, z2), -0.2) + s2 * 0.2, z2, { ry: rand() * 6 }), pick(stones, rand), { shade: 0.3, jitter: 0.04, seed: i + 9, ...cap });
      if (!onRoad(x2, z2, s2)) solid.push(rock2), blocks.push([x2, z2, s2 * 0.85]);
    }
  }
  // 기후에 따라 풀밭에 더 놓는 것(주사위를 따로 써서 다른 것의 자리가 달라지지 않게 한다. 낮아서 걸음을 막지 않는다)
  if (climate === 'dry' || climate === 'cold') {
    const rand3 = rngOf(id.charCodeAt(0) * 17 + 9);
    for (let i = 0, t = 0; i < 12 && t < 300; t++) {
      const a = rand3() * Math.PI * 2;
      const rr = (4 + rand3() * 12.5) * GROW;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      if (grassAmount(id, x, z) < 0.99 || dNorm(id, x, z) > 0.8 || !free(x, z)) continue;
      if (climate === 'dry') {
        const r = 0.14 + rand3() * 0.2;
        solid.push(paint(at(rockGeo(r, i + 110), x, y(x, z) + r * 0.2, z, { ry: rand3() * 6 }), stones[i % stones.length], { shade: 0.25, jitter: 0.04, seed: i + 11 }));
      } else {
        const r = 0.5 + rand3() * 0.5;
        solid.push(paint(at(new THREE.SphereGeometry(r, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), x, y(x, z) - 0.03, z, { ry: rand3() * 6, s: [1, 0.3, 0.8 + rand3() * 0.3] }), '#D2DCE5', { top: '#EDF2F7', shade: 0.1, jitter: 0.015, seed: i + 13 }));
      }
      i++;
    }
  }
  // 길 위 디딤돌
  for (const [x1, z1, x2, z2] of layout.paths) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    // 길가에 작은 돌 몇 개(길 한가운데는 비운다)
    const n = Math.floor(len / 2.1);
    for (let i = 1; i <= n; i++) {
      const t = (i - 0.3 + rand() * 0.3) / (n + 0.6);
      const off = (rand() < 0.5 ? -1 : 1) * (0.75 + rand() * 0.45);
      const x = x1 + (x2 - x1) * t - ((z2 - z1) / len) * off;
      const z = z1 + (z2 - z1) * t + ((x2 - x1) / len) * off;
      if (dNorm(id, x, z) > 0.8 || Math.hypot(x - layout.plaza.x, z - layout.plaza.z) < layout.plaza.r + 0.2) continue;
      const r = 0.1 + rand() * 0.13;
      solid.push(paint(at(rockGeo(r, i + 40), x, y(x, z) + r * 0.25, z, { ry: rand() * 6 }), rand() < 0.5 ? pick(PAL.stone, rand) : PAL.sand[3], { shade: 0.2, jitter: 0.03, seed: i }));
    }
  }
  // 광장 바닥에 박힌 납작한 돌 몇 개(흙빛·회갈색, 작게. 흰 여덟모 판은 종잇조각처럼 보인다)
  const earth = ['#A48E6E', '#958062', '#B09A7B', '#8E8474'];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4 + rand() * 0.7;
    const rr = 1.0 + rand() * 1.75;
    const x = layout.plaza.x + Math.cos(a) * rr;
    const z = layout.plaza.z + Math.sin(a) * rr;
    const r = 0.1 + rand() * 0.07;
    solid.push(paint(at(rockGeo(r, i + 70), x, y(x, z) + r * 0.08, z, { ry: rand() * 6, s: [1.25, 0.42, 0.95 + rand() * 0.3] }), earth[i % earth.length], { shade: 0.14, jitter: 0.03, seed: i + 20 }));
  }
  // 절벽의 바위와 모래사장의 조개 따위(shore.mjs)
  solid.push(...cliffParts(id, climate), ...beachParts(id, climate));
  // 바닷가 섬 모래 위: 조개, 불가사리, 조약돌 몇 개
  if (layout.theme === 'beach') {
    const onSand = (x, z) => grassAmount(id, x, z) < 0.05 && dNorm(id, x, z) < 0.86 && y(x, z) > 0.3 && free(x, z);
    const spot = () => {
      for (let t = 0; t < 40; t++) {
        const a = rand() * Math.PI * 2;
        const rr = (2.5 + rand() * 13) * GROW;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr + 2;
        if (onSand(x, z)) return [x, z];
      }
      return null;
    };
    for (let i = 0; i < 18; i++) {
      const at2 = spot();
      if (!at2) continue;
      const r = 0.12 + rand() * 0.06;
      solid.push(paint(at(shellGeo(r), at2[0], y(at2[0], at2[1]) + 0.005, at2[1], { ry: rand() * 6, rz: 0.25, s: [1, 0.55, 0.8] }), SHELLS[i % 4], { shade: 0.12, jitter: 0.04, seed: i + 3 }));
    }
    for (let i = 0; i < 8; i++) {
      const at2 = spot();
      if (!at2) continue;
      solid.push(paint(at(starGeo(0.25 + rand() * 0.08), at2[0], y(at2[0], at2[1]) + 0.012, at2[1], { ry: rand() * 6 }), i % 2 ? '#F2916B' : '#EE7F8E', { shade: 0.1, jitter: 0.03, seed: i + 5 }));
    }
    for (let i = 0; i < 12; i++) {
      const at2 = spot();
      if (!at2) continue;
      const r = 0.05 + rand() * 0.07;
      solid.push(paint(at(rockGeo(r, i + 90), at2[0], y(at2[0], at2[1]) + r * 0.2, at2[1], { ry: rand() * 6, s: [1.2, 0.6, 1] }), i % 3 ? earth[i % earth.length] : pick(PAL.stone, rand), { shade: 0.16, jitter: 0.03, seed: i + 7 }));
    }
  }
  // 밭 울타리(광장 쪽 두 면, 문 자리는 비운다)
  if (layout.theme === 'field' || layout.theme === 'pasture') {
    const f = layout.field;
    const s = layout.side;
    const top = f.z - f.hz - 0.5;
    const inner = f.x + s * (f.hx + 0.5);
    const outer = f.x - s * (f.hx + 0.5);
    const front = f.z + f.hz + 0.5;
    const lines = [
      [outer + s * 1.5, top, f.x - s * 0.6, top],
      [f.x + s * 2.2, top, inner, top],
      [inner, top, inner, f.z - 0.2],
      [inner, f.z + 1.9, inner, front],
      [inner, front, f.x - s * 1.5, front],
    ];
    for (const line of lines) solid.push(...fenceLine(id, line, rand, free));
  }
  return solid;
}

export function fenceLine(id, [x1, z1, x2, z2], rand, free = () => true) {
  const out = [];
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(1, Math.round(len / 1.7));
  const ry = Math.atan2(x2 - x1, z2 - z1);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n;
    const z = z1 + ((z2 - z1) * i) / n;
    const ok = grassAmount(id, x, z) > 0.99 && free(x, z);
    if (ok) {
      const h = heightAt(id, x, z);
      out.push(paint(at(new THREE.CylinderGeometry(0.1, 0.12, 1.0, 6), x, h + 0.48, z, { ry: ry + (rand() - 0.5) * 0.2, rz: (rand() - 0.5) * 0.06 }), pick(PAL.wood, rand), { shade: 0.25, seed: i + 1 }));
      if (prev) {
        const mx = (x + prev.x) / 2;
        const mz = (z + prev.z) / 2;
        const seg = Math.hypot(x - prev.x, z - prev.z);
        const tilt = Math.atan2(prev.h - h, seg);
        for (const hh of [0.38, 0.72]) {
          out.push(paint(at(new THREE.BoxGeometry(0.08, 0.14, seg + 0.14), mx, (h + prev.h) / 2 + hh, mz, { ry, rx: tilt + (rand() - 0.5) * 0.03 }), pick(PAL.wood, rand), { shade: 0.2, seed: i + 3 }));
        }
      }
      prev = { x, z, h };
    } else prev = null;
  }
  return out;
}

// 지진으로 길에 난 금(검은 틈 몇 줄)
export function buildCrack(id, x, z, seed = 1) {
  const rand = rngOf(seed);
  const pos = [];
  const branch = (sx, sz, angle, len, width) => {
    let px = sx;
    let pz = sz;
    let a = angle;
    const steps = Math.ceil(len / 0.45);
    for (let i = 0; i < steps; i++) {
      a += (rand() - 0.5) * 1.1;
      const nx = px + Math.cos(a) * 0.45;
      const nz = pz + Math.sin(a) * 0.45;
      const w0 = width * (1 - i / steps);
      const w1 = width * (1 - (i + 1) / steps);
      const ox = -Math.sin(a);
      const oz = Math.cos(a);
      const y0 = heightAt(id, px, pz) + 0.045;
      const y1 = heightAt(id, nx, nz) + 0.045;
      pos.push(px - ox * w0, y0, pz - oz * w0, px + ox * w0, y0, pz + oz * w0, nx + ox * w1, y1, nz + oz * w1);
      pos.push(px - ox * w0, y0, pz - oz * w0, nx + ox * w1, y1, nz + oz * w1, nx - ox * w1, y1, nz - oz * w1);
      if (i > 0 && i < steps - 1 && rand() < 0.3 && width > 0.07) branch(nx, nz, a + (rand() < 0.5 ? 1 : -1) * (0.7 + rand() * 0.5), len * 0.4, width * 0.6);
      px = nx;
      pz = nz;
    }
  };
  for (let i = 0; i < 3; i++) branch(x, z, (i / 3) * Math.PI * 2 + rand(), 2.2 + rand() * 1.6, 0.13);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#4a3524', side: THREE.DoubleSide }));
  mesh.userData.keep = true;
  return mesh;
}

// ── 산길 땅(지평들 A ↔ 대관골 C 사이의 산과 그 둘레의 들, 세계 |z| < SEAM). 세계 좌표로 만든다. 길의 모양은 geo.mjs의 passHeight ─────────────
// 길과 물가를 따라가는 점 줄, 그 사이에 흩뿌린 점을 가장 통통한 세모들로 잇는다(들로네).
// 그래서 길 언저리와 물가에 톱니가 없고, 비탈은 크기와 모양이 고르지 않은 바위 판이 된다. 면마다 꼭짓점을 따로 둔다(바위에는 모가 서고 풀과 길은 매끈하게)
// plain: 들에 뿌리는 점의 사이, every: 해안선 점을 몇 개에 하나씩 쓰는가, steep: 이만큼 가파르면(법선의 y) 바위다(성긴 땅은 비탈이 완만하게 재어져서 값이 크다)
const PASS_LEVEL = {
  high: { cell: 0.62, vary: [0.55, 1.3], fine: 0.8, step: 1, lanes: [0, 1.3, 1.85, 2.9], shore: 0.85, plain: 1.5, every: 2, fall: true, steep: [0.6, 0.74] },
  light: { cell: 1.15, vary: [0.55, 1.75], step: 2, lanes: [0, 1.3, 1.9], shore: 1.2, plain: 2.2, every: 3, fall: true, steep: [0.67, 0.8] },
  far: { cell: 1.5, vary: [0.55, 1.75], step: 3, lanes: [0, 1.5], shore: 1.8, plain: 2.9, every: 4, fall: false, steep: [0.64, 0.77] },
};
// 첫 굽이 옆의 작은 폭포: 벼랑 턱(lip) → 못 → 개울 → 들을 지나 서쪽 바다. x는 PASS.x에서, z는 세계 좌표. stream: [x, z, 물 높이]
export const FALL = {
  x: -14.6, lip: 14.45, top: 7.0, half: 0.55,
  pool: { x: -14.55, z: 15.7, y: 3.65, r: 1.15 },
  stream: [[-15.1, 16.5, 3.62], [-15.8, 17.4, 3.1], [-16.6, 18.2, 2.2], [-17.4, 18.9, 1.35], [-18.6, 19.6, 0.95], [-21, 20.3, 0.86], [-24, 20.2, 0.74], [-27, 21, 0.5], [-29.2, 21.6, 0.24], [-31.5, 22.3, -0.02], [-33, 22.8, -0.5]],
};

// 산을 넘는 장면에서 카메라와 트럭 사이에 걸리는 산어깨는 완만하게 조금 낮춘다: [PASS.x에서 x, z, 반지름, 깊이]. 마지막은 돌아오는 길의 카메라가 바로 옆(2.4m)을 지나는 서쪽 봉우리
const SADDLES = [[-6.6, 9.2, 5.6, 1.45], [-10.2, 4.8, 4.6, 1.5], [13.9, -7.6, 3.8, 0.7], [14.5, -12.6, 4.2, 0.8], [-12.8, 3.4, 6.5, 1.6]];
// 높은 봉우리 넷의 뾰족한 끝: [세계 x, z, geo.mjs의 높이에서 더하는 높이, 반지름]
const TOPS = PASS.peaks.slice(0, 4).map(([x, z], i) => [PASS.x + x, z, i === 1 ? -1.4 : 0.35, i === 1 ? 1.2 : 2]);

const vhash = (i, j) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise = (x, z) => {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const a = (x - i) ** 2 * (3 - 2 * (x - i));
  const b = (z - j) ** 2 * (3 - 2 * (z - j));
  return lerp(lerp(vhash(i, j), vhash(i + 1, j), a), lerp(vhash(i, j + 1), vhash(i + 1, j + 1), a), b);
};
// 산길 가운데 줄까지의 거리에 길의 어느 쪽인지를 부호로 붙인다. 점이 아니라 선분까지 재서 바퀴 자국과 가장자리가 물결치지 않는다
export function roadSide(wx, wz) {
  const { i } = roadNear(wx, wz);
  let best = Infinity;
  let sign = 1;
  for (let k = Math.max(0, i - 1); k <= Math.min(ROAD.n - 2, i); k++) {
    const dx = ROAD.x[k + 1] - ROAD.x[k];
    const dz = ROAD.z[k + 1] - ROAD.z[k];
    const t = clamp(((wx - ROAD.x[k]) * dx + (wz - ROAD.z[k]) * dz) / (dx * dx + dz * dz));
    const ex = wx - ROAD.x[k] - dx * t;
    const ez = wz - ROAD.z[k] - dz * t;
    const d = Math.hypot(ex, ez);
    if (d < best) {
      best = d;
      sign = ex * dz - ez * dx >= 0 ? 1 : -1;
    }
  }
  return best * sign;
}
// 꺾은 선까지의 거리와 그 자리의 셋째 값(물 높이)
function alongStream(x, z) {
  let best = Infinity;
  let y = 0;
  for (let k = 0; k < FALL.stream.length - 1; k++) {
    const [ax, az, ay] = FALL.stream[k];
    const [bx, bz, by] = FALL.stream[k + 1];
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
    const d = Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t));
    if (d < best) {
      best = d;
      y = lerp(ay, by, t);
    }
  }
  return [best, y];
}
// 눈에 보이는 산의 높이. 길 둘레(2.4m)와 물가 줄은 geo.mjs의 passHeight 그대로이고, 길에서 떨어진 비탈만
// 고르게 되풀이되는 물결 주름을 걷어 내고 되풀이되지 않는 바위 등성이를 얹는다. fall: 폭포 벼랑과 못, 개울 자리를 판다
export function passSurface(wx, wz, u = roadSide(wx, wz), fall = true) {
  let y = passHeight(wx, wz);
  const inland = -passDist(wx, wz);
  const free = sstep(2.4, 5.8, Math.abs(u)) * sstep(0.1, 2.4, inland);
  if (free > 0) {
    const wave = 0.5 * Math.sin(wx * 0.62 + wz * 0.21 + 1.2) * Math.sin(wz * 0.74 - wx * 0.16) + 0.3 * Math.sin(wx * 1.9 + 1) * Math.sin(wz * 1.6 + 2);
    const a = wx * 0.83 - wz * 0.56;
    const b = wx * 0.56 + wz * 0.83;
    const crag = (vnoise(a * 0.17 + 5, b * 0.17 + 9) - 0.5) * 1.3 + (0.45 - Math.abs(2 * vnoise(a * 0.33 + 40, b * 0.27 + 3) - 1)) * 1.1 + (vnoise(a * 0.71 + 7, b * 0.71 + 60) - 0.5) * 0.5;
    // 결은 아래로 파이게 하고 위로는 0.1m까지만 솟는다: 산을 넘는 카메라(trip.mjs)가 geo.mjs의 높이에서 겨우 0.9m 위를 스친다
    const saddle = SADDLES.reduce((m, [sx, sz, r, deep]) => Math.max(m, deep * (1 - sstep(r * 0.35, r, Math.hypot(wx - PASS.x - sx, wz - sz)))), 0);
    let lift = Math.min(0.1, crag - wave - 0.5) * clamp((y - 1.4) / 6) - saddle;
    for (const [tx, tz, up, r] of TOPS) lift = lerp(up, lift, sstep(r * 0.25, r, Math.hypot(wx - tx, wz - tz))); // 봉우리 끝은 뾰족하게
    y += free * lift;
  }
  if (fall) {
    const x = wx - PASS.x;
    if (x < -11 && wz > 11 && wz < 21) {
      const calm = sstep(2.7, 3.7, Math.abs(u)); // 길섶은 건드리지 않는다
      if (wz < FALL.lip) y = lerp(y, FALL.top + (FALL.lip - wz) * 0.16, calm * (1 - sstep(0.9, 2.3, Math.abs(x - FALL.x))) * sstep(11.4, 13, wz));
      else {
        const p = Math.hypot(x - FALL.pool.x, wz - FALL.pool.z);
        y = lerp(y, FALL.pool.y - 0.3 * (1 - sstep(0.4, FALL.pool.r, p)), calm * (1 - sstep(FALL.pool.r * 0.95, FALL.pool.r + 0.9, p)));
        const [d, sy] = alongStream(x, wz);
        if (wz > FALL.pool.z) y = lerp(y, Math.min(y, sy - 0.12), calm * (1 - sstep(0.4, 1.1, d)));
      }
    }
  }
  return y - 0.45 * sstep(PASS.end - 0.25, PASS.end + 0.4, Math.abs(wz)); // 끝은 섬 풀밭 밑으로 가라앉힌다
}
// 산길 땅의 높이와, 산비탈인 정도(0 들 → 1 산). 산기슭은 들에서 완만하게 솟고, 개울은 들에도 골을 낸다
export function landAt(wx, wz, u = roadSide(wx, wz), fall = true) {
  const plain = plainHeight(wx, wz);
  let y = plain;
  let hill = 0;
  if (passDist(wx, wz) < 0.4) {
    const s = passSurface(wx, wz, u, fall);
    y = Math.max(plain, s);
    const soft = 0.8 * sstep(2.4, 5.8, Math.abs(u)) * (1 - sstep(19, 26, Math.abs(wz)));
    if (soft > 0.01) y += Math.max(0, soft - Math.abs(plain - s)) ** 2 / (4 * soft);
    hill = sstep(-0.1, 0.5, s - plain);
  }
  if (fall && wx - PASS.x < -12 && wz > FALL.pool.z && wz < 25) {
    const [d, sy] = alongStream(wx - PASS.x, wz);
    const cut = sstep(2.7, 3.7, Math.abs(u)) * (1 - sstep(0.4, 1.25, d));
    y = lerp(y, Math.min(y, sy - 0.14), cut);
    hill = Math.max(hill, cut * 0.4);
  }
  return [y, hill];
}
export const landSurface = (wx, wz, u, fall) => (Math.abs(wz) < SEAM ? landAt(wx, wz, u, fall)[0] : linkHeight(wx, wz));

// 점들을 가장 통통한 세모들로 잇는다(들로네). 돌려주는 것은 세모마다 점 번호 셋(위에서 볼 때 앞면)
function triangulate(px, pz) {
  const n = px.length;
  const X = [...px, -4e3, 4e3, 0];
  const Z = [...pz, -4e3, -4e3, 4e3];
  const V = [n, n + 1, n + 2]; // 세모마다 점 셋
  const N = [-1, -1, -1]; // 그 점의 맞은편 변 너머에 있는 세모
  const side = (a, b, p) => (X[b] - X[a]) * (Z[p] - Z[a]) - (Z[b] - Z[a]) * (X[p] - X[a]);
  const inside = (a, b, c, p) => {
    const ax = X[a] - X[p];
    const az = Z[a] - Z[p];
    const bx = X[b] - X[p];
    const bz = Z[b] - Z[p];
    const cx = X[c] - X[p];
    const cz = Z[c] - Z[p];
    return (ax * ax + az * az) * (bx * cz - cx * bz) - (bx * bx + bz * bz) * (ax * cz - cx * az) + (cx * cx + cz * cz) * (ax * bz - bx * az) > 1e-9;
  };
  const relink = (t, from, to) => {
    if (t >= 0) for (let k = t * 3; k < t * 3 + 3; k++) if (N[k] === from) N[k] = to;
  };
  // 가까운 점끼리 이어서 넣는다(다음 점이 든 세모까지 걸어가는 걸음이 짧아진다)
  const row = (i) => Math.floor(pz[i] / 2.4);
  const order = px.map((_, i) => i).sort((a, b) => row(a) - row(b) || (row(a) % 2 ? px[b] - px[a] : px[a] - px[b]));
  const stack = [];
  let t = 0;
  for (const p of order) {
    for (let guard = 0; guard < 4000; guard++) {
      let k = 0;
      while (k < 3 && side(V[t * 3 + ((k + 1) % 3)], V[t * 3 + ((k + 2) % 3)], p) >= 0) k++;
      if (k === 3) break;
      t = N[t * 3 + k];
    }
    const [a, b, c] = [V[t * 3], V[t * 3 + 1], V[t * 3 + 2]];
    const [na, nb, nc] = [N[t * 3], N[t * 3 + 1], N[t * 3 + 2]];
    const t1 = V.length / 3;
    const t2 = t1 + 1;
    V[t * 3] = p;
    N[t * 3 + 1] = t1;
    N[t * 3 + 2] = t2;
    V.push(p, c, a, p, a, b);
    N.push(nb, t2, t, nc, t, t1);
    N[t * 3] = na;
    relink(nb, t, t1);
    relink(nc, t, t2);
    stack.push(t, t1, t2);
    while (stack.length) {
      const s = stack.pop() * 3; // V[s]는 늘 새 점
      const o = N[s] * 3;
      if (o < 0) continue;
      const j = N[o] === s / 3 ? 0 : N[o + 1] === s / 3 ? 1 : 2;
      const q = V[o + j];
      if (!inside(V[s], V[s + 1], V[s + 2], q)) continue;
      const vb = V[s + 1];
      const vc = V[s + 2];
      const bq = N[o + ((j + 1) % 3)];
      const qc = N[o + ((j + 2) % 3)];
      const cp = N[s + 1];
      const pb = N[s + 2];
      V[s + 2] = q;
      N[s] = bq;
      N[s + 1] = o / 3;
      N[s + 2] = pb;
      V[o] = p;
      V[o + 1] = q;
      V[o + 2] = vc;
      N[o] = qc;
      N[o + 1] = cp;
      N[o + 2] = s / 3;
      relink(bq, o / 3, s / 3);
      relink(cp, s / 3, o / 3);
      stack.push(s / 3, o / 3);
      V[s + 1] = vb;
    }
  }
  const out = [];
  for (let k = 0; k < V.length; k += 3) if (V[k] < n && V[k + 1] < n && V[k + 2] < n) out.push(V[k], V[k + 2], V[k + 1]);
  return out;
}

// 점 뿌리기: 이음새 줄 → 길 줄 → 폭포 줄 → 산기슭 줄 → 물가 줄 → 산과 들에 흩뿌린 점
function passPoints(level) {
  const L = PASS_LEVEL[level];
  const net = pointNet();
  const { add } = net;
  const Z1 = SEAM - SEAM_GAP;
  for (const s of [1, -1]) for (const x of seamRow(s * SEAM)) add(x, s * SEAM, 0, true);
  // 길: 굽이에서는 더 촘촘히. 굽이 안쪽에서 접혀 들어간 점은 버린다
  for (let i = 1; i < ROAD.n - 1; i++) {
    const tx = ROAD.x[i + 1] - ROAD.x[i - 1];
    const tz = ROAD.z[i + 1] - ROAD.z[i - 1];
    const len = Math.hypot(tx, tz);
    const j0 = Math.max(0, i - 4);
    const j1 = Math.min(ROAD.n - 1, i + 4);
    const bend = 1 - Math.hypot(ROAD.x[j1] - ROAD.x[j0], ROAD.z[j1] - ROAD.z[j0]) / ((j1 - j0) * ROAD.step);
    if (i % (bend > 0.03 ? Math.max(1, L.step / 2) : L.step)) continue;
    for (const lane of L.lanes) {
      for (const s of lane ? [1, -1] : [1]) {
        const x = ROAD.x[i] - (tz / len) * lane * s;
        const z = ROAD.z[i] + (tx / len) * lane * s;
        if (Math.abs(z) < Z1 && Math.abs(Math.abs(roadSide(x, z)) - lane) < 0.05) add(x, z, 0.24);
      }
    }
  }
  if (L.fall) {
    for (const [dz, gap] of [[-0.05, 0.4], [0.05, 0.4], [-0.6, 0.5]]) for (let dx = -2.6; dx <= 2.6; dx += 0.52) add(PASS.x + FALL.x + dx, FALL.lip + dz, dz < -0.5 ? gap : 0.08);
    const { x, z, r } = FALL.pool;
    for (const k of [0, 0.7, 1, 1.35]) for (let a = 0; a < (k ? 12 : 1); a++) if (z + Math.sin((a / 12) * 6.283) * r * k > FALL.lip + 0.15) add(PASS.x + x + Math.cos((a / 12) * 6.283) * r * k, z + Math.sin((a / 12) * 6.283) * r * k, 0.2);
    for (let k = 0; k < FALL.stream.length - 1; k++) {
      const [ax, az] = FALL.stream[k];
      const [bx, bz] = FALL.stream[k + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (const off of [0, 0.42, -0.42, 1.05, -1.05]) for (const t of [0, 0.5]) add(PASS.x + lerp(ax, bx, t) - ((bz - az) / len) * off, lerp(az, bz, t) + ((bx - ax) / len) * off, 0.24);
    }
  }
  // 산기슭: 들에서 산비탈이 솟는 자리를 따라 세 줄(멀리 모양은 두 줄)
  for (const inset of L.fall ? [-0.3, 0.45, 1.2] : [0, 1.2]) {
    for (const s of [-1, 1]) {
      let last = null;
      for (let z = -27; z <= 27; z += 0.05) {
        const x = passCx(z) + s * (passHalf(z) - inset);
        if (last && Math.hypot(x - last[0], z - last[1]) < L.shore) continue;
        last = [x, z];
        add(x, z, L.shore * 0.5);
      }
    }
  }
  addShore(net, shoreRows(level === 'far'), L.every, (x, z) => Math.abs(z) < Z1 && passDist(x, z) > -1);
  for (const [x, z] of TOPS) add(x, z, 0.1);
  // 산: 엇갈린 격자를 크게 흩뜨리고, 이미 있는 점에 가까우면 버린다. 버리는 거리를 곳마다 달리해 큰 판이 모인 벼랑과 잔 판이 모인 벼랑이 생긴다(고른 무늬로 보이지 않게)
  const g = L.cell * 0.94;
  for (let j = 0, z = -PASS.end; z < PASS.end; z += g * 0.9, j++) {
    for (let i = 0, x = PASS.x - 27; x < PASS.x + 27; x += g, i++) {
      const wx = x + ((j % 2) * 0.5 + (vhash(i, j) - 0.5) * 0.9) * g;
      const wz = z + (vhash(i + 31, j + 17) - 0.5) * 0.9 * g;
      if (Math.abs(wz) < Z1 && passDist(wx, wz) < -0.4) add(wx, wz, L.cell * lerp(...L.vary, vnoise(wx * 0.21 + 70, wz * 0.21 + 20)) * (L.fine ? lerp(L.fine, 1, sstep(5, 9, roadDist(wx, wz))) : 1));
    }
  }
  // 들
  const f = L.plain;
  for (let j = 0, z = -SEAM; z < SEAM; z += f * 0.9, j++) {
    for (let i = 0, x = -103; x < -30; x += f, i++) {
      const wx = x + ((j % 2) * 0.5 + (vhash(i + 3, j + 5) - 0.5) * 0.6) * f;
      const wz = z + (vhash(i + 23, j + 11) - 0.5) * 0.6 * f;
      if (Math.abs(wz) < Z1 && passDist(wx, wz) > 0.5 && mainDist(wx, wz) < -5.2) add(wx, wz, f * 0.6);
    }
  }
  return net;
}

// 바위 면의 마무리(산길의 산, 바위벽, 대관골 뒤 산이 함께 쓴다): 해를 등진 면은 검게 가라앉지 않고 푸르게, 하늘을 보는 윗면에는 이끼. ny: 위를 보는 정도, sun: 해를 받는 정도(0~1), k: 주사위, cover: 이끼가 앉는 정도
const MOSS = ['#7E9A55', '#6E8C4B', '#93AB66'].map((hex) => new THREE.Color(hex));
export function stoneFace(C, ny, sun, k, cover) {
  const shade = 1 - sstep(0.05, 0.5, sun);
  C.setRGB(C.r * (1 + 0.09 * shade), C.g * (1 + 0.16 * shade), C.b * (1 + 0.29 * shade));
  const moss = clamp((ny - 0.7 + (k - 0.5) * 0.34) / 0.14) * cover;
  return moss > 0 ? C.lerp(MOSS[Math.floor(k * 7.7) % 3], moss * 0.72) : C;
}
// 바위의 빛깔: 새로 깎은 대관골 절벽(shore.mjs)과 같은 돌빛, 눈빛, 물가빛. 길가의 깎인 둑은 흙빛
const PASS_STONE = ['#9A948C', '#8E8880', '#A8A29A', '#837D76'];
const PASS_EARTH = '#8F7355';
const PASS_SNOW = ['#F4F8FC', '#E3EBF3', '#FFFFFF'];
const PASS_SHORE = '#AFA391';
const SNOW_LINE = 17.3; // 낮은 서쪽 봉우리에서는 1.7m 아래부터

export const sunny = (x, y, z) => clamp(x * 0.608 + y * 0.456 - z * 0.651); // 그쪽을 보는 면이 해를 받는 정도
// 돌의 빛: 노란 아침 해를 바로 받는 면도 흙이 아니라 회갈색 돌로, 해를 등진 면은 검지 않고 푸르게(대관골 절벽과 같은 값)
export function stoneLight(C, sun) {
  const s = 1 - sstep(0.02, 0.5, sun);
  return C.setRGB(C.r * (1 - 0.11 * sun + 0.24 * s), C.g * (1 + 0.3 * s), C.b * (1 + 0.26 * sun + 0.42 * s));
}

// ── 깎은 돌 ───────────────────────────────────────────────────────────
// 산길의 비탈과 바위벽, 돌탑, 굴 바위, 바위섬이 함께 쓴다(새 절벽 shore.mjs의 바윗장과 같은 결).
// 볼록한 돌 하나: 굵은 평면 여섯이 모양을 잡고 얕은 평면(cuts)이 모서리를 닳게 깎는다. 모양 스물네 가지를 크기와 방향을 바꿔 가며 쓴다. 돌려주는 것은 평면마다 [법선, 꼭짓점 고리]
const CUT = new Map();
function cutStone(cuts, no) {
  const key = `${cuts},${no}`;
  if (CUT.has(key)) return CUT.get(key);
  const rand = rngOf(no * 31 + 7);
  const P = [];
  const off = (k = 0.85) => (rand() - 0.5) * k;
  const cut = (x, y, z, far) => {
    const l = Math.hypot(x, y, z);
    P.push([x / l, y / l, z / l, far]);
  };
  for (const s of [1, -1]) for (let k = 0; k < 3; k++) cut(...[0, 1, 2].map((i) => (i === k ? s : off())), 0.76 + rand() * 0.2);
  for (let i = 0; i < cuts; i++) {
    const [up, a] = [1 - (2 * i + 1) / cuts, i * 2.4 + rand()];
    const q = Math.sqrt(1 - up * up);
    cut(Math.cos(a) * q + off(0.3), up + off(0.3), Math.sin(a) * q + off(0.3), 0.9 + rand() * 0.16);
  }
  const shape = P.map((n, i) => {
    // 평면 위의 넉넉한 네모를 다른 평면들로 잘라 낸다
    const [x, y, z, far] = n;
    const s = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y];
    const l = Math.hypot(...s);
    const t = [y * s[2] - z * s[1], z * s[0] - x * s[2], x * s[1] - y * s[0]];
    let ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => [0, 1, 2].map((k) => n[k] * far + ((s[k] * p + t[k] * q) / l) * 4));
    P.forEach((m, j) => {
      if (j === i) return;
      const over = ring.map((v) => v[0] * m[0] + v[1] * m[1] + v[2] * m[2] - m[3]);
      ring = ring.flatMap((v, k) => {
        const e = (k + 1) % ring.length;
        const out = over[k] <= 0 ? [v] : [];
        if (over[k] <= 0 !== over[e] <= 0) out.push(v.map((c, w) => lerp(c, ring[e][w], over[k] / (over[k] - over[e]))));
        return out;
      });
    });
    return [n, ring];
  }).filter(([, ring]) => ring.length > 2);
  CUT.set(key, shape);
  return shape;
}
// 돌 하나의 도형. size: 가로·높이·앞뒤의 반, spin: 세로축으로 돌린 각이나 돌리는 행렬(다 돌려서 칠하므로 놓은 뒤에는 돌리지 않는다). 가운데가 원점이다.
// 같은 평면은 같은 돌빛, 평면마다 ±6%. 해를 등진 면은 푸르게, 밑은 어둡게, 하늘을 보는 턱에는 이끼(cover). high: 닳은 모서리를 밝게(세모가 1.6배)
// tint(빛깔, y, 위를 보는 정도): 젖은 돌이나 눈처럼 덧칠할 것
export function hewn([w, h, d], seed, { cuts = 12, spin = 0, tones = PASS_STONE, cover = 1, high = true, tint = null } = {}) {
  const rand = rngOf(seed);
  const R = spin.isMatrix4 ? spin : new THREE.Matrix4().makeRotationY(spin);
  const shape = cutStone(cuts, Math.floor(rand() * 24));
  const base = new THREE.Color(tones[Math.floor(rand() * tones.length)]);
  const moss = MOSS[Math.floor(rand() * 3)];
  const [pos, nor, col] = [[], [], []];
  const [n, m, C, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color(), new THREE.Color()];
  const rings = shape.map(([, ring]) => ring.map(([x, y, z]) => new THREE.Vector3(x * w, y * h, z * d).applyMatrix4(R)));
  const tall = rings.reduce((t, ring) => ring.reduce((q, v) => Math.max(q, v.y), t), 0);
  shape.forEach(([plane], f) => {
    const ring = rings[f];
    n.set(plane[0] / w, plane[1] / h, plane[2] / d).applyMatrix4(R).normalize();
    const mid = ring.reduce((t, v) => t.add(v), new THREE.Vector3()).divideScalar(ring.length);
    const k = rand();
    stoneLight(C.copy(base).multiplyScalar(0.94 + 0.12 * k), sunny(n.x, n.y, n.z));
    const put = (v, bright) => {
      m.copy(v).normalize().multiplyScalar(0.4).addScaledVector(n, 0.6).normalize(); // 모는 살리되 둥글게
      c.copy(C).multiplyScalar(bright * lerp(0.8, 1.03, sstep(-0.9, 0.35, v.y / tall)));
      if (cover) c.lerp(moss, 0.8 * cover * clamp((m.y - 0.78 + (k - 0.5) * 0.2) / 0.16));
      tint?.(c, v.y, m.y);
      pos.push(v.x, v.y, v.z);
      nor.push(m.x, m.y, m.z);
      col.push(c.r, c.g, c.b);
    };
    for (let i = high ? 0 : 1; i < ring.length - (high ? 0 : 1); i++) {
      if (high) put(mid, 0.98);
      else put(ring[0], 1);
      put(ring[i], high ? 1.07 : 1);
      put(ring[(i + 1) % ring.length], high ? 1.07 : 1);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}

// 돌을 비탈에 박는다: 앞면이 바닥 (x, y, z)에서 N 쪽으로 jut만큼 나오게 놓고, 세 꼭짓점이 모두 묻힌(buried) 세모만 뺀다.
// 비탈을 등진 면을 방향만 보고 빼면, 등성이에 걸친 돌은 뒤가 뚫려서 하늘에 테두리만 고리처럼 보인다
export function embed(g, [x, y, z], N, jut, buried) {
  const from = ['position', 'normal', 'color'].map((name) => g.attributes[name].array);
  const [p] = from;
  let far = -Infinity;
  for (let i = 0; i < p.length; i += 3) far = Math.max(far, p[i] * N.x + p[i + 1] * N.y + p[i + 2] * N.z);
  const left = [[], [], []];
  const known = new Map(); // 세모들이 같은 꼭짓점을 나눠 쓰니 한 번 잰 것은 다시 재지 않는다
  const under = (j) => {
    const key = p[j] + p[j + 1] * 1e3 + p[j + 2] * 1e6;
    if (!known.has(key)) known.set(key, buried(p[j], p[j + 1], p[j + 2]));
    return known.get(key);
  };
  for (let i = 0; i < p.length; i += 9) {
    for (let j = i; j < i + 9; j += 3) {
      p[j] += x + N.x * (jut - far);
      p[j + 1] += y + N.y * (jut - far);
      p[j + 2] += z + N.z * (jut - far);
    }
    if (under(i) && under(i + 3) && under(i + 6)) continue;
    left.forEach((list, k) => list.push(...from[k].subarray(i, i + 9)));
  }
  ['position', 'normal', 'color'].forEach((name, k) => g.setAttribute(name, new THREE.Float32BufferAttribute(left[k], 3)));
  return g;
}

// 비탈을 타고 내려가는 골(0 등성이 → 1 골): 둘레 칸마다 비탈을 가로지르는 물결을 하나씩 놓고 부드럽게 겹친다. (gx, gz): 비탈이 보는 쪽
function gully(x, z, gx, gz, size) {
  const l = Math.hypot(gx, gz) || 1;
  const [i0, j0] = [Math.floor(x / size), Math.floor(z / size)];
  let sum = 0;
  let all = 0;
  for (let i = i0 - 1; i <= i0 + 2; i++) {
    for (let j = j0 - 1; j <= j0 + 2; j++) {
      const [dx, dz] = [x / size - i - vhash(i, j) * 0.8, z / size - j - vhash(j + 9, i) * 0.8];
      const k = Math.exp(-2.2 * (dx * dx + dz * dz));
      all += k;
      sum += k * Math.cos(((dz * gx - dx * gz) / l) * 4.4 + vhash(i + 3, j + 7) * 1.6);
    }
  }
  return 0.5 - (0.5 * sum) / all;
}

// 비탈에 박힌 바윗장: gap은 놓는 사이(m), size는 가로의 반, foot은 바위와 풀의 경계에 돌을 놓는 비율(성긴 땅은 경계가 거칠어서 낮은 돌로 더 가린다)
const PASS_BLOCKS = {
  high: { gap: 0.88, size: [0.48, 1.2], cuts: 12, foot: 0.5 },
  light: { gap: 1.32, size: [0.75, 1.5], cuts: 7, foot: 0.9 },
  far: { gap: 2.1, size: [1.2, 2.3], cuts: 5, foot: 0.9 },
};

// level: 'high' | 'light' | 'far'. geometry.userData.on(x, z)는 보이는 땅의 높이(나무와 바위를 땅에 딱 붙일 때 쓴다), on.rock(x, z)는 바위가 드러난 정도(0~1).
// trees: 나무 자리 { x, z, s }. 그 둘레는 깎지 않아서 나무가 선 높이가 그대로다
export function buildPassGeometry(level = 'high', trees = []) {
  const L = PASS_LEVEL[level];
  const net = passPoints(level);
  const { px, pz } = net;
  const n = px.length;
  let tris = net.triangles();
  const keep = [];
  for (let k = 0; k < tris.length; k += 3) {
    const [a, b, c] = [tris[k], tris[k + 1], tris[k + 2]];
    const z = (pz[a] + pz[b] + pz[c]) / 3;
    if (Math.abs(z) < SEAM - 1e-6 && mainDist((px[a] + px[b] + px[c]) / 3, z) < SEA_EDGE) keep.push(a, b, c);
  }
  tris = keep;
  const m = tris.length / 3;
  const edge = px.map((x, i) => mainNorm(x, pz[i]));
  const u = px.map((x, i) => roadSide(x, pz[i]));
  const hill = new Float64Array(n); // 산비탈인 정도(0이면 들과 물가)
  const y = px.map((x, i) => {
    if (Math.abs(pz[i]) >= SEAM) return linkHeight(x, pz[i]); // 이음새 줄은 마을 땅과 똑같은 높이
    const [h, k] = landAt(x, pz[i], u[i], L.fall);
    hill[i] = k;
    return h;
  });
  // 들과 물가의 법선은 마을 땅과 같은 식으로 구한다
  const even = px.map((x, i) => (hill[i] < 1 ? slopeNormal(plainHeight, x, y[i], pz[i]) : null));
  // 꼭짓점의 매끈한 법선(둘레 세모의 넓이로 고른 값)과 세모의 법선
  const flat = new Float64Array(m * 3);
  const soft = new Float64Array(n * 3);
  const bend = () => {
    soft.fill(0);
    for (let k = 0; k < m; k++) {
      const [a, b, c] = [tris[k * 3], tris[k * 3 + 1], tris[k * 3 + 2]];
      const abx = px[b] - px[a];
      const aby = y[b] - y[a];
      const abz = pz[b] - pz[a];
      const acx = px[c] - px[a];
      const acy = y[c] - y[a];
      const acz = pz[c] - pz[a];
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      const len = Math.hypot(nx, ny, nz) || 1;
      flat[k * 3] = nx / len;
      flat[k * 3 + 1] = ny / len;
      flat[k * 3 + 2] = nz / len;
      for (const v of [a, b, c]) {
        soft[v * 3] += nx;
        soft[v * 3 + 1] += ny;
        soft[v * 3 + 2] += nz;
      }
    }
    for (let v = 0; v < n; v++) {
      const len = Math.hypot(soft[v * 3], soft[v * 3 + 1], soft[v * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) soft[v * 3 + k] = even[v] ? lerp(even[v][k], soft[v * 3 + k] / len, sstep(0, 0.4, hill[v])) : soft[v * 3 + k] / len;
    }
  };
  bend();
  // 바위 정도: 가파른 곳과 눈 밑의 꼭대기. 덜 가파른 어깨는 높아도 풀 언덕이다. 두 지역으로 이어지는 낮은 목은 풀로 둔다
  const rockAt = (ny, h, x, z) => {
    const patch = vnoise(x * 0.23 + 11, z * 0.23 + 4) - 0.5;
    const steep = 1 - sstep(...L.steep, ny + patch * 0.14);
    const top = sstep(SNOW_LINE - 3.4, SNOW_LINE - 1.6, h + (x < PASS.x ? 1.7 : 0) + patch * 2.4);
    return Math.max(steep, top) * (1 - sstep(21, 25, Math.abs(z)) * (1 - sstep(1.8, 3.4, h)));
  };
  // 바위가 드러난 곳은 굵은 골을 비탈을 따라 판다. 위로는 솟지 않으니 카메라 길은 그대로다. 봉우리 끝과 나무 둘레는 두고, 풀 비탈은 건드리지 않아 매끈하다
  const y0 = y.slice();
  const soft0 = soft.slice();
  const groove = new Float64Array(n);
  for (let v = 0; v < n; v++) {
    const d = Math.abs(u[v]);
    if (hill[v] < 1 || d < 2.5) continue;
    const [x, z, nx, ny, nz] = [px[v], pz[v], soft[v * 3], soft[v * 3 + 1], soft[v * 3 + 2]];
    const r = rockAt(ny, y[v], x, z) * sstep(2.5, 3.7, d) * clamp((y[v] - 1) / 2.5);
    if (r < 0.02) continue;
    let near = 1;
    for (const p of trees) near = Math.min(near, sstep(0.35, 1.5, Math.hypot(p.x - x, p.z - z)));
    for (const [tx, tz] of TOPS) near = Math.min(near, sstep(0.3, 2.2, Math.hypot(tx - x, tz - z)));
    const g = gully(x, z, nx, nz, 2.6);
    groove[v] = g * r * near;
    y[v] -= (near * r * (0.3 + 0.5 * g)) / Math.max(0.46, ny);
  }
  bend();
  // 움푹한 곳은 어둡게, 등성이는 조금 밝게: 이웃의 평균 높이를 몇 번 거듭 구해 견준다
  let mean = y.slice();
  for (let turn = 0; turn < (level === 'high' ? 5 : 3); turn++) {
    const sum = new Float64Array(n);
    const cnt = new Float64Array(n);
    for (let k = 0; k < tris.length; k += 3) {
      const s = mean[tris[k]] + mean[tris[k + 1]] + mean[tris[k + 2]];
      for (let v = 0; v < 3; v++) {
        sum[tris[k + v]] += s;
        cnt[tris[k + v]] += 3;
      }
    }
    mean = mean.map((h, v) => (cnt[v] ? sum[v] / cnt[v] : h));
  }
  // 마을 땅에 가까워지면, 그리고 물가에서는 그늘 셈을 거둔다(마을 땅에는 없는 셈이라 이음새가 드러난다)
  const shaded = px.map((_, v) => (1 - sstep(24, 30, Math.abs(pz[v]))) * (1 - sstep(0.76, 0.84, edge[v]) * (1 - hill[v])));
  // 세모마다의 자리(가운데 높이, 꼭대기, x, z, 길까지)와 바위 정도. 풀과 바위의 경계는 꼭짓점에서 고른 값으로 그어 세모 모양으로 잘리지 않게 한다
  const spot = [];
  const bare = new Float64Array(n);
  const around = new Float64Array(n);
  for (let k = 0; k < m; k++) {
    const [a, b, c] = [tris[k * 3], tris[k * 3 + 1], tris[k * 3 + 2]];
    const f = { h: (y[a] + y[b] + y[c]) / 3, top: Math.max(y[a], y[b], y[c]), x: (px[a] + px[b] + px[c]) / 3, z: (pz[a] + pz[b] + pz[c]) / 3, d: (Math.abs(u[a]) + Math.abs(u[b]) + Math.abs(u[c])) / 3 };
    const r = rockAt((soft0[a * 3 + 1] + soft0[b * 3 + 1] + soft0[c * 3 + 1]) / 3, (y0[a] + y0[b] + y0[c]) / 3, f.x, f.z) * Math.min(hill[a], hill[b], hill[c]); // 깎기 전의 비탈로 정한다
    for (const v of [a, b, c]) {
      bare[v] += r;
      around[v]++;
    }
    spot.push(f);
  }
  for (let v = 0; v < n; v++) bare[v] /= around[v] || 1;
  // 이웃과 고르게 섞는다: 풀밭 한가운데 외톨이 바위 얼룩(그을린 자국처럼 보인다)이 사라지고 벼랑의 가장자리는 이어진다
  // 성긴 땅(light, far)은 꼭짓점이 1~2m에 하나라 한 칸 만에 풀에서 바위로 뛰면 경계가 톱니가 된다. 그래서 세 번 섞어 천천히 바뀌게 한다
  for (let turn = level === 'high' ? 1 : 3; turn > 0; turn--) {
    const calm = new Float64Array(n);
    for (let k = 0; k < m * 3; k += 3) {
      const s = (bare[tris[k]] + bare[tris[k + 1]] + bare[tris[k + 2]]) / 3;
      for (let j = 0; j < 3; j++) calm[tris[k + j]] += s;
    }
    for (let v = 0; v < n; v++) bare[v] = lerp(bare[v], calm[v] / (around[v] || 1), 0.75 * (level === 'high' ? sstep(0.6, 1.6, y[v]) : sstep(0.2, 0.8, y[v])));
  }
  // 그래도 남은 작은 외톨이(24㎡ 아래)는 풀로 덮는다: 눈에 바위로 보이는 곳(0.42 위)끼리 묶어 넓이를 잰다
  const root = Int32Array.from(px, (_, v) => v);
  const find = (v) => {
    while (root[v] !== v) v = root[v] = root[root[v]];
    return v;
  };
  for (let k = 0; k < m * 3; k += 3) {
    for (let j = 0; j < 3; j++) {
      const [a, b] = [tris[k + j], tris[k + ((j + 1) % 3)]];
      if (bare[a] > 0.42 && bare[b] > 0.42) root[find(a)] = find(b);
    }
  }
  const area = new Float64Array(n);
  for (let k = 0; k < m * 3; k += 3) {
    const [a, b, c] = [tris[k], tris[k + 1], tris[k + 2]];
    const third = Math.abs((px[b] - px[a]) * (pz[c] - pz[a]) - (pz[b] - pz[a]) * (px[c] - px[a])) / 6;
    for (const v of [a, b, c]) if (bare[v] > 0.42) area[find(v)] += third;
  }
  for (let v = 0; v < n; v++) {
    if (bare[v] <= 0.42) bare[v] *= 0.7;
    else if (area[find(v)] < 24) bare[v] = 0.2;
  }
  const pos = new Float32Array(m * 9);
  const nor = new Float32Array(m * 9);
  const us = new Float32Array(m * 3);
  const ds = new Float32Array(m * 3);
  const rock = new Float32Array(m * 12);
  const shade = new Float32Array(m * 3);
  const C = new THREE.Color();
  const D = new THREE.Color();
  for (let k = 0; k < m; k++) {
    const vs = [tris[k * 3], tris[k * 3 + 1], tris[k * 3 + 2]];
    const { h, top, x, z, d } = spot[k];
    const ny = flat[k * 3 + 1];
    const k1 = vhash(k, k * 0.37 + 3);
    const k2 = vhash(k * 1.7 + 11, k + 5);
    const r = (bare[vs[0]] + bare[vs[1]] + bare[vs[2]]) / 3;
    const sun = sunny(flat[k * 3], ny, flat[k * 3 + 2]);
    if (top + 1.4 * (ny - 0.62) + (k2 - 0.5) * 1.2 > SNOW_LINE - (x < PASS.x ? 1.7 : 0)) C.set(PASS_SNOW[k1 < 0.3 ? 1 : k1 > 0.86 ? 2 : 0]);
    else {
      // 돌빛은 넓은 얼룩으로 천천히 바뀐다. 세모마다 제멋대로면 조각보가 된다(세모마다는 ±4%)
      C.set(PASS_STONE[3]).lerp(D.set(PASS_STONE[2]), sstep(0.2, 0.8, vnoise(x * 0.3 + 50, z * 0.3 + h * 0.2)));
      C.multiplyScalar((0.96 + 0.08 * k2) * (0.92 + 0.13 * sstep(0.32, 0.68, vnoise(h * 0.6 + x * 0.06, z * 0.07 + 30)))); // 옆으로 길게 누운 짙고 옅은 켜
      const bank = 1 - sstep(2.4, 3.9, d); // 길을 내느라 깎은 둑은 흙이 드러난다
      if (bank > 0) C.lerp(D.set(PASS_EARTH), bank * 0.5);
      stoneLight(C, sun);
      C.multiplyScalar(0.88 - 0.24 * Math.max(...vs.map((v) => groove[v]))); // 바윗장 사이로 보이는 속과 골은 어둡다
      if (h < 0.6) C.lerp(D.set(PASS_SHORE), clamp((0.6 - h) / 0.5));
    }
    vs.forEach((v, j) => {
      const o = k * 9 + j * 3;
      const wet = hill[v] ? clamp((0.1 - y[v]) / 0.3) : 0; // 물에 잠긴 비탈은 위를 보게 해서 물가가 어둡게 비치지 않게 한다(들과 물가는 slopeNormal이 이미 했다)
      const mix = 0.4 * sstep(0.4, 0.75, r); // 풀 비탈은 세모가 하나도 안 보이게 매끈하다
      const nx = (flat[k * 3] * mix + soft[v * 3] * (1 - mix)) * (1 - wet);
      const nn = flat[k * 3 + 1] * mix + soft[v * 3 + 1] * (1 - mix) + wet;
      const nz = (flat[k * 3 + 2] * mix + soft[v * 3 + 2] * (1 - mix)) * (1 - wet);
      const len = Math.hypot(nx, nn, nz) || 1;
      pos[o] = px[v];
      pos[o + 1] = y[v];
      pos[o + 2] = pz[v];
      nor[o] = nx / len;
      nor[o + 1] = nn / len;
      nor[o + 2] = nz / len;
      us[k * 3 + j] = u[v];
      ds[k * 3 + j] = edge[v];
      rock.set([C.r, C.g, C.b, bare[v]], k * 12 + j * 4);
      shade[k * 3 + j] = 1 - clamp((mean[v] - y[v]) * 0.3, -0.07, 0.24) * sstep(0.1, 1.2, y[v]) * shaded[v];
    });
  }
  // 세모 찾기: 1.5m 칸마다 걸친 세모를 적어 둔다
  const cells = new Map();
  for (let k = 0; k < m; k++) {
    const [a, b, c] = [tris[k * 3], tris[k * 3 + 1], tris[k * 3 + 2]];
    for (let i = Math.floor(Math.min(px[a], px[b], px[c]) / 1.5); i <= Math.floor(Math.max(px[a], px[b], px[c]) / 1.5); i++) {
      for (let j = Math.floor(Math.min(pz[a], pz[b], pz[c]) / 1.5); j <= Math.floor(Math.max(pz[a], pz[b], pz[c]) / 1.5); j++) {
        const key = `${i},${j}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(k);
      }
    }
  }
  // (x, z)가 든 세모에서 꼭짓점 값(value)을 고르게 섞는다. 세모가 없으면 null
  const blend = (x, z, value) => {
    for (const k of cells.get(`${Math.floor(x / 1.5)},${Math.floor(z / 1.5)}`) ?? []) {
      const [a, b, c] = [tris[k * 3], tris[k * 3 + 1], tris[k * 3 + 2]];
      const det = (pz[b] - pz[c]) * (px[a] - px[c]) + (px[c] - px[b]) * (pz[a] - pz[c]);
      const wa = ((pz[b] - pz[c]) * (x - px[c]) + (px[c] - px[b]) * (z - pz[c])) / det;
      const wb = ((pz[c] - pz[a]) * (x - px[c]) + (px[a] - px[c]) * (z - pz[c])) / det;
      if (wa >= -1e-6 && wb >= -1e-6 && wa + wb <= 1 + 1e-6) return wa * value(a) + wb * value(b) + (1 - wa - wb) * value(c);
    }
    return null;
  };
  const extra = passBlocks(PASS_BLOCKS[level], level === 'high', trees, { blend, y, y0, soft0, bare, groove });
  const geometry = new THREE.BufferGeometry();
  const whole = (list, name) => {
    const out = new Float32Array(list.length + extra.reduce((t, b) => t + b[name].length, 0));
    out.set(list);
    let o = list.length;
    for (const b of extra) {
      out.set(b[name], o);
      o += b[name].length;
    }
    return out;
  };
  for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['aU', us, 1], ['aD', ds, 1], ['aRock', rock, 4], ['aShade', shade, 1]]) geometry.setAttribute(name, new THREE.BufferAttribute(whole(list, name), size));
  geometry.computeBoundingSphere();
  geometry.userData.on = Object.assign((x, z) => blend(x, z, (v) => y[v]) ?? landSurface(x, z), { rock: (x, z) => blend(x, z, (v) => bare[v]) ?? 0 });
  return geometry;
}

// 가파른 비탈에 박힌 바윗장. 깎기 전의 비탈(y0)보다 0.06m 넘게 나오지 않게 앞면을 맞춘다(카메라가 비탈을 스친다). 등성이에 빽빽하고 골에는 드물다.
// 길과 울타리, 폭포와 개울, 나무 밑동, 눈 덮인 꼭대기에는 놓지 않는다
function passBlocks({ gap, size, cuts, foot }, high, trees, { blend, y, y0, soft0, bare, groove }) {
  const out = [];
  const rand = rngOf(high ? 5151 : 5252);
  const [X, Y, Z, N] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const buried = (a, b, c) => b < (blend(a, c, (v) => y[v]) ?? -9) - (high ? 0.15 : 0.08); // 세모 가운데에서 땅이 살짝 꺼져도 틈이 안 보이게 조금 더 깊어야 묻힌 것이다
  for (let z = -27; z < 27; z += gap * 0.9) {
    for (let x = PASS.x - 25; x < PASS.x + 25; x += gap) {
      const [wx, wz, k] = [x + (rand() - 0.5) * gap * 0.9, z + (rand() - 0.5) * gap * 0.9, rand()];
      const [lean, roll, sink, seed] = [rand(), rand(), rand(), Math.floor(rand() * 1e6)];
      const r = blend(wx, wz, (v) => bare[v]) ?? 0;
      if (r < 0.3 || (r < 0.55 && k > foot)) continue; // 바위와 풀의 경계에는 작은 돌만
      const tree = Math.min(...trees.map((p) => Math.hypot(p.x - wx, p.z - wz)));
      const w = Math.min(lerp(...size, k ** 1.3) * (r < 0.55 ? 0.6 : 1), (Math.abs(roadSide(wx, wz)) - 2.3) * 0.75, (tree - 0.5) / 0.7); // 길과 나무에 가까울수록 작게
      const h = blend(wx, wz, (v) => y0[v]);
      if (h < 0.7 || h + w > SNOW_LINE - (wx < PASS.x ? 1.7 : 0) - 1.2 || blend(wx, wz, (v) => groove[v]) > 0.45 + 0.4 * lean) continue; // 큰 돌일수록 눈에서 멀리(봉우리의 눈을 가리지 않게)
      if (w < 0.6 * size[0]) continue;
      if (Math.abs(wx - PASS.x - FALL.x) < 1.1 + w && wz > 11 && wz < 17.6) continue;
      if (wz > FALL.pool.z && alongStream(wx - PASS.x, wz)[0] < 1 + w) continue;
      N.set(...[0, 1, 2].map((q) => blend(wx, wz, (v) => soft0[v * 3 + q]))).normalize();
      // 앞(Z)은 비탈이 보는 쪽에서 조금 비끼고, 가로(X)는 비탈을 따라 눕는다
      Z.set(N.x + (lean - 0.5) * 0.5, N.y + (roll - 0.5) * 0.4, N.z + (sink - 0.5) * 0.5).normalize();
      X.set(Z.z, (roll - 0.5) * 0.5, -Z.x).normalize();
      Y.crossVectors(Z, X).normalize();
      X.crossVectors(Y, Z);
      const jut = r < 0.55 && !high ? 0.1 + 0.16 * lean : 0.06 - 0.22 * sink * sink;
      const g = embed(hewn([w, w * lerp(0.55, 0.85, lean), w * lerp(0.5, 0.72, roll)], seed, { cuts, spin: new THREE.Matrix4().makeBasis(X, Y, Z), cover: 0, high }), [wx, h, wz], N, jut, buried);
      const [p, nn, c] = [g.attributes.position.array, g.attributes.normal.array, g.attributes.color.array];
      const front = wx * N.x + h * N.y + wz * N.z + jut;
      const count = p.length / 3;
      const part = { position: p, normal: nn, aU: new Float32Array(count).fill(99), aD: new Float32Array(count), aRock: new Float32Array(count * 4), aShade: new Float32Array(count) };
      const mossy = (lean + sink) % 1 < 0.7 && h < SNOW_LINE - 3 ? 0.8 : 0;
      for (let i = 0; i < count; i++) {
        const back = nn[i * 3] * N.x + nn[i * 3 + 1] * N.y + nn[i * 3 + 2] * N.z < -0.2; // 등성이 너머로 드러난 뒷면은 틈이 아니라 바깥이다
        const deep = back ? -0.3 : p[i * 3] * N.x + p[i * 3 + 1] * N.y + p[i * 3 + 2] * N.z - front; // 겉면에서 들어간 깊이
        part.aRock.set([c[i * 3], c[i * 3 + 1], c[i * 3 + 2], 1 - mossy * sstep(0.72, 0.9, nn[i * 3 + 1]) * (0.3 + 1.1 * vnoise(p[i * 3] * 1.4 + 20, p[i * 3 + 2] * 1.4 + 7))], i * 4); // 이끼는 면의 모서리가 아니라 얼룩을 따라 낀다
        part.aShade[i] = clamp(1.06 + deep * 0.36, 0.68, 1.06);
      }
      out.push(part);
    }
  }
  return out;
}

// 산의 빛깔은 기후를 타지 않는다: 풀 비탈(지평들 쪽은 따뜻한 풀빛, 대관골 쪽은 솔빛) → 드러난 바위 판 → 산길의 흙.
// 두 마을에 가까워지면(town) 그 마을 땅과 똑같은 식과 빛깔이 되어 이음새(|z| = SEAM)가 보이지 않는다.
// vPU: 길 가운데 줄까지의 거리(부호는 길의 어느 쪽인지), vPRock: 판의 빛깔(면마다)과 바위 정도(매끈하게), vPShade: 움푹한 곳의 그늘
const PASS_GLSL = /* glsl */ `
uniform vec3 uPSand, uPSandWet, uPSoil, uPSoilDark, uPPath, uPGrassA, uPPine;
uniform vec3 ${LAND_LINK.flatMap((id) => [...Object.keys(TONES), 'uTune'].map((name) => name + id)).join(', ')};
varying float vPU;
varying float vD;
varying vec3 vPW;
varying vec4 vPRock;
varying float vPShade;
${LAND_GLSL}
vec3 passColor() {
  vec2 p = vPW.xz;
  vec2 q = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8); // 무늬가 가로세로 줄에 맞지 않게 돌린다
  float h = vPW.y;
  float u = mix(abs(vPU), abs(p.x - ${PASS.x.toFixed(2)}), smoothstep(29.6, 31.3, abs(p.y))); // 들머리의 곧은 길은 마을 흙길의 가운데 줄에 맞춘다
  bool south = p.y > 0.0;
  float n1 = gnoise(q * 0.9);
  float n2 = gnoise(q * 2.3 + 11.0);
  float town = smoothstep(12.0, 25.0, abs(p.y) + (n1 - 0.5) * 5.0);
  vec2 l = p - (south ? vec2(${CENTER.A.map((v) => v.toFixed(1)).join(', ')}) : vec2(${CENTER.C.map((v) => v.toFixed(1)).join(', ')})); // 그 마을 땅의 좌표
  float s1 = n1, s2 = n2;
  if (town > 0.0) {
    s1 = mix(n1, gnoise(l * 0.9), town);
    s2 = mix(n2, gnoise(l * 3.7 + 11.0), town);
  }
  // 풀이 덮인 정도: 물가에서 줄고, 들에 파인 개울 바닥에는 없다. 물가에서 바로 솟은 산비탈은 풀과 바위다
  float m = max(clamp((0.875 - vD) / 0.06, 0.0, 1.0), smoothstep(1.2, 1.5, h));
  m = min(m, mix(smoothstep(0.5, 0.95, h), 1.0, smoothstep(0.79, 0.82, vD)));
  float grass = smoothstep(0.0, 0.09, m + (s2 - 0.5) * 0.05);
  vec3 ground = sandColor(h, s2, mix(uPSandWet, south ? uSandWetA : uSandWetC, town), mix(uPSand, south ? uSandA : uSandC, town));
  ground = mix(ground, soilColor(h, s1, mix(uPSoil, south ? uSoilA : uSoilC, town), mix(uPSoilDark, south ? uSoilDarkA : uSoilDarkC, town)), bankAmount(h, s2));
  ground *= 1.0 - 0.3 * smoothstep(0.02, 0.0, m) * smoothstep(0.52, 0.64, h);

  // 풀밭: 고개를 넘으면 솔빛으로 바뀐다
  vec3 g = vec3(0.0);
  float blade = 0.0;
  if (town < 1.0) {
    vec3 own = mix(uPGrassA, uPPine, smoothstep(7.0, -8.0, p.y + (n1 - 0.5) * 6.0));
    g = lawnColor(p, n1, n2, m, own, own, vec3(0.0, 1.0, 1.0), blade);
  }
  if (town > 0.0) {
    float b2;
    vec3 v = lawnColor(l, s1, s2, m, south ? uGrassA : uGrassC, south ? uGrass2A : uGrass2C, south ? uTuneA : uTuneC, b2);
    g = mix(g, v, town);
    blade = mix(blade, b2, town);
  }
  // 바위 판: 경계에서는 풀잎이 들쭉날쭉 올라온다. 가파른 판에는 풀이 자라지 않는다(풀잎이 바위 옆면에 박혀 보이지 않게)
  if (vPRock.a > 0.02) {
    #ifdef ISLE_HIGH
      float lie = smoothstep(0.6, 0.8, abs(normalize(cross(dFdx(vPW), dFdy(vPW))).y));
      float stony = vPRock.a + (n2 - 0.5) * 0.24 * lie + (1.0 - lie) * 0.3 * smoothstep(0.16, 0.36, vPRock.a) - lie * (blade * 0.7 + (gnoise(q * 5.2 + 31.0) - 0.5) * 0.12);
    #else
      // 성긴 땅의 밑동: 꼭짓점 사이를 이으면 바위색이 톱니처럼 흘러내린다. 길가에서는 길까지의 거리로, 들에서는 높이로 점마다 경계를 긋는다(u가 99인 바윗장은 그대로)
      float foot = clamp((u - 2.2) / 2.4, 0.0, 1.0) * mix(1.0, clamp((h - 0.6) / 3.0, 0.0, 1.0), smoothstep(0.8, 0.72, vD));
      float stony = (vPRock.a + (n2 - 0.5) * 0.1) * (u > 90.0 ? 1.0 : foot);
    #endif
    g *= 1.0 - 0.12 * smoothstep(0.24, 0.48, stony); // 바위 밑동의 풀은 조금 짙게
    #ifdef ISLE_HIGH
      g = mix(g, uPSoilDark * 0.8, 0.45 * smoothstep(0.3, 0.46, stony) * smoothstep(0.3, 0.6, gnoise(q * 1.7 + 60.0))); // 풀과 바위 사이에는 군데군데 흙이 드러난다
    #endif
    vec3 rock = vPRock.rgb;
    #ifdef ISLE_HIGH
      rock *= 1.0 + 0.14 * (gnoise(vec2(q.x * 0.7, h * 2.6) + 4.0) - 0.5); // 옆으로 누운 결
      rock *= 1.0 - 0.08 * smoothstep(0.5, 0.8, gnoise(q * 3.1 + 21.0)); // 잔 금
    #endif
    g = mix(g, rock, smoothstep(0.45, 0.55, stony));
  }
  g *= vPShade;
  // 산길의 흙: 산에서는 넓은 산길, 마을에 가까워지면 마을 흙길
  if (u < 2.2) {
    vec3 lawn = g;
    if (town < 1.0) {
      float w = ${PASS.road.toFixed(2)} + (n1 - 0.5) * 0.4 + (n2 - 0.5) * 0.2;
      vec3 pc = uPPath * (0.92 + 0.12 * n2);
      #ifdef ISLE_HIGH
        // 가장자리는 섬의 흙길처럼 풀이 들쭉날쭉 덮는다(흐릿한 띠 대신 잘게 갈라진 경계)
        float fray = gnoise(q * 6.5 + 13.0);
        float road = 1.0 - smoothstep(w - 0.16, w + 0.02, u + (fray - 0.5) * 0.34 - blade * 0.5);
        pc *= 0.94 + 0.11 * smoothstep(0.25, 0.75, gnoise(q * 1.5 + 5.0));
        pc *= 1.0 - 0.07 * smoothstep(0.62, 0.8, gnoise(q * 8.0 + 31.0)) + 0.05 * smoothstep(0.68, 0.88, gnoise(q * 12.0 + 3.0));
        pc *= 1.0 - 0.12 * smoothstep(w - 0.6, w - 0.1, u);
        // 바퀴 자국 두 줄
        float rut = (1.0 - smoothstep(0.05, 0.17, abs(u - 0.62 + (n2 - 0.5) * 0.07))) * smoothstep(0.25, 0.55, gnoise(q * 0.7 + 50.0));
        pc *= 1.0 - 0.15 * rut;
        pc *= 1.0 + 0.1 * smoothstep(0.72, 0.84, gnoise(q * 19.0 + 70.0)) - 0.06 * smoothstep(0.7, 0.8, gnoise(q * 19.0 + vec2(70.4, 69.7))); // 잔자갈
      #else
        float road = 1.0 - smoothstep(w - 0.3, w + 0.06, u);
      #endif
      g = mix(lawn, pc, road);
    }
    if (town > 0.0) {
      float path;
      g = mix(g, trackColor(lawn, l, 99.0, u, s1, s2, south ? uPathColA : uPathColC, path), town);
    }
  }
  return mix(ground, g, grass);
}
`;
export function makePassMaterial(shared, high) {
  const material = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const c = (hex) => ({ value: new THREE.Color(hex) });
  const uniforms = { uPSand: c(PAL.sand[0]), uPSandWet: c(PAL.sand[3]), uPSoil: c(PAL.soil[1]), uPSoilDark: c(PAL.soil[3]), uPPath: c(PAL.soil[2]), uPGrassA: c(groundLook('A', 'mild', high).grass), uPPine: c(high ? '#668A4E' : '#62904C'), uTime: shared.uTime };
  for (const id of LAND_LINK) for (const [name, tone] of Object.entries(tonesOf(shared, id, high))) uniforms[name + id] = tone;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aU;\nattribute float aD;\nattribute vec4 aRock;\nattribute float aShade;\nvarying float vPU;\nvarying float vD;\nvarying vec3 vPW;\nvarying vec4 vPRock;\nvarying float vPShade;${high ? `\nvarying float vCloudT;\nuniform float uTime;\n${CLOUD_GLSL}` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPU = aU;\nvD = aD;\nvPW = transformed;\nvPRock = aRock;\nvPShade = aShade;${high ? '\nvCloudT = cloudShade(transformed.xz, uTime);' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${high ? '#define ISLE_HIGH\nvarying float vCloudT;\n' : ''}${PASS_GLSL}`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = passColor()${high ? ' * vCloudT' : ''};`);
  };
  material.customProgramCacheKey = () => `pass-ground-${high ? 'high' : 'light'}`;
  return material;
}

export { forward };
