import type { ReactNode } from 'react'
import { useTraits } from '../lib/direction'

/**
 * 차트 카드: 제목 + 한 줄 설명 + 차트 자리 (S5). 실제 차트는 Phase 4에서 Recharts 로 넣어요.
 * 누르면 이동하는 차트는 카드 아래 "자세히" 링크로 같은 곳을 키보드로도 갈 수 있게.
 */
export function ChartCard({ title, description, children, footer }: { title: string; description: string; children: ReactNode; footer?: ReactNode }) {
  const { cards } = useTraits()
  return (
    <figure className={`m-0 flex flex-col gap-3 ${cards ? 'rounded-lg border border-line p-(--sl-pad-card)' : 'border-t border-line-strong pt-3'}`}>
      <figcaption className="flex flex-col gap-0.5">
        <span className="text-card">{title}</span>
        <span className="text-caption text-fg-muted">{description}</span>
      </figcaption>
      {children}
      {footer}
    </figure>
  )
}
