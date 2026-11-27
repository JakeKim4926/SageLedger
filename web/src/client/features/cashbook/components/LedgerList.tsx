import type { CashbookRow } from "../../../../shared/contract";
import { yearMonthLabel } from "../../../../shared/time";
import { groupByMonth, isCurrentRow, UNDATED } from "../cashbook";
import { CashRowItem } from "./CashRowItem";

export interface LedgerListProps {
  rows: CashbookRow[];
  /** 한 해·전체면 달 제목으로 나눈다 (날짜 없는 줄은 맨 아래 "날짜 없음") */
  grouped: boolean;
  /** 표시할 거래 순번 (?seq=) */
  seq: string | null;
}

const title = (m: string) => (m === UNDATED ? "날짜 없음" : yearMonthLabel(m));

/** 폰: 한 줄 목록 (design/mockup/src/screens/S4Ledger.tsx LedgerList) */
export function LedgerList({ rows, grouped, seq }: LedgerListProps) {
  const groups: [string, CashbookRow[]][] = grouped ? groupByMonth(rows) : [["", rows]];
  return (
    <div className="flex flex-col gap-(--sl-gap-section)">
      {groups.map(([m, rs], gi) => (
        <section key={`${m}-${gi}`} aria-label={m ? title(m) : undefined} className="flex flex-col gap-2">
          {m && (
            <h2 className="sticky top-(--sl-topbar-h) z-10 -mx-(--sl-pad-page) border-b border-line bg-bg px-(--sl-pad-page) py-2 text-caption font-semibold text-fg-muted">
              {title(m)} · {rs.length}건
            </h2>
          )}
          <ul className="flex flex-col">
            {rs.map((r, i) => (
              <CashRowItem
                key={`${r.seq}-${i}`}
                row={r}
                note={r.seq !== null ? `#${r.seq}` : undefined}
                current={isCurrentRow(r, seq)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
