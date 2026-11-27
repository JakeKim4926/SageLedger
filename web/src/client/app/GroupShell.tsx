import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { BottomSheet } from "../components/ui/BottomSheet";
import { Icon } from "../components/ui/Icon";
import type { Bundle } from "../../shared/contract";
import { BottomTabs } from "./BottomTabs";
import { TopBar } from "./TopBar";
import { useLogout } from "./useLogout";

export interface GroupShellProps {
  groupId: string;
  bundle: Bundle | null;
  loading: boolean;
  active: string;
  admin: boolean;
  children: ReactNode;
}

/** 그룹 화면 틀: 상단 영역 + 본문 + 폰 하단 탭 + 더보기 시트 (design/mockup/src/components/AppShell.tsx) */
export function GroupShell({ groupId, bundle, loading, active, admin, children }: GroupShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const logout = useLogout();
  return (
    <div className="min-h-dvh pb-[calc(var(--sl-tabbar-h)+env(safe-area-inset-bottom))] lg:pb-0">
      <TopBar
        groupId={groupId}
        bundle={bundle}
        loading={loading}
        active={active}
        admin={admin}
        onMenu={() => setMenuOpen(true)}
        onLogout={() => void logout()}
      />
      <main>{children}</main>
      <BottomTabs groupId={groupId} active={active} />
      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="메뉴">
        <ul className="flex flex-col px-(--sl-pad-page) pb-2">
          {admin && (
            <li className="border-b border-line">
              <Link to="/admin" className="flex min-h-12 w-full items-center gap-3 text-body font-semibold text-gold">
                <Icon name="home" size={20} />
                관리자 대시보드
              </Link>
            </li>
          )}
          <li>
            <button type="button" onClick={() => void logout()} className="flex min-h-12 w-full items-center gap-3 text-body text-fg">
              <Icon name="logout" size={20} />
              로그아웃
            </button>
          </li>
        </ul>
      </BottomSheet>
    </div>
  );
}
