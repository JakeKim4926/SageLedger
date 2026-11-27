// S5 통계 표시 규칙 (src/client/features/stats/stats.ts). 가짜 데이터만 쓴다.

import { describe, expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import {
  categoryTotals,
  joinsAndLeaves,
  monthTicks,
  payRate,
  periodMonths,
  pickedOrLast,
  readPeriod,
  summarize,
  topExpenses,
  yearCompare,
} from "../src/client/features/stats/stats";
import type { Bundle, BundleMember, CashbookRow, MonthlyStat } from "../src/shared/contract";
import { formatManTick, formatPercent } from "../src/shared/money";
import { monthTick } from "../src/shared/time";

const stat = (month: string, over: Partial<MonthlyStat> = {}): MonthlyStat => ({
  month, income: 0, expense: 0, dues_income: 0, interest: 0, expense_by_category: {}, balance_end: 0, members_due: 10, members_paid: 10, ...over,
});

const bundle = (): Bundle => ({
  ...(example as Bundle),
  stats: {
    ...(example as Bundle).stats,
    monthly: [
      stat("2025-11", { income: 100, expense: 40, expense_by_category: { 식비: 40 } }),
      stat("2025-12", { income: 100, expense: 60, expense_by_category: { 식비: 10, 교통비: 50 } }),
      stat("2026-01", { income: 200, expense: 30, members_due: 10, members_paid: 8 }),
      stat("2026-02", { income: 100, expense: 50, members_due: 10, members_paid: 6 }),
      stat("2026-03", { income: 0, expense: 0, members_due: 10, members_paid: 1 }),
    ],
  },
});
const months = bundle().stats.monthly.map((s) => s.month);

describe("기간", () => {
  it("주소 읽기: 없는 값은 올해, 직접 지정 달은 장부 안으로, 시작 ≤ 끝", () => {
    expect(readPeriod(months, null, null, null)).toEqual({ period: "this", from: "2025-11", to: "2026-03" });
    expect(readPeriod(months, "custom", "2026-02", "2025-12")).toEqual({ period: "custom", from: "2026-02", to: "2026-02" });
    expect(readPeriod(months, "custom", "1999-01", "2030-01")).toEqual({ period: "custom", from: "2025-11", to: "2026-03" });
    expect(readPeriod([], "all", null, null)).toEqual({ period: "all", from: "", to: "" });
  });
  it("올해·작년·전체·직접 지정", () => {
    const b = bundle();
    const m = (p: ReturnType<typeof readPeriod>) => periodMonths(b, 2026, p).map((s) => s.month);
    expect(m(readPeriod(months, "this", null, null))).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(m(readPeriod(months, "last", null, null))).toEqual(["2025-11", "2025-12"]);
    expect(m(readPeriod(months, "all", null, null)).length).toBe(5);
    expect(m(readPeriod(months, "custom", "2025-12", "2026-01"))).toEqual(["2025-12", "2026-01"]);
  });
});

describe("T1 요약", () => {
  it("합계·차이·월평균, 납부율은 이번 달을 뺀 지난달까지", () => {
    const rows = periodMonths(bundle(), 2026, readPeriod(months, "this", null, null));
    expect(summarize(rows, "2026-03")).toEqual({ income: 300, expense: 80, net: 220, months: 3, avgExpense: 27, payRate: 14 / 20 });
    expect(summarize([], "2026-03")).toEqual({ income: 0, expense: 0, net: 0, months: 0, avgExpense: 0, payRate: null });
  });
  it("그 달 납부율", () => {
    expect(payRate(stat("2026-01", { members_due: 4, members_paid: 3 }))).toBe(0.75);
    expect(payRate(stat("2026-01", { members_due: 0, members_paid: 0 }))).toBeNull();
  });
});

describe("T4 분류", () => {
  it("큰 순서, 비중", () => {
    const c = categoryTotals(bundle().stats.monthly);
    expect(c.map((x) => [x.name, x.amount])).toEqual([["식비", 50], ["교통비", 50]]); // 같으면 먼저 나온 순서
    const c2 = categoryTotals([stat("2026-01", { expense_by_category: { 식비: 10, 교통비: 30, 기타: 20 } })]);
    expect(c2.map((x) => x.name)).toEqual(["교통비", "기타", "식비"]);
    expect(c.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1);
  });
  it("8개 이상이면 상위 6개 + 그 밖, 7개는 접지 않는다", () => {
    const many = (n: number) => [stat("2026-01", { expense_by_category: Object.fromEntries(Array.from({ length: n }, (_, i) => [`분류${i + 1}`, 100 - i])) })];
    const eight = categoryTotals(many(8));
    expect(eight.length).toBe(7);
    expect(eight.at(-1)).toMatchObject({ name: "", folded: ["분류7", "분류8"] });
    expect(categoryTotals(many(7)).length).toBe(7);
  });
});

describe("T7·T8·T9", () => {
  it("큰 지출: 기간 안 지출만 금액순", () => {
    const row = (seq: number, date: string, kind: string, amount: number): CashbookRow => ({ seq, date, kind, category: "식비", detail: "x", amount, balance: 0 });
    const cb = [row(1, "2026-01-03", "지출", 10), row(2, "2026-01-09", "수입", 999), row(3, "2026-02-01", "지출", 30), row(4, "2025-12-01", "지출", 50)];
    expect(topExpenses(cb, ["2026-01", "2026-02"]).map((r) => r.seq)).toEqual([3, 1]);
    // PC 처럼 "수입"이 아닌 줄(구분이 빈 줄)도 지출
    expect(topExpenses([...cb, row(5, "2026-02-10", null as unknown as string, 40)], ["2026-02"]).map((r) => r.seq)).toEqual([5, 3]);
  });
  it("연도 비교: 올해·작년 1~12월, 없는 달은 null", () => {
    const y = yearCompare(bundle(), 2026);
    expect(y.length).toBe(12);
    expect(y[0]).toEqual({ m: 1, thisYear: 30, lastYear: null });
    expect(y[11]).toEqual({ m: 12, thisYear: null, lastYear: 60 });
  });
  it("가입·탈퇴", () => {
    const mem = (id: string, joined: string | null, left: string | null): BundleMember => ({ id, name: id, joined, left, dues: [], has_avatar: false });
    expect(joinsAndLeaves([mem("회원1", "2026-02", null), mem("회원2", "2025-01", "2026-02")], "2026-02")).toEqual({ joined: ["회원1"], left: ["회원2"] });
  });
});

describe("표시 형식", () => {
  it("축 눈금", () => {
    expect(monthTicks(bundle().stats.monthly)).toBeUndefined();
    const long = Array.from({ length: 14 }, (_, i) => stat(`20${25 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`));
    expect(monthTicks(long)).toEqual(["2025-01", "2025-04", "2025-07", "2025-10", "2026-01"]);
    expect(monthTick("2026-01")).toBe("26년 1월");
    expect(monthTick("2026-03")).toBe("3월");
    expect(formatManTick(1200000)).toBe("120만");
    expect(formatManTick(25000)).toBe("2.5만");
    expect(formatManTick(-500000)).toBe("−50만");
    expect(formatPercent(0.873)).toBe("87%");
  });
  it("고른 달이 기간 밖이면 마지막 달", () => {
    const rows = bundle().stats.monthly;
    expect(pickedOrLast(rows, "2025-12")).toBe("2025-12");
    expect(pickedOrLast(rows, "2030-01")).toBe("2026-03");
  });
});
