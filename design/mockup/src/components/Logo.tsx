import { useTraits } from '../lib/direction'

/** A: 잎 + 체크 / B: S + 이중 밑줄 (design/foundations/03-logo.md, 2차 색 규칙) */
export function LogoMark({ size = 32, decorative = false }: { size?: number; decorative?: boolean }) {
  const { logo } = useTraits()
  const a11y = decorative ? { 'aria-hidden': true as const } : { role: 'img', 'aria-label': 'SageLedger' }
  const small = size < 24
  if (logo === 'leaf') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" {...a11y}>
        <rect width="48" height="48" rx="14" className="fill-ink" />
        <path d="M12 36C12 20 22 11 37 11C37 26 28 36 12 36Z" className="fill-bg" />
        {!small && <path d="M13 35L9.5 38.5" className="stroke-bg" strokeWidth="2.4" strokeLinecap="round" />}
        <path
          d="M18 25L22.5 29.5L31 18"
          fill="none"
          className="stroke-gold-line"
          strokeWidth={small ? 5 : 3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" {...a11y}>
      <rect x="0.5" y="0.5" width="47" height="47" rx="4" className={small ? 'fill-bg' : 'fill-bg stroke-line-strong'} />
      <text
        x="24"
        y="31"
        textAnchor="middle"
        fontWeight={small ? 800 : 700}
        fontSize={small ? 32 : 26}
        className="fill-fg"
        style={{ fontFamily: 'var(--font-sans)' }}
      >
        S
      </text>
      <rect x={small ? 11 : 15} y="35" width={small ? 26 : 18} height={small ? 3.5 : 1.6} className="fill-gold-line" />
      <rect x={small ? 11 : 15} y={small ? 41 : 38.4} width={small ? 26 : 18} height={small ? 3.5 : 1.6} className="fill-gold-line" />
    </svg>
  )
}

export function Wordmark({ className = '' }: { className?: string }) {
  const { logo } = useTraits()
  if (logo === 'leaf') return <span className={`font-extrabold tracking-[-0.02em] ${className}`}>SageLedger</span>
  return (
    <span className={`font-semibold tracking-[-0.01em] ${className}`}>
      Sage<span className="border-b-(length:--sl-line-double) border-double border-gold-line">Ledger</span>
    </span>
  )
}
