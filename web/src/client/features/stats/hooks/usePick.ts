import { useCallback, useState } from "react";
import { useCanHover } from "../../../lib/media";

/**
 * 차트 누르기: 마우스 기기는 바로 그 화면으로 이동, 터치 기기는 먼저 고르기만 한다
 * (툴팁을 보려고 누른 손가락이 화면을 넘겨 버리지 않게). 고른 값은 카드 아래 링크에 반영된다.
 * 반환: [고른 값, 누르기, 터치 기기인지]
 */
export function usePick<T>(initial: T, go: (v: T) => void): [T, (v: T | undefined) => void, boolean] {
  const canHover = useCanHover();
  const [picked, setPicked] = useState(initial);
  const pick = useCallback(
    (v: T | undefined) => {
      if (v === undefined) return;
      if (canHover) go(v);
      else setPicked(v);
    },
    [canHover, go],
  );
  return [picked, pick, !canHover];
}
