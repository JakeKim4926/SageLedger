/** 스켈레톤: 라이트 그레이 막대, 천천히 깜빡임 (움직임 줄이기 설정이면 멈춤) */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-skeleton rounded-sm bg-line ${className}`} />;
}
