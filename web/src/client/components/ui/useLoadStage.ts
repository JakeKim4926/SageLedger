import { useEffect, useRef, useState } from "react";

export type LoadStage = "quiet" | "wait" | "slow";

/**
 * 기다린 시간에 따른 단계 (design/states.md 1번, design/mockup/src/components/Loader.tsx):
 * 0.3초 안에 끝나면 아무것도 안 보이고(quiet) → 로더(wait) → 3초 넘으면 문구 바뀜(slow) → 10초면 onTimeout
 * (다시 시도의 시간 초과도 10초로 맞춘다: app/GroupLayout LOAD_TIMEOUT_MS).
 * active 가 false 가 되면 처음(quiet)으로 돌아간다.
 */
export function useLoadStage(active: boolean, onTimeout: () => void): LoadStage {
  const [stage, setStage] = useState<LoadStage>("quiet");
  const timeoutRef = useRef(onTimeout);
  useEffect(() => {
    timeoutRef.current = onTimeout;
  });
  useEffect(() => {
    if (!active) return;
    const timers = [
      window.setTimeout(() => setStage("wait"), 300),
      window.setTimeout(() => setStage("slow"), 3000),
      window.setTimeout(() => timeoutRef.current(), 10000),
    ];
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      setStage("quiet");
    };
  }, [active]);
  return stage;
}
