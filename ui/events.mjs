// 1차시 새 땅에서 바람을 듣는 사이에 일어나는 네 가지 일. 이사 온 첫날 배에서 짐을 내리다 생긴 일로 한 줄기로 잇는다(12/31 선생님: "뜬금 없이 귤이야기", "다끝나도 이어졌으면").
// 바람 넷 → 귤과 장화(이어서) → 바람 넷 → 물과 참나무 형(이어서) → 짓기 → 하루의 끝(afterword)에서 세 가지가 어떻게 됐는지 듣는다.
// 차시 끝의 문제(lesson.mjs의 rareCards)와 같은 일을 먼저 몸으로 겪게 한다(12/30 선생님).
// 귤 두 개(r0) → 장화 한 짝(r1) → 목마른 또랑이(r2) → 참나무 형의 말(r4). 희소성·합리적 선택이라는 낱말은 여기서 쓰지 않는다.
import { BUILDINGS, priceOf, wishOf } from '../village.mjs';
import { pushOf } from '../lesson.mjs';
import { josa } from '../ko.mjs';
import { h, art, face, priceTag } from './dom.mjs';
import { talk } from './dialog.mjs';
import { carry } from './drag.mjs';
import { sound } from './sound.mjs';

// chain: 앞의 일이 끝난 자리에서 바로 잇는다(따로 부르지 않는다). tale: 뒤의 일이 되받는 것(귤을 받은 사람 got, 나눈 방법 how)
// after: 바람을 이만큼 들은 뒤에. host: 부르는 주민(village.mjs 화면의 FOLK 번호). call: 부르는 알림, todo: 왼쪽 위 할 일, go: 가는 단추
export const EVENTS = [
  { id: 'orange', after: 4, host: 0, call: '은행 할머니가 촌장님을 불러요!', todo: '은행 할머니 도와드리기', go: '할머니에게 가기', run: orange },
  { id: 'boot', after: 4, host: 2, chain: true, call: '바람 아저씨가 무언가를 주웠대요!', todo: '바람 아저씨 만나 보기', go: '아저씨에게 가기', run: boot },
  { id: 'water', after: 8, host: 4, call: '보름 이모가 가게를 열었어요!', todo: '보름 이모네 가게 가 보기', go: '가게로 가기', run: water },
  { id: 'push', after: 8, host: 5, chain: true, call: '참나무 형이 할 말이 있대요!', todo: '참나무 형의 말 들어 보기', go: '참나무 형에게 가기', run: push },
];

const next = (who, text, label, body, mood) => talk({ who, text, body, choices: [{ label, value: true, tone: 'main', mood }], close: false, lock: 350 });
// 맞는 답(ok)을 고를 때까지 되묻는다. 틀리면 no가 까닭을 들어 되묻고, 그 답은 흐려진다
async function ask(who, text, choices, body) {
  const off = [];
  for (let said = text; ;) {
    const id = await talk({ who, text: said, body, choices: choices.map((c) => ({ label: c.label, value: c.id, art: c.art, off: off.includes(c.id), mood: c.ok ? 'happy' : 'calm' })), close: false, lock: 350 });
    const c = choices.find((x) => x.id === id);
    if (!c) return null; // 화면을 떠났다
    if (c.ok) { sound('great'); return c; }
    off.push(id);
    said = c.no;
  }
}
const thing = (name, alt = '') => art(`thing-${name}`, alt, 'goods');
const faces = (list) => h('div.cheers', null, list.map(([[name, type], happy, under], i) => h('figure', { style: { '--i': i } }, face(type, happy, name), h('figcaption', null, under))));

// ── 귤 두 개와 다섯 친구 ── 바라는 사람은 많은데 모자라다
async function orange({ world, folk, tale }) {
  const granny = folk(0);
  const five = [1, 3, 5, 7, 2];
  if (!(await next(granny, '촌장님, 마침 잘 오셨어요! 배에 싣고 온 귤 상자를 열었는데… 딱 두 개 남았네요.', '맛있겠다!', h('div.propline', null, thing('tangerine', '귤'), thing('tangerine', '귤'))))) return false;
  await world.play('gather', { island: 'N', who: five, host: 0 });
  if (!(await next(folk(1), '우아, 귤이다! 저도 먹고 싶어요!', '다들 먹고 싶구나!', faces(five.slice(1).map((i) => [folk(i, 'pair'), true, '나도!']))))) return false;
  const got = [];
  const gave = await carry({ who: granny, text: '먹고 싶은 사람은 다섯 명인데 귤은 두 개… 촌장님이 나누어 주시겠어요?', close: false }, {
    hint: '귤을 끌어서 친구에게 주세요', cls: 'five',
    things: [1, 2].map((id) => ({ id, pic: thing('tangerine', '귤') })),
    boxes: five.map((i) => ({ id: i, label: folk(i).name, pic: face(folk(i).type, true), room: 1 })),
    onPut: (_, b) => void got.push(b.id),
  });
  if (!gave) return false;
  tale.got = [...got];
  if (!(await next(folk(got[0]), '고마워요, 촌장님! 잘 먹을게요!', '맛있게 먹어요!', faces(got.map((i) => [folk(i, 'pair'), true, '냠냠!'])), 'happy'))) return false;
  const left = five.filter((i) => !got.includes(i));
  if (!(await next(folk(left[0], false), '저는 못 받았어요… 저도 정말 먹고 싶었는데.', '미안해, 귤이 모자랐어.', faces(left.map((i) => [folk(i, 'pair'), false, '못 받았어요'])), 'sad'))) return false;
  if (!(await ask(granny, '촌장님, 왜 다섯 명 모두에게 못 주었을까요?', [
    { id: 'none', label: '귤이 하나도 없어서요', no: '음, 귤은 두 개 있었지요? 다시 생각해 봐요.' },
    { id: 'few', label: '먹고 싶은 사람보다 귤이 적어서요', ok: true },
    { id: 'nobody', label: '아무도 안 먹고 싶어 해서요', no: '아유, 다섯 명이나 먹고 싶어 했는걸요? 다시 생각해 봐요.' },
  ]))) return false;
  const how = await talk({ who: granny, text: '맞아요, 바라는 사람은 많은데 귤이 모자랐지요. 그럼 어떻게 하면 좋을까요?', close: false, lock: 350, choices: [
    { label: '한 쪽씩 나누어 먹어요', value: 'split', mood: 'happy' },
    { label: '가위바위보로 정해요', value: 'rps', mood: 'happy' },
    { label: '배고픈 사람에게 먼저 줘요', value: 'hungry', mood: 'happy' },
  ] });
  if (!how) return false;
  tale.how = how;
  return next(granny, { split: '조금씩이지만 다 같이 맛볼 수 있겠네요! 골고루 나누어 볼게요.', rps: '그것도 공평하네요! 못 받은 사람은 다음에 먼저 주기로 해요.', hungry: '누가 가장 배고픈지 물어봐야겠네요. 마음이 따뜻한 생각이에요!' }[how], '도움이 되어서 기뻐요!');
}

// ── 떠내려온 장화 한 짝 ── 하나뿐이어도 아무도 안 바라면 모자란 것이 아니다
async function boot({ folk, chained, more }) {
  const uncle = folk(2);
  if (!(await next(uncle, chained ? '아 참, 촌장님! 짐을 내리다가 바닷가에서 이걸 주웠어요. 장화 한 짝이에요.' : '촌장님, 이것 좀 보세요! 짐을 내리던 바닷가에 장화 한 짝이 떠내려왔어요.', '어, 한 짝만요?', h('div.propline', null, thing('boot', '장화 한 짝'))))) return false;
  let rest = [[3, '한 짝만으로는 걸을 수가 없어요. 저는 괜찮아요!'], [4, '저는 장화가 있어요. 안 주셔도 돼요!'], [6, '허허, 내 발에는 너무 작구먼. 괜찮다우.']];
  while (rest.length) {
    let to = null;
    const ok = await carry({ who: uncle, text: rest.length === 3 ? '우리 마을에 딱 하나뿐인 장화예요. 누가 갖고 싶어 할까요?' : '이상하네, 또 누구에게 물어볼까요?', close: false }, {
      hint: '장화를 끌어서 한 사람에게 건네 보세요',
      things: [{ id: 1, pic: thing('boot', '장화 한 짝') }],
      boxes: rest.map(([i]) => ({ id: i, label: folk(i).name, pic: face(folk(i).type, true) })),
      onPut: (_, b) => { to = b.id; },
    });
    if (!ok) return false;
    if (!(await next(folk(to), rest.find(([i]) => i === to)[1], '그렇구나, 알겠어요.'))) return false;
    rest = rest.filter(([i]) => i !== to);
  }
  if (!(await ask(uncle, '아무도 안 바라네요! 귤은 두 개여도 모자랐는데, 장화는 왜 안 모자랄까요?', [
    { id: 'many', label: '장화가 귤보다 많아서요', no: '음, 장화는 딱 한 짝뿐인걸요? 다시 생각해 봐요.' },
    { id: 'big', label: '장화가 귤보다 커서요', no: '하하, 커도 바라는 사람이 많으면 모자라겠지요? 다시 생각해 봐요.' },
    { id: 'want', label: '바라는 사람이 없어서요', ok: true },
  ], h('div.propline', null, h('figure', null, thing('tangerine'), h('figcaption', null, '귤 2개')), h('figure', null, thing('boot'), h('figcaption', null, '장화 1짝')))))) return false;
  if (!(await next(uncle, '맞아요! 적어도 바라는 사람이 없으면 모자란 게 아니네요. 장화에는 꽃을 심어 둘게요!', '좋은 생각이에요!'))) return false;
  return !more || next(folk(0), '저희는 짐을 마저 풀게요. 촌장님은 남은 주민들 이야기도 들어 주세요!', '다녀올게요!');
}

// ── 목마른 또랑이 ── 꼭 필요한 것을 먼저 정하고, 같은 것이면 값을 견준다
async function water({ world, folk, tale }) {
  const auntie = folk(4);
  const boy = folk(1);
  await world.play('gather', { island: 'N', who: [1], host: 4 });
  const tail = !tale.got ? '' : tale.got.includes(1) ? ' 귤은 벌써 다 먹었고요.' : ' 아까 귤도 못 먹었는데…';
  if (!(await next(boy, `헉헉… 촌장님~ 짐 나르는 걸 돕느라 뛰었더니 목이 말라요!${tail}`, '시원한 걸 마셔야겠다!'))) return false;
  if (!(await next(auntie, '어서 오세요! 배에서 내린 것으로 작은 가게를 열었어요.', '가게가 생겼네요!'))) return false;
  const shop = [['dear', 'water', '시원한 물', 3], ['sticker', 'sticker', '반짝 스티커', 1], ['water', 'water', '똑같은 시원한 물', 2]];
  const no = [];
  for (;;) {
    const id = await carry({ who: auntie, text: no.length ? '동전은 돌려드릴게요. 또랑이에게 무엇을 사 줄까요?' : '어서 오세요! 또랑이가 가진 동전은 3개예요. 무엇을 사 줄까요?', close: false }, {
      need: 1, hint: '하나를 끌어서 또랑이에게 주세요',
      things: shop.map(([k, pic, label, cost]) => ({ id: k, pic: thing(pic), label, off: no.includes(k), sub: h('span.price', null, priceTag(cost)) })),
      boxes: [{ id: 'boy', label: boy.name, pic: face('boy', false) }],
    });
    if (!id) return false;
    const [who, text, label, mood] = {
      sticker: [folk(1, false), '고마워요, 반짝반짝 예뻐요! 그런데… 아직도 목이 말라요.', '아, 지금은 물이 필요하구나!', 'sad'],
      dear: [boy, '고마워요! 꿀꺽꿀꺽, 시원해요. 그런데 똑같은 물이 동전 2개짜리도 있었네요?', '아, 값을 비교해 볼걸!', 'sad'],
      water: [boy, '꿀꺽꿀꺽, 시원해요! 동전도 하나 남았어요. 고마워요, 촌장님!', '다행이다!', 'happy'],
    }[id];
    if (!(await next(who, text, label, null, mood))) return false;
    if (id === 'water') break;
    no.push(id);
  }
  if (!(await ask(auntie, '잘 고르셨어요! 촌장님은 무엇을 보고 고르셨어요?', [
    { id: 'cheap', label: '가장 싼 것을 골랐어요', no: '가장 싼 것은 스티커였는걸요? 목마를 때 스티커가 도움이 될까요?' },
    { id: 'best', label: '꼭 필요한 것을 알맞은 값에 골랐어요', ok: true },
    { id: 'dear', label: '가장 비싼 것을 골랐어요', no: '가장 비싼 것은 동전 3개짜리였는걸요? 다시 생각해 봐요.' },
  ]))) return false;
  return next(auntie, '맞아요! 꼭 필요한 것을 먼저 정하고, 값도 비교해 보셨네요. 마을에 지을 것도 그렇게 고르면 되겠어요!', '아하, 그러면 되겠네요!');
}

// ── 참나무 형의 말 ── 값만 보고 고르면 기뻐할 주민이 적다
async function push({ v, world, folk, chained }) {
  const bro = folk(5);
  const { cheap, few } = pushOf(wishOf(v));
  const name = (k) => BUILDINGS[k].name;
  const card = (k, more) => h('figure', null, art(`town-${k}`, ''), h('figcaption', null, h('b', null, name(k)), priceTag(priceOf(v, k))), more);
  if (chained) await world.play('gather', { island: 'N', who: [5], host: 4 }); // 물을 산 자리로 참나무 형이 뛰어온다
  const said = await talk({ who: bro, text: `촌장님, ${chained ? '물도 잘 고르셨으니 지을 것도 쉽지요!' : '고민할 것 없어요!'} ${josa(name(cheap), '이')} 가장 싸니까 ${josa(name(cheap), '을')} 지어요!`,
    body: h('div.duel', null, card(cheap)), close: false, lock: 350, choices: [{ label: '좋아, 그걸로 하자!', value: 'yes' }, { label: '잠깐, 몇 명이 바라는지 보자!', value: 'look' }] });
  if (!said) return false;
  const want = (k) => h('div.wanters', null, v.wishes.flatMap((w, i) => (w === k ? [face(folk(i).type, true, folk(i).name)] : [])), few ? null : h('small', null, '바라는 주민이 없어요'));
  if (!(await next(bro, `${said === 'yes' ? '어, 그런데 ' : ''}${josa(name(cheap), '을')} 바라는 주민은 ${few ? `${few}명이네요` : '한 명도 없네요'}? 값만 보고 정해도 될까요?`, '아니, 바라는 사람도 봐야지!', h('div.duel', null, card(cheap, want(cheap)))))) return false;
  return next(bro, '아하! 그럼 무엇을 지어야 가장 많은 주민이 기뻐할까요? 촌장님이 직접 비교해 보세요!', '좋아, 내가 비교해 볼게!');
}

// ── 하루의 끝 ── 마을을 짓고 까닭까지 말한 뒤, 세 가지 일이 어떻게 됐는지 듣는다. near: 촌장이 지금 곁에 서 있는 주민
export async function afterword({ world, folk, tale, near = 0 }) {
  const granny = folk(0);
  await world.play('gather', { island: 'N', who: [0, 1, 2, 3].filter((i) => i !== near), host: near });
  if (!(await next(granny, '촌장님~ 짐을 다 풀었어요! 첫날부터 정말 애쓰셨어요.', '모두 애쓰셨어요!'))) return false;
  const ate = { split: '귤은 한 쪽씩 나누어 먹었어요! 조금이어도 같이 먹으니 맛있었어요.', rps: '귤은 가위바위보로 정했어요! 진 친구는 다음에 먼저 받기로 했어요.', hungry: '귤은 가장 배고픈 친구가 먹었어요! 다음에는 제 차례래요.' }[tale.how];
  if (ate && !(await next(folk(3), ate, '잘됐다!', h('div.propline', null, thing('tangerine', '귤'), thing('tangerine', '귤')), 'happy'))) return false;
  if (!(await next(folk(2), '장화에는 꽃을 심어 마을 어귀에 두었어요. 화분으로 딱이더라고요!', '예쁘겠어요!', h('div.propline', null, thing('boot', '꽃을 심은 장화'))))) return false;
  if (!(await next(folk(1), '저는 남은 동전 하나를 저금통에 넣었어요. 꼭 필요할 때 쓸 거예요!', '잘했어!', null, 'happy'))) return false;
  if (!(await next(granny, '귤도, 물도, 지을 것도 촌장님은 잘 생각해서 골랐어요. 내일도 잘 부탁해요!', '내일도 잘할게요!', null, 'happy'))) return false;
  await world.play('gather', { island: 'N', home: true });
  return true;
}
