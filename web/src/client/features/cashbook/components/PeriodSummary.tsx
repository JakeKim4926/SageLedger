import { Amount } from "../../../components/ui/Amount";
import type { MonthlyStat } from "../../../../shared/contract";
import { monthName, yearMonthLabel } from "../../../../shared/time";
import type { LedgerPeriod, YearSummary } from "../cashbook";

export interface PeriodSummaryProps {
  period: LedgerPeriod;
  /** 한 달 보기의 통계 (PC 값 그대로) */
  stat: MonthlyStat | undefined;
  /** 한 해 보기의 요약 (월별 통계 합 + 마지막 달 말 잔액) */
  year: YearSummary | undefined;
  category: string | null;
  count: number;
  /** 고른 분류의 표시용 합계 */
  categorySum: number;
}

const item = "flex items-baseline gap-2";

function Totals({ income, expense, endLabel, end }: { income: number; expense: number; endLabel: string; end: number }) {
  return (
    <>
      <div className={item}>
        <dt className="text-fg-muted">들어온 돈</dt>
        <dd className="font-semibold">
          <Amount value={income} kind="income" />
        </dd>
      </div>
      <div className={item}>
        <dt className="text-fg-muted">나간 돈</dt>
        <dd className="font-semibold">
          <Amount value={expense} kind="expense" />
        </dd>
      </div>
      <div className={item}>
        <dt className="text-fg-muted">{endLabel}</dt>
        <dd className="font-semibold">
          <Amount value={end} />
        </dd>
      </div>
    </>
  );
}

/** 한 달: 들어온 돈·나간 돈·달 끝 잔액, 한 해: 그해 합과 마지막 달 말 잔액, 분류를 고르면 그 분류 합계 (design/mockup/src/screens/S4Ledger.tsx) */
export function PeriodSummary({ period, stat, year, category, count, categorySum }: PeriodSummaryProps) {
  const label = period.view === "all" ? "전체 기간" : period.view === "year" ? `${period.key}년` : yearMonthLabel(period.key);
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-body">
      {stat && !category && <Totals income={stat.income} expense={stat.expense} endLabel="달 끝 잔액" end={stat.balance_end} />}
      {/* 연말이 아직 안 온 해도 있어서 그해 마지막 달 이름으로 */}
      {year && !category && <Totals income={year.income} expense={year.expense} endLabel={`${monthName(year.lastMonth)} 말 잔액`} end={year.balanceEnd} />}
      {category && (
        <div className={item}>
          <dt className="text-fg-muted">
            {category} {count}건 합계
          </dt>
          <dd className="font-semibold">
            <Amount value={Math.abs(categorySum)} kind={categorySum >= 0 ? "income" : "expense"} />
          </dd>
        </div>
      )}
      {!stat && !year && !category && (
        <div className={item}>
          <dt className="sr-only">{label}</dt>
          <dd className="text-fg-muted">{count}건</dd>
        </div>
      )}
    </dl>
  );
}
