// 화면 조각을 만드는 작은 도구. 글은 모두 textContent로만 넣는다(아이들이 쓴 글이 코드로 바뀌지 않게).
export function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += ` ${v}`;
    else if (k === 'style') Object.entries(v).forEach(([p, x]) => el.style.setProperty(p, x));
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x != null && x !== false && x !== true));
  return el;
}

// 안을 새로 채운다. null은 건너뛴다.
export const fill = (el, ...kids) => {
  el.replaceChildren(...kids.flat(3).filter((x) => x != null && x !== false));
  return el;
};

export const art = (name, alt = '', cls = '') => h(`img.${cls || 'art'}`, { src: `./art/${name}.webp`, alt, draggable: 'false' });
export const goodsArt = (product, alt = product.name) => art(`${product.as === 'person' ? 'person' : 'goods'}-${product.icon}`, alt, 'goods');
export const face = (type, happy, alt = '') => art(`face-${type}-${happy ? 'happy' : 'calm'}`, alt, 'face');
export const TRAIT_ART = { look: 'ui-ribbon', skill: 'ui-hammer', cozy: 'ui-cushion', fun: 'ui-balloon' };

export const stars = (n, max = 3) => h('span.stars', { role: 'img', 'aria-label': `별 ${n}개` }, Array.from({ length: max }, (_, i) => art('ui-star', '', i < n ? 'star on' : 'star')));
export const coins = (n) => h('span.coins', { 'aria-label': `동전 ${n}개` }, art('ui-coin', '', 'coin'), h('b', null, String(n)));

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, calm() ? Math.min(ms, 60) : ms));

// 숫자가 0부터 올라간다.
export function countUp(el, to, ms = 900, from = 0) {
  if (calm() || from === to) {
    el.textContent = String(to);
    return;
  }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = String(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
    else el.textContent = String(to);
  };
  requestAnimationFrame(step);
}

// 그림 하나가 a에서 b로 휙 날아간다.
export function fly(name, a, b, { size = 46, delay = 0 } = {}) {
  if (calm() || !a || !b) return Promise.resolve();
  const img = art(name, '', 'fly');
  document.body.append(img);
  const p = (r) => [r.x + r.width / 2 - size / 2, r.y + r.height / 2 - size / 2];
  const [x1, y1] = p(a);
  const [x2, y2] = p(b);
  img.style.width = `${size}px`;
  const play = img.animate(
    [
      { transform: `translate(${x1}px,${y1}px) scale(.6)`, opacity: 0 },
      { transform: `translate(${x1}px,${y1 - 14}px) scale(1.1)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${(x1 + x2) / 2}px,${Math.min(y1, y2) - 70}px) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${x2}px,${y2}px) scale(.55)`, opacity: 0.9 },
    ],
    { duration: 760, delay, easing: 'cubic-bezier(.4,.1,.4,1)', fill: 'backwards' },
  );
  return play.finished.catch(() => {}).then(() => img.remove());
}
// 세로로 든 핸드폰에서 게임을 옆으로 눕혀 놓았나(ui/pad.mjs의 전체 화면)
export const turned = () => document.documentElement.classList.contains('turned') && matchMedia('(max-aspect-ratio: 1/1)').matches;
// 자리는 늘 게임 화면 기준으로 준다. 눕혀 놓았을 때는 가로와 세로를 바꾼다
export function rectOf(el) {
  const r = el?.getBoundingClientRect?.();
  return r && turned() ? new DOMRect(r.top, innerWidth - r.right, r.height, r.width) : r;
}
export const pointOf = (e) => (turned() ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });

export function toast(text, { icon, kind = '' } = {}) {
  const box = document.getElementById('toasts');
  [...box.children].find((old) => old.textContent === text)?.remove(); // 두 번 눌러도 같은 알림은 하나만
  while (box.children.length >= 3) box.firstChild.remove();
  const el = h('div.toast', { class: kind, role: 'status' }, icon ? art(icon, '', 'mini') : null, h('span', null, text));
  box.append(el);
  setTimeout(() => el.remove(), 3600);
}
