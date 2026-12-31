// 움직이는 컷 만화. 컷(comics.mjs)을 받아 하나씩 톡 나타나게 그린다. 누르면 바로 다음 컷, 다 보면 '다시 보기'.
// 사람은 우리 3D 인물을 찍은 fig-*.webp, 배경과 접시는 아래의 SVG다. 크기는 comic.css가 컷 칸에 맞춘다.
import { h, art, calm } from './dom.mjs';
import { sound } from './sound.mjs';

const STEP = 220; // 사람 하나가 나오는 사이(ms). 숫자도 함께 하나씩 오른다
const uri = (w, hh, body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}">${body}</svg>`)}`;

// ── 배경 ──
const fade = (id, ...stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const cloud = (x, y, s, o = 0.9) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><ellipse cx="0" cy="0" rx="26" ry="9"/><circle cx="-9" cy="-6" r="9"/><circle cx="5" cy="-9" r="12"/><circle cx="16" cy="-3" r="7"/></g>`;
const tree = (x, y, s, c = '#6fae62') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2.5" y="-14" width="5" height="15" rx="2" fill="#9a6b42"/><circle cx="0" cy="-24" r="13" fill="${c}"/><circle cx="-8" cy="-17" r="8.5" fill="${c}"/><circle cx="8" cy="-17" r="8.5" fill="${c}"/><circle cx="-4" cy="-28" r="5" fill="#fff" opacity=".18"/></g>`;
const tuft = (x, y, c = '#fff') => `<circle cx="${x}" cy="${y}" r="2" fill="${c}"/><circle cx="${x + 3.4}" cy="${y + 1}" r="2" fill="${c}"/><circle cx="${x + 1.7}" cy="${y - 2}" r="2" fill="${c}"/><circle cx="${x + 1.7}" cy="${y}" r="1.4" fill="#f8c845"/>`;
const hills = (sky, far, mid, ground, more = '') => `<defs>${fade('s', ...sky)}${fade('g', ...ground)}</defs><rect width="300" height="200" fill="url(#s)"/>${cloud(58, 34, 1)}${cloud(226, 48, 0.8, 0.75)}<path d="M0 122 Q52 84 112 112 T232 100 T300 112 V200 H0Z" fill="${far}"/><path d="M0 138 Q74 108 150 130 T300 126 V200 H0Z" fill="${mid}"/>${tree(24, 138, 0.8)}${tree(278, 134, 0.95)}${tree(254, 132, 0.62, '#7fbb70')}<path d="M0 150 Q150 136 300 150 V200 H0Z" fill="url(#g)"/>${more}`;
const DAYLIGHT = [['#a9dcf3', '#e9f7f4'], '#b7dfae', '#9fd08c', ['#93cb79', '#79b563']];
const BACK = {
  town: hills(...DAYLIGHT, `<path d="M118 200 Q140 168 134 146 L164 146 Q176 170 196 200Z" fill="#ecd7aa"/>${tuft(38, 172)}${tuft(250, 178)}${tuft(222, 164, '#ffd6e0')}`),
  dusk: hills(['#ffc98a', '#fff0cf'], '#cfcf97', '#b3c07c', ['#a5be71', '#8aa85c'], `<circle cx="150" cy="104" r="0"/>${tuft(44, 174)}${tuft(246, 176, '#ffe2c4')}`),
  quake: hills(['#c3ccd2', '#ece7dc'], '#b5bfa2', '#a2b18b', ['#a9ad83', '#8d9169'], '<path d="M126 200 L138 180 L130 168 L146 154 L142 146 L152 146 L156 156 L144 169 L153 181 L142 200Z" fill="#6d5a44"/><path d="M138 180 L112 186 M144 169 L176 174" stroke="#6d5a44" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  night: hills(['#2c4470', '#8fa9c9'], '#5d8579', '#4c7566', ['#4b7a5c', '#386047'], `<rect width="300" height="200" fill="#1d2f58" opacity=".22"/><path d="M252 18 a17 17 0 1 0 14 28 a14 14 0 0 1 -14 -28Z" fill="#ffe9a8"/><g fill="#fff6d6"><circle cx="30" cy="20" r="2"/><circle cx="96" cy="14" r="1.6"/><circle cx="128" cy="40" r="2"/><circle cx="178" cy="18" r="1.8"/><circle cx="206" cy="52" r="1.6"/><circle cx="18" cy="58" r="1.6"/></g>`),
  rain: hills(['#8fa3b0', '#cfd9dc'], '#93b59a', '#82a985', ['#7fae72', '#668f5e'], `<g stroke="#eaf4f8" stroke-width="2.4" stroke-linecap="round" opacity=".75">${Array.from({ length: 34 }, (_, i) => `<path d="M${(i * 53) % 300} ${(i * 37) % 150} l-5 14"/>`).join('')}</g>`),
  broken: hills(['#b9c9d3', '#ece7dc'], '#b5bfa2', '#a2b18b', ['#a5b081', '#8b966a'], '<path d="M0 164 Q60 158 122 158 L112 172 L126 182 L116 200 H0Z" fill="#d9c095"/><path d="M300 164 Q240 158 184 158 L176 170 L190 184 L180 200 H300Z" fill="#d9c095"/><path d="M122 158 L112 172 L126 182 L116 200 H180 L190 184 L176 170 L184 158Z" fill="#5f4d3a"/><path d="M8 184 Q60 178 104 178 M292 184 Q240 178 200 178" stroke="#f3e6c8" stroke-width="3.4" stroke-dasharray="18 13" fill="none" stroke-linecap="round"/><g transform="translate(150 138) scale(1.35)"><path d="M-24 0 V22 M24 0 V22" stroke="#8a5a30" stroke-width="5" stroke-linecap="round"/><rect x="-34" y="-10" width="68" height="14" rx="3" fill="#fff6e2"/><path d="M-30 4 l10 -14 h10 l-10 14Z M-8 4 l10 -14 h10 l-10 14Z M14 4 l10 -14 h10 l-10 14Z" fill="#e46a56"/></g>'),
  road: hills(...DAYLIGHT, '<path d="M0 164 Q150 152 300 164 V200 H0Z" fill="#d9c095"/><path d="M0 164 Q150 152 300 164" stroke="#c2a677" stroke-width="3" fill="none"/><path d="M10 184 Q150 174 290 184" stroke="#f3e6c8" stroke-width="3.4" stroke-dasharray="18 13" fill="none" stroke-linecap="round"/>'),
  yard: hills(...DAYLIGHT, '<g transform="translate(-6 60)"><rect x="8" y="34" width="86" height="60" rx="4" fill="#fbeed3"/><path d="M0 38 L50 4 L104 38Z" fill="#d9694a"/><path d="M0 38 L50 4 L56 8 L10 38Z" fill="#e98a68"/><rect x="40" y="56" width="24" height="38" rx="4" fill="#a8703f"/><circle cx="59" cy="77" r="1.8" fill="#f8c845"/><rect x="72" y="50" width="16" height="16" rx="3" fill="#bfe6f3" stroke="#a8703f" stroke-width="3"/></g><g fill="#e9cfa0" stroke="#c9a873" stroke-width="1.5"><rect x="112" y="128" width="190" height="6" rx="3"/><rect x="112" y="140" width="190" height="6" rx="3"/><rect x="124" y="120" width="8" height="34" rx="3"/><rect x="166" y="120" width="8" height="34" rx="3"/><rect x="208" y="120" width="8" height="34" rx="3"/><rect x="250" y="120" width="8" height="34" rx="3"/></g>'),
  field: `<defs>${fade('s', '#a9dcf3', '#edf8f3')}${fade('g', '#ecd2a0', '#dcb981')}</defs><rect width="300" height="200" fill="url(#s)"/>${cloud(48, 30, 0.95)}${cloud(250, 42, 0.8)}<path d="M0 132 Q80 118 150 128 T300 124 V200 H0Z" fill="#9fd08c"/><g transform="translate(150 66)"><rect x="-74" y="8" width="148" height="62" rx="4" fill="#fdf1d8"/><rect x="-80" y="0" width="160" height="12" rx="4" fill="#d9694a"/><rect x="-22" y="-18" width="44" height="88" rx="4" fill="#fff8ea"/><path d="M-28 -16 L0 -34 L28 -16Z" fill="#d9694a"/><circle cx="0" cy="-2" r="9" fill="#fff" stroke="#a8703f" stroke-width="2.4"/><path d="M0 -7 V-2 H4" stroke="#6b3f1d" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="-9" y="42" width="18" height="28" rx="3" fill="#a8703f"/><g fill="#bfe6f3" stroke="#e2c79a" stroke-width="2"><rect x="-64" y="22" width="14" height="14" rx="2"/><rect x="-43" y="22" width="14" height="14" rx="2"/><rect x="29" y="22" width="14" height="14" rx="2"/><rect x="50" y="22" width="14" height="14" rx="2"/><rect x="-64" y="44" width="14" height="14" rx="2"/><rect x="-43" y="44" width="14" height="14" rx="2"/><rect x="29" y="44" width="14" height="14" rx="2"/><rect x="50" y="44" width="14" height="14" rx="2"/></g></g>${tree(18, 140, 0.95)}${tree(284, 138, 0.9)}<path d="M0 142 Q150 132 300 142 V200 H0Z" fill="url(#g)"/><path d="M-10 168 Q150 152 310 168 M-10 190 Q150 174 310 190" stroke="#fff8ea" stroke-width="3.2" fill="none" opacity=".85"/>`,
  shop: `<defs>${fade('w', '#f8e2b8', '#efcf98')}${fade('f', '#c98f56', '#a8703f')}</defs><rect width="300" height="200" fill="url(#w)"/><g stroke="#e2bd82" stroke-width="2"><path d="M50 0 V200 M100 0 V200 M150 0 V200 M200 0 V200 M250 0 V200"/></g><g><rect x="14" y="74" width="74" height="7" rx="3" fill="#a8703f"/><rect x="212" y="74" width="74" height="7" rx="3" fill="#a8703f"/><rect x="20" y="54" width="15" height="20" rx="3" fill="#7fb7a4"/><rect x="39" y="58" width="18" height="16" rx="3" fill="#e98a68"/><circle cx="71" cy="65" r="9" fill="#f8c845"/><rect x="218" y="56" width="19" height="18" rx="3" fill="#d98ba0"/><rect x="242" y="50" width="13" height="24" rx="4" fill="#7fa8d9"/><rect x="260" y="58" width="19" height="16" rx="3" fill="#a5be71"/></g><rect y="160" width="300" height="40" fill="url(#f)"/><g>${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 30} 0 H${i * 30 + 30} V26 A15 13 0 0 1 ${i * 30} 26Z" fill="${i % 2 ? '#fff6e2' : '#e46a56'}"/>`).join('')}<rect width="300" height="7" fill="#7b4d28" opacity=".3"/></g>`,
  work: `<defs>${fade('w', '#f9e8c6', '#f1d6a5')}${fade('f', '#cf985f', '#b57c48')}</defs><rect width="300" height="200" fill="url(#w)"/><g transform="translate(110 26)"><rect width="80" height="62" rx="8" fill="#a8703f"/><rect x="6" y="6" width="68" height="50" rx="4" fill="#bfe6f3"/><path d="M6 44 Q30 30 74 42 V52 Q74 56 70 56 H10 Q6 56 6 52Z" fill="#9fd08c"/><path d="M40 6 V56 M6 31 H74" stroke="#a8703f" stroke-width="4"/></g><g><rect x="14" y="82" width="66" height="7" rx="3" fill="#a8703f"/><rect x="22" y="62" width="20" height="20" rx="3" fill="#d6a26a"/><rect x="47" y="56" width="24" height="26" rx="3" fill="#c98f56"/><rect x="222" y="82" width="66" height="7" rx="3" fill="#a8703f"/><rect x="230" y="58" width="22" height="24" rx="3" fill="#c98f56"/><circle cx="268" cy="71" r="11" fill="#e98a68"/></g><rect y="150" width="300" height="50" fill="url(#f)"/><path d="M0 150 H300 M0 172 H300" stroke="#9c6a3c" stroke-width="2.4" opacity=".7"/><path d="M60 150 V172 M170 150 V172 M250 150 V172 M110 172 V200 M220 172 V200" stroke="#9c6a3c" stroke-width="2" opacity=".5"/>`,
  sea: `<defs>${fade('s', '#a9dcf3', '#edf8f3')}${fade('q', '#6cc4d2', '#3a9fb5')}${fade('f', '#cf985f', '#a8703f')}</defs><rect width="300" height="200" fill="url(#s)"/>${cloud(70, 34, 1)}${cloud(236, 26, 0.8)}<path d="M188 104 Q212 78 238 88 T292 104Z" fill="#8cc58a"/>${tree(222, 96, 0.5)}<rect y="102" width="300" height="98" fill="url(#q)"/><g stroke="#fff" stroke-width="2.6" fill="none" opacity=".6" stroke-linecap="round"><path d="M20 120 q8 -5 16 0 t16 0"/><path d="M214 122 q8 -5 16 0 t16 0"/><path d="M116 134 q8 -5 16 0 t16 0"/></g><path d="M0 170 H300 V200 H0Z" fill="url(#f)"/><path d="M0 170 H300" stroke="#e0b27c" stroke-width="4"/><path d="M50 172 V200 M100 172 V200 M150 172 V200 M200 172 V200 M250 172 V200" stroke="#8a5a30" stroke-width="2.4" opacity=".6"/>`,
};

// 귤을 얹을 접시와 작은 탁자, 지진 때 몸을 지키는 세 가지 모습. 다른 물건은 모두 art/의 그림이다
const DRAW = {
  desk: [120, 80, '<g transform="translate(60 52)"><rect x="-9" y="8" width="18" height="17" rx="7" fill="#e2553f"/><circle r="11" fill="#f6cfa6"/><path d="M-11 -2 A11 11 0 0 1 11 -2 Q0 -7 -11 -2Z" fill="#5a3a22"/><circle cx="-4" cy="2" r="1.3" fill="#3b2412"/><circle cx="4" cy="2" r="1.3" fill="#3b2412"/></g><path d="M50 62 L47 44 M70 62 L73 44" stroke="#f6cfa6" stroke-width="5" stroke-linecap="round"/><rect x="14" y="22" width="92" height="11" rx="4" fill="#c98f56"/><rect x="14" y="22" width="92" height="5" rx="2.5" fill="#e0b27c"/><path d="M22 33 V78 M98 33 V78" stroke="#8a5a30" stroke-width="7" stroke-linecap="round"/><path d="M6 12 l6 5 -6 5 M114 12 l-6 5 6 5" stroke="#d9694a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
  stairs: [120, 80, '<path d="M8 78 V24 H38 V38 H62 V52 H86 V66 H112 V78Z" fill="#dcc08d"/><path d="M8 24 H38 M38 38 H62 M62 52 H86 M86 66 H112" stroke="#b98b52" stroke-width="4" stroke-linecap="round"/><g transform="translate(50 14)"><rect x="-9" y="8" width="18" height="17" rx="7" fill="#4f9a5b"/><circle r="11" fill="#f6cfa6"/><path d="M-11 -2 A11 11 0 0 1 11 -2 Q0 -7 -11 -2Z" fill="#5a3a22"/><circle cx="-4" cy="2" r="1.3" fill="#3b2412"/><circle cx="4" cy="2" r="1.3" fill="#3b2412"/></g><path d="M78 24 L100 44 M100 44 l-2 -9 M100 44 l-9 -1" stroke="#d9694a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
  wide: [120, 80, '<path d="M0 64 Q60 54 120 64 V80 H0Z" fill="#9fd08c"/><rect x="4" y="22" width="24" height="42" rx="3" fill="#e8d3ae"/><g fill="#8fb9c9"><rect x="9" y="28" width="5" height="6"/><rect x="18" y="28" width="5" height="6"/><rect x="9" y="40" width="5" height="6"/><rect x="18" y="40" width="5" height="6"/></g><g transform="translate(82 40)"><rect x="-9" y="8" width="18" height="17" rx="7" fill="#3f8fb8"/><circle r="11" fill="#f6cfa6"/><path d="M-11 -2 A11 11 0 0 1 11 -2 Q0 -7 -11 -2Z" fill="#5a3a22"/><circle cx="-4" cy="2" r="1.3" fill="#3b2412"/><circle cx="4" cy="2" r="1.3" fill="#3b2412"/></g><path d="M36 44 H58 M58 44 l-7 -6 M58 44 l-7 6" stroke="#d9694a" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
  plate: [170, 92, '<path d="M28 34 L20 92 M142 34 L150 92" stroke="#8a5a30" stroke-width="11" stroke-linecap="round"/><rect x="6" y="24" width="158" height="15" rx="7" fill="#c98f56"/><rect x="6" y="24" width="158" height="6" rx="3" fill="#e0b27c"/><ellipse cx="85" cy="20" rx="60" ry="12" fill="#fff"/><ellipse cx="85" cy="17" rx="48" ry="8" fill="#e3eef0"/><path d="M27 21 Q85 40 143 21" stroke="#a9c3cb" stroke-width="3" fill="none"/>'],
};
const back = Object.fromEntries(Object.entries(BACK).map(([k, body]) => [k, `url("${uri(300, 200, body)}")`]));
export const draw = (name, cls = 'art') => h(`img.${cls}`, { src: uri(...DRAW[name]), alt: '', draggable: 'false' });
export const DRAWS = Object.keys(DRAW);
export const BACKS = Object.keys(BACK);

const pic = (x, cls) => (x.draw ? draw(x.draw, cls) : art(x.art, '', cls));
export const coinRow = (n, of = n) => h('span.cutcoins', { class: of > 6 ? 'many' : '', 'aria-hidden': 'true' }, Array.from({ length: of }, (_, i) => art('ui-coin', '', i < n ? 'coin' : 'coin empty')));
const tag = (text) => (text ? h('b.cuttag', null, text) : null);
// 답 단추에 붙이는 그림
export const pickPic = (x) => (x ? h('span.pickpic', null, pic(x, 'art'), tag(x.tag)) : null);

function one(x, i) {
  const at = { style: { '--i': String(i) }, class: [x.act, x.ghost && 'ghost', x.made && 'making', x.no && 'cant'].filter(Boolean).join(' ') };
  if (x.tag && !x.art && !x.draw) return h('span.thing.purse', at, coinRow(x.coins), tag(x.tag));
  if (!x.fig) return h('span.thing', at, x.on ? h('i.onit', null, x.on.map((a) => art(a, '', 'art'))) : null, pic(x, 'art'), x.coins ? coinRow(x.coins) : null, tag(x.tag));
  return h('span.who', at, art(`fig-${x.fig}`, '', 'fig'), x.wish ? h('i.wishpop', null, art(x.wish, '', 'art')) : null, x.hold ? h('i.held', null, pic(x.hold, 'art')) : null);
}
// 키를 1로 볼 때의 너비. 다 더해서 칸보다 넓으면 그만큼 겹쳐 세운다(comic.css의 --lap)
const wide = (x) => (x.fig ? 0.66 : /^town/.test(x.art) ? 1.1 : /^(person|ui)/.test(x.art) ? 0.85 : 0.95);
function cutOf(c, n) {
  const { cloud, folk = [] } = c;
  const count = c.num ? h('span', null, String(c.num[0])) : null;
  const num = c.num ? h('b.cutnum', null, c.num[2] ? h('small', null, c.num[2]) : null, count, c.num[1]) : null;
  const top = [
    cloud ? h('div.cutcloud', null, h('span', null, cloud.arts.map((a) => art(a, '', cloud.no?.includes(a) ? 'no' : 'art'))), cloud.of ?? cloud.coins ? coinRow(cloud.coins, cloud.of) : null) : null,
    c.say ? h('p.cutsay', null, c.say) : null, num,
  ];
  const el = h('div.cut', { class: `${cloud || c.say ? '' : 'tall'}${c.shelf ? ' stall' : ''}${c.box ? ' boxed' : ''}${c.shake ? ' shake' : ''}` },
    h('div.cutpic', { style: { 'background-image': back[c.bg] } }, h('div.cutin', null,
      c.box ? h('div.cutbox', { class: `b${c.box.length}` }, c.box.map((x, i) => h('span', { class: x.off ? 'off' : '', style: { '--i': String(i) } }, x.art ? art(x.art, '', 'art') : null, x.tag ? h('small', null, x.tag) : null))) : null,
      h('div.cuttop', null, top),
      h('div.cutfolk', { style: { '--n': String(folk.length || 1), '--w': folk.reduce((n, x) => n + wide(x), 0).toFixed(2) } }, folk.map(one)),
      c.shelf ? h('div.cutshelf', null, c.shelf.map((x, i) => h('span.thing', { style: { '--i': String(i + 1) } }, x.arts ? h('span.pile', null, x.arts.map((a) => art(a, '', 'art'))) : pic(x, 'art'), tag(x.tag)))) : null)),
    h('p.cutcap', null, n ? h('i', null, String(n)) : null, c.cap));
  const people = Math.max(folk.length, c.shelf?.length ?? 0, c.box?.length ?? 0);
  return { el, num: count ? [count, c.num[0]] : null, ms: 700 + people * STEP + (c.say ? 700 : 0) + c.cap.length * 22 };
}

// 처음부터 다 나와 있는 컷 하나(고를 것마다 붙이는 그림)
export function still(cut) {
  const { el } = cutOf(cut, 0);
  el.classList.add('on');
  return el;
}

// cuts: 컷 목록, label: 화면을 읽어 주는 기기에 들려줄 온 이야기. add(컷): 답을 고른 뒤의 컷을 옆에 붙여 보여 준다
export function comic(cuts, label, { numbered = cuts.length > 1 } = {}) {
  const list = cuts.map((c, i) => cutOf(c, numbered ? i + 1 : 0));
  const strip = h('div.cuts', { role: 'img', 'aria-label': label, onclick: () => next() }, list.map((x) => x.el));
  const again = h('button.again', { type: 'button', onclick: () => play() }, '다시 보기');
  let at = 0;
  let timers = [];
  let extra = null;
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  function open({ el, num }) {
    el.classList.add('on');
    if (!num || calm()) return;
    const [box, n] = num;
    box.textContent = '0';
    for (let k = 1; k <= n; k++) later(250 + STEP * Math.min(k, 8 + k / 8), () => { box.textContent = String(k); });
  }
  function next() {
    if (at >= list.length || (at && !el.isConnected)) return; // 다른 문제로 넘어갔으면 멈춘다
    const x = list[at++];
    open(x);
    if (at > 1) sound('tap');
    if (at < list.length) return later(x.ms, ((mine) => () => at === mine && next())(at));
    later(x.ms, () => el.classList.add('seen'));
  }
  function play() {
    timers.forEach(clearTimeout);
    timers = [];
    at = 0;
    el.classList.remove('seen');
    extra?.el.remove();
    extra = null;
    list.forEach((x) => x.el.classList.remove('on'));
    void strip.offsetWidth;
    next();
  }
  const el = h('div.comic', { class: `n${list.length}` }, strip, again);
  if (calm()) list.forEach(open), at = list.length;
  else requestAnimationFrame(next);
  return {
    el,
    add(c) {
      while (at < list.length) open(list[at++]); // 다 보기 전에 답을 골랐다
      extra?.el.remove();
      extra = cutOf(c, 0);
      extra.el.classList.add('extra');
      strip.append(extra.el);
      void strip.offsetWidth;
      open(extra);
    },
  };
}
