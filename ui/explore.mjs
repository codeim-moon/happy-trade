// 우리 지역에서 하는 일: 둘러보기, 주민 만나기, 찾아온 이웃 손님 맞이하기, 이웃 지역에 다녀오기(장 보기와 구경), 전하기, 짓기, 부서진 곳 살피기.
// 3D 세계(world)는 어디에 닿았는지만 알려 주고, 무슨 이야기를 할지는 모두 여기서 정한다.
import { GRADES, IDS, ISLANDS, TRAITS, RULES, climateOf, gradeName, guestsOf, isBroke, isBroken, makes, others, placeOf, planServe, roomOf, sellPrice, stuckAt, wantOf, wayOf, wayTo, waysFrom, SKY } from '../engine.mjs';
import { INVITE_WORD } from '../lesson.mjs';
import { BUILDINGS, lotsOf } from '../village.mjs';
import { josa, letters } from '../ko.mjs';
import { h, art, goodsArt, face, gradeArt, gradePic, stars, toast, fly, rectOf, wait, priceTag, TRAIT_ART } from './dom.mjs';
import { react } from './me.mjs';
import { talk, sheet, isOpen, closeDialog } from './dialog.mjs';
import { carry } from './drag.mjs';
import { comic } from './comic.mjs';
import { troubleOf } from '../comics.mjs';
import { buildByHand } from './build-try.mjs';
import { askBuild } from './build-ask.mjs';
import { planQuests, aimOf, guestFace } from './quests.mjs';
import { needBox, pleaOf, PLEA_HINT } from './steps.mjs';
import { createRide, DURI } from './ride.mjs';
import { LINE, call, dayAsk, guestAsk, needOf, tryOf, turnOf } from './voice.mjs';

const traitName = Object.fromEntries(TRAITS.map((t) => [t.id, t.name]));
const land = (id) => ISLANDS[id].name;
const quote = (w, kind) => `‘${w}’${josa(w, kind).slice(w.length)}`; // ‘편안함’이, ‘재미’가
// 구경할 때 이웃 주민이 들려주는 그 지역 이야기. 땅 모양은 늘 같고, 기후는 반마다 다르게 고를 수 있어서 나눠 둔다
const SHAPE = { A: '촌장님~ 우리 지역은 땅이 넓고 평평해요. 저 멀리까지 다 보이죠?', B: '촌장님~ 우리 섬에는 높은 절벽이 있어요. 올라가면 바다가 다 보여요!', C: '촌장님~ 우리 지역은 높은 산에 기대어 있어요. 뒷산이 정말 크죠?', D: '촌장님~ 우리 섬은 모래밭이 넓어요. 맨발로 걸으면 기분이 좋아요!' };
const WEATHER = { mild: '여기는 사계절이 있어서 풀과 나무가 잘 자라요.', hot: '여기는 일 년 내내 더워서 야자나무가 자라요.', dry: '여기는 비가 적게 와서 모래와 선인장이 많아요.', cold: '여기는 겨울이 길어서 눈이 쌓이고 바늘잎나무가 자라요.' };
const joys = (n) => h('span.joy', { role: 'img', 'aria-label': `하트 ${n}개` }, Array.from({ length: 3 }, (_, i) => art('ui-heart', '', i < n ? 'mini' : 'mini off')));
const slotEl = (id) => document.querySelector(`#crate [data-slot="${id}"]`);

// ctx: { world, me, game(), step(), send(msg), local(), touch(), baton(), solo }
import { playHands, playOf } from './hands.mjs';
import { sound } from './sound.mjs';

// 이웃 가게에서 고르고 나서 내가 하는 말(등급 1~3). 어느 것이 낫다고 하지 않는다
// 처음 온 손님의 첫마디와 촌장의 대답. 손님마다 같은 말로 시작하면 되풀이로 느낀다
const HELLO = [[(from) => `촌장님~ ${from}에서 왔어요! 우리 마을 이야기 좀 들어 주세요.`, '그랬군요! 도와줄게요'], [(from) => `안녕하세요, 촌장님! ${from}에서 급히 왔어요. 무슨 일이냐면요…`, '저런, 걱정 마세요!'], [(from) => `소문 듣고 찾아왔어요! 저희 ${from}에 이런 일이 있었거든요.`, '잘 오셨어요!']];
const PICKED = { 1: '이거면 도와줄 수 있어!', 2: '이만하면 딱 좋아!', 3: '제일 좋은 걸로 골랐어!' };

const FLY = 'fly'; // 미리 보기로 날아갈 때 초대장 번호 대신 쓰는 표

export function createExplore(ctx) {
  const { world, me } = ctx;
  const id = me.island;
  const mine = () => ctx.game().islands[id];
  const product = (k) => ctx.game().islands[k].product;
  const ride = createRide(ctx); // 가는 길과 길동무 두리의 이야기
  let away = false;
  let called = false; // 초대받아 타는 곳으로 걸어가는 중
  let trip = null; // 이웃 지역에 다녀오는 동안의 약속
  const tried = new Set(); // 일을 해 본 지역. 날이 바뀌어도 남는다
  let tour = null; // 이웃 지역 구경: { to, way, seen: 이야기한 주민, spots: 가 본 곳, leave(): 돌아가기 }

  // step: 창을 연 걸음. 답을 기다리는 사이 다음으로 넘어갔으면 false라서 이어서 다른 창을 열지 않는다.
  const send = async (action, step) => {
    try {
      await ctx.send({ type: 'act', step, action });
      return ctx.step().id === step;
    } catch {
      return false; // 까닭은 방의 'error'가 알려 준다
    }
  };
  const mark = (key) => {
    ctx.local()[key] = true;
    ctx.touch();
  };
  // 칸 보여 주기. 주민마다 필요한 칸이 다르다(r.needs)
  const slots = (keys, have = ctx.stock()) =>
    h('div.bins', null, keys.map((k) => h('div.bin', { class: have[k] > 0 ? 'on' : '', style: { '--isle': ISLANDS[k].color } }, goodsArt(product(k), ''), h('span', null, product(k).name))));

  world.on('arrive', async ({ target }) => {
    if (isOpen()) return;
    if (tour) return sight(target);
    if (away || called) return;
    const [kind, a] = target.split(':');
    if (kind === 'resident') return resident(mine().residents.find((r) => r.id === a));
    if (a !== id) return;
    const way = waysFrom(id).find((w) => w.spot === kind);
    if (way) return stop(way);
    const spot = target.split(':')[2];
    await { workshop, board, plot, town: () => town(Number(spot)), spot: () => survey(spot) }[kind]?.();
  });

  // 1차시에 지은 건물이 곧 특산물이 나는 일터인가(반에서 되살린 옛 판에서는 아닐 수 있다)
  const raised = (k = id) => ctx.game().towns?.[k]?.built.some((b) => BUILDINGS[b].icon === product(k).icon);
  // 1차시에 우리가 지은 그 밖의 시설
  function town(at) {
    const made = ctx.game().towns?.[id];
    const what = made && lotsOf(made)[at];
    if (what) return talk({ who: { art: `town-${what}`, name: BUILDINGS[what].name }, text: `촌장님이 1차시에 지은 ${josa(BUILDINGS[what].name, '이에요')}. 덕분에 ${BUILDINGS[what].line}.` });
  }

  // 일터의 말 뒤에 붙는 체험 권하기. 한 번 해 본 곳에서는 '알겠어요'가 앞에 나온다
  const handsOffer = (k) => {
    const land = ctx.game().islands[k];
    const did = tried.has(k);
    return [{ label: '알겠어요', value: true, tone: did ? 'main' : '' }, { label: `${playOf(land.product, land.climate).title}`, value: 'hands', tone: did ? '' : 'main' }];
  };
  const hands = async (k, who) => {
    if (await playHands(ctx, k, who)) tried.add(k);
  };

  // ── 일터(공장·양 목장·학교·과수원), 게시판 ──
  async function workshop() {
    const g = ctx.game();
    const p = mine().product;
    const person = p.as === 'person';
    const place = placeOf(p);
    const who = person ? { product: p, name: p.name } : { type: 'auntie', name: place.keeper, happy: true };
    if (ctx.step().kind === 'tour') {
      // 말로 소개하고 끝내지 않고 바로 손으로 해 보게 한다. 하는 동안 옆에서 우리 자랑거리를 들려준다
      const { title } = playOf(p, mine().climate);
      await talk({ who, text: `촌장님, 어서 오세요! ${raised() ? `촌장님이 지은 ${josa(place.name, '이에요')}. ` : ''}우리 마을 자랑은 바로 ${josa(p.name, '이에요')}. ${person ? '어떤 일을 하는지 직접 해 보세요!' : '직접 해 보면서 이야기해 드릴게요!'}`, choices: [{ label: `${title} 해 보기`, value: true, tone: 'main' }], close: false });
      if (ctx.step().kind !== 'tour') return;
      await hands(id, who);
      return ctx.step().kind === 'tour' && mark('work');
    }
    if (isBroken(g, id)) return void talk({ who, text: '벽에 금이 가서 쉬고 있어요. 다친 사람은 없어요.' });
    const n = makes(g, id);
    if (ctx.step().kind === 'day' && g.turn === 1 && !ctx.local().work) {
      const ok = await carry({
        who, text: person ? '저는 하루에 네 번 일하러 갈 수 있어요. 우리 지역에 한 번, 이웃 지역 세 곳에 한 번씩이에요.' : `촌장님, ${p.name} 네 개를 만들었어요! 하나는 우리 지역 몫, 세 개는 이웃 지역 몫이에요.`,
      }, {
        hint: person ? '하나씩 끌어서 네 지역에 보내요' : '하나씩 끌어서 네 지역 상자에 담아요',
        things: [1, 2, 3, 4].map((n) => ({ id: n, pic: goodsArt(p, p.name), label: person ? '한 번' : null })),
        boxes: [id, ...others(id)].map((k) => ({ id: k, label: k === id ? '우리 지역' : land(k), room: 1 })),
      });
      if (!ok || ctx.step().kind !== 'day') return;
      const icon = `${person ? 'person' : 'goods'}-${p.icon}`;
      fly(icon, rectOf(document.getElementById('stage')), rectOf(slotEl(id)));
      return mark('work');
    }
    if ((await talk({ who, text: `우리는 하루에 네 지역으로 ${person ? `${n}명씩 가요` : `${n}개씩 보내요`}. ${josa(place.name, '을')} 지으면 ${person ? '한 명씩' : '하나씩'} 늘어나요.`, choices: handsOffer(id) })) === 'hands') await hands(id, who);
  }

  async function board() {
    const g = ctx.game();
    if (isBroken(g, id) && ctx.step().id === 'day7') {
      await talk({ who: { art: 'ui-map', name: '게시판' }, text: '두 가지가 다 차야 우리 지역이 다시 움직여요. 무엇이 모자란가요?', body: needBox(ctx), wide: true });
      return mark('lack');
    }
    if (isBroken(g, id) && ctx.step().kind === 'day') return letter();
    await talk({
      who: { art: 'ui-map', name: '게시판' }, text: `주민마다 두 가지나 세 가지가 필요해요. ${mine().product.as === 'person' ? `그런데 우리 마을에서 도와줄 수 있는 사람은 ${mine().product.name}뿐이에요.` : `그런데 우리 마을이 만드는 것은 ${mine().product.name}뿐이에요.`} 나머지는 어떻게 채울까요?`,
      body: slots(IDS, { [id]: 1 }),
    });
    if (ctx.step().kind === 'tour') mark('board');
  }

  // ── 주민 ──
  async function resident(r) {
    if (!r) return;
    const g = ctx.game();
    const kind = ctx.step().kind;
    if (kind === 'tour') return void talk({ who: r, text: LINE.hello(r, land(id)) });
    if (r.happy) return void talk({ who: { ...r, happy: true }, text: LINE.happy(r, r.needs.map(land).join(', ')), body: slots(r.needs, { A: 1, B: 1, C: 1, D: 1 }) });
    if (!r.met) return meet(r);
    if (kind !== 'day' || g.step !== 'turn') return void talk({ who: r, text: g.plain ? LINE.bye(r) : LINE.like(r, quote(traitName[r.fav], '이')) });
    if (isBroken(g, id)) return void talk({ who: r, text: LINE.safe(r) });
    return give(r);
  }

  async function meet(r, tried = []) {
    const step = ctx.step().id;
    const g = ctx.game();
    if (g.plain) { // 필요한 것을 말하고, 무엇이 있으면 좋을지 알아맞힌다
      const want = wantOf(r, id);
      const pick = await talk({
        who: r, text: LINE.need(r, product(want), tried.length), body: h('p.ask', null, `${r.name}에게 무엇이 있으면 좋을까요?`),
        choices: IDS.map((k) => ({ label: product(k).name, art: goodsArt(product(k), ''), value: k, off: tried.includes(k), ...(k === want ? { me: `역시! ${josa(product(k).name, '이')} 필요하셨군요!` } : { me: `어, ${josa(product(k).name, '이')} 아닌가…?`, mood: 'sad' }) })), wide: true,
      });
      if (!pick || !(await send({ type: 'meet', resident: r.id, guess: pick }, step))) return;
      if (pick !== want) return meet(r, [...tried, pick]);
      ctx.local().met = true;
      world.play('cheer', { island: id, resident: r.id });
      fly('ui-stamps', rectOf(document.getElementById('stage')), rectOf(document.getElementById('book')));
      await talk({ who: { ...r, happy: true }, text: LINE.right(r), body: slots(r.needs), choices: [{ label: '제가 구해 올게요!', value: true, tone: 'main' }] });
      if (ctx.step().id !== step) return;
      if (!g.trade) await talk({ who: DURI, text: `그런데 촌장님, ${josa(product(want).name, '은')} 우리 마을에 없어. 어떻게 구하지?`, choices: [{ label: '이웃 마을에 있을까?', value: true, tone: 'main' }] });
      ctx.baton();
      return ctx.touch();
    }
    const pick = await talk({
      who: r, text: tried.length ? LINE.close(r) : `“${r.say}”`,
      body: h('p.ask', null, `${josa(r.name, '은')} 무엇을 좋아할까요?`),
      choices: TRAITS.map((t) => ({ label: t.name, sub: t.hint, art: TRAIT_ART[t.id], value: t.id, off: tried.includes(t.id), ...(t.id === r.fav ? { me: `역시! ${josa(t.name, '을')} 좋아하시는군요!` } : { me: `어, ${josa(t.name, '이')} 아닌가…?`, mood: 'sad' }) })), wide: true,
    });
    if (!pick) return;
    if (!(await send({ type: 'meet', resident: r.id, guess: pick }, step))) return;
    if (pick !== r.fav) return meet(r, [...tried, pick]);
    ctx.local().met = true;
    toast(`${tried.length ? '이제 알았어요!' : '한 번에 알아맞혔어요!'} ‘${traitName[r.fav]}’ 도장을 수첩에 찍었어요.`, { icon: 'ui-stamps' });
    fly(TRAIT_ART[r.fav], rectOf(document.getElementById('stage')), rectOf(document.getElementById('book')));
    world.play('cheer', { island: id, resident: r.id });
    await talk({ who: { ...r, happy: true }, text: LINE.right(r), body: slots(r.needs), choices: [{ label: '수첩에 적을게요', value: true }] });
    if (ctx.step().id !== step) return;
    ctx.baton();
    ctx.touch();
  }

  // 끌어다 준 사람이 고맙다고 말하며 손님은 동전을, 주민은 하트를 내민다. 아이가 받으면 제자리로 날아 들어간다
  async function take(pic, who, text, n, { color, quick } = {}) {
    const heart = pic === 'ui-heart';
    const name = heart ? '하트' : '동전';
    if (!quick) await talk({
      who, color, text, close: false, body: h('div.handcoins', { role: 'img', 'aria-label': `${name} ${n}개` }, Array.from({ length: n }, (_, i) => h('i', { style: { '--i': i } }, art(pic, '', 'coin')))),
      choices: [{ label: `${name} ${n}개 받기`, value: true, tone: 'main', me: heart ? '저도 기뻐요!' : '고맙습니다!', mood: 'happy' }],
    });
    for (let i = 0; i < Math.min(n, 6); i++) fly(pic, rectOf(document.getElementById('stage')), rectOf(document.getElementById(heart ? 'total' : 'purse')), { delay: i * 110 });
    if (!heart) world.play('coins', { island: id, n });
  }

  async function give(r) {
    const g = ctx.game();
    const step = ctx.step().id;
    const missing = r.needs.filter((k) => ctx.stock()[k] < 1);
    const stopped = missing.find((k) => isBroken(g, k));
    if (stopped && g.plain && step === 'day5') { // 지진 소식을 알린다. 이 주민의 말이 마을 회의로 이어진다
      if (!ctx.local().quake) return void talk({ who: r, text: LINE.need(r, product(stopped)), body: slots(r.needs), choices: [{ label: '구해 올게요!', value: true, tone: 'main' }] });
      await talk({ who: { ...r, happy: false }, text: `네? 지진이 났다고요? 그럼 ${josa(product(stopped).name, '은')} 못 구하는 거예요? 저는 너무 필요한데요…`, body: slots(r.needs), choices: [{ label: '마을 회의를 열어 볼게요', value: true, tone: 'main' }], close: false });
      if (ctx.step().id !== step) return;
      return mark('tried');
    }
    if (stopped) { // 멈춘 지역 것이 필요한 주민은 오늘 기다릴 수밖에 없다
      await talk({ who: r, text: LINE.stopped(r, product(stopped).name), body: slots(r.needs), choices: [{ label: '왜 비었을까?', value: true }] });
      if (ctx.step().id !== step) return;
      toast(`${josa(land(stopped), '이')} 멈춰서 ${josa(product(stopped).name, '이')} 못 왔어요.`, { icon: 'ui-quake' });
      return mark('tried');
    }
    if (missing.includes(id)) return void talk({ who: r, text: step === 'day1' ? LINE.early(r, placeOf(product(id)).name) : LINE.empty(r), body: slots(r.needs) });
    if (missing.length && isBroke(g, id)) { // 살 동전이 없다. 비싼 것을 골랐으면 그 까닭이 여기서 드러난다
      await talk({ who: r, text: LINE.spent(r, Object.values(mine().grade ?? {}).some((n) => n > 1)), body: slots(r.needs), choices: [{ label: '다음에는 비교해 살게요', value: true }] });
      return ctx.step().id === step && mark('tried');
    }
    if (missing.length) {
      const more = g.trade && missing.every((k) => roomOf(g, id, k) > 0); // 오늘 더 다녀오면 다 모을 수 있나
      const rides = waysFrom(id).filter((w) => missing.some((k) => wayOf(id, k) === w.id));
      await talk({
        who: r, text: LINE.short(r, product(id).name, product(id).as === 'person', missing.length),
        body: slots(r.needs), choices: [{ label: more ? '더 구해 올게요' : '왜 모자랄까?', value: true }],
      });
      if (ctx.step().id !== step) return;
      if (more) toast(`${rides.map((w, i) => josa(w.ride, i < rides.length - 1 ? '이나' : '을')).join(' ')} 타고 구해 와요.`, { icon: rides[0].art });
      else toast(g.trade ? '오늘 구해 온 것을 다 썼어요. 내일 또 구해 와요.' : '빈칸의 것은 어디에 있을까요? 저녁에 함께 생각해 봐요.', { icon: 'ui-crate' });
      if (!g.trade) mark('tried');
      return;
    }
    const ok = (!g.plain && g.turn > 3) || await carry({ who: { ...r, happy: true }, text: LINE.wow(r, r.needs.every((k) => product(k).as === 'person')) }, {
      hint: `상자에서 하나씩 끌어서 ${r.name}에게 전해요`, boxes: [{ id: r.id, label: r.name, pic: face(r.type, true) }],
      things: r.needs.map((k) => ({ id: k, pic: k !== id && mine().grade?.[k] ? gradeArt(product(k), mine().grade[k]) : goodsArt(product(k), ''), label: product(k).name })), // 이웃에서 고른 바로 그 등급의 그림
    });
    if (!ok) return;
    if (!(await send({ type: 'deliver', resident: r.id }, step))) return;
    const { joy = 1 } = ctx.game().events.findLast((e) => e.type === 'happy' && e.resident === r.id) ?? {};
    document.body.classList.add('busy');
    world.setInput(false);
    await Promise.race([world.play('happy', { resident: r.id, island: id }), wait(4500)]);
    document.body.classList.remove('busy');
    if (ctx.step().id !== step) return; // 기뻐하는 동안 선생님이 다음으로 넘겼다
    world.setInput(true);
    ctx.baton();
    await take('ui-heart', { ...r, happy: true }, LINE.thanks(r, joy, product(r.needs.find((k) => k !== id) ?? id)), joy);
    if (ctx.step().id !== step) return;
    document.body.classList.add('busy'); // 하트가 날아가고 주민이 웃는 것을 본 다음에 새 할 일이 온다
    await wait(1600);
    document.body.classList.remove('busy');
    if (ctx.step().id !== step) return;
    ctx.touch();
  }

  // ── 타는 곳(트럭 타는 곳, 기차역, 선착장)과 이웃 지역 ──
  // 타는 곳마다 갈 수 있는 이웃이 다르다. way는 engine.mjs의 WAYS 가운데 하나
  const reach = (way) => others(id).filter((k) => wayOf(id, k) === way.id);
  // 지진 다음 날: 구하러 갔다가 그 지역 사람에게서 소식을 듣는다. 교류가 멈추면 우리도 기다려야 한다는 것을 여기서 안다
  async function badNews(q, way) {
    const step = ctx.step().id;
    const p = product(q);
    const [a, b] = ctx.game().islands[q].residents;
    const { cuts } = troubleOf('quake', { g: ctx.game(), id, to: q });
    const say = async (who, text, label, cut) => {
      const ok = await talk({ who, text, body: cut && h('div.toon', null, comic([cut], cut.cap).el), wide: !!cut, color: who.type === DURI.type ? undefined : ISLANDS[q].color, choices: [{ label, value: true, tone: 'main' }], close: false, lock: 350 });
      return ok && ctx.step().id === step;
    };
    if (!(await say({ ...DURI, happy: false }, `촌장님, 큰일이야! 길이 끊겨서 ${josa(way.ride, '이')} 더 못 가. 저기 사람이 있어. 걸어서 가 보자!`, '가 보자!'))) return;
    document.body.classList.add('busy');
    world.view('island', { island: q });
    await wait(1600);
    document.body.classList.remove('busy');
    const sad = (r) => ({ ...r, happy: false, sad: true });
    const go = ctx.step().id === step
      && await say(sad(a), `촌장님… 어젯밤에 지진이 나서 길도 일터도 부서졌어요. 엉엉…`, '다친 데는 없으세요?', cuts[1])
      && await say(sad(b), p.as === 'person' ? `네, 모두 안전해요. 그런데 ${josa(p.name, '이')} 이웃 마을에 갈 수 없게 됐어요. 흑흑…` : `네, 모두 안전해요. 그런데 ${josa(p.name, '을')} 못 만들게 됐어요. 흑흑…`, '어떡하면 좋지?', cuts[2])
      && await guessLack(q, step);
    if (ctx.step().id !== step) return;
    world.view('player', { island: id });
    if (go) mark('quake');
  }

  // 까닭을 두리가 먼저 말해 주지 않는다. 우리 마을에 무슨 일이 생길지 아이가 먼저 떠올린다
  async function guessLack(q, step) {
    const p = product(q);
    for (let no = false; ;) {
      const pick = await talk({
        who: { ...DURI, happy: false }, close: false, lock: 350, text: no ? `음, 우리 주민들이 이웃 마을에서 무엇을 기다리고 있었지?` : `큰일이다! ${josa(land(q), '과')} 교류를 못 하면, 우리 마을에는 무슨 일이 생길까?`,
        choices: [{ label: '아무 일도 없을 거야', value: 'none', off: no }, { label: `${josa(p.name, '을')} 기다리던 주민이 못 만날 거야`, value: 'lack', mood: 'sad' }],
      });
      if (!pick || ctx.step().id !== step) return false;
      if (pick === 'lack') break;
      no = true;
    }
    return (await talk({ who: { ...DURI, happy: false }, close: false, lock: 350, text: '맞아! 한 마을의 길이 끊기니까 우리 마을도 어려워지는구나.', choices: [{ label: '마을에 가서 알리자', value: true, tone: 'main' }] })) && ctx.step().id === step;
  }

  async function stop(way) {
    const g = ctx.game();
    const there = reach(way);
    if (!there.length) return;
    const who = { art: way.art, name: way.place };
    if (ctx.step().kind === 'tour') {
      const far = there.length > 1 ? `이웃 지역 ${there.length > 2 ? '세' : '두'} 곳이` : josa(land(there[0]), '이');
      await talk({ who, text: `${{ road: '산 너머에', bridge: '다리 건너에', rail: '기찻길 끝에', sea: '바다 건너에' }[way.look]} ${far} 있어요. 아직 ${josa(way.ride, '이')} 없어서 갈 수 없어요.` });
      return way.id === 'sea' ? mark('dock') : undefined;
    }
    if (isBroken(g, id)) return void talk({ who: { art: 'ui-quake', name: { road: '막힌 산길', bridge: '끊긴 다리', rail: '끊긴 기찻길', sea: '부서진 선착장' }[way.look] }, text: stuckAt(id) });
    const news = g.plain && g.trade && g.quake && !ctx.local().quake && there.find((k) => k === g.quake.island && isBroken(g, k) && g.turn === g.quake.turn);
    if (news) return badNews(news, way);
    if (!g.trade || g.step !== 'turn') return void talk({ who, text: g.trade ? `${josa(way.ride, '이')} 쉬고 있어요. 다음 날에 다시 떠나요.` : `${way.none} 이웃 지역은 바라만 볼 수 있어요.` });
    const step = ctx.step().id;
    const waiting = there.some((k) => guestsOf(g, id).includes(k));
    const met = await greet(way);
    if (ctx.step().id !== step || met < 0) return;
    // 방금 손님을 맞았는데 이 길로 구해 올 것이 없으면 여기서 끝낸다. 가고 싶으면 타는 곳을 다시 누르면 된다
    if (waiting && !there.some((k) => planServe(ctx.game(), id).fetch[k] > 0)) return;
    return choose(way);
  }

  // 이웃 지역에서 생긴 일(만화). heard: 이야기를 들려준 지역
  const heard = new Set();
  const trouble = (kind, to, type) => { const { cuts, scene } = troubleOf(kind, { g: ctx.game(), id, to, type }); return h('div.toon', null, comic(cuts, scene).el); };

  // 찾아온 이웃 손님. 사는 쪽이 움직인다: 이웃은 자기 지역에서 오는 길로 와서 우리 것을 사 가고(사람이면 모셔 가고) 동전을 낸다.
  // 돌려주는 값: 맞이한 손님 수. 창을 그냥 닫았으면 -1
  async function greet(way) {
    let met = 0;
    for (const k of reach(way)) {
      const g = ctx.game();
      if (!guestsOf(g, id).includes(k)) continue;
      const step = ctx.step().id;
      const ours = product(id);
      const person = ours.as === 'person';
      const n = makes(g, id);
      const pay = n * sellPrice(g, id);
      const who = { type: guestFace(g, id, k), name: `${land(k)} 손님`, happy: true };
      const { color } = ISLANDS[k];
      const first = !heard.has(k);
      const sold = Object.values(mine().served ?? {}).some((n) => n > 0); // 오늘 벌써 온 손님이 있었나
      if (first) { // 처음 온 손님은 그 지역에서 생긴 일을 만화로 보여 준다(12/30 선생님)
        if (!(await talk({ who: { ...who, happy: false }, color, text: HELLO[heard.size % HELLO.length][0](land(k)), body: trouble('guest', k, who.type), wide: true, choices: [{ label: HELLO[heard.size % HELLO.length][1], value: true, tone: 'main' }] })) || ctx.step().id !== step) return -1;
        heard.add(k);
      }
      const ok = await carry({ // 손님마다, 올 때마다 까닭을 말한다(12/30 선생님)
        who, color, text: first ? `고마워요, 촌장님! ${josa(ours.name, '을')} ${person ? '모셔 가고' : '사 가고'} 싶어요.` : `촌장님~ ${land(k)}에서 왔어요! ${(!sold && dayAsk(step, ours, g.quake?.fixed)) || guestAsk(ours, g.turn - 2 + IDS.indexOf(k))}`,
      }, {
        hint: person ? `${josa(ours.name, '을')} 끌어서 손님과 함께 보내요` : `${josa(ours.name, '을')} 끌어서 손님에게 팔아요`,
        things: Array.from({ length: n }, (_, i) => ({ id: i + 1, pic: goodsArt(ours, ours.name) })),
        boxes: [{ id: k, label: `${land(k)} 손님`, sub: `동전 ${pay}개를 벌어요`, pic: face(who.type, true) }],
      });
      if (!ok) return -1;
      if (!(await send({ type: 'sell', guest: k }, step))) return -1;
      met += 1;
      await take('ui-coin', who, LINE.paid(ours, pay), pay, { color, quick: !first }); // 다시 온 손님은 말 상자 없이 동전만 건넨다(날마다 같은 말을 되풀이하지 않게)
      if (ctx.step().id !== step) return -1;
      toast(person ? `${josa(ours.name, '이')} ${land(k)}에 도우러 갔어요. 동전 ${pay}개를 벌었어요!` : `${land(k)} 손님이 ${josa(ours.name, '을')} 사 갔어요. 동전 ${pay}개를 벌었어요!`, { icon: 'ui-coin' });
      ctx.baton();
      ctx.touch();
      await wait(450);
      if (ctx.step().id !== step) return -1;
    }
    return met;
  }

  // 가는 곳 고르기. 이 타는 곳에서 갈 수 있는 곳만 보여 준다. 처음 가는 곳에 무엇이 있는지는 가는 길에 두리와 알아맞힌다
  async function choose(way) {
    const g = ctx.game();
    const there = reach(way);
    const who = { art: way.art, name: way.place };
    const open = there.filter((k) => roomOf(g, id, k) > 0 && !isBroken(g, k));
    if (!open.length) {
      const cut = there.find((k) => isBroken(g, k));
      return void talk({ who, text: cut ? `${way.cut}. ${land(cut)}에 갈 수 없고, 손님도 오지 못해요.` : `오늘은 ${josa(way.ride, '을')} 타고 다녀왔어요. 다음 날에 또 가요.` });
    }
    if (mine().coins < RULES.price) return void talk({ who, text: guestsOf(g, id).length ? '동전이 없어요. 찾아온 손님을 먼저 만나 보세요.' : '동전을 다 썼어요. 오늘은 더 살 수 없어요.' });
    const need = g.plain && aimOf(planQuests(g, id, ctx.step(), ctx.known())); // 지금 이 길로 구하러 가는 중이면 다시 묻지 않고 떠난다
    const to = need?.id === 'trade' && open.includes(need.to) ? need.to : await talk(there.length === 1
      ? { who, text: `${josa(way.ride, '을')} 타고 ${josa(land(open[0]), '으로')} 갈까요?`, choices: [{ label: '나중에 갈래요', value: null }, { label: '출발!', value: open[0], tone: 'main', me: `${josa(land(open[0]), '으로')} 출발!` }] }
      : {
        who, text: `${josa(way.ride, '을')} 타고 어디로 갈까요?`, wide: true,
        choices: there.map((k) => ({
          label: land(k), sub: isBroken(g, k) ? way.cut : mine().bought[k] > 0 ? '다녀왔어요 ✓' : ride.knows(k) ? product(k).name : `${josa(placeOf(product(k)).name, '이')} 있어요`, // 무엇이 나는지는 가서 알게 하고, 까닭을 따져 고를 실마리만 준다
          art: ride.knows(k) ? goodsArt(product(k), '') : way.art, value: k, off: !open.includes(k), tone: `ticket t${k}`, me: `좋아, ${josa(land(k), '으로')} 출발!`,
        })),
      });
    if (!to || away) return; // 빠르게 두 번 눌러도 한 번만 떠난다
    const step = ctx.step().id;
    trip = visit(to);
    await trip;
    trip = null;
    if (ctx.step().id !== step) return;
    const left = aimOf(planQuests(ctx.game(), id, ctx.step(), ctx.known()));
    if (!ctx.game().plain && left?.id === 'trade' && left.target === `${way.spot}:${id}` && !isOpen()) await choose(way); // 같은 곳에서 더 갈 데가 있다
  }

  // 미리 보기(주소 옵션 ?solo=1&fly=B): 혼자 해 보기에서 초대받은 것처럼 그 지역에 비행기로 한 번 다녀온다. 초대장이 없으니 한마디는 남기지 않는다
  const flyTo = ctx.solo && new URLSearchParams(location.search).get('fly');
  if (flyTo && flyTo !== id && IDS.includes(flyTo)) {
    let calm = 0; // 여는 이야기의 창과 창 사이 틈에 떠나지 않게, 2초쯤 창이 없을 때까지 기다린다
    const timer = setInterval(() => {
      const g = ctx.game();
      if (!g.trade || g.step !== 'turn' || ctx.step().kind !== 'day' || away || called || isOpen() || isBroken(g, id) || isBroken(g, flyTo)) return void (calm = 0);
      if (++calm < 3) return;
      clearInterval(timer);
      goTo(flyTo, FLY);
    }, 800);
  }

  // 친구 촌장이 보낸 초대장 n을 받고 간다: 타는 곳까지 걸어가 바로 떠난다
  async function goTo(to, n) {
    if (away || called) return;
    const step = ctx.step().id;
    called = true;
    try {
      world.callPlane?.(id); // 초대받아 갈 때는 비행기를 탄다: 선착장 옆 물에 대 놓는다
      await Promise.race([world.walkTo(`${SKY.spot}:${id}`), wait(7000)]);
      if (ctx.step().id !== step) return;
      trip = visit(to, n);
      await trip;
      trip = null;
    } finally {
      called = false;
    }
  }

  // letter: 초대장 번호. 초대받아 왔으면 비행기를 타고(SKY), 살 것이 없어도 구경하고, 떠날 때 한마디 남긴다
  async function visit(to, letter = null) {
    const step = ctx.step().id;
    const way = letter ? SKY : wayTo(id, to);
    let got = 0;
    away = true;
    world.setInput(false);
    try {
      ctx.away(to);
      const plan = await ride.out(to, way); // 가는 길에 두리와 정한 수
      if (ctx.step().id !== step) return;
      const g = ctx.game();
      const p = product(to);
      const person = p.as === 'person';
      const most = g.plain ? Math.min(roomOf(g, id, to), Math.max(1, planServe(g, id).fetch[to])) : makes(g, to);
      const purse = mine().coins;
      const who = person ? { product: p, name: `${land(to)} ${p.name}` } : { type: g.islands[to].residents[0].type, name: `${land(to)} 가게`, happy: true };
      const color = ISLANDS[to].color;
      const unit = person ? '명' : '개';
      const guest = letter && (planServe(g, id).fetch[to] < 1 || purse < RULES.price); // 오늘은 구할 것이 없는 손님
      if (guest) {
        await talk({ who, color, text: `어서 오세요, ${land(id)} 촌장님! 초대받아 오셨군요. 마음껏 둘러보세요!`, choices: [{ label: '고마워요!', value: true, tone: 'main' }] });
        if (ctx.step().id === step) await look(to, way, step, true);
        if (ctx.step().id === step && letter !== FLY) await leaveWord(to, letter, step);
        return;
      }
      if (!g.history.some((d) => IDS.some((k) => d.islands[id].bought[k])) && !others(id).some((k) => mine().bought[k])) await sample(who, p, color); // 처음 간 가게에서는 세 가지를 모두 써 본다
      if (ctx.step().id !== step) return;
      // 한 번에 하나씩 묻는다. 몇 개는 가는 길에 두리와 정했으면 다시 묻지 않는다
      const count = most === 1 ? 1 : (plan && plan <= purse ? plan : null) ?? await talk({
        who, color, text: `어서 오세요, 촌장님! ${person ? '몇 명이 도우러 갈까요?' : '몇 개 드릴까요?'}`,
        choices: Array.from({ length: most }, (_, i) => i + 1).map((n) => ({ label: `${n}${unit}`, sub: `동전 ${n * RULES.price}개부터`, value: n, off: purse < n * RULES.price, me: person ? `${n}명이 도와주세요!` : `${n}개 주세요!` })),
      });
      // 다음은 어떤 것으로 살지. 값, 주민의 기쁨, 남는 동전을 견준다. 어느 것이 낫다는 표시는 하지 않는다
      const more = others(id).flatMap((k) => (k === to ? [] : Array.from({ length: planServe(g, id).fetch[k] }, () => k))); // 오늘 다른 곳에서 더 살 것
      const tip = more.length ? `촌장님, 오늘 ${land(more[0])}에서 구할 것도 생각해야 해! 동전을 남겨 두자.` : step === 'day7' ? '오늘이 마지막 날이야. 어떻게 쓰면 가장 좋을지 잘 비교해 보자!' : mine().factories < RULES.factoryMax ? `동전을 다 쓰면 ${josa(placeOf(mine().product).name, '을')} 하나 더 지을 동전이 안 모여. 잘 비교해 보자!` : '값과 하트를 잘 비교해 보자!';
      let grade = null;
      while (count && ctx.step().id === step) {
        grade = await carry({
          who, color, wide: true, text: `${most === 1 ? '어서 오세요, 촌장님! ' : ''}${person ? '누가 도우러 갈까요?' : `어떤 ${josa(p.name, '으로')} 드릴까요?`}`,
          body: h('div.budget', null, h('p.duritip', null, face('duri', true), h('span', null, tip)),
            h('p.ask', null, `가진 동전 ${purse}개`, more.length ? [' · 오늘 더 살 것 ', more.map((k) => goodsArt(product(k)))] : '')),
        }, {
          need: 1, hint: `하나를 골라 ${way.ride}${person ? '에 태워요' : '에 실어요'}. 끌어서 옮겨 보세요`,
          boxes: [{ id: 'ride', label: person ? `${way.ride}에 태우기` : `${way.ride}에 싣기`, pic: art(way.art) }],
          things: GRADES.slice(1).map((x) => {
            const cost = x.price * count;
            return {
              id: x.id, off: purse < cost, pic: gradeArt(p, x.id), label: gradeName(p, x.id),
              sub: h('span.price', null, priceTag(cost), h('span', null, joys(x.id)), h('em', null, purse < cost ? `동전이 ${cost - purse}개 모자라요` : `남는 동전 ${purse - cost}개`)),
            };
          }),
        });
        const left = purse - (GRADES[grade]?.price ?? 0) * count;
        const enough = more.length * RULES.price;
        if (!grade || grade === 1 || left >= enough || purse - RULES.price * count < enough || ctx.step().id !== step) break;
        if (await talk({
          who: DURI, text: `촌장님, 이것을 고르면 동전이 ${left}개 남아. ${land(more[0])}에서 ${josa(product(more[0]).name, '을')} 못 ${product(more[0]).as === 'person' ? '모셔 와' : '사 와'}. 그래도 괜찮을까?`,
          choices: [{ label: '다시 비교해 볼게', value: false }, { label: '그래도 이것으로 할래', value: true }], close: false, lock: 350,
        })) break;
        grade = null;
      }
      if (grade) react(PICKED[grade], 'happy');
      if (grade && (await send({ type: 'trade', to, count, grade }, step))) {
        got = count;
        fly(gradePic(p, grade), rectOf(document.getElementById('stage')), rectOf(slotEl(to)), { size: 72 });
        toast(`${josa(p.name, person ? '이' : '을')} ${way.ride}에 ${person ? '탔어요' : '실었어요'}.`, { icon: way.art });
        ctx.baton();
        await wait(500);
        if (!ctx.local().pickWhy && ctx.step().id === step) { // 하루에 한 번, 고른 까닭을 말해 본다. 저녁 보고서가 이 말을 읽어 준다
          const said = purse < GRADES[2].price * count // 가장 싼 것만 살 수 있었던 날
            ? ['살 수 있는 것이 이것뿐이어서', '하나라도 먼저 구해 주고 싶어서']
            : ['주민이 더 기뻐할 것 같아서', '동전을 남겨 더 살 것이 있어서', '이만큼이면 충분해서'];
          const pick = await talk({ who: DURI, close: false, lock: 300, text: '촌장님, 왜 이것으로 골랐어?', choices: said.map((label) => ({ label, value: label, mood: 'happy' })) });
          if (pick) { Object.assign(ctx.local(), { pickWhy: pick, only: purse < GRADES[2].price * count }); ctx.touch(); }
        }
      }
      if (ctx.step().id === step) await look(to, way, step, !!letter);
      if (letter && letter !== FLY && ctx.step().id === step) await leaveWord(to, letter, step);
    } finally {
      await ride.home(to, got, ctx.step().id !== step, way);
      away = false;
      ctx.away(null);
      world.setInput(true);
      ctx.touch();
    }
    if (got && ctx.step().id === step) await filled(to, got);
  }

  // 1차시에 가장 아쉬웠던 것이 이웃에서 처음 온 순간: 못 지은 것을 교류로 채웠다는 것을 눈앞에서 짚는다. 한 번만
  async function filled(to, got) {
    const g = ctx.game();
    const miss = g.towns?.[id]?.miss;
    const p = product(to);
    if (!miss || BUILDINGS[miss].icon !== p.icon || mine().bought[to] > got || g.history.some((d) => d.islands[id].bought[to])) return;
    const person = p.as === 'person';
    sound('great');
    await talk({
      who: DURI, wide: true, close: false, text: `촌장님, 기억나? 가장 아쉬워했던 ${BUILDINGS[miss].name}! 우리는 못 지었는데, ${land(to)}에서 ${josa(p.name, '이')} ${person ? '와 주었어' : '왔어'}!`,
      body: h('div.heartway.filledway', null, h('figure', null, h('span', null, art(`town-${miss}`, '')), h('figcaption', null, '우리가 못 지은 것')), h('i.arrow', { 'aria-hidden': 'true' }), h('figure', null, h('span', null, goodsArt(p, '')), h('figcaption', null, `${josa(land(to), '과')} 교류`))),
      choices: [{ label: '못 지은 것을 교류로 채웠어!', value: true, tone: 'main', mood: 'happy' }],
    });
  }

  // 세 가지를 모두 써 보고 무엇이 달랐는지 아이가 말한다. 그다음에 산다
  async function sample(who, p, color) {
    const step = ctx.step().id;
    const seen = new Set();
    const pic = (x) => h('span.price', null, priceTag(x.price), h('span', null, joys(x.id)));
    while (seen.size < 3) {
      const r = ctx.game().islands[id].residents[0];
      const n = await carry({
        who, color, close: false, text: seen.size ? `다른 것도 ${p.as === 'person' ? '살펴보세요' : '써 보세요'}, 촌장님! ${3 - seen.size}가지 남았어요.` : `촌장님, 처음 오셨죠? 고르기 전에 세 가지를 모두 ${p.as === 'person' ? '살펴보세요' : '써 보세요'}!`,
      }, {
        need: 1, hint: `하나씩 끌어서 ${r.name}에게 ${p.as === 'person' ? '맡겨' : '건네'} 보세요`, boxes: [{ id: r.id, label: r.name, pic: face(r.type, true) }],
        things: GRADES.slice(1).map((x) => ({ id: x.id, off: seen.has(x.id), pic: gradeArt(p, x.id), label: gradeName(p, x.id), sub: seen.has(x.id) ? pic(x) : h('span.price', null, priceTag(x.price)) })),
      });
      if (!n || ctx.step().id !== step) return;
      seen.add(n);
      sound('hit', n * 2);
      await talk({ who: { ...ctx.game().islands[id].residents[0], happy: n > 1 }, text: tryOf(p)[n - 1], body: h('p.ask.joys', null, pic(GRADES[n])), choices: [{ label: '알겠어요', value: true, tone: 'main' }], close: false });
    }
    const no = [];
    for (;;) {
      const pick = await talk({
        who, color, close: false, text: no.length ? '값과 하트를 다시 비교해 보세요. 어떻게 달랐나요?' : '세 가지를 비교해 보니 무엇이 달랐나요?',
        body: h('div.trio', null, GRADES.slice(1).map((x) => h('span', null, gradeArt(p, x.id), h('b', null, gradeName(p, x.id)), pic(x)))),
        choices: (p.as === 'person' ? [['same', '값이 모두 같았어요'], ['more', '솜씨가 좋을수록 값도 비쌌어요'], ['useless', '초보는 도울 수 없었어요']] : [['same', '값이 모두 같았어요'], ['more', '좋은 것일수록 값도 비쌌어요'], ['useless', '싼 것은 쓸 수 없었어요']]).map(([value, label]) => ({ label, value, off: no.includes(value), mood: value === 'more' ? 'happy' : 'calm' })),
      });
      if (!pick || ctx.step().id !== step || pick === 'more') break;
      no.push(pick);
    }
    await talk({ who, color, close: false, text: p.as === 'person' ? '맞아요! 값은 하루 도와주신 데 드리는 동전이에요. 솜씨만 보면 다른 주민을 도울 동전이 모자랄 수 있으니 잘 비교해 주세요!' : '맞아요! 비싼 것만 사면 다른 주민 것을 살 동전이 모자랄 수 있어요. 잘 비교해 골라 주세요!', choices: [{ label: '비교해 볼게요', value: true, tone: 'main' }] });
  }

  // ── 이웃 지역 구경 ──
  // 장을 본 뒤 마음대로 걸어 다닌다. 돌아갈 때는 아래 큰 단추를 누르거나 타고 온 곳에 닿으면 된다
  async function leaveWord(to, n, step) {
    const word = await talk({ who: DURI, text: `초대해 준 ${land(to)} 촌장님에게 한마디 남기고 가자!`, wide: true, close: false, choices: Object.entries(INVITE_WORD).map(([value, label]) => ({ value, label })) });
    if (word && ctx.step().id === step) await ctx.send({ type: 'invite', step, op: 'came', n, word }).then(() => toast('한마디를 남겼어요.', { icon: 'ui-balloon' }), () => {});
  }
  async function look(to, way, step, invited = false) {
    // 이 지역의 일을 아직 안 해 봤으면 먼저 권하고 일터까지 데려간다(12/30 선생님: 체험이 빠진 줄 아셨다). 해 볼 때까지 올 때마다 권한다
    const there = ctx.game().islands[to];
    const fresh = !tried.has(to) && !isBroken(ctx.game(), to);
    let stay = 'look';
    if (fresh || (!invited && ride.visits(to) === 1)) {
      stay = await talk({ who: DURI, close: false, text: fresh ? `${land(to)}에 왔다! ${placeOf(there.product).name}에서 일을 직접 해 볼 수 있대. 해 볼까?` : `${land(to)}에 왔다! 구경하고 갈까?`, choices: [
        { label: '바로 돌아가기', value: 'home', me: '바로 돌아가자!' },
        { label: fresh ? '구경만 할래' : '구경할래!', value: 'look', tone: fresh ? '' : 'main' },
        ...(fresh ? [{ label: `${playOf(there.product, there.climate).title}`, value: 'work', tone: 'main', me: '좋아, 해 보자!' }] : []),
      ] });
      if (!stay || stay === 'home' || ctx.step().id !== step) return;
    }
    if (stay === 'look') toast('다 보면 ‘돌아가기’를 눌러요.', { icon: way.art });
    await new Promise((leave) => {
      tour = { to, way, seen: new Set(), spots: new Set(), leave, eager: stay === 'work' };
      document.body.classList.add('touring');
      world.setInput(true);
      ctx.touch();
      if (stay === 'work') { // 닿으면 sight()가 체험을 연다. 가는 동안에는 '돌아가기'를 감춘다(급한 아이가 눌러 체험을 지나친다)
        document.body.classList.add('heading');
        toast(`${josa(placeOf(there.product).name, '으로')} 가고 있어요!`, { icon: way.art });
        Promise.race([world.walkTo(`workshop:${to}`), wait(8000)]).finally(() => document.body.classList.remove('heading'));
      }
    });
    tour = null;
    document.body.classList.remove('touring');
    world.setInput(false);
    ctx.touch();
    if (ctx.step().id === step) await Promise.race([world.walkTo(`${way.spot}:${to}`), wait(7000)]); // 타고 온 곳까지 걸어간다
  }

  // 구경하다가 만난 주민과 건물
  async function sight(target) {
    const { to, way, seen, spots } = tour;
    const g = ctx.game();
    const there = g.islands[to];
    const p = product(to);
    const ours = product(id);
    const color = ISLANDS[to].color;
    const [kind, a] = target.split(':');
    const say = (who, text, more = {}) => talk({ who, text, color, ...more });
    if (kind === 'resident') {
      const i = there.residents.findIndex((r) => r.id === a);
      const r = there.residents[i];
      if (!r) return;
      const stories = [
        () => [SHAPE[to]],
        () => (g.plain ? [`${call(r)} ${needOf(product(wantOf(r, to)), turnOf(r))} 이웃 마을에서 와 주면 좋겠어요!`] : [`${call(r)} 저는 ${quote(traitName[r.fav], '이')} 제일 좋아요. ${ours.name}도 그 별이 많으면 좋겠어요!`, h('p.ask.look-stars', null, `우리 ${ours.name}의 ‘${traitName[r.fav]}’`, stars(mine().stars[r.fav]))]),
        () => {
          const want = r.needs.includes(id) ? `촌장님네 ${ours.name}` : product(r.needs.find((k) => k !== to)).name; // 이 주민에게 정말로 필요한 이웃 것
          return [r.happy ? `${want} 덕분에 저도 행복해졌어요. 고마워요!` : `${land(to)}에는 ${p.name}만 있어요. ${want}도 꼭 필요해요!`];
        },
        () => [there === 'D' && climateOf(there).id === 'hot' ? '여기는 겨울에도 따뜻한 편이라 귤과 야자나무가 잘 자라요.' : WEATHER[climateOf(there).id]],
      ];
      const [text, body] = stories[i % 4]();
      await say(r.happy ? { ...r, happy: true } : r, text, { body });
      seen.add(r.id);
      return ctx.touch();
    }
    if (a !== to) return;
    if (kind === way.spot) {
      if (await say({ art: way.art, name: way.place }, `${josa(way.ride, '을')} 타고 ${josa(land(id), '으로')} 돌아갈까요?`, { choices: [{ label: '더 구경할래요', value: false }, { label: '돌아가기', value: true, tone: 'main' }] })) tour?.leave();
      return;
    }
    const n = makes(g, to);
    const person = p.as === 'person';
    const built = g.towns?.[to] && lotsOf(g.towns[to])[Number(target.split(':')[2])];
    const tell = {
      town: () => built && say({ art: `town-${built}`, name: BUILDINGS[built].name }, `${ctx.group(to) ? `${ctx.group(to)}모둠이` : '이 마을 촌장님이'} 지은 ${josa(BUILDINGS[built].name, '이에요')}. ${BUILDINGS[built].line}.`),
      workshop: async () => {
        const who = person ? { product: p, name: p.name } : { type: 'auntie', name: placeOf(p).keeper, happy: true };
        const text = person ? `어서 와요! 우리 마을에서는 하루에 네 지역으로 ${n}명씩 도우러 가요.` : `어서 와요! 여기서 ${josa(p.name, '을')} 만들어 하루에 네 지역으로 ${n}개씩 보내요.`;
        const eager = tour.eager; // 해 보기로 하고 온 길이면 다시 묻지 않는다
        tour.eager = false;
        if (!eager && (await say(who, text, isBroken(g, to) ? {} : { choices: handsOffer(to) })) !== 'hands') return;
        await hands(to, who);
        if (eager && tour) toast('더 둘러보아도 좋아요. 다 보면 ‘돌아가기’를 눌러요.', { icon: way.art });
      },
      board: () => say({ art: 'ui-map', name: '게시판' }, `${land(to)}에는 ${product(to).name}만 있어요.`, { body: trouble('lack', to), wide: true }),
      plot: () => say({ art: 'ui-factory', name: '빈터' }, there.factories + there.labs ? `${josa(land(to), '은')} ${placeOf(p).name} ${there.factories}곳과 연구소 ${there.labs}곳을 지었어요.` : '아직 빈터예요. 무엇을 지을지 고르고 있어요.'),
    }[kind] ?? (() => say({ art: way.art, name: way.place }, `우리는 ${josa(way.ride, '을')} 타고 왔어요. ${way.place}에서 돌아가요.`));
    await tell();
    spots.add(kind);
    ctx.touch();
  }

  // ── 짓기 ──
  async function plot() {
    const g = ctx.game();
    const l = mine();
    const step = ctx.step().id;
    const who = { art: 'ui-factory', name: '빈터' };
    if (ctx.step().kind !== 'day' || !g.build) return void talk({ who, text: `여기는 빈터예요. 동전을 모으면 ${josa(placeOf(mine().product).name, '을')} 두 곳 더 지을 수 있어요.` });
    if (step === 'day7') return void talk({ who, text: '오늘은 마지막 날이라 새로 지어도 쓸 날이 없어요. 남은 동전은 주민에게 필요한 것을 사는 데 써요!' });
    if (isBroken(g, id)) return void talk({ who, text: '지금은 우리 지역을 돌보는 일이 먼저예요.' });
    if (l.noBuild) return void talk({ who, text: '우리 건축가가 이웃 지역을 도우러 갔어요. 내일은 돌아와요.' });
    const person = l.product.as === 'person';
    const place = placeOf(l.product);
    const what = await askBuild(ctx, () => ctx.step().id === step);
    if (!what) return;
    if (what === 'save') {
      ctx.local().saved = true;
      return ctx.touch();
    }
    let trait;
    if (what === 'lab' && !g.plain) {
      trait = await talk({
        who: { art: 'ui-lab', name: '연구소' }, text: '어떤 성질을 더 좋게 만들까요?', wide: true,
        choices: TRAITS.map((t) => ({ label: t.name, sub: `별 ${l.stars[t.id]}개`, art: TRAIT_ART[t.id], value: t.id, off: l.stars[t.id] >= RULES.starMax })),
      });
      if (!trait) return;
    }
    if (!(await send({ type: 'build', what, trait }, step))) return;
    if (!(await buildByHand({ pic: what === 'lab' ? 'ui-lab' : place.art, name: what === 'lab' ? '연구소' : place.name, still: () => ctx.step().id === step }))) return ctx.touch();
    await Promise.race([world.play('build', { island: id, what }), wait(4500)]);
    if (ctx.step().id !== step) return;
    toast(what === 'lab' ? g.plain ? `연구소를 지었어요! ${josa(l.product.name, '이')} 더 좋아져서 손님이 동전을 더 내요.` : `연구소를 지었어요! ‘${traitName[trait]}’ 별이 늘었어요.` : `${place.made} 내일부터 ${person ? `${josa(l.product.name, '이')} 1명씩 더 생겨요` : `${josa(l.product.name, '을')} 1개씩 더 만들어요`}.`, { icon: what === 'lab' ? 'ui-lab' : place.art });
    ctx.baton();
    ctx.touch();
  }

  // ── 구조 본부 ──
  async function survey(spot) {
    const p = mine().product;
    const step = ctx.step().id;
    const text = {
      dock: '널빤지가 부러졌어요. 고칠 사람이 있어야 배가 다시 떠요.',
      workshop: p.as === 'person' ? `벽에 금이 갔어요. ${josa(p.name, '은')} 우리 지역 사람들을 돌보느라 떠날 수 없어요.` : `벽에 금이 갔어요. 고칠 때까지 ${josa(p.name, '을')} 만들 수 없어요.`,
      road: '길이 갈라졌어요. 천막에서 지낼 주민에게 따뜻한 밥도 필요해요.',
    }[spot];
    const done = ctx.game().quake.found.includes(spot);
    await talk({ who: { art: 'ui-quake', name: { dock: '선착장', workshop: placeOf(p).name, road: '길' }[spot] }, text, choices: [{ label: done ? '알겠어요' : '수첩에 적기', value: true }] });
    if (ctx.step().id !== step) return;
    if (!done && (await send({ type: 'survey', spot }, step))) ctx.baton();
    ctx.touch();
  }

  async function letter() {
    const step = ctx.step().id;
    const box = pleaOf(ctx, id);
    const need = new Set(box.need);
    const local = ctx.local();
    const area = h('textarea', { maxlength: '120', rows: '3', placeholder: PLEA_HINT, oninput: () => { local.draft = area.value; ctx.touch(); } });
    area.value = local.draft ?? box.letter;
    const chip = (key, label, icon) => {
      const b = h('button.chip', { type: 'button', 'aria-pressed': String(need.has(key)), onclick: () => { need.has(key) ? need.delete(key) : need.add(key); b.setAttribute('aria-pressed', String(need.has(key))); } }, art(icon, '', 'mini'), label);
      return b;
    };
    const close = sheet('이웃 지역에 보내는 부탁 글', h('div.letter', null,
      h('p', null, '무엇이 필요한지 고르고, 하고 싶은 말을 써 주세요.'),
      h('div.chips', null, chip('people', '고칠 사람', 'ui-hammer'), chip('money', '천막과 밥을 살 동전', 'ui-coin'), chip('cheer', '응원하는 말', 'ui-heart')),
      area,
      h('button.main', { type: 'button', onclick: async () => {
        const text = area.value.trim();
        if (text && !letters(text)) return toast('부탁하는 말을 낱말로 써 주세요.', { kind: 'warn' });
        if (!need.size && !text) return toast('필요한 것을 하나 골라 주세요.', { kind: 'warn' });
        if (!(await ctx.answer({ need: [...need], letter: text }, null, step))) return;
        close();
        delete local.draft;
        toast('부탁 글을 보냈어요.', { icon: 'ui-aid' });
        ctx.touch();
      } }, '보내기'),
    ));
  }

  // ── 주민 수첩 ──
  function book() {
    sheet('주민 수첩', h('div.book', null, mine().residents.map((r) =>
      h('div.page', { class: r.happy ? 'happy' : r.met ? 'met' : '' }, face(r.type, !!r.happy, ''), h('b', null, r.name),
        r.met && ctx.game().plain ? null : r.met ? h('span.stamp', null, art(TRAIT_ART[r.fav], ''), traitName[r.fav]) : h('span.unknown', null, '아직 몰라요'),
        r.met ? h('span.needs', { title: '행복에 필요한 것' }, r.needs.map((k) => goodsArt(product(k)))) : null, r.happy ? art('ui-heart', '행복해졌어요', 'heart') : null))));
  }

  // 걸음이 바뀌면 가던 길을 접고 바로 돌아온다. 움직임을 줄인 기기에서도 1초쯤 걸리므로, 줄어들지 않는 진짜 시간으로 기다린다.
  return {
    book, knows: ride.knows, called: goTo,
    // 구경하는 동안 화면이 볼 것. 구경 중이 아니면 null
    tour: () => tour && {
      to: tour.to, way: tour.way, leave: tour.leave,
      list: [
        { id: 'talk', text: '주민과 이야기하기', count: Math.min(3, tour.seen.size), need: 3, done: tour.seen.size >= 3, optional: true },
        { id: 'work', text: `${placeOf(product(tour.to)).name}에서 일해 보기`, done: tried.has(tour.to), optional: true },
      ],
      bubbles: Object.fromEntries(ctx.game().islands[tour.to].residents.filter((r) => r.happy || !tour.seen.has(r.id)).map((r) => [r.id, tour.seen.has(r.id) ? 'heart' : 'talk'])),
    },
    settle() {
      tour?.leave();
      if (trip) ride.stop();
      return Promise.race([trip, new Promise((r) => setTimeout(r, 6500))]);
    },
  };
}
