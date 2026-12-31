// 문제마다 보여 줄 만화 컷. 그림 이름과 짧은 말만 있고 화면은 모른다(그리기는 ui/comic.mjs).
// 문제의 물음, 정답, 까닭은 lesson.mjs에 있다. 여기서는 같은 이야기를 글을 안 읽어도 보이게 사람 수와 동전 수로 옮긴다.
//
// comicOf(문제, 판) → { cuts: 물음 앞에 보일 컷들, after: 맞힌 뒤의 컷, wrong: { 틀린 답: 그대로 하면 생기는 일 }, pics: { 답: 단추에 붙일 것 } }
// 컷: { bg 배경, cap 한 문장, box 상자 칸들 [{ art, tag, off 빈칸 }], shake 흔들림, cloud 머리 위 생각 그림 { arts, coins, of 다 찼을 때의 수, no: 아직 없는 것 }, say 말풍선, num [수, 단위, 무엇의 수], folk 서 있는 사람과 물건, shelf 진열대 }
// folk 하나: 사람 { fig, hold 든 것, wish 머리 위 바람, ghost 빈자리, act 'run' } · 물건 { art(그림) 또는 draw(SVG)와 그 위에 얹은 on, tag, coins, no 못 움직이거나 없음(✕) } · 동전 { coins, tag }
import { DEFAULT_PICKS, IDS, ISLANDS, RULES, WAYS, placeOf, productOf, waitingFor, wayOf } from './engine.mjs';
import { BUILDINGS, VILLAGE, costOf, setIds } from './village.mjs';
import { josa, DAY } from './ko.mjs';
import { needOf } from './ui/voice.mjs';

const townArt = (id) => `town-${id}`;
const goodsOf = (p) => `${p.as === 'person' ? 'person' : 'goods'}-${p.icon}`;
const who = (mood, ...types) => types.map((t) => ({ fig: `${t}-${mood}` }));
const line = (text) => text.match(/[^.!?]+[.!?]+/g).map((x) => x.trim()); // 이야기를 한 컷에 한 문장씩

// 가장 많이 바란 건물의 주민 다섯과, 값만 보고 고른 건물의 주민 둘. 참나무 형(bro)은 우기는 사람이라 뺐다
const MOST = ['granny', 'uncle', 'girl', 'auntie', 'grandpa'];
const FEW = ['boy', 'sis'];

const CARDS = {
  r0: ({ hero }) => {
    const shared = {
      bg: 'yard', cap: '두 명은 먹고, 세 명은 못 먹었어요.',
      folk: [{ fig: 'boy-happy', hold: { art: 'thing-tangerine' } }, { fig: 'girl-happy', hold: { art: 'thing-tangerine' } }, ...who('sad', hero, 'sis', 'bro')],
    };
    return {
      cuts: [
        { bg: 'yard', num: [2, '개'], folk: [{ fig: 'granny-wave' }, { draw: 'plate', on: ['thing-tangerine', 'thing-tangerine'] }], cap: '은행 할머니의 접시에 귤이 두 개 있어요.' },
        { bg: 'yard', num: [5, '명'], folk: who('wave', 'boy', 'girl', hero, 'sis', 'bro'), cap: '먹고 싶은 친구는 다섯 명이에요.' },
      ],
      after: shared, wrong: { no: shared },
    };
  },
  r1: ({ card, town, hero }) => {
    const { none, ours } = card.facts;
    const name = BUILDINGS[none].name;
    const wants = Object.entries((ours && town?.wish) || Object.fromEntries(setIds(BUILDINGS[none].set).map((id) => [id, id === none ? 0 : 1]))).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    const wish = ours ? town?.wish : null;
    const rest = ours && town ? VILLAGE.budget - town.built.reduce((n, id) => n + costOf(id, wish), 0) : 1;
    const calm = { bg: 'town', say: `${josa(name, '이')} 없어도 괜찮아요!`, folk: who('wave', 'granny', 'boy', 'auntie', 'uncle'), cap: '바란 사람이 없으니 아쉬운 사람도 없어요.' };
    return {
      cuts: [
        { bg: 'town', folk: ['granny', 'boy', 'auntie', 'uncle'].map((t, i) => ({ fig: `${t}-calm`, wish: `wish-${wants[i % wants.length]}` })), cap: '주민마다 바라는 것을 물어보았어요.' },
        { bg: 'town', cloud: { arts: [townArt(none)] }, num: [0, '명'], folk: ['granny', 'boy', 'uncle'].map((t) => ({ fig: `${t}-calm`, ghost: true })), cap: `${josa(name, '을')} 바라는 주민은 한 명도 없어요.` },
        { bg: 'town', cloud: { arts: [townArt(none)], no: [townArt(none)], coins: costOf(none, wish) }, folk: [...who('sad', hero), { coins: rest, tag: `남은 동전 ${rest}개` }], cap: `동전이 모자라서 ${josa(name, '을')} 짓지도 못했어요.` },
      ],
      after: calm, wrong: { yes: calm },
    };
  },
  r3: ({ town, hero }) => {
    const ids = town?.wish ? Object.keys(town.wish) : setIds(0);
    const got = town?.built?.[0] ?? ids[0];
    return {
      cuts: [
        { bg: 'town', cloud: { arts: ids.map(townArt) }, folk: who('happy', hero), cap: '바라는 것을 모두 짓고 싶었어요.' },
        { bg: 'town', cloud: { arts: ids.map(townArt), no: ids.filter((id) => id !== got).map(townArt), coins: ids.reduce((n, id) => n + costOf(id, town?.wish), 0) }, folk: [...who('sad', hero), { coins: VILLAGE.budget, tag: '가진 동전' }], cap: '하지만 동전이 모자라서 다 지을 수 없었어요.' },
      ],
      after: { bg: 'town', say: '무엇을 먼저 지을까?', folk: [{ art: townArt(got) }, ...who('wave', hero)], cap: '모자라니까 무엇을 먼저 할지 골라요.' },
    };
  },
  r4: ({ card, town }) => {
    const { ours, best, cheap, many, few } = card.facts;
    const cost = (id) => costOf(id, ours ? town?.wish : null);
    const want = (id, n, types) => ({
      bg: 'town', cloud: { arts: [townArt(id)], coins: cost(id) }, num: [n, '명'],
      folk: n ? who('calm', ...types.slice(0, n)) : types.map((t) => ({ fig: `${t}-calm`, ghost: true })),
      cap: `${josa(BUILDINGS[id].name, '을')} 바라는 주민은 ${n ? `${n}명이에요` : '한 명도 없어요'}.`,
    });
    const name = BUILDINGS[cheap].name;
    const then = {
      bg: 'town', folk: [{ art: townArt(cheap) }, ...who('happy', ...FEW.slice(0, few)), ...MOST.slice(0, many).map((t) => ({ fig: `${t}-sad`, wish: `wish-${best}` }))],
      cap: few ? `${few}명은 웃지만, ${many}명은 아직 기다려요.` : `웃는 주민은 없고, ${many}명이 아직 기다려요.`,
    };
    return {
      cuts: [want(best, many, MOST), want(cheap, few, FEW), {
        bg: 'town', say: `${josa(name, '이')} 가장 싸니까 ${josa(name, '을')} 지어요!`,
        folk: [...who('wave', 'bro'), { art: townArt(cheap), coins: cost(cheap) }], cap: '성급한 참나무 형이 말했어요.',
      }],
      after: then, wrong: { yes: then },
    };
  },
  r2: () => {
    const drink = (more) => ({ bg: 'field', folk: [{ fig: 'boy-happy', hold: { art: 'thing-water' } }], ...more });
    return {
      cuts: [
        { bg: 'field', say: '목이 바짝 말라!', folk: [{ fig: 'boy-run', act: 'run' }], cap: '운동장에서 한참 뛰었어요.' },
        { bg: 'shop', shelf: [{ art: 'thing-water', tag: '1000원' }, { art: 'thing-water', tag: '2000원' }, { art: 'thing-sticker', tag: '500원' }], folk: who('wave', 'auntie'), cap: '똑같은 물인데 값이 서로 달라요.' },
      ],
      after: drink({ say: '아, 시원해!', cap: '꼭 필요한 물을 알맞은 값에 샀어요.' }),
      wrong: {
        dear: { bg: 'shop', say: '똑같은 물인데 천 원을 더 냈네.', folk: [{ fig: 'boy-calm', hold: { art: 'thing-water' } }], cap: '천 원짜리와 똑같은 물이에요.' },
        sticker: { bg: 'field', say: '아직도 목말라…', folk: [{ fig: 'boy-sad', hold: { art: 'thing-sticker' } }], cap: '스티커를 사도 목은 그대로 말라요.' },
      },
      pics: { water: { art: 'thing-water', tag: '1000원' }, dear: { art: 'thing-water', tag: '2000원' }, sticker: { art: 'thing-sticker', tag: '500원' } },
    };
  },

  // 처음에 틀렸을 때 한 번 더 묻는 다른 이야기
  r5: ({ hero }) => {
    const after = { bg: 'yard', cap: '열 명은 받고, 열 명은 못 받았어요.', folk: [{ fig: 'boy-happy', hold: { art: 'ui-balloon' } }, { fig: 'girl-happy', hold: { art: 'ui-balloon' } }, ...who('sad', hero, 'sis')] };
    return {
      cuts: [
        { bg: 'yard', num: [10, '개'], box: Array.from({ length: 10 }, () => ({ art: 'ui-balloon' })), folk: who('wave', 'auntie'), cap: '운동회 날, 풍선이 열 개나 있어요.' },
        { bg: 'yard', say: '나도 갖고 싶어!', num: [20, '명'], folk: who('wave', 'boy', 'girl', hero, 'sis', 'bro'), cap: '갖고 싶은 친구는 스무 명이에요.' },
      ],
      after, wrong: { no: after },
    };
  },
  r6: () => ({
    cuts: [
      { bg: 'rain', say: '발이 다 젖었어…', folk: who('sad', 'girl'), cap: '비가 와서 신발이 다 젖었어요.' },
      { bg: 'shop', shelf: [{ art: 'thing-boot', tag: '제값' }, { art: 'thing-sticker', tag: '반값' }], folk: who('wave', 'auntie'), cap: '가게에 장화와 반값 스티커가 있어요.' },
    ],
    after: { bg: 'rain', say: '이제 안 젖어!', folk: [{ fig: 'girl-happy', hold: { art: 'thing-boot' } }], cap: '꼭 필요한 장화를 샀어요.' },
    wrong: { sticker: { bg: 'rain', say: '아직도 발이 젖어…', folk: [{ fig: 'girl-sad', hold: { art: 'thing-sticker' } }], cap: '반값에 샀지만 발은 그대로 젖어요.' } },
    pics: { boot: { art: 'thing-boot', tag: '제값' }, sticker: { art: 'thing-sticker', tag: '반값' } },
  }),
  // 3차시: 거꾸로 우리 마을 길이 끊기면
  w5: ({ g, id }) => {
    const ours = { art: goodsOf(g.islands[id].product) };
    const wait = { bg: 'dusk', cloud: { arts: [ours.art] }, folk: who('sad', 'grandpa', 'girl', 'uncle'), cap: '이웃 마을 주민도 우리 것을 기다려요.' };
    return {
      cuts: [{ bg: 'broken', folk: [ours, { art: 'ui-truck', no: true }], cap: '우리 마을로 오는 길이 끊겼어요.' }],
      after: wait, wrong: { ours: wait, none: wait },
    };
  },

  // 2차시 낱말 셋(w0 생산, w1 소비, w2 교류)
  w0: ({ card, hero, goods, person }) => ({
    cuts: [
      { bg: 'work', folk: [...who('calm', 'auntie'), { art: goodsOf(goods), made: true }, ...who('calm', 'uncle')], cap: line(card.scene)[0] },
      { bg: 'town', folk: [{ art: goodsOf(person) }, ...who('happy', 'grandpa')], cap: line(card.scene)[1] },
    ],
    after: named('생산', hero, [goods, person]),
  }),
  w1: ({ card, hero, goods, person }) => ({
    cuts: [
      { bg: 'town', folk: [{ fig: 'girl-happy' }, { art: goodsOf(goods) }], cap: line(card.scene)[0] },
      { bg: 'town', folk: [{ art: goodsOf(person) }, ...who('happy', 'boy')], cap: line(card.scene)[1] },
    ],
    after: named('소비', hero, [goods, person]),
  }),
  w2: ({ hero, goods, person }) => ({
    cuts: [
      { bg: 'road', folk: [...who('wave', hero), { art: goodsOf(goods) }, { art: 'ui-truck', act: 'go' }], cap: '우리 것을 이웃 지역에 보냈어요.' },
      { bg: 'sea', folk: [{ art: 'ui-boat', act: 'come' }, { art: goodsOf(person) }, ...who('happy', 'granny')], cap: '이웃 지역의 물건과 사람을 맞이했어요.' },
    ],
    after: named('교류', hero, [goods, person]),
  }),
  w3: ({ g, id, hero }) => {
    const mine = g.islands[id].product;
    const k = IDS.find((x) => x !== id && g.islands[x].product.as !== mine.as) ?? IDS.find((x) => x !== id); // 물건과 사람이 하나씩 보이게
    const theirs = g.islands[k].product;
    const ride = WAYS[wayOf(id, k)];
    const bg = ride.id === 'sea' ? 'sea' : 'road';
    return {
      cuts: [
        { bg, folk: [...who('wave', hero), { art: goodsOf(mine) }, { art: ride.art, act: 'go' }], cap: '우리는 이웃 마을에 우리 것을 보냈어요.' },
        { bg, folk: [{ art: ride.art, act: 'come' }, { art: goodsOf(theirs) }, ...who('happy', 'girl')], cap: '우리에게 없는 것은 받아 왔어요.' },
      ],
      after: { bg: 'town', folk: [...who('happy', 'granny'), { art: goodsOf(theirs) }, { art: goodsOf(mine) }, ...who('happy', 'uncle')], cap: '서로 모자란 것을 채워 주었어요.' },
    };
  },
  res: ({ card }) => {
    const art = (t) => ({ art: goodsOf({ as: t.to, icon: t.icon }) });
    const arts = (to) => card.things.filter((t) => t.to === to).map((t) => art(t).art);
    return {
      cuts: [
        { bg: 'road', folk: [{ art: 'ui-truck', act: 'come' }, ...card.things.slice(0, 2).map(art)], cap: '우리 네 마을이 서로 주고받은 것이에요.' },
        { bg: 'sea', folk: [{ art: 'ui-boat', act: 'come' }, ...card.things.slice(2).map(art)], cap: '배를 타고도 이렇게 오갔어요.' },
      ],
      after: { bg: 'work', shelf: [{ arts: arts('goods'), tag: '물적 자원' }, { arts: arts('person'), tag: '인적 자원' }], cap: '물건과 사람으로 나누었어요.' },
    };
  },
  w4: ({ card, g, id }) => {
    const from = IDS.find((k) => k !== id && `person-${g.islands[k].product.icon}` === card.art);
    const ride = WAYS[from ? wayOf(id, from) : 'sea'];
    const [came, helped] = line(card.scene);
    return {
      cuts: [
        { bg: ride.id === 'sea' ? 'sea' : 'road', folk: [{ art: ride.art, act: 'come' }, { art: card.art }], cap: came },
        { bg: 'town', folk: [{ art: card.art }, ...who('happy', 'granny', 'boy')], cap: helped },
      ],
      after: { bg: 'town', say: '제 기술과 솜씨로 도왔어요!', folk: [{ art: card.art }, ...who('happy', 'granny')], cap: '물건이 아니라 사람의 솜씨를 받았어요.' },
    };
  },
  // 한 가지를 끝까지 따라간다: 우리가 생산 → 그것을 이웃이 소비 / 우리가 소비 → 그것은 이웃이 생산(lesson.mjs의 sortCards)
  c1: (x) => deed(x, x.human ? { bg: 'road', folk: [...who('wave', 'boy'), { art: x.pic }] } : { bg: 'work', folk: who('wave', 'auntie', 'uncle', 'sis') }, work(x, 'auntie', 'uncle')),
  c2: (x) => deed(x, x.human ? { bg: 'road', folk: [{ art: x.pic }, ...who('wave', 'boy')] } : { bg: 'town', folk: [...who('wave', x.hero), { art: x.pic }, { coins: 1, tag: '동전' }, ...who('happy', 'boy')] }, use(x, 'boy'), { folk: [...who('happy', 'auntie'), { art: x.pic }, ...who('happy', 'boy')], cap: '우리가 생산하고, 이웃이 소비했어요.' }),
  c3: (x) => deed(x, { bg: 'town', folk: [...who('wave', x.hero), { art: x.pic }] }, use(x, 'girl')),
  c5: (x) => deed(x, { bg: 'yard', folk: who('wave', x.hero, 'boy') }, use(x, x.hero)), // 진짜 내 하루 두 장
  c6: (x) => deed(x, { bg: 'yard', folk: who('wave', x.hero, 'girl') }, { bg: 'road', folk: [{ art: x.pic, made: true }, ...who('happy', x.hero)] }),
  c7: (x) => deed(x, { bg: 'road', folk: [{ art: 'person-busdriver', made: true }, ...who('happy', x.hero)] }, { bg: 'town', folk: [{ art: 'person-busdriver' }, { art: x.pic }] }, { folk: [{ art: 'person-busdriver' }, { art: x.pic }, { art: 'ui-heart' }], cap: '운전은 생산, 사 먹은 것은 소비예요.' }),
  c4: (x) => deed(x, { bg: 'sea', folk: [{ art: 'ui-boat', act: 'go' }, { art: x.pic }] }, work(x, 'grandpa', 'sis'), { folk: [...who('happy', 'grandpa'), { art: x.pic }, ...who('happy', 'girl')], cap: '이웃이 생산하고, 우리가 소비했어요.' }),
};

// 낱말을 알아낸 뒤: 주인공이 그 말을 해 본다
const named = (word, hero, list) => ({ bg: 'town', say: `${josa(word, '이라')}고 부르는구나!`, folk: [...who('happy', hero), ...list.map((p) => ({ art: goodsOf(p) }))], cap: `이런 일은 모두 ${josa(word, '이에요')}.` });
// 만드는 모습(사람이면 가서 일해 주는 모습)과 쓰는 모습
const work = (x, a, b) => (x.human ? { bg: 'town', folk: [{ art: x.pic, made: true }, ...who('happy', b)] } : { bg: 'work', folk: [...who('calm', a), { art: x.pic, made: true }, ...who('calm', b)] });
const use = (x, a) => ({ bg: 'town', folk: [{ art: x.pic }, ...who('happy', a)] });
// 생산과 소비: 앞 이야기의 마지막 문장, 그다음에 한 일. link: 누가 생산하고 누가 소비했는지 이어 보는 컷
function deed({ card }, first, then, link) {
  const make = card.answer === 'make';
  const did = `${card.text}.`; // 화면은 이 문장까지 이어 붙인 글을 준다
  return {
    cuts: [{ ...first, cap: line(card.scene).filter((x) => x !== did).at(-1) }, { ...then, cap: did }],
    after: link ? { bg: 'town', ...link } : { ...then, say: make ? '남에게 필요한 일을 했어요!' : '필요한 것을 썼어요!', cap: make ? '그래서 생산이에요.' : '그래서 소비예요.' },
  };
}

// ── 우리 마을 상자 ──
const land = (id) => ISLANDS[id].name;
const nameOf = (g, k) => g.islands[k].product.name;
const artOf = (g, k) => goodsOf(g.islands[k].product);
// 상자 네 칸: 우리 것이 맨 앞. full에 있으면 찬 칸, miss에 있으면 못 온 것이 흐리게 보이는 칸, 나머지는 빈칸
const boxOf = (g, id, full, miss = []) => [id, ...IDS.filter((k) => k !== id)].map((k) => {
  if (full.includes(k)) return { art: artOf(g, k), tag: k === id ? '우리 마을' : `${land(k)}에서` };
  return miss.includes(k) ? { art: artOf(g, k), tag: land(k), off: true } : { off: true };
});
const CROWD = ['granny', 'boy', 'auntie', 'uncle', 'girl', 'grandpa', 'sis', 'bro'];
const crowd = (mood, n) => who(mood, ...CROWD.slice(0, Math.min(n, CROWD.length)));
const rideOf = (a, b) => WAYS[wayOf(a, b)];
const roadBg = (ride) => (ride.id === 'sea' ? 'sea' : 'road');

// 저녁마다 물음 위에 크게 보는 컷. facts는 final에서만 쓴다(slowDay가 준 날과 수)
const NIGHTS = {
  result2: ({ g, id }) => {
    const [one, two] = g.history.map((d) => d.islands[id]);
    const came = IDS.filter((k) => k !== id && two.bought[k] > 0);
    const day = (n) => ({ num: [n, '명', '웃은 주민'], folk: n ? crowd('happy', n) : crowd('sad', 3) });
    const ride = rideOf(id, came[0] ?? IDS.find((k) => k !== id));
    return {
      cuts: [
        { bg: 'town', box: boxOf(g, id, [id]), ...day(one.happy), cap: '첫째 날: 우리 마을 것만 있었어요.' },
        { bg: 'dusk', box: boxOf(g, id, [id, ...came]), ...day(two.happy), cap: came.length ? '둘째 날: 이웃 마을 것이 들어왔어요.' : '둘째 날: 이웃 마을 것을 아직 못 구했어요.' },
      ],
      after: came.length ? { bg: roadBg(ride), folk: [{ art: artOf(g, id) }, { art: ride.art, act: 'go' }, { art: artOf(g, came[0]) }], cap: '이웃 마을과 주고받은 덕분이에요.' } : null,
    };
  },
  result3: ({ g, id }) => {
    const list = g.islands[id].residents;
    const r = list.find((x) => x.happy === g.turn) ?? list.find((x) => x.happy);
    if (!r) return { cuts: [{ bg: 'dusk', box: boxOf(g, id, [], list[0].needs), folk: who('sad', list[0].type), cap: '아직 빈칸이 남아서 주민이 기다려요.' }], after: null };
    const box = boxOf(g, id, r.needs).filter((x) => !x.off);
    return {
      cuts: [
        { bg: 'dusk', folk: [...who('happy', r.type), { art: 'ui-crate' }], cap: '오늘 행복해진 주민의 상자예요.' },
        { bg: 'dusk', box, folk: who('happy', r.type), cap: '열어 보니 이런 것이 들어 있었어요.' },
      ],
      after: { bg: 'town', box, folk: [...who('happy', r.type), { art: 'ui-heart' }], cap: '우리 마을과 이웃 마을이 함께 만든 행복이에요.' },
    };
  },
  // 지진 뒤: 길이 끊겼을 때와, 다시 다닐 때(아직이면 고치는 중)
  result6: ({ g, id }) => {
    const q = g.quake.island;
    const far = IDS.filter((k) => k !== id);
    const from = q === id ? far[0] : q;
    const ride = rideOf(id, from);
    return {
      cuts: [
        { bg: 'broken', box: q === id ? boxOf(g, id, [id], far) : boxOf(g, id, IDS.filter((k) => k !== q), [q]), folk: crowd('sad', 2), cap: q === id ? '길이 끊겨서 이웃 마을 것이 못 왔어요.' : `길이 끊겨서 ${land(q)} 칸이 비었어요.` },
        g.quake.fixed
          ? { bg: roadBg(ride), folk: [{ art: ride.art, act: 'come' }, { art: artOf(g, from) }, ...crowd('happy', 2)], cap: `함께 도와서 ${josa(ride.ride, '이')} 다시 다녀요.` }
          : { bg: 'broken', folk: [{ art: 'person-builder' }, { art: 'ui-hammer', made: true }, ...who('calm', 'uncle')], cap: `${josa(land(q), '은')} 아직 고치는 중이에요.` },
      ],
      after: g.quake.fixed && q !== id ? { bg: 'town', folk: [{ art: artOf(g, q) }, ...crowd('happy', 2), { art: 'ui-heart' }], cap: '도우니 우리 마을에도 다시 왔어요.' } : null,
    };
  },
  final: ({ facts }) => {
    const smile = (n) => crowd('happy', Math.max(1, n));
    return {
      cuts: [
        { bg: 'town', num: [facts.was, '명'], folk: smile(facts.was), cap: `${DAY[facts.before]}에는 ${facts.was}명이 더 웃었어요.` },
        { bg: 'quake', num: [facts.up, '명'], folk: facts.up ? [...smile(facts.up), ...who('sad', 'grandpa')] : who('sad', 'granny', 'boy', 'grandpa'), cap: facts.up ? `${DAY[facts.day]}에는 ${facts.up}명만 더 웃었어요.` : `${DAY[facts.day]}에는 더 웃은 주민이 없어요.` },
      ],
      after: { bg: 'broken', folk: [{ art: 'ui-truck', no: true }, { art: 'ui-boat', no: true }, ...who('sad', 'uncle')], cap: '길이 끊겨서 트럭도 배도 못 갔어요.' },
    };
  },
};

// 무엇이 차례로 멈췄나(3차시): lesson.mjs의 dominoCards 네 장에 하나씩 붙일 그림. 글은 카드의 것을 그대로 쓴다
export function dominoCut(card, { g, id }) {
  const q = g.quake.island;
  const us = q === id ? IDS.find((k) => k !== id) : id; // 멈춘 곳이 우리면 이웃 지역의 상자
  const what = { art: artOf(g, q) };
  return { cap: card.text, ...{
    d1: () => ({ bg: 'broken' }),
    d2: () => ({ bg: 'broken', folk: [what, { art: 'ui-truck', no: true }] }),
    d3: () => ({ bg: 'work', box: boxOf(g, us, IDS.filter((k) => k !== q), [q]).map(({ tag, ...x }) => x) }),
    d4: () => ({ bg: 'dusk', cloud: { arts: [what.art] }, folk: crowd('sad', 3) }),
  }[card.id]() };
}

// ── 이웃 지역의 문제 상황 ──
// 그 물건이나 사람이 없어서 생긴 일이 보이는 배경. 적지 않은 것은 마을
const SCENE = { blanket: 'night', scientist: 'night', picturebook: 'night', boardgame: 'rain', builder: 'rain', lifeguard: 'sea', campchair: 'sea', bicycle: 'road', busdriver: 'road', helmet: 'road', sneakers: 'field' };
const waits = (g, q, id) => (q === id ? IDS.filter((k) => k !== q) : [id]).reduce((n, k) => n + waitingFor(g, q, k).length, 0);
const TROUBLES = {
  // 이웃 손님이 우리 것을 사러 온 까닭. 말은 손님이 하는 말(ui/voice.mjs의 needOf)의 첫 문장
  guest: ({ g, id, to, type }) => { // type: 말하는 손님의 얼굴. 그림 속 사람도 같은 사람이다
    const ours = g.islands[id].product;
    return [{ bg: SCENE[ours.icon] ?? 'town', cloud: { arts: [goodsOf(ours)] }, folk: who('sad', type ?? g.islands[to].residents[0].type), cap: line(needOf(ours, IDS.indexOf(to)))[0] }];
  },
  // 이웃 마을에 가 보니
  lack: ({ g, id, to }) => {
    const [a, b] = g.islands[to].residents;
    const [mine] = boxOf(g, to, [to]);
    return [
      { bg: 'town', box: [{ ...mine, tag: land(to) }, { off: true }, { off: true }, { off: true }], folk: who('sad', a.type), cap: `${land(to)} 상자는 ${nameOf(g, to)} 칸만 찼어요.` },
      { bg: 'town', say: `우리도 ${josa(nameOf(g, id), '이')} 없어요…`, folk: [...who('sad', b.type), { art: artOf(g, id), ghost: true, no: true }], cap: `${land(to)} 주민도 ${josa(nameOf(g, id), '을')} 기다려요.` },
    ];
  },
  quake: ({ g, id }) => {
    const q = g.quake.island;
    const p = g.islands[q].product;
    const place = placeOf(p);
    const next = IDS.find((k) => k !== q);
    return [
      { bg: 'night', shake: true, folk: who('calm', 'granny', 'boy', 'uncle'), cap: '밤에 땅이 흔들렸지만 다친 사람은 없어요.' },
      { bg: 'broken', folk: [{ art: place.art, no: true }, { art: 'ui-truck', no: true }], cap: `${land(q)}의 길과 ${josa(place.name, '이')} 부서졌어요.` },
      { bg: 'dusk', box: boxOf(g, q === id ? next : id, IDS.filter((k) => k !== q), [q]).map(({ tag, ...x }) => x), folk: crowd('sad', 2), cap: p.as === 'person' ? `${josa(p.name, '이')} 못 가서 이웃 마을도 기다려요.` : `${josa(p.name, '을')} 못 보내서 이웃 마을도 기다려요.` },
    ];
  },
  council: ({ g, id }) => {
    const q = g.quake.island;
    const what = nameOf(g, q);
    const lack = [g.quake.people.length ? '' : '사람', g.quake.jar < RULES.helpMoney ? '동전' : ''].filter(Boolean);
    const n = waits(g, q, id);
    return [
      { bg: 'broken', cloud: { arts: ['person-builder'], no: g.quake.people.length ? [] : ['person-builder'], coins: g.quake.jar, of: RULES.helpMoney }, folk: who('sad', ...g.islands[q].residents.slice(0, 2).map((r) => r.type)), cap: `${josa(land(q), '을')} 고칠 ${josa(lack.length ? lack.join('과 ') : '시간', '이')} 모자라요.` },
      { bg: 'dusk', cloud: { arts: [artOf(g, q)] }, ...(n ? { num: [n, '명'] } : {}), folk: crowd('sad', n || 2), cap: `${q === id ? '이웃 마을' : '우리'} 주민도 ${josa(what, '을')} 기다려요.` },
    ];
  },
};

// 물건 하나, 사람 하나. 네 마을에 한쪽이 없으면 건너 마을 것(lesson.mjs의 cast와 같은 규칙)
const first = (g, as) => IDS.map((k) => g.islands[k].product).find((p) => p.as === as) ?? productOf(Object.values(DEFAULT_PICKS).find((p) => p.as === as));

// g: 판, id: 우리 지역, hero: 'girl' | 'boy'. 컷이 없는 문제면 null
export const comicOf = (card, { g, id, hero = 'girl' }) => CARDS[card.id]?.({ card, g, id, hero: `hero-${hero}`, town: g.towns?.[id], goods: first(g, 'goods'), person: first(g, 'person'), pic: goodsOf(card), human: card.as === 'person' }) ?? null;
export const nightOf = (step, { g, id, facts }) => NIGHTS[step]?.({ g, id, facts }) ?? null;
// kind: 'guest' 손님이 온 까닭 · 'lack' 이웃 마을의 사정 · 'quake' 지진 소식 · 'council' 마을 회의. to: 이웃 지역(guest, lack)
export function troubleOf(kind, { g, id, to, type }) {
  const cuts = TROUBLES[kind]({ g, id, to, type });
  return { cuts, scene: cuts.map((c) => c.cap).join(' ') };
}
export const COMIC_IDS = Object.keys(CARDS);
