// 걸음마다 아이가 실제로 쓴 시간. 이 기기에만 쌓이고(이름·번호 없음) 어디로도 보내지 않는다.
// 주소에 ?clock=1을 붙이면 왼쪽 아래에 보이고, 누르면 걸음마다 몇 분 걸렸는지 표가 열린다. 아이 화면에는 안 보인다(재촉하는 느낌이 들지 않게).
import { h, fill } from './dom.mjs';
import { sheet } from './dialog.mjs';

const KEY = 'happy-trade:time';
const IDLE = 60; // 이만큼(초) 아무것도 안 누르면 자리를 비운 것으로 보고 멈춘다
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const save = (t) => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* 저장이 막혀 있어도 게임은 된다 */ } };
const say = (s) => (s < 60 ? `${s}초` : `${Math.floor(s / 60)}분 ${s % 60}초`);

// 1초가 지났을 때 더할지: 화면이 보이고, 얼마 전에 손을 댔고, 놀이 중일 때만
export const counts = ({ hidden, still, page }) => !hidden && still < IDLE && page === 'play';
// 차시마다 { n, sum, steps: [[걸음 이름, 초]] }
export const table = (time, script) => [...new Set(script.map((s) => s.lesson))].map((n) => {
  const steps = script.filter((s) => s.lesson === n && time[s.id]).map((s) => [s.title, time[s.id], s.min]);
  return { n, sum: steps.reduce((a, s) => a + s[1], 0), steps };
}).filter((l) => l.steps.length);

export function startClock({ step, script, show }) {
  const time = load();
  let touched = Date.now();
  for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, () => { touched = Date.now(); }, { passive: true });
  const chip = show && h('button', { id: 'stopwatch', type: 'button', onclick: () => open() });
  if (chip) document.body.append(chip);
  const open = () => {
    const list = h('div.times', null, table(time, script).map((l) => h('section', null, h('h3', null, `${l.n}차시 · ${say(l.sum)}`), h('ul', null, l.steps.map(([name, s, min]) => h('li', null, h('span', null, name), h('b', null, say(s)), h('small', null, `계획 ${min}분`)))))));
    sheet('걸린 시간', h('div', null, list, h('button.sub', { type: 'button', onclick: () => { for (const k of Object.keys(time)) delete time[k]; save(time); fill(list, h('p', null, '지웠어요. 처음부터 다시 재요.')); } }, '지우고 다시 재기')));
  };
  setInterval(() => {
    const id = step()?.id;
    if (!id || !counts({ hidden: document.hidden, still: (Date.now() - touched) / 1000, page: document.body.dataset.page })) return;
    time[id] = (time[id] ?? 0) + 1;
    if (time[id] % 5 === 0) save(time);
    if (chip) chip.textContent = `⏱ ${say(time[id])} · 이번 차시 ${say(table(time, script).find((l) => l.n === step().lesson)?.sum ?? 0)}`;
  }, 1000);
}
