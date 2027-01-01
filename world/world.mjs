// 3D 세계: 네 섬과 바다, 주인공 걷기, 배, 장면 연출. 쓰는 법은 docs/계약.md의 "3D 세계".
// 화면 느낌의 숫자는 look.mjs의 LOOK, 카메라 숫자는 아래 CAM 한곳에 있다.
import * as THREE from 'three';
import { MAT, PAL, merge, paint, at, ball, capsule, cone, torus, rbox, rngOf, lathe } from './kit.mjs';
import { COASTS, IDS as ALL, setLand, setTown, CENTER, R, GROW, heightAt, groundY, BUILD_SCALE, LAND_LINK, RAIL_LINKS, ROCKS } from './geo.mjs';
import { createPass, massifPoints } from './mountain.mjs';
import { createLook, LOOK } from './look.mjs';
import { createSea } from './sea.mjs';
import { PuffBatch, addConifer, addRoundTree, makePuffMaterial, createPuffPool, makeSwayMaterial, buildClouds } from './plants.mjs';
import { buildIsland, makeSkins, applySkin, shadows } from './isle.mjs';
import { createStage } from './stage.mjs';
import { wayBetween, STOP } from './trip.mjs';
import { loadModels } from './standins.mjs';
import { createHands } from './hands.mjs';

const CAM = {
  player: { fov: 56, back: 6.6, up: 3.4, aim: 2.01 }, // 주인공 뒤 위에서. 발이 화면 높이의 76%쯤(아래 단추 상자에 가리지 않게), 수평선은 위에서 10분의 3쯤(마을 뒤 산과 바다, 하늘이 길잡이가 된다). 2027-01-01에 눈높이를 낮춤(전: back 5.45, up 4.3, aim 2.0)
  boat: { back: 9.5, up: 7.4, aim: 2.0 }, // 배를 탔을 때는 조금 물러난다
  island: { fov: 36, pitch: 38 },
  map: { fov: 30, pitch: 55 },
  title: { fov: 36, pitch: 30, turn: 0.045 },
};
const WALK = 4.6; // 걷는 빠르기(1초에 몇 m)
const VIEWS = ['player', 'map', 'island', 'title'];
const BUBBLE = { talk: 'bubble-talk', need: 'bubble-need', heart: 'heart', sad: 'cloud', learn: 'wish-learn', health: 'wish-health', joy: 'wish-joy', work: 'wish-work', ease: 'wish-ease', lunch: 'wish-lunch', ranch: 'wish-ranch', clinic: 'wish-clinic', orchard: 'wish-orchard', garden: 'wish-garden', weave: 'wish-weave', starlab: 'wish-starlab', pool: 'wish-pool', bike: 'wish-bike', camp: 'wish-camp', hall: 'wish-hall', plaza: 'wish-plaza', library: 'wish-library', dogpark: 'wish-dogpark', wood: 'wish-wood', bus: 'wish-bus' };
// 머리 꼭대기에서 말풍선 원점까지의 틈. 꼬리가 있는 말풍선은 꼬리 끝이 머리에 닿을 듯이 붙이고, 하트와 구름은 조금 띄운다.
const BUBBLE_GAP = { talk: 0.05, need: 0.05, heart: 0.36, sad: 0.14 };
// 말풍선 크기: 가까우면 조금 작게, 멀면 크게 해서 화면에서 비슷한 크기로 보이게 한다.
const bubbleScale = (dist) => 0.8 * Math.min(2.4, Math.max(0.8, dist / 12));
// 0→1로 커지다가 살짝 넘쳤다 돌아오는 값(톡 튀어나오는 느낌)
const popIn = (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
const rad = (deg) => (deg * Math.PI) / 180;
const smooth = (t) => t * t * (3 - 2 * t);

// land: 'N'이면 네 지역 대신 1차시 '마을 만들기'의 이름 없는 새 땅 하나만 짓는다(빈 땅 여섯 칸은 setLots, 지은 뒤의 장면은 play('raise')).
// town: 1차시에 지은 마을({ 지역: lots }). 그 지역에 지은 그대로 선다(geo.mjs의 setTown).
// onIsle(지역): 섬 하나를 다 지을 때마다. 느린 기기에서는 섬 넷을 짓는 데 20초가 넘어 그동안 어디까지 왔는지 보여 준다.
// climates: 섬마다의 기후({ A: 'cold', … }). 처음부터 알려 주면 그 모습으로 짓는다. 나중에 setState로 들어온 기후가 다르면 그 섬만 다시 심는다.
export function createWorld(canvas, { look = 'auto', onReady, onIsle, hero: heroKind = 'girl', climates = null, buildScale = null, land = null, town = null } = {}) {
  const IDS = land ? [land] : ALL;
  if (!canvas || typeof canvas.getContext !== 'function') throw Object.assign(new Error('3D 화면을 그릴 곳(canvas)이 없어요.'), { code: 'no-canvas' });
  const L = createLook(canvas, look); // WebGL을 못 켜면 여기서 알기 쉬운 오류가 난다
  const { scene, camera, shared } = L;
  L.start();
  canvas.style.touchAction = 'none';
  const reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const listeners = new Map();
  const emit = (name, data) => {
    for (const fn of [...(listeners.get(name) ?? [])]) {
      try {
        fn(data);
      } catch (error) {
        console.error(error);
      }
    }
  };

  let booted = false;
  let disposed = false;
  let paused = false;
  let inputOn = true;
  let time = 0;
  let game = null;
  let home = land ?? 'A';
  let viewMode = 'title';
  let viewIsland = land ?? 'A';
  let bubbles = {};
  let targetId = null;
  const queue = [];
  const isles = {};
  const near = new Set();
  const pinned = new Set();
  const effects = new Set();
  let M;
  let sea;
  let pool;
  let stage;
  let hands = null; // 손으로 해 보는 일(양털 깎기 같은 체험)
  let skins;
  let hero;
  let far;
  let marks;
  let farDirty = true;
  let navDirty = false;

  // 카메라
  const rig = { focus: null, owner: null, shake: 0, focusK: 0, last: null, blend: null, snap: true, boatK: 0, follow: new THREE.Vector3(), dist: { island: 62, map: 190, title: 170 } };
  const want = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 40 };
  const cur = { pos: new THREE.Vector3(0, 80, 150), tgt: new THREE.Vector3(), fov: 40 };
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const size = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let holeK = 0;
  let nearK = 0;
  let fogNow = LOOK.fog.map;
  let shadowKey = '';

  const W = {
    scene, camera, effects, rig, isles, reduced, emit, ids: IDS,
    mode: () => L.mode,
    view: () => viewMode,
    game: () => game,
    home: () => home,
    now: () => time,
    ensureNear(id) {
      pinned.add(id);
      refreshNear();
    },
    releaseNear(id) {
      pinned.delete(id);
      refreshNear();
    },
    syncNear: (id) => syncNear(id),
    placeHero: (...a) => placeHero(...a),
    refreshNear: () => refreshNear(),
    dress: (group) => dress(group),
    groundAt: (id, x, z) => groundY(id, isles[id].layout.dock, x, z),
    cancelWalk: () => cancelWalk(),
    navChanged: () => {
      navDirty = true; // 걷는 곳이 바뀌었다(트럭이 서거나 떠났다). 주인공이 막힌 칸에 있으면 옆으로 옮긴다
    },
    heroWorld: () => heroWorld(new THREE.Vector3()),
    anchorOf: (id) => (isles[id] ? isles[id].target('island').anchor : targetOf(id)?.anchor?.clone() ?? null),
    shadowsDirty: () => L.staleShadow(),
    // 이야기 장면(잔치의 해 질 녘, 지진의 달밤)이 빛을 잡는 동안에는 시계가 손대지 않는다. 0으로 돌려놓으면 시계의 때로 돌아간다
    dusk: (t, when) => {
      clock.held = t > 0;
      clock.drawn = -1;
      L.dusk(t, when);
      shared.uGlow.value = LIT;
    },
  };

  // ── 시계 하나 ── 하루의 때(0 아침 … 1 해 질 녘) 하나에서 해 · 하늘빛 · 안개 · 창문 불을 함께 계산한다. 고화질만(가벼운 화면은 늘 아침)
  const LIT = shared.uGlow.value; // 불이 다 켜진 밝기. 낮에는 이것의 0.75배
  const clock = { at: 0, to: 0, held: false, drawn: -1, mode: '' };
  const eveOf = (at) => 0.6 * Math.max(0, (at - 0.25) / 0.75) ** 1.5; // 해 질 녘 빛을 얼마나 섞나: 낮 동안은 0, 하루를 마칠 때 0.6
  const lampOf = (at) => { const k = Math.min(1, Math.max(0, (at - 0.45) / 0.45)); return 0.75 + 0.25 * k * k * (3 - 2 * k); }; // 창문 불: 해가 기울면 켜진다
  function runClock(dt) {
    if (clock.held) return;
    const gap = clock.to - clock.at;
    clock.at += Math.sign(gap) * Math.min(Math.abs(gap), dt * (reduced ? 9 : gap < 0 ? 0.6 : 0.12)); // 해는 천천히 기울고(다 기우는 데 8초쯤) 아침은 빨리 온다
    const at = L.mode === 'high' ? clock.at : 0;
    if (Math.abs(at - clock.drawn) < 0.004 && clock.mode === L.mode) return;
    [clock.drawn, clock.mode] = [at, L.mode];
    L.dusk(eveOf(at));
    shared.uGlow.value = LIT * lampOf(at);
  }

  // ── 준비 ─────────────────────────────────────────────────────────────
  let clouds = null;
  let islets = null;
  let pass = null; // 지평들(A)과 대관골(C)을 잇는 산길
  const links = []; // 바다 위로 두 지역을 잇는 것: 철길 두 줄(A–B, C–D)과 다리(B–D)
  const rocks = []; // 바다의 볼거리: 바위굴, 등대, 갈매기 바위
  // 지진이 난 지역에 이어진 산길과 철길, 다리는 막힌다(고치면 함께 풀린다)
  function syncPass() {
    const quake = IDS.find((id) => isles[id]?.broken) ?? null;
    for (const link of links) {
      if (!link.setBroken(quake)) continue; // 그 지역과 이어지지 않은 길은 그대로다
      applySkin(link.group, skins[L.mode]);
      L.staleShadow();
    }
    if (!pass) return;
    if (pass.setBlocked(LAND_LINK.some((id) => isles[id]?.broken))) {
      applySkin(pass.group, skins[L.mode]);
      L.staleShadow();
    }
  }
  async function build() {
    setLand(land);
    setTown(town);
    skins = makeSkins(shared);
    const materials = { puff: makePuffMaterial(shared), wheat: makeSwayMaterial(shared, 0.1), tuft: makeSwayMaterial(shared, 0.22) };
    sea = createSea(shared);
    sea.setMode(L.mode);
    scene.add(sea.mesh);
    if (!land) {
      pass = createPass(shared, L.mode);
      applySkin(pass.group, skins[L.mode]);
      scene.add(pass.group);
      links.push(...[...RAIL_LINKS.map((_, line) => M.buildTrack?.({ line })), M.buildBridge?.()].filter(Boolean));
    }
    for (const link of links) scene.add(link.group);
    for (const rock of ROCKS) {
      const obj = M[{ light: 'buildLighthouse', gull: 'buildGullRock' }[rock.id] ?? 'buildTunnelRock']?.({ id: rock.id, puff: materials.puff });
      if (!obj) continue;
      obj.position.set(rock.x, 0, rock.z);
      scene.add(obj);
      rocks.push(obj);
    }
    skinSea();
    for (const obj of [...links.map((link) => link.group), ...rocks]) obj.traverse((node) => (node.userData.reach = 40)); // 바다 건너에 있을 때는 거친 모양으로
    const ctx = { M, shared, skins, materials, mode: () => L.mode, icon: (id) => game?.islands?.[id]?.product?.icon, climate: (id) => game?.islands?.[id]?.climate ?? climates?.[id] ?? 'mild', buildScale: buildScale ?? BUILD_SCALE, onBroken: () => syncPass() };
    for (const id of IDS) {
      const isle = (isles[id] = buildIsland(id, ctx));
      isle.setMode(L.mode);
      scene.add(isle.group);
      onIsle?.(id);
      await new Promise((ok) => setTimeout(ok, 20)); // 화면이 한 번 그려질 틈
      if (disposed) return;
    }
    clouds = buildClouds(makePuffMaterial(shared, { fog: false })); // 구름은 고화질에서만(안개에 묻히지 않는 재질)
    clouds.visible = L.mode === 'high';
    islets = buildIslets(materials.puff);
    islets.userData.setMode(L.mode);
    scene.add(clouds, islets);
    pool = createPuffPool(makePuffMaterial(shared, { soft: true }), 240);
    scene.add(pool.mesh);
    far = buildFar();
    marks = buildMarks();
    hero = buildHero();
    Object.assign(W, { M, pool, sea, skins, hero, pass });
    stage = createStage(W);
    W.fx = stage.fx;
    W.item = (name) => {
      const obj = M.buildItem(name);
      obj.traverse((o) => (o.userData.keep = true)); // 여러 곳에서 함께 쓰는 도형
      return obj;
    };
    W.skin = (obj) => {
      applySkin(obj, skins[L.mode]);
      shadows(obj, true, true);
    };
    hands = createHands(W);
    resize(true);
    placeHero(home);
    applyState();
    stage.syncBoats();
    setView(viewMode, { island: viewIsland }, true);
  }

  // 철길과 다리, 바위섬에 지금 화면(고화질·가벼운)의 재질을 입힌다
  function skinSea() {
    for (const obj of [...links.map((link) => link.group), ...rocks]) {
      applySkin(obj, skins[L.mode]);
      shadows(obj, true, true);
      // 바위섬의 솜송이 나무(sights.mjs)는 고화질에서만. 송이는 그림자를 만들지 않는다(shade가 만든다)
      for (const m of obj.children) {
        if (m.name === 'sight-leaves') m.castShadow = m.receiveShadow = false;
        if (m.name === 'sight-leaves' || m.name === 'sight-shade') m.visible = L.mode === 'high';
      }
    }
  }

  // 먼바다의 작은 섬 아홉. 가벼운 화면: 납작한 땅과 둥근 나무. 고화질: 언덕이 겹친 땅과 솜송이 숲(멀어서 큰 송이만 쓴다. 처음 쓸 때 만든다)
  function buildIslets(puff) {
    const rand = rngOf(91);
    const parts = [];
    const spots = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand() * 0.5;
      const dist = 150 + rand() * 170;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist * 0.9 - 20;
      const r = 7 + rand() * 12;
      spots.push([x, z, r]);
      parts.push(paint(at(ball(r, 2), x, -r * 0.08, z, { s: [1, 0.22 + rand() * 0.12, 0.8] }), PAL.sand[0], { top: PAL.grass[1], shade: 0.2, jitter: 0.02, seed: i + 1 }));
      const trees = 2 + Math.floor(rand() * 4);
      for (let k = 0; k < trees; k++) {
        const tr = 1.6 + rand() * 1.6;
        parts.push(paint(at(ball(tr, 1), x + (rand() - 0.5) * r, r * 0.16 + tr * 0.8, z + (rand() - 0.5) * r * 0.6), PAL.leaf[k % 4], { shade: 0.3, seed: k + 3 }));
      }
    }
    const group = new THREE.Group();
    group.name = 'islets';
    const plain = new THREE.Mesh(merge(parts), MAT.plain);
    plain.name = 'islets-plain';
    group.add(plain);
    let soft = null;
    group.userData.setMode = (mode) => {
      if (mode === 'high' && !soft) group.add((soft = softIslets(spots, puff)));
      plain.visible = mode !== 'high';
      if (soft) soft.visible = mode === 'high';
    };
    return group;
  }
  function softIslets(spots, puff) {
    const rand = rngOf(191);
    const land = [];
    const far = new PuffBatch();
    spots.forEach(([x, z, r], i) => {
      const turn = rand() * Math.PI * 2;
      // 언덕 셋 [옆으로, 앞뒤로, 반지름, 납작한 정도]: 큰 것 하나에 작은 것 둘을 기대어 놓아 한 장의 판으로 보이지 않게 한다
      const humps = [[0, 0, 1, 0.2], [0.42, 0.3, 0.56, 0.42], [-0.46, -0.22, 0.44, 0.34]].map(([a, b, k, tall]) => [x + (Math.cos(turn) * a - Math.sin(turn) * b) * r, z + (Math.sin(turn) * a + Math.cos(turn) * b) * r * 0.8, r * k, tall]);
      humps.forEach(([hx, hz, hr, tall], k) => land.push(paint(at(ball(hr, 3), hx, -hr * 0.05, hz, { s: [1, tall, 0.8] }), k ? PAL.grass[1] : PAL.sand[0], { top: PAL.grass[k ? 0 : 1], shade: 0.2, jitter: 0.03, seed: i * 3 + k + 1 })));
      const on = (px, pz) => Math.max(...humps.map(([hx, hz, hr, tall]) => -hr * 0.05 + hr * tall * Math.sqrt(Math.max(0, 1 - ((px - hx) / hr) ** 2 - ((pz - hz) / (hr * 0.8)) ** 2))));
      const count = 5 + Math.floor(rand() * 4);
      for (let k = 0; k < count; k++) {
        const a = turn + k * 2.4 + rand() * 0.6;
        const q = 0.12 + 0.5 * Math.sqrt((k + 0.3) / count);
        const [px, pz] = [x + Math.cos(a) * r * q, z + Math.sin(a) * r * q * 0.8];
        const s = (0.62 + rand() * 0.38) * (r / 12) ** 0.5;
        const bin = { solid: [], puffs: new PuffBatch(), far, tall: [] };
        if ((i + k) % 3 === 0) addConifer(bin, on, px, pz, { r: 1.5 * s, h: 6.2 * s, seed: i * 20 + k });
        else addRoundTree(bin, on, px, pz, { s, leaves: PAL.leaf, seed: i * 20 + k });
        land.push(bin.solid[0]); // 줄기만(가지는 멀어서 안 보인다)
      }
    });
    const group = new THREE.Group();
    const ground = new THREE.Mesh(merge(land), MAT.plain);
    const leaves = far.mesh(puff);
    ground.name = 'islets-land';
    leaves.name = 'islets-leaves';
    group.add(ground, leaves);
    return group;
  }

  // 먼 섬의 주민: 몸통과 머리만 있는 간단한 모양을 한 번에 그린다. 행복한 주민은 노란 점이 뜬다.
  function buildFar() {
    const count = IDS.length * 8;
    const make = (geometry, material) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };
    const body = make(paint(at(capsule(0.27, 0.62, 6), 0, 0.72, 0), '#ffffff', { shade: 0.25, jitter: 0 }), MAT.plain);
    const head = make(paint(at(ball(0.31, 1), 0, 1.52, 0), '#ffffff', { shade: 0.1, jitter: 0 }), MAT.plain);
    const heart = make(paint(at(ball(0.24, 1), 0, 2.45, 0), PAL.cloth.yellow, { shade: 0, jitter: 0 }), MAT.glow);
    body.castShadow = true;
    return { body, head, heart, m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() };
  }
  const CLOTH = [PAL.cloth.red, PAL.cloth.sky, PAL.cloth.yellow, PAL.cloth.mint, PAL.cloth.pink, PAL.cloth.white, PAL.cloth.navy];
  function updateFar() {
    const animate = viewMode !== 'player';
    if (!farDirty && !animate) return;
    const paintNow = farDirty;
    farDirty = false;
    let n = 0;
    for (const id of IDS) {
      const isle = isles[id];
      const hide = near.has(id);
      for (const r of isle.residents) {
        const i = n++;
        const hop = animate && r.happy ? Math.abs(Math.sin(time * 3.2 + i)) * 0.3 : 0;
        far.p.set(isle.group.position.x + r.spot.x, heightAt(id, r.spot.x, r.spot.z) + hop, isle.group.position.z + r.spot.z);
        far.q.setFromEuler(far.e.set(0, r.spot.ry, 0));
        far.m.compose(far.p, far.q, far.s.setScalar(hide ? 0 : 1.12));
        far.body.setMatrixAt(i, far.m);
        far.head.setMatrixAt(i, far.m);
        far.p.y += Math.sin(time * 2 + i) * 0.08;
        far.m.compose(far.p, far.q, far.s.setScalar(!hide && r.happy ? 1.3 : 0));
        far.heart.setMatrixAt(i, far.m);
        if (paintNow) {
          let hash = 0;
          for (const ch of r.type) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
          far.body.setColorAt(i, far.c.set(CLOTH[(hash + r.index) % CLOTH.length]));
          far.head.setColorAt(i, far.c.set(PAL.skin[(hash >> 3) % PAL.skin.length]));
        }
      }
    }
    for (const mesh of [far.body, far.head, far.heart]) mesh.instanceMatrix.needsUpdate = true;
    if (paintNow) {
      far.body.instanceColor.needsUpdate = true;
      far.head.instanceColor.needsUpdate = true;
    }
  }

  // 가야 할 곳을 가리키는 화살표: 통통하고 둥근 한 덩어리(끝이 원점). 옆모습을 한 바퀴 돌려 만들어 어느 쪽에서 봐도 화살표다.
  // 갈색 테두리를 두르고, 건물에 가려진 부분은 옅게 한 번 더 그린다.
  function buildArrow() {
    const H = 0.58;
    const geo = lathe([[0.001, 0], [0.035, 0.015], [0.075, 0.07], [0.215, 0.3], [0.225, 0.335], [0.205, 0.365], [0.15, 0.372], [0.115, 0.375], [0.11, 0.4], [0.11, 0.545], [0.095, 0.572], [0.05, 0.58], [0.001, 0.58]], 16);
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const low = new THREE.Color('#EE9A2E'), mid = new THREE.Color(PAL.cloth.yellow), high = new THREE.Color('#FFE89C');
    const c = new THREE.Color();
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      // 끝은 주황 쪽으로 어둡게, 위로 갈수록 밝게. 왼쪽 위에서 빛이 오는 것처럼 한쪽을 조금 더 밝힌다.
      const h = pos.getY(i) / H;
      if (h < 0.5) c.copy(low).lerp(mid, h / 0.5);
      else c.copy(mid).lerp(high, (h - 0.5) / 0.5);
      const k = 0.9 + 0.2 * Math.max(0, nor.getX(i) * -0.55 + nor.getY(i) * 0.6 + nor.getZ(i) * 0.58);
      col[i * 3] = Math.min(1, c.r * k);
      col[i * 3 + 1] = Math.min(1, c.g * k);
      col[i * 3 + 2] = Math.min(1, c.b * k);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const hull = geo.clone();
    const hp = hull.attributes.position;
    for (let i = 0; i < hp.count; i++) hp.setXYZ(i, hp.getX(i) + nor.getX(i) * 0.026, hp.getY(i) + nor.getY(i) * 0.026, hp.getZ(i) + nor.getZ(i) * 0.026);
    const rim = new THREE.Mesh(hull, new THREE.MeshBasicMaterial({ color: '#4A3214', side: THREE.BackSide, toneMapped: false }));
    const fill = new THREE.Mesh(geo, MAT.glow);
    const ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: PAL.cloth.yellow, transparent: true, opacity: 0.35, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false }));
    ghost.renderOrder = 5;
    const group = new THREE.Group();
    group.name = 'arrow';
    group.add(rim, fill, ghost);
    return group;
  }

  // 퀘스트 화살표, 바닥 고리, 눌러서 가는 곳 표시, 가벼운 화면의 주인공 그림자
  function buildMarks() {
    const yellow = { shade: 0, jitter: 0 };
    const arrow = buildArrow();
    const ring = new THREE.Mesh(paint(at(torus(0.85, 0.075, 32, 6), 0, 0, 0, { rx: Math.PI / 2 }), PAL.cloth.yellow, yellow), MAT.glow);
    const tap = new THREE.Mesh(at(torus(0.42, 0.05, 24, 6), 0, 0, 0, { rx: Math.PI / 2 }), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1c2a1c', transparent: true, opacity: 0.24, depthWrite: false }));
    for (const mesh of [arrow, ring, tap, blob]) {
      mesh.visible = false;
      mesh.traverse((node) => (node.frustumCulled = false));
      scene.add(mesh);
    }
    // 가벼운 화면에서는 주민 발밑에도 동그란 그림자를 둔다(사람 그림자를 그리지 않는 대신)
    const blobs = new THREE.InstancedMesh(blob.geometry, blob.material, 8);
    blobs.visible = false;
    blobs.frustumCulled = false;
    scene.add(blobs);
    return { arrow, ring, tap, blob, blobs, blobM: new THREE.Matrix4(), tapT: 1, hint: null };
  }

  function castPerson(group, on) {
    group.traverse((node) => {
      if (!node.isMesh) return;
      node.userData.cast ??= node.castShadow;
      node.castShadow = on && node.userData.cast;
    });
  }
  function dress(group, table = skins.person) {
    applySkin(group, table[L.mode]);
    castPerson(group, L.mode === 'high');
  }

  function buildHero() {
    const person = M.createPerson({ type: `hero-${heroKind === 'boy' ? 'boy' : 'girl'}`, island: home, look: 'high' });
    dress(person.group, skins.hero);
    scene.add(person.group);
    return { person, island: home, x: 0, z: 0, ry: Math.PI, path: null, goal: null, done: null, onBoat: null };
  }

  // ── 주인공 ───────────────────────────────────────────────────────────
  function heroWorld(out) {
    if (hero.onBoat) return out.copy(hero.person.group.position);
    const isle = isles[hero.island];
    return out.set(isle.group.position.x + hero.x, groundY(hero.island, isle.layout.dock, hero.x, hero.z), isle.group.position.z + hero.z);
  }
  function placeHero(id, x, z, ry = Math.PI) {
    const isle = isles[id];
    if (!isle) return;
    cancelWalk();
    const p = isle.layout.plaza;
    const spot = isle.nav.nearest(x ?? p.x, z ?? p.z + 1.6, 30) ?? [p.x, p.z];
    hero.island = id;
    hero.x = spot[0];
    hero.z = spot[1];
    hero.ry = ry;
    hero.onBoat = null;
    hero.person.face(ry, true);
    heroWorld(hero.person.group.position);
    if (rig.follow.distanceTo(hero.person.group.position) > 30) rig.snap = true;
    refreshNear();
  }
  function cancelWalk() {
    if (!hero) return;
    const done = hero.done;
    hero.path = null;
    hero.goal = null;
    hero.done = null;
    done?.(false);
  }
  function arrive() {
    const { goal, done } = hero;
    hero.path = null;
    hero.goal = null;
    hero.done = null;
    if (goal?.look) hero.ry = Math.atan2(goal.look[0] - hero.x, goal.look[1] - hero.z);
    if (goal?.id) emit('arrive', { target: goal.id });
    done?.(true);
  }
  function go(t, resolve) {
    cancelWalk();
    const goal = { id: t.id, look: t.look };
    const dist = Math.hypot(t.stand[0] - hero.x, t.stand[1] - hero.z);
    const here = () => {
      hero.goal = goal;
      hero.done = resolve ?? null;
      hero.path = [];
      arrive();
    };
    if (dist < 0.35) return here();
    const path = t.isle.nav.path([hero.x, hero.z], t.stand);
    if (!path) return dist < 4.5 ? here() : void resolve?.(false);
    hero.path = path;
    hero.goal = goal;
    hero.done = resolve ?? null;
  }
  function goPoint(x, z) {
    const nav = isles[hero.island].nav;
    const p = nav.nearest(x, z, 16);
    if (!p) return false;
    const path = nav.path([hero.x, hero.z], p);
    if (!path) return false;
    cancelWalk();
    hero.path = path;
    hero.goal = { id: null, look: null };
    marks.tapT = 0;
    marks.tap.position.set(isles[hero.island].group.position.x + p[0], groundY(hero.island, isles[hero.island].layout.dock, p[0], p[1]) + 0.07, isles[hero.island].group.position.z + p[1]);
    return true;
  }

  const keys = { up: false, down: false, left: false, right: false };
  const stick = { x: 0, z: 0 }; // 화면의 조이스틱. 길이 1이면 보통 걸음, 조금만 밀면 천천히
  function updateHero(dt) {
    const person = hero.person;
    if (hero.onBoat) {
      for (const foot of shared.uFoot.value) foot.z = 0;
      return void stage.trip.seat(dt); // 트럭·기차·배에 앉아 있다
    }
    const isle = isles[hero.island];
    const nav = isle.nav;
    if (navDirty) {
      navDirty = false;
      if (!nav.walkable(hero.x, hero.z)) {
        const p = nav.nearest(hero.x, hero.z, 30);
        if (p) [hero.x, hero.z] = p;
        cancelWalk();
      }
    }
    let speed = 0;
    let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || stick.x;
    let kz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) || stick.z;
    if ((kx || kz) && inputOn && viewMode === 'player' && !stage.busy()) {
      if (hero.path) cancelWalk();
      const len = Math.hypot(kx, kz);
      kx /= len;
      kz /= len;
      const step = WALK * dt * Math.min(1, len);
      const [nx, nz] = nav.slide(hero.x, hero.z, kx * step, kz * step);
      speed = Math.hypot(nx - hero.x, nz - hero.z) / (WALK * dt);
      hero.x = nx;
      hero.z = nz;
      hero.ry = Math.atan2(kx, kz);
    } else if (hero.path) {
      let left = WALK * dt;
      while (left > 0 && hero.path.length) {
        const [tx, tz] = hero.path[0];
        const d = Math.hypot(tx - hero.x, tz - hero.z);
        if (d > 1e-4) hero.ry = Math.atan2(tx - hero.x, tz - hero.z);
        if (d <= left) {
          hero.x = tx;
          hero.z = tz;
          left -= d;
          hero.path.shift();
        } else {
          hero.x += ((tx - hero.x) / d) * left;
          hero.z += ((tz - hero.z) / d) * left;
          left = 0;
        }
      }
      speed = 1;
      if (!hero.path.length) {
        arrive();
        speed = 0;
      }
    }
    heroWorld(person.group.position);
    person.face(hero.ry);
    person.update(dt, { speed: speed * 1.05 });
    const [now, late] = shared.uFoot.value; // 풀이 눕는 자리. 늦게 따라오는 자리 덕분에 지나온 풀은 천천히 일어선다
    const at = person.group.position;
    now.set(at.x, at.z, 1);
    if (Math.hypot(late.x - at.x, late.y - at.z) > 6) late.copy(now);
    late.lerp(now, 1 - Math.exp(-dt * 2.2));
  }

  // ── 대상(주민, 건물, 살필 곳) ──────────────────────────────────────────
  function parse(id) {
    if (!id) return null;
    const [kind, a, b] = String(id).split(':');
    if (kind === 'resident') {
      const isle = isles[a?.[0]];
      const index = Number(a?.slice(1)) - 1;
      return isle?.residents[index] ? { kind, isle, arg: index, id } : null;
    }
    if (kind === 'lot' || kind === 'town') return isles[a] ? { kind, isle: isles[a], arg: Number(b), id } : null;
    if (kind === 'spot') return isles[a] ? { kind, isle: isles[a], arg: b ?? 'road', id } : null;
    return isles[a] ? { kind, isle: isles[a], arg: null, id } : null;
  }
  function targetOf(id) {
    const p = parse(id);
    const t = p?.isle.target(p.kind, p.arg);
    return t ? { ...t, ...p } : null;
  }
  // 지금 섬에서 누를 수 있는 것들. 부서진 섬에서는 선착장·작업장·갈라진 길이 "살필 곳"이 된다.
  function touchables(isle) {
    const id = isle.id;
    // 주민은 몸과 머리 위(말풍선 자리) 두 군데 어디를 눌러도 된다
    const list = isle.residents.flatMap((r) => {
      const y = heightAt(id, r.spot.x, r.spot.z);
      const top = r.person?.group.userData.anchor ?? r.person?.height ?? 2;
      return [
        { id: `resident:${r.key}`, x: r.spot.x, y: y + 1.0, z: r.spot.z, r: 0.95, first: true },
        { id: `resident:${r.key}`, x: r.spot.x, y: y + top + 0.25, z: r.spot.z, r: 0.8, first: true },
      ];
    });
    for (const r of isle.guests ?? []) {
      const y = heightAt(id, r.spot.x, r.spot.z);
      list.push({ id: r.target, x: r.spot.x, y: y + 1.0, z: r.spot.z, r: 0.95, first: true }, { id: r.target, x: r.spot.x, y: y + (r.person?.height ?? 2) + 0.25, z: r.spot.z, r: 0.8, first: true });
    }
    const add = (tid, r, like = tid) => {
      const c = targetOf(like)?.centre;
      if (c) list.push({ id: tid, x: c.x - CENTER[id][0], y: c.y, z: c.z - CENTER[id][1], r });
    };
    if (land) isle.slots.forEach((slot, i) => add(`lot:${id}:${i}`, 4.4));
    else if (isle.broken) {
      add(`spot:${id}:dock`, 2.6, `dock:${id}`);
      add(`spot:${id}:workshop`, 3.2, `workshop:${id}`);
      const c = isle.layout.crack;
      list.push({ id: `spot:${id}:road`, x: c.x, y: heightAt(id, c.x, c.z) + 0.3, z: c.z, r: 1.7 });
    } else {
      add(`dock:${id}`, 2.6);
      add(`workshop:${id}`, 3.2);
    }
    if (!land) for (const slot of isle.slots) if (slot.town) add(`town:${id}:${slot.lot}`, 3.2);
    add(`board:${id}`, 1.25);
    add(`plot:${id}`, 2.9);
    if (isle.layout.truck) add(`truck:${id}`, 2.3); // 새 땅('N')에는 트럭 타는 곳과 기차역이 없다
    if (isle.layout.rail) add(`station:${id}`, 2.8);
    return list;
  }
  function pickTarget() {
    const isle = isles[hero.island];
    let best = null;
    let bestScore = Infinity;
    for (const c of touchables(isle)) {
      v1.set(isle.group.position.x + c.x, c.y, isle.group.position.z + c.z);
      if (raycaster.ray.distanceToPoint(v1) > c.r) continue;
      const score = v1.distanceTo(raycaster.ray.origin) - (c.first ? 4 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = c.id;
      }
    }
    return best;
  }
  function groundPoint() {
    const { origin, direction } = raycaster.ray;
    if (direction.y > -0.02) return null;
    const isle = isles[hero.island];
    let y = 1.1;
    for (let i = 0; i < 4; i++) {
      const t = (y - origin.y) / direction.y;
      v1.copy(direction).multiplyScalar(t).add(origin);
      y = Math.max(0, groundY(hero.island, isle.layout.dock, v1.x - isle.group.position.x, v1.z - isle.group.position.z));
    }
    return [v1.x - isle.group.position.x, v1.z - isle.group.position.z];
  }
  function tap(x, y) {
    if (!booted || paused) return;
    if (stage.skip()) return; // 장면은 눌러서 넘긴다
    if (!inputOn || viewMode !== 'player' || hero.onBoat) return;
    ndc.set((x / canvas.clientWidth) * 2 - 1, -(y / canvas.clientHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const id = pickTarget();
    if (id) return void go(targetOf(id));
    const p = groundPoint();
    if (p) goPoint(p[0], p[1]);
  }
  // 방향키로 걸을 때: 가까이 있는 대상(엔터·스페이스로 말을 건다)
  function nearbyTarget() {
    const isle = isles[hero.island];
    let best = null;
    let bestD = Infinity;
    for (const c of touchables(isle)) {
      const d = Math.hypot(c.x - hero.x, c.z - hero.z) - c.r;
      if (d < 1.9 && d < bestD) {
        bestD = d;
        best = c.id;
      }
    }
    return best;
  }

  // ── 주민과 찾아온 이웃 손님 ──────────────────────────────────────────────
  // 손님은 타는 곳 옆에 서서 기다리는 이웃 지역 사람이다. 주민과 같은 꼴(spot, person, bubble)이라 옷 입히기, 말풍선, 몸짓을 함께 쓴다.
  const people = (isle) => (isle.guests?.length ? isle.residents.concat(isle.guests) : isle.residents);
  // 타는 곳에서 조금 떨어진 빈자리. 길동무 두리(1.25m 곁)와 겹치지 않게 2.3m부터 찾는다
  function guestSpot(isle, t, taken) {
    const [sx, sz] = t.stand;
    const a = Math.atan2(t.look[0] - sx, t.look[1] - sz);
    for (const far of [2.3, 3, 3.7]) for (const turn of [-1.45, 1.45, -2.3, 2.3, 3.14, -0.8, 0.8]) {
      const x = sx + Math.sin(a + turn) * far;
      const z = sz + Math.cos(a + turn) * far;
      if (isle.nav.walkable(x, z) && taken.every((p) => Math.hypot(p[0] - x, p[1] - z) > 1.15)) return [x, z];
    }
    return isle.nav.nearest(sx + 1.6, sz + 1.6, 8) ?? [sx + 1.6, sz];
  }
  // list: [{ from: 'B', target: 'station:A', type: 'girl', done: false }]. done이면 사 간 손님(하트), 아니면 기다리는 손님(느낌표)
  function setGuests(list) {
    const old = new Map();
    for (const id of IDS) {
      for (const r of isles[id].guests ?? []) old.set(r.target + r.key, r);
      isles[id].guests = [];
    }
    for (const gst of list ?? []) {
      const party = gst.target.startsWith('feast:') && isles[gst.target.slice(6)]; // 잔치에 온 이웃은 광장 양옆에 선다
      const c = party ? party.layout.plaza : null;
      const t = party ? { isle: party, stand: [c.x, c.z + 1.4] } : targetOf(gst.target);
      if (!t?.stand) continue;
      const isle = t.isle;
      const key = `guest:${gst.from}`;
      let r = old.get(gst.target + key);
      if (r?.type === gst.type) old.delete(gst.target + key);
      else {
        const [x, z] = party ? [[c.x - 3.9, c.z + 0.5], [c.x + 3.8, c.z + 0.4], [c.x - 5, c.z + 2.1]][gst.place] : guestSpot(isle, t, isle.guests.map((o) => [o.spot.x, o.spot.z]));
        r = { key, index: 8 + isle.guests.length, home: gst.from, target: gst.target, spot: { x, z, ry: Math.atan2(t.stand[0] - x, t.stand[1] - z) }, type: gst.type, person: null, bubble: null, bubbleKind: null, hop: 0 };
      }
      r.happy = gst.done ? 1 : 0;
      r.mark = gst.mark ?? (gst.done ? 'heart' : 'need');
      isle.guests.push(r);
    }
    for (const r of old.values()) {
      const isle = isles[r.target.split(':')[1]];
      if (r.person) isle.group.remove(r.person.group);
      setBubble(isle, r, null);
    }
    for (const id of near) syncNear(id);
  }
  function ensurePerson(isle, r) {
    if (r.person && r.person.group.userData.madeAs === r.type) return;
    if (r.person) isle.group.remove(r.person.group);
    r.person = M.createPerson({ type: r.type, island: r.home ?? isle.id, look: 'high', trip: r.home && PAL.island[r.home] });
    r.person.group.userData.madeAs = r.type;
    r.person.group.position.set(r.spot.x, heightAt(isle.id, r.spot.x, r.spot.z), r.spot.z);
    r.person.face(r.spot.ry, true);
    dress(r.person.group);
  }
  function setBubble(isle, r, kind) {
    if (r.bubbleKind === kind) return;
    if (r.bubble) {
      isle.group.remove(r.bubble);
      effects.delete(r.bubble);
    }
    r.bubble = null;
    r.bubbleKind = kind;
    if (!kind || !BUBBLE[kind]) return;
    const obj = M.buildEffect(BUBBLE[kind]);
    applySkin(obj, skins.person[L.mode]);
    shadows(obj, false, false);
    obj.scale.setScalar(0.8);
    if (obj.userData?.billboard !== false) effects.add(obj);
    isle.group.add(obj);
    r.bubble = obj;
    r.bubbleAt = time;
  }
  function syncNear(id) {
    const isle = isles[id];
    if (!isle || !near.has(id)) return;
    for (const r of people(isle)) {
      ensurePerson(isle, r);
      if (!r.person.group.parent) isle.group.add(r.person.group);
      r.person.setMood?.(r.happy ? 'happy' : isle.broken ? 'sad' : 'calm');
      setBubble(isle, r, r.mark ?? bubbles[r.key] ?? null);
    }
  }
  function refreshNear() {
    if (!hero) return;
    const wanted = new Set(pinned);
    if (viewMode === 'player' && !rig.trip?.left) wanted.add(hero.island); // 멀리 떠나온 지역은 거친 모양으로
    if (viewMode === 'island') wanted.add(viewIsland);
    for (const id of IDS) {
      const isle = isles[id];
      if (wanted.has(id)) {
        near.add(id);
        syncNear(id);
      } else if (near.has(id)) {
        near.delete(id);
        for (const r of people(isle)) {
          if (r.person) isle.group.remove(r.person.group);
          setBubble(isle, r, null);
        }
      }
    }
    for (const id of IDS) isles[id].setFar(!near.has(id));
    pass?.setFar(!(rig.trip?.way === 'road' || LAND_LINK.some((id) => near.has(id))));
    farDirty = true;
    L.staleShadow();
  }
  // 주민이 제 발로 간다(취임식에 모이고 흩어질 때): 잠깐 돌아보고, 천천히 출발해 빨라졌다가, 다 와서 늦추며 멈춘다.
  // run: { path 지날 자리들, to 설 자리, top 가장 빠를 때(m/s), wait 돌아보는 시간, done 닿았을 때 }. 돌려주는 값: 지금 빠르기
  function runOn(r, dt) {
    const q = r.run;
    if ((q.wait -= dt) > 0) {
      r.spot = { ...r.spot, ry: Math.atan2(q.to.x - r.spot.x, q.to.z - r.spot.z) };
      return 0;
    }
    let { x, z } = r.spot;
    const next = (i) => (i ? q.path[i - 1] : [x, z]);
    const rest = q.path.reduce((sum, p, i) => sum + Math.hypot(p[0] - next(i)[0], p[1] - next(i)[1]), 0);
    q.v = Math.min(q.top, (q.v ?? 0) + dt * 6, Math.sqrt(9 * rest) + 0.2);
    let ry = r.spot.ry;
    for (let left = q.v * dt; left > 0 && q.path.length; ) {
      const [dx, dz] = [q.path[0][0] - x, q.path[0][1] - z];
      const d = Math.hypot(dx, dz);
      if (d > 0.02) ry = Math.atan2(dx, dz);
      const k = d > left ? left / d : 1;
      [x, z] = [x + dx * k, z + dz * k];
      left -= d;
      if (k === 1) q.path.shift();
    }
    r.spot = q.path.length ? { ...r.spot, x, z, ry } : q.to;
    r.person.group.position.x = r.spot.x;
    r.person.group.position.z = r.spot.z;
    L.staleShadow();
    if (q.path.length) return q.v;
    r.run = null;
    q.done?.();
    return 0;
  }
  function updateResidents(dt) {
    for (const id of near) {
      const isle = isles[id];
      for (const r of people(isle)) {
        const p = r.person;
        if (!p) continue;
        // 카메라 코앞에 선 사람은 뒤통수로 화면을 가린다. 주인공보다 0.85m 넘게 카메라 쪽에 선 사람을 감춘다
        const inWay = viewMode === 'player' && Math.hypot(camera.position.x - isle.group.position.x - r.spot.x, camera.position.z - isle.group.position.z - r.spot.z) < CAM.player.back - 0.85;
        p.group.visible = !inWay;
        const pace = r.run ? runOn(r, dt) : 0;
        const y = heightAt(id, r.spot.x, r.spot.z);
        p.group.position.y = y + (r.hop ?? 0);
        let yaw = r.spot.ry;
        if (!pace && id === hero.island && !hero.onBoat && viewMode === 'player') {
          const dx = hero.x - r.spot.x;
          const dz = hero.z - r.spot.z;
          const d = Math.hypot(dx, dz);
          if (d < 5) yaw = Math.atan2(dx, dz);
          if (d < 3.4 && !r.greeted) {
            r.greeted = true;
            p.play?.('wave');
          } else if (d > 7.5) r.greeted = false;
        }
        p.face(yaw);
        p.update(dt, { speed: pace / WALK });
        if (r.bubble) {
          // 머리 꼭대기 바로 위에 붙인다(예전에는 머리 반 개만큼 떠서 뒤에 선 다른 주민의 것처럼 보였다)
          const head = p.height ?? (p.group.userData.anchor ?? 1.9) - 0.28;
          const g = isle.group.position;
          const top = p.group.position.y + head;
          const dist = Math.hypot(camera.position.x - g.x - r.spot.x, camera.position.y - g.y - top, camera.position.z - g.z - r.spot.z);
          const age = time - (r.bubbleAt ?? -9);
          const pop = reduced || age >= 0.32 ? 1 : popIn(Math.max(0, age) / 0.32); // 새로 뜰 때 톡 튀어나온다
          r.bubble.scale.setScalar(bubbleScale(dist) * pop);
          r.bubble.position.set(r.spot.x, top + (BUBBLE_GAP[r.bubbleKind] ?? 0.1) + (reduced ? 0 : Math.sin(time * 2.2 + r.index) * 0.035), r.spot.z);
          r.bubble.visible = !inWay && time >= (r.cheerUntil ?? 0); // 큰 하트가 뜨는 동안에는 작은 말풍선을 감춘다
        }
      }
    }
  }

  // ── 상태 반영 ─────────────────────────────────────────────────────────
  function syncBroken() {
    if (!game) return;
    for (const id of IDS) {
      const isle = isles[id];
      const broken = !!game.quake && game.quake.island === id && !game.quake.fixed;
      if (isle.force) {
        // 장면이 먼저 보여 준 모습은 상태가 따라올 때까지(길어도 8초) 그대로 둔다
        if ((isle.force === 'broken') === broken) isle.force = null;
        else {
          isle.forceSeen ??= time;
          if (time - isle.forceSeen > 8) isle.force = null;
        }
      }
      if (!isle.force) {
        isle.forceSeen = undefined;
        if (isle.broken !== broken) {
          isle.setBroken(broken);
          if (!broken) stage.clearHelpers(id);
          navDirty = true;
          syncNear(id);
          L.staleShadow();
        }
      }
    }
  }
  function applyState() {
    if (!game?.islands) return;
    for (const id of IDS) {
      const isle = isles[id];
      const land = game.islands[id];
      if (!land) continue;
      if (isle.setProduct(land.product?.icon)) L.staleShadow(); // 작업장에 놓인 물건은 그 섬의 물건을 따른다
      if (isle.setClimate(land.climate ?? climates?.[id] ?? 'mild')) L.staleShadow(); // 기후가 바뀌면 땅빛과 나무를 다시 입힌다
      const least = time < (isle.leastUntil ?? 0) ? isle.least : null;
      const factories = Math.max(Math.min(2, land.factories | 0), least?.factory ?? 0);
      const labs = Math.max(Math.min(1, land.labs | 0), least?.lab ?? 0);
      for (const slot of isle.slots) {
        if (!slot.what) continue; // 새 땅의 빈 땅은 setLots가 맡는다
        const on = slot.what === 'factory' ? slot.index < factories : labs > 0;
        if (on && !slot.obj) {
          isle.buildSlot(slot.index);
          navDirty = true;
        } else if (!on && slot.obj) {
          isle.clearSlot(slot.index);
          navDirty = true;
        }
      }
      (land.residents ?? []).forEach((s, i) => {
        const r = isle.residents[i];
        if (!r) return;
        r.met = !!s.met;
        r.happy = s.happy ? 1 : 0;
        if (s.type && s.type !== r.type) r.type = s.type;
      });
    }
    syncBroken();
    for (const id of near) syncNear(id);
    stage.syncBoats();
    farDirty = true;
    L.staleShadow();
  }

  // ── 화살표와 고리 ──────────────────────────────────────────────────────
  function updateMarks(dt) {
    const t = targetId ? targetOf(targetId) : null;
    const show = !!t && !hero.onBoat && !hands?.on && (viewMode === 'player' || viewMode === 'island');
    marks.arrow.visible = show;
    marks.ring.visible = show && viewMode === 'player';
    if (show) {
      const far2 = Math.max(1, camera.position.distanceTo(t.anchor) / 15);
      const res = t.kind === 'resident' ? t.isle.residents[t.arg] : null;
      let lift = 0.15;
      marks.arrow.position.copy(t.anchor);
      if (res?.person) {
        // 주민을 가리킬 때: 말풍선이 있으면 말풍선 바로 위, 없으면 머리 바로 위
        const g = t.isle.group.position;
        const head = res.person.group.position.y + (res.person.height ?? 1.6);
        const bub = res.bubble?.visible ? res.bubble : null;
        marks.arrow.position.set(g.x + res.spot.x, g.y + (bub ? bub.position.y + (bub.userData.anchor ?? 1) * bub.scale.y : head), g.z + res.spot.z);
        lift = bub ? 0.1 : 0.12;
      }
      // 섬 전체를 볼 때는 사람이 작게 보이므로 조금 더 키운다
      const size = Math.min(viewMode === 'island' ? 4.5 : 3, far2);
      // 부드럽게 위아래로 뜨고(1.2초에 한 번), 내려올 때 살짝 눌렸다 펴진다. 돌리지 않는다.
      const beat = reduced ? 0 : time * 5.2;
      marks.arrow.position.y += lift + (reduced ? 0 : 0.1 * size * (0.5 - 0.5 * Math.cos(beat)));
      const squash = reduced ? 0 : Math.sin(beat - 0.6);
      marks.arrow.scale.set(size * (1 - 0.03 * squash), size * (1 + 0.06 * squash), size * (1 - 0.03 * squash));
      const g = t.isle.group.position;
      const at2 = t.kind === 'resident' ? t.look : t.stand ?? t.look;
      marks.ring.position.set(g.x + at2[0], groundY(t.isle.id, t.isle.layout.dock, at2[0], at2[1]) + 0.09, g.z + at2[1]);
      marks.ring.scale.setScalar(1 + 0.1 * Math.sin(time * 4));
    }
    if (marks.tapT < 1) {
      marks.tapT = Math.min(1, marks.tapT + dt / 0.55);
      marks.tap.visible = marks.tapT < 1 && viewMode === 'player';
      marks.tap.scale.setScalar(0.5 + marks.tapT * 1.1);
      marks.tap.material.opacity = 0.9 * (1 - marks.tapT);
    }
    marks.blob.visible = L.mode === 'light' && !hero.onBoat && viewMode !== 'map' && viewMode !== 'title';
    if (marks.blob.visible) marks.blob.position.copy(hero.person.group.position).y += 0.04;
    const blobIsle = L.mode !== 'light' ? null : viewMode === 'player' ? isles[hero.island] : viewMode === 'island' ? isles[viewIsland] : null;
    marks.blobs.visible = !!blobIsle;
    if (blobIsle) {
      let n = 0;
      for (const r of blobIsle.residents) {
        if (!r.person || n >= 8) continue;
        const g = blobIsle.group.position;
        marks.blobs.setMatrixAt(n++, marks.blobM.makeTranslation(g.x + r.spot.x, g.y + heightAt(blobIsle.id, r.spot.x, r.spot.z) + 0.04, g.z + r.spot.z));
      }
      marks.blobs.count = n;
      marks.blobs.instanceMatrix.needsUpdate = true;
    }
  }

  // ── 카메라 ───────────────────────────────────────────────────────────
  const fitCam = new THREE.PerspectiveCamera();
  function fitDist(fov, pitch, pts, tgt, yaw = 0) {
    fitCam.fov = fov;
    fitCam.aspect = camera.aspect;
    fitCam.updateProjectionMatrix();
    let lo = 15;
    let hi = 900;
    for (let i = 0; i < 20; i++) {
      const d = (lo + hi) / 2;
      fitCam.position.set(tgt.x + Math.sin(yaw) * Math.cos(pitch) * d, tgt.y + Math.sin(pitch) * d, tgt.z + Math.cos(yaw) * Math.cos(pitch) * d);
      fitCam.lookAt(tgt);
      fitCam.updateMatrixWorld();
      const ok = pts.every((p) => {
        v3.copy(p).project(fitCam);
        return Math.abs(v3.x) < 0.94 && v3.y < 0.86 && v3.y > -0.93;
      });
      if (ok) hi = d;
      else lo = d;
    }
    return hi;
  }
  function ringPoints(cx, cz, r) {
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r), new THREE.Vector3(cx + Math.cos(a) * r * 0.8, 7, cz + Math.sin(a) * r * 0.8));
    }
    return pts;
  }
  function refit() {
    // 마을의 지붕 높이와 새 해안선의 모래사장·절벽 끝까지 담는다
    const coast = Object.values(COASTS).flatMap((C) => Array.from({ length: Math.ceil(C.n / 14) }, (_, i) => new THREE.Vector3(C.x[i * 14] + C.nx[i * 14] * 3, 0, C.z[i * 14] + C.nz[i * 14] * 3)));
    const all = [...IDS.flatMap((id) => ringPoints(CENTER[id][0], CENTER[id][1], R + 3)), ...coast];
    // 지도 보기: 대관골 뒤 산의 봉우리까지 담는다. 보는 곳을 뒤로(-z) 옮겨 가며 가장 가까이에서 다 보이는 자리를 고른다(덜 물러나게)
    const wide = [...all, ...massifPoints()];
    rig.dist.map = Infinity;
    for (let z = 3; z >= -15; z -= 1.5) {
      const d = fitDist(CAM.map.fov, rad(CAM.map.pitch), wide, v2.set(0, 0, z));
      if (d < rig.dist.map - 0.01) {
        rig.dist.map = d;
        rig.mapAim = z;
      }
    }
    rig.dist.title = Math.max(fitDist(CAM.title.fov, rad(CAM.title.pitch), all, v2.set(0, 0, 0), 0), fitDist(CAM.title.fov, rad(CAM.title.pitch), all, v2.set(0, 0, 0), Math.PI / 2)) * 0.9;
    rig.dist.island = fitDist(CAM.island.fov, rad(CAM.island.pitch), ringPoints(0, 0, R + 4.5), v2.set(0, 1.2, 1.5));
  }
  function desired(out) {
    if (viewMode === 'player') {
      rig.boatK += ((hero.onBoat ? 1 : 0) - rig.boatK) * 0.06;
      const k = smooth(Math.min(1, Math.max(0, rig.boatK)));
      const f = rig.follow;
      const low = (innerHeight <= 430 && camera.aspect > 1.5 ? 1 : 0) * (1 - k); // 납작한 폰: 아래 상자가 주인공 몸을 덮지 않게 조금 물러나 내려다본다
      const say = low * (rig.lift ?? 0); // 말하는 창이 뜬 동안에는 더 높이서 본다. 앞에 선 사람의 머리가 화면을 가리지 않는다
      out.pos.set(f.x, f.y + CAM.player.up + low * 0.3 + say * 0.9 + (CAM.boat.up - CAM.player.up) * k, f.z + CAM.player.back + low * 1.0 + (CAM.boat.back - CAM.player.back) * k);
      out.tgt.set(f.x, f.y + CAM.player.aim - low * 0.75 - say * 0.55 + (CAM.boat.aim - CAM.player.aim) * k, f.z);
      out.fov = CAM.player.fov;
    } else if (viewMode === 'island') {
      const [x, z] = CENTER[viewIsland];
      const p = rad(CAM.island.pitch);
      // 새 땅은 지은 마을만 화면 왼쪽에 담는다(오른쪽에는 닮은 지역 카드가 선다)
      const d = rig.dist.island * (land ? 0.82 : 1);
      const cx = land ? x + d * 0.16 : x;
      const cz = land ? z - 5 : z;
      out.tgt.set(cx, 1.2, cz + 1.5);
      out.pos.set(cx, 1.2 + Math.sin(p) * d, cz + 1.5 + Math.cos(p) * d);
      out.fov = CAM.island.fov;
    } else if (viewMode === 'map') {
      const p = rad(CAM.map.pitch);
      const aim = rig.mapAim ?? 3;
      out.tgt.set(0, 0, aim);
      out.pos.set(0, Math.sin(p) * rig.dist.map, aim + Math.cos(p) * rig.dist.map);
      out.fov = CAM.map.fov;
    } else {
      const p = rad(CAM.title.pitch);
      const a = 0.45 + (reduced ? 0 : time * CAM.title.turn);
      out.tgt.set(0, 0, 0);
      out.pos.set(Math.sin(a) * Math.cos(p) * rig.dist.title, Math.sin(p) * rig.dist.title, Math.cos(a) * Math.cos(p) * rig.dist.title);
      out.fov = CAM.title.fov;
    }
  }
  function updateCamera(dt) {
    heroWorld(v1);
    if (rig.snap) rig.follow.copy(v1);
    else rig.follow.lerp(v1, 1 - Math.exp(-dt * 7));
    rig.snap = false;
    desired(want);
    if (rig.blend) {
      rig.blend.t = Math.min(1, rig.blend.t + dt / rig.blend.dur);
      const k = smooth(rig.blend.t);
      cur.pos.lerpVectors(rig.blend.pos, want.pos, k);
      cur.tgt.lerpVectors(rig.blend.tgt, want.tgt, k);
      cur.fov = rig.blend.fov + (want.fov - rig.blend.fov) * k;
      if (rig.blend.t >= 1) rig.blend = null;
    } else {
      cur.pos.copy(want.pos);
      cur.tgt.copy(want.tgt);
      cur.fov = want.fov;
    }
    // 장면이 잠깐 가까이 보여 줄 때
    if (rig.focus) rig.last = rig.focus;
    rig.focusK += ((rig.focus ? 1 : 0) - rig.focusK) * (1 - Math.exp(-dt * 4.5));
    v2.copy(cur.pos);
    v3.copy(cur.tgt);
    let fov = cur.fov;
    if (rig.last && rig.focusK > 0.003) {
      const k = smooth(rig.focusK);
      v2.lerp(rig.last.pos, k);
      v3.lerp(rig.last.tgt, k);
      fov += (rig.last.fov - fov) * k;
    }
    // 이웃에 가는 길의 카메라(trip.mjs)
    const ride = viewMode === 'player' ? rig.trip : null;
    if (ride && ride.k > 0) {
      const k = smooth(ride.k);
      v2.lerp(ride.pos, k);
      v3.lerp(ride.tgt, k);
      fov += (ride.fov - fov) * k;
    }
    if (rig.shake > 0) {
      v2.x += Math.sin(time * 47) * rig.shake * 0.5;
      v2.y += Math.sin(time * 61) * rig.shake * 0.35;
    }
    camera.position.copy(v2);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // 납작한 폰에서 말하는 창이 아래를 덮는 동안에는 장면을 위로 올린다: 말하는 사람과 짓는 건물이 창 위에 보이게
    const up = viewMode === 'player' && !(ride?.k > 0.3) && document.body.classList.contains('talking') ? (innerHeight <= 430 && camera.aspect > 1.5 ? (document.body.classList.contains('crowd') ? 0.15 : 1) : 0.6) : 0; // crowd: 취임식처럼 주민이 앞에 둘러서 있으면 덜 올린다(머리가 잘린다). 큰 화면에서도 말하는 창이 주인공의 머리를 덮지 않게 조금 올린다
    rig.lift = (rig.lift ?? 0) + (up - (rig.lift ?? 0)) * (1 - Math.exp(-dt * 6));
    const feast = viewMode === 'title' && document.querySelector('.board.k-end') ? 1 : 0; // 끝 화면은 오른쪽이 판이다. 네 지역을 왼쪽 빈자리로 옮긴다
    if (feast) camera.setViewOffset(camera.aspect * 100, 100, camera.aspect * 27, innerHeight <= 430 ? 16 : 0, camera.aspect * 100, 100);
    else if (rig.lift > 0.003) camera.setViewOffset(camera.aspect * 100, 100, 0, 20 * rig.lift, camera.aspect * 100, 100);
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.lookAt(v3);
    camera.updateMatrixWorld();
    // 안개와 그림자 범위는 보는 방식에 맞춘다
    const fogWant = ride?.fog ?? (viewMode === 'player' ? LOOK.fog.player : viewMode === 'island' ? LOOK.fog.island : LOOK.fog.map);
    fogNow += (fogWant - fogNow) * (1 - Math.exp(-dt * (ride ? 1.6 : 3)));
    L.setFog(fogNow, ride?.air);
    L.setRush(ride?.rush ?? 0, ride?.head);
    let sx = 0;
    let sz = 0;
    let sr = 92 * GROW;
    if (ride && hero.onBoat) {
      // 하늘 높이 떴을 때(ride.all)는 네 지역을 다 담는 넓은 범위 그대로 둔다
      if (!ride.all) {
        sx = ride.sx;
        sz = ride.sz;
        sr = 32;
      }
    } else if (viewMode === 'player' || viewMode === 'island') {
      let bestD = Infinity;
      for (const id of IDS) {
        const d = viewMode === 'island' ? (id === viewIsland ? 0 : 1) : Math.hypot(CENTER[id][0] - rig.follow.x, CENTER[id][1] - rig.follow.z);
        if (d < bestD) {
          bestD = d;
          sx = CENTER[id][0];
          sz = CENTER[id][1];
        }
      }
      sr = R + 10;
    }
    const key = `${sx}|${sz}|${sr}`;
    if (key !== shadowKey) {
      shadowKey = key;
      L.fitShadow(sx, sz, sr);
    }
  }
  // 큰 나무나 건물이 주인공을 가리면 그 자리만 동그랗게 비운다. 카메라가 그 속에 들어가거나 바짝 붙으면 가까운 쪽을 통째로 비운다
  function updateHole(dt) {
    let hit = false;
    let close = false;
    // 이웃에 가는 길에는 탈것 앞을 가리는 나무와 바위를 늘 동그랗게 비운다
    const ride = viewMode === 'player' && hero.onBoat && rig.trip?.k > 0.5 ? hero.onBoat.obj : null;
    if (ride) hit = rig.trip.hole;
    else if (viewMode === 'player' && !hero.onBoat && !rig.focus) {
      const isle = isles[hero.island];
      const g = isle.group.position;
      const hx = hero.person.group.position.x;
      const hy = hero.person.group.position.y + 1.1;
      const hz = hero.person.group.position.z;
      const c = camera.position;
      const vx = hx - c.x;
      const vz = hz - c.z;
      const len2 = vx * vx + vz * vz || 1;
      const look = (t) => {
        const tx = g.x + t.x;
        const tz = g.z + t.z;
        if (!close && Math.hypot(c.x - tx, c.z - tz) < t.r + (t.room ?? 0.9) && c.y < t.top + 0.9 && c.y > (t.bottom ?? 0) - 1) close = true;
        const u = ((tx - c.x) * vx + (tz - c.z) * vz) / len2;
        if (hit || u <= 0.03 || u >= 0.94) return;
        if (Math.hypot(c.x + vx * u - tx, c.z + vz * u - tz) > t.r + 0.45) return;
        const y = c.y + (hy - c.y) * u;
        if (y < t.top + 0.5 && y > (t.bottom ?? 0) - 0.5) hit = true;
      };
      isle.tall.forEach(look);
      for (const b of stage.boats) if (b.at === hero.island) look({ x: b.x - g.x, z: b.z - g.z, r: 1.5, top: 4.6 }); // 매어 둔 배의 돛
      for (const t of stage.parkedTrucks()) if (t.at === hero.island) look({ x: t.x - g.x, z: t.z - g.z, r: 1.6, top: t.obj.position.y + 2.4 }); // 세워 둔 트럭
    }
    holeK += ((hit ? 1 : 0) - holeK) * (1 - Math.exp(-dt * 9));
    nearK += ((close ? 1 : 0) - nearK) * (1 - Math.exp(-dt * 6));
    shared.uNear.value = rig.trip?.k > 0.5 && viewMode === 'player' ? rig.trip.near : nearK < 0.02 ? 0 : 4.9 * nearK; // 주인공은 6m쯤 떨어져 있어서 지워지지 않는다
    const hole = shared.uHole.value;
    if (holeK < 0.02) {
      hole.z = 0;
      return;
    }
    L.bufferSize(size);
    if (ride) {
      v1.copy(ride.position).y += 1;
      const d = v1.distanceTo(camera.position);
      v2.copy(camera.position).sub(v1).normalize().multiplyScalar(Math.min(2.6, d * 0.4)).add(v1).project(camera);
      v1.project(camera);
      hole.set((v1.x * 0.5 + 0.5) * size.x, (v1.y * 0.5 + 0.5) * size.y, ((size.y * 1.3) / d / Math.tan(rad(camera.fov) / 2)) * holeK, v2.z * 0.5 + 0.5);
      return;
    }
    v1.copy(hero.person.group.position);
    v1.y += 1.05;
    v2.copy(camera.position).sub(v1).normalize().multiplyScalar(0.9).add(v1).project(camera);
    v1.project(camera);
    hole.set((v1.x * 0.5 + 0.5) * size.x, (v1.y * 0.5 + 0.5) * size.y, size.y * 0.2 * holeK, v2.z * 0.5 + 0.5);
  }

  function setView(name, { island } = {}, now = false) {
    if (!VIEWS.includes(name)) return;
    if (island && isles[island]) {
      if (name === 'player') {
        if (!hero.onBoat && !stage.busy() && hero.island !== island) placeHero(island);
      } else viewIsland = island;
    }
    const changed = name !== viewMode || name === 'island';
    viewMode = name;
    if (changed || now) {
      rig.blend = now || reduced ? null : { t: 0, dur: 1.15, pos: camera.position.clone(), tgt: cur.tgt.clone(), fov: camera.fov };
      if (name === 'player') rig.snap = true;
      rig.focus = null;
      L.setFocus(name === 'player' ? 0.32 : 0.5);
      if (now) fogNow = name === 'player' ? LOOK.fog.player : name === 'island' ? LOOK.fog.island : LOOK.fog.map;
    }
    refreshNear();
  }

  // ── 고화질 / 가벼운 화면 ────────────────────────────────────────────────
  function applyMode() {
    sea.setMode(L.mode);
    if (clouds) clouds.visible = L.mode === 'high';
    islets?.userData.setMode(L.mode);
    if (pass) {
      pass.setMode(L.mode);
      applySkin(pass.group, skins[L.mode]);
    }
    skinSea();
    for (const id of IDS) {
      const isle = isles[id];
      isle.setMode(L.mode);
      for (const r of people(isle)) {
        if (r.person) dress(r.person.group);
        if (r.bubble) applySkin(r.bubble, skins.person[L.mode]);
      }
    }
    dress(hero.person.group, skins.hero);
    stage.reskin();
    hands.reskin();
    shadowKey = '';
    L.staleShadow();
  }
  function setLook(next, reason = 'asked') {
    const wantMode = next === 'high' ? 'high' : 'light';
    if (wantMode === L.mode) return;
    L.setMode(wantMode);
    applyMode();
    emit('look', { look: L.mode, reason });
  }

  // ── 돌리기 ───────────────────────────────────────────────────────────
  let raf = 0;
  let last = 0;
  let fps = 0;
  let fpsN = 0;
  let fpsT = 0;
  let autoT = 0;
  let autoN = 0;
  let slow = 0; // 이어서 느렸던 초
  let autoDone = look === 'high' || look === 'light';
  let slowTick = 0;
  function tick(dt) {
    time += dt;
    shared.uTime.value = time;
    stage.update(dt, time);
    hands.update(dt);
    updateHero(dt);
    updateResidents(dt);
    updateFar();
    for (const id of IDS) for (const fn of isles[id].tickers) fn(dt, time);
    pool.update(dt);
    updateCamera(dt);
    sea.follow(camera);
    runClock(dt);
    updateMarks(dt);
    updateHole(dt);
    for (const obj of effects) obj.quaternion.copy(camera.quaternion);
    slowTick += dt;
    if (slowTick > 1) {
      slowTick = 0;
      syncBroken();
      if (game) {
        for (const id of IDS) if (isles[id].leastUntil && time > isles[id].leastUntil) {
          isles[id].leastUntil = 0;
          applyState();
        }
      }
    }
  }
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000;
    last = now;
    if (paused || document.hidden) return;
    // 느린 기기에서도 걷는 빠르기가 같게, 밀린 시간은 잘게 나누어 따라잡는다(많아야 0.25초)
    for (let left = Math.min(0.25, Math.max(0.001, real)); left > 0.0005; left -= 0.05) tick(Math.min(0.05, left));
    L.render(Math.min(0.05, real));
    fpsN++;
    fpsT += real;
    if (fpsT >= 0.5) {
      fps = fpsN / fpsT;
      fpsN = 0;
      fpsT = 0;
    }
    // 언제든 4초 이어서 느리면(초당 25장 아래) 가벼운 화면으로 바꾼다(look을 정해 주지 않았을 때만)
    if (!autoDone && real < 1) {
      autoT += real;
      autoN++;
      if (autoT >= 1) {
        slow = autoN / autoT < 25 ? slow + 1 : 0;
        autoT = autoN = 0;
        if (L.mode === 'high' && slow >= 4) {
          autoDone = true;
          setLook('light', 'slow');
        }
      }
    }
  }

  function resize(force = false) {
    const w = canvas.clientWidth || canvas.width || 1;
    const h = canvas.clientHeight || canvas.height || 1;
    L.bufferSize(size);
    if (!force && Math.abs(w - resize.w) < 1 && Math.abs(h - resize.h) < 1) return;
    resize.w = w;
    resize.h = h;
    L.resize(w, h);
    if (booted || force) refit();
    if (paused && booted) { // 크기가 바뀌면 그림판이 지워지는데 멈춘 동안에는 다시 그리는 이가 없다
      tick(0.001);
      L.render(0);
    }
  }

  // ── 누르기와 글쇠 ──────────────────────────────────────────────────────
  let press = null;
  // 체험하는 동안에는 손끝을 모두 체험이 받는다
  const touch = (e, phase) => {
    ndc.set((e.offsetX / canvas.clientWidth) * 2 - 1, -(e.offsetY / canvas.clientHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    hands.point(raycaster.ray, phase);
  };
  const onMove = (e) => {
    if (hands?.on && !paused) touch(e, e.buttons ? 'drag' : 'hover');
  };
  const onDown = (e) => {
    if (e.button > 0) return;
    if (hands?.on) {
      if (paused) return;
      canvas.setPointerCapture?.(e.pointerId); // 아래 말풍선 위로 지나가도 계속 끌린다
      return touch(e, 'down');
    }
    press = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  };
  const onUp = (e) => {
    if (hands?.on) return touch(e, 'up');
    if (!press || press.id !== e.pointerId) return;
    const quick = performance.now() - press.t < 700 && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 14;
    press = null;
    if (quick) tap(e.offsetX, e.offsetY); // 캔버스 안의 자리라서 화면을 옆으로 눕혀도 맞는다
  };
  const KEY = { arrowup: 'up', w: 'up', keyw: 'up', arrowdown: 'down', s: 'down', keys: 'down', arrowleft: 'left', a: 'left', keya: 'left', arrowright: 'right', d: 'right', keyd: 'right' };
  const typing = (el) => !!el && (/^(input|textarea|select)$/i.test(el.tagName ?? '') || el.isContentEditable);
  const onKey = (e) => {
    const downNow = e.type === 'keydown';
    const dir = KEY[String(e.key).toLowerCase()] ?? KEY[String(e.code).toLowerCase()];
    if (!downNow) {
      if (dir) keys[dir] = false;
      return;
    }
    if (!booted || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (dir) {
      if (inputOn && viewMode === 'player' && !paused) {
        keys[dir] = true;
        if (String(e.key).startsWith('Arrow')) e.preventDefault();
      }
      return;
    }
    const key = String(e.key).toLowerCase();
    if (key === 'g' && !e.repeat) return void setLook(L.mode === 'high' ? 'light' : 'high', 'key');
    if ((key === 'enter' || key === ' ' || key === 'escape') && !e.repeat) {
      const free = e.target === document.body || e.target === canvas || e.target === document.documentElement;
      if (!free || paused) return;
      if (stage.skip()) return void e.preventDefault();
      if (key === 'escape' || !inputOn || viewMode !== 'player' || hero.onBoat) return;
      const id = nearbyTarget();
      if (id) {
        e.preventDefault();
        go(targetOf(id));
      }
    }
  };
  const onBlur = () => {
    keys.up = keys.down = keys.left = keys.right = false;
    stick.x = stick.z = 0;
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  globalThis.addEventListener('keydown', onKey);
  globalThis.addEventListener('keyup', onKey);
  globalThis.addEventListener('blur', onBlur);
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  observer?.observe(canvas);

  const run = (fn) => {
    if (disposed) return;
    if (booted) fn();
    else queue.push(fn);
  };

  const ready = loadModels().then(async (models) => {
    if (disposed) return;
    M = models;
    await build();
    if (disposed) return;
    booted = true;
    for (const fn of queue.splice(0)) fn();
    last = performance.now();
    tick(0.001);
    await L.warm();
    if (disposed) return;
    L.render(0);
    raf = requestAnimationFrame(frame);
    emit('ready', { look: L.mode });
    onReady?.(api);
  });
  ready.catch((error) => {
    api.error = error;
    console.error('3D 세계를 준비하지 못했어요.', error);
    emit('error', { error });
  });
  const after = (fn) => ready.then(() => (disposed ? false : fn()), () => false);

  // ── 밖에서 쓰는 함수(계약) ───────────────────────────────────────────────
  const api = {
    error: null,
    ready,
    setIsland(id) {
      run(() => {
        if (!isles[id]) return;
        home = id;
        placeHero(id);
        stage.trip.sync(); // 기차가 우리 역에 와 선다
        rig.snap = true;
      });
    },
    // 하루의 때(0 아침 … 1 해 질 녘)를 알려 준다. 오늘 목표를 채울수록 해가 기운다(app.mjs)
    setHour(hour) {
      if (clock.pin == null) clock.to = Math.min(1, Math.max(0, hour || 0));
    },
    get hour() {
      return clock.at;
    },
    setState(state) {
      run(() => {
        game = state ?? null;
        applyState();
      });
    },
    // 새 땅(land: 'N')의 빈 땅 여섯 칸. built: 칸마다 지은 시설 이름(없으면 null), ghost: { at, what } 미리 보기, sign: { at, what } 못 지은 것의 팻말
    setLots({ built = [], ghost = null, sign = null } = {}) {
      return after(() => {
        const isle = isles[land];
        if (!isle) return;
        // 미리 보기를 고르는 동안에는 그 빈 땅이 통째로 보이게 물러나 본다. 아래쪽은 고르는 판이 덮으므로 조금 아래를 본다
        rig.focus = null;
        if (ghost && !reduced) {
          const s = isle.slots[ghost.at];
          const base = v1.set(isle.group.position.x + s.x, heightAt(land, s.x, s.z), isle.group.position.z + s.z);
          rig.focus = { pos: base.clone().add(v2.set(Math.sin(s.ry * 0.8) * 20.5, 10.4, Math.cos(s.ry * 0.8) * 20.5)), tgt: base.clone().add(v2.set(0, -1.1, 0)), fov: 50 };
        }
        isle.slots.forEach((slot, i) => {
          const want = built[i] ?? null;
          if (slot.town && slot.town !== want) isle.clearSlot(i);
          slot.town = want;
          isle.setGhost(i, want ? null : ghost?.at === i ? ghost.what : sign?.at === i ? sign.what : null, ghost?.at !== i);
          if (want) isle.buildSlot(i);
          slot.mark.visible = !want;
        });
        navDirty = true;
        L.staleShadow();
      });
    },
    setBubbles(map) {
      run(() => {
        bubbles = map ?? {};
        for (const id of near) syncNear(id);
      });
    },
    // 찾아온 이웃 손님을 타는 곳 옆에 세운다. 빈 목록이면 모두 돌아간다
    setGuests(list) {
      run(() => setGuests(list));
    },
    setTarget(id) {
      run(() => {
        targetId = id ?? null;
      });
    },
    walkTo(id) {
      return after(
        () =>
          new Promise((resolve) => {
            const t = targetOf(id);
            if (!t?.stand || t.isle.id !== hero.island || hero.onBoat) return resolve(false);
            go(t, resolve);
          }),
      );
    },
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => listeners.get(name)?.delete(fn);
    },
    // 이웃에 간다: A ↔ C는 트럭으로 산길을, B ↔ D는 트럭으로 다리를, A ↔ B와 C ↔ D는 기차로 바다 위 철길을, 나머지는 배로. 부르는 쪽은 늘 sail만 부르면 된다
    // o: { kind: 'first'|'again'|'back'|'backAgain', ask: 약속(대답이 끝날 때까지 관문을 넘지 않는다), veil: async (on) => {}, onCue: (이름) => {}, by: 'air'(초대받아 갈 때: 어느 짝이든 비행기로 하늘길을 난다) }
    sail(from, to, o = {}) {
      return after(() => {
        if (!isles[from] || !isles[to] || from === to) return false;
        if (hero.island !== from && !hero.onBoat) placeHero(from, ...isles[from].target(STOP[o.by === 'air' ? 'air' : wayBetween(from, to)]).stand);
        return stage.sail(from, to, o);
      });
    },
    // 마을 만들기의 여는 장면: 먼바다에서 두리와 배를 타고 새 땅에 온다. o는 sail과 같다(onCue의 'sight'는 섬이 보일 때). 시작 자리에 서면 풀린다
    voyage(o = {}) {
      return after(() => (land ? stage.sail(null, land, o) : false));
    },
    // 가는 길의 이야기: 'talk' 말하는 동안, 'ask' 대답을 기다리는 동안, null 창밖을 보는 동안
    hold(mode) {
      if (booted) stage.trip.hold(mode);
    },
    // 빨리 가기: 가렸다가 바로 도착한다. 가는 중이 아니면 false
    hurry() {
      return booted && stage.trip.hurry();
    },
    // 길동무의 몸짓: act('mate' | 'hero', 'talk' | 'wave' | 'cheer', 초)
    act(who, name, seconds) {
      if (booted) stage.trip.act(who, name, seconds);
    },
    // 길동무 두리를 타는 곳('truck:A', 'station:A', 'dock:A') 옆에 세운다. null이면 숨긴다
    setMate(target) {
      run(() => stage.trip.setMate(target));
    },
    // 초대받아 갈 때 탈 비행기를 그 지역 선착장 옆 물에 대 놓는다
    callPlane(id) {
      run(() => stage.trip.callPlane(id));
    },
    // 대상의 자리(세계 좌표). 없으면 null. 화면 쪽은 anchorOf('truck:A')로 트럭 타는 곳이 있는지 알아본다
    anchorOf(id) {
      return booted ? W.anchorOf(id) : null;
    },
    returnHome(o = {}) {
      return after(() => (hero.island === home ? true : stage.sail(hero.island, home, { kind: 'backAgain', ...o })));
    },
    play(name, opts) {
      return after(() => stage.play(name, opts ?? {}));
    },
    // 일터에서 손으로 해 보기. kind와 o.tell({ count, total, note, dish, stage, done })은 hands.mjs. 돌려주는 것: { total, step(), close() }
    hands(kind, o) {
      return after(() => hands.open(kind, o));
    },
    view(name, opts) {
      run(() => setView(name, opts ?? {}));
    },
    screenOf(id) {
      const none = { x: 0, y: 0, visible: false };
      if (!booted) return none;
      const p = id === 'hero' ? heroWorld(v1).add(v2.set(0, hero.person.height + 0.3, 0)) : isles[id] ? isles[id].target('island').anchor : targetOf(id)?.anchor;
      if (!p) return none;
      v3.copy(p).project(camera);
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + (v3.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v3.y * 0.5 + 0.5) * rect.height, visible: v3.z > -1 && v3.z < 1 && Math.abs(v3.x) <= 1 && Math.abs(v3.y) <= 1 };
    },
    // 조이스틱: x는 오른쪽, z는 화면 아래쪽(둘 다 -1~1)
    steer(x, z) {
      stick.x = x;
      stick.z = z;
    },
    // 바로 곁에 있어서 말을 걸거나 들어갈 수 있는 대상. 없거나 걸을 수 없는 때면 null
    nearby() {
      return booted && inputOn && !paused && viewMode === 'player' && !hero.onBoat && !stage.busy() ? nearbyTarget() : null;
    },
    setInput(flag) {
      inputOn = !!flag;
      if (!inputOn) onBlur();
    },
    pause(flag) {
      run(() => {
        paused = !!flag;
        if (paused) {
          // 멈추기 전에 카메라를 제자리에 놓고 한 장 그려 둔다
          rig.blend = null;
          tick(0.001);
          L.render(0);
        } else last = performance.now();
      });
    },
    resize() {
      resize(true);
    },
    // 지금 화면을 사진으로(끝 화면에 거는 잔치 사진). 그린 바로 뒤에 옮겨야 빈 그림이 안 된다
    photo(width = 960) {
      const c = document.createElement('canvas');
      c.width = width;
      c.height = Math.round((width * canvas.height) / canvas.width);
      L.render(0);
      c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.86);
    },
    stats() {
      const info = L.renderer.info;
      L.bufferSize(size);
      return { look: L.mode, fps: Math.round(fps * 10) / 10, triangles: info.render.triangles, calls: info.render.calls, geometries: info.memory.geometries, textures: info.memory.textures, buffer: [size.x, size.y], view: viewMode, island: hero?.island ?? home, software: L.software || '', ready: booted };
    },
    setLook(next) {
      run(() => setLook(next));
    },
    // 시험용: 무엇이 세모를 많이 쓰는지, 한 장 그리는 데 몇 ms인지
    debug: {
      scene,
      camera,
      look: L,
      isles,
      get pass() {
        return pass;
      },
      get trip() {
        return stage?.trip;
      },
      // 시험용: 체험에서 지금 눌러야 할 자리들의 화면 좌표(px)
      hand: () => (hands?.spots() ?? []).map((p) => p.project(camera)).map((p) => [((p.x + 1) / 2) * canvas.clientWidth, ((1 - p.y) / 2) * canvas.clientHeight]),
      // 시험용: 다음 것을 끌고 갈 길의 화면 좌표(px). 끌 것이 없으면 null
      haul() {
        const ends = hands?.haul()?.map((p) => p.project(camera)).map((p) => [((p.x + 1) / 2) * canvas.clientWidth, ((1 - p.y) / 2) * canvas.clientHeight]);
        return ends && [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1, 1].map((t) => ends[0].map((v, i) => v + (ends[1][i] - v) * t));
      },
      // 시험용: 하루의 때를 붙잡아 둔다(null이면 놓아준다)
      hour: (at) => ((clock.pin = at), at != null && (clock.to = at)),
      // 시험용: 주인공을 섬 안의 한 자리에 세운다
      place: (id, x, z, ry) => placeHero(id, x, z, ry),
      // 큰 것부터 [이름, 세모 수, 개수]
      heavy(top = 14) {
        const rows = [];
        scene.traverseVisible((node) => {
          if (!node.isMesh) return;
          const g = node.geometry;
          const per = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
          const n = node.isInstancedMesh ? node.count : g.isInstancedBufferGeometry ? g.instanceCount : 1;
          let name = node.name || node.userData.role || '';
          for (let p = node.parent; p && !name; p = p.parent) name = p.name;
          rows.push([name || node.type, Math.round(per * n), n]);
        });
        const sum = new Map();
        for (const [name, tris, n] of rows) {
          const row = sum.get(name) ?? [name, 0, 0, 0];
          row[1] += tris;
          row[2] += n;
          row[3]++;
          sum.set(name, row);
        }
        return [...sum.values()].sort((a, b) => b[1] - a[1]).slice(0, top);
      },
      // n장을 잇달아 그리고 끝날 때까지 기다린 시간(ms/장). 화면 주사율과 상관없이 잰다.
      measure(n = 20) {
        const gl = L.renderer.getContext();
        const px = new Uint8Array(4);
        tick(0.016);
        L.render(0.016);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const t0 = performance.now();
        for (let i = 0; i < n; i++) {
          tick(0.016);
          L.render(0.016);
        }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return Math.round(((performance.now() - t0) / n) * 100) / 100;
      },
    },
    // 계약에 더한 것: 주인공 바꾸기('girl' | 'boy')
    setHero(kind) {
      run(() => {
        const type = `hero-${kind === 'boy' ? 'boy' : 'girl'}`;
        if (hero.person.type === type) return;
        scene.remove(hero.person.group);
        hero.person = M.createPerson({ type, island: home, look: 'high' });
        dress(hero.person.group, skins.hero);
        hero.person.face(hero.ry, true);
        scene.add(hero.person.group);
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      globalThis.removeEventListener('keydown', onKey);
      globalThis.removeEventListener('keyup', onKey);
      globalThis.removeEventListener('blur', onBlur);
      observer?.disconnect();
      listeners.clear();
      if (booted) {
        cancelWalk();
        stage.dispose();
        sea.dispose();
        for (const id of IDS) isles[id].dispose();
      }
      L.dispose();
    },
  };
  return api;
}

export default createWorld;
