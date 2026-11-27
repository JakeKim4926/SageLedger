// S3 개인 입금 내역 표시 규칙 (순수 함수). design/mockup/src/lib/ledger.ts 를 옮긴 것.
// 미납·잔액은 계산하지 않는다: 미납 = PC 가 판정한 unpaid[].months. 더하는 것은 표의 표시용 합계뿐 (spec 4.2 W3).
// "이번 달" = 묶음 generated_at 이 속한 달 (spec 4.2 화면의 기준일). 브라우저 시각은 쓰지 않는다.

import type { Bundle, BundleMember, YearMonth } from "../../../shared/contract";
import { formatManwon, formatNumber } from "../../../shared/money";
import { monthName, shortDate, yearMonthLabel } from "../../../shared/time";
import type { SheetCell, SheetData } from "../../lib/excel";

export type CellKind = "paid" | "paid-diff" | "unpaid" | "na" | "waiting" | "future";

export interface Cell {
  kind: CellKind;
  date: string | null;
  amount: number;
}

export interface CellRule {
  /** 화면의 이번 달 (generated_at 의 달) */
  thisMonth: YearMonth;
  /** 미납 칸으로 그릴 PC 판정. 기본은 맨 위 unpaid (기준일 전 달까지), S9 캡처는 summary.unpaid (정산 달까지, spec 2.3) */
  unpaid?: { member_id: string; months: YearMonth[] }[];
}

const ym = (year: number, month: number): YearMonth => `${year}-${String(month).padStart(2, "0")}`;

export const monthsOf = (year: number): YearMonth[] => Array.from({ length: 12 }, (_, i) => ym(year, i + 1));

/** 그 달 회비 = from 이 그 달 이하인 마지막 항목 (규격 members[].dues 설명 그대로) */
export function feeAt(m: BundleMember, month: YearMonth): number | null {
  let fee: number | null = null;
  for (const d of m.dues) if (d.from <= month) fee = d.amount;
  return fee;
}

/** 회비가 바뀐 적이 있으면 "2만원 → 2026년 7월부터 1만원" */
export function feeHistory(m: BundleMember): string {
  return m.dues
    .map((d, i) => (i === 0 ? formatManwon(d.amount) : `${d.from.slice(0, 4)}년 ${Number(d.from.slice(5))}월부터 ${formatManwon(d.amount)}`))
    .join(" → ");
}

/** 머리에 보이는 월회비의 기준 달: 이번 달, 지난 연도면 그해 12월 */
export function feeMonthOf(year: number, thisMonth: YearMonth): YearMonth {
  const dec = ym(year, 12);
  return thisMonth < dec ? thisMonth : dec;
}

/** 장부 기간(dues.months)이 걸친 연도들 */
export function yearsOf(b: Bundle): number[] {
  const first = Number(b.dues.months.first.slice(0, 4));
  const last = Number(b.dues.months.last.slice(0, 4));
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** 주소의 연도가 장부 기간 밖이거나 없으면 이번 달의 연도, 그것도 밖이면 마지막 연도 */
export function pickYear(b: Bundle, param: string | null, thisMonth: YearMonth): number {
  const years = yearsOf(b);
  for (const y of [Number(param), Number(thisMonth.slice(0, 4))]) if (years.includes(y)) return y;
  return years[years.length - 1] ?? Number(thisMonth.slice(0, 4));
}

const isMember = (m: BundleMember, month: YearMonth) =>
  (m.joined === null || month >= m.joined) && (m.left === null || month < m.left);

/** 그해에 한 달이라도 회원이었던 사람 */
export function membersOfYear(b: Bundle, year: number): BundleMember[] {
  return b.members.filter((m) => monthsOf(year).some((mo) => isMember(m, mo)));
}

/** 칸 하나의 모양 */
export function cellOf(b: Bundle, m: BundleMember, month: YearMonth, rule: CellRule): Cell {
  if (!isMember(m, month)) return { kind: "na", date: null, amount: 0 };
  const d = b.dues.deposits[m.id]?.[month];
  if (d && (d.date !== null || d.amount !== null)) {
    const fee = feeAt(m, month);
    const diff = d.amount !== null && fee !== null && d.amount !== fee;
    return { kind: diff ? "paid-diff" : "paid", date: d.date, amount: d.amount ?? 0 };
  }
  const unpaid = (rule.unpaid ?? b.unpaid).find((u) => u.member_id === m.id)?.months.includes(month) ?? false;
  if (unpaid) return { kind: "unpaid", date: null, amount: 0 };
  if (month === rule.thisMonth) return { kind: "waiting", date: null, amount: 0 };
  return { kind: "future", date: null, amount: 0 };
}

export interface YearGrid {
  months: YearMonth[];
  members: BundleMember[];
  /** [월][회원] */
  cells: Cell[][];
  /** 표시용 합계 */
  monthTotals: number[];
  memberTotals: number[];
  grand: number;
}

export function yearGrid(b: Bundle, year: number, rule: CellRule): YearGrid {
  // 묶음의 장부 기간(dues.months) 안의 달만
  const months = monthsOf(year).filter((mo) => mo >= b.dues.months.first && mo <= b.dues.months.last);
  const members = membersOfYear(b, year);
  const cells = months.map((mo) => members.map((m) => cellOf(b, m, mo, rule)));
  const monthTotals = cells.map((row) => row.reduce((s, c) => s + c.amount, 0));
  const memberTotals = members.map((_, ci) => cells.reduce((s, row) => s + (row[ci]?.amount ?? 0), 0));
  return { months, members, cells, monthTotals, memberTotals, grand: monthTotals.reduce((a, c) => a + c, 0) };
}

/** 입금일이 비어 있는 기록(예전 장부에서 옮긴 것 등)은 "입금" */
export const paidWhen = (cell: Cell): string => (cell.date ? shortDate(cell.date) : "입금");

/** 회원별 보기 "미납 N개월": PC 가 판정한 unpaid[].months 중 그해 달만 (같은 줄의 낸 금액·빨간 칸과 같은 기준) */
export function unpaidInYear(b: Bundle, memberId: string, year: number): number {
  return b.unpaid.find((u) => u.member_id === memberId)?.months.filter((m) => m.startsWith(String(year))).length ?? 0;
}

/** 칸을 화면 읽기로 읽을 때 (날짜 없는 기록은 날짜 자리를 뺀다: "회원1 2월 입금") */
export function cellLabel(member: BundleMember, month: YearMonth, cell: Cell): string {
  const m = monthName(month);
  const when = cell.date ? ` ${shortDate(cell.date)}` : "";
  switch (cell.kind) {
    case "paid":
      return `${member.name} ${m}${when} 입금`;
    case "paid-diff":
      return `${member.name} ${m}${when} ${formatNumber(cell.amount)}원 입금`;
    case "unpaid":
      return `${member.name} ${m} 미납`;
    case "na":
      return `${member.name} ${m} 해당 없음`;
    case "waiting":
      return `${member.name} ${m} 대기`;
    case "future":
      return `${member.name} ${m}`;
  }
}

/**
 * W8 엑셀 "개인 입금 내역" 시트: 장부 기간의 모든 달 × 모든 회원. 칸 판정은 화면(S3)과 같다 (미납 = PC 의 unpaid[].months).
 * 낸 달은 금액(숫자, 합계를 낼 수 있게). 금액이 없는 입금 기록은 화면처럼 날짜나 "입금", 미납·해당 없음·대기는 글자. 월 합계·총계는 표시용으로 더한 것.
 */
export function depositSheet(b: Bundle, rule: CellRule): SheetData {
  const months = yearsOf(b).flatMap(monthsOf).filter((mo) => mo >= b.dues.months.first && mo <= b.dues.months.last);
  const members = b.members;
  const cells = months.map((mo) => members.map((m) => cellOf(b, m, mo, rule)));
  const sheetCell = (c: Cell, m: BundleMember, mo: YearMonth): SheetCell => {
    switch (c.kind) {
      case "paid":
      case "paid-diff":
        return b.dues.deposits[m.id]?.[mo]?.amount == null ? paidWhen(c) : c.amount;
      case "unpaid":
        return { text: "미납", tone: "warn" };
      case "na":
        return { text: "–", tone: "muted" };
      case "waiting":
        return { text: "대기", tone: "muted" };
      case "future":
        return null;
    }
  };
  const sum = (cs: Cell[]) => cs.reduce((s, c) => s + c.amount, 0);
  const memberTotals = members.map((_, i) => sum(cells.map((row) => row[i] as Cell)));
  return {
    name: "개인 입금 내역",
    columns: [{ header: "월", width: 12 }, ...members.map((m) => ({ header: m.name, width: Math.max(10, m.name.length * 2 + 2), align: "center" as const })), { header: "합계", width: 12 }],
    rows: months.map((mo, r) => {
      const row = cells[r] ?? [];
      // 아직 아무도 안 낸 앞으로의 달은 합계 칸도 비운다
      const future = mo > rule.thisMonth && row.every((c) => c.amount === 0);
      return [yearMonthLabel(mo), ...row.map((c, i) => sheetCell(c, members[i] as BundleMember, mo)), future ? null : sum(row)];
    }),
    total: ["총계", ...memberTotals, memberTotals.reduce((a, c) => a + c, 0)],
    freezeCols: 1,
  };
}
