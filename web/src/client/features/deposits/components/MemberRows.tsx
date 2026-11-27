import { useEffect } from "react";
import { Avatar } from "../../../components/ui/Avatar";
import { Icon } from "../../../components/ui/Icon";
import { avatarUrl } from "../../../lib/api";
import type { Bundle, YearMonth } from "../../../../shared/contract";
import { formatManShort, formatManwon, formatNumber } from "../../../../shared/money";
import { cellLabel, feeAt, feeHistory, feeMonthOf, yearGrid, type Cell } from "../deposits";

function Mark({ cell }: { cell: Cell }) {
  switch (cell.kind) {
    case "paid":
      return <Icon name="check" size={16} />;
    case "paid-diff":
      return <span className="font-semibold text-gold">{formatManShort(cell.amount)}</span>;
    case "unpaid":
      return <span className="font-semibold">미</span>;
    case "na":
      return <span className="text-fg-muted">–</span>;
    case "waiting":
      return <Icon name="circle" size={14} className="text-fg-muted" />;
    case "future":
      return null;
  }
}

export interface MemberRowsProps {
  groupId: string;
  bundle: Bundle;
  year: number;
  thisMonth: YearMonth;
  meId: string | null;
  /** 통계(T6)에서 고른 회원: 그 줄을 화면 가운데로 (내 이름 선택은 바꾸지 않음) */
  focusId: string | null;
}

/** 회원별 보기: 한 사람당 한 줄 (아바타 + 이름 + 12개월 상태). 폰 세로 화면에서 가로 스크롤 없이 (design/mockup/src/screens/S3Deposits/MemberRows.tsx) */
export function MemberRows({ groupId, bundle, year, thisMonth, meId, focusId }: MemberRowsProps) {
  useEffect(() => {
    if (focusId) document.querySelector(`[data-member="${CSS.escape(focusId)}"]`)?.scrollIntoView({ block: "center" });
  }, [focusId]);
  const g = yearGrid(bundle, year, { thisMonth });
  const feeMonth = feeMonthOf(year, thisMonth);
  const cols = { gridTemplateColumns: `repeat(${g.months.length}, minmax(0, 1fr))` };
  return (
    <div className="flex flex-col">
      <div
        aria-hidden="true"
        style={cols}
        className="sticky top-(--sl-topbar-h) z-10 grid gap-0.5 border-b border-b-ink bg-bg px-(--sl-pad-card) py-2 text-center text-caption font-semibold text-fg-muted lg:pl-[calc(var(--sl-pad-card)+17rem)]"
      >
        {g.months.map((mo) => (
          <span key={mo}>{Number(mo.slice(5))}</span>
        ))}
      </div>
      <ul className="flex flex-col">
        {g.members.map((m, ci) => {
          const isMe = m.id === meId;
          // 미납 개월 수는 PC 가 판정한 묶음 값 (unpaid[].months)
          const unpaid = bundle.unpaid.find((u) => u.member_id === m.id)?.months.length ?? 0;
          const fee = feeAt(m, feeMonth);
          return (
            <li
              key={m.id}
              data-member={m.id}
              aria-current={m.id === focusId || undefined}
              className={`flex flex-col gap-2 border-b border-b-line px-(--sl-pad-card) py-3 lg:flex-row lg:items-center lg:gap-4 ${
                isMe ? "border-x border-x-gold-line bg-gold-tint" : ""
              } ${m.id === focusId ? "ring-1 ring-gold-line ring-inset" : ""}`}
            >
              <div className="flex min-w-0 items-center gap-3 lg:w-64 lg:shrink-0">
                <Avatar name={m.name} src={m.has_avatar ? avatarUrl(groupId, m.id) : undefined} />
                <div className="min-w-0">
                  <p className="text-body font-semibold break-all">
                    {m.name}
                    {isMe && <span className="ml-1.5 text-caption font-semibold text-gold">나</span>}
                  </p>
                  <p className="text-caption text-fg-muted">
                    월 {m.dues.length > 1 ? feeHistory(m) : fee !== null ? formatManwon(fee) : "–"} · 낸 금액 {formatNumber(g.memberTotals[ci] ?? 0)}원
                    {unpaid > 0 && <span className="font-semibold text-warn"> · 미납 {unpaid}개월</span>}
                  </p>
                </div>
              </div>
              <ol className="grid flex-1 gap-0.5" style={cols} aria-label={`${m.name} 월별 납부`}>
                {g.cells.map((row, r) => {
                  const cell = row[ci];
                  const month = g.months[r];
                  if (!cell || !month) return null;
                  const label = cellLabel(m, month, cell);
                  return (
                    <li
                      key={month}
                      aria-label={label}
                      title={label}
                      className={`flex h-8 items-center justify-center rounded-sm text-caption ${
                        cell.kind === "unpaid" ? "bg-warn-tint text-warn" : "text-fg"
                      }`}
                    >
                      <Mark cell={cell} />
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
