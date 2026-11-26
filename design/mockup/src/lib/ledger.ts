import type { LedgerFixture, Member } from '../fixtures/types'
import { ymOf } from './format'

/**
 * 표시용 파생값만 계산해요 (spec: 웹은 계산하지 않고 표시용 합계만).
 * 실제 서비스에서는 PC가 만든 값을 그대로 그립니다.
 */
export type CellKind = 'paid' | 'paid-diff' | 'unpaid' | 'na' | 'waiting' | 'future'

export interface Cell {
  kind: CellKind
  date?: string
  amount: number
}

export const monthsOf = (year: number) => Array.from({ length: 12 }, (_, i) => ymOf(year, i + 1))
export const currentMonth = (f: LedgerFixture) => f.today.slice(0, 7)

export function cellOf(f: LedgerFixture, m: Member, month: string): Cell {
  if (month < m.joined || (m.left !== null && month >= m.left)) return { kind: 'na', amount: 0 }
  const d = f.deposits[m.id]?.[month]
  if (d) return { kind: d.amount > 0 && d.amount !== m.fee ? 'paid-diff' : 'paid', date: d.date, amount: d.amount }
  const cur = currentMonth(f)
  if (month > cur) return { kind: 'future', amount: 0 }
  if (month === cur && !f.currentMonthIsDue) return { kind: 'waiting', amount: 0 }
  return { kind: 'unpaid', amount: 0 }
}

/** 그해에 한 달이라도 활동한 회원 */
export function membersOfYear(f: LedgerFixture, year: number): Member[] {
  return f.members.filter((m) => m.joined <= ymOf(year, 12) && (m.left === null || m.left > ymOf(year, 1)))
}

export interface YearGrid {
  months: string[]
  members: Member[]
  cells: Cell[][] // [월][회원]
  monthTotals: number[]
  memberTotals: number[]
  grand: number
}

export function yearGrid(f: LedgerFixture, year: number): YearGrid {
  const months = monthsOf(year)
  const ms = membersOfYear(f, year)
  const cells = months.map((mo) => ms.map((m) => cellOf(f, m, mo)))
  const monthTotals = cells.map((row) => row.reduce((s, c) => s + c.amount, 0))
  const memberTotals = ms.map((_, ci) => cells.reduce((s, row) => s + row[ci].amount, 0))
  return { months, members: ms, cells, monthTotals, memberTotals, grand: monthTotals.reduce((a, b) => a + b, 0) }
}

export interface Unpaid {
  member: Member
  months: number
}

/** 미납 판정: 가입월 ≤ 달 < 탈퇴월, 기준일이 속한 달까지 (Q1 기본값: 이번 달은 제외) */
export function unpaidList(f: LedgerFixture): Unpaid[] {
  const cur = currentMonth(f)
  const out: Unpaid[] = []
  for (const m of f.members) {
    let n = 0
    for (const year of [2025, 2026]) {
      for (const mo of monthsOf(year)) {
        if (mo > cur) continue
        if (cellOf(f, m, mo).kind === 'unpaid') n++
      }
    }
    if (n > 0) out.push({ member: m, months: n })
  }
  return out
}

export function monthProgress(f: LedgerFixture) {
  const cur = currentMonth(f)
  const due = f.members.filter((m) => cellOf(f, m, cur).kind !== 'na')
  const paid = due.filter((m) => {
    const k = cellOf(f, m, cur).kind
    return k === 'paid' || k === 'paid-diff'
  })
  return { paid: paid.length, total: due.length }
}

export interface CashRow {
  seq: number
  date: string
  kind: '수입' | '지출'
  category: string
  detail: string
  amount: number
  balance: number
}

export function cashRows(f: LedgerFixture): CashRow[] {
  let bal = f.cashbook.opening
  return f.cashbook.entries.map((e) => {
    bal += e.kind === '수입' ? e.amount : -e.amount
    return { ...e, balance: bal }
  })
}

export function monthCash(f: LedgerFixture, month: string) {
  const rows = cashRows(f)
  const inMonth = rows.filter((r) => r.date.startsWith(month))
  return {
    income: inMonth.filter((r) => r.kind === '수입').reduce((s, r) => s + r.amount, 0),
    expense: inMonth.filter((r) => r.kind === '지출').reduce((s, r) => s + r.amount, 0),
    balance: rows.length ? rows[rows.length - 1].balance : f.cashbook.opening,
  }
}
