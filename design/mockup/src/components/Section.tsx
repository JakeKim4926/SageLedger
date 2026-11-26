import type { ReactNode } from 'react'
import { useTraits } from '../lib/direction'

interface Props {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
  /** 제목을 화면 읽기 전용으로 */
  srTitle?: boolean
}

/**
 * 영역 묶음. 카드형(A·확정안): 얇은 테두리의 둥근 카드 / B: 카드 없이 위 구분선 + 작은 라벨.
 * 바탕은 둘 다 흰색 (바탕을 여러 단계로 칠하지 않음).
 */
export function Section({ title, action, children, className = '', srTitle = false }: Props) {
  const { cards } = useTraits()
  const heading =
    cards ? (
      <h2 className={srTitle ? 'sr-only' : 'text-card'}>{title}</h2>
    ) : (
      <h2 className={srTitle ? 'sr-only' : 'text-caption font-semibold tracking-[0.06em] text-fg-muted'}>{title}</h2>
    )
  return (
    <section
      className={`flex flex-col gap-(--sl-gap-block) ${
        cards ? 'rounded-lg border border-line p-(--sl-pad-card)' : 'border-t border-line-strong pt-3'
      } ${className}`}
    >
      {(!srTitle || action) && (
        <div className="flex min-h-6 items-center justify-between gap-3">
          {heading}
          {action}
        </div>
      )}
      {srTitle && !action && heading}
      {children}
    </section>
  )
}
