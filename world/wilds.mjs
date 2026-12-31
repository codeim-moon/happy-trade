// 마을 바깥 새 땅(산길의 산을 뺀 들, 절벽 위 언덕, 모래사장 뒤 풀밭)에 심을 자리. 숫자만 다룬다(심는 일은 plants.mjs와 mountain.mjs).
// 마을 풀밭이 끝나는 줄에는 울타리를 치고 드나들 틈을 비운다. 산길 쪽은 틈을 덤불과 바위로 막아 왜 더 못 가는지 보이게 하고, 절벽 끝에도 울타리를 친다.
// 자리는 세계 좌표이고, 주사위를 따로 굴려서 마을 안 나무·덤불·꽃의 자리는 바뀌지 않는다.
import { rngOf } from './kit.mjs';
import { CENTER, LAND, SEAM, R, OPEN_FROM, LAND_LINK, clamp, mainDist, inlandAt, shoreKind, shoreReach, dNorm, outline, massifS, passDist, roadDist } from './geo.mjs';
import { walkShore } from './shore.mjs';

const AREA = {
  A: { box: [-95, -38, SEAM + 0.4, 83], seed: 3101, trees: 15, bushes: 20, rocks: 9, flowers: 7, grass: 100, tufts: 330 },
  C: { box: [-95, -36, -99, -SEAM - 0.4], seed: 3202, trees: 17, bushes: 24, rocks: 11, flowers: 6, grass: 110, tufts: 300 },
  B: { box: [34, 105, 14, 88], seed: 3404, trees: 10, bushes: 20, rocks: 9, flowers: 10, grass: 100, tufts: 380 },
  D: { box: [34, 102, -95, -20], seed: 3505, trees: 10, bushes: 18, rocks: 9, flowers: 9, grass: 100, tufts: 340 },
  N: { box: [24, 99, 12, 91], seed: 3606, trees: 22, bushes: 24, rocks: 10, flowers: 11, grass: 120, tufts: 380 },
  pass: { box: [-97, -35, -SEAM + 0.4, SEAM - 0.4], seed: 3303, trees: 34, bushes: 34, rocks: 17, flowers: 14, grass: 260, tufts: 640 },
};
const villageOf = (x, z) => LAND ?? (x < 0 ? (z > 0 ? 'A' : 'C') : z > 0 ? 'B' : 'D');
const local = (id, x, z) => [x - CENTER[id][0], z - CENTER[id][1]];
// 가까운 마을의 옛 테두리를 재는 값(0.82까지 걷고, 1이 옛 물가)
export const rimAt = (x, z) => dNorm(villageOf(x, z), ...local(villageOf(x, z), x, z));
const onMassif = (x, z) => (z < 0 && x < 0 ? massifS(...local('C', x, z)) : 9);
// 주인공과 주인공 카메라(늘 +z 쪽 5.5m 뒤, 4.3m 위) 사이에 드는 자리인가. r: 나무 둘레
function inFront(x, z, r) {
  const id = villageOf(x, z);
  const [lx, lz] = local(id, x, z);
  if (lz < 0) return false;
  for (let hz = lz - 8.5; hz <= lz + r; hz += 0.9) for (const dx of [-r, 0, r]) if (dNorm(id, lx + dx, hz) < 0.82) return true;
  return false;
}

// part: 'A' | 'B' | 'C' | 'D' | 'pass'. free(x, z, r, up): 부르는 쪽이 비워 둘 곳(건물, 개울, 트럭을 찍는 카메라 앞)을 거른다. r 둘레, up 높이.
// others: 이미 선 나무들 [x, z](너무 붙거나 한곳에 몰리지 않게)
// 돌려주는 것: trees {x, z, s, seed, hill(산기슭 0~1)}, bushes {x, z, s, seed}, rocks {x, z, r, seed}, flowers {x, z, r, n}, grass·tufts [x, z, 크기], fences [[x, z] …]
export function wildSpots(part, { free = () => true, others = [] } = {}) {
  const A = AREA[part];
  const [x0, x1, z0, z1] = A.box;
  const rand = rngOf(A.seed);
  const pass = part === 'pass';
  const any = () => [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)];
  const around = (p, near, far) => {
    const a = rand() * Math.PI * 2;
    const d = near + rand() * (far - near);
    return [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
  };
  // 새 땅의 풀밭인가. inland: 물가에서 안쪽으로 몇 m, edge: 마을 테두리 값, road: 산길에서 몇 m
  const land = (x, z, inland, edge, road) => x > x0 && x < x1 && z > z0 && z < z1 && inlandAt(x, z) > inland && rimAt(x, z) > edge && onMassif(x, z) > 1.03 && (!pass || passDist(x, z) > -0.4) && roadDist(x, z) > road;
  const apart = (list, x, z, gap) => list.every((p) => Math.hypot(p.x - x, p.z - z) > gap + (p.r ?? 0));

  // 나무: 드문드문 앞장선 나무 곁에 두세 그루씩 무리 짓는다. 8m 칸마다 4그루까지, 둘레 4m 안에 셋까지
  const trees = [];
  const cell = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  const crowd = new Map();
  for (const [x, z] of others) crowd.set(cell(x, z), (crowd.get(cell(x, z)) ?? 0) + 1);
  const stood = [...others.map(([x, z]) => ({ x, z })), ...trees];
  const plant = (x, z, s, gap) => {
    if (!land(x, z, 3.2 + 1.4 * s, 0.93, 4.8) || (crowd.get(cell(x, z)) ?? 0) >= 4 || !apart(stood, x, z, gap)) return;
    if (!LAND_LINK.includes(part) && !pass && inlandAt(x, z - 4.5) > 2 && inlandAt(x, z - 8) > 2) return; // 섬에서는 북쪽 물가에만(언덕을 걷는 주인공 앞을 가리지 않게)
    if (stood.filter((p) => Math.hypot(p.x - x, p.z - z) < 4).length > 2 || inFront(x, z, 1.8 * s) || !free(x, z, 1.9 * s, 5 * s)) return;
    const p = { x, z, s, seed: A.seed + 40 + trees.length, hill: pass ? clamp(1.3 - passDist(x, z) / 4.5) : clamp((1.5 - onMassif(x, z)) / 0.3) };
    trees.push(p);
    stood.push(p);
    crowd.set(cell(x, z), (crowd.get(cell(x, z)) ?? 0) + 1);
  };
  for (let t = 0; t < 900 && trees.length < A.trees * 0.42; t++) plant(...any(), 0.92 + rand() * 0.26, 6.2);
  for (let t = 0; t < 2600 && trees.length < A.trees; t++) plant(...(t % 5 && trees.length ? around(trees[Math.floor(rand() * trees.length)], 2.5, 4.3) : any()), 0.74 + rand() * 0.34, 2.4);

  // 마을 풀밭이 끝나는 줄: 바깥에 새 땅이 이어지는 쪽에만 울타리 몇 칸 → 덤불이나 바위 → 다시 울타리
  const fences = [];
  const bushes = [];
  const rocks = [];
  const bush = (x, z, s, gap = 1.1) => {
    if (land(x, z, 3.0, 0.845, 2.7) && apart(bushes, x, z, gap) && apart(trees, x, z, 1.0) && apart(rocks, x, z, 0.5) && free(x, z, 0.6 * s, 1.1 * s)) bushes.push({ x, z, s, seed: A.seed + 100 + bushes.length });
  };
  const rock = (x, z, r) => {
    if (shoreKind(x, z) < -0.3 && inlandAt(x, z) < 2.9) return; // 너른 모래 위에 홀로 두면 떠 보인다. 풀밭 가장자리에만
    if (land(x, z, 1.7, 0.845, 2.3 + r) && apart(rocks, x, z, r * 0.8) && apart(trees, x, z, 0.5 + r) && apart(bushes, x, z, 0.4 + r) && free(x, z, r, r)) rocks.push({ x, z, r, seed: A.seed + 200 + rocks.length });
  };
  if (!pass) {
    const open = (z) => !LAND_LINK.includes(part) || Math.abs(z) > OPEN_FROM;
    let run = [];
    let left = 4;
    let gap = 0;
    const close = () => {
      if (run.length > 1) fences.push(run);
      run = [];
    };
    for (let th = 0; th < Math.PI * 2; th += 1.62 / (R * 0.845)) {
      const r = outline(part, th) * 0.845;
      const at = (k) => [CENTER[part][0] + Math.cos(th) * r * k, CENTER[part][1] + Math.sin(th) * r * k];
      const [x, z] = at(1);
      const inland = -mainDist(...at(1 / 0.845)) > 2.6 && shoreKind(x, z) > -0.25 && onMassif(...at(1.12)) > 1.08 && roadDist(x, z) > 2.9 && free(x, z, 0.3, 1);
      if (!inland) {
        close();
        left = 4;
        continue;
      }
      if (gap > 0) {
        gap--;
        const [bx, bz] = at(1.012 + rand() * 0.03);
        if (gap < 2 && open(z)) {
          if (!gap) left = 3 + Math.floor(rand() * 4);
          continue; // 드나드는 틈
        }
        if (rand() < 0.68) bush(bx, bz, 0.85 + rand() * 0.45);
        else rock(bx, bz, 0.38 + rand() * 0.3);
        if (!gap) left = 3 + Math.floor(rand() * 4);
        continue;
      }
      run.push([x, z]);
      if (--left <= 0) {
        close();
        gap = open(z) ? 3 : 2;
      }
    }
    close();
    // 절벽 끝의 울타리
    let turn = 0;
    walkShore(part, 1.62, () => true, ({ p, kind }) => {
      const [lx, lz] = p(1.75);
      const [x, z] = [CENTER[part][0] + lx, CENTER[part][1] + lz];
      if (kind < 0.62 || turn++ % 9 > 6 || onMassif(x, z) < 1.1 || !free(x, z, 0.3, 1)) return close();
      if (!run.length || Math.hypot(x - run.at(-1)[0], z - run.at(-1)[1]) > 1.15) run.push([x, z]); // 모퉁이에서 말뚝이 몰리지 않게
    });
    close();
  }

  // 바위: 물가의 풀밭 끝과 산기슭에 큰 것 하나와 작은 것 한둘
  for (let t = 0; t < 1600 && rocks.length < A.rocks; t++) {
    const [x, z] = any();
    const shore = inlandAt(x, z);
    if (!(shore > 1.7 && shore < 4.2) && !(pass ? passDist(x, z) < 1.8 : onMassif(x, z) < 1.14)) continue;
    const before = rocks.length;
    rock(x, z, 0.5 + rand() * 0.5);
    if (rocks.length > before) for (let k = 0; k < 2; k++) rock(...around(rocks[before], 0.9, 1.6), 0.2 + rand() * 0.2);
  }
  // 덤불: 셋에 둘은 나무 곁, 나머지는 산기슭과 물가 쪽
  const wantB = bushes.length + A.bushes;
  for (let t = 0; t < 1600 && bushes.length < wantB; t++) {
    if (t % 3 && trees.length) {
      bush(...around(trees[Math.floor(rand() * trees.length)], 1.2, 2.6), 0.75 + rand() * 0.5);
      continue;
    }
    const [x, z] = any();
    if (inlandAt(x, z) < 4.6 || (pass ? passDist(x, z) < 1.4 : onMassif(x, z) < 1.16)) bush(x, z, 0.8 + rand() * 0.6);
  }
  // 들꽃: 나무 그늘 밖 트인 곳에 한 색씩
  const flowers = [];
  for (let t = 0; t < 900 && flowers.length < A.flowers; t++) {
    const [x, z] = any();
    const r = 0.75 + rand() * 0.75;
    if (land(x, z, 3.4 + r, 0.86, 2.4 + r * 0.6) && apart(flowers, x, z, 3.4) && apart(trees, x, z, 1.1) && apart(rocks, x, z, 0.3) && free(x, z, r, 0.3)) flowers.push({ x, z, r, n: flowers.length });
  }
  // 키 큰 풀: 울타리·바위·덤불·나무 밑동과 풀밭 끝
  const grass = [];
  const foot = [...fences.flat().map(([x, z]) => ({ x, z, r: 0.1 })), ...rocks, ...bushes.map((b) => ({ ...b, r: 0.55 * b.s })), ...trees.map((p) => ({ ...p, r: 0.3 }))];
  for (let t = 0; t < 6000 && grass.length < A.grass; t++) {
    let [x, z] = any();
    if (t % 4 && foot.length) {
      const p = foot[Math.floor(rand() * foot.length)];
      [x, z] = around(p, (p.r ?? 0) + 0.08, (p.r ?? 0) + 0.55);
    } else if (inlandAt(x, z) > 4.4) continue;
    if (!land(x, z, 3.15, 0.835, 1.75) || !free(x, z, 0.1, 0.5)) continue;
    for (let k = 1 + Math.floor(rand() * 2.6); k > 0; k--) grass.push([x + (rand() - 0.5) * 0.5, z + (rand() - 0.5) * 0.5, 0.8 + rand() * 0.6]);
  }
  // 모래사장과 풀밭이 만나는 줄: 키 큰 풀 무리가 드문드문
  if (!pass) walkShore(part, 2.3, (k) => k < -0.45, ({ p, kind }) => {
    if (rand() < 0.5) return;
    const [lx, lz] = p(-shoreReach(kind, -2.75 - rand() * 0.6));
    const [cx, cz] = [CENTER[part][0] + lx, CENTER[part][1] + lz];
    for (let k = 5 + Math.floor(rand() * 9); k > 0; k--) {
      const [x, z] = [cx + (rand() + rand() - 1) * 1.3, cz + (rand() + rand() - 1) * 0.8];
      if (free(x, z, 0.1, 0.5)) grass.push([x, z, 0.8 + rand() * 0.6]);
    }
  });
  // 풀 포기: 무리 지어 드문드문
  const tufts = [];
  for (let t = 0; t < 4000 && tufts.length < A.tufts; t++) {
    const [cx, cz] = any();
    if (!land(cx, cz, 3.3, 0.82, 1.6)) continue;
    for (let k = 3 + Math.floor(rand() * 6); k > 0; k--) {
      const [x, z] = [cx + (rand() - 0.5) * 1.8, cz + (rand() - 0.5) * 1.8];
      if (land(x, z, 3.15, 0.82, 1.5) && free(x, z, 0.05, 0.2)) tufts.push([x, z, 0.85 + rand() * 0.6]);
    }
  }
  return { trees, bushes, rocks, flowers, grass, tufts, fences };
}
