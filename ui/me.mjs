// 나(촌장): 여자·남자 고르기와, 내가 고른 뒤에 내가 하는 반응(얼굴 · 말풍선 · 3D 몸짓).
// 이야기 창에서는 dialog.mjs의 talk()가 답 대신 보여 주고, 창이 없는 곳(문제 판, 끌어 담기)에서는 react()로 잠깐 띄운다.
import { h, art } from './dom.mjs';

export const KINDS = [['girl', '여자 촌장'], ['boy', '남자 촌장']];
let kind = 'girl';
let act = null;
let pop = null;
export const hero = () => kind;
export const setHero = (k) => { if (KINDS.some(([id]) => id === k)) kind = k; };
export const onReact = (fn) => { act = fn; }; // 3D 주인공이 같은 기분으로 움직인다

// 말풍선에 머무는 시간. 짧은 말은 짧게, 아이가 쓴 문장은 읽을 만큼. 누르면 바로 넘어간다
export const linger = (text) => Math.min(2200, Math.max(800, 500 + text.length * 55));
const moodOf = (text) => (/!$/.test(text) ? 'happy' : 'calm');
// mood: 'happy' | 'calm' | 'sad'. 안 적으면 말끝을 보고 정한다. 적어 준 'happy'(맞혔다, 정했다)에는 뛰고, 그냥 밝은 말에는 손만 흔든다
export function bubble(text, mood) {
  act?.(mood === 'happy' ? 'cheer' : { happy: 'wave', calm: 'talk', sad: 'sad' }[mood ?? moodOf(text)]);
  mood ??= moodOf(text);
  return h('div.me', { class: mood, role: 'status' }, h('p', null, text), art(`face-hero-${kind}-${mood}`, '나', 'face'));
}
export function react(text, mood) {
  pop?.remove();
  const el = pop = bubble(text, mood);
  el.classList.add('pop');
  document.getElementById('stage').append(el);
  setTimeout(() => el.remove(), linger(text) + 700);
}

// 문제를 풀 때 하는 혼잣말. 같은 말이 잇달아 나오지 않게 돌아가며 쓴다
const YES = ['맞았다! 신난다!', '역시 내 생각이 맞았어!', '아하, 이제 알겠다!'];
const NO = ['어, 이게 아닌가?', '음, 다시 생각해 보자.', '앗, 헷갈렸네.'];
let turn = 0;
export const cheer = () => react(YES[turn++ % YES.length], 'happy');
export const oops = () => react(NO[turn++ % NO.length], 'sad');
