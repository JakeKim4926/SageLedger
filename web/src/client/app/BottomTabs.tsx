import { Link } from "react-router";
import { Icon } from "../components/ui/Icon";
import { GROUP_TABS, tabHref } from "./tabs";

/** 폰 하단 탭 (홈 바 안전 영역 포함). PC 에서는 숨김 (design/mockup/src/components/AppShell.tsx BottomTabs) */
export function BottomTabs({ groupId, active }: { groupId: string; active: string }) {
  return (
    <nav aria-label="주 메뉴" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid h-(--sl-tabbar-h) max-w-xl grid-cols-5">
        {GROUP_TABS.map((t) => {
          const selected = t.path === active;
          return (
            <li key={t.path} className="flex">
              <Link
                to={tabHref(groupId, t)}
                aria-current={selected ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-caption ${
                  selected ? "font-bold text-fg" : "font-medium text-fg-muted"
                }`}
              >
                <span className={`inline-flex h-7 items-center justify-center rounded-pill px-4 ${selected ? "bg-ink text-on-ink" : ""}`}>
                  <Icon name={t.icon} size={22} />
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
