import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { CheckSpinner } from "../components/ui/CheckSpinner";
import { Icon } from "../components/ui/Icon";
import { LogoMark } from "../components/ui/Logo";
import { Skeleton } from "../components/ui/Skeleton";
import type { Bundle } from "../../shared/contract";
import { shortDate } from "../../shared/time";
import { GROUP_TABS, tabHref } from "./tabs";

export interface TopBarProps {
  groupId: string;
  /** null = 이름 자리 (loading 이면 스켈레톤, 아니면 SageLedger) */
  bundle: Bundle | null;
  loading: boolean;
  active: string;
  /** 관리자로 보는 중이면 "관리자" 배지 + 대시보드 링크 */
  admin: boolean;
  onMenu: () => void;
  onLogout: () => void;
  /** W8 엑셀: 만드는 중이면 기다림, 장부가 없으면(불러오는 중·실패) 꺼짐 */
  excelMaking: boolean;
  onExcel: () => void;
}

/** 상단 영역: 로고 + 모임 이름 + 마지막 반영일 + (PC) 메뉴·엑셀·로그아웃 / (폰) 더보기 (design/mockup/src/components/AppShell.tsx TopBar) */
export function TopBar({ groupId, bundle, loading, active, admin, onMenu, onLogout, excelMaking, onExcel }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-(--sl-topbar-h) max-w-(--sl-content-max) items-center gap-3 px-(--sl-pad-page) lg:gap-6">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark size={28} />
          <div className="min-w-0">
            {bundle ? (
              <>
                <p className="flex items-center gap-2">
                  <span className="truncate text-card leading-tight" title={bundle.group.name}>
                    {bundle.group.name}
                  </span>
                  {admin && <Badge tone="ink">관리자</Badge>}
                </p>
                <p className="text-caption text-fg-muted">{shortDate(bundle.generated_at)} 반영</p>
              </>
            ) : loading ? (
              <span className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-14" />
              </span>
            ) : (
              <p className="text-card leading-tight">SageLedger</p>
            )}
          </div>
        </div>

        <nav aria-label="주 메뉴" className="hidden h-full items-center gap-1 lg:flex">
          {GROUP_TABS.map((t) => {
            const selected = t.path === active;
            return (
              <Link
                key={t.path}
                to={tabHref(groupId, t)}
                aria-current={selected ? "page" : undefined}
                className={`inline-flex min-h-10 items-center text-body transition-colors duration-(--sl-duration) ${
                  selected
                    ? "rounded-pill bg-ink px-4 font-bold text-on-ink"
                    : "rounded-pill px-4 text-fg-muted ring-line-strong ring-inset hover:text-fg hover:ring-1"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          {admin && (
            <Link
              to="/admin"
              className="inline-flex min-h-(--sl-touch) items-center gap-1 px-2 text-body font-semibold text-gold underline-offset-4 hover:underline"
            >
              관리자 대시보드
            </Link>
          )}
          <Button variant="secondary" onClick={onExcel} disabled={!bundle} busy={excelMaking}>
            <span className="inline-flex size-4.5 items-center justify-center">{excelMaking ? <CheckSpinner size={18} /> : <Icon name="download" size={18} />}</span>
            {/* 글자가 바뀌어도 폭이 그대로이게 긴 문구 자리를 겹쳐 둔다 (시안 ExcelLabel) */}
            <span className="grid">
              <span aria-hidden="true" className="invisible col-start-1 row-start-1">
                엑셀 만드는 중…
              </span>
              <span aria-hidden="true" className="invisible col-start-1 row-start-1">
                엑셀 내려받기
              </span>
              <span className="col-start-1 row-start-1">{excelMaking ? "엑셀 만드는 중…" : "엑셀 내려받기"}</span>
            </span>
          </Button>
          <Button variant="quiet" onClick={onLogout}>
            로그아웃
          </Button>
        </div>
        <button
          type="button"
          onClick={onMenu}
          aria-label="메뉴"
          className="-mr-2 ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-md text-fg lg:hidden"
        >
          <Icon name="more" />
        </button>
      </div>
    </header>
  );
}
