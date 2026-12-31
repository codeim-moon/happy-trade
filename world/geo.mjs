// 네 섬의 모양과 자리. three.js 없이 숫자만 다룬다(땅, 바다 셰이더, 걷기, 심기가 같은 식을 쓴다).
// 섬 안의 자리는 "기본 좌표"(선착장이 오른쪽 앞)로 적고, B·D 섬은 x를 뒤집어 쓴다.

export const IDS = ['A', 'B', 'C', 'D'];
// 2026-12-24 밤: 이웃에 가는 길을 길게 하려고 네 지역을 더 벌렸다(42.2·34.2 → 62·54). 물가에서 물가까지 A–C 58m(산길), A–B 74m(기찻길), A–D 114m(뱃길).
// N은 1차시 첫 걸음 '마을 만들기'의 이름 없는 새 땅이다. 네 지역과 함께 서지 않으므로 IDS에는 없고, 그 땅만 있는 세계를 열 때 setLand('N')이 해안선을 통째로 바꿔 끼운다(목솜섬이 서는 자리를 쓴다)
export const CENTER = { A: [-62, 54], B: [62, 54], C: [-62, -54], D: [62, -54], N: [62, 54] };
export const THEME = { A: 'field', B: 'pasture', C: 'forest', D: 'beach', N: 'meadow' };
export const SIDE = { A: 1, B: -1, C: 1, D: -1, N: 1 }; // 선착장이 있는 쪽(+1 오른쪽, -1 왼쪽)
export const R = 25.2; // 물가까지의 반지름
export const GROW = R / 21; // 처음 땅(반지름 21m)보다 얼마나 넓은가. 심는 범위와 카메라 거리가 이 값을 따라간다
export const TOP = 1.15; // 풀밭 높이
export const BODY = 0.65; // 풀 아래 흙·모래 높이
export const DECK = 0.65; // 선착장 바닥 높이
export const PHASE = { A: [0.6, 2.1, 4.0], B: [2.4, 0.3, 1.2], C: [4.1, 5.0, 2.7], D: [1.3, 3.6, 0.4], N: [5.2, 1.4, 3.3] };
export const WOBBLE = [0.05, 0.035, 0.018];
export const DOCK_TILT = 0.14; // 선착장 방향(오른쪽에서 앞쪽으로 살짝 기운 각도)
export const DOCK_LEN = 6.4;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const WIDE = 1.21; // 새 땅은 마을 터가 네 지역보다 이만큼 넓다(빈 땅 여섯 칸이 광장을 둘러싼다)
export const outline = (id, th) => {
  const p = PHASE[id];
  return (id === 'N' ? R * WIDE : R) * (1 + WOBBLE[0] * Math.sin(2 * th + p[0]) + WOBBLE[1] * Math.sin(3 * th + p[1]) + WOBBLE[2] * Math.sin(5 * th + p[2]));
};
export const dNorm = (id, lx, lz) => Math.hypot(lx, lz) / outline(id, Math.atan2(lz, lx));
export const dockAngle = (id) => (id === 'N' ? 1.02 : SIDE[id] > 0 ? DOCK_TILT : Math.PI - DOCK_TILT);
export const dockDir = (id) => [Math.cos(dockAngle(id)), Math.sin(dockAngle(id))];

// 바닷가 섬: 앞쪽 물가는 넓은 모래밭이고 나머지는 귤밭이 있는 풀밭이다. 풀밭이 끝나는 줄(기본 좌표).
export const BEACH = { at: 12.4, a1: 1.7, f1: 0.275, a2: 0.8, f2: 0.75 }; // 땅 셰이더(terrain.mjs)도 이 값을 쓴다
export const beachLine = (gx) => BEACH.at + BEACH.a1 * Math.sin(gx * BEACH.f1 + 1.0) + BEACH.a2 * Math.sin(gx * BEACH.f2 + 0.4);

// 선착장으로 내려가는 비탈(0~1)
export function rampAmount(id, lx, lz, d = dNorm(id, lx, lz)) {
  const r = Math.hypot(lx, lz);
  let da = Math.abs(Math.atan2(lz, lx) - dockAngle(id));
  if (da > Math.PI) da = 2 * Math.PI - da;
  return (1 - sstep(1.5, 2.9, da * r)) * sstep(0.62, 0.72, d);
}

// 풀이 덮인 정도(0~1, 가장자리에서 줄어든다)
const greenTo = (id, lx, lz, d) => {
  const m = clamp((0.875 - d) / 0.06);
  return id === 'D' ? Math.min(m, clamp((beachLine(SIDE.D * lx) - lz) / 1.8)) : m;
};
export const grassAmount = (id, lx, lz, d = dNorm(id, lx, lz)) => greenTo(id, lx, lz, d) * (1 - rampAmount(id, lx, lz, d));
// 새 땅까지 풀이 덮인 정도. grassAmount는 마을 안에 심을 때만 쓴다(심는 자리가 달라지지 않게)
export const lawnAmount = (id, lx, lz) => greenTo(id, lx, lz, edgeNorm(id, lx, lz)) * (1 - rampAmount(id, lx, lz));

// ── 해안선: 큰 땅(지평들 – 산길의 산 – 대관골)과 섬 둘(목솜섬, 서귤섬)이 저마다 닫힌 선 하나 ─────────────
// 2026-12-25 선생님: "하나의 대륙 이어진 것처럼", 그리고 "섬 끝을 좀더 멀게, 너무 동그랗지 않고 절벽이나 모래사장이 구현될 수 있게".
// 모래와 흙 둑, 절벽, 물가 거품, 얕은 물빛, 땅의 높이, 걸을 수 있는 곳이 모두 이 선까지의 거리(mainDist)와 물가의 종류(shoreKind) 둘로 정해진다.
// 마을 안의 건물과 나무 자리는 전과 같이 dNorm(처음의 둥근 테두리)으로 잰다. 그래서 새 땅은 마을 바깥에만 생긴다.
export const LAND_LINK = ['A', 'C'];
export const BRIDGE_LINK = ['B', 'D']; // 바다 위 다리로 트럭이 오가는 두 섬
export const landOf = (id) => (LAND_LINK.includes(id) ? 'main' : id);
export const OPEN_FROM = 41; // 지평들과 대관골에서 마을 밖까지 걸어 나갈 수 있는 곳(|z|가 이보다 크면). 산길 쪽은 트럭으로만 간다
export const SEAM = 31.5; // 이 세계 |z| 바깥은 마을 땅 메시, 안쪽은 산길 땅 메시가 그린다
// 해안선이 지나는 점 [세계 x, z, 물가의 종류]: -1 모래사장, 0 낮은 흙 둑(안 적으면 0), 1 절벽. 각도가 커지는 쪽(동 → 남 → 서 → 북)으로 한 바퀴.
// ['A', 각, 각]은 선착장과 기찻길이 있는 옛 물가를 그대로 쓰는 곳. 산길 땅과 만나는 줄(|z| = SEAM) 둘레는 0이어야 이음새가 보이지 않는다.
const SHORES = {
  main: [
    ['A', 0.1, 0.95],
    // 지평들 남쪽의 넓은 모래사장
    [-51.8, 78, -0.2], [-55.6, 83, -0.8], [-61, 87.2, -1], [-67.6, 90, -1], [-74.6, 90.4, -1], [-81.4, 88, -1], [-87, 83.4, -1], [-90.8, 77.4, -0.8], [-92, 70.8, -0.3],
    // 서쪽의 낮은 곶
    [-94, 65, 0.4], [-99, 61.2, 1], [-103.8, 57, 1], [-104.6, 51.2, 1], [-101, 46.2, 0.9], [-95.8, 42, 0.3], [-93.8, 36], [-96.8, 29.4], [-98.2, 23], [-96, 16.8], [-92.6, 10.4], [-91.8, 3.4], [-93.6, -3.6], [-96.6, -10.6], [-98, -17.6],
    [-95.8, -24.6], [-92.2, -31.4],
    // 대관골 서쪽의 바위 절벽
    [-93.4, -37.2, 0.5], [-98.4, -41.8, 1], [-103.4, -47.4, 1], [-102.8, -54, 1], [-97.4, -58.8, 1], [-95.4, -65.2, 0.9], [-95, -72.2, 0.5], [-91.4, -80, 0], [-89.4, -88], [-87.4, -95], [-82, -99.4], [-75, -100.4], [-68.4, -102.8], [-61, -103.2], [-53.4, -101.2], [-46, -99.4], [-39.2, -95.4], [-35.4, -88.6], [-35.6, -81.4], [-38.4, -74],
    ['C', -0.4, 0.36],
    [-39.2, -38.6], [-36.4, -32.2], [-34.9, -25.4], [-36.6, -18.4], [-40.8, -11.6], [-41.6, -4.8], [-38.8, 2], [-35.4, 9], [-33.8, 16], [-34.8, 22.8], [-37.4, 29.2], [-38.8, 35.6],
    ['A', -0.38, 0.1],
  ],
  // 목솜섬: 서쪽은 기찻길과 선착장, 북쪽에서 동쪽까지 켜켜이 쌓인 절벽, 남동쪽은 초승달 모래사장
  B: [
    ['B', 2.3, 3.32],
    [37.8, 43.4], [40, 37, 0.2], [43.8, 31.2, 0.6], [49.4, 26.4, 0.9], [56, 23, 1], [63, 21.6, 1], [70, 22.6, 1], [76.8, 20, 1], [84, 17.8, 1], [91.4, 19.4, 1], [97.6, 24.4, 1], [100, 31, 1], [96.8, 37, 1], [91.8, 41.4, 0.9], [90.6, 47.6, 0.3],
    [93.6, 53.8, -0.6], [97.4, 60, -1], [98.2, 67.2, -1], [94.4, 74, -1], [88, 79.4, -1], [80.4, 83.4, -1], [72, 85.4, -1], [63.6, 84.4, -1], [55.6, 81, -0.6], [49.2, 77, -0.1],
  ],
  // 서귤섬: 서쪽은 선착장, 북쪽에서 동쪽까지 돌기둥 절벽, 남쪽은 넓은 모래사장
  D: [
    ['D', 2.72, 3.34],
    [37.8, -64.8], [40.8, -71.4, 0.2], [45.6, -77.6, 0.7], [51.8, -82.6, 1], [58.8, -85.6, 1], [66, -84.8, 1], [73, -87, 1], [80.4, -91, 1], [88, -91.8, 1], [95, -88.4, 1], [99.2, -82, 1], [98.8, -75, 1], [94, -69.6, 1], [90.6, -63.8, 0.7],
    [92, -57, -0.1], [95.8, -50.8, -0.8], [98, -44, -1], [96.4, -36.8, -1], [91.8, -30.8, -1], [85.4, -26.2, -1], [78.2, -23.2, -1], [70.4, -22, -1], [62.4, -22.8, -1], [54.8, -25.4, -1], [48.2, -29.8, -0.8], [43, -35.2, -0.4], [39.8, -40, -0.1],
  ],
};
// 새 땅: 남쪽은 배가 닿는 옛 물가, 남서쪽은 넓은 모래사장, 북쪽은 언덕이 솟는 절벽, 동쪽은 낮은 흙 둑
const NEW_SHORE = [
  ['N', 0.8, 1.4],
  [61.4, 86.2, -0.2], [54.4, 88.2, -0.8], [45.4, 87.4, -1], [37, 83.2, -1], [30.6, 76.4, -1], [27, 68, -1], [26.6, 59, -0.9], [29, 51.6, -0.3],
  [30.8, 44, 0.2], [30.6, 36.4, 0.7], [34.4, 28, 1], [41.4, 21.6, 1], [50, 17.6, 1], [58.4, 18.4, 1], [66.4, 16, 1], [75.4, 16.8, 1], [83.6, 20.8, 1], [89.8, 27.2, 1], [93, 35, 0.8],
  [93.4, 42.4, 0.3], [95.6, 49.8], [95.6, 57.6], [93, 65.6], [89.4, 72.6],
];
// 점들을 매끈하게 이어 0.65m 간격으로 다시 나눈 해안선(닫힌 선). nx, nz는 바다 쪽, k는 물가의 종류
const coastOf = ([land, shore]) => {
  const knots = []; // [x, z, 잔 물결을 넣는 정도, 물가의 종류]
  for (const p of shore) {
    if (typeof p[0] !== 'string') {
      knots.push([p[0], p[1], 1, p[2] ?? 0]);
      continue;
    }
    const [id, a, b] = p;
    const n = Math.ceil(Math.abs(b - a) / 0.17);
    for (let i = knots.length ? 0 : 1; i <= n; i++) {
      const th = lerp(a, b, i / n);
      const r = outline(id, th);
      knots.push([CENTER[id][0] + Math.cos(th) * r, CENTER[id][1] + Math.sin(th) * r, 0, 0]);
    }
  }
  const N = knots.length;
  const fine = [];
  for (let i = 0; i < N; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => knots[(i + k + N) % N]);
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const mix = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      fine.push([mix(p0[0], p1[0], p2[0], p3[0]), mix(p0[1], p1[1], p2[1], p3[1]), lerp(p1[2], p2[2], t * t * (3 - 2 * t)), lerp(p1[3], p2[3], t * t * (3 - 2 * t))]);
    }
  }
  let total = 0;
  const at = fine.map((p, i) => {
    const q = fine[(i + 1) % fine.length];
    const from = total;
    total += Math.hypot(q[0] - p[0], q[1] - p[1]);
    return from;
  });
  const n = Math.round(total / 0.65);
  const x = new Float64Array(n);
  const z = new Float64Array(n);
  const nx = new Float64Array(n);
  const nz = new Float64Array(n);
  const kind = new Float64Array(n);
  for (let i = 0, k = 0; i < n; i++) {
    const s = (i / n) * total;
    while (k < fine.length - 1 && at[k + 1] <= s) k++;
    const p = fine[k];
    const q = fine[(k + 1) % fine.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const t = (s - at[k]) / len;
    // 잔 물결: 손으로 그은 곳이 자로 그은 듯 매끈하지 않게(옛 물가를 그대로 쓰는 곳에는 넣지 않는다)
    const wave = lerp(p[2], q[2], t) * (0.3 * Math.sin(s * 0.47 + 1.3) + 0.14 * Math.sin(s * 1.05 + 4));
    kind[i] = lerp(p[3], q[3], t);
    x[i] = lerp(p[0], q[0], t) - ((q[1] - p[1]) / len) * wave;
    z[i] = lerp(p[1], q[1], t) + ((q[0] - p[0]) / len) * wave;
  }
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n;
    const b = (i + 1) % n;
    const len = Math.hypot(x[b] - x[a], z[b] - z[a]) || 1;
    nx[i] = (z[b] - z[a]) / len;
    nz[i] = -(x[b] - x[a]) / len;
  }
  return [land, { x, z, nx, nz, kind, n, length: total }];
};
const WORLD = Object.fromEntries(Object.entries(SHORES).map(coastOf));
export let COASTS = WORLD;
export const COAST = WORLD.main;
// 지금 서 있는 외딴 땅('N') 또는 null(네 지역). 세계를 짓기 바로 앞에 부른다(world.mjs의 build)
export let LAND = null;
const fields = new Map();
let alone = null;
export function setLand(id = null) {
  if (id === LAND) return;
  if (field) fields.set(LAND, field);
  LAND = id;
  COASTS = id ? (alone ??= Object.fromEntries([coastOf([id, NEW_SHORE])])) : WORLD;
  field = fields.get(id) ?? null;
}
// 1차시에 지은 마을. { 지역: 칸마다 지은 시설 이름(안 지은 칸은 null) } 또는 null. 반에서는 네 지역 모두, 혼자서는 내 지역만. 세계를 짓기 바로 앞에 부른다
let TOWN = null;
export function setTown(town = null) {
  TOWN = town;
}
// 가장 가까운 해안선까지의 거리와 그곳 물가의 종류를 1m 칸마다 미리 재어 둔 표(땅 안쪽이 -). 바다 셰이더는 같은 표를 그림으로 받아 쓴다(sea.mjs)
let field = null;
export function coastField() {
  if (field) return field;
  const [x0, z0, w, h] = [-119, -118, 238, 224];
  const d = new Float32Array(w * h).fill(1e9);
  let k = new Float32Array(w * h);
  const lines = Object.values(COASTS);
  for (const { x, z, n, kind } of lines) {
    // 14m 안은 선분까지 곧이곧대로, 더 먼 곳은 해안선 점을 여덟에 하나씩만 골라 잰다
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const bx = x[j] - x[i];
      const bz = z[j] - z[i];
      const l2 = bx * bx + bz * bz || 1;
      const c0 = Math.max(0, Math.ceil(Math.min(x[i], x[j]) - 14 - x0));
      const c1 = Math.min(w - 1, Math.floor(Math.max(x[i], x[j]) + 14 - x0));
      const r0 = Math.max(0, Math.ceil(Math.min(z[i], z[j]) - 14 - z0));
      const r1 = Math.min(h - 1, Math.floor(Math.max(z[i], z[j]) + 14 - z0));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const px = x0 + c - x[i];
          const pz = z0 + r - z[i];
          const t = clamp((px * bx + pz * bz) / l2);
          const v = (px - bx * t) ** 2 + (pz - bz * t) ** 2;
          if (v < d[r * w + c]) {
            d[r * w + c] = v;
            k[r * w + c] = kind[i];
          }
        }
      }
    }
  }
  for (let r = 0, m = 0; r < h; r++) {
    // 가로줄이 해안선을 지나는 곳 사이가 땅이다
    const cuts = [];
    const pz = z0 + r;
    for (const { x, z, n } of lines) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (z[i] <= pz !== z[j] <= pz) cuts.push(x[i] + ((x[j] - x[i]) * (pz - z[i])) / (z[j] - z[i]));
      }
    }
    cuts.sort((a, b) => a - b);
    for (let c = 0, cut = 0; c < w; c++, m++) {
      const px = x0 + c;
      if (d[m] > 196) {
        d[m] = 1e9;
        for (const { x, z, n, kind } of lines) {
          for (let i = 0; i < n; i += 8) {
            const v = (x[i] - px) ** 2 + (z[i] - pz) ** 2;
            if (v < d[m]) {
              d[m] = v;
              k[m] = kind[i];
            }
          }
        }
      }
      while (cut < cuts.length && cuts[cut] < px) cut++;
      d[m] = Math.sqrt(d[m]) * (cut % 2 ? -1 : 1);
    }
  }
  // 종류는 이웃 칸과 고르게 섞는다(곶 한가운데에서 갑자기 바뀌지 않게)
  for (let pass = 0; pass < 3; pass++) {
    const next = new Float32Array(k);
    for (let r = 1; r < h - 1; r++) for (let c = 1; c < w - 1; c++) {
      const m = r * w + c;
      next[m] = (k[m] * 2 + k[m - 1] + k[m + 1] + k[m - w] + k[m + w]) / 6;
    }
    k = next;
  }
  return (field = { x0, z0, w, h, d, k });
}
const readField = (name, wx, wz) => {
  const f = field ?? coastField();
  const x = clamp(wx - f.x0, 0, f.w - 1.001);
  const z = clamp(wz - f.z0, 0, f.h - 1.001);
  const c = Math.floor(x);
  const r = Math.floor(z);
  const m = r * f.w + c;
  const T = f[name];
  return lerp(lerp(T[m], T[m + 1], x - c), lerp(T[m + f.w], T[m + f.w + 1], x - c), z - r);
};
// 가장 가까운 땅의 물가까지 거리(세계 좌표, 땅 안쪽이 -)
export function mainDist(wx, wz) {
  const f = field ?? coastField();
  const out = Math.hypot(wx - f.x0 - clamp(wx - f.x0, 0, f.w - 1.001), wz - f.z0 - clamp(wz - f.z0, 0, f.h - 1.001));
  return readField('d', wx, wz) + out;
}
// 가장 가까운 물가의 종류: -1 모래사장, 0 낮은 흙 둑, 1 절벽
export const shoreKind = (wx, wz) => readField('k', wx, wz);
// 같은 높이 변화를 모래사장에서는 2.9배 넓은 띠에 펴고, 절벽에서는 1m 안에 몰아 넣는다(풀밭이 벼랑 끝까지 간다)
export const shoreStretch = (k) => (k < 0 ? 1 / (1 - 1.9 * k) : 1 + 3.5 * k);
// 벼랑에서는 땅을 물가 밖으로 0.7m 더 내민다. 그래야 풀밭이 바위 면 바로 위까지 간다(내민 밑동은 바위가 덮는다)
const CLIFF_OUT = 3.2;
export function shoreEdge(wx, wz) {
  const k = shoreKind(wx, wz);
  return mainDist(wx, wz) * shoreStretch(k) - CLIFF_OUT * clamp(k);
}
// 거꾸로: shoreEdge가 e인 곳은 물가에서 몇 m인가(땅 안쪽이 -)
export const shoreReach = (k, e) => (e + CLIFF_OUT * clamp(k)) / shoreStretch(k);
// 물가에서 풀밭 안쪽으로 얼마나 들어왔나(m). 모래사장에서는 모래 폭을 빼고, 벼랑에서는 실제 거리로 잰다
export const inlandAt = (wx, wz) => Math.min(-shoreEdge(wx, wz), -1.3 * mainDist(wx, wz));
// 땅 가장자리를 재는 값(dNorm과 같은 자: 0.875부터 풀밭이 말려 내려가고 1이 물가). 새 땅까지 해안선으로 잰다
export const mainNorm = (wx, wz) => 1 + shoreEdge(wx, wz) / R;
export const edgeNorm = (id, lx, lz) => mainNorm(CENTER[id][0] + lx, CENTER[id][1] + lz);
// 마을 가운데에서 th 쪽으로 나가다 edgeNorm이 e가 되는 자리(섬 안 좌표). 물가를 따라 무엇을 놓을 때 쓴다
export function rimPoint(id, th, e) {
  let [a, b] = [16, 60];
  for (let i = 0; i < 26; i++) {
    const m = (a + b) / 2;
    if (edgeNorm(id, Math.cos(th) * m, Math.sin(th) * m) < e) a = m;
    else b = m;
  }
  return [Math.cos(th) * a, Math.sin(th) * a];
}
// 절벽 위 전망 자리: 마을 가운데에서 가장 먼 벼랑에서 안쪽으로 4m 남짓, 바다를 본다(섬 안 좌표)
export function lookoutOf(id) {
  const C = COASTS[landOf(id)];
  const [cx, cz] = CENTER[id];
  const far = (i) => (C.kind[i] > 0.9 && (!LAND_LINK.includes(id) || C.z[i] * Math.sign(cz) > SEAM) ? Math.hypot(C.x[i] - cx, C.z[i] - cz) : 0);
  let best = 0;
  for (let i = 1; i < C.n; i++) if (far(i) > far(best)) best = i;
  return { x: C.x[best] - cx - C.nx[best] * 4.3, z: C.z[best] - cz - C.nz[best] * 4.3, ry: Math.atan2(C.nx[best], C.nz[best]) };
}
// 절벽 위로 솟은 높이: 마을 테두리에서 벼랑 끝까지 오르막 풀밭이다. 끝까지 먼 곳일수록 높다(5m까지)
export const CLIFF_LIP = 0.15; // 물가에서 이만큼 안쪽이 벼랑 끝
export function cliffRise(id, lx, lz) {
  const [wx, wz] = [CENTER[id][0] + lx, CENTER[id][1] + lz];
  const k = clamp((shoreKind(wx, wz) - 0.12) / 0.6);
  const run = (dNorm(id, lx, lz) - 0.84) * R; // 마을 테두리에서 나온 거리
  if (k <= 0 || run <= 0) return 0;
  const u = -mainDist(wx, wz) - CLIFF_LIP;
  const left = Math.max(0, u);
  const uneven = 0.92 + 0.1 * Math.sin(wx * 0.33 + wz * 0.19) + 0.08 * Math.sin(wx * 0.14 - wz * 0.41 + 1); // 자로 그은 듯 평평하지 않게
  const up = k * Math.min(5, 0.34 * (run + left)) * uneven * sstep(0, 1, run / (run + left * 0.8));
  // 목솜섬의 다리 들머리: 트럭이 오를 만한 비탈로 언덕을 깎는다
  const lane = id === 'B' ? lerp(1.7 * sstep(33, BRIDGE.from - 1, wz), up, sstep(BRIDGE.half + 0.3, BRIDGE.half + 3.8, Math.abs(wx - bridgeX(wz)))) : up;
  return lane * sstep(-0.45, 0, u);
}

// 물가에서 풀밭까지의 높이. d: 가장자리를 재는 값(1이 물가), g: 풀이 덮인 정도
function shoreHeight(d, g) {
  if (d >= 1) return -(1.9 * sstep(1.0, 1.45, d) + (d - 1) * 0.4);
  const body = 0.38 * sstep(1.0, 0.93, d) + (BODY - 0.38) * sstep(0.935, 0.87, d);
  return body + (TOP - BODY) * Math.sqrt(1 - (1 - g) * (1 - g));
}
// 마을 밖 새 땅의 낮은 언덕: [세계 x, z, 높이, 반지름]. 마을 안, 길 둘레, 물가, 두 땅 메시가 만나는 줄에서는 평평해진다
const MOUNDS = [
  [-79.5, 23.5, 2.3, 8], [-88, 27, 1.1, 5.5], [-54, 23, 2.4, 8.5], [-44.5, 21, 1.5, 6],
  [-79, -23.5, 2.2, 8], [-88, -24, 1.2, 5.5], [-54.5, -23.5, 2.4, 8.5], [-44, -24.5, 1.4, 6],
  [-85.5, 38.5, 0.9, 5], [-44, 37, 0.8, 4.8], [-82, -38, 0.9, 5],
  [-80.5, 73.5, 0.7, 5], [-81, -71.5, 1.3, 6], [-44, -72, 1.1, 5.5],
];
const NEW_MOUNDS = [[36, 42, 1.3, 5], [35.5, 57.5, 0.9, 4.5], [88.5, 41.5, 1.4, 5], [89, 57, 0.8, 4.5]];
function moundAt(wx, wz) {
  if (wx > 0 && !LAND) return 0;
  let h = 0;
  for (const [x, z, up, r] of LAND ? NEW_MOUNDS : MOUNDS) {
    const k = ((wx - x) ** 2 + (wz - z) ** 2) / (r * r);
    if (k < 1) h += up * (1 - k) * (1 - k);
  }
  if (h < 0.002) return 0;
  h *= sstep(4.2, 8, -mainDist(wx, wz)) * sstep(0.4, 3.4, Math.abs(Math.abs(wz) - SEAM));
  if (Math.abs(wz) > SEAM) {
    const id = LAND ?? (wz > 0 ? 'A' : 'C');
    h *= sstep(0.86, 0.98, dNorm(id, wx - CENTER[id][0], wz - CENTER[id][1]));
  }
  return h > 0.002 && Math.abs(wz) < 48 ? h * sstep(2.2, 5.5, roadDist(wx, wz)) : h;
}
// 큰 땅의 들과 물가(산을 얹기 전)의 높이. 세계 좌표
export function plainHeight(wx, wz) {
  const d = mainNorm(wx, wz);
  return shoreHeight(d, clamp((0.875 - d) / 0.06)) + (d < 0.85 ? moundAt(wx, wz) : 0);
}

const FIELD = { x: -9.57, z: 0.27, hx: 5, hz: 4.8 };
// 서귤섬의 귤밭: 밭 자리에 줄지어 심고 검은 돌담을 두른다(제주의 밭담). 광장 쪽 담 가운데가 문이라 안으로 걸어 들어갈 수 있다
export const GROVE = {
  cols: [-3.7, -1.25, 1.2, 3.65],
  rows: [-3.55, -1.2, 1.2, 3.55],
  yard: [[-2.5, -1.75], [-0.1, -1.95], [2.45, -1.75], [-2.55, 0.65], [2.5, 0.75]], // 하나 더 지은 귤밭의 나무(터 가운데에서 잰 자리)
};
function groveWalls(s) {
  const [in_, out, back, front] = [s * (FIELD.x + FIELD.hx + 0.5), s * (FIELD.x - FIELD.hx - 0.2), FIELD.z - FIELD.hz - 0.3, FIELD.z + FIELD.hz + 0.3];
  return [[out, back, in_, back], [out, back, out, front], [out, front, in_, front], [in_, back, in_, -1.3], [in_, 1.5, in_, front]];
}

export function heightAt(id, lx, lz) {
  const d = dNorm(id, lx, lz);
  const e = edgeNorm(id, lx, lz);
  const g = e < 1 ? lawnAmount(id, lx, lz) : 0;
  let h = shoreHeight(e, g);
  if (d > 0.86 && e < 0.85) h += moundAt(CENTER[id][0] + lx, CENTER[id][1] + lz);
  if (h < 0) return h;
  h += cliffRise(id, lx, lz);
  // 서귤섬의 역은 모래밭에 있어서, 레일과 승강장이 놓이는 자리를 풀밭 높이까지 돋운다
  if (id === 'D') h += Math.max(0, TOP - h) * sstep(2.2, 0, Math.hypot(Math.max(0, Math.abs(SIDE.D * lx - 9.2) - 6.4), Math.max(0, Math.abs(lz - 16.5) - 2.3)));
  if (g > 0.99) {
    const p = PHASE[id];
    h += 0.07 * Math.sin(lx * 0.42 + p[0]) * Math.sin(lz * 0.37 + p[1]) * sstep(0.8, 0.6, d);
    if (id === 'B') {
      const fx = SIDE.B * FIELD.x - lx;
      const fz = FIELD.z - lz;
      h += 0.8 * Math.exp(-(fx * fx + fz * fz) / 34) * sstep(0.84, 0.66, d);
    }
  }
  const k = rampAmount(id, lx, lz, d);
  if (k > 0) {
    const inland = id === 'D' ? BODY : TOP;
    const rampH = d < 0.94 ? lerp(inland, DECK, sstep(0.72, 0.86, d)) : DECK * sstep(0.995, 0.94, d);
    h = lerp(h, rampH, k);
  }
  return h;
}

// 건물(집·작업장·공장·연구소) 크기 배율. 시험할 때는 world-test.html?bscale=1.3 으로 바꿔 본다.
// 2026-12-24 밤: 땅을 1.2배로 넓히고 건물을 1.3배로 키웠다(선생님이 "땅의 크기를 약간 늘리는 방식"을 고름). 더 키우려면 아래 자리의 틈부터 다시 잰다.
export const BUILD_SCALE = 1.3;

// ── 섬 안의 자리(기본 좌표) ──────────────────────────────────────────
// 카메라는 +z(앞)에서 -z(뒤)를 본다. 큰길이 앞에서 광장을 지나 뒤쪽 작업장으로 가고, 오른쪽으로 선착장 길이 갈라진다.
const BASE = {
  plaza: { x: 3.6, z: 3.6, r: 3.5 },
  workshop: { x: 0.97, z: -13.2, ry: 0 },
  houses: [
    { x: -12.37, z: -11.55, ry: 0.76 },
    { x: -11.31, z: 10.65, ry: 1.57 },
  ],
  // 공장·연구소 터: 공장 1, 공장 2, 연구소 차례
  slots: [
    { x: 9.74, z: -12.35, ry: 0, what: 'factory' },
    { x: 13.93, z: -4.02, ry: -1.46, what: 'factory' },
    { x: 12.98, z: 9.19, ry: -0.66, what: 'lab' },
  ],
  plot: { x: 8.36, z: -5.36 }, // 터 앞에 서는 자리
  labStand: { x: 7.42, z: 7.9 }, // 연구소 터 앞에 서는 자리
  board: { x: -1.47, z: 2.54, ry: 1.2 }, // 출발 자리(광장 앞)에서 왼쪽 앞으로 떨어진 곳
  field: FIELD,
  residents: [
    { x: 0.14, z: 0.88, ry: 0.9 },
    { x: 6.03, z: 0.67, ry: -0.3 },
    { x: -0.43, z: -5.54, ry: 0.8 },
    { x: 4.42, z: -7.36, ry: -0.5 },
    { x: -4.33, z: -9.87, ry: 0.3 },
    { x: 10.08, z: 4.02, ry: -0.2 },
    { x: -2.6, z: 10.4, ry: 0.6 },
    { x: 6.24, z: 8.99, ry: -0.6 },
  ],
  // 흙길: 살짝 휜 길을 꺾은 선으로 적는다. 다섯째 값이 1이면 그 선의 끝이 풀밭으로 스며든다
  paths: [
    // 앞길(광장 → 앞)
    [3.6, 3.6, 4.68, 9.6, 0],
    [4.68, 9.6, 3.84, 15.12, 1],
    // 뒷길(광장 → 작업장)
    [3.6, 3.6, 3.48, -0.48, 0],
    [3.48, -0.48, 2.28, -3.84, 0],
    [2.28, -3.84, 1.08, -8.28, 0],
    // 오른쪽 길(광장 → 선착장)
    [3.6, 3.6, 7.44, 2.52, 0],
    [7.44, 2.52, 11.04, 2.88, 0],
    [11.04, 2.88, 17.88, 2.52, 0],
    // 터 가는 샛길
    [2.28, -3.84, 5.76, -5.52, 0],
    [5.76, -5.52, 9.12, -6.24, 1],
    // 뒤쪽 집 가는 길
    [1.08, -8.28, -3.48, -8.88, 0],
    [-3.48, -8.88, -7.92, -7.92, 1],
    // 앞쪽 집 가는 길
    [3.6, 3.6, 0.36, 6.84, 0],
    [0.36, 6.84, -3.0, 8.76, 0],
    [-3.0, 8.76, -7.08, 11.28, 1],
    // 연구소 터 가는 샛길(앞길 중간에서 갈라진다)
    [4.46, 8.4, 6.48, 10.68, 0],
    [6.48, 10.68, 8.88, 11.16, 1],
  ],
  dockPath: [17.88, 2.52], // 오른쪽 길이 끝나고 선착장으로 이어지는 곳
  crack: { x: 2.76, z: -1.08 },
};

const flip = (id, o) => ({ ...o, x: SIDE[id] * o.x, ry: SIDE[id] * (o.ry ?? 0) });

// ── 지은 마을을 내 지역에 옮겨 놓기 ── 새 땅의 빈 땅 여섯 칸(뒤 왼쪽, 뒤 오른쪽, 왼쪽, 오른쪽, 앞 왼쪽, 앞 오른쪽)이 광장 둘레의 같은 쪽에 온다.
// 남은 칸에는 특산물을 만드는 곳 둘과 연구소가 서고, 집은 그다음 자리로 물러난다. stand는 그 터 앞에 서는 자리
const RING = [
  { ...BASE.houses[0], stand: [-7.6, -7.9] },
  { ...BASE.slots[0], stand: [BASE.plot.x, BASE.plot.z] },
  { x: -19.5, z: 1.5, ry: 1.57, stand: [-13.4, -5.9] }, // 밭 너머
  { ...BASE.slots[1], stand: [BASE.plot.x, BASE.plot.z] },
  { ...BASE.houses[1], stand: [-6.4, 10.9] },
  { ...BASE.slots[2], stand: [BASE.labStand.x, BASE.labStand.z] },
];
const OUTER = { // 마을 바깥 자리(지역마다 땅 모양과 길이 달라 따로 잰다)
  A: [{ x: -19.5, z: 10.5, ry: 1.57 }, { x: -12, z: 19.5, ry: 1.57 }],
  B: [{ x: -19.5, z: 10.5, ry: 1.57 }],
  C: [{ x: -13.5, z: 19.5, ry: 1.57 }, { x: -19.5, z: 10.5, ry: 1.57 }],
  D: [{ x: -19.5, z: 10.5, ry: 1.57 }, { x: -11.25, z: 19.5, ry: 1.57 }],
};
function townOf(id) {
  const lots = TOWN?.[id];
  if (!lots) return null;
  const left = (i) => (SIDE[id] > 0 ? i : i ^ 1); // 선착장이 왼쪽인 지역은 자리표가 뒤집혀 있다. 지은 쪽은 그대로 둔다
  const free = [1, 3, 5, 0, 4, 2].filter((k) => !lots[left(k)]).map((k) => RING[k]).concat(OUTER[id].map((o) => ({ ...o, stand: RING[4].stand })));
  // shortcut: 여섯 칸을 모두 지은 목솜섬에는 연구소 자리가 모자라 건물이 안 보인다(규칙은 그대로). 자리를 하나 더 재면 된다
  const slots = BASE.slots.slice(0, free.length).map((slot, i) => ({ ...free[i], what: slot.what }));
  const towns = lots.flatMap((town, i) => (town ? [{ ...RING[left(i)], what: null, town, lot: i }] : []));
  return { houses: free.slice(3, 5), slots: [...slots, ...towns], paths: [[-7.92, -7.92, -12.4, -6.3, 0], [-12.4, -6.3, -15.4, -4.6, 1]] };
}

// ── 산길: 지평들(A)과 대관골(C) 사이에 산이 있고, 트럭이 굽이굽이 넘는다 ─────────────
// 산은 세계 좌표로 적는다(z = 0이 고개 마루). 땅·걷기·심기가 아래 식을 함께 쓴다. 산 둘레의 들과 물가는 위의 큰 땅이 맡는다.
export const TRUCK_X = -4.64; // 트럭 타는 곳의 x(섬 안 좌표). 산길도 이 줄에서 들어가고 나온다
export const PASS = {
  x: CENTER.A[0] + TRUCK_X, // 가운데 줄(세계 x)
  half: 5.4, // 섬에 붙는 목의 반폭
  wide: 18, // 산 한가운데에서 더 넓어지는 만큼
  road: 1.3, // 흙길 반폭
  rise: 9.6, // 고개 마루가 풀밭(TOP)보다 솟은 높이
  foot: 28.4, // 산이 시작되는 곳(세계 |z|)
  end: CENTER.A[1] - 20.8, // 섬 풀밭 밑으로 들어가 끝나는 곳(세계 |z|)
  // 봉우리: [가운데 줄에서 x, z, 산등성이보다 더 솟는 높이, 반지름]
  peaks: [
    [12.4, -3.2, 9.4, 10.4],
    [-12.8, 3.4, 7.4, 9.6],
    [15.4, 8.2, 3.4, 6.2],
    [-14.6, -7.4, 3.8, 6.6],
    [3.4, 20.4, 1.5, 4.6],
    [-3.2, -19.6, 1.7, 4.8],
  ],
};
export const passCx = (wz) => {
  const u = clamp(wz / 32, -1, 1);
  return PASS.x + (1.9 * Math.sin(wz * 0.13 + 0.6) + 0.8 * Math.sin(wz * 0.29)) * (1 - u * u);
};
export const passHalf = (wz) => {
  const az = Math.abs(wz);
  return PASS.half + PASS.wide * (1 - sstep(13, PASS.foot + 2.4, az)) + 2.8 * sstep(PASS.end - 6.2, PASS.end - 0.6, az) + 0.3 * Math.sin(wz * 0.83 + 1.3) + 0.16 * Math.sin(wz * 1.9 + 0.4);
};
// 산 밑동까지의 거리(산 안쪽이 -). 산에 선 나무와 바위의 자리를 고를 때 쓴다(물가까지의 거리는 mainDist)
export const passDist = (wx, wz) => Math.max(Math.abs(wx - passCx(wz)) - passHalf(wz), Math.abs(wz) - PASS.end);
// 산등성이 높이(봉우리를 얹기 전). 섬에 닿는 곳에서는 풀밭 높이이고, 그 안쪽으로는 풀밭 밑으로 가라앉는다
export const passCrest = (wz) => {
  const az = Math.abs(wz);
  return TOP + PASS.rise * 0.5 * (1 + Math.cos(Math.PI * clamp(az / PASS.foot))) - 0.6 * sstep(PASS.end - 1.1, PASS.end, az);
};
// 길을 내기 전의 산 모양
export function passHill(wx, wz) {
  const u = Math.abs(wx - passCx(wz));
  const hw = passHalf(wz);
  if (u >= hw) return -(1.9 * sstep(0, 3.6, u - hw) + (u - hw) * 0.12); // 물속 치마
  const e = clamp((hw - u) / Math.min(9.5, hw * 0.8));
  const side = (1 - (1 - e) * (1 - e)) ** 0.7; // 물가에서 가파르게 올라 완만해진다
  let sum = 0;
  for (const [px, pz, ph, pr] of PASS.peaks) {
    const d = Math.hypot(wx - PASS.x - px, wz - pz) / pr;
    if (d < 1) sum += (ph * (1 - d) ** 1.2) ** 3;
  }
  let h = passCrest(wz) * side + Math.cbrt(sum) * sstep(0, 0.5, e);
  // 굵은 주름(높을수록 깊다)
  h += (0.5 * Math.sin(wx * 0.62 + wz * 0.21 + 1.2) * Math.sin(wz * 0.74 - wx * 0.16) + 0.3 * Math.sin(wx * 1.9 + 1) * Math.sin(wz * 1.6 + 2)) * clamp((h - 1.4) / 6);
  return Math.max(0, h);
}

// 산길: 지평들 쪽(+z) 들머리에서 두 번 크게 꺾어 마루에 오르고, 대관골 쪽으로 똑같이 꺾어 내려간다. [가운데 줄에서 x, 세계 z]
const BENDS = [[0, 46], [0, 40], [0, 34], [0, 29.4], [-3.2, 25.2], [-8.2, 22.4], [-11, 18.9], [-8.4, 15.8], [-1.2, 14.2], [6, 12.7], [9.6, 9.6], [7.4, 6.1], [2.6, 3.3]];
export const ROAD = (() => {
  const knots = [...BENDS, [0, 0], ...[...BENDS].reverse().map(([x, z]) => [-x, -z])];
  const fine = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const [p0, p1, p2, p3] = [knots[Math.max(0, i - 1)], knots[i], knots[i + 1], knots[Math.min(knots.length - 1, i + 2)]];
    for (let k = 0; k < 16; k++) {
      const t = k / 16;
      const mix = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      fine.push([mix(p0[0], p1[0], p2[0], p3[0]), mix(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  fine.push(knots[knots.length - 1]);
  // 0.5m 간격으로 다시 나눈다
  const step = 0.5;
  const x = [PASS.x + fine[0][0]];
  const z = [fine[0][1]];
  let left = step;
  for (let i = 1; i < fine.length; i++) {
    let [ax, az] = fine[i - 1];
    const [bx, bz] = fine[i];
    let len = Math.hypot(bx - ax, bz - az);
    while (len >= left) {
      const k = left / len;
      ax += (bx - ax) * k;
      az += (bz - az) * k;
      x.push(PASS.x + ax);
      z.push(az);
      len -= left;
      left = step;
    }
    left -= len;
  }
  const n = x.length;
  const at = (want) => z.findIndex((v) => v <= want);
  const a = at(PASS.foot);
  const mid = at(0);
  const c = at(-PASS.foot);
  // 길의 높이: 들머리에서 마루까지 고르게 오른다
  const h = z.map((_, i) => TOP + PASS.rise * sstep(0, 1, i <= mid ? (i - a) / (mid - a) : (c - i) / (c - mid)));
  return { x, z, h, n, step, length: (n - 1) * step };
})();
// 한 자리에서 산길까지: d 거리, i 가장 가까운 점, h 그 언저리의 길 높이(꺾인 길 사이에서도 이어지게 가까운 점들을 섞는다)
export function roadNear(wx, wz) {
  let best = Infinity;
  let bi = 0;
  let sum = 0;
  let hs = 0;
  for (let i = 0; i < ROAD.n; i++) {
    const dx = wx - ROAD.x[i];
    const dz = wz - ROAD.z[i];
    const d2 = dx * dx + dz * dz;
    if (d2 < best) {
      best = d2;
      bi = i;
    }
    const w = 1 / (d2 * d2 * d2 + 0.02);
    sum += w;
    hs += w * ROAD.h[i];
  }
  return { d: Math.sqrt(best), i: bi, h: hs / sum };
}
export const roadDist = (wx, wz) => (Math.abs(wx - PASS.x) > 26 || Math.abs(wz) > 48 ? 99 : roadNear(wx, wz).d);
export function passHeight(wx, wz) {
  const hill = passHill(wx, wz);
  if (hill <= 0 || Math.abs(wz) > PASS.end + 1) return hill;
  const r = roadNear(wx, wz);
  const k = 1 - sstep(PASS.road + 0.5, PASS.road + 3.6, r.d); // 길과 길섶은 평평하고, 그 밖으로는 산비탈에 이어진다
  return k > 0 ? lerp(hill, Math.min(r.h, passCrest(wz) + 3.2), k) : hill;
}
// 산길을 따라가는 점들: 세계 z = z0에서 z1까지(들머리의 곧은 길 위). 2m 간격, [x, z]
export function roadRoute(z0, z1) {
  const down = z1 < z0;
  const pts = [[PASS.x, z0]];
  for (let k = 0; k < ROAD.n; k += 4) {
    const i = down ? k : ROAD.n - 1 - k;
    const z = ROAD.z[i];
    if (down ? z > z0 - 1.5 || z < z1 + 1.5 : z < z0 + 1.5 || z > z1 - 1.5) continue;
    pts.push([ROAD.x[i], z]);
  }
  pts.push([PASS.x, z1]);
  return pts;
}

// ── 다리: 목솜섬(B)의 북쪽 벼랑과 서귤섬(D)의 남쪽 모래밭을 잇는 바다 위 트럭 길. 세계 좌표, 가운데에서 서쪽으로 조금 휜다 ──
export const BRIDGE = {
  x: CENTER.B[0] - TRUCK_X, // 두 섬의 트럭 타는 곳이 있는 줄
  from: 24.5, // 목솜섬 쪽 끝(세계 z)
  to: -26.5, // 서귤섬 쪽 끝
  y: [2.88, 0.42], // 두 끝의 길 높이(땅과 만난다)
  rise: 2.2, // 가운데에서 더 솟는 만큼
  bow: 5,
  half: 1.6, // 길의 반폭
};
const bridgeT = (wz) => clamp((BRIDGE.from - wz) / (BRIDGE.from - BRIDGE.to));
export const bridgeX = (wz) => BRIDGE.x - BRIDGE.bow * (4 * bridgeT(wz) * (1 - bridgeT(wz))) ** 2;
export const bridgeY = (wz) => lerp(BRIDGE.y[0], BRIDGE.y[1], sstep(0, 1, bridgeT(wz))) + BRIDGE.rise * Math.sin(Math.PI * bridgeT(wz)) ** 2;
// 다리를 건너는 점들(세계 z = z0에서 z1까지). 2m 간격, [x, z]
export function bridgeRoute(z0, z1) {
  const n = Math.round(Math.abs(z1 - z0) / 2);
  return Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n)).map((z) => [bridgeX(z), z]);
}

// 대관골 뒤의 산(섬 안 좌표). 밑변은 물결치는 타원이고, 물가에서 높이가 0이다
export const MASSIF = {
  on: 'C',
  x: 0.5,
  z: -33.2,
  rx: 24,
  rz: 12.6,
  // 봉우리: [x, z, 산자락 위로 더 솟는 높이, 반지름]. 앞의 둘은 큰 봉우리 앞에 선 낮은 어깨다
  peaks: [
    [2, -34.7, 16.5, 10.5],
    [-11, -33.8, 11.5, 8.6],
    [13.5, -34.2, 13, 8.6],
    [-4.8, -27.8, 5.4, 5.4],
    [8.2, -28.2, 4.4, 5],
    [-18, -32.2, 4.4, 5.6],
  ],
  snow: { mild: 13.6, hot: 17.2, dry: 15.8, cold: 5.2 }, // 이 높이부터 눈(기후에 따라 눈의 양만 달라진다)
};
// 산 밑변까지의 거리를 재는 값: 0 가운데 → 1 물가 → 바깥
export const massifS = (lx, lz) => Math.hypot((lx - MASSIF.x) / MASSIF.rx, (lz - MASSIF.z) / MASSIF.rz) / (1 + 0.055 * Math.sin(lx * 0.31 + 1.0) + 0.04 * Math.sin(lz * 0.53 + 2.0));
export function massifHeight(lx, lz) {
  const s = massifS(lx, lz);
  if (s >= 1) return -(1.9 * sstep(1, 1.3, s) + (s - 1) * 1.5);
  let h = 4.6 * (1 - s * s) ** 0.62; // 산자락: 물가에서 가파르게 올라 완만해진다
  let sum = 0;
  for (const [px, pz, ph, pr] of MASSIF.peaks) {
    const d = Math.hypot(lx - px, lz - pz) / pr;
    if (d < 1) sum += (ph * (1 - d) ** 1.25) ** 3;
  }
  h += Math.cbrt(sum) * sstep(1.0, 0.8, s);
  // 굵은 주름(높을수록 깊다)
  h += (0.5 * Math.sin(lx * 0.9 + lz * 0.35) * Math.sin(lz * 0.8 - lx * 0.2) + 0.28 * Math.sin(lx * 2.1 + 1) * Math.sin(lz * 1.7 + 2)) * Math.min(1, h / 6);
  return Math.max(0, h);
}
// 바다 위의 작은 바위섬: 기찻길이 굴로 지나는 곳(tunnel. line: 몇째 줄, up: 굴이 솟은 만큼), 뱃길 옆 등대(light), 갈매기 바위(gull). 세계 좌표, r 물가까지 반지름
export const ROCKS = [
  { id: 'tunnel', x: 4, z: 77.4, r: 6.6, line: 0, up: 0 },
  { id: 'tunnel2', x: -3, z: -31.4, r: 6.6, line: 1, up: 3.4 },
  { id: 'light', x: -15, z: 12, r: 4.4 },
  { id: 'gull', x: 25, z: -21, r: 2.6 },
];
const rockDist = (wx, wz) => {
  let d = 99;
  for (const o of ROCKS) d = Math.min(d, Math.hypot(wx - o.x, wz - o.z) - o.r - 0.35 * Math.sin(wx * 1.3 + o.x) - 0.3 * Math.sin(wz * 1.1 + o.z));
  return d;
};
// 모든 땅(바위섬까지)의 물가까지 거리. 세계 좌표, 땅 안쪽이 -
export function linkDistAt(wx, wz) {
  return Math.min(mainDist(wx, wz), rockDist(wx, wz));
}
// 트럭이 달리는 땅의 높이(큰 땅의 들과 산 가운데 높은 쪽, 두 섬 사이에서는 다리 위). 세계 좌표
export function linkHeight(wx, wz) {
  if (wx > 0) {
    const id = wz > 0 ? 'B' : 'D';
    const h = heightAt(id, wx - CENTER[id][0], wz - CENTER[id][1]);
    return wz < BRIDGE.from && wz > BRIDGE.to && Math.abs(wx - bridgeX(wz)) < BRIDGE.half + 0.4 ? Math.max(h, bridgeY(wz)) : h;
  }
  if (Math.abs(wz) >= SEAM) {
    const id = wz > 0 ? 'A' : 'C';
    return heightAt(id, wx - CENTER[id][0], wz - CENTER[id][1]);
  }
  const h = plainHeight(wx, wz);
  return passDist(wx, wz) > 0 ? h : Math.max(h, passHeight(wx, wz));
}

// ── 기찻길: 지평들(A)–목솜섬(B)과 대관골(C)–서귤섬(D) 앞쪽을 잇는 바다 위 철길 두 줄 ─────────────────────
// 역은 마을 앞길 끝에 있다. 레일은 섬 안에서 곧고(z = CENTER + RAIL.z), 바다에서는 앞쪽(+z)으로 완만하게 휜다.
// 둘째 줄은 지평들–서귤섬, 목솜섬–대관골 뱃길이 밑으로 지나가서 바다 위에서 높이 솟는다(돛대 끝이 물에서 4.3m).
export const RAIL_LINKS = [['A', 'B'], ['C', 'D']];
export const railLine = (id) => RAIL_LINKS.findIndex((ends) => ends.includes(id)); // 몇째 줄인가(역이 없으면 -1)
export const RAIL = {
  z: 15.7, // 레일 가운데 줄(섬 안 z)
  head: 4.9, // 레일이 끝나는 곳(기본 좌표 x). 막음대가 선다
  bow: 7, // 바다 한가운데에서 앞으로 휘는 만큼
  y: TOP + 0.16, // 레일 윗면 높이
  rise: 0.7, // 바다 한가운데에서 더 높아지는 만큼
  lift: [0, 3.4], // 줄마다 배가 지나가게 더 들어 올린 만큼
  gauge: 1.0, // 두 레일 사이
  cars: { loco: 3.2, coach: 3.4, cargo: 2.4, gap: 0.35 }, // 기관차, 객차, 짐칸의 길이와 사이
  shore: 17.5, // 이 x(기본 좌표)를 지나면 다리다
};
const railU = (wx) => clamp(wx / 44, -1, 1);
export const railZ = (wx, line = 0) => CENTER[RAIL_LINKS[line][0]][1] + RAIL.z + RAIL.bow * (1 - railU(wx) ** 2) ** 2;
export const railY = (wx, line = 0) => RAIL.y + RAIL.rise * (1 - railU(wx) ** 2) ** 2 + RAIL.lift[line] * sstep(44, 23, Math.abs(wx));
// 레일의 양 끝(세계 x)
export const RAIL_ENDS = [CENTER.A[0] + RAIL.head, CENTER.B[0] - RAIL.head];
// 객차 가운데가 서는 곳(기본 좌표 x). own: 그 지역의 기차가 기다리는 자리(기관차가 바다 쪽), visit: 이웃에서 온 기차가 선 자리(기관차가 막음대 쪽)
const RAIL_STOP = { own: 9.65, visit: 10.45 };
function railOf(id) {
  if (railLine(id) < 0) return null;
  const s = SIDE[id];
  return {
    z: RAIL.z,
    ry: (s * Math.PI) / 2, // 바다 쪽(이웃 지역 쪽)
    side: s,
    head: s * RAIL.head,
    own: s * RAIL_STOP.own,
    visit: s * RAIL_STOP.visit,
    x: s * RAIL_STOP.own,
    platform: { x: s * 8.7, z: 17.55, hx: 3.1, hz: 0.8 },
    house: passSide(id) < 0 ? { x: s * -4.5, z: 15.5, ry: 0 } : { x: s * 0.75, z: 17.3, ry: 0 }, // 대관골과 서귤섬은 그 자리로 트럭 길이 지난다
    sign: { x: s * 5.0, z: 18.1, ry: s * 0.25 },
    stand: [s * 9.4, 17.5],
    road: [
      [s * 4.2, 13.2, s * 4.2, 17.2, 0],
      [s * 4.2, 17.2, s * 7.2, 17.5, 0],
    ],
  };
}

// 산길이 붙는 쪽(섬 안 좌표에서 -1이면 뒤, +1이면 앞)
export const passSide = (id) => (CENTER[id][1] > 0 ? -1 : 1);
// 트럭 타는 곳. z: 그 지역 트럭이 서는 곳, visit: 찾아온 트럭이 서는 곳, stand: 타려고 서는 자리(마을에서 걸어서 닿아야 한다),
// join: 마을 길에서 갈라지는 곳, turn: 흙길이 가운데 줄에 올라서는 곳.
// 대관골(C)은 건물 줄 앞이 트여 있어 산길 쪽 풀밭에 선다.
// 지평들(A)은 뒤쪽 풀밭이 집·작업장 줄과 그 사이 들머리에 선 주민·소품에 막혀 걸어서 닿지 못한다(2026-12-24에 걷는 칸으로 잼).
// 그래서 트럭은 집과 작업장 사이 골목에 서고, 타려고 서는 자리와 팻말은 골목 들머리의 마을 쪽에 둔다. 찾아온 트럭은 골목 뒤 풀밭에 선다.
// 목솜섬(B)은 지평들과, 서귤섬(D)은 대관골과 마을 자리가 같아서 좌우만 뒤집어 쓴다. to: 흙길이 산길이나 다리에 닿는 곳
const TRUCK_SPOT = {
  A: { z: -13.2, visit: -18.6, sign: [-7.6, -8.9], stand: [-5.94, -9.35], join: [-6.0, -8.3], turn: -11.4, to: -23.4 },
  C: { z: 19.5, visit: 24.4, sign: [TRUCK_X + 2.5, 18.0], stand: [TRUCK_X + 1.75, 19.1], join: [-3.0, 8.76], turn: 15.5, to: 23.4 },
};
TRUCK_SPOT.B = { ...TRUCK_SPOT.A, to: BRIDGE.from - CENTER.B[1] };
TRUCK_SPOT.D = { ...TRUCK_SPOT.C, to: BRIDGE.to - CENTER.D[1] };
function truckOf(id) {
  if (!TRUCK_SPOT[id]) return null;
  const k = passSide(id);
  const s = SIDE[id];
  const ry = k > 0 ? 0 : Math.PI; // 산길을 보고 선다
  const spot = TRUCK_SPOT[id];
  return {
    x: s * TRUCK_X,
    z: spot.z,
    ry,
    side: k,
    visit: { x: s * TRUCK_X, z: spot.visit, ry: ry + Math.PI },
    sign: { x: s * spot.sign[0], z: spot.sign[1], ry: k > 0 ? Math.PI : 0 }, // 팻말은 마을 쪽을 본다
    stand: [s * spot.stand[0], spot.stand[1]],
    road: [
      [s * spot.join[0], spot.join[1], s * TRUCK_X, spot.turn, 0],
      [s * TRUCK_X, spot.turn, s * TRUCK_X, spot.to, 0],
    ],
  };
}
// 심지 않고 비워 둘 곳: 트럭 길과 타는 곳, 기차역과 레일, 팻말, 산이 덮는 곳. (주사위 순서를 바꾸지 않으려고 심은 뒤에 골라 뺀다)
export function keepClear(id, lx, lz, pad = 0) {
  const t = truckOf(id);
  const r = railOf(id);
  for (const [x1, z1, x2, z2] of [...(t?.road ?? []), ...(r?.road ?? [])]) {
    const ax = x2 - x1;
    const az = z2 - z1;
    const u = clamp(((lx - x1) * ax + (lz - z1) * az) / Math.max(1e-6, ax * ax + az * az));
    if (Math.hypot(lx - x1 - ax * u, lz - z1 - az * u) < 1.55 + pad) return true;
  }
  for (const stop of [t, r]) if (stop && (Math.hypot(lx - stop.sign.x, lz - stop.sign.z) < 0.7 + pad || Math.hypot(lx - stop.stand[0], lz - stop.stand[1]) < 0.7 + pad)) return true;
  if (r) {
    const gx = r.side * lx; // 기본 좌표
    if (gx > RAIL.head - 1.2 - pad && Math.abs(lz - r.z) < 1.5 + pad) return true; // 레일
    if (Math.abs(lx - r.platform.x) < r.platform.hx + 0.5 + pad && Math.abs(lz - r.platform.z) < r.platform.hz + 1.1 + pad) return true;
    if (Math.abs(lx - r.house.x) < 2.7 + pad && Math.abs(lz - r.house.z) < 1.9 + pad) return true;
  }
  return id === MASSIF.on && massifS(lx, lz + pad) < 0.97;
}

// 새 땅의 자리: 앞(+z)의 선착장에서 광장으로 걸어 들어오고, 가운데에 알림판, 광장을 둘러싸고 빈 땅 여섯 칸(뒤 둘, 옆 둘, 앞쪽 옆 둘). 앞은 선착장과 천막이 있어 비워 둔다
export const LOT = { w: 9, d: 7.5 }; // 새 땅 한 칸의 줄 친 자리(건물 크기 배율을 곱하기 전)
const NEW = {
  plaza: { x: 0, z: 2.6, r: 3.7 },
  board: { x: 0, z: -1.7, ry: 0 },
  slots: [
    { x: -6.9, z: -16.4, ry: 0.08, what: null },
    { x: 6.9, z: -16.4, ry: -0.08, what: null },
    { x: -15.6, z: -5.1, ry: 1.15, what: null },
    { x: 15.6, z: -5.1, ry: -1.15, what: null },
    { x: -14.5, z: 9.2, ry: 1.5, what: null },
    { x: 14.5, z: 9.2, ry: -1.5, what: null },
  ],
  residents: [
    { x: -3.7, z: 0.7, ry: 0.9 },
    { x: 3.8, z: 0.4, ry: -0.9 },
    { x: -5.5, z: 3.6, ry: 1.2 },
    { x: 5.6, z: 3.4, ry: -1.2 },
    { x: -3.2, z: -7.4, ry: 0.3 },
    { x: 3.4, z: -7.2, ry: -0.3 },
    { x: -3.4, z: 12.4, ry: 0.9 },
    { x: 8.8, z: 2.4, ry: -0.9 },
  ],
  paths: [
    [0, 2.6, 2.2, 9.2, 0],
    [2.2, 9.2, 7.2, 16.0, 0],
    [0, 2.6, -4.0, -1.8, 0],
    [-4.0, -1.8, -6.4, -11.4, 0],
    [0, 2.6, 4.0, -1.8, 0],
    [4.0, -1.8, 6.4, -11.4, 0],
    [0, 2.6, -6.4, 1.2, 0],
    [-6.4, 1.2, -11.0, -3.1, 0],
    [0, 2.6, 6.4, 1.2, 0],
    [6.4, 1.2, 11.0, -3.1, 0],
    [0, 2.6, -5.6, 6.8, 0],
    [-5.6, 6.8, -9.6, 8.9, 0],
    [0, 2.6, 5.6, 6.8, 0],
    [5.6, 6.8, 9.6, 8.9, 0],
  ],
  dockPath: [7.2, 16.0],
};
export function layoutOf(id) {
  const s = SIDE[id];
  const [dx, dz] = dockDir(id);
  const baseR = 0.93 * outline(id, dockAngle(id));
  const dock = {
    x: dx * (baseR + DOCK_LEN / 2 - 0.6),
    z: dz * (baseR + DOCK_LEN / 2 - 0.6),
    ry: Math.atan2(dx, dz),
    base: [dx * baseR, dz * baseR],
    tip: [dx * (baseR + DOCK_LEN - 1.4), dz * (baseR + DOCK_LEN - 1.4)],
    dir: [dx, dz],
    half: 1.45,
    from: baseR - 0.8,
    to: baseR + DOCK_LEN - 0.9,
  };
  if (id === 'N') {
    const none = { x: 99, z: 99, ry: 0 };
    const paths = [...NEW.paths, [...NEW.dockPath, ...dock.base, 0]];
    return { id, side: s, theme: THEME.N, plaza: NEW.plaza, workshop: null, houses: [], slots: NEW.slots, board: NEW.board, plot: none, labStand: none, field: { ...none, hx: 0, hz: 0 }, walls: [], residents: NEW.residents, crack: none, paths, dock, truck: null, rail: null };
  }
  const town = townOf(id);
  const paths = [...BASE.paths, ...(town?.paths ?? [])].map(([a, b, c, d2, end = 0]) => [s * a, b, s * c, d2, end]);
  paths.push([s * BASE.dockPath[0], BASE.dockPath[1], dock.base[0], dock.base[1], 0]);
  return {
    id,
    side: s,
    theme: THEME[id],
    plaza: flip(id, BASE.plaza),
    workshop: flip(id, BASE.workshop),
    houses: (town ?? BASE).houses.map((h) => flip(id, h)),
    slots: (town ?? BASE).slots.map((h) => ({ ...flip(id, h), ...(h.stand && { stand: [s * h.stand[0], h.stand[1]] }) })),
    board: flip(id, BASE.board),
    plot: flip(id, BASE.plot),
    labStand: flip(id, BASE.labStand),
    field: flip(id, BASE.field),
    walls: id === 'D' ? groveWalls(s) : [],
    residents: BASE.residents.map((h) => flip(id, h)),
    crack: flip(id, BASE.crack),
    paths,
    dock,
    truck: truckOf(id),
    rail: railOf(id),
  };
}

// 선착장 위인가(바닥 판 위)
export function onDock(dock, lx, lz) {
  const along = lx * dock.dir[0] + lz * dock.dir[1];
  const across = Math.abs(-lx * dock.dir[1] + lz * dock.dir[0]);
  return along > dock.from && along < dock.to && across < dock.half;
}
export function groundY(id, dock, lx, lz) {
  const h = heightAt(id, lx, lz);
  return onDock(dock, lx, lz) ? Math.max(h, DECK) : h;
}

export const toWorld = (id, lx, lz) => [CENTER[id][0] + lx, CENTER[id][1] + lz];
export const toLocal = (id, wx, wz) => [wx - CENTER[id][0], wz - CENTER[id][1]];
export const forward = (ry) => [Math.sin(ry), Math.cos(ry)];

// 배가 다니는 길: 선착장 끝 → 바깥 → 가운데 바다 → 바깥 → 선착장 끝
const MOOR = 2.7; // 선착장 가운데에서 배까지
const seaPoint = (id, out, across) => {
  const dir = dockDir(id);
  const r = 0.93 * outline(id, dockAngle(id)) + DOCK_LEN + out;
  const k = -SIDE[id] * across; // 배는 선착장 뒤쪽(카메라에서 먼 쪽)에 댄다
  return [CENTER[id][0] + dir[0] * r - dir[1] * k, CENTER[id][1] + dir[1] * r + dir[0] * k];
};
// from이 없으면(null) 먼바다에서 새 땅으로 오는 길: 남쪽에서 올라오며 조금 휘어 선착장으로 든다(130m쯤)
export function seaRoute(from, to) {
  if (!from) return [[62, 200], [92, 150], seaPoint(to, 7, 1.2), seaPoint(to, -2.4, MOOR)];
  const a0 = seaPoint(from, -2.4, MOOR);
  const a1 = seaPoint(from, 7, 1.2);
  const b1 = seaPoint(to, 7, 1.2);
  const b0 = seaPoint(to, -2.4, MOOR);
  const mid = [((a1[0] + b1[0]) / 2) * 0.5, (a1[1] + b1[1]) / 2 + 2];
  return [a0, a1, mid, b1, b0];
}
// 배를 매어 두는 자리(선착장 옆, 섬 안 좌표): 0 그 섬의 배, 1 찾아온 배(반대쪽), 2부터는 도우러 온 배.
// 도우러 온 배들은 돛이 겹쳐 보이지 않게 앞뒤로 엇갈려 선다. [선착장 끝에서 바깥으로, 옆으로]
const BERTH = [[-2.4, MOOR], [-1.8, -MOOR], [1.6, 6.2], [2.6, -3.2], [5, 1.6]];
export function mooring(id, slot = 0) {
  const dir = dockDir(id);
  const [wx, wz] = seaPoint(id, ...BERTH[Math.min(slot, BERTH.length - 1)]);
  return { x: wx - CENTER[id][0], z: wz - CENTER[id][1], ry: Math.atan2(dir[0], dir[1]) + (slot === 1 ? Math.PI : 0) };
}

// ── 하늘길: 초대받아 친구 마을에 갈 때 타는 물 위 비행기 ─────────────────────────
// 비행기는 선착장 끝 옆의 물(카메라 쪽. 그 지역 배와 떠돌이 배가 다니지 않는 자리)에 바다를 보고 서 있다.
// sx: 바다가 있는 쪽(+1이면 +x). ry: 바다를 보는 각도(내린 뒤에는 반대로 선착장을 본다)
export function airBerth(id) {
  const [x, z] = seaPoint(id, 0.1, -4.4);
  const sx = Math.sign(dockDir(id)[0]) || 1;
  return { x, z, sx, ry: (sx * Math.PI) / 2 };
}
export const AIR = { taxi: 6, off: 33, touch: 22, cloud: 24 }; // 천천히 나가는 거리, 물에서 뜨는 자리, 내려앉아 미끄러지는 거리(m), 구름이 시작되는 높이
// 길은 둘이다. up: 물 위를 달려 떠올라 북쪽으로 돌며 구름 속까지. down: 구름을 뚫고 나와 네 지역을 내려다보며 내려와 물에 앉는다.
// 구름 속에서 up의 끝에서 down의 처음으로 건너뛴다(하얗게 가려져 보이지 않는다). 남쪽 지역(A·B)에는 남쪽에서, 북쪽 지역(C·D)에는 북쪽에서 내려온다:
// 가까운 두 지역 너머로 먼 두 지역까지 한눈에 들어온다. 점은 [x, 높이, z](세계 좌표, 물 높이가 0)
export function airRoute(from, to) {
  const rise = (d) => (0.27 * d * d) / (d + 6); // 뜬 뒤 간 거리 → 높이
  const a = airBerth(from);
  const up = [0, AIR.taxi, 14, 24, AIR.off].map((d) => [a.x + a.sx * d, 0, a.z]);
  let far = 0;
  const climb = (x, z) => {
    const last = up.at(-1);
    far += Math.hypot(x - last[0], z - last[2]);
    up.push([x, rise(far), z]);
  };
  climb(a.x + a.sx * (AIR.off + 5), a.z);
  for (const deg of [30, 60, 90]) climb(a.x + a.sx * (AIR.off + 5 + 14 * Math.sin((deg * Math.PI) / 180)), a.z - 14 + 14 * Math.cos((deg * Math.PI) / 180)); // 북쪽으로 돈다
  const [ex, , ez] = up.at(-1);
  climb(ex * 0.55 + 2.2, ez - 26);
  climb(5, ez - 60);
  climb(4, ez - 95);

  const b = airBerth(to);
  const nz = Math.sign(CENTER[to][1]) || 1; // 내려오는 쪽(+1 남쪽에서)
  const down = [0, 8, AIR.touch].map((d) => [b.x + b.sx * d, 0, b.z]);
  down.push([b.x + b.sx * (AIR.touch + 7), 1.4, b.z], [b.x + b.sx * (AIR.touch + 14), 3.8, b.z]);
  let back = 0;
  const fall = (x, z) => {
    const last = down.at(-1);
    back += Math.hypot(x - last[0], z - last[2]);
    down.push([x, 3.8 + 0.32 * back, z]);
  };
  for (const deg of [30, 60, 90]) fall(b.x + b.sx * (AIR.touch + 14 + 14 * Math.sin((deg * Math.PI) / 180)), b.z + nz * (14 - 14 * Math.cos((deg * Math.PI) / 180))); // 철길은 이 굽이에서 높이 넘는다
  const [sx, , sz] = down.at(-1);
  for (const [k, d] of [[0.8, 40], [0.5, 82], [0.3, 124], [0.2, 158]]) fall(sx * k, sz + nz * d);
  return { up, down: down.reverse() };
}

// ── 낮은 너울(고화질에서만) ── 물이 정말 오르내린다: 마루는 뾰족하고 골은 넓다. 배와 비행기도 같은 식(swellAt)으로 뜨고 기운다
// [가는 쪽 x, z, 마루 사이 거리(m), 1초에 도는 각, 높이(m)]. 가장 긴 것은 바람(windGust)과 같은 쪽으로 간다
export const SWELL = [[0.87, 0.48, 15, 1.35, 0.23], [0.5, 0.87, 9.4, 1.7, 0.12], [-0.42, 0.91, 6.3, 2.1, 0.06]];
export const SHARP = 1.7; // 1이면 그냥 둥근 물결. 클수록 마루가 뾰족하다
export const swellHeight = (x, z, t) => SWELL.reduce((h, [dx, dz, len, w, a]) => h + a * (2 * (0.5 + 0.5 * Math.sin(((x * dx + z * dz) * Math.PI * 2) / len - t * w)) ** SHARP - 1), 0);
