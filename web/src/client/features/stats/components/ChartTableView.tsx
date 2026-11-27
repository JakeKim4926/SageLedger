import { Icon } from "../../../components/ui/Icon";

export interface ChartTable {
  cols: string[];
  rows: (string | number)[][];
  /** 숫자 열 (오른쪽 정렬) */
  numeric?: number[];
}

/** "표로 보기": 차트와 같은 값을 표로 (색만으로 읽지 않게, 툴팁에만 숨지 않게) (design/mockup/src/components/ChartCard.tsx) */
export function ChartTableView({ table, title }: { table: ChartTable; title: string }) {
  return (
    <details className="group w-full [&:not([open])]:w-auto">
      <summary className="ml-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 text-caption font-semibold text-fg-muted hover:text-fg lg:min-h-8 [&::-webkit-details-marker]:hidden">
        표로 보기
        <Icon name="chevron-down" size={16} className="transition-transform duration-(--sl-duration) group-open:rotate-180" />
      </summary>
      {/* 줄이 많으면 안에서 스크롤: 키보드로도 스크롤하게 포커스를 받는다 (axe scrollable-region-focusable) */}
      <div tabIndex={0} role="region" aria-label={`${title} 표`} className="mt-2 max-h-72 overflow-auto">
        <table className="w-full border-collapse text-table">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              {table.cols.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`sticky top-0 border-b border-b-ink bg-bg px-2 py-1.5 font-semibold text-fg-muted ${table.numeric?.includes(i) ? "text-right" : "text-left"}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, ri) => (
              <tr key={ri}>
                {r.map((v, i) => (
                  <td key={i} className={`border-b border-b-line px-2 py-1.5 ${table.numeric?.includes(i) ? "text-right" : ""}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
