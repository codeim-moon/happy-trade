// 나무·덤불·꽃·귤·밀·풀 포기. 잎은 작은 솜송이(늘 화면을 보는 네모) 수백 개로, 가운데는 어두운 속 덩어리로.
// 밝기는 "나무 가운데에서 바깥으로"의 방향 하나로만 정한다. 밀과 풀은 한 번에 그리고 바람에 흔들린다.
import * as THREE from 'three';
import { PAL, rngOf, pick, ball, drum, cone, lathe, at, paint, merge } from './kit.mjs';
import { shoreKind, GROW, CENTER, LAND_LINK, heightAt, grassAmount, rampAmount, dNorm, roadDist, beachLine, outline, dockAngle, GROVE } from './geo.mjs';
import { LOOK, CLOUD_GLSL, addHighPatch } from './look.mjs';
import { wildSpots } from './wilds.mjs';

const SUN = new THREE.Vector3(...LOOK.sun.dir).normalize();
const cache = new Map();
const rgb = (hex) => {
  if (typeof hex !== 'string') return hex; // 이미 { r, g, b }
  let c = cache.get(hex);
  if (!c) cache.set(hex, (c = new THREE.Color(hex)));
  return c;
};
const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));

// ── 솜송이 재질 ───────────────────────────────────────────────────────
const PUFF_VERT = /* glsl */ `
attribute vec3 aCenter;
attribute vec4 aColor;
attribute vec4 aMisc; // 크기, 씨앗, 흔들림(또는 옅어짐), 종류
uniform float uTime, uSway;
uniform vec3 uSunCol, uAmbCol;
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vLight;
varying vec3 vInfo;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 wc = modelMatrix * vec4(aCenter, 1.0);
  float kind = aMisc.w;
  float sw = kind < 1.5 ? aMisc.z * uSway : 0.0;
  float ph = wc.x * 0.21 + wc.z * 0.17 + aMisc.y * 0.5;
  wc.x += (sin(uTime * 1.25 + ph) + 0.35 * sin(uTime * 2.7 + ph * 2.3)) * sw;
  wc.z += cos(uTime * 0.95 + ph * 1.3) * sw * 0.6;
  vec4 mvPosition = viewMatrix * wc;
  mvPosition.xy += position.xy * aMisc.x;
  gl_Position = projectionMatrix * mvPosition;
  vUv = position.xy;
  vCol = aColor.rgb;
  vInfo = vec3(aMisc.y, kind, aMisc.z);
  vLight = mix(uAmbCol * 1.3, uAmbCol * 0.92 + uSunCol * 0.72, smoothstep(0.44, 1.06, aColor.a));
  #include <fog_vertex>
}`;
const PUFF_FRAG = /* glsl */ `
uniform vec4 uHole;
uniform float uNear;
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vLight;
varying vec3 vInfo;
#include <common>
#include <fog_pars_fragment>
float h12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float alpha = 1.0;
  float rad = length(vUv);
  float a = atan(vUv.y, vUv.x);
  float seed = vInfo.x;
  float kind = vInfo.y;
  float grain = h12(floor(gl_FragCoord.xy) + seed * 91.0);
  vec3 col = vCol * vLight;
  if (kind < 0.5) {
    // 잎 송이: 둥근 솜. 가장자리가 넓게 흐려져 옆 송이와 이어진다(4점 매끈 처리가 alpha만큼 덮고, 남는 층은 점점이 흩는다). 안쪽 명암은 ±6%만
    float edge = 0.95 + 0.025 * sin(a * 3.0 + seed * 40.0) + 0.018 * sin(a * 8.0 - seed * 25.0);
    alpha = min(1.0, (1.0 - smoothstep(edge - 0.5, edge, rad)) * (1.2 + 0.9 * grain));
    if (alpha < 0.12) discard;
    col *= 0.985 + 0.07 * vUv.y + 0.035 * vUv.x;
  } else if (kind < 0.9) {
    // 열매: 공처럼 볼록하고 볕 받는 자리가 반짝인다. 위에 초록 꼭지
    if (rad > 0.95) discard;
    float bulge = sqrt(1.0 - rad * rad);
    col *= 0.62 + 0.3 * bulge + 0.24 * (0.75 * vUv.y + 0.45 * vUv.x);
    col += vLight * 0.22 * pow(max(0.0, dot(vec3(vUv, bulge), vec3(0.38, 0.56, 0.736))), 24.0);
    if (length(vUv - vec2(-0.05, 0.66)) < 0.18) col = vec3(0.13, 0.26, 0.08) * vLight;
  } else if (kind < 1.5) {
    // 꽃: 꽃잎 다섯 장과 노란 꽃술
    float petal = 0.5 + 0.42 * abs(cos(a * 2.5 + seed * 6.0));
    if (rad > petal) discard;
    if (rad < 0.27) col = vec3(1.0, 0.78, 0.22) * vLight;
  } else if (kind < 2.5) {
    // 연기·먼지: 작은 덩이 여럿이 뭉친 솜. 움직이는 송이(SOFT)는 가장자리가 부드럽게 옅어지고, 공처럼 볼록하게 밝기가 바뀐다(납작한 원반으로 보이지 않게)
    float lump = 0.76 + 0.09 * sin(a * 3.0 + seed * 31.0) + 0.07 * sin(a * 5.0 - seed * 17.0) + 0.04 * sin(a * 8.0 + seed * 7.0);
    #ifdef SOFT
    alpha = vInfo.z * (1.0 - smoothstep(lump - 0.55, lump, rad));
    if (alpha < 0.01) discard;
    #else
    if (rad > lump - 0.34 * grain * grain * grain) discard;
    #endif
    float round = sqrt(max(0.0, 1.0 - rad * rad));
    col *= 0.8 + 0.12 * round + 0.16 * clamp(0.5 + 0.7 * vUv.y + 0.45 * vUv.x, 0.0, 1.0);
  } else {
    // 반짝 별
    float star = abs(vUv.x) * abs(vUv.y);
    if (rad > 1.0 || star > 0.035 * (1.0 - rad) + 0.004) discard;
    col = vCol * 2.4;
  }
  if (kind < 1.5 && uNear > 0.0 && grain >= smoothstep(uNear * 0.9, uNear, 1.0 / gl_FragCoord.w)) discard;
  if (kind < 1.5 && uHole.z > 0.0 && gl_FragCoord.z < uHole.w) {
    vec2 dd = (gl_FragCoord.xy - uHole.xy) / uHole.z;
    dd.y *= 0.72;
    float rr = length(dd);
    if (rr < 1.0 && grain > smoothstep(0.5, 1.0, rr) + 0.08) discard;
  }
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// 고화질에서만: 돌풍이 지나가면 나무 송이가 바람 쪽으로 더 휘고, 구름 그림자가 지나가면 어두워진다(연기·반짝임·하늘 구름은 빼고)
const PUFF_GUST = 'wc.z += cos(uTime * 0.95 + ph * 1.3) * sw * 0.6;';
function patchPuff(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${CLOUD_GLSL}`)
    .replace(PUFF_GUST, `${PUFF_GUST}\n  { float gust = windGust(wc.xz, uTime); wc.x += gust * sw * 2.4 * 0.87; wc.z += gust * sw * 2.4 * 0.48; }`)
    .replace('#include <fog_vertex>', 'if (kind < 1.5 && dot(wc.xz, wc.xz) < 40000.0) vLight *= cloudShade(wc.xz, uTime);\n  #include <fog_vertex>');
}

// soft: 움직이는 송이(연기·먼지)만. 가장자리를 비치게 그린다
export function makePuffMaterial(shared, { fog = true, soft = false } = {}) {
  const material = new THREE.ShaderMaterial({
    defines: soft ? { SOFT: 1 } : {},
    transparent: soft,
    depthWrite: !soft,
    alphaToCoverage: !soft,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: shared.uTime,
      uSway: shared.uSway,
      uSunCol: shared.uSunCol,
      uAmbCol: shared.uAmbCol,
      uHole: shared.uHole,
      uNear: shared.uNear,
    },
    vertexShader: PUFF_VERT,
    fragmentShader: PUFF_FRAG,
    fog,
  });
  return shared.modal ? addHighPatch(material, shared, 'puff-hi', patchPuff) : material;
}

const QUAD = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
const QUAD_INDEX = [0, 1, 2, 0, 2, 3];

export class PuffBatch {
  constructor() {
    this.center = [];
    this.color = [];
    this.misc = [];
    this.count = 0;
  }
  // hex: 색 글자 또는 { r, g, b }
  add(x, y, z, size, hex, bright = 1, sway = 0.04, kind = 0, seed = 0.5, tint = 1) {
    const c = rgb(hex);
    this.center.push(x, y, z);
    this.color.push(c.r * tint, c.g * tint, c.b * tint, bright);
    this.misc.push(size, seed, sway, kind);
    this.count++;
  }
  // 고른 송이를 뺀다: test(x, y, z)가 참인 것(이미 다 넣은 뒤에 골라내므로 주사위 순서가 바뀌지 않는다)
  drop(test) {
    const keep = [];
    for (let i = 0; i < this.count; i++) if (!test(this.center[i * 3], this.center[i * 3 + 1], this.center[i * 3 + 2])) keep.push(i);
    if (keep.length === this.count) return this;
    this.center = keep.flatMap((i) => this.center.slice(i * 3, i * 3 + 3));
    this.color = keep.flatMap((i) => this.color.slice(i * 4, i * 4 + 4));
    this.misc = keep.flatMap((i) => this.misc.slice(i * 4, i * 4 + 4));
    this.count = keep.length;
    return this;
  }
  // radius: 0이면 송이들의 자리에서 잰다
  mesh(material, radius = 0) {
    let far = 1;
    for (let i = 0; !radius && i < this.count; i++) far = Math.max(far, Math.hypot(this.center[i * 3], this.center[i * 3 + 1] - 3, this.center[i * 3 + 2]) + this.misc[i * 4]);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', QUAD);
    geometry.setIndex(QUAD_INDEX);
    geometry.setAttribute('aCenter', new THREE.InstancedBufferAttribute(new Float32Array(this.center), 3));
    geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(this.color), 4));
    geometry.setAttribute('aMisc', new THREE.InstancedBufferAttribute(new Float32Array(this.misc), 4));
    geometry.instanceCount = this.count;
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), radius || far);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.puffs = this.count;
    return mesh;
  }
}

// 움직이는 송이(연기, 먼지, 반짝임)
export function createPuffPool(material, max = 220) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', QUAD);
  geometry.setIndex(QUAD_INDEX);
  const center = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const misc = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aCenter', center);
  geometry.setAttribute('aColor', color);
  geometry.setAttribute('aMisc', misc);
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6; // 비치는 재질이라 다른 것을 다 그린 뒤에
  const live = [];
  return {
    mesh,
    get count() {
      return live.length;
    },
    // { x, y, z, vx, vy, vz, size, grow, life, color, kind(2 연기 | 3 별), gravity, alpha }
    emit(p) {
      if (live.length >= max) live.shift();
      const c = rgb(p.color ?? '#ffffff');
      live.push({ vx: 0, vy: 0, vz: 0, size: 0.4, grow: 0.3, life: 1.5, kind: 2, gravity: 0, alpha: 0.9, drag: 0.6, ...p, age: 0, r: c.r, g: c.g, b: c.b, seed: Math.random() });
    },
    update(dt) {
      let n = 0;
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        p.age += dt;
        if (p.age >= p.life) live.splice(i, 1);
      }
      for (const p of live) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vz *= k;
        p.vy = p.vy * k - p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const t = p.age / p.life;
        // 연기·먼지는 커지면서 옅어지고, 물방울(gravity)과 반짝 별은 작아지며 사라진다
        const mist = p.kind === 2 && !p.gravity;
        const shape = Math.min(1, p.age / 0.12) * (mist ? 1.3 : Math.sqrt(Math.max(0, 1 - t * t * t)));
        const fade = p.alpha * (mist ? 1 - t * t * (3 - 2 * t) : 1);
        center.setXYZ(n, p.x, p.y, p.z);
        color.setXYZW(n, p.r, p.g, p.b, 1);
        misc.setXYZW(n, (p.size + p.grow * p.age) * shape, p.seed, fade, p.kind);
        n++;
      }
      geometry.instanceCount = n;
      if (n || mesh.userData.dirty) {
        center.needsUpdate = true;
        color.needsUpdate = true;
        misc.needsUpdate = true;
      }
      mesh.userData.dirty = n > 0;
      mesh.visible = n > 0;
    },
    clear() {
      live.length = 0;
    },
  };
}

// ── 바람에 흔들리는 재질(밀, 풀 포기) ───────────────────────────
export function makeSwayMaterial(shared, bend = 0.1) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uSway = shared.uSway;
    shader.uniforms.uBend = { value: bend };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uSway, uBend;').replace(
      '#include <project_vertex>',
      /* glsl */ `vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      {
        float ph = mvPosition.x * 0.33 + mvPosition.z * 0.26;
        float k = transformed.y * transformed.y * uBend * uSway;
        mvPosition.x += (sin(uTime * 1.5 + ph) + 0.4 * sin(uTime * 2.6 + ph * 1.9)) * k;
        mvPosition.z += cos(uTime * 1.2 + ph * 0.8) * k * 0.5;
      }
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`,
    );
    // 잎은 얇은 한 장이라 앞뒤가 없다. 뒷면이라고 법선을 뒤집으면 포기의 절반이 검게 보인다
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  material.customProgramCacheKey = () => `sway2-${bend}`;
  return shared.modal ? addHighPatch(material, shared, 'sway-hi', (shader) => patchSway(shader, shared)) : material;
}

// 고화질에서만: 돌풍 띠가 밀밭과 풀밭을 쓸고 지나간다(휘는 쪽 끝이 밝아져 물결처럼 보인다). 구름 그림자도 지나간다
// 돌풍 밝기와 구름 그림자는 꼭짓점마다 한 번만 센다(풀잎 한 장이 몇 cm라 점마다 세는 것과 같고, 풀이 화면을 덮을 때 덜 무겁다)
// 해를 마주 볼 때는 얇은 잎 끝으로 햇빛이 비쳐 노랗게 빛난다(그늘에 든 풀은 그대로). 주인공이 지나가면 발 둘레의 풀이 바깥으로 눕는다
function patchSway(shader, shared) {
  shader.uniforms.uSunDir = shared.uSunDir;
  shader.uniforms.uFoot = shared.uFoot;
  shader.vertexShader = shader.vertexShader
    .replace('uniform float uTime, uSway, uBend;', `uniform float uTime, uSway, uBend;\nuniform vec3 uSunDir, uFoot[2];\nvarying float vSwayShade, vSwayLit;\n${CLOUD_GLSL}`)
    .replace(
      'mvPosition = modelViewMatrix * mvPosition;',
      `{
        vec2 gw = (modelMatrix * mvPosition).xz;
        float gust = windGust(gw, uTime);
        float k2 = transformed.y * transformed.y * uBend * uSway;
        mvPosition.x += gust * k2 * 1.5 * 0.87;
        mvPosition.z += gust * k2 * 1.5 * 0.48;
        for (int i = 0; i < 2; i++) {
          vec2 d = gw - uFoot[i].xy;
          float near = length(d);
          if (near > 0.85) continue;
          float press = (1.0 - smoothstep(0.15, 0.85, near)) * clamp(transformed.y * 3.5, 0.0, 1.0) * uFoot[i].z;
          mvPosition.xz += d / max(near, 0.05) * press * 0.24;
          mvPosition.y -= press * transformed.y * 0.55;
        }
        float toSun = max(dot(normalize(gw - cameraPosition.xz), normalize(uSunDir.xz)), 0.0);
        float tip = clamp(transformed.y * 2.2, 0.0, 1.0);
        vSwayLit = toSun * toSun * tip * tip;
        vSwayShade = (1.0 + 0.2 * gust * clamp(transformed.y * 2.0, 0.0, 1.0)) * cloudShade(gw, uTime);
      }
      mvPosition = modelViewMatrix * mvPosition;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vSwayShade, vSwayLit;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 1.0 + vSwayLit * vec3(1.7, 1.4, 0.45);')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vSwayShade;');
}

// 가늘고 휜 잎 한 장(뿌리에서 끝으로). 법선은 위를 보게 해서 땅처럼 빛을 받는다.
function bladeGeo(len, width, lean, ry, segments = 2) {
  const pos = [];
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push([lean * t * t * len, len * (t - 0.18 * t * t), width * (1 - t * 0.85)]);
  }
  for (let i = 0; i < segments; i++) {
    const [x0, y0, w0] = pts[i];
    const [x1, y1, w1] = pts[i + 1];
    if (i === segments - 1) pos.push(x0, y0, -w0, x0, y0, w0, x1, y1, 0);
    else pos.push(x0, y0, -w0, x0, y0, w0, x1, y1, w1, x0, y0, -w0, x1, y1, w1, x1, y1, -w1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const n = new Float32Array(pos.length);
  for (let i = 0; i < n.length; i += 3) {
    n[i] = 0.25;
    n[i + 1] = 0.95;
    n[i + 2] = 0;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.rotateY(ry);
  return g;
}

// 밀 한 포기. 고화질은 알이 세 마디로 불룩한 통통한 이삭(세모 약 50개), 가벼운 화면은 마디 하나(약 25개)
function wheatGeometry(light = false) {
  const parts = [];
  const stalk = new THREE.CylinderGeometry(0.017, 0.03, 0.84, 3, 1, true);
  parts.push(paint(at(stalk, 0, 0.42, 0), '#B8A244', { top: PAL.wheat[1], shade: 0.2 }));
  const ear = light
    ? lathe([[0.001, 0], [0.085, 0.1], [0.075, 0.3], [0.001, 0.47]], 4)
    : lathe([[0.001, 0], [0.084, 0.06], [0.06, 0.13], [0.098, 0.2], [0.07, 0.3], [0.001, 0.47]], 4);
  parts.push(paint(at(ear, 0.03, 0.8, 0, { rz: -0.2 }), PAL.wheat[1], { top: PAL.wheat[2], shade: 0.12, jitter: 0.05, seed: 4 }));
  if (!light) parts.push(paint(at(new THREE.ConeGeometry(0.014, 0.2, 3, 1, true), 0.135, 1.33, 0, { rz: -0.25 }), PAL.wheat[2], { shade: 0 }));
  parts.push(paint(bladeGeo(0.62, 0.034, 0.55, 0.6, light ? 1 : 2), '#A9A040', { top: PAL.wheat[0], shade: 0.3 }));
  if (!light) parts.push(paint(bladeGeo(0.5, 0.032, 0.6, 3.6), '#A9A040', { top: PAL.wheat[0], shade: 0.3 }));
  return merge(parts);
}

// 기후마다 다른 풀빛(밑동, 잎끝), 포기 수(n)와 크기(k). 따뜻한 곳은 처음 값 그대로다.
const TUFT = {
  mild: { base: '#8F9E50', tips: ['#AAB65E', '#A1B059', '#B3BC64', '#9DAC57'], n: 1, k: 1 },
  hot: { base: '#74984C', tips: ['#98BC62', '#8EB45C', '#A4C66C', '#86AC56'], n: 1, k: 1.2 },
  dry: { base: '#B8A565', tips: ['#D8C88A', '#CDBB7A', '#E0D296', '#C4B06E'], n: 0.7, k: 1 },
  cold: { base: '#A9B49C', tips: ['#E3EAEC', '#D5DEDF', '#EEF3F5', '#C9D4D2'], n: 0.4, k: 0.9 },
};

// 풀 한 포기: 짧고 가는 잎 여덟 장(긴 잎 다섯은 끝이 휘고, 짧은 잎 셋이 사이를 메운다). 밑동은 땅 풀빛, 끝은 조금만 밝게
function tuftGeometry({ base, tips } = TUFT.mild) {
  const parts = [];
  for (let i = 0; i < 8; i++) {
    const long = i < 5;
    const len = long ? 0.17 + (i % 3) * 0.045 : 0.1 + (i % 2) * 0.03;
    const ry = i * 0.81 + 0.3;
    const g = bladeGeo(len, long ? 0.03 : 0.026, 0.65 + (i % 3) * 0.3, ry, long ? 2 : 1);
    // 한 점에서 솟은 가시처럼 보이지 않게, 기우는 쪽으로 조금씩 벌려 심는다
    const d = 0.02 + 0.022 * (i % 3);
    g.translate(Math.cos(ry) * d, 0, -Math.sin(ry) * d);
    parts.push(paint(g, base, { top: tips[i % 4], shade: 0.03, jitter: 0 }));
  }
  return merge(parts);
}

// 키 큰 풀 한 무리(고화질에서만): 길고 가는 잎 일곱 장과 이삭 둘. 울타리 밑, 집 벽 밑, 나무 밑동에 심는다
// 한 섬에 190포기라서 세모를 아낀다(한 포기 45개): 잎은 두 마디, 이삭은 세 모서리 방추
function tallGrassGeometry({ base, tips } = TUFT.mild) {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const len = 0.34 + (i % 4) * 0.075;
    const ry = i * 0.93 + 0.2;
    const g = bladeGeo(len, 0.034, 0.34 + (i % 3) * 0.2, ry, 2);
    const d = 0.03 + 0.03 * (i % 3);
    g.translate(Math.cos(ry) * d, 0, -Math.sin(ry) * d);
    parts.push(paint(g, base, { top: tips[(i + 1) % 4], shade: 0.05, jitter: 0 }));
  }
  // 이삭: 가는 대 끝에 달린 작은 방추
  for (let i = 0; i < 2; i++) {
    const ry = 1.4 + i * 2.6;
    const lean = 0.1 + i * 0.07;
    const h = 0.62 + i * 0.1;
    parts.push(paint(at(new THREE.CylinderGeometry(0.006, 0.01, h, 3, 1, true), Math.cos(ry) * lean * 0.5, h / 2, -Math.sin(ry) * lean * 0.5, { rz: -lean * Math.cos(ry) * 0.6, rx: -lean * Math.sin(ry) * 0.6 }), tips[1], { shade: 0.1, jitter: 0 }));
    parts.push(paint(at(new THREE.ConeGeometry(0.028, 0.1, 3, 1, true), Math.cos(ry) * lean, h + 0.06, -Math.sin(ry) * lean), '#DCCD90', { top: '#EADFAE', shade: 0.05, jitter: 0 }));
    parts.push(paint(at(new THREE.ConeGeometry(0.028, 0.05, 3, 1, true), Math.cos(ry) * lean, h - 0.015, -Math.sin(ry) * lean, { rx: Math.PI }), '#D3C282', { shade: 0.1, jitter: 0 }));
  }
  return merge(parts);
}

function instanced(geometry, material, list) {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  list.forEach((it, i) => {
    m.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(it.rx ?? 0, it.ry ?? 0, 0)), s.set(it.s, it.sy ?? it.s, it.s));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setScalar(it.tint ?? 1));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  return mesh;
}

// ── 나무 ─────────────────────────────────────────────────────────────
// id: 섬 이름(섬 안 좌표). 산길처럼 섬이 아닌 땅에 심을 때는 높이를 재는 식 (x, z) => y를 넣는다
const groundAt = (id, x, z) => (typeof id === 'function' ? id(x, z) : heightAt(id, x, z));
function brightOf(nx, ny, nz) {
  const sun = nx * SUN.x + ny * SUN.y + nz * SUN.z;
  return 0.8 + 0.26 * Math.max(sun, 0) - 0.2 * Math.max(-sun, 0) - 0.16 * Math.max(-ny, 0) + 0.08 * Math.max(ny, 0);
}

// 속 덩어리: 법선을 공처럼 둥글게 해서 각진 면이 보이지 않게 한다
const softBall = (r) => {
  const g = ball(r, 0);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  if (!n) return g;
  for (let i = 0; i < p.count; i++) {
    const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1;
    n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l);
  }
  return g;
};

// 다른 뭉치 속에 파묻혀 안 보이는 면을 뺀다(가벼운 화면의 둥근 잎 덩어리. 모습은 그대로이고 세모만 준다).
// k: 뭉치 반지름의 몇 배 안쪽이면 묻힌 것인가(모난 공 안에 꼭 들어가는 공의 크기). high: 뭉치의 세로 비율
function unbury(g, lobe, lobes, k, high = 1) {
  const p = g.attributes.position;
  const keep = [];
  for (let i = 0; i < p.count; i += 3) {
    const deep = lobes.some((o) => o !== lobe && [0, 1, 2].every((v) => Math.hypot(p.getX(i + v) - o.x, (p.getY(i + v) - o.y) / high, p.getZ(i + v) - o.z) < o.r * k));
    if (!deep) keep.push(i, i + 1, i + 2);
  }
  if (keep.length === p.count) return g;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap((i) => [...a.array.slice(i * a.itemSize, (i + 1) * a.itemSize)]), a.itemSize));
  return out;
}

// 가벼운 화면에서 송이 대신 쓰는 둥근 잎 덩어리 하나: 가까이 볼 것(light)과 멀리서 볼 모가 적은 것(lightFar). lite면 가까이서도 모가 적은 것을 쓴다
function leafBall(out, lobe, lobes, { high = 1, k = 1.04, lite = false, hex, ...look }) {
  if (!out.light) return;
  const one = (g, deep) => unbury(paint(at(g, lobe.x, lobe.y, lobe.z, { s: [1, high, 1] }), hex, { shade: 0.3, jitter: 0.04, ...look }), lobe, lobes, deep, high);
  const plain = one(softBall(lobe.r * 1.08), 0.84);
  out.light.push(lite ? plain : one(ball(lobe.r * k, 1), 0.93));
  out.lightFar?.push(plain);
}

// 고화질에서 멀리 있는 섬의 잎 속: 큰 송이 사이를 메우고 그림자도 만든다. 큰 송이보다 작아야 각진 면이 겉으로 나오지 않는다
const farHeart = (out, g, { x, y, z, flat = 1 }, leaves, seed) => out.heart?.push(paint(at(g, x, y, z, { s: [1, flat, 1] }), leaves[1], { shade: 0.3, jitter: 0, seed, top: leaves[0] }));

// 잎 색: 해를 받는 쪽은 밝은 잎, 그늘 쪽은 짙은 잎으로 천천히 바뀐다(송이마다 색을 뽑으면 잎 한 장 한 장이 도드라져 배춧잎처럼 보인다). t: 0 그늘 ~ 1 볕
const RAMP = [[3, -0.12], [1, 0.3], [0, 0.72], [2, 1.2]];
function leafTone(leaves, t) {
  let k = 0;
  while (k < 2 && t > RAMP[k + 1][1]) k++;
  const [i, a] = RAMP[k];
  const [j, b] = RAMP[k + 1];
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  const p = rgb(leaves[i] ?? leaves[1]);
  const q = rgb(leaves[j] ?? leaves[1]);
  return { r: p.r + (q.r - p.r) * u, g: p.g + (q.g - p.g) * u, b: p.b + (q.b - p.b) * u };
}
// lobe.flat: 뭉치의 납작한 정도(소나무의 잎 판은 0.42). lobe.snow: 윗면에 눈이 얹혔는가
function fillLobe(out, lobe, lobes, centre, leaves, puff, rand, baseY, topY) {
  const { flat: low = 0.92 } = lobe;
  const heart = low < 0.7 ? 0.42 : 0.66; // 속 송이의 크기(납작한 판에서는 위아래로 삐져나오지 않게 작게)
  // 가운데에 크고 조금 짙은 송이 셋(틈으로 뒤가 비치지 않게, 깊이가 생기게). 그 나무 잎 색의 짙은 쪽으로 두 단계쯤만 어둡다: 더 어두우면 틈이 검은 구멍이나 기린 무늬로 보인다
  const dim = leafTone(leaves, 0.32);
  for (let k = 0; k < 3; k++) {
    const a = rand() * 6.28;
    const rr = lobe.r * (low < 0.7 ? 0.5 : 0.3);
    const px = lobe.x + Math.cos(a) * rr;
    const py = lobe.y + (rand() - 0.4) * rr * low;
    const pz = lobe.z + Math.sin(a) * rr;
    const sd = rand();
    out.puffs.add(px, py, pz, lobe.r * heart, dim, 0.8, 0.02, 0, sd, 0.95);
    if (k === 0) out.far.add(lobe.x, lobe.y, lobe.z, lobe.r * 0.78, dim, 0.76, 0.02, 0, sd, 0.95);
  }
  // 뭉치 겉에 위에서 아래로 고르게 돌려 심는다(아무 데나 뿌리면 빈틈이 숭숭 뚫려 속의 그늘이 검은 구멍으로 보인다). 맨 밑은 가지가 드러나게 비운다
  const count = Math.round(4 + 5.8 * (lobe.r / puff) ** 2);
  const turn = rand() * 6.28;
  // 뭉치 가운데에서 각 a, 높이 dy(1 꼭대기 ~ -1 밑) 쪽으로 rr 떨어진 송이의 자리와 빛을 받는 방향(n). 다른 뭉치 속(반지름의 deep배 안쪽)이면 null.
  // 방향은 나무 가운데에서 바깥으로. 뭉치 가운데에서 바깥으로도 조금 섞어 뭉치마다 볕과 그늘이 있게 한다
  const spot = (a, dy, rr, deep) => {
    const flat = Math.sqrt(1 - dy * dy);
    const [dx, dz] = [Math.cos(a) * flat, Math.sin(a) * flat];
    const [x, y, z] = [lobe.x + dx * rr, lobe.y + dy * rr * low, lobe.z + dz * rr];
    if (lobes.some((o) => o !== lobe && Math.hypot(x - o.x, y - o.y, z - o.z) < o.r * deep)) return null;
    const [cx, cy, cz] = [x - centre[0], y - centre[1], z - centre[2]];
    const len = Math.hypot(cx, cy, cz) || 1;
    return { x, y, z, nx: (cx / len) * 0.72 + dx * 0.28, ny: (cy / len) * 0.72 + dy * 0.28, nz: (cz / len) * 0.72 + dz * 0.28 };
  };
  const glow = ({ nx, ny, nz }) => 0.46 + 0.4 * (nx * SUN.x + ny * SUN.y + nz * SUN.z) + 0.16 * ny;
  const swayAt = (y) => 0.02 + 0.07 * Math.max(0, (y - baseY) / Math.max(1, topY - baseY));
  for (let k = 0; k < count; k++) {
    const a = turn + k * 2.39996 + (rand() - 0.5) * 0.8;
    const dy = clampTo(1 - (1.62 * (k + rand())) / count, -0.62, 1);
    const rr = lobe.r * (0.82 + rand() * 0.2);
    const p = spot(a, dy, rr, 0.78);
    if (!p) continue;
    const hex = lobe.snow && dy > 0.46 + 0.02 * (k % 9) ? SNOW : leafTone(leaves, glow(p) + (rand() - 0.5) * 0.18);
    const size = puff * (0.82 + rand() * 0.4);
    const bright = brightOf(p.nx, p.ny, p.nz) - 0.07 * (1.02 - rr / lobe.r) / 0.2;
    const sd = rand();
    out.puffs.add(p.x, p.y, p.z, size, hex, bright, swayAt(p.y), 0, sd, 0.965 + rand() * 0.07);
  }
  // 멀리서 볼 모습: 뭉치마다 큰 송이 몇 개를 고르게(가까운 송이를 골라 키우면 빈틈으로 속이 드러난다)
  const few = lobe.r > 0.8 ? 11 : 7;
  for (let k = 0; k < few; k++) {
    const dy = 1 - (1.55 * (k + 0.4)) / few;
    const p = spot(turn + k * 2.39996, dy, lobe.r * 0.7, 0.6);
    if (p) out.far.add(p.x, p.y, p.z, lobe.r * (low < 0.7 ? 0.42 : 0.52), lobe.snow && dy > 0.5 ? SNOW : leafTone(leaves, glow(p) + (k % 3) * 0.06 - 0.06), brightOf(p.nx, p.ny, p.nz), swayAt(p.y), 0, (k * 0.37) % 1, 1);
  }
}

export function addRoundTree(out, id, x, z, { s = 1, leaves = PAL.leaf, seed = 1, puff = 0.26, flat = 1, spread = 0.62, lobesN = 0, wood = PAL.wood[3], lite = false, trunk = 1, fruit = null } = {}) {
  const rand = rngOf(seed);
  const y0 = groundAt(id, x, z);
  const trunkH = (2.0 + rand() * 0.8) * s * trunk;
  const crownR = (1.95 + rand() * 0.45) * s;
  const leanX = (rand() - 0.5) * 0.22;
  const leanZ = (rand() - 0.5) * 0.22;
  const tx = x + leanX * trunkH;
  const tz = z + leanZ * trunkH;
  out.solid.push(paint(at(new THREE.CylinderGeometry(0.2 * s, 0.36 * s, trunkH + 0.5, 7, 1, true), (x + tx) / 2, y0 + trunkH / 2 - 0.05, (z + tz) / 2, { rz: -leanX, rx: leanZ }), wood, { shade: 0.3, jitter: 0.04, seed }));
  const cy = y0 + trunkH + crownR * 0.5 * flat;
  const lobes = [{ x: tx + (rand() - 0.5) * 0.4 * s, y: cy + crownR * 0.48 * flat, z: tz + (rand() - 0.5) * 0.4 * s, r: crownR * (0.54 + rand() * 0.08) }];
  const n = lobesN || 6 + Math.floor(rand() * 3);
  for (let i = 0; i < n - 1; i++) {
    const a = (i / (n - 1)) * Math.PI * 2 + rand() * 0.5;
    const up = -0.18 + rand() * 0.42;
    const rr = crownR * spread * (0.9 + rand() * 0.25);
    lobes.push({ x: tx + Math.cos(a) * rr, y: cy + up * crownR * flat, z: tz + Math.sin(a) * rr, r: crownR * (0.44 + rand() * 0.14) });
  }
  // 굵은 가지 셋: 줄기 끝에서 잎 뭉치 속으로. 끝으로 갈수록 가늘다(끝까지 굵으면 잎 사이로 검은 가지가 드문드문 비친다)
  for (let i = 1; i < Math.min(4, lobes.length); i++) {
    const L = lobes[i * 2 - 1] ?? lobes[i];
    const bx = (tx + L.x) / 2;
    const by = (y0 + trunkH + L.y) / 2 - 0.1;
    const bz = (tz + L.z) / 2;
    const len = Math.hypot(L.x - tx, L.y - y0 - trunkH, L.z - tz);
    const yaw = Math.atan2(L.x - tx, L.z - tz);
    const pitch = Math.acos(Math.min(1, Math.max(-1, (L.y - y0 - trunkH) / Math.max(0.01, len))));
    const g = new THREE.CylinderGeometry(0.02 * s, 0.15 * s, len, 5, 1, true);
    g.rotateX(pitch);
    g.rotateY(yaw);
    out.solid.push(paint(at(g, bx, by, bz), wood, { shade: 0.2, seed: seed + i }));
  }
  const centre = [tx, cy - crownR * 0.25, tz];
  const topY = cy + crownR;
  for (const L of lobes) {
    out.shade?.push(at(ball(L.r * 0.84, 0), L.x, L.y, L.z, { ry: rand() * 3 }));
    farHeart(out, ball(L.r * 0.64, 0), L, leaves, seed);
    leafBall(out, L, lobes, { lite, hex: leaves[0], top: leaves[2], seed });
    fillLobe(out, L, lobes, centre, leaves, puff * s ** 0.5, rand, y0 + trunkH, topY);
  }
  if (fruit) hangFruit(out, lobes, centre, fruit, seed);
  out.tall.push({ x, z, r: 0.55 * s, top: topY });
}
// 열매를 뭉치 겉에 고르게 매단다. 한 알이 송이 한 장(세모 둘)이라 많이 달아도 가볍고, 가벼운 화면과 먼 섬에서도 그대로 보인다
function hangFruit(out, lobes, centre, fruit, seed) {
  const rand = rngOf(seed + 9000); // 나무 모양을 정하는 주사위와 따로 굴린다
  for (const L of lobes) {
    const n = 10;
    const turn = rand() * 6.28;
    for (let k = 0; k < n; k++) {
      const dy = 0.82 - (1.4 * (k + rand())) / n;
      const flat = Math.sqrt(1 - dy * dy);
      const a = turn + k * 2.39996;
      const rr = L.r + 0.13;
      const [x, y, z] = [L.x + Math.cos(a) * flat * rr, L.y + dy * rr * 0.92, L.z + Math.sin(a) * flat * rr];
      if (lobes.some((o) => o !== L && Math.hypot(x - o.x, y - o.y, z - o.z) < o.r * 1.02)) continue;
      const len = Math.hypot(x - centre[0], y - centre[1], z - centre[2]) || 1;
      out.small.add(x, y, z, 0.125 + rand() * 0.03, fruit[k % fruit.length], brightOf((x - centre[0]) / len, (y - centre[1]) / len, (z - centre[2]) / len) + 0.08, 0.05, 0.75, rand(), 0.96 + rand() * 0.08);
    }
  }
}
// 과일나무: 키가 낮고 둥근 짙은 초록 나무에 귤이 다닥다닥. 추운 곳에서는 사과나무가 된다
const FRUIT_LEAF = { mild: ['#4F9140', '#3E7C39', '#70B14F', '#2D6132'], dry: ['#8C9A4E', '#7A8A46', '#A5B062', '#66763C'], cold: ['#6E9A72', '#557F5E', '#D3DEE6', '#41664B'] };
const MANDARIN = ['#F7901E', '#FFA436', '#EF7D14'];
const APPLE = ['#D8402F', '#E4553F', '#C23428'];
const LEMON = ['#FFD83D', '#F6C92B', '#FFE468'];
export function addFruitTree(out, id, x, z, { s = 0.58, seed = 1, climate = 'hot', fruit = MANDARIN } = {}) {
  addRoundTree(out, id, x, z, { s, seed, leaves: FRUIT_LEAF[climate] ?? FRUIT_LEAF.mild, trunk: 0.4, flat: 0.92, fruit: climate === 'cold' ? APPLE : fruit });
}
// 하나 더 지은 귤밭의 나무들. spots: 섬 안 좌표
export function plantGrove(id, spots, climate) {
  const out = newBin();
  spots.forEach(([x, z], i) => addFruitTree(out, id, x, z, { s: 0.5 + (i % 3) * 0.05, seed: 480 + i, climate }));
  return out;
}
// 마을 만들기에서 지은 공원의 나무들
export function plantPark(id, spots) {
  const out = newBin();
  spots.forEach(([x, z], i) => addRoundTree(out, id, x, z, { s: 0.62, seed: 470 + i, leaves: i ? PAL.blossom : PAL.leaf }));
  return out;
}
// 검은 돌담: 구멍 숭숭한 현무암을 두세 켜로 쌓는다
function addStoneWall(out, id, [x1, z1, x2, z2], seed) {
  const rand = rngOf(seed);
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  for (let row = 0; row < 3; row++) {
    for (let d = row * 0.17; d < len - 0.1; ) {
      const w = 0.42 + rand() * 0.34;
      const t = Math.min(len, d + w / 2) / len;
      const [x, z] = [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
      const stone = mossRock(0.25, seed * 9 + row * 40 + Math.round(d * 7), { detail: 1, climate: 'basalt', cover: row === 2 ? 1 : 0 });
      if (row < 2 || rand() < 0.8) out.solid.push(at(stone, x, groundAt(id, x, z) - 0.04 + row * 0.24, z, { s: [w * 1.95, 1.1, 1.3 - row * 0.2], ry: ry + (rand() - 0.5) * 0.24 }));
      d += w;
    }
  }
}

const SNOW = '#E3EAF1'; // 눈: 햇빛을 받으면 하얗게 뜨므로 조금 가라앉힌 푸른 흰색

// 바늘잎나무 모양 셋: 높고 가는 것, 통통한 것, 어린 것. [층 수, 너비, 키, 맨 줄기가 드러나는 키의 비율]
const SHAPES = { tall: [7, 0.78, 1, 0.12], plump: [6, 1, 0.92, 0.1], young: [5, 0.86, 0.7, 0.07] };
const SHAPE_OF = ['tall', 'plump', 'young', 'plump', 'tall'];
// 솜송이 바늘잎나무: 우산처럼 처진 층을 쌓고(송이는 윗면에만), 층마다 밑에 어두운 송이 고리를 둘러 층 사이에 그늘을 만든다. 꼭대기에는 뾰족한 송이.
// r: 맨 아래층 송이들의 반지름, h: 키, grain: 송이 크기 ÷ r(작거나 먼 나무는 크게 해서 송이 수를 줄인다). snow: 층 윗면에만 눈이 얹힌다
export function addConifer(out, id, x, z, { s = 1, r = 1.9 * s, h = 6.9 * s, seed = 1, leaves = ['#3F8A4A', '#33793F', '#57A25A', '#2B6836'], snow = false, shape = SHAPE_OF[seed % 5], grain = 0.17, less = 0 } = {}) {
  const rand = rngOf(seed);
  const y0 = groundAt(id, x, z);
  const [layers, wide, high, bare] = SHAPES[shape];
  const L = layers - less;
  const [R, H] = [r * wide, h * high];
  // 나무마다 잎 빛깔이 조금씩 다르다
  const cast = [0.93 + rand() * 0.16, 0.96 + rand() * 0.08, 0.9 + rand() * 0.18];
  const tone = leaves.map((hex) => ((c) => ({ r: c.r * cast[0], g: c.g * cast[1], b: c.b * cast[2] }))(rgb(hex)));
  const step = (H * (0.95 - bare)) / L;
  const foot = y0 + H * bare;
  out.solid.push(paint(at(new THREE.CylinderGeometry(0.026 * h, 0.045 * h, H * bare + step + 0.13 * h, 6, 1, true), x, foot + (step - H * bare - 0.13 * h) / 2, z), PAL.wood[3], { shade: 0.3, jitter: 0, seed }));
  out.shade?.push(at(cone(R * 0.86, H * 0.86, 7), x, foot + H * 0.4, z));
  farHeart(out, cone(R * 0.62, H * 0.8, 6), { x, y: foot + H * 0.38, z }, leaves, seed);
  for (let i = 0; i < L; i++) {
    const up = i / L;
    const lr = R * (1 - 0.86 * up);
    const ly = foot + step * i;
    const size = grain * r * (1 - 0.32 * up);
    const sway = 0.015 + 0.05 * up;
    for (const [list, seg] of [[out.light, 9], [out.lightFar, 6]]) list?.push(paint(at(cone(lr * 1.02 + size * 0.5, step * 1.75, seg), x, ly + step * 0.55, z), leaves[0], { shade: 0.35, jitter: 0.03, seed, top: snow ? '#F4F8FC' : leaves[2] }));
    // 층 사이 그늘: 가운데의 어두운 송이와 밑의 어두운 고리(우산 안쪽에 숨어 밑에서만 보인다)
    out.puffs.add(x, ly + step * 0.1, z, lr * 0.6, tone[3], 0.58, sway, 0, rand(), 0.9);
    const ring = Math.max(4, Math.round((2.6 * lr) / size));
    for (let k = 0; k < ring; k++) {
      const a = ((k + rand() * 0.6) / ring) * Math.PI * 2;
      const sd = rand();
      out.puffs.add(x + Math.cos(a) * lr * 0.66, ly - step * 0.14, z + Math.sin(a) * lr * 0.66, size * 1.15, tone[3], 0.58, sway, 0, sd, 0.94);
    }
    // 멀리서 볼 모습: 층마다 큰 송이 몇 개를 가지런히(가까운 송이를 골라 키우면 너덜너덜해 보인다)
    out.far.add(x, ly + step * 0.05, z, lr * 0.62, tone[3], 0.62, sway, 0, 0.3, 0.95);
    const wedge = i < L - 2 ? 5 : 3;
    for (let k = 0; k < wedge; k++) {
      const a = ((k + (i % 2) * 0.5) / wedge) * Math.PI * 2 + seed;
      const [nx, nz] = [Math.cos(a), Math.sin(a)];
      const white = snow && k % 2 === 0;
      out.far.add(x + nx * lr * 0.5, ly + step * 0.24, z + nz * lr * 0.5, lr * 0.46 + step * 0.12, white ? SNOW : leafTone(tone, 0.66 + 0.4 * (nx * 0.7 * SUN.x + 0.6 * SUN.y + nz * 0.7 * SUN.z)), brightOf(nx * 0.75, 0.62, nz * 0.75) + 0.04, sway, 0, 0.1 + k * 0.17);
    }
    // 층 윗면: 가운데에서 바깥으로 고르게 돌려 심고, 끝으로 갈수록 처진다. 둘레는 가지 끝처럼 들쭉날쭉하다
    const count = Math.round(5 + 1.2 * (lr / size) ** 2);
    const hid = i < L - 1 ? 0.14 : 0; // 위층에 가려 안 보이는 가운데는 비운다
    const turn = rand() * 6.28;
    for (let k = 0; k < count; k++) {
      const a = turn + k * 2.39996 + (rand() - 0.5) * 0.7;
      const q = Math.sqrt(hid + ((1 - hid) * (k + 0.3 + rand() * 0.6)) / count);
      const pr = lr * q * (0.96 + 0.1 * Math.sin(a * 5 + seed) * q + (rand() - 0.5) * 0.1);
      const py = ly + step * (1.02 * (1 - q) - 0.4 * q * q) + (rand() - 0.5) * size * 0.3;
      const [nx, ny, nz] = [Math.cos(a) * (0.3 + 0.6 * q), 0.82 - 0.46 * q, Math.sin(a) * (0.3 + 0.6 * q)];
      const white = snow && q < 0.74 + ((k * 7 + i * 3) % 10) * 0.016;
      // 가지 끝은 밝은 새잎, 위층 밑으로 들어갈수록 짙은 그늘: 층이 층으로 보이게 하는 것은 이 차이다
      const deep = i < L - 1 ? 1 - q : (1 - q) * 0.3;
      const hex = white ? SNOW : leafTone(tone, Math.max(0.12, 0.62 + 0.34 * (nx * SUN.x + ny * SUN.y + nz * SUN.z) - 0.95 * deep + (rand() - 0.5) * 0.16));
      const bright = brightOf(nx, ny, nz) + 0.06 - 0.36 * deep + (white ? 0.1 : 0);
      const sd = rand();
      const big = size * (0.84 + rand() * 0.34);
      const tint = 0.965 + rand() * 0.07;
      out.puffs.add(x + Math.cos(a) * pr, py, z + Math.sin(a) * pr, big, hex, bright, sway, 0, sd, tint);
    }
  }
  // 꼭대기: 위로 갈수록 작아지는 송이 셋이 겹쳐 뾰족하다
  for (let k = 0; k < 3; k++) {
    const size = grain * r * (0.66 - 0.17 * k);
    const py = y0 + H * 0.94 + grain * r * 0.5 * k;
    out.puffs.add(x, py, z, size, snow && k ? SNOW : leafTone(tone, 0.7 + k * 0.12), 0.98, 0.07, 0, rand());
    if (k === 1) out.far.add(x, py - size * 0.4, z, size * 1.7, snow ? SNOW : leafTone(tone, 0.8), 0.98, 0.07, 0, 0.5);
  }
  out.tall?.push({ x, z, r: 0.5 * s, top: y0 + H + 0.1 * s });
}
// 바닷가 소나무: 바닷바람에 굽은 붉은 줄기와, 가지 끝마다 구름처럼 납작하게 얹힌 잎 판. bend: 줄기가 기우는 쪽(각)
export function addShorePine(out, id, x, z, { s = 1, seed = 1, bend = 0, leaves = ['#4A8A4C', '#3A7742', '#6BA457', '#2A5F3A'] } = {}) {
  const rand = rngOf(seed);
  const y0 = groundAt(id, x, z);
  const H = (3.5 + rand() * 0.5) * s;
  const lean = (1.0 + rand() * 0.5) * s;
  const wave = (rand() < 0.5 ? -1 : 1) * 0.22 * s;
  // 줄기의 t 자리(0 밑동 ~ 1 끝): 기울면서 한 번 되굽는다
  const spot = (t) => {
    const side = Math.sin(t * Math.PI * 1.5) * wave;
    const out2 = lean * Math.max(0, t) ** 1.3;
    return [x + Math.cos(bend) * out2 - Math.sin(bend) * side, y0 + H * t, z + Math.sin(bend) * out2 + Math.cos(bend) * side];
  };
  const limb = (a, b, r0, r1, seg = 6) => {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(dx, dy, dz);
    const g = new THREE.CylinderGeometry(r1, r0, len * 1.06, seg, 1, true);
    g.rotateX(Math.acos(clampTo(dy / len, -1, 1)));
    g.rotateY(Math.atan2(dx, dz));
    out.solid.push(paint(at(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), '#8A5B42', { shade: 0.26, jitter: 0.03, seed: seed + Math.round(r0 * 100) }));
  };
  const cut = [-0.06, 0.2, 0.42, 0.64, 0.82, 1];
  for (let i = 0; i < 5; i++) limb(spot(cut[i]), spot(cut[i + 1]), (0.25 - i * 0.032) * s, (0.25 - (i + 1) * 0.032) * s);
  const top = spot(1);
  const pads = [{ x: top[0], y: top[1] + 0.16 * s, z: top[2], r: (1.16 + rand() * 0.14) * s, flat: 0.44 }];
  for (let i = 0; i < 4; i++) {
    const from = spot(0.6 + i * 0.1);
    const a = bend + (i % 2 ? 1 : -1) * (1.1 + rand() * 0.9) + (i > 1 ? 0.5 : 0);
    const far = (1.35 - i * 0.12 + rand() * 0.25) * s;
    const tip = [from[0] + Math.cos(a) * far, from[1] + (0.24 + rand() * 0.16) * s, from[2] + Math.sin(a) * far];
    limb(from, tip, 0.095 * s, 0.05 * s, 5);
    pads.push({ x: tip[0], y: tip[1] + 0.12 * s, z: tip[2], r: (0.72 + rand() * 0.2) * s, flat: 0.46 });
  }
  const centre = [x + Math.cos(bend) * lean * 0.6, y0 + H * 0.62, z + Math.sin(bend) * lean * 0.6];
  for (const L of pads) {
    out.shade?.push(at(ball(L.r * 0.9, 0), L.x, L.y, L.z, { s: [1, L.flat, 1] }));
    farHeart(out, ball(L.r * 0.72, 0), L, leaves, seed);
    leafBall(out, L, pads, { high: L.flat, lite: true, hex: leaves[0], top: leaves[2], seed });
    fillLobe(out, L, pads, centre, leaves, 0.2 * s ** 0.5, rand, y0 + 1, top[1] + 1);
  }
  out.tall?.push({ x: centre[0], z: centre[2], r: 0.5 * s, top: top[1] + 0.8 * s });
}

// sink: 가벼운 화면의 둥근 덩어리를 땅에 이만큼 묻는다(공이 얹힌 것처럼 보이지 않게)
export function addBush(out, id, x, z, { s = 1, leaves = PAL.leaf, seed = 1, snow = false, lite = false, sink = 0 } = {}) {
  const rand = rngOf(seed);
  const y0 = groundAt(id, x, z);
  const n = 1 + Math.floor(rand() * 2.4);
  const lobes = [];
  for (let i = 0; i < n; i++) lobes.push({ x: x + (i ? (rand() - 0.5) * 1.1 * s : 0), y: y0 + (0.32 + rand() * 0.14) * s, z: z + (i ? (rand() - 0.5) * 1.1 * s : 0), r: (0.5 + rand() * 0.22) * s * (i ? 0.8 : 1), snow });
  const low = lobes.map((L) => ({ ...L, y: L.y - sink * s }));
  for (const [i, L] of lobes.entries()) {
    out.shade?.push(at(ball(L.r * 0.86, 0), L.x, L.y, L.z, { s: [1, 0.85, 1] }));
    farHeart(out, ball(L.r * 0.66, 0), L, leaves, seed);
    leafBall(out, low[i], low, { high: 0.85, k: 1.05, lite, hex: leaves[0], top: snow ? '#F4F8FC' : leaves[2], seed });
    fillLobe(out, L, lobes, [x, y0 - 0.2, z], leaves, 0.18 * s, rand, y0 - 2, y0 + 1.5);
    if (snow) out.far.add(L.x, L.y + L.r * 0.7, L.z, L.r * 0.7, SNOW, 1.06, 0.02, 0, 0.5);
  }
}

// ── 기후마다 다른 나무: 야자수와 선인장은 솜송이가 아니라 매끈한 잎과 골 있는 기둥으로 만든다 ─────
// 얇은 잎을 앞뒤 두 겹으로(재질이 한쪽 면만 그린다). 아랫면은 더 어둡게 칠한다.
function twoSided(pos, topHex, tipHex, underHex, seed) {
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  top.computeVertexNormals();
  const flip = [];
  for (let i = 0; i < pos.length; i += 9) flip.push(pos[i], pos[i + 1], pos[i + 2], pos[i + 6], pos[i + 7], pos[i + 8], pos[i + 3], pos[i + 4], pos[i + 5]);
  const under = new THREE.BufferGeometry();
  under.setAttribute('position', new THREE.Float32BufferAttribute(flip, 3));
  under.computeVertexNormals();
  return [paint(top, topHex, { top: tipHex, shade: 0.18, jitter: 0.03, seed }), paint(under, underHex, { shade: 0.12, jitter: 0.02, seed })];
}

// 깃털 모양 잎 한 장: 밑동(원점)에서 +x로 솟았다가 처진다. 잎 조각은 가운데 줄기에서 양옆 아래로 뻗는 세모들
function frondPos(len, width, droop, n = 9) {
  const rib = (t) => [len * t * (1 - 0.12 * t), len * (0.3 * t - droop * t * t), 0];
  const pos = [];
  for (let j = 0; j < n; j++) {
    const a = rib(j / n);
    const b = rib((j + 1) / n);
    const tm = Math.min(1, (j + 1) / n);
    const m = rib(tm);
    const w = width * Math.sin(Math.PI * (0.1 + 0.86 * tm)) ** 0.8;
    for (const side of [-1, 1]) {
      const c = [m[0] + w * 0.12, m[1] - w * 0.42, side * w];
      if (side > 0) pos.push(...a, ...c, ...b);
      else pos.push(...a, ...b, ...c);
    }
  }
  return pos;
}

export function addPalm(out, id, x, z, { s = 1, seed = 1, leaves = ['#5FA84A', '#4A9240', '#8AC862', '#356F33'] } = {}) {
  const rand = rngOf(seed);
  const y0 = heightAt(id, x, z);
  const H = (4.2 + rand() * 1.3) * s;
  const bend = rand() * 6.28;
  const lean = (0.5 + rand() * 0.8) * s; // 꼭대기가 옆으로 벗어난 거리
  const px = (t) => x + Math.cos(bend) * lean * t * t;
  const pz = (t) => z + Math.sin(bend) * lean * t * t;
  // 줄기: 위가 조금 벌어진 마디를 휘어 쌓는다(마디마다 고리 무늬가 생긴다)
  const rings = 8;
  for (let i = 0; i < rings; i++) {
    const t0 = i / rings;
    const t1 = (i + 1) / rings;
    const r = (0.28 - 0.11 * t0) * s * (i === 0 ? 1.22 : 1);
    const h = H / rings;
    const g = new THREE.CylinderGeometry(r * 1.08, r * 0.9, h * 1.06, 8, 1); // 위에서 보아도 속이 비어 보이지 않게 막는다
    out.solid.push(paint(at(g, (px(t0) + px(t1)) / 2, y0 + h * (i + 0.5) - 0.06, (pz(t0) + pz(t1)) / 2, { rz: -Math.atan2(px(t1) - px(t0), h), rx: Math.atan2(pz(t1) - pz(t0), h), ry: i }), i % 2 ? '#8E7557' : '#9C8364', { shade: 0.34, jitter: 0.03, seed: seed + i }));
  }
  const tx = px(1);
  const tz = pz(1);
  const ty = y0 + H;
  out.solid.push(paint(at(ball(0.3 * s, 1), tx, ty - 0.05, tz), leaves[3], { shade: 0.2, seed }));
  // 잎: 위로 솟은 것과 아래로 처진 것을 번갈아
  const n = 10 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const low = i % 2 === 1;
    const yaw = (i / n) * Math.PI * 2 + rand() * 0.4;
    const len = (2.45 + rand() * 0.7) * s * (low ? 1 : 0.86);
    const [top, under] = twoSided(frondPos(len, 0.6 * s, low ? 0.74 : 0.52, 12), leaves[i % 2], leaves[2], leaves[3], seed + i);
    const where = { ry: yaw, rz: low ? -0.12 + rand() * 0.2 : 0.4 + rand() * 0.3 };
    out.solid.push(at(top, tx, ty + 0.08, tz, where), at(under, tx, ty + 0.08, tz, where));
  }
  for (let i = 0; i < 3; i++) {
    const a = bend + i * 2.1 + rand();
    out.solid.push(paint(at(ball(0.17 * s, 1), tx + Math.cos(a) * 0.24 * s, ty - 0.3 * s, tz + Math.sin(a) * 0.24 * s), '#6E4B2C', { shade: 0.3, seed: seed + i }));
  }
  out.tall.push({ x: tx, z: tz, r: 0.45 * s, top: ty + 0.9 * s });
}

// 세로 골을 낸다: 둘레의 꼭짓점을 번갈아 내밀고 들인다
function ribbed(g, ribs, depth) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + depth * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * ribs);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
const CACTUS = ['#5C9C5A', '#4E8C50', '#8CC076'];

// 큰 선인장: 골 있는 기둥과 팔꿈치처럼 꺾인 가지
export function addCactus(out, id, x, z, { s = 1, seed = 1 } = {}) {
  const rand = rngOf(seed);
  const y0 = heightAt(id, x, z);
  const h = (2.7 + rand() * 1.5) * s;
  const r = 0.36 * s;
  const column = (rr, len, ribs, caps) => ribbed(new THREE.CapsuleGeometry(rr, Math.max(0.05, len - rr * 2), caps, ribs * 2), ribs, 0.14);
  out.solid.push(paint(at(column(r, h, 9, 4), x, y0 + h / 2 - 0.1, z, { ry: rand() * 3 }), CACTUS[1], { top: CACTUS[2], shade: 0.22, jitter: 0.02, seed }));
  const arms = 1 + Math.floor(rand() * 2.4);
  for (let i = 0; i < arms; i++) {
    const a = rand() * 6.28 + i * 2.2;
    const ay = y0 + h * (0.34 + rand() * 0.22);
    const reach = (0.62 + rand() * 0.2) * s;
    const up = (0.8 + rand() * 0.9) * s;
    const ar = r * 0.62;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    out.solid.push(paint(at(column(ar, reach + ar, 7, 3), x + (cx * reach) / 2, ay, z + (cz * reach) / 2, { ry: -a, rz: Math.PI / 2 }), CACTUS[0], { shade: 0.1, jitter: 0.02, seed: seed + i }));
    out.solid.push(paint(at(column(ar, up + ar, 7, 3), x + cx * reach, ay + up / 2, z + cz * reach, { ry: rand() * 3 }), CACTUS[1], { top: CACTUS[2], shade: 0.2, jitter: 0.02, seed: seed + i + 9 }));
    if (i === 0) out.small.add(x + cx * reach, ay + up + ar * 0.55, z + cz * reach, 0.13 * s, '#F28FB0', 1, 0, 1, rand());
  }
  out.small.add(x, y0 + h - 0.1 + r * 0.5, z, 0.15 * s, '#F7C9D8', 1, 0, 1, rand());
  out.tall.push({ x, z, r: 0.32 * s, top: y0 + h });
}

// 메마른 곳의 덤불 자리: 둥근 선인장, 부채선인장, 마른 덤불을 번갈아
function addDryBush(out, id, x, z, { s = 1, seed = 1, kind = 0 } = {}) {
  const rand = rngOf(seed);
  const y0 = heightAt(id, x, z);
  if (kind === 0) {
    const n = 1 + Math.floor(rand() * 2.2);
    for (let i = 0; i < n; i++) {
      const r = (0.3 + rand() * 0.16) * s * (i ? 0.7 : 1);
      const bx = x + (i ? (rand() - 0.5) * 0.95 * s : 0);
      const bz = z + (i ? (rand() - 0.5) * 0.95 * s : 0);
      const by = heightAt(id, bx, bz);
      out.solid.push(paint(at(ribbed(new THREE.SphereGeometry(r, 16, 7), 8, 0.12), bx, by + r * 0.72, bz, { s: [1, 0.86, 1], ry: rand() * 3 }), CACTUS[0], { top: CACTUS[2], shade: 0.25, jitter: 0.02, seed: seed + i }));
      out.small.add(bx, by + r * 1.52, bz, 0.11 * s, i % 2 ? '#F4C24A' : '#F28FB0', 1, 0, 1, rand());
    }
  } else if (kind === 1) {
    const pad = (px, py, pz, r, ry, rz) => out.solid.push(paint(at(new THREE.SphereGeometry(r, 9, 6), px, py, pz, { ry, rz, s: [1, 1.2, 0.3] }), '#6AA860', { top: '#97C97F', shade: 0.2, jitter: 0.03, seed: seed + Math.round(px * 10) }));
    const ry = rand() * 3;
    const r0 = (0.34 + rand() * 0.08) * s;
    pad(x, y0 + r0 * 1.05, z, r0, ry, 0);
    const kids = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < kids; i++) {
      const side = i % 2 ? 1 : -1;
      const off = side * r0 * (0.55 + rand() * 0.25);
      const r1 = r0 * (0.62 + rand() * 0.16);
      const ky = y0 + r0 * 1.9 + r1 * 0.55 + (i > 1 ? r1 * 1.4 : 0);
      pad(x + Math.cos(ry) * off, ky, z - Math.sin(ry) * off, r1, ry + (rand() - 0.5) * 0.9, -side * (0.3 + rand() * 0.3));
      if (i === 0) out.small.add(x + Math.cos(ry) * off, ky + r1 * 1.25, z - Math.sin(ry) * off, 0.1 * s, '#F4C24A', 1, 0, 1, rand());
    }
  } else {
    addBush(out, id, x, z, { s: s * 0.72, leaves: ['#B5A864', '#A09352', '#CFC282', '#8C8048'], seed });
  }
}

// 더운 곳의 덤불: 짙은 덤불과, 땅에서 넓게 퍼진 큰 잎 풀
function addHotBush(out, id, x, z, { s = 1, seed = 1, leaves, big = false } = {}) {
  addBush(out, id, x, z, { s, leaves, seed });
  if (!big) return;
  const rand = rngOf(seed + 3);
  const bx = x + (rand() - 0.5) * 1.3 * s;
  const bz = z + (rand() - 0.5) * 1.3 * s;
  const by = heightAt(id, bx, bz) + 0.06;
  for (let i = 0; i < 6; i++) {
    const [top, under] = twoSided(frondPos((0.85 + rand() * 0.4) * s, 0.27 * s, 0.4, 6), leaves[0], leaves[2], leaves[3], seed + i);
    const where = { ry: (i / 6) * Math.PI * 2 + rand() * 0.5, rz: 0.55 + rand() * 0.4 };
    out.solid.push(at(top, bx, by, bz, where), at(under, bx, by, bz, where));
  }
  out.small.add(bx, by + 0.5 * s, bz, 0.15, pick(['#E8503C', '#F28C3A', '#F06FA0'], rand), 1, 0.02, 1, rand());
}

export function flowerPatch(out, id, cx, cz, radius, hex, rand, ok) {
  const count = Math.round(13 * radius * radius);
  const other = pick([PAL.cloth.white, PAL.cloth.yellow, PAL.cloth.pink], rand);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const rr = radius * rand() ** 0.8;
    const x = cx + Math.cos(a) * rr;
    const z = cz + Math.sin(a) * rr;
    if (!ok(x, z)) continue;
    out.small.add(x, groundAt(id, x, z) + 0.13 + rand() * 0.12, z, 0.1 + rand() * 0.05, rand() < 0.125 ? other : hex, 1.0, 0.025, 1, rand());
  }
}

// ── 바위 ─────────────────────────────────────────────────────────────
// 둥근 덩이를 비스듬한 평면 몇 개로 깎은 모양. 잘게 나눈 면마다 돌빛이 조금씩 다르고, 윗면에는 이끼(추운 곳은 눈)가 앉고, 해를 등진 쪽과 밑동은 푸르게 그늘진다.
// 땅에 놓는 점이 원점이다(밑은 조금 묻힌다)
const STONES = {
  mild: { stone: ['#A39C92', '#91897F', '#B5AEA4', '#857D74'], top: ['#7E9A55', '#6E8C4B', '#93AB66'], cover: 0.62 },
  hot: { stone: ['#9B958A', '#8A8378', '#ACA598', '#7E776D'], top: ['#5F9A48', '#518B40', '#78AC58'], cover: 0.78 },
  dry: { stone: ['#C9A77C', '#B8956A', '#D6B98E', '#A88762'], top: ['#BDB074', '#AFA068', '#CABD84'], cover: 0.22 },
  cold: { stone: ['#9C9D9E', '#898B8E', '#AEB0B2', '#7D7F83'], top: ['#E6EDF4', '#DCE5EE', '#F1F5F9'], cover: 0.95 },
  basalt: { stone: PAL.basalt, top: ['#6E8C4B', '#5F7D45', '#7E9A55'], cover: 0.3 },
};
const SHADE = new THREE.Color(0.8, 0.9, 1.08);
export function mossRock(r, seed, { squash = 0.74, detail = 2, climate = 'mild', cover = 1 } = {}) {
  const rand = rngOf(seed);
  const look = STONES[climate] ?? STONES.mild;
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  const p = g.attributes.position;
  const cuts = Array.from({ length: 10 }, (_, i) => {
    const a = i * 2.39996 + rand() * 0.9;
    const up = i < 2 ? 0.74 + rand() * 0.24 : -0.12 + ((i - 2) / 8) * 0.7 + (rand() - 0.5) * 0.3;
    const flat = Math.sqrt(1 - up * up);
    return [Math.cos(a) * flat, up, Math.sin(a) * flat, 0.56 + rand() * 0.24];
  });
  const [wide, turn] = [1 + rand() * 0.28, rand() * Math.PI];
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) {
      k = 1;
      for (const [a, b, c, d] of cuts) {
        const along = x * a + y * b + z * c;
        if (along > 0.01) k = Math.min(k, d / along);
      }
      seen.set(key, (k *= 1.08 * (0.98 + rand() * 0.04)));
    }
    p.setXYZ(i, x * k * r * wide, y * k * r * squash + r * squash * 0.5, z * k * r);
  }
  g.rotateY(turn);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const turned = cuts.map(([a, b, d]) => [a * Math.cos(turn) + d * Math.sin(turn), b, d * Math.cos(turn) - a * Math.sin(turn)]); // 돌린 뒤의 평면 방향
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const [nx, ny, nz] = [n.getX(i), n.getY(i), n.getZ(i)];
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / (r * squash);
    // 같은 평면에 든 잔 면은 같은 돌빛에서 조금씩만 다르다(면마다 제멋대로면 얼룩덜룩한 공처럼 보인다)
    let plane = 0;
    for (let k = 1; k < cuts.length; k++) if (nx * turned[k][0] + ny * turned[k][1] + nz * turned[k][2] > nx * turned[plane][0] + ny * turned[plane][1] + nz * turned[plane][2]) plane = k;
    c.set(look.stone[(plane * 3 + seed) % 4]).multiplyScalar(0.94 + rand() * 0.12);
    const back = Math.max(0, -(nx * SUN.x + nz * SUN.z)) * 0.7 + 0.5 * Math.max(0, 0.4 - y);
    c.lerp(new THREE.Color().copy(c).multiply(SHADE), Math.min(1, back)).multiplyScalar(1 - 0.16 * Math.min(1, back));
    const green = Math.min(1, Math.max(0, (ny - 0.5 + (rand() - 0.5) * 0.36) / 0.2)) * look.cover * cover;
    if (green > 0) c.lerp(rgb(look.top[Math.floor(rand() * 2.999)]), green);
    for (let v = 0; v < 3; v++) {
      col.set([c.r, c.g, c.b], (i + v) * 3);
      // 모는 살리되 조금 둥글게: 면의 법선에 덩이 가운데에서 바깥쪽을 섞는다
      const [px, py, pz] = [p.getX(i + v), p.getY(i + v) - r * squash * 0.4, p.getZ(i + v)];
      const l = Math.hypot(px, py, pz) || 1;
      const m = [nx * 0.62 + (px / l) * 0.38, ny * 0.62 + (py / l) * 0.38, nz * 0.62 + (pz / l) * 0.38];
      const ml = Math.hypot(...m) || 1;
      n.setXYZ(i + v, m[0] / ml, m[1] / ml, m[2] / ml);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// 풀 포기와 키 큰 풀을 한 번에 그리는 메시 둘(산길이 쓴다). tufts, talls: { x, y, z, ry, s, tint }의 목록
export const grassMeshes = (tufts, talls, materials) => [[tufts, tuftGeometry, materials.tuft], [talls, tallGrassGeometry, materials.wheat]].filter(([list]) => list.length).map(([list, geo, material]) => instanced(geo(), material, list));

// ── 섬 하나 심기 ───────────────────────────────────────────────────────
// occ: 자리 차지(건물·길·광장·밭이 이미 들어 있다). 돌려주는 것은 합칠 조각들과 한 번에 그릴 메시들.
// climate: 'mild'(처음 모습 그대로) | 'hot' | 'dry' | 'cold'. 나무와 덤불의 자리와 크기는 같고 종류와 빛깔만 다르다(걷는 길이 바뀌지 않게).
// clear(x, z, pad): 비워 둘 곳(트럭 길, 산 밑)이면 참. 주사위는 전과 똑같이 굴리고, 그 자리에 놓인 것만 버리는 통(sink)에 넣는다.
//   그래야 길을 하나 냈다고 섬의 다른 나무·덤불·꽃·풀 자리가 바뀌지 않는다. 버린 나무·덤불은 자리 표시를 'skip'으로 남긴다(걸음을 막지 않는다)
const newBin = () => ({ solid: [], core: [], light: [], lightFar: [], shade: [], heart: [], puffs: new PuffBatch(), far: new PuffBatch(), small: new PuffBatch(), tall: [], meshes: [] });
export function plantIsland(id, layout, occ, shared, materials, climate = 'mild', clear = null) {
  const rand = rngOf(id.charCodeAt(0) * 13 + 5);
  const real = newBin();
  const sink = clear ? newBin() : null;
  let out = real;
  const T = TUFT[climate] ?? TUFT.mild;
  const LUSH = ['#58A247', '#429040', '#7CC45C', '#2F7636'];
  // 기후가 다르면 그 자리에 다른 나무를 심는다. n은 섬 전체에서 몇 번째 나무인지
  const tree = (x, z, sc, mild) => {
    const n = planted.length;
    if (climate === 'hot') return n % 3 === 2 ? (theme === 'beach' ? addFruitTree(out, id, x, z, { s: sc * 0.78, seed: 700 + n, climate }) : addRoundTree(out, id, x, z, { s: sc, leaves: LUSH, seed: 700 + n })) : addPalm(out, id, x, z, { s: 0.82 + sc * 0.2, seed: 700 + n });
    if (climate === 'dry') return n % 3 === 2 ? addRoundTree(out, id, x, z, { s: sc * 0.9, leaves: ['#A8AC60', '#A2A65C', '#BDC172', '#9DA157'], seed: 700 + n, flat: 0.5, spread: 0.95, lobesN: 7, puff: 0.22, wood: '#7A5E44' }) : addCactus(out, id, x, z, { s: 0.8 + sc * 0.3, seed: 700 + n });
    if (climate === 'cold') return n % 4 === 3 ? addRoundTree(out, id, x, z, { s: sc * 0.95, leaves: ['#DCE5EE', '#C6D3E0', '#EEF3F8', '#9DB1C4'], seed: 700 + n, wood: '#5A4A40' }) : addConifer(out, id, x, z, { s: 0.78 + sc * 0.2, seed: 700 + n, snow: true });
    return mild();
  };
  const s = layout.side;
  const f = layout.field;
  const theme = layout.theme;
  const onGrass = (x, z) => grassAmount(id, x, z) > 0.985;
  const planted = [];
  const crowded = (x, z, R2, K) => planted.filter(([px, pz]) => Math.hypot(px - x, pz - z) < R2).length >= K;
  const inField = (x, z, pad = 0) => Math.abs(x - f.x) < f.hx + pad && Math.abs(z - f.z) < f.hz + pad;

  const tryTrees = (count, region, make, { gap = 1.5, R2 = 6, K = 3, tries = 900, span = 17.4 * GROW } = {}) => {
    let done = 0;
    for (let t = 0; t < tries && done < count; t++) {
      const a = rand() * Math.PI * 2;
      const rr = Math.sqrt(rand()) * span;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      if (dNorm(id, x, z) > 0.83 || grassAmount(id, x, z) < 0.9 || !region(x, z)) continue;
      if (!occ.free(x, z, gap) || crowded(x, z, R2, K)) continue;
      const skip = !!clear?.(x, z, 1.5);
      if (skip) out = sink;
      make(x, z, done);
      out = real;
      planted.push([x, z]);
      occ.circle(x, z, 0.62, skip ? 'skip' : 'tree');
      done++;
    }
    return done;
  };
  const sideOrBack = (x, z) => z < -2.4 || Math.abs(x) > 12.6;
  const leavesC = [PAL.leaf, ['#6FAE4E', '#5A9A45', '#8CC45F', '#4A8840'], ['#55994A', '#468A42', '#6FB05A', '#3A7738']];

  if (theme === 'field') {
    const gold = ['#EDBE42', '#E0AA30', '#F7D468', '#CF9826'];
    tryTrees(6, (x, z) => sideOrBack(x, z) && !inField(x, z, 1.2), (x, z, i) => {
      const sc = 0.9 + rand() * 0.25;
      tree(x, z, sc, () => addRoundTree(out, id, x, z, { s: sc, leaves: gold, seed: 100 + i, wood: PAL.wood[1] }));
    });
    tryTrees(4, (x, z) => sideOrBack(x, z) && !inField(x, z, 1.2), (x, z, i) => {
      const sc = 0.85 + rand() * 0.2;
      tree(x, z, sc, () => addRoundTree(out, id, x, z, { s: sc, leaves: PAL.leaf, seed: 120 + i }));
    });
  } else if (theme === 'pasture') {
    tryTrees(2, (x, z) => z < -3 && !inField(x, z, 1.5), (x, z, i) => {
      const sc = 0.85 + rand() * 0.2;
      tree(x, z, sc, () => addConifer(out, id, x, z, { s: sc, seed: 200 + i }));
    });
    tryTrees(7, (x, z) => sideOrBack(x, z) && !inField(x, z, 1.5), (x, z, i) => {
      const sc = 0.85 + rand() * 0.25;
      tree(x, z, sc, () => addRoundTree(out, id, x, z, { s: sc, leaves: leavesC[i % 2], seed: 220 + i }));
    });
  } else if (theme === 'forest') {
    // 숲 섬: 뒤쪽과 옆, 그리고 왼쪽 숲 터에 빽빽하게(둘레 4.2m 안에 3그루까지)
    tryTrees(9, (x, z) => inField(x, z, 0.5), (x, z, i) => {
      const sc = 0.8 + rand() * 0.3;
      tree(x, z, sc, () => addRoundTree(out, id, x, z, { s: sc, leaves: leavesC[i % 3], seed: 300 + i }));
    }, { gap: 1.3, R2: 4.2, K: 3 });
    tryTrees(26, (x, z) => z < 1.2 || Math.abs(x) > 10.8, (x, z, i) => {
      const sc = 0.8 + rand() * 0.4;
      tree(x, z, sc, () => addRoundTree(out, id, x, z, { s: sc, leaves: leavesC[i % 3], seed: 330 + i }));
    }, { gap: 1.3, R2: 4.2, K: 3 });
    tryTrees(3, (x, z) => z < -6, (x, z, i) => {
      const sc = 0.9 + rand() * 0.2;
      tree(x, z, sc, () => addConifer(out, id, x, z, { s: sc, seed: 370 + i }));
    }, { gap: 1.3, R2: 4, K: 3 });
  } else if (theme === 'meadow') {
    // 새 땅: 빈 땅 여섯 칸의 바깥 둘레에만 둥근 나무와 바늘잎나무, 드문드문 꽃나무(칸과 광장 사이는 트이게)
    const outer = (x, z) => sideOrBack(x, z) && z < 16 && Math.hypot(x, z) > 18;
    tryTrees(4, (x, z) => outer(x, z) && z < -3, (x, z, i) => {
      const sc = 0.85 + rand() * 0.25;
      tree(x, z, sc, () => addConifer(out, id, x, z, { s: sc, seed: 800 + i }));
    }, { span: 26, gap: 1.1 });
    tryTrees(15, outer, (x, z, i) => {
      const sc = 0.82 + rand() * 0.3;
      tree(x, z, sc, () => addRoundTree(out, id, x, z, i % 5 === 1 ? { s: sc, leaves: PAL.blossom, seed: 820 + i, flat: 0.8, spread: 0.78, lobesN: 8, puff: 0.25, wood: '#5E3F2C' } : { s: sc, leaves: leavesC[i % 3], seed: 820 + i }));
    }, { span: 26, gap: 1.1 });
  } else {
    // 귤밭: 네 줄로 심는다. 집 둘레에도 두 그루에 하나꼴로 귤나무를 섞는다
    layout.walls.forEach((w, i) => addStoneWall(out, id, w, 460 + i));
    for (const gx of GROVE.cols) for (const gz of GROVE.rows) {
      const [x, z] = [f.x + gx + (rand() - 0.5) * 0.3, f.z + gz + (rand() - 0.5) * 0.3];
      addFruitTree(out, id, x, z, { s: 0.54 + rand() * 0.09, seed: 420 + planted.length, climate });
      planted.push([x, z]);
      occ.circle(x, z, 0.62, 'tree');
    }
    const pink = PAL.blossom;
    tryTrees(14, (x, z) => z < beachLine(s * x) - 1.2 && sideOrBack(x, z) && !inField(x, z, 1.4), (x, z, i) => {
      const sc = 0.82 + rand() * 0.25;
      if (i % 2) addFruitTree(out, id, x, z, { s: sc * 0.74, seed: 400 + i, climate, fruit: i % 6 === 5 ? LEMON : MANDARIN });
      else tree(x, z, sc, () => addRoundTree(out, id, x, z, { s: sc, leaves: pink, seed: 400 + i, flat: 0.8, spread: 0.78, lobesN: 8, puff: 0.25, wood: '#5E3F2C' }));
    }, { R2: 5, K: 3 });
  }

  // 덤불: 건물 옆, 울타리 옆, 섬 가장자리
  const bushLeaves = theme === 'beach' ? [PAL.leaf, PAL.blossom] : theme === 'field' ? [PAL.leaf, leavesC[1]] : leavesC;
  let bushes = 0;
  const wantBushes = theme === 'forest' ? 26 : 18;
  for (let t = 0; t < 700 && bushes < wantBushes; t++) {
    const a = rand() * Math.PI * 2;
    const rr = (5 + rand() * 12.6) * GROW;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (!onGrass(x, z) || dNorm(id, x, z) > 0.81 || !occ.free(x, z, 0.75)) continue;
    if (theme !== 'forest' && inField(x, z, 0.6)) continue;
    if (theme === 'meadow' && Math.hypot(x, z) < 17 && bushes % 5) continue; // 트인 광장 둘레에 덤불이 몰리지 않게
    const bs = 0.8 + rand() * 0.7;
    const skip = !!clear?.(x, z, 0.9);
    if (skip) out = sink;
    if (climate === 'dry') addDryBush(out, id, x, z, { s: bs, seed: 500 + bushes, kind: bushes % 3 });
    else if (climate === 'hot') addHotBush(out, id, x, z, { s: bs, seed: 500 + bushes, leaves: bushes % 2 ? LUSH : ['#6BB04E', '#559E46', '#8ACB62', '#3F8A3C'], big: bushes % 2 === 0 });
    else if (climate === 'cold') addBush(out, id, x, z, { s: bs, leaves: ['#4F8A58', '#3F7A4C', '#6FA270', '#33683F'], seed: 500 + bushes, snow: true });
    else addBush(out, id, x, z, { s: bs, leaves: bushLeaves[bushes % bushLeaves.length], seed: 500 + bushes });
    out = real;
    occ.circle(x, z, 0.6, skip ? 'skip' : 'bush');
    bushes++;
  }

  // 밭
  if (theme === 'field') {
    const list = [];
    const inner = [];
    const step = 0.395;
    for (let z = f.z - f.hz + 0.3; z < f.z + f.hz - 0.2; z += step) {
      for (let x = f.x - f.hx + 0.3; x < f.x + f.hx - 0.2; x += step) {
        const px = x + (rand() - 0.5) * 0.24;
        const pz = z + (rand() - 0.5) * 0.24;
        if (!onGrass(px, pz) || dNorm(id, px, pz) > 0.79) continue;
        if (Math.hypot(px - (f.x + s * 1.2), pz - (f.z - 0.4)) < 0.7) continue; // 허수아비 자리
        // 밭 안으로는 들어갈 수 없어서 가까이 보이는 것은 가장자리 줄뿐이다. 안쪽은 가벼운 모양으로 그린다
        const edge = Math.min(f.hx - Math.abs(px - f.x), f.hz - Math.abs(pz - f.z)) < 1.0;
        (edge ? list : inner).push({ x: px, y: heightAt(id, px, pz) - 0.02, z: pz, ry: rand() * 6.28, s: 0.92 + rand() * 0.34, tint: 0.9 + rand() * 0.2 });
      }
    }
    // 멀리 있는 섬에서는 한 포기 걸러 한 포기만 그린다(앞쪽 절반에 짝수 번째를 모아 두고 개수만 줄인다)
    const everyOther = (arr) => [...arr.filter((_, i) => i % 2 === 0), ...arr.filter((_, i) => i % 2 === 1)];
    const lightGeo = wheatGeometry(true);
    const wheat = instanced(wheatGeometry(), materials.wheat, everyOther(list));
    wheat.userData.role = 'crop';
    wheat.userData.geo = { high: wheat.geometry, light: lightGeo };
    wheat.userData.full = list.length;
    out.meshes.push(wheat);
    if (inner.length) {
      const wheatIn = instanced(lightGeo, materials.wheat, everyOther(inner));
      wheatIn.userData.role = 'crop';
      wheatIn.userData.full = inner.length;
      out.meshes.push(wheatIn);
    }
  }

  // 꽃 무리: 한 무리는 한 색, 길가와 집 앞에
  const mildFlowers = theme === 'beach' ? [PAL.cloth.pink, PAL.cloth.white, PAL.blossom[1]] : theme === 'field' ? [PAL.cloth.white, PAL.cloth.yellow, PAL.cloth.red] : theme === 'pasture' ? [PAL.cloth.white, PAL.cloth.sky, PAL.cloth.yellow] : [PAL.cloth.white, PAL.cloth.pink, PAL.cloth.yellow];
  // 더운 곳은 꽃이 많고 빛깔이 진하다. 메마른 곳과 추운 곳은 드물다
  const flowerColors = climate === 'hot' ? [PAL.cloth.red, PAL.cloth.yellow, PAL.cloth.pink, '#F28C3A'] : climate === 'dry' ? ['#F28FB0', PAL.cloth.yellow] : climate === 'cold' ? [PAL.cloth.white, '#CFE0F2'] : mildFlowers;
  const wantPatches = { hot: 15, dry: 4, cold: 3 }[climate] ?? 11;
  const flowerOk = (x, z) => onGrass(x, z) && occ.free(x, z, 0.15) && !(theme !== 'forest' && theme !== 'beach' && inField(x, z, 0.2));
  let patches = 0;
  for (let t = 0; t < 400 && patches < wantPatches; t++) {
    const a = rand() * Math.PI * 2;
    const rr = (2 + rand() * 14) * GROW;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (!onGrass(x, z) || !occ.free(x, z, 0.5) || occ.free(x, z, 3.2)) continue; // 무언가의 곁에만
    flowerPatch(out, id, x, z, 0.8 + rand() * 0.9, flowerColors[patches % flowerColors.length], rand, flowerOk);
    patches++;
  }

  // 풀 포기: 길가에 많이, 나머지는 드문드문 무리 지어
  const tufts = [];
  const soft = (tag) => tag === 'path' || tag === 'plaza';
  const pathDist = (x, z) => {
    let best = Math.hypot(x - layout.plaza.x, z - layout.plaza.z) - layout.plaza.r + 1.15;
    for (const [x1, z1, x2, z2] of layout.paths) {
      const ax = x2 - x1;
      const az = z2 - z1;
      const t = Math.min(1, Math.max(0, ((x - x1) * ax + (z - z1) * az) / Math.max(1e-6, ax * ax + az * az)));
      best = Math.min(best, Math.hypot(x - x1 - ax * t, z - z1 - az * t));
    }
    return best;
  };
  const tuftOk = (x, z) => onGrass(x, z) && pathDist(x, z) > 1.2 && occ.free(x, z, 0.05, soft) && !(theme === 'field' || theme === 'pasture' ? inField(x, z, 0.1) : false);
  const addTuft = (x, z, k = 1) => tufts.push({ x, y: heightAt(id, x, z) - 0.015, z, ry: rand() * 6.28, s: (0.8 + rand() * 0.55) * k * T.k, tint: 0.92 + rand() * 0.16 });
  const edgeOk = (x, z) => onGrass(x, z) && occ.free(x, z, 0.05, soft) && !(theme === 'field' || theme === 'pasture' ? inField(x, z, 0.1) : false);
  for (const [x1, z1, x2, z2] of layout.paths) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    for (let i = 0; i < len * 4.5 * T.n; i++) {
      const t = rand();
      const side = rand() < 0.5 ? -1 : 1;
      const off = side * (1.25 + rand() * rand() * 1.5);
      const x = x1 + (x2 - x1) * t + (-(z2 - z1) / len) * off;
      const z = z1 + (z2 - z1) * t + ((x2 - x1) / len) * off;
      if (tuftOk(x, z)) addTuft(x, z);
    }
    // 길과 풀밭의 경계: 짧은 풀이 흙을 살짝 덮는다
    for (let i = 0; i < len * 5 * T.n; i++) {
      const t = rand();
      const off = (rand() < 0.5 ? -1 : 1) * (0.96 + rand() * 0.34);
      const x = x1 + (x2 - x1) * t + (-(z2 - z1) / len) * off;
      const z = z1 + (z2 - z1) * t + ((x2 - x1) / len) * off;
      const pd = pathDist(x, z);
      if (pd > 0.93 && pd < 1.36 && edgeOk(x, z)) addTuft(x, z, 0.62);
    }
  }
  for (let c = 0; c < 64 * T.n * GROW * GROW; c++) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * 17 * GROW;
    const cx = Math.cos(a) * rr;
    const cz = Math.sin(a) * rr;
    const n = 3 + Math.floor(rand() * 6);
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 1.6;
      const z = cz + (rand() - 0.5) * 1.6;
      if (tuftOk(x, z)) addTuft(x, z);
    }
  }
  const open = clear ? (list, pad) => list.filter((it) => !clear(it.x, it.z, pad)) : (list) => list; // 비워 둘 곳에 놓인 풀은 뺀다


  // ── 고화질에서만 더 심는 것(가벼운 화면과 먼 섬에서는 그리지 않는다) ──
  // 주사위를 따로 써서 위에서 심은 것의 자리가 달라지지 않게 한다.
  const rand2 = rngOf(id.charCodeAt(0) * 29 + 11);
  const thing = (tag) => !(soft(tag) || tag === 'resident' || tag === 'plot' || tag === 'camp' || tag.startsWith('slot-'));
  const beside = (x, z, pad) => !occ.free(x, z, pad, (tag) => !thing(tag)); // 건물, 나무, 덤불, 울타리, 소품의 곁
  const noCrop = (x, z) => !((theme === 'field' || theme === 'pasture') && inField(x, z, 0.3));
  // 키 큰 풀: 무언가의 밑동과 섬 가장자리에 무리 지어
  const talls = [];
  for (let t = 0; t < 4000 && talls.length < 190 * T.n * GROW; t++) {
    const a = rand2() * Math.PI * 2;
    const rr = Math.sqrt(rand2()) * 17.6 * GROW;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    const d = dNorm(id, x, z);
    if (!onGrass(x, z) || d > 0.85 || pathDist(x, z) < 1.45 || !occ.free(x, z, 0.08, soft) || !noCrop(x, z)) continue;
    if (!beside(x, z, 0.75) && !(d > 0.76 && rand2() < 0.35)) continue;
    const n = 1 + Math.floor(rand2() * 2.6);
    for (let i = 0; i < n; i++) {
      const px = x + (i ? (rand2() - 0.5) * 0.7 : 0);
      const pz = z + (i ? (rand2() - 0.5) * 0.7 : 0);
      if (i && (!onGrass(px, pz) || pathDist(px, pz) < 1.45 || !occ.free(px, pz, 0.08, soft))) continue;
      talls.push({ x: px, y: heightAt(id, px, pz) - 0.02, z: pz, ry: rand2() * 6.28, s: (0.75 + rand2() * 0.6) * T.k, tint: 0.9 + rand2() * 0.18 });
    }
  }

  // 작은 꽃 무리 몇 곳 더: 집과 울타리 곁에(한 무리는 한 색, 빈 풀밭은 그대로 둔다)
  const more = new PuffBatch();
  const wantMore = { hot: 9, dry: 2, cold: 2 }[climate] ?? 7;
  for (let t = 0, done = 0; t < 500 && done < wantMore; t++) {
    const a = rand2() * Math.PI * 2;
    const rr = (3 + rand2() * 13.5) * GROW;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    if (!onGrass(x, z) || pathDist(x, z) < 1.5 || !occ.free(x, z, 0.3, soft) || !beside(x, z, 1.3)) continue;
    flowerPatch({ small: more }, id, x, z, 0.5 + rand2() * 0.45, flowerColors[done % flowerColors.length], rand2, (fx, fz) => flowerOk(fx, fz) && pathDist(fx, fz) > 1.3);
    done++;
  }
  if (clear) {
    more.drop((x, y, z) => clear(x, z, 0.1));
    real.small.drop((x, y, z) => clear(x, z, 0.1));
  }

  // 마을 가장자리의 낮은 나무 울타리 몇 줄(밭 울타리와 같은 모양). 바깥으로도 걸어 나갈 수 있으니 지나가지 못하게 막는다(rails → occ).
  // 선착장 쪽과 모래밭은 비우고, 나무와 덤불이 선 자리는 건너뛴다. 막는 것이라 가벼운 화면에서도 그린다.
  const rails = [];
  const woods = climate === 'dry' ? ['#B08A60', '#9C7850', '#BE9A70', '#8A6A48'] : PAL.wood;
  const capTop = climate === 'cold' ? { top: '#EDF2F7' } : {};
  const arcs = [];
  const stood = []; // 세운 말뚝 자리
  for (let t = 0; t < 60 && arcs.length < 4; t++) {
    const mid = rand2() * Math.PI * 2;
    const posts = 4 + Math.floor(rand2() * 3);
    const gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    if (gap(mid, dockAngle(id)) < 0.8 || arcs.some((a) => gap(a, mid) < 0.95)) continue;
    arcs.push(mid);
    let prev = null;
    for (let i = 0; i < posts; i++) {
      const th = mid + (i - (posts - 1) / 2) * 0.097;
      const rr = outline(id, th) * 0.838;
      const x = Math.cos(th) * rr;
      const z = Math.sin(th) * rr;
      if (grassAmount(id, x, z) < 0.45 || !occ.free(x, z, 0.3, soft)) {
        prev = null;
        continue;
      }
      const h = heightAt(id, x, z);
      const ry = -th; // 가장자리를 따라 선다
      out = clear?.(x, z, 0.5) ? sink : real; // 트럭 길에 걸린 말뚝은 세우지 않는다(주사위는 그대로 굴린다)
      out.solid.push(paint(at(new THREE.CylinderGeometry(0.1, 0.12, 1.0, 6), x, h + 0.46, z, { ry: ry + (rand2() - 0.5) * 0.2, rz: (rand2() - 0.5) * 0.07 }), pick(woods, rand2), { shade: 0.25, seed: i + 1, ...capTop }));
      if (prev) {
        const seg = Math.hypot(x - prev.x, z - prev.z);
        const dir = Math.atan2(x - prev.x, z - prev.z);
        const tilt = Math.atan2(prev.h - h, seg);
        if (out === real) rails.push([prev.x, prev.z, x, z]);
        for (const hh of [0.36, 0.7]) out.solid.push(paint(at(new THREE.BoxGeometry(0.08, 0.14, seg + 0.14), (x + prev.x) / 2, (h + prev.h) / 2 + hh, (z + prev.z) / 2, { ry: dir, rx: tilt + (rand2() - 0.5) * 0.03 }), pick(woods, rand2), { shade: 0.2, seed: i + 3, ...capTop }));
      }
      prev = { x, z, h };
      stood.push([x, z]);
    }
  }
  out = real;

  // ── 마을 바깥으로 이어진 새 땅. 자리는 wilds.mjs가 따로 고른다 ──
  const blocks = []; // 걸음을 막는 것 [x, z, 둘레, 꼬리표]
  {
    const [ox, oz] = CENTER[id];
    const gone = (tag) => soft(tag) || tag === 'skip';
    const wild = wildSpots(id, { others: planted.map(([x, z]) => [x + ox, z + oz]), free: (x, z, r) => occ.free(x - ox, z - oz, r, gone) && !clear?.(x - ox, z - oz, r) });
    const GOLD = ['#EDBE42', '#E0AA30', '#F7D468', '#CF9826'];
    wild.trees.forEach((p, i) => {
      const [x, z] = [p.x - ox, p.z - oz];
      if (p.hill > 0.4) tree(x, z, p.s, () => addConifer(out, id, x, z, { s: p.s * 0.86, seed: p.seed }));
      else if (shoreKind(p.x, p.z) < -0.3 && !LAND_LINK.includes(id)) tree(x, z, p.s, () => addShorePine(out, id, x, z, { s: p.s, seed: p.seed, bend: Math.atan2(z, x) + i }));
      else tree(x, z, p.s, () => addRoundTree(out, id, x, z, { s: p.s, leaves: theme === 'field' ? (i % 5 === 2 ? GOLD : leavesC[i % 2]) : leavesC[i % 3], seed: p.seed, lite: true }));
      planted.push([x, z]);
      blocks.push([x, z, 0.5, 'tree']);
    });
    wild.bushes.forEach((b, i) => {
      const [x, z] = [b.x - ox, b.z - oz];
      blocks.push([x, z, 0.45 * b.s, 'bush']);
      if (climate === 'dry') addDryBush(out, id, x, z, { s: b.s, seed: b.seed, kind: i % 3 });
      else addBush(out, id, x, z, { s: b.s, leaves: climate === 'cold' ? ['#4F8A58', '#3F7A4C', '#6FA270', '#33683F'] : climate === 'hot' ? LUSH : bushLeaves[i % bushLeaves.length], seed: b.seed, snow: climate === 'cold', lite: dNorm(id, x, z) > 0.885 && roadDist(b.x, b.z) > 5, sink: 0.18 }); // 걷는 곳과 길 바로 옆은 가벼운 화면에서도 둥글게
    });
    // 뒷산 너머 먼 물가의 바위는 산에 가려 보이지 않는다. 놓으면 마을 덩어리만 커져서 화면 밖에서도 그리게 된다
    for (const o of wild.rocks) if (o.z - oz > -32) out.solid.push(at(mossRock(o.r, o.seed, { climate, detail: o.r > 0.45 ? 2 : 1 }), o.x - ox, heightAt(id, o.x - ox, o.z - oz) - o.r * 0.12, o.z - oz));
    for (const o of wild.rocks) blocks.push([o.x - ox, o.z - oz, o.r * 0.85, 'rock']);
    const wildOk = (x, z) => heightAt(id, x, z) > 1.1 && wild.rocks.every((o) => Math.hypot(o.x - ox - x, o.z - oz - z) > o.r + 0.1);
    for (const o of wild.flowers) if (climate !== 'cold' || o.n % 3 === 0) flowerPatch({ small: more }, id, o.x - ox, o.z - oz, o.r, flowerColors[o.n % flowerColors.length], rand2, wildOk);
    const put = (list, spots, k) => spots.forEach(([x, z, sc], i) => i % 10 < T.n * 10 && list.push({ x: x - ox, y: heightAt(id, x - ox, z - oz) - 0.02, z: z - oz, ry: rand2() * 6.28, s: sc * k * T.k, tint: 0.92 + rand2() * 0.16 }));
    put(tufts, wild.tufts, 1);
    put(talls, wild.grass, 0.95);
    for (const line of wild.fences) {
      let prev = null;
      line.forEach(([wx, wz], i) => {
        const [x, z] = [wx - ox, wz - oz];
        if (stood.some(([a, b]) => Math.hypot(a - x, b - z) < 1.3)) return (prev = null);
        const h = heightAt(id, x, z);
        out.solid.push(paint(at(new THREE.CylinderGeometry(0.1, 0.12, 1.0, 6), x, h + 0.46, z, { ry: rand2() * 3, rz: (rand2() - 0.5) * 0.08 }), pick(woods, rand2), { shade: 0.25, seed: i + 1, ...capTop }));
        if (prev) {
          const seg = Math.hypot(x - prev.x, z - prev.z);
          rails.push([prev.x, prev.z, x, z]);
          for (const hh of [0.36, 0.7]) out.solid.push(paint(at(new THREE.BoxGeometry(0.08, 0.14, seg + 0.14), (x + prev.x) / 2, (h + prev.h) / 2 + hh, (z + prev.z) / 2, { ry: Math.atan2(x - prev.x, z - prev.z), rx: Math.atan2(prev.h - h, seg) + (rand2() - 0.5) * 0.03 }), pick(woods, rand2), { shade: 0.2, seed: i + 3, ...capTop }));
        }
        prev = { x, z, h };
      });
    }
  }

  // ── 바닷가 섬의 모래밭: 물가를 따라 풀 무리와 해당화 덤불, 굽은 소나무, 조개와 돌 ──
  if (theme === 'beach') {
    const rand3 = rngOf(5151);
    const ring = (th, d) => [Math.cos(th) * outline(id, th) * d, Math.sin(th) * outline(id, th) * d];
    const sandy = (x, z, pad) => grassAmount(id, x, z) < 0.05 && rampAmount(id, x, z) < 0.02 && dNorm(id, x, z) < 0.95 && occ.free(x, z, pad) && !clear?.(x, z, pad);
    const [from, to] = [-0.24, Math.PI - 0.42]; // 동쪽 풀밭 끝에서 남쪽을 돌아 선착장 앞까지
    // 소나무: 동쪽 물가에 한 쌍, 서쪽에 한 그루(기찻길보다 뒤)
    const pines = [[0.02, 1.05, 2.5], [0.2, 0.82, 0.9], [2.56, 0.95, 5.4]].map(([th, sc, bend], i) => {
      const [x, z] = ring(th, 0.916);
      tree(x, z, sc, () => addShorePine(out, id, x, z, { s: sc, seed: 5200 + i, bend }));
      planted.push([x, z]);
      blocks.push([x, z, 0.4, 'tree']);
      return [x, z];
    });
    // 해당화: 짙은 잎에 분홍 꽃 몇 송이. 큰 것 곁에 작은 것이 붙어 무리 짓고, 무리 사이는 비운다(줄 맞춰 놓으면 구슬을 꿴 것처럼 보인다)
    const ROSE = ['#5E9A4C', '#4C8542', '#7FB35C', '#3A6E3A'];
    const shrubs = [];
    const groups = [[0.5, 3], [1.02, 2], [1.42, 4], [2.02, 2], [2.5, 1]].flatMap(([th, n]) => Array.from({ length: n }, (_, k) => [th, k]));
    for (const [th, k] of groups) {
      const sc = (k ? 0.44 : 0.76) + rand3() * 0.14;
      const [x, z] = ring(th + (k ? (k % 2 ? 1 : -1) * (0.034 + 0.017 * k + rand3() * 0.012) : 0), 0.908 + (k ? rand3() * 0.026 : 0.006));
      if (!sandy(x, z, 0.4) || pines.some(([a, b]) => Math.hypot(a - x, b - z) < 1.5)) continue;
      shrubs.push([x, z, 0.6 * sc]);
      blocks.push([x, z, 0.5 * sc, 'bush']);
      const seed = 5300 + shrubs.length;
      if (climate === 'dry') {
        addDryBush(out, id, x, z, { s: sc, seed, kind: shrubs.length % 3 });
        continue;
      }
      addBush(out, id, x, z, { s: sc, leaves: climate === 'cold' ? ['#4F8A58', '#3F7A4C', '#6FA270', '#33683F'] : climate === 'hot' ? LUSH : ROSE, seed, snow: climate === 'cold', sink: 0.18 });
      if (climate !== 'cold') for (let k = 0; k < 6; k++) more.add(x + (rand3() - 0.5) * 0.9 * sc, heightAt(id, x, z) + (0.72 + rand3() * 0.26) * sc, z + (rand3() - 0.5) * 0.9 * sc + 0.2 * sc, 0.1 + rand3() * 0.03, '#F07FA8', 1, 0.02, 1, rand3());
    }
    // 바위와 돌, 조개(고화질에서만 그린다)
    const stones = [];
    for (let t = 0; t < 200 && stones.length < 15; t++) {
      const near = stones.length % 3 ? stones[stones.length - (stones.length % 3)] : null; // 큰 것 하나에 작은 것 둘
      const a = rand3() * 6.28;
      const [x, z] = near ? [near[0] + Math.cos(a) * (near[2] + 0.35), near[1] + Math.sin(a) * (near[2] + 0.35)] : ring(from + rand3() * (to - from), 0.915 + rand3() * 0.03);
      const r = near ? 0.14 + rand3() * 0.12 : 0.34 + rand3() * 0.2;
      if (!sandy(x, z, 0.3) || pines.some(([p, q]) => Math.hypot(p - x, q - z) < 0.9) || shrubs.some(([p, q]) => Math.hypot(p - x, q - z) < 0.7)) continue;
      stones.push([x, z, r]);
      if (r > 0.3) blocks.push([x, z, r * 0.85, 'rock']);
      (r > 0.3 ? out.solid : out.core).push(at(mossRock(r, 5400 + stones.length, { climate, detail: r > 0.3 ? 2 : 1, cover: 0.35 }), x, heightAt(id, x, z) - r * 0.14, z));
    }
    const onSand = (lo, hi) => {
      for (let t = 0; t < 40; t++) {
        const [x, z] = ring(from + rand3() * (to - from), lo + rand3() * (hi - lo));
        if (sandy(x, z, 0.1) && stones.every(([p, q, r]) => Math.hypot(p - x, q - z) > r + 0.1)) return [x, z];
      }
      return null;
    };
    for (let i = 0; i < 44; i++) {
      const p = i < 26 ? onSand(0.84, 0.945) : onSand(0.35, 0.84);
      if (!p) continue;
      const r = i % 2 ? 0.05 + rand3() * 0.06 : 0.09 + rand3() * 0.05;
      const g = i % 2 ? at(mossRock(r, 5500 + i, { squash: 0.5, detail: 0, climate, cover: 0 }), 0, -r * 0.1, 0) : paint(at(new THREE.SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.004, 0, { rz: 0.25, s: [1, 0.55, 0.8] }), ['#FFF3E6', '#F9D9CE', '#F3C4BE', '#FBE7C8'][(i / 2) % 4], { shade: 0.12, jitter: 0.04, seed: i });
      out.core.push(at(g, p[0], heightAt(id, p[0], p[1]), p[1], { ry: rand3() * 6 }));
    }
    // 풀 무리: 물가를 따라 길게 누운 무리, 너른 모래밭의 작은 무리, 바위·덤불·소나무 밑동
    const clump = (cx, cz, wide, thick, turn, n) => {
      for (let k = 0; k < n; k++) {
        const [u, v] = [(rand3() + rand3() - 1) * wide, (rand3() + rand3() - 1) * thick];
        const [x, z] = [cx + Math.cos(turn) * u - Math.sin(turn) * v, cz + Math.sin(turn) * u + Math.cos(turn) * v];
        if (!sandy(x, z, 0.15) || heightAt(id, x, z) < 0.34) continue;
        const it = { x, y: heightAt(id, x, z) - 0.03, z, ry: rand3() * 6.28, s: (0.85 + rand3() * 0.6) * T.k, tint: 0.98 + rand3() * 0.14 };
        if (k % 5 < 5 * T.n) (k % 5 < 3 ? talls : tufts).push(k % 5 < 3 ? it : { ...it, s: it.s * 1.25 });
      }
    };
    for (let th = from + 0.05; th < to; th += 0.13 + rand3() * 0.12) {
      const [x, z] = ring(th, 0.865 + rand3() * 0.045);
      clump(x, z, 0.9 + rand3() * 0.7, 0.42, th + Math.PI / 2, 9 + Math.floor(rand3() * 9));
    }
    for (const [x, z] of [[12.2, -1.6], [18.4, 0.9], [20.6, -2.2], [9.4, 2.2], [-2.6, 18.2], [4.2, 19.4], [8.8, 17.6], [-8.4, 18.4], [18.2, 9.6]]) clump(x, z, 0.85 + rand3() * 0.3, 0.6, rand3() * 3, 11 + Math.floor(rand3() * 7));
    for (const [x, z, r = 0.25] of [...pines, ...shrubs, ...stones.filter(([, , r]) => r > 0.3)]) for (let k = 0; k < 3; k++) clump(x + Math.cos(k * 2.1) * (r + 0.16), z + Math.sin(k * 2.1) * (r + 0.16), 0.2, 0.2, 0, 2);
  }

  // 양 목장: 뜯겨서 짧은 풀과 토끼풀꽃(양이 잘 보이게 키 큰 풀은 두지 않는다)
  if (theme === 'pasture') {
    const rand4 = rngOf(6161);
    const spot = () => [f.x + (rand4() - 0.5) * 2 * f.hx, f.z + (rand4() - 0.5) * 2 * f.hz];
    for (let i = 0; i < 260 * T.n; i++) {
      const [x, z] = spot();
      if (onGrass(x, z)) tufts.push({ x, y: heightAt(id, x, z) - 0.03, z, ry: rand4() * 6.28, s: (0.55 + rand4() * 0.35) * T.k, tint: 0.95 + rand4() * 0.12 });
    }
    if (climate !== 'cold') for (let i = 0; i < 5; i++) flowerPatch({ small: more }, id, ...spot(), 0.75, i % 2 ? PAL.cloth.yellow : PAL.cloth.white, rand4, (x, z) => onGrass(x, z) && inField(x, z, -0.2));
  }

  // 풀과 들꽃: 가벼운 화면과 먼 섬에서는 그리지 않는다
  const soon = [instanced(tuftGeometry(T), materials.tuft, open(tufts, 0.05))];
  if (talls.length) soon.push(instanced(tallGrassGeometry(T), materials.wheat, open(talls, 0.2)));
  if (more.count) soon.push(more.mesh(materials.puff));
  for (const m of soon) {
    m.userData.role = 'tuft';
    out.meshes.push(m);
  }
  for (const [x, z, r, tag] of blocks) occ.circle(x, z, r, tag);
  for (const [x1, z1, x2, z2] of rails) occ.segment(x1, z1, x2, z2, 0.08, 'fence');
  return real;
}

// 수평선 쪽 구름(큰 솜송이 몇 덩이)
export function buildClouds(material) {
  const batch = new PuffBatch();
  const rand = rngOf(77);
  // 수평선 바로 위에 낮게 뜬 뭉게구름 몇 점. 주인공 시점은 수평선 위 5도까지만 보이므로 낮고 멀리 둔다(밑은 평평하게)
  const spots = [-2.62, -2.2, -1.85, -1.5, -1.12, -0.7, -0.25, 0.7, 1.7, 2.6]; // 방위(-PI/2가 화면 안쪽)
  for (const a0 of spots) {
    const a = a0 + (rand() - 0.5) * 0.16;
    const dist = 430 + rand() * 170;
    const cx = Math.cos(a) * dist;
    const cz = Math.sin(a) * dist;
    const base = dist * (0.016 + rand() * 0.03);
    const w = 40 + rand() * 46;
    const n = 11 + Math.floor(rand() * 6);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const along = t * w + (rand() - 0.5) * 5;
      const k = Math.max(0, 1 - Math.abs(t) * 1.7);
      const size = (5.5 + rand() * 4.5) * (0.6 + 0.6 * k);
      const up = size * 0.5 + k * rand() * 10;
      batch.add(cx - Math.sin(a) * along, base + up, cz + Math.cos(a) * along, size, '#ffffff', 0.86 + 0.18 * Math.min(1, up / 13) + rand() * 0.05, 0, 0, rand());
    }
  }
  const mesh = batch.mesh(material, 2000);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}
