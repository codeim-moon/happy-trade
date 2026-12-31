// 화면 느낌: 빛, 하늘, 그림자, 후처리, 고화질/가벼운 화면. 숫자는 맨 위 LOOK 한곳에 모은다.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const LOOK = {
  sun: { color: '#ffd09a', power: 3.6, dir: [0.56, 0.42, -0.6] }, // 오른쪽 뒤에서 낮게 드는 따뜻한 아침 해(높이 약 27도). 그림자는 왼쪽 앞으로 길게
  fill: { color: '#ffe8d0', power: 0.7, dir: [-0.45, 0.5, 0.74] }, // 카메라 쪽 면이 어둡지 않게 받쳐 주는 옅은 빛(그림자 없음)
  sky: { color: '#c2dcff', ground: '#9aa06a', power: 1.25 }, // 그늘은 푸르게
  fog: { color: '#cfe3ee', player: 0.0042, island: 0.002, map: 0.0011 }, // 주인공 시점에서는 이웃 섬이 옅은 안개 너머로
  // 맑은 아침 하늘: 수평선은 따뜻한 크림빛, 바로 위부터 옅은 하늘색. 주인공 시점은 수평선 위 5도까지만 보이므로 색이 낮은 곳에서 바뀌어야 한다
  dome: { horizon: '#f7e4c0', low: '#b4dcf5', mid: '#84c4f0', top: '#4897de', gain: 1.0 }, // 밝기를 1보다 키우면 번짐(bloom)에 걸려 화면 위쪽이 뿌옇게 뜬다
  exposure: 1.08, // 고화질(예전 1.15: 모래와 흙길이 하얗게 떴다). 가벼운 화면은 exposureLight(예전 값 그대로)
  exposureLight: 1.06,
  bloom: { strength: 0.3, radius: 0.7, threshold: 0.88 }, // 고화질에서만(예전 0.26, 0.72, 0.9). 창·등불(hi.glow)과 물 위 반짝임만 기준을 넘는다
  // 고화질에서만. warm/cool: 밝은 곳은 따뜻하게, 어두운 곳은 푸르게 곱하는 색. lift: 가장 어두운 곳을 푸르스름하게 띄우는 양
  grade: { saturation: 1.1, contrast: 1.06, vignette: 0.17, olive: 0.6, blur: 1.0, topBlur: 0.3, focus: 0.5, warm: [1.05, 1.0, 0.9], cool: [0.93, 0.98, 1.07], lift: [0.008, 0.014, 0.03] },
  dpr: { high: 1.75, light: 1.25 },
  shadow: { high: 2048, light: 1024 },
  // ── 고화질에서만 쓰는 빛(가벼운 화면은 위의 sun, fill, sky, fog, dome 그대로) ──
  hi: {
    // 방위는 위 sun과 같고 높이만 27도 → 22도(그림자가 4분의 1쯤 길어진다). 나무 송이에 구운 밝기와 방향이 맞는다
    sun: { color: '#ffc27c', power: 4.05, dir: [0.56, 0.331, -0.6] },
    fill: { color: '#ffe2c6', power: 0.6, dir: [-0.45, 0.5, 0.74] },
    sky: { color: '#b3cff8', ground: '#a8986a', power: 1.2 }, // 그늘은 더 푸르게, 땅에서 튀는 빛은 따뜻하게
    // 먼 섬과 수평선이 옅은 회청빛 안개 너머로(주인공 시점 80m에서 약 18%, 200m에서 약 70%)
    fog: { color: '#d4dedc', player: 0.0056, island: 0.0024, map: 0.0013 },
    // 수평선은 따뜻한 흰빛, 해 쪽 수평선은 노을빛(haze)이 넓게 번진다
    dome: { horizon: '#f2e4c8', low: '#d0e2ec', mid: '#a0c9ec', top: '#5b9ee0', haze: '#ffdcae', gain: 1.0 },
    shadowRadius: 3.0, // 그림자 가장자리 흐림(가벼운 화면 2.2)
    // 하늘길에서만: 안개 색이 해 쪽은 노을빛, 반대쪽은 푸르게 갈린다
    air: { sun: '#ffd3a0', away: '#a9c4e4' },
    rush: 0.032, // 물 위를 달려 떠오를 때 화면 가장자리가 번지는 길이(화면 폭의 비율)
    glow: 1.6, // 창·등불 밝기 배수: 번짐 기준을 조금 넘어 둘레가 옅게 번진다(2.1은 창이 하얗게 떴다)
  },
  // 해 질 녘(잔치 장면): 해는 붉고 낮게, 그늘은 보랏빛, 등불이 돋보이게 낮보다 어둡게. 해의 방향은 그대로라 그림자를 다시 굽지 않는다
  eve: {
    sun: { color: '#ff9450', power: 1.7 }, fill: { color: '#ffd9c0', power: 1.25 }, sky: { color: '#a3a4dc', ground: '#8a6c74', power: 1.35 }, fog: '#b99ab4',
    dome: { horizon: '#ffc08a', low: '#f0a090', mid: '#9a80bd', top: '#454b92', haze: '#ffae6c' },
  },
  // 달밤. 땅이 흔들린 밤에만 잠깐 쓴다. 주민과 집은 알아볼 만큼만 어둡게
  night: {
    sun: { color: '#a9c2ff', power: 1.5 }, fill: { color: '#8fa4e0', power: 0.55 }, sky: { color: '#6f86cf', ground: '#3f4a66', power: 0.95 }, fog: '#4a5b8c',
    dome: { horizon: '#6b7db8', low: '#4d61a3', mid: '#33447f', top: '#1d2957', haze: '#7f92cc' },
  },
};

// 하늘길 안개: 방향마다 색이 다르다. 짙기가 음수일 때만 켜진다(식에는 제곱으로만 쓰여 안개의 짙기는 같다). 안개가 짙거나 평소 짙기로 돌아오면 한 가지 색으로 돌아온다
const glColor = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;
const sunFlat = new THREE.Vector2(LOOK.sun.dir[0], LOOK.sun.dir[2]).normalize();
const { ShaderChunk } = THREE;
ShaderChunk.fog_pars_vertex += '\n#ifdef USE_FOG\n  varying vec3 vFogDir;\n#endif\n';
ShaderChunk.fog_vertex += '\n#ifdef USE_FOG\n  vFogDir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif\n';
ShaderChunk.fog_pars_fragment += /* glsl */ `
#ifdef USE_FOG
  varying vec3 vFogDir;
  vec3 fogTone() {
    if (fogDensity >= 0.0) return fogColor;
    float a = dot(normalize(vFogDir.xz + 1e-5), vec2(${sunFlat.x.toFixed(4)}, ${sunFlat.y.toFixed(4)}));
    vec3 tone = mix(${glColor(LOOK.hi.air.away)}, ${glColor(LOOK.hi.air.sun)}, smoothstep(-0.3, 0.95, a));
    return mix(tone, fogColor, smoothstep(0.003, ${LOOK.hi.fog.player}, -fogDensity));
  }
#endif
`;
ShaderChunk.fog_fragment = ShaderChunk.fog_fragment.replace('fogColor', 'fogTone()');

// 구름 그림자: 1이면 해가 들고, 낮을수록 구름 아래. 넓고 흐린 얼룩이 바람 따라 1초에 약 1.4m씩 흘러간다.
// 땅·바다·나무 송이·밀과 풀이 같은 식을 써서 물가에서 그림자가 끊기지 않는다(고화질에서만)
export const CLOUD_GLSL = /* glsl */ `
float cloudHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloudNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), f.x), mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloudShade(vec2 wp, float t) {
  vec2 q = wp * 0.021 + t * vec2(0.03, 0.011);
  float n = cloudNoise(q) * 0.68 + cloudNoise(q * 2.4 + 7.1) * 0.32;
  return 1.0 - 0.24 * smoothstep(0.47, 0.68, n);
}
// 바람: 섬을 비스듬히 지나가는 돌풍 띠(0~1). 밀밭 물결과 나무·풀 흔들림이 함께 쓴다. 띠는 (0.87, 0.48) 쪽으로 1초에 약 4m씩 간다
float windGust(vec2 wp, float t) {
  float g = sin(dot(wp, vec2(0.36, 0.2)) - t * 1.7 + 1.3 * sin(wp.y * 0.11 + t * 0.21));
  return smoothstep(0.1, 1.0, g * 0.5 + 0.5);
}
`;

// 두 화면이 함께 쓰는 재질에 고화질에서만 셰이더 글을 더한다(patch가 고친다). 가벼운 화면의 셰이더 글과 캐시 이름은 처음 것 그대로다
export function addHighPatch(material, shared, key, patch) {
  const prev = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer);
    if (shared.hi) patch(shader);
  };
  material.customProgramCacheKey = () => (shared.hi ? `${baseKey}|${key}` : baseKey);
  shared.modal.add(material);
  return material;
}

// 바람에 펄럭이는 빨래와 깃발 줄(고화질). stage.mjs가 소품 자리를 채운다: a = (x, 바닥 y, z, 돌린 각), b = (크기, 종류 1 빨래 · 2 깃발, 0, 0)
export const FLUTTER_N = 4;
export const FLUTTER = {
  a: { value: Array.from({ length: FLUTTER_N }, () => new THREE.Vector4()) },
  b: { value: Array.from({ length: FLUTTER_N }, () => new THREE.Vector4()) },
};
// 빨래는 줄(높이 2.08, 가운데 0.07 처짐) 아래 1.3m, 깃발은 두 줄(2.88·2.25, 처짐 0.21·0.15) 아래 0.37m를 줄에서 먼 쪽일수록 크게 흔든다
const FLUTTER_GLSL = /* glsl */ `
for (int fi = 0; fi < ${FLUTTER_N}; fi++) {
  vec4 fa = uFlutA[fi];
  vec4 fb = uFlutB[fi];
  if (fb.y < 0.5) continue;
  vec2 fd = cloudW.xz - fa.xz;
  if (dot(fd, fd) > 9.0 * fb.x * fb.x) continue;
  float fc = cos(fa.w), fs = sin(fa.w);
  float lx = (fc * fd.x - fs * fd.y) / fb.x;
  float lz = (fs * fd.x + fc * fd.y) / fb.x;
  float ly = (cloudW.y - fa.y) / fb.x;
  float fz = 0.0, fx = 0.0;
  if (fb.y < 1.5) {
    float t = clamp((lx + 1.7) / 3.4, 0.0, 1.0);
    float hang = 2.078 - 0.28 * t * (1.0 - t) - ly;
    if (abs(lx) < 1.6 && abs(lz) < 0.25 && hang > 0.0 && hang < 1.32)
      fz = hang * (0.08 * sin(uTime * 2.7 + lx * 1.9) + 0.035 * sin(uTime * 5.9 + lx * 4.3 + ly * 3.1));
  } else {
    float t = clamp((lx + 2.3) / 4.6, 0.0, 1.0);
    float h1 = 2.89 - 0.84 * t * (1.0 - t) - ly;
    float h2 = 2.26 - 0.6 * t * (1.0 - t) - ly;
    float hang = (h1 > 0.0 && h1 < 0.38) ? h1 : ((h2 > 0.0 && h2 < 0.38) ? h2 : 0.0);
    if (abs(lx) < 2.22 && abs(lz) < 0.2) {
      fz = hang * 0.5 * sin(uTime * 6.3 + lx * 2.7 + ly * 2.0);
      fx = hang * 0.45 * sin(uTime * 4.3 + lx * 2.1 + 0.7);
    }
  }
  transformed.xz += fb.x * (fz * vec2(fs, fc) + fx * vec2(fc, -fs));
}`;

// 고화질 섬 재질(건물·소품·나무줄기·바위)에 더하는 것: 구름 그림자, 창·등불은 더 밝게(빛 번짐) 하고 불꽃처럼 살짝 깜박인다, 빨래·깃발 펄럭임
// 구름 그림자는 꼭짓점마다 한 번만 센다(구름 무늬가 수십 m라 점마다 세는 것과 거의 같고, 건물이 많은 화면에서 덜 무겁다)
function patchSkin(shared, shader, glow) {
  shader.uniforms.uTime = shared.uTime;
  shader.uniforms.uGlow = shared.uGlow;
  if (!glow) {
    shader.uniforms.uFlutA = FLUTTER.a;
    shader.uniforms.uFlutB = FLUTTER.b;
  }
  const vHead = glow
    ? 'varying vec2 vCloudP;'
    : `varying float vCloud;\nuniform float uTime;\nuniform vec4 uFlutA[${FLUTTER_N}];\nuniform vec4 uFlutB[${FLUTTER_N}];\n${CLOUD_GLSL}`;
  const vBody = glow ? 'vCloudP = cloudW.xz;' : `vCloud = cloudShade(cloudW.xz, uTime);\n  #ifndef USE_INSTANCING\n${FLUTTER_GLSL}\n  #endif`;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${vHead}`)
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
{
  vec4 cloudW = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    cloudW = instanceMatrix * cloudW;
  #endif
  cloudW = modelMatrix * cloudW;
  ${vBody}
}`,
    );
  const fHead = glow ? `varying vec2 vCloudP;\nuniform float uTime;\nuniform float uGlow;\n${CLOUD_GLSL}` : 'varying float vCloud;';
  const body = glow
    ? `#include <color_fragment>
{
  float ph = cloudHash(floor(vCloudP / 1.3)) * 6.2831;
  diffuseColor.rgb *= uGlow * (0.93 + 0.07 * (0.6 * sin(uTime * 7.3 + ph) + 0.4 * sin(uTime * 12.1 + ph * 1.7)));
}`
    : '#include <color_fragment>\ndiffuseColor.rgb *= vCloud;';
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${fHead}`).replace('#include <color_fragment>', body);
}

const FinalShader = {
  name: 'IslandFinal',
  uniforms: {
    tDiffuse: { value: null },
    toneMappingExposure: { value: LOOK.exposure },
    uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 768) },
    uBlur: { value: LOOK.grade.blur },
    uTopBlur: { value: LOOK.grade.topBlur },
    uFocus: { value: LOOK.grade.focus },
    uSat: { value: LOOK.grade.saturation },
    uContrast: { value: LOOK.grade.contrast },
    uVig: { value: LOOK.grade.vignette },
    uOlive: { value: LOOK.grade.olive },
    uWarm: { value: new THREE.Vector3(...LOOK.grade.warm) },
    uCool: { value: new THREE.Vector3(...LOOK.grade.cool) },
    uLift: { value: new THREE.Vector3(...LOOK.grade.lift) },
    uRush: { value: 0 },
    uVanish: { value: new THREE.Vector2(0.5, 0.5) }, // 달려가는 쪽이 화면에서 모이는 점
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexel;
    uniform float uBlur, uTopBlur, uFocus, uSat, uContrast, uVig, uOlive;
    uniform vec3 uWarm, uCool, uLift;
    uniform float uRush;
    uniform vec2 uVanish;
    varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // 위아래 가장자리만 살짝 흐리게(작은 모형처럼)
      // 위쪽(수평선과 먼 바다)은 또렷하게 두고 아래쪽만 제대로 흐린다
      float dy = vUv.y - uFocus;
      float k = smoothstep(0.3, 0.6, abs(dy)) * uBlur * (dy > 0.0 ? uTopBlur : 1.0);
      if (k > 0.02) {
        vec2 r = uTexel * k * 2.2;
        c += texture2D(tDiffuse, vUv + r * vec2(1.0, 0.0)).rgb + texture2D(tDiffuse, vUv + r * vec2(-1.0, 0.0)).rgb
           + texture2D(tDiffuse, vUv + r * vec2(0.0, 1.0)).rgb + texture2D(tDiffuse, vUv + r * vec2(0.0, -1.0)).rgb
           + texture2D(tDiffuse, vUv + r * vec2(0.7, 0.7)).rgb + texture2D(tDiffuse, vUv + r * vec2(-0.7, 0.7)).rgb
           + texture2D(tDiffuse, vUv + r * vec2(0.7, -0.7)).rgb + texture2D(tDiffuse, vUv + r * vec2(-0.7, -0.7)).rgb;
        c /= 9.0;
      }
      // 빠를 때: 가운데는 또렷하게 두고 가장자리만 달리는 쪽으로 번지게
      float m = uRush * smoothstep(0.3, 0.62, length(vUv - 0.5));
      if (m > 0.001) {
        vec2 d = vUv - uVanish;
        vec2 r = d / max(length(d), 0.35) * m;
        float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); // 점마다 조금씩 어긋나게 읽어 겹쳐 보이는 줄을 없앤다
        for (int i = 0; i < 12; i++) c += texture2D(tDiffuse, vUv - r * (float(i) + jit) / 12.0).rgb;
        c /= 13.0;
      }
      c = ACESFilmicToneMapping(c);
      // 색 다듬기는 눈에 보이는 색(감마)에서 한다. 빛 값에서 하면 어두운 색이 0으로 꺼져 형광빛이 된다.
      c = sRGBTransferOETF(vec4(clamp(c, 0.0, 1.0), 1.0)).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5;
      // 밝은 곳은 따뜻하게, 어두운 곳은 푸르게(낮게 든 아침 해 사진처럼). 가장 어두운 곳은 푸르스름하게 조금 띄운다
      float lum = dot(clamp(c, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
      c *= mix(uCool, uWarm, smoothstep(0.12, 0.8, lum));
      c += uLift * (1.0 - lum);
      // 형광 초록을 올리브 쪽으로
      float neon = clamp(c.g - max(c.r, c.b) - 0.12, 0.0, 1.0);
      c.g -= neon * uOlive * 0.5;
      c.r += neon * uOlive * 0.3;
      vec2 q = vUv - 0.5;
      c *= 1.0 - uVig * dot(q, q) * 1.5;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

function makeSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizon: { value: new THREE.Color(LOOK.dome.horizon) },
      uLow: { value: new THREE.Color(LOOK.dome.low) },
      uMid: { value: new THREE.Color(LOOK.dome.mid) },
      uGain: { value: LOOK.dome.gain },
      uTop: { value: new THREE.Color(LOOK.dome.top) },
      uSunDir: { value: new THREE.Vector3(...LOOK.sun.dir).normalize() },
      uSun: { value: new THREE.Color(LOOK.sun.color) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = projectionMatrix * vec4(p.xyz, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon, uLow, uMid, uTop, uSunDir, uSun;
      uniform float uGain;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        // 해 쪽 수평선은 크림빛 띠가 조금 더 높이 올라온다
        float az = pow(max(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz)), 0.0), 3.0);
        vec3 c = mix(uHorizon, uLow, smoothstep(0.0, 0.035 + 0.05 * az, h));
        c = mix(c, uMid, smoothstep(0.03, 0.2, h));
        c = mix(c, uTop, smoothstep(0.18, 0.7, h));
        c *= uGain;
        float s = max(dot(d, uSunDir), 0.0);
        c += uSun * (pow(s, 24.0) * 0.35 + pow(s, 400.0) * 2.5);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), material);
  mesh.scale.setScalar(900);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// 고화질 하늘: 수평선은 따뜻한 흰빛, 해 쪽 수평선에는 넓은 노을빛이 번지고, 위로 갈수록 파랗다(가벼운 화면은 위 makeSky 그대로)
function makeSkyHigh() {
  const D = LOOK.hi.dome;
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizon: { value: new THREE.Color(D.horizon) },
      uLow: { value: new THREE.Color(D.low) },
      uMid: { value: new THREE.Color(D.mid) },
      uTop: { value: new THREE.Color(D.top) },
      uHaze: { value: new THREE.Color(D.haze) },
      uGain: { value: D.gain },
      uSunDir: { value: new THREE.Vector3(...LOOK.hi.sun.dir).normalize() },
      uSun: { value: new THREE.Color(LOOK.hi.sun.color) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = projectionMatrix * vec4(p.xyz, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon, uLow, uMid, uTop, uHaze, uSunDir, uSun;
      uniform float uGain;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        float az = max(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz)), 0.0);
        // 해 쪽은 따뜻한 띠가 더 높이 올라온다
        vec3 c = mix(uHorizon, uLow, smoothstep(0.0, 0.05 + 0.1 * az * az * az, h));
        c = mix(c, uMid, smoothstep(0.04, 0.26, h));
        c = mix(c, uTop, smoothstep(0.22, 0.8, h));
        // 해 쪽 하늘에 넓게 번지는 노을빛(먼 곳 빛 번짐)
        c = mix(c, uHaze, pow(az, 5.0) * (1.0 - smoothstep(0.0, 0.38, h)) * 0.6);
        c *= uGain;
        float s = max(dot(d, uSunDir), 0.0);
        c += uSun * (pow(s, 8.0) * 0.1 + pow(s, 48.0) * 0.3 + pow(s, 600.0) * 3.0);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function isSoftware(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    return /swiftshader|llvmpipe|software|basic render/i.test(name) ? name : '';
  } catch {
    return '';
  }
}

export function createLook(canvas, wanted = 'auto') {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  } catch (cause) {
    throw Object.assign(new Error('이 기기에서는 3D 화면(WebGL)을 켤 수 없어요.', { cause }), { code: 'no-webgl' });
  }
  const gl = renderer.getContext();
  if (!gl || gl.isContextLost?.()) throw Object.assign(new Error('이 기기에서는 3D 화면(WebGL)을 켤 수 없어요.'), { code: 'no-webgl' });
  const software = isSoftware(gl);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  renderer.setClearColor(LOOK.dome.mid, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(LOOK.fog.color, LOOK.fog.player);
  const camera = new THREE.PerspectiveCamera(36, 4 / 3, 0.5, 1200);

  const sunDir = new THREE.Vector3(...LOOK.sun.dir).normalize();
  const sun = new THREE.DirectionalLight(LOOK.sun.color, LOOK.sun.power);
  sun.castShadow = true;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.07;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(LOOK.sky.color, LOOK.sky.ground, LOOK.sky.power);
  const fill = new THREE.DirectionalLight(LOOK.fill.color, LOOK.fill.power);
  fill.position.set(...LOOK.fill.dir).multiplyScalar(100);
  scene.add(hemi, fill);
  const sky = makeSky();
  scene.add(sky);
  const skyLight = sky.material;
  const skyHigh = makeSkyHigh();

  // 꾸민 재질들이 함께 쓰는 값(시간, 빛)
  const shared = {
    uTime: { value: 0 },
    uSway: { value: 1 },
    uFoot: { value: [new THREE.Vector3(), new THREE.Vector3()] }, // 주인공이 선 자리와 조금 늦게 따라오는 자리(x, z, 누르는 세기): 지나가면 풀이 눕는다
    uSunDir: { value: sunDir.clone() },
    uSunCol: { value: new THREE.Color(LOOK.sun.color).multiplyScalar(LOOK.sun.power / Math.PI) },
    uAmbCol: { value: new THREE.Color(LOOK.sky.color).multiplyScalar(LOOK.sky.power / Math.PI) },
    uGroundCol: { value: new THREE.Color(LOOK.sky.ground).multiplyScalar(LOOK.sky.power / Math.PI) },
    uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, // 주인공이 가려질 때 뚫는 창: 화면 x, y, 반지름(픽셀), 깊이
    uNear: { value: 0 }, // 카메라가 건물이나 나무 속에 들어가면 이 거리(m)보다 가까운 쪽을 비운다. 0이면 끔
    uGlow: { value: LOOK.hi.glow }, // 고화질 창·등불 밝기 배수(고화질 재질만 쓴다)
    // 두 화면이 함께 쓰는 재질 가운데, 고화질에서만 셰이더 글을 더 붙이는 것들(바꿀 때 다시 짓는다). hi는 지금 고화질인지
    hi: false,
    modal: new Set(),
    hiSkin: (shader, glow) => patchSkin(shared, shader, glow), // isle.mjs의 고화질 섬 재질이 부른다
  };

  // 화면마다 빛 값을 고른다. 가벼운 화면은 처음부터 쓰던 값 그대로다
  function applyLights(next) {
    const v = next === 'high' ? LOOK.hi : LOOK;
    sunDir.set(...v.sun.dir).normalize();
    sun.color.set(v.sun.color);
    sun.intensity = v.sun.power;
    sun.shadow.radius = next === 'high' ? LOOK.hi.shadowRadius : 2.2;
    hemi.color.set(v.sky.color);
    hemi.groundColor.set(v.sky.ground);
    hemi.intensity = v.sky.power;
    fill.color.set(v.fill.color);
    fill.intensity = v.fill.power;
    fill.position.set(...v.fill.dir).multiplyScalar(100);
    scene.fog.color.set(v.fog.color);
    shared.uSunDir.value.copy(sunDir);
    shared.uSunCol.value.set(v.sun.color).multiplyScalar(v.sun.power / Math.PI);
    shared.uAmbCol.value.set(v.sky.color).multiplyScalar(v.sky.power / Math.PI);
    shared.uGroundCol.value.set(v.sky.ground).multiplyScalar(v.sky.power / Math.PI);
    sky.material = next === 'high' ? skyHigh : skyLight;
    if (shared.hi !== (next === 'high')) {
      shared.hi = next === 'high';
      for (const m of shared.modal) m.needsUpdate = true;
    }
  }
  // 낮(0)에서 해 질 녘(1)으로
  function dusk(t, when = 'eve') {
    applyLights(mode);
    const v = mode === 'high' ? LOOK.hi : LOOK;
    const c = new THREE.Color();
    const E = LOOK[when];
    const mix = (a, b) => a + (b - a) * t;
    for (const [light, to] of [[sun, E.sun], [hemi, E.sky], [fill, E.fill]]) {
      light.color.lerp(c.set(to.color), t);
      light.intensity = mix(light.intensity, to.power);
    }
    hemi.groundColor.lerp(c.set(E.sky.ground), t);
    scene.fog.color.lerp(c.set(E.fog), t);
    shared.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
    shared.uAmbCol.value.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI);
    shared.uGroundCol.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity / Math.PI);
    const u = sky.material.uniforms;
    for (const [key, at] of [['uHorizon', 'horizon'], ['uLow', 'low'], ['uMid', 'mid'], ['uTop', 'top'], ['uHaze', 'haze']]) u[key]?.value.set(v.dome[at] ?? E.dome[at]).lerp(c.set(E.dome[at]), t);
  }
  // 고화질 안개: 보는 방식마다 정한 값(LOOK.hi.fog)으로 옮긴다. world.mjs는 가벼운 화면 값 사이를 오가며 알려 준다
  function hiFog(d) {
    const a = LOOK.fog;
    const b = LOOK.hi.fog;
    if (d <= a.map) return (d * b.map) / a.map;
    if (d <= a.island) return b.map + ((d - a.map) / (a.island - a.map)) * (b.island - b.map);
    if (d <= a.player) return b.island + ((d - a.island) / (a.player - a.island)) * (b.player - b.island);
    return (d * b.player) / a.player;
  }

  let mode = 'light';
  let composer = null;
  let bloom = null;
  let final = null;
  let width = 1;
  let height = 1;
  let shadowFit = { x: 0, z: 0, r: 60 };

  function buildComposer() {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 384), LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold);
    composer.addPass(bloom);
    final = new ShaderPass(FinalShader);
    final.material.toneMapped = false;
    composer.addPass(final);
  }

  function applySize() {
    const cap = mode === 'high' ? LOOK.dpr.high : LOOK.dpr.light;
    const ratio = Math.min(globalThis.devicePixelRatio || 1, cap);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      final.uniforms.uTexel.value.set(1 / (width * ratio), 1 / (height * ratio));
    }
  }

  // 고화질은 해가 낮아 그림자 상자가 땅에 더 길게 눕는다. 해 쪽 길이를 줄여 땅에서 덮는 넓이(그림자를 그리는 세모 수)를 예전과 같게 한다
  const sinUp = (d) => d[1] / Math.hypot(d[0], d[1], d[2]);
  const hiLean = sinUp(LOOK.hi.sun.dir) / sinUp(LOOK.sun.dir);
  function fitShadow(x, z, r) {
    shadowFit = { x, z, r };
    const cam = sun.shadow.camera;
    const size = sun.shadow.mapSize.x;
    const v = mode === 'high' ? r * hiLean : r;
    // 그림자가 떨리지 않게 칸에 맞춰 옮긴다
    const step = (r * 2) / size;
    const sx = Math.round(x / step) * step;
    const sz = Math.round(z / step) * step;
    sun.target.position.set(sx, 0, sz);
    sun.position.set(sx + sunDir.x * 160, sunDir.y * 160, sz + sunDir.z * 160);
    if (cam.right !== r || cam.top !== v) {
      cam.left = -r;
      cam.right = r;
      cam.top = v;
      cam.bottom = -v;
      cam.near = 20;
      cam.far = 330;
      cam.updateProjectionMatrix();
    }
    sun.target.updateMatrixWorld();
    if (mode === 'light') renderer.shadowMap.needsUpdate = true;
  }

  function setMode(next) {
    mode = next === 'high' ? 'high' : 'light';
    const size = mode === 'high' ? LOOK.shadow.high : LOOK.shadow.light;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    renderer.shadowMap.autoUpdate = mode === 'high';
    renderer.shadowMap.needsUpdate = true;
    shared.uSway.value = mode === 'high' ? 1 : 0;
    if (mode === 'high') {
      if (!composer) {
        try {
          buildComposer();
        } catch (error) {
          console.warn('후처리를 만들지 못해 건너뛰어요', error);
          composer = null;
        }
      }
      renderer.toneMapping = composer ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    } else {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
    renderer.toneMappingExposure = mode === 'high' ? LOOK.exposure : LOOK.exposureLight;
    applyLights(mode);
    applySize();
    fitShadow(shadowFit.x, shadowFit.z, shadowFit.r);
    return mode;
  }

  return {
    renderer,
    scene,
    camera,
    sun,
    hemi,
    sky,
    shared,
    sunDir,
    software,
    get mode() {
      return mode;
    },
    start() {
      return setMode(wanted === 'high' || wanted === 'light' ? wanted : software ? 'light' : 'high');
    },
    setMode,
    dusk,
    fitShadow,
    staleShadow() {
      renderer.shadowMap.needsUpdate = true;
    },
    resize(w, h) {
      width = Math.max(1, Math.floor(w));
      height = Math.max(1, Math.floor(h));
      applySize();
    },
    // air: 하늘길. 음수로 넘기면 방향마다 색이 갈린다(맨 위 fogTone)
    setFog(density, air) {
      scene.fog.density = mode === 'high' ? hiFog(density) * (air ? -1 : 1) : density;
    },
    // 빠른 느낌(0~1)과 달리는 방향. 카메라 자리를 정한 뒤에 부른다. 고화질에서만 보인다
    setRush(k, head) {
      if (!final) return;
      final.uniforms.uRush.value = k * LOOK.hi.rush;
      if (!k) return;
      const p = new THREE.Vector3(Math.sin(head), 0, Math.cos(head)).multiplyScalar(100).add(camera.position).project(camera);
      final.uniforms.uVanish.value.set(p.x, p.y).clampLength(0, 8).multiplyScalar(0.5).addScalar(0.5);
    },
    bufferSize(target) {
      return renderer.getDrawingBufferSize(target);
    },
    setFocus(v) {
      if (final) final.uniforms.uFocus.value = v;
    },
    setBlur(on) {
      if (final) final.uniforms.uBlur.value = on ? LOOK.grade.blur : 0;
    },
    // 첫 장을 그리기 전에 셰이더를 한꺼번에 준비시킨다. 하나씩 기다리면 화면이 1초 넘게 굳는다. 못 기다리면 그냥 그린다
    warm() {
      if (mode === 'high' && composer) return null; // 후처리 버퍼에 그릴 때는 셰이더가 달라 미리 만든 것을 못 쓴다
      return Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))]);
    },
    render(dt) {
      renderer.info.reset();
      if (mode === 'high' && composer) composer.render(dt);
      else renderer.render(scene, camera);
    },
    dispose() {
      composer?.dispose?.();
      bloom?.dispose?.();
      sun.shadow.map?.dispose();
      sky.geometry.dispose();
      skyLight.dispose();
      skyHigh.dispose();
      renderer.dispose();
    },
  };
}
