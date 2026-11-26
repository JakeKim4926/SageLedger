import { base } from './base'
import type { LedgerFixture } from './types'

/**
 * S9 캡처용 독립 시나리오: 11월 정산, 기준일 11/30, 11월 거래내역 반영 완료.
 * 회원3·회원12가 11/28·11/29에 2만 원씩 냈어요. 실제 규칙(spec 2.2, planner.py)은
 * "마지막으로 기입된 달의 다음 달부터 채우고, 그보다 앞의 빈 달은 건너뜀"이에요.
 * 회원3은 마지막 기입이 8월 → 9월, 회원12는 6월 → 7월이 채워져요
 * (이 시나리오는 그 앞에 빈 달이 없어서 "밀린 달부터"와 결과가 같아요).
 * → 미납은 회원3 2개월(10·11월), 회원12 4개월(8~11월).
 */
const deposits = structuredClone(base.deposits)
deposits.m03['2026-09'] = { date: '2026-11-28', amount: 20000 }
deposits.m12['2026-07'] = { date: '2026-11-29', amount: 20000 }

export const capture1130: LedgerFixture = {
  ...base,
  today: '2026-11-30',
  reflectedAt: '2026-11-30',
  currentMonthIsDue: true,
  deposits,
  cashbook: {
    opening: base.cashbook.opening,
    entries: [
      ...base.cashbook.entries,
      { seq: 144, date: '2026-11-29', kind: '수입', category: '회비', detail: '밀린 회비 (2명)', amount: 40000 },
    ],
  },
}
