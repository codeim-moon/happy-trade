// 우리 지역을 걸을 때 가장자리에 뜨는 것: 할 일 꼬리표, 네 칸 상자, 동전, 네 지역 행복, 시계.
import { IDS, ISLANDS, goal, totalHappy, isBroken, placeOf, waysFrom } from '../engine.mjs';
import { DAY } from '../ko.mjs';
import { h, art, fill, goodsArt, countUp } from './dom.mjs';
import { planQuests, aimOf, allDone } from './quests.mjs';

export function createHud(ctx) {
  const id = ctx.me.island;
  const tag = h('aside', { id: 'tag', 'aria-live': 'polite' });
  const total = h('div', { id: 'total', title: '네 지역에서 행복해진 주민' });
  const clock = h('div', { id: 'clock' });
  const purseN = h('b', null, '0');
  const purse = h('div', { id: 'purse', title: '우리 동전' }, art('ui-coin', '', 'coin'), purseN);
  const crate = h('div', { id: 'crate' }, IDS.map((k) => h('div.bin', { 'data-slot': k, style: { '--isle': ISLANDS[k].color } })));
  const book = h('button', { id: 'book', type: 'button', onclick: () => ctx.explore().book() }, art('ui-stamps', ''), h('span', null, '수첩'));
  const go = h('button', { id: 'go', type: 'button', onclick: () => ctx.goAim() });
  const baton = h('div', { id: 'baton' });
  const finish = h('button', { id: 'finish', type: 'button', onclick: () => ctx.finishDay() }, '하루 마치기');
  const top = h('div', { id: 'top' }, total);
  const dockBar = h('div', { id: 'dockbar' }, purse, crate, book);
  document.getElementById('hud').replaceChildren(tag, top, dockBar, go, baton, finish);
  document.getElementById('stage').append(clock); // 섬에서도 종이 화면에서도 보인다

  let shownTotal = 0;
  let shownCoins = -1;

  function render() {
    const g = ctx.game();
    const step = ctx.step();
    const land = g.islands[id];
    const list = planQuests(g, id, step, ctx.known());
    const aim = ctx.away() ? null : aimOf(list);
    const done = allDone(list);
    const day = step.kind === 'day';
    const tour = ctx.explore()?.tour(); // 이웃 지역을 구경하는 동안에는 꼬리표가 구경거리로 바뀐다

    tag.style.setProperty('--isle', ISLANDS[tour?.to ?? id].color);
    fill(tag,
      h('header', null, h('small', null, tour ? '이웃 지역 구경' : `${ISLANDS[id].name}${isBroken(g, id) ? ' 구조 본부' : ''}`), h('b', null, tour ? ISLANDS[tour.to].name : day ? DAY[g.turn] : step.title)),
      h('ul', null, (tour?.list ?? list).map((q) => h('li', { class: `${q.done ? 'done' : ''}${aim?.id === q.id ? ' now' : ''}${q.optional ? ' opt' : ''}` },
        h('i', { 'aria-hidden': 'true' }), h('span', null, q.text), q.need > 1 ? h('em', null, `${q.count}/${q.need}`) : null))),
      tour ? null : done && !aim ? h('p.rest', null, ctx.solo ? '다 했어요! 하루를 마쳐요.' : '다 했어요! 다른 지역을 기다려요.') : null,
    );

    const sum = totalHappy(g);
    if (!total.firstChild) total.append(art('ui-heart', '', 'heart'), h('span', null, h('small', null, '네 지역의 행복'), h('strong', null, h('b', null, '0'), ` / ${goal()}`)), h('i.bar', null, h('u')));
    if (sum !== shownTotal) {
      countUp(total.querySelector('strong b'), sum, 700, shownTotal);
      shownTotal = sum;
    }
    total.querySelector('u').style.width = `${(sum / goal()) * 100}%`;

    const showCrate = day && g.step === 'turn';
    const stock = ctx.stock();
    dockBar.classList.toggle('only-book', !showCrate);
    dockBar.hidden = step.kind === 'tour';
    for (const k of IDS) {
      const el = crate.querySelector(`[data-slot="${k}"]`);
      const n = stock[k];
      const p = g.islands[k].product;
      const key = `${p.icon}${n}${isBroken(g, k)}`;
      if (el.dataset.key === key) continue;
      el.dataset.key = key;
      el.classList.toggle('on', n > 0);
      el.classList.toggle('stop', isBroken(g, k));
      fill(el, goodsArt(p, ''), h('span', null, p.name), n > 1 ? h('em', null, `×${n}`) : null);
    }
    crate.classList.toggle('full', land.residents.some((r) => r.met && !r.happy && r.needs.every((k) => stock[k] > 0))); // 지금 전할 수 있는 주민이 있다
    if (land.coins !== shownCoins) {
      if (shownCoins < 0) purseN.textContent = String(land.coins);
      else countUp(purseN, land.coins, 500, shownCoins);
      shownCoins = land.coins;
    }

    go.hidden = tour ? false : !aim?.target || ctx.away();
    if (tour) go.replaceChildren(art(tour.way.art, '', 'go-ride'), h('span', { title: `${tour.way.ride} 타고 돌아가기` }, '돌아가기'));
    if (aim) go.replaceChildren(h('span', null, { tour: '가 보기', meet: '만나러 가기', trade: `${waysFrom(id).find((w) => aim.target?.startsWith(`${w.spot}:`))?.ride ?? '배'} 타러 가기`, deliver: '전하러 가기', wait: '만나러 가기', build: '빈터로 가기', survey: '살피러 가기', letter: '글 쓰러 가기', lack: '게시판 가기', work: `${placeOf(land.product).name} 가기`, board: '게시판 가기', dock: '선착장 가기' }[aim.id] ?? '가기'), h('i', { 'aria-hidden': 'true' }));
    const n = ctx.friends();
    baton.hidden = n < 2 || !day;
    baton.replaceChildren(h('b', null, `${ctx.turnOf()}번`), h('span', null, '친구 차례'));
    finish.hidden = !(ctx.solo && ['day', 'meet', 'tour'].includes(step.kind)) || ctx.away();
    finish.textContent = day ? '하루 마치기' : '다음으로';
    finish.classList.toggle('main', done && !aim);
    return { list, aim, done };
  }

  function tickClock() {
    const t = ctx.timer();
    const left = t.paused ? t.left : t.endsAt - ctx.now();
    clock.hidden = ctx.solo;
    const s = Math.max(0, Math.ceil(left / 1000));
    clock.textContent = s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '마무리해요';
    clock.classList.toggle('late', s <= 0);
    clock.classList.toggle('pause', t.paused);
  }
  return { render, tickClock };
}
