import { base } from './base'
import { capture1130 } from './capture-1130'
import type { LedgerFixture } from './types'

/**
 * 배치 검수용 시나리오 (?fixture=stress): 긴 모임 이름 + 큰 금액.
 * 잔액 12,345,678원, 이번 달 수입 10,050,000원, 회원8 6월 일시납 1,200,000원(연간 합계 7자리).
 */
const group = { id: 'fit', name: '우리동네 주말 아침 배드민턴 동호회 F. I. T' }
const cashbook = {
  opening: 2415678,
  entries: [
    { seq: 141, date: '2026-11-05', kind: '수입' as const, category: '회비', detail: '11월 회비', amount: 180000 },
    { seq: 142, date: '2026-11-14', kind: '수입' as const, category: '기타', detail: '연말 단체 여행비 모금 (12명, 1인 822,500원)', amount: 9870000 },
    { seq: 143, date: '2026-11-22', kind: '지출' as const, category: '식비', detail: '11월 정기모임 저녁', amount: 120000 },
  ],
}

export const stress: LedgerFixture = { ...base, group, cashbook }
const stressDeposits = structuredClone(capture1130.deposits)
stressDeposits.m08['2026-06'] = { date: '2026-06-02', amount: 1200000 }

export const stressCapture: LedgerFixture = { ...capture1130, group, cashbook, deposits: stressDeposits }
