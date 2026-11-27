import { Skeleton } from "../../../components/ui/Skeleton";

const box = "rounded-lg border border-line p-(--sl-pad-card)";
const lines = (n: number, cls = "h-4") =>
  Array.from({ length: n }, (_, i) => <Skeleton key={i} className={`${cls} ${i % 3 === 2 ? "w-2/3" : "w-full"}`} />);

/**
 * S2 처음 불러오는 중: 실제 배치와 같은 자리에 연한 골격 (내용이 들어올 때 덜컹거리지 않게).
 * 로더 카드와 화면 읽기 안내는 GroupLayout 이 띄운다 (design/states.md 1번, design/mockup/src/screens/States.tsx)
 */
export function HomeSkeleton() {
  return (
    <div aria-hidden="true" className="opacity-60">
      <div className="mx-auto grid max-w-(--sl-content-max) grid-cols-1 gap-(--sl-gap-section) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:grid-cols-12 lg:pt-(--sl-gap-section)">
        <div className="flex flex-col gap-3 lg:col-span-7">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-5 w-56" />
        </div>
        <div className="flex flex-col gap-(--sl-gap-block) lg:col-span-5">
          <div className={`flex flex-col gap-2 ${box}`}>{lines(2)}</div>
          <div className={`flex flex-col gap-3 ${box}`}>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-1.5 w-full" />
          </div>
        </div>
        <div className={`flex flex-col gap-4 lg:col-span-7 ${box}`}>
          <Skeleton className="h-5 w-28" />
          {lines(3, "h-10")}
        </div>
        <div className={`flex flex-col gap-3 lg:col-span-5 ${box}`}>
          <Skeleton className="h-5 w-20" />
          {lines(2)}
        </div>
      </div>
    </div>
  );
}
