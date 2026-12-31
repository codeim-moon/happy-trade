// 물가를 따라 놓는 것들: 절벽(켜 절벽, 돌기둥, 바위벽)과 모래사장(조개·소라·불가사리·바닷말·떠내려온 나무·모래 언덕 풀·해당화). 해안선(geo.mjs의 COASTS)과 그 종류(kind)를 읽는다.
// 돌려주는 것은 색까지 칠한 도형 목록(섬 안 좌표)이고, 부르는 쪽(terrain.mjs의 buildDecor)이 섬 한 덩어리로 합친다. 고화질과 가벼운 화면이 같은 모양을 쓴다.
import * as THREE from 'three';
import { rngOf, pick } from './kit.mjs';
import { LOOK } from './look.mjs';
import { CENTER, COASTS, SEAM, LAND_LINK, CLIFF_LIP, landOf, heightAt, keepClear, shoreReach, clamp, lerp, sstep } from './geo.mjs';

const SUN = new THREE.Vector3(...LOOK.sun.dir).normalize();
const SOIL = '#8C6B49';
const SNOW = '#EDF2F7';
const DRY = '#D6B98E';
const TAU = Math.PI * 2;

// 절벽의 결. 바위벽(A, C)은 등성이와 바윗장이, 켜 절벽(B)은 켜와 금이, 돌기둥(D)은 기둥이 모양을 정한다.
// spur [등성이 사이, 골의 깊이], jut 튀어나온 정도, cool 해를 등진 면을 띄우는 양(빨강, 초록, 파랑), cover 턱에 이끼가 앉는 비율, flat 굴러 내린 돌의 납작한 정도
// A·C: plate 바윗장의 [너비, 높이], apart 바윗장 사이, yaw 옆으로 돌아선 정도, lean 기운 정도, earth 골에 낀 흙
// B: beds 켜 두께, soft 켜 사이 무른 층, long 금과 금 사이, shift·tilt 등성이마다 켜가 어긋나고 기운 정도, wob 켜가 물결치는 정도, rough 잔 굴곡, edge 닳은 모서리, cell 잔 면의 크기
const CLIFF = {
  // 지평들: 황토 섞인 낮은 바위
  A: { spur: [3.9, 0.9], plate: [[0.9, 2.1], [0.8, 1.6]], apart: [0.55, 1.15], jut: [0, 0.36], yaw: [0.08, 0.36], lean: 0.2, earth: 0.7, cool: [0.2, 0.26, 0.36], cover: 0.6, flat: 0.64,
    tones: ['#BDA27C', '#AB9069', '#CBB48F', '#9F8663', '#B5976C'], clay: '#B27B45', moss: '#8C9A4A', green: '#6F8339', grass: ['#66803A', '#96A850'] },
  // 목솜섬: 비바람에 깎인 켜
  B: { spur: [8, 0.5], beds: [0.28, 1.05], soft: 0.15, long: [1.3, 4.6], shift: 0.13, tilt: 0.03, wob: 0.16, jut: [-0.22, 0.4], rough: 0.045, edge: 0.1, cell: 1.05, cool: [0.2, 0.27, 0.42], cover: 0.4, flat: 0.5,
    tones: ['#C2AF92', '#AE9A7E', '#D0C0A4', '#A08C72', '#B9A283', '#C9B391'], clay: '#8E765A', moss: '#7F9450', green: '#6F8C3F', grass: ['#5F7F38', '#8FAA50'] },
  // 새 땅: 볕에 바랜 누런 바위벽
  N: { spur: [4.6, 1.1], plate: [[0.9, 2.1], [1, 2.2]], apart: [0.55, 1.15], jut: [0.01, 0.42], yaw: [0.09, 0.42], lean: 0.23, earth: 0.5, cool: [0.22, 0.28, 0.4], cover: 0.6, flat: 0.68,
    tones: ['#B9AA8E', '#A7977C', '#C8BA9E', '#998A71', '#B2A286'], clay: '#97764F', moss: '#7F9450', green: '#648A3E', grass: ['#5F7F38', '#8FAA50'] },
  // 대관골: 회색 산 바위
  C: { spur: [4.4, 1.3], plate: [[0.9, 2], [1.2, 2.8]], apart: [0.55, 1.15], jut: [0.02, 0.45], yaw: [0.1, 0.46], lean: 0.26, earth: 0.25, cool: [0.24, 0.3, 0.42], cover: 0.6, flat: 0.74,
    tones: ['#9A948C', '#8E8880', '#A8A29A', '#837D76', '#959089'], clay: '#6E655C', moss: '#6F8E4B', green: '#4F7C39', grass: ['#4F7A3A', '#7C9F4C'] },
  // 서귤섬: 식은 용암이 갈라진 돌기둥
  D: { cool: [0.72, 0.78, 0.95], cover: 0.45, flat: 0.7,
    tones: ['#828285', '#737377', '#929093', '#6B6C71', '#8B8783', '#7A7B80'], clay: '#4C4F58', moss: '#8FA05C', green: '#6F9140', grass: ['#5E8A40', '#86AE54'] },
};
const GRASS = { hot: ['#5E8A40', '#86AE54'], dry: ['#A8955A', '#D8C88A'], cold: ['#9AA89A', '#E3EAEC'] };
const colors = (list) => list.map((hex) => new THREE.Color(hex));
function lookOf(id, climate) {
  const K = CLIFF[id];
  const cap = { cold: [SNOW, '#DCE5EE'], dry: [DRY, '#C8AB7E'] }[climate]; // 추우면 눈, 메마르면 모래
  return {
    tones: colors(climate === 'dry' ? ['#C9A77C', '#A9855C', DRY, '#B8956A'] : K.tones),
    top: colors(cap ?? [K.moss, K.green, K.moss, '#857748']),
    green: new THREE.Color(cap?.[0] ?? K.green),
    soil: new THREE.Color(SOIL),
    clay: new THREE.Color(climate === 'dry' ? '#9C7850' : K.clay),
    grass: colors(GRASS[climate] ?? K.grass),
    cover: cap ? 1 : K.cover,
    cool: K.cool,
  };
}

// 울퉁불퉁한 돌
export const rockGeo = (r, seed, detail = 1) => {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const rand = rngOf(seed);
  const p = g.attributes.position;
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) seen.set(key, (k = 0.82 + rand() * 0.3));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.72, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};

// 이 섬이 맡은 해안선에서 ok(kind)인 곳을 step(m)마다: f({ p(u, along) → 섬 안 [x, z], ry 바다 쪽을 보는 각도, kind, s })
export function walkShore(id, step, ok, f) {
  const C = COASTS[landOf(id)];
  const [cx, cz] = CENTER[id];
  const len = C.length / C.n;
  for (let s = 0; s < C.length; s += step) {
    const i = Math.floor(s / len) % C.n;
    if (!ok(C.kind[i])) continue;
    if (LAND_LINK.includes(id) && C.z[i] * Math.sign(cz) < SEAM + 1) continue;
    const t = s / len - Math.floor(s / len);
    const j = (i + 1) % C.n;
    const [x, z] = [C.x[i] + (C.x[j] - C.x[i]) * t - cx, C.z[i] + (C.z[j] - C.z[i]) * t - cz];
    f({ p: (u, along = 0) => [x - C.nx[i] * u - C.nz[i] * along, z - C.nz[i] * u + C.nx[i] * along], ry: Math.atan2(C.nx[i], C.nz[i]), kind: C.kind[i], s, n: Math.round(s / step) });
  }
}

// ok(kind)인 물가 한 줄을 재는 자. s0~s1: 그 구간(m), at(s, o): 물가에서 바다 쪽으로 o(m) 나간 자리(섬 안 [x, z]), dir(s): 바다 쪽, top(s): 벼랑 끝 풀밭의 높이.
// 바다 쪽 방향은 앞뒤 3m로 고른다(모퉁이에서 바위 면이 겹치지 않게)
function shoreRun(id, ok) {
  const L = COASTS[landOf(id)];
  const [cx, cz] = CENTER[id];
  const len = L.length / L.n;
  const hits = [];
  walkShore(id, len, ok, ({ s }) => hits.push(s));
  if (!hits.length) return null;
  const [s0, s1] = [hits[0], hits.at(-1)];
  const wrap = (i) => ((i % L.n) + L.n) % L.n;
  const nor = [];
  const norAt = (i) => (nor[i] ??= (() => {
    let [x, z] = [0, 0];
    for (let k = -4; k <= 4; k++) (x += L.nx[wrap(i + k)]), (z += L.nz[wrap(i + k)]);
    const l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  })());
  const between = (s, f) => {
    const i = Math.floor(s / len);
    return f(wrap(i), wrap(i + 1), s / len - i);
  };
  const dir = (s) => between(s, (a, b, t) => [lerp(norAt(a)[0], norAt(b)[0], t), lerp(norAt(a)[1], norAt(b)[1], t)]);
  const at = (s, o) => between(s, (a, b, t) => {
    const [p, q] = [norAt(a), norAt(b)];
    return [lerp(L.x[a], L.x[b], t) - cx + lerp(p[0], q[0], t) * o, lerp(L.z[a], L.z[b], t) - cz + lerp(p[1], q[1], t) * o];
  });
  const kind = (s) => between(s, (a, b, t) => lerp(L.kind[a], L.kind[b], t));
  const tops = [];
  const topAt = (k) => (tops[k] ??= heightAt(id, ...at(s0 - 1 + k / 2, -CLIFF_LIP - 0.7)));
  const top = (s) => {
    const f = (clamp(s, s0 - 1, s1 + 1) - s0 + 1) * 2;
    const i = Math.floor(f);
    return lerp(topAt(i), topAt(i + 1), f - i);
  };
  return { s0, s1, at, dir, kind, top };
}

// ── 잔 면을 모으는 자루 ─────────────────────────────────────────────────
const hash = (a, b) => {
  let t = Math.imul(Math.floor(a) * 374761 + Math.floor(b) * 668265 + 97, 1274126177);
  t = Math.imul(t ^ (t >>> 15), 2246822519);
  return ((t ^ (t >>> 13)) >>> 0) / 4294967296;
};
const wave = (s, b) => {
  const i = Math.floor(s);
  const f = s - i;
  return hash(i, b) + (hash(i + 1, b) - hash(i, b)) * f * f * (3 - 2 * f);
};
const INK = new THREE.Color(); // 지금 칠할 빛깔
const newSoup = () => ({ pos: [], nor: [], col: [] });
// 조각 하나를 붓는다. V: [x, y, z, 밝기(없으면 1)], T: 세모마다 꼭짓점 번호 셋, tint(nx, ny, nz, y, 몇째 세모): 그 면의 빛깔을 INK에 담는다.
// 면의 방향에 이웃과 고른 둥근 방향을 round만큼 섞는다. 모는 살고 점토처럼 부드럽다. up: 잎과 꽃이 땅처럼 하늘빛을 받게 위로 눕힌 정도
function pour(soup, V, T, tint, round = 0.4, up = 0) {
  const N = new Float64Array(V.length * 3);
  const F = new Float64Array(T.length);
  for (let k = 0; k < T.length; k += 3) {
    const [a, b, c] = [V[T[k]], V[T[k + 1]], V[T[k + 2]]];
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-7) continue;
    for (let j = 0; j < 3; j++) {
      F[k + j] = n[j] / l;
      for (let v = 0; v < 3; v++) N[T[k + v] * 3 + j] += n[j];
    }
  }
  for (let k = 0; k < T.length; k += 3) {
    const [nx, ny, nz] = [F[k], F[k + 1], F[k + 2]];
    if (!nx && !ny && !nz) continue;
    tint(nx, ny, nz, (V[T[k]][1] + V[T[k + 1]][1] + V[T[k + 2]][1]) / 3, k / 3);
    for (let v = 0; v < 3; v++) {
      const i = T[k + v];
      const p = V[i];
      const l = round / (Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1);
      const [x, y, z] = [nx * (1 - round) + N[i * 3] * l, ny * (1 - round) + N[i * 3 + 1] * l + up, nz * (1 - round) + N[i * 3 + 2] * l];
      const q = Math.hypot(x, y, z) || 1;
      const ao = p[3] ?? 1;
      soup.pos.push(p[0], Math.min(p[1], p[4] ?? 99), p[2]); // p[4]: 이보다 높이 놓지 않는다(빛깔과 면은 원래 높이로 정한다)
      soup.nor.push(x / q, y / q, z / q);
      soup.col.push(INK.r * ao, INK.g * ao, INK.b * ao);
    }
  }
}
function soupGeo(soup) {
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', soup.pos], ['normal', soup.nor], ['color', soup.col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}
// 색을 칠하지 않은 도형 하나로(terrain.mjs가 paint로 칠한다)
const bare = ({ V, T }, round) => {
  const soup = newSoup();
  pour(soup, V, T, () => INK.set('#ffffff'), round);
  return soupGeo(soup);
};
// 기둥(물가를 따라) cols줄, 줄마다 아래에서 위로 rows점인 그물의 세모. 바다 쪽이 앞면이다
function grid(cols, rows, from = 0) {
  const T = [];
  for (let i = 0; i + 1 < cols; i++) for (let j = from; j + 1 < rows; j++) {
    const [a, b] = [i * rows + j, (i + 1) * rows + j];
    T.push(...((i + j) % 2 ? [a, b + 1, b, a, a + 1, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
  }
  return T;
}
const [M4, Q4, E3, P3, S3] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()];
function moved(V, [x, y, z], { rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
  M4.compose(P3.set(x, y, z), Q4.setFromEuler(E3.set(rx, ry, rz)), S3.setScalar(s));
  return V.map((v) => {
    P3.set(v[0], v[1], v[2]).applyMatrix4(M4);
    return [P3.x, P3.y, P3.z, v[3] ?? 1];
  });
}

const backOf = (nx, ny, nz) => 1 - sstep(0.02, 0.5, nx * SUN.x + ny * SUN.y + nz * SUN.z); // 해를 등진 정도(0~1)

// ── 바위와 풀 ─────────────────────────────────────────────────────────
// 바위 면의 빛깔(INK): 같은 덩이는 같은 돌빛에 면마다 ±6%. 해를 등진 면은 검지 않고 푸르게, 하늘을 보는 턱에는 이끼와 흙(추우면 눈)
function stone(look, tone, nx, ny, nz, y, dice, cover = look.cover) {
  const back = backOf(nx, ny, nz);
  const k = 0.94 + 0.12 * dice;
  const [r, g, b] = look.cool;
  INK.setRGB(tone.r * k * (1 + r * back), tone.g * k * (1 + g * back), tone.b * k * (1 + b * back));
  const moss = clamp((ny - 0.62 + (dice - 0.5) * 0.3) / 0.16) * cover * sstep(0.25, 0.55, y);
  if (moss > 0) INK.lerp(look.top[Math.floor(dice * 97) % look.top.length], 0.88 * moss);
}

// 바위를 붓는다. 물에 닿는 밑동은 젖어 짙다
const rock = (soup, V, T, tint, round) => pour(soup, V.map(([x, y, z, ao = 1, most]) => [x, y, z, ao * (1 - 0.36 * (1 - sstep(0.18, 0.6, y))), most]), T, tint, round);

const balls = [];
const ballOf = (detail) => (balls[detail] ??= (() => {
  const p = new THREE.IcosahedronGeometry(1, detail).attributes.position;
  const [V, T, seen] = [[], [], new Map()];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    const key = v.map((n) => Math.round(n * 1000)).join();
    if (!seen.has(key)) seen.set(key, V.push(v) - 1);
    T.push(seen.get(key));
  }
  return { V, T };
})());
// 모난 돌: 잔 공을 평면 여덟으로 깎는다(같은 평면은 같은 돌빛). flat: 납작한 정도. 물속이나 땅속(floor 아래)에 든 면은 만들지 않는다
function boulder(soup, look, [x, y, z], r, rand, { flat = 0.72, floor = -0.3, detail = r > 0.3 ? 1 : 0, cover = look.cover } = {}) {
  const cuts = Array.from({ length: 8 }, (_, i) => {
    const a = i * 2.39996 + rand() * 0.9;
    const up = i < 2 ? 0.78 + rand() * 0.2 : -0.15 + ((i - 2) / 6) * 0.75 + (rand() - 0.5) * 0.3;
    const f = Math.sqrt(1 - up * up);
    return [Math.cos(a) * f, up, Math.sin(a) * f, 0.62 + rand() * 0.26];
  });
  const [lx, lz, wide, turn] = [(rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, 1 + rand() * 0.4, rand() * TAU];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const ball = ballOf(detail);
  const V = ball.V.map(([a, b, d]) => {
    let k = 1;
    for (const [p, q, m, far] of cuts) {
      const along = a * p + b * q + d * m;
      if (along > 0.01) k = Math.min(k, far / along);
    }
    k *= r * 1.2 * (0.97 + rand() * 0.06);
    const [px, pz] = [(a * c * wide + d * s) * k, (d * c - a * s * wide) * k];
    return [x + px, y + b * k * flat + px * lx + pz * lz, z + pz];
  });
  const T = [];
  for (let k = 0; k < ball.T.length; k += 3) if (Math.max(V[ball.T[k]][1], V[ball.T[k + 1]][1], V[ball.T[k + 2]][1]) > floor) T.push(ball.T[k], ball.T[k + 1], ball.T[k + 2]);
  const base = Math.floor(rand() * look.tones.length);
  rock(soup, V, T, (nx, ny, nz, h) => {
    const [ux, uz] = [nx * c - nz * s, nz * c + nx * s];
    let plane = 0;
    for (let k = 1; k < 8; k++) if (ux * cuts[k][0] + ny * cuts[k][1] + uz * cuts[k][2] > ux * cuts[plane][0] + ny * cuts[plane][1] + uz * cuts[plane][2]) plane = k;
    stone(look, look.tones[(base + (plane % 2)) % look.tones.length], nx, ny, nz, h, rand(), cover);
  }, 0.58);
}

// 풀잎 한 줌. dir: 기우는 쪽(각, 없으면 사방), rise·drop: 솟았다가 늘어지는 정도, reach: 옆으로 뻗는 정도, both: 앞뒤 두 면(사방에서 보이는 풀)
function blades(soup, [x, y, z], n, { len, wide = 0.034, dir = null, fan = 1.9, rise, drop, reach, room = 0.1, both = false, tones: [root, tip] }, rand) {
  for (let i = 0; i < n; i++) {
    const a = dir === null ? rand() * TAU : dir + (rand() - 0.5) * fan;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    const l = len * (0.6 + rand() * 0.6);
    const w = wide * (0.8 + rand() * 0.5);
    const [bx, bz, k] = [x + (rand() - 0.5) * 2 * room, z + (rand() - 0.5) * 2 * room, 0.9 + rand() * 0.2];
    const on = (t, side) => {
      const half = side * w * (1 - 0.5 * t);
      return [bx + dx * reach * l * t + dz * half, y + l * (rise * t - drop * t * t), bz + dz * reach * l * t - dx * half, t];
    };
    const [L0, R0, L1, R1, end] = [on(0, -1), on(0, 1), on(0.5, -1), on(0.5, 1), on(1, 0)];
    const tris = [L0, L1, R0, L1, R1, R0, L1, end, R1];
    for (const p of both ? [...tris, ...tris.slice().reverse()] : tris) {
      soup.pos.push(p[0], p[1], p[2]);
      soup.nor.push(dx * 0.62, 0.6, dz * 0.62);
      INK.copy(root).lerp(tip, p[3]);
      soup.col.push(INK.r * k, INK.g * k, INK.b * k);
    }
  }
}
const seaward = (run, s) => Math.atan2(...run.dir(s));
const hang = (soup, p, dir, look, n, len, rand) => blades(soup, p, n, { len, dir, rise: 0.42, drop: 1.36, reach: 0.44, tones: look.grass }, rand);
const tuft = (soup, p, look, n, len, rand) => blades(soup, p, n, { len, wide: 0.026, rise: 1.5, drop: 0.62, reach: 0.5, room: 0.06, both: true, tones: look.grass }, rand);

// 벼랑 끝: 풀밭이 말려 내려와 흙이 드러난 턱과, 그 아래로 늘어진 풀
function turf(soup, run, look, rand) {
  const { s0, s1, at, top } = run;
  const n = Math.ceil((s1 - s0) / 0.6);
  const ends = endsOf(run);
  const edge = (s) => (0.12 + 0.42 * wave(s / 1.3, 5)) * ends(s) * lerp(1, 0.3, sstep(0.25, 0.7, Math.abs(top(s + 0.5) - top(s - 0.5)))); // 비탈에서는 좁다
  const V = [];
  for (let i = 0; i <= n; i++) {
    const s = lerp(s0, s1, i / n);
    const [h, e, d] = [top(s), edge(s), (0.14 + 0.24 * wave(s / 0.8, 9)) * lerp(0.3, 1, ends(s))];
    for (const [o, y, ao] of [[e - 0.5, -0.1 - d, 0.4], [e - 0.12, -0.08 - d, 0.6], [e, -0.06 - d * 0.45, 0.92], [e - 0.06, -0.035, 1], [e - 0.3, 0.025, 1], [-0.62, -0.06, 1]]) {
      const [x, z] = at(s, o);
      V.push([x, h + y, z, ao]);
    }
  }
  pour(soup, V, grid(n + 1, 6), (nx, ny, nz, y, f) => INK.copy(ny > 0.3 ? look.green : look.soil).multiplyScalar(0.93 + 0.14 * hash(f, 77)), 0.5);
  for (let s = s0 + 0.4; s < s1 - 0.3; s += 0.26 + rand() * 0.5) {
    const lush = wave(s / 2.7, 14);
    if (lush < 0.28) continue;
    const [x, z] = at(s, edge(s) - 0.07);
    hang(soup, [x, top(s) - 0.05, z], seaward(run, s), look, 3 + Math.floor(rand() * 4), 0.2 + 0.42 * lush * (0.5 + rand()), rand);
  }
}

// 밑동의 돌 무더기: 무너진 곳 앞에는 여러 개가 쌓이고, 나머지는 드문드문
function rubble(soup, run, K, look, { foot, falls }, rand) {
  const lay = (s, o, r, y) => {
    const [x, z] = run.at(s, o);
    boulder(soup, look, [x, y, z], r, rand, { flat: K.flat });
  };
  for (const f of falls) for (let i = 0; i < 8; i++) {
    const t = rand();
    lay(f.s + (rand() + rand() - 1) * (f.w + 0.6), foot(f.s) - 0.55 + t * 1.9, i < 3 ? 0.36 + rand() * 0.28 : 0.13 + rand() * 0.16, 0.42 - t * 0.44);
  }
  for (let s = run.s0 + 2; s < run.s1 - 1; s += 3.2 + rand() * 3.4) {
    const r = 0.34 + rand() * 0.36;
    const o = foot(s) + 0.25 + rand() * 0.9;
    lay(s, o, r, 0.02);
    lay(s + (rand() < 0.5 ? -1 : 1) * (r + 0.25), o + (rand() - 0.5) * 0.6, r * 0.5, 0.02);
  }
}

// ── 바위벽의 밑그림 ──────────────────────────────────────────────────────
// 물가를 따라 등성이로 나눈다. a~b: 등성이의 두 골
const spursOf = ({ s0, s1 }, gap, rand, more) => {
  const out = [];
  for (let a = s0; a < s1; ) {
    let b = a + gap * (0.6 + rand() * 0.9);
    if (s1 - b < gap * 0.6) b = s1;
    out.push({ a, b, push: rand() - 0.5, ...more() });
    a = b;
  }
  return out;
};
const lidOf = ({ top }) => (s) => top(s) - 0.14 - 0.24 * wave(s / 1.1, 6); // 바위는 풀밭 바로 아래까지
const endsOf = ({ s0, s1 }) => (s) => sstep(0, 2.6, Math.min(s - s0, s1 - s)); // 구간 끝에서는 흙 둑 속으로 묻힌다
// 바위 면이 물가에서 나온 거리: 위로 갈수록 들어가고, 땅의 흙 둑보다는 늘 앞에 있다
const standOut = (h, y, body) => Math.max(0.78 - 0.74 * h + body, lerp(0.9, 0.12, clamp(y / 1.25)));

// ── 바윗장이 겹겹인 바위벽 ───────────────────────────────────────────────
// 굵은 등성이와 골이 진 바탕(core)에 모난 바윗장이 빈틈없이 겹쳐 있다. 바윗장 하나는 평면 열세 장으로 깎은 볼록한 돌이다: 옆으로 돌아선 앞면, 그 둘레를 친 잔 면, 가파른 옆면, 턱이 되는 윗면.
// 다른 돌에 가려진 면은 버리고, 이웃보다 들어간 자리는 어둡게, 튀어나온 모서리는 조금 밝게 칠한다. 벽을 펼쳐 놓고 잰다: s 물가를 따라, y 높이, o 바다 쪽으로 나온 거리
function cragWall(soup, run, K, look, rand) {
  const { s0, s1, at, top } = run;
  const [lid, ends] = [lidOf(run), endsOf(run)];
  const some = (a, b) => a + rand() * (b - a);
  const spurs = spursOf(run, K.spur[0], rand, () => ({ peak: some(0.28, 0.72), lean: some(-0.25, 0.25), steps: [[some(0.18, 0.46), some(0.25, 0.8)], [some(0.56, 0.82), some(0.1, 0.5)]] }));
  const spurAt = (s) => spurs.find((q) => s < q.b) ?? spurs.at(-1);
  const core = (s, y) => {
    const q = spurAt(s);
    const h = clamp(y / top(s));
    const t = (s - q.a) / (q.b - q.a);
    const p = q.peak + q.lean * (h - 0.5); // 마루는 위로 가며 옆으로 기운다
    const ridge = clamp(t < p ? t / p : (1 - t) / (1 - p));
    const step = q.steps.reduce((d, [up, deep]) => d + deep * (0.3 + 0.7 * ridge) * (1 - sstep(up - 0.03, up + 0.03, h)), 0);
    return standOut(h, y, (K.spur[1] * (ridge - 0.35) + 0.8 * wave(s / 5.2, 1) + 0.4 * q.push) * (1 - 0.42 * h) + step);
  };
  const plates = [];
  const bins = []; // 물가 1m마다 걸쳐 있는 바윗장
  for (let s = s0 + 0.5; s < s1 - 0.5; s += some(...K.apart)) for (let y = some(-0.7, 0.3); y < lid(s) - 0.1; ) {
    const size = rand() < 0.4 ? 0.55 : 1;
    const [w, h] = K.plate.map(([a, b]) => (size * some(a, b)) / 2);
    const turn = 0.6 * spurAt(s).lean + some(-K.lean, K.lean);
    const [ts, ty] = [(rand() < 0.5 ? -1 : 1) * some(...K.yaw), some(-0.34, -0.06)];
    const o = core(s, y) + some(...K.jut);
    const P = [[ts, ty, 0]]; // 평면 [s 기울기, y 기울기, 가운데보다 나온 정도]. 첫째가 앞면, 그다음 넷이 옆면
    const cut = (a, k, slope) => P.push([ts - Math.cos(a + turn) * slope, ty - Math.sin(a + turn) * slope, Math.hypot(w * Math.cos(a), h * Math.sin(a)) * k * slope]);
    for (let i = 0; i < 4; i++) cut((i * Math.PI) / 2 + some(-0.35, 0.35), some(0.85, 1.1), some(1.4, 3));
    for (let i = 0; i < 7; i++) cut(((i + rand()) / 7) * TAU, some(0.2, 0.62), some(0.16, 0.6));
    P.push([(lid(s + 0.3) - lid(s - 0.3)) * 8.3, -5, (lid(s) - y) * 5 - o]); // 풀밭 바로 아래에서 끝난다
    const q = { s, y, o, P, r: Math.hypot(w, h) * 1.1 + 0.8 };
    plates.push(q);
    for (let b = Math.max(0, Math.floor(s - q.r - s0)); b <= s + q.r - s0; b++) (bins[b] ??= []).push(q);
    y += h * some(1.1, 1.9);
  }
  // 그 자리에서 가장 앞에 나온 면(but은 빼고)
  const memo = new Map();
  const out = (s, y, but) => {
    const key = Math.round(s * 8) * 128 + Math.round(y * 8);
    let far = memo.get(key);
    if (far === undefined) memo.set(key, (far = core(s, y)));
    for (const q of bins[Math.max(0, Math.floor(s - s0))] ?? []) {
      if (q === but) continue;
      let o = 1e9;
      for (const p of q.P) if ((o = Math.min(o, q.o + p[0] * (s - q.s) + p[1] * (y - q.y) + p[2])) <= far) break;
      if (o > far) far = o;
    }
    return far;
  };
  const place = (s, y, o) => {
    let d = 0;
    for (let k = 0; k < 5; k++) d += 0.24 * clamp(out(s + Math.cos(k * 1.257 + 0.3) * 0.35, y + Math.sin(k * 1.257 + 0.3) * 0.35) - o, -0.2, 0.6); // 바로 곁
    for (let k = 0; k < 3; k++) d += 0.14 * clamp(out(s + Math.cos(k * 2.094) * 1.1, y + Math.sin(k * 2.094) * 1.1) - o, 0, 1.2); // 골짜기
    const [x, z] = at(s, o * lerp(0.3, 1, ends(s)));
    return [x, y, z, clamp(1 - d, 0.4, 1.08), o < 0 ? lid(s) + o * 0.5 : 99]; // 땅속으로 들어간 뒤쪽은 낮춘다: 풀밭이 안쪽으로 내려가서 돌 모서리가 뚫고 나온다
  };
  const base = new THREE.Color();
  const greens = [];
  const lay = (V, T, id, face, s) => rock(soup, V, T, (nx, ny, nz, y, f) => {
    const three = [0, 1, 2].map((k) => V[T[f * 3 + k]]);
    const [x, z, ao] = [0, 2, 3].map((k) => (three[0][k] + three[1][k] + three[2][k]) / 3);
    const soil = Math.max(clamp((0.86 - ao) / 0.4), 0.6 * sstep(0.6, 0.8, wave((y + 0.5 * wave((x + z) / 4, 56)) / 0.5, 55))); // 골에 낀 흙과 누런 띠
    base.copy(look.tones[Math.floor(hash(id(f), 9) * look.tones.length)]).lerp(look.clay, K.earth * soil);
    stone(look, base, nx, ny, nz, y, hash(id(f) * 13 + face(f), 5), look.cover === 1 || hash(id(f), 12) < look.cover ? 1 : 0.15);
    if (s && ny > 0.72 && ao > 0.78 && y > 0.7 && y < top(s) - 0.4 && rand() < 0.15) greens.push([[x, y, z], s]);
  });
  // 바탕
  const [cols, R] = [Math.ceil((s1 - s0) / 0.5), 14];
  const [V, hid] = [[], []];
  for (let i = 0; i <= cols; i++) for (let j = 0; j < R; j++) {
    const s = lerp(s0, s1, i / cols);
    const y = j < R - 1 ? lerp(-0.5, lid(s), j / (R - 2)) : lid(s) + 0.03;
    const o = core(s, y) - (j < R - 1 ? 0 : 0.9);
    hid.push(j < R - 2 && out(s, y) - o > 0.15);
    V.push(place(s, y, o));
  }
  const T = [];
  const all = grid(cols + 1, R);
  for (let k = 0; k < all.length; k += 3) if (!(hid[all[k]] && hid[all[k + 1]] && hid[all[k + 2]])) T.push(all[k], all[k + 1], all[k + 2]);
  lay(V, T, (f) => 900 + Math.floor(T[f * 3] / R / 4) * 5 + Math.floor((T[f * 3] % R) / 4), (f) => f);
  // 바윗장
  plates.forEach((q, id) => {
    const [V, T, part, seen] = [[], [], [], new Map()];
    const put = (p) => {
      const key = p.map((v) => Math.round(v * 500)).join();
      if (!seen.has(key)) seen.set(key, V.push(place(...p)) - 1);
      return seen.get(key);
    };
    const [a0, b0] = q.P[0];
    q.P.forEach(([a, b, d], k) => {
      // 옆면은 앞쪽과 속으로 나눈다(속은 어둡다)
      for (const [lo, hi] of k > 0 && k < 5 ? [[-1, 0.35], [0.35, 1.1]] : [[-1, 1.1]]) {
        let poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: x * q.r, y: y * q.r }));
        q.P.forEach((p, m) => m !== k && (poly = clip(poly, a - p[0], b - p[1], p[2] - d)));
        poly = clip(poly, a0 - a, b0 - b, hi + d);
        if (lo > 0) poly = clip(poly, a - a0, b - b0, -lo - d);
        const pts = poly.map((p) => [q.s + p.x, q.y + p.y, q.o + a * p.x + b * p.y + d]);
        if (pts.length < 3 || pts.every((p) => p[1] < -0.4)) continue;
        const bare = ([s, y, o]) => o > out(s, y, q) - 0.02;
        if (!bare([0, 1, 2].map((i) => pts.reduce((t, p) => t + p[i], 0) / pts.length)) && !pts.some(bare)) continue;
        const ids = pts.map(put);
        for (let i = 1; i + 1 < ids.length; i++) T.push(ids[0], ids[i + 1], ids[i]), part.push(k);
      }
    });
    if (T.length) lay(V, T, () => id, (f) => part[f], q.s);
  });
  for (const [p, s] of greens) {
    hang(soup, p, seaward(run, s), look, 5 + Math.floor(rand() * 4), some(0.26, 0.5), rand);
    if (rand() < 0.5) tuft(soup, p, look, 6, 0.3, rand);
  }
  const falls = spurs.slice(1).filter(() => rand() < 0.55).map((q) => ({ s: q.a, w: 0.8 })); // 골짜기 아래에 돌이 쌓인다
  return { falls, foot: (s) => out(s, 0.1) * lerp(0.3, 1, ends(s)) };
}

// ── 켜와 금으로 나뉜 절벽 ─────────────────────────────────────────────
// 켜(beds)마다 두께와 튀어나온 정도가 다르고, 켜 안에는 가는 층이 있다. 켜는 군데군데 세로 금에서 갈라지고, 무너져 들어간 곳도 있다.
// 돌덩이 하나는 앞면을 잔 면으로 나누고 모서리를 닳게 깎은 것이다. 금과 켜 사이 속은 어둡다
function ledgeWall(soup, run, K, look, rand) {
  const { s0, s1, at, top } = run;
  const [lid, ends] = [lidOf(run), endsOf(run)];
  const n = look.tones.length;
  const spurs = spursOf(run, K.spur[0], rand, () => ({ up: (rand() - 0.5) * 2 * K.shift, tilt: (rand() - 0.5) * 2 * K.tilt }));
  const beds = [];
  for (let y = -0.7 - K.shift; y < 8.6; ) {
    const h = lerp(K.beds[0], K.beds[1], rand() ** 1.4);
    const gap = K.soft * (0.6 + rand() * 0.8);
    beds.push({ y0: y, y1: y + h, gap, jut: rand(), tone: Math.floor(rand() * n) });
    y += h + gap;
  }
  const falls = [];
  for (let s = s0 + 4 + rand() * 4; s < s1 - 3; s += 8 + rand() * 7) falls.push({ s, w: 1.2 + rand() * 1.2, h: 1.5 + rand() * 2.4 });
  const fallen = (s, y) => falls.some((f) => y < f.h && Math.abs(s - f.s) < f.w * (1.2 - (0.6 * Math.max(0, y)) / f.h));
  const line = (y, l, s, q) => y + q.up + (s - (q.a + q.b) / 2) * q.tilt + K.wob * (wave(s / 1.9, 300 + l) - 0.5);
  const face = (s, y, q) => {
    const h = clamp(y / top(s));
    const ridge = 1 - Math.abs((2 * (s - q.a)) / (q.b - q.a) - 1) ** 1.6;
    const e = ends(s);
    return standOut(h, y, (1.15 * wave(s / 4.6, 1) + 0.4 * wave(s / 1.6, 2) + K.spur[1] * (ridge - 0.4) + 0.5 * q.push) * (1 - 0.42 * h) * e) * lerp(0.3, 1, e);
  };
  const made = [];
  const block = (bed, l, q, [sa, wa], [sb, wb]) => {
    const sm = (sa + sb) / 2;
    const lo = line(bed.y0, l, sm, q);
    const hi = Math.min(lid(sm), line(bed.y1, l + 1, sm, q));
    if (hi < -0.1 || hi - lo < 0.09) return;
    const dice = rand();
    const jut = (fallen(sm, (lo + hi) / 2) ? -0.75 : lerp(...K.jut, 0.63 * bed.jut + 0.37 * dice)) * ends(sm);
    const lean = (rand() - 0.5) * 0.16;
    const edge = Math.min(K.edge * (0.7 + rand() * 0.7), (hi - lo) * 0.36);
    // 금: 넓게 벌어진 것(w = 1)과 실금
    const [ea, eb] = [wa, wb].map((w) => Math.min((w ? K.edge : 0.035) * (0.7 + rand() * 0.7), (sb - sa) * 0.22));
    const mids = Math.max(1, Math.round((sb - sa) / K.cell));
    const cols = [sa + 0.008, sa + ea, ...Array.from({ length: mids - 1 }, (_, i) => lerp(sa + ea, sb - eb, (i + 1 + (rand() - 0.5) * 0.4) / mids)), sb - eb, sb - 0.008];
    const fronts = Math.max(1, Math.round((hi - lo - edge) / 0.44));
    const V = [];
    cols.forEach((s, i) => {
      const end = i === 0 || i === cols.length - 1;
      const under = line(bed.y0, l, s, q);
      const y1 = Math.max(-0.44, Math.min(lid(s), line(bed.y1, l + 1, s, q)));
      const y0 = Math.min(y1 - 0.06, Math.max(-0.5, under));
      const back = face(s, (y0 + y1) / 2, q);
      const deep = back - 1.2;
      const front = under > lid(s) - 0.1 ? deep + 0.1 : back + jut + lean * ((2 * (s - sa)) / (sb - sa) - 1) + 0.24 * (wave(s / 1.2, 700 + l) - 0.5);
      const put = (o, y, ao) => {
        const [x, z] = at(s, end ? Math.min(deep + 0.12, front - 0.15) : o);
        V.push([x, y, z, end ? ao * 0.5 : ao]);
      };
      const foot = y0 + Math.min(0.07, (y1 - y0) * 0.25);
      put(deep, y0 + 0.03, 0.35);
      put(front - 0.06, y0 + 0.015, 0.7);
      for (let f = 0; f <= fronts; f++) put(front + 0.1 * (hash(l * 9 + f, 3) - 0.5) * (fronts > 1 ? 1 : 0) + K.rough * (rand() * 2 - 1), lerp(foot, y1 - edge, f / fronts), f ? 1 : 0.88);
      put(front - edge * 1.15, y1 - 0.012, 1.04);
      put(deep, y1 + 0.04, 0.42);
    });
    const tone = look.tones[(bed.tone + (dice < 0.2 ? 1 : 0)) % n];
    const cover = look.cover === 1 || wave(sm / 2.6, 40 + l) < look.cover ? 1 : 0.12;
    const from = hi < 2.2 ? 1 : 0;
    const rows = fronts + 5;
    rock(soup, V, grid(cols.length, rows, from), (nx, ny, nz, y, f) => {
      stone(look, tone, nx, ny, nz, y, rand(), cover);
      INK.multiplyScalar(0.92 + 0.15 * hash(l * 9 + from + (Math.floor(f / 2) % (rows - 1 - from)), 4)); // 켜 안의 가는 층
    });
    made.push({ sa, sb, l, y: hi, o: face(sm, hi, q) + jut });
  };
  beds.forEach((bed, l) => {
    for (const q of spurs) {
      const cuts = [[q.a, 1]];
      for (let s = q.a; ; cuts.push([s, rand() < 0.35 ? 1 : 0])) {
        s += lerp(K.long[0], K.long[1], rand() ** 1.3) * (0.6 + 0.75 * (bed.y1 - bed.y0));
        if (q.b - s < 0.7) break;
      }
      cuts.push([q.b, 1]);
      for (let c = 0; c + 1 < cuts.length; c++) block(bed, l, q, cuts[c], cuts[c + 1]);
      // 켜 사이의 무른 층: 안으로 파여 그늘진 띠
      const m = Math.ceil((q.b - q.a) / 1.5);
      const V = [];
      for (let i = 0; i <= m; i++) {
        const s = lerp(q.a, q.b, i / m);
        for (const k of [-0.04, bed.gap + 0.04]) {
          const y = clamp(line(bed.y1, l + 1, s, q) + k, -0.5, lid(s));
          const [x, z] = at(s, face(s, y, q) - (fallen(s, y) ? 0.95 : 0.2 + 0.16 * wave(s / 0.9, 500 + l)));
          V.push([x, y, z, 0.8]);
        }
      }
      if (V.some((v) => v[1] > 0) && V[1][1] - V[0][1] > 0.02) rock(soup, V, grid(m + 1, 2), (nx, ny, nz, y) => stone(look, look.clay, nx, ny, nz, y, rand(), 0));
    }
  });
  // 턱에 난 풀: 바로 위 켜보다 많이 튀어나온 돌 위에
  for (const m of made) for (let s = m.sa + rand() * 1.2; s < m.sb; s += 1 + rand() * 1.6) {
    const up = made.find((o) => o.l === m.l + 1 && o.sa <= s && o.sb >= s);
    if (!up || m.o - up.o < 0.18 || m.y < 0.8 || m.y > top(s) - 0.4 || rand() > 0.5) continue;
    const [x, z] = at(s, m.o - 0.12);
    hang(soup, [x, m.y - 0.01, z], seaward(run, s), look, 4 + Math.floor(rand() * 4), 0.22 + rand() * 0.24, rand);
    if (rand() < 0.4) tuft(soup, [x, m.y - 0.02, z], look, 5, 0.26, rand);
  }
  const spurAt = (s) => spurs.find((q) => s <= q.b) ?? spurs.at(-1);
  return { falls, foot: (s) => face(s, 0.2, spurAt(s)) + 0.1 };
}

// ── 돌기둥 ───────────────────────────────────────────────────────────
// 볼록한 모양 poly에서 nx·x + ny·y > d인 쪽을 잘라 낸다. to: 그 점에서 다음 점까지의 변이 맞닿은 기둥
function clip(poly, nx, ny, d, to) {
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const [da, db] = [nx * a.x + ny * a.y - d, nx * b.x + ny * b.y - d];
    if (da <= 0) out.push(a);
    if (da <= 0 !== db <= 0) out.push({ x: lerp(a.x, b.x, da / (da - db)), y: lerp(a.y, b.y, da / (da - db)), to: da <= 0 ? to : a.to });
  });
  return out;
}
// 기둥 하나. place(x, y, h) → [x, y, z]. 옆면에 가로로 끊긴 마디가 있고 토막마다 조금 어긋나며, 윗면은 기울거나 이가 나갔다. 맞닿은 기둥에 가려지는 옆면은 만들지 않는다
function pillar(soup, look, poly, y0, y1, place, rand, { moss = 0.1, cap = false, bank = false } = {}) {
  const n = poly.length;
  const [V, T, part, off, rings] = [[], [], [], [], []];
  const edge = 0.035 + rand() * 0.035;
  const lean = [(rand() - 0.5) * 0.26, (rand() - 0.5) * 0.26];
  const dips = poly.map((p) => p.x * lean[0] + p.y * lean[1]);
  if (rand() < 0.42) {
    const c = Math.floor(rand() * n);
    const d = 0.06 + rand() * 0.15;
    dips[c] += d;
    if (rand() < 0.5) dips[(c + 1) % n] += d * 0.7;
  }
  const ring = (y, inset, k, ao, dip) => {
    const [ox, oy] = (off[k] ??= [(rand() - 0.5) * 0.04, (rand() - 0.5) * 0.04]);
    rings.push({ from: V.length, y, k });
    poly.forEach((p, i) => {
      const q = 1 - inset / Math.max(0.1, Math.hypot(p.x, p.y));
      V.push([...place(p.x * q + ox, p.y * q + oy, y - (dip ? dips[i] : 0)), ao]);
    });
  };
  const gap = 1.05 + rand() * 0.9;
  let k = 0;
  ring(y0, 0, k, 0.8);
  for (let y = y0 < 0 ? 0.3 + rand() * 0.25 : y0 + gap * (0.4 + rand() * 0.8); y < y1 - 0.28; y += gap * (0.75 + rand() * 0.5)) {
    ring(y - 0.03, 0, k, 1);
    ring(y, 0.036, k, 0.5);
    ring(y + 0.03, 0, ++k, 1);
  }
  ring(y1 - edge, 0, k, 1, true);
  ring(y1, edge, k, 1.06, true);
  const hide = poly.map((p, i) => {
    const q = poly[(i + 1) % n];
    return p.to ? p.to.y - 0.06 : bank && q.x - p.x > 0.5 * Math.hypot(q.x - p.x, q.y - p.y) ? 99 : -9; // 이웃보다 낮은 데, 둑에 붙은 쪽은 안 보인다
  });
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) {
    if (rings[r + 1].y <= hide[i]) continue;
    const j = (i + 1) % n;
    const [a, b] = [rings[r].from, rings[r + 1].from];
    T.push(a + i, a + j, b + j, a + i, b + j, b + i);
    part.push(rings[r].k, rings[r].k);
  }
  const last = rings.at(-1).from;
  const mid = V.push([...place(off[k][0], off[k][1], y1 + 0.015 - dips.reduce((p, q) => p + q, 0) / n), 1.04]) - 1;
  for (let i = 0; i < n; i++) T.push(mid, last + i, last + ((i + 1) % n)), part.push(k);
  if (cap) {
    const low = V.push([...place(0, 0, y0), 0.9]) - 1;
    for (let i = 0; i < n; i++) T.push(low, (i + 1) % n, i), part.push(0);
  }
  const tone = pick(look.tones, rand);
  const drums = Array.from({ length: k + 1 }, () => 0.92 + rand() * 0.16);
  rock(soup, V, T, (nx, ny, nz, y, f) => {
    stone(look, tone, nx, ny, nz, y, rand(), moss);
    INK.multiplyScalar(drums[part[f]]);
  }, 0.3);
}
function columnWall(soup, run, look, rand) {
  const { s0, s1, at, top } = run;
  const reach = (s) => (1.9 + 0.95 * wave(s / 2.8, 62)) * lerp(0.35, 1, sstep(0, 3, Math.min(s - s0, s1 - s)));
  // 기둥 사이로 풀밭 둑이 비치지 않게 뒤를 어두운 바위로 막는다
  const m = Math.ceil((s1 - s0) / 0.7);
  const V = [];
  for (let i = 0; i <= m; i++) for (const t of [0, 0.3, 1]) {
    const s = lerp(s0, s1, i / m);
    const y = lerp(-0.5, top(s) - 0.12, t);
    const [x, z] = at(s, lerp(0.95, 0.36, clamp(y / 1.3)) * lerp(0.35, 1, endsOf(run)(s)));
    V.push([x, y, z, t === 1 ? 0.9 : 0.6]);
  }
  const behind = look.clay.clone().lerp(look.soil, 0.5);
  rock(soup, V, grid(m + 1, 3), (nx, ny, nz, y) => stone(look, behind, nx, ny, nz, y, rand(), 0));
  // 자리: 굵기가 저마다 다른 동그라미를 겹치지 않게 뿌리고, 이웃과 맞닿은 데까지 넓혀 벌집처럼 맞물린다
  const P = [];
  const cells = new Map();
  const key = (s, o) => Math.floor(s) * 100 + Math.floor(o + 5);
  const near = (s, o, k) => {
    const list = [];
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) list.push(...(cells.get(key(s + i, o + j)) ?? []));
    return list;
  };
  for (let t = 0; t < (s1 - s0) * 150; t++) {
    const [s, o] = [lerp(s0, s1, rand()), lerp(-0.1, 2.9, rand())];
    if (o > reach(s)) continue;
    const r = 0.21 + 0.24 * wave(s / 2.6 + o * 0.5, 61) + 0.06 * rand();
    if (near(s, o, 1).some((p) => Math.hypot(p.s - s, p.o - o) < p.r + r)) continue;
    const p = { s, o, r };
    P.push(p);
    cells.set(key(s, o), [...(cells.get(key(s, o)) ?? []), p]);
  }
  // 무리: 네댓 개씩 비슷한 높이로 모여 층층이 내려간다
  const groups = [];
  for (let s = s0 - 1; s < s1 + 1; s += 1.5 + rand() * 0.9) for (let o = 0.1 + rand() * 0.3; o < 3.1; o += 0.75 + rand() * 0.45) groups.push({ s: s + (rand() - 0.5) * 0.9, o, up: rand(), moss: rand() < look.cover ? 1 : 0.1 });
  for (const p of P) {
    let best = 1e9;
    for (const g of groups) {
      const d = (g.s - p.s) ** 2 + ((g.o - p.o) * 1.5) ** 2;
      if (d < best) [best, p.g] = [d, g];
    }
    const h = top(p.s);
    let y = h * clamp(1.03 - p.g.o * 0.43 + (p.g.up - 0.5) * 0.32, 0.03, 1) + (rand() - 0.5) * 0.16 - (rand() < 0.1 ? 0.25 + rand() * 0.5 : 0);
    if (p.o < 0.55) y = h - 0.02;
    else if (p.o < 1) y = Math.max(y, h * 0.76);
    p.y = Math.max(0.08 + rand() * 0.16, Math.min(y, h - 0.1 - rand() * 0.12));
  }
  for (const p of P) {
    let poly = Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i / 8) * TAU + 0.3) * 0.7, y: Math.sin((i / 8) * TAU + 0.3) * 0.7, to: null }));
    for (const q of near(p.s, p.o, 2)) {
      const [dx, dy] = [q.s - p.s, q.o - p.o];
      const l2 = dx * dx + dy * dy;
      if (q !== p && l2 < 2.1) poly = clip(poly, dx, dy, (l2 + p.r * p.r - q.r * q.r) / 2, q);
    }
    poly = poly.filter((v, i) => Math.hypot(poly[(i + 1) % poly.length].x - v.x, poly[(i + 1) % poly.length].y - v.y) > 0.08);
    if (poly.length < 3) continue;
    const slim = poly.map((v) => ({ ...v, x: v.x * 0.955, y: v.y * 0.955 })); // 기둥 사이의 가는 틈
    const low = Math.min(...slim.map((v) => (v.to ? v.to.y - 0.12 : -0.5)));
    pillar(soup, look, slim, Math.max(-0.5, Math.min(low, p.y - 0.15)), p.y, (x, y, h) => {
      const [a, b] = at(p.s + x, p.o + y);
      return [a, h, b];
    }, rand, { moss: p.y > 0.7 ? p.g.moss : 0, bank: p.o < 0.8 });
    if (p.g.moss === 1 && p.y > 0.9 && p.y < top(p.s) - 0.3 && rand() < 0.24) {
      const [x, z] = at(p.s, p.o);
      tuft(soup, [x, p.y - 0.02, z], look, 6, 0.28, rand);
      hang(soup, [x, p.y, z], seaward(run, p.s), look, 3, 0.34, rand);
    }
  }
  // 앞쪽 물속의 부러진 토막과 물 위로 조금 나온 그루터기
  const falls = [];
  for (let s = s0 + 5; s < s1 - 3; s += 9 + rand() * 7) for (let i = 0; i < 3; i++) {
    const n = 5 + Math.floor(rand() * 3);
    const r = 0.26 + rand() * 0.18;
    const poly = Array.from({ length: n }, (_, k) => ({ x: Math.cos((k / n) * TAU) * r * (0.88 + rand() * 0.24), y: Math.sin((k / n) * TAU) * r * (0.88 + rand() * 0.24), to: null }));
    const [x, z] = at(s + (rand() - 0.5) * 3, reach(s) + 0.5 + rand() * 1.7);
    if (i === 2) {
      pillar(soup, look, poly, -0.5, 0.1 + rand() * 0.3, (a, b, h) => [x + a, h, z - b], rand, { moss: 0 });
      continue;
    }
    const long = 0.6 + rand() * 0.8;
    E3.set(1.05 + rand() * 0.4, rand() * TAU, 0, 'YXZ');
    const turn = new THREE.Quaternion().setFromEuler(E3);
    pillar(soup, look, poly, 0.001, long, (a, b, h) => {
      P3.set(a, h - long / 2, -b).applyQuaternion(turn);
      return [x + P3.x, P3.y + 0.02, z + P3.z];
    }, rand, { moss: 0, cap: true });
  }
  E3.order = 'XYZ';
  return { falls, foot: reach };
}

export function cliffParts(id, climate) {
  const run = shoreRun(id, (k) => k > 0.28);
  if (!run) return [];
  const soup = newSoup();
  const rand = rngOf(id.charCodeAt(0) * 31 + 7);
  const K = CLIFF[id];
  const look = lookOf(id, climate);
  const wall = id === 'D' ? columnWall(soup, run, look, rand) : (K.beds ? ledgeWall : cragWall)(soup, run, K, look, rand);
  turf(soup, run, look, rand);
  rubble(soup, run, K, look, wall, rand);
  return [soupGeo(soup)];
}

// ── 모래사장 ─────────────────────────────────────────────────────────
// 부채 조개: 꼭지에서 골이 지며 퍼지고 가운데가 볼록하다
function shell(r) {
  const V = [[0, 0.16 * r, -0.72 * r, 0.85]];
  const T = [];
  const N = 8;
  [[0.55, 0.44, 0.96], [1, 0.02, 1.04]].forEach(([t, h, ao], k) => {
    for (let i = 0; i <= N; i++) {
      const a = lerp(-1.12, 1.12, i / N);
      const rib = i % 2;
      const l = 1.5 * r * t * (k && !rib ? 0.91 : 1) * (1 - 0.1 * Math.abs(a));
      V.push([Math.sin(a) * l, r * h * (rib ? 1 : 0.8) * (1 - 0.35 * a * a), -0.72 * r + Math.cos(a) * l, rib ? ao : ao * 0.8]);
      if (i === N) continue;
      const [p, q] = [1 + (k - 1) * (N + 1) + i, 1 + k * (N + 1) + i];
      T.push(...(k ? [p, q, q + 1, p, q + 1, p + 1] : [0, q, q + 1]));
    }
  });
  return { V, T };
}
export const shellGeo = (r) => bare(shell(r), 0.35);
// 불가사리: 끝이 둥근 팔 다섯이 조금씩 다르게 휘고 등줄기가 도톰하다
function star(R) {
  const V = [[0, 0.2 * R, 0, 1]];
  const T = [];
  const on = (a, r, h, ao = 1) => V.push([Math.sin(a) * r * R, h * R, Math.cos(a) * r * R, ao]) - 1;
  const pits = Array.from({ length: 5 }, (_, k) => on(((k + 0.5) / 5) * TAU, 0.34, 0.015, 0.85));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const b = a + [0.12, -0.08, 0.1, -0.02, -0.12][k];
    const [l, r] = [pits[(k + 4) % 5], pits[k]];
    const [m1, l1, r1] = [on(a, 0.55, 0.16, 1.08), on(a - 0.33, 0.58, 0.01, 0.86), on(a + 0.33, 0.58, 0.01, 0.86)];
    const [m2, l2, r2, tip] = [on(b, 0.86, 0.1, 1.08), on(b - 0.15, 0.88, 0.01, 0.9), on(b + 0.15, 0.88, 0.01, 0.9), on(b, 1, 0.012, 0.95)];
    T.push(0, l, m1, 0, m1, r, l, l1, m1, m1, r1, r, l1, l2, m2, l1, m2, m1, m1, m2, r2, m1, r2, r1, l2, tip, m2, m2, tip, r2);
  }
  return { V, T };
}
export const starGeo = (R) => bare(star(R), 0.5);
export const SHELLS = ['#FFF3E6', '#F9D9CE', '#F3C4BE', '#FBE7C8'];
const FINDS = {
  shell: [...SHELLS, '#E3B9C6', '#E6B189', '#C9A68A', '#FFFFFF'],
  star: ['#F2916B', '#EE7F8E', '#E56B45', '#D58AB2', '#E9B25A'],
  conch: ['#E9C9A2', '#D6A27A', '#F2DCC0', '#C78E6C'],
  pebble: ['#A48E6E', '#958062', '#B09A7B', '#8E8474', '#A7ABAF'],
  kelp: ['#6B7A3C', '#7D8A46', '#86673F', '#787038'],
  wood: ['#C4B199', '#B5A088', '#CFBEA6'],
};
// 소라: 꼭대기에서 어귀까지 두 바퀴 감긴 껍데기
function conch(r) {
  const V = [];
  const N = 15;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = -t * 2.1 * TAU;
    const g = 0.14 + 0.86 * t ** 1.2;
    for (let j = 0; j < 4; j++) {
      const b = lerp(-1.5, 1.35, j / 3);
      const o = r * g * (0.42 + 0.5 * Math.cos(b));
      V.push([Math.sin(a) * o, r * (1.5 * (1 - t) ** 1.1 + 0.5 * g * Math.sin(b) - 0.7), Math.cos(a) * o, j % 3 ? 1 : 0.72]);
    }
  }
  return { V, T: grid(N + 1, 4) };
}
// 해당화: 잎이 겹겹인 낮은 덤불에 분홍 꽃 몇 송이. 잎과 꽃잎은 저마다 바깥을 본다
const ROSE = colors(['#5E9A4C', '#4C8542', '#7FB35C', '#3A6E3A']);
const PETAL = colors(['#F07FA8', '#F595B8', '#F6C445']);
function rose(soup, [x, y, z], r, blooms, rand) {
  const V = [[x, y + 0.62 * r, z, 0.9]];
  const T = [];
  for (const [d, h, ao] of [[0.6, 0.46, 0.8], [0.92, -0.02, 0.6]]) for (let i = 0; i < 7; i++) V.push([x + Math.sin((i / 7) * TAU) * r * d, y + h * r, z + Math.cos((i / 7) * TAU) * r * d, ao]);
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7;
    T.push(0, 1 + i, 1 + j, 1 + i, 8 + i, 8 + j, 1 + i, 8 + j, 1 + j);
  }
  pour(soup, V, T, () => INK.copy(ROSE[1]), 0.8, 0.5);
  // 덤불 겉의 한 자리: 자리 p, 바깥 n, 그 면 위의 두 방향 e1·e2
  const skin = (up, a, k) => {
    const f = Math.sqrt(1 - up * up);
    const n = new THREE.Vector3(Math.sin(a) * f, up, Math.cos(a) * f);
    const p = new THREE.Vector3(x + n.x * r * k, y + n.y * r * 0.8 * k + 0.02, z + n.z * r * k);
    const e1 = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
    return { p, n, e1, e2: new THREE.Vector3().crossVectors(n, e1) };
  };
  const spot = ({ p, n, e1, e2 }, a, d, h = 0, ao = 1) => [p.x + (e1.x * Math.cos(a) + e2.x * Math.sin(a)) * d + n.x * h, p.y + (e1.y * Math.cos(a) + e2.y * Math.sin(a)) * d + n.y * h, p.z + (e1.z * Math.cos(a) + e2.z * Math.sin(a)) * d + n.z * h, ao];
  for (let i = 0; i < 36; i++) {
    const q = skin(0.98 - (i / 36) * 0.92, i * 2.39996 + rand() * 0.6, 0.94 + rand() * 0.16);
    const [l, a] = [r * (0.17 + rand() * 0.08), rand() * TAU];
    const tone = ROSE[Math.floor(rand() * 3)];
    pour(soup, [spot(q, a, l * 1.15, 0.015, 1.1), spot(q, a + 1.5, l * 0.66, 0.02), spot(q, a + Math.PI, l, -0.01, 0.8), spot(q, a - 1.5, l * 0.66, 0.02)], [0, 1, 2, 0, 2, 3], () => INK.copy(tone).multiplyScalar(1.06 + rand() * 0.24), 0.2, 0.55);
  }
  for (let i = 0; i < blooms; i++) {
    const q = skin(0.42 + rand() * 0.5, (i / blooms) * TAU + rand() * 0.8, 1.12);
    const size = 0.115 + rand() * 0.045;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      pour(soup, [spot(q, 0, 0, 0, 0.8), ...[[-0.6, 0.8], [-0.24, 1], [0.24, 1], [0.6, 0.8]].map(([b, d]) => spot(q, a + b, size * d, size * 0.3 * d))], [0, 1, 2, 0, 2, 3, 0, 3, 4], () => INK.copy(PETAL[k % 2]).multiplyScalar(0.98 + rand() * 0.1), 0.3, 0.45);
    }
    pour(soup, [spot(q, 0, 0, size * 0.34), ...Array.from({ length: 5 }, (_, k) => spot(q, (k / 5) * TAU, size * 0.32, size * 0.14, 0.85))], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 1], () => INK.copy(PETAL[2]), 0.3, 0.45);
  }
}
const DUNE = { mild: ['#86975A', '#CFCB88'], hot: ['#789A56', '#C3CC82'], dry: ['#B8A565', '#E0D296'], cold: ['#A9B49C', '#E3EAEC'] };

export function beachParts(id, climate) {
  const run = shoreRun(id, (k) => k < -0.6);
  if (!run) return [];
  const { s0, s1, at, dir } = run;
  const soup = newSoup();
  const rand = rngOf(id.charCodeAt(0) * 53 + 11);
  const some = (a, b) => a + rand() * (b - a);
  const loose = () => rand() + rand() - 1; // 가운데로 몰린 -1~1
  // 물가에서 안쪽으로 u(m)인 자리
  const spot = (s, u, lift = 0) => {
    const [x, z] = at(s, -u);
    return [x, heightAt(id, x, z) + lift, z];
  };
  const lawn = (s) => -shoreReach(run.kind(s), -3.1); // 모래가 풀밭과 만나는 곳까지
  const lay = ({ V, T }, p, hex, turn, round, stripe = () => 1) => {
    const c = new THREE.Color(hex);
    pour(soup, moved(V, p, turn), T, (nx, ny, nz, y, f) => INK.copy(c).multiplyScalar(stripe(f) * (0.95 + 0.1 * rand()) * (1 + 0.45 * backOf(nx, ny, nz))), round);
  };
  // 물결이 놓고 간 것 하나
  const find = (s, u, dice = rand()) => {
    const ry = rand() * TAU;
    if (dice < 0.52) lay(shell(0.09 + 0.13 * rand() ** 1.6), spot(s, u, 0.006), pick(FINDS.shell, rand), { ry, rx: some(-0.15, 0.15), rz: some(-0.3, 0.3) }, 0.35);
    else if (dice < 0.66) {
      const r = some(0.09, 0.16);
      lay(conch(r), spot(s, u, r * 0.62), pick(FINDS.conch, rand), { rx: some(1.2, 1.5), ry }, 0.5, (f) => (Math.floor(f / 6) % 3 ? 1 : 0.78));
    } else if (dice < 0.8) lay(star(0.17 + 0.17 * rand()), spot(s, u, 0.012), pick(FINDS.star, rand), { ry }, 0.5);
    else {
      const r = some(0.05, 0.13);
      lay({ V: ballOf(0).V.map(([a, b, d]) => [a * r * 1.25, b * r * 0.62, d * r]), T: ballOf(0).T }, spot(s, u, r * 0.2), pick(FINDS.pebble, rand), { ry }, 0.7);
    }
  };
  // 바닷말: 물 자국을 따라 길게 엉킨 띠 여러 가닥
  const kelp = (s, u) => {
    const c = pick(FINDS.kelp, rand);
    for (let i = some(4, 7); i > 0; i--) {
      const [ps, pu, step, lean, turn, w] = [s + loose() * 0.8, u + loose() * 0.22, some(0.09, 0.16), some(-0.06, 0.06), rand() * TAU, some(0.02, 0.042)];
      const V = [];
      for (let j = -4; j <= 4; j++) for (const k of [-1, 1]) {
        const half = w * (0.35 + Math.cos(j * 0.33)) * some(0.7, 1.2);
        V.push([...spot(ps + j * step, pu + j * lean + 0.08 * Math.sin(j * 1.25 + turn) + half * k, 0.018 + 0.035 * rand()), k > 0 ? 1.1 : 0.8]);
      }
      lay({ V, T: grid(9, 2) }, [0, 0, 0], c, {}, 0.5);
    }
  };
  // 떠내려온 나무: 햇볕에 바랜 굵은 가지. 옆으로 휘고, 결이 길게 나 있다
  const stick = ([x, y, z], ry, r, len, bend, hex) => {
    const [S, N] = r > 0.1 ? [8, 7] : [6, 4];
    const V = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      const rr = r * (1 - 0.55 * t) * some(0.9, 1.1) * (k === 0 ? 0.8 : k === N ? 0.6 : 1);
      for (let i = 0; i < S; i++) {
        const a = (i / S) * TAU;
        const q = rr * (1 + 0.12 * Math.sin(a * 3 + k * 0.9));
        V.push([t * len, Math.cos(a) * q + t * t * r * 0.7, Math.sin(a) * q + Math.sin(t * 2.4) * bend]);
      }
    }
    V.push([-r * 0.12, 0, 0, 0.8], [len + r * 0.1, r * 0.7, Math.sin(2.4) * bend]);
    const T = [];
    for (let i = 0; i < S; i++) {
      const j = (i + 1) % S;
      for (let k = 0; k < N; k++) T.push(k * S + i, k * S + j, (k + 1) * S + j, k * S + i, (k + 1) * S + j, (k + 1) * S + i);
      T.push((N + 1) * S, j, i, (N + 1) * S + 1, N * S + i, N * S + j);
    }
    const grain = Array.from({ length: S }, () => some(0.84, 1.1));
    lay({ V, T }, [x, y, z], hex, { ry }, 0.5, (f) => grain[Math.floor(f / (2 * N + 2))]);
  };

  // 물 자국 줄: 조개와 소라와 불가사리와 바닷말이 무리 지어 이어진다. 그 밖에는 드문드문
  const mark = (s) => 2.3 + 0.4 * Math.sin(s * 0.55 + 1) + 0.2 * Math.sin(s * 1.7);
  for (let s = s0 + 1; s < s1 - 0.5; s += some(2.4, 5.6)) {
    if (rand() < 0.75) kelp(s, mark(s) + loose() * 0.2);
    for (let i = Math.floor(some(4, 9)); i > 0; i--) {
      const q = s + loose() * 1.1;
      find(q, mark(q) + loose() * 0.5);
    }
  }
  for (let i = 0; i < 16; i++) {
    const s = some(s0, s1);
    find(s, some(3, lawn(s) * 0.85));
  }
  // 떠내려온 나무는 물 자국을 따라 비스듬히 눕는다
  for (let i = 0; i < 3; i++) {
    const s = lerp(s0, s1, (i + some(0.25, 0.75)) / 3);
    const p = spot(s, some(3, 4.6), 0.05);
    const [nx, nz] = dir(s);
    const ry = Math.atan2(-nx, -nz) + some(-0.5, 0.5);
    const along = (d, lift) => [p[0] + Math.cos(ry) * d, p[1] + lift, p[2] - Math.sin(ry) * d];
    const c = FINDS.wood[i];
    stick(along(-1.1, 0), ry, 0.17, 2.3, 0.3, c);
    stick(along(-0.25, 0.04), ry + 0.75, 0.085, 1.05, -0.16, c);
    stick(along(0.3, 0.05), ry - 0.6, 0.06, 0.7, 0.1, c);
    stick(along(-1.05, 0.03), ry + 2.5, 0.07, 0.42, 0.06, c); // 뿌리 쪽 그루터기
  }
  // 모래 언덕 풀: 바람에 쓸린 모래밭 가운데에 낮게 몇 포기, 풀밭과 만나는 줄에는 해당화와 함께 무리 지어
  const dune = colors(DUNE[climate] ?? DUNE.mild);
  const sink = newSoup(); // 트럭 길과 역에 걸린 풀과 덤불은 버린다(주사위는 그대로 굴린다)
  const off = (s, u, pad) => (keepClear(id, ...at(s, -u), pad) ? sink : soup);
  const clump = (s, u, big) => blades(off(s, u, 0), spot(s, u, -0.02), Math.floor(some(7, 11)), { len: some(0.4, 0.62) * big, wide: 0.026, rise: 1.5, drop: 0.62, reach: 0.62, room: 0.1, both: true, tones: dune }, rand);
  for (let s = s0 + some(2, 4); s < s1 - 1; s += some(6, 11)) for (let i = Math.floor(some(1, 3.7)); i > 0; i--) clump(s + loose() * 0.8, lawn(s) * 0.56 + loose() * 0.6, 0.72);
  for (let s = s0 + 0.5; s < s1; s += some(3.4, 7)) {
    for (let i = Math.floor(some(2, 5)); i > 0; i--) {
      const q = s + loose() * 1.6;
      clump(q, lawn(q) * some(0.74, 0.98), 1);
    }
    if (climate === 'cold' || climate === 'dry' || rand() < 0.3) continue;
    const u = lawn(s) * some(0.8, 0.96);
    rose(off(s, u, 0.6), spot(s, u, -0.03), some(0.48, 0.62), 5 + Math.floor(rand() * 2), rand);
    if (rand() < 0.6) {
      const [q, v] = [s + some(0.8, 1), u - some(0, 0.4)];
      rose(off(q, v, 0.4), spot(q, v, -0.03), some(0.28, 0.38), 3, rand);
    }
  }
  return [soupGeo(soup)];
}
