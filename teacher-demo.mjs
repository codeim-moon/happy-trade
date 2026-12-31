// 미리 보기에 쓰는 가짜 반. 서버 없이 선생님 화면 안에서 네 모둠(또는 8, 12모둠)이 수업을 한다.
// 여기 있는 글은 모두 지어낸 보기 글이다. 화면에는 늘 '가짜 반'이라고 밝힌다.
import { IDS, RULES, TRAIT_IDS, botAction, isBroken, others, wantOf } from './engine.mjs';
import { EVENING, slowDay, rareCards, resourceCards, TRADE_WORD, REAL, REASONS, STEP, apply, createSession, dominoCards, seedOf, sortCards, stepOf, villageFor } from './lesson.mjs';
import { josa } from './ko.mjs';
import { BUILDINGS, createVillage, unbuilt, wishOf } from './village.mjs';
import { meetCount } from './ui/quests.mjs';
import { createLocalRoom } from './room.mjs';

const SAY = {
  stars: ['만난 주민들이 좋아한 별이에요', '이웃 지역 주민도 이 별을 좋아할 것 같아요', '골고루 붙이면 누구나 조금은 좋아할 거예요', '다른 별은 아쉽지만 이게 제일 중요해요'],
  bond: ['손잡은 사이', '한 배를 탄 사이', '도미노 친구', '네 잎 클로버 사이'],
  money: ['우리도 언젠가 도움이 필요할 수 있어요', '동전이 조금 남아서 나눌 수 있어요'],
  people: ['고칠 사람이 없으면 돈만 있어도 못 고쳐요', '우리 지역 건축가가 솜씨가 좋아요'],
  watch: ['동전이 모자라서 먼저 물어보고 싶어요', '무엇이 필요한지 더 듣고 정할래요'],
  letter: '선착장이 부서져서 배를 못 띄워요. 같이 고쳐 주세요!',
  thanks: '도와줘서 정말 고마워요. 이제 우리 배도 다시 떠요!',
  whatif: ['공장을 하루 먼저 지었으면 더 많이 행복해졌을 것 같아요', '바로 사람을 보냈으면 하루를 아꼈을 거예요', '더 많은 주민이 바라는 시설을 지었으면 좋았을 것 같아요', '지금도 넷이 함께 잘했어요'],
  q1: ['한 지역이 멈추면 우리 주민도 행복해지지 못한다는 걸 알았기 때문이에요', '혼자서는 고칠 수 없으니까 서로 도와야 해요', '이웃 지역이 있어야 필요한 것이 다 모이기 때문이에요', '우리가 어려울 때도 도와줄 거라고 믿었어요'],
  q2: ['우리 지역은 사과가 많으니까 바닷가 지역의 김이랑 바꾸면 좋겠어요. 서로 없는 것을 얻을 수 있어요.', '산에 있는 지역에 우리 지역 축제 진행자를 보내고 나물을 받고 싶어요. 물건도 사람도 오가면 더 가까워져요.', '눈이 많이 오는 지역과 겨울에는 제설차를 빌려주고 여름에는 채소를 보내면 좋겠어요.', '우리 지역 도서관 이야기를 섬 지역에 들려주고 생선을 사 오면 좋겠어요. 둘 다 좋아져요.'],
};

// 이 섬의 모둠이 지금 걸음에서 다음으로 보낼 일 하나. 다 했으면 null.
// 답의 이름(key)은 학생 화면(ui/steps.mjs)이 보내는 것과 같다.
export function fakeMove(session, w, id) {
  const step = stepOf(session);
  const world = session.worlds[w];
  const g = world.game;
  const land = g.islands[id];
  const mine = world.answers[step.id]?.[id] ?? {};
  const n = w * 4 + IDS.indexOf(id);
  const pick = (list) => list[(n + session.seed) % list.length];
  const act = (action) => ({ type: 'act', action });
  const first = (answers) => {
    for (const [key, value] of Object.entries({ ...answers, done: true })) if (!(key in mine)) return { type: 'answer', key, value };
    return null;
  };
  const bot = () => {
    const a = botAction(g, id);
    return a ? act({ ...a, island: undefined }) : null;
  };
  switch (step.kind) {
    case 'village': { // 가장 많은 주민이 바라는 것을 짓고, 그다음으로 바란 것을 아쉬워한다
      const { build } = world;
      if (build.done[id]) return null;
      const seed = seedOf(world, id);
      const { built } = villageFor(seed);
      const v = createVillage({ seed });
      const miss = unbuilt({ ...v, built }).sort((a, b) => wishOf(v)[b] - wishOf(v)[a])[0];
      return { type: 'village', op: 'settle', village: { built, miss, vow: pick(['listen', 'fair', 'save']), why: `동전이 다섯 개뿐이라 ${josa(BUILDINGS[miss].name, '은')} 지을 수 없었어요` } };
    }
    case 'stars':
      return bot() ?? first({ gaveUp: TRAIT_IDS.find((t) => land.stars[t] === 1) ?? 'fun' });
    case 'meet': {
      const r = land.residents.slice(0, meetCount(g)).find((x) => !x.met);
      if (!r) return first({});
      if (g.plain) return act({ type: 'meet', resident: r.id, guess: wantOf(r, id) });
      const slip = !r.tries && (n + land.residents.indexOf(r)) % 5 === 0; // 가끔 한 번 틀린다
      return act({ type: 'meet', resident: r.id, guess: slip ? TRAIT_IDS.find((t) => t !== r.fav) : r.fav });
    }
    case 'revise': {
      const change = n % 4 === 1 || n % 4 === 2;
      if (change && !land.revised) {
        const from = TRAIT_IDS.find((t) => land.stars[t] > 1);
        const to = TRAIT_IDS.findLast((t) => t !== from && land.stars[t] < 3);
        return act({ type: 'stars', stars: { ...land.stars, [from]: land.stars[from] - 1, [to]: land.stars[to] + 1 } });
      }
      return first({ change: change ? 'change' : 'keep', why: pick(REASONS.stars2), more: pick(SAY.stars) });
    }
    case 'words':
      if (step.id === 'words1') return first(Object.fromEntries(rareCards(g, id).map((r) => [r.id, r.answer])));
      return first(step.naming ? { name: pick(SAY.bond), w5: 'both' } : step.id === 'words2' ? Object.fromEntries([...step.words.map((w, i) => [`w${i}`, w]), ...[TRADE_WORD, ...resourceCards(g, id)].map((c) => [c.id, c.answer])]) : {});
    case 'guess':
      return first({ n: step.about === 1 ? [1, 0, 2, 4][n % 4] : [2, 3, 1, 2][n % 4] });
    case 'day': {
      const a = bot();
      if (a) return a;
      return first(isBroken(g, id) && step.id === 'day5' ? { need: ['people', 'money'], letter: SAY.letter } : {});
    }
    case 'why':
      return first({ pick: 'one' });
    case 'result':
      return first(step.id === 'result6' ? (!g.quake?.fixed ? {} : g.quake.island === id ? { letter: SAY.thanks } : { pick: EVENING.result6.answer }) : EVENING[step.id] ? { pick: EVENING[step.id].answer } : {});
    case 'final':
      return first(slowDay(g) ? { pick: EVENING.final.answer } : {});
    case 'sort':
      return first(Object.fromEntries(sortCards(g).map((c) => [c.id, c.answer])));
    case 'domino':
      return first({ order: dominoCards(g, id).map((c) => c.id) });
    case 'council': {
      const q = g.quake;
      if (q.fixed || g.step !== 'council') return first({});
      if (q.island === id) return first({ letter: SAY.letter });
      if (!q.picks[id]) {
        // 가장 가난한 섬이 사람을 보내고, 나머지는 모금함에 넣는다.
        const poorest = others(q.island).reduce((a, b) => (g.islands[b].coins < g.islands[a].coins ? b : a));
        return act({ type: 'help', choice: poorest === id && !q.people.length ? 'people' : land.coins && q.jar < RULES.helpMoney ? 'money' : 'watch' });
      }
      const choice = q.picks[id];
      const why = REASONS[choice](g);
      const heard = others(q.island).every((k) => q.picks[k]);
      const next = first({ first: choice, why: why[n % why.length], more: SAY[choice][n % 2], ...(heard ? { final: choice } : {}) });
      return heard || next?.key !== 'done' ? next : null; // 다른 섬의 생각을 들은 다음에 마친다
    }
    case 'whatif':
      return first({ change: ['build', 'help', 'stars', 'none'][n % 4], why: SAY.whatif[n % 4] });
    case 'real':
      return first(Object.fromEntries(REAL.map((r) => [r.id, r.like])));
    case 'report':
      return first({ q1: SAY.q1[n % 4], q2: SAY.q2[n % 4] });
    default:
      return first({});
  }
}

// 고른 걸음의 앞까지 가짜 반이 다 해 놓은 상태
function playedUntil(step, options) { // step이 'village'면 마을을 짓기 시작하는 데서 멈춘다
  const at = STEP[step]?.index ?? -1;
  let s = createSession({ ...options, building: true });
  const seats = Object.fromEntries(IDS.map((id) => [id, 'team']));
  s.worlds.forEach((w) => (w.seats = { ...seats }));
  while (at >= 0 && (s.building || s.at < at)) {
    for (let moved = true; moved; ) {
      moved = false;
      for (let w = 0; w < s.worlds.length; w++) {
        for (const id of IDS) {
          const msg = fakeMove(s, w, id);
          if (!msg) continue;
          s = apply(s, msg, options.now, { role: 'team', world: w, island: id });
          moved = true;
        }
      }
    }
    const next = apply(s, { type: 'next' }, options.now, { role: 'teacher' });
    if (next.at > at) break; // 건너뛰는 걸음을 골랐으면 그 앞에서 멈춘다
    s = next;
  }
  return s;
}

export function createDemoRoom({ step = 'village', worlds = 1, picks, quakeIsland = 'C' } = {}) {
  const room = createLocalRoom({ role: 'teacher', session: playedUntil(step, { worlds, picks, quakeIsland, seed: 7, now: Date.now() }) });
  room.demo = true;
  room.code = '0000';
  room.presence = room.session.worlds.map((_, w) => Object.fromEntries(IDS.map((id, i) => [id, 2 + ((w + i) % 2)])));
  // 모둠마다 1~3초에 한 가지씩 한다.
  const wait = new Map();
  const play = setInterval(() => {
    const now = Date.now();
    room.session.worlds.forEach((_, w) => IDS.forEach((id) => {
      const key = `${w}${id}`;
      const due = wait.get(key) ?? { at: now + 700 + Math.random() * 1600, step: room.session.at };
      if (due.step !== room.session.at || !wait.has(key)) return wait.set(key, { at: now + 700 + Math.random() * 1600, step: room.session.at });
      if (now < due.at) return null;
      const msg = fakeMove(room.session, w, id);
      if (msg) room.as(w, id, msg).catch(() => {});
      return wait.set(key, { at: now + 900 + Math.random() * 1800, step: room.session.at });
    }));
  }, 200);
  const close = room.close;
  room.close = () => {
    clearInterval(play);
    close();
  };
  return room;
}
