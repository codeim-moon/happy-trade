// 4차시 수업의 진행. 걸음 목록(SCRIPT)과 한 반의 상태(session)를 바꾸는 순수 함수만 둔다.
// 학생 화면, 선생님 화면, 서버, 혼자 해 보기가 모두 이 파일을 함께 쓴다.
import {
  IDS, ISLANDS, RULES, DEFAULT_PICKS, RuleError, createState, makePlain, picksOf, productOf, act, runBots, botAction, checkPicks, goal, helpPlan, isBroken, others, pathsOf, ridesOf, totalHappy, waitingFor, waysFrom,
} from './engine.mjs';
import { josa } from './ko.mjs';
import * as village from './village.mjs';

const TOWN = village.BUILDINGS;

// found: 차시 끝에 배움 문제로 돌아가, 아이가 답을 떠올린 뒤 눌러서 견주어 보는 말
export const LESSONS = [
  { n: 1, title: '다 가질 수는 없어요', question: '가진 것이 모자랄 때는 어떻게 골라야 할까요?', words: ['희소성', '합리적 선택'], standard: '[4사07-01]', found: '바라는 것을 서로 비교해서, 가장 필요한 하나부터 골라요.' },
  { n: 2, title: '우리끼리만 될까요?', question: '혼자 다 만들 수 없을 때는 어떻게 할까요?', words: ['생산', '소비', '교류'], standard: '[4사07-02]', found: '우리가 만든 것과 이웃이 만든 것을 서로 주고받아요.' },
  { n: 3, title: '한 지역이 멈추면', question: '이웃이 멈췄는데 왜 우리 주민도 기다려야 할까요?', words: ['상호의존'], standard: '[4사07-02]', found: '우리에게 필요한 것이 이웃에게 있어요. 서로 기대어 살기 때문이에요.' },
  { n: 4, title: '우리 반 교류 보고서', question: '우리가 사는 지역은 누구와 무엇을 주고받으면 좋을까요?', words: [], standard: '[4사07-02]' },
];

// 배운 뒤에 붙이는 이름. 게임에서 겪은 다음에만 나온다.
export const WORDS = {
  희소성: { easy: '갖고 싶은 것은 많은데 쓸 수 있는 것은 모자란 상태', here: '별은 모두 세 개씩 붙이고 싶은데 동전은 네 개뿐이었어요.', hereVillage: '바라는 것을 모두 짓고 싶은데 동전이 모자라서 하나만 지을 수 있었어요.', careful: '수가 적다는 뜻이 아니에요. 바라는 것에 비해 모자란 거예요.' },
  '합리적 선택': { easy: '가진 것 안에서 여러 가지를 비교해, 꼭 필요하고 가장 만족할 만한 것을 고르는 일', here: '주민이 좋아하는 것을 알아보고 별을 어디에 붙일지 정했어요.', hereVillage: '주민의 바람을 듣고, 무엇을 먼저 짓고 무엇을 포기할지 정했어요.', careful: '무엇이 꼭 필요한지, 값은 알맞은지 함께 비교해요.' },
  생산: { easy: '생활에 필요한 것을 만들거나, 사람들이 편리하고 즐겁게 지내도록 일해 주는 것', careful: '공장에서 만드는 일만 생산이 아니에요.' },
  소비: { easy: '생활에 필요한 것을 사거나 쓰고, 남이 해 주는 일을 이용하는 것', careful: '돈을 낼 때만이 아니라 먹고, 쓰고, 남이 해 주는 일을 이용하는 것까지예요.' },
  교류: { easy: '지역끼리 물건이나 사람, 기술과 문화를 주고받는 것', here: '우리 것을 이웃 지역에 보내고, 이웃 지역의 물건과 사람을 맞이했어요.', careful: '물건만 오가는 것이 아니에요. 사람도, 사람이 가진 기술도 오가요.' },
  상호의존: { easy: '서로 도움을 주고받으며 기대어 사는 것', here: '한 지역이 멈추자 이웃 지역 주민도 기다려야 했고, 도우니 다 함께 다시 행복해졌어요.', hereBroken: '한 지역이 멈추자 이웃 지역 주민도 기다려야 했어요.', careful: '한쪽만 도움받는 것이 아니라 서로 기대는 거예요.' },
};

// [생산, 소비]. 어떤 행복 네 가지를 골라도 카드 글이 자연스럽게 읽히게 한다. '만들었어요'라고 쓰면 답이 보이므로 무엇을 했는지로 쓴다.
const DEEDS = {
  lunchbox: ['정성껏 도시락을 쌌어요', '도시락을 맛있게 먹었어요'], sneakers: ['튼튼한 운동화를 꿰맸어요', '운동화를 신고 달렸어요'],
  blanket: ['양털을 넣어 이불을 꿰맸어요', '포근한 이불을 덮고 잤어요'], boardgame: ['보드게임 판에 그림을 그렸어요', '보드게임을 하며 웃었어요'],
  picturebook: ['그림책을 쓰고 그렸어요', '그림책을 재미있게 읽었어요'], helmet: ['단단한 헬멧을 조립했어요', '자전거 헬멧을 쓰고 달렸어요'],
  soap: ['비누를 틀에 부어 굳혔어요', '비누로 손을 깨끗이 씻었어요'], tshirt: ['티셔츠에 무늬를 찍었어요', '티셔츠를 입고 나들이했어요'],
  campchair: ['캠핑 의자를 조립했어요', '캠핑 의자에 앉아 쉬었어요'], flowerpot: ['화분에 꽃을 심고 길렀어요', '꽃 화분을 창가에 두었어요'],
  bicycle: ['자전거에 바퀴를 달았어요', '자전거를 타고 달렸어요'], dogtoy: ['강아지 장난감을 꿰맸어요', '강아지 장난감으로 놀아 주었어요'],
  farmer: ['이웃 지역의 과일나무를 돌봐 주었어요', '과수원 농부에게 나무 돌보기를 맡겼어요'], doctor: ['이웃 지역에 가서 진료했어요', '의사에게 진료를 받았어요'],
  builder: ['이웃 지역의 지붕을 고쳐 주었어요', '기술자가 고쳐 준 집에서 쉬었어요'], musician: ['이웃 지역에 가서 연주했어요', '음악가의 연주를 들었어요'],
  author: ['이웃 지역에 가서 이야기를 들려주었어요', '작가가 들려주는 이야기를 들었어요'], lifeguard: ['이웃 지역 물놀이장을 지켜 주었어요', '안전 요원의 도움으로 물놀이를 했어요'], // 카드 글 30자에 맞추려고 '의'를 뺐다
  cleaner: ['이웃 지역에 가서 청소해 주었어요', '청소 전문가가 치워 준 집에서 쉬었어요'], hairdresser: ['이웃 지역에 가서 머리를 다듬어 주었어요', '미용사에게 머리를 맡겼어요'],
  festival: ['이웃 지역에 가서 축제를 열어 주었어요', '진행자가 열어 준 축제를 즐겼어요'], scientist: ['이웃 지역에 가서 별을 알려 주었어요', '과학자 선생님에게 별 이름을 배웠어요'],
  busdriver: ['이웃 지역에 가서 버스를 몰았어요', '기사가 모는 버스를 타고 다녔어요'],
};
const deed = (g, id) => DEEDS[g.islands[id].product.icon];

// 낱말 카드 앞면. 이 반이 게임에서 겪은 일만 말하고, 뒤집기 전에는 낱말을 알려 주지 않는다.
export function wordHere(w, g) {
  const [goods, person] = [cast(g, 'goods')[0], cast(g, 'person')[0]];
  if (w === '생산') return `${goods.at}에서 ${goods.deed[0]}. ${josa(person.name, '은')} ${person.deed[0].replace(/이웃 지역(에 가서|의)? /, '')}.`; // '이웃 지역에 가서'가 있으면 교류라고 해도 맞는 말이 된다;
  if (w === '소비') return `주민이 ${goods.deed[1]}. ${person.deed[1]}.`;
  if (g.plain && WORDS[w].hereVillage) return WORDS[w].hereVillage;
  return (g.quake && !g.quake.fixed && WORDS[w].hereBroken) || WORDS[w].here;
}

const name = (g, id) => g.islands[id].product.name;
const land = (id) => ISLANDS[id].name;
// 아직 탈것이 없을 때: '트럭도 기차도 배도 없어요', '배가 없어요'
const noRide = (id) => {
  const rides = waysFrom(id).map((w) => w.ride);
  return `${rides.length > 1 ? rides.map((r) => `${r}도`).join(' ') : josa(rides[0], '이')} 없어요`;
};
// 지진 소식: 그 지역에서 나가는 길을 그대로 말한다
export const quakeNews = (id) => {
  const cut = waysFrom(id).filter((w) => w.id !== 'sea').map((w) => w.path).map((p, i, all) => (i < all.length - 1 ? josa(p, '과') : p)).join(' ');
  return `${land(id)}의 ${cut ? `${josa(cut, '이')} 끊기고 선착장이` : '선착장과 길이'} 부서졌어요`;
};
const isPerson = (g, id) => g.islands[id].product.as === 'person';
// 네 마을의 물건들 또는 사람들. 반에서 아이들이 지은 건물에 따라 한쪽이 모자랄 수 있어서, 그때는 건너 마을 것으로 채운다
const cast = (g, as) => {
  const ours = IDS.map((id) => ({ ...g.islands[id].product, id, at: land(id) }));
  const more = IDS.map((id) => ({ ...productOf(DEFAULT_PICKS[id]), at: '건너 마을' })).filter((p) => !ours.some((q) => q.icon === p.icon));
  return [...ours, ...more].filter((p) => p.as === as).map((p) => ({ ...p, deed: DEEDS[p.icon] }));
};

// 혼자 해 보기의 1차시 첫 걸음 '마을 만들기'. 내 지역이 정해지기 전이라 방(session)이 생기기 앞에 있고, 그래서 SCRIPT에는 넣지 않는다.
// (SCRIPT의 차례는 저장된 수업이 숫자로 기억하므로 앞에 끼워 넣으면 하던 반이 한 걸음씩 밀린다)
export const VILLAGE_STEP = {
  id: 'village', lesson: 1, kind: 'village', min: 10, title: '우리 마을을 만들어요',
  say: () => '새 땅에 여덟 명이 왔어요. 무엇을 바라는지 먼저 들어 보세요.',
  teacher: {
    do: '처음에 뜨는 미션 카드를 함께 읽어 주세요. 동전 5개로는 시설을 하나만 지을 수 있고, 가장 많은 주민이 바라는 것을 지으면 목표에 닿아요. 바람을 다 들으면 1분 멈추고, 무엇을 지으면 가장 많이 기뻐할지 이야기한 뒤에 짓게 해 주세요. 지은 시설에 따라 우리 지역이 정해져요. 다 지은 뒤 주민이 “왜 제 것은 안 지어 주셨어요?” 하고 물어요. 아이는 다 지으려면 동전이 몇 개 드는지 세어 보고, 까닭을 고른 다음 자기 말로 한 문장을 써요. 이 문장을 두세 명에게 읽게 해 주세요. 취임식에서 한 약속을 지켰는지도 물어봐 주세요. 네 모둠이 다 지으면 [다음]을 눌러 겪은 일에 이름을 붙여요. 우리 마을이 어느 지역이 됐는지는 다음 시간에 둘러봐요.',
    ask: ['왜 다 짓지 못했나요? (바라는 것은 많은데 쓸 수 있는 동전은 모자랐어요. 이것을 희소성이라고 해요)', '동전이 두 배였다면 다 지을 수 있었을까요? 그래도 골라야 할 것이 있었을까요?', '무엇을 지었나요? 까닭은 무엇인가요?', '그것을 짓느라 무엇을 포기했나요?'],
    watch: '값이나 내 마음만 보고 고르는지, 기뻐할 주민 수를 견주는지 봐 주세요. 닮은 지역은 게임 속 이야기이고 실제 통계가 아니에요.',
    rubric: ['상: 바라는 것은 많은데 동전이 모자랐다는 것과, 그래서 무엇을 먼저 골랐는지를 함께 말해요.', '중: 동전이 모자라서 다 못 지었다고 말해요.', '하: 못 지은 것은 말하지만 까닭을 말하기 어려워해요.'],
  },
};

// 마을을 만들고 온 판에서는 글이 달라지는 걸음이 있다. 화면은 늘 이것으로 지금 걸음을 읽는다.
export const stepFor = (step, g) => (g?.plain && step.plain ? { ...step, ...step.plain } : step);

// kind: tour 둘러보기 · stars 별 붙이기 · meet 주민 만나기 · revise 다시 고르기 · words 이름 붙이기 · guess 미리 맞히기
//       day 하루 · why 까닭 고르기 · result 저녁 정리 · sort 나누기 · quake 지진 · domino 차례 맞추기 · council 회의
//       final 우리 기록 · whatif 만약에 · real 진짜 이야기 · report 보고서 · end 축제
export const SCRIPT = [
  // ── 1차시 ─────────────────────────────────────────────
  // 1차시는 합리적 선택으로만 채운다: 마을 만들기(VILLAGE_STEP) → 낱말. 둘러보기와 첫 부탁은 2차시 첫머리로 옮겼다(12/31 선생님: "교류 없이")
  // 별 붙이기 두 걸음은 성질을 쓰는 판에만 나오는데, 지금 화면으로는 그런 판을 만들 수 없다(혼자 판과 선생님이 여는 반 모두 makePlain). 그래서 자리만 지킨다
  {
    id: 'stars1', lesson: 1, kind: 'stars', min: 8, title: '별을 어디에 붙일까요?', skip: (s) => s.worlds.every((w) => w.game.plain), // 별 붙이기는 성질을 쓰는 판(반 수업)에만 있다
    say: () => `동전 하나로 별 하나를 붙여요. 동전은 ${RULES.starCoins}개뿐이에요.`,
    teacher: {
      do: '모둠이 함께 이야기한 뒤에 별을 붙이게 해 주세요. 정답은 없어요.',
      ask: ['모든 칸을 별 셋으로 채우려면 동전이 몇 개 더 있어야 할까요? (4개 더)', '이것을 고르느라 무엇을 포기했나요?'],
      watch: '“골고루 붙이기”와 “한곳에 몰아 주기”가 나오면 두 모둠의 까닭을 비교해 주세요.',
    },
  },
  {
    id: 'stars2', lesson: 1, kind: 'revise', min: 8, title: '그대로 둘까요, 바꿀까요?', skip: (s) => s.worlds.every((w) => w.game.plain),
    say: () => '주민이 좋아한 것에 별을 몇 개 붙였나요? 별을 그대로 두거나 옮겨 보세요.',
    teacher: {
      do: '고르기 전에 모둠끼리 1분 이야기하고, 까닭을 한 문장으로 쓰게 해 주세요.',
      ask: ['무엇을 보고 정했나요?', '별을 옮기면 무엇이 줄어드나요?'],
      watch: '바꾼 것보다 까닭이 중요해요.',
      rubric: ['상: 주민이 좋아한 것과 포기한 것을 함께 들어 까닭을 말해요.', '중: 고른 까닭을 한 가지 말해요.', '하: 고르기는 했지만 까닭을 말하기 어려워해요.'],
    },
  },
  {
    id: 'words1', lesson: 1, kind: 'words', min: 8, title: '겪은 일에 이름을 붙여요', words: ['희소성', '합리적 선택'],
    say: () => '오늘 겪은 일을 어른들은 무엇이라고 부를까요? 하나씩 알아봐요.',
    teacher: {
      do: '“마을을 다 짓지 못했을 때 어땠나요?”로 시작해서, 아이들 말이 나온 다음 낱말을 보여 주세요. 마칠 때는 오늘 알게 된 것을 한 문장으로 말해요.',
      ask: ['원하는 것은 많았나요, 적었나요? 동전은요?', '우리 마을에서 아무도 바라지 않은 시설도 희소할까요? (바라는 주민이 없으니 희소하지 않아요)', '가장 싼 것을 짓는 것이 늘 합리적 선택일까요? (꼭 필요한 것이 먼저예요)'],
      watch: '“개수가 적으면 희소하다”, “싸면 합리적이다”라고 말하면 우리 마을에서 바라던 주민이 몇 명이었는지 되물어 주세요.',
    },
  },
  // ── 2차시 ─────────────────────────────────────────────
  // 2·3·4차시의 첫 걸음에서는 아이들 화면이 지난 시간을 먼저 되짚는다(ui/recap.mjs). 선생님 말의 첫 줄과 첫 물음이 그것이다
  {
    id: 'tour', lesson: 2, kind: 'tour', min: 4, title: '우리 지역을 둘러봐요', plain: { teacher: {
      do: '지난 시간 되짚기: 아이들 화면에서 두리가 무엇을 지었고 왜 다 못 지었는지 물어요. 한두 명에게 먼저 말하게 해 주세요. 그다음 배움 문제를 함께 읽고 시작해요. 네 모둠이 지은 마을이 네 지역이 됐어요. 우리가 지은 시설이 우리 지역에 그대로 있는지 찾아보게 해 주세요.',
      ask: ['지난 시간에 왜 다 짓지 못했나요? (바라는 것은 많은데 동전이 모자랐어요. 희소성이에요)', '우리가 지은 시설은 어디에 있나요?', '우리 지역은 무엇을 만드는 곳인가요? 왜 그것이 특산물이 됐을까요?'],
      watch: '땅을 누르면 걸어간다는 것을 모두 알았는지 봐 주세요. 이웃 모둠이 지은 마을에는 교류를 시작하는 둘째 날에 가 볼 수 있어요.',
    } },
    say: (g, id) => `여기는 ${josa(land(id), '이에요')}. 화살표를 따라 걸어 보세요.`,
    teacher: {
      do: '지난 시간 되짚기: 아이들 화면에서 두리가 지난 시간에 한 일을 물어요. 한두 명에게 먼저 말하게 해 주세요. 그다음 배움 문제를 함께 읽고 시작해요. 모둠마다 맡은 지역으로 들어오기는 쉬는 시간에 미리 해 두면 좋아요.',
      ask: ['지난 시간에 왜 다 가질 수 없었나요? (바라는 것은 많은데 동전이 모자랐어요)', '우리 지역은 무엇을 만드는 곳인가요?', '주민은 몇 가지가 모여야 행복해지나요? (두 가지인 주민도, 세 가지인 주민도 있어요)'],
      watch: '땅을 누르면 걸어간다는 것을 모두 알았는지 봐 주세요.',
    },
  },
  {
    id: 'meet1', lesson: 2, kind: 'meet', min: 10, title: '주민은 무엇을 좋아할까요?', plain: { title: '주민의 첫 부탁', say: () => '주민의 말을 잘 듣고, 무엇이 필요한지 알아맞혀요.', teacher: {
      do: '첫 부탁을 하는 주민을 만나 말을 소리 내어 읽게 해 주세요. 기기를 잡는 친구를 한 명씩 바꿔 주세요.',
      ask: ['주민의 어떤 말을 듣고 알았나요?', '그것은 우리 지역에 있나요, 없나요?'],
      watch: '틀려도 다시 들을 수 있어요. 말에서 까닭을 찾는지 봐 주세요.',
    } },
    say: () => '주민 네 명을 만나 보세요. 말을 잘 듣고, 무엇을 좋아하는지 알아맞혀요.',
    teacher: {
      do: '우리 지역을 돌아다니며 주민 네 명을 만나게 해 주세요. 기기를 잡는 친구를 한 명씩 바꿔 주세요.',
      ask: ['주민의 어떤 말을 듣고 알았나요?', '모두 같은 것을 좋아하나요? 필요한 것도 모두 같나요?'],
      watch: '틀려도 다시 들을 수 있어요. 말에서 까닭을 찾는지 봐 주세요.',
    },
    enter: ['openMeet'],
  },
  {
    id: 'guess1', lesson: 2, kind: 'guess', min: 3, title: '우리 지역 혼자서 몇 명?', about: 1,
    say: (g, id) => `오늘은 ${noRide(id)}. 우리 지역 혼자서 몇 명을 행복하게 할 수 있을까요?`,
    teacher: {
      do: '하루를 시작하기 전에 먼저 맞혀 보게 해 주세요.',
      ask: ['왜 그렇게 생각했나요?'],
      watch: '틀려도 괜찮아요. 뒤에서 자기 생각과 비교해 봐요.',
    },
    enter: ['lockStars'], // 1차시 낱말 걸음에 있던 것을 옮겼다. 먼저 잠그면 엔진이 주민 만나기(openMeet)를 열지 못한다
  },
  {
    id: 'day1', lesson: 2, kind: 'day', min: 3, title: '첫째 날',
    say: (g, id) => (isPerson(g, id) ? `${josa(name(g, id), '이')} 준비됐어요. 함께 주민에게 가 보세요.` : `${josa(name(g, id), '은')} 넉넉해요. 주민에게 전해 보세요.`),
    teacher: {
      do: '3분만 해요. 한 명도 행복해지지 않는 것이 맞아요. 답을 먼저 알려 주지 마세요.',
      ask: ['무엇이 모자란가요?'],
      watch: '주민마다 빈칸이 다르다는 것을 스스로 찾아내는지 봐 주세요.',
    },
    enter: [['startTurn', { trade: false, build: false }]],
  },
  {
    id: 'why1', lesson: 2, kind: 'why', min: 3, title: '왜 한 명도 없을까요?',
    say: () => '열심히 했는데 행복해진 주민이 없어요. 까닭을 골라 보세요.',
    teacher: {
      do: '고른 까닭을 모둠끼리 비교해 주세요.',
      ask: ['모자란 것은 어디에 있나요?', '어떻게 하면 얻을 수 있을까요?'],
      watch: '“이웃 지역과 바꾸면 된다”는 말이 나오면 트럭과 기차와 배를 보여 줄 차례예요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'day2', lesson: 2, kind: 'day', min: 6, title: '둘째 날', open: 'boat',
    say: (g, id) => `${josa(ridesOf(id), '이')} 생겼어요! 찾아온 손님을 맞고, 주민에게 필요한 것이 있는 이웃 지역에 다녀오세요.`,
    teacher: {
      do: `시작하면 두리가 모자란 것을 어떻게 채울지, 뱃사공 할아버지가 이웃 마을 것을 어떻게 얻을지 물어요. 누르기 전에 아이들 생각을 먼저 들어 주세요. 수첩에서 주민마다 필요한 것을 보고, 어느 지역에 갈지 모둠이 정하게 해 주세요. 지역마다 트럭, 기차, 배로 갈 수 있는 이웃이 하나씩 있어요. 타는 곳 팻말에 어디로 가는지 적혀 있어요. 처음 가는 길에는 길동무 두리가 무엇을 구해 올지 물어봐요.`,
      ask: ['무엇을 보내고 무엇을 받아 왔나요?', '이웃 손님은 왜 우리 지역까지 왔을까요?', '동전은 어디에서 생겼고, 어디에 썼나요?'],
      watch: '필요 없는 지역에 먼저 다녀온 모둠이 있으면 수첩을 다시 보게 해 주세요. 이웃 손님은 그 지역 모둠이 바빠도 타는 곳에 늘 와 있어요. 동전은 손님에게 우리 것을 팔아야만 생기고, 하트는 주민을 도와야만 생겨요. 하루에 버는 동전이 적어서 비싼 것만 사면 모자라요. 무엇을 살지 견주게 해 주세요.',
    },
    enter: [['startTurn', { trade: true, build: false }]],
  },
  {
    id: 'result2', lesson: 2, kind: 'result', min: 3, title: '둘째 날 저녁',
    say: () => '첫째 날과 둘째 날은 무엇이 달랐나요?',
    teacher: {
      do: '큰 화면에서 마을 하나를 눌러 보세요. 그 마을에 온 것만 보여서 알아보기 쉬워요. 무엇이 어디에서 왔는지 함께 짚어 주세요.',
      ask: ['첫째 날에는 0명이었는데 둘째 날에는 왜 생겼을까요?', '물건만 오갔나요?', '동전은 누가 주었나요? 하트는 누가 주었나요?'],
      watch: '사람도 트럭과 기차와 배를 타고 갔다는 것을 꼭 짚어 주세요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'day3', lesson: 2, kind: 'day', min: 7, title: '셋째 날', open: 'build',
    say: () => '이제 모은 동전으로 지을 수 있어요. 무엇을 먼저 지을지 모둠이 정해요.',
    teacher: {
      do: '공장은 더 많이, 연구소는 더 좋게 만든다고만 알려 주세요. 목수 아저씨가 한 곳 더 필요한 까닭을 만화로 보여 주고, 아이들이 손으로 지어 봐요. 일터의 이름은 우리 마을에 지은 건물에 따라 달라요. 오늘 일을 마친 모둠은 [초대]를 눌러 친구 마을을 부를 수 있어요. 정해 둔 말만 골라 보내요.',
      ask: ['공장은 한 지역만 지어도 될까요?'],
      watch: '공장을 지으면 다음 날부터 하루에 두 명까지 행복하게 할 수 있어요. 이웃 지역도 지어야 두 개씩 사 올 수 있어요. 아이들이 스스로 알아내게 기다려 주세요. 동전은 알뜰하게 써야 오늘이나 내일 겨우 지을 만큼 모여요. 모자란 모둠은 무엇에 많이 썼는지 하루 결과 보고서에서 찾아보게 해 주세요.',
    },
    enter: [['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'result3', lesson: 2, kind: 'result', min: 3, title: '셋째 날 저녁',
    say: () => '우리 지역 주민을 행복하게 한 것은 누가 만들었나요?',
    teacher: {
      do: '큰 화면에서 마을을 하나씩 눌러, 그 마을 주민을 웃게 한 것이 어디에서 왔는지 짚어 주세요.',
      ask: ['다른 지역이 공장을 지으면 우리 지역에는 어떤 일이 생길까요?'],
      watch: '“우리만 잘하면 된다”는 말이 나오면 3차시에서 다시 물어봐 주세요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'sort2', lesson: 2, kind: 'sort', min: 6, title: '생산일까요, 소비일까요?', words: ['생산', '소비'],
    say: () => '우리가 만든 것은 누가 썼을까요? 우리가 쓴 것은 누가 만들었을까요? 차례대로 따라가 봐요.',
    teacher: {
      do: '생산과 소비의 뜻을 함께 읽고, 한 장면씩 [생산] 칸이나 [소비] 칸으로 끌어서 담아요. 담기 전에 까닭을 먼저 말하게 해 주세요. 앞의 두 장면은 우리가 생산한 것을 이웃이 소비한 이야기, 뒤의 두 장면은 우리가 소비한 것을 이웃이 생산한 이야기라 서로 이어져요.',
      ask: ['우리가 생산한 것은 누가 소비했나요? 우리가 소비한 것은 누가 생산했나요?', '사람이 가서 해 준 일은 어느 쪽일까요?', '물건을 날라 준 트럭 기사와 기관사와 선장은 어느 쪽일까요? (날라 주는 일도 생산이에요)'],
      watch: '“공장에서 만들어야 생산”이라고 생각하는 아이가 많아요. 사람이 해 준 일도 생산이에요.',
      rubric: ['상: 물건으로 한 일과 사람이 해 준 일 모두에서 생산과 소비를 가려내고 까닭을 말해요.', '중: 물건으로 한 일은 가려내지만 사람이 해 준 일은 헷갈려 해요.', '하: 생산과 소비를 헷갈려 해요.'],
    },
  },
  {
    id: 'words2', lesson: 2, kind: 'words', min: 6, title: '겪은 일에 이름을 붙여요', words: ['생산', '소비', '교류'],
    say: () => '생산, 소비, 그리고 마을끼리 주고받는 일! 이야기를 읽고 알맞은 이름을 골라 보세요.',
    teacher: {
      do: '낱말마다 “우리 게임에서는 무엇이었나요?”를 먼저 물어봐 주세요. 마칠 때는 오늘 알게 된 것을 한 문장으로 말해요.',
      ask: ['물건 말고 사람이 오간 것은 무엇이었나요? (물건이 오가면 물적 교류, 사람이 오가며 기술과 솜씨를 나누면 인적 교류예요)', '우리 집이나 우리 지역에서는 무엇이 교류일까요?'],
      watch: '“물건만 교류할 수 있다”고 생각하는 아이가 있어요. 물적 자원과 인적 자원의 예가 하나씩 나오는지 봐 주세요.',
    },
  },
  // ── 3차시 ─────────────────────────────────────────────
  {
    id: 'day4', lesson: 3, kind: 'day', min: 5, title: '넷째 날',
    say: () => '이제 익숙하죠? 손님을 맞고, 사 오고, 전하고, 지어요.',
    teacher: {
      do: '지난 시간 되짚기: 아이들 화면에서 두리가 첫째 날과 둘째 날이 왜 달랐는지 물어요. 한두 명에게 먼저 말하게 해 주세요. 그다음 배움 문제를 함께 읽고, 지난 시간을 이어서 하루를 해요. 역할도 바꿔 주세요.',
      ask: ['첫째 날에는 0명이었는데 둘째 날에는 왜 행복한 주민이 생겼나요? (이웃 지역과 교류해서예요)', '오늘 우리 지역은 누구 덕분에 행복해졌나요?'],
      watch: '하루가 끝나면 모둠마다 주민이 몇 명 행복해졌는지 눈여겨봐 주세요.',
    },
    enter: [['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'quake', lesson: 3, kind: 'quake', min: 2, title: '밤사이 땅이 흔들렸어요', plain: { say: () => '깜짝 놀랐지요? 우리 마을 사람들은 모두 안전해요.' },
    say: (g) => `${quakeNews(g.quake.island)}. 사람들은 모두 안전해요.`,
    teacher: {
      do: '무섭지 않게 전해 주세요. 지진 난 지역의 모둠은 “구조 본부”가 되어 가장 바쁜 일을 맡아요.',
      ask: ['지진이 나면 가장 먼저 무엇을 해야 할까요?'],
      watch: '지진을 겪었거나 무서워하는 아이가 있으면 미리 이야기 나누고, 선생님 화면에서 다른 지역으로 바꿔 주세요.',
    },
    enter: ['endTurn', 'quake'],
  },
  {
    id: 'guess5', lesson: 3, kind: 'guess', min: 2, title: '오늘은 몇 명이 행복해질까요?', about: 5, skip: (s) => s.worlds.every((w) => w.game.plain), // 이 판에서는 가 보고서야 지진이 난 것을 안다
    say: (g, id) => (g.quake.island === id ? '우리 지역이 멈췄어요. 이웃 지역 한 곳은 오늘 몇 명을 행복하게 할 수 있을까요?' : '우리 지역은 멀쩡해요. 오늘 몇 명을 행복하게 할 수 있을까요?'),
    teacher: {
      do: '하루를 시작하기 전에 먼저 맞혀 보게 해 주세요.',
      ask: ['지진이 안 난 지역도 달라질까요?'],
      watch: '“우리 지역은 괜찮으니까 그대로”라는 생각이 많이 나와요. 고쳐 주지 말고 겪게 해 주세요.',
    },
  },
  {
    id: 'day5', lesson: 3, kind: 'day', min: 4, title: '다섯째 날',
    say: (g, id) => (g.quake.island === id ? '우리가 구조 본부예요. 부서진\u00a0곳 세\u00a0군데를 찾아 주세요.' : '평소처럼 이웃 지역에 다녀와서 주민에게 전해 보세요.'),
    teacher: {
      do: '구조 본부 모둠은 부서진 곳을 찾고, 다른 모둠은 평소처럼 하루를 해요.',
      ask: ['무엇이 평소와 다른가요?'],
      watch: '모둠마다 한두 명은 행복해질 수 있고, 멈춘 지역 것이 필요한 주민은 기다리게 돼요. “왜 안 돼요?”라는 말이 나오면 빈칸을 함께 봐 주세요.',
    },
    enter: [['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'domino', lesson: 3, kind: 'domino', min: 5, title: '무엇이 차례로 멈췄을까요?',
    say: (g) => {
      const q = g.quake.island;
      const today = IDS.reduce((n, id) => n + g.history.at(-1).islands[id].happy, 0);
      const wait = IDS.reduce((n, id) => n + waitingFor(g, q, id).length, 0);
      return `오늘은 ${today}명이 행복해졌어요. ${josa(name(g, q), '을')} 기다리는 주민은 ${wait}명이에요. 멈춘 차례대로 카드를 눌러 보세요.`;
    },
    teacher: {
      do: '큰 화면의 지도에서 길이 끊기고 빈칸이 생기는 것을 함께 봐 주세요.',
      ask: ['오늘 행복해진 주민과 기다리는 주민은 무엇이 달랐나요?', '우리 지역이 멈췄다면 누가 힘들었을까요?'],
      watch: '바로 옆만이 아니라 그다음까지 이어 말하는지 봐 주세요. “교류하면 위험하다”는 말이 나오면 “혼자 살았다면 괜찮았을까요? 첫째 날은 몇 명이었죠?”라고 되물어 주세요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'council', lesson: 3, kind: 'council', min: 9, title: '우리는 어떻게 할까요?',
    say: (g, id) => (g.quake.island === id ? '이웃 지역에 무엇이 필요한지 알려 주세요.' : '돈을 모을까요, 사람을 보낼까요, 지켜볼까요? 까닭도 함께 정해요.'),
    teacher: {
      do: '① 구조 본부의 부탁 듣기 ② 모둠 생각 정하기 ③ 다른 모둠 까닭 듣기 ④ 다시 정하기 차례로 해 주세요.',
      ask: ['다른 모둠의 까닭을 듣고 생각이 달라졌나요?', '그 도움은 우리 지역에 어떤 일을 가져올까요?', '모두가 지켜보기만 했다면 어떻게 됐을까요?'],
      watch: '지켜보기를 골라도 나무라지 말고 까닭을 들어 주세요. 결과는 다음 날 스스로 겪어요.',
      rubric: ['상: 두 지역이 서로 무엇을 주고받는지 들어 까닭을 말해요.', '중: 한 지역의 처지만 들어 까닭을 말해요.', '하: 고르기는 했지만 까닭을 말하기 어려워해요.'],
    },
  },
  {
    id: 'day6', lesson: 3, kind: 'day', min: 5, title: '여섯째 날', open: 'repair',
    say: (g, id) => (isBroken(g, id) ? '아직 고치는 중이에요. 무엇이 더 필요한지 살펴보세요.' : g.quake.fixed ? `${josa(ridesOf(g.quake.island), '이')} 다시 다녀요! 주민들이 기다리고 있어요.` : `${josa(land(g.quake.island), '은')} 아직 고치는 중이에요. 오늘은 어떻게 될까요?`),
    teacher: {
      do: '회의에서 정한 대로 이루어진 하루예요.',
      ask: ['도운 지역에는 무엇이 돌아왔나요?'],
      watch: '모금함과 사람 칸이 둘 다 차야 다시 움직여요.',
    },
    enter: ['settleHelp', ['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'result6', lesson: 3, kind: 'result', min: 3, title: '여섯째 날 저녁',
    say: (g) => (g.quake.fixed ? '도움이 오간 뒤 네 지역이 어떻게 달라졌는지 살펴보세요.' : '아직 기다리는 주민이 많아요. 무엇이 모자랐을까요?'),
    teacher: {
      do: '구조 본부가 보낸 편지를 한 명이 소리 내어 읽게 해 주세요.',
      ask: ['도와준 지역만 손해를 봤나요?'],
      watch: '“도와줬더니 우리도 다시 행복해졌다”는 말이 나오는지 봐 주세요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'council2', lesson: 3, kind: 'council', min: 5, title: '다시 한번 정해요', skip: (s) => s.worlds.every((w) => w.game.step !== 'council'),
    say: (g, id) => (g.quake.fixed ? '우리 네 지역은 다시 움직여요. 다른 친구들을 기다려 주세요.' : g.quake.island === id ? '아직 모자란 것이 있어요. 이웃 지역에 다시 부탁해 보세요.' : `아직 ${josa(land(g.quake.island), '이')} 움직이지 않아요. 모자란 칸을 보고 다시 정해요.`),
    teacher: {
      do: '모자란 칸이 무엇인지 함께 본 다음 다시 정하게 해 주세요.',
      ask: ['무엇이 달라지면 네 지역이 다시 움직일까요?'],
      watch: '처음 생각을 바꾸는 것도 좋은 토의라고 말해 주세요. 이 회의까지 하면 44분이 되니, 낱말 붙이기는 4차시를 열 때 해도 돼요.',
    },
  },
  {
    id: 'words3', lesson: 3, kind: 'words', min: 4, title: '이런 사이를 뭐라고 부를까요?', words: ['상호의존'], naming: true,
    say: (g) => (g.quake.fixed ? '한 지역이 멈추면 이웃도 기다리고, 도우면 다시 모두 행복했어요.' : '한 지역이 멈추자 이웃 지역 주민도 기다려야 했어요. 이렇게 서로 기대는 사이에 이름을 지어 주세요.'),
    teacher: {
      do: '모둠이 지은 이름을 먼저 나눈 다음 “상호의존”을 보여 주세요. 마칠 때는 오늘 알게 된 것을 한 문장으로 말해요.',
      ask: ['우리 집, 우리 학교는 누구와 이런 사이인가요?'],
      watch: '한쪽만 돕는 사이가 아니라 “서로”라는 말이 나오는지 봐 주세요.',
    },
    enter: ['settleHelp'],
  },
  // ── 4차시 ─────────────────────────────────────────────
  {
    id: 'day7', lesson: 4, kind: 'day', min: 6, title: '일곱째 날, 마지막 날',
    say: (g, id) => {
      if (isBroken(g, id)) return '마지막 날이에요. 우리 지역에 무엇이 모자란지 살펴보세요.';
      if (totalHappy(g) === goal()) return `주민 ${goal()}명이 모두 행복해졌어요! 이웃 지역에 인사하러 가 볼까요?`;
      return g.islands[id].happy === RULES.residents ? '우리 지역 주민은 모두 행복해요! 이웃 지역에 인사하러 가 볼까요?' : '마지막 날이에요. 남은 주민을 행복하게 해 주세요.';
    },
    teacher: {
      do: '지난 시간 되짚기: 아이들 화면에서 두리가 어느 지역 길이 끊겼고 왜 다른 지역 주민도 기다렸는지 물어요. 한두 명에게 먼저 말하게 해 주세요. 그다음 배움 문제를 함께 읽고 마지막 하루를 해요. 먼저 끝낸 모둠은 이웃 지역 모둠을 도와주게 해 주세요.',
      ask: ['길이 끊긴 곳은 한 지역인데 왜 다른 지역 주민도 기다렸나요? (서로 기대어 살아서예요. 상호의존이에요)', '우리 반은 모두 몇 명을 행복하게 했을까요?'],
      watch: '모둠끼리 순위를 매기지 않고 네 지역을 합쳐 말해 주세요.',
    },
    enter: [['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'final', lesson: 4, kind: 'final', min: 4, title: '우리 네 지역의 기록',
    say: () => '일곱 날 동안 네 지역이 함께 만든 기록이에요.',
    teacher: {
      do: '그래프에서 조금만 늘어난 날과 많이 늘어난 날을 찾아보게 해 주세요.',
      ask: ['언제 가장 많이 늘었나요? 까닭은 무엇일까요?', '지역마다 만든 것이 달랐어요. 왜 서로 달랐을까요? (게임에서는 마을마다 지은 것이 달라서예요. 진짜 지역은 땅과 날씨, 사람들의 솜씨가 달라서예요)'],
      watch: '숫자보다 “왜”를 말하는지 봐 주세요.',
    },
    enter: ['endTurn', 'finish'],
  },
  {
    id: 'whatif', lesson: 4, kind: 'whatif', min: 7, title: '만약에 이랬다면?',
    say: () => '교류가 없었다면, 아무도 돕지 않았다면 몇 명이었을까요?',
    teacher: {
      do: '막대를 보기 전에 먼저 맞혀 보게 하고, 하나씩 열어 주세요.',
      ask: ['세 기록을 가장 크게 가른 것은 무엇인가요?', '하나만 바꿀 수 있다면 무엇을 바꾸고 싶나요?'],
      watch: '“혼자”와 “함께”, “지켜보기”와 “돕기”를 비교해 말하는지 봐 주세요.',
    },
  },
  {
    id: 'real', lesson: 4, kind: 'real', min: 7, title: '진짜 우리나라 이야기',
    say: () => '진짜로 있었던 일이에요. 우리 게임의 무엇과 닮았는지 이어 보세요.',
    teacher: {
      do: '네 이야기를 한 모둠씩 읽고 게임과 닮은 점을 말하게 해 주세요.',
      ask: ['한쪽만 도왔을까요? (대구가 광주에 마스크 1만 장을 보냈고, 대구가 힘들어지자 광주도 마스크와 병원 자리를 보탰어요)', '우리가 사는 지역에는 어떤 교류가 있을까요?', '트럭으로 간 길, 기차로 간 길, 배로 간 길은 어디일까요?', '축제를 보러 오가는 것도 교류일까요?', '지도에서 네 곳을 찾아볼까요?'],
      watch: '우리가 사는 지역의 특산물이나 축제를 떠올리게 도와주세요.',
    },
  },
  {
    id: 'report', lesson: 4, kind: 'report', min: 12, title: '우리 모둠 교류 보고서',
    say: () => '우리가 한 일과 까닭을 써서 보고서를 완성해요. 이름은 쓰지 않아요.',
    teacher: {
      do: '공책에 저마다 한 줄씩 쓴 다음, 모둠이 함께 골라 화면에 옮겨요. 다 쓰면 모둠끼리 바꿔 읽어요.',
      ask: ['우리가 사는 지역은 어느 지역과 어떤 물건을 주고받으면 좋을까요?', '어떤 사람이 오가서 무슨 일을 해 주면 좋을까요?'],
      watch: '물건과 사람이 하나씩 들어 있는지, 까닭이 있는지 봐 주세요.',
      rubric: ['상: 물건과 사람 교류의 예를 들어, 지역이 서로 돕는 관계임을 까닭과 함께 써요.', '중: 교류의 예를 들어 좋은 점을 한 가지 써요.', '하: 교류한 물건이나 사람을 하나 써요.'],
    },
  },
  {
    id: 'end', lesson: 4, kind: 'end', min: 3, title: '네 지역의 잔치',
    say: () => '네 지역이 함께 만든 행복이에요. 모두 애썼어요!',
    teacher: {
      do: '한 문장씩 소감을 나누며 마쳐 주세요.',
      ask: ['오늘 집에 가서 “교류”로 온 물건을 하나 찾아볼까요? (과일 상자나 급식표에서 어느 지역에서 왔는지 찾아요)'],
      watch: '저장 파일을 받아 두면 나중에 아이들 글을 다시 볼 수 있어요.',
    },
  },
];

export const STEP = Object.fromEntries(SCRIPT.map((s, i) => [s.id, { ...s, index: i }]));
export const stepOf = (session) => (session.building ? VILLAGE_STEP : SCRIPT[session.at]);
// 차시의 첫 걸음. 판에 따라 건너뛰는 걸음(별 붙이기)은 세지 않는다. 그래서 1차시는 낱말 걸음이다(그 앞은 SCRIPT 밖의 마을 만들기)
export const firstOf = (lesson) => SCRIPT.findIndex((s) => s.lesson === lesson && !s.skip);

// 미리 맞히기에서 고를 수. 학생 화면, 큰 화면, 미리 보기가 함께 쓴다.
export const GUESSES = { guess1: [0, 1, 2, 4], guess5: [0, 1, 2, 3] };


// ── 까닭 고르기 ──────────────────────────────────────────────────────
// 아이들이 처음부터 다 쓰기 어려우니 셋 가운데 고르고 이어 쓴다.
export const REASONS = {
  stars2: ['우리 지역 주민이 좋아하는 것이라서', '이웃 지역 주민도 좋아할 것 같아서', '다른 별을 포기해도 이것이 더 중요해서'],
  money: () => ['천막과 먹을 것을 사려면 돈이 필요해서', '우리 지역에 동전이 조금 남아서', '나중에 우리도 도움받을 수 있어서'],
  people: () => ['부서진 곳을 고칠 사람이 더 필요해서', '함께 하면 빨리 끝나서', '우리 지역에도 도움이 되는 일이라서'],
  watch: () => ['우리 지역도 동전이 모자라서', '무엇이 필요한지 먼저 묻고 싶어서', '스스로 할 시간이 필요할 것 같아서'],
};

// 진짜 이야기 넷. 출처는 docs/조사.md와 화면 아래에 함께 적는다.
// before는 맞히기 전에 보이는 그림(어떻게 오갔는지), art는 맞힌 뒤에 보이는 그림(무엇이 오갔는지)이다.
export const REAL = [
  { id: 'market', art: 'goods', before: 'ui-truck', place: '경상북도 ↔ 전남광주', year: '2026년', text: '경주에서 두 지역이 함께 장터를 열고, 서로의 좋은 농산물과 특산물을 알렸어요.', like: 'goods', source: '헤럴드경제 2026.11.2', url: 'https://biz.heraldcorp.com/article/10921951' },
  { id: 'jeju', art: 'goods', before: 'ui-boat', place: '육지 ↔ 제주', year: '2020년', text: '제주로 가는 많은 물건은 트럭째 배에 실려 바다를 건너요.', after: '제주에서 키운 귤도 배를 타고 육지로 와요.', like: 'goods', source: '바이라인네트워크 2020.4.8', url: 'https://byline.network/2020/04/08-24/' },
  { id: 'doctor', art: 'people', before: 'ui-aid', place: '대구 ↔ 광주', year: '2020년', text: '코로나19로 대구에 환자가 많아지자, 광주 의사들이 도우러 갔어요.', after: '그보다 먼저 대구도 광주에 마스크 1만 장을 보냈대요. 서로 도왔어요!', like: 'people', source: '대구역사문화대전', url: 'https://daegu.grandculture.net/daegu/toc/GC40000038' },
  { id: 'hwacheon', art: 'people', pic: 'fig-boy-happy', before: 'ui-balloon', place: '여러 곳 → 강원 화천', year: '2026년', text: '화천에서 산천어축제가 열린 23일 동안, 약 159만 명이 찾아왔어요.', after: '화천 농부들은 축제장에서 농산물도 팔았대요.', like: 'people', source: '서울경제 2026.2.7', url: 'https://m.sedaily.com/article/20006251' },
];
// 맞힌 뒤에는 2차시에 배운 이름으로 다시 부른다
export const LIKED = { goods: '물건이 오갔어요: 물적 교류', people: '사람이 오갔어요: 인적 교류', money: '돈을 보내 어려운 이웃을 도왔어요' };
// 틀렸을 때: 그 답이 맞으려면 글에 무엇이 나와야 하는지 되짚는다
export const UNLIKE = { goods: '어떤 물건이 오갔는지 글에 나오나요?', people: '누가 다른 곳으로 갔는지 글에 나오나요?', money: '돈을 보냈다는 말이 글에 나오나요?' };
export const LIKE = { goods: '물건을 주고받거나 함께 알린 일', people: '사람이 가서 돕거나 함께 즐긴 일', money: '돈을 보내 도운 일' };

// 게임 속 네 지역이 본뜬 진짜 곳. 4차시 '진짜 우리나라 이야기'에서 카드를 다 이은 뒤에 밝힌다.
export const MODELS_TITLE = '게임 속 네 지역은 진짜 여기를 본떴어요';
export const MODELS = [
  { id: 'A', place: '전북 김제', text: '지평선이 보이는 넓은 들에서 쌀이 많이 나요.' },
  { id: 'B', place: '전남 목포 고하도', text: '옛날에 목화를 키우던 섬이에요.' },
  { id: 'C', place: '강원 대관령', text: '높이 832m 고개예요. 겨울이 길고 눈이 많이 와요.' },
  { id: 'D', place: '제주 서귀포', text: '밭에서 귤을 키우는 집이 8천 집이 넘어요.' },
];

// 생산과 소비 카드 네 장. 한 가지를 끝까지 따라가게 잇는다(12/30 선생님: "연결시켜야 되는데 질문이 연결되는 느낌이 아니었어").
// 우리가 생산한 것 → 이웃이 소비 / 우리가 소비한 것 → 거슬러 가면 이웃이 생산. 우리 것이 물건이면 이웃 것은 사람(그 반대도)이라 둘 다 나온다.
// 진짜 하루 두 문제에서 틀렸을 때 끝에 한 번 더 묻는 것: 같은 사람이 생산도 하고 소비도 한다
const BOTH = { id: 'c7', icon: 'lunchbox', as: 'goods', answer: 'use', ask: '기사님이 점심에 한 일은 생산일까요, 소비일까요?',
  scene: '버스 기사님이 아침 내내 버스를 운전했어요.', text: '점심에는 도시락을 사서 먹었어요', right: '맞아요! 운전할 때는 생산, 도시락을 사 먹을 때는 소비예요. 한 사람이 둘 다 해요.' };
export function sortCards(g, id = IDS[0]) {
  const as = g.islands[id].product.as;
  const ours = cast(g, as).find((p) => p.id === id);
  const list = cast(g, as === 'person' ? 'goods' : 'person').filter((p) => p.id !== id);
  const theirs = list.find((p) => g.islands[id].residents.some((r) => r.happy && r.needs.includes(p.id))) ?? list[0]; // 되도록 우리 주민을 정말로 웃게 한 것
  const made = (p) => (p.as === 'person' ? '물건은 안 만들었지만 사람들에게 필요한 일을 해 주었으니 생산이에요.' : '필요한 것을 만들었으니 생산이에요.');
  const used = (p) => (p.as === 'person' ? '남이 해 준 일을 이용했으니 소비예요.' : '필요한 것을 사서 썼으니 소비예요.');
  const person = as === 'person';
  return [
    { id: 'c1', icon: ours.icon, as, answer: 'make', ask: '우리 마을이 한 일은 생산일까요, 소비일까요?',
      scene: person ? `우리 마을 ${josa(ours.name, '이')} 이웃 마을 손님을 따라나섰어요.` : '우리 마을 일터에서는 아침 일찍부터 모두 바빴어요.',
      text: person ? `${josa(ours.name, '이')} ${ours.deed[0]}` : `우리 마을에서 ${ours.deed[0]}`,
      right: `맞아요! ${made(ours)} 그럼 ${person ? '누가 이 도움을 받았을까요?' : `이 ${josa(ours.name, '은')} 누가 썼을까요?`}` },
    { id: 'c2', icon: ours.icon, as, answer: 'use', ask: '이웃 주민이 한 일은 생산일까요, 소비일까요?',
      scene: person ? `방금 우리 마을에서 간 ${josa(ours.name, '을')} 이웃 주민이 반갑게 맞았어요.` : `방금 우리가 만든 그 ${josa(ours.name, '을')} 이웃 손님이 동전을 내고 사 갔어요.`,
      text: `이웃 주민이 ${ours.deed[1]}`, right: `맞아요! ${used(ours)} 우리가 생산한 것을 이웃이 소비했어요!` },
    { id: 'c3', icon: theirs.icon, as: theirs.as, answer: 'use', ask: '우리 주민이 한 일은 생산일까요, 소비일까요?',
      scene: `이번에는 우리 주민 차례예요. 촌장님이 ${josa(theirs.name, '을')} ${theirs.as === 'person' ? '모셔 왔어요' : '사 왔어요'}.`,
      text: `우리 주민이 ${theirs.deed[1]}`, right: `맞아요! ${used(theirs)} 그럼 이것은 누가 생산했을까요?` },
    { id: 'c4', icon: theirs.icon, as: theirs.as, answer: 'make', ask: '이웃 마을이 한 일은 생산일까요, 소비일까요?',
      scene: theirs.as === 'person' ? `방금 그 ${josa(theirs.name, '은')} ${theirs.at}에서 왔어요.` : `방금 그 ${josa(theirs.name, '이')} 어디에서 왔는지 ${theirs.at}까지 거슬러 가 봐요.`,
      text: theirs.as === 'person' ? `${josa(theirs.name, '이')} ${theirs.deed[0]}` : `${theirs.at}에서 ${theirs.deed[0]}`,
      right: `맞아요! ${made(theirs)} 이웃이 생산한 것을 우리가 소비했어요!` },
    // 게임에서 겪은 것을 내 진짜 하루에서 한 번 더 가려낸다
    { id: 'c5', icon: 'lunchbox', as: 'goods', answer: 'use', ask: '우리가 한 일은 생산일까요, 소비일까요?',
      scene: '이번에는 진짜 우리 하루예요. 점심시간이 되었어요.', text: '우리는 급식실에서 밥을 맛있게 먹었어요', right: '맞아요! 만들어 준 것을 먹었으니 소비예요. 밥을 지어 주신 분은 생산을 했지요.' },
    { id: 'c6', icon: 'busdriver', as: 'person', answer: 'make', ask: '기사님이 한 일은 생산일까요, 소비일까요?',
      scene: '학교가 끝나고 버스 정류장에 갔어요.', text: '기사님이 버스를 운전해 주셨어요', right: '맞아요! 우리가 편하게 다니도록 일해 주셨으니 생산이에요. 그 기사님도 점심을 사 먹을 때는 소비를 해요.' },
  ].map((c) => (c.id < 'c5' ? c : { ...c, again: BOTH }));
}

// 멈춘 차례. 지진 난 지역과 우리 지역이 다르게 읽는다.
// 그 지역으로 가는 길(산길, 기찻길, 뱃길)이 모두 끊긴다. 길과 탈것의 이름은 engine.mjs의 pathsOf, ridesOf에서 가져온다.
export function dominoCards(g, id) {
  const q = g.quake.island;
  const what = name(g, q);
  const us = q === id ? '이웃 지역' : '우리 지역';
  return [
    { id: 'd1', text: `${josa(land(q), '으로')} 가는 ${josa(pathsOf(q), '이')} 끊겼어요` },
    { id: 'd2', text: isPerson(g, q) ? `${josa(what, '이')} ${josa(ridesOf(q), '을')} 탈 수 없어요` : `${josa(what, '을')} ${ridesOf(q)}에 실을 수 없어요` },
    { id: 'd3', text: `${us} 상자에 ${what} 칸이 비었어요` },
    { id: 'd4', text: `${us} 주민이 ${josa(what, '을')} 기다려요` },
  ];
}

// 우리 섬이 정말로 다녀온 이웃 섬. 보고서에 없던 일을 쓰지 않으려고 기록에서 센다.
export const tradedWith = (g, id) => others(id).filter((k) => g.history.some((h) => h.islands[id].bought[k] > 0));

// 회의마다 우리 섬이 한 일과 그때 쓴 까닭. answers는 { 걸음: { 섬: 답 } }.
export function helpStory(g, id, answers = {}) {
  return (g.quake?.rounds ?? []).flatMap((r, i) => {
    const pick = r.picks[id];
    if (!pick) return [];
    const gave = r.give[id] ?? 0;
    const a = answers[['council', 'council2'][i]]?.[id] ?? {};
    return [{
      pick, gave, why: [a.why, a.more].filter(Boolean).join(' '),
      did: pick === 'people' ? '고칠 사람을 보냈어요' : pick === 'watch' ? '먼저 지켜보았어요' : gave ? `모금함에 동전 ${gave}개를 보탰어요` : '돈을 보태려고 했는데 모금함이 벌써 찼어요',
    }];
  });
}

// ── 한 반의 상태 ─────────────────────────────────────────────────────
// building: 네 모둠이 저마다 마을을 짓는 것부터 한다(선생님이 여는 반). 아니면 네 지역이 정해진 채로 둘러보기부터
export function createSession({ worlds = 1, seed = 1, picks = DEFAULT_PICKS, quakeIsland = 'C', now = 0, building = false } = {}) {
  checkPicks(picks);
  const n = Math.min(3, Math.max(1, Math.floor(worlds) || 1));
  return {
    v: 2, // 2: 둘러보기와 첫 부탁이 2차시로 간 차례(12/31). 1은 reviveSession이 가려 받는다
    seed,
    picks,
    quakeIsland,
    at: 0,
    ...(building && { building: true }),
    since: now,
    timer: { endsAt: now + (building ? VILLAGE_STEP : SCRIPT[0]).min * 60000, paused: false, left: 0 },
    worlds: Array.from({ length: n }, (_, i) => {
      const w = makeWorld(seed + i * 101, picks);
      return building ? { ...w, game: makePlain(w.game), build: newBuild() } : w;
    }),
    undo: null,
  };
}
const makeWorld = (seed, picks) => ({
  game: createState({ seed, picks }),
  seats: { A: 'bot', B: 'bot', C: 'bot', D: 'bot' }, // 'team' | 'bot'
  answers: {}, // answers[걸음][섬] = { 이름: 값 }
  botAt: {},
});

// ── 반이 함께 마을 짓기 ── 네 모둠이 저마다 마을을 짓고, 끝낸 차례대로 닮은 지역을 하나씩 맡는다(village.mjs의 assign).
// 태블릿은 늘 처음 앉은 자리(모둠 번호, A~D)로 이어지고, 그 자리가 맡은 지역은 islandOf로 찾는다.
const newBuild = () => ({ order: [], done: {}, draft: {}, home: {} });
export const islandOf = (session, world, seat) => (session.building ? seat : (session.worlds[world]?.place?.[seat] ?? seat));
export function groupOf(session, world, island) { // 그 지역을 맡은 모둠 번호
  const place = session.building ? null : session.worlds[world]?.place;
  return world * 4 + IDS.indexOf(place ? IDS.find((seat) => place[seat] === island) : island) + 1;
}
export const seedOf = (world, seat) => world.game.seed * 4 + IDS.indexOf(seat); // 네 자리에 다른 주민이 온다(가장 바라는 것이 저마다 다르다)
// 태블릿이 보낸 마을을 규칙대로 다시 지어 본다. 규칙에 안 맞으면 까닭을 던진다
export function villageFrom(seed, m = {}) {
  let v = village.createVillage({ seed });
  try {
    for (const id of [m.built ?? []].flat().slice(0, village.VILLAGE.lots)) v = village.act(v, { type: 'build', id });
    if (m.miss) v = village.act(v, { type: 'miss', id: m.miss });
  } catch (e) {
    if (!(e instanceof village.VillageError)) throw e;
    deny('village', e.message);
  }
  if (!v.built.length) deny('village', '시설을 하나는 지어야 해요.');
  const lots = village.lotsOf({ lots: m.lots, built: v.built });
  return {
    built: v.built, miss: v.miss, wish: village.wishOf(v),
    lots: lots.filter(Boolean).sort().join() === [...v.built].sort().join() ? lots : village.lotsOf({ built: v.built }),
    why: typeof m.why === 'string' ? cleanValue(m.why) : null, vow: ['listen', 'fair', 'save'].includes(m.vow) ? m.vow : null,
  };
}
// 못 끝낸 모둠과 컴퓨터가 맡은 자리: 기뻐할 주민이 가장 많은 것을 짓는다
export function villageFor(seed) {
  const v = village.createVillage({ seed });
  const can = village.worth(v).sort((a, b) => village.gain(v, b) - village.gain(v, a));
  return villageFrom(seed, { built: [can[0]] });
}
function buildVillage(w, seat, msg) {
  const b = w.build;
  if (b.done[seat]) return; // 같은 모둠의 다른 태블릿이 먼저 끝냈다
  const made = villageFrom(seedOf(w, seat), msg.village);
  if (msg.op === 'draft') b.draft[seat] = made;
  else if (msg.op === 'settle') {
    b.done[seat] = made;
    b.order.push(seat);
    b.home[seat] = village.assign(b.order.map((k) => b.done[k])).at(-1); // 먼저 끝낸 모둠의 지역은 바뀌지 않는다
  } else deny('unknown', '지금은 할 수 없는 일이에요.');
}
// 지은 건물에서 나는 특산물(건물 하나에 특산물 하나)
const pickOf = (id) => picksOf(TOWN[id].set)[TOWN[id].home];
// 모두 지었으면 네 마을이 네 지역이 되어 교류가 시작된다
function openTowns(s) {
  s.worlds = s.worlds.map((w, i) => {
    const b = w.build;
    const rest = IDS.filter((k) => !b.done[k]).sort((x, y) => (w.seats[y] === 'team') - (w.seats[x] === 'team'));
    const order = [...b.order, ...rest];
    const made = order.map((k) => b.done[k] ?? b.draft[k] ?? villageFor(seedOf(w, k)));
    const home = village.assign(made);
    const land = (f) => Object.fromEntries(order.map((k, n) => [home[n], f(k, n)]));
    const fresh = makeWorld(s.seed + i * 101, land((_, n) => ({ ...pickOf(made[n].built[0]), climate: s.picks[home[n]].climate })));
    Object.assign(makePlain(fresh.game), { towns: land((_, n) => made[n]) });
    return { ...fresh, seats: land((k) => w.seats[k]), place: Object.fromEntries(order.map((k, n) => [k, home[n]])) };
  });
  delete s.building;
}

// ── 친구 마을 초대 ── 서로 다른 태블릿의 두 모둠이 주고받는다. 정해 둔 말만 오가고, 아이가 쓴 글이나 이름은 보내지 않는다
export const INVITE_SAY = {
  goods: (g, from) => `우리 마을에는 ${josa(name(g, from), '이')} 있어요. ${isPerson(g, from) ? '만나러' : '구하러'} 오세요!`,
  town: (g, from) => `우리가 지은 ${josa(TOWN[g.towns?.[from]?.built[0]]?.name ?? '마을', '을')} 구경하러 오세요!`,
  swap: (g, from, to) => `우리에게는 ${josa(name(g, to), '이')} 필요하고, 우리 마을에는 ${josa(name(g, from), '이')} 있어요. 서로 주고받아요!`,
};
export const INVITE_WORD = { cool: '마을이 정말 멋졌어요!', thanks: '필요한 것을 구했어요. 고마워요!', again: '다음에는 우리 마을에 놀러 오세요!' };
// state: sent 보냄 → yes 갈게요 | no 나중에 → came 다녀감
function invite(w, me, msg, step) {
  const g = w.game;
  const list = (w.invites ??= []);
  if (step.kind !== 'day' || !g.trade || g.step !== 'turn') deny('step', '초대는 이웃과 오갈 수 있는 낮에만 해요.');
  if (msg.op === 'send') {
    const { to, say } = msg;
    if (!IDS.includes(to) || to === me || !Object.hasOwn(INVITE_SAY, String(say))) deny('invite', '초대할 마을과 말을 다시 골라 주세요.');
    if (w.seats[to] !== 'team') deny('invite', '그 마을에는 지금 친구가 없어요.');
    if (isBroken(g, me) || isBroken(g, to)) deny('invite', '지금은 그 마을에 소식이 닿지 않아요.');
    if (list.some((x) => x.from === me && x.to === to && x.turn === g.turn)) deny('invite', '이 마을은 오늘 벌써 초대했어요.');
    list.push({ n: (w.inviteNo = (w.inviteNo ?? 0) + 1), from: me, to, say, turn: g.turn, state: 'sent' });
    w.invites = list.slice(-24);
    return;
  }
  const x = list.find((k) => k.n === msg.n && k.to === me && k.turn === g.turn) ?? deny('invite', '오늘 받은 초대가 아니에요.');
  if (msg.op === 'reply' && ['sent', 'no'].includes(x.state)) x.state = msg.yes === true ? 'yes' : 'no';
  else if (msg.op === 'came' && x.state === 'yes' && Object.hasOwn(INVITE_WORD, String(msg.word))) Object.assign(x, { state: 'came', word: msg.word });
}

// 학생에게는 자기 세계만 보낸다(되돌리기 자료도 뺀다).
export function viewFor(session, world) {
  return {
    ...session,
    undo: null,
    canUndo: !!session.undo,
    worlds: session.worlds.map((w, i) => (world == null || i === world ? w : { brief: true, total: totalHappy(w.game) })),
  };
}

const clone = (v) => JSON.parse(JSON.stringify(v));
const deny = (code, message) => {
  throw new RuleError(code, message);
};

const ALLOW = {
  stars: ['stars'],
  revise: ['stars'],
  meet: ['meet'],
  day: ['meet', 'sell', 'trade', 'deliver', 'build', 'survey'],
  council: ['help', 'survey'],
};
const ANSWER_KEY = /^[a-z][a-zA-Z0-9]{0,15}$/;

// 화면에 되비칠 글은 짧게, 전화번호처럼 보이는 숫자는 가린다.
export function cleanValue(v) {
  if (typeof v === 'boolean' || v === null) return v;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
  if (Array.isArray(v)) return v.slice(0, 8).map((x) => (typeof x === 'object' ? null : cleanValue(x)));
  if (typeof v !== 'string') deny('answer', '다시 한번 적어 주세요.');
  return v
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\d[\d\s.-]{6,}\d/g, '●●●')
    .slice(0, 160);
}

// ── 문제 ── 한 번에 하나씩. scene(무슨 일이 있었나) → ask(물음) → picks 고르기(또는 write 낱말 쓰기) → right(까닭)
// 1차시 끝: 낱말 카드를 읽고 쓴 다음 그 낱말의 문제를 푼다(of: 어느 낱말의 문제인가).
// 희소성: 바라는 사람보다 모자란 것 → 없어도 바라는 사람이 없으면 희소하지 않다(우리 마을 이야기) → 낱말 쓰기
// 합리적 선택: 가장 싸다고 합리적 선택은 아니다(우리 마을 이야기) → 꼭 필요한 것을 먼저
// again: 처음에 틀렸을 때만 끝에 한 번 더 묻는 다른 이야기. 둘 가운데 고르기는 틀리면 남은 것이 답이라, 알고 맞혔는지 여기서 본다
const AGAIN = {
  rare: { id: 'r5', of: '희소성', answer: 'yes', art: 'ui-balloon', scene: '운동회 날, 풍선이 열 개나 있어요. 그런데 풍선을 갖고 싶은 친구는 스무 명이에요.', ask: '이때 풍선은 희소할까요?', picks: { no: '희소하지 않아요', yes: '희소해요' }, right: '맞아요! 열 개나 있어도 바라는 친구가 더 많으면 모자라요. 그래서 희소해요.', wrong: '풍선 열 개를 스무 명이 하나씩 가질 수 있을까요?' },
  wise: { id: 'r6', of: '합리적 선택', answer: 'boot', art: 'thing-boot', scene: '비가 와서 신발이 다 젖었어요. 가게에 가니 장화는 제값이고, 스티커는 반값이에요.', ask: '어떻게 고르는 것이 합리적 선택일까요?', picks: { sticker: '반값이니까 스티커를 사요', boot: '꼭 필요한 장화를 사요' }, right: '맞아요! 값이 싸도 필요하지 않으면 나중에 사도 돼요. 꼭 필요한 것을 먼저 골랐어요.', wrong: '비 오는 날 지금 꼭 필요한 것은 무엇인가요?' },
};
export function rareCards(g, id) {
  const v = g.towns?.[id]?.wish ? g.towns[id] : null; // 마을을 안 짓고 들어온 판에서는 옆 마을 이야기로 묻는다
  const no = v ? { who: '우리 마을', ours: true, none: Object.keys(v.wish).find((k) => !v.wish[k] && !v.built.includes(k)) } : {};
  if (!no.none) Object.assign(no, { who: '옆 마을', ours: false, none: 'clinic' });
  const low = v ? { who: '우리 마을', ours: true, ...pushOf(v.wish) } : { who: '옆 마을', ours: false, best: 'clinic', cheap: 'orchard', many: 4, few: 1 };
  const [none_, best_, cheap_] = [no.none, low.best, low.cheap].map((k) => TOWN[k].name);
  const price = (k) => `${TOWN[k].name}(동전 ${village.costOf(k, v?.wish)}개)${josa(TOWN[k].name, '을').slice(TOWN[k].name.length)}`;
  return [
    { id: 'r0', of: '희소성', answer: 'yes', art: 'person-farmer', scene: '은행 할머니의 귤을 떠올려 보세요. 접시에 귤이 두 개 있어요. 그런데 귤을 먹고 싶은 친구는 다섯 명이나 돼요.', ask: '이때 귤은 희소할까요?', picks: { yes: '희소해요', no: '희소하지 않아요' }, right: '맞아요! 먹고 싶은 친구는 다섯인데 귤은 둘뿐이라, 모두가 가질 수는 없어요.', wrong: '귤은 몇 개이고, 먹고 싶은 친구는 몇 명인지 세어 보세요.', again: AGAIN.rare },
    { id: 'r1', of: '희소성', answer: 'no', art: `town-${no.none}`, facts: { ours: no.ours, none: no.none }, scene: `${no.ours ? '우리 마을을 처음 지을 때를 떠올려 보세요.' : `${no.who} 이야기예요.`} ${josa(none_, '을')} 바라는 주민은 한 명도 없었어요. 그리고 동전이 모자라서 ${josa(none_, '을')} 지을 수도 없었어요.`, ask: `그럼 ${josa(none_, '은')} 희소하다고 해야 할까요?`, picks: { yes: '희소해요', no: '희소하지 않아요' }, right: `맞아요! ${josa(none_, '은')} 하나도 없지만, 바라는 사람이 없어서 희소하지 않아요. 바라는 것에 비해 모자랄 때만 희소하다고 해요.`, wrong: `${josa(none_, '을')} 바라는 주민이 몇 명이었는지 다시 읽어 보세요.`, again: AGAIN.rare },
    { id: 'r3', of: '희소성', answer: '희소성', write: '희_성', art: 'ui-coin', scene: '바라는 것을 모두 짓고 싶었어요. 하지만 동전이 모자라서 다 지을 수 없었어요.', ask: '갖고 싶은 것은 많은데 쓸 수 있는 것은 모자란 상태를 무엇이라고 할까요? 세 글자로 써 보세요.', right: '맞아요! 희소성 때문에 우리는 날마다 무엇을 먼저 할지 골라요.', wrong: '조금 전에 본 낱말 카드를 떠올려 보세요.' },
    { id: 'r4', of: '합리적 선택', answer: 'no', art: `town-${low.cheap}`, facts: { ours: low.ours, best: low.best, cheap: low.cheap, many: low.many, few: low.few }, scene: `${low.who}에서 ${price(low.best)} 바라는 주민은 ${low.many}명, ${price(low.cheap)} 바라는 주민은 ${low.few ? `${low.few}명이에요` : '한 명도 없어요'}. 그런데 참나무 형이 말했어요. “${josa(cheap_, '이')} 가장 싸니까 ${josa(cheap_, '을')} 지어요!”`, ask: `가장 싼 ${josa(cheap_, '을')} 고르는 것은 합리적 선택일까요?`, picks: { yes: '합리적 선택이에요', no: '합리적 선택이 아니에요' }, right: '맞아요! 싸다고 다 합리적 선택은 아니에요. 꼭 필요한 것을 먼저 생각하고, 그것을 알맞은 값에 사는 것이 합리적 선택이에요.', wrong: '값만 보았나요? 주민에게 더 필요한 것이 무엇인지도 함께 보세요.', again: AGAIN.wise },
    { id: 'r2', of: '합리적 선택', answer: 'water', art: 'ui-coin', scene: '운동장에서 한참 뛰었더니 목이 바짝 말라요. 가게에 가니 똑같은 물이 천 원짜리와 이천 원짜리가 있고, 오백 원짜리 스티커도 있어요.', ask: '어떻게 고르는 것이 합리적 선택일까요?', picks: { water: '필요한 물을 천 원에 사요', dear: '똑같은 물을 이천 원에 사요', sticker: '가장 싼 스티커를 사요' }, right: '맞아요! 지금 꼭 필요한 것을 먼저 정하고, 같은 물이면 더 싼 것을 골랐어요. 이것이 합리적 선택이에요.', wrong: '지금 꼭 필요한 것은 무엇인가요? 같은 물건이라면 어떤 것을 고를까요?', again: AGAIN.wise },
  ];
}
// 참나무 형이 우기는 건물: 가장 싼 것(가장 많이 바란 것은 가장 싸지 않다. village.mjs의 costOf). 값만 보고 고르면 기뻐할 주민이 적다. 1차시 섬(ui/events.mjs)과 문제가 같은 것을 쓴다
export function pushOf(wish) {
  const ids = Object.keys(wish).sort((a, b) => village.costOf(a, wish) - village.costOf(b, wish) || wish[a] - wish[b]);
  const best = [...ids].sort((a, b) => wish[b] - wish[a])[0];
  const cheap = ids[0];
  return { best, cheap, many: wish[best], few: wish[cheap] };
}
// 2차시 끝의 낱말 쓰기
export const TRADE_WORD = { id: 'w3', answer: '교류', write: '교_', art: 'ui-truck', scene: '우리는 이웃 마을에 우리 것을 보내고, 우리에게 없는 것을 받아 왔어요. 물건도 오가고 사람도 오갔지요.', ask: '이렇게 지역끼리 물건이나 사람을 주고받는 일을 무엇이라고 할까요? 두 글자로 써 보세요.', right: '맞아요! 교류를 하면 서로 모자란 것을 채워 줄 수 있어요.', wrong: '조금 전에 고른 세 낱말 가운데 하나예요.' };
// 3차시 끝: 이웃이 멈춘 일을 겪었으니, 거꾸로 우리가 멈추면 어떻게 되는지 묻는다(상호의존은 한쪽만 기대는 것이 아니다)
export function flipCard(g, id) {
  const p = g.islands[id].product;
  const was = g.quake?.island === id;
  return {
    id: 'w5', answer: 'both', art: 'ui-quake', scene: `${was ? '우리 마을로 오는 길이 끊겼던 날을 떠올려 봐요.' : '이번에는 거꾸로 생각해 봐요. 우리 마을로 오는 길이 끊겼어요.'} 우리 마을에는 ${josa(p.name, '이')} 있지요.`,
    ask: '우리 마을 길이 끊기면 누가 기다리게 될까요?', picks: { ours: '우리 주민만 기다려요', both: '우리 주민도, 이웃 주민도 기다려요', none: '아무도 안 기다려요' },
    right: `맞아요! 이웃 주민도 우리 ${josa(p.name, '을')} 기다려요. 우리만 기대는 것이 아니라 서로 기대어 살아요.`, wrong: `우리 ${josa(p.name, '을')} 바라던 이웃 손님을 떠올려 보세요.`,
  };
}
// 교류하는 것은 물건만이 아니다: 네 마을이 정말로 주고받은 네 가지를 나눠 담은 다음에 이름(물적 자원, 인적 자원)을 붙인다. id는 우리 지역
export function resourceCards(g, id) {
  const all = ['goods', 'person'].map((as) => cast(g, as));
  const names = (list) => list.filter((p) => p.id || p === list[0]).map((p) => p.name).join(', '); // 네 마을 것만. 한쪽이 하나도 없으면 건너 마을 것 하나
  const extra = all.map((list) => list[0]).find((p) => !p.id);
  const came = all[1].filter((p) => p.id !== id);
  const who = came.find((p) => p.id && g.history.some((d) => d.islands[id].bought[p.id] > 0)) ?? came[0]; // 우리 마을에 정말로 와 준 사람
  return [
    {
      id: 'res', answer: 'sorted', picks: { goods: '물건', person: '사람의 기술과 솜씨' }, boxes: { goods: 'ui-crate', person: 'ui-hammer' }, hint: '하나씩 끌어서 알맞은 상자에 담아요',
      things: [...[2, 0, 3, 1].map((i) => ({ id: IDS[i], ...g.islands[IDS[i]].product })), ...(extra ? [{ ...extra, id: 'X' }] : [])].map((p) => ({ id: p.id, icon: p.icon, label: p.name, to: p.as })),
      scene: extra ? '우리 네 마을이 서로 주고받은 네 가지와 건너 마을의 한 가지예요.' : '우리 네 마을이 서로 주고받은 네 가지예요.', ask: '물건과 사람으로 나누어 담아 보세요.',
      wrong: '손으로 만질 수 있는 물건인가요, 사람이 와서 도와준 것인가요?',
      right: `잘 나누었어요! ${names(all[0])} 같은 물건을 물적 자원, ${names(all[1])}처럼 사람이 가진 기술과 솜씨를 인적 자원이라고 해요.`,
    },
    {
      id: 'w4', answer: 'person', art: `person-${who.icon}`, picks: { goods: '물적 자원', person: '인적 자원' }, copy: '인적 자원',
      scene: `이웃 ${who.at}에서 ${josa(who.name, '이')} 와 주었어요. 우리 주민은 ${who.deed[1]}.`, ask: '이때 우리 마을이 받은 것은 물적 자원일까요, 인적 자원일까요?',
      wrong: '물건을 받았나요, 사람의 도움을 받았나요?', right: '맞아요! 인적 자원을 주고받으면 인적 교류, 물적 자원을 주고받으면 물적 교류라고 해요.',
    },
  ];
}
// 생산과 소비를 가려내기 전에 읽는 뜻. 처음부터 핵심 개념의 이름으로 부른다(12/30 선생님. [4사07-02] '생산과 소비 활동을 파악하고')
export const DEED_INFO = {
  make: { art: 'ui-factory', title: '생산', text: '생활에 필요한 것을 만들거나, 사람들이 편리하고 즐겁게 지내도록 일해 주는 것이에요.', like: '빵을 굽는 일, 아픈 사람을 치료해 주는 일, 머리를 잘라 주는 일' },
  use: { art: 'ui-crate', title: '소비', text: '필요한 것을 사거나 쓰고, 남이 해 주는 일을 이용하는 것이에요.', like: '빵을 사서 먹는 일, 병원에서 치료받는 일, 머리를 자르러 가는 일' },
};
// 저녁마다 만화를 보고 답할 것
export const EVENING = {
  result2: { scene: (g, id) => `첫째 날에는 우리 마을 것만 나눠 주었어요. 웃은 주민은 ${g.history[0].islands[id].happy}명이었지요. 둘째 날에는 우리 마을에서 ${g.history[1].islands[id].happy}명이 웃었어요.`, ask: '둘째 날에는 무엇이 달랐을까요?', answer: 'trade', picks: { stars: '주민을 더 많이 만났어요', trade: '이웃 지역과 주고받았어요', wait: '하루를 더 기다렸어요' }, wrong: '첫째 날 상자에서 비어 있던 칸은 어떻게 채웠나요?', done: '맞아요! 교류를 해서 행복한 주민이 생겼어요.' },
  result3: { scene: () => '오늘 행복해진 주민의 상자를 열어 보았어요. 우리 마을 것도 있고, 이웃 마을에서 구해 온 것도 있었어요.', ask: '우리 주민을 행복하게 한 것은 누가 만들었을까요?', answer: 'both', picks: { ours: '우리 지역 혼자서', theirs: '이웃 지역 혼자서', both: '우리 지역과 이웃이 함께' }, wrong: '주민의 상자에는 어느 지역의 것이 들어 있었나요?', done: '맞아요! 여러 지역의 것이 함께 있어야 했어요.' },
  // 길이 다시 열린 저녁에만 묻는다. 도운 일이 우리에게도 돌아온다는 것(상호의존)을 스스로 떠올린다
  result6: { scene: (g) => `길이 끊겨서 ${josa(land(g.quake.island), '은')} 멈춰 있었어요. 이웃들이 힘을 모으자 길이 다시 열렸어요.`, ask: '길이 다시 열리자 우리 마을에는 무엇이 돌아왔나요?', answer: 'back', picks: { coin: '모금함에 넣은 동전', back: '이웃의 물건이나 사람', none: '돌아온 것이 없어요' }, wrong: '길이 끊겼을 때 우리 주민의 상자에서 비었던 칸을 떠올려 보세요.', done: '맞아요! 이웃을 도우니 우리 마을도 다시 좋아졌어요.' },
  final: { answer: 'cut', picks: { cut: '길이 끊겨 교류가 줄었어요', full: '주민이 더 바라는 것이 없었어요', save: '동전을 쓰지 않고 모았어요' }, wrong: '그날 선착장과 길은 어떻게 되었나요?', done: '맞아요! 한 지역의 길이 끊기자 다른 지역도 어려워졌어요.' },
};
// 지진이 난 날 전날보다 덜 늘었으면 그 두 날의 수. 아니면 null(그때는 까닭을 묻지 않는다)
export function slowDay(g) {
  const at = g.history.findIndex((r) => r.quake);
  if (at < 1) return null;
  const up = (i) => g.history[i].total - (g.history[i - 1]?.total ?? 0);
  return up(at) < up(at - 1) ? { day: g.history[at].turn, up: up(at), before: g.history[at - 1].turn, was: up(at - 1) } : null;
}

// 맞고 틀림이 있는 카드. 한 번 맞히면 같은 섬의 다른 태블릿이 늦게 보낸 답으로 바뀌지 않는다.
const RIGHT = {
  why: () => ({ pick: 'one' }),
  sort: (g) => Object.fromEntries([...sortCards(g), BOTH].map((c) => [c.id, c.answer])),
  real: () => Object.fromEntries(REAL.map((r) => [r.id, r.like])),
  words: (g, step) => (step.id === 'words2' ? Object.fromEntries([...step.words.map((w, i) => [`w${i}`, w]), [TRADE_WORD.id, TRADE_WORD.answer], ...resourceCards(g, 'A').map((c) => [c.id, c.answer])]) : step.id === 'words1' ? Object.fromEntries([...rareCards(g), ...Object.values(AGAIN)].map((r) => [r.id, r.answer])) : { w5: 'both' }),
  result: (g, step) => (EVENING[step.id] ? { pick: EVENING[step.id].answer } : {}),
  final: (g) => (slowDay(g) ? { pick: EVENING.final.answer } : {}),
};

// 여러 칸은 values: { 이름: 값 }으로 한 번에 보낸다. 다 적히거나 하나도 안 적힌다.
function writeAnswers(w, step, island, msg) {
  const many = msg.values && typeof msg.values === 'object' && !Array.isArray(msg.values);
  const mine = ((w.answers[step.id] ??= {})[island] ??= {});
  const right = RIGHT[step.kind]?.(w.game, step) ?? {};
  for (const [key, value] of many ? Object.entries(msg.values) : [[msg.key ?? '', msg.value]]) {
    if (!ANSWER_KEY.test(key)) deny('answer', '다시 한번 적어 주세요.');
    if (Object.keys(mine).length >= 16 && !Object.hasOwn(mine, key)) deny('answer', '더 적을 칸이 없어요.');
    if (Object.hasOwn(right, key)) (((w.first ??= {})[step.id] ??= {})[island] ??= {})[key] ??= cleanValue(value); // 처음에 고른 답. 선생님이 무엇을 헷갈렸는지 본다
    if (Object.hasOwn(right, key) && mine[key] === right[key]) continue;
    mine[key] = cleanValue(value);
  }
}

// msg를 받아 새 session을 돌려준다. who = { role: 'teacher' | 'team' | 'system', world, island }
export function apply(session, msg, now = 0, who = { role: 'teacher' }) {
  const s = clone(session);
  const type = msg?.type;
  if (who.role === 'team') {
    const w = s.worlds[who.world] ?? deny('world', '들어온 곳을 다시 골라 주세요.');
    if (!IDS.includes(who.island)) deny('island', '지역을 다시 골라 주세요.');
    const step = stepOf(s);
    // 어느 걸음에서 누른 것인지 함께 보내면, 그사이 다음으로 넘어간 늦은 일은 받지 않는다.
    if (msg.step && msg.step !== step.id) deny('late', '벌써 다음으로 넘어갔어요.');
    if (type === 'village') {
      if (!s.building) deny('late', '벌써 마을이 다 정해졌어요.');
      buildVillage(w, who.island, msg);
      return s;
    }
    if (type === 'invite') {
      invite(w, who.island, msg, step);
      return s;
    }
    if (type === 'act') {
      const kind = msg.action?.type;
      if (!(ALLOW[step.kind] ?? []).includes(kind)) deny('step', '지금은 할 수 없어요. 조금만 기다려 주세요.');
      w.game = act(w.game, { ...msg.action, island: who.island });
      if (msg.values) writeAnswers(w, step, who.island, msg); // 한 일과 까닭을 함께 보내면 둘 다 적히거나 둘 다 안 적힌다
      return s;
    }
    if (type === 'answer') {
      writeAnswers(w, step, who.island, msg);
      return s;
    }
    deny('unknown', '지금은 할 수 없는 일이에요.');
  }
  if (type === 'seat') {
    const w = s.worlds[msg.world];
    if (w && IDS.includes(msg.island)) {
      w.seats[msg.island] = msg.who === 'team' ? 'team' : 'bot';
      delete w.botAt[msg.island];
    }
    return s;
  }
  if (who.role !== 'teacher') deny('teacher', '선생님만 할 수 있어요.');
  if (type === 'next') return goNext(s, now);
  if (type === 'undo') {
    if (!s.undo) deny('undo', '더 되돌릴 걸음이 없어요.');
    const back = s.undo;
    const seatsOf = (w) => (back.building ? Object.fromEntries(IDS.map((k) => [k, w.seats[w.place[k]]])) : w.seats); // 마을 짓기로 돌아가면 지역이 아니라 자리로 센다
    return { ...s, at: back.at, ...(back.building && { building: true }), worlds: s.worlds.map((w, i) => ({ ...back.worlds[i], seats: seatsOf(w) })), since: now, timer: freshTimer(back.building ? VILLAGE_STEP : SCRIPT[back.at], now), undo: null };
  }
  if (type === 'timer') {
    const t = s.timer;
    const left = Math.max(0, t.paused ? t.left : t.endsAt - now);
    if (msg.op === 'pause') s.timer = { endsAt: 0, paused: true, left };
    else if (msg.op === 'resume') s.timer = { endsAt: now + left, paused: false, left: 0 };
    else if (msg.op === 'add') s.timer = t.paused ? { ...t, left: left + (msg.ms || 60000) } : { ...t, endsAt: now + left + (msg.ms || 60000) };
    else deny('timer', '시계를 다시 눌러 주세요.');
    return s;
  }
  if (type === 'quakeIsland') {
    if (!IDS.includes(msg.island)) deny('island', '지역을 다시 골라 주세요.');
    if (s.at >= STEP.quake.index) deny('late', '지진이 이미 일어났어요. 되돌린 다음 바꿔 주세요.');
    s.quakeIsland = msg.island;
    return s;
  }
  if (type === 'picks') {
    if (s.at > 0 || s.worlds.some((w) => w.place)) deny('late', '첫 시간을 시작하기 전에만 바꿀 수 있어요.');
    checkPicks(msg.picks);
    s.picks = clone(msg.picks);
    s.worlds = s.worlds.map((w, i) => ({ ...makeWorld(s.seed + i * 101, s.picks), seats: w.seats, ...(w.build && { build: w.build }) }));
    return s;
  }
  return deny('unknown', '지금은 할 수 없는 일이에요.');
}

const freshTimer = (step, now) => ({ endsAt: now + step.min * 60000, paused: false, left: 0 });

function goNext(s, now) {
  if (s.building) {
    const undo = { building: true, at: 0, worlds: clone(s.worlds) };
    openTowns(s);
    const at = firstOf(1); // 마을을 지은 판에는 별 붙이기가 없다. 이 걸음에는 들어설 때 할 일(enter)이 없다
    return Object.assign(s, { at, since: now, timer: freshTimer(SCRIPT[at], now), undo });
  }
  let at = s.at + 1;
  if (at >= SCRIPT.length) deny('end', '마지막 걸음이에요.');
  const undo = { at: s.at, worlds: clone(s.worlds) };
  // 컴퓨터 섬이 하던 일을 먼저 마친다. 그래야 건너뛸 걸음도 바르게 정해진다.
  const kind = SCRIPT[s.at].kind;
  for (const w of s.worlds) w.game = finishBots(w, kind);
  while (SCRIPT[at]?.skip?.(s)) at += 1;
  const step = SCRIPT[at];
  for (const w of s.worlds) {
    for (const item of step.enter ?? []) w.game = enterWith(w.game, item, s);
    w.botAt = {};
    if (step.kind === 'council') botLetters(w, step.id);
  }
  s.at = at;
  s.since = now;
  s.timer = freshTimer(step, now);
  s.undo = undo;
  return s;
}

function enterWith(g, item, s) {
  const [type, extra] = Array.isArray(item) ? item : [item, {}];
  if (type === 'settleHelp') return g.step === 'council' ? act(g, { type }) : g;
  if (type === 'quake') return act(g, { type, island: s.quakeIsland });
  return act(g, { type, ...extra });
}

const botsOf = (w) => IDS.filter((id) => w.seats[id] !== 'team');

// 걸음을 넘기기 전에 컴퓨터 섬이 남은 일을 한꺼번에 한다.
function finishBots(w, kind) {
  const bots = botsOf(w);
  let g = w.game;
  if (g.step === 'council' && kind !== 'council') return g; // 회의가 열리기 전에는 정하지 않는다
  if (g.step === 'council') {
    for (let guard = 0; guard < 4; guard++) {
      const a = bots.map((id) => councilBot(w, g, id, true)).find(Boolean);
      if (!a) break;
      g = act(g, a);
    }
    return g;
  }
  return bots.length ? runBots(g, bots, 'steady') : g;
}

// 회의에서 컴퓨터 섬은 사람 모둠이 정할 때까지 기다린다. 모둠이 도우면 모자란 칸을 채우고,
// 모두 지켜보면 사람만 보낸다. 그래야 모둠의 고르기가 결과를 바꾼다.
function councilBot(w, g, id, last) {
  const q = g.quake;
  if (g.step !== 'council' || id === q.island || q.picks[id]) return null;
  const helpers = others(q.island);
  const teams = helpers.filter((k) => w.seats[k] === 'team');
  if (!last && teams.some((k) => !q.picks[k])) return null;
  const helped = !teams.length || teams.some((k) => q.picks[k] === 'money' || q.picks[k] === 'people');
  const pick = (choice) => ({ type: 'help', island: id, choice });
  const someoneGoes = q.people.length > 0 || helpers.some((k) => q.picks[k] === 'people');
  const restBots = helpers.filter((k) => w.seats[k] !== 'team' && !q.picks[k]);
  const coins = (k) => g.islands[k].coins;
  if (!someoneGoes) {
    // 동전이 가장 적은 컴퓨터 섬이 사람을 보낸다.
    const poorest = restBots.reduce((a, b) => (coins(b) < coins(a) ? b : a));
    if (poorest === id) return pick('people');
  }
  if (helped && !helpPlan(g).full && coins(id) > 0) return pick('money');
  return pick('watch');
}

// 컴퓨터 섬도 까닭을 적는다. 모둠이 견주어 볼 다른 생각이 된다.
function botLetters(w, stepId) {
  const g = w.game;
  if (!g.quake || g.step !== 'council') return;
  const box = (w.answers[stepId] ??= {});
  for (const id of botsOf(w)) {
    if (id === g.quake.island) box[id] = { letter: '선착장과 길을 고칠 손과, 천막을 살 동전이 필요해요. 다음에는 우리도 도울게요!', need: ['money', 'people'], done: true };
  }
}

// 1초에 한 번쯤 부른다. 컴퓨터 섬이 5~8초에 한 가지씩 움직인다. 바뀐 것이 없으면 같은 session을 돌려준다.
export function tick(session, now) {
  const step = stepOf(session);
  if (!['stars', 'revise', 'meet', 'day', 'council'].includes(step.kind)) return session;
  let next = session;
  session.worlds.forEach((w, i) => {
    for (const id of botsOf(w)) {
      const at = next.worlds[i].botAt[id];
      if (at && now < at) continue;
      const cur = next.worlds[i];
      const a = at == null ? null : cur.game.step === 'council' ? councilBot(cur, cur.game, id, false) : botAction(cur.game, id, 'steady');
      if (at != null && !a) continue;
      if (next === session) next = clone(session);
      const world = next.worlds[i];
      const wait = 5000 + ((world.game.nextEvent * 7919 + id.charCodeAt(0) * 104729) % 3000);
      world.botAt[id] = now + (at == null ? wait * (0.3 + 0.25 * IDS.indexOf(id)) : wait);
      if (a) {
        world.game = act(world.game, a);
        if (a.type === 'help') {
          const list = REASONS[a.choice](world.game);
          ((world.answers[step.id] ??= {})[id] ??= {}).why = list[(world.game.seed + id.charCodeAt(0)) % list.length];
        }
      }
    }
  });
  return next;
}

// 차시를 골라 미리 보기. 그 앞의 날들은 컴퓨터가 대신 해 둔다.
export function fastForward(session, index, now = 0) {
  let s = clone(session);
  const seats = s.worlds.map((w) => w.seats);
  s.worlds.forEach((w) => (w.seats = { A: 'bot', B: 'bot', C: 'bot', D: 'bot' }));
  while (s.building || s.at < index) s = apply(s, { type: 'next' }, now, { role: 'teacher' });
  s.worlds.forEach((w, i) => (w.seats = w.place && session.building ? Object.fromEntries(IDS.map((k) => [w.place[k], seats[i][k]])) : seats[i]));
  s.undo = null;
  return s;
}

// 저장 파일이나 브라우저에 남은 기록이 쓸 만한지 본다.
export function reviveSession(data) {
  try {
    if (![1, 2].includes(data?.v) || !Array.isArray(data.worlds) || !SCRIPT[data.at]) return null;
    // 옛 차례(v 1)로 저장한 판: 2차시 맞히기부터는 걸음 번호와 엔진 상태가 지금과 같아 그대로 잇는다. 그 앞(1차시 도중)은 번호가 다른 걸음을 가리키므로 버리고 새로 시작하게 한다
    if (data.v === 1 && !data.building && data.at < STEP.guess1.index) return null;
    checkPicks(data.picks);
    for (const w of data.worlds) if (!IDS.every((id) => DEEDS[w.game.islands[id].product.icon] && w.game.islands[id].residents.length === RULES.residents && w.game.islands[id].residents.every((r) => r.needs) && w.seats[id])) return null;
    const s = { ...clone(data), v: 2, undo: null };
    for (const w of s.worlds) {
      if (s.building) {
        const b = Object.assign(newBuild(), w.build);
        for (const list of [b.done, b.draft]) for (const k of Object.keys(list)) list[k] = villageFrom(seedOf(w, k), list[k]);
        if (b.order.length !== Object.keys(b.done).length || !b.order.every((k) => IDS.includes(k) && b.done[k])) return null;
        const home = village.assign(b.order.map((k) => b.done[k]));
        w.build = { ...b, home: Object.fromEntries(b.order.map((k, i) => [k, home[i]])) };
      } else if (w.place) {
        if (IDS.map((k) => w.place[k]).sort().join() !== IDS.join()) return null;
        for (const k of IDS) w.game.towns[w.place[k]] = villageFrom(seedOf(w, k), w.game.towns[w.place[k]]);
      }
      if (w.invites) w.invites = w.invites.filter((x) => IDS.includes(x.from) && IDS.includes(x.to) && Object.hasOwn(INVITE_SAY, String(x.say)) && (x.word == null || Object.hasOwn(INVITE_WORD, String(x.word))));
    }
    return s;
  } catch {
    return null;
  }
}
