import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "../components/ui/EmptyState";
import { FilterChip } from "../components/ui/FilterChip";
import { Segmented } from "../components/ui/Segmented";
import {
  categoriesOf,
  categoryOf,
  displaySum,
  emptyText,
  LEDGER_VIEWS,
  ledgerMonths,
  ledgerYears,
  periodStat,
  readPeriod,
  rowsInPeriod,
  switchView,
  undatedCount,
  yearSummary,
  type LedgerView,
} from "../features/cashbook/cashbook";
import { LedgerList } from "../features/cashbook/components/LedgerList";
import { LedgerSkeleton } from "../features/cashbook/components/LedgerSkeleton";
import { LedgerTable } from "../features/cashbook/components/LedgerTable";
import { MonthStepper } from "../features/cashbook/components/MonthStepper";
import { PeriodSummary } from "../features/cashbook/components/PeriodSummary";
import { useGroupBundle } from "../lib/groupContext";
import { useIsDesktop } from "../lib/media";

const VIEW_LABEL: Record<LedgerView, string> = { month: "한 달", year: "한 해", all: "전체" };

/**
 * S4 입출금 내역 (W5, design/mockup/src/screens/S4Ledger.tsx). 보기 범위: 한 달 / 한 해 / 전체.
 * 주소: ?month=YYYY-MM|all, ?year=YYYY(한 해), ?cat=분류, ?seq=순번 (통계에서 눌러 들어올 때 그 거래를 표시)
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
  const period = readPeriod(months, params.get("month"), params.get("year"));
  const cat = params.get("cat") || null;
  const inPeriod = rowsInPeriod(bundle, period);
  const rows = cat ? inPeriod.filter((r) => categoryOf(r.category) === cat) : inPeriod;
  const undated = undatedCount(bundle, period, cat);
  const set = (next: Record<string, string | null>) =>
    setParams((p) => {
      for (const [k, v] of Object.entries(next)) {
        if (v === null) p.delete(k);
        else p.set(k, v);
      }
      return p;
    });

  return (
    <div className="mx-auto flex max-w-(--sl-content-max) flex-col gap-(--sl-gap-block) px-(--sl-pad-page) pt-(--sl-gap-block) pb-(--sl-gap-section)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title">입출금 내역</h1>
        {months.length > 0 && (
          <Segmented
            label="보기 범위"
            value={period.view}
            onChange={(v) => {
              const next = switchView(period, v, months);
              if (next) set(next);
            }}
            options={LEDGER_VIEWS.map((v) => ({ value: v, label: VIEW_LABEL[v] }))}
          />
        )}
      </div>
      {period.view === "month" && <MonthStepper months={months} value={period.key} onChange={(m) => set({ month: m })} />}
      {period.view === "year" && (
        <Segmented
          label="연도"
          value={period.key}
          onChange={(y) => set({ year: y, month: null })}
          options={ledgerYears(months).map((y) => ({ value: y, label: y }))}
          className="w-fit"
        />
      )}

      <div role="group" aria-label="분류" className="-mx-(--sl-pad-page) flex gap-2 overflow-x-auto px-(--sl-pad-page) pb-1 lg:flex-wrap">
        <FilterChip selected={!cat} onClick={() => set({ cat: null })} className="shrink-0">
          전체
        </FilterChip>
        {categoriesOf(inPeriod, cat).map((x) => (
          <FilterChip key={x} selected={cat === x} onClick={() => set({ cat: cat === x ? null : x })} className="shrink-0">
            {x}
          </FilterChip>
        ))}
      </div>

      <PeriodSummary
        period={period}
        stat={periodStat(bundle, period)}
        year={yearSummary(bundle, period)}
        category={cat}
        count={rows.length}
        categorySum={displaySum(rows)}
      />

      {rows.length === 0 ? (
        <EmptyState icon="inbox" title={emptyText(cat, period)} />
      ) : desktop ? (
        <LedgerTable rows={rows} grouped={period.view !== "month"} seq={seq} />
      ) : (
        <LedgerList rows={rows} grouped={period.view !== "month"} seq={seq} />
      )}
      {/* 한 달·한 해에서는 어느 달인지 모르는 줄이 빠지니까 몇 건인지 알려 준다 */}
      {undated > 0 && <p className="text-caption text-fg-muted">날짜가 없는 거래 {undated}건은 전체 기간에서 볼 수 있어요</p>}
    </div>
  );
}
