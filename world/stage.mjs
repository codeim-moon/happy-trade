// 장면 연출과 늘 움직이는 것들: 배, 갈매기와 나비, 굴뚝 연기, 행복 장면, 동전, 짓기, 지진, 도움, 복구.
// 모든 장면은 화면을 누르면 끝 모습으로 바로 건너뛴다.
import * as THREE from 'three';
import { PAL, rngOf, paint, at, cone, merge } from './kit.mjs';
import { IDS, CENTER, DECK, heightAt, seaRoute, mooring, layoutOf } from './geo.mjs';
import { applySkin, shadows, lodify, setDetail } from './isle.mjs';
import { findRings, RING_N } from './sea.mjs';
import { FLUTTER, FLUTTER_N } from './look.mjs';
import { createTrip } from './trip.mjs';

const smooth = (t) => t * t * (3 - 2 * t);
const outBack = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const clamp01 = (t) => Math.min(1, Math.max(0, t));

// 갈매기 떼: 통통한 흰 몸, 잿빛 날개와 검은 날개 끝, 노란 부리. 앞이 +z.
// 날개는 셰이더가 퍼덕인다(aWing: 몸 가운데에서 옆으로 떨어진 거리, 몸통은 0). 한참 퍼덕이다가 활공한다.
function makeGulls(count) {
  const white = '#EFEBE2';
  const body = [
    paint(at(new THREE.SphereGeometry(0.15, 9, 7), 0, 0, 0, { s: [1, 0.9, 2.5] }), white, { shade: 0.28, jitter: 0.01 }),
    paint(at(new THREE.SphereGeometry(0.11, 9, 7), 0, 0.075, 0.37, { s: [1, 1, 1.15] }), white, { shade: 0.2, jitter: 0.01 }),
    paint(at(cone(0.034, 0.17, 6), 0, 0.055, 0.55, { rx: Math.PI / 2 }), '#E8A23C', { shade: 0.1 }),
    paint(at(new THREE.BoxGeometry(0.03, 0.03, 0.03), 0.088, 0.11, 0.42), '#2E3238', { shade: 0 }),
    paint(at(new THREE.BoxGeometry(0.03, 0.03, 0.03), -0.088, 0.11, 0.42), '#2E3238', { shade: 0 }),
  ];
  // 날개 단면: [옆 거리, 앞 끝 z, 뒤 끝 z, 앞 색, 뒤 색]
  const rows = [
    [0.05, 0.2, -0.16, '#A9B4BD', white],
    [0.42, 0.29, -0.12, '#A3AEB8', white],
    [0.86, 0.17, -0.15, '#98A4AF', '#D9DBDA'],
    [1.12, 0.0, -0.19, '#6E7883', '#8C959E'],
    [1.34, -0.2, -0.27, '#33383F', '#33383F'],
  ];
  const pos = [];
  const col = [];
  const put = (x, z, hex) => {
    const c = new THREE.Color(hex);
    pos.push(x, 0.04, z);
    col.push(c.r, c.g, c.b);
  };
  for (const s of [1, -1]) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const [x0, a0, b0, ca0, cb0] = rows[i];
      const [x1, a1, b1, ca1, cb1] = rows[i + 1];
      const quad = [[x0, a0, ca0], [x0, b0, cb0], [x1, a1, ca1], [x1, a1, ca1], [x0, b0, cb0], [x1, b1, cb1]];
      for (const k of s > 0 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5]) put(quad[k][0] * s, quad[k][1], quad[k][2]);
    }
  }
  // 꼬리: 납작한 부채
  for (const [x, z] of [[-0.06, -0.3], [0.06, -0.3], [0.13, -0.56], [-0.06, -0.3], [0.13, -0.56], [-0.13, -0.56]]) put(x, z, white);
  const flat = new THREE.BufferGeometry();
  flat.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  flat.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  flat.computeVertexNormals();
  const solid = merge(body);
  const first = solid.attributes.position.count;
  const last = first + 2 * (rows.length - 1) * 6;
  const geometry = merge([solid, flat]);
  const at0 = geometry.attributes.position;
  geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(Array.from({ length: at0.count }, (_, i) => (i >= first && i < last ? at0.getX(i) : 0)), 1));
  geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  const time = { value: 0 };
  // 자리는 매 장 바뀐다. instanceMatrix를 매 장 새로 보내면 윈도우 크롬에서 한 장이 1.2ms 느려져서, 셰이더 값(uPose)으로 보낸다
  const poses = Array.from({ length: count }, () => new THREE.Matrix4());
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uPose = { value: poses };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aWing;\nattribute float aPhase;\nuniform float uTime;\nuniform mat4 uPose[${count}];`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mat3(uPose[gl_InstanceID]) * objectNormal;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        if (abs(aWing) > 0.0) {
          float glide = smoothstep(-0.35, 0.3, sin(uTime * 0.5 + aPhase * 1.7)); // 0 활공, 1 퍼덕임
          float beat = sin(uTime * 5.4 + aPhase);
          float a1 = 0.2 + beat * mix(0.05, 0.42, glide);
          float a2 = a1 - 0.3 + sin(uTime * 5.4 + aPhase - 0.9) * mix(0.03, 0.4, glide);
          float x = abs(aWing) - 0.05, i1 = min(x, 0.6), o1 = max(0.0, x - 0.6);
          transformed.x = sign(aWing) * (0.05 + i1 * cos(a1) + o1 * cos(a2));
          transformed.y += i1 * sin(a1) + o1 * sin(a2);
        }
        transformed = (uPose[gl_InstanceID] * vec4(transformed, 1.0)).xyz;`);
  };
  material.customProgramCacheKey = () => 'gull';
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.userData.time = time;
  mesh.userData.poses = poses;
  return mesh;
}

export function createStage(W) {
  const { M, scene, pool } = W;
  const groups = new Set();
  const rand = rngOf(4242);

  // ── 시간표(트윈) ────────────────────────────────────────────────────
  function begin(name) {
    const g = {
      name,
      skipped: false,
      live: new Set(),
      temps: [],
      // until: 참을 돌려주면 그 자리에서 끝낸다(기다리기에 쓴다)
      tween(sec, fn, delay = 0, until = null) {
        if (g.skipped || sec <= 0 || until?.()) {
          fn(1);
          return Promise.resolve();
        }
        return new Promise((done) => g.live.add({ t: 0, sec, delay, fn, done, until }));
      },
      wait(sec) {
        return g.tween(sec, () => {});
      },
      add(obj, parent = scene) {
        parent.add(obj);
        g.temps.push(obj);
        return obj;
      },
    };
    groups.add(g);
    return g;
  }
  function end(g) {
    for (const obj of g.temps) {
      obj.parent?.remove(obj);
      W.effects.delete(obj);
    }
    if (W.rig.owner === g) {
      W.rig.focus = null;
      W.rig.owner = null;
    }
    groups.delete(g);
  }
  function updateTweens(dt) {
    for (const g of groups) {
      for (const tw of g.live) {
        tw.t += dt;
        if (tw.t < tw.delay) continue;
        const k = tw.until?.() ? 1 : clamp01((tw.t - tw.delay) / tw.sec);
        tw.fn(k);
        if (k >= 1) {
          g.live.delete(tw);
          tw.done();
        }
      }
    }
  }
  function skip() {
    let any = false;
    for (const g of groups) {
      if (g.locked) continue;
      any = true;
      g.skipped = true;
      for (const tw of g.live) {
        tw.fn(1);
        tw.done();
      }
      g.live.clear();
    }
    return any;
  }
  async function run(name, body) {
    const g = begin(name);
    try {
      await body(g);
    } catch (error) {
      console.warn(`장면 ${name}을(를) 끝까지 보여 주지 못했어요.`, error);
    } finally {
      end(g);
    }
    return true;
  }

  // ── 작은 효과 ────────────────────────────────────────────────────────
  const dust = (x, y, z, n = 6, color = '#d9c4a0', size = 0.5) => {
    if (W.mode() !== 'high' && n > 3) n = 3;
    for (let i = 0; i < n; i++) {
      const a = rand() * 6.28;
      pool.emit({ x: x + Math.cos(a) * 0.4, y: y + rand() * 0.3, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * (0.8 + rand()), vy: 0.6 + rand() * 0.9, vz: Math.sin(a) * (0.8 + rand()), size: size * (0.7 + rand() * 0.6), grow: 0.7, life: 0.9 + rand() * 0.6, color, kind: 2, drag: 1.6, alpha: 0.75 });
    }
  };
  const sparks = (x, y, z, n = 8, color = '#ffd76a', spread = 2.2, big = 1) => {
    for (let i = 0; i < n; i++) {
      const a = rand() * 6.28;
      const up = 1.5 + rand() * 2.5;
      pool.emit({ x, y, z, vx: Math.cos(a) * spread * rand(), vy: up, vz: Math.sin(a) * spread * rand(), size: (0.22 + rand() * 0.2) * big, grow: -0.1 * big, life: 0.7 + rand() * 0.5, color, kind: 3, gravity: 3.5, drag: 0.8, alpha: 1 });
    }
  };
  const worldOf = (id, lx, lz, lift = 0) => new THREE.Vector3(CENTER[id][0] + lx, heightAt(id, lx, lz) + lift, CENTER[id][1] + lz);
  const effect = (g, name, at, scale = 1) => {
    const obj = M.buildEffect(name);
    obj.position.copy(at);
    obj.scale.setScalar(scale);
    if (obj.userData?.billboard) W.effects.add(obj);
    return g.add(obj);
  };
  const focus = (g, pos, tgt, fov = 46) => {
    if (W.view() !== 'player' || W.reduced) return;
    W.rig.focus = { pos, tgt, fov };
    W.rig.owner = g;
  };

  // ── 배 ──────────────────────────────────────────────────────────────
  const boats = []; // { obj, home, kind: 'moored' | 'hero' | 'roam' | 'helper', x, z, ry, speed, phase }
  const WATER = -0.14;
  function makeBoat(home, kind, cargo) {
    const icon = cargo ?? W.game()?.islands?.[home]?.product?.icon ?? 'crate';
    const obj = M.buildBoat({ island: home, cargo: icon });
    applySkin(obj, W.skins[W.mode()]);
    shadows(obj, true, false);
    lodify(obj);
    scene.add(obj);
    const boat = { obj, home, kind, x: 0, z: 0, ry: 0, speed: 0, phase: rand() * 6, far: false };
    boats.push(boat);
    return boat;
  }
  function moor(boat, id, slot = 0, keep = false) {
    const m = mooring(id, slot);
    boat.x = CENTER[id][0] + m.x;
    boat.z = CENTER[id][1] + m.z;
    if (!keep) boat.ry = m.ry;
    boat.speed = 0;
    boat.at = id;
  }
  function removeBoat(boat) {
    scene.remove(boat.obj);
    const i = boats.indexOf(boat);
    if (i >= 0) boats.splice(i, 1);
  }
  const curveOf = (points) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
  function along(boat, curve, t, dt = 0.016) {
    const p = curve.getPointAt(clamp01(t));
    const q = curve.getTangentAt(clamp01(Math.min(0.999, t + 0.001)));
    const px = boat.x;
    const pz = boat.z;
    boat.x = p.x;
    boat.z = p.z;
    const turn = Math.atan2(Math.sin(Math.atan2(q.x, q.z) - boat.ry), Math.cos(Math.atan2(q.x, q.z) - boat.ry));
    boat.ry += turn * Math.min(1, dt * 5);
    boat.speed = clamp01(Math.hypot(boat.x - px, boat.z - pz) / Math.max(0.001, dt) / 6);
  }
  let tradeShown = null;
  // 물건을 싣고 오가는 배가 다니는 길: 산길과 기찻길이 없는 바다로만 다닌다
  const roamRoutes = [
    ['A', 'D'],
    ['D', 'C', 'B'],
  ];
  // 배가 열렸을 때만 섬마다 매어 둔 배와 오가는 배가 보인다(상태가 없으면 첫 화면이라 보인다)
  function syncBoats() {
    const game = W.game();
    const open = game ? !!game.trade : true;
    if (open === tradeShown) return;
    tradeShown = open;
    for (const boat of [...boats]) if (boat.kind === 'moored' || boat.kind === 'roam') removeBoat(boat);
    trip.sync(open); // 트럭과 기차도 함께 나타난다
    if (!open) return;
    for (const id of IDS) {
      if (W.heroBoat()?.home === id) continue;
      moor(makeBoat(id, 'moored'), id, 0);
    }
    roamRoutes.forEach((stops, i) => {
      const boat = makeBoat(stops[0], 'roam', 'crate');
      const pts = [];
      stops.forEach((id, k) => {
        const next = stops[(k + 1) % stops.length];
        // 가는 길과 오는 길이 겹치지 않게 오른쪽으로 조금 비켜 간다
        const leg = seaRoute(id, next);
        const dx = leg[3][0] - leg[1][0];
        const dz = leg[3][1] - leg[1][1];
        const n = Math.hypot(dx, dz) || 1;
        for (const [x, z] of [leg[1], leg[2], leg[3]]) pts.push([x - (dz / n) * 3.6, z + (dx / n) * 3.6]);
      });
      boat.curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal', 0.5);
      boat.len = boat.curve.getLength();
      boat.t = i * 0.45;
    });
  }
  function updateBoats(dt, time) {
    const list = [];
    for (const boat of boats) {
      if (boat.kind === 'roam') {
        boat.t = (boat.t + (dt * 2.6) / boat.len) % 1;
        along(boat, boat.curve, boat.t, 1);
        boat.speed = 0.55;
      }
      const bob = Math.sin(time * 1.3 + boat.phase) * 0.06;
      boat.obj.position.set(boat.x, WATER + bob, boat.z);
      // 멀리 있는 배는 거친 모양으로
      const far = Math.hypot(boat.x - W.camera.position.x, boat.z - W.camera.position.z) > (boat.far ? 36 : 42);
      if (far !== boat.far) {
        boat.far = far;
        setDetail(boat.obj, far);
      }
      boat.obj.rotation.set(Math.sin(time * 1.1 + boat.phase) * 0.035, boat.ry, Math.sin(time * 0.9 + boat.phase * 2) * 0.05);
      if (boat.obj.visible) list.push(boat);
    }
    list.sort((a, b) => b.speed - a.speed);
    W.sea.setBoats(list);
  }

  // 트럭과 기차, 이웃에 가는 장면은 trip.mjs가 맡는다.

  // ── 갈매기와 나비(날개 두 장씩, 한 번에 그린다) ───────────────────────────
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.16, 1, 0, 0.05, 0, 0, -0.16, 1, 0, 0.05, 0.75, 0, -0.2], 3));
  wingGeo.computeVertexNormals();
  const BIRDS = 5;
  const FLIES = 7;
  const gulls = makeGulls(BIRDS);
  scene.add(gulls);
  const wings = new THREE.InstancedMesh(wingGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), FLIES * 2);
  wings.frustumCulled = false;
  wings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(wings);
  const flyers = [];
  for (let i = 0; i < BIRDS; i++) flyers.push({ bird: true, a: rand() * 6.28, r: 26 + rand() * 30, h: 10 + rand() * 7, w: (0.1 + rand() * 0.08) * (i % 2 ? 1 : -1), size: 0.95 + rand() * 0.4, cx: (rand() - 0.5) * 50, cz: (rand() - 0.5) * 40, phase: rand() * 6 });
  // 나비는 작게, 풀 위로 낮게(흰색은 갈매기와 헷갈려서 뺀다)
  const flyColors = [PAL.cloth.yellow, PAL.cloth.pink, PAL.cloth.sky];
  for (let i = 0; i < FLIES; i++) flyers.push({ bird: false, a: rand() * 6.28, r: 0.8 + rand() * 1.6, h: 0.1 + rand() * 0.6, w: (0.5 + rand() * 0.5) * (i % 2 ? 1 : -1), size: 0.09 + rand() * 0.04, ox: (rand() - 0.5) * 22, oz: (rand() - 0.5) * 20, phase: rand() * 6 });
  const col = new THREE.Color();
  flyers.forEach((f, i) => {
    if (f.bird) return void gulls.geometry.attributes.aPhase.setX(i, f.phase);
    col.set(flyColors[i % flyColors.length]);
    wings.setColorAt((i - BIRDS) * 2, col);
    wings.setColorAt((i - BIRDS) * 2 + 1, col);
  });
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const vec = new THREE.Vector3();
  const scl = new THREE.Vector3();
  function updateFlyers(dt, time) {
    const here = W.hero.island;
    const c = CENTER[here];
    flyers.forEach((f, i) => {
      f.a += f.w * dt;
      let x;
      let y;
      let z;
      if (f.bird) {
        x = f.cx + Math.cos(f.a) * f.r;
        z = f.cz + Math.sin(f.a) * f.r * 0.8;
        y = f.h + Math.sin(time * 0.4 + f.phase) * 1.2;
      } else {
        x = c[0] + f.ox + Math.cos(f.a) * f.r;
        z = c[1] + f.oz + Math.sin(f.a * 1.3) * f.r;
        y = 1.2 + f.h + Math.sin(time * 2.1 + f.phase) * 0.3;
      }
      // 걷는 시점에서는 눈앞을 가리지 않게: 갈매기는 가까이 오면 더 높이 날고, 나비는 가까우면 보이지 않는다
      const camD = Math.hypot(x - W.camera.position.x, z - W.camera.position.z);
      let scale = f.size;
      if (W.view() === 'player') {
        if (f.bird) y += Math.max(0, 16 - camD) * 0.9;
        else if (camD < 7) scale = 0;
      }
      if (f.bird) {
        // 앞(+z)이 날아가는 쪽. 도는 안쪽으로 몸을 조금 기울인다. 카메라 코앞에서는 작아져서 화면을 덮지 않는다
        const near = Math.hypot(camD, y - W.camera.position.y);
        eul.set(Math.sin(time * 0.4 + f.phase + 1.57) * -0.08, Math.atan2(-Math.sin(f.a) * Math.sign(f.w), Math.cos(f.a) * Math.sign(f.w) * 0.8), 0.26 * Math.sign(f.w), 'YXZ');
        mat4.compose(vec.set(x, y, z), quat.setFromEuler(eul), scl.setScalar(scale * 0.72 * smooth(clamp01((near - 7) / 17))));
        gulls.userData.poses[i].copy(mat4);
        return;
      }
      const heading = Math.atan2(-Math.sin(f.a) * Math.sign(f.w), Math.cos(f.a) * Math.sign(f.w) * 1.3) + Math.PI / 2;
      const flap = Math.sin(time * 16 + f.phase) * 1.0;
      for (let side = 0; side < 2; side++) {
        const sgn = side ? -1 : 1;
        eul.set(0, heading + (side ? Math.PI : 0), flap * sgn * (side ? -1 : 1), 'YXZ');
        mat4.compose(vec.set(x, y, z), quat.setFromEuler(eul), scl.setScalar(scale));
        wings.setMatrixAt((i - BIRDS) * 2 + side, mat4);
      }
    });
    gulls.userData.time.value = time;
    wings.instanceMatrix.needsUpdate = true;
  }

  // ── 햇빛에 떠다니는 꽃가루와 솜털(고화질 걷는 시점에서만, 카메라 앞 26m 상자 안을 바람 따라 흘러간다) ──
  const MOTES = 64;
  const moteRand = rngOf(7071); // 다른 것의 주사위 순서를 바꾸지 않게 따로 쓴다
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: MOTES * 4 }, () => moteRand()), 4));
  const moteUniforms = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uScale: { value: 600 } };
  const motes = new THREE.Points(
    moteGeo,
    new THREE.ShaderMaterial({
      uniforms: moteUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uTime, uScale;
        uniform vec3 uCenter;
        varying float vA;
        void main() {
          vec2 box = vec2(26.0, 26.0);
          vec2 xz = aSeed.xz * box + vec2(0.9, 0.35) * uTime * (0.35 + 0.3 * aSeed.w) + 0.35 * vec2(sin(uTime * 0.8 + aSeed.y * 30.0), cos(uTime * 0.6 + aSeed.x * 20.0));
          xz = mod(xz - uCenter.xz + box * 0.5, box) + uCenter.xz - box * 0.5;
          vec2 edge = abs(xz - uCenter.xz) / (box * 0.5);
          float y = uCenter.y + 0.5 + aSeed.y * 4.2 + 0.4 * sin(uTime * (0.4 + 0.5 * aSeed.w) + aSeed.z * 17.0);
          vec4 mv = viewMatrix * vec4(xz.x, y, xz.y, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.5, uScale * (0.022 + 0.018 * aSeed.w) / max(0.5, -mv.z));
          vA = (1.0 - smoothstep(0.75, 1.0, max(edge.x, edge.y))) * smoothstep(1.5, 3.5, -mv.z) * (0.45 + 0.4 * sin(uTime * 1.3 + aSeed.w * 40.0) * 0.5 + 0.2);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float d = dot(q, q);
          if (d > 1.0) discard;
          gl_FragColor = vec4(vec3(1.3, 1.18, 0.9), vA * (1.0 - d));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  motes.frustumCulled = false;
  motes.visible = false;
  scene.add(motes);
  const moteAhead = new THREE.Vector3();
  function updateMotes(time) {
    motes.visible = W.mode() === 'high' && W.view() === 'player';
    if (!motes.visible) return;
    moteUniforms.uTime.value = time;
    W.camera.getWorldDirection(moteAhead).setY(0).normalize();
    moteUniforms.uCenter.value.set(W.camera.position.x + moteAhead.x * 9, DECK, W.camera.position.z + moteAhead.z * 9);
    const h = W.camera.isPerspectiveCamera ? 1 / Math.tan((W.camera.fov * Math.PI) / 360) : 1;
    moteUniforms.uScale.value = ((globalThis.innerHeight || 720) * Math.min(globalThis.devicePixelRatio || 1, 1.75) * h) / 2;
  }

  // ── 굴뚝 연기, 모닥불 불티 ─────────────────────────────────────────────
  let smokeClock = 0;
  const tmp = new THREE.Vector3();
  function updateSmoke(dt) {
    if (W.mode() !== 'high') return;
    smokeClock += dt;
    if (smokeClock < 0.36) return;
    smokeClock = 0;
    const view = W.view();
    for (const id of IDS) {
      const isle = W.isles[id];
      if (view === 'player' && id !== W.hero.island && rand() < 0.6) continue;
      for (const s of isle.smokes) {
        if (rand() < (view === 'player' ? 0.75 : 0.45)) {
          tmp.copy(s.at);
          s.obj.localToWorld(tmp);
          // 작은 솜 두 덩이가 겹쳐 피어오르며 조금씩 커진다(큰 원반 하나로 보이지 않게)
          for (let k = 0; k < 2; k++) {
            pool.emit({ x: tmp.x + (rand() - 0.5) * 0.24, y: tmp.y + k * 0.14, z: tmp.z + (rand() - 0.5) * 0.24, vx: -0.35 + rand() * 0.22, vy: 0.72 + rand() * 0.32, vz: 0.22 + rand() * 0.22, size: s.size * (0.4 + rand() * 0.3), grow: 0.17, life: 2.6 + rand() * 1.2, color: s.grey ? '#e9e4dc' : '#ffffff', kind: 2, drag: 0.25, alpha: 0.6 });
          }
        }
      }
      if (isle.fire && rand() < 0.8) {
        tmp.set(0, 0.5, 0);
        isle.fire.localToWorld(tmp);
        pool.emit({ x: tmp.x, y: tmp.y, z: tmp.z, vx: (rand() - 0.5) * 0.3, vy: 1.4, vz: (rand() - 0.5) * 0.3, size: 0.13, grow: -0.05, life: 0.9, color: '#ffb347', kind: 3, drag: 0.3, alpha: 1 });
      }
    }
  }

  // ── 이웃에 가기(트럭·기차·배): trip.mjs ──────────────────────────────────
  const trip = createTrip(W, { boats, makeBoat, moor, along, dust, pool, rand });
  W.heroBoat = trip.heroBoat;
  async function sail(from, to, o) {
    if (from === to || !W.isles[from] || !W.isles[to] || trip.active) return false;
    return run('sail', (g) => trip.go(g, from, to, o));
  }

  // ── 장면들 ───────────────────────────────────────────────────────────
  const residentOf = (key) => {
    const id = String(key ?? '').replace('resident:', '');
    const isle = W.isles[id[0]];
    const r = isle?.residents[Number(id.slice(1)) - 1];
    return r ? { isle, r } : {};
  };
  let lastHappy = null;

  const SCENES = {
    // 그 주민에게 필요한 것이 상자로 모이고, 노란 하트와 폴짝
    async happy(g, { resident }) {
      const { isle, r } = residentOf(resident);
      if (!r) return;
      const feet = worldOf(isle.id, r.spot.x, r.spot.z);
      const head = isle.target('resident', r.index).anchor;
      lastHappy = head.clone();
      r.cheerUntil = W.now() + 3.6;
      if (!r.person) {
        sparks(head.x, head.y, head.z, 8);
        await g.wait(0.7);
        return;
      }
      // 주민이 게시판·주인공·나무·건물·소품에 가리지 않게, 주민 얼굴 쪽 몇 가지 방향 가운데 가장 트인 곳에서 본다
      const hw = W.heroWorld();
      // 주민은 곁에 온 주인공을 바라본다. 주인공이 멀면 제자리에서 보던 쪽
      const face = Math.hypot(hw.x - feet.x, hw.z - feet.z) < 3.5 ? Math.atan2(hw.x - feet.x, hw.z - feet.z) : r.spot.ry;
      const gapTo = (from, to, o, max = 1) => {
        const vx = to.x - from.x;
        const vz = to.z - from.z;
        const u = Math.min(max, Math.max(0, ((o.x - from.x) * vx + (o.z - from.z) * vz) / (vx * vx + vz * vz || 1)));
        return [Math.hypot(from.x + vx * u - o.x, from.z + vz * u - o.z), u];
      };
      let camAt = W.camera.position;
      {
        const gp = isle.group.position;
        const eye = feet.y + 1.3;
        const blockers = [{ x: hw.x, z: hw.z, r: 0.6 }, { x: gp.x + isle.layout.board.x, z: gp.z + isle.layout.board.z, r: 1.55 }];
        for (const t of isle.tall) blockers.push({ x: gp.x + t.x, z: gp.z + t.z, r: t.r + 0.25, top: t.top, bottom: t.bottom ?? 0 });
        for (const b of isle.blockers ?? []) blockers.push({ x: gp.x + b.x, z: gp.z + b.z, r: b.r });
        let best = null;
        for (const turn of [0, 0.5, -0.5, 0.95, -0.95, 1.4, -1.4, 1.9, -1.9]) {
          const yaw = face + turn;
          const pos = feet.clone().add(new THREE.Vector3(Math.sin(yaw) * 5.43, 3.3, Math.cos(yaw) * 5.43));
          let clear = 9;
          for (const o of blockers) {
            const [d, u] = gapTo(pos, feet, o, o.top === undefined ? 0.95 : 0.82);
            if (o.top !== undefined) {
              const yy = pos.y + (eye - pos.y) * u;
              if (yy > o.top + 0.3 || yy < o.bottom - 0.3) continue;
            }
            clear = Math.min(clear, d - o.r);
          }
          // 트인 정도가 먼저, 그다음은 얼굴이 보이는 쪽, 그다음은 평소 카메라와 같은 쪽(+z)
          const score = Math.min(clear, 0.3) - Math.abs(turn) * 0.1 + Math.cos(yaw) * 0.06;
          if (!best || score > best.score) best = { pos, score };
        }
        focus(g, best.pos, feet.clone().add(new THREE.Vector3(0, 1.3, 0)), 46);
        if (W.rig.focus && W.rig.owner === g) camAt = best.pos;
      }
      // 상자는 주민 곁에, 카메라에서 볼 때 주인공과 주민에게 가리지 않는 자리에 놓는다
      let boxAt = null;
      {
        let bestS = -9;
        for (const turn of [0, 0.9, -0.9, 1.7, -1.7, 2.6, -2.6]) {
          const a = face + turn;
          const p = feet.clone().add(new THREE.Vector3(Math.sin(a) * 1.0, 0.36, Math.cos(a) * 1.0));
          const s = Math.min(1, gapTo(camAt, p, hw)[0]) + Math.min(1, gapTo(camAt, p, feet)[0]) + Math.min(1, Math.hypot(p.x - hw.x, p.z - hw.z)) - Math.abs(turn) * 0.05;
          if (s > bestS) {
            bestS = s;
            boxAt = p;
          }
        }
      }
      const box = effect(g, 'box', boxAt, 0.01);
      W.effects.delete(box);
      await g.tween(0.25, (t) => box.scale.setScalar(Math.max(0.01, outBack(t))));
      const game = W.game();
      const needs = game?.islands?.[isle.id]?.residents?.[r.index]?.needs ?? IDS;
      const flights = needs.map((k, i) => {
        const item = M.buildItem(game?.islands?.[k]?.product?.icon ?? ['lunchbox', 'blanket', 'sneakers', 'boardgame'][i]);
        applySkin(item, W.skins.person[W.mode()]);
        const a = (i / needs.length) * Math.PI * 2 + 0.7;
        const start = feet.clone().add(new THREE.Vector3(Math.cos(a) * 2.6, 3.0, Math.sin(a) * 1.6 + 0.8));
        item.position.copy(start);
        item.scale.setScalar(0.01);
        g.add(item);
        return g.tween(
          0.6,
          (t) => {
            const e = smooth(t);
            item.position.lerpVectors(start, boxAt, e);
            item.position.y += Math.sin(e * Math.PI) * 1.1 + 0.25 * (1 - e);
            item.rotation.y = e * 5;
            item.scale.setScalar(1.6 * Math.min(1, t * 5) * (1 - 0.6 * Math.max(0, e - 0.75) * 4));
            if (t >= 1) item.visible = false;
          },
          0.15 + i * 0.22,
        );
      });
      await Promise.all(flights);
      sparks(boxAt.x, boxAt.y + 0.4, boxAt.z, 10);
      r.person.play?.('cheer');
      const heart = effect(g, 'heart', head.clone(), 0.01);
      await g.tween(0.9, (t) => {
        box.scale.setScalar(Math.max(0.01, 1 + 0.25 * Math.sin(t * Math.PI) - smooth(clamp01((t - 0.5) * 2))));
        heart.position.y = head.y + 0.2 + 0.55 * smooth(t);
        heart.scale.setScalar(Math.max(0.01, 1.5 * outBack(clamp01(t * 1.6))));
        r.hop = Math.abs(Math.sin(t * Math.PI * 2)) * 0.5;
      });
      box.visible = false;
      r.happy = r.happy || 1;
      await g.tween(0.8, (t) => {
        r.hop = Math.abs(Math.sin(t * Math.PI * 2)) * 0.32 * (1 - t);
        heart.scale.setScalar(1.5 + 0.12 * Math.sin(t * 12));
      });
      r.hop = 0;
    },
    // 고마움 동전이 섬으로 날아간다
    async coins(g, { island, n = 3, from }) {
      const isle = W.isles[island];
      if (!isle) return;
      const src = (from && W.anchorOf(from)) || lastHappy || W.heroWorld().add(new THREE.Vector3(0, 2, 0));
      const p = isle.layout.plaza;
      const dst = worldOf(island, p.x, p.z, 1.6);
      const far = src.distanceTo(dst);
      const count = Math.max(1, Math.min(8, n));
      const jobs = [];
      for (let i = 0; i < count; i++) {
        const coin = effect(g, 'coin', src.clone(), 0.01);
        const side = (i - (count - 1) / 2) * 0.5;
        jobs.push(
          g.tween(
            0.95 + Math.min(0.5, far * 0.006),
            (t) => {
              const e = smooth(t);
              coin.position.lerpVectors(src, dst, e);
              coin.position.y += Math.sin(e * Math.PI) * (2.6 + far * 0.1);
              coin.position.x += side * Math.sin(e * Math.PI);
              coin.scale.setScalar(Math.max(0.01, 1.5 * Math.min(1, t * 6) * (far > 30 ? 1 + e * 1.2 : 1)));
              coin.rotation.z = t * 9;
              if (t >= 1 && coin.visible) {
                coin.visible = false;
                sparks(dst.x, dst.y, dst.z, 3, '#ffd76a', 1.2);
              }
            },
            i * 0.09,
          ),
        );
      }
      await Promise.all(jobs);
    },
    // 뚝딱뚝딱, 먼지 뒤에 건물이 나타난다
    async build(g, { island, what = 'factory' }) {
      const isle = W.isles[island];
      if (!isle) return;
      const kind = what === 'lab' ? 'lab' : 'factory';
      // 지은 결과가 먼저 와서 건물은 이미 서 있다. 방금 지은 그 건물이 솟는 모습을 보여 준다
      const mine = isle.slots.filter((s) => s.what === kind);
      const slot = mine.filter((s) => s.obj).at(-1) ?? mine[0];
      if (!slot) return;
      const obj = slot.obj ?? isle.buildSlot(slot.index);
      isle.least = isle.least ?? { factory: 0, lab: 0 };
      isle.least[kind] = isle.slots.filter((s) => s.what === kind && s.obj).length;
      isle.leastUntil = W.now() + 8;
      const at = worldOf(island, slot.x, slot.z);
      const K = isle.buildScale; // 건물 크기 배율. 다 지은 뒤에도 이 크기로 남는다
      obj.visible = false;
      slot.mark.visible = true;
      if (W.hero.island === island) focus(g, at.clone().add(new THREE.Vector3(0, 7.8, 13.6)), at.clone().add(new THREE.Vector3(0, 2.4, 0)), 48);
      let beat = -1;
      await g.tween(1.5, (t) => {
        const b = Math.floor(t * 9);
        if (b !== beat) {
          beat = b;
          const ox = (rand() - 0.5) * 4.5;
          const oz = (rand() - 0.5) * 3.6;
          dust(at.x + ox, at.y + 0.3, at.z + oz, 4);
          sparks(at.x + ox, at.y + 1.2, at.z + oz, 2, '#fff1b8', 1.2);
        }
        slot.mark.rotation.z = Math.sin(t * 60) * 0.02;
      });
      slot.mark.rotation.z = 0;
      slot.mark.visible = false;
      obj.visible = true;
      dust(at.x, at.y + 0.5, at.z, 14, '#e6d6b8', 0.9);
      sparks(at.x, at.y + 3, at.z, 12);
      await g.tween(0.55, (t) => {
        const k = Math.max(0.02, outBack(t));
        obj.scale.set(K * (1 + (1 - k) * 0.25), K * k, K * (1 + (1 - k) * 0.25));
      });
      obj.scale.setScalar(K);
      W.shadowsDirty();
      await g.wait(0.7);
    },
    // 땅이 잠깐 흔들리고 먼지가 난다. 다친 사람은 없다.
    async quake(g, { island }) {
      const isle = W.isles[island];
      if (!isle) return;
      const lay = isle.layout;
      const home = isle.group.position.clone();
      const spots = [worldOf(island, lay.dock.base[0], lay.dock.base[1]), worldOf(island, lay.workshop.x, lay.workshop.z + 3), worldOf(island, lay.crack.x, lay.crack.z)];
      const amp = W.reduced ? 0.02 : 0.11;
      let beat = -1;
      let swapped = false;
      for (const r of isle.residents) r.person?.play?.('sad');
      await g.tween(1.9, (t) => {
        const k = Math.sin(t * Math.PI) * amp;
        isle.group.position.set(home.x + Math.sin(t * 70) * k, home.y + Math.sin(t * 53) * k * 0.4, home.z + Math.cos(t * 61) * k);
        if (W.hero.island === island || W.view() !== 'player') W.rig.shake = W.reduced ? 0 : 0.28 * Math.sin(t * Math.PI);
        const b = Math.floor(t * 8);
        if (b !== beat) {
          beat = b;
          const p = spots[b % spots.length];
          dust(p.x + (rand() - 0.5) * 2, p.y + 0.3, p.z + (rand() - 0.5) * 2, 5, '#cdb894', 0.7);
        }
        if (t > 0.55 && !swapped) {
          swapped = true;
          isle.force = 'broken';
          isle.setBroken(true);
          W.syncNear(island);
        }
      });
      isle.group.position.copy(home);
      W.rig.shake = 0;
      if (!swapped) {
        isle.force = 'broken';
        isle.setBroken(true);
        W.syncNear(island);
      }
      if (isle.campGroup) {
        for (const c of isle.camp) dust(CENTER[island][0] + c.x, heightAt(island, c.x, c.z) + 0.4, CENTER[island][1] + c.z, 6, '#efe6d2', 0.8);
        const camp = isle.campGroup;
        await g.tween(0.5, (t) => camp.scale.set(1, Math.max(0.02, outBack(t)), 1));
        camp.scale.setScalar(1);
      }
      W.shadowsDirty();
      await g.wait(0.9);
      for (const r of isle.residents) r.person?.play?.('idle');
    },
    // 이웃 섬에서 도우러 오는 배들
    async helpers(g, { from, to }) {
      const dest = W.isles[to];
      if (!dest) return;
      const list = [].concat(from ?? IDS.filter((k) => k !== to)).filter((k) => W.isles[k] && k !== to);
      dest.helpers = dest.helpers ?? [];
      const dockAt = worldOf(to, dest.layout.dock.base[0], dest.layout.dock.base[1]);
      if (W.hero.island === to) focus(g, dockAt.clone().add(new THREE.Vector3(-dest.layout.side * 3, 9, 15)), dockAt.clone().add(new THREE.Vector3(dest.layout.side * 5, 0.5, 0)), 52);
      const trip = Promise.all(
        list.map((id, i) => {
          const boat = makeBoat(id, 'helper', 'crate');
          dest.helpers.push(boat);
          moor(boat, id, 1);
          boat.ry += Math.PI;
          const route = seaRoute(id, to);
          route[0] = [boat.x, boat.z];
          const m = mooring(to, dest.helpers.length + 1);
          route[route.length - 1] = [CENTER[to][0] + m.x, CENTER[to][1] + m.z];
          const curve = curveOf(route);
          let last = 0;
          return g.tween(
            2.6,
            (t) => {
              const e = smooth(t);
              along(boat, curve, e, Math.max(0.001, (e - last) * 2.6));
              last = e;
              if (t >= 1) boat.speed = 0;
            },
            i * 0.3,
          );
        }),
      );
      dest.coming = (dest.coming ?? 0) + 1;
      await trip;
      dest.coming--;
      sparks(dockAt.x, dockAt.y + 1.5, dockAt.z, 10, '#fff1b8');
      await g.wait(0.4);
    },
    // 함께 고친다: 먼지와 반짝임 뒤에 원래 모습
    async repair(g, { island }) {
      const isle = W.isles[island];
      if (!isle) return;
      const lay = isle.layout;
      const spots = [worldOf(island, lay.dock.x, lay.dock.z, 0.8), worldOf(island, lay.workshop.x, lay.workshop.z + 3), worldOf(island, lay.crack.x, lay.crack.z)];
      if (W.hero.island === island) focus(g, spots[2].clone().add(new THREE.Vector3(0, 9, 14)), spots[2].clone().add(new THREE.Vector3(0, 1, -2)), 54);
      // 도우러 오는 배가 아직 바다 위에 있으면 닿을 때까지 조금 기다린다(길어도 3초)
      await g.tween(3, (t) => t, 0, () => !(isle.coming > 0));
      let beat = -1;
      await g.tween(1.4, (t) => {
        const b = Math.floor(t * 10);
        if (b !== beat) {
          beat = b;
          const p = spots[b % spots.length];
          dust(p.x + (rand() - 0.5) * 2, p.y + 0.3, p.z + (rand() - 0.5) * 2, 3);
          sparks(p.x + (rand() - 0.5) * 2, p.y + 1, p.z + (rand() - 0.5) * 2, 3, '#fff1b8', 1.4);
        }
      });
      isle.force = 'fixed';
      isle.setBroken(false);
      W.syncNear(island);
      for (const p of spots) sparks(p.x, p.y + 1.5, p.z, 9);
      for (const r of isle.residents) {
        r.person?.play?.('idle');
        r.person?.play?.('cheer');
      }
      const leaving = isle.helpers ?? [];
      isle.helpers = [];
      await g.tween(0.9, (t) => {
        for (const r of isle.residents) r.hop = Math.abs(Math.sin(t * Math.PI * 2)) * 0.4 * (1 - t);
        for (const b of leaving) b.obj.scale.setScalar(Math.max(0.01, 1 - smooth(t)));
      });
      for (const b of leaving) removeBoat(b);
      for (const r of isle.residents) r.hop = 0;
      W.shadowsDirty();
    },
    // 다 함께 기뻐한다
    async cheer(g, { island, resident }) {
      const one = residentOf(resident);
      if (one.r) {
        // 주민 한 명이 기뻐한다(만나서 마음을 알아맞혔을 때)
        const head = one.isle.target('resident', one.r.index).anchor;
        one.r.person?.play?.('cheer');
        sparks(head.x, head.y, head.z, 9, '#ffd76a', 1.6);
        const star = effect(g, 'star', head.clone(), 0.01);
        await g.tween(1.3, (t) => {
          one.r.hop = Math.abs(Math.sin(t * Math.PI * 2)) * 0.38 * (1 - t);
          star.position.y = head.y + 0.3 + 0.6 * smooth(t);
          star.scale.setScalar(Math.max(0.01, 1.4 * outBack(clamp01(t * 2)) * (1 - smooth(clamp01((t - 0.75) * 4)))));
        });
        one.r.hop = 0;
        return;
      }
      const isle = W.isles[island];
      if (!isle) return;
      const c = CENTER[island];
      const colors = ['#ffd76a', '#ffb3c7', '#bfe6ff', '#ffffff'];
      for (const r of isle.residents) r.person?.play?.('cheer');
      let beat = -1;
      await g.tween(2.4, (t) => {
        for (const r of isle.residents) r.hop = Math.abs(Math.sin(t * Math.PI * 3 + r.index)) * 0.45 * (1 - t * 0.6);
        const b = Math.floor(t * 12);
        if (b !== beat) {
          beat = b;
          const x = c[0] + (rand() - 0.5) * 26;
          const z = c[1] + (rand() - 0.5) * 24;
          sparks(x, 3 + rand() * 3, z, 5, colors[b % colors.length], 2.6);
        }
      });
      for (const r of isle.residents) r.hop = 0;
    },
  };

  // ── 선착장 기둥과 물가 바위 둘레의 물결(고화질 바다가 그린다). 물 높이를 지나는 조각을 한 번만 센다 ──
  if (W.sea.setRings) {
    const rings = {};
    for (const id of IDS) {
      const isle = W.isles[id];
      if (!isle) continue;
      const posts = findRings([isle.dock], 6);
      const rocks = findRings(isle.merged ?? [], RING_N).filter((q) => !posts.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 1));
      rings[id] = [...posts, ...rocks].slice(0, RING_N);
    }
    W.sea.setRings(rings);
    W.rings = rings;
  }
  // ── 바람에 펄럭이는 빨래와 깃발 줄: 자리만 알려 주면 고화질 섬 재질(look.mjs)이 움직인다 ──
  {
    let n = 0;
    const wp = new THREE.Vector3();
    for (const v of FLUTTER.b.value) v.set(0, 0, 0, 0);
    for (const id of IDS) {
      W.isles[id]?.group.traverse((o) => {
        const kind = o.userData?.name === 'laundry' ? 1 : o.userData?.name === 'flagline' ? 2 : 0;
        if (!kind || n >= FLUTTER_N) return;
        o.getWorldPosition(wp);
        FLUTTER.a.value[n].set(wp.x, wp.y, wp.z, o.rotation.y);
        FLUTTER.b.value[n].set(o.scale.x || 1, kind, 0, 0);
        n++;
      });
    }
    W.flutters = n;
  }

  return {
    update(dt, time) {
      updateTweens(dt);
      trip.update(dt);
      updateBoats(dt, time);
      trip.look(dt); // 탈것이 자리를 잡은 뒤에 카메라를 맞춘다
      if (W.mode() === 'high' || W.view() === 'title') updateFlyers(dt, time);
      wings.visible = gulls.visible = W.mode() === 'high' || W.view() === 'title';
      updateSmoke(dt);
      updateMotes(time);
    },
    busy: () => [...groups].some((g) => !g.locked),
    fx: { dust, sparks },
    skip,
    sail,
    trip,
    boats,
    syncBoats,
    play(name, opts = {}) {
      const body = SCENES[name];
      if (!body) {
        console.warn(`모르는 장면이에요: ${name}`);
        return Promise.resolve(false);
      }
      return run(name, (g) => body(g, opts));
    },
    reskin() {
      for (const boat of boats) applySkin(boat.obj, (boat === W.hero.onBoat ? W.skins.person : W.skins)[W.mode()]);
      trip.reskin();
    },
    // 상태가 "고쳐졌다"고 하면 도우러 온 배를 돌려보낸다
    clearHelpers(island) {
      const isle = W.isles[island];
      for (const b of isle?.helpers ?? []) removeBoat(b);
      if (isle) isle.helpers = [];
    },
    dust,
    sparks,
    dispose() {
      trip.dispose();
      wingGeo.dispose();
      wings.material.dispose();
      gulls.geometry.dispose();
      gulls.material.dispose();
      moteGeo.dispose();
      motes.material.dispose();
    },
  };
}
