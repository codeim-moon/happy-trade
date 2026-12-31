// 여러 체험에 함께 나오는 인형 친구들(물놀이, 버스, 음악회, 축제)과 돌하르방, 검은 돌. 바닥 가운데가 원점, 앞이 +z.
import { THREE, PAL, MAT, orb, torus, at, lerp, clamp, rngOf } from '../kit.mjs';
import { p, flat, mesh, group } from './hands-kit.mjs';
import { hull, along, tube, wash, step, tone } from './hands-farm.mjs';

const { sin, cos, abs, exp, PI } = Math;
const V3 = THREE.Vector3;

// 인형마다: 몸 빛, 배와 볼 빛, 귀 모양, 주둥이가 나온 정도
const DOLLS = {
  rabbit: { skin: '#F6EDE4', soft: '#FFFFFF', ear: 'long', inner: '#F3A9B4', snout: 0.1 },
  bear: { skin: '#B9814F', soft: '#EBCB9E', ear: 'round', inner: '#EBCB9E', snout: 0.2 },
  duck: { skin: '#F8CF4E', soft: '#FCE69A', ear: 'tuft', inner: '#F8CF4E', snout: 0.02 },
  cat: { skin: '#EE9A55', soft: '#FCE6C6', ear: 'point', inner: '#F6B7A6', snout: 0.1 },
  pig: { skin: '#F3AFB4', soft: '#FBD6D4', ear: 'flop', inner: '#E98F99', snout: 0.05 },
  frog: { skin: '#83BE62', soft: '#D9EDB0', ear: 'eyes', inner: '#D9EDB0', snout: 0.04 },
};
export const DOLL_NAMES = Object.keys(DOLLS);
const HEAD = { y: 0.42, r: [0.188, 0.158, 0.166] };
const DARK = '#3A2720';

// arms: 'up' 번쩍 든 팔, 'down' 내린 팔. 앉은키 0.58
export function doll(kind, { arms = 'down', lite = false } = {}) {
  const { skin, soft, ear, inner, snout } = DOLLS[kind];
  const [R, S] = lite ? [10, 12] : [18, 22];
  // 얼굴 겉면의 점: 옆(yaw)과 위아래(pitch) 각
  const face = (yaw, pitch) => {
    const d = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)];
    const nose = snout * exp(-((yaw / 0.42) ** 2) - ((pitch + 0.2) / 0.26) ** 2) * (d[2] > 0 ? 1 : 0);
    const cheek = 1 + 0.06 * exp(-(((d[1] + 0.32) / 0.32) ** 2));
    return new V3(d[0] * HEAD.r[0] * cheek, HEAD.y + d[1] * HEAD.r[1], d[2] * HEAD.r[2] * (1 + nose * 1.6));
  };
  const put = (g, yaw, pitch, lift = 0) => {
    const o = face(yaw, pitch);
    const n = face(yaw + 0.02, pitch).sub(o).cross(face(yaw, pitch + 0.02).sub(o)).normalize();
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n)).translate(...o.addScaledVector(n, lift));
  };
  const line = (points, r = 0.005) => flat(tube(lite ? 5 : 9, 5, (t) => { const [a, b] = along(points, t); return face(a, b).toArray(); }, (t) => r * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 6))), DARK);

  const head = p(hull(R, S, (t, a) => face(PI - a, (t - 0.5) * PI).toArray()), skin, 0.12, 0.012);
  wash(head, soft, (x, y, z) => step(0.1, 0.05, Math.hypot(x, (y - HEAD.y + 0.045) * 1.25)) * step(0.06, 0.12, z) * (snout > 0.06 ? 1 : 0.35));
  for (const s of [1, -1]) wash(head, '#EE8E86', (x, y, z) => 0.62 * exp(-(((x - s * 0.118) / 0.032) ** 2) - ((y - HEAD.y + 0.05) / 0.026) ** 2) * step(0.02, 0.08, z));
  const torso = p(hull(lite ? 9 : 14, S, (t, a) => {
    const [y, r, z] = along([[0, 0, 0.01], [0.004, 0.09, 0.01], [0.03, 0.148, 0.01], [0.1, 0.168, 0.012], [0.18, 0.146, 0.004], [0.25, 0.112, 0], [0.3, 0.09, 0], [0.33, 0.08, 0]], t);
    return [sin(a) * Math.max(0, r), y, z + cos(a) * Math.max(0, r) * 0.92];
  }), skin, 0.2, 0.012);
  wash(torso, soft, (x, y, z) => step(0.115, 0.075, Math.hypot(x, (y - 0.13) * 0.85)) * step(0.02, 0.07, z));
  const l = [head, torso];
  // 배의 솔기 바늘땀
  if (!lite) for (let i = 0; i < 5; i++) l.push(flat(at(orb(0.0055, 5, 3), 0, 0.075 + i * 0.026, [0.161, 0.163, 0.157, 0.148, 0.137][i], { s: [0.7, 1.6, 0.6] }), tone(soft, 0.72)));
  // 팔: 끝으로 갈수록 촘촘해서 손끝이 둥글다
  const limb = (from, mid, to, r0, r1) => p(tube(lite ? 7 : 12, lite ? 7 : 10, (q) => along([from, mid, to], 1 - (1 - q) ** 2), (q) => lerp(r0, r1, q) * Math.sqrt(Math.max(0, 1 - Math.max(0, (1 - (1 - q) ** 2 - 0.74) / 0.26) ** 2))), skin, 0.12, 0.012);
  for (const s of [1, -1]) {
    l.push(arms === 'up' ? limb([s * 0.08, 0.235, 0.02], [s * 0.17, 0.27, 0.05], [s * 0.245, 0.39, 0.06], 0.046, 0.052) : limb([s * 0.08, 0.24, 0.02], [s * 0.165, 0.19, 0.06], [s * 0.15, 0.1, 0.14], 0.046, 0.05));
    const foot = p(at(orb(0.062, lite ? 8 : 14, lite ? 6 : 10), s * 0.098, 0.058, 0.165, { s: [0.95, 1, 0.8], rx: -0.15 }), skin, 0.14);
    l.push(wash(foot, soft, (x, y, z, nx, ny, nz) => step(0.62, 0.8, nz)));
    // 눈: 까만 단추에 반짝임
    const [ey, ep] = ear === 'eyes' ? [0.42, 0.62] : [0.4, 0.09];
    if (ear === 'eyes') l.push(p(put(at(orb(0.05, 12, 8), 0, 0, 0), s * ey, ep, -0.002), skin, 0.1), flat(put(at(orb(0.034, 10, 6), 0, 0, 0, { s: [1, 1, 0.5] }), s * ey * 0.9, ep - 0.12, 0.044), '#FFFDF4'));
    const lift = ear === 'eyes' ? 0.054 : 0.002;
    const [yy, pp] = ear === 'eyes' ? [ey * 0.88, ep - 0.13] : [ey, ep];
    l.push(flat(put(at(orb(0.021, lite ? 8 : 12, 6), 0, 0, 0, { s: [0.92, 1.2, 0.4] }), s * yy, pp, lift), DARK), flat(put(at(orb(0.0072, 6, 4), -0.005, 0.009, 0.0075, { s: [1, 1, 0.4] }), s * yy, pp, lift), '#FFFFFF'));
    // 귀
    if (ear === 'round') l.push(wash(p(at(orb(0.058, lite ? 9 : 14, 9), s * 0.128, 0.548, -0.01, { s: [1, 1, 0.55] }), skin, 0.1), inner, (x, y, z) => step(0.04, 0.03, Math.hypot(x - s * 0.128, y - 0.545)) * step(0, 0.01, z)));
    if (ear === 'long') l.push(wash(p(tube(lite ? 6 : 11, lite ? 8 : 12, (t) => along([[s * 0.06, 0.53, -0.01], [s * 0.082, 0.64, -0.005], [s * 0.105, 0.74, 0.004], [s * 0.15, 0.81, 0.03]], t), (t, a) => 0.044 * sin(PI * clamp(t * 0.86 + 0.14)) ** 0.6 * (0.62 + 0.38 * abs(cos(a)))), skin, 0.08), inner, (x, y, z) => step(0.024, 0.016, abs(x - s * (0.06 + (y - 0.53) * 0.21))) * step(0, 0.016, z - (y - 0.53) * 0.04) * step(0.79, 0.74, y)));
    if (ear === 'point') l.push(wash(p(hull(lite ? 5 : 8, 9, (t, a) => [s * (0.1 + 0.035 * t) + cos(a) * 0.058 * (1 - t) ** 0.8, 0.5 + 0.14 * t, -0.005 + sin(a) * 0.026 * (1 - t) ** 0.7]), skin, 0.06), inner, (x, y, z) => step(0.03, 0.018, abs(x - s * 0.115)) * step(0.004, 0.012, z) * step(0.62, 0.59, y)));
    if (ear === 'flop') l.push(wash(p(hull(lite ? 5 : 8, 9, (t, a) => { const w = 0.05 * Math.max(0, sin(PI * (0.08 + t * 0.92))) ** 0.6; return [s * (0.085 + 0.075 * t) + cos(a) * w, 0.545 + 0.05 * sin(t * PI) - 0.02 * t, 0.02 + 0.075 * t + sin(a) * w * 0.35]; }), skin, 0.06), inner, (x, y, z, nx, ny, nz) => 0.8 * step(0.4, 0.8, nz)));
  }
  if (ear === 'tuft') for (const [x, h, r] of [[-0.02, 0.05, -0.4], [0.004, 0.07, 0.05], [0.026, 0.045, 0.5]]) l.push(p(at(orb(0.016, 7, 5), x, 0.575 + h * 0.4, 0, { s: [0.8, h * 28, 0.8], rz: -r }), skin, 0.05));
  // 코와 입
  if (kind === 'duck') {
    l.push(p(put(at(orb(0.05, 14, 8), 0, 0, 0.012, { s: [1.15, 0.36, 0.95] }), 0, -0.1), '#F08A35', 0.12), p(put(at(orb(0.04, 12, 7), 0, -0.012, 0.006, { s: [1, 0.3, 0.8] }), 0, -0.16), '#D8702A', 0.1));
  } else if (kind === 'pig') {
    l.push(p(put(at(orb(0.042, 14, 8), 0, 0, 0.006, { s: [1.2, 0.86, 0.6] }), 0, -0.1), inner, 0.1), ...[1, -1].map((s) => flat(put(at(orb(0.0085, 7, 5), s * 0.018, 0, 0.031, { s: [0.8, 1.3, 0.4] }), 0, -0.1), '#A9505C')), line([[-0.2, -0.42], [0, -0.5], [0.2, -0.42]]));
  } else if (kind === 'frog') {
    l.push(line([[-0.5, -0.02], [-0.25, -0.17], [0, -0.21], [0.25, -0.17], [0.5, -0.02]], 0.0062));
  } else {
    l.push(p(put(at(orb(0.0195, 10, 6), 0, 0, 0.004, { s: [1.25, 0.85, 0.7] }), 0, -0.1), kind === 'rabbit' ? '#E98795' : '#5A3527', 0.1));
    for (const s of [1, -1]) l.push(line([[0, -0.2], [s * 0.09, -0.34], [s * 0.2, -0.32], [s * 0.27, -0.24]]));
  }
  if (kind === 'cat' && !lite) for (const a of [-0.22, 0, 0.22]) l.push(flat(put(at(orb(0.03, 8, 5), 0, 0, -0.001, { s: [0.24, 1, 0.12] }), a, 1.0 - abs(a) * 0.4), '#C96F32'));
  return mesh(l);
}

// 돌하르방: 벙거지, 퉁방울눈, 주먹코, 배에 얹은 두 손. 키 1.2. 구멍 난 검은 돌
export function dolhareubang(lite = false) {
  const stone = '#9A948C';
  const rand = rngOf(5);
  const rough = (g, seed) => wash(p(g, stone, 0.26, 0.05, seed), '#5F5A54', (x, y, z) => 0.55 * step(0.55, 0.95, sin(x * 41 + y * 23) * sin(y * 37 - z * 29) * sin(z * 43 + x * 17) * 1.6)); // 구멍 난 겉
  const body = rough(hull(lite ? 16 : 30, lite ? 16 : 28, (t, a) => {
    const [y, r] = along([[0, 0], [0.005, 0.2], [0.06, 0.232], [0.25, 0.236], [0.45, 0.232], [0.58, 0.222], [0.66, 0.176], [0.72, 0.182], [0.82, 0.2], [0.94, 0.194], [0.985, 0.178], [0.985, 0.245], [1.03, 0.25], [1.06, 0.19], [1.15, 0.168], [1.21, 0.1], [1.225, 0]], t);
    return [sin(a) * Math.max(0, r), y, cos(a) * Math.max(0, r) * 0.86];
  }), 3);
  const l = [body];
  const bump = (x, y, z, s, rz = 0, k = 1) => l.push(p(at(orb(0.05, lite ? 8 : 14, lite ? 6 : 9), x, y, z, { s, rz }), tone(stone, k), 0.24, 0.04, l.length));
  for (const s of [1, -1]) {
    bump(s * 0.075, 0.875, 0.15, [1.0, 0.92, 0.62], 0, 1.04); // 퉁방울눈
    l.push(p(at(torus(0.05, 0.0085, lite ? 12 : 20, 5), s * 0.075, 0.875, 0.163), '#6C675F', 0.1));
    bump(s * 0.2, 0.84, 0.02, [0.55, 1.5, 0.7], s * 0.08, 0.94); // 귀
    bump(s * 0.215, 0.52, 0.03, [1.1, 2.5, 1.3], s * 0.14, 0.98); // 팔
  }
  bump(0, 0.81, 0.17, [1.05, 1.4, 1.1], 0, 1.05); // 코
  bump(0.09, 0.44, 0.2, [1.9, 0.92, 0.55], 0.12, 1.02); // 오른손은 위, 왼손은 아래
  bump(-0.08, 0.31, 0.205, [1.9, 0.92, 0.55], -0.1, 1.02);
  l.push(flat(tube(10, 5, (t) => [(t - 0.5) * 0.11, 0.738 - 0.012 * sin(t * PI), 0.158 + 0.01 * sin(t * PI)], (t) => 0.0065 * sin(PI * clamp(t, 0.04, 0.96)) ** 0.4, { up: [0, 1, 0] }), '#5A554F'));
  for (let i = 0; i < (lite ? 0 : 26); i++) { // 숭숭 난 구멍
    const [a, y] = [(rand() - 0.5) * 2.6, 0.08 + rand() * 0.5];
    l.push(flat(at(orb(0.009 + rand() * 0.007, 6, 4), sin(a) * 0.234, y, cos(a) * 0.2015, { s: [1, 0.8, 0.5], ry: a }), '#6B655E'));
  }
  return mesh(l);
}

// 바닷가 검은 돌 하나(구멍이 숭숭). r: 크기
export function lavaRock(r = 0.3, seed = 1, lite = false) {
  const rand = rngOf(seed);
  const [k1, k2, k3] = [rand() * 6, rand() * 6, rand() * 6];
  const g = hull(lite ? 7 : 14, lite ? 10 : 20, (t, a) => {
    const d = [cos(a) * sin(t * PI), -cos(t * PI), sin(a) * sin(t * PI)];
    const h = r * (1 + 0.16 * sin(d[0] * 3 + k1) + 0.13 * sin(d[1] * 4 + k2) + 0.13 * sin(d[2] * 3.6 + k3) + 0.06 * sin(d[0] * 9 + d[2] * 8 + k2));
    return [d[0] * h * 1.12, r * 0.42 + d[1] * h * 0.72, d[2] * h * 0.95];
  });
  wash(p(g, tone(PAL.basalt[seed % 4], 0.8), 0.5, 0.05, seed), '#3E3B38', (x, y, z) => 0.6 * step(0.5, 0.9, sin(x * 31 + k1) * sin(y * 37 + k2) * sin(z * 33 + k3) * 1.8));
  return g;
}
