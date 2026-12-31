// 모델 공방(models/index.mjs)을 불러온다. 못 불러오거나 함수가 고장 나 있으면 간단한 자리 표시로 대신한다(게임이 멈추지 않게).
import { THREE, PAL, rbox, ball, drum, capsule, cone, at, paint, build } from './kit.mjs';
import { RAIL, RAIL_ENDS, ROCKS, BRIDGE, bridgeX, bridgeY, railZ as zOf, railY as yOf } from './geo.mjs';

const hut = (w, h, d, wall, roof) => {
  const g = build({
    solid: [paint(at(rbox(w, h, d, 0.2), 0, h / 2, 0), wall), paint(at(rbox(w + 0.6, 0.9, d + 0.6, 0.3), 0, h + 0.45, 0), roof)],
    glow: [paint(at(rbox(0.9, 0.9, 0.1, 0.04), w * 0.25, h * 0.55, d / 2 + 0.02), PAL.glow, { shade: 0 })],
  });
  g.userData = { anchor: h + 1.4, smoke: [new THREE.Vector3(w * 0.25, h + 1, 0)], size: [w, d] };
  return g;
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const block = (w, h, d, x, y, z, color, turn) => paint(at(new THREE.BoxGeometry(w, h, d), x, y, z, turn), color);
// 기차 한 칸: 몸통(solid)에 바퀴 축을 단다. zs: 축 자리
const railCar = (solid, r, zs, data) => {
  const g = build({ solid });
  const wheels = zs.map((z) => {
    const w = build({ solid: [1, -1].map((s) => paint(at(drum(r, r, 0.14, { seg: 10 }), s * RAIL.gauge * 0.5, 0, 0, { rz: Math.PI / 2 }), PAL.brick[0])) });
    w.position.set(0, r, z);
    g.add(w);
    return w;
  });
  g.userData = { ...data, wheels, wheelRadius: r };
  return g;
};
const rockAt = (id) => ROCKS.find((o) => o.id === id);
// 바위섬: 제자리(ROCKS)에 놓인 채로 돌려준다
const isletOf = (id, solid, glow, data) => {
  const o = rockAt(id);
  const g = build({ solid, glow });
  g.position.set(o.x, 0, o.z);
  g.userData = { size: [o.r * 2, o.r * 2], ...data };
  return g;
};

const STAND = {
  createPerson({ type = 'boy', island = 'A' } = {}) {
    const small = ['boy', 'girl'].includes(type) || type.startsWith('hero');
    const height = small ? 1.6 : 1.95;
    const group = build({
      solid: [paint(at(capsule(height * 0.17, height * 0.3), 0, height * 0.36, 0), type.startsWith('hero') ? PAL.cloth.yellow : (PAL.island[island] ?? PAL.cloth.sky)), paint(at(ball(height * 0.23, 2), 0, height * 0.77, 0), PAL.skin[0])],
    });
    group.userData.anchor = height + 0.3;
    return { group, height, update() {}, face(angle) { group.rotation.y = angle; }, play() {}, setHold() {} };
  },
  buildHouse: ({ island = 'A' } = {}) => hut(7, 3.6, 6, PAL.plaster[0], PAL.roof[island]?.[0] ?? PAL.roof.A[0]),
  buildWorkshop: (island = 'A') => hut(6, 3.2, 5, PAL.plaster[1], PAL.roof[island]?.[1] ?? PAL.roof.A[1]),
  buildFactory: () => hut(7, 4, 6, PAL.brick[0], PAL.stone[1]),
  buildLab: () => hut(6, 3.6, 6, PAL.plaster[2], PAL.metal[0]),
  buildDock({ broken = false } = {}) {
    const posts = [];
    for (const z of [-2.6, 0, 2.6]) for (const x of [-1.4, 1.4]) posts.push(paint(at(drum(0.14, 0.16, 2.2, { seg: 8 }), x, -0.2, z), PAL.wood[3]));
    const g = build({ solid: [paint(at(rbox(3.2, 0.2, 6.4, 0.06), 0, 0.55, 0, { rz: broken ? 0.14 : 0 }), PAL.wood[0]), ...posts] });
    g.userData = { deckY: 0.65, size: [3.2, 6.4], anchor: 2 };
    return g;
  },
  buildBoat() {
    const g = build({
      solid: [paint(at(rbox(1.9, 0.7, 4.2, 0.3), 0, 0.3, 0), PAL.wood[1]), paint(at(drum(0.07, 0.09, 3.2), 0, 2.1, 0.3), PAL.wood[3]), paint(at(rbox(0.06, 2.0, 1.6, 0.02), 0, 2.4, -0.6), PAL.cloth.white)],
    });
    g.userData = { seats: [new THREE.Vector3(0, 0.45, -0.9), new THREE.Vector3(0, 0.45, 0.9)], cargoSpot: new THREE.Vector3(0, 0.45, 0), anchor: 3.9 };
    return g;
  },
  // 산길을 넘는 트럭과 타는 곳 팻말(자리 표시)
  buildTruck() {
    const wheels = [];
    const g = build({ solid: [paint(at(rbox(1.6, 1.3, 1.3, 0.25), 0, 1.25, 1.0), PAL.plaster[0]), paint(at(rbox(1.7, 0.6, 2.0, 0.08), 0, 0.9, -0.7), PAL.wood[0])] });
    for (const [x, z] of [[0.72, 1.0], [-0.72, 1.0], [0.72, -1.0], [-0.72, -1.0]]) {
      const w = build({ solid: [paint(at(drum(0.36, 0.36, 0.26, { seg: 10 }), 0, 0, 0, { rz: Math.PI / 2 }), PAL.wood[3])] });
      w.position.set(x, 0.36, z);
      g.add(w);
      wheels.push(w);
    }
    g.userData = { anchor: 2.5, size: [1.7, 3.4], name: 'truck', wheels, wheelRadius: 0.36, seats: [new THREE.Vector3(0, 0.68, -1.12)], seat: new THREE.Vector3(0, 0.68, -1.12), bed: new THREE.Vector3(0, 0.68, -0.2), lights: [] };
    return g;
  },
  // 초대받아 갈 때 타는 물 위 비행기(자리 표시): 몸통, 날개, 물에 닿는 발 둘
  buildPlane() {
    const g = build({ solid: [paint(at(rbox(1.4, 1.0, 4.4, 0.4), 0, 1.25, 0), PAL.plaster[0]), paint(at(rbox(6.2, 0.16, 1.2, 0.06), 0, 1.1, 0.45), PAL.plaster[0]), ...[1.18, -1.18].map((x) => paint(at(rbox(0.5, 0.4, 3.6, 0.18), x, 0.08, 0), PAL.wood[0]))] });
    const prop = build({ solid: [paint(at(rbox(0.2, 1.7, 0.04, 0.01), 0, 0, 0), PAL.wood[3])] });
    prop.position.set(0, 1.25, 2.25);
    g.add(prop);
    g.userData = { anchor: 3.1, size: [6.4, 4.7], name: 'plane', prop, seats: [new THREE.Vector3(-0.42, 1.75, 0.1), new THREE.Vector3(0.42, 1.75, 0.1)] };
    return g;
  },
  buildWishSign: () => STAND.buildTruckSign(),
  buildTown(kind) {
    const g = hut(4.6, 2.6, 3.4, PAL.plaster[0], PAL.roof.A[0]);
    g.userData = { anchor: 5, size: [5.6, 5], name: kind, town: kind };
    return g;
  },
  buildTruckSign() {
    const g = build({ solid: [paint(at(drum(0.08, 0.1, 2.7, { seg: 8 }), 0, 1.35, 0), PAL.wood[1]), paint(at(rbox(1.4, 1.0, 0.12, 0.05), 0, 3.05, 0), PAL.plaster[2])] });
    g.userData = { anchor: 3.75, size: [1.4, 0.4], name: 'truck-sign' };
    return g;
  },
  // 기차 세 칸과 역, 승강장, 팻말(자리 표시)
  buildLoco: () => railCar([paint(at(rbox(1.6, 1.5, 1.5, 0.2), 0, 1.5, -0.8), PAL.cloth.mint), paint(at(drum(0.55, 0.55, 1.6, { seg: 12 }), 0, 1.3, 0.7, { rx: Math.PI / 2 }), PAL.cloth.navy), paint(at(drum(0.2, 0.16, 0.7, { seg: 8 }), 0, 2.1, 1.04), PAL.stone[3])], 0.34, [0.78, 0, -0.78], { anchor: 3, size: [1.7, 3.2], name: 'loco', smoke: V(0, 2.47, 1.04), lights: [V(0, 2, 1.31), V(0, 1.6, -1.42)] }),
  buildCoach: () => railCar([block(1.66, 0.12, 3.1, 0, 0.62, 0, PAL.wood[0]), block(0.56, 0.38, 2.5, 0, 0.87, 0, PAL.wood[2]), ...[1, -1].map((s) => block(0.08, 0.5, 3.1, s * 0.8, 0.93, 0, PAL.cloth.mint))], 0.28, [1.02, -1.02], { anchor: 3.3, size: [1.7, 3.4], name: 'coach', floor: 0.68, seats: [V(0, 1.06, 0.62), V(0, 1.06, -0.62)] }),
  buildCargoCar: ({ cargo = 'crate' } = {}) => railCar([block(1.64, 0.5, 2.1, 0, 0.8, 0, PAL.wood[1]), block(1.2, 0.6, 1.5, 0, 1.2, 0, PAL.wood[2])], 0.28, [0.62, -0.62], { anchor: 2.3, size: [1.7, 2.4], name: 'cargo-car', cargo, bed: V(0, 0.68, 0) }),
  buildStation({ island = 'A' } = {}) {
    const g = hut(3.6, 2.1, 1.8, PAL.plaster[0], PAL.roof[island]?.[0] ?? PAL.roof.A[0]);
    g.userData = { anchor: 3.9, size: [4.6, 2.8], name: 'station', island, door: V(0, 0, 1.6), lights: [] };
    return g;
  },
  buildPlatform() {
    const g = build({ solid: [block(6.2, 0.28, 1.6, 0, -0.06, 0, PAL.stone[2])] });
    g.userData = { anchor: 2.9, size: [6.2, 1.6], name: 'platform', lights: [] };
    return g;
  },
  buildTrainSign() {
    const g = STAND.buildTruckSign();
    g.userData.name = 'train-sign';
    return g;
  },
  // 바다 위 철길(세계 좌표): 널 바닥과 레일 두 줄
  buildTrack({ line = 0 } = {}) {
    const [railZ, railY] = [(x) => zOf(x, line), (x) => yOf(x, line)];
    const solid = [];
    const n = 32, step = (RAIL_ENDS[1] - RAIL_ENDS[0]) / n;
    for (let i = 0; i < n; i++) {
      const x0 = RAIL_ENDS[0] + step * i, x1 = x0 + step, x = (x0 + x1) / 2;
      const dz = railZ(x1) - railZ(x0), dy = railY(x1) - railY(x0);
      const put = (w, h, off, y, color) => solid.push(at(block(Math.hypot(step, dz) + 0.05, h, w, 0, y, off, color), x, (railY(x0) + railY(x1)) / 2, (railZ(x0) + railZ(x1)) / 2, { ry: -Math.atan2(dz, step), rz: Math.atan2(dy, step) }));
      put(1.9, 0.16, 0, -0.2, PAL.wood[i % 2]);
      for (const s of [1, -1]) put(0.09, 0.12, (s * RAIL.gauge) / 2, -0.06, PAL.metal[1]);
      if (Math.abs(x) < 42) solid.push(block(0.4, 3, 1.6, x0, railY(x0) - 1.8, railZ(x0), PAL.stone[3]));
    }
    const group = build({ solid });
    group.userData = { name: 'rail-track', anchor: 4, broken: null };
    return {
      group,
      setBroken(id = null) {
        const changed = group.userData.broken !== id;
        group.userData.broken = id;
        return changed;
      },
      dispose: () => group.removeFromParent(),
    };
  },
  // 바다 위 다리(세계 좌표): 널 바닥만
  buildBridge() {
    const solid = [];
    for (let z = BRIDGE.from; z > BRIDGE.to; z -= 1) solid.push(block(3.4, 0.3, 1.02, bridgeX(z - 0.5), bridgeY(z - 0.5) - 0.15, z - 0.5, PAL.wood[2]));
    const group = build({ solid });
    group.userData = { name: 'sea-bridge', anchor: 4, broken: null };
    return { group, setBroken: () => false, dispose: () => group.removeFromParent() };
  },
  // 바다 볼거리(자리 표시). 바위굴은 철길 양옆에 바위만 세워 기차가 막히지 않게 한다
  buildTunnelRock({ id = 'tunnel' } = {}) {
    const o = rockAt(id);
    const mid = zOf(o.x, o.line) - o.z;
    return isletOf(id, [paint(at(ball(2.2, 1), 0, 1.2, mid - 5, { s: [2.2, 1.6, 1] }), PAL.stone[1]), paint(at(ball(2.6, 1), 0, 1.2, mid + 5, { s: [2.1, 1.7, 1] }), PAL.stone[0])], [], { name: 'tunnel-rock', anchor: 6 });
  },
  buildLighthouse: () => isletOf('light', [paint(at(ball(4.4, 2), 0, 0, 0, { s: [1, 0.36, 1] }), PAL.stone[0]), paint(at(drum(0.9, 1.3, 5.6), 0, 4.2, 0), PAL.cloth.white), paint(at(cone(0.95, 0.9), 0, 8.9, 0), PAL.cloth.red)], [paint(at(drum(0.6, 0.6, 1.2), 0, 7.7, 0), PAL.glow, { shade: 0 })], { name: 'lighthouse', anchor: 9.9, lamp: V(0, 8.05, 0) }),
  buildGullRock: () => isletOf('gull', [paint(at(ball(2.6, 1), 0, 0, 0, { s: [1, 0.36, 1] }), PAL.stone[2])], [], { name: 'gull-rock', anchor: 2.2 }),
  buildDolphin() {
    const g = build({ solid: [paint(at(capsule(0.19, 1.1, 8), 0, 0, 0, { rx: Math.PI / 2 }), PAL.metal[0]), paint(at(cone(0.12, 0.3, 4), 0, 0.26, -0.05), PAL.metal[0])] });
    g.userData = { name: 'dolphin', anchor: 0.7, size: [0.7, 1.6] };
    return g;
  },
  buildFlock: () => new THREE.Group(), // 양 떼는 못 만들면 비워 둔다
  buildProp(name) {
    const tall = { tent: [2.6, 1.9, 2.6], windmill: [2.2, 5, 2.2], scarecrow: [0.5, 2, 0.5], lamp: [0.25, 2.4, 0.25], laundry: [3.2, 1.8, 0.3], board: [1.8, 1.7, 0.3], campfire: [0.9, 0.4, 0.9] }[name] ?? [0.9, 0.8, 0.9];
    const g = build({ solid: [paint(at(name === 'tent' ? cone(tall[0] * 0.7, tall[1], 4) : rbox(...tall, 0.1), 0, tall[1] / 2, 0), name === 'tent' ? PAL.cloth.white : PAL.wood[2])] });
    g.userData = { anchor: tall[1] + 0.5, name };
    return g;
  },
  buildItem(name) {
    const g = build({ solid: [paint(at(rbox(0.5, 0.36, 0.4, 0.08), 0, 0.18, 0), PAL.cloth.yellow)] });
    g.userData = { name };
    return g;
  },
  buildEffect(name) {
    const color = { heart: PAL.cloth.yellow, coin: PAL.cloth.yellow, star: PAL.cloth.yellow, box: PAL.wood[2], cloud: PAL.metal[2] }[name] ?? PAL.cloth.white;
    const g = build({ solid: [paint(at(name === 'box' ? rbox(0.9, 0.7, 0.9, 0.1) : name === 'coin' ? drum(0.22, 0.22, 0.07) : ball(0.3, 2), 0, 0, 0, name === 'coin' ? { rx: Math.PI / 2 } : {}), color)] });
    g.userData = { name, billboard: name !== 'box' };
    return g;
  },
};

export async function loadModels() {
  let real = {};
  try {
    real = await import('./models/index.mjs');
  } catch (error) {
    console.warn('모델 공방을 불러오지 못해 자리 표시로 그려요.', error);
  }
  const warned = new Set();
  const safe = (name) => (...args) => {
    try {
      const made = real[name]?.(...args);
      if (made) return made;
    } catch (error) {
      if (!warned.has(name)) console.warn(`모델 ${name}을(를) 만들지 못해 자리 표시로 그려요.`, error);
      warned.add(name);
    }
    return STAND[name](...args);
  };
  const out = Object.fromEntries(Object.keys(STAND).map((name) => [name, safe(name)]));
  out.JOB_NAMES = real.JOB_NAMES ?? []; // 사람 섬인지 가리는 이름 목록(공장 대신 배움터를 세운다)
  out.real = Object.keys(real).length > 0;
  return out;
}
