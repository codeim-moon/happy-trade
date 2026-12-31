// 손가락 안내: 꾹 누르고 → 끌고 → 놓는 모습을 그림으로 되풀이해 보여 준다. 글을 안 읽어도 끌어야 하는 줄 안다(12/30 선생님).
// 끌어서 담는 곳은 모두 이것을 쓴다: 문제 카드와 이야기 창(ui/drag.mjs), 일터의 체험(ui/hands.mjs)
import { h, calm } from './dom.mjs';

const HAND = '<svg viewBox="0 0 64 74" aria-hidden="true"><path d="M21 9.5a6.8 6.8 0 0 1 13.6 0V29c.4-2.900 2.600-4.300 5.400-4.300 3.300 0 5.300 2 5.400 5 .7-2.300 2.600-3.400 4.900-3.400 3 0 4.900 1.900 5 4.700.6-1.700 2-2.600 3.800-2.600 2.600 0 4 1.800 4 4.600V47c0 15-8 24-21.500 24h-6.400c-7.600 0-12.300-3.200-15.800-9.300L9.300 44.600c-1.900-3.300-1.200-6.300 1.200-7.700 2.400-1.300 5-.6 7 1.900l3.500 4.300z" fill="#fff" stroke="#4a2b14" stroke-width="3.400" stroke-linejoin="round"/><path d="M34.600 29v9M45.400 30v8.500M55.300 31.500V39" fill="none" stroke="#4a2b14" stroke-width="2.400" stroke-linecap="round"/></svg>';

// path(): 손가락이 지나갈 화면 자리들 [[x, y], …](px, 화면 왼쪽 위가 0). 끌 것이 없으면 null. 자리가 하나면 그 자리를 톡톡 누른다.
// ghost: 손가락에 붙어 함께 끌려가는 그림(요소). every: 한 번 보여 주고 쉬는 시간(ms). 돌려주는 stop()을 부르면 사라진다
export function finger(path, { ghost = null, every = 700 } = {}) {
  const line = h('i.finger-line');
  const hand = h('div.finger-hand');
  hand.innerHTML = HAND; // 여기 적어 둔 그림뿐이다
  const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); // 굽은 길(별 잇기, 돌리기)은 점선으로 그대로 그린다
  trail.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none');
  trail.innerHTML = '<polyline fill="none" stroke="#FFC24A" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 13" opacity="0.95"/>';
  const el = h('div.finger', { 'aria-hidden': 'true' }, line, trail, ghost, hand);
  ghost?.classList.add('finger-ghost');
  document.body.append(el);
  let live = true;
  let timer = 0;
  let runs = [];
  const at = ([x, y], s = 1) => `translate(${x}px, ${y}px) scale(${s})`;
  function draw() {
    if (!live) return;
    const p = path();
    el.hidden = !p?.length;
    if (!p?.length) return void (timer = setTimeout(draw, 300));
    const [a, b] = [p[0], p.at(-1)];
    const far = p.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
    Object.assign(line.style, { left: `${a[0]}px`, top: `${a[1]}px`, width: `${far}px`, transform: `rotate(${Math.atan2(b[1] - a[1], b[0] - a[0])}rad)` });
    line.hidden = far < 24 || p.length > 2;
    trail.firstChild.setAttribute('points', p.length > 2 ? p.map((q) => q.join()).join(' ') : '');
    if (calm()) { // 움직임 줄이기: 점선과 멈춘 손가락으로만
      hand.style.transform = at(a);
      if (ghost) ghost.style.transform = `${at(b)} translate(-50%, -50%)`;
      timer = setTimeout(draw, 400);
      return;
    }
    const drag = far >= 24;
    const long = p.quick ? 850 : drag ? Math.min(2600, 1250 + far * 1.1) : 900; // quick: 휙 던지는 손짓
    const steps = drag ? p.map((q, i) => [q, 0.24 + 0.5 * (i / (p.length - 1))]) : [[a, 0.5]];
    const frames = (tail = '') => [
      { transform: at(a, 1.18) + tail, opacity: 0, offset: 0 }, { transform: at(a, 1.18) + tail, opacity: 1, offset: 0.1 },
      ...steps.map(([q, offset]) => ({ transform: at(q, 0.94) + tail, opacity: 1, offset, easing: 'linear' })),
      { transform: at(b, 1.18) + tail, opacity: 1, offset: 0.88 }, { transform: at(b, 1.18) + tail, opacity: 0, offset: 1 },
    ];
    runs = [hand.animate(frames(), { duration: long, fill: 'both' })];
    if (ghost) runs.push(ghost.animate(frames(' translate(-50%, -50%)').map((f, i) => (i < 2 ? { ...f, opacity: 0 } : { ...f, opacity: f.opacity * 0.85 })), { duration: long, fill: 'both' }));
    timer = setTimeout(draw, long + every);
  }
  draw();
  return () => { live = false; clearTimeout(timer); runs.forEach((r) => r.cancel()); el.remove(); };
}
