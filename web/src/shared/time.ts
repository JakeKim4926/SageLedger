// 한국 시간(KST, UTC+9) 기준 날짜 계산. Worker 는 UTC 로 돌므로 월 판단은 반드시 여기 함수로 한다.

import type { YearMonth } from "./contract";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 그 순간의 KST 달. */
export function kstYearMonth(at: Date): YearMonth {
  const k = new Date(at.getTime() + KST_OFFSET_MS);
  return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function previousYearMonth(ym: YearMonth): YearMonth {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/** 그 달 말일 00:00 KST (공유 버튼이 열리는 시각, 명세 4.4 Q5). */
export function shareOpensAt(ym: YearMonth): Date {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1, lastDay) - KST_OFFSET_MS);
}

/** PC 가 쓰는 KST 시각 문자열("2026-10-30T13:34:21", 시간대 없음) → Date. */
export function parseKst(text: string): Date {
  const [d = "", t = "00:00:00"] = text.split("T");
  const [y, mo, day] = d.split("-").map(Number) as [number, number, number];
  const [h = 0, mi = 0, s = 0] = t.split(":").map(Number);
  return new Date(Date.UTC(y, mo - 1, day, h, mi, s) - KST_OFFSET_MS);
}

// ── 화면 표시용 (PC 가 쓰는 KST 문자열 "2026-11-26T09:00:00" 을 그대로 자른다) ──

/** 그 시각이 속한 달. 화면의 "이번 달" = monthOfKst(bundle.generated_at) (docs/spec.md 4.2 화면의 기준일) */
export function monthOfKst(text: string): YearMonth {
  return text.slice(0, 7);
}

/** "2026-11" → "11월" */
export function monthName(ym: YearMonth): string {
  return `${Number(ym.slice(5, 7))}월`;
}

/** "2026-11" → "2026년 11월" */
export function yearMonthLabel(ym: YearMonth): string {
  return `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;
}

/** "2026-11-26…" → "11/26" */
export function shortDate(text: string): string {
  return `${Number(text.slice(5, 7))}/${Number(text.slice(8, 10))}`;
}

/** 차트 가로축 달: 1월만 연도를 붙인다 ("26년 1월", "3월") */
export function monthTick(ym: YearMonth): string {
  return ym.endsWith("-01") ? `${ym.slice(2, 4)}년 1월` : `${Number(ym.slice(5, 7))}월`;
}
