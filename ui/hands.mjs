// 체험하기: 일터에서 손으로 해 보는 일의 글과 단추. 장면은 world/hands.mjs가 그린다.
// 하고 싶을 때만 하고 언제든 그만둔다. 시간을 재거나 틀렸다고 하지 않고, 동전과 주민 수도 바뀌지 않는다.
import { IDS, ISLANDS, landReason } from '../engine.mjs';
import { josa } from '../ko.mjs';
import { h, face, art } from './dom.mjs';
import { talk } from './dialog.mjs';
import { finger } from './finger.mjs';
import { sound } from './sound.mjs';

const DISH = { rice: '밥', egg: '달걀말이', cutlet: '돈가스', sausage: '소시지', broccoli: '브로콜리', kimchi: '김치', shrimp: '새우', orange: '귤' };
const CARE = {
  heart: '청진기를 끌어다 가슴에 대 보세요.',
  head: '이마가 뜨거워요. 찬 수건을 끌어다 올려 주세요.',
  foot: '발을 긁혔어요. 반창고를 끌어다 붙여 주세요.',
};
// 하는 동안 옆 사람이 들려주는 우리 마을 자랑. 도시락은 담은 반찬마다, 진찰은 단계마다, 나머지는 해낸 만큼(0~1) 말이 바뀐다
const DISH_SAY = {
  rice: '우리 마을은 들이 넓어서 쌀이 많이 나요. 그래서 밥맛이 최고예요!', egg: '돌돌 만 달걀말이예요. 속까지 폭신폭신하지요?',
  cutlet: '바삭바삭 돈가스! 일하는 사람들이 가장 좋아해요.', sausage: '문어 모양 소시지예요. 뚜껑을 열면 웃음이 나지요!',
  broccoli: '초록 브로콜리예요. 골고루 먹으면 힘이 불끈 나요.', kimchi: '우리 밭 배추로 담근 김치예요. 밥이랑 먹으면 꿀맛이에요!',
  shrimp: '새우는 바닷가 마을에서 왔어요. 우리 들에는 새우가 안 살거든요.', orange: '귤은 따뜻한 남쪽 섬에서 왔어요. 우리 마을에서는 안 자라요.',
};
const CARE_SAY = { heart: '의사는 먼저 심장 소리를 들어요. 콩닥콩닥, 잘 뛰고 있나요?', head: '열이 나면 이마가 뜨끈해요. 시원한 수건을 올려 주면 한결 나아요.', foot: '다친 곳은 깨끗이 닦고 반창고를 붙여요. 이제 안 아플 거예요!' };
export function boast(product, island, climate) {
  const why = landReason(island, product);
  const cold = climate === 'cold';
  return {
    lunchbox: ['촌장님, 우리 도시락은 이웃 마을에도 소문이 났어요. 무엇부터 담을까요?'],
    blanket: ['우리 마을은 풀밭이 넓어서 양을 많이 길러요. 털을 살살 문질러 보세요!', '털을 깎아 주면 양이 시원해해요. 하나도 안 아파요!', '깎은 털은 깨끗이 빨아서 부풀려요. 꼭 구름 같지요?', '이 털을 천 속에 넣으면 포근한 이불이 돼요. 거의 다 됐어요!'],
    farmer: [cold ? '우리 마을은 밤이 서늘해서 사과가 아삭아삭해요. 하나 따 볼까요?' : '우리 마을은 날씨가 따뜻해서 귤이 달콤해요. 하나 따 볼까요?', '잘 익은 것만 골라 따요. 초록색은 조금 더 기다려 주고요.', '과수원 농부는 가지도 다듬고 벌레도 잡아 줘요.', '이웃 마을 나무가 아프면 달려가서 돌봐 준답니다!'],
    doctor: [CARE_SAY.heart],
    flowerpot: ['가을이 되면 우리 들길에 코스모스가 길게 피어요. 물을 줘 볼까요?', '물이 닿은 새싹이 쑥쑥 자라요. 꽃이 피었어요!', '꽃은 햇볕과 물이 있어야 잘 자라요. 벌써 예쁘지요?', '이 화분을 받으면 이웃 마을에도 가을이 찾아가요!'],
    tshirt: ['우리 섬은 볕이 좋아서 목화가 잘 자라요. 목화솜은 실이 되고, 실은 옷이 돼요.', '섬, 물결, 목화, 갈매기! 모두 우리 섬에서 볼 수 있어요.', '다른 도장으로 바꿔 찍어도 좋아요. 촌장님 마음대로예요!', '세상에 하나뿐인 옷이에요. 이웃 마을에서 깜짝 놀라겠지요?'],
    scientist: ['우리 마을은 산이 높고 공기가 맑아서 별이 잘 보여요. 별을 이어 볼까요?', '별을 이으면 모양이 보여요. 이런 모양을 별자리라고 해요.', '국자처럼 생긴 별 일곱 개가 북두칠성이에요.', '별은 낮에도 하늘에 있어요. 햇빛이 밝아서 안 보일 뿐이에요!'],
    lifeguard: ['여름이면 우리 바다에 물놀이하러 많이 와요. 튜브를 던져 볼까요?', '물에 빠진 사람을 보면 따라 들어가지 않아요. 튜브를 던지고 어른을 불러요.', '물에 들어가기 전에는 준비 운동을 하고 구명조끼를 입어요.', '안전 요원이 지켜보면 마음 놓고 놀 수 있어요!'],
    bicycle: ['우리 마을은 땅이 넓고 평평해서 자전거 타기 좋아요. 함께 맞춰 볼까요?', '발판을 밟으면 뒷바퀴가 돌고, 자전거가 앞으로 나가요.', '손잡이를 돌리면 방향이 바뀌어요. 토끼가 꼭 잡고 있네요!', '방울을 울리면 “지나갈게요!” 하고 알려 줄 수 있어요.'],
    campchair: ['우리 섬 바닷가에는 쉬러 오는 사람이 많아요. 쉼터를 차려 볼까요?', '천이 튼튼해야 편안하게 앉을 수 있어요.', '접었다 폈다 할 수 있어서 들고 다니기 좋아요.', '갈매기가 날아왔어요! 여기 앉으면 잠이 솔솔 와요.'],
    musician: ['여름이면 우리 산속에서 음악회가 열려요. 함께 쳐 볼까요?', '‘작은 별’이에요. 콧노래로 따라 불러 보세요!', '긴 건반은 낮은 소리, 짧은 건반은 높은 소리가 나요.', '음악가는 곳곳을 다니며 즐거움을 나눠 줘요. 모두 손뼉을 쳐요!'],
    festival: ['가을마다 우리 마을에서 큰 축제가 열려요. 등을 달아 볼까요?', '등을 하나씩 달 때마다 마을이 환해져요.', '축제 진행자는 모두 함께 놀 수 있게 이끌어 줘요.', '이제 곧 행렬이 지나가요. 이웃 마을에서도 구경하러 올 거예요!'],
    picturebook: ['우리 마을에는 재미있는 용 이야기가 전해 내려와요. 그림을 차례대로 넣어 볼까요?', '푸른 용이 청룡, 하얀 용이 백룡이에요.', '쪽마다 그림이 이어져야 재미있는 이야기가 돼요.', '이제 마지막 쪽이에요. 이웃 마을에서도 재미있게 읽겠지요?'],
    dogtoy: ['우리 마을에는 영리한 진돗개가 살아요. 장난감을 던져 볼까요?', '귀가 쫑긋, 꼬리가 돌돌! 진돗개는 이렇게 생겼어요.', '공은 물어 오고 밧줄은 당겨요. 뼈는 씹고 원반은 뛰어서 받아요!', '꼬리를 살랑살랑 흔들어요. 또 놀고 싶은가 봐요!'],
    builder: ['우리 산에는 곧게 자란 소나무가 많아요. 지붕부터 고쳐 볼까요?', '판자가 딱 맞아야 비가 새지 않아요.', '못이 쏙 들어가야 판자가 떨어지지 않아요.', '기술자가 다녀가면 비 오는 날도 걱정이 없어요!'],
    busdriver: ['바닷가 길을 따라 우리 버스가 달려요. 운전대를 돌려 볼까요?', '정류장이 보이면 멈춰서 손님을 태워요.', '걸어가기 힘든 먼 곳도 버스를 타면 편하게 가요.', '창밖으로 바다가 보이지요? 손님들이 좋아해요!'],
  }[product.icon] ?? (product.as === 'person'
    ? [`${why ? `우리 마을은 ${why}. ` : ''}떠날 준비를 도와주세요!`, `${josa(product.name, '은')} 일할 때 이런 것을 써요. 하나씩 챙겨 볼까요?`, '하나는 우리 마을, 셋은 이웃 마을로 가요.', '기다리는 이웃이 정말 기뻐하겠지요?']
    : [`${why ? `우리 마을은 ${why}. ` : ''}하나씩 담아 볼까요?`, `우리 ${josa(product.name, '은')} 하나하나 정성껏 만들어요.`, '상자가 네 개지요? 하나는 우리 마을, 셋은 이웃 마을로 가요.', '이웃 마을에는 이게 없대요. 받으면 정말 기뻐하겠지요?']);
}
const REP = (n, ...texts) => Array.from({ length: n }, () => texts).flat();
const PAGE = ['맑은 날, 청룡과 백룡이 물가에서 놀았어요.', '갑자기 먹구름이 몰려와 비가 쏟아졌어요.', '청룡과 백룡이 힘을 모아 물을 막았어요.', '비가 그치고 무지개가 떴어요.'];
// 특산물마다 어떤 체험인가(열여섯 가지). 표에 없는 옛 특산물은 네 지역으로 갈 상자에 담는다
// steps: 해낸 수에 맞춘 안내(없으면 hint 하나로). end의 한 문장에는 본뜬 우리나라 고장 이름이 들어간다
export function playOf(product, climate) {
  const fruit = climate === 'cold' ? ['사과', '빨간'] : ['귤', '주황'];
  return (
    {
      blanket: { kind: 'shear', title: '양털 깎기', hint: '털을 꾹 누른 채 쓱쓱 문질러서 깎아요.', last: '양털을 다 깎았어요!', end: () => '깎은 양털은 포근한 이불이 돼요. 전남 목포 고하도는 옛날에 이불 솜이 되는 목화를 키우던 섬이에요.' },
      farmer: {
        kind: 'pick', title: `${fruit[0]} 따기`, hint: `잘 익은 ${fruit[1]} ${fruit[0]}만 꾹 누른 채 바구니까지 끌어요.`, tap: '과일을 꾹 누른 채 바구니까지 끌어 보세요.', last: `잘 익은 ${josa(fruit[0], '을')} 다 땄어요!`,
        green: `초록 ${josa(fruit[0], '은')} 아직 덜 익었어요. 다음에 따게 남겨 둬요.`,
        end: () => `${josa(product.name, '은')} 이렇게 잘 익은 것만 골라 따요. 덜 익은 것은 기다렸다가 다시 따러 와요.${climate === 'cold' ? '' : ' 제주 서귀포에는 이런 귤나무가 자라요.'}`,
      },
      lunchbox: {
        kind: 'lunch', title: '도시락 싸기', hint: '칸은 다섯 개예요. 담고 싶은 반찬을 꾹 누른 채 도시락까지 끌어요.', tap: '반찬을 꾹 누른 채 도시락까지 끌어 보세요.', last: '뚜껑을 덮고 리본을 묶어요!',
        end: (dishes) => {
          const left = Object.keys(DISH).filter((k) => !dishes.includes(k)).map((k) => DISH[k]);
          return `칸이 다섯 개라서 골라 담았어요. 못 담은 것은 ${josa(left.join(', '), '이에요')}. 전북 김제는 넓은 들에서 쌀이 나는 곳이에요.`;
        },
      },
      doctor: { kind: 'care', title: '곰 인형 진찰하기', hint: CARE.heart, tap: '도구를 꾹 누른 채 빛나는 곳까지 끌어 보세요.', last: '곰돌이가 다 나았어요!', end: () => '의사는 물건을 만들지 않지만 아픈 곳을 낫게 해 줘요. 강원 평창에는 몸에 좋은 약초도 많이 나요.' },
      flowerpot: {
        kind: 'plant', title: '코스모스 피우기', hint: '물뿌리개를 꾹 누른 채 꽃밭 위를 쓱쓱 쓸어요.', last: '코스모스가 활짝 피었어요!',
        end: () => '전북 김제에서는 가을마다 들길에 코스모스가 길게 피어요. 그 꽃을 화분에 심어 이웃 마을에도 나눠요.',
      },
      tshirt: {
        kind: 'stamp', title: '무늬 찍기', hint: '도장을 하나 고르고, 티셔츠에서 마음에 드는 곳을 톡 눌러요.', last: '하나뿐인 티셔츠가 됐어요!',
        end: () => '전남 목포 고하도는 옛날에 목화를 키우던 섬이에요. 목화솜으로 실을 뽑고, 실로 천을 짜서 옷을 지어요.',
      },
      scientist: {
        kind: 'stars', title: '별자리 잇기', steps: [...REP(7, '빛나는 별을 꾹 누른 채 별을 따라 쭉 그어요.'), ...REP(4, '북두칠성을 찾았어요! 카시오페이아도 이어 그어 보세요.')], last: '북두칠성과 카시오페이아를 찾았어요!',
        end: () => '강원 대관령 옆 안반데기는 별이 잘 보이기로 이름난 배추밭 마을이에요. 과학자 선생님은 별자리 찾는 법을 가르쳐 줘요.',
      },
      lifeguard: {
        kind: 'ring', title: '튜브 던져 주기', hint: '튜브를 누른 채 인형 쪽으로 휙 밀고 손을 떼요.', last: '모두 튜브를 탔어요! 이제 안전해요.',
        end: () => '제주 서귀포는 따뜻한 남쪽 바닷가예요. 물놀이 안전 요원이 지켜 주면 여름 바다에서 마음 놓고 놀 수 있어요.',
      },
      bicycle: {
        kind: 'bike', title: '자전거 맞추기', steps: [...REP(2, '바퀴를 꾹 누른 채 빛나는 자리까지 끌어요.'), ...REP(5, '발판을 누른 채 빙글빙글 돌려요. 자전거가 달려요!')], last: '자전거가 씽씽 달려요!',
        end: () => '전북 김제는 들이 넓고 길이 평평해요. 그런 들길에서는 자전거를 타고 씽씽 달릴 수 있어요.',
      },
      campchair: {
        kind: 'camp', title: '바닷가 쉼터 차리기', steps: ['앉는 천을 꾹 누른 채 의자까지 끌어요.', '등받이 천도 끌어다 걸어요.', '의자 끝을 꾹 누른 채 옆으로 끌어서 활짝 펴요.', '의자를 꾹 누른 채 바닷가 자리까지 끌어요.', '파라솔을 끌어다 의자 옆에 세워요.'], last: '바닷가 쉼터가 다 됐어요!',
        end: () => '전남 목포 외달도는 바닷가에서 텐트를 치고 쉬는 섬이에요. 캠핑 의자가 있으면 어디서나 편안하게 쉴 수 있어요.',
      },
      musician: {
        kind: 'music', title: '산속 음악회', hint: '빛나는 건반을 톡톡 두드려요.', last: '‘작은 별’을 끝까지 쳤어요!',
        end: () => '강원 대관령에서는 여름마다 산속에서 음악제가 열려요. 음악가가 오면 마을이 노래로 가득해져요.',
      },
      festival: {
        kind: 'lamps', title: '축제 등 달기', hint: '등을 꾹 누른 채 줄까지 끌어요.', last: '등이 모두 켜졌어요! 축제 행렬이 지나가요.',
        end: () => '제주 서귀포에서는 가을마다 칠십리축제가 열려요. 축제 진행자가 있으면 모두 함께 즐길 수 있어요.',
      },
      picturebook: {
        kind: 'book', title: '용 이야기책 엮기', steps: PAGE.map((text, i) => `${i + 1}쪽: ${text} 어느 그림일까요?`), tap: '그림을 꾹 누른 채 빛나는 쪽까지 끌어 보세요.', last: '용 이야기책이 다 됐어요!',
        end: () => '전북 김제 벽골제에는 청룡과 백룡 이야기가 전해 내려와요. 책으로 엮으면 이웃 마을에서도 읽을 수 있어요.',
      },
      dogtoy: {
        kind: 'dog', title: '진돗개와 놀기', hint: '장난감을 누른 채 풀밭 쪽으로 휙 밀고 손을 떼요.', last: '진돗개가 신나게 놀았어요!',
        end: () => '전남 목포 가까이에 있는 진도에는 진돗개가 살아요. 귀가 쫑긋 서고 꼬리가 돌돌 말려 있어요.',
      },
      builder: {
        kind: 'roof', title: '지붕 고치기', steps: [...REP(2, '소나무 판자를 꾹 누른 채 지붕의 빈 곳까지 끌어요.'), ...REP(12, '망치로 못을 톡톡톡 두드려요. 세 번이면 쏙 들어가요.')], last: '지붕을 다 고쳤어요! 기술자가 연장 상자를 챙겨요.',
        end: () => '강원 대관령에는 옛집을 고칠 때 쓰는 소나무 숲이 있어요. 집 고치는 기술자는 이웃 마을 지붕도 고쳐 줘요.',
      },
      busdriver: {
        kind: 'bus', title: '바닷길 버스', hint: '운전대를 누른 채 왼쪽, 오른쪽으로 돌려요.', last: '모두 탔어요! 바닷길을 달려요.',
        end: () => '제주 서귀포에서는 버스가 바닷가 길을 따라 달려요. 버스 기사가 있으면 먼 곳도 편하게 갈 수 있어요.',
      },
    }[product.icon] ?? {
      kind: 'pack', title: product.as === 'person' ? '떠날 준비 하기' : `${product.name} 담기`, hint: '하나씩 꾹 누른 채 네 지역으로 갈 상자까지 끌어요.', tap: '꾹 누른 채 상자까지 끌어 보세요.', last: '네 상자에 다 담았어요!',
      end: () => (product.as === 'person' ? `${josa(product.name, '이')} 네 지역에서 쓸 것을 모두 챙겼어요. 이제 떠날 수 있어요.` : '네 상자에 다 담았어요. 하나는 우리 지역 몫, 셋은 이웃 지역 몫이에요.'),
    }
  );
}

// 실로폰 소리(0 도 ~ 7 높은 도). 소리 끄기 단추를 따르고, 방식은 ui/sound.mjs와 같은 진동자다
let audio = null;
function tone(step) {
  try {
    if (localStorage.getItem('happy-trade-sound') === 'off') return;
  } catch { /* 저장이 막힌 기기에서는 켠 채로 */ }
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    for (const [k, long, loud] of [[1, 0.9, 0.2], [4, 0.18, 0.05]]) { // 본음과 톡 치는 소리
      const [osc, gain, t] = [audio.createOscillator(), audio.createGain(), audio.currentTime];
      osc.frequency.value = 523.25 * k * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][step] / 12);
      gain.gain.setValueAtTime(loud, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + long);
    }
  } catch { /* 소리가 안 되는 기기에서도 놀이는 그대로 */ }
}

// 체험 한 판. 다 했거나 그만두면 끝난다. who: 끝난 뒤에 말해 줄 이
export async function playHands(ctx, island, who) {
  const { world } = ctx;
  const land = ctx.game().islands[island];
  const play = playOf(land.product, land.climate);
  const step = ctx.step().id;
  const dishes = [];
  document.body.classList.add('hands');
  try {
    for (let again = true; again; ) {
      dishes.length = 0;
      world.setInput(false); // 대화가 닫힐 때마다 걷기가 다시 켜지므로 판마다 끈다
      const done = await new Promise((finish) => {
        const todo = (n) => play.steps?.[n] ?? play.hint; // 손으로 무엇을 하는지
        const hint = h('small', null, todo(0));
        const tale = boast(land.product, island, land.climate);
        const guide = h('b', { role: 'status' }, tale[0]); // 옆 사람이 하는 말
        const line = (text) => guide.textContent !== text && (guide.textContent = text);
        const bar = h('u');
        const count = h('b', null, '');
        const go = h('button.sub.helper', { type: 'button', onclick: () => game?.step() }, '도와줘요');
        const el = h('div.handson', { role: 'group', 'aria-label': play.title, style: { '--isle': ISLANDS[island].color } },
          h('div.hands-top', null, h('b', null, play.title), h('span.hands-bar', null, bar), count),
          h('div.hands-foot', null, who?.type ? face(who.type, true, who.name) : who?.product ? art(`person-${who.product.icon}`, who.name, 'face') : null, h('p.hands-hint', null, guide, hint), go, h('button.sub', { type: 'button', onclick: () => end(false) }, '그만하기')));
        let game = null;
        let closed = false;
        const end = (ok) => {
          if (closed) return;
          closed = true;
          clearInterval(watch);
          clearTimeout(idle);
          point?.();
          removeEventListener('pointerdown', touched, true);
          removeEventListener('pointerup', touched, true);
          el.remove();
          game?.close();
          finish(ok);
        };
        const watch = setInterval(() => ctx.step().id !== step && end(false), 400); // 선생님이 다음 걸음으로 넘기면 바로 마친다
        // 손가락 안내: 처음 1초 뒤와 5초 넘게 가만히 있을 때마다 끌 것에서 놓을 곳까지 끄는 모습을 보여 준다. 손을 대면 바로 사라진다
        let point = null;
        let idle = 0;
        const guideIn = (ms) => {
          point?.();
          point = null;
          clearTimeout(idle);
          if (ms) idle = setTimeout(() => { point = finger(() => { const p = document.querySelector('.talk, .sheet') ? null : game?.path?.(); return p && Object.assign(p.map(([x, y]) => [x * canvas.clientWidth, y * canvas.clientHeight]), { quick: p.quick }); }); }, ms);
        };
        const canvas = document.getElementById('world');
        const touched = (e) => guideIn(e.type === 'pointerup' ? 5000 : 0);
        addEventListener('pointerdown', touched, true);
        addEventListener('pointerup', touched, true);
        guideIn(1000);
        let made = 0; // 이어서 해낸 수: 하나 할 때마다 소리가 한 음씩 높아진다
        const tell = (s) => {
          if (s.thud) return void sound(s.thud); // 도구가 닿는 순간의 낮은 소리(밝은 소리와 겹친다)
          const up = s.count > made;
          if (s.tone != null) tone(s.tone);
          if (up && s.count >= s.total) setTimeout(sound, s.tone == null ? 0 : 600, 'great');
          else if (up && s.tone == null) sound('hit', (s.count - 1) % 8);
          if (up && !s.dish && !s.stage) hint.textContent = todo(s.count);
          made = s.count;
          bar.style.width = `${(100 * s.count) / s.total}%`;
          count.textContent = `${s.count} / ${s.total}`;
          if (s.dish) dishes.push(s.dish);
          if (s.dish) line(DISH_SAY[s.dish]);
          else if (s.stage && s.count < s.total) line(CARE_SAY[s.stage]);
          else if (tale.length > 1) line(tale[Math.min(tale.length - 1, Math.floor((s.count / s.total) * tale.length))]);
          if (s.dish) hint.textContent = `${josa(DISH[s.dish], '을')} 담았어요. 빈칸이 ${s.total - s.count}개 남았어요.`;
          if (s.stage && s.count < s.total) hint.textContent = CARE[s.stage];
          if (s.note === 'drag') [hint.textContent] = [play.tap ?? todo(s.count), guideIn(200)]; // 누르기만 했으면 끄는 모습을 바로 보여 준다
          if (s.note === 'green') hint.textContent = play.green;
          if (s.note === 'order') hint.textContent = `그 그림은 다른 쪽 이야기예요. ${todo(s.count)}`;
          if (s.count >= s.total) [hint.textContent, go.disabled] = [play.last, true];
          if (s.done) end(true);
        };
        document.getElementById('stage').append(el);
        go.focus({ preventScroll: true }); // 글쇠로도 할 수 있게
        world.hands(play.kind, { island, icon: land.product.icon, colors: IDS.map((k) => ISLANDS[k].color), tell }).then((g) => {
          game = g;
          if (closed) g?.close();
          else if (!g) end(false);
        });
      });
      if (!done || ctx.step().id !== step) return false;
      again = (await talk({ who, text: play.end(dishes), color: ISLANDS[island].color, choices: [{ label: '한 번 더 하기', value: 'again' }, { label: '다 했어요', value: true, tone: 'main' }] })) === 'again';
    }
    return true;
  } finally {
    document.body.classList.remove('hands');
    if (ctx.step().id === step) world.setInput(true);
    ctx.touch();
  }
}
