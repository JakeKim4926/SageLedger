import type { Bundle, CashRow, Member, MonthlyStat, YM } from '../fixtures/types'

/**
 * S5 통계용 표시 도우미. 집계는 PC가 만든 stats 를 쓰고, 여기서는 기간으로 자르고 더하기만 해요 (spec 4.5).
 * T8 큰 지출만 cashbook 지출 행을 기간으로 걸러 금액순으로 골라요 (spec 4.5: 정렬·필터는 웹에서 해도 되는 일).
 */
export type Period = 'this' | 'last' | 'all' | 'custom'

export function periodMonths(b: Bundle, today: string, period: Period, from?: YM, to?: YM): MonthlyStat[] {
  const year = Number(today.slice(0, 4))
  return b.stats.monthly.filter((s) => {
    if (period === 'this') return s.month.startsWith(String(year))
    if (period === 'last') return s.month.startsWith(String(year - 1))
    if (period === 'custom') return (!from || s.month >= from) && (!to || s.month <= to)
    return true
  })
}

export interface PeriodSummary {
  income: number
  expense: number
  net: number
  months: number
  avgExpense: number
  /** 지난달까지의 낸 회원 ÷ 내야 할 회원 (이번 달은 아직 '대기'라 빼요). 셀 달이 없으면 null */
  payRate: number | null
}

export function summarize(rows: MonthlyStat[], today: string): PeriodSummary {
  const cur = today.slice(0, 7)
  const income = rows.reduce((s, r) => s + r.income, 0)
  const expense = rows.reduce((s, r) => s + r.expense, 0)
  const done = rows.filter((r) => r.month < cur)
  const due = done.reduce((s, r) => s + r.members_due, 0)
  const paid = done.reduce((s, r) => s + r.members_paid, 0)
  return {
    income,
    expense,
    net: income - expense,
    months: rows.length,
    avgExpense: rows.length ? Math.round(expense / rows.length) : 0,
    payRate: due ? paid / due : null,
  }
}

export const rate = (r: MonthlyStat) => (r.members_due ? r.members_paid / r.members_due : null)

export interface CategoryTotal {
  name: string
  amount: number
  share: number
  /** 접힌 묶음(상위 6개 밖)이면 그 안의 분류 이름 */
  folded?: string[]
}

/** 분류별 지출 합계. 많으면 상위 6개 + 그 밖 (spec 4.5 T4) */
export function categoryTotals(rows: MonthlyStat[], keep = 6): CategoryTotal[] {
  const sums = new Map<string, number>()
  for (const r of rows) for (const [k, v] of Object.entries(r.expense_by_category)) sums.set(k, (sums.get(k) ?? 0) + v)
  const all = [...sums].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const total = all.reduce((s, [, v]) => s + v, 0)
  const head = all.length > keep + 1 ? all.slice(0, keep) : all
  const tail = all.length > keep + 1 ? all.slice(keep) : []
  const out: CategoryTotal[] = head.map(([name, amount]) => ({ name, amount, share: total ? amount / total : 0 }))
  if (tail.length) {
    const amount = tail.reduce((s, [, v]) => s + v, 0)
    out.push({ name: '', amount, share: total ? amount / total : 0, folded: tail.map(([n]) => n) })
  }
  return out
}

/** T8: 기간 안 지출 행을 금액순으로 n건. PC 처럼 "수입"이 아닌 줄(구분이 빈 줄 포함)을 지출로 쳐요 */
export function topExpenses(cashbook: CashRow[], months: YM[], n = 5): CashRow[] {
  const set = new Set(months)
  return cashbook
    .filter((r) => r.kind !== '수입' && r.amount !== null && r.date && set.has(r.date.slice(0, 7)))
    .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0))
    .slice(0, n)
}

/** T7: 올해·작년 1~12월 지출 (없는 달은 null) */
export function yearCompare(b: Bundle, today: string) {
  const year = Number(today.slice(0, 4))
  const by = new Map(b.stats.monthly.map((s) => [s.month, s.expense]))
  return Array.from({ length: 12 }, (_, i) => {
    const mm = String(i + 1).padStart(2, '0')
    return { m: i + 1, thisYear: by.get(`${year}-${mm}`) ?? null, lastYear: by.get(`${year - 1}-${mm}`) ?? null }
  })
}

/** T9 툴팁: 그 달에 가입·탈퇴한 회원 (members[].joined / left 그대로) */
export function joinsAndLeaves(members: Member[], month: YM) {
  return {
    joined: members.filter((m) => m.joined === month).map((m) => m.name),
    left: members.filter((m) => m.left === month).map((m) => m.name),
  }
}
