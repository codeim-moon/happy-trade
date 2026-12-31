// 탈것: 산길을 넘는 트럭과 "트럭 타는 곳" 팻말, 친구 마을에 초대받아 갈 때 타는 물 위 비행기(맨 아래). 짐칸 뒤쪽에 둘이 나란히 앉는 긴 의자가 있다(userData.seats).
// 트럭은 네 바퀴가 닿는 바닥 가운데가 원점, 앞이 +z. 길이 3.4m, 폭 1.7m, 높이 2m쯤(주인공 키 1.7m에 맞춘 장난감 트럭).
// 몸통은 한 메시가 고화질/가벼운 모양을 갈아 끼우고(parts.mjs의 finish swap), 바퀴 넷은 따로 돈다(userData.wheels, x축).
import { THREE, PAL, rbox, lathe, torus, drum, at, orb } from '../kit.mjs';
import { cbox, Bag, finish, sheet, rod } from './parts.mjs';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CREAM = ['#F6E7C6', '#EBD8AE', '#FCF3DE'];
const TYRE = '#6A5144';
const HUB = '#E3C79C';
const DARK = '#7A4E32';
const GLASS = '#A9D3E2';
const LAMP = '#FFE7A6';
const WHEEL_R = 0.36;
const WHEELS = [
  [0.72, 1.02],
  [-0.72, 1.02],
  [0.72, -0.98],
  [-0.72, -0.98],
];

// 바퀴 하나(통통한 타이어와 둥근 휠). side: +1이면 휠이 +x를 본다
function wheelBag(side, lightOnly) {
  const bag = new Bag();
  const turn = { rz: (-side * Math.PI) / 2 };
  const lite = lightOnly ? 'solid' : 'lite';
  bag.put(lite, at(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.26, 9), 0, 0, 0, turn), TYRE, { shade: 0.22, jitter: 0 });
  bag.put(lite, at(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 7), side * 0.135, 0, 0, turn), HUB, { shade: 0.1, jitter: 0 });
  if (lightOnly) return bag;
  bag.put('hi', at(lathe([[0.21, -0.13], [0.31, -0.13], [0.36, -0.07], [0.36, 0.07], [0.31, 0.13], [0.21, 0.12]], 14), 0, 0, 0, turn), TYRE, { shade: 0.24, jitter: 0.02 });
  bag.put('hi', at(lathe([[0.001, -0.13], [0.21, -0.13]], 14), 0, 0, 0, turn), TYRE, { shade: 0.1, jitter: 0 });
  bag.put('hi', at(lathe([[0.21, 0.12], [0.19, 0.15], [0.11, 0.17], [0.001, 0.17]], 14), 0, 0, 0, turn), HUB, { shade: 0.16, jitter: 0.015 });
  // 휠의 못 네 개(바퀴가 구르는 것이 보인다)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    bag.put('fine', at(box(0.03, 0.05, 0.05), side * 0.168, Math.cos(a) * 0.12, Math.sin(a) * 0.12, { rx: a }), DARK, { shade: 0, jitter: 0 });
  }
  return bag;
}

function truckBag(island, lightOnly) {
  const bag = new Bag();
  const wood = PAL.roof[island] ?? PAL.roof.A; // 짐칸 널은 그 지역의 색
  const crate = PAL.wood;
  const lite = lightOnly ? 'solid' : 'lite';

  // ── 두 화면이 함께 쓰는 것: 유리창과 앞 등 ──
  bag.put('shiny', at(cbox(1.1, 0.5, 0.07, 0.03), 0, 1.5, 1.652, { rx: -0.07 }), GLASS, { shade: 0.2, jitter: 0, top: '#D5EEF5' });
  for (const s of [1, -1]) bag.put('shiny', at(box(0.05, 0.46, 0.6), s * 0.772, 1.5, 1.04), GLASS, { shade: 0.2, jitter: 0, top: '#D5EEF5' });
  for (const s of [1, -1]) bag.put('glow', at(box(0.15, 0.15, 0.04), s * 0.5, 0.84, 1.705), LAMP, { shade: 0, jitter: 0 });

  // ── 가벼운 화면: 단순한 덩어리 ──
  bag.put(lite, at(box(1.5, 0.2, 3.2), 0, 0.52, -0.05), DARK, { shade: 0.15, jitter: 0 });
  bag.put(lite, at(rbox(1.56, 1.34, 1.3, 0.3, 1), 0, 1.25, 1.02), CREAM[0], { shade: 0.14, jitter: 0, top: CREAM[2] });
  bag.put(lite, at(box(1.66, 0.46, 1.42), 0, 0.74, 1.0), CREAM[1], { shade: 0.12, jitter: 0 });
  bag.put(lite, at(box(1.6, 0.16, 0.16), 0, 0.52, 1.74), wood[3], { shade: 0.1, jitter: 0 });
  bag.put(lite, at(box(1.7, 0.1, 2.06), 0, 0.63, -0.7), wood[1], { shade: 0.1, jitter: 0 });
  for (const s of [1, -1]) bag.put(lite, at(box(0.07, 0.52, 2.0), s * 0.82, 0.94, -0.7), wood[0], { shade: 0.18, jitter: 0 });
  bag.put(lite, at(box(1.62, 0.52, 0.07), 0, 0.94, -1.7), wood[0], { shade: 0.18, jitter: 0 });
  bag.put(lite, at(box(1.62, 0.78, 0.07), 0, 1.07, 0.3), wood[2], { shade: 0.18, jitter: 0 });
  bag.put(lite, at(box(1.46, 0.6, 0.72), 0, 0.98, -0.22), crate[2], { shade: 0.2, jitter: 0 });
  bag.put(lite, at(box(0.66, 0.5, 0.62), 0.06, 1.53, -0.2, { ry: 0.2 }), crate[0], { shade: 0.2, jitter: 0 });
  bag.put(lite, at(box(1.56, 0.08, 0.4), 0, 0.92, -1.26), crate[1], { shade: 0.1, jitter: 0 });
  if (lightOnly) return bag;

  // ── 고화질 ──
  bag.put('hi', at(cbox(1.2, 0.16, 3.1, 0.05), 0, 0.5, -0.02), DARK, { shade: 0.2, jitter: 0.02 });
  // 운전칸: 둥근 덩어리, 아래는 조금 넓은 몸통(흙받이)
  bag.put('hi', at(rbox(1.56, 1.34, 1.3, 0.34, 3), 0, 1.25, 1.02), CREAM[0], { shade: 0.14, jitter: 0.012, top: CREAM[2] });
  bag.put('hi', at(rbox(1.66, 0.5, 1.42, 0.2, 2), 0, 0.73, 1.0), CREAM[1], { shade: 0.16, jitter: 0.012 });
  bag.put('hi', at(cbox(1.62, 0.17, 0.2, 0.07), 0, 0.52, 1.72), wood[3], { shade: 0.16, jitter: 0.02 });
  // 얼굴: 둥근 앞 등 두 개와 웃는 입
  for (const s of [1, -1]) {
    bag.put('fineGlow', at(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 10), s * 0.5, 0.84, 1.71, { rx: Math.PI / 2 }), LAMP, { shade: 0, jitter: 0 });
    bag.put('fine', at(torus(0.115, 0.022, 12, 4), s * 0.5, 0.84, 1.705), wood[3], { shade: 0, jitter: 0 });
    bag.put('fine', at(cbox(0.07, 0.17, 0.06, 0.02), s * 0.86, 1.46, 1.5), CREAM[1], { shade: 0.1, jitter: 0 }); // 옆 거울
    bag.put('fine', at(cbox(0.03, 0.05, 0.16, 0.012), s * 0.835, 1.08, 0.7), wood[3], { shade: 0, jitter: 0 }); // 문 손잡이
  }
  bag.put('fine', at(torus(0.15, 0.02, 8, 4, 2.1), 0, 0.93, 1.712, { rz: Math.PI + (Math.PI - 2.1) / 2 }), DARK, { shade: 0, jitter: 0 });
  // 짐칸: 바닥, 기둥, 틈이 난 널
  bag.put('hi', at(cbox(1.7, 0.12, 2.06, 0.04), 0, 0.62, -0.7), wood[1], { shade: 0.14, jitter: 0.02 });
  for (const s of [1, -1]) {
    for (const z of [-1.66, -0.7, 0.26]) bag.put('hi', at(cbox(0.1, 0.66, 0.1, 0.03), s * 0.82, 1.0, z), wood[3], { shade: 0.2, jitter: 0.02 });
    bag.put('hi', at(cbox(0.06, 0.2, 1.98, 0.025), s * 0.82, 0.86, -0.7), wood[0], { shade: 0.16, jitter: 0.03, seed: 3 + s });
    bag.put('hi', at(cbox(0.06, 0.2, 1.98, 0.025), s * 0.82, 1.13, -0.7), wood[2], { shade: 0.16, jitter: 0.03, seed: 5 + s });
  }
  bag.put('hi', at(cbox(1.6, 0.2, 0.06, 0.025), 0, 0.86, -1.7), wood[2], { shade: 0.16, jitter: 0.03, seed: 7 });
  bag.put('hi', at(cbox(1.6, 0.2, 0.06, 0.025), 0, 1.13, -1.7), wood[0], { shade: 0.16, jitter: 0.03, seed: 8 });
  bag.put('hi', at(cbox(1.6, 0.2, 0.06, 0.025), 0, 0.86, 0.3), wood[0], { shade: 0.16, jitter: 0.03, seed: 9 });
  bag.put('hi', at(cbox(1.6, 0.2, 0.06, 0.025), 0, 1.13, 0.3), wood[2], { shade: 0.16, jitter: 0.03, seed: 10 });
  bag.put('hi', at(cbox(1.6, 0.2, 0.06, 0.025), 0, 1.4, 0.3), wood[0], { shade: 0.16, jitter: 0.03, seed: 11 });
  // 짐칸 뒤의 긴 의자: 널 한 장, 받침 둘, 방석 둘
  bag.put('hi', at(cbox(1.56, 0.07, 0.4, 0.03), 0, 0.915, -1.26), crate[1], { shade: 0.16, jitter: 0.03, seed: 31 });
  for (const s of [1, -1]) {
    bag.put('hi', at(cbox(0.1, 0.24, 0.34, 0.03), s * 0.58, 0.78, -1.26), crate[3], { shade: 0.16, jitter: 0.02 });
    bag.put('hi', at(cbox(0.56, 0.05, 0.36, 0.025), s * 0.39, 0.965, -1.26), s > 0 ? PAL.cloth.yellow : PAL.cloth.red, { shade: 0.14, jitter: 0.02, seed: 33 + s });
  }
  // 물건 상자 셋(둘 위에 하나)과 묶은 끈
  const crates = [
    [-0.39, 0.98, -0.2, 0.72, 0.6, 0.7, 0.06, crate[2]],
    [0.39, 0.98, -0.24, 0.72, 0.6, 0.7, -0.08, crate[0]],
    [0.04, 1.53, -0.2, 0.66, 0.5, 0.62, 0.22, crate[2]],
  ];
  crates.forEach(([x, y, z, w, h, d, ry, color], i) => {
    bag.put('hi', at(cbox(w, h, d, 0.035), x, y, z, { ry }), color, { shade: 0.18, jitter: 0.03, seed: 20 + i });
    // 모서리 덧널
    const frame = new Bag();
    for (const sx of [1, -1]) for (const sz of [1, -1]) frame.put('fine', at(box(0.07, h + 0.02, 0.07), (sx * (w - 0.05)) / 2, 0, (sz * (d - 0.05)) / 2), crate[3], { shade: 0.1, jitter: 0 });
    frame.put('fine', at(box(w + 0.02, 0.06, 0.07), 0, h / 2 - 0.03, -(d - 0.05) / 2), crate[3], { shade: 0, jitter: 0 });
    frame.put('fine', at(box(w + 0.02, 0.06, 0.07), 0, h / 2 - 0.03, (d - 0.05) / 2), crate[3], { shade: 0, jitter: 0 });
    bag.place(frame, x, y, z, { ry });
  });
  for (const x of [-0.39, 0.39]) bag.put('fine', at(box(0.045, 0.012, 0.74), x, 1.288, -0.22), '#EAD9B0', { shade: 0, jitter: 0 });
  bag.put('fine', at(box(0.045, 0.012, 0.66), 0.04, 1.788, -0.2, { ry: 0.22 }), '#EAD9B0', { shade: 0, jitter: 0 });
  return bag;
}

// quality: 'high'(두 모양을 다 갖고 화면에 맞춰 갈아 끼운다) | 'light'(가벼운 모양만). cargo는 지금 상자만 싣는다.
export function buildTruck({ quality = 'high', cargo = 'crate', island = 'A' } = {}) {
  const lightOnly = quality === 'light';
  const key = `${island}:${lightOnly ? 'light' : 'high'}`;
  const group = finish(
    `truck:${key}`,
    () => ({
      bag: truckBag(island, lightOnly),
      data: { anchor: 2.5, size: [1.7, 3.4], name: 'truck', island, cargo, seats: [V3(-0.39, 0.98, -1.24), V3(0.39, 0.98, -1.24)], bed: V3(0, 0.68, -0.2), lights: [V3(0.5, 0.84, 1.72), V3(-0.5, 0.84, 1.72)], wheelRadius: WHEEL_R },
    }),
    { swap: !lightOnly },
  );
  group.name = 'truck';
  group.userData.wheels = WHEELS.map(([x, z]) => {
    const side = Math.sign(x);
    const wheel = finish(`truck-wheel:${side}:${lightOnly ? 'light' : 'high'}`, () => wheelBag(side, lightOnly), { swap: !lightOnly });
    wheel.name = 'wheel';
    wheel.position.set(x, WHEEL_R, z);
    wheel.userData.moving = true;
    group.add(wheel);
    return wheel;
  });
  let n = 0;
  group.traverse((node) => {
    const g = node.isMesh ? node.geometry : null;
    if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  group.userData.triangles = Math.round(n); // 지금 끼운 모양(처음에는 가벼운 모양)의 세모 수. 고화질 수는 화면에 그린 뒤 다시 세어야 한다
  return group;
}

// 트럭 타는 곳 팻말: 높은 기둥에 트럭 그림 판(글자 없음, 앞뒤 같은 그림). 바닥 가운데가 원점, 앞이 +z
export function buildTruckSign({ island = 'A' } = {}) {
  const group = finish(`truck-sign:${island}`, () => {
    const bag = new Bag();
    const wood = PAL.wood;
    const hue = PAL.roof[island] ?? PAL.roof.A;
    bag.put('solid', at(drum(0.075, 0.1, 2.7, { seg: 8 }), 0, 1.35, 0), wood[1], { shade: 0.25, jitter: 0.02 });
    bag.put('solid', at(cbox(1.4, 1.02, 0.1, 0.07), 0, 3.05, 0), hue[0], { shade: 0.14, jitter: 0.015 });
    bag.put('solid', at(cbox(1.2, 0.82, 0.14, 0.04), 0, 3.05, 0), CREAM[2], { shade: 0.06, jitter: 0 });
    // 트럭 그림(옆모습): 짐칸, 상자, 운전칸, 창, 바퀴 둘
    for (const f of [1, -1]) {
      const z = f * 0.076;
      const X = (x) => f * x;
      bag.put('solid', at(box(0.5, 0.17, 0.02), X(-0.2), 3.0, z), hue[0], { shade: 0, jitter: 0 });
      bag.put('solid', at(box(0.2, 0.17, 0.02), X(-0.3), 3.17, z), wood[2], { shade: 0, jitter: 0 });
      bag.put('solid', at(box(0.17, 0.14, 0.02), X(-0.1), 3.155, z), wood[0], { shade: 0, jitter: 0 });
      bag.put('solid', at(box(0.3, 0.36, 0.02), X(0.24), 3.095, z), TYRE, { shade: 0, jitter: 0 });
      bag.put('solid', at(box(0.16, 0.13, 0.026), X(0.28), 3.17, z), GLASS, { shade: 0, jitter: 0 });
      for (const wx of [-0.3, 0.22]) bag.put('solid', at(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 10), X(wx), 2.88, z, { rx: Math.PI / 2 }), '#3F3029', { shade: 0, jitter: 0 });
      for (const wx of [-0.3, 0.22]) bag.put('solid', at(new THREE.CylinderGeometry(0.04, 0.04, 0.036, 6), X(wx), 2.88, z, { rx: Math.PI / 2 }), HUB, { shade: 0, jitter: 0 });
    }
    // 판을 받치는 작은 덧대와 기둥 밑 돌
    bag.put('fine', at(cbox(0.2, 0.5, 0.16, 0.04), 0, 2.62, 0), wood[3], { shade: 0.1, jitter: 0 });
    bag.put('solid', at(cbox(0.42, 0.16, 0.42, 0.06), 0, 0.07, 0), PAL.stone[1], { shade: 0.2, jitter: 0.03 });
    return { bag, data: { anchor: 3.75, size: [1.4, 0.4], name: 'truck-sign', island } };
  });
  group.name = 'truck-sign';
  return group;
}

// ── 물 위에서 뜨고 내리는 작은 프로펠러 비행기 ───────────────────────────────
// 친구 마을에 초대받아 갈 때 탄다. 원점은 가운데의 물 높이(y=0이 물, 돛단배와 같다), 앞이 +z. 길이 4.7m, 날개 너비 6.4m, 높이 2.5m.
// 뚜껑 없는 자리에 둘이 나란히 앉고(userData.seats), 프로펠러는 따로 돈다(userData.prop, z축). 물에 닿는 발 둘의 자리는 userData.floats.
const TAU = Math.PI * 2;
const PLANE = { z0: -2.3, len: 4.3, axis: 1.22, seat: 1.42, rim: 1.745, pit: 0.2 }; // 몸통 뒤 끝, 길이, 프로펠러 축 높이, 의자 높이, 자리 테두리 높이, 자리 가운데 z
const HULL = [[0, 0.04, 1.36, 1.46], [0.08, 0.14, 1.25, 1.53], [0.22, 0.36, 1.07, 1.62], [0.4, 0.64, 0.85, 1.7], [0.56, 0.8, 0.75, 1.72], [0.72, 0.8, 0.72, 1.72], [0.86, 0.62, 0.71, 1.73], [1, 0.5, 0.72, 1.72]]; // [t, 반너비, 밑, 위]
// 표의 k째 값을 t에서 매끈하게 잇는다
const spline = (rows, t, k) => {
  let i = 0;
  while (i < rows.length - 2 && t > rows[i + 1][0]) i++;
  const slope = (j) => (rows[Math.min(rows.length - 1, j + 1)][k] - rows[Math.max(0, j - 1)][k]) / (rows[Math.min(rows.length - 1, j + 1)][0] - rows[Math.max(0, j - 1)][0]);
  const h = rows[i + 1][0] - rows[i][0];
  const u = Math.min(1, Math.max(0, (t - rows[i][0]) / h));
  return (2 * u ** 3 - 3 * u * u + 1) * rows[i][k] + (u ** 3 - 2 * u * u + u) * h * slope(i) + (3 * u * u - 2 * u ** 3) * rows[i + 1][k] + (u ** 3 - u * u) * h * slope(i + 1);
};
const pow = (v, p) => Math.sign(v) * Math.abs(v) ** p;
// 몸통 겉면의 한 점. t: 꼬리 0 → 코 1, a: 밑에서 한 바퀴. out: 겉에서 띄우는 배율(띠)
const hullPoint = (t, a, out = 1) => {
  const hw = spline(HULL, t, 1), yb = spline(HULL, t, 2), yt = spline(HULL, t, 3);
  return [hw * out * pow(Math.sin(a), 0.78), (yb + yt) / 2 - ((yt - yb) / 2) * out * pow(Math.cos(a), 0.78), PLANE.z0 + PLANE.len * t];
};
// 날개 한 토막. u0~u1: 뿌리에서 끝 쪽으로 어디부터 어디까지. 끝은 둥글게 모은다
const WING = { x0: 0.45, x1: 3.2, root: 1.36, tip: 0.98, y: 0.99, z: 0.45, thick: 0.21, rise: 0.4, sweep: -0.06 };
const TAIL = { x0: 0.08, x1: 1.3, root: 0.74, tip: 0.5, y: 1.5, z: -1.93, thick: 0.1, rise: 0.05, sweep: -0.1 };
const wingAt = (W, side, u, th) => {
  const round = u > 0.86 ? Math.sqrt(Math.max(0, 1 - ((u - 0.86) / 0.14) ** 2)) : 1;
  const c = (W.root + (W.tip - W.root) * u) * (0.5 + 0.5 * round);
  return [side * (W.x0 + (W.x1 - W.x0) * u), W.y + W.rise * u + (W.thick / 2) * (0.25 + 0.75 * round) * Math.sin(th) * (0.72 + 0.28 * Math.cos(th)), W.z + W.sweep * u + (c / 2) * Math.cos(th)];
};
const wingPart = (W, side, u0, u1, nu, nv) => sheet(nu, nv, (u, v) => wingAt(W, side, u0 + (u1 - u0) * u, v * TAU), { flip: side > 0 });
const wingTop = (u) => WING.y + WING.rise * u + WING.thick * 0.36; // 날개 윗면 높이(가운데 줄)
// 세로 꼬리날개: 뒤로 조금 누운 둥근 판
const finAt = (u, th) => {
  const round = u > 0.7 ? Math.sqrt(Math.max(0, 1 - ((u - 0.7) / 0.3) ** 2)) : 1;
  const c = (0.86 - 0.36 * u) * (0.45 + 0.55 * round);
  return [0.05 * (0.3 + 0.7 * round) * Math.sin(th) * (0.72 + 0.28 * Math.cos(th)), 1.47 + 0.98 * u, -1.9 - 0.26 * u + (c / 2) * Math.cos(th)];
};
const FLOAT_X = 1.18;
const floatGeo = (seg) => lathe([[0.001, -1.86], [0.13, -1.8], [0.23, -1.45], [0.27, -0.6], [0.28, 0.5], [0.25, 1.25], [0.16, 1.72], [0.001, 1.96]], seg);

function planeBag(island, lightOnly) {
  const bag = new Bag();
  const hue = PAL.roof[island] ?? PAL.roof.A; // 띠·코·꼬리는 그 지역의 색
  const wood = PAL.wood;
  const lite = lightOnly ? 'solid' : 'lite';
  const { axis, seat, rim, pit } = PLANE;

  // ── 두 화면이 함께 쓰는 것: 바람막이 유리 세 장, 날개 끝 등 ──
  bag.put('shiny', at(cbox(0.72, 0.3, 0.04, 0.015), 0, rim + 0.2, pit + 0.66, { rx: -0.5 }), GLASS, { shade: 0.2, jitter: 0, top: '#D5EEF5' });
  for (const s of [1, -1]) bag.put('shiny', at(cbox(0.42, 0.28, 0.04, 0.015), s * 0.52, rim + 0.18, pit + 0.5, { rx: -0.42, ry: s * 0.85 }), GLASS, { shade: 0.2, jitter: 0, top: '#D5EEF5' });
  for (const s of [1, -1]) bag.put('glow', at(orb(0.05, 6, 4), s * (WING.x1 - 0.06), wingTop(1) - 0.02, WING.z + 0.2), LAMP, { shade: 0, jitter: 0 });

  // ── 가벼운 화면: 같은 모양을 성기게 ──
  bag.put(lite, sheet(9, 8, (u, v) => hullPoint(u, v * TAU)), CREAM[0], { shade: 0.16, jitter: 0, top: CREAM[2] });
  for (const s of [1, -1]) {
    bag.put(lite, sheet(5, 1, (u, v) => hullPoint(0.07 + 0.8 * u, s * Math.PI * (0.43 + 0.14 * v), 1.012), { flip: s < 0 }), hue[0], { shade: 0.06, jitter: 0 });
    bag.put(lite, wingPart(WING, s, 0, 0.68, 2, 6), CREAM[0], { shade: 0.1, jitter: 0, top: CREAM[2] });
    bag.put(lite, wingPart(WING, s, 0.68, 0.82, 1, 6), hue[0], { shade: 0.08, jitter: 0 });
    bag.put(lite, wingPart(WING, s, 0.82, 1, 2, 6), CREAM[2], { shade: 0.08, jitter: 0 });
    bag.put(lite, wingPart(TAIL, s, 0, 1, 2, 4), CREAM[0], { shade: 0.1, jitter: 0 });
    bag.put(lite, at(rbox(0.52, 0.42, 3.7, 0.18, 1), s * FLOAT_X, 0.08, 0.06), CREAM[1], { shade: 0.2, jitter: 0, top: CREAM[2] });
    for (const z of [0.82, -0.12]) bag.put(lite, at(box(0.07, 0.72, 0.1), s * FLOAT_X, 0.64, z), DARK, { shade: 0.1, jitter: 0 });
  }
  bag.put(lite, sheet(3, 5, (u, v) => finAt(u, v * TAU)), hue[0], { shade: 0.12, jitter: 0 });
  bag.put(lite, at(lathe([[0.5, -0.3], [0.62, -0.1], [0.62, 0.12], [0.5, 0.3], [0.001, 0.34]], 8), 0, axis, 1.72, { rx: Math.PI / 2 }), hue[0], { shade: 0.14, jitter: 0 });
  bag.put(lite, at(lathe([[0.17, 0], [0.12, 0.2], [0.001, 0.3]], 6), 0, axis, 2.04, { rx: Math.PI / 2 }), HUB, { shade: 0.1, jitter: 0 });
  bag.put(lite, at(torus(0.68, 0.075, 10, 4), 0, rim, pit, { rx: Math.PI / 2, s: [1, 0.64, 1] }), DARK, { shade: 0.1, jitter: 0 });
  bag.put(lite, at(new THREE.CircleGeometry(0.66, 10), 0, rim - 0.01, pit, { rx: -Math.PI / 2, s: [1, 0.64, 1] }), '#5B3D2B', { shade: 0, jitter: 0 });
  for (const s of [1, -1]) bag.put(lite, at(box(0.5, 0.28, 0.12), s * 0.42, rim + 0.1, pit - 0.41, { rx: -0.16 }), s > 0 ? PAL.cloth.yellow : PAL.cloth.red, { shade: 0.12, jitter: 0 });
  if (lightOnly) return bag;

  // ── 고화질 ──
  // 몸통: 꼬리로 갈수록 가늘어지는 통통한 겉면 하나, 옆구리에 지역 색 띠와 그 아래 가는 줄
  bag.put('hi', sheet(24, 22, (u, v) => hullPoint(u, v * TAU)), CREAM[0], { shade: 0.2, jitter: 0.012, top: CREAM[2] });
  bag.put('hi', at(orb(0.07, 7, 5), 0, 1.41, PLANE.z0 + 0.01), CREAM[1], { shade: 0.1, jitter: 0 });
  for (const s of [1, -1]) {
    bag.put('hi', sheet(20, 3, (u, v) => hullPoint(0.06 + 0.82 * u, s * Math.PI * (0.43 + 0.14 * v), 1.012), { flip: s < 0 }), hue[0], { shade: 0.08, jitter: 0.012 });
    bag.put('fine', sheet(20, 1, (u, v) => hullPoint(0.06 + 0.82 * u, s * Math.PI * (0.395 + 0.02 * v), 1.012), { flip: s < 0 }), hue[3], { shade: 0, jitter: 0 });
  }
  // 이음 줄 셋(판을 이어 붙인 자리)
  for (const t of [0.3, 0.47, 0.8]) bag.put('fine', sheet(22, 1, (u, v) => hullPoint(t + 0.004 * v, u * TAU, 1.006)), '#D9C49A', { shade: 0, jitter: 0 });
  // 코: 지역 색 둥근 덮개, 그 안의 별 모양 엔진, 프로펠러 꼭지
  bag.put('hi', at(lathe([[0.5, -0.32], [0.6, -0.27], [0.63, -0.1], [0.63, 0.1], [0.59, 0.22], [0.5, 0.3], [0.4, 0.33], [0.37, 0.3], [0.37, 0.2]], 22), 0, axis, 1.72, { rx: Math.PI / 2 }), hue[0], { shade: 0.16, jitter: 0.012, top: hue[2] });
  bag.put('fine', at(torus(0.632, 0.018, 22, 4), 0, axis, 1.58), hue[3], { shade: 0, jitter: 0 });
  bag.put('hi', at(new THREE.CircleGeometry(0.38, 14), 0, axis, 1.93), '#4A3A33', { shade: 0, jitter: 0 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    bag.put('fine', at(cbox(0.1, 0.2, 0.1, 0.03), Math.sin(a) * 0.24, axis + Math.cos(a) * 0.24, 1.96, { rz: -a }), TYRE, { shade: 0.2, jitter: 0 });
  }
  bag.put('hi', at(lathe([[0.17, 0], [0.165, 0.06], [0.13, 0.17], [0.075, 0.26], [0.001, 0.3]], 12), 0, axis, 2.04, { rx: Math.PI / 2 }), HUB, { shade: 0.12, jitter: 0.01 });
  for (const s of [1, -1]) bag.add('fine', rod(V3(s * 0.5, axis - 0.42, 1.5), V3(s * 0.58, axis - 0.5, 1.12), 0.035, { color: '#4A4E57', seg: 6 })); // 배기관
  // 날개: 뿌리는 크림, 끝 가까이에 지역 색 띠, 둥근 끝. 위로 살짝 들렸다
  for (const s of [1, -1]) {
    bag.put('hi', wingPart(WING, s, 0, 0.68, 7, 16), CREAM[0], { shade: 0.12, jitter: 0.012, top: CREAM[2] });
    bag.put('hi', wingPart(WING, s, 0.68, 0.82, 2, 16), hue[0], { shade: 0.1, jitter: 0.012, top: hue[2] });
    bag.put('hi', wingPart(WING, s, 0.82, 1, 6, 16), CREAM[2], { shade: 0.1, jitter: 0.01 });
    // 갈빗대 줄과 뒤쪽 보조 날개 줄
    for (const u of [0.2, 0.42, 0.62]) bag.put('fine', at(box(0.014, 0.01, 1.02 - u * 0.3), s * (WING.x0 + (WING.x1 - WING.x0) * u), wingTop(u) + 0.022, WING.z + 0.02), '#D9C49A', { shade: 0, jitter: 0 });
    bag.put('fine', at(box(1.25, 0.01, 0.016), s * 2.0, wingTop(0.56) + 0.012, WING.z - 0.3, { rz: s * 0.143 }), '#D9C49A', { shade: 0, jitter: 0 });
    // 가로 꼬리날개
    bag.put('hi', wingPart(TAIL, s, 0, 0.7, 3, 10), CREAM[0], { shade: 0.1, jitter: 0.01, top: CREAM[2] });
    bag.put('hi', wingPart(TAIL, s, 0.7, 1, 3, 10), hue[2], { shade: 0.08, jitter: 0.01 });
  }
  // 세로 꼬리날개(지역 색)와 방향키 줄
  bag.put('hi', sheet(8, 12, (u, v) => finAt(u, v * TAU)), hue[0], { shade: 0.16, jitter: 0.012, top: hue[2] });
  for (const s of [1, -1]) bag.put('fine', at(box(0.006, 0.6, 0.02), s * 0.04, 1.95, -2.16, { rx: 0.26 }), hue[3], { shade: 0, jitter: 0 });
  // 물에 닿는 발 둘: 앞이 들린 통, 지역 색 띠, 디딤 널, 밧줄 사리
  for (const s of [1, -1]) {
    bag.put('hi', at(floatGeo(14), s * FLOAT_X, 0.07, 0.06, { rx: Math.PI / 2, s: [1, 1, 0.8] }), CREAM[1], { shade: 0.26, jitter: 0.012, top: CREAM[2] });
    bag.put('hi', at(lathe([[0.262, 1.02], [0.272, 1.1], [0.262, 1.2]], 14), s * FLOAT_X, 0.07, 0.06, { rx: Math.PI / 2, s: [1, 1, 0.8] }), hue[0], { shade: 0.06, jitter: 0 });
    bag.put('fine', at(cbox(0.26, 0.03, 1.5, 0.012), s * FLOAT_X, 0.3, 0.2), wood[2], { shade: 0.08, jitter: 0.03, seed: 4 + s });
    for (const z of [-0.3, 0.2, 0.7]) bag.put('fine', at(box(0.27, 0.012, 0.014), s * FLOAT_X, 0.318, z), wood[3], { shade: 0, jitter: 0 });
    bag.put('fine', at(torus(0.1, 0.03, 9, 4), s * FLOAT_X, 0.31, -1.0, { rx: Math.PI / 2 }), '#C9A36B', { shade: 0.06, jitter: 0 });
    bag.put('fine', at(cbox(0.05, 0.07, 0.16, 0.015), s * FLOAT_X, 0.32, 1.32), '#4A4E57', { shade: 0, jitter: 0 }); // 줄 매는 쇠
    // 버팀대: 발에서 날개로 둘, 몸통으로 하나, 비스듬한 쇠줄 하나. 날개 위로는 몸통에서 뻗은 버팀대
    const under = (u) => WING.y + WING.rise * u - WING.thick * 0.3;
    const uF = (FLOAT_X - WING.x0) / (WING.x1 - WING.x0);
    bag.add('hi', rod(V3(s * FLOAT_X, 0.26, 0.86), V3(s * FLOAT_X, under(uF), 0.8), 0.04, { color: DARK, seg: 6 }));
    bag.add('hi', rod(V3(s * FLOAT_X, 0.26, -0.22), V3(s * FLOAT_X, under(uF), 0.08), 0.04, { color: DARK, seg: 6 }));
    bag.add('hi', rod(V3(s * (FLOAT_X - 0.06), 0.26, 0.32), V3(s * 0.56, 0.84, 0.36), 0.034, { color: DARK, seg: 6 }));
    bag.add('fine', rod(V3(s * FLOAT_X, 0.28, 0.86), V3(s * 0.6, 0.9, 0.86), 0.011, { color: '#EAD9B0', seg: 4, shade: 0 }));
    bag.add('fine', rod(V3(s * FLOAT_X, 0.28, -0.22), V3(s * 0.6, 0.9, -0.1), 0.011, { color: '#EAD9B0', seg: 4, shade: 0 }));
    bag.add('hi', rod(V3(s * 0.72, 1.46, 0.5), V3(s * 2.0, wingTop(0.56) - 0.03, 0.5), 0.036, { color: DARK, seg: 6 }));
    bag.add('fine', rod(V3(s * 0.74, 1.4, 0.1), V3(s * 2.0, wingTop(0.56) - 0.03, 0.46), 0.011, { color: '#EAD9B0', seg: 4, shade: 0 }));
    bag.put('fine', at(cbox(0.3, 0.035, 0.2, 0.012), s * 0.86, 1.02, -0.32), wood[1], { shade: 0.06, jitter: 0 }); // 오르는 디딤판
  }
  // 타는 자리: 가죽 테두리, 어두운 안쪽, 방석 등받이 둘, 바람막이 틀, 계기판
  bag.put('hi', at(lathe([[0.6, -0.17], [0.69, -0.12], [0.735, -0.02], [0.72, 0.045], [0.66, 0.06], [0.615, 0.02], [0.6, -0.08]], 26), 0, rim, pit, { s: [1, 1, 0.64] }), DARK, { shade: 0.16, jitter: 0.012, top: '#96664A' });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    bag.put('fine', at(box(0.022, 0.012, 0.05), Math.sin(a) * 0.69, rim + 0.062, pit + Math.cos(a) * 0.69 * 0.64, { ry: a }), '#EAD9B0', { shade: 0, jitter: 0 }); // 테두리 바늘땀
  }
  bag.put('hi', at(new THREE.CircleGeometry(0.625, 22), 0, rim - 0.012, pit, { rx: -Math.PI / 2, s: [1, 0.64, 1] }), '#5B3D2B', { shade: 0, jitter: 0 });
  for (const s of [1, -1]) {
    const cloth = s > 0 ? PAL.cloth.yellow : PAL.cloth.red;
    bag.put('hi', at(rbox(0.5, 0.3, 0.14, 0.07, 2), s * 0.42, rim + 0.1, pit - 0.41, { rx: -0.16 }), cloth, { shade: 0.14, jitter: 0.02, seed: 40 + s });
    bag.put('fine', at(box(0.38, 0.012, 0.012), s * 0.42, rim + 0.14, pit - 0.335, { rx: -0.16 }), '#EAD9B0', { shade: 0, jitter: 0 });
    bag.add('fine', rod(V3(s * 0.34, rim + 0.03, pit + 0.56), V3(s * 0.36, rim + 0.34, pit + 0.73), 0.016, { color: DARK, seg: 4 })); // 바람막이 틀
    bag.add('fine', rod(V3(s * 0.72, rim + 0.0, pit + 0.3), V3(s * 0.69, rim + 0.3, pit + 0.42), 0.016, { color: DARK, seg: 4 }));
    bag.add('fine', rod(V3(s * 0.36, rim + 0.34, pit + 0.73), V3(s * 0.69, rim + 0.3, pit + 0.42), 0.016, { color: DARK, seg: 4 }));
  }
  bag.add('fine', rod(V3(-0.36, rim + 0.34, pit + 0.73), V3(0.36, rim + 0.34, pit + 0.73), 0.016, { color: DARK, seg: 4 }));
  bag.put('fine', at(cbox(0.7, 0.1, 0.1, 0.03), 0, rim + 0.04, pit + 0.5), '#5B3D2B', { shade: 0.1, jitter: 0 });
  for (const x of [-0.18, 0, 0.18]) bag.put('fine', at(new THREE.CircleGeometry(0.045, 8), x, rim + 0.06, pit + 0.447, { ry: Math.PI }), CREAM[2], { shade: 0, jitter: 0 });
  // 등 뒤의 가는 기둥과 꼬리까지 맨 줄, 꼬리 끝 깃발
  bag.add('fine', rod(V3(0, 1.68, -0.62), V3(0, 2.02, -0.66), 0.014, { color: DARK, seg: 4 }));
  bag.add('fine', rod(V3(0, 2.02, -0.66), V3(0, 2.4, -2.12), 0.006, { color: '#EAD9B0', seg: 3, shade: 0 }));
  return bag;
}

// 프로펠러: 가운데가 원점, z축으로 돈다. 날 둘의 끝은 지역 색
function propBag(island, lightOnly) {
  const bag = new Bag();
  const hue = PAL.roof[island] ?? PAL.roof.A;
  const lite = lightOnly ? 'solid' : 'lite';
  bag.put(lite, at(box(0.2, 1.76, 0.03), 0, 0, 0), PAL.wood[1], { shade: 0, jitter: 0 });
  if (lightOnly) return bag;
  for (const k of [0, 1]) {
    const turn = { rz: k * Math.PI };
    bag.put('hi', at(at(orb(0.5, 8, 7), 0, 0.47, 0, { s: [0.24, 0.86, 0.05], ry: 0.22 }), 0, 0, 0, turn), PAL.wood[2], { shade: 0.12, jitter: 0.02 });
    bag.put('hi', at(at(new THREE.SphereGeometry(0.5, 8, 3, 0, TAU, 0, 0.95), 0, 0.47, 0, { s: [0.245, 0.865, 0.056], ry: 0.22 }), 0, 0, 0, turn), hue[0], { shade: 0, jitter: 0 });
  }
  bag.put('hi', at(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 10), 0, 0, 0, { rx: Math.PI / 2 }), '#4A4E57', { shade: 0.1, jitter: 0 });
  return bag;
}

// quality: 'high'(두 모양을 다 갖고 화면에 맞춰 갈아 끼운다) | 'light'(가벼운 모양만)
export function buildPlane({ quality = 'high', island = 'A' } = {}) {
  const lightOnly = quality === 'light';
  const key = `${PAL.roof[island] ? island : 'A'}:${lightOnly ? 'light' : 'high'}`;
  const group = finish(
    `plane:${key}`,
    () => ({
      bag: planeBag(island, lightOnly),
      data: { anchor: 3.1, size: [6.4, 4.7], name: 'plane', island, seats: [V3(-0.42, PLANE.seat, PLANE.pit - 0.12), V3(0.42, PLANE.seat, PLANE.pit - 0.12)], floats: [V3(FLOAT_X, 0, 0.06), V3(-FLOAT_X, 0, 0.06)], waterline: 0 },
    }),
    { swap: !lightOnly },
  );
  group.name = 'plane';
  const prop = finish(`plane-prop:${key}`, () => propBag(island, lightOnly), { swap: !lightOnly });
  prop.name = 'prop';
  prop.position.set(0, PLANE.axis, 2.0);
  prop.userData.moving = true;
  group.add(prop);
  group.userData.prop = prop;
  return group;
}
