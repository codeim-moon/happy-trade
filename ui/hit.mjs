// 맞는 순간의 손맛: 도구가 내려와 닿는 순간을 만들고, 거기에 잠깐 멈춤 · 눌림 · 조각 튀기를 모은다. 마지막 한 번만 느리게 휘두른다.
// 소리와 바뀌는 것은 부르는 쪽이 contact에 넣는다(닿을 때 불린다). 다른 파일 없이 혼자 돈다.
//   strike(망치그림, 집, { last: hits === 3, contact: () => { sound('thud'); … } });
const T = { // 1000 = 1초
  one: { lift: 0, down: 90, hold: 70, back: 150 },
  last: { lift: 260, down: 150, hold: 190, back: 380 },
};
const WOOD = ['#c98d4e', '#a86a36', '#f0cf94', '#fff4dc'];

export function strike(tool, target, { last = false, contact, colors = WOOD, turn = -42 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return contact?.();
  const { lift, down, hold, back } = last ? T.last : T.one;
  const all = lift + down + hold + back;
  const at = (ms) => ms / all;
  tool.getAnimations().forEach((a) => a.cancel());
  const [a, b] = [target.getBoundingClientRect(), tool.getBoundingClientRect()];
  const side = b.left + b.width / 2 > a.left + a.width / 2 ? 1 : -1; // 도구가 집의 어느 쪽에 있나
  const spot = [a.left + a.width * (0.5 + side * 0.32), a.top + a.height * 0.42]; // 맞는 자리
  const go = `translate(${spot[0] - (b.left + b.width * (0.5 - side * 0.34))}px, ${spot[1] - (b.top + b.height * 0.4)}px)`; // 그 자리까지 다가가서 친다
  tool.animate([
    { transform: 'none', easing: 'ease-out' },
    ...(lift ? [{ transform: `rotate(${-turn * side * 0.7}deg) scale(1.12)`, offset: at(lift), easing: 'cubic-bezier(.7, 0, 1, .6)' }] : []), // 크게 들었다가
    { transform: `${go} rotate(${turn * side}deg)`, offset: at(lift + down) }, // 닿고
    { transform: `${go} rotate(${turn * side}deg)`, offset: at(lift + down + hold), easing: 'ease-out' }, // 아주 짧게 멈춘 뒤
    { transform: 'none' },
  ], all);
  setTimeout(() => {
    if (!tool.isConnected) return;
    contact?.();
    const flat = last ? 'scale(1.1, .82)' : 'scale(1.05, .91)';
    target.animate([
      { transform: 'none', transformOrigin: '50% 100%', easing: 'ease-out' },
      { transform: flat, transformOrigin: '50% 100%', offset: 0.15 },
      { transform: flat, transformOrigin: '50% 100%', offset: last ? 0.4 : 0.35, easing: 'cubic-bezier(.3, 1.6, .5, 1)' }, // 눌린 채로 함께 멈춘다
      { transform: 'none', transformOrigin: '50% 100%' },
    ], hold + (last ? 420 : 200));
    chips(spot, side, last ? 18 : 8, colors, last ? 1.5 : 1);
  }, lift + down);
}

// 맞은 자리에서 조각이 튀어 떨어진다
function chips([x, y], side, n, colors, far) {
  for (let i = 0; i < n; i++) {
    const bit = document.createElement('i');
    const size = 6 + Math.random() * 8;
    bit.ariaHidden = 'true';
    bit.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${size * 0.5}px;border-radius:2px;background:${colors[i % colors.length]};z-index:60;pointer-events:none`;
    document.body.append(bit);
    const dx = side * (Math.random() * 1.5 - 0.5) * 80 * far;
    const up = (30 + Math.random() * 60) * far;
    const spin = 180 + Math.random() * 360;
    bit.animate([
      { transform: 'none', easing: 'cubic-bezier(.1, .7, .4, 1)' },
      { transform: `translate(${dx * 0.7}px, ${-up}px) rotate(${spin}deg)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: `translate(${dx}px, ${50 + Math.random() * 40}px) rotate(${spin * 2}deg)`, opacity: 0 },
    ], { duration: 480 + Math.random() * 260, fill: 'forwards' });
    setTimeout(() => bit.remove(), 800);
  }
}
