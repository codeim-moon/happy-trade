// 우리말 조사 붙이기. josa('도시락', '을') → '도시락을', josa('의사', '을') → '의사를'
const PAIRS = { 은: ['은', '는'], 이: ['이', '가'], 을: ['을', '를'], 과: ['과', '와'], 으로: ['으로', '로'], 이에요: ['이에요', '예요'], 이라: ['이라', '라'], 이나: ['이나', '나'] };
export function josa(word, kind) {
  const pair = PAIRS[kind];
  const code = String(word).trim().charCodeAt(String(word).trim().length - 1) - 0xac00;
  if (!pair) return word + kind;
  if (code < 0 || code > 11171) return word + pair[1];
  const last = code % 28;
  // '로'는 받침이 없거나 ㄹ 받침일 때
  const closed = kind === '으로' ? last !== 0 && last !== 8 : last !== 0;
  return word + (closed ? pair[0] : pair[1]);
}

// 읽을 수 있는 글자의 수. 'ㅋㅋㅋ'나 '!!!'는 0이다.
export const letters = (text) => (String(text ?? '').match(/[가-힣a-zA-Z0-9]/g) ?? []).length;

export const DAY = ['', '첫째 날', '둘째 날', '셋째 날', '넷째 날', '다섯째 날', '여섯째 날', '일곱째 날', '여덟째 날', '아홉째 날'];

// 뜻을 알기 어려운 글(같은 글자만, ㅋㅋㅋ, 가나다라). 막지 않고 한 번 되묻는 데만 쓴다
export const babble = (text) => {
  const s = text.replace(/[^가-힣ㄱ-ㅣa-z]/gi, '');
  return s.length > 1 && (!/[가-힣]/.test(s) || new Set(s).size === 1 || /가나다|아자차|abc|asdf/i.test(s) || /^(몰라|모름|모르겠|그냥|없어|없음|글쎄)[가-힣]{0,3}$/.test(s));
};
// 보고서의 짧은 칸들을 한 문장씩 잇는다. 잔치에서는 줄을 나눠 읽고, 보낼 때는 한 글로 붙인다
export const homeStory = (said) => homeLines(said).join(' ');
export const homeLines = ({ home, from, where = '', give, come = '몰라' }) => {
  const [a, b] = [home, from].map((x) => x.replace(/[\s.!?~]+$/, ''));
  const c = where.replace(/(에서|이에요|예요).*$|[\s.!?~]+$/, ''); // 온 지역. 물건 칸에 벌써 적었으면 두 번 말하지 않는다
  const land = c && !babble(c) && !b.includes(c) ? c : '다른 지역';
  return [ // 끝내 '몰라'라고 쓴 칸은 잔치에서 읽지 않는다
    [home, `우리가 사는 곳의 자랑은 ${/요$/.test(a) ? a : josa(a, '이에요')}.`],
    [from, `${/요$/.test(b) ? b : `${josa(b, '은')} ${land}에서 왔어요`}.`],
    [give, `${give}${/[.!?~]$/.test(give) ? '' : '.'}`],
    [come, `우리 지역에 와 주면 좋을 사람은 ${come}${/[.!?~]$/.test(come) ? '' : '.'}`],
  ].filter(([said]) => !babble(said)).map(([, text]) => text);
};
