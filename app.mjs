// 학생 화면의 시작점. 들어오기 → 방 잇기 → 걸음마다 섬(3D)이나 종이 화면을 보여 준다.
import { IDS, ISLANDS, CLIMATES, DEFAULT_PICKS, climateOf, placeOf, productOf, isBroken, ridesOf, waysFrom } from './engine.mjs';
import { SCRIPT, LESSONS, firstOf } from './lesson.mjs';
import { DAY, josa } from './ko.mjs';
import { h, art, goodsArt, toast, wait, rectOf } from './ui/dom.mjs';
import { talk, ticket, closeDialog, onToggle, isOpen } from './ui/dialog.mjs';
import { createHud } from './ui/hud.mjs';
import { createExplore } from './ui/explore.mjs';
import { createPad, setupFull } from './ui/pad.mjs';
import { DURI } from './ui/ride.mjs';
import { planQuests, aimOf, bubblesOf } from './ui/quests.mjs';
import { buildStep } from './ui/steps.mjs';
import { playHands, playOf } from './ui/hands.mjs';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const WALK = ['tour', 'meet', 'day'];
const keep = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(`happy:${k}`)); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(`happy:${k}`, JSON.stringify(v)); } catch { /* 저장이 막혀 있어도 게임은 된다 */ } },
};

// 인터넷에 올린 맛보기판(tools/pack-solo.mjs)에는 반을 여는 서버가 없어서 혼자 해 보기만 보여 준다.
const SOLO_ONLY = document.documentElement.dataset.only === 'solo';
const home = () => (SOLO_ONLY ? location.reload() : (location.href = './index.html'));

// 혼자 해 보기는 늘 지평들에서 시작한다. 이웃 세 곳을 트럭(산길), 기차(기찻길), 배(뱃길)로 하나씩 모두 가 볼 수 있는 곳이다.
// 다른 지역은 시험할 때만 주소 옵션 ?island=B로 연다
const SOLO_HOME = 'A';
// 혼자 해 보기의 기후: 주소 옵션 ?climate=cold(mild|hot|dry|cold)로도 정할 수 있다
const soloClimate = () => (CLIMATES.some((c) => c.id === params.get('climate')) ? params.get('climate') : 'mild');
// 맡은 섬만 고른 기후로, 나머지 섬은 그대로
const soloPicks = (seat) => (seat.climate && seat.climate !== 'mild' ? { ...DEFAULT_PICKS, [seat.island]: { ...DEFAULT_PICKS[seat.island], climate: seat.climate } } : undefined);

// ── 시작 화면의 영상과 한 줄 ────────────────────────────────────────
// [영상의 몇 초부터, 그때 나올 글]. 영상(art/title.mp4)을 새로 찍으면 초도 함께 고친다
const SCENES = [[0, '트럭을 타고 산을 넘어요'], [2, '기차를 타고 바다 위를 달려요'], [5.4, '배를 타고 섬으로 가요'], [8.8, '필요한 것이 모이면 주민이 행복해져요'], [11.1, '트럭을 타고 산을 넘어요']];
const film = document.querySelector('#gate .film');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let said = '';
function sayScene(wait = 0) {
  const [, line] = SCENES.findLast(([t]) => film.currentTime >= t) ?? SCENES[0];
  if (line === said) return;
  said = line;
  document.querySelector('#gate .scene').replaceChildren(...line.split(' ').map((w, i) => h('span', { style: { '--i': i, '--wait': `${wait}ms` } }, w)));
}
film.addEventListener('timeupdate', () => sayScene());

// ── 들어오기 ────────────────────────────────────────────────────────
function gate() {
  if (!calm) film.play().catch(() => {}); // 못 틀게 막힌 기기에서는 첫 장면 그림이 그대로 보인다
  sayScene(1600);
  const box = $('gate-box');
  const show = (...kids) => box.replaceChildren(...kids);
  box.classList.add('fresh');
  setTimeout(() => box.classList.remove('fresh'), 3000);
  const islandTag = (id, label, sub, onclick, picks = DEFAULT_PICKS) => h('button.islandtag', { type: 'button', style: { '--isle': ISLANDS[id].color }, onclick }, goodsArt(productOf(picks[id]), ''), h('b', null, label), h('small', null, sub));
  const back = () => h('button.link', { type: 'button', onclick: first }, '처음으로');

  function first() {
    if (SOLO_ONLY) return alone();
    const code = h('input', { id: 'code', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '4', placeholder: '0000', autocomplete: 'off', 'aria-label': '반 번호 네 자리' });
    const enter = async () => {
      if (!/^\d{4}$/.test(code.value)) return toast('선생님이 알려 준 네 자리 번호를 써 주세요.', { kind: 'warn' });
      try {
        const { findRoom } = await import('./room.mjs');
        const info = await findRoom(code.value);
        team(code.value, info.worlds ?? 1, info.picks);
      } catch (e) {
        toast(e.message, { kind: 'warn' });
      }
    };
    code.addEventListener('keydown', (e) => e.key === 'Enter' && enter());
    show(h('form.codeform', { onsubmit: (e) => { e.preventDefault(); enter(); } }, h('label', { for: 'code' }, '반 번호'), code, h('button.main', { type: 'submit' }, '들어가기')), h('button.sub', { type: 'button', onclick: alone }, '혼자 해 보기'));
    if (params.get('code')) {
      code.value = params.get('code');
      enter();
    }
  }
  // 선생님이 기후를 골라 둔 섬은 이름 옆에 "추운 곳"처럼 알려 준다
  const placeName = (id, picks) => (climateOf(picks?.[id]).id === 'mild' ? ISLANDS[id].name : `${ISLANDS[id].name}, ${climateOf(picks[id]).name}`);
  function team(code, worlds, picks) {
    show(h('h2', null, '몇 모둠인가요?'), h('div.tags', { class: worlds > 1 ? 'many' : '' }, Array.from({ length: worlds * 4 }, (_, i) => islandTag(IDS[i % 4], `${i + 1}모둠`, placeName(IDS[i % 4], picks), () => friends({ code, world: Math.floor(i / 4), island: IDS[i % 4] }), picks))), back());
  }
  function friends(seat) {
    show(h('h2', null, '이 태블릿을 몇 명이 함께 쓰나요?'), h('div.numbers', null, [1, 2, 3, 4, 5, 6].map((n) => h('button.pick', { type: 'button', onclick: () => begin({ ...seat, friends: n }) }, h('b', null, String(n)), '명'))), back());
  }
  // 혼자 해 볼 때는 어디부터 할지와 우리 지역의 기후를 고른다(고르지 않으면 따뜻한 곳)
  let climate = soloClimate();
  function alone() {
    const home = josa(ISLANDS[SOLO_HOME].name, '은');
    const places = h('div.chips.places', { role: 'radiogroup', 'aria-label': `${home} 어떤 곳인가요?` }, h('b', null, home), CLIMATES.map((c) => h('button.chip', { type: 'button', role: 'radio', 'aria-checked': String(c.id === climate), 'aria-pressed': String(c.id === climate), title: c.hint, onclick: () => {
      climate = c.id;
      alone();
    } }, c.name)));
    // 맛보기판에만: 일터까지 걸어가지 않고 체험 네 가지를 바로 해 본다
    const tries = h('div.chips.places', { role: 'group', 'aria-label': '체험만 해 보기' }, h('b', null, '체험만'), IDS.map((k) => h('button.chip', { type: 'button', onclick: () => begin({ solo: true, island: k, lesson: 1, friends: 1, hands: true }) }, playOf(productOf(DEFAULT_PICKS[k])).title)));
    show(h('h2', null, '어디부터 해 볼까요?'), h('div.lessons', null, LESSONS.map((l) => h('button.pick', { type: 'button', onclick: () => begin({ solo: true, island: SOLO_HOME, lesson: l.n, friends: 1, climate }) }, h('b', null, `${l.n}차시`), h('span', null, l.title)))), ...(SOLO_ONLY ? [tries] : []), places, ...(SOLO_ONLY ? [] : [back()]));
  }
  first();
}

// ── 놀이 시작 ───────────────────────────────────────────────────────
async function begin(seat, waiting = false) {
  if (!seat.resume) for (const k of ['locals', 'turn']) keep.set(k, null);
  keep.set('seat', seat);
  if (!waiting) $('loading').replaceChildren(art('ui-boat'), h('p', null, `${josa(ISLANDS[seat.island].name, '으로')} 가고 있어요`));
  document.body.dataset.page = 'loading';
  film.pause();
  document.body.style.setProperty('--isle', ISLANDS[seat.island].color);
  try {
    const { createLocalRoom, joinRoom } = await import('./room.mjs');
    const room = seat.solo
      ? createLocalRoom({ island: seat.island, picks: soloPicks(seat), quakeIsland: params.get('quake') ?? (seat.island === 'C' ? 'D' : 'C'), seed: Number(params.get('seed')) || undefined, ...(seat.resume ? {} : { startAt: seat.hands ? 'tour' : params.get('step') ?? firstOf(seat.lesson ?? 1) }) })
      : await joinRoom({ code: seat.code, world: seat.world, island: seat.island });
    keep.set('seat', { ...seat, resume: true });
    const lands = room.session?.worlds?.[seat.world ?? 0]?.game?.islands ?? {};
    const world = await makeWorld(Object.fromEntries(IDS.map((id) => [id, lands[id]?.climate ?? 'mild'])));
    play(room, world, seat);
  } catch (e) {
    // 하던 반에 다시 들어가다 끊긴 것이면 자리를 지우지 않고 이어질 때까지 다시 해 본다.
    if (seat.resume && !seat.solo && ['offline', 'noserver', 'room'].includes(e.code)) return waitRoom(seat);
    console.error(e);
    keep.set('seat', null);
    document.body.dataset.page = 'gate';
    toast(e.message || '들어가지 못했어요. 다시 눌러 주세요.', { kind: 'warn' });
    gate();
  }
}

function waitRoom(seat) {
  const again = setTimeout(() => begin(seat, true), 3000);
  $('loading').replaceChildren(art('ui-boat'), h('p', null, '반에 다시 이어지기를 기다려요'), h('small', null, '그대로 두면 저절로 들어가요.'), h('button.sub', { type: 'button', onclick: () => {
    clearTimeout(again);
    keep.set('seat', null);
    home();
  } }, '처음 화면으로'));
}

// climates: 섬마다의 기후. 처음부터 그 모습으로 지으면 섬을 두 번 짓지 않는다
async function makeWorld(climates) {
  const canvas = $('world');
  if (params.get('flat') !== '1') {
    try {
      const { createWorld } = await import('./world/world.mjs');
      return await new Promise((resolve, reject) => {
        let world;
        const go = () => resolve(world);
        world = createWorld(canvas, { look: params.get('look') ?? 'auto', climates, onReady: () => setTimeout(go, 0) });
        setTimeout(() => (world ? go() : reject(new Error('3D 준비가 늦어요'))), 15000);
      });
    } catch (e) {
      console.warn('3D 대신 그림 화면으로 열어요:', e.message);
    }
  }
  const { createFlatWorld } = await import('./ui/flat.mjs');
  return createFlatWorld(canvas, {});
}

function play(room, world, seat) {
  const me = { world: seat.world ?? 0, island: seat.island };
  const locals = keep.get('locals') ?? {};
  let shown = -1;
  let panel = null;
  let explore = null;
  let awayTo = null;
  let turn = keep.get('turn') ?? 1;
  let doneFor = null; // '다 했어요'를 방이 받은 걸음
  let doneLost = null; // 끊겨서 못 보낸 걸음. 다시 이어지면 보낸다

  const ctx = {
    world, me, solo: !!seat.solo,
    step: () => SCRIPT[room.session.at],
    game: () => room.session.worlds[me.world].game,
    all: () => room.session.worlds[me.world].answers,
    answers: (id = ctx.step().id) => ctx.all()[id] ?? {},
    mine: (id) => ctx.answers(id)[me.island] ?? {},
    send: (msg) => room.send(msg),
    // 답 하나는 answer('이름', 값), 여러 칸은 answer({ 이름: 값 })으로 한 번에. 방이 받았으면 true.
    answer: async (key, value, step = ctx.step().id) => {
      const values = typeof key === 'string' ? { [key]: value } : key;
      try {
        await room.send({ type: 'answer', step, values });
        return true;
      } catch (e) {
        // 까닭은 room의 'error'가 알려 준다. 쓰던 글이 늦었을 때만 여기서 알린다.
        if (e.code === 'late' && Object.values(values).some((v) => typeof v === 'string' && v.length > 8)) toast('벌써 다음으로 넘어갔어요. 쓴 글은 이 태블릿에 남아 있어요.', { icon: 'ui-map' });
        return false;
      }
    },
    local: () => (locals[ctx.step().id] ??= {}),
    known: () => ({ ...ctx.local(), ...(ctx.mine().letter || ctx.mine().need?.length ? { letter: true } : {}) }),
    // 상자에 보여 줄 것. 첫째 날 우리 몫은 일터에서 받아야 들어온다.
    stock() {
      const { stock } = ctx.game().islands[me.island];
      return ctx.step().id === 'day1' && !ctx.local().work ? { ...stock, [me.island]: 0 } : stock;
    },
    touch() {
      keep.set('locals', locals);
      paint();
    },
    friends: () => seat.friends ?? 1,
    turnOf: () => turn,
    baton() {
      if ((seat.friends ?? 1) < 2) return;
      turn = (turn % seat.friends) + 1;
      keep.set('turn', turn);
      // 할 일이 남았을 때만 넘기라고 한다. 다 마친 뒤에 넘기면 받은 친구가 할 일이 없다.
      const left = planQuests(ctx.game(), me.island, ctx.step(), ctx.known()).some((q) => !q.done && !q.optional);
      if (left) toast(`${turn}번 친구에게 태블릿을 넘겨 주세요.`, { icon: 'ui-stamps' });
    },
    away(...a) {
      if (a.length) {
        awayTo = a[0];
        document.body.classList.toggle('away', !!awayTo);
        paint();
      }
      return awayTo;
    },
    timer: () => room.session.timer,
    now: () => room.serverNow?.() ?? Date.now(),
    explore: () => explore,
    goAim() {
      const tour = explore.tour();
      if (tour) return tour.leave();
      const aim = aimOf(planQuests(ctx.game(), me.island, ctx.step(), ctx.known()));
      if (aim?.target) world.walkTo(aim.target);
    },
    markDone() {
      tellDone();
      footer(true);
    },
    finish(text) {
      if (text) toast(text, { icon: 'ui-heart' });
      ctx.markDone();
    },
    async finishDay() {
      const list = planQuests(ctx.game(), me.island, ctx.step(), ctx.known());
      const left = list.find((q) => !q.done && !q.optional);
      if (left && !(await talk({ who: { art: 'ui-map', name: '아직 남은 일' }, text: `‘${left.text}’가 남았어요. 그래도 다음으로 갈까요?`, choices: [{ label: '더 해 볼래요', value: false, tone: 'main' }, { label: '다음으로', value: true }] }))) return;
      next();
    },
  };
  window.__game = { ctx, room, world };

  async function tellDone() {
    const id = ctx.step().id;
    if (doneFor === id) return;
    doneFor = id;
    if ((await ctx.answer('done', true, id)) || doneFor !== id) return;
    doneFor = null;
    doneLost = id;
  }
  async function next() {
    try {
      closeDialog();
      await room.next();
    } catch (e) {
      toast(e.message, { kind: 'warn' });
    }
  }
  function footer(done) {
    const bar = $('panel-foot');
    if (!bar) return;
    bar.replaceChildren(ctx.solo ? h('button.next', { type: 'button', class: done ? 'ready' : '', onclick: next }, ctx.step().id === 'end' ? '마쳤어요' : '다음으로') : h('p', null, done ? '다 했어요! 선생님을 기다려요.' : ''));
    if (ctx.solo && ctx.step().id === 'end') bar.replaceChildren(h('button.next.ready', { type: 'button', onclick: leave }, '처음 화면으로'));
  }

  explore = createExplore(ctx);
  const hud = createHud(ctx);
  createPad(ctx);
  onToggle((on) => {
    world.setInput(!on && (!awayTo || !!explore.tour()) && document.body.dataset.kind === 'walk'); // 종이 걸음에서는 뒤의 섬을 누를 수 없다
    document.body.classList.toggle('talking', on);
  });
  world.setIsland(me.island);

  function paint() {
    const g = ctx.game();
    const step = ctx.step();
    if (!WALK.includes(step.kind)) return;
    const { list, aim } = hud.render();
    world.setBubbles(explore.tour()?.bubbles ?? bubblesOf(g, me.island, step, list));
    world.setTarget(aim?.target ?? null);
    if (awayTo) return; // 이웃 지역에 있는 동안 두리는 타고 온 곳에서 기다린다
    // 길동무 두리는 다음에 탈 곳 옆에서 기다린다. 다 다녀오면 마지막에 내린 곳에 그대로 있다
    const ride = list.find((q) => q.id === 'trade');
    if (!ride) world.setMate?.(null);
    else if (ride.target && !ride.done) world.setMate?.(ride.target);
    if (list.length && list.every((q) => q.done || q.optional)) tellDone();
  }

  // 아이들이 쓴 글이 길어 판을 넘치면, 넘치는 동안만 판 안의 것을 조금씩 작게 그린다.
  const spills = (el) => {
    const box = rectOf(el);
    return [...el.children].some((kid) => {
      const r = rectOf(kid);
      return r.height && (r.top < box.top - 1 || r.bottom > box.bottom + 1);
    });
  };
  function fitPanel() {
    const el = $('panel').querySelector('.panel');
    if (!el) return;
    for (const z of [1, .95, .9, .85, .8]) {
      el.style.zoom = z;
      if (!spills(el)) return;
    }
  }
  new MutationObserver(fitPanel).observe($('panel'), { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });

  // 이웃 섬 주민이 보낸 고마움 동전을 잠깐 모아 한 번에 알린다. 가만히 있었는데 동전이 왜 늘었는지 보이게 한다.
  let seenEvent = null;
  let gift = 0;
  let giftTimer;
  function listen(g) {
    const news = seenEvent == null || g.nextEvent < seenEvent ? [] : g.events.filter((e) => e.n >= seenEvent && e.type === 'happy' && e.island !== me.island);
    seenEvent = g.nextEvent;
    if (!news.length) return;
    gift += news.reduce((n, e) => n + (e.thanks?.[me.island] ?? 0), 0);
    clearTimeout(giftTimer);
    giftTimer = setTimeout(() => {
      if (gift) toast(`이웃 지역 주민이 고마움 동전을 보냈어요! +${gift}`, { icon: 'ui-coin' });
      gift = 0;
    }, 1200);
  }

  function sync() {
    const g = ctx.game();
    world.setState(g);
    listen(g);
    if (shown !== room.session.at) {
      shown = room.session.at;
      clearTimeout(giftTimer);
      gift = 0;
      return void enter();
    }
    paint();
    panel?.update?.();
    // 같은 섬의 다른 태블릿이 다 했으면 여기도 다 한 것이다.
    if (panel && ctx.mine().done && doneFor !== ctx.step().id) {
      doneFor = ctx.step().id;
      footer(true);
    }
  }

  // 종이 걸음에서 한 명씩 맡을 일. 걸음이 바뀌면 한 칸씩 돌아간다.
  const JOBS = ['읽기', '누르기', '쓰기', '말하기', '까닭 묻기', '시간 보기'];
  function roles(at) {
    const n = Math.min(ctx.friends(), JOBS.length);
    if (ctx.solo || n < 2) return null;
    return h('span.roles', null, Array.from({ length: n }, (_, i) => h('span', null, h('b', null, `${((i + at) % n) + 1}번`), JOBS[i])));
  }

  async function enter() {
    const step = ctx.step();
    const at = shown;
    closeDialog();
    $('toasts').replaceChildren();
    await explore.settle(); // 이웃 지역에 가 있었다면 바로 돌아온 다음에 바꾼다
    if (at !== shown) return;
    doneFor = ctx.mine().done ? step.id : null;
    doneLost = null;
    panel = null;
    $('panel').replaceChildren();
    const walk = WALK.includes(step.kind);
    document.body.dataset.kind = walk ? 'walk' : 'panel';
    const lesson = LESSONS[step.lesson - 1];
    if (firstOf(step.lesson) === at && !seat.hands) {
      $('hud').hidden = true;
      await ticket({ picture: ['ui-teacher', 'ui-boat', 'ui-aid', 'ui-stamps'][step.lesson - 1], small: `${step.lesson}차시`, title: lesson.title, text: lesson.question });
      if (at !== shown) return;
    }
    const say = step.say(ctx.game(), me.island);
    if (walk) {
      $('hud').hidden = false;
      world.pause(false);
      world.view('player', { island: me.island });
      world.setInput(true);
      paint();
      if (seat.hands) { // 체험만 하고 처음 화면으로 돌아간다
        const p = ctx.game().islands[me.island].product;
        await playHands(ctx, me.island, p.as === 'person' ? { product: p, name: p.name } : { type: 'auntie', name: placeOf(p).keeper, happy: true });
        return leave();
      }
      if (step.open) await opening(step.open);
      if (at !== shown) return;
      banner(step.kind === 'day' ? DAY[ctx.game().turn] : step.title, say);
      return;
    }
    $('hud').hidden = true;
    world.setInput(false);
    if (step.kind === 'quake') {
      const q = ctx.game().quake.island;
      world.pause(false);
      world.view('island', { island: q });
      await Promise.race([world.play('quake', { island: q }), wait(6000)]);
      if (at !== shown) return;
    } else {
      world.view(step.kind === 'end' ? 'title' : 'map');
      setTimeout(() => at === shown && world.pause(step.kind !== 'end'), 700);
    }
    panel = buildStep(ctx);
    $('panel').replaceChildren(h('div.board', { style: { '--isle': ISLANDS[me.island].color }, class: `k-${step.kind}` },
      h('header', null, h('small', null, `${ISLANDS[me.island].name} · ${step.lesson}차시`, roles(at)), h('h1', null, step.title), h('p', null, say)), panel.el, h('footer', { id: 'panel-foot' })));
    footer(doneFor === step.id);
  }

  async function opening(kind) {
    const g = ctx.game();
    if (kind === 'boat') {
      const [way] = waysFrom(me.island);
      await ticket({ picture: way.art, small: '새 소식', title: `${josa(ridesOf(me.island), '이')} 생겼어요!`, text: '우리 것을 보내고 받은 동전으로 이웃 지역의 것을 사 올 수 있어요.', button: '좋아요!' });
      if (ctx.step().open !== kind) return;
      await talk({ who: DURI, text: `안녕! 나는 두리야. 이웃 지역에 갈 때 나도 함께 갈래. ${way.place}에서 기다릴게!`, choices: [{ label: '좋아, 함께 가자!', value: true }], close: false });
    }
    if (kind === 'build') {
      const { product } = ctx.game().islands[me.island];
      const place = placeOf(product);
      await ticket({ picture: place.art, small: '새 소식', title: '빈터에 지을 수 있어요!', text: `${josa(place.name, '은')} 더 많이, 연구소는 더 좋게 ${product.as === 'person' ? '도와요' : '만들어요'}. 모은 동전을 어디에 쓸까요?`, button: '알겠어요' });
    }
    if (kind === 'repair' && g.quake) {
      const q = g.quake.island;
      if (!isBroken(g, q)) {
        world.view('island', { island: q });
        for (const from of [...new Set([...g.quake.people, ...g.quake.money])]) world.play('helpers', { from, to: q });
        await Promise.race([world.play('repair', { island: q }), wait(6000)]);
        world.view('player', { island: me.island });
      }
    }
  }

  let bannerTimer;
  function banner(title, say) {
    const el = $('banner');
    el.replaceChildren(h('b', null, title), h('span', null, say));
    el.classList.add('on');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.classList.remove('on'), 5000);
  }
  function leave() {
    keep.set('seat', null);
    keep.set('locals', {});
    keep.set('room', null);
    home();
  }

  room.on('change', sync);
  room.on('error', (e) => e.code !== 'late' && toast(e.message ?? '잠깐 문제가 생겼어요.', { kind: 'warn' }));
  room.on('status', (s) => {
    $('offline').hidden = s.state === 'online';
    if (s.state === 'online' && doneLost === ctx.step().id) {
      doneLost = null;
      tellDone();
    }
  });
  setInterval(() => hud.tickClock(), 500);
  addEventListener('resize', () => {
    world.resize?.();
    fitPanel();
  });
  addEventListener('keydown', (e) => {
    if (e.key === ' ' && !isOpen() && WALK.includes(ctx.step().kind) && !/^(INPUT|TEXTAREA|BUTTON)$/.test(document.activeElement?.tagName)) ctx.goAim();
  });
  $('leave').onclick = async () => (await talk({ who: { art: 'ui-boat', name: '나가기' }, text: '처음 화면으로 나갈까요? 다시 들어오면 이어서 할 수 있어요.', choices: [{ label: '계속할래요', value: false, tone: 'main' }, { label: '나갈래요', value: true }] })) && leave();
  document.body.dataset.page = 'play';
  sync();
}

setupFull();
const seat = params.get('solo') ? { solo: true, island: IDS.includes(params.get('island')) ? params.get('island') : 'A', lesson: Number(params.get('lesson')) || 1, friends: 1, climate: soloClimate() } : keep.get('seat');
if (seat?.island) begin(seat);
else gate();
