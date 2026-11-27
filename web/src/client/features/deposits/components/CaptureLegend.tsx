import type { YearMonth } from "../../../../shared/contract";
import { monthName } from "../../../../shared/time";

/** S9 캡처 표 범례 (design/mockup/src/screens/S9Capture.tsx 바닥 왼쪽) */
export function CaptureLegend({ target }: { target: YearMonth }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <li className="flex items-center gap-2">
        <span className="rounded-sm bg-warn-tint px-2 font-semibold text-warn">미납</span>
        안 낸 달
      </li>
      <li>– 가입 전·탈퇴 후</li>
      <li className="flex items-center gap-2">
        <span className="font-semibold text-gold">60,000</span>
        회비와 다른 금액
      </li>
      <li className="flex items-center gap-2">
        <span className="inline-block h-4 w-8 border-y border-y-gold-line" aria-hidden="true" />
        {monthName(target)} = 정산한 달
      </li>
    </ul>
  );
}
