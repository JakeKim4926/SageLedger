import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/* 토스트 · 스켈레톤 · 빈 상태 · 배지 · 안내 상자 — 상태를 알려 주는 작은 요소들 (01-color.md 2.6) */

/** 지금 떠 있는 토스트를 숨기는 함수. 토스트는 한 번에 하나: 새 것이 뜨면 앞의 것을 대신해요 (35번 "구현 중 질문" ①) */
let hideShown: (() => void) | null = null

/**
 * 토스트: 차콜 바탕 + 흰 글자. 화면 아래(모바일은 하단 탭 위)에 잠깐. action 이 있으면 오른쪽에 밑줄 글자 버튼 (S3 [되돌리기]).
 * 닫는 시간은 띄운 쪽이 정해요. onHold 는 마우스가 올라가 있거나 포커스가 안에 있는지 알려 줘요 (그동안 시간을 멈추게, ②).
 */
export function Toast({
  message,
  tone = 'success',
  inline = false,
  action,
  onHold,
}: {
  message: string
  tone?: 'success' | 'error'
  inline?: boolean
  action?: { label: string; onClick: () => void }
  onHold?: (held: boolean) => void
}) {
  const [hiddenMsg, setHiddenMsg] = useState<string | null>(null)
  useEffect(() => {
    if (inline) return
    const hide = () => setHiddenMsg(message)
    hideShown?.()
    hideShown = hide
    return () => {
      if (hideShown === hide) hideShown = null
    }
  }, [inline, message])
  const hold = useRef({ hover: false, focus: false })
  const report = (k: 'hover' | 'focus', v: boolean) => {
    hold.current[k] = v
    onHold?.(hold.current.hover || hold.current.focus)
  }
  if (hiddenMsg === message) return null
  return (
    <div
      role="status"
      aria-live="polite"
      onPointerEnter={(e) => e.pointerType === 'mouse' && report('hover', true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && report('hover', false)}
      onFocus={() => report('focus', true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && report('focus', false)}
      className={`flex items-center gap-2.5 rounded-md bg-ink text-body font-medium text-on-ink shadow-overlay ${action ? 'justify-between py-0.5 pr-1 pl-4' : 'px-4 py-3'} ${
        inline
          ? 'w-fit'
          : 'fixed inset-x-(--sl-pad-page) bottom-[calc(var(--sl-tabbar-h)+env(safe-area-inset-bottom)+12px)] z-50 mx-auto max-w-md animate-fade lg:bottom-8'
      }`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <Icon name={tone === 'success' ? 'check' : 'alert'} size={20} className={`shrink-0 ${tone === 'success' ? 'text-on-ink' : 'text-warn-line'}`} />
        {message}
      </span>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="min-h-(--sl-touch) shrink-0 rounded-sm px-3 font-bold underline underline-offset-3"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}

/** 스켈레톤: 라이트 그레이 막대, 천천히 깜빡임 (움직임 줄이기 설정이면 멈춤) */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-skeleton rounded-sm bg-line ${className}`} />
}

/** 빈 상태: 선 아이콘 + 제목 + 설명 (+ 행동) */
export function EmptyState({ icon = 'inbox', title, body, action }: { icon?: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon name={icon} size={40} className="text-fg-subtle" />
      <p className="text-card">{title}</p>
      {body && <p className="max-w-sm text-body text-fg-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

type BadgeTone = 'warn' | 'neutral' | 'gold' | 'ink'
const BADGE: Record<BadgeTone, string> = {
  warn: 'bg-warn-tint text-warn',
  neutral: 'border border-line-strong text-fg-muted',
  gold: 'border border-gold-line text-gold',
  ink: 'bg-ink text-on-ink',
}

/** 상태 배지: 글자로 의미를 말하고 색은 거들기만 */
export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`inline-flex h-6 items-center gap-1 rounded-sm px-2 text-caption font-semibold whitespace-nowrap ${BADGE[tone]}`}>{children}</span>
}

/** 안내 상자: 미납 현황, 로그인 차단 같은 알림. href 가 있으면 누를 수 있는 링크 */
export function Notice({
  tone,
  icon,
  title,
  children,
  href,
  onClick,
  trailing,
}: {
  tone: 'warn' | 'ok'
  icon?: IconName
  title: string
  children?: ReactNode
  href?: string
  onClick?: (e: React.MouseEvent) => void
  trailing?: ReactNode
}) {
  const cls = `group flex items-start gap-3 rounded-lg border p-4 ${tone === 'warn' ? 'border-warn-line' : 'border-line'} ${href ? 'hover:border-ink' : ''}`
  const inner = (
    <>
      <Icon name={icon ?? (tone === 'warn' ? 'alert' : 'check')} className={`mt-0.5 shrink-0 ${tone === 'warn' ? 'text-warn' : 'text-gold'}`} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-card ${tone === 'warn' ? 'text-warn' : ''}`}>{title}</span>
        {children && <span className="text-body">{children}</span>}
      </span>
      {trailing}
      {href && <Icon name="chevron-right" size={20} className="mt-0.5 text-fg-muted group-hover:text-fg" />}
    </>
  )
  return href ? (
    <a href={href} onClick={onClick} className={cls}>
      {inner}
    </a>
  ) : (
    <div role={tone === 'warn' ? 'alert' : 'status'} className={cls}>
      {inner}
    </div>
  )
}
