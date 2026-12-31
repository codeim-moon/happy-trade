// 짓기. 셋째 날 아침에는 목수 아저씨와 ① 왜 한 곳 더 필요한지 만화로 보고 ② 손으로 지어 보고 ③ 지으면 무엇이 좋은지 만화로 견준다(12/30 선생님).
// 해 보기일 뿐이라 동전과 상자는 바뀌지 않는다. 숫자는 규칙(일터 한 곳은 지역마다 하나씩, 연구소는 손님이 내는 동전 하나 더)에서 읽는다.
// 진짜로 지을 때도(ui/explore.mjs의 plot) buildByHand로 직접 짓는다.
import { placeOf, sellPrice } from '../engine.mjs';
import { josa } from '../ko.mjs';
import { h, art } from './dom.mjs';
import { talk, todoBox, closeDialog } from './dialog.mjs';
import { comic } from './comic.mjs';
import { carry } from './drag.mjs';
import { BUILDER } from '../story.mjs';
import { sound } from './sound.mjs';
import { strike } from './hit.mjs';

const PARTS = [['roof', '지붕'], ['wall', '벽'], ['base', '바닥']];
// 다 지은 그림을 가로로 세 토막 낸다. 빈터에는 옅은 밑그림이 있고, 놓은 토막만 또렷해진다
const site = (pic) => h('span.site', null, art(pic, '', 'plan'), PARTS.map(([id]) => art(pic, '', `part ${id}`)));

// 바닥·벽·지붕을 끌어다 놓고 망치로 세 번 두드린다. 다 지으면 true, 화면을 떠났으면 false
export async function buildByHand({ who = BUILDER, pic, name, still = () => true }) {
  const plot = site(pic);
  const laid = await carry({ who, text: `자, 촌장님이 직접 지어 보세요! ${josa(name, '이')} 될 거예요.`, close: false }, {
    cls: 'buildset', hint: '바닥, 벽, 지붕을 끌어서 빈터에 놓아요',
    things: [...PARTS].reverse().map(([id, label]) => ({ id, label, pic: h('span', { class: `slice ${id}` }, art(pic, '')) })),
    boxes: [{ id: 'site', label: '빈터', pic: plot }],
    onPut: (t) => { plot.classList.add(t.id); sound('hit', plot.classList.length); },
  });
  if (!laid || !still()) return false;
  return (await hammerUp({ who, pic, text: '튼튼해지게 망치로 세 번 두드려요!' })) && still();
}

// 망치로 세 번 두드린다. grow면 옅은 밑그림에서 한 번 칠 때마다 바닥·벽·지붕이 올라온다(1차시 첫 건물)
export async function hammerUp({ who, pic, text, grow = false, onHit }) {
  const HITS = 3;
  let hits = 0;
  const house = site(pic);
  if (!grow) house.classList.add('base', 'wall', 'roof');
  const count = h('small', null, `${HITS}번 남았어요`);
  const hammer = h('button.pick.hammer', { type: 'button', onclick: () => {
    const n = ++hits;
    const last = n === HITS;
    hammer.disabled = last;
    onHit?.(n);
    strike(hammer.querySelector('img'), house, { last, contact: () => { // 망치가 닿는 순간
      sound(last ? 'slam' : 'thud');
      sound('hit', n * 2);
      if (grow) house.classList.add(['base', 'wall', 'roof'][n - 1]);
      count.textContent = last ? '다 지었어요!' : `${HITS - n}번 남았어요`;
      if (!last) return;
      setTimeout(() => { house.classList.add('done'); sound('rise'); }, 330); // 눌렸다가 펴진 다음에 기뻐한다
      setTimeout(() => hammer.isConnected && closeDialog(), 1500);
    } });
  } }, art('ui-hammer'), h('span', null, h('b', null, '뚝딱!'), count));
  await talk({ who, text, body: h('div.hammering', null, house, hammer), choices: [], close: false });
  return hits >= HITS;
}

const NEIGHBORS = ['granny', 'boy'];
export async function buildTry(ctx, still) {
  const g = ctx.game();
  const { product: p } = g.islands[ctx.me.island];
  const place = placeOf(p);
  const person = p.as === 'person';
  const thing = `${person ? 'person' : 'goods'}-${p.icon}`;
  const one = person ? '한 명' : '하나';
  const two = person ? '두 명' : '두 개';
  const coin = sellPrice(g, ctx.me.island);
  const houses = (n) => Array.from({ length: n }, () => ({ art: place.art }));
  const things = (n) => Array.from({ length: n }, () => ({ art: thing }));
  const folk = (n) => NEIGHBORS.map((f, i) => ({ fig: `${f}-${i < n ? 'happy' : 'sad'}`, ...(i < n ? { hold: { art: thing } } : { wish: thing }) }));
  // 일터가 n곳일 때 이웃 마을 하나에 생기는 일
  const day = (n) => ({ bg: 'town', num: [n, '명'], folk: folk(n), cap: n === 1 ? `한 곳일 때: ${josa(p.name, '이')} ${one}만 가서 주민 한 명이 기다려요.` : `두 곳일 때: ${josa(p.name, '이')} ${two} 가서 주민 두 명이 모두 웃어요.` });
  const gift = (n, lab) => ({ bg: lab ? 'work' : 'town', folk: [...(lab ? [{ art: 'ui-lab' }] : []), { art: thing, coins: n }, { fig: `grandpa-${lab ? 'happy' : 'calm'}` }], num: [n, '개'], cap: lab ? `연구소가 있으면: 솜씨가 더 좋아져서 손님이 동전 ${n}개를 내요.` : `연구소가 없으면: 손님이 동전 ${n}개를 내요.` });
  const film = (...cuts) => comic(cuts, cuts.map((c) => c.cap).join(' ')).el;
  const say = async (text, label, body) => {
    const ok = await talk({ who: BUILDER, text, body, wide: !!body, choices: [{ label, value: true, tone: 'main' }], close: false, lock: 350 });
    return ok && still();
  };
  const ask = async (text, body, picks, right, again) => {
    const no = [];
    for (;;) {
      const v = await talk({ who: BUILDER, text: no.length ? again : text, body: body(), wide: true, choices: picks.map(([value, label]) => ({ value, label, off: no.includes(value), mood: value === right ? 'happy' : 'calm' })), close: false, lock: 350 });
      if (!still()) return false;
      if (v === right) { sound('great'); return true; }
      no.push(v);
    }
  };
  return await say(`촌장님~ 큰일이에요! 이웃 마을에서 ${josa(p.name, '이')} 모자라대요.`, '그래서 모자라는군요!', film(
    { bg: 'town', folk: [...houses(1), ...things(1)], cap: `${josa(place.name, '이')} 한 곳이라 이웃 마을마다 ${person ? `${josa(p.name, '이')} 한 명씩만 갈` : '하나씩만 보낼'} 수 있어요.` },
    { bg: 'dusk', folk: folk(1), cap: '그런데 기다리는 주민은 두 명이에요.' },
  ))
    && await say(`${josa(place.name, '이')} 한 곳 더 있으면 어떨까요? 시험 삼아 함께 지어 봐요!`, '제가 지어 볼게요!', film({ bg: 'town', folk: [...houses(1), { art: place.art, ghost: true }], cap: '빈터에 한 곳 더 지으면?' }))
    && await buildByHand({ pic: place.art, name: place.name, still })
    && await ask('촌장님이 지었어요! 한 곳 더 지으니 무엇이 좋아졌나요?', () => film(day(1), day(2)), [['same', '달라진 것이 없어요'], ['more', person ? '더 많은 사람을 도울 수 있어요' : '더 많이 만들어 보낼 수 있어요'], ['less', '웃는 주민이 줄었어요']], 'more', '두 그림에서 웃는 주민을 세어 볼까요?')
    && await ask('맞아요! 짓는 것이 하나 더 있어요. 연구소를 지으면 무엇이 좋아질까요?', () => film(gift(coin, false), gift(coin + 1, true)), [['gift', '손님이 동전을 더 많이 내요'], ['many', '일터가 하나 더 생겨요'], ['same', '달라지는 것이 없어요']], 'gift', '두 그림에서 동전을 세어 볼까요?')
    && await talk({ who: BUILDER, text: `딱 맞아요! ${josa(place.name, '은')} 더 많이, 연구소는 더 좋게예요. 진짜로 무엇을 지을지는 촌장님이 정하세요!`, body: todoBox('부탁을 들어주고, 동전이 모이면 빈터에 지어요'), choices: [{ label: '잘 골라 볼게요!', value: true, tone: 'main' }], close: false });
}
