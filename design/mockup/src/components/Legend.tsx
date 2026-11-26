import type { ReactNode } from 'react'
import { useCopy } from '../lib/direction'
import { Icon } from './Icon'

function Item({ sample, label }: { sample: ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {sample}
      <span>{label}</span>
    </li>
  )
}

const chip = 'inline-flex h-6 min-w-9 items-center justify-center rounded-sm px-1.5 text-caption'

/** 범례 — 표 보기와 회원별 보기는 표시 모양이 달라서 따로 */
export function Legend({ view, className = '' }: { view: 'table' | 'members'; className?: string }) {
  const c = useCopy()
  return (
    <ul aria-label="범례" className={`flex flex-wrap gap-x-5 gap-y-2 text-caption text-fg-muted ${className}`}>
      {view === 'table' ? (
        <>
          <Item sample={<span className={`${chip} text-fg`}>1/18</span>} label={c.legend.paid} />
          <Item sample={<span className={`${chip} bg-warn-tint font-semibold text-warn`}>{c.cell.unpaid}</span>} label={c.legend.unpaid} />
          <Item sample={<span className={chip}>–</span>} label={c.legend.na} />
          <Item sample={<span className={`${chip} font-semibold text-gold`}>60,000</span>} label={c.legend.diff} />
          <Item sample={<span className={chip}>{c.cell.waiting}</span>} label={c.legend.waiting} />
          <Item sample={<span className={`${chip} border-x border-x-gold-line bg-gold-tint text-fg`}>{c.meBadge}</span>} label={c.legend.me} />
        </>
      ) : (
        <>
          <Item sample={<span className={`${chip} text-fg`}><Icon name="check" size={16} /></span>} label={c.legend.paidMark} />
          <Item sample={<span className={`${chip} font-semibold text-gold`}>6만</span>} label={c.legend.diff} />
          <Item sample={<span className={`${chip} bg-warn-tint font-semibold text-warn`}>미</span>} label={c.legend.unpaid} />
          <Item sample={<span className={chip}>–</span>} label={c.legend.na} />
          <Item sample={<span className={`${chip} text-fg-muted`}><Icon name="circle" size={14} /></span>} label={c.legend.waiting} />
        </>
      )}
    </ul>
  )
}
