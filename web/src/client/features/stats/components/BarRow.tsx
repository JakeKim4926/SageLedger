import type { ReactNode } from "react";
import { Link } from "react-router";

export interface BarRowProps {
  to: string;
  lead?: ReactNode;
  name: string;
  /** 0~1 막대 길이 */
  ratio: number;
  value: ReactNode;
  sub?: ReactNode;
}

/** 가로 막대 한 줄 (T4·T6 공통): 이름 · 막대 · 값. 줄 전체가 링크 (design/mockup/src/screens/S5Stats.tsx BarRow) */
export function BarRow({ to, lead, name, ratio, value, sub }: BarRowProps) {
  return (
    <li>
      <Link
        to={to}
        className="group grid min-h-11 grid-cols-[minmax(0,7rem)_1fr] items-center gap-x-3 gap-y-0.5 rounded-sm py-1 lg:min-h-9 lg:grid-cols-[minmax(0,8rem)_1fr_auto]"
      >
        <span className="flex min-w-0 items-center gap-2 text-body">
          {lead}
          <span className="truncate group-hover:underline group-hover:underline-offset-4">{name}</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 flex-1">
            <span className="block h-full rounded-r-mark bg-ink group-hover:bg-ink-hover" style={{ width: `${Math.max(ratio * 100, 1)}%` }} />
          </span>
          <span className="shrink-0 text-right text-table font-semibold lg:hidden">{value}</span>
        </span>
        <span className="hidden text-right text-table font-semibold lg:block">{value}</span>
        {sub && <span className="col-start-2 text-caption text-fg-muted lg:col-span-2">{sub}</span>}
      </Link>
    </li>
  );
}
