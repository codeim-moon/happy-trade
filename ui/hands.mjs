// 체험하기: 일터에서 손으로 해 보는 일의 글과 단추. 장면은 world/hands.mjs가 그린다.
// 하고 싶을 때만 하고 언제든 그만둔다. 시간을 재거나 틀렸다고 하지 않고, 동전과 주민 수도 바뀌지 않는다.
import { IDS, ISLANDS } from '../engine.mjs';
import { josa } from '../ko.mjs';
import { h } from './dom.mjs';
import { talk } from './dialog.mjs';

const DISH = { rice: '밥', egg: '달걀말이', cutlet: '돈가스', sausage: '소시지', broccoli: '브로콜리', kimchi: '김치', shrimp: '새우', orange: '귤' };
const CARE = {
  heart: ['빛나는 곳을 세 번 눌러 심장 소리를 들어요.', '두근두근 듣기'],
  head: ['이마가 뜨거워요. 시원하게 식혀 줘요.', '이마 식히기'],
  foot: ['발을 긁혔어요. 반창고를 붙여 줘요.', '반창고 붙이기'],
};
// 특산물마다 어떤 체험인가. 네 가지는 따로 만들었고, 나머지는 네 지역으로 보낼 상자에 담는다
export function playOf(product, climate) {
  const fruit = climate === 'cold' ? ['사과', '빨간'] : ['귤', '주황'];
  return (
    {
      blanket: { kind: 'shear', title: '양털 깎기', hint: '털을 문질러서 깎아요.', button: '한 뭉치 깎기', last: '양털을 다 깎았어요!', end: () => '털을 깎은 양은 시원해지고, 깎은 털은 포근한 이불이 돼요.' },
      farmer: {
        kind: 'pick', title: `${fruit[0]} 따기`, hint: `잘 익은 ${fruit[1]} ${fruit[0]}만 눌러서 따요.`, button: '하나 따기', last: `잘 익은 ${josa(fruit[0], '을')} 다 땄어요!`,
        green: `초록 ${josa(fruit[0], '은')} 아직 덜 익었어요. 다음에 따게 남겨 둬요.`,
        end: () => `${josa(product.name, '은')} 이렇게 잘 익은 것만 골라 따요. 덜 익은 것은 기다렸다가 다시 따러 와요.`,
      },
      lunchbox: {
        kind: 'lunch', title: '도시락 싸기', hint: '칸은 다섯 개예요. 담고 싶은 반찬을 눌러요.', button: '아무거나 담기', last: '뚜껑을 덮고 리본을 묶어요!',
        end: (dishes) => {
          const left = Object.keys(DISH).filter((k) => !dishes.includes(k)).map((k) => DISH[k]);
          return `칸이 다섯 개라서 골라 담았어요. 못 담은 것은 ${josa(left.join(', '), '이에요')}.`;
        },
      },
      doctor: { kind: 'care', title: '곰 인형 진찰하기', hint: CARE.heart[0], button: CARE.heart[1], last: '곰돌이가 다 나았어요!', end: () => '의사는 물건을 만들지 않지만 아픈 곳을 낫게 해 줘요. 그래서 이웃 지역에서도 기다려요.' },
    }[product.icon] ?? {
      kind: 'pack', title: product.as === 'person' ? '떠날 준비 하기' : `${product.name} 담기`, hint: '네 지역으로 갈 상자에 하나씩 담아요.', button: '하나 담기', last: '네 상자에 다 담았어요!',
      end: () => (product.as === 'person' ? `${josa(product.name, '이')} 네 지역에서 쓸 것을 모두 챙겼어요. 이제 떠날 수 있어요.` : '네 상자에 다 담았어요. 하나는 우리 지역 몫, 셋은 이웃 지역 몫이에요.'),
    }
  );
}

// 체험 한 판. 다 했거나 그만두면 끝난다. who: 끝난 뒤에 말해 줄 이
export async function playHands(ctx, island, who) {
  const { world } = ctx;
  const land = ctx.game().islands[island];
  const play = playOf(land.product, land.climate);
  const step = ctx.step().id;
  const dishes = [];
  document.body.classList.add('hands');
  try {
    for (let again = true; again; ) {
      dishes.length = 0;
      world.setInput(false); // 대화가 닫힐 때마다 걷기가 다시 켜지므로 판마다 끈다
      const done = await new Promise((finish) => {
        const hint = h('p.hands-hint', { role: 'status' }, play.hint);
        const bar = h('u');
        const count = h('b', null, '');
        const go = h('button.main', { type: 'button', onclick: () => game?.step() }, play.button);
        const el = h('div.handson', { role: 'group', 'aria-label': play.title, style: { '--isle': ISLANDS[island].color } },
          h('div.hands-top', null, h('b', null, play.title), h('span.hands-bar', null, bar), count),
          h('div.hands-foot', null, hint, go, h('button.sub', { type: 'button', onclick: () => end(false) }, '그만하기')));
        let game = null;
        let closed = false;
        const end = (ok) => {
          if (closed) return;
          closed = true;
          clearInterval(watch);
          el.remove();
          game?.close();
          finish(ok);
        };
        const watch = setInterval(() => ctx.step().id !== step && end(false), 400); // 선생님이 다음 걸음으로 넘기면 바로 마친다
        const tell = (s) => {
          bar.style.width = `${(100 * s.count) / s.total}%`;
          count.textContent = `${s.count} / ${s.total}`;
          if (s.dish) dishes.push(s.dish);
          if (s.dish) hint.textContent = `${josa(DISH[s.dish], '을')} 담았어요. 빈칸이 ${s.total - s.count}개 남았어요.`;
          if (s.stage && s.count < s.total) [hint.textContent, go.textContent] = CARE[s.stage];
          if (s.note === 'green') hint.textContent = play.green;
          else if (play.green && s.count) hint.textContent = play.hint;
          if (s.count >= s.total) [hint.textContent, go.disabled] = [play.last, true];
          if (s.done) end(true);
        };
        document.getElementById('stage').append(el);
        go.focus({ preventScroll: true }); // 글쇠로도 할 수 있게
        world.hands(play.kind, { island, icon: land.product.icon, colors: IDS.map((k) => ISLANDS[k].color), tell }).then((g) => {
          game = g;
          if (closed) g?.close();
          else if (!g) end(false);
        });
      });
      if (!done || ctx.step().id !== step) return false;
      again = (await talk({ who, text: play.end(dishes), color: ISLANDS[island].color, choices: [{ label: '한 번 더 하기', value: 'again' }, { label: '다 했어요', value: true, tone: 'main' }] })) === 'again';
    }
    return true;
  } finally {
    document.body.classList.remove('hands');
    if (ctx.step().id === step) world.setInput(true);
    ctx.touch();
  }
}
