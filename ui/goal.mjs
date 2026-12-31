// 목표와 끝: 어디까지 왔고 무엇이 남았는지를 칸으로 보여 준다(오늘 → 일곱 날 → 차시 → 게임의 끝).
// 세는 것은 이미 있는 것뿐이다: 웃은 우리 주민, 날, 걸음. 새 점수나 상은 만들지 않는다(까닭은 docs/조사.md의 "12-30 목표와 끝").
import { ISLANDS, RULES, act, botAction, heartsOf, isBroken, placeOf } from '../engine.mjs';
import { LESSONS, SCRIPT } from '../lesson.mjs';
import { DAY, josa } from '../ko.mjs';
import { h, fill, face, calm } from './dom.mjs';
import { ticket } from './dialog.mjs';
import { sound } from './sound.mjs';

// ── 셈 ──────────────────────────────────────────────────────────────
// 오늘 알뜰하게(가장 싼 것으로) 사면 몇 명을 더 웃게 할 수 있나. 컴퓨터 이웃이 두는 법을 짓기만 빼고 끝까지 돌려 본다
let memo = ['', 0];
export function reach(g, id) {
  const land = g.islands[id];
  if (g.step !== 'turn' || !g.trade || isBroken(g, id)) return 0;
  const key = `${g.seed}:${id}:${g.turn}:${g.nextEvent}:${land.coins}:${land.happy}`;
  if (memo[0] === key) return memo[1];
  let s = { ...g, events: [], history: [] }; // 지난 기록은 셈에 쓰지 않으니 복사하지 않는다
  let n = 0;
  try {
    for (let i = 0; i < 80; i++) {
      const a = botAction(s, id, 'none');
      if (!a) break;
      s = act(s, a);
    }
    n = s.islands[id].happy - land.happy;
  } catch { /* 돌려 볼 수 없는 상태면 목표를 세우지 않는다 */ }
  memo = [key, n];
  return n;
}
// 오늘의 목표(n)와 지금까지(got). noted: 아침에 잰 목표. 낮에 비싼 것을 사거나 지어도 목표는 줄지 않는다
export function aimToday(g, id, noted = 0) {
  const got = g.islands[id].residents.filter((r) => r.happy === g.turn).length;
  return { got, n: Math.max(noted, got + reach(g, id)) };
}
// 목표에 못 닿은 까닭: 아직 도울 수 있다 / 짓는 데 썼다 / 동전이 모자랐다
export const whyShort = (g, id) => (reach(g, id) > 0 ? 'left' : g.islands[id].builtTurn === g.turn ? 'built' : 'coins');
export const SHORT = {
  left: ['아직 도울 수 있는 주민이 있어요.'],
  built: ['짓는 데 동전을 썼어요.', '내일은 더 많이 도울 수 있어요.'],
  coins: ['동전이 모자랐어요.', '내일은 값을 비교해 골라 봐요.'],
};
// 하루 보고서 아랫줄에 쓸 까닭 한 줄. 목표에 닿았거나 목표가 없던 날은 ''. 마지막 날에는 내일 이야기를 하지 않는다
export function shortWord(g, id, noted) {
  const { n, got } = aimToday(g, id, noted);
  return got >= n ? '' : SHORT[whyShort(g, id)].slice(0, g.turn < DAYS.length ? 2 : 1).join(' ');
}

// 차시의 길: 건너뛰는 걸음은 빼고 센다. 1차시는 마을 만들기가 첫 걸음이다(SCRIPT 밖에 있어서 하나를 더한다). at이 -1이면 마을 만들기
const PLAIN = { worlds: [{ game: { plain: true } }] }; // 방이 생기기 전(혼자 마을 만들기)에는 별 없는 판으로 센다
export function pathOf(session, at) {
  const lesson = SCRIPT[at]?.lesson ?? 1;
  const seen = session ? { ...session, worlds: session.worlds.filter((w) => w.game) } : PLAIN; // 학생 화면에는 다른 모둠의 판이 오지 않는다
  const steps = SCRIPT.map((_, i) => i).filter((i) => SCRIPT[i].lesson === lesson && (i === at || !SCRIPT[i].skip?.(seen)));
  const head = lesson === 1 ? 1 : 0;
  return { lesson, n: steps.length + head, at: steps.indexOf(at) + head, last: steps.at(-1) === at };
}
const DAYS = SCRIPT.filter((s) => s.kind === 'day'); // 일곱 날
const lastDay = (lesson) => DAYS.findLastIndex((s) => s.lesson === lesson) + 1;

// ── 글 ──────────────────────────────────────────────────────────────
// 차시를 여는 표에 적는 이번 시간 목표
export const aimText = (lesson) => [
  '주민의 바람을 듣고, 하나만 골라 지어요.',
  `일곱 날 동안 우리 주민 ${RULES.residents}명을 웃게 해요. 오늘은 ${DAY[lastDay(2)]}까지!`,
  `${DAY[lastDay(3)]}까지 가요. 멈춘 이웃도 함께 도와요.`,
  '마지막 날이에요. 남은 주민을 웃게 하고 보고서를 써요.',
][lesson - 1];

// 차시를 마칠 때: 기록에서 읽은 해낸 일 한 줄. learned면 배운 말도 한 줄
export function didText(g, id, lesson, learned = true) {
  const land = g.islands[id];
  const q = g.quake;
  const ours = q?.island === id;
  const smiles = land.happy ? `우리 주민 ${land.happy}명이 웃었어요.` : '아직 웃은 주민은 없어요.';
  const did = [
    g.plain ? '마을을 지었어요.' : '우리 특산물에 별을 붙였어요.', // 1차시에는 둘러보기와 주민 만나기가 없다(2차시 첫머리로 갔다)
    `${DAY[lastDay(2)]}까지 ${smiles}`,
    !q ? smiles
      : q.fixed ? `${ours ? '이웃이 도와줘서 우리 마을이' : `함께 도와서 ${josa(ISLANDS[q.island].name, '이')}`} 다시 움직여요.`
        : `${ours ? '우리 마을은' : josa(ISLANDS[q.island].name, '은')} 아직 멈춰 있어요. 도움이 더 필요해요.`,
  ][lesson - 1];
  const words = LESSONS[lesson - 1].words;
  if (!learned && words.length) return `${did} 안 푼 문제가 있어요. 다음에 꼭 풀어 봐요.`;
  return words.length ? `${did} ${josa(words.join(', '), '이라')}는 말도 배웠어요.` : did;
}

// 일곱 날의 끝: 여덟 명을 다 채웠는지, 못 채웠으면 무엇 때문인지
export function endText(g, id) {
  const land = g.islands[id];
  const all = land.residents.length;
  const left = land.residents.filter((r) => !r.happy);
  if (!left.length) return { all: true, title: `${all}명 모두 웃었어요!`, text: `일곱 날 동안 받은 하트는 ${heartsOf(land)}개예요. 촌장님, 정말 애썼어요!` };
  const q = g.quake && !g.quake.fixed && left.some((r) => r.needs.includes(g.quake.island)) ? g.quake.island : null;
  return {
    all: false, title: `${all}명 가운데 ${all - left.length}명이 웃었어요`,
    text: q ? `${josa(ISLANDS[q].name, '이')} 멈춰서 구할 수 없는 것이 있었어요.` : `동전이 모자랐어요. 값을 비교해 사고 ${josa(placeOf(land.product).name, '을')} 일찍 지으면 더 도울 수 있어요.`,
  };
}

// ── 화면 조각 ────────────────────────────────────────────────────────
// 점 줄: 지난 것은 채우고 지금 것은 켠다
const dots = (n, at, label) => h('span.dots.way', { role: 'img', 'aria-label': label }, Array.from({ length: n }, (_, i) => h('i', { class: i < at ? 'did' : i === at ? 'on' : '' })));
export const dayDots = (turn) => dots(DAYS.length, turn - 1, `일곱 날 가운데 ${DAY[turn]}`);
export const pathDots = (p) => dots(p.n, p.at, `${p.n}걸음 가운데 ${p.at + 1}번째`);

// 우리 마을 주민 여덟 칸. 웃은 주민만 켜진다. hearts면 그 주민이 준 하트도 보인다
export const folk = (land, hearts = false) => h('span.eight', { role: 'img', 'aria-label': `우리 주민 ${land.residents.length}명 가운데 ${land.happy}명이 웃었어요` },
  land.residents.map((r) => h('i', { class: r.happy ? 'on' : '' }, face(r.type, !!r.happy), hearts && r.happy ? h('small', null, '♥'.repeat(r.joy ?? 1)) : null)));
const ours = (land) => h('p.ourfolk', null, folk(land), h('b', null, h('span', null, '웃은 우리 주민 '), `${land.happy}/${land.residents.length}명`));

// "쾅": 크게 나타나 제자리에 찍힌다. 움직임 줄이기를 켠 기기에서는 소리만 나고 그대로 찍혀 있다
export function thump(el, { tune = '', step = 0, delay = 0 } = {}) {
  if (tune) setTimeout(sound, delay, tune, step);
  if (!calm()) el.animate([{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, delay, easing: 'ease-in', fill: 'backwards' });
  return el;
}
export const seal = (text) => h('strong.seal', null, text);

// 꼬리표의 목표 띠: 칸이 하나씩 차고, 다 차면 도장이 찍힌다. what이 있으면 주민 목표, 없으면 할 일 점. fresh: 방금 다 채웠다
export function strip(el, { label, what, n, got }, fresh) {
  const done = got >= n;
  el.classList.toggle('done', done);
  const row = dots(n, got, `${n} 가운데 ${got}`);
  // 주민 목표는 "주민 N명"과 점만(띠가 좁다), 다 채우면 점 자리에 도장. 할 일은 점과 숫자
  fill(el, h('b', null, label), ...(!what ? [row, h('em', null, `${got}/${n}`)] : [h('span', null, what), done ? (fresh ? thump(seal('달성!'), { tune: 'rise' }) : seal('달성!')) : row]));
}

// 하루 결과 보고서 맨 위: 며칠째인지, 오늘 목표를 이뤘는지, 우리 주민 여덟 칸. 못 이룬 까닭은 아랫줄(shortWord)에 적는다
export function dayTop(g, id, noted) {
  const { n, got } = aimToday(g, id, noted);
  const done = got >= n;
  const land = g.islands[id];
  return h('header', { class: (done && n) || land.happy >= land.residents.length ? 'done' : '' }, dayDots(g.turn),
    n ? h('p.aimline', null, h('b', null, '오늘 목표'), done ? `주민 ${n}명` : `주민 ${n}명 가운데 ${got}명`, done ? thump(seal('달성!'), { tune: 'rise', delay: 350 }) : null) : null,
    ours(land));
}

// 차시를 여는 표에 붙는 줄: 이번 시간 목표와 갈 걸음
export const aimNote = (session, at) => {
  const p = pathOf(session, at);
  return h('p.aimnote', null, h('b', null, '이번 시간 목표'), h('span', null, aimText(p.lesson)), pathDots(p), h('em', null, `${p.n}걸음`));
};

// 처음에 읽은 배움 문제로 돌아간다. 먼저 스스로 떠올리고, 누르면 견주어 볼 말이 나온다
const askBack = ({ question, found }) => h('div.askback', null, h('p', null, question),
  h('button.chip', { type: 'button', onclick: (e) => e.currentTarget.replaceWith(h('b', { role: 'status' }, found)) }, '답을 떠올린 뒤 눌러 봐요'));

// 차시의 끝: 무엇을 해냈나 → 우리 주민 칸 → 다음 시간. 단추를 누르면 닫힌다
export function lessonEnd(g, id, lesson, { picture, learned, button = '좋아요!' } = {}) {
  const next = LESSONS[lesson];
  return ticket({
    picture, small: `${lesson}차시`, title: learned ? `${lesson}차시를 마쳤어요!` : '오늘은 여기까지 했어요', text: didText(g, id, lesson, learned), button,
    body: h('div.goalend', null, thump(seal('끝!'), { tune: 'great', delay: 300 }), g.turn ? ours(g.islands[id]) : null, // 아직 하루도 안 지났으면 채울 칸을 보이지 않는다
      learned && LESSONS[lesson - 1].found ? askBack(LESSONS[lesson - 1]) : null,
      next ? h('p.nextup', null, h('b', null, '다음 시간'), `${next.n}차시 · ${next.title}`) : null),
  });
}

// 게임의 끝: 잔치 앞에서 여덟 칸이 차례로 켜진다
export function finale(g, id, button = '잔치로 가요') {
  const land = g.islands[id];
  const end = endText(g, id);
  const row = folk(land, true);
  [...row.children].filter((kid) => kid.classList.contains('on')).forEach((kid, i) => thump(kid, { tune: 'up', step: i, delay: 400 + i * 170 })); // 한 명씩 한 음씩 올라간다
  return ticket({
    picture: 'ui-heart', small: '일곱 날 끝!', title: end.title, text: end.text, button,
    body: h('div.goalend.fin', null, end.all ? thump(seal('모두 웃음!'), { tune: 'great', delay: 500 + land.happy * 170 }) : null, row),
  });
}
