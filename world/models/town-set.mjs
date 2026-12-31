// 마을 건물 여섯 채와, 나머지 여섯 채(town-more.mjs)가 같이 쓰는 도구. 바닥 가운데가 원점, 앞이 +z, 차지하는 땅은 6.4 x 6 안쪽.
// 큰 몸통은 모두 bag에 넣는다: 흐린 미리 보기(isle.setGhost)는 extra로 단 움직이는 것을 보여 주지 않는다.
// buildings.mjs와 서로 부르므로 그쪽 것은 함수 안에서만 읽는다.
import { THREE, PAL, MAT, orb, drum, torus, lathe, at, paint, merge, rngOf, pick, lerp } from '../kit.mjs';
import { cbox, sheet, Bag, finish, plank, post, rope, rod, bulb, litWindow, stoneRing, lantern, TAU, pottedPlant, basket, bloom, leafClump, wallBox, decal, poly, grassClump, curtains, shadeBand, nailHeads, mossTuft, tiledRoof } from './parts.mjs';
import { itemBag, crateParts } from './items.mjs';
import { bar, cottage, cottageFine, door, doorMat, dressedWindow, windowHood, flowerBox, chimney } from './buildings.mjs';

export const W = PAL.wood, IRON = '#4A4E57', WHITE = PAL.cloth.white;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const p = (geo, color, shade = 0.14, seed = 1) => paint(geo, color, { shade, jitter: 0.02, seed });
export const flat = (geo, color) => paint(geo, color, { shade: 0, jitter: 0 });
export const moved = (list, x, y, z, opts) => list.map((g) => at(g, x, y, z, opts));
export const darker = (c, k = 0.84) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
// 색 하나로 만든 기와 네 색
export const tones = (c) => [c, darker(c, 0.9), darker(c, 1.1), darker(c, 0.78)];

// 앞으로 박공이 보이는 오두막: 용마루가 앞뒤로 간다. 앞벽 면은 fz = z0 + len / 2
export function gableFront(bag, z0, { len, wide, x = 0, ...o }) {
  const b = new Bag();
  const c = cottage(b, { w: len, d: wide, ...o });
  cottageFine(b, c, { seed: o.seed, clear: [-9, 9] });
  bag.place(b, x, 0, z0, { ry: -Math.PI / 2 });
  return { ...c, fz: z0 + len / 2 };
}
// 쇠 다리에 널을 얹은 긴 의자. 바닥 가운데가 원점, 앞이 +z
export function bench(tone = 0, w = 1.4) {
  const out = [], x = w / 2 - 0.15;
  for (const s of [1, -1]) out.push(bar(V3(s * x, 0, 0.16), V3(s * x, 0.44, 0.14), 0.08, IRON), bar(V3(s * x, 0, -0.2), V3(s * x, 0.92, -0.26), 0.08, IRON));
  for (let i = 0; i < 3; i++) out.push(plank(w, 0.06, 0.13, i + tone).translate(0, 0.46, 0.14 - i * 0.15));
  for (let i = 0; i < 2; i++) out.push(at(plank(w, 0.13, 0.05, i + tone + 1), 0, 0.66 + i * 0.18, -0.24));
  return out;
}
// 칸마다 색이 다른 격자 면(줄무늬 천, 기와 돔, 무늬 옷감). colorAt(i, j) → 색
export function tinted(nu, nv, fn, colorAt, { both = false, flip = false, shade = 0.1 } = {}) {
  const g = sheet(nu, nv, fn, { flip }).toNonIndexed();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const q = Math.floor(i / 6);
    c.set(colorAt(q % nu, Math.floor(q / nu))).multiplyScalar(1 - shade / 2 + (shade * (pos.getY(i) - min.y)) / Math.max(1e-4, max.y - min.y));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!both) return g;
  const back = g.clone(), n = back.attributes.normal.array;
  for (const { array } of [back.attributes.position, back.attributes.normal, back.attributes.color]) for (let t = 0; t < array.length; t += 9) for (let k = 0; k < 3; k++) [array[t + 3 + k], array[t + 6 + k]] = [array[t + 6 + k], array[t + 3 + k]];
  for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return merge([g, back]);
}
// 모서리가 둥근 네모(e가 클수록 네모나다) 둘레의 점
export const ovalAt = (a, w, d, e = 3.4) => {
  const f = (v, half) => Math.sign(v) * Math.abs(v) ** (2 / e) * half;
  return [f(Math.cos(a), w / 2), f(Math.sin(a), d / 2)];
};
// 마당: 땅빛이 조금씩 다른 바닥과 둘레 돌. open: 앞쪽 드나드는 자리의 반 너비
export function yard(bag, w, d, { x = 0, z = 0, color = PAL.sand[1], edge = PAL.stone, open = 1, seed = 1, h = 0.07, step = 0.46, e = 3.4 } = {}) {
  const rand = rngOf(seed);
  bag.add('solid', paint(sheet(36, 4, (u, v) => { const [px, pz] = ovalAt(u * TAU, w, d, e); return [x + px * v, h - v ** 8 * h, z + pz * v]; }, { flip: true }), color, { shade: 0, jitter: 0.045, seed }));
  const pts = Array.from({ length: 241 }, (_, i) => ovalAt((i / 240) * TAU, w - 0.2, d - 0.2, e));
  let far = 0;
  for (let i = 1; i < pts.length && edge; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    far += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (far < step) continue;
    far = 0;
    if (b[1] > 0 && Math.abs(b[0]) < open) continue;
    bag.add('solid', p(at(cbox(step * (0.8 + rand() * 0.14), 0.15 + rand() * 0.06, 0.2, 0.05), x + b[0], 0.08, z + b[1], { ry: -Math.atan2(b[1] - a[1], b[0] - a[0]) }), pick(edge, rand), 0.14, i));
  }
}
// 그림 모양대로 오려 낸 두툼한 판. draw(shape)로 테두리를 그린다. 뒷면이 z=0
export function cutout(draw, d = 0.1, bevel = 0.03, seg = 6) {
  const shape = new THREE.Shape();
  draw(shape);
  return new THREE.ExtrudeGeometry(shape, { depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: seg }).translate(0, 0, bevel);
}
// 늘어진 줄 위의 한 점(rope와 같은 곡선)
export const along = (a, b, sag, t) => V3().lerpVectors(a, b, t).add(V3(0, -sag * 4 * t * (1 - t), 0));
// 세모 깃발 줄
export function flags(a, b, { n = 8, sag = 0.3, w = 0.24, h = 0.28, colors = [PAL.cloth.red, PAL.cloth.yellow, PAL.cloth.sky, WHITE, PAL.cloth.mint, PAL.cloth.pink] } = {}) {
  const ry = -Math.atan2(b.z - a.z, b.x - a.x);
  return [rope(a, b, { sag, r: 0.016, seg: 8 }), ...Array.from({ length: n }, (_, i) => {
    const q = along(a, b, sag, (i + 0.5) / n);
    return at(poly([[-w / 2, 0, 0], [w / 2, 0, 0], [0, -h, 0]], colors[i % colors.length], { both: true }), q.x, q.y, q.z, { ry, rx: ((i % 3) - 1) * 0.16 });
  })];
}
// 바퀴: 고무 테, 쇠 테, 살, 가운데 통. 가운데가 원점이고 앞(+z)을 본다
export function wheel(r, { tube = 0.05, spokes = 10, tire = '#3A3D44', color = PAL.metal[2], seg = 22 } = {}) {
  const out = [];
  if (tire) out.push(p(torus(r - tube, tube, seg, 5), tire, 0.1), flat(torus(r - tube * 2.2, tube * 0.42, seg, 4), color));
  for (let i = 0; i < spokes; i++) out.push(flat(at(new THREE.BoxGeometry(tube * 0.26, r - tube * 2, tube * 0.26).translate(0, (r - tube * 2) / 2, 0), 0, 0, 0, { rz: (i / spokes) * TAU }), color));
  if (spokes) out.push(p(at(drum(tube * 1.1, tube * 1.1, tube * 3, { seg: 8, bevel: 0.01 }), 0, 0, 0, { rx: Math.PI / 2 }), color, 0.1));
  return out;
}
// 큰 꽃 한 송이(간판): 끝이 갈라진 꽃잎 여덟 장. 가운데가 원점, 앞이 +z
export function bigBloom(r, [deep, mid, tip], n = 8) {
  const out = [];
  for (let k = 0; k < n; k++) out.push(at(tinted(6, 5, (u, v) => {
    const a = (u - 0.5) * 2, far = r * (0.12 + 0.88 * v * (1 - 0.09 * (1 - Math.cos(a * Math.PI * 2.5)) * v));
    return [a * r * 0.4 * Math.sin(Math.PI * (0.1 + v * 0.62)) , far, (0.1 + 0.1 * Math.sin(v * 3) - 0.1 * a * a * v) * r + (k % 2) * r * 0.05];
  }, (i, j) => [deep, mid, mid, tip, tip][j], { both: true, shade: 0 }), 0, 0, 0, { rz: (k / n) * TAU }));
  out.push(p(at(orb(r * 0.2, 12, 8), 0, 0, r * 0.18, { s: [1, 1, 0.6] }), PAL.wheat[1], 0.2));
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, q = r * 0.17 * Math.sqrt((i + 0.5) / 16);
    out.push(flat(at(orb(r * 0.035, 5, 3), Math.cos(a) * q, Math.sin(a) * q, r * (0.3 - (q / r) ** 2 * 2.4)), i % 3 ? PAL.wheat[2] : PAL.wood[0]));
  }
  return out;
}

// ── 움직이는 것 ───────────────────────────────────────────────────────
const move = (node, update) => { node.userData.update = (dt, t) => update(t); update(0); return node; };
export { move };
// 바람에 나부끼는 천. make(): 위쪽 가운데가 원점인 xy 면의 도형. 위(y=0)나 왼쪽(pole)은 매여 있고 먼 쪽일수록 크게 흔들린다
export function waving(make, { amp = 0.12, speed = 2.2, phase = 0, span = 1, pole = false } = {}) {
  const geo = make(), pos = geo.attributes.position, rest = pos.array.slice();
  const cloth = new THREE.Mesh(geo, MAT.toy);
  cloth.castShadow = cloth.receiveShadow = true;
  cloth.frustumCulled = false;
  return move(cloth, (t) => {
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]], far = (pole ? x : -y) / span;
      pos.setZ(i, z + Math.sin(t * speed + phase - far * 2.6 + (pole ? y : x) * 1.4) * amp * far);
    }
    pos.needsUpdate = true;
  });
}
// 꽃밭 위를 도는 나비. spots: [x, y, z, 도는 반지름]
export function butterflies(spots, color = PAL.cloth.yellow) {
  const wing = merge([poly([[0, 0, 0], [0.05, 0, 0.12], [0.2, 0, 0.14], [0.17, 0, 0.01], [0.13, 0, -0.1], [0.04, 0, -0.08]], color, { toward: [0, 1, 0], both: true })]);
  const mesh = new THREE.InstancedMesh(wing, MAT.toy, spots.length * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  mesh.frustumCulled = false;
  return move(mesh, (t) => {
    spots.forEach(([x, y, z, r], i) => {
      const a = t * (0.7 + i * 0.13) + i * 2.1, flap = 0.25 + Math.abs(Math.sin(t * 11 + i)) * 1.05;
      for (const s of [0, 1]) {
        q.setFromEuler(e.set(0, -a + s * Math.PI, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, flap)));
        mesh.setMatrixAt(i * 2 + s, m.compose(V3(x + Math.cos(a) * r, y + Math.sin(t * 2.3 + i) * 0.16, z + Math.sin(a) * r), q, V3(1, 1, 1)));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
}

// ── 건물 ──────────────────────────────────────────────────────────────
export const TOWN_SET = {
  // 꽃 농원: 둥근 유리 온실과 큰 코스모스, 옆은 코스모스 밭, 앞은 꽃 수레
  garden(bag) {
    const cx = -1.05, hw = 1.62, y0 = 0.5, H = 2.75, zb = -2.45, zf = 0.6, frame = WHITE;
    const prof = (u, k = 0) => {
      const c = Math.cos(u * Math.PI), s = Math.sin(u * Math.PI);
      return [cx - Math.sign(c) * Math.abs(c) ** 0.62 * (hw + k), y0 + s ** 0.8 * (H + k)];
    };
    bag.add('solid', moved(stoneRing(hw * 2, zf - zb, { h: 0.5, out: 0.06, seed: 21, tones: PAL.brick, size: 0.62 }), cx, 0, (zf + zb) / 2), p(at(cbox(hw * 2, 0.3, zf - zb, 0.03), cx, 0.18, (zf + zb) / 2), PAL.soil[1], 0.05));
    bag.add('solid', [zf, zb].map((z) => bar(V3(cx - hw - 0.08, y0, z), V3(cx + hw + 0.08, y0, z), 0.12, frame)));
    // 살대: 둥근 갈비 다섯과 길이로 가는 것 일곱
    for (let i = 0; i < 5; i++) {
      const z = lerp(zb, zf, i / 4), t = i % 4 ? 0.045 : 0.075;
      for (let k = 0; k < 14; k++) { const [a, b] = [prof(k / 14), prof((k + 1) / 14)]; bag.add('solid', rod(V3(a[0], a[1], z), V3(b[0], b[1], z), t, { seg: 5, color: frame })); }
    }
    for (const u of [0, 0.13, 0.26, 0.38, 0.5, 0.62, 0.74, 0.87, 1]) { const [x, y] = prof(u); bag.add('solid', bar(V3(x, y, zb), V3(x, y, zf), u === 0.5 ? 0.13 : 0.075, frame)); }
    bag.add('glass', p(sheet(28, 4, (u, v) => { const [x, y] = prof(u, -0.02); return [x, y, lerp(zb, zf, v)]; }, { both: true }), '#BDE6E4', 0.1));
    for (const z of [zf, zb]) bag.add('glass', p(sheet(18, 3, (u, v) => { const [x, y] = prof(u, -0.02); return [x, lerp(y0, y, v), z]; }, { both: true }), '#BDE6E4', 0.1));
    // 유리에 비친 빛줄기
    for (const [x, y, w] of [[-0.95, 1.7, 0.16], [-0.7, 1.75, 0.07], [0.88, 1.75, 0.12]]) bag.add('glass', flat(at(poly([[0, 0, 0], [w, 0, 0], [w + 0.3, 0.75, 0], [0.3, 0.75, 0]], '#FFFFFF'), cx + x, y, zf + 0.03), '#FFFFFF'));
    // 앞쪽 창살과 두 짝 문
    const topAt = (x) => { let y = y0; for (let u = 0; u <= 1; u += 0.01) { const q = prof(u); if (Math.abs(q[0] - cx - x) < 0.05) y = Math.max(y, q[1]); } return y; };
    for (const x of [-1.12, -0.6, 0.6, 1.12]) bag.add('solid', bar(V3(cx + x, y0, zf), V3(cx + x, topAt(x), zf), Math.abs(x) < 1 ? 0.12 : 0.07, frame));
    bag.add('solid', bar(V3(cx - hw, 1.35, zf), V3(cx - 0.6, 1.35, zf), 0.07, frame), bar(V3(cx + 0.6, 1.35, zf), V3(cx + hw, 1.35, zf), 0.07, frame), bar(V3(cx - 1.35, 2.4, zf), V3(cx + 1.35, 2.4, zf), 0.12, frame));
    for (const s of [1, -1]) {
      const d = cx + s * 0.29;
      bag.add('solid', p(at(cbox(0.52, 0.62, 0.07, 0.02), d, y0 + 0.38, zf + 0.03), PAL.cloth.mint, 0.12), bar(V3(d - 0.23, y0 + 0.1, zf + 0.04), V3(d - 0.23, 2.34, zf + 0.04), 0.07, PAL.cloth.mint), bar(V3(d + 0.23, y0 + 0.1, zf + 0.04), V3(d + 0.23, 2.34, zf + 0.04), 0.07, PAL.cloth.mint), bar(V3(d - 0.23, 1.6, zf + 0.04), V3(d + 0.23, 1.6, zf + 0.04), 0.05, PAL.cloth.mint), flat(at(orb(0.05, 6, 4), cx + s * 0.07, 1.3, zf + 0.1), PAL.wheat[1]));
    }
    for (let k = 1; k <= 2; k++) bag.add('solid', p(at(cbox(1.35 + k * 0.2, 0.2, 0.36 * k + 0.1, 0.05), cx, 0.42 - k * 0.16, zf + 0.2 * k), PAL.stone[k], 0.12, k));
    // 온실 안: 양옆 받침대의 화분과 가운데 큰 잎나무
    for (const s of [1, -1]) {
      bag.add('solid', p(at(cbox(0.66, 0.08, 2.6, 0.02), cx + s * 1.12, 1.0, -0.95), W[2], 0.06));
      for (let i = 0; i < 4; i++) bag.add('solid', moved(pottedPlant(20 + i + s * 3, { s: 1.35 }), cx + s * 1.1, 1.04, 0.15 - i * 0.68));
      const [hx, hy] = [cx + s * 0.72, 2.42];
      bag.add('solid', rod(V3(hx, hy + 0.55, 0.15), V3(hx, hy, 0.15), 0.012, { seg: 4, color: IRON }), moved(basket(0.2, 0.18, { color: W[2] }), hx, hy - 0.14, 0.15), moved(leafClump(0.24, 7 + s), hx, hy, 0.16), [0, 1, 2].flatMap((i) => moved(bloom(0.1, [PAL.cloth.red, WHITE, PAL.cloth.yellow][i]), hx - 0.14 + i * 0.14, hy + 0.08 + (i % 2) * 0.07, 0.36)));
    }
    bag.add('solid', moved(leafClump(0.75, 3, PAL.leaf, 14), cx, 1.1, -1.5));
    // 큰 코스모스 간판
    const sy = y0 + H + 0.42;
    bag.add('solid', rod(V3(cx, sy - 0.6, zf - 0.02), V3(cx, sy, zf + 0.02), 0.07, { color: PAL.leaf[0] }), moved(bigBloom(0.86, ['#D9628F', PAL.blossom[1], PAL.blossom[2]]), cx, sy + 0.12, zf + 0.02, { rx: -0.08 }));
    for (const s of [1, -1]) bag.add('solid', at(p(sheet(4, 4, (u, v) => [v * 0.8, 0.12 + Math.sin(v * 2.6) * 0.16 + (u - 0.5) * 0.34 * Math.sin(Math.PI * (0.06 + v * 0.94)), 0.05 * Math.sin(u * Math.PI)], { both: true }), PAL.leaf[1], 0.2), cx, sy - 0.64, zf + 0.12, { ry: s > 0 ? 0 : Math.PI }));
    // 코스모스 밭: 널로 두른 흙 두둑 셋
    bag.add('solid', p(at(cbox(2.06, 0.1, 3.5, 0.02), 1.87, 0.03, -0.65), PAL.soil[3], 0));
    const rand = rngOf(5), hues = [PAL.blossom[0], PAL.blossom[3], WHITE, PAL.blossom[1], '#D9628F'];
    [1.18, 1.86, 2.54].forEach((x, b) => {
      const z0 = -2.35, z1 = 1.35 - b * 0.18;
      bag.add('solid', p(sheet(4, 10, (u, v) => [x + (u - 0.5) * 0.56, 0.05 + Math.sin(u * Math.PI) * 0.2 + rand() * 0.02, lerp(z0, z1, v)]), PAL.soil[1], 0.22, b));
      for (let i = 0; i < 11; i++) {
        const z = lerp(z0 + 0.2, z1 - 0.12, i / 10), px = x + (rand() - 0.5) * 0.3, hh = 0.55 + rand() * 0.42, lean = (rand() - 0.5) * 0.24;
        bag.add('solid', rod(V3(px, 0.15, z), V3(px + lean, 0.15 + hh, z + 0.06), 0.018, { seg: 3, color: PAL.leaf[1] }));
        for (let k = 0; k < 3; k++) bag.add('solid', at(poly([[0, 0, 0], [0.16, 0.13, 0.03], [0.3, 0.1, 0], [0.16, 0.05, -0.03]], PAL.leaf[k], { both: true }), px + lean * 0.4, 0.2 + k * 0.13, z, { ry: k * 2.3 + i }));
        bag.add('solid', moved(bloom(0.17 + rand() * 0.04, hues[(i + b * 2) % 5]), px + lean, 0.18 + hh, z + 0.08, { rx: -0.75 - rand() * 0.25, ry: (rand() - 0.5) * 0.5 }));
      }
      bag.add('solid', p(at(cbox(0.66, 0.2, 0.08, 0.02), x, 0.1, z1 + 0.02), W[b], 0.1));
    });
    for (const x of [0.84, 2.9]) bag.add('solid', bar(V3(x, 0.1, -2.4), V3(x, 0.1, x > 2 ? 1.0 : 1.36), 0.09, W[1], 0.2));
    // 꽃 수레
    const cart = [];
    for (let i = 0; i < 4; i++) cart.push(plank(1.3, 0.07, 0.19, i).translate(0, 0.52, -0.3 + i * 0.2));
    for (const s of [1, -1]) cart.push(plank(1.34, 0.26, 0.07, s + 2).translate(0, 0.68, s * 0.42), plank(0.07, 0.26, 0.8, s + 1).translate(s * 0.64, 0.68, 0), bar(V3(0.6, 0.56, s * 0.34), V3(1.32, 0.78, s * 0.3), 0.07, W[3]), ...moved(wheel(0.36, { tube: 0.045, spokes: 8, tire: W[3], color: W[0], seg: 16 }), -0.2, 0.36, s * 0.53));
    cart.push(bar(V3(1.28, 0.78, -0.32), V3(1.28, 0.78, 0.32), 0.06, W[1]), bar(V3(0.52, 0, 0), V3(0.52, 0.5, 0), 0.08, W[1]));
    for (let i = 0; i < 8; i++) {
      const [x, z] = [-0.48 + (i % 4) * 0.32, i < 4 ? 0.2 : -0.18], c = [PAL.cloth.yellow, PAL.cloth.red, WHITE, PAL.blossom[0]][(i * 3 + (i >> 2)) % 4];
      cart.push(...moved(leafClump(0.24, i + 2), x, 0.72, z), ...moved(bloom(0.13, c), x - 0.05, 1.02, z + 0.1, { rx: -0.7 }), ...moved(bloom(0.11, c), x + 0.1, 0.94, z + 0.17, { rx: -0.35 }));
    }
    bag.add('solid', moved(cart, -2.35, 0, 1.95, { ry: 0.2 }));
    bag.add('solid', [[0.25, 1.65, 0.24], [0.6, 2.2, 0.2]].map(([x, z, r], i) => p(at(lathe([[0.001, 0], [r * 0.8, 0], [r, r * 1.5], [r * 1.12, r * 1.5], [r * 1.12, r * 1.7], [0.001, r * 1.6]], 12), x, 0, z), PAL.brick[i * 2], 0.2)), moved(leafClump(0.34, 12, PAL.leaf, 10), 0.25, 0.42, 1.65), moved(bloom(0.15, PAL.cloth.red), 0.2, 0.78, 1.8, { rx: -0.4 }), moved(bloom(0.13, PAL.cloth.yellow), 0.42, 0.66, 1.82, { rx: -0.3 }), moved(leafClump(0.26, 14), 0.6, 0.34, 2.2), moved(bloom(0.14, WHITE), 0.6, 0.6, 2.34, { rx: -0.5 }));
    bag.add('fine', [[cx - hw - 0.25, -1.6], [cx - hw - 0.2, 0.3], [cx + hw - 0.1, 0.95], [3.05, 0.2], [0.7, -2.5]].flatMap(([x, z], i) => moved(grassClump(i + 2, 0.32), x, 0, z)), moved(mossTuft(0.13, 3), cx - 1.3, 0.48, zf + 0.12), moved(doorMat(PAL.cloth.mint, 0.9), cx, 0.02, zf + 1.05), nailHeads([-0.62, 0.62].flatMap((x) => [[cx + x, 0.6, zf + 0.07], [cx + x, 2.4, zf + 0.07]]), { r: 0.03 }));
    return { data: { anchor: 5.0, size: [6.0, 5.2], door: V3(cx, 0, 2.2), name: 'garden' }, extra: (group) => group.add(butterflies([[1.8, 1.55, 0.4, 0.6], [2.2, 1.35, -1.2, 0.5], [-1.9, 1.75, 2.0, 0.42]])) };
  },

  // 옷 공방: 분홍 기와집에 큰 티셔츠를 널었다. 앞은 베틀, 옆은 물들인 천이 나부끼는 빨랫줄
  weave(bag) {
    const roof = tones(PAL.blossom[1]), b = new Bag(), z0 = -1.0, C = PAL.cloth;
    const c = cottage(b, { w: 5.0, d: 2.9, wallH: 2.45, rise: 2.0, over: 0.45, side: 0.4, colors: roof, seed: 33, tone: 2, cols: 9, rows: 5, frame: W[0] });
    cottageFine(b, c, { seed: 33, clear: [-0.5, 1.2] });
    const fz = 1.48;
    door(b, 0.2, c.y0, fz, { w: 1.0, h: 1.75, color: C.sky, frame: WHITE, steps: 2 });
    b.place(litWindow(1.0, 1.05, { frame: WHITE, sillColor: WHITE }), 1.72, c.y0 + 1.4, fz);
    b.add('fine', moved(curtains(1.0, 1.05, C.pink), 1.72, c.y0 + 1.4, fz), moved(windowHood(1.0, 1.05, roof[1]), 1.72, c.y0 + 1.4, fz));
    for (const s of [1, -1]) dressedWindow(b, s * 2.53, c.y0 + 1.35, 0, (s * Math.PI) / 2, { frame: W[0], shut: C.sky, span: 1.27, y0: c.y0, y1: c.y1, seed: 35 + s });
    const smoke = chimney(b, -1.75, -0.5, c.roofY(-0.5) - 0.4, c.ridgeY + 0.6, { w: 0.56 });
    bag.place(b, 0, 0, z0);
    // 지붕 앞의 큰 티셔츠: 두 장대에 건 줄과 빨래집게
    const ty = c.y1 + 1.35, tz = z0 + 1.35, tx = 0.35;
    for (const s of [1, -1]) bag.add('solid', post(0.06, 2.2, { color: W[3] }).translate(tx + s * 1.42, ty - 0.2, tz), p(at(orb(0.1, 8, 5), tx + s * 1.42, ty + 0.95, tz), C.red, 0.1));
    bag.add('solid', rope(V3(tx - 1.42, ty + 0.82, tz), V3(tx + 1.42, ty + 0.82, tz), { sag: 0.06, r: 0.025 }));
    const shirt = [p(cutout((s) => {
      s.moveTo(-0.62, -0.85); s.quadraticCurveTo(0, -0.93, 0.62, -0.85); s.quadraticCurveTo(0.55, -0.2, 0.6, 0.18); s.lineTo(0.86, -0.04); s.quadraticCurveTo(1.05, 0.08, 1.14, 0.3); s.quadraticCurveTo(0.86, 0.66, 0.5, 0.78);
      s.lineTo(0.28, 0.84); s.quadraticCurveTo(0, 0.5, -0.28, 0.84); s.lineTo(-0.5, 0.78); s.quadraticCurveTo(-0.86, 0.66, -1.14, 0.3); s.quadraticCurveTo(-1.05, 0.08, -0.86, -0.04); s.lineTo(-0.6, 0.18); s.quadraticCurveTo(-0.55, -0.2, -0.62, -0.85);
    }, 0.2, 0.06), C.yellow, 0.16)];
    shirt.push(p(sheet(14, 1, (u, v) => { const a = (u - 0.5) * 2, w = 0.28 + v * 0.07; return [a * w, 0.855 - (1 - a * a) * (0.17 + v * 0.07), 0.205]; }, { flip: false }), C.white, 0)); // 목둘레
    for (const s of [1, -1]) shirt.push(p(at(cbox(0.36, 0.075, 0.05, 0.02), s * 0.985, 0.14, 0.185, { rz: s * 0.9 }), C.white, 0.04));
    shirt.push(p(sheet(12, 1, (u, v) => [(u - 0.5) * 1.18, -0.75 - Math.cos((u - 0.5) * 3) * 0.05 - v * 0.05 + 0.02, 0.206]), C.white, 0));
    shirt.push(p(at(cutout((s) => { s.moveTo(0, -0.3); s.bezierCurveTo(-0.5, 0.02, -0.3, 0.4, 0, 0.17); s.bezierCurveTo(0.3, 0.4, 0.5, 0.02, 0, -0.3); }, 0.07, 0.025), 0, -0.1, 0.18), C.red, 0.12));
    shirt.push(poly([[-0.54, -0.6, 0.204], [-0.36, -0.1, 0.204], [-0.44, -0.62, 0.204]], darker(C.yellow, 0.86)), poly([[0.5, -0.66, 0.204], [0.38, 0.0, 0.204], [0.4, -0.68, 0.204]], darker(C.yellow, 0.86)));
    bag.add('solid', moved(shirt, tx, ty - 0.04, tz - 0.08, { s: 1.02 }));
    for (const s of [1, -1]) bag.add('solid', p(at(cbox(0.09, 0.3, 0.12, 0.02), tx + s * 0.42, ty + 0.76, tz + 0.06), W[2], 0.08));
    // 베틀: 위는 날실, 아래는 짜인 무늬 옷감(물결, 섬, 목화송이)
    const L = [], lw = 1.3;
    for (const s of [1, -1]) L.push(bar(V3(s * 0.82, 0, 0), V3(s * 0.82, 2.0, 0), 0.13, W[1]), bar(V3(s * 0.82, 0.06, -0.38), V3(s * 0.82, 0.06, 0.38), 0.13, W[3]), bar(V3(s * 0.82, 0.1, 0.34), V3(s * 0.82, 0.72, 0.03), 0.07, W[1]), p(at(orb(0.1, 8, 5), s * 0.82, 2.05, 0), W[3], 0.1));
    for (const [y, r] of [[1.84, 0.085], [0.46, 0.1]]) L.push(rod(V3(-0.95, y, 0.03), V3(0.95, y, 0.03), r, { seg: 8, color: W[2] }));
    for (let i = 0; i < 17; i++) L.push(flat(at(new THREE.BoxGeometry(0.018, 0.62, 0.018), -lw / 2 + (lw * i) / 16, 1.5, 0.06), i % 4 ? WHITE : C.sky));
    const row = [C.navy, C.sky, C.sky, C.white, C.mint, C.yellow, C.white, C.pink];
    L.push(tinted(13, 8, (u, v) => [(u - 0.5) * lw, 1.22 - v * 0.72, 0.075 + Math.sin(v * 3) * 0.02], (i, j) => (j === 2 && i % 3 !== 1 ? C.white : j === 4 && i % 4 === 1 ? PAL.leaf[0] : j === 6 && i % 3 === 1 ? C.red : row[j]), { shade: 0.06 }));
    L.push(plank(1.5, 0.1, 0.1, 1).translate(0, 1.27, 0.11), p(at(orb(0.09, 8, 5), 0.42, 1.42, 0.14, { s: [2.2, 0.7, 0.7] }), C.red, 0.1));
    bag.add('solid', moved(L, -1.75, 0, 1.3, { ry: 0.14 }));
    bag.add('solid', p(at(drum(0.26, 0.24, 0.1, { seg: 12, bevel: 0.03 }), -1.6, 0.46, 2.05), W[2], 0.1), [0, 1, 2].map((i) => bar(V3(-1.6 + Math.cos(i * 2.1) * 0.24, 0, 2.05 + Math.sin(i * 2.1) * 0.24), V3(-1.6 + Math.cos(i * 2.1) * 0.13, 0.42, 2.05 + Math.sin(i * 2.1) * 0.13), 0.06, W[3])));
    // 큰 실패와 바늘
    const spool = [];
    for (const y of [0.08, 1.02]) spool.push(p(at(drum(0.42, 0.42, 0.15, { seg: 18, bevel: 0.04 }), 0, y, 0), W[2], 0.1));
    spool.push(p(lathe(Array.from({ length: 23 }, (_, i) => [0.31 + (i % 2) * 0.03, 0.14 + i * 0.0365]), 18), C.red, 0.18), p(at(lathe([[0.001, -0.62], [0.03, -0.4], [0.04, 0.6], [0.055, 0.74], [0.001, 0.84]], 8), 0.44, 0.95, 0.3, { rz: -0.32 }), PAL.metal[2], 0.2));
    spool.push(rope(V3(0.33, 0.6, 0.1), V3(0.66, 1.62, 0.3), { sag: 0.22, r: 0.02, seg: 8, color: C.red }));
    bag.add('solid', moved(spool, -2.72, 0, 1.75, { s: 0.92 }));
    // 물들이는 통 셋과 목화 바구니
    [[1.05, 1.62, '#3E78C9'], [1.72, 1.86, C.yellow], [2.42, 1.62, '#D9628F']].forEach(([x, z, color], i) => {
      bag.add('solid', p(at(lathe([[0.26, 0], [0.33, 0.44], [0.29, 0.44], [0.27, 0.34]], 12), x, 0, z), W[i], 0.2, i), flat(at(torus(0.3, 0.022, 14, 4), x, 0.13, z, { rx: Math.PI / 2 }), IRON), flat(at(torus(0.325, 0.022, 14, 4), x, 0.34, z, { rx: Math.PI / 2 }), IRON), p(at(orb(0.12, 7, 4), x + 0.16, 0.42, z + 0.12, { s: [1.3, 0.7, 1] }), color, 0.12));
      bag.add('shiny', p(at(new THREE.CircleGeometry(0.28, 12), x, 0.37, z, { rx: -Math.PI / 2 }), color, 0));
    });
    bag.add('solid', moved(basket(0.32, 0.34, { seg: 12 }), -0.62, 0, 1.45), Array.from({ length: 9 }, (_, i) => p(at(orb(0.13, 7, 5), -0.62 + Math.cos(i * 2.4) * 0.17 * (i ? 1 : 0), 0.38 + (i < 3 ? 0.13 : 0), 1.45 + Math.sin(i * 2.4) * 0.17 * (i ? 1 : 0)), PAL.cotton[i % 3], 0.12, i)));
    // 빨랫줄
    const [la, lb] = [V3(0.95, 2.3, 1.12), V3(3.05, 2.3, 1.12)];
    for (const q of [la, lb]) bag.add('solid', post(0.065, 2.4, { color: W[1] }).translate(q.x, 1.2, q.z), bar(V3(q.x, 2.3, q.z - 0.26), V3(q.x, 2.3, q.z + 0.26), 0.07, W[3]));
    bag.add('solid', rope(la, lb, { sag: 0.05, r: 0.016 }));
    for (let i = 0; i < 7; i++) { const q = along(la, lb, 0.05, (i + 0.6) / 7.2); bag.add('solid', p(at(cbox(0.045, 0.13, 0.05, 0.012), q.x, q.y - 0.01, q.z + 0.01), W[2], 0.06)); }
    bag.add('fine', [[-2.75, 0.4], [2.75, 0.5], [-1.0, 0.95], [2.95, 1.9]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.28), x, 0, z)), moved(doorMat(C.navy, 0.9), 0.2, 0.02, z0 + fz + 1.05));
    const cloths = [
      [0.62, 1.15, (i, j) => [C.navy, '#3E78C9', '#3E78C9', C.sky, C.sky, C.white][Math.max(0, Math.min(5, j + ((i >> 1) % 2) - 1))]], // 쪽빛 물결
      [0.56, 0.95, (i, j) => (j % 3 === 1 && i % 3 === 1 ? C.white : C.yellow)], // 목화송이 점무늬
      [0.6, 1.25, (i, j) => (j < 1 ? C.white : j > 4 ? '#D9628F' : (i + j) % 4 === 0 ? C.white : C.pink)],
    ];
    return {
      data: { anchor: 6.1, size: [6.2, 5.2], door: V3(0.2, 0, 2.5), smoke: [smoke.add(V3(0, 0, z0))], name: 'weave' },
      extra(group) {
        cloths.forEach(([w, h, color], i) => {
          const q = along(la, lb, 0.05, (i + 0.5) / 3);
          const cloth = waving(() => tinted(8, 7, (u, v) => [(u - 0.5) * w, -v * h, 0], color, { both: true, shade: 0.05 }), { amp: 0.16, phase: i * 1.3, span: h });
          cloth.position.set(q.x, q.y - 0.03, q.z);
          group.add(cloth);
        });
      },
    };
  },

  // 별빛 과학관: 높은 배추밭 마을의 둥근 하얀 탑. 밤하늘빛 지붕이 갈라져 열리고 큰 망원경이 나온다. 앞마당에서 행성들이 돈다
  starlab(bag) {
    const cx = -0.75, cz = -0.75, R = 1.95, wy = 3.0, C = PAL.cloth, gold = PAL.wheat[1], night = ['#34508A', '#2F6199', '#3F5C96', '#2C4478'];
    const ringed = (geo) => at(geo, cx, 0, cz);
    // 돌 받침과 하얀 둥근 벽
    const rand = rngOf(8);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 18; i++) {
      const a = ((i + k * 0.5) / 18) * TAU;
      bag.add('solid', p(at(cbox(0.66, 0.3, 0.34, 0.06), cx + Math.cos(a) * (R - 0.1 - k * 0.04), 0.14 + k * 0.28, cz + Math.sin(a) * (R - 0.1 - k * 0.04), { ry: -a + Math.PI / 2 }), pick(PAL.stone, rand), 0.14, i + k * 20));
    }
    bag.add('solid', ringed(p(lathe([[R - 0.16, 0.5], [R - 0.2, wy - 0.1], [R - 0.02, wy - 0.02], [R + 0.06, wy + 0.06], [R + 0.06, wy + 0.2], [R - 0.1, wy + 0.24]], 40), PAL.plaster[2], 0.14)));
    for (const [y, r, color] of [[0.62, R - 0.13, '#3B5180'], [wy - 0.34, R - 0.17, gold], [wy + 0.1, R + 0.07, gold]]) bag.add('solid', ringed(p(at(torus(r, 0.06, 40, 6), 0, y, 0, { rx: Math.PI / 2 }), color, 0.1)));
    // 벽기둥과 불 켜진 둥근 창
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.31;
      if (Math.sin(a) > 0.86) continue;
      bag.add('solid', p(at(cbox(0.2, wy - 0.86, 0.12, 0.03), cx + Math.cos(a) * (R - 0.15), 0.5 + (wy - 0.86) / 2, cz + Math.sin(a) * (R - 0.15), { ry: -a + Math.PI / 2 }), PAL.plaster[1], 0.1));
      const b = a + TAU / 20, win = new Bag();
      if (Math.sin(b) > 0.55) continue;
      win.add('glow', flat(at(new THREE.CircleGeometry(0.33, 18), 0, 0, 0.03), PAL.glow));
      win.add('solid', p(at(torus(0.36, 0.065, 20, 6), 0, 0, 0.05), C.navy, 0.1), flat(at(new THREE.BoxGeometry(0.66, 0.045, 0.05), 0, 0, 0.05), C.navy), flat(at(new THREE.BoxGeometry(0.045, 0.66, 0.05), 0, 0, 0.05), C.navy));
      bag.place(win, cx + Math.cos(b) * (R - 0.2), 1.75, cz + Math.sin(b) * (R - 0.2), { ry: -b + Math.PI / 2 });
    }
    // 갈라진 둥근 지붕: 앞오른쪽(face)으로 틈이 열린다
    const D = R - 0.02, hw = 0.5, face = Math.PI / 2 - 0.42, cy = wy + 0.2;
    const dome = (r) => (u, v) => {
      const e = (v * Math.PI) / 2, half = Math.asin(Math.min(1, hw / Math.max(1e-3, r * Math.cos(e)))), a = face + half + u * (TAU - half * 2);
      return [cx + Math.cos(a) * Math.cos(e) * r, cy + Math.sin(e) * r, cz + Math.sin(a) * Math.cos(e) * r];
    };
    const tone = Array.from({ length: 200 }, () => pick(night, rand));
    bag.add('solid', tinted(24, 9, dome(D), (i, j) => tone[(i >> 1) + j * 13], { shade: 0.18 }), p(sheet(16, 4, dome(D - 0.09), { flip: true }), '#2A3A60', 0.2), flat(at(new THREE.CircleGeometry(R - 0.12, 28), cx, cy + 0.03, cz, { rx: -Math.PI / 2 }), '#4A6496'));
    for (let i = 1; i < 6; i++) { const f = dome(D + 0.012); for (let k = 0; k < 7; k++) { const [a, b] = [f(i / 6, k / 8), f(i / 6, (k + 1) / 8)]; bag.add('solid', rod(V3(...a), V3(...b), 0.032, { seg: 4, color: '#4A6496' })); } }
    // 틈 가장자리의 금빛 테
    for (const s of [1, -1]) for (let k = 0; k < 9; k++) {
      const on = (t) => { const z = Math.cos(t) * Math.sqrt(D * D - hw * hw), y = Math.sin(t) * Math.sqrt(D * D - hw * hw); return V3(cx + Math.cos(face) * z - Math.sin(face) * s * hw, cy + y, cz + Math.sin(face) * z + Math.cos(face) * s * hw); };
      bag.add('solid', bar(on((k / 9) * 1.72), on(((k + 1) / 9) * 1.72), 0.12, gold));
    }
    // 지붕의 별: 지붕 면에 붙인다
    const star = (r, z = 0) => poly([[0, 0, z + r * 0.18], ...Array.from({ length: 11 }, (_, i) => [Math.sin((i * Math.PI) / 5) * r * (i % 2 ? 0.45 : 1), Math.cos((i * Math.PI) / 5) * r * (i % 2 ? 0.45 : 1), z])], C.yellow);
    [[0.0, 0.42, 0.24], [-0.75, 0.75, 0.17], [-0.45, 0.2, 0.13], [1.75, 0.5, 0.24], [2.4, 0.25, 0.15], [2.1, 0.95, 0.16], [3.2, 0.5, 0.22], [-1.45, 0.45, 0.22], [-1.9, 0.85, 0.15], [-1.1, 1.05, 0.14], [1.45, 0.16, 0.13], [-2.6, 0.4, 0.2]].forEach(([yaw, e, r], i) => {
      if (Math.abs(yaw - 0.42) < 0.35) return;
      bag.add('solid', at(at(star(r, D + 0.02), 0, 0, 0, { rx: -e }), cx, cy, cz, { ry: yaw }));
    });
    // 큰 망원경
    const tube = [p(at(lathe([[0.001, -1.1], [0.2, -1.1], [0.22, -0.75], [0.27, -0.72], [0.27, 0.35], [0.33, 0.4], [0.33, 1.75], [0.39, 1.8], [0.39, 2.0], [0.31, 2.0], [0.29, 1.86], [0.001, 1.86]], 20), 0, 0, 0), WHITE, 0.06)];
    for (const [y, r] of [[-0.7, 0.29], [0.36, 0.345], [1.0, 0.345], [1.72, 0.35], [1.98, 0.385]]) tube.push(p(at(torus(r, 0.045, 20, 6), 0, y, 0, { rx: Math.PI / 2 }), gold, 0.08));
    const aim = { rx: 0.86 }, turn = { ry: Math.PI / 2 - face };
    bag.add('solid', moved(moved(tube, 0, 0, 0, aim), cx, cy + 0.62, cz, turn));
    bag.add('shiny', moved(moved([p(at(orb(0.3, 16, 6), 0, 1.84, 0, { s: [1, 0.35, 1] }), C.sky, 0.1)], 0, 0, 0, aim), cx, cy + 0.62, cz, turn));
    // 박공 현관
    const e = gableFront(bag, 0.95, { x: cx, len: 1.7, wide: 1.75, baseH: 0.45, wallH: 2.0, rise: 1.15, over: 0.32, side: 0.24, colors: tones('#4C6CA8'), seed: 41, tone: 2, cols: 4, rows: 3, frame: '#5E7DB4' });
    door(bag, cx, e.y0, e.fz + 0.03, { w: 1.0, h: 1.6, color: '#3B5180', frame: WHITE, steps: 2, knob: gold });
    bag.add('solid', at(star(0.3), cx, e.y0 + 1.15, e.fz + 0.13), p(at(drum(0.42, 0.42, 0.1, { seg: 20, bevel: 0.03 }), cx, e.y1 + 0.32, e.fz + 0.1, { rx: Math.PI / 2 }), C.navy, 0.06), at(star(0.32), cx, e.y1 + 0.32, e.fz + 0.17));
    for (const s of [1, -1]) bag.place(lantern(0.8), cx + s * 0.72, e.y0 + 1.75, e.fz + 0.2);
    // 배추밭 귀퉁이: 고랑 셋
    bag.add('solid', p(at(cbox(1.7, 0.1, 2.6, 0.02), 2.15, 0.02, -1.3), PAL.soil[3], 0));
    for (let r = 0; r < 3; r++) {
      const x = 1.62 + r * 0.54;
      bag.add('solid', p(sheet(4, 8, (u, v) => [x + (u - 0.5) * 0.48, 0.05 + Math.sin(u * Math.PI) * 0.16 + rand() * 0.02, -2.55 + v * 2.5]), PAL.soil[1], 0.2, r));
      for (let i = 0; i < 5; i++) {
        const z = -2.3 + i * 0.5, q = 0.19 + rand() * 0.04, y = 0.2;
        bag.add('solid', p(at(orb(q * 0.82, 8, 6), x, y + q * 0.55, z, { s: [1, 0.95, 1] }), PAL.grass[2], 0.3, i));
        for (let k = 0; k < 5; k++) bag.add('solid', at(p(sheet(2, 2, (u, v) => { const w = Math.sin(Math.PI * (0.15 + v * 0.7)) * q * 0.75; return [(u - 0.5) * 2 * w, q * (0.1 + v * 1.05), q * (0.55 + v * 0.55 + Math.abs(u - 0.5) * -0.3)]; }, { both: true, flip: true }), PAL.leaf[k % 3], 0.35, k), x, y - 0.06, z, { ry: k * (TAU / 5) + i }));
      }
    }
    for (let i = 0; i < 4; i++) bag.add('solid', post(0.05, 0.62, { color: W[i % 3], seg: 6 }).translate(3.02, 0.31, -2.5 + i * 0.84));
    for (const y of [0.26, 0.48]) bag.add('solid', bar(V3(3.02, y, -2.55), V3(3.02, y, 0.05), 0.05, W[0], 0.09));
    // 태양계 모형: 기둥 위의 해. 행성은 extra에서 돈다
    const sx = 2.0, sz = 1.35, sy = 1.95;
    bag.add('solid', p(at(lathe([[0.42, 0], [0.42, 0.12], [0.3, 0.2], [0.14, 0.34], [0.09, 0.6], [0.075, 1.5], [0.12, 1.56], [0.001, 1.6]], 14), sx, 0, sz), C.navy, 0.16), p(at(torus(0.13, 0.04, 12, 5), sx, 1.0, sz, { rx: Math.PI / 2 }), gold, 0.1));
    bag.add('glow', p(at(orb(0.32, 16, 12), sx, sy, sz), '#FFC24A', 0.16));
    for (let i = 0; i < 10; i++) bag.add('glow', flat(at(new THREE.ConeGeometry(0.075, 0.2, 4).translate(0, 0.42, 0), sx, sy, sz, { rz: (i / 10) * TAU }), '#FFD87A'));
    bag.add('solid', moved(bench(1, 1.2), 0.75, 0, 1.9, { ry: 0.12 }));
    bag.add('fine', [[-2.75, 0.3], [0.95, 0.4], [-2.2, 1.5], [2.9, 1.9]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.28), x, 0, z)), moved(doorMat(C.navy, 0.9), cx, 0.02, e.fz + 0.98), moved(mossTuft(0.13, 2), cx + 1.75, 0.5, cz + 0.6), moved(mossTuft(0.11, 5), cx - 1.7, 0.5, cz + 0.8));
    const planets = [[0.62, 0.1, C.mint, 1.1, 0.08], [0.88, 0.14, '#4C86D9', 0.72, -0.05], [1.12, 0.17, PAL.roof.A[2], 0.45, 0.04]];
    return {
      data: { anchor: 5.9, size: [6.0, 5.4], door: V3(cx, 0, 2.9), name: 'starlab' },
      extra(group) {
        planets.forEach(([r, q, color, speed, y], i) => {
          const b = new Bag().add('solid', rod(V3(0.3, 0, 0), V3(r, y, 0), 0.018, { seg: 4, color: gold }), p(at(orb(q, 12, 8), r, y, 0), color, 0.22));
          if (i === 2) b.add('solid', p(at(torus(0.27, 0.03, 20, 4), r, y, 0, { rx: Math.PI / 2 - 0.4, s: [1, 1, 0.4] }), PAL.wheat[2], 0.06));
          const arm = finish(`starlab-planet-${i}`, () => b);
          arm.position.set(sx, sy, sz);
          group.add(move(arm, (t) => { arm.rotation.y = t * speed + i * 2.2; }));
        });
      },
    };
  },

  // 물놀이장: 검은 돌담을 두른 파란 물, 휘어 내려오는 미끄럼틀, 높은 안전 요원 의자와 큰 튜브
  pool(bag) {
    const C = PAL.cloth, rand = rngOf(12), px = 0.35, pz = 0.55, pw = 4.4, pd = 3.0;
    yard(bag, 6.3, 5.3, { color: PAL.sand[2], edge: null, h: 0.09, seed: 3 });
    // 물: 가장자리는 옅고 가운데는 짙다
    const sea = [PAL.sea.mid, PAL.sea.mid, '#74CFD6', '#8EDCDC', PAL.sea.shallow], rimAt = (u, k) => { const [x, z] = ovalAt(u * TAU, pw * k, pd * k, 3); return [px + x, pz + z]; };
    bag.add('shiny', tinted(40, 5, (u, v) => { const [x, z] = rimAt(u, v); return [x, 0.27 + Math.sin(u * 44 + v * 9) * 0.008 * v, z]; }, (i, j) => sea[j], { flip: true, shade: 0 }));
    // 물결 무늬
    for (let i = 0; i < 13; i++) {
      const [x, z] = rimAt(i / 13 + 0.03, 0.3 + (i % 3) * 0.22), w = 0.22 + (i % 2) * 0.14;
      bag.add('shiny', flat(sheet(5, 1, (u, v) => [x + (u - 0.5) * w * 2, 0.29, z + Math.sin(u * Math.PI) * 0.07 + (v - 0.5) * 0.04 * Math.sin(u * Math.PI)]), PAL.sea.foam));
    }
    // 하늘색·흰색 타일 테두리
    bag.add('solid', tinted(44, 3, (u, v) => { const k = [0.985, 0.985, 1.085, 1.1][Math.round(v * 3)], y = [0.12, 0.42, 0.42, 0.05][Math.round(v * 3)]; const [x, z] = rimAt(u, k); return [x, y, z]; }, (i, j) => (i % 2 ? C.sky : WHITE), { flip: true, shade: 0.06 }));
    // 뒤와 왼쪽의 검은 돌담
    const wall = (x0, z0, x1, z1, rows) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), n = Math.round(len / 0.46);
      for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
        const t = (i + 0.5 + (r % 2) * 0.42 + (rand() - 0.5) * 0.2) / n;
        if (t > 1) continue;
        const s = 0.29 + rand() * 0.07, rock = new THREE.IcosahedronGeometry(s, 1);
        rock.computeVertexNormals(); // 모난 돌로 보이게 면마다 따로
        bag.add('solid', p(at(rock, lerp(x0, x1, t), 0.16 + r * 0.33, lerp(z0, z1, t), { ry: ry + rand(), s: [1.05, 0.72, 0.78], rz: (rand() - 0.5) * 0.3 }), pick(PAL.basalt, rand), 0.3, i + r * 30));
      }
    };
    wall(-3.0, -2.45, 3.05, -2.45, 3);
    wall(-3.0, -2.1, -3.0, 0.5, 2);
    bag.add('fine', [[-1.4, 1.02, -2.4], [0.2, 1.05, -2.45], [2.2, 1.0, -2.38], [-3.0, 0.7, -0.6]].flatMap(([x, y, z], i) => moved(mossTuft(0.14, i + 2), x, y, z)));
    // 미끄럼틀 망루: 줄무늬 고깔 지붕과 사다리
    const tx = -2.05, tz = -1.45, ty = 2.15;
    for (const a of [1, -1]) for (const b of [1, -1]) bag.add('solid', post(0.075, 3.35, { color: WHITE }).translate(tx + a * 0.5, 1.67, tz + b * 0.5));
    for (let i = 0; i < 4; i++) bag.add('solid', plank(1.16, 0.09, 0.27, i).translate(tx, ty - 0.05, tz - 0.42 + i * 0.28));
    for (const y of [ty + 0.32, ty + 0.62]) bag.add('solid', bar(V3(tx - 0.5, y, tz - 0.5), V3(tx - 0.5, y, tz + 0.5), 0.06, C.red), bar(V3(tx - 0.5, y, tz + 0.5), V3(tx + 0.5, y, tz + 0.5), 0.06, C.red));
    bag.add('solid', tinted(16, 5, (u, v) => { const a = u * TAU, r = v * 0.98; return [tx + Math.cos(a) * r, 4.35 - v ** 0.85 * 1.0 - (v > 0.95 ? 0.05 * (1 + Math.cos(u * TAU * 8)) : 0), tz + Math.sin(a) * r]; }, (i) => (i >> 1) % 2 ? WHITE : C.red, { both: true, flip: true }), p(at(orb(0.12, 10, 7), tx, 4.4, tz), C.yellow, 0.12));
    for (const s of [1, -1]) bag.add('solid', bar(V3(tx + s * 0.26, 0.05, tz - 0.98), V3(tx + s * 0.26, ty + 0.3, tz - 0.5), 0.07, WHITE));
    for (let i = 0; i < 6; i++) bag.add('solid', bar(V3(tx - 0.26, 0.34 + i * 0.33, tz - 0.92 + i * 0.07), V3(tx + 0.26, 0.34 + i * 0.33, tz - 0.92 + i * 0.07), 0.055, C.sky));
    // 휘어 내려오는 반 통 미끄럼틀
    const line = new THREE.CatmullRomCurve3([V3(tx + 0.4, ty, tz), V3(tx + 1.25, 1.95, tz - 0.12), V3(tx + 2.3, 1.55, tz + 0.05), V3(tx + 2.75, 1.15, tz + 0.75), V3(tx + 2.2, 0.8, tz + 1.35), V3(tx + 1.3, 0.55, tz + 1.55), V3(tx + 0.85, 0.42, tz + 1.95)].slice(0, 7));
    const tube = (r, k = 1) => (u, v) => {
      const q = line.getPoint(v), d = line.getTangent(v), side = V3(-d.z, 0, d.x).normalize(), a = Math.PI * (1 + u * k + (1 - k) / 2);
      return q.addScaledVector(side, Math.cos(a) * r).add(V3(0, Math.sin(a) * r + r * 0.72, 0)).toArray();
    };
    bag.add('shiny', tinted(8, 30, tube(0.42), (i, j) => (j % 6 < 3 ? C.yellow : '#FFD975'), { both: true, shade: 0.08 }), p(sheet(4, 30, tube(0.36, 0.42), { flip: true }), C.sky, 0.04));
    for (const u of [0, 1]) for (let k = 0; k < 20; k++) bag.add('solid', rod(V3(...tube(0.42)(u, k / 20)), V3(...tube(0.42)(u, (k + 1) / 20)), 0.05, { seg: 5, color: C.red }));
    for (const v of [0.27, 0.47, 0.66]) { const q = line.getPoint(v); bag.add('solid', post(0.06, q.y - 0.12, { color: WHITE }).translate(q.x, q.y / 2 - 0.06, q.z), p(at(cbox(0.5, 0.08, 0.16, 0.03), q.x, q.y - 0.16, q.z), WHITE, 0.08)); }
    // 안전 요원 의자: 붉고 흰 양산 아래 높은 자리
    const gx = 2.6, gz = -1.35, G = [];
    for (const a of [1, -1]) for (const b of [1, -1]) G.push(bar(V3(a * 0.52, 0, b * 0.5), V3(a * 0.3, 1.75, b * 0.26), 0.1, WHITE));
    for (let i = 0; i < 4; i++) { const k = i / 4.6, q = lerp(0.52, 0.3, k), z = lerp(0.5, 0.26, k); G.push(bar(V3(-q, 0.25 + i * 0.38, z), V3(q, 0.25 + i * 0.38, z), 0.07, i % 2 ? WHITE : C.red)); }
    G.push(p(at(cbox(0.82, 0.1, 0.72, 0.03), 0, 1.78, 0), C.red, 0.08), p(at(cbox(0.82, 0.72, 0.09, 0.03), 0, 2.16, -0.34, { rx: -0.14 }), C.red, 0.12), bar(V3(0, 1.8, -0.44), V3(0, 3.35, -0.36), 0.07, WHITE));
    for (const s of [1, -1]) G.push(bar(V3(s * 0.4, 2.06, -0.34), V3(s * 0.4, 2.06, 0.32), 0.07, WHITE), bar(V3(s * 0.4, 1.82, 0.28), V3(s * 0.4, 2.06, 0.28), 0.06, WHITE));
    G.push(tinted(16, 5, (u, v) => { const a = u * TAU, r = v * 0.98; return [Math.cos(a) * r, 3.42 - v * v * 0.42 - (v > 0.9 ? 0.06 * Math.abs(Math.sin(u * TAU * 4)) : 0), -0.1 + Math.sin(a) * r]; }, (i) => (i >> 1) % 2 ? WHITE : C.red, { both: true, flip: true }), p(at(orb(0.08, 8, 6), 0, 3.46, -0.1), C.yellow, 0.1));
    bag.add('solid', moved(G, gx, 0, gz, { ry: -0.35 }));
    // 큰 튜브 간판
    const buoy = (r, tubeR, a = C.red, b = WHITE, n = 32) => tinted(n, 10, (u, v) => { const q = u * TAU, w = v * TAU; return [Math.cos(q) * (r + Math.cos(w) * tubeR), Math.sin(q) * (r + Math.cos(w) * tubeR), Math.sin(w) * tubeR]; }, (i) => (i + n / 16) % (n / 4) < n / 8 ? a : b, { flip: true, shade: 0.14 });
    const bx = 0.75, by = 2.25, bz = -2.25;
    for (const s of [1, -1]) bag.add('solid', bar(V3(bx + s * 0.95, 0, bz - 0.2), V3(bx + s * 0.62, by, bz - 0.12), 0.13, W[1]));
    bag.add('solid', at(buoy(0.78, 0.26), bx, by, bz), Array.from({ length: 8 }, (_, i) => { const a = (i * TAU) / 8; return p(at(at(torus(0.275, 0.028, 14, 4), 0, 0, 0, { rx: Math.PI / 2 }), bx + Math.cos(a) * 0.78, by + Math.sin(a) * 0.78, bz, { rz: a }), PAL.wheat[2], 0.08); }));
    // 눕는 의자와 수건, 물놀이 공, 슬리퍼
    const bed = [];
    for (const s of [1, -1]) bed.push(bar(V3(s * 0.3, 0.3, 0.75), V3(s * 0.3, 0.3, -0.3), 0.07, WHITE), bar(V3(s * 0.3, 0.3, -0.3), V3(s * 0.3, 0.78, -0.75), 0.07, WHITE), bar(V3(s * 0.3, 0, 0.6), V3(s * 0.3, 0.3, 0.6), 0.07, WHITE), bar(V3(s * 0.3, 0, -0.3), V3(s * 0.3, 0.3, -0.3), 0.07, WHITE));
    bed.push(tinted(6, 9, (u, v) => { const z = lerp(0.72, -0.72, v); return [(u - 0.5) * 0.56, 0.355 + Math.max(0, -z - 0.3) * 1.07, z]; }, (i, j) => (i % 2 ? C.sky : WHITE), { both: true }));
    bag.add('solid', moved(bed, -2.45, 0.08, 1.45, { ry: 0.5 }));
    bag.add('solid', at(tinted(12, 7, (u, v) => { const a = u * TAU, e = (v - 0.5) * Math.PI; return [Math.cos(a) * Math.cos(e) * 0.26, Math.sin(e) * 0.26, Math.sin(a) * Math.cos(e) * 0.26]; }, (i) => [C.red, WHITE, C.yellow, WHITE, '#4C86D9', WHITE][(i >> 1) % 6], { flip: true, shade: 0.2 }), 2.55, 0.34, 2.0, { rz: 0.5, rx: 0.4 }));
    bag.add('fine', [-0.1, 0.1].map((x) => p(at(cbox(0.13, 0.05, 0.28, 0.02), -1.5 + x, 0.12, 2.35, { ry: x * 2 }), C.pink, 0.1)));
    bag.add('fine', [[-3.0, 1.0], [3.0, 0.2]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.3), x, 0, z)));
    return {
      data: { anchor: 5.2, size: [6.2, 5.3], door: V3(-0.6, 0, 3.0), name: 'pool', trees: [['palm', 1.7, -2.9, 0.62]] },
      extra(group) {
        [[1.35, 1.05, C.yellow, 0.3], [-0.35, 1.35, C.pink, 0.26]].forEach(([x, z, color, r], i) => {
          const ring = finish(`pool-ring-${i}`, () => new Bag().add('shiny', at(buoy(r, r * 0.38, color, WHITE, 16), 0, 0, 0, { rx: Math.PI / 2 })));
          group.add(move(ring, (t) => { ring.position.set(x + Math.sin(t * 0.5 + i * 2) * 0.18, 0.33 + Math.sin(t * 1.9 + i) * 0.025, z + Math.cos(t * 0.4 + i) * 0.12); ring.rotation.set(Math.sin(t * 1.6 + i) * 0.07, t * 0.25 + i, Math.cos(t * 1.4) * 0.07); }));
        });
      },
    };
  },

  // 자전거 공방: 노란 기와집 박공에 큰 바퀴가 돈다. 활짝 열린 앞은 연장 벽, 마당은 고친 자전거들
  bike(bag) {
    const C = PAL.cloth, frame = '#3E6E8E', roof = tones(PAL.wheat[0]);
    const c = gableFront(bag, -1.05, { len: 3.0, wide: 4.6, wallH: 2.7, rise: 2.1, over: 0.4, side: 0.32, colors: roof, seed: 51, tone: 1, cols: 6, rows: 6, frame });
    const z = c.fz + 0.03, y0 = c.y0;
    // 열린 앞: 불 켜진 연장 벽
    const ow = 3.1, oh = 2.05, wy = y0 + oh / 2;
    bag.add('glow', p(at(new THREE.PlaneGeometry(ow, oh), 0, wy, z + 0.02), '#EFC387', 0.24));
    bag.add('fine', at(shadeBand(ow, 0.7, '#D9A768', 0.72), 0, y0 + oh - 0.35, z + 0.024), at(decal(ow, 0.26, '#A9764A'), 0, y0 + 0.13, z + 0.024));
    for (const s of [1, -1]) bag.add('solid', bar(V3((s * ow) / 2 + s * 0.06, y0, z), V3((s * ow) / 2 + s * 0.06, y0 + oh + 0.1, z), 0.2, frame, 0.3));
    bag.add('solid', bar(V3(-ow / 2 - 0.2, y0 + oh + 0.08, z + 0.04), V3(ow / 2 + 0.2, y0 + oh + 0.08, z + 0.04), 0.22, frame, 0.34), p(at(cbox(ow + 0.7, 0.24, 0.8, 0.05), 0, y0 - 0.12, z + 0.3), PAL.stone[2], 0.1), p(at(cbox(ow + 0.9, 0.24, 0.6, 0.05), 0, 0.12, z + 0.75), PAL.stone[1], 0.1));
    // 벽에 건 바퀴와 연장
    const wz = z + 0.09;
    [[-1.12, y0 + 1.45, 0.34], [-0.42, y0 + 1.5, 0.29]].forEach(([x, y, r]) => bag.add('solid', moved(wheel(r, { tube: 0.035, spokes: 8, seg: 16 }), x, y, wz)));
    const tool = (x, y, rz, draw, color) => bag.add('solid', p(at(cutout(draw, 0.05, 0.012, 3), x, y, z + 0.04, { rz }), color, 0.1));
    const wrench = (s) => { s.moveTo(-0.045, -0.3); s.lineTo(0.045, -0.3); s.lineTo(0.045, 0.14); s.lineTo(0.12, 0.2); s.lineTo(0.12, 0.34); s.lineTo(0.05, 0.36); s.lineTo(0.04, 0.24); s.lineTo(-0.04, 0.24); s.lineTo(-0.05, 0.36); s.lineTo(-0.12, 0.34); s.lineTo(-0.12, 0.2); s.lineTo(-0.045, 0.14); };
    tool(0.16, y0 + 1.5, 0, wrench, PAL.metal[1]); tool(0.45, y0 + 1.54, 0.1, wrench, PAL.metal[0]);
    bag.add('solid', bar(V3(0.75, y0 + 1.2, wz), V3(0.75, y0 + 1.7, wz), 0.06, W[1]), p(at(cbox(0.34, 0.13, 0.13, 0.03), 0.75, y0 + 1.74, wz), PAL.metal[1], 0.1), bar(V3(1.02, y0 + 1.5, wz), V3(1.02, y0 + 1.8, wz), 0.09, C.red), rod(V3(1.02, y0 + 1.15, wz), V3(1.02, y0 + 1.5, wz), 0.02, { seg: 5, color: PAL.metal[2] }), bar(V3(1.26, y0 + 1.5, wz), V3(1.26, y0 + 1.8, wz), 0.09, C.yellow), rod(V3(1.26, y0 + 1.22, wz), V3(1.26, y0 + 1.5, wz), 0.02, { seg: 5, color: PAL.metal[2] }));
    // 작업대와 서랍, 기름통
    bag.add('solid', p(at(cbox(2.5, 0.1, 0.55, 0.03), 0.1, y0 + 0.82, z + 0.32), W[2], 0.08), [-1.0, 1.2].map((x) => bar(V3(x, y0, z + 0.48), V3(x, y0 + 0.78, z + 0.48), 0.11, W[1])));
    for (let i = 0; i < 3; i++) bag.add('solid', p(at(cbox(0.5, 0.2, 0.42, 0.02), 0.78, y0 + 0.16 + i * 0.22, z + 0.3), [C.red, C.yellow, C.sky][i], 0.08), flat(at(orb(0.03, 6, 4), 0.78, y0 + 0.16 + i * 0.22, z + 0.53), IRON));
    bag.add('solid', p(at(lathe([[0.001, 0], [0.09, 0], [0.09, 0.14], [0.02, 0.2], [0.012, 0.36]], 10), -0.7, y0 + 0.87, z + 0.36), C.red, 0.14), p(at(torus(0.12, 0.03, 14, 5), -0.3, y0 + 0.9, z + 0.36, { rx: Math.PI / 2 }), IRON, 0.1), p(at(cbox(0.3, 0.16, 0.2, 0.03), 0.3, y0 + 0.95, z + 0.36), '#4C86D9', 0.1));
    // 옆으로 밀어 연 문 두 짝
    for (const s of [1, -1]) {
      const x = s * 1.98;
      for (let i = 0; i < 3; i++) bag.add('solid', p(at(cbox(0.21, 1.9, 0.07, 0.02), x - 0.22 + i * 0.22, y0 + 0.98, z + 0.13), i % 2 ? darker(C.mint, 0.93) : C.mint, 0.12, i));
      for (const y of [0.35, 1.6]) bag.add('solid', p(at(cbox(0.68, 0.11, 0.05, 0.015), x, y0 + y, z + 0.18), WHITE, 0.05));
      bag.add('solid', bar(V3(x - 0.27, y0 + 0.42, z + 0.18), V3(x + 0.27, y0 + 1.54, z + 0.18), 0.09, WHITE, 0.04));
      bag.place(lantern(0.95), s * 1.72, y0 + oh + 0.02, z + 0.42);
    }
    // 박공의 큰 바퀴: 테와 받침은 여기, 살은 extra에서 돈다
    const by = c.y1 + 0.62, bz = z + 0.34, R = 0.98;
    bag.add('solid', p(at(torus(R - 0.1, 0.1, 40, 10), 0, by, bz), '#3A3D44', 0.14), p(at(torus(R - 0.23, 0.05, 36, 6), 0, by, bz), C.red, 0.1), rod(V3(0, by, z - 0.1), V3(0, by, bz + 0.14), 0.09, { seg: 10, color: PAL.metal[1] }));
    // 자전거 한 대: 앞바퀴가 +x. 땅이 원점
    const cycle = (color, basketOn = true) => {
      const r = 0.36, out = [], [rear, front] = [V3(-0.56, r, 0), V3(0.58, r, 0)], bb = V3(-0.08, 0.34, 0), seat = V3(-0.24, 0.86, 0), head = V3(0.4, 0.88, 0);
      for (const q of [rear, front]) out.push(...moved(wheel(r, { tube: 0.036, spokes: 8, seg: 16 }), q.x, q.y, 0), p(at(torus(r + 0.03, 0.025, 12, 4, Math.PI * 0.8), q.x, q.y, 0, { rz: 0.5, s: [1, 1, 2] }), color, 0.1));
      const line = (a, b, t = 0.034, col = color) => out.push(rod(a, b, t, { seg: 7, color: col }));
      line(bb, seat); line(seat, head); line(bb, V3(0.44, 0.76, 0)); line(V3(0.36, 0.98, 0), front.clone().add(V3(0, 0, 0)), 0.03, PAL.metal[2]);
      for (const s of [1, -1]) { line(rear.clone().setZ(s * 0.05), bb.clone().setZ(s * 0.03), 0.02); line(rear.clone().setZ(s * 0.05), seat.clone().setZ(s * 0.03), 0.02); line(V3(0.35, 1.04, s * 0.04), V3(0.24, 1.06, s * 0.27), 0.022, PAL.metal[2]); line(V3(0.24, 1.06, s * 0.27), V3(0.1, 1.04, s * 0.29), 0.034, IRON); line(bb.clone().setZ(s * 0.08), V3(bb.x + s * 0.1, bb.y - s * 0.12, s * 0.1), 0.018, IRON); out.push(p(at(cbox(0.13, 0.035, 0.09, 0.01), bb.x + s * 0.1, bb.y - s * 0.12, s * 0.14), IRON)); }
      line(seat, V3(-0.26, 0.96, 0), 0.026, PAL.metal[2]); line(V3(0.36, 0.95, 0), V3(0.35, 1.05, 0), 0.03, PAL.metal[2]);
      out.push(p(at(orb(0.15, 10, 6), -0.28, 0.99, 0, { s: [1, 0.36, 0.72] }), W[3], 0.14), p(at(torus(0.09, 0.02, 14, 4), bb.x, bb.y, 0.06), PAL.metal[1], 0.1), p(at(orb(0.055, 8, 5), 0.47, 0.95, 0), PAL.glow, 0.1));
      if (basketOn) out.push(...moved(basket(0.17, 0.2, { seg: 10 }), 0.62, 0.84, 0), ...moved(leafClump(0.12, 4), 0.62, 0.98, 0), ...moved(bloom(0.09, WHITE), 0.6, 1.1, 0.09), ...moved(bloom(0.08, C.pink), 0.7, 1.07, 0.06));
      return out;
    };
    bag.add('solid', moved(cycle(C.red), 1.75, 0, 2.15, { ry: -0.2, s: 1.12 }));
    // 거치대에 나란히 세운 두 대
    bag.add('solid', [1.55, 2.35].map((dz) => bar(V3(-2.85, 0.34, dz - 0.3), V3(-1.25, 0.34, dz + 0.1), 0.07, PAL.metal[1])), [-2.75, -1.35].map((x) => bar(V3(x, 0, 1.6 + (x > -2 ? 0.35 : 0)), V3(x, 0.36, 1.6 + (x > -2 ? 0.35 : 0)), 0.07, PAL.metal[1])));
    bag.add('solid', moved(cycle('#4C86D9', false), -2.35, 0, 1.75, { ry: -1.05 }), moved(cycle(C.yellow), -1.55, 0, 1.95, { ry: -1.05 }));
    // 바퀴 더미와 바람 넣는 펌프
    for (let i = 0; i < 4; i++) bag.add('solid', p(at(torus(0.27, 0.085, 18, 7), 2.72 + (i % 2) * 0.03, 0.09 + i * 0.16, 0.95, { rx: Math.PI / 2 }), i === 2 ? '#565A63' : '#3A3D44', 0.14, i));
    bag.add('solid', p(at(cbox(0.3, 0.05, 0.2, 0.02), 0.42, 0.03, 1.75), IRON), rod(V3(0.42, 0.04, 1.75), V3(0.42, 0.55, 1.75), 0.055, { seg: 8, color: C.red }), rod(V3(0.42, 0.5, 1.75), V3(0.42, 0.78, 1.75), 0.02, { color: PAL.metal[2] }), bar(V3(0.27, 0.8, 1.75), V3(0.57, 0.8, 1.75), 0.055, W[1]), rope(V3(0.42, 0.12, 1.8), V3(0.95, 0.4, 2.05), { sag: 0.2, r: 0.02, color: IRON }));
    bag.add('fine', [[-2.75, 0.5], [2.75, 0.45], [-0.2, 2.5], [2.9, 1.5]].flatMap(([x, zz], i) => moved(grassClump(i + 3, 0.28), x, 0, zz)));
    return {
      data: { anchor: 6.0, size: [6.2, 5.3], door: V3(0, 0, 2.2), name: 'bike' },
      extra(group) {
        const spin = finish('bike-sign', () => {
          const b = new Bag().add('solid', wheel(R - 0.1, { tube: 0.07, spokes: 16, tire: null, color: PAL.metal[2] }), p(at(drum(0.17, 0.17, 0.14, { seg: 14, bevel: 0.03 }), 0, 0, 0.1, { rx: Math.PI / 2 }), C.red, 0.1));
          for (const [i, color] of [C.yellow, C.sky, C.mint].entries()) b.add('solid', p(at(drum(0.1, 0.1, 0.05, { seg: 12, bevel: 0.015 }).rotateX(Math.PI / 2).translate(0, 0.52, 0.03), 0, 0, 0, { rz: (i * TAU) / 3 }), color, 0.08));
          return b;
        });
        spin.position.set(0, by, bz);
        group.add(move(spin, (t) => { spin.rotation.z = -t * 0.8; }));
      },
    };
  },

  // 캠핑장: 둥근 줄무늬 천막과 작은 세모 천막, 접는 의자 둘과 모닥불, 기둥 사이 줄 전구. 모래톱에는 작은 배
  camp(bag) {
    const C = PAL.cloth, rand = rngOf(17);
    // 풀밭 위 모래 바닥
    yard(bag, 6.2, 5.2, { color: PAL.sand[0], seed: 7, open: 1.3, step: 0.62 });
    // 둥근 큰 천막: 가운데 장대에서 내려온 줄무늬 천, 낮은 벽, 걷어 올린 문
    const tx = -1.25, tz = -0.95, R = 1.85, H = 3.7, ye = 1.5, n = 24, front = Math.PI / 2 - 0.12;
    const skin = (r0, y0, r1, y1, sagK, gap = 0) => (u, v) => { const a = front + gap + u * (TAU - gap * 2), k = 1 + 0.02 * Math.cos(a * n); const r = lerp(r0, r1, v) * k; return [tx + Math.cos(a) * r, lerp(y0, y1, v) - Math.sin(v * Math.PI) * sagK, tz + Math.sin(a) * r]; };
    const stripe = (i) => ((i >> 1) % 2 ? WHITE : C.yellow);
    bag.add('solid', tinted(n, 6, skin(0.1, H, R, ye, 0.3), stripe, { both: true, shade: 0.14 }), tinted(n, 2, skin(R, ye, R + 0.08, 0.05, 0, 0.3), stripe, { both: true, shade: 0.16 }));
    bag.add('solid', tinted(n * 2, 1, (u, v) => { const a = front + 0.36 + u * (TAU - 0.72), r = R + 0.06 + v * 0.05; return [tx + Math.cos(a) * r, ye + 0.02 - v * (0.13 + 0.09 * Math.abs(Math.sin(u * n * Math.PI))), tz + Math.sin(a) * r]; }, () => PAL.roof.A[1], { both: true, shade: 0 }));
    // 문 앞으로 뻗친 차양과 옆으로 걷어 묶은 문
    bag.add('solid', tinted(4, 2, (u, v) => { const a = front - 0.36 + u * 0.72, r = R * 0.86 + v * 1.02; return [tx + Math.cos(a) * r, 1.8 - v * 0.16 - Math.sin(v * Math.PI) * 0.05, tz + Math.sin(a) * r]; }, (i) => (i % 2 ? WHITE : PAL.roof.A[1]), { both: true, shade: 0.05 }));
    for (const s of [1, -1]) {
      const a = front + s * 0.36, q = V3(tx + Math.cos(a) * (R + 0.72), 0, tz + Math.sin(a) * (R + 0.72));
      bag.add('solid', post(0.045, 1.76, { color: W[1] }).translate(q.x, 0.88, q.z));
      bag.add('solid', p(sheet(3, 5, (u, v) => { const b = front + s * (0.3 + u * 0.1 * (1 - Math.sin(v * Math.PI) * 0.6)), r = R + 0.03 + Math.sin(u * 9) * 0.05; return [tx + Math.cos(b) * r, ye - v * (ye - 0.07), tz + Math.sin(b) * r]; }, { both: true }), WHITE, 0.16));
    }
    bag.add('glow', p(at(cbox(1.0, 1.36, 0.05, 0.02), tx + 0.1, 0.75, tz + R - 0.75), '#F7C77A', 0.3)); // 안쪽 불빛
    bag.add('solid', p(at(orb(0.32, 10, 7), tx - 0.12, 0.2, tz + R - 0.3, { s: [1.3, 0.55, 0.9] }), '#4C86D9', 0.14), p(at(cbox(0.86, 0.12, 0.5, 0.05), tx + 0.12, 0.12, tz + R - 0.3), C.red, 0.08));
    bag.add('solid', post(0.05, 0.6, { color: W[3] }).translate(tx, H + 0.2, tz), p(at(orb(0.09, 8, 6), tx, H + 0.5, tz), C.red, 0.1));
    for (let i = 0; i < 9; i++) {
      const a = front + 0.75 + (i / 8) * (TAU - 1.5), q = V3(tx + Math.cos(a) * (R + 0.62), 0.06, tz + Math.sin(a) * (R + 0.62));
      if (Math.abs(q.x) > 3.15 || q.z < -2.95) continue;
      bag.add('solid', rope(V3(tx + Math.cos(a) * R, ye, tz + Math.sin(a) * R), q, { sag: 0.03, r: 0.014, seg: 3 }), p(at(cbox(0.05, 0.24, 0.05, 0.012), q.x, 0.1, q.z, { rx: 0.2 }), W[1]));
    }
    // 작은 세모 천막
    const T = [], hw = 0.82, th = 1.45, tl = 1.9;
    for (const s of [1, -1]) T.push(tinted(7, 5, (u, v) => { const k = 1 - v; return [s * hw * v, 0.05 + th * k - Math.sin(v * Math.PI) * 0.09, (u - 0.5) * tl * (1 + v * 0.05)]; }, (i, j) => (j === 4 ? '#2F6199' : i === 3 ? WHITE : '#4C86D9'), { both: true, shade: 0.16 }));
    for (const s of [1, -1]) T.push(bar(V3(s * (hw + 0.06), 0, tl / 2 + 0.03), V3(-s * 0.14, th + 0.24, tl / 2 + 0.03), 0.065, W[1]), bar(V3(s * (hw + 0.06), 0, -tl / 2 - 0.03), V3(-s * 0.14, th + 0.24, -tl / 2 - 0.03), 0.065, W[1]));
    T.push(poly([[0, th, -tl / 2 + 0.05], [-hw, 0.05, -tl / 2 + 0.05], [hw, 0.05, -tl / 2 + 0.05]], '#2F6199', { both: true }), poly([[0, th, tl / 2 - 0.02], [-hw, 0.05, tl / 2 - 0.02], [-0.34, 0.05, tl / 2 - 0.02]], '#5F97E4', { both: true }), poly([[0, th, tl / 2 - 0.02], [hw, 0.05, tl / 2 - 0.02], [0.34, 0.05, tl / 2 - 0.02]], '#5F97E4', { both: true }));
    T.push(p(at(cbox(1.2, 0.14, 1.6, 0.05), 0, 0.12, 0.05), C.mint, 0.08), p(at(cbox(0.5, 0.16, 0.3, 0.07), 0, 0.26, 0.55), WHITE, 0.08));
    bag.add('solid', moved(T, 2.0, 0.03, -1.35, { ry: -0.3 }));
    // 모닥불: 돌 둘레와 엇갈린 통나무(불꽃은 extra에서 일렁인다)
    const fx = 0.75, fz = 1.15;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, rock = new THREE.IcosahedronGeometry(0.15 + rand() * 0.03, 1); rock.computeVertexNormals(); bag.add('solid', p(at(rock, fx + Math.cos(a) * 0.5, 0.11, fz + Math.sin(a) * 0.5, { s: [1, 0.75, 1], ry: a }), pick(PAL.stone, rand), 0.2, i)); }
    bag.add('solid', flat(at(new THREE.CircleGeometry(0.46, 16), fx, 0.078, fz, { rx: -Math.PI / 2 }), '#4A3F39'));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.4; bag.add('solid', rod(V3(fx + Math.cos(a) * 0.38, 0.1, fz + Math.sin(a) * 0.38), V3(fx - Math.cos(a) * 0.05, 0.42, fz - Math.sin(a) * 0.05), 0.062, { seg: 7, color: W[i % 2 ? 3 : 1] })); }
    const flame = (r, h, color) => p(lathe([[0.001, 0], [r * 0.8, h * 0.1], [r, h * 0.3], [r * 0.62, h * 0.62], [0.001, h]], 8), color, 0.3);
    bag.add('glow', at(flame(0.24, 0.85, '#F6A23A'), fx, 0.16, fz), at(flame(0.13, 0.6, '#FFD76A'), fx + 0.05, 0.18, fz + 0.12), at(flame(0.12, 0.5, '#F2793A'), fx - 0.17, 0.14, fz), at(flame(0.11, 0.46, '#F6A23A'), fx + 0.18, 0.14, fz - 0.05));
    // 접는 의자 둘과 나무 그루터기 상
    bag.place(itemBag('campchair'), 1.95, 0.06, 1.55, { ry: -0.75, s: 2.1 });
    bag.place(itemBag('campchair'), -0.35, 0.06, 1.75, { ry: 0.75, s: 2.1 });
    bag.add('solid', p(at(drum(0.27, 0.3, 0.4, { seg: 12, bevel: 0.03 }), 2.6, 0.24, 2.1), W[3], 0.14), flat(at(new THREE.CircleGeometry(0.24, 12), 2.6, 0.446, 2.1, { rx: -Math.PI / 2 }), '#D9B07C'), flat(at(new THREE.RingGeometry(0.11, 0.135, 12), 2.6, 0.45, 2.1, { rx: -Math.PI / 2 }), W[0]), p(at(lathe([[0.001, 0], [0.09, 0], [0.09, 0.15], [0.078, 0.15], [0.07, 0.03]], 10), 2.52, 0.45, 2.12), C.red, 0.1), p(at(lathe([[0.001, 0], [0.09, 0], [0.09, 0.15], [0.078, 0.15], [0.07, 0.03]], 10), 2.72, 0.45, 2.02), '#4C86D9', 0.1));
    // 줄 전구: 장대 셋 사이
    const poles = [V3(-2.85, 2.55, 1.75), V3(0.45, 2.95, -0.1), V3(2.95, 2.55, 0.35)];
    for (const q of poles) bag.add('solid', post(0.06, q.y + 0.15, { color: W[1] }).translate(q.x, q.y / 2 + 0.07, q.z));
    [[poles[0], poles[1], 0.42, 9], [poles[1], poles[2], 0.35, 7], [poles[1], V3(tx, H + 0.1, tz), 0.2, 5]].forEach(([a, b, sag, k]) => {
      bag.add('solid', rope(a, b, { sag, r: 0.015, seg: 10, color: '#5A4A3A' }));
      for (let i = 0; i < k; i++) { const q = along(a, b, sag, (i + 0.5) / k); bag.add('glow', at(bulb(0.085, i % 2 ? '#FFE3A0' : PAL.glow), q.x, q.y - 0.09, q.z)); bag.add('solid', flat(at(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 5), q.x, q.y - 0.01, q.z), IRON)); }
    });
    // 작은 배와 노, 아이스박스
    const hull = (k) => (u, v) => { const t = (u - 0.5) * 2, w = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)) * 0.34 * k, a = Math.PI * (v + 1); return [t * 1.12 * (k < 1 ? 0.96 : 1), 0.36 + Math.sin(a) * 0.32 * (1 - 0.25 * Math.abs(t) ** 3) * k + Math.abs(t) ** 3 * 0.17, Math.cos(a) * w]; };
    bag.add('solid', moved([tinted(16, 8, hull(1), (i, j) => (j < 1 || j > 6 ? WHITE : PAL.roof.A[1]), { both: true, shade: 0.12 }), p(at(cbox(0.14, 0.05, 0.6, 0.02), 0.3, 0.34, 0), W[2]), p(at(cbox(0.14, 0.05, 0.6, 0.02), -0.35, 0.34, 0), W[2]), rod(V3(-0.8, 0.42, 0.1), V3(0.75, 0.52, -0.12), 0.025, { color: W[0] }), p(at(cbox(0.34, 0.04, 0.16, 0.015), 0.85, 0.53, -0.135), W[2])], -2.2, 0.0, 2.1, { ry: 0.28 }));
    bag.add('solid', p(at(cbox(0.62, 0.36, 0.42, 0.06), 1.05, 0.26, 0.1), C.sky, 0.1), p(at(cbox(0.66, 0.12, 0.46, 0.04), 1.05, 0.48, 0.1), WHITE, 0.06), p(at(torus(0.2, 0.025, 10, 4, Math.PI), 1.05, 0.5, 0.33), PAL.metal[1]));
    bag.add('fine', [[-3.0, 0.4], [3.0, -0.5], [0.4, -2.4], [-0.6, 2.45], [2.95, 1.2]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.34), x, 0, z)));
    return {
      data: { anchor: 4.9, size: [6.2, 5.2], door: V3(0.3, 0, 2.9), name: 'camp', trees: [['round', 0.75, -2.35, 0.5]] },
      extra(group) {
        const spark = finish('camp-flame', () => new Bag().add('glow', flame(0.17, 0.95, '#FFC24A'), at(flame(0.1, 0.7, '#FFE08A'), 0.03, 0, 0.05)));
        spark.position.set(fx, 0.2, fz);
        group.add(move(spark, (t) => { spark.scale.set(1 + Math.sin(t * 11) * 0.12, 1 + Math.sin(t * 8.3) * 0.14 + Math.sin(t * 13.7) * 0.08, 1 + Math.cos(t * 9.1) * 0.12); spark.rotation.y = t * 0.9; }));
        const sparks = new THREE.InstancedMesh(paint(orb(0.03, 5, 3), '#FFB04A', { shade: 0, jitter: 0 }), MAT.glow, 9), m = new THREE.Matrix4();
        sparks.frustumCulled = false;
        group.add(move(sparks, (t) => {
          for (let i = 0; i < 9; i++) { const k = (t * 0.45 + i * 0.111) % 1, s = 1.2 - k; sparks.setMatrixAt(i, m.makeScale(s, s, s).setPosition(fx + Math.sin(i * 2.4 + t) * (0.08 + k * 0.22), 0.6 + k * 1.3, fz + Math.cos(i * 1.7 + t * 0.8) * (0.08 + k * 0.2))); }
          sparks.instanceMatrix.needsUpdate = true;
        }));
      },
    };
  },
};
