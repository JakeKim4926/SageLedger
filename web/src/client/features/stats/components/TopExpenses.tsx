import { Link } from "react-router";
import { Amount } from "../../../components/ui/Amount";
import { EmptyState } from "../../../components/ui/EmptyState";
import type { Bundle, YearMonth } from "../../../../shared/contract";
import { shortDate } from "../../../../shared/time";
import { screenHref, topExpenses } from "../stats";
import { ChartCard } from "./ChartCard";

/** T8 큰 지출 TOP 5: 기간 안 지출을 금액순. 누르면 입출금 그 거래 (design/mockup/src/screens/S5Stats.tsx TopExpenses) */
export function TopExpenses({ bundle, months, base }: { bundle: Bundle; months: YearMonth[]; base: string }) {
  const top = topExpenses(bundle.cashbook, months);
  return (
    <ChartCard title="큰 지출 TOP 5" description="기간 안에서 금액이 큰 지출">
      {top.length === 0 ? (
        <EmptyState icon="inbox" title="이 기간에는 지출이 없어요" />
      ) : (
        <ol className="flex flex-col">
          {top.map((r, i) => {
            const date = r.date ?? "";
            return (
              <li key={`${r.seq}-${i}`} className="border-t border-t-line first:border-t-0">
                <Link
                  to={screenHref(base, "ledger", { month: date.slice(0, 7), seq: String(r.seq) })}
                  className="group grid min-h-12 grid-cols-[1.5rem_1fr_auto] items-center gap-x-3 py-2"
                >
                  <span className="text-table font-bold text-fg-muted">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-body group-hover:underline group-hover:underline-offset-4">{r.detail}</span>
                    <span className="text-caption text-fg-muted">
                      {date.slice(0, 4)}. {shortDate(date)} · {r.category ?? "–"}
                    </span>
                  </span>
                  <Amount value={r.amount ?? 0} kind="expense" unit={false} className="text-body font-semibold" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </ChartCard>
  );
}
