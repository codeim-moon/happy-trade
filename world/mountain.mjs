// 이어진 땅의 꾸밈: 지평들과 대관골 사이에서 트럭이 굽이굽이 넘는 산(땅, 숲, 울타리, 돌탑, 폭포, 지진 때 막는 바위 더미와 막음 표지)과 대관골 뒤의 산.
// 모양의 숫자는 geo.mjs에 있다(땅·바다·걷기와 같은 식). 여기서는 그 숫자로 메시를 만든다.
import * as THREE from 'three';
import { MAT, PAL, rngOf, pick, at, paint, merge, rbox } from './kit.mjs';
import { CENTER, PASS, ROAD, MASSIF, passDist, passHeight, massifS, massifHeight, heightAt, dNorm, clamp, lerp } from './geo.mjs';
import { buildPassGeometry, makePassMaterial, passSurface, landSurface, roadSide, stoneFace, hewn, FALL } from './terrain.mjs';
import { PuffBatch, makePuffMaterial, makeSwayMaterial, addRoundTree, addConifer, addBush, flowerPatch, grassMeshes } from './plants.mjs';
import { wildSpots } from './wilds.mjs';

export { MASSIF };

const ROCKS = ['#A39C92', '#8F887E', '#B5AEA4', '#7C756D'];
const trisOf = (root) => {
  let n = 0;
  root.traverse((node) => {
    const g = node.isMesh ? node.geometry : null;
    if (g) n += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
  });
  return Math.round(n);
};

// 바위 하나(terrain.mjs의 깎은 돌). squash: 납작한 정도
const boulder = (r, seed, high, squash = 0.74, { spin = 0, ...more } = {}) => hewn([r * 1.1, r * squash, r], seed, { cuts: high ? 12 : 7, high: high && r > 0.45, spin: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(seed * 7) * 0.2, spin, Math.cos(seed * 5) * 0.2)), ...more });
const mesh = (parts, cast = true) => {
  const m = new THREE.Mesh(merge(parts), MAT.toy);
  m.userData.kit = MAT.toy;
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
};

// ── 산길 꾸밈 ─────────────────────────────────────────────────────────
// 지평들과 대관골 사이의 산(geo.mjs의 PASS, ROAD)에 놓는 것: 바늘잎나무 숲, 굽이마다 낮은 울타리, 마루의 돌탑과 쉼터 팻말,
// 바위, 첫 굽이의 작은 폭포, 들꽃과 구름 띠, 지진 때의 막음. 자리는 세계 좌표로 재고, 모델의 원점은 가운데 줄(x = PASS.x)이다.
// on(x, z): 보이는 땅의 높이(buildPassGeometry의 userData.on). 이것에 맞춰 놓아야 뜨거나 묻히지 않는다
const roadAt = (z) => ROAD.z.findIndex((v) => v <= z);
const MID = roadAt(0); // 고개 마루
// 길의 i번째 점에서 옆으로 off만큼 떨어진 자리(+ 동쪽, - 서쪽)와 길의 방향
function beside(i, off) {
  const a = Math.max(0, i - 1);
  const b = Math.min(ROAD.n - 1, i + 1);
  const tx = ROAD.x[b] - ROAD.x[a];
  const tz = ROAD.z[b] - ROAD.z[a];
  const len = Math.hypot(tx, tz);
  return [ROAD.x[i] - (tz / len) * off, ROAD.z[i] + (tx / len) * off, Math.atan2(tx, tz)];
}
// 크게 꺾이는 굽이: 길의 점 번호 from~to와 바깥쪽(+ 동쪽, - 서쪽)
const BENDS = (() => {
  const out = [];
  let run = null;
  for (let i = 4; i < ROAD.n - 4; i++) {
    const ax = ROAD.x[i] - ROAD.x[i - 4];
    const az = ROAD.z[i] - ROAD.z[i - 4];
    const bx = ROAD.x[i + 4] - ROAD.x[i];
    const bz = ROAD.z[i + 4] - ROAD.z[i];
    const turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
    if (Math.abs(turn) > 0.32 && Math.abs(ROAD.z[i]) < 31) run = { from: run?.from ?? i, to: i, side: -Math.sign(turn) };
    else if (run) {
      out.push(run);
      run = null;
    }
  }
  return out;
})();
// 간 거리의 비율 s에서 트럭이 있는 길의 점 번호(타는 곳에서 타는 곳까지 118.8m). dir: 가는 쪽 z(-1 대관골로, 1 지평들로)
const pointAt = (dir, s) => Math.round(dir < 0 ? 10.6 + 237.6 * s : 248.3 - 237.6 * s);
// 산을 넘는 장면의 눈길: 카메라에서 트럭까지의 선 [x, y, z, x, y, z]. 나무와 바위가 트럭을 가리지 않게 자리를 고를 때 쓴다.
// 숫자와 셈은 trip.mjs의 SHOTS.road, clearance와 같다: [어디부터, 어디까지(간 거리의 비율), 처음 모습, 끝 모습, 서쪽에서 찍기도 하는 곳(대관골로 갈 때, 지평들로 올 때)].
// 모습 = [각도, 거리, 높이, 보는 높이, 앞으로 볼 거리]. 거의 늘 해가 드는 동쪽에서 찍는다
const SHOTS = [
  [0.085, 0.24, [0.62, 8.5, 1.7, 2.6, 5], [0.34, 9.5, 2.2, 4.2, 7], 1, 1],
  [0.24, 0.46, [2.5, 10, 4.4, 1.2, 0], [2.75, 9, 4.2, 1.2, 0], 0.42, 0.24],
  [0.46, 0.53, [0.3, 6.8, 1.9, 1.05, 3], [0.12, 6.4, 1.8, 1, 3], 1, 1],
  [0.53, 0.74, [0.05, 7, 2.5, 0.95, 4], [0.22, 15, 8.4, -0.9, 13], 1, 0.53],
  [0.74, 0.87, [0.95, 11, 4.4, 1.2, 4], [0.6, 12, 5.4, 1, 7], 0.74, 1],
];
const SIGHT = (() => {
  const out = [];
  const ease = (t) => t * t * (3 - 2 * t);
  for (const dir of [-1, 1]) {
    let last = null; // 마지막 장면이 끝나는 자리의 카메라
    for (const [from, to, a, b, westOut, westBack] of SHOTS) {
      const steps = Math.ceil((to - from) / 0.011);
      for (let n = 0; n <= steps; n++) {
        const s = lerp(from, to, n / steps);
        const [turn, dist, up, aim, ahead] = a.map((v, k) => lerp(v, b[k], ease(n / steps)));
        const i = pointAt(dir, s);
        const [tx, ty, tz] = [ROAD.x[i], ROAD.h[i] + 0.9, ROAD.z[i]];
        for (const side of s >= (dir < 0 ? westOut : westBack) ? [1, -1] : [1]) {
          const x = tx + Math.sin(turn) * dist * side;
          const z = tz - Math.cos(turn) * dist * dir;
          // 땅에 가리면 카메라가 그만큼 올라간다
          let eye = Math.max(ty + up, passHeight(x, z) + 1.3);
          for (let k = 0; k < 7 && [1, 2, 3, 4, 5].some((q) => passHeight(lerp(x, tx, q / 7), lerp(z, tz + ahead * dir, q / 7)) + 0.25 > lerp(eye, ty + aim, q / 7)); k++) eye += 0.9;
          out.push([x, eye, z, tx, ty, tz]);
          if (side > 0) last = [x, eye, z];
        }
      }
    }
    // 다 와서 평소 카메라(늘 +z 쪽으로 9.5m 뒤, 7.4m 위)로 돌아가는 1.6초
    for (let k = 1; k <= 6; k++) {
      const i = pointAt(dir, 0.87 + k * 0.01);
      const w = ease(k / 6);
      out.push([lerp(last[0], ROAD.x[i], w), lerp(last[1], ROAD.h[i] + 7.4, w), lerp(last[2], ROAD.z[i] + 9.5, w), ROAD.x[i], ROAD.h[i] + 0.9, ROAD.z[i]]);
    }
  }
  // 떠날 때와 닿을 때의 평소 카메라
  for (let i = 12; i < ROAD.n - 12; i += 3) if (ROAD.z[i] > 26 || ROAD.z[i] < -17.5) out.push([ROAD.x[i], ROAD.h[i] + 7.4, ROAD.z[i] + 9.5, ROAD.x[i], ROAD.h[i] + 0.9, ROAD.z[i]]);
  return out;
})();
// 카메라와 트럭 사이를 가리는가. r: 밑동 반지름, top: 꼭대기 높이, foot: 원뿔(나무)이면 밑동 높이. 카메라 바로 앞(4m)의 것은 world.mjs가 지운다
function hidesTruck(x, z, r, top, foot = null) {
  return SIGHT.some(([ax, ay, az, bx, by, bz]) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const t = ((x - ax) * dx + (z - az) * dz) / (len * len);
    if (t * len < Math.min(4, len * 0.5) - r || t > 1) return false;
    const y = lerp(ay, by, t) + 0.8 * t; // 트럭의 지붕까지 보이게
    if (y - 1.6 * t > top) return false;
    const wide = foot === null ? r : r * clamp((top - Math.max(foot, y - 1.6 * t)) / (top - foot));
    return Math.abs((x - ax) * dz - (z - az) * dx) / len < wide + 0.95 * t;
  });
}
// 마루에서 대관골 쪽으로 트인 앞(부채꼴)에서 눈길보다 높이 솟는가
const blocksView = (x, z, r, top) => z < 1.5 && z > -30 && Math.abs(x - PASS.x) - r < 2.4 + 0.5 * Math.abs(z) && top > ROAD.h[MID] + 1.6 + z * 0.2;
const nearFall = (x, z, pad = 0) => Math.abs(x - PASS.x - FALL.x + 0.6) < 2.6 + pad && z > 11.6 - pad && z < 20.4 + pad;
const steepness = (h, x, z) => Math.hypot(h(x + 0.5, z) - h(x - 0.5, z), h(x, z + 0.5) - h(x, z - 0.5)); // 1m에 몇 m 오르는가

const rockOn = (on, x, z) => on.rock?.(x, z) ?? 0; // 바위가 드러난 정도(buildPassGeometry가 준 on일 때만 안다)

// 구름이 카메라와 트럭 사이에 떠서 화면 가운데(반각 20도쯤)를 덮는가. 카메라 코앞의 것은 world.mjs가 지우고, 트럭 너머의 구름은 괜찮다
const nearSight = (x, y, z, r) => SIGHT.some(([ax, ay, az, bx, by, bz]) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const len = Math.hypot(dx, dy, dz);
  const deep = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len;
  const t = deep / len;
  return deep > Math.min(4, len * 0.5) - r && t < 1 && Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) < r + 0.36 * deep;
});

// 카메라 코앞(world.mjs가 점점이 지우기 시작하는 곳)에 걸려 유령처럼 비쳐 보이는 바위인가. 눈길 하나에만 살짝 스치는 것은 괜찮다
const inLens = (x, y, z, r) => SIGHT.filter(([ax, ay, az, bx, by, bz]) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const len = Math.hypot(dx, dy, dz);
  const t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (len * len);
  const deep = t * len;
  return Math.abs(deep - Math.min(4.2, len * 0.5)) < r && Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) < 0.5 * r + 0.62 * deep;
}).length > 1;

// 마루 바로 앞(지평들 쪽, z 3~9) 길 양옆의 바위벽: 앞이 살짝 가려졌다가 마루에서 트인다. [x, z, 반지름, 높이].
// 산 쪽(동쪽)은 높고 벼랑 쪽은 낮다: 그보다 높으면 이 앞 굽이를 도는 트럭이 가린다(hidesTruck으로 잰 한도)
const WALL = [
  [12.3, 8.2, 0.85, 2.4], [12.8, 6.9, 1.0, 3.3], [11.7, 6.2, 1.1, 2.2], [11.0, 5.1, 1.05, 1.9], [10.1, 4.3, 1.15, 1.7], [9.0, 3.5, 0.95, 1.45],
  [6.7, 9.7, 0.5, 0.6], [5.7, 9.1, 0.75, 0.9], [4.7, 8.3, 0.6, 0.65],
].map(([x, z, r, h]) => [PASS.x + x, z, r, h]);

// 쉼터 팻말 자리(길 서쪽)와, 마루로 오르며 그 그림을 보는 눈길. 여기에는 나무를 심지 않는다
const SIGN = beside(MID - 1, -2.75);
const hidesSign = (x, z, r) => [7.5, -6].some((from) => {
  const [ax, az] = beside(roadAt(from), 0);
  const [dx, dz] = [SIGN[0] - ax, SIGN[1] - az];
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - ax - dx * t, z - az - dz * t) < r + 1;
});

// 나무 자리(고화질·가벼운 화면·멀리가 함께 쓴다). 앞쪽 FEW그루는 드문드문 고르게, 나머지는 그 곁에 무리 지어
const FEW = 40;
const MANY = 112;
let draft = null;
// 처음 고른 자리. 바위와 들의 나무는 이 자리를 보고 놓는다(아래에서 몇 그루를 옮겨도 나머지가 따라 흔들리지 않게)
function draftTrees() {
  if (draft) return draft;
  const rand = rngOf(2121);
  const list = [];
  const crowd = new Map();
  const plant = (x, z, s, gap, lone = 0.3) => {
    if (passDist(x, z) > -1.1 || nearFall(x, z, 1.7) || hidesSign(x, z, s) || list.some((p) => Math.hypot(p.x - x, p.z - z) < gap) || WALL.some(([wx, wz, r]) => Math.hypot(wx - x, wz - z) < r + 0.75 * s)) return;
    const key = `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
    if ((crowd.get(key) ?? 0) >= 5) return; // 8m 칸마다 5그루까지
    const u = roadSide(x, z);
    if (Math.abs(u) < 2.6 + 0.4 * s) return;
    if (PASS.peaks.slice(0, 2).some(([a, b]) => Math.hypot(x - PASS.x - a, z - b) < 3.6)) return; // 두 봉우리는 바위가 드러나게 비운다
    const y = passSurface(x, z, u);
    const high = passHeight(x, z);
    if (y < 1.5 || high > 15 || (high > 11.6 && rand() > lone)) return; // 높은 바위에는 드물게
    if (steepness(passSurface, x, z) > 1.35) return;
    const top = y + 3.35 * s;
    if (blocksView(x, z, 0.9 * s, top) || hidesTruck(x, z, s, top, y + 0.4 * s)) return;
    list.push({ x, z, s, ry: rand() * 6, seed: 2200 + list.length });
    crowd.set(key, (crowd.get(key) ?? 0) + 1);
  };
  const anywhere = () => [PASS.x + (rand() - 0.5) * 46, (rand() - 0.5) * 62];
  // 마루 바로 앞(지평들 쪽)에는 길 양옆에 바짝 선 나무
  for (let t = 0; t < 60 && list.length < 7; t++) {
    const [x, z] = beside(roadAt(3 + rand() * 6.5), (t % 2 ? 1 : -1) * (3.1 + rand() * 1.1));
    plant(x, z, 1.05 + rand() * 0.3, 1.7, 1);
  }
  for (let t = 0; t < 1500 && list.length < FEW; t++) plant(...anywhere(), 0.9 + rand() * 0.45, 3.6);
  for (let t = 0; t < 7000 && list.length < MANY; t++) {
    const p = list[Math.floor(rand() * list.length)];
    const a = rand() * Math.PI * 2;
    const far = 1.6 + rand() * 2.2;
    const [x, z] = t % 4 ? [p.x + Math.cos(a) * far, p.z + Math.sin(a) * far] : anywhere();
    plant(x, z, 0.72 + rand() * 0.55, 1.55);
  }
  return (draft = list);
}
// 산을 넘는 장면에서 카메라 코앞에 서서 잎이 부스러지던 나무(world.mjs가 카메라에서 4.2m 안쪽을 점점이 지운다). 장면마다 재서 화면의 3.5%를 넘게 덮던 것만
// 둘레의 빈자리로 옮긴다. 처음 자리 → 옮긴 자리(가운데 줄에서 [x, z]), null은 둘레에 빈자리가 없어 뺀 것
const AWAY = {
  '-14.8,-8.7': [-15.5, -9.0], '-8.7,2.4': null, '4.8,21.1': [4.3, 21.9], '16.6,-12.7': null, '-4.4,2.4': null, '17.7,-14.2': [17.3, -11.2],
  '0.9,17.0': null, '-13.1,-9.4': null, '7.3,-0.3': [6.3, -4.9], '4.6,-1.1': [7.3, -6.2], '-7.2,3.5': [-6.3, 2.3], '-9.9,1.1': [-16.6, 0.8],
  '-3.1,3.9': [-4.2, 2.9], '15.0,-9.2': [15.4, -8.3], '-7.8,5.5': [-4.2, 7.2], '-13.3,-3.1': null, '8.0,-8.2': null,
};
let treeSpots = null;
export const passTrees = () => (treeSpots ??= draftTrees().flatMap((p) => {
  const to = AWAY[`${(p.x - PASS.x).toFixed(1)},${p.z.toFixed(1)}`];
  return to === undefined ? [p] : to ? [{ ...p, x: PASS.x + to[0], z: to[1] }] : [];
}));
// 바늘잎나무 한 그루. 고화질은 솜송이(plants.mjs의 addConifer), 가벼운 화면은 줄기와 원뿔 층. 비탈에서 뜨지 않게 줄기만 조금 깊이 박는다.
// 둘 다 반지름 1.05s, 키 3.35s 안에 들어서 트럭을 가리지 않는다(hidesTruck에 넣은 크기)
const PINE = {
  high: { seg: 7, tiers: [[1.02, 1.5, 0.75], [0.8, 1.4, 1.55], [0.55, 1.3, 2.35]] },
  light: { seg: 6, tiers: [[1.02, 1.9, 0.95], [0.66, 1.7, 2.1]] },
  far: { seg: 6, tiers: [[1.05, 1.9, 0.75], [0.7, 1.8, 2.0]] },
};
const PINE_LEAF = [['#3F8A4A', '#33793F', '#57A25A', '#26603A'], ['#347A45', '#2A683A', '#48904F', '#1F5434']]; // 지평들 쪽, 대관골 쪽. 넷째는 층 밑 그늘
const PINE_SIZE = { r: 0.88, h: 3.25, grain: 0.18 }; // s = 1일 때
const puffPine = (out, on, { x, z, s, seed }, leaves = PINE_LEAF[z < 0 ? 1 : 0], more = {}) => addConifer(out, on, x, z, { r: PINE_SIZE.r * s, h: PINE_SIZE.h * s, grain: PINE_SIZE.grain, seed, leaves, ...more });
function pine(p, y, level) {
  const { seg, tiers } = PINE[level];
  const { x, z, s, ry, seed } = p;
  const leaf = PINE_LEAF[z < 0 ? 1 : 0];
  const out = level === 'far' ? [] : [paint(at(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 1.35 * s, 5, 1, true), x, y + 0.24 * s, z), PAL.wood[3], { shade: 0.2, jitter: 0, seed })];
  tiers.forEach(([r, h, up], k) => out.push(paint(at(new THREE.ConeGeometry(r * s, h * s, seg, 1, k > 0 || level === 'far'), x, y + (up + h / 2 - 0.35) * s, z, { ry: ry + k }), leaf[(seed + k) % 3], { shade: 0.34, jitter: 0.03, seed: seed + k, top: leaf[2] })));
  return out;
}

// ── 산 둘레의 들(세계 |z| < SEAM) ─────────────────────────────────────────
const nearStream = (x, z, pad) => FALL.stream.some(([ax, az], k) => {
  const [bx, bz] = FALL.stream[k + 1] ?? [ax, az];
  const [dx, dz] = [bx - ax, bz - az];
  const t = clamp(((x - PASS.x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(x - PASS.x - ax - dx * t, z - az - dz * t) < 0.75 + pad;
});
let wildList = null;
const passWilds = () => (wildList ??= wildSpots('pass', {
  others: draftTrees().map((p) => [p.x, p.z]),
  free: (x, z, r, up) => !nearFall(x, z, r) && !nearStream(x, z, r) && (up < 1.2 || (!blocksView(x, z, r, landSurface(x, z) + up) && !hidesTruck(x, z, r, landSurface(x, z) + up))),
}));
// 들의 나무 빛깔: 지평들 쪽은 밝은 풀빛에 금빛이 가끔, 대관골 쪽은 숲빛
const FIELD_LEAF = [
  [PAL.leaf, ['#6FAE4E', '#5A9A45', '#8CC45F', '#4A8840'], ['#EDBE42', '#E0AA30', '#F7D468', '#CF9826']],
  [['#6FAE4E', '#5A9A45', '#8CC45F', '#4A8840'], ['#55994A', '#468A42', '#6FB05A', '#3A7738'], PAL.leaf],
];
// 들의 나무와 덤불을 통에 담는다. level: high 솜송이, light 매끈한 덩어리(한 그루 걸러 한 그루), far 멀리서 보는 큰 송이
function plantPlains(out, on, level) {
  const W = passWilds();
  W.trees.forEach((p, i) => {
    if (level === 'light' && i % 2) return;
    if (p.hill > 0.5 || i % 5 === 3) {
      if (level === 'light') out.solid.push(...pine({ ...p, s: p.s * 1.2, ry: p.seed }, on(p.x, p.z), level));
      else puffPine(out, on, { ...p, s: p.s * 1.2 });
    }
    else addRoundTree(out, on, p.x, p.z, { s: p.s, leaves: FIELD_LEAF[p.z > 0 ? 0 : 1][i % 7 === 2 ? 2 : i % 2], seed: p.seed, lite: true });
  });
  if (level !== 'far') W.bushes.forEach((b, i) => (level === 'high' || i % 3 === 0) && addBush(out, on, b.x, b.z, { s: b.s, leaves: FIELD_LEAF[b.z > 0 ? 0 : 1][i % 2], seed: b.seed, lite: true }));
  return W;
}
// 산길 언덕의 풀(고화질에서만): 길가 둘레에 잔풀 무리, 바위·울타리·나무 밑동과 벼랑 밑에 키 큰 풀, 길에서 조금 떨어진 곳에 낮은 덤불. 길에서 먼 풀밭은 비워 둔다
// rocks: 놓은 바위 [x, z, 반지름]. 돌려주는 것: tufts·grass [x, z, 크기], bushes { x, z, s, seed }
function roadsideWild(on, trees, rocks) {
  const rand = rngOf(4646);
  const [tufts, grass, bushes] = [[], [], []];
  const rocky = (x, z, pad) => rocks.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + pad);
  const ok = (x, z, road) => passDist(x, z) < 0.2 && Math.abs(roadSide(x, z)) > road && !nearFall(x, z, -0.2) && !nearStream(x, z, 0) && on(x, z) > 1.1 && on(x, z) < 11.5;
  const along = () => beside(roadAt(30.4 - rand() * 60.8), (rand() < 0.5 ? -1 : 1) * (PASS.road + 0.3 + rand() * rand() * 4.4));
  for (let t = 0; t < 900 && tufts.length < 620; t++) {
    const [cx, cz] = along();
    for (let k = 3 + Math.floor(rand() * 5); k > 0; k--) {
      const [x, z] = [cx + (rand() - 0.5) * 1.5, cz + (rand() - 0.5) * 1.5];
      if (ok(x, z, PASS.road + 0.1) && !rocky(x, z, -0.1) && steepness(on, x, z) < 0.9) tufts.push([x, z, 0.8 + rand() * 0.6]);
    }
  }
  const foot = [...rocks.filter(([, , q]) => q > 0.25), ...trees.map((p) => [p.x, p.z, 0.16 * p.s]), ...BENDS.flatMap(({ from, to, side }) => Array.from({ length: Math.ceil((to - from) / 3) }, (_, k) => [...beside(from + k * 3, side * 2.05).slice(0, 2), 0.06]))];
  for (let t = 0; t < 2600 && grass.length < 190; t++) {
    const [a, b, q] = foot[Math.floor(rand() * foot.length)];
    const th = rand() * Math.PI * 2;
    const [x, z] = [a + Math.cos(th) * (q * 1.05 + 0.08 + rand() * 0.3), b + Math.sin(th) * (q * 1.05 + 0.08 + rand() * 0.3)];
    if (ok(x, z, PASS.road + 0.2) && Math.abs(roadSide(x, z)) < 9 && !rocky(x, z, 0) && steepness(on, x, z) < 1) for (let k = 1 + Math.floor(rand() * 2.4); k > 0; k--) grass.push([x + (rand() - 0.5) * 0.3, z + (rand() - 0.5) * 0.3, 0.6 + rand() * 0.5]);
  }
  // 벼랑 밑: 평평한 풀밭에서 0.6m 옆이 0.6m 넘게 솟는 자리
  for (let t = 0, done = 0; t < 5000 && done < 110; t++) {
    const [x, z] = [PASS.x + (rand() - 0.5) * 46, (rand() - 0.5) * 60];
    const y = on(x, z);
    if (!ok(x, z, PASS.road + 0.3) || rocky(x, z, 0) || steepness(on, x, z) > 0.75 || ![0, 1, 2, 3, 4, 5].some((k) => on(x + Math.cos(k * 1.047) * 0.6, z + Math.sin(k * 1.047) * 0.6) > y + 0.6)) continue;
    grass.push([x, z, 0.7 + rand() * 0.55]);
    tufts.push([x + (rand() - 0.5) * 0.5, z + (rand() - 0.5) * 0.5, 0.9 + rand() * 0.6]);
    done++;
  }
  for (let t = 0; t < 1600 && bushes.length < 22; t++) {
    const [x, z] = t % 3 ? beside(roadAt(29 - rand() * 58), (rand() < 0.5 ? -1 : 1) * (2.9 + rand() * 3.6)) : [PASS.x + (rand() - 0.5) * 42, (rand() - 0.5) * 56];
    const s = 0.5 + rand() * 0.34;
    const top = on(x, z) + 1.05 * s;
    if (!ok(x, z, 2.3 + 0.7 * s) || rocky(x, z, 0.35 * s) || steepness(on, x, z) > 0.8 || trees.some((p) => Math.hypot(p.x - x, p.z - z) < 0.9) || bushes.some((b) => Math.hypot(b.x - x, b.z - z) < 2.6) || hidesSign(x, z, 0.8 * s) || blocksView(x, z, 0.8 * s, top) || hidesTruck(x, z, 0.8 * s, top)) continue;
    bushes.push({ x, z, s, seed: 4700 + bushes.length });
  }
  // 길에서 떨어진 풀 비탈에도 잔풀 무리와 키 큰 풀을 드문드문(바위가 드러난 곳은 빼고)
  for (let t = 0, done = 0; t < 3000 && done < 120; t++) {
    const [cx, cz] = [PASS.x + (rand() - 0.5) * 44, (rand() - 0.5) * 56];
    if (passDist(cx, cz) > -1 || on(cx, cz) < 1.6 || rockOn(on, cx, cz) > 0.25 || steepness(on, cx, cz) > 1.3) continue;
    for (let k = 2 + Math.floor(rand() * 4); k > 0; k--) {
      const [x, z] = [cx + (rand() - 0.5) * 1.3, cz + (rand() - 0.5) * 1.3];
      if (Math.abs(roadSide(x, z)) < 2.6 || nearFall(x, z, -0.2) || nearStream(x, z, 0) || rocky(x, z, 0) || rockOn(on, x, z) > 0.4) continue;
      (k === 1 && done % 3 === 0 ? grass : tufts).push([x, z, 0.75 + rand() * 0.6]);
    }
    done++;
  }
  return { tufts, grass, bushes };
}
const plainBin = (level) => ({ solid: [], core: [], light: level === 'light' ? [] : null, puffs: new PuffBatch(), far: new PuffBatch(), small: new PuffBatch(), tall: [] });
// 세계 좌표로 담은 송이를 산길 좌표(가운데 줄이 0)로 옮긴다
function slide(batch) {
  for (let i = 0; i < batch.count; i++) batch.center[i * 3] -= PASS.x;
  return batch;
}

// 지진으로 막힌 모습: 두 들머리와 마루에 굴러 내린 바위 더미, 그 앞에 빨갛고 흰 줄무늬 막음 표지(글자 없음)
function blockParts(on, high) {
  const out = [];
  const rand = rngOf(977);
  const pile = (i, count) => {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + rand() * 0.6;
      const rr = k < 3 ? 0.35 * rand() : 0.75 + rand() * 1.0;
      const r = k < 3 ? 0.78 + rand() * 0.3 : 0.4 + rand() * 0.42;
      const x = ROAD.x[i] + Math.cos(a) * rr * 1.15;
      const z = ROAD.z[i] + Math.sin(a) * rr * 0.9;
      const [up, ry] = [on(x, z) + r * (k < 3 ? 0.42 : 0.3), rand() * 6];
      out.push(at(boulder(r, 800 + k + i, high, 0.8, { spin: ry, cover: 0 }), x, up, z)); // 갓 굴러 내린 바위라 이끼가 없다
    }
  };
  // 막음 표지: 다리 둘에 빨갛고 흰 줄무늬 가로대. 길을 가로질러 선다
  const barrier = (i) => {
    const [x, z, ry] = beside(i, 0);
    const W = PASS.road * 2 + 0.5;
    const parts = [];
    for (const s of [1, -1]) {
      for (const lean of [0.28, -0.28]) parts.push(paint(at(new THREE.BoxGeometry(0.09, 1.25, 0.09), (s * W) / 2 - s * 0.12, 0.6, lean * 0.9, { rx: -lean }), PAL.wood[1], { shade: 0.2, jitter: 0.02 }));
    }
    const stripes = high ? 8 : 4;
    for (const row of [0.98, 0.56]) {
      for (let k = 0; k < stripes; k++) {
        parts.push(paint(at(new THREE.BoxGeometry(W / stripes + 0.002, 0.24, 0.07), -W / 2 + ((k + 0.5) * W) / stripes, row, 0), (k + (row > 0.7 ? 0 : 1)) % 2 ? '#F6F1E7' : PAL.cloth.red, { shade: 0.05, jitter: 0 }));
      }
    }
    // 가로대 위의 노란 등 둘(막힌 곳이 멀리서도 보인다)
    if (high) for (const s of [1, -1]) parts.push(paint(at(new THREE.IcosahedronGeometry(0.11, 0), (s * W) / 2 - s * 0.12, 1.3, 0), PAL.cloth.yellow, { shade: 0.1, jitter: 0 }));
    out.push(...parts.map((g) => at(g, x, on(x, z), z, { ry })));
  };
  pile(MID, high ? 11 : 6);
  barrier(MID - 6);
  barrier(MID + 6);
  for (const s of [1, -1]) {
    pile(roadAt(s * 24.4), high ? 9 : 5);
    barrier(roadAt(s * 26.8));
  }
  return out;
}

// 폭포와 개울의 물(그림 없는 물결 띠). aFlow: 흐름을 따라간 거리, 가로 자리(-1~1), 흰 물거품 정도
function fallGeometry(on) {
  const pos = [];
  const flow = [];
  const index = [];
  const X = PASS.x + FALL.x;
  const ribbon = (nodes) => {
    let run = 0;
    const base = pos.length / 3;
    nodes.forEach(([x, y, z, half, foam], i) => {
      const a = nodes[Math.max(0, i - 1)];
      const b = nodes[Math.min(nodes.length - 1, i + 1)];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz) || 1;
      if (i) run += Math.hypot(x - nodes[i - 1][0], y - nodes[i - 1][1], z - nodes[i - 1][2]);
      for (const k of [-1, 0, 1]) {
        pos.push(x - PASS.x + (dz / len) * half * k, y + (k ? 0 : 0.03), z - (dx / len) * half * k);
        flow.push(run, k, foam);
      }
      if (!i) return;
      const o = base + i * 3;
      for (const k of [0, 1]) index.push(o - 3 + k, o + k, o - 2 + k, o - 2 + k, o + k, o + 1 + k);
    });
  };
  const { pool, lip, top } = FALL;
  const w = FALL.half;
  ribbon([
    [X + 0.3, on(X + 0.3, 12.3) + 0.05, 12.3, w * 0.4, 0.1],
    [X + 0.1, on(X + 0.1, 13.1) + 0.06, 13.1, w * 0.7, 0.2],
    [X, on(X, 13.8) + 0.06, 13.8, w * 0.85, 0.35],
    [X, top + 0.08, lip - 0.08, w * 0.95, 0.6],
    [X, top - 0.14, lip + 0.2, w, 0.9],
    [X, top - 0.8, lip + 0.38, w * 1.02, 1],
    [X, top - 1.7, lip + 0.48, w * 1.06, 1],
    [X, (top - 1.7 + pool.y) / 2, lip + 0.53, w * 1.12, 1],
    [X, pool.y + 0.02, lip + 0.56, w * 1.2, 1],
  ]);
  // 못: 폭포가 떨어지는 곳이 가장 희다
  const o = pos.length / 3;
  const put = (x, z) => {
    pos.push(x + pool.x, pool.y, z);
    flow.push(x * 0.5, 0.4 + z * 0.3, clamp(1.05 - Math.hypot(x, (z - lip - 0.6) * 1.1) * 0.95));
  };
  put(0, pool.z);
  for (const k of [0.55, 1.14]) for (let i = 0; i < 12; i++) put(Math.cos((i / 12) * Math.PI * 2) * pool.r * k, Math.max(lip + 0.1, pool.z + Math.sin((i / 12) * Math.PI * 2) * pool.r * k));
  for (let i = 0; i < 12; i++) {
    const n = (i + 1) % 12;
    index.push(o, o + 1 + n, o + 1 + i, o + 1 + i, o + 1 + n, o + 13 + i, o + 13 + i, o + 1 + n, o + 13 + n);
  }
  // 개울: 못에서 들을 지나 바다로. 가파르게 떨어지는 곳일수록 희다
  const s = FALL.stream;
  ribbon([[pool.x + PASS.x - 0.25, pool.y + 0.005, pool.z + 0.45, 0.3, 0.1], ...s.slice(0, -1).flatMap(([x, z, y], i) => {
    const [bx, bz, by] = s[i + 1];
    const foam = clamp(0.08 + ((y - by) / Math.hypot(bx - x, bz - z)) * 0.9);
    return [0, 0.5].map((t) => [PASS.x + lerp(x, bx, t), lerp(y, by, t) + 0.03, lerp(z, bz, t), 0.4 + 0.025 * i, foam]);
  })]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
function makeFallMaterial(shared) {
  const material = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const c = (hex) => ({ value: new THREE.Color(hex) });
  const uniforms = { uTime: shared.uTime, uFallA: c(PAL.sea.mid), uFallB: c(PAL.sea.shallow) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFlow;\nvarying vec3 vFlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = aFlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTime;
uniform vec3 uFallA, uFallB;
varying vec3 vFlow;
float fhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fhash(i), fhash(i + vec2(1.0, 0.0)), f.x), mix(fhash(i + vec2(0.0, 1.0)), fhash(i + vec2(1.0, 1.0)), f.x), f.y);
}`)
      .replace('#include <color_fragment>', `{
  // 물줄기: 흐르는 쪽으로 길게 늘어진 결 두 겹이 다른 빠르기로 내려간다
  float s1 = fnoise(vec2(vFlow.y * 3.2 + 3.0, vFlow.x * 1.1 - uTime * 2.3));
  float s2 = fnoise(vec2(vFlow.y * 7.0 + 9.0, vFlow.x * 2.1 - uTime * 3.4));
  float n = s1 * 0.6 + s2 * 0.4;
  diffuseColor.rgb = mix(mix(uFallA, uFallB, n), vec3(1.0), smoothstep(0.62, 0.95, n * 0.7 + vFlow.z * 0.62));
}`);
  };
  material.customProgramCacheKey = () => 'pass-fall';
  return material;
}

// 깎아지른 바위: 깎은 돌 셋이 기대어 선 무리(반지름 r, 높이 H 안에 든다). 밑동 가운데가 원점
function crag(r, H, seed, high) {
  const rand = rngOf(seed);
  const turn = rand() * 6.28;
  // [옆으로, 너비, 높이, 두께]: 가장 큰 돌에 낮은 돌 둘이 기댄다
  return [[0, 0.82, 1, 0.7], [0.56, 0.58, 0.66, 0.62], [-0.5, 0.62, 0.38, 0.68]].map(([off, w, up, deep], i) => {
    const half = (H * up + r * 0.6) / 2; // 밑은 땅에 묻힌다
    const a = turn + (rand() - 0.5) * 0.9;
    const spin = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rand() - 0.5) * 0.3, rand() * 6.28, (rand() - 0.5) * 0.3));
    return at(hewn([r * w, half, r * deep], seed * 9 + i, { cuts: high ? 12 : 7, spin, high }), Math.cos(a) * off * r, H * up - half * 0.96, Math.sin(a) * off * r);
  });
}
// 돌탑: 큰 돌부터 작은 돌까지 하나씩 올린다
function cairn(out, on, x, z, sizes, seed, high) {
  let top = on(x, z) - 0.08;
  sizes.forEach((r, i) => {
    const [px, pz] = [x + (i % 2 ? 0.05 : -0.04) * r * 2, z + (i % 2 ? -0.04 : 0.03) * r * 2];
    out.push(at(boulder(r, seed + i, high, 0.6, { spin: i * 1.3, cover: i ? 0.12 : 0.6, high }), px, top + r * 0.5, pz));
    top += r * 1.02;
  });
}
// 쉼터 팻말: 작은 지붕을 얹은 나무 판에 산 그림(글자 없음, 앞뒤 같은 그림). 바닥 가운데가 원점, 앞이 +z
function restSign(high) {
  const out = [];
  const box = (w, h, d, x, y, z, color, o = {}) => out.push(paint(at(high ? rbox(w, h, d, 0.035, 1) : new THREE.BoxGeometry(w, h, d), x, y, z, o), color, { shade: 0.16, jitter: 0.02, seed: out.length + 1 }));
  for (const s of [1, -1]) box(0.11, 1.95, 0.11, s * 0.56, 0.85, 0, PAL.wood[1]);
  box(1.3, 0.86, 0.09, 0, 1.28, 0, PAL.wood[2]);
  out.push(paint(at(new THREE.BoxGeometry(1.1, 0.68, 0.12), 0, 1.28, 0), '#BFE0EE', { shade: 0.1, jitter: 0, top: '#E6F3F5' }));
  for (const s of [1, -1]) box(0.86, 0.07, 0.42, s * 0.36, 1.93, 0, PAL.wood[3], { rz: -s * 0.42 });
  // 산 그림: 판을 꿰뚫은 납작한 세모 조각(앞뒤에서 똑같이 보인다). 두꺼운 것이 앞에 온다: 해, 낮은 산, 큰 산과 눈, 앞 언덕
  const peak = (x, y, half, h, thick, color) => out.push(paint(at(new THREE.CylinderGeometry(1, 1, thick, 3, 1), x, y + h / 3, 0, { rx: -Math.PI / 2, s: [half / 0.866, 1, h / 1.5] }), color, { shade: 0.12, jitter: 0 }));
  out.push(paint(at(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 10), 0.36, 1.48, 0, { rx: Math.PI / 2 }), PAL.cloth.yellow, { shade: 0, jitter: 0 }));
  peak(0.27, 0.95, 0.26, 0.38, 0.14, '#A89E92');
  peak(-0.1, 0.95, 0.38, 0.6, 0.16, '#80766C');
  peak(-0.1, 1.36, 0.12, 0.19, 0.18, '#F4F8FC');
  out.push(paint(at(new THREE.BoxGeometry(1.1, 0.13, 0.2), 0, 1.0, 0), '#6E9A52', { shade: 0.1, jitter: 0 }));
  return out;
}

export function buildPassDecor({ quality = 'high', on = passSurface, puff = null, sway = null } = {}) {
  const high = quality !== 'light';
  const group = new THREE.Group();
  group.name = 'pass-decor';
  const rand = rngOf(4242);
  const parts = [];
  const trees = passTrees().slice(0, high ? MANY : FEW);
  const first = draftTrees().slice(0, high ? MANY : FEW); // 바위는 처음 고른 나무 자리를 보고 놓고, 옮겨 심은 나무와 겹치는 것만 뺀다
  const moved = trees.filter((p) => !first.includes(p));
  const under = (x, z, r) => moved.some((p) => Math.hypot(p.x - x, p.z - z) < r + 0.4);
  const rocks = []; // 놓은 바위 [x, z, 반지름](꽃이 바위 위에 뜨지 않게)
  const rock = (x, z, r, seed, squash = 0.74, sink = 0.12) => {
    rocks.push([x, z, r]);
    const ry = rand() * 6;
    rand(); // 돌빛을 고르던 주사위: 뒤에 놓는 것들의 자리가 바뀌지 않게 굴리기만 한다
    if (under(x, z, r) || (seed < 700 && inLens(x, on(x, z) + r * 0.2, z, r))) return; // 700번부터는 폭포 둘레의 바위
    parts.push(at(boulder(r, seed, high, squash, { spin: ry }), x, on(x, z) + r * sink, z));
  };
  const soft = high && !!puff; // 솜송이로 그리는가
  const field = plainBin(soft ? 'high' : 'light');
  trees.forEach((p) => (soft ? puffPine(field, on, p) : parts.push(...pine(p, on(p.x, p.z), high ? 'high' : 'light'))));

  // 바위벽
  WALL.forEach(([x, z, r, h], i) => {
    rocks.push([x, z, r]);
    parts.push(...crag(r, h, 640 + i, high).map((g) => at(g, x, on(x, z), z)));
  });
  // 비탈에 박힌 바위: 반은 길가 언저리, 반은 산 여기저기(가파른 벼랑과 나무 밑동은 빼고)
  const want = high ? 44 : 13;
  for (let t = 0, done = 0; t < 1400 && done < want; t++) {
    const r = 0.34 + rand() * rand() * (high ? 0.95 : 0.75);
    const [x, z] = t % 2 ? beside(roadAt(29 - rand() * 58), (rand() < 0.5 ? -1 : 1) * (2.3 + r + rand() * rand() * 4)) : [PASS.x + (rand() - 0.5) * 46, (rand() - 0.5) * 60];
    if (passDist(x, z) > -0.9 || nearFall(x, z) || Math.abs(roadSide(x, z)) < 2.2 + r || steepness(on, x, z) > 0.95) continue;
    const top = on(x, z) + r;
    if (blocksView(x, z, r, top) || hidesTruck(x, z, r, top)) continue;
    if (first.some((p) => Math.hypot(p.x - x, p.z - z) < r + 0.5) || rocks.some(([a, b, q]) => Math.hypot(a - x, b - z) < (r + q) * 0.8)) continue;
    rock(x, z, r, 300 + done, 0.68 + rand() * 0.24);
    done++;
  }
  // 풀 비탈에 솟은 바위 무리: 넓은 풀밭이 밋밋한 언덕으로 보이지 않게(길에서 떨어진 곳)
  for (let t = 0, done = 0; t < 1200 && done < (high ? 9 : 4); t++) {
    const [cx, cz] = [PASS.x + (rand() - 0.5) * 38, (rand() - 0.5) * 50];
    if (Math.abs(roadSide(cx, cz)) < 4.2 || passDist(cx, cz) > -2.4 || nearFall(cx, cz, 1) || on(cx, cz) > 10.5 || steepness(on, cx, cz) > 0.85 || first.some((p) => Math.hypot(p.x - cx, p.z - cz) < 1.9) || rocks.some(([a, b, q]) => Math.hypot(a - cx, b - cz) < q + 3)) continue;
    let some = false;
    for (let k = 0; k < 4; k++) {
      const [r, h, a] = [k ? 0.36 + rand() * 0.34 : 0.75 + rand() * 0.3, k ? 0.3 + rand() * 0.4 : 0.8 + rand() * 0.5, rand() * Math.PI * 2];
      const [x, z] = [cx + Math.cos(a) * (k ? 0.95 : 0), cz + Math.sin(a) * (k ? 0.95 : 0)];
      if (blocksView(x, z, r, on(x, z) + h) || hidesTruck(x, z, r, on(x, z) + h)) continue;
      rocks.push([x, z, r]);
      if (!under(x, z, r) && !inLens(x, on(x, z) + h * 0.5, z, r)) parts.push(...crag(r, h, 660 + done * 5 + k, high).map((g) => at(g, x, on(x, z), z)));
      some = true;
    }
    if (some) done++;
  }
  // 폭포 둘레의 바위: 턱의 두 어깨, 샘을 가린 바위, 못 가장자리
  for (const [dx, z, r, squash] of [[-1.02, 14.35, 0.6, 0.9], [1.08, 14.3, 0.68, 0.9], [0.35, 12.0, 0.55, 0.75], [-0.7, 12.7, 0.36, 0.7], [1.35, 15.4, 0.46, 0.8], [1.28, 16.4, 0.4, 0.7], [0.6, 17.1, 0.3, 0.7], [-1.5, 15.3, 0.5, 0.85], [-1.75, 16.3, 0.32, 0.7], [-0.5, 17.6, 0.24, 0.7], [-2.6, 17.5, 0.28, 0.7]]) {
    if (high || r > 0.45) rock(PASS.x + FALL.x + dx, z, r, 720 + Math.round(z * 10 + dx * 7), squash, 0.2);
  }

  // 굽이 바깥쪽의 낮은 나무 말뚝 울타리
  for (const { from, to, side } of BENDS) {
    let prev = null;
    for (let i = from - 5; i <= to + 5; i++) {
      const [x, z] = beside(i, side * 2.05);
      if (prev && Math.hypot(x - prev.x, z - prev.z) < 1.4) continue;
      const y = on(x, z);
      parts.push(paint(at(new THREE.CylinderGeometry(0.08, 0.1, 0.92, high ? 6 : 4), x, y + 0.26, z, { ry: rand() * 3, rz: (rand() - 0.5) * 0.09 }), pick(PAL.wood, rand), { shade: 0.25, seed: i }));
      if (prev) {
        const seg = Math.hypot(x - prev.x, z - prev.z);
        for (const up of high ? [0.27, 0.53] : [0.45]) {
          // 비탈을 따라 먼저 기울이고 나서 길 쪽으로 돌린다
          const rail = at(new THREE.BoxGeometry(0.07, 0.12, Math.hypot(seg, y - prev.y) + 0.12), 0, 0, 0, { rx: Math.atan2(prev.y - y, seg) + (rand() - 0.5) * 0.04 });
          parts.push(paint(at(rail, (x + prev.x) / 2, (y + prev.y) / 2 + up, (z + prev.z) / 2, { ry: Math.atan2(x - prev.x, z - prev.z) }), pick(PAL.wood, rand), { shade: 0.2, seed: i + 3 }));
        }
      }
      prev = { x, y, z };
    }
  }

  // 고개 마루: 큰 돌탑과 작은 돌탑(길 동쪽), 쉼터 팻말(길 서쪽)
  cairn(parts, on, ...beside(MID, 2.95).slice(0, 2), high ? [0.58, 0.47, 0.37, 0.28, 0.2, 0.13] : [0.58, 0.46, 0.34, 0.22], 700, high);
  if (high) cairn(parts, on, ...beside(MID - 3, 3.1).slice(0, 2), [0.36, 0.27, 0.2, 0.13], 712, high);
  parts.push(...restSign(high).map((g) => at(g, SIGN[0], on(SIGN[0], SIGN[1]) - 0.05, SIGN[1], { ry: 0.3 })));

  // 산 둘레의 들: 나무, 덤불, 바위, 풀, 들꽃
  const dice = rngOf(4343); // 새로 놓는 것은 주사위를 따로 굴린다(아래 잔돌과 들꽃의 자리가 바뀌지 않게)
  const W = plantPlains(field, on, soft ? 'high' : 'light');
  parts.push(...field.solid, ...(field.light ?? field.core));
  W.rocks.forEach((o, i) => {
    rocks.push([o.x, o.z, o.r]);
    if ((high || (o.r > 0.45 && i % 2 === 0)) && !inLens(o.x, on(o.x, o.z) + o.r * 0.2, o.z, o.r)) parts.push(at(boulder(o.r, o.seed, high, 0.74, { spin: o.seed }), o.x, on(o.x, o.z) + o.r * 0.25, o.z));
  });
  // 풀 언덕에 반쯤 묻힌 잔돌 무리
  if (high) for (let t = 0, done = 0; t < 900 && done < 26; t++) {
    const [cx, cz] = [PASS.x + (dice() - 0.5) * 42, (dice() - 0.5) * 54];
    if (Math.abs(roadSide(cx, cz)) < 3.2 || passDist(cx, cz) > -1.6 || nearFall(cx, cz) || rockOn(on, cx, cz) > 0.3 || steepness(on, cx, cz) > 1.2 || trees.some((p) => Math.hypot(p.x - cx, p.z - cz) < 0.8)) continue;
    for (let k = 2 + Math.floor(dice() * 2); k > 0; k--) {
      const [x, z, r] = [cx + (dice() - 0.5) * 1.3, cz + (dice() - 0.5) * 1.3, 0.12 + dice() * 0.22];
      if (rocks.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r) || inLens(x, on(x, z), z, r)) continue;
      rocks.push([x, z, r]);
      parts.push(at(boulder(r, 5400 + done * 4 + k, false, 0.7, { spin: dice() * 6 }), x, on(x, z) + r * 0.05, z));
    }
    done++;
  }
  if (high && sway) {
    const it = ([x, z, s]) => ({ x: x - PASS.x, y: on(x, z) - 0.02, z, ry: dice() * 6.28, s, tint: (0.92 + dice() * 0.16) * (passDist(x, z) < 0 ? 0.86 : 1) }); // 산은 풀빛이 짙다
    const near = roadsideWild(on, trees, rocks);
    near.bushes.forEach((b, i) => addBush(field, on, b.x, b.z, { s: b.s, leaves: FIELD_LEAF[b.z > 0 ? 0 : 1][i % 2], seed: b.seed }));
    for (const m of grassMeshes([...W.tufts, ...near.tufts].map(it), [...W.grass, ...near.grass].map(it), sway)) {
      m.name = 'pass-grass';
      group.add(m);
    }
  }

  if (high) {
    // 길가의 잔돌
    for (let i = 0; i < 26; i++) {
      const r = 0.08 + rand() * 0.11;
      const [x, z] = beside(roadAt(29 - rand() * 58), (rand() < 0.5 ? -1 : 1) * (PASS.road + 0.12 + r + rand() * 0.5));
      if (Math.abs(roadSide(x, z)) > PASS.road + 0.05 + r) parts.push(at(boulder(r, 500 + i, false, 0.7, { spin: rand() * 6, tones: [rand() < 0.5 ? pick(ROCKS, rand) : PAL.sand[3]], cover: 0 }), x, on(x, z) + r * 0.2, z));
    }
  }
  const main = mesh(parts, false);
  main.geometry.translate(-PASS.x, 0, 0);
  main.name = 'pass-decor-solid';
  group.add(main);

  // 들꽃 무리(한 무리는 한 색)와 산허리의 구름 띠(고화질에서만, 솜송이 재질이 있을 때)
  if (soft) {
    const batch = field.puffs;
    const colors = [PAL.cloth.white, PAL.cloth.yellow, PAL.cloth.pink];
    // 풀 비탈의 들꽃
    for (let t = 0, done = 0; t < 700 && done < 14; t++) {
      const [x, z] = [PASS.x + (dice() - 0.5) * 40, (dice() - 0.5) * 50];
      if (Math.abs(roadSide(x, z)) < 3.4 || passDist(x, z) > -2 || nearFall(x, z, 0.6) || on(x, z) > 14.5 || rockOn(on, x, z) > 0.15 || steepness(on, x, z) > 1.1) continue;
      flowerPatch({ small: batch }, on, x, z, 0.6 + dice() * 0.5, colors[done % 3], dice, (p, q) => rockOn(on, p, q) < 0.3 && rocks.every(([a, b, r]) => Math.hypot(a - p, b - q) > r + 0.1));
      done++;
    }
    for (const o of W.flowers) flowerPatch({ small: batch }, on, o.x, o.z, o.r, colors[o.n % 3], dice, (x, z) => on(x, z) > 1.05 && rocks.every(([p, q, r]) => Math.hypot(p - x, q - z) > r + 0.1));
    slide(batch);
    for (let t = 0, done = 0; t < 500 && done < 17; t++) {
      const [cx, cz] = beside(roadAt(29 - rand() * 58), (rand() < 0.5 ? -1 : 1) * (2.7 + rand() * rand() * 6));
      if (on(cx, cz) > 9.5 || nearFall(cx, cz) || steepness(on, cx, cz) > 0.6) continue;
      const radius = 0.65 + rand() * 0.6;
      const other = pick(colors, rand);
      const spots = [];
      for (let i = Math.round(14 * radius * radius); i > 0; i--) {
        const a = rand() * Math.PI * 2;
        const rr = radius * rand() ** 0.8;
        const x = cx + Math.cos(a) * rr;
        const z = cz + Math.sin(a) * rr;
        if (Math.abs(roadSide(x, z)) < 1.75 || passDist(x, z) > -0.8 || on(x, z) < 0.85 || rocks.some(([p, q, r]) => Math.hypot(p - x, q - z) < r + 0.1)) continue; // 길, 물, 모래, 바위 위에는 피지 않는다
        spots.push([x, z]);
      }
      if (spots.length < 6) continue; // 한두 송이만 덩그러니 남는 무리는 심지 않는다
      for (const [x, z] of spots) batch.add(x - PASS.x, on(x, z) + 0.13 + rand() * 0.12, z, 0.1 + rand() * 0.05, rand() < 0.125 ? other : colors[done % 3], 1.0, 0.025, 1, rand());
      done++;
    }
    // 봉우리 허리에 걸린 토막 구름(대관골 뒤 산의 띠와 같은 결): [봉우리 x, z, 높이, 각, 길이, 송이 수](각은 +x에서 +z 쪽으로). 높이와 길이를 달리해 목도리처럼 이어지지 않게 한다
    for (const [px, pz, y0, turn, long, count] of [[12.4, -3.2, 14.6, 0.72, 3.8, 7], [12.4, -3.2, 11.9, 0.45, 3, 5], [12.4, -3.2, 13.2, -0.35, 4.2, 7], [12.4, -3.2, 14.9, -1.2, 3.4, 6], [12.4, -3.2, 14.4, -2.85, 2.2, 4], [-12.8, 3.4, 12.5, 2.8, 4.2, 7], [-12.8, 3.4, 13.7, -2.5, 3.4, 6], [-12.8, 3.4, 10.8, -2.9, 2.6, 4]]) {
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1) - 0.5;
        const k = Math.max(0, 1 - Math.abs(t) * 1.6);
        const size = (0.5 + rand() * 0.42) * (0.55 + 0.75 * k);
        const y = y0 + size * 0.35 + k * rand() * 0.45;
        const a = turn + (t * long) / 5.5;
        // 그 높이의 바위 겉면을 찾아 조금 앞에 띄운다
        let r = 1;
        while (r < 14 && on(PASS.x + px + Math.cos(a) * r, pz + Math.sin(a) * r) > y - 0.2) r += 0.25;
        r += 0.3 + rand() * 0.5;
        const [x, z, tone, seed] = [px + Math.cos(a) * r, pz + Math.sin(a) * r, 0.9 + 0.14 * k + rand() * 0.05, rand()];
        if (!nearSight(PASS.x + x, y, z, size)) batch.add(x, y, z, size, '#ffffff', tone, 0.05, 0, seed);
      }
    }
    const puffs = batch.mesh(puff);
    puffs.name = 'pass-puffs';
    group.add(puffs);
  }

  // 막힌 모습(처음에는 숨긴다)
  const block = mesh(blockParts(on, high), false);
  block.geometry.translate(-PASS.x, 0, 0);
  block.name = 'pass-block';
  block.visible = false;
  group.add(block);

  Object.assign(group.userData, { name: 'pass', anchor: 21, size: [48, PASS.end * 2], blocked: false, triangles: trisOf(group) });
  return {
    group,
    setBlocked(on2) {
      block.visible = !!on2;
      group.userData.blocked = !!on2;
    },
  };
}

// ── 산길 한 벌(땅 + 꾸밈). 세계 좌표에 놓는다 ─────────────────────────────
// setMode('high' | 'light'), setFar(멀리서 볼 때 성긴 산과 단순한 나무), setBlocked(지진으로 막힘). 그림자는 만들지 않는다(해가 산 뒤 오른쪽이라 마을이 그늘에 든다)
// 화면마다 처음 쓸 때 한 벌을 만들어 둔다. 멀리 모양도 함께 만든다(setFar 뒤에는 world.mjs가 재질을 다시 입히지 않는다)
export function createPass(shared, mode = 'light') {
  const group = new THREE.Group();
  group.name = 'pass';
  const materials = { high: makePassMaterial(shared, true), light: makePassMaterial(shared, false) };
  const fallMaterial = makeFallMaterial(shared);
  let puff = null;
  let sway = null;
  let farGeo = null;
  const ground = new THREE.Mesh(new THREE.BufferGeometry(), materials[mode]);
  ground.name = 'pass-ground';
  ground.receiveShadow = true;
  group.add(ground);
  const sets = {};
  const state = { mode, far: false, blocked: false };
  function make(key) {
    const high = key === 'high';
    const geometry = buildPassGeometry(key, passTrees());
    farGeo ??= buildPassGeometry('far', passTrees());
    if (high) puff ??= makePuffMaterial(shared);
    if (high) sway ??= { tuft: makeSwayMaterial(shared, 0.22), wheat: makeSwayMaterial(shared, 0.1) };
    const near = buildPassDecor({ quality: key, on: geometry.userData.on, puff, sway });
    const water = new THREE.Mesh(fallGeometry(geometry.userData.on), fallMaterial);
    water.name = 'pass-fall';
    near.group.add(water);
    const far = new THREE.Group();
    far.name = 'pass-far';
    const on = farGeo.userData.on;
    const field = plainBin(key);
    plantPlains(field, on, high ? 'far' : 'light');
    for (const p of passTrees().slice(0, high ? MANY : FEW)) high ? puffPine(field, on, p) : field.solid.push(...pine(p, on(p.x, p.z), 'far'));
    const trees = mesh([...field.solid, ...(field.light ?? [])], false);
    if (high) far.add(slide(field.far).mesh(puff));
    const block = mesh(blockParts(on, false), false);
    for (const m of [trees, block]) m.geometry.translate(-PASS.x, 0, 0);
    block.name = 'pass-block-far';
    far.add(trees, block);
    for (const g of [near.group, far]) g.position.x = PASS.x;
    group.add(near.group, far);
    return { geometry, near, far, block };
  }
  const use = () => {
    const set = (sets[state.mode] ??= make(state.mode));
    for (const s of Object.values(sets)) {
      s.near.group.visible = s === set && !state.far;
      s.far.visible = s === set && state.far;
    }
    set.near.setBlocked(state.blocked);
    set.block.visible = state.blocked;
    ground.material = materials[state.mode];
    ground.geometry = state.far ? farGeo : set.geometry;
  };
  use();
  return {
    group,
    ground,
    get blocked() {
      return state.blocked;
    },
    setMode(next) {
      state.mode = next === 'high' ? 'high' : 'light';
      use();
    },
    setFar(far) {
      if (state.far === !!far) return;
      state.far = !!far;
      use();
    },
    setBlocked(on) {
      if (state.blocked === !!on) return false;
      state.blocked = !!on;
      use();
      return true;
    },
    dispose() {
      for (const s of Object.values(sets)) s.geometry.dispose();
      group.traverse((node) => node.geometry?.dispose());
      farGeo?.dispose();
      for (const m of [materials.high, materials.light, fallMaterial, puff, sway?.tuft, sway?.wheat]) {
        m?.dispose();
        shared.modal?.delete(m);
      }
    },
  };
}

// ── 대관골 뒤의 산 ─────────────────────────────────────────────────────
// 섬 안 좌표로 만든다(섬 덩어리에 그대로 붙인다). 봉우리 여섯(큰 것 셋, 앞의 낮은 어깨 셋), 꼭대기 눈, 면마다 빛깔이 조금씩 다른 바위 판,
// 산자락의 바늘잎나무. 고화질에는 산허리에 구름 띠(puff: 솜송이 재질을 주면 만든다).
// 기후는 눈의 양과 나무·산자락의 빛깔만 바꾼다. 'temperate'는 'mild'와 같다.
const CLIMATE = {
  mild: { foot: ['#6E9A52', '#5F8C4A', '#7FA85C'], tree: ['#3F8A4A', '#33793F', '#57A25A', '#26603A'], top: null, moss: 0.9 },
  hot: { foot: ['#4F9446', '#438A3E', '#62A652'], tree: ['#3A9444', '#2C8238', '#59B257', '#1F6430'], top: null, moss: 1 },
  dry: { foot: ['#B3A768', '#A39A5C', '#C2B577'], tree: ['#8E944E', '#7D8444', '#A3A85C', '#62693A'], top: null, moss: 0 },
  cold: { foot: ['#C9D5DE', '#B7C6D2', '#DCE5EC'], tree: ['#3F7A4C', '#33683F', '#4F8A58', '#275238'], top: '#F4F8FC', moss: 0 },
};
const STONE = ['#8F857A', '#80766C', '#9C9286', '#746B62'];
const SNOW = ['#F4F8FC', '#E3EBF3', '#FFFFFF'];
const SHORE = '#AFA391';
const SUN = new THREE.Vector3(0.56, 0.42, -0.6).normalize();
const hash2 = (i, j) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function buildMassif({ quality = 'high', climate = 'mild', puff = null } = {}) {
  const high = quality !== 'light';
  const id = MASSIF.on;
  const group = new THREE.Group();
  group.name = 'massif';
  const cell = high ? 0.76 : 2.1;
  const x0 = MASSIF.x - MASSIF.rx * 1.32;
  const z0 = MASSIF.z - MASSIF.rz * 1.32;
  const nx = Math.ceil((MASSIF.rx * 2.64) / cell);
  const nz = Math.ceil((MASSIF.rz * 2.64) / cell);
  // 꼭짓점: 격자를 조금씩 흩뜨려 판의 크기와 모양이 고르지 않게 한다
  const vx = [];
  const vy = [];
  const vz = [];
  const vs = [];
  const under = []; // 섬 땅 밑에 묻힌 점
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = x0 + (i + (hash2(i, j) - 0.5) * 0.56) * cell;
      const z = z0 + (j + (hash2(i + 31, j + 17) - 0.5) * 0.56) * cell;
      const s = massifS(x, z);
      let y = massifHeight(x, z);
      if (y > 0.7) y += (hash2(i + 5, j + 9) - 0.5) * 0.62 * Math.min(1, y / 5) * (high ? 0.82 : 1.3); // 판마다 조금씩 들쭉날쭉
      vx.push(x);
      vy.push(y);
      vz.push(z);
      vs.push(s);
      under.push(y < heightAt(id, x, z) - 0.4);
    }
  }
  const W = nx + 1;
  const pos = [];
  const faces = []; // 면마다: 가운데 높이, 법선, 주사위
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const tri = (p, q, r, seed) => {
    if (vs[p] > 1.27 && vs[q] > 1.27 && vs[r] > 1.27) return;
    if (under[p] && under[q] && under[r]) return;
    a.set(vx[p], vy[p], vz[p]);
    b.set(vx[q], vy[q], vz[q]);
    c.set(vx[r], vy[r], vz[r]);
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    faces.push({ y: (a.y + b.y + c.y) / 3, top: Math.max(a.y, b.y, c.y), nx: n.x, ny: n.y, nz: n.z, k: hash2(seed, seed * 0.37 + 3), k2: hash2(seed * 1.7 + 11, seed + 5), s: (vs[p] + vs[q] + vs[r]) / 3 });
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const p = j * W + i;
      const q = p + 1;
      const r = p + W;
      const t = r + 1;
      // 대각선을 칸마다 번갈아 긋는다
      if ((i + j) % 2) {
        tri(p, r, q, p * 2);
        tri(q, r, t, p * 2 + 1);
      } else {
        tri(p, r, t, p * 2);
        tri(p, t, q, p * 2 + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // 법선: 판의 법선과 매끈한 법선을 섞어서, 모는 살아 있되 점토처럼 둥글게 보인다
  const nor = new Float32Array(pos.length);
  const e = 0.25;
  faces.forEach((f, fi) => {
    for (let v = 0; v < 3; v++) {
      const o = fi * 9 + v * 3;
      const x = pos[o];
      const z = pos[o + 2];
      let sx = massifHeight(x - e, z) - massifHeight(x + e, z);
      let sz = massifHeight(x, z - e) - massifHeight(x, z + e);
      const sl = Math.hypot(sx, 2 * e, sz);
      const wet = clamp((0.1 - pos[o + 1]) / 0.3);
      sx = (sx / sl) * (1 - wet);
      sz = (sz / sl) * (1 - wet);
      const sy = (2 * e) / sl;
      const mx = f.nx * 0.58 * (1 - wet) + sx * 0.42;
      const my = f.ny * 0.58 + sy * 0.42 + wet;
      const mz = f.nz * 0.58 * (1 - wet) + sz * 0.42;
      const ml = Math.hypot(mx, my, mz) || 1;
      nor[o] = mx / ml;
      nor[o + 1] = my / ml;
      nor[o + 2] = mz / ml;
    }
  });
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const col = new Float32Array(pos.length);
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.computeBoundingSphere();
  const rock = new THREE.Mesh(geometry, MAT.toy);
  rock.name = 'massif-rock';
  rock.userData.kit = MAT.toy;
  rock.castShadow = false; // 해가 산 뒤 오른쪽에 있어서, 그림자를 만들면 마을이 통째로 그늘에 든다
  rock.receiveShadow = false;
  group.add(rock);

  // 나무 자리(기후가 바뀌어도 같다): 산자락의 덜 가파른 곳
  const spots = [];
  {
    const rand = rngOf(1717);
    const want = 54;
    const crowd = new Map(); // 8m 칸마다 5그루까지
    for (let t = 0; t < 2600 && spots.length < want; t++) {
      const x = MASSIF.x + (rand() * 2 - 1) * MASSIF.rx;
      const z = MASSIF.z + (rand() * 2 - 1) * MASSIF.rz;
      const sc = 0.8 + rand() * 0.5;
      const y = massifHeight(x, z);
      if (y < 1.5 || y > 8.6 || massifS(x, z) > 0.93) continue;
      if (dNorm(id, x, z) < 1 && y < heightAt(id, x, z) + 0.45) continue;
      const slope = Math.hypot(massifHeight(x + 0.4, z) - massifHeight(x - 0.4, z), massifHeight(x, z + 0.4) - massifHeight(x, z - 0.4)) / 0.8;
      if (slope > 1.25) continue;
      if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 1.55)) continue;
      const ry = rand() * 6;
      const key = `${Math.floor((x + CENTER[id][0]) / 8)},${Math.floor((z + CENTER[id][1]) / 8)}`;
      if ((crowd.get(key) ?? 0) >= 5) continue;
      crowd.set(key, (crowd.get(key) ?? 0) + 1);
      spots.push({ x, y, z, s: sc, ry, seed: 900 + spots.length });
    }
  }
  let trees = null;
  let leafy = null;
  let now = null;
  const C = new THREE.Color();
  const D = new THREE.Color();
  function setClimate(next) {
    const key = next === 'temperate' ? 'mild' : CLIMATE[next] ? next : 'mild';
    if (key === now) return false;
    now = key;
    const look = CLIMATE[key];
    const snowLine = MASSIF.snow[key];
    // 바위 판 색
    faces.forEach((f, fi) => {
      const sun = f.nx * SUN.x + f.ny * SUN.y + f.nz * SUN.z;
      const snowK = f.top + 2.2 * (f.ny - 0.62) + (f.k2 - 0.5) * 2.4 - snowLine;
      if (f.y < 0.14) C.set(SHORE).multiplyScalar(0.86 + 0.1 * f.k);
      else if (snowK > 0) C.set(SNOW[f.k < 0.3 ? 1 : f.k > 0.86 ? 2 : 0]).multiplyScalar(sun < -0.05 ? 0.93 : 1);
      else {
        C.set(STONE[Math.floor(f.k * 3.999)]);
        if (f.ny < 0.5) C.multiplyScalar(0.9); // 가파른 벼랑은 조금 짙게
        C.multiplyScalar(0.94 + 0.12 * f.k2 + 0.05 * Math.min(1, f.y / 16));
        stoneFace(C, f.ny, Math.max(0, sun), f.k2, look.moss * clamp((snowLine - 1.5 - f.y) / 4));
        // 산자락: 덜 가파르고 낮은 곳은 풀빛(눈밭)
        const green = clamp((7.6 - f.y + (f.k - 0.5) * 3.2) / 2.4) * clamp((f.ny - 0.5) / 0.22);
        if (green > 0) C.lerp(D.set(look.foot[Math.floor(f.k2 * 2.999)]), green * 0.92);
        if (f.y < 0.5) C.lerp(D.set(SHORE), clamp((0.5 - f.y) / 0.36));
      }
      for (let v = 0; v < 3; v++) {
        const o = fi * 9 + v * 3;
        col[o] = C.r;
        col[o + 1] = C.g;
        col[o + 2] = C.b;
      }
    });
    geometry.attributes.color.needsUpdate = true;
    // 바늘잎나무: 고화질은 솜송이(멀리 보여서 층과 송이를 줄인다), 가벼운 화면은 원뿔 두 층을 한 그루 걸러 한 그루
    for (const old of [trees, leafy]) {
      if (!old) continue;
      group.remove(old);
      for (const g of [old.geometry, old.userData.lod?.full, old.userData.lod?.far]) g?.dispose();
    }
    const parts = [];
    const bin = high && puff ? plainBin('high') : null;
    spots.forEach((p, i) => {
      if (bin) return puffPine(bin, () => p.y, p, look.tree, { grain: 0.23, less: 1, snow: key === 'cold' });
      if (!high && i % 2) return;
      const s = p.s;
      const leaf = look.tree;
      parts.push(paint(at(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 1.0 * s, 5, 1, true), p.x, p.y + 0.42 * s, p.z), PAL.wood[3], { shade: 0.2, jitter: 0, seed: p.seed }));
      const tiers = high ? [[1.02, 1.5, 0.75], [0.8, 1.4, 1.55], [0.55, 1.3, 2.35]] : [[1.02, 1.9, 0.95], [0.66, 1.7, 2.1]];
      tiers.forEach(([r, h, y], k) => {
        const g = new THREE.ConeGeometry(r * s, h * s, high ? 7 : 6, 1, k > 0);
        parts.push(paint(at(g, p.x, p.y + (y + h / 2 - 0.35) * s, p.z, { ry: p.ry + k }), leaf[(i + k) % 3], { shade: 0.34, jitter: 0.03, seed: p.seed + k, top: look.top ?? leaf[2] }));
      });
    });
    if (bin) {
      leafy = bin.puffs.mesh(puff);
      leafy.name = 'massif-leaves';
      leafy.userData.lod = { full: leafy.geometry, far: bin.far.mesh(puff).geometry }; // 멀리서는 큰 송이 조금(isle.mjs가 골라 끼운다)
      group.add(leafy);
    }
    trees = new THREE.Mesh(merge(bin?.solid ?? parts), MAT.toy);
    trees.name = 'massif-trees';
    trees.userData.kit = MAT.toy;
    trees.castShadow = false;
    trees.receiveShadow = false;
    group.add(trees);
    group.userData.triangles = trisOf(group);
    return true;
  }
  setClimate(climate);

  // 산허리의 구름 띠(고화질에서만, 솜송이 재질이 있을 때)
  let mist = null;
  if (high && puff) {
    const batch = new PuffBatch();
    const rand = rngOf(606);
    // [가운데 x, z, 송이 수, 높이]: 띠마다 높이와 깊이를 달리해 한 줄로 늘어서 보이지 않게 한다
    const bands = [
      [-14, -29.2, 7, 5.9],
      [-3.5, -27.4, 6, 8.0],
      [8.5, -28.2, 7, 6.5],
      [17.5, -31.7, 5, 8.8],
    ];
    for (const [cx, cz, count, y0] of bands) {
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1) - 0.5;
        const k = Math.max(0, 1 - Math.abs(t) * 1.6);
        const size = (0.85 + rand() * 0.7) * (0.6 + 0.75 * k);
        batch.add(cx + t * 7.5 + (rand() - 0.5) * 0.8, y0 + size * 0.35 + k * rand() * 0.7, cz + (rand() - 0.5) * 1.3 - Math.abs(t) * 1.2, size, '#ffffff', 0.9 + 0.14 * k + rand() * 0.05, 0, 0, rand());
      }
    }
    mist = batch.mesh(puff, 40);
    mist.name = 'massif-mist';
    mist.frustumCulled = false;
    group.add(mist);
  }
  const top = MASSIF.peaks.reduce((m, [x, z]) => Math.max(m, massifHeight(x, z)), 0);
  group.userData = { ...group.userData, name: 'massif', anchor: top + 1, size: [MASSIF.rx * 2, MASSIF.rz * 2], centre: [MASSIF.x, MASSIF.z] };
  group.userData.triangles = trisOf(group);
  return {
    group,
    setClimate,
    // 구름 띠가 아주 천천히 옆으로 흐른다
    update(t) {
      if (mist) mist.position.x = Math.sin(t * 0.06) * 1.4;
    },
  };
}

// 산 꼭대기까지 한 화면에 담을 때 쓰는 점들(세계 좌표). 지도 보기 카메라가 쓴다
export function massifPoints() {
  const [cx, cz] = CENTER[MASSIF.on];
  const pts = MASSIF.peaks.slice(0, 3).map(([x, z]) => new THREE.Vector3(cx + x, massifHeight(x, z), cz + z));
  // 산 뒤쪽 물가
  for (const u of [-0.6, 0, 0.6]) pts.push(new THREE.Vector3(cx + MASSIF.x + u * MASSIF.rx, 0, cz + MASSIF.z - MASSIF.rz * Math.sqrt(1 - u * u)));
  return pts;
}
