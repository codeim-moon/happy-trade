// 지을 때마다 1차시처럼 주민의 생각을 먼저 듣고, 몇 명이 바라는지와 값을 견주어 고른다(12/30 선생님: 합리적 선택을 복습하듯이).
// 주민의 생각은 지금 상태에서 나온다. 아직 못 웃은 주민은 일터를, 이미 웃은 주민은 연구소를, 이웃 것이 여러 가지 필요한데 동전이 모자랄 주민은 모아 두기를 바란다.
import { RULES, labPrice, placeOf } from '../engine.mjs';
import { josa } from '../ko.mjs';
import { h, art, face, goodsArt, priceTag } from './dom.mjs';
import { talk, closeDialog } from './dialog.mjs';
import { canFactory, canLab, labFull } from './quests.mjs';
import { DURI } from './ride.mjs';
import { sound } from './sound.mjs';

const ASKED = 4;
export function opinions(g, id) {
  const l = g.islands[id];
  const open = l.factories < RULES.factoryMax;
  const lab = !labFull(l);
  const after = l.coins - RULES.factory; // 일터를 짓고 남는 동전
  const waiting = l.residents.filter((r) => !r.happy);
  const smiled = l.residents.filter((r) => r.happy);
  const mind = (r) => {
    if (r.happy) return lab ? 'lab' : open ? 'factory' : 'save';
    const buy = r.needs.filter((k) => k !== id).length;
    if (buy > 1 && after < buy) return 'save';
    return open ? 'factory' : lab ? 'lab' : 'save';
  };
  // 기다리는 주민 셋과 이미 웃은 주민 하나. 모자라면 다른 쪽에서 채운다
  const list = [...waiting.slice(0, ASKED - Math.min(1, smiled.length)), ...smiled].slice(0, ASKED);
  return list.map((r) => ({ r, want: mind(r) }));
}

export async function askBuild(ctx, still) {
  const g = ctx.game();
  const id = ctx.me.island;
  const l = g.islands[id];
  const p = l.product;
  const person = p.as === 'person';
  const place = placeOf(p);
  const list = opinions(g, id);
  const NAME = { factory: place.name, lab: '연구소', save: '모아 두기' };
  const ART = { factory: place.art, lab: 'ui-lab', save: 'ui-coin' };
  const SAY = {
    factory: (r, again) => (again ? `저도 ${josa(p.name, '을')} 기다려요. ${josa(place.name, '이')} 하나 더 있으면 ${person ? '더 많이 와 줄' : '더 많이 만들'} 거예요!` : `하루에 ${josa(p.name, '이')} ${person ? '몇 명뿐' : '몇 개뿐'}이라 제 차례가 안 와요. ${josa(place.name, '을')} 더 지어 주세요!`),
    lab: (r, again) => again ? `저도 연구소가 좋아요. ${person ? '솜씨가' : '물건이'} 좋아지면 손님도 더 기뻐할 거예요!` : `저는 벌써 웃었어요! 연구소를 지으면 ${person ? '솜씨가' : '물건이'} 더 좋아져서 손님이 동전을 더 낼 거예요.`,
    save: (r, again) => { // 주민마다 필요한 것이 다르니 그 이름으로 말한다
      const [a, b] = r.needs.filter((k) => k !== id).map((k) => g.islands[k].product.name);
      return b ? `저는 ${josa(a, '과')} ${josa(b, '이')} 필요해요. ${again ? '사 오려면 동전이 있어야 해요!' : '살 동전을 남겨 주세요!'}` : '이웃 마을 것을 사려면 동전이 있어야 해요. 조금 남겨 주세요!';
    },
  };
  // ① 한 명씩 눌러서 듣는다
  const next = h('button.pick.main', { type: 'button', hidden: true, onclick: () => closeDialog('ok') }, '이제 정해 볼게요!');
  let heard = 0;
  const say = h('p.opsay', { role: 'status' }, '주민을 눌러서 생각을 들어 보세요.');
  const cards = h('div.opfolk', null, list.map(({ r, want }, i) => {
    const again = list.slice(0, i).some((x) => x.want === want); // 앞사람과 같은 생각이면 다르게 말한다
    const b = h('button.pick', { type: 'button', onclick: () => {
      sound('tap');
      say.replaceChildren(h('b', null, r.name), ` “${SAY[want](r, again)}”`);
      if (b.classList.contains('on')) return;
      b.classList.add('on');
      b.querySelector('.opwish').replaceChildren(art(ART[want], NAME[want]));
      if ((heard += 1) === list.length) { next.hidden = false; sound('great'); }
    } }, h('span.opwish', null, '?'), face(r.type, !!r.happy), h('b', null, r.name));
    return b;
  }));
  if ((await talk({ who: DURI, text: `촌장님, 빈터에 무엇을 지을까? 주민 ${list.length}명의 생각을 먼저 들어 보자!`, body: h('div.opinions', null, cards, say, next), choices: [], wide: true })) !== 'ok' || !still()) return null;
  // ② 바라는 주민 수와 값과 좋아지는 점을 견주어 고른다
  const fans = (k) => h('span.opfans', { role: 'img', 'aria-label': `바라는 주민 ${list.filter((x) => x.want === k).length}명` }, list.filter((x) => x.want === k).map((x) => face(x.r.type, true)), h('i', null, `${list.filter((x) => x.want === k).length}명이 바라요`));
  const plus = (pic) => h('span.plus', null, pic, h('b', null, '+1'));
  const coin = () => art('ui-coin', '', 'coin');
  const card = (k, price, gain, why) => h('span.opcard', null, price ? priceTag(price) : null, fans(k), h('span.gains', null, gain), h('small', null, why));
  const lack = (price) => `동전이 ${price - l.coins}개 모자라요`;
  const what = await talk({
    who: DURI, text: `우리 동전은 ${l.coins}개야. 바라는 주민 수와 값을 비교해 보자. 무엇을 지을까요?`, wide: true, lock: 350,
    choices: [
      { value: 'factory', label: place.name, art: place.art, off: !canFactory(l), me: `${josa(place.name, '을')} 짓자!`,
        sub: card('factory', RULES.factory, [plus(goodsArt(p, '')), plus(coin())], l.factories >= RULES.factoryMax ? '더 지을 수 없어요' : l.coins < RULES.factory ? lack(RULES.factory) : person ? `${josa(p.name, '이')} 1명씩 더 생겨요. 동전이 더 많이 들어와요.` : `${josa(p.name, '을')} 1개씩 더 만들어요. 동전이 더 많이 들어와요.`) },
      { value: 'lab', label: '연구소', art: 'ui-lab', off: !canLab(g, l), me: '연구소를 짓자!',
        sub: card('lab', labPrice(g), [plus(coin())], labFull(l) ? '더 지을 수 없어요' : l.coins < labPrice(g) ? lack(labPrice(g)) : `${josa(p.name, '이')} 더 좋아져요. 손님이 동전을 1개씩 더 내요.`) },
      { value: 'save', label: '모아 두기', art: 'ui-coin', me: '이번에는 모아 두자!', sub: card('save', 0, [], '동전을 남겨서 내일 써요.') },
    ],
  });
  if (!what || !still()) return null;
  // ③ 왜 골랐는지 한 번 말한다. 까닭이 없으면 주민의 생각을 다시 떠올린다
  const n = list.filter((x) => x.want === what).length;
  const no = [];
  for (;;) {
    const why = await talk({
      who: DURI, text: no.length ? '음~ 주민들이 왜 바랐는지 다시 떠올려 볼까? 무엇을 보고 정했어?' : `${NAME[what]}! 왜 그렇게 정했어?`, close: false, lock: 350,
      choices: [['look', '그냥 마음에 들어서'], ...(n ? [['many', `바라는 주민이 ${n}명 있어서`]] : []), ['need', what === 'save' ? '내일 쓸 동전이 꼭 필요해서' : '우리 마을에 지금 꼭 필요해서']].map(([value, label]) => ({ value, label, off: no.includes(value), mood: value === 'look' ? 'calm' : 'happy' })),
    });
    if (!still()) return null;
    if (why !== 'look') return what;
    no.push(why);
  }
}
