// 그룹 화면 탭 (docs/spec.md 6장 화면 주소). PC 상단 메뉴와 폰 하단 탭이 같이 쓴다.

import type { IconName } from "../components/ui/Icon";

export interface GroupTab {
  /** /g/:id 뒤에 붙는 주소 ("" = 홈) */
  path: string;
  label: string;
  icon: IconName;
}

export const GROUP_TABS: GroupTab[] = [
  { path: "", label: "홈", icon: "home" },
  { path: "deposits", label: "입금", icon: "table" },
  { path: "ledger", label: "입출금", icon: "arrows" },
  { path: "stats", label: "통계", icon: "chart" },
  { path: "rules", label: "회칙", icon: "book" },
];

export function tabHref(groupId: string, tab: GroupTab): string {
  const base = `/g/${encodeURIComponent(groupId)}`;
  return tab.path ? `${base}/${tab.path}` : base;
}

/** 지금 주소에 맞는 탭 ("/g/fit/ledger" → ledger) */
export function activeTab(pathname: string): GroupTab["path"] {
  return pathname.split("/")[3] ?? "";
}
