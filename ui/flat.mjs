// 3D를 못 그리는 기기에서 쓰는 그림 지역. world.mjs와 같은 함수 이름을 가진다.
// 그림 위의 이름표를 누르면 바로 그곳에 도착한다.
import { IDS, ISLANDS, isBroken, others, placeOf, waysFrom } from '../engine.mjs';
import { h, art, goodsArt, face, wait } from './dom.mjs';

const SPOTS = { workshop: [37, 34], dock: [82, 50], board: [50, 54], plot: [8, 50], truck: [20.5, 46], station: [66, 25] }; // 타는 곳(truck, station, dock)은 그 지역에 있는 것만 그린다. 할 일 꼬리표가 가장 길 때도 가리지 않는 자리
const SEATS = [[27, 60], [59, 40], [70, 66], [42, 76], [18, 78], [58, 82], [31, 46], [88, 74]];
const RUBBLE = { dock: [82, 50], workshop: [37, 34], road: [54, 64] };

export function createFlatWorld(canvas, { onReady } = {}) {
  const box = h('div.flat', { 'aria-label': '우리 지역 그림' });
  canvas.after(box);
  canvas.style.display = 'none';
  let me = 'A';
  let at = 'A';
  let g = null;
  let bubbles = {};
  let target = null;
  let input = true;
  let mode = 'player';
  let going = null; // 지금 걸어가는 곳
  const heard = { arrive: [] };
  const arrive = (id) => heard.arrive.forEach((fn) => fn({ target: id }));
  const sign = (id, [x, y], label, picture, cls = '') =>
    h('button.spot', {
      class: `${cls}${target === id ? ' aim' : ''}`, type: 'button', 'data-target': id, style: { left: `${x}%`, top: `${y}%` },
      onclick: () => input && arrive(id),
    }, picture, h('span', null, label));

  function draw() {
    box.replaceChildren();
    box.style.setProperty('--isle', ISLANDS[at].color);
    box.dataset.climate = (mode !== 'title' && g?.islands?.[at]?.climate) || 'mild'; // 그림 섬은 기후에 따라 빛깔만 달라진다
    if (!g || mode === 'title') return void box.append(art('scene-title', '', 'backdrop'));
    box.append(art(isBroken(g, at) ? 'scene-quake' : 'scene-play', '', 'backdrop'));
    if (at !== me) box.append(h('div.flat-name', null, ISLANDS[at].name));
    const land = g.islands[at];
    box.append(sign(`workshop:${at}`, SPOTS.workshop, placeOf(land.product).name, goodsArt(land.product, '')));
    for (const w of waysFrom(at)) box.append(sign(`${w.spot}:${at}`, SPOTS[w.spot], w.place, art(w.art)));
    if (at === me) box.append(sign(`board:${me}`, SPOTS.board, '게시판', art('ui-map')));
    if (at === me) box.append(sign(`plot:${me}`, SPOTS.plot, land.factories + land.labs ? `${placeOf(land.product).name} ${land.factories} · 연구소 ${land.labs}` : '빈터', art(land.factories ? placeOf(land.product).art : 'ui-lab')));
    land.residents.forEach((r, i) => {
      const mark = bubbles[r.id];
      box.append(sign(`resident:${r.id}`, SEATS[i], r.name, h('i.head', null, face(r.type, r.happy || mark === 'heart'), mark ? h('em', { class: `b-${mark}` }, mark === 'heart' ? '♥' : mark === 'need' ? '!' : mark === 'sad' ? '…' : '말') : null), 'who'));
    });
    if (isBroken(g, me)) for (const [k, xy] of Object.entries(RUBBLE)) if (!g.quake.found.includes(k)) box.append(sign(`spot:${me}:${k}`, xy, '살펴보기', art('ui-quake'), 'rubble'));
  }
  setTimeout(() => onReady?.(), 0);
  return {
    flat: true,
    setIsland(id) { me = at = id; draw(); },
    setState(state) { g = state; draw(); },
    setBubbles(map) { bubbles = map ?? {}; draw(); },
    setTarget(id) { target = id; draw(); },
    async walkTo(id) {
      if (going === id) return false;
      going = id;
      await wait(250);
      if (going !== id) return false;
      going = null;
      if (!input) return false;
      arrive(id);
      return true;
    },
    on(name, fn) { (heard[name] ??= []).push(fn); },
    // 달리는 장면은 없다. 길동무와의 이야기(o.ask)가 끝나면 바로 그 지역 그림으로 바뀐다
    async sail(from, to, o = {}) { o.onCue?.('go'); await o.ask; at = to; draw(); o.onCue?.('near'); await wait(900); o.onCue?.('end'); },
    async returnHome(o = {}) { at = me; draw(); o.onCue?.('go'); await wait(300); },
    async play() { await wait(500); },
    // 체험: 3D 장면 대신 특산물 그림을 크게 보여 주고 단추로만 센다
    async hands(kind, { icon, tell }) {
      const total = { shear: 12, pick: 8, lunch: 5, care: 5, pack: 4 }[kind];
      const steps = { lunch: ['rice', 'egg', 'cutlet', 'sausage', 'broccoli'].map((dish) => ({ dish })), care: ['heart', 'heart', 'head', 'foot', 'foot'].map((stage) => ({ stage })) }[kind];
      const card = h('div.flat-hands', null, goodsArt(g.islands[at].product, ''));
      let count = 0;
      box.append(card);
      tell({ count, total });
      return {
        total,
        close: () => card.remove(),
        step() {
          if (count >= total) return;
          tell({ count: ++count, total, ...steps?.[count - 1] });
          card.animate?.([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], 220);
          if (count === total) setTimeout(() => tell({ count, total, done: true }), 700);
        },
      };
    },
    view(next, { island } = {}) { mode = next; at = next === 'island' && island ? island : me; draw(); },
    screenOf(id) {
      const el = box.querySelector(`[data-target="${CSS.escape(id)}"]`);
      const r = el?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y, visible: true } : { x: 0, y: 0, visible: false };
    },
    setInput(on) { input = on; box.classList.toggle('still', !on); },
    pause(on) { box.classList.toggle('paused', !!on); },
    resize() {}, stats: () => ({ triangles: 0, calls: 0, fps: 60, look: 'flat' }), setLook() {},
    dispose() { box.remove(); canvas.style.display = ''; },
    neighbors: () => others(me), ids: IDS,
  };
}
