import { useEffect, useRef } from "react";
import type { ShareState } from "../../../../shared/api";
import { hasStaleLock, planRefetch } from "../share";

/**
 * 공유 상태를 다시 받을 때 (S7·S8, docs/spec.md 4.4): 열리는 시각·이번 달이 열리는 시각이 되면 한 번.
 * 다시 받았는데 브라우저 시계가 서버보다 빨라 아직 잠김이면 5초 간격으로 최대 3번만 더 묻는다. 매초 묻지 않는다.
 */
export function useShareRefetch(shares: ShareState[] | null, refetch: () => void): void {
  const retries = useRef(0);
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  });
  useEffect(() => {
    if (!shares) return;
    const now = Date.now();
    if (!hasStaleLock(shares, now)) retries.current = 0;
    const plan = planRefetch(shares, now, retries.current);
    if (!plan) return;
    const t = window.setTimeout(() => {
      if (plan.retry) retries.current += 1;
      refetchRef.current();
    }, plan.delayMs);
    return () => window.clearTimeout(t);
  }, [shares]);
}
