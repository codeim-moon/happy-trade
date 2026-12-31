// 말풍선 창과 큰 종이(수첩, 작업대). 한 번에 하나만 뜬다.
import { h, art, face, goodsArt } from './dom.mjs';
import { bubble, linger } from './me.mjs';

let open = null; // { close }
const heard = new Set();
export const isOpen = () => !!open;
export const onToggle = (fn) => heard.add(fn);
const tell = () => heard.forEach((fn) => fn(!!open));

export function closeDialog(value = null) {
  open?.close(value);
}

function portrait(who) {
  if (!who) return null;
  if (who.sad) { // 우는 얼굴은 온몸 그림에만 있어 얼굴 쪽만 잘라 보인다. 아이들은 키가 작아 얼굴이 아래에 있다
    const pic = art(`fig-${who.type}-sad`, who.name, 'face bust');
    pic.style.objectPosition = `50% ${['boy', 'girl'].includes(who.type) ? 85 : 25}%`;
    return pic;
  }
  if (who.type) return face(who.type, who.happy, who.name);
  if (who.product) return goodsArt(who.product, who.name);
  return art(who.art, who.name, 'face');
}

// 이야기 창: who(말하는 이), text(한두 문장), body(덧붙일 그림), choices([{ label, sub, art, value, off, tone }])
// 고르면 내가(촌장이) 그 말을 하며 반응하고 나서 창이 닫힌다. 말은 단추 글 그대로이고, me(글이나 글을 주는 함수)와 mood('happy'|'calm'|'sad')로 바꾼다.
// 사람이 아닌 알림 창(who.art, who 없음)은 me를 적었을 때만 반응한다
// lock: 창이 뜨고 이만큼(ms)은 단추가 눌리지 않는다(앞 창의 단추를 연달아 눌러 새 말을 못 읽고 넘기지 않게)
export function talk({ who, text, body, choices = [{ label: '알겠어요', value: true }], close = true, color, wide, lock = 0 }) {
  closeDialog();
  return new Promise((done) => {
    const born = performance.now();
    let go = null; // 내가 반응하는 동안: 바로 넘기기
    const press = (c) => {
      if (go || performance.now() - born < lock) return;
      const say = typeof c.me === 'function' ? c.me() : c.me ?? (who?.type || who?.product ? c.label : null);
      if (!say) return finish(c.value);
      go = () => finish(c.value);
      el.classList.add('answered');
      el.append(bubble(say, c.mood));
      setTimeout(() => el.addEventListener('click', go)); // 지금 누른 것이 바로 넘기지 않게 한 박자 뒤부터
      setTimeout(go, linger(say));
    };
    const finish = (value) => {
      if (open?.el !== el) return;
      open = null;
      el.remove();
      removeEventListener('keydown', key);
      tell();
      done(value);
    };
    const key = (e) => {
      if (go) return void (['Escape', 'Enter', ' '].includes(e.key) && !e.repeat && (e.preventDefault(), go()));
      if (e.key === 'Escape' && close) finish(null);
      if ((e.key === 'Enter' || e.key === ' ') && choices.length === 1 && !choices[0].off && !/^(BUTTON|TEXTAREA|INPUT)$/.test(document.activeElement?.tagName)) {
        e.preventDefault();
        press(choices[0]);
      }
    };
    const el = h('div.talk', { role: 'dialog', 'aria-modal': 'true', 'aria-label': who?.name ?? '이야기', class: `${wide ? 'wide' : ''}`, style: color ? { '--isle': color } : null },
      who ? h('div.talk-who', null, portrait(who), h('b', null, who.name)) : null,
      h('div.talk-box', null,
        close ? h('button.x', { type: 'button', 'aria-label': '닫기', onclick: () => finish(null) }, '✕') : null,
        h('p.talk-text', null, text),
        body ?? null,
        h('div.talk-choices', { class: choices.some((c) => c.art) ? 'pictures' : '' },
          choices.map((c) => h('button.pick', { type: 'button', class: c.tone ?? '', disabled: !!c.off, onclick: () => press(c) }, c.art ? (typeof c.art === 'string' ? art(c.art) : c.art) : null, h('span', null, h('b', null, c.label), c.sub ? h('small', null, c.sub) : null))),
        ),
      ),
    );
    open = { el, close: finish };
    document.getElementById('stage').append(el);
    new ResizeObserver(() => { // 상자가 길어 화면 위로 나가면 아래 줄을 덮고 내려오고, 그래도 길면 상자 안에서 민다
      if (el.offsetTop < 18) el.classList.add('low');
      if (el.offsetTop < 4) el.classList.add('tall');
    }).observe(el);
    addEventListener('keydown', key);
    tell();
    el.tabIndex = -1; // 첫 단추에 테두리가 생기면 정답처럼 보여서 창에만 초점을 둔다
    el.focus({ preventScroll: true });
  });
}

globalThis.document?.addEventListener('focusin', (e) => { if (open && !open.el.contains(e.target)) open.el.focus({ preventScroll: true }); }); // Tab을 눌러도 창 안에서만 돈다

// 이야기 아래에 붙는 '지금 할 일'
export const todoBox = (text) => h('p.todo', null, h('b', null, '지금 할 일'), h('span', null, text));

// 차시를 열거나 새 소식을 알리는 큰 배표
export function ticket({ picture, small, title, text, body = null, button = '시작해요' }) {
  closeDialog();
  return new Promise((done) => {
    const finish = () => {
      if (open?.el !== el) return;
      open = null;
      el.remove();
      tell();
      done(true);
    };
    const el = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div.ticketcard', null, h('div.stub', null, art(picture), h('b', null, small)), h('div.fare', null, h('h2', null, title), h('p', null, text), body, h('button.main', { type: 'button', onclick: finish }, button))));
    open = { el, close: finish };
    document.getElementById('stage').append(el);
    tell();
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  });
}

// 큰 종이. body를 직접 만들고, 닫을 때 onClose를 부른다.
export function sheet(title, body, { onClose, cls = '' } = {}) {
  closeDialog();
  const finish = (value) => {
    if (open?.el !== el) return;
    open = null;
    el.remove();
    tell();
    onClose?.(value);
  };
  const el = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, class: cls },
    h('div.sheet-paper', null, h('header', null, h('h2', null, title), h('button.x', { type: 'button', 'aria-label': '닫기', onclick: () => finish(null) }, '✕')), body),
  );
  open = { el, close: finish };
  document.getElementById('stage').append(el);
  tell();
  return finish;
}
