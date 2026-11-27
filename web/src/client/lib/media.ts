// 화면 크기·입력 방식 (design/mockup/src/lib/direction.ts 의 useMediaQuery 계열).

import { useEffect, useState } from "react";

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/** PC 배치 (Tailwind lg, 64rem) */
export const useIsDesktop = (): boolean => useMediaQuery("(min-width: 64rem)");

/** 마우스처럼 올려 볼 수 있는 기기 */
export const useCanHover = (): boolean => useMediaQuery("(hover: hover) and (pointer: fine)");
