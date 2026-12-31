// 둘째 날을 여는 고민. 바로 이웃 마을로 보내지 않고, ① 필요한 것은 여러 가지인데 우리는 한 가지만 만든다는 것을 보고
// ② 어떻게 채울지 아이가 고른 다음 ③ 뱃사공 할아버지에게서 동전이 왜 필요한지 알아낸다(12/30 선생님).
import { IDS, ISLANDS, placeOf, ridesOf } from '../engine.mjs';
import { josa } from '../ko.mjs';
import { h, face, goodsArt, coins } from './dom.mjs';
import { talk, todoBox } from './dialog.mjs';
import { comic } from './comic.mjs';
import { RIDER } from '../story.mjs';
import { sound } from './sound.mjs';
import { DURI } from './ride.mjs';

const NUM = ['', '한', '두', '세', '네'];

export async function worry(ctx, still) {
  const g = ctx.game();
  const id = ctx.me.island;
  const l = g.islands[id];
  const p = l.product;
  const person = p.as === 'person';
  const pic = (k) => `${g.islands[k].product.as === 'person' ? 'person' : 'goods'}-${g.islands[k].product.icon}`;
  const r = [...l.residents].sort((a, b) => b.needs.length - a.needs.length)[0];
  const lack = r.needs.filter((k) => k !== id);
  const sad = { fig: `${r.type}-sad` };
  const missing = { bg: 'dusk', cloud: { arts: r.needs.map(pic), no: lack.map(pic) }, folk: [sad], cap: `그래서 ${NUM[lack.length]} 가지가 모자라요.` };
  const film = (...cuts) => comic(cuts, cuts.map((c) => c.cap).join(' ')).el;
  const say = async (who, text, label, body) => (await talk({ who, text, body, wide: !!body, choices: [{ label, value: true, tone: 'main' }], close: false, lock: 350 })) && still();
  // 고른 답마다 되묻고, 맞는 답이 나올 때까지 이어 묻는다
  const ask = async (who, text, picks, body) => {
    const no = [];
    for (;;) {
      const v = await talk({ who, text: no.length ? picks.find((x) => x[0] === no.at(-1))[2] : text, body: body?.(), wide: true, choices: picks.map(([value, label, back]) => ({ value, label, off: no.includes(value), mood: back ? 'calm' : 'happy' })), close: false, lock: 350 });
      if (!still()) return false;
      if (!picks.find((x) => x[0] === v)[2]) { sound('great'); return true; }
      no.push(v);
    }
  };
  const step = (cap, ...pics) => h('figure', null, h('span', null, pics), h('figcaption', null, cap));
  const arrow = () => h('i.arrow', { 'aria-hidden': 'true' });
  const coinway = () => h('div.heartway.coinway', null,
    step(person ? '이웃을 도와줘요' : '이웃에게 팔아요', goodsArt(p, '')), arrow(), step('동전을 벌어요', coins(1)), arrow(),
    step('이웃 것을 구해 와요', goodsArt(g.islands[lack[0]].product, '')), arrow(), step('주민이 웃어요', face(r.type, true)));

  return await say({ ...DURI, happy: false }, '촌장님, 큰일이야! 필요한 것은 여러 가지인데 우리 마을은 한 가지밖에 못 만들어.', '그러면 어떻게 하지?', film(
    { bg: 'town', cloud: { arts: r.needs.map(pic) }, folk: [sad], cap: `${r.name}에게는 ${NUM[r.needs.length]} 가지가 필요해요.` },
    { bg: 'work', folk: [{ art: placeOf(p).art }, { art: pic(id) }], cap: person ? `그런데 우리 마을에서 도와줄 수 있는 사람은 ${p.name}뿐이에요.` : `그런데 우리 마을이 만드는 것은 ${p.name} 한 가지뿐이에요.` },
    missing,
  ))
    && await ask(DURI, '모자란 것을 어떻게 채우면 좋을까? 촌장님 생각은 어때?', [
      ['more', `우리 ${josa(p.name, '을')} 더 많이 ${person ? '불러요' : '만들어요'}`, `음~ ${josa(p.name, '이')} ${person ? '열 명이 와도' : '열 개가 있어도'} 빈칸은 그대로야. 모자란 것은 다른 거잖아!`],
      ['trade', '그것을 만드는 이웃 마을과 주고받아요'],
      ['wait', '빈칸이 채워질 때까지 기다려요', '음~ 기다리기만 하면 빈칸은 안 채워져. 다른 방법이 없을까?'],
    ], () => film(missing))
    && await say(DURI, '맞아! 이웃 마을은 우리에게 없는 것을 만들고 있어. 서로 주고받으면 되겠다!', '이웃 마을에 가 보자!', h('div.bins', null, IDS.filter((k) => k !== id).map((k) => h('div.bin.on', { style: { '--isle': ISLANDS[k].color } }, goodsArt(g.islands[k].product, ''), h('span', null, ISLANDS[k].name)))))
    && await ask(RIDER, `촌장님, 내가 ${josa(ridesOf(id), '을')} 가져왔다우! 그런데 이웃 마을 것을 어떻게 얻어 오려우?`, [
      ['beg', '그냥 달라고 해요', '허허, 이웃도 애써 만든 거라우. 그냥 가져오면 이웃이 속상하지 않을까?'],
      ['later', '나중에 준다고 약속만 해요', '허허, 약속만 하면 이웃이 걱정한다우. 지금 줄 수 있는 것이 없을까?'],
      ['sell', person ? `우리 ${josa(p.name, '이')} 도와주고 받은 동전으로 구해 와요` : `우리 ${josa(p.name, '을')} 팔아 번 동전으로 사 와요`],
    ])
    && await say(RIDER, '옳거니! 동전이 하는 일을 잘 보라우. 동전이 있어야 이웃 마을 것을 구해 올 수 있다우.', '고마워요, 할아버지!', coinway())
    && !!(await talk({ who: DURI, text: '촌장님, 이웃 마을에 갈 때 나도 함께 갈래! 어디든 같이 가자.', body: todoBox('손님을 맞아 동전을 벌고, 이웃 마을에 다녀와요'), choices: [{ label: '좋아, 함께 가자!', value: true, tone: 'main' }], close: false }));
}
