// 회칙 마크다운 → 안전한 HTML (docs/spec.md W7). marked 로 바꾸고 DOMPurify 로 허용 요소만 남긴다.
// DOMPurify 는 브라우저(DOM)가 있어야 해서 순수 함수 파일(rules.ts)과 나눈다. 확인은 qa(실제 브라우저)에서.

import DOMPurify from "dompurify";
import { marked } from "marked";

/** 마크다운이 만드는 글 요소 중 시안(.sl-prose)에 모양이 있는 것만. 그림·입력칸·틀·스크립트·style·코드 블록은 없다 */
const ALLOWED_TAGS = [
  "h1", "h2", "h3", "p", "br", "hr",
  "ul", "ol", "li", "blockquote",
  "table", "thead", "tbody", "tr", "th", "td",
  "strong", "em", "del", "s", "a",
];
const ALLOWED_ATTR = ["href", "title", "start"];

// 회칙 전용 인스턴스 (훅이 다른 곳의 DOMPurify 에 걸리지 않게)
const purify = DOMPurify(window);
// 다른 사이트 링크: 지금 창에서 열되 우리 주소를 넘기지 않게
purify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName !== "A") return;
  node.removeAttribute("rel");
  const href = node.getAttribute("href");
  if (!href) return;
  try {
    if (new URL(href, window.location.href).origin !== window.location.origin) node.setAttribute("rel", "noopener noreferrer");
  } catch {
    // 주소로 읽을 수 없는 href 는 그대로 (DOMPurify 가 위험한 것은 이미 지웠다)
  }
});

export function renderRules(md: string): string {
  const html = marked.parse(md, { async: false, gfm: true });
  return purify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false });
}
