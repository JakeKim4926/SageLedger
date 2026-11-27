// S5 통계 표시 규칙 (순수 함수, design/mockup/src/lib/stats.ts).
// 집계는 PC 가 만든 stats 를 쓰고, 여기서는 기간으로 자르고 더한다 (표시용 합계·평균, docs/spec.md 4.5).
// T8 큰 지출만 cashbook 지출 줄을 기간으로 걸러 금액순으로 고른다.

import type { Bundle, BundleMember, CashbookRow, MonthlyStat, YearMonth } from "../../../shared/contract";

export type Period = "this" | "last" | "all" | "custom";
export const PERIODS: Period[] = ["this", "last", "all", "custom"];

export interface PeriodChoice {
  period: Period;
  from: YearMonth;
  to: YearMonth;
}

/** 주소의 ?period ?from ?to → 고른 기간. 직접 지정의 달은 장부에 있는 달로 맞추고, 시작이 끝보다 늦지 않게 */
export function readPeriod(months: YearMonth[], period: string | null, from: string | null, to: string | null): PeriodChoice {
  const p = PERIODS.find((x) => x === period) ?? "this";
  const first = months[0] ?? "";
  const last = months.at(-1) ?? "";
  const f = from && months.includes(from) ? from : first;
  const t = to && months.includes(to) ? to : last;
  return { period: p, from: f, to: t < f ? f : t };
}

/** 고른 기간의 월별 통계. "올해"·"작년"은 generated_at 의 해 기준 */
export function periodMonths(b: Bundle, thisYear: number, c: PeriodChoice): MonthlyStat[] {
  return b.stats.monthly.filter((s) => {
    if (c.period === "this") return s.month.startsWith(String(thisYear));
    if (c.period === "last") return s.month.startsWith(String(thisYear - 1));
    if (c.period === "custom") return (!c.from || s.month >= c.from) && (!c.to || s.month <= c.to);
    return true;
  });
}

export interface PeriodSummary {
  income: number;
  expense: number;
  net: number;
  months: number;
  avgExpense: number;
  /** 지난달까지의 낸 회원 ÷ 내야 할 회원 (이번 달은 아직 "대기"라 뺀다). 셀 달이 없으면 null */
  payRate: number | null;
}

/** T1 요약 (표시용 합계·평균) */
export function summarize(rows: MonthlyStat[], thisMonth: YearMonth): PeriodSummary {
  const income = rows.reduce((s, r) => s + r.income, 0);
  const expense = rows.reduce((s, r) => s + r.expense, 0);
  const done = rows.filter((r) => r.month < thisMonth);
  const due = done.reduce((s, r) => s + r.members_due, 0);
  const paid = done.reduce((s, r) => s + r.members_paid, 0);
  return {
    income,
    expense,
    net: income - expense,
    months: rows.length,
    avgExpense: rows.length ? Math.round(expense / rows.length) : 0,
    payRate: due ? paid / due : null,
  };
}

/** 그 달 납부율 (낼 회원이 없으면 null) */
export const payRate = (r: MonthlyStat): number | null => (r.members_due ? r.members_paid / r.members_due : null);

export interface CategoryTotal {
  name: string;
  amount: number;
  share: number;
  /** 접힌 묶음(상위 6개 밖)이면 그 안의 분류 이름 */
  folded?: string[];
}

/** T4 분류별 지출 합계. 많으면 상위 6개 + 그 밖 (하나만 남으면 접지 않는다) */
export function categoryTotals(rows: MonthlyStat[], keep = 6): CategoryTotal[] {
  const sums = new Map<string, number>();
  for (const r of rows) for (const [k, v] of Object.entries(r.expense_by_category)) sums.set(k, (sums.get(k) ?? 0) + (v ?? 0));
  const all = [...sums].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = all.reduce((s, [, v]) => s + v, 0);
  const fold = all.length > keep + 1;
  const head = fold ? all.slice(0, keep) : all;
  const out: CategoryTotal[] = head.map(([name, amount]) => ({ name, amount, share: total ? amount / total : 0 }));
  if (fold) {
    const tail = all.slice(keep);
    const amount = tail.reduce((s, [, v]) => s + v, 0);
    out.push({ name: "", amount, share: total ? amount / total : 0, folded: tail.map(([n]) => n) });
  }
  return out;
}

/** T8 기간 안 지출 줄을 금액순으로 n건. PC 처럼 "수입"이 아닌 줄(구분이 빈 줄 포함)을 지출로 친다 */
export function topExpenses(cashbook: CashbookRow[], months: YearMonth[], n = 5): CashbookRow[] {
  const set = new Set(months);
  return cashbook
    .filter((r) => r.kind !== "수입" && r.amount !== null && r.date && set.has(r.date.slice(0, 7)))
    .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0))
    .slice(0, n);
}

export interface YearCompareRow {
  m: number;
  thisYear: number | null;
  lastYear: number | null;
}

/** T7 올해·작년 1~12월 지출 (없는 달은 null). 기간 선택과 상관없다 */
export function yearCompare(b: Bundle, thisYear: number): YearCompareRow[] {
  const by = new Map(b.stats.monthly.map((s) => [s.month, s.expense]));
  return Array.from({ length: 12 }, (_, i) => {
    const mm = String(i + 1).padStart(2, "0");
    return { m: i + 1, thisYear: by.get(`${thisYear}-${mm}`) ?? null, lastYear: by.get(`${thisYear - 1}-${mm}`) ?? null };
  });
}

/** T9 툴팁: 그 달에 가입·탈퇴한 회원 (members[].joined / left 그대로) */
export function joinsAndLeaves(members: BundleMember[], month: YearMonth): { joined: string[]; left: string[] } {
  return {
    joined: members.filter((m) => m.joined === month).map((m) => m.name),
    left: members.filter((m) => m.left === month).map((m) => m.name),
  };
}

/** 가로축 눈금: 12개월이 넘으면 1·4·7·10월만, 아니면 자동(undefined) */
export function monthTicks(rows: { month: YearMonth }[]): YearMonth[] | undefined {
  return rows.length > 12 ? rows.map((r) => r.month).filter((m) => /-(01|04|07|10)$/.test(m)) : undefined;
}

/** 터치로 고른 달이 기간 안에 없으면 마지막 달 */
export function pickedOrLast(rows: MonthlyStat[], picked: YearMonth): YearMonth {
  return rows.some((r) => r.month === picked) ? picked : (rows.at(-1)?.month ?? picked);
}

/** 차트를 눌러 가는 그룹 화면 주소 (예: "/g/fit" + ledger + {month}) */
export function screenHref(base: string, tab: "ledger" | "deposits", query: Record<string, string>): string {
  const q = new URLSearchParams(query).toString();
  return `${base}/${tab}${q ? `?${q}` : ""}`;
}
