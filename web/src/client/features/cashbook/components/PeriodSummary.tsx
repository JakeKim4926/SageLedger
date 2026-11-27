import { Amount } from "../../../components/ui/Amount";
import type { MonthlyStat } from "../../../../shared/contract";
import { yearMonthLabel } from "../../../../shared/time";
import { ALL } from "../cashbook";

export interface PeriodSummaryProps {
  period: string;
  /** 고른 달의 통계 (PC 값 그대로). 전체 기간이면 없음 */
  stat: MonthlyStat | undefined;
  category: string | null;
  count: number;
  /** 고른 분류의 표시용 합계 */
  categorySum: number;
}

const item = "flex items-baseline gap-2";

/** 고른 달의 들어온 돈·나간 돈·달 끝 잔액. 분류를 고르면 그 분류 합계 (design/mockup/src/screens/S4Ledger.tsx) */
export function PeriodSummary({ period, stat, category, count, categorySum }: PeriodSummaryProps) {
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-body">
      {stat && !category && (
        <>
          <div className={item}>
            <dt className="text-fg-muted">들어온 돈</dt>
            <dd className="font-semibold">
              <Amount value={stat.income} kind="income" />
            </dd>
          </div>
          <div className={item}>
            <dt className="text-fg-muted">나간 돈</dt>
            <dd className="font-semibold">
              <Amount value={stat.expense} kind="expense" />
            </dd>
          </div>
          <div className={item}>
            <dt className="text-fg-muted">달 끝 잔액</dt>
            <dd className="font-semibold">
              <Amount value={stat.balance_end} />
            </dd>
          </div>
        </>
      )}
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
      {!stat && !category && (
        <div className={item}>
          <dt className="sr-only">{period === ALL ? "전체 기간" : yearMonthLabel(period)}</dt>
          <dd className="text-fg-muted">{count}건</dd>
        </div>
      )}
    </dl>
  );
}
