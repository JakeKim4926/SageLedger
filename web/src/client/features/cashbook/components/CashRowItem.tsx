import { Amount } from "../../../components/ui/Amount";
import type { CashbookRow } from "../../../../shared/contract";
import { formatNumber } from "../../../../shared/money";
import { shortDate } from "../../../../shared/time";

/**
 * 입출금 한 줄 (목록형): 날짜 · 내역(+분류) · 금액(+잔액). S2 최근 입출금과 S4 폰 목록이 같이 쓴다.
 * (design/mockup/src/components/CashRow.tsx)
 */
export function CashRowItem({ row }: { row: CashbookRow }) {
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 border-t border-t-line py-3 first:border-t-0 first:pt-0">
      <span className="w-10 text-table text-fg-muted">{row.date ? shortDate(row.date) : ""}</span>
      <span className="min-w-0">
        <span className="block truncate text-body">{row.detail}</span>
        <span className="text-caption text-fg-muted">{row.category}</span>
      </span>
      <span className="text-right">
        {row.amount !== null && (
          <Amount
            value={row.amount}
            kind={row.kind === "수입" ? "income" : "expense"}
            unit={false}
            className="block text-body font-semibold"
          />
        )}
        <span className="text-caption text-fg-muted">{formatNumber(row.balance)}</span>
      </span>
    </li>
  );
}
