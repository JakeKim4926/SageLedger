import { useEffect } from 'react'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import type { MockData } from '../../fixtures/types'
import { useCopy } from '../../lib/direction'
import { manShort, manwon, won } from '../../lib/format'
import { type Cell, currentMonth, feeAt, feeHistory, monthsOf, yearGrid } from '../../lib/ledger'
import { cellLabel } from './DepositCell'

function Mark({ cell }: { cell: Cell }) {
  const c = useCopy()
  switch (cell.kind) {
    case 'paid':
      return <Icon name="check" size={16} />
    case 'paid-diff':
      return <span className="font-semibold text-gold">{manShort(cell.amount)}</span>
    case 'unpaid':
      return <span className="font-semibold">{c.cell.unpaid.slice(0, 1)}</span>
    case 'na':
      return <span className="text-fg-muted">–</span>
    case 'waiting':
      return <Icon name="circle" size={14} className="text-fg-muted" />
    case 'future':
      return null
  }
}

/**
 * 회원별 보기: 한 사람당 한 줄 (아바타 + 이름 + 12개월 상태).
 * 모바일 세로 화면에서 가로 스크롤 없이 한눈에.
 */
export function MemberRows({ data, year, meId, focusId = null }: { data: MockData; year: number; meId: string | null; focusId?: string | null }) {
  const c = useCopy()
  // 통계(T6)에서 고른 회원: 그 줄을 화면 가운데로 (내 이름 선택은 바꾸지 않아요)
  useEffect(() => {
    if (focusId) document.querySelector(`[data-member="${CSS.escape(focusId)}"]`)?.scrollIntoView({ block: 'center' })
  }, [focusId])
  const b = data.bundle
  const g = yearGrid(b, year, { today: data.today })
  const cur = currentMonth(data.today)
  const feeMonth = cur < monthsOf(year)[11] ? cur : monthsOf(year)[11]
  return (
    <div className="flex flex-col">
      <div
        aria-hidden="true"
        style={{ gridTemplateColumns: `repeat(${g.months.length}, minmax(0, 1fr))` }}
        className="sticky top-(--sl-topbar-h) z-10 grid gap-0.5 border-b border-b-ink bg-bg px-(--sl-pad-card) py-2 text-center text-caption font-semibold text-fg-muted lg:pl-[calc(var(--sl-pad-card)+17rem)]"
      >
        {g.months.map((mo) => (
          <span key={mo}>{Number(mo.slice(5))}</span>
        ))}
      </div>
      <ul className="flex flex-col">
        {g.members.map((m, ci) => {
          const isMe = m.id === meId
          // 미납 개월 수: PC가 판정한 묶음 값(unpaid[].months) 중 보고 있는 해의 달만 — 같은 줄의 "낸 금액"(그해 합계), 빨간 칸 수와 기준을 맞춰요
          const unpaid = b.unpaid.find((u) => u.member_id === m.id)?.months.filter((mo) => mo.startsWith(String(year))).length ?? 0
          const fee = feeAt(m, feeMonth)
          return (
            <li
              key={m.id}
              data-member={m.id}
              aria-current={m.id === focusId || undefined}
              className={`flex flex-col gap-2 border-b border-b-line px-(--sl-pad-card) py-3 lg:flex-row lg:items-center lg:gap-4 ${
                isMe ? 'border-x border-x-gold-line bg-gold-tint' : ''
              } ${m.id === focusId ? 'shadow-[inset_0_0_0_1px_var(--color-gold-line)]' : ''}`}
            >
              <div className="flex min-w-0 items-center gap-3 lg:w-64 lg:shrink-0">
                <Avatar member={m} src={data.avatars[m.id]} />
                <div className="min-w-0">
                  <p className="text-body font-semibold break-all">
                    {m.name}
                    {isMe && <span className="ml-1.5 text-caption font-semibold text-gold">{c.meBadge}</span>}
                  </p>
                  <p className="text-caption text-fg-muted">
                    월 {m.dues.length > 1 ? feeHistory(m) : fee !== null ? manwon(fee) : '–'} · {c.paidSum(won(g.memberTotals[ci]))}
                    {unpaid > 0 && <span className="font-semibold text-warn"> · {c.unpaidMonths(unpaid)}</span>}
                  </p>
                </div>
              </div>
              <ol
                className="grid flex-1 gap-0.5"
                style={{ gridTemplateColumns: `repeat(${g.months.length}, minmax(0, 1fr))` }} aria-label={`${m.name} 월별 납부`}>
                {g.cells.map((row, r) => {
                  const cell = row[ci]
                  return (
                    <li
                      key={g.months[r]}
                      aria-label={cellLabel(m, g.months[r], cell, c.cell.unpaid, c.cell.waiting)}
                      title={cellLabel(m, g.months[r], cell, c.cell.unpaid, c.cell.waiting)}
                      className={`flex h-8 items-center justify-center rounded-sm text-caption ${
                        cell.kind === 'unpaid' ? 'bg-warn-tint text-warn' : 'text-fg'
                      }`}
                    >
                      <Mark cell={cell} />
                    </li>
                  )
                })}
              </ol>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
