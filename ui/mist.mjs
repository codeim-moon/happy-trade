// 뱃길의 안개: 손가락이나 마우스로 문지르면 걷힌다. 새 땅에 닿기까지 말만 누르던 아이에게 첫 손짓을 준다.
// 다 걷지 않아도 배는 간다. lift()를 부르면 남은 안개가 스르르 사라진다.
import { h, calm } from './dom.mjs';
import { finger } from './finger.mjs';

const [COLS, ROWS] = [12, 6];
const ENOUGH = 0.6; // 이만큼 문지르면 나머지는 저절로 걷힌다

export function mist(host, { onClear } = {}) {
  const [w, tall] = [host.clientWidth, host.clientHeight];
  if (calm() || !w || !tall) return { lift() {} }; // 움직임 줄이기: 안개 없이 간다
  const can = h('canvas.mist', { width: w, height: tall, 'aria-hidden': 'true' });
  const pen = can.getContext('2d');
  const puff = (x, y, r, color) => {
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, `${color.slice(0, 7)}00`);
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  };
  pen.fillStyle = 'rgba(232, 241, 245, .74)';
  pen.fillRect(0, 0, w, tall);
  for (let i = 0; i < 46; i++) puff(Math.random() * w, Math.random() * tall, tall * (0.16 + Math.random() * 0.3), i % 3 ? '#ffffff70' : '#cfe0e866');
  const tip = h('p.mist-tip', { role: 'status' }, '안개를 손으로 문질러 걷어 보세요!');
  const seen = new Set();
  const size = Math.max(tall * 0.2, w * 0.075); // 문지르는 붓
  let last = null;
  let over = false;
  const lead = finger(() => (over ? null : [[0.32, 0.4], [0.44, 0.62], [0.56, 0.4], [0.68, 0.62]].map(([x, y]) => [x * w, y * tall]))); // 문지르는 모습을 먼저 보여 준다
  function lift() {
    if (over) return;
    over = true;
    lead();
    tip.remove();
    can.style.pointerEvents = 'none';
    can.classList.add('gone');
    setTimeout(() => can.remove(), 1200);
  }
  function rub(e) {
    if (over || (e.type === 'pointermove' && !e.buttons)) return void (last = null);
    const box = can.getBoundingClientRect();
    const at = [((e.clientX - box.left) / box.width) * w, ((e.clientY - box.top) / box.height) * tall];
    const from = last ?? at;
    const n = Math.max(1, Math.ceil(Math.hypot(at[0] - from[0], at[1] - from[1]) / (size / 3)));
    pen.globalCompositeOperation = 'destination-out';
    for (let i = 1; i <= n; i++) {
      const [x, y] = [from[0] + ((at[0] - from[0]) * i) / n, from[1] + ((at[1] - from[1]) * i) / n];
      puff(x, y, size, '#000000');
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (Math.hypot(((c + 0.5) * w) / COLS - x, ((r + 0.5) * tall) / ROWS - y) < size * 0.75) seen.add(c * ROWS + r);
    }
    last = at;
    lead();
    if (seen.size < COLS * ROWS * ENOUGH) return;
    lift();
    onClear?.();
  }
  can.addEventListener('pointerdown', rub);
  can.addEventListener('pointermove', rub);
  host.prepend(can); // 말과 빨리 가기 단추보다 아래
  can.after(tip);
  return { lift };
}
