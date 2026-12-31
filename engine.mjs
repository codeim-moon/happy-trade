// 「행복한 사람을 만드는 경제교류」 규칙.
// 화면·서버·시험이 이 파일 하나를 함께 쓴다. 화면이나 시계를 건드리지 않는 순수 함수만 둔다.
// 상태는 평범한 객체(JSON)이고, act(state, action)은 새 상태를 돌려준다. 규칙에 어긋나면 RuleError를 던진다.

import { josa } from './ko.mjs';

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
  price: 1, // 이웃 것 하나의 값(알뜰한 것)
  factory: 4, // 공장 값(12/30 저녁 6 → 4: 동전이 파는 것으로만 생기게 바꾸면서 다시 맞췄다. 표는 tools/shop.mjs). 다음 턴부터 네 섬에 하나씩 더 만든다
  factoryMax: 2,
  lab: 5, // 연구소 값. 성질 하나에 별 하나를 더 붙인다
  labPlain: 4, // 성질을 쓰지 않는 판의 연구소 값. 더 좋아져서 손님이 하나에 동전을 하나씩 더 낸다
  helpMoney: 4, // 복구 모금함 칸 수. 돈을 고른 섬들이 고르게 나눠 채운다
  residents: 8, // 한 섬 주민 수. 네 섬이면 32명
});

// 이웃 가게의 물건 세 가지(번호 1~3). price: 하나의 값. 좋은 것일수록 받은 주민이 하트를 더 준다(joy 1~3).
// 동전은 우리 것을 팔아야만 생기고 하트는 주민을 도와야만 생긴다(12/30 선생님). 하루에 버는 동전이 3개쯤이라 비싼 것만 사면 다른 주민 것을 못 사고 일터도 못 짓는다. 값은 tools/shop.mjs로 견주어 정했다.
// 사람은 얼마나 익숙한가로 나눈다(person): 초보 버스 기사, 베테랑 버스 기사, 고급 버스 기사(12/30 선생님). 값은 고르기 전부터 늘 보인다
export const GRADES = [
  null,
  { id: 1, name: '알뜰', person: '초보', price: RULES.price },
  { id: 2, name: '좋은', person: '베테랑', price: 2 },
  { id: 3, name: '최고급', person: '고급', price: 3 },
];

// 등급 뒤에 붙일 짧은 이름. 없으면 특산물 이름 그대로
const SHORT = { farmer: '농부', builder: '기술자', lifeguard: '안전 요원', scientist: '과학자' };
export const gradeName = (product, n) => (product.as === 'person' ? `${GRADES[n].person} ${SHORT[product.icon] ?? product.name}` : `${GRADES[n].name} ${product.name}`);

// 열두 가지 행복. 저마다 물건 하나와 사람 하나가 있다. 수의사는 의사와 겹쳐서 뺐다(12/30 선생님). 그래서 '동물과 함께하는'에는 물건만 있다.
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
  { id: 'nature', name: '자연을 느끼는', goods: ['flowerpot', '꽃 화분'], person: ['scientist', '과학자 선생님'] },
  { id: 'free', name: '마음껏 다니는', goods: ['bicycle', '자전거'], person: ['busdriver', '버스 기사'] },
  { id: 'animal', name: '동물과 함께하는', goods: ['dogtoy', '강아지 장난감'] },
];
const JOY = Object.fromEntries(JOYS.map((j) => [j.id, j]));

// 지역마다 네 가지, 모두 열여섯 가지 특산물(12/30 선생님). 1차시에 지은 건물(village.mjs의 BUILDINGS)이 특산물을 정하고, 몇 번째 묶음인지가 그 건물의 세트이다.
// 우리나라 지역을 본떴다(근거는 docs/조사.md). 앞의 두 지역은 물건, 뒤의 두 지역은 사람이라 어느 묶음에서도 물건 둘, 사람 둘이다
export const SPECIALS = {
  A: [['full', '들이 넓어서 쌀이 많이 나요'], ['nature', '들길마다 꽃이 길게 피어요'], ['free', '땅이 넓고 평평해서 자전거 타기 좋아요'], ['learning', '재미있는 용 이야기가 전해 내려와요']],
  B: [['comfy', '풀밭이 넓어서 양이 많아요'], ['stylish', '볕이 좋아서 목화가 잘 자라요'], ['together', '바닷가에 쉬러 오는 사람이 많아요'], ['animal', '영리한 진돗개가 많이 살아요']],
  C: [['healthy', '산에서 몸에 좋은 약초가 많이 나요'], ['nature', '산이 높고 공기가 맑아서 별이 잘 보여요'], ['joyful', '여름마다 산속에서 음악회가 열려요'], ['comfy', '곧게 자란 소나무가 많아서 집을 잘 고쳐요']],
  D: [['full', '날씨가 따뜻해서 귤이 잘 자라요'], ['safe', '바다에서 물놀이를 많이 해요'], ['together', '가을마다 큰 축제가 열려요'], ['free', '바닷가 길을 따라 버스가 달려요']],
};
// 이 지역에서 그 특산물이 나는 까닭. 표에 없는 짝(반에서 닮은 곳을 다른 모둠이 먼저 맡았거나, 선생님이 따로 고른 것)이면 빈 글
export const landReason = (id, product) => SPECIALS[id].find(([joy]) => joy === product.joy)?.[1] ?? '';
export const picksOf = (kind = 0) => Object.fromEntries(IDS.map((id) => [id, { joy: (SPECIALS[id][kind] ?? SPECIALS[id][0])[0], as: id < 'C' ? 'goods' : 'person', ...(id === 'D' ? { climate: 'hot' } : {}) }]));
export const DEFAULT_PICKS = picksOf(0);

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
// 이웃마다 가는 방법이 다르다: 트럭('road')은 지평들–대관골 산길과 목솜섬–서귤섬 다리, 기차('rail')는 지평들–목솜섬과 대관골–서귤섬, 배('sea')는 나머지 두 짝.
// 길 종류는 글과 그림만 가른다. 동전, 별, 만드는 수, 지진, 돕기 규칙은 길과 상관없이 같다.
export const LAND_LINK = ['A', 'C'];
// 지역마다 트럭으로 갈 곳 하나, 기차로 갈 곳 하나, 배로 갈 곳 하나(12/30 선생님). 두 곳씩 짝이다
const PAIRS = { road: ['AC', 'BD'], rail: ['AB', 'CD'], sea: ['AD', 'BC'] };
export const wayOf = (a, b) => Object.keys(PAIRS).find((w) => PAIRS[w].includes([a, b].sort().join('')));
export const WAYS = {
  road: { id: 'road', look: 'road', ride: '트럭', path: '산길', place: '트럭 타는 곳', spot: 'truck', art: 'ui-truck', go: '트럭으로 산을 넘어요', none: '아직 트럭이 없어요.', cut: '산길이 막혔어요', broken: '산길이 막혀서 트럭이 못 가요.' },
  rail: { id: 'rail', look: 'rail', ride: '기차', path: '기찻길', place: '기차역', spot: 'station', art: 'ui-train', go: '기차로 바다를 건너요', none: '아직 기차가 없어요.', cut: '기찻길이 끊겼어요', broken: '기찻길이 끊겨서 기차가 못 가요.' },
  sea: { id: 'sea', look: 'sea', ride: '배', path: '뱃길', place: '선착장', spot: 'dock', art: 'ui-boat', go: '배로 가요', none: '아직 배가 없어요.', cut: '선착장이 부서졌어요', broken: '선착장이 부서져서 배를 댈 수 없어요.' },
};
// 친구 촌장에게 초대받아 갈 때만 타는 비행기(12/31 선생님: "아이들간 교류는 비행기를 타고가"). 어느 지역이든 선착장 옆 물에서 뜨고 내린다.
// 평소 길 셋(WAYS)에는 넣지 않는다: 물건을 구하러 가는 길과 손님이 오는 길은 그대로 트럭·기차·배다
export const SKY = { id: 'air', look: 'air', ride: '비행기', path: '하늘길', place: '비행기 타는 곳', spot: 'dock', art: 'ui-plane', go: '비행기로 하늘을 날아요', none: '아직 비행기가 없어요.', cut: '선착장이 부서졌어요', broken: '선착장이 부서져서 비행기가 뜰 수 없어요.' };
// 두 섬(B·D) 사이의 트럭은 산길 대신 바다 위 다리로 간다
const BRIDGE = { ...WAYS.road, look: 'bridge', path: '다리', go: '트럭으로 바다 위 다리를 건너요', cut: '다리가 막혔어요', broken: '다리가 막혀서 트럭이 못 가요.' };
const roadOf = (id) => (LAND_LINK.includes(id) ? WAYS.road : BRIDGE);
export const wayTo = (a, b) => { const w = wayOf(a, b); return w === 'road' ? roadOf(a) : WAYS[w]; };
// 그 지역에서 나가는 길 셋(트럭, 기차, 배 차례)과 이름
export const waysFrom = (id) => [roadOf(id), WAYS.rail, WAYS.sea];
export const ridesOf = () => '트럭, 기차, 배';
export const pathsOf = (id) => `${roadOf(id).path}, 기찻길, 뱃길`;
// 우리 지역에 지진이 나서 아무 데도 못 갈 때
export const stuckAt = (id) => `${roadOf(id).path}도 기찻길도 뱃길도 막혀서 갈 수 없어요.`;

// 주민 여덟 명. 섬마다 여덟 종류가 하나씩 있다. 이름은 이야기 속 이름이고 학생 이름이 아니다.
const PEOPLE = {
  A: [['보리 할머니', 'granny'], ['이삭이', 'boy'], ['참새 아저씨', 'uncle'], ['들콩이', 'girl'], ['호박 이모', 'auntie'], ['메뚜기 형', 'bro'], ['두루 할아버지', 'grandpa'], ['감자 누나', 'sis']],
  B: [['솜이', 'girl'], ['실타래 할머니', 'granny'], ['구름 아저씨', 'uncle'], ['뽀송이', 'boy'], ['단추 이모', 'auntie'], ['포대 형', 'bro'], ['바늘 할아버지', 'grandpa'], ['하늘 누나', 'sis']],
  C: [['도토리', 'boy'], ['이끼 할아버지', 'grandpa'], ['솔방울 이모', 'auntie'], ['다람 형', 'bro'], ['고사리 할머니', 'granny'], ['버들이', 'girl'], ['너구리 아저씨', 'uncle'], ['새싹 누나', 'sis']],
  D: [['조개 이모', 'auntie'], ['파도', 'boy'], ['소라 할머니', 'granny'], ['갈매기 아저씨', 'uncle'], ['산호 누나', 'sis'], ['모래 형', 'bro'], ['물결이', 'girl'], ['등대 할아버지', 'grandpa']],
};
// 말투 네 가지. 주민은 촌장(아이)에게 말하듯이 이야기한다
export const voiceOf = (type) => ({ granny: 'elder', grandpa: 'elder', uncle: 'grown', auntie: 'grown', bro: 'young', sis: 'young' }[type] ?? 'kid');
// 주민이 하는 말. 좋아하는 성질을 바로 말하지 않고 넌지시 말한다. 아이가 읽고 알아맞힌다.
export const WISHES = {
  look: { elder: '촌장님, 나는 고운 게 좋아요. 색이 예쁘면 하루 종일 기분이 좋거든요.', grown: '촌장님~ 저는 예쁜 것만 보면 발이 딱 멈춰요. 모양이 고와야 손이 가요!', young: '촌장님! 사람들이 “우아, 예쁘다!” 하고 돌아보는 거, 저는 그런 게 좋아요.', kid: '촌장님~ 반짝반짝 예쁜 거요! 저는 그게 최고예요!' },
  skill: { elder: '촌장님, 대충 한 것은 금방 티가 나요. 나는 꼼꼼하게 한 게 좋더라고요.', grown: '촌장님~ 저는 구석구석 살펴봐요. 꼼꼼하게 제대로 한 게 좋거든요.', young: '촌장님! 아무나 못 하는 실력 있잖아요? 그런 걸 보면 입이 떡 벌어져요.', kid: '촌장님~ 진짜 잘하는 걸 보면 “우아!” 소리가 저절로 나와요!' },
  cozy: { elder: '촌장님, 나이가 드니 푹 쉬는 게 제일이에요. 몸이 편해야 해요.', grown: '촌장님~ 요즘 너무 바빴어요. 마음 놓고 푹 쉬고 싶어요.', young: '촌장님! 저는 부드럽고 포근한 게 좋아요. 긴장이 스르르 풀리거든요.', kid: '촌장님~ 포근하면 잠이 솔솔 와요. 저는 그럴 때가 좋아요!' },
  fun: { elder: '촌장님, 나는 깔깔 웃을 일만 있으면 돼요. 허허!', grown: '촌장님~ 날마다 똑같으면 심심하잖아요. 웃을 일이 많으면 좋겠어요.', young: '촌장님! 심심한 건 딱 질색이에요. 두근두근해야죠!', kid: '촌장님~ 다음엔 뭐가 나올까 궁금한 거요! 그런 게 신나요!' },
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
  if (!joy || !['goods', 'person'].includes(pick.as) || !joy[pick.as]) deny('pick', '특산물 네 가지를 다시 골라 주세요.');
  const [icon, name] = joy[pick.as];
  return { joy: joy.id, joyName: joy.name, as: pick.as, icon, name };
}

// 특산물이 나는 곳: 1차시에 지은 건물과 이름, 그림이 같다(village.mjs의 BUILDINGS. 시험이 맞춰 본다). 규칙과 값은 모두 같다.
// 표에 없는 특산물(선생님이 따로 고르는 운동화 등)은 물건이면 공장, 사람이면 학교에서 난다.
// keeper: 그곳에서 맞아 주는 사람(물건일 때), made: 하나 더 지었을 때 하는 말
const place = (id, name, keeper = null, art = `town-${id}`) => ({ id, name, art, keeper, made: `${josa(name, '을')} 하나 더 지었어요!` });
const PLACES = {
  goods: place('factory', '공장', '공장 이모', 'ui-factory'), person: place('school', '학교', null, 'goods-picturebook'),
  lunchbox: place('lunch', '도시락 공장', '도시락 이모'), blanket: place('ranch', '양 목장', '목장 이모'), doctor: place('clinic', '병원'), farmer: place('orchard', '과수원'),
  flowerpot: place('garden', '꽃 농원', '꽃 이모'), tshirt: place('weave', '옷 공방', '옷 이모'), scientist: place('starlab', '별빛 과학관'), lifeguard: place('pool', '물놀이장'),
  bicycle: place('bike', '자전거 공방', '자전거 이모'), campchair: place('camp', '캠핑장', '캠핑 이모'), musician: place('hall', '음악당'), festival: place('plaza', '축제 마당'),
  picturebook: place('library', '도서관', '책 이모'), dogtoy: place('dogpark', '강아지 공원', '강아지 이모'), builder: place('wood', '목공소'), busdriver: place('bus', '버스 정류장'),
};
export const placeOf = (product) => PLACES[product.icon] ?? PLACES[product.as];

// 물건 둘, 사람 둘. 그래야 한 번에 물건 교류와 사람 교류를 함께 겪는다.
// mix: 반에서 아이들이 지은 건물로 정해진 네 가지는 셋과 하나가 될 수도 있어서, 그때는 이 둘씩을 따지지 않는다
export function checkPicks(picks, mix = true) {
  const list = IDS.map((id) => productOf(picks[id]));
  if (new Set(list.map((p) => p.icon)).size !== 4) deny('pick-same', '서로 다른 특산물 네 가지를 골라 주세요.');
  if (mix && list.filter((p) => p.as === 'goods').length !== 2) deny('pick-mix', '물건 두 가지, 사람 두 가지로 골라 주세요.');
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
  checkPicks(picks, false);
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
        return {
          id: `${id}${k + 1}`,
          name: PEOPLE[id][k][0],
          type: PEOPLE[id][k][1],
          fav,
          needs: IDS.filter((to) => to === id || WANTS[k].some((w) => IDS[(i + hops[w]) % 4] === to)), // 있어야 행복해지는 것(지역 이름표)
          say: WISHES[fav][voiceOf(PEOPLE[id][k][1])],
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
// 사는 쪽이 움직인다: 이웃은 우리 것을 사러 오고, 우리는 이웃 것을 사러 간다.
// 오늘 우리 지역에 와서 아직 사 가지 않은 이웃 손님. 길이 끊긴 지역에서는 오지 못한다.
export const guestsOf = (s, id) => (s.step === 'turn' ? others(id).filter((k) => canSail(s, id, k) && !(s.islands[id].served?.[k] > 0)) : []);

// 오늘 누구를 행복하게 할 수 있나. 상자에 든 것과 아직 안 간 이웃에서 구해 올 수 있는 것으로 가장 많이 고른다.
// 같은 수라면 이미 만난 주민, 덜 돌아다녀도 되는 주민, 적게 필요한 주민, 앞의 주민이 먼저다. fetch는 이웃마다 더 구해 올 수.
// 동전도 없고 동전을 낼 손님도 없으면 더 사 올 수 없다(isBroke). rich면 그것을 따지지 않고, 동전이 있었다면 누구를 도왔을지 본다
// 성질(멋·솜씨·편안함·재미)과 별 붙이기를 쓰지 않는 판(12/30 선생님: "너무 복잡해"). 혼자 해 보기는 모두 이 판이다.
// 특산물은 네 성질이 똑같은 것으로 두고, 연구소 한 곳이 한꺼번에 더 좋게 만든다. 주민은 좋아하는 성질 대신 필요한 것을 말한다(wantOf)
export function makePlain(s) {
  s.plain = true;
  for (const id of IDS) {
    Object.assign(s.islands[id], { stars: Object.fromEntries(TRAIT_IDS.map((t) => [t, 2])), starsLocked: true });
    const [, r, , last] = s.islands[id].residents; // 처음에는 두 가지 부탁이 이어지고 갈수록 세 가지 부탁이 온다
    [r.needs, last.needs] = [last.needs, r.needs];
  }
  return s;
}
// 오늘 그 이웃에게서 더 사 올 수 있는 수. 한 명씩 부탁을 들어주는 판(plain)은 이웃이 만든 만큼 여러 번 다녀올 수 있고, 아니면 하루 한 번이다
export const roomOf = (s, id, k) => { const n = s.islands[id].bought[k]; return s.plain ? Math.max(0, makes(s, k) - n) : n ? 0 : makes(s, k); };
export const sellPrice = (s, id) => RULES.price + s.islands[id].labs; // 손님이 우리 것 하나에 내는 동전. 연구소를 지으면 하나 는다
export const heartsOf = (land) => sum(land.residents.map((r) => (r.happy ? r.joy ?? 1 : 0))); // 우리 마을이 모은 하트
export const labPrice = (s) => (s.plain ? RULES.labPlain : RULES.lab);
export const wantOf = (r, id) => r.needs.find((k) => k !== id) ?? id; // 처음 만났을 때 말하는 필요한 것. 이웃에만 있는 것이다
export const isBroke = (s, id) => s.trade && s.islands[id].coins < RULES.price && !guestsOf(s, id).length;
export function planServe(s, id, rich = false) {
  const { stock, residents } = s.islands[id];
  const short = (left) => Object.fromEntries(IDS.map((k) => [k, Math.max(0, -left[k])])); // left: 상자에서 쓸 것을 뺀 수. 모자라면 0보다 작다
  const stuck = !rich && isBroke(s, id);
  const more = (k) => (!stuck && canSail(s, id, k) ? roomOf(s, id, k) : 0);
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

// 두 지역 사이를 오늘 오갈 수 있나. 사러 가는 길과 사러 오는 길이 같아서 trade와 sell이 함께 쓴다.
function needWay(s, island, to) {
  needStep(s, 'turn');
  const land = islandOf(s, island);
  islandOf(s, to);
  const way = island === to ? WAYS.sea : wayTo(island, to);
  if (!s.trade) deny('no-boat', way.none);
  if (island === to) deny('self', '이웃 지역으로 가 주세요.');
  if (isBroken(s, island)) deny('broken-home', stuckAt(island));
  if (isBroken(s, to)) deny('broken', way.broken);
  land.served ??= { A: 0, B: 0, C: 0, D: 0 }; // 손님 규칙을 넣기 전에 저장한 판
  return land;
}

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
    if (guess && guess !== (s.plain ? wantOf(r, island) : r.fav)) {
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
      land.grade = {}; // 오늘 이웃마다 사 온 것의 종류(GRADES 번호). 상자는 날마다 비므로 하루치만 적는다
      land.served = { A: 0, B: 0, C: 0, D: 0 }; // 이웃 손님마다 사 간 수
      land.sold = 0;
      land.earned = 0;
      land.dawn = land.coins; // 아침에 있던 동전과 오늘 쓴 동전. 하루 결과 보고서가 읽는다
      land.paid = 0;
    }
    note(s, 'turn', { trade, build });
  },
  // 이웃 지역에 사러 가기: 가진 동전으로 이웃 것을 산다. { island, to, count, grade }
  // 길 종류(wayOf)는 안 될 때 알려 주는 글만 가른다. 값을 셈하는 규칙은 어느 길이나 같다.
  trade(s, { island, to, count = 1, grade = 1 }) {
    const land = needWay(s, island, to);
    const most = roomOf(s, island, to);
    if (most < 1) deny('done', '오늘은 이미 다녀왔어요.');
    if (!Number.isInteger(count) || count < 1 || count > most) deny('count', `오늘은 ${most}개까지 살 수 있어요.`);
    const kind = GRADES[Number.isInteger(grade) ? grade : 0] ?? deny('grade', '가게에 있는 것 가운데 골라 주세요.');
    const cost = count * kind.price;
    if (land.coins < cost) deny('coins', guestsOf(s, island).length ? '동전이 모자라요. 찾아온 손님을 먼저 만나 보세요.' : '동전이 모자라요. 더 싼 것이나 하나 적게 골라 보세요.');
    land.coins -= cost;
    land.paid = (land.paid ?? 0) + cost;
    land.bought[to] += count;
    land.stock[to] += count;
    (land.grade ??= {})[to] = kind.id;
    note(s, 'trade', { island, to, count, grade: kind.id });
  },
  // 찾아온 이웃 손님 맞이하기: 이웃 지역 사람이 우리 지역에 와서 우리 것을 사 간다(사람이면 모셔 가고 일한 값을 낸다). { island, guest }
  // 사 가는 수는 그날 우리가 이웃 한 곳에 보내는 수(makes)다. 이웃 모둠이 바빠도 손님은 늘 온다.
  sell(s, { island, guest }) {
    const land = needWay(s, island, guest);
    if (land.served[guest] > 0) deny('done', '오늘은 이미 다녀갔어요.');
    const count = makes(s, island);
    land.coins += count * sellPrice(s, island);
    land.sold += count;
    land.earned += count * sellPrice(s, island);
    land.served[guest] = count;
    note(s, 'sell', { island, guest, count });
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
    // 도와준 우리 마을에 하트를 준다. 사 온 것이 좋을수록 많이(joy 1~3)
    const kinds = r.needs.filter((k) => k !== island).map((k) => GRADES[land.grade?.[k] ?? 1]);
    r.joy = Math.round(sum(kinds.map((g) => g.id)) / kinds.length);
    note(s, 'happy', { island, resident, fav: r.fav, joy: r.joy });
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
      land.paid = (land.paid ?? 0) + RULES.factory;
      land.factories += 1;
    } else if (what === 'lab') {
      if (!s.plain && !TRAIT_IDS.includes(trait)) deny('trait', '어떤 성질을 연구할지 골라 주세요.');
      const up = s.plain ? TRAIT_IDS : [trait];
      if (up.every((t) => land.stars[t] >= RULES.starMax)) deny('max', s.plain ? '연구소는 한 곳만 지을 수 있어요.' : '이 성질은 벌써 별이 셋이에요.');
      if (land.coins < labPrice(s)) deny('coins', `연구소는 동전 ${labPrice(s)}개가 필요해요.`);
      land.coins -= labPrice(s);
      land.paid = (land.paid ?? 0) + labPrice(s);
      for (const t of up) land.stars[t] += 1;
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
        served: { ...land.served }, // 이웃 손님이 사 간 수. 저녁 지도가 읽는다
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
  const guest = guestsOf(s, id)[0];
  if (guest) return { type: 'sell', island: id, guest };
  const to = others(id).find((k) => fetch[k]);
  if (to && land.coins >= RULES.price) return { type: 'trade', island: id, to, count: Math.min(fetch[to], Math.floor(land.coins / RULES.price)) };
  // 동전이 떨어져 더 못 사면 상자에 있는 것만으로 전할 수 있는 주민에게 전한다
  const ready = to ? group.find((r) => r.needs.every((k) => land.stock[k] > 0)) : group[0];
  if (ready) return { type: 'deliver', island: id, resident: ready.id };
  if (s.build && !land.noBuild && land.builtTurn !== s.turn && (!s.quake || s.quake.fixed)) { // 이웃이 멈춘 동안에는 짓지 않고 도울 동전을 남긴다
    const lab = () => {
      const t = TRAIT_IDS.filter((x) => land.stars[x] < RULES.starMax).sort((a, b) => land.stars[b] - land.stars[a])[0];
      return t && land.coins >= labPrice(s) ? { type: 'build', island: id, what: 'lab', trait: t } : null;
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
