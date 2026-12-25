// 지금 무엇을 하면 되는지 정하는 순수 함수. 화면의 할 일 꼬리표와 바닥 화살표가 이것을 본다.
import { RULES, TRAIT_IDS, canSail, isBroken, others, placeOf, planServe, waitingFor, wayOf, waysFrom } from '../engine.mjs';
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
    const left = land.residents.slice(0, 4).filter((r) => !r.met);
    return [{ id: 'meet', text: '주민 네 명 만나기', count: 4 - left.length, need: 4, done: !left.length, target: left[0] ? `resident:${left[0].id}` : null }];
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
  // 오늘은 필요한 것을 다 모아 줄 수 없는 주민: 교류가 없는 첫째 날에는 모두, 지진 뒤에는 멈춘 지역 것이 필요한 주민
  const hold = !g.trade ? waiting : g.quake && isBroken(g, g.quake.island) ? waitingFor(g, g.quake.island, id) : [];
  const met = hold.filter((r) => r.met);
  const strangers = group.length ? group.filter((r) => !r.met) : met.length ? [] : hold.slice(0, 1);

  const person = land.product.as === 'person'; // 사람은 받거나 전하지 않고 만나서 함께 간다
  if (g.turn === 1) list.push({ id: 'work', text: `${placeOf(land.product).name}에서 ${josa(land.product.name, '을')} ${person ? '만나기' : '받기'}`, target: `workshop:${id}`, done: !!local.work });
  if (strangers.length || local.met) {
    list.push({ id: 'meet', text: '새 주민 만나기', count: (need || 1) - strangers.length, need: need || 1, done: !strangers.length, target: strangers.length ? `resident:${strangers[0].id}` : null });
  }
  if (g.trade) {
    // 타는 곳마다 갈 수 있는 이웃이 다르다. 오늘 구해 올 것이 있는 이웃을 산길, 기찻길, 뱃길 차례로 찾아 그 길의 타는 곳을 가리킨다.
    const visited = others(id).filter((k) => land.bought[k] > 0).length;
    const todo = others(id).filter((k) => (none ? canSail(g, id, k) && !land.bought[k] : fetch[k] > 0));
    const next = waysFrom(id).find((w) => todo.some((k) => wayOf(id, k) === w.id));
    if (visited || todo.length) list.push({ id: 'trade', text: none ? '이웃 지역에 인사하기' : '이웃 것 구해 오기', count: visited, need: visited + todo.length, done: !todo.length, optional: none, target: next ? `${next.spot}:${id}` : null });
  }
  const give = (q, who) => list.push({ ...q, who: who.map((r) => r.id), target: who.length ? `resident:${who[0].id}` : null }); // who: 머리 위에 표시할 주민
  if (need) give({ id: 'deliver', text: '주민에게 전하기', count: served, need, done: !group.length }, group);
  if (hold.length) {
    give(g.trade
      ? { id: 'wait', text: '기다리는 주민 만나 보기', done: !!local.tried }
      : { id: 'deliver', text: person ? `${josa(land.product.name, '과')} 함께 주민에게 가 보기` : `${josa(land.product.name, '을')} 주민에게 전해 보기`, done: !!local.tried }, met.length ? met : hold);
  }
  if (g.build && !land.noBuild) {
    list.push({ id: 'build', text: '짓거나 동전 모으기', optional: true, can: canFactory(land) || canLab(land), done: land.builtTurn === g.turn || !!local.saved, target: `plot:${id}` });
  }
  if (g.build && land.noBuild) list.push({ id: 'away', text: '건축가는 이웃을 도우러 갔어요', optional: true, info: true, done: true, target: null });
  return list;
}

// 지금 지을 수 있나. 빈터의 단추와 화살표가 같은 것을 본다.
export const canFactory = (land) => land.coins >= RULES.factory && land.factories < RULES.factoryMax;
export const labFull = (land) => TRAIT_IDS.every((t) => land.stars[t] >= RULES.starMax);
export const canLab = (land) => land.coins >= RULES.lab && !labFull(land);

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
    else if (step.kind === 'meet' && !r.met && land.residents.indexOf(r) < 4) out[r.id] = 'talk';
    else if (aim?.id === 'meet' && !r.met) out[r.id] = 'talk';
    else if (r.met && aim?.who?.includes(r.id)) out[r.id] = aim.id === 'wait' ? 'sad' : 'need';
  }
  return out;
}
