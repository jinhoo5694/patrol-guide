/**
 * 한글 제목이 단어 중간에서 줄바뀜하지 않게 합니다 (CSS word-break: keep-all 대용).
 * 단어 안의 글자 사이에 WORD JOINER(U+2060)를 넣어, 띄어쓰기에서만 줄이 바뀌게 합니다.
 * 복사할 수 있는(selectable) 본문에는 쓰지 마세요. 제목·버튼처럼 짧은 글에만 씁니다.
 */
const WJ = '⁠';

export function keepAll(text: string): string {
  return text
    .split(/(\s+)/)
    .map(part => (/^\s+$/.test(part) ? part : Array.from(part).join(WJ)))
    .join('');
}

/**
 * 제목을 두 줄로 고르게 나눕니다. 띄어쓰기 자리 중 긴 쪽 글자 수가 가장 적은 곳에서
 * 나누고, 각 줄에 keepAll을 적용합니다. 단어가 하나뿐이면 keepAll만 적용합니다.
 * 예: '광주경찰서 관계성범죄 지역경찰 업무 매뉴얼' → '광주경찰서 관계성범죄\n지역경찰 업무 매뉴얼'
 */
export function balanceTwoLines(text: string): string {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) {
    return keepAll(text.trim());
  }
  let best = 1;
  let bestLonger = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = Array.from(words.slice(0, i).join(' ')).length;
    const b = Array.from(words.slice(i).join(' ')).length;
    const longer = Math.max(a, b);
    if (longer < bestLonger) {
      bestLonger = longer;
      best = i;
    }
  }
  return `${keepAll(words.slice(0, best).join(' '))}\n${keepAll(
    words.slice(best).join(' '),
  )}`;
}
