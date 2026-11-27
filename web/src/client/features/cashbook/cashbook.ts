// S4 입출금 내역 표시 규칙 (순수 함수). 금액·잔액은 묶음 값 그대로, 화면에서 더하는 건 표시용 합계(분류 합계, 한 해 요약)뿐 (docs/spec.md W5).

import type { Bundle, CashbookRow, MonthlyStat, YearMonth } from "../../../shared/contract";
import type { SheetData } from "../../lib/excel";

/** 전체 기간 (?month=all) */
export const ALL = "all";
/** 날짜가 없는 줄 묶음 (전체 기간 맨 아래) */
export const UNDATED = "undated";

/** 보기 범위: 한 달 / 한 해 / 전체 */
export type LedgerView = "month" | "year" | "all";
export const LEDGER_VIEWS: LedgerView[] = ["month", "year", "all"];

/** 고른 범위. key = 한 달이면 "YYYY-MM", 한 해면 "YYYY", 전체면 ALL */
export interface LedgerPeriod {
  view: LedgerView;
  key: string;
}

/** 고를 수 있는 달 = PC 월별 통계의 달 (오래된 것부터) */
export function ledgerMonths(b: Bundle): YearMonth[] {
  return b.stats.monthly.map((m) => m.month);
}

/** 고를 수 있는 해 = 월별 통계에 있는 해 */
export function ledgerYears(months: YearMonth[]): string[] {
  return [...new Set(months.map((m) => m.slice(0, 4)))];
}

/**
 * 주소 → 고른 범위. ?year= 가 통계에 있는 해면 한 해, ?month=all 이거나 달이 없으면 전체,
 * 그 밖은 한 달 (없는 달이면 마지막 달 = 반영한 달)
 */
export function readPeriod(months: YearMonth[], monthParam: string | null, yearParam: string | null): LedgerPeriod {
  if (yearParam && ledgerYears(months).includes(yearParam)) return { view: "year", key: yearParam };
  const latest = months.at(-1);
  if (monthParam === ALL || !latest) return { view: "all", key: ALL };
  return { view: "month", key: monthParam && months.includes(monthParam) ? monthParam : latest };
}

/**
 * 보기 범위를 바꿀 때의 주소 값: 한 달은 마지막 달, 한 해는 보던 달의 해(없으면 마지막 달의 해), 전체는 all.
 * 이미 고른 범위를 다시 누르면 null (보던 해·달을 그대로 둔다)
 */
export function switchView(p: LedgerPeriod, to: LedgerView, months: YearMonth[]): { month: string | null; year: string | null } | null {
  if (to === p.view) return null;
  const latest = months.at(-1) ?? "";
  if (to === "month") return { month: latest, year: null };
  if (to === "year") return { month: null, year: (p.view === "month" ? p.key : latest).slice(0, 4) };
  return { month: ALL, year: null };
}

/** 그 범위의 줄 (장부 순서 그대로). 한 달·한 해는 날짜가 있는 줄만 */
export function rowsInPeriod(b: Bundle, p: LedgerPeriod): CashbookRow[] {
  return p.view === "all" ? b.cashbook : b.cashbook.filter((r) => r.date?.startsWith(p.key));
}

/** 칩·합계용 분류. PC 처럼 분류가 빈 줄은 "기타"로 묶는다 (화면의 분류 칸은 "–" 그대로) */
export function categoryOf(category: string | null): string {
  return category || "기타";
}

/** 분류 칩: 그 범위에 나온 순서. 주소로 받은 분류가 없으면 끝에 덧붙인다 (0건 안내를 보이게) */
export function categoriesOf(rows: CashbookRow[], selected: string | null): string[] {
  const cats = [...new Set(rows.map((r) => categoryOf(r.category)))];
  if (selected && !cats.includes(selected)) cats.push(selected);
  return cats;
}

/** 표시용 합계: 수입은 더하고 나머지는 뺀다 (PC 잔액 계산과 같이, 구분이 빈 줄도 뺀다) */
export function displaySum(rows: CashbookRow[]): number {
  return rows.reduce((s, r) => s + (r.kind === "수입" ? 1 : -1) * (r.amount ?? 0), 0);
}

/** 한 달 보기의 통계 (PC 값 그대로) */
export function periodStat(b: Bundle, p: LedgerPeriod): MonthlyStat | undefined {
  return p.view === "month" ? b.stats.monthly.find((m) => m.month === p.key) : undefined;
}

export interface YearSummary {
  income: number;
  expense: number;
  /** 그해 마지막 달 (연말이 아직 안 온 해도 있어서) */
  lastMonth: YearMonth;
  /** 그 달 말 잔액 (PC 값) */
  balanceEnd: number;
}

/** 한 해 요약: 그해 월별 통계의 들어온 돈·나간 돈 합(표시용)과 마지막 달 말 잔액 */
export function yearSummary(b: Bundle, p: LedgerPeriod): YearSummary | undefined {
  if (p.view !== "year") return undefined;
  const rows = b.stats.monthly.filter((m) => m.month.startsWith(p.key));
  const last = rows.at(-1);
  if (!last) return undefined;
  return {
    income: rows.reduce((s, m) => s + m.income, 0),
    expense: rows.reduce((s, m) => s + m.expense, 0),
    lastMonth: last.month,
    balanceEnd: last.balance_end,
  };
}

/** 한 달·한 해에서 빠지는 날짜 없는 줄 수 (분류를 골랐으면 그 분류만). 전체 기간이면 0 */
export function undatedCount(b: Bundle, p: LedgerPeriod, category: string | null): number {
  if (p.view === "all") return 0;
  return b.cashbook.filter((r) => !r.date && (!category || categoryOf(r.category) === category)).length;
}

/** 통계에서 눌러 들어온 거래인지 (?seq=). 순번 없는 줄은 표시하지 않는다 */
export function isCurrentRow(r: CashbookRow, seq: string | null): boolean {
  return seq !== null && r.seq !== null && String(r.seq) === seq;
}

/** 0건 안내: 분류를 골랐으면 그 분류, 전체면 장부가 비었다는 안내, 한 해면 그해, 한 달이면 그 달 */
export function emptyText(category: string | null, p: LedgerPeriod): string {
  if (category) return `이 기간에는 ${category} 내역이 없어요`;
  if (p.view === "all") return "아직 입출금 내역이 없어요";
  return p.view === "year" ? `${p.key}년에는 입출금이 없어요` : "이 달에는 입출금이 없어요";
}

/** 한 해·전체: 달별로 묶고 최근 달이 위, 한 달 안은 장부 순서. 날짜 없는 줄은 맨 아래 따로 (UNDATED) */
export function groupByMonth(rows: CashbookRow[]): [string, CashbookRow[]][] {
  const out: [string, CashbookRow[]][] = [];
  for (const r of rows) {
    if (!r.date) continue;
    const m = r.date.slice(0, 7);
    const last = out.at(-1);
    if (last?.[0] === m) last[1].push(r);
    else out.push([m, [r]]);
  }
  out.reverse();
  const undated = rows.filter((r) => !r.date);
  if (undated.length) out.push([UNDATED, undated]);
  return out;
}

/**
 * W8 엑셀 "입출금 내역" 시트: 모든 줄을 장부 순서대로. 금액은 수입 +, 그 밖은 − (PC 잔액 계산과 같이, 구분이 빈 줄도 뺀다).
 * 잔액은 PC 가 계산한 줄별 잔액 그대로. 빈 칸은 화면처럼 "–".
 */
export function cashbookSheet(b: Bundle): SheetData {
  const dash = { text: "–", tone: "muted" } as const;
  return {
    name: "입출금 내역",
    columns: [
      { header: "순번", width: 7, align: "center", number: "int" },
      { header: "날짜", width: 12, align: "center" },
      { header: "구분", width: 8, align: "center" },
      { header: "분류", width: 14 },
      { header: "세부 내역", width: 36 },
      { header: "금액", width: 14 },
      { header: "잔액", width: 14 },
    ],
    rows: b.cashbook.map((r) => [
      r.seq ?? dash,
      r.date ? r.date.slice(0, 10) : dash,
      r.kind ?? dash,
      r.category ?? dash,
      r.detail ?? "",
      r.amount === null ? dash : (r.kind === "수입" ? 1 : -1) * r.amount,
      r.balance,
    ]),
  };
}
