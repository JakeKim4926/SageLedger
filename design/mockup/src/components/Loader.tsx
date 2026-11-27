import { useEffect, useState, type ReactNode } from 'react'
import { useCopy } from '../lib/direction'

/**
 * 로고 로더: 잎 로고의 골드 체크가 그려졌다 지워지기를 반복해요.
 * pathLength=1 이라 대시 길이가 모양과 상관없이 1 — 애니메이션은 tokens.css 의 --animate-draw.
 * 움직임 줄이기 설정이면 애니메이션이 멈추고 체크가 다 그려진 모양으로 보여요.
 */
export function LogoSpinner({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="14" className="fill-ink" />
      <path d="M12 36C12 20 22 11 37 11C37 26 28 36 12 36Z" className="fill-bg" />
      <path d="M13 35L9.5 38.5" className="stroke-bg" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M18 25L22.5 29.5L31 18"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={0}
        fill="none"
        className="animate-draw stroke-gold-line"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 버튼 안 기다림 표시 (16px): 같은 골드 체크가 그려지기를 반복. 글자 색과 상관없이 골드 선 */
export function CheckSpinner({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <path
        d="M2.5 8.5L6.5 12.5L13.5 3.5"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={0}
        fill="none"
        className="animate-draw stroke-gold-line"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export type LoadStage = 'quiet' | 'wait' | 'slow'

/**
 * 기다린 시간에 따라: 0.3초 안에 끝나면 아무것도 안 보여 깜빡임이 없고(quiet),
 * 그 뒤엔 로더 + "장부를 불러오고 있어요"(wait), 3초가 넘으면 "조금 더 걸리고 있어요"(slow).
 * 10초가 넘으면 onTimeout (실패 화면 + 다시 시도). hold 면 시간 초과 없이 계속.
 */
export function useLoadStage(onTimeout?: () => void, hold = false): LoadStage {
  const [stage, setStage] = useState<LoadStage>('quiet')
  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('wait'), 300)
    const t2 = window.setTimeout(() => setStage('slow'), 3000)
    const t3 = hold || !onTimeout ? 0 : window.setTimeout(onTimeout, 10000)
    return () => [t1, t2, t3].forEach((t) => window.clearTimeout(t))
  }, [onTimeout, hold])
  return stage
}

/** 화면 가운데 로더 카드 (골격 위에 떠 있어요). inline = 목록 페이지 견본용, message = 관리자 화면처럼 장부가 아닐 때 문구 */
export function LoadingCard({ stage, inline = false, message }: { stage: LoadStage; inline?: boolean; message?: string }) {
  const s = useCopy().states
  return (
    <div className={inline ? 'flex' : 'pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-(--sl-pad-page)'}>
      <div
        role="status"
        aria-live="polite"
        className={`flex flex-col items-center gap-3 rounded-lg border border-line bg-bg px-8 py-6 text-center shadow-overlay transition-opacity duration-(--sl-duration) ${
          stage === 'quiet' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <LogoSpinner />
        <p className="text-card">{stage === 'slow' ? s.slowTitle : (message ?? s.loading)}</p>
        {stage === 'slow' && <p className="max-w-60 text-caption text-fg-muted">{s.slowBody}</p>}
      </div>
    </div>
  )
}

/**
 * 버튼 글자: 기다리는 동안 CheckSpinner + 다른 문구로 바뀌어도 버튼 폭이 그대로이게,
 * 두 모양을 같은 칸에 겹쳐 두고(안 보이게) 지금 모양만 보여요.
 */
export function BusyLabel({ idle, busy, isBusy }: { idle: ReactNode; busy: string; isBusy: boolean }) {
  const busyContent = (
    <>
      <CheckSpinner />
      {busy}
    </>
  )
  return (
    <span className="grid">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 inline-flex items-center justify-center gap-2">
        {busyContent}
      </span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 inline-flex items-center justify-center gap-2">
        {idle}
      </span>
      <span className="col-start-1 row-start-1 inline-flex items-center justify-center gap-2">{isBusy ? busyContent : idle}</span>
    </span>
  )
}
