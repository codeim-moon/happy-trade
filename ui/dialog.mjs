// 말풍선 창과 큰 종이(수첩, 작업대). 한 번에 하나만 뜬다.
import { h, art, face, goodsArt } from './dom.mjs';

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
  if (who.type) return face(who.type, who.happy, who.name);
  if (who.product) return goodsArt(who.product, who.name);
  return art(who.art, who.name, 'face');
}

// 이야기 창: who(말하는 이), text(한두 문장), body(덧붙일 그림), choices([{ label, sub, art, value, off, tone }])
// lock: 창이 뜨고 이만큼(ms)은 단추가 눌리지 않는다(앞 창의 단추를 연달아 눌러 새 말을 못 읽고 넘기지 않게)
export function talk({ who, text, body, choices = [{ label: '알겠어요', value: true }], close = true, color, wide, lock = 0 }) {
  closeDialog();
  return new Promise((done) => {
    const born = performance.now();
    const press = (value) => performance.now() - born >= lock && finish(value);
    const finish = (value) => {
      if (open?.el !== el) return;
      open = null;
      el.remove();
      removeEventListener('keydown', key);
      tell();
      done(value);
    };
    const key = (e) => {
      if (e.key === 'Escape' && close) finish(null);
      if ((e.key === 'Enter' || e.key === ' ') && choices.length === 1 && !choices[0].off && !/^(BUTTON|TEXTAREA|INPUT)$/.test(document.activeElement?.tagName)) {
        e.preventDefault();
        press(choices[0].value);
      }
    };
    const el = h('div.talk', { role: 'dialog', 'aria-modal': 'true', 'aria-label': who?.name ?? '이야기', class: `${wide ? 'wide' : ''}`, style: color ? { '--isle': color } : null },
      who ? h('div.talk-who', null, portrait(who), h('b', null, who.name)) : null,
      h('div.talk-box', null,
        close ? h('button.x', { type: 'button', 'aria-label': '닫기', onclick: () => finish(null) }, '✕') : null,
        h('p.talk-text', null, text),
        body ?? null,
        h('div.talk-choices', { class: choices.some((c) => c.art) ? 'pictures' : '' },
          choices.map((c) => h('button.pick', { type: 'button', class: c.tone ?? '', disabled: !!c.off, onclick: () => press(c.value) }, c.art ? (typeof c.art === 'string' ? art(c.art) : c.art) : null, h('span', null, h('b', null, c.label), c.sub ? h('small', null, c.sub) : null))),
        ),
      ),
    );
    open = { el, close: finish };
    document.getElementById('stage').append(el);
    addEventListener('keydown', key);
    tell();
    el.tabIndex = -1; // 첫 단추에 테두리가 생기면 정답처럼 보여서 창에만 초점을 둔다
    el.focus({ preventScroll: true });
  });
}

// 차시를 열거나 새 소식을 알리는 큰 배표
export function ticket({ picture, small, title, text, button = '시작해요' }) {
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
      h('div.ticketcard', null, h('div.stub', null, art(picture), h('b', null, small)), h('div.fare', null, h('h2', null, title), h('p', null, text), h('button.main', { type: 'button', onclick: finish }, button))));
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
