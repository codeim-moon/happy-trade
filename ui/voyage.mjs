// 1차시를 여는 뱃길: 새 땅의 촌장이 안내원 두리와 배를 타고 온다. 3D는 world.voyage, 화면 틀은 가는 길(ride.mjs)의 것을 함께 쓴다.
// 조용히 떠난다 → 두리가 말을 건다 → 친구가 된다 → 안개를 문질러 걷는다 → 새 땅이 보인다 → 다 왔다.
import { VILLAGE } from '../village.mjs';
import { wait } from './dom.mjs';
import { mist } from './mist.mjs';
import { createRideStage } from './ride.mjs';
import { sound } from './sound.mjs';

// 아이가 눌러야 넘어가는 말. 첫 말에 무엇을 골랐는지에 따라 두 번째 말이 갈린다
export const HAIL = { text: '어? 혹시… 새 땅의 촌장님 아니십니까?', choices: [{ label: '네, 제가 촌장이에요!', value: 'yes' }, { label: '촌장이요? 제가요?', value: 'who' }] };
export const taleAfter = (pick) => [
  [pick === 'yes' ? '역시! 저는 안내원 두리예요. 우리 친구 할까요, 촌장님?' : '맞아요! 오늘부터 새 땅의 촌장님이세요. 저는 안내원 두리예요. 우리 친구 할까요?', '좋아, 친구 하자!'],
  [`신난다! 새 땅에 주민 ${VILLAGE.residents}명이 촌장님을 기다려. 저마다 바라는 게 있대.`, '무엇을 바랄까?'],
  [`가서 직접 들어 봐! 그런데 동전은 ${VILLAGE.budget}개뿐이야. 딱 하나만 지을 수 있어.`, '잘 비교해 볼게!'],
];
export const SIGHT = '저기 새 땅이 보여!';
export const CLEAR = '우아, 촌장님이 안개를 걷었어! 이제 앞이 잘 보여!';

// 만들자마자 화면을 가린다(1차시 표 뒤로 새 땅이 미리 보이지 않게). play()는 새 땅에 내려서면 끝난다
export function createVoyage(world) {
  const { box, skip, cover, speak, murmur, arrived, begin, end } = createRideStage(world);
  cover(true);
  async function story(run) {
    await wait(world.flat ? 500 : 3600); // 아무 말 없이 떠나는 모습을 본다
    if (run.over) return;
    const pick = await speak(HAIL.text, HAIL.choices, 'ask');
    for (const [text, label] of taleAfter(pick)) {
      if (run.over) return;
      await speak(text, [{ label, value: true }], 'ask');
    }
  }
  async function play() {
    const run = begin();
    let fog = null;
    const ask = new Promise((done) => (run.free = done));
    const cloud = () => {
      if (run.over || run.near) return;
      fog = mist(box, { onClear: () => {
        sound('rise');
        murmur(CLEAR);
      } });
    };
    const onCue = (cue) => {
      if (run.over) return;
      if (cue === 'go') {
        skip.hidden = false;
        story(run).catch(console.error).finally(() => {
          world.hold?.(null);
          run.free();
          return world.flat ? null : wait(5000).then(cloud); // 뛰는 돌고래를 본 다음 안개가 낀다
        });
      }
      if (cue === 'sight') murmur(SIGHT);
      if (cue === 'near') {
        run.near = true;
        fog?.lift();
        arrived('이름 없는 새 땅');
      }
    };
    try {
      await world.voyage({ ask, veil: cover, onCue });
    } finally {
      run.free();
      fog?.lift();
      end(run);
      box.remove();
    }
  }
  return { play };
}
