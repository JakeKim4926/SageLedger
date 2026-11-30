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

/** "2026-11" → "2026-12" */
export function nextYearMonth(ym: YearMonth): YearMonth {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** 서버 시각(UTC ISO) → 한국 시간 "11/30 21:04" */
export function kstMdHm(iso: string): string {
  const k = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  return `${k.getUTCMonth() + 1}/${k.getUTCDate()} ${String(k.getUTCHours()).padStart(2, "0")}:${String(k.getUTCMinutes()).padStart(2, "0")}`;
}

/** 그 달 말일 "10/31" (직전 달 안내 한 줄의 기준일, 시안 30번) */
export function lastDayLabel(ym: YearMonth): string {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return `${m}/${new Date(Date.UTC(y, m, 0)).getUTCDate()}`;
}

/** 서버 시각(UTC ISO) → 화면 읽기용 한국 시간 "11월 2일 21시 4분" */
export function kstSpoken(iso: string): string {
  const k = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${k.getUTCHours()}시 ${k.getUTCMinutes()}분`;
}

/** PC 가 쓰는 KST 시각 문자열 "2026-11-30T21:00:00" → "11/30 21:00" */
export function pcMdHm(kst: string): string {
  return `${shortDate(kst)} ${kst.slice(11, 16)}`;
}

/** 남은 시간 "D-3 04:12:55" (target 까지, 지나면 D-0 00:00:00) */
export function countdownText(target: string, nowMs: number): string {
  const left = Math.max(0, Math.floor((new Date(target).getTime() - nowMs) / 1000));
  const d = Math.floor(left / 86400);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `D-${d} ${pad(Math.floor((left % 86400) / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`;
}
