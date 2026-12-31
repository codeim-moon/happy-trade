// 축제 등 달기(등, 등을 거는 줄, 깃발)와 용 이야기책(그림 쪽, 책)의 모형. 바닥 가운데가 원점, 앞이 +z.
import { THREE, MAT, orb, torus, drum, at, lerp } from '../kit.mjs';
import { cbox, sheet } from './parts.mjs';
import { p, flat, mesh, group, bar } from './hands-kit.mjs';
import { hull, tube, tone, along } from './hands-farm.mjs';

const { sin, cos, abs, PI } = Math;
const TAU = PI * 2;

// ── 축제 등 ───────────────────────────────────────────────────────────
// 고리 여섯 개의 자리(줄은 가운데가 처진다)
export const LINE = { y: 2.02, z: -0.15, half: 1.72 };
export const HOOKS = [-1.38, -0.83, -0.28, 0.28, 0.83, 1.38].map((x) => [x, LINE.y - 0.17 * (1 - (x / LINE.half) ** 2) - 0.02, LINE.z]);
export function lampLine() {
  const { y, z, half } = LINE;
  const l = [p(tube(24, 6, (t) => { const x = lerp(-half, half, t); return [x, y - 0.17 * (1 - (x / half) ** 2), z]; }, () => 0.02), '#C9A36B', 0.1)];
  for (const s of [1, -1]) {
    l.push(p(tube(10, 10, (t) => [s * half, t * (y + 0.32), z], (t) => 0.045 + 0.006 * abs(sin(t * PI * 5))), '#B5CC6A', 0.2)); // 대나무 기둥
    for (const k of [0.2, 0.4, 0.6, 0.8]) l.push(p(at(torus(0.05, 0.008, 14, 5), s * half, k * (y + 0.32), z, { rx: PI / 2 }), '#7F9A44', 0));
    for (let i = 0; i < 5; i++) { const a = i * 1.3; l.push(p(sheet(3, 2, (u, v) => [s * half + cos(a) * 0.32 * u, y + 0.3 + 0.12 * sin(u * PI) - 0.12 * u, z + sin(a) * 0.32 * u + (v - 0.5) * 0.06 * sin(u * PI)], { both: true }), i % 2 ? '#86B24C' : '#9CC45C', 0.2)); }
  }
  for (const [x, hy] of HOOKS) l.push(p(at(torus(0.035, 0.009, 14, 5), x, hy - 0.015, z), '#E8B64A', 0));
  return mesh(l);
}
const LAMPS = { // [모양, 위 색, 아래 색]
  a: ['silk', '#E4473B', '#2F62B5'], b: ['round', '#F6A12E', '#F6A12E'], c: ['silk', '#E8568C', '#2B9A8C'], d: ['round', '#F2D04A', '#F2D04A'], e: ['silk', '#E4473B', '#2F62B5'], f: ['round', '#EE6A5E', '#EE6A5E'],
};
export const LAMP_NAMES = Object.keys(LAMPS);
// 등 하나: 고리에 거는 끝이 원점, 아래로 늘어진다. userData.light(true)면 속에 불이 들어온다
export function festLamp(name) {
  const [kind, top, low] = LAMPS[name];
  const skin = (on) => {
    const c = (hex) => (on ? new THREE.Color(hex).lerp(new THREE.Color('#FFD98A'), 0.12).multiplyScalar(0.92) : tone(hex, 0.6));
    const l = [];
    if (kind === 'silk') { // 청사초롱처럼 위아래 색이 다른 비단 등
      const side = (y0, y1, r0, r1) => hull(1, 6, (t, a) => [cos(a + PI / 6) * lerp(r0, r1, t), lerp(y0, y1, t), sin(a + PI / 6) * lerp(r0, r1, t)]).toNonIndexed();
      const plain = (g) => (g.computeVertexNormals(), g);
      l.push(flat(plain(side(-0.34, -0.17, 0.19, 0.2)), c(top)), flat(plain(side(-0.55, -0.34, 0.165, 0.19)), c(low)));
    } else l.push(flat(at(orb(0.2, 20, 14), 0, -0.35, 0, { s: [1, 0.92, 1] }), c(top)));
    return mesh(l, on ? MAT.glow : MAT.toy);
  };
  const gold = [p(tube(4, 5, (t) => [0, -0.13 * t, 0], () => 0.008), '#8A6642', 0)];
  if (kind === 'silk') {
    for (const [y, r] of [[-0.165, 0.215], [-0.34, 0.2], [-0.55, 0.178]]) gold.push(p(at(new THREE.CylinderGeometry(r, r, 0.03, 6), 0, y, 0, { ry: 0 }), '#E8B64A', 0.1));
    gold.push(p(at(new THREE.ConeGeometry(0.2, 0.09, 6), 0, -0.115, 0), '#C98A2E', 0.1));
  } else {
    gold.push(p(at(drum(0.09, 0.09, 0.05, { seg: 16, bevel: 0.01 }), 0, -0.16, 0), '#E8B64A', 0.1), p(at(drum(0.08, 0.08, 0.04, { seg: 16, bevel: 0.01 }), 0, -0.54, 0), '#E8B64A', 0.1));
    for (const y of [-0.28, -0.35, -0.42]) { const r = 0.2 * Math.sqrt(1 - ((y + 0.35) / 0.184) ** 2) + 0.002; gold.push(p(at(torus(r, 0.005, 24, 4), 0, y, 0, { rx: PI / 2 }), tone(top, 0.75), 0)); }
  }
  for (let i = 0; i < 5; i++) gold.push(p(bar([(i - 2) * 0.008, -0.56, 0], [(i - 2) * 0.02, -0.74, 0.01 * (i % 2)], 0.008, { seg: 5 }), top, 0.1));
  const [off, on] = [skin(false), skin(true)];
  on.visible = false;
  const g = group(mesh(gold), off, on);
  g.userData.light = (yes) => ([off.visible, on.visible] = [!yes, yes]);
  return g;
}
// 등을 늘어놓는 낮은 탁자
export const lampBench = (w = 3.1) => mesh([p(at(cbox(w, 0.07, 0.46, 0.03), 0, 0.2, 0), '#D9A25F', 0.2), ...[-1, 1].map((s) => p(at(cbox(0.1, 0.2, 0.38, 0.02), s * (w / 2 - 0.2), 0.09, 0), '#B47640', 0.2)), p(at(cbox(w - 0.1, 0.012, 0.3, 0.004), 0, 0.24, 0), '#C9473B', 0.05)]);
// 행렬이 드는 깃발. 손잡이 밑이 원점
export function paradeFlag(color, i = 0) {
  const cloth = sheet(8, 5, (u, v) => [0.02 + 0.36 * u, 0.62 + 0.3 * v * (1 - 0.35 * u) + 0.05 * u, 0.035 * sin(u * 6 + i)], { both: true });
  return mesh([p(bar([0, 0, 0], [0, 0.98, 0], 0.016, { seg: 7 }), '#D9A25F', 0.1), p(cloth, color, 0.1), p(at(orb(0.03, 10, 7), 0, 1.0, 0), '#E8B64A', 0.1)]);
}

// ── 용 이야기책 ───────────────────────────────────────────────────────
// 그림 네 장: 맑은 날 / 먹구름과 비 / 힘을 모아 물 막기 / 무지개. 2D로 그려 종이에 붙인다(한 번만 그려 함께 쓴다)
const W = 384;
const H = 288;
const art = {};
function dragon(c, x, y, k, color, belly, face = 1, wave = 0) {
  const spine = (t) => [x + face * k * (t * 150 - 75), y + k * (Math.sin(t * 7 + wave) * 20 - t * 12)];
  const wide = (t) => k * (5 + 13 * Math.sin(Math.min(1, t * 1.15) * PI * 0.72));
  c.lineCap = c.lineJoin = 'round';
  // 등갈기
  c.fillStyle = '#F6C445';
  for (let i = 2; i < 17; i++) { const [px, py] = spine(i / 18); c.beginPath(); c.moveTo(px - 6 * k, py - wide(i / 18) * 0.7); c.lineTo(px - face * 3 * k, py - wide(i / 18) - 9 * k); c.lineTo(px + 6 * k, py - wide(i / 18) * 0.7); c.fill(); }
  for (const [shade, d, wk] of [[color, 0, 1], [belly, 0.45, 0.42]]) for (let i = 0; i <= 60; i++) { const [px, py] = spine(i / 60); c.fillStyle = shade; c.beginPath(); c.arc(px, py + wide(i / 60) * d, wide(i / 60) * wk, 0, TAU); c.fill(); }
  // 다리
  c.strokeStyle = color; c.lineWidth = 9 * k;
  for (const t of [0.32, 0.72]) { const [px, py] = spine(t); c.beginPath(); c.moveTo(px, py + 8 * k); c.quadraticCurveTo(px + face * 14 * k, py + 20 * k, px + face * 10 * k, py + 30 * k); c.stroke(); }
  // 머리
  const [hx, hy] = [spine(1)[0] + face * 14 * k, spine(1)[1] - 8 * k];
  c.fillStyle = color;
  c.beginPath(); c.ellipse(hx, hy, 25 * k, 20 * k, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(hx + face * 19 * k, hy + 6 * k, 15 * k, 11 * k, 0, 0, TAU); c.fill();
  c.strokeStyle = '#E8B64A'; c.lineWidth = 5 * k; // 뿔과 수염
  for (const d of [-9, 5]) { c.beginPath(); c.moveTo(hx + face * d * k, hy - 16 * k); c.quadraticCurveTo(hx + face * (d - 7) * k, hy - 32 * k, hx + face * (d - 2) * k, hy - 38 * k); c.stroke(); }
  c.lineWidth = 2.5 * k;
  c.beginPath(); c.moveTo(hx + face * 27 * k, hy + 8 * k); c.quadraticCurveTo(hx + face * 44 * k, hy + 2 * k, hx + face * 46 * k, hy + 16 * k); c.stroke();
  c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(hx + face * 5 * k, hy - 5 * k, 7.5 * k, 0, TAU); c.fill();
  c.fillStyle = '#2B2B33'; c.beginPath(); c.arc(hx + face * 7 * k, hy - 5 * k, 4.4 * k, 0, TAU); c.fill();
  c.strokeStyle = '#7A3A2E'; c.lineWidth = 2.6 * k; c.beginPath(); c.arc(hx + face * 17 * k, hy + 5 * k, 9 * k, face > 0 ? 0.35 : PI - 1.6, face > 0 ? 1.6 : PI - 0.35); c.stroke();
  c.fillStyle = '#F4A6A0'; c.beginPath(); c.arc(hx - face * 3 * k, hy + 7 * k, 5 * k, 0, TAU); c.fill();
}
const BLUE = ['#3E8FD6', '#BFE3F7'];
const WHITE = ['#F7F8FC', '#DDE6F4'];
const cloud = (c, x, y, k, color) => { c.fillStyle = color; for (const [dx, dy, r] of [[-34, 4, 20], [-12, -8, 26], [16, -4, 24], [38, 6, 17]]) { c.beginPath(); c.arc(x + dx * k, y + dy * k, r * k, 0, TAU); c.fill(); } };
const scene = [
  (c) => { back(c, ['#8FD3F2', '#E3F5F7'], '#8CC65C', '#5DB6DB'); c.fillStyle = '#FFD25A'; c.beginPath(); c.arc(322, 50, 27, 0, TAU); c.fill(); cloud(c, 90, 48, 0.8, '#FFFFFF'); dragon(c, 118, 150, 1, ...BLUE, 1, 0); dragon(c, 272, 172, 1, ...WHITE, -1, 1); },
  (c) => { back(c, ['#56607C', '#8E9AB2'], '#5F8A4C', '#3F7FA6'); for (const [x, y, k] of [[80, 48, 1.2], [200, 36, 1.4], [310, 52, 1.2]]) cloud(c, x, y, k, '#3C445E'); c.strokeStyle = '#CFE6F7'; c.lineWidth = 3.5; for (let i = 0; i < 46; i++) { const [x, y] = [(i * 83) % W, 76 + ((i * 47) % 160)]; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6, y + 19); c.stroke(); } c.fillStyle = '#FFE36B'; c.beginPath(); for (const [i, [x, y]] of [[236, 70], [204, 122], [226, 122], [208, 168], [258, 108], [236, 108], [256, 70]].entries()) c[i ? 'lineTo' : 'moveTo'](x, y); c.fill(); dragon(c, 106, 190, 0.8, ...BLUE, 1, 2); },
  (c) => { back(c, ['#7F8FB0', '#BFD0DD'], '#7BA553', '#3F8FBE'); c.fillStyle = '#4FA3D0'; c.fillRect(0, 128, 146, 160); c.strokeStyle = '#DDF3FB'; c.lineWidth = 5; for (const y of [142, 168, 196]) { c.beginPath(); for (let x = 0; x <= 140; x += 6) c.lineTo(x, y + 6 * Math.sin(x / 9)); c.stroke(); } c.fillStyle = '#A9825A'; c.beginPath(); c.moveTo(136, 288); c.lineTo(158, 116); c.lineTo(196, 116); c.lineTo(232, 288); c.fill(); c.fillStyle = '#8C6A48'; for (let i = 0; i < 11; i++) { c.beginPath(); c.ellipse(160 + ((i * 29) % 52), 136 + i * 13, 13, 7, 0, 0, TAU); c.fill(); } dragon(c, 222, 84, 0.86, ...BLUE, -1, 1); dragon(c, 298, 168, 0.86, ...WHITE, -1, 2.4); },
  (c) => { back(c, ['#9BDCF5', '#F1FAF4'], '#92CC60', '#66BEDF'); ['#EF6A5A', '#F6A23C', '#F6D34E', '#7CC465', '#4FA3DC', '#8B7AD0'].forEach((k, i) => { c.strokeStyle = k; c.lineWidth = 11; c.beginPath(); c.arc(192, 196, 158 - i * 11, PI, TAU); c.stroke(); }); cloud(c, 46, 190, 0.7, '#FFFFFF'); cloud(c, 340, 190, 0.7, '#FFFFFF'); dragon(c, 116, 206, 0.74, ...BLUE, 1, 0.6); dragon(c, 270, 208, 0.74, ...WHITE, -1, 1.4); },
];
function back(c, sky, land, water) {
  const g = c.createLinearGradient(0, 0, 0, 200);
  sky.forEach((k, i) => g.addColorStop(i, k));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = land; c.beginPath(); c.moveTo(0, 190); c.bezierCurveTo(90, 160, 190, 206, W, 172); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  c.fillStyle = water; c.beginPath(); c.moveTo(0, 246); c.bezierCurveTo(120, 226, 250, 262, W, 236); c.lineTo(W, H); c.lineTo(0, H); c.fill();
}
const paperOf = (key, draw, w = W, h = H) => (art[key] ??= (() => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map, toneMapped: false, color: '#E9E3D8' });
})());
export const CARD = [0.64, 0.48];
// 그림 한 장: 눕혀 놓은 두꺼운 종이. 윗면이 그림. 가운데가 원점
export function storyCard(i) {
  const o = mesh([p(cbox(CARD[0] + 0.05, 0.022, CARD[1] + 0.05, 0.006), '#FFF9EC', 0.05)]);
  const pic = new THREE.Mesh(at(new THREE.PlaneGeometry(...CARD), 0, 0.0125, 0, { rx: -PI / 2 }), paperOf(i, scene[i]));
  return group(o, pic);
}
// 빈 쪽: 점선 칸과 쪽 번호가 있는 종이
export function storyPage(i) {
  const sheetOf = (c) => {
    c.fillStyle = '#FFF9EC'; c.fillRect(0, 0, 256, 224);
    c.strokeStyle = '#D9B98A'; c.lineWidth = 5; c.setLineDash([13, 10]); c.strokeRect(14, 12, 228, 168);
    c.fillStyle = '#8A5B33'; c.font = '700 34px sans-serif'; c.textAlign = 'center'; c.fillText(`${i + 1}`, 128, 214);
  };
  return group(mesh([p(cbox(0.78, 0.016, 0.68, 0.005), '#F3E6CB', 0.05)]), new THREE.Mesh(at(new THREE.PlaneGeometry(0.76, 0.665), 0, 0.0095, 0, { rx: -PI / 2 }), paperOf(`쪽${i}`, sheetOf, 256, 224)));
}
// 다 엮은 책: 서 있는 표지. 가운데 밑이 원점
export function storyBook() {
  const cover = (c) => {
    c.fillStyle = '#D9574C'; c.fillRect(0, 0, W, 480);
    c.strokeStyle = '#F6D58A'; c.lineWidth = 8; c.strokeRect(20, 20, W - 40, 440);
    c.save(); c.beginPath(); c.rect(44, 150, W - 88, 280); c.clip(); c.translate(0, 146); scene[0](c); c.restore();
    c.fillStyle = '#FFF6DC'; c.font = '800 58px sans-serif'; c.textAlign = 'center'; c.fillText('용 이야기', W / 2, 108);
  };
  const [w, h, d] = [0.8, 1.0, 0.14];
  return group(mesh([p(at(cbox(w, h, 0.03, 0.012), 0, h / 2, d / 2), '#D9574C', 0.1), p(at(cbox(w, h, 0.03, 0.012), 0, h / 2, -d / 2), '#D9574C', 0.1), p(at(cbox(0.035, h, d + 0.03, 0.012), -w / 2 + 0.01, h / 2, 0), '#B9443B', 0.1), p(at(cbox(w - 0.06, h - 0.05, d - 0.03, 0.005), 0.01, h / 2, 0), '#FFF6E0', 0.12)]), new THREE.Mesh(at(new THREE.PlaneGeometry(w - 0.03, h - 0.03), 0, h / 2, d / 2 + 0.0165), paperOf('표지', cover, W, 480)));
}
