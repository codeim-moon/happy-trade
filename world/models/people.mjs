// 사람: 주인공 둘, 주민 여덟 종류, 직업 열두 가지.
// 뼈대 없이 머리·얼굴·몸·팔 둘·다리 둘(그리는 횟수 7번)로 나눠 움직인다.
// 같은 종류는 도형을 한 벌만 만들어 나눠 쓴다(얼굴 표정도 몸집마다 한 벌).
import { THREE, PAL, MAT, orb, drum, torus, lathe, at, paint, merge, clamp, lerp } from '../kit.mjs';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { cbox, TAU } from './parts.mjs';
import { toolParts, buildItem } from './items.mjs';

const SK = PAL.skin;
const INK = '#2B1A12';
const C = {
  cream: '#F5ECD7', teal: '#3F8E96', tealDeep: '#337A84', navy: '#33466B', navyDeep: '#27365A', orange: '#EC7B3C', leather: '#A0623A', leatherDeep: '#80492A',
  yellow: '#F3B92E', yellowDeep: '#DDA21F', white: '#FBF7EF', red: '#D9534A', pink: '#F2A7BD', sky: '#8CC7E8', green: '#5FA24B', greenDeep: '#3F7D3D',
  purple: '#9A6BC2', brown: '#8A5A36', brownDeep: '#6F4526', denim: '#557DAA', grey: '#8E949C', dark: '#3A3F4C', black: '#2C2622', straw: '#E9C46A', strawDeep: '#D3A84C',
  khaki: '#C2AE7C', mint: '#8FD3C1', metal: '#B6C5CC',
};

// 몸집(길이는 m). hip: 다리 뿌리 높이, neck: 목 높이, hr: 머리 반지름(가로·세로·앞뒤).
// 장면 그림(scene-play, scene-help)의 사람들에 맞춘 비율: 머리가 키의 46%(아이)·44%(주인공)·39%(어른)·41%(어르신),
// 머리는 위아래보다 옆이 조금 넓다. 전체 키(neck + 1.9 × hr[1] + 0.03)는 예전과 같게 두어 말풍선·이름표 자리가 그대로다.
// 예전 값(머리 42%·36%): kid hip .42 neck .93 hr .325/.345/.31 arm .42 · hero .46/1.0/.335/.355/.32/.46 ·
// adult .62/1.3/.335/.36/.32/.58 · big .64/1.39/.35/.37/.33/.64 · elder .56/1.18/.33/.35/.315/.53
const FRAMES = {
  kid: { hip: 0.4, neck: 0.879, hr: [0.38, 0.372, 0.345], chest: 0.172, belly: 0.208, arm: 0.39, armR: 0.057, leg: 0.1, legX: 0.108, shoe: 0.92 },
  hero: { hip: 0.44, neck: 0.962, hr: [0.383, 0.375, 0.348], chest: 0.182, belly: 0.22, arm: 0.43, armR: 0.06, leg: 0.106, legX: 0.115, shoe: 1.0 },
  adult: { hip: 0.59, neck: 1.237, hr: [0.4, 0.393, 0.362], chest: 0.212, belly: 0.248, arm: 0.545, armR: 0.066, leg: 0.115, legX: 0.128, shoe: 1.08 },
  big: { hip: 0.61, neck: 1.327, hr: [0.42, 0.403, 0.375], chest: 0.3, belly: 0.37, arm: 0.6, armR: 0.085, leg: 0.14, legX: 0.165, shoe: 1.2 },
  elder: { hip: 0.53, neck: 1.115, hr: [0.39, 0.384, 0.352], chest: 0.205, belly: 0.255, arm: 0.5, armR: 0.064, leg: 0.112, legX: 0.125, shoe: 1.02 },
};

const V = new THREE.Vector3(), P = new THREE.Vector3(), Nn = new THREE.Vector3(), U = new THREE.Vector3(), Rr = new THREE.Vector3(), MM = new THREE.Matrix4();
const flat = (geo, color) => paint(geo, color, { shade: 0, jitter: 0 });
const soft = (geo, color, shade = 0.12) => paint(geo, color, { shade, jitter: 0.012 });
const mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
const darker = (c, k = 0.82) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// 꺾은선을 부드럽게 잇는다: knots = [[x, y], ...]
const pw = (x, knots) => {
  if (x <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) if (x <= knots[i][0]) return lerp(knots[i - 1][1], knots[i][1], sm(knots[i - 1][0], knots[i][0], x));
  return knots[knots.length - 1][1];
};
// 머리카락 끝의 둥근 물결: 0(가닥 끝) → 1(가닥 사이) → 0. 가닥 끝은 넓고 뭉툭하게, 가닥 사이만 좁게 파인다.
// round가 1이면 예전의 뾰족한 톱니, 클수록 끝이 넓고 둥글다. skew가 0.5에서 멀수록 한쪽으로 쓸린 모양.
const wave = (x, period = 0.5, skew = 0.6, round = 4) => {
  let t = (x / period) % 1;
  if (t < 0) t += 1;
  return (t < skew ? t / skew : (1 - t) / (1 - skew)) ** round;
};

function makeFrame(name) {
  const F = { ...FRAMES[name], name };
  F.k = F.hr[0] / 0.335;
  F.cy = F.hr[1] * 0.9;
  F.height = F.neck + F.cy + F.hr[1] + 0.03;
  F.flat = 0.84;
  const span = F.neck - F.hip, kb = F.belly / 0.22;
  const ctrl = [[0.001, F.hip - 0.11], [0.11 * kb, F.hip - 0.103], [0.19 * kb, F.hip - 0.05], [F.belly, F.hip + span * 0.17], [F.belly * 0.985, F.hip + span * 0.38], [lerp(F.belly, F.chest, 0.62), F.hip + span * 0.6], [F.chest, F.hip + span * 0.78], [F.chest * 0.84, F.hip + span * 0.91], [0.115, F.neck - 0.005], [0.085, F.neck + 0.045]];
  F.curve = new THREE.SplineCurve(ctrl.map(([r, y]) => new THREE.Vector2(r, y)));
  F.dense = F.curve.getPoints(60);
  F.R = (y) => {
    const d = F.dense;
    if (y <= d[4].y) return d[4].x;
    for (let i = 5; i < d.length; i++) if (d[i].y >= y) return lerp(d[i - 1].x, d[i].x, (y - d[i - 1].y) / Math.max(1e-5, d[i].y - d[i - 1].y));
    return d[d.length - 1].x;
  };
  F.span = span;
  F.sy = F.hip + span * 0.84; // 어깨 높이
  F.sx = F.R(F.sy) + F.armR * 0.25; // 어깨 너비의 절반
  return F;
}

// 몸통을 감싸는 겉옷 조각. 몸통 옆모습을 따라 off만큼 바깥으로 띄운다. phi는 앞(+z)에서 잰 각도.
function shell(F, y0, y1, { off = 0.014, n = 4, phi = 0, wide = TAU, seg = null, lip = 0.012, rAt = null, lipTop = true } = {}) {
  const pts = [];
  const r = (y) => (rAt ? rAt(y) : F.R(y)) + off;
  if (lip) pts.push([Math.max(0.001, r(y0) - lip * 1.6), y0 + lip * 0.8]);
  for (let i = 0; i <= n; i++) {
    const y = lerp(y0, y1, i / n);
    pts.push([Math.max(0.001, r(y)), y]);
  }
  if (lip && lipTop) pts.push([Math.max(0.001, r(y1) - lip * 1.6), y1 - lip * 0.3]);
  const full = wide >= TAU - 1e-3;
  const segs = seg ?? (full ? 12 : Math.max(2, Math.round((wide / TAU) * 14)));
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs, full ? 0 : phi - wide / 2, wide);
  g.scale(1, 1, F.flat);
  return g;
}
// 몸통 겉면 위의 한 점(앞에서 잰 각도 phi, 높이 y)에 작은 조각을 붙인다. 조각의 z가 바깥쪽.
function onTorso(F, geo, phi, y, off = 0.02, rAt = null) {
  const r = (rAt ? rAt(y) : F.R(y)) + off;
  geo.rotateY(phi);
  geo.translate(Math.sin(phi) * r, y, Math.cos(phi) * r * F.flat);
  return geo;
}

// 겉면에 붙는 얇은 띠(박음질 줄·솔기·끈): pts는 가운데 줄, nors는 바깥 방향. 한쪽 면만 그린다(마디마다 삼각형 2개).
// across를 주면 띠의 너비 방향을 그 방향으로 고정한다(각진 면 위에 비스듬히 놓는 줄).
const RT = new THREE.Vector3(), RS = new THREE.Vector3();
function ribbon(pts, nors, w, across = null) {
  const pos = [], nor = [], idx = [];
  pts.forEach((p, i) => {
    const n = nors[i] ?? nors[nors.length - 1];
    RT.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    RS.crossVectors(RT, n).normalize();
    if (across) {
      const turn = RS.dot(across) < 0 ? -1 : 1; // 겉면이 바깥을 보게 방향을 맞춘다
      RS.copy(across).multiplyScalar(turn);
    }
    RS.multiplyScalar(w / 2);
    pos.push(p.x + RS.x, p.y + RS.y, p.z + RS.z, p.x - RS.x, p.y - RS.y, p.z - RS.z);
    nor.push(n.x, n.y, n.z, n.x, n.y, n.z);
    if (i) idx.push(i * 2 - 2, i * 2 + 1, i * 2 - 1, i * 2 - 2, i * 2, i * 2 + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
// 겉면에 붙는 납작한 조각(눈·눈썹·입): 덩어리를 얹지 않고, 겉면을 따라 휜 얇은 조각으로 그린다.
//  on은 H.spot()이 준 틀: (오른쪽 u, 위 v, 띄움, pos, nor)을 받아 겉면 위의 점과 그 자리의 머리 법선을 넣는다.
//  법선이 머리와 같아서 음영에 턱이 지지 않고, 옆에서 봐도 얼굴 윤곽 밖으로 솟지 않는다.
const PC = new THREE.Color();
function patch(on, lift) {
  const pos = [], nor = [], col = [];
  const add = ([u, v, color]) => {
    on(u, v, lift, pos, nor);
    PC.set(color);
    col.push(PC.r, PC.g, PC.b);
  };
  const api = {
    // 세모 하나: 꼭짓점은 [u, v, 색]. 겉에서 볼 때 시계 반대 방향이 되게 맞춘다.
    tri(a, b, c) {
      const flip = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
      add(a); add(flip ? c : b); add(flip ? b : c);
      return api;
    },
    // 가운데 c에서 둘레 pts로 펼친 부채꼴(닫힌 모양)
    fan(c, pts, color) {
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; api.tri([c[0], c[1], color], [p[0], p[1], color], [q[0], q[1], color]); });
      return api;
    },
    // 타원. color는 색 하나, 또는 (가운데에서 잰 u, v) => 색
    oval(cx, cy, rx, ry, color, seg = 12) {
      const tone = typeof color === 'function' ? color : () => color;
      const at = (i) => { const a = (i / seg) * TAU, u = Math.cos(a) * rx, v = Math.sin(a) * ry; return [cx + u, cy + v, tone(u, v)]; };
      for (let i = 0; i < seg; i++) api.tri([cx, cy, tone(0, 0)], at(i), at(i + 1));
      return api;
    },
    // 굵기가 바뀌는 선: pts = [[u, v, 굵기], ...]. 양 끝은 반달로 둥글린다.
    line(pts, color) {
      const L = [], R = [], last = pts.length - 1;
      pts.forEach(([u, v, w], i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(last, i + 1)];
        const tx = b[0] - a[0], ty = b[1] - a[1], k = w / 2 / (Math.hypot(tx, ty) || 1);
        L.push([u - ty * k, v + tx * k, color]);
        R.push([u + ty * k, v - tx * k, color]);
      });
      for (let i = 1; i <= last; i++) api.tri(L[i - 1], R[i - 1], R[i]).tri(L[i - 1], R[i], L[i]);
      for (const [i, j] of [[0, 1], [last, last - 1]]) {
        const [u, v, w] = pts[i], dx = u - pts[j][0], dy = v - pts[j][1], k = w / 2 / (Math.hypot(dx, dy) || 1);
        const tip = (a) => [u + (dx * Math.cos(a) - dy * Math.sin(a)) * k, v + (dy * Math.cos(a) + dx * Math.sin(a)) * k, color];
        for (let q = 0; q < 3; q++) api.tri([u, v, color], tip(-Math.PI / 2 + (q * Math.PI) / 3), tip(-Math.PI / 2 + ((q + 1) * Math.PI) / 3));
      }
      return api;
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    },
  };
  return api;
}
// 몸통 겉면을 따라가는 띠. path: [[앞에서 잰 각도, 높이], ...]. cut: 마디 하나를 몇 토막으로 휘게 할지.
function band(F, path, w, { off = 0.03, rAt = null, cut = 1 } = {}) {
  const pts = [], nors = [];
  const add = (phi, y) => {
    const r = (rAt ? rAt(y) : F.R(y)) + off;
    pts.push(new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r * F.flat));
    nors.push(new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi) / F.flat).normalize());
  };
  for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < cut; j++) add(lerp(path[i][0], path[i + 1][0], j / cut), lerp(path[i][1], path[i + 1][1], j / cut));
  add(...path[path.length - 1]);
  return ribbon(pts, nors, w);
}
// 박음질 한 줄: 짧은 땀 n개를 한 색으로 칠해 돌려준다. spot(t)는 겉면 위의 [자리, 바깥 방향].
function stitchRow(spot, n, w, color) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const [a, na] = spot((i + 0.16) / n), [b, nb] = spot((i + 0.84) / n);
    list.push(flat(ribbon([a, b], [na, nb], w), color));
  }
  return list;
}
// 몸통 위의 박음질: a=[각도, 높이]에서 b까지
function stitches(F, a, b, n, color, { w = 0.009, off = 0.03, rAt = null } = {}) {
  return stitchRow((t) => {
    const phi = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), r = (rAt ? rAt(y) : F.R(y)) + off;
    return [new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r * F.flat), new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi) / F.flat).normalize()];
  }, n, w, color);
}
// 골이 파인 공(빵모자의 조각, 쪽머리의 타래): isGroove(둘레 칸, 위아래 칸)가 참인 꼭짓점은 조금 들어가고, dim()으로 어둡게 칠한다.
function grooved(w, h, isGroove, depth = 0.06) {
  const s = new THREE.SphereGeometry(1, w, h);
  s.deleteAttribute('uv');
  s.deleteAttribute('normal');
  const g = mergeVertices(s, 1e-4);
  const pos = g.attributes.position, mark = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    V.fromBufferAttribute(pos, i);
    const row = Math.round((Math.acos(clamp(V.y, -1, 1)) / Math.PI) * h);
    if (row === 0 || row === h) continue;
    const col = ((Math.round((Math.atan2(V.z, -V.x) / TAU) * w) % w) + w) % w;
    if (!isGroove(col, row)) continue;
    mark[i] = 1;
    pos.setXYZ(i, V.x * (1 - depth), V.y * (1 - depth * 0.5), V.z * (1 - depth));
  }
  g.computeVertexNormals();
  g.userData.mark = mark;
  return g;
}
// 표시해 둔 꼭짓점(골)의 색을 어둡게
function dim(geo, k = 0.8) {
  const col = geo.attributes.color, mark = geo.userData.mark;
  for (let i = 0; i < col.count; i++) if (mark[i]) col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  return geo;
}

// 머리카락 가닥의 밝기 세 단계(어둡게, 그대로, 밝게). 새 색은 쓰지 않고 같은 색을 밝히고 어둡힌다. 어두운 머리일수록 밝은 가닥을 더 밝힌다.
const toneLevels = (c) => {
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return lum > 0.45 ? [0.78, 0.9, 1] : [0.76, 1, clamp(1 + 0.045 / (lum + 0.05), 1.05, 1.9)];
};

// ── 머리 ─────────────────────────────────────────────────────────────
const HA = new THREE.Vector3(), HB = new THREE.Vector3(), HC = new THREE.Vector3(), HD = new THREE.Vector3(), HX = new THREE.Vector3();
const AXIS_Y = new THREE.Vector3(0, 1, 0);

// shape: 사람마다 다른 얼굴 모양. wide: 머리 너비 배수, cheek: 볼이 통통한 정도(기본 0.085), jaw: 턱과 아래 볼이 넓은 정도(기본 0).
function makeHead(F, shape = {}) {
  const [rx0, ry, rz] = F.hr;
  const rx = rx0 * (shape.wide ?? 1);
  const cy = F.cy;
  const cheekK = shape.cheek ?? 0.085, jawK = shape.jaw ?? 0;
  const bump = (t) => (t > 0.3 || t < -1 ? 0 : Math.sin((Math.PI * (0.3 - t)) / 1.3) ** 2);
  // 단위 방향 → 머리 겉면. 볼이 통통하고 위아래가 조금 납작한 찹쌀떡 모양.
  const surf = (dx, dy, dz, out) => {
    const front = sm(-0.4, 0.35, dz);
    const b = bump(dy) * front;
    const j = jawK ? jawK * sm(-0.2, -0.8, dy) * (0.45 + 0.55 * front) : 0;
    const sy = Math.sign(dy) * Math.abs(dy) ** 0.86;
    return out.set(rx * dx * (1 + cheekK * b + j), ry * sy, rz * dz * (1 + 0.05 * b + j * 0.4));
  };
  const normalAt = (p, out) => out.set(p.x / (rx * rx), p.y / (ry * ry), p.z / (rz * rz)).normalize();
  // 겉면의 진짜 법선: 볼과 턱이 부푼 모양까지 따른다(살과 볼터치가 같은 법선을 써야 이음매가 안 보인다).
  const n0 = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), n3 = new THREE.Vector3(), n4 = new THREE.Vector3(), n5 = new THREE.Vector3();
  const normalOf = (dx, dy, dz, out) => {
    const e = 0.03;
    n0.set(dx, dy, dz).normalize();
    n1.set(n0.z, 0, -n0.x);
    if (n1.lengthSq() < 1e-6) n1.set(1, 0, 0);
    n1.normalize();
    n2.crossVectors(n1, n0).normalize();
    n3.copy(n0).addScaledVector(n1, e).normalize(); surf(n3.x, n3.y, n3.z, n4);
    n3.copy(n0).addScaledVector(n1, -e).normalize(); surf(n3.x, n3.y, n3.z, n5);
    n4.sub(n5);
    n3.copy(n0).addScaledVector(n2, e).normalize(); surf(n3.x, n3.y, n3.z, n5);
    n3.copy(n0).addScaledVector(n2, -e).normalize(); surf(n3.x, n3.y, n3.z, n1);
    n5.sub(n1);
    out.crossVectors(n4, n5).normalize();
    return out.dot(n0) < 0 ? out.negate() : out;
  };
  // 머리 겉면 가까이에 있는 조각의 법선을 겉면 법선으로 바꾼다(각진 면이 띠처럼 보이지 않게).
  const smooth = (geo) => {
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const y = (pos.getY(i) - cy) / ry;
      normalOf(pos.getX(i) / rx, Math.sign(y) * Math.abs(y) ** (1 / 0.86), pos.getZ(i) / rz, Nn);
      nor.setXYZ(i, Nn.x, Nn.y, Nn.z);
    }
    return geo;
  };
  // 겉면에 붙이기: 조각의 x는 오른쪽, y는 위, z는 바깥. (yaw: 앞에서 옆으로, pitch: 위아래)
  const put = (geo, yaw, pitch, { lift = 0, roll = 0, spin = 0, tip = 0, s = 1 } = {}) => {
    const c = Math.cos(pitch);
    surf(c * Math.sin(yaw), Math.sin(pitch), c * Math.cos(yaw), P);
    normalAt(P, Nn);
    U.set(0, 1, 0).addScaledVector(Nn, -Nn.y).normalize();
    Rr.crossVectors(U, Nn);
    if (s !== 1) Array.isArray(s) ? geo.scale(s[0], s[1], s[2]) : geo.scale(s, s, s);
    if (spin) geo.rotateY(spin);
    if (tip) geo.rotateX(tip);
    if (roll) geo.rotateZ(roll);
    MM.makeBasis(Rr, U, Nn).setPosition(P.x + Nn.x * lift, P.y + Nn.y * lift + cy, P.z + Nn.z * lift);
    return geo.applyMatrix4(MM);
  };
  // 겉면 위의 한 자리(yaw, pitch)를 가운데로 하는 틀. 돌려준 함수는 겉면을 따라 오른쪽 u, 위 v(m)만큼 간 점을
  // 겉면에서 lift만큼만 띄워 pos에 넣고, 그 자리의 머리 법선을 nor에 넣는다(patch가 쓴다). roll: 조각을 돌리는 각도.
  const spot = (yaw, pitch, roll = 0) => {
    const c = Math.cos(pitch), s = Math.sin(pitch), e = 1e-3;
    const d0 = new THREE.Vector3(c * Math.sin(yaw), s, c * Math.cos(yaw));
    const eu = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), ev = new THREE.Vector3(-s * Math.sin(yaw), c, -s * Math.cos(yaw));
    // 방향을 조금 옮기면 겉면에서 몇 m 가는지(가로, 세로)를 재서 u, v를 길이로 쓸 수 있게 한다
    surf(d0.x, d0.y, d0.z, P);
    V.copy(d0).addScaledVector(eu, e).normalize();
    const lu = surf(V.x, V.y, V.z, U).distanceTo(P) / e;
    V.copy(d0).addScaledVector(ev, e).normalize();
    const lv = surf(V.x, V.y, V.z, U).distanceTo(P) / e;
    const cr = Math.cos(roll), sr = Math.sin(roll);
    return (u, v, lift, pos, nor) => {
      V.copy(d0).addScaledVector(eu, (u * cr - v * sr) / lu).addScaledVector(ev, (u * sr + v * cr) / lv).normalize();
      surf(V.x, V.y, V.z, P);
      normalAt(P, Nn);
      pos.push(P.x + Nn.x * lift, P.y + Nn.y * lift + cy, P.z + Nn.z * lift);
      nor.push(Nn.x, Nn.y, Nn.z);
    };
  };
  // 단위 공 위에서 만든 껍질(모자 띠, 두건)을 머리 모양에 맞춰 씌운다.
  const wrap = (geo, g = 1.08) => {
    geo.deleteAttribute('uv');
    geo.deleteAttribute('normal');
    const w = mergeVertices(geo, 1e-4);
    const pos = w.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      V.fromBufferAttribute(pos, i);
      const len = V.length() || 1;
      surf(V.x / len, V.y / len, V.z / len, P);
      pos.setXYZ(i, P.x * len * g, P.y * len * g + cy, P.z * len * g);
    }
    w.computeVertexNormals();
    return w;
  };
  // 정수리에서 theta까지 덮는 껍질. tilt만큼 뒤로 젖혀 앞은 올라가고 뒤는 내려간다. 끝은 안으로 말아 두께를 준다.
  const cap = ({ g = 1.08, theta = 1.3, tilt = 0.3, lip = 0.05, seg = 14, rings = 4, lean = 0 } = {}) => {
    const pts = [[Math.sin(theta) * (1 - lip * 1.9), Math.cos(theta) + lip * 0.45], [Math.sin(theta) * (1 - lip * 0.55), Math.cos(theta) - lip * 0.3]];
    for (let i = 0; i <= rings; i++) {
      const t = theta * (1 - i / rings);
      pts.push([Math.max(0.0005, Math.sin(t)), Math.cos(t)]);
    }
    const geo = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
    if (tilt) geo.rotateX(-tilt);
    if (lean) geo.rotateZ(lean);
    return wrap(geo, g);
  };
  // 머리카락 한 장: 가마에서 아래 끝(edge)까지 머리를 감싼다. 굵은 가닥 여러 개로 나뉘고 가닥 사이에 골이 파인다.
  //  edge(φ): 아래 끝 높이(머리 세로 반지름의 배수, 눈높이쯤이 -0.3, 턱이 -1). φ는 앞에서 잰 각도.
  //  thick(φ, u): 두께 배수. bell(φ): 귀 아래로 내려온 머리가 부푸는 정도. sweep(φ): 끝이 옆으로 쓸리는 정도.
  //  lock: 가닥 너비(각도). groove: 골 깊이. notch: 가닥 사이에서 끝이 파이는 높이. ragged: 가닥마다 끝 길이가 다른 정도.
  //  crown·lean: 가마를 뒤·옆으로 옮긴 각도. whorl: 가마에서 가닥이 도는 정도. part: 가르마 각도(여럿이면 배열).
  //  sides: 옆머리에서 꼭 가닥을 나눌 각도. keep: 끝이 급하게 바뀌어 세로줄이 꼭 있어야 하는 각도. hide: 이 각도보다 뒤는 두건에 가려 성기게 만든다.
  //  calm: 모자를 쓴 머리에서, 이 높이(1이 정수리, 0이 눈높이)보다 위는 골 없이 매끈하게 둔다.
  const hair = (color, { edge, thick = 1.085, bell = 0, sweep = 0, rows = 5, back = 0, top = null, open = Math.PI / 2, sweepPow = 2, lock = 0.4, groove = 0.03, notch = 0.025, ragged = 0.02, crown = 0, lean = 0, whorl = 0.7, part = null, sides = [], keep = [], hide = 9, calm = null, seed = 1 } = {}) => {
    const fn = (v) => (typeof v === 'function' ? v : () => v);
    const E = fn(edge), T = fn(thick), B = fn(bell), S = fn(sweep);
    const norm = (p) => (p > Math.PI ? p - TAU : p <= -Math.PI ? p + TAU : p);
    const rnd = (i, salt) => {
      const v = Math.sin((i + 1) * 12.9898 + (seed + salt) * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const parts = part === null ? [] : [].concat(part);
    const pole = open >= 1.5;
    // 1) 가닥이 나뉘는 자리: 끝이 파인 곳(앞머리의 뾰족한 가닥 사이), 정해 준 옆머리 자리, 나머지는 고르게 나눈다
    const found = [];
    for (let i = -314; i <= 314; i++) {
      const p = i * 0.01, e = E(p);
      if (Math.abs(p) < hide && e > E(p - 0.01) && e >= E(p + 0.01) && e - Math.min(E(p - 0.1), E(p + 0.1)) > 0.025) found.push(p);
    }
    for (const s of sides) found.push(s, -s);
    if (hide < 3) found.push(hide, -hide);
    found.sort((a, b) => a - b);
    const first = [];
    for (const p of found) if (!first.length || p - first[first.length - 1] > 0.15) first.push(p);
    if (first.length > 1 && first[0] + TAU - first[first.length - 1] < 0.15) first.pop();
    if (!first.length) first.push(-2.9 + rnd(0, 5) * 0.3);
    const bounds = [];
    first.forEach((a, i) => {
      const gap = (i + 1 < first.length ? first[i + 1] : first[0] + TAU) - a;
      const wide = Math.abs(norm(a + gap / 2)) > hide ? 0.75 : lock;
      const n = gap > wide * 1.45 ? Math.round(gap / wide) : 1;
      bounds.push(a);
      for (let j = 1; j < n; j++) bounds.push(a + (gap * (j + (rnd(bounds.length, 1) - 0.5) * 0.22)) / n);
    });
    // 2) 세로줄: 가닥마다 골(가닥 사이) 하나와 등성이 두세 줄
    const cols = []; // { phi, kind(0 등성이, 1 골, 2 가르마), k(가닥 번호) }
    bounds.forEach((a, k) => {
      const b = k + 1 < bounds.length ? bounds[k + 1] : bounds[0] + TAU, w = b - a;
      if (Math.abs(norm(a + w / 2)) > hide) return cols.push({ phi: a, kind: 0, k });
      const onPart = parts.some((p) => Math.abs(norm(a - p)) < 0.12);
      cols.push({ phi: a, kind: 1, k, deep: onPart });
      const d = Math.min(0.08, w * 0.27);
      const inner = w < 0.2 ? [[a + w / 2, 1, 0]] : [[a + d, 1, 0], [b - d, 1, 0]];
      if (w >= 0.2) {
        let tip = null, low = Math.min(E(norm(a + d)), E(norm(b - d))) - 0.02;
        for (let p = a + d; p <= b - d; p += 0.01) {
          const e = E(norm(p));
          if (e < low) { low = e; tip = p; }
        }
        if (tip !== null) inner.push([tip, 2, 0]);
        else if (w > 0.5) inner.push([a + w / 2, 0, 0]);
      }
      for (const s of keep) for (const p of [s, -s, s + TAU, TAU - s]) if (p > a + 0.03 && p < b - 0.03) inner.push([p, 2, 0]);
      for (const s of parts) for (const p of [s, s + TAU]) if (!onPart && p > a + 0.1 && p < b - 0.1) inner.push([p, 3, 2]);
      inner.sort((m1, m2) => m1[0] - m2[0]);
      const kept = [];
      for (const m of inner) {
        const last = kept[kept.length - 1];
        if (last && m[0] - last[0] < 0.05) { if (m[1] > last[1]) kept[kept.length - 1] = m; } else kept.push(m);
      }
      for (const [phi, , kind] of kept) cols.push({ phi, kind, k });
    });
    // 3) 가닥마다 밝기(세 단계)와 끝 길이
    const base = new THREE.Color(color), c = new THREE.Color();
    const LV = toneLevels(base);
    const tone = [], len = [];
    for (let k = 0, prev = -1; k < bounds.length; k++) {
      let lv = Math.floor(rnd(k, 2) * 3);
      if (lv === prev) lv = (lv + 1) % 3;
      prev = lv;
      tone.push(LV[lv]);
      len.push((rnd(k, 3) - 0.5) * 2 * ragged);
    }
    const n = cols.length, per = rows + 2;
    for (const q of cols) {
      q.p = norm(q.phi);
      if (q.kind !== 1) q.yB = Math.min(0.98, E(q.p) + len[q.k] * sm(1.0, 1.5, Math.abs(q.p)));
    }
    cols.forEach((q, i) => {
      if (q.kind === 1) q.yB = Math.min(0.98, Math.max(E(q.p), (cols[(i + n - 1) % n].yB + cols[(i + 1) % n].yB) / 2 + notch));
    });
    // 가마: 모든 세로줄이 여기서 시작한다
    HC.set(Math.sin(lean) * Math.cos(crown), Math.cos(lean) * Math.cos(crown), -Math.sin(crown)).normalize();
    const gPole = T(0, 0) - 0.012;
    const pos = [], col = [];
    for (const q of cols) {
      const { p, yB, kind } = q;
      const bl = B(p), sw = S(p);
      const tEnd = yB >= 0 ? Math.asin(Math.min(0.999, yB) ** (1 / 0.86)) : 0;
      const tt = yB >= 0 ? Math.min(tEnd, open) : 0;
      if (pole) HA.copy(HC); else HA.set(Math.cos(open) * Math.sin(p), Math.sin(open), Math.cos(open) * Math.cos(p));
      HB.set(Math.cos(tt) * Math.sin(p), Math.sin(tt), Math.cos(tt) * Math.cos(p));
      const om = Math.acos(clamp(HA.dot(HB), -1, 1));
      // 가로줄은 가닥의 길이를 따라 고르게 둔다(머리를 감싼 부분 fu, 귀 아래로 늘어진 부분 1 - fu). 이웃 가닥과 줄이 어긋나지 않는다.
      // 모자 밑 머리(top을 준 경우)는 가닥 길이와 상관없이 같은 높이에 줄을 둔다. 모자 테와 만나는 선이 반듯해진다.
      const fu = yB >= 0 ? 1 : top ?? om / (om - yB);
      // 가로줄 사이는 곧은 면이라 가운데가 머리 쪽으로 꺼진다. 줄 간격이 넓은 가닥은 골을 얕게 파서 살이 비치지 않게 한다.
      const floor = Math.max(1.05, 1.024 / Math.cos(om / (rows * fu) / 2));
      let x = 0, y = 0, z = 0, ph = p;
      for (let j = 0; j <= rows; j++) {
        const u = j / rows, atPole = pole && j === 0, onHead = u <= fu;
        if (onHead) {
          const t = u / fu;
          if (om < 1e-4) HD.copy(HB);
          else HD.copy(HA).multiplyScalar(Math.sin((1 - t) * om) / Math.sin(om)).addScaledVector(HB, Math.sin(t * om) / Math.sin(om));
          // 가마 둘레에서는 가닥이 돌아 나온다(가마에서 잰 거리가 같으면 같은 만큼 돌려, 이웃 가닥끼리 엇갈리지 않게)
          if (pole && whorl && j > 0 && t * om < 1.15) HD.applyAxisAngle(HC, whorl * (1 - (t * om) / 1.15) ** 2);
          if (sw) HD.applyAxisAngle(AXIS_Y, sw * u ** sweepPow);
        }
        // 모자 테가 걸치는 높이(calm)보다 위는 골을 파지 않는다. 골이 있으면 테와 만나는 선이 톱니처럼 보인다.
        // 가마 바로 둘레는 가닥이 화면의 한 점보다 가늘어진다. 골을 얕고 옅게 해야 멀리서 점무늬로 깨지지 않는다.
        const near = pole && onHead ? sm(0.2, 0.9, (u / fu) * om) : 1;
        const fade = (calm === null || !onHead ? 1 : sm(calm, calm - 0.2, HD.y)) * near;
        const dip = (kind === 1 ? groove * (q.deep ? 1.5 : 1) : kind === 2 ? groove * 1.4 * sm(0.8, 0.4, u) : 0) * fade;
        // 뒤통수는 조금 더 두툼하다. 모자 밑 머리는 테 위쪽에서 두툼해지지 않아야 모자를 뚫고 나오지 않는다.
        const full = T(p, u) + 0.03 * sm(1.8, 2.3, Math.abs(p)) * (calm === null || !onHead ? 1 : sm(calm, calm - 0.2, HD.y));
        const g = atPole ? gPole : Math.max(Math.min(full, floor), full - dip);
        if (onHead) {
          ph = Math.atan2(HD.x, HD.z);
          // 볼과 턱이 기본 얼굴보다 더 부푼 사람은 머리카락도 그만큼 따라 부푼다(살이 머리카락을 뚫고 나오지 않게)
          const fr = sm(-0.4, 0.35, HD.z), jj = jawK ? jawK * sm(-0.2, -0.8, HD.y) * (0.45 + 0.55 * fr) : 0;
          const ex = Math.max(0, cheekK - 0.085) * bump(HD.y) * fr + jj;
          x = rx * (g + ex) * HD.x;
          y = ry * (1 + (g - 1) * 0.8) * Math.sign(HD.y) * Math.abs(HD.y) ** 0.86;
          z = rz * (g + jj * 0.4) * HD.z - back * rz * u;
        } else {
          const s = (u - fu) / (1 - fu);
          const r = 1 + bl * Math.sin(Math.PI * Math.min(1, s * 1.06)) ** 0.7;
          ph = p + sw * u ** sweepPow;
          x = rx * g * r * Math.sin(ph);
          y = ry * (1 + (g - 1) * 0.8) * yB * s;
          z = rz * g * r * Math.cos(ph) - back * rz * u;
        }
        pos.push(x, y + cy, z);
        const k = atPole ? 0.6 : kind === 1 ? lerp(tone[q.k], 0.56, fade) : kind === 2 ? lerp(tone[q.k], 0.56, sm(0.8, 0.35, u) * near) : tone[q.k];
        c.copy(base).multiplyScalar((0.9 + 0.16 * (1 - u)) * k);
        col.push(c.r, c.g, c.b);
      }
      // 끝을 안으로 말아 넣는다(앞머리는 이마에 붙이고, 길게 내려온 머리는 목 쪽으로)
      if (yB >= 0) {
        const th = Math.min(Math.PI / 2, tEnd + 0.16);
        pos.push(rx * 0.985 * Math.cos(th) * Math.sin(ph), ry * 0.985 * Math.sin(th) ** 0.86 + cy, rz * 0.985 * Math.cos(th) * Math.cos(ph));
      } else pos.push(x * 0.7, y + cy + ry * 0.07, (z + back * rz) * 0.7 - back * rz);
      c.copy(base).multiplyScalar(kind === 1 ? 0.5 : 0.74 * Math.min(1, tone[q.k]));
      col.push(c.r, c.g, c.b);
    }
    const idx = [];
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      for (let j = 0; j < per - 1; j++) {
        const a = i * per + j, b = i2 * per + j;
        if (j > 0 || !pole) idx.push(a, a + 1, b);
        idx.push(b, a + 1, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const nor = g.attributes.normal;
    if (pole) for (let i = 0; i < n; i++) nor.setXYZ(i * per, HC.x, HC.y, HC.z);
    return g;
  };
  // 묶은 머리 한 다발: 등뼈(path, 머리 가운데 기준)를 따라 굵기([가로, 앞뒤])가 바뀐다. 둘레에 골이 파이고 가닥마다 밝기가 다르다. 끝은 뭉툭하게 모인다.
  const tress = (color, path, radii, { ridges = 5, twist = 0.6, depth = 0.2, side = [1, 0, 0] } = {}) => {
    // 가닥 하나에 세로줄 셋: 골 하나와 등성이 양 어깨. 등성이가 넓고 골이 좁아야 굵은 가닥으로 읽힌다.
    const n = ridges * 3, m = path.length;
    const base = new THREE.Color(color), c = new THREE.Color();
    const LV = toneLevels(base);
    const pts = path.map(([x, y, z]) => new THREE.Vector3(x, y + cy, z));
    const pos = [], col = [], idx = [];
    for (let j = 0; j < m; j++) {
      HA.subVectors(pts[Math.min(m - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize();
      HB.set(...side).addScaledVector(HA, -HA.dot(HX.set(...side))).normalize();
      HD.crossVectors(HA, HB);
      for (let i = 0; i < n; i++) {
        const lock = Math.floor(i / 3), part = i % 3;
        const a = ((lock + [0, 0.24, 0.76][part]) / ridges) * TAU + (twist * j) / (m - 1), r = part ? 1 : 1 - depth;
        const px = Math.cos(a) * radii[j][0] * r, pz = Math.sin(a) * radii[j][1] * r;
        pos.push(pts[j].x + HB.x * px + HD.x * pz, pts[j].y + HB.y * px + HD.y * pz, pts[j].z + HB.z * px + HD.z * pz);
        c.copy(base).multiplyScalar((part ? LV[lock % 3] : 0.56) * (1 - 0.12 * (j / (m - 1))));
        col.push(c.r, c.g, c.b);
        if (j) {
          const p0 = (j - 1) * n + i, p1 = (j - 1) * n + ((i + 1) % n), q0 = j * n + i, q1 = j * n + ((i + 1) % n);
          idx.push(p0, q0, p1, p1, q0, q1);
        }
      }
    }
    // 끝: 마지막 고리에서 한 점으로 모은다(낮게 모아 붓끝처럼 뭉툭하게)
    const end = pts[m - 1].clone().addScaledVector(HA, Math.max(radii[m - 1][0], radii[m - 1][1]) * 0.5);
    pos.push(end.x, end.y, end.z);
    c.copy(base).multiplyScalar(0.7);
    col.push(c.r, c.g, c.b);
    for (let i = 0; i < n; i++) idx.push((m - 1) * n + i, m * n, (m - 1) * n + ((i + 1) % n));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // 도는 방향을 바로잡는다(바깥을 보게)
    const nor = g.attributes.normal;
    V.fromBufferAttribute(nor, n + 1);
    P.set(pos[(n + 1) * 3] - pts[1].x, pos[(n + 1) * 3 + 1] - pts[1].y, pos[(n + 1) * 3 + 2] - pts[1].z);
    if (V.dot(P) < 0) {
      for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      g.setIndex(idx);
      g.computeVertexNormals();
    }
    return g;
  };
  // 머리 가운데를 기준으로 덩어리 하나
  const blob = (x, y, z, [sx, sy, sz], { rx: ax = 0, ry: ay = 0, rz: az = 0, w = 8, h = 5 } = {}) => at(orb(1, w, h), x, y + cy, z, { s: [sx, sy, sz], rx: ax, ry: ay, rz: az });
  const tuft = (yaw, pitch, size, opts = {}) => put(orb(1, opts.w ?? 6, opts.h ?? 4), yaw, pitch, { ...opts, s: size });
  // 뻗친 머리 한 가닥: 겉면(yaw, pitch)에서 솟아 끝이 뾰족하게 모인다. len: 길이, r: 뿌리 굵기, bend: 끝이 휘어 가는 쪽([x, y, z], 길이의 배수)
  const spike = (color, yaw, pitch, len, r, bend = [0, 0, 0], { ridges = 3, thin = 0.62 } = {}) => {
    const c = Math.cos(pitch), p0 = new THREE.Vector3(), n = new THREE.Vector3();
    surf(c * Math.sin(yaw), Math.sin(pitch), c * Math.cos(yaw), p0);
    normalAt(p0, n);
    const pt = (t, b) => [p0.x + (n.x * t + bend[0] * b) * len, p0.y + (n.y * t + bend[1] * b) * len, p0.z + (n.z * t + bend[2] * b) * len];
    const side = Math.hypot(n.x, n.z) < 0.2 ? [1, 0, 0] : [n.z, 0, -n.x];
    return tress(color, [pt(-0.3, 0), pt(0.25, 0.08), pt(0.65, 0.45), pt(1, 1)], [[r, r * thin], [r * 0.92, r * 0.92 * thin], [r * 0.6, r * 0.6 * thin], [r * 0.22, r * 0.22 * thin]], { ridges, twist: 0.15, depth: 0.14, side });
  };
  // k는 머리 너비의 눈금이다. 머리가 예전보다 납작하고 얕아져서, 머리 가운데에서 잰 높이와 앞뒤 자리는 ky·kz로 따로 잰다(모자와 묶은 머리가 뜨지 않게).
  return { rx, ry, rz, cy, surf, normalAt, normalOf, smooth, put, spot, wrap, cap, hair, tress, blob, tuft, spike, k: F.k, ky: ry / 0.356, kz: rz / 0.32 };
}

// 얼굴이 놓이는 자리(목표 그림에서 잰 값). 눈은 얼굴 가운데보다 아래, 입은 턱 가까이.
const FACE = { eyeYaw: 0.47, eyePitch: -0.27, browPitch: 0.02, nosePitch: -0.46, mouthPitch: -0.64, cheekYaw: 0.84, cheekPitch: -0.55, earYaw: 1.5, earPitch: -0.36 };

// face: 사람마다 다른 눈·코·입·귀(SPEC의 face). 값이 없으면 모두 같은 기본 얼굴이다.
//  eye: 눈 크기 배수, eyeTall: 눈의 세로 배수(1보다 작으면 동그란 눈), eyeGap: 두 눈 사이(각도를 더함), eyeY: 눈 높이(각도를 더함), dot: 까만 점 눈
//  nose: 코 크기 배수, rosy: 코가 붉은 정도(0~1), mouth: 입 너비 배수, mouthY: 입 높이, brow: 눈썹 굵기 배수, browLen: 눈썹 길이 배수, browUp: 눈썹 높이
//  ear: 귀 크기 배수, blush: 볼터치 크기 배수
function skull(F, H, skin, face = {}) {
  const k = H.k;
  const list = [];
  list.push(flat(H.smooth(H.wrap(new THREE.SphereGeometry(1, 22, 13, 0, TAU, 0.3, Math.PI - 0.3), 1)), skin));
  // 볼: 가운데는 분홍, 가장자리는 살색이라 스며들듯 보인다
  const blushColor = new THREE.Color(mix(skin, '#F0827C', 0.7));
  const skinColor = new THREE.Color(skin);
  const c = new THREE.Color();
  for (const side of [1, -1]) {
    const Rc = 0.18 * k * (face.blush ?? 1), ang = 0.6;
    const capGeo = new THREE.SphereGeometry(Rc, 8, 3, 0, TAU, 0, ang);
    capGeo.rotateX(Math.PI / 2);
    capGeo.translate(0, 0, -Rc);
    capGeo.scale(1.15, 0.9, 1);
    H.put(capGeo, side * FACE.cheekYaw, FACE.cheekPitch, { lift: 0.0095 * k });
    const pos = capGeo.attributes.position, nor = capGeo.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      c.copy(blushColor).lerp(skinColor, [0, 0.16, 0.6, 1][Math.floor(i / 9)]);
      col.set([c.r, c.g, c.b], i * 3);
    }
    H.smooth(capGeo);
    capGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(capGeo);
    // 귀: 얼굴 그림처럼 앞에서도 보이는 동그란 귀. 머리에 반쯤 묻어 혹처럼 솟지 않고, 구멍처럼 보이는 안쪽 조각은 두지 않는다.
    const es = face.ear ?? 1;
    list.push(flat(H.put(orb(1, 8, 5), side * FACE.earYaw, FACE.earPitch, { s: [0.03 * k * es, 0.056 * k * es, 0.04 * k * es], spin: -side * 0.3, lift: -0.008 * k }), mix(skin, '#EE9C88', 0.1)));
  }
  // 코: 낮고 둥근 혹. 사람마다 크기와 붉은 정도가 다르다(어르신과 삼촌은 크고 붉다).
  const ns = face.nose ?? 1;
  list.push(flat(H.put(orb(1, 8, 5), 0, FACE.nosePitch + (face.noseY ?? 0), { s: [0.027 * k * ns, 0.021 * k * ns, 0.015 * k * ns], lift: -0.002 * k }), mix(skin, '#EE9C88', face.rosy ?? 0.3)));
  return list;
}

// 표정마다 눈·눈썹·입을 한 벌씩 만든다.
function makeFaces(F, H, { brow = INK, lash = false, eye = 1, face = {} }) {
  const k = H.k;
  const ex = 0.058 * k * eye, ey = 0.067 * k * eye * (face.eyeTall ?? 1);
  const eyeYaw = FACE.eyeYaw + (face.eyeGap ?? 0), eyePitch = FACE.eyePitch + (face.eyeY ?? 0);
  const MOUTH = '#9A4638';
  // 겉면에서 띄우는 높이: 눈·눈썹·입은 5mm, 그 위에 겹치는 속눈썹·반짝임·혀는 조금 더. 예전에는 덩어리라 1.4~2.6cm 솟았다.
  const LIFT = 0.005 * k, OVER = 0.0065 * k, TOP = 0.008 * k;
  const eyes = (list, { squash = 1, drop = 0, shine = 1, closed = false, glad = false }) => {
    for (const side of [1, -1]) {
      const on = H.spot(side * eyeYaw, eyePitch + drop);
      if (closed || glad) {
        // 감은 눈: 아래로 휜 선 하나. 웃는 눈(glad)은 얼굴 그림처럼 위로 둥근 선(∩)이다.
        const r = Math.max(ex, 0.04 * k) * (glad ? 1.05 : 0.9), pts = [], mid = glad ? Math.PI / 2 : -Math.PI / 2;
        for (let i = 0; i <= 6; i++) {
          const a = mid + (i / 6 - 0.5) * (glad ? 2.0 : 2.3);
          pts.push([Math.cos(a) * r, Math.sin(a) * r + (glad ? -r * 0.55 : r * 0.39), 0.021 * k * (i % 6 ? 1 : 0.6)]);
        }
        list.push(patch(on, LIFT).line(pts, INK).done());
        continue;
      }
      const ry = ey * squash;
      if (face.dot) {
        // 점 눈: 까만 점 하나와 작은 반짝임
        list.push(patch(on, LIFT).oval(0, 0, ex, ry, '#221511', 12).done());
        list.push(patch(on, TOP).oval(-ex * 0.28, ry * 0.32, ex * 0.26 * shine, ey * 0.24 * shine, '#FFFFFF', 6).done());
        continue;
      }
      // 눈동자: 갈색 눈동자 안에 짙은 동공이 있는 납작한 타원(얼굴 그림과 같게). 반짝임은 위쪽에 하나만 둔다.
      list.push(patch(on, LIFT).oval(0, 0, ex, ry, (u, v) => mix('#7A4E30', '#4A2C1A', clamp((v / ry + 1) / 2)), 16).done());
      list.push(patch(on, OVER).oval(0, -ry * 0.02, ex * 0.66, ry * 0.68, '#1F110A', 12).done());
      list.push(patch(on, TOP).oval(-ex * 0.3, ry * 0.36, ex * 0.32 * shine, ey * 0.29 * shine, '#FFFFFF', 8).done());
      // 속눈썹: 눈꼬리에서 바깥 위로 가늘어지는 선
      if (lash) list.push(patch(on, OVER).line([[side * ex * 0.62, ry * 0.62, 0.022 * k], [side * ex * 1.0, ry * 0.78, 0.017 * k], [side * ex * 1.3, ry * 0.98, 0.007 * k]], INK).done());
    }
  };
  const brows = (list, { up = 0, slant = -0.1, len = 1 }) => {
    for (const side of [1, -1]) {
      // 가운데가 조금 솟고 양 끝이 가늘어지는 띠
      const L = 0.046 * k * len * (face.browLen ?? 1), w = 0.025 * k * (face.brow ?? 1);
      const on = H.spot(side * (eyeYaw + 0.02), FACE.browPitch + up + (face.browUp ?? 0) + (face.eyeY ?? 0) * 0.6, side * (slant + (face.browSlant ?? 0)));
      list.push(patch(on, LIFT).line([[-L, -0.003 * k, w * 0.55], [-L * 0.5, 0.002 * k, w * 0.95], [0, 0.004 * k, w], [L * 0.5, 0.002 * k, w * 0.95], [L, -0.003 * k, w * 0.55]], brow).done());
    }
  };
  const lips = H.spot(0, FACE.mouthPitch + (face.mouthY ?? 0));
  const mw = face.mouth ?? 1;
  const smile = (list, { r = 0.088, arc = 1.7, flip = false, y = 0 }) => {
    const mid = flip ? Math.PI / 2 : -Math.PI / 2, oy = (flip ? -1 : 1) * r * k * 0.86 + y * k, n = 8, pts = [];
    for (let i = 0; i <= n; i++) {
      const a = mid + (i / n - 0.5) * arc;
      pts.push([Math.cos(a) * r * k * mw, Math.sin(a) * r * k + oy, 0.02 * k * (i % n ? 1 : 0.7)]);
    }
    list.push(patch(lips, LIFT).line(pts, MOUTH).done());
  };
  const faces = {};
  {
    const l = []; eyes(l, {}); brows(l, {}); smile(l, {}); faces.calm = merge(l);
  }
  {
    const l = []; eyes(l, { closed: true }); brows(l, { up: -0.02 }); smile(l, {}); faces.blink = merge(l);
  }
  {
    // 활짝 웃음: 입을 크게 벌리고 눈썹이 올라간다. 입 안은 윗변이 곧은 반달, 그 위에 혀.
    const l = []; eyes(l, { glad: true }); brows(l, { up: 0.07, slant: -0.2 });
    const top = 0.036 * k, wide = 0.08 * k * mw, deep = 0.075 * k, rim = [[wide * 0.5, top + 0.004 * k], [-wide * 0.5, top + 0.004 * k]];
    for (let i = 0; i <= 10; i++) rim.push([-Math.cos((i / 10) * Math.PI) * wide, top - Math.sin((i / 10) * Math.PI) * deep]);
    l.push(patch(lips, LIFT).fan([0, top - deep * 0.4], rim, '#7A2A26').done());
    l.push(patch(lips, TOP).oval(0, top - deep + 0.027 * k, 0.043 * k * mw, 0.025 * k, '#F0908C', 10).done());
    faces.happy = merge(l);
  }
  {
    // 시무룩: 눈썹 안쪽이 올라가고 입꼬리가 내려간다
    const l = []; eyes(l, { squash: 0.9, drop: -0.03, shine: 0.85 }); brows(l, { up: 0.03, slant: -0.48 }); smile(l, { r: 0.066, arc: 1.5, flip: true, y: 0.02 });
    faces.sad = merge(l);
  }
  {
    // 말하는 입(보통 얼굴과 번갈아 보인다)
    const l = []; eyes(l, {}); brows(l, { up: 0.02 });
    l.push(patch(lips, LIFT).oval(0, 0.02 * k, 0.036 * k, 0.046 * k, '#7A2A26', 10).done());
    faces.talk = merge(l);
  }
  return faces;
}

// ── 머리카락과 모자 ───────────────────────────────────────────────────
const hairPaint = (geo, color) => paint(geo, color, { shade: 0.2, jitter: 0.022 });
// 같은 머리색의 밝기 세 단계(어둡게, 그대로, 밝게). 뭉치나 타래마다 하나씩 골라 쓴다.
const tones = (color) => toneLevels(new THREE.Color(color)).map((k) => `#${new THREE.Color(color).multiplyScalar(k).getHexString()}`);
// 옆과 뒤의 머리 끝(귀 위는 비워 귀가 보이게). nape: 목덜미까지 내려오는 높이
// 구레나룻(lock)은 뾰족한 가시가 아니라 끝이 뭉툭한 짧은 자락이다(SIDE 두 자리에 세로줄을 둔다).
const SIDE = [1.08, 1.2];
const sideEdge = (a, { top = 0.3, lock = -0.08, nape = -0.46 } = {}) => pw(a, [[0.97, top], [SIDE[0], lock + 0.015], [SIDE[1], lock], [1.33, 0.04], [1.74, 0.04], [2.1, nape], [3.2, nape - 0.05]]);
const HEAD = {
  // 단발: 뒤와 옆을 두툼하게 덮고 끝이 안으로 말린다. 귀는 머리카락 앞으로 나온다.
  bob(x, { color = x.hair, pin = null, long = 1 } = {}) {
    const { H } = x, k = H.k, part = -0.42;
    // 모자를 쓰면 테가 걸치는 높이까지만 머리카락을 둔다
    const hat = (x.spec.head ?? []).some(([name]) => ['newsboy', 'brim', 'hardhat', 'peaked', 'beanie'].includes(name));
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.19 + 0.14 * wave(Math.abs(p - part) + 0.05, 0.47, 0.66);
        // 귀 뒤 머리의 앞 아래 모서리는 비스듬히 깎아 칼날처럼 뾰족하지 않게 한다(1.8에서 2.0 사이)
        const s = pw(a, [[0.95, 0.2], [1.12, -0.44], [1.26, -0.4], [1.42, -0.1], [1.62, -0.1], [1.8, -0.8 * long], [2.0, -1.0 * long], [3.2, -1.06 * long]]);
        return a < 0.8 ? f : a < 1.0 ? lerp(f, s, (a - 0.8) / 0.2) : s;
      },
      thick: (p, u) => 1.09 + 0.1 * sm(0.75, 1.5, Math.abs(p)) * Math.min(1, u * 1.6),
      bell: (p) => (Math.abs(p) > 1.7 ? 0.15 : 0.04),
      // 앞머리는 가르마에서 양옆으로, 귀 뒤의 긴 머리는 끝이 볼 쪽으로 말린다. 귀 둘레에서는 두 방향이 겹치지 않게 서서히 바뀐다.
      sweep: (p) => {
        const a = Math.abs(p);
        return a > 1.55 ? -Math.sign(p) * 0.42 * sm(1.6, 1.85, a) * (1 - sm(1.7, 2.7, a)) : (p > part ? 0.16 : -0.16) * (1 - sm(1.0, 1.4, a));
      },
      sweepPow: 5, back: 0.05, rows: 7,
      lock: 0.38, notch: 0.03, ragged: 0.02, crown: 0.42, lean: 0.1, whorl: 0.9, part, sides: [1.42, 1.62], keep: [1.0, 1.12, 1.26, 1.8, 2.0],
      ...(hat ? { calm: 0.38, top: 0.667 } : {}),
    }));
    if (pin) {
      const ring = torus(0.036 * k, 0.012 * k, 6, 4);
      ring.scale(1.9, 1, 1);
      x.head.push(soft(H.put(ring, -0.84, 0.5, { roll: 0.6, lift: 0.042 * k }), pin));
    }
  },
  // 모자 아래로 보이는 짧은 머리: 뾰족한 앞머리, 구레나룻, 뒤통수
  under(x, { color = x.hair, bangs = true } = {}) {
    const { H } = x;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = bangs ? 0.24 + 0.12 * wave(p + 2.07, 0.46, 0.5) : 0.52;
        const s = sideEdge(a, { top: bangs ? 0.3 : 0.5 }) - 0.07 * (1 - wave(p, 0.44, 0.5)) * sm(1.9, 2.2, a);
        return a < 0.8 ? f : a < 1.0 ? lerp(f, s, (a - 0.8) / 0.2) : s;
      },
      thick: 1.075, rows: 3, top: 0.667, open: 1.0, lock: 0.42, notch: 0.02, ragged: 0.015, keep: SIDE, calm: 0.38,
    }));
  },
  // 짧은 머리(모자 없음): 이마가 보이고 앞머리를 한쪽으로 넘겼다
  short(x, { color = x.hair, part = -0.5, quiff = 1, tufts = false } = {}) {
    const { H } = x, k = H.k;
    // 모자를 쓰면 테가 걸치는 높이까지는 매끈하게 둔다
    const hat = (x.spec.head ?? []).some(([name]) => ['newsboy', 'brim', 'hardhat', 'peaked'].includes(name));
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.52 + 0.07 * wave(Math.abs(p - part), 0.5, 0.64);
        const s = sideEdge(a, { top: 0.5, lock: -0.06 });
        return a < 0.75 ? f : a < 0.95 ? lerp(f, s, (a - 0.75) / 0.2) : s;
      },
      thick: (p, u) => (hat ? 1.075 : 1.085) + 0.05 * Math.sin(Math.PI * u) * sm(1.3, 0.2, Math.abs(p)),
      sweep: (p) => (p > part ? 0.1 : -0.1),
      lock: 0.4, notch: 0.018, ragged: 0.012, crown: 0.5, lean: -Math.sign(part) * 0.12, whorl: 1.0, part, keep: SIDE,
      ...(hat ? { calm: 0.38, top: 0.667 } : {}),
    }));
    if (quiff) x.head.push(hairPaint(H.blob(-part * 0.2 * k, 0.3 * H.ky, 0.17 * H.kz, [0.23 * k, 0.1 * k * quiff, 0.15 * k], { rx: -0.35, rz: part * 0.3 }), color));
    // 이마 위로 살짝 솟은 짧은 뭉치 둘(얼굴 그림의 삼촌)
    if (tufts) [[-0.1, 0.98, 0.065, 0.105, [0.7, 0.2, 0.3]], [0.45, 1.05, 0.055, 0.095, [0.7, 0.2, 0.0]]].forEach(([yaw, pitch, len, r, bend], i) => x.head.push(H.spike(tones(color)[i + 1], yaw, pitch, len * k, r * k, bend, { thin: 0.7 })));
  },
  // 헝클어진 머리: 끝이 들쭉날쭉하고 삐죽삐죽 뻗친다
  messy(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.25 + 0.17 * wave(p + 0.7, 0.4, 0.6, 3);
        const s = sideEdge(a, { top: 0.3, lock: -0.1, nape: -0.4 }) + 0.08 * wave(p, 0.52, 0.5, 3) * sm(1.9, 2.2, a);
        return a < 0.8 ? f : a < 1.0 ? lerp(f, s, (a - 0.8) / 0.2) : s;
      },
      thick: (p, u) => 1.1 + 0.06 * wave(p * 1.3 + u * 1.7, 0.7, 0.5, 1) * Math.sin(Math.PI * Math.min(1, u * 1.3)),
      sweep: (p) => 0.14 * Math.sin(p * 5),
      lock: 0.36, groove: 0.04, notch: 0.045, ragged: 0.05, crown: 0.4, lean: 0.15, whorl: 1.3, keep: SIDE,
    }));
    // 뻗친 뭉치: 뭉치마다 밝기가 다르다. 공처럼 솟지 않게 머리에 반쯤 묻힌 낮은 뭉치로 둔다.
    [[-0.7, 1.0, 0.5], [0.6, 1.1, -0.4], [2.0, 0.9, 0.3], [-2.1, 0.85, -0.4], [0.0, 0.62, 0.3], [1.3, 0.55, -0.5], [-1.3, 0.5, 0.5]].forEach(([yaw, pitch, roll], i) => {
      x.head.push(hairPaint(H.tuft(yaw, pitch, [0.115 * k, 0.125 * k, 0.062 * k], { roll, tip: -0.2, lift: 0.016 * k }), tones(color)[i % 3]));
    });
  },
  // 삐죽삐죽한 짧은 머리(얼굴 그림의 남자아이): 뾰족한 앞머리 가닥이 이마로 내려오고 정수리에 잔머리가 솟는다
  tousled(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.13 + 0.2 * wave(p + 0.14, 0.31, 0.56, 1.7) + 0.06 * sm(0.35, 0.8, a);
        const s = sideEdge(a, { top: 0.28, lock: -0.14, nape: -0.42 }) + 0.06 * wave(p, 0.4, 0.5, 2) * sm(1.9, 2.2, a);
        return a < 0.82 ? f : a < 1.0 ? lerp(f, s, (a - 0.82) / 0.18) : s;
      },
      thick: (p, u) => 1.1 + 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.3)),
      sweep: (p) => 0.12 * Math.sin(p * 4.2 + 0.5),
      lock: 0.31, groove: 0.036, notch: 0.035, ragged: 0.03, crown: 0.36, lean: 0.12, whorl: 1.1, keep: SIDE,
    }));
    const T = tones(color);
    [[0.25, 1.22, 0.07, 0.055, [0.6, 0.2, 0.3]], [-0.5, 1.3, 0.06, 0.05, [-0.6, 0.1, 0.2]], [1.2, 1.12, 0.06, 0.05, [0.5, 0.1, -0.3]]].forEach(([yaw, pitch, len, r, bend], i) => x.head.push(H.spike(T[i % 3], yaw, pitch, len * k, r * k, bend, { thin: 0.75 })));
  },
  // 뻗친 머리(얼굴 그림의 형): 굵은 가닥이 위와 옆으로 뻗고, 앞머리는 한쪽으로 쓸려 눈썹까지 내려온다
  spiky(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.11 + 0.24 * wave(p + 0.5, 0.42, 0.36, 1.6) + 0.05 * sm(0.4, 0.8, a);
        const s = sideEdge(a, { top: 0.3, lock: -0.2, nape: -0.46 }) + 0.08 * wave(p, 0.5, 0.5, 2) * sm(1.9, 2.2, a);
        return a < 0.8 ? f : a < 1.0 ? lerp(f, s, (a - 0.8) / 0.2) : s;
      },
      thick: (p, u) => 1.1 + 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.3)),
      sweep: (p) => 0.16 * Math.sin(p * 3.4 + 0.8),
      lock: 0.36, groove: 0.04, notch: 0.045, ragged: 0.05, crown: 0.4, lean: 0.15, whorl: 1.3, keep: SIDE,
    }));
    const T = tones(color);
    // 가시처럼 길고 가늘면 성게처럼 보인다. 짧고 굵은 뭉치가 위로 휘어 솟게 한다.
    // 수가 많고 사방으로 뻗으면 왕관이나 성게처럼 보인다. 위쪽에만 몇 개, 머리 결을 따라 눕혀서 끝만 솟게 한다.
    [[0.6, 0.9, 0.08, 0.125, [0.8, 0.9, 0.1]], [-0.55, 0.95, 0.08, 0.125, [-0.8, 0.9, 0.1]], [0.05, 1.3, 0.075, 0.12, [0.5, 0.6, -0.6]], [1.5, 0.8, 0.075, 0.12, [0.6, 0.9, -0.3]], [-1.55, 0.78, 0.075, 0.12, [-0.6, 0.9, -0.3]],
      [2.6, 0.85, 0.07, 0.115, [0.3, 0.7, -0.7]], [-2.55, 0.9, 0.07, 0.115, [-0.3, 0.7, -0.7]],
    ].forEach(([yaw, pitch, len, r, bend], i) => x.head.push(H.spike(T[i % 3], yaw, pitch, len * k, r * k, bend, { thin: 0.58 })));
  },
  // 가운데 가르마로 빗어 넘겨 목덜미에서 낮게 묶은 머리(얼굴 그림의 할머니). 이마가 훤히 보이고 귀는 가리지 않는다.
  lowbun(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        return pw(a, [[0, 0.62], [0.35, 0.5], [0.8, 0.22], [1.08, -0.06], [1.3, -0.1], [1.72, -0.1], [2.05, -0.5], [3.2, -0.56]]) + 0.035 * wave(a, 0.38, 0.5, 3) * sm(0.2, 0.6, a) * (1 - sm(1.0, 1.2, a));
      },
      thick: (p, u) => 1.09 + 0.04 * Math.sin(Math.PI * Math.min(1, u * 1.2)) + 0.03 * sm(1.0, 1.6, Math.abs(p)),
      sweep: (p) => Math.sign(p) * 0.2 * sm(0, 0.9, Math.abs(p)) * (1 - sm(1.6, 2.4, Math.abs(p))),
      rows: 6, lock: 0.34, groove: 0.03, notch: 0.02, ragged: 0.012, crown: 0.25, whorl: 0, part: [0, Math.PI], keep: [0.35, 0.8, 1.08, 1.3, 1.72, 2.05],
    }));
    // 목덜미의 낮은 쪽: 타래를 돌돌 감은 골이 비스듬히 돈다
    x.head.push(dim(hairPaint(at(grooved(9, 5, (i, j) => (i + j) % 3 === 0, 0.1), 0.02 * k, -0.48 * H.ry + H.cy, -0.94 * H.rz, { s: [0.155 * k, 0.125 * k, 0.115 * k], rx: -Math.PI / 2 - 0.2 }), color), 0.62));
  },
  // 바가지 머리: 눈썹 위에서 반듯하게 잘린 두툼한 머리
  bowl(x, { color = x.hair } = {}) {
    const { H } = x;
    x.head.push(H.hair(color, { edge: (p) => pw(Math.abs(p), [[0, 0.19], [1.0, 0.17], [1.3, 0.02], [1.8, -0.02], [2.2, -0.27], [3.2, -0.3]]), thick: (p, u) => 1.1 + 0.05 * u, rows: 5, lock: 0.37, notch: 0.014, ragged: 0.006, crown: 0.32, whorl: 1.1 }));
  },
  // 쪽머리: 뒤로 넘긴 머리에 동그란 쪽과 비녀
  bun(x, { color = x.hair, stick = C.brownDeep } = {}) {
    const { H } = x, k = H.k;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.6 - 0.07 * Math.cos(p * 3.2);
        const s = sideEdge(a, { top: 0.55, lock: 0.02, nape: -0.44 });
        return a < 0.75 ? f : a < 0.95 ? lerp(f, s, (a - 0.75) / 0.2) : s;
      },
      thick: 1.08, lock: 0.4, notch: 0.015, ragged: 0.01, crown: 1.08, whorl: 0,
    }));
    // 쪽: 타래를 돌돌 감은 골이 비스듬히 돈다
    x.head.push(dim(hairPaint(at(grooved(9, 5, (i, j) => (i + j) % 3 === 0, 0.1), 0, 0.2 * H.ky + H.cy, -0.35 * H.kz, { s: [0.15 * k, 0.13 * k, 0.14 * k], rx: -Math.PI / 2 + 0.3 }), color), 0.62));
    const pin = new THREE.CylinderGeometry(0.014 * k, 0.014 * k, 0.36 * k, 5);
    x.head.push(soft(at(pin, 0, 0.22 * H.ky + H.cy, -0.37 * H.kz, { rz: Math.PI / 2 - 0.15 }), stick));
  },
  // 앞머리가 있는 묶은 머리(포니테일·양 갈래의 바탕)
  tied(x, { color = x.hair, center = false, rows = 4, lock = -0.16 } = {}) {
    const { H } = x;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.21 + 0.13 * wave(center ? a + 0.1 : p + 1.9, 0.45, center ? 0.64 : 0.66);
        const s = sideEdge(a, { top: 0.25, lock, nape: -0.42 });
        return a < 0.8 ? f : a < 1.0 ? lerp(f, s, (a - 0.8) / 0.2) : s;
      },
      // 귀 앞으로 길게 내려온 옆머리는 볼에 묻히지 않게 조금 두툼하게 한다
      thick: lock < -0.3 ? (p, u) => 1.085 + 0.07 * sm(0.95, 1.1, Math.abs(p)) * (1 - sm(1.22, 1.36, Math.abs(p))) * sm(0.45, 0.85, u) : 1.085, rows,
      sweep: (p) => (center ? Math.sign(p) * 0.1 : 0.1),
      lock: 0.4, notch: 0.02, ragged: 0.015, crown: center ? 0.3 : 1.08, whorl: center ? 0.4 : 0, part: center ? [0, Math.PI] : null, keep: SIDE,
    }));
  },
  ponytail(x, { color = x.hair, tie = C.red, len = 1, long = false } = {}) {
    const { H } = x, k = H.k, ry = H.ry, rz = H.rz, sc = (list) => list.map((p) => p.map((v) => v * k));
    if (long) {
      // 높이 묶어 어깨 아래까지 내려오는 굵은 물결 머리(얼굴 그림의 누나). 옆머리가 귀 앞으로 내려온다.
      HEAD.tied(x, { color, rows: 5, lock: -0.5 });
      x.head.push(soft(at(torus(0.07 * k, 0.03 * k, 8, 4), 0, 0.74 * ry + H.cy, -0.8 * rz, { rx: 0.8 }), tie));
      const path = [[0, 0.7 * ry, -0.76 * rz], [0.01 * k, 0.88 * ry, -1.12 * rz], [0.03 * k, 0.44 * ry, -1.46 * rz], [0.06 * k, -0.3 * ry, -1.5 * rz], [0.02 * k, -0.95 * ry, -1.4 * rz], [0.07 * k, -1.5 * ry, -1.24 * rz]];
      x.head.push(H.tress(color, path, sc([[0.06, 0.055], [0.12, 0.1], [0.14, 0.115], [0.135, 0.11], [0.115, 0.095], [0.075, 0.065]]), { ridges: 5, twist: 1.1 }));
      return;
    }
    const pt = (list) => list.map(([a, b, c]) => [a * k, b * H.ky * (b < 0 ? len : 1), c * H.kz]);
    HEAD.tied(x, { color, rows: 5 });
    x.head.push(soft(at(torus(0.06 * k, 0.026 * k, 6, 3), 0, 0.2 * H.ky + H.cy, -0.35 * H.kz, { rx: 0.9 }), tie));
    // 꽁지: 끈에서 솟았다가 아래로 늘어지는 다발 하나
    x.head.push(H.tress(color, pt([[0, 0.2, -0.36], [0, 0.21, -0.47], [0, 0.02, -0.535], [0, -0.22, -0.5], [0, -0.43, -0.44]]), sc([[0.055, 0.05], [0.108, 0.092], [0.118, 0.1], [0.104, 0.09], [0.074, 0.065]]), { ridges: 4, twist: 0.5 }));
  },
  // 모자 아래로 내려온 낮은 꽁지머리
  tail(x, { color = x.hair, tie = C.red, side = 0, len = 1 } = {}) {
    // side: 1이면 그 사람의 왼쪽 어깨, -1이면 오른쪽 어깨로 내려온다(앞에서도 목 옆으로 보인다)
    const { H } = x, k = H.k, sc = (list) => list.map((p) => p.map((v) => v * k)), fwd = Math.abs(side);
    x.head.push(soft(at(orb(0.05 * k, 5, 3), side * 0.12 * k, -0.2 * H.ky + H.cy, (-0.36 + fwd * 0.04) * H.kz), tie));
    x.head.push(H.tress(color, [[side * 0.12, -0.2, -0.36 + fwd * 0.04], [side * 0.23, -0.33 * len, -0.42 + fwd * 0.14], [side * 0.3, -0.5 * len, -0.4 + fwd * 0.22]].map(([a, b, c]) => [a * k, b * H.ky, c * H.kz]), sc([[0.05, 0.045], [0.09 + fwd * 0.012, 0.082 + fwd * 0.01], [0.066, 0.06]]), { ridges: 3, twist: 0.4 }));
  },
  twintails(x, { color = x.hair, tie = C.pink, high = false } = {}) {
    const { H } = x, k = H.k, sc = (list) => list.map((p) => p.map((v) => v * k));
    HEAD.tied(x, { color, center: true, lock: high ? -0.34 : -0.16 });
    if (high) {
      // 머리 위쪽 옆에서 솟아 옆으로 퍼지는 짧고 통통한 양 갈래(얼굴 그림의 여자아이). 방울 두 개로 묶는다.
      const p0 = new THREE.Vector3(), nn = new THREE.Vector3();
      for (const s of [1, -1]) {
        const yaw = s * 1.62, pitch = 0.5, c = Math.cos(pitch);
        H.surf(c * Math.sin(yaw), Math.sin(pitch), c * Math.cos(yaw), p0);
        H.normalAt(p0, nn);
        const o = nn.clone().setY(nn.y * 0.55).normalize();
        const pt = (d, up) => [p0.x + o.x * d * k, p0.y + (o.y * d + up) * k, p0.z + o.z * d * k];
        x.head.push(H.tress(color, [pt(-0.03, 0), pt(0.08, 0.025), pt(0.18, 0.02), pt(0.26, -0.03), pt(0.31, -0.1)], sc([[0.055, 0.055], [0.12, 0.11], [0.14, 0.125], [0.11, 0.1], [0.05, 0.045]]), { ridges: 5, twist: s * 0.6, side: [0, 0, 1] }));
        for (const d of [1, -1]) x.head.push(soft(at(orb(0.047 * k, 7, 5), p0.x + o.x * 0.05 * k, p0.y + (o.y * 0.05 + d * 0.04) * k + H.cy, p0.z + (o.z * 0.05 + 0.055 - d * 0.015) * k), tie));
      }
      return;
    }
    for (const s of [1, -1]) {
      x.head.push(soft(at(orb(0.05 * k, 6, 4), s * 0.37 * k, 0.0 * H.ky + H.cy, -0.12 * H.kz), tie));
      x.head.push(H.tress(color, [[s * 0.37, 0, -0.12], [s * 0.455, -0.07, -0.13], [s * 0.5, -0.25, -0.13], [s * 0.485, -0.42, -0.125]].map(([a, b, c]) => [a * k, b * H.ky, c * H.kz]), sc([[0.05, 0.05], [0.1, 0.095], [0.1, 0.094], [0.074, 0.07]]), { ridges: 4, twist: s * 0.5, side: [0, 0, 1] }));
    }
  },
  // 곱슬머리: 올록볼록한 머리에 동글동글한 뭉치를 얹는다
  curly(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    x.head.push(H.hair(color, {
      edge: (p) => {
        const a = Math.abs(p);
        return a < 0.9 ? 0.4 + 0.06 * Math.sin(p * 9) : sideEdge(a, { top: 0.4, lock: 0.0, nape: -0.4 });
      },
      thick: (p, u) => 1.13 + 0.06 * Math.sin(p * 7 + u * 5) * Math.sin(u * 9 + p * 2),
      lock: 0.45, groove: 0.035, notch: 0.03, ragged: 0.025, crown: 0.3, whorl: 0.6,
    }));
    // 동글동글한 뭉치: 돌돌 말린 골이 비스듬히 돌고, 뭉치마다 밝기가 다르다
    [[0, 1.2], [1.4, 0.9], [-1.4, 0.9], [2.7, 0.85], [-2.7, 0.85], [0.6, 0.7], [-0.6, 0.7], [3.14, 0.3]].forEach(([yaw, pitch], i) => {
      const curl = grooved(8, 5, (c, r) => (c + r * (i % 2 ? 1 : 7)) % 4 === 0, 0.1);
      x.head.push(dim(hairPaint(H.put(curl, yaw, pitch, { s: [0.135 * k, 0.135 * k, 0.085 * k], lift: 0.045 * k }), tones(color)[(i * 2) % 3]), 0.6));
    });
  },
  // 모자 아래로 삐져나온 동글동글한 곱슬 뭉치(앞머리 넷, 옆과 뒤)
  curls(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    [[-0.66, 0.42, 1], [-0.24, 0.49, 1.05], [0.2, 0.47, 1], [0.62, 0.42, 0.95], [1.62, 0.1, 1], [-1.62, 0.1, 1], [2.08, -0.1, 1.05], [-2.08, -0.1, 1.05], [2.6, -0.17, 1.05], [-2.6, -0.17, 1.05], [3.14, -0.18, 1.05], [1.8, -0.26, 0.9], [-1.8, -0.26, 0.9], [2.32, -0.4, 1], [-2.32, -0.4, 1], [2.88, -0.44, 1], [-2.88, -0.44, 1]].forEach(([yaw, pitch, size], i) => {
      const curl = grooved(8, 5, (c, r) => (c + r * (i % 2 ? 1 : 7)) % 4 === 0, 0.1);
      const s = 0.108 * k * size;
      x.head.push(dim(hairPaint(H.put(curl, yaw, pitch, { s: [s, s, s * 0.66], lift: 0.03 * k }), tones(color)[(i * 2) % 3]), 0.6));
    });
  },
  // 멋 부린 올림머리(미용사)
  swoop(x, { color = x.hair, streak = '#F4A9C4' } = {}) {
    const { H } = x, k = H.k;
    HEAD.short(x, { color, quiff: 0 });
    // 올린 머리 두 덩이: 빗어 넘긴 결이 앞에서 뒤로 파인다
    const roll = () => grooved(10, 5, (i) => i % 2 === 0, 0.08).rotateX(Math.PI / 2);
    x.head.push(dim(hairPaint(at(roll(), 0.02 * k, 0.275 * H.ky + H.cy, 0.2 * H.kz, { s: [0.28 * k, 0.13 * k, 0.2 * k], rx: -0.3, rz: 0.12 }), color), 0.62));
    x.head.push(dim(hairPaint(at(roll(), 0.08 * k, 0.33 * H.ky + H.cy, 0.05 * H.kz, { s: [0.25 * k, 0.11 * k, 0.24 * k], rz: 0.2 }), tones(color)[2]), 0.62));
    x.head.push(hairPaint(H.blob(-0.12 * k, 0.3 * H.ky, 0.23 * H.kz, [0.1 * k, 0.085 * k, 0.14 * k], { rx: -0.3, rz: -0.3 }), streak));
  },
  // 빵모자(주인공 남자아이, 할아버지 납작모자). puff: 부푼 정도
  newsboy(x, { color = C.yellow, puff = 1, tiltF = 0.06, check = false } = {}) {
    const { H } = x, k = H.k, deep = darker(color, 0.9);
    x.head.push(soft(H.cap({ g: 1.13, theta: 1.1, tilt: 0.14, seg: 12, rings: 2, lip: 0.08 }), deep, 0.1));
    // 여덟 조각을 이어 붙인 부푼 모자: 조각 사이 솔기가 꼭지 단추에서 퍼져 내려온다
    const puffGeo = check ? grooved(32, 10, (i) => i % 4 === 0, 0.045) : grooved(16, 6, (i) => i % 2 === 0, 0.045);
    // 체크 무늬(할아버지 헌팅캡): 꼭짓점 색은 면 안에서 섞여 얼룩이 된다. 잘게 나눈 칸마다 한 색으로 칠해 바둑판처럼 번갈아 밝히고 어둡힌다.
    if (check) puffGeo.setAttribute('p0', puffGeo.attributes.position.clone());
    dim(soft(at(puffGeo, 0, 0.27 * H.ky + H.cy, 0.01 * H.kz, { s: [0.455 * k, 0.24 * k * puff, 0.45 * k], rx: tiltF }), color, 0.2), 0.8);
    let capGeo = puffGeo;
    if (check) {
      capGeo = puffGeo.toNonIndexed();
      const p0 = capGeo.attributes.p0, cc = capGeo.attributes.color;
      for (let i = 0; i < p0.count; i += 3) {
        let cx = 0, cy = 0, cz = 0;
        for (let j = 0; j < 3; j++) { cx += p0.getX(i + j); cy += p0.getY(i + j); cz += p0.getZ(i + j); }
        const ring = Math.floor((Math.acos(clamp(cy / Math.hypot(cx, cy, cz), -1, 1)) / Math.PI) * 10);
        const col = Math.floor((Math.atan2(cz, -cx) / TAU + 1) * 32 + 1e-4) % 32;
        const w = ((ring + col) % 2 ? 1.12 : 0.9) * (ring % 3 === 1 ? 0.93 : 1);
        for (let j = 0; j < 3; j++) cc.setXYZ(i + j, cc.getX(i + j) * w, cc.getY(i + j) * w, cc.getZ(i + j) * w);
      }
      capGeo.deleteAttribute('p0');
    }
    x.head.push(capGeo);
    x.head.push(soft(at(orb(1, 10, 4), 0, 0.165 * H.ky + H.cy, 0.37 * H.kz, { s: [0.27 * k, 0.04 * k, 0.2 * k], rx: 0.24 }), color, 0.1));
    x.head.push(soft(at(orb(0.042 * k, 6, 4), 0, (0.27 + 0.235 * puff) * H.ky + H.cy, 0.0), deep, 0.08));
  },
  // 두건: 머리를 감싸고 뒤에서 묶는다. 앞머리가 조금 보인다
  scarf(x, { color = C.orange, bob = false } = {}) {
    const { H } = x, k = H.k;
    x.head.push(H.hair(x.hair, bob ? {
      // 두건 아래로 턱까지 내려오는 단발과 일자 앞머리(얼굴 그림의 이모). 두건 테 위쪽은 얇게 두어 두건을 뚫고 나오지 않게 한다.
      edge: (p) => {
        const a = Math.abs(p);
        return a < 0.86 ? 0.13 + 0.05 * wave(a + 0.12, 0.4, 0.6) : pw(a, [[0.86, 0.13], [1.02, -0.7], [1.5, -0.8], [2.0, -0.8], [2.5, -0.55], [3.2, -0.5]]);
      },
      thick: (p, u) => 1.075 + 0.1 * sm(0.8, 1.2, Math.abs(p)) * (1 - sm(2.0, 2.6, Math.abs(p))) * sm(0.62, 0.9, u) - 0.03 * sm(1.8, 2.3, Math.abs(p)),
      bell: (p) => (Math.abs(p) > 0.95 ? 0.1 : 0), rows: 6, sweep: (p) => Math.sign(p) * 0.06, sweepPow: 3,
      lock: 0.36, notch: 0.02, ragged: 0.012, crown: 0.3, keep: [0.86, 1.02, 1.5, 2.0, 2.5],
    } : {
      edge: (p) => {
        const a = Math.abs(p);
        const f = 0.38 + 0.08 * wave(a + 0.1, 0.5, 0.64);
        const s = sideEdge(a, { top: 0.4, lock: -0.1, nape: -0.2 });
        return a < 0.8 ? f : a < 1.0 ? lerp(f, s, (a - 0.8) / 0.2) : s;
      },
      // 뒤통수는 두건에 다 덮이므로 두툼하게 하지 않는다(두건을 뚫고 나오지 않게)
      thick: (p) => 1.06 - 0.03 * sm(1.8, 2.3, Math.abs(p)), rows: 4, sweep: (p) => Math.sign(p) * 0.1, hide: 1.4, keep: SIDE,
    }));
    x.head.push(soft(H.cap(bob ? { g: 1.125, theta: 1.31, tilt: 0.31, seg: 14, lip: 0.07 } : { g: 1.115, theta: 1.42, tilt: 0.62, seg: 14, lip: 0.07 }), color, 0.16));
    x.head.push(soft(H.blob(0, -0.08 * H.ky, -0.37 * H.kz, [0.07 * k, 0.06 * k, 0.06 * k], { w: 6, h: 4 }), darker(color, 0.9)));
    for (const s of [1, -1]) x.head.push(soft(H.blob(s * 0.08 * k, -0.18 * H.ky, -0.385 * H.kz, [0.055 * k, 0.1 * k, 0.03 * k], { rz: s * 0.55, rx: -0.3, w: 6, h: 4 }), color));
    // 매듭 아래로 늘어진 자락: 뾰족한 세모가 아니라 끝이 둥근 납작한 잎 모양
    x.head.push(soft(H.blob(0, -0.2 * H.ky, -0.34 * H.kz, [0.1 * k, 0.1 * k, 0.022 * k], { rx: -0.26, w: 6, h: 4 }), darker(color, 0.88), 0.1));
  },
  // 챙 넓은 모자(밀짚모자, 숲 해설사 모자)
  brim(x, { color = C.straw, band = C.red, wide = 1, tall = 1, dent = false, lean = 0.1, feather = null } = {}) {
    const { H } = x, k = H.k;
    const y = 0.19 * H.ky + H.cy;
    const w = 0.6 * k * wide;
    const crown = lathe([[w, -0.035 * k], [w + 0.02 * k, -0.005 * k], [w * 0.75, 0.03 * k], [0.37 * k, 0.05 * k], [0.345 * k, 0.1 * k], [0.325 * k, 0.24 * k * tall], [0.24 * k, 0.31 * k * tall], [dent ? 0.12 * k : 0.001, (dent ? 0.29 : 0.325) * k * tall], [0.001, (dent ? 0.27 : 0.325) * k * tall]], 13);
    x.head.push(soft(at(crown, 0, y, 0, { rx: -lean, s: [1, 1, 0.96] }), color, 0.14));
    const under = new THREE.CircleGeometry(w, 13);
    under.rotateX(Math.PI / 2);
    x.head.push(soft(at(under, 0, y - 0.02 * k, 0, { rx: -lean }), darker(color, 0.86), 0));
    x.head.push(soft(at(lathe([[0.372 * k, 0.05 * k], [0.39 * k, 0.062 * k], [0.37 * k, 0.118 * k], [0.345 * k, 0.125 * k]], 13), 0, y, 0, { rx: -lean, s: [1, 1, 0.96] }), band, 0.06));
    // 띠에 꽂은 깃털과 작은 매듭
    if (feather) {
      const fx = 0.33 * k, fy = y + 0.1 * k, fz = 0.14 * k;
      x.head.push(soft(at(orb(0.045 * k, 6, 4), fx, fy, fz, { s: [0.8, 0.8, 0.8] }), band, 0.1));
      x.head.push(soft(at(orb(0.1 * k, 7, 6), fx + 0.03 * k, fy + 0.11 * k, fz - 0.02 * k, { rz: -0.35, rx: -0.1, s: [0.34, 1.15, 0.13] }), feather, 0.3));
      x.head.push(soft(at(new THREE.CylinderGeometry(0.006 * k, 0.009 * k, 0.2 * k, 4), fx + 0.028 * k, fy + 0.1 * k, fz + 0.002 * k, { rz: -0.35, rx: -0.1 }), darker(band, 0.8), 0));
    }
    // 챙을 엮은 결: 둥근 줄 두 개
    const topAt = (r) => (r > w * 0.75 ? lerp(-0.005 * k, 0.03 * k, (w + 0.02 * k - r) / (w * 0.25 + 0.02 * k)) : lerp(0.03 * k, 0.05 * k, (w * 0.75 - r) / (w * 0.75 - 0.37 * k))) + 0.005 * k;
    for (const r of [w * 0.93, w * 0.72]) x.head.push(soft(at(lathe([[r + 0.014 * k, topAt(r + 0.014 * k)], [r - 0.014 * k, topAt(r - 0.014 * k)]], 13), 0, y, 0, { rx: -lean, s: [1, 1, 0.96] }), darker(color, 0.84), 0));
  },
  // 안전모
  hardhat(x, { color = C.yellow } = {}) {
    const { H } = x, k = H.k;
    x.head.push(paint(H.cap({ g: 1.2, theta: 1.17, tilt: 0.1, seg: 14, lip: 0.07 }), color, { shade: 0.16, jitter: 0 }));
    const rim = lathe([[0.33 * k, -0.02 * k], [0.38 * k, -0.024 * k], [0.388 * k, 0.0], [0.35 * k, 0.03 * k]], 14);
    x.head.push(soft(at(rim, 0, 0.13 * H.ky + H.cy, 0.01 * H.kz, { rx: 0.1, s: [1, 1, 1.02] }), darker(color, 0.93), 0.06));
    x.head.push(soft(at(orb(1, 10, 4), 0, 0.13 * H.ky + H.cy, 0.36 * H.kz, { s: [0.22 * k, 0.025 * k, 0.13 * k], rx: 0.22 }), darker(color, 0.93), 0.06));
    x.head.push(soft(H.blob(0, 0.405 * H.ky, -0.02 * H.kz, [0.04 * k, 0.035 * k, 0.17 * k]), darker(color, 0.95), 0.06));
  },
  // 제복 모자(버스 기사)
  peaked(x, { color = C.navy, badge = C.yellow } = {}) {
    const { H } = x, k = H.k;
    x.head.push(soft(H.cap({ g: 1.13, theta: 1.1, tilt: 0.12, seg: 12, rings: 2, lip: 0.08 }), darker(color, 0.85), 0.08));
    x.head.push(soft(at(drum(0.4 * k, 0.345 * k, 0.13 * k, { bevel: 0.05, seg: 14 }), 0, 0.35 * H.ky + H.cy, 0.0, { rx: -0.1 }), color, 0.12));
    x.head.push(paint(at(orb(1, 10, 4), 0, 0.18 * H.ky + H.cy, 0.37 * H.kz, { s: [0.25 * k, 0.025 * k, 0.17 * k], rx: 0.26 }), '#23242B', { shade: 0.05, jitter: 0 }));
    x.head.push(soft(at(orb(1, 6, 4), 0, 0.3 * H.ky + H.cy, 0.355 * H.kz, { s: [0.05 * k, 0.05 * k, 0.02 * k] }), badge, 0.08));
  },
  // 털모자(비니): 머리를 감싼 둥근 모자와 접어 올린 테
  beanie(x, { color = C.straw } = {}) {
    const { H } = x, k = H.k;
    x.head.push(soft(H.cap({ g: 1.17, theta: 1.2, tilt: 0.15, seg: 14, rings: 3, lip: 0.03 }), color, 0.16));
    // 접어 올린 테: 모자 끝을 따라 두른 도톰한 고리(얇은 띠를 감싸면 챙처럼 퍼져 보였다)
    x.head.push(soft(at(torus(1, 0.085, 18, 5), 0, 0.175 * H.ky + H.cy, 0, { s: [0.338 * k, 0.295 * H.kz, 0.62 * k], rx: Math.PI / 2 - 0.15 }), darker(color, 0.9), 0.08));
    x.head.push(soft(H.blob(0, 0.3 * H.ky, -0.07 * H.kz, [0.27 * k, 0.165 * k, 0.27 * k], { rx: 0.25 }), color, 0.12));
  },
  // 턱수염: 턱 끝에 붙은 납작한 뭉치
  goatee(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    x.head.push(hairPaint(H.put(orb(1, 8, 5), 0, FACE.mouthPitch - 0.33, { s: [0.12 * k, 0.065 * k, 0.03 * k], lift: 0.001 * k }), color));
  },
  // 베레모
  beret(x, { color = C.red } = {}) {
    const { H } = x, k = H.k;
    x.head.push(soft(at(orb(1, 12, 6), 0.05 * k, 0.3 * H.ky + H.cy, -0.03 * H.kz, { s: [0.4 * k, 0.13 * k, 0.4 * k], rz: -0.22, rx: -0.08 }), color, 0.18));
    x.head.push(soft(at(new THREE.CylinderGeometry(0.012 * k, 0.014 * k, 0.05 * k, 5), 0.02 * k, 0.44 * H.ky + H.cy, -0.03 * H.kz), darker(color, 0.8)));
  },
  // 햇빛 가리개 모자(안전 요원)
  visor(x, { color = C.red } = {}) {
    const { H } = x, k = H.k;
    const band = new THREE.LatheGeometry([[0.93, 0.36], [0.985, 0.35], [1, 0.42], [0.985, 0.52], [0.93, 0.51]].map(([r, y]) => new THREE.Vector2(r, y)), 16);
    band.rotateX(-0.1);
    x.head.push(soft(H.wrap(band, 1.135), color, 0.08));
    x.head.push(soft(at(orb(1, 10, 4), 0, 0.15 * H.ky + H.cy, 0.39 * H.kz, { s: [0.26 * k, 0.028 * k, 0.2 * k], rx: 0.24 }), color, 0.08));
    // 뒤에서 조이는 고리
    x.head.push(soft(H.put(cbox(0.09 * k, 0.062 * k, 0.03 * k, 0.01 * k), Math.PI, 0.37, { lift: 0.05 * k }), C.white, 0.05));
  },
  glasses(x, { color = '#3A2E2A' } = {}) {
    const { H } = x, k = H.k;
    for (const s of [1, -1]) {
      // 눈이 납작해졌으므로 안경도 얼굴에 가깝게 붙인다
      x.head.push(flat(H.put(torus(0.082 * k, 0.016 * k, 16, 4), s * FACE.eyeYaw, FACE.eyePitch, { lift: 0.02 * k }), color));
      const temple = new THREE.BoxGeometry(0.014 * k, 0.014 * k, 0.3 * k);
      x.head.push(flat(H.put(temple, s * 1.12, FACE.eyePitch + 0.02, { spin: s * 1.42, lift: 0.018 * k }), color));
    }
    const bridge = new THREE.CylinderGeometry(0.01 * k, 0.01 * k, 0.11 * k, 4);
    bridge.rotateZ(Math.PI / 2);
    x.head.push(flat(H.put(bridge, 0, FACE.eyePitch + 0.02, { lift: 0.014 * k }), color));
  },
  // 콧수염: 얼굴에 붙은 납작한 뭉치 둘(겉면 밖으로 2cm 안쪽)
  mustache(x, { color = x.hair, big = 1 } = {}) {
    const { H } = x, k = H.k;
    for (const s of [1, -1]) x.head.push(hairPaint(H.put(orb(1, 8, 5), s * 0.2 * big ** 0.6, FACE.nosePitch - 0.13 - 0.03 * (big - 1), { s: [0.083 * k * big, 0.043 * k * big, 0.022 * k * big ** 0.5], roll: -s * 0.35, lift: 0.001 * k }), color));
  },
  // 굵은 눈썹(할아버지): 눈썹 띠 위에 얹는 납작한 뭉치
  bushy(x, { color = x.hair } = {}) {
    const { H } = x, k = H.k;
    for (const s of [1, -1]) x.head.push(hairPaint(H.put(orb(1, 6, 4), s * (FACE.eyeYaw + 0.03), FACE.browPitch + 0.01, { s: [0.07 * k, 0.03 * k, 0.015 * k], roll: s * -0.25, lift: 0.002 * k }), color));
  },
};

// ── 옷 ───────────────────────────────────────────────────────────────
const hasPack = (x) => (x.spec.wear ?? []).some(([name]) => name === 'pack');
const WEAR = {
  // 멜빵바지: 바지 윗부분, 가슴받이, 주머니, 어깨끈, 단추
  overalls(x, { color = C.teal, pocket = true, button = C.strawDeep } = {}) {
    const { F } = x, t = x.torso, deep = darker(color, 0.88), thread = mix(color, '#FFFFFF', 0.3);
    t.push(soft(shell(F, F.hip - 0.1, F.hip + F.span * 0.34, { off: 0.014, n: 4, lip: 0 }), color));
    t.push(soft(shell(F, F.hip + F.span * 0.3, F.hip + F.span * 0.72, { off: 0.026, n: 3, wide: 1.5 }), color));
    if (!hasPack(x)) t.push(soft(shell(F, F.hip + F.span * 0.3, F.hip + F.span * 0.56, { off: 0.02, n: 2, phi: Math.PI, wide: 1.2 }), color));
    if (pocket) t.push(soft(shell(F, F.hip + F.span * 0.42, F.hip + F.span * 0.6, { off: 0.038, n: 1, wide: 0.7, lip: 0.008 }), deep, 0.06));
    for (const s of [1, -1]) {
      t.push(soft(shell(F, F.hip + F.span * 0.68, F.neck - 0.012, { off: 0.03, n: 3, phi: s * 0.56, wide: 0.34, lip: 0.006 }), color));
      if (!hasPack(x)) t.push(soft(shell(F, F.hip + F.span * 0.5, F.neck - 0.012, { off: 0.028, n: 4, phi: Math.PI + s * 0.5, wide: 0.34, lip: 0.006 }), color));
      t.push(soft(onTorso(F, orb(0.024 * F.k, 5, 3), s * 0.56, F.hip + F.span * 0.69, 0.045), button, 0.05));
      // 뒤와 옆: 엉덩이 주머니(박음질), 옆 솔기, 허리 옆 단추
      const pc = Math.PI + s * 0.5, y1 = F.hip + F.span * 0.17;
      t.push(soft(shell(F, F.hip - 0.035, y1, { off: 0.024, n: 1, phi: pc, wide: 0.5, lip: 0.006 }), deep, 0.06));
      t.push(...stitches(F, [pc - 0.2, y1 - 0.024], [pc + 0.2, y1 - 0.024], 3, thread, { off: 0.032 }));
      t.push(flat(band(F, [[s * 1.57, F.hip - 0.085], [s * 1.57, F.hip + F.span * 0.31]], 0.012, { off: 0.019, cut: 2 }), deep));
      t.push(soft(onTorso(F, orb(0.02 * F.k, 5, 3), s * 1.38, F.hip + F.span * 0.27, 0.03), button, 0.05));
    }
    // 가슴받이와 주머니 가장자리의 박음질
    t.push(...stitches(F, [-0.62, F.hip + F.span * 0.685], [0.62, F.hip + F.span * 0.685], 5, thread, { off: 0.033 }));
    if (!hasPack(x)) t.push(...stitches(F, [Math.PI - 0.5, F.hip + F.span * 0.53], [Math.PI + 0.5, F.hip + F.span * 0.53], 4, thread, { off: 0.027 }));
  },
  // 조끼: 앞이 열려 있다. 뒤에는 가운데 솔기와 허리 조임 끈, 아래에는 단을 댔다
  vest(x, { color = C.teal, gap = 0.5, from = 0.16, off = 0.024, stripe = null } = {}) {
    const { F } = x, t = x.torso, deep = darker(color, 0.84);
    const y0 = F.hip + F.span * from;
    t.push(soft(shell(F, y0, F.neck - 0.03, { off, n: 5, phi: Math.PI, wide: TAU - gap, seg: 12 }), color));
    // 띠는 조끼와 같은 칸 수(12)로 나눠야 겉면에서 고르게 뜬다
    t.push(flat(band(F, [[gap / 2, y0 + 0.022], [TAU - gap / 2, y0 + 0.022]], 0.02, { off: off + 0.006, cut: 12 }), deep));
    if (stripe) t.push(flat(band(F, [[gap / 2, y0 + F.span * 0.2], [TAU - gap / 2, y0 + F.span * 0.2]], 0.05, { off: off + 0.008, cut: 12 }), stripe));
    if (hasPack(x)) return;
    const yb = y0 + F.span * 0.17;
    t.push(flat(band(F, [[Math.PI, y0 + 0.03], [Math.PI, F.neck - 0.06]], 0.011, { off: off + 0.011, cut: 5 }), deep));
    if (!stripe) {
      t.push(flat(band(F, [[Math.PI - 0.6, yb], [Math.PI + 0.6, yb]], 0.036 * F.k, { off: off + 0.009, cut: 4 }), deep));
      t.push(soft(onTorso(F, new THREE.BoxGeometry(0.05 * F.k, 0.052 * F.k, 0.016 * F.k), Math.PI, yb, off + 0.012), C.strawDeep, 0.05));
    }
  },
  // 웃옷 아래로 보이는 바지 윗부분. 뒤에는 주머니 둘, 허리에는 단이나 허리띠(고리와 버클)
  pants(x, { color = C.navy, belt = null } = {}) {
    const { F } = x, t = x.torso, deep = darker(color, 0.84), thread = mix(color, '#FFFFFF', 0.3);
    t.push(soft(shell(F, F.hip - 0.1, F.hip + F.span * 0.2, { off: 0.013, n: 4, lip: 0 }), color));
    const covered = (x.spec.wear ?? []).some(([name]) => ['coat', 'jacket', 'hoodie', 'sweater', 'tube'].includes(name));
    if (!covered) for (const s of [1, -1]) {
      const pc = Math.PI + s * 0.5, y1 = F.hip + F.span * 0.14;
      t.push(soft(shell(F, F.hip - 0.035, y1, { off: 0.022, n: 1, phi: pc, wide: 0.48, lip: 0.006 }), deep, 0.05));
      t.push(...stitches(F, [pc - 0.19, y1 - 0.022], [pc + 0.19, y1 - 0.022], 3, thread, { off: 0.03 }));
    }
    if (belt) {
      t.push(soft(shell(F, F.hip + F.span * 0.16, F.hip + F.span * 0.235, { off: 0.024, n: 1, lip: 0.008 }), belt, 0.05));
      const yb = F.hip + F.span * 0.198;
      for (const p of [0.62, -0.62, 2.1, -2.1, Math.PI]) t.push(flat(band(F, [[p, yb - 0.03], [p, yb + 0.03]], 0.022 * F.k, { off: 0.034 }), color));
      t.push(soft(onTorso(F, new THREE.BoxGeometry(0.06 * F.k, 0.05 * F.k, 0.018 * F.k), 0, yb, 0.036), C.strawDeep, 0.05));
    } else {
      // 허리 단: 웃옷 밑단이나 허리까지 내려온 조끼가 덮는 사람은 달지 않는다(겹쳐서 조끼 끝이 톱니처럼 보인다)
      const hidden = (x.spec.wear ?? []).some(([name, opt]) => name === 'tee' || (name === 'vest' && (opt?.from ?? 0.16) < 0.22));
      if (!covered && !hidden) t.push(flat(band(F, [[0, F.hip + F.span * 0.175], [TAU, F.hip + F.span * 0.175]], 0.026, { off: 0.019, cut: 12 }), deep));
    }
  },
  // 속옷 차림(웃옷을 덧입지 않은 아이): 바지 위로 내려온 밑단과 목둘레 단
  tee(x) {
    const { F } = x, t = x.torso, k = F.k, deep = darker(x.spec.shirt, 0.86);
    // 밑단은 아래로 갈수록 살짝 벌어지고, 위쪽은 몸에 붙어 이어진다(따로 뜬 고리처럼 보이지 않게)
    const y0 = F.hip + F.span * 0.15, y1 = F.hip + F.span * 0.27;
    t.push(soft(shell(F, y0, y1, { off: 0.018, n: 2, lip: 0.008, lipTop: false, rAt: (y) => F.R(y) - 0.016 * sm((y0 + y1) / 2, y1, y) }), x.spec.shirt, 0.04));
    t.push(flat(band(F, [[0, F.hip + F.span * 0.185], [TAU, F.hip + F.span * 0.185]], 0.012, { off: 0.024, cut: 12 }), deep));
    t.push(soft(at(torus(0.112 * k, 0.026 * k, 10, 3), 0, F.neck - 0.012, 0, { rx: Math.PI / 2, s: [1, 1, 0.9] }), deep, 0.05));
  },
  // 가방: 가죽 가방, 덮개와 가운데 끈, 버클, 앞주머니와 옆 주머니, 박음질, 손잡이, 어깨끈
  pack(x, { color = C.leather } = {}) {
    const { F } = x, t = x.torso, k = F.k, deep = C.leatherDeep, mid = mix(color, deep, 0.4), thread = mix(color, '#FFFFFF', 0.42);
    const yc = F.hip + F.span * 0.5, zb = -(F.R(yc) * F.flat + 0.1 * k);
    t.push(soft(squarish(at(orb(1, 10, 6), 0, yc, zb, { s: [0.2 * k, 0.215 * k, 0.125 * k] }), 0, yc, zb, 0.55), color, 0.18));
    t.push(soft(squarish(at(orb(1, 10, 5), 0, yc + 0.075 * k, zb - 0.012 * k, { s: [0.208 * k, 0.15 * k, 0.13 * k] }), 0, yc + 0.075 * k, zb - 0.012 * k, 0.5), deep, 0.12));
    // 덮개 겉면 위의 한 점과 바깥 방향
    const lidZ = (px, py) => zb - 0.012 * k - 0.13 * k * Math.max(0.0001, 1 - (Math.abs(px) / (0.208 * k)) ** 4 - (Math.abs(py - yc - 0.075 * k) / (0.15 * k)) ** 4) ** 0.25 - 0.004 * k;
    const onLid = (px, py) => [new THREE.Vector3(px, py, lidZ(px, py)), new THREE.Vector3((lidZ(px + 0.004, py) - lidZ(px - 0.004, py)) / 0.008, (lidZ(px, py + 0.004) - lidZ(px, py - 0.004)) / 0.008, -1).normalize()];
    // 덮개를 누르는 가운데 끈
    const strap = [0.2, 0.15, 0.08, 0.01, -0.045].map((dy) => onLid(0, yc + dy * k));
    t.push(soft(ribbon(strap.map((q) => q[0]), strap.map((q) => q[1]), 0.058 * k), color, 0.08));
    // 덮개 가장자리의 박음질
    for (const s of [1, -1]) t.push(...stitchRow((u) => onLid(s * lerp(0.045, 0.165, u) * k, yc - 0.012 * k), 3, 0.009 * k, thread));
    // 앞주머니: 주머니 덮개, 버클과 끈 끝, 박음질
    const zp = zb - 0.14 * k;
    t.push(soft(at(cbox(0.24 * k, 0.16 * k, 0.07 * k, 0.03 * k), 0, yc - 0.09 * k, zb - 0.105 * k), mid, 0.1));
    t.push(soft(at(cbox(0.252 * k, 0.062 * k, 0.078 * k, 0.022 * k), 0, yc - 0.04 * k, zb - 0.106 * k), deep, 0.06));
    t.push(soft(at(new THREE.BoxGeometry(0.046 * k, 0.085 * k, 0.012 * k), 0, yc - 0.075 * k, zp - 0.012 * k), color, 0.06));
    t.push(soft(at(torus(0.043 * k, 0.011 * k, 4, 3).rotateZ(Math.PI / 4), 0, yc - 0.06 * k, zp - 0.018 * k, { s: [1, 1, 0.7] }), C.strawDeep, 0.05));
    const back = new THREE.Vector3(0, 0, -1);
    t.push(...stitchRow((u) => [new THREE.Vector3(lerp(-0.085, 0.085, u) * k, yc - 0.152 * k, zp - 0.002 * k), back], 4, 0.009 * k, thread));
    for (const s of [1, -1]) {
      t.push(...stitchRow((u) => [new THREE.Vector3(s * 0.102 * k, yc + lerp(-0.14, -0.085, u) * k, zp - 0.002 * k), back], 2, 0.009 * k, thread));
      // 옆 주머니와 그 덮개
      t.push(soft(at(orb(1, 6, 4), s * 0.2 * k, yc - 0.085 * k, zb - 0.01 * k, { s: [0.055 * k, 0.085 * k, 0.078 * k] }), mid, 0.12));
      t.push(soft(at(orb(1, 5, 3), s * 0.203 * k, yc - 0.03 * k, zb - 0.01 * k, { s: [0.06 * k, 0.034 * k, 0.083 * k] }), deep, 0.06));
      // 어깨끈(앞)과 옆구리를 돌아 가방 아래에 닿는 끈
      t.push(soft(shell(F, F.hip + F.span * 0.3, F.neck - 0.02, { off: 0.04, n: 4, phi: s * 0.92, wide: 0.26, lip: 0.008 }), color));
      t.push(soft(band(F, [[s * 1.0, F.hip + F.span * 0.31], [s * 1.75, F.hip + F.span * 0.3], [s * 2.5, F.hip + F.span * 0.33]], 0.04 * k, { off: 0.044, cut: 2 }), color, 0.04));
    }
    // 손잡이: 낮고 둥근 고리(옆에서 봐도 가시처럼 솟지 않게)
    t.push(soft(at(torus(0.052 * k, 0.015 * k, 6, 4, Math.PI), 0, yc + 0.195 * k, zb + 0.02 * k, { s: [1, 0.62, 1] }), deep, 0.05));
  },
  // 단추 달린 카디건(앞이 조금 열림)
  cardigan(x, { color = C.pink, button = C.white, gap = 0.34 } = {}) {
    const { F } = x, t = x.torso;
    const y0 = F.hip + F.span * 0.02, rAt = x.rAt ?? null;
    t.push(soft(shell(F, y0, F.neck - 0.02, { off: 0.026, n: 5, phi: Math.PI, wide: TAU - gap, seg: 12, rAt }), color));
    t.push(soft(shell(F, y0, y0 + F.span * 0.07, { off: 0.034, n: 1, phi: Math.PI, wide: TAU - gap, seg: 12, lip: 0.008, rAt }), darker(color, 0.9), 0.05));
    for (let i = 0; i < 2; i++) t.push(soft(onTorso(F, orb(0.022 * F.k, 5, 3), gap / 2 + 0.1, F.hip + F.span * (0.34 + i * 0.22), 0.04, rAt), button, 0.04));
    // 뒤: 목둘레 단과 세로로 뜬 줄 셋
    const deep = darker(color, 0.86);
    t.push(flat(band(F, [[gap / 2 + 0.12, F.neck - 0.045], [TAU - gap / 2 - 0.12, F.neck - 0.045]], 0.034, { off: 0.033, cut: 9, rAt }), deep));
    for (const p of [-0.5, 0, 0.5]) t.push(flat(band(F, [[Math.PI + p, y0 + F.span * 0.09], [Math.PI + p * 0.8, F.neck - 0.075]], 0.014, { off: 0.031, cut: 3, rAt }), deep));
  },
  // 앞치마: 가슴받이, 허리끈, 주머니, 뒤 리본
  apron(x, { color = C.sky, pocket = true, bib = true, long = 0.16 } = {}) {
    const { F } = x, t = x.torso, deep = darker(color, 0.88);
    const rAt = x.rAt ?? ((y) => F.R(Math.max(y, F.hip - 0.04)) + Math.max(0, F.hip - 0.04 - y) * 0.1);
    t.push(soft(shell(F, F.hip - long, F.hip + F.span * 0.36, { off: 0.04, n: 4, wide: 2.3, rAt }), color));
    if (bib) t.push(soft(shell(F, F.hip + F.span * 0.34, F.hip + F.span * 0.76, { off: 0.036, n: 2, wide: 1.1 }), color));
    t.push(soft(shell(F, F.hip + F.span * 0.32, F.hip + F.span * 0.39, { off: 0.046, n: 1, lip: 0.008 }), deep, 0.05));
    if (pocket) t.push(soft(shell(F, F.hip + F.span * 0.05, F.hip + F.span * 0.24, { off: 0.052, n: 1, wide: 0.75, lip: 0.008, rAt }), deep, 0.06));
    if (bib) for (const s of [1, -1]) t.push(soft(shell(F, F.hip + F.span * 0.74, F.neck - 0.01, { off: 0.036, n: 2, phi: s * 0.42, wide: 0.24, lip: 0.006 }), deep, 0.05));
    // 뒤 리본: 고리 둘, 가운데 매듭, 늘어진 끈 둘
    const yw = F.hip + F.span * 0.36;
    for (const s of [1, -1]) {
      t.push(soft(onTorso(F, at(orb(1, 6, 4), s * 0.07 * F.k, 0, 0, { s: [0.075 * F.k, 0.05 * F.k, 0.03 * F.k], rz: s * 0.4 }), Math.PI, yw, 0.055), deep, 0.05));
      t.push(flat(band(F, [[Math.PI + s * 0.05, yw - 0.01], [Math.PI + s * 0.16, yw - 0.1 * F.k], [Math.PI + s * 0.2, yw - 0.19 * F.k]], 0.04 * F.k, { off: 0.058, rAt: x.rAt ?? null }), deep));
    }
    t.push(soft(onTorso(F, orb(0.03 * F.k, 5, 3), Math.PI, yw, 0.07), darker(color, 0.78), 0.05));
  },
  // 모자 달린 옷: 뒤 모자, 앞주머니, 끈
  hoodie(x, { color = C.navy } = {}) {
    const { F } = x, t = x.torso, k = F.k, deep = darker(color, 0.86);
    t.push(soft(shell(F, F.hip + F.span * 0.02, F.neck - 0.0, { off: 0.03, n: 6 }), color));
    t.push(soft(shell(F, F.hip + F.span * 0.0, F.hip + F.span * 0.08, { off: 0.04, n: 1, lip: 0.01 }), deep, 0.05));
    t.push(soft(shell(F, F.hip + F.span * 0.14, F.hip + F.span * 0.36, { off: 0.044, n: 2, wide: 1.25, lip: 0.01 }), deep, 0.06));
    t.push(soft(at(orb(1, 10, 6), 0, F.neck - 0.045, -F.R(F.neck - 0.08) * F.flat - 0.06 * k, { s: [0.2 * k, 0.13 * k, 0.13 * k], rx: 0.35 }), color, 0.16));
    t.push(soft(at(torus(0.13 * k, 0.04 * k, 10, 5), 0, F.neck + 0.0, 0.0, { rx: Math.PI / 2 + 0.2, s: [1, 1, 0.9] }), color, 0.1));
    for (const s of [1, -1]) t.push(soft(onTorso(F, new THREE.CapsuleGeometry(0.011 * k, 0.12 * k, 1, 4), s * 0.2, F.neck - 0.15, 0.04), C.white, 0.04));
    // 뒤: 모자 가운데를 지나는 솔기, 등판 솔기
    const seam = [], nor = [];
    for (let i = 0; i <= 5; i++) {
      const a = -0.25 + i * 0.36;
      seam.push(new THREE.Vector3(0, Math.cos(a) * 1.03, -Math.sin(a) * 1.03));
      nor.push(new THREE.Vector3(0, Math.cos(a), -Math.sin(a)));
    }
    t.push(flat(at(ribbon(seam, nor, 0.1), 0, F.neck - 0.045, -F.R(F.neck - 0.08) * F.flat - 0.06 * k, { s: [0.2 * k, 0.13 * k, 0.13 * k], rx: 0.35 }), deep));
    t.push(flat(band(F, [[Math.PI - 0.75, F.hip + F.span * 0.62], [Math.PI, F.hip + F.span * 0.56], [Math.PI + 0.75, F.hip + F.span * 0.62]], 0.012, { off: 0.036, cut: 2 }), deep));
  },
  // 멜빵
  suspenders(x, { color = C.brown, button = C.yellow } = {}) {
    const { F } = x, t = x.torso;
    // 뒤는 Y자: 두 끈이 등 가운데 가죽 조각에서 만나 한 줄로 내려간다
    const ym = F.hip + F.span * 0.56, w = 0.22 * F.R(F.hip + F.span * 0.5);
    for (const s of [1, -1]) {
      t.push(soft(shell(F, F.hip + F.span * 0.18, F.neck - 0.015, { off: 0.024, n: 5, phi: s * 0.5, wide: 0.22, lip: 0.007 }), color));
      // 어깨는 둥글게 꺾이므로 위쪽을 잘게 나눈다
      t.push(soft(band(F, [0, 0.1, 0.24, 0.45, 0.72, 1].map((q) => [Math.PI + s * lerp(0.52, 0.05, q), lerp(F.neck - 0.015, ym, q)]), w, { off: 0.027 }), color, 0.06));
      t.push(soft(onTorso(F, orb(0.022 * F.k, 5, 3), s * 0.5, F.hip + F.span * 0.24, 0.04), button, 0.04));
      t.push(soft(onTorso(F, orb(0.02 * F.k, 5, 3), Math.PI + s * 0.07, F.hip + F.span * 0.22, 0.04), button, 0.04));
    }
    t.push(soft(band(F, [[Math.PI, ym + 0.01], [Math.PI, F.hip + F.span * 0.18]], w * 1.25, { off: 0.027, cut: 3 }), color, 0.06));
    t.push(soft(onTorso(F, cbox(0.1 * F.k, 0.1 * F.k, 0.02 * F.k, 0.01 * F.k).rotateZ(Math.PI / 4), Math.PI, ym, 0.034), C.leatherDeep, 0.06));
  },
  // 스웨터: 도톰한 목과 밑단
  sweater(x, { color = C.yellow } = {}) {
    const { F } = x, t = x.torso, k = F.k, deep = darker(color, 0.9);
    t.push(soft(shell(F, F.hip + F.span * 0.04, F.neck - 0.005, { off: 0.026, n: 6 }), color));
    t.push(soft(shell(F, F.hip + F.span * 0.0, F.hip + F.span * 0.1, { off: 0.038, n: 1, lip: 0.012 }), deep, 0.05));
    t.push(soft(at(torus(0.12 * k, 0.042 * k, 10, 5), 0, F.neck + 0.005, 0, { rx: Math.PI / 2, s: [1, 1, 0.9] }), deep, 0.08));
    // 어깨에서 겨드랑이로 내려오는 솔기(앞뒤 넷), 밑단의 세로 골
    for (const [p0, p1] of [[0.5, 0.95], [-0.5, -0.95], [Math.PI - 0.5, Math.PI - 0.95], [Math.PI + 0.5, Math.PI + 0.95]]) t.push(flat(band(F, [[p0, F.neck - 0.05], [p1, F.hip + F.span * 0.66]], 0.012, { off: 0.031, cut: 2 }), deep));
    const ribs = darker(color, 0.7);
    for (let i = 0; i < 10; i++) t.push(flat(band(F, [[(i + 0.5) * (TAU / 10), F.hip + F.span * 0.014], [(i + 0.5) * (TAU / 10), F.hip + F.span * 0.086]], 0.015, { off: 0.054 }), ribs));
  },
  // 원피스: 허리 아래로 퍼지는 치마, 흰 깃
  dress(x, { color = C.purple, collar = C.white, long = 0.2, belt = null } = {}) {
    const { F } = x, t = x.torso, k = F.k;
    const waist = F.hip + F.span * 0.3;
    const rAt = (y) => (y >= waist ? F.R(y) : F.R(waist) + (waist - y) * 0.36 + Math.sin(clamp((waist - y) / 0.3) * Math.PI) * 0.012);
    x.rAt = rAt;
    x.waist = waist;
    t.push(soft(shell(F, F.hip - long, F.neck - 0.01, { off: 0.02, n: 6, rAt, lip: 0.016, lipTop: false }), color, 0.16));
    const hem = new THREE.CircleGeometry(rAt(F.hip - long) + 0.004, 12);
    hem.rotateX(Math.PI / 2);
    t.push(soft(at(hem, 0, F.hip - long + 0.02, 0, { s: [1, 1, F.flat] }), darker(color, 0.7), 0));
    if (belt) t.push(soft(shell(F, waist - 0.02, waist + 0.04, { off: 0.03, n: 1, lip: 0.008 }), belt, 0.05));
    if (collar) for (const s of [1, -1]) t.push(soft(onTorso(F, at(orb(1, 6, 3), 0, 0, 0, { s: [0.075 * k, 0.045 * k, 0.03 * k], rz: -s * 0.4 }), s * 0.42, F.neck - 0.035, 0.012), collar, 0.05));
    // 밑단에 두른 줄
    const deep = darker(color, 0.82);
    t.push(flat(band(F, [[0, F.hip - long + 0.055], [TAU, F.hip - long + 0.055]], 0.02, { off: 0.026, cut: 12, rAt }), deep));
    if ((x.spec.wear ?? []).some(([name]) => name === 'cardigan' || name === 'apron')) return;
    // 겉옷 없이 입는 원피스: 허리띠와 뒤 리본, 등 단추
    t.push(flat(band(F, [[0, waist + 0.012], [TAU, waist + 0.012]], 0.04 * k, { off: 0.027, cut: 12, rAt }), deep));
    for (const s of [1, -1]) {
      t.push(soft(onTorso(F, at(orb(1, 5, 3), s * 0.065 * k, 0, 0, { s: [0.07 * k, 0.046 * k, 0.028 * k], rz: s * 0.4 }), Math.PI, waist + 0.012, 0.04, rAt), deep, 0.05));
      t.push(flat(band(F, [[Math.PI + s * 0.05, waist], [Math.PI + s * 0.17, waist - 0.11 * k]], 0.036 * k, { off: 0.04, rAt }), deep));
    }
    t.push(soft(onTorso(F, orb(0.026 * k, 5, 3), Math.PI, waist + 0.012, 0.052, rAt), darker(color, 0.7), 0.05));
    for (let i = 0; i < 2; i++) t.push(soft(onTorso(F, orb(0.017 * k, 5, 3), Math.PI, lerp(waist + 0.07, F.neck - 0.06, i * 0.75 + 0.1), 0.026, rAt), collar ?? C.white, 0.04));
  },
  // 가운(의사, 수의사): 무릎 가까이 내려오는 긴 옷, 깃, 주머니, 단추
  coat(x, { color = C.white, inner = C.sky, long = 0.2, button = C.grey } = {}) {
    const { F } = x, t = x.torso, k = F.k, deep = darker(color, 0.9);
    const low = F.hip + 0.02;
    const rAt = (y) => (y >= low ? F.R(y) : F.R(low) + (low - y) * 0.16);
    t.push(soft(shell(F, F.hip - long, F.neck - 0.01, { off: 0.028, n: 6, rAt, phi: Math.PI, wide: TAU - 0.16, seg: 12, lip: 0.014, lipTop: false }), color, 0.14));
    t.push(soft(shell(F, F.hip - long + 0.02, F.neck - 0.02, { off: 0.016, n: 5, rAt, wide: 0.5, lip: 0 }), inner, 0.08));
    for (const s of [1, -1]) {
      t.push(soft(onTorso(F, at(orb(1, 7, 4), 0, 0, 0, { s: [0.055 * k, 0.12 * k, 0.022 * k], rz: s * 0.32 }), s * 0.3, F.neck - 0.13 * k, 0.03), deep, 0.06));
      t.push(soft(shell(F, F.hip + F.span * 0.06, F.hip + F.span * 0.24, { off: 0.04, n: 1, phi: s * 0.72, wide: 0.5, lip: 0.008 }), deep, 0.05));
    }
    for (let i = 0; i < 3; i++) t.push(soft(onTorso(F, orb(0.018 * k, 5, 3), 0.19, F.hip + F.span * (0.12 + i * 0.2), 0.04), button, 0.04));
    // 뒤: 허리의 반 띠와 단추 둘, 가운데 솔기, 아래 트임
    const yb = F.hip + F.span * 0.34, dark = darker(color, 0.74);
    t.push(soft(band(F, [[Math.PI - 0.6, yb], [Math.PI + 0.6, yb]], 0.055 * k, { off: 0.037, cut: 4, rAt }), deep, 0.04));
    for (const s of [1, -1]) t.push(soft(onTorso(F, orb(0.018 * k, 5, 3), Math.PI + s * 0.5, yb, 0.043, rAt), button, 0.04));
    t.push(flat(band(F, [[Math.PI, yb + 0.035], [Math.PI, F.neck - 0.07]], 0.011, { off: 0.033, cut: 2, rAt }), deep));
    t.push(flat(band(F, [[Math.PI, F.hip - long + 0.012], [Math.PI, yb - 0.035]], 0.016, { off: 0.033, cut: 2, rAt }), dark));
  },
  // 웃옷(겉옷): 몸통 전체를 덮는다. 제복·재킷
  jacket(x, { color = C.red, gap = 0.22, inner = C.white, button = C.yellow } = {}) {
    const { F } = x, t = x.torso, k = F.k, deep = darker(color, 0.88);
    t.push(soft(shell(F, F.hip + F.span * 0.0, F.neck - 0.01, { off: 0.027, n: 6, phi: Math.PI, wide: TAU - gap, seg: 14 }), color));
    t.push(soft(shell(F, F.hip + F.span * 0.02, F.neck - 0.015, { off: 0.016, n: 4, wide: gap + 0.5, lip: 0 }), inner, 0.06));
    for (const s of [1, -1]) t.push(soft(onTorso(F, at(orb(1, 7, 4), 0, 0, 0, { s: [0.05 * k, 0.11 * k, 0.022 * k], rz: s * 0.34 }), s * (gap / 2 + 0.16), F.neck - 0.13 * k, 0.03), deep, 0.06));
    for (let i = 0; i < 2; i++) t.push(soft(onTorso(F, orb(0.02 * k, 5, 3), gap / 2 + 0.12, F.hip + F.span * (0.16 + i * 0.2), 0.04), button, 0.04));
    // 뒤: 어깨 솔기, 가운데 솔기와 아래 트임, 허리 단추 둘, 밑단
    const ys = F.hip + F.span * 0.8, yw = F.hip + F.span * 0.3, dark = darker(color, 0.72);
    t.push(flat(band(F, [[Math.PI - 0.95, ys + 0.02], [Math.PI, ys - 0.02], [Math.PI + 0.95, ys + 0.02]], 0.012, { off: 0.032, cut: 3 }), deep));
    t.push(flat(band(F, [[Math.PI, yw], [Math.PI, ys - 0.02]], 0.011, { off: 0.032, cut: 2 }), deep));
    t.push(flat(band(F, [[Math.PI, F.hip + 0.012], [Math.PI, yw]], 0.016, { off: 0.032 }), dark));
    for (const s of [1, -1]) t.push(soft(onTorso(F, orb(0.018 * k, 5, 3), Math.PI + s * 0.16, yw, 0.04), button, 0.04));
    t.push(flat(band(F, [[gap / 2 + 0.05, F.hip + 0.022], [TAU - gap / 2 - 0.05, F.hip + 0.022]], 0.018, { off: 0.033, cut: 11 }), deep));
  },
  // 목에 두른 것들
  neckerchief(x, { color = C.red } = {}) {
    const { F } = x, k = F.k;
    x.torso.push(soft(at(torus(0.118 * k, 0.038 * k, 10, 5), 0, F.neck - 0.0, 0, { rx: Math.PI / 2, s: [1, 1, 0.9] }), color, 0.08));
    x.torso.push(soft(onTorso(F, at(new THREE.ConeGeometry(0.07 * k, 0.12 * k, 5), 0, 0, 0, { rx: Math.PI, s: [1, 1, 0.4] }), 0, F.neck - 0.1 * k, 0.02), color, 0.1));
    // 목 뒤의 매듭과 짧은 끝자락 둘
    const deep = darker(color, 0.84);
    x.torso.push(soft(onTorso(F, orb(0.034 * k, 5, 3), Math.PI, F.neck - 0.012, 0.045 * k), deep, 0.06));
    for (const s of [1, -1]) x.torso.push(soft(onTorso(F, at(new THREE.ConeGeometry(0.036 * k, 0.1 * k, 4), s * 0.04 * k, -0.05 * k, 0, { rz: Math.PI + s * 0.5, s: [1, 1, 0.4] }), Math.PI, F.neck - 0.012, 0.05 * k), color, 0.08));
  },
  bowtie(x, { color = C.yellow } = {}) {
    const { F } = x, k = F.k;
    for (const s of [1, -1]) x.torso.push(soft(onTorso(F, at(new THREE.ConeGeometry(0.05 * k, 0.09 * k, 6), s * 0.05 * k, 0, 0, { rz: (s * Math.PI) / 2, s: [1, 1, 0.5] }), 0, F.neck - 0.07 * k, 0.03), color, 0.08));
    x.torso.push(soft(onTorso(F, orb(0.022 * k, 5, 3), 0, F.neck - 0.07 * k, 0.04), darker(color, 0.85), 0.04));
  },
  tie(x, { color = C.yellow } = {}) {
    const { F } = x, k = F.k;
    x.torso.push(soft(onTorso(F, at(orb(1, 6, 4), 0, 0, 0, { s: [0.035 * k, 0.12 * k, 0.015 * k] }), 0, F.neck - 0.16 * k, 0.03), color, 0.1));
    x.torso.push(soft(onTorso(F, orb(0.03 * k, 5, 3), 0, F.neck - 0.045 * k, 0.03), darker(color, 0.88), 0.04));
  },
  // 청진기: 목에 걸고 가슴 앞으로 내려온다
  stethoscope(x) {
    const { F } = x, t = x.torso, k = F.k, tube = '#4A4E57';
    const ring = torus(0.13 * k, 0.016 * k, 10, 4, Math.PI * 1.2);
    ring.rotateZ(-Math.PI * 0.1 + Math.PI);
    ring.rotateX(Math.PI / 2);
    t.push(flat(at(ring, 0, F.neck - 0.012, -0.005, { s: [1, 1, 0.9] }), tube));
    for (const s of [1, -1]) {
      const y0 = F.neck - 0.02, y1 = F.hip + F.span * 0.52;
      const n = 3;
      for (let i = 0; i < n; i++) {
        const ya = lerp(y0, y1, i / n), yb = lerp(y0, y1, (i + 1) / n);
        const pa = s * lerp(0.75, 0.2, i / n), pb = s * lerp(0.75, 0.2, (i + 1) / n);
        const a = new THREE.Vector3(Math.sin(pa) * (F.R(ya) + 0.045), ya, Math.cos(pa) * (F.R(ya) + 0.045) * F.flat);
        const b = new THREE.Vector3(Math.sin(pb) * (F.R(yb) + 0.045), yb, Math.cos(pb) * (F.R(yb) + 0.045) * F.flat);
        const seg = new THREE.CylinderGeometry(0.014 * k, 0.014 * k, a.distanceTo(b) * 1.08, 5);
        seg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
        seg.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        t.push(flat(seg, tube));
      }
    }
    const disc = drum(0.05 * k, 0.05 * k, 0.03 * k, { bevel: 0.01, seg: 8 });
    disc.rotateX(Math.PI / 2);
    t.push(soft(onTorso(F, disc, 0.12, F.hip + F.span * 0.47, 0.055), C.metal, 0.06));
  },
  // 연장 띠(기술자)
  toolbelt(x) {
    const { F } = x, t = x.torso, k = F.k;
    t.push(soft(shell(F, F.hip + F.span * 0.14, F.hip + F.span * 0.23, { off: 0.034, n: 1, lip: 0.01 }), C.leather, 0.05));
    t.push(soft(onTorso(F, cbox(0.13 * k, 0.15 * k, 0.07 * k, 0.02), -0.95, F.hip + F.span * 0.1, 0.07), C.leatherDeep, 0.08));
    t.push(soft(onTorso(F, cbox(0.06 * k, 0.05 * k, 0.03 * k, 0.012), 0, F.hip + F.span * 0.185, 0.045), C.strawDeep, 0.05));
    // 뒤: 못 주머니와 줄자
    t.push(soft(onTorso(F, cbox(0.12 * k, 0.13 * k, 0.06 * k, 0.02), Math.PI - 0.55, F.hip + F.span * 0.1, 0.065), C.leatherDeep, 0.08));
    t.push(soft(onTorso(F, new THREE.BoxGeometry(0.125 * k, 0.03 * k, 0.065 * k), Math.PI - 0.55, F.hip + F.span * 0.1 + 0.055 * k, 0.066), C.leather, 0.04));
    t.push(soft(onTorso(F, drum(0.04 * k, 0.04 * k, 0.03 * k, { bevel: 0.008, seg: 6 }).rotateX(Math.PI / 2), Math.PI + 0.6, F.hip + F.span * 0.13, 0.052), C.yellow, 0.06));
  },
  // 구명 튜브: 허리에 끼운 빨간 튜브
  tube(x) {
    const { F } = x, t = x.torso;
    const y = F.hip + F.span * 0.2, r = F.R(y) + 0.07;
    t.push(paint(at(torus(r, 0.1, 14, 6), 0, y, 0, { rx: Math.PI / 2 }), C.red, { shade: 0.14, jitter: 0 }));
    for (let i = 0; i < 4; i++) {
      const band = torus(r, 0.104, 2, 6, 0.36);
      band.rotateZ(i * (Math.PI / 2) + 0.6);
      t.push(paint(at(band, 0, y, 0, { rx: Math.PI / 2 }), C.white, { shade: 0.1, jitter: 0 }));
    }
  },
  // 기타: 몸 앞에 비스듬히 멘다
  guitar(x) {
    const { F } = x;
    const y = F.hip + F.span * 0.34, z = F.R(y) * F.flat + 0.085;
    for (const g of toolParts('guitar', true)) x.torso.push(at(g, 0.02, y, z, { rz: 0.82, s: 0.92 }));
    x.torso.push(soft(shell(F, F.hip + F.span * 0.3, F.neck - 0.02, { off: 0.03, n: 4, phi: 0.5, wide: 0.2, lip: 0.006 }), C.leatherDeep, 0.05));
    // 어깨를 넘어 등을 비스듬히 지나는 멜빵
    x.torso.push(soft(band(F, [[0.62, F.neck - 0.022], [1.9, F.hip + F.span * 0.82], [Math.PI + 0.1, F.hip + F.span * 0.56], [Math.PI + 1.0, F.hip + F.span * 0.36], [Math.PI + 1.75, F.hip + F.span * 0.3]], 0.2 * F.R(F.hip + F.span * 0.5), { off: 0.04, cut: 4 }), C.leatherDeep, 0.05));
  },
  whistle(x) {
    const { F } = x, k = F.k;
    x.torso.push(soft(onTorso(F, at(orb(1, 6, 4), 0, 0, 0, { s: [0.035 * k, 0.025 * k, 0.02 * k] }), 0.1, F.neck - 0.2 * k, 0.03), C.yellow, 0.05));
    x.torso.push(soft(at(torus(0.125 * F.k, 0.008 * k, 8, 3), 0, F.neck - 0.02, 0.01, { rx: Math.PI / 2 - 0.5 }), C.white, 0.03));
  },
};

// 공 모양 덩어리를 네모에 가깝게 눌러 가방처럼 만든다(모서리는 둥글게 남는다).
function squarish(geo, cx, cy, cz, power = 0.6) {
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  const hx = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2, hz = (b.max.z - b.min.z) / 2;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = (pos.getX(i) - cx) / hx, y = (pos.getY(i) - cy) / hy, z = (pos.getZ(i) - cz) / hz;
    pos.setXYZ(i, cx + Math.sign(x) * Math.abs(x) ** power * hx, cy + Math.sign(y) * Math.abs(y) ** power * hy, cz + Math.sign(z) * Math.abs(z) ** power * hz);
  }
  geo.computeVertexNormals();
  return geo;
}

// ── 팔과 다리 ─────────────────────────────────────────────────────────
function armGeo(F, { sleeve = 'short', color = C.cream, skin, hand = skin, cuff = null }) {
  const L = F.arm, R = F.armR, Rh = R * 1.16;
  const parts = [];
  const yS = sleeve === 'long' ? -L + 0.15 * F.k : sleeve === 'roll' ? -L * 0.5 : sleeve === 'none' ? 0.03 : -L * 0.32;
  // 손은 벙어리장갑처럼 둥근 주먹 하나. 손목은 잘록하지 않게, 엄지는 주먹 밖으로 1cm 안쪽만 나오는 낮은 혹.
  const skinPts = [[0.001, -L], [Rh * 0.7, -L + 0.012], [Rh, -L + 0.06], [Rh * 0.97, -L + 0.1], [R * 0.94, -L + 0.14]];
  skinPts.push([R * 0.98, Math.max(-L + 0.2, yS + 0.03)]);
  if (sleeve === 'none') skinPts.push([R * 0.8, 0.035], [0.001, 0.075]);
  parts.push(flat(lathe(skinPts, 8), hand));
  parts.push(flat(at(orb(1, 5, 3), 0, -L + 0.08, Rh * 0.84, { s: [R * 0.44, R * 0.58, R * 0.3] }), hand));
  if (sleeve !== 'none') {
    const w = sleeve === 'long' ? 0.02 : 0.034;
    const pts = [[R + 0.002, yS + 0.014], [R + w, yS - 0.004], [R + w + 0.003, yS + 0.035], [R + w * 0.8, -0.03], [R * 0.72, 0.055], [0.001, 0.075]];
    parts.push(soft(lathe(pts, 8), color, 0.1));
    if (sleeve === 'roll' || cuff) parts.push(soft(lathe([[R + w + 0.002, yS - 0.008], [R + w + 0.013, yS + 0.004], [R + w + 0.014, yS + 0.045], [R + w + 0.003, yS + 0.058]], 8), cuff ?? darker(color, 0.9), 0.05));
  }
  return parts;
}

function legGeo(F, { kind = 'long', color = C.navy, skin, sock = C.white, shoe = 'sneaker', shoeColor = C.orange, sole = C.cream }) {
  const G = -F.hip, s = F.shoe, r = F.leg;
  const yA = G + 0.125 * s;
  const parts = [];
  // 신발: 둥근 등, 도톰한 밑창, 흰 줄
  parts.push(soft(at(orb(1, 8, 5), 0, G + 0.078 * s, 0.05 * s, { s: [0.108 * s, 0.082 * s, 0.16 * s] }), shoeColor, 0.14));
  parts.push(soft(at(lathe([[0.001, 0], [0.93, 0], [1, 0.45], [0.95, 1]], 8), 0, G, 0.05 * s, { s: [0.117 * s, 0.05 * s, 0.17 * s] }), sole, 0.06));
  if (shoe === 'sneaker') {
    // 옆의 흰 줄 둘: 신발 등(8각·5단 공)의 실제 면을 따라 붙인다(뒤나 앞에서 봐도 떠 보이지 않게).
    // rr는 그 높이에서 공의 반지름 비율, 0.4142는 8각 면이 옆에서 앞뒤로 물러나는 기울기
    for (const side of [1, -1]) for (const z of [-0.03, 0.03]) {
      // 면이 꺾이는 높이(0.0253)에 마디를 두고, 너비는 그 꺾인 줄과 나란한 방향으로 잡는다
      const across = new THREE.Vector3(-side * Math.sign(z) * 0.4142 * 0.108, 0, 0.16).normalize();
      const pts = [], nors = [];
      for (const [dy, rr] of [[-0.025, 0.951], [0.0253, 0.951], [0.041, 0.812]]) {
        const dz = z + (dy - 0.008) * 0.545, xu = rr - 0.4142 * Math.abs(dz / 0.16);
        const n = new THREE.Vector3((side * xu) / 0.108, dy / 0.082 ** 2, dz / 0.16 ** 2).normalize();
        pts.push(new THREE.Vector3(side * 0.108 * xu * s, G + (0.078 + dy) * s, (0.05 + dz) * s).addScaledVector(n, 0.003 * s));
        nors.push(n);
      }
      parts.push(flat(ribbon(pts, nors, 0.024 * s, across), C.white));
    }
    parts.push(soft(at(orb(1, 5, 3), 0, G + 0.142 * s, 0.03 * s, { s: [0.055 * s, 0.028 * s, 0.07 * s] }), C.white, 0.05));
  }
  if (shoe === 'boot') parts.push(soft(lathe([[r * 0.98, yA - 0.03], [r * 1.14, yA - 0.02], [r * 1.18, yA + 0.1], [r * 1.05, yA + 0.12]], 8), shoeColor, 0.08));
  if (shoe === 'sandal') parts.push(flat(at(new THREE.BoxGeometry(0.21 * s, 0.03 * s, 0.05 * s), 0, G + 0.135 * s, 0.07 * s), darker(shoeColor, 0.85)));
  // 뒤축: 뒤꿈치를 감싼 덧댐과 당김 고리. 밑창 바닥에는 미끄럼 줄 셋(걸을 때 뒤에서 보인다)
  const heel = new THREE.LatheGeometry([[0.97, 0.046 * s], [1.03, 0.08 * s], [0.93, 0.112 * s]].map(([q, y]) => new THREE.Vector2(q, y)), 6, Math.PI - 0.95, 1.9);
  parts.push(soft(at(heel, 0, G, 0.05 * s, { s: [0.108 * s, 1, 0.16 * s] }), darker(shoeColor, 0.8), 0.06));
  if (shoe !== 'sandal') parts.push(flat(ribbon(
    [[0.058, -0.1116], [0.08, -0.1178], [0.112, -0.1018], [0.116, -0.097]].map(([y, z]) => new THREE.Vector3(0, G + y * s, z * s)),
    [[0.1, -1], [0.2, -1], [0.6, -1], [1, -0.6]].map(([y, z]) => new THREE.Vector3(0, y, z).normalize()), 0.028 * s), shoe === 'sneaker' ? C.white : sole));
  for (const z of [-0.07, 0.05, 0.16]) parts.push(flat(at(new THREE.PlaneGeometry(0.15 * s, 0.03 * s), 0, G - 0.002, z * s, { rx: Math.PI / 2 }), darker(sole, 0.68)));
  // 다리
  if (kind === 'long' || kind === 'cuff') {
    parts.push(soft(lathe([[r * 0.9, yA - 0.03], [r, yA], [r * 1.06, G * 0.45], [r * 1.08, -0.06], [0.001, 0.07]], 8), color, 0.1));
    if (kind === 'cuff') parts.push(soft(lathe([[r + 0.004, yA - 0.014], [r + 0.032, yA - 0.016], [r + 0.036, yA + 0.05], [r + 0.012, yA + 0.07]], 8), mix(color, '#FFFFFF', 0.14), 0.06));
  } else {
    const yP = kind === 'short' ? -0.19 * (F.hip / 0.46) : 0.02;
    if (kind === 'short') parts.push(soft(lathe([[r * 0.95, yP + 0.012], [r * 1.15, yP - 0.004], [r * 1.16, yP + 0.04], [r * 1.08, -0.04], [0.001, 0.07]], 8), color, 0.1));
    parts.push(flat(lathe([[r * 0.72, yA - 0.03], [r * 0.78, yA + 0.05], [r * 0.9, Math.min(-0.05, yP + 0.04)], [0.001, yP + 0.06]], 8), skin));
    if (sock) parts.push(soft(lathe([[r * 0.74, yA - 0.03], [r * 0.86, yA - 0.01], [r * 0.87, yA + 0.05], [r * 0.78, yA + 0.064]], 8), sock, 0.05));
  }
  return parts;
}

// ── 사람마다의 차림 ───────────────────────────────────────────────────
// head: 머리카락·모자·안경, wear: 옷. tool: 손에 든 것(side R=오른손, x: 팔을 앞으로 든 각도, z: 옆으로 벌린 각도)
const SPEC = {
  'hero-girl': { frame: 'hero', face: { cheek: 0.11, jaw: 0.02, eye: 0.9, eyeGap: 0.02, nose: 0.9, mouth: 0.9 }, skin: SK[0], hair: '#5B3A26', lash: true, shirt: C.cream, head: [['bob', { pin: '#F5C332' }]], wear: [['overalls', { color: C.teal }], ['pack']], arms: { sleeve: 'short', color: C.cream }, legs: { kind: 'cuff', color: C.teal, shoeColor: C.orange } },
  'hero-boy': { frame: 'hero', face: { cheek: 0.11, jaw: 0.03, eye: 0.88, eyeGap: 0.01, nose: 1.0, mouth: 0.95, brow: 1.1 }, skin: SK[0], hair: '#2C2622', shirt: C.cream, head: [['under'], ['newsboy', { color: C.yellow }]], wear: [['pants', { color: C.navy }], ['vest', { color: C.teal }], ['pack']], arms: { sleeve: 'short', color: C.cream }, legs: { kind: 'short', color: C.navy, shoeColor: C.orange } },
  granny: { frame: 'elder', face: { cheek: 0.125, jaw: 0.04, eye: 0.68, eyeTall: 0.9, nose: 1.5, rosy: 0.5, mouth: 1.05, brow: 0.8, ear: 1.1 }, skin: SK[0], hair: '#D9CFC6', brow: '#B9B0A4', eye: 0.9, shirt: C.cream, head: [['lowbun']], wear: [['dress', { color: '#B7A7C9', collar: null, long: 0.34 }], ['cardigan', { color: '#E0A39E' }]], arms: { sleeve: 'long', color: '#E0A39E', cuff: darker('#E0A39E', 0.9) }, legs: { kind: 'bare', sock: C.white, shoe: 'flat', shoeColor: C.brown, sole: C.brownDeep } },
  grandpa: { frame: 'elder', face: { wide: 1.02, cheek: 0.12, jaw: 0.05, eye: 0.66, eyeTall: 0.9, eyeY: 0.02, nose: 1.9, rosy: 0.6, ear: 1.25 }, skin: '#F4C9A6', hair: '#EDE7DF', brow: '#EDE7DF', eye: 0.9, shirt: '#E9D6B6', head: [['short', { quiff: 0 }], ['newsboy', { color: '#93775B', puff: 0.72, tiltF: 0.2, check: true }], ['mustache', { big: 1.35 }], ['bushy']], wear: [['pants', { color: '#7C8088', belt: C.brownDeep }], ['vest', { color: '#82573A', gap: 0.6 }]], arms: { sleeve: 'long', color: '#E9D6B6' }, legs: { kind: 'long', color: '#7C8088', shoe: 'flat', shoeColor: C.brownDeep, sole: '#4A3524' } },
  uncle: { frame: 'big', face: { wide: 1.05, cheek: 0.15, jaw: 0.09, eye: 0.6, eyeTall: 0.9, eyeGap: -0.04, eyeY: 0.03, nose: 1.75, rosy: 0.55, mouth: 1.25, brow: 1.7, browLen: 1.2, ear: 1.15, blush: 1.1 }, skin: '#F4C9A6', hair: '#3B3530', eye: 0.9, shirt: '#7C9363', head: [['short', { quiff: 0, tufts: true }]], wear: [['pants', { color: C.brownDeep, belt: null }], ['suspenders', { color: '#46454C' }]], arms: { sleeve: 'roll', color: '#7C9363' }, legs: { kind: 'long', color: C.brownDeep, shoe: 'boot', shoeColor: '#5A4030', sole: '#3A2A20' } },
  auntie: { frame: 'adult', face: { cheek: 0.1, jaw: 0.02, dot: true, eye: 0.46, eyeTall: 0.9, eyeGap: 0.02, nose: 0.9, rosy: 0.35, mouth: 0.7, brow: 0.8, browLen: 0.8, ear: 0.75, blush: 0.62 }, skin: SK[0], hair: '#5E382B', eye: 0.62, shirt: C.cream, head: [['scarf', { color: C.orange, bob: true }]], wear: [['dress', { color: '#E6D8BE', collar: null, long: 0.36 }], ['apron', { color: '#7FADC3' }]], arms: { sleeve: 'roll', color: C.cream }, legs: { kind: 'bare', sock: C.white, shoe: 'flat', shoeColor: C.brown, sole: C.brownDeep } },
  bro: { frame: 'adult', face: { wide: 0.96, cheek: 0.05, eye: 0.7, eyeTall: 0.9, eyeY: 0.02, nose: 1.25, brow: 1.6, browLen: 1.15 }, skin: SK[0], hair: '#37322E', eye: 0.92, shirt: C.navy, head: [['spiky']], wear: [['pants', { color: C.denim }], ['hoodie', { color: C.navy }]], arms: { sleeve: 'long', color: C.navy, cuff: C.navyDeep }, legs: { kind: 'long', color: C.denim, shoeColor: C.white, sole: C.cream } },
  sis: { frame: 'adult', face: { wide: 0.98, eye: 0.8, nose: 0.95, mouth: 0.9, brow: 0.9, ear: 0.9 }, skin: SK[0], hair: '#744935', lash: true, eye: 0.94, shirt: '#E0AE5C', head: [['ponytail', { tie: '#B5654A', long: true }]], wear: [['pants', { color: C.denim }], ['sweater', { color: '#E0AE5C' }]], arms: { sleeve: 'long', color: '#E0AE5C', cuff: darker('#E0AE5C', 0.9) }, legs: { kind: 'long', color: C.denim, shoeColor: C.red, sole: C.cream } },
  boy: { frame: 'kid', face: { cheek: 0.115, jaw: 0.03, eye: 0.84, eyeGap: 0.02, mouth: 0.9, ear: 1.1 }, skin: SK[0], hair: '#80543C', shirt: '#CC5244', head: [['tousled']], wear: [['pants', { color: C.denim }], ['tee']], arms: { sleeve: 'short', color: '#CC5244' }, legs: { kind: 'short', color: C.denim, shoeColor: C.sky, sole: C.cream } },
  girl: { frame: 'kid', face: { cheek: 0.125, jaw: 0.02, eye: 0.88, eyeGap: 0.03, nose: 0.88, mouth: 0.82, brow: 0.85 }, skin: SK[0], hair: '#84573D', lash: true, shirt: '#A878A5', head: [['twintails', { tie: '#C58F86', high: true }]], wear: [['dress', { color: '#A878A5', long: 0.16 }]], arms: { sleeve: 'short', color: '#A878A5' }, legs: { kind: 'bare', sock: C.white, shoe: 'flat', shoeColor: C.red, sole: C.cream } },
  // 길동무 두리: 이웃에 갈 때 함께 타고 가며 무엇을 살지 이야기한다
  duri: { frame: 'hero', face: { cheek: 0.12, jaw: 0.02, eye: 0.9, eyeGap: 0.02, nose: 0.95, mouth: 1.05, brow: 0.95 }, skin: SK[0], hair: '#54362A', shirt: '#EFE0C4', head: [['under'], ['curls'], ['brim', { color: '#93D6B9', band: '#A37C5E', wide: 0.84, tall: 1.0, lean: 0.24, feather: '#CDB69C' }]], wear: [['pants', { color: '#8B6B4D' }], ['vest', { color: '#3E9C97' }], ['neckerchief', { color: '#F5C332' }], ['pack']], arms: { sleeve: 'long', color: '#EFE0C4', cuff: '#E2CFAC' }, legs: { kind: 'short', color: '#8B6B4D', shoeColor: '#B5633C', sole: C.cream } },
  // 직업 열두 가지
  farmer: { frame: 'adult', face: { cheek: 0.12, jaw: 0.02, eye: 0.8, nose: 0.9, mouth: 0.9 }, skin: '#F6C499', hair: '#5A301D', lash: true, eye: 0.92, shirt: '#D9C39C', head: [['bob', { long: 0.9 }], ['brim', { color: '#D3A36E', band: '#7A4A2A', wide: 0.98 }]], wear: [['overalls', { color: '#6D7C52' }]], arms: { sleeve: 'roll', color: '#D9C39C' }, legs: { kind: 'long', color: '#6D7C52', shoe: 'boot', shoeColor: C.brown, sole: C.brownDeep }, tool: { name: 'mandarin', side: 'R', x: -1.05, z: 0.1 } },
  doctor: { frame: 'adult', face: { wide: 1.0, cheek: 0.09, jaw: 0.04, eye: 0.74, eyeTall: 0.92, nose: 1.2, mouth: 1.05, brow: 1.35, browLen: 1.1 }, skin: '#F7CFA8', hair: '#5F4335', eye: 0.92, shirt: C.sky, head: [['short', { quiff: 0.55 }]], wear: [['pants', { color: C.navy }], ['coat', { color: C.white, inner: C.sky }], ['stethoscope']], arms: { sleeve: 'long', color: C.white }, legs: { kind: 'long', color: C.navy, shoe: 'flat', shoeColor: C.dark, sole: '#23242B' } },
  builder: { frame: 'adult', face: { cheek: 0.12, jaw: 0.03, eye: 0.8, eyeGap: 0.02, nose: 0.95, mouth: 0.95 }, skin: '#F1BB8A', hair: '#5C3018', lash: true, eye: 0.92, shirt: '#BFB2A2', head: [['under'], ['tail', { tie: '#8A5A36', side: 1 }], ['hardhat', { color: '#F5C13A' }]], wear: [['overalls', { color: '#4C677E' }], ['toolbelt']], arms: { sleeve: 'short', color: '#BFB2A2', hand: '#82553B' }, legs: { kind: 'long', color: '#4C677E', shoe: 'boot', shoeColor: C.brown, sole: C.brownDeep }, tool: { name: 'hammer', side: 'R', x: -1.0, z: 0.12 } },
  musician: { frame: 'adult', face: { wide: 0.98, cheek: 0.1, eye: 0.74, nose: 1.1, mouth: 1.1, brow: 1.2 }, skin: '#F2BE95', hair: '#503628', eye: 0.92, shirt: '#8C7262', head: [['under'], ['beanie', { color: '#B39474' }]], wear: [['pants', { color: C.brownDeep }], ['guitar']], arms: { sleeve: 'roll', color: '#8C7262' }, legs: { kind: 'long', color: C.brownDeep, shoeColor: C.red, sole: C.cream }, rest: { R: { x: -0.75, z: -0.32 }, L: { x: -0.95, z: 0.1 } } },
  author: { frame: 'adult', face: { wide: 0.97, cheek: 0.07, eye: 0.74, eyeTall: 0.92, mouth: 0.85, brow: 0.85 }, skin: '#F5C8A2', hair: '#6C4130', lash: true, eye: 0.92, shirt: C.cream, head: [['bob', { long: 1.1 }], ['glasses', { color: '#7A4526' }]], wear: [['dress', { color: '#E5CFB2', collar: C.cream, long: 0.34, belt: '#603A26' }], ['cardigan', { color: '#C9A684', button: '#775139' }]], arms: { sleeve: 'long', color: '#C9A684', cuff: darker('#C9A684', 0.9) }, legs: { kind: 'bare', sock: C.white, shoe: 'flat', shoeColor: C.brownDeep, sole: '#4A3524' }, tool: { name: 'notebook', side: 'L', x: -1.25, z: -0.42 } },
  lifeguard: { frame: 'adult', face: { wide: 1.02, cheek: 0.09, jaw: 0.05, eye: 0.7, eyeTall: 0.92, nose: 1.2, mouth: 1.1, brow: 1.4 }, skin: '#C38660', hair: '#3A2A20', eye: 0.92, shirt: '#E9B63B', head: [['short', { quiff: 0.45, part: 0.5 }]], wear: [['pants', { color: C.red }], ['tube'], ['whistle']], arms: { sleeve: 'short', color: '#DB4333' }, legs: { kind: 'short', color: C.red, sock: null, shoe: 'sandal', shoeColor: C.orange, sole: C.cream } },
  cleaner: { frame: 'adult', face: { cheek: 0.11, jaw: 0.03, eye: 0.74, nose: 1.05, rosy: 0.4, mouth: 0.95 }, skin: '#F6CDA0', hair: '#543B2E', lash: true, eye: 0.92, shirt: '#C0B1A3', head: [['tied', { rows: 5 }], ['tail', { tie: '#3D6C7B', side: -1, len: 1.25 }]], wear: [['pants', { color: C.khaki }], ['apron', { color: '#4F81A0' }]], arms: { sleeve: 'short', color: '#C0B1A3', hand: '#3F8E9A' }, legs: { kind: 'long', color: C.khaki, shoe: 'boot', shoeColor: '#3F8E9A', sole: '#2F6F79' }, tool: { name: 'broom', side: 'R', x: -0.9, z: 0.14 } },
  hairdresser: { frame: 'adult', face: { wide: 1.0, cheek: 0.09, jaw: 0.04, eye: 0.78, nose: 1.15, mouth: 1.15, brow: 1.35, browLen: 1.1 }, skin: '#F6CDA4', hair: '#583422', eye: 0.92, shirt: '#D5C7B8', head: [['swoop', { streak: '#7A4E36' }]], wear: [['pants', { color: C.dark }], ['apron', { color: '#49443E', long: 0.12 }]], arms: { sleeve: 'short', color: '#D5C7B8' }, legs: { kind: 'long', color: C.dark, shoeColor: '#8E7F70', sole: C.cream }, tool: { name: 'scissors', side: 'R', x: -1.35, z: 0.25 } },
  festival: { frame: 'adult', face: { cheek: 0.11, jaw: 0.02, eye: 0.82, eyeGap: 0.01, nose: 0.95, mouth: 1.2, brow: 0.9 }, skin: '#F6C99E', hair: '#7A4429', lash: true, eye: 0.92, shirt: C.white, head: [['bob', { long: 1.05 }]], wear: [['pants', { color: '#4E8585' }], ['jacket', { color: '#CE6A63', inner: C.white, button: '#E8A95C' }], ['bowtie', { color: '#C8402F' }]], arms: { sleeve: 'long', color: '#CE6A63', cuff: '#598D8D' }, legs: { kind: 'long', color: '#4E8585', shoe: 'flat', shoeColor: C.dark, sole: '#23242B' }, tool: { name: 'mic', side: 'R', x: -1.55, z: -0.25 } },
  forestguide: { frame: 'adult', face: { cheek: 0.1, jaw: 0.03, eye: 0.76, nose: 1.05, brow: 1.1 }, skin: '#EFBB8D', hair: '#3A2312', eye: 0.92, shirt: '#A28B65', head: [['under'], ['brim', { color: '#636B49', band: '#3A4230', wide: 0.86, tall: 0.92, dent: true }]], wear: [['pants', { color: '#7A6A48', belt: C.brownDeep }], ['vest', { color: '#585C3E', gap: 0.7 }]], arms: { sleeve: 'roll', color: '#A28B65' }, legs: { kind: 'long', color: '#7A6A48', shoe: 'boot', shoeColor: C.brown, sole: C.brownDeep }, tool: { name: 'magnifier', side: 'R', x: -1.25, z: 0.05 } },
  busdriver: { frame: 'adult', face: { cheek: 0.11, jaw: 0.02, eye: 0.8, eyeGap: 0.01, nose: 0.95, mouth: 1.1, brow: 0.9 }, skin: '#F1BF95', hair: '#4B2C1B', lash: true, eye: 0.92, shirt: '#667C9E', head: [['bob', { long: 0.95 }], ['peaked', { color: '#2F3A52', badge: '#B9BDC4' }]], wear: [['pants', { color: C.navyDeep }], ['tie', { color: '#2A344A' }]], arms: { sleeve: 'short', color: '#667C9E' }, legs: { kind: 'long', color: C.navyDeep, shoe: 'flat', shoeColor: '#23242B', sole: '#17181C' } },
  vet: { frame: 'adult', face: { wide: 1.0, cheek: 0.1, jaw: 0.04, eye: 0.76, nose: 1.15, mouth: 1.0, brow: 1.25, browLen: 1.1 }, skin: '#F6D0AB', hair: '#5A3B2B', eye: 0.92, shirt: C.white, head: [['short', { quiff: 0.5 }], ['goatee', { color: '#CFC6BD' }]], wear: [['pants', { color: '#5E9396' }], ['coat', { color: '#75A8AB', inner: C.white, long: 0.12, button: C.white }]], arms: { sleeve: 'long', color: C.white }, legs: { kind: 'long', color: '#5E9396', shoeColor: C.white, sole: C.cream }, tool: { name: 'puppy', side: 'L', x: -1.2, z: -0.5 } },
};
export const PERSON_TYPES = Object.keys(SPEC);

const sets = new Map();
const faceSets = new Map();
const Q1 = new THREE.Quaternion(), E1 = new THREE.Euler();
const trisOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
function getSet(type) {
  if (sets.has(type)) return sets.get(type);
  const spec = SPEC[type];
  const F = makeFrame(spec.frame);
  const face = spec.face ?? {};
  const H = makeHead(F, face);
  const x = { F, H, spec, hair: spec.hair, skin: spec.skin, head: [], torso: [] };
  x.face = face;
  x.head.push(...skull(F, H, spec.skin, face));
  for (const [name, opts] of spec.head ?? []) HEAD[name](x, opts ?? {});
  // 몸통(속옷 색) + 옷
  const base = new THREE.LatheGeometry(F.curve.getPoints(10), 12);
  base.scale(1, 1, F.flat);
  soft(base, spec.shirt, 0.12);
  if (spec.legs.kind !== 'bare') {
    const under = new THREE.Color(spec.legs.color).multiplyScalar(0.9), bp = base.attributes.position, bc = base.attributes.color;
    for (let i = 0; i < bp.count; i++) if (bp.getY(i) < F.hip + 0.02) bc.setXYZ(i, under.r, under.g, under.b);
  }
  x.torso.push(base);
  for (const [name, opts] of spec.wear ?? []) WEAR[name](x, opts ?? {});
  const rest = { R: { x: 0, z: 0.15 }, L: { x: 0, z: 0.15 }, ...(spec.rest ?? {}) };
  const armParts = () => armGeo(F, { ...spec.arms, skin: spec.skin });
  const arm = { R: armParts(), L: armParts() };
  if (spec.tool) {
    // 손에 든 연장: 가만히 선 자세에서 똑바로 서 보이도록 팔 자세를 거꾸로 돌려 붙인다
    const { name, side, x: ax, z: az } = spec.tool;
    rest[side] = { x: ax, z: az };
    const sign = side === 'R' ? -1 : 1;
    const parts = arm[side];
    Q1.setFromEuler(E1.set(ax, 0, sign * az, 'XYZ')).invert();
    for (const g of toolParts(name, true)) {
      g.applyQuaternion(Q1);
      g.translate(0, -F.arm + 0.07, F.armR * 0.3);
      parts.push(g);
    }
  }
  // 얼굴 모양이 따로 정해진 사람은 눈·입도 그 머리 겉면에 맞춰 따로 만든다
  const faceKey = spec.face ? `own|${type}` : [spec.frame, spec.brow ?? spec.hair, spec.lash ? 1 : 0, spec.eye ?? 1].join('|');
  if (!faceSets.has(faceKey)) faceSets.set(faceKey, makeFaces(F, H, { brow: spec.brow ?? darker(spec.hair, 0.8), lash: spec.lash, eye: face.eye ?? spec.eye ?? 1, face }));
  const armR = merge(arm.R);
  const armL = spec.tool ? merge(arm.L) : armR;
  const set = {
    F, rest, type,
    head: merge(x.head), torso: merge(x.torso), faces: faceSets.get(faceKey),
    armR, armL,
    leg: merge(legGeo(F, { ...spec.legs, skin: spec.skin })),
    toolSide: spec.tool?.side ?? null,
  };
  // 이름표 높이: 모자까지
  set.head.computeBoundingBox();
  set.height = F.neck + set.head.boundingBox.max.y;
  sets.set(type, set);
  return set;
}

// 부위별 삼각형 수(확인 페이지와 보고에 쓴다)
export function personParts(type) {
  const s = getSet(SPEC[type] ? type : 'boy');
  return { head: trisOf(s.head), face: trisOf(s.faces.calm), torso: trisOf(s.torso), armR: trisOf(s.armR), armL: trisOf(s.armL), legs: trisOf(s.leg) * 2 };
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ONE_SHOT = { wave: 1.9, cheer: 1.7 };

export function createPerson({ type = 'boy', island = 'A', look = 'high' } = {}) {
  const set = getSet(SPEC[type] ? type : 'boy');
  const F = set.F;
  const light = look === 'light';
  const mat = light ? MAT.plain : MAT.toy;
  const group = new THREE.Group();
  group.name = `person:${type}`;
  const rig = new THREE.Group();
  const upper = new THREE.Group();
  upper.position.y = F.hip;
  group.add(rig);
  rig.add(upper);
  const mk = (geo, material = mat) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = !light;
    return mesh;
  };
  const torso = mk(set.torso);
  torso.position.y = -F.hip;
  const head = new THREE.Group();
  head.position.y = F.neck - F.hip;
  const skullMesh = mk(set.head);
  const face = mk(set.faces.calm, light ? MAT.plain : MAT.glossy);
  face.castShadow = false;
  head.add(skullMesh, face);
  const armR = mk(set.armR), armL = mk(set.armL);
  armR.position.set(-F.sx, F.sy - F.hip, 0);
  armL.position.set(F.sx, F.sy - F.hip, 0);
  const hold = new THREE.Group();
  hold.position.set(0, F.sy - F.hip - F.arm * 0.5 - 0.11, F.arm * 0.86 + 0.01);
  upper.add(torso, head, armL, armR, hold);
  const legR = mk(set.leg), legL = mk(set.leg);
  legR.position.set(-F.legX, F.hip, 0);
  legL.position.set(F.legX, F.hip, 0);
  rig.add(legL, legR);
  group.userData.anchor = set.height + 0.28;
  group.userData.type = type;
  group.userData.island = island;

  const seed = (type.length * 7.13 + island.charCodeAt(0) * 1.7 + sets.size) % 5;
  const st = { t: seed, phase: seed, base: 'idle', shot: null, mood: 'calm', yaw: 0, blinkAt: 1.5 + seed, blinkEnd: 0, holding: false, talkUntil: 0, face: 'calm', sit: false, turn: 0 };
  const cur = { arx: set.rest.R.x, arz: set.rest.R.z, alx: set.rest.L.x, alz: set.rest.L.z, lr: 0, ll: 0, splay: 0, bx: 0, bz: 0, hx: 0, hy: 0, hz: 0, y: 0, sq: 1 };
  const tg = { ...cur };

  function update(dt, { speed = 0 } = {}) {
    dt = Math.min(dt, 0.1);
    st.t += dt;
    const t = st.t;
    const w = clamp(speed, 0, 1.4);
    const moving = w > 0.05;
    if (st.shot) {
      st.shot.t += dt;
      if (st.shot.t >= st.shot.dur) st.shot = null;
    }
    if (st.talkUntil && t > st.talkUntil) { st.talkUntil = 0; if (st.base === 'talk') st.base = 'idle'; }
    const mode = st.shot?.name ?? st.base;
    const R = set.rest.R, L = set.rest.L;
    const breath = Math.sin(t * 2.1);
    tg.arx = R.x; tg.arz = R.z + breath * 0.015; tg.alx = L.x; tg.alz = L.z + breath * 0.015;
    tg.lr = tg.ll = tg.splay = tg.bx = tg.bz = tg.hx = tg.hy = tg.y = 0;
    tg.hz = Math.sin(t * 0.8) * 0.02;
    tg.sq = 1 + breath * 0.01;
    let quick = 14;
    if (moving) {
      st.phase += dt * (6.4 + 3.4 * w);
      const s = Math.sin(st.phase);
      tg.lr = s * 0.62 * Math.min(w, 1.1); tg.ll = -tg.lr;
      const swing = s * 0.55 * Math.min(w, 1.1);
      tg.arx = R.x * 0.85 - swing * (set.toolSide === 'R' ? 0.25 : 1);
      tg.alx = L.x * 0.85 + swing * (set.toolSide === 'L' ? 0.25 : 1);
      tg.y = Math.abs(s) * 0.085 * Math.min(w, 1); // 한 걸음에 한 번씩 통통
      tg.sq = 1 - Math.cos(st.phase * 2) * 0.035 * Math.min(w, 1);
      tg.bz = s * 0.045; tg.hz = -s * 0.035; tg.bx = 0.05 * w;
      quick = 26;
    }
    if (mode === 'sad') {
      tg.hx = 0.36; tg.bx += 0.08; tg.arz = R.z * 0.4; tg.alz = L.z * 0.4; tg.arx = R.x * 0.5; tg.alx = L.x * 0.5;
      tg.hz = Math.sin(t * 0.9) * 0.05; tg.sq *= 0.985 + Math.sin(t * 1.1) * 0.008;
    } else if (mode === 'talk') {
      tg.hx = Math.sin(t * 5.2) * 0.05; tg.hz = Math.sin(t * 2.3) * 0.045;
      if (set.toolSide === 'R') { tg.alx = -0.6 + Math.sin(t * 4.1) * 0.22; tg.alz = 0.35; } else { tg.arx = -0.6 + Math.sin(t * 4.1) * 0.22; tg.arz = 0.35; }
    }
    if (mode === 'carry' || st.holding) {
      tg.arx = tg.alx = -1.06 + (moving ? Math.sin(st.phase * 2) * 0.03 : 0);
      tg.arz = tg.alz = -0.1;
    }
    if (mode === 'wave') {
      const p = st.shot ? st.shot.t / st.shot.dur : 0.5;
      const env = clamp(Math.min(p / 0.14, (1 - p) / 0.16));
      const z = lerp(0.2, 2.5 + Math.sin(t * 12) * 0.3, env);
      if (set.toolSide === 'R') { tg.alz = z; tg.alx = 0; } else { tg.arz = z; tg.arx = 0; }
      tg.hz = (set.toolSide === 'R' ? -1 : 1) * 0.09 * env; tg.y += Math.abs(Math.sin(t * 6)) * 0.02 * env;
      quick = 22;
    } else if (mode === 'cheer') {
      const jt = st.shot ? st.shot.t : t % 1.7;
      const env = st.shot ? clamp(Math.min(jt / 0.12, (st.shot.dur - jt) / 0.18)) : 1;
      const hop = jt < 1.36 ? Math.abs(Math.sin((Math.PI * jt) / 0.68)) : 0;
      tg.arz = tg.alz = lerp(0.2, 2.72 + Math.sin(t * 15) * 0.1, env); tg.arx = tg.alx = 0;
      tg.y = hop * 0.36 * env; tg.sq = 1 + (hop - 0.35) * 0.09 * env; tg.splay = hop * 0.24 * env; tg.hx = -0.12 * env;
      quick = 30;
    }
    // 앉기: 다리를 앞으로 뻗고 몸은 통통거리지 않는다(팔과 고개는 그대로 말하고 흔든다)
    if (st.sit) {
      tg.lr = tg.ll = -1.42;
      tg.splay = 0.1;
      tg.y = 0;
      if (mode !== 'wave' && mode !== 'cheer' && !st.holding) { tg.arx = Math.min(tg.arx, -0.32); tg.alx = Math.min(tg.alx, -0.32); }
    }
    tg.hy += st.turn;
    const a = 1 - Math.exp(-dt * quick);
    for (const key in cur) cur[key] += (tg[key] - cur[key]) * a;
    armR.rotation.set(cur.arx, 0, -cur.arz);
    armL.rotation.set(cur.alx, 0, cur.alz);
    legR.rotation.set(cur.lr, 0, -cur.splay);
    legL.rotation.set(cur.ll, 0, cur.splay);
    upper.rotation.set(cur.bx, 0, cur.bz);
    head.rotation.set(cur.hx, cur.hy, cur.hz);
    rig.position.y = cur.y;
    rig.scale.set(1 / Math.sqrt(cur.sq), cur.sq, 1 / Math.sqrt(cur.sq));
    // 얼굴
    let f = st.mood;
    if (mode === 'sad') f = 'sad';
    else if (mode === 'wave' || mode === 'cheer') f = 'happy';
    else if (mode === 'talk' && Math.sin(t * 13) > 0.05) f = 'talk';
    if (f === 'calm') {
      if (t > st.blinkAt) { st.blinkEnd = t + 0.13; st.blinkAt = t + 2.4 + ((t * 7.3) % 3); }
      if (t < st.blinkEnd) f = 'blink';
    }
    if (f !== st.face) { st.face = f; face.geometry = set.faces[f]; }
    // 몸 돌리기
    const diff = wrapAngle(st.yaw - group.rotation.y);
    if (Math.abs(diff) > 1e-4) group.rotation.y += diff * (1 - Math.exp(-dt * 12));
  }

  const person = {
    group,
    height: set.height,
    type,
    update,
    // angle: y축 회전(0이면 +z를 본다). now가 참이면 바로 돈다.
    face(angle, now = false) {
      st.yaw = angle;
      if (now) group.rotation.y = angle;
      return person;
    },
    // 'wave' 'cheer'는 한 번 하고 돌아온다(loop: true면 계속). 'sad' 'talk' 'carry' 'idle'은 바꿀 때까지 이어진다. 돌려주는 값은 걸리는 시간(초).
    play(name, { loop = false, duration = null } = {}) {
      if (name in ONE_SHOT && !loop) {
        st.shot = { name, t: 0, dur: duration ?? ONE_SHOT[name] };
        return st.shot.dur;
      }
      st.shot = null;
      st.base = ['sad', 'talk', 'carry', 'wave', 'cheer'].includes(name) ? name : 'idle';
      st.talkUntil = name === 'talk' && duration ? st.t + duration : 0;
      return duration ?? 0;
    },
    // 앉기(탈것의 의자). 앉으면 몸을 엉덩이 높이(hip)만큼 내려놓아야 한다
    hip: F.hip,
    sit(on = true) {
      st.sit = !!on;
      return person;
    },
    // 고개만 돌리기(+면 왼쪽을 본다). 옆 사람과 이야기할 때 쓴다
    turn(yaw = 0) {
      st.turn = clamp(yaw, -1.1, 1.1);
      return person;
    },
    // 손에 드는 것: 물건 이름(도시락 등)이나 'crate'. null이면 내려놓는다.
    setHold(name) {
      hold.clear();
      st.holding = !!name;
      if (!name) return person;
      const item = buildItem(name === 'box' ? 'crate' : name);
      const box = new THREE.Box3().setFromObject(item);
      const wide = Math.max(box.max.x - box.min.x, 0.01);
      const s = Math.min((F.sx * 2 + F.armR * 0.4) / wide, 1.6);
      item.scale.setScalar(s);
      hold.add(item);
      return person;
    },
    // 평소 얼굴: 'calm' | 'happy' | 'sad'
    setMood(mood) {
      st.mood = ['calm', 'happy', 'sad'].includes(mood) ? mood : 'calm';
      return person;
    },
  };
  update(0);
  return person;
}
