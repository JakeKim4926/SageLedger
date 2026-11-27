import { Skeleton } from "../../../components/ui/Skeleton";

/** S5 불러오는 중: 실제 배치 자리에 연한 골격. 로더 카드는 GroupLayout 이 띄운다 (design/mockup/src/screens/States.tsx stats) */
export function StatsSkeleton() {
  return (
    <div aria-hidden="true" className="opacity-60">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-10 w-64 rounded-pill" />
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5 lg:gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className={`h-16 rounded-md ${i === 4 ? "col-span-2 lg:col-span-1" : ""}`} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-(--sl-gap-block) lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-3 rounded-lg border border-line p-(--sl-pad-card)">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-56 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
