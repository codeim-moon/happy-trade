// 끌어서 담기: 그림을 손가락이나 마우스로 끌어다 상자에 놓는다. 이야기 창과 문제 카드가 함께 쓴다.
// 그냥 누르면 끄는 법을 알려 주고, 두 번째부터는 대신 담아 준다. 글쇠(Enter)와 자동 놀이(el.click())는 바로 담긴다.
import { h, calm, pointOf, rectOf } from './dom.mjs';
import { closeDialog, talk } from './dialog.mjs';
import { finger } from './finger.mjs';
import { sound } from './sound.mjs';

const SLIP = 7; // 이만큼(px) 움직여야 끄는 것으로 본다
const IDLE = 5000; // 이만큼(ms) 손을 안 대면 손가락 그림이 끄는 법을 다시 보여 준다
const NEAR = 22; // 상자 둘레 이만큼까지는 담은 것으로 본다

// things: [{ id, pic(그림 요소), label, sub, off }], boxes: [{ id, label, sub, pic, room(담을 수 있는 수, 없으면 끝없이) }]
// put(thing, box): 담아도 되나. false면 제자리로 돌아간다(까닭은 돌려준 글로도 줄 수 있다: { no: '…' })
export function dragSet({ things, boxes, put, hint = '끌어서 상자에 담아요', cls = '' }) {
  const note = h('p.draghint', { role: 'status' }, hint);
  let busy = false;
  let slid = false; // 방금 끌었으면 뒤따르는 click은 흘려보낸다
  let taps = 0;
  let picked = null;
  const label = (x) => [x.label ? h('b', null, x.label) : null, x.sub ? h('small', null, x.sub) : null];
  const items = things.map((t) => {
    const it = { ...t };
    it.el = h('button.dragit', { type: 'button', disabled: !!t.off, onpointerdown: (e) => grab(e, it), onclick: (e) => tap(e, it, boxes.length === 1 ? spots[0] : null) }, t.pic, label(t));
    return it;
  });
  const kinds = () => new Set(items.filter((x) => !x.el.disabled).map((x) => x.label)).size;
  const spots = boxes.map((b) => {
    const at = { ...b, n: 0, inside: h('span.dragin') };
    at.el = h('button.pick.dragto', { type: 'button', 'data-box': b.id, onclick: (e) => tap(e, picked ?? items.find((x) => !x.el.disabled), at, !picked && kinds() > 1) }, b.pic ?? null, label(b), at.inside);
    return at;
  });
  const el = h('div.dragset', { class: cls }, h('div.dragfrom', null, items.map((x) => x.el)), h('div.dragboxes', null, spots.map((x) => x.el)), note);

  // 손가락 그림이 물건을 상자까지 끌어다 보인다(12/30 선생님: 끌어야 하는 줄 모른다). 손을 대면 사라지고, 가만히 있으면 다시 나온다.
  // 상자가 여럿이면 어느 상자인지 알려 주지 않게 상자들 가운데로 끈다
  let stop = null;
  let timer = 0;
  const mid = (x) => { const r = rectOf(x); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const lead = (ms) => {
    stop?.();
    stop = null;
    clearTimeout(timer);
    if (ms != null) timer = setTimeout(show, ms);
  };
  function show() {
    const it = items.find((x) => !x.el.disabled);
    const open = spots.filter((x) => !x.el.disabled);
    if (!el.isConnected || !it || !open.length) return;
    const ghost = it.pic.cloneNode(true);
    const r = rectOf(it.pic);
    Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px` });
    const off = finger(() => (el.isConnected ? [mid(it.pic), mid(open.length === 1 ? open[0].el : el.querySelector('.dragboxes'))] : null), { ghost });
    const watch = setInterval(() => el.isConnected || lead(), 120); // 창이 닫히면 손가락도 바로 사라진다
    stop = () => { clearInterval(watch); off(); };
  }
  if (items.length) lead(900);

  async function drop(it, at) {
    if (busy || !it || it.el.disabled || at.el.disabled) return false;
    busy = true;
    const ok = await put(it, at);
    busy = false;
    if (ok === false || ok?.no) {
      if (ok?.no) note.textContent = ok.no;
      note.classList.toggle('bad', !!ok?.no);
      note.classList.toggle('say', !!ok?.no);
      at.el.classList.remove('no');
      void at.el.offsetWidth;
      at.el.classList.add('no');
      return false;
    }
    it.el.disabled = true;
    it.el.classList.add('gone');
    at.n += 1;
    if (at.n >= (at.room ?? Infinity)) at.el.disabled = true;
    at.el.classList.add('has');
    note.classList.remove('bad', 'say');
    const copy = it.pic.cloneNode(true);
    at.inside.append(copy);
    lead(IDLE);
    sound('hit', Math.min(7, items.filter((x) => x.el.classList.contains('gone')).length));
    if (picked === it) picked = null;
    return true;
  }
  // vague: 고를 것이 여러 가지인데 상자만 눌렀다. 아무거나 담지 않고 먼저 고르게 한다
  function tap(e, it, at, vague) {
    if (slid || busy) return;
    if (e.detail > 0 && ((taps += 1) < 2 || vague)) { // 손가락이나 마우스로 처음 눌렀다: 끄는 법을 보여 준다
      note.classList.remove('bad');
      note.classList.add('say'); // 폰에서는 안내 글을 접어 두는데, 누른 까닭을 알려 줄 때는 보인다
      note.textContent = vague ? '먼저 하나를 골라 끌어 보세요.' : '꾹 누른 채 끝까지 끌어 보세요.';
      el.classList.remove('show');
      void el.offsetWidth;
      lead(0);
      return el.classList.add('show');
    }
    if (at) return drop(it, at);
    picked = it;
    items.forEach((x) => x.el.classList.toggle('on', x === it));
    note.textContent = '담을 상자를 눌러도 돼요.';
  }
  function grab(e, it) {
    if (e.button > 0 || busy || it.el.disabled) return;
    lead(IDLE);
    const from = pointOf(e);
    const r = rectOf(it.pic);
    let ghost = null;
    let over = null;
    let full = false; // 다 찬 자리에 놓았다: 말없이 돌아가지 않고 까닭을 알려 준다
    it.el.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const p = pointOf(ev);
      if (!ghost) {
        if (Math.hypot(p.x - from.x, p.y - from.y) < SLIP) return;
        ghost = it.pic.cloneNode(true);
        ghost.classList.add('dragghost');
        Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px` });
        document.body.append(ghost);
        it.el.classList.add('held');
        el.classList.add('carrying');
        sound('tap');
      }
      ghost.style.transform = `translate(${p.x - r.width / 2}px, ${p.y - r.height / 2}px) scale(1.12)`;
      over = spots.find(({ el: b }) => {
        const q = rectOf(b);
        return !b.disabled && p.x > q.x - NEAR && p.x < q.right + NEAR && p.y > q.y - NEAR && p.y < q.bottom + NEAR;
      }) ?? null;
      full = !over && spots.some(({ el: b }) => { const q = rectOf(b); return b.disabled && p.x > q.x && p.x < q.right && p.y > q.y && p.y < q.bottom; });
      spots.forEach((s) => s.el.classList.toggle('over', s === over));
    };
    const end = async (ev) => {
      it.el.removeEventListener('pointermove', move);
      it.el.removeEventListener('pointerup', end);
      it.el.removeEventListener('pointercancel', end);
      if (!ghost) return;
      slid = true;
      setTimeout(() => (slid = false));
      spots.forEach((s) => s.el.classList.remove('over'));
      el.classList.remove('carrying');
      const done = ev.type === 'pointerup' && over && (await drop(it, over));
      if (ev.type === 'pointerup' && full) { note.textContent = '여기는 벌써 주었어요. 다른 곳에 주세요.'; note.classList.add('bad', 'say'); }
      if (!done && !calm()) await ghost.animate([{ transform: ghost.style.transform }, { transform: `translate(${r.x}px, ${r.y}px)` }], { duration: 220, easing: 'ease-out' }).finished.catch(() => {});
      it.el.classList.remove('held');
      ghost.remove();
    };
    it.el.addEventListener('pointermove', move);
    it.el.addEventListener('pointerup', end);
    it.el.addEventListener('pointercancel', end);
  }
  return el;
}

// 끌어다 담는 이야기 창: need개를 담으면 창이 닫히고 마지막에 담은 것의 id를 준다. 그냥 닫으면 null
// onPut(thing, box): 담길 때마다. { no: '까닭' }을 돌려주면 담기지 않고 제자리로 돌아간다
export async function carry(o, { things, boxes, hint, cls, onPut, need = things.length }) {
  let n = 0;
  let last = null; // 다 담자마자 창을 닫아도 담은 것으로 친다
  const set = dragSet({ things, boxes, hint, cls, put: (thing, box) => {
    if (n >= need) return false;
    const no = onPut?.(thing, box);
    if (no) return no;
    if ((n += 1) === need) {
      setTimeout(() => set.isConnected && closeDialog(), 480); // 담긴 것을 잠깐 보고 닫는다
      last = thing.id;
    }
    return true;
  } });
  return (await talk({ ...o, wide: true, choices: [], body: h('div', null, o.body ?? null, set) })) ?? last;
}
