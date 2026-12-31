// 물건 열두 가지와 손에 드는 연장의 작은 3D 모형.
// buildItem(이름): 바닥 가운데가 원점, 크기는 0.5m 안팎(주민 손, 배 짐칸, 상자 위에 올린다).
// toolParts(이름): 손잡이가 원점이고 위로 서 있는 색칠한 도형 목록(사람 손에 붙인다).
import { THREE, PAL, orb, drum, torus, lathe, at, paint } from '../kit.mjs';
import { cbox, sheet, Bag, finish, TAU } from './parts.mjs';

const p = (geo, color, shade = 0.12) => paint(geo, color, { shade, jitter: 0.012 });
const flat = (geo, color) => paint(geo, color, { shade: 0, jitter: 0 });
const ell = (rx, ry, rz, w = 10, h = 7) => at(orb(1, w, h), 0, 0, 0, { s: [rx, ry, rz] });
const cyl = (r, h, seg = 6, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg);
const W = PAL.wood, METAL = '#AEBBC2', DARK = '#4A4E57';
const C = { red: '#D9534A', yellow: '#F3B92E', sky: '#8CC7E8', blue: '#4C86D9', green: '#5FA24B', pink: '#F2A7BD', white: '#FBF7EF', cream: '#F5ECD7', orange: '#EC7B3C', purple: '#9A6BC2', mint: '#8FD3C1', navy: '#33466B', terracotta: '#C9744F' };

// ── 연장(손잡이가 원점) ───────────────────────────────────────────────
const TOOLS = {
  hammer: () => [
    p(at(drum(0.022, 0.027, 0.44, { seg: 7, bevel: 0.012 }), 0, 0.1, 0), W[0]),
    p(at(cbox(0.21, 0.09, 0.09, 0.022), 0.01, 0.31, 0), '#6B727C', 0.16),
    p(at(cbox(0.05, 0.1, 0.1, 0.02), -0.1, 0.31, 0), '#8B939C', 0.1),
  ],
  broom: (lite) => [
    p(at(cyl(0.02, 1.2, lite ? 5 : 7), 0, 0.0, 0), W[2]),
    p(at(drum(0.06, 0.17, 0.3, { seg: lite ? 6 : 10, bevel: 0.03 }), 0, -0.72, 0, { s: [1, 1, 0.5] }), '#E3BD5E', 0.22),
    p(at(drum(0.068, 0.075, 0.06, { seg: lite ? 6 : 10, bevel: 0.015 }), 0, -0.57, 0, { s: [1, 1, 0.56] }), C.red, 0.06),
    ...(lite ? [-0.07, 0.07] : [-0.1, -0.035, 0.035, 0.1]).map((x) => flat(at(new THREE.BoxGeometry(0.008, 0.2, 0.09), x, -0.76, 0, { rz: -x * 0.9 }), '#C99E44')),
  ],
  scissors: (lite) => [
    ...[1, -1].map((s) => p(at(ell(0.02, 0.14, 0.007, 6, 5), s * 0.022, 0.16, s * 0.004, { rz: -s * 0.2 }), METAL, 0.1)),
    p(at(orb(0.014, 6, 4), 0, 0.05, 0.008), DARK),
    ...[1, -1].map((s) => p(at(torus(0.04, 0.014, lite ? 6 : 10, lite ? 3 : 5), s * 0.045, -0.03, 0, { rz: s * 0.2 }), C.pink, 0.06)),
  ],
  mic: (lite) => [
    p(at(drum(0.024, 0.019, 0.2, { seg: lite ? 6 : 8, bevel: 0.008 }), 0, 0.03, 0), DARK),
    p(at(orb(0.052, lite ? 8 : 10, lite ? 5 : 7), 0, 0.18, 0), '#9BA6AE', 0.2),
    p(at(torus(0.03, 0.01, lite ? 6 : 10, lite ? 3 : 4), 0, 0.135, 0, { rx: Math.PI / 2 }), C.yellow, 0.04),
  ],
  magnifier: (lite) => [
    p(at(lite ? cyl(0.024, 0.19, 5, 0.02) : drum(0.02, 0.024, 0.19, { seg: 7, bevel: 0.01 }), 0, 0.0, 0), W[1]),
    p(at(torus(0.088, 0.017, lite ? 10 : 14, lite ? 4 : 5), 0, 0.2, 0), '#B58A3C', 0.1),
    flat(at(lite ? cyl(0.078, 0.012, 10) : drum(0.078, 0.078, 0.012, { seg: 14, bevel: 0.004 }), 0, 0.2, 0, { rx: Math.PI / 2 }), '#CFF0F4'),
    flat(at(ell(0.012, 0.035, 0.004, 5, 4), -0.03, 0.225, 0.008, { rz: 0.6 }), '#FFFFFF'),
  ],
  // 망원경: 앞으로 갈수록 굵어지는 통 셋, 놋쇠 테, 앞뒤 유리
  telescope: (lite) => {
    const n = lite ? 7 : 14, tube = (r, r2, len, y, color) => p(at(drum(r2, r, len, { seg: n, bevel: 0.006 }), 0, y, 0), color, 0.12);
    return [
      tube(0.034, 0.036, 0.16, -0.06, C.navy), tube(0.044, 0.046, 0.17, 0.09, '#3F5B8C'), tube(0.056, 0.06, 0.17, 0.25, C.navy),
      ...[[0.036, -0.14], [0.045, 0.015], [0.057, 0.17], [0.064, 0.33]].map(([r, y]) => p(at(torus(r, 0.01, n, lite ? 3 : 5), 0, y, 0, { rx: Math.PI / 2 }), '#D8A545', 0.08)),
      flat(at(cyl(0.054, 0.012, n), 0, 0.337, 0), '#CFF0F4'), flat(at(cyl(0.026, 0.012, n), 0, -0.143, 0), '#2B3550'),
      ...(lite ? [] : [0, 1, 2].map((i) => flat(at(orb(0.009, 5, 3), 0.055 * Math.sin(i * 2.1), 0.2 + i * 0.05, 0.055 * Math.cos(i * 2.1)), '#F7D36A'))),
    ];
  },
  notebook: (lite) => [
    p(at(cbox(0.25, 0.32, 0.05, 0.014), 0, 0.12, 0), C.blue, 0.1),
    p(at(cbox(0.23, 0.3, 0.036, 0.008), 0.012, 0.12, 0), C.cream, 0.04),
    p(at(lite ? new THREE.BoxGeometry(0.13, 0.08, 0.008) : cbox(0.13, 0.08, 0.008, 0.004), 0, 0.17, 0.026), C.cream, 0.02),
    ...(lite ? [0.5, 2.5] : [0, 1, 2, 3]).map((i) => p(at(torus(0.014, 0.005, lite ? 5 : 6, lite ? 3 : 4), -0.125, 0.02 + i * 0.066, 0, { ry: Math.PI / 2 }), METAL, 0)),
    p(at(cyl(0.011, 0.2, 6), 0.1, 0.2, 0.04, { }), C.yellow, 0.06),
    flat(at(new THREE.ConeGeometry(0.011, 0.03, 6), 0.1, 0.315, 0.04), '#E9C9A0'),
  ],
  puppy: (lite) => {
    const fur = '#E9CBA2', ear = '#A9744A';
    if (lite) return [
      p(at(ell(0.105, 0.1, 0.125, 8, 5), 0, 0.02, -0.02), fur, 0.14),
      p(at(orb(0.098, 10, 6), 0, 0.16, 0.07), fur, 0.12),
      p(at(ell(0.05, 0.04, 0.045, 6, 4), 0, 0.135, 0.155), '#F6E6CC', 0.06),
      flat(at(orb(0.017, 5, 3), 0, 0.15, 0.198), '#3A2A20'),
      ...[1, -1].map((s) => flat(at(orb(0.016, 5, 3), s * 0.042, 0.185, 0.152), '#2B1A12')),
      ...[1, -1].map((s) => p(at(ell(0.04, 0.075, 0.03, 6, 4), s * 0.095, 0.16, 0.05, { rz: s * 0.35 }), ear, 0.1)),
      ...[1, -1].map((s) => p(at(ell(0.03, 0.04, 0.045, 5, 3), s * 0.05, -0.03, 0.09), '#F6E6CC', 0.06)),
      p(at(ell(0.025, 0.05, 0.025, 5, 3), 0, 0.07, -0.14, { rx: -0.6 }), ear, 0.08),
      p(at(torus(0.07, 0.014, 8, 3), 0, 0.085, 0.045, { rx: Math.PI / 2 - 0.5 }), C.red, 0.04),
    ];
    return [
      p(at(ell(0.105, 0.1, 0.125, 10, 7), 0, 0.02, -0.02), fur, 0.14),
      p(at(orb(0.098, 12, 8), 0, 0.16, 0.07), fur, 0.12),
      p(at(ell(0.05, 0.04, 0.045, 8, 5), 0, 0.135, 0.155), '#F6E6CC', 0.06),
      flat(at(orb(0.017, 6, 4), 0, 0.15, 0.198), '#3A2A20'),
      ...[1, -1].map((s) => flat(at(orb(0.015, 6, 4), s * 0.042, 0.185, 0.152), '#2B1A12')),
      ...[1, -1].map((s) => flat(at(orb(0.006, 4, 3), s * 0.042 - 0.005, 0.191, 0.165), '#FFFFFF')),
      ...[1, -1].map((s) => p(at(ell(0.04, 0.075, 0.03, 7, 5), s * 0.095, 0.16, 0.05, { rz: s * 0.35 }), ear, 0.1)),
      ...[1, -1].map((s) => p(at(ell(0.03, 0.04, 0.045, 6, 4), s * 0.05, -0.03, 0.09), '#F6E6CC', 0.06)),
      p(at(ell(0.025, 0.05, 0.025, 6, 4), 0, 0.07, -0.14, { rx: -0.6 }), ear, 0.08),
      p(at(torus(0.07, 0.014, 10, 4), 0, 0.085, 0.045, { rx: Math.PI / 2 - 0.5 }), C.red, 0.04),
    ];
  },
  mandarin: () => [
    p(at(ell(0.084, 0.07, 0.084, 10, 7), 0, 0.082, 0), '#F7901E', 0.18),
    p(at(cyl(0.008, 0.045, 5), 0.004, 0.17, 0, { rz: -0.2 }), W[3]),
    p(at(ell(0.035, 0.008, 0.02, 6, 4), 0.04, 0.175, 0, { rz: 0.4 }), C.green, 0.06),
  ],
  guitar: (lite) => lite ? [
    p(at(ell(0.155, 0.17, 0.05, 10, 5), 0, -0.1, 0), '#D9A441', 0.16),
    p(at(ell(0.118, 0.13, 0.05, 8, 5), 0, 0.09, 0), '#D9A441', 0.12),
    flat(at(ell(0.05, 0.05, 0.012, 7, 3), 0, 0.02, 0.046), '#3A2A20'),
    p(at(cbox(0.05, 0.4, 0.03, 0.01), 0, 0.36, 0.012), W[3], 0.08),
    p(at(cbox(0.075, 0.11, 0.028, 0.012), 0, 0.6, 0.004), W[1], 0.06),
    flat(at(new THREE.BoxGeometry(0.026, 0.68, 0.004), 0, 0.2, 0.052), '#E9E3D4'),
  ] : [
    p(at(ell(0.155, 0.17, 0.05, 14, 8), 0, -0.1, 0), '#D9A441', 0.16),
    p(at(ell(0.118, 0.13, 0.05, 12, 7), 0, 0.09, 0), '#D9A441', 0.12),
    flat(at(ell(0.05, 0.05, 0.012, 10, 4), 0, 0.02, 0.046), '#3A2A20'),
    p(at(cbox(0.1, 0.03, 0.02, 0.008), 0, -0.15, 0.05), W[3], 0.04),
    p(at(cbox(0.05, 0.4, 0.03, 0.01), 0, 0.36, 0.012), W[3], 0.08),
    p(at(cbox(0.075, 0.11, 0.028, 0.012), 0, 0.6, 0.004), W[1], 0.06),
    ...[1, -1].flatMap((s) => [0.57, 0.63].map((y) => flat(at(orb(0.012, 5, 3), s * 0.046, y, 0.004), C.cream))),
    flat(at(new THREE.BoxGeometry(0.026, 0.68, 0.004), 0, 0.2, 0.052), '#E9E3D4'),
  ],
};
// lite: 사람 손에 붙일 때 쓰는 가벼운 모양
export function toolParts(name, lite = false) {
  return TOOLS[name] ? TOOLS[name](lite) : [];
}

// ── 상자와 물건 ───────────────────────────────────────────────────────
// 나무 상자(위가 열린 궤짝). w×h×d
export function crateParts(w = 0.56, h = 0.34, d = 0.42, { lid = false, seed = 0 } = {}) {
  const list = [];
  const t = 0.035;
  list.push(p(at(cbox(w - 0.03, t, d - 0.03, 0.01), 0, t / 2 + 0.01, 0), W[1], 0.04));
  const rows = h > 0.5 ? 3 : 2;
  for (let i = 0; i < rows; i++) {
    const y = 0.02 + (h - 0.04) * ((i + 0.5) / rows);
    const sh = ((h - 0.04) / rows) * 0.86;
    for (const s of [1, -1]) {
      list.push(p(at(cbox(w, sh, t, 0.012), 0, y, s * (d / 2 - t / 2)), W[(i + seed + (s > 0 ? 0 : 1)) % 3], 0.1));
      list.push(p(at(cbox(t, sh, d - t * 1.2, 0.012), s * (w / 2 - t / 2), y, 0), W[(i + seed + (s > 0 ? 2 : 1)) % 3], 0.1));
    }
  }
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    list.push(p(at(cbox(t * 1.5, h, t * 1.5, 0.012), sx * (w / 2 - t * 0.5), h / 2, sz * (d / 2 - t * 0.5)), W[3], 0.12));
    list.push(flat(at(orb(0.012 * (w / 0.56), 5, 3), sx * (w / 2 - t * 0.5), h * 0.5, sz * (d / 2 + 0.012)), '#5A4634'));
  }
  if (lid) for (let i = 0; i < 3; i++) list.push(p(at(cbox(w + 0.02, t, (d + 0.02) / 3 - 0.012, 0.012), 0, h + t / 2 - 0.004, (i - 1) * ((d + 0.02) / 3)), W[(i + seed) % 3], 0.06));
  return list;
}

const shoe = (color, x, z, ry = 0) => {
  const l = [
    p(at(ell(0.085, 0.07, 0.15, 10, 6), 0, 0.075, 0), color, 0.14),
    p(at(drum(1, 1, 1, { bevel: 0.35, seg: 12 }), 0, 0.025, 0, { s: [0.093, 0.05, 0.16] }), C.white, 0.06),
    p(at(ell(0.05, 0.03, 0.07, 6, 4), 0, 0.132, -0.02), C.white, 0.04),
    p(at(ell(0.06, 0.05, 0.05, 8, 5), 0, 0.1, -0.1), color, 0.08),
    ...[1, -1].flatMap((s) => [-0.01, 0.04].map((zz) => flat(at(new THREE.BoxGeometry(0.012, 0.06, 0.02), s * 0.079, 0.083, zz, { rx: 0.5 }), C.white))),
  ];
  return l.map((g) => at(g, x, 0, z, { ry }));
};

// 조각보 이불 한 겹(삽화 art/goods-blanket.webp). 앞에서 위를 지나 뒤로 둥글게 감싸고 양 끝은 둥글게 여민다.
// 조각마다 폭신하게 부풀고 이은 자리는 골이 진다. rows: 둘레의 어디서 어디까지(0 앞 아래, 1 앞 위, 2 뒤 위, 3 뒤 아래, 4 앞 아래). fine: 물방울무늬와 바늘땀, 가장자리 단
// 가게 진열 한도(buildings.mjs의 show)가 세모 2,900개라 한 채를 1,450개 아래로 둔다(넘으면 한 더미만 놓인다)
const QUILT = ['#F5B0A6', '#FBEBCB', '#A3CFD6', '#F2C27C'];
function quilt({ w, h, d, y, z = 0, rows, seed, fine = false, cols = 4 }) {
  const r = h / 2, run = d / 2 - r, end = h * 0.62, wide = w / cols;
  const skin = (x, s, a, b, lift = 0) => {
    const t = s < 1 ? (s - 0.5) * Math.PI : s < 2 ? Math.PI / 2 : s < 3 ? (s - 1.5) * Math.PI : Math.PI * 1.5;
    const [ny, nz] = [Math.sin(t), Math.cos(t)];
    const mid = s < 1 ? run : s < 2 ? run * (3 - 2 * s) : s < 3 ? -run : run * (2 * s - 7);
    const out = r + lift + h * 0.09 * Math.max(0, Math.sin(Math.PI * ((x / wide + cols / 2) % 1)) * Math.sin((Math.PI * (s - a)) / (b - a))) ** 0.6;
    const k = Math.sqrt(Math.max(0, 1 - (Math.max(0, Math.abs(x) - w / 2 + end) / end) ** 2));
    return [x, y + ny * out * k, z + mid + nz * out * (0.4 + 0.6 * k)];
  };
  // 양 끝 칸은 끝으로 갈수록 촘촘해서 둥글다
  const along = (i, u) => (i === 0 ? -w / 2 + wide * (1 - Math.cos((u * Math.PI) / 2)) : i === cols - 1 ? w / 2 - wide * (1 - Math.sin((u * Math.PI) / 2)) : (i - cols / 2 + u * 0.9998) * wide);
  const l = [];
  rows.forEach(([a, b], j) => {
    for (let i = 0; i < cols; i++) {
      const tone = (i + j * 3 + seed) % 4;
      const at = (u, v, lift = 0) => skin((i - cols / 2 + u) * wide, a + (b - a) * v, a, b, lift);
      l.push(p(sheet(i % (cols - 1) ? (fine ? 3 : 2) : 5, fine ? 3 : 2, (u, v) => skin(along(i, u), a + (b - a) * v, a, b), { flip: true }), QUILT[tone], 0.06));
      if (!fine) continue;
      if (tone % 2 === 0) for (const [u, v] of [[0.3, 0.27], [0.72, 0.36], [0.27, 0.7], [0.68, 0.78]]) {
        const [c, e1, e2] = [at(u, v, 0.0014), at(u + 0.01, v, 0.0014), at(u, v + 0.01, 0.0014)].map((q) => new THREE.Vector3(...q));
        const n = e1.sub(c).cross(e2.sub(c)).normalize();
        const dot = new THREE.CircleGeometry(0.0068, 6);
        dot.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
        l.push(flat(dot.translate(c.x, c.y, c.z), tone ? '#F4FAF3' : '#FFF3E6'));
      }
      if (i) for (let n = 0; n < 5; n++) l.push(flat(sheet(1, 1, (u, v) => at((u - 0.5) * 0.036 + 0.001, (n + 0.22 + v * 0.56) / 5, 0.0012), { flip: true }), '#D9998A'));
    }
  });
  // 옆에서 보면 겹 사이로 속이 보인다: 위아래 면의 양 끝을 막는다
  if (!fine) for (const a of [1, 3]) for (const side of [-1, 1]) {
    l.push(p(sheet(4, 1, (u, v) => skin(side < 0 ? -w / 2 + end * (1 - Math.cos((u * Math.PI) / 2)) : w / 2 - end * (1 - Math.sin((u * Math.PI) / 2)), a + v * 0.9999, a - 9, a + 9), { flip: true }), QUILT[(seed + side + 5) % 4], 0.06));
  }
  if (fine) for (const s of [rows[0][0], rows.at(-1)[1]]) {
    const [, hy, hz] = skin(0, s, s - 1, s + 1e-6);
    l.push(p(at(cyl(0.0095, w - 0.05, 6), 0, hy, hz, { rz: Math.PI / 2 }), '#F2A08F', 0.05));
  }
  return l;
}

const ITEMS = {
  crate: () => crateParts(),
  // 도시락: 칸칸이 담은 밥과 반찬
  lunchbox: () => {
    // 체험에서 싸는 도시락(hands-lunch.mjs)과 같은 둥근 나무 통. 벨트와 가게에 넷까지 놓이게 세모를 725개 아래로 둔다(buildings.mjs의 show)
    const f = (v) => Math.sign(v) * Math.abs(v) ** 0.6;
    const oval = (w, d, y) => (u) => [(w / 2) * f(Math.cos(u * TAU)), y, (d / 2) * f(Math.sin(u * TAU))];
    const band = (a, b, color, shade = 0.05) => p(sheet(18, 1, (u, v) => { const [k, q] = [a(u), b(u)]; return k.map((n, i) => n + (q[i] - n) * v); }), color, shade);
    const l = [
      band(oval(0.52, 0.38, 0), oval(0.535, 0.395, 0.06), '#D7A86C'), band(oval(0.53, 0.39, 0.06), oval(0.545, 0.405, 0.136), '#E7C088'),
      band(oval(0.545, 0.405, 0.136), oval(0.5, 0.36, 0.138), '#F6DDB0', 0), band(oval(0.5, 0.36, 0.138), oval(0.49, 0.35, 0.04), '#C9975C'), band(oval(0.49, 0.35, 0.04), oval(0.001, 0.001, 0.04), '#D9AE74', 0),
      flat(at(new THREE.PlaneGeometry(0.05, 0.075), 0.12, 0.068, 0.2025), '#B98549'), ...[0.046, 0.068, 0.09].map((y) => flat(at(new THREE.PlaneGeometry(0.02, 0.012), 0.12, y, 0.2045), '#3B2A22')),
      p(at(new THREE.BoxGeometry(0.014, 0.085, 0.34), 0.015, 0.088, 0), '#E7C088', 0), p(at(new THREE.BoxGeometry(0.225, 0.085, 0.014), 0.128, 0.088, 0), '#E7C088', 0),
      p(at(ell(0.112, 0.06, 0.158, 9, 5), -0.108, 0.105, 0), '#FFFDF4', 0.05), p(at(ell(0.03, 0.014, 0.03, 6, 3), -0.108, 0.166, 0), '#F2A02E', 0.05),
      ...[-0.086, 0.086].map((z) => p(at(ell(0.105, 0.03, 0.075, 6, 3), 0.128, 0.09, z), '#8CC063', 0.1)),
    ];
    for (const [x, z] of [[-0.17, -0.07], [-0.05, 0.08], [-0.07, -0.1], [-0.16, 0.07]]) l.push(flat(at(new THREE.CircleGeometry(0.008, 5), x, 0.158, z, { rx: -Math.PI / 2 }), '#5FA24B'));
    for (const x of [0.066, 0.128, 0.19]) l.push(p(at(cyl(0.032, 0.09, 7), x, 0.128, -0.086, { rx: 1.25 }), '#F7CF57', 0.08), flat(at(new THREE.RingGeometry(0.012, 0.018, 6, 1), x, 0.143, -0.042, { rx: -0.32 }), '#D99A2B'));
    for (const [x, z] of [[0.068, 0.062], [0.1, 0.115], [0.055, 0.12]]) l.push(p(at(orb(0.03, 5, 3), x, 0.142, z), '#4E9440', 0.2), p(at(orb(0.021, 4, 3), x + 0.018, 0.155, z - 0.008), '#6DB054', 0.16));
    for (const [x, z] of [[0.165, 0.06], [0.195, 0.112]]) l.push(p(at(ell(0.024, 0.032, 0.024, 6, 4), x, 0.15, z), '#DB5A48', 0.14), ...[-1, 1].map((k) => flat(at(new THREE.PlaneGeometry(0.009, 0.011), x + k * 0.009, 0.158, z + 0.0255), '#2B1D18')));
    return l;
  },
  // 운동화 한 켤레
  sneakers: () => [...shoe(C.sky, -0.1, 0.01, 0.22), ...shoe(C.sky, 0.1, -0.03, -0.12)],
  // 포근한 이불: 세 겹으로 접고 한 자락을 앞으로 덮은 조각보 이불
  blanket: () => [
    ...quilt({ w: 0.5, h: 0.115, d: 0.36, y: 0.058, rows: [[0, 0.5], [0.5, 1], [2, 2.5], [2.5, 3]], seed: 0 }),
    ...quilt({ w: 0.485, h: 0.11, d: 0.352, y: 0.163, z: 0.004, rows: [[0, 0.5], [0.5, 1], [2, 2.5], [2.5, 3]], seed: 5 }),
    ...quilt({ w: 0.475, h: 0.1, d: 0.34, y: 0.262, rows: [[0, 0.5], [1.2, 2], [2, 2.5], [2.5, 3]], seed: 2 }),
    ...quilt({ w: 0.49, h: 0.134, d: 0.372, y: 0.26, z: 0.004, rows: [[0.3, 0.66], [0.66, 1], [1, 1.36]], seed: 3, fine: true }),
  ],
  // 보드게임: 판, 말 둘, 주사위
  boardgame: () => {
    const l = [p(at(cbox(0.5, 0.045, 0.5, 0.018), 0, 0.023, 0), W[1], 0.06)];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) l.push(flat(at(cbox(0.105, 0.016, 0.105, 0.006), -0.165 + i * 0.11, 0.05, -0.165 + j * 0.11), (i + j) % 2 ? C.cream : C.mint));
    for (const [x, z, c] of [[-0.11, 0.06, C.red], [0.11, -0.05, C.blue]]) {
      l.push(p(at(new THREE.ConeGeometry(0.045, 0.13, 10), x, 0.12, z), c, 0.14), p(at(orb(0.036, 8, 6), x, 0.2, z), c, 0.08));
    }
    l.push(p(at(cbox(0.085, 0.085, 0.085, 0.02), 0.13, 0.1, 0.13, { ry: 0.5 }), C.white, 0.06));
    for (const [x, z] of [[-0.018, -0.018], [0.018, 0.018], [0, 0]]) l.push(flat(at(orb(0.01, 5, 3), 0.13 + x, 0.144, 0.13 + z), '#2C2622'));
    return l;
  },
  // 그림책: 두툼한 책 한 권과 표지 그림
  picturebook: () => {
    const l = [p(at(cbox(0.4, 0.07, 0.5, 0.016), 0, 0.045, 0, { }), C.blue, 0.08), p(at(cbox(0.37, 0.05, 0.47, 0.008), 0.012, 0.045, 0), C.cream, 0.02)];
    l.push(p(at(cbox(0.4, 0.014, 0.5, 0.006), 0, 0.083, 0), C.blue, 0.04));
    l.push(flat(at(ell(0.075, 0.012, 0.075, 12, 3), 0.06, 0.092, -0.08), C.yellow));
    l.push(flat(at(ell(0.17, 0.014, 0.1, 12, 3), -0.02, 0.09, 0.13), '#79B857'));
    l.push(flat(at(ell(0.06, 0.012, 0.035, 8, 3), -0.1, 0.092, -0.12), C.white));
    l.push(p(at(cbox(0.05, 0.012, 0.16, 0.004), 0.14, 0.096, 0.2), C.red, 0));
    return l.map((g) => at(g, 0, 0, 0, { rz: 0, ry: -0.25 }));
  },
  // 자전거 헬멧
  helmet: () => {
    const l = [];
    const dome = new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI * 0.56);
    l.push(p(at(dome, 0, 0.1, 0, { s: [0.21, 0.2, 0.26] }), C.red, 0.16));
    for (const x of [-0.09, 0, 0.09]) l.push(p(at(ell(0.025, 0.03, 0.15, 6, 5), x, 0.27 - Math.abs(x) * 0.3, -0.01), C.white, 0.04));
    l.push(p(at(ell(0.15, 0.018, 0.08, 10, 3), 0, 0.085, 0.24, { rx: 0.25 }), '#3A3F4C', 0.04));
    l.push(p(at(torus(0.2, 0.022, 14, 5), 0, 0.07, 0, { rx: Math.PI / 2, s: [1, 1, 1.24] }), '#3A3F4C', 0.04));
    l.push(p(at(torus(0.13, 0.012, 10, 4, Math.PI), 0, 0.06, -0.02, { rz: Math.PI, ry: Math.PI / 2 }), '#3A3F4C', 0));
    return l;
  },
  // 비누: 받침 위의 비누와 방울
  soap: () => ({
    solid: [
      p(at(cbox(0.42, 0.04, 0.3, 0.018), 0, 0.02, 0), '#8FD3C1', 0.06),
      p(at(cbox(0.3, 0.12, 0.2, 0.05), 0, 0.1, 0, { ry: 0.15 }), C.pink, 0.14),
      p(at(cbox(0.16, 0.012, 0.09, 0.005), 0, 0.16, 0, { ry: 0.15 }), '#F7C2D2', 0),
    ],
    shiny: [[0.15, 0.2, 0.06, 0.06], [0.2, 0.3, -0.02, 0.042], [0.08, 0.3, 0.1, 0.034], [-0.17, 0.12, 0.1, 0.045], [-0.1, 0.22, -0.08, 0.03]].map(([x, y, z, r]) => flat(at(orb(r, 8, 6), x, y, z), '#EAF7FF')),
  }),
  // 티셔츠: 반듯하게 갠 옷
  tshirt: () => {
    const l = [p(at(cbox(0.36, 0.06, 0.44, 0.026), 0, 0.035, 0.02), C.yellow, 0.1)];
    for (const s of [1, -1]) l.push(p(at(cbox(0.2, 0.055, 0.16, 0.024), s * 0.22, 0.033, -0.12, { ry: s * 0.5 }), C.yellow, 0.1));
    l.push(p(at(torus(0.07, 0.02, 10, 5), 0, 0.052, -0.17, { rx: Math.PI / 2 }), '#DDA21F', 0.04));
    // 가슴의 하트
    for (const s of [1, -1]) l.push(flat(at(ell(0.04, 0.012, 0.04, 8, 3), s * 0.028, 0.07, 0.0), C.red));
    l.push(flat(at(new THREE.ConeGeometry(0.062, 0.07, 4), 0, 0.068, 0.05, { rx: Math.PI / 2, ry: Math.PI / 4, s: [1, 0.2, 1] }), C.red));
    return l;
  },
  // 캠핑 의자: 엇갈린 다리와 천 자리
  campchair: () => {
    const l = [];
    const rodAt = (a, b, r = 0.014) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const g = new THREE.CylinderGeometry(r, r, dir.length(), 6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      return p(g, '#8B939C', 0.06);
    };
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const s of [1, -1]) {
      l.push(rodAt(v(s * 0.2, 0, 0.17), v(s * 0.2, 0.3, -0.15)), rodAt(v(s * 0.2, 0, -0.17), v(s * 0.2, 0.3, 0.17)));
      l.push(rodAt(v(s * 0.2, 0.3, -0.15), v(s * 0.2, 0.62, -0.22)));
      l.push(p(at(cbox(0.035, 0.03, 0.34, 0.012), s * 0.2, 0.37, 0.02), W[1], 0.04));
    }
    l.push(p(at(cbox(0.4, 0.035, 0.34, 0.014), 0, 0.285, 0.01, { rx: 0.06 }), C.green, 0.08));
    l.push(p(at(cbox(0.4, 0.26, 0.03, 0.014), 0, 0.5, -0.2, { rx: -0.2 }), C.green, 0.12));
    l.push(p(at(cbox(0.4, 0.05, 0.034, 0.012), 0, 0.53, -0.203, { rx: -0.2 }), C.cream, 0.02));
    return l;
  },
  // 꽃 화분
  flowerpot: () => {
    const l = [p(lathe([[0.001, 0], [0.11, 0], [0.125, 0.02], [0.165, 0.2], [0.185, 0.21], [0.19, 0.255], [0.165, 0.265], [0.15, 0.24], [0.001, 0.235]], 12), C.terracotta, 0.16)];
    l.push(p(at(ell(0.15, 0.03, 0.15, 10, 4), 0, 0.235, 0), '#6F4526', 0.04));
    l.push(p(at(new THREE.CylinderGeometry(0.014, 0.018, 0.24, 6), 0, 0.36, 0, { rz: 0.06 }), '#4C8F43', 0.1));
    for (const s of [1, -1]) l.push(p(at(ell(0.075, 0.012, 0.04, 8, 4), s * 0.07, 0.33 + (s > 0 ? 0.03 : 0), 0, { rz: s * 0.5 }), '#5FA24B', 0.08));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      l.push(p(at(ell(0.05, 0.05, 0.02, 7, 4), -0.014 + Math.cos(a) * 0.062, 0.5 + Math.sin(a) * 0.062, 0.012), i % 2 ? '#F4A9C4' : '#EE93B4', 0.08));
    }
    l.push(p(at(ell(0.042, 0.042, 0.03, 8, 5), -0.014, 0.5, 0.022), C.yellow, 0.06));
    return l.map((g) => at(g, 0, 0, 0, { rx: 0 }));
  },
  // 자전거
  bicycle: () => {
    const l = [];
    const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
    const rodAt = (a, b, r, color) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const g = new THREE.CylinderGeometry(r, r, dir.length(), 6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      return p(g, color, 0.06);
    };
    for (const x of [-0.19, 0.19]) {
      l.push(p(at(torus(0.125, 0.022, 16, 5), x, 0.147, 0), '#3A3F4C', 0.04));
      l.push(p(at(torus(0.1, 0.008, 12, 4), x, 0.147, 0), METAL, 0));
      l.push(p(at(drum(0.022, 0.022, 0.05, { seg: 6, bevel: 0.008 }), x, 0.147, 0, { rx: Math.PI / 2 }), METAL, 0));
      for (let i = 0; i < 3; i++) l.push(flat(at(new THREE.BoxGeometry(0.2, 0.008, 0.008), x, 0.147, 0, { rz: (i / 3) * Math.PI }), METAL));
    }
    const R = C.red;
    const seat = v(-0.07, 0.36), head = v(0.13, 0.36), crank = v(-0.02, 0.155), rear = v(-0.19, 0.147), front = v(0.19, 0.147);
    l.push(rodAt(seat, head, 0.016, R), rodAt(seat, crank, 0.016, R), rodAt(head, crank, 0.016, R), rodAt(seat, rear, 0.012, R), rodAt(crank, rear, 0.012, R), rodAt(head, front, 0.014, R));
    l.push(rodAt(seat, v(-0.085, 0.42), 0.011, METAL), rodAt(head, v(0.12, 0.45), 0.011, METAL));
    l.push(p(at(ell(0.065, 0.02, 0.035, 8, 4), -0.095, 0.43, 0), '#3A2A20', 0.04));
    l.push(rodAt(v(0.12, 0.45, -0.1), v(0.12, 0.45, 0.1), 0.012, METAL));
    for (const s of [1, -1]) l.push(p(at(ell(0.016, 0.016, 0.03, 6, 4), 0.12, 0.45, s * 0.1), '#3A2A20', 0));
    l.push(p(at(drum(0.03, 0.03, 0.02, { seg: 8, bevel: 0.005 }), crank.x, crank.y, 0, { rx: Math.PI / 2 }), METAL, 0));
    return l;
  },
  // 강아지 장난감: 뼈다귀와 공
  dogtoy: () => {
    const l = [];
    const bone = '#F6EBD2';
    l.push(p(at(drum(0.04, 0.04, 0.26, { seg: 8, bevel: 0.02 }), -0.04, 0.07, 0.03, { rz: Math.PI / 2, ry: 0.3 }), bone, 0.08));
    for (const sx of [1, -1]) for (const sz of [1, -1]) l.push(p(at(orb(0.055, 8, 6), -0.04 + sx * 0.135 * Math.cos(0.3) + sz * 0.035 * Math.sin(0.3), 0.07, 0.03 - sx * 0.135 * Math.sin(0.3) + sz * 0.036 * Math.cos(0.3)), bone, 0.08));
    l.push(p(at(orb(0.085, 10, 7), 0.14, 0.085, -0.1), C.red, 0.16));
    l.push(p(at(torus(0.078, 0.014, 12, 4), 0.14, 0.085, -0.1, { rx: Math.PI / 2 - 0.4 }), C.yellow, 0));
    return l;
  },
};

// ── 직업 표시(작업장 간판, 선생님 화면 등에 쓸 수 있게) ─────────────────
const lift = (parts, y, s = 1, opts = {}) => parts.map((g) => at(g, 0, y, 0, { s, ...opts }));
const JOBS = {
  farmer: () => {
    const l = [p(lathe([[0.001, 0], [0.14, 0], [0.16, 0.02], [0.21, 0.16], [0.225, 0.17], [0.2, 0.18], [0.001, 0.12]], 12), '#C99A5B', 0.16)];
    for (let i = 0; i < 4; i++) l.push(p(at(torus(0.16 + i * 0.014, 0.012, 12, 4), 0, 0.03 + i * 0.04, 0, { rx: Math.PI / 2 }), '#B5803F', 0));
    for (const [x, z, y] of [[-0.08, 0.04, 0.16], [0.08, 0.05, 0.16], [0, -0.08, 0.16], [0.0, 0.02, 0.25]]) for (const g of TOOLS.mandarin()) l.push(at(g, x, y - 0.03, z, { s: 1.05 }));
    return l;
  },
  doctor: () => [
    p(at(drum(0.24, 0.24, 0.07, { seg: 16, bevel: 0.025 }), 0, 0.25, 0, { rx: Math.PI / 2 }), C.white, 0.08),
    p(at(cbox(0.3, 0.1, 0.12, 0.02), 0, 0.25, 0), '#3C9160', 0.04), // 십자는 앞뒤로 다 보이게 (상자로 날아갈 때 빙글 돈다)
    p(at(cbox(0.1, 0.3, 0.12, 0.02), 0, 0.25, 0), '#3C9160', 0.04),
  ],
  builder: () => lift(TOOLS.hammer(), 0.14, 1.15, { rz: -0.5 }),
  musician: () => lift(TOOLS.guitar(), 0.3, 0.62, { rz: -0.35 }),
  author: () => lift(TOOLS.notebook(), 0.02, 1.3, { rx: -0.25 }),
  lifeguard: () => [
    p(at(torus(0.17, 0.075, 16, 7), 0, 0.075, 0, { rx: Math.PI / 2 }), C.red, 0.14),
    ...[0, 1, 2, 3].map((i) => { const b = torus(0.17, 0.079, 3, 7, 0.4); b.rotateZ(i * (Math.PI / 2) + 0.3); return p(at(b, 0, 0.075, 0, { rx: Math.PI / 2 }), C.white, 0.08); }),
  ],
  cleaner: () => lift(TOOLS.broom(), 0.36, 0.42, { rz: -0.4 }),
  hairdresser: () => lift(TOOLS.scissors(), 0.14, 1.5, { rz: 0.3 }),
  festival: () => lift(TOOLS.mic(), 0.12, 1.7, { rz: -0.45 }),
  scientist: () => lift(TOOLS.telescope(), 0.2, 1.15, { rz: -0.6 }),
  busdriver: () => {
    const l = [p(at(cbox(0.5, 0.24, 0.24, 0.05), 0, 0.2, 0), C.yellow, 0.12), p(at(cbox(0.46, 0.04, 0.21, 0.016), 0, 0.33, 0), '#F7D36A', 0.02)];
    for (const s of [1, -1]) {
      for (const x of [-0.15, -0.03, 0.09]) l.push(flat(at(cbox(0.095, 0.085, 0.012, 0.01), x, 0.24, s * 0.121), '#BFE6F2'));
      for (const x of [-0.15, 0.14]) l.push(p(at(drum(0.06, 0.06, 0.05, { seg: 10, bevel: 0.015 }), x, 0.06, s * 0.105, { rx: Math.PI / 2 }), '#3A3F4C', 0.04));
    }
    l.push(flat(at(cbox(0.012, 0.1, 0.19, 0.008), 0.251, 0.24, 0), '#BFE6F2'), p(at(cbox(0.03, 0.04, 0.22, 0.012), 0.25, 0.1, 0), '#8B939C', 0));
    return l;
  },
};

export const ITEM_NAMES = ['lunchbox', 'sneakers', 'blanket', 'boardgame', 'picturebook', 'helmet', 'soap', 'tshirt', 'campchair', 'flowerpot', 'bicycle', 'dogtoy'];
export const JOB_NAMES = Object.keys(JOBS);
export const ICON_NAMES = [...ITEM_NAMES, 'crate', ...JOB_NAMES];

// 색칠한 도형 묶음을 돌려준다(다른 모델에 끼워 넣을 때 쓴다). 물건이 아니면 직업 표시, 그것도 아니면 상자.
export function itemBag(name) {
  const made = (ITEMS[name] ?? JOBS[name] ?? ITEMS.crate)();
  const bag = new Bag();
  if (Array.isArray(made)) bag.add('solid', made);
  else for (const kind of Object.keys(made)) bag.add(kind, made[kind]);
  return bag;
}

export function buildItem(iconName) {
  const name = ITEMS[iconName] || JOBS[iconName] ? iconName : 'crate';
  const group = finish(`item:${name}`, () => ({ bag: itemBag(name), data: { name, anchor: 0.7 } }));
  return group;
}
