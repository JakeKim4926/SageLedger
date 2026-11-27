import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon } from "../../../components/ui/Icon";

/** 차트 카드 아래 "○○ 보기" 링크 (design/mockup/src/screens/S5Stats.tsx GoLink) */
export function GoLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center gap-1 text-caption font-semibold text-gold underline-offset-4 hover:underline lg:min-h-8"
    >
      {children}
      <Icon name="chevron-right" size={16} />
    </Link>
  );
}
