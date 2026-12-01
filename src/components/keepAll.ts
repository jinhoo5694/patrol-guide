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
