// 회칙 표시 규칙 (순수 함수).

/**
 * 정리된 회칙 HTML 에 글자가 있는 큰 제목(h1)이 있는지. 없으면 화면 읽기용 숨은 제목 "회칙·공지"를 둔다.
 * (마크다운이 아니라 그려질 HTML 로 판정: 원시 <h1>·인용 안 제목·지워져 빈 제목까지 맞게)
 */
export function hasTitle(html: string): boolean {
  return [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].some((m) => (m[1] ?? "").replace(/<[^>]*>/g, "").trim() !== "");
}

/** 회칙 마크다운의 첫 문단 한 줄 (제목·빈 줄 제외, 목록·인용 기호는 떼어 냄). 홈 카드 미리보기용 */
export function rulesPreview(md: string): string {
  const line = md
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith("#"));
  return (line ?? "").replace(/^([-*>]|\d+\.)\s*/, "");
}
