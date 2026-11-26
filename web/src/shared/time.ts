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
