// 걷기: 섬마다 0.5m 칸으로 갈 수 있는 곳을 적어 두고, 막히면 돌아가는 길을 찾는다(A*).
import { CENTER, LAND_LINK, OPEN_FROM, dNorm, edgeNorm, lawnAmount, rampAmount, mainDist, shoreKind, onDock, heightAt, MASSIF, massifS } from './geo.mjs';

const within = (dx, dz, r) => r > 0 && dx * dx + dz * dz < r * r; // Math.hypot은 칸 수만 번에서 느리다

// 자리 차지: 건물(네모), 나무·소품(동그라미), 길(선분). 심기와 걷기가 함께 쓴다.
export class Occupancy {
  constructor() {
    this.items = [];
  }
  circle(x, z, r, tag = '') {
    this.items.push({ kind: 'c', x, z, r, tag });
    return this;
  }
  rect(x, z, hx, hz, ry = 0, tag = '') {
    this.items.push({ kind: 'r', x, z, hx, hz, cos: Math.cos(ry), sin: Math.sin(ry), tag });
    return this;
  }
  segment(x1, z1, x2, z2, w, tag = '') {
    this.items.push({ kind: 's', x1, z1, x2, z2, w, tag });
    return this;
  }
  remove(tag) {
    this.items = this.items.filter((i) => i.tag !== tag);
  }
  hit(x, z, pad = 0, skip = null, items = this.items) {
    for (const i of items) {
      if (skip && skip(i.tag)) continue;
      if (i.kind === 'c') {
        if (within(x - i.x, z - i.z, i.r + pad)) return i;
      } else if (i.kind === 'r') {
        const dx = x - i.x;
        const dz = z - i.z;
        const u = dx * i.cos - dz * i.sin;
        const v = dx * i.sin + dz * i.cos;
        if (Math.abs(u) < i.hx + pad && Math.abs(v) < i.hz + pad) return i;
      } else {
        const ax = i.x2 - i.x1;
        const az = i.z2 - i.z1;
        const t = Math.min(1, Math.max(0, ((x - i.x1) * ax + (z - i.z1) * az) / Math.max(1e-6, ax * ax + az * az)));
        if (within(x - i.x1 - ax * t, z - i.z1 - az * t, i.w + pad)) return i;
      }
    }
    return null;
  }
  free(x, z, pad = 0, skip = null) {
    return !this.hit(x, z, pad, skip);
  }
}

const CELL = 0.5;
const N = 164; // 82m × 82m(가장 먼 절벽 끝과 모래사장까지)
const ORIGIN = -(N * CELL) / 2;
const BODY = 0.42; // 주인공 몸 둘레

export function createNav(id, layout, solid) {
  const grid = new Uint8Array(N * N);
  const land = (x, z) => {
    if (onDock(layout.dock, x, z)) {
      const across = Math.abs(-x * layout.dock.dir[1] + z * layout.dock.dir[0]);
      return across < layout.dock.half - 0.35;
    }
    const e = edgeNorm(id, x, z);
    if (e > 0.965) return false; // 물가
    const [wx, wz] = [CENTER[id][0] + x, CENTER[id][1] + z];
    if (LAND_LINK.includes(id) && Math.abs(wz) < OPEN_FROM && dNorm(id, x, z) > 0.83) return false; // 산길 쪽 들은 트럭으로만 지나간다
    const kind = shoreKind(wx, wz);
    if (kind > 0.3 && -mainDist(wx, wz) < 2.1) return false; // 벼랑 끝
    if (id === MASSIF.on && massifS(x, z) < 1.0) return false; // 산이 덮은 곳은 걷지 못한다(산길 위도 걷지 않는다. 트럭으로만 넘는다)
    // 풀밭이거나 선착장 비탈이면 걸을 수 있다(풀밭에서 비탈로 넘어가는 띠도 이어지게 둘을 더해서 본다)
    const ramp = rampAmount(id, x, z);
    if (lawnAmount(id, x, z) + ramp > 0.97 || ramp > 0.75) return true;
    return (kind < -0.3 || (id === 'D' && dNorm(id, x, z) < 0.86)) && heightAt(id, x, z) > 0.2; // 모래사장과, 모래와 풀밭 사이 턱
  };
  const skipSoft = (tag) => tag === 'path' || tag === 'plaza' || tag === 'soft';
  function rebuild() {
    const hard = solid.items.filter((i) => !skipSoft(i.tag));
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = ORIGIN + (i + 0.5) * CELL;
        const z = ORIGIN + (j + 0.5) * CELL;
        grid[j * N + i] = land(x, z) && !solid.hit(x, z, BODY, null, hard) ? 1 : 0;
      }
    }
    keepMain();
  }
  // 나무와 바위에 둘러싸여 따로 떨어진 칸은 지운다. 가장 넓게 이어진 땅만 남겨야 어디를 눌러도 걸어간다
  function keepMain() {
    const part = new Int16Array(N * N);
    let best = 0;
    let most = 0;
    for (let s = 0, name = 0; s < N * N; s++) {
      if (!grid[s] || part[s]) continue;
      const stack = [s];
      part[s] = ++name;
      let size = 0;
      while (stack.length) {
        const m = stack.pop();
        size++;
        const i = m % N;
        for (const [next, ok] of [[m - 1, i > 0], [m + 1, i < N - 1], [m - N, m >= N], [m + N, m < N * N - N]]) {
          if (!ok || !grid[next] || part[next]) continue;
          part[next] = name;
          stack.push(next);
        }
      }
      if (size > most) [best, most] = [name, size];
    }
    for (let m = 0; m < N * N; m++) if (part[m] !== best) grid[m] = 0;
  }
  rebuild();
  const cellOf = (x, z) => [Math.floor((x - ORIGIN) / CELL), Math.floor((z - ORIGIN) / CELL)];
  const ok = (i, j) => i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] === 1;
  const walkable = (x, z) => ok(...cellOf(x, z));
  const centre = (i, j) => [ORIGIN + (i + 0.5) * CELL, ORIGIN + (j + 0.5) * CELL];

  function nearest(x, z, reach = 14) {
    const [ci, cj] = cellOf(x, z);
    if (ok(ci, cj)) return [x, z];
    let best = null;
    let bestD = Infinity;
    for (let r = 1; r <= reach && !best; r++) {
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !ok(ci + di, cj + dj)) continue;
          const [px, pz] = centre(ci + di, cj + dj);
          const dist = Math.hypot(px - x, pz - z);
          if (dist < bestD) {
            bestD = dist;
            best = [px, pz];
          }
        }
      }
    }
    return best;
  }

  function clear(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.ceil(len / 0.2);
    for (let s = 0; s <= steps; s++) {
      const t = steps ? s / steps : 0;
      if (!walkable(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
    }
    return true;
  }

  // A*: 여덟 방향, 모서리는 가로지르지 않는다
  function path(from, to) {
    const a = nearest(from[0], from[1]);
    const b = nearest(to[0], to[1]);
    if (!a || !b) return null;
    if (clear(a[0], a[1], b[0], b[1])) return [b];
    const [si, sj] = cellOf(a[0], a[1]);
    const [ti, tj] = cellOf(b[0], b[1]);
    const start = sj * N + si;
    const goal = tj * N + ti;
    const g = new Float32Array(N * N).fill(Infinity);
    const came = new Int32Array(N * N).fill(-1);
    const closed = new Uint8Array(N * N);
    const heap = [];
    const push = (node, f) => {
      heap.push([f, node]);
      let k = heap.length - 1;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]];
        k = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          const l = k * 2 + 1;
          const r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return top[1];
    };
    const h = (i, j) => Math.hypot(i - ti, j - tj);
    g[start] = 0;
    push(start, h(si, sj));
    let found = false;
    while (heap.length) {
      const node = pop();
      if (closed[node]) continue;
      closed[node] = 1;
      if (node === goal) {
        found = true;
        break;
      }
      const i = node % N;
      const j = (node - i) / N;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di;
          const nj = j + dj;
          if (!ok(ni, nj)) continue;
          if (di && dj && (!ok(i + di, j) || !ok(i, j + dj))) continue;
          const next = nj * N + ni;
          if (closed[next]) continue;
          const cost = g[node] + (di && dj ? 1.4142 : 1);
          if (cost < g[next]) {
            g[next] = cost;
            came[next] = node;
            push(next, cost + h(ni, nj));
          }
        }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let node = goal; node !== -1; node = came[node]) cells.push(node);
    cells.reverse();
    const pts = cells.map((node) => centre(node % N, Math.floor(node / N)));
    pts[0] = a;
    pts[pts.length - 1] = b;
    // 곧게 펴기: 보이는 가장 먼 점으로 건너뛴다
    const out = [];
    let at = 0;
    while (at < pts.length - 1) {
      let far = at + 1;
      for (let k = pts.length - 1; k > at + 1; k--) {
        if (clear(pts[at][0], pts[at][1], pts[k][0], pts[k][1])) {
          far = k;
          break;
        }
      }
      out.push(pts[far]);
      at = far;
    }
    return out;
  }

  // 방향키로 한 걸음: 막히면 벽을 따라 미끄러진다
  function slide(x, z, dx, dz) {
    if (walkable(x + dx, z + dz)) return [x + dx, z + dz];
    if (dx && walkable(x + dx, z)) return [x + dx, z];
    if (dz && walkable(x, z + dz)) return [x, z + dz];
    return [x, z];
  }

  return { rebuild, walkable, nearest, path, slide, clear };
}
