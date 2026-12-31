// 하루 결과 보고서: '하루 마치기'를 누르면 그날 한 일을 한 장으로 돌아본다. 오늘 목표를 이뤘나 → 누가 웃었나 → 무엇을 주고받았나 → 동전은 어떻게 됐나.
// 숫자는 모두 규칙(engine.mjs)의 그날 상태에서 읽는다.
import { IDS, ISLANDS, goal, gradeName, others, placeOf, totalHappy } from '../engine.mjs';
import { DAY, josa } from '../ko.mjs';
import { h, art, countUp, face, goodsArt } from './dom.mjs';
import { closeDialog, sheet } from './dialog.mjs';
import { dayTop, shortWord } from './goal.mjs';

// 그날의 한마디: 동전과 기쁨을 함께 돌아보게 한다. 잘했다 못했다가 아니라 무엇이 달라졌는지 말한다
function word(g, land, smiles, bought, { pickWhy: why, only } = {}) {
  if (!g.trade) return '열심히 다녔는데 활짝 웃은 주민이 없어요. 내일은 어떻게 할까요?'; // 답은 다음 걸음(why1)에서 아이가 고른다
  if (g.quake && !g.quake.fixed) return `${josa(ISLANDS[g.quake.island].name, '이')} 멈춰서 구할 수 없는 것이 있었어요.`;
  const kinds = bought.map((k) => land.grade[k] ?? 1);
  // 고른 까닭을 말한 날에는 그 말을 그대로 읽어 주고, 그래서 어떻게 되었는지를 붙인다. 어느 값을 골랐든 칭찬은 똑같다(가운데 값이 합리적이라고 읽히지 않게)
  if (smiles.length && bought.length && why) {
    const then = only ? '동전이 모자라면 이렇게 하나를 골라야 해요.'
      : kinds.every((n) => n === 1) ? '동전을 아꼈고, 하트는 조금 적게 받았어요.'
      : kinds.some((n) => n === 3) ? '하트를 많이 받았고, 동전도 많이 썼어요.' : '하트도 더 받고, 동전도 조금 남겼어요.';
    return `“${why}” 골랐어요. ${then}${g.turn === 3 ? ' 이렇게 까닭을 말할 수 있으면 합리적 선택이에요!' : ''}`;
  }
  if (smiles.length && kinds.every((n) => n === 1)) return '값싼 것을 골라 동전을 아꼈어요. 하트는 조금 적게 받았어요.';
  if (smiles.length && kinds.some((n) => n === 3)) return land.coins < 2 ? '가장 좋은 것을 골라 크게 기뻐했지만, 동전이 거의 안 남았어요.' : '가장 좋은 것을 골라 주민이 크게 기뻐했어요. 동전도 많이 썼어요.';
  if (smiles.length) return '값과 하트를 비교해 골랐어요. 왜 그것을 골랐는지 까닭을 말할 수 있으면 합리적 선택이에요!';
  if (land.happy === land.residents.length) return `우리 주민 ${land.happy}명이 모두 웃고 있어요. 다 채웠어요!`; // 다 채운 날에 '내일은'을 묻지 않는다
  return '오늘은 웃은 주민이 없었어요. 내일은 누구의 부탁부터 들어줄까요?';
}

export function dayReport(ctx) {
  const g = ctx.game();
  const id = ctx.me.island;
  const land = g.islands[id];
  const smiles = land.residents.filter((r) => r.happy === g.turn);
  const bought = others(id).filter((k) => land.bought[k] > 0);
  const guests = others(id).filter((k) => land.served[k] > 0);
  // 1차시에 못 지은 것은 이웃 마을에 있다. 처음 구해 온 날 그 이음을 짚어 준다
  const got = g.turn === 2 && g.towns?.[id] && bought.length ? g.islands[bought[0]].product : null;
  const filled = got && `${josa(placeOf(got).name, '은')} 못 지었지만, ${ISLANDS[bought[0]].name}의 ${josa(got.name, got.as === 'person' ? '과' : '을')} ${got.as === 'person' ? '만났어요' : '구해 왔어요'}. 못 지은 것을 교류로 채웠어요!`;
  const paid = land.paid ?? 0;
  const dawn = land.dawn ?? 0;
  const earned = land.coins - dawn + paid;
  const nums = [];
  const num = (n) => { const el = h('b', null, '0'); nums.push([el, n]); return el; };
  const row = (label, sign, n, cls = '') => h('li', { class: cls }, h('span', null, label), h('em', null, sign, num(n)), art('ui-coin', '', 'coin'));
  return new Promise((done) => {
    let ok = false;
    const body = h('div.dayreport', { style: { '--isle': ISLANDS[id].color } },
      dayTop(g, id, ctx.local().aim),
      h('section', null, h('h3', null, '오늘 웃은 주민'), smiles.length
        ? h('div.smiles', null, smiles.map((r, i) => h('figure', { style: { '--i': i } }, face(r.type, true, r.name), h('figcaption', null, r.name, g.trade ? h('small', null, '♥'.repeat(r.joy ?? 1)) : null))))
        : h('p', null, '아직 없어요'), h('p.sum4', null, '네 마을이 함께 ', num(totalHappy(g)), `명 / ${goal()}명`)),
      h('section', null, h('h3', null, '주고받은 것'), g.trade
        ? h('ul.swap', null, h('li', null, h('small', null, '보낸 것'), guests.length ? guests.map((k) => h('span', null, goodsArt(land.product, ''), `${ISLANDS[k].name}에 ${land.served[k]}`)) : '없어요'),
          h('li', null, h('small', null, '구해 온 것'), bought.length ? bought.map((k) => h('span', null, goodsArt(g.islands[k].product, ''), `${gradeName(g.islands[k].product, land.grade[k] ?? 1)} ${land.bought[k]}`)) : '없어요'))
        : h('p', null, '오늘은 이웃 마을과 주고받지 못했어요')),
      h('section', null, h('h3', null, '우리 동전'), h('ul.ledger', null, row('아침에', '', dawn), row('번 동전', '+', earned, 'plus'), row('쓴 동전', '−', paid, 'minus'), row('남은 동전', '', land.coins, 'total'))),
      h('footer', null, h('p', null, shortWord(g, id, ctx.local().aim) || filled || word(g, land, smiles, bought, ctx.local())), h('button.main', { type: 'button', onclick: () => { ok = true; closeDialog(); } }, ctx.solo ? '하루 마치기' : '다 봤어요')));
    sheet(`${DAY[g.turn]} 결과 보고서`, body, { cls: 'reportsheet', onClose: () => done(ok) });
    setTimeout(() => nums.forEach(([el, n]) => countUp(el, n, 700)), 250);
  });
}
