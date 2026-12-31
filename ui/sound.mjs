// 소리와 진동: 소리 파일 없이 그때그때 만든다. 6학년 게임 「라이벌과 나」의 fx.mjs에서 옮겨 왔다.
const KEY = 'happy-trade-sound';
let on = true;
try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* 저장이 막힌 기기에서는 켠 채로 */ }
const NOTES = { // [높이(Hz), 시작(초), 길이(초), 크기, 모양]
  tap: [[520, 0, 0.05, 0.05, 'triangle']], hit: [[523, 0, 0.09, 0.1, 'triangle'], [784, 0.05, 0.14, 0.08, 'triangle']],
  // 망치가 닿는 묵직한 소리. 밝은 hit과 겹쳐 낸다. 태블릿 스피커는 아주 낮은 소리를 못 내서 가운데 소리도 함께 넣는다
  thud: [[98, 0, 0.15, 0.24, 'sine'], [196, 0, 0.09, 0.16, 'triangle']], slam: [[82, 0, 0.32, 0.3, 'sine'], [165, 0, 0.2, 0.2, 'triangle'], [247, 0, 0.07, 0.1, 'square']],
  up: [[660, 0, 0.09, 0.1, 'triangle'], [880, 0.07, 0.14, 0.1, 'triangle']], money: [[1320, 0, 0.06, 0.07, 'square'], [1760, 0.06, 0.16, 0.06, 'square']],
  miss: [[330, 0, 0.14, 0.07, 'sine'], [262, 0.12, 0.2, 0.07, 'sine']],
  rise: [[392, 0, 0.14, 0.12, 'triangle'], [523, 0.12, 0.14, 0.12, 'triangle'], [784, 0.24, 0.4, 0.14, 'triangle']],
  great: [[523, 0, 0.12, 0.13, 'triangle'], [659, 0.09, 0.12, 0.13, 'triangle'], [784, 0.18, 0.12, 0.13, 'triangle'], [1047, 0.27, 0.42, 0.15, 'triangle']],
};
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12]; // 도레미파솔라시도: 이어서 할수록 한 음씩 높아진다
let audio = null;
let last = '';
let at = 0;
const touched = () => navigator.userActivation?.hasBeenActive !== false; // 아이가 한 번이라도 누른 뒤에만(브라우저의 규칙)

export function sound(name, step = 0) {
  if (!on || !touched()) return;
  const now = performance.now();
  if (name === last && now - at < 60) return; // 동전 여러 개가 한꺼번에 날아도 소리는 하나
  [last, at] = [name, now];
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const up = 2 ** (SCALE[Math.min(step, SCALE.length - 1)] / 12);
    for (const [hz, from, long, loud, shape] of NOTES[name]) {
      const t = audio.currentTime + from;
      const [osc, gain] = [audio.createOscillator(), audio.createGain()];
      osc.type = shape;
      osc.frequency.value = hz * up;
      gain.gain.setValueAtTime(loud, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + long);
    }
    if (name === 'great') navigator.vibrate?.([30, 40, 60]);
  } catch { /* 소리가 안 되는 기기에서도 놀이는 그대로 */ }
}

export function setupSound() {
  const button = document.getElementById('sound');
  const show = () => { button.classList.toggle('off', !on); button.ariaLabel = button.title = on ? '소리 끄기' : '소리 켜기'; };
  button.onclick = () => { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* 이번에만 바뀐다 */ } show(); sound('up'); };
  show();
  document.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && b !== button) sound('tap'); }, true);
}
