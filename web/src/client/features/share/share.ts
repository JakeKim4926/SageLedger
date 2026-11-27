// 공유 버튼 표시 규칙 (순수 함수). 상태는 서버(services/shareState.ts)가 판단하고 화면은 그리기만 한다 (docs/spec.md 4.4).

import type { ShareState } from "../../../shared/api";

/**
 * 상태를 한 번 다시 받아올 시각 (ms). 잠김은 열리는 시각(opens_at), 지난달을 보는 동안은 이번 달이 열리는 시각(next_opens_at).
 * 이미 지난 시각은 빼고 가장 이른 것. 없으면 null (매초 서버에 묻지 않는다)
 */
export function nextRefetchAt(shares: ShareState[], nowMs: number): number | null {
  const times = shares
    .flatMap((s) => [s.state === "locked" ? s.opens_at : null, s.next_opens_at])
    .filter((t): t is string => t !== null)
    .map((t) => new Date(t).getTime())
    .filter((t) => t > nowMs);
  return times.length ? Math.min(...times) : null;
}

/** 열리는 시각이 지났는데 아직 잠김인 것이 있는지 (브라우저 시계가 서버보다 빠를 때) */
export function hasStaleLock(shares: ShareState[], nowMs: number): boolean {
  return shares.some((s) => s.state === "locked" && new Date(s.opens_at).getTime() <= nowMs);
}

/** 시계가 빨라 아직 잠김일 때 더 묻는 간격·횟수 (spec 4.4) */
export const STALE_RETRY_MS = 5_000;
export const STALE_RETRY_MAX = 3;

/**
 * 다음에 다시 받을 때까지 기다릴 시간. retries = 시계 차이로 이미 더 물어본 횟수.
 * 열린 뒤에도 아직 잠김이면 5초 뒤 (최대 3번), 아니면 다음 열리는 시각 + 1초 (서버 시각과 조금 어긋나도 열린 뒤에 묻도록). 없으면 null
 */
export function planRefetch(shares: ShareState[], nowMs: number, retries: number): { delayMs: number; retry: boolean } | null {
  if (hasStaleLock(shares, nowMs) && retries < STALE_RETRY_MAX) return { delayMs: STALE_RETRY_MS, retry: true };
  const at = nextRefetchAt(shares, nowMs);
  return at === null ? null : { delayMs: Math.min(at - nowMs + 1000, 2 ** 31 - 1), retry: false };
}

/** S9 캡처 미납 줄: "회원3 2개월, 회원12 4개월" (개수는 PC 가 판정한 달 목록의 길이, spec 4.4 문구와 같은 순서) */
export function captureUnpaidText(unpaid: { name: string; months: string[] }[]): string {
  return unpaid.map((u) => `${u.name} ${u.months.length}개월`).join(", ");
}
