// 건물: 집, 일터 넷(공장·학교·양 목장·과수원), 연구소, 선착장, 돛단배.
// 모두 바닥 가운데가 원점, 앞이 +z. 같은 건물은 도형을 한 벌만 만들어 나눠 쓴다(finish의 이름표).
import { THREE, PAL, MAT, orb, drum, torus, lathe, at, paint, rngOf, pick, merge } from '../kit.mjs';
import { cbox, sheet, gable, Bag, finish, tiledRoof, plank, post, rope, rod, litWindow, stoneRing, lantern, TAU, shutter, produce, pottedPlant, lanternLite, basket, nailHeads, wallBox, shadeBand, decal, poly, curtains, ivy, mossTuft, grassClump, hangBoard, scroll, bulb, roofTile, bloom, leafClump } from './parts.mjs';
import { itemBag, buildItem, crateParts, JOB_NAMES } from './items.mjs';
import { buildFlock } from './farm.mjs';
import { TOWN } from './town.mjs'; // 서로 부르므로 함수 안에서만 읽는다
import { BUILD_SCALE, SIDE } from '../geo.mjs';

const W = PAL.wood;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const p = (geo, color, shade = 0.14, seed = 1) => paint(geo, color, { shade, jitter: 0.02, seed });
const flat = (geo, color) => paint(geo, color, { shade: 0, jitter: 0 });
const UP = new THREE.Vector3(0, 1, 0), QQ = new THREE.Quaternion();
const moved = (list, x, y, z, opts) => list.map((g) => at(g, x, y, z, opts));
const darker = (c, k = 0.84) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
const DEFAULT_ICON = { A: 'lunchbox', B: 'blanket', C: 'doctor', D: 'farmer' };
const CLOTH = ['#D9534A', '#F6C445', '#8CC7E8', '#8FD3C1', '#F2A7BD', '#9A6BC2'];

// 두 점을 잇는 각목. 가로 들보는 t가 높이·d가 깊이, 세로 기둥은 t가 가로·d가 깊이.
export function bar(a, b, t = 0.2, color = W[1], d = t, shade = 0.1) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = cbox(t, len + 0.02, d, Math.min(0.035, t * 0.22, d * 0.22));
  g.applyQuaternion(QQ.setFromUnitVectors(UP, dir.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return p(g, color, shade);
}

// 돌 받침과 벽(회벽 상자)
function footing(bag, w, d, baseH, seed) {
  bag.put('solid', at(cbox(w - 0.1, baseH, d - 0.1, 0.03), 0, baseH / 2, 0), PAL.stone[3], { shade: 0.1 });
  bag.add('solid', stoneRing(w + 0.04, d + 0.04, { h: baseH + 0.05, out: 0.09, seed: seed + 3 }));
}
function frameBox(bag, w, d, y0, wallH, frame = W[1], t = 0.22) {
  const y1 = y0 + wallH;
  for (const sx of [1, -1]) for (const sz of [1, -1]) bag.add('solid', p(at(cbox(t + 0.06, wallH + 0.04, t + 0.06, 0.04), sx * (w / 2 - 0.04), y0 + wallH / 2, sz * (d / 2 - 0.04)), frame, 0.12));
  for (const sz of [1, -1]) {
    const z = sz * (d / 2 + 0.02);
    bag.add('solid', bar(V3(-w / 2, y1 - 0.1, z), V3(w / 2, y1 - 0.1, z), t, frame, 0.14));
    bag.add('solid', bar(V3(-w / 2, y0 + 0.07, z), V3(w / 2, y0 + 0.07, z), 0.16, frame, 0.12));
  }
  for (const sx of [1, -1]) {
    const x = sx * (w / 2 + 0.02);
    bag.add('solid', bar(V3(x, y1 - 0.1, -d / 2), V3(x, y1 - 0.1, d / 2), 0.14, frame, t));
    bag.add('solid', bar(V3(x, y0 + 0.07, -d / 2), V3(x, y0 + 0.07, d / 2), 0.12, frame, 0.16));
  }
}

// 맞배지붕 오두막: 용마루가 x 방향, 문은 앞(+z) 긴 벽에 낸다.
function cottage(bag, { w, d, baseH = 0.55, wallH = 2.6, rise = 2.5, over = 0.55, side = 0.5, colors, seed = 1, tone = 0, cols = 8, rows = 5, frame = W[1] }) {
  const y0 = baseH, y1 = baseH + wallH, run = d / 2 + over;
  const gh = (rise * (d / 2)) / run;
  const ridgeY = y1 + gh + 0.14;
  footing(bag, w, d, baseH, seed);
  const wall = PAL.plaster[tone % 3];
  bag.put('solid', at(cbox(w, wallH + 0.06, d, 0.04), 0, y0 + wallH / 2, 0), wall, { shade: 0.12, jitter: 0.012, seed });
  for (const s of [1, -1]) bag.put('solid', at(gable(d, gh + 0.1, 0.16), s * (w / 2 - 0.08), y1 - 0.02, 0, { ry: Math.PI / 2 }), wall, { shade: 0.08, jitter: 0.012 });
  frameBox(bag, w, d, y0, wallH, frame);
  for (const sx of [1, -1]) {
    const x = sx * (w / 2 + 0.02);
    bag.add('solid', bar(V3(x, y1, 0), V3(x, y1 + gh - 0.3, 0), 0.12, frame, 0.18));
    for (const sz of [1, -1]) bag.add('solid', bar(V3(x, y1 + 0.06, sz * d * 0.27), V3(x, y1 + gh * 0.52, 0), 0.1, frame, 0.14));
    // 박공널: 지붕 끝을 따라 붙인 두툼한 널. 기와 끝 아래로 갈색 테가 보인다.
    const xe = sx * (w / 2 + side - 0.05);
    // 널 아래 끝은 처마 끝보다 조금 안쪽에서 멈춘다(널이 두툼해도 집 전체 크기는 그대로다)
    const zEnd = run - 0.035, yEnd = ridgeY - 0.24 - (rise - 0.03) * (zEnd / run);
    for (const sz of [1, -1]) {
      bag.add('solid', bar(V3(xe, ridgeY - 0.24, 0), V3(xe, yEnd, sz * zEnd), 0.14, frame, 0.42, 0.12));
      // 박공 장식: 널 아래 끝을 둥근 마구리로 마감
      bag.add('solid', p(at(orb(0.13, 6, 4), xe, yEnd, sz * zEnd, { s: [0.75, 1, 1] }), W[3], 0.12, 4));
    }
  }
  bag.add('solid', moved(tiledRoof({ width: w + side * 2, run, rise, cols, rows, colors, seed, fasciaColor: frame }), 0, ridgeY, 0));
  return { y0, y1, ridgeY, run, gh, rise, roofY: (z) => ridgeY - (rise * Math.abs(z)) / run, w, d, side, wall, frame, colors, pitch: Math.atan2(rise, run) };
}

// ── 고화질 잔 조각(오두막 공통) ───────────────────────────────────────
// 처마 밑 그늘 띠, 박공 밑 그늘, 나무못, 용마루 끝 장식, 박공 꼭대기 드림 장식, 돌 받침과 기와의 이끼.
// c: cottage가 돌려준 값. clear: 문 자리 [x0, x1](앞쪽 이끼를 놓지 않는다)
function cottageFine(bag, c, { seed = 1, clear = [9, 9] } = {}) {
  const { w, d, side, wall, frame, colors } = c, fz = d / 2, rand = rngOf(seed * 17 + 3);
  const tone = darker(wall, 1.02), dim = darker(wall, 0.6), peg = darker(frame, 0.5);
  const pegs = (half) => nailHeads([[-1, c.y1 - 0.1], [1, c.y1 - 0.1], [-1, c.y0 + 0.07], [1, c.y0 + 0.07]].map(([s, y]) => [s * (half - 0.04), y, 0]), { r: 0.04, color: peg, seg: 6 });
  for (const sz of [1, -1]) {
    const face = (g, z) => at(g, 0, 0, sz * z, { ry: sz > 0 ? 0 : Math.PI });
    // 처마 밑 그늘: 회벽 위쪽이 어둡다가 아래로 풀린다. 맨 위 들보도 한 톤 어둡다.
    bag.add('fine', face(at(shadeBand(w - 0.3, 0.62, tone, 0.6), 0, c.y1 - 0.52, 0), fz + 0.004));
    bag.add('fine', face(at(decal(w - 0.5, 0.2, darker(frame, 0.72)), 0, c.y1 - 0.1, 0), fz + 0.095));
    // 나무못: 모서리 기둥이 들보와 만나는 자리
    bag.add('fine', pegs(w / 2).map((g) => face(g, fz + 0.104)));
  }
  for (const sx of [1, -1]) {
    // 박공 밑 그늘: 지붕 끝 널 바로 아래 벽에 비스듬한 띠
    const x = sx * (w / 2 + 0.006), edge = (z) => c.y1 + (c.gh + 0.1) * (1 - Math.abs(z) / fz) - 0.06;
    for (const sz of [1, -1]) {
      const za = sz * 0.12, zb = sz * (fz - 0.16);
      bag.add('fine', poly([[x, edge(za), za], [x, edge(zb), zb], [x, Math.max(c.y1 - 0.02, edge(zb) - 0.5), zb], [x, edge(za) - 0.5, za]], tone, { colors: [dim, dim, tone, tone], toward: [sx, 0, 0] }));
    }
    bag.add('fine', pegs(fz).map((g) => at(g, sx * (w / 2 + 0.104), 0, 0, { ry: (sx * Math.PI) / 2 })));
    // 박공 꼭대기: 두 널이 만나는 자리의 마름모 장식과 아래로 드린 장식
    const xe = sx * (w / 2 + side - 0.05);
    bag.add('fine', p(at(new THREE.BoxGeometry(0.11, 0.4, 0.11), xe, c.ridgeY - 0.66, 0), W[3], 0.1));
    bag.add('fine', p(at(orb(0.085, 5, 3), xe, c.ridgeY - 0.9, 0), W[3], 0.1));
    bag.add('fine', at(poly([[0, 0.14, 0], [-0.11, 0, 0], [0, -0.14, 0], [0.11, 0, 0]], W[2]), xe + sx * 0.076, c.ridgeY - 0.27, 0, { ry: (sx * Math.PI) / 2 }));
    // 용마루 끝 장식
    bag.add('fine', p(at(lathe([[0.1, 0], [0.05, 0.07], [0.045, 0.13], [0.09, 0.19], [0.07, 0.27], [0.001, 0.36]], 6), sx * (w / 2 + side - 0.06), c.ridgeY + 0.33, 0), colors[3], 0.16));
    // 옆 돌 받침의 이끼와 발치의 풀 포기
    bag.add('fine', moved(mossTuft(0.12, seed + sx + 2), sx * (w / 2 + 0.17), c.y0 + 0.02, (rand() - 0.5) * d * 0.6));
    bag.add('fine', moved(grassClump(seed + sx + 5), sx * (w / 2 + 0.34), 0, (rand() - 0.5) * d * 0.7));
  }
  // 앞 돌 받침의 이끼와 발치의 풀 포기(문 앞은 비운다)
  [-w / 2 + 0.42, -w * 0.24, w * 0.21, w / 2 - 0.55].forEach((x, i) => {
    if (x > clear[0] && x < clear[1]) return;
    bag.add('fine', moved(mossTuft(0.1 + rand() * 0.04, seed + i), x, c.y0 + 0.02, fz + 0.17));
    if (i % 2 === 0) bag.add('fine', moved(grassClump(seed + i + 9), x + 0.3, 0, fz + 0.36));
  });
  // 앞 지붕 기와 골의 이끼
  [[-w * 0.36, c.run - 0.42], [w * 0.4, c.run - 0.7]].forEach(([x, z], i) => bag.add('fine', moved(mossTuft(0.1 + rand() * 0.03, seed + i + 20, PAL.leaf[3]), x, c.roofY(z) + 0.11, z, { rx: c.pitch })));
}
// 우편함: 벽에 붙는 상자, 비스듬한 덮개, 넣는 구멍, 세운 깃발. 벽에 닿는 뒷면 가운데가 원점.
function mailbox(color = PAL.cloth.red) {
  return [
    p(at(wallBox(0.3, 0.24, 0.16), 0, 0, 0.08), color, 0.12),
    p(at(new THREE.BoxGeometry(0.34, 0.04, 0.2), 0, 0.135, 0.09, { rx: 0.25 }), darker(color, 0.78), 0.06),
    at(decal(0.18, 0.03, '#3A2A20'), 0, 0.04, 0.162),
    flat(at(wallBox(0.025, 0.16, 0.02), 0.17, 0.06, 0.08), IRON),
    flat(at(wallBox(0.09, 0.06, 0.02), 0.2, 0.12, 0.08), PAL.cloth.yellow),
  ];
}

const IRON = '#4A4E57';
// 다른 묶음의 조각을 고화질 전용으로 옮겨 붙인다(단단한 조각 → fine, 불빛 → fineGlow)
function placeFine(bag, other, x, y, z, opts) {
  for (const g of [...other.solid, ...other.shiny, ...other.fine]) bag.fine.push(at(g, x, y, z, opts));
  for (const g of [...other.glow, ...other.fineGlow]) bag.fineGlow.push(at(g, x, y, z, opts));
}
// 널 위에서 보이는 못 머리: 바닥에 누운 작은 원. points: [[x, z], ...]
const floorNails = (points, y, r = 0.024) => points.map(([x, z]) => flat(at(new THREE.CircleGeometry(r, 5), x, y, z, { rx: -Math.PI / 2 }), IRON));
// 문 앞 깔개: 줄무늬 두 줄. 가운데가 원점(바닥에 눕는다).
const doorMat = (color, w = 0.72) => [p(at(wallBox(w, 0.34, 0.026), 0, 0.013, 0, { rx: -Math.PI / 2 }), color, 0.04), ...[-0.1, 0.1].map((z) => at(decal(w, 0.045, '#F3E6C8'), 0, 0.028, z, { rx: -Math.PI / 2 }))];
// 값싼 짐 상자(고화질 전용): 둥근 몸통에 앞과 옆의 가로대·빗대. 바닥 가운데가 원점.
function fineCrate(w, h, d, seed = 1) {
  const tone = W[seed % 3], rail = darker(tone, 0.8), out = [p(at(cbox(w, h, d, 0.03), 0, h / 2, 0), tone, 0.14, seed)];
  const face = (len, ry, off) => [at(wallBox(len, 0.07, 0.025), 0, h - 0.06, 0), at(wallBox(len, 0.07, 0.025), 0, 0.06, 0), at(wallBox(0.06, Math.hypot(len - 0.1, h - 0.18), 0.02), 0, h / 2, 0, { rz: Math.atan2(len - 0.1, h - 0.18) })].map((g) => p(at(at(g, 0, 0, off + 0.012), 0, 0, 0, { ry }), rail, 0.06));
  out.push(...face(w, 0, d / 2), ...face(d, Math.PI / 2, w / 2));
  return out;
}
// 작은 화분(고화질 전용): 질그릇과 잎 덩이, 꽃 한 송이. 바닥 가운데가 원점.
const smallPot = (seed = 1) => [p(lathe([[0.07, 0], [0.1, 0.14], [0.085, 0.14]], 6), PAL.brick[2], 0.14, seed), p(at(orb(0.11, 5, 3), 0, 0.2, 0, { s: [1, 0.8, 1] }), PAL.leaf[seed % 3], 0.2, seed), ...bloom(0.055, ['#F2A7BD', '#F6C445', '#FBF7EF'][seed % 3]).map((g) => at(g, 0.04, 0.29, 0.06, { rx: -0.3 }))];
// 문 위 덧지붕: 받침 둘, 비스듬한 널, 기와 한 줄. 문틀 위 가운데(벽 면)가 원점.
function doorCanopy(colors, seed = 1, w = 1.36) {
  const out = [], tilt = 0.5, len = 0.7, rand = rngOf(seed + 5), top = [0.34, 0.02];
  out.push(p(at(new THREE.BoxGeometry(w, 0.05, len), 0, top[0] - (Math.sin(tilt) * len) / 2, top[1] + (Math.cos(tilt) * len) / 2, { rx: tilt }), W[3], 0.08));
  const n = 4;
  for (let i = 0; i < n; i++) out.push(paint(at(roofTile((w / n) * 1.03, len + 0.06, 0.09), -w / 2 + (w * (i + 0.5)) / n, top[0] + 0.03, top[1], { rx: tilt }), pick(colors, rand), { shade: 0.3, jitter: 0.015, seed: i + 2 }));
  out.push(p(at(wallBox(w + 0.06, 0.09, 0.07), 0, top[0] + 0.06, 0.035), W[1], 0.06));
  for (const s of [1, -1]) out.push(p(at(new THREE.BoxGeometry(0.07, 0.5, 0.07), s * (w / 2 - 0.1), -0.06, 0.2, { rx: 0.9 }), W[1], 0.08));
  return out;
}
// 창 위 덧지붕: 비스듬한 널 한 장과 받침 둘. 창 가운데가 원점(벽 면 z=0).
function windowHood(w, h, color) {
  const y = h / 2 + 0.22, out = [p(at(new THREE.BoxGeometry(w + 0.44, 0.05, 0.3), 0, y, 0.14, { rx: 0.5 }), color, 0.1, 3)];
  for (const s of [1, -1]) out.push(p(at(wallBox(0.06, 0.15, 0.16), s * (w / 2 + 0.1), y - 0.08, 0.08), W[3], 0.06));
  return out;
}
// 지붕창: 앞 지붕 비탈에 낸 작은 맞배 창(덧문은 닫혀 있다). x: 가운데, zf: 앞면 자리.
function dormer(bag, c, x, { shut = W[0], zf = 1.5, dw = 0.95 } = {}) {
  const yb = c.roofY(zf) + 0.1, ye = yb + 0.62, k = c.run / c.rise;
  const zb = (c.ridgeY - ye) * k, wall = darker(c.wall, 0.97), mid = (yb + ye) / 2;
  bag.add('fine', at(decal(dw, ye - yb, wall), x, mid, zf));
  bag.add('fine', poly([[x - dw / 2, ye, zf], [x + dw / 2, ye, zf], [x, ye + 0.36, zf]], wall));
  for (const s of [1, -1]) {
    const xs = x + (s * dw) / 2;
    bag.add('fine', poly([[xs, yb, zf], [xs, ye, zf], [xs, ye, zb]], darker(c.wall, 0.86), { toward: [s, 0, 0] }));
    bag.add('fine', p(at(wallBox(0.09, ye - yb, 0.07), xs - s * 0.045, mid, zf + 0.035), c.frame, 0.08));
    // 닫힌 덧문과 가운데 마름모 구멍
    bag.add('fine', p(at(wallBox(dw * 0.36, 0.44, 0.04), x + s * dw * 0.19, mid + 0.03, zf + 0.02), shut, 0.1, s + 3));
    bag.add('fine', at(poly([[0, 0.05, 0], [-0.04, 0, 0], [0, -0.05, 0], [0.04, 0, 0]], darker(shut, 0.5)), x + s * dw * 0.19, mid + 0.1, zf + 0.042));
    // 작은 지붕: 어두운 깔판 위에 색이 다른 널 두 줄, 앞 끝의 박공널
    const hs = dw / 2 + 0.16, rr = 0.38, a = Math.atan2(rr, hs), len = Math.hypot(hs, rr) + 0.04;
    const zr = (c.ridgeY - (ye + rr)) * k, deep = zf + 0.16 - zr;
    const lay = (g, lift, z) => at(g, x + (s * hs) / 2 + s * Math.sin(a) * lift, ye + rr / 2 + 0.02 + Math.cos(a) * lift, z, { rz: -s * a });
    bag.add('fine', p(lay(new THREE.BoxGeometry(len, 0.06, deep), 0, zr + deep / 2), darker(c.colors[3], 0.7), 0.06));
    for (let i = 0; i < 2; i++) bag.add('fine', p(lay(new THREE.BoxGeometry(len + 0.03, 0.05, deep * 0.5 + 0.03), 0.045 + (1 - i) * 0.025, zf + 0.17 - deep * 0.25 - i * deep * 0.47), c.colors[(i + (s > 0 ? 1 : 0)) % 3], 0.14, i + 2));
    bag.add('fine', p(lay(new THREE.BoxGeometry(len, 0.12, 0.06), -0.05, zf + 0.15), c.frame, 0.08));
  }
  bag.add('fine', p(at(wallBox(dw + 0.12, 0.07, 0.12), x, yb + 0.02, zf + 0.06), c.frame, 0.06));
  const zr = (c.ridgeY - (ye + 0.38)) * k;
  bag.add('fine', p(at(new THREE.BoxGeometry(0.13, 0.1, zf + 0.2 - zr), x, ye + 0.44, (zf + 0.2 + zr) / 2), c.colors[3], 0.1));
}
// 바람개비(풍향계): 쇠 막대, 네 방향 가로대, 화살. 아래 끝이 원점.
function weathervane(yaw = 0.6) {
  const out = [flat(at(new THREE.BoxGeometry(0.035, 0.56, 0.035), 0, 0.28, 0), IRON), flat(at(orb(0.06, 5, 3), 0, 0.04, 0), IRON), flat(at(orb(0.045, 5, 3), 0, 0.58, 0), '#E3B341')];
  for (const r of [0, Math.PI / 2]) out.push(flat(at(new THREE.BoxGeometry(0.44, 0.025, 0.025), 0, 0.24, 0, { ry: r }), IRON));
  const arrow = [flat(new THREE.BoxGeometry(0.62, 0.03, 0.02), IRON), poly([[0.44, 0, 0], [0.28, 0.09, 0], [0.28, -0.09, 0]], IRON, { both: true }), poly([[-0.3, 0, 0], [-0.45, 0.1, 0], [-0.37, 0, 0], [-0.45, -0.1, 0]], IRON, { both: true })];
  out.push(...arrow.map((g) => at(g, 0, 0.42, 0, { ry: yaw })));
  return out;
}
// 새집: 벽에 붙는 작은 상자와 맞배 지붕, 둥근 구멍, 앉는 막대. 벽에 닿는 뒷면 가운데가 원점.
function birdhouse(color = '#8CC7E8') {
  const out = [p(at(wallBox(0.26, 0.28, 0.2), 0, 0, 0.1), color, 0.1)];
  for (const s of [1, -1]) out.push(p(at(new THREE.BoxGeometry(0.25, 0.04, 0.28), s * 0.085, 0.2, 0.12, { rz: -s * 0.7 }), W[3], 0.06));
  out.push(flat(at(new THREE.CircleGeometry(0.05, 6), 0, 0.02, 0.203), '#3A2A20'), flat(at(wallBox(0.025, 0.025, 0.1), 0, -0.08, 0.24), W[1]));
  return out;
}
// 회벽이 떨어져 벽돌이 드러난 자리. 가운데가 원점(벽 면 z=0).
function brickPatch(seed = 1, n = 5) {
  const rand = rngOf(seed), out = [at(poly([[-0.36, 0.04, 0], [-0.22, -0.2, 0], [0.2, -0.21, 0], [0.34, 0.02, 0], [0.2, 0.2, 0], [-0.2, 0.19, 0]], darker(PAL.plaster[0], 0.78)), 0, 0, 0.006)];
  [[-0.13, 0.11], [0.13, 0.11], [0, 0], [-0.26, 0], [0.13, -0.11], [-0.13, -0.11]].slice(0, n).forEach(([x, y], i) => out.push(p(at(wallBox(0.24, 0.095, 0.03), x, y, 0.014), pick(PAL.brick, rand), 0.06, i)));
  return out;
}

// 벽에 붙는 창 한 벌: 불 켜진 창 + 양옆 덧문 + 그 바깥 칸의 빗장 가새.
// (x, y, z, ry)는 litWindow를 놓던 자리 그대로. span: 창 가운데에서 모서리 기둥 안쪽까지 거리(가새를 넣을 칸), 0이면 가새 없음.
function dressedWindow(bag, x, y, z, ry, { w = 0.9, h = 1.0, frame = W[1], shut = W[0], span = 0, y0 = 0, y1 = 0, seed = 1, opts = {} } = {}) {
  const b = litWindow(w, h, { frame, ...opts });
  const sw = 0.36, sx0 = w / 2 + 0.11 + sw / 2 + 0.02;
  // 덧문은 벽 면(창 자리보다 0.03 안쪽)에 붙인다
  for (const s of [1, -1]) b.add('solid', moved(shutter(sw, h + 0.06, { color: shut, hinge: -s, seed: seed + s }), s * sx0, 0, -0.03));
  const inner = sx0 + sw / 2 + 0.05;
  if (span - inner > 0.32) {
    for (const s of [1, -1]) b.add('solid', bar(V3(s * (span - 0.1), y0 + 0.17 - y, -0.01), V3(s * (inner + 0.07), y1 - 0.22 - y, -0.01), 0.11, frame, 0.1));
  }
  bag.place(b, x, y, z, { ry });
}

// 앞벽 기둥 사이 빈 칸에 빗장 가새를 넣는다. bays: [왼쪽 x, 오른쪽 x] 목록, toward: 가새 위쪽 끝이 향할 x
function braces(bag, bays, z, y0, y1, toward, frame = W[1]) {
  for (const [a, b] of bays) {
    if (b - a < 0.42) continue;
    const up = (a + b) / 2 < toward ? [a + 0.08, b - 0.08] : [b - 0.08, a + 0.08];
    bag.add('solid', bar(V3(up[0], y0 + 0.17, z), V3(up[1], y1 - 0.22, z), 0.11, frame, 0.1));
  }
}

// 문: 널문, 문틀, 손잡이, 돌계단. 문 아래 가운데가 (x, y0, z)
function door(bag, x, y0, z, { w = 1.0, h = 1.8, color = W[0], frame = W[3], steps = 2, arch = false, ry = 0, knob = '#E3B341' } = {}) {
  const b = new Bag();
  for (let i = 0; i < 3; i++) b.add('solid', p(at(cbox(w / 3 - 0.012, h, 0.08, 0.02), ((i - 1) * w) / 3, h / 2, 0.03), i === 1 ? darker(color, 0.93) : color, 0.12, i + 2));
  for (const s of [1, -1]) b.add('solid', p(at(cbox(0.17, h + 0.08, 0.2, 0.035), s * (w / 2 + 0.07), h / 2, 0.04), frame, 0.1));
  if (arch) {
    const top = new THREE.CylinderGeometry(w / 2, w / 2, 0.08, 10, 1, false, 0, Math.PI);
    top.rotateX(Math.PI / 2);
    top.rotateZ(-Math.PI / 2);
    b.add('solid', p(at(top, 0, h, 0.03), color, 0.06));
    b.add('solid', p(at(new THREE.TorusGeometry(w / 2 + 0.07, 0.095, 5, 8, Math.PI), 0, h, 0.04, { s: [1, 1, 1.1] }), frame, 0.06));
  } else b.add('solid', p(at(cbox(w + 0.46, 0.19, 0.22, 0.04), 0, h + 0.07, 0.05), frame, 0.08));
  // 경첩 띠: 왼쪽(경첩 쪽)에서 뻗어 나와 끝이 둥글다. 문틀에는 경첩 받침.
  const iron = '#4A4038';
  for (const yy of [0.28, h - 0.3]) {
    b.add('solid', flat(at(new THREE.BoxGeometry(w * 0.68, 0.07, 0.02), -w / 2 + w * 0.34 + 0.02, yy, 0.075), iron));
    b.add('solid', flat(at(new THREE.CircleGeometry(0.06, 7), -w / 2 + w * 0.68 + 0.02, yy, 0.0855), iron));
    b.add('solid', flat(at(new THREE.BoxGeometry(0.1, 0.12, 0.05), -w / 2 - 0.05, yy, 0.13), iron));
  }
  // 손잡이: 쇠판 위에 둥근 손잡이
  b.add('solid', flat(at(new THREE.BoxGeometry(0.085, 0.24, 0.016), w / 2 - 0.17, h * 0.47, 0.078), iron));
  b.add('solid', flat(at(orb(0.055, 6, 4), w / 2 - 0.17, h * 0.47, 0.1), knob));
  // 문턱
  b.add('solid', p(at(cbox(w + 0.12, 0.07, 0.24, 0.025), 0, 0.035, 0.07), PAL.stone[2], 0.08));
  for (let k = 1; k <= steps; k++) {
    const hh = y0 / (steps + 1) + 0.04, deep = 0.42 * k + 0.12;
    b.add('solid', p(at(cbox(w + 0.5 + k * 0.14, hh, deep, 0.05), 0, -(k * y0) / (steps + 1) - hh / 2 + 0.02, deep / 2 + 0.06), PAL.stone[k % 3], 0.12, k));
  }
  bag.place(b, x, y0, z, { ry });
}

function chimney(bag, cx, cz, yFrom, yTop, { w = 0.72, color = PAL.brick[1] } = {}) {
  const h = yTop - yFrom;
  bag.put('solid', at(cbox(w, h, w, 0.05), cx, yFrom + h / 2, cz), color, { shade: 0.16, jitter: 0.03 });
  for (let i = 0; i < 3; i++) bag.put('solid', at(cbox(w * 0.42, 0.16, 0.06, 0.02), cx + (i - 1) * 0.16, yTop - 0.5 - i * 0.24, cz + w / 2), PAL.brick[(i + 2) % 4], { shade: 0.05 });
  // 벽돌 켜 사이 어두운 줄눈 띠
  for (const y of [yTop - 0.26, yTop - 0.62, yTop - 0.86]) bag.put('solid', at(new THREE.BoxGeometry(w + 0.012, 0.028, w + 0.012), cx, y, cz), darker(color, 0.7), { shade: 0, jitter: 0 });
  bag.put('solid', at(cbox(w + 0.2, 0.17, w + 0.2, 0.05), cx, yTop + 0.02, cz), PAL.stone[0], { shade: 0.1 });
  bag.put('solid', at(new THREE.BoxGeometry(w * 0.62, 0.04, w * 0.62), cx, yTop + 0.11, cz), '#3A3530', { shade: 0, jitter: 0 });
  return V3(cx, yTop + 0.3, cz);
}

export function flowerBox(wide = 1.1, seed = 1) {
  const b = new Bag(), rand = rngOf(seed);
  b.add('solid', p(cbox(wide, 0.22, 0.3, 0.04), W[2], 0.1));
  b.add('solid', flat(at(new THREE.BoxGeometry(wide - 0.1, 0.03, 0.2), 0, 0.105, 0), '#6F4526'));
  const n = Math.round(wide / 0.2);
  for (let i = 0; i < n; i++) {
    const x = -wide / 2 + (wide * (i + 0.5)) / n;
    b.add('solid', leafClump(0.125, seed + i).map((g) => at(g, x, 0.1, (rand() - 0.5) * 0.02)));
    if (i % 2 === 0 || rand() > 0.5) b.add('solid', bloom(0.078, pick(['#F2A7BD', '#F6C445', '#FBF7EF', '#D9534A'], rand)).map((g) => at(g, x + (rand() - 0.5) * 0.02, 0.27, 0.1, { rx: -0.3 })));
  }
  return b;
}

// 물건을 여러 자리에 놓는다. spots: [x, y, z, ry, s]
// 삼각형이 많은 물건은 덜 놓아서 건물 하나가 10,400개를 넘지 않게 한다(budget = 진열에 쓸 삼각형 수).
function show(bag, icon, spots, budget = 2900) {
  const n = Math.max(1, Math.min(spots.length, Math.floor(budget / Math.max(1, itemBag(icon).count()))));
  for (let i = 0; i < n; i++) {
    const [x, y, z, ry = 0, s = 1] = spots[n === 1 ? Math.floor((spots.length - 1) / 2) : Math.round((i * (spots.length - 1)) / (n - 1))];
    bag.place(itemBag(icon), x, y, z, { ry, s });
  }
}
// 벽이나 기둥에 다는 선반 간판: 뒤판과 선반, 그 위에 물건 하나. 아래 가운데가 원점.
function shelfSign(icon, { w = 1.0, h = 0.95, s = 1.25 } = {}) {
  const b = new Bag();
  b.add('solid', p(at(cbox(w, h, 0.09, 0.04), 0, h / 2, 0), '#F3E6C8', 0.08));
  for (const sx of [1, -1]) b.add('solid', p(at(cbox(0.1, h + 0.08, 0.13, 0.03), sx * (w / 2), h / 2, 0), W[1], 0.08));
  b.add('solid', p(at(cbox(w + 0.2, 0.1, 0.13, 0.03), 0, h + 0.02, 0), W[1], 0.06));
  b.add('solid', p(at(cbox(w + 0.24, 0.1, 0.5, 0.03), 0, 0, 0.2), W[2], 0.06));
  b.place(itemBag(icon), 0, 0.05, 0.22, { s });
  return b;
}

// 세워 두는 칠판 간판(A자 모양). 바닥 가운데가 원점, 칠판이 +z를 본다.
function aFrameSign(island = 'A') {
  const b = new Bag(), lean = 0.22, h = 0.78, bw = 0.52;
  for (const s of [1, -1]) {
    const board = cbox(bw, h, 0.05, 0.02);
    board.translate(0, h / 2, 0);
    at(board, 0, 0, s * 0.18, { rx: -s * lean });
    b.add('solid', p(board, W[s > 0 ? 2 : 1], 0.1, s + 3));
  }
  // 앞면 칠판과 분필 글씨(줄 셋)
  const face = (geo, y, z) => at(geo, 0, 0, 0, { rx: -lean }).translate(0, y * Math.cos(lean), 0.18 - y * Math.sin(lean) + z);
  b.add('solid', flat(face(new THREE.PlaneGeometry(bw - 0.1, h - 0.2), h * 0.5, 0.03), PAL.ink));
  [[0.3, 0.6, PAL.cloth.white], [0.22, 0.48, PAL.cloth.yellow], [0.27, 0.36, PAL.roof[island]?.[2] ?? PAL.cloth.red]].forEach(([lw, y, color]) => b.add('solid', flat(face(new THREE.BoxGeometry(lw, 0.035, 0.006), y, 0.035), color)));
  b.add('solid', p(at(new THREE.BoxGeometry(bw + 0.04, 0.06, 0.1), 0, h * Math.cos(lean) + 0.01, 0.18 - h * Math.sin(lean)), W[3], 0.06));
  return b;
}

// ── 집 ───────────────────────────────────────────────────────────────
export function buildHouse({ island = 'A', variant = 0 } = {}) {
  const v = ((Math.floor(variant) % 4) + 4) % 4;
  const id = PAL.roof[island] ? island : 'A';
  return finish(`house:${id}:${v}`, () => {
    const bag = new Bag();
    const w = 5.2, d = 3.9;
    const c = cottage(bag, { w, d, colors: PAL.roof[id], seed: 11 + v * 7 + id.charCodeAt(0), tone: v });
    const fz = d / 2 + 0.03;
    const dx = [-0.25, 1.0, -1.1, 0.45][v];
    const doorColor = [W[0], '#6E8FA3', W[2], '#7C9A62'][v];
    door(bag, dx, c.y0, fz, { color: doorColor, arch: v % 2 === 1 });
    for (const s of [1, -1]) bag.add('solid', bar(V3(dx + s * 0.86, c.y0 + 0.1, fz), V3(dx + s * 0.86, c.y1 - 0.2, fz), 0.16, W[1], 0.12));
    const spots = [];
    if (dx - 0.86 + w / 2 > 1.45) spots.push((dx - 0.86 - w / 2) / 2);
    if (w / 2 - dx - 0.86 > 1.45) spots.push((dx + 0.86 + w / 2) / 2);
    spots.forEach((x, i) => {
      bag.place(litWindow(0.92, 1.02), x, c.y0 + 1.42, fz);
      if ((i + v) % 2 === 0) bag.place(flowerBox(1.1, v * 3 + i), x, c.y0 + 0.72, fz + 0.2);
    });
    // 앞벽 빈 칸(모서리 기둥·문 기둥·창 사이)에 빗장 가새
    const bays = [];
    for (const [a, b] of [[-w / 2 + 0.18, dx - 0.94], [dx + 0.94, w / 2 - 0.18]]) {
      const win = spots.find((x) => x > a && x < b);
      if (win === undefined) bays.push([a, b]);
      else bays.push([a, win - 0.57], [win + 0.57, b]);
    }
    braces(bag, bays, fz - 0.01, c.y0, c.y1, dx);
    // 옆벽 창: 문과 같은 색 덧문, 바깥 칸에 가새
    for (const s of [1, -1]) dressedWindow(bag, s * (w / 2 + 0.03), c.y0 + 1.42, 0, (s * Math.PI) / 2, { shut: doorColor, span: d / 2 - 0.18, y0: c.y0, y1: c.y1, seed: v * 5 + s + 3 });
    bag.place(litWindow(0.9, 1.0), [0.9, -0.9, 1.0, -0.6][v], c.y0 + 1.42, -fz, { ry: Math.PI });
    // 문 옆 화분(등불 반대쪽, 꽃 상자와 겹치지 않는 쪽)
    const px = v === 3 ? dx - 1.15 : dx + (dx > 0 ? 1.15 : -1.15);
    bag.add('solid', moved(pottedPlant(v + 1), px, 0, fz + 0.45));
    // 다락 창(양쪽 박공벽)
    for (const s of [1, -1]) {
      // 다락 창은 가운데 기둥 위쪽에 둔다(버팀목과 겹치지 않게)
      bag.put('glow', at(new THREE.CircleGeometry(0.27, 10), s * (w / 2 + 0.1), c.y1 + c.gh * 0.6, 0, { ry: (s * Math.PI) / 2 }), PAL.glow, { shade: 0, jitter: 0 });
      bag.put('solid', at(torus(0.28, 0.07, 10, 4), s * (w / 2 + 0.1), c.y1 + c.gh * 0.6, 0, { ry: (s * Math.PI) / 2 }), W[3], { shade: 0 });
    }
    const cx = [1.55, -1.55, 1.4, -1.35][v], cz = -0.95;
    const smoke = chimney(bag, cx, cz, c.roofY(cz) - 0.5, c.ridgeY + 0.55);
    // 문 옆 등불
    const lx = dx + (dx > 0 ? -0.86 : 0.86);
    bag.add('solid', bar(V3(lx, c.y0 + 2.12, fz + 0.02), V3(lx, c.y0 + 2.12, fz + 0.34), 0.06, '#4A4E57', 0.06));
    bag.place(lantern(0.85), lx, c.y0 + 2.1, fz + 0.3);
    // 집마다 다른 살림살이
    if (v === 0) bag.add('solid', moved(barrelParts(), -w / 2 + 0.2, 0, fz + 0.62)).add('fine', moved(barrelFine(), -w / 2 + 0.2, 0, fz + 0.62));
    if (v === 1) for (let i = 0; i < 5; i++) bag.add('solid', p(at(drum(0.11, 0.11, 0.8, { seg: 6, bevel: 0.03 }), -w / 2 + 0.25 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), 0.12 + (i > 2 ? 0.2 : 0), fz + 0.5, { rx: Math.PI / 2 }), W[i % 3], 0.12, i));
    if (v === 2) {
      bag.add('solid', moved(crateParts(0.6, 0.42, 0.5, { seed: 1 }), w / 2 - 0.2, 0, fz + 0.6, { ry: 0.3 }));
      bag.add('solid', moved(produce('cabbage', 0.52, 0.42, { seed: 2 }), w / 2 - 0.2, 0.38, fz + 0.6, { ry: 0.3 }));
    }
    if (v === 3) bag.place(flowerBox(0.9, 9), w / 2 - 0.5, 0.11, fz + 0.5, { ry: -0.2 });

    // ── 고화질 잔 조각 ──
    cottageFine(bag, c, { seed: 3 + v, clear: [dx - 1.0, dx + 1.0] });
    const cloth = ['#FBF7EF', '#F7E3B0', '#D6E8F2', '#F6D3DA'][v], roofTones = PAL.roof[id];
    // 앞 창: 커튼, 창 위 덧지붕, 꽃 상자 받침 / 꽃 상자가 없는 창 밑에는 벽돌이 드러난 자리
    spots.forEach((x, i) => {
      bag.add('fine', moved(curtains(0.92, 1.02, cloth), x, c.y0 + 1.42, fz));
      bag.add('fine', moved(windowHood(0.92, 1.02, roofTones[1 + (i % 2)]), x, c.y0 + 1.42, fz));
      if ((i + v) % 2 === 0) for (const s of [1, -1]) bag.add('fine', p(at(wallBox(0.07, 0.2, 0.2), x + s * 0.4, c.y0 + 0.56, fz + 0.1), W[3], 0.06));
      else bag.add('fine', moved(brickPatch(v * 3 + i + 2), x + 0.1, c.y0 + 0.5, fz - 0.03));
    });
    for (const s of [1, -1]) bag.add('fine', moved(curtains(0.9, 1.0, cloth), s * (w / 2 + 0.03), c.y0 + 1.42, 0, { ry: (s * Math.PI) / 2 }));
    // 문: 네모 문에는 초록 고리 장식, 둥근 문에는 쇠테 두른 들창. 등불 반대쪽 문기둥에는 우편함.
    if (v % 2 === 0) {
      bag.add('fine', p(at(torus(0.17, 0.05, 8, 4), dx, c.y0 + 1.3, fz + 0.1, { s: [1, 1, 0.6] }), PAL.leaf[1], 0.14));
      for (const [bx, by] of [[0.1, 0.13], [-0.14, 0.08], [0.02, -0.17]]) bag.add('fine', flat(at(orb(0.034, 5, 3), dx + bx, c.y0 + 1.3 + by, fz + 0.13), PAL.cloth.red));
    } else {
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.12, 8), dx, c.y0 + 1.16, fz + 0.088), PAL.glow));
      bag.add('fine', flat(at(torus(0.12, 0.022, 8, 3), dx, c.y0 + 1.16, fz + 0.094), IRON));
      for (const r of [0, Math.PI / 2]) bag.add('fine', flat(at(wallBox(0.24, 0.022, 0.012), dx, c.y0 + 1.16, fz + 0.096, { rz: r }), IRON));
    }
    bag.add('fine', moved(mailbox([PAL.cloth.red, '#E3B341', '#4F7FA8', PAL.cloth.red][v]), dx - (lx - dx), c.y0 + 1.22, fz + 0.06));
    // 문 앞 깔개(윗단 위)
    const matY = c.y0 - c.y0 / 3 + 0.02;
    bag.add('fine', p(at(wallBox(0.72, 0.34, 0.026), dx, matY + 0.013, fz + 0.36, { rx: -Math.PI / 2 }), ['#B5533C', '#4F7FA8', '#5E8F5A', '#B07A2E'][v], 0.04));
    for (const z of [-0.1, 0.1]) bag.add('fine', at(decal(0.72, 0.045, '#F3E6C8'), dx, matY + 0.028, fz + 0.36 + z, { rx: -Math.PI / 2 }));
    // 등불 까치발의 둥근 쇠 장식
    bag.add('fine', at(scroll(0.12), lx, c.y0 + 1.99, fz + 0.16, { ry: -Math.PI / 2 }));
    // 굴뚝: 꼭대기의 질그릇 연통, 옆면에 도드라진 벽돌
    const yTop = c.ridgeY + 0.55;
    bag.add('fine', p(at(lathe([[0.17, 0], [0.19, 0.04], [0.15, 0.08], [0.13, 0.19], [0.16, 0.23], [0.12, 0.23]], 6), cx, yTop + 0.1, cz), PAL.brick[1], 0.14));
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) bag.add('fine', p(at(wallBox(0.3, 0.15, 0.05), cx + s * 0.36, yTop - 0.42 - i * 0.26, cz + (i - 1) * 0.14, { ry: (s * Math.PI) / 2 }), PAL.brick[(i + 1) % 4], 0.05));
    // 집마다 다른 것: 지붕창 / 바람개비, 한쪽 박공벽의 담쟁이와 반대쪽의 새집
    const green = v % 2 ? 1 : -1;
    if (v % 2 === 0) dormer(bag, c, dx > 0 ? dx - 1.7 : dx + 1.7, { shut: doorColor });
    else bag.add('fine', moved(weathervane(0.5 + v), cx > 0 ? -0.9 : 0.9, c.ridgeY + 0.3, 0));
    bag.add('fine', moved(ivy(v + 2, { w: 1.1, h: 2.8, n: 17, lean: green * 0.3 }), green * (w / 2 + 0.02), c.y0 - 0.1, d / 2 - 0.62, { ry: (green * Math.PI) / 2 }));
    bag.add('fine', moved(birdhouse(['#8CC7E8', '#F6C445', '#F2A7BD', '#8FD3C1'][v]), -green * (w / 2 + 0.1), c.y1 + 0.42, 0.72, { ry: (-green * Math.PI) / 2 }));
    return { bag, data: { anchor: c.ridgeY + 0.9, smoke: [smoke], door: V3(dx, 0, fz + 1.15), size: [7, 6], name: 'house' } };
  });
}

const BARREL = [[0.27, 0], [0.31, 0.04], [0.36, 0.3], [0.37, 0.45], [0.36, 0.6], [0.31, 0.86], [0.27, 0.9]];
const barrelR = (y) => {
  for (let i = 0; i + 1 < BARREL.length; i++) {
    const [r0, y0] = BARREL[i], [r1, y1] = BARREL[i + 1];
    if (y >= y0 && y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return BARREL[0][0];
};
export function barrelParts(s = 1) {
  const out = [p(lathe([[0.001, 0], ...BARREL, [0.001, 0.86]], 10), W[0], 0.14)];
  // 쇠테 넷: 위아래 끝 가까이 하나씩, 배 부분에 하나씩. 통과 같은 10각으로 돌려 깎은 납작한 띠라서
  // 통 면을 따라 고르게 조금 떠 있다(통 면이 테를 뚫고 나오지 않는다).
  for (const y of [0.1, 0.26, 0.64, 0.8]) {
    const lo = y - 0.0225, hi = y + 0.0225, a = barrelR(lo), b = barrelR(hi);
    out.push(p(lathe([[a - 0.006, lo], [a + 0.012, lo], [b + 0.012, hi], [b - 0.006, hi]], 10), '#5E656E', 0));
  }
  return out.map((g) => at(g, 0, 0, 0, { s }));
}
// 통의 고화질 잔 조각: 널 이음 줄 다섯, 옆구리의 나무 마개, 뚜껑의 널 줄
export function barrelFine(s = 1) {
  const line = darker(W[0], 0.6), out = [];
  for (let i = 0; i < 5; i++) {
    const a = ((i * 2) / 10) * TAU;
    out.push(paint(sheet(1, 6, (u, v) => {
      const y = 0.03 + v * 0.84, r = barrelR(y) + 0.004, t = a + (u - 0.5) * 0.05;
      return [Math.sin(t) * r, y, Math.cos(t) * r];
    }, { flip: true }), line, { shade: 0, jitter: 0 }));
  }
  out.push(at(p(at(lathe([[0.001, 0], [0.04, 0], [0.032, 0.045], [0.001, 0.045]], 5), 0, 0.45, 0.35, { rx: Math.PI / 2 }), W[3], 0.1), 0, 0, 0, { ry: Math.PI / 10 }));
  for (const z of [0.09, -0.09]) out.push(at(decal(0.5, 0.012, line), 0, 0.862, z, { rx: -Math.PI / 2 }));
  return out.map((g) => at(g, 0, 0, 0, { s }));
}

// ── 일터 ───────────────────────────────────────────────────────────
// 특산물마다 1차시에 지은 건물과 같은 모습이다. 표에 없는 물건은 공장, 사람은 학교. 규칙의 표(engine.mjs의 placeOf)와 같은지는 시험이 본다(그래서 한 줄로 둔다).
const KIND = { lunchbox: 'lunch', blanket: 'ranch', doctor: 'clinic', farmer: 'orchard', flowerpot: 'garden', tshirt: 'weave', scientist: 'starlab', lifeguard: 'pool', bicycle: 'bike', campchair: 'camp', musician: 'hall', festival: 'plaza', picturebook: 'library', dogtoy: 'dogpark', builder: 'wood', busdriver: 'bus' };
export const kindOf = (icon) => KIND[icon] ?? (JOB_NAMES.includes(icon) ? 'school' : 'factory');
export function buildWorkshop(island = 'A', icon = null) {
  const id = PAL.roof[island] ? island : 'A';
  icon ??= DEFAULT_ICON[id];
  return finish(`workshop:${id}:${icon}`, () => {
    const bag = new Bag();
    const kind = kindOf(icon);
    const { extra, ...data } = WORKSHOP[kind]?.(bag, id, icon) ?? flatOf(TOWN[kind](bag));
    return { bag, data: { size: [6, 5], ...data, name: 'workshop', island: id, icon }, extra };
  }, { swap: true });
}
const flatOf = ({ data, extra }) => ({ ...data, extra });

const WORKSHOP = {
  lunch: (...args) => WORKSHOP.factory(...args), // 도시락 공장은 섬의 지붕 빛깔을 따른다
  // 물건을 만드는 공장: 벽돌 공장 앞에 벨트가 돌고 그 위로 물건이 줄지어 나온다
  factory(bag, id, icon) {
    const { data, extra } = brickHall(bag, id);
    roofSign(bag, icon);
    beltParts(bag, icon);
    return {
      ...data,
      size: [6.4, 6],
      door: V3(0.4, 0, BRICK.d / 2 + 1.7),
      extra(group) {
        extra(group);
        group.add(beltItems(icon));
      },
    };
  },
  // 사람이 배우는 학교: 종탑이 있는 벽돌 학교 지붕에 그 일의 간판
  school(bag, id, icon) {
    roofSign(bag, icon, 1.35); // 현관 지붕의 시계보다 높게
    return brickHall(bag, id, true).data;
  },
  // 양 목장: 양털로 이불을 짓는 집. 물레, 이불을 쌓은 평상, 문 앞에서 풀을 뜯는 양 한 마리
  ranch(bag, id, icon) {
    const w = 4.4, d = 3.3;
    const c = cottage(bag, { w, d, wallH: 2.45, rise: 2.3, colors: PAL.roof[id], seed: 23, tone: 2, cols: 7, rows: 5 });
    const fz = d / 2 + 0.03;
    door(bag, 0.15, c.y0, fz, { color: '#5C7FA6' });
    for (const s of [1, -1]) bag.add('solid', bar(V3(0.15 + s * 0.86, c.y0 + 0.1, fz), V3(0.15 + s * 0.86, c.y1 - 0.2, fz), 0.16, W[1], 0.12));
    bag.place(litWindow(0.9, 1.0), -1.35, c.y0 + 1.4, fz);
    for (const s of [1, -1]) dressedWindow(bag, s * (w / 2 + 0.03), c.y0 + 1.4, 0, (s * Math.PI) / 2, { shut: '#5C7FA6', span: d / 2 - 0.18, y0: c.y0, y1: c.y1, seed: 21 + s });
    // 물레 옆 실 바구니
    bag.add('solid', moved(basket(0.2, 0.18, { color: W[2] }), -1.05, 0, fz + 0.55));
    for (const [x, z, k] of [[-0.07, 0.04, 0], [0.07, 0.03, 2], [0, -0.07, 4]]) bag.add('solid', p(at(orb(0.075, 6, 4), -1.05 + x, 0.2, fz + 0.55 + z), CLOTH[k], 0.16, k));
    // 벽에 건 조각보
    const qx = 1.5, qy = c.y0 + 1.95;
    bag.add('solid', rod(V3(qx - 0.52, qy, fz + 0.09), V3(qx + 0.52, qy, fz + 0.09), 0.03, { color: W[3] }));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) bag.add('solid', p(at(cbox(0.29, 0.29, 0.05, 0.02), qx + (i - 1) * 0.3, qy - 0.2 - j * 0.3, fz + 0.06), CLOTH[(i * 2 + j * 3) % 6], 0.08, i + j));
    // 평상과 진열
    const bx = 1.55, bz = fz + 0.95;
    bag.add('solid', p(at(cbox(1.5, 0.1, 0.7, 0.03), bx, 0.5, bz), W[2], 0.08));
    for (const sx of [1, -1]) for (const sz of [1, -1]) bag.add('solid', p(at(cbox(0.11, 0.46, 0.11, 0.025), bx + sx * 0.62, 0.23, bz + sz * 0.26), W[1], 0.1));
    if (icon === 'blanket') show(bag, icon, [[bx - 0.05, 0.55, bz, 0.05, 1.5], [bx + 0.02, 0.86, bz, -0.08, 1.35]]);
    else show(bag, icon, [[bx - 0.36, 0.55, bz, 0.2, 1.1], [bx + 0.36, 0.55, bz, -0.25, 1.1]], 1500);
    // 물레
    bag.place(spinningWheel(), -1.75, 0, fz + 0.95, { ry: 0.35 });
    const smoke = chimney(bag, -1.3, -0.9, c.roofY(0.9) - 0.5, c.ridgeY + 0.5);

    // ── 고화질 잔 조각 ──
    cottageFine(bag, c, { seed: 23, clear: [-0.85, 1.15] });
    const lace = '#F2E3EC';
    bag.add('fine', moved(curtains(0.9, 1.0, lace), -1.35, c.y0 + 1.4, fz), moved(windowHood(0.9, 1.0, PAL.roof[id][2]), -1.35, c.y0 + 1.4, fz));
    for (const s of [1, -1]) bag.add('fine', moved(curtains(0.9, 1.0, lace), s * (w / 2 + 0.03), c.y0 + 1.4, 0, { ry: (s * Math.PI) / 2 }));
    // 문: 마름모 들창과 깔개
    bag.add('fine', at(decal(0.2, 0.2, PAL.glow), 0.15, c.y0 + 1.2, fz + 0.088, { rz: Math.PI / 4 }));
    for (const r of [1, -1]) bag.add('fine', flat(at(wallBox(0.3, 0.022, 0.012), 0.15, c.y0 + 1.2, fz + 0.092, { rz: (r * Math.PI) / 4 }), IRON));
    bag.add('fine', moved(doorMat('#4F7FA8'), 0.15, c.y0 - c.y0 / 3 + 0.02, fz + 0.36));
    // 조각보: 조각 사이의 바느질 땀, 아래 끝의 술
    for (const s of [1, -1]) {
      bag.add('fine', at(decal(0.014, 0.88, '#FBF7EF'), qx + s * 0.15, qy - 0.5, fz + 0.09));
      bag.add('fine', at(decal(0.88, 0.014, '#FBF7EF'), qx, qy - 0.5 + s * 0.15, fz + 0.09));
    }
    for (let i = 0; i < 6; i++) bag.add('fine', at(decal(0.05, 0.11, CLOTH[(i * 2) % 6]), qx - 0.375 + i * 0.15, qy - 1.0, fz + 0.07));
    // 옆벽 앞: 실타래를 건 말림대와 염색 통 둘
    const rx0 = w / 2 + 0.34;
    for (const z of [fz - 0.25, fz - 1.0]) bag.add('fine', p(at(new THREE.BoxGeometry(0.06, 1.45, 0.06), rx0, 0.72, z), W[1], 0.12));
    bag.add('fine', p(at(new THREE.BoxGeometry(0.05, 0.05, 0.95), rx0, 1.4, fz - 0.62), W[3], 0.06));
    for (let i = 0; i < 4; i++) bag.add('fine', p(at(orb(0.09, 5, 3), rx0, 1.12, fz - 0.3 - i * 0.21, { s: [0.75, 2.6, 0.75] }), CLOTH[(i * 2 + 1) % 6], 0.2, i));
    [[2.6, fz + 0.38, '#5C7FA6'], [2.74, fz + 0.95, '#D9534A']].forEach(([x, z, color], i) => {
      bag.add('fine', p(at(lathe([[0.19, 0], [0.24, 0.27], [0.21, 0.27], [0.2, 0.2]], 7), x, 0, z), W[i ? 2 : 0], 0.14, i));
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.2, 7), x, 0.21, z, { rx: -Math.PI / 2 }), color));
      bag.add('fine', flat(at(lathe([[0.2, 0.1], [0.235, 0.1], [0.24, 0.15], [0.205, 0.15]], 7), x, 0, z), '#5E656E'));
    });
    // 지붕창, 굴뚝 꼭대기의 질그릇 연통
    dormer(bag, c, -1.25, { shut: '#5C7FA6', zf: 1.35 });
    bag.add('fine', p(at(lathe([[0.17, 0], [0.19, 0.04], [0.15, 0.08], [0.13, 0.19], [0.16, 0.23], [0.12, 0.23]], 6), -1.3, c.ridgeY + 0.6, -0.9), PAL.brick[1], 0.14));
    return {
      anchor: c.ridgeY + 0.9,
      door: V3(0.15, 0, fz + 1.15),
      smoke: [smoke],
      extra: (group) => group.add(sheepAt(1, -SIDE[id] * 3.3, fz - 0.3, 0.2, 0.3)), // 하나 더 지을 터의 반대쪽
    };
  },
  // 과수원: 검은 돌로 허리까지 쌓은 귤 창고. 처마 위에 커다란 귤, 문 앞에 귤 상자와 바구니, 지붕에 기댄 사다리
  orchard(bag, id, icon) {
    const w = 4.4, d = 3.3;
    const c = cottage(bag, { w, d, wallH: 2.45, rise: 2.2, colors: PAL.roof[id], seed: 37, tone: 1, cols: 7, rows: 5 });
    const fz = d / 2 + 0.03, gate = (side, off) => side === 0 && Math.abs(off) < 1.0;
    for (let k = 0; k < 2; k++) bag.add('solid', moved(stoneRing(w + 0.06, d + 0.06, { h: 0.45, out: 0.05, seed: 61 + k, tones: PAL.basalt, size: 0.66, skip: gate }), 0, c.y0 + k * 0.42, 0));
    door(bag, 0, c.y0, fz, { w: 1.4, h: 1.85, color: '#C08A4E' });
    bag.place(litWindow(0.72, 0.8), 1.5, c.y0 + 1.5, fz);
    for (const s of [1, -1]) dressedWindow(bag, s * (w / 2 + 0.03), c.y0 + 1.5, 0, (s * Math.PI) / 2, { h: 0.86, shut: PAL.roof[id][3], seed: 41 + s });
    // 커다란 귤 간판: 꼭지와 잎 두 장
    const sy = c.roofY(d / 2 + 0.2) + 0.95, sz = fz + 0.3;
    bag.add('solid', bar(V3(0, c.y1 - 0.1, sz - 0.1), V3(0, sy - 0.3, sz - 0.1), 0.14, W[3], 0.14));
    bag.put('solid', at(orb(0.62, 16, 11), 0, sy, sz, { s: [1, 0.88, 0.9] }), '#F7901E', { shade: 0.16, jitter: 0.01 });
    bag.put('solid', at(drum(0.05, 0.07, 0.16, { seg: 6 }), 0, sy + 0.58, sz), W[3], { shade: 0.05 });
    for (const s of [1, -1]) bag.put('solid', at(orb(0.3, 8, 5), s * 0.27, sy + 0.6, sz + 0.03, { s: [1, 0.2, 0.52], rz: s * 0.34 }), PAL.leaf[s > 0 ? 1 : 3], { shade: 0.14 });
    // 귤 상자: 왼쪽에 셋을 쌓고 오른쪽에는 노란 레몬 상자와 귤 바구니
    const crate = (kind, x, y, z, ry, seed) => bag.add('solid', moved(crateParts(0.78, 0.44, 0.56, { seed }), x, y, z, { ry }), moved(produce(kind, 0.68, 0.46, { seed: seed + 3, max: 12 }), x, y + 0.4, z, { ry }));
    crate('orange', -1.95, 0, fz + 0.62, 0.12, 2);
    crate('orange', -1.08, 0, fz + 0.72, -0.1, 5);
    crate('orange', -1.55, 0.5, fz + 0.62, 0.3, 7);
    crate('lemon', 1.2, 0, fz + 0.62, 0.1, 9);
    show(bag, icon, [[2.05, 0, fz + 0.72, 0.4, 1.7]]);
    // 사다리
    for (const s of [1, -1]) bag.add('solid', bar(V3(2.45 + s * 0.22, 0, fz + 0.36), V3(2.45 + s * 0.17, c.y1 + 0.35, fz - 0.62), 0.08, W[2], 0.07));
    for (let i = 0; i < 6; i++) bag.add('solid', bar(V3(2.24, 0.35 + i * 0.46, fz + 0.24 - i * 0.148), V3(2.66, 0.35 + i * 0.46, fz + 0.24 - i * 0.148), 0.06, W[0], 0.06));

    // ── 고화질 잔 조각 ──
    cottageFine(bag, c, { seed: 37, clear: [-1.2, 1.2] });
    for (const s of [1, -1]) bag.add('fine', moved(curtains(0.9, 0.86, '#FBF7EF'), s * (w / 2 + 0.03), c.y0 + 1.5, 0, { ry: (s * Math.PI) / 2 }));
    bag.add('fine', moved(doorMat('#B9743A'), 0, c.y0 - c.y0 / 3 + 0.02, fz + 0.36));
    bag.add('fine', moved(curtains(0.72, 0.8, '#FBF7EF'), 1.5, c.y0 + 1.5, fz));
    // 문 옆에 걸어 둔 밀짚모자, 바닥에 구른 귤 셋
    bag.add('fine', p(at(lathe([[0.24, 0], [0.25, 0.015], [0.12, 0.03], [0.1, 0.12], [0.001, 0.14]], 10), -1.45, c.y0 + 1.72, fz + 0.03, { rx: Math.PI / 2 }), PAL.wheat[0], 0.14), flat(at(torus(0.112, 0.016, 10, 3), -1.45, c.y0 + 1.72, fz + 0.075), PAL.cloth.red));
    for (const [x, z] of [[-0.55, 1.25], [-2.45, 1.0], [1.72, 1.2]]) bag.add('fine', p(at(orb(0.075, 7, 5), x, 0.07, fz + z), '#F7901E', 0.16));
    dormer(bag, c, -1.2, { shut: PAL.roof[id][3], zf: 1.35 });
    bag.add('fine', moved(ivy(7, { w: 1.0, h: 2.4, n: 14 }), -(w / 2 + 0.02), c.y0 + 0.7, d / 2 - 0.5, { ry: -Math.PI / 2 }));
    return { anchor: c.ridgeY + 1.0, door: V3(0, 0, fz + 1.45), smoke: [] };
  },
};
const lerp = (a, b, t) => a + (b - a) * t;

function spinningWheel() {
  const b = new Bag();
  b.add('solid', p(at(cbox(1.2, 0.1, 0.4, 0.03), 0, 0.5, 0, { rz: 0.1 }), W[0], 0.08));
  for (const [x, zz] of [[-0.5, 0.14], [-0.5, -0.14], [0.5, 0.14], [0.5, -0.14]]) b.add('solid', bar(V3(x * 1.1, 0, zz * 1.5), V3(x * 0.9, 0.48 + x * 0.1, zz), 0.08, W[1], 0.08));
  const wx = 0.33, wy = 1.1, r = 0.52;
  for (const zz of [0.11, -0.11]) b.add('solid', bar(V3(wx, 0.5, zz), V3(wx, wy + 0.1, zz), 0.07, W[1], 0.06));
  b.add('solid', p(at(torus(r, 0.05, 14, 5), wx, wy, 0), W[3], 0.06));
  for (let i = 0; i < 4; i++) b.add('solid', flat(at(new THREE.BoxGeometry(r * 2 - 0.06, 0.04, 0.04), wx, wy, 0, { rz: (i / 4) * Math.PI }), W[2]));
  b.add('solid', p(at(drum(0.07, 0.07, 0.26, { seg: 7, bevel: 0.02 }), wx, wy, 0, { rx: Math.PI / 2 }), W[0], 0.04));
  // 실패와 실
  b.add('solid', bar(V3(-0.42, 0.5, 0), V3(-0.42, 0.9, 0), 0.06, W[1], 0.06));
  b.add('solid', p(at(drum(0.075, 0.075, 0.22, { seg: 7, bevel: 0.03 }), -0.42, 0.9, 0, { rx: Math.PI / 2 }), '#FBF7EF', 0.08));
  b.add('solid', rod(V3(-0.42, 0.95, 0), V3(wx, wy + r, 0), 0.008, { color: '#FBF7EF', seg: 4 }));
  return b;
}

// ── 공장 ─────────────────────────────────────────────────────────────
// 벽돌 한 면(z=0 벽 위, 가운데 아래가 원점). holes: [x, y, w, h, arch] 자리는 비운다.
// 구멍에 걸린 벽돌은 통째로 빼지 않고 구멍 가장자리까지 잘라 쓴다(구멍 둘레에 빈 벽이 드러나지 않게).
// arch가 있으면 그 반지름의 둥근 머리를 따라 자른다(구멍 위 끝에서 arch만큼 아래가 둥근 머리의 가운데).
function brickWall(w, h, { bw = 0.64, bh = 0.3, t = 0.07, seed = 1, holes = [] } = {}) {
  const rand = rngOf(seed), out = [];
  const rowsN = Math.round(h / bh), rh = h / rowsN, n = Math.round(w / bw), cw = w / n;
  // 이 줄(y0~y1)에서 구멍이 차지하는 x 구간
  const cutOf = ([hx, hy, hw, hh, arch = 0], y0, y1) => {
    const top = hy + hh / 2, bot = hy - hh / 2;
    if (y1 <= bot + 0.02 || y0 >= top - 0.02) return null;
    let half = hw / 2;
    if (arch) {
      const cy = top - arch;
      if (y0 > cy) half = Math.sqrt(Math.max(0, arch * arch - (y0 - cy) ** 2)) * (hw / 2 / arch);
      if (half < 0.04) return null;
    }
    return [hx - half, hx + half];
  };
  for (let r = 0; r < rowsN; r++) {
    const odd = r % 2, y0 = r * rh, y1 = y0 + rh, cy = (r + 0.5) * rh;
    for (let i = 0; i < n + odd; i++) {
      const x0 = Math.max(-w / 2, -w / 2 + (i - (odd ? 0.5 : 0)) * cw), x1 = Math.min(w / 2, -w / 2 + (i + (odd ? 0.5 : 1)) * cw);
      let pieces = [[x0, x1]];
      for (const hole of holes) {
        const cut = cutOf(hole, y0, y1);
        if (!cut) continue;
        pieces = pieces.flatMap(([a, b]) => (b <= cut[0] || a >= cut[1] ? [[a, b]] : [[a, Math.min(b, cut[0])], [Math.max(a, cut[1]), b]]));
      }
      const tone = pick(PAL.brick, rand), dz = (rand() - 0.5) * 0.016;
      pieces.forEach(([a, b], k) => {
        if (b - a < 0.1) return;
        // 벽에 붙는 뒷면은 보이지 않아서 만들지 않는다(벽돌마다 세모 둘이 준다)
        const g = wallBox(b - a - 0.045, rh - 0.045, t);
        g.translate((a + b) / 2, cy, t / 2 - 0.012 + dz);
        out.push(paint(g, tone, { shade: 0.1, jitter: 0.03, seed: r * 31 + i * 3 + k }));
      });
    }
  }
  return out;
}
// 지붕 위 작은 종탑: 기둥 넷, 난간, 종, 층층이 좁아지는 지붕. (x, y, z)는 바닥 가운데.
function bellTower(bag, x, y, z, roof) {
  const r = 0.62;
  bag.put('solid', at(cbox(1.75, 0.24, 1.75, 0.05), x, y + 0.12, z), PAL.stone[2], { shade: 0.08 });
  for (const sx of [1, -1]) for (const sz of [1, -1]) bag.add('solid', bar(V3(x + sx * r, y + 0.2, z + sz * r), V3(x + sx * r, y + 1.6, z + sz * r), 0.17, W[1]));
  for (const s of [1, -1]) {
    bag.add('solid', bar(V3(x - r, y + 0.62, z + s * r), V3(x + r, y + 0.62, z + s * r), 0.1, W[2]));
    bag.add('solid', bar(V3(x + s * r, y + 0.62, z - r), V3(x + s * r, y + 0.62, z + r), 0.1, W[2]));
  }
  bag.add('solid', bar(V3(x - r, y + 1.52, z), V3(x + r, y + 1.52, z), 0.12, W[1]));
  bag.put('solid', at(lathe([[0.001, 0.5], [0.09, 0.5], [0.17, 0.44], [0.22, 0.24], [0.31, 0.06], [0.34, 0], [0.28, 0], [0.001, 0.06]], 12), x, y + 0.98, z), '#E3B341', { shade: 0.2 });
  bag.put('solid', at(orb(0.075, 7, 5), x, y + 0.97, z), '#8A6A24', { shade: 0.1 });
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const s = 2.05 - i * 0.29;
    bag.put('solid', at(cbox(s, 0.19, s, 0.05), x, y + 1.68 + i * 0.16, z), roof[i % roof.length], { shade: 0.12, jitter: 0.03, seed: i + 1 });
  }
  bag.put('solid', at(orb(0.13, 8, 5), x, y + 1.68 + tiers * 0.16 + 0.05, z), '#E3B341', { shade: 0.1 });
}

// ── 벽돌 건물의 고화질 잔 조각 ────────────────────────────────────────
// 공장과 배움터가 함께 쓰는 손질: 난간 위 덮개돌, 띠 밑의 이빨 벽돌, 앞 왼쪽 모서리의 담쟁이, 발치의 이끼와 풀.
function brickTrim(bag, { w, d, y0, y1, fz, seed = 1, front = [] }) {
  const rand = rngOf(seed * 5 + 3);
  const cap = (len, x, z, ry, i) => bag.add('fine', p(at(at(wallBox(len - 0.03, 0.46, 0.09), 0, 0, 0, { rx: -Math.PI / 2 }), x, y1 + 0.315, z, { ry }), PAL.stone[i % 2 ? 0 : 2], 0.06, i + 1));
  const nf = 9, lf = (w + 0.5) / nf, ns = 7, ls = (d - 0.42) / ns;
  for (let i = 0; i < nf; i++) for (const s of [1, -1]) cap(lf, -(w + 0.5) / 2 + lf * (i + 0.5), s * (fz + 0.02), 0, i + (s > 0 ? 0 : 1));
  for (let i = 0; i < ns; i++) for (const s of [1, -1]) cap(ls, s * (w / 2 + 0.02), -(d - 0.42) / 2 + ls * (i + 0.5), Math.PI / 2, i + (s > 0 ? 1 : 0));
  const tooth = darker(PAL.brick[3], 0.84);
  for (let i = 0; i < 12; i++) bag.add('fine', p(at(wallBox(0.17, 0.13, 0.09), -w / 2 + 0.42 + ((w - 0.84) * i) / 11, y1 - 0.1, fz + 0.105), tooth, 0.1, i));
  for (let i = 0; i < 9; i++) {
    const zc = -d / 2 + 0.42 + ((d - 0.84) * i) / 8;
    for (const s of [1, -1]) bag.add('fine', p(at(at(wallBox(0.17, 0.13, 0.09), -s * zc, y1 - 0.1, w / 2 + 0.105), 0, 0, 0, { ry: (s * Math.PI) / 2 }), tooth, 0.1, i + 20));
  }
  bag.add('fine', moved(ivy(seed + 3, { w: 0.8, h: 2.5, n: 12, lean: 0.25 }), -w / 2 + 0.25, y0 - 0.05, fz + 0.115));
  const edge = fz + 0.05;
  front.forEach((x, i) => {
    bag.add('fine', moved(mossTuft(0.1 + rand() * 0.04, seed + i), x, y0 - 0.02, edge + 0.17));
    if (i % 2 === 0) bag.add('fine', moved(grassClump(seed + i + 9), x + 0.3, 0, edge + 0.4));
  });
  for (const s of [1, -1]) {
    bag.add('fine', moved(mossTuft(0.12, seed + s + 4), s * (w / 2 + 0.22), y0 - 0.02, (rand() - 0.5) * d * 0.6));
    bag.add('fine', moved(grassClump(seed + s + 6), s * (w / 2 + 0.44), 0, (rand() - 0.5) * d * 0.7));
  }
}

// 공장: 굴뚝의 벽돌 줄과 쇠 띠·디딤쇠, 옆벽의 쇠 사다리와 쇠관, 벽 붙임쇠, 축 받침, 등불, 지붕의 못 머리와 밝은 지붕창, 앞마당의 짐
function factoryFine(bag, { w, d, y0, y1, fz, stacks }) {
  const steel = '#8B939C';
  stacks.forEach(([cx, cz, hh], k) => {
    const rAt = (y) => 0.42 - 0.04 * Math.min(1, Math.max(0, (y - 0.26) / (hh - 0.48)));
    for (let y = 0.5; y < hh - 0.3; y += 0.25) bag.add('fine', flat(at(lathe([[rAt(y) + 0.014, -0.014], [rAt(y) + 0.014, 0.014]], 10), cx, y1 + 0.1 + y, cz), darker(PAL.brick[3], 0.72)));
    for (const t of [0.3, 0.8]) bag.add('fine', p(at(lathe([[rAt(hh * t) + 0.03, -0.035], [rAt(hh * t) + 0.03, 0.035], [rAt(hh * t), 0.045]], 10), cx, y1 + 0.1 + hh * t, cz), IRON, 0.06));
    if (!k) for (let i = 0; i < 5; i++) bag.add('fine', flat(at(wallBox(0.24, 0.028, 0.07), cx, y1 + 0.45 + i * 0.2, cz + rAt(0.35 + i * 0.2) + 0.03), IRON));
  });
  // 왼쪽 옆벽의 쇠 사다리(난간 위까지 올라간다)
  const lz = -1.3, lx = -(w / 2 + 0.26), face = { ry: -Math.PI / 2 };
  for (const s of [1, -1]) {
    bag.add('fine', flat(at(wallBox(0.045, 3.2, 0.045), lx, y0 + 1.9, lz + s * 0.2, face), IRON));
    for (const y of [y0 + 0.8, y0 + 2.6]) bag.add('fine', flat(at(wallBox(0.035, 0.035, 0.2), lx + 0.1, y, lz + s * 0.2, face), IRON));
  }
  for (let i = 0; i < 9; i++) bag.add('fine', flat(at(wallBox(0.4, 0.03, 0.03), lx, y0 + 0.5 + i * 0.36, lz, face), IRON));
  // 오른쪽 옆벽을 따라 도는 쇠관: 받침쇠, 이음 고리, 손잡이 바퀴
  const px = w / 2 + 0.17, py = y0 + 2.6;
  bag.add('fine', rod(V3(px, py, -1.5), V3(px, py, 1.45), 0.07, { color: steel }), rod(V3(px, py + 0.02, 1.45), V3(px, y0 + 0.45, 1.45), 0.07, { color: steel }));
  bag.add('fine', p(at(orb(0.09, 6, 4), px, py, 1.45), steel, 0.1));
  for (const z of [-1.2, 0.1, 1.15]) bag.add('fine', flat(at(wallBox(0.05, 0.2, 0.2), w / 2 + 0.16, py, z, { ry: Math.PI / 2 }), IRON));
  for (const y of [y0 + 1.0, y0 + 1.9]) bag.add('fine', p(at(lathe([[0.07, -0.03], [0.105, -0.03], [0.105, 0.03], [0.07, 0.03]], 6), px, y, 1.45), '#6B727C', 0.06));
  bag.add('fine', p(at(torus(0.13, 0.022, 8, 3), px + 0.13, py, 0.62, { ry: Math.PI / 2 }), PAL.cloth.red, 0.06));
  bag.add('fine', flat(at(wallBox(0.022, 0.24, 0.02), px + 0.13, py, 0.62, { ry: Math.PI / 2 }), PAL.cloth.red), flat(at(wallBox(0.24, 0.022, 0.02), px + 0.13, py, 0.62, { ry: Math.PI / 2 }), PAL.cloth.red), flat(at(wallBox(0.03, 0.03, 0.14), px + 0.07, py, 0.62, { ry: Math.PI / 2 }), IRON));
  // 벽 붙임쇠: 마름모 쇠판과 가운데 못
  const plate = (x, y, z, ry = 0) => bag.add('fine', moved([poly([[0, 0.12, 0], [-0.12, 0, 0], [0, -0.12, 0], [0.12, 0, 0]], IRON), flat(at(new THREE.CircleGeometry(0.035, 5), 0, 0, 0.012), steel)], x, y, z, { ry }));
  for (const x of [-2.1, -0.975, 0.14]) plate(x, y0 + 2.62, fz + 0.074);
  plate(-(w / 2 + 0.074), y0 + 2.62, 1.2, -Math.PI / 2);
  // 톱니 축을 잡는 받침, 앞벽의 등불
  bag.add('fine', p(at(wallBox(0.34, 0.22, 0.24), 2.0, y0 + 2.68, fz + 0.12), '#5E656E', 0.1), nailHeads([[1.88, y0 + 2.68, fz + 0.243], [2.12, y0 + 2.68, fz + 0.243]], { r: 0.03, color: steel }));
  bag.add('fine', bar(V3(0.5, y0 + 2.72, fz + 0.04), V3(0.5, y0 + 2.72, fz + 0.42), 0.06, IRON, 0.06), at(scroll(0.12), 0.5, y0 + 2.6, fz + 0.2, { ry: -Math.PI / 2 }));
  placeFine(bag, lantern(0.85), 0.5, y0 + 2.7, fz + 0.38);
  // 지붕: 판 이음매의 못 머리, 불빛이 새어 나오는 지붕창
  const pw = (w - 0.1) / 4;
  bag.add('fine', floorNails([1, 2, 3].flatMap((i) => [-1, 1].flatMap((s) => [-1.5, -0.5, 0.5, 1.5].map((z) => [-(w - 0.1) / 2 + pw * i + s * 0.1, z]))), y1 + 0.154, 0.03));
  const sx = -1.25, sz = 1.0, sy = y1 + 0.27;
  bag.add('fine', p(at(wallBox(1.0, 0.66, 0.12), sx, y1 + 0.21, sz, { rx: -Math.PI / 2 }), '#6B727C', 0.08));
  for (const s of [1, -1]) {
    bag.add('fineGlow', at(poly([[s * 0.46, 0, 0.3], [s * 0.46, 0, -0.3], [0, 0.22, -0.3], [0, 0.22, 0.3]], '#FFE9A8', { toward: [s, 1, 0] }), sx, sy, sz));
    bag.add('fine', at(poly([[-0.46, 0, s * 0.3], [0.46, 0, s * 0.3], [0, 0.22, s * 0.3]], '#6B727C', { toward: [0, 0, s] }), sx, sy, sz));
  }
  bag.add('fine', flat(at(wallBox(0.05, 0.66, 0.04), sx, sy + 0.225, sz, { rx: -Math.PI / 2 }), '#3F444C'));
  // 앞마당: 쌓아 둔 짐 상자, 석탄 더미
  bag.add('fine', moved(fineCrate(0.62, 0.46, 0.5, 1), -1.95, 0, fz + 0.52, { ry: 0.2 }), moved(fineCrate(0.44, 0.34, 0.4, 2), -1.9, 0.46, fz + 0.5, { ry: -0.3 }));
  [[0, 0, 0.13], [0.2, 0.05, 0.11], [-0.18, 0.08, 0.1], [0.05, -0.14, 0.1], [0.02, 0.02, 0.1]].forEach(([x, z, r], i) => bag.add('fine', p(at(orb(r, 5, 3), -1.05 + x, i === 4 ? 0.2 : r * 0.6, fz + 0.5 + z, { s: [1.2, 0.8, 1] }), '#2E2A28', 0.3, i)));
}

// 배움터: 현관(두 짝 문, 돌 문틀, 계단, 등불), 그림책 장식판과 배움 표지, 시계 박공, 깃대, 줄지은 교실 창, 창가의 긴 의자
function schoolFine(bag, { w, d, y0, y1, fz, id, fronts, winAt }) {
  const roof = PAL.roof[id], stone = PAL.stone, dx = 1.35, leaf = roof[3];
  for (const s of [1, -1]) {
    // 두 짝 문: 아래는 널, 위는 불 켜진 유리
    bag.add('fine', p(at(wallBox(0.5, 1.75, 0.08), dx + s * 0.255, y0 + 0.875, fz + 0.1), leaf, 0.1, s + 2));
    bag.add('fine', at(decal(0.36, 0.55, darker(leaf, 0.8)), dx + s * 0.255, y0 + 0.42, fz + 0.142));
    bag.add('fineGlow', paint(at(new THREE.PlaneGeometry(0.36, 0.7), dx + s * 0.255, y0 + 1.28, fz + 0.142), PAL.glow, { shade: 0.16, jitter: 0 }));
    bag.add('fine', at(decal(0.36, 0.03, leaf), dx + s * 0.255, y0 + 1.28, fz + 0.145), at(decal(0.03, 0.7, leaf), dx + s * 0.255, y0 + 1.28, fz + 0.145));
    bag.add('fine', flat(at(wallBox(0.035, 0.18, 0.04), dx + s * 0.07, y0 + 0.85, fz + 0.16), '#E3B341'));
    // 돌 문기둥과 머릿돌
    bag.add('fine', p(at(wallBox(0.24, 1.95, 0.22), dx + s * 0.66, y0 + 0.975, fz + 0.11), stone[2], 0.1, s + 5));
    bag.add('fine', p(at(wallBox(0.32, 0.1, 0.28), dx + s * 0.66, y0 + 1.99, fz + 0.14), stone[0], 0.06));
    // 계단 옆 낮은 돌 턱과 그 위의 화분
    bag.add('fine', p(at(wallBox(0.22, 0.66, 0.62), dx + s * 1.12, 0.33, fz + 0.33), stone[1], 0.12, s + 8));
    bag.add('fine', p(at(wallBox(0.28, 0.06, 0.68), dx + s * 1.12, 0.69, fz + 0.34), stone[2], 0.04));
    bag.add('fine', moved(smallPot(s + 2), dx + s * 1.12, 0.72, fz + 0.45));
    // 문 양옆 등불
    bag.add('fine', bar(V3(dx + s * 0.66, y0 + 1.75, fz + 0.2), V3(dx + s * 0.66, y0 + 1.75, fz + 0.46), 0.05, IRON, 0.05));
    placeFine(bag, lantern(0.75), dx + s * 0.66, y0 + 1.74, fz + 0.42);
  }
  bag.add('fine', p(at(wallBox(1.08, 0.2, 0.2), dx, y0 + 1.86, fz + 0.1), stone[2], 0.08), p(at(wallBox(1.72, 0.09, 0.32), dx, y0 + 2.085, fz + 0.16), stone[0], 0.06));
  // 계단: 문턱 단과 그 아래 두 단(건물 발자국 안에서 끝난다)
  [[y0 + 0.02, 0.34], [y0 * 0.667, 0.52], [y0 * 0.333, 0.7]].forEach(([top, zEnd], i) => bag.add('fine', p(at(wallBox(2.02, top, zEnd - 0.02), dx, top / 2, fz + 0.02 + (zEnd - 0.02) / 2), stone[[2, 0, 2][i]], 0.1, i + 3)));
  // 문 위 장식판: 세워 건 그림책, 양옆의 둥근 배움 표지(초록 십자와 음표)
  const cy = y0 + 2.45;
  bag.add('fine', p(at(wallBox(0.8, 0.62, 0.05), dx, cy, fz + 0.09), '#F3E6C8', 0.06));
  for (const s of [1, -1]) bag.add('fine', p(at(wallBox(0.07, 0.69, 0.08), dx + s * 0.4, cy, fz + 0.1), W[1], 0.06), p(at(wallBox(0.87, 0.07, 0.08), dx, cy + s * 0.31, fz + 0.1), W[1], 0.06));
  placeFine(bag, itemBag('picturebook'), dx, cy, fz + 0.11, { rx: Math.PI / 2, ry: 0.25, s: 1.1 });
  const medal = (x, kind) => {
    const g = [flat(new THREE.CircleGeometry(0.19, 10), '#FBF7EF'), flat(at(torus(0.19, 0.025, 10, 3), 0, 0, 0.004), W[3])];
    if (kind === 'cross') g.push(at(decal(0.24, 0.08, '#3C9160'), 0, 0, 0.006), at(decal(0.08, 0.24, '#3C9160'), 0, 0, 0.006));
    else g.push(flat(at(new THREE.CircleGeometry(0.055, 6), -0.03, -0.08, 0.006, { s: [1.25, 0.85, 1] }), PAL.ink), at(decal(0.026, 0.2, PAL.ink), 0.024, 0.01, 0.006), at(poly([[0.03, 0.11, 0], [0.11, 0.05, 0], [0.11, 0, 0], [0.03, 0.05, 0]], PAL.ink), 0, 0, 0.006));
    bag.add('fine', moved(g, x, cy, fz + 0.08));
  };
  medal(dx - 0.75, 'cross');
  medal(dx + 0.75, 'note');
  // 난간 위 시계 박공: 돌 몸통, 지붕 색 덮개, 둥근 시계
  const py = y1 + 0.36, pz = fz + 0.03, ang = Math.atan2(0.45, 0.72), cz = pz + 0.136, ch = py + 0.44;
  bag.add('fine', p(at(new THREE.BoxGeometry(1.44, 0.5, 0.26), dx, py + 0.25, pz), stone[2], 0.08), p(at(gable(1.44, 0.45, 0.26), dx, py + 0.5, pz), stone[2], 0.06));
  for (const s of [1, -1]) bag.add('fine', p(at(new THREE.BoxGeometry(0.98, 0.07, 0.38), dx + s * 0.385, py + 0.76, pz, { rz: -s * ang }), roof[1], 0.08, s + 3));
  bag.add('fine', flat(at(new THREE.CircleGeometry(0.3, 12), dx, ch, cz), '#FBF7EF'), p(at(torus(0.3, 0.04, 12, 3), dx, ch, cz + 0.01), '#E3B341', 0.06));
  for (let i = 0; i < 4; i++) bag.add('fine', at(at(decal(0.03, 0.07, PAL.ink), 0, 0.22, 0), dx, ch, cz + 0.004, { rz: (i * Math.PI) / 2 }));
  bag.add('fine', at(at(decal(0.036, 0.17, PAL.ink), 0, 0.075, 0), dx, ch, cz + 0.005, { rz: 1.05 }), at(at(decal(0.028, 0.24, PAL.ink), 0, 0.11, 0), dx, ch, cz + 0.005, { rz: -1.05 }));
  bag.add('fine', flat(at(new THREE.CircleGeometry(0.035, 6), dx, ch, cz + 0.007), PAL.cloth.red));
  // 지붕 모서리의 깃대와 세모 깃발(글자 없음)
  const fx = 2.15, fzp = 1.55, fy = y1 + 0.15, wave = (u) => Math.sin(u * Math.PI * 1.6) * 0.07;
  bag.add('fine', p(at(wallBox(0.3, 0.3, 0.12), fx, fy + 0.06, fzp, { rx: -Math.PI / 2 }), stone[1], 0.08));
  bag.add('fine', p(at(lathe([[0.045, 0], [0.03, 2.3], [0.001, 2.3]], 5), fx, fy + 0.1, fzp), '#E9E4D8', 0.14), p(at(orb(0.06, 6, 4), fx, fy + 2.44, fzp), '#E3B341', 0.1));
  bag.add('fine', p(sheet(5, 1, (u, v) => [fx - 0.03 - u * 0.85, fy + 2.1 + (1 - v) * 0.22 * (1 - u), fzp + wave(u)], { both: true }), roof[1], 0.06));
  bag.add('fine', p(sheet(5, 1, (u, v) => [fx - 0.03 - u * 0.85, fy + 2.1 - v * 0.22 * (1 - u), fzp + wave(u)], { both: true }), '#FBF7EF', 0.06));
  // 옆벽에 줄지은 교실 창(가운데 창 양옆에 하나씩 더)
  const fineWin = (x, y, z, ry) => {
    const b = new Bag(), fr = stone[2];
    b.add('fineGlow', paint(at(new THREE.PlaneGeometry(0.72, 1.0), 0, 0, 0.035), PAL.glow, { shade: 0.16, jitter: 0 }), flat(at(new THREE.CircleGeometry(0.36, 8, 0, Math.PI), 0, 0.5, 0.035), PAL.glow));
    for (const s of [1, -1]) b.add('fine', p(at(wallBox(0.11, 1.11, 0.1), s * 0.36, 0, 0.04), fr, 0.1));
    b.add('fine', p(at(new THREE.TorusGeometry(0.36, 0.055, 3, 8, Math.PI), 0, 0.5, 0.04), fr, 0.06), p(at(wallBox(0.94, 0.11, 0.1), 0, -0.5, 0.04), fr, 0.06));
    b.add('fine', flat(at(wallBox(0.05, 1.36, 0.05), 0, 0.18, 0.05), fr), flat(at(wallBox(0.72, 0.05, 0.05), 0, 0, 0.05), fr));
    b.add('fine', p(at(wallBox(1.07, 0.09, 0.22), 0, -0.5825, 0.09), stone[0], 0.06));
    b.add('fine', p(at(new THREE.TorusGeometry(0.5, 0.075, 3, 8, Math.PI), 0, 0.5, 0.03, { s: [1, 1, 0.8] }), PAL.brick[3], 0.08), p(at(wallBox(0.17, 0.22, 0.12), 0, 1.0, 0.05), stone[2], 0.1));
    b.add('fine', curtains(0.72, 1.0, '#FBF7EF'));
    bag.place(b, x, y, z, { ry });
  };
  for (const s of [1, -1]) {
    for (const z of [-1.2, 1.2]) fineWin(s * (w / 2 + 0.075), winAt, z, (s * Math.PI) / 2);
    bag.add('fine', moved(curtains(0.72, 1.0, '#FBF7EF'), s * (w / 2 + 0.03), winAt, 0, { ry: (s * Math.PI) / 2 }));
  }
  for (const x of fronts) bag.add('fine', moved(curtains(0.72, 1.0, '#FBF7EF'), x, winAt, fz + 0.03));
  // 창 아래 긴 의자: 책가방 하나, 책 두 권
  bag.add('fine', p(at(wallBox(1.5, 0.07, 0.36), -0.975, 0.44, fz + 0.5), W[2], 0.08));
  for (const s of [1, -1]) bag.add('fine', p(at(wallBox(0.09, 0.41, 0.3), -0.975 + s * 0.62, 0.205, fz + 0.5), W[1], 0.1));
  bag.add('fine', p(at(wallBox(0.3, 0.26, 0.14), -1.35, 0.6, fz + 0.5), PAL.cloth.red, 0.12), at(decal(0.3, 0.1, darker(PAL.cloth.red, 0.8)), -1.35, 0.68, fz + 0.572), flat(at(wallBox(0.05, 0.05, 0.02), -1.35, 0.64, fz + 0.58), '#E3B341'));
  bag.add('fine', p(at(wallBox(0.3, 0.06, 0.22), -0.7, 0.505, fz + 0.5, { ry: 0.2 }), '#4F7FA8', 0.06), p(at(wallBox(0.26, 0.05, 0.2), -0.7, 0.56, fz + 0.5, { ry: -0.15 }), PAL.cloth.yellow, 0.06));
  // 종 줄
  bag.add('fine', flat(at(wallBox(0.025, 0.7, 0.025), -0.95, y1 + 0.74, -0.25), '#C9A36B'));
}

const gearStore = new Map();
function gearGeo(r, teeth) {
  const key = `${r}:${teeth}`;
  if (gearStore.has(key)) return gearStore.get(key);
  const t = 0.2, list = [];
  const body = lathe([[r * 0.3, -t / 2], [r * 0.84, -t / 2], [r * 0.9, -t / 2 + 0.04], [r * 0.9, t / 2 - 0.04], [r * 0.84, t / 2], [r * 0.62, t / 2 - 0.05], [r * 0.3, t / 2 - 0.05]], 14);
  list.push(p(at(body, 0, 0, 0, { rx: Math.PI / 2 }), '#6B727C', 0.06));
  list.push(p(at(lathe([[0.001, -t / 2], [r * 0.34, -t / 2], [r * 0.34, t / 2 + 0.02], [r * 0.3, t / 2 + 0.05], [0.001, t / 2 + 0.05]], 10), 0, 0, 0, { rx: Math.PI / 2 }), '#8B939C', 0.04));
  list.push(flat(at(lathe([[r * 0.12, t / 2], [r * 0.12, t / 2 + 0.09], [0.001, t / 2 + 0.09]], 6), 0, 0, 0, { rx: Math.PI / 2 }), '#3F444C'));
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const tooth = new THREE.BoxGeometry(r * 0.26, r * 0.3, t * 0.92);
    list.push(p(at(at(tooth, 0, r * 0.98, 0), 0, 0, 0, { rz: a }), '#5E656E', 0.04));
  }
  const g = merge(list);
  gearStore.set(key, g);
  return g;
}

// school이면 사람 섬의 배움터가 된다. 굴뚝과 톱니 대신 종탑과 책 간판, 창가의 꽃이 있다.
// 벽돌 건물의 몸통. 공장과 학교가 함께 쓴다(일터로 쓸 때는 WORKSHOP이 간판과 벨트를 더한다)
const BRICK = { w: 5.2, d: 4.2, y0: 0.5, y1: 3.5 };
function brickHall(bag, id, school = false) {
  const { w, d, y0, y1 } = BRICK, baseH = y0, wallH = y1 - y0, fz = d / 2;
  footing(bag, w + 0.1, d + 0.1, baseH, 41);
  // 벽돌 뒤 벽(줄눈 색): 벽돌 사이로 어두운 띠가 보인다
  bag.put('solid', at(cbox(w, wallH, d, 0.03), 0, y0 + wallH / 2, 0), darker(PAL.brick[3], 0.7), { shade: 0.1, jitter: 0.01 });
  const winY = 1.45, holesF = [[-1.55, winY, 0.86, 1.5], [-0.4, winY, 0.86, 1.5]];
  // 창 구멍: 창틀 바깥(둥근 머리 반지름 0.435)까지만 벽돌을 자른다
  const hole = (x) => [x, 1.4325, 0.87, 1.505, 0.435];
  bag.add('solid', moved(brickWall(w, wallH, { seed: 3, holes: holesF.map(([hx]) => hole(hx)) }), 0, y0, fz));
  bag.add('solid', moved(brickWall(w, wallH, { seed: 5, holes: [[0.9, 1.0, 1.1, 2.0]] }), 0, y0, -fz, { ry: Math.PI }));
  bag.add('solid', moved(brickWall(d, wallH, { seed: 7, holes: [hole(0)] }), w / 2, y0, 0, { ry: Math.PI / 2 }));
  bag.add('solid', moved(brickWall(d, wallH, { seed: 9, holes: [hole(0)] }), -w / 2, y0, 0, { ry: -Math.PI / 2 }));
  // 모서리 벽돌과 위 띠
  for (const sx of [1, -1]) for (const sz of [1, -1]) for (let i = 0; i < 4; i++) bag.put('solid', at(cbox(0.44, 0.66, 0.44, 0.05), sx * (w / 2 - 0.08), y0 + 0.37 + i * 0.75, sz * (fz - 0.08)), PAL.brick[(i + (sx > 0 ? 1 : 0)) % 4], { shade: 0.1, jitter: 0.03, seed: i });
  for (const sz of [1, -1]) bag.add('solid', bar(V3(-w / 2 - 0.1, y1 + 0.12, sz * (fz + 0.02)), V3(w / 2 + 0.1, y1 + 0.12, sz * (fz + 0.02)), 0.3, PAL.brick[3], 0.36));
  for (const sx of [1, -1]) bag.add('solid', bar(V3(sx * (w / 2 + 0.02), y1 + 0.12, -fz), V3(sx * (w / 2 + 0.02), y1 + 0.12, fz), 0.36, PAL.brick[3], 0.3));
  // 평지붕: 어두운 바탕 위에 판 넷. 판 색 차이는 아주 작게(바둑판처럼 보이지 않게)
  bag.put('solid', at(cbox(w - 0.1, 0.12, d - 0.1, 0.03), 0, y1 + 0.04, 0), darker(PAL.stone[1], 0.8), { shade: 0.04 });
  const pw = (w - 0.1) / 4;
  [1, 1.025, 0.975, 1.012].forEach((k, i) => bag.put('solid', at(cbox(pw - 0.04, 0.06, d - 0.16, 0.02), -(w - 0.1) / 2 + pw * (i + 0.5), y1 + 0.12, 0), darker(PAL.stone[1], k), { shade: 0.04, jitter: 0.008, seed: i + 1 }));
  // 둥근 창(불 켜짐): 돌 창턱, 둥근 머리를 두른 벽돌 아치와 이맛돌
  const win = (x, y, z, ry) => {
    const b = litWindow(0.72, 1.0, { arch: true, sill: true, frame: PAL.stone[2], sillColor: PAL.stone[0] });
    b.put('solid', at(new THREE.TorusGeometry(0.5, 0.075, 4, 8, Math.PI), 0, 0.5, 0.03, { s: [1, 1, 0.8] }), PAL.brick[3], { shade: 0.08, jitter: 0.02 });
    b.put('solid', at(cbox(0.17, 0.22, 0.12, 0.03), 0, 1.0, 0.05), PAL.stone[2], { shade: 0.1 });
    bag.place(b, x, y, z, { ry });
  };
  for (const [hx] of holesF) win(hx, y0 + winY - 0.2, fz + 0.03, 0);
  win(w / 2 + 0.03, y0 + winY - 0.2, 0, Math.PI / 2);
  win(-w / 2 - 0.03, y0 + winY - 0.2, 0, -Math.PI / 2);
  door(bag, -0.9, y0, -fz - 0.03, { ry: Math.PI, color: '#6B727C', frame: PAL.stone[3], steps: 1 });
  if (school) {
    holesF.forEach(([hx], i) => bag.place(flowerBox(0.95, 5 + i), hx, y0 + 0.55, fz + 0.2));
    // 큰 책 간판은 가벼운 화면과 먼 섬에서만 그린다. 고화질에서는 그 자리에 현관이 선다(schoolFine).
    const sign = new Bag().place(shelfSign('picturebook', { w: 1.6, h: 1.4, s: 3.2 }), 1.35, y0 + 0.95, fz + 0.1);
    bag.add('lite', sign.solid);
    bellTower(bag, -0.95, y1 + 0.14, -0.25, PAL.roof[id]);
    brickTrim(bag, { w, d, y0, y1, fz, seed: 43, front: [-2.25] });
    schoolFine(bag, { w, d, y0, y1, fz, id, fronts: holesF.map(([hx]) => hx), winAt: y0 + winY - 0.2 });
    return { bag, data: { anchor: y1 + 3.3, size: [6.4, 5.4], door: V3(0.4, 0, fz + 1.2), name: 'school' } };
  }
  // 굴뚝 둘
  const smoke = [], stacks = [[-1.5, -0.9, 1.5], [-0.35, -0.75, 1.15]];
  brickTrim(bag, { w, d, y0, y1, fz, seed: 41, front: [-1.15, -0.2, 2.35] });
  factoryFine(bag, { w, d, y0, y1, fz, stacks });
  for (const [cx, cz, hh] of stacks) {
    const stack = lathe([[0.001, 0], [0.5, 0], [0.5, 0.2], [0.42, 0.26], [0.38, hh - 0.22], [0.47, hh - 0.2], [0.47, hh], [0.3, hh], [0.3, hh - 0.25], [0.001, hh - 0.25]], 10);
    bag.put('solid', at(stack, cx, y1 + 0.1, cz), PAL.brick[0], { shade: 0.2, jitter: 0.03 });
    bag.put('solid', at(torus(0.44, 0.04, 10, 4), cx, y1 + 0.1 + hh * 0.5, cz, { rx: Math.PI / 2 }), PAL.brick[3], { shade: 0 });
    bag.put('solid', at(new THREE.CircleGeometry(0.3, 10), cx, y1 + 0.1 + hh - 0.2, cz, { rx: -Math.PI / 2 }), '#2E2A28', { shade: 0, jitter: 0 });
    smoke.push(V3(cx, y1 + hh + 0.3, cz));
  }
  // 지붕 위 환기구
  bag.put('solid', at(cbox(1.3, 0.34, 1.0, 0.05), 1.3, y1 + 0.28, 0.5), '#6B727C', { shade: 0.1 });
  for (let i = 0; i < 4; i++) bag.put('solid', at(new THREE.BoxGeometry(1.05, 0.035, 0.12), 1.3, y1 + 0.46, 0.2 + i * 0.2, { rx: 0.5 }), '#3F444C', { shade: 0, jitter: 0 });
  // 관
  bag.add('solid', p(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(2.0, y1 - 0.2, fz + 0.14), V3(2.0, y0 + 1.6, fz + 0.2), V3(2.0, y0 + 0.5, fz + 0.2)]), 6, 0.09, 6), '#8B939C', 0.1));
  // 톱니가 붙는 받침
  bag.put('solid', at(cbox(2.0, 0.2, 0.2, 0.04), 1.35, y0 + 0.5, fz + 0.1), PAL.stone[3], { shade: 0.06 });
  return {
    bag,
    data: { anchor: y1 + 2.4, smoke, size: [6.4, 5.4], door: V3(0.4, 0, fz + 1.2), name: 'factory' },
    // 톱니는 따로 돈다(userData.spin: 초마다 도는 각, axis: 축)
    extra(group) {
      const mk = (r, teeth, x, y, speed, phase) => {
        const m = new THREE.Mesh(gearGeo(r, teeth), MAT.toy);
        m.position.set(x, y, fz + 0.22);
        m.rotation.z = phase;
        m.castShadow = true;
        m.name = 'gear';
        m.userData.spin = speed;
        m.userData.axis = 'z';
        group.add(m);
        return m;
      };
      group.userData.gears = [mk(0.72, 10, 1.05, y0 + 1.3, 0.7, 0), mk(0.4, 6, 1.98, y0 + 1.95, -1.1667, 0.42), mk(0.4, 6, 1.9, y0 + 0.62, -1.1667, 0.1)];
    },
  };
}
// 지붕에 세운 큰 간판: 멀리서도 무엇을 만들고 가르치는 곳인지 보인다
function roofSign(bag, icon, lift = 0.7) {
  const { d, y1 } = BRICK, x = 1.35, z = d / 2 - 0.35;
  for (const s of [1, -1]) bag.add('solid', bar(V3(x + s * 0.55, y1 + 0.2, z - 0.08), V3(x + s * 0.55, y1 + lift + 0.05, z - 0.08), 0.13, W[3], 0.13));
  bag.place(shelfSign(icon, { w: 1.7, h: 1.35, s: 2.8 }), x, y1 + lift, z);
}
// 공장 앞 벨트: 왼쪽 쇠 덮개에서 물건이 나와 오른쪽 상자로 들어간다
const BELT = { x: 2.3, y: 0.76, z: BRICK.d / 2 + 0.62 };
function beltParts(bag, icon) {
  const { x, y, z } = BELT;
  bag.add('solid', p(at(cbox(x * 2, 0.08, 0.5, 0.035), 0, y - 0.04, z), '#4A4E57', 0.05));
  for (const s of [1, -1]) {
    bag.add('solid', bar(V3(-x, y - 0.05, z + s * 0.29), V3(x, y - 0.05, z + s * 0.29), 0.17, '#E3B341', 0.08));
    for (const lx of [-1.7, -0.55, 0.6, 1.75]) bag.add('solid', bar(V3(lx, 0, z + s * 0.27), V3(lx, y - 0.1, z + s * 0.27), 0.1, '#6B727C', 0.1));
    bag.add('fine', nailHeads(Array.from({ length: 10 }, (_, i) => [-2.0 + i * 0.44, y - 0.05, z + s * 0.335]), { r: 0.024, color: '#8A6A1E' }));
  }
  bag.add('solid', p(at(drum(0.12, 0.12, 0.6, { seg: 10 }), x, y - 0.08, z, { rx: Math.PI / 2 }), '#8B939C', 0.08));
  // 나오는 곳
  bag.add('solid', p(at(cbox(0.86, 0.95, 1.0, 0.06), -x + 0.05, y + 0.12, z - 0.1), '#8FA3AD', 0.12), flat(at(new THREE.PlaneGeometry(0.62, 0.56), -x + 0.482, y + 0.3, z, { ry: Math.PI / 2 }), '#2E3238'));
  bag.add('solid', p(at(cbox(0.96, 0.1, 1.1, 0.03), -x + 0.05, y + 0.62, z - 0.1), '#E3B341', 0.06));
  bag.add('fine', nailHeads([[-0.3, 0.45], [0.38, 0.45], [-0.3, -0.25], [0.38, -0.25]].map(([a, b]) => [-x + a, y + b, z + 0.405]), { r: 0.03, color: '#5E6C75' }));
  // 담는 상자
  bag.add('solid', moved(crateParts(0.84, 0.46, 0.72, { seed: 3 }), x + 0.42, 0, z));
  bag.place(itemBag(icon), x + 0.42, 0.26, z, { ry: 0.3, s: 1.1 });
}
function beltItems(icon) {
  const group = new THREE.Group();
  const n = Math.max(2, Math.min(5, Math.floor(2600 / Math.max(1, itemBag(icon).count())))), gap = 4.2 / n; // 세모가 많은 물건은 덜 올린다
  const items = Array.from({ length: n }, () => buildItem(icon));
  group.add(...items);
  group.userData.update = (dt, t) => items.forEach((item, i) => {
    const left = 4.2 - ((t * 0.32 + i * gap) % 4.2), k = Math.min(1, left / 0.4); // 끝에 닿으면 상자 속으로 쏙 떨어진다
    item.position.set(BELT.x + 0.2 - left, BELT.y - (1 - k) * 0.35, BELT.z);
    item.scale.setScalar(Math.max(0.01, 1.05 * k));
  });
  group.userData.update(0, 0);
  return group;
}
// 건물에 딸린 양. 건물은 섬에서 BUILD_SCALE만큼 커지므로 양은 그만큼 줄여 들판의 양과 같은 크기로 둔다
function sheepAt(n, x, z, hx, hz) {
  const flock = buildFlock({ n, hx: hx * BUILD_SCALE, hz: hz * BUILD_SCALE, seed: 9 });
  flock.scale.setScalar(1 / BUILD_SCALE);
  flock.position.set(x, 0, z);
  return flock;
}

// ── 하나 더 짓기 ───────────────────────────────────────────────────────
// 특산물에 맞는 것을 하나 더: 공장, 학교, 양 우리, 새 귤밭. 나머지는 같은 건물을 한 채 더
export function buildFactory({ island = 'A', icon = null } = {}) {
  const id = PAL.roof[island] ? island : 'A';
  const kind = kindOf(icon ?? DEFAULT_ICON[id]);
  return finish(`more:${kind}:${kind === 'factory' ? '' : id}`, () => {
    const bag = new Bag();
    if (YARD[kind]) return YARD[kind](bag, id);
    return ['lunch', 'factory', 'school'].includes(kind) ? brickHall(bag, id, kind === 'school') : { bag, ...TOWN[kind](bag) };
  }, { swap: true });
}
const YARD = {
  // 양 우리: 울타리를 두른 마당과 짚을 깐 헛간. 양 세 마리
  ranch(bag, id) {
    const hw = 2.95, hd = 2.45, shed = -1.4;
    const fence = (x1, z1, x2, z2) => {
      const a = V3(x1, 0, z1), b = V3(x2, 0, z2), n = Math.max(1, Math.round(a.distanceTo(b) / 1.15));
      for (let i = 0; i <= n; i++) bag.add('solid', p(at(cbox(0.14, 0.92, 0.14, 0.035), lerp(x1, x2, i / n), 0.45, lerp(z1, z2, i / n)), W[i % 3], 0.14, i));
      for (const y of [0.34, 0.68]) bag.add('solid', bar(V3(x1, y, z1), V3(x2, y, z2), 0.1, W[y > 0.5 ? 0 : 2], 0.06));
    };
    fence(-hw, hd, -0.75, hd);
    fence(0.75, hd, hw, hd);
    for (const s of [1, -1]) fence(s * hw, hd, s * hw, -hd);
    fence(-hw, -hd, hw, -hd);
    // 헛간: 기둥 넷, 뒤와 옆 널벽, 기와지붕, 짚 바닥
    for (const sx of [1, -1]) for (const sz of [1, -1]) bag.add('solid', p(at(cbox(0.2, 2.1, 0.2, 0.04), sx * 1.95, 1.05, shed + sz * 0.8), W[1], 0.12));
    for (let i = 0; i < 8; i++) bag.add('solid', p(at(cbox(0.49, 1.5, 0.07, 0.02), -1.75 + i * 0.5, 0.85, shed - 0.8), W[(i * 2) % 3], 0.16, i));
    for (const sx of [1, -1]) for (let i = 0; i < 3; i++) bag.add('solid', p(at(cbox(0.07, 1.3, 0.5, 0.02), sx * 1.95, 0.75, shed - 0.55 + i * 0.52), W[(i + 1) % 3], 0.16, i));
    bag.add('solid', bar(V3(-2.1, 2.1, shed + 0.82), V3(2.1, 2.1, shed + 0.82), 0.18, W[1], 0.16), bar(V3(-2.1, 2.1, shed - 0.82), V3(2.1, 2.1, shed - 0.82), 0.18, W[1], 0.16));
    bag.add('solid', moved(tiledRoof({ width: 4.9, run: 1.25, rise: 1.0, cols: 8, rows: 3, colors: PAL.roof[id], seed: 51, fasciaColor: W[1] }), 0, 3.1, shed));
    bag.put('solid', at(cbox(3.8, 0.1, 1.55, 0.04), 0, 0.05, shed), PAL.wheat[1], { shade: 0.08, jitter: 0.03 });
    // 짚단 셋, 물통, 문 위 간판
    for (const [x, y, z, ry] of [[-1.35, 0.32, shed - 0.25, 0.1], [-0.55, 0.32, shed - 0.35, -0.15], [-0.95, 0.74, shed - 0.3, 0.2]]) {
      bag.add('solid', p(at(cbox(0.74, 0.42, 0.56, 0.05), x, y, z, { ry }), PAL.wheat[0], 0.2));
      for (const k of [-0.2, 0.2]) bag.add('solid', flat(at(new THREE.BoxGeometry(0.03, 0.43, 0.575), x + Math.cos(ry) * k, y, z - Math.sin(ry) * k, { ry }), '#B98A3E'));
    }
    bag.add('solid', p(at(cbox(1.1, 0.34, 0.5, 0.04), 1.15, 0.22, shed), W[2], 0.12), flat(at(new THREE.PlaneGeometry(0.96, 0.36), 1.15, 0.395, shed, { rx: -Math.PI / 2 }), '#8FD2E0'));
    for (const s of [1, -1]) bag.add('solid', p(at(cbox(0.18, 2.0, 0.18, 0.04), s * 0.78, 1.0, hd), W[1], 0.12));
    bag.add('solid', bar(V3(-1.05, 2.02, hd), V3(1.05, 2.02, hd), 0.2, W[3], 0.18));
    bag.place(shelfSign('blanket', { w: 1.05, h: 0.8, s: 1.3 }), 0, 2.16, hd);
    bag.add('fine', [-2.4, -1.7, 1.6, 2.5].flatMap((x, i) => moved(grassClump(i + 3, 0.26), x, 0, hd + 0.12)));
    for (let i = 0; i < 18; i++) bag.add('fine', p(at(new THREE.ConeGeometry(0.014, 0.3, 3), -1.9 + ((i * 0.77) % 3.8), 0.11, shed - 0.6 + ((i * 0.53) % 1.5), { rz: Math.PI / 2, ry: i * 1.3 }), PAL.wheat[i % 4], 0.06, i));
    return { bag, data: { anchor: 4.0, size: [6.2, 5.2], door: V3(0, 0, hd + 0.9), name: 'pen' }, extra: (group) => group.add(sheepAt(3, 0, 0.75, 1.9, 0.9)) };
  },
  // 새 귤밭: 검은 돌담 안에 귤 상자와 바구니, 사다리. 나무는 잎 송이 재질이 있는 isle.mjs가 심는다(GROVE.yard)
  orchard(bag, id) {
    const gate = (side, off) => side === 0 && Math.abs(off) < 0.85;
    for (let k = 0; k < 2; k++) bag.add('solid', moved(stoneRing(5.75, 4.75, { h: 0.34, out: 0.08, seed: 71 + k, tones: PAL.basalt, size: 0.6, skip: gate }), 0, k * 0.31, 0));
    for (const [x, y, z, ry, seed] of [[-0.45, 0, 0.35, 0.2, 2], [0.42, 0, 0.5, -0.12, 5], [0.0, 0.48, 0.42, 0.05, 8]]) bag.add('solid', moved(crateParts(0.74, 0.42, 0.54, { seed }), x, y, z, { ry }), moved(produce('orange', 0.64, 0.44, { seed: seed + 4, max: 12 }), x, y + 0.38, z, { ry }));
    bag.place(itemBag('farmer'), 0.95, 0, 1.35, { s: 1.6, ry: 0.4 });
    for (const s of [1, -1]) bag.add('solid', bar(V3(0.95 + s * 0.2, 0, -0.35), V3(1.35 + s * 0.15, 2.0, -0.95), 0.08, W[2], 0.07));
    for (let i = 0; i < 5; i++) bag.add('solid', bar(V3(0.8 + i * 0.075, 0.3 + i * 0.36, -0.44 - i * 0.108), V3(1.2 + i * 0.07, 0.3 + i * 0.36, -0.44 - i * 0.108), 0.06, W[0], 0.06));
    for (const [x, z] of [[-1.2, 1.2], [0.2, 1.5], [1.75, 0.2], [-0.4, -0.6]]) bag.add('fine', p(at(orb(0.07, 7, 5), x, 0.065, z), '#F7901E', 0.16));
    bag.add('fine', [-2.5, -1.5, 1.4, 2.4].flatMap((x, i) => moved(grassClump(i + 5, 0.24), x, 0, 2.62)));
    return { bag, data: { anchor: 3.4, size: [6.2, 5.2], door: V3(0, 0, 3.3), name: 'grove' } };
  },
};

// ── 연구소 ───────────────────────────────────────────────────────────
export function buildLab({ island = 'B' } = {}) {
  return finish('lab', () => {
    const bag = new Bag();
    const w = 4.6, d = 4.4, baseH = 0.5, wallH = 2.4, y0 = baseH, y1 = y0 + wallH, fz = d / 2;
    footing(bag, w, d, baseH, 51);
    bag.put('solid', at(cbox(w, wallH + 0.06, d, 0.04), 0, y0 + wallH / 2, 0), PAL.plaster[0], { shade: 0.12, jitter: 0.012 });
    frameBox(bag, w, d, y0, wallH, W[0]);
    // 나무 지붕 판
    const ty = y1 + 0.04;
    bag.put('solid', at(cbox(w + 0.6, 0.3, d + 0.6, 0.07), 0, ty + 0.12, 0), W[0], { shade: 0.12 });
    // 윗판은 널 다섯 장(색 차이는 아주 작게)
    [1, 0.95, 1.03, 0.97, 1.01].forEach((k, i) => bag.put('solid', at(cbox(w + 0.2, 0.1, (d + 0.2) / 5 - 0.03, 0.025), 0, ty + 0.3, -(d + 0.2) / 2 + ((d + 0.2) * (i + 0.5)) / 5), darker(W[2], k), { shade: 0.06, jitter: 0.015, seed: i + 1 }));
    // 유리 돔
    const R = 1.7, dy = ty + 0.36;
    bag.put('solid', at(lathe([[R + 0.12, 0], [R + 0.2, 0.05], [R + 0.2, 0.2], [R + 0.05, 0.26], [R - 0.08, 0.26], [R - 0.08, 0]], 16), 0, dy - 0.04, 0), '#7A8590', { shade: 0.08 });
    const glass = new THREE.SphereGeometry(R, 16, 5, 0, TAU, 0, Math.PI / 2);
    bag.put('glass', at(glass, 0, dy + 0.2, 0), '#BFE9F0', { shade: 0.25, jitter: 0 });
    for (let i = 0; i < 3; i++) bag.put('solid', at(torus(R + 0.02, 0.05, 10, 4, Math.PI), 0, dy + 0.2, 0, { ry: (i / 3) * Math.PI }), '#7A8590', { shade: 0.05 });
    bag.put('solid', at(torus(R * 0.76, 0.04, 14, 4), 0, dy + 0.2 + R * 0.65, 0, { rx: Math.PI / 2 }), '#7A8590', { shade: 0 });
    bag.put('solid', at(drum(0.16, 0.2, 0.16, { seg: 8, bevel: 0.04 }), 0, dy + 0.2 + R + 0.04, 0), '#7A8590', { shade: 0.05 });
    // 돔 안: 탁자와 플라스크
    bag.put('solid', at(cbox(1.5, 0.12, 0.8, 0.03), 0.1, dy + 0.5, -0.1), W[2], { shade: 0.06 });
    for (const sx of [1, -1]) bag.put('solid', at(cbox(0.1, 0.34, 0.6, 0.02), 0.1 + sx * 0.6, dy + 0.28, -0.1), W[1], { shade: 0.06 });
    const flask = (x, z, s, color) => {
      bag.put('glow', at(lathe([[0.001, 0], [0.22, 0], [0.25, 0.04], [0.09, 0.34], [0.001, 0.34]], 8), x, dy + 0.57, z, { s }), color, { shade: 0.3, jitter: 0 });
      bag.put('glass', at(lathe([[0.26, 0.03], [0.09, 0.36], [0.08, 0.56], [0.11, 0.6]], 8), x, dy + 0.57, z, { s }), '#E8F6F8', { shade: 0, jitter: 0 });
    };
    flask(-0.3, 0, 1.2, '#7BE08A');
    flask(0.35, -0.2, 0.95, '#58C7E8');
    flask(0.62, 0.15, 0.7, '#F6C445');
    // 관: 돔에서 옆벽으로
    for (const s of [1, -1]) {
      const curve = new THREE.CatmullRomCurve3([V3(s * (R - 0.1), dy + 0.75, -0.4), V3(s * (R + 0.45), dy + 0.8, -0.4), V3(s * (w / 2 + 0.34), dy + 0.25, -0.4), V3(s * (w / 2 + 0.34), y0 + 1.1, -0.4), V3(s * (w / 2 + 0.05), y0 + 0.85, -0.4)], false, 'catmullrom', 0.3);
      bag.add('solid', p(new THREE.TubeGeometry(curve, 12, 0.11, 6), '#8B939C', 0.12));
      for (const [x, y, rz] of [[s * (R + 0.45), dy + 0.8, 0.9], [s * (w / 2 + 0.34), y0 + 1.6, 0]]) bag.put('solid', at(torus(0.13, 0.045, 7, 4), x, y, -0.4, { rx: Math.PI / 2, rz: s * rz }), '#6B727C', { shade: 0 });
    }
    // 앞: 둥근 문, 둥근 창, 등
    door(bag, -1.05, y0, fz + 0.03, { arch: true, w: 0.95, h: 1.3, color: W[0], frame: PAL.stone[1] });
    bag.put('glow', at(new THREE.CircleGeometry(0.17, 10), -1.05, y0 + 1.2, fz + 0.1), PAL.glow, { shade: 0, jitter: 0 });
    bag.put('solid', at(torus(0.18, 0.04, 10, 4), -1.05, y0 + 1.2, fz + 0.1), W[3], { shade: 0 });
    bag.place(litWindow(1.25, 0.8, { arch: true }), 0.95, y0 + 1.05, fz + 0.03);
    bag.put('glow', at(orb(0.15, 8, 5), -1.95, y0 + 1.75, fz + 0.14), PAL.glow, { shade: 0.1, jitter: 0 });
    bag.put('solid', at(torus(0.16, 0.04, 8, 4), -1.95, y0 + 1.75, fz + 0.1), '#6B727C', { shade: 0 });
    bag.add('solid', bar(V3(-0.2, y0 + 1.95, fz + 0.02), V3(-0.2, y0 + 1.95, fz + 0.32), 0.06, '#4A4E57', 0.06));
    bag.place(lantern(0.8), -0.2, y0 + 1.93, fz + 0.28);
    for (const s of [1, -1]) dressedWindow(bag, s * (w / 2 + 0.03), y0 + 1.3, 0.7, (s * Math.PI) / 2, { frame: W[1], seed: 51 + s });

    // ── 고화질 잔 조각 ──
    const steel = '#8B939C', brass = '#E3B341';
    // 지붕 판 밑 그늘, 모서리 기둥의 나무못, 지붕 널의 못 머리
    const tone = darker(PAL.plaster[0], 1.03);
    bag.add('fine', at(shadeBand(w - 0.3, 0.5, tone, 0.6), 0, y1 - 0.24, fz + 0.004));
    for (const s of [1, -1]) bag.add('fine', at(shadeBand(d - 0.3, 0.5, tone, 0.6), s * (w / 2 + 0.004), y1 - 0.24, 0, { ry: (s * Math.PI) / 2 }));
    bag.add('fine', nailHeads([[-1, y1 - 0.1], [1, y1 - 0.1], [-1, y0 + 0.07], [1, y0 + 0.07]].map(([s, y]) => [s * (w / 2 - 0.04), y, fz + 0.104]), { r: 0.04, color: darker(W[0], 0.5), seg: 6 }));
    bag.add('fine', floorNails([0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((s) => [s * (w / 2 - 0.05), -(d + 0.2) / 2 + ((d + 0.2) * (i + 0.5)) / 5])), ty + 0.354));
    // 돔 받침 테의 둥근 못, 돔 꼭대기의 바람개비 풍속계
    for (let i = 0; i < 16; i++) bag.add('fine', flat(at(at(new THREE.CircleGeometry(0.04, 5), 0, dy + 0.085, R + 0.204), 0, 0, 0, { ry: (i / 16) * TAU + 0.2 }), '#A9B2BC'));
    const topY = dy + 0.2 + R + 0.12;
    bag.add('fine', rod(V3(0, topY, 0), V3(0, topY + 0.46, 0), 0.02, { color: IRON, seg: 5 }), p(at(orb(0.045, 5, 3), 0, topY + 0.5, 0), brass, 0.1));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5, ex = Math.cos(a) * 0.27, ez = Math.sin(a) * 0.27;
      bag.add('fine', rod(V3(0, topY + 0.36, 0), V3(ex, topY + 0.36, ez), 0.012, { color: IRON, seg: 4 }), p(at(orb(0.06, 5, 3), ex, topY + 0.36, ez), PAL.cloth.red, 0.14, i));
    }
    // 지붕 모서리의 망원경: 세 다리, 파란 몸통, 놋쇠 테
    const tx = 1.85, tz = 1.7, tb = ty + 0.35, ta = V3(tx - 0.3, tb + 0.5, tz + 0.1), te = V3(tx + 0.3, tb + 0.92, tz - 0.12), dir = te.clone().sub(ta).normalize();
    for (let i = 0; i < 3; i++) bag.add('fine', rod(V3(tx, tb + 0.62, tz), V3(tx + Math.cos(i * 2.1 + 0.4) * 0.3, tb, tz + Math.sin(i * 2.1 + 0.4) * 0.3), 0.02, { color: W[3], seg: 4 }));
    bag.add('fine', rod(ta, te, 0.075, { color: '#4F7FA8', seg: 7 }), rod(te.clone().addScaledVector(dir, -0.1), te.clone().addScaledVector(dir, 0.04), 0.095, { color: brass, seg: 7 }), rod(ta.clone().addScaledVector(dir, -0.1), ta, 0.045, { color: brass, seg: 5 }));
    // 돔 안: 지구본과 책 더미
    bag.add('fine', p(at(lathe([[0.16, 0], [0.03, 0.06], [0.03, 0.2]], 6), -1.05, dy, 0.4), W[3], 0.1), p(at(orb(0.23, 7, 5), -1.05, dy + 0.43, 0.4), '#6FB7E0', 0.2), p(at(torus(0.25, 0.018, 8, 3, Math.PI), -1.05, dy + 0.43, 0.4, { rz: -Math.PI / 2 + 0.4 }), brass, 0));
    [['#D9534A', 0.2], ['#F6C445', -0.25], ['#8FD3C1', 0.1]].forEach(([color, turn], i) => bag.add('fine', p(at(new THREE.BoxGeometry(0.34, 0.07, 0.26), 0.95, dy + 0.035 + i * 0.07, 0.65, { ry: turn }), color, 0.06, i)));
    // 앞벽: 창턱의 약병, 눈금판과 관, 알림 불 둘
    ['#7BE08A', '#58C7E8', '#F6C445', '#F2A7BD'].forEach((color, i) => bag.add('fine', p(at(lathe([[0.05, 0], [0.05, 0.1], [0.02, 0.13], [0.02, 0.18]], 5), 0.5 + i * 0.3, y0 + 0.615, fz + 0.17), color, 0.2, i)));
    const gx = 1.92, gy = y0 + 1.7, gz = fz + 0.03;
    bag.add('fine', flat(at(new THREE.CircleGeometry(0.13, 10), gx, gy, gz), '#FBF7EF'), p(at(torus(0.13, 0.022, 10, 3), gx, gy, gz + 0.006), brass, 0.06));
    bag.add('fine', at(at(decal(0.02, 0.1, PAL.cloth.red), 0, 0.045, 0), gx, gy, gz + 0.004, { rz: -0.7 }), flat(at(new THREE.CircleGeometry(0.02, 5), gx, gy, gz + 0.006), IRON));
    bag.add('fine', p(at(wallBox(0.055, 1.3, 0.05), gx, gy - 0.78, gz + 0.01), steel, 0.1), flat(at(wallBox(0.13, 0.07, 0.08), gx, y0 + 0.75, gz + 0.02), '#6B727C'));
    for (const [k, color] of [[-1, '#7BE08A'], [1, PAL.cloth.red]]) bag.add('fine', at(bulb(0.045, color), gx + k * 0.08, gy + 0.26, gz + 0.03));
    // 옆벽 관의 손잡이 바퀴와 받침쇠
    for (const s of [1, -1]) {
      const vx = s * (w / 2 + 0.34), turn = { ry: (s * Math.PI) / 2 };
      bag.add('fine', p(at(torus(0.14, 0.022, 8, 3), vx + s * 0.16, y0 + 2.1, -0.4, turn), PAL.cloth.red, 0.06));
      bag.add('fine', flat(at(wallBox(0.022, 0.26, 0.02), vx + s * 0.16, y0 + 2.1, -0.4, turn), PAL.cloth.red), flat(at(wallBox(0.26, 0.022, 0.02), vx + s * 0.16, y0 + 2.1, -0.4, turn), PAL.cloth.red), flat(at(wallBox(0.03, 0.03, 0.16), vx + s * 0.08, y0 + 2.1, -0.4, turn), IRON));
      bag.add('fine', flat(at(wallBox(0.05, 0.06, 0.3), s * (w / 2 + 0.17), y0 + 1.5, -0.4, turn), IRON));
      bag.add('fine', moved(curtains(0.9, 1.0, '#FBF7EF'), s * (w / 2 + 0.03), y0 + 1.3, 0.7, turn));
      bag.add('fine', moved(mossTuft(0.12, 52 + s), s * (w / 2 + 0.2), y0 - 0.02, 1.2), moved(grassClump(55 + s), s * (w / 2 + 0.42), 0, -1.3));
    }
    // 문 앞 깔개, 발치의 이끼와 화분
    bag.add('fine', moved(doorMat('#4F7FA8', 0.66), -1.05, y0 - y0 / 3 + 0.02, fz + 0.39));
    bag.add('fine', moved(mossTuft(0.11, 57), 1.5, y0 - 0.02, fz + 0.2), moved(mossTuft(0.1, 58), -2.0, y0 - 0.02, fz + 0.2), moved(grassClump(59), 1.9, 0, fz + 0.42));
    for (const [x, z, k] of [[-0.1, fz + 0.4, 1], [0.28, fz + 0.5, 2]]) bag.add('fine', moved(smallPot(k), x, 0, z));
    // 앞벽: 등불 아래 걸어 둔 설계 그림(파란 종이에 흰 줄), 문 옆 회벽이 떨어져 드러난 벽돌
    const px = -0.2, py = y0 + 1.02, pz = fz + 0.03;
    bag.add('fine', p(at(wallBox(0.56, 0.68, 0.04), px, py, pz + 0.02), W[3], 0.08), at(decal(0.46, 0.58, '#4F7FA8'), px, py, pz + 0.042));
    bag.add('fine', flat(at(torus(0.1, 0.009, 8, 3), px - 0.04, py + 0.1, pz + 0.046), '#E6F1F8'), flat(at(torus(0.045, 0.008, 6, 3), px + 0.11, py + 0.02, pz + 0.046), '#E6F1F8'));
    for (const [dx, dy2, len, rz] of [[0, -0.14, 0.36, 0], [0, -0.2, 0.36, 0], [-0.08, -0.25, 0.2, 0], [0.03, 0.1, 0.3, 0.6]]) bag.add('fine', at(decal(len, 0.012, '#E6F1F8'), px + dx, py + dy2, pz + 0.044, { rz }));
    bag.add('fine', nailHeads([[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => [px + a * 0.2, py + b * 0.26, pz + 0.046]), { r: 0.014, color: brass, seg: 5 }));
    bag.add('fine', moved(brickPatch(61, 4), -1.83, y0 + 0.52, fz + 0.035, { s: 0.72 }));
    // 옆벽 뒤쪽: 회벽 사이로 드러난 벽돌과 타고 오르는 덩굴(왼쪽), 벽에 기대 둔 연장 상자(오른쪽)
    for (const s of [1, -1]) bag.add('fine', moved(brickPatch(62 + s, 5), s * (w / 2 + 0.035), y0 + (s > 0 ? 1.55 : 0.6), -1.45, { ry: (s * Math.PI) / 2, s: 0.85 }));
    bag.add('fine', moved(ivy(64, { w: 0.9, h: 2.3, n: 11, lean: 0.25 }), -(w / 2 + 0.03), y0 - 0.05, -1.35, { ry: -Math.PI / 2 }));
    bag.add('fine', moved(fineCrate(0.5, 0.36, 0.42, 5), w / 2 + 0.5, 0, -1.75, { ry: 0.12 }));
    bag.add('fine', p(at(lathe([[0.001, 0], [0.09, 0], [0.1, 0.02], [0.04, 0.14], [0.04, 0.2], [0.001, 0.2]], 6), w / 2 + 0.44, 0.36, -1.7), '#58C7E8', 0.2), p(at(lathe([[0.001, 0], [0.06, 0], [0.06, 0.12], [0.001, 0.12]], 6), w / 2 + 0.6, 0.36, -1.83), '#7BE08A', 0.2));
    // 지붕 위: 흰 백엽상(날씨를 재는 상자)과 올라오는 뚜껑 문
    const sx = -1.75, sz = -1.65, sy = ty + 0.35;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bag.add('fine', flat(at(new THREE.BoxGeometry(0.035, 0.34, 0.035), sx + a * 0.15, sy + 0.17, sz + b * 0.15), '#EDE7DA'));
    bag.add('fine', p(at(new THREE.BoxGeometry(0.4, 0.3, 0.4), sx, sy + 0.49, sz), '#FBF7EF', 0.1));
    for (let k = 0; k < 3; k++) bag.add('fine', at(decal(0.32, 0.022, '#C9C2B2'), sx, sy + 0.41 + k * 0.08, sz + 0.202), at(decal(0.32, 0.022, '#C9C2B2'), sx + 0.202, sy + 0.41 + k * 0.08, sz, { ry: Math.PI / 2 }), at(decal(0.32, 0.022, '#C9C2B2'), sx - 0.202, sy + 0.41 + k * 0.08, sz, { ry: -Math.PI / 2 }));
    for (const s of [1, -1]) bag.add('fine', p(at(new THREE.BoxGeometry(0.3, 0.035, 0.5), sx + s * 0.115, sy + 0.71, sz, { rz: -s * 0.5 }), '#EDE7DA', 0.08));
    const hx = 1.75, hz = -1.7;
    bag.add('fine', p(at(wallBox(0.62, 0.62, 0.05), hx, sy + 0.025, hz, { rx: -Math.PI / 2 }), darker(W[1], 0.9), 0.06), flat(at(torus(0.06, 0.014, 6, 3), hx, sy + 0.056, hz + 0.18, { rx: Math.PI / 2 }), IRON));
    for (const s of [1, -1]) bag.add('fine', flat(at(new THREE.BoxGeometry(0.07, 0.02, 0.2), hx + s * 0.2, sy + 0.056, hz - 0.22), IRON));
    return { bag, data: { anchor: dy + R + 1.2, smoke: [V3(0, dy + R + 0.5, 0)], size: [6.2, 5.6], door: V3(-1.05, 0, fz + 1.2), name: 'lab' } };
  }, { swap: true });
}

// ── 선착장 ───────────────────────────────────────────────────────────
// 바다 쪽이 +z. 바닥 높이는 userData.deckY. 기둥은 물 아래까지 내려간다.
export function buildDock({ broken = false } = {}) {
  return finish(`dock:${broken ? 1 : 0}`, () => {
    const bag = new Bag(), rand = rngOf(broken ? 77 : 12);
    const w = 3.3, z0 = -3.4, z1 = 3.0, deck = 0.65, n = 14, step = (z1 - z0) / n;
    const j = (k) => (rand() - 0.5) * 2 * k;
    for (let i = 0; i < n; i++) {
      const z = z0 + step * (i + 0.5);
      const g = cbox(w + j(0.12), 0.12, step - 0.035, 0.03);
      if (!broken) at(g, j(0.03), deck - 0.06, z, { ry: j(0.012) });
      else if (i % 5 === 2 || i === 9) continue;
      else if (i % 3 === 1) at(g, j(0.5), deck - 0.3 - rand() * 0.35, z, { ry: j(0.3), rz: j(0.35), rx: j(0.1) });
      else at(g, j(0.08), deck - 0.07 - rand() * 0.06, z, { ry: j(0.06), rz: j(0.07) });
      bag.add('solid', p(g, W[(i * 7 + (i % 3)) % 3], 0.1, i + 1));
      // 널을 밑의 멍에에 박은 못 머리(멍에 두 줄 위에 하나씩)
      if (!broken) for (const x of [-1.15, 1.15]) bag.add('solid', flat(at(new THREE.CircleGeometry(0.026, 5), x, deck + 0.004, z, { rx: -Math.PI / 2 }), '#4A4E57'));
    }
    for (const sx of [1, -1]) {
      const sag = broken ? -0.28 : 0;
      bag.add('solid', bar(V3(sx * 1.15, deck - 0.24, z0 + 0.1), V3(sx * 1.15, deck - 0.24 + (sx > 0 ? sag : 0), z1 - 0.1), 0.16, W[3], 0.22));
    }
    const posts = [];
    for (const z of [z0 + 0.5, (z0 + z1) / 2, z1 - 0.4]) for (const sx of [1, -1]) {
      const lean = broken ? [j(0.22), j(0.22)] : [j(0.02), j(0.02)];
      const tall = broken && rand() > 0.5 ? 0.9 : 1.55;
      const g = post(0.16, 1.3 + tall, { color: W[1], seg: 8, bevel: 0.05, top: 0.145 });
      at(g, 0, (tall - 1.3) / 2, 0);
      at(g, sx * (w / 2 + 0.02), 0, z, { rx: lean[0], rz: lean[1] });
      bag.add('solid', g);
      const top = V3(sx * (w / 2 + 0.02) - lean[1] * tall, tall, z + lean[0] * tall);
      if (tall > 1) {
        bag.add('solid', p(at(torus(0.175, 0.035, 8, 4), top.x, top.y - 0.25, top.z, { rx: Math.PI / 2 }), '#C9A36B', 0));
        bag.add('solid', p(at(torus(0.175, 0.035, 8, 4), top.x, top.y - 0.33, top.z, { rx: Math.PI / 2 }), '#B88E55', 0));
        posts.push({ sx, z, at: top.clone().setY(top.y - 0.29) });
      }
    }
    // 밧줄 난간(한쪽만, 배 타는 쪽은 비운다)
    const left = posts.filter((q) => q.sx < 0).sort((a, b) => a.z - b.z);
    for (let i = 0; i + 1 < left.length; i++) bag.add('solid', rope(left[i].at, left[i + 1].at, { sag: broken ? 0.4 : 0.2, r: 0.035 }));
    // 끝에 둔 밧줄 사리와 짐
    if (!broken) {
      for (let i = 0; i < 3; i++) bag.add('solid', p(at(torus(0.26 - i * 0.03, 0.05, 10, 4), -1.05, deck + 0.05 + i * 0.075, z1 - 0.75, { rx: Math.PI / 2 }), i % 2 ? '#B88E55' : '#C9A36B', 0.04));
      bag.add('solid', moved(barrelParts(0.8), -1.1, deck, z0 + 0.6));
      // 나무 들통
      bag.add('solid', p(at(lathe([[0.001, 0], [0.13, 0], [0.16, 0.25], [0.14, 0.25], [0.115, 0.03], [0.001, 0.03]], 8), -0.62, deck, z0 + 0.42), W[2], 0.12));
      bag.add('solid', flat(at(torus(0.15, 0.012, 6, 3, Math.PI), -0.62, deck + 0.25, z0 + 0.42, { ry: 0.5 }), '#4A4E57'));
      // 바다 쪽 끝 기둥에 매단 등(불빛 재질 없이 등 색만: 이 모델은 재질이 하나).
      // 섬 쪽(-z)으로 내밀어 달아서 섬에서 잘 보이고, 선착장 크기 밖으로 나가지 않는다.
      const end = posts.find((q) => q.sx > 0 && q.z > z1 - 1);
      if (end) {
        const t = end.at.clone().setY(end.at.y + 0.19);
        bag.add('solid', bar(V3(t.x, t.y, t.z), V3(t.x, t.y, t.z - 0.42), 0.06, W[3], 0.06));
        bag.place(lanternLite(0.95), t.x, t.y - 0.02, t.z - 0.38);
      }
    } else {
      bag.add('solid', moved(crateParts(0.6, 0.42, 0.5, { seed: 2 }), 0.9, -0.12, 1.6, { ry: 0.5, rz: 0.3 }));
      bag.add('solid', moved(crateParts(0.5, 0.36, 0.44, { seed: 1 }), -0.5, deck - 0.28, -1.2, { ry: -0.3, rx: 0.2 }));
      // 물에 뜬 널: 배가 서는 양옆은 비우고 선착장 아래와 바다 쪽 끝에만 둔다
      for (const [i, x, z, ry] of [[0, 0.35, 3.75, 1.35], [1, -0.55, 0.45, 0.4], [2, 0.7, -1.1, -0.5]]) bag.add('solid', p(at(cbox(1.5 + rand() * 0.6, 0.1, 0.36, 0.03), x, -0.1, z, { ry: ry + j(0.2), rz: j(0.08) }), W[i % 3], 0.1, i));
    }

    // ── 고화질 잔 조각(성한 선착장만) ──
    // 짐은 밧줄 난간이 있는 왼쪽 가장자리에만 둔다(가운데와 배 타는 오른쪽은 비워 둔다).
    if (!broken) {
      const r2 = rngOf(31), dark = darker(W[3], 0.7), ropeTone = '#C9A36B';
      // 널 이음: 몇몇 널은 두 토막을 맞댄 것이라 맞댄 줄과 양옆 못이 보인다. 널마다 길게 난 결도 한 줄.
      for (const i of [1, 4, 6, 9, 11, 13]) {
        const z = z0 + step * (i + 0.5), x = (r2() - 0.5) * 1.4;
        bag.add('fine', at(decal(0.022, step - 0.05, dark), x, deck + 0.003, z, { rx: -Math.PI / 2 }), floorNails([[x - 0.09, z], [x + 0.09, z]], deck + 0.004, 0.022));
      }
      for (let i = 0; i < n; i++) bag.add('fine', at(decal(0.7 + r2() * 0.6, 0.014, i % 2 ? darker(W[1], 0.86) : '#C99A66'), (r2() - 0.5) * 1.6, deck + 0.0025, z0 + step * (i + 0.5) + (r2() - 0.5) * 0.2, { rx: -Math.PI / 2 }));
      // 말뚝: 물에 젖은 아랫도리, 물이끼 띠, 꼭대기의 나이테
      for (const q of posts) {
        bag.add('fine', flat(at(lathe([[0.168, -0.3], [0.168, 0.2]], 8), q.sx * (w / 2 + 0.02), 0, q.z), darker(W[1], 0.62)), flat(at(lathe([[0.17, 0.2], [0.17, 0.27]], 8), q.sx * (w / 2 + 0.02), 0, q.z), '#5E8F5A'));
        bag.add('fine', flat(at(new THREE.CircleGeometry(0.085, 6), q.at.x, q.at.y + 0.293, q.at.z, { rx: -Math.PI / 2 }), darker(W[1], 0.74)));
      }
      // 말뚝 사이 빗장 가새
      const zs = [z0 + 0.5, (z0 + z1) / 2, z1 - 0.4];
      for (const sx of [1, -1]) for (let k = 0; k < 2; k++) bag.add('fine', p(at(wallBox(zs[k + 1] - zs[k] - 0.2, 0.09, 0.06), sx * (w / 2 + 0.08), 0.22, (zs[k] + zs[k + 1]) / 2, { rz: (k ? -1 : 1) * 0.16, ry: (sx * Math.PI) / 2 }), W[3], 0.08, k + 2));
      // 가운데 왼쪽 말뚝에 건 구명 튜브(빨강과 하양)
      const mid = posts.find((q) => q.sx < 0 && Math.abs(q.z - zs[1]) < 0.1);
      if (mid) for (let k = 0; k < 4; k++) bag.add('fine', p(at(new THREE.TorusGeometry(0.22, 0.07, 4, 3, Math.PI / 2), mid.at.x + 0.2, 0.98, mid.at.z, { rz: (k * Math.PI) / 2, ry: Math.PI / 2 }), k % 2 ? PAL.cloth.white : PAL.cloth.red, 0.1, k));
      // 바다 쪽 왼쪽 말뚝에 매단 유리 부표(그물 줄 둘)
      const endL = posts.find((q) => q.sx < 0 && q.z > z1 - 1);
      if (endL) {
        const bx = endL.at.x + 0.3, by = 0.87, bz = endL.at.z;
        bag.add('fine', p(at(orb(0.15, 7, 5), bx, by, bz), '#58A7A0', 0.2), flat(at(torus(0.154, 0.012, 7, 3), bx, by, bz), ropeTone), flat(at(torus(0.154, 0.012, 7, 3), bx, by, bz, { ry: Math.PI / 2 }), ropeTone));
        bag.add('fine', rod(V3(bx, by + 0.14, bz), V3(endL.at.x + 0.1, endL.at.y, bz), 0.012, { color: ropeTone, seg: 4 }));
      }
      // 오른쪽 가장자리: 배 매는 쇠 걸이 둘과 감은 줄, 물로 내려가는 쇠 사다리
      for (const z of [-1.5, 1.0]) {
        bag.add('fine', flat(at(new THREE.BoxGeometry(0.1, 0.06, 0.2), 1.38, deck + 0.03, z), IRON), flat(at(new THREE.BoxGeometry(0.06, 0.05, 0.42), 1.38, deck + 0.085, z), IRON));
        bag.add('fine', flat(at(torus(0.075, 0.022, 6, 3), 1.38, deck + 0.05, z, { rx: Math.PI / 2 }), ropeTone));
      }
      const lx = w / 2 + 0.12, lz = 1.9;
      for (const s of [1, -1]) bag.add('fine', flat(at(wallBox(0.04, 1.25, 0.04), lx, deck - 0.4, lz + s * 0.19, { ry: Math.PI / 2 }), IRON));
      for (let i = 0; i < 4; i++) bag.add('fine', flat(at(wallBox(0.38, 0.03, 0.03), lx, deck - 0.15 - i * 0.27, lz, { ry: Math.PI / 2 }), IRON));
      // 왼쪽 가장자리의 살림: 통의 널 줄, 들통의 물, 통에 기대 둔 뜰채, 짐 상자와 자루, 눕혀 둔 닻
      bag.add('fine', moved(barrelFine(0.8), -1.1, deck, z0 + 0.6));
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.125, 8), -0.62, deck + 0.2, z0 + 0.42, { rx: -Math.PI / 2 }), '#6FB7E0'));
      // 뜰채: 자루는 통 전에 기대고, 테는 자루 끝에 바로 붙어 통 위로 넘어가며, 그물은 테에서 통 뚜껑 쪽으로 처진다
      const na = V3(-0.7, deck, z0 + 1.15), nb = V3(-1.02, deck + 0.84, z0 + 0.89), nc = V3(-1.13, deck + 0.98, z0 + 0.7);
      bag.add('fine', rod(na, nb, 0.028, { color: W[3], seg: 5 }), rod(nb.clone().lerp(na, 0.16), nb, 0.036, { color: ropeTone, seg: 5 }));
      bag.add('fine', flat(at(torus(0.2, 0.02, 8, 3), nc.x, nc.y, nc.z, { rx: Math.PI / 2 - 0.5, ry: 0.5 }), IRON), p(at(new THREE.ConeGeometry(0.19, 0.2, 8, 1, true), nc.x, nc.y - 0.1, nc.z, { rx: Math.PI }), '#D8CBA4', 0.3));
      bag.add('fine', moved(fineCrate(0.5, 0.38, 0.44, 2), -1.05, deck, -1.75, { ry: 0.15 }));
      bag.add('fine', p(at(orb(0.2, 6, 4), -1.05, deck + 0.2, -1.12, { s: [1, 1.15, 0.9] }), '#D9C9A6', 0.2), p(at(new THREE.ConeGeometry(0.07, 0.12, 5), -1.05, deck + 0.47, -1.12), '#C4B48E', 0.1));
      const ax = -0.95, az = 1.2, ay = deck + 0.03;
      bag.add('fine', flat(at(new THREE.BoxGeometry(0.05, 0.05, 0.7), ax, ay, az), IRON), flat(at(new THREE.BoxGeometry(0.4, 0.04, 0.04), ax, ay, az - 0.3), IRON));
      bag.add('fine', flat(at(new THREE.TorusGeometry(0.22, 0.03, 3, 6, Math.PI), ax, ay, az + 0.14, { rx: Math.PI / 2 }), IRON), flat(at(torus(0.06, 0.015, 6, 3), ax, ay + 0.02, az - 0.4, { rx: Math.PI / 2 }), IRON));
      // 등불 까치발의 쇠 장식
      const end = posts.find((q) => q.sx > 0 && q.z > z1 - 1);
      if (end) bag.add('fine', at(scroll(0.11), end.at.x, end.at.y + 0.08, end.at.z - 0.2, { ry: Math.PI / 2 }));
    }
    return { bag, data: { deckY: deck, size: [3.3, 6.4], anchor: 2.6, broken, name: 'dock', moor: [V3(2.7, 0, 0.2), V3(-2.7, 0, 0.2)] } };
  }, { swap: true });
}

// ── 돛단배 ───────────────────────────────────────────────────────────
// 원점은 배 가운데의 물 높이(y=0이 물). 뱃머리가 +z. cargo: 물건 이름('lunchbox' 등)이나 상자 수(0~3).
const HULL = { len: 4.7, z0: -2.2, beam: 0.98 };
const hullAt = (t) => {
  const f = Math.sin(Math.PI * Math.min(1, t) ** 0.62) ** 0.62;
  return {
    z: HULL.z0 + HULL.len * t,
    b: Math.max(0.035, HULL.beam * f),
    keel: -0.34 + 0.62 * Math.max(0, (t - 0.72) / 0.28) ** 2 + 0.2 * Math.max(0, (0.14 - t) / 0.14) ** 2,
    sheer: 0.6 + 0.36 * Math.max(0, (t - 0.45) / 0.55) ** 2 + 0.22 * Math.max(0, (0.4 - t) / 0.4) ** 2,
  };
};
// 배의 옆면 위 한 점: a는 0(용골)~1(뱃전)
const hullPoint = (t, a, side, inset = 0) => {
  const h = hullAt(t), th = (a * Math.PI) / 2;
  const b = Math.max(0.01, h.b - inset);
  return [side * b * Math.sin(th) ** 0.72, h.keel + inset * 0.6 + (h.sheer - h.keel - inset * 0.6) * (1 - Math.cos(th)) ** 0.9, h.z];
};

export function buildBoat({ island = 'A', cargo = 2 } = {}) {
  const id = PAL.island[island] ? island : 'A';
  const what = typeof cargo === 'string' ? cargo : `n${Math.max(0, Math.min(3, Number(cargo) || 0))}`;
  return finish(`boat:${id}:${what}`, () => {
    const bag = new Bag();
    const tint = PAL.island[id];
    const NU = 12, bands = [0, 0.3, 0.52, 0.72, 0.88, 1];
    const tones = [W[3], W[0], W[2], W[0], tint];
    for (const side of [1, -1]) {
      // 겉널: 띠마다 색이 다른 널을 조금씩 겹쳐 댄다
      for (let k = 0; k < bands.length - 1; k++) {
        const g = sheet(NU, 2, (u, vv) => {
          const q = hullPoint(u, lerp(bands[k], bands[k + 1], vv), side);
          if (vv === 0 && k > 0) q[0] *= 1.035;
          return q;
        }, { flip: side < 0 });
        bag.add('solid', p(g, tones[k], k === 4 ? 0.06 : 0.14, k + 1));
      }
      // 안쪽 널
      bag.add('solid', p(sheet(NU, 4, (u, vv) => hullPoint(u, 0.12 + vv * 0.88, side, 0.07), { flip: side > 0 }), W[1], 0.2));
      // 뱃전
      const rail = [];
      for (let i = 0; i <= 14; i++) {
        const q = hullPoint(i / 14, 1, side, 0.03);
        rail.push(V3(q[0], q[1] + 0.02, q[2]));
      }
      bag.add('solid', p(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 16, 0.082, 6), W[1], 0.08));
    }
    // 바닥 널과 가로대(앉는 자리)
    for (let i = 0; i < 8; i++) {
      const t = 0.16 + (i / 7) * 0.62, h = hullAt(t);
      bag.add('solid', p(at(cbox(h.b * 1.56, 0.05, 0.36, 0.015), 0, 0.1, h.z), W[i % 3], 0.06, i));
    }
    const seatZ = [-1.42, 1.22];
    for (const z of seatZ) {
      const h = hullAt((z - HULL.z0) / HULL.len);
      bag.add('solid', p(at(cbox(h.b * 1.86, 0.07, 0.36, 0.02), 0, 0.4, z), W[2], 0.06));
    }
    // 이물과 고물의 세운 나무
    const bow = hullAt(1), stern = hullAt(0);
    bag.add('solid', bar(V3(0, bow.keel - 0.25, bow.z - 0.12), V3(0, bow.sheer + 0.3, bow.z + 0.06), 0.1, W[3], 0.14));
    bag.add('solid', bar(V3(0, stern.keel - 0.1, stern.z + 0.05), V3(0, stern.sheer + 0.12, stern.z - 0.03), 0.1, W[3], 0.14));
    // 키와 키 손잡이
    bag.add('solid', p(at(cbox(0.06, 0.8, 0.26, 0.02), 0, 0.1, stern.z - 0.14), W[1], 0.1));
    bag.add('solid', rod(V3(0, stern.sheer + 0.1, stern.z - 0.1), V3(0.12, stern.sheer + 0.2, stern.z + 0.75), 0.035, { color: W[0] }));
    // 돛대, 활대, 돛
    const mz = 0.42, top = 4.25;
    bag.add('solid', post(0.085, top + 0.1, { color: W[1], seg: 7, bevel: 0.03, top: 0.055 }).translate(0, top / 2 - 0.05, mz));
    bag.add('solid', p(at(cbox(0.42, 0.14, 0.42, 0.04), 0, 0.09, mz), W[3], 0.06));
    const tack = V3(0, 1.0, mz - 0.1), clew = V3(0.1, 0.94, -1.85), head = V3(0, top - 0.25, mz - 0.08);
    bag.add('solid', rod(V3(0, 1.0, mz), clew.clone().add(V3(0, -0.03, -0.12)), 0.045, { color: W[0] }));
    const sailColor = '#F6EBD2';
    const tri = (A, B, C, belly, n = 5) => sheet(n, n, (u, vv) => {
      const e = new THREE.Vector3().lerpVectors(B, C, vv);
      const q = new THREE.Vector3().lerpVectors(A, e, u);
      q.x += belly * Math.sin(Math.PI * u ** 0.85) * Math.sin(Math.PI * (0.12 + vv * 0.8));
      return [q.x, q.y, q.z];
    }, { both: true });
    bag.add('solid', paint(tri(head, tack, clew, 0.34), sailColor, { shade: 0.14, jitter: 0.012 }));
    const jibHead = V3(0, top - 0.75, mz + 0.1), jibTack = V3(0, bow.sheer + 0.22, bow.z - 0.05), jibClew = V3(0.08, 1.05, mz + 0.3);
    bag.add('solid', paint(tri(jibHead, jibTack, jibClew, 0.22, 4), sailColor, { shade: 0.12, jitter: 0.012 }));
    // 돛 이음선: 돛 면을 그대로 따라가는 가는 띠를 앞뒤 양쪽에 붙인다
    const sailAt = (A, B, C, belly, u, vv) => {
      const q = new THREE.Vector3().lerpVectors(A, new THREE.Vector3().lerpVectors(B, C, vv), u);
      q.x += belly * Math.sin(Math.PI * u ** 0.85) * Math.sin(Math.PI * (0.12 + vv * 0.8));
      return q;
    };
    const seam = (A, B, C, belly, u) => {
      for (const side of [1, -1]) {
        bag.add('solid', paint(sheet(1, 6, (s, vv) => {
          const q = sailAt(A, B, C, belly, u + (s - 0.5) * 0.016, vv);
          return [q.x + side * 0.012, q.y, q.z];
        }, { both: true }), '#D9C9A6', { shade: 0.04, jitter: 0 }));
      }
    };
    for (const u of [0.3, 0.52, 0.74]) seam(head, tack, clew, 0.34, u);
    seam(jibHead, jibTack, jibClew, 0.22, 0.55);
    // 돛 줄: 앞돛 끝에서 뱃전으로, 돛을 올리는 줄은 돛대를 따라 내려온다
    bag.add('solid', rod(jibClew, V3(0.62, 0.72, mz + 0.55), 0.011, { color: '#C9A36B', seg: 4 }));
    bag.add('solid', rod(V3(-0.07, top - 0.3, mz), V3(-0.08, 0.55, mz + 0.06), 0.011, { color: '#C9A36B', seg: 4 }));
    // 노 두 자루: 앉는 자리 위에 길게 눕혀 둔다(손잡이는 앞 자리, 날은 고물 쪽)
    for (const s of [1, -1]) {
      bag.add('solid', rod(V3(s * 0.54, 0.465, 1.1), V3(s * 0.5, 0.465, -1.46), 0.032, { color: W[2], seg: 6 }));
      bag.add('solid', p(at(cbox(0.15, 0.035, 0.46, 0.012), s * 0.49, 0.465, -1.68), W[2], 0.06));
    }
    bag.add('solid', rod(V3(0, top - 0.1, mz), V3(0, bow.sheer + 0.3, bow.z + 0.04), 0.014, { color: '#C9A36B', seg: 4 }));
    bag.add('solid', rod(V3(0, top - 0.1, mz), V3(0, stern.sheer + 0.1, stern.z), 0.012, { color: '#C9A36B', seg: 4 }));
    bag.add('solid', p(sheet(3, 1, (u, vv) => [Math.sin(u * 5) * 0.04, top + 0.02 + (0.5 - vv) * 0.3 * (1 - u), mz - 0.06 - u * 0.62], { both: true }), tint, 0.06));
    bag.add('solid', flat(at(orb(0.07, 6, 4), 0, top + 0.08, mz), '#E3B341'));
    // 뱃머리의 밧줄 사리
    for (let i = 0; i < 2; i++) bag.add('solid', p(at(torus(0.2 - i * 0.03, 0.045, 9, 4), 0, 0.09 + i * 0.07, 1.72, { rx: Math.PI / 2 }), i ? '#B88E55' : '#C9A36B', 0.04));
    // 짐
    const spot = V3(0, 0.13, -0.5);
    const count = typeof cargo === 'string' ? 2 : Math.max(0, Math.min(3, Number(cargo) || 0));
    const places = [[0.0, -0.56, 0.1, 0.8], [-0.06, 0.1, -0.22, 0.6], [0.1, -0.52, 0.5, 0.5]];
    for (let i = 0; i < count; i++) {
      const [x, z, ry, size] = places[i];
      const y = i === 2 ? 0.13 + 0.58 : 0.13;
      bag.add('solid', moved(crateParts(size, size * 0.72, size * 0.82, { lid: typeof cargo !== 'string' || i > 0, seed: i }), x, y, z, { ry }));
    }
    if (typeof cargo === 'string' && cargo !== 'crate') bag.place(itemBag(cargo), places[0][0], 0.13 + 0.4, places[0][1], { ry: 0.1, s: 1.3 });

    // ── 고화질 잔 조각 ──
    const brass = '#C9A36B', cream = '#FBF7EF';
    for (const side of [1, -1]) {
      // 뱃전 아래를 두르는 흰 띠
      bag.add('fine', paint(sheet(11, 1, (u, vv) => {
        const q = hullPoint(0.04 + u * 0.92, 0.845 + vv * 0.035, side);
        q[0] *= 1.02 + vv * 0.025;
        return q;
      }, { flip: side < 0 }), cream, { shade: 0, jitter: 0 }));
      // 뱃머리 표식: 둥근 해 무늬
      const P = new THREE.Vector3(...hullPoint(0.87, 0.94, side));
      const U = new THREE.Vector3(...hullPoint(0.88, 0.94, side)).sub(P).normalize(), up = new THREE.Vector3(...hullPoint(0.87, 0.97, side)).sub(P).normalize();
      const N = new THREE.Vector3().crossVectors(U, up).normalize();
      if (N.x * side < 0) N.negate();
      const V = new THREE.Vector3().crossVectors(N, U);
      const disc = (r, color, lift) => poly(Array.from({ length: 8 }, (_, i) => {
        const th = (i / 8) * TAU, q = P.clone().addScaledVector(N, lift).addScaledVector(U, Math.cos(th) * r).addScaledVector(V, Math.sin(th) * r);
        return [q.x, q.y, q.z];
      }), color, { toward: [N.x, N.y, N.z] });
      bag.add('fine', disc(0.085, '#F6C445', 0.02), disc(0.04, cream, 0.024));
      // 노걸이: 뱃전 위의 놋쇠 갈고리
      const lock = hullPoint(0.32, 1, side, 0.03);
      for (const dz of [0.06, -0.06]) bag.add('fine', flat(at(new THREE.BoxGeometry(0.03, 0.15, 0.03), lock[0], lock[1] + 0.16, lock[2] + dz), brass));
      bag.add('fine', flat(at(new THREE.BoxGeometry(0.07, 0.035, 0.2), lock[0], lock[1] + 0.1, lock[2]), brass));
      // 뱃전에 매단 줄 뭉치(배를 댈 때 부딪치는 곳을 받친다)
      for (const t of [0.4, 0.63]) {
        const f = hullPoint(t, 0.8, side), r = hullPoint(t, 1, side, 0.03), fx = f[0] + side * 0.085;
        bag.add('fine', p(at(lathe([[0.001, -0.15], [0.07, -0.1], [0.07, 0.1], [0.001, 0.15]], 5), fx, f[1] - 0.03, f[2]), '#D9C9A6', 0.16), flat(at(lathe([[0.073, -0.02], [0.073, 0.02]], 5), fx, f[1] - 0.03, f[2]), brass));
        bag.add('fine', poly([[fx, f[1] + 0.12, f[2] - 0.012], [fx, f[1] + 0.12, f[2] + 0.012], [r[0] + side * 0.03, r[1] + 0.06, r[2] + 0.012], [r[0] + side * 0.03, r[1] + 0.06, r[2] - 0.012]], brass, { toward: [side, 0, 0], both: true }));
      }
    }
    // 돛대의 놋쇠 고리 넷, 돛대에 걸어 둔 줄 사리
    for (let i = 0; i < 4; i++) {
      const y = 1.35 + i * 0.62, r = 0.085 - (y / top) * 0.03 + 0.012;
      bag.add('fine', flat(at(lathe([[r, -0.03], [r, 0.03]], 7), 0, y, mz), brass));
    }
    bag.add('fine', p(at(torus(0.085, 0.02, 6, 3), -0.11, 0.82, mz + 0.03, { ry: Math.PI / 2 }), brass, 0.04));
    // 돛: 덧댄 조각, 모서리 덧천, 아랫단의 묶음 끈
    const onSail = (u0, u1, v0, v1, color, nu = 2, nv = 2) => {
      for (const side of [1, -1]) bag.add('fine', paint(sheet(nu, nv, (s, t) => {
        const q = sailAt(head, tack, clew, 0.34, lerp(u0, u1, s), lerp(v0, v1, t));
        return [q.x + side * 0.016, q.y, q.z];
      }, { both: true }), color, { shade: 0.04, jitter: 0 }));
    };
    onSail(0.56, 0.68, 0.42, 0.6, '#E6D3A8');
    onSail(0.86, 1, 0.78, 1, '#DCC79A');
    onSail(0.02, 0.14, 0, 1, '#DCC79A', 1, 1);
    for (const vv of [0.15, 0.3, 0.45, 0.6, 0.75]) onSail(0.74, 0.81, vv - 0.008, vv + 0.008, brass, 1, 1);
    // 고물 기둥 위의 작은 등, 키를 잡는 쇠 띠, 뒤 자리의 줄무늬 깔개
    const sy = stern.sheer + 0.12, sz = stern.z - 0.03;
    bag.add('fine', flat(at(new THREE.BoxGeometry(0.16, 0.03, 0.16), 0, sy + 0.03, sz), IRON), p(at(new THREE.BoxGeometry(0.12, 0.16, 0.12), 0, sy + 0.125, sz), PAL.glow, 0.08), flat(at(new THREE.ConeGeometry(0.12, 0.09, 4), 0, sy + 0.25, sz, { ry: Math.PI / 4 }), IRON));
    bag.add('fine', flat(at(new THREE.BoxGeometry(0.075, 0.05, 0.22), 0, 0.34, stern.z - 0.1), IRON));
    bag.add('fine', at(decal(0.62, 0.26, tint), 0, 0.438, seatZ[0], { rx: -Math.PI / 2 }));
    for (const dz of [0.07, -0.07]) bag.add('fine', at(decal(0.62, 0.03, cream), 0, 0.44, seatZ[0] + dz, { rx: -Math.PI / 2 }));
    return {
      bag,
      data: { anchor: top + 0.7, size: [2.1, 4.8], name: 'boat', island: id, seats: [V3(0, 0.44, seatZ[0]), V3(0, 0.44, seatZ[1])], cargoSpot: spot, mast: V3(0, top, mz), waterline: 0 },
    };
  }, { swap: true });
}

// 마을 시설(town.mjs)이 함께 쓰는 조각
export { WORKSHOP, cottage, cottageFine, door, doorMat, chimney, aFrameSign, dressedWindow, windowHood, fineCrate };
