import { Skeleton } from "../../../components/ui/Skeleton";

const lines = (n: number) =>
  Array.from({ length: n }, (_, i) => <Skeleton key={i} className={`h-4 ${i % 3 === 2 ? "w-2/3" : "w-full"}`} />);

/** S6 불러오는 중: 글 자리에 연한 골격. 로더 카드는 GroupLayout 이 띄운다 (design/mockup/src/screens/States.tsx rules) */
export function RulesSkeleton() {
  return (
    <div aria-hidden="true" className="opacity-60">
      <div className="mx-auto max-w-(--sl-content-max) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section) lg:pt-(--sl-gap-section)">
        <div className="sl-prose mx-auto flex flex-col gap-3">
          <Skeleton className="h-8 w-48" />
          {lines(3)}
          <Skeleton className="mt-6 h-6 w-24" />
          {lines(4)}
        </div>
      </div>
    </div>
  );
}
