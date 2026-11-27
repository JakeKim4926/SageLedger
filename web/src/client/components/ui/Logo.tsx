/** 로고: 잎 + 체크 (확정안 c, design/foundations/03-logo.md). 24px 미만은 단순화한 모양. */
export function LogoMark({ size = 32, decorative = false }: { size?: number; decorative?: boolean }) {
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": "SageLedger" };
  const small = size < 24;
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
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`font-extrabold tracking-logo ${className}`}>SageLedger</span>;
}
