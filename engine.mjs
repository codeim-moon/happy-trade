// 「행복한 사람을 만드는 경제교류」 규칙.
// 화면·서버·시험이 이 파일 하나를 함께 쓴다. 화면이나 시계를 건드리지 않는 순수 함수만 둔다.
// 상태는 평범한 객체(JSON)이고, act(state, action)은 새 상태를 돌려준다. 규칙에 어긋나면 RuleError를 던진다.

export const IDS = ['A', 'B', 'C', 'D'];

export const TRAITS = [
  { id: 'look', name: '멋', hint: '보기 좋은 모양' },
  { id: 'skill', name: '솜씨', hint: '꼼꼼하고 뛰어난 실력' },
  { id: 'cozy', name: '편안함', hint: '몸과 마음이 편한 느낌' },
  { id: 'fun', name: '재미', hint: '웃음이 나는 즐거움' },
];
export const TRAIT_IDS = TRAITS.map((t) => t.id);

// 숫자는 여기 한 곳에만 둔다. tools/balance.mjs가 이 값을 바꿔 가며 시험한다.
export const RULES = Object.freeze({
  starCoins: 4, // 처음 받는 동전. 성질 한 단계(별 하나)에 동전 하나
  starMin: 1,
  starMax: 3,
  price: 1, // 이웃 것 하나의 값
  factory: 6, // 공장 값. 다음 턴부터 네 섬에 하나씩 더 만든다
  factoryMax: 2,
  lab: 5, // 연구소 값. 성질 하나에 별 하나를 더 붙인다
  helpMoney: 6, // 복구 모금함 칸 수. 돈을 고른 섬들이 고르게 나눠 채운다
  residents: 8, // 한 섬 주민 수. 네 섬이면 32명
});

// 열두 가지 행복. 저마다 물건 하나와 사람 하나가 있다(반이 네 가지를 고른다).
export const JOYS = [
  { id: 'full', name: '배부른', goods: ['lunchbox', '도시락'], person: ['farmer', '과수원 농부'] },
  { id: 'healthy', name: '건강한', goods: ['sneakers', '운동화'], person: ['doctor', '의사'] },
  { id: 'comfy', name: '편안한', goods: ['blanket', '포근한 이불'], person: ['builder', '집 고치는 기술자'] },
  { id: 'joyful', name: '즐거운', goods: ['boardgame', '보드게임'], person: ['musician', '음악가'] },
  { id: 'learning', name: '배우는', goods: ['picturebook', '그림책'], person: ['author', '작가'] },
  { id: 'safe', name: '안전한', goods: ['helmet', '자전거 헬멧'], person: ['lifeguard', '물놀이 안전 요원'] },
  { id: 'clean', name: '깨끗한', goods: ['soap', '비누'], person: ['cleaner', '청소 전문가'] },
  { id: 'stylish', name: '멋있는', goods: ['tshirt', '티셔츠'], person: ['hairdresser', '미용사'] },
  { id: 'together', name: '함께하는', goods: ['campchair', '캠핑 의자'], person: ['festival', '축제 진행자'] },
  { id: 'nature', name: '자연을 느끼는', goods: ['flowerpot', '꽃 화분'], person: ['forestguide', '숲 해설사'] },
  { id: 'free', name: '마음껏 다니는', goods: ['bicycle', '자전거'], person: ['busdriver', '버스 기사'] },
  { id: 'animal', name: '동물과 함께하는', goods: ['dogtoy', '강아지 장난감'], person: ['vet', '수의사'] },
];
const JOY = Object.fromEntries(JOYS.map((j) => [j.id, j]));

export const DEFAULT_PICKS = {
  A: { joy: 'full', as: 'goods' },
  B: { joy: 'comfy', as: 'goods' },
  C: { joy: 'healthy', as: 'person' },
  D: { joy: 'full', as: 'person', climate: 'hot' },
};

// 섬의 기후 네 가지. 섬의 모습(땅, 나무, 눈, 모래)만 바꾸고 숫자 규칙은 그대로다.
// 고르지 않은 섬은 따뜻한 곳이다. term은 선생님 화면에만 쓰는 교과 용어.
export const CLIMATES = [
  { id: 'mild', name: '따뜻한 곳', term: '온대', hint: '사계절이 있고 풀과 나무가 잘 자라요.' },
  { id: 'hot', name: '더운 곳', term: '열대', hint: '일 년 내내 덥고 야자나무가 자라요.' },
  { id: 'dry', name: '비가 적은 곳', term: '건조', hint: '비가 적어 모래와 선인장이 많아요.' },
  { id: 'cold', name: '추운 곳', term: '냉대', hint: '겨울이 길어 눈이 쌓이고, 바늘잎나무가 자라요.' }, // 한대는 나무가 자라지 못하는 곳이라 냉대로 부른다
];
const CLIMATE = Object.fromEntries(CLIMATES.map((c) => [c.id, c]));
export const climateOf = (pick) => CLIMATE[pick?.climate] ?? CLIMATE.mild;

// 네 지역. 지평들과 대관골은 산을 사이에 두고 한 땅으로 이어져 있고(kind 'land'), 목솜섬과 서귤섬은 섬이다('isle').
// 이름은 진짜 지명을 본뜬 게임 속 이름이고, like는 본뜬 곳이다(4차시에 밝힌다).
export const ISLANDS = {
  A: { name: '지평들', kind: 'land', like: '전북 김제', color: '#E8833A', theme: 'field' },
  B: { name: '목솜섬', kind: 'isle', like: '전남 목포', color: '#4C86D9', theme: 'pasture' },
  C: { name: '대관골', kind: 'land', like: '강원 대관령', color: '#2F7D4F', theme: 'forest' },
  D: { name: '서귤섬', kind: 'isle', like: '제주 서귀포', color: '#9A5BB5', theme: 'beach' },
};
// 이웃마다 가는 방법이 다르다: 지평들–대관골은 산을 넘는 산길('road' 트럭), 지평들–목솜섬은 바다 위 기찻길('rail' 기차), 나머지는 뱃길('sea' 배).
// 길 종류는 글과 그림만 가른다. 동전, 별, 만드는 수, 지진, 돕기 규칙은 길과 상관없이 같다.
export const LAND_LINK = ['A', 'C'];
export const RAIL_LINK = ['A', 'B'];
const joined = (pair, a, b) => a !== b && pair.includes(a) && pair.includes(b);
export const wayOf = (a, b) => (joined(LAND_LINK, a, b) ? 'road' : joined(RAIL_LINK, a, b) ? 'rail' : 'sea');
// 길마다 부르는 말과 그림. 화면의 글은 모두 여기서 가져간다. spot: 3D 세계에서 타는 곳의 이름
export const WAYS = {
  road: { id: 'road', ride: '트럭', path: '산길', place: '트럭 타는 곳', spot: 'truck', art: 'ui-truck', go: '트럭으로 산을 넘어요', none: '아직 트럭이 없어요.', cut: '산길이 막혔어요', broken: '산길이 막혀서 트럭이 갈 수 없어요.' },
  rail: { id: 'rail', ride: '기차', path: '기찻길', place: '기차역', spot: 'station', art: 'ui-train', go: '기차로 바다를 건너요', none: '아직 기차가 없어요.', cut: '기찻길이 끊겼어요', broken: '기찻길이 끊겨서 기차가 갈 수 없어요.' },
  sea: { id: 'sea', ride: '배', path: '뱃길', place: '선착장', spot: 'dock', art: 'ui-boat', go: '배로 가요', none: '아직 배가 없어요.', cut: '선착장이 부서졌어요', broken: '선착장이 부서져서 배를 댈 수 없어요.' },
};
// 그 지역에서 나가는 길(산길, 기찻길, 뱃길 차례)과 타는 것의 이름
export const waysFrom = (id) => Object.values(WAYS).filter((w) => IDS.some((k) => k !== id && wayOf(id, k) === w.id));
const RIDES = { A: '트럭, 기차, 배', B: '기차와 배', C: '트럭과 배', D: '배' };
export const ridesOf = (id) => RIDES[id];
const PATHS = { A: '산길, 기찻길, 뱃길', B: '기찻길과 뱃길', C: '산길과 뱃길', D: '뱃길' };
export const pathsOf = (id) => PATHS[id];
// 우리 지역에 지진이 나서 아무 데도 못 갈 때
const STUCK = { A: '산길도 기찻길도 뱃길도 막혀서 갈 수 없어요.', B: '기찻길이 끊기고 선착장도 부서져서 갈 수 없어요.', C: '산길이 막히고 선착장도 부서져서 갈 수 없어요.', D: '우리 선착장이 부서져서 배가 뜰 수 없어요.' };
export const stuckAt = (id) => STUCK[id];

// 주민 여덟 명. 섬마다 여덟 종류가 하나씩 있다. 이름은 이야기 속 이름이고 학생 이름이 아니다.
const PEOPLE = {
  A: [['보리 할머니', 'granny'], ['이삭이', 'boy'], ['참새 아저씨', 'uncle'], ['들콩이', 'girl'], ['호박 이모', 'auntie'], ['메뚜기 형', 'bro'], ['두루 할아버지', 'grandpa'], ['감자 누나', 'sis']],
  B: [['솜이', 'girl'], ['실타래 할머니', 'granny'], ['구름 아저씨', 'uncle'], ['뽀송이', 'boy'], ['단추 이모', 'auntie'], ['포대 형', 'bro'], ['바늘 할아버지', 'grandpa'], ['하늘 누나', 'sis']],
  C: [['도토리', 'boy'], ['이끼 할아버지', 'grandpa'], ['솔방울 이모', 'auntie'], ['다람 형', 'bro'], ['고사리 할머니', 'granny'], ['버들이', 'girl'], ['너구리 아저씨', 'uncle'], ['새싹 누나', 'sis']],
  D: [['조개 이모', 'auntie'], ['파도', 'boy'], ['소라 할머니', 'granny'], ['갈매기 아저씨', 'uncle'], ['산호 누나', 'sis'], ['모래 형', 'bro'], ['물결이', 'girl'], ['등대 할아버지', 'grandpa']],
};
// 주민이 하는 말. 좋아하는 성질을 바로 말하지 않고 넌지시 말한다. 아이가 읽고 알아맞힌다.
export const WISHES = {
  look: ['색이 곱고 모양이 예쁘면 하루 종일 기분이 좋아.', '남들이 “와, 예쁘다!” 하고 돌아보면 신이 나.', '반짝반짝 빛나고 모양이 예쁜 게 최고야.'],
  skill: ['꼼꼼하게 잘 만들었는지부터 살펴보게 돼.', '아무나 못 하는 뛰어난 실력을 보면 감탄이 나와.', '대충 한 건 싫어. 제대로 잘한 게 좋아.'],
  cozy: ['몸도 마음도 푹 쉴 수 있으면 좋겠어.', '폭신하고 부드러우면 마음이 놓여.', '긴장이 풀리고 느긋해지는 게 제일이야.'],
  fun: ['깔깔 웃을 수 있으면 그걸로 충분해!', '심심한 건 딱 질색이야. 두근두근해야지.', '다음에 무슨 일이 생길지 궁금한 게 좋아.'],
};

export class RuleError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RuleError';
    this.code = code;
  }
}
const deny = (code, message) => {
  throw new RuleError(code, message);
};

// 되풀이할 수 있는 무작위(mulberry32). 같은 씨앗이면 늘 같은 섬이 나온다.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (list, rand) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const clone = (value) => JSON.parse(JSON.stringify(value));
export const others = (id) => IDS.filter((x) => x !== id);
export const sum = (list) => list.reduce((a, b) => a + b, 0);

export function productOf(pick) {
  const joy = JOY[pick?.joy];
  if (!joy || (pick.as !== 'goods' && pick.as !== 'person')) deny('pick', '특산물 네 가지를 다시 골라 주세요.');
  const [icon, name] = joy[pick.as];
  return { joy: joy.id, joyName: joy.name, as: pick.as, icon, name };
}

// 특산물이 나는 곳. 물건은 공장, 사람은 학교이고, 이불은 양 목장, 과수원 농부는 과수원이다. 이름과 그림만 다르고 규칙과 값은 같다.
// keeper: 그곳에서 맞아 주는 사람(물건일 때), from: 무엇으로 만드는지, made: 하나 더 지었을 때 하는 말
const PLACES = {
  goods: { id: 'factory', name: '공장', art: 'ui-factory', keeper: '공장 이모', made: '공장을 지었어요!' },
  person: { id: 'school', name: '학교', art: 'goods-picturebook', made: '학교를 지었어요!' },
  blanket: { id: 'ranch', name: '양 목장', art: 'ui-sheep', keeper: '목장 이모', from: '양털로', made: '양 목장을 넓혔어요!' },
  farmer: { id: 'orchard', name: '과수원', art: 'ui-orchard', made: '과수원을 넓혔어요!' },
};
export const placeOf = (product) => PLACES[product.icon] ?? PLACES[product.as];

// 물건 둘, 사람 둘. 그래야 한 번에 물건 교류와 사람 교류를 함께 겪는다.
export function checkPicks(picks) {
  const list = IDS.map((id) => productOf(picks[id]));
  if (new Set(list.map((p) => p.icon)).size !== 4) deny('pick-same', '서로 다른 특산물 네 가지를 골라 주세요.');
  if (list.filter((p) => p.as === 'goods').length !== 2) deny('pick-mix', '물건 두 가지, 사람 두 가지로 골라 주세요.');
  // 기후는 안 골라도 된다(예전 저장 파일에는 없다). 골랐다면 네 가지 가운데 하나여야 한다.
  for (const id of IDS) if (picks[id].climate != null && !CLIMATE[picks[id].climate]) deny('pick-climate', '지역의 기후를 다시 골라 주세요.');
  return true;
}

// 주민마다 필요한 것이 다르다: 우리 지역 것 하나에, 이웃 지역 것이 하나나 둘 더 있어야 행복해진다(두 가지 세 명, 세 가지 다섯 명).
// 숫자는 몇 번째 이웃인지. 네 지역이 같은 모양이라 어느 지역 것이든 찾는 주민 수가 같다.
// 앞의 네 명(1차시에 만난다)은 두 가지가 많고 뒤의 네 명은 모두 세 가지라서, 어디가 멈춰도 지역마다 기다리는 주민이 생긴다.
const WANTS = [[0], [1, 2], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1]];

// 네 성질의 인기. 가장 인기 있는 성질부터 32명 가운데 12·10·6·4명. 어느 성질인지는 판마다 다르다.
const POPULAR = [12, 10, 6, 4];

export function createState({ seed = 1, picks = DEFAULT_PICKS, players = { A: 4, B: 4, C: 4, D: 4 } } = {}) {
  checkPicks(picks);
  const rand = rng(seed);
  const order = shuffle(TRAIT_IDS, rand);
  // 섬마다 8명. 네 섬을 합치면 12·10·6·4가 되고, 섬마다 가장 많은 성질은 서로 다를 수 있다.
  const perIsland = [
    [4, 2, 1, 1],
    [2, 4, 1, 1],
    [3, 2, 2, 1],
    [3, 2, 2, 1],
  ];
  const rows = shuffle(perIsland, rand);
  const hops = shuffle([1, 2, 3], rng(seed + 7)); // 몇 번째 이웃이 누구인지. 판마다 다르다
  const islands = {};
  IDS.forEach((id, i) => {
    const favs = [];
    rows[i].forEach((n, k) => {
      for (let j = 0; j < n; j++) favs.push(order[k]);
    });
    // 1차시에 만나는 앞의 네 명만 봐도 이 섬의 취향이 보이도록 가장 많은 성질 둘을 앞에 둔다.
    const front = [order[rows[i].indexOf(Math.max(...rows[i]))]];
    favs.splice(favs.indexOf(front[0]), 1);
    const mixed = shuffle(favs, rand);
    const twin = mixed.indexOf(front[0]);
    if (twin > 2) [mixed[1], mixed[twin]] = [mixed[twin], mixed[1]];
    const line = [...mixed.slice(0, 1), front[0], ...mixed.slice(1)];
    const says = {};
    islands[id] = {
      id,
      product: productOf(picks[id]),
      climate: climateOf(picks[id]).id,
      players: players[id] ?? 4,
      stars: { look: 1, skill: 1, cozy: 1, fun: 1 },
      starsLocked: false,
      revised: false,
      coins: 0,
      factories: 0,
      labs: 0,
      stock: { A: 0, B: 0, C: 0, D: 0 },
      bought: { A: 0, B: 0, C: 0, D: 0 },
      noBuild: false,
      residents: line.map((fav, k) => {
        const n = (says[fav] = (says[fav] ?? -1) + 1);
        return {
          id: `${id}${k + 1}`,
          name: PEOPLE[id][k][0],
          type: PEOPLE[id][k][1],
          fav,
          needs: IDS.filter((to) => to === id || WANTS[k].some((w) => IDS[(i + hops[w]) % 4] === to)), // 있어야 행복해지는 것(지역 이름표)
          say: WISHES[fav][n % WISHES[fav].length],
          met: false,
          happy: 0, // 행복해진 턴 번호. 0이면 아직
          got: [],
        };
      }),
      happy: 0,
    };
  });
  return {
    v: 1,
    seed,
    popular: order,
    step: 'design', // design | meet | turn | between | council | end
    turn: 0,
    trade: false, // 배가 열렸나
    build: false, // 짓기가 열렸나
    islands,
    quake: null, // { island, turn, money:[], people:[], watch:[], fixed:false, fixedTurn }
    history: [], // 턴마다 한 줄
    events: [], // 화면이 보고 움직이는 일들. 번호가 이어진다
    nextEvent: 1,
  };
}

// ── 읽기 ────────────────────────────────────────────────────────────
export const islandOf = (s, id) => s.islands[id] ?? deny('island', '지역을 다시 골라 주세요.');
export const isBroken = (s, id) => !!s.quake && s.quake.island === id && !s.quake.fixed;
// 섬 하나에 보내는 개수. 그날 아침에 정해진다. 낮에 지은 공장은 다음 날부터 돈다.
export const makes = (s, id) => {
  const land = s.islands[id];
  return isBroken(s, id) ? 0 : ((s.step === 'turn' ? land.today : null) ?? 1 + land.factories);
};
export const starsUsed = (stars) => sum(TRAIT_IDS.map((t) => stars[t] - RULES.starMin));
export const totalHappy = (s) => sum(IDS.map((id) => s.islands[id].happy));
export const goal = () => RULES.residents * 4;
export const canSail = (s, from, to) => s.trade && from !== to && !isBroken(s, from) && !isBroken(s, to);

// 오늘 누구를 행복하게 할 수 있나. 상자에 든 것과 아직 안 간 이웃에서 구해 올 수 있는 것으로 가장 많이 고른다.
// 같은 수라면 이미 만난 주민, 덜 돌아다녀도 되는 주민, 적게 필요한 주민, 앞의 주민이 먼저다. fetch는 이웃마다 더 구해 올 수.
export function planServe(s, id) {
  const { stock, bought, residents } = s.islands[id];
  const short = (left) => Object.fromEntries(IDS.map((k) => [k, Math.max(0, -left[k])])); // left: 상자에서 쓸 것을 뺀 수. 모자라면 0보다 작다
  const more = (k) => (canSail(s, id, k) && !bought[k] ? makes(s, k) : 0);
  let best = { score: 0, group: [], fetch: short(stock) };
  const add = (from, group, left) => {
    const fetch = short(left);
    const score = group.length * 1000 - group.filter((r) => !r.met).length * 100 - IDS.filter((k) => fetch[k]).length * 10 - group.flatMap((r) => r.needs).length;
    if (score > best.score) best = { score, group, fetch };
    residents.forEach((r, i) => {
      if (i < from || r.happy || !r.needs.every((k) => left[k] + more(k) > 0)) return;
      add(i + 1, [...group, r], Object.fromEntries(IDS.map((k) => [k, left[k] - (r.needs.includes(k) ? 1 : 0)])));
    });
  };
  if (s.step === 'turn' && !isBroken(s, id)) add(0, [], stock);
  return { group: best.group, fetch: best.fetch };
}

// 어느 지역(k) 것이 없어서 아직 기다리는 우리 지역 주민
export const waitingFor = (s, k, id) => s.islands[id].residents.filter((r) => !r.happy && r.needs.includes(k));

// 모금함: 지금 고른 대로라면 누가 몇 개를 내고 모두 몇 칸이 차는지. 동전 하나씩 돌아가며 넣는다.
export function helpPlan(s) {
  const q = s.quake;
  const give = {};
  let jar = q?.jar ?? 0;
  const payers = q ? others(q.island).filter((k) => q.picks[k] === 'money') : [];
  while (jar < RULES.helpMoney) {
    let moved = false;
    for (const k of payers) {
      if (jar < RULES.helpMoney && s.islands[k].coins > (give[k] ?? 0)) {
        give[k] = (give[k] ?? 0) + 1;
        jar += 1;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return { give, jar, full: jar >= RULES.helpMoney };
}

// 이번 턴에 할 일. 화면의 퀘스트 목록과 컴퓨터 섬이 함께 쓴다.
export function quests(s, id) {
  const land = s.islands[id];
  if (s.step !== 'turn') return [];
  if (isBroken(s, id)) return [{ id: 'survey', done: (s.quake.found ?? []).length >= 3, count: (s.quake.found ?? []).length, need: 3 }];
  const served = land.residents.filter((r) => r.happy === s.turn).length;
  const { group } = planServe(s, id);
  // 다 모아 줄 수 없는 주민이 있는 날(교류가 없는 첫째 날, 지진 뒤)에는 만나 보고 까닭을 알아낼 일이 남는다. 다 했는지는 태블릿이 알려 준다.
  const hold = !s.trade || (s.quake && isBroken(s, s.quake.island) && waitingFor(s, s.quake.island, id).length > 0);
  const list = [{ id: 'deliver', done: !group.length && !hold, count: served, need: served + group.length }];
  if (s.build && !land.noBuild) list.push({ id: 'build', done: land.builtTurn === s.turn, optional: true });
  return list;
}

// ── 일기(이벤트) ─────────────────────────────────────────────────────
function note(s, type, data) {
  s.events.push({ n: s.nextEvent++, turn: s.turn, type, ...data });
  if (s.events.length > 60) s.events.splice(0, s.events.length - 60);
}

// ── 행동 ────────────────────────────────────────────────────────────
export function act(state, action) {
  const s = clone(state);
  const run = ACTIONS[action?.type] ?? deny('unknown', '지금은 할 수 없는 일이에요.');
  run(s, action);
  return s;
}

const needStep = (s, ...steps) => steps.includes(s.step) || deny('step', '지금은 할 수 없어요. 조금만 기다려 주세요.');

const ACTIONS = {
  // 성질 정하기: { island, stars:{look,skill,cozy,fun} }. 바꿀 칸만 보내도 된다.
  // 같은 섬의 두 태블릿이 함께 눌러도 서로의 별을 지우지 않게 하려고 그렇게 했다.
  stars(s, { island, stars }) {
    needStep(s, 'design', 'meet');
    const land = islandOf(s, island);
    if (land.starsLocked) deny('locked', '특산물을 이미 정했어요.');
    const clean = {};
    for (const t of TRAIT_IDS) {
      const n = stars?.[t] ?? land.stars[t];
      if (!Number.isInteger(n) || n < RULES.starMin || n > RULES.starMax) deny('stars', '별은 한 칸에 하나부터 셋까지 붙일 수 있어요.');
      clean[t] = n;
    }
    if (starsUsed(clean) > RULES.starCoins) deny('coins', '동전이 모자라요. 다른 성질의 별을 하나 떼어 보세요.');
    if (starsUsed(land.stars) === RULES.starCoins && s.step === 'meet') land.revised = true;
    land.stars = clean;
    note(s, 'stars', { island });
  },
  // 특산물 확정(선생님이 1차시를 마칠 때 모두 잠근다)
  lockStars(s) {
    needStep(s, 'design', 'meet');
    for (const id of IDS) {
      const land = s.islands[id];
      if (starsUsed(land.stars) < RULES.starCoins) {
        const before = land.stars;
        land.stars = fillStars(before, s);
        land.filled = TRAIT_IDS.filter((t) => land.stars[t] > before[t]); // 모둠이 고르지 않은 별. 화면에서 알려 준다
      }
      land.starsLocked = true;
    }
    s.step = 'between';
  },
  openMeet(s) {
    needStep(s, 'design');
    s.step = 'meet';
  },
  // 주민 만나기: { island, resident, guess }
  meet(s, { island, resident, guess }) {
    needStep(s, 'meet', 'turn');
    const land = islandOf(s, island);
    const r = land.residents.find((x) => x.id === resident) ?? deny('resident', '우리 지역 주민을 만나 주세요.');
    if (r.met) return;
    if (guess && guess !== r.fav) {
      r.tries = (r.tries ?? 0) + 1;
      note(s, 'guess', { island, resident, right: false });
      return;
    }
    r.met = true;
    note(s, 'meet', { island, resident, fav: r.fav });
  },
  // 턴 시작: { trade, build }
  startTurn(s, { trade = s.trade, build = s.build } = {}) {
    needStep(s, 'between');
    s.turn += 1;
    s.trade = trade;
    s.build = build;
    s.step = 'turn';
    for (const id of IDS) {
      const land = s.islands[id];
      land.starsLocked = true;
      land.today = isBroken(s, id) ? 0 : 1 + land.factories;
      land.stock = { A: 0, B: 0, C: 0, D: 0 };
      land.stock[id] = land.today;
      land.bought = { A: 0, B: 0, C: 0, D: 0 };
      land.sold = 0;
      land.earned = 0;
    }
    note(s, 'turn', { trade, build });
  },
  // 이웃에 들르기: 우리 것을 팔고(동전이 들어오고) 그 돈으로 이웃 것을 산다. { island, to, count }
  // 길 종류(wayOf)는 안 될 때 알려 주는 글만 가른다. 값을 셈하는 규칙은 어느 길이나 같다.
  trade(s, { island, to, count = 1 }) {
    needStep(s, 'turn');
    const land = islandOf(s, island);
    islandOf(s, to);
    const way = WAYS[wayOf(island, to)];
    if (!s.trade) deny('no-boat', way.none);
    if (island === to) deny('self', '이웃 지역으로 가 주세요.');
    if (isBroken(s, island)) deny('broken-home', stuckAt(island));
    if (isBroken(s, to)) deny('broken', way.broken);
    if (land.bought[to] > 0) deny('done', '오늘은 이미 다녀왔어요.');
    const most = makes(s, to);
    if (!Number.isInteger(count) || count < 1 || count > most) deny('count', `오늘은 ${most}개까지 살 수 있어요.`);
    const sold = makes(s, island);
    const cost = count * RULES.price;
    const after = land.coins + sold * RULES.price - cost;
    if (after < 0) deny('coins', '동전이 모자라요. 하나 적게 사 보세요.');
    land.coins = after;
    land.sold += sold;
    land.earned += sold * RULES.price;
    land.bought[to] = count;
    land.stock[to] += count;
    note(s, 'trade', { island, to, count, sold });
  },
  // 한 주민에게 필요한 것을 모두 전하기: { island, resident }
  deliver(s, { island, resident }) {
    needStep(s, 'turn');
    const land = islandOf(s, island);
    if (isBroken(s, island)) deny('broken-home', '지금은 우리 지역을 돌보는 일이 먼저예요.');
    const r = land.residents.find((x) => x.id === resident) ?? deny('resident', '우리 지역 주민에게 전해 주세요.');
    if (!r.met) deny('not-met', '먼저 만나서 무엇을 좋아하는지 물어보세요.');
    if (r.happy) deny('happy', '이미 행복해졌어요. 다른 주민을 찾아보세요.');
    const missing = r.needs.filter((k) => land.stock[k] < 1);
    if (missing.length) {
      const names = missing.map((k) => s.islands[k].product.name).join(', ');
      throw Object.assign(new RuleError('missing', `필요한 것이 모두 있어야 해요. 모자란 것: ${names}`), { missing });
    }
    for (const k of r.needs) land.stock[k] -= 1;
    r.happy = s.turn;
    r.got = [...r.needs];
    land.happy += 1;
    // 고마움 동전: 그 주민에게 필요한 것을 만든 지역마다, 그 주민이 좋아하는 성질의 별만큼 받는다.
    const thanks = {};
    for (const k of r.needs) {
      thanks[k] = s.islands[k].stars[r.fav];
      s.islands[k].coins += thanks[k];
    }
    note(s, 'happy', { island, resident, fav: r.fav, thanks });
  },
  // 짓기: { island, what:'factory' } 또는 { island, what:'lab', trait }
  build(s, { island, what, trait }) {
    needStep(s, 'turn');
    const land = islandOf(s, island);
    if (!s.build) deny('no-build', '짓기는 아직 열리지 않았어요.');
    if (isBroken(s, island)) deny('broken-home', '지금은 우리 지역을 고치는 일이 먼저예요.');
    if (land.noBuild) deny('helpers-away', '우리 건축가가 이웃 지역에 갔어요. 오늘은 지을 수 없어요.');
    if (what === 'factory') {
      if (land.factories >= RULES.factoryMax) deny('max', `${placeOf(land.product).name} 두 곳까지 지을 수 있어요.`);
      if (land.coins < RULES.factory) deny('coins', `${placeOf(land.product).name}에는 동전 ${RULES.factory}개가 필요해요.`);
      land.coins -= RULES.factory;
      land.factories += 1;
    } else if (what === 'lab') {
      if (!TRAIT_IDS.includes(trait)) deny('trait', '어떤 성질을 연구할지 골라 주세요.');
      if (land.stars[trait] >= RULES.starMax) deny('max', '이 성질은 벌써 별이 셋이에요.');
      if (land.coins < RULES.lab) deny('coins', `연구소는 동전 ${RULES.lab}개가 필요해요.`);
      land.coins -= RULES.lab;
      land.stars[trait] += 1;
      land.labs += 1;
    } else deny('what', '공장과 연구소 가운데 골라 주세요.');
    land.builtTurn = s.turn;
    note(s, 'build', { island, what, trait });
  },
  // 턴 끝: 남은 물건은 사라지고 한 줄 기록이 남는다.
  endTurn(s) {
    needStep(s, 'turn');
    const row = { turn: s.turn, trade: s.trade, quake: s.quake && !s.quake.fixed ? s.quake.island : null, islands: {} };
    for (const id of IDS) {
      const land = s.islands[id];
      row.islands[id] = {
        made: makes(s, id) * 4,
        bought: { ...land.bought },
        happy: land.residents.filter((r) => r.happy === s.turn).length,
        total: land.happy,
        coins: land.coins,
        factories: land.factories,
        labs: land.labs,
      };
      land.stock = { A: 0, B: 0, C: 0, D: 0 };
      land.noBuild = false;
    }
    row.total = totalHappy(s);
    s.history.push(row);
    s.step = s.quake && !s.quake.fixed ? 'council' : 'between';
    note(s, 'endTurn', { total: row.total });
  },
  // 지진: { island }
  quake(s, { island }) {
    needStep(s, 'between');
    const land = islandOf(s, island);
    if (s.quake) deny('once', '지진은 한 번만 일어나요.');
    s.quake = { island, turn: s.turn + 1, found: [], picks: {}, jar: 0, given: {}, money: [], people: [], rounds: [], fixed: false, fixedTurn: 0, spent: land.coins };
    land.coins = 0; // 모아 둔 동전은 천막과 따뜻한 밥에 썼다
    note(s, 'quake', { island });
  },
  // 구조 본부: 부서진 곳 찾기 { island, spot }
  survey(s, { island, spot }) {
    needStep(s, 'turn', 'council');
    if (!isBroken(s, island)) deny('fine', '우리 지역은 괜찮아요.');
    if (!['dock', 'workshop', 'road'].includes(spot)) deny('spot', '부서진 곳을 찾아보세요.');
    if (!s.quake.found.includes(spot)) s.quake.found.push(spot);
    note(s, 'survey', { island, spot });
  },
  // 이웃 셋이 고른다: { island, choice:'money'|'people'|'watch' }
  help(s, { island, choice }) {
    needStep(s, 'council');
    if (!isBroken(s, s.quake.island) || island === s.quake.island) deny('not-you', '이번에는 이웃 지역들이 고를 차례예요.');
    const land = islandOf(s, island);
    if (!['money', 'people', 'watch'].includes(choice)) deny('choice', '돈, 사람, 지켜보기 가운데 골라 주세요.');
    if (choice === 'money' && land.coins < 1) deny('coins', '보낼 동전이 없어요. 다른 방법을 골라 보세요.');
    s.quake.picks[island] = choice;
    note(s, 'help', { island, choice });
  },
  // 도움 모으기: 돈을 고른 섬은 모금함을 고르게 채우고, 사람을 고른 섬은 사람을 보낸다.
  // 모금함이 다 차고 사람도 가면 다음 턴에 다시 움직인다. 덜 찬 모금함은 다음 회의로 이어진다.
  settleHelp(s) {
    needStep(s, 'council');
    const q = s.quake;
    const plan = helpPlan(s);
    for (const k of Object.keys(plan.give)) {
      s.islands[k].coins -= plan.give[k];
      q.given[k] = (q.given[k] ?? 0) + plan.give[k];
      if (!q.money.includes(k)) q.money.push(k);
    }
    q.jar = plan.jar;
    const goers = others(q.island).filter((k) => q.picks[k] === 'people');
    if (goers.length === 1) s.islands[goers[0]].noBuild = true; // 혼자 가면 다음 턴은 못 짓는다. 둘이 가면 나눠서 빨리 끝난다
    q.people = [...new Set([...q.people, ...goers])];
    q.rounds.push({ turn: s.turn, picks: { ...q.picks }, give: plan.give });
    q.picks = {};
    if (q.jar >= RULES.helpMoney && q.people.length) {
      q.fixed = true;
      q.fixedTurn = s.turn + 1;
    }
    s.step = 'between';
    note(s, 'settle', { money: q.money, people: q.people, fixed: q.fixed });
  },
  finish(s) {
    needStep(s, 'between', 'council');
    s.step = 'end';
  },
};

// 별을 다 못 붙인 모둠은 남은 동전으로 앞에서부터 채운다.
function fillStars(stars, s) {
  const out = { ...stars };
  let left = RULES.starCoins - starsUsed(out);
  const rand = rng(s.seed + 77);
  while (left > 0) {
    const open = TRAIT_IDS.filter((t) => out[t] < RULES.starMax);
    out[open[Math.floor(rand() * open.length)]] += 1;
    left -= 1;
  }
  return out;
}

// ── 컴퓨터가 맡은 섬 ─────────────────────────────────────────────────
// 한 번 부르면 다음 행동 하나를 돌려준다. 할 일이 없으면 null.
export function botAction(s, id, style = 'steady') {
  const land = s.islands[id];
  if (s.step === 'design' || s.step === 'meet') {
    if (land.starsLocked) return null;
    // 아이들이 붙이다 만 섬이면 붙인 별은 그대로 두고 남은 동전만 쓴다
    const used = starsUsed(land.stars);
    if (used < RULES.starCoins) return { type: 'stars', island: id, stars: used > 0 ? fillStars(land.stars, s) : botStars(s, id, style) };
    return null;
  }
  if (s.step === 'council') {
    if (id === s.quake.island || s.quake.picks[id]) return null;
    const needPeople = !s.quake.people.length && !others(id).some((k) => s.quake.picks[k] === 'people');
    if (style === 'cold') return { type: 'help', island: id, choice: 'watch' };
    // 셋 가운데 동전이 가장 적은 섬이 사람을 보내고, 나머지가 모금함을 채운다.
    const poorest = others(s.quake.island).every((k) => s.islands[k].coins >= land.coins);
    if (needPeople && (poorest || others(id).filter((k) => k !== s.quake.island).every((k) => s.quake.picks[k]))) return { type: 'help', island: id, choice: 'people' };
    if (!helpPlan(s).full && land.coins > 0) return { type: 'help', island: id, choice: 'money' };
    return { type: 'help', island: id, choice: 'watch' };
  }
  if (s.step !== 'turn') return null;
  if (isBroken(s, id)) {
    const spot = ['dock', 'workshop', 'road'].find((x) => !s.quake.found.includes(x));
    return spot ? { type: 'survey', island: id, spot } : null;
  }
  // 오늘 전할 주민을 정하고, 모르는 주민이면 만나고, 모자란 것을 구해 와서 전한다.
  const { group, fetch } = planServe(s, id);
  const stranger = group.find((r) => !r.met);
  if (stranger) return { type: 'meet', island: id, resident: stranger.id };
  const to = others(id).find((k) => fetch[k]);
  if (to) return { type: 'trade', island: id, to, count: Math.max(1, Math.min(fetch[to], land.coins + makes(s, id))) };
  if (group.length) return { type: 'deliver', island: id, resident: group[0].id };
  if (s.build && !land.noBuild && land.builtTurn !== s.turn) {
    const lab = () => {
      const t = TRAIT_IDS.filter((x) => land.stars[x] < RULES.starMax).sort((a, b) => land.stars[b] - land.stars[a])[0];
      return t && land.coins >= RULES.lab ? { type: 'build', island: id, what: 'lab', trait: t } : null;
    };
    const factory = () => (land.factories < RULES.factoryMax && land.coins >= RULES.factory ? { type: 'build', island: id, what: 'factory' } : null);
    if (style === 'lab') return lab() ?? null;
    if (style === 'none') return null;
    return factory() ?? (land.factories >= RULES.factoryMax ? lab() : null);
  }
  return null;
}

function botStars(s, id, style) {
  const rand = rng(s.seed * 31 + id.charCodeAt(0));
  if (style === 'flat') return { look: 2, skill: 2, cozy: 2, fun: 2 };
  // 자기 섬 앞의 네 주민이 좋아하는 성질을 보고 많이 나온 것부터 올린다.
  const count = Object.fromEntries(TRAIT_IDS.map((t) => [t, 0]));
  s.islands[id].residents.slice(0, 4).forEach((r) => (count[r.fav] += 1));
  const order = shuffle(TRAIT_IDS, rand).sort((a, b) => count[b] - count[a]);
  const out = { look: 1, skill: 1, cozy: 1, fun: 1 };
  let left = RULES.starCoins;
  for (const t of order) {
    const add = Math.min(2, left);
    out[t] += add;
    left -= add;
    if (!left) break;
  }
  return out;
}

export function runBots(state, ids, style = 'steady') {
  let s = state;
  for (let guard = 0; guard < 400; guard++) {
    let moved = false;
    for (const id of ids) {
      const a = botAction(s, id, typeof style === 'string' ? style : style[id]);
      if (a) {
        s = act(s, a);
        moved = true;
      }
    }
    if (!moved) return s;
  }
  throw new Error('컴퓨터 섬이 멈추지 않아요');
}

// ── 만약에 ───────────────────────────────────────────────────────────
// 우리 반이 정한 별과 짓기는 그대로 두고, 결정 하나만 바꿔 처음부터 다시 돌린다.
// what: 'record'(우리 기록) | 'alone'(교류 없이) | 'nohelp'(아무도 안 도움)
export function whatIf(state, what) {
  if (what === 'record') return state.history.map((h) => ({ turn: h.turn, total: h.total, by: sumBy(h), quake: h.quake }));
  const q = state.quake;
  // 교류가 없었다면 이웃 것이 없어서 아무도 행복해지지 못한다. 안 도왔다면 지진 뒤에 멈춘 지역 것이 필요했던 주민이 빠진다(그 지역 주민은 모두 자기 지역 것이 필요하다).
  const stays = (r) => what === 'nohelp' && (!q || r.happy < q.turn || !r.needs.includes(q.island));
  const count = (test) => sum(IDS.map((id) => state.islands[id].residents.filter((r) => r.happy && stays(r) && test(r)).length));
  return state.history.map((h) => ({ turn: h.turn, total: count((r) => r.happy <= h.turn), by: count((r) => r.happy === h.turn), quake: h.quake }));
}
const sumBy = (h) => sum(IDS.map((id) => h.islands[id].happy));
