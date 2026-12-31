// 자전거 맞추기(몸통, 바퀴, 발판)와 바닷가 쉼터(접이 의자, 파라솔, 모래밭)의 모형. 바닥 가운데가 원점, 앞이 +z.
import { THREE, MAT, orb, torus, drum, at, lerp, rngOf } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, group, bar } from './hands-kit.mjs';
import { hull, tube, wash, step, tone, along } from './hands-farm.mjs';

const { sin, cos, abs, PI } = Math;
const TAU = PI * 2;

// ── 자전거 ────────────────────────────────────────────────────────────
// 오른쪽(+x)이 앞. 바퀴와 발판의 가운데 자리
export const BIKE = { r: 0.47, rear: [-0.7, 0.47], front: [0.78, 0.47], crank: [-0.06, 0.5], seat: [-0.3, 1.13] };
const CORAL = '#F0837C';
const pipe = (a, b, r, color = CORAL) => p(bar([...a, 0], [...b, 0], r, { seg: 12 }), color, 0.22);
export function bikeFrame(lite = false) {
  const { rear, front, crank } = BIKE;
  const [neck, head, post] = [[0.52, 1.0], [0.47, 1.2], [-0.27, 1.02]];
  const l = [pipe(crank, neck, 0.05), pipe(post, [0.49, 1.13], 0.045), pipe(crank, post, 0.045), pipe(neck, head, 0.058)];
  for (const s of [1, -1]) {
    const fork = (a, b, r) => p(bar([...a, s * 0.075], [...b, s * 0.075], r, { seg: 9 }), CORAL, 0.22);
    l.push(fork(crank, rear, 0.028), fork([-0.22, 0.98], rear, 0.026), fork([0.56, 0.93], front, 0.032));
    l.push(p(at(drum(0.045, 0.045, 0.05, { seg: 14, bevel: 0.01 }), ...rear, s * 0.11, { rx: PI / 2 }), '#8D98A2', 0.1), p(at(drum(0.045, 0.045, 0.05, { seg: 14, bevel: 0.01 }), ...front, s * 0.11, { rx: PI / 2 }), '#8D98A2', 0.1));
  }
  // 하늘빛 흙받이
  const guard = ([cx, cy], a0, a1) => sheet(lite ? 12 : 26, 6, (u, v) => { const [a, w] = [lerp(a0, a1, u), (v - 0.5) * 2]; const r = 0.545 - 0.05 * w * w; return [cx + cos(a) * r, cy + sin(a) * r, w * 0.085]; }, { both: true });
  l.push(p(guard(rear, 1.05, 3.0), '#59B7B4', 0.2), p(guard(front, 0.55, 2.2), '#59B7B4', 0.2));
  // 노란 사슬 덮개
  l.push(p(hull(4, 30, (t, a) => { const k = [0, 1, 1, 0.94, 0][Math.round(t * 4)]; const [cx, cy, r] = [cos(a) > 0 ? crank[0] : rear[0] + 0.08, cos(a) > 0 ? crank[1] : rear[1], cos(a) > 0 ? 0.155 : 0.085]; const mid = [(crank[0] + rear[0]) / 2, (crank[1] + rear[1]) / 2]; return [lerp(mid[0], cx + cos(a) * r, k), lerp(mid[1], cy + sin(a) * r, k), 0.1 + [0, 0, 0.035, 0.045, 0.045][Math.round(t * 4)]]; }), '#F6C445', 0.14));
  // 안장
  l.push(p(bar([post[0], post[1] - 0.02, 0], [-0.3, 1.13, 0], 0.026), '#AEB9C2', 0.1), p(hull(14, 20, (t, a) => { const w = 0.03 + 0.105 * step(0.85, 0.15, t) * sin(Math.min(1, t * 5) * PI / 2) + 0.012; const k = sin(t * PI) ** 0.35; return [lerp(-0.52, -0.02, t), 1.165 + 0.03 * cos(t * PI) + sin(a) * 0.045 * k, cos(a) * w * k]; }), '#9A5F35', 0.24));
  // 손잡이와 방울
  l.push(p(bar([...head, 0], [0.44, 1.32, 0], 0.03), '#AEB9C2', 0.1));
  for (const s of [1, -1]) l.push(p(tube(10, 9, (t) => along([[0.44, 1.32, 0], [0.46, 1.36, s * 0.12], [0.4, 1.46, s * 0.24], [0.28, 1.47, s * 0.3]], t), () => 0.026), '#AEB9C2', 0.12), p(bar([0.31, 1.473, s * 0.29], [0.13, 1.46, s * 0.34], 0.042, { seg: 12 }), '#9A5F35', 0.2));
  l.push(p(at(orb(0.062, 18, 8), 0.41, 1.475, 0.2, { s: [1, 0.72, 1] }), '#F6C445', 0.2), p(at(torus(0.062, 0.009, 20, 5), 0.41, 1.47, 0.2, { rx: PI / 2 }), '#B98A28', 0));
  // 앞등
  l.push(p(at(drum(0.05, 0.075, 0.09, { seg: 16, bevel: 0.012 }), 0.6, 1.16, 0, { rz: -PI / 2 }), '#59B7B4', 0.18), flat(at(orb(0.055, 14, 8), 0.642, 1.16, 0, { s: [0.35, 1, 1] }), '#FFF1B8'));
  return mesh(l, MAT.glossy);
}
// 바퀴: 앞에서 보이게 선다. 가운데가 원점
export function bikeWheel(lite = false) {
  const R = BIKE.r;
  const l = [p(torus(R - 0.055, 0.056, lite ? 26 : 44, lite ? 7 : 11), '#4C5058', 0.2), p(torus(R - 0.125, 0.026, lite ? 26 : 40, 7), '#F6C445', 0.2), p(at(drum(0.05, 0.05, 0.13, { seg: 14, bevel: 0.012 }), 0, 0, 0, { rx: PI / 2 }), '#AEB9C2', 0.1)];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; l.push(p(bar([cos(a) * 0.04, sin(a) * 0.04, i % 2 ? 0.03 : -0.03], [cos(a + 0.14) * (R - 0.13), sin(a + 0.14) * (R - 0.13), 0], 0.007, { seg: 4 }), '#D5DCE2', 0)); }
  if (!lite) for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; l.push(p(at(cbox(0.02, 0.012, 0.085, 0.004), cos(a) * (R + 0.001), sin(a) * (R + 0.001), 0, { rz: a + PI / 2 }), '#3E4249', 0)); }
  l.push(p(at(cbox(0.1, 0.045, 0.02, 0.008), 0, -(R - 0.2), 0.035), '#EF6A5A', 0)); // 돌아가는 것이 보이게 빨간 반사판
  return mesh(l, MAT.glossy);
}
// 발판과 톱니: 가운데가 원점. 돌리면 두 발판이 함께 돈다
export function bikeCrank() {
  const l = [p(at(drum(0.115, 0.115, 0.022, { seg: 26, bevel: 0.006 }), 0, 0, 0.155, { rx: PI / 2 }), '#AEB9C2', 0.1), p(at(drum(0.045, 0.045, 0.07, { seg: 16, bevel: 0.012 }), 0, 0, 0.17, { rx: PI / 2 }), '#7D8892', 0.1)];
  for (const s of [1, -1]) {
    const z = s > 0 ? 0.2 : -0.12;
    l.push(p(at(cbox(0.045, 0.27, 0.03, 0.01), 0, s * 0.125, z), '#8D98A2', 0.1), p(at(cbox(0.21, 0.05, 0.13, 0.015), 0, s * 0.25, z + s * 0.08), '#3F4754', 0.12), p(at(cbox(0.17, 0.012, 0.03, 0.004), 0, s * 0.25 + 0.029, z + s * 0.08), '#F6C445', 0));
  }
  return mesh(l, MAT.glossy);
}
// 고칠 때 자전거를 받치는 대
export const bikeStand = () => mesh([p(at(cbox(0.7, 0.06, 0.5, 0.02), 0, 0.03, 0), '#3E6C8F', 0.2), p(bar([0, 0.04, -0.14], [0, 0.5, -0.1], 0.045, { seg: 10 }), '#4F86AE', 0.2), p(at(cbox(0.22, 0.05, 0.3, 0.015), 0, 0.5, -0.02), '#3E6C8F', 0.2)], MAT.glossy);
export const workMat = (w = 2.6, d = 0.8) => mesh([p(at(cbox(w, 0.02, d, 0.008), 0, 0.012, 0), '#6E8FA8', 0.06), ...[-1, 1].map((s) => p(at(cbox(w - 0.08, 0.004, 0.02, 0.001), 0, 0.024, s * (d / 2 - 0.05)), '#C9DAE6', 0))]);

// 들길의 나무 울타리 한 칸
export const fieldPost = () => mesh([...[-0.42, 0.42].map((x) => p(at(cbox(0.08, 0.62, 0.08, 0.02), x, 0.3, 0), '#A9723F', 0.24)), ...[0.24, 0.46].map((y) => p(at(cbox(1.0, 0.07, 0.04, 0.015), 0, y, 0.05), '#C48F58', 0.2))]);
// 버스 운전대: 앞(+z)을 본다. 가운데가 원점
export const steerWheel = () => mesh([
  p(torus(0.34, 0.036, 36, 8), '#3F4754', 0.24), ...[PI / 2, PI * 1.17, PI * 1.83].map((a) => p(bar([cos(a) * 0.05, sin(a) * 0.05, 0], [cos(a) * 0.32, sin(a) * 0.32, 0], 0.026, { seg: 8 }), '#5C6675', 0.2)),
  p(at(drum(0.1, 0.12, 0.07, { seg: 18, bevel: 0.02 }), 0, 0, 0.02, { rx: PI / 2 }), '#F2954B', 0.2), p(at(torus(0.06, 0.009, 18, 5), 0, 0, 0.06), '#FFF6E0', 0), p(at(cbox(0.075, 0.02, 0.05, 0.008), 0, 0.34, 0.025), '#F6C445', 0),
], MAT.glossy);

// ── 접이 의자와 바닷가 ─────────────────────────────────────────────────
// 의자의 한쪽 옆틀. s: 1 오른쪽, -1 왼쪽. 옆틀은 x로 옮겨 접었다 폈다 한다
export const CHAIR = { shut: 0.13, open: 0.44, seat: 0.5, back: 1.02 };
export function chairSide(s = 1) {
  const wood = '#C98D54';
  const rail = (a, b, r = 0.034, c = wood) => p(bar(a, b, r, { seg: 11 }), c, 0.22);
  const l = [
    rail([0, 0.03, 0.4], [0, 0.72, -0.2]), rail([0, 0.03, -0.36], [0, 0.74, 0.3]), // 엇갈린 다리
    rail([0, 0.42, -0.2], [0, 1.34, -0.44], 0.036), rail([0, 0.03, 0.4], [0, 0.03, -0.36], 0.03, '#B47640'),
    rail([0, CHAIR.seat, 0.36], [0, CHAIR.seat - 0.06, -0.26], 0.032),
    p(at(cbox(0.1, 0.045, 0.66, 0.02), s * 0.015, 0.77, 0.02), '#D9A25F', 0.2),
  ];
  for (const [y, z] of [[0.37, 0.09], [0.72, -0.2], [0.72, 0.28], [1.34, -0.44]]) l.push(p(at(drum(0.03, 0.03, 0.03, { seg: 12, bevel: 0.008 }), s * 0.04, y, z, { rz: PI / 2 }), '#8D98A2', 0.1));
  l.push(p(at(orb(0.045, 12, 8), 0, 1.36, -0.445), '#B47640', 0.1));
  return mesh(l);
}
// 천: 너비 1인 앉는 천과 등받이 천(scale.x로 늘어난다). 아래로 살짝 처진다
const canvas = (fn, lite) => {
  const l = [p(sheet(lite ? 8 : 16, lite ? 6 : 12, fn, { both: true }), '#F6E7C4', 0.14, 0.006)];
  for (const v of [0.07, 0.93]) for (let i = 0; i < 14; i++) { const [x, y, z] = fn((i + 0.5) / 14, v); l.push(flat(at(cbox(0.04, 0.008, 0.012, 0.002), x, y + 0.008, z + 0.006), '#C9A36B')); }
  return mesh(l);
};
export const seatCloth = (lite) => canvas((u, v) => [u - 0.5, CHAIR.seat + lerp(0.03, -0.03, v) - 0.075 * sin(u * PI) * (0.6 + 0.4 * sin(v * PI)), lerp(0.35, -0.24, v)], lite);
export const backCloth = (lite) => canvas((u, v) => [u - 0.5, lerp(0.74, 1.3, v), lerp(-0.285, -0.432, v) - 0.05 * sin(u * PI)], lite);
// 두 옆틀을 잇는 가로대(너비 1)
export const chairBars = () => mesh([[0.03, 0.4], [0.03, -0.36], [1.34, -0.44]].map(([y, z]) => p(bar([-0.5, y, z], [0.5, y, z], 0.026, { seg: 9 }), '#B47640', 0.2)));
// 개어 놓은 천 한 장
export const foldedCloth = () => mesh([0, 1, 2].map((i) => p(at(cbox(0.52 - i * 0.02, 0.045, 0.36 - i * 0.015, 0.02), 0.004 * i, 0.03 + i * 0.045, 0), i === 1 ? '#EBD7AC' : '#F6E7C4', 0.12)));
// 줄무늬 파라솔: 기둥 밑이 원점
export function parasol(lite = false) {
  const N = lite ? 16 : 32;
  const dome = (k) => { const l = []; for (let i = 0; i < 8; i++) if (i % 2 === k) l.push(sheet(N / 8, lite ? 4 : 8, (u, v) => { const a = ((i + u) / 8) * TAU; const r = 0.92 * sin(v * PI * 0.46); return [cos(a) * r, 1.98 + 0.42 * cos(v * PI * 0.46) - 0.05 * sin(u * PI) * v, sin(a) * r]; }, { both: true })); return l; };
  return mesh([...dome(0).map((g) => p(g, '#EF6A5A', 0.16)), ...dome(1).map((g) => p(g, '#FFF6E4', 0.16)), p(bar([0, 0, 0], [0, 2.42, 0], 0.03, { seg: 10 }), '#D9A25F', 0.2), p(at(orb(0.055, 12, 8), 0, 2.45, 0), '#E8B64A', 0.2), p(at(orb(0.24, 18, 8), 0, 0, 0, { s: [1, 0.4, 1] }), '#EBCB8F', 0.2)]);
}
// 모래밭과 뒤로 밀려오는 바닷물. userData.water가 살짝 들고난다
export function beach(lite = false) {
  const [w, d] = [4.6, 3.0];
  const edge = (u) => 0.93 + 0.07 * sin(u * 9) * cos(u * 4 + 1);
  const sand = sheet(lite ? 24 : 52, lite ? 16 : 34, (u, v) => { const a = u * TAU; const r = v * edge(a); const [x, z] = [cos(a) * r * (w / 2), sin(a) * r * (d / 2)]; return [x, 0.055 * (1 - v ** 6) + 0.012 * sin(x * 7 + z * 3) * (1 - v) - 0.09 * step(-0.55, -1.1, z), z]; }, { flip: true });
  const g = mesh([wash(p(sand, '#EBCB8F', 0.05, 0.03), '#D3A869', (x, y, z) => 0.6 * step(-0.35, -0.75, z))]);
  const rand = rngOf(4);
  const sea = sheet(lite ? 24 : 50, 10, (u, v) => { const x = (u - 0.5) * 4.5; return [x, 0.035 - 0.012 * v, lerp(-0.72 + 0.09 * sin(x * 2.2) + 0.05 * sin(x * 5 + 1), -1.75, v)]; }, { flip: true });
  const water = mesh([wash(p(sea, '#3FB0C9', 0, 0), '#BDECEE', (x, y, z) => 0.85 * step(-1.0, -0.72, z - 0.09 * sin(x * 2.2) - 0.05 * sin(x * 5 + 1))), flat(tube(lite ? 24 : 50, 5, (t) => { const x = (t - 0.5) * 4.4; return [x, 0.045, -0.72 + 0.09 * sin(x * 2.2) + 0.05 * sin(x * 5 + 1)]; }, () => 0.028), '#FFFFFF')], MAT.glossy);
  const bits = [];
  for (let i = 0; i < (lite ? 5 : 11); i++) { const [x, z] = [(rand() - 0.5) * 3.6, 0.1 + rand() * 0.9]; bits.push(p(at(hull(4, 10, (t, a) => [cos(a) * 0.05 * sin(t * PI) * (1 + 0.15 * cos(a * 5)), 0.03 * -cos(t * PI), sin(a) * 0.05 * sin(t * PI)]), x, 0.07, z, { ry: i }), ['#F7B6A5', '#FFF2DC', '#E9A77C'][i % 3], 0.2)); }
  g.add(water);
  if (bits.length) g.add(mesh(bits));
  g.userData.water = water;
  return g;
}
// 갈매기: 오른쪽(+x)을 보고 난다. userData.wings를 돌려 날갯짓한다
export function gull() {
  const body = mesh([p(hull(10, 14, (t, a) => { const [x, r] = along([[-0.2, 0.004], [-0.13, 0.045], [0, 0.075], [0.1, 0.066], [0.15, 0.05], [0.2, 0.045], [0.24, 0]], t); return [x, cos(a) * Math.max(0, r) + 0.03 * step(0.05, 0.2, x), sin(a) * Math.max(0, r)]; }), '#FDFBF4', 0.2), p(at(orb(0.022, 8, 6), 0.255, 0.028, 0, { s: [2, 0.7, 0.7] }), '#F2A33C', 0.1), ...[1, -1].map((s) => flat(at(orb(0.009, 6, 5), 0.195, 0.05, s * 0.036), '#2B2B33'))]);
  const wings = [1, -1].map((s) => mesh([wash(p(sheet(6, 3, (u, v) => { const c = 0.13 * (1 - 0.75 * u * u); return [0.05 - (v - 0.3) * c - 0.12 * u * u, 0.02 + 0.05 * sin(u * PI), s * (0.03 + 0.42 * u)]; }, { both: true }), '#D5DCE4', 0.1), '#4C5663', (x, y, z) => step(0.33, 0.42, abs(z)))]));
  const g = group(body, ...wings);
  g.userData.wings = wings;
  return g;
}
