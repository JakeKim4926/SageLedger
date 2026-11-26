import type { ReactNode } from 'react'
import { useCopy, useTraits } from '../lib/direction'
import { Icon } from './Icon'

export interface ChartTable {
  cols: string[]
  rows: (string | number)[][]
  /** 숫자 열 (오른쪽 정렬) */
  numeric?: number[]
}

/**
 * 차트 카드: 제목 + 한 줄 설명 + 차트 (S5).
 * - 누르면 이동하는 차트는 footer 링크로 같은 곳을 키보드·터치로도 갈 수 있게.
 * - table 을 주면 "표로 보기"로 같은 값을 표로도 볼 수 있어요 (색만으로 읽지 않게, 툴팁에만 숨지 않게).
 */
export function ChartCard({
  title,
  description,
  children,
  footer,
  table,
  className = '',
}: {
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
  table?: ChartTable
  className?: string
}) {
  const { cards } = useTraits()
  const c = useCopy()
  return (
    <figure className={`m-0 flex min-w-0 flex-col gap-3 ${cards ? 'rounded-lg border border-line p-(--sl-pad-card)' : 'border-t border-line-strong pt-3'} ${className}`}>
      <figcaption className="flex flex-col gap-0.5">
        <span className="text-card">{title}</span>
        <span className="text-caption text-fg-muted">{description}</span>
      </figcaption>
      {children}
      {(footer || table) && (
        <div className="flex flex-wrap items-start justify-between gap-x-4">
          {footer ?? <span />}
          {table && <TableView table={table} label={c.stats.table} title={title} />}
        </div>
      )}
    </figure>
  )
}

function TableView({ table, label, title }: { table: ChartTable; label: string; title: string }) {
  return (
    <details className="group w-full [&:not([open])]:w-auto">
      <summary className="ml-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 text-caption font-semibold text-fg-muted hover:text-fg lg:min-h-8 [&::-webkit-details-marker]:hidden">
        {label}
        <Icon name="chevron-down" size={16} className="transition-transform duration-(--sl-duration) group-open:rotate-180" />
      </summary>
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full border-collapse text-table">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              {table.cols.map((h, i) => (
                <th key={h} scope="col" className={`sticky top-0 border-b border-b-ink bg-bg px-2 py-1.5 font-semibold text-fg-muted ${table.numeric?.includes(i) ? 'text-right' : 'text-left'}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, ri) => (
              <tr key={ri}>
                {r.map((v, i) => (
                  <td key={i} className={`border-b border-b-line px-2 py-1.5 ${table.numeric?.includes(i) ? 'text-right' : ''}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
