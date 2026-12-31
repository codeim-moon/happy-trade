// 1차시 '마을 만들기'의 건물 열여섯(특산물 하나에 건물 하나). 도시락 공장·양 목장·과수원은 일터 그대로, 병원은 여기, 나머지 열둘은 town-set.mjs와 town-more.mjs.
// 옛 마을 화면에서 쓰던 학교·공장·상점·공원 모형도 남아 있다(그 화면은 12-30에 지웠다).
// 모두 바닥 가운데가 원점, 앞이 +z, 차지하는 땅은 6.4 x 6 안쪽.
import { THREE, PAL, MAT, orb, drum, torus, lathe, at, paint, lerp } from '../kit.mjs';
import { cbox, sheet, Bag, finish, tiledRoof, plank, post, rope, litWindow, stoneRing, lantern, TAU, produce, pottedPlant, basket, bloom, leafClump, wallBox, decal, grassClump, curtains, shadeBand, nailHeads } from './parts.mjs';
import { itemBag, crateParts } from './items.mjs';
import { wishIcon } from './props.mjs';
import { TOWN_SET, W, IRON, WHITE, V3, p, flat, moved, darker, gableFront, bench, tinted } from './town-set.mjs';
import { TOWN_MORE } from './town-more.mjs';
import { WORKSHOP, bar, cottage, cottageFine, door, doorMat, chimney, aFrameSign, dressedWindow, windowHood, fineCrate, flowerBox } from './buildings.mjs';

const GREEN = '#3C9160';

// 초록 십자(병원 표시). 가운데가 원점, 앞이 +z
const cross = (s, t = 0.1) => [p(cbox(s, s * 0.34, t, 0.03), GREEN, 0.08), p(cbox(s * 0.34, s, t, 0.03), GREEN, 0.08)];
// 일터로 쓰는 건물을 그대로 마을에 세운다
const works = (kind, island, icon, name, more) => (bag) => {
  const { extra, ...data } = WORKSHOP[kind](bag, island, icon);
  return { data: { size: [6, 5], ...data, name, ...more }, extra };
};
// 지붕에 널어 말리는 커다란 조각 이불. 병원도 지붕이 푸른색이라 멀리서는 이것으로 양 목장을 알아본다
function airedQuilt(bag, ridge) {
  const nu = 15, nv = 18, cloth = [PAL.cloth.red, PAL.cloth.yellow, WHITE, PAL.cloth.mint, PAL.cloth.pink];
  const fall = (u, v) => {
    const z = lerp(-0.7, 1.95, v), puff = Math.abs(Math.sin(u * 5 * Math.PI) * Math.sin(v * 6 * Math.PI)) * 0.09;
    return [lerp(-0.32, 1.92, u) + Math.sin(v * 7) * 0.03, ridge + 0.5 - Math.hypot(z, 0.16) * 1.045 + puff + 0.11 * Math.exp(-((z / 0.35) ** 2)), z];
  };
  const edge = (i, n) => i === 0 || i === n - 1;
  bag.add('solid', tinted(nu, nv, fall, (i, j) => (edge(i, nu) || edge(j, nv) ? PAL.cloth.red : cloth[(((i / 3) | 0) * 2 + ((j / 3) | 0)) % 5]), { both: true, shade: 0.12 }));
}

export const TOWN = {
  lunch: works('factory', 'A', 'lunchbox', 'lunch'),
  ranch(bag) {
    const made = works('ranch', 'B', 'blanket', 'ranch')(bag);
    airedQuilt(bag, made.data.anchor - 0.9);
    return made;
  },
  orchard: works('orchard', 'D', 'farmer', 'orchard', { trees: [['fruit', 3.05, 1.5, 0.4], ['fruit', -2.95, -1.9, 0.44], ['fruit', 3.0, -1.7, 0.42]] }), // 귤나무가 있어야 과수원으로 보인다
  ...TOWN_SET,
  ...TOWN_MORE,
  school: works('school', 'A', 'picturebook', 'school'),
  factory: works('factory', 'B', 'crate', 'factory'),

  // 병원: 푸른 지붕의 흰 집. 가운데에 박공 현관이 나오고 초록 십자가 걸렸다
  clinic(bag) {
    const frame = darker(PAL.cloth.mint, 0.74), roof = PAL.roof.B, zMain = -0.8;
    const main = new Bag();
    const c = cottage(main, { w: 5.0, d: 2.9, wallH: 2.5, rise: 2.1, over: 0.45, side: 0.4, colors: roof, seed: 61, tone: 2, cols: 9, rows: 5, frame });
    cottageFine(main, c, { seed: 61, clear: [-1.8, 1.8] });
    const fz = 1.48;
    for (const s of [1, -1]) {
      main.place(litWindow(0.8, 1.05, { frame: WHITE, sillColor: WHITE }), s * 1.93, c.y0 + 1.42, fz);
      main.add('fine', moved(curtains(0.8, 1.05, PAL.cloth.mint), s * 1.93, c.y0 + 1.42, fz), moved(windowHood(0.8, 1.05, roof[1]), s * 1.93, c.y0 + 1.42, fz));
      main.place(flowerBox(0.95, 60 + s), s * 1.93, c.y0 + 0.62, fz + 0.24);
      dressedWindow(main, s * 2.53, c.y0 + 1.4, 0, (s * Math.PI) / 2, { frame, shut: PAL.cloth.mint, span: 1.27, y0: c.y0, y1: c.y1, seed: 63 + s });
    }
    const smoke = chimney(main, -1.55, -0.55, c.roofY(-0.55) - 0.4, c.ridgeY + 0.75, { w: 0.6 });
    bag.place(main, 0, 0, zMain);
    // 현관
    const e = gableFront(bag, 0.8, { len: 2.5, wide: 2.3, wallH: 2.4, rise: 1.55, over: 0.4, side: 0.28, colors: roof, seed: 67, tone: 2, cols: 5, rows: 4, frame });
    const z = e.fz + 0.03;
    door(bag, 0, e.y0, z, { w: 1.15, h: 1.75, color: PAL.cloth.mint, frame: WHITE, steps: 2 });
    for (const s of [1, -1]) {
      bag.put('glow', at(new THREE.PlaneGeometry(0.34, 0.62), s * 0.29, e.y0 + 1.2, z + 0.079), PAL.glow, { shade: 0.1, jitter: 0 });
      bag.add('fine', flat(at(wallBox(0.34, 0.035, 0.02), s * 0.29, e.y0 + 1.2, z + 0.09), WHITE), flat(at(wallBox(0.035, 0.62, 0.02), s * 0.29, e.y0 + 1.2, z + 0.09), WHITE));
      bag.place(lantern(0.9), s * 0.93, e.y0 + 2.0, z + 0.16);
    }
    // 박공의 둥근 십자 간판
    const y = e.y1 + 0.3;
    bag.add('solid', p(at(drum(0.6, 0.6, 0.16, { seg: 22, bevel: 0.04 }), 0, y, z + 0.12, { rx: Math.PI / 2 }), frame, 0.08), p(at(drum(0.5, 0.5, 0.1, { seg: 22, bevel: 0.03 }), 0, y, z + 0.2, { rx: Math.PI / 2 }), WHITE, 0.04));
    bag.add('solid', moved(cross(0.66, 0.1), 0, y, z + 0.27));
    bag.add('fine', moved(doorMat(GREEN, 0.9), 0, 0.02, z + 1.02));
    // 기다리는 의자, 바퀴 의자, 길가의 십자 팻말과 화분
    bag.add('solid', moved(bench(1), -1.95, 0, 1.55, { ry: 0.12 }));
    const chair = [];
    for (const s of [1, -1]) {
      chair.push(flat(at(torus(0.3, 0.035, 16, 5), s * 0.27, 0.32, 0, { ry: Math.PI / 2 }), IRON), flat(at(torus(0.1, 0.03, 10, 4), s * 0.22, 0.12, 0.4, { ry: Math.PI / 2 }), IRON));
      for (let k = 0; k < 4; k++) chair.push(flat(at(new THREE.BoxGeometry(0.012, 0.58, 0.012), s * 0.27, 0.32, 0, { rx: (k * Math.PI) / 4 }), PAL.metal[2]));
      chair.push(bar(V3(s * 0.23, 0.42, 0.3), V3(s * 0.23, 0.42, -0.22), 0.045, PAL.metal[0]), bar(V3(s * 0.23, 0.42, -0.22), V3(s * 0.23, 1.02, -0.34), 0.045, PAL.metal[0]), bar(V3(s * 0.23, 0.66, 0.22), V3(s * 0.23, 0.66, -0.26), 0.06, W[1]), bar(V3(s * 0.23, 0.42, 0.28), V3(s * 0.2, 0.14, 0.42), 0.04, PAL.metal[0]));
    }
    chair.push(p(at(cbox(0.44, 0.08, 0.46, 0.03), 0, 0.45, 0.04), PAL.cloth.navy, 0.1), p(at(cbox(0.44, 0.44, 0.06, 0.025), 0, 0.75, -0.27, { rx: -0.2 }), PAL.cloth.navy, 0.12));
    bag.add('solid', moved(chair, 1.75, 0, 1.6, { ry: -0.55 }));
    bag.add('solid', post(0.06, 1.7, { color: WHITE, seg: 8 }).translate(2.65, 0.85, 1.95), p(at(cbox(0.72, 0.72, 0.12, 0.06), 2.65, 1.85, 1.95), WHITE, 0.06), moved(cross(0.46, 0.06), 2.65, 1.85, 2.03));
    bag.add('solid', pottedPlant(4, { s: 1.15 }).map((g) => at(g, -0.98, 0, z + 0.4)), pottedPlant(7, { s: 1.15 }).map((g) => at(g, 0.98, 0, z + 0.4)));
    bag.add('fine', [-2.75, 2.3, -1.2].flatMap((x, i) => moved(grassClump(i + 4, 0.26), x, 0, i === 2 ? 1.3 : 1.05)));
    return { data: { anchor: 5.4, size: [5.9, 5.3], door: V3(0, 0, 3.2), smoke: [smoke.add(V3(0, 0, zMain))], name: 'clinic' } };
  },

  // 상점: 줄무늬 차양 아래 물건과 과일을 늘어놓은 박공집
  shop(bag) {
    const frame = W[1];
    const c = gableFront(bag, -0.55, { len: 3.7, wide: 4.7, wallH: 2.75, rise: 2.35, over: 0.35, side: 0.28, colors: PAL.roof.D, seed: 71, tone: 0, cols: 7, rows: 6, frame });
    const z = c.fz + 0.03, y0 = c.y0;
    door(bag, 0, y0, z, { w: 1.05, h: 1.85, color: '#5C7FA6', frame: W[3], steps: 2 });
    bag.put('glow', at(new THREE.PlaneGeometry(0.62, 0.6), 0, y0 + 1.32, z + 0.079), PAL.glow, { shade: 0.1, jitter: 0 });
    // 넓은 진열창과 그 앞 선반의 물건
    const goods = [['lunchbox', 'soap'], ['flowerpot', 'dogtoy']];
    [-1.5, 1.5].forEach((x, i) => {
      bag.place(litWindow(1.25, 1.2, { frame: W[3], sill: false }), x, y0 + 1.35, z);
      bag.add('solid', p(at(cbox(1.6, 0.1, 0.46, 0.03), x, y0 + 0.62, z + 0.24), W[2], 0.08));
      for (const s of [1, -1]) bag.add('solid', bar(V3(x + s * 0.6, y0 + 0.28, z + 0.03), V3(x + s * 0.6, y0 + 0.58, z + 0.36), 0.07, W[3]));
      goods[i].forEach((name, k) => bag.place(itemBag(name), x + (k ? 0.36 : -0.36), y0 + 0.67, z + 0.25, { s: 1.15, ry: k ? -0.25 : 0.25 }));
    });
    // 차양: 붉은 줄과 흰 줄, 앞 끝은 물결 모양
    const n = 11, aw = 5.0, sw = aw / n, ya = y0 + 2.62, yb = y0 + 2.12, out = 1.25;
    for (let i = 0; i < n; i++) {
      const color = i % 2 ? WHITE : PAL.cloth.red, x0 = -aw / 2 + i * sw;
      bag.add('solid', p(sheet(1, 4, (u, v) => [x0 + u * sw, lerp(ya, yb, v) + Math.sin(v * Math.PI) * 0.07, z + 0.05 + v * out], { both: true }), color, 0.1, i));
      bag.add('solid', p(sheet(3, 1, (u, v) => [x0 + u * sw, yb - v * (0.14 + 0.12 * Math.sin(u * Math.PI)), z + 0.05 + out + v * 0.02], { both: true }), color, 0.06, i));
    }
    bag.add('solid', bar(V3(-aw / 2, ya + 0.03, z + 0.05), V3(aw / 2, ya + 0.03, z + 0.05), 0.12, W[3]));
    for (const s of [1, -1]) {
      bag.add('solid', bar(V3(s * 2.38, y0 + 1.5, z), V3(s * 2.38, yb + 0.02, z + out - 0.05), 0.07, IRON));
      bag.place(lantern(0.95), s * 0.86, yb - 0.02, z + 0.62);
    }
    bag.add('fine', at(shadeBand(4.4, 0.5, c.wall, 0.62), 0, ya - 0.28, z - 0.02));
    // 박공 간판: 나무 판 위의 장바구니
    const ys = c.y1 + 0.2;
    bag.add('solid', p(at(cbox(1.7, 1.15, 0.1, 0.05), 0, ys + 0.5, z + 0.1), '#F3E6C8', 0.06));
    for (const s of [1, -1]) bag.add('solid', p(at(cbox(0.12, 1.25, 0.16, 0.035), s * 0.85, ys + 0.5, z + 0.12), W[3], 0.08), p(at(cbox(1.9, 0.12, 0.18, 0.035), 0, ys + 0.5 + s * 0.6, z + 0.12), W[3], 0.08));
    const sign = [...basket(0.4, 0.36, { seg: 12 }), flat(at(torus(0.37, 0.04, 12, 5, Math.PI), 0, 0.34, 0), PAL.wheat[3])];
    [['apple', PAL.cloth.red, -0.18], ['orange', '#F7901E', 0.05], ['leaf', PAL.leaf[2], 0.24]].forEach(([, color, x], i) => sign.push(p(at(orb(0.15, 9, 6), x, 0.4, 0.05 - i * 0.05), color, 0.2, i)));
    bag.add('solid', moved(sign, 0, ys + 0.06, z + 0.42, { s: 1.1 }), p(at(cbox(1.3, 0.09, 0.7, 0.03), 0, ys + 0.04, z + 0.42), W[2], 0.08));
    // 문 옆의 과일 상자: 뒤가 높은 받침 위에 기울여 놓는다
    const fruit = [['orange', -2.0], ['apple', -1.15], ['cabbage', 1.15], ['lemon', 2.0]];
    fruit.forEach(([kind, x], i) => {
      bag.add('solid', moved(crateParts(0.78, 0.4, 0.66, { seed: i + 2 }), x, 0.16, z + 1.0, { rx: 0.3 }), moved(produce(kind, 0.66, 0.54, { seed: i + 5, max: 12 }), x, 0.5, z + 1.11, { rx: 0.3 }));
      bag.add('solid', p(at(cbox(0.76, 0.34, 0.2, 0.03), x, 0.17, z + 0.74), W[i % 3], 0.1));
      bag.add('fine', at(decal(0.2, 0.13, WHITE), x + 0.2, 0.3, z + 1.42), at(decal(0.12, 0.025, PAL.cloth.red), x + 0.2, 0.3, z + 1.425));
    });
    bag.place(aFrameSign('D'), 2.62, 0, z + 1.75, { ry: -0.3 });
    bag.add('fine', moved(fineCrate(0.6, 0.42, 0.5, 2), -2.55, 0, z + 0.2), moved(doorMat(PAL.cloth.red, 0.9), 0, 0.02, z + 1.1), nailHeads([[-0.7, ys + 0.95], [0.7, ys + 0.95], [-0.7, ys + 0.1], [0.7, ys + 0.1]].map(([x, y]) => [x, y, z + 0.155]), { r: 0.03 }));
    const smoke = chimney(bag, 1.3, -1.35, c.y1 + 0.5, c.ridgeY + 0.45, { w: 0.6 });
    return { data: { anchor: 6.4, size: [5.7, 5.6], door: V3(0, 0, z + 1.9), smoke: [smoke], name: 'shop' } };
  },

  // 공원: 분수를 둘러싼 놀이터. 그네, 미끄럼틀, 긴 의자, 꽃 울타리. 나무 두 그루(trees)는 isle.mjs가 심는다
  park(bag) {
    // 흙 마당과 둘레 돌
    bag.put('solid', at(new THREE.CylinderGeometry(2.05, 2.15, 0.08, 28), 0, 0.05, 0.35, { s: [1.18, 1, 0.95] }), PAL.sand[1], { shade: 0.05, jitter: 0.03 });
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU;
      if (Math.sin(a) > 0.93) continue; // 앞 드나드는 곳
      bag.add('solid', p(at(cbox(0.4, 0.17, 0.2, 0.05), Math.cos(a) * 2.5, 0.08, 0.35 + Math.sin(a) * 2.02, { ry: -a + Math.PI / 2 }), PAL.stone[i % 3], 0.14, i));
    }
    // 분수
    bag.add('solid', p(at(lathe([[0.001, 0], [0.98, 0], [1.02, 0.1], [0.94, 0.16], [0.94, 0.4], [1.06, 0.46], [1.06, 0.56], [0.86, 0.56], [0.84, 0.36], [0.001, 0.36]], 26), 0, 0.06, 0.35), PAL.stone[2], 0.16));
    bag.add('solid', p(at(lathe([[0.26, 0], [0.16, 0.12], [0.13, 0.5], [0.2, 0.62], [0.5, 0.74], [0.54, 0.84], [0.44, 0.84], [0.001, 0.78]], 18), 0, 0.42, 0.35), PAL.stone[0], 0.16), p(at(lathe([[0.1, 0], [0.07, 0.16], [0.13, 0.24], [0.001, 0.36]], 12), 0, 1.2, 0.35), PAL.stone[2], 0.12));
    for (const [r, y] of [[0.85, 0.53], [0.45, 1.235]]) bag.add('shiny', p(at(new THREE.CircleGeometry(r, 24), 0, y, 0.35, { rx: -Math.PI / 2 }), '#7FD0DC', 0.02));
    // 그네 틀
    const sx = -2.0, sz = -1.45;
    for (const s of [1, -1]) for (const k of [1, -1]) bag.add('solid', bar(V3(sx + s * 1.0, 0, sz + k * 0.62), V3(sx + s * 0.92, 2.34, sz + k * 0.04), 0.12, PAL.cloth.red));
    for (const s of [1, -1]) bag.add('solid', bar(V3(sx + s * 0.98, 0.7, sz - 0.42), V3(sx + s * 0.98, 0.7, sz + 0.42), 0.07, PAL.cloth.red));
    bag.add('solid', bar(V3(sx - 1.08, 2.36, sz), V3(sx + 1.08, 2.36, sz), 0.14, PAL.cloth.yellow));
    // 미끄럼틀: 지붕 있는 망루, 뒤 사다리, 앞으로 휘어 내려오는 판
    const tx = 1.95, tz = -1.45;
    for (const a of [1, -1]) for (const b of [1, -1]) bag.add('solid', post(0.07, 2.75, { color: W[1], seg: 8 }).translate(tx + a * 0.52, 1.37, tz + b * 0.45));
    for (let i = 0; i < 4; i++) bag.add('solid', plank(1.2, 0.08, 0.25, i).translate(tx, 1.36, tz - 0.4 + i * 0.27));
    for (const a of [1, -1]) for (const y of [1.72, 2.0]) bag.add('solid', bar(V3(tx + a * 0.52, y, tz - 0.45), V3(tx + a * 0.52, y, tz + 0.45), 0.07, PAL.cloth.sky));
    bag.add('solid', moved(tiledRoof({ width: 1.55, run: 0.8, rise: 0.62, cols: 4, rows: 3, colors: PAL.roof.A, seed: 81, thick: 0.1, ridgeSize: 0.7 }), tx, 3.36, tz));
    for (const s of [1, -1]) bag.add('solid', bar(V3(tx + s * 0.26, 0, tz - 0.95), V3(tx + s * 0.26, 1.6, tz - 0.48), 0.07, W[3]));
    for (let i = 0; i < 4; i++) bag.add('solid', bar(V3(tx - 0.26, 0.28 + i * 0.32, tz - 0.87 + i * 0.094), V3(tx + 0.26, 0.28 + i * 0.32, tz - 0.87 + i * 0.094), 0.06, W[0]));
    const path = (v) => [lerp(1.4, 0.2, v < 0.86 ? (v / 0.86) ** 1.12 : 1), tz + 0.45 + v * 2.35];
    bag.add('shiny', p(sheet(6, 16, (u, v) => { const [y, z] = path(v), k = Math.abs(u - 0.5) * 2; return [tx + (u - 0.5) * 0.68, y + k ** 3 * 0.2, z]; }, { both: true }), PAL.cloth.yellow, 0.08));
    for (const s of [1, -1]) bag.add('solid', bar(V3(tx + s * 0.3, 0, tz + 1.65), V3(tx + s * 0.3, path(0.51)[0], tz + 1.65), 0.06, IRON));
    // 긴 의자 둘, 앞 꽃 상자, 꽃 아치
    bag.add('solid', moved(bench(0), -2.35, 0.02, 1.05, { ry: 1.15 }));
    for (const s of [1, -1]) {
      for (const [x, k] of [[1.35, 0], [2.4, 1]]) bag.place(flowerBox(0.95, 85 + k + s), s * x, 0.12, 2.55 - k * 0.12, { ry: -s * k * 0.14 });
      bag.add('solid', post(0.075, 2.3, { color: WHITE, seg: 8 }).translate(s * 0.72, 1.15, 2.5));
      bag.place(lantern(0.8), s * 0.72, 1.78, 2.64);
    }
    const arch = (r, z) => p(at(torus(r, 0.06, 18, 6, Math.PI), 0, 2.24, z), WHITE, 0.06);
    bag.add('solid', arch(0.72, 2.5));
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI, x = Math.cos(a) * 0.74, y = 2.24 + Math.sin(a) * 0.74;
      bag.add('solid', moved(leafClump(0.17, i + 3), x, y - 0.06, 2.5, { rz: a - Math.PI / 2 }), moved(leafClump(0.13, i + 9), x, y - 0.06, 2.47, { ry: Math.PI, rz: Math.PI / 2 - a }));
      if (i % 2 === 0) bag.add('solid', bloom(0.12, [PAL.blossom[0], PAL.cloth.yellow, WHITE][(i / 2) % 3]).map((g) => at(g, x, y + 0.04, 2.68, { rx: -0.2 })));
    }
    bag.add('fine', [[-2.7, 0.2], [2.75, 0.6], [-0.9, -2.1], [0.6, -2.2], [-2.6, 2.0]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.28), x, 0, z)));
    bag.add('fine', p(at(orb(0.17, 12, 8), 1.0, 0.25, 1.75), PAL.cloth.red, 0.12), flat(at(torus(0.17, 0.018, 14, 4), 1.0, 0.25, 1.75, { rx: 0.6, ry: 0.4 }), WHITE));
    return {
      data: { anchor: 4.0, size: [6.0, 5.4], door: V3(0, 0, 3.4), name: 'park', trees: [['round', -0.55, -2.15], ['blossom', 2.75, 1.75]] },
      extra(group) {
        // 흔들리는 그네 둘
        [-0.48, 0.48].forEach((dx, i) => {
          const parts = [plank(0.5, 0.06, 0.24, i).translate(0, -1.75, 0)];
          for (const s of [1, -1]) parts.push(rope(V3(s * 0.2, 0, 0), V3(s * 0.2, -1.73, 0), { sag: 0, r: 0.018, seg: 1 }));
          const bag2 = new Bag();
          bag2.add('solid', parts);
          const swing = finish(`park-swing-${i}`, () => bag2);
          swing.position.set(sx + dx, 2.3, sz);
          swing.userData.update = (dt, t) => (swing.rotation.x = Math.sin(t * 1.7 + i * 1.3) * 0.28);
          group.add(swing);
        });
        // 분수 물방울
        const drops = new THREE.InstancedMesh(paint(orb(0.05, 6, 4), '#D8F4F6', { shade: 0, jitter: 0 }), MAT.glossy, 30);
        const m = new THREE.Matrix4();
        drops.frustumCulled = false;
        drops.userData.update = (dt, t) => {
          for (let i = 0; i < 30; i++) {
            const k = (t * 0.9 + i * 0.137) % 1, a = i * 2.399, r = k * 0.72;
            const y = 1.5 + 1.5 * k - 2.45 * k * k, s = 1.25 - k * 0.5;
            m.makeScale(s, s * 1.3, s).setPosition(Math.cos(a) * r, y, 0.35 + Math.sin(a) * r);
            drops.setMatrixAt(i, m);
          }
          drops.instanceMatrix.needsUpdate = true;
        };
        drops.userData.update(0, 0);
        group.add(drops);
      },
    };
  },
};
const GIVES = { school: 'learn', park: 'joy', factory: 'work', shop: 'ease' }; // 옛 이름. 새 열여섯은 건물 이름이 곧 바람 이름이다
// 못 지은 것의 팻말: 두 기둥에 건 나무 판에 그 그림. 바닥 가운데가 원점
export function buildWishSign(kind) {
  return finish(`wish-sign:${kind}`, () => {
    const bag = new Bag();
    for (const s of [1, -1]) bag.add('solid', post(0.085, 2.0, { color: W[1], seg: 8 }).translate(s * 0.78, 1.0, 0), p(at(orb(0.12, 8, 5), s * 0.78, 2.03, 0), W[3], 0.1));
    for (let i = 0; i < 3; i++) bag.add('solid', plank(1.72, 0.4, 0.09, i).translate(0, 0.86 + i * 0.41, 0.06));
    bag.add('solid', p(at(cbox(1.05, 1.0, 0.05, 0.02), 0, 1.27, 0.13, { rz: 0.03 }), '#FBF2DF', 0.06), moved(wishIcon(GIVES[kind] ?? kind, 1.35), 0, 1.27, 0.22));
    bag.add('solid', flat(at(orb(0.045, 6, 4), 0, 1.71, 0.17), PAL.cloth.red));
    bag.add('fine', moved(grassClump(3, 0.3), -0.78, 0, 0.12), moved(grassClump(6, 0.26), 0.82, 0, 0.1), nailHeads([0.86, 1.27, 1.68].flatMap((y) => [[-0.72, y, 0.11], [0.72, y, 0.11]]), { r: 0.026 }));
    return { bag, data: { anchor: 2.4, size: [1.9, 0.5], name: 'wish-sign' } };
  });
}
export const TOWN_NAMES = Object.keys(TOWN);
export function buildTown(kind) {
  return finish(`town:${kind}`, () => {
    const bag = new Bag();
    const { data, extra } = TOWN[kind](bag);
    return { bag, data: { ...data, town: kind }, extra };
  }, { swap: true });
}
