// 공유 버튼 표시 규칙 (순수 함수). 상태는 서버(services/shareState.ts)가 판단하고 화면은 그리기만 한다 (docs/spec.md 4.4).

import type { ShareState } from "../../../shared/api";

/**
 * 화면 타이머가 다 됐을 때 상태를 한 번 다시 받아올 시각 (ms). 잠김은 opens_at, 지난달 완료는 next_opens_at.
 * 이미 지난 시각은 빼고 가장 이른 것. 없으면 null (매초 서버에 묻지 않는다)
 */
export function nextRefetchAt(shares: ShareState[], nowMs: number): number | null {
  const times = shares
    .flatMap((s) => [s.state === "locked" ? s.opens_at : null, s.state === "done" ? s.next_opens_at : null])
    .filter((t): t is string => t !== null)
    .map((t) => new Date(t).getTime())
    .filter((t) => t > nowMs);
  return times.length ? Math.min(...times) : null;
}
