import { Skeleton } from "../../../components/ui/Skeleton";

const box = "flex flex-col gap-3 rounded-lg border border-line p-(--sl-pad-card)";

/** S8 공유 상태를 받는 중: 돌아가기·제목·이미지 자리·문구 상자·단계 버튼 골격 (design/mockup/src/screens/States.tsx AdminLoadingBody) */
export function ShareSkeleton() {
  return (
    <div aria-hidden="true" className="opacity-60">
      <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-2 pb-(--sl-gap-section) lg:pt-(--sl-gap-block)">
        <Skeleton className="h-6 w-36" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-56" />
        </div>
        <div className="grid grid-cols-1 items-start gap-(--sl-gap-block) lg:grid-cols-[minmax(0,1fr)_26rem]">
          <div className={box}>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="aspect-[1200/1270] max-h-96 w-full rounded-md" />
          </div>
          <div className="flex flex-col gap-(--sl-gap-block)">
            <div className={box}>
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-40 w-full rounded-md" />
            </div>
            <div className={box}>
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-(--sl-touch) w-full rounded-md" />
              <Skeleton className="h-(--sl-touch) w-full rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
