// 네 지역의 교류 지도. 학생 태블릿과 선생님 큰 화면이 함께 쓴다.
// 지평들(A)과 대관골(C)은 왼쪽에 한 땅으로 이어져 있고(위가 대관골), 목솜섬(B)과 서귤섬(D)은 오른쪽 바다에 떠 있다.
// 트럭은 땅 위 산길(지평들–대관골)과 바다 위 다리(목솜섬–서귤섬)로, 기차는 침목이 깔린 기찻길(지평들–목솜섬, 대관골–서귤섬)로 다닌다. 엇갈린 두 길은 뱃길이다.
//
//   const map = createTradeMap(el, { onPick: (지역) => … , onBeat: (몇 번째) => … });   el을 가득 채운다. 크기가 바뀌면 다시 자리를 잡는다
//   map.show(game, { mode, island, highlight, still, hold, turn });
//     mode 'flow'    그날 오간 물건과 사람이 길을 따라 흐른다. 하루가 진행 중이면 트럭이나 기차나 배가 다녀올 때마다 길이 생긴다
//     mode 'domino'  지진 난 지역이 멈추고 → 길이 끊기고 → 빈칸이 생기고 → 그날 행복해진 주민이 줄어든다. 1.2초에 하나씩. 세 지역끼리 다니는 길은 그대로다
//     mode 'makers'  island 한 곳의 주민을 누가 무엇으로 행복하게 했나
//     island         우리 지역(노란 테두리). makers에서는 들여다볼 지역
//     highlight      이 지역이 낀 길만 또렷하게. 하나 또는 여러 개
//     still          움직이지 않게(번호만). 기기가 '동작 줄이기'면 늘 이렇게 보인다
//     hold           도미노를 시작하기 전 모습으로 기다린다
//     turn           몇째 날을 볼지. 없으면 마지막 날
//   map.replay()  처음부터 다시 움직인다      map.destroy()
import { IDS, ISLANDS, LAND_LINK, WAYS, isBroken, pathsOf, ridesOf, wayOf } from '../engine.mjs';
import { DAY, josa } from '../ko.mjs';

const art = (name) => new URL(`../art/${name}.webp`, import.meta.url).href;
const picture = (id) => new URL(`./map/${LAND_LINK.includes(id) ? 'mainland' : 'island'}-${id}.webp`, import.meta.url).href;
const iconOf = (p) => art(`${p.as === 'person' ? 'person' : 'goods'}-${p.icon}`);
const unitOf = (p) => (p.as === 'person' ? '명' : '개');

// 그림의 크기와, 그 안에서 선착장 끝·행복한 주민 수를 놓을 곳(0~1)
// A와 C는 폭이 같은 두 장이다. C의 아랫변과 A의 윗변을 맞붙이면 한 땅이 된다.
const LAND = {
  A: { w: 640, h: 425, dock: [0.88, 0.75], heart: [0.3, 0.9] },
  B: { w: 500, h: 323, dock: [0.13, 0.83], heart: [0.66, 0.86] },
  C: { w: 640, h: 472, dock: [0.93, 0.93], heart: [0.2, 0.42] },
  D: { w: 490, h: 252, dock: [0.17, 0.86], heart: [0.62, 0.92] },
};
const ISLE = { w: 562, h: 621 }; // 섬 둘(B, D)의 크기를 정하는 잣대. 옛 지도와 같은 크기로 그린다
// 산길: 그림 속 흙길을 따라가는 점들. 대관골 통나무집 앞에서 지평들 가게 앞까지([지역, 그림 안 x, y])
const PASS = [['C', 0.5, 0.66], ['C', 0.33, 0.72], ['C', 0.48, 0.92], ['A', 0.6, 0.03], ['A', 0.46, 0.33], ['A', 0.55, 0.52]];
// 다리: 서귤섬 앞 모래밭에서 목솜섬 뒤 풀밭까지. 말풍선 자리(두 섬 사이 오른쪽)를 비켜 왼쪽으로 휜다
const SPAN = [['D', 0.29, 0.93], ['D', 0.19, 1.45], ['B', 0.16, -0.05], ['B', 0.17, 0.36]];
const SAG = { AB: 0.07, CD: 0.07 }; // 나란한 길은 줄처럼 조금 늘어진다
// 점들을 부드럽게 잇는 곡선(캣멀롬)을 잘게 나눈 점들
function smooth(pts, n = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push({ x: f('x'), y: f('y') });
    }
  }
  return [...out, pts.at(-1)];
}
const WAVES = [[0.5, 0.06], [0.46, 0.2], [0.55, 0.27], [0.5, 0.74], [0.45, 0.9], [0.56, 0.93], [0.03, 0.5], [0.13, 0.55], [0.3, 0.5], [0.72, 0.5], [0.88, 0.47], [0.97, 0.53]];
const BEAT = 1200;
const MARK = ['①', '②', '③', '④'];
// 멈춘 차례의 ② 번호표를 끊긴 길의 어디쯤에 얹을까(떠나는 곳 0 ~ 닿는 곳 1). 적지 않은 길은 한가운데
const SPOT = { AD: 0.55, DA: 0.4, CB: 0.7, BC: 0.36, DB: 0.8, BD: 0.2 };

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};
const h = (tag, cls, ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(...kids.filter((x) => x != null));
  return el;
};
const img = (src, cls = '', alt = '') => Object.assign(h('img', cls), { src, alt, draggable: false });

const STYLE = `
.tm{position:relative;width:100%;height:100%;overflow:hidden;border-radius:calc(var(--u)*14px);color:var(--ink,#24324a);font-size:var(--f);line-height:1.2;word-break:keep-all;-webkit-user-select:none;user-select:none;background:linear-gradient(#79bac7,#5cabb7 45%,#4796a3)}
.tm.free{height:auto;aspect-ratio:4/3}
.tm *{box-sizing:border-box}
.tm img{display:block;object-fit:contain;pointer-events:none}
.tm svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.tm .land{position:absolute;padding:0;border:0;background:none;font:inherit;color:inherit}
.tm .land>img{width:100%;height:100%;transition:filter .5s,opacity .5s}
.tm .land.joined>img{object-fit:fill}
.tm button.land{cursor:pointer}
.tm button.land:focus-visible{outline:3px solid #fff;outline-offset:2px;border-radius:1em}
.tm .stop>img{filter:grayscale(.85) brightness(.86)}
.tm .off>img{filter:grayscale(.55) brightness(.62)}
.tm .far>img{opacity:.72}
.tm .crack{position:absolute;width:calc(var(--u)*46px);height:calc(var(--u)*46px);transform:translate(-50%,-62%)}
.tm .hearts{position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;gap:.25em;padding:.18em .6em .18em .4em;border-radius:2em;background:#fff;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(16,58,72,.3)}
.tm .hearts,.tm .tag b,.tm .no,.tm .say{font-family:var(--font-round,inherit)}
.tm .hearts img{width:1.35em;height:1.35em}
.tm .hearts.none img{filter:grayscale(1) opacity(.4)}
.tm .faces{position:absolute;transform:translate(-50%,0);display:flex}
.tm .faces img{width:calc(var(--u)*52px);height:calc(var(--u)*52px);animation:tm-pop .5s var(--wait,0s) backwards}
.tm .tag{position:absolute;display:flex;align-items:center;gap:.3em .55em;padding:calc(var(--u)*4px) calc(var(--u)*8px) calc(var(--u)*4px) calc(var(--u)*24px);background:#fff;border-radius:calc(var(--u)*7px);box-shadow:0 2px 6px rgba(16,58,72,.3);font-weight:700;white-space:nowrap;overflow:hidden}
.tm .tag::before{content:"";position:absolute;left:0;top:0;bottom:0;width:calc(var(--u)*17px);background:radial-gradient(circle,#5aa9b5 calc(var(--u)*3.4px),var(--c) calc(var(--u)*4.2px))}
.tm .tag.mine{box-shadow:0 0 0 calc(var(--u)*3.5px) #ffd45c,0 2px 6px rgba(16,58,72,.3)}
.tm.two .tag{flex-wrap:wrap}
.tm.two .tag b{flex-basis:100%}
.tm .slots{display:flex;gap:calc(var(--u)*3px)}
.tm .slot{position:relative;width:var(--s);height:var(--s);border-radius:calc(var(--u)*5px);border:2px dashed #8a99ad;background:#edf3f7;display:grid;place-items:center}
.tm .slot img{width:88%;height:88%;opacity:0}
.tm .slot.on{border:2px solid var(--c);background:#fff;animation:tm-wait .01s var(--wait,0s) backwards}
.tm .slot.on img{opacity:1;animation:tm-pop .45s var(--wait,0s) backwards}
.tm .slot.lost{border-color:#c0392b;background:#fdecea;animation:tm-need .7s 2}
.tm .slot.lost::after{content:"③";position:absolute;color:#a32b1f;font-size:1.15em;line-height:1}
.tm .give{display:flex;align-items:center;gap:.35em;font-weight:400;overflow:hidden;text-overflow:ellipsis}
.tm .give img{width:var(--s);height:var(--s)}
.tm .no{position:absolute;margin:-.85em;display:grid;place-items:center;width:1.7em;height:1.7em;border-radius:50%;background:var(--bark-deep,#24324a);color:#fff;font-weight:700;box-shadow:0 0 0 2px #fff;animation:tm-pop .4s backwards}
.tm .hearts .no{position:static;margin:0 .1em 0 -.1em}
.tm .say{position:absolute;left:var(--sayx,50%);top:var(--mid);transform:translate(-50%,-50%);padding:.45em 1em;border-radius:.6em;background:var(--bark-deep,#24324a);color:#fff;font-weight:700;text-align:center;width:max-content;max-width:var(--sayw,62%);box-shadow:0 3px 10px rgba(16,58,72,.35);animation:tm-rise .35s}
.tm .say.high{left:auto;right:var(--sayr,2%);top:var(--high);transform:translate(0,-50%);padding:.45em .8em;max-width:min(var(--sayw,62%),10.2em);animation-name:tm-rise-r}
.tm .wave{fill:none;stroke:#fff;opacity:.4;stroke-linecap:round}
.tm .bed{fill:none;stroke:#fff;opacity:.88;stroke-linecap:round;stroke-linejoin:round;transition:opacity .5s}
.tm .dash{fill:none;stroke:var(--c);stroke-linejoin:round;animation:tm-flow .8s linear infinite;transition:stroke .5s,opacity .5s}
.tm .head{fill:var(--c);transition:fill .5s,opacity .5s}
.tm .new{animation:tm-in .5s 1.5s backwards}
.tm .dim{opacity:.16}
.tm .bed.cut{opacity:.2}
.tm .ties{fill:none;stroke:#7d5432;transition:opacity .5s}
.tm .ties.cut{opacity:.25}
.tm .lane.cut .dash{stroke:#5d6b7c;opacity:.4;animation:none}
.tm .lane.cut .head{fill:#5d6b7c;opacity:.4}
.tm .tok rect,.tm .tok circle{fill:#fff;stroke:var(--c)}
.tm.still .dash{animation:none}
@keyframes tm-flow{from{stroke-dashoffset:var(--run)}to{stroke-dashoffset:0}}
@keyframes tm-pop{0%{transform:scale(.2);opacity:0}65%{transform:scale(1.2);opacity:1}100%{transform:none}}
@keyframes tm-wait{from{border:2px dashed #8a99ad;background:#edf3f7}}
@keyframes tm-in{from{opacity:0}}
@keyframes tm-rise{from{opacity:0;transform:translate(-50%,-20%)}}
@keyframes tm-rise-r{from{opacity:0;transform:translate(0,-20%)}}
@keyframes tm-need{50%{box-shadow:0 0 0 calc(var(--u)*5px) rgba(192,57,43,.35)}}
@media (prefers-reduced-motion:reduce){.tm *,.tm *::before{animation:none!important;transition:none!important}}
`;
let count = 0;

// 그날 있었던 일만 추린다. turn이 없으면 진행 중인 날이나 마지막 날.
function dayOf(g, turn) {
  const live = g.step === 'turn' && (turn == null || turn === g.turn);
  const row = live ? null : turn == null ? g.history.at(-1) : g.history.find((r) => r.turn === turn);
  const at = live ? g.turn : (row?.turn ?? 0);
  const flows = [];
  for (const from of IDS) {
    for (const to of IDS) {
      const day = live ? g.islands : row?.islands;
      const n = Math.max(day?.[to].bought[from] ?? 0, day?.[from].served?.[to] ?? 0); // 가서 사 온 것과 손님이 와서 사 간 것
      if (from !== to && n > 0) flows.push({ from, to, n });
    }
  }
  return {
    at, live, flows,
    open: live ? g.trade : !!row?.trade,
    broken: live ? (IDS.find((id) => isBroken(g, id)) ?? null) : (row?.quake ?? null),
    happy: Object.fromEntries(IDS.map((id) => [id, g.islands[id].residents.filter((r) => r.happy && r.happy === at)])),
  };
}

// 지진 전날까지 한 번이라도 다닌 길. 도미노는 이 길이 끊기는 이야기다.
function roadsBefore(g) {
  const seen = new Map();
  for (const row of g.history) {
    if (row.quake) break;
    for (const to of IDS) for (const from of IDS) if (from !== to && row.islands[to].bought[from] > 0) seen.set(from + to, { from, to, n: 1 });
  }
  return [...seen.values()];
}

export function createTradeMap(el, { onPick, onBeat } = {}) {
  const uid = `tm${++count}`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = (cls) => s('g', { class: cls });
  const [waves, ties, beds, lanes, tokens, boats] = ['waves', 'ties-all', 'beds', 'lanes', 'tokens', 'boats'].map(layer);
  const round = s('circle', { r: 10 });
  const svg = s('svg', { 'aria-hidden': 'true' }, s('defs', {}, s('clipPath', { id: uid }, round)), waves, ties, beds, lanes, tokens, boats);
  const notes = h('div');
  const lands = Object.fromEntries(IDS.map((id) => {
    const node = h(onPick ? 'button' : 'div', LAND_LINK.includes(id) ? 'land joined' : 'land', img(picture(id)));
    if (onPick) {
      node.type = 'button';
      node.setAttribute('aria-label', `${ISLANDS[id].name} 자세히 보기`);
      node.onclick = () => onPick(id);
    }
    return [id, node];
  }));
  const hearts = Object.fromEntries(IDS.map((id) => [id, h('div', 'hearts', img(art('ui-heart')), h('span'))]));
  const tags = Object.fromEntries(IDS.map((id) => {
    const node = h('div', 'tag');
    node.style.setProperty('--c', ISLANDS[id].color);
    return [id, node];
  }));
  const root = h('div', 'tm', ...Object.values(lands), svg, ...Object.values(hearts), ...Object.values(tags), notes);
  root.setAttribute('role', onPick ? 'group' : 'img');
  // 따로 담아서, 학생 화면과 선생님 화면의 CSS에 같은 이름이 있어도 서로 건드리지 않는다
  const shell = h('div');
  shell.style.cssText = 'width:100%;height:100%';
  shell.attachShadow({ mode: 'open' }).append(Object.assign(document.createElement('style'), { textContent: STYLE }), root);
  el.append(shell);

  let geo = null;
  let want = null; // 마지막으로 부탁받은 { g, opt }
  let shown = ''; // 지금 그려 둔 것. 같은 것을 또 부탁하면 움직임을 끊지 않는다
  let stage = 4;
  let timer = null;
  let seen = null; // 여기까지의 트럭, 기차, 배는 이미 띄웠다
  const roads = new Map();

  // ── 자리 잡기 ─────────────────────────────────────────────────────
  function build() {
    if (!root.clientHeight && root.clientWidth) root.classList.add('free');
    const W = root.clientWidth;
    const H = root.clientHeight;
    if (W < 80 || H < 80) return false;
    if (geo?.W === W && geo.H === H) return true;
    const u = Math.min(W / 560, H / 420);
    const f = Math.max(16, 16.5 * u);
    const slot = Math.max(25, 28 * u);
    const pad = 8 * u;
    const two = W / 2 - 1.5 * pad < 4.4 * f + 4 * slot + 60 * u;
    const tagH = two ? f * 1.25 + slot + 15 * u : slot + 10 * u;
    const top = pad + tagH + 2 * u;
    // 섬 둘은 오른쪽에 옛 크기로, 이어진 땅은 왼쪽에 한 덩어리로(위가 대관골, 아래가 지평들) 놓는다
    const k = Math.min((W * 0.41) / ISLE.w, (H - 2 * tagH - 2 * pad - 44 * u) / ISLE.h);
    const km = Math.min((W * 0.43) / LAND.A.w, (H - 2 * top) / (LAND.A.h + LAND.C.h));
    const box = {};
    for (const id of ['B', 'D']) box[id] = { w: LAND[id].w * k, h: LAND[id].h * k };
    // 두 장이 틈 없이 맞닿도록 자리와 크기를 화소에 맞추고, 한 줄을 겹친다
    const [mx, mw, ch, ah] = [pad + 2 * u, LAND.A.w * km, LAND.C.h * km, LAND.A.h * km].map(Math.round);
    const cy = Math.round(top + (H - 2 * top - ch - ah) / 2);
    box.C = { x: mx, y: cy, w: mw, h: ch };
    box.A = { x: mx, y: cy + ch - 1, w: mw, h: ah };
    box.B.x = W - pad - box.B.w;
    box.D.x = W - pad - box.D.w - (box.B.w * (1 - LAND.B.dock[0]) - box.D.w * (1 - LAND.D.dock[0])) / 2;
    box.D.y = top + 9.5 * k;
    box.B.y = H - top - box.B.h;
    geo = { W, H, u, f, slot, k, box, docks: {} };
    const along = (list) => smooth(list.map(([id, x, y]) => ({ x: box[id].x + box[id].w * x, y: box[id].y + box[id].h * y })));
    geo.pass = along(PASS);
    geo.span = along(SPAN);
    root.style.setProperty('--u', u);
    root.style.setProperty('--f', `${f}px`);
    root.style.setProperty('--s', `${slot}px`);
    root.classList.toggle('two', two);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const id of IDS) {
      const b = box[id];
      geo.docks[id] = { x: b.x + b.w * LAND[id].dock[0], y: b.y + b.h * LAND[id].dock[1] };
      Object.assign(lands[id].style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
      // 넷째 박자에 번호가 붙어 넓어져도 지도 밖으로 나가지 않게 한다
      Object.assign(hearts[id].style, { left: `${Math.min(W - pad - 3 * f, Math.max(pad + 3 * f, b.x + b.w * LAND[id].heart[0]))}px`, top: `${Math.min(H - pad - tagH - f, Math.max(pad + tagH + f, b.y + b.h * LAND[id].heart[1]))}px` });
      const left = id === 'A' || id === 'C';
      tags[id].removeAttribute('style');
      tags[id].style.setProperty('--c', ISLANDS[id].color);
      Object.assign(tags[id].style, { height: `${tagH}px`, [two ? 'width' : 'maxWidth']: `${W / 2 - 1.5 * pad}px`, [left ? 'left' : 'right']: `${pad}px`, [id === 'C' || id === 'D' ? 'top' : 'bottom']: `${pad}px` });
    }
    // 말풍선은 땅을 가리지 않게 땅 오른쪽 바다 한가운데(두 섬 사이)에 둔다.
    // 멈춘 차례의 말풍선(.high)은 번호표를 가리지 않게 두 섬 사이 오른쪽 끝에 두 줄로 붙인다
    const sea = (mx + mw + W - pad) / 2;
    const mid = (box.D.y + box.D.h + box.B.y) / 2;
    root.style.setProperty('--sayx', `${sea}px`);
    root.style.setProperty('--sayw', `${2 * (W - pad - sea)}px`);
    root.style.setProperty('--sayr', `${pad}px`);
    root.style.setProperty('--mid', `${mid}px`);
    // 두 줄 말풍선(높이 글자 3.3개쯤)이 위로는 서귤섬의 하트, 아래로는 목솜섬과 다리의 번호표에 닿지 않는 높이
    const above = box.D.y + box.D.h * LAND.D.heart[1] + 2.95 * f;
    const below = geo.docks.D.y + 0.6 * (geo.docks.B.y - geo.docks.D.y) - 2.6 * f - 5;
    root.style.setProperty('--high', `${above > below ? (above + below) / 2 : Math.min(Math.max(mid, above), below)}px`);
    round.setAttribute('r', 14 * u);
    waves.replaceChildren(...WAVES.map(([x, y]) => s('path', { class: 'wave', 'stroke-width': 1.8 * u, d: `M${x * W - 13 * u} ${y * H}q${3.3 * u} ${-4 * u} ${6.5 * u} 0t${6.5 * u} 0t${6.5 * u} 0t${6.5 * u} 0` })));
    roads.forEach((r) => (r.bed.remove(), r.lane.remove(), r.ties?.remove()));
    roads.clear();
    boats.replaceChildren();
    shown = '';
    return true;
  }

  // 지평들과 대관골 사이의 산길, 목솜섬과 서귤섬 사이의 다리. 산길은 그림 속 흙길을 따라 휘고, 가는 트럭과 오는 트럭이 저마다 오른쪽으로 다닌다.
  // road()와 같은 모양({ len, at, full, line, head })을 돌려준다. deck: 다리 바닥의 가운데 줄(산길에는 없다)
  function pass(from) {
    const { u } = geo;
    const bridge = !LAND_LINK.includes(from);
    const list = bridge ? geo.span : geo.pass;
    const mid = from === (bridge ? SPAN : PASS)[0][0] ? list : [...list].reverse();
    const side = 4.4 * u;
    const pts = mid.map((p, i) => {
      const [a, b] = [mid[Math.max(0, i - 1)], mid[Math.min(mid.length - 1, i + 1)]];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: p.x - ((b.y - a.y) / d) * side, y: p.y + ((b.x - a.x) / d) * side };
    });
    const run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const len = run.at(-1);
    const at = (t) => {
      const far = Math.min(1, Math.max(0, t)) * len;
      let i = 1;
      while (i < run.length - 1 && run[i] < far) i++;
      const r = (far - run[i - 1]) / (run[i] - run[i - 1] || 1);
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * r, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * r };
    };
    const cut = (t0, t1) => [at(t0), ...pts.filter((_, i) => run[i] > t0 * len && run[i] < t1 * len), at(t1)].map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
    const t0 = (8 * u) / len;
    const t1 = 1 - (10 * u) / len;
    const tip = at(t1);
    const back = at(t1 - (13 * u) / len);
    const w = { x: -(tip.y - back.y) * 0.56, y: (tip.x - back.x) * 0.56 };
    return {
      len: len * (t1 - t0), at, thin: true, deck: bridge && `M${list.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`, full: cut(t0, t1), line: cut(t0, t1 - (9.5 * u) / len),
      head: `M${tip.x} ${tip.y}L${back.x + w.x} ${back.y + w.y}L${back.x - w.x} ${back.y - w.y}Z`,
    };
  }

  // 두 곳 사이의 뱃길이나 기찻길. 가는 것과 오는 것이 저마다 오른쪽으로 다녀서 두 줄이 된다.
  function road(from, to) {
    if (wayOf(from, to) === 'road') return pass(from);
    const { u, docks } = geo;
    const flip = IDS.indexOf(from) > IDS.indexOf(to);
    const [p, q] = [docks[from], docks[to]];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const right = { x: -(q.y - p.y) / len, y: (q.x - p.x) / len };
    const side = 6.6 * u;
    const sag = (SAG[flip ? to + from : from + to] ?? 0) * len;
    const move = (pt, n) => ({ x: pt.x + right.x * n, y: pt.y + right.y * n });
    const a = move(p, side);
    const b = move(q, side);
    const c = move({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + sag }, side);
    const at = (t) => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y });
    const cut = (t0, t1) => {
      const m = (x) => (1 - t0) * (1 - t1) * a[x] + ((1 - t0) * t1 + t0 * (1 - t1)) * c[x] + t0 * t1 * b[x];
      const [start, end] = [at(t0), at(t1)];
      return `M${start.x.toFixed(1)} ${start.y.toFixed(1)}Q${m('x').toFixed(1)} ${m('y').toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
    };
    const t0 = (20 * u) / len;
    const t1 = 1 - (22 * u) / len;
    const tip = at(t1);
    const back = at(t1 - (15 * u) / len);
    const w = { x: -(tip.y - back.y) * 0.56, y: (tip.x - back.x) * 0.56 };
    return {
      len: len * (t1 - t0), at, full: cut(t0, t1), line: cut(t0, t1 - (11 * u) / len),
      head: `M${tip.x} ${tip.y}L${back.x + w.x} ${back.y + w.y}L${back.x - w.x} ${back.y - w.y}Z`,
    };
  }

  // ── 그리기 ────────────────────────────────────────────────────────
  function drawRoads(list, look, fresh) {
    const { u } = geo;
    for (const [key, r] of roads) {
      if (list.some((f) => f.from + f.to === key)) continue;
      r.bed.remove();
      r.lane.remove();
      r.ties?.remove();
      roads.delete(key);
    }
    for (const f of list) {
      const key = f.from + f.to;
      let r = roads.get(key);
      if (!r) {
        const way = road(f.from, f.to);
        const run = 17 * Math.max(u, 0.8);
        r = {
          way,
          bed: s('path', { d: way.full, 'stroke-width': (way.thin ? 10.5 : 13) * u }), // 산길은 땅 그림을 덜 가리게 조금 가늘다
          lane: s('g', {}, s('path', { class: 'dash', d: way.line, 'stroke-width': way.thin ? Math.max(3.4, 4.6 * u) : Math.max(4, 5.4 * u), 'stroke-dasharray': `${(run * 10) / 17} ${(run * 7) / 17}` }), s('path', { class: 'head', d: way.head })),
        };
        r.lane.style.setProperty('--c', ISLANDS[f.from].color);
        r.lane.style.setProperty('--run', `${run}px`);
        if (wayOf(f.from, f.to) === 'rail') ties.append(r.ties = s('path', { d: way.full, 'stroke-width': 21 * u, 'stroke-dasharray': `${3.2 * u} ${6 * u}` })); // 길 밑에서 양쪽으로 삐져나온 침목
        if (way.deck) ties.append(r.ties = s('g', {}, ...[['#fff6e2', 31], ['#8a5c36', 26.5], ['#c9965c', 26.5, `${4.6 * u} ${1.2 * u}`]].map(([stroke, w, dash]) => s('path', { d: way.deck, stroke, 'stroke-width': w * u, 'stroke-dasharray': dash ?? 'none' })))); // 다리: 하얀 난간 두 줄 사이의 널빤지
        beds.append(r.bed);
        lanes.append(r.lane);
        roads.set(key, r);
        r.born = fresh ? ' new' : '';
      }
      r.bed.setAttribute('class', `bed ${look(f)}${r.born}`);
      r.lane.setAttribute('class', `lane ${look(f)}${r.born}`);
      r.ties?.setAttribute('class', `ties ${look(f)}${r.born}`);
    }
  }

  function tile(g, id, size) {
    const p = g.islands[id].product;
    const person = p.as === 'person';
    const r = size / 2;
    const node = s('g', { class: 'tok' },
      person ? s('circle', { r, 'stroke-width': size * 0.09 }) : s('rect', { x: -r, y: -r, width: size, height: size, rx: size * 0.16, 'stroke-width': size * 0.09 }),
      s('image', person
        ? { href: iconOf(p), x: -r * 0.9, y: -r * 0.86, width: r * 1.8, height: r * 2.3, preserveAspectRatio: 'xMidYMin meet', 'clip-path': `url(#${uid})` }
        : { href: iconOf(p), x: -r * 0.84, y: -r * 0.84, width: r * 1.68, height: r * 1.68 }));
    node.style.setProperty('--c', ISLANDS[id].color);
    return node;
  }

  // 지역이 차례로 보낸다. 한 번에 한 지역의 것만 움직여서 누가 보냈는지 눈으로 따라갈 수 있다.
  function drawTokens(g, list, still) {
    tokens.replaceChildren();
    const size = 31 * geo.u;
    round.setAttribute('r', size * 0.45);
    if (!list.length) return;
    const senders = IDS.filter((id) => list.some((f) => f.from === id));
    if (still) {
      for (const f of list) {
        const spot = roads.get(f.from + f.to).way.at(0.36);
        const t = tile(g, f.from, size);
        t.setAttribute('transform', `translate(${spot.x} ${spot.y})`);
        tokens.append(t);
      }
      return;
    }
    const travel = 1.8;
    const gap = (f) => (size * 1.12 * travel) / roads.get(f.from + f.to).way.len;
    const turn = travel + Math.max(...list.map((f) => (Math.min(f.n, 3) - 1) * gap(f))) + 0.35;
    const all = turn * senders.length;
    for (const f of list) {
      for (let i = 0; i < Math.min(f.n, 3); i++) {
        const a = (senders.indexOf(f.from) * turn + 0.05 + i * gap(f)) / all;
        const b = a + travel / all;
        const times = (list) => list.map((n) => Math.min(1, Math.max(0, n)).toFixed(4)).join(';');
        const loop = { dur: `${all}s`, repeatCount: 'indefinite' };
        const t = tile(g, f.from, size);
        t.setAttribute('opacity', 0);
        t.append(
          s('animateMotion', { ...loop, path: roads.get(f.from + f.to).way.full, calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: times([0, a, b, 1]) }),
          s('animate', { ...loop, attributeName: 'opacity', values: '0;0;1;1;0;0', keyTimes: times([0, a, a + 0.12 / all, b - 0.1 / all, b, 1]) }),
        );
        tokens.append(t);
      }
    }
    svg.setCurrentTime(0);
  }

  // 트럭이나 기차나 배가 이웃 지역에 다녀온다(우리 것을 싣고 가서 이웃 것을 싣고 온다). 산길에서는 트럭이 굽은 길을 따라간다.
  function sail(g, { island, to }) {
    const { u } = geo;
    const onRoad = wayOf(island, to) === 'road';
    const go = road(island, to).at;
    const come = road(to, island).at;
    const spot = (p) => `translate(${p.x}px,${p.y}px)`;
    const size = 50 * u;
    const ship = s('g', {}, s('image', { href: art(WAYS[wayOf(island, to)].art), x: -size / 2, y: -size * 0.62, width: size, height: size }));
    const [out, home] = [tile(g, island, 27 * u), tile(g, to, 27 * u)];
    for (const c of [out, home]) c.setAttribute('transform', `translate(0 ${-size * 0.72})`);
    const boat = s('g', {}, ship, out, home);
    boats.append(boat);
    const time = { duration: 3400, fill: 'both' };
    const n = onRoad ? 14 : 1; // 굽은 길은 여러 마디로 나누어 따라간다
    const leg = (path, t0, t1) => Array.from({ length: n + 1 }, (_, i) => ({ transform: spot(path(0.1 + (0.8 * i) / n)), opacity: 1, offset: t0 + ((t1 - t0) * i) / n }));
    boat.animate([
      { transform: spot(go(0.08)), opacity: 0 }, ...leg(go, 0.05, 0.44), ...leg(come, 0.54, 0.95), { transform: spot(come(0.92)), opacity: 0 },
    ], { ...time, easing: 'linear' }).finished.catch(() => {}).then(() => boat.remove());
    const west = (a, b) => (road(a, b).at(1).x < road(a, b).at(0).x - 2 ? 'scale(-1,1)' : 'none');
    ship.animate([{ transform: west(island, to), easing: 'steps(1,end)' }, { transform: west(to, island), offset: 0.49, easing: 'steps(1,end)' }, { transform: west(to, island) }], time);
    out.animate([{ opacity: 1, easing: 'steps(1,end)' }, { opacity: 0, offset: 0.49, easing: 'steps(1,end)' }, { opacity: 0 }], time);
    home.animate([{ opacity: 0, easing: 'steps(1,end)' }, { opacity: 1, offset: 0.49, easing: 'steps(1,end)' }, { opacity: 1 }], time);
  }

  // 지역 이름과 네 칸. 칸은 늘 같은 차례라서 어느 칸이 비었는지 지역끼리 견줄 수 있다.
  function drawTag(g, id, have, { mine = false, lost = null, wait = () => 0, give = null } = {}) {
    const tag = tags[id];
    tag.classList.toggle('mine', mine);
    if (give) {
      const p = g.islands[id].product;
      tag.replaceChildren(h('b', '', ISLANDS[id].name), h('span', 'give', img(iconOf(p)), `${p.name} ${give}${unitOf(p)}`));
      tag.dataset.look = 'give';
      return;
    }
    if (tag.dataset.look !== 'slots') {
      tag.dataset.look = 'slots';
      tag.replaceChildren(h('b', '', ISLANDS[id].name), h('span', 'slots', ...IDS.map((k) => {
        const slot = h('span', 'slot', img(iconOf(g.islands[k].product)));
        slot.style.setProperty('--c', ISLANDS[k].color);
        return slot;
      })));
    }
    [...tag.lastChild.children].forEach((slot, i) => {
      const k = IDS[i];
      const src = iconOf(g.islands[k].product);
      if (slot.firstChild.src !== src) slot.firstChild.src = src;
      if (!slot.classList.contains('on')) slot.style.setProperty('--wait', `${wait(k)}s`);
      slot.classList.toggle('on', !!have[k]);
      slot.classList.toggle('lost', lost === k);
    });
  }
  function drawHearts(id, n, mark) {
    hearts[id].querySelector('.no')?.remove();
    if (mark) hearts[id].prepend(h('span', 'no', mark));
    hearts[id].lastChild.textContent = `${n}명`;
    hearts[id].classList.toggle('none', !n);
  }
  const badge = (n, x, y) => {
    const b = h('span', 'no', MARK[n - 1]);
    Object.assign(b.style, { left: `${x}px`, top: `${y}px` });
    return b;
  };

  function paint() {
    if (!want || !build()) return;
    const { g, opt } = want;
    const still = !!opt.still || calm.matches;
    root.classList.toggle('still', still);
    const day = dayOf(g, opt.turn);
    const domino = opt.mode === 'domino';
    const focus = opt.mode === 'makers' ? (opt.island ?? 'A') : null;
    const near = [opt.highlight ?? []].flat();
    const flows = domino ? roadsBefore(g) : focus ? day.flows.filter((f) => f.to === focus) : day.flows;
    const q = domino ? g.quake?.island : null;

    const key = JSON.stringify([opt.mode, opt.island, near, still, day.at, day.live, day.broken, flows, stage, IDS.map((id) => day.happy[id].length), g.quake?.fixed]);
    const trips = day.live ? g.events.filter((e) => e.type === 'trade' && e.turn === g.turn) : [];
    const news = seen == null || !day.live ? [] : trips.filter((e) => e.n > seen);
    seen = day.live ? (trips.at(-1)?.n ?? seen ?? 0) : null;
    if (key === shown) return;
    const again = shown.startsWith(JSON.stringify([opt.mode, opt.island]).slice(0, -1)); // 같은 화면에서 자료만 바뀌었나
    shown = key;

    const cut = (f) => domino && stage >= 2 && (f.from === q || f.to === q);
    // 세 지역끼리는 지진 난 날에도 길이 열려 있다. 끊긴 길은 지진 난 지역의 길뿐이다
    const look = (f) => (cut(f) ? 'cut' : near.length && !near.includes(f.from) && !near.includes(f.to) ? 'dim' : '');
    drawRoads(flows, look, news.length > 0 && !still);
    const order = focus ? IDS.filter((id) => flows.some((f) => f.from === id)) : [];

    for (const id of IDS) {
      const stopped = domino ? stage >= 1 && id === q : day.broken === id;
      lands[id].className = `land${LAND_LINK.includes(id) ? ' joined' : ''}${domino && stage >= 4 && id === q ? ' off' : ''}${stopped ? ' stop' : ''}${focus && focus !== id ? ' far' : ''}`;
      const have = Object.fromEntries(IDS.map((k) => [k, k === id ? !stopped : flows.some((f) => f.to === id && f.from === k && !cut(f))]));
      const wait = (k) => (focus ? 0.5 + (k === id ? 0 : order.indexOf(k) + 1) * 0.7 : news.some((e) => e.island === id && e.to === k) ? 2.9 : 0);
      drawTag(g, id, have, {
        mine: (opt.island ?? null) === id, wait: still ? undefined : wait,
        lost: domino && stage >= 3 && id !== q ? q : null,
        give: focus && focus !== id ? (flows.find((f) => f.from === id)?.n ?? 0) : null,
      });
      const n = domino && stage < 4 ? null : day.happy[id].length;
      hearts[id].hidden = n == null || (focus && focus !== id) || !day.at;
      hearts[id].style.display = hearts[id].hidden ? 'none' : '';
      if (n != null) drawHearts(id, n, domino ? MARK[3] : null);
    }

    if (!day.live && !domino) drawTokens(g, flows.filter((f) => !look(f)), still);
    else if (domino && stage < 2) drawTokens(g, flows, still);
    else tokens.replaceChildren();
    if (!still) news.slice(-6).forEach((e) => sail(g, e));

    // 말과 번호
    const list = [];
    const { u, box, docks } = geo;
    if (q && stage >= 1) list.push(at(img(art('ui-quake'), 'crack'), docks[q]));
    if (!domino && day.broken) list.push(at(img(art('ui-quake'), 'crack'), docks[day.broken]));
    if (domino && q) {
      if (stage >= 1) list.push(badge(1, docks[q].x, docks[q].y - 44 * u));
      if (stage >= 2) {
        for (const f of flows.filter((x) => x.from === q)) {
          // 대각선 둘(지평들–서귤섬, 대관골–목솜섬)은 땅 가까이에서 엇갈린다. 번호를 섬 쪽으로 비켜 놓아 끊긴 길에만 얹는다.
          // 두 섬 사이 다리와 지평들–서귤섬 길은 말풍선 자리 곁을 지나므로 번호를 말풍선 아래·왼쪽으로 비킨다
          const c = roads.get(f.from + f.to).way.at(SPOT[f.from + f.to] ?? 0.5);
          list.push(badge(2, c.x, c.y));
        }
      }
      const say = ['', `${josa(pathsOf(q), '이')} 끊겼어요`, `${josa(ridesOf(q), '이')} 다닐 수 없어요`, '빈칸이 생겼어요', `오늘은 ${IDS.reduce((n, id) => n + day.happy[id].length, 0)}명만 행복해졌어요`][stage];
      if (say) list.push(h('div', 'say high', `${MARK[stage - 1]} ${say}`));
    } else if (!flows.length && day.at) {
      const say = focus ? '이날은 들어온 것이 없어요' : !day.open ? '아직 탈것이 없어서 아무것도 오가지 못했어요' : day.live ? '' : '아무것도 오가지 못했어요';
      if (say) list.push(h('div', 'say', say));
    }
    if (focus && day.happy[focus].length) {
      const faces = h('div', 'faces', ...day.happy[focus].slice(0, 5).map((r) => img(art(`face-${r.type}-happy`), '', r.name)));
      if (!still) faces.style.setProperty('--wait', `${0.9 + (order.length + 1) * 0.7}s`);
      Object.assign(faces.style, { left: `${box[focus].x + box[focus].w / 2}px`, top: `${box[focus].y + box[focus].h * 0.3}px` });
      list.push(faces);
    }
    notes.replaceChildren(...list);
    if (!again || !day.live) describe(g, day, domino ? q : null);
  }
  const at = (node, { x, y }) => Object.assign(node, { style: `left:${x}px;top:${y}px` });

  // 화면을 못 보는 사람에게 읽어 줄 말
  function describe(g, day, q) {
    const lines = IDS.map((id) => {
      const got = day.flows.filter((f) => f.to === id).map((f) => `${g.islands[f.from].product.name} ${f.n}${unitOf(g.islands[f.from].product)}`);
      return `${ISLANDS[id].name}: ${got.length ? `${got.join(', ')} 받음` : '받은 것 없음'}, 행복해진 주민 ${day.happy[id].length}명.`;
    });
    root.setAttribute('aria-label', `${DAY[day.at] ?? ''} 교류 지도. ${q ? `${josa(ISLANDS[q].name, '이')} 멈추자 이웃 지역 주민도 기다려야 했어요. ` : ''}${lines.join(' ')}`);
  }

  function run() {
    clearInterval(timer);
    timer = null;
    const { mode, hold, still } = want?.opt ?? {};
    const go = (n) => {
      stage = n;
      paint();
      if (mode === 'domino') onBeat?.(n);
    };
    if (mode !== 'domino' || still || calm.matches) return go(mode === 'domino' && hold ? 0 : 4);
    go(0);
    if (hold) return;
    timer = setInterval(() => {
      if (stage >= 3) clearInterval(timer);
      go(stage + 1);
    }, BEAT);
  }

  const size = new ResizeObserver(() => paint());
  size.observe(root);
  return {
    el: root,
    show(g, opt = {}) {
      const before = want;
      want = { g, opt: { mode: 'flow', ...opt } };
      if (want.opt.mode === 'domino' && (before?.opt.mode !== 'domino' || !!before.opt.still !== !!want.opt.still || !!before.opt.hold !== !!want.opt.hold)) run();
      else {
        if (want.opt.mode !== 'domino') {
          clearInterval(timer);
          stage = 4;
        }
        paint();
      }
    },
    replay() {
      shown = '';
      for (const tag of Object.values(tags)) tag.dataset.look = '';
      run();
    },
    destroy() {
      clearInterval(timer);
      size.disconnect();
      shell.remove();
    },
  };
}
