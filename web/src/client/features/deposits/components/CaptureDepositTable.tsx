import { Avatar } from "../../../components/ui/Avatar";
import type { Bundle, YearMonth } from "../../../../shared/contract";
import { formatManwon, formatNumber } from "../../../../shared/money";
import { monthName } from "../../../../shared/time";
import { feeAt, yearGrid, type CellRule } from "../deposits";
import { cellTone, DepositCell } from "./DepositCell";

export interface CaptureDepositTableProps {
  bundle: Bundle;
  /** 정산한 달 (summary.month): 그해 표를 그리고 그 줄을 금색 선으로 표시 */
  target: YearMonth;
  /** 미납 칸 기준 = summary.unpaid (정산 달까지, spec 2.3) */
  rule: Required<CellRule>;
  /** 회원 ID → data: 아바타 */
  avatars: Record<string, string>;
}

const line = "border-r border-r-line";
const totalTop = "border-t-(length:--sl-line-double) border-double border-t-ink";

/**
 * S9 캡처의 개인 입금 표 (design/mockup/src/screens/S9Capture.tsx). 확대해서 보는 용도라 S3 표보다 작고 촘촘하다.
 * 합계는 표시용으로 더한 것뿐. 회원 총계는 data-fit="total" 로 표시해 두면 화면이 글자를 줄여 맞춘다.
 */
export function CaptureDepositTable({ bundle, target, rule, avatars }: CaptureDepositTableProps) {
  const year = Number(target.slice(0, 4));
  const g = yearGrid(bundle, year, rule);
  return (
    <section aria-label={`${year}년 개인 입금 내역`} className="flex flex-col gap-3">
      <table className="w-full table-fixed border-separate border-spacing-0 text-cap-cell">
        <colgroup>
          <col className="w-(--sl-cap-col-month)" />
          {g.members.map((m) => (
            <col key={m.id} className="w-(--sl-cap-col-member)" />
          ))}
          <col className="w-(--sl-cap-col-total)" />
        </colgroup>
        <thead>
          <tr>
            <th className="border-b-2 border-b-ink pb-2 text-left align-bottom font-semibold">월</th>
            {g.members.map((m) => {
              const fee = feeAt(m, target);
              return (
                <th key={m.id} className={`border-b-2 border-b-ink px-1 pb-2 align-top font-normal ${line}`}>
                  <div className="flex flex-col items-center gap-1">
                    <Avatar name={m.name} src={avatars[m.id]} size="var(--sl-cap-avatar)" />
                    <span className="leading-tight font-semibold break-all">{m.name}</span>
                    <span className="text-fg-muted">{fee === null ? "–" : formatManwon(fee)}</span>
                  </div>
                </th>
              );
            })}
            <th className="border-b-2 border-l border-b-ink border-l-ink pr-2 pb-2 text-right align-bottom font-bold">합계</th>
          </tr>
        </thead>
        <tbody>
          {g.months.map((mo, r) => {
            const isFuture = mo > target;
            return (
              <tr key={mo} className={mo === target ? "sl-cap-target" : undefined}>
                <th scope="row" className={`h-(--sl-cap-row-h) border-b border-b-line text-left ${isFuture ? "font-normal text-fg-muted" : "font-semibold"}`}>
                  {monthName(mo)}
                </th>
                {(g.cells[r] ?? []).map((cell, ci) => (
                  <td key={g.members[ci]?.id} className={`h-(--sl-cap-row-h) border-b border-b-line px-1 text-center ${cellTone(cell, false)} ${line}`}>
                    <DepositCell cell={cell} />
                  </td>
                ))}
                <td className="h-(--sl-cap-row-h) border-b border-l border-b-line border-l-ink pr-2 text-right font-semibold">
                  {isFuture ? "" : formatNumber(g.monthTotals[r] ?? 0)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={`h-(--sl-cap-row-h) text-left font-bold ${totalTop}`}>
              총계
            </th>
            {g.memberTotals.map((t, ci) => (
              <td
                key={g.members[ci]?.id}
                data-fit="total"
                className={`h-(--sl-cap-row-h) overflow-hidden px-1 text-right text-cap-total font-bold whitespace-nowrap ${totalTop} ${line}`}
              >
                {formatNumber(t)}
              </td>
            ))}
            <td className={`h-(--sl-cap-row-h) border-l border-l-ink pr-2 text-right font-extrabold ${totalTop}`}>{formatNumber(g.grand)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
