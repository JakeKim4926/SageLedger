import { Amount, BigAmount } from "../../../components/ui/Amount";
import type { Bundle } from "../../../../shared/contract";
import { monthName, monthOfKst } from "../../../../shared/time";
import { currentBalance, thisMonthStat } from "../home";

/** W1: 지금 잔액 + 그 달 들어온 돈·나간 돈 (design/mockup/src/screens/S2Home.tsx) */
export function BalanceSummary({ bundle, className = "" }: { bundle: Bundle; className?: string }) {
  const stat = thisMonthStat(bundle);
  return (
    <section aria-labelledby="balance-label" className={`flex flex-col gap-3 ${className}`}>
      <p id="balance-label" className="text-body font-semibold text-fg-muted">
        지금 모임 잔액
      </p>
      <p className="text-display">
        <BigAmount value={currentBalance(bundle)} />
      </p>
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-body">
        <div className="flex items-baseline gap-2">
          <dt className="text-fg-muted">{monthName(monthOfKst(bundle.generated_at))} 한 달 들어온 돈</dt>
          <dd className="text-amount">
            <Amount value={stat?.income ?? 0} kind="income" />
          </dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-fg-muted">나간 돈</dt>
          <dd className="text-amount">
            <Amount value={stat?.expense ?? 0} kind="expense" />
          </dd>
        </div>
      </dl>
    </section>
  );
}
