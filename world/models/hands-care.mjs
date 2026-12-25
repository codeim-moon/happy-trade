// 곰 인형 진찰의 모형: 봉제 곰 인형, 둥근 머리판 침대와 조각 이불, 진찰 도구 셋.
// 이불 색은 삽화(art/goods-blanket.webp), 청진기 색은 의사 삽화(art/person-doctor.webp)에서 쟀다. lite = 가벼운 화면: 털과 바늘땀을 덜 심는다.
import { THREE, MAT, orb, lathe, at, rngOf } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, group } from './hands-kit.mjs';
import { strew, nub, worm, skirt, roundLoop, grainTop, dye, ramp, stitch, sew, bowKnot } from './hands-lunch.mjs';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const [SIDE, UP, FRONT] = [V(1), V(0, 1), V(0, 0, 1)];
const [PINK, SKY, CREAM, OCHRE, HEM, THREAD] = ['#FFCBB8', '#CFE6DE', '#FFF5E0', '#FFDDA2', '#FBDDBF', '#CF9684'];

// ── 곰 인형 진찰 ──────────────────────────────────────────────────────
export const TEDDY = { heart: [0, 0.84, 0.4], head: [0.1, 1.56, 0.4], foot: [0.27, 0.6, 0.8] }; // 살펴볼 곳
const [FUR, CLOTH, YARN] = [['#D29C64', '#D8A56D', '#CD965E'], '#F6E2C0', '#35211A'];

// 부위 하나 = 늘리고 기울인 공. on(방향) → 겉면 자리와 바깥쪽, loc(자리) → 부위 안에서 잰 자리(속이면 길이가 1보다 작다), front(x, y) → 앞에서 본 겉면
export const part = (c, r, rz = 0) => {
  const [o, s, q] = [V(...c), V(...r), new THREE.Quaternion().setFromAxisAngle(FRONT, rz)];
  const inv = q.clone().invert();
  const on = (d) => ({ at: d.clone().multiply(s).applyQuaternion(q).add(o), up: d.clone().divide(s).applyQuaternion(q).normalize() });
  const loc = (v) => v.clone().sub(o).applyQuaternion(inv).divide(s);
  return {
    s, on, loc,
    side: SIDE.clone().applyQuaternion(q),
    has: (v, k = 1) => loc(v).lengthSq() < k * k,
    front: (x, y, lift = 0) => {
      const [a, b] = [(x - c[0]) / r[0], (y - c[1]) / r[1]];
      const e = on(V(a, b, Math.sqrt(Math.max(0.01, 1 - a * a - b * b))));
      e.at.addScaledVector(e.up, lift);
      return e;
    },
    ball: (w, h) => at(orb(1, w, h), ...c, { rz, s: r }),
  };
};
const pair = (make) => [-1, 1].map(make);
const BODY = part([0, 0.82, 0], [0.38, 0.403, 0.335]);
const BELLY = part([0, 0.79, 0.165], [0.257, 0.284, 0.222]);
const HEAD = part([0, 1.4, 0], [0.402, 0.355, 0.35]);
const SNOUT = part([0, 1.29, 0.27], [0.19, 0.14, 0.128]);
const EARS = pair((k) => part([k * 0.3, 1.7, -0.02], [0.148, 0.148, 0.088]));
const INNER = pair((k) => part([k * 0.3, 1.692, 0.052], [0.092, 0.092, 0.044]));
const ARMS = pair((k) => part([k * 0.42, 0.86, 0.1], [0.135, 0.25, 0.135], k * 0.6));
const LEGS = pair((k) => part([k * 0.26, 0.55, 0.36], [0.158, 0.152, 0.289]));
const FEET = pair((k) => part([k * 0.27, 0.58, 0.68], [0.155, 0.176, 0.096]));
const SOLES = pair((k) => part([k * 0.27, 0.58, 0.745], [0.116, 0.136, 0.046]));
const EYES = pair((k) => HEAD.front(k * 0.153, 1.425));
const CHEEKS = pair((k) => HEAD.front(k * 0.245, 1.325).at);

// 털: 겉면을 고르게 나눈 자리마다 뽀글한 잔 덩이 하나씩. 이웃한 털끼리 함께 굽이친다. 다른 부위 속에 묻힌 자리와 카메라가 못 보는 뒤쪽은 뺀다
// bare(자리) → 길이(0이면 비운다), tint(자리) → [색, 섞는 정도]
export function fur(o, hide, step, { seed = 1, bare = () => 1, tint = null, lift = 0, tones = FUR, nap = false } = {}) { // nap: 천에 돋은 짧은 보풀
  const rand = rngOf(seed);
  const [a, b, c] = o.s.toArray().map((v) => v ** 1.6);
  const n = Math.round((4 * Math.PI * ((a * b + a * c + b * c) / 3) ** (1 / 1.6)) / step ** 2);
  const items = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const e = o.on(V(Math.cos(i * 2.39996) * r + (rand() - 0.5) * 0.06, y + (rand() - 0.5) * 0.06, Math.sin(i * 2.39996) * r + (rand() - 0.5) * 0.06).normalize());
    if (e.up.y * 0.25 + e.up.z < -0.08 || hide.some((h) => h.has(e.at, 0.99))) continue;
    const long = bare(e.at);
    if (!long) continue;
    const w = step * (0.8 + rand() * 0.5);
    const curl = 1.9 * Math.sin(e.at.x * 26 + e.at.z * 17) + 1.6 * Math.sin(e.at.y * 29 - e.at.x * 13) + rand();
    const color = new THREE.Color(tones[Math.floor(rand() * tones.length)]).multiplyScalar((hide.some((h) => h.has(e.at, 1.09)) ? 0.84 : 1) * (0.97 + rand() * 0.06) * (1 + 0.05 * Math.sin(e.at.x * 21) * Math.sin(e.at.y * 17 + e.at.z * 13))); // 맞닿은 곳은 어둡게, 눌린 자리는 얼룩지게
    if (tint) color.lerp(new THREE.Color(tint(e.at)[0]), tint(e.at)[1]);
    items.push({ at: e.at.clone().addScaledVector(e.up, lift), up: e.up.clone().add(V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.4)).normalize(), to: V(Math.sin(curl), -Math.cos(curl) - 0.35, Math.cos(curl * 2) * 0.4), s: [w * 0.68, w * (step > 0.022 ? 0.6 : 0.8) * long, w * 1.2], color });
  }
  const sparse = step > 0.022; // 성긴 털(가벼운 화면)은 조각나 보이지 않게 낮고 부드럽게
  return strew(nub(3, { lean: 0.7, turn: 0.25, skip: 0, ...(nap ? { dark: 0.95, bright: 1.02 } : { dark: sparse ? 0.92 : 0.86, bright: 1.05 }) }), items, nap || sparse ? 0.9 : 0.76);
}
// 솔기: 부위의 한가운데를 따라 난 골과 그 위를 건너는 실. 털은 parted가 비켜 준다
export const seam = (o, from, to) => {
  const path = Array.from({ length: 17 }, (_, i) => o.on(V(0, Math.cos(from + ((to - from) * i) / 16), Math.sin(from + ((to - from) * i) / 16))));
  return [worm(path.map((e) => e.at.clone().addScaledVector(e.up, 0.003)), o.side, 5, () => [0.005, 0.008], () => '#94643A'), sew(stitch(path.map((e) => [e.at.clone().addScaledVector(e.up, 0.009), e.up]), { gap: 0.034, size: 0.0042, long: 0.36, cross: true, color: '#B98553' }))];
};
export const parted = (o, from, to, v) => {
  const d = o.loc(v);
  const a = Math.atan2(d.z, d.y);
  return Math.abs(d.x * o.s.x) < 0.012 && a > from && a < to;
};
// 앞쪽 천 a가 부위 b에 박힌 둘레: 도톰한 솔기와 건너는 바늘땀
export const patch = (a, b, lite, { thread = '#A9764A', gap = 0.04 } = {}) => {
  const n = lite ? 20 : 36;
  const ring = Array.from({ length: n }, (_, i) => {
    const f = (i / n) * TAU;
    const spot = (t) => a.on(V(Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)));
    let [lo, hi] = [0, 2.4];
    for (let k = 0; k < 12; k++) {
      const m = (lo + hi) / 2;
      if (b.has(spot(m).at, 1.03)) hi = m;
      else lo = m;
    }
    return spot(lo);
  });
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring.map((e) => e.at), true), n, 0.0065, lite ? 3 : 5, true);
  return [flat(tube, '#8A5B32'), sew(stitch([...ring, ring[0]].map((e) => [e.at.clone().addScaledVector(e.up, 0.005), e.up]), { gap: lite ? gap * 1.6 : gap, size: 0.005, long: 0.4, cross: true, color: thread }))];
};

export function teddy(lite = false) {
  const step = lite ? 0.0275 : 0.0185;
  const l = [];
  const core = (o, w = 18, h = 13) => l.push(p(o.ball(...(lite ? [12, 9] : [w, h])), '#B27B49', 0.18, 0.03));
  // 머리: 눈 둘레와 이마 솔기는 비우고 얼굴 쪽 털은 짧게. 볼은 발그레하게
  core(HEAD, 24, 17);
  l.push(fur(HEAD, [SNOUT, ...EARS, BODY], step, {
    seed: 3,
    bare: (v) => (EYES.some((e) => e.at.distanceTo(v) < 0.066) || parted(HEAD, 0.05, 1.44, v) ? 0 : v.z > 0.2 && v.y < 1.52 ? 0.7 : 1),
    tint: (v) => ['#F08C74', Math.max(0, 1 - Math.min(...CHEEKS.map((c) => c.distanceTo(v))) / 0.088) * 0.85],
  }), ...seam(HEAD, 0.05, 1.42));
  core(BODY, 20, 15);
  l.push(fur(BODY, [HEAD, BELLY, ...ARMS, ...LEGS], step, { seed: 5 }));
  EARS.forEach((o, i) => (core(o), l.push(fur(o, [HEAD, INNER[i]], step, { seed: 7 + i }))));
  ARMS.forEach((o, i) => (core(o), l.push(fur(o, [BODY], step, { seed: 9 + i, bare: (v) => (parted(o, 0.3, 2.7, v) ? 0 : 1) }), ...seam(o, 0.35, 2.65))));
  LEGS.forEach((o, i) => (core(o), l.push(fur(o, [BODY, BELLY, FEET[i]], step, { seed: 11 + i, bare: (v) => (parted(o, -0.5, 1.2, v) ? 0 : 1) }), ...seam(o, 0.1, 1.15))));
  FEET.forEach((o, i) => (core(o), l.push(fur(o, [LEGS[i], SOLES[i]], step, { seed: 13 + i }))));
  // 다른 천을 댄 곳: 배, 주둥이, 발바닥, 귀 안쪽. 고화질에서는 짧은 보풀이 보인다
  const nap = (o, b, tones, seed) => (lite ? [] : [fur(o, [b], 0.022, { seed, tones, bare: () => 0.35, nap: true })]);
  l.push(p(BELLY.ball(lite ? 18 : 28, lite ? 13 : 20), CLOTH, 0.1, lite ? 0.04 : 0.01), ...nap(BELLY, BODY, [CLOTH, '#FBEBCF', '#F1D9B2'], 21), ...patch(BELLY, BODY, lite));
  l.push(p(SNOUT.ball(lite ? 16 : 24, lite ? 11 : 16), CLOTH, 0.08, lite ? 0.03 : 0.01), ...nap(SNOUT, HEAD, [CLOTH, '#FBEBCF'], 22));
  SOLES.forEach((o, i) => l.push(p(o.ball(lite ? 16 : 24, lite ? 11 : 16), '#FAEBD0', 0.06, lite ? 0.04 : 0.01), ...nap(o, FEET[i], ['#FAEBD0', '#FDF2DD', '#F5E3C4'], 25 + i), ...patch(o, FEET[i], lite, { thread: '#C98F7C' })));
  INNER.forEach((o, i) => l.push(p(o.ball(lite ? 12 : 18, lite ? 9 : 12), PINK, 0.08, 0.02), ...patch(o, EARS[i], lite, { thread: '#F8EACF' })));
  // 목에 두른 리본과 나비매듭
  l.push(dye(sheet(lite ? 14 : 28, 3, (u, v) => {
    const f = (u - 0.5) * 4.4;
    const y = 1.105 - 0.03 * Math.cos(f) - (v - 0.5) * 0.062;
    const d = (y - 0.82) / 0.403;
    const r = Math.sqrt(1 - d * d);
    const e = BODY.on(V(Math.sin(f) * r, d, Math.cos(f) * r));
    return e.at.addScaledVector(e.up, 0.026 + 0.008 * Math.sin(v * Math.PI)).toArray();
  }), (x, y) => ramp(['#6FA3AE', '#93C0C6', '#7FB1BA'], 0.5 + 0.5 * Math.sin(x * 40 + y * 60))), ...bowKnot('#8FBDC4', lite).map((g) => at(g, 0, 1.068, 0.305, { rx: 1.28, s: 1.02 })));

  // 까만 단추 눈과 실로 놓은 코(윤기가 돈다)
  const nose = part([0, 1.352, 0.376], [0.066, 0.04, 0.032]);
  const satin = Array.from({ length: 13 }, (_, i) => {
    const x = (i - 6) * 0.0092;
    const [hi, lo] = [1.384 - x * x * 3, 1.32 + Math.abs(x) * 0.62];
    return { ...nose.front(x, (hi + lo) / 2, 0.002), to: UP, s: [0.0066, 0.0075, (hi - lo) / 2], color: ['#3A251B', '#4D3529', '#2C1A13'][i % 3] };
  });
  const shine = mesh([
    ...EYES.flatMap(({ at: e }, i) => [
      p(at(orb(0.062, lite ? 14 : 20, 8), e.x, e.y, e.z - 0.004, { s: [0.97, 1.08, 0.3] }), '#6F4727', 0),
      p(at(orb(0.053, lite ? 16 : 24, lite ? 11 : 16), e.x, e.y, e.z + 0.008, { s: [0.96, 1.1, 0.62] }), '#231612', 0),
      flat(at(orb(0.0155, 10, 7), e.x + 0.017, e.y + 0.024, e.z + 0.035, { s: [1, 1.1, 0.5] }), '#FFFFFF'), flat(at(orb(0.0075, 8, 5), e.x - 0.017, e.y - 0.02, e.z + 0.037, { s: [1, 1, 0.5] }), '#C9DDE0'),
    ]),
    p(nose.ball(16, 10), '#2C1A13', 0.1), strew(nub(6), satin), strew(nub(6, { dark: 1 }), [{ ...nose.front(-0.02, 1.372, 0.008), to: SIDE, s: [0.004, 0.003, 0.014], color: '#8A6A58' }]),
  ], MAT.glossy);

  // 아플 때와 나았을 때의 입(실 한 땀씩), 이마의 열과 발바닥의 긁힌 자국
  const mouth = (w, y) => stitch([...Array(15).keys()].map((i) => { const x = (i / 7 - 1) * w; const e = SNOUT.front(x, y(Math.abs(x) / w), 0.009); return [e.at, e.up]; }), { gap: 0.0165, size: 0.0085, long: 0.66, color: YARN });
  const lip = stitch([1.33, 1.3, 1.268].map((y) => { const e = SNOUT.front(0, y, 0.008); return [e.at, e.up]; }), { gap: 0.0165, size: 0.0078, long: 0.66, color: YARN });
  l.push(strew(nub(5), lip));
  const brow = (k) => stitch([0.1, 0.13, 0.16, 0.19, 0.205].map((x) => { const e = HEAD.front(k * x, 1.549 - (x - 0.1) * 0.5, 0.032); return [e.at, e.up]; }), { gap: 0.02, size: 0.0095, long: 0.7, color: '#6B4326' });
  const sad = mesh([strew(nub(5), [...mouth(0.068, (t) => 1.268 - 0.048 * t * t), ...brow(1), ...brow(-1)])]);
  const smile = mesh([strew(nub(5), mouth(0.09, (t) => 1.268 - 0.034 * Math.sin(Math.PI * Math.min(1, t * 1.02)) + 0.012 * t))]);
  // 열은 가장자리로 갈수록 털빛에 스미는 홍조다(진한 빨강 점은 다친 자리처럼 보인다)
  const hot = (v) => (v.z < 0 ? 9 : ((v.x - 0.1) / 0.155) ** 2 + ((v.y - 1.592) / 0.075) ** 2); // 한가운데가 0, 가장자리가 1
  const fever = mesh([fur(HEAD, [], step, { seed: 17, lift: 0.012, tint: (v) => ['#F4806A', 0.92 * Math.max(0, 1 - hot(v))], bare: (v) => (hot(v) > 1 ? 0 : 1.2) })]);
  const scratch = mesh([strew(nub(6, { dark: 0.92 }), [-0.034, 0.004, 0.042].flatMap((y, i) => {
    const e = SOLES[1].front(0.27, 0.592 + y, 0.004);
    const line = V(Math.cos(0.42), Math.sin(0.42), 0);
    return [{ ...e, to: line, s: [0.0085, 0.006, 0.062 - i * 0.006], color: '#D2402C' }, ...[-0.03, 0.026].map((k) => ({ at: e.at.clone().addScaledVector(line, k), up: e.up, to: V(-line.y, line.x, 0), s: [0.004, 0.0065, 0.014], color: '#B5301F' }))];
  }))]);
  smile.visible = false;
  return { bear: group(mesh(l), shine, sad, smile, fever, scratch), sad, smile, fever, scratch };
}

// 둥근 머리판 침대: 흰 천을 씌운 매트리스, 눌린 베개, 앞으로 드리운 조각 이불
const [OAK, PINE] = [['#B27C49', '#A66F3E', '#BE8A55', '#99633A'], ['#F0D3A6', '#EBC997', '#F4DCB6', '#E4BC86']];
export function careBed(lite = false) {
  const l = [];
  const rows = (list, tones) => [list.length, (j) => list[j], (j, f) => ramp([tones[(j * 3) % tones.length], tones[(j * 3 + 1) % tones.length]], 0.5 + 0.5 * Math.sin(f * 25 + j * 2)), true];
  l.push(at(skirt(roundLoop(0.965, 0.64, 0.17, lite ? 4 : 8, lite ? 3 : 7), ...rows([[-0.05, 0.2], [-0.012, 0.205], [0, 0.222], [0, 0.242], [0, 0.26], [0, 0.282], [0, 0.3], [0, 0.322], [-0.01, 0.338], [-0.07, 0.345]].filter((_, i) => !lite || i % 2 || !i), OAK)), 0, 0, 0.1));
  for (const x of [-0.8, 0.8]) l.push(at(dye(lathe([[0.026, 0], [0.04, 0.008], [0.046, 0.03], [0.034, 0.05], [0.033, 0.075], [0.05, 0.105], [0.056, 0.14], [0.046, 0.175], [0.05, 0.215]], lite ? 8 : 16), (a, y) => ramp(OAK, y * 4.6)), x, 0, 0.6));
  l.push(at(skirt(roundLoop(0.9, 0.585, 0.16, lite ? 4 : 8, lite ? 3 : 6), ...rows([[-0.02, 0.335], [0.014, 0.348], [0.02, 0.375], [0.015, 0.405], [0.02, 0.435], [0.012, 0.47], [-0.02, 0.492], [-0.1, 0.5]].filter((_, i) => !lite || i % 2 || !i), ['#FBF6EA', '#F6EFDF', '#FDF9F0'])), 0, 0, 0.1));
  // 흰 천: 앉은 자리에서 퍼져 나가는 주름
  l.push(dye(sheet(lite ? 14 : 34, lite ? 6 : 12, (u, v) => {
    const [x, z] = [(u - 0.5) * 1.72, -0.46 + v * 0.74];
    const d = Math.hypot(x, z - 0.05);
    return [x, 0.501 + 0.011 * Math.sin(Math.atan2(z - 0.05, x) * 13) * Math.exp(-(((d - 0.55) / 0.25) ** 2)) + 0.004 * Math.sin(x * 21 + z * 13), z];
  }), (x, y) => ramp(['#DCD3C4', '#F3ECDF', '#FFFDF6'], (y - 0.489) * 42)));

  // 머리판: 둥글게 휜 나무 테, 결이 선 널, 양쪽의 초록 십자 자수
  const [aw, ay, ah] = [0.93, 0.84, 0.4];
  const arc = Array.from({ length: lite ? 15 : 27 }, (_, i, ) => Math.PI * (1 - i / (lite ? 14 : 26))).map((a) => V(Math.cos(a) * aw, ay + Math.sin(a) * ah, -0.56));
  l.push(worm([V(-aw, 0, -0.56), V(-aw, 0.3, -0.56), V(-aw, 0.6, -0.56), ...arc, V(aw, 0.6, -0.56), V(aw, 0.3, -0.56), V(aw, 0, -0.56)], FRONT, lite ? 7 : 12, () => [0.066, 0.062], (t, i) => ramp([OAK[(i * 5) % 4], OAK[(i * 5 + 1) % 4]], 0.5 + 0.5 * Math.sin(t * 13 + i * 2))));
  for (let i = 0; i < 9; i++) {
    const [w, x0] = [(aw * 2) / 9, -aw + (i * aw * 2) / 9];
    const top = (x) => ay + ah * Math.sqrt(Math.max(0, 1 - (x / aw) ** 2));
    const [nu, nv] = lite ? [3, 2] : [7, 5];
    l.push(dye(sheet(nu, nv, (u, v) => { const x = x0 + u * w; return [x, top(x) * (1 - v) + 0.3 * v, -0.535 + 0.014 * Math.sqrt(Math.sin(Math.PI * Math.min(1, Math.max(0, u))) + 1e-6)]; }),
      (x, y, z, k) => { const c = Math.floor(k / 6) % nu; return c ? ramp([PINE[(c * 3 + i * 2) % 4], PINE[(c + i) % 4]], 0.5 + 0.5 * Math.sin(y * 11 + c * 2 + i)) : '#C99A62'; }));
  }
  for (const k of [-1, 1]) {
    const arm = (ry) => at(skirt(roundLoop(0.062, 0.022, 0.0195, lite ? 2 : 4, 2), 4, (j) => [[0, 0], [0, 0.014], [-0.007, 0.021], [-0.0195, 0.023]][j], (j) => ['#4C8A5A', '#5E9E6A', '#6FAE79'][j]), 0, 0.012, 0, { ry });
    const ring = Array.from({ length: 25 }, (_, i) => [V(Math.cos((i / 24) * TAU) * 0.092, 0.027, Math.sin((i / 24) * TAU) * 0.092), UP]);
    l.push(...[p(lathe([[0.108, 0], [0.113, 0.01], [0.106, 0.022], [0.07, 0.027], [0.001, 0.028]], lite ? 18 : 30), '#FCF3E0', 0.05), arm(0), arm(Math.PI / 2), sew(stitch(ring, { gap: lite ? 0.06 : 0.036, size: 0.0048, long: 0.34, color: '#D98C78' }))].map((g) => at(g, k * 0.7, 0.95, -0.51, { rx: Math.PI / 2, s: 0.85 })));
  }
  // 베개: 곰이 기댄 가운데가 눌리고 네 귀가 솟았다
  const puffy = (u, v) => {
    const [a, b] = [u * 2 - 1, 1 - v * 2];
    const dent = Math.exp(-((a / 0.5) ** 2)) * 0.6;
    const fold = 0.012 * Math.sin(Math.atan2(b, a) * 12) * Math.exp(-(((Math.hypot(a, b) - 0.75) / 0.3) ** 2));
    return [a * 0.61 * (1 - 0.07 * (1 - b * b)), b * 0.29 * (1 - 0.16 * (1 - a * a) - 0.1 * dent), 0.15 * ((1 - a ** 4) * (1 - b ** 4)) ** 0.5 * (1 - dent) + fold];
  };
  const edge = [...Array(40).keys()].map((i) => { const [t, q] = [(i % 10) / 10, Math.floor(i / 10)]; return V(...puffy(...[[t, 0], [1, t], [1 - t, 1], [0, 1 - t]][q])); });
  l.push(...[dye(sheet(lite ? 12 : 26, lite ? 6 : 12, puffy), (x, y, z) => ramp(['#DDD5C8', '#F6F0E4', '#FFFDF7'], z * 9 + 0.25)), flat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), lite ? 28 : 60, 0.0135, lite ? 4 : 6, true), SKY)].map((g) => at(g, 0, 0.84, -0.45, { rx: -0.15 })));

  // 조각 이불: 위쪽을 덮고 앞으로 둥글게 넘어가 드리운다. s = 이불 위쪽 끝에서 걸어온 길이
  const [flatL, r, cols, L] = [0.47, 0.08, 11, 0.72];
  const drape = (x, s) => {
    const a = Math.min(Math.PI / 2, Math.max(0, (s - flatL) / r));
    const down = Math.max(0, s - flatL - (r * Math.PI) / 2);
    return [V(x, 0.516 - r * (1 - Math.cos(a)) - down + 0.005 * Math.sin(x * 7 + s * 9), 0.21 + Math.min(s, flatL) + r * Math.sin(a) + (0.012 * Math.sin(x * 9 + 1) + 0.01) * (a / 1.571) + down * 0.08), V(0, Math.cos(a), Math.sin(a))];
  };
  const [W, cw, ch] = [0.985, (0.985 * 2) / cols, L / 4];
  const [tone, spots] = [[PINK, CREAM, SKY, OCHRE], []];
  const CORNER = [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]; // sheet의 네모 하나에 든 꼭짓점 여섯의 자리
  const dotted = { [PINK]: '#FCE6DD', [CREAM]: '#E9B1A0', [SKY]: '#F2F5EA', [OCHRE]: '#FBEBCB' };
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < cols; i++) {
      const c = tone[(i + j * 2 + (j > 1 ? 1 : 0)) % 4];
      const soft = (a, b) => (Math.max(0, Math.sin(Math.PI * a)) * Math.max(0, Math.sin(Math.PI * b))) ** 0.7; // 솜이 든 만큼 부푼다
      const lay = (a, b, up = 0) => { const [o, n] = drape(-W + (i + a) * cw, (j + b) * ch); return [o.addScaledVector(n, 0.026 * soft(a, b) + up), n]; };
      const n = lite ? 3 : 5;
      l.push(dye(sheet(n, n, (a, b) => lay(a, b)[0].toArray()), (x, y, z, k) => { const [q, [a, b]] = [Math.floor(k / 6), CORNER[k % 6]]; return new THREE.Color(c).multiplyScalar(0.8 + 0.21 * soft((q % n + a) / n, (Math.floor(q / n) + b) / n)); }));
      if ((i * 2 + j * 3) % 5 < 3) for (let k = 0; k < (lite ? 5 : 8); k++) { const [o, up] = lay(0.2 + ((k * 0.382) % 0.62), 0.2 + (k % 4) * 0.2, 0.0005); spots.push({ at: o, up, s: [0.0115, 0.002, 0.0115], color: dotted[c] }); }
    }
  }
  const lineS = (x) => Array.from({ length: 13 }, (_, i) => drape(x, (i / 12) * L));
  const lineX = (s) => Array.from({ length: 25 }, (_, i) => drape(-W + (i / 12) * W, s));
  const quilting = { gap: lite ? 0.088 : 0.044, size: 0.0046, long: 0.32, color: THREAD };
  l.push(strew(nub(lite ? 5 : 7, { dark: 1, bright: 1 }), spots, 0.6), sew([...Array.from({ length: cols - 1 }, (_, i) => lineS(-W + (i + 1) * cw)), ...[1, 2, 3].map((j) => lineX(j * ch))].flatMap((line) => stitch(line.map(([o, n]) => [o.addScaledVector(n, 0.006), n]), quilting))));
  const hem = (k) => (t) => new THREE.Color(HEM).multiplyScalar(Math.floor(t * k) % 2 ? 0.93 : 1);
  l.push(...[0, L].map((s) => worm(lineX(s).map(([o]) => o), FRONT, lite ? 5 : 8, () => [0.02, 0.018], hem(24))), ...[-W, W].map((x) => worm(lineS(x).map(([o]) => o), SIDE, lite ? 5 : 8, () => [0.02, 0.018], hem(12))));
  return mesh(l);
}

// 진찰 도구 셋. 닿는 곳이 원점
// 천 조각: 모서리가 둥글고 올이 보인다. 앞(+z)을 보고, 닿는 곳의 둥근 정도(rx, ry)만큼 휜다
const plaster = (hw, hd, r, thick, tones, { seed = 1, lift = 0, rz = 0, dots = [], dot = '#FFFFFF', size = 0.004, bend = [0.42, 0.36], lite = false } = {}) => [
  skirt(roundLoop(hw, hd, r, lite ? 4 : 6, lite ? 2 : 5), 4, (j) => [[-0.003, 0], [0, thick * 0.35], [-0.003, thick * 0.8], [-0.011, thick]][j], (j) => tones[j % tones.length]),
  grainTop(hw - 0.0085, hd - 0.0085, r - 0.0085, thick, { rows: lite ? 5 : 9, cols: lite ? 5 : 10, tones, seed }),
  ...(dots.length ? [strew(nub(5, { dark: 1, bright: 1 }), dots.map(([x, z]) => ({ at: V(x, thick, z), s: [size, 0.0012, size], color: dot })))] : []),
].map((g) => {
  at(g, 0, 0, lift, { rx: Math.PI / 2 }).applyMatrix4(new THREE.Matrix4().makeRotationZ(rz));
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) - P.getX(i) ** 2 / (2 * bend[0]) - P.getY(i) ** 2 / (2 * bend[1]));
  return g;
});
export function careTool(name, lite = false) {
  if (name === 'heart') {
    // 까만 고무 줄과 은빛 판, 두 갈래 귀줄
    const [rubber, steel] = [['#333B41', '#3F484F', '#4A545B'], ['#C9C8C4', '#DAD9D5', '#8E867F', '#C4C2BD', '#E2E1DD', '#EFEEEB', '#A9A7A2', '#D3D1CD']];
    const disc = [[0.082, -0.004], [0.1, 0], [0.104, 0.012], [0.098, 0.022], [0.091, 0.026], [0.088, 0.033], [0.066, 0.039], [0.06, 0.045], [0.058, 0.062], [0.052, 0.07], [0.036, 0.073], [0.03, 0.068], [0.001, 0.068]];
    const run = (pts, n, r, k) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => V(...v))), lite ? Math.ceil(n / 2) : n, r, lite ? 6 : k);
    const black = (g) => dye(g, (x, y, z, i) => rubber[Math.floor(i / 6) % 3], true);
    return mesh([
      at(dye(lathe(disc, lite ? 24 : 32), (x, y, z, i) => { const q = Math.floor(i / 6) % 12; return q < 4 ? rubber[q % 3] : steel[q - 4]; }, true), 0, 0, 0, { rx: Math.PI / 2 }),
      p(run([[0.05, -0.02, 0.05], [0.085, -0.034, 0.054], [0.128, -0.052, 0.062]], 4, 0.0145, 10), '#C4C2BD', 0.3), p(at(orb(0.021, 10, 8), 0.128, -0.052, 0.062), '#333B41', 0.1),
      black(run([[0.125, -0.05, 0.062], [0.25, -0.16, 0.16], [0.5, -0.25, 0.24], [0.76, -0.13, 0.22], [0.89, 0.1, 0.16], [0.91, 0.27, 0.12]], 46, 0.0215, 9)), p(at(orb(0.034, 12, 9), 0.91, 0.275, 0.12, { s: [1, 1.2, 0.9] }), '#333B41', 0.1),
      ...[-1, 1].flatMap((k) => [
        black(run([[0.91, 0.27, 0.12], [0.91 + k * 0.05, 0.34, 0.115], [0.91 + k * 0.09, 0.43, 0.11]], 8, 0.018, 8)),
        p(run([[0.91 + k * 0.088, 0.425, 0.11], [0.91 + k * 0.125, 0.56, 0.1], [0.91 + k * 0.118, 0.7, 0.1], [0.91 + k * 0.06, 0.8, 0.1]], 16, 0.0125, 8), '#CFCDC8', 0.25),
        p(at(orb(0.027, 12, 9), 0.91 + k * 0.045, 0.818, 0.1, { s: [1.2, 0.85, 0.9], rz: k * -0.7 }), '#2B3136', 0.1),
      ]),
    ], MAT.glossy);
  }
  if (name === 'head') {
    // 이마의 열을 식히는 천: 도톰한 하늘색 천 위에 말랑한 물주머니 무늬
    const soft = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) soft.push([(i - 4) * 0.029 + (j % 2) * 0.0145 - 0.007, (j - 1) * 0.027]);
    return mesh([...plaster(0.172, 0.08, 0.045, 0.026, ['#D3E9F0', '#C8E2EB', '#DCEEF4'], { lift: -0.058 }), ...plaster(0.142, 0.052, 0.03, 0.018, ['#A6D2E2', '#B2DAE7'], { seed: 2, lift: -0.049, dots: soft, dot: '#E9F7FB', size: 0.0095 })].map((g) => at(g, 0, 0.04, 0, { ry: 0.26 }))); // 이마의 기운 쪽으로 돌려 붙인다
  }
  // 엇갈려 붙인 반창고 둘: 살구색 천에 숨구멍, 가운데 폭신한 솜
  const holes = [-1, 1].flatMap((k) => [0, 1, 2, 3].flatMap((i) => [-1, 0, 1].map((j) => [k * (0.077 + i * 0.022), j * 0.02 * (i === 3 ? 0.7 : 1)])));
  return mesh([0.6, -0.6].flatMap((rz, i) => [...plaster(0.176, 0.045, 0.0445, 0.013, ['#EDB996', '#E7B089', '#F2C6A6'], { seed: 3 + i, lift: i * 0.011, rz, dots: holes, dot: '#B9805A', lite }), ...plaster(0.055, 0.037, 0.013, 0.009, ['#FCF3E2', '#F6E9D2'], { seed: 5 + i, lift: 0.011 + i * 0.011, rz, lite })]));
}
