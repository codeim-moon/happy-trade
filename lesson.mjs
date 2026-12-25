// 4차시 수업의 진행. 걸음 목록(SCRIPT)과 한 반의 상태(session)를 바꾸는 순수 함수만 둔다.
// 학생 화면, 선생님 화면, 서버, 혼자 해 보기가 모두 이 파일을 함께 쓴다.
import {
  IDS, ISLANDS, RULES, DEFAULT_PICKS, RuleError, createState, act, runBots, botAction, checkPicks, goal, helpPlan, isBroken, others, pathsOf, ridesOf, totalHappy, waitingFor, waysFrom,
} from './engine.mjs';
import { josa } from './ko.mjs';

export const LESSONS = [
  { n: 1, title: '다 가질 수는 없어요', question: '가진 것이 모자랄 때는 어떻게 골라야 할까요?', words: ['희소성', '합리적 선택'], standard: '[4사07-01]' },
  { n: 2, title: '혼자서는 한 명도', question: '혼자 다 만들 수 없을 때는 어떻게 할까요?', words: ['생산', '소비', '교류'], standard: '[4사07-02]' },
  { n: 3, title: '한 지역이 멈추면', question: '이웃이 멈췄는데 왜 우리 주민도 기다려야 할까요?', words: ['상호의존'], standard: '[4사07-02]' },
  { n: 4, title: '우리 반 교류 보고서', question: '우리가 사는 지역은 누구와 무엇을 주고받으면 좋을까요?', words: [], standard: '[4사07-02]' },
];

// 배운 뒤에 붙이는 이름. 게임에서 겪은 다음에만 나온다.
export const WORDS = {
  희소성: { easy: '갖고 싶은 것은 많은데 쓸 수 있는 것은 모자란 상태', here: '별은 모두 세 개씩 붙이고 싶은데 동전은 네 개뿐이었어요.', careful: '수가 적다는 뜻이 아니에요. 아무도 원하지 않으면 하나뿐이어도 희소하지 않아요.' },
  '합리적 선택': { easy: '가진 것 안에서 까닭을 따져 가장 알맞은 것을 고르는 일', here: '주민이 좋아하는 것을 알아보고 별을 어디에 붙일지 정했어요.', careful: '가장 싼 것을 고르는 일이 아니에요. 무엇이 중요한지 정하고 견주어요.' },
  생산: { easy: '생활에 필요한 것을 만들거나, 사람들이 편리하고 즐겁게 지내도록 일해 주는 것', careful: '공장에서 만드는 일만 생산이 아니에요.' },
  소비: { easy: '생활에 필요한 것을 사거나 쓰고, 남이 해 주는 일을 이용하는 것', careful: '돈을 낼 때만이 아니라 먹고, 쓰고, 남이 해 주는 일을 이용하는 것까지예요.' },
  교류: { easy: '지역끼리 물건이나 사람, 기술과 문화를 주고받는 것', here: '트럭과 기차와 배에 물건도 싣고 사람도 태워 이웃 지역에 보냈어요.', careful: '물건만 오가는 것이 아니에요. 사람도 오가요.' },
  상호의존: { easy: '서로 도움을 주고받으며 기대어 사는 것', here: '한 지역이 멈추자 이웃 지역 주민도 기다려야 했고, 도우니 다 함께 다시 행복해졌어요.', hereBroken: '한 지역이 멈추자 이웃 지역 주민도 기다려야 했어요.', careful: '한쪽만 도움받는 것이 아니라 서로 기대는 거예요.' },
};

// [만든 일, 쓴 일]. 어떤 행복 네 가지를 골라도 카드 글이 자연스럽게 읽히게 한다. '만들었어요'라고 쓰면 답이 보이므로 무엇을 했는지로 쓴다.
const DEEDS = {
  lunchbox: ['정성껏 도시락을 쌌어요', '도시락을 맛있게 먹었어요'], sneakers: ['튼튼한 운동화를 꿰맸어요', '운동화를 신고 달렸어요'],
  blanket: ['양털을 넣어 이불을 꿰맸어요', '포근한 이불을 덮고 잤어요'], boardgame: ['보드게임 판에 그림을 그렸어요', '보드게임을 하며 웃었어요'],
  picturebook: ['그림책을 쓰고 그렸어요', '그림책을 재미있게 읽었어요'], helmet: ['단단한 헬멧을 조립했어요', '자전거 헬멧을 쓰고 달렸어요'],
  soap: ['비누를 틀에 부어 굳혔어요', '비누로 손을 깨끗이 씻었어요'], tshirt: ['티셔츠에 무늬를 찍었어요', '티셔츠를 입고 나들이했어요'],
  campchair: ['캠핑 의자를 조립했어요', '캠핑 의자에 앉아 쉬었어요'], flowerpot: ['화분에 꽃을 심고 길렀어요', '꽃 화분을 창가에 두었어요'],
  bicycle: ['자전거에 바퀴를 달았어요', '자전거를 타고 달렸어요'], dogtoy: ['강아지 장난감을 꿰맸어요', '강아지 장난감으로 놀아 주었어요'],
  farmer: ['이웃 지역의 과일나무를 돌봐 주었어요', '과수원 농부가 딴 과일을 먹었어요'], doctor: ['이웃 지역에 가서 진료했어요', '의사에게 진료를 받았어요'],
  builder: ['이웃 지역의 지붕을 고쳐 주었어요', '기술자가 고쳐 준 집에서 쉬었어요'], musician: ['이웃 지역에 가서 연주했어요', '음악가의 연주를 들었어요'],
  author: ['이웃 지역에 가서 이야기를 들려주었어요', '작가가 들려주는 이야기를 들었어요'], lifeguard: ['이웃 지역 물놀이장을 지켜 주었어요', '안전 요원의 도움으로 물놀이를 했어요'], // 카드 글 30자에 맞추려고 '의'를 뺐다
  cleaner: ['이웃 지역에 가서 청소해 주었어요', '청소 전문가가 치워 준 집에서 쉬었어요'], hairdresser: ['이웃 지역에 가서 머리를 다듬어 주었어요', '미용사에게 머리를 맡겼어요'],
  festival: ['이웃 지역에 가서 축제를 열어 주었어요', '진행자가 열어 준 축제를 즐겼어요'], forestguide: ['이웃 지역에 가서 숲 이야기를 들려주었어요', '숲 해설사의 설명을 들으며 걸었어요'],
  busdriver: ['이웃 지역에 가서 버스를 몰았어요', '기사가 모는 버스를 타고 다녔어요'], vet: ['이웃 지역에 가서 강아지를 치료했어요', '수의사에게 강아지를 맡겼어요'],
};
const deed = (g, id) => DEEDS[g.islands[id].product.icon];

// 낱말 카드 앞면. 이 반이 게임에서 겪은 일만 말하고, 뒤집기 전에는 낱말을 알려 주지 않는다.
export function wordHere(w, g) {
  const goods = IDS.find((id) => !isPerson(g, id));
  const person = IDS.find((id) => isPerson(g, id));
  if (w === '생산') return `${land(goods)}에서 ${deed(g, goods)[0]}. ${josa(name(g, person), '은')} ${deed(g, person)[0]}.`;
  if (w === '소비') return `주민이 ${deed(g, goods)[1]}. ${deed(g, person)[1]}.`;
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
  const cut = waysFrom(id).filter((w) => w.id !== 'sea').map((w) => w.path).join('과 ');
  return `${land(id)}의 ${cut ? `${josa(cut, '이')} 끊기고 선착장이` : '선착장과 길이'} 부서졌어요`;
};
const isPerson = (g, id) => g.islands[id].product.as === 'person';

// kind: tour 둘러보기 · stars 별 붙이기 · meet 주민 만나기 · revise 다시 고르기 · words 이름 붙이기 · guess 미리 맞히기
//       day 하루 · why 까닭 고르기 · result 저녁 정리 · sort 나누기 · quake 지진 · domino 차례 맞추기 · council 회의
//       final 우리 기록 · whatif 만약에 · real 진짜 이야기 · report 보고서 · end 축제
export const SCRIPT = [
  // ── 1차시 ─────────────────────────────────────────────
  {
    id: 'tour', lesson: 1, kind: 'tour', min: 4, title: '우리 지역을 둘러봐요',
    say: (g, id) => `여기는 ${josa(land(id), '이에요')}. 화살표를 따라 걸어 보세요.`,
    teacher: {
      do: '배움 문제를 함께 읽고 시작해요. 모둠마다 맡은 지역으로 들어오기는 쉬는 시간에 미리 해 두면 좋아요.',
      ask: ['우리 지역은 무엇을 만드는 곳인가요?', '주민은 몇 가지가 모여야 행복해지나요? (두 가지인 주민도, 세 가지인 주민도 있어요)'],
      watch: '땅을 누르면 걸어간다는 것을 모두 알았는지 봐 주세요.',
    },
  },
  {
    id: 'stars1', lesson: 1, kind: 'stars', min: 8, title: '별을 어디에 붙일까요?',
    say: () => `동전 하나로 별 하나를 붙여요. 동전은 ${RULES.starCoins}개뿐이에요.`,
    teacher: {
      do: '모둠이 함께 이야기한 뒤에 별을 붙이게 해 주세요. 정답은 없어요.',
      ask: ['모든 칸을 별 셋으로 채우려면 동전이 몇 개 더 있어야 할까요? (4개 더)', '이것을 고르느라 무엇을 포기했나요?'],
      watch: '“골고루 붙이기”와 “한곳에 몰아 주기”가 나오면 두 모둠의 까닭을 견주어 주세요.',
    },
  },
  {
    id: 'meet1', lesson: 1, kind: 'meet', min: 10, title: '주민은 무엇을 좋아할까요?',
    say: () => '주민 네 명을 만나 보세요. 말을 잘 듣고, 무엇을 좋아하는지 알아맞혀요.',
    teacher: {
      do: '우리 지역을 돌아다니며 주민 네 명을 만나게 해 주세요. 기기를 잡는 친구를 한 명씩 바꿔 주세요.',
      ask: ['주민의 어떤 말을 듣고 알았나요?', '모두 같은 것을 좋아하나요? 필요한 것도 모두 같나요?'],
      watch: '틀려도 다시 들을 수 있어요. 말에서 까닭을 찾는지 봐 주세요.',
    },
    enter: ['openMeet'],
  },
  {
    id: 'stars2', lesson: 1, kind: 'revise', min: 8, title: '그대로 둘까요, 바꿀까요?',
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
    say: () => '먼저 우리 특산물의 이름을 지어 주세요. 그다음 오늘 겪은 일에 이름을 붙여요.',
    teacher: {
      do: '“별을 다 붙이지 못했을 때 어땠나요?”로 시작해서, 아이들 말이 나온 다음 낱말을 보여 주세요. 마칠 때는 오늘 알게 된 것을 한 문장으로 말해요.',
      ask: ['원하는 것은 많았나요, 적었나요? 동전은요?', '생활에서도 다 가질 수 없어서 고른 적이 있나요?'],
      watch: '“개수가 적으면 희소하다”고 말하면, 아무도 원하지 않는 물건은 어떤지 되물어 주세요.',
    },
    enter: ['lockStars'],
  },
  // ── 2차시 ─────────────────────────────────────────────
  {
    id: 'guess1', lesson: 2, kind: 'guess', min: 3, title: '우리 지역 혼자서 몇 명?', about: 1,
    say: (g, id) => `오늘은 ${noRide(id)}. 우리 지역 혼자서 몇 명을 행복하게 할 수 있을까요?`,
    teacher: {
      do: '배움 문제를 함께 읽고, 하루를 시작하기 전에 먼저 맞혀 보게 해 주세요.',
      ask: ['왜 그렇게 생각했나요?'],
      watch: '틀려도 괜찮아요. 뒤에서 자기 생각과 견주어 봐요.',
    },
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
      do: '고른 까닭을 모둠끼리 견주어 주세요.',
      ask: ['모자란 것은 어디에 있나요?', '어떻게 하면 얻을 수 있을까요?'],
      watch: '“이웃 지역과 바꾸면 된다”는 말이 나오면 트럭과 기차와 배를 보여 줄 차례예요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'day2', lesson: 2, kind: 'day', min: 6, title: '둘째 날', open: 'boat',
    say: (g, id) => `${josa(ridesOf(id), '이')} 생겼어요! 주민에게 필요한 것이 있는 이웃 지역에 다녀오세요.`,
    teacher: {
      do: `수첩에서 주민마다 필요한 것을 보고, 어느 지역에 갈지 모둠이 정하게 해 주세요. ${josa(land('A'), '과')} ${land('C')} 사이는 트럭으로 산을 넘고, ${josa(land('A'), '과')} ${land('B')} 사이는 기차로, 나머지는 배로 가요. 처음 가는 길에는 길동무 두리가 무엇을 구해 올지 물어봐요.`,
      ask: ['무엇을 보내고 무엇을 받아 왔나요?'],
      watch: '필요 없는 지역에 먼저 다녀온 모둠이 있으면 수첩을 다시 보게 해 주세요. 우리 것은 이웃 지역 가게가 늘 사 줘서, 그 지역 모둠이 바빠도 팔려요.',
    },
    enter: [['startTurn', { trade: true, build: false }]],
  },
  {
    id: 'result2', lesson: 2, kind: 'result', min: 3, title: '둘째 날 저녁',
    say: () => '첫째 날과 둘째 날은 무엇이 달랐나요?',
    teacher: {
      do: '큰 화면의 교류 지도에서 트럭과 기차와 배가 오간 길을 함께 짚어 주세요.',
      ask: ['첫째 날에는 0명이었는데 둘째 날에는 왜 생겼을까요?', '물건만 오갔나요?', '고마움 동전을 많이 받은 지역은 별을 어디에 붙였나요?'],
      watch: '사람도 트럭과 기차와 배를 타고 갔다는 것을 꼭 짚어 주세요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'day3', lesson: 2, kind: 'day', min: 7, title: '셋째 날', open: 'build',
    say: () => '이제 모은 동전으로 지을 수 있어요. 무엇을 먼저 지을지 모둠이 정해요.',
    teacher: {
      do: '공장은 더 많이, 연구소는 더 좋게 만든다고만 알려 주세요. 지역에 따라 공장을 학교, 양 목장, 과수원이라고 불러요.',
      ask: ['공장은 한 지역만 지어도 될까요?'],
      watch: '공장을 지으면 다음 날부터 하루에 두 명까지 행복하게 할 수 있어요. 이웃 지역도 지어야 두 개씩 사 올 수 있어요. 아이들이 스스로 알아내게 기다려 주세요. 동전이 모자란 모둠은 다른 지역이 주민에게 전할 때까지 기다려 보게 해 주세요.',
    },
    enter: [['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'result3', lesson: 2, kind: 'result', min: 3, title: '셋째 날 저녁',
    say: () => '우리 지역 주민을 행복하게 한 것은 누가 만들었나요?',
    teacher: {
      do: '교류 지도에서 우리 지역으로 들어온 것과 나간 것을 짚어 주세요.',
      ask: ['다른 지역이 공장을 지으면 우리 지역에는 어떤 일이 생길까요?'],
      watch: '“우리만 잘하면 된다”는 말이 나오면 3차시에서 다시 물어봐 주세요.',
    },
    enter: ['endTurn'],
  },
  {
    id: 'sort2', lesson: 2, kind: 'sort', min: 6, title: '만든 일일까요, 쓴 일일까요?',
    say: () => '게임에서 있었던 일이에요. 만든 일과 쓴 일로 나누어 보세요.',
    teacher: {
      do: '카드 네 장을 모둠이 함께 나누게 해 주세요.',
      ask: ['사람이 가서 해 준 일은 어느 쪽일까요?', '물건을 날라 준 트럭 기사와 기관사와 선장은 어느 쪽일까요? (날라 주는 일도 만든 일이에요)'],
      watch: '“공장에서 만들어야 생산”이라고 생각하는 아이가 많아요. 사람이 해 준 일도 생산이에요.',
      rubric: ['상: 물건으로 한 일과 사람이 해 준 일 모두에서 만든 일과 쓴 일을 가려내고 까닭을 말해요.', '중: 물건으로 한 일은 가려내지만 사람이 해 준 일은 헷갈려 해요.', '하: 만든 일과 쓴 일을 헷갈려 해요.'],
    },
  },
  {
    id: 'words2', lesson: 2, kind: 'words', min: 5, title: '겪은 일에 이름을 붙여요', words: ['생산', '소비', '교류'],
    say: () => '오늘 한 일을 부르는 낱말이에요. 게임에서 겪은 일과 이어 보세요.',
    teacher: {
      do: '낱말마다 “우리 게임에서는 무엇이었나요?”를 먼저 물어봐 주세요. 마칠 때는 오늘 알게 된 것을 한 문장으로 말해요.',
      ask: ['우리 집이나 우리 지역에서는 무엇이 교류일까요?'],
      watch: '물건 교류와 사람 교류의 예가 하나씩 나오는지 봐 주세요.',
    },
  },
  // ── 3차시 ─────────────────────────────────────────────
  {
    id: 'day4', lesson: 3, kind: 'day', min: 5, title: '넷째 날',
    say: () => '이제 익숙하죠? 만나고, 사 오고, 전하고, 지어요.',
    teacher: {
      do: '배움 문제를 함께 읽고, 지난 시간을 이어서 하루를 해요. 역할도 바꿔 주세요.',
      ask: ['오늘 우리 지역은 누구 덕분에 행복해졌나요?'],
      watch: '하루가 끝나면 모둠마다 주민이 몇 명 행복해졌는지 눈여겨봐 주세요.',
    },
    enter: [['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'quake', lesson: 3, kind: 'quake', min: 2, title: '밤사이 땅이 흔들렸어요',
    say: (g) => `${quakeNews(g.quake.island)}. 사람들은 모두 안전해요.`,
    teacher: {
      do: '무섭지 않게 전해 주세요. 지진 난 지역의 모둠은 “구조 본부”가 되어 가장 바쁜 일을 맡아요.',
      ask: ['지진이 나면 가장 먼저 무엇을 해야 할까요?'],
      watch: '지진을 겪었거나 무서워하는 아이가 있으면 미리 이야기 나누고, 선생님 화면에서 다른 지역으로 바꿔 주세요.',
    },
    enter: ['endTurn', 'quake'],
  },
  {
    id: 'guess5', lesson: 3, kind: 'guess', min: 2, title: '오늘은 몇 명이 행복해질까요?', about: 5,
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
    say: (g) => (g.quake.fixed ? '한 지역이 멈추면 이웃 주민도 기다리고, 도우면 다시 모두 행복했어요. 이런 사이에 이름을 지어 주세요.' : '한 지역이 멈추자 이웃 지역 주민도 기다려야 했어요. 이렇게 서로 기대는 사이에 이름을 지어 주세요.'),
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
      do: '배움 문제를 함께 읽고 마지막 하루를 해요. 먼저 끝낸 모둠은 이웃 지역 모둠을 도와주게 해 주세요.',
      ask: ['우리 반은 모두 몇 명을 행복하게 했을까요?'],
      watch: '모둠끼리 순위를 매기지 않고 네 지역을 합쳐 말해 주세요.',
    },
    enter: [['startTurn', { trade: true, build: true }]],
  },
  {
    id: 'final', lesson: 4, kind: 'final', min: 4, title: '우리 네 지역의 기록',
    say: () => '일곱 날 동안 네 지역이 함께 만든 기록이에요.',
    teacher: {
      do: '그래프에서 조금만 늘어난 날과 많이 늘어난 날을 찾아보게 해 주세요.',
      ask: ['언제 가장 많이 늘었나요? 까닭은 무엇일까요?', '지역마다 만든 것이 달랐어요. 왜 서로 달랐을까요? (땅과 날씨가 달라서예요)'],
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
      watch: '“혼자”와 “함께”, “지켜보기”와 “돕기”를 견주어 말하는지 봐 주세요.',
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
export const stepOf = (session) => SCRIPT[session.at];
export const firstOf = (lesson) => SCRIPT.findIndex((s) => s.lesson === lesson);

// 미리 맞히기에서 고를 수. 학생 화면, 큰 화면, 미리 보기가 함께 쓴다.
export const GUESSES = { guess1: [0, 1, 2, 4], guess5: [0, 1, 2, 3] };

// 오늘 이 섬이 받은 고마움 동전. 연구소가 아직 없는 둘째 날 저녁에만 쓴다(지은 뒤에는 별이 달라져서 안 맞는다).
export const thanksOf = (g, id) => IDS.reduce((n, k) => n + g.islands[k].residents.filter((r) => r.happy === g.turn && r.needs.includes(id)).reduce((m, r) => m + g.islands[id].stars[r.fav], 0), 0);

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
  { id: 'jeju', art: 'goods', before: 'ui-boat', place: '육지 ↔ 제주', year: '2020년', text: '제주로 가는 많은 물건은 트럭째 배에 실려 바다를 건너요.', like: 'goods', source: '바이라인네트워크 2020.4.8', url: 'https://byline.network/2020/04/08-24/' },
  { id: 'doctor', art: 'people', before: 'ui-aid', place: '대구 ↔ 광주', year: '2020년', text: '코로나19로 대구에 환자가 많아지자, 광주 의사들이 도우러 갔어요. 광주 병원도 대구 환자를 받아 주었어요.', like: 'people', source: '대구역사문화대전', url: 'https://daegu.grandculture.net/daegu/toc/GC40000038' },
  { id: 'pohang', art: 'money', before: 'ui-quake', place: '대구 → 포항', year: '2017년', text: '포항에 지진이 나자, 대구시장이 포항을 찾아가 지원금 3억 원을 전했어요.', like: 'money', source: '매일신문 2017.11.18', url: 'https://www.imaeil.com/page/view/2017111800002173906' },
];
export const LIKE = { goods: '물건을 싣고 오간 일', people: '사람을 보내 도운 일', money: '돈을 보내 도운 일' };

// 게임 속 네 지역이 본뜬 진짜 곳. 4차시 '진짜 우리나라 이야기'에서 카드를 다 이은 뒤에 밝힌다.
export const MODELS_TITLE = '게임 속 네 지역은 진짜 여기를 본떴어요';
export const MODELS = [
  { id: 'A', place: '전북 김제', text: '지평선이 보이는 넓은 들에서 쌀이 많이 나요.' },
  { id: 'B', place: '전남 목포 고하도', text: '옛날에 목화를 키우던 섬이에요. 게임에서는 솜 대신 양털을 써요.' },
  { id: 'C', place: '강원 대관령', text: '높이 832m 고개예요. 겨울이 길고 눈이 많이 와요.' },
  { id: 'D', place: '제주 서귀포', text: '귤을 키우는 집이 8천 집이 넘어요.' },
];

// 만든 일(생산)과 쓴 일(소비) 카드. 물건과 사람이 하나씩 들어간다.
export function sortCards(g) {
  const goods = IDS.filter((id) => !isPerson(g, id));
  const people = IDS.filter((id) => isPerson(g, id));
  return [
    { id: 'c1', icon: g.islands[goods[0]].product.icon, as: 'goods', text: `${land(goods[0])}에서 ${deed(g, goods[0])[0]}`, answer: 'make' },
    { id: 'c2', icon: g.islands[goods[1]].product.icon, as: 'goods', text: `주민이 ${deed(g, goods[1])[1]}`, answer: 'use' },
    { id: 'c3', icon: g.islands[people[0]].product.icon, as: 'person', text: `${josa(name(g, people[0]), '이')} ${deed(g, people[0])[0]}`, answer: 'make' },
    { id: 'c4', icon: g.islands[people[1]].product.icon, as: 'person', text: `주민이 ${deed(g, people[1])[1]}`, answer: 'use' },
  ];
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
export function createSession({ worlds = 1, seed = 1, picks = DEFAULT_PICKS, quakeIsland = 'C', now = 0 } = {}) {
  checkPicks(picks);
  const n = Math.min(3, Math.max(1, Math.floor(worlds) || 1));
  return {
    v: 1,
    seed,
    picks,
    quakeIsland,
    at: 0,
    since: now,
    timer: { endsAt: now + SCRIPT[0].min * 60000, paused: false, left: 0 },
    worlds: Array.from({ length: n }, (_, i) => makeWorld(seed + i * 101, picks)),
    undo: null,
  };
}
const makeWorld = (seed, picks) => ({
  game: createState({ seed, picks }),
  seats: { A: 'bot', B: 'bot', C: 'bot', D: 'bot' }, // 'team' | 'bot'
  answers: {}, // answers[걸음][섬] = { 이름: 값 }
  botAt: {},
});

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
  day: ['meet', 'trade', 'deliver', 'build', 'survey'],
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

// 맞고 틀림이 있는 카드. 한 번 맞히면 같은 섬의 다른 태블릿이 늦게 보낸 답으로 바뀌지 않는다.
const RIGHT = {
  why: () => ({ pick: 'one' }),
  sort: (g) => Object.fromEntries(sortCards(g).map((c) => [c.id, c.answer])),
  real: () => Object.fromEntries(REAL.map((r) => [r.id, r.like])),
};

// 여러 칸은 values: { 이름: 값 }으로 한 번에 보낸다. 다 적히거나 하나도 안 적힌다.
function writeAnswers(w, step, island, msg) {
  const many = msg.values && typeof msg.values === 'object' && !Array.isArray(msg.values);
  const mine = ((w.answers[step.id] ??= {})[island] ??= {});
  const right = RIGHT[step.kind]?.(w.game) ?? {};
  for (const [key, value] of many ? Object.entries(msg.values) : [[msg.key ?? '', msg.value]]) {
    if (!ANSWER_KEY.test(key)) deny('answer', '다시 한번 적어 주세요.');
    if (Object.keys(mine).length >= 16 && !Object.hasOwn(mine, key)) deny('answer', '더 적을 칸이 없어요.');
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
    return { ...s, at: back.at, worlds: s.worlds.map((w, i) => ({ ...back.worlds[i], seats: w.seats })), since: now, timer: freshTimer(back.at, now), undo: null };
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
    if (s.at > 0) deny('late', '첫 시간을 시작하기 전에만 바꿀 수 있어요.');
    checkPicks(msg.picks);
    s.picks = clone(msg.picks);
    s.worlds = s.worlds.map((w, i) => ({ ...makeWorld(s.seed + i * 101, s.picks), seats: w.seats }));
    return s;
  }
  return deny('unknown', '지금은 할 수 없는 일이에요.');
}

const freshTimer = (at, now) => ({ endsAt: now + SCRIPT[at].min * 60000, paused: false, left: 0 });

function goNext(s, now) {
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
  s.timer = freshTimer(at, now);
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
  while (s.at < index) s = apply(s, { type: 'next' }, now, { role: 'teacher' });
  s.worlds.forEach((w, i) => (w.seats = seats[i]));
  s.undo = null;
  return s;
}

// 저장 파일이나 브라우저에 남은 기록이 쓸 만한지 본다.
export function reviveSession(data) {
  try {
    if (data?.v !== 1 || !Array.isArray(data.worlds) || !SCRIPT[data.at]) return null;
    checkPicks(data.picks);
    for (const w of data.worlds) if (!IDS.every((id) => w.game.islands[id].residents.length === RULES.residents && w.game.islands[id].residents.every((r) => r.needs) && w.seats[id])) return null;
    return { ...clone(data), undo: null };
  } catch {
    return null;
  }
}
