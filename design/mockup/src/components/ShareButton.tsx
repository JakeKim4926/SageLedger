import { useEffect, useState } from 'react'
import { useCopy } from '../lib/direction'
import { Icon } from './Icon'

export type ShareState = 'locked' | 'needs-import' | 'ready' | 'done'

interface Props {
  state: ShareState
  /** '11월' */
  month: string
  /** 잠김: 활성화 시각 (KST, ISO 예: 2026-11-30T00:00:00+09:00) */
  unlockAt?: string
  /** 완료: '11/30 21:04' */
  sentAt?: string
  /** 완료 글을 바꿀 때 (직전 달: '11/2 21:04 10월 전송 완료', 시안 31번) */
  doneLabel?: string
  onShare?: () => void
  onResend?: () => void
}

/** 1초마다 남은 시간. 서버에 묻지 않고 브라우저 안에서만 돌아요 (spec 4.4) */
export function useCountdown(target?: string): string {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!target) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [target])
  if (!target) return ''
  const left = Math.max(0, Math.floor((new Date(target).getTime() - now) / 1000))
  const d = Math.floor(left / 86400)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `D-${d} ${pad(Math.floor((left % 86400) / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`
}

/**
 * 공유 버튼 4상태 (S7). 색 말고도 아이콘·문구·테두리 모양(없음/점선/채움/선)이 모두 달라요.
 * 상태 판단은 서버가 하고, 이 컴포넌트는 받은 상태를 그리기만 해요.
 */
export function ShareButton({ state, month, unlockAt, sentAt, doneLabel, onShare, onResend }: Props) {
  const c = useCopy()
  const countdown = useCountdown(state === 'locked' ? unlockAt : undefined)
  const base = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-md px-4 text-body transition-colors duration-(--sl-duration)'

  if (state === 'locked')
    return (
      <button type="button" aria-disabled="true" className={`${base} border border-line text-fg-muted`}>
        <Icon name="lock" size={20} />
        <span>
          {c.share.lockedUntil(month)} <span className="font-semibold text-fg">{countdown}</span>
        </span>
      </button>
    )
  if (state === 'needs-import')
    return (
      <button type="button" aria-disabled="true" className={`${base} border border-dashed border-control text-fg`}>
        <Icon name="monitor" size={20} className="text-fg-muted" />
        {c.share.needsImport(month)}
      </button>
    )
  if (state === 'ready')
    return (
      <button type="button" onClick={onShare} className={`${base} bg-ink font-semibold text-on-ink hover:bg-ink-hover active:bg-ink-press`}>
        <Icon name="share" size={20} />
        {c.share.ready(month)}
      </button>
    )
  return (
    <div className={`${base} justify-between border border-line pr-1`}>
      <span className="flex items-center gap-2 text-fg">
        <Icon name="check" size={20} className="text-gold" />
        {doneLabel ?? c.share.done(sentAt ?? '')}
      </span>
      <button type="button" onClick={onResend} className="inline-flex min-h-11 items-center px-3 font-semibold text-gold hover:underline underline-offset-4">
        {c.share.resend}
      </button>
    </div>
  )
}
