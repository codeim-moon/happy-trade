// 마을 만들기: 교류를 시작하기 전에, 모자란 예산으로 마을을 짓는다. 규칙만 있고 화면은 모른다.
// 값과 짝은 아래 표(BUILDINGS)만 바꾸면 달라진다. 혼자 해 보기의 1차시 첫 걸음이다(화면은 ui/village.mjs).

// serves: 시설 한 채가 돕는 주민 수(0이면 바라던 모두). again: 같은 시설을 또 지을 수 있나.
// 12/30 선생님: 동전은 5개, 그래서 한 채만 짓는다. 가장 싼 둘(3 + 3)도 5개를 넘어서 무엇을 골라도 한 채다. 한 채가 바라던 주민 모두를 돕는다(serves 0)
export const VILLAGE = Object.freeze({ budget: 5, lots: 6, residents: 8, serves: 0, again: true });

// 건물 16가지. 네 채가 한 세트이고, 한 마을은 한 세트 안에서만 고른다(12/30 선생님: 건물 하나에 특산물 하나, 한 세트에 물적 자원 둘과 인적 자원 둘).
// set: 몇 번째 세트인가(engine.mjs의 picksOf와 같은 번호라, 못 지은 세 채의 특산물은 이웃 세 지역에 있다). home: 그 건물이 닮은 지역. icon: 그 건물에서 나는 특산물
// wish: 주민이 바라는 것의 이름. line: 지으면 좋은 점. 값은 어느 둘을 더해도 동전 5개를 넘는다
export const BUILDINGS = {
  lunch: { set: 0, home: 'A', icon: 'lunchbox', name: '도시락 공장', cost: 5, wish: '든든한 밥', line: '따끈한 밥을 먹을 수 있어요' },
  ranch: { set: 0, home: 'B', icon: 'blanket', name: '양 목장', cost: 4, wish: '포근한 잠', line: '양털로 포근한 이불을 만들어요' },
  clinic: { set: 0, home: 'C', icon: 'doctor', name: '병원', cost: 5, wish: '건강', line: '아플 때 걱정이 줄어요' },
  orchard: { set: 0, home: 'D', icon: 'farmer', name: '과수원', cost: 3, wish: '싱싱한 과일', line: '새콤달콤한 과일을 먹어요' },
  garden: { set: 1, home: 'A', icon: 'flowerpot', name: '꽃 농원', cost: 3, wish: '예쁜 꽃', line: '마을에 꽃이 가득해져요' },
  weave: { set: 1, home: 'B', icon: 'tshirt', name: '옷 공방', cost: 4, wish: '멋진 옷', line: '새 옷을 입을 수 있어요' },
  starlab: { set: 1, home: 'C', icon: 'scientist', name: '별빛 과학관', cost: 5, wish: '별 공부', line: '별과 우주를 배울 수 있어요' },
  pool: { set: 1, home: 'D', icon: 'lifeguard', name: '물놀이장', cost: 5, wish: '안전한 물놀이', line: '마음 놓고 물놀이를 해요' },
  bike: { set: 2, home: 'A', icon: 'bicycle', name: '자전거 공방', cost: 4, wish: '씽씽 자전거', line: '어디든 빨리 갈 수 있어요' },
  camp: { set: 2, home: 'B', icon: 'campchair', name: '캠핑장', cost: 3, wish: '편안한 쉼', line: '푹 쉴 곳이 생겨요' },
  hall: { set: 2, home: 'C', icon: 'musician', name: '음악당', cost: 5, wish: '아름다운 음악', line: '함께 음악을 들어요' },
  plaza: { set: 2, home: 'D', icon: 'festival', name: '축제 마당', cost: 3, wish: '신나는 축제', line: '모두 모여 신나게 놀아요' },
  library: { set: 3, home: 'A', icon: 'picturebook', name: '도서관', cost: 4, wish: '재미있는 책', line: '책을 마음껏 읽어요' },
  dogpark: { set: 3, home: 'B', icon: 'dogtoy', name: '강아지 공원', cost: 3, wish: '강아지 친구', line: '강아지와 뛰어놀 수 있어요' },
  wood: { set: 3, home: 'C', icon: 'builder', name: '목공소', cost: 4, wish: '튼튼한 집', line: '비가 새는 지붕을 고쳐요' },
  bus: { set: 3, home: 'D', icon: 'busdriver', name: '버스 정류장', cost: 5, wish: '편한 길', line: '먼 곳도 편하게 다녀요' },
};
export const IDS = Object.keys(BUILDINGS);
export const setIds = (set) => IDS.filter((id) => BUILDINGS[id].set === set);
// 그 마을에서 부르는 값. wish: { 건물 id: 바라는 주민 수 }. 가장 많이 바라는 건물이 가장 싸기까지 하면 견줄 것이 없으므로,
// 그런 마을에서만 그다음으로 많이 바라는 더 비싼 건물과 값을 서로 바꾼다(12/31 선생님). 마을 이야기가 아니면(wish 없음) 원래 값
export function costOf(id, wish) {
  const own = (k) => BUILDINGS[k].cost;
  if (!wish) return own(id);
  const ids = Object.keys(wish).sort((a, b) => wish[b] - wish[a] || own(b) - own(a));
  const other = ids.some((k) => own(k) < own(ids[0])) ? null : ids.find((k) => own(k) > own(ids[0]));
  return own(!other ? id : id === ids[0] ? other : id === other ? ids[0] : id);
}

// 지역 이름과 본뜬 곳은 engine.mjs의 ISLANDS와 같아야 한다(시험이 맞춰 본다)
export const REGIONS = {
  A: { name: '지평들', like: '전북 김제', trait: '넓고 평평한 들이 있는 곳' },
  B: { name: '목솜섬', like: '전남 목포', trait: '풀밭이 넓고 바다가 가까운 곳' },
  C: { name: '대관골', like: '강원 대관령', trait: '산이 높고 시원한 곳' },
  D: { name: '서귤섬', like: '제주 서귀포', trait: '날씨가 따뜻한 남쪽 섬' },
};
const LANDS = Object.keys(REGIONS);

export class VillageError extends Error {}
const deny = (message) => { throw new VillageError(message); };

export function rng(seed) { // 같은 씨앗이면 같은 주민
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mix = (list, roll) => list.map((x) => [roll(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
// 한 가지는 네다섯 명이 바라고, 하나는 아무도 바라지 않고(없어도 희소하지 않은 것을 우리 마을에서 찾는다), 나머지는 두 명까지.
// 이어진 씨앗 네 개(한 반의 네 모둠)는 가장 바라는 것이 서로 다른 지역, 서로 다른 세트에서 하나씩 나온다. 그래서 특산물 네 가지가 겹치지 않고,
// 네 반(씨앗 차례 넷)이면 16가지가 모두 나온다
export function createVillage({ seed = 1 } = {}) {
  const roll = rng(seed);
  const turn = Math.floor(seed / 4);
  const home = mix(LANDS, rng(turn))[seed % 4];
  const set = (LANDS.indexOf(home) + turn) % 4;
  const best = setIds(set).find((id) => BUILDINGS[id].home === home);
  const top = roll() < 0.5 ? 4 : 5;
  const some = mix(setIds(set).filter((id) => id !== best), roll).slice(1); // 하나는 아무도 바라지 않는다
  const rest = mix(some.flatMap((id) => [id, id]), roll).slice(0, VILLAGE.residents - top);
  return { seed, set, wishes: mix([...Array(top).fill(best), ...rest], roll), built: [], miss: null }; // 바라는 것은 건물 id로 적는다
}
export const idsOf = (v) => setIds(v.set); // 이 마을에서 고를 수 있는 네 채

// 시설마다 바라는 주민 수
export const wishOf = (v) => Object.fromEntries(idsOf(v).map((id) => [id, v.wishes.filter((w) => w === id).length]));
export const priceOf = (v, id) => costOf(id, wishOf(v));
export const left = (v) => VILLAGE.budget - v.built.reduce((n, id) => n + priceOf(v, id), 0);
export const unbuilt = (v) => idsOf(v).filter((id) => !v.built.includes(id));
export const count = (v, id) => v.built.filter((x) => x === id).length; // 그 시설을 몇 채 지었나
export const canBuild = (v, id) => (VILLAGE.again || !v.built.includes(id)) && v.built.length < VILLAGE.lots && priceOf(v, id) <= left(v);
// 주민마다 바라던 것이 생겼는지. 한 채가 serves명까지 돕고, 같은 것을 바라는 주민은 앞 번호부터 자리를 얻는다
export function glad(v) {
  const room = Object.fromEntries(idsOf(v).map((id) => [id, VILLAGE.serves ? count(v, id) * VILLAGE.serves : count(v, id) ? Infinity : 0]));
  return v.wishes.map((w) => room[w]-- > 0);
}
export const met = (v) => glad(v).filter(Boolean).length; // 바라던 것이 생긴 주민 수
export function waiting(v, id) { // 그 시설을 바라는데 아직 기다리는 주민 수
  const g = glad(v);
  return v.wishes.filter((w, i) => w === id && !g[i]).length;
}
export const gain = (v, id) => Math.min(waiting(v, id), VILLAGE.serves || Infinity); // 한 채 더 지으면 기뻐할 주민 수
export const worth = (v) => idsOf(v).filter((id) => canBuild(v, id) && gain(v, id) > 0); // 지금 지으면 기뻐할 주민이 있는 시설

export function act(v, a) {
  if (a.type === 'build') {
    if (!idsOf(v).includes(a.id)) deny('그런 시설은 없어요.');
    if (!VILLAGE.again && v.built.includes(a.id)) deny('이미 지었어요.');
    if (v.built.length >= VILLAGE.lots) deny('빈 땅이 없어요.');
    if (priceOf(v, a.id) > left(v)) deny(`동전이 ${priceOf(v, a.id) - left(v)}개 모자라요.`);
    return { ...v, built: [...v.built, a.id], miss: null };
  }
  if (a.type === 'undo') return v.built.length ? { ...v, built: v.built.slice(0, -1), miss: null } : deny('되돌릴 것이 없어요.');
  if (a.type === 'miss') return unbuilt(v).includes(a.id) ? { ...v, miss: a.id } : deny('못 지은 시설 가운데에서 골라요.');
  return deny('알 수 없는 일이에요.');
}

// 여덟 명의 바람을 모두 들어주려면 무엇을 몇 채 지어야 하고 동전이 몇 개 드는가
export function bill(v) {
  const all = wishOf(v);
  const rows = idsOf(v).map((id) => {
    const wish = all[id];
    return { id, n: VILLAGE.serves ? Math.ceil(wish / VILLAGE.serves) : Math.min(wish, 1) };
  }).filter((r) => r.n);
  return { rows, total: rows.reduce((n, r) => n + r.n * priceOf(v, r.id), 0) };
}

// 반에서 네 모둠이 할 때: 지은 건물과 닮은 지역을 맡고, 먼저 끝낸 모둠이 벌써 맡았으면 남은 지역을 차례로 맡는다. 특산물은 지역이 아니라 지은 건물을 따른다.
// villages는 끝낸 차례. 돌려주는 것도 같은 차례의 지역이다(예: ['C', 'A', 'B', 'D'])
export function assign(villages) {
  if (villages.length > LANDS.length) deny('지역이 모자라요.');
  const taken = [];
  for (const v of villages) taken.push([likeOf(v), ...LANDS].find((id) => !taken.includes(id)));
  return taken;
}
const likeOf = (v) => (v.built.length ? BUILDINGS[v.built[0]].home : deny('시설을 하나는 지어야 해요.'));

// home을 주면(assign이 정한 곳) 그 지역으로 읽는다
export function diagnose(v, home = likeOf(v)) {
  const from = [v.miss, ...unbuilt(v)].filter(Boolean).find((id) => BUILDINGS[id].home !== home); // 가장 아쉬운 것을 가진 이웃부터
  return { home, like: likeOf(v), icon: BUILDINGS[v.built[0]].icon, partner: { from, to: BUILDINGS[from].home } };
}

// 더 지을 수 없을 때까지 짓는 모든 차례. 숫자를 볼 때 쓴다. wise면 기뻐할 주민이 있는 것만 짓는다(주민이 정해진 마을을 넘겨야 한다)
export function everyBuild(v = createVillage(), out = [], wise = false) {
  const next = wise ? worth(v) : idsOf(v).filter((id) => canBuild(v, id));
  if (!next.length) out.push(v.built);
  for (const id of next) everyBuild(act(v, { type: 'build', id }), out, wise);
  return out;
}

// 저장한 마을(1차시 결과)에서 칸마다 지은 시설. 칸을 적기 전에 저장한 마을은 지은 차례로 앞 칸부터 채운다
export const lotsOf = (saved) => Array.from({ length: VILLAGE.lots }, (_, i) => (saved.lots ?? saved.built)?.[i]).map((id) => (BUILDINGS[id] ? id : null));

// 미션 목표: 이 마을의 주민과 동전으로 기쁘게 할 수 있는 가장 많은 주민 수. 지은 것과 상관없이 같다
// 가장 많은 주민이 바라는 것을 지으면 늘 닿는다(시험이 지킨다)
export const goal = (v) => Math.max(...everyBuild({ ...v, built: [] }, [], true).map((built) => met({ ...v, built })));
