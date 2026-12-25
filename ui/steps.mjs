// 섬을 걷지 않는 걸음의 화면. 걸음이 바뀌면 build(ctx)로 한 번 만들고, 자료가 바뀌면 update()만 부른다.
import { IDS, ISLANDS, TRAITS, TRAIT_IDS, RULES, WAYS, starsUsed, totalHappy, goal, helpPlan, whatIf, others, ridesOf, wayOf } from '../engine.mjs';
import { WORDS, REASONS, REAL, LIKE, MODELS, MODELS_TITLE, GUESSES, wordHere, sortCards, dominoCards, tradedWith, helpStory, thanksOf } from '../lesson.mjs';
import { josa, letters, DAY } from '../ko.mjs';
import { h, art, fill, goodsArt, face, countUp, calm, toast, TRAIT_ART } from './dom.mjs';
import { talk } from './dialog.mjs';

const traitName = Object.fromEntries(TRAITS.map((t) => [t.id, t.name]));
const land = (id) => ISLANDS[id].name;
const main = (label, onclick, props = {}) => h('button.main', { type: 'button', onclick, ...props }, label);

// 쓰던 글은 이 태블릿에 남긴다. 새로고침하거나 선생님이 되돌려도 이어 쓸 수 있다. 방이 받으면 ctx.forget()으로 지운다.
function draft(ctx, el, key, saved = '') {
  el.value = ctx.local()[key] ?? saved ?? '';
  el.addEventListener('input', () => {
    ctx.local()[key] = el.value;
    ctx.touch();
  });
  return el;
}

// 셋 가운데 고르고 이어 쓰는 까닭 칸
function reasonBox(ctx, list, saved = {}, ph = '우리 모둠 말로 더 쓰기') {
  let why = [ctx.local().why, saved.why].find((x) => list.includes(x)) ?? '';
  const chips = h('div.chips.reasons', null, list.map((text) => h('button.chip', { type: 'button', 'aria-pressed': String(text === why), onclick: (e) => {
    ctx.local().why = why = text;
    ctx.touch();
    chips.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
  } }, text)));
  const more = draft(ctx, h('input', { type: 'text', maxlength: '80', placeholder: ph, 'aria-label': '우리 모둠 말로 까닭 더 쓰기' }), 'more', saved.more);
  return { el: h('div.because', null, h('b', null, '왜냐하면'), chips, more), read: () => ({ why, more: letters(more.value) ? more.value.trim() : '' }) };
}

// 맞고 틀림이 있는 카드들. 맞힌 것은 방의 답에서 읽어서, 같은 섬의 다른 태블릿이 맞혀도 바로 보이고 새로고침해도 남는다.
// cards: [{ id, answer, box, chips: { 값: 단추 }, right?(), wrong(값) }]
function quiz(ctx, cards, done) {
  const ok = new Set();
  const update = (first) => {
    const had = ok.size;
    for (const c of cards) {
      if (ok.has(c.id) || ctx.mine()[c.id] !== c.answer) continue;
      ok.add(c.id);
      c.box.classList.add('yes');
      c.chips[c.answer].setAttribute('aria-pressed', 'true');
      c.right?.();
    }
    if (ok.size < cards.length || had === ok.size) return;
    if (first === true) ctx.markDone();
    else ctx.finish(done);
  };
  for (const c of cards) {
    for (const [v, b] of Object.entries(c.chips)) {
      b.addEventListener('click', async () => {
        if (ok.has(c.id) || !(await ctx.answer(c.id, v)) || ok.has(c.id)) return;
        if (v !== c.answer) c.wrong(v);
        else update();
      });
    }
  }
  update(true);
  return () => update();
}

// 지도는 서버 담당이 만든 파일을 쓴다. 없으면 자리만 비운다.
function mapBox(ctx, opt) {
  const el = h('div.map');
  let map = null;
  import('./trade-map.mjs').then((m) => {
    map = m.createTradeMap(el);
    map.show(ctx.game(), { island: ctx.me.island, ...opt });
  }).catch(() => el.remove());
  return { el, show: (o) => map?.show(ctx.game(), { island: ctx.me.island, ...opt, ...o }) };
}

// 별 붙이는 작업대. 1차시에 두 번 쓴다.
function bench(ctx, { locked = false } = {}) {
  const id = ctx.me.island;
  let draft = { ...ctx.game().islands[id].stars };
  let off = locked;
  let sending = 0;
  const p = ctx.game().islands[id].product;
  const rows = h('div.rows');
  const pouch = h('div.pouch');
  const deco = h('div.deco');
  const el = h('div.bench', null, h('div.make', null, h('div.pedestal', null, goodsArt(p), deco), h('b', null, `우리 지역 ${p.name}`)), h('div', null, pouch, rows));
  const set = async (t, n) => {
    if (off) return;
    const next = { ...draft, [t]: n };
    if (starsUsed(next) > RULES.starCoins) {
      pouch.classList.remove('shake');
      void pouch.offsetWidth;
      pouch.classList.add('shake');
      return toast('동전이 모자라요. 켜진 별을 한 번 더 누르면 떼어져요.', { kind: 'warn', icon: 'ui-coin' });
    }
    draft = next;
    draw();
    sending += 1;
    await ctx.send({ type: 'act', step: ctx.step().id, action: { type: 'stars', stars: { [t]: n } } }).catch(() => {}); // 까닭은 방의 'error'가 알려 준다
    sending -= 1;
    sync(); // 다른 태블릿이 함께 누른 것까지 합친 별을 보여 준다
  };
  function draw() {
    const left = RULES.starCoins - starsUsed(draft);
    pouch.replaceChildren(h('span', null, left ? `남은 동전 ${left}개` : '동전을 다 썼어요'), ...Array.from({ length: RULES.starCoins }, (_, i) => art('ui-coin', '', i < left ? 'coin' : 'coin used')));
    rows.replaceChildren(...TRAITS.map((t) => h('div.row', null, art(TRAIT_ART[t.id], ''), h('span', null, h('b', null, t.name), h('small', null, t.hint)),
      h('div.starset', null, [1, 2, 3].map((n) => h('button', { type: 'button', disabled: off, 'aria-label': `${t.name} 별 ${n}개`, 'aria-pressed': String(draft[t.id] >= n), onclick: () => set(t.id, draft[t.id] === n && n > 1 ? n - 1 : n) }, art('ui-star', '', draft[t.id] >= n ? 'star on' : 'star')))))));
    deco.replaceChildren(...TRAITS.filter((t) => draft[t.id] > 1).map((t) => art(TRAIT_ART[t.id], '', `sticker s-${t.id} n${draft[t.id]}`)));
  }
  draw();
  // 같은 섬의 다른 태블릿이 바꾼 것을 받는다. 내가 누른 것이 가는 중이면 덮어쓰지 않는다.
  const sync = () => {
    if (sending) return;
    draft = { ...ctx.game().islands[id].stars };
    draw();
  };
  return { el, read: () => draft, left: () => RULES.starCoins - starsUsed(draft), lock: (v) => { off = v; draw(); }, sync };
}

const BUILD = {
  stars(ctx) {
    const b = bench(ctx);
    const el = h('div.panel', null, b.el, h('footer', null, main('다 정했어요', async () => {
      if (b.left()) return toast(`동전이 ${b.left()}개 남았어요. 별을 더 붙여 보세요.`, { icon: 'ui-coin' });
      const low = TRAIT_IDS.filter((t) => b.read()[t] < 3).sort((x, y) => b.read()[x] - b.read()[y]);
      const gave = await talk({ who: { art: 'ui-star', name: '작업대' }, text: '동전이 더 있었다면 어디에 별을 붙이고 싶었나요?', choices: low.slice(0, 4).map((t) => ({ label: traitName[t], art: TRAIT_ART[t], value: t })), wide: true });
      if (!gave || !(await ctx.answer('gaveUp', gave))) return;
      ctx.finish(`‘${traitName[gave]}’ 별은 아쉽지만 포기했어요. 모두 가질 수는 없으니까요.`);
    })));
    return { el, update: b.sync };
  },

  revise(ctx) {
    const id = ctx.me.island;
    const g = ctx.game();
    const met = g.islands[id].residents.slice(0, 4);
    const count = Object.fromEntries(TRAIT_IDS.map((t) => [t, met.filter((r) => r.met && r.fav === t).length]));
    const b = bench(ctx, { locked: true });
    if (b.left()) b.lock(false); // 첫 시간에 다 못 붙인 모둠은 먼저 마저 붙인다
    let choice = ctx.mine().change ?? null;
    const saved = ctx.mine();
    const why = reasonBox(ctx, REASONS.stars2, saved);
    const keep = h('button.pick', { type: 'button', onclick: () => choose('keep') }, '그대로 둘래요');
    const change = h('button.pick', { type: 'button', onclick: () => choose('change') }, '바꿀래요');
    const after = h('div.after', { hidden: true }, why.el, main('이렇게 정했어요', async () => {
      const r = why.read();
      if (b.left()) return toast(`동전이 ${b.left()}개 남았어요. 별을 더 붙여 보세요.`, { icon: 'ui-coin' });
      if (!r.why && !r.more) return toast('까닭을 하나 골라 주세요.', { kind: 'warn' });
      if (!(await ctx.answer({ change: choice, why: r.why, more: r.more }))) return;
      ctx.forget();
      ctx.finish('우리 지역 특산물이 정해졌어요!');
    }));
    const choose = (v) => {
      if (b.left()) return void toast(`동전이 ${b.left()}개 남았어요. 먼저 별을 마저 붙여 주세요.`, { icon: 'ui-coin' });
      choice = v;
      keep.classList.toggle('on', v === 'keep');
      change.classList.toggle('on', v === 'change');
      b.lock(v !== 'change');
      after.hidden = false;
    };
    const el = h('div.panel.revise', null,
      h('div.tally', null, h('h3', null, '우리가 만난 주민'), h('div.metfaces', null, met.map((r) => h('div', null, face(r.type, r.met, r.name), r.met ? art(TRAIT_ART[r.fav], traitName[r.fav], 'mini') : h('small', null, '?')))),
        h('div.bars', null, TRAITS.map((t) => h('div', null, h('span', null, t.name), h('i', null, h('u', { style: { width: `${count[t.id] * 25}%` } })), h('b', null, `${count[t.id]}명`))))),
      h('div', null, b.el, h('div.two', null, keep, change)), after);
    if (choice) choose(choice);
    return { el, update: b.sync };
  },

  words(ctx) {
    const step = ctx.step();
    const id = ctx.me.island;
    const parts = [];
    const p = ctx.game().islands[id].product;
    const cards = h('div.wordcards', null, step.words.map((w) => {
      const card = h('button.wordcard', { type: 'button', 'aria-expanded': 'false', onclick: () => { card.classList.add('open'); card.setAttribute('aria-expanded', 'true'); } },
        h('span.front', null, h('small', null, '게임에서'), wordHere(w, ctx.game()), h('em', null, '눌러서 이름 보기')),
        h('span.back', null, h('b', null, w), h('span', null, WORDS[w].easy), h('small', null, WORDS[w].careful)));
      return card;
    }));
    const filled = step.id === 'words1' ? (ctx.game().islands[id].filled ?? []) : [];
    let update;
    const ask = step.id === 'words1' ? { label: p.as === 'person' ? `우리 ${p.name}에게 별명을 지어 주세요` : `우리 ${p.name}에 이름을 지어 주세요`, ph: `예) ${p.as === 'person' ? '웃음꽃' : '햇살 가득'} ${p.name}`, pic: goodsArt(p, '') } : step.naming ? { label: '서로 기대는 이런 사이를 뭐라고 부를까요?', ph: '예) 손잡은 사이', pic: art('ui-map') } : null;
    if (ask) {
      const input = draft(ctx, h('input', { type: 'text', maxlength: '16', placeholder: ask.ph, 'aria-label': ask.label }), 'name', ctx.mine().name);
      let open = null;
      // 이름을 먼저 지어 보고 나서 낱말을 본다. 같은 섬의 다른 태블릿이 지어도 열린다.
      update = () => {
        const named = !!ctx.mine().name;
        if (named === open) return;
        open = named;
        cards.inert = !named;
        cards.classList.toggle('locked', !named);
        if (named && !input.value) input.value = ctx.mine().name;
      };
      update();
      parts.push(h('div.naming', null, ask.pic, h('label', null, ask.label, input), main('이름 정하기', async () => {
        const name = input.value.trim();
        if (!letters(name)) return toast(name ? '낱말로 써 주세요.' : '이름을 한 번 지어 보세요.', { kind: 'warn' });
        if (!(await ctx.answer('name', name))) return;
        ctx.forget();
        update();
        toast(`‘${name}’, 이름을 정했어요!`, { icon: 'ui-ribbon' });
        ctx.markDone();
      })));
    } else ctx.markDone();
    if (filled.length) parts.unshift(h('p.filled', null, art('ui-star', '', 'mini'), `남아 있던 동전은 저절로 ${filled.map((t) => `‘${traitName[t]}’`).join(', ')} 별이 되었어요. 마음에 드나요?`));
    return { el: h('div.panel', null, ...parts, cards), update };
  },

  guess(ctx) {
    const saved = ctx.mine().n;
    const row = h('div.guessrow', null, GUESSES[ctx.step().id].map((n) => h('button.pick', { type: 'button', class: saved === n ? 'on' : '', onclick: async (e) => {
      row.querySelectorAll('.pick').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
      if (await ctx.answer('n', n)) ctx.finish('좋아요! 정말 그럴지 직접 해 봐요.');
    } }, h('span.pile', null, n ? Array.from({ length: n }, () => art('ui-heart', '')) : h('i.empty')), h('b', null, `${n}명`))));
    return { el: h('div.panel.center', null, art(ctx.step().about === 1 ? 'scene-play' : 'scene-quake', '', 'banner'), row) };
  },

  why(ctx) {
    const n = ctx.mine('guess1').n;
    const pick = (pic, label) => h('button.pick', { type: 'button' }, pic, h('b', null, label));
    const chips = {
      few: pick(art('ui-star'), '별을 적게 붙여서'),
      one: pick(art('ui-crate'), '우리 지역이 만드는 것은 하나뿐이라서'),
      met: pick(art('ui-bubble'), '주민을 덜 만나서'),
    };
    const row = h('div.wide-choices', null, Object.values(chips));
    const update = quiz(ctx, [{
      id: 'pick', answer: 'one', box: row, chips, right: () => chips.one.classList.add('on'),
      wrong: (v) => {
        chips[v].classList.add('no');
        toast('상자의 빈칸을 떠올려 보세요. 무엇이 없었나요?', { icon: 'ui-crate' });
      },
    }], '맞아요! 나머지는 이웃 지역에 있어요.');
    return { el: h('div.panel.center', null, h('p.big', null, '행복해진 주민 ', h('b', null, '0명'), n != null ? h('small', null, n === 0 ? '우리가 맞힌 그대로예요!' : `우리는 ${n}명이라고 생각했어요.`) : null), row), update };
  },

  result(ctx) {
    const g = ctx.game();
    const id = ctx.me.island;
    const last = g.history.at(-1);
    const map = mapBox(ctx, { mode: 'flow' });
    const num = h('b', null, '0');
    const today = IDS.reduce((n, k) => n + last.islands[k].happy, 0);
    const extra = ctx.step().id === 'result6' && g.quake ? letterBack(ctx) : null;
    setTimeout(() => countUp(num, today, 800), 200);
    if (!extra) ctx.markDone();
    return { el: h('div.panel.result', null, map.el, h('div.side', null, h('p.big', null, '오늘 네 지역에서 ', num, '명'), h('p', null, `오늘 우리 지역에서는 ${last.islands[id].happy}명이 행복해졌어요.`), h('p', null, `첫째 날부터 지금까지 네 지역에서 모두 ${last.total}명이에요.`), ctx.step().id === 'result2' ? h('p', null, `우리 지역이 받은 고마움 동전은 ${thanksOf(g, id)}개예요.`) : null, extra?.el ?? null)), update: extra?.update };
  },

  sort(ctx) {
    const list = sortCards(ctx.game());
    const from = IDS.indexOf(ctx.me.island); // 섬마다 다른 카드부터 나온다
    const cards = [...list.slice(from), ...list.slice(0, from)].map((c) => {
      const say = h('small');
      const chip = (label) => h('button.chip', { type: 'button', 'aria-pressed': 'false' }, label);
      const chips = { make: chip('만든 일'), use: chip('쓴 일') };
      return {
        ...c, chips, box: h('div.sortcard', null, art(`${c.as === 'person' ? 'person' : 'goods'}-${c.icon}`), h('p', null, c.text), h('div', null, Object.values(chips)), say),
        right: () => { say.textContent = c.answer === 'use' ? '맞아요, 쓰고 도움받은 일이에요.' : c.as === 'person' ? '사람이 해 준 일도 만든 일이에요!' : '맞아요, 만든 일이에요.'; },
        wrong: (v) => { say.textContent = c.as === 'person' && v === 'use' ? '남을 위해 일했어요. 다시 생각해 볼까요?' : '누가 무엇을 했는지 다시 읽어 보세요.'; },
      };
    });
    return { el: h('div.panel.sort', null, cards.map((c) => c.box)), update: quiz(ctx, cards, '네 장을 모두 나누었어요!') };
  },

  quake(ctx) {
    ctx.markDone();
    const mineToo = ctx.game().quake.island === ctx.me.island;
    return { el: h('div.panel.center', null, art('scene-quake', '주민들이 천막 옆 모닥불에 둘러앉아 있어요', 'banner tall'),
      h('div.safety', null, h('p', null, h('b', null, '흔들릴 때'), '책상 아래에서 머리를 지켜요.'), h('p', null, h('b', null, '멈추면'), '계단으로 천천히 나가요.'), h('p', null, h('b', null, '밖에서'), '건물에서 떨어진 넓은 곳으로 가요.')),
      mineToo ? h('p.role', null, '우리 모둠은 이제 구조 본부예요. 가장 중요한 일을 맡았어요!') : null) };
  },

  domino(ctx) {
    const cards = dominoCards(ctx.game(), ctx.me.island);
    const order = cards.map((c) => c.id);
    let at = 0;
    const map = mapBox(ctx, ctx.mine().order ? { mode: 'domino' } : { mode: 'flow', still: true });
    const button = Object.fromEntries(cards.map((c) => [c.id, h('button.pick', { type: 'button', onclick: () => press(c.id) }, c.text)]));
    const again = main('다시 보내기', () => send(), { hidden: true });
    const number = (id) => {
      at += 1;
      button[id].dataset.n = String(at);
      button[id].classList.add('on');
    };
    // 방이 받은 다음에야 '다 했어요'가 된다. 끊겨서 못 보냈으면 맞춘 차례를 그대로 두고 다시 보낸다.
    async function send() {
      again.hidden = true;
      if (await ctx.answer('order', order)) ctx.finish('한 지역이 멈추자 이웃 지역 주민도 기다리게 됐어요.');
      else again.hidden = false;
    }
    function press(id) {
      const b = button[id];
      if (b.dataset.n) return;
      if (id !== order[at]) {
        b.classList.remove('no');
        void b.offsetWidth;
        b.classList.add('no');
        return toast(at === 0 ? '가장 먼저 일어난 일은 무엇일까요?' : '그다음에는 어떤 일이 생겼을까요?');
      }
      number(id);
      if (at < order.length) return;
      map.show({ mode: 'domino', still: false });
      send();
    }
    // 새로고침했거나 같은 섬의 다른 태블릿이 먼저 맞혔으면 그 차례를 보여 준다.
    const update = () => {
      if (!ctx.mine().order || at === order.length) return;
      order.slice(at).forEach(number);
      map.show({ mode: 'domino', still: false });
      ctx.markDone();
    };
    update();
    return { el: h('div.panel.dominos', null, map.el, h('div', null, h('ol.domino', null, [2, 0, 3, 1].map((i) => h('li', null, button[order[i]]))), again)), update };
  },

  council(ctx) {
    return ctx.game().quake.island === ctx.me.island ? councilHQ(ctx) : councilHelper(ctx);
  },

  // 일곱 날의 기록. 그래프가 보이면 한 번: 막대가 차오르고 숫자가 0부터 같이 오른다. 막대가 끝나면 얼굴이 나오고, 마지막 값에 닿으면 하트가 퍼진다.
  final(ctx) {
    ctx.markDone();
    const g = ctx.game();
    const max = goal();
    const sum = totalHappy(g);
    const num = h('b', null, calm() ? String(sum) : '0');
    const FACES = ['granny', 'boy', 'auntie', 'grandpa', 'girl', 'uncle', 'sis', 'bro'];
    const START = 300, GAP = 70, RISE = 700; // 움직임 값: 막대마다 70ms씩 늦게 0.7초 동안
    const cols = g.history.map((r, i) => {
      const n = h('b', null, calm() ? String(r.total) : '0');
      const cap = h('span.cap', { 'aria-hidden': 'true' }, r.quake ? art('ui-quake') : face(FACES[i % FACES.length], r.total > 0));
      const el = h('div', { class: `${r.quake ? 'quake' : ''}${r.total ? '' : ' zero'}`, style: { '--k': String(Math.min(1, r.total / max)), '--d': `${START + i * GAP}ms` } },
        n, cap, h('i'), h('span', null, DAY[r.turn]), h('small', null, i === 0 ? '혼자' : r.quake ? '지진' : i === 1 ? '교류' : i === 2 ? '짓기' : ''));
      return { el, n, cap, total: r.total };
    });
    const chart = h('div.chart', { role: 'img', 'aria-label': g.history.map((r) => `${DAY[r.turn]} ${r.total}명`).join(', '), class: calm() ? '' : 'wait' }, cols.map((c) => c.el));
    let ran = calm();
    const run = () => {
      if (ran || !chart.isConnected) return;
      ran = true;
      const end = START + Math.max(0, cols.length - 1) * GAP + RISE; // 마지막 막대가 다 찬 때
      chart.classList.replace('wait', 'go');
      cols.forEach((c, i) => setTimeout(() => countUp(c.n, c.total, RISE), START + i * GAP));
      setTimeout(() => countUp(num, sum, end - START), START); // 위의 큰 숫자도 마지막 막대와 같이 멈춘다
      setTimeout(() => {
        const last = cols.at(-1);
        if (!last?.total || !chart.isConnected) return;
        num.classList.add('pulse');
        const hearts = Array.from({ length: 10 }, (_, k) => {
          const a = Math.PI * (1.08 + (k / 9) * .84), far = 3.4 + (k % 3) * 1.1; // 위쪽 반원으로 퍼진다
          const heart = art('ui-heart', '', 'spark');
          heart.style.setProperty('--x', `${(Math.cos(a) * far).toFixed(2)}rem`);
          heart.style.setProperty('--y', `${(Math.sin(a) * far).toFixed(2)}rem`);
          return heart;
        });
        last.cap.append(...hearts);
        setTimeout(() => hearts.forEach((x) => x.remove()), 900);
      }, end);
    };
    // 그래프가 화면에 보일 때 시작한다. 가려진 창처럼 보이는 때를 알 수 없으면 조금 뒤에 그냥 시작한다.
    if (!ran) {
      if ('IntersectionObserver' in window) {
        const seen = new IntersectionObserver((list) => { if (list.some((e) => e.intersectionRatio >= .6)) { seen.disconnect(); run(); } }, { threshold: .6 });
        seen.observe(chart);
      }
      setTimeout(run, 1500);
    }
    return { el: h('div.panel.final', null, h('p.big', null, '행복해진 주민 ', num, `명 / ${max}명`), chart,
      h('p', null, '조금만 늘어난 날에는 무슨 일이 있었나요?')) };
  },

  whatif(ctx) {
    const g = ctx.game();
    const max = goal();
    const end = (k) => whatIf(g, k).at(-1)?.total ?? 0;
    const rows = [['alone', '교류가 없었다면', 'ui-boat'], ['nohelp', '아무도 돕지 않았다면', 'ui-aid'], ['record', '우리 네 지역의 기록', 'ui-heart']];
    const local = ctx.local();
    const saved = ctx.mine();
    let shown = 0;
    let change = local.change ?? saved.change ?? '';
    const why = draft(ctx, h('input', { type: 'text', maxlength: '80', placeholder: '왜냐하면…', 'aria-label': '바꾸고 싶은 까닭' }), 'why', saved.why);
    const pick = h('div.after', { hidden: true }, h('b', null, '하나만 바꿀 수 있다면?'), h('div.chips', null, [['stars', '별 붙이기'], ['build', '짓는 차례'], ['help', '돕는 방법'], ['none', '그대로']].map(([v, label]) => h('button.chip', { type: 'button', 'aria-pressed': String(change === v), onclick: (e) => {
      pick.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      local.change = change = v;
      ctx.touch();
    } }, label))),
      why, main('적었어요', async () => {
        if (!change) return toast('하나를 골라 주세요.', { kind: 'warn' });
        if (!(await ctx.answer({ change, why: why.value.trim() }))) return;
        ctx.forget();
        ctx.finish('좋은 생각이에요!');
      }));
    const reveal = rows.map(([k, label, icon], i) => {
      const n = h('b', null, '?');
      const bar = h('u');
      const ours = h('small');
      const row = h('button.whatrow', { type: 'button', class: k, onclick: () => (i > shown ? toast('위에서부터 차례로 열어 보세요.') : ask()) }, art(icon), h('span', null, label, ours), h('i', null, bar), h('strong', null, n, '명'), h('em', null, '몇 명일까요? 눌러서 보기'));
      // 앞의 두 막대는 열기 전에 먼저 어림해 본다. 우리 기록은 이미 아는 수라서 바로 연다.
      const ask = async () => {
        if (row.classList.contains('open')) return;
        if (k !== 'record' && local[`g${k}`] == null) {
          const guess = await talk({ who: { art: icon, name: label }, text: `모두 ${max}명 가운데 몇 명쯤 행복해졌을까요?`, choices: [0, 1, 2, 3, 4].map((q) => ({ label: `${(max / 4) * q}명쯤`, value: (max / 4) * q })) });
          if (guess == null || !row.isConnected) return;
          local[`g${k}`] = guess;
        }
        open();
      };
      const open = () => {
        if (row.classList.contains('open')) return;
        if (local[`g${k}`] != null) ours.textContent = `우리 생각은 ${local[`g${k}`]}명쯤`;
        shown = i + 1;
        local.shown = shown;
        ctx.touch();
        row.classList.add('open');
        bar.style.width = `${(end(k) / max) * 100}%`;
        countUp(n, end(k), 1000);
        if (shown === rows.length) pick.hidden = false;
      };
      return { row, open };
    });
    // 새로고침해도 열어 본 막대와 적은 글은 그대로 둔다.
    reveal.slice(0, saved.change ? rows.length : (local.shown ?? 0)).forEach((r) => r.open());
    return { el: h('div.panel.whatif', null, reveal.map((r) => r.row), pick) };
  },

  real(ctx) {
    const cards = REAL.map((r) => {
      const chips = Object.fromEntries(Object.entries(LIKE).map(([v, label]) => [v, h('button.chip', { type: 'button', 'aria-pressed': 'false' }, label)]));
      const pic = art(r.before); // 맞히기 전 그림은 이야기마다 다르고, 답(물건·사람·돈)을 알려 주지 않는다
      return {
        id: r.id, answer: r.like, chips, wrong: () => toast('무엇이 오갔는지 다시 읽어 보세요.'),
        right: () => { pic.src = `./art/${{ goods: 'ui-crate', people: 'person-doctor', money: 'ui-coin' }[r.art]}.webp`; },
        box: h('article', null, pic, h('header', null, h('b', null, r.place), h('small', null, r.year)), h('p', null, r.text), h('div.chips', null, Object.values(chips)), h('small.src', null, `출처: ${r.source}`)),
      };
    });
    // 네 장을 다 이으면 게임 속 네 지역이 본뜬 진짜 곳을 밝힌다. 그때 고르지 않은 단추는 접어 자리를 낸다.
    const models = h('section.models', { hidden: true }, h('b', null, MODELS_TITLE), h('div', null, MODELS.map((m) => h('div', { style: { '--isle': ISLANDS[m.id].color } }, h('strong', null, land(m.id)), h('small', null, m.place), h('p', null, m.text)))));
    const el = h('div.panel.real', null, cards.map((c) => c.box), models);
    const check = quiz(ctx, cards, '게임에서 한 일이 진짜로도 있었어요!');
    const update = () => {
      check();
      const all = REAL.every((r) => ctx.mine()[r.id] === r.like);
      if (models.hidden !== all) return;
      models.hidden = !all;
      el.classList.toggle('told', all);
    };
    update();
    return { el, update };
  },

  report(ctx) {
    const g = ctx.game();
    const id = ctx.me.island;
    const own = g.islands[id].product.name;
    const nick = ctx.mine('words1').name;
    const thing = !nick ? own : nick.includes(own) ? nick : `‘${nick}’ ${own}`;
    const got = tradedWith(g, id);
    const names = got.map((k) => g.islands[k].product.name).join(', ');
    const trade = got.length ? `${josa(land(id), '은')} ${josa(thing, '을')} 보내고, 이웃 지역의 ${g.islands[id].happy ? `${names} 덕분에 주민 ${g.islands[id].happy}명이 행복해졌어요` : `${josa(names, '을')} 만났어요`}.` : `${josa(land(id), '은')} 아직 이웃 지역과 주고받지 못했어요. 무엇이 필요했나요?`;
    const story = helpStory(g, id, ctx.all());
    const last = story.at(-1);
    const quake = g.quake?.island === id
      ? [g.quake.fixed ? '우리 지역은 이웃의 도움으로 다시 일어섰어요. 이웃 지역은 왜 우리를 도왔을까요?' : '우리 지역은 이웃 지역에 도움을 부탁했어요. 왜 우리 힘만으로는 어려웠을까요?']
      : !last ? ['우리 모둠은 아직 정하지 못했어요. 지금이라면 어떻게 하고 싶나요?']
      : story.length > 1 ? [`첫 회의에서는 ${story[0].did}.${story[0].why ? ` (${story[0].why})` : ''}`, `다시 모였을 때는 ${last.did}. 왜냐하면`]
      : [`우리는 ${last.did}. 왜냐하면`];
    const saved = ctx.mine();
    let known = saved; // 이 태블릿이 알고 있는 우리 모둠 보고서
    const field = (key, ph) => {
      const t = draft(ctx, h('textarea', { rows: '2', maxlength: '150', placeholder: ph, 'aria-label': ph }), key, saved[key]);
      t.dataset.key = key;
      return t;
    };
    const el = h('div.panel.report', { style: { '--isle': ISLANDS[id].color } },
      h('section', null, h('b', null, '주고받은 것'), h('p', null, trade), h('div.mini-row', null, [id, ...got].sort().map((k) => goodsArt(g.islands[k].product, '')))),
      h('section', null, h('b', null, '지진이 났을 때'), quake.map((line) => h('p', null, line)), last?.why ? h('small.hint', null, `그때 고른 까닭: ${last.why}`) : null, field('q1', last?.why ? '회의 때 고른 까닭에 지금 생각을 보태 써 주세요' : '까닭을 써 주세요')),
      h('section.wide', null, h('b', null, '우리가 사는 지역이라면'), h('p', null, '우리가 사는 지역은 어느 지역과 주고받으면 좋을까요? 물건 하나, 사람이 해 주는 일 하나를 넣고 까닭도 써 주세요.'), field('q2', '예) 우리가 사는 지역은 ___을 보내고, ___ 지역에서는 ___하는 사람이 와 주면 좋겠어요. 왜냐하면…')),
      h('footer', null, main(saved.q1 ? '고쳐서 다시 내기' : '보고서 완성하기', async (e) => {
        const button = e.currentTarget;
        const all = [...el.querySelectorAll('textarea')];
        if (all.some((t) => letters(t.value) < 5)) return toast('빈칸에 한 문장씩 써 주세요.', { kind: 'warn' });
        const sent = Object.fromEntries(all.map((t) => [t.dataset.key, t.value.trim()]));
        const now = ctx.mine();
        if (now.q1 && (now.q1 !== known.q1 || now.q2 !== known.q2) && !(await talk({ who: { art: 'ui-map', name: '우리 모둠 보고서' }, text: '같은 모둠 친구가 먼저 냈어요. 내 글로 바꿀까요?', choices: [{ label: '친구 글 그대로', value: false, tone: 'main' }, { label: '내 글로 바꾸기', value: true }] }))) return;
        if (!(await ctx.answer(sent))) return;
        known = ctx.mine();
        if (all.every((t) => t.value.trim() === sent[t.dataset.key])) ctx.forget(); // 답을 기다리는 사이 더 쓴 글은 남긴다
        button.textContent = '고쳐서 다시 내기';
        el.classList.add('stamped');
        ctx.finish('보고서를 완성했어요!');
      })));
    return { el };
  },

  end(ctx) {
    ctx.markDone();
    const n = totalHappy(ctx.game());
    return { el: h('div.panel.center.end', null, art('scene-festival', '네 지역 주민이 모여 잔치를 열었어요', 'banner tall'), h('p.big', null, '네 지역이 함께 ', h('b', null, `${n}명`), '을 행복하게 했어요!'), h('p', null, '도시락 하나에도 여러 지역 사람들의 일이 들어 있어요. 오늘 저녁 밥상에서 찾아보세요.')) };
  },
};

// 구조 본부가 보내는 고마운 편지
function letterBack(ctx) {
  const g = ctx.game();
  const q = g.quake.island;
  if (!g.quake.fixed) {
    ctx.markDone();
    return { el: h('p.note', null, `모금함 ${g.quake.jar}/${RULES.helpMoney}칸, 고칠 사람 ${g.quake.people.length ? '있음' : '없음'}. 두 가지가 다 차야 ${josa(land(q), '이')} 다시 움직여요.`) };
  }
  if (q === ctx.me.island) {
    const area = draft(ctx, h('textarea', { rows: '3', maxlength: '120', placeholder: `예) 도와줘서 고마워요. 이제 ${ridesOf(q)}도 다시 다녀요!` }), 'letter', ctx.mine().letter);
    return { el: h('div.note', null, h('b', null, '이웃 지역에 고마운 편지를 써요'), area, main('편지 보내기', async () => {
      if (!letters(area.value)) return toast('한 문장만 써도 좋아요.', { kind: 'warn' });
      if (!(await ctx.answer('letter', area.value.trim()))) return;
      ctx.forget();
      ctx.finish(`편지가 ${josa(ridesOf(q), '을')} 타고 갔어요!`);
    })) };
  }
  const p = h('p.hand');
  const update = () => { p.textContent = ctx.answers()[q]?.letter || `도와줘서 고마워요! ${josa(g.islands[q].product.name, '이')} 다시 ${josa(WAYS[wayOf(q, ctx.me.island)].ride, '을')} 탔어요. 다음에는 우리가 도울게요.`; };
  update();
  ctx.markDone();
  return { el: h('div.note', { style: { '--isle': ISLANDS[q].color } }, h('b', null, `${land(q)}에서 온 편지`), p), update };
}

// 구조 본부가 가장 나중에 보낸 부탁. 글 없이 고르기만 했으면 고른 것으로 문장을 만든다.
const NEED = { people: '고칠 사람', money: '천막과 밥을 살 동전', cheer: '응원하는 말' };
export function pleaOf(ctx, q) {
  const sent = ['council2', 'day6', 'council', 'day5'].map((step) => ctx.answers(step)[q] ?? {});
  const need = [sent.find((a) => a.need?.length)?.need ?? []].flat().filter((k) => NEED[k]);
  const letter = sent.find((a) => a.letter)?.letter ?? '';
  return { need, letter, text: letter || (need.length ? `${josa(need.map((k) => NEED[k]).join(', '), '이')} 필요해요. 도와주세요!` : '선착장과 길을 고칠 손과, 천막을 살 동전이 필요해요. 도와주세요!') };
}

export const PLEA_HINT = '예) 우리 지역이 다시 움직이면 이웃 지역에는 ___가 다시 가요.';

// 지금 고른 대로라면 내일 멈춘 지역이 다시 움직일까. 모자란 것을 말로 알려 준다.
function outlook(ctx) {
  const g = ctx.game();
  const q = g.quake;
  const plan = helpPlan(g);
  const someone = q.people.length > 0 || others(q.island).some((k) => q.picks[k] === 'people');
  const lack = [plan.full ? '' : `모금함 ${RULES.helpMoney - plan.jar}칸`, someone ? '' : '고칠 사람'].filter(Boolean);
  return {
    plan, someone, ok: !lack.length, all: others(q.island).every((k) => q.picks[k]),
    text: lack.length ? `이대로면 아직 못 움직여요. 모자란 것: ${lack.join(', ')}` : `이대로면 ${josa(land(q.island), '이')} 다시 움직여요!`,
  };
}

function councilHQ(ctx) {
  if (ctx.game().quake.fixed) return doneCouncil(ctx);
  const id = ctx.me.island;
  const area = draft(ctx, h('textarea', { rows: '3', maxlength: '120', placeholder: PLEA_HINT, 'aria-label': '이웃 지역에 부탁하는 말' }), 'letter', pleaOf(ctx, id).letter);
  const live = h('div.others');
  const sum = h('p.sum');
  const button = main(ctx.mine().letter ? '고쳐서 다시 보내기' : '이웃 지역에 보내기', async () => {
    if (!letters(area.value)) return toast('한 문장만 써도 좋아요.', { kind: 'warn' });
    if (!(await ctx.answer('letter', area.value.trim()))) return;
    ctx.forget();
    button.textContent = '고쳐서 다시 보내기';
    ctx.finish('부탁 글이 이웃 지역에 닿았어요.');
  });
  let needs = needBox(ctx);
  const el = h('div.panel.council', null, needs, h('div.note', null, h('b', null, '우리 지역이 부탁하는 말'), area, button), h('h3', null, '이웃 지역의 생각'), live, sum);
  const update = () => {
    const next = needBox(ctx);
    needs.replaceWith(next);
    needs = next;
    live.replaceChildren(...others(id).map((k) => opinion(ctx, k)));
    const look = outlook(ctx);
    sum.hidden = !look.all;
    sum.classList.toggle('good', look.ok);
    sum.textContent = look.ok ? look.text : `${look.text}. 부탁 글을 고쳐 다시 보내 볼까요?`;
  };
  update();
  return { update, el };
}

const CHOICES = [['money', '돈 모으기', 'ui-coin'], ['people', '사람 보내기', 'ui-hammer'], ['watch', '지켜보기', 'ui-map']];
export function needBox(ctx) {
  const q = ctx.game().quake;
  const { plan, someone } = outlook(ctx);
  const lack = q.rounds.length ? ' lack' : ''; // 두 번째 회의부터는 모자란 칸이 깜빡인다
  const coin = (i) => (i < q.jar ? 'coin' : i < plan.jar ? 'coin plan' : `coin used${lack}`);
  return h('div.needs', null, h('span', null, `${josa(land(q.island), '이')} 다시 움직이려면`), h('div', null, h('b', null, '모금함'), Array.from({ length: RULES.helpMoney }, (_, i) => art('ui-coin', '', coin(i)))), h('div', null, h('b', null, '고칠 사람'), art('person-builder', '', q.people.length ? 'who' : someone ? 'who plan' : `who used${lack}`)));
}
function opinion(ctx, k) {
  const a = ctx.answers()[k] ?? {};
  const pick = ctx.game().quake.picks[k];
  const c = CHOICES.find(([v]) => v === pick);
  return h('div.opinion', { style: { '--isle': ISLANDS[k].color }, class: c ? 'in' : '' }, h('b', null, land(k)), c ? [art(c[2], c[1]), h('span', null, h('strong', null, c[1]), [a.why, a.more].filter(Boolean).join(' '))] : h('span', null, '생각하고 있어요…'));
}
function doneCouncil(ctx) {
  ctx.markDone();
  return { el: h('div.panel.center', null, art('scene-help', '이웃 지역의 배가 도착했어요', 'banner tall'), h('p.big', null, '네 지역이 다시 움직여요!')) };
}

function councilHelper(ctx) {
  const id = ctx.me.island;
  if (ctx.game().quake.fixed) return doneCouncil(ctx);
  const q = ctx.game().quake.island;
  const el = h('div.panel.council');
  const picked = () => ctx.game().quake.picks[id];
  // 새로고침하거나 같은 모둠의 다른 태블릿으로 들어와도 하던 데서 잇는다.
  const saved = () => (picked() && ctx.mine().final ? 'wait' : picked() && ctx.mine().first ? 'hear' : 'pick');
  let stage = saved();
  let choice = null;
  let again = false; // 다른 섬의 까닭을 듣고 다시 고르는 중
  let sending = false;
  const words = h('p.hand');
  const plea = h('div.note.plea', { style: { '--isle': ISLANDS[q].color } }, face(ctx.game().islands[q].residents[0].type, false), h('div', null, h('b', null, `${land(q)}의 부탁`), words));
  let needs = needBox(ctx);
  // 부탁 글과 모금함은 고르는 중에도 새로 온 것을 보여 준다.
  const fresh = () => {
    words.textContent = pleaOf(ctx, q).text;
    const next = needBox(ctx);
    needs.replaceWith(next);
    needs = next;
  };
  const cost = (v) => {
    const g = ctx.game();
    const left = RULES.helpMoney - g.quake.jar;
    if (v === 'people') return g.quake.people.length ? '고칠 사람은 벌써 있어요' : '우리 지역만 보내면 내일은 지을 수 없어요';
    if (v === 'watch') return '아무것도 내지 않아요';
    if (left <= 0) return '모금함은 다 찼어요';
    return g.islands[id].coins ? `남은 ${left}칸을 나눠서 채워요 (우리 동전 ${g.islands[id].coins}개)` : '우리 지역에 동전이 없어요';
  };
  const submit = async (r) => {
    sending = true;
    try {
      // 고른 것과 까닭을 함께 보낸다. 둘 다 적히거나 둘 다 안 적혀서, 도움만 가고 까닭이 사라지지 않는다.
      await ctx.send({ type: 'act', step: ctx.step().id, action: { type: 'help', choice }, values: { [again ? 'final' : 'first']: choice, why: r.why, more: r.more } });
      ctx.forget();
      stage = again ? 'wait' : 'hear';
      again = false;
      draw();
    } catch (e) {
      if (e.code === 'late') toast('벌써 다음으로 넘어갔어요. 우리 생각은 아직 보내지 못했어요.', { icon: 'ui-map' }); // 다른 까닭은 방의 'error'가 알려 준다
    } finally {
      sending = false;
    }
  };
  function draw() {
    const g = ctx.game();
    fresh();
    plea.classList.toggle('small', stage === 'hear' || stage === 'wait'); // 다른 섬의 까닭을 읽을 때는 부탁 글이 자리를 덜 쓴다
    const head = [plea, needs];
    if (stage === 'pick') {
      return fill(el, ...head, h('div.three', null, CHOICES.map(([v, label, icon]) => h('button.pick', { type: 'button', disabled: v === 'money' && (!g.islands[id].coins || g.quake.jar >= RULES.helpMoney), onclick: () => { choice = v; stage = 'why'; draw(); } }, art(icon), h('span', null, h('b', null, label), h('small', null, cost(v)))))));
    }
    if (stage === 'why') {
      const c = CHOICES.find(([v]) => v === choice);
      const box = reasonBox(ctx, REASONS[choice](g), {}, choice === 'watch' ? undefined : '우리 지역에 무엇이 다시 오는지 써 보세요');
      return fill(el, ...head, h('div.chosen', null, art(c[2]), h('b', null, c[1]), h('button.link', { type: 'button', onclick: () => { stage = 'pick'; draw(); } }, '다시 고르기')), box.el, main('우리 생각 내기', () => {
        const r = box.read();
        if (!r.why && !r.more) return toast('까닭을 하나 골라 주세요.', { kind: 'warn' });
        if (!sending) submit(r);
      }));
    }
    const list = h('div.others', null, others(q).map((k) => opinion(ctx, k)));
    const all = others(q).every((k) => g.quake.picks[k]);
    const look = outlook(ctx);
    const sum = all ? h('p.sum', { class: look.ok ? 'good' : '' }, look.text) : null;
    if (stage === 'hear') {
      return fill(el, ...head, h('h3', null, all ? '다른 지역의 까닭을 들어 보세요. 생각이 달라졌나요?' : '다른 지역의 생각을 기다리고 있어요.'), list, sum, all ? h('div.two', null, h('button.pick', { type: 'button', onclick: async () => { if (!(await ctx.answer('final', picked()))) return; stage = 'wait'; draw(); ctx.finish('처음 생각을 지켰어요.'); } }, '그대로 할래요'), h('button.pick', { type: 'button', onclick: () => { again = true; stage = 'pick'; draw(); } }, '바꿀래요')) : null);
    }
    ctx.markDone();
    return fill(el, ...head, h('h3', null, '우리 네 지역이 정한 것'), list, sum);
  }
  draw();
  const update = () => {
    if (sending) return;
    const now = saved();
    if (now === 'wait' || (now === 'hear' && !again)) {
      if (stage === 'why') toast('같은 모둠 친구가 먼저 냈어요.', { icon: 'ui-aid' });
      stage = now;
      return draw();
    }
    fresh();
  };
  return { el, update };
}

export function buildStep(base) {
  const at = base.step().id;
  const box = base.local(); // 이 걸음에서 쓰던 글
  const here = () => base.step().id === at;
  // 답을 기다리는 사이 다음 걸음으로 넘어가면, 늦은 답이나 '다 했어요'가 새 걸음에 적히지 않게 막는다.
  const ctx = {
    ...base, local: () => box, answer: (key, value) => base.answer(key, value, at), finish: (text) => here() && base.finish(text), markDone: () => here() && base.markDone(),
    forget() {
      for (const k of Object.keys(box)) delete box[k];
      base.touch();
    },
  };
  return BUILD[ctx.step().kind]?.(ctx) ?? { el: h('div.panel.center', null, h('p.big', null, ctx.step().title)) };
}
