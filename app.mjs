// 학생 화면의 시작점. 들어오기 → 방 잇기 → 걸음마다 섬(3D)이나 종이 화면을 보여 준다.
import { IDS, ISLANDS, CLIMATES, DEFAULT_PICKS, climateOf, picksOf, placeOf, productOf, isBroken } from './engine.mjs';
import { LESSONS, SCRIPT, VILLAGE_STEP, firstOf, groupOf, islandOf, seedOf, stepFor, stepOf } from './lesson.mjs';
import { BUILDINGS, lotsOf } from './village.mjs';
import { DAY, josa } from './ko.mjs';
import { h, art, goodsArt, toast, wait, rectOf } from './ui/dom.mjs';
import { talk, ticket, closeDialog, onToggle, isOpen, todoBox } from './ui/dialog.mjs';
import { KINDS, hero, onReact, setHero } from './ui/me.mjs';
import { STORY } from './story.mjs';
import { createGuide } from './ui/guide.mjs';
import { dayReport } from './ui/day-report.mjs';
import { aimNote, aimToday, lessonEnd, pathDots, pathOf } from './ui/goal.mjs';
import { recap } from './ui/recap.mjs';
import { createHud } from './ui/hud.mjs';
import { createInvite } from './ui/invite.mjs';
import { createExplore } from './ui/explore.mjs';
import { gimbap } from './ui/gimbap.mjs';
import { createPad, setupFull } from './ui/pad.mjs';
import { setupSound } from './ui/sound.mjs';
import { startClock } from './ui/clock.mjs';
import { DURI } from './ui/ride.mjs';
import { planQuests, aimOf, bubblesOf, guestsAt } from './ui/quests.mjs';
import { buildStep } from './ui/steps.mjs';
import { playHands, playOf } from './ui/hands.mjs';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const WALK = ['tour', 'meet', 'day'];
const LESSON_ART = ['ui-teacher', 'ui-boat', 'ui-aid', 'ui-stamps']; // 차시를 여는 표와 닫는 표의 그림
const keep = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(`happy:${k}`)); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(`happy:${k}`, JSON.stringify(v)); } catch { /* 저장이 막혀 있어도 게임은 된다 */ } },
};

// 인터넷에 올린 맛보기판(tools/pack-solo.mjs)에는 반을 여는 서버가 없어서 혼자 해 보기만 보여 준다.
const SOLO_ONLY = document.documentElement.dataset.only === 'solo';
const home = () => (SOLO_ONLY ? location.reload() : (location.href = './index.html'));

// 혼자 해 보기의 내 지역은 1차시 '마을 만들기'가 정한다. 2~4차시부터 시작하면 이 기기에서 지난번에 정해진 지역, 없으면 지평들(A)이다.
// 주소에 ?island=B를 적으면 마을 만들기를 건너뛰고 그 지역으로 연다(시험용)
const village = {
  get() { try { const x = JSON.parse(localStorage.getItem('happy:town')); return IDS.includes(x?.home) ? x : null; } catch { return null; } },
  set(x) { try { localStorage.setItem('happy:town', JSON.stringify(x)); } catch { /* 저장이 막혀 있어도 게임은 된다 */ } },
};
const titleOf = (step, solo) => (solo ? step.title.replace('우리 모둠', '우리 마을') : step.title); // 혼자 할 때는 모둠이 없다
const soloSeat = (lesson, more) => ({ solo: true, lesson, friends: 1, ...(lesson === 1 ? { building: true } : { island: village.get()?.home ?? 'A', village: village.get()?.village }), ...more });
// 혼자 해 보기의 기후: 주소 옵션 ?climate=cold(mild|hot|dry|cold)로도 정할 수 있다
const soloClimate = () => (CLIMATES.some((c) => c.id === params.get('climate')) ? params.get('climate') : 'mild');
// 맡은 섬만 고른 기후로, 나머지 섬은 그대로
const soloPicks = (seat) => {
  const picks = picksOf(BUILDINGS[seat.village?.built[0]]?.set ?? 0); // 1차시에 지은 건물이 우리 특산물을 정하고, 같은 세트의 나머지 세 건물 것이 이웃 세 곳에 있다
  return seat.climate && seat.climate !== 'mild' ? { ...picks, [seat.island]: { ...picks[seat.island], climate: seat.climate } } : picks;
};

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
  const back = () => h('button.link', { type: 'button', onclick: first }, '처음으로');

  function first() {
    if (SOLO_ONLY) return alone();
    const code = h('input', { id: 'code', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '4', placeholder: '0000', autocomplete: 'off', 'aria-label': '반 번호 네 자리' });
    const enter = async () => {
      if (!/^\d{4}$/.test(code.value)) return toast('선생님이 알려 준 네 자리 번호를 써 주세요.', { kind: 'warn' });
      try {
        const { findRoom } = await import('./room.mjs');
        const info = await findRoom(code.value);
        team(code.value, info.groups);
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
  const placeName = (g) => (climateOf(g).id === 'mild' ? ISLANDS[g.island].name : `${ISLANDS[g.island].name}, ${climateOf(g).name}`);
  // groups: 모둠마다 맡은 지역과 특산물. 마을을 짓는 중이면 아직 없다(null). 자리(island)는 모둠 번호와 같은 A~D이다
  function team(code, groups) {
    show(h('h2', null, '몇 모둠인가요?'), h('div.tags', { class: groups.length > 4 ? 'many' : '' }, groups.map((g, i) => h('button.islandtag', { type: 'button', style: { '--isle': g ? ISLANDS[g.island].color : '#8fc4d1' }, onclick: () => friends({ code, world: Math.floor(i / 4), island: IDS[i % 4] }) }, g ? goodsArt(g.product, '') : art('ui-hammer'), h('b', null, `${i + 1}모둠`), h('small', null, g ? placeName(g) : '마을 짓기')))), back());
  }
  function friends(seat) {
    show(h('h2', null, '이 태블릿을 몇 명이 함께 쓰나요?'), h('div.numbers', null, [1, 2, 3, 4, 5, 6].map((n) => h('button.pick', { type: 'button', onclick: () => who({ ...seat, friends: n }) }, h('b', null, String(n)), '명'))), back());
  }
  // 들어가기 직전에 나를 고른다. 고르면 그 아이가 손을 들며 인사하고 떠난다
  function who(seat) {
    let gone = false;
    const cards = KINDS.map(([id, name]) => h('button.pick', { type: 'button', 'data-hero': id, onclick: (e) => {
      if (gone) return;
      gone = true;
      setHero(id);
      const card = e.currentTarget;
      card.classList.add('on');
      card.querySelector('img').src = `./art/hero-${id}-cheer.webp`;
      card.append(h('span.hello', { role: 'status' }, '안녕! 내가 촌장이야!'));
      setTimeout(() => begin(seat), 1100);
    } }, art(`hero-${id}-stand`, ''), h('b', null, name)));
    show(h('h2', null, '나는 누구로 할까요?'), h('div.heroes', { role: 'group', 'aria-label': '나는 누구로 할까요?' }, cards), back());
  }
  // 혼자 해 볼 때는 어디부터 할지와 우리 지역의 기후를 고른다(고르지 않으면 따뜻한 곳)
  let climate = soloClimate();
  function alone() {
    const home = '우리 지역은';
    const places = h('div.chips.places', { role: 'radiogroup', 'aria-label': `${home} 어떤 곳인가요?` }, h('b', null, home), CLIMATES.map((c) => h('button.chip', { type: 'button', role: 'radio', 'aria-checked': String(c.id === climate), 'aria-pressed': String(c.id === climate), title: c.hint, onclick: () => {
      climate = c.id;
      alone();
    } }, c.name)));
    // 맛보기판에만: 일터까지 걸어가지 않고 체험 네 가지를 바로 해 본다
    const tries = h('div.chips.places', { role: 'group', 'aria-label': '체험만 해 보기' }, h('b', null, '체험만'), IDS.map((k) => h('button.chip', { type: 'button', onclick: () => who({ solo: true, island: k, lesson: 1, friends: 1, hands: true }) }, playOf(productOf(DEFAULT_PICKS[k])).title)));
    show(h('h2', null, '어디부터 해 볼까요?'), h('div.lessons', null, LESSONS.map((l) => h('button.pick', { type: 'button', class: l.n === 1 ? 'main' : '', onclick: () => (l.n > 1 && village.get()?.village ? whose(l.n) : who(soloSeat(l.n, { climate }))) }, h('b', null, l.n === 1 ? '1차시 처음부터' : `${l.n}차시`), h('span', null, l.title)))), ...(SOLO_ONLY ? [tries] : []), places, ...(SOLO_ONLY ? [] : [back()]));
  }
  // 이 기기에 만들어 둔 마을이 있으면 말없이 잇지 않고 물어본다(앞 친구가 만든 마을일 수 있다)
  function whose(lesson) {
    const { home, village: made } = village.get();
    const pick = (picture, name, hint, more) => h('button.pick', { type: 'button', onclick: () => who(soloSeat(lesson, { climate, ...more })) }, art(picture), h('b', null, name), h('span', null, hint));
    show(h('h2', null, '어느 마을에서 할까요?'), h('div.lessons.whose', null, pick('ui-hammer', '만들어 둔 마을', `${ISLANDS[home].name}, ${BUILDINGS[made.built[0]].name}`), pick('ui-map', '새 마을', `${ISLANDS.A.name}에서 새로`, { island: 'A', village: undefined })), back());
  }
  first();
}

// ── 놀이 시작 ───────────────────────────────────────────────────────
// joined: 마을을 짓는 동안 이미 들어가 있던 반
async function begin(seat, waiting = false, joined = null) {
  setHero(seat.hero);
  seat = { ...seat, hero: hero() }; // 새로고침해도, 다음 땅으로 가도 같은 나
  if (seat.building) return build(seat);
  if (!seat.resume) for (const k of ['locals', 'turn']) keep.set(k, null);
  keep.set('seat', seat);
  if (!waiting) $('loading').replaceChildren(art('ui-boat'), h('p', null, joined ? '이웃 마을과 이어지고 있어요' : seat.solo ? `${josa(ISLANDS[seat.island].name, '으로')} 가고 있어요` : '우리 반으로 가고 있어요'), h('ul.isles', { 'aria-hidden': 'true' }, IDS.map((k) => h('li', { 'data-isle': k, style: { '--isle': ISLANDS[k].color } }, ISLANDS[k].name))));
  document.body.dataset.page = 'loading';
  film.pause();
  try {
    const { createLocalRoom, joinRoom } = await import('./room.mjs');
    const room = joined ?? (seat.solo
      ? createLocalRoom({ island: seat.island, village: seat.village, picks: soloPicks(seat), quakeIsland: params.get('quake') ?? (seat.island === 'C' ? 'D' : 'C'), seed: Number(params.get('seed')) || undefined, ...(seat.resume ? {} : { startAt: seat.hands ? 'tour' : params.get('step') ?? firstOf(seat.lesson ?? 1) }) })
      : await joinRoom({ code: seat.code, world: seat.world, island: seat.island }));
    keep.set('seat', { ...seat, resume: true });
    if (!joined) {
      room.on('error', (e) => e.code !== 'late' && toast(e.message ?? '잠깐 문제가 생겼어요.', { kind: 'warn' }));
      room.on('status', (s) => ($('offline').hidden = s.state === 'online'));
    }
    if (room.session.building) return build(seat, room);
    const id = seat.solo ? seat.island : islandOf(room.session, seat.world ?? 0, seat.island); // 반에서는 자리(모둠)마다 마을을 지어 맡은 지역이 다르다
    document.body.style.setProperty('--isle', ISLANDS[id].color);
    const { islands, towns } = room.session.worlds[seat.world ?? 0].game;
    const town = towns && Object.fromEntries(Object.entries(towns).map(([k, made]) => [k, lotsOf(made).map((x) => (x && BUILDINGS[x].icon === islands[k].product.icon ? null : x))])); // 1차시에 지은 건물이 곧 특산물이 나는 일터라, 같은 건물이 둘 서지 않게 뺀다
    const world = await makeWorld(Object.fromEntries(IDS.map((k) => [k, islands[k].climate ?? 'mild'])), null, town);
    play(room, world, seat, id);
  } catch (e) {
    // 하던 반에 다시 들어가다 끊긴 것이면 자리를 지우지 않고 이어질 때까지 다시 해 본다.
    if (seat.resume && !seat.solo && ['offline', 'noserver', 'room'].includes(e.code)) return waitRoom(seat);
    console.error(e);
    if (/import|module|fetch/i.test(e.message) && !e.code) return window.__again?.(); // 파일이 안 실렸다. 자리를 지우지 않고 다시 불러온다
    keep.set('seat', null);
    document.body.dataset.page = 'gate';
    toast(e.message || '들어가지 못했어요. 다시 눌러 주세요.', { kind: 'warn' });
    gate();
  }
}

// ── 1차시의 첫 걸음: 마을 만들기 ── 끝나면 닮은 지역이 내 지역이 되어 둘러보기로 이어진다
// room: 반에서는 이미 들어간 방. 다 지으면 다른 모둠을 기다렸다가, 선생님이 [다음]을 누르면 네 마을이 이웃이 되어 이어진다
async function build(seat, room = null) {
  const team = room && townTeam(room, seat);
  const saved = seat.resume ? keep.get('building') : null;
  for (const k of ['locals', 'turn', 'building']) if (!saved) keep.set(k, null);
  keep.set('seat', { ...seat, resume: true });
  $('loading').replaceChildren(art('ui-boat'), h('p', null, '새 땅으로 가고 있어요'));
  document.body.dataset.page = 'loading';
  document.body.style.removeProperty('--isle');
  film.pause();
  // 짓는 도중에 선생님이 넘어가면 새로 열어 이어 간다(하던 마을은 서버가 받아 두었다)
  const off = room?.on('change', () => !room.session.building && location.reload());
  try {
    const { runVillage } = await import('./ui/village.mjs');
    const world = await makeWorld(seat.climate ? { N: seat.climate } : null, 'N');
    const leave = () => {
      keep.set('seat', null);
      keep.set('building', null);
      home();
    };
    const seed = team ? seedOf(room.session.worlds[seat.world ?? 0], seat.island) : Number(params.get('seed')) || 1 + Math.floor(Math.random() * 2 ** 31);
    const ready = team?.mine();
    const end = ready?.village ? null : runVillage({ world, seed, saved, save: (x) => keep.set('building', x), leave, team });
    if (!saved && !ready?.village) {
      $('hud').hidden = true;
      const lesson = LESSONS[0];
      const { createVoyage } = await import('./ui/voyage.mjs');
      const voyage = createVoyage(world); // 배가 닿을 때까지 새 땅은 보이지 않는다
      await ticket({ picture: LESSON_ART[0], small: '1차시', title: lesson.title, text: lesson.question, body: aimNote(room?.session, -1) });
      await voyage.play();
      await end.ceremony(); // 촌장 취임식
      await end.brief(); // 미션과 안내 세 줄
      $('hud').hidden = false;
      banner(VILLAGE_STEP.title, VILLAGE_STEP.say());
    }
    const made = await end;
    keep.set('building', null);
    if (room) {
      off();
      await allTowns(room, seat);
    } else village.set(made);
    closeDialog();
    world.dispose();
    // 그림판(WebGL)을 새것으로 바꿔야 다음 세계가 깨끗하게 열린다
    const old = $('world');
    const fresh = old.cloneNode();
    old.replaceWith(fresh);
    if (room) return begin({ ...seat, resume: true, told: true }, false, room);
    begin({ solo: true, lesson: 1, friends: 1, climate: seat.climate, island: made.home, village: made.village, told: true });
  } catch (e) {
    console.error(e);
    if (/import|module|fetch/i.test(e.message) && !e.code) return window.__again?.(); // 파일이 안 실렸다. 자리를 지우지 않고 다시 불러온다
    keep.set('seat', null);
    document.body.dataset.page = 'gate';
    toast(e.message || '새 땅을 열지 못했어요. 다시 눌러 주세요.', { kind: 'warn' });
    gate();
  }
}

// 반에서 마을을 지을 때 서버와 주고받는 것. 보내면 서버가 정한 우리 모둠의 { home, village }를, 끊겼으면 null을 준다
function townTeam(room, seat) {
  const mine = () => {
    const b = room.session.worlds[seat.world ?? 0].build ?? { home: {}, done: {} };
    return { home: b.home[seat.island], village: b.done[seat.island] };
  };
  const send = (op, more) => room.send({ type: 'village', op, ...more }).then(mine, () => null); // 까닭은 방의 'error'가 알려 준다
  return { mine, draft: (v) => send('draft', { village: v }), settle: (v) => send('settle', { village: v }) };
}
// 네 모둠의 마을을 함께 보며 선생님을 기다린다
async function allTowns(room, seat) {
  const { townBoard } = await import('./ui/village.mjs');
  const at = seat.world ?? 0;
  $('hud').hidden = true;
  document.body.dataset.page = 'play';
  const board = townBoard();
  await new Promise((open) => {
    const draw = () => {
      const { build: b } = room.session.worlds[at];
      if (!room.session.building) return open();
      board.draw(IDS.map((k) => ({ no: groupOf(room.session, at, k), mine: k === seat.island, made: b.done[k], home: b.home[k] })));
    };
    const off = room.on('change', draw);
    open = ((go) => () => { off(); go(); })(open);
    draw();
  });
  board.el.remove();
}

let bannerTimer;
function banner(title, say) {
  const el = $('banner');
  el.replaceChildren(h('b', null, title), h('span', null, say));
  el.classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('on'), 5000);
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
// land: 'N'이면 네 지역 대신 마을 만들기의 새 땅 하나만
async function makeWorld(climates, land = null, town = null) {
  const canvas = $('world');
  if (params.get('flat') !== '1') {
    try {
      const { createWorld } = await import('./world/world.mjs');
      return await new Promise((resolve, reject) => {
        let world;
        const go = () => {
          onReact((move) => { // 내가 반응하면 3D 주인공도 함께 움직인다
            world.act('hero', move, 1.4);
            if (move === 'sad') setTimeout(() => world.act('hero', 'idle'), 1400); // 'sad'는 바꿀 때까지 이어진다
          });
          resolve(world);
        };
        world = createWorld(canvas, { look: params.get('look') ?? keep.get('look') ?? 'auto', hero: hero(), climates, land, town, onReady: () => setTimeout(go, 0), onIsle: (k) => document.querySelector(`#loading [data-isle="${k}"]`)?.classList.add('on') });
        world.on('look', (e) => e.reason === 'slow' && keep.set('look', 'light')); // 느려서 가벼운 화면으로 바뀐 기기는 이 창을 닫을 때까지 다음 차시도 가볍게 연다
        world.ready.catch(reject); // 짓다가 멈추면 그림 화면으로
      });
    } catch (e) {
      console.warn('3D 대신 그림 화면으로 열어요:', e.message);
    }
  }
  const { createFlatWorld } = await import('./ui/flat.mjs');
  return createFlatWorld(canvas, { land, town });
}

function play(room, world, seat, island) {
  const me = { world: seat.world ?? 0, island };
  const locals = keep.get('locals') ?? {};
  let shown = -1;
  let panel = null;
  let explore = null;
  let invite = null; // 친구 마을 초대(반에서만 쓴다)
  let guide = null; // 두리가 이야기로 이끄는 진행(혼자 해 보기)
  let telling = false; // 걸음을 여는 이야기가 나오는 중
  let awayTo = null;
  let turn = keep.get('turn') ?? 1;
  let doneFor = null; // '다 했어요'를 방이 받은 걸음
  let doneLost = null; // 끊겨서 못 보낸 걸음. 다시 이어지면 보낸다

  const ctx = {
    world, me, solo: !!seat.solo,
    step: () => stepFor(stepOf(room.session), ctx.game()),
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
    guide: () => guide,
    invite: () => invite,
    invites: () => room.session.worlds[me.world].invites ?? [],
    seats: () => room.session.worlds[me.world].seats,
    group: (k) => (seat.solo ? null : groupOf(room.session, me.world, k)), // 그 지역을 맡은 모둠 번호(반에서만)
    quests: () => (WALK.includes(ctx.step().kind) ? hud.render() : {}),
    opening: () => telling,
    goAim() {
      if (document.body.classList.contains('hands')) return; // 손 체험이 끝나 가는 동안 스페이스를 누르면 일터 말이 체험 위에 겹쳤다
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
      const at = shown;
      const day = ctx.step().kind === 'day';
      if (day) world.setHour?.(1); // 하루를 마치면 해가 진다
      if (day && !(await dayReport(ctx))) return void world.setHour?.(hourOf(ctx.game())); // 하루 결과 보고서를 보고 마친다. 창을 닫으면 더 놀 수 있다
      if (at === shown && ctx.solo) next();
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
  // 안 풀고 넘어가려 하면 한 번 묻는다(혼자 해 보기). 막지는 않는다
  async function goOn(done) {
    if (!done && !(await talk({ who: { art: 'ui-map', name: '아직 남은 일' }, text: '아직 다 하지 않았어요. 그래도 다음으로 갈까요?', choices: [{ label: '더 해 볼래요', value: false, tone: 'main' }, { label: '다음으로', value: true }] }))) return;
    const at = shown;
    if (closing()) await wrapUp(done, '다음 시간으로');
    if (at === shown) next();
  }
  // 차시의 마지막 걸음인가(잔치는 게임의 끝이라 따로 맺는다). 그렇다면 "○차시 끝!"을 보고 넘어간다
  const closing = () => ctx.step().id !== 'end' && pathOf(room.session, shown).last;
  const wrapUp = (learned, button) => lessonEnd(ctx.game(), me.island, ctx.step().lesson, { picture: LESSON_ART[ctx.step().lesson - 1], learned, button });
  function footer(done) {
    const bar = $('panel-foot');
    if (!bar) return;
    const last = closing();
    const home = ctx.solo ? h('button.sub.panelhome', { type: 'button', 'aria-label': '처음 화면으로 나가기', onclick: () => $('leave').click() }, '⌂') : ''; // 판이 덮은 걸음에는 왼쪽 아래 ⌂가 없다
    bar.replaceChildren(home, ctx.solo ? h('button.next', { type: 'button', class: done ? 'ready' : '', onclick: () => goOn(done) }, last ? `${ctx.step().lesson}차시 마치기` : ctx.step().id === 'end' ? '마쳤어요' : '다음으로')
      : h('p', null, done ? '다 했어요! 선생님을 기다려요.' : ''), !ctx.solo && done && last ? h('button.link', { type: 'button', onclick: () => wrapUp(true) }, `${ctx.step().lesson}차시 돌아보기`) : '');
    if (ctx.solo && ctx.step().id === 'end') bar.replaceChildren(h('button.next.ready', { type: 'button', onclick: leave }, '처음 화면으로'));
  }

  explore = createExplore(ctx);
  invite = createInvite(ctx);
  if (ctx.game().plain) guide = createGuide(ctx);
  const hud = createHud(ctx);
  createPad({ world, boats: () => ctx.step().kind !== 'tour' });
  onToggle((on) => {
    world.setInput(!on && (!awayTo || !!explore.tour()) && document.body.dataset.kind === 'walk'); // 종이 걸음에서는 뒤의 섬을 누를 수 없다
    document.body.classList.toggle('talking', on);
  });
  world.setIsland(me.island);

  function paint() {
    const g = ctx.game();
    const step = ctx.step();
    if (!WALK.includes(step.kind)) return;
    const now = hud.render();
    const { list, aim } = now;
    guide?.tick(now);
    world.setBubbles(explore.tour()?.bubbles ?? bubblesOf(g, me.island, step, list));
    world.setTarget(aim?.target ?? null);
    world.setGuests?.(step.kind === 'day' ? guestsAt(g, me.island) : []);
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
      if (getComputedStyle(kid).position === 'fixed') return false; // 판 밖에 붙인 잔치 사진은 넘친 것이 아니다
      const r = rectOf(kid);
      return r.height && (r.top < box.top - 1 || r.bottom > box.bottom + 1);
    });
  };
  const phone = matchMedia('(max-height: 430px) and (min-aspect-ratio: 3/2)');
  const more = (el) => el.classList.toggle('more', phone.matches && el.scrollHeight - el.clientHeight - el.scrollTop > 12);
  function fitPanel() {
    const el = $('panel').querySelector('.panel');
    if (!el) return;
    if (phone.matches) { // 폰은 글자를 더 줄이지 않는다. 자리가 남으면 키우고, 넘치면 밀어서 보고 더 있다고 알린다
      for (const z of [1.3, 1.2, 1.12, 1.06, 1]) {
        el.style.zoom = z;
        el.style.setProperty('--zoom', z);
        if (!spills(el) && el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) break;
      }
      return more(el);
    }
    more(el);
    for (const z of [1.15, 1.08, 1, .95, .9, .85, .8]) { // 자리가 남으면 조금 키우고, 넘치면 줄인다
      el.style.zoom = z;
      if (!spills(el) && (z <= 1 || (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1))) return;
    }
  }
  $('panel').addEventListener('scroll', (e) => e.target.classList?.contains('panel') && more(e.target), true);
  new MutationObserver(fitPanel).observe($('panel'), { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });

  // 하루의 때(0 아침 … 1 해 질 녘): 오늘 목표를 채운 만큼 해가 기운다. 3D 세계가 이 하나로 해 · 하늘빛 · 창문 불을 맞춘다
  function hourOf(g) {
    if (ctx.step().kind !== 'day') return 0;
    const { got, n } = aimToday(g, me.island, ctx.local().aim);
    return n ? 0.85 * Math.min(1, got / n) : 0;
  }
  function sync() {
    if (room.session.building) return void location.reload(); // 선생님이 마을 짓기로 되돌렸다
    const g = ctx.game();
    world.setState(g);
    world.setHour?.(hourOf(g));
    if (shown !== room.session.at) {
      shown = room.session.at;
      return void enter();
    }
    paint();
    invite.tick();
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

  // 걸음을 여는 이야기: 사람들이 한마디씩 하고, 마지막 말 아래에 지금 할 일 하나가 붙는다. 걸음마다 한 번만
  async function story(at) {
    const g = ctx.game();
    const tale = seat.hands || ctx.local().told ? null : STORY[ctx.step().id]?.(g, me.island);
    if (!tale) return false;
    const { product, residents } = g.islands[me.island];
    const folk = product.as === 'person' ? residents[0] : { type: 'auntie', name: placeOf(product).keeper, happy: true };
    const who = { duri: DURI, folk: residents[0], keeper: folk };
    for (const [i, [by, text]] of tale.lines.entries()) {
      const last = i === tale.lines.length - 1;
      await talk({ who: who[by] ?? by, text, body: last ? todoBox(tale.todo) : null, choices: [{ label: last ? '좋아요!' : '더 들려주세요!', value: true, tone: 'main' }], close: false, lock: 350 });
      if (at !== shown) return true;
    }
    ctx.local().told = true;
    ctx.touch();
    return true;
  }

  async function enter() {
    const step = ctx.step();
    const at = shown;
    telling = true;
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
    if (firstOf(step.lesson) === at && step.lesson > 1 && !seat.hands && !ctx.local().recap) { // 지난 시간 되짚기: 차시 배표보다 먼저, 기기마다 한 번
      $('hud').hidden = true;
      await recap(ctx, step.lesson, () => at === shown);
      if (at !== shown) return;
      ctx.local().recap = true;
      keep.set('locals', locals);
    }
    if (firstOf(step.lesson) === at && !seat.hands && !(seat.told && step.lesson === 1)) { // 마을 만들기를 열 때 이미 본 1차시 배표만 다시 보이지 않는다
      $('hud').hidden = true;
      await ticket({ picture: LESSON_ART[step.lesson - 1], small: `${step.lesson}차시`, title: lesson.title, text: lesson.question, body: aimNote(room.session, at) });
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
      if (step.kind === 'day') banner(DAY[ctx.game().turn], say);
      if (step.open) await opening(step.open);
      if (at !== shown) return;
      const told = await story(at);
      if (at !== shown) return;
      telling = false;
      if (!told && step.kind !== 'day') banner(titleOf(step, ctx.solo), say);
      paint();
      return;
    }
    $('hud').hidden = true;
    world.setInput(false);
    if (step.kind === 'quake') {
      // 성질을 쓰지 않는 판에서는 어디가 부서졌는지 아직 모른다. 우리 마을이 흔들린 것만 겪고, 다음 날 찾아가서 알게 된다
      const q = ctx.game().quake.island;
      const here = ctx.game().plain && q !== me.island ? me.island : q;
      world.pause(false);
      world.view('island', { island: here });
      banner(step.title, say); // 흔들리는 동안에도 무슨 일인지 알게
      document.body.classList.add('quaking');
      await Promise.race([here === q ? world.play('quake', { island: q }) : world.play('tremor', { island: here }), wait(6000)]);
      document.body.classList.remove('quaking');
      if (at !== shown) return;
    } else {
      world.view(step.kind === 'end' ? 'title' : 'map');
      setTimeout(() => at === shown && world.pause(step.kind !== 'end'), 700);
      if (step.id === 'report' && !ctx.local().told && !ctx.mine().done) await gimbap(DURI, () => at !== shown);
      if (at !== shown) return;
      await story(at);
      if (at !== shown) return;
      if (step.kind === 'end' && !ctx.local().feast) { // 잔치 앞에서 일곱 날의 끝을 한 번 맺는다: 우리 주민 여덟 칸이 얼마나 찼나
        const { feast } = await import('./ui/feast.mjs');
        await feast(ctx, () => at !== shown);
        if (at !== shown) return;
        world.view('title');
        ctx.local().feast = true;
        ctx.touch();
      }
    }
    telling = false;
    panel = buildStep(ctx);
    $('panel').replaceChildren(h('div.board', { style: { '--isle': ISLANDS[me.island].color }, class: `k-${step.kind}` },
      h('header', null, h('small', null, `${ISLANDS[me.island].name} · ${step.lesson}차시`, pathDots(pathOf(room.session, at)), roles(at)), h('h1', null, titleOf(step, ctx.solo)), h('p', null, say)), panel.el, h('footer', { id: 'panel-foot' })));
    footer(doneFor === step.id);
  }

  async function opening(kind) {
    const g = ctx.game();
    if (kind === 'boat') { // 모자란 것을 어떻게 채울지 고민하고, 뱃사공 할아버지가 탈것을 가져온다
      if (ctx.local().rider) return;
      const { worry } = await import('./ui/worry.mjs');
      await worry(ctx, () => ctx.step().open === kind);
      if (ctx.step().open !== kind) return;
      ctx.local().rider = true;
      ctx.touch();
    }
    if (kind === 'build') {
      if (ctx.local().tried3) return;
      const { buildTry } = await import('./ui/build-try.mjs');
      await buildTry(ctx, () => ctx.step().open === kind);
      if (ctx.step().open !== kind) return;
      ctx.local().tried3 = true;
      ctx.touch();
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

  function leave() {
    keep.set('seat', null);
    keep.set('locals', {});
    keep.set('room', null);
    home();
  }

  room.on('change', sync);
  room.on('status', (s) => {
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
  $('leave').onclick = async () => (await talk({ who: { art: 'ui-boat', name: '나가기' }, text: `처음 화면으로 나갈까요? ${seat.solo ? '나가면 이 차시를 처음부터 다시 해요.' : '다시 들어오면 이어서 할 수 있어요.'}`, choices: [{ label: '계속할래요', value: false, tone: 'main' }, { label: '나갈래요', value: true }] })) && leave();
  document.body.dataset.page = 'play';
  sync();
}

setupFull();
setupSound();
startClock({ step: () => window.__game?.ctx.step(), script: [VILLAGE_STEP, ...SCRIPT], show: params.has('clock') });
function urlSeat() {
  setHero(params.get('hero')); // 주소 옵션 ?hero=boy
  const lesson = Number(params.get('lesson')) || 1;
  const climate = soloClimate();
  if (IDS.includes(params.get('island'))) return { solo: true, island: params.get('island'), lesson, friends: 1, climate, kind: Number(params.get('kind')) || 0, ...(params.has('hands') && { hands: true }) }; // 시험 주소 &hands=1: 체험만
  const step = params.get('step');
  if (step === 'village') return soloSeat(1, { climate });
  return soloSeat(lesson, { climate, ...(step ? { building: false, island: village.get()?.home ?? 'A', village: village.get()?.village } : {}) });
}
const seat = params.get('solo') ? urlSeat() : keep.get('seat');
if (params.get('solo')) try { // 새로고침하면 처음 걸음이 아니라 하던 데서 이어지게 한다
  const q = new URLSearchParams(location.search);
  for (const k of ['solo', 'step', 'island', 'lesson']) q.delete(k);
  history.replaceState(null, '', `${location.pathname}?${q}`);
} catch { /* 주소를 못 바꾸는 곳에서는 그대로 둔다 */ }
if (seat?.island || seat?.building) begin(seat);
else {
  gate();
  // 첫 화면을 보는 동안 3D 부품을 미리 받아 둔다. 누른 뒤에 받기 시작하면 교실 인터넷에서는 그만큼 더 기다린다
  if (params.get('flat') !== '1') setTimeout(() => import('./world/models/index.mjs').then(() => import('./world/world.mjs')).catch(() => {}), 1200);
}
