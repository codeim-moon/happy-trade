// 바닷가 체험의 모형: 튜브와 검은 돌 바다(물놀이장), 바닷길 버스와 정류장. 바닥 가운데가 원점, 앞이 +z.
import { THREE, PAL, MAT, orb, torus, drum, lathe, at, lerp, clamp, rngOf } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, group, bar } from './hands-kit.mjs';
import { hull, tube, wash, step, tone, lumpy } from './hands-farm.mjs';
import { dye, ramp } from './hands-lunch.mjs';
import { lavaRock } from './hands-doll.mjs';

const { sin, cos, abs, PI, hypot } = Math;
const TAU = PI * 2;

// ── 튜브 던져 주기 ────────────────────────────────────────────────────
// 줄무늬 튜브: 눕혀 놓은 도넛. 안쪽 이음선과 바람 넣는 꼭지. rope면 줄을 두른 구조 튜브
export function swimRing(color, { rope = false, lite = false } = {}) {
  const [R, r] = [0.225, 0.078];
  const [n, m] = [lite ? 24 : 48, lite ? 9 : 16];
  const skin = dye(hull(n, m, (t, a) => {
    const w = R + r * cos(a);
    return [w * cos(t * TAU), r + r * sin(a) * 0.94, w * sin(t * TAU)];
  }, true), (x, y, z, i) => {
    const k = ((Math.floor(i / 6 / m) / n) * (rope ? 4 : 6)) % 1; // 몇째 칸인가로 나눠야 줄무늬 끝이 반듯하다
    return tone(k < (rope ? 0.3 : 0.5) ? '#FFFBF1' : color, 0.86 + 0.16 * step(0, r * 1.8, y));
  });
  const l = [skin, p(at(orb(0.013, 8, 5), R - 0.03, r * 1.92, 0.05), '#FFFFFF', 0.1)];
  if (rope) for (let q = 0; q < 4; q++) l.push(p(tube(10, 5, (t) => { const a = q * PI / 2 + 0.55 + t * 1.05; const w = R + r + 0.012 + 0.035 * sin(t * PI); return [w * cos(a), r, w * sin(a)]; }, () => 0.0085, { up: [0, 1, 0] }), '#F7EBD0', 0.1));
  return mesh(l, MAT.glossy);
}
export const COVE = { x: 2.05, z: 1.05, y: 0.1 }; // 바다의 반지름과 물 높이
// 검은 돌로 둘러싸인 작은 바다. userData.water: 일렁이는 물낯
export function cove(lite = false) {
  const rand = rngOf(4);
  const water = new THREE.Mesh(dye(hullDisc(lite ? 9 : 16, lite ? 30 : 56, (q, a) => [cos(a) * COVE.x * q, COVE.y, sin(a) * COVE.z * q]), (x, y, z) => {
    const q = hypot(x / COVE.x, z / COVE.z);
    const net = Math.max(0, sin(x * 7 + sin(z * 6) * 1.6) * sin(z * 9 + sin(x * 5) * 1.4)); // 물빛 그물
    return ramp(['#2FA6BF', '#3BB4C6', '#4FC3CE', '#6FD2D2', '#A6E7DC'], q * 0.8 + 0.16 * net + (q > 0.95 ? 0.5 : 0));
  }), MAT.glossy);
  // 물가의 모래
  const l = [dye(sheet(48, 4, (u, v) => { const [a, q] = [-u * TAU, 0.96 + v * 0.3]; return [cos(a) * COVE.x * q, COVE.y + 0.012 - 0.1 * v ** 1.5, sin(a) * (COVE.z + 0.02) * q]; }), (x, y, z) => ramp(['#F6E7C4', '#EBD3A0', '#E2C68E'], 0.5 + 0.5 * sin(x * 13) * sin(z * 17)))];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const front = sin(a) > 0.35; // 앞쪽 돌은 낮아서 물이 잘 보인다
    const r = front ? 0.13 + rand() * 0.07 : 0.2 + rand() * 0.13;
    l.push(at(lavaRock(r, i + 1, lite || front), cos(a) * (COVE.x + 0.06 + rand() * 0.06), -0.02, sin(a) * (COVE.z + 0.05 + rand() * 0.06), { ry: rand() * 6 }));
  }

  // 물놀이 구역을 알리는 부표 줄
  const floats = [];
  const line = (t) => [lerp(-1.62, 1.62, t), COVE.y + 0.03 + 0.012 * sin(t * 40), -0.62 - 0.16 * sin(t * PI)];
  floats.push(p(tube(lite ? 14 : 30, 5, line, () => 0.011, { up: [0, 1, 0] }), '#F7EBD0', 0.05));
  for (let i = 0; i < 13; i++) floats.push(p(at(orb(0.046, lite ? 7 : 12, lite ? 5 : 8), ...line((i + 0.5) / 13), { s: [1.25, 1, 1] }), i % 2 ? '#FFF9EC' : '#F0603F', 0.16));
  const g = group(mesh(l), water, mesh(floats, MAT.glossy));
  g.userData.water = water;
  return g;
}
// 고리마다 넓어지는 둥근 판(가운데가 한 점)
function hullDisc(rings, sides, fn) {
  const g = sheet(sides, rings, (u, v) => fn(v, -u * TAU));
  return g.index ? g.toNonIndexed() : g;
}
// 모래밭에 깐 줄무늬 돗자리
export function beachMat(w = 2.7, d = 0.62) {
  const n = 18;
  const cloth = dye(sheet(n, 4, (u, v) => [(u - 0.5) * w, 0.022 + 0.008 * sin(u * 23 + v * 5), (v - 0.5) * d + 0.012 * sin(u * 17)], { flip: true }), (x, y, z, i) => (Math.floor(((x / w + 0.5) * n) / 1) % 3 === 0 ? '#F6C860' : Math.floor((x / w + 0.5) * n) % 3 === 1 ? '#FFF6E0' : '#F29A7C'), true);
  return mesh([cloth, p(at(cbox(w, 0.02, d, 0.008), 0, 0.01, 0), '#D9A860', 0.1)]);
}

// ── 바닷길 버스 ───────────────────────────────────────────────────────
export const SEATS = [-1.02, -0.52, -0.02, 0.48]; // 손님 자리의 x. 맨 앞은 기사 자리
const BUS = { len: 3.1, y0: 0.24, sill: 0.8, top: 1.5, d: 0.92 };
// 이쪽 벽을 창턱까지만 그려 안이 들여다보이는 버스. 오른쪽(+x)이 앞. userData.wheels: 구르는 바퀴
export function seaBus(lite = false) {
  const { len, y0, sill, top, d } = BUS;
  const [coat, coat2, cream] = ['#F6B93B', '#E59D22', '#FFF4DA'];
  const X = len / 2;
  const n = lite ? 20 : 40;
  // 옆모습: 모서리가 둥근 네모. side 1이면 이쪽, -1이면 저쪽 벽
  const round = (x) => Math.max(0, 1 - Math.sqrt(Math.max(0, 1 - Math.max(0, (abs(x) - X + 0.16) / 0.16) ** 2))); // 끝에서 안으로 말리는 정도
  const wall = (side, a, b, color, rows = 4) => p(sheet(n, rows, (u, v) => {
    const x = (u - 0.5) * len;
    return [x * 0.999, lerp(a, b, v), side * (d / 2 - 0.16 * round(x) + 0.012 * sin(v * PI))];
  }, { flip: side > 0, both: side < 0 }), color, 0.14, 0.008);
  const l = [wall(1, y0, sill, coat), wall(-1, y0, sill, coat), wall(-1, top - 0.1, top + 0.02, cream, 1), wall(1, top - 0.1, top + 0.02, cream, 1)];
  // 앞뒤 벽
  for (const s of [1, -1]) {
    l.push(p(at(sheet(1, 5, (u, v) => [0, lerp(y0, sill, v), (u - 0.5) * (d - 0.3)], { both: true }), s * X, 0, 0), s > 0 ? coat : coat2, 0.14));
    l.push(p(at(cbox(0.1, 0.13, d - 0.16, 0.045), s * (X + 0.005), y0 + 0.07, 0), '#8B96A0', 0.2)); // 범퍼
    l.push(p(at(cbox(0.05, 0.12, d - 0.26, 0.02), s * (X - 0.015), top - 0.04, 0), cream, 0.1));
  }
  // 지붕: 가운데가 살짝 부풀고 모서리가 둥글다
  l.push(p(hull(lite ? 6 : 10, lite ? 20 : 40, (t, a) => {
    const f = (v, e = 0.35) => Math.sign(v) * abs(v) ** e;
    const k = sin(t * PI) ** 0.32;
    return [f(cos(a)) * (X + 0.03) * k, top + 0.085 - cos(t * PI) * 0.085, f(sin(a)) * (d / 2 + 0.03) * k];
  }), cream, 0.16, 0.01));
  for (const x of [-0.75, 0.05]) l.push(p(at(cbox(0.42, 0.07, 0.4, 0.03), x, top + 0.19, 0), '#E9D9B4', 0.2));
  // 바닥과 창틀, 기둥
  l.push(p(at(cbox(len - 0.1, 0.05, d - 0.06, 0.015), 0, 0.42, 0), '#B98A5B', 0.1));
  l.push(p(at(cbox(len - 0.2, 0.045, 0.05, 0.018), 0, sill, d / 2 + 0.005), cream, 0.1), p(at(cbox(len - 0.2, 0.045, 0.05, 0.018), 0, sill, -d / 2 - 0.005), cream, 0.1));
  for (const x of [-X + 0.13, -0.77, -0.27, 0.23, 0.76, X - 0.13]) l.push(p(at(cbox(0.055, top - sill, 0.05, 0.018), x, (top + sill) / 2, -d / 2 + 0.02), cream, 0.1));
  for (const x of [-X + 0.13, 0.76, X - 0.13]) l.push(p(at(cbox(0.055, top - sill, 0.05, 0.018), x, (top + sill) / 2, d / 2 - 0.02), cream, 0.1));
  // 옆구리의 물결 무늬: 파도 머리와 흰 거품
  const crest = (x) => 0.5 + 0.06 * abs(sin(x * 4.2)) ** 0.7;
  const band = (lo, hi, color, out) => flat(sheet(lite ? 40 : 90, 1, (u, v) => { const x = (u - 0.5) * (len - 0.34); return [x, v ? hi(x) : lo(x), d / 2 + out]; }, { flip: true }), color);
  l.push(band(() => y0 + 0.02, crest, '#3FA3C4', 0.013), band(crest, (x) => crest(x) + 0.028, '#FFFFFF', 0.015), band(() => y0 + 0.02, (x) => crest(x + 0.4) - 0.1, '#2E86AE', 0.015));
  // 앞문, 전조등, 뒷등, 운전대, 의자
  l.push(p(at(cbox(0.36, 0.52, 0.02, 0.008), 1.04, 0.53, d / 2 + 0.014), cream, 0.1), flat(at(cbox(0.14, 0.4, 0.01, 0.004), 0.955, 0.55, d / 2 + 0.026), '#BFE4EE'), flat(at(cbox(0.14, 0.4, 0.01, 0.004), 1.125, 0.55, d / 2 + 0.026), '#BFE4EE'));
  for (const z of [0.27, -0.27]) l.push(p(at(drum(0.075, 0.075, 0.05, { seg: 14, bevel: 0.015 }), X + 0.01, 0.5, z, { rz: PI / 2 }), '#FFF3C2', 0.05));
  l.push(p(at(orb(0.05, 10, 7), -X - 0.005, 0.5, 0.28), '#DE4B3A', 0.1));
  const seat = (x, color) => [p(at(cbox(0.36, 0.1, 0.62, 0.04), x, 0.56, -0.02), color, 0.16), p(at(cbox(0.1, 0.42, 0.62, 0.045), x - 0.19, 0.76, -0.02), color, 0.16), p(at(cbox(0.22, 0.12, 0.4, 0.02), x, 0.48, -0.02), '#7E8890', 0.1)];
  for (const x of SEATS) l.push(...seat(x, '#4FA7A0'));
  l.push(...seat(1.0, '#D9694E'), p(at(torus(0.12, 0.016, 18, 6), 1.33, 0.92, -0.02, { ry: PI / 2, rz: 0, rx: 0 }), '#3A3F4C', 0.1), p(bar([1.45, 0.66, -0.02], [1.33, 0.92, -0.02], 0.016), '#3A3F4C', 0.1));
  // 바퀴 자리(검은 반원)
  for (const x of [-0.98, 0.62]) l.push(flat(at(new THREE.CircleGeometry(0.27, 24, 0, PI), x, y0 - 0.001, d / 2 + 0.018), '#4A3A2A'));
  l.push(flat(sheet(1, 1, (u, v) => [X - 0.02, lerp(sill, top - 0.08, v), (0.5 - u) * (d - 0.34)], { both: true }), '#CBEAF0')); // 앞 유리. 옆 창은 비워 바다가 내다보인다
  const g = group(mesh(l));
  g.userData.wheels = [-0.98, 0.62].map((x) => {
    const w = mesh([
      p(at(torus(0.165, 0.062, lite ? 18 : 30, lite ? 6 : 10), 0, 0, 0), '#3E424B', 0.2), p(at(drum(0.13, 0.13, 0.09, { seg: 20, bevel: 0.02 }), 0, 0, 0, { rx: PI / 2 }), '#D7DDE0', 0.1),
      ...[0, 1, 2, 3, 4].map((i) => flat(at(orb(0.017, 7, 5), cos(i * TAU / 5) * 0.075, sin(i * TAU / 5) * 0.075, 0.045), '#7D8790')), p(at(orb(0.03, 10, 6), 0, 0, 0.045), '#F6B93B', 0.1),
    ]);
    w.position.set(x, 0.226, d / 2 - 0.03);
    g.add(w);
    return w;
  });
  return g;
}
// 버스가 달릴 때 뒤로 일어서는 바다: 하늘, 먼 섬, 물결. 밑변이 원점, 높이 1.95
export function seaView(lite = false) {
  const [w, h, sea] = [15, 1.95, 0.98];
  const l = [dye(sheet(1, 6, (u, v) => [(u - 0.5) * w, sea + (h - sea) * v, 0], { flip: true }), (x, y) => ramp(['#FFF1CF', '#CDEBF0', '#8FD0EA'], (y - sea) / (h - sea)))];
  l.push(dye(sheet(lite ? 60 : 150, 8, (u, v) => [(u - 0.5) * w, sea * v, 0.004], { flip: true }), (x, y) => ramp(['#8FE0D4', '#4DBFCB', '#2B93B8', '#2B7FAE'], y / sea + 0.12 * sin(x * 5 + y * 26) * sin(x * 2.3 - y * 9))));
  const hill = (x, r, tall, color, z) => l.push(flat(sheet(16, 1, (u, v) => [x + (u - 0.5) * 2 * r, sea - 0.01 + v * tall * (cos((u - 0.5) * TAU) * 0.5 + 0.5) ** 0.8, z], { flip: true }), color));
  for (const [x, r, tall] of [[-5.4, 0.8, 0.26], [-2.6, 1.1, 0.34], [0.9, 0.5, 0.2], [1.5, 0.8, 0.3], [4.6, 1.0, 0.36]]) (hill(x, r, tall, '#7FB9A0', 0.006), hill(x + 0.3, r * 0.6, tall * 0.6, '#5E9F83', 0.008));
  for (let i = 0; i < 46; i++) { // 물비늘
    const [x, y] = [((i * 0.618) % 1 - 0.5) * w, 0.08 + ((i * 0.377) % 1) * 0.82];
    l.push(flat(at(new THREE.CircleGeometry(1, 8), x, y, 0.01, { s: [0.05 + 0.13 * (1 - y), 0.008 + 0.012 * (1 - y), 1] }), '#E9FBF7'));
  }
  const cloud = (x, y, k) => [[0, 0, 0.12], [0.13, 0.03, 0.15], [0.29, 0, 0.12], [0.15, -0.04, 0.1]].forEach(([a, b, r]) => l.push(flat(at(new THREE.CircleGeometry(r * k, 18), x + a * k, y + b * k, 0.012), '#FFFFFF')));
  for (const [x, y, k] of [[-6, 1.62, 1], [-3.6, 1.72, 0.8], [-0.8, 1.6, 1.1], [2.4, 1.74, 0.8], [5.2, 1.6, 1]]) cloud(x, y, k);
  return mesh(l);
}
// 버스 정류장 팻말: 둥근 판에 버스 그림
export function busSign() {
  const l = [p(at(drum(0.17, 0.2, 0.07, { seg: 12, bevel: 0.02 }), 0, 0.035, 0), '#8B96A0', 0.2), p(bar([0, 0.05, -0.02], [0, 1.4, -0.02], 0.024), '#F7F1E2', 0.06)];
  l.push(p(at(drum(0.24, 0.24, 0.045, { seg: 22, bevel: 0.015 }), 0, 1.52, 0, { rx: PI / 2 }), '#3C86B8', 0.1), flat(at(new THREE.RingGeometry(0.195, 0.215, 24), 0, 1.52, 0.0235), '#FFFFFF'));
  l.push(flat(at(cbox(0.24, 0.13, 0.012, 0.006), 0, 1.535, 0.026), '#FFFFFF'), ...[-0.072, 0, 0.072].map((x) => flat(at(cbox(0.052, 0.05, 0.006, 0.003), x, 1.555, 0.034), '#3C86B8')), ...[-0.07, 0.07].map((x) => flat(at(new THREE.CircleGeometry(0.027, 14), x, 1.468, 0.033), '#FFFFFF')));
  return mesh(l);
}
// 길가의 작은 귤나무
export function roadTree(seed = 1, lite = false) {
  const rand = rngOf(seed);
  const l = [p(tube(6, 8, (t) => [0.02 * sin(t * 3), t * 0.42, 0], (t) => 0.05 - 0.018 * t), '#8D6B48', 0.3)];
  const lump = lumpy({ y: 0.68, r: 0.32, s: [1.08, 0.9, 1] }, lite ? 16 : 34, 0.2, lite ? { rings: 9, sides: 14 } : { rings: 22, sides: 34, turn: seed });
  l.push(wash(wash(p(lump, '#5FA24B', 0.4, 0.04, seed), '#2F6F33'), '#A0CE63', (x, y, z, nx, ny) => 0.45 * step(0.3, 0.95, ny)));
  for (let i = 0; i < 9; i++) {
    const [a, y] = [rand() * TAU, (rand() - 0.4) * 1.3];
    const c = cos(y);
    l.push(p(at(orb(0.055, lite ? 7 : 10, 6), sin(a) * c * 0.35, 0.67 + sin(y) * 0.3, cos(a) * c * 0.33), '#F7901E', 0.2));
  }
  return mesh(l);
}
