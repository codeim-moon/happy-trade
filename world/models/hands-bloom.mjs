// 꽃밭 쓸기(코스모스, 물뿌리개, 화분)와 무늬 찍기(티셔츠, 도장)의 모형. 바닥 가운데가 원점, 앞이 +z.
import { THREE, PAL, MAT, orb, torus, drum, at, lerp, rngOf } from '../kit.mjs';
import { cbox, sheet, poly } from './parts.mjs';
import { p, flat, mesh, group, bar } from './hands-kit.mjs';
import { hull, tube, wash, step, tone, along, leaf } from './hands-farm.mjs';


const { sin, cos, abs, sqrt, PI } = Math;
const TAU = PI * 2;

// ── 코스모스 ──────────────────────────────────────────────────────────
export const COSMOS = ['#F08FB4', '#FBEFF4', '#D9568F', '#F7B6CF', '#E873A6'];
// 꽃 한 송이(위를 본다): 끝이 톱니처럼 갈라진 넓은 꽃잎 여덟 장과 노란 꽃술
function blossom(color, r, lite) {
  const l = [];
  for (let i = 0; i < 8; i++) {
    const petal = sheet(lite ? 2 : 4, lite ? 2 : 4, (u, v) => {
      const wide = r * (0.1 + 0.36 * sin(Math.min(1, v * 1.15) * PI * 0.55)); // 끝이 넓다
      const tip = v > 0.95 ? r * 0.06 * cos(u * PI * 4) : 0;
      return [(u - 0.5) * 2 * wide, 0.12 * r * sin(v * PI) - 0.1 * r * v * v + 0.05 * r * cos((u - 0.5) * PI * 2), r * (0.1 + 0.9 * v) + tip];
    }, { both: true });
    l.push(wash(p(at(petal, 0, (i % 2) * 0.006, 0, { ry: (i / 8) * TAU }), color, 0.06), tone(color, 0.72), (x, y, z) => 0.8 * step(r * 0.45, 0, sqrt(x * x + z * z))));
  }
  l.push(p(at(orb(r * 0.21, lite ? 8 : 12, lite ? 4 : 7), 0, r * 0.05, 0, { s: [1, 0.6, 1] }), '#F5B82E', 0.24));
  return l;
}
// 코스모스 한 포기: 가는 줄기, 실 같은 잎, 앞을 보는 꽃 한 송이와 작은 꽃 하나. 키 h
export function cosmos(i = 0, h = 0.62, lite = false) {
  const rand = rngOf(i + 3);
  const lean = (rand() - 0.5) * 0.16;
  const stem = (t) => [lean * t * t, h * t, 0.04 * sin(t * PI)];
  const l = [p(tube(lite ? 3 : 6, 5, stem, (t) => 0.013 * (1 - 0.35 * t)), '#5E9A45', 0.2)];
  for (let k = 0; k < (lite ? 4 : 8); k++) {
    const [t, a] = [0.14 + k * 0.085, k * 2.4 + i];
    const [x, y, z] = stem(t);
    const L = 0.2 * (1 - t * 0.5);
    l.push(p(tube(3, 3, (u) => [x + cos(a) * L * u, y + 0.1 * u - 0.03 * u * u, z + sin(a) * L * u], (u) => 0.011 * (1 - 0.8 * u)), k % 2 ? '#79B653' : '#66A548', 0.2));
  }
  const [x, y, z] = stem(1);
  for (const g of blossom(COSMOS[i % COSMOS.length], 0.155, lite)) l.push(at(at(g, 0, 0, 0, { rx: 0.85, ry: (rand() - 0.5) * 0.7 }), x, y, z + 0.02));
  if (!lite) {
    l.push(p(tube(4, 4, (t) => [lean * 0.3 - 0.11 * t, h * (0.45 + 0.3 * t), 0.03 + 0.06 * t], () => 0.008), '#5E9A45', 0.1));
    for (const g of blossom(COSMOS[(i + 2) % COSMOS.length], 0.085, true)) l.push(at(at(g, 0, 0, 0, { rx: 0.95 }), lean * 0.3 - 0.11, h * 0.76, 0.1));
  }
  return mesh(l);
}
// 아직 물을 못 먹은 새싹
export const sprout = (i = 0) => mesh([p(tube(3, 5, (t) => [0.01 * t, 0.12 * t, 0], () => 0.012), '#7DB653', 0.2), ...[0, 1].map((k) => at(leaf(0.12, 0.055, 0.5, k ? '#8CC65C' : '#76B04A', { both: true, seed: i }), 0.01, 0.115, 0, { ry: k * PI + i * 0.9 }))]);
// 밭이랑 세 줄이 있는 네모 꽃밭과 나무 울
export const BED = { w: 3.3, d: 1.5, y: 0.16 };
export function flowerBed(lite = false) {
  const { w, d, y } = BED;
  const soil = sheet(lite ? 24 : 60, lite ? 14 : 34, (u, v) => {
    const [x, z] = [(u - 0.5) * w, (v - 0.5) * d];
    const ridge = 0.5 + 0.5 * cos((z / d) * TAU * 3 + PI);
    return [x, y - 0.075 + 0.11 * ridge + 0.012 * sin(x * 31 + z * 17) * cos(x * 13 - z * 29), z];
  });
  const l = [wash(p(soil, '#7A4B2F', 0.1, 0.05), '#54321F', (x, yy) => 0.75 * step(y + 0.02, y - 0.07, yy))];
  for (const s of [1, -1]) {
    l.push(p(at(cbox(w + 0.16, 0.2, 0.08, 0.025), 0, 0.1, s * (d / 2 + 0.03)), '#B8804C', 0.24, 0.03));
    l.push(p(at(cbox(0.08, 0.2, d + 0.1, 0.025), s * (w / 2 + 0.05), 0.1, 0), '#A9723F', 0.24, 0.03));
    for (const x of [-1, 1]) l.push(p(at(cbox(0.13, 0.27, 0.13, 0.03), x * (w / 2 + 0.05), 0.13, s * (d / 2 + 0.03)), '#8F5D33', 0.24));
  }
  return mesh(l);
}
// 물뿌리개: 주둥이가 왼쪽(-x) 앞으로. 몸통 가운데가 원점, 물이 나오는 곳은 ROSE
export const ROSE = [-0.5, 0.17, 0];
export function wateringCan() {
  const c = '#5FB3BF';
  const l = [p(hull(12, 28, (t, a) => { const [y, r] = along([[-0.19, 0], [-0.19, 0.2], [-0.17, 0.215], [0.02, 0.2], [0.17, 0.175], [0.19, 0.165], [0.185, 0.14], [0.1, 0]], t); return [cos(a) * Math.max(0, r) * 1.12, y, sin(a) * Math.max(0, r)]; }), c, 0.2)];
  for (const [y, r] of [[-0.14, 0.215], [0.12, 0.187]]) l.push(p(at(torus(r, 0.012, 30, 6), 0, y, 0, { rx: PI / 2, s: [1.12, 1, 1] }), tone(c, 0.8), 0));
  l.push(p(tube(10, 10, (t) => [-0.18 - 0.27 * t, -0.1 + 0.26 * t, 0], (t) => 0.05 - 0.02 * t), c, 0.2)); // 주둥이
  l.push(p(at(drum(0.092, 0.04, 0.07, { seg: 18, bevel: 0.01 }), -0.475, 0.175, 0, { rz: 0.95 }), '#E8B64A', 0.2));
  l.push(p(tube(14, 9, (t) => along([[-0.11, 0.17, 0], [-0.07, 0.36, 0], [0.12, 0.42, 0], [0.33, 0.28, 0], [0.33, 0.02, 0], [0.2, -0.07, 0]], t), () => 0.026), '#E8B64A', 0.2));
  return mesh(l, MAT.glossy);
}
export const waterDrop = () => mesh([flat(at(orb(0.022, 8, 6), 0, 0, 0, { s: [0.8, 1.7, 0.8] }), '#BFEAF7')], MAT.glossy);
// 토분에 핀 코스모스 세 송이(이모가 안고 갈 것)
export function cosmosPot(lite = false) {
  const clay = '#D98254';
  const pot = mesh([
    p(hull(10, 30, (t, a) => { const [y, r] = along([[0, 0], [0, 0.17], [0.02, 0.18], [0.28, 0.24], [0.29, 0.275], [0.38, 0.285], [0.385, 0.25], [0.33, 0.235], [0.33, 0]], t); return [cos(a) * Math.max(0, r), y, sin(a) * Math.max(0, r)]; }), clay, 0.26, 0.02),
    p(at(orb(0.24, 18, 6), 0, 0.335, 0, { s: [1, 0.16, 1] }), '#6B4128', 0.1, 0.05),
  ]);
  const flowers = [[-0.09, 0.02, 0, 0.42], [0.1, 0.05, 2, 0.36], [0.01, -0.07, 1, 0.56]].map(([x, z, i, h]) => { const o = cosmos(i, h, lite); o.position.set(x, 0.33, z); o.rotation.z = -x * 1.6; return o; });
  return group(pot, ...flowers);
}

// ── 무늬 찍기 ─────────────────────────────────────────────────────────
// 티셔츠: 옷걸이에 걸려 앞을 본다. 가운데가 원점, 앞면은 z≈SHIRT.z. body: 무늬를 찍을 수 있는 곳(반너비, 반높이)
export const SHIRT = { z: 0.075, body: [0.46, 0.52] };
const CLOTH = '#FFF6E4';

export function teeShirt() {
  const half = new THREE.Shape();
  half.moveTo(0, -0.7);
  half.lineTo(0.53, -0.68);
  half.quadraticCurveTo(0.57, -0.66, 0.56, -0.6);
  half.quadraticCurveTo(0.52, -0.2, 0.56, 0.12);
  half.lineTo(0.72, -0.02);
  half.quadraticCurveTo(0.76, -0.05, 0.8, 0.0);
  half.lineTo(0.94, 0.17);
  half.quadraticCurveTo(0.96, 0.21, 0.93, 0.25);
  half.quadraticCurveTo(0.74, 0.52, 0.52, 0.58);
  half.lineTo(0.22, 0.67);
  half.quadraticCurveTo(0.14, 0.47, 0, 0.46);
  const pts = half.getPoints(8);
  const full = new THREE.Shape([...pts, ...pts.slice(1, -1).reverse().map((q) => new THREE.Vector2(-q.x, q.y))]);
  const body = new THREE.ExtrudeGeometry(full, { depth: 0.07, bevelEnabled: true, bevelSize: 0.028, bevelThickness: 0.028, bevelSegments: 3, curveSegments: 6 });
  const l = [wash(p(at(body, 0, 0, -0.025), CLOTH, 0.12, 0.004), '#E3D2B4', (x, y, z) => 0.5 * step(0.1, 0, abs(abs(x) - 0.56)) * step(0.16, -0.1, y) * step(0.02, 0.07, z))];
  // 분홍 목둘레와 소매 끝, 밑단 박음질
  const neck = (t) => { const a = lerp(-1, 1, t); return [a * 0.225, 0.46 + 0.21 * abs(a) ** 1.9, 0.045]; };
  l.push(p(tube(20, 9, neck, (t) => (t === 0 || t === 1 ? 0 : 0.042)), '#F09BA6', 0.16));
  for (const s of [1, -1]) l.push(p(tube(6, 9, (t) => [s * lerp(0.725, 0.95, t), lerp(-0.045, 0.235, t), 0.022], (t) => (t === 0 || t === 1 ? 0 : 0.066)), '#F09BA6', 0.16));
  for (let i = 0; i < 21; i++) l.push(flat(at(cbox(0.03, 0.009, 0.006, 0.002), (i - 10) * 0.05, -0.61, 0.074), '#E7A9A0'));
  // 접힌 자국
  for (const [x0, y0, x1, y1] of [[0.5, 0.1, 0.3, -0.02], [-0.5, 0.1, -0.32, -0.04], [0.5, 0.52, 0.42, 0.3], [-0.5, 0.52, -0.42, 0.3]]) l.push(p(tube(6, 5, (t) => [lerp(x0, x1, t), lerp(y0, y1, t), 0.066], (t) => 0.014 * sin(t * PI)), '#F0E2C6', 0));
  return mesh(l);
}
// 옷걸이대: 양쪽 기둥과 가로대, 나무 옷걸이. 바닥에 선다. 옷 가운데 높이 RACK
export const RACK = 1.42;
export function clothRack() {
  const wood = '#B87F4C';
  const l = [p(bar([-1.25, RACK + 0.86, 0], [1.25, RACK + 0.86, 0], 0.038, { seg: 10 }), wood, 0.2)];
  for (const s of [1, -1]) {
    l.push(p(bar([s * 1.2, 0, 0], [s * 1.2, RACK + 0.9, 0], 0.045, { seg: 10 }), '#A06A3C', 0.24), p(bar([s * 1.2, 0.03, -0.3], [s * 1.2, 0.03, 0.3], 0.045, { seg: 8 }), '#8F5D33', 0.2), p(at(orb(0.07, 14, 9), s * 1.2, RACK + 0.93, 0), '#E8B64A', 0.2));
    l.push(p(tube(6, 8, (t) => [s * 0.5 * t, RACK + 0.68 - 0.13 * t * t, 0], (t) => 0.034 * (1 - 0.3 * t)), '#D9A25F', 0.2));
  }
  l.push(p(tube(12, 6, (t) => along([[0, RACK + 0.66, 0], [0, RACK + 0.78, 0], [0.06, RACK + 0.86, 0], [0, RACK + 0.925, 0], [-0.06, RACK + 0.87, 0]], t), () => 0.012), '#8D98A2', 0.1));
  return mesh(l);
}
export const MOTIFS = ['island', 'wave', 'cotton', 'gull'];
export const INK = { island: '#2F9E8F', wave: '#3D8FD1', cotton: '#EC7FA0', gull: '#E8973A' };
const disc = (x, y, r, z = 0, s = [1, 1, 1], n = 18) => at(new THREE.CircleGeometry(r, n), x, y, z, { s });
const shape = (pts) => new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(pts.length * 4)));
// 가운데 선을 따라 양 끝이 뾰족한 띠
const swash = (line, wide, z = 0, n = 14) => sheet(n, 1, (u, v) => { const [[x, y], [a, b]] = [line(u), line(Math.min(1, u + 0.01) === u ? u - 0.01 : u + 0.01)]; const [dx, dy] = u === 1 ? [x - a, y - b] : [a - x, b - y]; const q = Math.hypot(dx, dy) || 1; const w = (0.5 - v) * wide * sin(PI * Math.min(0.98, Math.max(0.02, u))) ** 0.6; return [x - (dy / q) * w, y + (dx / q) * w, z]; });
// 무늬 하나(가로세로 약 0.36, 앞을 본다). 티셔츠에 찍힌 것과 도장 바닥이 같은 그림이다
export function motif(name, ink = INK[name]) {
  const light = tone(ink, 1.35);
  const l = {
    // 솟은 섬 두 개와 해, 물결
    island: () => [flat(shape([[-0.18, -0.06], [-0.13, 0.04], [-0.07, 0.11], [0, 0.03], [0.04, -0.06]]), ink), flat(at(shape([[-0.02, -0.06], [0.04, 0.02], [0.09, 0.05], [0.15, 0], [0.18, -0.06]]), 0, 0, 0.001), light), flat(disc(0.09, 0.12, 0.04, 0.002), '#F2A33C'), ...[-0.1, -0.145].map((y, i) => flat(swash((t) => [lerp(-0.18 + i * 0.05, 0.18 - i * 0.05, t), y + 0.014 * sin(t * PI * 5)], 0.026), ink))],
    // 말려 오르는 물결 세 줄
    wave: () => [0.09, 0, -0.09].map((y, i) => flat(swash((t) => [lerp(-0.19, 0.19, t), y + 0.035 * sin(t * PI * 4 + i * 0.8)], 0.052, i * 0.001, 26), i === 1 ? light : ink)),
    // 폭신한 솜송이와 잎 셋
    cotton: () => [...[[-0.055, 0.05], [0.055, 0.05], [0, 0.105], [-0.03, 0], [0.035, 0]].map(([x, y], i) => flat(disc(x, y, 0.062, 0.001 + i * 0.0002), i % 2 ? light : ink)), ...[-0.8, 0, 0.8].map((a) => flat(at(shape([[0, 0], [0.03, -0.05], [0, -0.115], [-0.03, -0.05], [0, 0]]), sin(a) * 0.03, -0.03, 0, { rz: a }), '#6BA653')), flat(at(new THREE.PlaneGeometry(0.018, 0.09), 0, -0.15, 0), '#6BA653')],
    // 날개를 편 갈매기 두 마리
    gull: () => [[0, 0.03, 1], [0.1, -0.1, 0.5]].flatMap(([x, y, k], i) => [flat(swash((t) => [x + k * lerp(-0.19, 0.19, t), y + k * (0.09 * abs(sin(t * TAU)) ** 0.8 - 0.02)], 0.062 * k, 0, 24), i ? light : ink), flat(disc(x, y - 0.012 * k, 0.034 * k, 0.001, [1, 1.3, 1]), i ? light : ink)]),
  }[name]();
  const o = mesh(l);
  o.castShadow = false;
  return o;
}
// 나무 도장: 무늬 면이 앞(+z)을 보고, 손잡이가 뒤로. 무늬 면 가운데가 원점
export function stamper(name) {
  const ink = INK[name];
  const o = mesh([
    p(at(cbox(0.46, 0.46, 0.09, 0.03), 0, 0, -0.06), '#E3B372', 0.2), p(at(cbox(0.42, 0.42, 0.02, 0.008), 0, 0, -0.012), '#FFF9EC', 0.05),
    p(at(drum(0.07, 0.1, 0.1, { seg: 18, bevel: 0.02 }), 0, 0, -0.15, { rx: -PI / 2 }), '#C98A4E', 0.2), p(at(orb(0.12, 20, 13), 0, 0, -0.28), ink, 0.22),
  ]);
  const face = motif(name);
  face.position.z = 0.002;
  return group(o, face);
}
// 도장과 물감 접시를 올려 두는 낮은 받침
export const stampShelf = () => mesh([p(at(cbox(2.5, 0.07, 0.5, 0.025), 0, 0.3, 0), '#D9A25F', 0.2), p(at(cbox(2.5, 0.05, 0.05, 0.015), 0, 0.35, 0.22), '#C98A4E', 0.2), ...[-1.05, 1.05].map((x) => p(at(cbox(0.1, 0.3, 0.4, 0.02), x, 0.14, 0), '#B47640', 0.2))]);
