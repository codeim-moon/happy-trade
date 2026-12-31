// 마을 건물 나머지 여섯 채. 도구와 지키는 것은 town-set.mjs와 같다.
import { THREE, PAL, MAT, orb, drum, torus, capsule, rbox, lathe, at, paint, merge, rngOf, pick, lerp } from '../kit.mjs';
import { cbox, sheet, Bag, finish, plank, post, rope, rod, bulb, litWindow, lantern, TAU, pottedPlant, bloom, leafClump, decal, poly, grassClump, curtains, shadeBand, nailHeads, mossTuft, tiledRoof } from './parts.mjs';
import { itemBag } from './items.mjs';
import { bar, cottage, cottageFine, door, doorMat, dressedWindow, chimney } from './buildings.mjs';
import { W, IRON, WHITE, V3, p, flat, moved, darker, tones, bench, tinted, ovalAt, yard, cutout, along, flags, waving, move, wheel } from './town-set.mjs';

const C = PAL.cloth, GOLD = PAL.wheat[1];
const quaver = (s, color = GOLD) => { // 이음줄이 있는 음표. 가운데가 원점
  const out = [];
  for (const [x, y] of [[-0.44, -0.5], [0.44, -0.36]]) out.push(p(at(orb(0.3, 14, 9), x, y, 0, { s: [1.12, 0.84, 0.8], rz: 0.35 }), color, 0.14), p(at(cbox(0.15, 1.0, 0.18, 0.04), x + 0.24, y + 0.5, 0), color, 0.12));
  out.push(p(at(cbox(1.05, 0.3, 0.24, 0.06), 0.24, 0.57, 0, { rz: 0.158 }), color, 0.1));
  return moved(out, 0, 0, 0, { s });
};
// 깃발에 그린 음표. k: 앞(1)과 뒤(-1)
const noteDecal = (k) => merge([flat(at(new THREE.CircleGeometry(0.075, 10), -0.05, -0.12, 0, { s: [1.15, 0.85, 1] }), PAL.ink), at(decal(0.03, 0.3, PAL.ink), 0.02, 0.02, 0), at(decal(0.13, 0.05, PAL.ink), 0.07, 0.15, 0, { rz: -0.4 })].map((g) => (k > 0 ? g : at(g, 0, 0, 0, { ry: Math.PI }))));

export const TOWN_MORE = {
  // 음악당: 조개껍데기를 세운 야외 무대. 무대 앞면은 피아노 건반, 위에는 금빛 음표
  hall(bag) {
    const D = 0.58, zb = -2.3, zf = 0.55, shell = [PAL.roof.D[2], '#FFF0D8'], n = 9;
    // 무대: 널마루와 건반
    bag.add('solid', p(at(cbox(5.5, D - 0.1, zf - zb, 0.05), 0, (D - 0.1) / 2, (zf + zb) / 2), W[3], 0.1));
    for (let i = 0; i < 14; i++) bag.add('solid', plank(0.385, 0.12, zf - zb + 0.05, i, { tones: [W[2], W[0], '#C08B56'] }).translate(-2.55 + i * 0.392, D - 0.06, (zf + zb) / 2));
    const keys = 20, kw = 5.44 / keys;
    for (let i = 0; i < keys; i++) {
      const x = -2.72 + kw * (i + 0.5);
      bag.add('solid', p(at(cbox(kw - 0.02, D, 0.16, 0.025), x, D / 2 + 0.03, zf + 0.09), WHITE, 0.1), p(at(cbox(kw - 0.02, 0.09, 0.62, 0.025), x, D + 0.03, zf - 0.14), WHITE, 0));
      if (![2, 6].includes(i % 7) && i < keys - 1) bag.add('solid', p(at(cbox(kw * 0.56, 0.13, 0.4, 0.03), x + kw / 2, D + 0.1, zf - 0.26), '#2E3340', 0.12));
    }
    // 조개껍데기: 골이 진 아홉 폭
    const skin = (grow) => (u, v) => {
      const a = u * Math.PI, rib = 1 + (0.085 * Math.abs(Math.sin(a * n)) - 0.03) * v, k = Math.sin((v * Math.PI) / 2) ** 0.85 * rib + grow;
      return [-Math.cos(a) * 2.72 * k, D + 0.02 + Math.sin(a) * 3.3 * k, zb + 0.1 - grow + (1 - Math.cos((v * Math.PI) / 2)) * 1.95];
    };
    bag.add('solid', tinted(n * 6, 10, skin(0), (i, j) => (j === 9 ? GOLD : shell[Math.floor(i / 6) % 2]), { shade: 0.2, flip: true }), tinted(n * 6, 8, skin(0.03), (i) => darker(shell[Math.floor(i / 6) % 2], 0.92), { shade: 0.2 }));
    const rim = Array.from({ length: n * 6 + 1 }, (_, i) => V3(...skin(0.015)(i / (n * 6), 1)));
    bag.add('solid', p(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), n * 7, 0.075, 6), PAL.roof.D[0], 0.14));
    for (let i = 0; i < n; i++) { const q = skin(0.02)((i + 0.5) / n, 1); bag.add('glow', at(bulb(0.1, i % 2 ? '#FFE3A0' : PAL.glow), q[0], q[1], q[2] + 0.1)); }
    // 골마다 바닥에서 뻗는 빛살(안쪽 결)
    for (let i = 1; i < n; i++) for (let k = 2; k < 9; k++) bag.add('fine', rod(V3(...skin(-0.012)(i / n, k / 10)), V3(...skin(-0.012)(i / n, (k + 1) / 10)), 0.026, { seg: 4, color: PAL.roof.D[1] }));
    // 꼭대기의 큰 음표
    const top = skin(0.02)(0.5, 1);
    bag.add('solid', moved(quaver(1.05), 0, top[1] + 0.92, top[2] + 0.05), [-0.46, 0.46].map((x) => rod(V3(0, top[1] + 0.1, top[2]), V3(x, top[1] + 0.4 + (x > 0 ? 0.12 : 0), top[2] + 0.05), 0.05, { color: PAL.roof.D[0] })), p(at(drum(0.2, 0.26, 0.2, { seg: 12, bevel: 0.04 }), 0, top[1] + 0.08, top[2]), PAL.roof.D[0], 0.1));
    // 무대 위: 뚜껑 연 피아노
    const P = [], ink = '#33405E';
    const wing = (s) => { s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.lineTo(0.62, 0.5); s.bezierCurveTo(0.6, 0.85, 0.15, 0.75, 0.1, 1.15); s.bezierCurveTo(0.05, 1.5, -0.62, 1.5, -0.62, 1.0); s.lineTo(-0.62, 0); };
    P.push(p(at(cutout(wing, 0.28, 0.03), 0, 0.62, 0.45, { rx: -Math.PI / 2 }), ink, 0.1), p(at(at(cutout(wing, 0.05, 0.015), 0.62, 0, 0, { rx: -Math.PI / 2 }), -0.62, 0.92, 0.45, { rz: 0.72 }), darker(ink, 1.25), 0.1), rod(V3(0.35, 0.9, 0.1), V3(0.12, 1.5, 0.1), 0.02, { seg: 5, color: ink }));
    P.push(p(at(cbox(1.24, 0.12, 0.3, 0.03), 0, 0.68, 0.56), ink, 0.08), p(at(cbox(1.08, 0.05, 0.2, 0.015), 0, 0.76, 0.6), WHITE, 0));
    for (let i = 0; i < 9; i++) P.push(flat(at(new THREE.BoxGeometry(0.05, 0.03, 0.1), -0.46 + i * 0.115, 0.795, 0.56), '#2E3340'));
    for (const [x, z] of [[-0.5, 0.35], [0.5, 0.35], [-0.25, -0.75]]) P.push(p(at(lathe([[0.05, 0], [0.04, 0.1], [0.07, 0.5], [0.05, 0.64]], 8), x, 0, z), ink, 0.12));
    P.push(p(at(cbox(0.5, 0.1, 0.3, 0.03), 0, 0.44, 1.05), C.red, 0.1), ...[-0.2, 0.2].map((x) => bar(V3(x, 0, 1.05), V3(x, 0.4, 1.05), 0.06, ink)));
    bag.add('solid', moved(P, -1.15, D + 0.06, -1.05, { ry: 0.5 }));
    // 무지개 실로폰
    const X = [];
    [C.red, PAL.roof.A[0], C.yellow, PAL.leaf[2], C.mint, C.sky, '#4C86D9', PAL.roof.D[0]].forEach((color, i) => X.push(p(at(cbox(0.13, 0.06, 0.72 - i * 0.05, 0.02), -0.56 + i * 0.16, 0.66, 0), color, 0.06)));
    for (const s of [1, -1]) X.push(bar(V3(-0.68, 0.61, s * 0.24), V3(0.66, 0.61, s * 0.15), 0.06, W[1]), bar(V3(-0.6, 0, s * 0.26), V3(-0.6, 0.6, s * 0.24), 0.07, W[3]), bar(V3(0.58, 0, s * 0.18), V3(0.58, 0.6, s * 0.15), 0.07, W[3]));
    X.push(rod(V3(-0.2, 0.74, 0.1), V3(0.2, 0.72, 0.5), 0.016, { seg: 5, color: W[2] }), p(at(orb(0.055, 8, 6), -0.2, 0.75, 0.1), C.red, 0.1));
    bag.add('solid', moved(X, 1.0, D + 0.06, -0.55, { ry: -0.22 }));
    // 받침대에 세운 기타와 마이크
    bag.place(itemBag('musician'), 1.95, D + 0.06, -0.55, { s: 2.0, ry: -0.35 });
    bag.add('solid', p(at(drum(0.16, 0.19, 0.06, { seg: 12, bevel: 0.02 }), 0.12, D + 0.08, 0.02), IRON), rod(V3(0.12, D + 0.1, 0.02), V3(0.12, D + 1.02, 0.02), 0.022, { color: PAL.metal[1] }), p(at(capsule(0.05, 0.14, 8), 0.12, D + 1.1, 0.06, { rx: 0.7 }), IRON, 0.1), p(at(orb(0.075, 10, 7), 0.12, D + 1.17, 0.12), PAL.metal[2], 0.1));
    // 객석: 통나무를 켠 긴 의자 넷
    for (const s of [1, -1]) for (let r = 0; r < 2; r++) {
      const w = 1.7 - r * 0.1, L = [p(at(sheet(8, 3, (u, v) => { const a = Math.PI * (1 + u); return [(v - 0.5) * w, 0.42 + Math.sin(a) * 0.17, Math.cos(a) * 0.21]; }, { both: true }), 0, 0, 0), W[3], 0.18), plank(w + 0.04, 0.07, 0.44, r + 1, { tones: [W[2], '#C99763'] }).translate(0, 0.44, 0)];
      for (const x of [-0.55, 0.55]) L.push(p(at(drum(0.13, 0.15, 0.3, { seg: 8, bevel: 0.03 }), x, 0.15, 0), W[1], 0.12));
      bag.add('solid', moved(L, s * (1.45 + r * 0.1), 0, 1.45 + r * 0.82, { ry: -s * 0.2 }));
    }
    // 깃대(깃발은 extra에서 나부낀다)와 풀
    for (const s of [1, -1]) bag.add('solid', post(0.05, 3.0, { color: WHITE }).translate(s * 2.95, 1.5, 0.95), p(at(orb(0.09, 8, 6), s * 2.95, 3.05, 0.95), GOLD, 0.1));
    bag.add('fine', [[-2.85, 0.4], [2.85, 0.3], [-2.6, 2.6], [2.65, 2.55], [0.1, 1.2]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.3), x, 0, z)));
    return {
      data: { anchor: 6.0, size: [6.2, 5.6], door: V3(0, 0, 3.0), name: 'hall', trees: [['pine', -2.85, -2.2, 0.5], ['pine', 2.95, -2.35, 0.42]] },
      extra(group) {
        for (const s of [1, -1]) {
          const color = s > 0 ? C.yellow : C.mint;
          const flag = waving(() => merge([tinted(8, 4, (u, v) => [u * 0.95, -v * 0.62, 0], (i, j) => (j === 0 || j === 3 ? WHITE : color), { both: true, shade: 0.05 }), ...[1, -1].map((k) => at(noteDecal(k), 0.46, -0.31, k * 0.012))]), { amp: 0.14, phase: s, span: 0.95, pole: true });
          flag.position.set(s * 2.95 + 0.04, 2.92, 0.95);
          group.add(flag);
        }
        // 무대에서 떠오르는 음표
        const notes = new THREE.InstancedMesh(merge(quaver(0.24)), MAT.toy, 6), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V3(0, 0, 1);
        notes.frustumCulled = false;
        group.add(move(notes, (t) => {
          for (let i = 0; i < 6; i++) { const k = (t * 0.16 + i / 6) % 1, s = Math.sin(k * Math.PI) ** 0.6; notes.setMatrixAt(i, m.compose(V3(-1.9 + i * 0.75 + Math.sin(t * 1.1 + i * 2) * 0.22, 1.7 + k * 2.3, 0.25 + (i % 2) * 0.3), q.setFromAxisAngle(up, Math.sin(t * 1.7 + i) * 0.3), V3(s, s, s))); }
          notes.instanceMatrix.needsUpdate = true;
        }));
      },
    };
  },

  // 축제 마당: 여덟 모 큰 천막 아래 큰북 무대, 등을 단 줄과 깃발, 앞에는 커다란 마이크
  plaza(bag) {
    const cz = -1.05, R = 2.15, eave = 2.95, top = 4.6, A = (i) => (i / 8) * TAU + TAU / 16;
    yard(bag, 6.3, 5.5, { color: PAL.sand[0], seed: 9, open: 1.2, step: 0.6 });
    // 둥근 무대
    for (const [r, y, color] of [[2.0, 0.16, C.navy], [1.8, 0.36, C.red]]) bag.add('solid', p(at(drum(r, r + 0.04, 0.24, { seg: 32, bevel: 0.04 }), 0, y, cz), color, 0.08));
    bag.add('solid', p(at(drum(1.74, 1.74, 0.05, { seg: 32, bevel: 0.02 }), 0, 0.49, cz), W[2], 0));
    bag.add('fine', [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].map((x) => flat(at(new THREE.PlaneGeometry(0.018, Math.sqrt(1.7 ** 2 - x * x) * 2), x, 0.518, cz, { rx: -Math.PI / 2 }), W[1])));
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; if (Math.sin(a) > -0.3) bag.add('glow', at(bulb(0.06, i % 2 ? '#FFE3A0' : PAL.glow), Math.cos(a) * 1.84, 0.36, cz + Math.sin(a) * 1.84)); }
    // 천막: 여덟 폭 줄무늬, 처진 지붕, 물결 단
    const sides = 48, polyR = (a) => { const q = ((a - TAU / 16) % (TAU / 8) + TAU / 8) % (TAU / 8) - TAU / 16; return Math.cos(TAU / 16) / Math.cos(q); };
    const skin = (r0, y0, r1, y1, sag) => (u, v) => { const a = u * TAU, r = lerp(r0, r1, v) * lerp(1, polyR(a), v); return [Math.cos(a) * r, lerp(y0, y1, v) - Math.sin(v * Math.PI) * sag, cz + Math.sin(a) * r]; };
    const tone = (i) => ((Math.floor((i + 1.5) / 3)) % 2 ? WHITE : C.red);
    bag.add('solid', tinted(sides, 7, skin(0.55, top - 0.35, R, eave, 0.2), tone, { both: true, flip: true, shade: 0.12 }), tinted(sides, 4, skin(0.05, top + 0.45, 0.78, top - 0.32, 0.1), tone, { both: true, flip: true, shade: 0.12 }));
    bag.add('solid', tinted(sides * 2, 1, (u, v) => { const a = u * TAU, r = R * polyR(a) + 0.02; return [Math.cos(a) * r, eave + 0.02 - v * (0.24 + 0.1 * Math.abs(Math.sin(u * TAU * 12))), cz + Math.sin(a) * r]; }, () => C.navy, { both: true, shade: 0 }));
    for (let i = 0; i < 8; i++) {
      const [x, z] = [Math.cos(A(i)) * R, cz + Math.sin(A(i)) * R], [x1, z1] = [Math.cos(A(i + 1)) * R, cz + Math.sin(A(i + 1)) * R];
      bag.add('solid', post(0.065, eave, { color: WHITE }).translate(x, eave / 2, z), rod(V3(x, eave, z), V3(x1, eave, z1), 0.045, { color: GOLD }), p(at(orb(0.1, 8, 6), x, eave + 0.06, z), GOLD, 0.1), p(at(drum(0.13, 0.15, 0.14, { seg: 8, bevel: 0.03 }), x, 0.12, z), PAL.stone[1]));
    }
    bag.add('solid', post(0.05, 1.3, { color: W[3] }).translate(0, top + 0.75, cz), p(at(orb(0.11, 10, 7), 0, top + 1.42, cz), GOLD, 0.1));
    // 큰북: 붉은 통, 단청 띠, 세 빛깔 소용돌이
    const dr = 0.86, dy = 1.58, dz = cz + 1.2, B = [];
    B.push(p(at(lathe([[dr - 0.05, -0.42], [dr + 0.06, -0.2], [dr + 0.1, 0], [dr + 0.06, 0.2], [dr - 0.05, 0.42]], 30), 0, 0, 0, { rx: Math.PI / 2 }), C.red, 0.18));
    for (const s of [1, -1]) B.push(p(at(torus(dr - 0.03, 0.055, 30, 6), 0, 0, s * 0.41), '#2F6B4F', 0.1), flat(at(new THREE.CircleGeometry(dr - 0.05, 30), 0, 0, s * 0.43, { ry: s > 0 ? 0 : Math.PI }), '#F7E7C4'));
    [C.red, '#3E78C9', C.yellow].forEach((color, i) => B.push(flat(at(new THREE.ShapeGeometry((() => {
      const s = new THREE.Shape(), r = dr * 0.52;
      s.absarc(0, 0, r, 0, TAU / 3, false); // 바깥 호에서 안으로 말려 들어오는 한 갈래
      const e = V3(Math.cos(TAU / 3) * r, Math.sin(TAU / 3) * r);
      s.bezierCurveTo(e.x * 0.75 + r * 0.32, e.y * 0.9, r * 0.1, r * 0.35, 0, 0);
      s.bezierCurveTo(r * 0.34, r * -0.12, r * 0.78, r * -0.28, r, 0);
      return s;
    })(), 10), 0, 0, 0.436 + i * 0.002, { rz: (i * TAU) / 3 }), color)));
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; B.push(flat(at(orb(0.034, 6, 4), Math.cos(a) * dr, Math.sin(a) * dr, 0.34), GOLD)); }
    bag.add('solid', moved(B, 0, dy, dz));
    for (const s of [1, -1]) bag.add('solid', bar(V3(s * 0.95, 0.5, dz + 0.32), V3(s * 0.88, 1.7, dz), 0.12, '#2F6B4F'), bar(V3(s * 0.95, 0.5, dz - 0.32), V3(s * 0.88, 1.7, dz), 0.12, '#2F6B4F'), bar(V3(s * 0.95, 0.62, dz - 0.3), V3(s * 0.95, 0.62, dz + 0.3), 0.1, C.red));
    bag.add('solid', bar(V3(-0.95, 0.62, dz), V3(0.95, 0.62, dz), 0.1, C.red), rod(V3(1.12, 0.55, dz + 0.42), V3(1.0, 1.25, dz + 0.2), 0.03, { color: W[2] }), p(at(orb(0.08, 8, 6), 1.0, 1.28, dz + 0.2), C.red, 0.1));
    // 커다란 마이크 간판
    const mx = 1.95, mz = 1.6, K = [];
    K.push(p(at(drum(0.42, 0.48, 0.14, { seg: 20, bevel: 0.04 }), 0, 0.12, 0), C.navy, 0.1), p(at(lathe([[0.001, 0], [0.13, 0], [0.16, 0.3], [0.21, 1.15], [0.24, 1.2], [0.001, 1.22]], 16), 0, 0.3, 0, { rz: -0.24 }), C.navy, 0.16));
    const head = V3(Math.sin(0.24) * 1.66, 0.3 + Math.cos(0.24) * 1.66, 0);
    K.push(p(at(orb(0.42, 20, 14), head.x, head.y, 0), PAL.metal[2], 0.24), p(at(torus(0.42, 0.06, 26, 7), head.x, head.y, 0, { rx: Math.PI / 2, ry: 0.24 }), GOLD, 0.1), p(at(torus(0.235, 0.05, 20, 6), Math.sin(0.24) * 1.2, 0.3 + Math.cos(0.24) * 1.2, 0, { rx: Math.PI / 2, ry: 0.24 }), GOLD, 0.1), p(at(cbox(0.1, 0.22, 0.06, 0.025), 0.17, 0.95, 0.18, { rz: -0.24 }), C.red, 0.06));
    for (let i = 0; i < 7; i++) K.push(flat(at(torus(Math.sqrt(0.43 ** 2 - (i * 0.11 - 0.33) ** 2), 0.012, 18, 3), head.x + (i * 0.11 - 0.33), head.y, 0, { ry: Math.PI / 2 }), PAL.metal[1]));
    for (let i = 0; i < 5; i++) K.push(flat(at(torus(Math.sqrt(0.43 ** 2 - (i * 0.13 - 0.26) ** 2), 0.012, 18, 3), head.x, head.y + (i * 0.13 - 0.26), 0, { rx: Math.PI / 2 }), PAL.metal[1]));
    bag.add('solid', moved(K, mx, 0.06, mz, { s: 1.08 }));
    // 풍선 다발
    const kn = V3(-2.35, 0.55, 1.75);
    bag.add('solid', p(at(cbox(0.3, 0.34, 0.3, 0.05), kn.x, 0.2, kn.z), C.sky, 0.1));
    [[0, 2.5, 0], [-0.36, 2.25, 0.12], [0.36, 2.2, 0.06], [-0.16, 1.9, 0.3], [0.2, 1.86, -0.26], [0.05, 2.12, 0.4], [-0.24, 2.05, -0.26]].forEach(([x, y, z], i) => {
      const q = V3(kn.x + x, y, kn.z + z), color = [C.red, C.yellow, '#4C86D9', C.mint, C.pink, PAL.roof.A[0], PAL.roof.D[0]][i];
      bag.add('shiny', p(at(lathe([[0.001, -0.3], [0.05, -0.28], [0.16, -0.14], [0.225, 0.04], [0.18, 0.2], [0.001, 0.27]], 14), q.x, q.y, q.z), color, 0.24));
      bag.add('solid', rope(V3(kn.x, 0.36, kn.z), V3(q.x, q.y - 0.29, q.z), { sag: 0, r: 0.008, seg: 1, color: WHITE }));
    });
    // 바깥 장대와 깃발 줄. 등은 extra에서 흔들린다
    const peak = V3(0, top + 0.6, cz), poles = [V3(-3.0, 2.8, 0.7), V3(3.0, 2.8, 0.5), V3(-1.75, 2.7, 2.4)], corner = (i) => V3(Math.cos(A(i)) * R, eave, cz + Math.sin(A(i)) * R);
    poles.forEach((q, i) => bag.add('solid', post(0.055, q.y + 0.1, { color: i < 2 ? C.navy : W[1] }).translate(q.x, q.y / 2, q.z), p(at(orb(0.085, 8, 6), q.x, q.y + 0.1, q.z), GOLD, 0.1)));
    bag.add('solid', flags(peak, poles[0], { n: 9, sag: 0.35 }), flags(peak, poles[1], { n: 9, sag: 0.35 }));
    const lines = [[poles[0], poles[2], 0.22, 3], [corner(2), poles[0], 0.24, 3], [corner(1), poles[1], 0.24, 3]]; // 가운데는 비워 큰북이 보이게 한다
    lines.forEach(([a, b, sag]) => bag.add('solid', rope(a, b, { sag, r: 0.016, seg: 8, color: '#5A4A3A' })));
    bag.add('fine', [[-3.0, -0.6], [3.0, -0.8], [0.3, 2.65]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.28), x, 0, z)));
    return {
      data: { anchor: 6.2, size: [6.3, 5.5], door: V3(0, 0, 3.0), name: 'plaza' },
      extra(group) {
        // 청사초롱: 위는 붉고 아래는 푸르다
        lines.forEach(([a, b, sag, k], n) => {
          for (let i = 0; i < k; i++) {
            const q = along(a, b, sag, (i + 0.5) / k);
            const lamp = finish('plaza-lamp', () => new Bag().add('glow', p(at(lathe([[0.1, 0], [0.155, -0.08], [0.165, -0.19]], 12), 0, -0.1, 0), '#F0574A', 0.1), p(at(lathe([[0.165, -0.19], [0.155, -0.3], [0.1, -0.38]], 12), 0, -0.1, 0), '#5FA0EE', 0.1))
              .add('glow', flat(at(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 10), 0, -0.09, 0), GOLD), flat(at(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 10), 0, -0.49, 0), GOLD), flat(at(new THREE.BoxGeometry(0.014, 0.1, 0.014), 0, -0.04, 0), IRON), rod(V3(0, -0.5, 0), V3(0, -0.72, 0), 0.02, { seg: 5, color: C.red })));
            lamp.position.copy(q);
            group.add(move(lamp, (t) => { lamp.rotation.z = Math.sin(t * 1.6 + i * 0.9 + n * 1.7) * 0.16; lamp.rotation.x = Math.sin(t * 1.2 + i + n) * 0.08; }));
          }
        });
        const flag = waving(() => tinted(8, 3, (u, v) => [u * 0.95, -v * 0.5 * (1 - u * 0.75) - u * 0.19, 0], (i, j) => (j === 1 ? WHITE : C.yellow), { both: true, shade: 0.04 }), { amp: 0.14, span: 0.95, pole: true });
        flag.position.set(0.04, top + 1.32, cz);
        group.add(flag);
      },
    };
  },

  // 도서관: 푸른 용이 지붕을 넘어 다니는 주황 기와집. 큰 창으로 책장이 보이고, 앞마당에서 큰 책이 책장을 넘긴다
  library(bag) {
    const z0 = -1.1, b = new Bag(), frame = '#5B7F63', rand = rngOf(23);
    const c = cottage(b, { w: 5.3, d: 3.0, wallH: 2.75, rise: 2.0, over: 0.5, side: 0.4, colors: PAL.roof.A, seed: 91, tone: 0, cols: 10, rows: 5, frame });
    cottageFine(b, c, { seed: 91, clear: [0.8, 2.6] });
    const fz = 1.53, y0 = c.y0;
    for (const s of [1, -1]) dressedWindow(b, s * 2.68, y0 + 1.45, 0, (s * Math.PI) / 2, { frame, shut: C.yellow, span: 1.3, y0, y1: c.y1, seed: 93 + s });
    // 큰 창 안의 책장: 불빛 바탕, 선반 셋, 책등
    const ww = 2.9, wh = 1.95, wx = -0.85, wy = y0 + 1.42;
    b.add('glow', p(at(new THREE.PlaneGeometry(ww, wh), wx, wy, fz + 0.01), '#F4C67E', 0.2));
    const spine = [C.red, '#4C86D9', C.yellow, PAL.leaf[1], C.navy, PAL.roof.A[0], C.mint, PAL.roof.D[0], C.pink, WHITE];
    for (let r = 0; r < 3; r++) {
      const y = wy - wh / 2 + 0.05 + r * 0.64;
      b.add('solid', p(at(cbox(ww, 0.07, 0.16, 0.02), wx, y, fz + 0.06), W[1], 0.06));
      for (let x = wx - ww / 2 + 0.08; x < wx + ww / 2 - 0.12;) {
        const w = 0.08 + rand() * 0.06, h = 0.34 + rand() * 0.17, color = pick(spine, rand), tilt = rand() < 0.1 ? 0.2 : 0;
        if (rand() < 0.07) { b.add('solid', p(at(orb(0.12, 8, 6), x + 0.13, y + 0.16, fz + 0.09), C.sky, 0.2)); x += 0.3; continue; }
        b.add('solid', p(at(new THREE.BoxGeometry(w, h, 0.1), x + w / 2 + tilt * 0.2, y + 0.035 + h / 2, fz + 0.075, { rz: -tilt }), color, 0.1), flat(at(decal(w * 0.98, 0.035, darker(color, 1.25)), x + w / 2 + tilt * 0.2, y + 0.035 + h * 0.74, fz + 0.127, { rz: -tilt }), darker(color, 1.25)));
        x += w + 0.012 + tilt * 0.5;
      }
    }
    for (const s of [1, -1]) b.add('solid', bar(V3(wx + (s * ww) / 2, wy - wh / 2 - 0.06, fz + 0.08), V3(wx + (s * ww) / 2, wy + wh / 2 + 0.06, fz + 0.08), 0.15, WHITE, 0.24), bar(V3(wx + s * 0.5, wy - wh / 2, fz + 0.12), V3(wx + s * 0.5, wy + wh / 2, fz + 0.12), 0.075, WHITE));
    b.add('solid', bar(V3(wx - ww / 2 - 0.1, wy + wh / 2, fz + 0.08), V3(wx + ww / 2 + 0.1, wy + wh / 2, fz + 0.08), 0.16, WHITE, 0.26), p(at(cbox(ww + 0.42, 0.13, 0.42, 0.04), wx, wy - wh / 2 - 0.09, fz + 0.15), WHITE, 0.08));
    b.add('fine', at(shadeBand(ww - 0.1, 0.34, '#C08B4E', 0.5), wx, wy + wh / 2 - 0.22, fz + 0.135));
    door(b, 1.75, y0, fz, { w: 1.05, h: 1.85, color: '#3F7F6A', frame: WHITE, steps: 2, arch: true });
    b.place(lantern(0.95), 1.02, y0 + 2.15, fz + 0.2);
    b.add('fine', moved(doorMat(C.red, 0.9), 1.75, 0.02, fz + 1.05));
    bag.place(b, 0, 0, z0);
    // 지붕을 넘는 푸른 용: 물결치는 몸통. 배는 크림빛, 등에는 노란 갈기
    const ry = c.ridgeY, D = (x, y, z) => V3(x, ry + y, z0 + z), back = new THREE.CatmullRomCurve3([D(-3.0, 1.05, -0.35), D(-2.72, 0.42, -0.1), D(-2.1, 0.12, 0.3), D(-1.35, 0.72, 0.25), D(-0.6, 0.16, -0.15), D(0.2, 0.66, -0.1), D(0.95, 0.22, 0.35), D(1.65, 0.78, 0.45), D(1.95, 1.42, 0.62)]);
    const N = 56, thick = (v) => 0.07 + 0.25 * Math.sin(Math.min(1, v * 1.5) * Math.PI / 2) - Math.max(0, v - 0.82) * 0.35, frames = (v) => { const q = back.getPoint(v), t = back.getTangent(v), side = V3(-t.z, 0, t.x).normalize(), up = V3().crossVectors(side, t).normalize(); if (up.y < 0) up.negate(); return { q, t, side, up }; };
    bag.add('solid', tinted(12, N, (u, v) => { const f = frames(v), a = u * TAU, r = thick(v); return f.q.addScaledVector(f.side, Math.cos(a) * r).addScaledVector(f.up, Math.sin(a) * r).toArray(); }, (i, j) => (i >= 7 && i <= 10 ? (j % 2 ? '#FFF0CF' : '#F2DCA8') : (i + j) % 2 ? '#3E8FD0' : '#2F78BC'), { both: true, shade: 0.1 }));
    for (let i = 1; i < 26; i++) { const v = i / 26, f = frames(v), r = thick(v), h = 0.16 + 0.1 * Math.sin(v * Math.PI), a = f.q.clone().addScaledVector(f.up, r * 0.9); bag.add('solid', poly([a.clone().addScaledVector(f.t, -0.1).toArray(), a.clone().addScaledVector(f.t, 0.1).toArray(), a.clone().addScaledVector(f.up, h).addScaledVector(f.t, -0.12).toArray()], i % 2 ? C.yellow : PAL.roof.A[2], { both: true })); }
    for (let i = 0; i < 5; i++) bag.add('solid', at(poly([[0, 0, 0], [0.09, 0.2, 0], [0, 0.46, 0], [-0.07, 0.2, 0]], i % 2 ? C.yellow : PAL.roof.A[2], { both: true }), -3.0, ry + 1.0, z0 - 0.35, { rz: 0.75 - i * 0.36 }));
    // 용머리: 앞을 내려다본다
    const H = [], blue = '#3E8FD0', cream = '#FFF0CF';
    H.push(p(at(orb(0.42, 16, 12), 0, 0, 0, { s: [1, 0.92, 1] }), blue, 0.16), p(at(rbox(0.62, 0.36, 0.62, 0.17, 4), 0, -0.1, 0.44), blue, 0.14), p(at(rbox(0.52, 0.17, 0.52, 0.08, 3), 0, -0.3, 0.38, { rx: 0.2 }), cream, 0.1), flat(at(rbox(0.46, 0.1, 0.44, 0.045, 2), 0, -0.23, 0.45, { rx: 0.1 }), '#C24A45'));
    for (const s of [1, -1]) {
      H.push(p(at(orb(0.15, 12, 9), s * 0.23, 0.26, 0.24), WHITE, 0.04), flat(at(orb(0.085, 10, 7), s * 0.235, 0.27, 0.335), PAL.ink), flat(at(orb(0.028, 6, 4), s * 0.2, 0.31, 0.41), '#FFFFFF'), p(at(cbox(0.26, 0.07, 0.12, 0.03), s * 0.23, 0.45, 0.24, { rz: -s * 0.22 }), C.yellow, 0.06));
      H.push(p(at(orb(0.08, 8, 6), s * 0.17, 0.05, 0.72), darker(blue, 0.9), 0.1), flat(at(orb(0.03, 6, 4), s * 0.18, 0.06, 0.79), PAL.ink));
      H.push(rope(V3(s * 0.26, -0.05, 0.66), V3(s * 0.78, 0.12, 0.72), { sag: 0.16, r: 0.024, seg: 7, color: C.yellow }));
      H.push(rod(V3(s * 0.16, 0.34, -0.08), V3(s * 0.26, 0.68, -0.26), 0.05, { color: GOLD }), rod(V3(s * 0.26, 0.68, -0.26), V3(s * 0.22, 0.95, -0.44), 0.036, { color: GOLD }), rod(V3(s * 0.25, 0.64, -0.24), V3(s * 0.44, 0.84, -0.26), 0.032, { color: GOLD }));
      H.push(at(poly([[0, 0, 0], [s * 0.24, 0.12, 0], [s * 0.42, 0.02, 0], [s * 0.2, -0.1, 0]], PAL.roof.A[2], { both: true }), s * 0.36, 0.08, -0.04));
      for (const x of [0.1, 0.22]) H.push(flat(at(new THREE.ConeGeometry(0.03, 0.09, 5), s * x, -0.2, 0.68, { rx: Math.PI }), WHITE));
    }
    for (let i = 0; i < 9; i++) H.push(at(poly([[-0.09, 0, 0], [0.09, 0, 0], [0, 0.42, -0.1]], i % 2 ? C.yellow : PAL.roof.A[2], { both: true }), Math.sin((i / 8 - 0.5) * 3.4) * 0.34, Math.cos((i / 8 - 0.5) * 3.4) * 0.3, -0.22, { rz: -(i / 8 - 0.5) * 3.0, rx: -0.5 }));
    bag.add('solid', moved(H, 1.98, ry + 1.62, z0 + 0.72, { ry: -0.22, rx: 0.2, s: 0.95 }));
    // 앞마당의 큰 책: 받침대 위에 펼쳐 세웠다. 넘어가는 책장은 extra
    const bx = -1.55, bz = 1.55, K = [];
    for (const s of [1, -1]) {
      K.push(p(at(sheet(8, 1, (u, v) => [s * (0.02 + u * 0.98), 1.26 * (1 - v), 0.03 + Math.sin(u * Math.PI * 0.9) * 0.05], { both: true }), 0, 0, -0.1), '#3F7F6A', 0.1));
      K.push(p(at(cbox(1.03, 1.34, 0.07, 0.03), s * 0.52, 0.63, -0.07, { ry: -s * 0.12 }), '#3F7F6A', 0.12));
      const page = (lift) => (u, v) => [s * (0.01 + u * 0.95), 1.22 * (1 - v) + 0.02, lift + Math.sin(u * Math.PI * 0.8) * 0.13 + u * 0.05];
      K.push(p(sheet(8, 2, page(0.05), { both: true }), '#FFFBF0', 0.04));
      for (let k = 0; k < 3; k++) K.push(flat(at(new THREE.BoxGeometry(0.02, 1.2, 0.03), s * 0.965, 0.63, 0.1 - k * 0.035), k % 2 ? '#E2D6BC' : '#F4EAD3'));
      const on = (u, y, w, h, color) => { const [x, , z] = page(0.062)(u, 0); return flat(at(new THREE.PlaneGeometry(w, h), x, y, z, { ry: -s * 0.1 }), color); };
      if (s > 0) for (let k = 0; k < 6; k++) K.push(on(0.5, 1.05 - k * 0.16, k === 5 ? 0.4 : 0.66, 0.045, '#A89C88'));
      else K.push(on(0.5, 0.68, 0.72, 0.86, '#CFE8F2'), flat(at(new THREE.CircleGeometry(0.12, 14), -0.68, 0.94, 0.26), C.yellow), at(poly([[-0.8, 0.27, 0], [-0.52, 0.74, 0], [-0.24, 0.27, 0]], PAL.leaf[2]), 0, 0, 0.26), at(poly([[-0.55, 0.27, 0], [-0.34, 0.56, 0], [-0.16, 0.27, 0]], PAL.leaf[1]), 0, 0, 0.27));
    }
    K.push(p(at(cbox(0.12, 1.36, 0.1, 0.03), 0, 0.63, -0.1), darker('#3F7F6A', 0.8), 0.1), at(poly([[0.06, 1.28, 0.1], [0.2, 1.28, 0.12], [0.2, 0.42, 0.24], [0.13, 0.52, 0.22], [0.06, 0.42, 0.2]], C.red, { both: true }), 0.1, 0, 0.05));
    bag.add('solid', moved(K, bx, 0.42, bz, { rx: -0.16 }), p(at(cbox(1.7, 0.2, 0.5, 0.05), bx, 0.32, bz), W[1], 0.1), [-0.62, 0.62].map((x) => p(at(cbox(0.2, 0.26, 0.42, 0.04), bx + x, 0.12, bz), W[3], 0.1)));
    // 야외 책 읽는 자리: 나무 의자, 책 더미 상, 줄무늬 양산
    const ux = 2.15, uz = 1.55;
    bag.add('solid', moved(bench(2, 1.3), ux, 0, uz - 0.1, { ry: -0.35 }));
    [[0.5, 0.13, C.red], [0.44, 0.11, '#4C86D9'], [0.48, 0.12, C.yellow]].reduce((y, [w, h, color], i) => { bag.add('solid', p(at(cbox(w, h, w * 0.76, 0.02), 1.05, y + h / 2, uz + 0.75, { ry: i * 0.5 }), color, 0.08), p(at(new THREE.BoxGeometry(w * 0.99, h * 0.62, w * 0.72), 1.055, y + h / 2, uz + 0.76, { ry: i * 0.5 }), '#FFFBF0', 0)); return y + h; }, 0);
    bag.place(itemBag('picturebook'), 1.05, 0.37, uz + 0.75, { ry: 0.4, s: 0.9 });
    bag.add('solid', post(0.045, 2.5, { color: WHITE }).translate(2.85, 1.25, uz - 0.35), tinted(16, 5, (u, v) => { const a = u * TAU, r = v * 0.95; return [2.85 + Math.cos(a) * r, 2.62 - v * v * 0.4 - (v > 0.9 ? 0.06 * Math.abs(Math.sin(u * TAU * 4)) : 0), uz - 0.35 + Math.sin(a) * r]; }, (i) => ((i >> 1) % 2 ? WHITE : '#5E9E86'), { both: true, flip: true }), p(at(orb(0.07, 8, 5), 2.85, 2.65, uz - 0.35), GOLD));
    bag.add('solid', moved(pottedPlant(31, { s: 1.15 }), 0.75, 0, 0.95), moved(pottedPlant(36, { s: 1.0 }), -2.85, 0, 0.75));
    bag.add('fine', [[-2.9, 1.7], [0.2, 0.75], [3.0, 0.7]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.3), x, 0, z)));
    return {
      data: { anchor: 6.9, size: [6.2, 5.3], door: V3(1.75, 0, 2.2), name: 'library' },
      extra(group) {
        // 책장이 오른쪽에서 왼쪽으로 넘어간다
        const leaf = new THREE.Mesh(p(sheet(8, 2, (u, v) => [0.01 + u * 0.93, 1.2 * (1 - v) + 0.02, 0], { both: true }), '#FFF8E6', 0.05), MAT.toy);
        const pos = leaf.geometry.attributes.position, rest = pos.array.slice(), hold = new THREE.Group();
        hold.position.set(bx, 0.42, bz);
        hold.rotation.x = -0.16;
        leaf.castShadow = true;
        hold.add(move(leaf, (t) => {
          const k = Math.min(1, ((t * 0.28) % 1) * 1.7), turn = k * k * (3 - 2 * k) * (Math.PI - 0.3) + 0.15;
          for (let i = 0; i < pos.count; i++) { const x = rest[i * 3], a = turn - Math.sin(k * Math.PI) * 0.55 * (x / 0.94); pos.setXYZ(i, Math.cos(a) * x, rest[i * 3 + 1], 0.075 + Math.sin(a) * x + 0.06 * Math.sin((x / 0.94) * Math.PI * 0.8)); }
          pos.needsUpdate = true;
        }));
        group.add(hold);
      },
    };
  },

  // 강아지 공원: 뼈다귀 간판을 얹은 큰 개집, 뛰어넘는 고리와 굴, 진돗개 누렁이와 흰둥이
  dogpark(bag) {
    const lawn = [PAL.grass[0], PAL.grass[2], PAL.grass[1]], rand = rngOf(19);
    yard(bag, 6.3, 5.4, { color: lawn[0], edge: null, h: 0.08, seed: 4, e: 9 });
    for (let i = 0; i < 16; i++) { const a = rand() * TAU, r = Math.sqrt(rand()); bag.add('fine', flat(at(new THREE.CircleGeometry(0.16 + rand() * 0.2, 7), Math.cos(a) * r * 2.6, 0.083 + i * 0.0004, Math.sin(a) * r * 2.1, { rx: -Math.PI / 2, s: [1.5, 1, 1] }), lawn[1 + (i % 2)])); }
    bag.add('solid', p(at(sheet(10, 6, (u, v) => { const x = (u - 0.5) * 2, w = 0.42 + 0.12 * Math.sin(v * 5); return [x * w - 0.3 - Math.sin(v * 2.4) * 0.35, 0.095, 2.75 - v * 2.6]; }, { flip: true }), 0, 0, 0), PAL.soil[2], 0));
    // 흰 말뚝 울타리(앞 가운데는 연다)
    const stake = (h) => { const q = new THREE.Shape([[-0.075, 0], [0.075, 0], [0.075, h - 0.1], [0, h], [-0.075, h - 0.1]].map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(q, { depth: 0.05, bevelEnabled: false }); };
    const fence = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), m = Math.round(len / 0.31), side = V3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(-0.03);
      for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; bag.add('solid', p(at(stake(0.72 + rand() * 0.05), lerp(x0, x1, t), 0, lerp(z0, z1, t), { ry }), WHITE, 0.16, i)); }
      for (const y of [0.24, 0.52]) bag.add('solid', bar(V3(x0, y, z0).add(side), V3(x1, y, z1).add(side), 0.07, PAL.plaster[1], 0.05));
    };
    fence(-2.95, -2.5, 2.95, -2.5); fence(-3.0, 1.9, -3.0, -2.45); fence(3.0, -2.45, 3.0, 1.9); fence(-2.9, 2.35, -1.05, 2.45); fence(1.05, 2.45, 2.9, 2.35);
    for (const s of [1, -1]) bag.add('solid', post(0.1, 1.05, { color: C.red }).translate(s * 1.0, 0.52, 2.47), p(at(orb(0.13, 10, 7), s * 1.0, 1.12, 2.47), C.yellow, 0.1));
    // 큰 개집: 널벽, 둥근 문, 벽돌빛 기와
    const hx = -1.45, hz = -1.2, hw = 2.2, hd = 1.75, wh = 1.45, b = new Bag();
    b.add('solid', p(at(cbox(hw + 0.3, 0.2, hd + 0.35, 0.05), 0, 0.16, 0.03), PAL.stone[1], 0.1));
    for (let i = 0; i < 5; i++) b.add('solid', p(at(cbox(hw, 0.285, hd, 0.035), 0, 0.4 + i * 0.29, 0), i % 2 ? '#F3E0BB' : '#EBD2A2', 0.1, i));
    const gh = 1.12;
    b.add('solid', p(new THREE.ExtrudeGeometry(new THREE.Shape([[-hw / 2, 0], [hw / 2, 0], [0, gh]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: hd, bevelEnabled: false }).translate(0, 0.25 + wh, -hd / 2), '#F3E0BB', 0.08));
    for (const s of [1, -1]) for (const z of [hd / 2, -hd / 2]) b.add('solid', bar(V3((s * hw) / 2, 0.25, z), V3((s * hw) / 2, 0.3 + wh, z), 0.15, C.red));
    b.add('solid', moved(tiledRoof({ width: hd + 0.7, run: hw / 2 + 0.32, rise: 1.42, cols: 4, rows: 4, colors: PAL.brick, seed: 14, thick: 0.13, ridgeSize: 0.9, fasciaColor: WHITE }), 0, 0.25 + wh + gh + 0.14, 0, { ry: Math.PI / 2 }));
    for (const s of [1, -1]) b.add('solid', bar(V3(0, 0.25 + wh + gh + 0.02, hd / 2 + 0.33), V3(s * (hw / 2 + 0.28), 0.3 + wh - 0.34, hd / 2 + 0.33), 0.12, WHITE, 0.22));
    const arch = (r, h) => (q) => { q.moveTo(-r, 0); q.lineTo(r, 0); q.lineTo(r, h); q.absarc(0, h, r, 0, Math.PI, false); q.lineTo(-r, 0); };
    b.add('solid', p(at(cutout(arch(0.56, 0.72), 0.1, 0.03, 10), 0, 0.27, hd / 2 - 0.02), WHITE, 0.08), flat(at(new THREE.ShapeGeometry((() => { const q = new THREE.Shape(); arch(0.43, 0.72)(q); return q; })(), 12), 0, 0.27, hd / 2 + 0.085), '#5A4030'));
    b.add('solid', p(at(orb(0.36, 12, 6), 0.02, 0.27, hd / 2 + 0.14, { s: [1.15, 0.35, 0.55] }), C.sky, 0.1));
    for (const s of [1, -1]) { b.add('glow', flat(at(new THREE.CircleGeometry(0.2, 16), s * (hw / 2 + 0.012), 1.05, 0, { ry: (s * Math.PI) / 2 }), PAL.glow)); b.add('solid', p(at(torus(0.22, 0.05, 18, 6), s * (hw / 2 + 0.02), 1.05, 0, { ry: Math.PI / 2 }), C.red, 0.1)); }
    // 뼈다귀와 빨간 공 간판
    const bone = (len, r) => [p(at(capsule(r * 0.62, len, 12), 0, 0, 0, { rz: Math.PI / 2 }), '#FFF6E2', 0.16), ...[1, -1].flatMap((s) => [1, -1].map((k) => p(at(orb(r, 14, 10), s * (len / 2 + r * 0.3), k * r * 0.72, 0), '#FFF6E2', 0.18)))];
    b.add('solid', moved(bone(1.05, 0.3), 0, 3.42, hd / 2 + 0.1, { rz: 0.08 }), p(at(orb(0.34, 18, 13), 0.62, 3.86, hd / 2 + 0.2), C.red, 0.2), p(at(torus(0.34, 0.035, 24, 5), 0.62, 3.86, hd / 2 + 0.2, { rx: 0.5, ry: 0.5 }), WHITE, 0.05), rod(V3(-0.4, 2.7, hd / 2), V3(-0.4, 3.4, hd / 2 + 0.06), 0.05, { color: W[3] }), rod(V3(0.4, 2.7, hd / 2), V3(0.4, 3.45, hd / 2 + 0.06), 0.05, { color: W[3] }));
    b.add('fine', moved(mossTuft(0.12, 4), -1.1, 0.24, 0.95), at(shadeBand(hw - 0.2, 0.3, '#EBD2A2', 0.62), 0, 1.52, hd / 2 + 0.006));
    bag.place(b, hx, 0.05, hz, { ry: 0.12 });
    // 굴: 파랑과 노랑 줄무늬
    bag.add('solid', at(tinted(14, 14, (u, v) => { const a = u * Math.PI, r = 0.62 + (Math.round(v * 14) % 2) * 0.035; return [(v - 0.5) * 2.1, Math.sin(a) * r * 1.05, Math.cos(a) * r]; }, (i, j) => ((j >> 1) % 2 ? C.yellow : '#4C86D9'), { both: true, shade: 0.24 }), 1.75, 0.06, -1.65, { ry: 0.3 }));
    for (const s of [1, -1]) bag.add('solid', at(p(at(torus(0.64, 0.055, 18, 6, Math.PI), s * 1.05, 0, 0, { ry: Math.PI / 2, s: [1, 1.05, 1] }), C.red, 0.1), 1.75, 0.06, -1.65, { ry: 0.3 }));
    // 뛰어넘는 고리와 낮은 가로대
    const ring = [at(tinted(28, 7, (u, v) => { const q = u * TAU, w = v * TAU; return [Math.cos(q) * (0.52 + Math.cos(w) * 0.085), Math.sin(q) * (0.52 + Math.cos(w) * 0.085), Math.sin(w) * 0.085]; }, (i) => ((i >> 1) % 2 ? WHITE : C.red), { flip: true, shade: 0.12 }), 0, 1.0, 0)];
    for (const s of [1, -1]) ring.push(bar(V3(s * 0.72, 0, 0), V3(s * 0.72, 1.55, 0), 0.1, '#4C86D9'), p(at(cbox(0.14, 0.09, 0.66, 0.03), s * 0.72, 0.05, 0), '#4C86D9', 0.1), bar(V3(s * 0.6, 1.0, 0), V3(s * 0.72, 1.0, 0), 0.08, WHITE), p(at(orb(0.085, 8, 6), s * 0.72, 1.6, 0), C.yellow, 0.1));
    bag.add('solid', moved(ring, 2.05, 0.06, 0.15, { ry: -0.35 }));
    // 진돗개: 누런 털과 흰 털. 선 귀, 말린 꼬리(꼬리는 extra에서 흔든다)
    const dog = (coat, belly, sit) => {
      const g = [], ink = '#33302E', skin = (geo, k = 0.2) => p(geo, coat, k), body = sit ? -0.72 : 0;
      const spine = V3(0, sit ? 0.42 : 0.5, 0);
      g.push(skin(at(at(lathe([[0.001, -0.42], [0.16, -0.38], [0.21, -0.2], [0.185, 0.02], [0.215, 0.24], [0.15, 0.4], [0.001, 0.45]], 14), 0, 0, 0, { rx: Math.PI / 2 }), 0, spine.y, spine.z, { rx: body })));
      const on = (y, z) => V3(0, spine.y + y * Math.cos(body) - z * Math.sin(body), spine.z + y * Math.sin(body) + z * Math.cos(body)), chest = on(-0.02, 0.26), neck = on(0.12, 0.34), hd2 = neck.clone().add(V3(0, 0.3, 0.12));
      g.push(p(at(orb(0.19, 12, 9), chest.x, chest.y - 0.02, chest.z + 0.05, { s: [0.92, 1.15, 0.8] }), belly, 0.12), skin(at(orb(0.19, 12, 8), 0, (neck.y + hd2.y) / 2, (neck.z + hd2.z) / 2, { s: [0.88, 1.3, 0.88], rx: 0.35 })));
      // 머리: 넓은 볼, 뾰족한 주둥이
      g.push(skin(at(orb(0.23, 16, 12), hd2.x, hd2.y, hd2.z, { s: [1, 0.92, 0.95] })), p(at(orb(0.165, 12, 9), 0, hd2.y - 0.075, hd2.z + 0.08, { s: [1.2, 0.75, 0.9] }), belly, 0.08), p(at(lathe([[0.13, 0], [0.105, 0.1], [0.075, 0.2], [0.05, 0.235], [0.001, 0.245]], 12), 0, hd2.y - 0.05, hd2.z + 0.14, { rx: Math.PI / 2 + 0.12, s: [1, 1, 0.82] }), belly, 0.06));
      g.push(flat(at(orb(0.048, 9, 6), 0, hd2.y - 0.045, hd2.z + 0.385, { s: [1.15, 0.85, 0.8] }), ink), p(at(orb(0.05, 8, 5), 0, hd2.y - 0.165, hd2.z + 0.27, { s: [0.9, 0.35, 1.5], rx: 0.5 }), '#F08A94', 0.05));
      for (const s of [1, -1]) {
        g.push(flat(at(orb(0.034, 9, 7), s * 0.1, hd2.y + 0.035, hd2.z + 0.2), ink), flat(at(orb(0.011, 5, 4), s * 0.092, hd2.y + 0.05, hd2.z + 0.23), '#FFFFFF'));
        g.push(skin(at(new THREE.ConeGeometry(0.1, 0.25, 4, 1), s * 0.14, hd2.y + 0.25, hd2.z - 0.02, { rz: -s * 0.2, rx: 0.12, ry: s * 0.5, s: [1, 1, 0.6] }), 0.1), flat(at(poly([[-0.045, -0.07, 0], [0.045, -0.07, 0], [0, 0.085, 0]], '#F2B8B0'), s * 0.138, hd2.y + 0.235, hd2.z + 0.045, { rz: -s * 0.2, rx: -0.12 }), '#F2B8B0'));
        // 다리: 서 있으면 넷 다 곧고, 앉으면 뒷다리를 접는다
        const leg = (a, q, r) => g.push(p(at(capsule(r, Math.max(0.01, a.distanceTo(q) - r), 9), (a.x + q.x) / 2, (a.y + q.y) / 2, (a.z + q.z) / 2, { rx: Math.atan2(q.z - a.z, q.y - a.y) + Math.PI }), coat, 0.16), p(at(orb(0.075, 9, 6), q.x, 0.05, q.z + 0.035, { s: [0.9, 0.7, 1.25] }), belly, 0.08));
        const f = on(-0.08, 0.2);
        leg(V3(s * 0.12, f.y, f.z + (sit ? 0.1 : 0)), V3(s * 0.12, 0.07, f.z + (sit ? 0.18 : 0.02)), 0.06);
        const r = on(-0.05, -0.27);
        if (sit) g.push(skin(at(orb(0.17, 12, 8), s * 0.15, 0.2, r.z + 0.06, { s: [0.7, 1, 1.15] })), p(at(orb(0.075, 9, 6), s * 0.17, 0.05, r.z + 0.26, { s: [0.9, 0.7, 1.5] }), belly, 0.08));
        else { g.push(skin(at(orb(0.13, 10, 8), s * 0.12, r.y - 0.04, r.z, { s: [0.75, 1.15, 1] }))); leg(V3(s * 0.12, r.y - 0.1, r.z - 0.02), V3(s * 0.12, 0.07, r.z - 0.04), 0.055); }
      }
      g.push(p(at(torus(0.165, 0.032, 18, 6), 0, neck.y + 0.11, neck.z + 0.04, { rx: Math.PI / 2 - 0.35 }), C.red, 0.06), p(at(drum(0.045, 0.045, 0.02, { seg: 10, bevel: 0.006 }), 0, neck.y - 0.02, neck.z + 0.21, { rx: Math.PI / 2 }), C.yellow));
      return { parts: g, tail: on(sit ? 0.02 : 0.14, -0.4) };
    };
    const tan = ['#E3AE68', '#FFF1D8'], white = ['#FBF6EC', '#FFFFFF'];
    const pack = [[dog(...tan, true), 0.05, 1.15, 0.12, 1.3, tan], [dog(...white, false), 1.55, 1.35, -0.75, 1.3, white]];
    for (const [d, x, z, ry, s] of pack) bag.add('solid', moved(d.parts, x, 0.09, z, { ry, s }));
    // 밥그릇, 공, 작은 뼈
    for (const [x, color, fill] of [[-0.62, C.red, '#8B5830'], [-1.15, '#4C86D9', C.sky]]) bag.add('solid', p(at(lathe([[0.2, 0], [0.16, 0.13], [0.13, 0.13], [0.12, 0.07]], 14), x, 0.09, 0.45), color, 0.12), flat(at(new THREE.CircleGeometry(0.13, 12), x, 0.19, 0.45, { rx: -Math.PI / 2 }), fill));
    bag.add('solid', moved(bone(0.24, 0.07), -1.75, 0.17, 1.35, { ry: 0.6 }), p(at(orb(0.15, 12, 9), -2.3, 0.23, 1.75), C.yellow, 0.18), flat(at(torus(0.15, 0.016, 16, 4), -2.3, 0.23, 1.75, { rx: 0.8, ry: 0.4 }), WHITE));
    bag.add('fine', [[-2.7, 0.4], [2.7, 1.6], [0.75, -2.2], [-2.6, -2.2], [2.75, -0.7]].flatMap(([x, z], i) => [...moved(grassClump(i + 3, 0.3), x, 0.06, z), ...moved(bloom(0.08, [WHITE, C.yellow, C.pink][i % 3]), x + 0.15, 0.24, z + 0.1, { rx: -0.8 })]));
    return {
      data: { anchor: 4.8, size: [6.2, 5.4], door: V3(0, 0, 3.0), name: 'dogpark', trees: [['round', 0.45, -2.2, 0.46]] },
      extra(group) {
        pack.forEach(([d, x, z, ry, s, [coat, tip]], i) => {
          const tail = finish(`dog-tail-${i}`, () => {
            const g = [], n = 15, pt = (t) => { const a = t * 4.2; return V3(0, 0.06 + Math.sin(a - 0.5) * 0.15 + 0.07, -0.02 - Math.cos(a - 0.5) * 0.13 + 0.12); };
            for (let k = 0; k <= n; k++) g.push(p(at(orb(0.075 * (1 - k * 0.026), 9, 6), 0, pt(k / n).y, pt(k / n).z), k > 11 ? tip : coat, 0.12));
            return new Bag().add('solid', g);
          });
          const hold = new THREE.Group();
          hold.position.set(x, 0.09, z);
          hold.rotation.y = ry;
          hold.scale.setScalar(s);
          tail.position.copy(d.tail);
          hold.add(move(tail, (t) => { tail.rotation.z = Math.sin(t * 9 + i * 1.5) * 0.42 * (0.55 + 0.45 * Math.sin(t * 0.9 + i)); }));
          group.add(hold);
        });
      },
    };
  },

  // 목공소: 짓다 만 기와집. 반은 검은 기와, 반은 서까래가 드러났다. 앞에는 소나무 통나무와 톱, 커다란 망치
  wood(bag) {
    const pine = ['#D9A766', '#CF9A58', '#E3B679', '#C28C4C'], tile = ['#5B616B', '#525862', '#676E79', '#474C56'], rand = rngOf(31);
    const cx = 0.2, cz = -1.05, hw = 1.95, hd = 1.15, base = 0.34, ph = 2.1;
    // 기단과 마루
    bag.add('solid', p(at(cbox(4.7, base - 0.06, 3.1, 0.06), cx, (base - 0.06) / 2, cz), PAL.stone[1], 0.14));
    for (let i = 0; i < 22; i++) { const front = i < 14, x = front ? cx - 2.3 + (i % 7) * 0.77 : cx + (i % 2 ? 2.37 : -2.37), z = front ? cz + (i < 7 ? 1.57 : -1.57) : cz - 1.2 + ((i - 14) >> 1) * 0.8; bag.add('solid', p(at(cbox(front ? 0.74 : 0.2, 0.26 + rand() * 0.08, front ? 0.2 : 0.76, 0.05), x, 0.15, z), pick(PAL.stone, rand), 0.14, i)); }
    for (let i = 0; i < 9; i++) bag.add('solid', plank(0.4, 0.08, 2.35, i, { tones: pine }).translate(cx - 1.68 + i * 0.42, base + 0.26, cz));
    // 주춧돌, 둥근 기둥, 들보와 도리
    const xs = [-hw, 0, hw];
    for (const x of xs) for (const s of [1, -1]) bag.add('solid', p(at(drum(0.21, 0.27, 0.2, { seg: 10, bevel: 0.04 }), cx + x, base + 0.06, cz + s * hd), PAL.stone[2], 0.12), post(0.13, ph, { color: pine[1], seg: 12 }).translate(cx + x, base + ph / 2 + 0.1, cz + s * hd), p(at(cbox(0.34, 0.16, 0.4, 0.04), cx + x, base + ph + 0.12, cz + s * hd), pine[3], 0.1));
    const by = base + ph + 0.27;
    for (const s of [1, -1]) bag.add('solid', bar(V3(cx - hw - 0.35, by - 0.32, cz + s * hd), V3(cx + hw + 0.35, by - 0.32, cz + s * hd), 0.15, pine[0], 0.12), rod(V3(cx - hw - 0.5, by + 0.02, cz + s * hd), V3(cx + hw + 0.5, by + 0.02, cz + s * hd), 0.12, { seg: 10, color: pine[2] }));
    for (const x of xs) bag.add('solid', bar(V3(cx + x, by + 0.02, cz - hd - 0.25), V3(cx + x, by + 0.02, cz + hd + 0.25), 0.2, pine[1], 0.16), post(0.09, 0.72, { color: pine[0] }).translate(cx + x, by + 0.42, cz), p(at(cbox(0.36, 0.12, 0.26, 0.03), cx + x, by + 0.72, cz), pine[3], 0.08));
    // 지붕: 처마로 갈수록 눕고 양 끝이 들리는 곡선
    const run = 1.95, rise = 1.02, eave = by - 0.02, W2 = hw + 0.62;
    const roof = (x, t, s, up = 0) => V3(cx + x, eave + rise * Math.max(0, 1 - t) ** 1.4 + 0.24 * Math.abs(x / W2) ** 3 * (0.35 + t * 0.65) + up, cz + s * t * run);
    bag.add('solid', rod(V3(cx - W2 + 0.08, eave + rise - 0.02, cz), V3(cx + W2 - 0.08, eave + rise - 0.02, cz), 0.13, { seg: 10, color: pine[2] }));
    for (const s of [1, -1]) for (let i = 0; i < 15; i++) {
      const x = lerp(-W2 + 0.1, W2 - 0.1, i / 14);
      for (let k = 0; k < 2; k++) bag.add('solid', rod(roof(x, k * 0.5, s, 0.0), roof(x, 0.5 + k * 0.5, s, 0.0), 0.062, { seg: 6, color: pine[i % 3] }));
      bag.add('fine', flat(at(new THREE.CircleGeometry(0.055, 7), roof(x, 1, s).x, roof(x, 1, s).y, roof(x, 1, s).z + s * 0.012, { ry: s > 0 ? 0 : Math.PI }), '#F1D3A0'));
    }
    const done = 0.25; // 여기까지(왼쪽) 기와를 이었다
    for (const s of [1, -1]) {
      bag.add('solid', tinted(8, 5, (u, v) => roof(lerp(-W2, done + 0.1, u), v * 1.0, s, 0.09).toArray(), () => pine[3], { both: true, shade: 0.05 }));
      bag.add('solid', tinted(8, 6, (u, v) => roof(lerp(-W2 - 0.1, done, u), v * 1.06, s, 0.15).toArray(), (i, j) => tile[(i + j) % 2 ? 1 : 3], { both: true, shade: 0.06 }));
      const m = 11;
      for (let i = 0; i <= m; i++) {
        const x = lerp(-W2, done - 0.04, i / m), last = i > m - 2 ? 0.72 + rand() * 0.2 : 1.05;
        bag.add('solid', tinted(5, 7, (u, v) => { const a = u * Math.PI; return roof(x + Math.cos(a) * 0.085, v * last, s, 0.15 + Math.sin(a) * 0.095 + (((v * 7) % 1) * 0.01)).toArray(); }, (j, k) => tile[(i + k) % 3], { both: false, flip: s > 0, shade: 0.1 }));
        const e = roof(x, last, s, 0.175);
        bag.add('solid', p(at(drum(0.1, 0.1, 0.05, { seg: 10, bevel: 0.015 }), e.x, e.y, e.z + s * 0.01, { rx: Math.PI / 2 }), tile[2], 0.1));
      }
    }
    // 용마루: 흰 회 띠 위에 기와를 쌓고 끝을 치켜든다
    for (const [y, h, d, color] of [[0.22, 0.1, 0.26, PAL.plaster[1]], [0.33, 0.12, 0.3, tile[1]], [0.45, 0.12, 0.22, tile[2]]]) for (let i = 0; i < 6; i++) { const [a, b] = [i, i + 1].map((k) => roof(lerp(-W2 - 0.06, done, k / 6), 0, 1, y)); bag.add('solid', bar(a, b, h, color, d)); }
    const tip = roof(-W2 - 0.08, 0, 1, 0.5);
    bag.add('solid', p(at(cbox(0.14, 0.52, 0.34, 0.05), tip.x, tip.y - 0.02, tip.z, { rz: 0.3 }), tile[2], 0.16));
    // 덜 이은 쪽: 가로 널 몇 장과 쌓아 둔 기와
    for (const t of [0.24, 0.5, 0.76]) bag.add('solid', bar(roof(done, t, 1, 0.1), roof(W2 - 0.35 - t * 0.5, t, 1, 0.1), 0.05, pine[2], 0.2));
    for (let i = 0; i < 4; i++) bag.add('solid', p(at(sheet(6, 1, (u, v) => { const a = Math.PI * u; return [Math.cos(a) * 0.14, Math.sin(a) * 0.09, (v - 0.5) * 0.34]; }, { both: true, flip: true }), roof(0.95, 0.5, 1).x, roof(0.95, 0.5, 1, 0.16).y + i * 0.055, roof(0.95, 0.5, 1).z, { rx: 0.45 }), tile[i % 3], 0.1));
    // 사다리
    for (const s of [1, -1]) bag.add('solid', bar(V3(1.55 + s * 0.24, 0.02, 1.62), V3(1.55 + s * 0.2, 2.9, 0.72), 0.075, W[0]));
    for (let i = 0; i < 7; i++) { const t = (i + 0.7) / 7.4; bag.add('solid', rod(V3(1.32, 0.02 + t * 2.88, 1.62 - t * 0.9), V3(1.78, 0.02 + t * 2.88, 1.62 - t * 0.9), 0.03, { seg: 5, color: W[2] })); }
    // 마루 위 작업대와 대패, 꼬불꼬불한 대팻밥
    const my = base + 0.3;
    bag.add('solid', p(at(cbox(1.5, 0.12, 0.6, 0.03), cx - 0.85, my + 0.72, cz + 0.45), pine[2], 0.08), [[-1.45, 0.2], [-0.25, 0.2], [-1.45, 0.7], [-0.25, 0.7]].map(([x, z]) => bar(V3(cx + x, my, cz + z), V3(cx + x, my + 0.68, cz + z), 0.11, W[1])), p(at(cbox(0.42, 0.13, 0.15, 0.03), cx - 0.6, my + 0.85, cz + 0.45), W[3], 0.1), p(at(cbox(0.05, 0.16, 0.11, 0.015), cx - 0.58, my + 0.96, cz + 0.45, { rz: 0.5 }), PAL.metal[2]));
    for (let i = 0; i < 5; i++) bag.add('fine', at(p(sheet(9, 1, (u, v) => { const a = u * 7.5, r = 0.05 + u * 0.03; return [Math.cos(a) * r, Math.sin(a) * r, (v - 0.5) * 0.07]; }, { both: true }), '#F3D9A6', 0), cx - 1.35 + (i % 3) * 0.2, my + (i < 2 ? 0.84 : 0.07), cz + 0.55 + (i % 2) * 0.35, { ry: i }));
    // 통나무 더미: 나이테가 앞을 본다
    const log = (r, len, i) => { const g = [p(at(new THREE.CylinderGeometry(r, r * 1.04, len, 12, 1, true), 0, 0, 0, { rx: Math.PI / 2 }), i % 2 ? '#A5693C' : '#B87848', 0.24, i)]; for (const s of [1, -1]) for (const [k, color] of [[1, '#EBC88F'], [0.78, '#D9AE6E'], [0.7, '#EBC88F'], [0.44, '#D9AE6E'], [0.36, '#EBC88F'], [0.12, '#B98548']]) g.push(flat(at(new THREE.CircleGeometry(r * k, 12), 0, 0, s * (len / 2 + (1 - k) * 0.006), { ry: s > 0 ? 0 : Math.PI }), color)); return g; };
    const r0 = 0.27;
    [[-0.54, 0], [0, 0], [0.54, 0], [-0.27, 1], [0.27, 1], [0, 2]].forEach(([x, row], i) => bag.add('solid', moved(log(r0, 1.7 - (i % 3) * 0.1, i), -2.2 + x, r0 + row * 0.47, 1.45 + (i % 2) * 0.06, { ry: 0.12 })));
    for (const s of [1, -1]) bag.add('solid', bar(V3(-2.2 + s * 0.88, 0, 1.7), V3(-2.2 + s * 0.84, 0.62, 1.7), 0.09, W[3]));
    // 톱질 받침대 위의 통나무(톱은 extra에서 움직인다)
    const sx = 0.35, sz = 1.85;
    for (const s of [1, -1]) for (const k of [1, -1]) bag.add('solid', bar(V3(sx + s * 0.55, 0, sz + k * 0.3), V3(sx + s * 0.55, 0.78, sz - k * 0.16), 0.085, W[k > 0 ? 0 : 1]));
    bag.add('solid', bar(V3(sx - 0.55, 0.3, sz), V3(sx + 0.55, 0.3, sz), 0.07, W[3]), moved(moved(log(0.19, 1.75, 1), 0, 0, 0, { ry: Math.PI / 2 }), sx, 0.67, sz), p(at(lathe([[0.001, 0.13], [0.1, 0.1], [0.3, 0.0]], 12), sx + 0.12, 0, sz + 0.16), '#EFCB8C', 0.1));
    // 커다란 망치
    const h = [p(at(lathe([[0.14, 0], [0.13, 0.5], [0.095, 1.1], [0.115, 1.7], [0.1, 2.3], [0.001, 2.32]], 14), 0, 0, 0), W[0], 0.2), p(at(cbox(1.02, 0.46, 0.46, 0.08), 0.02, 2.1, 0), '#66707C', 0.2), p(at(drum(0.3, 0.27, 0.2, { seg: 16, bevel: 0.05 }), -0.6, 2.1, 0, { rz: Math.PI / 2 }), '#7A8592', 0.16), p(at(cutout((q) => { q.moveTo(0, -0.22); q.lineTo(0.42, -0.36); q.quadraticCurveTo(0.24, 0.08, 0, 0.22); q.lineTo(0, -0.22); }, 0.4, 0.05), 0.5, 2.1, -0.2), '#66707C', 0.14), p(at(cbox(0.24, 0.06, 0.24, 0.02), 0, 2.35, 0), pine[2]), p(at(torus(0.125, 0.03, 14, 5), 0, 0.42, 0, { rx: Math.PI / 2 }), C.red, 0.06), p(at(torus(0.125, 0.03, 14, 5), 0, 0.52, 0, { rx: Math.PI / 2 }), C.red, 0.06)];
    bag.add('solid', moved(h, 2.65, 0.12, 1.35, { rz: 0.12, ry: -0.25, s: 1.12 }), p(at(drum(0.34, 0.4, 0.24, { seg: 14, bevel: 0.04 }), 2.62, 0.12, 1.35), W[3], 0.12));
    // 기대어 둔 소나무 판자
    for (let i = 0; i < 4; i++) bag.add('solid', at(plank(0.24, 2.0 - i * 0.12, 0.06, i, { tones: pine }), cx + 2.45 + i * 0.05, 1.05 - i * 0.05, cz - 0.7 + i * 0.27, { rz: 0.18, ry: Math.PI / 2 - 0.1 }));
    bag.add('fine', [[-2.95, 0.4], [2.95, 0.5], [-1.0, 2.6], [1.6, 2.55]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.3), x, 0, z)));
    return {
      data: { anchor: 5.0, size: [6.2, 5.4], door: V3(0.3, 0, 3.0), name: 'wood', trees: [['pine', -2.75, -2.1, 0.46], ['pine', 2.95, -2.7, 0.4]] },
      extra(group) {
        const saw = finish('wood-saw', () => {
          const g = [p(at(cutout((q) => { q.moveTo(-0.5, 0.02); for (let i = 0; i < 20; i++) { q.lineTo(-0.5 + i * 0.05 + 0.025, -0.03); q.lineTo(-0.45 + i * 0.05, 0.02); } q.lineTo(0.5, 0.1); q.lineTo(-0.5, 0.26); q.lineTo(-0.5, 0.02); }, 0.024, 0.004, 1), 0, 0, -0.012), PAL.metal[2], 0.12)];
          g.push(p(at(torus(0.11, 0.035, 14, 6), -0.6, 0.13, 0, { s: [1, 1.25, 1.2] }), C.red, 0.12));
          return new Bag().add('solid', g);
        });
        const hold = new THREE.Group();
        hold.position.set(sx + 0.12, 0.72, sz);
        hold.rotation.y = -Math.PI / 2;
        hold.add(move(saw, (t) => { const k = Math.sin(t * 4.2); saw.position.set(k * 0.24, -Math.abs(k) * 0.015, 0); saw.rotation.z = k * 0.05; }));
        group.add(hold);
      },
    };
  },

  // 버스 정류장: 귤빛 줄무늬 버스가 서 있는 바닷가 정류장. 민트 지붕 아래 긴 의자와 시간표, 앞에는 돌하르방
  bus(bag) {
    const mint = C.mint, dark = '#4E9486', bodyC = C.yellow, orange = PAL.roof.A[0], ink = '#2F3A4E';
    // 찻길과 정류장 바닥
    bag.add('solid', p(at(cbox(2.35, 0.08, 5.7, 0.03), 1.85, 0.02, 0), '#6D737C', 0), p(at(cbox(3.55, 0.2, 4.6, 0.05), -1.2, 0.08, -0.45), PAL.stone[2], 0.06));
    for (let i = 0; i < 9; i++) bag.add('solid', p(at(cbox(0.2, 0.24, 0.6, 0.05), 0.62, 0.1, -2.5 + i * 0.64), i % 2 ? C.yellow : WHITE, 0.08));
    bag.add('fine', [-1.8, -0.9, 0, 0.9].map((z) => flat(at(new THREE.PlaneGeometry(3.4, 0.025), -1.2, 0.183, z - 0.3, { rx: -Math.PI / 2 }), PAL.stone[0])), [-2.2, -1.3, -0.4].map((x) => flat(at(new THREE.PlaneGeometry(0.025, 4.4), x, 0.183, -0.45, { rx: -Math.PI / 2 }), PAL.stone[0])), [-2.4, 2.45].map((z) => flat(at(new THREE.PlaneGeometry(0.1, 0.4), 2.86, 0.063, z, { rx: -Math.PI / 2 }), WHITE)));
    // 작은 터미널: 표 파는 창과 유리문
    const tx = -1.4, tz = -1.75, tw = 2.9, td = 1.5, y0 = 0.18, th = 2.35, fz = tz + td / 2;
    bag.add('solid', p(at(cbox(tw, th, td, 0.05), tx, y0 + th / 2, tz), PAL.plaster[2], 0.12), p(at(cbox(tw + 0.08, 0.5, td + 0.08, 0.04), tx, y0 + 0.25, tz), dark, 0.1), p(at(cbox(tw + 0.06, 0.12, td + 0.06, 0.03), tx, y0 + 0.55, tz), orange, 0.06));
    bag.place(litWindow(1.0, 0.8, { frame: WHITE, sillColor: WHITE, bars: false }), tx - 0.75, y0 + 1.35, fz);
    bag.add('solid', bar(V3(tx - 0.75, y0 + 0.95, fz + 0.06), V3(tx - 0.75, y0 + 1.75, fz + 0.06), 0.05, WHITE), p(at(orb(0.13, 10, 7), tx - 0.75 + 0.24, y0 + 1.06, fz + 0.06, { s: [1, 0.7, 0.5] }), orange, 0.1));
    bag.place(litWindow(0.6, 0.8, { frame: WHITE, sillColor: WHITE }), tx - tw / 2, y0 + 1.35, tz, { ry: -Math.PI / 2 });
    // 물결 지붕: 앞으로 길게 나온 민트 지붕과 흰 기둥
    const top = (grow) => (u, v) => { const x = lerp(-1.78, 1.78, u) * (1 + grow), z = lerp(-1.0, 2.35, v); return [tx + x, y0 + th + 0.62 - (x / 1.78) ** 2 * 0.42 + Math.sin(v * Math.PI) * 0.1 - v * 0.02 + grow, tz + z]; };
    const wave = tones(mint);
    bag.add('solid', tinted(14, 8, top(0.02), (i, j) => ((i >> 1) % 2 ? WHITE : wave[(i + j) % 3]), { shade: 0.1 }), p(at(sheet(14, 4, top(-0.05), { flip: true }), 0, -0.06, 0), PAL.plaster[1], 0.1));
    for (const v of [0, 1]) for (let i = 0; i < 14; i++) bag.add('solid', bar(V3(...top(0.0)(i / 14, v)), V3(...top(0.0)((i + 1) / 14, v)), 0.17, dark, 0.1));
    for (const u of [0, 1]) for (let i = 0; i < 6; i++) bag.add('solid', bar(V3(...top(0.0)(u, i / 6)), V3(...top(0.0)(u, (i + 1) / 6)), 0.15, dark, 0.1));
    for (const s of [1, -1]) bag.add('solid', post(0.075, th + 0.1, { color: WHITE, seg: 10 }).translate(tx + s * 1.55, y0 + th / 2, tz + 2.2), p(at(drum(0.13, 0.15, 0.14, { seg: 10, bevel: 0.03 }), tx + s * 1.55, y0 + 0.06, tz + 2.2), dark));
    bag.add('fine', at(shadeBand(tw - 0.1, 0.5, PAL.plaster[2], 0.62), tx, y0 + th - 0.27, fz + 0.006));
    // 긴 의자와 짐 가방
    bag.add('solid', moved(bench(0, 1.75), tx - 0.4, y0, fz + 0.62), p(at(cbox(0.42, 0.36, 0.2, 0.05), tx + 0.72, y0 + 0.2, fz + 0.75, { ry: 0.3 }), C.red, 0.12), p(at(torus(0.09, 0.022, 10, 5, Math.PI), tx + 0.72, y0 + 0.38, fz + 0.75, { ry: 0.3 }), W[3]));
    // 시간표 판: 색 동그라미와 줄, 위에는 시계(바늘은 extra)
    const bx = tx + 0.72, by = y0 + 1.42, bz = fz + 0.08;
    bag.add('solid', p(at(cbox(1.02, 1.0, 0.1, 0.04), bx, by, bz), W[1], 0.08), p(at(cbox(0.9, 0.88, 0.06, 0.02), bx, by, bz + 0.04), ink, 0.06));
    [C.red, C.yellow, C.sky, PAL.leaf[2], orange].forEach((color, i) => { const y = by + 0.33 - i * 0.165; bag.add('solid', flat(at(new THREE.CircleGeometry(0.052, 12), bx - 0.34, y, bz + 0.076), color), flat(at(decal(0.24, 0.05, WHITE), bx - 0.11, y, bz + 0.076), WHITE)); for (let k = 0; k < 3; k++) bag.add('solid', flat(at(decal(0.09, 0.07, C.yellow), bx + 0.13 + k * 0.125, y, bz + 0.076), k === i % 3 ? color : '#8C98AE')); });
    const kx = 0.32, ky = 2.82, kz = 1.95;
    // 정류장 표지: 둥근 판의 버스 그림, 그 위의 시계
    bag.add('solid', post(0.065, 3.1, { color: dark, seg: 10 }).translate(kx, 1.6, kz), p(at(drum(0.2, 0.26, 0.16, { seg: 12, bevel: 0.03 }), kx, 0.24, kz), dark));
    bag.add('solid', p(at(drum(0.48, 0.48, 0.1, { seg: 26, bevel: 0.03 }), kx, 2.0, kz + 0.08, { rx: Math.PI / 2 }), '#3E78C9', 0.06), p(at(drum(0.41, 0.41, 0.06, { seg: 26, bevel: 0.02 }), kx, 2.0, kz + 0.12, { rx: Math.PI / 2 }), WHITE, 0.02));
    const pic = [p(at(cbox(0.5, 0.3, 0.05, 0.04), 0, 0.03, 0), orange, 0.06), ...[-0.15, 0, 0.15].map((x) => flat(at(decal(0.11, 0.11, C.sky), x, 0.08, 0.027), '#CFE9F5')), ...[-0.14, 0.14].map((x) => flat(at(drum(0.065, 0.065, 0.05, { seg: 10, bevel: 0.01 }), x, -0.13, 0.01, { rx: Math.PI / 2 }), ink))];
    bag.add('solid', moved(pic, kx, 2.0, kz + 0.17));
    bag.add('solid', p(at(drum(0.31, 0.31, 0.16, { seg: 22, bevel: 0.04 }), kx, ky, kz + 0.02, { rx: Math.PI / 2 }), dark, 0.08), flat(at(new THREE.CircleGeometry(0.25, 22), kx, ky, kz + 0.105), '#FFFBF0'));
    for (let i = 0; i < 12; i++) bag.add('solid', flat(at(decal(0.018, i % 3 ? 0.035 : 0.06, ink), kx + Math.sin((i / 12) * TAU) * 0.205, ky + Math.cos((i / 12) * TAU) * 0.205, kz + 0.108, { rz: -(i / 12) * TAU }), ink));
    // 버스: 앞이 +z. 모서리가 둥근 몸통, 옆 창 다섯, 귤빛과 하늘빛 물결 띠
    const B = new Bag(), L = 4.55, bw = 1.72, bh = 1.92, lift = 0.36;
    const cut = (z) => { const t = Math.abs(z) / (L / 2); return t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2 * 0.32)) : 1; }; // 앞뒤 끝은 둥글게 오므린다
    const hull = (u, v) => { const z = lerp(L / 2, -L / 2, v), k = cut(z), [x, y] = ovalAt((u + 0.25) * -TAU, bw * k, bh * (0.35 + 0.65 * k), 6); return [x, lift + bh / 2 + y, z]; };
    const isCream = (y) => y > lift + bh * 0.9;
    B.add('solid', tinted(40, 22, hull, (i, j) => { const y = hull((i + 0.5) / 40, 0.5)[1]; return isCream(y) ? WHITE : y < lift + bh * 0.24 ? orange : bodyC; }, { flip: true, shade: 0.1 }));
    for (const s of [1, -1]) B.add('solid', poly(Array.from({ length: 28 }, (_, i) => { const [x, y] = ovalAt((i / 28) * TAU, bw * 0.825, bh * 0.885, 6); return [x, lift + bh / 2 + y, (s * L) / 2]; }), darker(bodyC, 0.95), { toward: [0, 0, s] }));
    // 옆면 물결 띠
    for (const s of [1, -1]) for (const [y, h, color] of [[0.72, 0.13, '#4C86D9'], [0.6, 0.08, WHITE]]) B.add('solid', p(sheet(30, 1, (u, v) => { const z = lerp(L * 0.42, -L * 0.42, u) * s; return [s * (bw / 2 + 0.012), lift + y + Math.sin(u * 15) * 0.055 - v * h, z]; }), color, 0));
    // 창: 어두운 테 위의 하늘빛 유리와 비친 빛
    const pane = (w, h, x, y, z, ry, shine = true) => { B.add('solid', p(at(cbox(w + 0.09, h + 0.09, 0.05, 0.07), x, y, z, { ry }), ink, 0.04)); const f = V3(Math.sin(ry), 0, Math.cos(ry)); B.add('shiny', p(at(cbox(w, h, 0.05, 0.055), x + f.x * 0.016, y, z + f.z * 0.016, { ry }), '#A9DBEE', 0.24)); if (shine) B.add('solid', flat(at(poly([[-w * 0.3, -h * 0.4, 0], [-w * 0.14, -h * 0.4, 0], [w * 0.16, h * 0.4, 0], [0, h * 0.4, 0]], '#E4F5FB'), x + f.x * 0.043, y, z + f.z * 0.043, { ry }), '#E4F5FB')); };
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { if (s < 0 && i === 0) continue; pane(0.62, 0.62, s * (bw / 2 - 0.004), lift + 1.32, 1.52 - i * 0.76, (s * Math.PI) / 2); }
    pane(1.34, 0.82, 0, lift + 1.2, L / 2 + 0.02, 0); pane(1.2, 0.56, 0, lift + 1.32, -L / 2 - 0.02, Math.PI);
    // 앞문(정류장 쪽)
    B.add('solid', p(at(cbox(0.08, 1.52, 0.78, 0.035), -bw / 2, lift + 0.86, 1.5), WHITE, 0.06));
    for (const k of [1, -1]) pane(0.27, 1.2, -bw / 2 - 0.02, lift + 0.92, 1.5 + k * 0.18, -Math.PI / 2, false);
    // 앞얼굴: 둥근 전조등, 흰 앞띠, 행선지 칸에는 귤 그림
    B.add('solid', p(at(cbox(1.5, 0.22, 0.1, 0.05), 0, lift + 0.2, L / 2 + 0.03), WHITE, 0.06), p(at(cbox(1.5, 0.2, 0.1, 0.05), 0, lift + 0.2, -L / 2 - 0.03), WHITE, 0.06), p(at(cbox(1.02, 0.25, 0.08, 0.05), 0, lift + 1.78, L / 2 - 0.02), ink, 0.04));
    for (const x of [-0.3, 0, 0.3]) B.add('solid', p(at(orb(0.075, 10, 7), x, lift + 1.77, L / 2 + 0.03, { s: [1, 0.92, 0.5] }), '#F7901E', 0.12), flat(at(poly([[0, 0, 0], [0.05, 0.035, 0], [0.1, 0.015, 0], [0.05, -0.005, 0]], PAL.leaf[2]), x, lift + 1.84, L / 2 + 0.06), PAL.leaf[2]));
    for (const s of [1, -1]) {
      B.add('solid', p(at(drum(0.17, 0.17, 0.08, { seg: 18, bevel: 0.03 }), s * 0.56, lift + 0.5, L / 2 + 0.05, { rx: Math.PI / 2 }), PAL.metal[2], 0.08), p(at(cbox(0.16, 0.24, 0.06, 0.04), s * 0.6, lift + 0.52, -L / 2 - 0.05), C.red, 0.06));
      B.add('glow', flat(at(orb(0.125, 14, 8), s * 0.56, lift + 0.5, L / 2 + 0.08, { s: [1, 1, 0.45] }), '#FFE9B0'));
      B.add('solid', rod(V3(s * 0.8, lift + 1.62, L / 2 - 0.08), V3(s * 1.0, lift + 1.5, L / 2 + 0.16), 0.022, { color: ink }), p(at(cbox(0.13, 0.3, 0.07, 0.03), s * 1.01, lift + 1.35, L / 2 + 0.16), ink, 0.1));
      for (const z of [1.42, -1.42]) { const zz = s < 0 && z > 0 ? 0.72 : z; B.add('solid', p(at(drum(0.42, 0.42, 0.05, { seg: 18, bevel: 0.015 }), s * (bw / 2 - 0.015), 0.4, zz, { rz: Math.PI / 2 }), ink, 0.05), p(at(drum(0.35, 0.35, 0.2, { seg: 18, bevel: 0.05 }), s * (bw / 2 - 0.1), 0.36, zz, { rz: Math.PI / 2 }), '#3A3D44', 0.14), p(at(drum(0.18, 0.18, 0.22, { seg: 14, bevel: 0.03 }), s * (bw / 2 - 0.1), 0.36, zz, { rz: Math.PI / 2 }), PAL.metal[2], 0.1), p(at(orb(0.06, 8, 6), s * (bw / 2 + 0.01), 0.36, zz), orange)); }
    }
    B.add('solid', p(at(cbox(0.95, 0.17, 1.2, 0.07), 0, lift + bh + 0.04, -0.7), WHITE, 0.08));
    for (let i = 0; i < 5; i++) B.add('fine', flat(at(new THREE.PlaneGeometry(0.7, 0.05), 0, lift + bh + 0.128, -1.1 + i * 0.2, { rx: -Math.PI / 2 }), PAL.metal[1]));
    // 짐칸에 실은 귤 상자와 가방
    const carX = 1.86;
    bag.place(B, carX, 0.02, -0.12);
    // 돌하르방
    const stone = PAL.basalt, G = [], S = (geo, i = 0, k = 0.24) => p(geo, stone[i], k, i + 2);
    G.push(S(lathe([[0.001, 0], [0.4, 0], [0.42, 0.12], [0.39, 0.5], [0.36, 0.82], [0.3, 0.95], [0.001, 0.96]], 20), 0), S(at(orb(0.36, 20, 14), 0, 1.17, 0, { s: [0.96, 1.05, 0.92] }), 0));
    G.push(S(lathe([[0.001, 1.72], [0.12, 1.71], [0.24, 1.62], [0.3, 1.46], [0.32, 1.4], [0.45, 1.36], [0.47, 1.3], [0.42, 1.27], [0.001, 1.27]].reverse(), 20), 1));
    for (const s of [1, -1]) {
      G.push(S(at(orb(0.105, 12, 9), s * 0.145, 1.17, 0.29, { s: [1, 1.05, 0.55] }), 2, 0.1), S(at(torus(0.105, 0.02, 14, 4), s * 0.145, 1.17, 0.305), 3, 0.1), S(at(orb(0.075, 9, 7), s * 0.36, 1.13, 0.02, { s: [0.5, 1.7, 0.9] }), 1));
      G.push(S(at(capsule(0.085, 0.42, 10), s * 0.36, 0.66, 0.1, { rz: s * 0.22, rx: -0.2 }), 2), S(at(cbox(0.3, 0.15, 0.13, 0.06), s * 0.14, s > 0 ? 0.6 : 0.42, 0.37, { rz: s * 0.12 }), 2, 0.16));
      for (let k = 0; k < 4; k++) G.push(flat(at(cbox(0.014, 0.1, 0.012, 0.004), s * 0.03 + s * k * 0.05, s > 0 ? 0.6 : 0.42, 0.438), darker(stone[3], 0.75)));
    }
    G.push(S(at(lathe([[0.05, 0.24], [0.06, 0.1], [0.115, 0.02], [0.08, -0.03], [0.001, -0.04]].reverse(), 12), 0, 1.03, 0.32, { s: [1, 1, 0.85] }), 2, 0.14), flat(at(cbox(0.22, 0.035, 0.03, 0.012), 0, 0.93, 0.325), darker(stone[3], 0.7)));
    const rand = rngOf(44);
    for (let i = 0; i < 26; i++) { const a = rand() * TAU, y = 0.08 + rand() * 0.72, r = lerp(0.42, 0.365, y / 0.82) + 0.004; G.push(flat(at(at(new THREE.CircleGeometry(0.016 + rand() * 0.016, 6), 0, 0, r), 0, y, 0, { ry: a }), darker(stone[3], 0.72))); }
    bag.add('solid', moved(G, -2.42, 0.18, 1.35, { ry: 0.22, s: 1.12 }), p(at(cbox(1.05, 0.16, 0.95, 0.06), -2.42, 0.12, 1.35), PAL.basalt[3], 0.1), moved(mossTuft(0.1, 3), -2.05, 0.2, 1.72));
    // 귤 화분 둘과 풀
    for (const [x, z] of [[-1.05, 1.62], [-2.85, -0.4]]) { bag.add('solid', p(at(lathe([[0.001, 0], [0.2, 0], [0.26, 0.34], [0.29, 0.36], [0.29, 0.42], [0.001, 0.4]], 12), x, 0.18, z), WHITE, 0.14), rod(V3(x, 0.55, z), V3(x, 0.95, z), 0.035, { color: W[1] }), moved(leafClump(0.36, 6, PAL.leaf, 14), x, 0.88, z)); for (let i = 0; i < 6; i++) { const a = i * 1.1 - 1.4; bag.add('solid', p(at(orb(0.075, 9, 7), x + Math.sin(a) * 0.3, 1.02 + (i % 3) * 0.12, z + Math.cos(a) * 0.26), '#F7901E', 0.18)); } }
    bag.add('fine', [[-3.0, 0.7], [-3.0, -2.2], [-1.9, 2.05]].flatMap(([x, z], i) => moved(grassClump(i + 3, 0.3), x, 0, z)));
    return {
      data: { anchor: 4.4, size: [6.3, 5.6], door: V3(-0.6, 0, 2.9), name: 'bus' },
      extra(group) {
        [[0.12, 0.032, 0.09], [0.19, 0.022, 1.1]].forEach(([len, w, speed], i) => {
          const hand = new THREE.Mesh(flat(new THREE.BoxGeometry(w, len, 0.012).translate(0, len / 2 - 0.02, 0), i ? C.red : ink), MAT.toy);
          hand.position.set(kx, ky, kz + 0.115 + i * 0.01);
          group.add(move(hand, (t) => { hand.rotation.z = -t * speed; }));
        });
        // 앞 창을 닦는 와이퍼 둘
        for (const s of [1, -1]) {
          const wiper = new THREE.Mesh(flat(new THREE.BoxGeometry(0.035, 0.6, 0.02).translate(0, 0.3, 0), ink), MAT.toy);
          wiper.position.set(carX + s * 0.36, lift + 0.84, L / 2 - 0.12 + 0.075);
          group.add(move(wiper, (t) => { wiper.rotation.z = 0.15 + Math.sin(t * 2.4) * 0.75; }));
        }
        // 떠날 채비: 깜박이
        const blink = new THREE.Mesh(merge([-0.78, 0.78].map((x) => flat(at(orb(0.07, 10, 6), carX + x * 0.95, lift + 0.48, L / 2 - 0.14, { s: [0.9, 1.2, 0.9] }), '#FF9A2E'))), MAT.glow);
        group.add(move(blink, (t) => { blink.visible = t % 1.1 < 0.6; }));
      },
    };
  },
};
