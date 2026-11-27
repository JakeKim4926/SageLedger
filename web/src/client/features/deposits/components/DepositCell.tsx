import { formatNumber } from "../../../../shared/money";
import { paidWhen, type Cell } from "../deposits";

/** 입금 표 한 칸의 내용 (S3 표, 나중에 S9 캡처 공용). 바탕색은 cellTone 으로 (design/mockup/src/screens/S3Deposits/DepositCell.tsx) */
export function DepositCell({ cell }: { cell: Cell }) {
  switch (cell.kind) {
    case "paid":
      return <span>{paidWhen(cell)}</span>;
    case "paid-diff":
      return (
        <span className="flex flex-col items-center leading-none">
          <span>{paidWhen(cell)}</span>
          <span className="mt-0.5 text-sub font-semibold text-gold">{formatNumber(cell.amount)}</span>
        </span>
      );
    case "unpaid":
      return <span className="font-semibold">미납</span>;
    case "na":
      return <span className="text-fg-muted">–</span>;
    case "waiting":
      return <span className="text-fg-muted">대기</span>;
    case "future":
      return null;
  }
}

/** 표 안 바탕색 규칙: 미납 > 내 이름 강조. 나머지는 바탕 없음 */
export function cellTone(cell: Cell, isMe: boolean): string {
  if (cell.kind === "unpaid") return "bg-warn-tint text-warn";
  if (isMe) return "bg-gold-tint";
  return "bg-bg";
}
