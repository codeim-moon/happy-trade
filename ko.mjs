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
