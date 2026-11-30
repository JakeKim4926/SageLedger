// 공유 버튼 표시 규칙 (순수 함수). 상태는 서버(services/shareState.ts)가 판단하고 화면은 그리기만 한다 (docs/spec.md 4.4).

import type { PrevShare, ShareReply, ShareState } from "../../../shared/api";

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

/** S9 캡처 미납 줄: "회원3 2개월, 회원12 4개월" (개수는 PC 가 판정한 달 목록의 길이, summary.unpaid 순서 그대로) */
export function captureUnpaidText(unpaid: { name: string; months: string[] }[]): string {
  return unpaid.map((u) => `${u.name} ${u.months.length}개월`).join(", ");
}

/**
 * S8 이 보낼 직전 달 (spec 4.4). 주소의 ?month= 가 서버가 보낼 수 있다고 준 직전 달과 같을 때만, 아니면 null (보는 달 화면).
 * 문구·캡처·완료 요청이 모두 이 값 하나로 갈라진다.
 */
export function prevTarget(reply: ShareReply, monthParam: string | null): ShareReply["prev"] {
  return reply.prev && reply.prev.month === monthParam ? reply.prev : null;
}

/**
 * 주소의 ?month= 가 지금 보낼 수 있는 달(보는 달·직전 달)이 아니면 그 달 (시안 36번: 열어 둔 사이 달이 바뀜). 아니면 null.
 * 형식이 틀린 값은 없는 것으로 본다.
 */
export function expiredMonth(reply: ShareReply, monthParam: string | null): string | null {
  if (!monthParam || !/^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam)) return null;
  return monthParam === reply.share.month || monthParam === reply.prev?.month ? null : monthParam;
}

/** 직전 달을 보낼 때의 화면 상태: 처음 보내기 = 전송 가능, 보낸 적 있음 = 완료 (잠김·반영 필요는 없다) */
export function prevView(prev: PrevShare): ShareState {
  return { state: prev.done_at ? "done" : "ready", month: prev.month, opens_at: "", done_at: prev.done_at, next_opens_at: null };
}

/**
 * 직전 달 저장 파일 이름 "F.I.T_2026-10_정산.png" (시안 31번). 모임 이름의 빈칸과 파일 이름에 못 쓰는 글자는 빼고,
 * 남는 게 없으면 모임 ID 를 쓴다.
 */
export function captureFileName(groupName: string, groupId: string, ym: string): string {
  const name = groupName.replace(/[\s/\\:*?"<>|]+/g, "").replace(/^\.+/, "");
  return `${name || groupId}_${ym}_정산.png`;
}
