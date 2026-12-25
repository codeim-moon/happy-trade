// 이웃 지역에 가는 길. 3D 세계(world)가 트럭·기차·배를 몰고, 여기서는 길동무 두리와 나누는 이야기를 맡는다.
// 처음 가는 길: 조용히 떠난다 → 두리가 말을 건다 → 무엇을 구해 올지 묻는다 → 창밖을 본다 → 다 왔다.
// 다시 가는 길: 짧게 가면서 몇 개 구해 올지만 묻는다. 대답을 기다리는 동안 탈것은 천천히 간다(world.hold).
import { ISLANDS, WAYS, isBroken, makes, others, planServe, wayOf } from '../engine.mjs';
import { josa } from '../ko.mjs';
import { h, art, goodsArt, wait } from './dom.mjs';
import { talk, closeDialog, isOpen } from './dialog.mjs';

const land = (id) => ISLANDS[id].name;
export const DURI = { type: 'duri', name: '두리', happy: true };

// 처음 탈 때 [두리의 말, 내 대답]
const HELLO = {
  road: [['산을 넘어 보는 건 처음이야! 두근두근해.', '나도 두근두근해!'], ['산길이 구불구불해. 재미있다!', '나도 재미있어!']],
  rail: [['기차가 바다 위를 달려! 정말 신기하다.', '나도 신기해!'], ['칙칙폭폭! 또 기차를 탔네.', '나도 신나!']],
  sea: [['바닷바람이 시원해! 배는 처음 타 봐.', '나도 처음이야!'], ['또 배를 탔네! 이번에는 어떤 곳일까?', '나도 궁금해!'], ['파도가 반짝반짝해. 기분 좋다!', '나도 기분 좋아!']],
};
// 창밖에 보이는 것(처음 갈 때만). 3D 장면의 차례와 맞춘다: 마루에 오르기 전, 바위굴에 들어가기 전, 돌고래가 뛸 때
const LOOK = { road: '거의 다 올라왔어. 조금만 더!', rail: '저 앞에 바위굴이 보여!', sea: '앗, 돌고래다!' };
// 다시 갈 때 두리의 혼잣말. 갈 때마다 바뀐다
const AGAIN = {
  road: ['산길이 이제 익숙해!', '오늘은 산바람이 시원하네.', '이 산만 넘으면 금방이야!'],
  rail: ['칙칙폭폭, 또 기차다!', '창밖 바다가 반짝거려.', '기차는 타도 타도 재미있어!'],
  sea: ['오늘은 파도가 잔잔하네.', '바닷바람은 언제나 시원해!', '이제 뱃길도 훤히 알아!'],
};

export function createRide(ctx) {
  const { world, me } = ctx;
  const id = me.island;
  const mine = () => ctx.game().islands[id];
  const product = (k) => ctx.game().islands[k].product;
  const isPerson = (k) => product(k).as === 'person';
  const been = {}; // 지역마다 몇 번 갔나
  const rode = { road: 0, rail: 0, sea: 0 }; // 길마다 처음 가는 곳에 몇 번 갔나
  let now = null; // 지금 가는 길

  const veil = h('div.ride-veil', { 'aria-hidden': 'true' });
  const memo = h('div.ride-memo', { hidden: true });
  const sign = h('div.ride-sign', { hidden: true, role: 'status' });
  const say = h('div.ride-say', { hidden: true, role: 'status' });
  const skip = h('button.ride-skip', { type: 'button', hidden: true, onclick: () => stop() }, '빨리 가기', h('i', { 'aria-hidden': 'true' }));
  document.getElementById('stage').prepend(h('div.ride', null, veil, memo, sign, say, skip));

  // 짧게 보여 줄 때 처음과 끝을 크림색 종이로 살짝 가린다
  const cover = (on) => {
    veil.classList.toggle('on', on);
    return wait(on ? 360 : 40);
  };

  // 눌러야 넘어가는 말. 읽는 빠르기는 아이가 정한다. mode가 'ask'면 탈것이 천천히 간다
  function speak(text, choices, mode = 'talk') {
    world.hold?.(mode);
    world.act?.('mate', 'talk', Math.min(3.2, 0.8 + text.length / 9));
    return talk({ who: DURI, text, choices, close: false, lock: 350 });
  }
  // 저절로 사라지는 짧은 혼잣말
  let hush;
  function murmur(text) {
    clearTimeout(hush);
    say.replaceChildren(art('face-duri-happy', ''), h('span', null, text));
    say.hidden = false;
    world.act?.('mate', 'talk', 1.6);
    hush = setTimeout(() => (say.hidden = true), Math.max(2600, (text.length / 4.3 + 1.2) * 1000));
  }
  function note(to, count) {
    const p = product(to);
    memo.style.setProperty('--isle', ISLANDS[to].color);
    memo.replaceChildren(h('small', null, isPerson(to) ? '모셔 올 사람' : '살 것'), goodsArt(p, ''), h('b', null, p.name), h('span', null, `${count}${isPerson(to) ? '명' : '개'}`));
    memo.hidden = false;
  }

  function begin(way) {
    const run = { way, over: false, free() {} };
    now = run;
    document.body.classList.add('riding');
    return run;
  }
  function end(run) {
    if (now === run) now = null;
    run.over = true;
    clearTimeout(hush);
    clearTimeout(run.timer);
    for (const el of [sign, say, skip]) el.hidden = true;
    document.body.classList.remove('riding');
  }
  // 빨리 가기: 이야기를 접고 바로 도착한다
  function stop() {
    if (!now) return;
    now.over = true;
    if (isOpen()) closeDialog();
    now.free();
    say.hidden = skip.hidden = true;
    world.hurry?.();
  }

  // 무엇을 구해 올까? 다른 지역 것을 고르면 어디에 있는지 알려 주고 다시 묻는다
  async function what(to, run) {
    const tried = [];
    for (;;) {
      const last = tried.at(-1);
      const text = last ? `${josa(product(last).name, '은')} ${land(last)}에 있어. ${land(to)}에는 무엇이 있을까?` : `그런데 우리, ${land(to)}에서 무엇을 구해 올까?`;
      const pick = await speak(text, others(id).map((k) => ({ label: product(k).name, art: goodsArt(product(k), ''), value: k, off: tried.includes(k) })), 'ask');
      if (!pick || run.over) return false;
      if (pick === to) break;
      tried.push(pick);
    }
    note(to, 1);
    const pay = isPerson(id) ? `${josa(product(id).name, '이')} 가서 돕고` : `우리 ${josa(product(id).name, '을')} 팔고`;
    const get = isPerson(to) ? `${josa(product(to).name, '을')} 모셔 오자!` : `${josa(product(to).name, '을')} 사 오자!`;
    return !!(await speak(`맞아! ${pay}, ${get}`, [{ label: '좋아!', value: true }])) && !run.over;
  }
  // 몇 개 구해 올까? 하루에 두 개 넘게 만드는 날부터, 오늘 그것이 필요할 때만 묻는다
  const wanted = (to) => planServe(ctx.game(), id).fetch[to];
  async function many(to) {
    const person = isPerson(to);
    const unit = person ? '명' : '개';
    const purse = mine().coins;
    const sell = makes(ctx.game(), id);
    const count = await speak(`오늘 ${josa(product(to).name, '이')} 필요한 주민은 ${wanted(to)}명이야. 몇 ${unit} ${person ? '모셔 올까?' : '사 올까?'}`, Array.from({ length: makes(ctx.game(), to) }, (_, i) => i + 1).map((n) => (
      { label: `${n}${unit}`, sub: sell === n ? `동전은 그대로 ${purse}개예요` : `동전 ${purse} → ${purse + sell - n}`, value: n, off: purse + sell - n < 0 }
    )), 'ask');
    if (count) note(to, count);
    return count;
  }
  // 다시 갈 때 혼잣말: 지진이 났으면 그 지역 이야기를 먼저 한다
  function chat(to) {
    const g = ctx.game();
    if (g.quake && isBroken(g, g.quake.island)) return `${josa(land(g.quake.island), '은')} 괜찮을까? 걱정돼.`;
    if (g.quake?.fixed && g.quake.island === to && !ctx.local().reopened) {
      ctx.local().reopened = true;
      return '길이 다시 열려서 정말 다행이야!';
    }
    const lines = AGAIN[wayOf(id, to)];
    return lines[been[to] % lines.length];
  }

  // 이웃 지역으로. 돌려주는 값은 쪽지에 적은 수(안 정했으면 null)
  async function out(to) {
    const way = WAYS[wayOf(id, to)];
    const first = !been[to];
    been[to] = (been[to] ?? 0) + 1;
    const hello = HELLO[way.id][rode[way.id] % HELLO[way.id].length];
    if (first) rode[way.id] += 1;
    const run = begin(way);
    const choose = makes(ctx.game(), to) > 1 && wanted(to) > 0;
    let count = null;
    const ask = first || choose ? new Promise((done) => (run.free = done)) : null;
    async function story() {
      await wait(world.flat ? 500 : first ? 4600 : 700); // 처음에는 아무 말 없이 떠나는 모습을 본다
      if (run.over) return;
      if (first) {
        if (!(await speak(hello[0], [{ label: hello[1], value: true }])) || run.over) return;
        if (!(await what(to, run))) return;
        count = 1;
      }
      if (choose) count = (await many(to)) ?? count;
    }
    const onCue = (cue) => {
      if (run.over) return;
      if (cue === 'go') {
        run.timer = setTimeout(() => (skip.hidden = run.over), first ? 3000 : 0);
        if (ask) {
          story().catch(console.error).finally(() => {
            world.hold?.(null);
            run.free();
          });
        } else {
          note(to, 1);
          murmur(chat(to));
        }
      }
      if (cue === 'sight' && first) murmur(LOOK[way.id]);
      if (cue === 'near') {
        say.hidden = true;
        sign.style.setProperty('--isle', ISLANDS[to].color);
        sign.replaceChildren(h('small', null, '다 왔어요!'), h('b', null, land(to)));
        sign.hidden = false;
      }
    };
    try {
      await world.sail(id, to, { kind: first ? 'first' : 'again', ask, veil: cover, onCue });
    } finally {
      run.free();
      if (isOpen() && !run.over) closeDialog();
      end(run);
    }
    return count;
  }

  // 우리 지역으로. got: 구해 온 수, hasty: 걸음이 바뀌어 바로 돌아가야 한다
  async function home(to, got, hasty) {
    memo.hidden = true;
    const run = begin(WAYS[wayOf(id, to)]);
    const first = been[to] === 1;
    const line = !got ? '이번에는 그냥 돌아가네. 또 오자!' : isPerson(to) ? `${josa(product(to).name, '이')} 함께 가니까 든든해!` : `${josa(product(to).name, '을')} 실었어. 주민이 좋아하겠지?`;
    try {
      await world.returnHome({
        kind: hasty ? 'now' : first ? 'back' : 'backAgain', veil: cover,
        onCue: (cue) => {
          if (cue !== 'go' || run.over) return;
          skip.hidden = false;
          if (first || !got) murmur(line);
        },
      });
    } finally {
      end(run);
    }
  }

  return { out, home, stop, knows: (k) => !!been[k], visits: (k) => been[k] ?? 0 };
}
