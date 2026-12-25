// 도시락 싸기의 모형: 나뭇결 탁자, 천 깔개와 젓가락, 도자기 접시, 둥근 나무 도시락과 뚜껑, 반찬 여덟 가지.
// 색은 삽화(art/goods-lunchbox.webp, goods-blanket.webp)에서 쟀다. lite = 가벼운 화면: 모양은 같고 잔 조각만 덜 놓는다.
import { THREE, PAL, MAT, orb, lathe, at, rngOf } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, group } from './hands-kit.mjs';

// ── 잔 조각 도구(hands-care.mjs도 함께 쓴다) ──────────────────────────
const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const [SIDE, UP, FRONT] = [V(1), V(0, 1), V(0, 0, 1)];
const raw = (...lists) => {
  const g = new THREE.BufferGeometry();
  ['position', 'normal', 'color'].forEach((k, i) => g.setAttribute(k, new THREE.Float32BufferAttribute(lists[i], 3)));
  return g;
};
const blend = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
export const ramp = (list, t) => {
  const k = Math.min(list.length - 1.001, Math.max(0, t) * (list.length - 1));
  return blend(list[Math.floor(k)], list[Math.floor(k) + 1], k % 1);
};
// 줄마다 n개씩 놓인 꼭짓점을 네모로 엮는다. tone(줄, 칸) → 색. melt면 칸을 따라 색이 스르르 이어진다(나뭇결)
const weave = (P, N, n, tone, melt = false) => {
  const [pos, nor, col, c] = [[], [], [], [new THREE.Color(), new THREE.Color()]];
  for (let j = 0; (j + 2) * n <= P.length; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      c[0].set(tone(j, i));
      c[1].set(melt ? tone(j, i + 1) : c[0]);
      for (const [k, q] of [[a, 0], [a + n, 0], [a + 1, 1], [a + 1, 1], [a + n, 0], [a + n + 1, 1]]) {
        pos.push(...P[k]);
        nor.push(...N[k]);
        col.push(c[q].r, c[q].g, c[q].b);
      }
    }
  }
  return raw(pos, nor, col);
};
// 색칠: tone(x, y, z, 꼭짓점 번호) → 색. crisp면 면마다 한 색
export function dye(geo, tone, crisp = false) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const P = g.attributes.position;
  const [col, c] = [new Float32Array(P.count * 3), new THREE.Color()];
  for (let i = 0; i < P.count; i++) {
    if (!crisp || i % 3 === 0) c.set(tone(P.getX(i), P.getY(i), P.getZ(i), i));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// 반 알: 바닥이 뚫린 알갱이. 밑동은 어둡고 꼭지는 밝다. lean이면 꼭지가 +z로 눕고, turn은 모서리를 돌려 놓는 칸 수, skip은 빼는 면(눕는 쪽 밑면)
export function nub(n = 6, { lean = 0, dark = 0.72, bright = 1.06, turn = 0, skip = -1 } = {}) {
  const [pos, nor, col] = [[], [], []];
  for (let i = 0; i < n; i++) {
    if (i === skip) continue;
    const [a, b] = [((i + turn) / n) * TAU, ((i + 1 + turn) / n) * TAU];
    for (const [x, y, z, k] of [[0, 1, lean, bright], [Math.cos(b), 0, Math.sin(b), dark], [Math.cos(a), 0, Math.sin(a), dark]]) {
      pos.push(x, y, z);
      nor.push(...(y ? [0, 1, 0] : [x * 0.95, 0.3, z * 0.95]));
      col.push(k, k, k);
    }
  }
  return raw(pos, nor, col);
}
// 같은 알갱이를 수백 번 놓아 한 덩이로(밥알, 빵가루, 털, 바늘땀): [{ at, up, to, s: [옆, 높이, 길이], color }]. soft: 빛을 겉면 쪽으로 받는 정도
export function strew(piece, items, soft = 0) {
  const [P, N, C] = ['position', 'normal', 'color'].map((k) => piece.attributes[k].array);
  const [pos, nor, col] = [0, 1, 2].map(() => new Float32Array(P.length * items.length));
  const [x, z, q, c] = [V(), V(), V(), new THREE.Color()];
  items.forEach(({ at: o, up: y = UP, to = SIDE, s, color }, k) => {
    z.copy(to).addScaledVector(y, -to.dot(y)).normalize();
    x.crossVectors(y, z);
    c.set(color);
    for (let i = 0; i < P.length; i += 3) {
      const e = k * P.length + i;
      q.copy(o).addScaledVector(x, P[i] * s[0]).addScaledVector(y, P[i + 1] * s[1]).addScaledVector(z, P[i + 2] * s[2]).toArray(pos, e);
      q.set(0, 0, 0).addScaledVector(x, N[i] / s[0]).addScaledVector(y, N[i + 1] / s[1]).addScaledVector(z, N[i + 2] / s[2]).normalize().lerp(y, soft).normalize().toArray(nor, e);
      [col[e], col[e + 1], col[e + 2]] = [c.r * C[i], c.g * C[i], c.b * C[i]];
    }
  });
  return raw(pos, nor, col);
}
// 바늘땀: 길([[자리, 위쪽], …])을 따라 고른 간격으로 한 땀씩. cross면 길을 가로지른다
export function stitch(path, { gap = 0.045, size = 0.005, long = 0.32, color = '#F8EACF', cross = false } = {}) {
  const items = [];
  let left = gap / 2;
  for (let i = 1; i < path.length; i++) {
    const [[from], [to, up]] = [path[i - 1], path[i]];
    const d = to.clone().sub(from);
    const len = d.length();
    for (; left < len; left += gap) items.push({ at: from.clone().addScaledVector(d, left / len), up, to: cross ? d.clone().cross(up) : d, s: [size * 1.3, size, gap * long * 1.25], color });
    left -= len;
  }
  return items;
}
export const sew = (items) => strew(nub(4, { turn: 0.5 }), items); // 실 한 땀은 끝이 반듯하다
// 둥근 네모 둘레: [x, z, 바깥 x, 바깥 z, 걸어온 만큼(0~1)]. 첫 자리를 끝에 한 번 더 둔다
export function roundLoop(hw, hd, r, n = 8, side = 3) {
  const corner = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sz], q) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (q + i / n) * (Math.PI / 2);
    return [sx * (hw - r) + Math.cos(a) * r, sz * (hd - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)];
  }));
  const l = corner.flatMap((c, q) => {
    const [a, b] = [c[n], corner[(q + 1) % 4][0]];
    const edge = Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-3 ? side - 1 : 0; // 곧은 변은 나눠 둔다
    return [...c, ...Array.from({ length: edge }, (_, k) => a.map((v, j) => v + ((b[j] - v) * (k + 1)) / side))];
  });
  l.push([...l[0]]);
  let len = 0;
  l.forEach((a, i) => (a[4] = len += i ? Math.hypot(a[0] - l[i - 1][0], a[1] - l[i - 1][1]) : 0));
  l.forEach((a) => (a[4] /= len));
  return l;
}
// 둘레를 따라 단면을 훑는다(통 벽, 칸막이, 달걀말이). shape(줄, 걸어온 만큼) → [바깥으로, 높이]. 줄은 겉을 따라 아래에서 위로
export function skirt(loop, rows, shape, tone, melt = false) {
  const [P, N] = [[], []];
  for (let j = 0; j < rows; j++) {
    for (const [x, z, nx, nz, f] of loop) {
      const [[o, y], a, b] = [shape(j, f), shape(Math.max(0, j - 1), f), shape(Math.min(rows - 1, j + 1), f)];
      const [h, u] = [b[1] - a[1], a[0] - b[0]];
      const l = Math.hypot(h, u) || 1;
      P.push([x + nx * o, y, z + nz * o]);
      N.push([(nx * h) / l, u / l, (nz * h) / l]);
    }
  }
  return weave(P, N, loop.length, (j, i) => tone(j, loop[i][4], i), melt);
}
// 굽은 몸통: 한 평면에 누운 길을 따라 굵기를 바꾸며 훑는다. side = 평면의 옆쪽, rad(몇째 마디 0~1) → [평면 쪽, 옆쪽] 반지름, tone(마디 0~1, 둘레 칸)
export function worm(path, side, n, rad, tone) {
  const [P, N, t, u, m] = [[], [], V(), V(), path.length - 1];
  path.forEach((o, i) => {
    t.subVectors(path[Math.min(i + 1, m)], path[Math.max(i - 1, 0)]).normalize();
    u.crossVectors(side, t).normalize();
    const [a, b] = rad(i / m);
    for (let j = 0; j <= n; j++) {
      const [c, s] = [Math.cos((j / n) * TAU), -Math.sin((j / n) * TAU)];
      P.push(o.clone().addScaledVector(u, c * a).addScaledVector(side, s * b).toArray());
      N.push(V().addScaledVector(u, c * b).addScaledVector(side, s * a).normalize().toArray());
    }
  });
  return weave(P, N, n + 1, (j, i) => tone((j + 0.5) / m, i));
}
// 결이 누운 둥근 네모 판(윗면): 넓은 결 사이에 가늘고 짙은 결. tones의 마지막이 짙은 결의 색이다
export function grainTop(hw, hd, r, y, { rows = 18, cols = 6, tones, seed = 1 }) {
  const rand = rngOf(seed);
  const cut = [0];
  for (let j = 0; j < rows; j++) cut.push(cut[j] + (j % 3 === 1 ? 0.22 : 0.6) + rand() * 0.6);
  const wide = (v) => (Math.abs(v) < hd - r ? hw : hw - r + Math.sqrt(Math.max(0, r * r - (Math.abs(v) - hd + r) ** 2)));
  const ph = rand() * 6;
  const P = cut.flatMap((q) => {
    const v = hd * ((2 * q) / cut[rows] - 1);
    return Array.from({ length: cols + 1 }, (_, i) => {
      const u = (i / cols) * 2 - 1;
      return [wide(v) * u, y, v + Math.sin(u * 2.6 + ph) * hd * 0.07 * (1 - (v / hd) ** 2)];
    });
  });
  const some = () => tones[Math.floor(rand() * (tones.length - 1))];
  const row = cut.map((_, j) => [j % 3 === 1 ? tones.at(-1) : some(), some(), rand() * 6, 3 + rand() * 6]);
  return weave(P, P.map(() => [0, 1, 0]), cols + 1, (j, i) => blend(row[j][0], row[j][1], 0.5 + 0.5 * Math.sin((i / cols) * row[j][3] + row[j][2])), true);
}
// 천으로 맨 나비매듭: 위(+y)를 보고 눕고 꼬리는 앞(+z)으로 늘어진다
export function bowKnot(color, lite = false) {
  const c = (k) => new THREE.Color(color).multiplyScalar(k);
  const [m, n] = lite ? [6, 8] : [10, 16];
  return [-1, 1].flatMap((k) => [
    worm(Array.from({ length: m + 1 }, (_, i) => V(k * (0.012 + (0.165 * i) / m), 0.016 + 0.024 * Math.sin((i / m) * Math.PI), (0.02 * i) / m)), FRONT, n,
      (t) => (t > 0.99 ? [0.004, 0.014] : [0.013 + 0.026 * Math.sin(Math.PI * t ** 1.2), 0.02 + 0.054 * Math.sin(Math.PI * t ** 1.5)]),
      (t, i) => c((i % 4 === 1 && t < 0.62 ? 0.8 : 1) * (0.86 + 0.16 * Math.sin(Math.PI * t)))),
    dye(sheet(2, 7, (u, v) => [k * (0.012 + 0.1 * v) + (u - 0.5) * (0.04 + 0.034 * v), 0.012 + 0.012 * Math.sin(v * 5.5 + k), 0.02 + 0.2 * v - k * (u - 0.5) * 0.03 - (v === 1 ? 0.03 * (1 - Math.abs(2 * u - 1)) : 0)]), (x, y) => c(0.72 + y * 13)),
  ]).concat(p(at(orb(0.034, lite ? 9 : 14, lite ? 6 : 9), 0, 0.022, 0.004, { s: [0.92, 0.8, 1.15] }), color, 0.3, 0.03));
}

// ── 도시락 싸기 ───────────────────────────────────────────────────────
export const DISHES = [['rice', '밥'], ['egg', '달걀말이'], ['cutlet', '돈가스'], ['sausage', '소시지'], ['broccoli', '브로콜리'], ['kimchi', '김치'], ['shrimp', '새우'], ['orange', '귤']];
export const SLOTS = [[-0.33, 0, 1.45, 2.1], [0.1, -0.2, 1, 1], [0.44, -0.2, 1, 1], [0.1, 0.2, 1, 1], [0.44, 0.2, 1, 1]]; // [x, z, 너비 배율, 깊이 배율]
const any = (rand, k = 1) => V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(k);
const pickOf = (list, rand) => list[Math.floor(rand() * list.length)];
// 상추 한 장: 가운데는 연하고 가장자리로 갈수록 짙고 곱슬곱슬하다
const lettuce = (rx, rz, lite, seed = 1, x = 0, z = 0) => {
  const waves = lite ? 7 : 9;
  const ring = [1, 0.84, 0.55, 0];
  return at(dye(sheet(waves * (lite ? 4 : 6), 3, (u, v) => {
    const [a, k] = [u * TAU, ring[Math.round(v * 3)]];
    const r = k * (1 + 0.07 * k * Math.sin(a * waves + seed));
    return [Math.cos(a) * r * rx, 0.006 + k ** 3 * (0.036 + 0.02 * Math.cos(a * waves + seed + Math.sin(a * 3))), Math.sin(a) * r * rz];
  }), (px, py, pz) => ramp(['#E4EBB4', '#C3D67E', '#93B550', '#7DA340', '#A9C766'], Math.hypot(px / rx, pz / rz) * 0.86 + (py - 0.04) * 3)), x, 0, z);
};
const bed2 = (lite) => [lettuce(0.24, 0.18, lite, 1, 0, -0.18), lettuce(0.24, 0.18, lite, 3, 0, 0.18)]; // 큰 칸에는 두 장
// 반찬마다 (가벼운 화면인가, 큰 칸에 담나) → 조각들. 큰 칸에는 늘리지 않고 같은 것을 더 많이 담는다
const FOOD = {
  // 밥알 수백 개를 얹은 언덕, 가운데 노른자와 송송 썬 파
  rice: (lite, big) => {
    const rand = rngOf(8);
    const [hx, hz, high, e] = big ? [0.268, 0.392, 0.1, 3] : [0.16, 0.16, 0.088, 2.3];
    const spot = (a, k) => {
      const f = k * (Math.abs(Math.cos(a)) ** e + Math.abs(Math.sin(a)) ** e) ** (-1 / e);
      return V(Math.cos(a) * f * hx, high * Math.sqrt(Math.max(0, 1 - k ** 3)), Math.sin(a) * f * hz);
    };
    const face = (a, k) => (k < 0.06 ? UP.clone() : spot(a, k - 0.02).sub(spot(a, k)).cross(spot(a + 0.05, k).sub(spot(a, k))).normalize());
    const n = lite ? (big ? 420 : 115) : big ? 720 : 190;
    const grain = Array.from({ length: n }, (_, i) => {
      const [a, k, w] = [i * 2.39996, ((i + 0.5) / n) ** 0.47 * 0.98, 0.9 + rand() * 0.25];
      const up = face(a, k);
      return { at: spot(a, k).addScaledVector(up, -0.002), up: up.add(any(rand, 0.6)).normalize(), to: any(rand), s: [0.0092 * w, 0.0115 * w, 0.0185 * w], color: pickOf(['#FFF7E0', '#FFF2D4', '#FBE9CB', '#FFFBEE'], rand) };
    });
    const y = big ? 0.062 : 0.046;
    const leek = Array.from({ length: big ? 9 : 6 }, (_, i) => {
      const [a, k] = [(i * TAU) / (big ? 9 : 6) + 0.4, big ? 0.55 + (i % 2) * 0.24 : 0.63];
      return { at: spot(a, k).addScaledVector(face(a, k), 0.006), up: face(a, k), to: any(rand), s: [0.0115, 0.008, 0.02], color: '#7F9E48' };
    });
    return [
      dye(sheet(lite ? 16 : 26, 4, (u, v) => spot(u * TAU, 1 - v).toArray()), () => '#E9DCC2'), strew(lite ? nub(4, { dark: 0.9, bright: 1.03 }) : nub(5, { dark: 0.8 }), grain, lite ? 0.75 : 0.35),
      p(at(orb(y, lite ? 14 : 22, lite ? 8 : 12), 0, high + 0.002, 0, { s: [1.08, 0.62, 1] }), '#F29B38', 0.3, 0), flat(at(orb(y * 0.24, 8, 5), -y * 0.36, high + y * 0.55, y * 0.1, { s: [1.5, 0.4, 1] }), '#FFE7BE'),
      strew(nub(8), leek), strew(nub(8), leek.map((q) => ({ ...q, s: [0.0062, 0.0098, 0.0125], color: '#DCE6AC' }))),
    ];
  },
  // 도톰하게 썬 달걀말이: 잘린 면에 노란 켜가 돌돌 말려 들어간다
  egg: (lite, big) => {
    const turns = lite ? 2 : 3;
    const side = lite ? [[-0.008, 0], [0, 0.01], [0, 0.056], [-0.008, 0.066]] : [[-0.01, 0], [0, 0.01], [0.002, 0.034], [0, 0.055], [-0.003, 0.063], [-0.009, 0.066]];
    const m = side.length;
    const roll = [0, 0.7, 1, 1.7, 2, 2.7, 3].slice(0, turns * 2 + 1);
    const slice = skirt(roundLoop(0.1, 0.052, 0.0515, lite ? 3 : 6, 2), m + roll.length,
      (j, f) => (j < m ? side[j] : [Math.max(-0.0515, -0.009 - (0.0425 / turns) * (roll[j - m] + f)), 0.066]),
      (j, f, i) => (j < m - 2 ? ['#DFA93F', '#EDBE50', '#F6CB60', '#F6CB60'][j] : j < m ? '#FFE082' : (j - m) % 2 ? '#CF8C28' : i % 5 ? '#FFDB74' : '#FBD066'));
    const spots = big ? [-0.187, -0.062, 0.063, 0.188].flatMap((x) => [[x, -0.165], [x, 0.165]]) : [[-0.104, 0], [0, 0.012], [0.104, 0]];
    return [...(big ? bed2(lite) : [lettuce(0.163, 0.178, lite, 2, 0, -0.012)]), ...spots.map(([x, z], i) => at(slice.clone(), x, 0.05, z, { rx: 0.42, ry: Math.PI / 2 - 0.2 + (i % 3) * 0.09 }))];
  },
  // 썰어 기대어 놓은 돈가스: 잘린 면은 뽀얀 고기, 둘레는 빵가루가 붙은 튀김옷
  cutlet: (lite, big) => {
    const rand = rngOf(21);
    const [crust, meat] = [['#CB8436', '#C57C31', '#D08B3E', '#C0772E'], ['#F6E2C4', '#F1D8B4', '#F8E8CF']];
    const prof = [[-0.006, 0], [0, 0.008], [0, 0.045], [-0.004, 0.052], [-0.009, 0.053], [-0.013, 0.052], [-0.0365, 0.05]].filter((_, i) => !lite || ![1, 3].includes(i));
    const tip = 0.55;
    const strip = (x, z, len, k) => {
      const loop = roundLoop(len / 2, 0.037, 0.0365, lite ? 3 : 5, lite ? 2 : 4);
      const crumb = Array.from({ length: lite ? 16 : 64 }, () => {
        const [a, b, nx, nz] = loop[Math.floor(rand() * loop.length)];
        const w = 0.6 + rand() * 0.8;
        return { at: V(a + (rand() - 0.5) * 0.02, 0.003 + rand() * 0.046, b), up: V(nx, (rand() - 0.5) * 0.7, nz).normalize(), to: any(rand), s: [0.0075 * w, 0.0085 * w, 0.0095 * w], color: pickOf(['#E9B35E', '#C97F33', '#DB9A48', '#B4682A', '#F0C27A'], rand), under: nz < -0.6 };
      }).filter((q) => !q.under);
      const m = new THREE.Matrix4().makeBasis(FRONT, V(Math.cos(tip), Math.sin(tip), 0), V(-Math.sin(tip), Math.cos(tip), 0)).setPosition(x, 0.044, z);
      return [skirt(loop, prof.length, (j) => prof[j], (j, f, i) => (j < prof.length - 3 ? crust[(i * 7 + j * 3 + k) % 4] : j === prof.length - 3 ? '#DDA55C' : new THREE.Color(meat[(i + k) % 3]).multiplyScalar(lite ? 1.35 : 1))), strew(nub(3, { dark: 0.62, bright: 1.1 }), crumb)].map((g) => g.applyMatrix4(m));
    };
    const cut = big ? [0.2, 0.27, 0.3, 0.31, 0.3, 0.28, 0.22] : [0.2, 0.27, 0.3, 0.28, 0.21];
    return [...(big ? bed2(lite) : [lettuce(0.163, 0.17, lite, 2)]), ...(big ? [-0.172, 0.17] : [0]).flatMap((z, k) => cut.flatMap((len, i) => strip((i - (cut.length - 1) / 2) * 0.0585 - 0.012, z, len, i + k)))];
  },
  // 문어 소시지: 끝이 말려 올라간 다리 일곱과 까만 눈
  sausage: (lite, big) => {
    const one = (x, z, ry) => {
      const eye = [-0.42, 0.42].map((a) => ({ a, up: V(Math.sin(a), 0.12, Math.cos(a)).normalize() }));
      const dot = (r, s, y, color, dx = 0) => eye.map(({ a, up }) => ({ at: V(Math.sin(a + dx) * r, y, Math.cos(a + dx) * r), up, to: UP, s, color }));
      return [
        dye(lathe([[0.018, 0.034], [0.036, 0.04], [0.045, 0.055], [0.0475, 0.078], [0.044, 0.1], [0.033, 0.117], [0.016, 0.1255], [0.001, 0.127]], lite ? 10 : 18), (a, y) => ramp(['#B23A26', '#CF4C34', '#DE6647', '#EE8A66'], (y - 0.034) / 0.093)),
        ...Array.from({ length: 7 }, (_, i) => {
          const q = (i / 7) * TAU + 0.22;
          const m = lite ? 4 : 6;
          const path = Array.from({ length: m + 1 }, (__, j) => {
            const [t, r] = [j / m, 0.03 + (0.056 * j) / m];
            return V(Math.cos(q) * r, 0.056 - 0.044 * Math.sin(Math.min(1, t * 1.6) * 1.571) + 0.065 * Math.max(0, t - 0.6) ** 1.2, Math.sin(q) * r);
          });
          return worm(path, V(-Math.sin(q), 0, Math.cos(q)), lite ? 4 : 7, (t) => (t > 0.99 ? [0.002, 0.003] : [0.0145 - 0.006 * t, 0.018 - 0.008 * t]), (t, k) => (t > 0.8 ? '#F3A78A' : k % 2 ? '#D2523A' : '#C74730'));
        }),
        strew(nub(8, { dark: 0.95 }), dot(0.0435, [0.0125, 0.007, 0.0135], 0.092, '#FFFDF6')), strew(nub(7, { dark: 1 }), dot(0.0475, [0.0075, 0.0055, 0.0088], 0.091, '#2A1712', 0.02)), strew(nub(5, { dark: 1 }), dot(0.0515, [0.0026, 0.003, 0.0026], 0.0945, '#FFFFFF', 0.06)),
        strew(nub(6, { dark: 1 }), [{ at: V(0, 0.077, 0.0465), up: FRONT, to: SIDE, s: [0.0035, 0.003, 0.0085], color: '#8E2A1C' }]),
      ].map((g) => at(g, x, 0.01, z, { ry }));
    };
    const spots = big ? [0, 1, 2, 3].flatMap((i) => [-1, 1].map((k) => [k * 0.105 + (i % 2 ? 0.035 : -0.035), -0.275 + i * 0.183])) : [[-0.083, -0.062], [0.085, -0.052], [0.002, 0.078]];
    return [...(big ? bed2(lite) : [lettuce(0.163, 0.17, lite, 5)]), ...spots.flatMap(([x, z], i) => one(x, z, [0.3, -0.25, 0.05][i % 3]))];
  },
  // 브로콜리: 몽우리 수백 개가 모인 송이, 갈라지는 줄기
  broccoli: (lite, big) => {
    const rand = rngOf(31);
    const stem = (a, b, w) => worm([a, a.clone().lerp(b, 0.5), b], b.x === a.x ? FRONT : b.clone().sub(a).cross(UP).normalize(), lite ? 6 : 9, (t) => [w * (1 + 0.25 * t), w * (1 + 0.25 * t)], (t, i) => (i % 3 ? '#B5CF7E' : '#A2C069'));
    const one = (x, z, r, rx, rz) => {
      const o = V(0, 0.018 + r * 0.36, 0);
      const lobe = [V(0, 1, 0), ...Array.from({ length: 6 }, (_, i) => V(Math.cos(i * 1.047 + x * 9), 0.32 + (i % 2) * 0.2, Math.sin(i * 1.047 + x * 9)).normalize())].map((d) => ({ d, at: o.clone().addScaledVector(d, r * 0.52), r: r * 0.55 }));
      const bud = [];
      for (const q of lobe) {
        const n = lite ? (big ? 10 : 14) : big ? 32 : 46;
        for (let i = 0; i < n; i++) {
          const y = 1 - (2 * (i + 0.5)) / n;
          const d = V(Math.cos(i * 2.4) * Math.sqrt(1 - y * y), y, Math.sin(i * 2.4) * Math.sqrt(1 - y * y));
          const v = q.at.clone().addScaledVector(d, q.r);
          if (d.dot(q.d) < -0.1 || lobe.some((w) => w !== q && w.at.distanceTo(v) < w.r * 0.94)) continue;
          const [k, w] = [0.25 + 0.45 * d.dot(q.d) + 0.4 * d.y + (rand() - 0.5) * 0.25, (lite ? 0.25 : big ? 0.18 : 0.15) * r * (0.85 + rand() * 0.35)];
          bud.push({ at: v, up: d.clone().add(any(rand, 0.4)).normalize(), to: any(rand), s: [w, w * 0.7, w], color: ramp(['#42692B', '#5B8839', '#7DA84D', '#9FC264', '#BCD685'], lite ? 0.35 + k * 0.7 : k) });
        }
      }
      return [
        strew(nub(8), lobe.map((q) => ({ at: q.at, up: q.d, to: any(rand), s: [q.r * 0.96, q.r * 0.96, q.r * 0.96], color: lite ? '#5B8839' : '#3A5C27' }))), strew(nub(lite ? 5 : 6, { dark: 0.84, bright: 1.06 }), bud, 0.8),
        stem(V(), V(0, 0.03, 0), r * 0.27), ...[0.6, 2.7, 4.8].map((a) => stem(V(0, 0.01, 0), V(Math.cos(a) * r * 0.5, 0.018 + r * 0.16, Math.sin(a) * r * 0.5), r * 0.14)),
      ].map((g) => at(g, x, 0.016, z, { rx, rz }));
    };
    const spots = big
      ? [[-0.07, -0.265], [0.1, -0.275], [-0.16, -0.11], [0.01, -0.12], [0.17, -0.11], [-0.07, 0.045], [0.095, 0.04], [-0.14, 0.175], [0.025, 0.2], [0.17, 0.19], [-0.01, 0.32], [0.14, 0.32]].map(([x, z], i) => [x, z, 0.078 + (i % 3) * 0.002, z > 0.1 ? -0.5 : -0.12, (i % 3 - 1) * 0.1])
      : [[-0.08, -0.052, 0.08, -0.12, 0.08], [0.08, -0.038, 0.078, -0.1, -0.1], [0, 0.105, 0.078, -0.62, 0.05]];
    return spots.flatMap((q) => one(...q));
  },
  // 썬 배추김치: 양념한 잎을 켜켜이 포개 썬 덩이. 앞은 하얀 줄기의 썬 면이 층층이 보이고 위는 빨갛게 주름졌다. 고춧가루와 깨
  kimchi: (lite, big) => {
    const rand = rngOf(14);
    const [out, spice] = [[], []];
    const layers = lite ? 4 : 5;
    const leaf = (cx, cy, cz, ry, w, len, k, top) => {
      const [c, s] = [Math.cos(ry), Math.sin(ry)];
      const rows = top && !lite ? [-1, -0.9, -0.7, -0.45, -0.2, 0.05, 0.3, 0.55, 0.76, 0.9, 1] : lite ? [-1, -0.6, 0.1, 0.78, 1] : [-1, -0.7, 0.2, 0.76, 0.9, 1]; // 뒤 → 앞(썬 면)
      const f = (u, v) => {
        const [q, e] = [2 * u - 1, rows[Math.round(v * (rows.length - 1))]];
        const [x, z] = [q * w * 0.5 + 0.006 * q * Math.sin(e * 4 + k * 2), e * len * 0.5 + 0.007 * Math.sin(u * 7 + k)];
        const y = 0.008 * Math.sin(u * 9 + k * 2 + e * 2) + 0.006 * Math.sin(e * 5 + k * 3) - 0.014 * Math.max(0, (Math.abs(q) - 0.7) / 0.3) ** 2 - 0.021 * Math.max(0, (Math.abs(e) - 0.76) / 0.24) ** 2;
        return [cx + x * c + z * s, Math.max(0.006, cy + y), cz - x * s + z * c];
      };
      out.push(dye(sheet(lite ? 5 : top ? 10 : 7, rows.length - 1, f), (x, y, z) => {
        const [q, e] = [((x - cx) * c - (z - cz) * s) / (w * 0.5), ((x - cx) * s + (z - cz) * c) / (len * 0.5)];
        if (e > 0.72) return y - cy < -0.014 ? '#C93F20' : ramp(['#FFF4DC', '#FCE2B8', '#F8C78E'], rand() * 0.8); // 하얀 줄기, 그 아래 켜 사이로 스민 양념
        const rib = Math.exp(-(((q - 0.3 * Math.sin(k)) / 0.3) ** 2)) * Math.max(0, 0.55 + 0.6 * e); // 앞쪽일수록 뚜렷한 흰 줄기
        const t = 0.72 - 0.5 * rib - (y - cy) * 16 + 0.12 * Math.sin(x * 70 + k) * Math.sin(z * 45) + (rand() - 0.5) * 0.14;
        return ramp(['#FFE3B8', '#F9AE6C', '#EA6A35', '#D64320', '#B52C12'], t).lerp(new THREE.Color('#A3A045'), 0.42 * Math.max(0, Math.sin(z * 38 + k * 2)) * Math.max(0, Math.abs(q) - 0.45));
      }));
      return f;
    };
    const cols = big ? 4 : 3;
    for (const [row, z0] of (big ? [-0.18, 0.18] : [0]).entries()) {
      for (let i = 0; i < cols; i++) {
        const side = big ? i === 0 : i !== 1; // 둥근 통과 접시의 가장자리에 닿는 덩이는 짧다
        const [ry, w, len, k] = [(rand() - 0.5) * 0.2, big ? 0.122 : 0.108, (big ? 0.33 : 0.29) * (side ? 0.74 : 1), i * 5 + row * 23];
        let f;
        for (let j = 0; j < layers; j++) f = leaf((i - (cols - 1) / 2) * (big ? 0.12 : 0.104) + (rand() - 0.5) * 0.008, 0.026 + (j * 0.084) / (layers - 1) + (i % 2) * 0.008, z0 * (side ? 0.7 : 1) + (layers - 1 - j) * 0.007 - 0.01, ry + (rand() - 0.5) * 0.06, w, len, k + j, j === layers - 1);
        for (let j = 0; j < (lite ? 9 : 30); j++) {
          const sesame = j % 9 === 4;
          spice.push({ at: V(...f(0.08 + rand() * 0.84, 0.1 + rand() * 0.72)), up: V(rand() - 0.5, 2, rand() - 0.5).normalize(), to: any(rand), s: sesame ? [0.0055, 0.005, 0.0095] : [0.004 + rand() * 0.003, 0.0035, 0.005 + rand() * 0.005], color: sesame ? '#FFF0CE' : pickOf(['#A3200F', '#BF2E14', '#8E1A0C', '#D9481F'], rand) });
        }
      }
    }
    return [...out, strew(nub(4), spice)];
  },
  // 삶은 새우: 마디마다 붉은 띠, 가늘어지는 굽은 몸, 부채 꼬리
  shrimp: (lite, big) => {
    const m = lite ? 13 : 26;
    const one = (x, y, z, ry, rz) => {
      const path = Array.from({ length: m + 1 }, (_, i) => {
        const [t, a] = [i / m, 0.2 + (i / m) * 4.0];
        return V(Math.cos(a) * (0.062 - 0.008 * t), 0.008 * Math.sin(t * 3), Math.sin(a) * (0.062 - 0.008 * t));
      });
      const seg = (t) => (t * 6.5) % 1;
      const fat = (t) => (0.0385 - 0.022 * t) * Math.sqrt(Math.min(1, t * 9 + 0.06)) * (1.1 - 0.16 * seg(t));
      const [end, d] = [path[m], path[m].clone().sub(path[m - 1]).normalize()];
      const away = V(end.x, 0, end.z).normalize();
      const fin = [-0.75, -0.25, 0.25, 0.75].map((a) => ({ at: end.clone().addScaledVector(d, 0.022).addScaledVector(away, a * 0.018), to: d.clone().addScaledVector(away, a), s: [0.011, 0.007, 0.034], color: Math.abs(a) > 0.5 ? '#E4552E' : '#EE7447' }));
      return [
        worm(path, UP, lite ? 7 : 11, (t) => (t > 0.99 ? [0.01, 0.009] : [fat(t), fat(t) * 0.92]), (t, i) => (seg(t) < (lite ? 0.45 : 0.32) ? '#EC7046' : i % 5 === 2 ? '#FFDCC6' : '#FAB792')),
        strew(nub(6, { dark: 0.8 }), fin),
      ].map((g) => at(g, x, y, z, { ry, rz }));
    };
    const spots = big
      ? [[-0.13, 0.05, -0.26, 0.4, 0.1], [0.12, 0.05, -0.25, 2.2, -0.1], [-0.005, 0.066, -0.11, 4.4, 0.05], [-0.14, 0.05, 0.03, 1.4, 0.12], [0.14, 0.055, -0.015, 3.3, -0.12], [0.01, 0.066, 0.135, 0.2, 0], [-0.125, 0.05, 0.27, 5.2, 0.1], [0.125, 0.05, 0.27, 2.6, -0.1]]
      : [[-0.074, 0.05, -0.066, 0.5, 0.12], [0.083, 0.05, -0.038, 2.5, -0.12], [-0.012, 0.062, 0.076, 4.6, 0]];
    return [...(big ? bed2(lite) : [lettuce(0.163, 0.17, lite, 4)]), ...spots.flatMap((q) => one(...q))];
  },
  // 귤: 꼭지가 옴폭한 눌린 공과 껍질 깐 알맹이 몇 쪽
  orange: (lite, big) => {
    const whole = (x, z, r, ry) => {
      const ball = orb(1, lite ? 18 : 30, lite ? 11 : 18);
      const P = ball.attributes.position;
      for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) * 0.84 - 0.13 * Math.exp(-(P.getX(i) ** 2 + P.getZ(i) ** 2) * 14) * Math.sign(P.getY(i)));
      ball.computeVertexNormals();
      const pore = Array.from({ length: lite ? 0 : 60 }, (_, i) => {
        const [y, a] = [0.93 - (1.2 * i) / 60, i * 2.4];
        const c = Math.sqrt(1 - y * y);
        return { at: V(Math.cos(a) * c, y * 0.84, Math.sin(a) * c), up: V(Math.cos(a) * c, y * 1.19, Math.sin(a) * c).normalize(), s: [0.042, 0.014, 0.042], color: i % 2 ? '#FFB347' : '#E98312' };
      });
      const star = Array.from({ length: 5 }, (_, i) => V(Math.cos(i * 1.257), 0, Math.sin(i * 1.257))).map((d) => ({ at: d.clone().multiplyScalar(0.1).setY(0.73), to: d, s: [0.065, 0.05, 0.13], color: '#6D9440' }));
      return [p(ball, '#F7941F', 0.34, 0.03, 1 + Math.round(Math.abs(x) * 99)), strew(nub(4, { dark: 1 }), pore, 0.7), strew(nub(4), star), strew(nub(6), [{ at: V(0, 0.72, 0), s: [0.055, 0.14, 0.055], color: '#A9BE6A' }])].map((g) => at(g, x, r * 0.84 + 0.004, z, { s: r, ry, rz: x * 1.2 }));
    };
    const piece = (x, z, ry, rx = 0.95) => {
      const n = lite ? 6 : 10;
      const path = Array.from({ length: n + 1 }, (_, i) => V(Math.cos((i / n) * Math.PI) * 0.05, Math.sin((i / n) * Math.PI) * 0.034, 0));
      const fat = (t) => Math.sin(Math.PI * Math.min(0.985, Math.max(0.015, t))) ** 0.55;
      return [
        worm(path, FRONT, lite ? 6 : 10, (t) => [0.0245 * fat(t), 0.021 * fat(t)], (t, i) => (i % (lite ? 3 : 5) === 0 ? '#FFE6B8' : (i + Math.round(t * 9)) % 2 ? '#FFC05A' : '#FFB243')),
        strew(nub(4, { dark: 0.95 }), stitch(path.map((v) => [v.clone().multiplyScalar(0.62), V(0, -0.2, 1).normalize()]), { gap: 0.014, size: 0.0035, long: 0.6, color: '#FFF3DC' })),
      ].map((g) => at(at(g, 0, 0, 0, { rx: -rx }), x, 0.022, z, { ry }));
    };
    return big
      ? [bed2(lite), ...[[-0.12, -0.262, 0.092], [0.085, -0.258, 0.092], [-0.015, -0.085, 0.091], [-0.15, 0.075, 0.088], [0.165, -0.06, 0.085]].flatMap((q, i) => whole(...q, i)), ...[[0.05, 0.085, 0.2], [0.16, 0.13, -0.4], [-0.045, 0.175, 0.5, 0.75], [0.08, 0.215, -0.1], [-0.15, 0.235, -0.3], [-0.03, 0.29, 0.3, 1.1], [0.12, 0.315, 0.2]].flatMap((q) => piece(...q))]
      : [...whole(-0.077, -0.05, 0.082, 0), ...whole(0.084, -0.058, 0.078, 1), ...piece(-0.085, 0.088, 0.4), ...piece(0.01, 0.112, -0.1, 0.8), ...piece(0.1, 0.085, -0.45)];
  },
};
const SHINY = ['sausage', 'kimchi', 'shrimp', 'orange']; // 윤기가 도는 반찬
export const food = (name, lite = false, big = false) => {
  const m = mesh(FOOD[name](lite, big), SHINY.includes(name) ? MAT.glossy : MAT.toy);
  if (big) m.geometry.translate(-0.028, 0, 0); // 큰 칸의 한가운데로
  const P = m.geometry.attributes.position;
  for (let i = 0; !big && i < P.count; i++) { // 통의 둥근 구석 칸에 담아도 벽 밖으로 나오지 않게 네 귀를 살짝 당긴다
    const [x, z] = [P.getX(i), P.getZ(i)];
    const far = Math.hypot(Math.abs(x) + 0.12, Math.abs(z) + 0.09) / 0.338;
    if (far > 1) P.setXYZ(i, Math.sign(x) * ((Math.abs(x) + 0.12) / far - 0.12), P.getY(i), Math.sign(z) * ((Math.abs(z) + 0.09) / far - 0.09));
  }
  return m;
};
// 도자기 접시: 굽, 도톰한 입술, 파란 줄 둘
export function dishBowl(name, lite = false) {
  const [w, blue] = ['#FFFCF3', '#6FA8C9'];
  const line = [[0.086, 0, w], [0.1, 0.003, w], [0.098, 0.018, w], [0.15, 0.03, w], [0.187, 0.052, w], [0.193, 0.06, w], [0.188, 0.066, blue], [0.176, 0.06, w], [0.157, 0.047, blue], [0.15, 0.043, w], [0.115, 0.028, w], [0.001, 0.026, w]].filter((_, i) => !lite || ![1, 3, 10].includes(i));
  const plate = dye(lathe(line, lite ? 22 : 34), (x, y, z, i) => line[Math.floor(i / 6) % (line.length - 1)][2], true);
  const f = food(name, lite);
  f.position.y = 0.024;
  f.scale.setScalar(0.92);
  return group(mesh([plate], MAT.glossy), f);
}
const TABLE = ['#CB9258', '#C48A51', '#D19B62', '#BE844C', '#A06B3A'];
export function lunchTable(lite = false) {
  const l = [[-1.5, -0.75], [1.5, -0.75], [-1.5, 0.75], [1.5, 0.75]].map(([x, z]) => p(at(cbox(0.13, 0.7, 0.13, 0.03), x, 0.35, z), PAL.wood[1], 0.2));
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 0.38;
    l.push(p(at(cbox(3.5, 0.1, 0.374, 0.022), 0, 0.75, z), TABLE[(i * 3) % 4], 0.16), at(grainTop(1.74, 0.166, 0.01, 0.8004, { rows: lite ? 6 : 12, cols: lite ? 6 : 12, tones: TABLE, seed: i + 3 }), 0, 0, z));
  }
  return mesh(l);
}
// 깔개(가장자리에 바느질한 천)와 젓가락 한 벌. 두 화면이 같은 모양을 쓴다
export function placemat() {
  const [hw, hd, z0, nu, nv] = [1.0, 0.565, 0.33, 22, 12];
  const lie = (x, z) => 0.809 + 0.003 * Math.sin(x * 6 + z * 4);
  const line = (i, n, h) => (i === 0 ? -h : i === n ? h : -h + 0.085 + ((i - 1) / (n - 2)) * (2 * h - 0.17));
  const cloth = dye(sheet(nu, nv, (u, v) => {
    const [i, j] = [Math.round(u * nu), Math.round(v * nv)];
    const cut = i % nu === 0 && j % nv === 0 ? 0.965 : 1; // 모서리를 조금 둥글린다
    const [x, z] = [line(i, nu, hw) * cut, line(j, nv, hd) * cut];
    return [x + (i % nu ? 0 : 0.004 * Math.sin(z * 17)), i % nu && j % nv ? lie(x, z) : 0.8015, z0 + z + (j % nv ? 0 : 0.004 * Math.sin(x * 13))];
  }), (x, y, z, k) => {
    const [i, j] = [Math.floor(k / 6) % nu, Math.floor(k / 6 / nu)];
    return i === 0 || i === nu - 1 || j === 0 || j === nv - 1 ? '#F8EACF' : (i + j) % 2 ? '#CBDBD2' : '#C2D4CC';
  }, true);
  const [a, b] = [hw - 0.045, hd - 0.045];
  const hem = stitch([[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]].map(([x, z]) => [V(x, 0.807, z0 + z), UP]), { gap: 0.052, size: 0.005, long: 0.3, color: '#D98C78' });
  const dots = [];
  for (let i = 0; i < 15; i++) for (let j = 0; j < 8; j++) {
    const [x, z] = [(i - 7) * 0.124, (j - 3.5) * 0.124 + (i % 2) * 0.06 - 0.03];
    if (Math.abs(x) > 0.6 || Math.abs(z) > 0.38) dots.push({ at: V(x, lie(x, z) + 0.0004, z0 + z), s: [0.013, 0.0016, 0.013], color: '#FBF8EC' });
  }
  const stick = (x, dx) => worm([0, 0.2, 0.4, 0.62, 0.66, 0.7, 0.76, 0.98, 1].map((t) => V(x + dx * (1 - t), 0.846 - 0.018 * t, z0 - 0.36 + t * 0.78)), SIDE, 9, (t) => (t > 0.99 ? [0.006, 0.006] : [0.0085 + 0.0085 * t, 0.0085 + 0.0085 * t]), (t, i) => (t > 0.5 && t < 0.62 ? '#EBC07E' : t > 0.62 && t < 0.7 ? '#B4503A' : i % 3 ? '#8F4E34' : '#7F4129'));
  const long = [-1, -0.97, -0.88, -0.72, -0.6, -0.25, 0.25, 0.6, 0.72, 0.88, 0.97, 1];
  const rest = worm(long.map((t) => V(0.845 + t * 0.085, 0.818 + 0.012 * t * t, z0 - 0.24)), FRONT, 10, (t) => { const k = [0.2, 0.62, 0.92, 1, 1, 1][Math.round(Math.min(t, 1 - t) * 11)]; return [0.017 * k, 0.027 * k]; }, (t) => (Math.abs(Math.abs(t - 0.5) * 11 - 2) < 0.6 ? '#6FA8C9' : '#FFFCF3'));
  return mesh([cloth, sew(hem), strew(nub(8, { dark: 1, bright: 1 }), dots), stick(0.825, -0.012), stick(0.868, 0.012), rest]);
}
// 다섯 칸 도시락. 바닥 가운데가 원점. 나무를 둥글게 휘어 이음띠로 여민 통과 뚜껑
const [BENT, LID] = [['#EDBA84', '#E6B077', '#F2C592', '#D09A62'], ['#FFCD93', '#FBC386', '#FFD7A4', '#E6AF72']]; // 옆면과 윗면(하늘빛을 받아 옅어지므로 조금 진하게)
export function bento(lite = false) {
  const [n, side] = lite ? [6, 2] : [11, 4];
  const thin = (list) => list.filter((_, i) => !lite || i % 2 === 0);
  const tones = (seed) => {
    const rand = rngOf(seed);
    const row = Array.from({ length: 16 }, (_, j) => [j % 3 === 2 ? BENT[3] : BENT[j % 2], pickOf(BENT, rand), rand() * 6]);
    return (j, f) => blend(row[j % 16][0], row[j % 16][1], 0.5 + 0.5 * Math.sin(f * TAU * 3 + row[j % 16][2]));
  };
  const wall = [[-0.02, 0], [-0.004, 0.006], ...thin([0.02, 0.034, 0.044, 0.06, 0.071, 0.088, 0.1, 0.11, 0.127, 0.139, 0.153]).map((y) => [0, y])];
  const rim = thin([[0.008, 0.162], [0.012, 0.174], [0.009, 0.187], [-0.002, 0.197], [-0.017, 0.2], [-0.032, 0.197], [-0.042, 0.187], [-0.043, 0.175], [-0.037, 0.163]]);
  const prof = [...wall, ...rim, [-0.036, 0.11], [-0.036, 0.05]];
  const [bark, edge] = [tones(3), wall.length - 1];
  const rail = [[0, 0.05], [0, 0.082], [0, 0.112], [0, 0.142], [-0.003, 0.155], [-0.0075, 0.1615], [-0.0129, 0.163]];
  const board = (x, z, half, ry) => at(skirt(roundLoop(half, 0.013, 0.0129, 2, lite ? 2 : 4), rail.length, (j) => rail[j], (j, f, i) => (j > 3 ? '#F6CF97' : ['#C48E50', '#D7A364', '#E0AE70', '#E7B87C'][j - (i % 3 === 0 && j ? 1 : 0)])), x, 0, z, { ry });
  const front = 0.455;
  const box = [
    skirt(roundLoop(0.665, front, 0.345, n, side), prof.length, (j) => prof[j], (j, f) => (j < 1 ? '#B57A50' : j < edge ? bark(j, f) : j < edge + rim.length ? (Math.abs(j - edge - rim.length / 2) < rim.length / 4 ? '#FACB94' : '#EFB880') : j < prof.length - 2 ? '#D49D5E' : '#BC8449'), true),
    grainTop(0.645, 0.435, 0.325, 0.055, { rows: lite ? 10 : 20, cols: 5, tones: ['#E8BA7C', '#E2AF6D', '#EBC188', '#C8914F'], seed: 9 }),
    board(-0.078, 0, 0.424, Math.PI / 2), board(0.277, 0, 0.355, 0), board(0.27, 0, 0.424, Math.PI / 2),
    // 이음띠와 까만 못 셋
    p(at(cbox(0.108, 0.136, 0.012, 0.004), 0.2, 0.087, front + 0.002), '#CF9A62', 0.1), flat(at(cbox(0.005, 0.134, 0.006, 0.001), 0.147, 0.087, front + 0.006), '#9C6638'),
    ...[0.047, 0.086, 0.125].map((y) => p(at(cbox(0.036, 0.024, 0.012, 0.005), 0.2, y, front + 0.009), '#5E2C18', 0.3)),
  ];
  // 뚜껑: 휜 테 안에 나뭇결 판. 천 띠로 앞뒤를 감싸 위에서 나비매듭으로 묶는다
  const cap = [[-0.012, 0], [-0.001, 0.004], ...thin([0.012, 0.023, 0.032, 0.045, 0.056]).map((y) => [0, y]), [-0.004, 0.068], [-0.013, 0.076], [-0.026, 0.078], [-0.04, 0.074], [-0.046, 0.066]];
  const [knit, zf] = [tones(8), 0.486];
  const way = [[-zf, -0.163], [-zf, -0.05], [-zf, 0.045], [-zf + 0.006, 0.066], [-zf + 0.022, 0.083], [-0.4, 0.084], [-0.27, 0.078], [-0.14, 0.076], [0, 0.076], [0.14, 0.076], [0.27, 0.078], [0.4, 0.084], [zf - 0.022, 0.083], [zf - 0.006, 0.066], [zf, 0.045], [zf, -0.05], [zf, -0.163]];
  const strap = (u, z, y) => [(u * 2 - 1) * (0.082 + 0.004 * Math.sin(z * 17 + y * 30)), y + (Math.abs(z) < 0.45 ? 0.003 * Math.sin(u * 14 + z * 5) : 0), z + (Math.abs(z) > 0.45 ? Math.sign(z) * 0.003 * Math.sin(u * 12 + y * 20) : 0)];
  const ties = [0.13, 0.87].flatMap((u) => stitch(way.slice(4).map(([z, y], i) => [V(...strap(u, z, y)), i < 9 ? UP : FRONT]), { gap: 0.043, size: 0.0052, long: 0.33, color: '#FFF6E4' }));
  const lid = [
    skirt(roundLoop(0.686, 0.476, 0.366, n, side), cap.length, (j) => cap[j], (j, f) => (j < cap.length - 6 ? knit(j, f) : j < cap.length - 2 ? '#F3BF87' : '#C08748'), true),
    ...[lite ? 0.012 : 0].map((e) => grainTop(0.65 + e, 0.44 + e, 0.33 + e, 0.0675, { rows: lite ? 13 : 26, cols: lite ? 6 : 12, tones: LID, seed: 5 })),
    dye(sheet(lite ? 3 : 7, way.length - 1, (u, v) => { const [z, y] = way[Math.round(v * (way.length - 1))]; return strap(u, z, y); }), (x, y, z) => blend('#E79E8C', '#F2BBA9', 0.5 + 0.5 * Math.sin(x * 60 + z * 9))),
    sew(ties), ...bowKnot('#EDA592', lite).map((g) => at(g, 0, 0.074, 0, { s: 1.25 })),
  ];
  return { box: mesh(box), lid: mesh(lid) };
}
