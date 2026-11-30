import { useEffect } from 'react'
import { Avatar } from '../../components/Avatar'
import type { MockData } from '../../fixtures/types'
import type { Copy } from '../../copy'
import { useCopy } from '../../lib/direction'
import { manShort, manwon, monthName } from '../../lib/format'
import { type Cell, currentMonth, feeAt, feeShape, feeTiers, monthsOf, yearGrid } from '../../lib/ledger'
import { DuesMark, WaitingMark } from '../../components/DuesMark'

/** 칸을 읽는 문구 (35번 시안): "9월, 월 2만원, 정상" */
function markLabel(c: Copy, month: string, cell: Cell, fee: number | null): string {
  const m = monthName(month)
  switch (cell.kind) {
    case 'paid':
      return `${m}, 월 ${fee !== null ? manwon(fee) : '–'}, ${c.s3.timing[cell.timing ?? 'unknown']}`
    case 'paid-diff':
      return `${m}, ${c.legend.diff} ${manwon(cell.amount)}`
    case 'unpaid':
      return `${m}, ${c.s3.legend.unpaid}`
    case 'na':
      return `${m}, ${c.legend.na}`
    case 'waiting':
      return `${m}, ${c.s3.legend.waiting}`
    case 'future':
      return `${m}, ${c.s3.legend.future}`
  }
}

function Mark({ cell, fee, tiers }: { cell: Cell; fee: number | null; tiers: number[] }) {
  switch (cell.kind) {
    case 'paid': {
      const amount = fee ?? cell.amount
      return <DuesMark shape={feeShape(tiers, amount)} amount={amount} timing={cell.timing} />
    }
    case 'paid-diff':
      return <span className="font-semibold text-gold">{manShort(cell.amount)}</span>
    case 'unpaid':
      return <span className="font-semibold">미</span>
    case 'na':
      return <span className="text-fg-muted">–</span>
    case 'waiting':
      return <WaitingMark />
    case 'future':
      return null
  }
}

/**
 * 회원별 보기 (캔버스 33·34번): 한 사람당 한 줄 — 아바타 + 이름 + 월회비, 12개월 기호.
 * 기호 하나가 그 달 회비(채움)와 납부 시점(꼬리)을 같이 보여요. 줄 전체를 누르면 표 보기와 똑같이 내 이름.
 * 모바일 세로 화면에서 가로 스크롤 없이 한눈에.
 */
export function MemberRows({
  data,
  year,
  meId,
  onPick,
  focusId = null,
}: {
  data: MockData
  year: number
  meId: string | null
  onPick: (id: string, kbd: boolean) => void
  focusId?: string | null
}) {
  const c = useCopy()
  // 통계(T6)에서 고른 회원: 그 줄을 화면 가운데로 (내 이름 선택은 바꾸지 않아요)
  useEffect(() => {
    if (focusId) document.querySelector(`[data-member="${CSS.escape(focusId)}"]`)?.scrollIntoView({ block: 'center' })
  }, [focusId])
  const b = data.bundle
  const g = yearGrid(b, year, { today: data.today })
  const tiers = feeTiers(b)
  const cur = currentMonth(data.today)
  const feeMonth = cur < monthsOf(year)[11] ? cur : monthsOf(year)[11]
  const cols = { gridTemplateColumns: `repeat(${g.months.length}, minmax(0, 1fr))` }
  return (
    <div className="flex flex-col">
      <div
        aria-hidden="true"
        style={cols}
        className="sticky top-(--sl-topbar-h) z-10 grid items-end gap-0.5 border-b border-b-ink bg-bg px-(--sl-pad-card) py-2 text-center text-caption text-fg-muted lg:pl-[calc(var(--sl-pad-card)+17rem)]"
      >
        {g.months.map((mo) => (
          <span key={mo} className={`flex flex-col leading-tight ${mo === cur ? 'font-bold text-gold' : 'font-semibold'}`}>
            <span>
              {Number(mo.slice(5))}
              <span className="hidden lg:inline">월</span>
            </span>
            {mo === cur && <span className="hidden lg:block">{c.currentBadge}</span>}
          </span>
        ))}
      </div>
      <ul data-pick-area className="flex flex-col">
        {g.members.map((m, ci) => {
          const isMe = m.id === meId
          const fee = feeAt(m, feeMonth)
          const feeText = `월 ${fee !== null ? manwon(fee) : '–'}`
          return (
            <li
              key={m.id}
              data-member={m.id}
              aria-current={m.id === focusId || undefined}
              className={`relative flex flex-col gap-2 px-(--sl-pad-card) py-3 lg:flex-row lg:items-center lg:gap-4 ${
                isMe ? 'border-y border-y-gold-line bg-gold-tint' : 'border-b border-b-line'
              } ${m.id === focusId ? 'shadow-[inset_0_0_0_1px_var(--color-gold-line)]' : ''}`}
            >
              {/* 줄 전체가 누르는 영역: 내 이름으로 정하기 (다시 눌러도 풀리지 않아요 — 지우기는 선택기에서) */}
              <button
                type="button"
                aria-label={`${m.name}, ${feeText}, ${isMe ? c.s3.isMe : c.s3.pickAsMe}`}
                onClick={(e) => onPick(m.id, e.detail === 0)}
                className="absolute inset-0 rounded-sm -outline-offset-2"
              />
              <div className="flex min-w-0 items-center gap-3 lg:w-64 lg:shrink-0">
                <Avatar member={m} src={data.avatars[m.id]} />
                <div className="min-w-0">
                  <p className="text-body font-semibold break-all">
                    {m.name}
                    {isMe && <span className="ml-1.5 text-caption font-semibold text-gold">{c.meBadge}</span>}
                  </p>
                  <p className="text-caption text-fg-muted">{feeText}</p>
                </div>
              </div>
              <ol className="grid flex-1 gap-0.5" style={cols} aria-label={`${m.name} 월별 납부`}>
                {g.cells.map((row, r) => {
                  const cell = row[ci]
                  const month = g.months[r]
                  const label = markLabel(c, month, cell, feeAt(m, month))
                  return (
                    <li
                      key={month}
                      aria-label={label}
                      title={label}
                      className={`flex h-8 items-center justify-center rounded-sm text-caption ${
                        cell.kind === 'unpaid' ? 'bg-warn-tint text-warn' : 'text-fg'
                      }`}
                    >
                      <Mark cell={cell} fee={feeAt(m, month)} tiers={tiers} />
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
