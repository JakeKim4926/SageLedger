import type { ReactNode } from "react";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { LogoMark } from "../components/ui/Logo";
import { useLogout } from "./useLogout";

export interface BareShellProps {
  /** 로그인 전일 수도 있는 화면(없는 주소)은 로그아웃을 두지 않는다 */
  logout?: boolean;
  /** 로고 옆 배지 (관리자 화면: "관리자") */
  badge?: string;
  /** 로고를 누르면 가는 곳 (관리자 화면은 /admin) */
  home?: string;
  children: ReactNode;
}

/**
 * 메뉴 없는 화면 틀: 로고 + (로그아웃). 모임 메뉴를 보일 수 없는 상태(장부 없음·다른 모임·없는 주소)에 쓴다.
 * 관리자 화면(S7·S8)도 배지를 붙여 이 틀을 쓴다 (design/mockup/src/components/AppShell.tsx BareShell·AdminShell).
 */
export function BareShell({ logout = true, badge, home = "/", children }: BareShellProps) {
  const doLogout = useLogout();
  return (
    <div className="min-h-dvh pb-[max(env(safe-area-inset-bottom),--spacing(6))]">
      <header className="sticky top-0 z-30 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-(--sl-topbar-h) max-w-(--sl-content-max) items-center gap-3 px-(--sl-pad-page)">
          <Link to={home} className="flex min-h-(--sl-touch) min-w-0 items-center gap-3">
            <LogoMark size={28} decorative />
            <span className="text-card leading-tight">SageLedger</span>
          </Link>
          {badge && <Badge tone="ink">{badge}</Badge>}
          {logout && (
            <Button variant="quiet" className="-mr-2 ml-auto shrink-0" onClick={() => void doLogout()}>
              로그아웃
            </Button>
          )}
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
