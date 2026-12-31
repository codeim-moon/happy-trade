// 이웃 지역에 가는 길. 3D 세계(world)가 트럭·기차·배를 몰고, 여기서는 길동무 두리와 나누는 이야기를 맡는다.
// 처음 가는 길: 조용히 떠난다 → 두리가 말을 건다 → 무엇을 구해 올지 묻는다 → 창밖을 본다 → 다 왔다.
// 다시 가는 길: 짧게 가면서 몇 개 구해 올지만 묻는다. 대답을 기다리는 동안 탈것은 천천히 간다(world.hold).
// 친구 촌장에게 초대받아 갈 때는 비행기를 탄다(engine.mjs의 SKY): 처음 타는 날은 길게, 그 뒤로는 구름을 뚫고 나오는 데부터 짧게.
import { GRADES, ISLANDS, gradeName, isBroken, makes, others, planServe, roomOf, wayTo } from '../engine.mjs';
import { josa } from '../ko.mjs';
import { h, art, goodsArt, wait } from './dom.mjs';
import { talk, closeDialog, isOpen } from './dialog.mjs';
import { cluesOf } from './voice.mjs';

const land = (id) => ISLANDS[id].name;
export const DURI = { type: 'duri', name: '두리', happy: true };

// 처음 탈 때 [두리의 말, 내 대답]
const HELLO = {
  road: [['산을 넘어 보는 건 처음이야! 두근두근해.', '나도 두근두근해!'], ['산길이 구불구불해. 재미있다!', '나도 재미있어!']],
  bridge: [['바다 위로 다리가 쭉 뻗어 있어! 트럭이 바다를 건너네.', '정말 신기하다!']],
  rail: [['기차가 바다 위를 달려! 정말 신기하다.', '나도 신기해!'], ['칙칙폭폭! 또 기차를 탔네.', '나도 신나!']],
  sea: [['바닷바람이 시원해! 이 뱃길은 처음이야.', '나도 처음이야!'], ['또 배를 탔네! 이번에는 어떤 곳일까?', '나도 궁금해!'], ['파도가 반짝반짝해. 기분 좋다!', '나도 기분 좋아!']],
  air: [['비행기는 처음 타 봐! 물 위에서 날아오른대.', '나도 처음이야. 두근두근해!']],
};
// 창밖에 보이는 것(처음 갈 때만). 3D 장면의 차례와 맞춘다: 마루에 오르기 전, 바위굴에 들어가기 전, 돌고래가 뛸 때
const LOOK = { road: '거의 다 올라왔어. 조금만 더!', bridge: '우아, 발아래가 온통 바다야!', rail: '저 앞에 바위굴이 보여!', sea: '앗, 돌고래다!', air: '구름 속으로 들어간다. 꼭 잡아!' };
// 구름을 뚫고 올라와 네 지역이 한눈에 보일 때. 처음 탄 날은 놀라고, 다시 탈 때는 짧게(갈 때마다 바뀐다)
const ABOVE = ['우아, 우리 네 지역이 다 보여!', '저기 우리 마을이다!', '구름 위는 언제 와도 멋져!', '네 지역이 손바닥만 해!'];
// 다시 갈 때 두리의 혼잣말. 갈 때마다 바뀐다
const AGAIN = {
  road: ['산길이 이제 익숙해!', '오늘은 산바람이 시원하네.', '이 산만 넘으면 금방이야!'],
  bridge: ['다리 위 바람이 시원해!', '저 아래 물고기가 보일까?', '다리만 건너면 금방이야!'],
  rail: ['칙칙폭폭, 또 기차다!', '창밖 바다가 반짝거려.', '기차는 타도 타도 재미있어!'],
  sea: ['오늘은 파도가 잔잔하네.', '바닷바람은 언제나 시원해!', '이제 뱃길도 훤히 알아!'],
  air: ['또 비행기다! 신난다.', '오늘은 구름이 폭신폭신해 보여.', '친구 마을까지 금방이야!'],
};

// 가는 길의 화면 틀: 가림막, 말, 팻말, 빨리 가기. 이웃에 가는 길과 새 땅에 오는 뱃길(voyage.mjs)이 함께 쓴다
export function createRideStage(world) {
  let now = null; // 지금 가는 길
  const veil = h('div.ride-veil', { 'aria-hidden': 'true' });
  const sign = h('div.ride-sign', { hidden: true, role: 'status' });
  const say = h('div.ride-say', { hidden: true, role: 'status' });
  const skip = h('button.ride-skip', { type: 'button', hidden: true, onclick: () => stop() }, '빨리 가기', h('i', { 'aria-hidden': 'true' }));
  const box = h('div.ride', null, veil, sign, say, skip);
  document.getElementById('stage').prepend(box);

  // 짧게 보여 줄 때 처음과 끝을 크림색 종이로 살짝 가린다
  const cover = (on) => {
    veil.classList.toggle('on', on);
    return wait(on ? 360 : 40);
  };

  // 눌러야 넘어가는 말. 읽는 빠르기는 아이가 정한다. mode가 'ask'면 탈것이 천천히 간다
  function speak(text, choices, mode = 'talk', body = null) {
    world.hold?.(mode);
    world.act?.('mate', 'talk', Math.min(3.2, 0.8 + text.length / 9));
    return talk({ who: DURI, text, body, choices, close: false, lock: 350 });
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
  // 다 왔다는 팻말. color는 그 지역의 색
  function arrived(name, color) {
    say.hidden = true;
    if (color) sign.style.setProperty('--isle', color);
    sign.replaceChildren(h('small', null, '다 왔어요!'), h('b', null, name));
    sign.hidden = false;
  }
  function begin() {
    const run = { over: false, free() {} };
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
  return { box, skip, cover, speak, murmur, arrived, begin, end, stop };
}

export function createRide(ctx) {
  const { world, me } = ctx;
  const id = me.island;
  const mine = () => ctx.game().islands[id];
  const product = (k) => ctx.game().islands[k].product;
  const isPerson = (k) => product(k).as === 'person';
  const been = {}; // 지역마다 몇 번 갔나
  const rode = { road: 0, bridge: 0, rail: 0, sea: 0, air: 0 }; // 길마다 처음 가는 곳에 몇 번 갔나(air: 비행기를 몇 번 탔나)

  const { box, skip, cover, speak, murmur, arrived, begin, end, stop } = createRideStage(world);
  const memo = h('div.ride-memo', { hidden: true });
  box.children[0].after(memo);

  function note(to, count) {
    const p = product(to);
    memo.style.setProperty('--isle', ISLANDS[to].color);
    memo.replaceChildren(h('small', null, isPerson(to) ? '모셔 올 사람' : '살 것'), goodsArt(p, ''), h('b', null, p.name), h('span', null, `${count}${isPerson(to) ? '명' : '개'}`));
    memo.hidden = false;
  }


  // 무엇을 구해 올까? 다른 지역 것을 고르면 어디에 있는지 알려 주고 다시 묻는다
  async function what(to, run) {
    const tried = [];
    for (;;) {
      const last = tried.at(-1);
      const text = last ? `${josa(product(last).name, '은')} ${land(last)}에 있어. 힌트를 하나 더 줄게!` : `촌장님, ${land(to)}에서 무엇을 구할 수 있을까? 힌트를 보고 맞혀 봐!`;
      const clues = h('ul.clues', { 'aria-label': '힌트' }, cluesOf(product(to)).slice(0, tried.length + 1).map((c) => h('li', null, art('ui-bubble', '', 'mini'), h('span', null, c))));
      const pick = await speak(text, others(id).map((k) => ({ label: product(k).name, art: goodsArt(product(k), ''), value: k, off: tried.includes(k), me: `${josa(product(k).name, '이')} 있을 것 같아!` })), 'ask', clues);
      if (!pick || run.over) return false;
      if (pick === to) break;
      tried.push(pick);
    }
    note(to, 1);
    const get = isPerson(to) ? `${josa(product(to).name, '을')} 모셔 오자!` : `${josa(product(to).name, '을')} 사 오자!`;
    return !!(await speak(`맞아! ${isPerson(id) ? `우리 ${josa(product(id).name, '이')} 도와주고 받은` : '우리 것을 판'} 동전으로 ${get}`, [{ label: '좋아!', value: true }])) && !run.over;
  }
  // 몇 개 구해 올까? 하루에 두 개 넘게 만드는 날부터, 오늘 그것이 필요할 때만 묻는다
  const wanted = (to) => planServe(ctx.game(), id).fetch[to];
  async function many(to) {
    const person = isPerson(to);
    const unit = person ? '명' : '개';
    const best = (n) => GRADES.findLast((x) => x && x.price * n <= mine().coins); // 그만큼 살 때 고를 수 있는 가장 좋은 것
    const count = await speak(`오늘 ${josa(product(to).name, '이')} 필요한 주민은 ${wanted(to)}명이고, 우리 동전은 ${mine().coins}개야. 몇 ${unit} ${person ? '모셔 올까?' : '사 올까?'}`, Array.from({ length: roomOf(ctx.game(), id, to) }, (_, i) => i + 1).map((n) => (
      { label: `${n}${unit}`, sub: best(n) ? `${gradeName(product(to), best(n).id)}까지 고를 수 있어` : '동전이 모자라', value: n, off: mine().coins < n, me: `${n}${unit} ${person ? '모셔 오자!' : '사 오자!'}` }
    )), 'ask');
    if (count) note(to, count);
    return count;
  }
  // 다시 갈 때 혼잣말: 지진이 났으면 그 지역 이야기를 먼저 한다
  function chat(to, way) {
    const g = ctx.game();
    if (g.quake && isBroken(g, g.quake.island)) return `${josa(land(g.quake.island), '은')} 괜찮을까? 걱정돼.`;
    if (g.quake?.fixed && g.quake.island === to && !ctx.local().reopened) {
      ctx.local().reopened = true;
      return '길이 다시 열려서 정말 다행이야!';
    }
    const lines = AGAIN[way.look];
    return lines[(way.id === 'air' ? rode.air : been[to]) % lines.length];
  }

  // 이웃 지역으로. 돌려주는 값은 쪽지에 적은 수(안 정했으면 null). way: 초대받아 갈 때는 SKY(비행기)
  async function out(to, way = wayTo(id, to)) {
    const air = way.id === 'air';
    const first = !been[to];
    const long = air ? !rode.air : first; // 길게 보여 줄까: 비행기는 처음 타는 날에만(가 본 지역이어도)
    been[to] = (been[to] ?? 0) + 1;
    const met = way.id === 'sea' && ctx.game().towns?.[id] ? 1 : 0; // 1차시 뱃길에서 이미 함께 배를 탔다
    const hello = HELLO[way.look][(rode[way.look] + met) % HELLO[way.look].length];
    if (air || first) rode[way.look] += 1;
    const run = begin();
    const choose = ctx.game().plain ? wanted(to) > 1 : makes(ctx.game(), to) > 1 && wanted(to) > 0; // 한 명 것만 구할 때는 묻지 않는다
    let count = null;
    const ask = long || choose ? new Promise((done) => (run.free = done)) : null;
    async function story() {
      await wait(world.flat ? 500 : long ? 4600 : 700); // 처음에는 아무 말 없이 떠나는 모습을 본다
      if (run.over) return;
      if (long && (!(await speak(hello[0], [{ label: hello[1], value: true }])) || run.over)) return;
      if (first) {
        if (!(await what(to, run))) return;
        count = 1;
      }
      if (choose) count = (await many(to)) ?? count;
    }
    const onCue = (cue) => {
      if (run.over) return;
      if (cue === 'go') {
        run.timer = setTimeout(() => (skip.hidden = run.over), long ? 3000 : 0);
        if (ask) {
          story().catch(console.error).finally(() => {
            world.hold?.(null);
            run.free();
          });
        } else {
          note(to, 1);
          murmur(chat(to, way));
        }
      }
      if (cue === 'sight' && long) murmur(LOOK[way.look]);
      if (cue === 'open' && air) murmur(ABOVE[(rode.air - 1) % ABOVE.length]);
      if (cue === 'near') {
        arrived(land(to), ISLANDS[to].color);
      }
    };
    try {
      await world.sail(id, to, { kind: long ? 'first' : 'again', ask, veil: cover, onCue, ...(air && { by: 'air' }) });
    } finally {
      run.free();
      if (isOpen() && !run.over) closeDialog();
      end(run);
    }
    return count;
  }

  // 우리 지역으로. got: 구해 온 수, hasty: 걸음이 바뀌어 바로 돌아가야 한다. way: 타고 온 길(비행기로 왔으면 비행기로 돌아간다)
  async function home(to, got, hasty, way = wayTo(id, to)) {
    memo.hidden = true;
    const run = begin();
    const air = way.id === 'air';
    const first = air ? rode.air === 1 : been[to] === 1;
    const line = !got ? '이번에는 그냥 돌아가네. 또 오자!' : isPerson(to) ? `${josa(product(to).name, '이')} 함께 가니까 든든해!` : `${josa(product(to).name, '을')} 실었어. 주민이 좋아하겠지?`;
    try {
      await world.returnHome({
        kind: hasty ? 'now' : first ? 'back' : 'backAgain', veil: cover, ...(air && { by: 'air' }),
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
