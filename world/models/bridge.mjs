// 목솜섬(B)과 서귤섬(D)을 잇는 바다 위 다리: 트럭이 건넌다. 돌기둥 위에 널을 깔고, 양옆에 난간과 등을 세운다.
// 철길(rail.mjs의 buildTrack)처럼 세계 좌표로 놓이고, 지진이 나면 그 섬 쪽 한 칸이 무너진 모양으로 갈아 끼운다.
import { THREE, PAL, at, paint, rngOf, pick, lerp, clamp } from '../kit.mjs';
import { cbox, lantern } from './parts.mjs';
import { bar } from './buildings.mjs';
import { buildLink, slab, barrier, stonePier, PIER } from './rail.mjs';
import { BRIDGE, BRIDGE_LINK, CENTER, bridgeX, bridgeY, heightAt } from '../geo.mjs';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SPANS = 8;
const SPAN = (BRIDGE.from - BRIDGE.to) / SPANS; // 기둥 사이(6.4m)
const joint = (j) => BRIDGE.from - SPAN * j;
const EDGE = BRIDGE.half + 0.1; // 난간이 서는 줄(가운데에서)
const GAP = { 1: 'B', 6: 'D' }; // 지진 때 무너지는 칸: 섬 앞바다에 놓인 첫 칸
const PLANK = ['#B98A58', '#AC7C4B', '#C69A67', '#A07045']; // 볕에 바랜 널
const RAILING = ['#F3E6CB', '#E9D8B6']; // 크림빛 난간(철길의 짙은 나무와 구별된다)

// 다리 위 한 점의 자리: x가 목솜섬에서 서귤섬 쪽, z가 가로(+x쪽), 윗면이 y=0. upright: 기둥처럼 곧게 세울 것
const M = new THREE.Matrix4();
function frame(wz, upright) {
  const e = 0.05;
  const dx = (bridgeX(wz + e) - bridgeX(wz - e)) / (2 * e);
  const dy = upright ? 0 : (bridgeY(wz + e) - bridgeY(wz - e)) / (2 * e);
  const along = V3(-dx, -dy, -1).normalize();
  const across = V3(1, 0, -dx).normalize();
  return M.makeBasis(along, V3().crossVectors(across, along), across).setPosition(bridgeX(wz), bridgeY(wz), wz);
}
const lay = (geo, wz, upright = false) => geo.applyMatrix4(frame(wz, upright));
const on = (wz, across, y) => V3(0, y, across).applyMatrix4(frame(wz, true));

// 등 달린 난간 기둥. 등은 기둥 머리에 얹는다
function lampPost(wz, s, light, solid, glow) {
  const put = (geo, color, opts) => solid.push(lay(paint(geo, color, { shade: 0.12, jitter: 0.015, ...opts }), wz, true));
  put(at(light ? slab(0.26, 1.7, 0.26, 0.02) : cbox(0.27, 1.7, 0.27, 0.05), 0, 0.6, s * EDGE), RAILING[1]);
  put(at(light ? slab(0.36, 0.1, 0.36, 0.03) : cbox(0.38, 0.1, 0.38, 0.03), 0, 1.5, s * EDGE), PAL.wood[1]);
  if (light) {
    put(at(new THREE.ConeGeometry(0.2, 0.16, 5), 0, 1.96, s * EDGE), '#4A4E57', { jitter: 0 });
    glow.push(lay(paint(at(new THREE.BoxGeometry(0.22, 0.32, 0.22), 0, 1.72, s * EDGE), PAL.glow, { shade: 0.08, jitter: 0 }), wz, true));
    return;
  }
  const l = lantern(1.35);
  for (const [list, from] of [[solid, l.solid], [glow, l.glow]]) for (const g of from) list.push(lay(at(g, 0, 2.08, s * EDGE), wz, true));
}

// 다리 한 칸: 널, 밑의 들보, 난간. posts: 난간 기둥 사이를 몇으로 나누나
function span(j, light, rand, out) {
  const n = light ? 8 : 15, w = SPAN / n;
  for (let i = 0; i < n; i++) {
    const long = 2 * EDGE + 0.16 + (light ? 0 : rand() * 0.12);
    out.push(lay(paint(at(slab(w - 0.025, 0.13, long, 0.02), 0, -0.065 - (light ? 0 : rand() * 0.012), light ? 0 : (rand() - 0.5) * 0.06, { ry: light ? 0 : (rand() - 0.5) * 0.012 }), pick(PLANK, rand), { shade: 0.08, jitter: 0.03, seed: j * 17 + i }), joint(j) - w * (i + 0.5)));
  }
  const posts = light ? 2 : 4;
  for (let i = 0; i < posts; i++) {
    const [z0, z1] = [joint(j) - (SPAN * i) / posts, joint(j) - (SPAN * (i + 1)) / posts];
    for (const s of [1, -1]) {
      out.push(bar(on(z0, s * 1.2, -0.3), on(z1, s * 1.2, -0.3), 0.26, PAL.wood[(i + j) % 2 ? 1 : 3], 0.36));
      out.push(bar(on(z0, s * EDGE, 0.07), on(z1, s * EDGE, 0.07), 0.15, PAL.wood[(i + j) % 2 ? 0 : 1], 0.16));
      out.push(bar(on(z0, s * EDGE, 0.98), on(z1, s * EDGE, 0.98), 0.17, RAILING[0], 0.11, 0.06));
      out.push(bar(on(z0, s * EDGE, 0.55), on(z1, s * EDGE, 0.55), 0.08, RAILING[1], 0.1, 0.06));
      if (i) out.push(lay(paint(at(light ? slab(0.15, 1.12, 0.15, 0.01) : cbox(0.16, 1.14, 0.16, 0.035), 0, 0.47, s * EDGE), RAILING[1], { shade: 0.12, jitter: 0.015 }), z0, true));
      // 난간 살: 기둥 사이에 비스듬히 하나씩, 칸마다 방향을 바꾼다
      if (!light) out.push(i % 2 ? bar(on(z0, s * EDGE, 0.94), on(z1, s * EDGE, 0.14), 0.07, RAILING[1], 0.07, 0.06) : bar(on(z0, s * EDGE, 0.14), on(z1, s * EDGE, 0.94), 0.07, RAILING[1], 0.07, 0.06));
    }
  }
}

// 기둥 하나와, 들보를 비스듬히 받치는 버팀나무
function pier(j, light, rand, solid) {
  const wz = joint(j), y = bridgeY(wz);
  const put = (geo, color, opts) => solid.push(lay(paint(geo, color, { jitter: 0.03, seed: j * 7 + 1, ...opts }), wz, true));
  stonePier(put, j, { top: -0.48, down: y + 1.5, shown: y, most: 10, wide: 2.5 }, light, rand);
  const drop = Math.min(1.5, y - 1.1); // 물에 잠기지 않게
  if (drop > 0.5) for (const s of [1, -1]) for (const e of [1, -1]) solid.push(bar(on(wz - e * 0.3, s * 1.1, -0.48 - drop), on(wz - e * (0.4 + drop), s * 1.1, -0.42), 0.17, PAL.wood[light ? 1 : (j + (s > 0 ? 0 : 1)) % 2], 0.17));
}

// 다리 들머리: 양옆의 돌기둥과 땅으로 낮아지는 돌
function head(j, light, rand, solid, glow) {
  const wz = joint(j), e = j ? -1 : 1; // 땅 쪽
  const [id, cx, cz] = [BRIDGE_LINK[j ? 1 : 0], ...CENTER[BRIDGE_LINK[j ? 1 : 0]]];
  for (const s of [1, -1]) {
    for (let r = 0; r < 3; r++) solid.push(lay(paint(at(light ? slab(0.62, 0.46, 0.62, 0.03) : cbox(0.66 - r * 0.04, 0.46, 0.66 - r * 0.04, 0.07), 0, -0.1 + r * 0.45, s * (EDGE + 0.08), { ry: rand() * 0.08 }), pick(PIER, rand), { shade: 0.18, jitter: 0.03, seed: r + 5 }), wz, true));
    lampPost(wz, s, light, solid, glow);
    for (let i = 1; i <= (light ? 2 : 4); i++) {
      const z = wz + e * (0.2 + i * (light ? 1.1 : 0.62)), x = bridgeX(z) + s * (EDGE + 0.1 + i * 0.1), size = 0.62 - i * 0.07;
      solid.push(paint(at(light ? slab(size * 1.6, size, size, 0.05) : cbox(size * 1.05, size, size * 1.05, 0.1), x, heightAt(id, x - cx, z - cz) + size * 0.28, z, { ry: rand() }), pick(PIER, rand), { shade: 0.2, jitter: 0.03, seed: i + 9 }));
    }
  }
}

// 무너진 칸(지진 때): 널이 물로 늘어지고, 양쪽 끝에 막음 표지가 선다
function broken(j, light) {
  const rand = rngOf(300 + j), out = [];
  // 매달린 토막: e가 1이면 j번 기둥에서 서귤섬 쪽으로, -1이면 j+1번 기둥에서 목솜섬 쪽으로 늘어진다
  for (const e of [1, -1]) {
    const wz = joint(e > 0 ? j : j + 1) - e * 0.35, y = bridgeY(wz), long = e > 0 ? 3.5 : 2.6;
    const tilt = Math.asin(clamp((y + 0.35) / long, 0, 0.92)), n = Math.round(long / 0.43);
    const hang = (geo, color, opts) => out.push(lay(at(paint(geo, color, { shade: 0.1, jitter: 0.03, ...opts }), 0, 0, 0, { rz: -e * tilt, rx: e * 0.06 }), wz, true));
    for (let i = 0; i < n; i++) if (i !== n - 2) hang(at(slab(0.4, 0.13, 3.3 + rand() * 0.2, 0.02), e * (0.43 * i + 0.2), -0.065, (rand() - 0.5) * 0.16, { ry: (rand() - 0.5) * (i > n / 2 ? 0.2 : 0.05) }), pick(PLANK, rand), { seed: i });
    for (const s of [1, -1]) {
      hang(at(new THREE.BoxGeometry(long * 0.86, 0.34, 0.24), e * long * 0.43, -0.3, s * 1.2), PAL.wood[s > 0 ? 1 : 3]);
      if (s !== e) hang(at(new THREE.BoxGeometry(long * 0.5, 0.1, 0.16), e * long * 0.25, 0.98, s * EDGE, { rz: 0.05 }), RAILING[0]);
      hang(at(new THREE.BoxGeometry(0.15, 1.1, 0.15), e * 0.9, 0.47, s * EDGE, { rz: s * 0.12 }), RAILING[1]);
    }
    for (const g of barrier(light, 2.9)) out.push(lay(at(g, -e * 0.75, 0, 0, { ry: (-e * Math.PI) / 2 }), joint(e > 0 ? j : j + 1)));
  }
  // 물에 뜬 널
  for (let i = 0; i < (light ? 2 : 5); i++) {
    const wz = lerp(joint(j), joint(j + 1), 0.25 + rand() * 0.5);
    out.push(paint(at(new THREE.BoxGeometry(0.4, 0.12, 1.6 + rand()), bridgeX(wz) + (rand() - 0.5) * 5, -0.08, wz, { ry: rand() * 3, rz: 0.06 }), pick(PLANK, rand), { shade: 0.1, jitter: 0.03, seed: i }));
  }
  return out;
}

function bridgeParts(light) {
  const rand = rngOf(211);
  const out = { main: [], glow: [], B: [], D: [], badB: broken(1, light), badD: broken(6, light) };
  for (let j = 0; j < SPANS; j++) span(j, light, rand, out[GAP[j] ?? 'main']);
  for (let j = 1; j < SPANS; j++) {
    pier(j, light, rand, out.main);
    if (j % 2 === 0) for (const s of [1, -1]) lampPost(joint(j), s, light, out.main, out.glow);
    else for (const s of [1, -1]) out.main.push(lay(paint(at(light ? slab(0.2, 1.2, 0.2, 0.01) : cbox(0.2, 1.24, 0.2, 0.04), 0, 0.5, s * EDGE), RAILING[1], { shade: 0.12, jitter: 0.015 }), joint(j), true));
  }
  for (const j of [0, SPANS]) head(j, light, rand, out.main, out.glow);
  return out;
}
// 다리(세계 좌표. group을 그대로 장면에 넣는다). setBroken('B' | 'D' | null): 그 섬 쪽 한 칸이 무너진다
export const buildBridge = ({ quality = 'high' } = {}) => buildLink('sea-bridge', BRIDGE_LINK, bridgeParts, quality);
