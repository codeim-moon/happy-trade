// 농장: 양 떼.
// 양은 한 떼를 인스턴스 메시 셋(몸, 머리, 다리)으로 그린다. 몇 마리든 그리는 횟수가 같다.
import { THREE, PAL, MAT, orb, lathe, at, paint, rngOf, merge } from '../kit.mjs';

const WOOL = ['#FFFDF6', '#F5EDDF', '#E4D8C4'];
const FACE = ['#B4917D', '#DDBBA3', '#4A3833'];
const NECK = [0, 0.8, 0.44]; // 머리가 달린 자리(몸 가운데 바닥에서)
const HIPS = [[0.19, 0.27], [-0.19, 0.27], [0.19, -0.27], [-0.19, -0.27]];
const HIP_Y = 0.42;

const [A, B, C, Y] = [0.37, 0.33, 0.49, 0.68]; // 몸통 반지름(가로, 세로, 길이)과 높이
// 양털: 작은 송이를 위에서 아래로 고르게 돌려 붙인다(큰 공 하나면 달걀로 보인다). 송이는 몸에 반쯤 묻어 포도송이처럼 튀어나오지 않게 한다. 배 밑과 목 자리는 비운다
function wool(N, big, w, h) {
  const rand = rngOf(77);
  const body = [paint(at(orb(1, 10, 6), 0, Y, 0, { s: [A, B, C] }), WOOL[1], { shade: 0.2 })];
  for (let k = 0; k < N; k++) {
    const dy = 1 - (1.7 * (k + 0.5)) / N;
    const flat = Math.sqrt(1 - dy * dy);
    const a = k * 2.39996;
    const [dx, dz] = [Math.cos(a) * flat, Math.sin(a) * flat];
    if (dz > 0.82 && dy < 0.45) continue;
    const r = big * (0.88 + rand() * 0.24);
    body.push(paint(at(orb(r, w, h), dx * A * 0.9, Y + dy * B * 0.88, dz * C * 0.92, { ry: rand() * 3 }), WOOL[dy > 0.1 ? 0 : dy > -0.4 ? 1 : 2], { shade: 0.1, jitter: 0.01, seed: k + 1 }));
  }
  body.push(paint(at(orb(0.1, 6, 4), 0, Y + 0.1, -C - 0.07, { s: [0.9, 1.2, 0.9] }), WOOL[0], { shade: 0.14 }));
  return merge(body);
}
let sheep = null; // 도형은 한 벌만 만든다
export function sheepGeo() {
  if (sheep) return sheep;
  // 머리: 목덜미가 원점이고 얼굴은 +z를 본다
  const head = [
    paint(at(orb(0.17, 7, 5), 0, -0.03, 0.01, { s: [1, 1, 1.25] }), WOOL[1], { shade: 0.16 }),
    paint(at(orb(0.172, 9, 7), 0, 0.03, 0.2, { s: [0.9, 1.02, 1.08], rx: 0.3 }), FACE[0], { shade: 0.12 }),
    paint(at(orb(0.112, 8, 5), 0, -0.045, 0.335, { s: [0.98, 0.82, 0.95] }), FACE[1], { shade: 0.1 }),
    paint(at(orb(0.036, 6, 4), 0, -0.012, 0.438, { s: [1.25, 0.75, 0.6] }), FACE[2], { shade: 0 }),
  ];
  for (const s of [1, -1]) {
    head.push(paint(at(orb(0.088, 7, 5), s * 0.215, 0.07, 0.155, { s: [1.35, 0.46, 0.78], rz: -s * 0.42 }), FACE[0], { shade: 0.1 }));
    head.push(paint(at(orb(0.056, 6, 4), s * 0.225, 0.082, 0.185, { s: [1.3, 0.4, 0.7], rz: -s * 0.42 }), '#E7A9A0', { shade: 0 }));
    // 눈: 흰자 없이 까만 눈에 반짝임 하나(멀리서도 순해 보인다)
    head.push(paint(at(orb(0.036, 7, 5), s * 0.098, 0.066, 0.334, { s: [0.85, 1.2, 0.6], ry: s * 0.5 }), '#1E1715', { shade: 0 }));
    head.push(paint(at(orb(0.013, 4, 3), s * 0.108 + 0.006, 0.086, 0.353), '#FFFFFF', { shade: 0 }));
  }
  for (const [x, y, z, r] of [[0, 0.205, 0.17, 0.082], [0.085, 0.185, 0.13, 0.078], [-0.085, 0.185, 0.13, 0.078], [0, 0.19, 0.07, 0.095], [0.1, 0.12, 0.03, 0.09], [-0.1, 0.12, 0.03, 0.09]]) head.push(paint(at(orb(r, 6, 4), x, y, z), WOOL[0], { shade: 0.13 }));

  const leg = [paint(at(lathe([[0.05, -0.33], [0.046, -0.16], [0.062, 0.02]], 7), 0, 0, 0), FACE[0], { shade: 0.14 }), paint(at(lathe([[0.001, -HIP_Y], [0.055, -HIP_Y], [0.06, -0.37], [0.05, -0.325]], 7), 0, 0, 0), FACE[2], { shade: 0 })];
  return (sheep = { body: wool(46, 0.158, 6, 4), bodyFar: wool(18, 0.22, 5, 3), head: merge(head), leg: merge(leg) });
}

// 양 떼. 가운데가 원점이고 가로 hx, 세로 hz 안에서 풀을 뜯고, 고개를 들고, 천천히 걸어 자리를 옮긴다.
// ground(x, z): 땅 높이, keep: 비켜 갈 자리 [x, z, r]
export function buildFlock({ n = 6, hx = 4, hz = 4, ground = () => 0, keep = [], seed = 5 } = {}) {
  const rand = rngOf(seed);
  const geo = sheepGeo();
  const group = new THREE.Group();
  group.name = 'flock';
  const mesh = (g, count) => {
    const m = new THREE.InstancedMesh(g, MAT.toy, count);
    m.castShadow = m.receiveShadow = true;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, ground(0, 0), 0), Math.hypot(hx, hz) + 1.5);
    group.add(m);
    return m;
  };
  const [bodies, heads, legs] = [mesh(geo.body, n), mesh(geo.head, n), mesh(geo.leg, n * 4)];
  bodies.userData.lod = { full: geo.body, far: geo.bodyFar, light: true }; // 먼 섬과 가벼운 화면에서는 송이를 줄인다(isle.mjs의 setDetail)
  const all = [];
  const open = (x, z, me) => keep.every(([kx, kz, r]) => Math.hypot(kx - x, kz - z) > r + 0.45) && all.every((o) => o === me || (Math.hypot(o.x - x, o.z - z) > 1.35 && Math.hypot(o.tx - x, o.tz - z) > 1.35));
  const spot = (me) => {
    for (let t = 0; t < 30; t++) {
      const [x, z] = [(rand() - 0.5) * 2 * hx, (rand() - 0.5) * 2 * hz];
      if (open(x, z, me)) return [x, z];
    }
    return null;
  };
  const tint = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [x, z] = spot(null) ?? [0, 0];
    all.push({ x, z, tx: x, tz: z, yaw: rand() * 6.28, size: i % 4 === 3 ? 0.72 : 0.96 + rand() * 0.14, eat: i % 3 !== 1, nod: 0, until: 1 + rand() * 7, step: rand() * 6 }); // 네 마리에 하나는 어린 양
    tint.set(['#FFFFFF', '#FFF6E6', '#F3E4CC'][i % 5 === 4 ? 2 : i % 2]);
    for (const m of [bodies, heads]) m.setColorAt(i, tint);
  }
  const [M, L, Q] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion()];
  const [pos, size, turn] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Euler(0, 0, 0, 'YXZ')];
  const part = (m, i, x, y, z, rx, ry = 0) => {
    L.makeRotationFromEuler(turn.set(rx, ry, 0)).setPosition(x, y, z);
    m.setMatrixAt(i, L.premultiply(M));
  };
  const draw = (o, i, t, walking) => {
    const bob = walking ? Math.abs(Math.sin(o.step)) * 0.035 : 0;
    M.compose(pos.set(o.x, ground(o.x, o.z) + bob, o.z), Q.setFromEuler(turn.set(0, o.yaw, walking ? Math.sin(o.step) * 0.035 : 0)), size.setScalar(o.size));
    bodies.setMatrixAt(i, M);
    // 풀을 뜯을 때는 목을 앞으로 빼며 고개를 숙이고 오물거린다. 고개를 들면 천천히 둘러본다
    const chew = o.nod * Math.sin(t * 6 + i * 2) * 0.06;
    part(heads, i, NECK[0], NECK[1] - o.nod * 0.27, NECK[2] + o.nod * 0.1, o.nod * 0.85 + chew, (1 - o.nod) * Math.sin(t * 0.5 + i * 1.7) * 0.4);
    HIPS.forEach(([x, z], k) => part(legs, i * 4 + k, x, HIP_Y, z, walking ? Math.sin(o.step + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.5 : 0));
  };
  let clock = 0;
  group.userData.update = (dt) => {
    dt = Math.min(dt, 0.1);
    clock += dt;
    all.forEach((o, i) => {
      const [dx, dz] = [o.tx - o.x, o.tz - o.z];
      const left = Math.hypot(dx, dz);
      const walking = left > 0.06;
      if (walking) {
        const want = Math.atan2(dx, dz);
        const off = Math.atan2(Math.sin(want - o.yaw), Math.cos(want - o.yaw));
        o.yaw += off * Math.min(1, dt * 2.4);
        // 몸이 돌아간 만큼만 나아간다(옆걸음을 치지 않게). 앞에 다른 양이 있으면 거기서 멈춰 풀을 뜯는다
        const go = Math.min(left, dt * 0.42 * Math.max(0, Math.cos(off)));
        const [x, z] = [o.x + (dx / left) * go, o.z + (dz / left) * go];
        if (all.some((q) => q !== o && Math.hypot(q.x - x, q.z - z) < 0.95 && Math.hypot(q.x - x, q.z - z) < Math.hypot(q.x - o.x, q.z - o.z))) [o.tx, o.tz] = [o.x, o.z];
        else [o.x, o.z] = [x, z];
        o.step += dt * 6.5;
        o.until = clock + 4 + rand() * 8;
        o.eat = rand() < 0.75;
      } else if (clock > o.until) {
        [o.tx, o.tz] = spot(o) ?? [o.x, o.z];
        o.until = clock + 3;
      }
      o.nod += ((!walking && o.eat ? 1 : 0) - o.nod) * Math.min(1, dt * 3);
      draw(o, i, clock, walking);
    });
    for (const m of [bodies, heads, legs]) m.instanceMatrix.needsUpdate = true;
  };
  for (const o of all) o.nod = o.eat ? 1 : 0;
  group.userData.update(0);
  return group;
}
