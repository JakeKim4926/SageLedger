/** 버튼 안 기다림 표시: 골드 체크가 그려지기를 반복 (design/mockup/src/components/Loader.tsx, design/states.md 기다림 표시) */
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
  );
}
