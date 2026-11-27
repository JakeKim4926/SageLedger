import { Amount } from "../../../components/ui/Amount";
import { formatPercent } from "../../../../shared/money";
import type { PeriodSummary } from "../stats";

const tile = "flex min-w-0 flex-col gap-1 rounded-md border border-line px-4 py-3";

/** T1 요약: 숫자 카드 5개 (design/mockup/src/screens/S5Stats.tsx Tiles) */
export function SummaryTiles({ sum }: { sum: PeriodSummary }) {
  return (
    <dl className="grid grid-cols-2 gap-2 lg:grid-cols-5 lg:gap-3">
      <div className={tile}>
        <dt className="text-caption text-fg-muted">들어온 돈</dt>
        <dd className="text-amount">
          <Amount value={sum.income} kind="income" />
        </dd>
      </div>
      <div className={tile}>
        <dt className="text-caption text-fg-muted">나간 돈</dt>
        <dd className="text-amount">
          <Amount value={sum.expense} kind="expense" />
        </dd>
      </div>
      <div className={tile}>
        <dt className="text-caption text-fg-muted">{sum.net >= 0 ? "늘어난 돈" : "줄어든 돈"}</dt>
        <dd className="text-amount">
          <Amount value={Math.abs(sum.net)} kind={sum.net >= 0 ? "income" : "expense"} />
        </dd>
      </div>
      <div className={tile}>
        <dt className="text-caption text-fg-muted">
          한 달 평균 지출 <span className="whitespace-nowrap">· {sum.months}개월</span>
        </dt>
        <dd className="text-amount">
          <Amount value={sum.avgExpense} />
        </dd>
      </div>
      <div className={`${tile} col-span-2 lg:col-span-1`}>
        <dt className="text-caption text-fg-muted">평균 납부율 · 지난달까지</dt>
        <dd className="text-amount">{sum.payRate === null ? "–" : formatPercent(sum.payRate)}</dd>
      </div>
    </dl>
  );
}
