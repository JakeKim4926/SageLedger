import { Skeleton } from "../../../components/ui/Skeleton";

/** S7 처음 불러오는 중: 모임 카드 모양 연한 골격 3장 (design/mockup/src/screens/States.tsx AdminLoadingBody) */
export function DashboardSkeleton() {
  return (
    <div aria-hidden="true" className="opacity-60">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-5 w-16" />
        </div>
        <div className="grid grid-cols-1 gap-(--sl-gap-block) md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-4 rounded-lg border border-line p-(--sl-pad-card)">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-(--sl-touch) w-full rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
