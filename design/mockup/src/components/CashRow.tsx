import type { CashRow } from '../fixtures/types'
import { md, num } from '../lib/format'
import { amountKind } from '../lib/ledger'
import { Amount } from './Amount'

/**
 * 입출금 한 줄 (목록형): 날짜 · 내역(+분류) · 금액(+잔액).
 * S2 최근 입출금과 S4 모바일 목록이 같이 써요. note 는 분류 뒤에 붙는 보조 글자 (예: 순번).
 * 날짜가 없으면 "–", 구분(kind)이 비면 금액을 부호 없이 중립으로 (더할지 뺄지 몰라서).
 */
export function CashRowItem({ row, note, current = false }: { row: CashRow; note?: string; current?: boolean }) {
  return (
    <li
      aria-current={current || undefined}
      data-seq={row.seq ?? undefined}
      className={`grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 border-t border-t-line py-3 first:border-t-0 first:pt-0 ${
        current ? 'rounded-sm shadow-[0_0_0_1px_var(--color-gold-line)]' : ''
      }`}
    >
      <span className="w-10 text-table text-fg-muted">{row.date ? md(row.date) : '–'}</span>
      <span className="min-w-0">
        <span className="block truncate text-body">{row.detail}</span>
        <span className="text-caption text-fg-muted">
          {row.category}
          {note && ` · ${note}`}
        </span>
      </span>
      <span className="text-right">
        {row.amount !== null && (
          <Amount value={row.amount} kind={amountKind(row.kind)} unit={false} className="block text-body font-semibold" />
        )}
        <span className="text-caption text-fg-muted">{num(row.balance)}</span>
      </span>
    </li>
  )
}
