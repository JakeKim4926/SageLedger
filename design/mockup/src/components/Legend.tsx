import type { ReactNode } from 'react'
import { useCopy } from '../lib/direction'
import { manwon } from '../lib/format'
import { feeShape } from '../lib/ledger'
import { DuesMark, WaitingMark } from './DuesMark'

function Item({ sample, label }: { sample: ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {sample}
      <span>{label}</span>
    </li>
  )
}

/** 회원별 보기 범례의 한 줄: 묶음 이름 + 견본들 (33번 시안) */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <span className="w-16 font-bold text-fg">{title}</span>
      <ul className="contents">{children}</ul>
    </li>
  )
}

const chip = 'inline-flex h-6 min-w-9 items-center justify-center rounded-sm px-1.5 text-caption'
const mark = 'inline-flex w-7.5 justify-center'

/**
 * 범례 — 표 보기와 회원별 보기는 표시 모양이 달라서 따로.
 * 회원별 보기는 모임의 회비 종류(tiers, 큰 금액부터)로 회비 견본을 그려요.
 */
export function Legend({ view, tiers = [], className = '' }: { view: 'table' | 'members'; tiers?: number[]; className?: string }) {
  const c = useCopy()
  if (view === 'table')
    return (
      <ul aria-label="범례" className={`flex flex-wrap gap-x-5 gap-y-2 text-caption text-fg-muted ${className}`}>
        <Item sample={<span className={`${chip} text-fg`}>1/18</span>} label={c.legend.paid} />
        <Item sample={<span className={`${chip} bg-warn-tint font-semibold text-warn`}>{c.cell.unpaid}</span>} label={c.legend.unpaid} />
        <Item sample={<span className={chip}>–</span>} label={c.legend.na} />
        <Item sample={<span className={`${chip} font-semibold text-gold`}>60,000</span>} label={c.legend.diff} />
        <Item sample={<span className={chip}>{c.cell.waiting}</span>} label={c.legend.waiting} />
        <Item sample={<span className={`${chip} border-x border-x-gold-line bg-gold-tint text-fg`}>{c.meBadge}</span>} label={c.s3.legend.meTap} />
      </ul>
    )
  const top = tiers[0] ?? 0
  const shape = feeShape(tiers, top)
  return (
    <ul aria-label="범례" className={`flex flex-col gap-2.5 text-caption text-fg-muted ${className}`}>
      <Group title={c.s3.legend.fee}>
        {tiers.map((t) => (
          <Item key={t} sample={<span className={mark}><DuesMark shape={feeShape(tiers, t)} amount={t} timing="on_time" /></span>} label={`월 ${manwon(t)}`} />
        ))}
      </Group>
      <Group title={c.s3.legend.timing}>
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing="on_time" /></span>} label={c.s3.timing.on_time} />
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing="early" /></span>} label={c.s3.timing.early} />
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing="late" /></span>} label={c.s3.timing.late} />
        <Item sample={<span className={mark}><DuesMark shape={shape} amount={top} timing={null} /></span>} label={c.s3.legend.unknown} />
      </Group>
      <Group title={c.s3.legend.other}>
        <Item sample={<span className="inline-flex w-7.5 justify-center font-bold text-gold">6만</span>} label={c.legend.diff} />
        <Item sample={<span className="inline-flex size-5 items-center justify-center rounded-sm bg-warn-tint font-semibold text-warn">미</span>} label={c.s3.legend.unpaid} />
        <Item sample={<span className={`${mark} text-fg-muted`}>–</span>} label={c.legend.na} />
        <Item sample={<span className={mark}><WaitingMark /></span>} label={c.s3.legend.waiting} />
        <Item sample={<span className="inline-block h-4 w-5 border border-dashed border-line" />} label={c.s3.legend.future} />
        <Item sample={<span className="rounded-pill border border-gold-line bg-gold-tint px-2 text-fg">{c.meBadge}</span>} label={c.legend.me} />
      </Group>
    </ul>
  )
}
