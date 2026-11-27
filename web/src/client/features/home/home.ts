// S2 홈 표시 규칙 (순수 함수). 계산하지 않고 묶음 값을 골라 보여 준다 (docs/spec.md 4.2 W1·W2).

import type { Bundle, MonthlyStat } from "../../../shared/contract";
import { monthOfKst } from "../../../shared/time";

/** 지금 잔액 = 마지막 입출금 줄 직후 잔액 (PC 계산값). 입출금이 없으면 마지막 반영 때 은행 잔액 */
export function currentBalance(b: Bundle): number {
  return b.cashbook.at(-1)?.balance ?? b.last_import?.bank_balance ?? 0;
}

/** 화면의 "이번 달"(generated_at 이 속한 달)의 통계. PC 는 그 달까지 만들므로 입출금이 0건일 때만 없다 */
export function thisMonthStat(b: Bundle): MonthlyStat | undefined {
  const month = monthOfKst(b.generated_at);
  return b.stats.monthly.find((s) => s.month === month);
}

/** 미납 안내 본문: "회원3 2개월, 회원12 4개월" */
export function unpaidLine(unpaid: Bundle["unpaid"]): string {
  return unpaid.map((u) => `${u.name} ${u.months.length}개월`).join(", ");
}

/** 최근 입출금 n건 (최근 것부터) */
export function recentRows(b: Bundle, n: number): Bundle["cashbook"] {
  return b.cashbook.slice(-n).reverse();
}
