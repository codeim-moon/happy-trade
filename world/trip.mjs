// 이웃 지역에 가는 길: 트럭은 산길을 넘고, 기차는 바다 위 철길을 달리고, 배는 뱃길을 간다.
// 순간 이동이 아니라 진짜 세계를 그대로 달린다. 처음 가는 길은 길게(40초 안팎), 다시 갈 때는 12초쯤, 돌아올 때는 더 짧게.
// 가는 길에 무엇을 살지 묻는 이야기는 화면 쪽(ui/ride.mjs)이 맡는다. 여기서는 어디쯤 왔는지 알려 주고(onCue),
// 대답을 기다리는 동안 천천히 간다(hold). 길동무 두리도 여기서 태우고 내린다.
import * as THREE from 'three';
import { IDS, CENTER, LAND_LINK, RAIL_LINK, RAIL, MASSIF, ROCKS, heightAt, linkHeight, massifHeight, mooring, seaRoute, roadRoute, railZ, railY } from './geo.mjs';
import { applySkin, shadows, lodify, setDetail } from './isle.mjs';

const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (t) => clamp(t, 0, 1);
const mix = (a, b, k) => a + (b - a) * k;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const both = (list, a, b) => list.includes(a) && list.includes(b);
export const wayBetween = (a, b) => (both(LAND_LINK, a, b) ? 'road' : both(RAIL_LINK, a, b) ? 'rail' : 'sea');
export const STOP = { road: 'truck', rail: 'station', sea: 'dock' }; // 타는 곳의 대상 이름

// ── 길마다의 짜임. 숫자는 간 거리의 비율(0 떠남 → 1 닿음) ───────────────────────
// gate: 대답을 기다리는 동안 넘지 않는 곳 / sight: 창밖에 볼 것이 있다 / hide: 앞이 가려진다 / open: 확 트인다 / near: 다 왔다
// again, back, backAgain: 짧게 보여 줄 때 [처음 자리, 걸리는 초]
const PLAN = {
  road: { gate: 0.4, sight: 0.42, hide: 0.46, open: 0.53, near: 0.87, again: [0.43, 11], back: [0.46, 8], backAgain: [0.54, 4.5] },
  rail: { gate: 0.4, sight: 0.41, hide: 0.47, open: 0.7, near: 0.86, again: [0.43, 11], back: [0.49, 9], backAgain: [0.63, 4.5] },
  sea: { gate: 0.5, sight: 0.52, hide: 0.62, open: 0.75, near: 0.9, again: [0.55, 11], back: [0.6, 8], backAgain: [0.72, 4.5] },
};
// 빠르기(1초에 몇 m): 오르막은 힘겹게, 마루에서는 둘러보며 천천히, 내리막은 시원하게. 배는 안개 속에서 조심조심
const PACE = {
  road: [[0, 3], [0.1, 3], [0.14, 2.6], [0.48, 2.6], [0.55, 1.8], [0.6, 2.5], [0.7, 4.4], [1, 4.4]],
  rail: [[0, 2.9], [0.4, 3.2], [1, 3.3]],
  sea: [[0, 3.8], [0.58, 3.8], [0.66, 3], [0.75, 3], [0.83, 4.8], [1, 4.8]],
};
const paceAt = (way, s) => {
  const p = PACE[way];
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
};
// 이야기할 때는 얼굴이 보이게 가까이에서. 트럭 짐칸에서는 둘이 뒤를 보고 걸터앉고(운전칸이 얼굴을 가리지 않게), 기차와 배에서는 마주 본다
const TALK = {
  road: [0.4, 4.3, 0.75, 0.02, 0, 40],
  rail: [1.62, 4.9, 0.9, 0.05, 0, 40],
  sea: [1.62, 5.6, 1.1, 0.12, 0, 42],
};
const SUN = [0.68, -0.73]; // 해가 있는 쪽(위에서 본 x, z). 되도록 얼굴에 볕이 드는 쪽에서 본다
const HOP = 0.55; // 폴짝 올라타고 내리는 초
const LAP = 0.06; // 앉았을 때 엉덩이가 의자 윗면에서 뜬 높이

const groundAt = (x, z, rocks = true) => {
  let h = -9;
  for (const id of IDS) h = Math.max(h, heightAt(id, x - CENTER[id][0], z - CENTER[id][1]));
  h = Math.max(h, linkHeight(x, z), massifHeight(x - CENTER[MASSIF.on][0], z - CENTER[MASSIF.on][1]));
  for (const o of rocks ? ROCKS : []) {
    const d = Math.hypot(x - o.x, z - o.z) / o.r;
    if (d < 1.05) h = Math.max(h, o.r * (o.id === 'light' ? 0.5 : 0.95) * Math.sqrt(Math.max(0, 1.1 - d * d)));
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
  const skin = (obj) => applySkin(obj, W.skins.person[W.mode()]);
  // 가벼운 화면은 그림자를 가끔만 다시 그리므로, 움직이는 것은 그림자를 드리우지 않는다
  const cast = (obj) => shadows(obj, W.mode() === 'high', false);

  // ── 트럭: 지평들(A) ↔ 대관골(C) ──────────────────────────────────────────
  // 타는 곳에 그 지역의 트럭이 산길을 보고 서 있고, 찾아온 트럭은 산길 들머리에 선다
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
    const home = LAND_LINK.includes(W.home()) ? W.home() : from;
    const truck = trucks.find((t) => t.home === home) ?? makeTruck(home);
    if (truck.at !== from) park(truck, from);
    if (from === truck.home) {
      W.isles[from].parkTruck?.(false);
      W.navChanged?.();
    }
    const stop = W.isles[to].layout.truck;
    const z1 = CENTER[to][1] + (to === truck.home ? stop : stop.visit).z;
    const curve = curveOf(roadRoute(truck.z, z1));
    const len = curve.getLength();
    const way = z1 < truck.z ? Math.PI : 0;
    return {
      way: 'road', ride: truck, len,
      head: () => way,
      place(s, step, dt) {
        const p = curve.getPointAt(clamp01(s));
        const q = curve.getTangentAt(Math.min(0.999, s + 0.001));
        truck.x = p.x;
        truck.z = p.z;
        truck.ry = Math.atan2(q.x, q.z);
        truck.roll += step / (truck.obj.userData.wheelRadius ?? 0.36);
        poseTruck(truck, step > 0 && !W.reduced ? Math.sin(truck.roll * 0.9) * 0.012 : 0);
        // 흙길에 이는 먼지(고화질에서만). 이야기할 때는 카메라가 바로 뒤에 있어 앞을 가리므로 쉰다
        truck.puff += step;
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

  // ── 기차: 지평들(A) ↔ 목솜섬(B). 기관차·구경 객차·짐칸 세 칸 ──────────────────
  // x는 객차 가운데의 세계 x, dir은 기관차가 있는 쪽(+1이면 목솜섬 쪽)
  let train = null;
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
    return { obj: cars[1].obj, loco: cars[0].obj, cars, home, x: 0, z: 0, ry: 0, dir: home === 'A' ? 1 : -1, at: null, roll: 0, puff: 0, far: false };
  }
  function poseTrain(bob = 0) {
    const { dir } = train;
    const lean = railZ(train.x + 0.5) - railZ(train.x - 0.5);
    train.z = railZ(train.x);
    for (const { obj, off } of train.cars) {
      const x = train.x + (dir * off) / Math.hypot(1, lean);
      const dz = railZ(x + 0.5) - railZ(x - 0.5);
      const dy = railY(x + 0.5) - railY(x - 0.5);
      obj.position.set(x, railY(x) + bob * (off ? 0.6 : 1), railZ(x));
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
    train ??= makeTrain(RAIL_LINK.includes(W.home()) ? W.home() : RAIL_LINK[0]);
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
      ds.push(ds[i - 1] + Math.hypot(x - xs[i - 1], railZ(x) - railZ(xs[i - 1])));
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
    const rock = ROCKS.find((o) => o.id === 'tunnel');
    const sOf = (x) => ds[clamp(Math.round(((x - x0) / (x1 - x0)) * n), 0, n)] / len;
    return {
      way: 'rail', ride: train, len,
      hide: sOf(rock.x - go * (rock.r + 1.2)),
      open: sOf(rock.x + go * (rock.r + 11)), // 뒤따르는 카메라까지 굴을 빠져나온 다음
      mouth: rock.x + go * (rock.r + 0.4), // 굴에서 나오는 쪽 입구. 기차가 나올 때까지 카메라가 여기를 보고 기다린다
      go,
      head: (s) => {
        const x = xAt(s);
        return Math.atan2(go, go * (railZ(x + 0.5) - railZ(x - 0.5)));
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
      if (!own) S.moor(heroBoat, from, from === heroBoat.home ? 0 : 1);
    }
    const boat = heroBoat;
    skin(boat.obj); // 타고 가는 동안에는 배를 비우지 않는다
    if (boat.at !== from) S.moor(boat, from, from === boat.home ? 0 : 1);
    const slot = to === boat.home ? 0 : 1;
    const route = seaRoute(from, to);
    const m = mooring(to, slot);
    route[0] = [boat.x, boat.z];
    route[route.length - 1] = [CENTER[to][0] + m.x, CENTER[to][1] + m.z];
    const curve = curveOf(route);
    const len = curve.getLength();
    const { dir } = W.isles[to].layout.dock;
    return {
      way: 'sea', ride: boat, len,
      head: (s) => {
        const a = curve.getPointAt(clamp01(s - 0.05));
        const b = curve.getPointAt(clamp01(s + 0.05));
        return Math.atan2(b.x - a.x, b.z - a.z);
      },
      place(s, step, dt) {
        S.along(boat, curve, s, Math.max(0.001, dt));
      },
      jump(s) {
        const q = curve.getTangentAt(Math.min(0.999, s + 0.001));
        boat.ry = Math.atan2(q.x, q.z);
      },
      stop() {
        S.moor(boat, to, slot, true);
        applySkin(boat.obj, W.skins[W.mode()]); // 내린 뒤에는 돛이 주인공을 가리면 그 자리를 비운다
      },
      stand: [...W.isles[to].target('dock').stand, Math.atan2(-dir[0], -dir[1])],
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
      const y = mix(v2.y, v1.y, e) + Math.sin(Math.PI * clamp01(k)) * 0.55;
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
    if (!T.mode) return T.ride.ry;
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
  const cam = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 50, k: 0, fog: null, near: 0, hole: true, way: null, left: false, sx: 0, sz: 0, ride: null };
  const focus = new THREE.Vector3();
  const limit = (T, v) => (typeof v === 'string' ? T[v] : v);
  function shotAt(T) {
    if (T.mode) return { key: 'talk', a: TALK[T.way], b: TALK[T.way], k: 0, talk: true };
    let from = 0;
    for (const [i, [to, a, b]] of SHOTS[T.way].entries()) {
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
    if (inTunnel(T) && (T.mouth - focus.x) * T.go > 0) focus.set(T.mouth, railY(T.mouth) + 0.9, railZ(T.mouth));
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
        const score = lit - clearance(v1, v2) * 0.8 + (side === T.side ? 0.35 : 0);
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
    const mist = T.way === 'sea' && T.kind === 'first' && T.s > T.hide && T.s < T.open; // 처음 갈 때만 안개가 낀다. 돌아올 때는 우리 지역이 보인다
    const wide = T.s >= T.open && T.s < T.near;
    cam.fog = mist ? 0.05 : wide ? 0.003 : null;
    // 같은 뱃길을 오가는 다른 배가 바짝 붙으면 잠깐 감춘다(처음 장면이 바뀐 뒤부터)
    if (T.way === 'sea' && T.moved) for (const b of boats) if (b.kind === 'roam' && Math.hypot(b.x - ride.x, b.z - ride.z) < 24) b.obj.visible = false;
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
  // o: { kind: 'first' | 'again' | 'back' | 'backAgain' | 'now'(달리지 않고 바로 도착), ask: 약속(대답이 끝나면 풀린다), veil: async (on) => {}, onCue: (이름) => {} }
  async function go(g, from, to, o = {}) {
    g.locked = true; // 화면을 눌러도 넘어가지 않는다. 빨리 가기는 hurry()로만
    const hero = W.hero;
    const kind = o.kind === 'now' ? 'now' : W.reduced ? 'still' : o.kind ?? 'first';
    const way = wayBetween(from, to);
    W.cancelWalk();
    const course = way === 'road' ? byRoad(from, to) : way === 'rail' ? byRail(from, to) : bySea(from, to);
    const plan = PLAN[way];
    const veil = async (on) => {
      if (o.veil) await o.veil(on);
    };
    const T = {
      ...plan, ...course, from, to, kind, s: 0, v: 0, t: 0, free: 0, mode: null, asked: !o.ask, rush: false,
      phase: 'on', hop: 0, shot: undefined, side: 0, lift: 0, yaw: 0, cues: new Set(), until: 1, seconds: Infinity,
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
    T.sight = Math.min(T.sight, T.hide - 0.04);
    T.done = new Promise((resolve) => (T.finish = resolve));
    o.ask?.then?.(() => (T.asked = true), () => (T.asked = true));
    soon = T;
    // 떠날 자리: 주인공은 서 있던 곳, 두리는 그 옆
    const stand = W.isles[from].target(STOP[way]);
    if (mate.island !== from) {
      const [x, z] = beside(from, hero.x, hero.z, stand.look);
      standMate(from, x, z, 0);
    }
    hero.foot = W.heroWorld().clone();
    mate.foot = new THREE.Vector3(CENTER[from][0] + mate.x, W.groundAt(from, mate.x, mate.z), CENTER[from][1] + mate.z);
    const how = kind === 'now' ? 'now' : await ride(T, plan[kind], veil);
    if (how !== 'end') await veil(true);
    await arrive(T, how);
    if (how !== 'end') await veil(false);
    T.cue('end');
  }
  // 타고 달린다. 돌려주는 값: 'end' 끝까지 감, 'cut' 짧게 보여 주고 끝, 'rush' 빨리 가기
  async function ride(T, short, veil) {
    const { hero } = W;
    const { way, kind, to } = T;
    if (short || kind === 'still') {
      await veil(true);
      T.phase = 'go';
      T.s = !short ? T.gate * 0.8 : T.asked ? short[0] : T.gate - 0.08; // 물어볼 것이 있으면 조금 앞에서 떠난다
      if (short) T.seconds = short[1];
      T.v = short ? paceAt(way, T.s) : 0;
      W.ensureNear(to);
    }
    trip = T;
    cam.ride = T.ride;
    cam.way = way;
    cam.left = T.s > 0;
    cam.k = 0;
    rig.trip = cam;
    hero.onBoat = T.ride;
    hero.person.play?.('idle');
    mate.person.play?.('idle');
    mate.on = true;
    mate.person.group.visible = true;
    mateBlob.visible = false;
    if (T.s > 0) {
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
      T.hop += dt / HOP;
      if (T.hop < 1) return;
      T.phase = 'go';
    } else if (T.phase === 'off') {
      T.hop += dt / HOP;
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
    let want = paceAt(T.way, T.s) * (T.seconds < 99 ? 1.12 : 1);
    if (T.mode === 'ask') want *= 0.34;
    if (!T.asked) want = Math.min(want, Math.max(0, (T.gate - T.s) * T.len * 0.4 + 0.04));
    const rest = (1 - T.s) * T.len;
    want = Math.min(want, Math.sqrt(2 * 1.15 * rest) + 0.12);
    T.v += clamp(want - T.v, -2.6 * dt, 1.25 * dt);
    const step = Math.min(rest, T.v * dt);
    T.s = clamp01(T.s + step / T.len);
    T.place(T.s, step, dt);
    if (T.mode !== 'ask') T.free += dt;
    if (T.s > 0.16 && !cam.left) {
      cam.left = true; // 떠나온 곳은 거친 모양으로
      W.refreshNear();
    }
    if (T.s > T.sight && T.asked) T.cue('sight');
    if (T.s > T.hide) {
      if (!T.cues.has('hide')) W.ensureNear(T.to); // 앞이 가려진 사이에 갈 곳을 자세한 모양으로
      T.cue('hide');
    }
    if (T.s > T.open) T.cue('open');
    if (T.s > T.near || T.free > T.seconds - 2.4) T.cue('near');
    if (T.cues.has('sight') && T.way === 'sea' && T.kind === 'first' && !T.swam) {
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
    // 배가 열렸을 때만(다섯째 날 전에는 없다) 트럭과 기차가 타는 곳에 서 있다
    sync(open) {
      const parked = open ? LAND_LINK.filter((id) => W.isles[id]?.layout.truck) : [];
      for (const truck of [...trucks]) if (!parked.includes(truck.home) && trip?.ride !== truck) removeTruck(truck);
      for (const id of parked) if (!trucks.some((t) => t.home === id)) park(makeTruck(id), id);
      if (open && !train) {
        train = makeTrain(RAIL_LINK.includes(W.home()) ? W.home() : RAIL_LINK[0]);
        if (train) stopTrain(train.home);
      }
      for (const car of train?.cars ?? []) car.obj.visible = open;
      if (!open) setMate(null);
    },
    update(dt) {
      if (trip) {
        drive(trip, dt);
      } else if (rig.trip) {
        // 평소 카메라로 돌아온다
        cam.k = Math.max(0, cam.k - dt / 1.6);
        cam.fog = null;
        if (cam.k <= 0) rig.trip = null;
      }
      puffTrain(dt);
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
      for (const truck of trucks) (skin(truck.obj), cast(truck.obj));
      for (const car of train?.cars ?? []) (skin(car.obj), cast(car.obj));
      for (const obj of pod ?? []) (skin(obj), cast(obj));
      W.dress(mate.person.group);
    },
    // 시험용: 길의 한 자리에 멈춰 세운다(mode: 'talk'면 이야기 장면)
    peek(from, to, s, mode = null) {
      const way = wayBetween(from, to);
      const course = trip && trip.from === from && trip.to === to ? trip : null;
      if (!course) {
        const made = way === 'road' ? byRoad(from, to) : way === 'rail' ? byRail(from, to) : bySea(from, to);
        trip = { ...PLAN[way], ...made, from, to, kind: 'first', v: 0, t: 3, free: 0, asked: true, phase: 'go', hop: 1, side: 0, lift: 0, yaw: 0, cues: new Set(['sight', 'near', 'open', 'hide']), seconds: Infinity, cue() {}, over: true };
      }
      Object.assign(trip, { s, mode, shot: undefined, over: true });
      cam.ride = trip.ride;
      cam.way = way;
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
      return { len: Math.round(trip.len * 10) / 10, hide: trip.hide, open: trip.open };
    },
    dispose() {
      mateBlob.geometry.dispose();
      mateBlob.material.dispose();
    },
  };
}
