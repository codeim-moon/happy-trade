// 친구 마을 초대: 반에서 다른 태블릿의 모둠과 초대장을 주고받는다(규칙은 lesson.mjs의 invite).
// 정해 둔 말만 오간다. 온 초대장은 아이가 한가할 때 열리고, 나중으로 미루면 '초대' 단추에 남는다.
import { ISLANDS, isBroken, others } from '../engine.mjs';
import { INVITE_SAY, INVITE_WORD } from '../lesson.mjs';
import { BUILDINGS } from '../village.mjs';
import { josa } from '../ko.mjs';
import { toast } from './dom.mjs';
import { isOpen, talk } from './dialog.mjs';
import { DURI } from './ride.mjs';

const land = (id) => ISLANDS[id].name;
const STATE = { sent: '초대장을 보냈어요', yes: '우리 마을에 온대요!', no: '나중에 온대요', came: '다녀갔어요' };

export function createInvite(ctx) {
  const id = ctx.me.island;
  const told = new Map(); // 초대장마다 이 태블릿이 이미 알린 상태
  let timer = 0;
  const today = () => ctx.invites().filter((x) => x.turn === ctx.game().turn && (x.from === id || x.to === id));
  const chief = (k) => ({ type: k < 'C' ? 'girl' : 'boy', name: `${ctx.group(k)}모둠 ${land(k)} 촌장`, happy: true });
  const open = () => !ctx.solo && ctx.step().kind === 'day' && ctx.game().trade && ctx.game().step === 'turn' && !isBroken(ctx.game(), id);
  const friends = () => (open() ? others(id).filter((k) => ctx.seats()[k] === 'team' && !isBroken(ctx.game(), k)) : []);
  const mail = () => (open() ? today().filter((x) => x.to === id && x.state !== 'came') : []);
  const waiting = () => mail().filter((x) => x.state === 'sent').length;
  const free = () => !isOpen() && !ctx.away() && !ctx.opening() && !['busy', 'hands', 'riding', 'led'].some((c) => document.body.classList.contains(c));
  const send = (msg) => ctx.send({ type: 'invite', step: ctx.step().id, ...msg }).then(() => true, () => false); // 까닭은 방의 'error'가 알려 준다
  for (const x of ctx.invites()) if (x.from === id || x.state !== 'sent') told.set(x.n, x.state); // 새로고침하기 전에 본 소식은 다시 알리지 않는다

  // 온 초대장 읽기. 간다고 하면 바로 떠난다
  async function read(x) {
    const step = ctx.step().id;
    const go = await talk({ who: chief(x.from), color: ISLANDS[x.from].color, text: `촌장님~ ${INVITE_SAY[x.say](ctx.game(), x.from, id)}`, choices: [{ label: '나중에 갈래요', value: 'no' }, { label: '갈게요!', value: 'yes', tone: 'main' }] });
    if (!go || ctx.step().id !== step) return;
    if (x.state !== 'yes' && !(await send({ op: 'reply', n: x.n, yes: go === 'yes' }))) return;
    if (go === 'yes') await ctx.explore().called(x.from, x.n);
  }
  // 초대장 쓰기: 누구에게 → 뭐라고. 그 마을에서 온 초대장이 있으면 그것을 먼저 편다
  async function write() {
    const g = ctx.game();
    const step = ctx.step().id;
    const to = await talk({
      who: DURI, text: '어느 마을 촌장님을 초대할까?', wide: true,
      choices: friends().map((k) => {
        const x = today().find((y) => y.from === id && y.to === k);
        const letter = mail().some((y) => y.from === k);
        return { label: `${ctx.group(k)}모둠 ${land(k)}`, sub: letter ? '초대장이 와 있어요!' : x ? STATE[x.state] : `${josa(BUILDINGS[g.towns?.[k]?.built[0]]?.name ?? '집', '이')} 있는 마을`, art: `town-${g.towns?.[k]?.built[0] ?? 'shop'}`, value: k, off: !!x && !letter, me: `${land(k)} 촌장님을 부르자!` };
      }),
    });
    if (!to || ctx.step().id !== step) return;
    const letter = mail().find((y) => y.from === to);
    if (letter) return read(letter);
    const say = await talk({ who: DURI, text: `${land(to)} 촌장님에게 뭐라고 할까?`, wide: true, choices: Object.entries(INVITE_SAY).filter(([k]) => k !== 'swap' || ctx.explore().knows(to)).map(([value, text]) => ({ value, label: text(g, id, to) })) });
    if (!say || ctx.step().id !== step) return;
    if (await send({ op: 'send', to, say })) toast(`${land(to)}에 초대장을 보냈어요!`, { icon: 'ui-balloon' });
  }
  const press = () => (waiting() ? read(mail().find((x) => x.state === 'sent')) : write());

  // 새 소식 알리기. 다른 일을 하는 중이면 끝날 때까지 기다린다
  function tick() {
    clearTimeout(timer);
    const news = today().find((x) => told.get(x.n) !== x.state && (x.from === id ? x.state !== 'sent' : x.state === 'sent'));
    if (!news || !open()) return;
    if (!free()) return void (timer = setTimeout(tick, 600));
    told.set(news.n, news.state);
    if (news.to === id) return void read(news).catch(console.error);
    toast({ yes: `${land(news.to)} 촌장님이 우리 마을에 온대요!`, no: `${land(news.to)} 촌장님은 나중에 온대요.`, came: `${land(news.to)} 촌장님이 다녀갔어요. “${INVITE_WORD[news.word]}”` }[news.state], { icon: 'ui-balloon' });
    timer = setTimeout(tick, 600);
  }
  return { friends, waiting, shown: () => friends().length > 0 || mail().length > 0, press, write, tick };
}
