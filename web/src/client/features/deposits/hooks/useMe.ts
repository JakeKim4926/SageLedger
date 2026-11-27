// "내 이름" 선택은 이 기기에만 기억한다 (spec 4.2 W4). 그룹마다 따로.

import { useCallback, useState } from "react";

export function useMe(groupId: string): [string | null, (id: string | null) => void] {
  const key = `sageledger.me.${groupId}`;
  const [me, setMeState] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const setMe = useCallback(
    (id: string | null) => {
      setMeState(id);
      try {
        if (id === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, id);
      } catch {
        // 저장소를 못 쓰는 환경이면 이번 방문 동안만 기억
      }
    },
    [key],
  );
  return [me, setMe];
}
