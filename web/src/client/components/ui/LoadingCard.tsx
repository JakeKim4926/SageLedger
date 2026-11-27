import type { LoadStage } from "./useLoadStage";

/** 로고 로더: 잎 로고의 골드 체크가 그려졌다 지워진다. pathLength=1 이라 대시 길이가 모양과 상관없이 1 */
function LogoSpinner() {
  return (
    <svg width={48} height={48} viewBox="0 0 48 48" aria-hidden="true">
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
  );
}

export interface LoadingCardProps {
  stage: LoadStage;
  title: string;
  /** slow 단계에서 바뀌는 제목·설명 */
  slowTitle: string;
  slowBody: string;
}

/** 화면 가운데 로더 카드: 연한 골격 위에 떠 있다 (design/mockup/src/components/Loader.tsx LoadingCard) */
export function LoadingCard({ stage, title, slowTitle, slowBody }: LoadingCardProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-(--sl-pad-page)">
      <div
        role="status"
        aria-live="polite"
        className={`flex flex-col items-center gap-3 rounded-lg border border-line bg-bg px-8 py-6 text-center shadow-overlay transition-opacity duration-(--sl-duration) ${
          stage === "quiet" ? "opacity-0" : "opacity-100"
        }`}
      >
        <LogoSpinner />
        <p className="text-card">{stage === "slow" ? slowTitle : title}</p>
        {stage === "slow" && <p className="max-w-60 text-caption text-fg-muted">{slowBody}</p>}
      </div>
    </div>
  );
}
