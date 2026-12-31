// 별자리 잇기의 모형: 밤하늘 판, 별, 안반데기 배추밭 언덕. 바닥 가운데가 원점, 앞이 +z.
import { THREE, MAT, orb, at, rngOf } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, bar } from './hands-kit.mjs';
import { wash, step } from './hands-farm.mjs';

const { sin, cos, abs, PI } = Math;
const TAU = PI * 2;

export const SKY = { w: 3.7, h: 2.15, y: 1.42, z: -0.35 }; // 판의 너비, 높이, 가운데 높이, 앞뒤 자리
// 별의 자리는 하늘에서 잰 값(적경, 적위)을 펴 놓은 것이다. 북두칠성은 손잡이 끝에서 시작해 국자를 한 바퀴 돌아 닫는다
const DIPPER = [[-13.6, 49.3], [-8.6, 54.9], [-4.2, 56], [1.2, 57], [4.5, 53.7], [11.4, 56.4], [9.5, 61.75]].map(([x, y]) => [-0.72 + x * 0.066, 1.36 + (y - 55) * 0.066]);
const QUEEN = [[-6, 63.7], [-3.2, 60.2], [0.4, 60.7], [2.7, 56.5], [6.5, 59.15]].map(([x, y]) => [1.06 + x * 0.082, 1.78 + (y - 60) * 0.082]);
// 이어 그을 차례: [별 자리들, 닫는 별의 번호]
export const SIGNS = [{ name: '북두칠성', stars: DIPPER, path: [0, 1, 2, 3, 4, 5, 6, 3] }, { name: '카시오페이아', stars: QUEEN, path: [0, 1, 2, 3, 4] }];

export function skyBoard(lite = false) {
  const { w, h } = SKY;
  const rand = rngOf(21);
  const c = [new THREE.Color('#33589A'), new THREE.Color('#141F52')];
  const back = sheet(lite ? 12 : 28, lite ? 8 : 18, (u, v) => [(u - 0.5) * w, (v - 0.5) * h, 0], { flip: true });
  const night = flat(back, '#1B2A63');
  const [pos, col] = [night.attributes.position, night.attributes.color];
  const q = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const [x, y] = [pos.getX(i), pos.getY(i)];
    const milky = Math.exp(-(((y - 0.1 - x * 0.35) / 0.3) ** 2)) * 0.16; // 옅은 은하수
    q.lerpColors(c[0], c[1], step(-h / 2, h * 0.25, y)).lerp(new THREE.Color('#8FA8E0'), milky);
    col.setXYZ(i, q.r, q.g, q.b);
  }
  const l = [night];
  const all = SIGNS.flatMap((s) => s.stars);
  for (let i = 0; i < (lite ? 50 : 110); i++) {
    const [x, y] = [(rand() - 0.5) * (w - 0.2), (rand() - 0.5) * (h - 0.2)];
    if (all.some(([a, b]) => Math.hypot(a - x, b - SKY.y - y) < 0.16)) continue;
    l.push(flat(at(new THREE.CircleGeometry(0.005 + rand() * 0.008, 6), x, y, 0.004), i % 4 ? '#8FA5DC' : '#D7E2FF'));
  }
  const sky = mesh(l, MAT.glow);
  const wood = [];
  for (const s of [1, -1]) {
    wood.push(p(at(cbox(w + 0.22, 0.12, 0.12, 0.035), 0, s * (h / 2 + 0.03), 0), '#A9723F', 0.2, 0.03), p(at(cbox(0.12, h + 0.1, 0.12, 0.035), s * (w / 2 + 0.03), 0, 0), '#9A6538', 0.2, 0.03));
    wood.push(p(bar([s * (w / 2 - 0.3), -h / 2, -0.03], [s * (w / 2 - 0.2), -SKY.y, -0.28], 0.05), '#8F5D33', 0.2));
    for (const t of [1, -1]) wood.push(p(at(orb(0.055, 14, 9), s * (w / 2 + 0.03), t * (h / 2 + 0.03), 0.055), '#E8B64A', 0.2));
  }
  return new THREE.Group().add(sky, mesh(wood));
}
// 별: 네 갈래로 반짝이는 빛. 가운데가 원점, 앞을 본다
export function skyStar(r = 0.07, color = '#FFF1B8') {
  const ray = (a, len, w) => flat(at(new THREE.ShapeGeometry(new THREE.Shape([[0, len], [w, 0], [0, -len], [-w, 0]].map(([x, y]) => new THREE.Vector2(x, y)))), 0, 0, 0.002, { rz: a }), color);
  return mesh([flat(at(new THREE.CircleGeometry(r * 0.62, 20), 0, 0, 0.004), '#FFFFFF'), ray(0, r * 1.9, r * 0.36), ray(PI / 2, r * 1.9, r * 0.36), ray(PI / 4, r * 1.05, r * 0.3), ray(-PI / 4, r * 1.05, r * 0.3)], MAT.glow);
}
// 두 자리를 잇는 빛줄기: 길이 1(왼쪽 끝이 원점). scale.x로 늘인다
export const beam = (color = '#FFE08A') => mesh([flat(at(new THREE.PlaneGeometry(1, 0.03), 0.5, 0, 0), color)], MAT.glow);
// 배추 한 포기: 둥근 속을 넓은 겉잎이 오목하게 감싼다
function cabbage(x, y, z, s, seed, lite) {
  const l = [p(at(orb(0.07 * s, lite ? 6 : 9, lite ? 4 : 6), x, y + 0.075 * s, z, { s: [1, 1.05, 1] }), '#DDEB9E', 0.2)];
  const n = lite ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const wide = sheet(2, 3, (u, v) => { const a = (u - 0.5) * 2.1 * sin(Math.min(1, 0.25 + v) * PI * 0.62); const r = s * (0.045 + 0.085 * sin(v * PI * 0.62) + 0.045 * v * v); return [sin(a) * r, s * (0.15 * v - 0.055 * v ** 4 * (1 + abs(u - 0.5))), cos(a) * r]; }, { both: true });
    l.push(at(p(wide, i % 2 ? '#7DB24A' : '#98C75E', 0.3), x, y, z, { ry: (i / n) * TAU + seed }));
  }
  return l;
}
// 언덕을 따라 굽은 배추 이랑. 앞에 놓는다
export function cabbageHill(lite = false) {
  const top = (x, z) => 0.2 + 0.16 * cos(x * 0.9 + 0.3) - 0.24 * (z + 0.3) ** 2 * 0.6 - z * 0.12;
  const ground = sheet(lite ? 24 : 54, lite ? 10 : 24, (u, v) => { const [x, z] = [(u - 0.5) * 4.6, (v - 0.5) * 1.5]; return [x, Math.max(0, top(x, z)) + 0.018 * cos((z - 0.12 * cos(x * 1.1)) * 17), z]; });
  const l = [wash(p(ground, '#8A5B38', 0.1, 0.04), '#6B8F42', (x, y, z) => 0.55 * step(-0.2, -1, cos((z - 0.12 * cos(x * 1.1)) * 17)))];
  const rows = [-0.52, -0.15, 0.22, 0.59];
  rows.forEach((r, k) => {
    const n = lite ? 8 : 11;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * 4.2 + (k % 2) * 0.12;
      const z = r + 0.12 * cos(x * 1.1);
      l.push(...cabbage(x, Math.max(0, top(x, z)), z, 1.15 + 0.2 * sin(i * 2.1 + k), i + k, lite || k < 2));
    }
  });
  return mesh(l);
}
