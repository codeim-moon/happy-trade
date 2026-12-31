// 전체 화면과 조이스틱. 둘 다 왼쪽 아래 나가기 단추 옆의 둥근 단추로 켜고 끈다.
import { h, toast, wait, turned, rectOf, pointOf } from './dom.mjs';
import { isOpen } from './dialog.mjs';

const root = document.documentElement;
const tall = matchMedia('(max-aspect-ratio: 1/1)');
const isFull = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement);
const memo = {
  get(k) { try { return localStorage.getItem(`happy:${k}`); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(`happy:${k}`, v); } catch { /* 저장이 막혀 있어도 된다 */ } },
};

// ── 전체 화면 ──
// 기기가 허락하면 진짜 전체 화면으로 바꾸고 가로로 돌린다. 못 하게 막힌 핸드폰을 세로로 들고 있으면
// 게임을 옆으로 눕혀(html.turned) 화면을 가득 채운다. 핸드폰을 옆으로 돌려 잡으면 바로 보인다.
async function toggleFull() {
  if (isFull() || turned()) {
    root.classList.remove('turned');
    if (isFull()) await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
    return showFull();
  }
  try {
    await (root.requestFullscreen?.({ navigationUI: 'hide' }) ?? root.webkitRequestFullscreen?.());
    await screen.orientation?.lock?.('landscape');
  } catch { /* 전체 화면이나 가로 고정을 막아 둔 곳 */ }
  await wait(250);
  if (tall.matches) root.classList.add('turned');
  else if (!isFull()) toast('이 창에서는 전체 화면을 켤 수 없어요.', { kind: 'warn' });
  showFull();
}
function showFull() {
  const on = isFull() || turned();
  for (const b of document.querySelectorAll('[data-full]')) {
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? '전체 화면 끄기' : '전체 화면');
    const word = b.querySelector('.word');
    if (word) word.textContent = on ? '전체 화면 끄기' : '전체 화면';
  }
}
export function setupFull() {
  // 폰에서는 나가기 · 전체 화면 · 조이스틱 · 소리를 단추 하나에 접어 둔다(style.css의 #more)
  const more = document.getElementById('more');
  const open = (on) => { document.body.classList.toggle('tools', on); more.setAttribute('aria-expanded', on); };
  more.onclick = () => open(!document.body.classList.contains('tools'));
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#more, #leave, #full, #stick, #sound')) open(false); });
  for (const b of document.querySelectorAll('[data-full]')) b.addEventListener('click', toggleFull);
  for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, () => {
    if (!isFull()) root.classList.remove('turned'); // 뒤로 밀기나 Esc로 나온 때
    showFull();
  });
  tall.addEventListener('change', showFull);
}

// ── 조이스틱 ──
// 손가락으로 쓰는 기기에서는 처음부터 켜져 있다. 켜져 있어도 땅을 눌러 걷기는 그대로 된다.
const WORD = { resident: '말 걸기', workshop: '들어가기', board: '읽기', truck: '타기', station: '타기', dock: '타기', lot: '살펴보기' };
export function createPad({ world, boats = () => true }) {
  const button = document.getElementById('stick');
  button.hidden = !world.steer; // 그림 화면(3D를 못 그리는 기기)에서는 이름표를 눌러 다닌다
  if (!world.steer) return;
  const knob = h('i');
  const pad = h('div', { id: 'pad', 'aria-hidden': 'true' }, knob);
  const act = h('button', { id: 'act', type: 'button', hidden: true, onclick: () => near && world.walkTo(near) });
  document.getElementById('hud').append(pad, act);
  let on = (memo.get('stick') ?? (matchMedia('(pointer: coarse)').matches ? '1' : '0')) === '1';
  let finger = null; // 조이스틱을 잡은 손가락
  let near = null; // 바로 곁에 있어서 말을 걸거나 들어갈 수 있는 것

  const push = (x, y) => {
    knob.style.translate = `${x * 100}% ${y * 100}%`;
    world.steer(x, y);
  };
  const steer = (e) => {
    const r = rectOf(pad);
    const p = pointOf(e);
    const x = (p.x - r.x) / r.width * 2 - 1;
    const y = (p.y - r.y) / r.height * 2 - 1;
    const far = Math.hypot(x, y) / 0.62;
    push(...(far < 0.15 ? [0, 0] : [x, y].map((v) => v / 0.62 / Math.max(1, far))));
  };
  const let_go = (e) => {
    if (e.pointerId !== finger) return;
    finger = null;
    pad.classList.remove('held');
    push(0, 0);
  };
  pad.addEventListener('pointerdown', (e) => {
    finger = e.pointerId;
    try { pad.setPointerCapture(finger); } catch { /* 시험할 때 만든 손가락 */ }
    pad.classList.add('held', 'used');
    steer(e);
  });
  pad.addEventListener('pointermove', (e) => e.pointerId === finger && steer(e));
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(name, let_go);

  const show = () => {
    document.body.classList.toggle('stick', on);
    button.setAttribute('aria-pressed', on);
    button.setAttribute('aria-label', on ? '조이스틱 끄기' : '조이스틱 켜기');
    if (!on) push(0, 0);
  };
  button.onclick = () => {
    on = !on;
    memo.set('stick', on ? '1' : '0');
    show();
    toast(on ? '동그라미를 밀면 걸어가요.' : '조이스틱을 껐어요. 땅을 누르면 걸어가요.');
  };
  show();
  const watch = setInterval(() => {
    if (!act.isConnected) return clearInterval(watch); // 마을 만들기가 끝나 화면이 바뀌었다
    const id = on && !isOpen() ? world.nearby() : null;
    const go = document.getElementById('go');
    go?.classList.toggle('dup', !!id && go.dataset.to === id);
    if (id === near) return;
    near = id;
    act.hidden = !id;
    if (id) act.textContent = [WORD[id.split(':')[0]]].filter((x) => x !== '타기' || boats())[0] ?? '살펴보기'; // 첫날 둘러볼 때는 아직 탈 것이 없다
  }, 160);
}