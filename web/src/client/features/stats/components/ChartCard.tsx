import type { ReactNode } from "react";
import { ChartTableView, type ChartTable } from "./ChartTableView";

export interface ChartCardProps {
  title: string;
  description: string;
  children: ReactNode;
  /** 누르면 이동하는 차트는 같은 곳으로 가는 링크를 둔다 (키보드·터치로도 가게) */
  footer?: ReactNode;
  table?: ChartTable;
  className?: string;
}

/** 차트 카드: 제목 + 한 줄 설명 + 차트 (+ 링크, 표로 보기) (design/mockup/src/components/ChartCard.tsx, C안 카드) */
export function ChartCard({ title, description, children, footer, table, className = "" }: ChartCardProps) {
  return (
    <figure className={`m-0 flex min-w-0 flex-col gap-3 rounded-lg border border-line p-(--sl-pad-card) ${className}`}>
      <figcaption className="flex flex-col gap-0.5">
        <span className="text-card">{title}</span>
        <span className="text-caption text-fg-muted">{description}</span>
      </figcaption>
      {children}
      {(footer || table) && (
        <div className="flex flex-wrap items-start justify-between gap-x-4">
          {footer ?? <span />}
          {table && <ChartTableView table={table} title={title} />}
        </div>
      )}
    </figure>
  );
}
