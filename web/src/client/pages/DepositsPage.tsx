import { useSearchParams } from "react-router";
import { Segmented } from "../components/ui/Segmented";
import { DepositLegend } from "../features/deposits/components/DepositLegend";
import { DepositsSkeleton } from "../features/deposits/components/DepositsSkeleton";
import { DepositTable } from "../features/deposits/components/DepositTable";
import { MemberPicker } from "../features/deposits/components/MemberPicker";
import { MemberRows } from "../features/deposits/components/MemberRows";
import { membersOfYear, pickYear, yearsOf } from "../features/deposits/deposits";
import { useGroupBundle } from "../lib/groupContext";
import { useMe } from "../features/deposits/hooks/useMe";
import { monthOfKst } from "../../shared/time";

/**
 * S3 개인 입금 내역 (design/mockup/src/screens/S3Deposits/S3Deposits.tsx).
 * 주소: ?year=, ?view=table|members, 통계에서 넘어올 때 ?member=(T6) ?month=(T5)
 */
export function DepositsPage() {
  const { groupId, bundle } = useGroupBundle();
  const [params, setParams] = useSearchParams();
  const [meId, setMe] = useMe(groupId);
  if (!bundle)
    return (
      <>
        <h1 className="sr-only">개인 입금 내역</h1>
        <DepositsSkeleton />
      </>
    );

  const thisMonth = monthOfKst(bundle.generated_at);
  const year = pickYear(bundle, params.get("year"), thisMonth);
  const view = params.get("view") === "members" ? "members" : "table";
  const focusMonth = params.get("month");
  const set = (key: string, value: string) =>
    setParams((p) => {
      p.set(key, value);
      return p;
    });

  return (
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title">개인 입금 내역</h1>
        <Segmented
          label="연도"
          value={String(year)}
          onChange={(v) => set("year", v)}
          options={yearsOf(bundle).map((y) => ({ value: String(y), label: String(y) }))}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="보기 방식"
          value={view}
          onChange={(v) => set("view", v)}
          options={[
            { value: "table", label: "표 보기" },
            { value: "members", label: "회원별 보기" },
          ]}
        />
        <MemberPicker groupId={groupId} members={membersOfYear(bundle, year)} value={meId} onChange={setMe} />
      </div>

      {view === "table" ? (
        <DepositTable
          groupId={groupId}
          bundle={bundle}
          year={year}
          thisMonth={thisMonth}
          meId={meId}
          focusMonth={focusMonth?.startsWith(String(year)) ? focusMonth : null}
        />
      ) : (
        <MemberRows groupId={groupId} bundle={bundle} year={year} thisMonth={thisMonth} meId={meId} focusId={params.get("member")} />
      )}

      <DepositLegend view={view} />
    </div>
  );
}
