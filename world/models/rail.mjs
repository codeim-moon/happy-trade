// 기차와 기차역, 바다 위 철길.
// 기차 세 칸(기관차, 구경 열차, 짐칸)은 레일 윗면 높이의 차 가운데가 원점, 앞이 +z. 레일 사이는 1m(geo.mjs의 RAIL.gauge).
// 몸통은 트럭처럼 한 메시가 고화질/가벼운 모양을 갈아 끼우고, 바퀴는 한 축(좌우 한 벌)씩 따로 돈다(userData.wheels, x축).
// 역·승강장·팻말은 섬 덩어리에 합쳐지므로 갈아 끼우지 않는다(solid + fine). 철길(buildTrack)은 세계 좌표로 놓인다.
import { THREE, PAL, MAT, rbox, lathe, torus, drum, orb, at, paint, merge, rngOf, pick, lerp } from '../kit.mjs';
import { TAU, cbox, Bag, finish, wallBox, poly, rope, rod, tiledRoof, litWindow, lantern, stoneRing, curtains, shadeBand, mossTuft, grassClump, pottedPlant } from './parts.mjs';
import { bar } from './buildings.mjs';
import { itemBag } from './items.mjs';
import { CENTER, SIDE, RAIL, RAIL_LINKS, RAIL_ENDS, railZ, railY, heightAt, ROCKS } from '../geo.mjs';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const moved = (list, x, y, z, opts) => list.map((g) => at(g, x, y, z, opts));
const darker = (c, k = 0.84) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
const FWD = { rx: Math.PI / 2 }; // 돌려 만든 모양(위가 +y)을 앞(+z)으로 눕힌다
const BACK = { rx: -Math.PI / 2 };

const TEAL = ['#256F78', '#2D7C85', '#1F636C', '#35878F'];
const SOOT = '#41494D'; // 연기 상자와 굴뚝
const CREAM = ['#F6E7C6', '#EBD8AE', '#FCF3DE'];
const BRASS = ['#D6A048', '#BE8834', '#F0CB7C'];
const RED = ['#CF4D41', '#DB6553', '#AE3E36'];
const TYRE = '#6B5F59';
const DARK = '#54413A';
const LAMP = '#FFE7A6';

// ── 바퀴 한 축 ─────────────────────────────────────────────────────────
// 좌우 바퀴와 굴대. 바퀴 면이 레일 위(x ±0.5)를 구르고, 안쪽 턱은 레일 안쪽으로 3cm쯤 내려간다. 굴대 가운데가 원점, x축으로 돈다.
function axleBag(r, lightOnly) {
  const bag = new Bag();
  const lite = lightOnly ? 'solid' : 'lite';
  const seg = r > 0.3 ? 14 : 12;
  for (const s of [1, -1]) {
    const turn = { rz: (-s * Math.PI) / 2 };
    const x = (s * RAIL.gauge) / 2;
    bag.put(lite, at(new THREE.CylinderGeometry(r, r, 0.12, 10), x, 0, 0, turn), RED[0], { shade: 0.24, jitter: 0 });
    bag.put(lite, at(new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.03, 6), x + s * 0.07, 0, 0, turn), CREAM[1], { shade: 0.1, jitter: 0 });
    if (lightOnly) continue;
    // 쇠 테와 안쪽 턱, 빨간 바퀴 판, 살 다섯, 놋쇠 바퀴통
    bag.put('hi', at(lathe([[r + 0.03, -0.1], [r + 0.03, -0.068], [r, -0.056], [r, 0.056], [r - 0.045, 0.07]], seg), x, 0, 0, turn), TYRE, { shade: 0.2, jitter: 0.012 });
    bag.put('hi', at(lathe([[r - 0.045, 0.07], [r - 0.06, 0.02], [0.001, 0.02]], seg), x, 0, 0, turn), RED[2], { shade: 0.16, jitter: 0.012 });
    bag.put('hi', at(new THREE.CircleGeometry(r + 0.03, seg), x - s * 0.1, 0, 0, { ry: (-s * Math.PI) / 2 }), TYRE, { shade: 0.16, jitter: 0.012 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      bag.put('hi', at(box(0.04, r - 0.09, 0.062), x + s * 0.038, Math.cos(a) * (r * 0.5), Math.sin(a) * (r * 0.5), { rx: a }), RED[1], { shade: 0.06, jitter: 0 });
    }
    bag.put('hi', at(lathe([[0.08, 0.02], [0.08, 0.078], [0.05, 0.1], [0.001, 0.1]], 7), x, 0, 0, turn), BRASS[0], { shade: 0.14, jitter: 0 });
  }
  bag.put(lightOnly ? 'solid' : 'hi', at(new THREE.CylinderGeometry(0.045, 0.045, 0.84, 6, 1, true), 0, 0, 0, { rz: Math.PI / 2 }), DARK, { shade: 0.1, jitter: 0 });
  return bag;
}
// 차에 바퀴 축을 달고 세모 수를 적는다
function addAxles(group, r, zs, lightOnly) {
  group.userData.wheels = zs.map((z) => {
    const axle = finish(`rail-axle:${r}:${lightOnly ? 'light' : 'high'}`, () => axleBag(r, lightOnly), { swap: !lightOnly });
    axle.name = 'wheel';
    axle.position.set(0, r, z);
    axle.userData.moving = true;
    group.add(axle);
    return axle;
  });
  group.userData.wheelRadius = r;
  let n = 0;
  group.traverse((node) => {
    const g = node.isMesh ? node.geometry : null;
    if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  group.userData.triangles = Math.round(n); // 지금 끼운 모양(처음에는 가벼운 모양)의 세모 수
  return group;
}

// 차 양 끝: 빨간 들보, 둥근 완충기 둘, 잇는 고리. half: 차 길이의 반(완충기 끝), y: 들보 가운데 높이
function carEnds(bag, half, y, lightOnly, w = 1.44) {
  const lite = lightOnly ? 'solid' : 'lite';
  for (const s of [1, -1]) {
    const turn = s > 0 ? FWD : BACK;
    bag.put(lite, at(box(w, 0.24, 0.1), 0, y, s * (half - 0.17)), RED[0], { shade: 0.14, jitter: 0 });
    for (const x of [0.5, -0.5]) bag.put(lite, at(box(0.18, 0.18, 0.12), x, y, s * (half - 0.06)), BRASS[1], { shade: 0.1, jitter: 0 });
    bag.put(lite, at(box(0.1, 0.08, 0.32), 0, y - 0.08, s * half), DARK, { shade: 0, jitter: 0 });
    if (lightOnly) continue;
    bag.put('hi', at(cbox(w, 0.25, 0.1, 0.035), 0, y, s * (half - 0.17)), RED[0], { shade: 0.16, jitter: 0.015 });
    for (const x of [0.5, -0.5]) bag.put('hi', at(lathe([[0.05, 0], [0.05, 0.055], [0.115, 0.062], [0.118, 0.098], [0.001, 0.118]], 9), x, y, s * (half - 0.12), turn), BRASS[0], { shade: 0.2, jitter: 0 });
    bag.put('hi', at(cbox(0.1, 0.09, 0.32, 0.03), 0, y - 0.08, s * (half + 0.01)), DARK, { shade: 0.1, jitter: 0 });
  }
}
// 벽에 붙는 창: 불빛 판과 네 변의 테. 벽 면 가운데가 원점, +z를 본다
function pane(w, h, lightOnly, { frame = CREAM[0], bars = 0 } = {}) {
  const bag = new Bag(), t = 0.05;
  bag.put('glow', at(new THREE.PlaneGeometry(w, h), 0, 0, 0.012), PAL.glow, { shade: 0.16, jitter: 0 });
  if (lightOnly) return bag;
  for (const s of [1, -1]) {
    bag.put('hi', at(wallBox(w + t * 2, t, 0.05), 0, (s * (h + t)) / 2, 0.025), frame, { shade: 0.06, jitter: 0 });
    bag.put('hi', at(wallBox(t, h, 0.05), (s * (w + t)) / 2, 0, 0.025), frame, { shade: 0.06, jitter: 0 });
  }
  for (let i = 1; i <= bars; i++) bag.put('hi', at(wallBox(0.036, h, 0.034), -w / 2 + (w * i) / (bars + 1), 0, 0.017), frame, { shade: 0.06, jitter: 0 });
  return bag;
}

// ── 기관차 ─────────────────────────────────────────────────────────────
// 옆 물통이 달린 작은 증기 기관차. 앞에는 둥근 연기 상자와 크림색 문, 뒤에는 석탄 통. 앞뒤에 등이 하나씩 있어 어느 쪽으로 달려도 된다.
const LOCO = { r: 0.34, axles: [0.78, 0, -0.78], smoke: [0, 2.47, 1.04], front: [0, 2.0, 1.31], rear: [0, 1.6, -1.42] };
function locoBag(island, lightOnly) {
  const bag = new Bag();
  const lite = lightOnly ? 'solid' : 'lite';
  const hue = PAL.roof[island] ?? PAL.roof.A; // 지붕 널은 그 지역의 색
  const Y = 1.3, R = 0.5; // 보일러 가운데 높이와 반지름
  const CAB = -0.67; // 운전칸 가운데
  const brass = { shade: 0.24, jitter: 0, top: BRASS[2] };

  // ── 두 화면이 함께 쓰는 것: 놋쇠 장식, 등, 창 불빛 ──
  bag.put('shiny', at(lathe([[0.21, 0], [0.2, 0.12], [0.13, 0.22], [0.001, 0.26]], 10), 0, Y + R - 0.03, 0.34), BRASS[0], brass);
  bag.put('shiny', at(lathe([[0.16, 0], [0.225, 0.02], [0.225, 0.08], [0.15, 0.1]], 12), 0, 2.36, 1.04), BRASS[0], brass);
  for (const z of [0.12, 0.49, 0.86]) bag.put('shiny', at(lathe([[R + 0.016, -0.03], [R + 0.016, 0.03]], 18), 0, Y, z, FWD), BRASS[0], brass);
  bag.put('shiny', at(torus(0.4, 0.034, 18, 4), 0, Y, 1.285), BRASS[0], brass);
  bag.put('glow', at(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10), LOCO.front[0], LOCO.front[1], LOCO.front[2], FWD), LAMP, { shade: 0, jitter: 0 });
  bag.put('glow', at(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10), LOCO.rear[0], LOCO.rear[1], LOCO.rear[2], FWD), LAMP, { shade: 0, jitter: 0 });
  for (const s of [1, -1]) {
    bag.place(pane(0.46, 0.42, lightOnly, { bars: 1 }), s * 0.776, 1.77, CAB, { ry: (s * Math.PI) / 2 });
    bag.place(pane(0.2, 0.3, lightOnly), s * 0.56, 1.83, CAB + 0.405);
  }
  bag.place(pane(0.86, 0.36, lightOnly, { bars: 2 }), 0, 1.81, CAB - 0.405, { ry: Math.PI });
  carEnds(bag, 1.6, 0.6, lightOnly, 1.5);

  // ── 가벼운 화면: 단순한 덩어리 ──
  bag.put(lite, at(box(0.7, 0.3, 2.7), 0, 0.5, 0), DARK, { shade: 0.1, jitter: 0 });
  bag.put(lite, at(box(1.66, 0.1, 2.84), 0, 0.75, 0), DARK, { shade: 0.1, jitter: 0 });
  bag.put(lite, at(new THREE.CylinderGeometry(R, R, 1.12, 12, 1, true), 0, Y, 0.3, FWD), TEAL[1], { shade: 0.26, jitter: 0 });
  bag.put(lite, at(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 12), 0, Y, 1.07, FWD), SOOT, { shade: 0.2, jitter: 0 });
  bag.put(lite, at(new THREE.CylinderGeometry(0.24, 0.39, 0.09, 12), 0, Y, 1.32, FWD), CREAM[0], { shade: 0.14, jitter: 0 });
  bag.put(lite, at(lathe([[0.16, 0], [0.19, 0.6], [0.15, 0.675], [0.001, 0.675]], 8), 0, 1.78, 1.04), SOOT, { shade: 0.2, jitter: 0 });
  for (const s of [1, -1]) {
    bag.put(lite, at(box(0.34, 0.62, 0.92), s * 0.66, 1.11, 0.18), TEAL[0], { shade: 0.2, jitter: 0 });
    bag.put(lite, at(box(0.35, 0.07, 0.93), s * 0.66, 1.17, 0.18), CREAM[0], { shade: 0, jitter: 0 });
  }
  bag.put(lite, at(box(1.6, 1.34, 0.84), 0, 1.47, CAB), TEAL[0], { shade: 0.2, jitter: 0 });
  bag.put(lite, at(box(1.63, 0.07, 0.87), 0, 1.17, CAB), CREAM[0], { shade: 0, jitter: 0 });
  bag.put(lite, at(box(1.0, 0.1, 1.08), 0, 2.36, CAB), hue[0], { shade: 0.1, jitter: 0 });
  for (const s of [1, -1]) bag.put(lite, at(box(0.44, 0.09, 1.08), s * 0.65, 2.25, CAB, { rz: -s * 0.42 }), hue[1], { shade: 0.1, jitter: 0 });
  bag.put(lite, at(box(1.5, 0.6, 0.3), 0, 1.1, -1.24), TEAL[2], { shade: 0.2, jitter: 0 });
  bag.put(lite, at(box(1.2, 0.12, 0.22), 0, 1.44, -1.24), '#3B3634', { shade: 0.1, jitter: 0 });
  for (const [x, y, z] of [LOCO.front, LOCO.rear]) bag.put(lite, at(box(0.22, 0.26, 0.16), x, y - 0.02, z - Math.sign(z) * 0.1), SOOT, { shade: 0.1, jitter: 0 });
  if (lightOnly) return bag;

  // ── 고화질 ──
  // 밑 뼈대와 발판. 발판 옆에는 크림색 줄
  bag.put('hi', at(cbox(0.7, 0.3, 2.7, 0.05), 0, 0.5, 0), DARK, { shade: 0.16, jitter: 0.015 });
  bag.put('hi', at(cbox(1.66, 0.1, 2.86, 0.035), 0, 0.75, 0), DARK, { shade: 0.14, jitter: 0.015 });
  for (const s of [1, -1]) bag.put('fine', at(box(0.02, 0.05, 2.72), s * 0.832, 0.75, 0), CREAM[1], { shade: 0, jitter: 0 });
  // 보일러: 색이 조금씩 다른 세 마디(사이를 놋쇠 띠가 덮는다)
  [[-0.27, 0.39, 1], [0.12, 0.37, 3], [0.49, 0.37, 1]].forEach(([z, len, k], i) => bag.put('hi', at(lathe([[R, 0], [R, len]], 18), 0, Y, z, FWD), TEAL[k], { shade: 0.26, jitter: 0.012, seed: i + 2 }));
  // 연기 상자와 둥근 앞문
  bag.put('hi', at(lathe([[R, 0], [0.555, 0.02], [0.555, 0.36], [0.52, 0.41], [0.38, 0.425]], 18), 0, Y, 0.86, FWD), SOOT, { shade: 0.22, jitter: 0.012 });
  bag.put('hi', at(cbox(0.84, 0.34, 0.42, 0.06), 0, 0.9, 1.06), SOOT, { shade: 0.16, jitter: 0.012 });
  bag.put('hi', at(lathe([[0.4, 0], [0.37, 0.05], [0.22, 0.085], [0.001, 0.1]], 18), 0, Y, 1.28, FWD), CREAM[0], { shade: 0.14, jitter: 0.01 });
  bag.put('fine', at(lathe([[0.05, 0], [0.05, 0.04], [0.001, 0.06]], 7), 0, Y, 1.37, FWD), BRASS[0], { shade: 0.1, jitter: 0 });
  bag.put('fine', at(torus(0.085, 0.017, 10, 4), 0, Y, 1.385), BRASS[1], { shade: 0.1, jitter: 0 });
  for (const y of [0.17, -0.17]) bag.put('fine', at(cbox(0.24, 0.05, 0.03, 0.012), -0.33, Y + y, 1.33, { ry: -0.3 }), DARK, { shade: 0, jitter: 0 });
  // 짧은 굴뚝
  bag.put('hi', at(lathe([[0.24, 0], [0.17, 0.08], [0.145, 0.24], [0.165, 0.44], [0.2, 0.56]], 12), 0, 1.81, 1.04), SOOT, { shade: 0.24, jitter: 0.012 });
  bag.put('fine', at(new THREE.CircleGeometry(0.156, 12), 0, 2.456, 1.04, { rx: -Math.PI / 2 }), '#2B2624', { shade: 0, jitter: 0 });
  // 옆 물통: 아래위 두 쪽 사이에 크림 띠, 가운데에 그 지역 색 동그라미
  for (const s of [1, -1]) {
    bag.put('hi', at(rbox(0.34, 0.35, 0.92, 0.07, 1), s * 0.66, 0.965, 0.18), TEAL[0], { shade: 0.14, jitter: 0.015, seed: 3 + s });
    bag.put('hi', at(rbox(0.34, 0.26, 0.92, 0.07, 1), s * 0.66, 1.325, 0.18), TEAL[1], { shade: 0.14, jitter: 0.015, seed: 6 + s });
    bag.put('hi', at(cbox(0.352, 0.075, 0.93, 0.02), s * 0.66, 1.165, 0.18), CREAM[0], { shade: 0.06, jitter: 0 });
    bag.put('fine', at(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 12), s * 0.84, 1.165, 0.18, { rz: Math.PI / 2 }), BRASS[0], { shade: 0.12, jitter: 0 });
    bag.put('fine', at(new THREE.CircleGeometry(0.115, 12), s * 0.857, 1.165, 0.18, { ry: (s * Math.PI) / 2 }), hue[0], { shade: 0, jitter: 0 });
    bag.put('fine', at(lathe([[0.075, 0], [0.075, 0.04], [0.001, 0.055]], 8), s * 0.66, 1.45, 0.4), BRASS[0], { shade: 0.1, jitter: 0 }); // 물 넣는 뚜껑
    // 손잡이 막대, 앞 실린더, 운전칸 오르는 발판
    bag.add('fine', rod(V3(s * 0.45, 1.64, 0.56), V3(s * 0.45, 1.64, 1.2), 0.018, { seg: 5, color: BRASS[0] }));
    bag.put('hi', at(lathe([[0.001, -0.17], [0.12, -0.17], [0.145, -0.13], [0.145, 0.13], [0.12, 0.17], [0.001, 0.17]], 10), s * 0.7, 0.47, 1.2, FWD), TEAL[2], { shade: 0.2, jitter: 0.012 });
    bag.put('fine', at(lathe([[0.15, -0.025], [0.15, 0.025]], 10), s * 0.7, 0.47, 1.2, FWD), CREAM[1], { shade: 0, jitter: 0 });
    for (const [y, w] of [[0.32, 0.24], [0.54, 0.2]]) bag.put('fine', at(box(0.16, 0.035, w), s * 0.75, y, -0.39), DARK, { shade: 0.06, jitter: 0 });
    for (const z of [-0.29, -0.49]) bag.put('fine', at(box(0.03, 0.42, 0.03), s * 0.72, 0.52, z), DARK, { shade: 0, jitter: 0 });
    for (const z of [CAB + 0.35, CAB - 0.35]) {
      bag.add('fine', rod(V3(s * 0.822, 1.26, z), V3(s * 0.822, 1.66, z), 0.017, { seg: 5, color: BRASS[0] }));
      for (const y of [1.26, 1.66]) bag.put('fine', at(box(0.07, 0.04, 0.04), s * 0.8, y, z), BRASS[1], { shade: 0, jitter: 0 });
    }
  }
  // 운전칸: 물통과 같은 높이로 띠가 이어진다
  bag.put('hi', at(rbox(1.6, 0.36, 0.84, 0.07, 1), 0, 0.97, CAB), TEAL[1], { shade: 0.14, jitter: 0.015, seed: 9 });
  bag.put('hi', at(cbox(1.63, 0.075, 0.87, 0.02), 0, 1.165, CAB), CREAM[0], { shade: 0.06, jitter: 0 });
  bag.put('hi', at(rbox(1.6, 0.3, 0.84, 0.07, 1), 0, 1.34, CAB), TEAL[0], { shade: 0.12, jitter: 0.015, seed: 10 });
  bag.put('hi', at(rbox(1.55, 0.72, 0.8, 0.07, 1), 0, 1.8, CAB), TEAL[3], { shade: 0.12, jitter: 0.015, seed: 11 });
  // 활처럼 굽은 지붕: 널 다섯, 앞뒤 반달 널, 바람 구멍 덮개
  const RR = 1.36, cy = 2.42 - RR;
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.25;
    bag.put('hi', at(cbox(0.36, 0.075, 1.1, 0.03), Math.sin(a) * RR, cy + Math.cos(a) * RR, CAB, { rz: -a }), hue[[1, 0, 2, 0, 1][i + 2]], { shade: 0.16, jitter: 0.02, seed: i + 5 });
  }
  for (const s of [1, -1]) {
    const pts = [[-0.76, 2.1, 0], [0.76, 2.1, 0]];
    for (let i = 0; i <= 6; i++) { const a = 0.59 - (i / 6) * 1.18; pts.push([Math.sin(a) * (RR - 0.02), cy + Math.cos(a) * (RR - 0.02), 0]); }
    bag.add('hi', at(poly(pts, CREAM[1], { toward: [0, 0, s] }), 0, 0, CAB + s * 0.47));
  }
  bag.put('hi', at(cbox(0.36, 0.08, 0.44, 0.03), 0, 2.49, CAB), CREAM[0], { shade: 0.1, jitter: 0 });
  // 석탄 통
  bag.put('hi', at(rbox(1.5, 0.36, 0.32, 0.06, 1), 0, 0.97, -1.25), TEAL[2], { shade: 0.14, jitter: 0.015, seed: 12 });
  bag.put('hi', at(cbox(1.52, 0.07, 0.335, 0.02), 0, 1.165, -1.25), CREAM[0], { shade: 0.06, jitter: 0 });
  bag.put('hi', at(rbox(1.5, 0.24, 0.32, 0.06, 1), 0, 1.31, -1.25), TEAL[0], { shade: 0.14, jitter: 0.015, seed: 13 });
  bag.put('hi', at(cbox(1.3, 0.14, 0.22, 0.05), 0, 1.43, -1.24), '#332F2E', { shade: 0.1, jitter: 0.02 });
  [[-0.56, 0.11], [-0.38, 0.14], [-0.19, 0.12], [0.02, 0.15], [0.21, 0.12], [0.4, 0.14], [0.57, 0.1]].forEach(([x, r], i) => bag.put('hi', at(new THREE.IcosahedronGeometry(r, 0), x, 1.48 + (i % 2) * 0.03, -1.21 - (i % 2) * 0.05, { ry: i * 1.3, rz: i }), ['#453F3D', '#565050', '#3B3634'][i % 3], { shade: 0.36, jitter: 0.03, seed: i + 1 }));
  // 앞뒤 등: 통, 둥근 테, 받침
  for (const [[x, y, z], turn, foot] of [[LOCO.front, FWD, 1.88], [LOCO.rear, BACK, 1.45]]) {
    const s = Math.sign(z);
    bag.put('hi', at(lathe([[0.001, -0.17], [0.07, -0.17], [0.125, -0.09], [0.125, 0.01]], 10), x, y, z, turn), SOOT, { shade: 0.16, jitter: 0 });
    bag.put('hi', at(torus(0.12, 0.024, 10, 4), x, y, z + s * 0.012), BRASS[0], { shade: 0.14, jitter: 0 });
    bag.put('hi', at(cbox(0.12, y - foot, 0.12, 0.03), x, (y + foot) / 2 - 0.08, z - s * 0.09), SOOT, { shade: 0.1, jitter: 0 });
  }
  return bag;
}

// quality: 'high'(두 모양을 다 갖고 화면에 맞춰 갈아 끼운다) | 'light'(가벼운 모양만)
export function buildLoco({ island = 'A', quality = 'high' } = {}) {
  const lightOnly = quality === 'light';
  const group = finish(
    `loco:${island}:${lightOnly ? 'light' : 'high'}`,
    () => ({ bag: locoBag(island, lightOnly), data: { anchor: 3.0, size: [1.7, 3.2], name: 'loco', island, smoke: V3(...LOCO.smoke), lights: [V3(...LOCO.front), V3(...LOCO.rear)] } }),
    { swap: !lightOnly },
  );
  group.name = 'loco';
  return addAxles(group, LOCO.r, LOCO.axles, lightOnly);
}

// ── 구경 열차(지붕 없는 객차) ───────────────────────────────────────────
// 바닥 0.68, 옆판 윗면 1.18, 가운데 긴 의자 윗면 1.06. 네 귀 기둥에 깃발 줄을 맨다.
// 기둥 높이 2.95: 위 23도에서 옆으로 내려다볼 때 가까운 쪽 깃발이 앉은 사람(키 1.7m)의 머리를 가리지 않는 높이
const COACH = { r: 0.28, axles: [1.02, -1.02], floor: 0.68, bench: 1.06, post: 2.95 };
const FLAGS = [PAL.cloth.red, PAL.cloth.yellow, PAL.cloth.mint, PAL.cloth.white, PAL.cloth.sky];
// 두 점 사이 깃발 줄(세모 깃발은 앞뒤 두 장). size: 깃발 너비
function flagLine(bag, kind, a, b, n, { sag = 0.05, size = 0.17, start = 0, string = true } = {}) {
  const dir = V3().subVectors(b, a);
  const u = dir.clone().setY(0).normalize();
  if (string) bag.add(kind, rope(a, b, { sag, r: 0.014, seg: 5, color: '#EAD9B0' }));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const c = a.clone().addScaledVector(dir, t);
    c.y -= 4 * sag * t * (1 - t);
    const h = size / 2;
    const flag = poly([[c.x - u.x * h, c.y, c.z - u.z * h], [c.x + u.x * h, c.y, c.z + u.z * h], [c.x, c.y - size * 1.05, c.z]], FLAGS[(i + start) % FLAGS.length], { both: true, toward: [u.z, 0, -u.x] });
    const nor = flag.attributes.normal; // 얇은 천이라 그늘진 쪽도 빛이 비친다: 법선을 위로 세운다
    for (let k = 0; k < nor.count; k++) nor.setXYZ(k, nor.getX(k) * 0.35, 0.94, nor.getZ(k) * 0.35);
    bag.add(kind, flag);
  }
}
function coachBag(island, lightOnly) {
  const bag = new Bag();
  const lite = lightOnly ? 'solid' : 'lite';
  const hue = PAL.roof[island] ?? PAL.roof.A;
  const W = PAL.wood;
  const { floor: F, bench: S, post: P } = COACH;
  const PX = 0.78, PZ = 1.48; // 네 귀 기둥 자리

  // ── 두 화면이 함께 쓰는 것: 깃발(줄은 아래에서 따로), 차 끝 ──
  for (const s of [1, -1]) {
    flagLine(bag, 'solid', V3(s * PX, P - 0.03, -PZ), V3(s * PX, P - 0.03, PZ), 9, { start: s > 0 ? 0 : 2, string: false });
    flagLine(bag, 'solid', V3(-PX, P - 0.03, s * PZ), V3(PX, P - 0.03, s * PZ), 4, { start: s > 0 ? 1 : 3, sag: 0.04, string: false });
  }
  carEnds(bag, 1.7, 0.52, lightOnly, 1.4);

  // ── 가벼운 화면 ──
  bag.put(lite, at(box(0.7, 0.16, 2.9), 0, 0.46, 0), DARK, { shade: 0.1, jitter: 0 });
  bag.put(lite, at(box(1.64, 0.1, 3.06), 0, F - 0.05, 0), W[2], { shade: 0.06, jitter: 0 });
  for (const s of [1, -1]) {
    bag.put(lite, at(box(0.07, 0.36, 3.04), s * 0.8, F + 0.16, 0), TEAL[0], { shade: 0.16, jitter: 0 });
    bag.put(lite, at(box(0.1, 0.14, 3.1), s * 0.8, F + 0.42, 0), CREAM[0], { shade: 0.08, jitter: 0 });
    bag.put(lite, at(box(1.56, 0.36, 0.07), 0, F + 0.16, s * 1.49), TEAL[1], { shade: 0.16, jitter: 0 });
    bag.put(lite, at(box(1.6, 0.14, 0.1), 0, F + 0.42, s * 1.49), CREAM[0], { shade: 0.08, jitter: 0 });
    for (const z of [PZ, -PZ]) bag.put(lite, at(box(0.07, P - F, 0.07), s * PX, (P + F) / 2, z), CREAM[0], { shade: 0.1, jitter: 0 });
    bag.put(lite, at(box(0.02, 0.02, 2.96), s * PX, P - 0.07, 0), CREAM[1], { shade: 0, jitter: 0 });
    bag.put(lite, at(box(1.56, 0.02, 0.02), 0, P - 0.06, s * PZ), CREAM[1], { shade: 0, jitter: 0 });
  }
  bag.put(lite, at(box(0.56, 0.06, 2.5), 0, S - 0.03, 0), W[2], { shade: 0.06, jitter: 0 });
  bag.put(lite, at(box(0.4, S - F - 0.06, 2.3), 0, (S + F) / 2 - 0.03, 0), W[1], { shade: 0.2, jitter: 0 });
  if (lightOnly) return bag;

  // ── 고화질 ──
  bag.put('hi', at(cbox(0.7, 0.16, 2.9, 0.04), 0, 0.46, 0), DARK, { shade: 0.14, jitter: 0.015 });
  bag.put('hi', at(cbox(1.64, 0.09, 3.06, 0.03), 0, F - 0.055, 0), W[3], { shade: 0.1, jitter: 0.015 });
  // 바닥: 가로로 깐 널 열한 장
  for (let i = 0; i < 11; i++) bag.put('hi', at(box(1.5, 0.03, 0.262), 0, F - 0.012, -1.37 + i * 0.274), W[[0, 2, 1, 2, 0, 1][i % 6]], { shade: 0, jitter: 0.02, seed: i + 1 });
  for (const s of [1, -1]) {
    // 옆판: 다섯 칸(가운데 칸은 문), 크림 띠, 나무 손잡이 턱
    for (let i = -2; i <= 2; i++) {
      const gate = i === 0;
      bag.put('hi', at(cbox(0.07, 0.34, 0.56, 0.025), s * (gate ? 0.812 : 0.8), F + 0.17, i * 0.6), gate ? hue[0] : TEAL[[2, 0, 0, 1, 2][i + 2]], { shade: 0.14, jitter: 0.02, seed: i + 7 + s });
    }
    bag.put('hi', at(cbox(0.085, 0.075, 3.05, 0.02), s * 0.8, F + 0.375, 0), CREAM[0], { shade: 0.06, jitter: 0 });
    bag.put('hi', at(cbox(0.14, 0.08, 3.12, 0.03), s * 0.8, F + 0.455, 0), W[2], { shade: 0.08, jitter: 0.02, seed: 2 });
    for (const z of [-1.2, -0.6, -0.3, 0.3, 0.6, 1.2]) bag.put('fine', at(box(0.1, 0.4, 0.055), s * 0.8, F + 0.2, Math.abs(z) === 0.6 ? z * 1.5 : z), W[3], { shade: 0.1, jitter: 0 });
    bag.put('fine', at(box(0.03, 0.05, 0.16), s * 0.85, F + 0.25, 0.14), BRASS[0], { shade: 0, jitter: 0 }); // 문고리
    bag.put('fine', at(box(0.16, 0.035, 0.5), s * 0.8, 0.4, 0), W[3], { shade: 0.06, jitter: 0 }); // 오르는 발판
    for (const z of [0.2, -0.2]) bag.put('fine', at(box(0.03, 0.2, 0.03), s * 0.78, 0.5, z), DARK, { shade: 0, jitter: 0 });
    // 앞뒤 판: 세 칸
    for (let i = -1; i <= 1; i++) bag.put('hi', at(cbox(0.5, 0.34, 0.07, 0.025), i * 0.51, F + 0.17, s * 1.49), TEAL[[1, 0, 2][i + 1]], { shade: 0.14, jitter: 0.02, seed: i + 14 + s });
    bag.put('hi', at(cbox(1.6, 0.075, 0.085, 0.02), 0, F + 0.375, s * 1.49), CREAM[0], { shade: 0.06, jitter: 0 });
    bag.put('hi', at(cbox(1.66, 0.08, 0.14, 0.03), 0, F + 0.455, s * 1.49), W[2], { shade: 0.08, jitter: 0.02, seed: 4 });
    // 기둥과 구슬, 깃발 줄
    for (const z of [PZ, -PZ]) {
      bag.add('hi', rod(V3(s * PX, F, z), V3(s * PX, P, z), 0.042, { seg: 7, color: CREAM[0] }));
      bag.put('hi', at(orb(0.075, 7, 5), s * PX, P + 0.04, z), hue[0], { shade: 0.16, jitter: 0 });
    }
    bag.add('fine', rope(V3(s * PX, P - 0.03, -PZ), V3(s * PX, P - 0.03, PZ), { sag: 0.05, r: 0.014, seg: 5, color: '#EAD9B0' }));
    bag.add('fine', rope(V3(-PX, P - 0.03, s * PZ), V3(PX, P - 0.03, s * PZ), { sag: 0.04, r: 0.014, seg: 4, color: '#EAD9B0' }));
    // 바퀴 축을 받치는 상자와 판 용수철
    for (const z of COACH.axles) {
      bag.put('fine', at(box(0.1, 0.18, 0.2), s * 0.64, 0.3, z), DARK, { shade: 0.1, jitter: 0 });
      bag.put('fine', at(cbox(0.07, 0.06, 0.6, 0.02), s * 0.64, 0.44, z), TYRE, { shade: 0.1, jitter: 0 });
    }
  }
  // 앞뒤로 긴 의자: 널 셋과 다리 넷(등받이 없음)
  [-0.19, 0, 0.19].forEach((x, i) => bag.put('hi', at(cbox(0.178, 0.055, 2.52, 0.02), x, S - 0.0275, 0), W[[2, 0, 2][i]], { shade: 0.08, jitter: 0.02, seed: i + 20 }));
  for (const z of [-1.08, -0.36, 0.36, 1.08]) {
    bag.put('hi', at(box(0.5, 0.05, 0.08), 0, S - 0.08, z), W[3], { shade: 0.06, jitter: 0 });
    for (const x of [0.2, -0.2]) bag.put('hi', at(box(0.07, S - F - 0.1, 0.08), x, (S + F) / 2 - 0.05, z), W[1], { shade: 0.16, jitter: 0 });
  }
  bag.put('fine', at(box(0.05, 0.05, 2.2), 0, F + 0.14, 0), W[3], { shade: 0, jitter: 0 });
  return bag;
}
export function buildCoach({ island = 'A', quality = 'high' } = {}) {
  const lightOnly = quality === 'light';
  const group = finish(
    `coach:${island}:${lightOnly ? 'light' : 'high'}`,
    () => ({ bag: coachBag(island, lightOnly), data: { anchor: 3.3, size: [1.7, 3.4], name: 'coach', island, seats: [V3(0, COACH.bench, 0.62), V3(0, COACH.bench, -0.62)], floor: COACH.floor } }),
    { swap: !lightOnly },
  );
  group.name = 'coach';
  return addAxles(group, COACH.r, COACH.axles, lightOnly);
}

// ── 짐칸 ───────────────────────────────────────────────────────────────
const CARGO = { r: 0.28, axles: [0.62, -0.62], floor: 0.68 };
function cargoBag(island, cargo, lightOnly) {
  const bag = new Bag();
  const lite = lightOnly ? 'solid' : 'lite';
  const hue = PAL.roof[island] ?? PAL.roof.A; // 짐칸 널은 트럭처럼 그 지역의 색
  const W = PAL.wood;
  const F = CARGO.floor;
  carEnds(bag, 1.2, 0.52, lightOnly, 1.4);
  // 짐 위에 얹는 물건 하나(두 화면에서 같다)
  if (cargo) bag.place(itemBag(cargo), 0.36, F + 0.47, 0.34, { s: 1.15, ry: 0.35 });

  // ── 가벼운 화면 ──
  bag.put(lite, at(box(0.7, 0.16, 1.9), 0, 0.46, 0), DARK, { shade: 0.1, jitter: 0 });
  bag.put(lite, at(box(1.64, 0.1, 2.08), 0, F - 0.05, 0), W[1], { shade: 0.06, jitter: 0 });
  for (const s of [1, -1]) {
    bag.put(lite, at(box(0.07, 0.36, 2.04), s * 0.79, F + 0.18, 0), hue[0], { shade: 0.18, jitter: 0 });
    bag.put(lite, at(box(1.56, 0.36, 0.07), 0, F + 0.18, s * 1.0), hue[1], { shade: 0.18, jitter: 0 });
  }
  bag.put(lite, at(box(0.68, 0.72, 0.8), -0.36, F + 0.36, 0.36), W[2], { shade: 0.2, jitter: 0 });
  bag.put(lite, at(box(0.66, 0.46, 0.8), 0.36, F + 0.23, 0.36), W[0], { shade: 0.2, jitter: 0 });
  bag.put(lite, at(box(1.2, 0.56, 0.66), 0, F + 0.28, -0.5), W[0], { shade: 0.2, jitter: 0 });
  if (lightOnly) return bag;

  // ── 고화질 ──
  bag.put('hi', at(box(0.7, 0.16, 1.9), 0, 0.46, 0), DARK, { shade: 0.14, jitter: 0.015 });
  bag.put('hi', at(cbox(1.64, 0.1, 2.08, 0.03), 0, F - 0.05, 0), W[1], { shade: 0.12, jitter: 0.02 });
  for (const s of [1, -1]) {
    for (const z of [-1.0, 0, 1.0]) bag.put('hi', at(box(0.09, 0.5, 0.09), s * 0.8, F + 0.2, z), W[3], { shade: 0.18, jitter: 0.02 });
    bag.put('hi', at(cbox(0.055, 0.165, 2.0, 0.022), s * 0.8, F + 0.1, 0), hue[0], { shade: 0.14, jitter: 0.03, seed: 3 + s });
    bag.put('hi', at(cbox(0.055, 0.165, 2.0, 0.022), s * 0.8, F + 0.3, 0), hue[2], { shade: 0.14, jitter: 0.03, seed: 5 + s });
    bag.put('hi', at(cbox(1.54, 0.165, 0.055, 0.022), 0, F + 0.1, s * 1.0), hue[2], { shade: 0.14, jitter: 0.03, seed: 7 + s });
    bag.put('hi', at(cbox(1.54, 0.165, 0.055, 0.022), 0, F + 0.3, s * 1.0), hue[0], { shade: 0.14, jitter: 0.03, seed: 9 + s });
    for (const z of CARGO.axles) {
      bag.put('fine', at(box(0.1, 0.18, 0.2), s * 0.64, 0.3, z), DARK, { shade: 0.1, jitter: 0 });
      bag.put('fine', at(cbox(0.07, 0.06, 0.5, 0.02), s * 0.64, 0.44, z), TYRE, { shade: 0.1, jitter: 0 });
    }
  }
  // 나무 상자 넷: 뒤쪽 큰 것 둘, 앞쪽 높은 것과 낮은 것(낮은 것 위에 물건이 앉는다)
  const crates = [
    [-0.36, 0.36, 0.66, 0.7, 0.72, 0.05, W[2]],
    [0.36, 0.36, 0.64, 0.46, 0.72, -0.05, W[0]],
    [-0.32, -0.48, 0.7, 0.52, 0.64, -0.06, W[0]],
    [0.4, -0.46, 0.58, 0.6, 0.58, 0.12, W[2]],
  ];
  crates.forEach(([x, z, w, h, d, ry, color], i) => {
    const one = new Bag();
    one.put('hi', cbox(w, h, d, 0.03), color, { shade: 0.18, jitter: 0.03, seed: 20 + i });
    for (const sx of [1, -1]) for (const sz of [1, -1]) one.put('fine', at(box(0.065, h + 0.02, 0.065), (sx * (w - 0.045)) / 2, 0, (sz * (d - 0.045)) / 2), W[3], { shade: 0.1, jitter: 0 });
    if (i !== 1) for (const sz of [1, -1]) one.put('fine', at(box(w + 0.02, 0.06, 0.065), 0, h / 2 - 0.03, (sz * (d - 0.045)) / 2), W[3], { shade: 0, jitter: 0 });
    if (i !== 1) one.put('fine', at(box(0.045, 0.012, d + 0.01), 0, h / 2 + 0.005, 0), '#EAD9B0', { shade: 0, jitter: 0 }); // 묶은 끈
    bag.place(one, x, F + h / 2, z, { ry });
  });
  return bag;
}
// cargo: 물건 이름(items.mjs의 ICON_NAMES). null이면 상자만 싣는다
export function buildCargoCar({ island = 'A', cargo = 'crate', quality = 'high' } = {}) {
  const lightOnly = quality === 'light';
  const group = finish(
    `cargo-car:${island}:${cargo}:${lightOnly ? 'light' : 'high'}`,
    () => ({ bag: cargoBag(island, cargo, lightOnly), data: { anchor: 2.3, size: [1.7, 2.4], name: 'cargo-car', island, cargo, bed: V3(0, CARGO.floor, 0) } }),
    { swap: !lightOnly },
  );
  group.name = 'cargo-car';
  return addAxles(group, CARGO.r, CARGO.axles, lightOnly);
}

// ── 기차 그림(글자 대신 쓰는 간판 그림) ────────────────────────────────────
// 옆에서 본 기관차와 객차 한 칸. 가운데가 원점, 앞(+z)을 본다. 왼쪽으로 달린다(flip이면 오른쪽). s: 크기(1이면 너비 1.0)
function trainPicture(hue, s = 1, flip = 1) {
  const out = [];
  const put = (w, h, x, y, color, t = 0.02) => out.push(paint(at(box(w * s, h * s, t), flip * x * s, y * s, 0), color, { shade: 0, jitter: 0 }));
  put(0.34, 0.17, -0.24, 0.0, TEAL[0]); // 보일러
  put(0.18, 0.33, -0.02, 0.08, TEAL[2]); // 운전칸
  put(0.24, 0.05, -0.02, 0.265, hue[0], 0.026); // 지붕
  put(0.1, 0.11, -0.02, 0.13, PAL.glow, 0.026); // 창
  put(0.07, 0.15, -0.34, 0.15, SOOT); // 굴뚝
  put(0.12, 0.04, -0.34, 0.235, BRASS[0], 0.024);
  put(0.4, 0.045, -0.2, -0.05, CREAM[1], 0.026); // 띠
  put(0.34, 0.15, 0.32, -0.02, hue[0]); // 객차
  put(0.38, 0.04, 0.32, 0.07, CREAM[1], 0.026);
  for (const x of [0.17, 0.47]) put(0.025, 0.18, x, 0.17, TYRE);
  put(0.36, 0.035, 0.32, 0.265, hue[2], 0.024);
  for (const [x, r] of [[-0.34, 0.075], [-0.16, 0.075], [0.02, 0.075], [0.22, 0.06], [0.42, 0.06]]) {
    out.push(paint(at(new THREE.CylinderGeometry(r * s, r * s, 0.03, 9), flip * x * s, -0.135 * s, 0.002, FWD), RED[2], { shade: 0, jitter: 0 }));
    out.push(paint(at(new THREE.CircleGeometry(r * 0.45 * s, 6), flip * x * s, -0.135 * s, 0.0185), CREAM[1], { shade: 0, jitter: 0 }));
  }
  put(0.98, 0.025, 0, -0.222, DARK, 0.018); // 레일
  // 연기 두 덩이
  for (const [x, y, r] of [[-0.27, 0.32, 0.05], [-0.17, 0.355, 0.035]]) out.push(paint(at(new THREE.CircleGeometry(r * s, 8), flip * x * s, y * s, 0.011), '#D9D4C8', { shade: 0, jitter: 0 }));
  return out;
}

// 기차 타는 곳 팻말: 트럭 팻말과 같은 크기와 틀, 앞뒤에 기차 그림(글자 없음). 바닥 가운데가 원점, 앞이 +z
export function buildTrainSign({ island = 'A' } = {}) {
  const group = finish(`train-sign:${island}`, () => {
    const bag = new Bag();
    const wood = PAL.wood;
    const hue = PAL.roof[island] ?? PAL.roof.A;
    bag.put('solid', at(drum(0.075, 0.1, 2.7, { seg: 8 }), 0, 1.35, 0), wood[1], { shade: 0.25, jitter: 0.02 });
    bag.put('solid', at(cbox(1.4, 1.02, 0.1, 0.07), 0, 3.05, 0), hue[0], { shade: 0.14, jitter: 0.015 });
    bag.put('solid', at(cbox(1.2, 0.82, 0.14, 0.04), 0, 3.05, 0), CREAM[2], { shade: 0.06, jitter: 0 });
    for (const f of [1, -1]) bag.add('solid', moved(trainPicture(hue, 1.08, f), 0, 3.05, f * 0.076, { ry: f > 0 ? 0 : Math.PI }));
    bag.put('fine', at(cbox(0.2, 0.4, 0.16, 0.04), 0, 2.48, 0), wood[3], { shade: 0.1, jitter: 0 });
    bag.put('solid', at(cbox(0.42, 0.16, 0.42, 0.06), 0, 0.07, 0), PAL.stone[1], { shade: 0.2, jitter: 0.03 });
    return { bag, data: { anchor: 3.75, size: [1.4, 0.4], name: 'train-sign', island } };
  });
  group.name = 'train-sign';
  return group;
}

// ── 기차역 ─────────────────────────────────────────────────────────────
// 여러 모 기둥: pts는 옆에서 본 테두리 [z, y], x 쪽으로 w만큼 늘인다. 가운데가 x=0
function prism(pts, w) {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const area = pts.reduce((s, [z, y], i) => { const [z2, y2] = pts[(i + 1) % pts.length]; return s + z * y2 - z2 * y; }, 0);
  const ring = area > 0 ? pts : [...pts].reverse(); // (z, y)에서 반시계 방향
  const L = ring.map(([z, y]) => [-w / 2, y, z]), Rr = ring.map(([z, y]) => [w / 2, y, z]);
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(L[i], Rr[i], Rr[j]);
    tri(L[i], Rr[j], L[j]);
  }
  for (let i = 1; i + 1 < n; i++) { tri(Rr[0], Rr[i + 1], Rr[i]); tri(L[0], L[i], L[i + 1]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// 숫자 없는 둥근 시계: 눈금 열둘과 바늘 둘(10시 10분). 가운데가 원점, 앞이 +z
function clockFace(r, rim) {
  const out = [paint(at(new THREE.CylinderGeometry(r, r, 0.05, 16), 0, 0, 0, FWD), CREAM[2], { shade: 0.08, jitter: 0 }), paint(at(torus(r, 0.045, 16, 5), 0, 0, 0.01), rim, { shade: 0.16, jitter: 0 })];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, big = i % 3 === 0;
    out.push(paint(at(new THREE.PlaneGeometry(big ? 0.036 : 0.022, big ? 0.075 : 0.045), Math.sin(a) * r * 0.76, Math.cos(a) * r * 0.76, 0.027, { rz: -a }), DARK, { shade: 0, jitter: 0 }));
  }
  for (const [a, len, w] of [[-1.05, r * 0.5, 0.036], [1.05, r * 0.68, 0.026]]) out.push(paint(at(box(w, len, 0.014), Math.sin(a) * len * 0.42, Math.cos(a) * len * 0.42, 0.034, { rz: -a }), DARK, { shade: 0, jitter: 0 }));
  out.push(paint(at(new THREE.CircleGeometry(0.03, 8), 0, 0, 0.045), BRASS[0], { shade: 0, jitter: 0 }));
  return out;
}

// 작은 간이역: 긴 앞 처마 밑에 의자와 등, 처마 위에 기차 그림 간판, 지붕창 자리에 둥근 시계.
// 땅 가운데가 원점, 앞(처마 쪽)이 +z. 지붕까지 4.6 × 2.8, 높이 3.6 안
export function buildStation({ island = 'A' } = {}) {
  const id = PAL.roof[island] ? island : 'A';
  const group = finish(`station:${id}`, () => {
    const bag = new Bag();
    const hue = PAL.roof[id], W = PAL.wood, wall = PAL.plaster[0], frame = W[1];
    const w = 3.44, zb = -1.16, zf = 0.46, zc = (zf + zb) / 2, d = zf - zb;
    const y0 = 0.24, RIDGE = 3.08, run = 1.29, rise = 0.96;
    const roofAt = (z) => RIDGE - (rise * Math.abs(z)) / run; // 기와 바닥 높이
    const under = (z) => roofAt(z) - 0.09;
    // 돌 받침, 벽, 처마 밑 돌바닥
    bag.put('solid', at(cbox(w - 0.06, y0, d - 0.06, 0.03), 0, y0 / 2, zc), PAL.stone[3], { shade: 0.1 });
    bag.add('solid', moved(stoneRing(w + 0.02, d + 0.02, { h: y0 + 0.05, out: 0.06, seed: 5, size: 1.25 }), 0, 0, zc));
    bag.put('solid', prism([[zb, y0], [zf, y0], [zf, under(zf)], [0, under(0)], [zb, under(zb)]], w), wall, { shade: 0.12, jitter: 0.012 });
    [[-1.72, 0.84], [-0.86, 0.82], [0.02, 0.88], [0.88, 0.8], [1.71, 0.82]].forEach(([x, len], i) => bag.put('solid', at(cbox(len, 0.13, 0.78, 0.03), x, 0.045, 0.93), PAL.stone[[2, 0, 2, 0, 1][i]], { shade: 0.12, jitter: 0.03, seed: i + 1 }));
    // 나무 뼈대: 모서리와 문 옆 기둥, 아래위 들보
    const fz = zf + 0.02;
    for (const x of [-w / 2 + 0.05, -0.56, 0.56, w / 2 - 0.05]) bag.add('solid', bar(V3(x, y0, fz), V3(x, under(zf) - 0.02, fz), Math.abs(x) > 1 ? 0.2 : 0.13, frame, 0.14));
    bag.add('solid', bar(V3(-w / 2, 2.14, fz), V3(w / 2, 2.14, fz), 0.14, frame, 0.12));
    for (const s of [1, -1]) {
      const x = s * (w / 2 + 0.01);
      bag.add('solid', bar(V3(s * (w / 2 - 0.05), y0, zb - 0.01), V3(s * (w / 2 - 0.05), under(zb), zb - 0.01), 0.2, frame, 0.14));
      bag.add('solid', bar(V3(x, 2.14, zb), V3(x, 2.14, zf), 0.12, frame, 0.14));
      bag.add('solid', bar(V3(x, 2.14, 0), V3(x, under(0) - 0.1, 0), 0.1, frame, 0.12));
      bag.add('solid', bar(V3(x, y0 + 0.06, zb), V3(x, y0 + 0.06, zf), 0.12, frame, 0.12));
      // 박공널: 앞쪽은 처마 끝까지 길게 내려온다
      const xe = s * 2.13;
      for (const sz of [1, -1]) bag.add('solid', bar(V3(xe, RIDGE - 0.17, 0), V3(xe, RIDGE - 0.17 - (rise * 1.27) / run, sz * 1.27), 0.12, frame, 0.3, 0.12));
      // 옆 창
      bag.place(litWindow(0.66, 0.74, { sill: false }), s * (w / 2 + 0.01), 1.36, zc - 0.08, { ry: (s * Math.PI) / 2 });
    }
    bag.add('solid', bar(V3(-w / 2, under(zb) - 0.08, zb - 0.01), V3(w / 2, under(zb) - 0.08, zb - 0.01), 0.14, frame, 0.12));
    bag.place(litWindow(0.8, 0.7, { sill: false }), 0, 1.36, zb - 0.01, { ry: Math.PI });
    // 지붕
    bag.add('solid', moved(tiledRoof({ width: 4.3, run, rise, cols: 6, rows: 5, colors: hue, seed: 21 + id.charCodeAt(0), thick: 0.11, ridgeSize: 0.8, fasciaColor: frame }), 0, RIDGE, 0));
    // 문: 널 셋, 위에 불 켜진 유리, 문틀, 디딤돌
    for (let i = -1; i <= 1; i++) bag.put('solid', at(cbox(0.27, 1.58, 0.07, 0.02), i * 0.282, y0 + 0.8, fz + 0.03), i ? TEAL[1] : TEAL[0], { shade: 0.12, jitter: 0.02, seed: i + 3 });
    bag.put('glow', at(new THREE.PlaneGeometry(0.5, 0.42), 0, y0 + 1.2, fz + 0.07), PAL.glow, { shade: 0.12, jitter: 0 });
    for (const s of [1, -1]) {
      bag.put('solid', at(wallBox(0.6, 0.06, 0.04), 0, y0 + 1.2 + s * 0.235, fz + 0.075), CREAM[1], { shade: 0.04, jitter: 0 });
      bag.put('solid', at(wallBox(0.05, 0.42, 0.04), s * 0.275, y0 + 1.2, fz + 0.075), CREAM[1], { shade: 0.04, jitter: 0 });
    }
    bag.put('solid', at(cbox(1.1, 0.14, 0.17, 0.035), 0, y0 + 1.66, fz + 0.04), W[3], { shade: 0.08, jitter: 0.02 });
    bag.put('solid', at(orb(0.05, 6, 4), 0.29, y0 + 0.74, fz + 0.1), BRASS[0], { shade: 0.1, jitter: 0 });
    bag.put('solid', at(cbox(1.2, 0.13, 0.34, 0.04), 0, 0.165, fz + 0.2), PAL.stone[2], { shade: 0.1, jitter: 0.02 });
    // 앞 창 둘. 오른쪽 창 밑에 긴 의자, 왼쪽 창 밑에 표 사는 선반과 짐
    for (const s of [1, -1]) bag.place(litWindow(0.72, 0.72, { sill: false }), s * 1.13, 1.42, fz - 0.01);
    const seat = new Bag();
    for (const z of [0.1, -0.09]) seat.put('solid', at(cbox(1.24, 0.05, 0.17, 0.018), 0, 0.42, z), W[z > 0 ? 2 : 0], { shade: 0.06, jitter: 0.02, seed: z > 0 ? 1 : 2 });
    for (const y of [0.62, 0.8]) seat.put('solid', at(cbox(1.24, 0.12, 0.045, 0.018), 0, y, -0.2 - (y - 0.62) * 0.2, { rx: -0.16 }), W[y > 0.7 ? 2 : 0], { shade: 0.06, jitter: 0.02, seed: y > 0.7 ? 3 : 4 });
    for (const s of [1, -1]) {
      seat.put('solid', at(box(0.06, 0.42, 0.06), s * 0.5, 0.21, 0.13), W[3], { shade: 0.1, jitter: 0 });
      seat.put('solid', at(box(0.06, 0.88, 0.06), s * 0.5, 0.44, -0.2, { rx: -0.08 }), W[3], { shade: 0.1, jitter: 0 });
      seat.put('solid', at(box(0.06, 0.05, 0.36), s * 0.5, 0.375, -0.02), W[3], { shade: 0, jitter: 0 });
    }
    bag.place(seat, 1.13, 0.11, 0.83);
    // 처마 기둥 넷과 들보, 버팀목
    const pz = 1.13, by = 1.96;
    for (const x of [-1.98, -0.68, 0.68, 1.98]) {
      bag.add('solid', bar(V3(x, 0.1, pz), V3(x, by, pz), 0.12, frame, 0.12));
      for (const s of [1, -1]) if (Math.abs(x + s * 0.3) < 2) bag.put('fine', at(box(0.06, 0.42, 0.07), x + s * 0.15, by - 0.17, pz, { rz: -s * 0.78 }), frame, { shade: 0.08, jitter: 0.01 });
    }
    bag.add('solid', bar(V3(-2.1, by + 0.03, pz), V3(2.1, by + 0.03, pz), 0.14, frame, 0.14));
    // 매단 등 둘
    for (const s of [1, -1]) bag.place(lantern(0.78), s * 1.34, by - 0.02, pz);
    // 처마 위 기차 그림 간판(글자 없음)
    bag.put('solid', at(cbox(1.2, 0.48, 0.06, 0.03), 0, 2.6, 1.2), W[3], { shade: 0.1, jitter: 0.015 });
    bag.put('solid', at(cbox(1.1, 0.385, 0.07, 0.02), 0, 2.6, 1.205), CREAM[2], { shade: 0.05, jitter: 0 });
    bag.add('solid', moved(trainPicture(hue, 0.72, id === 'B' || id === 'D' ? 1 : -1), 0, 2.565, 1.242));
    for (const s of [1, -1]) bag.put('fine', at(box(0.06, 0.3, 0.06), s * 0.42, 2.28, 1.16), W[3], { shade: 0.06, jitter: 0 });
    // 둥근 시계: 앞 지붕에 낸 작은 맞배 지붕창
    const cz = 0.88, cx = 0, dw = 0.82, yb = roofAt(cz) - 0.02, ye = 3.1, peak = 3.49;
    bag.put('solid', at(prism([[0, yb], [cz, yb], [cz, ye], [0, ye]], dw), cx, 0, 0), wall, { shade: 0.08, jitter: 0.01 });
    bag.add('solid', poly([[-dw / 2, ye, cz], [dw / 2, ye, cz], [0, peak - 0.03, cz]], wall));
    bag.add('solid', poly([[-dw / 2, ye, 0], [dw / 2, ye, 0], [0, peak - 0.03, 0]], wall, { toward: [0, 0, -1] }));
    for (const s of [1, -1]) {
      const hs = dw / 2 + 0.12, a = Math.atan2(peak - ye, dw / 2), len = hs / Math.cos(a) + 0.04;
      const my = peak - (Math.tan(a) * hs) / 2 + 0.03;
      bag.put('solid', at(cbox(len, 0.08, cz + 0.12, 0.03), cx + (s * hs) / 2, my, cz / 2 + 0.03, { rz: -s * a }), hue[s > 0 ? 2 : 0], { shade: 0.12, jitter: 0.02, seed: s + 3 });
      bag.put('solid', at(box(len - 0.04, 0.09, 0.05), cx + (s * hs) / 2, my - 0.07, cz + 0.07, { rz: -s * a }), frame, { shade: 0.06, jitter: 0 });
    }
    bag.add('solid', moved(clockFace(0.27, BRASS[0]), cx, 3.07, cz + 0.045));
    // ── 고화질 잔 조각 ──
    const dim = darker(wall, 0.62);
    for (const s of [1, -1]) {
      bag.add('fine', at(shadeBand(0.98, 0.5, wall, 0.62), s * 1.13, 1.93, zf + 0.012)); // 처마 밑 그늘
      bag.add('fine', moved(curtains(0.72, 0.72, s > 0 ? '#FBF7EF' : '#F7E3B0'), s * 1.13, 1.42, fz - 0.01));
      bag.add('fine', moved(curtains(0.66, 0.74, '#FBF7EF'), s * (w / 2 + 0.01), 1.36, zc - 0.08, { ry: (s * Math.PI) / 2 }));
      bag.put('fine', at(lathe([[0.075, 0], [0.04, 0.05], [0.035, 0.09], [0.07, 0.14], [0.05, 0.2], [0.001, 0.26]], 6), s * 2.1, RIDGE + 0.24, 0), hue[3], { shade: 0.14, jitter: 0.02 });
      bag.add('fine', moved(grassClump(s + 6, 0.24), s * (w / 2 + 0.3), 0, zc + s * 0.4));
      bag.add('fine', moved(mossTuft(0.09, s + 3), s * 1.6, RIDGE - rise * 0.62 + 0.1, 0.8, { rx: 0.6 }));
    }
    bag.put('fine', at(new THREE.PlaneGeometry(1.0, 0.24), 0, 2.02, fz + 0.06), dim, { shade: 0, jitter: 0 });
    // 왼쪽 창 밑: 표 사는 선반과 여행 가방 둘, 문 옆 화분
    bag.put('fine', at(cbox(0.94, 0.05, 0.26, 0.018), -1.13, 0.98, fz + 0.13), W[2], { shade: 0.06, jitter: 0.02 });
    [[-1.28, 0.5, 0.36, 0.2, '#A5643F', 0.1], [-0.88, 0.36, 0.27, 0.17, TEAL[1], -0.25]].forEach(([x, bw, bh, bd, color, ry], i) => {
      const bagg = new Bag();
      bagg.put('fine', at(cbox(bw, bh, bd, 0.04), 0, bh / 2, 0), color, { shade: 0.14, jitter: 0.02, seed: i + 2 });
      for (const s of [1, -1]) bagg.put('fine', at(box(0.04, bh + 0.012, bd + 0.012), s * bw * 0.28, bh / 2, 0), '#E9D7AE', { shade: 0, jitter: 0 });
      bagg.put('fine', at(torus(0.06, 0.016, 6, 3, Math.PI), 0, bh, 0), DARK, { shade: 0, jitter: 0 });
      bag.place(bagg, x, 0.11, 0.84 + i * 0.12, { ry });
    });
    bag.add('fine', moved(pottedPlant(4, { s: 0.85 }), 0.42, 0.11, 0.98).slice(0, 5));
    return { bag, data: { anchor: 3.9, size: [4.6, 2.8], name: 'station', island: id, door: V3(0, 0, 1.6), lights: [V3(1.34, 1.72, pz), V3(-1.34, 1.72, pz)] } };
  });
  group.name = 'station';
  return group;
}

// ── 승강장 ─────────────────────────────────────────────────────────────
// 가로 6.2 × 세로 1.6, 땅에서 0.08만 솟은 돌판(그대로 걸어 올라간다). 레일은 -z 쪽, 노란 점줄도 그쪽. 등은 바다 쪽 뒤 귀퉁이에 하나.
export function buildPlatform({ island = 'A' } = {}) {
  const group = finish(`platform:${island}`, () => {
    const bag = new Bag();
    const rand = rngOf(37 + island.charCodeAt(0));
    const TOP = 0.08, tones = ['#CDBFA8', '#BFB19B', '#D8CCB6', '#B4A793'];
    // 돌판 두 줄(이음매를 반 칸씩 어긋나게). 땅이 울퉁불퉁해도 뜨지 않게 아래로 0.2 묻는다
    const rows = [{ z: -0.05, d: 0.56, cuts: [0, 0.95, 1.8, 2.85, 3.75, 4.55, 5.45, 6.2] }, { z: 0.51, d: 0.56, cuts: [0, 0.5, 1.5, 2.35, 3.2, 4.2, 5.0, 5.75, 6.2] }];
    rows.forEach(({ z, d, cuts }, r) => {
      for (let i = 0; i + 1 < cuts.length; i++) {
        const len = cuts[i + 1] - cuts[i];
        bag.put('solid', at(cbox(len - 0.02, 0.28, d - 0.02, 0.022), -3.1 + cuts[i] + len / 2, TOP - 0.14 - rand() * 0.008, z), tones[(i * 2 + r) % 4], { shade: 0.06, jitter: 0.03, seed: i + r * 9 + 1 });
      }
    });
    // 레일 쪽 턱: 밝은 긴 돌과 노란 점줄
    for (let i = 0; i < 5; i++) bag.put('solid', at(cbox(1.22, 0.3, 0.46, 0.025), -2.48 + i * 1.24, TOP - 0.15, -0.57), i % 2 ? '#DDD0B5' : '#E6DAC0', { shade: 0.05, jitter: 0.02, seed: i + 30 });
    for (let i = 0; i < 20; i++) bag.put('solid', at(new THREE.CylinderGeometry(0.055, 0.075, 0.022, 7), -2.94 + i * 0.3095, TOP + 0.008, -0.5), PAL.cloth.yellow, { shade: 0.04, jitter: 0 });
    // 등: 기둥, 휜 팔, 매단 등
    const s = SIDE[island] ?? 1;
    const lx = s * 2.86, lz = 0.56;
    bag.put('solid', at(cbox(0.3, 0.18, 0.3, 0.05), lx, TOP + 0.08, lz), PAL.stone[1], { shade: 0.14, jitter: 0.02 });
    bag.put('solid', at(drum(0.055, 0.075, 2.36, { seg: 7, bevel: 0.03 }), lx, TOP + 1.3, lz), PAL.wood[1], { shade: 0.2, jitter: 0.02 });
    bag.add('solid', bar(V3(lx + s * 0.08, TOP + 2.36, lz), V3(lx - s * 0.46, TOP + 2.36, lz), 0.07, PAL.wood[3], 0.07));
    bag.put('fine', at(box(0.05, 0.36, 0.05), lx - s * 0.13, TOP + 2.22, lz, { rz: s * 0.8 }), PAL.wood[3], { shade: 0.06, jitter: 0 });
    bag.place(lantern(0.95), lx - s * 0.38, TOP + 2.33, lz);
    return { bag, data: { anchor: 2.9, size: [6.2, 1.6], name: 'platform', island, lights: [V3(lx - s * 0.38, TOP + 2.09, lz)] } };
  });
  group.name = 'platform';
  return group;
}

// ── 바다 위 철길 ────────────────────────────────────────────────────────
const SHORE = CENTER.B[0] - RAIL.shore; // 다리가 시작하는 |x|
const SPANS = 29;
const SPAN = (SHORE * 2) / SPANS; // 기둥 사이(3.07m)
const joint = (j) => -SHORE + SPAN * j;
// 지금 짓고 있는 줄(geo.mjs의 RAIL_LINKS). 철길에 놓는 도구(railFrame, lay)가 모두 이 줄을 따른다
let LINE = 0;
export function onLine(line, make) {
  LINE = line;
  try {
    return make();
  } finally {
    LINE = 0;
  }
}
const LAMPS = [[0, 4, 8, 12, 21, 25, 29], [0, 5, 8, 21, 25, 29]]; // 줄마다 등 달린 기둥(12.3m마다, 굴 안은 굴 바위의 등이 맡는다. 굴 앞에서는 둘이 이야기하므로 얼굴을 가리지 않게 세우지 않는다)
// 배가 지나가는 칸 [어느 기둥에서, 어느 기둥까지]: 사이에는 기둥을 세우지 않고 활처럼 휜 옆 들보로 든다
const GATES = [[], [[5, 7], [8, 11], [17, 21]]];
const inRock = (wx, pad = 0) => ROCKS.some((o) => o.line === LINE && Math.abs(wx - o.x) < o.r - 0.3 + pad);
const TIE = ['#94704E', '#84623F', '#A37F5B', '#775839']; // 침목(볕에 바랜 나무)
const GRAVEL = ['#BBAE9C', '#AA9C8A', '#CBBFAD', '#998B7A'];
const PIER = ['#A8A095', '#978F84', '#B9B1A5', '#878076'];

// 철길 위 한 점: 자리, 바다 쪽 가로 방향, 도는 각과 오르막
function railFrame(wx) {
  const e = 0.05;
  const dz = (railZ(wx + e, LINE) - railZ(wx - e, LINE)) / (2 * e);
  const dy = (railY(wx + e, LINE) - railY(wx - e, LINE)) / (2 * e);
  const n = Math.hypot(1, dz);
  return { x: wx, y: railY(wx, LINE), z: railZ(wx, LINE), nx: -dz / n, nz: 1 / n, ry: -Math.atan(dz), rz: Math.atan(dy / n) };
}
// 철길 좌표(x 앞뒤, y 레일 윗면에서, z 가로)로 만든 조각을 세계로 옮긴다. turn: PI면 반대쪽을 앞으로 본다
const lay = (geo, wx, turn = 0) => {
  const f = railFrame(wx);
  return at(geo, f.x, f.y, f.z, { ry: f.ry + turn, rz: turn ? -f.rz : f.rz });
};
// 밑면 없는 널(세모 10개). 윗면이 조금 좁아 모서리가 부드럽다
function slab(w, h, d, inset = 0.02) {
  const g = new THREE.BoxGeometry(w, h, d);
  const ix = Array.from(g.index.array);
  g.setIndex([...ix.slice(0, 18), ...ix.slice(24)]);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * inset); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * inset); }
  return g;
}
const TOPC = new THREE.Color('#D3CBC0'), SIDEC = new THREE.Color('#8A7B70');
// 레일 두 줄: 윗면은 닳아서 밝고 옆은 갈빛 쇠. path(t) → [x, y, z, 가로x, 가로z]. under: 기운 토막처럼 밑면도 보일 때
function railPair(path, n, under = false) {
  const pos = [], nor = [], col = [];
  const quad = (a, b, c, d, nn, color) => {
    for (const v of [a, b, c, a, c, d]) { pos.push(...v); nor.push(...nn); col.push(color.r, color.g, color.b); }
  };
  const at4 = (p, off) => {
    const [x, y, z, nx, nz] = p;
    const P = (d, h) => [x + nx * d, y + h, z + nz * d];
    return [P(off - 0.058, -0.105), P(off - 0.042, 0), P(off + 0.042, 0), P(off + 0.058, -0.105)];
  };
  for (const s of [1, -1]) {
    const off = (s * RAIL.gauge) / 2;
    let prev = null, prevP = null;
    for (let i = 0; i <= n; i++) {
      const p = path(i / n);
      const now = at4(p, off);
      if (i === 0 || i === n) { // 잘린 끝
        const q = path(i ? 1 - 1 / n : 1 / n), len = Math.hypot(p[0] - q[0], p[2] - q[2]);
        quad(...now, [(p[0] - q[0]) / len, 0, (p[2] - q[2]) / len], SIDEC);
      }
      if (prev) {
        if (under) quad(prev[3], prev[0], now[0], now[3], [0, -1, 0], SIDEC);
        const [, , , nx, nz] = prevP;
        quad(prev[1], prev[2], now[2], now[1], [0, 1, 0], TOPC);
        quad(prev[2], prev[3], now[3], now[2], [nx, 0.2, nz], SIDEC);
        quad(prev[0], prev[1], now[1], now[0], [-nx, 0.2, -nz], SIDEC);
      }
      prev = now;
      prevP = p;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
// 면이 도는 방향을 법선에 맞춘다(뒤집힌 면이 안 보이는 일을 막는다)
function fixWinding(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color?.array;
  const a = V3(), b = V3(), d = V3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3).sub(a); d.fromArray(p, i + 6).sub(a);
    b.cross(d);
    if (b.x * n[i] + b.y * n[i + 1] + b.z * n[i + 2] < 0) for (const arr of [p, n, c]) if (arr) for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t; }
  }
  return g;
}
const railsAlong = (from, to, step) => fixWinding(railPair((t) => { const f = railFrame(lerp(from, to, t)); return [f.x, f.y, f.z, f.nx, f.nz]; }, Math.max(1, Math.round(Math.abs(to - from) / step))));

// 섬 안의 자갈 바닥: 울퉁불퉁한 둑. 가운데는 침목 사이까지 차오르고 가장자리는 땅에 묻힌다
function ballast(id, light, rand) {
  const side = SIDE[id], [cx, cz] = CENTER[id];
  const n = light ? 13 : 26;
  const across = light ? [-1.4, -1.0, 0, 1.0, 1.4] : [-1.42, -1.05, -0.7, -0.24, 0.24, 0.7, 1.05, 1.42];
  const from = -side * (Math.abs(cx) - 4.72), to = -side * SHORE;
  const grid = [];
  for (let i = 0; i <= n; i++) {
    const wx = lerp(from, to, i / n);
    const f = railFrame(wx);
    grid.push(across.map((d0, k) => {
      const edge = k === 0 || k === across.length - 1;
      const d = d0 + (light ? 0 : (rand() - 0.5) * (edge ? 0.16 : 0.1));
      const x = f.x + f.nx * d + (light || i === 0 || i === n ? 0 : (rand() - 0.5) * 0.16), z = f.z + f.nz * d;
      const ground = heightAt(id, x - cx, z - cz);
      const crest = f.y - 0.15 + (light ? 0 : (rand() - 0.5) * 0.05);
      return [x, edge ? Math.min(ground - 0.08, crest - 0.05) : Math.max(crest, ground + 0.015), z];
    }));
  }
  const pos = [], col = [], c = new THREE.Color();
  const tri = (a, b, d) => {
    c.set(pick(GRAVEL, rand)).multiplyScalar(0.94 + rand() * 0.12);
    for (const v of [a, b, d]) { pos.push(...v); col.push(c.r, c.g, c.b); }
  };
  for (let i = 0; i < n; i++) for (let k = 0; k + 1 < across.length; k++) {
    const [a, b, d, e] = [grid[i][k], grid[i][k + 1], grid[i + 1][k], grid[i + 1][k + 1]];
    // 위를 보게 도는 방향을 맞춘다(섬마다 x가 도는 쪽이 다르다)
    if (side > 0) { tri(a, b, d); tri(b, e, d); } else { tri(a, d, b); tri(b, d, e); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// 빨강·하양 막음 표지(다리가 부러졌을 때). 가로(x) w, 바닥 가운데가 원점. 고갯길 막음 표지와 같은 모양
function barrier(light, w = 2.1) {
  const out = [];
  for (const s of [1, -1]) {
    for (const f of [1, -1]) out.push(paint(at(box(0.09, 1.25, 0.09), s * (w / 2 - 0.12), 0.58, f * 0.2, { rx: -f * 0.3 }), PAL.wood[1], { shade: 0.16, jitter: 0.02 }));
    if (!light) out.push(paint(at(box(0.07, 0.06, 0.5), s * (w / 2 - 0.12), 0.3, 0), PAL.wood[3], { shade: 0.06, jitter: 0 }));
  }
  const n = light ? 4 : 7;
  for (const [y, z] of [[0.98, 0.12], [0.56, 0.22]]) for (let i = 0; i < n; i++) out.push(paint(at(box(w / n, 0.24, 0.07), -w / 2 + (w * (i + 0.5)) / n, y, z), i % 2 ? PAL.cloth.white : PAL.cloth.red, { shade: 0.08, jitter: 0.01, seed: i + 1 }));
  for (const s of [1, -1]) out.push(paint(at(new THREE.IcosahedronGeometry(0.11, light ? 0 : 1), s * (w / 2 - 0.12), 1.28, 0.02), PAL.cloth.yellow, { shade: 0.14, jitter: 0 }));
  return out;
}

// 돌기둥 하나: 갓돌 밑에 돌을 둘로 나눠 이음매를 어긋나게 쌓고, 물속은 한 덩이로 둔다. x가 길을 따라가는 쪽, z가 가로.
// top: 갓돌 윗면, down: 바닥까지의 깊이, shown: 물 위로 보이는 높이, most: 많아야 몇 켜, wide: 맨 위 켜의 가로 너비
function stonePier(put, j, { top, down, shown, most, wide = 1.62 }, light, rand) {
  put(at(light ? slab(0.66, 0.2, wide + 0.38, 0.03) : cbox(0.7, 0.2, wide + 0.42, 0.05), 0, top - 0.1, 0), PIER[2], { shade: 0.14 });
  const h = down + top - 0.2; // 갓돌 밑에서 물속까지
  if (light) return void put(at(slab(0.72, h, wide + 0.08, 0.1), 0, top - 0.2 - h / 2, 0), PIER[j % 4], { shade: 0.3 });
  const rows = Math.max(1, Math.min(most, Math.ceil((shown + top - 0.2 + 0.25) / 0.46)));
  for (let r = 0; r < rows; r++) {
    const w = wide + r * 0.1, cut = w * (r % 2 ? 0.4 : 0.58), y = top - 0.2 - 0.46 * (r + 0.5);
    for (const [z, len] of [[-w / 2 + cut / 2, cut], [cut / 2, w - cut]]) put(at(cbox(0.54 + r * 0.06, 0.45, len - 0.02, 0.06), (rand() - 0.5) * 0.04, y, z), pick(PIER, rand), { shade: 0.18, seed: j * 9 + r * 3 + (z > 0 ? 1 : 2) });
  }
  const y = top - 0.2 - rows * 0.46, rest = h - rows * 0.46;
  if (rest > 0.05) put(at(slab(0.74, rest, wide + 0.24, 0.02), 0, y - rest / 2, 0), PIER[3], { shade: 0.3 });
}
// 다리 기둥 하나: 돌기둥(굵은 돌 두 켜와 갓돌) 또는 나무 기둥 두 개와 가새. lamp면 뒤쪽(-z)에 등 달린 기둥을 세운다
function pier(j, light, rand, solid, glow) {
  const wx = joint(j), f = railFrame(wx);
  const top = -0.54; // 들보 밑(레일 윗면에서)
  const down = f.y + 1.5; // 물속 -1.5까지
  const lamp = LAMPS[LINE].includes(j);
  const put = (geo, color, opts) => solid.push(lay(paint(geo, color, { jitter: 0.03, seed: j * 7 + 1, ...opts }), wx));
  if (lamp || j % 2 === 0) stonePier(put, j, { top, down, shown: f.y, most: LINE ? 10 : 3 }, light, rand);
  else {
    put(at(light ? box(0.22, 0.2, 1.9) : cbox(0.24, 0.2, 1.96, 0.04), 0, top - 0.1, 0), PAL.wood[1], { shade: 0.12 });
    const h = down + top - 0.2;
    for (const s of [1, -1]) put(at(new THREE.CylinderGeometry(0.095, 0.12, h, light ? 5 : 7, 1, true), 0, top - 0.2 - h / 2, s * 0.7, { rx: -s * 0.05 }), PAL.wood[(j + (s > 0 ? 1 : 3)) % 4], { shade: 0.34 });
    if (!light) {
      const reach = Math.max(0.5, f.y + top - 0.1), n = Math.max(1, Math.round(reach / 1.9)), tall = reach / n; // 물 위로 보이는 높이. 높은 다리는 가새를 여러 층으로 엮는다
      for (let k = 0; k < n; k++) {
        const y = top - 0.2 - tall * (k + 0.5), wide = 1.36 + k * tall * 0.1;
        for (const s of [1, -1]) put(at(box(0.07, Math.hypot(wide, tall), 0.09), s * 0.09, y, 0, { rx: s * Math.atan2(wide, tall) }), PAL.wood[2], { shade: 0.14 });
        if (k) put(at(box(0.14, 0.13, wide + 0.3), 0, y + tall / 2, 0), PAL.wood[1], { shade: 0.12 });
      }
    }
  }
  if (!lamp) return;
  // 등 달린 기둥: 갓돌 뒤로 받침을 내밀고 세운다. 등은 기차 반대쪽으로 매단다
  const z = -1.2;
  put(at(light ? box(0.34, 0.16, 0.6) : cbox(0.36, 0.17, 0.62, 0.04), 0, top - 0.1, z + 0.12), PIER[1], { shade: 0.1 });
  put(at(light ? new THREE.CylinderGeometry(0.05, 0.075, 3.44, 5, 1, true) : drum(0.05, 0.08, 3.44, { seg: 6, bevel: 0.03 }), 0, 1.15, z), PAL.wood[1], { shade: 0.2, jitter: 0.02 });
  put(at(light ? box(0.06, 0.06, 0.56) : cbox(0.065, 0.075, 0.58, 0.02), 0, 2.76, z - 0.2), PAL.wood[3], { shade: 0.08, jitter: 0 });
  if (!light) put(at(box(0.045, 0.34, 0.045), 0, 2.62, z - 0.12, { rx: 0.8 }), PAL.wood[3], { shade: 0.06, jitter: 0 });
  if (light) {
    put(at(new THREE.ConeGeometry(0.15, 0.12, 5), 0, 2.62, z - 0.4), '#4A4E57', { shade: 0.1, jitter: 0 });
    glow.push(lay(paint(at(box(0.16, 0.2, 0.16), 0, 2.45, z - 0.4), PAL.glow, { shade: 0.08, jitter: 0 }), wx));
  } else {
    const l = lantern(1);
    for (const g of l.solid) solid.push(lay(at(g, 0, 2.73, z - 0.4), wx));
    for (const g of l.glow) glow.push(lay(at(g, 0, 2.73, z - 0.4), wx));
  }
}

// 다리 한 칸(기둥 사이): 들보 둘, 침목 넷, 양옆 긴 널
function span(j, light, rand, out) {
  const mid = (joint(j) + joint(j + 1)) / 2;
  const rock = inRock(joint(j)) && inRock(joint(j + 1)); // 온전히 바위 속에 든 칸은 굴 바닥이 받친다
  for (const s of [1, -1]) {
    if (!rock) out.push(lay(paint(at(box(SPAN + 0.02, 0.28, 0.18), 0, -0.4, s * 0.62), PAL.wood[(j + (s > 0 ? 0 : 1)) % 3], { shade: 0.2, jitter: 0.02, seed: j * 3 + s + 2 }), mid));
    // 침목 끝에 얹은 긴 널: 색을 칸마다 바꾼다
    if (!rock) out.push(lay(paint(at(slab(SPAN - 0.04, 0.06, 0.2, 0.012), (rand() - 0.5) * 0.05, -0.075, s * 0.84), PAL.wood[(j * 2 + (s > 0 ? 2 : 0)) % 3], { shade: 0.06, jitter: 0.025, seed: j * 5 + s + 9 }), mid));
  }
  const n = light ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const wx = joint(j) + (SPAN * (i + 0.5)) / n;
    const len = rock ? 1.7 : 1.94 + (rand() - 0.5) * 0.2;
    out.push(lay(paint(at(slab(0.25 + rand() * 0.05, 0.14, len, 0.022), 0, -0.175, rock ? 0 : (rand() - 0.5) * 0.05, { ry: (rand() - 0.5) * 0.04 }), pick(TIE, rand), { shade: 0.1, jitter: 0.03, seed: j * 11 + i }), wx));
  }
}

// 배가 지나가는 칸의 옆 들보: 활처럼 휜 나무를 세우고 바닥 들보와 살로 잇는다. 기차가 지나는 폭 밖에 선다
function gate([a, b], light, out) {
  const [x0, x1] = [joint(a), joint(b)], len = x1 - x0, high = 0.5 + len * 0.13, n = Math.round(len / (light ? 2.05 : 1.54));
  for (const s of [1, -1]) {
    const on = (t, y) => { const f = railFrame(lerp(x0, x1, t)); return V3(f.x + f.nx * s * 1.2, f.y + y, f.z + f.nz * s * 1.2); };
    const bow = (t) => -0.2 + high * 4 * t * (1 - t);
    for (let i = 0; i < n; i++) {
      const [t0, t1] = [i / n, (i + 1) / n];
      out.push(bar(on(t0, bow(t0)), on(t1, bow(t1)), 0.24, PAL.wood[1], 0.18), bar(on(t0, -0.4), on(t1, -0.4), 0.32, PAL.wood[3], 0.16));
      if (i) out.push(bar(on(t0, -0.4), on(t0, bow(t0)), 0.13, PAL.wood[2], 0.12));
      if (!light && i && i < n - 1) out.push(i < n / 2 ? bar(on(t0, -0.3), on(t1, bow(t1)), 0.08, PAL.wood[0], 0.08) : bar(on(t1, -0.3), on(t0, bow(t0)), 0.08, PAL.wood[0], 0.08));
    }
  }
}

// 다리 머리: 섬 끝에서 다리를 받치는 돌벽(땅이 내려가는 만큼 돌을 쌓는다)과 자갈 둑 옆의 돌
function abutment(id, light, rand, out) {
  const side = SIDE[id], [cx, cz] = CENTER[id];
  const step = light ? 0.92 : 0.64;
  const n = Math.round(3.6 / step);
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const wx = -side * (SHORE + 0.02 + step * (i + 0.5));
    const f = railFrame(wx), d = s * 1.12;
    const ground = heightAt(id, f.x + f.nx * d - cx, f.z + f.nz * d - cz);
    const top = f.y - 0.12 - i * 0.012;
    const h = top - ground;
    if (h < 0.17) continue;
    const rows = light ? 1 : Math.max(1, Math.ceil((h + 0.08) / 0.36));
    const rh = (h + 0.12) / rows;
    for (let r = 0; r < rows; r++) {
      const shift = r % 2 ? step * 0.3 : 0;
      const w = step * (0.96 + rand() * 0.06);
      const geo = light ? slab(w, rh, 0.34, 0.03) : cbox(w - 0.02, rh - 0.015, 0.36 + rand() * 0.05, 0.05);
      out.push(lay(paint(at(geo, shift * side, -0.12 - rh * (r + 0.5) - (f.y - 0.12 - top), d + s * r * 0.035), pick(PIER, rand), { shade: 0.18, jitter: 0.03, seed: i * 5 + r + 3 }), wx));
    }
  }
  // 바다를 보는 앞벽: 들보 밑을 받친다
  const wx = -side * (SHORE + 0.16);
  const f = railFrame(wx);
  const ground = Math.min(...[-0.9, 0, 0.9].map((d) => heightAt(id, f.x + f.nx * d - cx, f.z + f.nz * d - cz)));
  const h = f.y - 0.24 - ground + 0.25;
  const rows = light ? 1 : Math.max(1, Math.round(h / 0.4));
  for (let r = 0; r < rows; r++) for (const [z, len] of light ? [[0, 2.3]] : r % 2 ? [[-0.78, 0.74], [0.02, 0.84], [0.8, 0.7]] : [[-0.58, 1.12], [0.58, 1.14]]) {
    const geo = light ? slab(0.36, h, len, 0.03) : cbox(0.4 + rand() * 0.05, h / rows - 0.015, len - 0.02, 0.05);
    out.push(lay(paint(at(geo, 0, -0.24 - (h / rows) * (r + 0.5), z), pick(PIER, rand), { shade: 0.18, jitter: 0.03, seed: r * 4 + 11 + Math.round(z * 3) }), wx));
  }
}

// 철길 끝 막음대: 나무 기둥 둘, 빨강·하양 들보, 뒤로 버틴 나무. 기차 쪽 면이 막음대 자리보다 10cm 넘게 나오지 않는다
function bufferStop(wx, light) {
  const turn = wx < 0 ? 0 : Math.PI; // 철길 안쪽을 +x로
  const out = [];
  const put = (geo, color, opts) => out.push(lay(paint(geo, color, { shade: 0.14, jitter: 0.02, ...opts }), wx, turn));
  for (const s of [1, -1]) {
    put(at(light ? box(0.18, 1.1, 0.2) : cbox(0.19, 1.12, 0.22, 0.04), -0.14, 0.3, s * 0.5), PAL.wood[1], { shade: 0.2 });
    put(at(box(0.11, 0.84, 0.13), -0.3, 0.2, s * 0.5, { rz: -0.3 }), PAL.wood[3]);
    if (!light) put(at(lathe([[0.075, 0], [0.13, 0.02], [0.13, 0.06], [0.001, 0.08]], 8), 0.02, 0.6, s * 0.5, { rz: -Math.PI / 2 }), TYRE, { shade: 0.1, jitter: 0 });
  }
  const n = light ? 3 : 5, w = 1.7;
  for (let i = 0; i < n; i++) put(at(light ? box(0.13, 0.3, w / n) : cbox(0.14, 0.3, w / n - 0.005, 0.03), -0.03, 0.6, -w / 2 + (w * (i + 0.5)) / n), i % 2 ? PAL.cloth.white : PAL.cloth.red, { shade: 0.1, jitter: 0.01, seed: i + 1 });
  return out;
}

// 부러진 다리(지진 때): 섬 쪽 두 칸이 내려앉아 물에 잠기고, 양쪽 끝에 막음 표지가 선다.
// 섬 쪽 이음매(다리 머리)에서 바다 쪽으로 u미터 간 곳을 기준으로 놓는다
function brokenParts(id, light) {
  const side = SIDE[id], rand = rngOf(side > 0 ? 401 : 733);
  const out = [];
  const X = (u) => -side * (SHORE - u);
  const turn = side > 0 ? 0 : Math.PI; // 바다 쪽을 +x로
  const put = (geo, u, y, z, opts, color, look = {}) => out.push(lay(paint(at(geo, 0, y, z, opts), color, { shade: 0.14, jitter: 0.03, seed: Math.round(u * 13 + z * 7 + 40), ...look }), X(u), turn));
  // 내려앉은 다리 토막: 앞뒤로 기울고 옆으로도 틀어진 채 레일, 침목, 들보가 함께 붙어 있다
  const chunk = (len, n, place) => {
    const list = [];
    list.push(fixWinding(railPair((t) => [lerp(-len / 2, len / 2, t), t > 0.8 ? (t - 0.8) * 1.1 : 0, 0, (t - 0.5) * 0.05, 1], light ? 3 : 6, true)));
    for (const s of [1, -1]) list.push(paint(at(box(len * (0.84 + rand() * 0.1), 0.28, 0.18), -len * 0.05, -0.4, s * 0.62), PAL.wood[(s > 0 ? 0 : 1)], { shade: 0.2, jitter: 0.02, seed: s + 4 }));
    for (let i = 0; i < n; i++) {
      if (i === (place.rz < 0 ? n - 1 : 0)) continue; // 땅과 물에 잠기는 낮은 끝의 침목은 떨어져 나갔다
      list.push(paint(at(box(0.27, 0.14, 1.86 + rand() * 0.2), -len / 2 + (len * (i + 0.5)) / n, -0.175, (rand() - 0.5) * 0.14, { ry: (rand() - 0.5) * 0.24 }), pick(TIE, rand), { shade: 0.1, jitter: 0.03, seed: i + 60 }));
    }
    for (const g of list) out.push(lay(at(g, 0, place.y, place.z, { rz: place.rz, rx: place.rx, ry: place.ry }), X(place.u), turn));
  };
  chunk(2.5, light ? 3 : 4, { u: 1.36, y: -0.62, z: 0.06, rz: -0.5, rx: 0.1, ry: -0.05 });
  chunk(2.3, light ? 3 : 4, { u: 4.66, y: -0.78, z: -0.1, rz: 0.58, rx: -0.16, ry: 0.08 });
  // 가운데 기둥: 하나는 비스듬히 넘어가고 하나는 부러져 뾰족한 밑동만 남았다
  put(new THREE.CylinderGeometry(0.095, 0.12, 2.5, light ? 5 : 7, 1, false), 2.75, -1.35, 0.95, { rx: 0.42, rz: 0.25 }, PAL.wood[1], { shade: 0.34 });
  put(new THREE.CylinderGeometry(0.11, 0.13, 1.5, light ? 5 : 7, 1, true), 3.2, -1.75, -0.72, { rz: -0.1 }, PAL.wood[3], { shade: 0.3 });
  put(new THREE.ConeGeometry(0.115, 0.26, light ? 5 : 7, 1, true), 3.31, -0.9, -0.72, { rz: -0.45 }, PAL.wood[2], { shade: 0.1 });
  // 물 위와 물가에 흩어진 침목과 널
  const bits = [[2.4, 1.7, 0.7], [3.3, -1.6, -0.5], [3.7, 1.25, 1.9], [2.0, -1.9, 1.2]];
  bits.slice(0, light ? 2 : 4).forEach(([u, z, ry], i) => {
    // 물에 떠 있거나, 땅이 물 위로 나온 곳이면 땅에 놓인다
    const wx = X(u), f = railFrame(wx), wz = z * (side > 0 ? 1 : -1), [cx, cz] = CENTER[id];
    const y = Math.max(0.05, heightAt(id, f.x + f.nx * wz - cx, f.z + f.nz * wz - cz) + 0.07) - f.y;
    put(box(0.26, 0.13, 1.5 - i * 0.14), u, y, z, { ry, rx: 0.05 * (i % 2 ? 1 : -1), rz: 0.08 }, TIE[i % 4]);
  });
  // 부러져 삐죽 나온 들보 끝(양쪽)
  for (const s of [1, -1]) {
    put(new THREE.ConeGeometry(0.13, 0.5, 4, 1, true), 0.16, -0.42, s * 0.62, { rz: -Math.PI / 2 - 0.1 }, PAL.wood[2], { shade: 0.1 });
    put(new THREE.ConeGeometry(0.13, 0.56, 4, 1, true), SPAN * 2 - 0.2, -0.42, s * 0.62, { rz: Math.PI / 2 + 0.12 }, PAL.wood[2], { shade: 0.1 });
  }
  // 막음 표지: 섬 쪽(다리 머리 앞)과 바다 쪽
  for (const [u, face] of [[-1.25, -1], [SPAN * 2 + 0.75, 1]]) for (const g of barrier(light)) out.push(lay(at(g, 0, -0.12, 0, { ry: (face * Math.PI) / 2 }), X(u), turn));
  return out;
}

// 지금 줄의 철길 조각 한 벌. main: 레일·다리·섬 안의 자갈과 침목, glow: 등불, 두 끝 지역의 이름: 지진 때 부러지는 섬 쪽 두 칸(6.1m)의 성한 모양, bad+이름: 부러진 모양
function trackParts(light) {
  const rand = rngOf(97 + LINE);
  const [W, E] = RAIL_LINKS[LINE]; // 왼쪽 끝, 오른쪽 끝
  const out = { main: [], glow: [], [W]: [], [E]: [], [`bad${W}`]: brokenParts(W, light), [`bad${E}`]: brokenParts(E, light) };
  const gap = SHORE - SPAN * 2;
  // 레일
  const step = light ? 2.2 : 1.05;
  out.main.push(railsAlong(RAIL_ENDS[0], -SHORE, 6.4), railsAlong(-gap, gap, step), railsAlong(SHORE, RAIL_ENDS[1], 6.4));
  out[W].push(railsAlong(-SHORE, -gap, step * 1.5));
  out[E].push(railsAlong(gap, SHORE, step * 1.5));
  // 다리
  for (let j = 0; j < SPANS; j++) span(j, light, rand, j < 2 ? out[W] : j >= SPANS - 2 ? out[E] : out.main);
  const open = (j) => inRock(joint(j)) || GATES[LINE].some(([a, b]) => j > a && j < b);
  for (let j = 1; j < SPANS; j++) if (!open(j)) pier(j, light, rand, j === 1 ? out[W] : j === SPANS - 1 ? out[E] : out.main, out.glow);
  for (const g of GATES[LINE]) gate(g, light, out.main);
  // 섬 안: 자갈 바닥, 침목, 다리 머리, 막음대
  for (const id of RAIL_LINKS[LINE]) {
    const side = SIDE[id];
    out.main.push(ballast(id, light, rand));
    abutment(id, light, rand, out.main);
    const len = RAIL_ENDS[1] - SHORE, n = light ? 11 : 16;
    for (let i = 0; i < n; i++) {
      const wx = -side * (SHORE + (len * (i + 0.5)) / n);
      out.main.push(lay(paint(at(slab(0.26 + rand() * 0.04, 0.15, 1.72 + rand() * 0.12, 0.022), 0, -0.18, 0, { ry: (rand() - 0.5) * 0.04 }), pick(TIE, rand), { shade: 0.1, jitter: 0.03, seed: i + 200 }), wx));
    }
    out.main.push(...bufferStop(RAIL_ENDS[side > 0 ? 0 : 1], light));
    // 다리 머리의 등(이음매 0과 29)
    headLamp(-side * SHORE, light, out.main, out.glow);
    if (light) continue;
    // 자갈 둑 가장자리에 흩어진 굵은 자갈
    const [cx, cz] = CENTER[id];
    for (let i = 0; i < 15; i++) {
      const wx = -side * (SHORE + 0.6 + rand() * (len - 0.8)), f = railFrame(wx);
      const d = (rand() < 0.5 ? -1 : 1) * (1.12 + rand() * 0.42), r = 0.05 + rand() * 0.06;
      const x = f.x + f.nx * d, z = f.z + f.nz * d;
      out.main.push(paint(at(new THREE.IcosahedronGeometry(r, 0), x, Math.max(heightAt(id, x - cx, z - cz), Math.abs(d) < 1.2 ? f.y - 0.3 : -9) + r * 0.3, z, { ry: rand() * 3, s: [1, 0.7, 1] }), pick(GRAVEL, rand), { shade: 0.24, jitter: 0.03, seed: i + 1 }));
    }
  }
  return out;
}
// 양 끝 막음대에서 막음대까지 두 섬을 잇는 철길(세계 좌표. group을 그대로 장면에 넣는다). line: 몇째 줄인가(geo.mjs의 RAIL_LINKS)
// quality: 'high'(두 모양을 다 갖고 화면에 맞춰 갈아 끼운다) | 'light'(가벼운 모양만)
export function buildTrack({ quality = 'high', line = 0 } = {}) {
  return buildLink('rail-track', RAIL_LINKS[line], (light) => onLine(line, () => trackParts(light)), quality);
}
// 두 지역을 잇는 길 한 벌(철길, 다리). parts(light) → { main, glow, [지역]: 성한 끝 칸, bad[지역]: 부러진 끝 칸 }
export function buildLink(name, ends, make, quality = 'high') {
  const lightOnly = quality === 'light';
  const made = {}; // 도형은 처음 만들 때 한 번만 짓는다(그 뒤에는 finish가 이름으로 간직한 것을 쓴다)
  const parts = (light) => (made[light] ??= make(light));
  const piece = (part) => {
    const one = finish(
      `${name}:${ends.join('')}:${part}:${lightOnly ? 'light' : 'high'}`,
      () => {
        const bag = new Bag();
        bag.add(lightOnly ? 'solid' : 'lite', parts(true)[part]);
        if (!lightOnly) bag.add('hi', parts(false)[part]);
        if (part === 'main') bag.add('glow', parts(lightOnly).glow);
        return bag;
      },
      { swap: !lightOnly },
    );
    one.name = `${name}-${part}`;
    return one;
  };
  const main = piece('main');
  const whole = {}, broken = {};
  const group = new THREE.Group();
  group.name = name;
  group.add(main);
  for (const id of ends) {
    group.add((whole[id] = piece(id)), (broken[id] = piece(`bad${id}`)));
    broken[id].visible = false;
  }
  Object.assign(group.userData, { name, anchor: 4, broken: null });
  return {
    group,
    // 지진: 두 끝 지역의 이름을 주면 그 섬 쪽 다리가 부러진 모습, null이면 성한 모습. 모습이 바뀌었으면 true
    setBroken(id = null) {
      const next = broken[id] ? id : null;
      if (next === group.userData.broken) return false;
      group.userData.broken = next;
      for (const k of ends) {
        whole[k].visible = next !== k;
        broken[k].visible = next === k;
      }
      return true;
    },
    // 도형은 다시 지을 때 또 쓰므로 지우지 않고 장면에서만 뺀다
    dispose() {
      group.removeFromParent();
    },
  };
}
// 다리 머리 등: 돌벽 뒤쪽 귀퉁이에 세운다
function headLamp(wx, light, solid, glow) {
  const z = -1.24;
  const put = (geo, color, opts) => solid.push(lay(paint(geo, color, { shade: 0.16, jitter: 0.02, ...opts }), wx));
  put(at(light ? box(0.4, 0.5, 0.4) : cbox(0.42, 0.52, 0.42, 0.06), 0, -0.16, z), PIER[2]);
  put(at(light ? new THREE.CylinderGeometry(0.05, 0.07, 2.7, 5, 1, true) : drum(0.05, 0.075, 2.7, { seg: 6, bevel: 0.03 }), 0, 1.42, z), PAL.wood[1], { shade: 0.2 });
  put(at(light ? box(0.06, 0.06, 0.56) : cbox(0.065, 0.075, 0.58, 0.02), 0, 2.76, z - 0.2), PAL.wood[3], { shade: 0.08, jitter: 0 });
  if (light) {
    put(at(new THREE.ConeGeometry(0.15, 0.12, 5), 0, 2.62, z - 0.4), '#4A4E57', { shade: 0.1, jitter: 0 });
    glow.push(lay(paint(at(box(0.16, 0.2, 0.16), 0, 2.45, z - 0.4), PAL.glow, { shade: 0.08, jitter: 0 }), wx));
    return;
  }
  const l = lantern(1);
  for (const g of l.solid) solid.push(lay(at(g, 0, 2.73, z - 0.4), wx));
  for (const g of l.glow) glow.push(lay(at(g, 0, 2.73, z - 0.4), wx));
}

// 바다 볼거리(sights.mjs)가 함께 쓰는 도구: 철길 좌표에 맞춰 놓기, 밑면 없는 널, 자갈과 돌의 빛깔
export { railFrame, lay, slab, barrier, stonePier, GRAVEL, PIER };
