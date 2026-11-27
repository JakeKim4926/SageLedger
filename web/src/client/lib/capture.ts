// S9 캡처 화면이 받는 데이터 (spec 7.2). 서버를 거치지 않고 PC 의 Playwright 가 페이지를 열기 전에 넣는다:
//   page.add_init_script("window.__SAGE_CAPTURE__ = {...}")
// 정적 페이지라 인증이 없고, 이 값 말고는 아무 데이터도 받지 않는다.

import { SCHEMA_VERSION, type Bundle, type MonthSummary } from "../../shared/contract";

export interface CapturePayload {
  bundle: Bundle & { summary: MonthSummary };
  /** 회원 ID → 아바타 그림 (data: 주소). 없으면 이름 첫 글자 */
  avatars: Record<string, string>;
}

declare global {
  interface Window {
    __SAGE_CAPTURE__?: unknown;
  }
}

/** 넣은 값을 꺼낸다. 규격 버전이 다르거나 월말 요약이 없으면 null (찍을 것이 없음) */
export function readCapturePayload(raw: unknown): CapturePayload | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { bundle, avatars } = raw as { bundle?: Partial<Bundle>; avatars?: unknown };
  if (!bundle || bundle.schema_version !== SCHEMA_VERSION || !bundle.summary) return null;
  const pics: Record<string, string> = {};
  if (typeof avatars === "object" && avatars !== null)
    for (const [id, src] of Object.entries(avatars)) if (typeof src === "string" && src.startsWith("data:image/")) pics[id] = src;
  return { bundle: bundle as CapturePayload["bundle"], avatars: pics };
}
