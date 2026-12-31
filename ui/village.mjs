// 1차시 첫 걸음 '마을 만들기'의 화면. 이름 없는 새 땅(world.mjs의 land: 'N')을 걸어 다니며
// 바람 듣기 → 한 채 짓기 → 아쉬운 것 → 까닭 말하기 → 닮은 지역 차례로 한다. 규칙과 값은 모두 village.mjs에 있다.
// 짓는 카드에는 견줄 것 두 가지(값, 기뻐할 주민 수)가 함께 보인다.
import { BUILDINGS, REGIONS, VILLAGE, act, canBuild, count, createVillage, diagnose, gain, glad, goal, idsOf, left, met, priceOf, unbuilt, waiting, wishOf, worth } from '../village.mjs';
import { ISLANDS, landReason, picksOf, productOf } from '../engine.mjs';
import { VILLAGE_STEP } from '../lesson.mjs';
import { josa } from '../ko.mjs';
import { h, art, calm, countUp, face, fill, fly, goodsArt, rectOf, toast } from './dom.mjs';
import { closeDialog, isOpen, onToggle, sheet, talk, ticket } from './dialog.mjs';
import { createPad } from './pad.mjs';
import { sound } from './sound.mjs';
import { call } from './voice.mjs';
import { react } from './me.mjs';
import { askWhy } from './why.mjs';
import { EVENTS, afterword } from './events.mjs';
import { hammerUp } from './build-try.mjs';

// 새 땅에 온 여덟 명. 차례와 생김새는 world/isle.mjs의 TYPES와 같다
const FOLK = [['은행 할머니', 'granny'], ['또랑이', 'boy'], ['바람 아저씨', 'uncle'], ['나리', 'girl'], ['보름 이모', 'auntie'], ['참나무 형', 'bro'], ['달빛 할아버지', 'grandpa'], ['노을 누나', 'sis']];
// 건물마다 그것을 바라는 주민의 말 세 가지. 건물 이름은 말하지 않는다(아이가 듣고 무엇을 바라는지 알아맞힌다)
const WISH = {
  lunch: ['점심때마다 배에서 꼬르륵 소리가 나요.', '일하다 보면 밥 지을 틈이 없어요.', '따뜻한 밥을 든든하게 먹고 싶어요.', '아침을 못 먹어서 힘이 하나도 없어요.', '혼자 먹을 밥을 짓기가 너무 힘들어요.'],
  ranch: ['밤마다 추워서 자꾸 잠이 깨요.', '포근하게 덮고 잘 것이 없어요.', '밤새 덜덜 떨어서 푹 자고 싶어요.', '겨울이 오면 어떻게 자야 할지 걱정이에요.', '얇은 이불로는 코가 시려요.'],
  clinic: ['어젯밤에 배가 아팠는데 갈 곳이 없었어요.', '다치면 바로 치료받고 싶어요.', '아플 때 돌봐 줄 사람이 없어서 걱정이에요.', '무릎이 까졌는데 약을 발라 줄 사람이 없어요.', '감기에 걸리면 누구에게 가야 할까요?'],
  orchard: ['새콤달콤한 것이 먹고 싶어요.', '나무에서 갓 딴 것을 먹어 보고 싶어요.', '과일을 먹어 본 지 너무 오래됐어요.', '간식으로 달콤한 것을 먹고 싶어요.', '새콤한 것을 먹으면 기운이 날 것 같아요.'],
  garden: ['마을이 온통 흙빛이라 심심해요.', '창가에 고운 꽃을 두고 싶어요.', '좋은 향기가 나는 마을이면 좋겠어요.', '길가에 알록달록한 것이 피면 좋겠어요.', '나비가 날아오는 마을이면 좋겠어요.'],
  weave: ['옷이 다 해져서 구멍이 났어요.', '잔칫날에 입을 옷이 하나도 없어요.', '키가 커서 소매가 짧아졌어요.', '더운 날에 입을 시원한 옷이 없어요.', '무늬가 예쁜 옷을 입어 보고 싶어요.'],
  starlab: ['밤하늘의 별 이름이 궁금해요.', '달은 왜 모양이 바뀌는지 알고 싶어요.', '우주 이야기를 들려줄 사람이 있으면 좋겠어요.', '반짝이는 별자리를 찾아보고 싶어요.', '밤마다 하늘을 보면 궁금한 것이 많아요.'],
  pool: ['물놀이를 하고 싶은데 깊은 물이 무서워요.', '물에서 놀 때 지켜봐 줄 사람이 없어요.', '여름에 마음 놓고 첨벙첨벙 놀고 싶어요.', '물장구를 치고 싶은데 혼자는 겁이 나요.', '첨벙 뛰어들어도 안전하면 좋겠어요.'],
  bike: ['걸어서 가면 너무 오래 걸려요.', '바람을 가르며 씽씽 달려 보고 싶어요.', '두 바퀴로 어디든 빨리 가고 싶어요.', '학교까지 걸어가면 다리가 아파요.', '언덕길을 쌩 내려가 보고 싶어요.'],
  camp: ['잠깐 앉아 쉴 곳도 없어요.', '바깥에서 하룻밤 푹 쉬고 싶어요.', '바람 쐬며 편하게 앉아 있고 싶어요.', '별을 보며 앉아 있을 자리가 없어요.', '들판에서 잠깐 쉬었다 가고 싶어요.'],
  hall: ['노래도 악기 소리도 안 들려서 심심해요.', '피아노 소리를 들어 보고 싶어요.', '다 함께 노래하면 참 좋겠어요.', '북소리에 맞춰 손뼉을 치고 싶어요.', '밤에 조용한 연주를 듣고 싶어요.'],
  plaza: ['다 같이 모여서 춤추고 놀고 싶어요.', '북 치고 웃고 떠드는 날이 있으면 좋겠어요.', '이웃들과 신나게 어울릴 일이 없어요.', '등불을 켜고 밤새 놀아 보고 싶어요.', '모두 모여 맛있는 것을 나누고 싶어요.'],
  library: ['읽을거리가 하나도 없어서 심심해요.', '자기 전에 이야기를 읽고 싶어요.', '그림이 가득한 이야기를 보고 싶어요.', '비 오는 날에 읽을 것이 없어요.', '모험 이야기를 더 읽고 싶어요.'],
  dogpark: ['우리 멍멍이가 뛰어놀 곳이 없어요.', '강아지랑 공놀이를 하고 싶어요.', '멍멍이가 하루 종일 집에만 있어서 속상해해요.', '멍멍이가 자꾸 산책을 가자고 졸라요.', '강아지 친구들이 모일 곳이 있으면 좋겠어요.'],
  wood: ['비만 오면 천장에서 물이 뚝뚝 떨어져요.', '바람이 불면 문이 덜컹거려요.', '의자 다리가 부러졌는데 고칠 사람이 없어요.', '지붕에 구멍이 나서 별이 다 보여요.', '울타리가 흔들흔들해서 위험해요.'],
  bus: ['할머니 댁이 너무 멀어서 못 가요.', '무거운 짐을 들고 먼 길을 걸어요.', '비 오는 날에도 편하게 다니고 싶어요.', '장을 보러 가려면 한참을 걸어야 해요.', '다리가 아파서 멀리 못 나가요.'],
};
// 미션 카드의 안내 세 줄(그림, 문장들). 문장마다 줄을 바꾼다. 숫자는 규칙 표에서 읽는다
const GUIDE = [
  ['ui-bubble', '주민의 바람을 먼저 들어요.'],
  ['ui-coin', `동전 ${VILLAGE.budget}개로는 하나만 지을 수 있어요.`, '무엇을 지으면 가장 많이 기뻐할까요?'],
  VILLAGE.serves ? ['ui-heart', `한 채는 주민 ${VILLAGE.serves}명까지 도와요.`, ...(VILLAGE.again ? ['같은 것을 또 지어도 돼요.'] : [])] : null,
].filter(Boolean);
// 취임식에서 주민들 앞에 하는 약속. 정해진 답은 없고, 왼쪽 위 이름표와 마지막 장에 남는다
const VOWS = [['listen', '이야기를 잘 듣는 촌장', 'ui-bubble'], ['fair', '골고루 챙기는 촌장', 'ui-heart'], ['save', '동전을 아껴 쓰는 촌장', 'ui-coin']];
const vowOf = (id) => VOWS.find(([k]) => k === id)?.[1];
// 바라던 것이 생긴 주민의 고맙다는 말
const THANKS = {
  lunch: '이제 점심때마다 든든해요!', ranch: '이제 밤에 포근하게 잘 수 있어요!', clinic: '이제 아파도 걱정 없어요!', orchard: '이제 싱싱한 과일을 먹을 수 있어요!',
  garden: '이제 마을이 알록달록해졌어요!', weave: '이제 멋진 옷을 입을 수 있어요!', starlab: '이제 별 이야기를 실컷 들을 수 있어요!', pool: '이제 마음 놓고 물놀이를 할 수 있어요!',
  bike: '이제 어디든 씽씽 갈 수 있어요!', camp: '이제 편하게 쉴 수 있어요!', hall: '이제 마을에 음악이 흘러요!', plaza: '이제 다 함께 신나게 놀 수 있어요!',
  library: '이제 재미있는 책을 읽을 수 있어요!', dogpark: '이제 우리 멍멍이가 마음껏 뛰어요!', wood: '이제 비가 와도 걱정 없어요!', bus: '이제 먼 곳도 편하게 다녀올 수 있어요!',
};
const nameOf = (id) => BUILDINGS[id].name;
// 건물에서 나는 특산물(건물 하나에 하나)
const productAt = (id) => productOf(picksOf(BUILDINGS[id].set)[BUILDINGS[id].home]);
const list = (ids, names) => ids.map((id) => names[id].name).join(', ');

// 지으면 그 때문에 못 짓게 되는 것
const lostBy = (v, id) => idsOf(v).filter((k) => k !== id && canBuild(v, k) && !canBuild(act(v, { type: 'build', id }), k));

// 반에서: 먼저 다 지은 모둠이 기다리면서 네 모둠의 마을을 함께 보는 판. rows: [{ no, mine, made(지은 마을), home(맡은 지역) }]
export function townBoard() {
  document.getElementById('toasts').replaceChildren(); // 앞에서 뜬 알림이 판을 가리지 않게
  const list = h('div.fourtowns');
  const el = h('div.sheet', { role: 'dialog', 'aria-label': '우리 반 이웃 마을' }, h('div.sheet-paper', null, h('header', null, h('h2', null, '우리 반 이웃 마을')), list, h('p.think', { role: 'status' }, '모두 지으면 네 마을이 이웃이 돼요. 선생님을 기다려요.')));
  document.getElementById('stage').append(el);
  return { el, draw: (rows) => fill(list, rows.map((r) => h('figure', { class: `${r.made ? 'raised' : ''} ${r.mine ? 'mine' : ''}`, style: r.home ? { '--isle': ISLANDS[r.home].color } : null },
    art(r.made ? `town-${r.made.built[0]}` : 'ui-hammer', ''), h('figcaption', null, h('b', null, `${r.no}모둠`), h('span', null, r.made ? REGIONS[r.home].name : '짓고 있어요')))) ) };
}

// saved: 새로고침하기 전까지 한 것. save(상태)는 바뀔 때마다 부른다. 끝나면 { home, village }를 준다
// team: 반에서만. { mine(), draft(마을), settle(마을) } 뒤의 둘은 서버가 받은 { home, village }를 주고, 끊겼으면 null
export function runVillage({ world, seed, saved, save, leave, team = null }) {
  const made = !saved && team?.mine().village; // 다시 들어왔는데 우리 모둠은 벌써 다 지었다
  if (made) saved = { v: { ...createVillage({ seed }), built: made.built, miss: made.miss }, phase: 'like', heard: FOLK.map((_, i) => i), lots: [...made.lots], trail: [], vow: made.vow, why: made.why };
  if (saved?.lots?.length !== VILLAGE.lots || !saved.trail) saved = null;
  if (saved && saved.v.set == null) saved = null; // 건물이 다섯 가지이던 때에 하던 것은 처음부터
  let v = saved?.v ?? createVillage({ seed });
  const KEYS = idsOf(v); // 이 마을에서 고를 수 있는 네 채. 바라는 것도 같은 이름으로 적는다
  let phase = saved?.phase ?? 'listen'; // listen → build → miss → why → like
  let vow = saved?.vow ?? null; // 취임식에서 한 약속
  let hammered = !!saved?.v?.built?.length; // 첫 건물을 두드려 세웠나
  let why = saved?.why ?? null; // '왜 다 짓지 못했나요?'에 아이가 한 답
  const heard = new Set(saved?.heard ?? []);
  const tale = saved?.tale ?? {}; // 겪은 일에서 뒤가 되받는 것(귤을 받은 사람, 나눈 방법)
  const did = new Set(saved?.did ?? (made ? EVENTS.map((e) => e.id) : [])); // 바람을 듣는 사이에 겪은 일(ui/events.mjs)
  const due = () => (phase === 'listen' ? EVENTS.find((e) => heard.size >= e.after && !did.has(e.id)) : null); // 지금 부르는 주민이 있나
  const lots = saved?.lots ?? Array(VILLAGE.lots).fill(null); // 빈 땅마다 지은 시설. 어느 칸에 지을지는 아이가 고른다
  const trail = saved?.trail ?? []; // 지은 차례대로 칸 번호(같은 시설이 두 채일 수 있어 되돌릴 때 쓴다)
  let sign = saved?.sign ?? null; // { at, what } 못 지은 것의 팻말
  let busy = false;
  let over;
  const done = new Promise((resolve) => { over = resolve; });
  const step = () => VILLAGE_STEP;
  const happy = (i) => glad(v)[i];
  const more = () => KEYS.some((id) => canBuild(v, id));
  const emptyLot = () => lots.findIndex((x) => !x);
  const town = () => ({ built: v.built, miss: v.miss, lots, why, vow, wish: wishOf(v) });
  const keep = () => {
    save({ v, phase, heard: [...heard], did: [...did], tale, lots, trail, sign, vow, why });
    if (team && v.built.length && phase !== 'like') team.draft(town()); // 다 못 짓고 시간이 끝나도 하던 마을로 이어지게
  };

  // ── 미션 ── 이 마을에서 잘 견주면 닿는 주민 수. 처음에 카드로 알리고, 왼쪽 위 띠를 누르면 다시 본다
  const target = goal(v);
  const brief = () => ticket({
    picture: 'ui-teacher', small: '미션', title: `촌장님, 주민 ${target}명을 기쁘게 해 주세요`, text: `동전 ${VILLAGE.budget}개로 새 땅에 마을을 지어요.`,
    body: h('ul.rules', { 'aria-label': '안내' }, GUIDE.map(([icon, ...lines]) => h('li', null, art(icon, '', 'mini'), h('span', null, lines.flatMap((line, i) => (i ? [h('br'), line] : [line])))))),
    button: heard.size ? '알겠어요' : '미션 시작!',
  });
  // ── 촌장 취임식 ── 새 땅에 내리면 주민이 광장에 모여 촌장을 맞는다. 약속을 하나 하고, 부탁을 들으러 나선다
  async function ceremony() {
    const granny = { type: 'granny', name: FOLK[0][0], happy: true };
    const next = (who, text, label, body) => talk({ who, text, body, choices: [{ label, value: true, tone: 'main' }], close: false, lock: 350 });
    busy = true;
    world.setTarget(null); // 식을 하는 동안에는 길잡이 화살표와 말풍선을 치운다
    world.setBubbles({});
    document.body.classList.add('crowd');
    try {
      await world.play('gather', { island: 'N' });
      await next(granny, '촌장님~ 어서 오세요! 먼 길 오시느라 고생하셨지요? 우리가 얼마나 기다렸는지 몰라요.', '안녕하세요!');
      await next(granny, '오늘은 촌장님 취임식 날이에요. 취임식은 새로 일을 맡은 사람이 모두 앞에서 약속하는 날이랍니다.', '약속할게요!');
      vow = await talk({ who: granny, text: '촌장님은 어떤 촌장이 되고 싶으세요? 하나만 약속해 주세요!', choices: VOWS.map(([value, label, pic]) => ({ value, label, art: pic, me: `${josa(label, '이')} 될게요!` })), close: false, lock: 350 });
      keep();
      const win = h('div.ride-sign.win', { role: 'status' }, h('small', null, '촌장 취임식'), h('b', null, `${vowOf(vow)}!`));
      document.getElementById('stage').append(win);
      sound('great');
      setTimeout(() => win.remove(), 3000);
      await world.play('glad', { residents: FOLK.map((_, i) => `N${i + 1}`) });
      await next({ type: 'boy', name: FOLK[1][0], happy: true }, '와~ 축하해요, 촌장님! 그런데요… 우리 마을에는 아직 아무것도 없어요. 저희 부탁 좀 들어주세요!', '무슨 부탁이니?');
      await next(granny, '주민들은 저마다 원하는 것이 있어요. 원하는 것이 생기면 행복해져서 하트를 준답니다. 주민들의 행복을 많이 모아 보세요!', '하트를 많이 모을게요!',
        h('div.heartway', null, face('boy', false), h('i.arrow', { 'aria-hidden': 'true' }), art(`wish-${v.wishes[1]}`, ''), h('i.arrow', { 'aria-hidden': 'true' }), face('boy', true), h('i.arrow', { 'aria-hidden': 'true' }), art('ui-heart', '하트')));
      await next(granny, '저희는 배에서 짐을 내리고 있을게요. 무슨 일이 생기면 촌장님을 부를게요!', '네, 불러 주세요!');
      await world.play('gather', { island: 'N', home: true });
      world.view('player', { island: 'N' });
    } finally {
      document.body.classList.remove('crowd');
      busy = false;
      paint();
    }
  }
  const hearts = h('span.hearts', { 'aria-hidden': 'true' }, Array.from({ length: target }, () => art('ui-heart', '', 'mini')));
  const questN = h('em');
  const quest = h('button.quest', { type: 'button', title: '미션 다시 보기', onclick: () => !busy && !isOpen() && brief() }, h('b', null, '미션'), h('span', null, `주민 ${target}명을 기쁘게`), hearts, questN);

  // ── 가장자리에 뜨는 것 ──
  const tag = h('aside', { id: 'tag', 'aria-live': 'polite' });
  const counts = Object.fromEntries(KEYS.map((k) => [k, h('b', null, '0')]));
  const fed = Object.fromEntries(KEYS.map((k) => [k, h('small.fed', { hidden: true })])); // 바라던 것이 생긴 주민 수
  const wishes = h('div.wishes', { 'aria-label': '주민이 바라는 것' }, KEYS.map((k) => h('div', { 'data-wish': k }, art(`wish-${k}`, ''), h('span', null, BUILDINGS[k].wish), h('em', null, counts[k], '명'), fed[k])));
  const purseN = h('b', null, String(left(v)));
  const purse = h('div', { id: 'purse', title: '남은 동전' }, art('ui-coin', '', 'coin'), purseN);
  const undo = h('button.sub.undo', { type: 'button', onclick: takeBack }, '되돌리기');
  const go = h('button', { id: 'go', type: 'button', onclick: goAim });
  const finish = h('button', { id: 'finish', type: 'button', onclick: builtAll }, '다 지었어요');
  document.getElementById('hud').replaceChildren(tag, h('div', { id: 'top' }, wishes), h('div', { id: 'dockbar' }, purse, undo), go, finish);
  createPad({ world, boats: () => false });

  function aim() {
    if (due()) return { target: `resident:N${due().host + 1}`, label: due().go };
    if (phase === 'listen') return { target: `resident:N${FOLK.findIndex((_, i) => !heard.has(i)) + 1}`, label: '만나러 가기' };
    if (phase === 'build') return worth(v).length ? { target: `lot:N:${emptyLot()}`, label: '빈 땅으로 가기' } : null; // 기다리는 주민을 도울 수 있을 때만 이끈다
    if (phase === 'why') return { target: `resident:N${asker() + 1}`, label: '까닭 말해 주기' };
    if (phase === 'miss') return emptyLot() < 0 ? { target: 'board:N', label: '알림판으로 가기' } : { target: `lot:N:${emptyLot()}`, label: '팻말 세우러 가기' };
    return { target: 'board:N', label: '알림판으로 가기' };
  }
  // 못 지은 것을 바라던 주민. 아무도 안 바랐으면 아직 기다리는 다른 주민
  function asker() {
    const smile = glad(v);
    const at = v.wishes.findIndex((w, i) => w === v.miss && !smile[i]);
    return at >= 0 ? at : Math.max(0, smile.indexOf(false));
  }
  function goAim() {
    const a = aim();
    if (a && !busy) world.walkTo(a.target);
  }
  function lay(ghost = null) {
    return world.setLots({ built: lots, ghost, sign });
  }
  let coins = left(v);
  function spend() {
    if (left(v) !== coins) countUp(purseN, left(v), 500, coins);
    coins = left(v);
  }
  function paint() {
    const at = ['listen', 'build', 'miss', 'why', 'like'].indexOf(phase);
    const rows = [['주민의 바람 듣기', heard.size, VILLAGE.residents], ['시설 하나 짓기'], ['가장 아쉬운 것 고르기'], ['왜 다 못 지었는지 말해 주기'], ['닮은 지역 알아보기']];
    fill(tag, h('header', null, h('small', null, vowOf(vow) ?? '이름 없는 새 땅'), h('b', null, VILLAGE_STEP.title)), quest,
      h('ul', null, h('li.now', null, h('i', { 'aria-hidden': 'true' }), h('span', null, due()?.todo ?? rows[at][0]), rows[at][2] && !due() ? h('em', null, `${rows[at][1]}/${rows[at][2]}`) : null)), // 지금 할 일 하나만. 몇 걸음 남았는지는 점으로
      h('p.steps', { 'aria-label': `${rows.length}걸음 가운데 ${at + 1}번째` }, rows.map((_, i) => h('i', { class: i < at ? 'did' : i === at ? 'on' : '' }))));
    const smile = glad(v);
    const now = met(v);
    quest.classList.toggle('done', now >= target);
    [...hearts.children].forEach((el, i) => el.classList.toggle('on', i < now));
    questN.textContent = now >= target ? '미션 성공!' : `${now}/${target}명`;
    for (const k of KEYS) {
      const n = v.wishes.filter((w, i) => w === k && heard.has(i)).length;
      const got = v.wishes.filter((w, i) => w === k && smile[i]).length;
      counts[k].textContent = String(n);
      const box = counts[k].closest('[data-wish]');
      box.classList.toggle('on', n > 0);
      box.classList.toggle('met', n > 0 && got === n); // 바라던 주민이 모두 기뻐할 때만 하트
      fed[k].hidden = !got;
      fed[k].textContent = `${got}명 기뻐요`;
    }
    spend();
    const a = aim();
    go.hidden = !a;
    if (a) go.replaceChildren(h('span', null, a.label), h('i', { 'aria-hidden': 'true' }));
    undo.hidden = phase !== 'build' || !v.built.length;
    if (v.built.length) undo.textContent = `${nameOf(v.built.at(-1))} 되돌리기`;
    finish.hidden = phase !== 'build' || !v.built.length;
    finish.classList.toggle('main', !a);
    world.setState({ islands: { N: { residents: FOLK.map((_, i) => ({ met: heard.has(i), happy: happy(i) })) } } });
    world.setBubbles(Object.fromEntries(FOLK.map((_, i) => [`N${i + 1}`, happy(i) ? 'heart' : heard.has(i) && !(phase === 'why' && i === asker()) && due()?.host !== i ? v.wishes[i] : 'talk'])));
    world.setTarget(a?.target ?? null);
  }
  function to(next) {
    phase = next;
    keep();
    paint();
  }

  // ── 1. 바람 듣기 ──
  async function meet(i) {
    const [name, type] = FOLK[i];
    const k = v.wishes[i];
    const who = { type, name, happy: happy(i) };
    const made = v.built.includes(k) && k;
    if (phase === 'why' && i === asker()) {
      why = await askWhy(v, { type, name, happy: false });
      if (!why) return;
      to('like');
      await afterword({ world, folk, tale, near: i }); // 귤 · 장화 · 물이 어떻게 됐는지 듣고 하루를 맺는다
      return toast('우리 마을과 닮은 곳이 알림판에 붙었어요. 알림판으로 가 봐요.', { icon: 'ui-map' });
    }
    if (happy(i)) return talk({ who, text: `${call(who)} ${josa(nameOf(made), '이')} 생겨서 정말 좋아요. 고마워요!` });
    if (made) return talk({ who, text: `${call(who)} ${josa(nameOf(made), '이')} 생겼는데 벌써 꽉 찼대요. 한 채 더 있으면 좋겠어요.` });
    const nth = v.wishes.slice(0, i).filter((w) => w === k).length;
    if (phase === 'listen' && !heard.has(i)) { // 처음 들을 때는 말만 듣고 무엇을 바라는지 알아맞힌다. 틀리면 아래 카드로 알려 준다
      const rest = KEYS.filter((x) => x !== k);
      const three = [rest[i % rest.length], rest[(i + 2) % rest.length]];
      three.splice(i % 3, 0, k);
      const no = []; // 틀린 것은 흐려지고, 같은 바람을 다른 말로 듣고 다시 고른다
      while (!no.includes(k)) {
        const guess = await talk({ who, text: `${no.length ? '음, 그건 아니에요. 다시 말해 볼게요.' : call(who)} ${WISH[k][(nth + no.length) % WISH[k].length]}`, body: h('p.wishask', null, '무엇을 바라는 말일까요?'), choices: three.map((x) => ({ label: BUILDINGS[x].wish, art: `wish-${x}`, value: x, off: no.includes(x), ...(x === k ? { me: `역시! ${josa(BUILDINGS[x].wish, '을')} 바라셨군요!` } : { me: `어, ${josa(BUILDINGS[x].wish, '이')} 아닌가…?`, mood: 'sad' }) })) });
        if (guess === k) { toast(`맞아요! ${josa(BUILDINGS[k].wish, '을')} 바라는 말이에요.`, { icon: `wish-${k}` }); return listened(i, k); }
        if (!guess) return; // 창을 닫았다
        no.push(guess);
      }
    }
    const pic = h('p.wishline', null, art(`wish-${k}`, ''), h('span', null, h('b', null, BUILDINGS[k].wish), `${josa(BUILDINGS[k].wish, '을').at(-1)} 바라요`));
    await talk({ who, text: `${call(who)} ${WISH[k][nth % WISH[k].length]}`, body: pic, choices: [{ label: '잘 들었어요', value: true }] });
    if (phase === 'listen' && !heard.has(i)) listened(i, k);
  }
  function listened(i, k) {
    heard.add(i);
    const p = world.screenOf(`resident:N${i + 1}`);
    fly(`wish-${k}`, { x: p.x, y: p.y, width: 0, height: 0 }, rectOf(counts[k].closest('[data-wish]')));
    forward();
  }
  function forward() {
    if (due()) toast(due().call, { icon: 'ui-bubble' });
    else if (heard.size >= VILLAGE.residents) {
      toast(`바람을 다 들었어요. 동전 ${VILLAGE.budget}개로 하나만 지을 수 있어요. 빈 땅으로 가 보세요.`, { icon: 'ui-coin' });
      return to('build');
    }
    to('listen');
  }
  // 부르는 주민에게 닿았다: 문제에 나올 일을 먼저 겪는다. 하는 동안에는 길잡이 화살표와 말풍선을 치운다
  const folk = (i, how = true) => (how === 'pair' ? FOLK[i] : { name: FOLK[i][0], type: FOLK[i][1], happy: how });
  async function live(e, chained = false) {
    world.setTarget(null);
    world.setBubbles({});
    if (!(await e.run({ v, world, folk, tale, chained, more: heard.size < VILLAGE.residents }))) return; // 화면을 떠났다
    did.add(e.id);
    keep();
    if (due()?.chain) return live(due(), true); // 모인 자리에서 다음 일로 바로 잇는다
    await world.play('gather', { island: 'N', home: true });
    forward();
  }

  // ── 2. 짓기 ── 시설 카드를 고르면 그 땅에 흐린 건물이 미리 선다
  async function pick(at, { title, ids, cardOf, noteOf, label, me, mood, hint = '고르면 이 땅에 미리 세워 볼 수 있어요.' }) {
    let held = null;
    const note = h('p.townnote', { role: 'status' }, '');
    const cards = h('div.towns', null, ids.map((id) => {
      const { off, sub, glad: n = null } = cardOf(id); // glad: 기뻐할 주민 수(견줄 때만)
      return h('button.pick', { type: 'button', 'data-town': id, 'data-glad': n ?? '', disabled: !!off, 'aria-pressed': 'false', onclick: (e) => {
        held = id;
        cards.querySelectorAll('.pick').forEach((b) => { b.classList.toggle('on', b.dataset.town === id); b.setAttribute('aria-pressed', String(b.dataset.town === id)); });
        fill(note, noteOf(id));
        e.currentTarget.closest('.talk').querySelector('.talk-choices .pick').disabled = false;
        if (at >= 0) lay({ at, what: id });
      } }, art(`town-${id}`, ''), h('b', null, nameOf(id)), h('span.cost', null, art('ui-coin', '', 'coin'), String(priceOf(v, id))),
      // 몇 명인지 숫자로 알려 주지 않고 바라는 사람 얼굴을 보여 준다. 아이가 세어 견주고, 수는 고른 뒤에 나온다
      n === null ? null : h('span', { class: n ? 'gain' : 'gain zero' }, n ? FOLK.filter((_, i) => v.wishes[i] === id && !happy(i)).map(([name, type]) => face(type, false, name)) : '아무도 안 바라요'),
      h('small', null, sub));
    }));
    fill(note, hint);
    const ok = await talk({ text: title, body: h('div', null, cards, note), choices: [{ label, value: true, tone: 'main', off: true, me: () => me(held), mood }], wide: true });
    if (!ok) lay();
    return ok ? held : null;
  }
  async function choose(at) {
    const now = left(v);
    const id = await pick(at, {
      title: '하나만 지을 수 있어요. 무엇을 지으면 가장 많이 기뻐할까요?', ids: KEYS, label: '여기에 지을래요',
      me: (k) => `좋아, ${josa(nameOf(k), '으로')} 정했어!${gain(v, k) ? ` 주민 ${gain(v, k)}명이 기뻐하겠지?` : ''}`, mood: 'happy',
      cardOf: (k) => {
        const n = gain(v, k);
        const wait = waiting(v, k);
        if (!canBuild(v, k)) return { off: true, glad: n, sub: `동전이 ${priceOf(v, k) - now}개 모자라요` };
        return { glad: n, sub: n ? (wait > n ? `${wait}명이 바라지만 한 채는 ${n}명까지` : BUILDINGS[k].line) : count(v, k) ? '바라던 주민은 벌써 기뻐해요' : BUILDINGS[k].line };
      },
      noteOf: (k) => {
        const lost = lostBy(v, k);
        const n = gain(v, k);
        return [h('span', null, '동전 ', h('b', null, `${priceOf(v, k)}개`), '를 써요'), h('span', null, n ? ['주민 ', h('b', null, `${n}명`), '이 기뻐해요'] : '기뻐할 주민이 없어요'),
          h('span', { class: lost.length ? 'lost' : '' }, lost.length ? `그러면 못 짓는 것: ${list(lost, BUILDINGS)}` : KEYS.some((x) => canBuild(act(v, { type: 'build', id: k }), x)) ? '남은 시설도 아직 고를 수 있어요.' : '이것을 지으면 다른 것은 못 지어요.')];
      },
    });
    if (!id) return;
    if (!hammered) { // 우리 마을 첫 건물만 손으로 두드려 세운다. 되돌리고 다시 지을 때는 바로 선다
      const swing = (hit) => void world.play('hammer', { island: 'N', lot: at, hit });
      swing(0);
      if (!(await hammerUp({ who: { art: 'ui-hammer', name: '우리 마을 첫 건물' }, pic: `town-${id}`, text: `${josa(nameOf(id), '을')} 짓자! 망치로 세 번 두드려요!`, grow: true, onHit: swing }))) return void lay();
      hammered = true;
    }
    await raise(at, id);
  }
  async function raise(at, id) {
    const before = glad(v);
    v = act(v, { type: 'build', id });
    const cheer = FOLK.map((_, i) => i).filter((i) => !before[i] && happy(i)); // 이번에 바라던 것이 생긴 주민
    const wait = waiting(v, id);
    lots[at] = id;
    trail.push(at);
    keep();
    spend();
    const from = rectOf(purse);
    await lay();
    const spot = world.screenOf(`lot:N:${at}`);
    for (let i = 0; i < priceOf(v, id); i++) fly('ui-coin', from, { x: spot.x, y: spot.y, width: 0, height: 0 }, { delay: i * 110 });
    sound('rise');
    await world.play('build', { island: 'N', lot: at });
    paint();
    const won = met(v) >= target && before.filter(Boolean).length < target; // 이번에 미션을 이뤘다
    const good = BUILDINGS[id].wish;
    if (!won) toast(cheer.length ? `${josa(nameOf(id), '이')} 생겼어요. ${josa(good, '을')} 바라던 주민 ${cheer.length}명이 기뻐해요!${wait ? ` ${wait}명은 아직 기다려요.` : ''}` : `${josa(nameOf(id), '이')} 생겼어요. 더 기뻐한 주민은 없었어요.`, { icon: `wish-${id}` });
    if (cheer.length) await world.play('glad', { residents: cheer.map((i) => `N${i + 1}`) });
    if (won) await cheerAll();
    if (cheer.length) await thankYou(id, cheer);
    if (!more()) toast('남은 동전으로 더 지을 수 있는 것이 없어요.', { icon: 'ui-coin' });
    else if (!worth(v).length) toast(`남은 동전 ${left(v)}개로는 기다리는 주민을 도울 수 없어요.`, { icon: 'ui-coin' });
  }
  // 바라던 것이 생긴 주민들이 달려와 고맙다고 한다
  function thankYou(id, cheer) {
    const [name, type] = FOLK[cheer[0]];
    const who = { type, name, happy: true };
    return talk({
      who, text: `${call(who)} 감사합니다! ${josa(nameOf(id), '이')} 생겼어요. ${THANKS[id]}`,
      body: cheer.length > 1 ? h('div.cheers', null, cheer.slice(1).map((i) => h('figure', null, face(FOLK[i][1], true, FOLK[i][0]), h('figcaption', null, '감사합니다~')))) : null,
      choices: [{ label: '저도 기뻐요!', value: true, tone: 'main' }], close: false, lock: 350,
    });
  }
  async function cheerAll() { // 미션을 이룬 순간: 큰 팻말과 소리, 기쁜 주민 모두가 뛴다. 누를 것은 없다
    const win = h('div.ride-sign.win', { role: 'status' }, h('small', null, '미션 성공!'), h('b', null, `주민 ${target}명이 기뻐해요`));
    document.getElementById('hud').append(win);
    sound('great');
    setTimeout(() => win.remove(), 2800);
    await world.play('glad', { residents: glad(v).flatMap((yes, i) => (yes ? [`N${i + 1}`] : [])) });
  }
  function takeBack() {
    if (busy || isOpen() || phase !== 'build' || !v.built.length) return;
    const id = v.built.at(-1);
    v = act(v, { type: 'undo' });
    lots[trail.pop()] = null;
    lay();
    to('build');
    toast(`${josa(nameOf(id), '을')} 되돌렸어요. 동전 ${priceOf(v, id)}개가 돌아왔어요.`, { icon: 'ui-coin' });
  }
  async function builtAll() {
    if (busy || isOpen()) return;
    const can = worth(v);
    const short = target - met(v);
    // 더 도울 수 있거나 미션에 못 닿았으면 한 번 묻는다. 두 단추의 차례(머무르기, 끝내기)는 자동 놀이가 기댄다
    const ask = can.length ? { who: { art: 'ui-hammer', name: '아직 지을 수 있어요' }, text: `남은 동전 ${left(v)}개로 기다리는 주민을 더 도울 수 있어요: ${list(can, BUILDINGS)}. 그만 지을까요?`, choices: [{ label: '더 지을래요', value: false, tone: 'main' }, { label: '그만 지을래요', value: true }] }
      : short > 0 ? { who: { art: 'ui-teacher', name: '미션' }, text: `미션까지 주민 ${short}명이 남았어요. 되돌리고 다시 비교해 볼까요?`, choices: [{ label: '되돌리고 다시 비교할래요', value: 'back', tone: 'main' }, { label: '이대로 끝낼래요', value: true }] }
      : null;
    const yes = !ask || (await talk(ask));
    if (yes === 'back') return takeBack(); // 말한 대로 바로 되돌려 다시 고르게 한다
    if (!yes) return;
    toast('못 지은 것 가운데 가장 아쉬운 것을 골라요.', { icon: 'ui-map' });
    to('miss');
  }

  // ── 3. 가장 아쉬운 것 ──
  async function regret(at) {
    const id = await pick(at, {
      title: '못 지은 것 가운데 가장 아쉬운 것은 무엇인가요?', ids: unbuilt(v), label: at >= 0 ? '여기에 팻말을 세울래요' : '이것이 가장 아쉬워요',
      cardOf: (k) => ({ sub: BUILDINGS[k].line }),
      hint: '마음에 가장 걸리는 것 하나를 골라요.',
      me: (k) => (canBuild(v, k) ? null : `${josa(nameOf(k), '을')} 못 지어서 아쉬워…`), mood: 'sad',
      noteOf: (k) => (canBuild(v, k) ? `남은 동전으로 ${nameOf(k)}도 지을 수 있어요. 지으면 포기한 것이 아니에요.` : `${josa(nameOf(k), '을')} 바라는 주민은 ${wishOf(v)[k]}명이에요.`),
    });
    if (!id) return;
    if (canBuild(v, id)) {
      const yes = await talk({ who: { art: `town-${id}`, name: nameOf(id) }, text: `아직 지을 수 있어요! 동전 ${left(v)}개로 ${josa(nameOf(id), '을')} 지을까요?`, choices: [{ label: '지을래요', value: 'build', tone: 'main' }, { label: '그래도 안 지을래요', value: 'miss' }] });
      if (!yes) return void lay();
      if (yes === 'build') {
        to('build');
        return raise(at, id);
      }
    }
    v = act(v, { type: 'miss', id });
    sign = at >= 0 ? { at, what: id } : null; // 빈 땅이 없으면 팻말 없이 고르기만 한다
    lay();
    toast(sign ? `${nameOf(id)} 팻말을 세웠어요. ${josa(FOLK[asker()][0], '이')} 할 말이 있나 봐요.` : `가장 아쉬운 것은 ${josa(nameOf(id), '이에요')}. ${josa(FOLK[asker()][0], '이')} 할 말이 있나 봐요.`, { icon: 'ui-bubble' });
    to('why');
  }

  // ── 4. 닮은 지역 ── 세 장을 한 장씩 넘긴다. 왼쪽에는 만든 마을이 그대로 보인다
  async function result() {
    const got = team && (await team.settle(town()));
    if (team && !got) return; // 끊겼다. 다시 이어지면 알림판을 한 번 더 누른다
    if (got && got.village.built.join() !== v.built.join()) {
      v = { ...v, built: got.village.built, miss: got.village.miss };
      lots.splice(0, lots.length, ...got.village.lots);
      lay();
      toast('같은 모둠 친구가 먼저 지은 마을로 정해졌어요.', { icon: 'ui-map' });
    }
    const d = diagnose(v, got?.home);
    const second = d.home !== d.like; // 반에서 가장 닮은 곳을 다른 모둠이 먼저 맡았다
    const mine = productAt(v.built[0]); // 특산물은 우리가 지은 건물에서 난다
    const reason = second ? null : landReason(d.home, mine);
    const R = REGIONS[d.home];
    const N = VILLAGE.residents;
    const words = (text) => text.split(' ').map((w, i) => h('span', { style: { '--i': i } }, w, ' '));
    const now = met(v);
    const metN = h('b', null, '0');
    const pages = [
      () => [h('small', null, second ? `${josa(REGIONS[d.like].name, '은')} 다른 모둠이 먼저 맡았어요. 우리가 맡은 곳은` : '우리 마을과 닮은 곳은'), h('h2', null, words(`${R.name}!`)), h('p.like', null, `${josa(R.like, '을')} 닮은`, h('br'), '게임 속 마을이에요.'),
        h('div.whys', null, h('figure', null, art(`town-${v.built[0]}`, ''), h('figcaption', null, h('small', null, '우리가 지은'), nameOf(v.built[0])))),
        h('p', null, `게임 속 ${josa(R.name, '은')}`, h('br'), `${josa(R.trait, '이에요')}.`)],
      () => [h('small', null, `우리가 지은 ${nameOf(v.built[0])}의 자랑`), h('div.gift', null, goodsArt(mine, ''), h('h2', null, words(mine.name))),
        h('p', null, reason ? `${josa(R.name, '은')} ${reason}.` : `${nameOf(v.built[0])} 소문이 멀리까지 났어요.`, h('br'), h('b', null, `그래서 우리 ${mine.as === 'person' ? '마을의 자랑이' : '특산물이'} 됐어요.`)), h('p.like', null, mine.as === 'person' ? '물건만이 아니라 사람이 가진 솜씨도 마을의 자랑이에요.' : '특산물은 그 지역에서 많이 나거나 이름난 것이에요.')],
      () => [h('small', null, '바라던 것이 생긴 주민'), h('h2', null, metN, `명 / ${N}명`), h('div.folk', null, FOLK.map(([name, type], i) => h('div', { class: happy(i) ? 'yes' : '', style: { '--i': i } }, face(type, happy(i), name), art(happy(i) ? 'ui-heart' : `wish-${v.wishes[i]}`, '', 'mini')))),
        h('p', null, now < N ? `${N - now}명은 아직 기다려요. 다음 시간에 방법을 함께 찾아봐요.` : '여덟 명 모두 바라던 것이 생겼어요.'),
        h('div.kept', null, h('span', { class: now >= target ? 'yes' : '' }, art('ui-star', ''), now >= target ? '미션 성공' : `미션까지 ${target - now}명`)),
        rethink],
    ];
    // 내가 고른 것 돌아보기: 묻고 끝내지 않고 답을 고르면 그 까닭을 한 줄로 짚는다
    const rethink = h('div.rethink');
    const reply = (text, mood, line) => h('button.chip', { type: 'button', onclick: () => { react(text, mood); fill(rethink, h('p.think', null, line)); } }, text);
    fill(rethink, h('p.think', null, vow ? `‘${vowOf(vow)}’이 되겠다는 약속, 잘 지켰나요?` : '다시 고른다면 어떻게 할래요?'), h('div.chips', null,
      reply(vow ? '잘 지켰어요' : '그대로 지을래요', 'happy', '주민의 바람과 동전을 비교해 하나를 골랐어요. 그게 촌장님의 까닭이에요.'),
      reply(vow ? '조금 아쉬워요' : '다른 것을 지을래요', 'calm', '아쉬워도 괜찮아요. 하나를 고르면 다른 것은 못 짓게 되니까요.')));
    const card = h('div.likecard', { style: { '--isle': ISLANDS[d.home].color } });
    const show = (at) => {
      const last = at === pages.length - 1;
      fill(card, h('div.likepage', null, pages[at]()), h('footer', null, h('span.dots', { 'aria-hidden': 'true' }, pages.map((_, i) => h('i', { class: i === at ? 'on' : '' }))),
        h('button.main', { type: 'button', onclick: () => {
          if (at === 1) react(`우리 마을의 자랑은 ${mine.name}!`, 'happy');
          if (!last) return show(at + 1);
          phase = 'over'; // 다른 모둠을 기다리는 동안 알림판이 다시 열리지 않게
          closeDialog();
          over({ home: d.home, village: town() });
        } }, last ? `${josa(R.name, '으로')} 가요` : ['우리 마을 자랑 보기', '주민 만나 보기'][at])));
      if (last) countUp(metN, now, 700);
    };
    show(0);
    world.setTarget(null);
    world.view('island', { island: 'N' });
    sheet('닮은 지역', card, { cls: 'likesheet' });
  }

  // ── 닿은 곳마다 할 일 ──
  async function arrive({ target }) {
    if (busy || isOpen() || !target || phase === 'over') return;
    const [kind, a, b] = target.split(':');
    busy = true;
    document.body.classList.add('busy');
    try {
      if (kind === 'resident' && due()?.host === Number(a.slice(1)) - 1) await live(due());
      else if (kind === 'resident') await meet(Number(a.slice(1)) - 1);
      else if (kind === 'board') {
        if (phase === 'like') await result();
        else await brief();
      } else if (kind === 'lot') {
        const at = Number(b);
        if (phase === 'listen') toast(due()?.call ?? '주민의 바람을 먼저 들어 보세요.', { icon: 'ui-bubble' });
        else if (lots[at]) await talk({ who: { art: `town-${lots[at]}`, name: nameOf(lots[at]) }, text: `우리가 지은 ${josa(nameOf(lots[at]), '이에요')}. ${BUILDINGS[lots[at]].line}.` });
        else if (phase === 'build') await (more() ? choose(at) : builtAllSoon());
        else if (phase === 'miss') await regret(at);
      }
    } finally {
      busy = false;
      document.body.classList.remove('busy');
      if (phase !== 'like') paint();
    }
  }
  const builtAllSoon = () => toast('더 지을 수 있는 것이 없어요. ‘다 지었어요’를 눌러 주세요.', { icon: 'ui-coin' });

  onToggle((on) => {
    if (document.body.dataset.kind !== 'village') return;
    world.setInput(!on);
    document.body.classList.toggle('talking', on);
  });
  world.on('arrive', arrive);
  const key = (e) => {
    if (e.key === ' ' && !isOpen() && !/^(INPUT|TEXTAREA|BUTTON)$/.test(document.activeElement?.tagName)) goAim();
  };
  const size = () => world.resize?.();
  addEventListener('keydown', key);
  addEventListener('resize', size);
  done.then(() => {
    removeEventListener('keydown', key);
    removeEventListener('resize', size);
  });
  document.getElementById('leave').onclick = async () => (await talk({ who: { art: 'ui-boat', name: '나가기' }, text: team ? '처음 화면으로 나갈까요? 다시 들어오면 마을을 처음부터 지어요.' : '처음 화면으로 나갈까요? 만들던 마을은 사라져요.', choices: [{ label: '계속할래요', value: false, tone: 'main' }, { label: '나갈래요', value: true }] })) && leave();

  document.body.dataset.kind = 'village';
  document.body.dataset.page = 'play';
  document.getElementById('hud').hidden = false;
  window.__game = { ctx: { step, world, solo: !team, me: { island: 'N' }, village: () => ({ v, phase, lots, trail, sign, busy }) }, world };
  world.setIsland('N');
  world.view('player', { island: 'N' });
  world.setInput(true);
  lay();
  paint();
  return Object.assign(done, { brief, ceremony });
}
