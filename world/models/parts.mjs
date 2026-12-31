// 모델 공방 공용 조각: 값싼 둥근 상자, 기와, 창, 돌 받침, 널, 밧줄, 묶음 도구.
// 건물·소품·물건·사람이 함께 쓴다. 색과 재질은 kit.mjs의 것을 쓴다.
import { THREE, PAL, MAT, paint, at, merge, rngOf, pick, drum, orb, torus, lathe } from '../kit.mjs';

export const TAU = Math.PI * 2;

// ── 값싼 둥근 상자(삼각형 44개) ────────────────────────────────────────
// 모서리를 한 번 깎고, 면의 법선을 그대로 써서 깎인 자리가 둥글게 이어져 보인다.
export function cbox(w, h, d, b = 0.04) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  b = Math.max(0.0005, Math.min(b, hx * 0.95, hy * 0.95, hz * 0.95));
  const pos = [], nor = [];
  for (let c = 0; c < 8; c++) {
    const sx = c & 1 ? 1 : -1, sy = c & 2 ? 1 : -1, sz = c & 4 ? 1 : -1;
    pos.push(sx * hx, sy * (hy - b), sz * (hz - b)); nor.push(sx, 0, 0);
    pos.push(sx * (hx - b), sy * hy, sz * (hz - b)); nor.push(0, sy, 0);
    pos.push(sx * (hx - b), sy * (hy - b), sz * hz); nor.push(0, 0, sz);
  }
  const idx = [];
  const v = (c, axis) => c * 3 + axis;
  const quad = (a, b2, c2, d2) => idx.push(a, b2, c2, a, c2, d2);
  for (const s of [0, 1]) {
    quad(v(s, 0), v(s + 2, 0), v(s + 6, 0), v(s + 4, 0));
    quad(v(s * 2, 1), v(s * 2 + 1, 1), v(s * 2 + 5, 1), v(s * 2 + 4, 1));
    quad(v(s * 4, 2), v(s * 4 + 1, 2), v(s * 4 + 3, 2), v(s * 4 + 2, 2));
  }
  for (const p of [0, 1]) for (const r of [0, 1]) {
    let c0 = p * 2 + r * 4;
    quad(v(c0, 1), v(c0 + 1, 1), v(c0 + 1, 2), v(c0, 2));
    c0 = p + r * 4;
    quad(v(c0, 0), v(c0 + 2, 0), v(c0 + 2, 2), v(c0, 2));
    c0 = p + r * 2;
    quad(v(c0, 0), v(c0 + 4, 0), v(c0 + 4, 1), v(c0, 1));
  }
  for (let c = 0; c < 8; c++) idx.push(v(c, 0), v(c, 1), v(c, 2));
  return finishIndexed(pos, nor, idx);
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
// 법선을 보고 삼각형의 도는 방향을 바로잡는다.
function finishIndexed(pos, nor, idx) {
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    A.fromArray(pos, a * 3); B.fromArray(pos, b * 3); C.fromArray(pos, c * 3);
    N.subVectors(B, A).cross(C.sub(A));
    const rx = nor[a * 3] + nor[b * 3] + nor[c * 3], ry = nor[a * 3 + 1] + nor[b * 3 + 1] + nor[c * 3 + 1], rz = nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2];
    if (N.x * rx + N.y * ry + N.z * rz < 0) { idx[i + 1] = c; idx[i + 2] = b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// 격자 면: fn(u, v) → [x, y, z]. 법선은 이웃을 보고 매끈하게 만든다. both=true면 뒤집은 면도 넣는다(돛, 천).
export function sheet(nu, nv, fn, { both = false, flip = false } = {}) {
  const pos = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!both) return g;
  const back = g.clone();
  const ix = back.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  const n = back.attributes.normal.array;
  for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return merge([g, back]);
}

// 삼각기둥(박공벽). 밑변 w, 높이 h, 두께 d. 밑변 가운데가 원점, 위로 +y.
export function gable(w, h, d) {
  const x = w / 2, z = d / 2;
  const p = [[-x, 0, z], [x, 0, z], [0, h, z], [-x, 0, -z], [x, 0, -z], [0, h, -z]];
  const tris = [[0, 1, 2], [4, 3, 5], [0, 2, 5], [0, 5, 3], [1, 4, 5], [1, 5, 2], [0, 3, 4], [0, 4, 1]];
  const pos = [];
  for (const t of tris) for (const i of t) pos.push(...p[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// ── 묶음: 재질별로 도형을 모았다가 한 번에 합친다 ────────────────────────
// solid·shiny·glow·glass는 어느 화면에서나 그리는 조각이다.
// 아래 넷은 고화질에서 가까이 볼 때만 더하는 손질에 쓴다. 가벼운 화면과 먼 섬은 이 넷이 없던 때와 똑같다.
//   fine      잔 조각(덧댄 널, 못 머리, 처마 밑 그늘 띠…). 그림자를 만들지 않는다.
//   fineGlow  고화질에서만 켜지는 불빛.
//   hi        고화질에서만 그리고 그림자도 만드는 조각(가벼운 화면의 lite 조각 자리를 맡을 때).
//   lite      가벼운 화면과 먼 섬에서만 그리는 조각. hi와 lite는 finish의 swap 모델에서만 갈아 끼운다.
const BASE = ['solid', 'shiny', 'glow', 'glass'];
const KINDS = [...BASE, 'fine', 'fineGlow', 'hi', 'lite'];
export class Bag {
  constructor() { for (const kind of KINDS) this[kind] = []; }
  add(kind, ...geos) { this[kind].push(...geos.flat(Infinity).filter(Boolean)); return this; }
  // 색칠까지 한 번에: bag.put('solid', 도형, 색, 옵션)
  put(kind, geo, color, opts) { this[kind].push(paint(geo, color, opts)); return this; }
  // 다른 묶음을 옮겨 붙인다
  place(other, x = 0, y = 0, z = 0, opts = {}) {
    for (const kind of KINDS) for (const g of other[kind] ?? []) this[kind].push(at(g, x, y, z, opts));
    return this;
  }
  // 어느 화면에서나 그리는 세모 수(물건 진열 수를 정할 때 쓴다)
  count() { return BASE.reduce((n, k) => n + trisOf(this[k]), 0); }
}
const trisOf = (list) => list.reduce((m, g) => m + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);

// ── 고화질 전용 조각을 그리는 두 가지 방법 ────────────────────────────────
// 가벼운 화면은 재질이 Lambert로 바뀌고(isle.mjs의 skin), 먼 섬은 거친 모양으로 바뀐다(isle.mjs의 setDetail).
// 두 신호를 메시가 스스로 읽으므로 섬 쪽 코드는 고칠 것이 없다.
const isLight = (material) => !!material?.isMeshLambertMaterial;
const NONE = new THREE.BufferGeometry();
NONE.setAttribute('position', new THREE.Float32BufferAttribute([], 3));

// (1) 따로 그리는 잔 조각. 섬 덩어리에 합쳐지는 모델(집, 소품)이 쓴다. 그리는 횟수가 모델마다 하나 는다.
//     userData.keep이 있어 isle.mjs의 bake가 건너뛴다. 가벼운 화면과 먼 섬에서는 보이지 않고 그림자도 만들지 않는다.
class FineMesh extends THREE.Mesh {
  constructor(geometry, material) {
    super(geometry, material);
    let geo = geometry, far = false, shown = true;
    Object.defineProperties(this, {
      geometry: { get: () => geo, set: (v) => { far = v === NONE; if (v && !far) geo = v; }, enumerable: true, configurable: true },
      visible: { get: () => shown && !far && !isLight(this.material), set: (v) => { shown = !!v; }, enumerable: true, configurable: true },
      castShadow: { get: () => false, set: () => {}, enumerable: true, configurable: true },
    });
    this.name = 'fine';
    this.userData.keep = true;
    this.userData.fine = true;
    this.userData.lod = { full: geometry, far: NONE };
  }
}

// (2) 모양을 갈아 끼우는 메시. 섬 덩어리에 합쳐지지 않는 모델(작업장, 공장, 연구소, 선착장, 배)이 쓴다. 그리는 횟수가 늘지 않는다.
//     base: 가벼운 화면·먼 섬 모양(바꾸기 전 그대로), full: 고화질 모양. 고화질 모양은 처음 그려지는 순간에 고른다.
//     full의 앞쪽 castCount 꼭짓점만 그림자를 만든다(잔 조각은 그림자 그리기에서 뺀다).
class SwapMesh extends THREE.Mesh {
  constructor(base, full, material, { castCount = Infinity, lightOf = isLight } = {}) {
    super(base, material);
    let cur = base, other = null;
    Object.defineProperty(this, 'geometry', {
      get: () => other ?? cur,
      set: (v) => { if (v) other = v === base || v === full ? null : v; },
      enumerable: true, configurable: true,
    });
    // userData.reach: 카메라가 이만큼(m)보다 멀면 고화질에서도 가벼운 모양을 쓴다(바다 건너의 긴 철길과 다리)
    const ball = new THREE.Sphere();
    const away = (camera) => this.userData.reach && ball.copy(full.boundingSphere ?? (full.computeBoundingSphere(), full.boundingSphere)).applyMatrix4(this.matrixWorld).distanceToPoint(camera.position) > this.userData.reach;
    this.onBeforeRender = (renderer, scene, camera, geometry, mat) => { cur = lightOf(mat) || away(camera) ? base : full; };
    if (castCount !== Infinity) {
      this.onBeforeShadow = (renderer, object, camera, shadowCamera, geometry) => { if (geometry === full) geometry.setDrawRange(0, castCount); };
      this.onAfterShadow = (renderer, object, camera, shadowCamera, geometry) => { if (geometry === full) geometry.setDrawRange(0, Infinity); };
    }
    this.userData.fine = true;
  }
}

const glassMat = () => (MAT.glass ?? (glassOwn ??= new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.42, roughness: 0.12, metalness: 0, depthWrite: false })));
let glassOwn = null;
const store = new Map();
const vertsOf = (list) => list.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count), 0);
// 합친 도형은 이름(key)으로 간직해 같은 모델을 다시 만들 때 도형을 나눠 쓴다.
// swap: 고화질 전용 조각을 같은 메시에서 갈아 끼운다(섬 덩어리에 합쳐지지 않는 모델만). 아니면 잔 조각 메시를 따로 단다.
export function finish(key, make, { cast = true, swap = false } = {}) {
  let kept = store.get(key);
  if (!kept) {
    const out = make();
    const bag = out.bag ?? out;
    kept = { geo: {}, data: out.data ?? {}, extra: out.extra ?? null, full: {}, castCount: Infinity };
    const solid = [...bag.solid, ...bag.lite];
    if (solid.length) kept.geo.solid = merge(solid);
    for (const kind of ['shiny', 'glow', 'glass']) if (bag[kind].length) kept.geo[kind] = merge(bag[kind]);
    if (swap) {
      if (bag.hi.length || bag.fine.length || bag.lite.length) {
        kept.castCount = vertsOf(bag.solid) + vertsOf(bag.hi);
        kept.full.solid = merge([...bag.solid, ...bag.hi, ...bag.fine]);
      }
      if (bag.fineGlow.length) kept.full.glow = merge([...bag.glow, ...bag.fineGlow]);
    } else {
      if (bag.hi.length || bag.fine.length) kept.geo.fine = merge([...bag.hi, ...bag.fine]);
      if (bag.fineGlow.length) kept.geo.fineGlow = merge(bag.fineGlow);
    }
    if (key) store.set(key, kept);
  }
  const group = new THREE.Group();
  const mats = { solid: MAT.toy, shiny: MAT.glossy, glow: MAT.glow, glass: glassMat() };
  let body = null;
  for (const kind of BASE) {
    if (!kept.geo[kind] && !kept.full[kind]) continue;
    const base = kept.geo[kind] ?? NONE;
    let mesh;
    if (kind === 'solid' && kept.full.solid) mesh = body = new SwapMesh(base, kept.full.solid, mats.solid, { castCount: kept.castCount });
    // 불빛 재질은 두 화면에서 같은 종류라서, 몸통 메시의 재질을 보고 고른다
    else if (kind === 'glow' && kept.full.glow) mesh = new SwapMesh(base, kept.full.glow, mats.glow, { lightOf: () => isLight(body?.material) });
    else mesh = new THREE.Mesh(base, mats[kind]);
    if (kind === 'solid') body ??= mesh;
    mesh.name = kind;
    mesh.castShadow = cast && (kind === 'solid' || kind === 'shiny');
    mesh.receiveShadow = kind === 'solid' || kind === 'shiny';
    if (kind === 'glass') mesh.renderOrder = 2;
    group.add(mesh);
  }
  if (kept.geo.fine || kept.geo.fineGlow) {
    const fine = new FineMesh(kept.geo.fine ?? NONE, MAT.toy);
    fine.receiveShadow = true;
    if (kept.geo.fineGlow) {
      const lit = new THREE.Mesh(kept.geo.fineGlow, MAT.glow);
      lit.name = 'fineGlow';
      fine.add(lit);
    }
    group.add(fine);
  }
  // userData는 모델마다 새로 만든다(벡터는 복사)
  for (const [k, v] of Object.entries(kept.data)) group.userData[k] = Array.isArray(v) ? v.map((x) => (x?.clone ? x.clone() : x)) : v?.clone ? v.clone() : v;
  const glow = group.children.find((m) => m.name === 'glow');
  if (glow) group.userData.glow = glow;
  kept.extra?.(group);
  return group;
}

// ── 기와 ─────────────────────────────────────────────────────────────
// 두툼하고 둥근 기와 한 장. x: 가로, z: 처마 쪽(+z가 아래 끝), y: 지붕 면에서 바깥쪽.
export function roofTile(w, len, thick) {
  const rows = [
    { z: 0, k: 0.3, inset: 1, back: 0 },
    { z: 0.58, k: 0.84, inset: 1, back: 0 },
    { z: 0.88, k: 1, inset: 1, back: 0.06 },
    { z: 1.0, k: 0.08, inset: 0.95, back: 0.2 },
  ];
  const nu = 4;
  const pos = [];
  for (const row of rows) for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    const arch = 0.42 + 0.58 * Math.sin(Math.PI * u) ** 0.75;
    const corner = Math.abs(u - 0.5) * 2; // 0 가운데 → 1 가장자리
    pos.push((u - 0.5) * w * row.inset, thick * row.k * arch, (row.z - row.back * corner ** 2.2) * len);
  }
  const idx = [];
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const MX = new THREE.Matrix4(), MR = new THREE.Matrix4();
// 맞배지붕 한 벌: 용마루가 x 방향. width(용마루 길이), run(용마루에서 처마까지 수평 거리), rise(처마에서 용마루까지 높이).
// 줄마다 반 칸씩 어긋나고, 기와마다 네 가지 색 가운데 하나. 돌려주는 것은 색칠한 도형 목록(용마루 높이가 y=0).
// fascia: 처마 끝 아래에 대는 나무 널(처마 끝 마감). 용마루 양 끝에는 둥근 막음 기와를 얹는다.
export function tiledRoof({ width, run, rise, cols = 9, rows = 6, colors, seed = 1, thick = 0.13, ridge = true, ridgeSize = 1, under = true, fascia = true, fasciaColor = PAL.wood[3] }) {
  const rand = rngOf(seed);
  const out = [];
  const slope = Math.hypot(run, rise);
  const angle = Math.atan2(rise, run);
  const step = slope / rows;
  const len = step * 1.5;
  const tw = width / cols;
  const dark = new THREE.Color(colors[3]).multiplyScalar(0.62).getStyle();
  for (const side of [1, -1]) {
    for (let r = 0; r < rows; r++) {
      const odd = r % 2 === 1;
      const n = odd ? cols + 1 : cols;
      for (let i = 0; i < n; i++) {
        let w = tw, x = -width / 2 + tw * (i + 0.5);
        if (odd) {
          x = -width / 2 + tw * i;
          if (i === 0) { w = tw / 2; x = -width / 2 + tw / 4; }
          if (i === n - 1) { w = tw / 2; x = width / 2 - tw / 4; }
        }
        const tile = roofTile(w * 1.02, len, thick * (0.92 + rand() * 0.16));
        paint(tile, pick(colors, rand), { shade: 0.3, jitter: 0.015, seed: 1 + Math.floor(rand() * 9999) });
        // 기와를 지붕 면에 눕힌다. 아래 끝이 조금 들리게(아랫줄 위에 얹힌 모습).
        const s = r * step - step * 0.42;
        MX.makeRotationX(angle - 0.085);
        MX.setPosition(x, -s * Math.sin(angle) + thick * 0.25 * Math.cos(angle), s * Math.cos(angle) + thick * 0.25 * Math.sin(angle));
        tile.applyMatrix4(MX);
        if (side < 0) tile.applyMatrix4(MR.makeRotationY(Math.PI));
        out.push(tile);
      }
    }
    if (under) {
      // 기와 아래 깔판(골 사이로 보이는 어두운 띠)
      const slab = cbox(width - 0.04, 0.12, slope + 0.06, 0.03);
      at(slab, 0, -rise / 2 - 0.03, run / 2, { rx: angle });
      if (side < 0) slab.applyMatrix4(MR.makeRotationY(Math.PI));
      out.push(paint(slab, dark, { shade: 0.05 }));
      // 지붕 옆 끝을 덮는 마감 기와(옆에서 기와 밑이 들여다보이지 않게)
      for (const sx of [1, -1]) {
        const verge = cbox(0.2, 0.3, slope + 0.12, 0.07);
        at(verge, sx * (width / 2 - 0.05), -rise / 2 + 0.085, run / 2, { rx: angle });
        if (side < 0) verge.applyMatrix4(MR.makeRotationY(Math.PI));
        out.push(paint(verge, colors[3], { shade: 0.16, jitter: 0.015, seed: 5 }));
      }
    }
  }
  if (ridge) {
    // 용마루: 둥근 기와를 한 줄로
    const n = Math.max(3, Math.round(width / 1.0));
    const rw = width / n, k = ridgeSize;
    for (let i = 0; i < n; i++) {
      const hl = (rw * 1.04) / 2;
      const capGeo = new THREE.LatheGeometry([[0.001, -hl], [0.15, -hl], [0.2, -hl + 0.06], [0.215, hl - 0.07], [0.17, hl], [0.001, hl]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
      const cap = at(capGeo, -width / 2 + rw * (i + 0.5), thick * 0.9, 0, { rz: Math.PI / 2, s: [k, 1, 1.12 * k] });
      out.push(paint(cap, pick(colors, rand), { shade: 0.22, jitter: 0.015, seed: i + 3 }));
    }
    // 용마루 끝 막음: 용마루보다 조금 큰 둥근 판(옆에서 봐도 끝이 마감되어 보이게).
    // 바깥 면이 옆 마감 기와 바깥 면(width/2 + 0.05)과 맞아서 지붕 폭이 넓어지지 않는다.
    for (const sx of [1, -1]) out.push(paint(at(orb(0.25, 8, 4), sx * (width / 2 + 0.05 - 0.105 * k), thick * 0.9 + 0.01, 0, { s: [0.42 * k, k, 1.05 * k] }), colors[3], { shade: 0.24, jitter: 0.012, seed: 7 }));
  }
  if (fascia) {
    // 처마 끝 널: 맨 아랫줄 기와 끝 바로 밑에 붙인다
    for (const side of [1, -1]) {
      const board = at(cbox(width - 0.08, 0.2, 0.08, 0.03), 0, -rise - 0.13, run - 0.03);
      if (side < 0) board.applyMatrix4(MR.makeRotationY(Math.PI));
      out.push(paint(board, fasciaColor, { shade: 0.14, jitter: 0.02, seed: 9 }));
    }
  }
  return out;
}

// ── 작은 부속 ─────────────────────────────────────────────────────────
const shadeOf = (c, k) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
const IRON = '#4A4E57';
// 못·압정 머리: 앞(+z)을 보는 작은 원. points: [[x, y, z], ...]
export function nailHeads(points, { r = 0.022, color = IRON, seg = 5 } = {}) {
  return points.map(([x, y, z = 0]) => paint(at(new THREE.CircleGeometry(r, seg), x, y, z), color, { shade: 0, jitter: 0 }));
}

// 창 덧문 한 짝: 널판(가운데 홈으로 두 쪽), 가로대 둘, 빗대 하나, 경첩 둘. 가운데가 원점, 벽 면(z=0)에 붙는다.
// hinge: 경첩이 달린 쪽(-1 왼쪽, 1 오른쪽).
export function shutter(w = 0.3, h = 1.1, { color = PAL.wood[0], hinge = -1, seed = 1 } = {}) {
  const out = [paint(at(cbox(w, h, 0.05, 0.02), 0, 0, 0.03), color, { shade: 0.12, jitter: 0.02, seed })];
  out.push(paint(at(new THREE.PlaneGeometry(0.018, h - 0.08), 0, 0, 0.06), shadeOf(color, 0.62), { shade: 0, jitter: 0 }));
  const bat = shadeOf(color, 0.86);
  for (const y of [h * 0.33, -h * 0.33]) out.push(paint(at(new THREE.BoxGeometry(w - 0.04, 0.07, 0.03), 0, y, 0.07), bat, { shade: 0.08, jitter: 0.01, seed: seed + 1 }));
  const rise = h * 0.66 - 0.07, run = w - 0.1;
  out.push(paint(at(new THREE.BoxGeometry(0.055, Math.hypot(run, rise), 0.025), 0, 0, 0.068, { rz: hinge * Math.atan2(run, rise) }), bat, { shade: 0.06, jitter: 0.01, seed: seed + 2 }));
  for (const y of [h * 0.33, -h * 0.33]) out.push(paint(at(new THREE.BoxGeometry(w * 0.5, 0.035, 0.012), hinge * w * 0.25, y, 0.09), IRON, { shade: 0, jitter: 0 }));
  return out;
}

// 상자 속을 채우는 물건(과일·채소·천). (0, 0, 0)이 상자 테두리 높이의 가운데, w×d가 안쪽 크기.
// 아래에 어두운 바닥을 깔고 그 위에 알맹이를 줄지어 놓는다(가운데가 조금 봉긋하게).
const PRODUCE = {
  apple: { r: 0.068, color: PAL.cloth.red, s: [1, 0.9, 1] },
  orange: { r: 0.07, color: '#F7901E', s: [1, 0.95, 1] }, // 나무에 열린 귤과 같은 색(plants.mjs의 MANDARIN)
  potato: { r: 0.066, color: PAL.soil[2], s: [1.25, 0.78, 0.95] },
  cabbage: { r: 0.105, color: PAL.leaf[2], s: [1, 0.86, 1], leaf: true },
  carrot: { r: 0.045, color: PAL.roof.A[1], carrot: true },
  lemon: { r: 0.06, color: PAL.wheat[2], s: [1.2, 0.9, 0.9] },
};
export function produce(kind, w, d, { seed = 1, max = 9, lift = 0, floor = true } = {}) {
  const k = PRODUCE[kind] ?? PRODUCE.apple;
  const rand = rngOf(seed * 7 + 3);
  const out = floor ? [paint(at(new THREE.BoxGeometry(w, 0.08, d), 0, -0.06 + lift, 0), shadeOf(k.color, 0.55), { shade: 0, jitter: 0 })] : [];
  if (k.carrot) {
    // 당근: 눕혀 놓은 주황 뿔과 초록 잎
    const n = Math.min(max, Math.max(3, Math.round(d / 0.085)));
    for (let i = 0; i < n; i++) {
      const z = -d / 2 + (d * (i + 0.5)) / n, flip = i % 2 ? 1 : -1, x = (rand() - 0.5) * w * 0.25;
      out.push(paint(at(new THREE.ConeGeometry(k.r, w * 0.72, 5), x, 0.01 + lift + rand() * 0.02, z, { rz: flip * Math.PI / 2, ry: (rand() - 0.5) * 0.4 }), shadeOf(k.color, 0.92 + rand() * 0.14), { shade: 0.12, jitter: 0.02, seed: i }));
      out.push(paint(at(new THREE.ConeGeometry(0.035, 0.1, 4), x - flip * w * 0.4, 0.03 + lift, z, { rz: -flip * Math.PI / 2 }), PAL.leaf[i % 3], { shade: 0.1, jitter: 0.02, seed: i }));
    }
    return out;
  }
  const r = k.r, cols = Math.max(1, Math.floor(w / (r * 2))), rows = Math.max(1, Math.floor(d / (r * 2)));
  const cells = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push([i, j]);
  const keep = cells.length > max ? cells.filter((_, n) => Math.floor(((n + 1) * max) / cells.length) !== Math.floor((n * max) / cells.length)) : cells;
  keep.forEach(([i, j], n) => {
    const x = -w / 2 + (w * (i + 0.5)) / cols + (rand() - 0.5) * r * 0.5;
    const z = -d / 2 + (d * (j + 0.5)) / rows + (rand() - 0.5) * r * 0.5;
    const hump = 1 - Math.min(1, (x / (w / 2)) ** 2 * 0.5 + (z / (d / 2)) ** 2 * 0.5);
    const rr = r * (0.9 + rand() * 0.2);
    const y = -rr * 0.25 + hump * rr * 0.45 + lift;
    out.push(paint(at(orb(rr, 7, 5), x, y, z, { s: k.s, ry: rand() * 3 }), shadeOf(k.color, 0.9 + rand() * 0.16), { shade: 0.2, jitter: 0.02, seed: n + 1 }));
    if (k.leaf && n % 2 === 0) out.push(paint(at(orb(rr * 0.8, 5, 3), x + rr * 0.45, y + rr * 0.3, z, { s: [1, 0.35, 0.95], rz: -0.5 }), PAL.grass[2], { shade: 0.08, jitter: 0.02, seed: n }));
  });
  return out;
}

// 꽃 한 송이: 둥근 꽃잎 다섯 장과 노란 속. 앞(+z)을 보고 가운데가 원점.
export function bloom(r = 0.07, color = PAL.blossom[0], heart = PAL.wheat[2]) {
  const [deep, tip] = [shadeOf(color, 0.78), shadeOf(color, 1.05)];
  const out = [paint(at(orb(r * 0.27, 5, 3), 0, 0, r * 0.12), color === heart ? PAL.soil[2] : heart, { shade: 0.1, jitter: 0 })];
  for (let k = 0; k < 5; k++) {
    const [s, c] = [Math.sin((k * TAU) / 5), Math.cos((k * TAU) / 5)];
    const on = (far, side, z) => [(s * far + c * side) * r, (c * far - s * side) * r, z * r];
    out.push(poly([[0, 0, 0], on(0.45, 0.32, 0.1), on(0.85, 0.34, 0.2), on(1, 0, 0.16), on(0.85, -0.34, 0.2), on(0.45, -0.32, 0.1)], color, { colors: [deep, color, tip, tip, tip, color] }));
  }
  return out;
}
// 잎 포기: 짙은 속에서 잎이 앞과 옆으로 한 장씩 뻗는다. 밑동이 원점.
export function leafClump(r = 0.12, seed = 1, tones = PAL.leaf, n = 8) {
  const rand = rngOf(seed * 5 + 3);
  const out = [paint(at(orb(r * 0.62, 5, 3), 0, r * 0.3, 0), PAL.leaf[3], { shade: 0.2, jitter: 0.02, seed })];
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n - 0.5) * 5.2 + (rand() - 0.5) * 0.4, [dx, dz] = [Math.sin(a), Math.cos(a)];
    const up = 0.35 + rand() * 0.95, len = r * (0.95 + rand() * 0.35), color = tones[(seed + k) % 3];
    const on = (far, side, y) => [dx * far * len + dz * side * r, r * 0.25 + y * len, dz * far * len - dx * side * r];
    out.push(poly([on(0.1, 0, 0), on(0.55, 0.34, up * 0.62), on(1, 0, up * 0.85), on(0.55, -0.34, up * 0.62)], color, { colors: [PAL.leaf[3], color, shadeOf(color, 1.12), shadeOf(color, 0.86)], toward: [dx, 0.8, dz] }));
  }
  return out;
}
// 화분 하나: 질그릇, 흙, 잎 포기, 꽃. 바닥 가운데가 원점.
export function pottedPlant(seed = 1, { s = 1, flower = true } = {}) {
  const rand = rngOf(seed + 11);
  const out = [paint(lathe([[0.001, 0], [0.11, 0], [0.15, 0.2], [0.17, 0.22], [0.17, 0.26], [0.001, 0.255]], 7), PAL.brick[2], { shade: 0.18, jitter: 0.02, seed })];
  out.push(paint(at(new THREE.CircleGeometry(0.15, 7), 0, 0.25, 0, { rx: -Math.PI / 2 }), PAL.soil[3], { shade: 0, jitter: 0 }));
  out.push(paint(at(orb(0.18, 6, 4), 0, 0.37, 0, { s: [1, 0.78, 1] }), PAL.leaf[Math.floor(rand() * 3)], { shade: 0.24, jitter: 0.03, seed: seed + 1 }));
  out.push(paint(at(orb(0.12, 6, 4), 0.05, 0.5, -0.03), PAL.leaf[2], { shade: 0.18, jitter: 0.03, seed: seed + 2 }));
  if (flower) for (let i = 0; i < 2; i++) out.push(...bloom(0.062, pick([PAL.blossom[0], PAL.wheat[2], PAL.cloth.white, PAL.cloth.red], rand)).map((g) => at(g, (i ? -0.09 : 0.1) + (rand() - 0.5) * 0.04, 0.47 + i * 0.08, 0.13, { rx: -0.35 })));
  return out.map((g) => at(g, 0, 0, 0, { s }));
}

// 불빛 재질이 없는 모델에 다는 작은 등. 유리를 불빛 색으로 칠한 단단한 조각으로 만든다(재질 수가 늘지 않게). 고리가 원점.
export function lanternLite(scale = 1) {
  const bag = new Bag(), s = scale;
  bag.put('solid', at(torus(0.035, 0.012, 6, 3), 0, -0.01 * s, 0, { s }), IRON, { shade: 0 });
  bag.put('solid', at(new THREE.ConeGeometry(0.12, 0.1, 6), 0, -0.08 * s, 0, { s }), IRON, { shade: 0.1 });
  bag.put('solid', at(cbox(0.15, 0.2, 0.15, 0.03), 0, -0.23 * s, 0, { s }), PAL.glow, { shade: 0.08, jitter: 0 });
  bag.put('solid', at(cbox(0.19, 0.045, 0.19, 0.015), 0, -0.35 * s, 0, { s }), IRON, { shade: 0.06 });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bag.put('solid', at(new THREE.BoxGeometry(0.022, 0.22, 0.022), x * 0.076 * s, -0.23 * s, z * 0.076 * s, { s }), IRON, { shade: 0 });
  return bag;
}

// ── 나무 조각 ─────────────────────────────────────────────────────────
// 널: 색이 조금씩 다른 나무 조각
export const plank = (w, h, d, i = 0, { bevel = 0.025, tones = PAL.wood } = {}) => paint(cbox(w, h, d, bevel), tones[((i % tones.length) + tones.length) % tones.length], { shade: 0.1, jitter: 0.02, seed: i + 1 });
// 통나무 기둥(위 끝이 둥근). 아래 끝은 땅이나 바닥에 묻히므로 둥글리지 않고 밑면도 만들지 않는다(세모가 기둥마다 40%쯤 준다).
export const post = (r, h, { color = PAL.wood[1], seg = 8, bevel = 0.05, top = r } = {}) => {
  const b = Math.min(bevel, h / 2.1, top * 0.9, r * 0.9);
  const pts = [[r, -h / 2]];
  for (let i = 0; i <= 3; i++) {
    const t = (i / 3) * (Math.PI / 2);
    pts.push([top - b + Math.cos(t) * b, h / 2 - b + Math.sin(t) * b]);
  }
  pts.push([0.001, h / 2]);
  return paint(lathe(pts, seg), color, { shade: 0.16, jitter: 0.02 });
};

// ── 고화질 잔 조각 도구 ────────────────────────────────────────────────
// 뒷면(-z)이 없는 상자(세모 10개). 벽이나 바닥에 붙어서 뒤가 안 보이는 조각에 쓴다.
export function wallBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.setIndex(Array.from(g.index.array.slice(0, 30)));
  return g;
}
// 그늘 띠: 위는 어둡고 아래로 갈수록 벽 색으로 풀리는 얇은 판(처마 밑, 차양 밑, 지붕 판 밑). 앞(+z)을 보고 가운데가 원점.
export const shadeBand = (w, h, color, dark = 0.66) => paint(new THREE.PlaneGeometry(w, h), color, { top: shadeOf(color, dark), shade: 0, jitter: 0 });
// 얼룩·줄눈·덧댄 판처럼 벽에 붙는 납작한 조각(세모 2개). 앞(+z)을 본다.
export const decal = (w, h, color) => paint(new THREE.PlaneGeometry(w, h), color, { shade: 0, jitter: 0 });
// 평평한 여러 모 조각(첫 점에서 부채꼴로 나눈다). pts: [[x, y, z], ...]. toward 쪽을 보게 면을 뒤집어 준다.
// colors를 주면 꼭짓점마다 색을 따로 칠한다(비스듬한 그늘 띠처럼 한쪽으로 풀리는 색).
export function poly(pts, color, { colors = null, toward = [0, 0, 1], both = false } = {}) {
  const a = new THREE.Vector3(...pts[0]), n = new THREE.Vector3().subVectors(new THREE.Vector3(...pts[1]), a).cross(new THREE.Vector3(...pts[2]).sub(a));
  const flip = n.dot(new THREE.Vector3(...toward)) < 0;
  const one = new THREE.Color(color), each = colors?.map((c) => new THREE.Color(c));
  const pos = [], col = [];
  const tri = (ids) => {
    for (const k of ids) {
      pos.push(...pts[k]);
      const c = each ? each[k] : one;
      col.push(c.r, c.g, c.b);
    }
  };
  for (let i = 1; i + 1 < pts.length; i++) {
    tri(flip ? [0, i + 1, i] : [0, i, i + 1]);
    if (both) tri(flip ? [0, i, i + 1] : [0, i + 1, i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// 창 안쪽 커튼: 양옆으로 걷어 묶은 천 두 장과 위 주름 띠. 창 가운데가 원점이고 유리(z=0.035) 바로 앞에 선다.
export function curtains(w, h, color) {
  const z = 0.041, out = [];
  for (const s of [1, -1]) out.push(poly([[(s * w) / 2, h / 2, z], [s * w * 0.06, h / 2, z], [s * w * 0.3, 0.02, z], [(s * w) / 2, -h / 2 + 0.1, z]], color));
  out.push(at(decal(w, 0.13, shadeOf(color, 0.88)), 0, h / 2 - 0.065, z + 0.002));
  return out;
}
// 담쟁이: 벽 면(z=0)을 타고 오르는 잎 덩이. 아래 가운데가 원점, 위로 갈수록 좁아지고 lean만큼 옆으로 기운다.
export function ivy(seed = 1, { w = 1.1, h = 1.7, n = 12, lean = 0.3, tones = PAL.leaf } = {}) {
  const rand = rngOf(seed * 13 + 5), out = [];
  out.push(paint(at(wallBox(0.035, h * 0.78, 0.02), lean * 0.4, h * 0.39, 0.012, { rz: -Math.atan2(lean * 0.8, h) }), PAL.wood[3], { shade: 0, jitter: 0 }));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), spread = w * (1 - t * 0.55);
    const r = 0.1 + rand() * 0.08 - t * 0.02;
    out.push(paint(at(orb(r, 5, 3), lean * t + (rand() - 0.5) * spread, 0.05 + t * h + (rand() - 0.5) * 0.12, 0.035 + rand() * 0.02, { s: [1.15, 0.85, 0.42], rz: (rand() - 0.5) * 1.2 }), pick(tones, rand), { shade: 0.2, jitter: 0.04, seed: i + 1 }));
  }
  return out;
}
// 이끼: 돌이나 기와 위에 얹는 둥근 초록 덩이 둘(큰 것과 작은 것). 가운데 아래가 원점.
export function mossTuft(r = 0.12, seed = 1, color = PAL.leaf[1]) {
  const rand = rngOf(seed * 7 + 1), a = rand() * TAU;
  return [
    paint(at(orb(r, 6, 3), 0, r * 0.2, 0, { s: [1.15, 0.62, 1], ry: a }), color, { shade: 0.22, jitter: 0.04, seed }),
    paint(at(orb(r * 0.62, 5, 3), Math.cos(a) * r * 0.85, r * 0.14, Math.sin(a) * r * 0.85, { s: [1.1, 0.6, 1] }), shadeOf(color, 1.12), { shade: 0.2, jitter: 0.04, seed: seed + 1 }),
  ];
}
// 풀 포기: 벽 발치에 난 뾰족한 풀잎 몇 가닥. 바닥 가운데가 원점.
export function grassClump(seed = 1, h = 0.3, tones = PAL.grass) {
  const rand = rngOf(seed * 11 + 2), out = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + rand(), lean = 0.25 + rand() * 0.3, hh = h * (0.7 + rand() * 0.5);
    out.push(paint(at(new THREE.ConeGeometry(0.045, hh, 3, 1, true), Math.cos(a) * 0.06, hh * 0.46, Math.sin(a) * 0.06, { rz: -Math.cos(a) * lean, rx: Math.sin(a) * lean }), tones[(i + seed) % tones.length], { shade: 0.3, jitter: 0.03, seed: i + 1 }));
  }
  return out;
}
// 매단 판 간판: 가로대(쇠 팔)에 사슬 둘로 매단 나무 판. 가로대 가운데가 원점이고 판은 앞(+z)을 본다. 돌려주는 것은 [조각 목록, 판 가운데 y].
export function hangBoard(w = 0.8, h = 0.5, { color = PAL.wood[2], rim = PAL.wood[3], drop = 0.16 } = {}) {
  const out = [paint(wallBox(w + 0.24, 0.045, 0.045), IRON, { shade: 0, jitter: 0 })];
  const cy = -drop - h / 2;
  for (const s of [1, -1]) {
    out.push(paint(at(wallBox(0.022, drop + 0.04, 0.022), s * (w / 2 - 0.1), -drop / 2, 0), IRON, { shade: 0, jitter: 0 }));
    out.push(paint(at(orb(0.035, 5, 3), s * (w / 2 + 0.12), 0, 0), IRON, { shade: 0, jitter: 0 }));
  }
  out.push(paint(at(new THREE.BoxGeometry(w, h, 0.05), 0, cy, 0), color, { shade: 0.1, jitter: 0.02, seed: 3 }));
  for (const s of [1, -1]) out.push(paint(at(wallBox(w + 0.05, 0.05, 0.07), 0, cy + s * (h / 2), 0), rim, { shade: 0.04, jitter: 0.01 }));
  return [out, cy];
}
// 둥근 쇠 장식(까치발 밑의 소용돌이): xy 면에 선 반 고리. 가운데가 원점.
export const scroll = (r = 0.14, tube = 0.018, arc = Math.PI * 1.25) => paint(torus(r, tube, 7, 3, arc), IRON, { shade: 0, jitter: 0 });
// 작은 전구 알(줄 전구, 무대 발등). 불빛 색으로 칠한 단단한 조각이다.
export const bulb = (r = 0.055, color = PAL.glow) => paint(orb(r, 5, 3), color, { shade: 0.1, jitter: 0 });

// 두 점 사이에 늘어진 밧줄
export function rope(a, b, { sag = 0.18, r = 0.035, seg = 6, color = '#C9A36B' } = {}) {
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  mid.y -= sag * 2;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  return paint(new THREE.TubeGeometry(curve, seg, r, 5, false), color, { shade: 0.08 });
}

// 두 점을 잇는 둥근 막대(끝이 막힌 여섯 모 기둥)
export function rod(a, b, r = 0.03, { seg = 6, color = PAL.wood[1], shade = 0.1 } = {}) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, color, { shade });
}

// ── 불 켜진 창 ────────────────────────────────────────────────────────
// 벽 면(z=0)에 붙는 창. 가운데가 원점. 돌려주는 것은 Bag.
export function litWindow(w = 0.9, h = 1.0, { frame = PAL.wood[1], sill = true, arch = false, bars = true, t = 0.1, sillColor = PAL.wood[2] } = {}) {
  const bag = new Bag();
  const f = 0.11;
  bag.put('glow', at(new THREE.PlaneGeometry(w, h), 0, 0, 0.035), PAL.glow, { shade: 0.16, jitter: 0 });
  if (arch) bag.put('glow', at(new THREE.CircleGeometry(w / 2, 10, 0, Math.PI), 0, h / 2, 0.035), PAL.glow, { shade: 0, jitter: 0 });
  bag.put('solid', at(cbox(f, h + f, t, 0.03), -w / 2, 0, 0.04), frame);
  bag.put('solid', at(cbox(f, h + f, t, 0.03), w / 2, 0, 0.04), frame);
  bag.put('solid', at(cbox(w + f * 2, f, t, 0.03), 0, -h / 2, 0.04), frame);
  if (arch) {
    const ring = new THREE.TorusGeometry(w / 2, f * 0.5, 4, 8, Math.PI);
    bag.put('solid', at(ring, 0, h / 2, 0.04), frame);
  } else bag.put('solid', at(cbox(w + f * 2, f, t, 0.03), 0, h / 2, 0.04), frame);
  if (bars) {
    bag.put('solid', at(new THREE.BoxGeometry(0.05, h + (arch ? w / 2 : 0), 0.05), 0, arch ? w / 4 : 0, 0.05), frame, { shade: 0.05 });
    bag.put('solid', at(new THREE.BoxGeometry(w, 0.05, 0.05), 0, 0, 0.05), frame, { shade: 0.05 });
  }
  if (sill) {
    bag.put('solid', at(cbox(w + f * 3.2, 0.09, t + 0.12, 0.03), 0, -h / 2 - f * 0.75, 0.09), sillColor);
    // 창턱을 받치는 작은 받침 둘
    for (const s of [1, -1]) bag.put('solid', at(new THREE.BoxGeometry(0.07, 0.12, 0.12), s * (w / 2 + f * 0.55), -h / 2 - f * 0.75 - 0.1, 0.07), frame, { shade: 0.1, jitter: 0.01 });
  }
  return bag;
}

// 바구니: 바닥이 좁고 위가 넓은 그릇과 둥근 테. 바닥 가운데가 원점, 테 높이가 h.
export function basket(r = 0.22, h = 0.2, { color = PAL.wheat[3], seg = 8 } = {}) {
  return [
    paint(lathe([[0.001, 0], [r * 0.78, 0], [r * 0.94, h * 0.5], [r, h], [r * 0.9, h], [0.001, h * 0.2]], seg), color, { shade: 0.2, jitter: 0.03, seed: 3 }),
    paint(at(torus(r * 0.98, 0.026, seg, 3), 0, h, 0, { rx: Math.PI / 2 }), shadeOf(color, 0.82), { shade: 0, jitter: 0.02 }),
  ];
}

// ── 돌 받침 ───────────────────────────────────────────────────────────
// 네모 둘레를 따라 색과 크기가 조금씩 다른 돌을 놓는다. 바닥(y=0)에서 위로.
export function stoneRing(w, d, { h = 0.46, out = 0.12, seed = 1, tones = PAL.stone, size = 0.95, skip = null } = {}) {
  const rand = rngOf(seed);
  const list = [];
  const sides = [
    { len: w, ox: -w / 2, oz: d / 2, dx: 1, dz: 0, ry: 0 },
    { len: d, ox: w / 2, oz: d / 2, dx: 0, dz: -1, ry: Math.PI / 2 },
    { len: w, ox: w / 2, oz: -d / 2, dx: -1, dz: 0, ry: Math.PI },
    { len: d, ox: -w / 2, oz: -d / 2, dx: 0, dz: 1, ry: -Math.PI / 2 },
  ];
  sides.forEach((side, si) => {
    const n = Math.max(2, Math.round(side.len / size));
    // 긴 돌과 짧은 돌을 번갈아 놓는다(길이가 고르면 벽돌처럼 보인다)
    const wts = Array.from({ length: n }, (_, i) => ((i + si) % 2 ? 0.74 : 1.26) * (0.86 + rand() * 0.28));
    const sum = wts.reduce((s, x) => s + x, 0);
    let acc = 0;
    const cuts = [0, ...wts.map((x) => (acc += x) / sum)];
    for (let i = 0; i < n; i++) {
      const a = cuts[i] * side.len, b = cuts[i + 1] * side.len;
      const mid = (a + b) / 2;
      if (skip?.(si, mid - side.len / 2)) continue;
      const hh = h * (0.82 + rand() * 0.3);
      const depth = out * 2 + 0.2 + rand() * 0.05;
      const tone = pick(tones, rand);
      const yaw = side.ry; // 돌을 비뚤게 돌리지 않는다(돌 받침 바깥 둘레, 곧 바닥 크기가 그대로)
      // 긴 돌 몇 개는 아래 큰 돌과 위 작은 돌 두 켜로 나눈다
      const split = b - a > size * 0.95 && rand() < 0.45;
      const pieces = split ? [[b - a - 0.035, hh * 0.56, depth, hh * 0.28, 0, tone], [(b - a) * 0.8, hh * 0.44 - 0.03, depth - 0.05, hh * 0.78 + 0.015, (rand() - 0.5) * (b - a) * 0.16, pick(tones, rand)]] : [[b - a - 0.035, hh, depth, hh / 2, 0, tone]];
      pieces.forEach(([len, ph, dep, cy, shift, color], k) => {
        const stone = cbox(len, ph, dep, Math.min(0.07, ph * 0.3));
        stone.translate(shift, cy, -k * 0.025);
        at(stone, 0, 0, 0, { ry: yaw });
        stone.translate(side.ox + side.dx * mid, 0, side.oz + side.dz * mid);
        list.push(paint(stone, color, { shade: 0.14, jitter: 0.03, seed: si * 50 + i * 3 + k + 1 }));
      });
    }
  });
  // 모서리 돌
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const hh = h * 1.12;
    list.push(paint(at(cbox(out * 2 + 0.3, hh, out * 2 + 0.3, 0.08), sx * w / 2, hh / 2, sz * d / 2), tones[(sx + sz + 2) % tones.length], { shade: 0.14, jitter: 0.03 }));
  }
  return list;
}

// 등불(기둥이나 벽에 다는 작은 등). 고리 달린 윗부분이 원점.
export function lantern(scale = 1) {
  const bag = new Bag();
  const s = scale;
  // 손톱만 한 조각이라 모서리를 잘게 둥글리지 않는다(둥근 기둥 셋에 세모 432개 → 128개)
  bag.put('solid', at(lathe([[0.13, -0.025], [0.115, 0.02], [0.09, 0.025], [0.001, 0.025]], 8), 0, -0.03 * s, 0, { s }), '#4A4E57');
  bag.put('solid', at(new THREE.ConeGeometry(0.13, 0.1, 8), 0, -0.1 * s, 0, { s }), '#4A4E57');
  bag.put('glow', at(lathe([[0.1, -0.1], [0.085, 0.1]], 8), 0, -0.25 * s, 0, { s }), PAL.glow, { shade: 0.1, jitter: 0 });
  bag.put('solid', at(lathe([[0.001, -0.025], [0.075, -0.025], [0.09, -0.01], [0.11, 0.025], [0.001, 0.025]], 8), 0, -0.37 * s, 0, { s }), '#4A4E57');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    bag.put('solid', at(new THREE.BoxGeometry(0.018, 0.22, 0.018), Math.cos(a) * 0.1 * s, -0.25 * s, Math.sin(a) * 0.1 * s, { s }), '#4A4E57', { shade: 0 });
  }
  return bag;
}

export { THREE, PAL, MAT, paint, at, merge, rngOf, pick, drum, orb };
