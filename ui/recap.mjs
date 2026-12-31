// 2·3·4차시 첫머리의 '지난 시간 되짚기'(12/31 선생님: "다음 차시에서 저번차시 복습도 일어나면 좋겠다").
// 차시 배표보다 먼저 길동무 두리가 ① 내 기록을 꺼내 보이고 ② 왜 그랬는지 묻고 ③ 겪은 일에 배운 말을 잇고 ④ 오늘 배움 문제로 넘긴다.
// 걸음이 아니라 화면에서만 뜬다(규칙과 점수는 그대로). 기록이 없는 판(그 차시부터 시작한 판)에서는 같은 물음을 '어느 마을' 이야기로 묻는다.
import { ISLANDS, others } from '../engine.mjs';
import { SCRIPT } from '../lesson.mjs';
import { BUILDINGS, VILLAGE } from '../village.mjs';
import { josa } from '../ko.mjs';
import { h, art } from './dom.mjs';
import { talk } from './dialog.mjs';
import { sound } from './sound.mjs';
import { DURI } from './ride.mjs';

const pic = (p) => `${p.as === 'person' ? 'person' : 'goods'}-${p.icon}`;
const HI = '촌장님, 다시 만났네!';
const TALE = '촌장님, 안녕! 지난 시간 이야기를 들려줄게.';
const THEN = '그래서 어떻게 됐어?';

// 지난 차시를 이 모둠이 정말 했는가: 1차시는 지은 마을, 2·3차시는 그 차시 걸음에 남긴 답. 건너뛰어 시작한 판은 기록이 있어도 아이가 겪은 일이 아니다
export const playedOf = ({ game, answers }, id, lesson) => (lesson === 1 ? !!game.towns?.[id]?.wish : SCRIPT.some((s) => s.lesson === lesson && answers?.[s.id]?.[id]));

// 고를 답은 [값, 단추 글, 틀렸을 때 두리가 되묻는 말]. 되묻는 말이 없는 것이 맞는 답이다
// 1차시: 동전으로 무엇을 지었고 왜 다 못 지었나
function village(g, id, own) {
  const v = own && g.towns?.[id]?.wish && BUILDINGS[g.towns[id].built?.[0]] ? g.towns[id] : null;
  const name = (k) => BUILDINGS[k].name;
  const miss = v && (BUILDINGS[v.miss] && !v.built.includes(v.miss) && v.wish[v.miss] > 0 ? v.miss
    : Object.keys(v.wish).filter((k) => !v.built.includes(k) && v.wish[k] > 0).sort((a, b) => v.wish[b] - v.wish[a])[0]);
  const made = !v ? '' : new Set(v.built).size > 1 ? `시설 ${v.built.length}채` : v.built.length > 1 ? `${name(v.built[0])} ${v.built.length}채` : name(v.built[0]);
  const free = v ? VILLAGE.lots - v.built.length : VILLAGE.lots - 1;
  return {
    open: v
      ? { text: `${HI} 지난 시간에 동전 ${VILLAGE.budget}개로 ${josa(made, '을')} 지었지?`, label: '응, 내가 지었어!', pics: [[`town-${v.built[0]}`, name(v.built[0])], ...(miss ? [[`town-${miss}`, `못 지은 ${name(miss)}`]] : [])] }
      : { text: `${TALE} 어느 마을 주민들이 바라는 시설은 네 가지였어.`, label: THEN },
    why: {
      text: !v ? '그런데 촌장님은 그 가운데 하나만 지었대. 왜 바라는 것을 다 못 지었을까?' : miss ? `그런데 ${josa(name(miss), '은')} 못 지었어. 왜 바라는 것을 다 못 지었을까?` : '그런데 바라는 것을 모두 짓지는 못했어. 왜 그랬을까?',
      picks: [
        ['none', '주민들이 더 바라는 것이 없어서요', `음~ 그랬다면 아쉽지 않았을 거야. 그런데 ${!v ? '주민들은 네 가지나 바랐대' : miss ? `${josa(name(miss), '을')} 바라는 주민이 ${v.wish[miss]}명 있었잖아` : '주민들이 바라는 시설은 여러 가지였잖아'}!`],
        ['coin', '바라는 것은 많은데 동전이 모자라서요'],
        ['lot', '시설을 지을 빈터가 없어서요', free > 0 ? `음~ 그랬다면 빈터가 하나도 없었을 거야. 그런데 빈터는 ${free}칸이나 남아 있었${v ? '잖아' : '대'}!` : '음~ 빈터가 더 있어도 못 지었을 거야. 정말 모자랐던 것을 떠올려 봐!'],
      ],
    },
    word: {
      text: `맞아, 그게 ‘희소성’이야! 그럼 ‘합리적 선택’은 ${v ? '우리가 한 어떤 일일까?' : '어떤 일을 부르는 이름일까?'}`,
      picks: [
        ['rare', '바라는 것은 많은데 동전이 모자랐던 일', '음~ 그건 방금 말한 ‘희소성’이야. 합리적 선택은 모자랄 때 어떻게 골랐는지야!'],
        ['cheap', '값이 가장 싼 것을 골라 지은 일', '음~ 싸다고 합리적인 것은 아니야. 바라는 주민이 몇 명인지도 비교해야 해!'],
        ['wise', '바람을 비교해서 가장 필요한 하나를 골라 지은 일'],
      ],
    },
    next: { text: '잘 떠올렸어! 그런데 오늘은 우리 마을 혼자서 다 만들 수 없는 일이 생긴대. 같이 알아보자!', label: '좋아, 가 보자!' },
  };
}

// 2차시: 첫째 날 0명이던 주민이 왜 웃게 됐나
function trade(g, id, own) {
  const row = (t) => g.history.find((r) => r.turn === t)?.islands[id];
  const last = row(3) ?? row(2);
  const ours = own && row(1)?.happy === 0 && !!last;
  const p = g.islands[id].product;
  const person = p.as === 'person';
  const from = ours ? others(id).filter((k) => [2, 3].some((t) => row(t)?.bought[k] > 0)) : [];
  const got = last?.total > 0 && from.length > 0;
  return {
    open: ours
      ? { text: `${HI} 첫째 날에는 우리 마을에 ${p.name}만 있어서 웃는 주민이 한 명도 없었지?`, label: '응, 한 명도 없었어!', pics: [[pic(p), p.name], ...(got ? [[pic(g.islands[from[0]].product), `${ISLANDS[from[0]].name}에서 온 ${g.islands[from[0]].product.name}`]] : [])] }
      : { text: `${TALE} 어느 마을은 자기 마을 것만 있어서 웃는 주민이 한 명도 없었어.`, label: THEN },
    why: {
      text: !ours ? '그런데 이웃 지역에 다녀온 뒤로 웃는 주민이 생겼대. 왜 그랬을까?'
        : got ? `그런데 ${ISLANDS[from[0]].name}${from.length > 1 ? ' 같은 이웃 지역' : ''}에 다녀온 뒤로 주민 ${last.total}명이 웃었어. 왜 웃는 주민이 생겼을까?`
          : '그런데 이웃 지역과 오간 마을에서는 웃는 주민이 생겼어. 왜 그랬을까?',
      picks: [
        ['trade', `${ours ? '우리에게' : '자기 마을에'} 없는 것을 이웃 지역과 주고받아서요`],
        ['more', !ours ? '자기 마을 것을 더 많이 만들어서요' : person ? `우리 ${josa(p.name, '이')} 더 열심히 도와서요` : `우리 ${josa(p.name, '을')} 더 많이 만들어서요`,
          !ours ? '음~ 그랬다면 처음부터 웃었을 거야. 자기 마을 것은 그때도 넉넉했대!' : `음~ 그랬다면 첫째 날에도 웃었을 거야. ${josa(p.name, '은')} 그때도 ${person ? '열심히 도왔잖아' : '넉넉했잖아'}!`],
        ['wait', '하루를 더 기다려서요', '음~ 그랬다면 가만히 있어도 웃었을 거야. 기다리기만 하면 모자란 것은 그대로잖아!'],
      ],
    },
    word: {
      text: `맞아! 그럼 ‘교류’는 ${ours ? '우리가 한 어떤 일일까?' : '어떤 일을 부르는 이름일까?'}`,
      picks: [
        ['make', !ours ? '자기 마을 것을 만든 일' : person ? `우리 ${josa(p.name, '이')} 주민을 도와준 일` : `우리 마을에서 ${josa(p.name, '을')} 만든 일`, '음~ 그건 ‘생산’이야. 교류는 지역끼리 주고받는 거야!'],
        ['swap', '이웃 지역과 물건이나 사람을 주고받은 일'],
        ['use', '주민이 필요한 것을 받아서 쓴 일', '음~ 그건 ‘소비’야. 교류는 지역끼리 주고받는 거야!'],
      ],
    },
    next: { text: '잘 떠올렸어! 그런데 오늘은 이웃 지역 하나가 멈춘대. 우리 주민은 괜찮을까?', label: '어서 가 보자!' },
  };
}

// 3차시: 어느 지역 길이 끊겼고 왜 멀쩡한 지역 주민도 기다렸나
function quake(g, id, own) {
  const at = own ? g.quake?.island : null;
  const mine = at === id; // 우리 마을이 멈췄으면 기다린 쪽은 이웃이다
  const ours = !!ISLANDS[at] && (mine || g.islands[id].residents.some((r) => r.needs.includes(at)));
  const thing = ours ? g.islands[at].product : null;
  const who = ours && !mine ? '우리 마을' : '이웃 지역';
  const where = !ours ? '그 지역' : mine ? '우리 마을' : ISLANDS[at].name;
  const end = ours ? '잖아' : '대';
  return {
    open: ours
      ? { text: `${HI} 지난 시간에 ${where}에 지진이 나서 길이 끊겼지?`, label: '응, 깜짝 놀랐어!', pics: [['ui-quake', where], [pic(thing), `${where}의 ${thing.name}`]] }
      : { text: `${TALE} 한 지역에 지진이 나서 길이 끊겼어.`, label: THEN },
    why: {
      text: `그런데 멀쩡한 ${who} 주민도 기다려야 했${ours ? '어' : '대'}. 왜 그랬을까?`,
      picks: [
        ['road', `${who} 길도 ${mine || !ours ? '모두' : '함께'} 끊겨서요`, `음~ 그랬다면 ${mine || !ours ? '이웃끼리도 못 오갔을' : '다른 이웃에게도 못 갔을'} 거야. 끊긴 길은 ${where} 길뿐이었${end}!`],
        ['need', `${who} 주민에게 필요한 ${ours ? josa(thing.name, '이') : '것이'} ${where}에 있어서요`],
        ['full', `${who} 주민이 더 바라는 것이 없어서요`, `음~ 그랬다면 기다릴 일도 없었을 거야. ${ours ? josa(thing.name, '을') : '그 지역 것을'} 기다리는 주민이 있었${end}!`],
      ],
    },
    word: {
      text: `맞아! 그럼 ‘상호의존’은 ${ours ? '우리가 겪은 어떤 일일까?' : '어떤 일을 부르는 이름일까?'}`,
      picks: [
        ['both', '한 지역이 멈추자 이웃 주민도 함께 기다린 일'],
        ['alone', '필요한 것을 혼자 힘으로 다 만든 일', '음~ 그랬다면 이웃이 멈춰도 괜찮았을 거야. 서로 기대어 사는 것이 상호의존이야!'],
        ['one', '한쪽만 도움을 받은 일', '음~ 한쪽만 받는 것이 아니야. 서로 도움을 주고받으며 기대어 사는 거야!'],
      ],
    },
    next: { text: '잘 떠올렸어! 그런데 오늘은 마지막 날이야. 우리가 사는 지역은 누구와 주고받는지도 알아보자!', label: '좋아, 끝까지 해 보자!' },
  };
}

// lesson: 지금 들어서는 차시(2~4). 그 앞 차시를 되짚는다. own: 그 차시를 이 모둠이 했는가
export const recapOf = (g, id, lesson, own = true) => [village, trade, quake][lesson - 2](g, id, own);

// still(): 아직 그 걸음에 있는가. 맞는 답이 나올 때까지 묻고, 틀린 답은 흐려진다(ui/worry.mjs와 같은 꼴)
export async function recap(ctx, lesson, still) {
  const id = ctx.me.island;
  const c = recapOf(ctx.game(), id, lesson, playedOf({ game: ctx.game(), answers: ctx.all() }, id, lesson - 1));
  const say = async ({ text, label, pics }) => (await talk({
    who: DURI, text, close: false, lock: 350, choices: [{ label, value: true, tone: 'main' }],
    body: pics ? h('div.propline', null, pics.map(([name, cap]) => h('figure', null, art(name), h('figcaption', null, cap)))) : null,
  })) && still();
  const ask = async ({ text, picks }) => {
    const no = [];
    for (;;) {
      const v = await talk({ who: DURI, text: no.length ? picks.find((x) => x[0] === no.at(-1))[2] : text, choices: picks.map(([value, label, back]) => ({ value, label, off: no.includes(value), mood: back ? 'calm' : 'happy' })), close: false, lock: 350 });
      if (!still() || v == null) return false;
      if (!picks.find((x) => x[0] === v)[2]) { sound('great'); return true; }
      no.push(v);
    }
  };
  return await say(c.open) && await ask(c.why) && await ask(c.word) && await say(c.next);
}
