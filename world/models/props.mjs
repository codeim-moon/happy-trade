// 소품 스무 가지와 작은 효과 모형 일곱 가지.
// buildProp(이름, { island, text, icon }) / buildEffect(이름). 바닥 가운데가 원점, 앞이 +z.
import { THREE, PAL, MAT, orb, drum, torus, lathe, at, paint, rngOf, pick, merge } from '../kit.mjs';
import { cbox, sheet, gable, Bag, finish, plank, post, rope, rod, lantern, TAU, nailHeads, produce, tiledRoof, wallBox, decal, poly, grassClump, mossTuft, basket, roofTile } from './parts.mjs';
import { itemBag, crateParts } from './items.mjs';
import { bar, barrelParts, barrelFine, flowerBox } from './buildings.mjs';

const W = PAL.wood;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const p = (geo, color, shade = 0.14, seed = 1) => paint(geo, color, { shade, jitter: 0.02, seed });
const flat = (geo, color) => paint(geo, color, { shade: 0, jitter: 0 });
const moved = (list, x, y, z, opts) => list.map((g) => at(g, x, y, z, opts));
const lerp = (a, b, t) => a + (b - a) * t;
const CLOTH = ['#D9534A', '#F6C445', '#8CC7E8', '#8FD3C1', '#F2A7BD', '#9A6BC2'];
const CANVAS = '#EFE3C4';
const IRON = '#4A4E57';
const BUBBLE_RIM = '#5B7896'; // 말풍선 테두리(뒤에 대는 한 겹 큰 판의 색)

// 세모 깃발이 달린 줄. 줄은 가운데서 sag/2만큼 처지고, 깃발 위 끝이 그 줄을 따라간다.
function bunting(bag, a, b, n = 9, sag = 0.3) {
  bag.add('solid', rope(a, b, { sag: sag / 2, r: 0.02, seg: 8 }));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const flag = sheet(1, 1, (u, v) => [lerp(-0.17, 0.17, u) * (1 - v), -v * 0.36, 0], { both: true });
    const dir = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
    bag.add('solid', p(at(flag, lerp(a.x, b.x, t), lerp(a.y, b.y, t) - (sag / 2) * 4 * t * (1 - t) + 0.01, lerp(a.z, b.z, t), { ry: dir }), CLOTH[i % 6], 0.06));
  }
}
// 불꽃(위로 뾰족한 물방울)
const flame = (r, h, color) => paint(lathe([[0.001, 0], [r * 0.8, h * 0.1], [r, h * 0.3], [r * 0.62, h * 0.62], [0.001, h]], 7), color, { shade: 0.3, jitter: 0 });
// 수레바퀴(z축을 보고 선 바퀴)
function wheel(r, t = 0.09) {
  const out = [p(at(torus(r, t * 0.55, 12, 5), 0, 0, 0), W[3], 0.06)];
  for (let i = 0; i < 3; i++) out.push(flat(at(new THREE.BoxGeometry(r * 2 - 0.04, 0.05, 0.05), 0, 0, 0, { rz: (i / 3) * Math.PI }), W[2]));
  out.push(p(at(drum(0.09, 0.09, t + 0.06, { seg: 7, bevel: 0.02 }), 0, 0, 0, { rx: Math.PI / 2 }), W[1], 0.04));
  return out;
}
const stones = (bag, n, r, rand, { size = 0.2, y = 0, cx = 0, cz = 0 } = {}) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand() * 0.2, s = size * (0.8 + rand() * 0.5);
    bag.add('solid', p(at(cbox(s * 1.3, s, s, s * 0.3), cx + Math.cos(a) * r, y + s * 0.42, cz + Math.sin(a) * r, { ry: -a + rand() * 0.5, rz: (rand() - 0.5) * 0.3 }), pick(PAL.stone, rand), 0.14, i + 1));
  }
};

// ── 고화질 잔 조각 도구(소품) ───────────────────────────────────────────
const ROPE = '#C9A36B';
const darker = (c, k = 0.8) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1), QS = new THREE.Quaternion();
// 값싼 각목(세모 12개): 두 점을 잇는 네모 막대
function stick(a, b, t = 0.05, color = W[3], shade = 0.08) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length(), g = new THREE.BoxGeometry(t, len, t);
  g.applyQuaternion(QS.setFromUnitVectors(UP, dir.normalize()));
  return p(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), color, shade);
}
// 위(+y)로 선 조각을 a에서 b로 눕혀 놓는다(가운데가 두 점의 한가운데)
const along = (geo, a, b) => geo.applyQuaternion(QS.setFromUnitVectors(UP, new THREE.Vector3().subVectors(b, a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
// 앞(+z)을 보는 조각을 dir 쪽을 보게 돌려 pos에 놓는다(통나무 끝의 나이테처럼 비스듬한 면에 붙이는 조각)
const facing = (geo, pos, dir) => geo.applyQuaternion(QS.setFromUnitVectors(FRONT, dir.clone().normalize())).translate(pos.x, pos.y, pos.z);
// 다른 묶음의 조각을 고화질 전용으로 옮겨 붙인다(단단한 조각 → fine, 불빛 → fineGlow)
function placeFine(bag, other, x, y, z, opts) {
  for (const g of [...other.solid, ...other.shiny, ...other.fine]) bag.fine.push(at(g, x, y, z, opts));
  for (const g of [...other.glow, ...other.fineGlow]) bag.fineGlow.push(at(g, x, y, z, opts));
}
// 작은 새: 몸, 머리, 부리, 꼬리, 눈. 발 밑이 원점이고 +x를 본다.
const bird = (color = '#6C7A8C', beak = '#E3A23A') => [
  p(at(orb(0.07, 6, 4), 0, 0.085, 0, { s: [1.35, 1, 0.95], rz: 0.25 }), color, 0.22),
  p(at(orb(0.05, 5, 3), 0.085, 0.16, 0), color, 0.14),
  flat(at(new THREE.ConeGeometry(0.016, 0.055, 3), 0.15, 0.155, 0, { rz: -Math.PI / 2 }), beak),
  poly([[-0.06, 0.11, 0], [-0.17, 0.1, 0.04], [-0.17, 0.06, -0.04]], darker(color, 0.75), { both: true, toward: [0, 1, 0] }),
  ...[1, -1].map((s) => flat(at(new THREE.CircleGeometry(0.011, 4), 0.105, 0.172, s * 0.047, { ry: s > 0 ? 0.4 : Math.PI - 0.4 }), '#22262E')),
];
// 꽃 한 송이(줄기와 꽃). 바닥이 원점.
const bloom = (color, h = 0.24, seed = 1) => [flat(new THREE.BoxGeometry(0.012, h, 0.012).translate(0, h / 2, 0), PAL.leaf[1]), p(at(orb(0.04, 5, 3), 0, h + 0.02, 0), color, 0.1, seed)];

const PROPS = {
  // 가판대: 줄무늬 차양 아래 물건을 놓은 판매대
  stall({ island = 'A', icon = null }) {
    const bag = new Bag(), w = 2.6, d = 1.5, tint = PAL.roof[island]?.[0] ?? PAL.roof.A[0];
    for (const sx of [1, -1]) {
      bag.add('solid', post(0.075, 2.7, { color: W[1], seg: 7 }).translate(sx * (w / 2 - 0.08), 1.35, -d / 2 + 0.08));
      bag.add('solid', post(0.075, 2.25, { color: W[1], seg: 7 }).translate(sx * (w / 2 - 0.08), 1.125, d / 2 - 0.08));
    }
    bag.add('solid', p(at(cbox(w + 0.2, 0.12, d * 0.72, 0.04), 0, 0.98, 0.12), W[2], 0.08));
    for (let i = 0; i < 5; i++) bag.add('solid', plank(w / 5 - 0.02, 0.86, 0.07, i).translate(-w / 2 + (w * (i + 0.5)) / 5, 0.47, d / 2 - 0.12));
    for (const sx of [1, -1]) bag.add('solid', bar(V3(sx * (w / 2 - 0.08), 0.5, -d / 2 + 0.1), V3(sx * (w / 2 - 0.08), 0.5, d / 2 - 0.1), 0.07, W[3], 0.12));
    const n = 6, aw = w + 0.5, sw = aw / n;
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? '#FBF7EF' : tint, x0 = -aw / 2 + i * sw;
      bag.add('solid', p(sheet(1, 3, (u, v) => [x0 + u * sw, lerp(2.72, 2.22, v) + Math.sin(v * Math.PI) * 0.07, lerp(-d / 2 - 0.15, d / 2 + 0.4, v)], { both: true }), color, 0.1, i));
      bag.add('solid', p(sheet(2, 1, (u, v) => [x0 + u * sw, 2.22 - v * (0.15 + 0.1 * Math.sin(u * Math.PI)), d / 2 + 0.4 + v * 0.02], { both: true }), color, 0.06, i));
    }
    const what = icon ?? 'farmer';
    bag.place(itemBag(what), -0.7, 1.04, 0.15, { ry: 0.2, s: 1.15 });
    bag.place(itemBag(what), 0.15, 1.04, 0.1, { ry: -0.3, s: 1.15 });
    // 상자 속 당근과 사과
    bag.add('solid', moved(crateParts(0.5, 0.3, 0.4, { seed: 1 }), 0.85, 1.04, 0.1, { ry: 0.2 }));
    bag.add('solid', moved(produce('carrot', 0.43, 0.33, { seed: 3 }), 0.85, 1.3, 0.1, { ry: 0.2 }));
    bag.add('solid', moved(crateParts(0.6, 0.4, 0.5, { seed: 2 }), -w / 2 - 0.45, 0, 0.3, { ry: 0.4 }));
    bag.add('solid', moved(produce('apple', 0.53, 0.43, { seed: 4 }), -w / 2 - 0.45, 0.36, 0.3, { ry: 0.4 }));
    // 판매대 앞에 늘어뜨린 천: 위에 조금 얹히고 앞으로 접혀 내려온다
    bag.add('solid', p(sheet(6, 4, (u, v) => {
      const x = lerp(-1.05, 0.38, u), wave = Math.sin(u * Math.PI * 5) * 0.015;
      if (v <= 0.25) return [x, 1.046, lerp(0.5, 0.69, v / 0.25)];
      return [x, 1.046 - (v - 0.25) * 0.42, 0.69 + 0.012 + wave * ((v - 0.25) / 0.75)];
    }, { both: true }), PAL.cloth.yellow, 0.12));
    // 기둥에 건 작은 칠판(값표)
    // (기둥 앞면 z = d/2 - 0.005 에 뒷면이 닿는다)
    bag.add('solid', p(at(cbox(0.34, 0.24, 0.03, 0.012), w / 2 - 0.08, 1.62, d / 2 + 0.012), W[2], 0.06));
    bag.add('solid', flat(at(new THREE.PlaneGeometry(0.26, 0.16), w / 2 - 0.08, 1.62, d / 2 + 0.029), PAL.ink));
    bag.add('solid', flat(at(new THREE.BoxGeometry(0.16, 0.025, 0.004), w / 2 - 0.08, 1.63, d / 2 + 0.032), PAL.cloth.white));
    // 고화질 잔 조각: 차양을 받치는 들보와 서까래, 매단 등불과 양파 타래, 앞 널의 못과 굽도리 널, 천의 줄무늬,
    // 저울, 값표, 칠판 글씨와 끈, 옆에 둔 배추 바구니, 발치의 풀
    const px = w / 2 - 0.08, fz = d / 2 - 0.08;
    bag.add('fine', stick(V3(-px, 2.17, fz), V3(px, 2.17, fz), 0.07));
    for (const sx of [1, -1]) bag.add('fine', stick(V3(sx * px, 2.63, -fz), V3(sx * px, 2.3, fz + 0.1), 0.06));
    placeFine(bag, lantern(0.8), 0.78, 2.13, fz);
    bag.add('fine', stick(V3(-0.8, 2.14, fz), V3(-0.8, 1.7, fz), 0.016, ROPE, 0));
    [[0, 1.98, 0.05], [0.05, 1.87, -0.03], [-0.04, 1.77, 0.04], [0.03, 1.67, 0]].forEach(([dx, y, dz], i) => bag.add('fine', p(at(orb(0.055, 5, 3), -0.8 + dx, y, fz + dz), i % 2 ? '#E9D9A6' : '#B5533C', 0.2, i)));
    const pz = d / 2 - 0.12 + 0.035;
    bag.add('fine', nailHeads([0, 1, 2, 3, 4].flatMap((i) => [0.8, 0.2].map((y) => [-w / 2 + (w * (i + 0.5)) / 5, y, pz + 0.004])), { r: 0.02 }));
    bag.add('fine', p(at(wallBox(w - 0.12, 0.07, 0.02), 0, 0.075, pz + 0.01), W[3], 0.04));
    const stripe = (y0, y1, color) => p(sheet(6, 1, (u, vv) => {
      const y = lerp(y0, y1, vv);
      return [lerp(-1.05, 0.38, u), y, 0.708 + Math.sin(u * Math.PI * 5) * 0.015 * ((1.046 - y) / 0.315)];
    }), color, 0.03);
    bag.add('fine', stripe(0.84, 0.8, PAL.roof[island]?.[3] ?? PAL.roof.A[3]), stripe(0.775, 0.76, PAL.roof[island]?.[3] ?? PAL.roof.A[3]));
    // 저울: 받침, 기둥, 가로대, 줄에 매단 접시 둘(한쪽엔 사과)
    const bx = 0.48, bz = 0.42;
    bag.add('fine', p(at(new THREE.BoxGeometry(0.22, 0.04, 0.12), bx, 1.06, bz), W[3], 0.06), flat(at(new THREE.BoxGeometry(0.03, 0.26, 0.03), bx, 1.2, bz), IRON), flat(at(new THREE.BoxGeometry(0.34, 0.022, 0.022), bx, 1.32, bz, { rz: 0.12 }), IRON));
    for (const s of [1, -1]) {
      const yy = 1.32 + s * 0.02;
      bag.add('fine', flat(at(new THREE.BoxGeometry(0.008, 0.12, 0.008), bx + s * 0.16, yy - 0.06, bz), ROPE), p(at(lathe([[0.001, 0], [0.065, 0.012], [0.075, 0.035]], 6), bx + s * 0.16, yy - 0.155, bz), '#B9C4CC', 0.1));
    }
    bag.add('fine', p(at(orb(0.042, 5, 3), bx - 0.16, 1.32 - 0.02 - 0.155 + 0.05, bz), PAL.cloth.red, 0.16));
    for (const x of [-0.9, 0.0]) bag.add('fine', flat(at(new THREE.BoxGeometry(0.012, 0.2, 0.012), x, 1.14, 0.38), W[1]), at(decal(0.13, 0.09, '#FBF7EF'), x, 1.27, 0.388), at(decal(0.08, 0.016, '#D9534A'), x, 1.275, 0.39));
    bag.add('fine', at(decal(0.1, 0.02, PAL.cloth.yellow), px - 0.03, 1.585, d / 2 + 0.036), flat(at(new THREE.CircleGeometry(0.016, 5), px, 1.79, d / 2 + 0.001), IRON));
    for (const s of [1, -1]) bag.add('fine', at(decal(0.16, 0.01, ROPE), px + s * 0.075, 1.765, d / 2 + 0.001, { rz: -s * 0.33 }));
    bag.add('fine', moved(basket(0.26, 0.22, { seg: 7 }), 1.62, 0, 0.3));
    [[0, 0.24, 0.02, 0.15], [-0.11, 0.2, -0.1, 0.11], [0.12, 0.2, 0.1, 0.11]].forEach(([dx, y, dz, r], i) => bag.add('fine', p(at(orb(r, 6, 4), 1.62 + dx, y, 0.3 + dz, { s: [1, 0.85, 1] }), PAL.leaf[(i + 2) % 3], 0.24, i)));
    bag.add('fine', moved(grassClump(2), px + 0.14, 0, fz + 0.1), moved(grassClump(5, 0.24), -px - 0.12, 0, -fz));
    return { bag, data: { anchor: 3.1, size: [3.2, 2.2] } };
  },
  // 길잡이 팻말: text가 'dock'이면 배 그림
  sign({ text = '' }) {
    const bag = new Bag();
    bag.add('solid', post(0.085, 2.0, { color: W[1], seg: 7 }).translate(0, 1.0, 0));
    bag.add('solid', p(at(cbox(1.15, 0.52, 0.09, 0.04), 0.12, 1.55, 0.06), W[2], 0.1));
    bag.add('solid', p(at(gable(0.52, 0.3, 0.09), 0.695, 1.55, 0.06, { rz: -Math.PI / 2 }), W[2], 0.06));
    for (const x of [-0.3, 0.5]) bag.add('solid', flat(at(orb(0.03, 5, 3), x, 1.72, 0.11), IRON));
    if (text === 'dock') {
      const hull = new THREE.CylinderGeometry(0.2, 0.2, 0.03, 8, 1, false, Math.PI / 2, Math.PI);
      hull.rotateX(Math.PI / 2);
      bag.add('solid', flat(at(hull, 0.1, 1.52, 0.115, { s: [1, 0.55, 1] }), '#33466B'));
      bag.add('solid', flat(at(gable(0.26, 0.26, 0.02), 0.12, 1.54, 0.115), '#FBF7EF'));
    } else for (let i = 0; i < 3; i++) bag.add('solid', flat(at(new THREE.BoxGeometry(0.7 - i * 0.18, 0.045, 0.02), 0.05 - i * 0.09, 1.66 - i * 0.11, 0.115), '#6F4526'));
    stones(bag, 4, 0.16, rngOf(4), { size: 0.16 });
    // 고화질 잔 조각: 기둥 머리, 판 위아래 테, 판을 받치는 까치발, 기둥에 감은 줄, 발치의 풀과 꽃
    bag.add('fine', p(at(new THREE.ConeGeometry(0.11, 0.12, 4), 0, 2.05, 0, { ry: Math.PI / 4 }), W[3], 0.1));
    for (const s of [1, -1]) bag.add('fine', p(at(wallBox(1.15, 0.045, 0.02), 0.12, 1.55 + s * 0.235, 0.114), W[3], 0.04));
    bag.add('fine', bar(V3(0.02, 1.1, 0.04), V3(0.42, 1.3, 0.04), 0.05, W[3], 0.05), flat(at(torus(0.095, 0.02, 7, 3), 0, 1.18, 0, { rx: Math.PI / 2 }), '#C9A36B'));
    if (text === 'dock') for (const [x, y] of [[0.04, 1.4], [0.2, 1.365]]) bag.add('fine', at(decal(0.3, 0.02, '#8CC7E8'), x, y, 0.117));
    bag.add('fine', moved(grassClump(3), 0.24, 0, 0.12), moved(grassClump(4, 0.24), -0.2, 0, -0.1));
    bag.add('fine', at(decal(0.014, 0.2, PAL.leaf[1]), -0.24, 0.1, 0.16), flat(at(orb(0.04, 5, 3), -0.24, 0.22, 0.16), '#F2A7BD'));
    return { bag, data: { anchor: 2.3, size: [1.3, 0.4] } };
  },
  // 알림판: 종이가 붙은 나무판과 등불
  board() {
    const bag = new Bag();
    for (const sx of [1, -1]) {
      bag.add('solid', p(at(cbox(0.42, 0.34, 0.42, 0.07), sx * 0.95, 0.17, 0), PAL.stone[sx > 0 ? 0 : 2], 0.12));
      bag.add('solid', p(at(cbox(0.17, 2.45, 0.17, 0.04), sx * 0.95, 1.4, 0), W[1], 0.12));
    }
    for (let i = 0; i < 4; i++) bag.add('solid', plank(1.74, 0.31, 0.07, i).translate(0, 1.02 + i * 0.32, 0));
    bag.add('solid', p(at(cbox(2.5, 0.17, 0.3, 0.04), 0, 2.62, 0), W[3], 0.08));
    bag.add('solid', bar(V3(-0.85, 2.36, 0.04), V3(0.85, 2.36, 0.04), 0.1, W[0], 0.1));
    bag.add('solid', bar(V3(-0.85, 0.87, 0.04), V3(0.85, 0.87, 0.04), 0.1, W[0], 0.1));
    const papers = [[-0.5, 1.75, 0.42, 0.52, 0.06], [0.1, 1.9, 0.34, 0.4, -0.08], [0.52, 1.42, 0.36, 0.44, 0.1], [-0.05, 1.3, 0.3, 0.34, -0.04], [0.56, 1.93, 0.28, 0.28, 0.12], [-0.58, 1.2, 0.32, 0.28, -0.1]];
    const PIN = ['#D9534A', '#4C86D9', '#F6C445'];
    papers.forEach(([x, y, pw, ph, rz], i) => {
      bag.add('solid', p(at(cbox(pw, ph, 0.02, 0.008), x, y, 0.05, { rz }), i % 2 ? '#FBF2DF' : '#F6E9CF', 0.06, i));
      bag.add('solid', flat(at(orb(0.03, 5, 3), x, y + ph / 2 - 0.05, 0.07), PIN[i % 3]));
      // 큰 종이는 아래에도 압정 하나
      if (pw * ph > 0.14) bag.add('solid', flat(at(orb(0.026, 5, 3), x + pw * 0.3, y - ph / 2 + 0.05, 0.07), PIN[(i + 1) % 3]));
      for (let k = 0; k < 2; k++) bag.add('solid', flat(at(new THREE.BoxGeometry(pw * 0.6, 0.025, 0.006), x, y - 0.03 - k * 0.09, 0.064, { rz }), '#B9A98C'));
    });
    // 한쪽 귀가 살짝 들린 종이 둘
    for (const [x, y] of [[-0.29, 1.49], [0.7, 1.2]]) {
      const A = [x - 0.1, y, 0.062], B = [x, y + 0.1, 0.062], C = [x - 0.025, y + 0.025, 0.1];
      bag.add('solid', p(sheet(1, 1, (u, v) => [0, 1, 2].map((k) => (1 - u) * (1 - v) * A[k] + u * (1 - v) * C[k] + v * B[k]), { both: true }), PAL.plaster[1], 0.04));
    }
    bag.add('solid', bar(V3(-1.0, 2.42, 0.05), V3(-1.5, 2.42, 0.05), 0.08, W[3], 0.08));
    bag.add('solid', bar(V3(-1.0, 2.1, 0.05), V3(-1.38, 2.4, 0.05), 0.06, W[3], 0.06));
    bag.place(lantern(1.0), -1.42, 2.36, 0.05);
    // 고화질 잔 조각: 비를 가리는 작은 지붕, 널의 못 머리, 종이의 그림·도장·막대그림표, 발치의 이끼와 풀
    for (const s of [1, -1]) bag.add('fine', p(at(new THREE.BoxGeometry(2.62, 0.05, 0.3), 0, 2.8, s * 0.11, { rx: s * 0.5 }), W[s > 0 ? 0 : 2], 0.08, s + 2));
    bag.add('fine', p(at(new THREE.BoxGeometry(2.66, 0.06, 0.07), 0, 2.89, 0), W[3], 0.06));
    bag.add('fine', nailHeads([0, 1, 2, 3].flatMap((i) => [-0.8, 0.8].map((x) => [x, 1.02 + i * 0.32, 0.037])), { r: 0.02 }));
    bag.add('fine', flat(at(new THREE.CircleGeometry(0.05, 7), -0.42, 1.89, 0.063), '#F6C445'), flat(at(new THREE.CircleGeometry(0.09, 7, 0, Math.PI), -0.56, 1.8, 0.063), '#8CC152'));
    bag.add('fine', flat(at(new THREE.CircleGeometry(0.035, 6), 0.19, 1.99, 0.063), '#D9534A'));
    [[0.42, 0.06, '#4C86D9'], [0.5, 0.1, '#F6C445'], [0.58, 0.08, '#D9534A']].forEach(([x, h, color]) => bag.add('fine', at(decal(0.05, h, color), x, 1.46 + h / 2, 0.063)));
    for (const sx of [1, -1]) bag.add('fine', moved(mossTuft(0.1, 3 + sx), sx * 0.95, 0.33, 0.12), moved(grassClump(6 + sx), sx * 1.2, 0, 0.1));
    return { bag, data: { anchor: 3.0, size: [2.6, 0.6] } };
  },
  // 가로등
  lamp() {
    const bag = new Bag();
    bag.add('solid', p(at(drum(0.2, 0.26, 0.26, { seg: 8, bevel: 0.05 }), 0, 0.13, 0), PAL.stone[1], 0.1));
    bag.add('solid', post(0.065, 2.9, { color: IRON, seg: 7, top: 0.05 }).translate(0, 1.6, 0));
    bag.add('solid', p(at(torus(0.09, 0.03, 7, 4), 0, 0.95, 0, { rx: Math.PI / 2 }), '#6B727C', 0));
    const arm = torus(0.36, 0.035, 6, 4, Math.PI / 2);
    bag.add('solid', p(at(arm, 0, 2.72, 0), IRON, 0.04));
    bag.add('solid', flat(at(orb(0.06, 5, 3), 0, 3.08, 0), IRON));
    // 장식: 받침 위 테, 기둥 위 목테, 팔 밑의 둥근 쇠 고리(가로등 높이는 그대로)
    bag.add('solid', p(at(torus(0.2, 0.03, 8, 3), 0, 0.27, 0, { rx: Math.PI / 2 }), '#6B727C', 0));
    bag.add('solid', p(at(torus(0.085, 0.026, 7, 3), 0, 2.9, 0, { rx: Math.PI / 2 }), '#6B727C', 0));
    bag.add('solid', p(at(torus(0.115, 0.02, 9, 3), 0.185, 2.825, 0), IRON, 0));
    bag.place(lantern(1.15), 0.36, 2.74, 0);
    // 고화질 잔 조각: 꼭대기 뾰족쇠, 기둥의 쇠 띠, 받침의 나사못, 반대쪽 팔에 건 꽃 바구니
    bag.add('fine', flat(at(new THREE.ConeGeometry(0.035, 0.16, 5), 0, 3.2, 0), IRON));
    for (const y of [1.6, 2.2]) bag.add('fine', flat(at(lathe([[0.075, -0.035], [0.075, 0.035]], 7), 0, y, 0), '#6B727C'));
    for (let i = 0; i < 4; i++) bag.add('fine', flat(at(new THREE.CircleGeometry(0.022, 5), Math.cos(i * 1.57 + 0.4) * 0.14, 0.263, Math.sin(i * 1.57 + 0.4) * 0.14, { rx: -Math.PI / 2 }), '#6B727C'));
    const bx = -0.34, by = 2.14;
    bag.add('fine', bar(V3(0, 2.52, 0), V3(bx - 0.03, 2.52, 0), 0.035, IRON, 0.035), flat(at(torus(0.07, 0.014, 6, 3, Math.PI * 1.3), -0.14, 2.44, 0), IRON));
    for (const s of [1, -1]) bag.add('fine', poly([[bx, 2.5, 0.006], [bx + 0.012, 2.5, 0.006], [bx + s * 0.13 + 0.012, by + 0.12, 0.006], [bx + s * 0.13, by + 0.12, 0.006]], '#C9A36B', { both: true }));
    bag.add('fine', p(at(lathe([[0.001, 0], [0.1, 0], [0.15, 0.12], [0.13, 0.12]], 6), bx, by, 0), W[2], 0.14));
    [[-0.07, 0.05, 0], [0.07, -0.04, 1], [0, 0.0, 2]].forEach(([x, z, k]) => bag.add('fine', p(at(orb(0.075, 5, 3), bx + x, by + 0.15, z), PAL.leaf[k], 0.16, k)));
    bag.add('fine', flat(at(orb(0.045, 5, 3), bx - 0.05, by + 0.23, 0.04), '#F2A7BD'), flat(at(orb(0.045, 5, 3), bx + 0.06, by + 0.22, -0.03), '#F6C445'));
    bag.add('fine', p(at(orb(0.06, 5, 3), bx - 0.13, by + 0.04, 0.06, { s: [0.8, 1.5, 0.6] }), PAL.leaf[2], 0.2));
    return { bag, data: { anchor: 3.4, size: [0.6, 0.6], light: V3(0.36, 2.45, 0) } };
  },
  // 긴 의자
  bench() {
    const bag = new Bag();
    for (let i = 0; i < 3; i++) bag.add('solid', plank(1.6, 0.07, 0.17, i).translate(0, 0.5, -0.17 + i * 0.185));
    for (let i = 0; i < 2; i++) bag.add('solid', at(plank(1.6, 0.17, 0.06, i + 1), 0, 0.78 + i * 0.2, -0.3 - i * 0.035, { rx: -0.16 }));
    for (const sx of [1, -1]) {
      // 앞다리는 자리를 지나 팔걸이까지 올라가 팔걸이를 받친다
      bag.add('solid', p(at(cbox(0.1, 0.7, 0.1, 0.025), sx * 0.68, 0.35, 0.14), W[3], 0.1));
      bag.add('solid', bar(V3(sx * 0.68, 0, -0.26), V3(sx * 0.68, 1.08, -0.36), 0.1, W[3], 0.1));
      bag.add('solid', bar(V3(sx * 0.68, 0.44, -0.3), V3(sx * 0.68, 0.44, 0.18), 0.09, W[3], 0.08));
      bag.add('solid', bar(V3(sx * 0.7, 0.68, -0.3), V3(sx * 0.7, 0.68, 0.2), 0.1, W[1], 0.07));
      bag.add('solid', p(at(orb(0.062, 6, 4), sx * 0.7, 0.685, 0.21, { s: [0.95, 0.8, 1] }), W[1], 0.08));
      // 자리 널을 다리에 박은 못
      bag.add('solid', [-0.17, 0.015, 0.2].map((z) => flat(at(new THREE.CircleGeometry(0.02, 5), sx * 0.68, 0.537, z, { rx: -Math.PI / 2 }), IRON)));
      // 고화질 잔 조각: 자리 밑 빗장 받침, 등받이의 못, 발치의 풀
      bag.add('fine', bar(V3(sx * 0.66, 0.18, 0.14), V3(sx * 0.4, 0.45, 0.14), 0.05, W[3], 0.05));
      bag.add('fine', nailHeads([[sx * 0.68, 0.78, -0.268], [sx * 0.68, 0.98, -0.3]], { r: 0.02 }));
      bag.add('fine', moved(grassClump(4 + sx, 0.24), sx * 0.78, 0, 0.22));
    }
    // 자리 한쪽 끝에 둔 책과 사과(가운데 앉는 자리는 비운다)
    bag.add('fine', p(at(wallBox(0.24, 0.3, 0.05), 0.5, 0.56, -0.02, { rx: -Math.PI / 2, rz: 0.3 }), '#4F7FA8', 0.06), p(at(wallBox(0.2, 0.26, 0.012), 0.5, 0.5905, -0.02, { rx: -Math.PI / 2, rz: 0.3 }), '#FBF7EF', 0));
    bag.add('fine', p(at(orb(0.06, 6, 4), 0.53, 0.65, 0.0), '#D9534A', 0.16), flat(at(new THREE.ConeGeometry(0.01, 0.05, 3), 0.53, 0.72, 0.0), W[3]));
    return { bag, data: { anchor: 1.3, size: [1.8, 0.7], seat: V3(0, 0.54, 0) } };
  },
  crate() {
    const bag = new Bag();
    bag.add('solid', crateParts(0.86, 0.64, 0.74, { lid: true, seed: 1 }));
    bag.add('solid', moved(crateParts(0.5, 0.38, 0.46, { seed: 2 }), 0.1, 0.68, 0.02, { ry: 0.5 }));
    // 위 상자엔 사과, 뚜껑 귀퉁이엔 개어 둔 천
    // (사과 꼭대기가 상자 테두리 높이를 넘지 않게: 소품 높이 그대로)
    bag.add('solid', moved(produce('apple', 0.43, 0.39, { seed: 7, max: 6 }), 0.1, 0.985, 0.02, { ry: 0.5 }));
    bag.add('solid', p(at(cbox(0.3, 0.045, 0.22, 0.02), -0.25, 0.69, 0.22, { ry: -0.2 }), PAL.cloth.sky, 0.08));
    // 고화질 잔 조각: 앞 모서리의 쇠 꺾쇠, 위쪽을 알리는 화살 무늬, 옆의 밧줄 손잡이, 뚜껑의 못, 삐져나온 짚
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      const cx = sx * 0.43, cy = 0.32 + sy * 0.3;
      bag.add('fine', at(decal(0.13, 0.035, IRON), cx - sx * 0.065, cy, 0.381), at(decal(0.035, 0.13, IRON), cx - sx * 0.018, cy - sy * 0.048, 0.381), flat(at(new THREE.CircleGeometry(0.014, 5), cx - sx * 0.095, cy, 0.383), '#8B939C'));
    }
    for (const dx of [-0.1, 0.1]) bag.add('fine', poly([[dx, 0.4, 0.373], [dx - 0.075, 0.3, 0.373], [dx - 0.04, 0.3, 0.373], [dx, 0.35, 0.373], [dx + 0.04, 0.3, 0.373], [dx + 0.075, 0.3, 0.373]], '#6F4526'), at(decal(0.03, 0.07, '#6F4526'), dx, 0.272, 0.373));
    bag.add('fine', flat(at(torus(0.09, 0.016, 6, 3, Math.PI), 0.445, 0.44, 0, { rz: Math.PI, ry: Math.PI / 2 }), '#C9A36B'));
    bag.add('fine', [-0.25, 0, 0.25].flatMap((z) => [-0.37, 0.37].map((x) => flat(at(new THREE.CircleGeometry(0.018, 5), x, 0.674, z, { rx: -Math.PI / 2 }), IRON))));
    for (let i = 0; i < 3; i++) bag.add('fine', p(at(new THREE.ConeGeometry(0.02, 0.2, 3), 0.33 + i * 0.03, 1.0, -0.12 + i * 0.06, { rz: -0.9 + i * 0.2, ry: 0.5 }), PAL.wheat[i], 0.1));
    return { bag, data: { anchor: 1.4, size: [0.9, 0.8] } };
  },
  barrel() {
    const bag = new Bag();
    bag.add('solid', barrelParts(1.08));
    bag.add('solid', p(at(drum(0.27, 0.27, 0.05, { seg: 10, bevel: 0.015 }), 0, 0.95, 0), W[2], 0.04));
    // 뚜껑 널 이음
    for (const x of [-0.09, 0.09]) bag.add('solid', flat(at(new THREE.BoxGeometry(0.012, 0.006, 0.46), x, 0.976, 0), W[3]));
    // 고화질 잔 조각: 널 이음 줄과 옆구리 마개, 뚜껑 위의 양철 컵, 발치의 풀
    bag.add('fine', barrelFine(1.08));
    bag.add('fine', p(at(lathe([[0.05, 0], [0.06, 0.09], [0.048, 0.09], [0.043, 0.01]], 6), 0.08, 0.976, 0.06), '#B9C4CC', 0.16), flat(at(new THREE.CircleGeometry(0.045, 6), 0.08, 0.986, 0.06, { rx: -Math.PI / 2 }), '#8B939C'));
    bag.add('fine', moved(grassClump(2, 0.26), 0.36, 0, 0.2), moved(grassClump(5, 0.22), -0.34, 0, -0.22));
    return { bag, data: { anchor: 1.3, size: [0.8, 0.8] } };
  },
  // 건초 더미: 눕힌 둥근 더미 하나와 네모 묶음 둘
  hay() {
    const bag = new Bag(), rand = rngOf(12), straw = PAL.wheat;
    bag.add('solid', p(at(lathe([[0.001, -0.42], [0.5, -0.42], [0.56, -0.34], [0.56, 0.34], [0.5, 0.42], [0.001, 0.42]], 14), -0.35, 0.53, 0, { rz: Math.PI / 2 }), straw[0], 0.24));
    for (const r of [0.44, 0.28, 0.13]) for (const s of [1, -1]) bag.add('solid', flat(at(torus(r, 0.022, 12, 3), -0.35 + s * 0.425, 0.53, 0, { ry: Math.PI / 2 }), straw[3]));
    for (const x of [-0.2, 0.2]) bag.add('solid', flat(at(torus(0.568, 0.018, 14, 3), -0.35 + x, 0.53, 0, { ry: Math.PI / 2 }), ROPE));
    for (const [x, y, z, ry] of [[0.62, 0.2, 0.1, 0.25], [0.6, 0.58, 0.02, -0.12]]) {
      bag.add('solid', p(at(cbox(0.62, 0.38, 0.9, 0.05), x, y, z, { ry }), straw[1], 0.2));
      for (const k of [-0.22, 0.22]) bag.add('solid', flat(at(new THREE.BoxGeometry(0.635, 0.392, 0.03), x + Math.sin(ry) * k, y, z + Math.cos(ry) * k, { ry }), '#B98A3E'));
    }
    // 고화질 잔 조각: 삐져나온 짚, 땅에 흩어진 짚
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU, on = i < 16;
      bag.add('fine', p(at(new THREE.ConeGeometry(0.014, 0.26, 3), -0.35 + (rand() - 0.5) * (on ? 0.8 : 2.4), on ? 0.53 + Math.sin(a) * 0.58 : 0.03, on ? Math.cos(a) * 0.58 : (rand() - 0.5) * 1.9, { rx: on ? a : Math.PI / 2, rz: (rand() - 0.5) * 2.4, ry: rand() * 3 }), straw[i % 4], 0.08, i));
    }
    return { bag, data: { anchor: 1.4, size: [2.0, 1.4] } };
  },
  // 물통: 통나무를 파낸 긴 물그릇
  trough() {
    const bag = new Bag();
    for (const sz of [1, -1]) bag.add('solid', p(at(cbox(1.7, 0.34, 0.08, 0.025), 0, 0.36, sz * 0.27, { rx: sz * 0.16 }), W[sz > 0 ? 2 : 0], 0.14));
    for (const sx of [1, -1]) bag.add('solid', p(at(cbox(0.09, 0.4, 0.6, 0.03), sx * 0.84, 0.36, 0), W[1], 0.12), p(at(cbox(0.12, 0.24, 0.72, 0.03), sx * 0.62, 0.12, 0), W[3], 0.1));
    bag.add('solid', p(at(cbox(1.62, 0.06, 0.44, 0.02), 0, 0.2, 0), W[1], 0.06), flat(at(new THREE.PlaneGeometry(1.6, 0.5), 0, 0.44, 0, { rx: -Math.PI / 2 }), '#8FD2E0'));
    bag.add('fine', moved(grassClump(3, 0.24), -0.95, 0, 0.2), moved(grassClump(7, 0.2), 0.9, 0, -0.24), flat(at(torus(0.12, 0.012, 9, 3), 0.25, 0.446, 0.02, { rx: Math.PI / 2 }), '#DFF4F7'));
    return { bag, data: { anchor: 0.9, size: [1.9, 0.8] } };
  },
  // 울타리 한 칸(가로 2.4m)
  fence() {
    const bag = new Bag(), rand = rngOf(8), tops = [], rails = [];
    for (let i = 0; i < 3; i++) {
      const h = 1.0 + rand() * 0.08, rz = (rand() - 0.5) * 0.06, x = -1.1 + i * 1.1;
      bag.add('solid', p(at(cbox(0.14, h, 0.14, 0.035), x, 0.5, 0, { rz }), W[i % 3], 0.14, i));
      tops.push([x - (Math.sin(rz) * h) / 2, 0.5 + (Math.cos(rz) * h) / 2, rz]);
    }
    for (const [y, tone] of [[0.72, 0], [0.38, 2]]) {
      const ya = y + (rand() - 0.5) * 0.04, yb = y + (rand() - 0.5) * 0.04;
      bag.add('solid', bar(V3(-1.2, ya, 0.05), V3(1.2, yb, 0.05), 0.11, W[tone], 0.06));
      // 가로대 가운데 결(널 틈)과 기둥에 박은 못
      bag.add('solid', flat(at(new THREE.PlaneGeometry(2.32, 0.012), 0, (ya + yb) / 2, 0.0815, { rz: Math.atan2(yb - ya, 2.4) }), W[3]));
      bag.add('solid', nailHeads([-1.1, 0, 1.1].map((x) => [x + 0.025, lerp(ya, yb, (x + 1.2) / 2.4) + 0.025, 0.082])));
      rails.push([ya, yb]);
    }
    // 고화질 잔 조각: 기둥 머리 덮개, 가로대의 옹이, 기둥에 감은 줄과 걸어 둔 양철 들통, 기둥을 타는 덩굴, 가로대에 앉은 새, 발치의 풀과 꽃
    const railY = (k, x) => lerp(rails[k][0], rails[k][1], (x + 1.2) / 2.4);
    tops.forEach(([x, y, rz], i) => bag.add('fine', p(at(new THREE.BoxGeometry(0.2, 0.04, 0.2), x, y + 0.012, 0, { rz }), W[3], 0.04, i), p(at(new THREE.ConeGeometry(0.125, 0.09, 4), x, y + 0.076, 0, { ry: Math.PI / 4 }), W[(i + 1) % 3], 0.14, i)));
    [[0, -0.62], [0, 0.6], [1, -0.3], [1, 0.78]].forEach(([k, x]) => bag.add('fine', flat(at(new THREE.CircleGeometry(0.018, 6), x, railY(k, x) - 0.02, 0.083, { s: [1.5, 1, 1] }), W[3])));
    bag.add('fine', flat(at(torus(0.105, 0.016, 7, 3), -1.1, 0.88, 0, { rx: Math.PI / 2 }), ROPE));
    bag.add('fine', stick(V3(-1.1, 0.6, 0.06), V3(-1.1, 0.615, 0.2), 0.022, W[3]), flat(at(torus(0.088, 0.01, 6, 3, Math.PI), -1.1, 0.525, 0.17), IRON));
    bag.add('fine', p(at(lathe([[0.001, 0], [0.065, 0], [0.095, 0.17], [0.085, 0.17]], 6), -1.1, 0.36, 0.17), '#B9C4CC', 0.16));
    // 덩굴은 가는 줄기에 작은 잎이 번갈아 난 모양(둥근 덩이로 하면 기둥만 한 초록 덩어리로 보인다)
    bag.add('fine', flat(at(wallBox(0.02, 0.92, 0.012), 1.1, 0.48, 0.08, { rz: 0.05 }), '#5E7F3A'));
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1, y = 0.09 + i * 0.09, len = 0.085 - (i % 3) * 0.012;
      const leaf = poly([[0, 0, 0], [len * 0.4, 0.032, 0.014], [len, 0.006, 0.004], [len * 0.45, -0.028, 0.014]], PAL.leaf[i % 3], { both: true });
      bag.add('fine', at(leaf, 1.1 - (y - 0.48) * 0.05, y, 0.086, { rz: side > 0 ? 0.45 : Math.PI - 0.45 }));
    }
    bag.add('fine', moved(bird(), 0.42, railY(0, 0.42) + 0.055, 0.05, { ry: -0.5 }));
    bag.add('fine', moved(grassClump(3), -0.85, 0, 0.12), moved(grassClump(6, 0.26), 0.3, 0, 0.13), moved(grassClump(8, 0.22), 0.86, 0, -0.1));
    bag.add('fine', moved(bloom('#FBF7EF', 0.26, 1), -0.68, 0, 0.15), moved(bloom('#F6C445', 0.2, 2), 0.46, 0, 0.16));
    return { bag, data: { anchor: 1.2, size: [2.4, 0.3] } };
  },
  // 허수아비
  scarecrow() {
    const bag = new Bag();
    bag.add('solid', post(0.055, 2.1, { color: W[1], seg: 6 }).translate(0, 1.05, 0));
    bag.add('solid', rod(V3(-0.78, 1.42, 0), V3(0.78, 1.42, 0), 0.045, { color: W[1] }));
    bag.add('solid', p(at(lathe([[0.001, 0.7], [0.3, 0.72], [0.34, 0.9], [0.27, 1.4], [0.2, 1.56], [0.001, 1.58]], 8), 0, 0, 0, { s: [1, 1, 0.7] }), '#D9534A', 0.16));
    for (const sx of [1, -1]) {
      bag.add('solid', p(at(drum(0.1, 0.13, 0.55, { seg: 7, bevel: 0.03 }), sx * 0.42, 1.42, 0, { rz: Math.PI / 2 }), '#D9534A', 0.1));
      for (let i = 0; i < 3; i++) bag.add('solid', p(at(new THREE.ConeGeometry(0.035, 0.26, 4), sx * 0.8, 1.42 + (i - 1) * 0.05, (i - 1) * 0.04, { rz: -sx * (Math.PI / 2 + (i - 1) * 0.3) }), PAL.wheat[i % 3], 0.06));
    }
    bag.add('solid', p(at(cbox(0.14, 0.14, 0.02, 0.01), 0.1, 1.05, 0.2, { rz: 0.2 }), '#F6C445', 0.04));
    bag.add('solid', p(at(cbox(0.6, 0.07, 0.46, 0.02), 0, 0.86, 0), W[3], 0.04));
    for (let i = 0; i < 6; i++) bag.add('solid', p(at(new THREE.ConeGeometry(0.04, 0.3, 4), Math.cos(i * 1.05) * 0.2, 0.62, Math.sin(i * 1.05) * 0.14, { rx: Math.PI }), PAL.wheat[i % 3], 0.06));
    bag.add('solid', p(at(orb(0.25, 10, 7), 0, 1.82, 0, { s: [1, 0.95, 0.92] }), '#EAD9B4', 0.12));
    for (const sx of [1, -1]) bag.add('solid', flat(at(orb(0.035, 5, 3), sx * 0.09, 1.86, 0.215), '#3A2A20'));
    bag.add('solid', flat(at(torus(0.085, 0.012, 6, 3, 1.8), 0, 1.83, 0.225, { rz: -(Math.PI / 2 + 0.9) }), '#3A2A20'));
    bag.add('solid', flat(at(new THREE.ConeGeometry(0.03, 0.09, 5), 0, 1.81, 0.25, { rx: Math.PI / 2 }), '#EC7B3C'));
    bag.add('solid', p(at(lathe([[0.52, 0], [0.54, 0.03], [0.3, 0.07], [0.25, 0.1], [0.2, 0.3], [0.001, 0.34]], 10), 0, 1.98, 0, { rz: 0.08 }), PAL.wheat[1], 0.14));
    bag.add('solid', p(at(torus(0.255, 0.03, 10, 4), 0, 2.08, 0, { rx: Math.PI / 2, rz: 0.08 }), '#D9534A', 0));
    // 고화질 잔 조각: 단추, 덧댄 조각과 바늘땀, 허리 새끼줄, 목수건, 볼연지, 소매 끝을 묶은 줄, 모자의 꽃과 삐져나온 짚, 팔에 앉은 까마귀, 발치의 풀
    [[1.3, 0.199], [1.16, 0.2125], [1.02, 0.226]].forEach(([y, z]) => bag.add('fine', flat(at(new THREE.CircleGeometry(0.024, 6), -0.01, y, z + 0.005, { rx: -0.1 }), '#3A2A20')));
    const sew = (list, x, y, z, opts) => list.map((g) => at(g, x, y, z, opts));
    bag.add('fine', sew([decal(0.035, 0.009, '#3A2A20').translate(0, 0.085, 0), decal(0.009, 0.035, '#3A2A20').translate(0.085, 0, 0), decal(0.035, 0.009, '#3A2A20').translate(0, -0.085, 0)], 0.1, 1.05, 0.214, { rz: 0.2 }));
    bag.add('fine', sew([decal(0.13, 0.11, '#4F7FA8'), decal(0.009, 0.03, '#FBF7EF').translate(-0.045, 0.035, 0.002), decal(0.009, 0.03, '#FBF7EF').translate(0.045, -0.03, 0.002), decal(0.03, 0.009, '#FBF7EF').translate(0.02, 0.04, 0.002)], -0.125, 1.27, 0.176, { rx: -0.1, ry: -0.28, rz: -0.15 }));
    bag.add('fine', flat(at(torus(0.345, 0.02, 10, 3), 0, 0.94, 0, { rx: Math.PI / 2, s: [1, 0.7, 1] }), ROPE), flat(at(orb(0.035, 5, 3), 0.06, 0.94, 0.262), ROPE));
    bag.add('fine', stick(V3(0.05, 0.93, 0.262), V3(0.02, 0.77, 0.252), 0.02, ROPE, 0), stick(V3(0.07, 0.93, 0.262), V3(0.11, 0.8, 0.252), 0.02, ROPE, 0));
    bag.add('fine', poly([[-0.16, 1.6, 0.14], [0.16, 1.6, 0.14], [0, 1.4, 0.207]], '#4C86D9', { both: true }), p(at(orb(0.04, 5, 3), 0.17, 1.595, 0.12), '#4C86D9', 0.1));
    for (const sx of [1, -1]) {
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.035, 7), sx * 0.15, 1.785, 0.192, { ry: sx * 0.62 }), '#F2A7BD'));
      bag.add('fine', flat(at(torus(sx > 0 ? 0.14 : 0.12, 0.014, 7, 3), sx * 0.64, 1.42, 0, { ry: Math.PI / 2 }), ROPE));
      for (let i = 0; i < 3; i++) bag.add('fine', p(at(new THREE.ConeGeometry(0.022, 0.2, 3), sx * (0.24 + i * 0.015), 1.87, (i - 1) * 0.07, { rz: sx * (Math.PI + 0.35) }), PAL.wheat[i], 0.08));
    }
    const hd = V3(0.574, 0.1, 0.819);
    bag.add('fine', flat(facing(new THREE.CircleGeometry(0.06, 7), V3(0.168, 2.092, 0.24), hd), '#FBF7EF'), flat(facing(new THREE.CircleGeometry(0.025, 6), V3(0.171, 2.093, 0.244), hd), '#F6C445'));
    bag.add('fine', moved(bird('#2F3440'), -0.45, 1.53, 0, { ry: -2.36, s: 1.2 }));
    bag.add('fine', moved(grassClump(4), 0.14, 0, 0.1), moved(grassClump(7, 0.24), -0.12, 0, -0.06));
    return { bag, data: { anchor: 2.6, size: [1.7, 0.6] } };
  },
  // 빨랫줄: 기둥 둘 사이에 이불과 옷
  laundry() {
    const bag = new Bag(), half = 1.7, top = 2.15;
    for (const sx of [1, -1]) {
      bag.add('solid', post(0.065, top + 0.15, { color: W[1], seg: 6 }).translate(sx * half, (top + 0.15) / 2, 0));
      bag.add('solid', rod(V3(sx * half, top - 0.08, -0.3), V3(sx * half, top - 0.08, 0.3), 0.04, { color: W[1] }));
      stones(bag, 3, 0.14, rngOf(sx + 3), { size: 0.14, cx: sx * half });
    }
    const a = V3(-half, top - 0.06, 0), b = V3(half, top - 0.06, 0);
    bag.add('solid', rope(a, b, { sag: 0.07, r: 0.018, seg: 8 }));
    // 빨래 위 끝은 줄(가운데서 0.07 처짐)을 따라 바로 아래에 걸린다
    const ropeY = (x) => {
      const t = (x + half) / (2 * half);
      return top - 0.06 - 0.07 * 4 * t * (1 - t) - 0.012;
    };
    const hang = (x, wide, long, color, wave = 0.04) => {
      bag.add('solid', p(sheet(4, 3, (u, v) => {
        const xx = x + (u - 0.5) * wide;
        return [xx, ropeY(xx) - v * long, Math.sin(u * 6 + v * 2) * wave * (0.4 + v)];
      }, { both: true }), color, 0.14));
      for (const s of [1, -1]) bag.add('solid', flat(at(new THREE.BoxGeometry(0.03, 0.09, 0.05), x + s * wide * 0.36, ropeY(x + s * wide * 0.36) + 0.02, 0), W[2]));
      return ropeY(x);
    };
    const qy = hang(-0.85, 1.05, 1.15, '#FBF7EF');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) bag.add('solid', p(at(new THREE.BoxGeometry(0.3, 0.3, 0.012), -0.85 + (i - 1) * 0.32, qy - 0.25 - j * 0.33, 0.05 + Math.sin((i + 1) * 2) * 0.02), CLOTH[(i * 2 + j) % 6], 0.06));
    hang(0.3, 0.7, 0.85, '#8CC7E8');
    hang(1.12, 0.6, 0.62, '#F2A7BD', 0.05);
    // 고화질 잔 조각: 이불의 하트 조각과 밑단, 파란 천의 흰 줄, 분홍 천의 네모 무늬, 양말 한 켤레, 기둥에 감은 줄,
    // 빨래 바구니, 빨래통과 빨래판, 기둥 위의 새, 발치의 풀. 천 위의 무늬는 천과 같은 굴곡을 따라가서 바람에 함께 펄럭인다.
    const piece = (x, wide, long, wave, u0, u1, v0, v1, color, n = 1) => [1, -1].map((s) => p(sheet(n, 1, (uu, vv) => {
      const u = lerp(u0, u1, uu), v = lerp(v0, v1, vv), xx = x + (u - 0.5) * wide;
      return [xx, ropeY(xx) - v * long, Math.sin(u * 6 + v * 2) * wave * (0.4 + v) + s * 0.008];
    }, { flip: s < 0 }), color, 0.04));
    for (const v0 of [0.16, 0.44, 0.72]) bag.add('fine', piece(0.3, 0.7, 0.85, 0.04, 0, 1, v0, v0 + 0.1, '#FBF7EF', 4));
    [[0.25, 0.24], [0.72, 0.2], [0.48, 0.5], [0.2, 0.76], [0.76, 0.74]].forEach(([u, v]) => bag.add('fine', piece(1.12, 0.6, 0.62, 0.05, u - 0.07, u + 0.07, v - 0.065, v + 0.065, '#FBF7EF')));
    bag.add('fine', piece(-0.85, 1.05, 1.15, 0.04, 0, 1, 0.955, 1, '#D9534A', 4));
    bag.add('fine', at(poly([[0, -0.08, 0], [-0.1, 0.02, 0], [-0.055, 0.08, 0], [0, 0.045, 0], [0.055, 0.08, 0], [0.1, 0.02, 0]], '#FBF7EF'), -0.85, qy - 0.58, 0.0445));
    for (const x of [-0.25, -0.15]) {
      const y = ropeY(x) - 0.005;
      bag.add('fine', poly([[x - 0.035, y, 0], [x + 0.035, y, 0], [x + 0.035, y - 0.15, 0], [x + 0.075, y - 0.19, 0], [x + 0.075, y - 0.24, 0], [x - 0.035, y - 0.24, 0]], PAL.cloth.yellow, { both: true }));
      for (const s of [1, -1]) bag.add('fine', at(decal(0.07, 0.04, '#FBF7EF'), x, y - 0.022, s * 0.004, { ry: s > 0 ? 0 : Math.PI }));
      bag.add('fine', flat(at(new THREE.BoxGeometry(0.03, 0.09, 0.05), x, y + 0.025, 0), W[2]));
    }
    for (const sx of [1, -1]) {
      bag.add('fine', flat(at(torus(0.085, 0.018, 7, 3), sx * half, top - 0.06, 0, { rx: Math.PI / 2 }), ROPE));
      bag.add('fine', moved(grassClump(4 + sx, 0.26), sx * half - sx * 0.16, 0, 0.14));
    }
    bag.add('fine', moved(basket(0.27, 0.24, { seg: 7 }), -1.2, 0, 0.04));
    bag.add('fine', p(at(new THREE.BoxGeometry(0.3, 0.07, 0.24), -1.2, 0.25, 0.04, { ry: 0.3 }), '#8FD3C1', 0.1), p(at(new THREE.BoxGeometry(0.24, 0.06, 0.2), -1.17, 0.31, 0.03, { ry: -0.2 }), '#FBF7EF', 0.08));
    const tx = 1.15, tz = 0.02;
    bag.add('fine', p(at(lathe([[0.001, 0.03], [0.25, 0.03], [0.31, 0.27], [0.28, 0.27], [0.24, 0.09], [0.001, 0.09]], 8), tx, 0, tz), W[2], 0.14), flat(at(lathe([[0.272, 0.1], [0.28, 0.135]], 8), tx, 0, tz), IRON));
    bag.add('fine', flat(at(new THREE.CircleGeometry(0.268, 8), tx, 0.22, tz, { rx: -Math.PI / 2 }), '#BFE3F2'), p(at(orb(0.045, 5, 3), tx - 0.1, 0.225, tz + 0.08), '#FFFFFF', 0.04), p(at(orb(0.03, 5, 3), tx - 0.03, 0.225, tz + 0.13), '#FFFFFF', 0.04));
    const wash = (g) => at(g, tx + 0.1, 0.36, tz - 0.08, { rx: -0.3, ry: -0.5 });
    bag.add('fine', p(wash(new THREE.BoxGeometry(0.22, 0.46, 0.03)), W[0], 0.1), ...[0.12, 0.05, -0.02, -0.09].map((dy) => wash(decal(0.16, 0.022, '#C7CED6').translate(0, dy, 0.017))));
    bag.add('fine', moved(bird(), half, top + 0.15, 0, { ry: -2.36 }));
    return { bag, data: { anchor: 2.5, size: [3.6, 0.7] } };
  },
  // 풍차: 날개는 따로 돈다(userData.spin)
  windmill({ island = 'B' }) {
    const bag = new Bag(), tint = PAL.roof[island] ?? PAL.roof.B, H = 3.7;
    bag.add('solid', p(lathe([[0.001, 0], [1.38, 0], [1.42, 0.12], [1.36, 0.5], [1.26, 0.56]], 12), PAL.stone[1], 0.12));
    stones(bag, 11, 1.34, rngOf(5), { size: 0.36, y: 0.05 });
    bag.add('solid', paint(lathe([[1.27, 0.5], [1.0, H - 0.1], [1.06, H], [0.001, H]], 12), PAL.plaster[0], { shade: 0.14, jitter: 0.012 }));
    bag.add('solid', p(at(torus(1.14, 0.07, 12, 4), 0, 2.0, 0, { rx: Math.PI / 2 }), W[1], 0));
    bag.add('solid', p(at(torus(1.05, 0.08, 12, 4), 0, H - 0.05, 0, { rx: Math.PI / 2 }), W[3], 0));
    // 고깔 지붕: 둥근 테를 세 겹으로 겹쳤다
    [[1.3, 0, 0.94, 0.56], [1.0, 0.46, 0.6, 1.02], [0.68, 0.92, 0.1, 1.5]].forEach(([r0, a, r1, b], i) => {
      bag.add('solid', paint(at(lathe([[r0 - 0.12, a], [r0 - 0.02, a - 0.02], [r0, a + 0.05], [r0 - 0.03, a + 0.12], [r1, b], [0.001, b + 0.02]], 14), 0, H, 0), tint[[1, 0, 2][i]], { shade: 0.22, jitter: 0.03, seed: i + 1 }));
    });
    bag.add('solid', flat(at(orb(0.12, 6, 4), 0, H + 1.52, 0), '#E3B341'));
    // 문과 창
    const dz = 1.2;
    const leaf = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 8, 1, false, 0, Math.PI);
    leaf.rotateX(Math.PI / 2);
    leaf.rotateZ(-Math.PI / 2);
    bag.add('solid', p(at(leaf, 0, 1.45, dz - 0.03), W[0], 0.06));
    bag.add('solid', p(at(cbox(0.84, 0.95, 0.1, 0.02), 0, 0.98, dz), W[0], 0.1));
    bag.add('solid', p(at(new THREE.TorusGeometry(0.47, 0.08, 5, 8, Math.PI), 0, 1.45, dz - 0.01), PAL.stone[0], 0.04));
    for (const sx of [1, -1]) bag.add('solid', p(at(cbox(0.14, 0.95, 0.16, 0.03), sx * 0.47, 0.98, dz), PAL.stone[0], 0.08));
    bag.add('solid', flat(at(orb(0.045, 5, 3), 0.25, 1.0, dz + 0.07), '#E3B341'));
    bag.add('glow', paint(at(new THREE.CircleGeometry(0.2, 10), 0.72, 2.62, 0.74, { ry: 0.75 }), PAL.glow, { shade: 0, jitter: 0 }));
    bag.add('solid', p(at(torus(0.21, 0.045, 10, 4), 0.72, 2.62, 0.74, { ry: 0.75 }), W[3], 0));
    // 날개 굴대
    const hubY = H + 0.25, hubZ = 1.05;
    bag.add('solid', p(at(drum(0.13, 0.15, 0.7, { seg: 7, bevel: 0.03 }), 0, hubY, hubZ - 0.2, { rx: Math.PI / 2 }), W[3], 0.06));
    // 고화질 잔 조각: 벽을 나누는 나무 기둥, 회벽이 떨어져 드러난 돌, 불 켜진 둥근 창 셋과 창턱의 꽃, 문의 널 이음과 쇠 띠,
    // 문 앞 돌계단, 벽에 건 등불, 지붕의 이음 줄과 꼭대기 깃발, 받침돌의 이끼와 발치의 풀
    // 탑은 열두 모 기둥이다. a는 앞(+z)에서 +x 쪽으로 잰 각이고, 30°마다 모서리·그 사이(15°, 45°…)가 평평한 면의 가운데다.
    const RT = (y) => 1.27 - (0.27 * (y - 0.5)) / (H - 0.6), tilt = Math.atan2(0.27, H - 0.6), FACE = Math.cos(Math.PI / 12), D30 = Math.PI / 6;
    const onTower = (geo, a, y, e = 0.012, k = 1) => at(at(geo, 0, y, RT(y) * k + e, { rx: -tilt }), 0, 0, 0, { ry: a });
    for (let k = 1; k < 12; k++) bag.add('fine', onTower(p(wallBox(0.1, 1.46, 0.06), W[k % 2 ? 1 : 3], 0.1, k), k * D30, 2.8, 0.004));
    for (let k = 1; k < 12; k += 2) bag.add('fine', onTower(p(wallBox(0.1, 1.3, 0.06), W[1], 0.1, k), k * D30, 1.26, 0.004));
    [[2.5 * D30, 0.98, 3], [-1.5 * D30, 1.5, 5], [5.5 * D30, 1.05, 8]].forEach(([a, y, seed]) => {
      const rr = rngOf(seed);
      bag.add('fine', onTower(poly([[-0.3, 0.02, 0], [-0.2, -0.13, 0], [0.16, -0.14, 0], [0.29, 0, 0], [0.18, 0.15, 0], [-0.17, 0.14, 0]], darker(PAL.plaster[0], 0.8)), a, y, 0.005, FACE));
      [[-0.13, 0.07], [0.1, 0.075], [-0.02, -0.05], [0.19, -0.04], [-0.2, -0.05]].forEach(([dx, dy], i) => bag.add('fine', onTower(p(wallBox(0.17 + rr() * 0.05, 0.1, 0.035).translate(dx, dy, 0), pick(PAL.stone, rr), 0.08, i), a, y, 0.014, FACE)));
    });
    const win = (a, y, r = 0.2) => {
      bag.add('fineGlow', onTower(paint(new THREE.CircleGeometry(r, 8), PAL.glow, { shade: 0.14, jitter: 0 }), a, y, 0.014, FACE));
      bag.add('fine', onTower(p(torus(r + 0.015, 0.04, 8, 3), W[3], 0), a, y, 0.02, FACE));
      bag.add('fine', onTower(flat(wallBox(r * 2, 0.03, 0.02), W[3]), a, y, 0.03, FACE), onTower(flat(wallBox(0.03, r * 2, 0.02), W[3]), a, y, 0.03, FACE));
      bag.add('fine', onTower(p(wallBox(r * 2 + 0.2, 0.06, 0.14).translate(0, -r - 0.07, 0.05), W[2], 0.06), a, y, 0.0, FACE));
    };
    win(1.5 * D30, 2.62);
    win(-2.5 * D30, 1.4, 0.17);
    win(6.5 * D30, 2.75, 0.17);
    [[-0.13, 0], [0, 1], [0.13, 2]].forEach(([dx, k]) => bag.add('fine', onTower(p(orb(0.07, 5, 3).translate(dx, -0.19, 0.1), PAL.leaf[k], 0.2, k), 1.5 * D30, 2.62, 0, FACE)));
    [[-0.07, '#F2A7BD'], [0.08, '#F6C445']].forEach(([dx, c]) => bag.add('fine', onTower(flat(orb(0.04, 5, 3).translate(dx, -0.12, 0.13), c), 1.5 * D30, 2.62, 0, FACE)));
    for (const x of [-0.14, 0.14]) bag.add('fine', at(decal(0.014, 0.92, W[3]), x, 0.98, dz + 0.052));
    for (const y of [0.72, 1.26]) bag.add('fine', at(decal(0.54, 0.055, IRON), -0.1, y, dz + 0.053), nailHeads([[-0.32, y, dz + 0.055], [-0.1, y, dz + 0.055], [0.12, y, dz + 0.055]], { r: 0.016, color: '#8B939C' }));
    bag.add('fine', p(at(cbox(1.1, 0.2, 0.34, 0.04), 0, 0.1, 1.6), PAL.stone[2], 0.12, 3), p(at(cbox(0.96, 0.22, 0.3, 0.04), 0, 0.33, 1.47), PAL.stone[0], 0.12, 4));
    const la = 2 * D30, lr = RT(1.9);
    bag.add('fine', stick(V3(Math.sin(la) * lr, 1.9, Math.cos(la) * lr), V3(Math.sin(la) * (lr + 0.3), 1.9, Math.cos(la) * (lr + 0.3)), 0.035, IRON, 0));
    placeFine(bag, lantern(0.85), Math.sin(la) * (lr + 0.25), 1.895, Math.cos(la) * (lr + 0.25));
    const C14 = Math.cos(Math.PI / 14);
    [[1.3, 0, 0.94, 0.56], [1.0, 0.46, 0.6, 1.02]].forEach(([r0, a, r1, b], i) => {
      for (let j = i; j < 14; j += 2) {
        const th = ((j + 0.5) / 14) * TAU, sn = Math.sin(th), cs = Math.cos(th), ra = (r0 - 0.03) * C14 + 0.012, rb = r1 * C14 + 0.012, wv = 0.018;
        bag.add('fine', poly([[ra * sn - wv * cs, H + a + 0.13, ra * cs + wv * sn], [ra * sn + wv * cs, H + a + 0.13, ra * cs - wv * sn], [rb * sn + wv * cs, H + b + 0.008, rb * cs - wv * sn], [rb * sn - wv * cs, H + b + 0.008, rb * cs + wv * sn]], darker(tint[[1, 0][i]], 0.74), { toward: [sn, 0.6, cs] }));
      }
    });
    bag.add('fine', flat(at(new THREE.BoxGeometry(0.025, 0.62, 0.025), 0, H + 1.9, 0), IRON), poly([[0.012, H + 2.2, 0], [0.5, H + 2.08, 0], [0.012, H + 1.96, 0]], tint[0], { both: true }));
    [[1.7, 2], [3.4, 4], [5.5, 6]].forEach(([a, seed]) => bag.add('fine', moved(mossTuft(0.11, seed), Math.sin(a) * 1.3, 0.52, Math.cos(a) * 1.3)));
    [[0.7, 1], [2.4, 3], [4.1, 5], [5.6, 7]].forEach(([a, seed]) => bag.add('fine', moved(grassClump(seed, 0.3), Math.sin(a) * 1.64, 0, Math.cos(a) * 1.64)));
    return {
      bag,
      data: { anchor: 6.3, size: [3.2, 3.2], name: 'windmill' },
      extra(group) {
        const m = new THREE.Mesh(bladeGeo(), MAT.toy);
        m.position.set(0, hubY, hubZ + 0.22);
        m.rotation.z = 0.4;
        m.castShadow = true;
        m.name = 'blades';
        m.userData.spin = 0.8;
        m.userData.axis = 'z';
        group.add(m);
        group.userData.blades = m;
      },
    };
  },
  // 우물
  well({ island = 'A' }) {
    const bag = new Bag(), rand = rngOf(6), tint = PAL.roof[island] ?? PAL.roof.A;
    bag.add('solid', p(lathe([[0.001, 0.02], [0.84, 0.02], [0.86, 0.1], [0.83, 0.78], [0.74, 0.86], [0.6, 0.86], [0.58, 0.3], [0.001, 0.3]], 12), PAL.stone[3], 0.14));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
      const a = ((i + r * 0.5) / 9) * TAU;
      bag.add('solid', p(at(cbox(0.5, 0.34, 0.2, 0.07), Math.cos(a) * 0.8, 0.22 + r * 0.38, Math.sin(a) * 0.8, { ry: -a + Math.PI / 2 }), pick(PAL.stone, rand), 0.12, i + r * 9));
    }
    bag.add('shiny', paint(at(new THREE.CircleGeometry(0.6, 12), 0, 0.5, 0, { rx: -Math.PI / 2 }), '#3F8FB0', { shade: 0, jitter: 0 }));
    // 기둥은 지붕 깔판 속까지 올라가 지붕을 받친다
    for (const sx of [1, -1]) bag.add('solid', p(at(cbox(0.15, 2.55, 0.15, 0.035), sx * 0.8, 1.275, 0), W[1], 0.12));
    // 작은 지붕: 집과 같은 비늘 기와와 둥근 용마루(섬 색), 양 끝은 박공판으로 막는다.
    // 예전 지붕과 같은 크기 안에 넣는다: 꼭대기 약 2.86, 처마 약 2.2, 폭 ±1.125(굴대가 가려지지 않는다).
    bag.add('solid', moved(tiledRoof({ width: 2.15, run: 0.76, rise: 0.43, cols: 5, rows: 3, colors: tint, seed: 4, thick: 0.1, ridgeSize: 0.5, fascia: false }), 0, 2.63, 0));
    for (const sx of [1, -1]) bag.add('solid', p(at(gable(1.5, 0.42, 0.05), sx * 1.0, 2.11, 0, { ry: Math.PI / 2 }), W[3], 0.06));
    // 굴대(감긴 밧줄), 손잡이, 두레박(손잡이 고리)
    bag.add('solid', p(at(drum(0.09, 0.09, 1.5, { seg: 7, bevel: 0.02 }), 0, 1.72, 0, { rz: Math.PI / 2 }), W[0], 0.06));
    for (const x of [-0.27, -0.14]) bag.add('solid', p(at(torus(0.108, 0.03, 8, 3), x, 1.72, 0, { ry: Math.PI / 2 }), x < -0.2 ? '#C9A36B' : '#B88E55', 0));
    bag.add('solid', rod(V3(0.88, 1.72, 0), V3(1.05, 1.72, 0), 0.03, { color: IRON }));
    bag.add('solid', rod(V3(1.05, 1.72, 0), V3(1.05, 1.45, 0.1), 0.03, { color: IRON }));
    bag.add('solid', rod(V3(-0.2, 1.62, 0), V3(-0.2, 1.31, 0), 0.02, { color: '#C9A36B', seg: 4 }));
    bag.add('solid', p(at(lathe([[0.001, 0], [0.14, 0], [0.18, 0.26], [0.15, 0.26], [0.12, 0.04], [0.001, 0.04]], 8), -0.2, 0.88, 0), W[2], 0.1));
    bag.add('solid', p(at(torus(0.165, 0.018, 8, 3), -0.2, 1.08, 0, { rx: Math.PI / 2 }), IRON, 0));
    bag.add('solid', p(at(torus(0.165, 0.013, 8, 3, Math.PI), -0.2, 1.14, 0), IRON, 0));
    // 고화질 잔 조각: 지붕을 받치는 까치발, 박공의 둥근 구멍, 굴대를 끼운 쇠 테, 손잡이 자루, 두레박의 물과 쇠 테,
    // 돌 위의 이끼와 양철 컵, 옆에 둔 물 들통, 기둥에 건 등불, 발치의 풀과 꽃
    for (const sx of [1, -1]) {
      bag.add('fine', stick(V3(sx * 0.8, 1.98, 0), V3(sx * 0.4, 2.36, 0), 0.07));
      for (const sz of [1, -1]) bag.add('fine', stick(V3(sx * 0.8, 1.98, sz * 0.06), V3(sx * 0.8, 2.2, sz * 0.5), 0.06));
      bag.add('fine', flat(at(new THREE.RingGeometry(0.095, 0.14, 7), sx * 0.722, 1.72, 0, { ry: (-sx * Math.PI) / 2 }), IRON));
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.085, 7), sx * 1.028, 2.27, 0, { ry: (sx * Math.PI) / 2 }), darker(W[3], 0.5)));
    }
    bag.add('fine', rod(V3(1.05, 1.45, 0.1), V3(1.24, 1.45, 0.1), 0.036, { color: W[2] }));
    bag.add('fine', flat(at(new THREE.CircleGeometry(0.143, 8), -0.2, 1.1, 0, { rx: -Math.PI / 2 }), '#8CC7E8'), flat(at(lathe([[0.152, 0.05], [0.158, 0.09]], 8), -0.2, 0.88, 0), IRON));
    bag.add('fine', moved(mossTuft(0.11, 2), 0.5, 0.86, 0.48), moved(mossTuft(0.09, 5), -0.62, 0.86, 0.2), moved(mossTuft(0.1, 7), -0.3, 0.76, 0.81));
    bag.add('fine', p(at(lathe([[0.001, 0], [0.045, 0], [0.055, 0.09], [0.045, 0.09]], 6), 0.3, 0.86, 0.6), '#B9C4CC', 0.16));
    const px = 0.76, pz = 0.74;
    bag.add('fine', p(at(lathe([[0.001, 0], [0.12, 0], [0.165, 0.25], [0.15, 0.25]], 7), px, 0, pz), W[2], 0.14), flat(at(new THREE.CircleGeometry(0.146, 7), px, 0.2, pz, { rx: -Math.PI / 2 }), '#8CC7E8'));
    bag.add('fine', flat(at(lathe([[0.137, 0.08], [0.146, 0.12]], 7), px, 0, pz), IRON), flat(at(torus(0.155, 0.012, 6, 3, Math.PI), px, 0.25, pz, { ry: 0.6 }), IRON));
    bag.add('fine', stick(V3(0.8, 2.02, 0.07), V3(0.8, 2.02, 0.34), 0.035, IRON, 0));
    placeFine(bag, lantern(0.7), 0.8, 2.01, 0.3);
    bag.add('fine', moved(grassClump(3), -0.72, 0, 0.74), moved(grassClump(6, 0.26), 0.2, 0, 1.0), moved(grassClump(9, 0.24), -1.0, 0, -0.12));
    bag.add('fine', moved(bloom('#F2A7BD', 0.24, 1), -0.56, 0, 0.86), moved(bloom('#FBF7EF', 0.19, 2), -0.44, 0, 0.92));
    return { bag, data: { anchor: 3.1, size: [2.0, 2.0] } };
  },
  // 천막: 앞자락 한쪽을 걷어 올린 천막
  tent() {
    const bag = new Bag(), w = 2.9, len = 2.7, h = 1.95, zf = len / 2, zb = -len / 2;
    const slope = (sx, color) => sheet(4, 4, (u, v) => {
      const sag = Math.sin(v * Math.PI) * 0.1 * (0.6 + 0.4 * Math.sin(u * Math.PI));
      return [sx * (v * (w / 2) + (v > 0.85 ? 0.06 : 0)), h * (1 - v) - sag + (v === 1 ? 0.02 : 0), lerp(zb, zf, u)];
    }, { both: true });
    for (const sx of [1, -1]) bag.add('solid', paint(slope(sx), CANVAS, { shade: 0.2, jitter: 0.015, seed: sx + 2 }));
    // 뒤
    bag.add('solid', paint(sheet(2, 3, (u, v) => [(u - 0.5) * w * v, h * (1 - v), zb - Math.sin(v * Math.PI) * 0.06], { both: true }), '#E4D6B2', { shade: 0.16, jitter: 0.01 }));
    // 앞자락: 왼쪽은 내리고 오른쪽은 걷어 묶었다
    bag.add('solid', paint(sheet(2, 3, (u, v) => [-u * (w / 2) * v, h * (1 - v), zf + Math.sin(v * Math.PI) * 0.05 + u * 0.02], { both: true }), '#E4D6B2', { shade: 0.16, jitter: 0.01 }));
    bag.add('solid', paint(sheet(2, 3, (u, v) => [lerp(u * 0.2, (w / 2) * 0.96, v ** 1.6) + (1 - u) * 0.0 + u * v * 0.12, h * (1 - v) - u * 0.05, zf + 0.04 + u * (0.1 + 0.28 * Math.sin(v * Math.PI))], { both: true }), '#E9DCBB', { shade: 0.14, jitter: 0.01 }));
    bag.add('solid', p(at(torus(0.09, 0.025, 6, 3), w * 0.3, h * 0.42, zf + 0.2, { ry: 0.6 }), '#B88E55', 0));
    // 어두운 안, 바닥 깔개
    bag.add('solid', flat(at(new THREE.PlaneGeometry(w * 0.9, len * 0.92), 0, 0.03, 0, { rx: -Math.PI / 2 }), '#8A7754'));
    // 장대와 마룻대, 당김줄과 말뚝
    for (const z of [zf, zb]) bag.add('solid', post(0.05, h + 0.2, { color: W[1], seg: 6 }).translate(0, (h + 0.2) / 2, z));
    bag.add('solid', rod(V3(0, h + 0.02, zb - 0.15), V3(0, h + 0.02, zf + 0.15), 0.04, { color: W[1] }));
    for (const sx of [1, -1]) for (const z of [zf - 0.2, zb + 0.2]) {
      const peg = V3(sx * (w / 2 + 0.62), 0.05, z + Math.sign(z) * 0.3);
      bag.add('solid', rod(V3(sx * (w / 2) * 0.55, h * 0.45, z), peg, 0.014, { color: '#C9A36B', seg: 4 }));
      bag.add('solid', p(at(cbox(0.07, 0.3, 0.07, 0.02), peg.x, 0.1, peg.z, { rz: sx * 0.35 }), W[3], 0.06));
    }
    // 안에 둔 짐
    bag.add('solid', moved(crateParts(0.6, 0.42, 0.5, { seed: 3 }), 0.35, 0.03, 0.25, { ry: 0.3 }));
    bag.add('solid', p(at(orb(0.3, 8, 5), -0.55, 0.2, -0.3, { s: [1.3, 0.55, 1] }), '#C9B88E', 0.14));
    // 고화질 잔 조각: 천을 이은 재봉 줄과 밑단, 덧댄 천 조각, 장대 꼭대기의 깃발과 묶은 줄, 앞에 건 등불, 당김줄의 나무 조임쇠,
    // 안에 깐 깔개의 줄무늬와 말아 둔 담요·물 항아리, 앞에 쌓은 장작, 말뚝 곁의 풀
    // 천막 비탈은 4×4 칸으로 접힌 면이라, 그 칸을 그대로 따라가며 살짝 띄워 붙인다.
    const node = (sx, i, j) => {
      const u = i / 4, v = j / 4, sag = Math.sin(v * Math.PI) * 0.1 * (0.6 + 0.4 * Math.sin(u * Math.PI));
      return [sx * (v * (w / 2) + (v > 0.85 ? 0.06 : 0)), h * (1 - v) - sag + (v === 1 ? 0.02 : 0), lerp(zb, zf, u)];
    };
    const onSlope = (sx, u, v, lift = 0.012) => {
      const fu = Math.min(3.999, u * 4), fv = Math.min(3.999, v * 4), i = Math.floor(fu), j = Math.floor(fv), a = fu - i, b = fv - j;
      const P = [node(sx, i, j), node(sx, i + 1, j), node(sx, i, j + 1), node(sx, i + 1, j + 1)];
      const q = [0, 1, 2].map((k) => (1 - a) * (1 - b) * P[0][k] + a * (1 - b) * P[1][k] + (1 - a) * b * P[2][k] + a * b * P[3][k]);
      return [q[0] + sx * 0.802 * lift, q[1] + 0.597 * lift, q[2]];
    };
    const cloth = (sx, u0, u1, v0, v1, color, nu = 1, nv = 1) => p(sheet(nu, nv, (uu, vv) => onSlope(sx, lerp(u0, u1, uu), lerp(v0, v1, vv)), { flip: sx > 0 }), color, 0.05);
    for (const sx of [1, -1]) {
      for (const u of [0.33, 0.67]) bag.add('fine', cloth(sx, u - 0.006, u + 0.006, 0, 1, '#C9B98F', 1, 8));
      bag.add('fine', cloth(sx, 0, 1, 0.9, 0.985, '#D2C29A', 4, 1));
    }
    bag.add('fine', cloth(1, 0.53, 0.63, 0.3, 0.42, '#8CC7E8'), cloth(1, 0.78, 0.9, 0.55, 0.7, '#E3D3A6'), cloth(-1, 0.4, 0.52, 0.28, 0.42, '#F2A7BD'), cloth(-1, 0.08, 0.2, 0.56, 0.7, '#E3D3A6'));
    for (const z of [zf, zb]) bag.add('fine', p(at(lathe([[0.056, -0.035], [0.066, 0], [0.056, 0.035]], 6), 0, h + 0.02, z), ROPE, 0.04));
    bag.add('fine', poly([[-0.02, h + 0.2, zf + 0.03], [-0.02, h + 0.02, zf + 0.03], [-0.36, h + 0.11, zf + 0.03]], '#D9534A', { both: true }));
    bag.add('fine', stick(V3(0, 1.8, zf + 0.03), V3(-0.32, 1.8, zf + 0.2), 0.03, W[3]));
    placeFine(bag, lantern(0.8), -0.29, 1.79, zf + 0.185);
    for (const sx of [1, -1]) for (const z of [zf - 0.2, zb + 0.2]) {
      const a = V3(sx * (w / 2) * 0.55, h * 0.45, z), b = V3(sx * (w / 2 + 0.62), 0.05, z + Math.sign(z) * 0.3), m = a.clone().lerp(b, 0.62);
      bag.add('fine', p(at(new THREE.BoxGeometry(0.035, 0.11, 0.05), m.x, m.y, m.z, { rz: sx * 0.9 }), W[2], 0.06));
      bag.add('fine', moved(grassClump(3 + sx + Math.sign(z) * 2, 0.24), b.x - sx * 0.12, 0, b.z + 0.08));
    }
    for (const z of [-0.7, 0, 0.7]) bag.add('fine', at(decal(w * 0.86, 0.12, '#A3895C'), 0, 0.036, z, { rx: -Math.PI / 2 }));
    const rollA = 1.3, rollX = 0.9, rollZ = 0.05;
    bag.add('fine', p(at(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 7), rollX, 0.145, rollZ, { rz: Math.PI / 2, ry: rollA }), '#D9534A', 0.14));
    for (const dx of [-0.17, 0.17]) bag.add('fine', flat(at(lathe([[0.114, -0.02], [0.114, 0.02]], 7), rollX + dx * Math.cos(rollA), 0.145, rollZ - dx * Math.sin(rollA), { rz: Math.PI / 2, ry: rollA }), '#FBF7EF'));
    bag.add('fine', p(at(lathe([[0.001, 0], [0.09, 0], [0.14, 0.14], [0.1, 0.26], [0.07, 0.3], [0.09, 0.33]], 7), 0.8, 0.03, 0.82), PAL.brick[2], 0.2));
    [[-1.0, 0.075, 1.56], [-1.0, 0.075, 1.72], [-1.0, 0.2, 1.64]].forEach(([x, y, z], i) => {
      bag.add('fine', p(at(new THREE.CylinderGeometry(0.075, 0.075, 0.55, 6), x, y, z, { rz: Math.PI / 2 }), i % 2 ? '#5A4030' : W[3], 0.12, i));
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.06, 6), x + 0.277, y, z, { ry: Math.PI / 2 }), '#C9A070'), flat(at(new THREE.CircleGeometry(0.025, 6), x + 0.279, y, z, { ry: Math.PI / 2 }), '#A9814F'));
    });
    return { bag, data: { anchor: 2.6, size: [3.4, 3.2] } };
  },
  // 모닥불: 불꽃은 살랑거린다
  campfire() {
    const bag = new Bag(), rand = rngOf(9);
    stones(bag, 9, 0.58, rand, { size: 0.22 });
    for (let i = 0; i < 4; i++) bag.add('solid', p(at(drum(0.08, 0.09, 0.95, { seg: 6, bevel: 0.03 }), 0, 0.14 + (i % 2) * 0.05, 0, { rz: Math.PI / 2 - 0.22, ry: (i / 4) * Math.PI + 0.3 }), i % 2 ? '#5A4030' : W[3], 0.14, i));
    bag.add('solid', flat(at(new THREE.CircleGeometry(0.5, 10), 0, 0.03, 0, { rx: -Math.PI / 2 }), '#3A302A'));
    bag.add('glow', at(flame(0.26, 0.85, '#F6A23A'), 0, 0.16, 0));
    bag.add('glow', at(flame(0.17, 0.62, '#FFD76A'), 0.05, 0.2, 0.06));
    bag.add('glow', at(flame(0.14, 0.5, '#F2793A'), -0.16, 0.16, -0.05, { rz: 0.25 }));
    bag.add('glow', at(flame(0.12, 0.44, '#F6A23A'), 0.17, 0.16, -0.08, { rz: -0.3 }));
    // 고화질 잔 조각: 통나무 끝의 나이테, 재 얼룩과 그 속의 불씨, 날리는 불티, 꼬치에 꿰어 굽는 고구마, 돌 곁의 풀
    const EU = new THREE.Euler(), QL = new THREE.Quaternion();
    for (let i = 0; i < 4; i++) {
      const axis = V3(0, 1, 0).applyQuaternion(QL.setFromEuler(EU.set(0, (i / 4) * Math.PI + 0.3, Math.PI / 2 - 0.22)));
      for (const s of [1, -1]) {
        const dir = axis.clone().multiplyScalar(s), end = V3(0, 0.14 + (i % 2) * 0.05, 0).addScaledVector(dir, 0.478);
        bag.add('fine', flat(facing(new THREE.CircleGeometry(0.056, 6), end, dir), '#C9A070'), flat(facing(new THREE.RingGeometry(0.024, 0.036, 6), end.addScaledVector(dir, 0.002), dir), '#8E6A42'));
      }
    }
    [[0.3, 0.2, 0.12], [-0.28, 0.24, 0.1], [0.05, -0.36, 0.11]].forEach(([x, z, r]) => bag.add('fine', flat(at(new THREE.CircleGeometry(r, 6), x, 0.033, z, { rx: -Math.PI / 2 }), '#6B625B')));
    [[0.12, 0.1], [-0.15, 0.08], [0.02, -0.16], [-0.06, 0.2], [0.2, -0.08], [-0.22, -0.1], [0.3, 0.2], [-0.27, 0.25]].forEach(([x, z], i) => bag.add('fineGlow', paint(at(new THREE.CircleGeometry(0.03 + (i % 3) * 0.008, 5), x, 0.037, z, { rx: -Math.PI / 2 }), i % 2 ? '#F2793A' : '#FFB04A', { shade: 0, jitter: 0 })));
    [[0.06, 1.08, 0.02], [-0.09, 1.2, -0.04], [0.02, 1.34, 0.05], [0.12, 1.24, -0.06]].forEach(([x, y, z]) => bag.add('fineGlow', paint(at(orb(0.018, 4, 2), x, y, z), '#FFD76A', { shade: 0, jitter: 0 })));
    [[V3(0.72, 0.02, 0.2), V3(0.34, 0.5, 0.08)], [V3(-0.5, 0.02, -0.52), V3(-0.22, 0.5, -0.2)]].forEach(([a, b], i) => {
      bag.add('fine', stick(a, b, 0.022, W[2], 0.04));
      bag.add('fine', p(facing(orb(0.055, 6, 4).scale(1, 1, 1.7), b.clone().lerp(a, 0.06), b.clone().sub(a)), i ? '#8E4A5E' : '#9A5568', 0.2, i));
    });
    [[0.4, 2], [2.6, 5], [4.4, 7]].forEach(([a, seed]) => bag.add('fine', moved(grassClump(seed, 0.24), Math.cos(a) * 0.76, 0, Math.sin(a) * 0.76)));
    return {
      bag,
      data: { anchor: 1.5, size: [1.4, 1.4], fire: V3(0, 0.6, 0) },
      extra(group) {
        const glow = group.userData.glow;
        if (glow) glow.userData.update = (dt, t, node = glow) => node.scale.set(1 + Math.sin(t * 11) * 0.05, 1 + Math.sin(t * 8.3) * 0.1 + Math.sin(t * 13.7) * 0.05, 1 + Math.cos(t * 9.1) * 0.05);
      },
    };
  },
  // 국솥: 세 발 장대에 건 솥
  soup() {
    const bag = new Bag(), top = V3(0, 1.62, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      bag.add('solid', rod(V3(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62), V3(-Math.cos(a) * 0.05, 1.72, -Math.sin(a) * 0.05), 0.04, { color: W[1] }));
    }
    bag.add('solid', p(at(torus(0.07, 0.025, 6, 3), 0, 1.6, 0, { rx: Math.PI / 2 }), '#C9A36B', 0));
    bag.add('solid', rod(top, V3(0, 1.0, 0), 0.014, { color: IRON, seg: 4 }));
    bag.add('solid', p(at(torus(0.26, 0.016, 8, 3, Math.PI), 0, 0.78, 0), IRON, 0));
    bag.add('solid', paint(at(lathe([[0.001, 0], [0.2, 0.02], [0.33, 0.16], [0.36, 0.36], [0.3, 0.5], [0.33, 0.54], [0.28, 0.54], [0.26, 0.47], [0.001, 0.47]], 10), 0, 0.26, 0), '#3A3F4C', { shade: 0.2, jitter: 0.02 }));
    bag.add('solid', paint(at(new THREE.CircleGeometry(0.27, 10), 0, 0.745, 0, { rx: -Math.PI / 2 }), '#F0B24A', { shade: 0, jitter: 0 }));
    for (const [x, z, c] of [[0.08, 0.05, '#EC7B3C'], [-0.1, -0.04, '#8CC152'], [0.0, -0.13, '#F5ECD7']]) bag.add('solid', flat(at(orb(0.045, 5, 3), x, 0.75, z), c));
    bag.add('solid', rod(V3(0.1, 0.74, 0.08), V3(0.42, 1.02, 0.2), 0.018, { color: W[2], seg: 5 }));
    stones(bag, 6, 0.36, rngOf(3), { size: 0.15 });
    bag.add('glow', at(flame(0.16, 0.34, '#F6A23A'), 0, 0.03, 0));
    bag.add('glow', at(flame(0.1, 0.26, '#FFD76A'), 0.08, 0.03, 0.06));
    // 고화질 잔 조각: 솥을 건 쇠사슬 고리, 솥전의 테와 귀, 국 건더기, 솥 밑의 재·불씨·장작, 장대를 묶은 줄, 나무 받침 위에 쌓아 둔 그릇과 숟가락
    for (let i = 0; i < 3; i++) bag.add('fine', flat(at(torus(0.032, 0.009, 5, 3), 0, 1.5 - i * 0.13, 0, { ry: i % 2 ? Math.PI / 2 : 0 }), '#6B727C'));
    bag.add('fine', flat(lathe([[0.334, 0.79], [0.347, 0.8], [0.334, 0.812]], 10), '#596072'));
    for (const sx of [1, -1]) bag.add('fine', flat(at(orb(0.032, 5, 3), sx * 0.3, 0.797, 0), '#596072'));
    [[-0.14, 0.1, 0.03, '#EC7B3C'], [0.15, -0.1, 0.028, '#8CC152'], [-0.04, 0.16, 0.026, '#F5ECD7'], [0.16, 0.1, 0.022, '#8CC152'], [-0.17, -0.08, 0.03, '#F5ECD7']].forEach(([x, z, r, c]) => bag.add('fine', flat(at(new THREE.CircleGeometry(r, 5), x, 0.748, z, { rx: -Math.PI / 2 }), c)));
    bag.add('fine', flat(at(new THREE.CircleGeometry(0.3, 8), 0, 0.03, 0, { rx: -Math.PI / 2 }), '#3A302A'));
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4;
      bag.add('fine', stick(V3(Math.cos(a) * 0.05, 0.07, Math.sin(a) * 0.05), V3(Math.cos(a) * 0.34, 0.045, Math.sin(a) * 0.34), 0.05, i % 2 ? '#5A4030' : W[3], 0.1));
    }
    [[0.1, 0.12], [-0.14, 0.02], [0.02, -0.15]].forEach(([x, z], i) => bag.add('fineGlow', paint(at(new THREE.CircleGeometry(0.03, 5), x, 0.037, z, { rx: -Math.PI / 2 }), i % 2 ? '#F2793A' : '#FFB04A', { shade: 0, jitter: 0 })));
    bag.add('fine', p(at(lathe([[0.075, -0.04], [0.086, 0], [0.075, 0.04]], 6), 0, 1.67, 0), ROPE, 0.04));
    bag.add('fine', p(at(new THREE.CylinderGeometry(0.16, 0.17, 0.07, 7), 0.02, 0.035, 0.58), W[2], 0.1));
    for (let i = 0; i < 3; i++) bag.add('fine', p(at(lathe([[0.001, 0], [0.05, 0], [0.1, 0.055], [0.09, 0.055]], 6), 0, 0.07 + i * 0.03, 0.57), i % 2 ? '#E9DCC0' : '#F5ECD7', 0.14, i));
    bag.add('fine', flat(at(new THREE.CircleGeometry(0.09, 6), 0, 0.175, 0.57, { rx: -Math.PI / 2 }), '#D9CBAA'), stick(V3(0.13, 0.08, 0.68), V3(0.2, 0.1, 0.5), 0.018, W[1], 0));
    return { bag, data: { anchor: 2.0, size: [1.3, 1.3], fire: V3(0, 0.2, 0), steam: V3(0, 0.9, 0) } };
  },
  // 돌무더기(무너진 자리)
  rubble({ island = 'A' }) {
    const bag = new Bag(), rand = rngOf(14);
    for (let i = 0; i < 9; i++) {
      const s = 0.26 + rand() * 0.3, a = rand() * TAU, r = rand() * 0.75;
      bag.add('solid', p(at(cbox(s * 1.3, s * 0.8, s, s * 0.26), Math.cos(a) * r, s * 0.32 + (r < 0.3 ? 0.2 : 0), Math.sin(a) * r, { ry: rand() * 3, rz: (rand() - 0.5) * 0.5, rx: (rand() - 0.5) * 0.4 }), pick(PAL.stone, rand), 0.14, i + 1));
    }
    for (let i = 0; i < 3; i++) bag.add('solid', p(at(cbox(0.2, 0.14, 0.34, 0.03), -0.5 + i * 0.5, 0.1, 0.55 - i * 0.2, { ry: i * 1.3, rz: 0.3 }), PAL.brick[i], 0.1, i));
    bag.add('solid', at(plank(1.5, 0.09, 0.26, 1), 0.15, 0.36, 0.1, { ry: 0.5, rz: 0.32 }));
    bag.add('solid', at(plank(1.0, 0.09, 0.24, 2), -0.4, 0.16, -0.5, { ry: -0.8, rz: -0.1 }));
    // 고화질 잔 조각: 깨진 기와(지역 지붕 색), 속 벽돌이 보이는 회벽 조각, 널에 박힌 못과 쪼개진 끝, 자잘한 부스러기,
    // 부서진 창틀과 유리 조각, 돌 틈에서 올라온 풀과 꽃
    const tint = PAL.roof[island] ?? PAL.roof.A, rr = rngOf(21);
    [[0.8, 0.5, 0.4], [-0.74, 0.34, 1.9], [0.56, -0.64, 3.1], [-0.2, 0.84, 5.0]].forEach(([x, z, ry], i) => bag.add('fine', paint(at(roofTile(0.22, 0.3, 0.07), x, 0.02 + (i % 2) * 0.03, z, { ry, rx: i % 2 ? 0.3 : -0.12 }), tint[i % 4], { shade: 0.3, jitter: 0.02, seed: i + 1 })));
    const slab = (g) => at(g, -0.86, 0.07, -0.12, { ry: 0.7, rz: 0.16 });
    bag.add('fine', p(slab(new THREE.BoxGeometry(0.46, 0.08, 0.34)), PAL.plaster[1], 0.08));
    [[-0.1, -0.07], [0.09, -0.07], [0, 0.06]].forEach(([dx, dz], i) => bag.add('fine', p(slab(at(wallBox(0.16, 0.08, 0.02), dx, 0.05, dz, { rx: -Math.PI / 2 })), PAL.brick[i], 0.04, i)));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rr() * 0.5, r = 0.72 + rr() * 0.26, s = 0.07 + rr() * 0.06;
      bag.add('fine', p(at(new THREE.BoxGeometry(s * 1.4, s * 0.8, s), Math.cos(a) * r, s * 0.3, Math.sin(a) * r * 0.9, { ry: rr() * 3, rz: (rr() - 0.5) * 0.6 }), pick([...PAL.stone, PAL.brick[1], PAL.plaster[1]], rr), 0.12, i));
    }
    const brd = (g) => at(g, 0.15, 0.36, 0.1, { ry: 0.5, rz: 0.32 });
    bag.add('fine', [[-0.6, 0.07], [-0.6, -0.07], [0.5, 0.07], [0.5, -0.07]].map(([x, z]) => brd(flat(at(new THREE.CircleGeometry(0.02, 5), x, 0.047, z, { rx: -Math.PI / 2 }), IRON))));
    bag.add('fine', brd(at(decal(1.2, 0.012, W[3]), -0.05, 0.0465, 0.02, { rx: -Math.PI / 2 })));
    for (let i = 0; i < 3; i++) bag.add('fine', brd(p(at(new THREE.ConeGeometry(0.035, 0.16 + i * 0.03, 3), 0.8 + i * 0.012, 0, (i - 1) * 0.08, { rz: -Math.PI / 2 }), W[i], 0.06, i)));
    bag.add('fine', stick(V3(0.02, 0.035, 0.74), V3(0.6, 0.05, 0.88), 0.05, W[1]), stick(V3(0.6, 0.05, 0.88), V3(0.7, 0.04, 0.52), 0.05, W[1]));
    bag.add('fine', poly([[0.2, 0.02, 0.76], [0.46, 0.02, 0.7], [0.36, 0.02, 0.58]], '#BFE3F2', { toward: [0, 1, 0] }), poly([[0.5, 0.02, 0.66], [0.6, 0.02, 0.6], [0.52, 0.02, 0.56]], '#D8EEF6', { toward: [0, 1, 0] }));
    bag.add('fine', moved(grassClump(3, 0.26), -0.3, 0, 0.62), moved(grassClump(6, 0.22), 0.86, 0, -0.2), moved(bloom('#F6C445', 0.22, 1), -0.2, 0, 0.66));
    return { bag, data: { anchor: 1.2, size: [2.0, 1.8] } };
  },
  // 널빤지 더미
  plank() {
    const bag = new Bag();
    const lay = [[0, 0.06, 0, 0.1, 0, 2.2], [0.12, 0.06, 0.34, -0.06, 0, 2.0], [-0.05, 0.17, 0.16, 0.5, 0.03, 2.1], [0.5, 0.2, -0.2, -0.9, -0.12, 1.2], [-0.75, 0.06, -0.45, 1.3, 0, 0.9]];
    lay.forEach(([x, y, z, ry, rz, long], i) => bag.add('solid', at(plank(long, 0.1, 0.3, i), x, y, z, { ry, rz })));
    // 고화질 잔 조각: 널마다 양 끝의 못과 자른 면, 나뭇결과 옹이, 널 위의 망치와 톱, 옆에 사려 둔 밧줄, 톱밥, 풀
    lay.forEach(([x, y, z, ry, rz, long], i) => {
      const on = (g) => at(g, x, y, z, { ry, rz }), hx = long / 2;
      bag.add('fine', [[-hx + 0.1, 0.08], [-hx + 0.1, -0.08], [hx - 0.1, 0.08], [hx - 0.1, -0.08]].map(([lx, lz]) => on(flat(at(new THREE.CircleGeometry(0.02, 5), lx, 0.052, lz, { rx: -Math.PI / 2 }), IRON))));
      for (const s of [1, -1]) bag.add('fine', on(at(decal(0.26, 0.07, '#D9B88A'), s * (hx + 0.002), 0, 0, { ry: (s * Math.PI) / 2 })));
      bag.add('fine', on(at(decal(long * 0.62, 0.012, W[3]), long * 0.06, 0.0515, 0.045, { rx: -Math.PI / 2 })), on(flat(at(new THREE.CircleGeometry(0.03, 6), -long * 0.22, 0.0515, -0.05, { rx: -Math.PI / 2, s: [1.5, 1, 1] }), W[3])));
    });
    const top = (g) => at(g, -0.05, 0.17, 0.16, { ry: 0.5, rz: 0.03 }), low = (g) => at(g, 0.12, 0.06, 0.34, { ry: -0.06 });
    bag.add('fine', top(p(at(new THREE.BoxGeometry(0.32, 0.03, 0.035), 0.5, 0.068, 0.02, { ry: 0.5 }), W[0], 0.06)), top(flat(at(new THREE.BoxGeometry(0.06, 0.07, 0.16), 0.5 + Math.cos(0.5) * 0.16, 0.085, 0.02 - Math.sin(0.5) * 0.16, { ry: 0.5 }), IRON)));
    bag.add('fine', low(poly([[-0.08, 0.056, -0.075], [0.44, 0.056, -0.035], [0.44, 0.056, 0.03], [-0.08, 0.056, 0.06]], '#9AA6B2', { toward: [0, 1, 0] })), low(p(at(new THREE.BoxGeometry(0.15, 0.045, 0.16), -0.15, 0.072, 0), W[3], 0.06)));
    for (let i = 0; i < 7; i++) bag.add('fine', low(poly([[-0.07 + i * 0.07, 0.056, 0.06 - i * 0.004], [-0.035 + i * 0.07, 0.056, 0.085 - i * 0.004], [i * 0.07, 0.056, 0.056 - i * 0.004]], '#9AA6B2', { toward: [0, 1, 0] })));
    bag.add('fine', low(flat(at(new THREE.CircleGeometry(0.03, 6), -0.15, 0.096, 0, { rx: -Math.PI / 2 }), '#3A2A20')));
    for (let i = 0; i < 2; i++) bag.add('fine', flat(at(torus(0.13 - i * 0.012, 0.028, 7, 3), -0.86, 0.14 + i * 0.05, 0.086, { rx: Math.PI / 2 }), i ? '#BF9860' : ROPE));
    bag.add('fine', p(at(orb(0.13, 6, 3), 0.5, 0, 0.6, { s: [1.2, 0.32, 0.8] }), '#DCC08A', 0.16), p(at(orb(0.07, 5, 3), 0.7, 0, 0.56, { s: [1.2, 0.3, 1] }), '#E6CF9C', 0.12));
    bag.add('fine', moved(grassClump(4, 0.22), -0.9, 0, -0.1), moved(grassClump(7, 0.24), 0.3, 0, -0.56));
    return { bag, data: { anchor: 0.9, size: [2.3, 1.2] } };
  },
  // 깃발 줄: 기둥 둘 사이에 세모 깃발
  flagline() {
    const bag = new Bag(), half = 2.3, top = 3.0;
    for (const sx of [1, -1]) {
      bag.add('solid', post(0.07, top, { color: W[1], seg: 6, top: 0.05 }).translate(sx * half, top / 2, 0));
      bag.add('solid', flat(at(orb(0.09, 6, 4), sx * half, top + 0.06, 0), '#E3B341'));
      stones(bag, 3, 0.15, rngOf(sx + 5), { size: 0.15, cx: sx * half });
    }
    bunting(bag, V3(-half, top - 0.12, 0), V3(half, top - 0.12, 0), 11, 0.42);
    bunting(bag, V3(-half, top - 0.75, 0), V3(half, top - 0.75, 0), 9, 0.3);
    // 고화질 잔 조각: 깃발 윗단의 흰 감침 띠와 둥근 무늬(바람에 함께 펄럭인다), 기둥에 줄을 묶은 매듭, 기둥 꼭대기의 긴 댕기,
    // 기둥에 건 등불, 발치의 풀
    [[top - 0.12, 11, 0.42], [top - 0.75, 9, 0.3]].forEach(([y0, n, sag], row) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = lerp(-half, half, t), y = y0 - (sag / 2) * 4 * t * (1 - t) + 0.01;
        for (const s of [1, -1]) {
          bag.add('fine', poly([[x - 0.17, y, s * 0.005], [x + 0.17, y, s * 0.005], [x + 0.154, y - 0.034, s * 0.005], [x - 0.154, y - 0.034, s * 0.005]], '#FBF7EF', { toward: [0, 0, s] }));
          if ((i + row) % 2 === 0) bag.add('fine', flat(at(new THREE.CircleGeometry(0.045, 6), x, y - 0.135, s * 0.005, { ry: s > 0 ? 0 : Math.PI }), '#FBF7EF'));
        }
      }
    });
    for (const sx of [1, -1]) {
      for (const y of [top - 0.12, top - 0.75]) bag.add('fine', p(at(lathe([[0.062, -0.035], [0.073, 0], [0.062, 0.035]], 6), sx * half, y, 0), ROPE, 0.04));
      [[0.065, CLOTH[0], 0.6], [-0.065, CLOTH[1], 0.46]].forEach(([dz, color, long]) => bag.add('fine', poly([[sx * (half + 0.06), top - 0.02, dz], [sx * (half + 0.12), top - 0.04, dz], [sx * (half + 0.2), top - long, dz * 1.6], [sx * (half + 0.13), top - long + 0.07, dz * 1.6]], color, { both: true })));
      bag.add('fine', stick(V3(sx * half, 2.06, 0.05), V3(sx * half, 2.06, 0.3), 0.03, IRON, 0));
      placeFine(bag, lantern(0.8), sx * half, 2.05, 0.26);
      bag.add('fine', moved(grassClump(5 + sx, 0.26), sx * (half - 0.18), 0, 0.1));
    }
    return { bag, data: { anchor: 3.4, size: [4.8, 0.4] } };
  },
  // 꽃 상자
  flowerbox() {
    const bag = new Bag();
    bag.place(flowerBox(1.35, 2), 0, 0.3, 0, { s: 1.25 });
    for (const sx of [1, -1]) bag.add('solid', p(at(cbox(0.12, 0.2, 0.36, 0.03), sx * 0.62, 0.1, 0), W[3], 0.06));
    // 고화질 잔 조각: 상자 앞판의 이음 줄과 못, 키 큰 꽃 셋, 앞으로 늘어진 덩굴 잎, 흙에 꽂아 둔 모종삽, 꽃에 앉은 나비
    bag.add('fine', at(decal(1.6, 0.012, W[3]), 0, 0.3, 0.191), nailHeads([[-0.78, 0.37], [-0.78, 0.23], [0.78, 0.37], [0.78, 0.23]].map(([x, y]) => [x, y, 0.19]), { r: 0.018 }));
    [[-0.45, '#D9534A', 0.04], [0.05, '#F6C445', -0.03], [0.5, '#F2A7BD', 0.05]].forEach(([x, color, lean], i) => {
      bag.add('fine', rod(V3(x, 0.5, -0.06), V3(x + lean, 0.84, -0.06), 0.012, { color: PAL.leaf[1], seg: 4 }));
      bag.add('fine', p(at(new THREE.ConeGeometry(0.065, 0.11, 5), x + lean, 0.88, -0.06, { rx: Math.PI }), color, 0.16, i), poly([[x, 0.6, -0.06], [x + 0.12, 0.7, -0.03], [x + 0.03, 0.64, -0.06]], PAL.leaf[2], { both: true }));
    });
    [[-0.6, 1], [-0.15, 0], [0.3, 2], [0.68, 1]].forEach(([x, k], i) => bag.add('fine', p(at(orb(0.07, 5, 3), x, 0.4 - (i % 2) * 0.05, 0.2, { s: [1.1, 1.5, 0.5] }), PAL.leaf[k], 0.2, i)));
    bag.add('fine', rod(V3(-0.72, 0.62, 0.06), V3(-0.72, 0.5, 0.06), 0.016, { color: W[1], seg: 4 }), poly([[-0.755, 0.5, 0.06], [-0.685, 0.5, 0.06], [-0.72, 0.4, 0.06]], '#8B939C', { both: true }));
    for (const s of [1, -1]) bag.add('fine', poly([[0.5, 0.95, -0.06], [0.5 + s * 0.07, 1.01, -0.08], [0.5 + s * 0.06, 0.93, -0.03]], '#F6C445', { both: true }));
    return { bag, data: { anchor: 1.0, size: [1.8, 0.5] } };
  },
  // 손수레
  // icon 'farmer': 귤 섬의 수레는 귤 상자를 싣는다
  // shortcut: 추운 곳으로 바꿔 사과밭이 되어도 귤을 싣는다. 기후를 바꾸는 반이 생기면 밭의 상자처럼 기후를 따르게 한다
  cart({ icon } = {}) {
    const bag = new Bag();
    for (let i = 0; i < 4; i++) bag.add('solid', plank(0.26, 0.08, 1.6, i).translate(-0.4 + i * 0.27, 0.66, 0));
    for (const sx of [1, -1]) {
      bag.add('solid', at(plank(0.07, 0.3, 1.62, sx + 2), sx * 0.57, 0.84, 0, { rz: -sx * 0.14 }));
      bag.add('solid', bar(V3(sx * 0.5, 0.6, -0.8), V3(sx * 0.46, 0.76, 1.75), 0.07, W[1], 0.08));
      bag.add('solid', moved(wheel(0.46), sx * 0.7, 0.46, -0.1, { ry: Math.PI / 2 }));
      bag.add('solid', bar(V3(sx * 0.42, 0.62, 0.72), V3(sx * 0.42, 0, 0.8), 0.07, W[3], 0.07));
    }
    bag.add('solid', rod(V3(-0.72, 0.46, -0.1), V3(0.72, 0.46, -0.1), 0.04, { color: W[3] }));
    for (const z of [-0.8, 0.8]) bag.add('solid', at(plank(1.14, 0.3, 0.07, 3), 0, 0.84, z));
    bag.add('solid', rod(V3(-0.46, 0.76, 1.7), V3(0.46, 0.76, 1.7), 0.035, { color: W[0] }));
    if (icon === 'farmer') for (const z of [-0.4, 0.38]) bag.add('solid', moved(crateParts(0.92, 0.34, 0.68, { seed: z < 0 ? 5 : 8 }), 0, 0.7, z), moved(produce('orange', 0.82, 0.58, { seed: 4 + Math.round(z), max: 40 }), 0, 1.0, z));
    else {
      bag.add('solid', p(at(orb(0.32, 8, 5), -0.18, 0.9, -0.35, { s: [1, 0.75, 1.1] }), '#EAD9B4', 0.14));
      bag.add('solid', p(at(orb(0.28, 8, 5), 0.2, 0.9, 0.15, { s: [1, 0.72, 1.15], ry: 0.4 }), '#DCC79B', 0.14));
      bag.add('solid', moved(crateParts(0.46, 0.34, 0.4, { seed: 2 }), -0.12, 0.7, 0.52, { ry: 0.2 }));
      // 짐: 상자 속 당근, 자루를 동여맨 밧줄
      bag.add('solid', moved(produce('carrot', 0.39, 0.33, { seed: 8 }), -0.12, 1.0, 0.52, { ry: 0.2 }));
      // 밧줄은 큰 자루의 앞 어깨를 감아 양쪽 옆판 위 끝에 묶는다(자루 꼭대기보다 낮게: 수레 높이 그대로)
      const tie = [[-0.6, 0.985], [-0.42, 0.99], [-0.3, 1.092], [-0.18, 1.115], [-0.06, 1.092], [0.06, 0.995], [0.3, 0.98], [0.6, 0.985]].map(([x, y]) => V3(x, y, -0.14));
      bag.add('solid', p(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tie), 14, 0.022, 4), '#C9A36B', 0.06));
    }
    // 고화질 잔 조각: 바퀴의 쇠 테와 굴대 마개·테 못, 옆판과 앞뒤판의 널 이음·못·모서리 쇠 띠, 손잡이에 감은 줄,
    // 옆판에 걸친 천, 짐 뒤에 실은 밀단과 괭이, 바퀴를 괸 돌, 발치의 풀
    for (const sx of [1, -1]) {
      bag.add('fine', flat(at(lathe([[0.513, -0.032], [0.513, 0.032]], 12), sx * 0.7, 0.46, -0.1, { rz: Math.PI / 2 }), IRON));
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.05, 6), sx * 0.778, 0.46, -0.1, { ry: (sx * Math.PI) / 2 }), IRON));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        bag.add('fine', flat(at(new THREE.CircleGeometry(0.018, 5), sx * 0.752, 0.46 + Math.sin(a) * 0.46, -0.1 + Math.cos(a) * 0.46, { ry: (sx * Math.PI) / 2 }), '#8B939C'));
      }
      // 옆판(바깥으로 0.14 기운 널)의 바깥 면: 가운데에서 위로 dy만큼 올라간 자리
      const side = (dy) => [sx * (0.608 + 0.1395 * dy), 0.835 + 0.99 * dy];
      bag.add('fine', at(decal(1.56, 0.012, W[3]), ...side(0), 0, { ry: (sx * Math.PI) / 2 }));
      for (const z of [-0.7, 0, 0.7]) for (const dy of [0.085, -0.085]) bag.add('fine', flat(at(new THREE.CircleGeometry(0.017, 5), ...side(dy), z, { ry: (sx * Math.PI) / 2 }), IRON));
      for (const sz of [1, -1]) {
        const ry = sz > 0 ? 0 : Math.PI, z = sz * 0.838;
        bag.add('fine', at(decal(0.05, 0.3, IRON), sx * 0.5, 0.84, z, { ry }), nailHeads([[sx * 0.5, 0.93, 0], [sx * 0.5, 0.75, 0]], { r: 0.014, color: '#8B939C' }).map((g) => at(g, 0, 0, z + sz * 0.002, { ry })));
      }
      bag.add('fine', p(at(lathe([[0.041, -0.07], [0.048, 0], [0.041, 0.07]], 6), sx * 0.24, 0.76, 1.7, { rz: Math.PI / 2 }), ROPE, 0.04));
      bag.add('fine', moved(grassClump(4 + sx, 0.24), sx * 0.8, 0, 0.16));
    }
    for (const sz of [1, -1]) bag.add('fine', at(decal(1.06, 0.012, W[3]), 0, 0.84, sz * 0.8385, { ry: sz > 0 ? 0 : Math.PI }));
    const drape = [[-0.5, 0.95], [-0.585, 1.006], [-0.648, 0.99], [-0.618, 0.74]];
    bag.add('fine', p(sheet(2, 3, (u, v) => {
      const [x, y] = drape[Math.round(v * 3)];
      return [x - (v === 1 ? Math.sin(u * Math.PI) * 0.012 : 0), y + (v === 1 ? Math.sin(u * Math.PI * 2) * 0.02 : 0), lerp(0.12, 0.56, u)];
    }, { both: true }), PAL.cloth.mint, 0.1));
    if (icon !== 'farmer') {
      for (let i = 0; i < 5; i++) {
        // 밀단: 뾰족한 밑동은 짐칸 안에, 퍼진 이삭 쪽은 뒤판 위로 내민다
        const a = V3(0.3 + (i - 2) * 0.02, 0.8, -0.3), b = V3(0.3 + (i - 2) * 0.075, 1.07 + (i % 2) * 0.05, -1.0);
        bag.add('fine', p(along(new THREE.ConeGeometry(0.05, a.distanceTo(b), 4).rotateX(Math.PI), a, b), PAL.wheat[i % 4], 0.12, i));
      }
      bag.add('fine', flat(facing(torus(0.085, 0.016, 6, 3), V3(0.3, 0.925, -0.62), V3(0, 0.36, -0.93)), ROPE));
    }
    bag.add('fine', stick(V3(0.44, 0.75, 0.72), V3(0.5, 1.22, -0.98), 0.035, W[1]), flat(at(new THREE.BoxGeometry(0.2, 0.035, 0.13), 0.505, 1.2, -1.02, { rx: 0.3 }), IRON));
    bag.add('fine', p(at(cbox(0.2, 0.12, 0.15, 0.035), 0.7, 0.05, 0.4, { ry: 0.2 }), PAL.stone[1], 0.12, 3));
    return { bag, data: { anchor: 1.7, size: [1.7, 2.6] } };
  },
};

let blades = null;
function bladeGeo() {
  if (blades) return blades;
  const list = [p(at(drum(0.2, 0.2, 0.22, { seg: 8, bevel: 0.05 }), 0, 0, 0, { rx: Math.PI / 2 }), '#6F4526', 0.04)];
  for (let i = 0; i < 4; i++) {
    const arm = [bar(V3(0, 0.1, 0), V3(0, 2.75, 0), 0.1, W[3], 0.09)];
    arm.push(bar(V3(0.62, 0.75, 0.02), V3(0.62, 2.65, 0.02), 0.05, W[1], 0.05));
    for (let k = 0; k < 4; k++) arm.push(bar(V3(0, 0.85 + k * 0.58, 0.02), V3(0.64, 0.85 + k * 0.58, 0.02), 0.05, W[1], 0.05));
    arm.push(p(sheet(1, 3, (u, v) => [0.05 + u * 0.56, 0.78 + v * 1.86, -0.01 + Math.sin(v * Math.PI) * 0.03], { both: true }), '#F6EBD2', 0.08, i));
    for (const g of arm) list.push(at(g, 0, 0, 0, { rz: (i / 4) * TAU }));
  }
  blades = merge(list);
  return blades;
}

export const PROP_NAMES = Object.keys(PROPS);
export function buildProp(name, opts = {}) {
  const make = PROPS[name] ?? PROPS.crate;
  const key = `prop:${PROPS[name] ? name : 'crate'}:${opts.island ?? ''}:${opts.text ?? ''}:${opts.icon ?? ''}`;
  const group = finish(key, () => {
    const out = make(opts ?? {});
    out.data = { name: PROPS[name] ? name : 'crate', ...out.data };
    return out;
  });
  return group;
}

// ── 효과 모형 ─────────────────────────────────────────────────────────
// 하트·별·동전·말풍선은 가운데가 원점(말풍선은 꼬리 끝), 상자와 구름은 바닥 가운데.
function extruded(shape, depth, bevel, size) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5, steps: 1 });
  g.center();
  g.computeBoundingBox();
  const k = size / (g.boundingBox.max.x - g.boundingBox.min.x);
  g.scale(k, k, k);
  return g;
}
const puff = (x, y, z, r, w = 9, h = 6) => at(orb(r, w, h), x, y, z);
const EFFECTS = {
  heart() {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.15, -0.34, -0.62, -0.06, -0.62, 0.28);
    s.bezierCurveTo(-0.62, 0.56, -0.38, 0.72, -0.2, 0.72);
    s.bezierCurveTo(-0.08, 0.72, 0, 0.62, 0, 0.5);
    s.bezierCurveTo(0, 0.62, 0.08, 0.72, 0.2, 0.72);
    s.bezierCurveTo(0.38, 0.72, 0.62, 0.56, 0.62, 0.28);
    s.bezierCurveTo(0.62, -0.06, 0.15, -0.34, 0, -0.5);
    const bag = new Bag();
    bag.add('shiny', paint(extruded(s, 0.2, 0.16, 0.52), '#F0627A', { shade: 0.2, jitter: 0, top: '#FF8FA3' }));
    bag.add('shiny', flat(at(orb(1, 6, 4), -0.11, 0.1, 0.11, { s: [0.06, 0.04, 0.02], rz: 0.6 }), '#FFE1E6'));
    return { bag, data: { billboard: true, anchor: 0.4 } };
  },
  star() {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.44 : 1;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    const bag = new Bag();
    bag.add('shiny', paint(extruded(s, 0.22, 0.2, 0.56), '#F6C445', { shade: 0.2, jitter: 0, top: '#FFE08A' }));
    return { bag, data: { billboard: true, anchor: 0.4 } };
  },
  coin() {
    const bag = new Bag();
    bag.add('shiny', paint(at(drum(0.24, 0.24, 0.07, { seg: 16, bevel: 0.025 }), 0, 0, 0, { rx: Math.PI / 2 }), '#F6C445', { shade: 0.16, jitter: 0 }));
    for (const s of [1, -1]) {
      bag.add('shiny', paint(at(torus(0.18, 0.018, 16, 4), 0, 0, s * 0.036), '#E0A62C', { shade: 0, jitter: 0 }));
      bag.add('shiny', paint(at(cbox(0.06, 0.2, 0.02, 0.008), 0, 0, s * 0.04), '#E0A62C', { shade: 0, jitter: 0 }));
    }
    return { bag, data: { billboard: false, anchor: 0.4, spin: 5, axis: 'y' } };
  },
  box() {
    const bag = new Bag();
    bag.add('solid', crateParts(0.56, 0.4, 0.46, { lid: true, seed: 1 }));
    return { bag, data: { billboard: false, anchor: 0.6 } };
  },
  cloud() {
    const bag = new Bag();
    for (const [x, y, z, r] of [[0, 0.42, 0, 0.44], [-0.5, 0.32, 0.04, 0.32], [0.52, 0.3, -0.03, 0.34], [-0.2, 0.55, -0.1, 0.3], [0.25, 0.56, 0.08, 0.3], [0.9, 0.24, 0.02, 0.2], [-0.86, 0.24, 0, 0.2]]) bag.add('solid', paint(puff(x, y, z, r), '#FFFFFF', { shade: 0.14, jitter: 0, top: '#FFFFFF' }));
    return { bag, data: { billboard: false, anchor: 1.0 } };
  },
  // 말풍선(점 셋)
  'bubble-talk'() {
    const bag = new Bag();
    // 꼬리 끝이 원점(머리 바로 위)에 오고, 몸통은 꼬리 바로 위에 얹힌다. 뒤에 한 겹 더 큰 판을 대서 밝은 하늘 앞에서도 테두리가 보인다.
    bag.add('solid', flat(at(orb(1, 14, 8), 0.05, 0.58, -0.05, { s: [0.66, 0.46, 0.08] }), BUBBLE_RIM));
    bag.add('solid', flat(at(new THREE.ConeGeometry(0.17, 0.4, 6), 0.05, 0.17, -0.05, { rz: Math.PI - 0.25, s: [1, 1, 0.3] }), BUBBLE_RIM));
    bag.add('solid', paint(at(orb(1, 14, 8), 0.05, 0.58, 0, { s: [0.62, 0.42, 0.14] }), '#FFFFFF', { shade: 0.06, jitter: 0 }));
    bag.add('solid', paint(at(new THREE.ConeGeometry(0.13, 0.34, 6), 0.045, 0.19, 0, { rz: Math.PI - 0.25, s: [1, 1, 0.5] }), '#FFFFFF', { shade: 0, jitter: 0 }));
    for (let i = -1; i <= 1; i++) bag.add('solid', flat(at(orb(1, 7, 4), 0.05 + i * 0.24, 0.58, 0.135, { s: [0.07, 0.07, 0.03] }), PAL.ink));
    return { bag, data: { billboard: true, anchor: 1.02, slot: V3(0.05, 0.58, 0.2) } };
  },
  // 생각 풍선(필요한 것을 담는 빈 풍선)
  'bubble-need'() {
    const bag = new Bag();
    const white = (g) => paint(g, '#FFFFFF', { shade: 0.06, jitter: 0 });
    // 작은 방울 둘이 원점(머리 바로 위)에서 시작해 구름으로 이어진다. 구름은 머리 바로 위에 온다.
    const rim = (g) => flat(g, BUBBLE_RIM);
    const cx = 0.06, cy = 0.74;
    bag.add('solid', rim(at(orb(1, 14, 8), cx, cy, -0.06, { s: [0.6, 0.48, 0.08] })));
    bag.add('solid', white(at(orb(1, 14, 8), cx, cy, 0, { s: [0.56, 0.44, 0.14] })));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.3;
      bag.add('solid', rim(at(orb(1, 8, 5), cx + Math.cos(a) * 0.46, cy + Math.sin(a) * 0.34, -0.07, { s: [0.24, 0.23, 0.07] })));
      bag.add('solid', white(at(orb(1, 8, 5), cx + Math.cos(a) * 0.46, cy + Math.sin(a) * 0.34, -0.01, { s: [0.2, 0.19, 0.12] })));
    }
    for (const [x, y, r] of [[0.08, 0.235, 0.1], [0.01, 0.07, 0.062]]) {
      bag.add('solid', rim(at(orb(1, 8, 5), x, y, -0.05, { s: [r + 0.035, r + 0.03, 0.05] })));
      bag.add('solid', white(at(orb(1, 8, 5), x, y, 0, { s: [r, r * 0.92, r * 0.65] })));
    }
    // 가운데 느낌표(필요한 것이 있다는 표시). 물건을 넣고 싶으면 userData.slot 자리에 놓으면 가려진다.
    bag.add('solid', flat(at(cbox(0.1, 0.3, 0.04, 0.035), cx, cy + 0.08, 0.13), '#EC7B3C'));
    bag.add('solid', flat(at(orb(1, 7, 4), cx, cy - 0.18, 0.13, { s: [0.06, 0.06, 0.03] }), '#EC7B3C'));
    return { bag, data: { billboard: true, anchor: 1.3, slot: V3(cx, cy - 0.18, 0.18) } };
  },
};
// 마을 만들기에서 주민이 바라는 것 다섯. 가운데가 원점, 너비 0.6쯤, 앞이 +z(말풍선 속과 아쉬운 것 팻말이 함께 쓴다)
const WISH = {
  // 배움: 펼친 책
  learn: () => [1, -1].flatMap((s) => [
    p(at(cbox(0.33, 0.44, 0.05, 0.02), s * 0.16, -0.02, 0, { ry: -s * 0.35 }), '#3F78BC', 0.06),
    p(at(cbox(0.3, 0.39, 0.05, 0.02), s * 0.155, 0, 0.035, { ry: -s * 0.35 }), '#FFFDF6', 0.04),
    ...[0.1, 0.02, -0.06].map((y, i) => flat(at(new THREE.PlaneGeometry(i === 2 ? 0.12 : 0.19, 0.03), s * 0.165, y, 0.066, { ry: -s * 0.35 }), '#8FA3AD')),
  ]),
  // 건강: 초록 십자
  health: () => [p(cbox(0.54, 0.19, 0.12, 0.04), '#3C9160', 0.08), p(cbox(0.19, 0.54, 0.12, 0.04), '#3C9160', 0.08)],
  // 즐거움: 빨간 풍선
  joy: () => [
    p(at(orb(0.23, 14, 10), 0, 0.1, 0, { s: [0.95, 1.12, 0.6] }), PAL.cloth.red, 0.22),
    flat(at(orb(0.05, 7, 5), -0.09, 0.2, 0.13, { s: [0.8, 1.2, 0.3], rz: -0.4 }), '#FFE1E6'),
    p(at(new THREE.ConeGeometry(0.05, 0.07, 6), 0, -0.18, 0), darker(PAL.cloth.red, 0.8), 0.06),
    flat(at(new THREE.BoxGeometry(0.018, 0.16, 0.018), 0.015, -0.28, 0, { rz: 0.18 }), PAL.ink),
  ],
  // 일자리: 망치
  work: () => [
    p(at(cbox(0.085, 0.52, 0.08, 0.025), 0, -0.05, 0), W[0], 0.1),
    p(at(cbox(0.34, 0.16, 0.14, 0.035), -0.02, 0.2, 0), '#6B7A86', 0.16),
    p(at(cbox(0.06, 0.2, 0.17, 0.02), -0.2, 0.2, 0), '#4A5661', 0.1),
  ].map((g) => at(g, 0, 0, 0, { rz: -0.6 })),
  // 편리함: 장바구니
  ease: () => [
    p(at(cbox(0.13, 0.3, 0.09, 0.04), -0.09, 0.08, -0.02, { rz: 0.25 }), '#E3AE6A', 0.12),
    p(at(orb(0.1, 9, 6), 0.09, 0.05, 0), PAL.cloth.red, 0.16),
    p(at(lathe([[0.001, 0], [0.19, 0], [0.26, 0.26], [0.23, 0.26], [0.001, 0.2]], 14), 0, -0.27, 0, { s: [1, 1, 0.5] }), '#C98F3B', 0.16),
    flat(at(torus(0.255, 0.026, 16, 5), 0, -0.01, 0, { rx: Math.PI / 2, s: [1, 0.5, 1] }), '#9C6A24'),
    flat(at(torus(0.22, 0.026, 14, 5, Math.PI), 0, 0, 0, { s: [1, 1.15, 1] }), '#9C6A24'),
  ],
};
// 1차시의 건물 열여섯이 주는 것: 특산물 모형을 앞에서 잘 보이게 돌려 말풍선 크기로 줄인다. 두께는 납작하게 눌러 풍선에 파묻히지 않게 한다
const fit = (parts, turn = {}, size = 0.6) => {
  const list = parts.map((g) => at(g, 0, 0, 0, turn));
  const box = new THREE.Box3();
  for (const g of list) box.union(new THREE.Box3().setFromBufferAttribute(g.attributes.position));
  const [c, d] = [box.getCenter(V3()), box.getSize(V3())];
  const k = size / Math.max(d.x, d.y);
  return list.map((g) => at(g.translate(-c.x, -c.y, -box.min.z), 0, 0, -0.05, { s: [k, k, Math.min(k, 0.2 / d.z)] }));
};
const star = (r, x, y, z, color = PAL.cloth.yellow) => poly([[x, y, z + r * 0.3], ...Array.from({ length: 11 }, (_, i) => [x + Math.sin((i * Math.PI) / 5) * r * (i % 2 ? 0.46 : 1), y + Math.cos((i * Math.PI) / 5) * r * (i % 2 ? 0.46 : 1), z])], color);
const thing = (icon, turn, size) => () => fit(itemBag(icon).solid, turn, size);
Object.assign(WISH, {
  lunch: thing('lunchbox', { rx: 0.95 }, 0.66), ranch: thing('blanket', { rx: 0.35, ry: -0.3 }), clinic: WISH.health, orchard: thing('farmer', { rx: 0.45 }),
  garden: thing('flowerpot', { rx: 0.1 }, 0.66), weave: thing('tshirt', { rx: Math.PI / 2 }), pool: thing('lifeguard', { rx: Math.PI / 2 }, 0.62),
  starlab: () => [...thing('scientist', {}, 0.6)(), star(0.17, -0.19, 0.18, 0.08), star(0.1, 0.24, -0.16, 0.08)],
  bike: thing('bicycle', { ry: 0 }, 0.7), camp: thing('campchair', { rx: 0.2, ry: 0.5 }, 0.62), hall: thing('musician', {}, 0.68), plaza: thing('festival', {}, 0.6),
  library: thing('picturebook', { rx: 1.35 }, 0.6), dogpark: thing('dogtoy', { rx: 0.8 }, 0.66), wood: WISH.work, bus: thing('busdriver', { rx: 0.15 }, 0.7),
});
export const wishIcon = (name, s = 1) => (WISH[name] ?? WISH.learn)().map((g) => at(g, 0, 0, 0, { s }));
for (const name of Object.keys(WISH)) {
  EFFECTS[`wish-${name}`] = () => {
    const bag = new Bag();
    for (const [grow, z, color] of [[0.05, -0.05, BUBBLE_RIM], [0, 0, '#FFFFFF']]) {
      bag.add('solid', flat(at(orb(1, 18, 10), 0, 0.66, z, { s: [0.5 + grow, 0.47 + grow, 0.12] }), color));
      bag.add('solid', flat(at(new THREE.ConeGeometry(0.13 + grow, 0.32 + grow, 8), 0, 0.17 - grow * 0.4, z, { rz: Math.PI, s: [1, 1, 0.4] }), color));
    }
    bag.add('solid', wishIcon(name, 1.12).map((g) => at(g, 0, 0.67, 0.16)));
    return { bag, data: { billboard: true, anchor: 1.2 } };
  };
}
export const EFFECT_NAMES = Object.keys(EFFECTS);
export function buildEffect(name) {
  const key = EFFECTS[name] ? name : 'star';
  return finish(`effect:${key}`, () => {
    const out = EFFECTS[key]();
    out.data = { name: key, ...out.data };
    return out;
  }, { cast: false });
}
