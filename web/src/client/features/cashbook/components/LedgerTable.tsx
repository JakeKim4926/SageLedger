import { Amount } from "../../../components/ui/Amount";
import type { CashbookRow } from "../../../../shared/contract";
import { formatNumber } from "../../../../shared/money";
import { shortDate, yearMonthLabel } from "../../../../shared/time";
import { groupByMonth, isCurrentRow, UNDATED } from "../cashbook";

export interface LedgerTableProps {
  rows: CashbookRow[];
  /** 한 해·전체면 달 제목 줄로 나눈다 (날짜 없는 줄은 맨 아래 "날짜 없음") */
  grouped: boolean;
  /** 표시할 거래 순번 (?seq=) */
  seq: string | null;
}

const line = "border-r border-r-line last:border-r-0"; // 열 구분선 (C안)
const th = `sticky top-(--sl-topbar-h) z-10 h-(--sl-row-h) border-b border-b-ink bg-bg px-3 text-left text-caption font-semibold text-fg-muted ${line}`;
const td = `h-(--sl-row-h) border-b border-b-line px-3 ${line}`;
// 통계에서 눌러 들어온 거래: 위아래 골드 선 (S3 DepositTable 과 같은 방식)
const marked = { boxShadow: "inset 0 1px 0 var(--color-gold-line), inset 0 -1px 0 var(--color-gold-line)" };

/** PC: 장부 표. 행 40px, 숫자 오른쪽 정렬 (design/mockup/src/screens/S4Ledger.tsx LedgerTable) */
export function LedgerTable({ rows, grouped, seq }: LedgerTableProps) {
  const groups: [string, CashbookRow[]][] = grouped ? groupByMonth(rows) : [["", rows]];
  return (
    <table className="w-full table-fixed border-separate border-spacing-0 text-table">
      <caption className="sr-only">입출금 내역</caption>
      <colgroup>
        <col className="w-16" />
        <col className="w-20" />
        <col className="w-16" />
        <col className="w-28" />
        <col />
        <col className="w-36" />
        <col className="w-36" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className={`${th} text-right`}>
            순번
          </th>
          <th scope="col" className={th}>
            날짜
          </th>
          <th scope="col" className={th}>
            구분
          </th>
          <th scope="col" className={th}>
            분류
          </th>
          <th scope="col" className={th}>
            세부 내역
          </th>
          <th scope="col" className={`${th} text-right`}>
            금액
          </th>
          <th scope="col" className={`${th} text-right`}>
            잔액
          </th>
        </tr>
      </thead>
      {/* 달마다 tbody 하나: 달 제목은 그 아래 줄들의 제목 (rowgroup) */}
      {groups.map(([m, rs], gi) => (
          <tbody key={`${m}-${gi}`}>
            {m && (
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={7}
                  className="h-(--sl-row-h) border-b border-b-line-strong px-3 pt-3 text-left text-caption font-semibold text-fg-muted"
                >
                  {m === UNDATED ? "날짜 없음" : yearMonthLabel(m)} · {rs.length}건
                </th>
              </tr>
            )}
            {rs.map((r, i) => {
              const current = isCurrentRow(r, seq);
              const style = current ? marked : undefined;
              return (
                <tr key={`${r.seq}-${i}`} data-seq={r.seq ?? undefined} aria-current={current || undefined}>
                  <td style={style} className={`${td} text-right text-fg-muted`}>{r.seq}</td>
                  <td style={style} className={`${td} text-fg-muted`}>{r.date ? shortDate(r.date) : "–"}</td>
                  <td style={style} className={`${td} text-fg-muted`}>{r.kind ?? "–"}</td>
                  <td style={style} className={td}>{r.category ?? "–"}</td>
                  <td style={style} className={`${td} truncate`} title={r.detail ?? undefined}>
                    {r.detail}
                  </td>
                  <td style={style} className={`${td} text-right font-semibold`}>
                    {r.amount !== null && <Amount value={r.amount} kind={r.kind === "수입" ? "income" : "expense"} unit={false} />}
                  </td>
                  <td style={style} className={`${td} text-right`}>{formatNumber(r.balance)}</td>
                </tr>
              );
            })}
          </tbody>
      ))}
    </table>
  );
}
