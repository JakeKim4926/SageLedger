import { Skeleton } from "../../../components/ui/Skeleton";

/** S3 처음 불러오는 중: 실제 배치 자리에 연한 골격. 로더 카드는 GroupLayout 이 띄운다 (design/mockup/src/screens/States.tsx deposits) */
export function DepositsSkeleton() {
  return (
    <div aria-hidden="true" className="opacity-60">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-10 w-32 rounded-pill" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-10 w-48 rounded-pill" />
          <Skeleton className="h-10 w-32 rounded-pill" />
        </div>
        <div className="flex flex-col gap-1">
          <Skeleton className="h-16 w-full" />
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-(--sl-row-h) w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
