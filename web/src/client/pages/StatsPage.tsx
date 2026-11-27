import { useSearchParams } from "react-router";
import { EmptyState } from "../components/ui/EmptyState";
import { Segmented } from "../components/ui/Segmented";
import { BalanceChart } from "../features/stats/components/BalanceChart";
import { CategoryBars } from "../features/stats/components/CategoryBars";
import { IncomeExpenseChart } from "../features/stats/components/IncomeExpenseChart";
import { MemberBars } from "../features/stats/components/MemberBars";
import { MemberCountChart } from "../features/stats/components/MemberCountChart";
import { MonthSelect } from "../features/stats/components/MonthSelect";
import { PayRateChart } from "../features/stats/components/PayRateChart";
import { StatsSkeleton } from "../features/stats/components/StatsSkeleton";
import { SummaryTiles } from "../features/stats/components/SummaryTiles";
import { TopExpenses } from "../features/stats/components/TopExpenses";
import { YearCompareChart } from "../features/stats/components/YearCompareChart";
import { periodMonths, PERIODS, readPeriod, summarize, type Period } from "../features/stats/stats";
import { useGroupBundle } from "../lib/groupContext";
import { monthOfKst } from "../../shared/time";

const PERIOD_LABEL: Record<Period, string> = { this: "올해", last: "작년", all: "전체", custom: "직접 지정" };

/**
 * S5 통계 (spec 4.5, design/mockup/src/screens/S5Stats.tsx). 기간 선택 → T1 요약 → T2~T9.
 * 주소: ?period=this|last|all|custom, ?from=·?to=YYYY-MM. "올해"·"이번 달"은 generated_at 기준.
 */
export function StatsPage() {
  const { groupId, bundle } = useGroupBundle();
  const [params, setParams] = useSearchParams();
  if (!bundle)
    return (
      <>
        <h1 className="sr-only">통계</h1>
        <StatsSkeleton />
      </>
    );

  const base = `/g/${encodeURIComponent(groupId)}`;
  const thisMonth = monthOfKst(bundle.generated_at);
  const thisYear = Number(thisMonth.slice(0, 4));
  const months = bundle.stats.monthly.map((s) => s.month);
  const choice = readPeriod(months, params.get("period"), params.get("from"), params.get("to"));
  const rows = periodMonths(bundle, thisYear, choice);
  const set = (next: Record<string, string>) =>
    setParams((p) => {
      for (const [k, v] of Object.entries(next)) p.set(k, v);
      return p;
    });

  return (
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title">통계</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="기간"
            value={choice.period}
            onChange={(v) => set({ period: v })}
            options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))}
          />
          {choice.period === "custom" && (
            <span className="flex items-center gap-1.5">
              <MonthSelect label="시작 달" months={months} value={choice.from} onChange={(v) => set(v > choice.to ? { from: v, to: v } : { from: v, to: choice.to })} />
              <span aria-hidden="true" className="text-fg-muted">
                ~
              </span>
              <MonthSelect label="끝 달" months={months} value={choice.to} onChange={(v) => set(v < choice.from ? { from: v, to: v } : { from: choice.from, to: v })} />
            </span>
          )}
        </div>
      </div>

      {rows.length > 0 && <SummaryTiles sum={summarize(rows, thisMonth)} />}

      {rows.length === 0 ? (
        <EmptyState icon="chart" title="이 기간에는 기록이 없어요" />
      ) : (
        <div className="grid grid-cols-1 gap-(--sl-gap-block) lg:grid-cols-2">
          <BalanceChart rows={rows} base={base} />
          <IncomeExpenseChart rows={rows} base={base} />
          <CategoryBars rows={rows} base={base} year={choice.period === "this" ? thisYear : choice.period === "last" ? thisYear - 1 : null} />
          <PayRateChart rows={rows} thisMonth={thisMonth} base={base} />
          {/* 회원별 납부는 줄이 많아 PC 에서 두 칸 높이, 회원 수 추이는 마지막 줄 전체 */}
          <MemberBars groupId={groupId} base={base} bundle={bundle} thisYear={thisYear} className="lg:row-span-2" />
          <YearCompareChart bundle={bundle} thisYear={thisYear} base={base} />
          <TopExpenses bundle={bundle} months={rows.map((r) => r.month)} base={base} />
          <MemberCountChart members={bundle.members} rows={rows} className="lg:col-span-2" />
        </div>
      )}
    </div>
  );
}
