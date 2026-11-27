// S4 입출금 내역 표시 규칙 (src/client/features/cashbook/cashbook.ts). 가짜 데이터만 쓴다.

import { describe, expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import {
  ALL,
  categoriesOf,
  categoryOf,
  displaySum,
  emptyText,
  groupByMonth,
  isCurrentRow,
  ledgerMonths,
  ledgerYears,
  periodStat,
  readPeriod,
  rowsInPeriod,
  switchView,
  UNDATED,
  undatedCount,
  yearSummary,
} from "../src/client/features/cashbook/cashbook";
import type { Bundle, CashbookRow, MonthlyStat } from "../src/shared/contract";
import { yearMonthLabel } from "../src/shared/time";

const row = (over: Partial<CashbookRow>): CashbookRow => ({
  seq: 1, date: "2026-10-05", kind: "수입", category: "회비", detail: "회원1", amount: 20000, balance: 0, ...over,
});
const stat = (month: string, over: Partial<MonthlyStat> = {}): MonthlyStat => ({ ...(example as Bundle).stats.monthly[0]!, month, ...over });

const bundle = (): Bundle => ({
  ...(example as Bundle),
  cashbook: [
    row({ seq: 0, date: "2025-12-24", kind: "지출", category: "식비", amount: 7000 }),
    row({ seq: 1, date: "2026-10-05", kind: "수입", category: "회비", amount: 20000 }),
    row({ seq: 2, date: "2026-10-20", kind: "지출", category: "식비", amount: 50000 }),
    row({ seq: 3, date: "2026-11-02T10:00:00", kind: "수입", category: "회비", amount: 30000 }),
    row({ seq: 4, date: "2026-11-15", kind: "지출", category: "기타", amount: 10000 }),
    row({ seq: 5, date: null, kind: "지출", category: "식비", amount: 3000 }),
  ],
  stats: {
    ...(example as Bundle).stats,
    monthly: [
      stat("2025-12", { income: 0, expense: 7000, balance_end: 100 }),
      stat("2026-10", { income: 20000, expense: 50000, balance_end: 200 }),
      stat("2026-11", { income: 30000, expense: 10000, balance_end: 300 }),
    ],
  },
});
const months = ledgerMonths(bundle());

describe("보기 범위", () => {
  it("달·해 목록은 월별 통계에서", () => {
    expect(months).toEqual(["2025-12", "2026-10", "2026-11"]);
    expect(ledgerYears(months)).toEqual(["2025", "2026"]);
  });
  it("주소 읽기: 통계에 있는 해면 한 해, all 이면 전체, 없는 달은 마지막 달", () => {
    expect(readPeriod(months, null, "2025")).toEqual({ view: "year", key: "2025" });
    expect(readPeriod(months, "2026-10", "1999")).toEqual({ view: "month", key: "2026-10" });
    expect(readPeriod(months, "2026-10", "2025")).toEqual({ view: "year", key: "2025" }); // 둘 다 있으면 한 해
    expect(readPeriod(months, ALL, null)).toEqual({ view: "all", key: ALL });
    expect(readPeriod(months, "1999-01", null)).toEqual({ view: "month", key: "2026-11" });
    expect(readPeriod([], null, null)).toEqual({ view: "all", key: ALL });
  });
  it("범위 바꾸기: 한 달은 마지막 달, 한 해는 보던 달의 해, 전체는 all", () => {
    const m = { view: "month", key: "2025-12" } as const;
    expect(switchView(m, "year", months)).toEqual({ month: null, year: "2025" });
    expect(switchView({ view: "all", key: ALL }, "year", months)).toEqual({ month: null, year: "2026" });
    expect(switchView({ view: "year", key: "2025" }, "month", months)).toEqual({ month: "2026-11", year: null });
    expect(switchView(m, "all", months)).toEqual({ month: ALL, year: null });
    expect(switchView({ view: "year", key: "2025" }, "year", months)).toBeNull(); // 이미 고른 범위는 그대로
    expect(switchView(m, "month", months)).toBeNull();
  });
  it("그 범위의 줄과 통계", () => {
    const b = bundle();
    expect(rowsInPeriod(b, { view: "month", key: "2026-11" }).map((r) => r.seq)).toEqual([3, 4]);
    expect(rowsInPeriod(b, { view: "year", key: "2026" }).map((r) => r.seq)).toEqual([1, 2, 3, 4]);
    expect(rowsInPeriod(b, { view: "all", key: ALL }).length).toBe(6);
    expect(periodStat(b, { view: "month", key: "2026-10" })?.month).toBe("2026-10");
    expect(periodStat(b, { view: "year", key: "2026" })).toBeUndefined();
  });
  it("한 해 요약: 들어온 돈·나간 돈 합, 마지막 달 말 잔액", () => {
    expect(yearSummary(bundle(), { view: "year", key: "2026" })).toEqual({ income: 50000, expense: 60000, lastMonth: "2026-11", balanceEnd: 300 });
    expect(yearSummary(bundle(), { view: "month", key: "2026-11" })).toBeUndefined();
  });
});

describe("분류", () => {
  const rows = rowsInPeriod(bundle(), { view: "all", key: ALL });
  it("나온 순서, 주소로 받은 없는 분류는 끝에", () => {
    expect(categoriesOf(rows, null)).toEqual(["식비", "회비", "기타"]);
    expect(categoriesOf(rows, "회식")).toEqual(["식비", "회비", "기타", "회식"]);
    // 분류가 빈 줄은 PC 처럼 "기타"로 묶는다
    expect(categoryOf(null)).toBe("기타");
    expect(categoryOf("")).toBe("기타");
    expect(categoriesOf([row({ category: null }), row({ category: "식비" }), row({ category: "기타" })], null)).toEqual(["기타", "식비"]);
  });
  it("표시용 합계: 수입 +, 그 밖(구분 없음 포함) −", () => {
    expect(displaySum(rows)).toBe(-7000 + 20000 - 50000 + 30000 - 10000 - 3000);
    expect(displaySum(rows.filter((r) => r.category === "회비"))).toBe(50000);
    expect(displaySum([row({ kind: null, amount: 300 })])).toBe(-300);
  });
});

describe("줄 표시·빈 안내", () => {
  it("?seq= 는 순번이 같은 줄만, 순번 없는 줄은 아님", () => {
    expect(isCurrentRow(row({ seq: 12 }), "12")).toBe(true);
    expect(isCurrentRow(row({ seq: "A3" }), "A3")).toBe(true);
    expect(isCurrentRow(row({ seq: null }), "null")).toBe(false);
    expect(isCurrentRow(row({ seq: 12 }), null)).toBe(false);
  });
  it("0건 안내", () => {
    expect(emptyText("식비", { view: "month", key: "2026-11" })).toBe("이 기간에는 식비 내역이 없어요");
    expect(emptyText(null, { view: "all", key: ALL })).toBe("아직 입출금 내역이 없어요");
    expect(emptyText(null, { view: "year", key: "2025" })).toBe("2025년에는 입출금이 없어요");
    expect(emptyText(null, { view: "month", key: "2026-11" })).toBe("이 달에는 입출금이 없어요");
  });
  it("날짜 없는 줄: 한 달·한 해에서 빠지는 수 (분류별)", () => {
    const b = bundle();
    expect(undatedCount(b, { view: "month", key: "2026-11" }, null)).toBe(1);
    expect(undatedCount(b, { view: "year", key: "2026" }, "회비")).toBe(0);
    expect(undatedCount(b, { view: "all", key: ALL }, null)).toBe(0);
  });
});

describe("달별 묶기", () => {
  it("최근 달이 위, 한 달 안은 장부 순서, 날짜 없는 줄은 맨 아래", () => {
    const g = groupByMonth(rowsInPeriod(bundle(), { view: "all", key: ALL }));
    expect(g.map(([m]) => m)).toEqual(["2026-11", "2026-10", "2025-12", UNDATED]);
    expect(g[0]![1].map((r) => r.seq)).toEqual([3, 4]);
    expect(g.at(-1)![1].map((r) => r.seq)).toEqual([5]);
  });
  it("날짜 없는 줄이 같은 달 사이에 끼어 있어도 그 달은 한 묶음, 날짜 없는 줄은 맨 아래", () => {
    const rows = [row({ seq: 1, date: "2025-02-05" }), row({ seq: 2, date: null }), row({ seq: 3, date: "2025-02-28" }), row({ seq: 4, date: "2025-03-01" })];
    expect(groupByMonth(rows).map(([m, rs]) => [m, rs.map((r) => r.seq)])).toEqual([["2025-03", [4]], ["2025-02", [1, 3]], [UNDATED, [2]]]);
  });
  it("달 이름", () => {
    expect(yearMonthLabel("2026-03")).toBe("2026년 3월");
  });
});
