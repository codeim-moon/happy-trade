// 바다: 물가는 옅은 민트, 가까이는 짙은 옥색, 멀리는 은빛. 물가를 따라 들어왔다 나가는 거품 띠와 레이스 줄, 빛 그물, 배 둘레 물결.
// 가벼운 화면은 아래 SEA_GLSL(처음 것 그대로), 고화질은 SEA_HIGH_GLSL을 쓴다.
import * as THREE from 'three';
import { PAL } from './kit.mjs';
import { IDS, CENTER, LAND, PHASE, R, ROCKS, SHARP, SWELL, coastField, linkDistAt, swellHeight } from './geo.mjs';
import { CLOUD_GLSL } from './look.mjs';

export const MAX_BOATS = 6;
export const RING_N = 12; // 섬마다 물결 고리를 두를 수 있는 기둥·바위 수(고화질)

// 모든 땅의 물가까지 거리. geo.mjs가 미리 재어 둔 표(coastField)를 그림(uCoast: R 거리, G 물가의 종류)으로 받아 한 번만 읽는다.
// 모래사장 앞은 얕은 물이 멀리까지 이어지고 절벽 앞은 바로 깊어지게, 물 쪽 거리를 종류에 따라 늘이고 줄인다.
// 아래 물가 거리 세 곳(가벼운 화면, 고화질, shoreDistAt)이 모두 이것을 함께 쓴다 → 깊이 색 띠와 거품이 해안선 하나를 따라간다
const f = (v) => v.toFixed(4);
const FIELD = coastField();
const LINK_GLSL = /* glsl */ `
uniform sampler2D uCoast;
float linkDist(vec2 p) {
  vec2 g = clamp(p - vec2(${f(FIELD.x0)}, ${f(FIELD.z0)}), vec2(0.0), vec2(${f(FIELD.w - 1)}, ${f(FIELD.h - 1)}));
  float ld = texture2D(uCoast, (g + 0.5) / vec2(${f(FIELD.w)}, ${f(FIELD.h)})).r;
  float lk = texture2D(uCoast, (g + 0.5) / vec2(${f(FIELD.w)}, ${f(FIELD.h)})).g;
  ld = (ld > 0.0 ? ld * (1.0 + (lk < 0.0 ? 0.45 : 0.8) * lk) : ld) + length(p - vec2(${f(FIELD.x0)}, ${f(FIELD.z0)}) - g);
${ROCKS.map((o) => `  ld = min(ld, length(p - vec2(${f(o.x)}, ${f(o.z)})) - ${f(o.r)} - 0.35 * sin(p.x * 1.3 + ${f(o.x)}) - 0.3 * sin(p.y * 1.1 + ${f(o.z)}));`).join('\n')}
  return ld;
}
`;
const coastMaps = new Map(); // 바다와 모래사장(terrain.mjs)이 한 장을 함께 쓴다. 외딴 땅(geo.mjs의 LAND)은 따로 한 장
export function coastTexture() {
  if (coastMaps.has(LAND)) return coastMaps.get(LAND);
  const now = coastField(); // 표의 크기는 땅이 바뀌어도 같다(위 셰이더 글이 FIELD의 크기를 쓴다)
  const texture = new THREE.DataTexture(Uint16Array.from({ length: now.d.length * 2 }, (_, i) => THREE.DataUtils.toHalfFloat((i % 2 ? now.k : now.d)[i >> 1])), FIELD.w, FIELD.h, THREE.RGFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  coastMaps.set(LAND, texture);
  return texture;
}
// 물가까지 거리(m, 땅 쪽이 -)를 읽는 글. 세계 좌표를 넣는다
export const COAST_GAP_GLSL = `uniform sampler2D uCoast;\nfloat coastGap(vec2 p) { return texture2D(uCoast, (p - vec2(${f(FIELD.x0)}, ${f(FIELD.z0)}) + 0.5) / vec2(${f(FIELD.w)}, ${f(FIELD.h)})).r; }\n`;

// ── 낮은 너울(고화질에서만) ── 식과 숫자는 geo.mjs의 SWELL
const SWELL_TOP = SWELL.reduce((sum, w) => sum + w[4], 0);
const CALM = [2.5, 9]; // 물가에서 이만큼(m) 떨어진 데서 일기 시작해 다 인다: 선착장, 모래사장, 바위 둘레는 잔잔하다
const GRID = { half: 60, cell: 1.25 }; // 카메라 앞 이만큼만 촘촘한 그물로 그린다. 그 밖은 평평한 판이다
const SWELL_GLSL = /* glsl */ `
uniform vec4 uSwell; // 그물 가운데 x, z, 세기, 0
// 높이(m)와 기울기(slope)
float swellAt(vec2 p, float t, out vec2 slope) {
  float h = 0.0;
  slope = vec2(0.0);
${SWELL.map(([x, z, len, w, a]) => `  {
    float ph = dot(p, vec2(${f(x)}, ${f(z)})) * ${f((Math.PI * 2) / len)} - t * ${f(w)};
    float s = 0.5 + 0.5 * sin(ph);
    float q = pow(max(s, 0.0001), ${f(SHARP - 1)});
    h += ${f(a)} * (2.0 * q * s - 1.0);
    slope += vec2(${f(x)}, ${f(z)}) * (${f(a * SHARP * ((Math.PI * 2) / len))} * q * cos(ph));
  }`).join('\n')}
  return h;
}
`;

const SEA_GLSL = /* glsl */ `
uniform vec4 uIsle[4];
uniform float uIsleP[4];
uniform float uTime;
uniform vec3 uShallow, uMid, uDeep, uFoam, uSilver, uSunDir;
vec3 seaFar; // 멀리서 안개 대신 섞이는 색(안개색에 곱한다): 수평선이 또렷하게 보이도록 하늘보다 조금 짙은 은청색
uniform vec4 uBoat[${MAX_BOATS}];
varying vec2 vWp;
float whash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(whash(i), whash(i + vec2(1.0, 0.0)), f.x), mix(whash(i + vec2(0.0, 1.0)), whash(i + vec2(1.0, 1.0)), f.x), f.y);
}
${LINK_GLSL}
float shoreDist(vec2 p) { return linkDist(p); }
#ifdef SEA_HIGH
// 빛 그물: 움직이는 점들 사이의 경계가 밝다
float net(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float m = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(whash(i + g), whash(i + g + 31.7));
    o = 0.5 + 0.38 * sin(uTime * 0.7 + 6.2831 * o);
    m = min(m, length(g + o - f));
  }
  return m;
}
#endif
vec3 seaColor(out float glint) {
  vec2 p = vWp;
  float sd = shoreDist(p);
  float n1 = wnoise(p * 0.3 + uTime * 0.04);
  float n2 = wnoise(p * 1.25 - uTime * 0.07);
  float depth = sd + (n1 - 0.5) * 2.6;
  vec3 c = mix(uShallow, uMid, smoothstep(0.2, 4.6, depth));
  c = mix(c, uDeep, smoothstep(3.5, 17.0, depth));
  // 넓고 느린 물결 띠
  float streak = wnoise(vec2(p.x * 0.1 + uTime * 0.025, p.y * 0.55 + n1 * 1.6));
  c *= 0.92 + 0.16 * streak;
  glint = 0.0;
  vec3 V = normalize(cameraPosition - vec3(p.x, 0.0, p.y));
  #ifdef SEA_HIGH
    float web = net(p * 0.5 + vec2(uTime * 0.05, 0.0)) * net(p * 0.78 - vec2(0.0, uTime * 0.04) + 4.0);
    float near = 1.0 - smoothstep(0.5, 11.0, sd);
    c += vec3(0.55, 0.62, 0.5) * web * web * (0.1 + 0.7 * near);
    // 짧게 끊긴 흰 물결 줄(먼 바다)
    float wave = sin(p.y * 1.7 + n1 * 9.0 + uTime * 0.5);
    c += 0.06 * smoothstep(0.95, 1.0, wave) * step(0.62, n2) * smoothstep(4.0, 10.0, sd);
    // 해가 비치는 쪽의 반짝임
    float align = max(dot(vec3(-V.x, V.y, -V.z), uSunDir), 0.0);
    float twinkle = step(0.93, wnoise(p * 5.5 + uTime * vec2(0.8, 0.35)));
    glint = pow(align, 26.0) * (0.12 + 0.9 * twinkle) + twinkle * step(0.6, wnoise(p * 0.45 + uTime * 0.07)) * 0.12;
    // 윤슬: 해가 있는 쪽 먼바다에 잘게 깜박이는 빛 길(섬 가까이, 해 반대쪽, 위에서 내려다볼 때는 옅다)
    float sunWay = pow(max(dot(normalize(-V.xz), normalize(uSunDir.xz)), 0.0), 6.0) * (1.0 - 0.8 * smoothstep(0.3, 0.75, V.y));
    float spark = smoothstep(0.88 - 0.16 * sunWay, 0.98 - 0.12 * sunWay, wnoise(p * vec2(1.3, 2.9) + uTime * vec2(0.55, 0.24)));
    glint += spark * sunWay * smoothstep(9.0, 40.0, sd) * 0.45;
  #endif
  // 멀리 볼수록 하늘이 비쳐 은빛
  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
  float sunSide = pow(max(dot(normalize(-V.xz), normalize(uSunDir.xz)), 0.0), 4.0);
  c = mix(c, uSilver, fres * (0.2 + 0.6 * sunSide));
  seaFar = mix(SEA_FAR, vec3(1.06, 1.04, 1.0), sunSide * 0.85);
  // 물가 거품: 들어왔다 나가는 띠
  float lap = 0.5 + 0.5 * sin(uTime * 0.85 + n1 * 6.0 + p.x * 0.13);
  float w = 0.26 + 0.5 * lap;
  float foam = 1.0 - smoothstep(w - 0.22, w, sd + (n2 - 0.5) * 0.3);
  #ifdef SEA_HIGH
    // 레이스 같은 둘째 줄과 다가오는 잔물결(끊어서)
    float l2 = 1.35 + 0.65 * sin(uTime * 0.55 + n1 * 5.0);
    foam = max(foam, (1.0 - smoothstep(0.0, 0.13, abs(sd - l2))) * step(0.4, wnoise(p * 1.7 + vec2(uTime * 0.08, 0.0))) * 0.8);
    float l3 = 5.4 - mod(uTime * 0.38 + n1 * 3.0, 3.8);
    foam = max(foam, (1.0 - smoothstep(0.0, 0.08, abs(sd - l3))) * step(0.56, wnoise(p * 0.8 + 9.0)) * 0.55 * smoothstep(5.4, 4.4, l3));
  #endif
  // 배 둘레 물결과 지나간 자국
  for (int i = 0; i < ${MAX_BOATS}; i++) {
    vec4 b = uBoat[i];
    if (b.w < -0.5) continue;
    vec2 q = p - b.xy;
    float along = q.x * sin(b.z) + q.y * cos(b.z);
    float across = q.x * cos(b.z) - q.y * sin(b.z);
    float e = length(vec2(across / 1.25, along / 2.5));
    foam = max(foam, (1.0 - smoothstep(0.0, 0.13, abs(e - 1.02 - 0.05 * sin(uTime * 2.2 + float(i))))) * 0.7 * step(e, 1.4) * step(0.3, n2));
    float behind = -along - 1.6;
    float vee = abs(abs(across) - (0.7 + behind * 0.3));
    foam = max(foam, (1.0 - smoothstep(0.0, 0.16, vee)) * smoothstep(0.0, 1.0, behind) * (1.0 - smoothstep(3.0, 9.0, behind)) * b.w * step(0.35, n2));
  }
  c = mix(c, uFoam, clamp(foam, 0.0, 1.0) * 0.92);
  return c;
}
`;

// 고화질 바다(참고 장면: 선창 물가). 깊이에 따라 민트 → 옥색 → 청록 → 짙은 청록, 잔물결이 하늘을 비추고,
// 해 쪽에는 잘게 깜박이는 반짝임. 물가에는 들어왔다 나가는 레이스 거품과 다가오는 물결 두 줄, 얕은 곳에는 빛 그물,
// 선착장 기둥·바위 둘레에는 흰 테와 퍼져 나가는 고리, 구름 그림자가 지나간다.
const SEA_HIGH_GLSL = /* glsl */ `
uniform vec4 uIsle[4];
uniform float uIsleP[4];
uniform float uTime;
uniform vec3 uShallow, uMid, uDeep, uDeep2, uFoam, uSilver, uSunDir, uSunCol, uSkyLo, uSkyHi;
uniform vec4 uBoat[${MAX_BOATS}];
uniform vec4 uRing[${RING_N * 4}]; // 섬마다 ${RING_N}개: x, z, 반지름, 세기(0이면 비었다)
vec3 seaFar;
varying vec2 vWp;
${CLOUD_GLSL}
${SWELL_GLSL}
float whash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(whash(i), whash(i + vec2(1.0, 0.0)), f.x), mix(whash(i + vec2(0.0, 1.0)), whash(i + vec2(1.0, 1.0)), f.x), f.y);
}
${LINK_GLSL}
// 물가까지의 거리와 가장 가까운 마을(섬의 가장 넓은 반지름으로 재도 더 멀면 그 섬은 건너뛴다. 답은 같다)
float shoreDist(vec2 p, out int near) {
  float sd = linkDist(p);
  float close = 1e6;
  near = 0;
  for (int i = 0; i < 4; i++) {
    vec2 q = p - uIsle[i].xy;
    float len = length(q);
    if (len < close) {
      close = len;
      near = i;
    }
  }
  return sd;
}
// 빛 그물: 움직이는 점들 사이의 경계가 밝다
float net(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float m = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(whash(i + g), whash(i + g + 31.7));
    o = 0.5 + 0.38 * sin(uTime * 0.7 + 6.2831 * o);
    m = min(m, length(g + o - f));
  }
  return m;
}
vec3 seaColor(out vec3 emit) {
  vec2 p = vWp;
  int isl;
  float sd = shoreDist(p, isl);
  float n1 = wnoise(p * 0.3 + uTime * 0.04);
  float n2 = wnoise(p * 1.25 - uTime * 0.07);
  float depth = sd + (n1 - 0.5) * 2.6;
  vec3 c = mix(uShallow, uMid, smoothstep(0.2, 4.6, depth));
  c = mix(c, uDeep, smoothstep(3.5, 15.0, depth));
  c = mix(c, uDeep2, smoothstep(14.0, 48.0, depth));
  // 넓고 느린 물결 띠
  float streak = wnoise(vec2(p.x * 0.1 + uTime * 0.025, p.y * 0.55 + n1 * 1.6));
  c *= 0.93 + 0.14 * streak;
  vec3 V = normalize(cameraPosition - vec3(p.x, 0.0, p.y));
  float far = length(cameraPosition.xz - p);
  float fine = 1.0 - smoothstep(35.0, 150.0, far); // 멀리는 잔무늬를 줄인다(깜박이지 않게)
  // 잔물결: 방향이 다른 물결 둘과 흐트러진 얼룩 둘(같은 줄무늬가 되풀이되지 않게)이 하늘과 해를 비춘다. 먼 곳은 얼룩 하나만
  vec2 g = vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 2.1 + uTime * 1.5 + n1 * 5.0) * 0.035;
  g += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 3.4 + uTime * 2.0 + n2 * 4.0) * 0.025;
  g += (vec2(wnoise(p * 1.9 + uTime * vec2(0.35, 0.12)), wnoise(p * 1.9 + vec2(5.2, 1.3) - uTime * vec2(0.1, 0.3))) - 0.5) * 0.16;
  if (fine > 0.0) g += (vec2(wnoise(p * 4.3 - uTime * 0.4), wnoise(p * 4.3 + 9.1 + uTime * 0.33)) - 0.5) * 0.08 * fine;
  g *= 0.35 + 0.65 * fine;
  // 너울: 해를 보는 비탈은 밝고 반대쪽은 짙다. 마루는 얇아서 햇빛이 비쳐 옥색이 된다(해를 마주 볼 때 더)
  vec2 slope;
  float rise = smoothstep(${f(CALM[0])}, ${f(CALM[1])}, sd) * uSwell.z;
  float swell = swellAt(p, uTime, slope) * rise / ${f(SWELL_TOP)};
  slope *= rise * (0.4 + 0.6 * fine);
  g += slope * 0.8;
  float crest = smoothstep(0.1, 0.75, swell);
  float toSun = max(dot(normalize(-V.xz), normalize(uSunDir.xz)), 0.0);
  c *= 1.0 - 0.75 * dot(slope, normalize(uSunDir.xz)) - 0.1 * smoothstep(0.0, 0.7, -swell) * fine;
  c += vec3(0.04, 0.25, 0.2) * crest * (0.35 + 0.65 * toSun * toSun) * (0.3 + 0.7 * fine);
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
  float sunSide = pow(max(dot(normalize(-V.xz), normalize(uSunDir.xz)), 0.0), 4.0);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  // 하늘이 비쳐 멀리는 은빛(잔물결에 따라 잘게 흔들린다)
  c = mix(c, uSilver, fres * (0.16 + 0.5 * sunSide));
  vec3 Rv = reflect(-V, N);
  emit = mix(uSkyLo, uSkyHi, smoothstep(0.0, 0.55, Rv.y)) * fres * 0.1;
  // 얕은 곳 바닥의 빛 그물(깊은 곳과 150m 밖에서는 보이지 않으니 계산하지 않는다)
  float shallow = 1.0 - smoothstep(0.3, 6.0, sd);
  if (shallow > 0.01 && fine > 0.0) {
    float web = net(p * 0.55 + vec2(uTime * 0.05, 0.0)) * net(p * 0.85 - vec2(0.0, uTime * 0.04) + 4.0);
    c += vec3(0.5, 0.62, 0.5) * web * web * (0.12 + 0.85 * shallow) * fine;
  }
  // 먼 바다의 짧게 끊긴 흰 물결(드문드문)
  float wave = sin(p.y * 1.7 + n1 * 9.0 + uTime * 0.5);
  c += 0.05 * smoothstep(0.96, 1.0, wave) * step(0.66, n2) * smoothstep(6.0, 14.0, sd);
  // 구름 그림자
  float cl = cloudShade(p, uTime);
  c *= cl;
  // 해 쪽 반짝임: 해를 비추는 물결 면 안에서만, 잘게 깜박이는 점으로(넓은 흰 얼룩이 되지 않게)
  float spec = pow(max(dot(Rv, uSunDir), 0.0), 60.0);
  float sunWay = pow(max(dot(normalize(-V.xz), normalize(uSunDir.xz)), 0.0), 6.0) * (1.0 - 0.8 * smoothstep(0.3, 0.75, V.y));
  if (spec > 0.003 || sunWay > 0.02) {
    float tw = wnoise(p * vec2(7.0, 11.0) + uTime * vec2(1.3, 0.7)) * wnoise(p * vec2(4.1, 6.3) - uTime * vec2(0.6, 1.1) + 3.7);
    float spark = spec * (0.06 + 3.0 * smoothstep(0.42, 0.7, tw)) * (0.3 + 0.7 * smoothstep(6.0, 26.0, far)) + sunWay * smoothstep(0.5, 0.72, tw) * smoothstep(9.0, 40.0, sd) * 0.3;
    emit += mix(uSunCol, vec3(1.2, 1.15, 1.0), 0.5) * spark * smoothstep(0.78, 1.0, cl) * (0.4 + 0.6 * fine);
  }
  seaFar = mix(SEA_FAR, vec3(1.06, 1.04, 1.0), sunSide * 0.85);
  float foam = 0.0;
  float lace = n2; // 물가에서 먼 곳(배 둘레)은 이미 구한 얼룩으로 끊는다
  if (sd < 8.5) {
    // 물가 거품: 들어왔다 나가는 띠. 물가 바로 앞은 희고, 바깥 가장자리는 레이스처럼 뚫린다
    lace = wnoise(p * 2.7 + vec2(uTime * 0.16, -uTime * 0.1)) * 0.62 + wnoise(p * 6.4 - vec2(uTime * 0.12, 0.0)) * 0.38;
    float lap = 0.5 + 0.5 * sin(uTime * 0.85 + n1 * 6.0 + p.x * 0.13);
    float w = 0.45 + 0.75 * lap;
    float band = 1.0 - smoothstep(w - 0.3, w, sd + (n2 - 0.5) * 0.3);
    foam = band * smoothstep(0.66, 0.4, lace + 0.55 * clamp(sd / w, 0.0, 1.0) - 0.35);
    // 레이스 같은 둘째 줄: 굵게 끊어서(섬을 빙 두른 한 줄로 보이지 않게), 멀리서는 옅게
    float gap = wnoise(p * 0.33 + vec2(uTime * 0.03, 0.0));
    float l2 = 1.55 + 0.6 * sin(uTime * 0.55 + n1 * 5.0);
    foam = max(foam, (1.0 - smoothstep(0.0, 0.17, abs(sd - l2))) * smoothstep(0.34, 0.54, lace) * smoothstep(0.42, 0.6, gap) * (0.3 + 0.62 * fine));
    // 바다 쪽에서 다가와 물가에서 부서지는 물결 두 줄(9초에 한 번씩, 4.5초 엇갈려). 군데군데 끊긴다
    for (int k = 0; k < 2; k++) {
      float ph = fract(uTime * 0.11 + float(k) * 0.5 + n1 * 0.3);
      float lk = mix(6.8, 0.5, ph);
      float line = 1.0 - smoothstep(0.0, mix(0.07, 0.2, ph), abs(sd - lk));
      if (line <= 0.0) continue;
      float cut = smoothstep(0.3, 0.5, wnoise(p * 0.27 + float(k) * 7.3));
      foam = max(foam, line * cut * smoothstep(0.32, 0.58, lace + ph * 0.2) * smoothstep(0.0, 0.18, ph) * (0.4 + 0.6 * ph) * (0.35 + 0.65 * fine));
    }
  }
  // 선착장 기둥·바위 둘레: 맞닿은 흰 테가 일렁이고, 잔물결 고리 두 개가 번갈아 퍼지며 옅어진다
  if (sd < 9.0) for (int k = 0; k < ${RING_N}; k++) {
    vec4 r = uRing[isl * ${RING_N} + k];
    if (r.w <= 0.0) continue;
    vec2 rq = p - r.xy;
    float d = length(rq) - r.z;
    if (d > 2.2) continue;
    float fk = float(k);
    float wob = 0.06 * sin(atan(rq.y, rq.x) * 5.0 + uTime * 1.7 + fk);
    foam = max(foam, (1.0 - smoothstep(0.02, 0.16 + 0.05 * sin(uTime * 2.2 + fk * 1.7), d + wob)) * smoothstep(0.2, 0.42, lace + 0.2) * 0.95 * r.w);
    // 고리는 가늘고 옅게, 테에서 천천히 생겨나 퍼지며 빨리 옅어지게(또렷한 크림색 선으로 그려 놓은 것처럼 보이지 않게)
    for (int j = 0; j < 2; j++) {
      float rp = fract(uTime * 0.32 + fk * 0.37 + float(j) * 0.5);
      float rr = mix(0.15, 1.9, rp);
      float rf = smoothstep(0.0, 0.15, rp) * (1.0 - rp) * (1.0 - rp);
      foam = max(foam, (1.0 - smoothstep(0.0, 0.055, abs(d + wob - rr))) * rf * smoothstep(0.32, 0.52, lace) * 0.5 * r.w);
    }
  }
  // 배 둘레 물결과 지나간 자국
  for (int i = 0; i < ${MAX_BOATS}; i++) {
    vec4 b = uBoat[i];
    if (b.w < -0.5) continue;
    vec2 q = p - b.xy;
    if (dot(q, q) > 130.0) continue; // 배에서 11m 밖은 고리도 자국도 없다
    float along = q.x * sin(b.z) + q.y * cos(b.z);
    float across = q.x * cos(b.z) - q.y * sin(b.z);
    float e = length(vec2(across / 1.25, along / 2.5));
    foam = max(foam, (1.0 - smoothstep(0.0, 0.13, abs(e - 1.02 - 0.05 * sin(uTime * 2.2 + float(i))))) * 0.5 * step(e, 1.4) * smoothstep(0.2, 0.62, lace));
    // 배를 둘러 퍼지며 옅어지는 고리 두 개(멈춰 있어도 출렁인다). 가늘고 옅게, 끊긴 끝은 부드럽게
    for (int j = 0; j < 2; j++) {
      float bp = fract(uTime * 0.22 + float(i) * 0.31 + float(j) * 0.5);
      float be = mix(1.1, 2.2, bp);
      float bf = smoothstep(0.0, 0.15, bp) * (1.0 - bp) * (1.0 - bp);
      foam = max(foam, (1.0 - smoothstep(0.0, 0.045, abs(e - be))) * bf * smoothstep(0.38, 0.58, lace) * 0.42);
    }
    float behind = -along - 1.6;
    float vee = abs(abs(across) - (0.7 + behind * 0.3));
    foam = max(foam, (1.0 - smoothstep(0.0, 0.16, vee)) * smoothstep(0.0, 1.0, behind) * (1.0 - smoothstep(2.0, 9.0, behind)) * b.w * smoothstep(0.28, 0.66, lace) * 0.6);
  }
  // 높이 솟은 마루에만 잘게 끊긴 거품
  if (swell > 0.4 && fine > 0.0) {
    vec2 along = vec2(dot(p, vec2(0.87, 0.48)) * 2.6, dot(p, vec2(-0.48, 0.87)) * 0.9); // 마루를 따라 길게
    float lace = wnoise(along + n1) * 0.45 + wnoise(p * 4.7 - uTime * 0.25) * 0.3 + wnoise(p * 10.3 + uTime * 0.3) * 0.25;
    foam = max(foam, smoothstep(0.45, 0.95, swell) * smoothstep(0.5, 0.78, lace) * 0.75 * fine);
  }
  foam = clamp(foam, 0.0, 1.0);
  c = mix(c, uFoam * mix(0.86, 1.0, cl), foam * 0.92);
  emit *= 1.0 - foam;
  return c;
}
`;

// 물가까지의 거리. 물 쪽이 +
export const shoreDistAt = linkDistAt;

// 물 높이(y=0)를 지나가는 조각(선착장 기둥, 물가 바위)을 찾아 자리와 굵기를 돌려준다. 처음 한 번만 센다
export function findRings(roots, max = RING_N) {
  const pts = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cut = (p, q) => {
    const t = p.y / (p.y - q.y);
    return [p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t];
  };
  for (const root of roots) {
    if (!root) continue;
    root.updateMatrixWorld(true);
    root.traverse((node) => {
      if (!node.isMesh || node.isInstancedMesh || !node.geometry?.attributes?.position) return;
      const pos = node.geometry.attributes.position;
      const idx = node.geometry.index;
      const n = idx ? idx.count : pos.count;
      const m = node.matrixWorld;
      for (let i = 0; i + 2 < n; i += 3) {
        a.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m);
        b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(m);
        c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(m);
        if (Math.min(a.y, b.y, c.y) > 0 || Math.max(a.y, b.y, c.y) < 0) continue;
        for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p.y > 0) !== (q.y > 0)) pts.push(cut(p, q));
      }
    });
  }
  // 가까운 점끼리 묶는다(기둥 하나, 바위 하나가 한 묶음)
  const groups = [];
  for (const [x, z] of pts) {
    let g = groups.find((k) => Math.hypot(k.sx / k.n - x, k.sz / k.n - z) < 0.9);
    if (!g) groups.push((g = { sx: 0, sz: 0, n: 0, list: [] }));
    g.sx += x;
    g.sz += z;
    g.n++;
    g.list.push(x, z);
  }
  const rings = [];
  for (const g of groups) {
    const x = g.sx / g.n;
    const z = g.sz / g.n;
    if (shoreDistAt(x, z) < -0.6) continue; // 땅 위(물이 보이지 않는 곳)
    let r = 0;
    for (let i = 0; i < g.list.length; i += 2) r += Math.hypot(g.list[i] - x, g.list[i + 1] - z);
    rings.push({ x, z, r: Math.max(0.1, r / (g.list.length / 2)) });
  }
  // 굵은 것부터(바위가 선착장 기둥보다 먼저 들어가지 않게 기둥은 따로 넣는다)
  return rings.sort((p, q) => q.r - p.r).slice(0, max);
}

const ramp = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const ahead = new THREE.Vector3();
function seaNet() {
  const { half, cell } = GRID;
  const n = (half * 2) / cell;
  const pos = [];
  const index = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(i * cell - half, 0, j * cell - half);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i;
    index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
  }
  const far = 1500;
  const near = half - cell; // 한 칸 겹쳐 틈을 막는다
  for (const [x0, z0, x1, z1] of [[-far, -far, far, -near], [-far, near, far, far], [-far, -near, -near, near], [near, -near, far, near]]) {
    const a = pos.length / 3;
    pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z0, x1, 0, z1);
    index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
}

export function createSea(shared) {
  const uniforms = {
    uIsle: { value: IDS.map((id) => new THREE.Vector4(CENTER[id][0], CENTER[id][1], PHASE[id][0], PHASE[id][1])) },
    uIsleP: { value: IDS.map((id) => PHASE[id][2]) },
    uCoast: { value: coastTexture() },
    uTime: shared.uTime,
    uSunDir: shared.uSunDir,
    uShallow: { value: new THREE.Color(PAL.sea.shallow) },
    uMid: { value: new THREE.Color(PAL.sea.mid) },
    uDeep: { value: new THREE.Color(PAL.sea.deep) },
    uFoam: { value: new THREE.Color(PAL.sea.foam) },
    uSilver: { value: new THREE.Color('#d6eaf0') },
    uBoat: { value: Array.from({ length: MAX_BOATS }, () => new THREE.Vector4(0, 0, 0, -1)) },
  };
  // 고화질에서만 쓰는 값: 먼 바다의 짙은 청록, 해 빛, 물에 비친 하늘(아래·위), 기둥·바위 둘레 고리
  const hiUniforms = {
    ...uniforms,
    uDeep2: { value: new THREE.Color('#277a93') },
    uSunCol: shared.uSunCol,
    uSkyLo: { value: new THREE.Color('#eef0e8') },
    uSkyHi: { value: new THREE.Color('#9cc4e6') },
    uSwell: { value: new THREE.Vector4(0, 0, 0, 0) },
    uRing: { value: Array.from({ length: RING_N * 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  };
  const make = (high) => {
    const material = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    material.onBeforeCompile = (shader) => {
      if (high) {
        Object.assign(shader.uniforms, hiUniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nvarying vec2 vWp;\nuniform float uTime;\n${SWELL_GLSL}${LINK_GLSL}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
vWp = (modelMatrix * vec4(transformed, 1.0)).xz;
{
  vec2 off = abs(vWp - uSwell.xy), slope;
  float edge = 1.0 - smoothstep(${f(GRID.half - 18)}, ${f(GRID.half - 4)}, max(off.x, off.y));
  if (edge * uSwell.z > 0.0) transformed.y += swellAt(vWp, uTime, slope) * edge * uSwell.z * smoothstep(${f(CALM[0])}, ${f(CALM[1])}, linkDist(vWp));
}`);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\n#define SEA_FAR vec3(0.56, 0.76, 0.88)\n${SEA_HIGH_GLSL}`)
          .replace('#include <fog_fragment>', '#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogTone() * seaFar, 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth));\n#endif')
          .replace('#include <color_fragment>', 'vec3 seaEmit;\ndiffuseColor.rgb = seaColor(seaEmit);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += seaEmit;');
        return;
      }
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        // 고화질은 빛 값에서, 가벼운 화면은 화면 색에서 안개가 섞이므로 곱하는 값이 다르다
        .replace('#include <common>', `#include <common>\n${high ? '#define SEA_HIGH\n#define SEA_FAR vec3(0.5, 0.71, 0.86)\n' : '#define SEA_FAR vec3(0.72, 0.86, 0.94)\n'}${SEA_GLSL}`)
        .replace('#include <fog_fragment>', '#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogTone() * seaFar, 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth));\n#endif')
        .replace('#include <color_fragment>', 'float seaGlint;\ndiffuseColor.rgb = seaColor(seaGlint);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(seaGlint);');
    };
    material.customProgramCacheKey = () => `sea-${high ? 'high' : 'light'}`;
    return material;
  };
  const materials = { high: make(true), light: make(false) };
  const geometry = new THREE.PlaneGeometry(3000, 3000, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, materials.light);
  // 고화질의 물 판: 가운데는 촘촘한 그물, 둘레는 큰 판 네 장(이음매에서는 너울이 0이라 틈이 없다)
  const net = seaNet();
  const swell = hiUniforms.uSwell.value;
  let rough = false; // 너울이 이는 화면인지(고화질이고, 움직임 줄이기가 아님)
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh,
    setMode(mode) {
      mesh.material = materials[mode];
      mesh.geometry = mode === 'high' ? net : geometry;
      if (mode !== 'high') mesh.position.set(0, 0, 0);
      rough = mode === 'high' && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // 움직임 줄이기에서는 예전처럼 잔잔하다
      swell.z = rough ? 1 : 0;
    },
    // 그물을 카메라가 보는 쪽에 둔다. 한 칸씩 옮겨서 물결이 끌려오지 않는다
    follow(camera) {
      if (!rough) return;
      swell.z = 1 - ramp(7, 16, camera.position.y); // 높은 데서 내려다보면 되풀이되는 물결이 벽지 무늬처럼 보인다
      camera.getWorldDirection(ahead).setY(0).normalize().multiplyScalar(32).add(camera.position);
      swell.x = mesh.position.x = Math.round(ahead.x / GRID.cell) * GRID.cell;
      swell.y = mesh.position.z = Math.round(ahead.z / GRID.cell) * GRID.cell;
    },
    // 그 자리의 물 높이(m). 셰이더와 같은 식이다
    heightAt(x, z) {
      if (!swell.z) return 0;
      const k = ramp(CALM[0], CALM[1], shoreDistAt(x, z)) * (1 - ramp(GRID.half - 18, GRID.half - 4, Math.max(Math.abs(x - swell.x), Math.abs(z - swell.y))));
      return k ? swellHeight(x, z, shared.uTime.value) * k * swell.z : 0;
    },
    // boats: [{ x, z, ry, speed }]
    setBoats(list) {
      for (let i = 0; i < MAX_BOATS; i++) {
        const b = list[i];
        if (b) uniforms.uBoat.value[i].set(b.x, b.z, b.ry, Math.min(1, b.speed ?? 0));
        else uniforms.uBoat.value[i].set(0, 0, 0, -1);
      }
    },
    // 물에 선 기둥과 바위(고화질에서 둘레에 흰 테와 퍼지는 고리): { A: [{ x, z, r }], ... }, 세계 좌표
    setRings(byIsland) {
      IDS.forEach((id, n) => {
        const list = byIsland[id] ?? (id === 'B' ? byIsland.N : null) ?? []; // 새 땅은 목솜섬 자리에 선다
        for (let k = 0; k < RING_N; k++) {
          const q = list[k];
          hiUniforms.uRing.value[n * RING_N + k].set(q?.x ?? 0, q?.z ?? 0, q?.r ?? 0, q ? (q.w ?? 1) : 0);
        }
      });
    },
    dispose() {
      geometry.dispose();
      net.dispose();
      uniforms.uCoast.value.dispose();
      materials.high.dispose();
      materials.light.dispose();
    },
  };
}
