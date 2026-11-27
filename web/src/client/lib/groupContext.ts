// 그룹 화면(S2~S6)이 같이 쓰는 묶음. app/GroupLayout 이 한 번 받아 Outlet context 로 넘긴다.

import { useOutletContext } from "react-router";
import type { Bundle } from "../../shared/contract";

export interface GroupContext {
  groupId: string;
  /** null = 처음 불러오는 중 (화면마다 자기 스켈레톤을 그린다) */
  bundle: Bundle | null;
}

export function useGroupBundle(): GroupContext {
  return useOutletContext<GroupContext>();
}
