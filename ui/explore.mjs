// 우리 지역에서 하는 일: 둘러보기, 주민 만나기, 이웃 지역에 다녀오기(장 보기와 구경), 전하기, 짓기, 부서진 곳 살피기.
// 3D 세계(world)는 어디에 닿았는지만 알려 주고, 무슨 이야기를 할지는 모두 여기서 정한다.
import { IDS, ISLANDS, TRAITS, RULES, WAYS, climateOf, isBroken, makes, others, placeOf, planServe, ridesOf, stuckAt, wayOf, waysFrom } from '../engine.mjs';
import { josa, letters } from '../ko.mjs';
import { h, art, goodsArt, face, stars, coins, toast, fly, rectOf, wait, TRAIT_ART } from './dom.mjs';
import { talk, sheet, isOpen } from './dialog.mjs';
import { planQuests, aimOf, canFactory, canLab, labFull } from './quests.mjs';
import { needBox, pleaOf, PLEA_HINT } from './steps.mjs';
import { createRide, DURI } from './ride.mjs';

const traitName = Object.fromEntries(TRAITS.map((t) => [t.id, t.name]));
const land = (id) => ISLANDS[id].name;
const quote = (w, kind) => `‘${w}’${josa(w, kind).slice(w.length)}`; // ‘편안함’이, ‘재미’가
// 구경할 때 이웃 주민이 들려주는 그 지역 이야기. 땅 모양은 늘 같고, 기후는 반마다 다르게 고를 수 있어서 나눠 둔다
const SHAPE = { A: '우리 지역은 땅이 넓고 평평해. 저 멀리까지 다 보이지?', B: '우리 섬에는 높은 절벽이 있어. 그 위에 올라가면 바다가 다 보여!', C: '우리 지역은 높은 산에 기대어 있어. 뒷산이 정말 크지?', D: '우리 섬은 모래밭이 넓어. 맨발로 걸으면 기분이 좋아!' };
const WEATHER = { mild: '여기는 사계절이 있어서 풀과 나무가 잘 자라.', hot: '여기는 일 년 내내 더워서 야자나무가 자라.', dry: '여기는 비가 적게 와서 모래와 선인장이 많아.', cold: '여기는 겨울이 길어서 눈이 쌓이고 바늘잎나무가 자라.' };
const slotEl = (id) => document.querySelector(`#crate [data-slot="${id}"]`);

// ctx: { world, me, game(), step(), send(msg), local(), touch(), baton(), solo }
import { playHands, playOf } from './hands.mjs';

export function createExplore(ctx) {
  const { world, me } = ctx;
  const id = me.island;
  const mine = () => ctx.game().islands[id];
  const product = (k) => ctx.game().islands[k].product;
  const ride = createRide(ctx); // 가는 길과 길동무 두리의 이야기
  let away = false;
  let trip = null; // 이웃 지역에 다녀오는 동안의 약속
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
    if (away) return;
    const [kind, a] = target.split(':');
    if (kind === 'resident') return resident(mine().residents.find((r) => r.id === a));
    if (a !== id) return;
    const way = Object.values(WAYS).find((w) => w.spot === kind);
    if (way) return stop(way);
    const spot = target.split(':')[2];
    await { workshop, board, plot, spot: () => survey(spot) }[kind]?.();
  });

  // 일터의 말 뒤에 붙는 체험 권하기. 한 번 해 본 곳에서는 '알겠어요'가 앞에 나온다
  const handsOffer = (k) => {
    const land = ctx.game().islands[k];
    const did = ctx.local().hands?.[k];
    return [{ label: '알겠어요', value: true, tone: did ? 'main' : '' }, { label: `${playOf(land.product, land.climate).title} 해 보기`, value: 'hands', tone: did ? '' : 'main' }];
  };
  const hands = async (k, who) => {
    if (await playHands(ctx, k, who)) ctx.local().hands = { ...ctx.local().hands, [k]: true };
  };

  // ── 일터(공장·양 목장·학교·과수원), 게시판 ──
  async function workshop() {
    const g = ctx.game();
    const p = mine().product;
    const person = p.as === 'person';
    const place = placeOf(p);
    const who = person ? { product: p, name: p.name } : { type: 'auntie', name: place.keeper, happy: true };
    if (ctx.step().kind === 'tour') {
      await talk({ who, text: `여기는 ${josa(place.name, '이에요')}. ${person ? `${p.name}도 ${josa(ridesOf(id), '을')} 타고 이웃 지역에 갈 수 있어요.` : `${place.from ?? '우리 지역은'} ${josa(p.name, '을')} 만들어요.`}`, choices: handsOffer(id) }).then((x) => {
        mark('work');
        return x === 'hands' && hands(id, who);
      });
      return;
    }
    if (isBroken(g, id)) return void talk({ who, text: '벽에 금이 가서 쉬고 있어요. 다친 사람은 없어요.' });
    const n = makes(g, id);
    if (ctx.step().kind === 'day' && g.turn === 1 && !ctx.local().work) {
      await talk({
        who, text: person ? '저는 하루에 네 지역에 한 번씩 갈 수 있어요. 우리 지역에 한 번, 이웃 지역 세 곳에 한 번씩이에요.' : `${p.name} 네 개를 만들었어요! 하나는 우리 지역 몫, 세 개는 이웃 지역 몫이에요.`,
        body: h('div.four', null, [id, ...others(id)].map((k) => h('span', null, goodsArt(p, ''), h('small', null, k === id ? '우리 지역' : land(k))))), choices: [{ label: person ? '우리 지역에 함께 가기' : '우리 몫 담기', value: true }],
      });
      if (ctx.step().kind !== 'day') return;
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
      who: { art: 'ui-map', name: '게시판' }, text: '주민마다 두 가지나 세 가지가 필요해요. 그런데 우리 지역이 만드는 것은 하나뿐이에요.',
      body: slots(IDS, { [id]: 1 }),
    });
    if (ctx.step().kind === 'tour') mark('board');
  }

  // ── 주민 ──
  async function resident(r) {
    if (!r) return;
    const g = ctx.game();
    const kind = ctx.step().kind;
    if (kind === 'tour') return void talk({ who: r, text: `안녕! 나는 ${josa(r.name, '이라')}고 해. ${land(id)}에 온 걸 환영해!` });
    if (r.happy) return void talk({ who: { ...r, happy: true }, text: `내 행복에는 ${josa(r.needs.map(land).join(', '), '이')} 다 들어 있어. 정말 고마워!`, body: slots(r.needs, { A: 1, B: 1, C: 1, D: 1 }) });
    if (!r.met) return meet(r);
    if (kind !== 'day' || g.step !== 'turn') return void talk({ who: r, text: `나는 ${quote(traitName[r.fav], '이')} 제일 좋아. 다음에 또 놀러 와!` });
    if (isBroken(g, id)) return void talk({ who: r, text: '깜짝 놀랐지만 나는 안전해. 이웃 지역 친구들이 도와주면 좋겠어.' });
    return give(r);
  }

  async function meet(r, tried = []) {
    const step = ctx.step().id;
    const pick = await talk({
      who: r, text: tried.length ? `음, 그것도 좋지만 조금 달라. 다시 들어 봐. “${r.say}”` : `“${r.say}”`,
      body: h('p.ask', null, `${josa(r.name, '은')} 무엇을 좋아할까요?`),
      choices: TRAITS.map((t) => ({ label: t.name, sub: t.hint, art: TRAIT_ART[t.id], value: t.id, off: tried.includes(t.id) })), wide: true,
    });
    if (!pick) return;
    if (!(await send({ type: 'meet', resident: r.id, guess: pick }, step))) return;
    if (pick !== r.fav) return meet(r, [...tried, pick]);
    ctx.local().met = true;
    toast(`${tried.length ? '이제 알았어요!' : '한 번에 알아맞혔어요!'} ‘${traitName[r.fav]}’ 도장을 수첩에 찍었어요.`, { icon: 'ui-stamps' });
    fly(TRAIT_ART[r.fav], rectOf(document.getElementById('stage')), rectOf(document.getElementById('book')));
    world.play('cheer', { island: id, resident: r.id });
    await talk({ who: { ...r, happy: true }, text: `맞아! 나는 이 ${r.needs.length === 2 ? '두' : '세'} 가지가 모이면 행복해질 것 같아.`, body: slots(r.needs), choices: [{ label: '수첩에 적을게요', value: true }] });
    if (ctx.step().id !== step) return;
    ctx.baton();
    ctx.touch();
  }

  async function give(r) {
    const g = ctx.game();
    const step = ctx.step().id;
    const missing = r.needs.filter((k) => ctx.stock()[k] < 1);
    const stopped = missing.find((k) => isBroken(g, k));
    if (stopped) { // 멈춘 지역 것이 필요한 주민은 오늘 기다릴 수밖에 없다
      await talk({ who: r, text: `나는 ${josa(product(stopped).name, '을')} 기다리고 있어. 그 칸이 비어 있네.`, body: slots(r.needs), choices: [{ label: '왜 비었을까?', value: true }] });
      if (ctx.step().id !== step) return;
      toast(`${josa(land(stopped), '이')} 멈춰서 ${josa(product(stopped).name, '이')} 못 왔어요.`, { icon: 'ui-quake' });
      return mark('tried');
    }
    if (missing.includes(id)) return void talk({ who: r, text: step === 'day1' ? `아직 상자가 비어 있네. ${placeOf(product(id)).name}에 먼저 들러 볼래?` : '오늘 것은 모두 전했구나. 내일 또 와 줄래?', body: slots(r.needs) });
    if (missing.length) {
      const more = g.trade && missing.every((k) => !mine().bought[k]); // 오늘 더 다녀오면 다 모을 수 있나
      const rides = waysFrom(id).filter((w) => missing.some((k) => wayOf(id, k) === w.id));
      const hello = product(id).as === 'person' ? `${josa(product(id).name, '이')} 와 줘서 고마워!` : `${josa(product(id).name, '은')} 고마워!`;
      await talk({
        who: r, text: `${hello} 그런데 ${missing.length > 1 ? '두' : '한'} 칸이 비어 있네.`,
        body: slots(r.needs), choices: [{ label: more ? '더 구해 올게요' : '왜 모자랄까?', value: true }],
      });
      if (ctx.step().id !== step) return;
      if (more) toast(`${rides.map((w, i) => josa(w.ride, i < rides.length - 1 ? '이나' : '을')).join(' ')} 타고 구해 와요.`, { icon: rides[0].art });
      else toast(g.trade ? '오늘 구해 온 것을 다 썼어요. 내일 또 구해 와요.' : '빈칸의 것은 어디에 있을까요? 저녁에 함께 생각해 봐요.', { icon: 'ui-crate' });
      if (!g.trade) mark('tried');
      return;
    }
    const ok = await talk({ who: { ...r, happy: true }, text: `우아, ${r.needs.length === 2 ? '두' : '세'} 가지가 다 있잖아! 이걸 나에게 주는 거야?`, body: slots(r.needs), choices: [{ label: '네, 받으세요!', value: true, tone: 'main' }] });
    if (!ok) return;
    if (!(await send({ type: 'deliver', resident: r.id }, step))) return;
    const thanks = ctx.game().events.findLast((e) => e.type === 'happy' && e.resident === r.id)?.thanks ?? Object.fromEntries(r.needs.map((k) => [k, g.islands[k].stars[r.fav]]));
    fly('ui-heart', rectOf(document.getElementById('crate')), rectOf(document.getElementById('total')), { size: 60 });
    document.body.classList.add('busy');
    world.setInput(false);
    await Promise.race([world.play('happy', { resident: r.id, island: id }), wait(4500)]);
    document.body.classList.remove('busy');
    if (ctx.step().id !== step) return; // 기뻐하는 동안 선생님이 다음으로 넘겼다
    world.setInput(true);
    ctx.baton();
    if (ctx.game().turn <= 3) {
      await talk({
        who: { ...r, happy: true }, text: `나는 ‘${traitName[r.fav]}’ 별이 많을수록 더 고마워. 만들어 준 지역에 고마움 동전을 보낼게!`,
        body: h('div.thanks', null, r.needs.map((k) => h('div', { style: { '--isle': ISLANDS[k].color }, class: k === id ? 'mine' : '' }, goodsArt(product(k), ''), h('small', null, land(k)), stars(thanks[k]), coins(thanks[k])))), choices: [{ label: '고마워요!', value: true }],
      });
    } else toast(`${josa(r.name, '이')} 행복해졌어요! 고마움 동전 +${thanks[id]}`, { icon: 'ui-heart' });
    fly('ui-coin', rectOf(document.getElementById('stage')), rectOf(document.getElementById('purse')));
    world.play('coins', { island: id, n: thanks[id] });
    ctx.touch();
  }

  // ── 타는 곳(트럭 타는 곳, 기차역, 선착장)과 이웃 지역 ──
  // 타는 곳마다 갈 수 있는 이웃이 다르다. way는 engine.mjs의 WAYS 가운데 하나
  const reach = (way) => others(id).filter((k) => wayOf(id, k) === way.id);
  async function stop(way) {
    const g = ctx.game();
    const there = reach(way);
    if (!there.length) return;
    const who = { art: way.art, name: way.place };
    if (ctx.step().kind === 'tour') {
      const far = there.length > 1 ? `이웃 지역 ${there.length > 2 ? '세' : '두'} 곳이` : josa(land(there[0]), '이');
      await talk({ who, text: `${{ road: '산 너머에', rail: '기찻길 끝에', sea: '바다 건너에' }[way.id]} ${far} 있어요. 아직 ${josa(way.ride, '이')} 없어서 갈 수 없어요.` });
      return way.id === 'sea' ? mark('dock') : undefined;
    }
    if (isBroken(g, id)) return void talk({ who: { art: 'ui-quake', name: { road: '막힌 산길', rail: '끊긴 기찻길', sea: '부서진 선착장' }[way.id] }, text: stuckAt(id) });
    if (!g.trade || g.step !== 'turn') return void talk({ who, text: g.trade ? `${josa(way.ride, '이')} 쉬고 있어요. 다음 날에 다시 떠나요.` : `${way.none} 이웃 지역은 바라만 볼 수 있어요.` });
    return choose(way);
  }

  // 가는 곳 고르기. 이 타는 곳에서 갈 수 있는 곳만 보여 준다. 처음 가는 곳에 무엇이 있는지는 가는 길에 두리와 알아맞힌다
  async function choose(way) {
    const g = ctx.game();
    const there = reach(way);
    const who = { art: way.art, name: way.place };
    const open = there.filter((k) => !(mine().bought[k] > 0) && !isBroken(g, k));
    if (!open.length) {
      const cut = there.find((k) => isBroken(g, k));
      return void talk({ who, text: cut ? `${way.cut}. ${land(cut)}에 갈 수 없어요.` : `오늘은 ${josa(way.ride, '을')} 타고 다녀왔어요. 다음 날에 또 가요.` });
    }
    const to = await talk(there.length === 1
      ? { who, text: `${josa(way.ride, '을')} 타고 ${josa(land(open[0]), '으로')} 갈까요?`, choices: [{ label: '나중에 갈래요', value: null }, { label: '출발!', value: open[0], tone: 'main' }] }
      : {
        who, text: `${josa(way.ride, '을')} 타고 어디로 갈까요?`, wide: true,
        choices: there.map((k) => ({
          label: land(k), sub: isBroken(g, k) ? way.cut : mine().bought[k] > 0 ? '다녀왔어요 ✓' : ride.knows(k) ? product(k).name : '무엇이 있을까요?',
          art: ride.knows(k) ? goodsArt(product(k), '') : way.art, value: k, off: !open.includes(k), tone: `ticket t${k}`,
        })),
      });
    if (!to) return;
    const step = ctx.step().id;
    trip = visit(to);
    await trip;
    trip = null;
    if (ctx.step().id !== step) return;
    const left = aimOf(planQuests(ctx.game(), id, ctx.step(), ctx.known()));
    if (left?.id === 'trade' && left.target === `${way.spot}:${id}` && !isOpen()) await choose(way); // 같은 곳에서 더 갈 데가 있다
  }

  async function visit(to) {
    const step = ctx.step().id;
    const way = WAYS[wayOf(id, to)];
    let got = 0;
    away = true;
    world.setInput(false);
    try {
      ctx.away(to);
      const plan = await ride.out(to); // 가는 길에 두리와 정한 수
      if (ctx.step().id !== step) return;
      const g = ctx.game();
      const p = product(to);
      const person = p.as === 'person';
      const sell = makes(g, id);
      const most = makes(g, to);
      const purse = mine().coins;
      const ours = product(id); // 사람은 사고파는 것이 아니라 가서 일하고 값을 받는다
      const weHelp = ours.as === 'person';
      const who = person ? { product: p, name: `${land(to)} ${p.name}` } : { type: g.islands[to].residents[0].type, name: `${land(to)} 가게`, happy: true };
      const count = await talk({
        who, color: ISLANDS[to].color,
        text: `어서 와요! ${weHelp ? `${josa(ours.name, '이')} 와 줘서 고마워요.` : `${josa(ours.name, '을')} 살게요.`} ${person ? `저도 ${josa(way.ride, '을')} 타고 가서 도울게요.` : `우리 ${p.name}도 사 가세요.`}`,
        body: h('div.deal', null,
          h('div', null, goodsArt(ours, ''), h('span', null, weHelp ? `${sell > 1 ? `${sell}명이 ` : ''}가서 돕기` : `팔기 ${sell}개`), h('b.plus', null, `동전 +${sell}`)),
          h('i', { 'aria-hidden': 'true' }, '⇄'),
          h('div', null, goodsArt(p, ''), h('span', null, person ? '함께 가기' : '사기'), h('b.minus', null, `동전 −${most > 1 ? '1~' : ''}${most}`)),
        ),
        choices: Array.from({ length: most }, (_, i) => i + 1).map((n) => ({
          label: most === 1 ? (person || weHelp ? '서로 오가기' : '서로 바꾸기') : person ? `${n}명 함께 가기` : `${n}개 사기`,
          sub: sell === n ? `동전은 그대로 ${purse}개예요` : `동전 ${purse} → ${purse + sell - n}`, value: n, off: purse + sell - n < 0, tone: n === (plan ?? Math.max(1, planServe(g, id).fetch[to])) ? 'main' : '',
        })),
      });
      if (count && (await send({ type: 'trade', to, count }, step))) {
        got = count;
        fly(`${person ? 'person' : 'goods'}-${p.icon}`, rectOf(document.getElementById('stage')), rectOf(slotEl(to)), { size: 72 });
        toast(`${josa(p.name, person ? '이' : '을')} ${way.ride}에 ${person ? '탔어요' : '실었어요'}.`, { icon: way.art });
        ctx.baton();
        await wait(500);
      }
      if (ctx.step().id === step) await look(to, way, step);
    } finally {
      await ride.home(to, got, ctx.step().id !== step);
      away = false;
      ctx.away(null);
      world.setInput(true);
      ctx.touch();
    }
  }

  // ── 이웃 지역 구경 ──
  // 장을 본 뒤 마음대로 걸어 다닌다. 돌아갈 때는 아래 큰 단추를 누르거나 타고 온 곳에 닿으면 된다
  async function look(to, way, step) {
    if (ride.visits(to) === 1) {
      const stay = await talk({ who: DURI, text: `${land(to)}에 왔다! 구경하고 갈까?`, choices: [{ label: '바로 돌아가기', value: false }, { label: '구경할래!', value: true, tone: 'main' }] });
      if (!stay || ctx.step().id !== step) return;
    }
    toast('다 보면 ‘돌아가기’를 눌러요.', { icon: way.art });
    await new Promise((leave) => {
      tour = { to, way, seen: new Set(), spots: new Set(), leave };
      document.body.classList.add('touring');
      world.setInput(true);
      ctx.touch();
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
        () => [`나는 ${quote(traitName[r.fav], '이')} 제일 좋아. 너희 ${ours.name}도 그 별이 많으면 좋겠어!`, h('p.ask.look-stars', null, `우리 ${ours.name}의 ‘${traitName[r.fav]}’`, stars(mine().stars[r.fav]))],
        () => {
          const want = r.needs.includes(id) ? `너희 ${ours.name}` : product(r.needs.find((k) => k !== to)).name; // 이 주민에게 정말로 필요한 이웃 것
          return [r.happy ? `${want} 덕분에 나도 행복해졌어. 고마워!` : `${land(to)}에는 ${p.name}만 있어. ${want}도 꼭 필요해!`];
        },
        () => [WEATHER[climateOf(there).id]],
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
    const tell = {
      workshop: async () => {
        const who = person ? { product: p, name: p.name } : { type: 'auntie', name: placeOf(p).keeper, happy: true };
        const text = person ? `어서 와요! 저는 하루에 네 지역에 ${n > 1 ? `${n}명씩 ` : '한 번씩 '}가요.` : `어서 와요! 여기서 ${josa(p.name, '을')} 만들어 하루에 네 지역으로 ${n}개씩 보내요.`;
        if ((await say(who, text, isBroken(g, to) ? {} : { choices: handsOffer(to) })) === 'hands') await hands(to, who);
      },
      board: () => say({ art: 'ui-map', name: '게시판' }, `${land(to)} 주민도 두 가지나 세 가지가 필요해요. 여기도 가진 것은 하나뿐이에요.`, { body: slots(IDS, { [to]: 1 }) }),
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
    if (ctx.step().kind !== 'day' || !g.build) return void talk({ who, text: '여기는 빈터예요. 나중에 무언가 지을 수 있어요.' });
    if (isBroken(g, id)) return void talk({ who, text: '지금은 우리 지역을 돌보는 일이 먼저예요.' });
    if (l.noBuild) return void talk({ who, text: '우리 건축가가 이웃 지역을 도우러 갔어요. 내일은 돌아와요.' });
    const person = l.product.as === 'person';
    const place = placeOf(l.product);
    const lack = (cost) => l.coins < cost && `동전이 ${cost - l.coins}개 더 필요해요`;
    const saving = l.factories < RULES.factoryMax && l.coins < RULES.factory; // 공장 값을 모으는 중
    const what = await talk({
      who, text: `우리 동전은 ${l.coins}개예요. 지을까요, 모아 둘까요?${saving ? ' 이웃 지역이 주민에게 전하면 고마움 동전이 더 와요.' : ''}`, wide: true,
      choices: [
        { label: `${place.name} (동전 ${RULES.factory})`, sub: l.factories >= RULES.factoryMax ? '더 지을 수 없어요' : lack(RULES.factory) || `더 많이: 내일부터 네 지역에 ${person ? '한 명' : '하나'}씩 더`, art: place.art, value: 'factory', off: !canFactory(l) },
        { label: `연구소 (동전 ${RULES.lab})`, sub: labFull(l) ? '별이 모두 셋이에요' : lack(RULES.lab) || '더 좋게: 별이 늘면 고마움 동전도 늘어요', art: 'ui-lab', value: 'lab', off: !canLab(l) },
        { label: '모아 두기', sub: '다음 날에 써요', art: 'ui-coin', value: 'save', tone: saving ? 'main' : '' },
      ],
    });
    if (!what) return;
    if (what === 'save') {
      ctx.local().saved = true;
      return ctx.touch();
    }
    let trait;
    if (what === 'lab') {
      trait = await talk({
        who: { art: 'ui-lab', name: '연구소' }, text: '어떤 성질을 더 좋게 만들까요?', wide: true,
        choices: TRAITS.map((t) => ({ label: t.name, sub: `별 ${l.stars[t.id]}개`, art: TRAIT_ART[t.id], value: t.id, off: l.stars[t.id] >= RULES.starMax })),
      });
      if (!trait) return;
    }
    if (!(await send({ type: 'build', what, trait }, step))) return;
    await Promise.race([world.play('build', { island: id, what }), wait(4500)]);
    if (ctx.step().id !== step) return;
    toast(what === 'lab' ? `연구소를 지었어요! ‘${traitName[trait]}’ 별이 늘었어요.` : `${place.made} 내일부터 ${person ? '한 명씩 더 가요' : '하나씩 더 만들어요'}.`, { icon: what === 'lab' ? 'ui-lab' : place.art });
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
        r.met ? h('span.stamp', null, art(TRAIT_ART[r.fav], ''), traitName[r.fav]) : h('span.unknown', null, '아직 몰라요'),
        r.met ? h('span.needs', { title: '행복에 필요한 것' }, r.needs.map((k) => goodsArt(product(k)))) : null, r.happy ? art('ui-heart', '행복해졌어요', 'heart') : null))));
  }

  // 걸음이 바뀌면 가던 길을 접고 바로 돌아온다. 움직임을 줄인 기기에서도 1초쯤 걸리므로, 줄어들지 않는 진짜 시간으로 기다린다.
  return {
    book,
    // 구경하는 동안 화면이 볼 것. 구경 중이 아니면 null
    tour: () => tour && {
      to: tour.to, way: tour.way, leave: tour.leave,
      list: [
        { id: 'talk', text: '주민과 이야기하기', count: Math.min(3, tour.seen.size), need: 3, done: tour.seen.size >= 3, optional: true },
        { id: 'work', text: `${placeOf(product(tour.to)).name} 가 보기`, done: tour.spots.has('workshop'), optional: true },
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
