import { useEffect, useState, type MouseEvent } from 'react'
import { Avatar } from '../../components/Avatar'
import { Tooltip } from '../../components/Tooltip'
import type { MockData } from '../../fixtures/types'
import { useCanHover, useCopy, useTraits } from '../../lib/direction'
import { manwon, monthName, num } from '../../lib/format'
import { currentMonth, feeAt, monthsOf, unpaidSummary, yearGrid } from '../../lib/ledger'
import { DepositCellContent, cellLabel, cellTone } from './DepositCell'

interface Props {
  data: MockData
  year: number
  meId: string | null
  /** 회원 머리나 그 사람 칸을 누름 → 내 이름 (32번 시안). kbd: 키보드(Enter·Space)로 누름 */
  onPick: (id: string, kbd: boolean) => void
  /** 통계(T5)에서 고른 달: 이번 달 행과 같은 골드 위아래 선 */
  focusMonth?: string | null
}

type Hover = { r: number | null; c: number | null }

/**
 * S3 개인 입금 표. 행 = 월, 열 = 회원, 오른쪽 합계 열, 아래 총계 행.
 * - 모바일: 월 열·회원 머리 고정, 표 영역 안에서만 가로·세로 스크롤
 * - PC 1440: 12명이 가로 스크롤 없이. 마우스 올린 행·열은 선으로 표시
 * - 표 안 바탕색은 미납·내 이름 강조 두 가지뿐
 */
export function DepositTable({ data, year, meId, onPick, focusMonth = null }: Props) {
  const c = useCopy()
  const t = useTraits()
  const canHover = useCanHover()
  const [hover, setHover] = useState<Hover>({ r: null, c: null })
  const cur = currentMonth(data.today)
  const g = yearGrid(data.bundle, year, { today: data.today })
  /** 머리에 보이는 월회비: 이번 달(지난 연도면 12월) 기준 */
  const feeMonth = cur < monthsOf(year)[11] ? cur : monthsOf(year)[11]
  const colLines = t.colLines ? 'border-r border-r-line' : ''

  // 고른 달 행이 보이게 (폰은 표 영역 안에서 스크롤)
  useEffect(() => {
    if (focusMonth) document.querySelector(`[data-month="${CSS.escape(focusMonth)}"]`)?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }, [focusMonth, year])

  const onOver = (e: MouseEvent) => {
    if (!canHover) return
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-r],[data-c]')
    const r = el?.dataset.r !== undefined ? Number(el.dataset.r) : null
    const col = el?.dataset.c !== undefined ? Number(el.dataset.c) : null
    if (r !== hover.r || col !== hover.c) setHover({ r, c: col })
  }

  /** 이번 달 행: 위·아래 골드 선 / 마우스 올림: 회색 선 (바탕색 없이) */
  const shadow = (r: number | null, col: number | null, isCurrent: boolean) => {
    const s: string[] = []
    const hr = r !== null && r === hover.r
    const hc = col !== null && col === hover.c
    if (hr) s.push('inset 0 1px 0 var(--color-control)', 'inset 0 -1px 0 var(--color-control)')
    else if (isCurrent) s.push('inset 0 1px 0 var(--color-gold-line)', 'inset 0 -1px 0 var(--color-gold-line)')
    if (hc) s.push('inset 1px 0 0 var(--color-control)', 'inset -1px 0 0 var(--color-control)')
    return s.length ? s.join(', ') : undefined
  }

  const meBorder = 'border-x border-x-gold-line'
  const totalTop = t.doubleTotal ? 'border-t-(length:--sl-line-double) border-double border-t-ink' : 'border-t border-t-ink'

  return (
    <div
      className="relative max-h-[calc(100dvh-var(--sl-topbar-h)-var(--sl-tabbar-h)-env(safe-area-inset-bottom)-var(--sl-gap-block))] overflow-auto overscroll-x-contain lg:max-h-none"
      tabIndex={0}
      role="region"
      aria-label={`${year}년 ${c.depositsTitle}`}
      onMouseOver={onOver}
      onMouseLeave={() => setHover({ r: null, c: null })}
    >
      <table
        className="table-fixed border-separate border-spacing-0 text-table"
        style={{ width: `calc(var(--sl-col-month) + ${g.members.length} * var(--sl-col-member) + var(--sl-col-total))` }}
      >
        <colgroup>
          <col className="w-(--sl-col-month)" />
          {g.members.map((m) => (
            <col key={m.id} className="w-(--sl-col-member)" />
          ))}
          <col className="w-(--sl-col-total)" />
        </colgroup>
        {/* data-pick-area: 키보드로 내 이름을 바꾼 뒤 포커스가 여기(와 토스트)를 떠나야 [되돌리기] 시간이 흘러요 (35번 ②) */}
        <thead data-pick-area>
          <tr>
            <th scope="col" className="sticky top-0 left-0 z-30 border-b border-b-ink bg-bg px-2 text-left align-bottom font-semibold lg:px-3">
              <span className="block pb-2">{c.month}</span>
            </th>
            {g.members.map((m, ci) => {
              const isMe = m.id === meId
              const hc = hover.c === ci
              const fee = feeAt(m, feeMonth)
              const unpaid = unpaidSummary(data.bundle, m.id, year)
              return (
                <th
                  key={m.id}
                  scope="col"
                  data-c={ci}
                  style={{ boxShadow: shadow(null, ci, false) }}
                  className={`sticky top-0 z-20 border-b border-b-ink px-1 pt-1 pb-1 align-bottom font-normal ${isMe ? `${meBorder} bg-gold-tint` : `bg-bg ${colLines}`}`}
                >
                  {/* 머리 전체(아바타·이름·회비)가 누르는 영역: 누르면 내 이름, 마우스를 올리면 전체 이름과 지금 미납 여부.
                      버튼은 글자 없이 머리 위에 겹쳐요: 읽기 이름(35번 ③ "회원3, 월 2만원, 내 이름")이 보이는 글자("나", "2만원")와
                      달라도 되게 (보이는 글자를 버튼 안에 두면 읽기 이름이 그 글자를 담아야 해요, WCAG 2.5.3). 회원별 줄과 같은 방식 */}
                  <Tooltip
                    text={`${m.name} · ${unpaid.count ? c.unpaidMonths(unpaid.count) : c.s3.unpaidNone}`}
                    detail={unpaid.months || undefined}
                    onSelect={(e) => onPick(m.id, e.detail === 0)}
                    label={`${m.name}, 월 ${fee !== null ? manwon(fee) : '–'}, ${isMe ? c.s3.isMe : c.s3.pickAsMe}`}
                    className="absolute inset-0 rounded-sm -outline-offset-2"
                  />
                  <span aria-hidden="true" className="flex min-h-(--sl-touch) w-full min-w-0 flex-col items-center gap-1 px-0.5 py-1">
                    <Avatar member={m} src={data.avatars[m.id]} size="var(--sl-avatar-head)" />
                    <span className={`block w-full truncate text-center ${isMe || hc ? 'font-bold' : 'font-semibold'}`}>{m.name}</span>
                    <span className="text-caption text-fg-muted">
                      {isMe ? <span className="font-semibold text-gold">{c.meBadge}</span> : fee !== null ? manwon(fee) : '–'}
                    </span>
                  </span>
                </th>
              )
            })}
            <th scope="col" className="sticky top-0 z-20 border-b border-l border-b-ink border-l-ink bg-bg px-2 text-right align-bottom font-bold lg:px-3">
              <span className="block pb-2">{c.total}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {g.months.map((mo, r) => {
            const isCurrent = mo === cur
            const marked = isCurrent || mo === focusMonth
            const isFuture = mo > cur
            const hr = hover.r === r
            return (
              <tr key={mo}>
                <th
                  scope="row"
                  data-r={r}
                  data-month={mo}
                  aria-current={mo === focusMonth && !isCurrent ? 'true' : undefined}
                  style={{ boxShadow: shadow(r, null, marked) }}
                  className={`sticky left-0 z-10 h-(--sl-row-h) border-b border-b-line bg-bg px-2 text-left lg:px-3 ${
                    isFuture ? 'font-normal text-fg-muted' : hr ? 'font-bold' : 'font-semibold'
                  }`}
                >
                  <span className="flex flex-col leading-tight">
                    <span>{monthName(mo)}</span>
                    {isCurrent && <span className="text-caption font-semibold text-gold">{c.currentBadge}</span>}
                  </span>
                </th>
                {g.cells[r].map((cell, ci) => {
                  const m = g.members[ci]
                  const isMe = m.id === meId
                  return (
                    <td
                      key={m.id}
                      data-r={r}
                      data-c={ci}
                      style={{ boxShadow: shadow(r, ci, marked) }}
                      className={`h-(--sl-row-h) border-b border-b-line p-0 text-center ${cellTone(cell, isMe)} ${isMe ? meBorder : colLines}`}
                    >
                      {/* 칸도 누르면 그 사람이 내 이름. 키보드는 머리 버튼으로 (칸마다 Tab 이 멈추지 않게, 35번 ④) */}
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={`${cellLabel(m, mo, cell, c.cell.unpaid, c.cell.waiting)}${isMe ? '' : `, ${c.s3.cellPick}`}`}
                        onClick={(e) => onPick(m.id, e.detail === 0)}
                        className="flex h-(--sl-row-h) w-full items-center justify-center px-1"
                      >
                        <DepositCellContent cell={cell} />
                      </button>
                    </td>
                  )
                })}
                <td
                  data-r={r}
                  style={{ boxShadow: shadow(r, null, marked) }}
                  className="h-(--sl-row-h) border-b border-l border-b-line border-l-ink bg-bg px-2 text-right font-semibold lg:px-3"
                >
                  {isFuture ? '' : num(g.monthTotals[r])}
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={`sticky left-0 z-10 h-(--sl-row-h) bg-bg px-2 text-left font-bold lg:px-3 ${totalTop}`}>
              {c.grandTotal}
            </th>
            {g.memberTotals.map((t, ci) => {
              const isMe = g.members[ci].id === meId
              return (
                <td
                  key={g.members[ci].id}
                  className={`h-(--sl-row-h) px-1 text-right font-bold lg:px-2 ${totalTop} ${isMe ? `${meBorder} border-b border-b-gold-line bg-gold-tint` : `bg-bg ${colLines}`}`}
                >
                  {num(t)}
                </td>
              )
            })}
            <td className={`h-(--sl-row-h) border-l border-l-ink bg-bg px-2 text-right font-extrabold lg:px-3 ${totalTop}`}>{num(g.grand)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
