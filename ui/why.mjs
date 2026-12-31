// "왜 다 짓지 못했나요?": 기다리던 주민이 묻고, 촌장(아이)이 까닭을 찾아 자기 말로 답한다.
// ① 까닭 고르기(틀리면 마을의 증거로 되묻는다) → ② 필요한 동전을 모두 더해 우리 동전과 견주기 → ③ '만약에' 하나 → ④ 진짜 우리 마을로 돌아와 한 문장으로 쓰기.
// 희소성(바라는 것에 견주어 모자람)을 낱말보다 먼저 겪게 하는 자리라, 희소성이라는 말은 여기서 쓰지 않는다. 숫자는 모두 규칙(village.mjs)에서 읽는다.
import { BUILDINGS, VILLAGE, bill, canBuild, idsOf, left, priceOf } from '../village.mjs';
import { babble, josa, letters } from '../ko.mjs';
import { h, art } from './dom.mjs';
import { talk } from './dialog.mjs';
import { sound } from './sound.mjs';

export const WHY_LINE = '바라는 것은 많은데 동전이 모자라서 골라야 했어요.';

// 고를 까닭과, 그 까닭이 이 마을에서 맞는지. 맞지 않으면 no가 증거를 들어 되묻는다
export function causes(v, miss) {
  const b = BUILDINGS[miss];
  const wanted = v.wishes.includes(miss);
  const free = VILLAGE.lots - v.built.length;
  return [
    { id: 'land', label: '빈 땅이 없어서요', ok: free < 1, no: `음, 빈 땅이 아직 ${free}칸 남아 있는데요? 다시 생각해 봐요.` },
    { id: 'coin', label: '동전이 모자라서요', ok: priceOf(v, miss) > left(v), no: `음, 동전이 아직 ${left(v)}개 있는데요? ${josa(b.name, '은')} ${priceOf(v, miss)}개면 지을 수 있어요.` },
    canBuild(v, miss) ? { id: 'other', label: '다른 것이 더 급해서요', ok: true } : { id: 'none', label: '아무도 안 바라서요', ok: !wanted, no: `음, 저는 ${josa(b.name, '을')} 정말 바랐는데요? 다시 생각해 봐요.` },
  ];
}
// 모두 들어주려면 동전이 몇 개 필요한가: 우리 동전보다 많은지, 같은지, 적은지
export const compare = (v) => Math.sign(bill(v).total - VILLAGE.budget);

// 까닭에는 두 가지가 함께 있어야 한다: 바라는 것이 많다 + 동전이 모자라다. 빠진 것이 있으면 되물을 말, 다 있으면 null
export function lacks(text) {
  if (!/동전|돈|코인/.test(text) || !/모자|부족|적|없|뿐|5|다섯/.test(text)) return '그렇군요! 그런데 우리 동전은 어땠나요? 동전 이야기도 함께 써 주세요.';
  if (!/많|여러|바라|바랐|바람|원하|원했|필요|싶/.test(text)) return '맞아요, 동전이 모자랐지요! 그런데 바라는 것은 어땠나요? 그것도 함께 써 주세요.';
  return null;
}

export async function askWhy(v, who) {
  const name = BUILDINGS[v.miss].name;
  const wanted = v.wishes.includes(v.miss);
  const ask = async (text, choices, { body, color } = {}) => {
    const off = [];
    let said = text;
    for (;;) {
      const value = await talk({ who, text: said, body, color, choices: choices.map((c) => ({ label: c.label, value: c.id, off: off.includes(c.id), mood: c.ok ? 'happy' : 'calm' })), close: false, lock: 350 });
      const c = choices.find((x) => x.id === value);
      if (!c) return null; // 화면을 떠났다
      if (c.ok) { sound('great'); return c; }
      off.push(value);
      said = c.no;
    }
  };
  const next = (text, label, body) => talk({ who, text, body, choices: [{ label, value: true, tone: 'main' }], close: false, lock: 350 });

  const first = await ask(wanted ? `촌장님~ 저는 ${josa(name, '을')} 기다렸는데요… 왜 다 짓지 못하셨어요?` : `촌장님~ ${josa(name, '은')} 안 지으셨네요. 왜 다 짓지 못하셨어요?`, causes(v, v.miss));
  if (!first) return null;
  const { rows, total } = bill(v);
  const list = h('ul.bill', null, rows.map((r) => h('li', null, art(`town-${r.id}`, ''), h('span', null, `${BUILDINGS[r.id].name} ${r.n}채`), h('b', null, art('ui-coin', '', 'coin'), String(r.n * priceOf(v, r.id))))),
    h('li.ours', null, h('span', null, '우리가 받은 동전'), h('b', null, art('ui-coin', '', 'coin'), String(VILLAGE.budget))));
  const sign = compare(v);
  if (!(await ask('여덟 명의 바람을 다 들어주려면 이만큼 필요해요. 모두 더하면 우리 동전보다 많을까요?', [
    { id: 'less', label: '우리 동전보다 적어요', ok: sign < 0, no: '음, 하나씩 다시 더해 볼까요? 천천히 해도 괜찮아요.' },
    { id: 'same', label: '우리 동전과 똑같아요', ok: sign === 0, no: '음, 하나씩 다시 더해 볼까요? 천천히 해도 괜찮아요.' },
    { id: 'more', label: '우리 동전보다 많아요', ok: sign > 0, no: '음, 하나씩 다시 더해 볼까요? 천천히 해도 괜찮아요.' },
  ], { body: list }))) return null;
  if (!(await next(sign > 0 ? `맞아요! ${total}개가 필요한데 우리는 ${VILLAGE.budget}개뿐이었네요. ${total - VILLAGE.budget}개나 모자랐어요.` : `맞아요! ${total}개면 됐네요. 그런데 다른 것도 지어서 동전이 모자랐군요.`, '그랬어요'))) return null;
  // 둘 다 맞는 생각이다: 동전은 모자라지 않지만, 땅이나 시간이 모자라면 또 골라야 한다(부자는 고를 일이 없다고 배우지 않게)
  const rich = await ask('그럼 만약에 동전이 아주아주 많았다면 어땠을까요?', [
    { id: 'pick', label: '그래도 골라야 했을 거예요', ok: true },
    { id: 'all', label: '안 고르고 다 지었을 거예요', ok: true },
  ]);
  if (!rich) return null;
  // 자기 말로 쓰기. '만약에'에서 진짜 우리 마을로 돌아와, 견줄 두 가지(바라는 것, 동전)를 나란히 보며 쓴다. 막막하면 문장을 보고 그대로 따라 쓴다
  const kinds = idsOf(v).filter((k) => v.wishes.includes(k));
  const short = () => letters(input.value) < 5 || babble(input.value); // ㅋㅋㅋ나 가나다라는 까닭으로 세지 않는다
  const input = h('input', { type: 'text', maxlength: '60', placeholder: '왜냐하면…', 'aria-label': '다 짓지 못한 까닭', oninput: () => { input.closest('.talk').querySelector('.talk-choices .main').disabled = short(); least.hidden = !short(); least.textContent = input.value.trim().length < 5 ? '조금 더 길게 써 주세요.' : '다른 친구가 읽어도 알 수 있게 까닭을 써 주세요.'; } });
  const least = h('small.least', { hidden: true }, '조금 더 길게 써 주세요.'); // 단추가 왜 안 눌리는지
  const model = h('p.model', { hidden: true }, h('b', null, WHY_LINE));
  const facts = h('div.whyfacts', null,
    h('figure', null, h('div', null, kinds.map((k) => art(`wish-${k}`, ''))), h('figcaption', null, '바라는 것 ', h('b', null, `${kinds.length}가지`))),
    h('figure', null, h('div', null, Array.from({ length: VILLAGE.budget }, () => art('ui-coin', '', 'coin'))), h('figcaption', null, '우리 동전 ', h('b', null, `${VILLAGE.budget}개`))));
  const body = h('div.whywrite', null, facts, model, input, least);
  let text = `${rich.id === 'pick' ? '좋은 생각이에요! 땅이나 시간이 모자라면 또 골라야 하지요.' : '맞아요! 그래도 땅이나 시간이 모자라면 또 골라야 해요.'} 그럼 우리 마을은 왜 다 짓지 못했을까요?`;
  for (let helped = false, asked = false; ;) {
    const how = await talk({ who, text, body, close: false, wide: true, choices: [
      helped ? null : { label: '잘 모르겠어요', value: 'help', mood: 'sad' },
      { label: '다 썼어요', value: 'mine', tone: 'main', off: short(), me: () => `“${input.value.trim()}”`, mood: 'happy' },
    ].filter(Boolean) });
    if (!how) return null;
    if (how === 'help') {
      helped = true;
      model.hidden = false;
      text = '괜찮아요, 촌장님! 이 문장을 그대로 따라 써 보세요.';
      continue;
    }
    const more = !helped && lacks(input.value); // 한 가지만 썼으면 빠진 것을 한 번 되묻고, 그래도 없으면 따라 쓸 문장을 보여 준다
    if (!more) break;
    if (asked) {
      helped = true;
      model.hidden = false;
    }
    text = asked ? '이렇게 써 볼까요, 촌장님? 이 문장을 그대로 따라 써도 괜찮아요.' : more;
    asked = true;
  }
  const said = input.value.trim();
  await next('아하, 그래서였군요! 고마워요, 촌장님~ 다음에는 제 것도 꼭 생각해 주세요!', '꼭 기억할게요!');
  return said;
}
