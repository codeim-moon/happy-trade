// 길동무 두리가 이야기로 다음 할 일을 이끈다. 할 일이 바뀔 때마다 한 번 말을 걸고, 아이가 답하면 그곳까지 함께 걸어간다.
// 무엇이 다음인지는 quests.mjs가 정한다. 여기는 말과 걸어가기만 맡는다.
import { ISLANDS, WAYS, guestsOf, placeOf, voiceOf, wayTo } from '../engine.mjs';
import { purseFor } from './quests.mjs';
import { josa } from '../ko.mjs';
import { face, goodsArt, toast, wait } from './dom.mjs';
import { talk, isOpen } from './dialog.mjs';
import { cluesOf, needOf, turnOf } from './voice.mjs';
import { DURI } from './ride.mjs';

const land = (id) => ISLANDS[id].name;
const go = (label = '가 보자!') => [{ label, value: true, tone: 'main' }];

export function createGuide(ctx) {
  const id = ctx.me.island;
  let told = null; // 마지막으로 이야기한 할 일
  let timer = 0;
  let leading = false;
  const product = (k) => ctx.game().islands[k].product;
  const keyOf = (q) => `${ctx.step().id}:${ctx.game().turn}:${q.id}:${q.target}:${q.r?.id ?? ''}:${q.to ?? ''}`;
  const free = () => !isOpen() && !ctx.away() && !ctx.opening() && !['busy', 'hands', 'riding'].some((c) => document.body.classList.contains(c));

  // 할 일마다 하는 말. 돌려주는 값: { text, choices, body, wrong } 또는 바로 걸어가며 하는 짧은 말(문자열)
  const lines = {
    work: () => (ctx.step().kind === 'tour'
      ? { text: `저기 ${josa(placeOf(product(id)).name, '이')} 보여! 우리 마을 자랑거리가 나오는 곳이야. 직접 해 볼까?`, choices: go('해 보자!') }
      : { text: `오늘의 ${josa(product(id).name, '이')} 기다리고 있어. ${josa(placeOf(product(id)).name, '으로')} 가 보자!`, choices: go() }),
    board: () => ({ text: '게시판에 무언가 적혀 있네. 주민들이 무엇을 바라는지 읽어 볼까?', choices: go('읽어 보자!') }),
    dock: () => ({ text: '바다 건너에도 마을이 있대. 선착장에서 바라볼까?', choices: go() }),
    meet: (q) => {
      const r = q.r ?? ctx.game().islands[id].residents.find((x) => `resident:${x.id}` === q.target);
      return { text: `촌장님! ${josa(r.name, '이')} ${voiceOf(r.type) === 'kid' ? '손을 흔들어. 부탁이 있나 봐.' : '손을 흔드셔. 부탁이 있으신가 봐.'} 가서 들어 보자!`, choices: go() };
    },
    sell: (q) => {
      const way = q.from ? wayTo(id, q.from) : WAYS.sea;
      return { text: q.from ? `촌장님! ${land(q.from)}에서 손님이 왔대! ${way.place}에서 기다리고 있어.` : '촌장님! 다른 마을에서 손님이 왔대!', choices: go('어서 가 보자!') };
    },
    trade: (q) => {
      if (!q.to) return { text: '우리 주민은 모두 행복해졌어! 이웃 마을에 인사하러 가 볼까?', choices: [{ label: '나중에', value: false }, ...go()] };
      const way = wayTo(id, q.to);
      const p = product(q.to);
      // 동전이 없고 그곳 손님이 와 있으면 타러 가도 손님부터 만난다. '출발하자'고 해 놓고 손님이 나오면 헷갈린다
      const { coins } = ctx.game().islands[id];
      if (q.r && coins < purseFor(ctx.game()) && guestsOf(ctx.game(), id).includes(q.to)) return { text: `${q.r.name}에게 필요한 것을 구하러 가자! 그런데 동전이 ${coins ? `${coins}개뿐이네` : '없네'}. 마침 ${land(q.to)}에서 손님이 왔대. 손님부터 만나 볼까?`, choices: go('손님부터 만나자!') };
      return ctx.explore().knows(q.to)
        ? { text: `${josa(q.r.name, '은')} ${josa(p.name, '이')} 필요하대. ${land(q.to)}에 있었지? ${josa(way.ride, '을')} 타고 다녀오자!`, choices: go('출발하자!') }
        : { text: `${q.r ? `${q.r.name}에게 필요한 것이 우리 마을에는 없네.` : '우리 마을에 없는 것이 필요하네.'} ${josa(land(q.to), '은')} ${cluesOf(p)[0]} ${josa(way.ride, '을')} 타고 가 보자!`, choices: go('출발하자!') };
    },
    deliver: (q) => {
      if (!q.r) return { text: `${josa(product(id).name, '을')} 주민에게 전하러 가자!`, choices: go() };
      const all = ctx.game().islands[id].residents;
      const at = all.indexOf(q.r);
      const three = [all[(at + 1) % all.length], all[(at + 3) % all.length]];
      three.splice(at % 3, 0, q.r);
      const from = q.r.needs.filter((k) => k !== id).map(product);
      const got = from.map((p) => p.name).join(', ');
      return {
        text: `와, ${from.some((p) => p.as === 'person') ? `${josa(got, '이')} 다 왔어` : `${josa(got, '을')} 다 모았어`}! 누가 필요하다고 했지?`, answer: q.r.id,
        wrong: `음, 다시 떠올려 봐. “${needOf(product(q.r.needs.find((k) => k !== id)), turnOf(q.r))}”라고 말한 사람이 누구였지?`,
        choices: three.map((r) => ({ label: r.name, art: face(r.type, false, r.name), value: r.id })), right: `맞아! 그럼 ${q.r.name}에게 가 보자!`,
      };
    },
    quake: (q) => {
      const way = wayTo(id, q.to);
      return { text: q.r ? `${josa(q.r.name, '은')} ${josa(product(q.to).name, '이')} 필요하대. ${land(q.to)}에 있었지? ${josa(way.ride, '을')} 타고 다녀오자!` : `오늘은 ${land(q.to)}에 인사하러 가 볼까? ${josa(way.ride, '을')} 타고 가자!`, choices: go('출발하자!') };
    },
    wait: (q) => (q.r ? { text: `${josa(q.r.name, '이')} 기다리고 있을 텐데… 가서 무슨 일이 있었는지 말씀드리자.`, choices: go() } : { text: '오늘은 빈칸을 다 채울 수 없는 주민이 있어. 가서 말씀드리자.', choices: go() }),
    build: () => ({ text: `동전이 ${ctx.game().islands[id].coins}개나 모였어! 빈터에 무엇을 지을지 보러 갈까?`, choices: [{ label: '나중에', value: false }, ...go()] }),
    survey: (q) => (q.count ? '다음은 저쪽을 살펴보자!' : { text: '어디가 부서졌는지 알아야 도와 달라고 할 수 있어. 하나씩 살펴보자!', choices: go() }),
    letter: () => ({ text: '이제 무엇이 필요한지 알았어. 게시판에서 이웃 마을에 편지를 쓰자!', choices: go('편지를 쓰자!') }),
    lack: () => ({ text: '아직 길이 안 열렸어. 무엇이 모자란지 게시판에서 보자!', choices: go() }),
  };

  async function lead(target) {
    leading = true;
    document.body.classList.add('led');
    await Promise.race([ctx.world.walkTo(target), wait(9000)]);
    leading = false;
    document.body.classList.remove('led');
    ctx.touch();
  }
  async function say(q, key) {
    if (!free()) return void (timer = setTimeout(() => tick(ctx.quests()), 400));
    const step = ctx.step().id;
    if (!q) { // 오늘 할 일을 다 했다
      told = key;
      const day = ctx.step().kind === 'day';
      if (!ctx.solo) { // 반에서는 선생님을 기다리는 동안 하루를 돌아보고 친구 마을을 부른다
        if (!day) return;
        if (await talk({ who: DURI, text: '촌장님, 오늘 할 수 있는 부탁은 다 들어드렸어! 오늘 하루를 돌아볼까?', choices: [{ label: '더 둘러볼래', value: false }, ...go('돌아보자!')] })) await ctx.finishDay();
        if (ctx.step().id !== step || ctx.away() || !ctx.invite().friends().length) return;
        if (await talk({ who: DURI, text: '다른 모둠을 기다리는 동안 친구 마을 촌장님을 초대해 볼까?', choices: [{ label: '나중에', value: false }, ...go('초대하자!')] })) await ctx.invite().write();
        return;
      }
      const end = await talk({ who: DURI, text: day ? '촌장님, 오늘 할 수 있는 부탁은 다 들어드렸어! 이제 하루를 마칠까?' : '다 해 봤어! 이제 다음으로 가 볼까?', choices: [{ label: '더 둘러볼래', value: false }, { label: day ? '하루 마치기' : '다음으로 가자!', value: true, tone: 'main', me: day ? '하루를 마치자!' : null }] });
      if (end && ctx.step().id === step) ctx.finishDay();
      return;
    }
    const say = (lines[q.id] ?? (() => null))(q);
    told = key;
    if (!say) return ctx.touch();
    if (typeof say === 'string') {
      toast(say, { icon: 'face-duri-happy' });
      return lead(q.target);
    }
    const no = [];
    for (;;) {
      const pick = await talk({ who: DURI, text: no.length ? say.wrong : say.text, choices: say.choices.map((c) => ({ ...c, off: no.includes(c.value), mood: say.answer && c.value !== say.answer ? 'calm' : undefined })), wide: !!say.answer });
      if (ctx.step().id !== step) return;
      if (!pick) {
        if (q.id === 'build' && pick === false) ctx.local().saved = true;
        return ctx.touch();
      }
      if (!say.answer || pick === say.answer) break;
      no.push(pick);
    }
    if (say.right) toast(say.right, { icon: 'ui-heart' });
    return lead(q.target);
  }
  // 할 일이 바뀌면 잠깐 뒤에 말을 건다. { list, aim, done }은 꼬리표와 같은 것을 본다
  function tick({ aim, done }) {
    clearTimeout(timer);
    if (leading || (!aim && !done)) return;
    const key = aim ? keyOf(aim) : `${ctx.step().id}:done`;
    if (key !== told) timer = setTimeout(() => say(aim, key).catch(console.error), 500);
  }
  return { tick, told: (q) => !leading && told === keyOf(q) };
}
