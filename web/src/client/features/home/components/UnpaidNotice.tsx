import { Notice } from "../../../components/ui/Notice";
import type { Bundle } from "../../../../shared/contract";
import { unpaidLine } from "../home";

/** W2 미납 현황: 누르면 입금 표 (design/mockup/src/screens/S2Home.tsx) */
export function UnpaidNotice({ unpaid, to }: { unpaid: Bundle["unpaid"]; to: string }) {
  const any = unpaid.length > 0;
  return (
    <Notice
      tone={any ? "warn" : "ok"}
      title={any ? `미납 ${unpaid.length}명이 있어요` : "미납 없음"}
      to={to}
      trailing={<span className="sr-only">입금 표에서 보기</span>}
    >
      {any ? unpaidLine(unpaid) : "지난달까지 모두 냈어요"}
    </Notice>
  );
}
