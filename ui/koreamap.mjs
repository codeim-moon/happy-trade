// '진짜 우리나라 이야기'의 지도. 이야기마다 두 곳에 점이 찍히고, 맞히면 그 사이에 교류 길이 그려지며 물건 · 사람 · 돈이 오간다.
// 해안선은 바닷가 여든 곳쯤의 경도 · 위도를 이어 간단히 그렸다(길을 재는 지도가 아니다). 북쪽은 화면 밖으로 이어진다.
import { calm } from './dom.mjs';

const K = 100;
const at = ([lon, lat]) => [(lon - 125.55) * K * 0.81, (38.25 - lat) * K];
const line = (list) => list.map((p) => at(p).map((v) => v.toFixed(1)).join(',')).join('L');
const LAND = [
  [128.3, 39], [128.42, 38.45], [128.6, 38.2], [128.67, 38.03], [128.95, 37.78], [129.12, 37.52], [129.25, 37.35], [129.34, 37.22], [129.42, 37.0], [129.4, 36.72], [129.44, 36.45], [129.38, 36.2], [129.4, 36.06], [129.47, 36.01], [129.57, 36.08], [129.52, 35.85], [129.47, 35.62], [129.38, 35.45], [129.27, 35.28], [129.12, 35.14], [128.98, 35.07], [128.8, 35.07], [128.68, 35.12], [128.57, 35.18], [128.6, 35.04], [128.45, 34.97], [128.42, 34.83], [128.25, 34.9], [128.05, 35.02], [127.95, 34.94], [127.78, 34.94], [127.68, 34.85], [127.76, 34.72], [127.66, 34.63], [127.56, 34.78], [127.48, 34.87], [127.38, 34.78], [127.5, 34.6], [127.35, 34.45], [127.16, 34.52], [127.24, 34.68], [127.08, 34.72], [126.96, 34.55], [126.88, 34.44], [126.8, 34.58], [126.74, 34.42], [126.6, 34.4], [126.52, 34.31], [126.46, 34.45], [126.3, 34.6], [126.3, 34.75], [126.42, 34.8], [126.33, 34.93], [126.4, 35.05], [126.28, 35.1], [126.33, 35.25], [126.42, 35.42], [126.55, 35.52], [126.66, 35.56], [126.5, 35.63], [126.62, 35.74], [126.68, 35.86], [126.58, 35.97], [126.68, 36.02], [126.55, 36.12], [126.49, 36.32], [126.5, 36.52], [126.4, 36.62], [126.38, 36.45], [126.32, 36.62], [126.15, 36.72], [126.18, 36.88], [126.32, 36.83], [126.36, 37.0], [126.55, 37.03], [126.7, 36.95], [126.84, 36.93], [126.78, 37.06], [126.66, 37.15], [126.74, 37.3], [126.64, 37.42], [126.6, 37.58], [126.56, 37.76], [126.68, 37.95], [126.7, 39],
];
const JEJU = [[126.17, 33.32], [126.27, 33.45], [126.5, 33.52], [126.75, 33.56], [126.93, 33.5], [126.9, 33.38], [126.7, 33.28], [126.5, 33.24], [126.28, 33.21]];
const ISLES = [[126.42, 37.7, 11, 14], [128.63, 34.86, 12, 15], [127.92, 34.8, 12, 9], [126.22, 34.48, 13, 9], [126.72, 34.32, 7, 5], [126.1, 34.83, 7, 5], [126.02, 34.68, 6, 5], [130.87, 37.5, 7, 6], [131.87, 37.24, 3.6, 3]];
export const SPOT = {
  gyeongju: ['경주', 129.22, 35.84, 'r'], honam: ['전남광주', 126.85, 35.08, 'u'], land: ['육지', 126.62, 34.5, 'r'], jeju: ['제주', 126.53, 33.42, 'r'],
  daegu: ['대구', 128.6, 35.87, 'u'], gwangju: ['광주', 126.85, 35.16, 'u'], many: ['여러 곳', 127.75, 36.55, 'r'], hwacheon: ['화천', 127.71, 38.1, 'r'],
};
// 이야기(lesson.mjs의 REAL)마다 어디서 어디로, 서로 오갔나
const ROAD = { market: ['gyeongju', 'honam', true], jeju: ['land', 'jeju', true], doctor: ['gwangju', 'daegu', true], hwacheon: ['many', 'hwacheon', false] };
export const HOME = { A: [126.88, 35.8, 'r'], B: [126.37, 34.8, 'r'], C: [128.76, 37.69, 'l'], D: [126.56, 33.27, 'r'] }; // MODELS의 진짜 곳
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};
const label = (text, x, y, side) => s('text', { x: x + (side === 'r' ? 15 : side === 'l' ? -15 : 0), y: y + (side === 'u' ? -16 : 8), 'text-anchor': side === 'r' ? 'start' : side === 'l' ? 'end' : 'middle' }, text);

export function koreaMap() {
  const over = s('g');
  const el = s('svg', { class: 'korea', viewBox: '0 -26 520 551', role: 'img', 'aria-label': '우리나라 지도' });
  const land = s('g', { class: 'ground' }, s('path', { d: `M${line(LAND)}Z` }), s('path', { d: `M${line(JEJU)}Z` }), ...ISLES.map(([lon, lat, rx, ry]) => { const [cx, cy] = at([lon, lat]); return s('ellipse', { cx, cy, rx, ry }); }));
  const sea = [['동해', 131, 36.6], ['황해', 125.95, 35.95], ['남해', 128.2, 34.1]].map(([t, lon, lat]) => { const [x, y] = at([lon, lat]); return s('text', { class: 'sea', x, y, 'text-anchor': 'middle' }, t); });
  const far = [['울릉도', 130.87, 37.5], ['독도', 131.87, 37.24]].map(([t, lon, lat]) => { const [x, y] = at([lon, lat]); return s('text', { class: 'isle', x: Math.min(x, 497), y: y + 24, 'text-anchor': 'middle' }, t); });
  el.append(land, ...sea, ...far, over);

  // 두 곳을 잇는 길. 맞히기 전에는 흐린 점선, open()을 부르면 길이 그려지고 그림이 오간다
  const road = (id, art, kind) => {
    const [from, to, both] = ROAD[id];
    const [a, b] = [from, to].map((k) => at(SPOT[k].slice(1, 3)));
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mid = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.18, (a[1] + b[1]) / 2 - Math.abs(b[0] - a[0]) * 0.18 - 14];
    const d = `M${a}Q${mid} ${b}`;
    const way = s('path', { class: 'way', d, pathLength: '1' });
    const pic = s('image', { href: `./art/${art}.webp`, width: 58, height: 58, visibility: 'hidden' });
    const g = s('g', { class: `road ${kind}` }, s('path', { class: 'guess', d }), way, pic, ...[from, to].flatMap((k) => { const [name, lon, lat, side] = SPOT[k]; const [x, y] = at([lon, lat]); return [s('circle', { cx: x, cy: y, r: 9 }), label(name, x, y, side)]; }));
    over.append(g);
    const put = (t) => { const p = way.getPointAtLength(way.getTotalLength() * t); pic.setAttribute('x', p.x - 29); pic.setAttribute('y', Math.max(-26, p.y - 34)); };
    return {
      focus: (on) => g.classList.toggle('past', !on),
      open(play) {
        if (g.classList.contains('open')) return;
        g.classList.add('open');
        if (!play || calm()) return;
        pic.setAttribute('visibility', 'visible');
        const t0 = performance.now();
        const trip = 900 + far * 3;
        const go = (now) => { // 한쪽으로만 보낸 이야기는 한 번, 서로 오간 이야기는 갔다가 돌아온다
          const t = Math.min((now - t0) / trip, both ? 2 : 1);
          if (!g.isConnected) return;
          put(t > 1 ? 2 - t : t);
          if (t < (both ? 2 : 1)) requestAnimationFrame(go); else setTimeout(() => pic.setAttribute('visibility', 'hidden'), 500);
        };
        requestAnimationFrame(go);
      },
    };
  };
  const pin = ([lon, lat, side], color, name, i) => {
    const [x, y] = at([lon, lat]);
    over.append(s('g', { class: 'pin', style: `--isle:${color};--d:${i * 0.45}s` }, s('path', { d: `M${x} ${y}c-5-12-17-17-17-31a17 17 0 0 1 34 0c0 14-12 19-17 31z` }), s('circle', { cx: x, cy: y - 31, r: 6 }), label(name, x + (side === 'l' ? -6 : 6), y - 28, side)));
  };
  return { el, road, pin };
}
