// 큰 화면. 아이들이 함께 보는 TV 화면(1920×1080 한 판을 창 크기에 맞춰 줄이거나 늘린다).
// 조종석 창 안에서도, 새 창에서도 같은 것을 쓴다. 무엇을 열어 두었는지는 조종석의 ui가 정한다.
//
//   const stage = createStage(el, { send, bar: true });   send({ type:'open'|'world'|'group'|'pick'|'next'|'desk' … })
//   stage.show({ session, presence, code, join, demo, ui, ahead });
import { IDS, RULES, goal, helpPlan, isBroken, makes, others, starsUsed, totalHappy, whatIf } from './engine.mjs';
import { GUESSES, LESSONS, LIKE, MODELS, MODELS_TITLE, REAL, WORDS, dominoCards, quakeNews, sortCards, stepFor, stepOf, wordHere } from './lesson.mjs';
import { DAY, josa } from './ko.mjs';
import { createTradeMap } from './ui/trade-map.mjs';
import { CHANGE, HELP, TRAIT, WHY, art, calm, color, esc, flap, groupNo, iconOf, land, landPic, leftOf, meetFront, meetTag, mmss, patch, progressOf, reason, wishName } from './teacher-kit.mjs';
import { BUILDINGS, VILLAGE } from './village.mjs';

const isle = (id) => `style="--c:${color(id)}"`;
const part = (name, cls = '', tag = 'div') => `<${tag} data-part="${name}" class="${cls}"></${tag}>`;
const stars = (n, max = 3) => `<span class="stars" aria-label="별 ${n}개">${Array.from({ length: max }, (_, i) => art('ui-star', i < n ? '' : 'none')).join('')}</span>`;
const nameTag = (id, extra = '') => `<b class="label" ${isle(id)}>${land(id)}${extra}</b>`;
const crate = (g, have, cls = '') => `<div class="crate ${cls}">${IDS.map((k) => `<span class="slot ${have(k) ? 'on' : ''}" ${isle(k)}>${have(k) ? art(iconOf(g.islands[k].product), '', g.islands[k].product.name) : '?'}</span>`).join('')}</div>`;
const people = (n) => `${n}명`;
const isleArt = landPic;
// 아이들 글. 길면 글자를 조금 줄여 끝까지 보이게 한다
const hand = (text = '') => `<p class="hand ${text.length > 80 ? 'long' : text.length > 40 ? 'mid' : ''}">${esc(text)}</p>`;

// 낱말 카드 앞면의 그림. 게임에서 겪은 장면을 떠올리게 한다
const WORD_ART = {
  희소성: (g) => (g.plain ? `<span class="want">${Object.keys(BUILDINGS).map((id) => art(`town-${id}`)).join('')}</span><span class="want">${art('ui-coin').repeat(VILLAGE.budget)}</span>` : `<span class="want">${art('ui-star', 'none').repeat(8)}</span><span class="want">${art('ui-coin').repeat(4)}</span>`),
  '합리적 선택': (g) => art('ui-bubble') + art('ui-heart') + art(g.plain ? 'ui-coin' : 'ui-star'),
  생산: (g) => madeOf(g, 'goods') + madeOf(g, 'person'),
  소비: (g) => art('face-boy-happy') + madeOf(g, 'goods'),
  교류: (g) => madeOf(g, 'goods') + art('ui-boat') + madeOf(g, 'person'),
  상호의존: () => IDS.map(isleArt).join(''),
};
const madeOf = (g, as) => art(iconOf(g.islands[IDS.find((id) => g.islands[id].product.as === as)].product));

// 모든 바다의 모둠을 고른 것마다 모은다
const votes = (v, step, key) => v.session.worlds.flatMap((w, i) => IDS.map((id) => ({ w: i, id, no: groupNo(v.session, i, id), value: w.answers[step]?.[id]?.[key] }))).filter((x) => x.value != null);
const chip = (x) => `<span class="chip" ${isle(x.id)}>${x.no}모둠</span>`;
const happyToday = (v) => {
  const g = v.g;
  return g.step === 'turn' ? IDS.reduce((n, id) => n + g.islands[id].residents.filter((r) => r.happy === g.turn).length, 0) : IDS.reduce((n, id) => n + (g.history.at(-1)?.islands[id].happy ?? 0), 0);
};
// 서른두 명의 얼굴. 행복해지면 색이 돌아온다
const crowd = (g) => IDS.map((id) => `<div class="row" ${isle(id)}>${g.islands[id].residents.map((r) => art(`face-${r.type}-${r.happy ? 'happy' : 'calm'}`, r.happy ? 'on' : '', '')).join('')}</div>`).join('');

// ── 큰 화면에서 여는 것들 ────────────────────────────────────────────────
// 조종석과 큰 화면이 같은 목록을 단추로 보여 준다. hidden은 큰 화면에서 단추 대신 그림을 누르는 것.
export function revealsOf(v) {
  const { step, g } = v;
  const one = (id, label, more = {}) => ({ id, label, on: v.open(id), ...more });
  switch (step.kind) {
    case 'village': return [one('towns', '모둠마다 지은 마을 보기')];
    case 'stars': return [one('stars', '모둠마다 붙인 별 보기')];
    case 'revise': return [one('why', '모둠 까닭 보기')];
    case 'words': return [
      ...(step.naming ? [one('names', '모둠이 지은 이름 보기')] : []),
      ...step.words.map((w, i) => one(`w${i}`, `낱말 카드: ${w}`, { hidden: true })),
    ];
    case 'guess': return [one('guess', '우리 반 생각 보기')];
    case 'why': return [one('why', '우리 반 생각 보기')];
    case 'result': return [
      ...(g.history.length > 1 ? [one('before', `${DAY[g.history.at(-2).turn]} 지도와 견주기`)] : []),
      ...(step.id === 'result6' && v.answers('result6')[g.quake?.island]?.letter ? [one('letter', `${land(g.quake.island)}에서 온 편지 읽기`)] : []),
    ];
    case 'sort': return sortCards(g).map((c) => one(c.id, `${c.text.length > 17 ? `${c.text.slice(0, 16)}…` : c.text}`, { hidden: true }));
    case 'domino': return [one('play', v.open('play') ? '다시 보기' : '차례로 멈추는 모습 보기', { again: true })];
    case 'council': {
      const q = g.quake;
      if (q.fixed || g.step !== 'council') return [];
      const wait = others(q.island).filter((id) => v.world.seats[id] === 'team' && !q.picks[id]);
      return [one('picks', '모둠 생각 열기', { lock: wait.length ? `아직 ${josa(wait.map(land).join(', '), '이')} 정하고 있어요` : '' })];
    }
    case 'whatif': return [...['교류가 없었다면', '아무도 돕지 않았다면', '우리 네 지역의 기록'].map((label, i) => one(`r${i}`, label, { hidden: true })), one('wish', '모둠이 바꾸고 싶은 것 보기')];
    case 'real': return [...REAL.map((r, i) => one(`s${i}`, `닮은 점: ${r.place}`, { hidden: true })), one('models', '네 지역이 본뜬 곳 보기')];
    default: return [];
  }
}

// ── 걸음 종류마다 무엇을 보여 줄까 ─────────────────────────────────────────
// html: 걸음이 바뀔 때 한 번. parts: 자료가 바뀔 때마다(바뀐 칸만 다시 그린다). update: 지도와 숫자.
const MAPS = { html: (side) => `<div class="mapbox" data-map></div><aside class="side">${side}</aside>` };

const joinHtml = (v) => `<section class="join"><h2>반 번호</h2><div class="flap code" data-flap="code"></div><p>태블릿에서 이 주소를 열어요</p>${part('join', 'url')}</section>${part('list', `boarding n${v.session.worlds.length}`)}`;
const joinUrl = (v) => (v.demo ? '미리 보기에서는 들어올 수 없어요' : esc(v.join || '…'));

const KINDS = {
  // 네 모둠이 저마다 마을을 짓는 동안: 누가 들어왔고 다 지었는지. 단추를 누르면 무엇을 지었고 어느 지역이 됐는지 견주어 본다
  village: {
    html: joinHtml,
    parts: (v) => ({
      join: joinUrl(v),
      list: v.session.worlds.map((w, i) => IDS.map((id) => {
        const n = v.presence[i]?.[id] ?? 0;
        const made = w.build.done[id];
        const told = made && v.open('towns');
        return `<div class="pass ${n ? 'in' : ''}" ${told ? isle(w.build.home[id]) : 'style="--c:#8fc4d1"'}>${art(told ? `town-${made.built[0]}` : 'ui-hammer')}<div><b>${groupNo(v.session, i, id)}모둠</b><span>${told ? `${BUILDINGS[made.built[0]].name}, ${land(w.build.home[id])}` : made ? '다 지었어요' : n ? '짓고 있어요' : '기다려요'}</span></div>${n ? art('ui-boat', 'boat', '들어왔어요') : ''}</div>`;
      }).join('')).join(''),
    }),
    update: (el, v) => flap(el.querySelector('[data-flap="code"]'), v.code),
  },

  tour: {
    html: joinHtml,
    parts: (v) => ({
      join: joinUrl(v),
      list: v.session.worlds.map((w, i) => IDS.map((id) => {
        const n = v.presence[i]?.[id] ?? 0;
        return `<div class="pass ${n ? 'in' : ''}" ${isle(id)}>${art(iconOf(w.game.islands[id].product))}<div><b>${groupNo(v.session, i, id)}모둠</b><span>${land(id)}</span></div>${n ? art('ui-boat', 'boat', '들어왔어요') : ''}</div>`;
      }).join('')).join(''),
    }),
    update: (el, v) => flap(el.querySelector('[data-flap="code"]'), v.code),
  },

  stars: {
    html: () => `<section class="lack"><div class="rows">${Object.values(TRAIT).map((t) => `<div>${art(t.art)}<b>${t.name}</b>${stars(1)}</div>`).join('')}</div>
      <p><span>${Array.from({ length: RULES.starCoins }, () => art('ui-coin')).join('')}</span>빈 별 자리는 여덟 개, 동전은 네 개</p></section>${part('list', 'four')}`,
    parts: (v) => ({
      list: IDS.map((id) => {
        const l = v.g.islands[id];
        const left = RULES.starCoins - starsUsed(l.stars);
        return `<div class="made" ${isle(id)}>${nameTag(id)}${art(iconOf(l.product), 'big')}${v.open('stars')
          ? `<div class="mini">${Object.values(TRAIT).map((t) => `<span>${art(t.art, '', t.name)}${stars(l.stars[t.id])}</span>`).join('')}</div>`
          : `<p>${progressOf(v.session, v.w, id).done && !left ? '다 정했어요' : left ? `동전 ${left}개 남음` : '동전을 다 썼어요'}</p>`}</div>`;
      }).join(''),
    }),
  },

  meet: {
    html: () => `${part('list', 'four faces')}<p class="count">만난 주민 <b data-num="met">0</b>명 / <b data-num="all">0</b>명</p>`,
    parts: (v) => ({
      list: IDS.map((id) => `<div class="met" ${isle(id)}>${nameTag(id)}<div>${meetFront(v.g, id).map((r) => `<figure class="${r.met ? 'on' : ''}">${art(`face-${r.type}-${r.met ? 'happy' : 'calm'}`)}<figcaption>${r.met ? `${art(meetTag(v.g, id, r).art)}${meetTag(v.g, id, r).name}` : '?'}</figcaption></figure>`).join('')}</div></div>`).join(''),
    }),
    nums: (v) => { const all = IDS.flatMap((id) => meetFront(v.g, id)); return { met: all.filter((r) => r.met).length, all: all.length }; },
  },

  revise: {
    html: () => `${part('list', 'four')}<p class="legend"><span>${art('ui-star')}우리가 붙인 별</span><span>${art('ui-heart')}그것을 좋아한 주민</span></p>`,
    parts: (v) => ({
      list: IDS.map((id) => {
        const l = v.g.islands[id];
        const a = v.answers(v.step.id)[id] ?? {};
        const like = (t) => l.residents.slice(0, 4).filter((r) => r.met && r.fav === t).length;
        return `<div class="choice ${v.open('why') ? 'said' : ''}" ${isle(id)}>${nameTag(id)}<div class="head">${art(iconOf(l.product), 'big')}<b>${a.change ? CHANGE[a.change] : '이야기하고 있어요'}</b></div>
          <div class="rows">${Object.values(TRAIT).map((t) => `<div>${art(t.art, '', t.name)}${stars(l.stars[t.id])}<span class="likes" aria-label="좋아한 주민 ${like(t.id)}명">${art('ui-heart').repeat(like(t.id))}</span></div>`).join('')}</div>
          ${v.open('why') ? hand(reason(a) || '아직 까닭이 없어요') : ''}</div>`;
      }).join(''),
    }),
  },

  words: {
    html: (v) => `${v.step.naming ? part('names', 'names bond') : ''}
      <div class="cards c${v.step.words.length}">${v.step.words.map((w, i) => `<button type="button" class="card" data-act="open:w${i}"><span class="front"><span class="art">${WORD_ART[w]?.(v.g) ?? ''}</span><span>${wordHere(w, v.g)}</span><em>이런 일을 뭐라고 할까요?</em></span><span class="back"><b>${w}</b><span>${WORDS[w].easy}</span><small>${WORDS[w].careful}</small></span></button>`).join('')}</div>`,
    parts: (v) => ({
      names: IDS.map((id) => {
        const name = v.answers(v.step.id)[id]?.name;
        const shown = v.open('names') ? (name ? esc(name) : v.world.seats[id] === 'team' ? '아직 짓고 있어요' : '컴퓨터가 맡았어요') : name ? '정했어요' : '…';
        return `<div ${isle(id)} class="${v.open('names') && name ? 'on' : ''}"><span><small>${land(id)}</small><b>${shown}</b></span></div>`;
      }).join(''),
    }),
    update: (el, v) => el.querySelectorAll('.card').forEach((c, i) => c.classList.toggle('open', v.open(`w${i}`))),
  },

  guess: {
    html: (v) => `<figure class="scene">${art(v.step.about === 1 ? 'scene-play' : 'scene-quake')}</figure><section class="line"><h2>오늘 행복해질 주민은?</h2>${part('cols', 'cols')}${part('note', 'note')}</section>`,
    parts: (v) => {
      const got = votes(v, v.step.id, 'n');
      const voted = (w, id) => typeof w.answers[v.step.id]?.[id]?.n === 'number'; // 답을 내고 끊긴 모둠도 함께 센다
      const all = v.session.worlds.reduce((n, w) => n + IDS.filter((id) => w.seats[id] === 'team' || voted(w, id)).length, 0);
      return {
        cols: GUESSES[v.step.id].map((n) => `<div><b>${people(n)}</b><span class="hearts">${n ? art('ui-heart').repeat(n) : '<i></i>'}</span><p>${v.open('guess') ? got.filter((x) => x.value === n).map(chip).join('') : ''}</p></div>`).join(''),
        note: v.open('guess') ? '' : got.length ? `${all}모둠 가운데 ${got.length}모둠이 맞혀 봤어요` : '모둠마다 맞혀 보고 있어요',
      };
    },
  },

  day: {
    html: () => MAPS.html(`<h2>오늘 행복해진 주민</h2><p class="huge"><b data-num="today">0</b>명</p><p class="sum">네 지역 모두 <b data-num="all">0</b>명 / 32명</p>${part('crowd', 'crowd')}`),
    parts: (v) => ({ crowd: crowd(v.g) }),
    nums: (v) => ({ today: happyToday(v), all: totalHappy(v.g) }),
    map: () => ({ mode: 'flow' }),
  },

  why: {
    html: () => `<p class="huge zero"><b>0</b>명</p>${part('crates', 'four crates')}${part('cols', 'cols three')}`,
    parts: (v) => {
      const got = votes(v, v.step.id, 'pick');
      return {
        crates: IDS.map((id) => `<div>${nameTag(id)}${crate(v.g, (k) => k === id)}</div>`).join(''),
        cols: Object.entries(WHY).map(([key, text]) => `<div><b>${text}</b><p>${v.open('why') ? got.filter((x) => x.value === key).map(chip).join('') : ''}</p></div>`).join(''),
      };
    },
  },

  result: {
    html: () => MAPS.html(`${part('head', 'head')}<p class="huge"><b data-num="today">0</b>명</p>${part('days', 'days')}${part('more', 'more')}`),
    parts: (v) => {
      const row = v.open('before') ? v.g.history.at(-2) : v.g.history.at(-1);
      const max = Math.max(4, ...v.g.history.map((h) => IDS.reduce((n, id) => n + h.islands[id].happy, 0)));
      const sum = (h, as) => IDS.reduce((n, to) => n + IDS.reduce((m, from) => m + (v.g.islands[from].product.as === as ? h.islands[to].bought[from] : 0), 0), 0);
      const letter = v.open('letter') && v.answers('result6')[v.g.quake.island]?.letter;
      return {
        head: `<h2>${v.ui.pick ? `${land(v.ui.pick)} 주민을 행복하게 한 것` : `${DAY[row.turn]} 행복해진 주민`}</h2>`,
        days: letter ? '' : v.g.history.map((h) => {
          const n = IDS.reduce((m, id) => m + h.islands[id].happy, 0);
          return `<div class="${h.turn === row.turn ? 'on' : ''} ${h.quake ? 'quake' : ''}"><b>${n}</b><i style="height:${Math.max(6, (n / max) * 150)}px"></i><span>${DAY[h.turn].slice(0, 2)}</span></div>`;
        }).join(''),
        more: v.ui.pick ? '<button type="button" class="soft" data-act="pick:">네 지역 모두 보기</button>'
          : letter ? `<blockquote ${isle(v.g.quake.island)}>${nameTag(v.g.quake.island, '에서 온 편지')}${hand(letter)}</blockquote>`
            : `<p>${art('ui-crate')}오간 물건 <b>${sum(row, 'goods')}개</b></p><p>${art(iconOf(v.g.islands[IDS.find((id) => v.g.islands[id].product.as === 'person')].product))}오간 사람 <b>${sum(row, 'person')}명</b></p>${v.step.id === 'result2' && !v.open('before') ? `<p class="gifts">${art('ui-coin')}우리 것을 팔아 번 동전 ${IDS.map((id) => `<span ${isle(id)}>${land(id)} <b>${v.g.islands[id].earned}</b></span>`).join('')}</p>` : ''}`,
      };
    },
    nums: (v) => {
      const row = v.open('before') ? v.g.history.at(-2) : v.g.history.at(-1);
      return { today: v.ui.pick ? row.islands[v.ui.pick].happy : IDS.reduce((n, id) => n + row.islands[id].happy, 0) };
    },
    map: (v) => ({ mode: v.ui.pick ? 'makers' : 'flow', island: v.ui.pick || undefined, turn: v.open('before') ? v.g.history.at(-2).turn : undefined }),
    pickable: true,
  },

  sort: {
    html: (v) => `<div class="bins"><section><h2>생산</h2></section><section><h2>소비</h2></section></div>${sortCards(v.g).map((c, i) => `<button type="button" class="deed" data-act="open:${c.id}" data-id="${c.id}" data-to="${c.answer}" style="--i:${i}">${art(`${c.as}-${c.icon}`)}<span>${c.text}</span></button>`).join('')}`,
    parts: () => ({}),
    update: (el, v) => {
      const row = { make: 0, use: 0 };
      el.querySelectorAll('.deed').forEach((d) => {
        const on = v.open(d.dataset.id);
        d.classList.toggle('in', on);
        d.classList.toggle('use', d.dataset.to === 'use');
        if (on) d.style.setProperty('--n', row[d.dataset.to]++);
      });
    },
  },

  quake: {
    html: (v) => `<figure class="scene">${art('scene-quake')}</figure><section class="news"><h2>${quakeNews(v.g.quake.island)}</h2><p class="safe">사람들은 모두 안전해요.</p>
      <ul><li><b>흔들릴 때</b>책상 아래에서 머리를 지켜요</li><li><b>멈추면</b>질서를 지키며 계단으로 나가요</li><li><b>밖에서</b>건물에서 떨어진 넓은 곳으로 가요</li></ul></section>`,
    parts: () => ({}),
  },

  domino: {
    html: (v) => MAPS.html(`<ol class="falls">${dominoCards(v.g, v.g.quake.island).map((c) => `<li><span>${c.text}</span></li>`).join('')}</ol>`),
    parts: () => ({}),
    map: (v) => ({ mode: 'domino', hold: !v.open('play') }),
    beat: (el, n) => el.querySelectorAll('.falls li').forEach((li, i) => li.classList.toggle('on', i < n)),
  },

  // 왼쪽은 멈춘 지역의 구조 본부, 오른쪽은 돕는 세 지역. 정한 것은 닫힌 상자로 떠 있다가 단추를 누르면 열린다.
  council: {
    html: () => `${part('hq', 'hq')}${part('list', 'helpers')}`,
    parts: (v) => {
      const g = v.g;
      const q = g.quake;
      if (q.fixed || g.step !== 'council') return { hq: `<figure class="scene">${art('scene-help')}</figure><p class="party">네 지역이 다시 움직여요!</p>`, list: '' };
      const a = v.answers(v.step.id);
      const letter = a[q.island]?.letter || v.answers('day5')[q.island]?.letter;
      const open = v.open('picks');
      const jar = Math.min(RULES.helpMoney, open ? helpPlan(g).jar : q.jar);
      const builder = q.people.length || (open && others(q.island).some((k) => q.picks[k] === 'people'));
      return {
        hq: `<div class="broken" ${isle(q.island)}>${isleArt(q.island)}${art('ui-quake', 'crack')}${nameTag(q.island, ' 구조 본부')}</div>
          <div class="bubble">${hand(letter || '이웃 지역에 부탁하는 글을 쓰고 있어요…')}</div>
          <div class="need"><p>모금함<span>${Array.from({ length: RULES.helpMoney }, (_, i) => art('ui-coin', i < jar ? '' : 'none')).join('')}</span></p><p>고칠 사람<span>${art('person-builder', builder ? 'man' : 'man none')}</span></p></div>`,
        list: others(q.island).map((id) => {
          const now = q.picks[id];
          const mine = a[id] ?? {};
          const say = !now ? '<b class="wait">이야기하고 있어요</b>' : !open ? '<b>정했어요</b>'
            : `${mine.first && mine.first !== now ? `<small>처음에는 ${josa(HELP[mine.first].name, '을')} 골랐어요</small>` : ''}${hand(reason(mine))}`;
          return `<div class="vote ${now && open ? `open ${now}` : ''}" ${isle(id)}><div class="lane">${now ? `${art(open ? HELP[now].art : 'ui-crate')}${open ? `<b>${HELP[now].name}</b>` : ''}` : ''}</div><div class="port">${isleArt(id)}${nameTag(id)}</div><div>${say}</div></div>`;
        }).join(''),
      };
    },
    update: (el, v) => el.classList.toggle('again', v.g.quake.fixed || v.g.step !== 'council'),
  },

  final: {
    html: () => `<section class="grand"><h2>네 지역이 함께 행복하게 한 주민</h2><p class="huge"><b data-num="all">0</b>명</p><p class="sum">모두 32명 가운데</p>${part('key', 'key')}</section>${part('chart', 'chart')}`,
    parts: (v) => ({
      key: IDS.map((id) => `<span ${isle(id)}>${land(id)}</span>`).join(''),
      chart: v.g.history.map((h, i) => `<div class="${h.quake ? 'quake' : ''}" style="--d:${i * 0.22}s"><b>${h.total}</b><i>${[...IDS].reverse().map((id) => `<u ${`style="--c:${color(id)};height:${(h.islands[id].total / goal()) * 560}px"`}></u>`).join('')}</i><span>${DAY[h.turn]}</span><em>${i === 0 ? '교류가 없던 날' : h.quake ? `${josa(land(h.quake), '이')} 멈춘 날` : v.g.quake?.fixedTurn === h.turn ? '다시 움직인 날' : ''}</em></div>`).join(''),
    }),
    nums: (v) => ({ all: totalHappy(v.g) }),
    slow: 1700,
  },

  whatif: {
    html: () => `<div class="bars">${[['alone', '교류가 없었다면', 'ui-boat'], ['nohelp', '아무도 돕지 않았다면', 'ui-aid'], ['record', '우리 네 지역의 기록', 'ui-heart']].map(([k, text, icon], i) => `<button type="button" class="${k}" data-act="open:r${i}">${art(icon)}<span>${text}</span><i><u></u><em>몇 명이었을까요?</em></i><strong><b data-num="r${i}">0</b>명</strong></button>`).join('')}</div>${part('wish', 'four wish')}`,
    parts: (v) => ({
      wish: !v.open('wish') ? '' : IDS.map((id) => {
        const a = v.answers('whatif')[id] ?? {};
        return `<div ${isle(id)}>${nameTag(id)}<b>${wishName(v.g, a.change) ?? '아직 고르고 있어요'}</b>${hand(a.why)}</div>`;
      }).join(''),
    }),
    nums: (v) => Object.fromEntries(['alone', 'nohelp', 'record'].map((k, i) => [`r${i}`, v.open(`r${i}`) ? (whatIf(v.g, k).at(-1)?.total ?? 0) : 0])),
    update: (el, v) => {
      el.classList.toggle('told', v.open('wish'));
      el.querySelectorAll('.bars button').forEach((b, i) => {
        const on = v.open(`r${i}`);
        b.classList.toggle('open', on);
        b.querySelector('u').style.width = on ? `${((whatIf(v.g, b.classList[0]).at(-1)?.total ?? 0) / goal()) * 100}%` : '0';
      });
    },
    slow: 1100,
  },

  // 교류 지도처럼 두 고장 사이에 길을 그린다. 오고 간 일은 길이 둘, 보내기만 한 일은 하나다.
  // 아래 띠(models)는 게임 속 네 지역이 본뜬 진짜 곳. 열면 이야기 네 줄이 조금 줄어 자리를 낸다.
  real: {
    html: () => `${REAL.map((r, i) => {
      const [from, way, to] = r.place.split(/\s*([↔→])\s*/);
      return `<article><b class="place">${from}</b><div class="way ${way === '↔' ? 'both' : ''}"><i></i>${way === '↔' ? '<i class="back"></i>' : ''}${art(r.before)}</div><b class="place">${to}</b>
        <div><p><b>${r.year}</b> ${r.text}</p><small>출처: ${r.source}</small></div><button type="button" class="like" data-act="open:s${i}"></button></article>`;
    }).join('')}${part('models', 'models')}`,
    parts: (v) => ({
      models: v.open('models') ? `<h2>${MODELS_TITLE}</h2><div>${MODELS.map((m) => `<div>${nameTag(m.id)}<span>${m.place}</span><p>${m.text}</p></div>`).join('')}</div>` : '',
    }),
    update: (el, v) => {
      el.classList.toggle('told', v.open('models'));
      el.querySelectorAll('.like').forEach((b, i) => {
        const on = v.open(`s${i}`);
        b.classList.toggle('open', on);
        const pic = el.querySelectorAll('.way img')[i]; // 열기 전 그림은 이야기마다 다르고, 답(물건·사람·돈)을 알려 주지 않는다
        const name = on ? REAL[i].pic ?? { goods: 'ui-crate', people: 'person-doctor' }[REAL[i].art] : REAL[i].before;
        if (!pic.src.endsWith(`/${name}.webp`)) pic.src = `./art/${name}.webp`;
        patch(b, on ? `${art({ goods: 'ui-crate', people: 'ui-hammer', money: 'ui-coin' }[REAL[i].like])}<span>${LIKE[REAL[i].like]}</span>` : '<span>우리 게임의 무엇과 닮았나요?</span>');
      });
    },
  },

  report: {
    html: () => `${part('list', 'groups')}${part('paper', 'paper')}`,
    parts: (v) => {
      const id = v.ui.pick || IDS[0];
      const g = v.g;
      const a = v.answers('report')[id] ?? {};
      const name = v.answers('words1')[id]?.name;
      const p = g.islands[id].product;
      return {
        list: IDS.map((k) => `<button type="button" data-act="pick:${k}" class="${k === id ? 'on' : ''} ${progressOf(v.session, v.w, k).done ? 'done' : ''}" ${isle(k)}>${art(iconOf(g.islands[k].product))}<span><b>${groupNo(v.session, v.w, k)}모둠</b>${land(k)}</span></button>`).join(''),
        paper: `<div class="sheet" data-key="${id}" ${isle(id)}><header>${art(iconOf(p), 'big')}<h2>${land(id)}의 ${esc(name || p.name)}</h2></header>
          <section><h3>지진이 났을 때 우리는</h3>${hand(a.q1 || '아직 쓰고 있어요…')}</section><section><h3>우리가 사는 지역이라면</h3>${hand(a.q2 || '아직 쓰고 있어요…')}</section></div>`,
      };
    },
  },

  end: {
    html: () => `<figure class="scene">${art('scene-festival')}</figure><p class="party">네 지역이 함께 <b data-num="all">0</b>명을 행복하게 했어요!</p>`,
    parts: () => ({}),
    nums: (v) => ({ all: totalHappy(v.g) }),
    slow: 1500,
  },
};

export function createStage(root, { send, bar = false } = {}) {
  root.innerHTML = `<div class="stage"><div class="artboard"><header><div class="where"><p><b data-lesson></b><span data-question></span></p><h1></h1></div><nav class="seas"></nav><div class="clock"><div class="flap" data-turn="no"></div><small></small></div></header>
    <main></main><footer>${bar ? '<button type="button" class="soft" data-act="desk">조종석으로</button>' : '<span></span>'}<div class="opens"></div>${bar ? '<button type="button" class="ticket" data-act="next">다음</button>' : '<span></span>'}</footer><p class="fake">미리 보기예요. 모둠과 글은 모두 가짜예요.</p></div></div>`;
  const [frame, board] = [root.querySelector('.stage'), root.querySelector('.artboard')];
  const $ = (q) => board.querySelector(q);
  const main = $('main');
  let now = '';
  let map = null;
  let kind = null;
  let last = null;
  let wasPlaying = 0;
  const shown = new Map(); // 지금 화면에 있는 숫자

  const fit = () => {
    const k = Math.min(frame.clientWidth / 1920, frame.clientHeight / 1080) || 1;
    board.style.transform = `translate(-50%,-50%) scale(${k})`;
  };
  const size = new ResizeObserver(fit);
  size.observe(frame);
  fit();

  board.addEventListener('click', (e) => {
    const [type, id] = (e.target.closest('[data-act]')?.dataset.act ?? '').split(':');
    if (type) send?.({ type, id });
  });

  // 숫자가 굴러 올라간다
  function roll(name, to, ms) {
    const el = main.querySelector(`[data-num="${name}"]`);
    if (!el || shown.get(name) === to) return;
    const from = shown.get(name) ?? 0;
    shown.set(name, to);
    if (calm() || from === to) return void (el.textContent = to);
    const t0 = performance.now();
    const step = (t) => {
      if (shown.get(name) !== to || !el.isConnected) return;
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function show(raw) {
    const w = Math.min(raw.ui.world ?? 0, raw.session.worlds.length - 1);
    const world = raw.session.worlds[w];
    const step = stepFor(stepOf(raw.session), world.game);
    const v = { ...raw, w, world, g: world.game, step, open: (id) => (raw.ui.open ?? []).includes(id), answers: (id) => world.answers[id] ?? {} };
    last = v;
    const lesson = LESSONS[step.lesson - 1];
    patch($('[data-lesson]'), `${step.lesson}차시`);
    patch($('[data-question]'), lesson.question);
    patch($('h1'), step.kind === 'day' ? `${DAY[v.g.turn]}${step.id === 'day7' ? ', 마지막 날' : ''}` : step.title);
    frame.classList.toggle('demo', !!v.demo);
    frame.dataset.kind = step.kind;
    patch($('.seas'), v.session.worlds.length > 1 && !['guess', 'why', 'quake', 'sort', 'real', 'tour', 'village'].includes(step.kind) ? v.session.worlds.map((_, i) => `<button type="button" data-act="world:${i}" aria-pressed="${i === w}">바다 ${i + 1}</button>`).join('') : '');

    const key = `${step.id} ${w}`;
    kind = KINDS[step.kind];
    if (key !== now) {
      now = key;
      map?.destroy();
      map = null;
      shown.clear();
      wasPlaying = 0;
      main.className = `k-${step.kind === 'village' ? 'tour' : step.kind}`; // 두 걸음은 같은 짜임(반 번호와 들어온 모둠)을 쓴다
      main.innerHTML = kind.html(v);
      main.classList.remove('enter');
      void main.offsetWidth;
      main.classList.add('enter');
      const box = main.querySelector('[data-map]');
      if (box) map = createTradeMap(box, { onPick: kind.pickable ? (id) => send?.({ type: 'pick', id: last.ui.pick === id ? '' : id }) : undefined, onBeat: kind.beat ? (n) => kind.beat(main, n) : undefined });
    }
    for (const [name, html] of Object.entries(kind.parts(v))) patch(main.querySelector(`[data-part="${name}"]`), html);
    kind.update?.(main, v);
    for (const [name, n] of Object.entries(kind.nums?.(v) ?? {})) roll(name, n, kind.slow ?? 700);
    if (map) {
      map.show(v.g, kind.map(v));
      const plays = v.ui.plays ?? 0;
      if (step.kind === 'domino' && v.open('play') && wasPlaying && plays !== wasPlaying) map.replay();
      wasPlaying = plays;
    }
    patch($('.opens'), revealsOf(v).filter((r) => !r.hidden).map((r) => `<button type="button" class="reveal" data-act="open:${r.id}" aria-pressed="${r.on && !r.again}" ${r.lock ? 'disabled' : ''}>${r.lock || r.label}</button>`).join(''));
    tick();
  }
  function tick() {
    if (!last) return;
    const { timer } = last.session;
    const left = leftOf(timer, Date.now() + (last.ahead ?? 0));
    flap($('.clock .flap'), mmss(left));
    $('.clock').classList.toggle('late', left === 0);
    patch($('.clock small'), timer.paused ? '시계를 멈췄어요' : left === 0 ? '시간이 다 됐어요' : '');
  }
  const clock = setInterval(tick, 250);
  return {
    show,
    destroy() {
      clearInterval(clock);
      size.disconnect();
      map?.destroy();
      root.replaceChildren();
    },
  };
}
