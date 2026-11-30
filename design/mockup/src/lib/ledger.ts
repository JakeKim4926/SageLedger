import type { Bundle, Member, MonthlyStat, YM } from '../fixtures/types'
import { monthName, yearMonth, ymOf } from './format'

/**
 * 표시용 도우미만 있어요. 미납·잔액·요약·통계는 계산하지 않고 묶음 값을 그대로 써요 (spec 1장, 2.3).
 * 여기서 더하는 것은 spec이 허용한 표시용 합계(표의 월 합계·총계)뿐이에요.
 */
export type CellKind = 'paid' | 'paid-diff' | 'unpaid' | 'na' | 'waiting' | 'future'
/** 납부 시점 (PC 판정, 묶음 규격 3). null = 입금일이 없는 예전 기록, 또는 timing 이 없는 규격 2 묶음 */
export type Timing = 'on_time' | 'early' | 'late' | null

export interface Cell {
  kind: CellKind
  date: string | null
  amount: number
  timing: Timing
}

export const monthsOf = (year: number) => Array.from({ length: 12 }, (_, i) => ymOf(year, i + 1))
export const currentMonth = (today: string): YM => today.slice(0, 7)

/** 그 달 회비 = from 이 그 달 이하인 마지막 항목 (규격 members[].dues 설명 그대로) */
export function feeAt(m: Member, month: YM): number | null {
  let fee: number | null = null
  for (const d of m.dues) if (d.from <= month) fee = d.amount
  return fee
}

export function yearsOf(b: Bundle): number[] {
  const first = Number(b.dues.months.first.slice(0, 4))
  const last = Number(b.dues.months.last.slice(0, 4))
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

const isMember = (m: Member, month: YM) => (m.joined === null || month >= m.joined) && (m.left === null || month < m.left)

/** 그해에 한 달이라도 회원이었던 사람 */
export function membersOfYear(b: Bundle, year: number): Member[] {
  return b.members.filter((m) => monthsOf(year).some((mo) => isMember(m, mo)))
}

/**
 * 칸 모양 정하기.
 * - 화면(S3): 미납 = 묶음의 unpaid[].months 에 있는 달 (PC 판정, 기준일 전 달까지)
 * - 월말 캡처(S9): unpaid = summary.unpaid — 정산 달까지 포함한 미납 달 목록 (규격 2, PC 판정)
 * 어느 쪽이든 웹은 빈 칸을 미납으로 판정하지 않고 목록에 있는 달만 미납으로 그려요.
 */
export interface CellRule {
  today: string
  /** 미납 달 목록. 없으면 묶음의 unpaid */
  unpaid?: { member_id: string; months: YM[] }[]
}

export function cellOf(b: Bundle, m: Member, month: YM, rule: CellRule): Cell {
  const empty = (kind: CellKind): Cell => ({ kind, date: null, amount: 0, timing: null })
  if (!isMember(m, month)) return empty('na')
  const d = b.dues.deposits[m.id]?.[month]
  if (d && (d.date !== null || d.amount !== null)) {
    const fee = feeAt(m, month)
    const diff = d.amount !== null && fee !== null && d.amount !== fee
    // 규격 2 묶음(웹 배포 뒤 PC 가 다시 올리기 전)에는 timing 이 없어요 → 시점 모름
    return { kind: diff ? 'paid-diff' : 'paid', date: d.date, amount: d.amount ?? 0, timing: d.timing ?? null }
  }
  const unpaid = (rule.unpaid ?? b.unpaid).find((u) => u.member_id === m.id)?.months.includes(month) ?? false
  if (unpaid) return empty('unpaid')
  const cur = currentMonth(rule.today)
  if (month === cur) return empty('waiting')
  return empty('future')
}

/**
 * 회원별 보기 기호의 회비 표시 (35번 시안). 모임의 회비 종류(모든 회원·모든 해의 dues 금액)로 정해요.
 * - 2가지 이하: 큰 금액 = 꽉 찬 원(full), 작은 금액 = 아래 반만 찬 원(half)
 * - 3가지 이상: 그 모임의 모든 해를 원 안 만원 단위 숫자(number)로
 */
export type FeeShape = 'full' | 'half' | 'number'

export function feeTiers(b: Bundle): number[] {
  return [...new Set(b.members.flatMap((m) => m.dues.map((d) => d.amount)))].sort((x, y) => y - x)
}

export function feeShape(tiers: number[], amount: number): FeeShape {
  if (tiers.length > 2) return 'number'
  return amount === tiers[0] ? 'full' : 'half'
}

/**
 * 미납 문구 (표 보기 말풍선·폰의 미납 한 줄, 35번 시안). PC 가 정한 unpaid[].months 를 지금까지 전체로 써요.
 * - 3개월 이하: 다 씀 ("9월, 10월")
 * - 넘으면 이어진 달 3개 이상은 "7월~10월"로 묶고, 묶은 뒤 3개 이상이면 앞의 2개 + "외 N개월"
 * - 보는 해가 아닌 달이 하나라도 있으면 모든 달에 연도를 붙여요 ("2026년 7월~10월")
 */
export function unpaidSummary(b: Bundle, memberId: string, viewYear: number): { count: number; months: string } {
  const months = [...(b.unpaid.find((u) => u.member_id === memberId)?.months ?? [])].sort()
  if (months.length === 0) return { count: 0, months: '' }
  const withYear = months.some((mo) => !mo.startsWith(String(viewYear)))
  const name = (mo: YM, year: boolean) => (year ? yearMonth(mo) : monthName(mo))
  const index = (mo: YM) => Number(mo.slice(0, 4)) * 12 + Number(mo.slice(5, 7))
  // 이어진 달끼리 묶기
  const runs: YM[][] = []
  for (const mo of months) {
    const last = runs.at(-1)
    if (last && index(mo) === index(last[last.length - 1]) + 1) last.push(mo)
    else runs.push([mo])
  }
  const items =
    months.length <= 3
      ? months.map((mo) => ({ text: name(mo, withYear), n: 1 }))
      : runs.flatMap((r) =>
          r.length >= 3
            ? [{ text: `${name(r[0], withYear)}~${name(r[r.length - 1], r[0].slice(0, 4) !== r[r.length - 1].slice(0, 4))}`, n: r.length }]
            : r.map((mo) => ({ text: name(mo, withYear), n: 1 })),
        )
  if (items.length <= 2 || months.length <= 3) return { count: months.length, months: items.map((i) => i.text).join(', ') }
  const shown = items.slice(0, 2)
  const rest = months.length - shown.reduce((s, i) => s + i.n, 0)
  return { count: months.length, months: `${shown.map((i) => i.text).join(', ')} 외 ${rest}개월` }
}

export interface YearGrid {
  months: YM[]
  members: Member[]
  cells: Cell[][] // [월][회원]
  /** 표시용 합계 */
  monthTotals: number[]
  memberTotals: number[]
  grand: number
}

export function yearGrid(b: Bundle, year: number, rule: CellRule): YearGrid {
  // 묶음의 장부 기간(dues.months) 안의 달만
  const months = monthsOf(year).filter((mo) => mo >= b.dues.months.first && mo <= b.dues.months.last)
  const ms = membersOfYear(b, year)
  const cells = months.map((mo) => ms.map((m) => cellOf(b, m, mo, rule)))
  const monthTotals = cells.map((row) => row.reduce((s, c) => s + c.amount, 0))
  const memberTotals = ms.map((_, ci) => cells.reduce((s, row) => s + row[ci].amount, 0))
  return { months, members: ms, cells, monthTotals, memberTotals, grand: monthTotals.reduce((a, c) => a + c, 0) }
}

export const monthStat = (b: Bundle, month: YM): MonthlyStat | undefined => b.stats.monthly.find((s) => s.month === month)

/** 현재 잔액 = 마지막 입출금 행 직후 잔액 (PC 계산값) */
export const currentBalance = (b: Bundle): number => b.cashbook.at(-1)?.balance ?? b.last_import?.bank_balance ?? 0

/** 회칙 마크다운의 첫 문단 한 줄 (제목·목록 제외) */
export function rulesPreview(md: string): string {
  const line = md
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#'))
  return (line ?? '').replace(/^([-*>]|\d+\.)\s*/, '')
}

/**
 * 금액 표시 종류: 수입 +골드, 그 밖은 −차콜.
 * PC 는 "수입"이 아닌 줄을 모두 빼요 (엑셀 =IF(구분="수입", +, −)). 구분이 빈 줄도 잔액이 줄어 있어서 지출처럼 보여요.
 */
export const amountKind = (kind: string | null): 'income' | 'expense' => (kind === '수입' ? 'income' : 'expense')

/** 분류 칩·합계용 분류. PC 처럼 분류가 빈 줄은 "기타"로 묶어요 (화면의 분류 칸은 "–" 그대로) */
export const categoryOf = (category: string | null): string => category || '기타'
