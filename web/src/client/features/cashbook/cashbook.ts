// S4 입출금 내역 표시 규칙 (순수 함수). 금액·잔액은 묶음 값 그대로, 화면에서 더하는 건 분류 합계(표시용)뿐 (docs/spec.md W5).

import type { Bundle, CashbookRow, MonthlyStat, YearMonth } from "../../../shared/contract";

/** 전체 기간 */
export const ALL = "all";

/** 고를 수 있는 달 = PC 월별 통계의 달 (오래된 것부터) */
export function ledgerMonths(b: Bundle): YearMonth[] {
  return b.stats.monthly.map((m) => m.month);
}

/** 주소의 ?month= 를 고른 기간으로: 목록에 있는 달 또는 전체 기간, 아니면 마지막 달(달이 없으면 전체 기간) */
export function pickPeriod(months: YearMonth[], param: string | null): string {
  if (param === ALL || (param !== null && months.includes(param))) return param;
  return months.at(-1) ?? ALL;
}

/** 그 기간의 줄 (장부 순서 그대로) */
export function rowsInPeriod(b: Bundle, period: string): CashbookRow[] {
  return period === ALL ? b.cashbook : b.cashbook.filter((r) => r.date?.startsWith(period));
}

/** 분류 칩: 그 기간에 나온 순서. 주소로 받은 분류가 없으면 끝에 덧붙인다 (0건 안내를 보이게) */
export function categoriesOf(rows: CashbookRow[], selected: string | null): string[] {
  const cats = [...new Set(rows.map((r) => r.category).filter((c): c is string => !!c))];
  if (selected && !cats.includes(selected)) cats.push(selected);
  return cats;
}

/** 표시용 합계: 수입은 더하고 나머지는 뺀다 (시안과 같이) */
export function displaySum(rows: CashbookRow[]): number {
  return rows.reduce((s, r) => s + (r.kind === "수입" ? 1 : -1) * (r.amount ?? 0), 0);
}

/** 고른 달의 통계 (전체 기간이면 없음) */
export function periodStat(b: Bundle, period: string): MonthlyStat | undefined {
  return period === ALL ? undefined : b.stats.monthly.find((m) => m.month === period);
}

/** 통계에서 눌러 들어온 거래인지 (?seq=). 순번 없는 줄은 표시하지 않는다 */
export function isCurrentRow(r: CashbookRow, seq: string | null): boolean {
  return seq !== null && r.seq !== null && String(r.seq) === seq;
}

/** 0건 안내: 분류를 골랐으면 그 분류, 전체 기간이면 장부가 비었다는 안내, 아니면 그 달 */
export function emptyText(category: string | null, period: string): string {
  if (category) return `이 기간에는 ${category} 내역이 없어요`;
  return period === ALL ? "아직 입출금 내역이 없어요" : "이 달에는 입출금이 없어요";
}

/** 전체 기간: 달별로 묶고 최근 달이 위. 한 달 안은 장부 순서 */
export function groupByMonth(rows: CashbookRow[]): [string, CashbookRow[]][] {
  const out: [string, CashbookRow[]][] = [];
  for (const r of rows) {
    const m = r.date?.slice(0, 7) ?? "";
    const last = out.at(-1);
    if (last?.[0] === m) last[1].push(r);
    else out.push([m, [r]]);
  }
  return out.reverse();
}
