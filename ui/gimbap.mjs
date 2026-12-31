// 4차시 보고서를 쓰기 바로 전: 김밥 한 조각을 눌러 보며 재료마다 이름난 지역이 다르다는 것을 본다.
// 게임 속 네 마을에서 진짜 우리 식탁으로 건너가는 다리. 이어서 보고서의 '다른 지역에서 온 것' 칸을 쓴다.
// 확인한 곳(2026-12-30): 이천쌀은 지리적표시 12호(노컷뉴스 2025.7.29), 해남김은 국립수산물품질관리원 지리적표시 등록현황,
// 포항시금치는 전국 첫 지리적표시 시금치(매일신문 2015.1.9), 제주 당근은 전국 생산량의 60%(농협 제주본부, 노컷뉴스)
import { h } from './dom.mjs';
import { talk } from './dialog.mjs';
import { sound } from './sound.mjs';
import { koreaMap } from './koreamap.mjs';

export const GIMBAP = [
  { id: 'rice', name: '쌀밥', place: '경기도 이천', at: [127.44, 37.27, 'r'], town: '이천', say: '하얀 밥! 이천은 쌀로 이름난 곳이야.' },
  { id: 'laver', name: '김', place: '전라남도 해남', at: [126.6, 34.55, 'r'], town: '해남', say: '까만 김! 해남 바다에서 나는 김이 이름났어.' },
  { id: 'spinach', name: '시금치', place: '경상북도 포항', at: [129.36, 36.04, 'r'], town: '포항', say: '초록 시금치! 포항 바닷가에서 자란 시금치가 이름났대.' },
  { id: 'carrot', name: '당근', place: '제주도', at: [126.75, 33.45, 'r'], town: '제주', say: '주황 당근! 우리나라 당근의 절반 넘게 제주에서 자란대.' },
];

const COLOR = { rice: '#b98a3a', laver: '#2f4a3c', spinach: '#3d8b45', carrot: '#f07c1e' };
// 밥알은 늘 같은 자리에 놓는다(다시 그려도 흔들리지 않게)
const GRAINS = Array.from({ length: 96 }, (_, i) => {
  const [a, r] = [i * 2.4, 47 + ((i * 37) % 36)];
  return `<ellipse cx="${(100 + Math.cos(a) * r).toFixed(1)}" cy="${(100 + Math.sin(a) * r).toFixed(1)}" rx="5.6" ry="2.7" transform="rotate(${(i * 67) % 180} ${(100 + Math.cos(a) * r).toFixed(1)} ${(100 + Math.sin(a) * r).toFixed(1)})"/>`;
}).join('');
const PART = {
  laver: '<circle cx="100" cy="100" r="96" fill="#1d2c25"/><circle cx="100" cy="100" r="92.5" fill="none" stroke="#3f5a4a" stroke-width="2.4" stroke-dasharray="9 6 3 7"/>',
  rice: `<circle cx="100" cy="100" r="88" fill="#f4eedd"/><g fill="#fffdf6" stroke="#ddd2b6" stroke-width="1">${GRAINS}</g>`,
  spinach: '<g stroke="#1f5a2c" stroke-width="1.6"><path d="M58 104c-8-14 4-30 18-28 6-9 22-7 24 4 9 4 9 17 1 21-3 11-17 15-25 8-8 5-16 2-18-5z" fill="#3d8b45"/><path d="M64 100c8-6 15-6 23-2M74 84c4 7 11 10 19 8M80 106c1-8 6-13 14-15" fill="none" stroke="#8fce86" stroke-width="2.2" stroke-linecap="round"/></g>',
  carrot: '<g stroke="#b9530f" stroke-width="1.6"><rect x="104" y="98" width="17" height="34" rx="4" fill="#f58a2c" transform="rotate(-9 112 115)"/><rect x="122" y="96" width="15" height="33" rx="4" fill="#ff9d42" transform="rotate(5 130 112)"/><path d="M110 104l-1 18M129 102l2 18" stroke="#ffc384" stroke-width="2.4" stroke-linecap="round"/></g>',
};
// 지역을 묻지 않는 속재료(단무지, 달걀, 햄)
const REST = '<g stroke-width="1.6"><rect x="104" y="62" width="33" height="29" rx="5" fill="#ffd93f" stroke="#c99a08"/><rect x="66" y="116" width="34" height="19" rx="5" fill="#ffe88f" stroke="#d3ae3c" transform="rotate(7 83 125)"/><rect x="92" y="136" width="30" height="15" rx="4" fill="#f3a3a0" stroke="#c0615f" transform="rotate(-5 107 143)"/></g>';

const INSIDE = ['spinach', 'carrot'];
const BIG = (parts) => `<g transform="translate(100 104) scale(1.55) translate(-100 -106)">${parts}</g>`; // 속재료는 손가락으로 누를 만큼 크게

const roll = (found) => {
  const pic = h('div.roll');
  pic.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="김밥 한 조각">${['laver', 'rice', 'spinach', 'carrot'].map((id) => `<g class="part${found.at(-1) === id ? ' pop' : ''}${found.includes(id) ? ' on' : ''}" data-part="${id}">${INSIDE.includes(id) ? BIG(PART[id]) : PART[id]}</g>${id === 'rice' ? BIG(REST) : ''}`).join('')}</svg>`; // 위에 적어 둔 그림뿐이다
  // 그림을 눌러도 같은 이름의 단추를 누른 것과 같다
  pic.addEventListener('click', (e) => {
    const name = GIMBAP.find((x) => x.id === e.target.closest('[data-part]')?.dataset.part)?.name;
    [...pic.closest('.talk').querySelectorAll('.talk-choices .pick')].find((b) => b.textContent === name)?.click();
  });
  return pic;
};

export async function gimbap(who, stale = () => false) {
  const found = [];
  const map = koreaMap(); // 찾을 때마다 지도에 그 고장이 꽂힌다
  while (!stale()) {
    const last = GIMBAP.find((x) => x.id === found.at(-1));
    const done = found.length === GIMBAP.length;
    const pick = await talk({
      who, wide: true, close: false, lock: 300,
      text: last?.say ?? '촌장님, 보고서를 쓰기 전에 김밥 한 조각을 들여다볼까? 재료마다 이름난 곳이 따로 있대. 하나씩 눌러 봐!',
      body: h('div.gimbap', null, roll(found), map.el, h('ul', null, GIMBAP.map((x) => h('li', { class: found.includes(x.id) ? 'on' : '' }, h('span', null, x.name), h('b', null, found.includes(x.id) ? x.place : '?'))))),
      choices: done ? [{ label: '다 찾았다!', value: 'done', tone: 'main', me: '' }] : GIMBAP.filter((x) => !found.includes(x.id)).map((x) => ({ label: x.name, value: x.id, me: '' })),
    });
    if (!pick || pick === 'done') break;
    found.push(pick);
    const got = GIMBAP.find((x) => x.id === pick);
    map.pin(got.at, COLOR[pick], got.town, 0);
    sound(found.length === GIMBAP.length ? 'great' : 'hit', found.length === GIMBAP.length ? 0 : found.length);
  }
  if (stale()) return;
  await talk({ who, wide: true, close: false, lock: 300, text: '김밥 한 조각에 네 지역이 들어 있었네! 우리 집 먹을거리는 어디에서 왔을까? 포장지에서 지역 이름을 찾아봐. ‘국내산’이라고만 적혀 있으면 만든 곳 주소를 보면 돼.', choices: [{ label: '나도 찾아볼래!', value: true, tone: 'main' }] });
}
