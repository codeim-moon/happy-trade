// 선생님 조종석과 큰 화면이 함께 쓰는 도구. 한 반의 상태를 읽어 무엇을 보여 줄지 고른다.
import { IDS, ISLANDS, LAND_LINK, RULES, TRAITS, isBroken, others, placeOf, quests, starsUsed, wantOf } from './engine.mjs';
import { LESSONS, REAL, SCRIPT, STEP, firstOf, groupOf, stepOf } from './lesson.mjs';
import { BUILDINGS } from './village.mjs';
import { josa } from './ko.mjs';
import { meetCount } from './ui/quests.mjs';

// ── 화면에 글 넣기 ───────────────────────────────────────────────────
// 아이들 글은 늘 esc()를 거친다.
export const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
export const art = (name, cls = '', alt = '') => `<img src="./art/${name}.webp" class="${cls}" alt="${esc(alt)}" draggable="false">`;
export const iconOf = (p) => `${p.as === 'person' ? 'person' : 'goods'}-${p.icon}`;
// 지도 그림. 이어진 땅 둘은 한 땅을 위아래로 자른 그림이라, 잘린 쪽을 흐리게 한다(teacher.css의 .cut-top, .cut-bottom)
export const landPic = (id) => `<img src="./ui/map/${LAND_LINK.includes(id) ? 'mainland' : 'island'}-${id}.webp" class="${{ A: 'cut-top', C: 'cut-bottom' }[id] ?? ''}" alt="" draggable="false">`;
const kept = new WeakMap();
// 바뀐 곳만 고쳐 그린다. 그래야 다른 섬의 움직임이 다시 시작되지 않고 누르던 단추가 사라지지 않는다.
export function patch(el, html) {
  if (!el || kept.get(el) === html) return false;
  kept.set(el, html);
  const next = el.cloneNode(false);
  next.innerHTML = html;
  match(el, next);
  return true;
}
function match(now, next) {
  const [a, b] = [[...now.childNodes], [...next.childNodes]];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) return now.append(n);
    if (o.nodeName !== n.nodeName || o.dataset?.key !== n.dataset?.key) return o.replaceWith(n);
    if (n.nodeType !== 1) {
      if (o.data !== n.data) o.data = n.data;
      return;
    }
    for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
    for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
    if (o.nodeName === 'OPTION') o.selected = n.selected;
    match(o, n);
  });
  a.slice(b.length).forEach((o) => o.remove());
}
// 넘어가는 숫자판. 바뀐 칸만 넘어간다.
export function flap(el, text) {
  const chars = [...String(text)];
  while (el.children.length > chars.length) el.lastChild.remove();
  chars.forEach((c, i) => {
    let cell = el.children[i];
    if (!cell) el.append((cell = document.createElement('i')));
    const cls = /\d/.test(c) ? 'fl' : 'fl gap';
    if (cell.className !== cls) cell.className = cls;
    if (cell.textContent === c) return;
    const turn = cell.textContent !== '' && el.dataset.turn !== 'no' && !calm();
    cell.textContent = c;
    if (turn) cell.animate([{ transform: 'rotateX(-88deg)' }, { transform: 'rotateX(12deg)', offset: 0.7 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  });
  if (el.getAttribute('aria-label') !== String(text)) el.setAttribute('aria-label', text);
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 이름 ────────────────────────────────────────────────────────────
export const land = (id) => ISLANDS[id].name;
export const color = (id) => ISLANDS[id].color;
export const groupNo = (session, w, id) => groupOf(session, w, id); // 학생 화면의 모둠 번호와 같다
// 마을을 짓는 동안에는 지역이 아직 없어서 모둠 번호로 부른다
export const teamName = (session, w, id) => (session.building || session.worlds.length > 1 ? `${groupNo(session, w, id)}모둠` : land(id));
// 첫 부탁을 듣는 걸음에서 만날 주민과, 만나면 알게 되는 것(성질을 쓰지 않는 판에서는 필요한 물건이나 사람)
export const meetFront = (g, id) => g.islands[id].residents.slice(0, meetCount(g));
export function meetTag(g, id, r) {
  if (!g.plain) return { art: TRAIT[r.fav].art, name: TRAIT[r.fav].name };
  const p = g.islands[wantOf(r, id)].product;
  return { art: iconOf(p), name: p.name };
}
export const TRAIT = Object.fromEntries(TRAITS.map((t) => [t.id, { ...t, art: { look: 'ui-ribbon', skill: 'ui-hammer', cozy: 'ui-cushion', fun: 'ui-balloon' }[t.id] }]));
export const HELP = {
  money: { name: '돈 모으기', art: 'ui-coin' },
  people: { name: '사람 보내기', art: 'ui-hammer' },
  watch: { name: '지켜보기', art: 'ui-map' },
};
export const WHY = { one: '필요한 것은 여러 가지인데 한 가지만 만들어서', few: '아직 하루밖에 안 지나서', met: '주민을 덜 만나서' };
export const CHANGE = { keep: '그대로 두었어요', change: '별을 바꿨어요' };
export const wishName = (g, k) => (k === 'stars' && g.plain ? '마을에 지은 시설' : WISH[k]);
const WISH = { stars: '별 붙이기', build: '짓는 차례', help: '돕는 방법', none: '그대로가 좋아요' };
export const NEED = { people: '고칠 사람', money: '천막과 밥을 살 동전', cheer: '응원하는 말' };
export const reason = (a = {}) => [a.why, a.more].filter(Boolean).join('. ').replace(/([.!?])\. /g, '$1 ');

export const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const leftOf = (timer, now) => Math.max(0, timer.paused ? timer.left : timer.endsAt - now);

// ── 섬 하나가 이 걸음에서 어디까지 했나 ───────────────────────────────────
// { done, bot, say(한마디), dots:[{art, on, label}], pick:{art, text}, text }
export function progressOf(session, w, id) {
  const step = stepOf(session);
  const world = session.worlds[w];
  const g = world.game;
  const isle = g.islands[id];
  const a = world.answers[step.id]?.[id] ?? {};
  const bot = world.seats[id] !== 'team';
  const out = { bot, done: bot || !!a.done, say: '', dots: [], pick: null, text: '' };
  const count = (n, all) => `${n} / ${all}`;
  switch (step.kind) {
    case 'village': { // 마을을 짓는 중: 무엇을 지었고 어느 지역이 됐나
      const b = world.build;
      const made = b.done[id];
      const at = made ?? b.draft[id];
      out.done = bot || !!made;
      if (at) out.pick = { art: `town-${at.built[0]}`, text: `${BUILDINGS[at.built[0]].name}${made ? `, ${land(b.home[id])}` : ''}` };
      out.text = made?.why ?? '';
      out.say = out.done ? '' : at ? '까닭을 말하고 있어요' : '바람을 듣고 있어요';
      break;
    }
    case 'tour':
      out.done = true;
      out.say = bot ? '아직 아무도 없어요' : '들어왔어요';
      break;
    case 'stars': {
      const used = starsUsed(isle.stars);
      out.dots = TRAITS.map((t) => ({ art: TRAIT[t.id].art, on: true, label: `★${isle.stars[t.id]}` }));
      out.say = used < RULES.starCoins ? `동전 ${RULES.starCoins - used}개 남음` : out.done ? '다 정했어요' : '동전을 다 썼어요';
      if (a.gaveUp) out.text = `더 붙이고 싶던 별: ${TRAIT[a.gaveUp]?.name ?? ''}`;
      break;
    }
    case 'meet': {
      const front = meetFront(g, id);
      const met = front.filter((r) => r.met).length;
      out.done ||= met === front.length;
      out.dots = front.map((r) => ({ art: `face-${r.type}-${r.met ? 'happy' : 'calm'}`, on: r.met, label: r.met ? meetTag(g, id, r).name : '' }));
      out.say = `주민 ${count(met, front.length)}명`;
      break;
    }
    case 'revise':
      out.done ||= !!reason(a);
      out.dots = TRAITS.map((t) => ({ art: TRAIT[t.id].art, on: true, label: `★${isle.stars[t.id]}` }));
      out.pick = a.change ? { text: CHANGE[a.change] } : null;
      out.text = reason(a);
      out.say = out.done ? '' : '이야기하고 있어요';
      break;
    case 'words': {
      out.pick = a.name ? { text: `“${a.name}”` } : null;
      out.say = step.naming ? (a.name ? '이름을 지었어요' : '이름을 짓고 있어요') : out.done ? '' : '낱말 문제를 풀고 있어요';
      break;
    }
    case 'guess':
      out.done ||= typeof a.n === 'number';
      out.pick = typeof a.n === 'number' ? { art: 'ui-heart', text: `${a.n}명` } : null;
      out.say = out.pick ? '맞혀 봤어요' : '생각하고 있어요';
      break;
    case 'why':
      out.pick = a.pick ? { text: WHY[a.pick] ?? '' } : null;
      out.say = out.pick ? '' : '고르고 있어요';
      break;
    case 'day': {
      const list = quests(g, id);
      const served = isle.residents.filter((r) => r.happy === g.turn).length;
      if (isBroken(g, id)) {
        out.dots = ['dock', 'workshop', 'road'].map((spot, i) => ({ art: 'ui-quake', on: g.quake.found.includes(spot), label: ['선착장', placeOf(isle.product).name, '길'][i] }));
        out.done ||= g.quake.found.length >= 3;
        out.say = `부서진 곳 ${count(g.quake.found.length, 3)}`;
        const letter = a.letter ?? '';
        const need = [a.need ?? []].flat().map((k) => NEED[k]).filter(Boolean).join(', ');
        out.text = [need && `필요한 것: ${need}`, letter].filter(Boolean).join('. ');
        break;
      }
      if (g.trade) out.dots = others(id).map((k) => ({ art: iconOf(g.islands[k].product), on: isle.bought[k] > 0, label: isBroken(g, k) ? '멈춤' : '' }));
      out.done ||= list.filter((q) => !q.optional).every((q) => q.done);
      out.say = `오늘 행복해진 주민 ${served}명`;
      if (g.build) out.pick = isle.noBuild ? { art: 'ui-hammer', text: '건축가가 도우러 갔어요' } : isle.builtTurn === g.turn ? { art: 'ui-factory', text: '오늘 지었어요' } : { art: 'ui-coin', text: `동전 ${isle.coins}개` };
      break;
    }
    case 'result':
      out.done = bot || !!a.done || !!a.letter;
      out.text = a.letter ?? '';
      out.say = a.letter ? '편지를 썼어요' : `모두 ${isle.happy}명이 행복해졌어요`;
      break;
    case 'sort': {
      const n = ['c1', 'c2', 'c3', 'c4'].filter((c) => a[c]).length;
      out.say = `카드 ${count(n, 4)}장`;
      break;
    }
    case 'domino':
      out.done ||= !!a.order;
      out.say = out.done ? '차례를 맞혔어요' : '차례를 맞추고 있어요';
      break;
    case 'council': {
      const q = g.quake;
      if (q.fixed) out.say = `${josa(land(q.island), '이')} 다시 움직여요`;
      else if (q.island === id) {
        out.done ||= !!a.letter;
        out.say = '구조 본부';
        out.text = a.letter ?? '';
      } else {
        const now = q.picks[id];
        out.pick = now ? { art: HELP[now].art, text: `${HELP[now].name}${a.first && a.final && a.first !== a.final ? ' (바꿨어요)' : ''}` } : null;
        out.text = reason(a);
        out.say = !now ? '생각하고 있어요' : out.done ? '' : '까닭을 듣고 있어요';
      }
      break;
    }
    case 'whatif':
      out.pick = a.change ? { text: wishName(g, a.change) ?? '' } : null;
      out.text = a.why ?? '';
      out.say = out.done ? '' : '막대를 열어 보고 있어요';
      break;
    case 'real': {
      const n = REAL.filter((r) => a[r.id] === r.like).length;
      out.say = `이야기 ${count(n, REAL.length)}개를 이었어요`;
      break;
    }
    case 'report':
      out.done ||= !!(a.q1 && a.q2);
      out.text = [a.q1, a.q2].filter(Boolean).join(' / ');
      out.say = out.done ? '' : '쓰고 있어요';
      break;
    default:
      out.done = true;
      out.say = `모두 ${isle.happy}명이 행복해졌어요`;
  }
  return out;
}

// 다음으로 가기 전에 기다려 줄 섬
const WAITS = ['village', 'stars', 'meet', 'revise', 'guess', 'why', 'day', 'sort', 'domino', 'council', 'real', 'report', 'words', 'whatif'];
export function stillWorking(session) {
  const kind = stepOf(session).kind;
  if (stepOf(session).id === 'result6') { // 구조 본부가 고마운 편지를 쓰는 동안만 기다린다
    return session.worlds.flatMap((world, w) => {
      const q = world.game.quake;
      return q?.fixed && !progressOf(session, w, q.island).done ? [{ w, id: q.island }] : [];
    });
  }
  if (!WAITS.includes(kind)) return [];
  return session.worlds.flatMap((_, w) => IDS.filter((id) => !progressOf(session, w, id).done).map((id) => ({ w, id })));
}

// 다음에 올 걸음(건너뛰는 걸음은 뺀다)
export function nextStep(session) {
  if (session.building) return SCRIPT[firstOf(1)];
  let at = session.at + 1;
  while (SCRIPT[at]?.skip?.(session)) at += 1;
  return SCRIPT[at] ?? null;
}

// ── 한 모둠이 쓴 글 모두(인쇄와 보고서) ────────────────────────────────────
export function writings(world, id) {
  const at = (step) => world.answers[step]?.[id] ?? {};
  const rows = [];
  let n = 0; // 묻는 차례. 빈 답도 센다
  const add = (step, label, text) => {
    n += 1;
    if (text !== '' && text != null) rows.push({ n, lesson: STEP[step].lesson, label, text: String(text) });
  };
  const say = (head, body) => [head, body].filter(Boolean).join('. ');
  const town = world.game.towns?.[id];
  add('words1', '마을에 지은 것', town && BUILDINGS[town.built[0]].name); // 1차시에 한 일이다(둘러보기는 2차시로 갔다)
  add('words1', '왜 다 짓지 못했을까', town?.why);
  add('words1', '우리 특산물 이름', at('words1').name);
  add('stars1', '더 붙이고 싶던 별', TRAIT[at('stars1').gaveUp]?.name);
  add('stars2', '별을 이렇게 정한 까닭', say(at('stars2').change && CHANGE[at('stars2').change], reason(at('stars2'))));
  add('guess1', '혼자서 몇 명일까', at('guess1').n != null ? `${at('guess1').n}명` : '');
  const first = (step) => world.first?.[step]?.[id] ?? {}; // 맞고 틀림이 있는 물음에서 처음에 고른 답
  add('why1', '왜 한 명도 없었을까', say(first('why1').pick && first('why1').pick !== at('why1').pick ? `처음에는 ‘${WHY[first('why1').pick]}’` : '', WHY[at('why1').pick]));
  add('guess5', '지진 뒤 몇 명일까', at('guess5').n != null ? `${at('guess5').n}명` : '');
  add('council', '이웃 지역에 부탁한 말', at('council').letter || at('day5').letter);
  for (const [step, label] of [['council', '도움을 정한 까닭'], ['council2', '다시 정한 까닭']]) {
    const a = at(step);
    const last = a.final ?? a.first;
    add(step, label, last ? say(a.first && a.first !== last ? `${HELP[a.first]?.name}에서 ${HELP[last]?.name}로 바꿨어요` : HELP[last]?.name, reason(a)) : world.game.quake?.island === id && a.done ? '구조 본부를 맡았어요' : '');
  }
  add('result6', '고마운 편지', at('result6').letter);
  add('words3', '우리 사이의 이름', at('words3').name);
  add('whatif', '하나만 바꿀 수 있다면', say(wishName(world.game, at('whatif').change), at('whatif').why));
  add('report', '지진이 났을 때 우리는', at('report').q1);
  add('report', '우리가 사는 지역이라면', at('report').q2);
  return rows;
}
export { LESSONS };
