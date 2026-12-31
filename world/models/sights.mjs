// 바다의 볼거리: 철길이 지나는 바위굴, 등대, 갈매기 바위(geo.mjs의 ROCKS 자리)와 돌고래.
// 바위섬 셋은 바위 가운데의 물 높이(y=0)가 원점이고, 세계의 제자리(ROCKS)에 놓인 채로 돌려준다(그대로 장면에 넣으면 된다).
// userData의 점은 다른 모형처럼 물체 기준 좌표다. 세계 좌표는 obj.localToWorld(점).
// 한 물체가 고화질/가벼운 모양을 함께 갖고 화면에 맞춰 갈아 끼운다(finish의 swap). quality: 'light'면 가벼운 모양만 만든다.
import { THREE, PAL, lathe, torus, orb, at, paint, merge, rngOf, pick, lerp, clamp } from '../kit.mjs';
import { TAU, cbox, Bag, finish, rod, lantern, grassClump, wallBox, sheet } from './parts.mjs';
import { ROCKS, railZ, railY } from '../geo.mjs';
import { hewn, embed, stoneLight, sunny } from '../terrain.mjs';
import { PuffBatch, addConifer, addBush } from '../plants.mjs';
import { lay, onLine, slab, GRAVEL, PIER } from './rail.mjs';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const moved = (list, x, y, z, opts) => list.map((g) => at(g, x, y, z, opts));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const spot = (id, x, z, r) => ROCKS.find((o) => o.id === id) ?? { id, x, z, r };

const STONE = ['#9A948C', '#8E8880', '#A8A29A', '#837D76']; // 새로 깎은 대관골 절벽과 같은 돌빛
const GREEN = ['#7FAE58', '#6E9D4C', '#93BE67'];
const PINE = ['#3F8A4A', '#33793F', '#57A25A', '#26603A']; // 넷째는 층 밑 그늘(솜송이 나무만 쓴다)
const IRON = '#4A4E57';

// ── 바위 ───────────────────────────────────────────────────────────────
// 물에 닿는 밑동은 젖어 짙다. y0: 돌이 놓인 높이
const damp = (y0) => (c, y) => c.multiplyScalar(1 - 0.3 * (1 - smooth(0.1, 0.62, y0 + y)));
// 낱개 바위(terrain.mjs의 깎은 돌: 산길의 바위와 같은 결). squash: 납작한 정도
const stone = (r, seed, x, y, z, { squash = 0.74, light = false, ry = 0, ...more } = {}) =>
  at(hewn([r * 1.08, r * squash, r], seed, { cuts: (light ? 7 : 12) + (r > 0.8 ? 6 : 0), high: !light, spin: ry, tones: STONE, cover: 0.7, tint: damp(y), ...more }), x, y, z);

// 바위섬의 물가: 바다 그림(geo.mjs의 rockDist, sea.mjs)이 땅으로 보는 곳과 같다
function shore(o, a) {
  let r = o.r;
  for (let i = 0; i < 14; i++) {
    const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
    r = o.r + 0.35 * Math.sin(x * 1.3 + o.x) + 0.3 * Math.sin(z * 1.1 + o.z);
  }
  return r;
}
const lump = (a, y) => 0.5 * Math.sin(2 * a + 1.3 + y * 0.35) + 0.3 * Math.sin(3 * a - 0.8 + y * 0.8) + 0.2 * Math.sin(5 * a + 2.1 - y * 1.3);

// 바위섬의 겉면. rows: 켜마다 [높이, 물가에 대한 너비 비율, 흔드는 정도(없으면 1)], 맨 위는 한 점. lean: 꼭대기가 치우친 만큼(x, z)
// wob: 울퉁불퉁한 정도(각도마다 달리 주려면 함수), shape(각도, y, 지금 너비, 축의 x): 더할 두께(골과 턱), color(빛깔, y, 각도, 위를 보는 정도): 돌빛에 덧칠할 것,
// turf(각도, y, 위를 보는 정도): 풀이 덮인 정도(0~1), carve: 면을 잘라 내는 함수. 돌빛은 넓은 얼룩마다 하나이고 면마다는 ±4%. 풀이 덮인 곳은 둥근 방향만 써서 세모가 보이지 않는다.
// userData.skin(각도, y): 겉면의 자리 [x, y, z], userData.buried(x, y, z): 겉면에서 0.3m 넘게 안쪽인가(둘 다 바윗장을 박을 때 쓴다)
function crust(o, { rows, top, segs, lean = [0, 0], wob = 0.3, rough = 0.2, shape = null, color = null, turf = null, carve = null, seed = 1 }) {
  const H = top + 1.2;
  const axis = (y) => { const k = clamp(y / top) ** 2; return [lean[0] * k, lean[1] * k]; };
  const wobble = (a) => (typeof wob === 'function' ? wob(a) : wob);
  const bulge = (a, y, f) => shore(o, a) * f + smooth(0, 1.1, y) * lump(a, y) * wobble(a);
  const ring = rows.map(([y, f, calm = 1], j) => Array.from({ length: segs }, (_, i) => {
    const a = ((i + (j % 2) * 0.5 + (hash(i + seed, j) - 0.5) * 0.36) / segs) * TAU;
    const s = smooth(0, 1.1, y) * calm; // 물가 줄은 그대로 두고 위로 갈수록 흔든다
    const yy = y + s * (hash(i + 3, j + 11 + seed) - 0.5) * rough;
    const [ax, az] = axis(yy);
    let r = bulge(a, y, f) + s * ((hash(i + 7, j + seed) - 0.5) * rough * (wobble(a) / 0.3));
    r += shape?.(a, y, r, ax) ?? 0;
    return [ax + Math.cos(a) * r, yy, az + Math.sin(a) * r];
  }));
  const peak = [lean[0], top, lean[1]];
  const faces = [], bent = new Map(); // bent: 꼭짓점 → 둘레 면의 법선을 모두 더한 것
  const A = V3(), B = V3(), m = V3(), c = new THREE.Color(), t = new THREE.Color(), soil = new THREE.Color('#8C6B49');
  // 세모의 앞뒤는 짜인 차례로만 정한다(셋을 늘 같은 방향으로 돌려 준다). 면마다 어림하면 턱의 납작한 세모가 뒤집혀 틈이 생긴다
  const face = (p, r, q) => {
    A.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    B.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
    const n = V3().crossVectors(A, B);
    for (const v of [p, r, q]) bent.set(v, (bent.get(v) ?? V3()).add(n));
    faces.push([p, q, r, n]);
  };
  for (let j = 0; j + 1 < ring.length; j++) for (let i = 0; i < segs; i++) {
    const a = ring[j], b = ring[j + 1], i2 = (i + 1) % segs;
    if (j % 2 === 0) { face(a[i], a[i2], b[i]); face(a[i2], b[i2], b[i]); } else { face(a[i], b[i2], b[i]); face(a[i], a[i2], b[i2]); }
  }
  const last = ring[ring.length - 1];
  for (let i = 0; i < segs; i++) face(last[i], last[(i + 1) % segs], peak);
  const pos = [], nor = [], col = [];
  faces.forEach(([p, q, r, n], id) => {
    n.normalize();
    const cy = (p[1] + q[1] + r[1]) / 3, [ax, az] = axis(cy), a = Math.atan2((p[2] + q[2] + r[2]) / 3 - az, (p[0] + q[0] + r[0]) / 3 - ax);
    const row = Math.floor(cy / 1.3);
    c.set(STONE[Math.floor(hash(Math.floor(a * 2.2 + hash(row, seed) * 3), row + seed) * 3.999)]).multiplyScalar(0.96 + hash(id, seed) * 0.08);
    stoneLight(c, sunny(n.x, n.y, n.z));
    damp(0)(c, cy);
    color?.(c, cy, a, n.y);
    for (const part of carve ? carve([p, q, r]) : [[p, q, r]]) {
      for (let k = 1; k + 1 < part.length; k++) for (const v of [part[0], part[k], part[k + 1]]) {
        const [bx, bz] = axis(v[1]);
        if (bent.has(v)) m.copy(bent.get(v)).normalize();
        else m.set((v[0] - bx) / (o.r * o.r), (v[1] + 1) / (H * H), (v[2] - bz) / (o.r * o.r)).normalize(); // 잘린 자리는 둥근 덩이의 법선
        const g = turf ? turf(Math.atan2(v[2] - bz, v[0] - bx), v[1], m.y) : 0;
        m.multiplyScalar(0.5 + 0.5 * g).addScaledVector(n, 0.5 * (1 - g)).normalize();
        t.set(GREEN[1]).lerp(soil.clone().set(GREEN[2]), 0.5 + 0.5 * Math.sin(v[0] * 1.1 + 1) * Math.sin(v[2] * 1.3 + v[1]));
        t.lerpColors(c, t, g).lerp(soil.set('#8C6B49'), 0.7 * g * (1 - g)); // 풀과 바위 사이에는 흙이 드러난다
        pos.push(v[0], v[1], v[2]);
        nor.push(m.x, m.y, m.z);
        col.push(t.r, t.g, t.b);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.userData.skin = (a, y) => {
    let j = 0;
    while (j < rows.length - 2 && rows[j + 1][0] < y) j++;
    const [y0, f0] = rows[j], [y1, f1] = rows[j + 1], [ax, az] = axis(y);
    const r = bulge(a, y, lerp(f0, f1, clamp((y - y0) / (y1 - y0))));
    const out = r + (shape?.(a, y, r, ax) ?? 0);
    return [ax + Math.cos(a) * out, y, az + Math.sin(a) * out];
  };
  g.userData.buried = (x, y, z) => {
    const [ax, az] = axis(y), [sx, , sz] = g.userData.skin(Math.atan2(z - az, x - ax), y);
    return y < top - 0.3 && Math.hypot(x - ax, z - az) < Math.hypot(sx - ax, sz - az) - 0.3;
  };
  return g;
}
// 겉면에 겹겹이 박힌 바윗장(산길의 비탈과 같은 깎은 돌): 물가부터 엇갈려 쌓고 저마다 다르게 내민다. from~to: 돌이 놓이는 높이, out: 겉면에서 내민 정도,
// sizes: 너비의 반(작은 것, 큰 것). 큰 돌부터 놓고 빈틈은 다음 크기로 메운다. skip(각도, 꼭짓점들): 비워 둘 곳
function clad({ userData: { skin, buried } }, { from, to, sizes, out = [0.08, 0.36], light, seed, skip = null, ...more }) {
  const rand = rngOf(seed), list = [], seen = [];
  const X = V3(), Y = V3(), Z = V3(), N = V3();
  sizes.forEach((size, pass) => { for (let y = from, j = 0; y < to; j++) {
    const tall = lerp(size[0], size[1], rand()) * 0.68;
    for (let a = j * 0.7; a < j * 0.7 + TAU - 0.05;) {
      const [k, t1, t2, t3, deep] = Array.from({ length: 5 }, () => rand() - 0.5);
      const w = lerp(size[0], size[1], k + 0.5), yy = y + deep * tall * 0.8, turn = a;
      const p = skin(a, yy), wide = (h) => { const q = skin(turn, h); return Math.hypot(q[0], q[2]); };
      a += (w * 1.5) / Math.hypot(p[0], p[2]);
      if (pass && seen.some(([q, r]) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < r * 0.85 + w * 0.3)) continue;
      N.set(Math.cos(turn), (wide(yy - 0.25) - wide(yy + 0.25)) * 2, Math.sin(turn)).normalize();
      Z.set(N.x + t1 * 0.6, N.y + t2 * 0.4, N.z + t3 * 0.6).normalize();
      X.set(Z.z, t2 * 0.4, -Z.x).normalize();
      Y.crossVectors(Z, X).normalize();
      X.crossVectors(Y, Z);
      const no = Math.floor(rand() * 1e6);
      if (skip?.(turn, new THREE.Float32BufferAttribute(p, 3))) continue; // 가운데부터 비워 둘 자리에 들면 만들지 않는다
      const g = embed(hewn([w, tall * (1.1 + t3 * 0.5), w * (0.62 + deep * 0.2)], no, { cuts: light || pass ? 7 : 12, high: !light && !pass, spin: new THREE.Matrix4().makeBasis(X, Y, Z), tones: STONE, cover: 0.7, tint: damp(yy), ...more }), p, N, lerp(out[0], out[1], t1 + 0.5), buried);
      if (skip?.(turn, g.attributes.position)) continue;
      list.push(g);
      seen.push([p, w]);
    }
    y += tall * 1.7;
  } });
  return list;
}
// (x, z) 위에서 내려다본 바위의 높이. 나무와 풀을 여기에 심어 뜨거나 묻히지 않게 한다
function dropOn(shapes, x, z) {
  let best = -9;
  for (const g of shapes) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9);
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      best = Math.max(best, u * ay + v * by + (1 - u - v) * cy);
    }
  }
  return best;
}
// 바늘잎나무: 가벼운 화면은 원뿔 두 층. 고화질은 아래 plant의 솜송이를 쓰고, 솜송이 재질이 없을 때(모형만 따로 볼 때)만 원뿔 세 층
function pine(x, y, z, s, seed, light) {
  const out = [paint(at(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 1.1 * s, 5, 1, true), x, y + 0.36 * s, z), PAL.wood[3], { shade: 0.2, jitter: 0, seed })];
  const tiers = light ? [[1.02, 1.9, 0.95], [0.66, 1.7, 2.1]] : [[1.02, 1.5, 0.75], [0.8, 1.4, 1.55], [0.55, 1.3, 2.35]];
  tiers.forEach(([r, h, up], k) => out.push(paint(at(new THREE.ConeGeometry(r * s, h * s, light ? 6 : 8, 1, k > 0), x, y + (up + h / 2 - 0.35) * s, z, { ry: seed + k }), PINE[(seed + k) % 3], { shade: 0.34, jitter: 0.03, seed: seed + k, top: PINE[2] })));
  return out;
}
const bush = (x, y, z, r, seed, light) => paint(at(new THREE.IcosahedronGeometry(r, light ? 0 : 1), x, y + r * 0.35, z, { s: [1.15, 0.75, 1], ry: seed }), PAL.leaf[seed % 3], { shade: 0.32, jitter: 0.05, seed });

// 고화질의 나무와 덤불: 산길(mountain.mjs)과 같은 크기의 솜송이. 송이는 바위 몸통과 따로 그리고, 그림자는 보이지 않는 덩어리(shade)가 만든다
const greens = new Map(); // 바위 이름 → 심은 것(한 번만 만든다)
const SHADE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const newBin = () => ({ solid: [], shade: [], puffs: new PuffBatch(), far: new PuffBatch() });
const softPine = (bin, on, x, z, s, seed) => addConifer(bin, on, x, z, { r: 0.88 * s, h: 3.25 * s, s, grain: 0.18, seed, leaves: PINE });
const softBush = (bin, on, x, z, r, seed) => addBush(bin, on, x, z, { s: r / 0.6, leaves: PAL.leaf, seed });

// 두 모양(고화질·가벼운)을 한 물체로 묶어 제자리에 놓는다. make(light, bin) → { solid, glow }. puff: 솜송이 재질(주면 고화질의 나무·덤불을 bin에 솜송이로 심는다)
function place(o, name, quality, make, data, puff = null) {
  const lightOnly = quality === 'light';
  const soft = !lightOnly && !!puff;
  const group = finish(
    `sight:${name}:${lightOnly ? 'light' : soft ? 'soft' : 'high'}`,
    () => {
      const bag = new Bag();
      const low = make(true);
      bag.add(lightOnly ? 'solid' : 'lite', low.solid);
      if (lightOnly) bag.add('glow', low.glow ?? []);
      else {
        const bin = soft ? newBin() : null;
        const full = make(false, bin);
        if (bin) greens.set(name, bin);
        bag.add('hi', full.solid, bin?.solid ?? []);
        bag.add('fine', full.fine ?? []);
        bag.add('glow', full.glow ?? []);
      }
      return { bag, data: { name, ...data } };
    },
    { swap: !lightOnly },
  );
  const bin = soft ? greens.get(name) : null;
  if (bin?.puffs.count) {
    // 고화질에서만 보인다(world.mjs의 skinSea)
    const leaves = bin.puffs.mesh(puff);
    const shade = new THREE.Mesh(merge(bin.shade), SHADE);
    leaves.name = 'sight-leaves';
    shade.name = 'sight-shade';
    group.add(leaves, shade);
  }
  group.name = name;
  group.position.set(o.x, 0, o.z);
  return group;
}

// ── 바위굴 ─────────────────────────────────────────────────────────────
// 철길 좌표(가로 d, 레일 윗면에서 h)에서 본 굴의 크기. 돌 아치 안쪽 너비 3.52, 레일 위 높이 3.67
const TUNNEL = { half: 1.76, spring: 1.9, ring: 0.58, end: 6.3 };
const CROWN = TUNNEL.spring + TUNNEL.half;
// 아치 테두리 [d, h]: 바닥 왼쪽에서 오른쪽으로(시계 반대 방향). r: 아치 반지름이자 너비의 반
const archLine = (r, n, base) => [[-r, base], [r, base], ...Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * r, TUNNEL.spring + Math.sin(a) * r]; })];
// 바위 겉면에서 굴이 지나는 자리를 도려낸다. 세모 하나 → 남는 여러 모 조각들
function carver(o, line) {
  const dMax = Math.max(...line.map(([d]) => d)), hMin = Math.min(...line.map(([, h]) => h)), hMax = Math.max(...line.map(([, h]) => h));
  return (tri) => {
    let rest = tri.map(([x, y, z]) => {
      const wx = o.x + x, slope = (railZ(wx + 0.05, o.line) - railZ(wx - 0.05, o.line)) / 0.1;
      return [x, y, z, (o.z + z - railZ(wx, o.line)) / Math.hypot(1, slope), y - railY(wx, o.line)];
    });
    if ([(p) => p[3] > dMax, (p) => p[3] < -dMax, (p) => p[4] < hMin, (p) => p[4] > hMax].some((far) => rest.every(far))) return [tri];
    const out = [];
    for (let i = 0; i < line.length && rest.length > 2; i++) {
      const [ax, ay] = line[i], [bx, by] = line[(i + 1) % line.length];
      const side = (p) => (bx - ax) * (p[4] - ay) - (by - ay) * (p[3] - ax); // 안쪽이 +
      const inn = [], ext = [];
      rest.forEach((p, k) => {
        const q = rest[(k + 1) % rest.length], sp = side(p), sq = side(q);
        (sp >= 0 ? inn : ext).push(p);
        if (sp >= 0 !== sq >= 0) {
          const cutAt = p.map((v, j) => v + (q[j] - v) * (sp / (sp - sq)));
          inn.push(cutAt);
          ext.push(cutAt);
        }
      });
      if (ext.length > 2) out.push(ext);
      rest = inn;
    }
    return out;
  };
}
// 들머리의 돌 아치. e: 철길의 어느 쪽(+1이면 +x). 철길 좌표로 만들어 세계에 놓는다
function portal(o, e, light, rand) {
  const out = [], { half, spring, ring, end } = TUNNEL;
  const deep = 1.5, wx = o.x + e * (end - deep / 2);
  const put = (geo, color, seed) => out.push(lay(paint(geo, color, { shade: 0.16, jitter: 0.03, seed }), wx));
  const mid = half + ring / 2;
  // 문기둥
  const rows = light ? 1 : 3, tall = spring + 0.32;
  for (const s of [1, -1]) for (let r = 0; r < rows; r++) {
    const h = tall / rows, y = -0.32 + h * (r + 0.5), out2 = light ? 0 : (r % 2 ? 0.05 : 0) + rand() * 0.03;
    put(at(light ? box(deep, h, ring) : cbox(deep + (r % 2 ? 0.06 : -0.04), h - 0.02, ring + out2, 0.07), 0, y, s * (mid + out2 / 2)), PIER[(r * 2 + (s > 0 ? 1 : 2)) % 4], r * 3 + s + 4);
  }
  // 아치 돌: 바깥이 넓은 쐐기 모양. 가운데 머릿돌은 크고 밝다
  const n = light ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const key = i === (n - 1) / 2, a = (Math.PI * (i + 0.5)) / n;
    const thick = ring + (key ? 0.2 : light ? 0 : (i % 2) * 0.05), rm = half + 0.01 + thick / 2;
    const g = light ? box(deep, thick, (Math.PI * rm) / n) : cbox(deep + (key ? 0.16 : (i % 2) * -0.06), thick, (Math.PI * rm) / n - 0.015, 0.06);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) * (1 + p.getY(k) / rm));
    put(at(g, 0, spring + Math.sin(a) * rm, Math.cos(a) * rm, { rx: Math.PI / 2 - a }), key ? '#C6BCAC' : PIER[(i * 3 + 1) % 4], i + 20);
  }
  // 문지방 돌: 굴 바닥과 바위가 만나는 앞 모서리를 덮는다
  for (const [z, w, k] of light ? [[0, 4.7, 3]] : [[-1.62, 1.5, 0], [-0.02, 1.66, 3], [1.62, 1.54, 1]]) out.push(lay(paint(at(light ? box(1.1, 0.62, w) : cbox(1.1 + (k % 2) * 0.07, 0.62, w, 0.08), 0, -0.52, z), PIER[k], { shade: 0.2, jitter: 0.03, seed: k + 3 }), o.x + e * (end - 0.3)));
  return out;
}
// 들머리 둘레에 쌓은 막돌: 문기둥 옆으로 켜켜이, 아치를 따라서는 부채꼴로. 다듬은 돌테와 거친 바위 사이를 잇는다
function masonry(o, e, light, rand) {
  const out = [], { half, spring, ring, end } = TUNNEL, edge = half + ring;
  const put = (d, h, turn, tall, w) => out.push(lay(at(hewn([0.55, tall, w], Math.floor(rand() * 1e6), { cuts: 7, high: false, spin: new THREE.Matrix4().makeRotationX(turn), tones: STONE, cover: 0.5 }), 0, h, d), o.x + e * (end - 0.72 + rand() * 0.2)));
  for (const s of [1, -1]) for (let h = -0.6; h < spring; h += light ? 0.72 : 0.5) { const w = 0.34 + rand() * 0.2; put(s * (edge + w * 0.8), h, 0, light ? 0.42 : 0.3, w); }
  const n = light ? 6 : 10;
  for (let i = 0; i < n; i++) { const a = (Math.PI * (i + 0.5)) / n, tall = 0.28 + rand() * 0.14, r = edge + tall * 0.75; put(Math.cos(a) * r, spring + Math.sin(a) * r, Math.PI / 2 - a, tall, (Math.PI * r) / n / 1.8); }
  return out;
}
// 굴 안쪽 벽과 바닥: 돌빛 판을 이어 붙이고 가운데로 갈수록 어둡게
function lining(o, light, rand) {
  const pos = [], col = [], c = new THREE.Color();
  const reach = 5.4, n = light ? 4 : 10; // 들머리 돌(4.5~6.6m) 속에서 끝난다. 철길이 굽어 한쪽 기둥은 5.14m에서 시작한다
  // 벽은 돌 아치의 안쪽 면보다 뒤에 있어야 둘 사이로 바깥이 비치지 않는다(가벼운 모양은 아치를 성기게 꺾어서 더 물린다)
  const wall = TUNNEL.half + (light ? 0.12 : 0.1);
  const line = archLine(wall, light ? 5 : 8, -0.3).slice(1); // 오른쪽 바닥 → 왼쪽 벽 위(왼쪽 바닥은 아래에서 잇는다)
  line.push([-wall, -0.3]);
  const point = (x, d, h) => { const wx = o.x + x; return [x, railY(wx, o.line) + h, railZ(wx, o.line) + d - o.z]; };
  const quad = (a, b, c2, d, color) => {
    const dark = 0.44 + 0.5 * smooth(1.5, 5.4, Math.abs((a[0] + c2[0]) / 2));
    for (const [p, q, r] of [[a, b, c2], [a, c2, d]]) {
      c.set(color).multiplyScalar(dark * (0.96 + rand() * 0.08));
      for (const v of [p, q, r]) { pos.push(...v); col.push(c.r, c.g, c.b); }
    }
  };
  for (let i = 0; i < n; i++) {
    const x0 = lerp(-reach, reach, i / n), x1 = lerp(-reach, reach, (i + 1) / n);
    for (let k = 0; k + 1 < line.length; k++) {
      const [d0, h0] = line[k], [d1, h1] = line[k + 1];
      quad(point(x0, d0, h0), point(x0, d1, h1), point(x1, d1, h1), point(x1, d0, h0), PIER[Math.floor(rand() * 4)]);
    }
  }
  // 돌테 속의 회반죽: 아치 돌 사이 이음매로 바위 속이 비치지 않게 막는다
  const out = archLine(TUNNEL.half + 0.54, light ? 5 : 8, -0.3).slice(1);
  out.push([-TUNNEL.half - 0.54, -0.3]);
  for (const x of [reach, -reach]) for (let k = 0; k + 1 < line.length; k++) {
    const ring = [line[k], line[k + 1], out[k + 1], out[k]].map(([d, h]) => point(x, d, h));
    quad(...(x > 0 ? ring : ring.reverse()), PIER[3]);
  }
  const m = light ? 4 : 12, across = light ? [-1.95, 1.95] : [-1.95, -1.1, -0.35, 0.35, 1.1, 1.95], far = TUNNEL.end - 0.4;
  const grid = Array.from({ length: m + 1 }, (_, i) => across.map((d) => point(lerp(-far, far, i / m), d, i % m ? -0.205 + (light ? 0 : (rand() - 0.5) * 0.04) : -0.3))); // 양 끝은 문지방 돌 속으로 숙인다
  for (let i = 0; i < m; i++) for (let k = 0; k + 1 < across.length; k++) quad(grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k], GRAVEL[Math.floor(rand() * 4)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// 벼랑의 세로 틈 [각도, 깊이]: 굴 들머리(각도 0과 180도) 가까이에는 내지 않는다
const CRACKS = [[0.88, 0.5], [1.42, 0.62], [2.02, 0.55], [2.5, 0.4], [-0.85, 0.45], [-1.5, 0.6], [-2.15, 0.5]];
const near = (a, c) => Math.atan2(Math.sin(a - c), Math.cos(a - c));
const crack = (a, y) => -CRACKS.reduce((s, [c, deep]) => s + deep * Math.exp(-((near(a, c) / 0.1) ** 2)), 0) * smooth(0.1, 1.3, y) * (1 - smooth(5.3, 6.7, y));
// 앞 왼쪽과 뒤 오른쪽에는 3.4m 높이에 풀이 얹힌 턱이 있다(그 위 벼랑이 1.2m 물러선다)
const shelf = (a) => Math.max(Math.exp(-((near(a, 1.88) / 0.5) ** 6)), 0.85 * Math.exp(-((near(a, -1.12) / 0.36) ** 6)));
const ledge = (a, y) => -1.2 * smooth(3.36, 3.42, y) * (1 - 0.6 * smooth(5.4, 7.2, y)) * shelf(a);
// 굴 들머리 둘레 [각도, 어느 쪽]: 돌테가 바위에 박혀 보이게 겉면을 들머리 앞 끝보다 0.4m쯤 뒤에 세운다.
// 위쪽은 이마처럼 내밀고(그 위에 풀이 난다) 옆쪽은 다듬은 듯 평평하게 깎는다
const MOUTHS = [[-0.22, 1], [-3.015, -1]];
const mouth = (a, y, r, ax) => {
  let add = 0;
  for (const [c, e] of MOUTHS) {
    const w = Math.exp(-((near(a, c) / 0.54) ** 6)), side = Math.cos(a) * e;
    if (w < 0.01 || side < 0.5) continue;
    const want = (TUNNEL.end - 0.42 - ax * e) / side - r;
    add += w * (want > 0 ? want * smooth(3.0, 4.6, y) * (1 - smooth(6.5, 7.2, y)) : want * smooth(0.6, 1.5, y));
  }
  return add;
};
// 바윗장이 얹힐 만큼 겉면을 물린다. 들머리와 풀 턱 둘레는 그대로 둔다
const bay = (a, y) => -0.34 * smooth(0.1, 0.7, y) * (1 - smooth(5.0, 5.7, y)) * MOUTHS.reduce((k, [c]) => k * smooth(0.5, 0.72, Math.abs(near(a, c))), 1) * (1 - shelf(a) * smooth(2.5, 3.1, y) * (1 - smooth(4, 4.6, y)));
// id: 어느 바위인가(geo.mjs의 ROCKS). up이 있으면 굴과 그 위를 그만큼 들어 올리고 밑에 벼랑을 한 층 더 쌓는다
export function buildTunnelRock({ quality = 'high', puff = null, id = 'tunnel' } = {}) {
  const o = { line: 0, up: 0, ...spot(id, 4, 77.4, 6.6) }, { up } = o;
  const low = (y) => Math.max(Math.min(y, 0.75), y - up); // 물가에서 잰 높이 → 들어 올리기 전의 높이
  const make = (light, bin) => {
    const rand = rngOf((light ? 52 : 51) + o.line * 10);
    const solid = [], glow = [], fine = [];
    const prof = [[-1.5, 1.12], [-0.6, 1.05], [0, 1], [0.75, 0.99], [1.6, 0.985], [2.45, 0.965], [3.3, 0.955, 0.25], [3.48, 0.95, 0.25], [4.2, 0.925], [4.95, 0.89], [5.6, 0.845], [6.25, 0.78], [6.9, 0.69], [7.45, 0.57], [7.9, 0.42], [8.25, 0.23]].map(([y, ...f], i) => [i > 2 ? y + up : y, ...f]);
    if (up) prof.splice(3, 0, [0.85, 0.99], [1.7, 1], [2.55, 0.985], [3.4, 0.995]);
    // 앞뒤(z)는 마음껏 울퉁불퉁하게, 굴 들머리 쪽(x)은 얌전하게
    const skin = crust(o, {
      rows: prof,
      top: 8.45 + up, segs: light ? 30 : 54, lean: [-0.9, -0.3], seed: 4 + o.line,
      wob: (a) => 0.14 + 0.5 * Math.sin(a) ** 2, rough: 0.26, shape: (a, wy, r, ax) => { const y = low(wy); return crack(a, y) + ledge(a, y) + bay(a, y) + mouth(a, y, r, ax); },
      color: (c, wy, a) => c.multiplyScalar(1 + 0.8 * bay(a, low(wy)) + 0.4 * crack(a, low(wy))), // 바윗장 사이로 보이는 속은 어둡다
      turf: (a, wy, flat) => { const y = low(wy); return Math.max(smooth(5.5, 5.95, y + 0.22 * Math.sin(3 * a + 1) + 0.14 * Math.sin(8 * a)) * smooth(0.2, 0.45, flat), y > 3.1 && y < 3.6 && shelf(a) > 0.4 ? smooth(0.66, 0.86, flat) : 0); }, carve: carver(o, archLine(TUNNEL.half + 0.26, 8, -0.24)),
    });
    // 옆에 붙은 큰 바위들
    const crags = [[4.0, 0.9, 4.1, 1.75, 1.45, 31], [-4.7, 0.5, 3.6, 1.5, 1.2, 32], [-3.6, 0.6, -4.9, 1.45, 1.15, 33], [1.5, 0.7, 5.75, 1.25, 1.3, 34]].map(([x, y, z, r, tall, seed], i) =>
      stone(r, seed, x, y, z, { squash: tall, light, ry: i * 1.7 }));
    solid.push(skin, ...crags);
    // 겉면의 바윗장: 굴이 지나는 자리와 쌓은 돌, 풀이 얹힌 턱은 비운다
    solid.push(...clad(skin, { from: 0.1, to: 5.7 + up, sizes: light ? [[0.85, 1.45], [0.5, 0.8]] : [[0.68, 1.3], [0.42, 0.75]], light, seed: 57, skip: (a, q) => {
      let lo = 9, hi = -9;
      for (let i = 0; i < q.count; i++) {
        const wx = o.x + q.getX(i), y = q.getY(i), h = y - railY(wx, o.line);
        if (Math.abs(o.z + q.getZ(i) - railZ(wx, o.line)) < 2.6 && h > -0.9 && h < 4.6) return true;
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      return shelf(a) > 0.2 && lo < 3.3 + up && hi > 3.5 + up;
    } }));
    // 물가의 바위
    const foot = [[0.5, 0.95], [1.05, 0.75], [1.9, 0.9], [2.45, 0.7], [4.0, 0.75], [4.75, 1.05], [5.35, 0.7]];
    foot.forEach(([a, r], i) => { const R = shore(o, a) + 0.1; solid.push(stone(r, 40 + i, Math.cos(a) * R, 0.12, Math.sin(a) * R, { light, ry: i })); if (!light) for (const q of [-1, 1]) { const b = a + (q * (r + 0.35)) / R, s = r * (0.42 + 0.1 * q); solid.push(stone(s, 47 + i * 2 + q, Math.cos(b) * (R + 0.2), 0.02, Math.sin(b) * (R + 0.2), { light: true, ry: i + q })); } });
    // 굴: 들머리 둘과 안쪽
    const inside = [];
    for (const e of [1, -1]) inside.push(...portal(o, e, light, rand));
    const pile = rngOf(58);
    for (const e of [1, -1]) inside.push(...masonry(o, e, light, pile));
    // 굴 안의 등: 뒤쪽(-z) 벽에 셋, 들머리 앞쪽 기둥에 하나씩
    const lamps = [[-3, -1.5, 2.55, -1], [0, -1.5, 2.55, -1], [3, -1.5, 2.55, -1], [TUNNEL.end + 0.2, 2.05, 2.75, 1], [-TUNNEL.end - 0.2, 2.05, 2.75, 1]];
    lamps.forEach(([x, d, h, s], i) => {
      const wx = o.x + x, wall = i < 3;
      const arm = wall ? at(box(0.05, 0.05, 0.4), 0, h + 0.02, d - 0.14) : at(box(0.44, 0.05, 0.05), -Math.sign(x) * 0.16, h + 0.02, d);
      inside.push(lay(paint(arm, IRON, { shade: 0, jitter: 0 }), wx));
      if (light) {
        glow.push(lay(paint(at(box(0.15, 0.2, 0.15), 0, h - 0.2, d), PAL.glow, { shade: 0.08, jitter: 0 }), wx));
        inside.push(lay(paint(at(new THREE.ConeGeometry(0.13, 0.1, 5), 0, h - 0.05, d), IRON, { shade: 0, jitter: 0 }), wx));
        return;
      }
      const l = lantern(0.85);
      for (const g of l.solid) inside.push(lay(at(g, 0, h, d), wx));
      for (const g of l.glow) glow.push(lay(at(g, 0, h, d), wx));
    });
    for (const g of [...inside, ...glow]) g.translate(-o.x, 0, -o.z); // 철길에 맞춰 놓은 것을 바위 기준으로
    solid.push(...inside, lining(o, light, rand));
    // 소나무(꼭대기 다섯, 앞 턱에 어린 나무 하나), 덤불, 풀 포기
    const land = [skin, ...crags];
    [[-1.7, -0.4, 1.12], [0.4, -1.7, 0.92], [1.7, 0.7, 1.0], [-3.4, 1.3, 0.8], [-0.6, 2.3, 0.78], [-2.35, 5.25, 0.5]].forEach(([x, z, s], i) => (bin ? softPine(bin, () => dropOn(land, x, z) - 0.12, x, z, s, 60 + i) : solid.push(...pine(x, dropOn(land, x, z) - 0.12, z, s, 60 + i, light))));
    const bushes = [[0.5, 0.9, 0.46], [-2.7, -1.4, 0.42], [2.7, -0.8, 0.4], [-0.9, 5.45, 0.32], [1.2, 2.3, 0.34], [-3.2, 4.75, 0.26]];
    bushes.slice(0, light ? 3 : 6).forEach(([x, z, r], i) => (bin ? softBush(bin, () => dropOn(land, x, z), x, z, r, 70 + i) : solid.push(bush(x, dropOn(land, x, z), z, r, 70 + i, light))));
    if (!light) for (let i = 0; i < 17; i++) {
      const a = (i / 17) * TAU + rand() * 0.3, r = 1.2 + rand() * 3.0, x = Math.cos(a) * r - 0.9, z = Math.sin(a) * r - 0.3;
      fine.push(...moved(grassClump(i + 3, 0.34, GREEN), x, dropOn(land, x, z) - 0.04, z));
    }
    // 풀밭 가장자리에서 바위로 늘어지는 풀
    if (!light) for (let i = 0; i < 20; i++) {
      const [x, , z] = skin.userData.skin((i / 20) * TAU + rand() * 0.2, 5.75 + up + rand() * 0.35);
      fine.push(...moved(grassClump(i + 25, 0.36, GREEN), x, dropOn([skin], x, z) - 0.05, z));
    }
    if (!light) for (const [i, x, z] of [[1, -1.6, 5.4], [2, -2.9, 5.1], [3, -0.4, 5.6], [4, 2.0, -5.3]]) fine.push(...moved(grassClump(i + 21, 0.3, GREEN), x, dropOn(land, x, z) - 0.04, z));
    return { solid, glow, fine };
  };
  return onLine(o.line, () => place(o, `${id}-rock`, quality, make, { anchor: 11.2 + up, size: [o.r * 2, o.r * 2], hole: [TUNNEL.half * 2, CROWN] }, puff));
}

// ── 등대 ───────────────────────────────────────────────────────────────
// 흰색·빨강 띠 탑(돌 받침 밑에서 꼭대기까지 8.5m), 난간, 불빛 방, 문과 계단. 문은 앞(+z)
const TOWER = { foot: 1.86, head: 7.1, r0: 1.28, r1: 0.86 };
const towerR = (y) => lerp(TOWER.r0, TOWER.r1, clamp((y - TOWER.foot) / (TOWER.head - TOWER.foot)) ** 0.82);
const TINT = { white: ['#F8F1E2', '#F1E8D5', '#FCF7EC'], red: ['#CF4D41', '#C24439', '#D95C4E'] };
// 탑 벽 한 켜: 돌처럼 칸마다 빛깔이 조금씩 다르다
function course(y0, y1, tones, segs, per, j) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU, b = ((i + 1) / segs) * TAU, cell = Math.floor(((i + (j % 2) * (per / 2)) % segs) / per);
    const P = (t, y) => [Math.sin(t) * towerR(y), y, Math.cos(t) * towerR(y)];
    for (const [t, y] of [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]]) {
      pos.push(...P(t, y));
      nor.push(Math.sin(t), 0.08, Math.cos(t));
      c.set(tones[Math.floor(hash(cell + 1, j + 2) * 2.999)]).multiplyScalar(0.94 + 0.08 * hash(cell + 9, j) + (y === y1 ? 0.03 : 0));
      col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
export function buildLighthouse({ quality = 'high', puff = null } = {}) {
  const o = spot('light', -15, 12, 4.4);
  const LAMP_Y = 8.05;
  return place(o, 'lighthouse', quality, (light, bin) => {
    const rand = rngOf(81), solid = [], glow = [], fine = [];
    const put = (geo, color, opts) => solid.push(paint(geo, color, { shade: 0.14, jitter: 0.02, ...opts }));
    const prof = [[-1.3, 1.16], [-0.5, 1.06], [0, 1], [0.45, 0.95], [0.9, 0.87], [1.2, 0.75], [1.42, 0.55], [1.52, 0.3]];
    const skin = crust(o, { rows: prof, top: 1.56, segs: light ? 22 : 36, wob: 0.22, rough: 0.16, seed: 9, shape: (a, y) => -0.24 * smooth(0, 0.4, y) * (1 - smooth(0.6, 1, y)), color: (c) => c.multiplyScalar(0.82), turf: (a, y, up) => smooth(0.66, 1, y + 0.1 * Math.sin(4 * a + 1)) * smooth(0.45, 0.7, up) });
    solid.push(skin, ...clad(skin, { from: 0, to: 0.8, sizes: light ? [[0.62, 1], [0.4, 0.55]] : [[0.46, 0.9], [0.3, 0.45]], light, seed: 82, out: [0.04, 0.26] }));
    const rocks = [[0.7, 0.95, 0.35], [1.35, 0.5, 0.15], [2.5, 0.8, 0.25], [3.4, 1.05, 0.4], [4.35, 0.7, 0.2], [5.4, 0.9, 0.3]].map(([a, r, y], i) => { const R = shore(o, a) - r * 0.35; return stone(r, 90 + i, Math.cos(a) * R, y, Math.sin(a) * R, { squash: 0.86, light, ry: i }); });
    solid.push(...rocks);
    // 돌 받침
    if (light) put(at(lathe([[1.72, 0], [1.72, 0.76], [0.001, 0.76]], 12), 0, 1.1, 0), PAL.stone[2], { shade: 0.2 });
    else {
      for (let r = 0; r < 2; r++) for (let i = 0; i < 10; i++) {
        const a = ((i + r * 0.5) / 10) * TAU;
        put(at(cbox(1.02 + (i % 2) * 0.06, 0.4, 0.4, 0.06), Math.sin(a) * (1.56 - r * 0.05), 1.26 + r * 0.4, Math.cos(a) * (1.56 - r * 0.05), { ry: a }), PIER[(i * 3 + r) % 4], { shade: 0.16, jitter: 0.03, seed: i + r * 10 });
      }
      put(at(new THREE.CircleGeometry(1.6, 20), 0, 1.855, 0, { rx: -Math.PI / 2 }), PIER[2], { shade: 0, jitter: 0.03 });
    }
    // 탑: 흰색·빨강 다섯 띠. 띠마다 두 켜, 이음매에 얇은 턱
    const bands = ['white', 'red', 'white', 'red', 'white'], step = (TOWER.head - TOWER.foot) / 5;
    bands.forEach((tone, k) => {
      const y0 = TOWER.foot + step * k, half = step / 2;
      if (light) solid.push(course(y0, y0 + step, TINT[tone], 12, 12, k));
      else {
        solid.push(course(y0, y0 + half, TINT[tone], 24, 3, k * 2), course(y0 + half, y0 + step, TINT[tone], 24, 3, k * 2 + 1));
        if (k) put(at(lathe([[towerR(y0) + 0.03, -0.05], [towerR(y0) + 0.035, 0.035], [towerR(y0) - 0.02, 0.06]], 24), 0, y0, 0), TINT[k % 2 ? 'red' : 'white'][0], { shade: 0.08, jitter: 0 });
      }
    });
    // 난간: 벌어지는 받침, 둥근 마루, 살과 테 둘
    const deck = TOWER.head, segs = light ? 12 : 24;
    put(at(lathe([[0.85, -0.12], [1.12, 0.18], [1.3, 0.22], [1.3, 0.34], [1.24, 0.39], [0.001, 0.39]], segs), 0, deck, 0), '#5C6870', { shade: 0.2, jitter: 0.01 });
    const top = deck + 0.39, posts = light ? 6 : 14;
    for (let i = 0; i < posts; i++) { const a = ((i + 0.5) / posts) * TAU; put(at(box(0.045, 0.52, 0.045), Math.sin(a) * 1.2, top + 0.24, Math.cos(a) * 1.2, { ry: a }), TINT.white[0], { shade: 0.06, jitter: 0 }); }
    for (const y of light ? [0.5] : [0.26, 0.5]) put(at(torus(1.2, 0.03, light ? 12 : 20, 3), 0, top + y, 0, { rx: Math.PI / 2 }), TINT.white[0], { shade: 0, jitter: 0 });
    // 불빛 방: 흰 턱, 불빛 기둥, 창살, 빨간 둥근 지붕과 꼭지
    put(at(lathe([[0.7, 0], [0.7, 0.2], [0.64, 0.24], [0.001, 0.24]], light ? 8 : 16), 0, top, 0), TINT.white[1], { shade: 0.1, jitter: 0 });
    glow.push(paint(at(new THREE.CylinderGeometry(0.55, 0.55, 0.62, light ? 8 : 16, 1, true), 0, top + 0.55, 0), '#FFE3A0', { shade: 0.14, jitter: 0 }));
    const bars = light ? 4 : 8;
    for (let i = 0; i < bars; i++) { const a = ((i + 0.5) / bars) * TAU; put(at(box(0.055, 0.64, 0.055), Math.sin(a) * 0.58, top + 0.55, Math.cos(a) * 0.58, { ry: a }), IRON, { shade: 0, jitter: 0 }); }
    put(at(lathe([[0.55, 0], [0.8, 0.02], [0.82, 0.08], [0.72, 0.24], [0.5, 0.44], [0.22, 0.56], [0.001, 0.6]], light ? 8 : 18), 0, top + 0.84, 0), TINT.red[0], { shade: 0.26, jitter: 0.012, top: TINT.red[2] });
    put(at(orb(0.1, light ? 5 : 8, light ? 4 : 6), 0, top + 1.5, 0), PAL.cloth.yellow, { shade: 0.16, jitter: 0 });
    put(at(new THREE.ConeGeometry(0.035, 0.42, 5), 0, top + 1.76, 0), IRON, { shade: 0, jitter: 0 });
    // 창: 앞 둘, 옆 하나, 뒤 하나
    // 가벼운 탑은 12각이라 벽이 조금 안쪽에 있다. 창틀을 그만큼 들여 두껍게 하고, 불빛 판은 같은 자리에 둔다(불빛은 두 모양이 함께 쓴다)
    [[3.95, 0], [5.75, 0.35], [4.9, 1.9], [3.6, -1.75]].forEach(([y, a]) => {
      const r = towerR(y) * (light ? 0.972 : 1) + 0.015, turn = { ry: a }, on = (g, dx, dy, dz) => at(at(g, dx, dy, dz), Math.sin(a) * r, y, Math.cos(a) * r, turn);
      glow.push(paint(on(new THREE.PlaneGeometry(0.28, 0.44), 0, 0, light ? 0.075 : 0.045), PAL.glow, { shade: 0.14, jitter: 0 }));
      if (light) { put(on(wallBox(0.42, 0.58, 0.12), 0, 0, 0), PAL.wood[1], { shade: 0.06, jitter: 0 }); return; }
      for (const s of [1, -1]) put(on(cbox(0.09, 0.6, 0.12, 0.025), s * 0.175, 0, 0), PAL.wood[1], { shade: 0.08 });
      put(on(cbox(0.5, 0.09, 0.14, 0.025), 0, -0.27, 0.01), PAL.wood[2], { shade: 0.06 });
      put(on(cbox(0.48, 0.1, 0.13, 0.025), 0, 0.27, 0), PAL.wood[1], { shade: 0.06 });
      put(on(wallBox(0.035, 0.44, 0.03), 0, 0, 0.05), PAL.wood[1], { shade: 0, jitter: 0 });
    });
    // 문: 둥근 머리 널문, 돌 문틀, 앞의 계단
    const dz = TOWER.r0 - 0.03, sill = TOWER.foot;
    put(at(light ? box(0.72, 1.4, 0.12) : cbox(0.72, 1.16, 0.12, 0.03), 0, sill + (light ? 0.7 : 0.58), dz), '#2D7C85', { shade: 0.14 });
    if (!light) {
      put(at(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 12, 1, false, Math.PI / 2, Math.PI), 0, sill + 1.15, dz, { rx: Math.PI / 2 }), '#2D7C85', { shade: 0.06 });
      for (const x of [-0.12, 0.12]) put(at(box(0.02, 1.3, 0.02), x, sill + 0.68, dz + 0.062), '#1F636C', { shade: 0, jitter: 0 });
      put(at(orb(0.045, 6, 4), 0.25, sill + 0.62, dz + 0.09), '#D6A048', { shade: 0.1, jitter: 0 });
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) put(at(cbox(0.2 + (i % 2) * 0.05, 0.37, 0.24, 0.04), s * 0.46, sill + 0.2 + i * 0.385, dz - 0.02), PIER[(i + (s > 0 ? 0 : 2)) % 4], { seed: i + 3 });
      for (let i = 0; i < 5; i++) { const a = (Math.PI * (i + 0.5)) / 5; put(at(cbox(0.2, 0.28, 0.24, 0.04), Math.cos(a) * 0.46, sill + 1.17 + Math.sin(a) * 0.46, dz - 0.02, { rz: a }), i === 2 ? '#C6BCAC' : PIER[i % 4], { seed: i + 8 }); }
    }
    for (const [w, y, z, d] of [[1.5, 1.76, 1.85, 0.42], [1.7, 1.62, 2.18, 0.44], [1.9, 1.48, 2.52, 0.46]]) put(at(light ? slab(w, 0.3, d) : cbox(w, 0.24, d, 0.05), 0, y - 0.03, z), PIER[Math.round(z * 3) % 4], { shade: 0.12, jitter: 0.03, seed: Math.round(z * 9) });
    const land = [skin, ...rocks];
    if (!light) {
      // 덤불과 풀 포기
      for (const [x, z, r, s] of [[-2.0, 1.2, 0.34, 3], [2.1, 0.9, 0.3, 4], [1.2, -2.1, 0.36, 5]]) bin ? softBush(bin, () => dropOn(land, x, z), x, z, r, 100 + s) : solid.push(bush(x, dropOn(land, x, z), z, r, 100 + s, false));
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * TAU + rand() * 0.3, r = 2.0 + rand() * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (Math.abs(x) < 1.0 && z > 0) continue;
        fine.push(...moved(grassClump(i + 30, 0.3, GREEN), x, dropOn(land, x, z) - 0.03, z));
      }
    }
    return { solid, glow, fine };
  }, { anchor: 9.9, size: [o.r * 2, o.r * 2], lamp: V3(0, LAMP_Y, 0) }, puff);
}

// ── 갈매기 바위 ─────────────────────────────────────────────────────────
// 앉은 갈매기: 바닥 가운데가 원점, 앞이 +z. turn: 고개를 돌린 만큼
function gull(light, turn = 0) {
  const out = [], put = (g, color, opts) => out.push(paint(g, color, { shade: 0.12, jitter: 0.01, ...opts }));
  const WHITE = '#FBF8F1', GREY = '#A7B3BD', TIP = '#444A52';
  put(at(orb(0.17, light ? 6 : 9, light ? 4 : 7), 0, 0.15, 0, { s: [0.95, 0.86, 1.6], rx: -0.1 }), WHITE, { shade: 0.2 });
  put(at(box(0.12, 0.03, 0.18), 0, 0.17, -0.31, { rx: 0.12 }), WHITE, { shade: 0, jitter: 0 });
  for (const s of [1, -1]) {
    put(at(orb(0.13, light ? 4 : 7, light ? 3 : 5), s * 0.115, 0.19, -0.05, { s: [0.4, 0.66, 1.55], ry: -s * 0.12, rx: 0.06 }), GREY, { shade: 0.16 });
    put(at(new THREE.ConeGeometry(0.045, 0.24, 4), s * 0.06, 0.2, -0.32, { rx: -Math.PI / 2 + 0.12, ry: s * 0.2 }), TIP, { shade: 0, jitter: 0 });
  }
  put(at(new THREE.CylinderGeometry(0.068, 0.105, 0.17, light ? 5 : 8, 1, true), 0, 0.28, 0.17, { rx: 0.3 }), WHITE, { shade: 0.06 });
  const head = [];
  head.push(paint(orb(0.095, light ? 5 : 8, light ? 4 : 6), WHITE, { shade: 0.12, jitter: 0 }));
  head.push(paint(at(new THREE.ConeGeometry(0.034, 0.14, 5), 0, -0.01, 0.145, { rx: Math.PI / 2 + 0.1 }), '#F0A93A', { shade: 0, jitter: 0 }));
  if (!light) for (const s of [1, -1]) head.push(paint(at(orb(0.015, 4, 3), s * 0.068, 0.025, 0.06), '#33363B', { shade: 0, jitter: 0 }));
  out.push(...moved(head, 0, 0.385, 0.2, { ry: turn }));
  return out;
}
export function buildGullRock({ quality = 'high' } = {}) {
  const o = spot('gull', 25, -21, 2.6);
  return place(o, 'gull-rock', quality, (light) => {
    const prof = [[-1.2, 1.2], [-0.4, 1.06], [0, 1], [0.24, 0.95], [0.46, 0.8], [0.56, 0.5]];
    // 새가 앉는 윗면은 하얗게 바랬다
    const pale = new THREE.Color('#EDE6D8');
    const bleach = (y0) => (c, y, up) => { damp(y0)(c, y); c.lerp(pale, 0.42 * smooth(0.62, 0.9, up) * smooth(0.3, 0.6, y0 + y)); };
    const skin = crust(o, { rows: light ? prof.filter((_, i) => i !== 1 && i !== 3) : prof, top: 0.6, segs: light ? 13 : 19, wob: 0.3, rough: 0.24, seed: 15, color: (c, y, a, up) => bleach(0)(c, y, up) });
    // 겹쳐 얹힌 바위: [x, y, z, 크기, 납작한 정도, 주사위]. 뒤가 높고 앞이 낮다
    const rocks = [[-0.25, 0.42, -0.1, 1.4, 0.44, 111], [1.05, 0.4, -0.75, 1.05, 1.02, 112], [-1.35, 0.3, -0.95, 0.85, 0.94, 113], [-1.5, 0.16, 1.0, 0.62, 0.84, 114], [1.35, 0.14, 1.0, 0.74, 0.8, 115], [0.15, 0.06, 1.95, 0.5, 0.7, 116]].map(([x, y, z, r, tall, seed], i) =>
      stone(r, seed, x, y, z, { squash: tall, light, ry: i * 1.2, cover: 0, tint: bleach(y) }));
    const solid = [skin, ...rocks, ...clad(skin, { from: -0.05, to: 0.42, sizes: [light ? [0.5, 0.85] : [0.36, 0.72]], light, seed: 87, out: [0.02, 0.2], cover: 0 })];
    // [x, z, 앉은 높이, 디딘 바위의 번호, …]: 바위를 위아래로 옮겨 새가 늘 같은 자리에 앉게 한다
    for (const [x, z, y, k, ry, turn, s] of [[1.0, -0.72, light ? 1.415 : 1.397, 1, 0.5, -0.5, 1.15], [-1.3, -0.9, light ? 0.942 : 1.138, 2, -0.7, 0.4, 1.05], [-0.1, 0.4, 0.932, 0, 1.9, 0.2, 1.0]]) {
      at(rocks[k], 0, y - dropOn([rocks[k]], x, z), 0);
      solid.push(...moved(gull(light, turn), x, y - 0.03, z, { ry, s }));
    }
    return { solid };
  }, { anchor: 2.2, size: [o.r * 2, o.r * 2] });
}

// ── 돌고래 ─────────────────────────────────────────────────────────────
// 길이 1.6, 몸 가운데가 원점, 앞이 +z. 등은 푸른 회색, 배는 크림
export function buildDolphin() {
  const group = finish('dolphin', () => {
    const bag = new Bag();
    const BACK = new THREE.Color('#5E86A3'), SIDE = new THREE.Color('#8FB0C2'), BELLY = new THREE.Color('#F5EAD5');
    // 몸: [앞뒤 z, 가운데 높이, 너비의 반, 높이의 반]. 부리에서 꼬리까지 조금 굽었다
    const body = [[0.8, -0.05, 0.001, 0.001], [0.775, -0.05, 0.035, 0.03], [0.68, -0.04, 0.05, 0.042], [0.575, -0.02, 0.072, 0.066], [0.5, 0.015, 0.122, 0.122], [0.36, 0.035, 0.165, 0.17], [0.14, 0.045, 0.19, 0.2], [-0.1, 0.035, 0.172, 0.188], [-0.32, 0.01, 0.125, 0.145], [-0.5, -0.03, 0.078, 0.098], [-0.64, -0.07, 0.042, 0.058], [-0.72, -0.09, 0.02, 0.028], [-0.735, -0.093, 0.001, 0.001]];
    const nu = 12;
    const g = sheet(nu, body.length - 1, (u, v) => {
      const [z, y, w, h] = body[Math.round(v * (body.length - 1))], a = u * TAU;
      return [Math.sin(a) * w, y + Math.cos(a) * h, z];
    }, { flip: true });
    const color = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(), n = g.attributes.normal;
    for (let j = 0; j < body.length; j++) for (let i = 0; i <= nu; i++) {
      const k = j * (nu + 1) + i, up = Math.cos((i / nu) * TAU) + (j < 4 ? -0.1 : 0); // 1 등, -1 배
      c.copy(BELLY).lerp(SIDE, smooth(-0.5, -0.05, up)).lerp(BACK, smooth(0.0, 0.62, up));
      c.toArray(color, k * 3);
      if (i === nu) for (const m of ['X', 'Y', 'Z']) { const s = n[`get${m}`](j * (nu + 1)) + n[`get${m}`](k); n[`set${m}`](j * (nu + 1), s); n[`set${m}`](k, s); } // 이음매의 법선을 잇는다
    }
    n.needsUpdate = true;
    g.normalizeNormals();
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    bag.add('shiny', g);
    // 지느러미: 가운데가 도톰한 납작한 조각. pts: 테두리, up: 도톰한 방향
    const fin = (pts, up, thick, tone, opts) => {
      const mid = pts.reduce((s, p) => s.add(V3(...p)), V3()).multiplyScalar(1 / pts.length), pos = [];
      for (const s of [1, -1]) {
        const top = mid.clone().addScaledVector(V3(...up), (s * thick) / 2);
        pts.forEach((p, i) => {
          const a = V3(...p), b = V3(...pts[(i + 1) % pts.length]);
          const flip = b.clone().sub(a).cross(top.clone().sub(a)).dot(V3(...up)) * s < 0;
          for (const v of flip ? [b, a, top] : [a, b, top]) pos.push(v.x, v.y, v.z);
        });
      }
      const f = new THREE.BufferGeometry();
      f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      f.computeVertexNormals();
      bag.put('shiny', at(f, 0, 0, 0, opts), tone, { shade: 0.1, jitter: 0 });
    };
    fin([[0, 0.2, 0.14], [0, 0.32, 0.0], [0, 0.4, -0.13], [0, 0.375, -0.16], [0, 0.28, -0.12], [0, 0.18, -0.16]], [1, 0, 0], 0.05, '#6890AC');
    for (const s of [1, -1]) {
      fin([[s * 0.13, -0.06, 0.34], [s * 0.26, -0.15, 0.24], [s * 0.34, -0.22, 0.1], [s * 0.3, -0.2, 0.07], [s * 0.14, -0.09, 0.16]], [s * 0.5, 0.86, 0], 0.045, '#54799A');
      fin([[0, -0.08, -0.62], [s * 0.12, -0.085, -0.66], [s * 0.27, -0.1, -0.78], [s * 0.25, -0.1, -0.8], [s * 0.1, -0.095, -0.76], [0, -0.09, -0.72]], [0, 1, 0], 0.045, '#54799A');
      bag.put('shiny', at(orb(0.02, 6, 4), s * 0.118, 0.02, 0.49), '#2C3238', { shade: 0, jitter: 0 });
    }
    return { bag, data: { name: 'dolphin', anchor: 0.7, size: [0.7, 1.6] } };
  });
  group.name = 'dolphin';
  return group;
}
