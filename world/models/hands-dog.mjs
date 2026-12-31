// 진돗개와 장난감의 모형. 개는 오른쪽(+x)이 아니라 앞(+z)을 본다. 발바닥 가운데가 원점.
import { THREE, MAT, orb, torus, at, lerp } from '../kit.mjs';
import { sheet } from './parts.mjs';
import { p, flat, mesh, group } from './hands-kit.mjs';
import { hull, tube, wash, step, tone, along } from './hands-farm.mjs';

const { sin, cos, abs, PI } = Math;

// 진돗개: 선 세모 귀, 둥글게 말린 꼬리, 누렁이나 흰둥이.
// userData: legs(넷, 엉덩이 자리에서 흔든다), head(목에서 끄덕인다), tail, mouth(물건을 무는 자리), body
export function jindo(color = '#E3A55C', { lite = false } = {}) {
  const pale = '#FBF1DC';
  const [R, Q] = lite ? [9, 14] : [18, 26];
  const pearl = color === pale;
  const dark = pearl ? '#E9D9BB' : tone(color, 0.82);
  // 몸통: 가슴이 깊고 허리가 잘록하다. 배와 가슴은 희다
  const trunk = hull(R, Q, (t, a) => {
    const [z, y, r, h] = along([[-0.42, 0.58, 0, 0], [-0.38, 0.58, 0.13, 0.14], [-0.2, 0.57, 0.175, 0.185], [0.02, 0.56, 0.165, 0.17], [0.2, 0.57, 0.19, 0.215], [0.34, 0.62, 0.17, 0.2], [0.42, 0.68, 0, 0]], t);
    return [cos(a) * Math.max(0, r), y + sin(a) * Math.max(0, h), z];
  });
  const body = [wash(wash(p(trunk, color, 0.2, 0.02), pale, (x, y, z) => step(0.56, 0.42, y) * 0.95 + 0.9 * step(0.26, 0.4, z) * step(0.74, 0.6, y)), dark, (x, y, z) => 0.5 * step(0.66, 0.78, y) * step(0.3, 0, abs(x) * 2))];
  body.push(wash(p(hull(lite ? 6 : 10, Q, (t, a) => { const [y, z, r] = along([[0.6, 0.28, 0.02], [0.66, 0.3, 0.165], [0.8, 0.37, 0.15], [0.92, 0.42, 0.13], [0.94, 0.42, 0]], t); return [cos(a) * Math.max(0, r), y, z + sin(a) * Math.max(0, r)]; }), color, 0.16), pale, (x, y, z) => step(0.4, 0.5, z)));
  // 빨간 목줄과 방울
  body.push(p(at(torus(0.142, 0.026, lite ? 18 : 30, 8), 0, 0.84, 0.385, { rx: PI / 2 - 0.35 }), '#E0483C', 0.14), p(at(orb(0.034, 12, 8), 0, 0.775, 0.53), '#F6C445', 0.2));
  // 머리: 넓은 이마, 짧은 주둥이
  const HX = [0, 0.93, 0.42];
  const inHead = (g) => at(g, 0, 0.12, 0.08);
  const skull = hull(R, Q, (t, a) => {
    const [z, y, r, h] = along([[-0.2, 0, 0, 0], [-0.17, 0.01, 0.15, 0.14], [-0.04, 0.02, 0.23, 0.205], [0.08, 0.0, 0.215, 0.19], [0.17, -0.045, 0.135, 0.12], [0.26, -0.062, 0.09, 0.082], [0.33, -0.062, 0.074, 0.066], [0.36, -0.062, 0, 0]], t);
    return [cos(a) * Math.max(0, r), y + sin(a) * Math.max(0, h), z];
  });
  const head = [inHead(wash(p(skull, color, 0.16, 0.015), pale, (x, y, z) => Math.max(step(0.1, 0.2, z) * step(0.02, -0.02, y), step(-0.04, -0.1, y), 0.9 * step(0.1, 0.17, abs(x)) * step(0.05, -0.03, y))))];
  for (const s of [1, -1]) {
    const ear = hull(6, lite ? 8 : 12, (t, a) => { const r = 0.085 * (1 - t) ** 0.75; return [s * (0.125 + 0.02 * t) + cos(a) * r, 0.14 + 0.2 * t, -0.02 + 0.03 * t + sin(a) * r * 0.5]; });
    head.push(inHead(p(ear, dark, 0.2)), inHead(p(sheet(2, 4, (u, v) => [s * (0.128 + 0.02 * v) + (u - 0.5) * 0.095 * (1 - v) ** 0.85, 0.16 + 0.145 * v, 0.024 + 0.022 * v - 0.012 * (1 - abs(u - 0.5) * 2)], { both: true }), '#F2B3A2', 0.1)));
    head.push(inHead(flat(at(orb(0.034, 14, 10), s * 0.098, 0.035, 0.158, { s: [0.9, 1.15, 0.6] }), '#2E211C')), inHead(flat(at(orb(0.011, 8, 6), s * 0.098 + 0.01, 0.05, 0.178), '#FFFFFF')));
    head.push(inHead(flat(at(orb(0.03, 10, 6), s * 0.155, -0.045, 0.125, { s: [1, 0.6, 0.4], ry: s * 0.8 }), '#F6B09C')));
    head.push(inHead(flat(tube(6, 5, (t) => [s * (0.005 + 0.06 * t), -0.088 - 0.022 * sin(t * PI) + 0.012 * t, 0.332 - 0.075 * t * t], () => 0.0075), '#5A3428')));
  }
  head.push(inHead(p(at(orb(0.036, 14, 9), 0, -0.022, 0.35, { s: [1.2, 0.85, 0.8] }), '#2E211C', 0.2)), inHead(p(at(orb(0.03, 10, 7), 0, -0.115, 0.3, { s: [1, 0.5, 1.1] }), '#EE7F86', 0.1)));
  // 말린 꼬리: 엉덩이에서 위로 올라가 앞으로 한 바퀴 말린다
  const curl = tube(lite ? 14 : 26, lite ? 8 : 12, (t) => { const a = -0.6 + t * 5.0; const r = 0.155 * (1 - 0.42 * t); return [0.02 + 0.05 * t, 0.17 + r * -cos(a), -0.02 - r * sin(a)]; }, (t) => (0.03 + 0.048 * sin(Math.min(1, t * 1.4) * PI * 0.6)) * (t > 0.92 ? Math.sqrt(Math.max(0, 1 - ((t - 0.92) / 0.08) ** 2)) : 1), { up: [1, 0, 0] });
  const leg = (front) => {
    const pts = front ? [[0.06, 0.02, 0.085], [-0.12, 0.0, 0.07], [-0.3, 0.0, 0.05], [-0.42, 0.01, 0.052], [-0.475, 0.03, 0.06], [-0.485, 0.03, 0]] : [[0.08, 0.02, 0.11], [-0.1, 0.03, 0.1], [-0.25, -0.04, 0.058], [-0.42, -0.02, 0.05], [-0.475, 0.02, 0.06], [-0.485, 0.02, 0]];
    return mesh([wash(p(hull(lite ? 6 : 11, lite ? 8 : 13, (t, a) => { const [y, z, r] = along(pts, t); return [cos(a) * Math.max(0, r) * 0.85, y, z + sin(a) * Math.max(0, r) * (t > 0.75 ? 1.3 : 1)]; }), color, 0.16), pale, (x, y) => step(-0.2, -0.32, y))]);
  };
  const pivot = (o, x, y, z) => { const g = group(o); g.position.set(x, y, z); return g; };
  const all = new THREE.Group();
  const legs = [[0.105, 0.485, 0.25, true], [-0.105, 0.485, 0.25, true], [0.105, 0.485, -0.27, false], [-0.105, 0.485, -0.27, false]].map(([x, y, z, f]) => pivot(leg(f), x, y, z));
  const headAt = pivot(mesh(head), ...HX);
  const tail = pivot(mesh([wash(p(curl, color, 0.16), pale, (x, y, z) => 0.7 * step(0.1, -0.02, z))]), 0, 0.62, -0.36);
  const mouth = new THREE.Group();
  mouth.position.set(0, 0.03, 0.42);
  headAt.add(mouth);
  const chest = group(mesh(body), headAt, tail);
  all.add(chest, ...legs);
  Object.assign(all.userData, { legs, head: headAt, tail, mouth, body: chest });
  return all;
}
export const TOYS = ['ball', 'bone', 'rope', 'disc'];
// 장난감 네 가지: 가운데가 원점
export function dogToy(name) {
  const l = {
    ball: () => { const g = orb(0.13, 26, 18); const o = p(g, '#EF7A5E', 0.18); return [wash(wash(o, '#5CB8C4', (x, y, z) => step(0.052, 0.058, x * 0.8 + z * 0.4)), '#A7D05A', (x, y, z) => step(0.062, 0.068, -x * 0.75 + y * 0.6)), ...[[0.92, [0.45, 0.1, 0.2]], [0.88, [-0.6, 0.45, 0]]].map(([, [rx, ry, rz]], i) => p(at(torus(0.117, 0.008, 28, 5), i ? -0.048 : 0.05, i ? 0.038 : 0, i ? 0 : 0.026, { ry: i ? 0.9 : -1.1, rx: i ? 0.65 : 0 }), '#FFF6E0', 0))]; },
    bone: () => [p(tube(10, 12, (t) => [lerp(-0.16, 0.16, t), 0, 0], (t) => 0.045 + 0.012 * abs(t - 0.5) * 2), '#F6E7C4', 0.2), ...[1, -1].flatMap((s) => [1, -1].map((k) => p(at(orb(0.068, 14, 10), s * 0.185, 0, k * 0.052), '#F6E7C4', 0.2)))],
    rope: () => [...[0, 1, 2].map((k) => p(tube(26, 7, (t) => { const a = t * 17 + (k * PI * 2) / 3; return [lerp(-0.2, 0.2, t), 0.024 * cos(a), 0.024 * sin(a)]; }, () => 0.027), ['#EF6A5A', '#FFF3DC', '#4FA3D8'][k], 0.14)), ...[1, -1].flatMap((s) => [p(at(orb(0.066, 14, 10), s * 0.2, 0, 0), '#FFF3DC', 0.2), ...[0, 1, 2, 3, 4].map((i) => p(tube(3, 5, (t) => [s * (0.24 + 0.09 * t), 0.045 * cos(i * 1.26) * (0.6 + t * 0.6), 0.045 * sin(i * 1.26) * (0.6 + t * 0.6)], (t) => 0.014 * (1 - 0.4 * t)), i % 2 ? '#EF6A5A' : '#4FA3D8', 0.1))])],
    disc: () => [p(hull(8, 30, (t, a) => { const [r, y] = along([[0, 0.025], [0.12, 0.028], [0.17, 0.018], [0.19, -0.01], [0.175, -0.03], [0.165, -0.01], [0, 0.005]], t); return [cos(a) * Math.max(0, r), y, sin(a) * Math.max(0, r)]; }), '#7A72CE', 0.2), p(at(torus(0.1, 0.007, 26, 5), 0, 0.03, 0, { rx: PI / 2 }), '#F6C445', 0)],
  }[name]();
  return mesh(l, name === 'disc' ? MAT.glossy : MAT.toy);
}
