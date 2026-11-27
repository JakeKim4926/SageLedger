import { Amount } from "../../../components/ui/Amount";
import type { CashbookRow } from "../../../../shared/contract";
import { formatNumber } from "../../../../shared/money";
import { shortDate } from "../../../../shared/time";

export interface CashRowItemProps {
  row: CashbookRow;
  /** 분류 뒤에 붙는 보조 글자 (S4: 순번 "#12") */
  note?: string;
  /** 통계에서 눌러 들어온 거래 (골드 선) */
  current?: boolean;
}

/**
 * 입출금 한 줄 (목록형): 날짜 · 내역(+분류) · 금액(+잔액). S2 최근 입출금과 S4 폰 목록이 같이 쓴다.
 * (design/mockup/src/components/CashRow.tsx)
 */
export function CashRowItem({ row, note, current = false }: CashRowItemProps) {
  return (
    <li
      aria-current={current || undefined}
      data-seq={row.seq ?? undefined}
      className={`grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 border-t border-t-line py-3 first:border-t-0 first:pt-0 ${
        current ? "rounded-sm ring-1 ring-gold-line" : ""
      }`}
    >
      <span className="w-10 text-table text-fg-muted">{row.date ? shortDate(row.date) : "–"}</span>
      <span className="min-w-0">
        <span className="block truncate text-body">{row.detail}</span>
        <span className="text-caption text-fg-muted">
          {row.category ?? "–"}
          {note && ` · ${note}`}
        </span>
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
