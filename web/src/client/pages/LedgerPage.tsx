import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "../components/ui/EmptyState";
import { FilterChip } from "../components/ui/FilterChip";
import {
  ALL,
  categoriesOf,
  displaySum,
  emptyText,
  ledgerMonths,
  periodStat,
  pickPeriod,
  rowsInPeriod,
} from "../features/cashbook/cashbook";
import { LedgerList } from "../features/cashbook/components/LedgerList";
import { LedgerSkeleton } from "../features/cashbook/components/LedgerSkeleton";
import { LedgerTable } from "../features/cashbook/components/LedgerTable";
import { MonthStepper } from "../features/cashbook/components/MonthStepper";
import { PeriodSummary } from "../features/cashbook/components/PeriodSummary";
import { useGroupBundle } from "../lib/groupContext";
import { useIsDesktop } from "../lib/media";

/**
 * S4 입출금 내역 (W5, design/mockup/src/screens/S4Ledger.tsx).
 * 주소: ?month=YYYY-MM|all, ?cat=분류, ?seq=순번 (통계에서 눌러 들어올 때 그 거래를 표시)
 */
export function LedgerPage() {
  const { bundle } = useGroupBundle();
  const [params, setParams] = useSearchParams();
  const desktop = useIsDesktop();
  const seq = params.get("seq");

  // 통계에서 특정 거래로 들어오면 그 줄을 화면 가운데로 (PC 표 ↔ 폰 목록이 바뀌어도)
  const ready = bundle !== null;
  useEffect(() => {
    if (ready && seq) document.querySelector(`[data-seq="${CSS.escape(seq)}"]`)?.scrollIntoView({ block: "center" });
  }, [ready, seq, desktop]);

  if (!bundle)
    return (
      <>
        <h1 className="sr-only">입출금 내역</h1>
        <LedgerSkeleton />
      </>
    );

  const months = ledgerMonths(bundle);
  const latest = months.at(-1) ?? ALL;
  const period = pickPeriod(months, params.get("month"));
  const cat = params.get("cat") || null;
  const inPeriod = rowsInPeriod(bundle, period);
  const rows = cat ? inPeriod.filter((r) => r.category === cat) : inPeriod;
  const set = (key: string, value: string | null) =>
    setParams((p) => {
      if (value === null) p.delete(key);
      else p.set(key, value);
      return p;
    });

  return (
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title">입출금 내역</h1>
        <div className="flex flex-wrap items-center gap-2">
          {period !== ALL && <MonthStepper months={months} value={period} onChange={(m) => set("month", m)} />}
          <FilterChip selected={period === ALL} onClick={() => set("month", period === ALL ? latest : ALL)}>
            전체 기간
          </FilterChip>
        </div>
      </div>

      <div role="group" aria-label="분류" className="-mx-(--sl-pad-page) flex gap-2 overflow-x-auto px-(--sl-pad-page) pb-1 lg:flex-wrap">
        <FilterChip selected={!cat} onClick={() => set("cat", null)} className="shrink-0">
          전체
        </FilterChip>
        {categoriesOf(inPeriod, cat).map((x) => (
          <FilterChip key={x} selected={cat === x} onClick={() => set("cat", cat === x ? null : x)} className="shrink-0">
            {x}
          </FilterChip>
        ))}
      </div>

      <PeriodSummary period={period} stat={periodStat(bundle, period)} category={cat} count={rows.length} categorySum={displaySum(rows)} />

      {rows.length === 0 ? (
        <EmptyState icon="inbox" title={emptyText(cat, period)} />
      ) : desktop ? (
        <LedgerTable rows={rows} grouped={period === ALL} seq={seq} />
      ) : (
        <LedgerList rows={rows} grouped={period === ALL} seq={seq} />
      )}
    </div>
  );
}
