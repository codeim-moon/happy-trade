// 네 지역의 잔치: 우리 마을 광장에 주민 여덟 명과 세 이웃이 모이고, 촌장(아이)이 잔치 등을 켠다.
// 이어서 일곱 날의 끝을 맺는 표(goal.mjs의 finale)가 그 위에 뜬다. 3D가 없으면 표만 뜬다.
import { IDS, ISLANDS, others } from '../engine.mjs';
import { calm, wait } from './dom.mjs';
import { talk } from './dialog.mjs';
import { finale } from './goal.mjs';
import { sound } from './sound.mjs';

const LAMP_GAP = 0.32; // 등이 하나씩 켜지는 사이(초)

export async function feast(ctx, gone) {
  const { world, me } = ctx;
  const g = ctx.game();
  const id = me.island;
  if (world.flat) return finale(g, id);
  let light;
  let over;
  let jumped;
  const lit = new Promise((r) => (light = r));
  const glad = new Promise((r) => (jumped = r));
  const until = new Promise((r) => (over = r));
  const folk = g.islands[id].residents;
  try {
    world.pause(false);
    world.setInput(false);
    world.setTarget(null);
    world.setBubbles({});
    world.setGuests(others(id).map((k, i) => ({ from: k, target: `feast:${id}`, place: i, type: ['sis', 'uncle', 'girl', 'grandpa'][IDS.indexOf(k)], mark: '' })));
    world.view('player', { island: id });
    const ready = new Promise((r) => {
      world.play('feast', { island: id, happy: folk.filter((r) => r.happy).map((r) => r.id), lit, until, gap: calm() ? 0 : LAMP_GAP, onReady: r, onLamp: (i) => sound('up', i), onGlad: jumped }).then(r);
    });
    await Promise.race([ready, wait(7000)]);
    if (gone()) return;
    const [elder] = folk.filter((r) => r.type === 'granny');
    await talk({
      who: { ...elder, happy: true }, close: false, lock: 350,
      text: `촌장님~ 우리 마을에 모두 모였어요! ${others(id).map((k) => ISLANDS[k].name).join(', ')}에서도 와 주었어요. 이제 잔치 등을 켜 주세요!`,
      choices: [{ label: '하나, 둘, 셋!', value: true, tone: 'main', me: '하나, 둘, 셋!', mood: 'happy' }],
    });
    if (gone()) return;
    light();
    await Promise.race([glad, wait(12000)]); // 등이 다 켜지고 모두 뛰는 것을 본다
    ctx.local().photo = world.photo(); // 끝 화면에 거는 사진: 아이가 지은 마을, 아이의 촌장
    sound('tap');
    await wait(700);
    if (gone()) return;
    await finale(g, id, '우리가 해낸 일 보기');
  } finally {
    over();
    world.setGuests([]);
  }
}
