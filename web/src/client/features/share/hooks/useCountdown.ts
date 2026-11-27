import { useEffect, useState } from "react";
import { countdownText } from "../../../../shared/time";

/** 1초마다 남은 시간 "D-3 04:12:55". 서버에 묻지 않고 브라우저 안에서만 돈다 (docs/spec.md 4.4) */
export function useCountdown(target: string | null): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return;
    setNow(Date.now()); // 목표가 새로 생겼을 때 첫 1초도 맞게
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [target]);
  return target ? countdownText(target, now) : "";
}
