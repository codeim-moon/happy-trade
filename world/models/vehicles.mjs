// 탈것: 산길을 넘는 트럭과 "트럭 타는 곳" 팻말. 짐칸 뒤쪽에 둘이 나란히 앉는 긴 의자가 있다(userData.seats).
// 트럭은 네 바퀴가 닿는 바닥 가운데가 원점, 앞이 +z. 길이 3.4m, 폭 1.7m, 높이 2m쯤(주인공 키 1.7m에 맞춘 장난감 트럭).
// 몸통은 한 메시가 고화질/가벼운 모양을 갈아 끼우고(parts.mjs의 finish swap), 바퀴 넷은 따로 돈다(userData.wheels, x축).
import { THREE, PAL, rbox, lathe, torus, drum, at } from '../kit.mjs';
import { cbox, Bag, finish } from './parts.mjs';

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
