// 이웃 지역에 가는 길: 트럭은 산길이나 바다 위 다리를 넘고, 기차는 바다 위 철길을 달리고, 배는 뱃길을 간다.
// 친구 촌장에게 초대받아 갈 때만(o.by === 'air') 물 위 비행기로 하늘길을 난다: 구름을 뚫고 올라가면 네 지역이 한눈에 보인다.
// 순간 이동이 아니라 진짜 세계를 그대로 달린다. 처음 가는 길은 길게(40초 안팎), 다시 갈 때는 12초쯤, 돌아올 때는 더 짧게.
// 가는 길에 무엇을 살지 묻는 이야기는 화면 쪽(ui/ride.mjs)이 맡는다. 여기서는 어디쯤 왔는지 알려 주고(onCue),
// 대답을 기다리는 동안 천천히 간다(hold). 길동무 두리도 여기서 태우고 내린다.
import * as THREE from 'three';
import { IDS, CENTER, SIDE, LAND, LAND_LINK, BRIDGE_LINK, BRIDGE, RAIL, MASSIF, ROCKS, railLine, heightAt, linkHeight, massifHeight, mooring, seaRoute, roadRoute, bridgeRoute, railZ, railY, AIR, airBerth, airRoute } from './geo.mjs';
import { applySkin, shadows, lodify, setDetail } from './isle.mjs';

const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (t) => clamp(t, 0, 1);
const mix = (a, b, k) => a + (b - a) * k;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const both = (list, a, b) => list.includes(a) && list.includes(b);
export const wayBetween = (a, b) => (both(LAND_LINK, a, b) || both(BRIDGE_LINK, a, b) ? 'road' : railLine(a) >= 0 && railLine(a) === railLine(b) ? 'rail' : 'sea');
export const STOP = { road: 'truck', rail: 'station', sea: 'dock', air: 'dock' }; // 타는 곳의 대상 이름(비행기는 선착장 옆 물에 서 있다)

// ── 길마다의 짜임. 숫자는 간 거리의 비율(0 떠남 → 1 닿음) ───────────────────────
// gate: 대답을 기다리는 동안 넘지 않는 곳 / sight: 창밖에 볼 것이 있다 / hide: 앞이 가려진다 / open: 확 트인다 / near: 다 왔다
// again, back, backAgain: 짧게 보여 줄 때 [처음 자리, 걸리는 초]. bridge는 트럭이 산길 대신 다리를 건널 때(다리는 가운데가 솟아 갈 곳이 가려졌다가 보인다)
const PLAN = {
  road: { gate: 0.4, sight: 0.42, hide: 0.46, open: 0.53, near: 0.87, again: [0.43, 11], back: [0.46, 8], backAgain: [0.54, 4.5] },
  bridge: { gate: 0.42, sight: 0.43, hide: 0.47, open: 0.58, near: 0.85, again: [0.44, 11], back: [0.47, 8], backAgain: [0.55, 4.5] },
  rail: { gate: 0.4, sight: 0.41, hide: 0.47, open: 0.7, near: 0.86, again: [0.43, 11], back: [0.49, 9], backAgain: [0.63, 4.5] },
  sea: { gate: 0.5, sight: 0.52, hide: 0.62, open: 0.75, near: 0.9, again: [0.55, 11], back: [0.6, 8], backAgain: [0.72, 4.5] },
  air: { gate: 0.02, sight: 1, hide: 0.33, open: 0.45, near: 0.84, again: [0.43, 11], back: [0.43, 8], backAgain: [0.5, 4.5] }, // 자리는 길이를 재서 byAir가 다시 정한다
};
// 먼바다에서 새 땅으로 처음 오는 뱃길(from이 null). 새 땅은 안개 띠(buildBank)에 싸여 있다가 open부터 드러난다. swim: 돌고래가 뛴다
const VOYAGE = { ...PLAN.sea, gate: 0.42, hide: 0.5, open: 0.66, sight: 0.7, swim: 0.43 };
// 빠르기(1초에 몇 m): 오르막은 힘겹게, 마루에서는 둘러보며 천천히, 내리막은 시원하게. 배는 안개 속에서 조심조심
const PACE = {
  road: [[0, 3], [0.1, 3], [0.14, 2.6], [0.48, 2.6], [0.55, 1.8], [0.6, 2.5], [0.7, 4.4], [1, 4.4]],
  bridge: [[0, 2.5], [0.2, 2.2], [0.5, 1.9], [0.62, 2.3], [1, 3]],
  rail: [[0, 2.9], [0.4, 3.2], [1, 3.3]],
  sea: [[0, 3.8], [0.58, 3.8], [0.66, 3], [0.75, 3], [0.83, 4.8], [1, 4.8]],
};
const paceAt = (way, s, p = PACE[way]) => {
  let i = 0;
  while (i < p.length - 2 && s > p[i + 1][0]) i++;
  return mix(p[i][1], p[i + 1][1], clamp01((s - p[i][0]) / (p[i + 1][0] - p[i][0])));
};
// 카메라 장면: [끝나는 자리, 처음 모습, 끝 모습]. 모습 = [각도, 거리, 높이, 보는 높이, 앞으로 볼 거리, 화각]
// 각도 0은 뒤, 3.14는 앞, +는 가는 쪽의 오른쪽. 모습이 없으면(null) 주인공을 따라가는 평소 카메라다. 끝나는 자리에는 위의 이름도 쓴다
const SHOTS = {
  road: [
    [0.085, null],
    [0.24, [0.62, 8.5, 1.7, 2.6, 5, 54], [0.34, 9.5, 2.2, 4.2, 7, 54]],
    ['hide', [2.5, 10, 4.4, 1.2, 0, 46], [2.75, 9, 4.2, 1.2, 0, 46]],
    ['open', [0.3, 6.8, 1.9, 1.05, 3, 52], [0.12, 6.4, 1.8, 1, 3, 52]],
    [0.74, [0.05, 7, 2.5, 0.95, 4, 54], [0.22, 15, 8.4, -0.9, 13, 56]],
    ['near', [0.95, 11, 4.4, 1.2, 4, 50], [0.6, 12, 5.4, 1, 7, 50]],
    [2, null],
  ],
  bridge: [
    [0.1, null],
    [0.27, [0.62, 8.5, 2.1, 1.9, 5, 54], [0.36, 9.5, 2.5, 2.2, 7, 54]],
    ['hide', [1.5, 17, 1.2, 1.3, 3, 46], [1.12, 14, 2.6, 1.3, 5, 48]],
    ['open', [2.55, 10, 3.2, 1.2, 0, 46], [2.75, 9, 2.8, 1.2, 0, 46]],
    [0.76, [0.05, 7.4, 2.5, 1, 4, 54], [0.24, 16, 8, -0.6, 13, 56]],
    ['near', [1.15, 14, 4.2, 1.2, 4, 50], [0.8, 12, 5, 1, 6, 50]],
    [2, null],
  ],
  rail: [
    [0.07, null],
    [0.26, [1.5, 17, 4.6, 1.4, 5, 46], [1.15, 14, 4, 1.4, 5, 46]],
    ['hide', [0.42, 10, 3.6, 1.6, 8, 52], [0.3, 11, 4.2, 1.4, 10, 52]],
    ['open', [-2.62, 17, 3.6, 1.2, 1, 48], [-2.4, 13, 3, 1.2, 0, 48]],
    ['near', [0.3, 9, 3.4, 1.4, 6, 54], [0.12, 15, 7.6, 0, 14, 56]],
    [0.94, [1.25, 13, 4, 1.2, 5, 48], [0.9, 12, 5, 1, 6, 50]],
    [2, null],
  ],
  sea: [
    [0.075, null],
    [0.27, [2.35, 13, 3.4, 1.6, 0, 48], [1.9, 12, 3, 1.6, 2, 48]],
    ['hide', [0.72, 11, 3.6, 1.6, 7, 52], [0.5, 12, 4, 1.4, 9, 52]],
    ['open', [0.3, 8, 2.6, 1.6, 5, 52], [0.18, 7.4, 2.4, 1.6, 5, 52]],
    [0.84, [0.05, 8.5, 3, 1.6, 6, 54], [0.12, 16, 8.4, -0.4, 14, 56]],
    ['near', [0.95, 13, 4.4, 1.2, 5, 50], [0.7, 13, 5, 1, 7, 50]],
    [2, null],
  ],
  // 비행기: 물을 가르며 달린다 → 떠올라 우리 지역이 작아진다 → 구름 속(얼굴 가까이) → [건너뜀] 구름 위 → 뒤로 빠지며 솟아 네 지역을 내려다본다 → 내려간다 → 물에 내려앉는다
  air: [
    ['taxi', null],
    ['off', [2.45, 11, 2.3, 1.1, 0, 48], [2.15, 12.5, 2.6, 1.2, 1, 48]],
    ['hide', [1.0, 13, 1.5, 1.5, 4, 52], [2.5, 14, 5, -0.4, 0, 50]],
    ['skip', [2.7, 8.5, 2, 0.9, 0, 46], [2.85, 7.5, 1.6, 0.9, 0, 46]],
    ['open', [0.2, 9, 2.6, 0.8, 8, 54], [0.16, 10, 3.2, 0.2, 14, 56]],
    ['wide', [0.16, 10, 3.2, 0.2, 14, 56], [0.08, 20, 12, -14, 70, 58]],
    ['near', [0.5, 16, 6, -2, 20, 54], [1.1, 15, 3.5, 0.3, 8, 50]],
    ['touch', [1.2, 15, 3.2, 0.6, 6, 50], [1.45, 14, 2.2, 1, 3, 48]],
    ['slide', [1.45, 14, 2.2, 1, 3, 48], [0.9, 12, 3.6, 1, 4, 50]],
    [2, null],
  ],
};
// 이야기할 때는 얼굴이 보이게 가까이에서. 트럭 짐칸에서는 둘이 뒤를 보고 걸터앉고(운전칸이 얼굴을 가리지 않게), 기차와 배에서는 마주 본다. 비행기에서는 나란히 앞을 보고 앉아 고개만 돌린다(앞 옆에서 찍는다)
const TALK = {
  road: [0.4, 4.3, 0.75, 0.02, 0, 40],
  rail: [1.62, 4.9, 0.9, 0.05, 0, 40],
  sea: [1.62, 5.6, 1.1, 0.12, 0, 42],
  air: [2.62, 5.6, 1.1, 0.05, 0, 40],
};
TALK.bridge = TALK.road;
const SUN = [0.68, -0.73]; // 해가 있는 쪽(위에서 본 x, z). 되도록 얼굴에 볕이 드는 쪽에서 본다
const HOP = 0.55; // 폴짝 올라타고 내리는 초
const LAP = 0.06; // 앉았을 때 엉덩이가 의자 윗면에서 뜬 높이

const groundAt = (x, z, rocks = true) => {
  let h = -9;
  for (const id of LAND ? [LAND] : IDS) h = Math.max(h, heightAt(id, x - CENTER[id][0], z - CENTER[id][1]));
  if (!LAND) h = Math.max(h, linkHeight(x, z), massifHeight(x - CENTER[MASSIF.on][0], z - CENTER[MASSIF.on][1]));
  for (const o of rocks ? ROCKS : []) {
    const d = Math.hypot(x - o.x, z - o.z) / o.r;
    if (d < 1.05) h = Math.max(h, (o.r * (o.id === 'light' ? 0.5 : 0.95) + (o.up ?? 0)) * Math.sqrt(Math.max(0, 1.1 - d * d)));
  }
  return h;
};

// S: stage.mjs가 넘기는 것 { boats, makeBoat, moor, along, dust, pool, rand }
export function createTrip(W, S) {
  const { M, scene, rig } = W;
  const { boats, pool, rand } = S;
  let trip = null; // 지금 가는 길
  let soon = null; // 가림막이 덮이는 사이, 이제 곧 달릴 길(이때 누른 '빨리 가기'도 놓치지 않는다)
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const curveOf = (points) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
  // 길 위의 s에서 앞을 보는 각도(잔 굽이는 고르게)
  const headOn = (curve, s) => {
    const a = curve.getPointAt(clamp01(s - 0.05));
    const b = curve.getPointAt(clamp01(s + 0.05));
    return Math.atan2(b.x - a.x, b.z - a.z);
  };
  const skin = (obj) => applySkin(obj, W.skins.person[W.mode()]);
  // 가벼운 화면은 그림자를 가끔만 다시 그리므로, 움직이는 것은 그림자를 드리우지 않는다
  const cast = (obj) => shadows(obj, W.mode() === 'high', false);

  // ── 트럭: 지평들(A) ↔ 대관골(C)은 산길, 목솜섬(B) ↔ 서귤섬(D)은 다리 ──────────────────────────────
  // 타는 곳에 그 지역의 트럭이 길을 보고 서 있고, 찾아온 트럭은 길 들머리에 선다
  const trucks = []; // { obj, home, x, z, ry, at, roll, puff }
  function makeTruck(home) {
    const obj = M.buildTruck({ island: home, cargo: W.game()?.islands?.[home]?.product?.icon ?? 'crate' });
    obj.rotation.order = 'YXZ';
    skin(obj);
    cast(obj);
    scene.add(obj);
    const truck = { obj, home, x: 0, z: 0, ry: 0, at: null, roll: 0, puff: 0 };
    trucks.push(truck);
    return truck;
  }
  // 바퀴가 땅에 닿게 높이와 앞뒤 기울기를 맞춘다
  function poseTruck(truck, bob = 0) {
    const fx = Math.sin(truck.ry);
    const fz = Math.cos(truck.ry);
    const front = linkHeight(truck.x + fx, truck.z + fz);
    const rear = linkHeight(truck.x - fx, truck.z - fz);
    truck.obj.position.set(truck.x, (front + rear) / 2 + bob, truck.z);
    truck.obj.rotation.set(-Math.atan2(front - rear, 2), truck.ry, 0);
    for (const wheel of truck.obj.userData.wheels ?? []) wheel.rotation.x = truck.roll;
  }
  function park(truck, id) {
    const stop = W.isles[id].layout.truck;
    const own = id === truck.home;
    const p = own ? stop : stop.visit;
    truck.x = CENTER[id][0] + p.x;
    truck.z = CENTER[id][1] + p.z;
    truck.ry = p.ry;
    truck.at = id;
    poseTruck(truck);
    applySkin(truck.obj, W.skins[W.mode()]); // 세워 둔 트럭이 주인공을 가리면 배의 돛처럼 그 자리를 비운다
    if (own) {
      W.isles[id].parkTruck?.(true);
      W.navChanged?.();
    }
  }
  function removeTruck(truck) {
    scene.remove(truck.obj);
    trucks.splice(trucks.indexOf(truck), 1);
    if (truck.at === truck.home) {
      W.isles[truck.home]?.parkTruck?.(false);
      W.navChanged?.();
    }
  }
  function byRoad(from, to) {
    const bridge = both(BRIDGE_LINK, from, to);
    const home = [from, to].includes(W.home()) ? W.home() : from;
    const truck = trucks.find((t) => t.home === home) ?? makeTruck(home);
    if (truck.at !== from) park(truck, from);
    skin(truck.obj); // 타고 가는 동안에는 비우지 않는다
    if (from === truck.home) {
      W.isles[from].parkTruck?.(false);
      W.navChanged?.();
    }
    const stop = W.isles[to].layout.truck;
    const z1 = CENTER[to][1] + (to === truck.home ? stop : stop.visit).z;
    const curve = curveOf((bridge ? bridgeRoute : roadRoute)(truck.z, z1));
    const len = curve.getLength();
    const way = z1 < truck.z ? Math.PI : 0;
    return {
      way: 'road', scene: bridge ? 'bridge' : 'road', ride: truck, len,
      head: (s) => (bridge ? headOn(curve, s) : way),
      place(s, step, dt) {
        const p = curve.getPointAt(clamp01(s));
        const q = curve.getTangentAt(Math.min(0.999, s + 0.001));
        truck.x = p.x;
        truck.z = p.z;
        truck.ry = Math.atan2(q.x, q.z);
        truck.roll += step / (truck.obj.userData.wheelRadius ?? 0.36);
        poseTruck(truck, step > 0 && !W.reduced ? Math.sin(truck.roll * 0.9) * 0.012 : 0);
        // 흙길에 이는 먼지(고화질에서만). 이야기할 때는 카메라가 바로 뒤에 있어 앞을 가리므로 쉰다. 다리 위에는 흙이 없다
        truck.puff += bridge && p.z < BRIDGE.from && p.z > BRIDGE.to ? 0 : step;
        if (truck.puff > 1.6 && W.mode() === 'high' && !W.reduced && !trip?.mode) {
          truck.puff = 0;
          S.dust(p.x - q.x * 1.6, truck.obj.position.y + 0.15, p.z - q.z * 1.6, 2, '#d8c3a0', 0.2);
        }
      },
      stop() {
        park(truck, to);
      },
      stand: [...W.isles[to].target('truck').stand, stop.side > 0 ? Math.PI : 0], // 내려서 마을 쪽을 본다
    };
  }

  // ── 기차: 지평들(A) ↔ 목솜섬(B), 대관골(C) ↔ 서귤섬(D). 기관차·구경 객차·짐칸 세 칸 ──────────────────
  // 기차는 하나이고, 지금 타는 줄(line)에 있다. x는 객차 가운데의 세계 x, dir은 기관차가 있는 쪽(+1이면 섬 쪽)
  let train = null;
  let shown = false; // 타는 곳에 탈것이 나와 있나
  const CARS = [
    ['buildLoco', RAIL.cars.coach / 2 + RAIL.cars.gap + RAIL.cars.loco / 2],
    ['buildCoach', 0],
    ['buildCargoCar', -(RAIL.cars.coach / 2 + RAIL.cars.gap + RAIL.cars.cargo / 2)],
  ];
  function makeTrain(home) {
    if (!M.buildLoco || !M.buildCoach) return null;
    const cars = CARS.filter(([name]) => M[name]).map(([name, off]) => {
      const obj = M[name]({ island: home, cargo: W.game()?.islands?.[home]?.product?.icon ?? 'crate' });
      obj.rotation.order = 'YXZ';
      skin(obj);
      cast(obj);
      lodify(obj);
      scene.add(obj);
      return { obj, off };
    });
    return { obj: cars[1].obj, loco: cars[0].obj, cars, home, line: railLine(home), x: 0, z: 0, ry: 0, dir: SIDE[home], at: null, roll: 0, puff: 0, far: false };
  }
  // 그 지역의 기차를 부른다. 다른 지역의 기차는 치운다
  function callTrain(home) {
    if (train?.home === home) return;
    for (const car of train?.cars ?? []) scene.remove(car.obj);
    train = makeTrain(home);
  }
  function poseTrain(bob = 0) {
    const { dir, line } = train;
    const lean = railZ(train.x + 0.5, line) - railZ(train.x - 0.5, line);
    train.z = railZ(train.x, line);
    for (const { obj, off } of train.cars) {
      const x = train.x + (dir * off) / Math.hypot(1, lean);
      const dz = railZ(x + 0.5, line) - railZ(x - 0.5, line);
      const dy = railY(x + 0.5, line) - railY(x - 0.5, line);
      obj.position.set(x, railY(x, line) + bob * (off ? 0.6 : 1), railZ(x, line));
      obj.rotation.set(-Math.atan2(dir * dy, Math.hypot(1, dz)), Math.atan2(dir, dir * dz), 0);
      for (const wheel of obj.userData.wheels ?? []) wheel.rotation.x = train.roll / (obj.userData.wheelRadius ?? 0.3);
    }
  }
  function stationX(id) {
    const r = W.isles[id].layout.rail;
    return CENTER[id][0] + (id === train.home ? r.own : r.visit);
  }
  function stopTrain(id) {
    train.x = stationX(id);
    train.at = id;
    train.ry = train.obj.rotation.y;
    poseTrain();
    train.ry = train.obj.rotation.y;
  }
  function byRail(from, to) {
    const line = railLine(from);
    callTrain(to === W.home() ? to : from);
    if (train.at !== from) stopTrain(from);
    const x0 = train.x;
    const x1 = stationX(to);
    const go = Math.sign(x1 - x0);
    // 간 거리 → x: 레일이 휘어 있어서 표로 바꾼다
    const xs = [x0];
    const ds = [0];
    const n = 160;
    for (let i = 1; i <= n; i++) {
      const x = mix(x0, x1, i / n);
      ds.push(ds[i - 1] + Math.hypot(x - xs[i - 1], railZ(x, line) - railZ(xs[i - 1], line)));
      xs.push(x);
    }
    const len = ds[n];
    const xAt = (s) => {
      const d = clamp01(s) * len;
      let i = clamp(Math.floor((d / len) * n), 0, n - 1);
      while (i > 0 && ds[i] > d) i--;
      while (i < n - 1 && ds[i + 1] < d) i++;
      return mix(xs[i], xs[i + 1], (d - ds[i]) / Math.max(1e-6, ds[i + 1] - ds[i]));
    };
    const rock = ROCKS.find((o) => o.line === line);
    const sOf = (x) => ds[clamp(Math.round(((x - x0) / (x1 - x0)) * n), 0, n)] / len;
    return {
      way: 'rail', scene: 'rail', ride: train, len,
      hide: sOf(rock.x - go * (rock.r + 1.2)),
      open: sOf(rock.x + go * (rock.r + 11)), // 뒤따르는 카메라까지 굴을 빠져나온 다음
      mouth: rock.x + go * (rock.r + 0.4), // 굴에서 나오는 쪽 입구. 기차가 나올 때까지 카메라가 여기를 보고 기다린다
      go,
      head: (s) => {
        const x = xAt(s);
        return Math.atan2(go, go * (railZ(x + 0.5, line) - railZ(x - 0.5, line)));
      },
      place(s, step) {
        train.x = xAt(s);
        train.roll += step * go * train.dir;
        poseTrain(step > 0 && !W.reduced ? Math.abs(Math.sin((s * len * Math.PI) / 2.4)) * 0.014 : 0);
        train.ry = train.obj.rotation.y + (go === train.dir ? 0 : Math.PI); // 앉은 사람은 가는 쪽을 본다
      },
      stop() {
        stopTrain(to);
      },
      stand: [...W.isles[to].target('station').stand, Math.PI],
    };
  }
  function puffTrain(dt) {
    if (!train || W.mode() !== 'high') return;
    const moving = trip?.ride === train && trip.v > 0.3;
    train.puff += dt * (moving ? 6.5 : 1.1);
    if (train.puff < 1) return;
    train.puff = 0;
    const smoke = train.loco.userData.smoke;
    const at = Array.isArray(smoke) ? smoke[0] : smoke;
    if (!at) return;
    v1.copy(at);
    train.loco.localToWorld(v1);
    pool.emit({ x: v1.x + (rand() - 0.5) * 0.1, y: v1.y, z: v1.z + (rand() - 0.5) * 0.1, vx: (rand() - 0.5) * 0.3, vy: moving ? 1.5 : 0.7, vz: -0.15 + rand() * 0.2, size: moving ? 0.26 + rand() * 0.14 : 0.16, grow: moving ? 0.34 : 0.16, life: moving ? 2 + rand() * 0.7 : 1.6, color: '#fffaf0', kind: 2, drag: 0.5, alpha: 0.72 });
  }

  // ── 배: 나머지 짝은 모두 뱃길 ─────────────────────────────────────────────
  let heroBoat = null;
  function bySea(from, to) {
    if (!heroBoat) {
      const own = boats.find((b) => b.kind === 'moored' && b.home === W.home());
      heroBoat = own ?? S.makeBoat(W.home(), 'hero');
      heroBoat.kind = 'hero';
      if (!own && from) S.moor(heroBoat, from, from === heroBoat.home ? 0 : 1);
    }
    const boat = heroBoat;
    skin(boat.obj); // 타고 가는 동안에는 배를 비우지 않는다
    cast(boat.obj);
    if (from && boat.at !== from) S.moor(boat, from, from === boat.home ? 0 : 1);
    const slot = to === boat.home ? 0 : 1;
    const route = seaRoute(from, to);
    const m = mooring(to, slot);
    if (from) route[0] = [boat.x, boat.z];
    route[route.length - 1] = [CENTER[to][0] + m.x, CENTER[to][1] + m.z];
    const curve = curveOf(route);
    const len = curve.getLength();
    const { dir } = W.isles[to].layout.dock;
    return {
      way: 'sea', scene: 'sea', ride: boat, len,
      head: (s) => headOn(curve, s),
      place(s, step, dt) {
        S.along(boat, curve, s, Math.max(0.001, dt));
      },
      jump(s) {
        const q = curve.getTangentAt(Math.min(0.999, s + 0.001));
        boat.ry = Math.atan2(q.x, q.z);
      },
      stop() {
        S.moor(boat, to, slot, true);
        shadows(boat.obj, true, false);
        applySkin(boat.obj, W.skins[W.mode()]); // 내린 뒤에는 돛이 주인공을 가리면 그 자리를 비운다
      },
      stand: [...W.isles[to].target('dock').stand, Math.atan2(-dir[0], -dir[1])],
    };
  }

  // ── 비행기: 친구 마을에 초대받아 갈 때만 탄다. 선착장 옆 물에서 뜨고, 친구 마을 선착장 옆 물에 내린다 ─────────────
  // 우리 지역 색 비행기 한 대. 처음 초대받아 선착장으로 갈 때 나타나고, 그 뒤로는 내린 자리에 서 있다
  let plane = null; // { obj, x, y, z, ry, pitch, bank, at, rev: 프로펠러 빠르기, spin, wake, puff, leg }
  // out: 바다를 보고 선다(떠날 준비). 내린 뒤에는 선착장을 보고 선다
  function callPlane(id, out = true) {
    if (!M.buildPlane || !W.isles[id]) return null;
    if (!plane) {
      const obj = M.buildPlane({ island: W.home() });
      obj.rotation.order = 'YXZ';
      cast(obj);
      scene.add(obj);
      plane = { obj, x: 0, y: 0, z: 0, ry: 0, pitch: 0, bank: 0, at: null, rev: 0, spin: 0, wake: 0, puff: 0, leg: 0 };
    }
    const b = airBerth(id);
    Object.assign(plane, { x: b.x, y: 0, z: b.z, ry: b.ry + (out ? 0 : Math.PI), pitch: 0, bank: 0, at: id, leg: 0 });
    applySkin(plane.obj, W.skins[W.mode()]); // 세워 둔 비행기가 주인공을 가리면 그 자리를 비운다
    return plane;
  }
  function posePlane(dt) {
    if (!plane) return;
    const p = plane;
    const flying = trip?.ride === p;
    const afloat = p.y < 0.05 ? 1 : 0; // 물에 떠 있으면 잔물결에 까딱인다
    const t = W.now();
    p.obj.position.set(p.x, p.y + W.sea.heightAt(p.x, p.z) * (1 - clamp01(p.y / 0.6)) + afloat * (-0.1 + Math.sin(t * 1.3) * 0.03), p.z);
    p.obj.rotation.set(p.pitch + afloat * Math.sin(t * 1.1) * 0.012, p.ry, p.bank + afloat * Math.sin(t * 0.9 + 1) * 0.018);
    p.rev += ((flying ? (trip.phase === 'go' && trip.kind !== 'still' ? 24 : 7) : 0) - p.rev) * (1 - Math.exp(-dt * 1.6));
    p.spin = (p.spin + p.rev * dt) % (Math.PI * 2);
    if (p.obj.userData.prop) p.obj.userData.prop.rotation.z = p.spin;
    // 배가 열렸을 때만 보인다. 지진 때 도우러 오가는 배와 자리가 겹치면 잠깐 비켜 준다
    if (!flying) p.obj.visible = shown && !boats.some((b) => b.kind === 'helper' && Math.hypot(b.x - p.x, b.z - p.z) < 8);
  }
  function byAir(from, to) {
    const p = callPlane(from);
    skin(p.obj); // 타고 가는 동안에는 비우지 않는다
    p.obj.visible = true;
    const route = airRoute(from, to);
    const legs = [route.up, route.down].map((pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal', 0.5));
    const [l1, l2] = legs.map((c) => c.getLength());
    const len = l1 + l2;
    // 구름 속에서 올라가는 길의 끝에서 내려가는 길의 처음으로 건너뛴다
    const on = (s) => (clamp01(s) * len < l1 ? [legs[0], (clamp01(s) * len) / l1] : [legs[1], Math.min(1, (clamp01(s) * len - l1) / l2)]);
    const headAt = (s) => {
      const [c, u] = on(s);
      const q = c.getTangentAt(clamp(u, 0, 0.999));
      return Math.atan2(q.x, q.z);
    };
    let cloudAt = l1 * 0.75; // 구름이 시작되는 높이(AIR.cloud)에 닿는 자리
    for (let d = AIR.off; d < l1; d += 1) if (legs[0].getPointAt(d / l1).y >= AIR.cloud) { cloudAt = d; break; }
    const hide = cloudAt / len;
    const open = (l1 + 12) / len;
    const pace = [[0, 2.6], [AIR.taxi / len, 2.6], [AIR.off / len, 9.5], [(AIR.off + 20) / len, 10.5], [l1 / len, 10.5], [(l1 + 10) / len, 8.5], [(l1 + 55) / len, 8.5], [(l1 + 80) / len, 11], [1 - 62 / len, 11], [1 - AIR.touch / len, 7.2], [1, 6]];
    const lean = (s, snap, dt) => {
      const [c, u] = on(s);
      const q = c.getTangentAt(clamp(u, 0, 0.999));
      const up = clamp01(p.y / 2.5); // 물 위에서는 기울지 않는다
      const span = 3 / len;
      const bend = clamp01(s + span) * len < l1 === clamp01(s - span) * len < l1 ? wrap(headAt(s + span) - headAt(s - span)) / 6 : 0; // 1m에 도는 각도
      const pitch = -Math.atan2(q.y, Math.hypot(q.x, q.z)) * 0.85 - (1 - up) * clamp01((trip?.v ?? 0) / 9) * 0.07; // 오를 때는 코를 든다. 물을 가를 때도 조금 든다
      const bank = -clamp(bend * 7, -0.42, 0.42) * up; // 도는 쪽 날개를 내린다
      const k = snap ? 1 : 1 - Math.exp(-dt * 3);
      p.pitch += (pitch - p.pitch) * k;
      p.bank += (bank - p.bank) * k;
      p.ry = Math.atan2(q.x, q.z);
    };
    return {
      way: 'air', scene: 'air', ride: p, len,
      taxi: 5 / len, off: AIR.off / len, gate: (AIR.taxi + 1.5) / len, hide, skip: l1 / len, open, wide: (l1 + 100) / len, near: 1 - 62 / len, touch: 1 - AIR.touch / len, slide: 1 - 7 / len,
      leave: hide, // 떠나온 지역은 구름에 가려진 뒤에 거친 모양으로 바꾼다
      again: [(l1 + 3) / len, 11], back: [(l1 + 3) / len, 8], backAgain: [(l1 + 36) / len, 4.5],
      hopTime: 0.85, hopUp: 1, // 선착장 끝에서 타는 자리까지 5m쯤이라 높이, 천천히 뛴다
      pace: (s) => paceAt('air', s, pace),
      head: headAt,
      place(s, step, dt) {
        const [c, u] = on(s);
        c.getPointAt(u, v1);
        const leg = c === legs[0] ? 0 : 1;
        Object.assign(p, { x: v1.x, y: Math.max(0, v1.y), z: v1.z });
        lean(s, leg !== p.leg, dt);
        p.leg = leg;
        if (W.reduced || step <= 0) return;
        const fx = Math.sin(p.ry);
        const fz = Math.cos(p.ry);
        const high = W.mode() === 'high';
        // 물을 가르는 물보라(고화질에서만): 두 발 뒤로 튄다
        p.wake += p.y < 0.35 && high ? step : 0;
        if (p.wake > 0.55) {
          p.wake = 0;
          for (const side of [1.18, -1.18]) pool.emit({ x: p.x + fz * side - fx * 1.5, y: 0.05, z: p.z - fx * side - fz * 1.5, vx: -fx * 0.8 + (rand() - 0.5) * 1.2, vy: 1.2 + rand() * 1.4, vz: -fz * 0.8 + (rand() - 0.5) * 1.2, size: 0.07 + rand() * 0.08, grow: 0, life: 0.55 + rand() * 0.25, color: '#eefaff', kind: 2, gravity: 6, drag: 0.4, alpha: 0.9 });
        }
        // 구름: 들어가기 조금 전부터 앞에 송이가 보이고, 속에서는 옆을 스쳐 지나간다. 가벼운 화면은 성기게(안개가 나머지를 가린다)
        if (s < hide - 30 / len || s > open + 0.03) return;
        p.puff += dt;
        const every = high ? 0.06 : 0.2;
        while (p.puff > every) {
          p.puff -= every;
          const side = (rand() < 0.5 ? -1 : 1) * (5 + rand() * 13);
          const ahead = 16 + rand() * 24;
          pool.emit({ x: p.x + fx * ahead + fz * side, y: p.y + (s < hide ? 3 + rand() * 9 : -5 + rand() * 9), z: p.z + fz * ahead - fx * side, vx: -fx * 2, vy: 0, vz: -fz * 2, size: 5 + rand() * 4, grow: 1.2, life: 2.4, color: '#ffffff', kind: 2, drag: 0, alpha: 0.8 });
        }
      },
      jump(s) {
        lean(s, true, 0.016);
      },
      stop() {
        callPlane(to, false);
      },
      stand: [...W.isles[to].target('dock').stand, Math.atan2(-W.isles[to].layout.dock.dir[0], -W.isles[to].layout.dock.dir[1])],
    };
  }

  // ── 길동무 두리 ────────────────────────────────────────────────────────
  // 타는 곳 옆에서 기다리다가 함께 타고 간다. 이웃 지역에 닿으면 주인공 곁에 선다
  const mate = { person: M.createPerson({ type: 'duri', island: W.home(), look: 'high' }), island: null, x: 0, z: 0, ry: 0, on: false, met: false };
  mate.person.group.visible = false;
  W.dress(mate.person.group);
  scene.add(mate.person.group);
  const mateBlob = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1c2a1c', transparent: true, opacity: 0.24, depthWrite: false }));
  mateBlob.visible = false;
  scene.add(mateBlob);
  // 서 있는 자리(섬 안 좌표) 옆의 빈자리. 뒤로 숨지 않게 카메라 쪽(+z)을 먼저 본다
  function beside(id, x, z, look) {
    const nav = W.isles[id].nav;
    const a = look ? Math.atan2(look[0] - x, look[1] - z) : Math.PI;
    let best = null;
    for (const turn of [1.45, -1.45, 1.1, -1.1, 2.2, -2.2]) {
      const px = x + Math.sin(a + turn) * 1.25;
      const pz = z + Math.cos(a + turn) * 1.25;
      if (!nav.walkable(px, pz)) continue;
      if (!best || pz > best[1] + 0.4) best = [px, pz];
      if (Math.abs(turn) < 1.5 && best) break;
    }
    return best ?? nav.nearest(x + 1.2, z + 0.4, 6) ?? [x + 1.1, z];
  }
  function standMate(id, x, z, ry) {
    Object.assign(mate, { island: id, x, z, ry, on: false });
    mate.person.sit?.(false);
    mate.person.turn?.(0);
    mate.person.play?.('idle');
    mate.person.face(ry, true);
  }
  const poof = (id, x, z) => S.dust(CENTER[id][0] + x, W.groundAt(id, x, z) + 0.6, CENTER[id][1] + z, 9, '#fff6df', 0.3);
  // target: 'truck:A' 같은 타는 곳. null이면 숨긴다
  function setMate(target) {
    if (trip) return;
    if (!target) return void (mate.island = null);
    const [kind, id] = target.split(':');
    const t = W.isles[id]?.target(kind);
    if (!t?.stand || (mate.island === id && mate.target === target)) return;
    const [x, z] = beside(id, t.stand[0], t.stand[1], t.look);
    // 보는 앞에서 옮겨 갈 때는 뿅 하고 사라졌다 나타난다
    const seen = mate.person.group.visible;
    if (seen) poof(mate.island, mate.x, mate.z);
    standMate(id, x, z, 0);
    mate.target = target;
    if (seen) poof(id, x, z);
  }
  function updateMate(dt) {
    const { person } = mate;
    if (mate.on) return;
    const show = !!mate.island && mate.island === W.hero.island && W.view() === 'player';
    person.group.visible = show;
    mateBlob.visible = show && W.mode() === 'light';
    if (!show) return;
    const c = CENTER[mate.island];
    person.group.position.set(c[0] + mate.x, W.groundAt(mate.island, mate.x, mate.z), c[1] + mate.z);
    mateBlob.position.copy(person.group.position).y += 0.04;
    const dx = W.hero.x - mate.x;
    const dz = W.hero.z - mate.z;
    const d = Math.hypot(dx, dz);
    if (d < 7) mate.ry = Math.atan2(dx, dz); // 다가오면 주인공을 보고 손을 흔든다
    if (d < 5 && !mate.met) {
      mate.met = true;
      person.play?.('wave');
    } else if (d > 9) mate.met = false;
    person.face(mate.ry);
    person.update(dt, { speed: 0 });
  }

  // ── 앉히기 ─────────────────────────────────────────────────────────────
  const REST = new THREE.Vector3(0, 0.45, -0.6);
  function seatOf(i, out) {
    const { obj } = trip.ride;
    const seats = obj.userData.seats ?? [];
    out.copy(seats[i] ?? seats[0] ?? REST);
    return obj.localToWorld(out);
  }
  function sit(who, i, dt) {
    const { person } = who;
    const T = trip;
    seatOf(i, v1);
    v1.y += LAP - (person.hip ?? 0.42);
    const k = T.phase === 'on' ? T.hop : T.phase === 'off' ? 1 - T.hop : 1;
    if (k < 1) {
      // 폴짝: 서 있던 곳과 의자 사이를 둥글게 건너뛴다
      const e = smooth(clamp01(k));
      v2.copy(T.phase === 'on' ? who.foot : who.land);
      const y = mix(v2.y, v1.y, e) + Math.sin(Math.PI * clamp01(k)) * (T.hopUp ?? 0.55);
      v1.lerpVectors(v2, v1, e).setY(y);
    }
    person.sit?.(k > 0.62);
    person.group.position.copy(v1);
    person.face(k > 0.4 ? facing(i) : who.ry ?? T.ride.ry, T.snapFace === true);
    person.update(dt, { speed: 0 });
  }
  // 앉은 몸이 보는 쪽(세계 각도)
  function facing(i) {
    const T = trip;
    if (!T.mode || T.way === 'air') return T.ride.ry;
    if (T.way === 'road') return T.ride.ry + Math.PI;
    const [a, b] = [T.ride.obj.userData.seats?.[i], T.ride.obj.userData.seats?.[1 - i]];
    return a && b ? T.ride.obj.rotation.y + Math.atan2(b.x - a.x, b.z - a.z) : T.ride.ry;
  }
  // 고개: 이야기할 때는 서로를 보면서 얼굴을 카메라 쪽으로 조금 돌리고, 창밖을 볼 때는 두리번거린다
  function heads() {
    const T = trip;
    const seats = T.ride.obj.userData.seats ?? [];
    [W.hero, mate].forEach((who, i) => {
      let turn = 0;
      const [me, other] = [seats[i], seats[1 - i]];
      if (T.mode && me && other) {
        const face = facing(i);
        const g = who.person.group.position;
        const toOther = wrap(T.ride.obj.rotation.y + Math.atan2(other.x - me.x, other.z - me.z) - face);
        const toCam = wrap(Math.atan2(cam.pos.x - g.x, cam.pos.z - g.z) - face);
        turn = clamp(toOther * 0.42 + toCam * 0.3, -0.8, 0.8);
      } else if (T.mode === null && T.s > 0.08) turn = Math.sin(T.t * 0.55 + i * 2.1) * 0.42;
      who.person.turn?.(turn);
    });
  }

  // ── 카메라 ─────────────────────────────────────────────────────────────
  const cam = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 50, k: 0, fog: null, near: 0, air: false, rush: 0, head: 0, hole: true, way: null, left: false, sx: 0, sz: 0, ride: null };
  const focus = new THREE.Vector3();
  const limit = (T, v) => (typeof v === 'string' ? T[v] : v);
  function shotAt(T) {
    if (T.mode) return { key: 'talk', a: TALK[T.scene], b: TALK[T.scene], k: 0, talk: true };
    let from = 0;
    for (const [i, [to, a, b]] of SHOTS[T.scene].entries()) {
      if (!i && !T.from) continue; // 바다 한가운데서 시작하면 첫 장면부터 배를 찍는다
      const end = limit(T, to);
      if (T.s < end) return { key: i, a, b: b ?? a, k: a ? smooth(clamp01((T.s - from) / Math.max(1e-3, end - from))) : 0 };
      from = end;
    }
    return { key: 'end', a: null };
  }
  // 산이나 땅에 가려지면 카메라를 위로 올린다. 기차가 바위굴을 지날 때는 올리지 않는다(굴 밖에서 나오기를 기다린다)
  const inTunnel = (T) => T?.way === 'rail' && T.s >= T.hide && T.s < T.open;
  function clearance(pos, tgt) {
    const rocks = !inTunnel(trip);
    let lift = Math.max(0, groundAt(pos.x, pos.z) + 1.3 - pos.y);
    for (let n = 0; n < 7; n++) {
      let blocked = false;
      for (let i = 1; i < 6 && !blocked; i++) {
        const u = i / 7;
        const x = mix(pos.x, tgt.x, u);
        const z = mix(pos.z, tgt.z, u);
        if (groundAt(x, z, rocks) + 0.25 > mix(pos.y + lift, tgt.y, u)) blocked = true;
      }
      if (!blocked) return lift;
      lift += 0.9;
    }
    return lift;
  }
  function film(T, dt) {
    const shot = shotAt(T);
    const cut = shot.key !== T.shot;
    T.shot = shot.key;
    T.snapFace = cut; // 장면이 바뀔 때 앉은 쪽도 함께 바뀐다(돌아앉는 모습은 보이지 않는다)
    if (!shot.a) {
      cam.k = Math.max(0, cam.k - dt / 1.6);
      if (cut && !T.moved) cam.k = 0;
      return;
    }
    T.moved = true;
    const p = shot.a.map((v, i) => mix(v, shot.b[i], shot.k));
    const [rel, dist, up, aimUp, ahead, fov] = p;
    if (shot.talk) {
      seatOf(0, focus);
      seatOf(1, v2);
      focus.add(v2).multiplyScalar(0.5);
      focus.y += 0.62;
    } else focus.copy(T.ride.obj.position).y += 0.9;
    if (T.way === 'sea') focus.y -= T.ride.swell ?? 0; // 너울은 배만 탄다. 카메라까지 따라 오르내리면 어지럽다
    if (inTunnel(T) && (T.mouth - focus.x) * T.go > 0) focus.set(T.mouth, railY(T.mouth, T.ride.line) + 0.9, railZ(T.mouth, T.ride.line));
    let head = shot.talk ? T.ride.ry : T.head(T.s);
    // 뱃길이 확 트일 때는 뱃머리보다 갈 곳 쪽을 바라본다
    if (T.way === 'sea' && T.s >= T.open && T.s < T.near) head += wrap(Math.atan2(CENTER[T.to][0] - T.ride.x, CENTER[T.to][1] - T.ride.z) - head) * 0.7;
    if (cut) T.yaw = head;
    else T.yaw += wrap(head - T.yaw) * (1 - Math.exp(-dt * (shot.talk ? 1.1 : 0.9)));
    const at = (side, out) => {
      const a = T.yaw + Math.PI + rel * side;
      return out.set(focus.x + Math.sin(a) * dist, focus.y + up, focus.z + Math.cos(a) * dist);
    };
    v2.set(focus.x + Math.sin(T.yaw) * ahead, focus.y + aimUp, focus.z + Math.cos(T.yaw) * ahead);
    if (cut) {
      // 어느 쪽에서 볼까: 산에 가리지 않는 쪽, 그다음은 볕이 드는 쪽
      let best = -Infinity;
      for (const side of [1, -1]) {
        at(side, v1);
        const lit = ((v1.x - focus.x) * SUN[0] + (v1.z - focus.z) * SUN[1]) / dist;
        // 하늘길에서 내려갈 때는 갈 지역이 비행기 너머로 보이는 쪽에서, 물에 내릴 때는 기찻길과 굴 바위가 없는 북쪽에서 찍는다
        const down = T.way === 'air' && T.s >= T.open;
        const there = !down ? 0 : T.s >= T.near ? (side === airBerth(T.to).sx ? 2 : 0) : -((v1.x - focus.x) * (CENTER[T.to][0] - focus.x) + (v1.z - focus.z) * (CENTER[T.to][1] - focus.z)) / (dist * Math.hypot(CENTER[T.to][0] - focus.x, CENTER[T.to][1] - focus.z)) * 1.6;
        const score = lit - clearance(v1, v2) * 0.8 + (side === T.side ? 0.35 : 0) + there;
        if (score > best) {
          best = score;
          T.pick = side;
        }
      }
      T.side = T.pick;
      T.lift = 0;
    }
    at(T.side, v1);
    const need = clearance(v1, v2);
    T.lift = cut ? need : T.lift + (need - T.lift) * (1 - Math.exp(-dt * 2.6));
    v1.y += T.lift;
    v1.y = Math.max(v1.y, groundAt(v1.x, v1.z) + 0.9);
    cam.pos.copy(v1);
    cam.tgt.copy(v2);
    cam.fov = fov;
    cam.near = Math.min(4.2, dist * 0.5);
    cam.hole = !inTunnel(T); // 굴속을 지나는 동안은 바위를 뚫어 보여 주지 않는다
    cam.k = 1;
  }
  function follow(T) {
    const { ride } = T;
    // 그림자 범위는 탈것을 따라 12m 걸음으로 옮긴다
    cam.sx = Math.round(ride.x / 12) * 12;
    cam.sz = Math.round((ride.z ?? 0) / 12) * 12;
    const air = T.way === 'air';
    const mist = air ? T.s > T.hide && T.s < T.open : T.way === 'sea' && T.kind === 'first' && T.s > T.hide && T.s < T.open; // 뱃길은 처음 갈 때만 안개가 낀다(돌아올 때는 우리 지역이 보인다). 하늘길은 늘 구름을 지난다
    const wide = T.s >= T.open && T.s < T.near;
    cam.fog = mist ? (air ? 0.08 : 0.05) : wide ? (air ? (W.mode() === 'high' ? 0.0019 : 0.0012) : 0.003) : null; // 구름 위에서는 지도 보기처럼 먼 지역까지 맑게(고화질은 해 쪽과 반대쪽 색이 보일 만큼만 조금 짙게)
    cam.air = air;
    // 물 위를 달려 떠오르는 몇 초만 화면 가장자리를 번지게 한다(움직임 줄이기에서는 끈다)
    cam.rush = air && !W.reduced ? smooth(clamp01((T.v - 4.5) / 4)) * (1 - smooth(clamp01(((T.s - T.off) * T.len - 14) / 20))) : 0;
    cam.head = T.yaw;
    cam.all = air && ride.y > 6 && !mist; // 높이 떴을 때는 그림자 범위에 네 지역을 다 담는다(구름 속에서는 안 보이니 비행기 둘레만)
    if (T.bank) clearBank(T, 1 - smooth(clamp01((T.s - T.open) / 0.08)));
    // 같은 뱃길을 오가는 다른 배가 바짝 붙으면 잠깐 감춘다(처음 장면이 바뀐 뒤부터)
    if ((T.way === 'sea' || air) && T.moved) for (const b of boats) if (b.kind === 'roam' && Math.hypot(b.x - ride.x, b.z - ride.z) < 24) b.obj.visible = false;
  }

  // ── 새 땅을 감싼 안개 띠 ── 섬 둘레의 납작한 고리 한 겹. 바다 쪽 자락과 위쪽이 옅어서 테두리가 보이지 않는다
  function buildBank(id) {
    const rows = [[74, 0.25, 0], [62, 0.5, 0.5], [52, 1.6, 0.96], [49, 6, 1], [48, 12, 0.95], [47, 17, 0.5], [45, 24, 0]]; // [반지름, 높이, 짙기]
    const n = 96;
    const pos = [];
    const col = [];
    const index = [];
    rows.forEach(([r, y, a], k) => {
      for (let i = 0; i <= n; i++) {
        const th = (i / n) * Math.PI * 2;
        const puff = k > 3 ? 1 + 0.13 * Math.sin(th * 7 + k) + 0.09 * Math.sin(th * 17 + k * 2) : 1; // 위쪽은 뭉게뭉게
        pos.push(Math.cos(th) * r, y * puff, Math.sin(th) * r);
        col.push(1, 1, 1, a);
        if (k && i) {
          const p = k * (n + 1) + i;
          index.push(p - 1, p, p - n - 2, p, p - n - 1, p - n - 2);
        }
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    geometry.setIndex(index);
    const material = new THREE.MeshBasicMaterial({ color: scene.fog.color, vertexColors: true, transparent: true, depthWrite: false, fog: false });
    // 고리의 옆 끝이 벽처럼 잘려 보이지 않게, 비스듬히 보이는 곳일수록 옅게
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying float vFace;\nvoid main() {\n  vec3 bankAt = (modelMatrix * vec4(position, 1.0)).xyz;\n  vFace = dot(normalize(position.xz), normalize(cameraPosition.xz - bankAt.xz));');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying float vFace;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= smoothstep(0.0, 0.6, vFace);');
    };
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'mist-bank';
    mesh.position.set(CENTER[id][0], 0, CENTER[id][1]);
    mesh.renderOrder = 5;
    scene.add(mesh);
    return mesh;
  }
  // k: 짙기(1 다 가림 → 0 걷힘). 다 가린 동안에는 섬을 그리지 않는다
  function clearBank(T, k) {
    T.bank.material.opacity = k;
    const { group } = W.isles[T.to];
    if (group.visible !== k < 1) {
      group.visible = k < 1;
      W.shadowsDirty();
    }
    if (k > 0) return;
    scene.remove(T.bank);
    T.bank.geometry.dispose();
    T.bank.material.dispose();
    T.bank = null;
  }

  // 앞이 확 트이는 순간 길옆에서 새 떼가 날아오른다. 카메라 반대쪽 앞에서 떠서 갈 곳 쪽으로 멀어진다
  function birds(T) {
    if (T.way === 'air') return;
    const [fx, fz] = [Math.sin(T.yaw), Math.cos(T.yaw)];
    const side = -(T.side || 1) * 5;
    const [x, z] = [T.ride.x + fx * 13 - fz * side, T.ride.z + fz * 13 + fx * side];
    S.startle(x, Math.max(0.2, groundAt(x, z)), z, T.yaw - Math.sign(side) * 0.25);
  }

  // ── 뱃길에서 만나는 돌고래 ────────────────────────────────────────────────
  let pod = null;
  function callDolphins(T) {
    if (!M.buildDolphin || W.reduced) return;
    pod ??= [0, 1].map(() => {
      const obj = M.buildDolphin();
      obj.rotation.order = 'YXZ';
      obj.scale.setScalar(1.35); // 멀찍이 떨어진 카메라에서도 돌고래로 보이게
      skin(obj);
      cast(obj);
      scene.add(obj);
      return obj;
    });
    pod.t = 0;
    pod.side = T.side || 1;
  }
  // 물방울이 튀었다가 떨어진다
  function splash(x, z) {
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      const out = 0.35 + rand() * 0.9;
      pool.emit({ x: x + Math.cos(a) * 0.2, y: 0.05, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * out, vy: 1.5 + rand() * 1.5, vz: Math.sin(a) * out, size: 0.05 + rand() * 0.06, grow: 0, life: 0.6 + rand() * 0.25, color: '#eefaff', kind: 2, gravity: 6, drag: 0.4, alpha: 0.95 });
    }
  }
  function updateDolphins(dt) {
    if (!pod || pod.t === undefined) return;
    pod.t += dt;
    const T = trip;
    const on = pod.t < 7.5 && T?.way === 'sea';
    pod.forEach((obj, i) => {
      obj.visible = on;
      if (!on) return;
      // 배와 나란히 가며 두 마리가 번갈아 뛰어오른다
      const t = pod.t * 0.62 + i * 0.5;
      const u = t % 1;
      const ry = T.ride.ry;
      const side = pod.side * (3.6 + i * 1.5);
      const along = 2.6 + i * 1.3 + u * 3.4 - 1.7;
      const y = -1.1 + Math.sin(Math.PI * u) * 2.15;
      obj.position.set(T.ride.x + Math.sin(ry) * along - Math.cos(ry) * side, y, T.ride.z + Math.cos(ry) * along + Math.sin(ry) * side);
      obj.rotation.set(-Math.cos(Math.PI * u) * 0.95, ry, 0);
      const was = obj.userData.up;
      obj.userData.up = y > 0;
      if (was !== undefined && was !== obj.userData.up) splash(obj.position.x, obj.position.z);
    });
    if (!on) pod.t = undefined;
  }

  // ── 가기 ───────────────────────────────────────────────────────────────
  // from이 null이면 먼바다에서 배를 탄 채로 시작해, 내린 다음 화면을 가렸다가 평소 시작 자리에 선다(두리는 들어간다)
  // o: { kind: 'first' | 'again' | 'back' | 'backAgain' | 'now'(달리지 않고 바로 도착), ask: 약속(대답이 끝나면 풀린다), veil: async (on) => {}, onCue: (이름) => {} }
  async function go(g, from, to, o = {}) {
    g.locked = true; // 화면을 눌러도 넘어가지 않는다. 빨리 가기는 hurry()로만
    const hero = W.hero;
    const kind = o.kind === 'now' ? 'now' : W.reduced ? 'still' : o.kind ?? 'first';
    const way = o.by === 'air' && from && M.buildPlane ? 'air' : wayBetween(from, to);
    W.cancelWalk();
    const course = way === 'air' ? byAir(from, to) : way === 'road' ? byRoad(from, to) : way === 'rail' ? byRail(from, to) : bySea(from, to);
    const plan = from ? PLAN[course.scene] : VOYAGE;
    const veil = async (on) => {
      if (o.veil) await o.veil(on);
    };
    const T = {
      ...plan, ...course, from, to, kind, s: 0, v: 0, t: 0, free: 0, mode: null, asked: !o.ask, rush: false,
      phase: from ? 'on' : 'go', hop: 0, shot: undefined, side: 0, lift: 0, yaw: 0, cues: new Set(), until: 1, seconds: Infinity,
      cue(name) {
        if (T.cues.has(name)) return;
        T.cues.add(name);
        try {
          o.onCue?.(name);
        } catch (error) {
          console.warn('이동 장면 알림에서 문제가 생겼어요.', error);
        }
      },
    };
    // 이야기는 앞이 가려지기 전에 끝낸다
    T.gate = Math.min(T.gate, T.hide - 0.06);
    if (from) T.sight = Math.min(T.sight, T.hide - 0.04);
    T.swim ??= T.sight;
    T.done = new Promise((resolve) => (T.finish = resolve));
    o.ask?.then?.(() => (T.asked = true), () => (T.asked = true));
    soon = T;
    // 떠날 자리: 주인공은 서 있던 곳, 두리는 그 옆
    if (from) {
      const stand = W.isles[from].target(STOP[way]);
      if (mate.island !== from) {
        const [x, z] = beside(from, hero.x, hero.z, stand.look);
        standMate(from, x, z, 0);
      }
      hero.foot = W.heroWorld().clone();
      mate.foot = new THREE.Vector3(CENTER[from][0] + mate.x, W.groundAt(from, mate.x, mate.z), CENTER[from][1] + mate.z);
    }
    const how = kind === 'now' ? 'now' : await ride(T, T[kind], veil);
    if (how !== 'end') await veil(true);
    await arrive(T, how);
    if (!from) {
      if (how === 'end') {
        await new Promise((resolve) => setTimeout(resolve, 900)); // 선착장에 내린 모습을 잠깐 본다
        await veil(true);
      }
      W.placeHero(to);
      mate.island = null;
      rig.snap = true;
      cam.k = 0;
    }
    if (how !== 'end' || !from) await veil(false);
    T.cue('end');
  }
  // 타고 달린다. 돌려주는 값: 'end' 끝까지 감, 'cut' 짧게 보여 주고 끝, 'rush' 빨리 가기
  async function ride(T, short, veil) {
    const { hero } = W;
    const { kind, to } = T;
    const way = T.scene;
    const mid = short || kind === 'still' || !T.from; // 타는 모습 없이 가는 길 가운데에서 시작한다
    if (mid) {
      await veil(true);
      T.phase = 'go';
      T.s = !T.from && kind !== 'still' ? 0 : !short ? T.gate * 0.8 : T.asked ? short[0] : Math.max(0, T.gate - 0.08); // 물어볼 것이 있으면 조금 앞에서 떠난다
      if (short) T.seconds = short[1];
      T.v = kind === 'still' ? 0 : T.pace?.(T.s) ?? paceAt(way, T.s);
      if (T.from) W.ensureNear(to);
    }
    if (!T.from) T.bank = buildBank(to);
    trip = T;
    cam.ride = T.ride;
    cam.way = way;
    cam.left = !!mid;
    cam.k = 0;
    rig.trip = cam;
    hero.onBoat = T.ride;
    hero.person.play?.('idle');
    mate.person.play?.('idle');
    mate.on = true;
    mate.person.group.visible = true;
    mateBlob.visible = false;
    if (mid) {
      T.jump?.(T.s);
      T.place(T.s, 0, 0.016);
      W.refreshNear();
      rig.snap = true;
      film(T, 0.016);
      follow(T);
      await veil(false);
    }
    T.cue('go');
    return T.done; // update()가 끝내 준다
  }
  // 이웃 지역(또는 집)에 내린다
  async function arrive(T, how) {
    const { hero } = W;
    const { from, to } = T;
    T.stop();
    if (T.bank) clearBank(T, 0);
    W.ensureNear(to);
    const [x, z, ry] = T.stand;
    const spot = W.isles[to].nav.nearest(x, z, 30) ?? [x, z];
    const [mx, mz] = beside(to, spot[0], spot[1], [spot[0] + Math.sin(ry) * 2, spot[1] + Math.cos(ry) * 2]);
    if (how === 'end') {
      // 폴짝 내린다
      hero.land = new THREE.Vector3(CENTER[to][0] + spot[0], W.groundAt(to, spot[0], spot[1]), CENTER[to][1] + spot[1]);
      mate.land = new THREE.Vector3(CENTER[to][0] + mx, W.groundAt(to, mx, mz), CENTER[to][1] + mz);
      T.phase = 'off';
      T.hop = 0;
      T.mode = null;
      await new Promise((resolve) => (T.landed = resolve));
    }
    for (const who of [hero, mate]) {
      who.person.sit?.(false);
      who.person.turn?.(0);
    }
    trip = soon = null;
    hero.onBoat = null;
    mate.on = false;
    for (const b of boats) b.obj.visible = true;
    if (how !== 'end') cam.k = 0;
    cam.left = false;
    W.placeHero(to, spot[0], spot[1], ry);
    if (how !== 'end') rig.snap = true;
    standMate(to, mx, mz, ry);
    mate.target = null;
    W.releaseNear(from);
    W.releaseNear(to);
    W.emit('land', { island: to });
  }

  function drive(T, dt) {
    T.t += dt;
    if (T.rush && !T.over && T.phase !== 'off') finish(T, 'rush');
    if (T.phase === 'on') {
      T.hop += dt / (T.hopTime ?? HOP);
      if (T.hop < 1) return;
      T.phase = 'go';
    } else if (T.phase === 'off') {
      T.hop += dt / (T.hopTime ?? HOP);
      if (T.hop >= 1) T.landed?.();
      return;
    }
    if (T.over) {
      // 가림막이 덮이는 동안에도 그대로 달린다
      if (T.how === 'end' || T.kind === 'still') return;
      const step = Math.min((1 - T.s) * T.len, T.v * dt);
      T.s = clamp01(T.s + step / T.len);
      return T.place(T.s, step, dt);
    }
    if (T.kind === 'still') {
      // 움직임 줄이기: 달리는 그림 대신 한 자리에서 이야기만 하고 도착한다
      if (T.asked && T.t > 1.2) finish(T, 'cut');
      return;
    }
    // 빠르기: 대답을 기다리면 3분의 1로, 관문 앞에서는 거의 멈춘다
    let want = (T.pace?.(T.s) ?? paceAt(T.scene, T.s)) * (T.seconds < 99 ? 1.12 : 1);
    if (T.mode === 'ask') want *= 0.34;
    if (!T.asked) want = Math.min(want, Math.max(0, (T.gate - T.s) * T.len * 0.4 + 0.04));
    const rest = (1 - T.s) * T.len;
    want = Math.min(want, Math.sqrt(2 * 1.15 * rest) + 0.12);
    T.v += clamp(want - T.v, -2.6 * dt, 1.25 * dt);
    const step = Math.min(rest, T.v * dt);
    T.s = clamp01(T.s + step / T.len);
    T.place(T.s, step, dt);
    if (T.mode !== 'ask') T.free += dt;
    if (T.s > (T.leave ?? 0.16) && !cam.left) {
      cam.left = true; // 떠나온 곳은 거친 모양으로
      W.refreshNear();
    }
    if (T.s > T.sight && T.asked) T.cue('sight');
    if (T.s > T.hide) {
      if (!T.cues.has('hide')) W.ensureNear(T.to); // 앞이 가려진 사이에 갈 곳을 자세한 모양으로
      T.cue('hide');
    }
    if (T.s > T.open) {
      if (!T.cues.has('open')) birds(T);
      T.cue('open');
    }
    if (T.s > T.near || T.free > T.seconds - 2.4) T.cue('near');
    if (T.s > T.swim && T.asked && T.way === 'sea' && T.kind === 'first' && !T.swam) {
      T.swam = true;
      callDolphins(T);
    }
    if (T.asked && T.free > T.seconds) return finish(T, 'cut');
    if (rest < 0.03) finish(T, 'end');
  }
  function finish(T, how) {
    T.over = true;
    T.how = how;
    T.finish(how);
  }

  return {
    go,
    get active() {
      return trip;
    },
    heroBoat: () => heroBoat,
    parkedTrucks: () => trucks.filter((t) => t !== trip?.ride),
    // 배가 열렸을 때만(다섯째 날 전에는 없다) 트럭과 기차가 타는 곳에 서 있다
    sync(open = shown) {
      shown = open;
      const parked = open ? IDS.filter((id) => W.isles[id]?.layout.truck) : [];
      for (const truck of [...trucks]) if (!parked.includes(truck.home) && trip?.ride !== truck) removeTruck(truck);
      for (const id of parked) if (!trucks.some((t) => t.home === id)) park(makeTruck(id), id);
      if (open && !trip && train?.home !== W.home()) {
        callTrain(W.home());
        if (train) stopTrain(W.home());
      }
      for (const car of train?.cars ?? []) car.obj.visible = open;
      if (!open) setMate(null);
    },
    // 초대받아 선착장으로 걸어갈 때 비행기를 선착장 옆 물에 대 놓는다(이미 거기 있으면 그대로)
    callPlane(id) {
      if (trip || plane?.at === id) return;
      if (callPlane(id)) S.dust(plane.x, 1, plane.z, 10, '#fff6df', 0.34);
    },
    update(dt) {
      if (trip) {
        drive(trip, dt);
      } else if (rig.trip) {
        // 평소 카메라로 돌아온다
        cam.k = Math.max(0, cam.k - dt / 1.6);
        cam.fog = null;
        cam.rush = 0;
        if (cam.k <= 0) rig.trip = null;
      }
      puffTrain(dt);
      posePlane(dt);
      updateDolphins(dt);
      updateMate(dt);
      if (train && !trip) {
        const far = Math.hypot(train.x - W.camera.position.x, train.z - W.camera.position.z) > (train.far ? 40 : 46);
        if (far !== train.far) {
          train.far = far;
          for (const car of train.cars) setDetail(car.obj, far);
        }
      } else if (trip?.ride === train && train?.far) {
        train.far = false;
        for (const car of train.cars) setDetail(car.obj, false);
      }
    },
    look(dt) {
      if (!trip) return;
      heads();
      follow(trip);
      film(trip, dt);
    },
    // 타고 있는 두 사람의 자리(world.mjs의 updateHero가 부른다)
    seat(dt) {
      if (!trip) return false;
      sit(W.hero, 0, dt);
      sit(mate, 1, dt);
      return true;
    },
    // 이야기: 'talk' 말하는 동안(얼굴을 본다) / 'ask' 대답을 기다린다(천천히 간다) / null 창밖을 본다
    hold(mode) {
      if (trip) trip.mode = mode || null;
    },
    hurry() {
      const T = trip ?? soon;
      if (T) T.rush = true;
      return !!T;
    },
    // 두리나 주인공의 몸짓: act('mate', 'talk', 2)
    act(who, name, seconds) {
      const person = who === 'mate' ? mate.person : W.hero.person;
      person.play?.(name, seconds ? { duration: seconds } : {});
    },
    setMate,
    reskin() {
      for (const truck of trucks) (applySkin(truck.obj, (trip?.ride === truck ? W.skins.person : W.skins)[W.mode()]), cast(truck.obj));
      for (const car of train?.cars ?? []) (skin(car.obj), cast(car.obj));
      for (const obj of pod ?? []) (skin(obj), cast(obj));
      if (plane) (applySkin(plane.obj, (trip?.ride === plane ? W.skins.person : W.skins)[W.mode()]), cast(plane.obj));
      W.dress(mate.person.group);
    },
    // 시험용: 멈춰 세운 길에서 새 떼를 날린다
    birds: () => trip && birds(trip),
    // 시험용: 비행기가 지금 서 있는 지역(한 번도 안 탔으면 null)
    planeAt: () => plane?.at ?? null,
    // 시험용: 길의 한 자리에 멈춰 세운다(mode: 'talk'면 이야기 장면, by: 'air'면 하늘길)
    peek(from, to, s, mode = null, by = null) {
      const way = by === 'air' ? 'air' : wayBetween(from, to);
      const course = trip && trip.from === from && trip.to === to && trip.way === way ? trip : null;
      if (!course) {
        const made = way === 'air' ? byAir(from, to) : way === 'road' ? byRoad(from, to) : way === 'rail' ? byRail(from, to) : bySea(from, to);
        trip = { ...PLAN[made.scene], ...made, from, to, kind: 'first', v: 0, t: 3, free: 0, asked: true, phase: 'go', hop: 1, side: 0, lift: 0, yaw: 0, cues: new Set(['sight', 'near', 'open', 'hide']), seconds: Infinity, cue() {}, over: true };
      }
      Object.assign(trip, { s, mode, shot: undefined, over: true });
      cam.ride = trip.ride;
      cam.way = trip.scene;
      cam.left = s > 0.16;
      rig.trip = cam;
      W.hero.onBoat = trip.ride;
      mate.on = true;
      mate.person.group.visible = true;
      trip.jump?.(s);
      trip.place(s, 0, 0.016);
      if (s > trip.hide) W.ensureNear(to);
      W.refreshNear();
      rig.snap = true;
      return { len: Math.round(trip.len * 10) / 10, hide: trip.hide, open: trip.open, skip: trip.skip, near: trip.near };
    },
    dispose() {
      mateBlob.geometry.dispose();
      mateBlob.material.dispose();
    },
  };
}
