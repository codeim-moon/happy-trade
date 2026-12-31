// 지금 무엇을 하면 되는지 정하는 순수 함수. 화면의 할 일 꼬리표와 바닥 화살표가 이것을 본다.
import { GRADES, ISLANDS, RULES, TRAIT_IDS, canSail, guestsOf, isBroke, isBroken, makes, others, placeOf, planServe, waitingFor, wayOf, wayTo, waysFrom, labPrice, sellPrice } from '../engine.mjs';
import { josa } from '../ko.mjs';

export const SPOTS = ['dock', 'workshop', 'road'];

// local: 이 기기에서만 아는 일(둘러본 곳, 빈 상자를 내밀어 본 일)과 방에 이미 보낸 부탁 글.
export function planQuests(g, id, step, local = {}) {
  const land = g.islands[id];
  if (step.kind === 'tour') {
    return [
      { id: 'work', text: `${placeOf(land.product).name}까지 걸어가기`, target: `workshop:${id}`, done: !!local.work },
      { id: 'board', text: '게시판 읽기', target: `board:${id}`, done: !!local.board },
      { id: 'dock', text: '선착장에서 바다 보기', target: `dock:${id}`, done: !!local.dock },
    ];
  }
  if (step.kind === 'meet') {
    const all = land.residents.slice(0, meetCount(g));
    const left = all.filter((r) => !r.met);
    return [{ id: 'meet', text: all.length > 1 ? '주민 네 명 만나기' : `${josa(all[0].name, '과')} 이야기하기`, count: all.length - left.length, need: all.length, done: !left.length, target: left[0] ? `resident:${left[0].id}` : null }];
  }
  if (step.kind !== 'day' || g.step !== 'turn') return [];
  if (isBroken(g, id)) {
    const left = SPOTS.filter((x) => !g.quake.found.includes(x));
    return [
      { id: 'survey', text: '부서진 곳 찾기', count: 3 - left.length, need: 3, done: !left.length, target: left[0] ? `spot:${id}:${left[0]}` : null },
      step.id === 'day7' // 뒤에 회의가 더 없는 날에는 글 대신 무엇이 모자란지 본다
        ? { id: 'lack', text: '게시판에서 모자란 것 보기', done: !!local.lack, target: `board:${id}` }
        : { id: 'letter', text: g.turn > g.quake.turn ? '게시판에 다시 부탁 글 쓰기' : '게시판에 부탁 글 쓰기', done: !!local.letter, target: `board:${id}` },
    ];
  }

  const list = [];
  const waiting = land.residents.filter((r) => !r.happy);
  const served = land.residents.filter((r) => r.happy === g.turn).length;
  const { group, fetch } = planServe(g, id); // 오늘 전할 주민과, 이웃 지역에서 더 구해 올 것
  const need = served + group.length;
  const none = !waiting.length && !served; // 우리 지역 주민은 어제까지 모두 행복해졌다
  // 오늘은 필요한 것을 다 모아 줄 수 없는 주민: 교류가 없는 첫째 날에는 모두, 지진 뒤에는 멈춘 지역 것이 필요한 주민, 동전을 다 쓴 날에는 못 사 준 주민
  const hold = !g.trade ? waiting : g.quake && isBroken(g, g.quake.island) ? waitingFor(g, g.quake.island, id) : isBroke(g, id) && !group.length ? planServe(g, id, true).group : [];
  const met = hold.filter((r) => r.met);
  const strangers = group.length ? group.filter((r) => !r.met) : met.length ? [] : hold.slice(0, 1);

  const person = land.product.as === 'person'; // 사람은 받거나 전하지 않고 만나서 함께 간다
  if (g.turn === 1) list.push({ id: 'work', text: `${placeOf(land.product).name}에서 ${josa(land.product.name, '을')} ${person ? '만나기' : '받기'}`, target: `workshop:${id}`, done: !!local.work });
  if ((strangers.length || local.met) && !(g.trade && g.plain)) {
    list.push({ id: 'meet', text: '새 주민 만나기', count: (need || 1) - strangers.length, need: need || 1, done: !strangers.length, target: strangers.length ? `resident:${strangers[0].id}` : null });
  }
  const shock = g.trade && g.plain && g.quake && isBroken(g, g.quake.island) && g.turn === g.quake.turn; // 지진 다음 날: 가 보고서야 안다
  if (shock) list.push(...badNews(g, id, hold[0], local));
  if (g.trade && g.plain && !none) list.push(...(shock && !local.tried ? [] : oneByOne(g, id)));
  else if (g.trade) {
    // 이웃 손님은 자기 지역에서 오는 길의 타는 곳에 와 있다. 손님에게 팔아야 사러 갈 동전이 생기므로 사러 가기보다 앞에 둔다.
    const guests = guestsOf(g, id);
    const came = others(id).filter((k) => land.served?.[k] > 0).length;
    const stop = waysFrom(id).find((w) => guests.some((k) => wayOf(id, k) === w.id));
    if (came || guests.length) list.push({ id: 'sell', text: '찾아온 손님 맞이하기', count: came, need: came + guests.length, done: !guests.length, target: stop ? `${stop.spot}:${id}` : null });
    // 타는 곳마다 갈 수 있는 이웃이 다르다. 오늘 구해 올 것이 있는 이웃을 산길, 기찻길, 뱃길 차례로 찾아 그 길의 타는 곳을 가리킨다.
    const visited = others(id).filter((k) => land.bought[k] > 0).length;
    const todo = others(id).filter((k) => (none ? canSail(g, id, k) && !land.bought[k] : fetch[k] > 0));
    const next = waysFrom(id).find((w) => todo.some((k) => wayOf(id, k) === w.id));
    if (visited || todo.length) list.push({ id: 'trade', text: none ? '이웃 지역에 인사하기' : '이웃 것 구해 오기', count: visited, need: visited + todo.length, done: !todo.length, optional: none, target: next ? `${next.spot}:${id}` : null });
  }
  const give = (q, who) => list.push({ ...q, who: who.map((r) => r.id), target: who.length ? `resident:${who[0].id}` : null }); // who: 머리 위에 표시할 주민
  if (need && !(g.trade && g.plain)) give({ id: 'deliver', text: '주민에게 전하기', count: served, need, done: !group.length }, group);
  if (hold.length && !shock) {
    give(g.trade
      ? { id: 'wait', text: '기다리는 주민 만나 보기', done: !!local.tried }
      : { id: 'deliver', text: person ? `${josa(land.product.name, '과')} 함께 주민에게 가 보기` : `${josa(land.product.name, '을')} 주민에게 전해 보기`, done: !!local.tried }, met.length ? met : hold);
  }
  if (g.build && !land.noBuild && step.id !== 'day7') { // 마지막 날에는 지어도 쓸 날이 없다
    list.push({ id: 'build', text: '짓거나 동전 모으기', optional: true, can: canFactory(land) || canLab(g, land), done: land.builtTurn === g.turn || !!local.saved, target: `plot:${id}` });
  }
  if (g.build && land.noBuild && step.id !== 'day7') list.push({ id: 'away', text: '건축가는 이웃을 도우러 갔어요', optional: true, info: true, done: true, target: null });
  return list;
}

// 찾아온 손님의 생김새(주민 종류). 그 지역 주민 가운데 한 명이고 날마다 바뀐다
// 같은 날 온 손님끼리는 얼굴이 겹치지 않는다
export function guestFace(g, id, k) {
  const seen = [];
  for (const q of others(id)) {
    const list = g.islands[q].residents;
    let i = g.turn + id.charCodeAt(0) + q.charCodeAt(0);
    while (seen.includes(list[i % list.length].type)) i += 1;
    seen.push(list[i % list.length].type);
    if (q === k) break;
  }
  return seen.at(-1);
}

// 오늘 우리 지역에 온 손님과 서 있는 곳. 3D 세계가 타는 곳 옆에 세운다. done: 이미 사 간 손님
export const guestsAt = (g, id) => (g.step !== 'turn' || !g.trade || isBroken(g, id) ? [] : others(id).filter((k) => canSail(g, id, k)).map((k) => ({
  from: k, target: `${waysFrom(id).find((w) => w.id === wayOf(id, k)).spot}:${id}`, type: guestFace(g, id, k), done: g.islands[id].served?.[k] > 0,
})));

// 지금 지을 수 있나. 빈터의 단추와 화살표가 같은 것을 본다.
export const canFactory = (land) => land.coins >= RULES.factory && land.factories < RULES.factoryMax;
export const labFull = (land) => TRAIT_IDS.every((t) => land.stars[t] >= RULES.starMax);
export const canLab = (g, land) => land.coins >= labPrice(g) && !labFull(land);
// 떠나기 전에 가지고 있으면 좋은 동전. 처음 장 보는 둘째 날에는 2개를 들고 떠나야 셋을 견주어 놓고 가장 싼 것 말고도 고를 수 있다(12/31 선생님).
// 사러 갈 곳에 온 손님은 그 타는 곳에서 만나 동전을 내므로 함께 센다
export const purseFor = (g) => (g.turn === 2 ? GRADES[2].price : RULES.price);
// 첫 부탁 걸음(meet1, 2차시 첫머리)에 만날 주민 수. 한 명씩 부탁을 듣는 판에서는 첫 부탁 하나만 듣는다
export const meetCount = (g) => (g.plain ? 1 : 4);

// 한 명씩: 부탁 듣기 → (동전이 없으면 손님 맞이) → 그 주민 것만 구해 오기 → 전하기. 끝나면 다음 주민의 부탁이 온다
function oneByOne(g, id) {
  const land = g.islands[id];
  const guests = guestsOf(g, id);
  const spot = (k) => `${wayTo(id, k).spot}:${id}`;
  const { group } = planServe(g, id);
  const r = [...group].sort((a, b) => a.needs.length - b.needs.length)[0];
  const list = [];
  const sell = (k) => list.push({ id: 'sell', text: `${ISLANDS[k].name} 손님 맞이하기`, done: false, target: spot(k), from: k });
  if (r) {
    const lack = r.needs.filter((k) => k !== id && land.stock[k] < 1);
    list.push({ id: 'meet', text: `${josa(r.name, '의')} 부탁 듣기`, done: r.met, target: `resident:${r.id}`, who: [r.id], r });
    const there = guests.includes(lack[0]) ? makes(g, id) * sellPrice(g, id) : 0;
    const early = guests.find((k) => k !== lack[0]);
    if (r.met && lack.length && land.coins + there < purseFor(g) && early) sell(early);
    const goods = r.needs.length - 1;
    list.push({ id: 'trade', text: lack.length ? `${g.islands[lack[0]].product.name} 구해 오기` : '이웃 것 구해 오기', count: goods - lack.length, need: goods, done: !lack.length, target: lack.length ? spot(lack[0]) : null, to: lack[0], r });
    list.push({ id: 'deliver', text: `${r.name}에게 전하기`, done: false, target: `resident:${r.id}`, who: [r.id], r });
  } else if (guests.length) sell(guests[0]); // 부탁을 다 들어준 뒤에 남은 손님
  else list.push({ id: 'deliver', text: '오늘 부탁 들어주기', done: true, target: null }); // 할 일이 남지 않아야 하루를 마칠 수 있다
  return list;
}

// 지진 다음 날: 멈춘 지역 것이 필요한 주민의 부탁 듣기 → 그 지역에 가 보기(여기서 지진을 안다) → 돌아와서 알리기
function badNews(g, id, r, local) {
  const q = g.quake.island;
  const out = r ? [{ id: 'meet', text: `${josa(r.name, '의')} 부탁 듣기`, done: r.met, target: `resident:${r.id}`, who: [r.id], r }] : [];
  out.push({ id: 'quake', text: `${ISLANDS[q].name}에 다녀오기`, done: !!local.quake, target: `${wayTo(id, q).spot}:${id}`, to: q, r });
  if (r) out.push({ id: 'wait', text: `${r.name}에게 알리기`, done: !!local.tried, target: `resident:${r.id}`, who: [r.id], r });
  return out;
}

// 바닥 화살표가 가리킬 곳. 꼭 할 일을 앞에서부터 보고, 다 했으면 지을 수 있을 때만 빈터를 가리킨다.
export function aimOf(list) {
  const must = list.find((q) => !q.optional && !q.done);
  if (must) return must;
  return list.find((q) => q.id === 'build' && !q.done && q.can) ?? null;
}
export const allDone = (list) => list.length > 0 && list.every((q) => q.done || q.optional);

// 주민 머리 위 표시
export function bubblesOf(g, id, step, list) {
  const out = {};
  const land = g.islands[id];
  const aim = aimOf(list);
  for (const r of land.residents) {
    if (r.happy) out[r.id] = 'heart';
    else if (step.kind === 'meet' && !r.met && land.residents.indexOf(r) < meetCount(g)) out[r.id] = 'talk';
    else if (aim?.id === 'meet' && !r.met && (!aim.who || aim.who.includes(r.id))) out[r.id] = 'talk';
    else if (r.met && aim?.who?.includes(r.id)) out[r.id] = aim.id === 'wait' ? 'sad' : 'need';
  }
  return out;
}
