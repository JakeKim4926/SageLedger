// 회칙 표시 규칙 (순수 함수).

/** 회칙 마크다운의 첫 문단 한 줄 (제목·빈 줄 제외, 목록·인용 기호는 떼어 냄). 홈 카드 미리보기용 */
export function rulesPreview(md: string): string {
  const line = md
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith("#"));
  return (line ?? "").replace(/^([-*>]|\d+\.)\s*/, "");
}
