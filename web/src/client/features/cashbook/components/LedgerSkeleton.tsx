import { Skeleton } from "../../../components/ui/Skeleton";

/** S4 처음 불러오는 중: 실제 배치 자리에 연한 골격. 로더 카드는 GroupLayout 이 띄운다 (design/mockup/src/screens/States.tsx ledger) */
export function LedgerSkeleton() {
  return (
    <div aria-hidden="true" className="opacity-60">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-10 w-44 rounded-pill" />
        </div>
        <div className="flex gap-2">
          {["w-16", "w-20", "w-14", "w-16"].map((w, i) => (
            <Skeleton key={i} className={`h-9 rounded-pill ${w}`} />
          ))}
        </div>
        <Skeleton className="h-5 w-64" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className={`h-12 ${i % 3 === 2 ? "w-2/3" : "w-full"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
