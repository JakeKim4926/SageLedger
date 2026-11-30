// S3 개인 입금 내역 표시 규칙 (순수 함수). design/mockup/src/lib/ledger.ts 를 옮긴 것.
// 미납·잔액은 계산하지 않는다: 미납 = PC 가 판정한 unpaid[].months. 더하는 것은 표의 표시용 합계뿐 (spec 4.2 W3).
// "이번 달" = 묶음 generated_at 이 속한 달 (spec 4.2 화면의 기준일). 브라우저 시각은 쓰지 않는다.

import type { Bundle, BundleMember, YearMonth } from "../../../shared/contract";
import { formatManwon, formatNumber } from "../../../shared/money";
import { monthName, shortDate, yearMonthLabel } from "../../../shared/time";
import type { SheetCell, SheetData } from "../../lib/excel";

export type CellKind = "paid" | "paid-diff" | "unpaid" | "na" | "waiting" | "future";
/** 납부 시점 (PC 판정, 묶음 규격 3). null = 입금일이 없는 예전 기록, 또는 timing 이 없는 규격 2 묶음 (시점 모름) */
export type Timing = "on_time" | "early" | "late" | null;

export interface Cell {
  kind: CellKind;
  date: string | null;
  amount: number;
  timing: Timing;
}

/** 묶음의 timing 을 정해진 값으로만 읽는다. 없거나(규격 2 묶음) 모르는 값이면 시점 모름 */
export function timingOf(raw: unknown): Timing {
  return raw === "on_time" || raw === "early" || raw === "late" ? raw : null;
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
  const empty = (kind: CellKind): Cell => ({ kind, date: null, amount: 0, timing: null });
  if (!isMember(m, month)) return empty("na");
  const d = b.dues.deposits[m.id]?.[month];
  if (d && (d.date !== null || d.amount !== null)) {
    const fee = feeAt(m, month);
    const diff = d.amount !== null && fee !== null && d.amount !== fee;
    return { kind: diff ? "paid-diff" : "paid", date: d.date, amount: d.amount ?? 0, timing: timingOf(d.timing) };
  }
  const unpaid = (rule.unpaid ?? b.unpaid).find((u) => u.member_id === m.id)?.months.includes(month) ?? false;
  if (unpaid) return empty("unpaid");
  if (month === rule.thisMonth) return empty("waiting");
  return empty("future");
}

/**
 * 회원별 보기 기호의 회비 표시 (design/mockup/src/lib/ledger.ts feeShape). 모임의 회비 종류(모든 회원·모든 해의 dues 금액, 큰 것부터)로 정한다.
 * - 2가지 이하: 큰 금액 = 꽉 찬 원(full), 작은 금액 = 아래 반만 찬 원(half)
 * - 3가지 이상: 그 모임의 모든 해를 원 안 만원 단위 숫자(number)로
 */
export type FeeShape = "full" | "half" | "number";

export function feeTiers(b: Bundle): number[] {
  return [...new Set(b.members.flatMap((m) => m.dues.map((d) => d.amount)))].sort((x, y) => y - x);
}

export function feeShape(tiers: number[], amount: number): FeeShape {
  if (tiers.length > 2) return "number";
  return amount === tiers[0] ? "full" : "half";
}

const TIMING_LABEL = { on_time: "정상", early: "선납", late: "지연" } as const;

/** 회원별 보기 칸을 읽는 문구: "9월, 월 2만원, 정상" (캔버스 35번) */
export function markLabel(month: YearMonth, cell: Cell, fee: number | null): string {
  const m = monthName(month);
  switch (cell.kind) {
    case "paid":
      return `${m}, 월 ${fee !== null ? formatManwon(fee) : "–"}, ${cell.timing ? TIMING_LABEL[cell.timing] : "납부 시점 모름"}`;
    case "paid-diff":
      return `${m}, 회비와 다른 금액 ${formatManwon(cell.amount)}`;
    case "unpaid":
      return `${m}, 미납`;
    case "na":
      return `${m}, 가입 전·탈퇴 후`;
    case "waiting":
      return `${m}, 이번 달 대기`;
    case "future":
      return `${m}, 아직 안 온 달`;
  }
}

/**
 * 미납 문구 (표 보기 말풍선·폰의 미납 한 줄, 캔버스 35번). PC 가 정한 unpaid[].months 를 지금까지 전체로 쓴다 (보는 해로 자르지 않음).
 * - 3개월 이하: 다 쓴다 ("9월, 10월")
 * - 넘으면 이어진 달 3개 이상은 "7월~10월"로 묶고, 묶은 뒤 3개 이상이면 앞의 2개 + "외 N개월"
 * - 보는 해가 아닌 달이 하나라도 있으면 모든 달에 연도를 붙인다 ("2026년 7월~10월")
 */
export function unpaidSummary(b: Bundle, memberId: string, viewYear: number): { count: number; months: string } {
  const months = [...(b.unpaid.find((u) => u.member_id === memberId)?.months ?? [])].sort();
  if (months.length === 0) return { count: 0, months: "" };
  const withYear = months.some((mo) => !mo.startsWith(String(viewYear)));
  const name = (mo: YearMonth, year: boolean) => (year ? yearMonthLabel(mo) : monthName(mo));
  const index = (mo: YearMonth) => Number(mo.slice(0, 4)) * 12 + Number(mo.slice(5, 7));
  // 이어진 달끼리 묶기
  const runs: YearMonth[][] = [];
  for (const mo of months) {
    const last = runs.at(-1);
    const prev = last?.at(-1);
    if (last && prev && index(mo) === index(prev) + 1) last.push(mo);
    else runs.push([mo]);
  }
  const items =
    months.length <= 3
      ? months.map((mo) => ({ text: name(mo, withYear), n: 1 }))
      : runs.flatMap((r) => {
          const first = r[0] as YearMonth;
          const last = r.at(-1) as YearMonth;
          return r.length >= 3
            ? [{ text: `${name(first, withYear)}~${name(last, first.slice(0, 4) !== last.slice(0, 4))}`, n: r.length }]
            : r.map((mo) => ({ text: name(mo, withYear), n: 1 }));
        });
  if (items.length <= 2 || months.length <= 3) return { count: months.length, months: items.map((i) => i.text).join(", ") };
  const shown = items.slice(0, 2);
  const rest = months.length - shown.reduce((s, i) => s + i.n, 0);
  return { count: months.length, months: `${shown.map((i) => i.text).join(", ")} 외 ${rest}개월` };
}

/** 조사 "으로/로": 받침이 없거나 ㄹ 받침이면 "로" ("회원2로", "회원3으로"). 숫자는 읽는 소리로, 모르는 글자는 "(으)로" */
export function withRo(word: string): string {
  const ch = word.trim().at(-1) ?? "";
  const code = ch.charCodeAt(0) - 0xac00;
  if (code >= 0 && code < 11172) return word + (code % 28 === 0 || code % 28 === 8 ? "로" : "으로");
  // 0 영, 1 일, 2 이, 3 삼, 4 사, 5 오, 6 육, 7 칠, 8 팔, 9 구
  if (/\d/.test(ch)) return word + ("1245789".includes(ch) ? "로" : "으로");
  return `${word}(으)로`;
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
