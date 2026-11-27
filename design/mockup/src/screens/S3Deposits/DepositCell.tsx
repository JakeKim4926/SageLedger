import type { Member } from '../../fixtures/types'
import { useCopy } from '../../lib/direction'
import { md, num } from '../../lib/format'
import type { Cell } from '../../lib/ledger'

/** 입금일이 비어 있는 기록(예전 장부에서 옮긴 것 등)은 "입금"으로 */
const when = (cell: Cell) => (cell.date ? md(cell.date) : '입금')

/** 입금 표 한 칸의 내용 (S3 표, S9 캡처 공용). 바탕색은 미납만 — 호출하는 쪽에서 cellTone 으로 */
export function DepositCellContent({ cell }: { cell: Cell }) {
  const c = useCopy()
  switch (cell.kind) {
    case 'paid':
      return <span>{when(cell)}</span>
    case 'paid-diff':
      return (
        <span className="flex flex-col items-center leading-none">
          <span>{when(cell)}</span>
          <span className="mt-0.5 text-sub font-semibold text-gold">{num(cell.amount)}</span>
        </span>
      )
    case 'unpaid':
      return <span className="font-semibold">{c.cell.unpaid}</span>
    case 'na':
      return <span className="text-fg-muted">–</span>
    case 'waiting':
      return <span className="text-fg-muted">{c.cell.waiting}</span>
    case 'future':
      return null
  }
}

/** 표 안 바탕색 규칙: 미납 > 내 이름 강조. 나머지는 바탕 없음 */
export function cellTone(cell: Cell, isMe: boolean): string {
  if (cell.kind === 'unpaid') return 'bg-warn-tint text-warn'
  if (isMe) return 'bg-gold-tint'
  return 'bg-bg'
}

export function cellLabel(member: Member, month: string, cell: Cell, unpaid: string, waiting: string): string {
  const m = `${Number(month.slice(5))}월`
  // 읽기 문구: 입금일이 없으면 날짜 자리를 빼요 ("회원1 2월 입금" — 칸에 보이는 "입금" 을 겹쳐 읽지 않게)
  const date = cell.date ? `${md(cell.date)} ` : ''
  switch (cell.kind) {
    case 'paid':
      return `${member.name} ${m} ${date}입금`
    case 'paid-diff':
      return `${member.name} ${m} ${date}${num(cell.amount)}원 입금`
    case 'unpaid':
      return `${member.name} ${m} ${unpaid}`
    case 'na':
      return `${member.name} ${m} 해당 없음`
    case 'waiting':
      return `${member.name} ${m} ${waiting}`
    case 'future':
      return `${member.name} ${m}`
  }
}
