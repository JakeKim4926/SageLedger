import type { CashEntry, Deposit, LedgerFixture, Member } from './types'

/**
 * 기본 가짜 데이터 (의뢰서 9장). 실제 이름·데이터 없음.
 * 모임 "F. I. T", 회원1~회원12, 기준일 2026-11-26.
 */

/** 사진 아바타 자리 표시 — 실제 사람이 아닌 회색 실루엣 그림 */
function photo(bg: string, fg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${bg}"/><circle cx="40" cy="31" r="14" fill="${fg}"/><path d="M12 80c3-17 15-26 28-26s25 9 28 26z" fill="${fg}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const NAMES = ['회원1', '회원2', '회원3', '회원4', '회원5', '회원6', '회원일곱번째긴이름', '회원8', '회원9', '회원10', '회원11', '회원12']
const PHOTOS: Record<number, string> = {
  1: photo('#C9C7C1', '#F4F3F0'),
  3: photo('#B9BBBF', '#EEEFF1'),
  5: photo('#D3CFC6', '#FAF9F6'),
  8: photo('#A9ABB0', '#E7E8EA'),
}

export const members: Member[] = NAMES.map((name, i) => ({
  id: `m${String(i + 1).padStart(2, '0')}`,
  name,
  joined: i === 10 ? '2026-04' : '2024-01', // 회원11: 4월 가입
  left: null,
  fee: i === 4 || i === 9 ? 10000 : 20000, // 회원5, 회원10: 1만 원
  avatar: PHOTOS[i] ?? null,
}))

const day = (memberIndex: number, month: number) => ((memberIndex * 7 + month * 3) % 20) + 3

export function buildDeposits(lastPaidMonth: string): Record<string, Record<string, Deposit>> {
  const out: Record<string, Record<string, Deposit>> = {}
  members.forEach((m, mi) => {
    const rec: Record<string, Deposit> = {}
    for (const year of [2025, 2026]) {
      for (let month = 1; month <= 12; month++) {
        const ym = `${year}-${String(month).padStart(2, '0')}`
        if (ym < m.joined || ym > lastPaidMonth) continue
        if (m.id === 'm03' && (ym === '2026-09' || ym === '2026-10' || ym === '2026-11')) continue // 회원3: 9·10월 미납, 11월은 아직 안 냄
        if (m.id === 'm12' && ym >= '2026-07' && ym <= '2026-11') continue // 회원12: 7~10월 미납, 11월은 아직 안 냄
        rec[ym] = { date: `${ym}-${String(day(mi, month)).padStart(2, '0')}`, amount: m.fee }
      }
    }
    out[m.id] = rec
  })
  // 회원8: 6월에 6만 원을 한 번에 냄 → 6·7·8월을 채움
  out.m08['2026-06'] = { date: '2026-06-02', amount: 60000 }
  out.m08['2026-07'] = { date: '2026-06-02', amount: 0 }
  out.m08['2026-08'] = { date: '2026-06-02', amount: 0 }
  return out
}

const entries: CashEntry[] = [
  { seq: 141, date: '2026-11-05', kind: '수입', category: '회비', detail: '11월 회비', amount: 180000 },
  { seq: 142, date: '2026-11-14', kind: '수입', category: '기타', detail: '펜션 예약금 환불', amount: 130000 },
  { seq: 143, date: '2026-11-22', kind: '지출', category: '식비', detail: '11월 정기모임 저녁', amount: 120000 },
]

export const base: LedgerFixture = {
  group: { id: 'fit', name: 'F. I. T' },
  today: '2026-11-26',
  reflectedAt: '2026-11-26',
  currentMonthIsDue: false,
  members,
  deposits: buildDeposits('2026-11'),
  cashbook: { opening: 2279500, entries },
  rules: {
    preview: '회비는 매달 말일까지 모임통장으로 보내 주세요. 몰아서 내면 마지막으로 낸 달의 다음 달부터 차례로 채워요.',
    updatedAt: '2026-03-02',
  },
}
