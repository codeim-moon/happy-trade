// 숲과 산 고장의 체험 모형: 지붕 고치기(소나무 판자, 망치, 연장 상자)와 산속 음악회(실로폰, 채, 소나무). 바닥 가운데가 원점, 앞이 +z.
import { THREE, PAL, MAT, orb, torus, drum, at, lerp, rngOf } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, group, bar } from './hands-kit.mjs';
import { hull, tube, wash, step, tone, along } from './hands-farm.mjs';
import { dye, grainTop, ramp, strew, nub } from './hands-lunch.mjs';

const { sin, cos, abs, PI } = Math;
const TAU = PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ── 지붕 고치기 ───────────────────────────────────────────────────────
// 지붕 면: 처마에서 용마루까지 비스듬한 판. 구멍 셋에 새 판자를 끼운다
export const ROOF = { angle: 0.72, y: 0.62, z: 0.78, len: 1.62, w: 3.1, plank: [0.7, 0.05, 0.5] };
// 지붕 면 위의 자리: x, 처마에서 올라간 거리 v, 면에서 뜬 높이
export const onRoof = (x, v, up = 0) => V(x, ROOF.y + v * sin(ROOF.angle) + up * cos(ROOF.angle), ROOF.z - v * cos(ROOF.angle) + up * sin(ROOF.angle));
export const GAPS = [[-0.68, 0.86], [0.66, 0.54]]; // [x, v]
const OLD = ['#A98A66', '#9C7C59', '#B4966F', '#8D704F', '#77593C'];
const PINE = ['#F2C98C', '#EBBE7C', '#F6D39C', '#E3B06C', '#C98F52'];
// 널 한 장(가운데가 원점): 결이 보이는 윗면과 둥근 모서리
const board = (w, h, d, tones, seed, lite, knot = false) => {
  const l = [p(cbox(w, h, d, 0.014), tones[seed % 3], 0.2, 0.02, seed), at(grainTop(w / 2 - 0.012, d / 2 - 0.012, 0.012, h / 2 + 0.0006, { rows: lite ? 5 : 9, cols: lite ? 3 : 6, tones, seed }), 0, 0, 0)];
  if (knot && !lite) for (const [x, z, r] of [[w * 0.22, -d * 0.16, 0.02], [-w * 0.3, d * 0.22, 0.014]]) l.push(flat(at(new THREE.CircleGeometry(r, 12), x, h / 2 + 0.0012, z, { rx: -PI / 2, s: [1.5, 1, 1] }), '#A8713C'), flat(at(new THREE.CircleGeometry(r * 0.5, 10), x, h / 2 + 0.0018, z, { rx: -PI / 2, s: [1.5, 1, 1] }), '#7E4E26'));
  return l;
};
export const pinePlank = (seed = 1, lite = false) => mesh(board(...ROOF.plank, PINE, seed, lite, true));
export function oldRoof(lite = false) {
  const { angle, w, len } = ROOF;
  const rand = rngOf(8);
  const l = [];
  const lay = (g, x, v, up, ry = 0) => { const o = onRoof(x, v, up); return at(at(g, 0, 0, 0, { ry }), o.x, o.y, o.z, { rx: angle }); };
  // 속: 어두운 바닥널과 서까래
  l.push(lay(flat(cbox(w - 0.12, 0.03, len - 0.06, 0.01), '#3B2A20'), 0, len / 2, -0.13));
  for (let i = 0; i < 9; i++) l.push(lay(p(cbox(0.075, 0.08, len + 0.1, 0.02), '#7A5636', 0.2, 0.03, i), (i - 4) * 0.37, len / 2, -0.075));
  // 묵은 널: 줄마다 어긋나게 겹쳐 잇는다. 구멍 자리는 비운다
  const rows = 5;
  const step1 = len / rows;
  for (let r = 0; r < rows; r++) {
    const v = (r + 0.5) * step1;
    let x = -w / 2;
    let i = 0;
    while (x < w / 2 - 0.05) {
      const wide = Math.min(w / 2 - x, 0.27 + rand() * 0.12);
      const c = x + wide / 2;
      const hole = GAPS.some(([gx, gv]) => abs(gx - c) < 0.13 + wide / 2 && abs(gv - v) < 0.16);
      if (!hole) board(wide - 0.014, 0.034, step1 * 1.32, OLD, r * 20 + i + 1, true).forEach((g) => l.push(lay(at(g, 0, 0, 0, { rx: 0.075 }), c, v + 0.02, 0.012 + rand() * 0.008, (rand() - 0.5) * 0.04)));
      x += wide;
      i++;
    }
  }

  // 용마루, 처마 끝, 벽과 창
  const top = onRoof(0, len, 0.05);
  l.push(p(tube(lite ? 8 : 18, lite ? 8 : 12, (t) => [(t - 0.5) * (w + 0.16), top.y, top.z], (t) => (t === 0 || t === 1 ? 0 : 0.095 + 0.008 * sin(t * 40))), '#8A6642', 0.3, 0.04));
  const eave = onRoof(0, 0, -0.07);
  l.push(p(at(cbox(w + 0.06, 0.12, 0.06, 0.02), 0, eave.y, eave.z + 0.03), '#7A5636', 0.2));
  l.push(p(at(cbox(w - 0.4, ROOF.y, 0.08, 0.02), 0, ROOF.y / 2 - 0.03, 0.4), '#E9D6B0', 0.3));
  for (const x of [-1.33, -0.45, 0.45, 1.33]) l.push(p(at(cbox(0.1, ROOF.y, 0.12, 0.025), x, ROOF.y / 2 - 0.03, 0.42), '#7A5636', 0.25));
  // 이끼
  if (!lite) l.push(strew(nub(5, { dark: 0.8 }), Array.from({ length: 150 }, (_, i) => {
    const [x, v] = [-1.4 + 0.5 * (i % 3) + rand() * 0.4 + (i % 2) * 1.3, 0.06 + rand() * 0.24 + (i % 5 === 0 ? 0.9 : 0)];
    return { at: onRoof(x, v, 0.032), up: V(0, cos(angle), sin(angle)), s: [0.016, 0.02, 0.016], color: ['#7DA24C', '#94B85A', '#668B40'][i % 3] };
  })));
  return mesh(l);
}
// 장도리: 자루 끝이 아래, 머리가 위. 치는 면은 -x. 손잡이 가운데가 원점
export function clawHammer() {
  const steel = '#AEB9C2';
  return mesh([
    p(hull(12, 12, (t, a) => { const [y, r] = along([[-0.24, 0], [-0.238, 0.03], [-0.2, 0.034], [-0.06, 0.027], [0.08, 0.023], [0.24, 0.024], [0.3, 0.02], [0.3, 0]], t); return [cos(a) * Math.max(0, r) * 1.25, y, sin(a) * Math.max(0, r)]; }), '#D59A55', 0.16),
    p(hull(6, 12, (t, a) => { const [y, r] = [[-0.246, 0], [-0.244, 0.036], [-0.2, 0.04], [-0.09, 0.036], [-0.075, 0.033], [-0.075, 0]][Math.round(t * 5)]; return [cos(a) * r * 1.22, y, sin(a) * r]; }), '#3F4754', 0.2),
    p(at(cbox(0.1, 0.085, 0.075, 0.02), 0, 0.27, 0), steel, 0.24), p(at(drum(0.034, 0.042, 0.1, { seg: 16, bevel: 0.008 }), -0.09, 0.27, 0, { rz: PI / 2 }), steel, 0.2), p(at(drum(0.05, 0.05, 0.045, { seg: 18, bevel: 0.012 }), -0.15, 0.27, 0, { rz: PI / 2 }), '#C9D2D9', 0.2),
    ...[1, -1].map((s) => p(tube(8, 7, (t) => [0.04 + 0.17 * t, 0.285 - 0.09 * t * t, s * (0.014 + 0.026 * t)], (t) => 0.024 * (1 - 0.75 * t)), steel, 0.2)),
  ], MAT.glossy);
}
export const ironNail = () => mesh([p(at(drum(0.034, 0.03, 0.016, { seg: 12, bevel: 0.005 }), 0, 0.09, 0), '#8D98A2', 0.2), p(at(new THREE.CylinderGeometry(0.0105, 0.0105, 0.1, 7), 0, 0.04, 0), '#7A858F', 0.1)], MAT.glossy);
// 손잡이가 달린 나무 연장 상자. 톱과 접자가 꽂혀 있다
export function toolBox(lite = false) {
  const [w, h, d] = [0.86, 0.26, 0.4];
  const l = [p(at(cbox(w - 0.02, 0.03, d - 0.02, 0.008), 0, 0.03, 0), '#A06A3C', 0.1)];
  for (const s of [1, -1]) {
    l.push(...board(w, 0.03, h, [...PINE.slice(0, 3).map((c) => tone(c, 0.9)), '#D9A55F', '#B97F45'], 5 + s, lite).map((g) => at(g, 0, h / 2 + 0.01, s * (d / 2 - 0.015), { rx: s * PI / 2 })));
    // 옆널: 위가 뾰족하게 올라가 손잡이를 받친다
    const side = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [d / 2, h], [0.07, 0.5], [-0.07, 0.5], [-d / 2, h]].map(([x, y]) => new THREE.Vector2(x, y)));
    l.push(p(at(new THREE.ExtrudeGeometry(side, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), s * (w / 2) - 0.015, 0.01, 0, { ry: PI / 2 }), '#E3B372', 0.2));
    for (const z of [0.13, -0.13]) l.push(flat(at(orb(0.011, 7, 5), s * (w / 2 + 0.022), 0.06, z, { s: [0.5, 1, 1] }), '#6B4A2A'));
  }
  l.push(p(bar([-w / 2, 0.45, 0], [w / 2, 0.45, 0], 0.026, { seg: 12 }), '#8B5830', 0.1));
  // 접자와 톱
  l.push(p(at(cbox(0.05, 0.34, 0.012, 0.004), 0.3, 0.27, 0.08, { rz: -0.24 }), '#F6C445', 0.08), ...[0, 1, 2, 3, 4].map((i) => flat(at(cbox(0.022, 0.005, 0.004, 0.001), 0.3 + 0.01 + i * 0.012, 0.2 + i * 0.052, 0.088, { rz: -0.24 }), '#5A4634')));
  l.push(p(at(sheet(1, 1, (u, v) => [lerp(-0.055, 0.055, u) * (1 - v * 0.45), v * 0.36, 0], { both: true }), 0.1, 0.22, -0.1, { rz: 0.25 }), '#C3CDD4', 0.2), p(at(torus(0.05, 0.018, 14, 6), 0.02, 0.56, -0.1, { s: [1, 0.8, 1] }), '#C75B3C', 0.1));
  return mesh(l);
}
// 나무 그루터기(연장 상자를 올려 둔다). 높이 0.3
export function stump(r = 0.5) {
  const ring = (k, c) => flat(at(new THREE.CircleGeometry(r * k, 26), 0, 0.301 + (1 - k) * 0.002, 0, { rx: -PI / 2, s: [1.12, 1, 1] }), c);
  return mesh([p(hull(4, 22, (t, a) => { const [y, k] = [[0, 0], [0.002, 1.12], [0.12, 1.03], [0.29, 1], [0.3, 0.97]][Math.round(t * 4)]; const q = r * k * (1 + 0.035 * sin(a * 9)); return [cos(a) * q * 1.12, y, sin(a) * q]; }), '#8B5F3C', 0.4, 0.05), ring(0.97, '#7A5030'), ring(0.92, '#E2B77E'), ring(0.74, '#CF9E62'), ring(0.7, '#E2B77E'), ring(0.5, '#CF9E62'), ring(0.46, '#E6BE88'), ring(0.25, '#CF9E62'), ring(0.21, '#E2B77E')]);
}
// 톱질 받침 위에 새 판자를 올려 둔다
export function sawBench(w = 2.5) {
  const l = [p(at(cbox(w, 0.08, 0.2, 0.02), 0, 0.3, 0), '#B87F4C', 0.2)];
  for (const x of [-w / 2 + 0.22, w / 2 - 0.22]) for (const s of [1, -1]) l.push(p(bar([x, 0.3, 0], [x + 0.06 * Math.sign(x), 0, s * 0.2], 0.032, { seg: 7 }), '#A06A3C', 0.2));
  return mesh(l);
}

// ── 산속 음악회 ───────────────────────────────────────────────────────
export const KEYS = Array.from({ length: 8 }, (_, i) => ({ x: (i - 3.5) * 0.345, len: 0.98 - i * 0.05 }));
const RAINBOW = ['#E8574A', '#F0873E', '#F6C445', '#7DBE58', '#45B0A6', '#4C93D9', '#7A72CE', '#D671B0'];
export const keyColor = (i) => RAINBOW[i];
// 실로폰 건반 하나: 둥근 모서리, 양 끝의 못, 밝은 줄. 가운데가 원점
export function toneBar(i, lite = false) {
  const { len } = KEYS[i];
  const c = RAINBOW[i];
  const skin = hull(lite ? 6 : 12, lite ? 12 : 20, (t, a) => {
    const f = (v, e) => Math.sign(v) * abs(v) ** e;
    const k = sin(t * PI) ** 0.3;
    return [f(cos(a), 0.4) * 0.148 * k, f(-cos(t * PI), 0.5) * 0.032, f(sin(a), 0.3) * (len / 2) * k];
  });
  const l = [p(skin, tone(c, 1.06), 0.24, 0.006)];
  for (const s of [1, -1]) l.push(p(at(orb(0.024, 12, 7), 0, 0.034, s * (len / 2 - 0.13), { s: [1, 0.5, 1] }), '#F4EFE2', 0.2), p(at(torus(0.026, 0.006, 14, 5), 0, 0.034, s * (len / 2 - 0.13), { rx: PI / 2 }), tone(c, 0.7), 0));
  return mesh(l, MAT.glossy);
}
export function xyloFrame(lite = false) {
  const l = [];
  const half = 1.42;
  for (const s of [1, -1]) {
    // 건반을 받치는 비스듬한 두 줄과 펠트
    const z = (x) => s * (0.49 - 0.13 - (x / 0.345 + 3.5) * 0.025);
    l.push(p(tube(lite ? 6 : 12, 10, (t) => { const x = lerp(-half, half, t); return [x, 0.6, z(x)]; }, (t) => (t === 0 || t === 1 ? 0 : 0.062)), '#C98A4E', 0.24, 0.02));
    l.push(p(tube(6, 7, (t) => { const x = lerp(-half + 0.05, half - 0.05, t); return [x, 0.662, z(x)]; }, () => 0.017), '#C94F45', 0.1));
  }
  for (const s of [1, -1]) {
    l.push(p(at(cbox(0.12, 0.16, s > 0 ? 0.72 : 1.06, 0.04), s * half, 0.6, 0), '#B47640', 0.24, 0.02));
    for (const z of [0.24, -0.24]) l.push(p(bar([s * half, 0.56, z], [s * (half + 0.03), 0, z * 1.25], 0.05, { seg: 9 }), '#A06A3C', 0.24));
  }
  return mesh(l);
}
// 채: 나무 자루와 둥근 머리. 머리가 원점
export const mallet = (color = '#E8574A') => {
  const g = mesh([p(at(orb(0.078, 18, 12), 0, 0, 0), color, 0.24), p(tube(6, 8, (t) => [0.06 * t, 0.05 + 0.3 * t, 0.06 + 0.62 * t], (t) => 0.017 + 0.007 * t), '#E3B372', 0.1), p(at(orb(0.03, 10, 7), 0.06, 0.35, 0.68), '#C98A4E', 0.1)], MAT.glossy);
  return g;
};
// 날아오르는 음표
export const noteMark = (color) => mesh([flat(at(orb(0.065, 14, 9), -0.05, 0, 0, { s: [1.2, 0.85, 0.5], rz: 0.35 }), color), flat(at(cbox(0.02, 0.27, 0.025, 0.006), 0.018, 0.13, 0), color), flat(tube(8, 6, (t) => along([[0.018, 0.26, 0], [0.07, 0.2, 0], [0.11, 0.15, 0], [0.09, 0.08, 0]], t), (t) => 0.02 * (1 - 0.7 * t)), color)], MAT.toy);
// 산속의 소나무: 층층이 늘어진 가지. 키 h
export function pineTree(h = 2, seed = 1, lite = false) {
  const rand = rngOf(seed);
  const l = [p(tube(8, 9, (t) => [0.02 * sin(t * 4 + seed), t * h * 0.9, 0], (t) => 0.075 * (1 - 0.8 * t) * h * 0.55), '#9A5F3C', 0.3, 0.05, seed)];
  const tiers = 5;
  const [N, M] = lite ? [4, 14] : [7, 30];
  for (let k = 0; k < tiers; k++) {
    const [y, r] = [h * (0.3 + k * 0.145), h * (0.31 - k * 0.052)];
    const ph = rand() * 6;
    const skirt = hull(N, M, (t, a) => {
      const wave = 1 + 0.12 * sin(a * 7 + ph) + 0.06 * sin(a * 13 + ph * 2);
      const q = t < 0.75 ? t / 0.75 : 1 - (t - 0.75) / 0.25; // 겉을 내려갔다가 속으로 접힌다
      const rr = r * (t < 0.75 ? q ** 0.85 : q * 0.95) * wave;
      return [cos(a) * rr, y + h * 0.24 * (1 - (t < 0.75 ? q : 0.86 + 0.14 * q)) - 0.035 * h * abs(sin(a * 3.5 + ph)) * q, sin(a) * rr, 0];
    });
    l.push(wash(wash(p(skirt, '#3E7F45', 0.36, 0.05, seed + k), '#7FB857', (x, yy, z, nx, ny) => 0.42 * step(0.35, 0.95, ny)), '#1F4F33', (x, yy, z, nx, ny) => 0.7 * step(0, -0.5, ny)));
  }
  return mesh(l);
}
