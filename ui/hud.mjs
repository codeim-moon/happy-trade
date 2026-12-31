// 우리 지역을 걸을 때 가장자리에 뜨는 것: 할 일 꼬리표, 네 칸 상자, 동전, 웃은 우리 주민 여덟 칸, 시계.
import { IDS, ISLANDS, heartsOf, isBroken, placeOf, waysFrom } from '../engine.mjs';
import { STEP } from '../lesson.mjs';
import { DAY } from '../ko.mjs';
import { h, art, fill, goodsArt, countUp } from './dom.mjs';
import { planQuests, aimOf, allDone } from './quests.mjs';
import { aimToday, dayDots, folk, pathDots, pathOf, strip, thump } from './goal.mjs';

export function createHud(ctx) {
  const id = ctx.me.island;
  const tag = h('aside', { id: 'tag', 'aria-live': 'polite' });
  const total = h('div', { id: 'total', title: '우리 마을에서 웃은 주민' });
  const today = h('p.today'); // 목표 띠. 도장이 찍히는 동안 새로 만들어지지 않게 하나를 계속 쓴다
  const clock = h('div', { id: 'clock' });
  const purseN = h('b', null, '0');
  const purse = h('div', { id: 'purse', title: '우리 동전' }, art('ui-coin', '', 'coin'), purseN);
  const crate = h('div', { id: 'crate' }, IDS.map((k) => h('div.bin', { 'data-slot': k, style: { '--isle': ISLANDS[k].color } })));
  const book = h('button', { id: 'book', type: 'button', onclick: () => ctx.explore().book() }, art('ui-stamps', ''), h('span', null, '수첩'));
  const inviteN = h('em');
  const invite = h('button', { id: 'invite', type: 'button', onclick: () => ctx.invite().press() }, art('ui-balloon', ''), h('span', null, '초대'), inviteN);
  const go = h('button', { id: 'go', type: 'button', onclick: () => ctx.goAim() });
  const baton = h('div', { id: 'baton' });
  const finish = h('button', { id: 'finish', type: 'button', onclick: () => ctx.finishDay() }, '하루 마치기');
  const top = h('div', { id: 'top' }, total);
  const dockBar = h('div', { id: 'dockbar' }, purse, crate, book, invite);
  document.getElementById('hud').replaceChildren(tag, top, dockBar, go, baton, finish);
  document.getElementById('stage').append(clock); // 섬에서도 종이 화면에서도 보인다

  let shownTotal = 0;
  let shownCoins = -1;
  let shownFolk = ''; // 주민마다 받은 하트(안 웃었으면 0)
  let shownBar = '';

  function render() {
    const g = ctx.game();
    const step = ctx.step();
    const land = g.islands[id];
    const list = planQuests(g, id, step, ctx.known());
    const aim = ctx.away() ? null : aimOf(list);
    const done = allDone(list);
    const day = step.kind === 'day';
    const tour = ctx.explore()?.tour(); // 이웃 지역을 구경하는 동안에는 꼬리표가 구경거리로 바뀐다

    // 목표 띠: 하루에는 오늘 웃게 할 주민 수, 목표를 세울 수 없는 날과 둘러보는 걸음에는 할 일이 몇 가지 가운데 몇 번째인지
    const aimed = day ? aimToday(g, id, ctx.local().aim) : null;
    if (aimed) ctx.local().aim = aimed.n;
    const must = list.filter((q) => !q.optional);
    const bar = tour ? null : aimed?.n ? { label: '오늘 목표', what: `주민 ${aimed.n}명`, ...aimed } : must.length > 1 ? { label: '할 일', n: must.length, got: must.filter((q) => q.done).length } : null;
    if (bar && JSON.stringify(bar) !== shownBar) {
      const fresh = !!bar.what && bar.got >= bar.n && !ctx.local().sealed; // 도장은 그날 한 번만 쾅 찍힌다
      if (fresh) ctx.local().sealed = true;
      strip(today, bar, fresh);
      shownBar = JSON.stringify(bar);
    }

    tag.style.setProperty('--isle', ISLANDS[tour?.to ?? id].color);
    fill(tag,
      h('header', null, h('small', null, tour ? '이웃 지역 구경' : `${ISLANDS[id].name}${isBroken(g, id) ? ' 구조 본부' : ''}`), h('b', null, tour ? ISLANDS[tour.to].name : day ? DAY[g.turn] : step.title),
        tour ? null : day ? dayDots(g.turn) : pathDots(pathOf({ worlds: [{ game: g }] }, STEP[step.id]?.index ?? -1))),
      bar ? today : null,
      h('ul', null, [tour ? tour.list.find((q) => !q.done) : aim].filter(Boolean).map((q) => h('li.now', null, // 지금 할 일 하나만
        h('i', { 'aria-hidden': 'true' }), h('span', null, q.text), q.need > 1 ? h('em', null, `${q.count}/${q.need}`) : null))),
      tour ? null : done && !aim ? h('p.rest', null, ctx.solo ? (day ? '다 했어요! 하루를 마쳐요.' : '다 했어요! 다음으로 가요.') : '다 했어요! 다른 지역을 기다려요.') : null,
    );

    // 큰 목표는 우리 주민 여덟 명이 모두 웃는 것이다. 하트는 그 안에서 더 채운다(비싼 것만 사면 하트는 많아도 웃는 주민이 준다)
    if (!total.firstChild) total.append(h('span', null, h('small', null, '웃은 우리 주민'), h('strong', null, h('b', null, '0'), `/${land.residents.length}명`)), h('span.folkbox'), h('em', null, art('ui-heart', '', 'heart'), '하트 ', h('b', null, '0'), '개'));
    const smiles = land.residents.map((r) => (r.happy ? r.joy ?? 1 : 0)).join('');
    if (smiles !== shownFolk) {
      const row = folk(land);
      total.querySelector('.folkbox').replaceChildren(row);
      if (shownFolk) [...row.children].forEach((el, i) => smiles[i] !== '0' && shownFolk[i] === '0' && thump(el)); // 방금 웃은 주민의 칸이 딱 켜진다
      shownFolk = smiles;
      total.querySelector('strong b').textContent = String(land.happy);
      total.classList.toggle('full', land.happy >= land.residents.length);
    }
    const hearts = heartsOf(land);
    if (hearts !== shownTotal) {
      countUp(total.querySelector('em b'), hearts, 700, shownTotal);
      shownTotal = hearts;
    }

    const showCrate = day && g.step === 'turn';
    const stock = ctx.stock();
    dockBar.classList.toggle('only-book', !showCrate);
    dockBar.hidden = step.kind === 'tour';
    for (const k of IDS) {
      const el = crate.querySelector(`[data-slot="${k}"]`);
      const n = stock[k];
      const p = g.islands[k].product;
      const key = `${p.icon}${n}${isBroken(g, k)}${!!ctx.local().quake}`;
      if (el.dataset.key === key) continue;
      el.dataset.key = key;
      el.classList.toggle('on', n > 0);
      el.classList.toggle('stop', isBroken(g, k) && (!g.plain || step.id !== 'day5' || !!ctx.local().quake)); // 찾아가서 알기 전에는 표시하지 않는다
      fill(el, goodsArt(p, ''), h('span', null, p.name), n > 1 ? h('em', null, `×${n}`) : null);
    }
    crate.classList.toggle('full', land.residents.some((r) => r.met && !r.happy && r.needs.every((k) => stock[k] > 0))); // 지금 전할 수 있는 주민이 있다
    if (land.coins !== shownCoins) {
      if (shownCoins < 0) purseN.textContent = String(land.coins);
      else countUp(purseN, land.coins, 500, shownCoins);
      shownCoins = land.coins;
    }

    go.hidden = tour ? false : !aim?.target || ctx.away() || (!!ctx.guide() && !ctx.guide().told(aim)); // 두리가 이끌어 주므로, 가다가 멈췄을 때만 보인다
    go.dataset.to = aim?.target ?? '';
    if (tour) go.replaceChildren(art(tour.way.art, '', 'go-ride'), h('span', { title: `${tour.way.ride} 타고 돌아가기` }, '돌아가기'));
    if (aim) go.replaceChildren(h('span', null, { tour: '가 보기', meet: '만나러 가기', sell: '손님 만나러 가기', trade: `${waysFrom(id).find((w) => aim.target?.startsWith(`${w.spot}:`))?.ride ?? '배'} 타러 가기`, deliver: '전하러 가기', wait: '만나러 가기', build: '빈터로 가기', survey: '살피러 가기', letter: '글 쓰러 가기', lack: '게시판 가기', quake: '찾아가 보기', work: `${placeOf(land.product).name} 가기`, board: '게시판 가기', dock: '선착장 가기' }[aim.id] ?? '가기'), h('i', { 'aria-hidden': 'true' }));
    const n = ctx.friends();
    baton.hidden = n < 2 || !day;
    baton.replaceChildren(h('b', null, `${ctx.turnOf()}번`), h('span', null, '친구 차례'));
    const letters = ctx.invite()?.waiting() ?? 0;
    invite.hidden = !ctx.invite()?.shown() || !!ctx.away();
    inviteN.hidden = !letters;
    inviteN.textContent = String(letters);
    finish.hidden = !(ctx.solo ? ['day', 'meet', 'tour'].includes(step.kind) : day && done && !aim) || ctx.away(); // 반에서는 다 한 다음에 하루를 돌아보기만 한다. 넘기는 것은 선생님
    finish.textContent = !ctx.solo ? '하루 돌아보기' : day ? '하루 마치기' : '다음으로';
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
