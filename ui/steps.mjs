// 섬을 걷지 않는 걸음의 화면. 걸음이 바뀌면 build(ctx)로 한 번 만들고, 자료가 바뀌면 update()만 부른다.
import { IDS, ISLANDS, TRAITS, TRAIT_IDS, RULES, WAYS, starsUsed, totalHappy, goal, helpPlan, whatIf, others, ridesOf, wayOf } from '../engine.mjs';
import { EVENING, slowDay, rareCards, resourceCards, TRADE_WORD, DEED_INFO, WORDS, REASONS, REAL, LIKE, LIKED, UNLIKE, flipCard, MODELS, MODELS_TITLE, GUESSES, wordHere, sortCards, dominoCards, tradedWith, helpStory } from '../lesson.mjs';
import { BUILDINGS } from '../village.mjs';
import { babble, homeLines, homeStory, josa, letters, DAY } from '../ko.mjs';
import { h, art, fill, goodsArt, face, countUp, calm, wait, tell, toast, untell, TRAIT_ART } from './dom.mjs';
import { sound } from './sound.mjs';
import { HOME, koreaMap } from './koreamap.mjs';
import { talk } from './dialog.mjs';
import { cheer, hero, oops, react } from './me.mjs';
import { dragSet } from './drag.mjs';
import { comicOf, dominoCut, nightOf, troubleOf } from '../comics.mjs';
import { comic, draw as sketch, pickPic, still } from './comic.mjs';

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
function reasonBox(ctx, list, saved = {}, ph = ctx.solo ? '내 말로 더 쓰기' : '우리 모둠 말로 더 쓰기') {
  let why = [ctx.local().why, saved.why].find((x) => list.includes(x)) ?? '';
  const chips = h('div.chips.reasons', null, list.map((text) => h('button.chip', { type: 'button', 'aria-pressed': String(text === why), onclick: (e) => {
    ctx.local().why = why = text;
    ctx.touch();
    chips.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
  } }, text)));
  const more = draft(ctx, h('input', { type: 'text', maxlength: '80', placeholder: ph, 'aria-label': '까닭 더 쓰기' }), 'more', saved.more);
  return { el: h('div.because', null, h('b', null, '왜냐하면'), chips, more), read: () => ({ why, more: letters(more.value) ? more.value.trim() : '' }) };
}

// 맞고 틀림이 있는 카드들. 맞힌 것은 방의 답에서 읽어서, 같은 섬의 다른 태블릿이 맞혀도 바로 보이고 새로고침해도 남는다.
// cards: [{ id, answer, box, chips: { 값: 단추 }, right?(), wrong(값) }]
// 물음 하나에 답 단추 셋. 틀린 답은 흐려지고 다시 생각할 거리를 알려 준다
function askRow({ answer, picks, wrong }, label) {
  const chips = Object.fromEntries(Object.entries(picks).map(([k, text]) => [k, h('button.chip', { type: 'button', 'aria-pressed': 'false' }, text)]));
  return { card: { id: 'pick', answer, box: h('div.askrow', { role: 'group', 'aria-label': label }, Object.values(chips)), chips, wrong: (v) => { chips[v].disabled = true; toast(wrong, { icon: 'ui-map' }); } } };
}
// 저녁의 만화와 물음 하나. 맞히면 까닭을 그린 컷으로 바뀐다. 물을 것이 없는 저녁(card 없음)에는 만화만
function night(ctx, scene, { card = null, ask = '', facts } = {}) {
  const tale = nightOf(ctx.step().id, { g: ctx.game(), id: ctx.me.island, facts });
  const film = comic(tale.cuts, scene ?? tale.cuts.map((c) => c.cap).join(' '));
  if (card && tale.after) card.right = () => film.add(tale.after);
  return h('div.evening', null, film.el, card ? [h('p.asktext', null, ask), card.box] : null);
}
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
        if (ok.has(c.id) || !(await ctx.answer(c.id, v))) return;
        // 답을 보내면 방의 갱신(update)이 먼저 와 있다. 그래서 '이미 풀렸나'로 막으면 맞혔을 때 기뻐하지 못한다
        if (v === c.answer) { cheer(); untell(); update(); } else if (!ok.has(c.id)) { oops(); c.wrong(v); }
      });
    }
  }
  update(true);
  return () => update();
}

// 알게 된 낱말을 그대로 한 번 따라 쓴다. 다 쓰면 다음으로 넘어가는 단추가 켜진다
function copyBox(word, label, next) {
  const same = () => input.value.replace(/\s/g, '') === word.replace(/\s/g, '');
  const go = main(label, () => same() && next(), { class: 'main asknext', disabled: true });
  const input = h('input', { type: 'text', maxlength: '10', placeholder: word, 'data-word': word, 'aria-label': `${word} 따라 쓰기`, oninput: () => { go.disabled = !same(); input.classList.toggle('ok', same()); }, onkeydown: (e) => e.key === 'Enter' && !e.isComposing && same() && next() });
  return h('div.askwrite.copy', null, h('label', null, h('small', null, '잊지 않게 그대로 한 번 써 봐요'), input), go);
}

// 한 번에 한 문제: 무슨 일이 있었는지 만화(comics.mjs)로 보고 → 물음(ask)에 고르거나 낱말을 쓰고 → 까닭(right)을 읽은 다음 넘어간다.
// 맞힌 것은 방의 답에서 읽으므로 새로고침해도 하던 문제에서 잇는다. cards: [{ id, answer, art 또는 pic, scene, ask, picks 또는 write, right, wrong }]
// boxes(고를 것마다 상자 그림)가 있으면 단추를 누르지 않고 그림을 상자로 끌어다 담는다. things가 있으면 여러 개를 모두 나눠 담는다.
// then: 다 풀면 이어서 할 일(없으면 이 걸음을 마친다)
function oneByOne(ctx, cards, done, then) {
  const el = h('div.asks');
  const more = (c) => c.again && !cards.some((x) => x.id === c.again.id) && cards.push(c.again); // 틀린 문제는 끝에 다른 이야기로 한 번 더 묻는다
  cards.filter((c) => Object.hasOwn(ctx.mine(), c.again?.id)).forEach(more);
  const solved = () => cards.findIndex((c) => ctx.mine()[c.id] !== c.answer); // 아직 못 푼 첫 문제. 다 풀었으면 -1
  let at = solved();
  let read = false; // 맞힌 뒤 까닭을 읽는 중
  const finish = () => { at = -1; draw(); ctx.markDone(); };
  const last = () => !then && solved() < 0 && !cards[at].copy; // 마지막 문제를 맞히면 '다 했어요'를 또 누르지 않아도 넘어갈 수 있다
  function next() {
    read = false;
    at = solved();
    if (at < 0 && then) return then();
    if (at < 0) { toast(done, { icon: 'ui-heart' }); return finish(); }
    draw();
  }
  const label = () => (cards.some((x, i) => i !== at && ctx.mine()[x.id] !== x.answer) ? '다음 이야기' : then ? '다음 낱말' : '다 했어요');
  function draw() {
    if (read && at >= 0 && last()) ctx.markDone();
    if (at < 0) return fill(el, h('div.askcard.end', null, art('ui-heart', '', 'askpic'), h('p.askright', null, done)));
    const c = cards[at];
    const note = h('p.asknote', { role: 'status' });
    const tale = comicOf(c, { g: ctx.game(), id: ctx.me.island, hero: hero() });
    const film = tale && comic(read ? [tale.after] : tale.cuts, c.scene);
    let miss = 0;
    const answer = async (v, b) => {
      if (read || !(await ctx.answer(c.id, v)) || cards[at] !== c) return;
      if (v !== c.answer) {
        if (read) return; // 기다리는 사이 다른 태블릿이 풀었다
        oops();
        more(c);
        miss += 1;
        if (b) b.disabled = true;
        if (tale?.wrong?.[v]) film.add(tale.wrong[v]); // 그 말대로 하면 어떻게 되는지 보여 준다
        note.textContent = typeof c.wrong === 'function' ? c.wrong(v) : c.wrong;
        if (c.write && miss > 1) note.textContent = miss > 2 ? `이 낱말은 ‘${josa(c.answer, '이에요').replace(c.answer, `${c.answer}’`)}. 그대로 한 번 써 봐요.` : `힌트: ${c.write}`;
        return;
      }
      cheer(); // 방의 갱신이 먼저 와서 read가 벌써 켜져 있어도 기뻐한다
      if (!read) { read = true; draw(); }
    };
    // 그림을 끌어다 상자에 담는다. 하나짜리는 담은 상자가 곧 고른 답이고, 여러 개는 다 담으면 답을 낸다
    const carry = () => {
      const things = c.things?.map((t) => ({ ...t, pic: art(`${t.to === 'person' ? 'person' : 'goods'}-${t.icon}`, '', 'goods') })) ?? [{ id: 'it', to: c.answer, pic: c.pic ?? art(c.art, '', 'askpic') }];
      let left = things.length;
      return dragSet({
        things, hint: c.hint ?? '그림을 끌어서 알맞은 상자에 담아요', boxes: Object.entries(c.picks).map(([id, label]) => ({ id, label, pic: art(c.boxes[id]) })),
        put: async (t, b) => {
          if (b.id !== t.to) {
            oops();
            more(c);
            if (!c.things) await ctx.answer(c.id, b.id); // 처음에 무엇을 헷갈렸는지 선생님이 본다
            return { no: typeof c.wrong === 'function' ? c.wrong(b.id) : c.wrong };
          }
          if (!(left -= 1)) setTimeout(() => cards[at] === c && answer(c.answer), calm() ? 0 : 450);
          return true;
        },
      });
    };
    const input = c.write ? h('input', { type: 'text', maxlength: '8', 'aria-label': '낱말 쓰기', onkeydown: (e) => e.key === 'Enter' && !e.isComposing && write() }) : null;
    const write = () => (letters(input.value) ? answer(input.value.replace(/\s/g, '')) : void (note.textContent = '떠오르는 낱말을 써 보세요.'));
    fill(el, h('div.askcard', { class: read ? 'yes' : '' },
      h('span.dots', { 'aria-label': `${cards.length}문제 가운데 ${at + 1}번째` }, cards.map((_, i) => h('i', { class: i < at || (i === at && read) ? 'did' : i === at ? 'on' : '' }))),
      film ? film.el : [c.pic ?? art(c.art, '', 'askpic'), h('p.askscene', null, c.scene)],
      h('p.asktext', null, c.ask),
      read ? h('p.askright', { role: 'status' }, typeof c.right === 'function' ? c.right() : c.right)
        : c.boxes ? carry() : c.write ? h('div.askwrite', null, input, main('이렇게 썼어요', write))
          : h('div.askpicks', { role: 'group', 'aria-label': c.ask }, Object.entries(c.picks).map(([v, label]) => { const b = h('button.pick', { type: 'button', onclick: () => answer(v, b) }, pickPic(tale?.pics?.[v]), h('b', null, label)); return b; })),
      c.boxes && !read ? null : read ? (c.copy ? copyBox(c.copy, label(), next) : main(label(), next, { class: 'main asknext' })) : note));
  }
  draw();
  if (at < 0) ctx.markDone();
  // 같은 섬의 다른 태블릿이 풀면 여기도 그 문제를 넘긴다
  return { el, update: () => { if (at >= 0 && !read && ctx.mine()[cards[at].id] === cards[at].answer) { read = true; draw(); } } };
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
    const once = !!g.towns; // 마을을 만들고 온 판은 별을 여기서 한 번만 붙인다
    if (b.left() || once) b.lock(false); // 첫 시간에 다 못 붙인 모둠은 먼저 마저 붙인다
    let choice = ctx.mine().change ?? null;
    const saved = ctx.mine();
    const why = reasonBox(ctx, REASONS.stars2, saved);
    const keep = h('button.pick', { type: 'button', onclick: () => choose('keep') }, '그대로 둘래요');
    const change = h('button.pick', { type: 'button', onclick: () => choose('change') }, '바꿀래요');
    const after = h('div.after', { hidden: !once }, why.el, main('이렇게 정했어요', async () => {
      const r = why.read();
      if (b.left()) return toast(`동전이 ${b.left()}개 남았어요. 별을 더 붙여 보세요.`, { icon: 'ui-coin' });
      if (!r.why && !r.more) return toast('까닭을 하나 골라 주세요.', { kind: 'warn' });
      if (!(await ctx.answer({ ...(once ? {} : { change: choice }), why: r.why, more: r.more }))) return;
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
      if (v === 'keep') after.scrollIntoView({ block: 'end', behavior: calm() ? 'auto' : 'smooth' }); // 낮은 화면에서는 까닭 칸이 아래에 생긴다. 바꿀 때는 별이 먼저 보여야 한다
    };
    const el = h('div.panel.revise', null,
      h('div.tally', null, h('h3', null, '우리가 만난 주민'), h('div.metfaces', null, met.map((r) => h('div', null, face(r.type, r.met, r.name), r.met ? art(TRAIT_ART[r.fav], traitName[r.fav], 'mini') : h('small', null, '?')))),
        h('div.bars', null, TRAITS.map((t) => h('div', null, h('span', null, t.name), h('i', null, h('u', { style: { width: `${count[t.id] * 25}%` } })), h('b', null, `${count[t.id]}명`))))),
      h('div', null, b.el, once ? null : h('div.two', null, keep, change)), after);
    if (choice && !once) choose(choice);
    return { el, update: b.sync };
  },

  words(ctx) {
    const step = ctx.step();
    const g = ctx.game();
    const back = (w, label, next) => h('div.askcard.word', null, h('small', null, '어른들은 이렇게 불러요'), h('h2', null, w), h('p.askscene', null, WORDS[w].easy), h('p.askright', null, WORDS[w].careful), next ? copyBox(w, label, next) : null);
    if (step.naming) { // 이름을 지어 본 다음에 낱말을 본다
      const [w] = step.words;
      const input = draft(ctx, h('input', { type: 'text', maxlength: '16', placeholder: '예) 도와주는 사이', 'aria-label': '서로 돕는 이런 사이에 이름을 지어 주세요' }), 'name', ctx.mine().name);
      const el = h('div.asks');
      let q = null; // 낱말을 따라 쓴 다음, 거꾸로 우리 마을이 멈추면 누가 기다릴지 묻는다
      const flip = () => { q ??= oneByOne(ctx, [flipCard(g, ctx.me.island)], '우리는 서로 기대어 살아요!'); fill(el, q.el); };
      const draw = () => ctx.mine().name && ctx.local().copied ? flip() : fill(el, ctx.mine().name ? h('div.named', null, h('p.big', null, `우리가 지은 이름: ‘${ctx.mine().name}’`), back(w, '문제 풀어 보기', () => { ctx.local().copied = true; ctx.touch(); draw(); })) : h('div.askcard', null, art('ui-aid', '', 'askpic'), h('p.askscene', null, wordHere(w, g)), h('p.asktext', null, '서로 기대어 사는 이런 사이에 이름을 지어 준다면?'),
        h('div.askwrite', null, input, main('이름 정하기', async () => {
          const name = input.value.trim();
          if (!letters(name)) return toast(name ? '낱말로 써 주세요.' : '이름을 한 번 지어 보세요.', { kind: 'warn' });
          if (!(await ctx.answer('name', name))) return;
          ctx.forget();
          untell();
          draw();
        }))));
      draw();
      return { el: h('div.panel', null, el), update: () => (q ? q.update() : ctx.mine().name && !el.querySelector('.named') && draw()) };
    }
    if (step.id === 'words2') { // 겪은 일을 읽고 이름을 고른다. 맞히면 뜻이 나온다
      const cards = [1, 2, 0].map((i) => step.words[i]).map((w) => ({ id: `w${step.words.indexOf(w)}`, answer: w, art: { 생산: 'ui-factory', 소비: 'ui-crate', 교류: 'ui-truck' }[w], scene: wordHere(w, g), ask: '이런 일을 부르는 이름은 무엇일까요?', picks: Object.fromEntries(step.words.map((x) => [x, x])), copy: w, right: `맞아요, ${josa(w, '이에요')}! ${WORDS[w].easy}. ${WORDS[w].careful}`, wrong: '만들거나 해 준 일(생산)일까요, 쓴 일(소비)일까요, 주고받은 일일까요?' }));
      const q = oneByOne(ctx, [...cards, TRADE_WORD, ...resourceCards(g, ctx.me.island)], '낱말을 모두 알아냈어요!');
      return { el: h('div.panel', null, q.el), update: q.update };
    }
    // 1차시: 낱말 카드를 읽고 한 번 쓴 다음, 바로 그 낱말의 문제를 푼다. 그다음에 다음 낱말로 간다
    const el = h('div.asks');
    let q = null;
    const show = (i) => {
      const w = step.words[i];
      const last = i === step.words.length - 1;
      const cards = rareCards(g, ctx.me.island).filter((c) => c.of === w);
      const got = (c) => ctx.mine()[c.id] === c.answer;
      const ask = () => {
        if (!last && cards.every(got)) return show(i + 1);
        q = oneByOne(ctx, cards, '희소성과 합리적 선택을 알아냈어요!', last ? life : () => show(i + 1));
        fill(el, q.el);
      };
      if (ctx.local()[`card${i}`] || cards.some(got)) return ask();
      const why = i === 0 && g.towns?.[ctx.me.island]?.why; // 마을 만들기에서 아이가 쓴 까닭을 다시 보여 준다
      fill(el, h('div.askcard', null, art(i ? 'ui-coin' : 'town-clinic', '', 'askpic'), h('p.askscene', null, wordHere(w, g)), why ? h('p.saidit', null, h('small', null, '촌장님이 한 말'), `“${why}”`) : null, main('이런 일을 뭐라고 부를까?', () => fill(el, back(w, '문제 풀어 보기', () => { ctx.local()[`card${i}`] = true; ctx.touch(); ask(); })), { class: 'main asknext' })));
    };
    // 마을에서 겪은 희소성을 내 생활에서 하나 찾아본다([4사07-01] 성취수준 '선택의 문제가 발생하는 사례를 조사하고'). 생각이 안 나면 보기를 읽고 넘어간다
    const life = () => {
      const LACK = { money: ['돈', '인형과 책 가운데 책을 골랐어요'], time: ['시간', '놀이터와 도서관 가운데 놀이터를 골랐어요'], place: ['자리', '사물함이 좁아서 공은 빼고 책을 넣었어요'] };
      const card = (...kids) => fill(el, h('div.askcard', null, ...kids));
      const end = (lack, said) => {
        ctx.markDone();
        card(art('ui-star', '', 'askpic'), said ? h('p.saidit', null, h('small', null, '촌장님이 겪은 일'), `“${said}”`) : null,
          h('p.askright', null, said ? `${josa(LACK[lack][0], '은')} 모자라고 하고 싶은 것은 많아서 하나를 골라야 했네요. 희소성은 우리 생활에도 있어요!` : '쉬는 시간은 10분인데 놀이터에도, 도서관에도 가고 싶은 친구가 있어요. 시간이 희소해서 하나를 골라야 해요.'));
      };
      const tell = (lack) => {
        const input = h('input', { type: 'text', maxlength: '30', placeholder: `예) ${LACK[lack][1]}`, 'data-word': LACK[lack][1], 'aria-label': '그때 고른 것' });
        let twice = false;
        const note = h('p.asknote', { role: 'status' });
        input.oninput = () => (note.textContent = '');
        card(h('p.asktext', null, `${josa(LACK[lack][0], '이')} 모자랐을 때, 무엇을 골랐나요?`), h('div.askwrite.life', null, input, main('이렇게 골랐어요', async () => {
          const said = input.value.trim();
          if (letters(said) < 2) return void (note.textContent = '무엇을 골랐는지 짧게 써 주세요.');
          if (!twice && babble(said)) { twice = true; return void (note.textContent = '다른 친구가 읽어도 알 수 있게 써 주세요.'); }
          if (await ctx.answer('life', said)) end(lack, said);
        }, { class: 'main asknext' })), note, h('button.link', { type: 'button', onclick: () => end() }, '생각이 안 나요'));
      };
      card(art(`fig-hero-${hero()}-wave`, '', 'askpic'), h('p.askscene', null, '이번에는 진짜 내 이야기예요. 하고 싶은 것은 많은데 모자라서 하나만 골랐던 적이 있나요?'), h('p.asktext', null, '그때 무엇이 모자랐나요?'),
        h('div.askpicks', { role: 'group' }, Object.entries(LACK).map(([k, [name]]) => h('button.pick', { type: 'button', onclick: () => tell(k) }, h('b', null, `${josa(name, '이')} 모자랐어요`)))));
    };
    show(0);
    return { el: h('div.panel', null, el), update: () => q?.update() };
  },

  guess(ctx) {
    const saved = ctx.mine().n;
    const row = h('div.guessrow', null, GUESSES[ctx.step().id].map((n) => h('button.pick', { type: 'button', class: saved === n ? 'on' : '', onclick: async (e) => {
      row.querySelectorAll('.pick').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
      react(`${n}명일 것 같아!`, 'happy');
      if (await ctx.answer('n', n)) ctx.finish('좋아요! 정말 그럴지 직접 해 봐요.');
    } }, h('span.pile', null, n ? Array.from({ length: n }, () => art('ui-heart', '')) : h('i.empty')), h('b', null, `${n}명`))));
    return { el: h('div.panel.center', null, art(ctx.step().about === 1 ? 'scene-play' : 'scene-quake', '', 'banner'), row) };
  },

  why(ctx) {
    const n = ctx.mine('guess1').n;
    const mine = ctx.game().islands[ctx.me.island].product;
    const pick = (pic, label) => h('button.pick', { type: 'button' }, pic, h('b', null, label));
    const chips = {
      few: pick(h('span.dayone', { 'aria-hidden': 'true' }, '1일'), '아직 하루밖에 안 지나서'),
      one: pick(art('ui-crate'), '필요한 것은 여러 가지인데 우리 마을은 한 가지만 만들어서'),
      met: pick(art('ui-bubble'), '주민을 덜 만나서'),
    };
    const row = h('div.wide-choices', null, Object.values(chips));
    const update = quiz(ctx, [{
      id: 'pick', answer: 'one', box: row, chips, right: () => chips.one.classList.add('on'),
      wrong: (v) => {
        chips[v].classList.add('no');
        toast('상자의 빈칸을 떠올려 보세요. 무엇이 없었나요?', { icon: 'ui-crate' });
      },
    }], '맞아요! 모자란 것을 어떻게 채울지 함께 생각해 봐요.');
    return { el: h('div.panel.center', null, h('p.askscene', null, `${land(ctx.me.island)}의 ${mine.as === 'person' ? `${josa(mine.name, '과')} 함께` : `${josa(mine.name, '을')} 들고`} 주민을 찾아갔어요. 그런데 상자에는 아직 빈칸이 남아 있어요.`), h('p.big', null, '행복해진 주민 ', h('b', null, '0명'), n != null ? h('small', null, n === 0 ? '우리가 맞힌 그대로예요!' : `우리는 ${n}명이라고 생각했어요.`) : null), row), update };
  },

  // 저녁: 우리 마을 상자가 어떻게 달라졌는지 만화로 보고 물음 하나에 답한다. 네 지역이 얽힌 지도는 어려워해서 뺐다(12/30 선생님)
  result(ctx) {
    const g = ctx.game();
    const me = g.islands[ctx.me.island];
    const step = ctx.step().id;
    // 그림에 근거가 있을 때만 묻는다: 둘째 날은 이웃 것이 들어왔을 때, 셋째 날은 행복해진 주민이 있을 때
    const seen = { result2: () => others(me.id).some((k) => g.history[1].islands[me.id].bought[k] > 0), result3: () => me.residents.some((r) => r.happy), result6: () => g.quake?.fixed && g.quake.island !== me.id }[step];
    const evening = seen?.() ? EVENING[step] : null;
    const extra = step === 'result6' && g.quake ? letterBack(ctx, !!evening) : null;
    const card = evening ? askRow(evening, evening.ask).card : null;
    const tale = night(ctx, evening?.scene(g, me.id), { card, ask: evening?.ask });
    const el = h('div.panel.toon', null, tale, extra?.el ?? null);
    if (card && extra) { // 편지를 먼저 보이면 답을 알려 주는 셈이라, 맞힌 뒤에 편다
      const told = card.right;
      extra.el.hidden = true;
      card.right = () => { told?.(); extra.el.hidden = false; el.classList.add('told'); };
    }
    const check = card ? quiz(ctx, [card], evening.done) : null;
    if (!extra && !card) ctx.markDone();
    return { el, update: () => { check?.(); extra?.update?.(); } };
  },

  sort(ctx) {
    const dress = (c) => ({ // 앞 장면의 것을 다음 장면에서 누가 썼는지, 누가 만들었는지 따라간다. 차례를 섞지 않는다
      ...c, pic: art(`${c.as === 'person' ? 'person' : 'goods'}-${c.icon}`, '', 'askpic'), scene: `${c.scene} ${c.text}.`, picks: { make: '생산', use: '소비' }, boxes: { make: 'ui-factory', use: 'ui-crate' }, hint: '그림을 끌어서 알맞은 상자에 담아요',
      wrong: (v) => (v === 'make' ? '새로 만들거나 일해 주었나요, 아니면 있는 것을 이용했나요?' : '필요한 것을 이용했나요, 아니면 남을 위해 일했나요?'),
      ...(c.again ? { again: dress(c.again) } : {}),
    });
    const cards = sortCards(ctx.game(), ctx.me.island).map(dress);
    // 뜻을 먼저 한 장씩 읽고 문제로 간다
    const el = h('div.asks');
    let q = null;
    const show = (i) => {
      const info = Object.values(DEED_INFO)[i];
      ctx.local().card = i; // 새로고침해도 읽던 장부터
      ctx.touch();
      if (info) return fill(el, h('div.askcard', null, art(info.art, '', 'askpic'), h('small', null, i ? '그럼 다른 하나는' : '사람들은 날마다 이런 일을 해요'), h('h2', null, info.title), h('p.askscene', null, info.text), h('p.askright', null, `예를 들면 ${info.like}`), main(i ? '이제 맞혀 보기' : '다음 설명', () => show(i + 1), { class: 'main asknext' })));
      ctx.local().read = true;
      ctx.touch();
      q = oneByOne(ctx, cards, '우리가 생산한 것은 이웃이, 이웃이 생산한 것은 우리가 소비했어요. 생산과 소비는 이어져 있어요!');
      return fill(el, q.el);
    };
    show(ctx.local().read || cards.some((c) => ctx.mine()[c.id]) ? 2 : ctx.local().card ?? 0);
    return { el: h('div.panel', null, el), update: () => q?.update() };
  },

  quake(ctx) {
    ctx.markDone();
    const { cuts, scene } = troubleOf('quake', { g: ctx.game(), id: ctx.me.island });
    const mineToo = ctx.game().quake.island === ctx.me.island;
    const known = mineToo || !ctx.game().plain; // 성질을 쓰지 않는 판에서는 어디가 부서졌는지 다음 날 찾아가서 알게 된다(ui/explore.mjs의 badNews)
    return { el: h('div.panel.toon', null, comic(known ? cuts : cuts.slice(0, 1), known ? scene : cuts[0].cap).el,
      h('div.safety', null, h('p', null, sketch('desk'), h('b', null, '흔들릴 때'), '책상 아래에서 머리를 지켜요.'), h('p', null, sketch('stairs'), h('b', null, '멈추면'), '질서를 지키며 계단으로 나가요.'), h('p', null, sketch('wide'), h('b', null, '밖에서'), '건물에서 떨어진 넓은 곳으로 가요.')),
      mineToo ? h('p.role', null, '우리는 이제 구조 본부예요. 가장 중요한 일을 맡았어요!') : null) };
  },

  domino(ctx) {
    const cards = dominoCards(ctx.game(), ctx.me.island);
    const order = cards.map((c) => c.id);
    let at = 0;
    const button = Object.fromEntries(cards.map((c) => [c.id, h('button.pick', { type: 'button', onclick: () => press(c.id) }, still(dominoCut(c, { g: ctx.game(), id: ctx.me.island })))]));
    const spots = [[2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 2, 0], [2, 3, 1, 0]][IDS.indexOf(ctx.me.island)].map((i) => h('li', null, button[order[i]]));
    const again = main('다시 보내기', () => send(), { hidden: true });
    const number = (id) => {
      const from = spots.map((li) => li.getBoundingClientRect().left);
      at += 1;
      button[id].dataset.n = String(at);
      button[id].classList.add('on');
      button[id].parentElement.style.order = String(at - 10); // 맞힌 컷은 앞으로 와서 네 칸 만화가 차례대로 이어진다
      if (!calm()) spots.forEach((li, i) => li.animate([{ translate: `${from[i] - li.getBoundingClientRect().left}px 0` }, { translate: '0 0' }], { duration: 380, easing: 'ease-out' }));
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
        oops();
        return toast(at === 0 ? '가장 먼저 일어난 일은 무엇일까요?' : '그다음에는 어떤 일이 생겼을까요?');
      }
      number(id);
      if (at < order.length) return void tell('그다음에는 어떤 일이 생겼을까요?');
      untell();
      cheer();
      send();
    }
    // 새로고침했거나 같은 섬의 다른 태블릿이 먼저 맞혔으면 그 차례를 보여 준다.
    const update = () => {
      if (!ctx.mine().order || at === order.length) return;
      order.slice(at).forEach(number);
      ctx.markDone();
    };
    update();
    return { el: h('div.panel.toon', null, h('ol.domino.strip', null, spots), again), update };
  },

  council(ctx) {
    const open = () => (ctx.game().quake.island === ctx.me.island ? councilHQ(ctx) : councilHelper(ctx));
    if (ctx.game().quake.fixed || ctx.local().lacked || ctx.mine().first || ctx.mine().letter) return open();
    // 무엇이 모자라고 누가 기다리는지 만화로 먼저 보고 정한다
    const { cuts, scene } = troubleOf('council', { g: ctx.game(), id: ctx.me.island });
    let now = null;
    const el = h('div.panel', null, h('div.asks', null, h('div.askcard', null, comic(cuts, scene).el, main('어떻게 할지 정하기', () => {
      ctx.local().lacked = true;
      ctx.touch();
      now = open();
      el.replaceWith(now.el);
    }, { class: 'main asknext' }))));
    return { el, update: () => now?.update?.() };
  },

  // 일곱 날의 기록. 그래프가 보이면 한 번: 막대가 차오르고 숫자가 0부터 같이 오른다. 막대가 끝나면 얼굴이 나오고, 마지막 값에 닿으면 하트가 퍼진다.
  final(ctx) {
    const g = ctx.game();
    const slow = slowDay(g);
    const row = slow ? askRow(EVENING.final, `${DAY[slow.day]}에 덜 늘어난 까닭`) : null;
    if (!row) ctx.markDone();
    const why = slow && `${DAY[slow.before]}에는 ${slow.was}명 늘었는데, ${DAY[slow.day]}에는 왜 ${slow.up}명만 늘었을까요?`;
    const tale = row && night(ctx, why, { card: row.card, ask: why, facts: slow });
    const check = row && quiz(ctx, [row.card], EVENING.final.done);
    const max = goal();
    const sum = totalHappy(g);
    const num = h('b', null, calm() ? String(sum) : '0');
    const FACES = ['granny', 'boy', 'auntie', 'grandpa', 'girl', 'uncle', 'sis', 'bro'];
    const guise = (f) => { const el = face(f, true); el.classList.add('guise'); return el; }; // 물음에 답하기 전에는 지진 막대도 다른 막대와 똑같이 생겼다
    const START = 300, GAP = 70, RISE = 700; // 움직임 값: 막대마다 70ms씩 늦게 0.7초 동안
    const cols = g.history.map((r, i) => {
      const n = h('b', null, calm() ? String(r.total) : '0');
      const cap = h('span.cap', { 'aria-hidden': 'true' }, r.quake ? guise(FACES[i % FACES.length]) : null, r.quake ? art('ui-quake') : face(FACES[i % FACES.length], r.total > 0));
      const el = h('div', { class: `${r.quake ? 'quake' : ''}${r.total ? '' : ' zero'}`, style: { '--k': String(Math.min(1, r.total / max)), '--d': `${START + i * GAP}ms` } },
        n, cap, h('i'), h('span', null, DAY[r.turn]), h('small', null, i === 0 ? '혼자' : r.quake ? '지진' : i === 1 ? '교류' : i === 2 ? '짓기' : ''));
      return { el, n, cap, total: r.total, up: r.total - (g.history[i - 1]?.total ?? 0), quake: r.quake };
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
    // 물음보다 그래프를 먼저 크게: 지진이 난 날의 막대를 아이가 눌러 '몇 명 늘었나'를 읽어야 만화와 물음이 나온다
    const look = tale && !ctx.mine()[row.card.id] && h('p.lookbar', null, '지진이 난 날은 언제였을까요? 그날의 막대를 눌러 보세요.');
    const panel = h('div.panel.final', { class: look ? 'solo' : '' }, h('p.big', null, '행복해진 주민 ', num, `명 / ${max}명`), chart, look,
      tale ?? h('p', null, '가장 많이 늘어난 날에는 무슨 일이 있었나요?'));
    if (look) {
      chart.setAttribute('role', 'group');
      const plus = (c) => c.el.querySelector('.plus') ?? c.el.append(h('em.plus', null, `+${c.up}명`));
      let wrong = 0;
      const press = async (c, i) => {
        if (!panel.classList.contains('solo') || i === 0) return;
        plus(c);
        if (!c.quake) { sound('tap'); look.textContent = `${josa(DAY[g.history[i].turn], '은')} ${c.up}명 늘었어요. ${(wrong += 1) > 1 ? '회색 줄무늬 막대를 찾아보세요!' : '앞날보다 조금만 늘어난 막대를 찾아보세요!'}`; panel.classList.toggle('hint', wrong > 1); return; }
        plus(cols[i - 1]);
        panel.classList.add('hint'); // 맞히면 회색 막대와 '지진'이 드러난다
        sound('up', 4);
        look.textContent = `맞아요! 앞날에는 ${cols[i - 1].up}명, 지진이 난 날에는 ${c.up}명 늘었어요.`;
        await wait(1900);
        panel.classList.remove('solo');
      };
      cols.forEach((c, i) => {
        c.el.setAttribute('role', 'button');
        c.el.tabIndex = 0;
        c.el.setAttribute('aria-label', `${DAY[g.history[i].turn]} ${c.total}명`);
        c.el.addEventListener('click', () => press(c, i));
        c.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(c, i); } });
      });
    }
    return { el: panel, ...(check ? { update: check } : {}) };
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
    const pick = h('div.after', { hidden: true }, h('b', null, '하나만 바꿀 수 있다면?'), h('div.chips', null, [['stars', g.plain ? '마을에 지은 시설' : '별 붙이기'], ['build', '짓는 차례'], ['help', '돕는 방법'], ['none', '그대로']].map(([v, label]) => h('button.chip', { type: 'button', 'aria-pressed': String(change === v), onclick: (e) => {
      pick.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      local.change = change = v;
      ctx.touch();
    } }, label))),
      why, main('적었어요', async () => {
        if (!change) return toast('하나를 골라 주세요.', { kind: 'warn' });
        if (change !== 'none' && !local.asked && (letters(why.value) < 2 || babble(why.value))) { // 까닭은 한 번만 더 물어보고 막지는 않는다
          local.asked = true;
          why.focus();
          return toast('무엇이 달라질지 한 줄만 적어 볼까요?', { icon: 'ui-bubble' });
        }
        if (!(await ctx.answer({ change, why: why.value.trim() }))) return;
        ctx.forget();
        ctx.finish({ // 고른 것마다 무엇이 이어지는지 한 줄로 돌려준다
          stars: '지은 시설이 달랐다면, 처음에 웃은 주민도 달랐을 거예요.', build: '짓는 차례가 달랐다면, 동전이 모이는 빠르기도 달랐을 거예요.',
          help: '돕는 방법이 달랐다면, 길이 다시 열리는 날도 달랐을지 몰라요.', none: '지금 고른 것이 마음에 드는군요! 까닭을 말할 수 있으면 좋은 선택이에요.',
        }[change]);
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
          const guess = await talk({ who: { art: icon, name: label }, text: `모두 ${max}명 가운데 몇 명쯤 행복해졌을까요?`, choices: [0, 1, 2, 3, 4].map((q) => ({ label: `${(max / 4) * q}명쯤`, value: (max / 4) * q, me: `${(max / 4) * q}명쯤일 것 같아!` })) });
          if (guess == null || !row.isConnected) return;
          local[`g${k}`] = guess;
        }
        open();
      };
      const open = () => {
        if (row.classList.contains('open')) return;
        if (local[`g${k}`] != null) ours.textContent = `우리 생각은 ${local[`g${k}`]}명쯤${k === 'alone' ? '. 게임 속 주민은 이웃의 것이 꼭 필요해요.' : ''}`;
        shown = i + 1;
        local.shown = shown;
        ctx.touch();
        row.classList.add('open');
        if (k === 'alone') toast('게임이라서 0명이에요. 진짜 생활이라면 무엇이 불편해질까요?', { icon: 'ui-bubble' });
        bar.style.width = `${(end(k) / max) * 100}%`;
        countUp(n, end(k), 1000);
        if (shown === rows.length) {
          const [trade, help] = [end('nohelp') - end('alone'), end('record') - end('nohelp')];
          const parts = [trade > 0 && `교류로 ${trade}명`, help > 0 && `도움으로 ${help}명`].filter(Boolean);
          if (parts.length) setTimeout(() => row.isConnected && tell(`${parts.join(', ')}이 더 행복해졌어요.`), calm() ? 0 : 1000); // 세 막대에서 읽을 것 한 줄
          pick.hidden = false;
          if (pick.isConnected) pick.scrollIntoView({ block: 'end', behavior: calm() ? 'auto' : 'smooth' }); // 낮은 화면에서는 아래에 생긴다
        }
      };
      return { row, open };
    });
    // 새로고침해도 열어 본 막대와 적은 글은 그대로 둔다.
    reveal.slice(0, saved.change ? rows.length : (local.shown ?? 0)).forEach((r) => r.open());
    return { el: h('div.panel.whatif', null, reveal.map((r) => r.row), pick) };
  },

  // 진짜 이야기는 지도 위에서 하나씩: 두 곳에 점이 찍히고, 무엇이 오갔는지 맞히면 그 사이에 길이 그려진다
  real(ctx) {
    const map = koreaMap();
    const GOT = { goods: 'ui-crate', people: 'person-doctor', money: 'ui-coin' };
    const side = h('div.realside');
    let live = false; // 처음 그릴 때 벌써 맞힌 이야기는 움직임 없이 길만 보여 준다
    let at = 0;
    const cards = REAL.map((r, i) => {
      const chips = Object.fromEntries(Object.entries(LIKE).map(([v, text]) => [v, h('button.chip', { type: 'button', 'aria-pressed': 'false' }, art(GOT[v]), h('span', null, text))]));
      const text = h('p', null, r.text);
      const pic = art(r.before); // 맞히기 전 그림은 이야기마다 다르고, 답(물건·사람·돈)을 알려 주지 않는다
      const road = map.road(r.id, r.pic ?? GOT[r.art], r.like);
      const next = main(i < REAL.length - 1 ? '다음 이야기' : '게임 속 네 지역은 어디일까?', () => show(i + 1), { class: 'main asknext', hidden: true });
      return {
        id: r.id, answer: r.like, chips, road, wrong: (v) => { chips[v].disabled = true; toast(UNLIKE[v]); },
        right: () => {
          chips[r.like].lastChild.textContent = LIKED[r.like];
          if (r.after && !text.dataset.more) { text.dataset.more = '1'; text.append(` ${r.after}`); }
          next.hidden = false;
          road.open(live);
        },
        box: h('article', null, h('header', null, pic, h('b', null, r.place), h('small', null, `${r.year} · 이야기 ${i + 1}/${REAL.length}`)), text, h('div.chips', null, Object.values(chips)), h('footer', null, h('small.src', null, `출처: ${r.source}`), next)),
      };
    });
    // 네 이야기를 다 이으면 게임 속 네 지역이 본뜬 진짜 곳을 지도에 밝힌다
    const own = ctx.game().towns?.[ctx.me.island] && MODELS.find((m) => m.id === ctx.me.island); // 마을을 만들 때 우리 지역이 본뜬 곳은 벌써 알았다
    const models = h('section.models', null, h('b', null, own ? `우리 지역은 ${own.place}, 이웃 세 곳은 어디일까요?` : MODELS_TITLE), MODELS.map((m, i) => h('div', { style: { '--isle': ISLANDS[m.id].color, '--d': `${i * 0.45}s` } }, h('strong', null, land(m.id)), h('small', null, m.place), h('p', null, m.text, m.id === 'B' && ctx.game().islands.B.product.icon === 'blanket' ? ' 게임에서는 솜 대신 양털을 써요.' : ''))));
    const show = (i) => {
      at = i;
      cards.forEach((c, k) => c.road.focus(k === i));
      map.el.classList.toggle('told', i >= cards.length);
      side.replaceChildren(cards[i]?.box ?? models);
      if (i >= cards.length && fin) ctx.finish(fin); // 본뜬 곳까지 보아야 '다음으로'가 켜진다
      if (i >= cards.length) MODELS.forEach((m, k) => map.pin(HOME[m.id], ISLANDS[m.id].color, land(m.id), k));
    };
    const el = h('div.panel.real', null, map.el, side);
    let fin = '';
    const check = quiz(Object.create(ctx, { finish: { value: (text) => { fin = text; } } }), cards, '게임에서 한 일이 진짜로도 있었어요!');
    live = true;
    const left = cards.findIndex((c) => ctx.mine()[c.id] !== c.answer);
    show(left < 0 ? cards.length : left);
    return { el, update: check };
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
      : !last ? ['아직 정하지 못했어요. 지금이라면 어떻게 하고 싶나요?']
      : story.length > 1 ? [`첫 회의에서는 ${story[0].did}.${story[0].why ? ` (${story[0].why})` : ''}`, `다시 모였을 때는 ${last.did}. 왜냐하면`]
      : [`우리는 ${last.did}. 왜냐하면`];
    const saved = ctx.mine();
    let known = saved; // 이 태블릿이 알고 있는 우리 모둠 보고서
    const field = (key, ph) => {
      const t = draft(ctx, h('textarea', { rows: '2', maxlength: '150', placeholder: ph, 'aria-label': ph }), key, saved[key]);
      t.dataset.key = key;
      return t;
    };
    const box = (key, ph, name) => {
      const t = draft(ctx, h('input', { type: 'text', maxlength: '40', placeholder: ph, ...(name ? { 'aria-label': name } : {}) }), key, saved[key]);
      t.dataset.key = key;
      return t;
    };
    const line = (key, label, ph) => h('label.line', null, h('span', null, label), box(key, ph));
    let twice = false; // 뜻을 알기 어려운 글은 한 번만 되묻는다
    const el = h('div.panel.report', { style: { '--isle': ISLANDS[id].color } },
      h('section', null, h('b', null, '주고받은 것'), h('p', null, trade), h('div.mini-row', null, [id, ...got].sort().map((k) => goodsArt(g.islands[k].product, '')))),
      h('section', null, h('b', null, '지진이 났을 때'), quake.map((line) => h('p', null, line)), last?.why ? h('small.hint', null, `그때 고른 까닭: ${last.why}`) : null, field('q1', last?.why ? '회의 때 고른 까닭에 지금 생각을 보태 써 주세요' : '까닭을 써 주세요')),
      // 한 칸에 다 쓰게 하면 4학년은 무엇을 쓸지 막막하다. 찾을 곳을 알려 주는 짧은 칸 넷으로 나누고, 낼 때 한 글로 잇는다
      h('section.wide', null, h('b', null, '우리가 사는 지역이라면'),
        line('home', '우리가 사는 곳의 자랑은', '예) 포도, 바다, 그릇을 잘 만드는 사람'),
        h('div.line', null, h('span', null, '다른 지역에서 온 물건과 그 지역'), h('div.pairin', null, box('from', '예) 귤', '다른 지역에서 온 물건'), box('where', '예) 제주도', '그 물건이 온 지역'))),
        line('give', '그 지역에 우리가 보내고 싶은 것과 까닭', '예) 포도를 보내요. 그곳에는 없으니까요'),
        line('come', '우리 지역에 와서 도와주면 좋을 사람과 까닭', '예) 의사 선생님. 병원이 멀어서요')),
      h('footer', null, main(saved.q1 ? '고쳐서 다시 내기' : '보고서 완성하기', async (e) => {
        const button = e.currentTarget;
        const all = [...el.querySelectorAll('textarea, input')];
        const empty = all.find((t) => letters(t.value) < (t.dataset.key === 'q1' ? 5 : 1));
        if (empty) { empty.focus(); return toast(empty.value.trim().length > 1 ? '다른 친구가 읽어도 알 수 있게 써 주세요. 짧아도 좋아요.' : '빈칸이 있어요. 짧게 써도 좋아요.', { kind: 'warn' }); }
        const sent = Object.fromEntries(all.map((t) => [t.dataset.key, t.value.trim()]));
        if (!twice && all.some((t) => babble(t.value))) { twice = true; return toast('다른 친구가 읽어도 알 수 있을까요? 한 번만 더 읽어 보세요.', { icon: 'ui-bubble' }); }
        sent.q2 = homeStory(sent);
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
    const g = ctx.game();
    const n = totalHappy(g);
    const { stars, product } = g.islands[ctx.me.island];
    const top = TRAITS.reduce((a, b) => (stars[b.id] > stars[a.id] ? b : a));
    const town = g.towns?.[ctx.me.island];
    const helped = helpStory(g, ctx.me.island, ctx.all()).at(-1);
    const report = ctx.mine('report');
    const { q1, q2 } = report; // 앞 걸음에서 '잔치에서 읽을 보고서'를 부탁받았으니, 쓴 글을 여기서 읽어 준다
    // 내가 고른 것 돌아보기. 기록에 있는 것만 적는다
    // 셋째 칸은 배운 낱말. 1~3차시에 이름 붙인 말을 내가 한 일 옆에서 한 번 더 만난다
    const got = tradedWith(g, ctx.me.island).map((k) => g.islands[k].product.name).join(', ');
    const mine = [town ? ['하나만 골라 지은 것', BUILDINGS[town.built[0]].name, '합리적 선택'] : null, g.plain ? ['우리 마을의 자랑', product.name, '생산'] : ['별을 가장 많이 붙인 것', top.name], got ? ['이웃에서 온 것', got, '교류'] : null, helped && !q1 ? ['지진이 났을 때', helped.did, '상호의존'] : null].filter(Boolean);
    const shot = ctx.local().photo ? h('img.banner.tall.photo', { src: ctx.local().photo, alt: '우리 마을 잔치 사진' }) : art('scene-festival', '네 지역 주민이 모여 잔치를 열었어요', 'banner tall');
    const deeds = [h('p.big', null, '네 지역이 함께 ', h('b', null, `${n}명`), '을 행복하게 했어요!'), h('ul.mychoices', { 'aria-label': '내가 고른 것' }, mine.map(([k, v, word]) => h('li', null, h('small', null, k), h('b', null, v), word ? h('i', null, word) : null))), h('p', null, '도시락 하나에도 여러 지역 사람들의 일이 들어 있어요. 오늘 저녁 밥상에서 찾아보세요.'), ctx.solo ? h('p', null, '다음에는 시설을 다르게 지어 볼까요? 닮은 지역과 특산물이 달라져요.') : null];
    const el = h('div.panel.center.end', null, shot);
    // 내가 쓴 보고서를 먼저 크게 읽고, 넘기면 우리가 해낸 일이 나온다. 한 쪽에 다 넣으면 글이 잘아진다
    if (q1 || q2) el.append(h('blockquote.readout', null, h('small', null, '촌장님이 쓴 보고서를 다 함께 읽었어요'), [q1 && helped ? [`${helped.did}. ${q1} `, h('i', null, '상호의존')] : q1, ...(report.home ? homeLines(report) : [q2])].filter(Boolean).map((t) => h('p', null, t))), main('우리가 해낸 일 보기', () => { sound('up', 5); el.replaceChildren(shot, ...deeds); }, { class: 'main asknext' }));
    else el.append(...deeds);
    return { el };
  },
};

// 구조 본부가 보내는 고마운 편지
function letterBack(ctx, asked) { // asked: 물음에 답해야 마치는 저녁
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
  const update = () => { p.textContent = ctx.answers()[q]?.letter || `${(ctx.answers('council2')[ctx.me.island]?.final ?? ctx.answers('council')[ctx.me.island]?.first) === 'watch' ? '기다려 줘서' : '도와줘서'} 고마워요! ${josa(g.islands[q].product.name, '이')} 다시 ${josa(WAYS[wayOf(q, ctx.me.island)].ride, '을')} 탔어요. 다음에는 우리가 도울게요.`; };
  update();
  if (!asked) ctx.markDone();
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
  let asked = false; // 뜻을 알기 어려운 글은 한 번만 되묻는다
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
    if (v === 'people') return g.quake.people.length ? '고칠 사람은 벌써 있어요' : '길을 고칠 사람이 가요. 우리만 보내면 내일은 새 시설을 못 지어요';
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
      untell();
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
      return fill(el, ...head, h('div.three', null, CHOICES.map(([v, label, icon]) => h('button.pick', { type: 'button', disabled: v === 'money' && (!g.islands[id].coins || g.quake.jar >= RULES.helpMoney), onclick: () => { choice = v; stage = 'why'; draw(); react('좋아, 이렇게 해 보자!', 'happy'); } }, art(icon), h('span', null, h('b', null, label), h('small', null, cost(v)))))));
    }
    if (stage === 'why') {
      const c = CHOICES.find(([v]) => v === choice);
      const box = reasonBox(ctx, REASONS[choice](g), {}, choice === 'watch' ? undefined : '우리 지역에 무엇이 다시 오는지 써 보세요');
      return fill(el, ...head, h('div.chosen', null, art(c[2]), h('b', null, c[1]), h('button.link', { type: 'button', onclick: () => { stage = 'pick'; draw(); } }, '다시 고르기')), (box.el.append(main('우리 생각 내기', () => {
        const r = box.read();
        if (!r.why && !r.more) return toast('까닭을 하나 골라 주세요.', { kind: 'warn' });
        if (!asked && r.more && babble(r.more)) { asked = true; return toast('이웃이 읽어도 알 수 있게 써 주세요. 비워 두어도 좋아요.', { icon: 'ui-bubble' }); }
        if (!sending) submit(r);
      })), box.el));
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
