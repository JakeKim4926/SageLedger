import { useEffect } from "react";
import { Avatar } from "../../../components/ui/Avatar";
import { avatarUrl } from "../../../lib/api";
import type { Bundle, YearMonth } from "../../../../shared/contract";
import { formatManShort, formatManwon } from "../../../../shared/money";
import { feeAt, feeMonthOf, feeShape, feeTiers, markLabel, yearGrid, type Cell } from "../deposits";
import { DuesMark, WaitingMark } from "./DuesMark";

function Mark({ cell, fee, tiers }: { cell: Cell; fee: number | null; tiers: number[] }) {
  switch (cell.kind) {
    case "paid": {
      const amount = fee ?? cell.amount;
      return <DuesMark shape={feeShape(tiers, amount)} amount={amount} timing={cell.timing} />;
    }
    case "paid-diff":
      return <span className="font-semibold text-gold">{formatManShort(cell.amount)}</span>;
    case "unpaid":
      return <span className="font-semibold">미</span>;
    case "na":
      return <span className="text-fg-muted">–</span>;
    case "waiting":
      return <WaitingMark />;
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
  /** 줄 전체를 누름 → 내 이름 (표 보기와 같다) */
  onPick: (id: string, kbd: boolean) => void;
  /** 통계(T6)에서 고른 회원: 그 줄을 화면 가운데로 (내 이름 선택은 바꾸지 않음) */
  focusId: string | null;
}

/**
 * 회원별 보기 (design/mockup/src/screens/S3Deposits/MemberRows.tsx): 한 사람당 한 줄 — 아바타 + 이름 + 월회비, 12개월 기호.
 * 기호 하나가 그 달 회비(채움)와 납부 시점(꼬리, PC 판정 timing)을 같이 보여 준다. 폰 세로 화면에서 가로 스크롤 없이.
 */
export function MemberRows({ groupId, bundle, year, thisMonth, meId, onPick, focusId }: MemberRowsProps) {
  useEffect(() => {
    if (focusId) document.querySelector(`[data-member="${CSS.escape(focusId)}"]`)?.scrollIntoView({ block: "center" });
  }, [focusId]);
  const g = yearGrid(bundle, year, { thisMonth });
  const tiers = feeTiers(bundle);
  const feeMonth = feeMonthOf(year, thisMonth);
  const cols = { gridTemplateColumns: `repeat(${g.months.length}, minmax(0, 1fr))` };
  return (
    <div className="flex flex-col">
      <div
        aria-hidden="true"
        style={cols}
        className="sticky top-(--sl-topbar-h) z-10 grid items-end gap-0.5 border-b border-b-ink bg-bg px-(--sl-pad-card) py-2 text-center text-caption text-fg-muted lg:pl-[calc(var(--sl-pad-card)+17rem)]"
      >
        {g.months.map((mo) => (
          <span key={mo} className={`flex flex-col leading-tight ${mo === thisMonth ? "font-bold text-gold" : "font-semibold"}`}>
            <span>
              {Number(mo.slice(5))}
              <span className="hidden lg:inline">월</span>
            </span>
            {mo === thisMonth && <span className="hidden lg:block">이번 달</span>}
          </span>
        ))}
      </div>
      <ul data-pick-area className="flex flex-col">
        {g.members.map((m, ci) => {
          const isMe = m.id === meId;
          const fee = feeAt(m, feeMonth);
          const feeText = `월 ${fee !== null ? formatManwon(fee) : "–"}`;
          return (
            <li
              key={m.id}
              data-member={m.id}
              aria-current={m.id === focusId || undefined}
              className={`relative flex flex-col gap-2 px-(--sl-pad-card) py-3 lg:flex-row lg:items-center lg:gap-4 ${
                isMe ? "border-y border-y-gold-line bg-gold-tint" : "border-b border-b-line"
              } ${m.id === focusId ? "ring-1 ring-gold-line ring-inset" : ""}`}
            >
              {/* 줄 전체가 누르는 영역: 내 이름으로 정하기 (다시 눌러도 풀리지 않는다 — 지우기는 선택기에서) */}
              <button
                type="button"
                aria-label={`${m.name}, ${feeText}, ${isMe ? "내 이름" : "내 이름으로 정하기"}`}
                onClick={(e) => onPick(m.id, e.detail === 0)}
                className="absolute inset-0 rounded-sm -outline-offset-2"
              />
              <div className="flex min-w-0 items-center gap-3 lg:w-64 lg:shrink-0">
                <Avatar name={m.name} src={m.has_avatar ? avatarUrl(groupId, m.id) : undefined} />
                <div className="min-w-0">
                  <p className="text-body font-semibold break-all">
                    {m.name}
                    {isMe && <span className="ml-1.5 text-caption font-semibold text-gold">나</span>}
                  </p>
                  <p className="text-caption text-fg-muted">{feeText}</p>
                </div>
              </div>
              <ol className="grid flex-1 gap-0.5" style={cols} aria-label={`${m.name} 월별 납부`}>
                {g.cells.map((row, r) => {
                  const cell = row[ci];
                  const month = g.months[r];
                  if (!cell || !month) return null;
                  const monthFee = feeAt(m, month);
                  const label = markLabel(month, cell, monthFee);
                  return (
                    <li
                      key={month}
                      aria-label={label}
                      className={`flex h-8 items-center justify-center rounded-sm text-caption ${
                        cell.kind === "unpaid" ? "bg-warn-tint text-warn" : "text-fg"
                      }`}
                    >
                      <Mark cell={cell} fee={monthFee} tiers={tiers} />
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
