// S4 입출금 내역 표시 규칙 (src/client/features/cashbook/cashbook.ts). 가짜 데이터만 쓴다.

import { describe, expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import {
  ALL,
  categoriesOf,
  displaySum,
  emptyText,
  groupByMonth,
  isCurrentRow,
  ledgerMonths,
  periodStat,
  pickPeriod,
  rowsInPeriod,
} from "../src/client/features/cashbook/cashbook";
import type { Bundle, CashbookRow, MonthlyStat } from "../src/shared/contract";
import { yearMonthLabel } from "../src/shared/time";

const row = (over: Partial<CashbookRow>): CashbookRow => ({
  seq: 1, date: "2026-10-05", kind: "수입", category: "회비", detail: "회원1", amount: 20000, balance: 0, ...over,
});
const stat = (month: string): MonthlyStat => ({ ...(example as Bundle).stats.monthly[0]!, month });

const bundle = (): Bundle => ({
  ...(example as Bundle),
  cashbook: [
    row({ seq: 1, date: "2026-10-05", kind: "수입", category: "회비", amount: 20000 }),
    row({ seq: 2, date: "2026-10-20", kind: "지출", category: "식비", amount: 50000 }),
    row({ seq: 3, date: "2026-11-02T10:00:00", kind: "수입", category: "회비", amount: 30000 }),
    row({ seq: 4, date: "2026-11-15", kind: "지출", category: "기타", amount: 10000 }),
  ],
  stats: { ...(example as Bundle).stats, monthly: [stat("2026-10"), stat("2026-11")] },
});

describe("기간 고르기", () => {
  const months = ledgerMonths(bundle());
  it("달 목록은 월별 통계의 달", () => {
    expect(months).toEqual(["2026-10", "2026-11"]);
  });
  it("없는 달·빈 값은 마지막 달, 전체 기간은 그대로", () => {
    expect(pickPeriod(months, "2026-10")).toBe("2026-10");
    expect(pickPeriod(months, "1999-01")).toBe("2026-11");
    expect(pickPeriod(months, null)).toBe("2026-11");
    expect(pickPeriod(months, ALL)).toBe(ALL);
    expect(pickPeriod([], null)).toBe(ALL);
  });
  it("그 달의 줄과 통계", () => {
    const b = bundle();
    expect(rowsInPeriod(b, "2026-11").map((r) => r.seq)).toEqual([3, 4]);
    expect(rowsInPeriod(b, ALL).length).toBe(4);
    expect(periodStat(b, "2026-10")?.month).toBe("2026-10");
    expect(periodStat(b, ALL)).toBeUndefined();
  });
});

describe("분류", () => {
  const rows = rowsInPeriod(bundle(), ALL);
  it("나온 순서, 주소로 받은 없는 분류는 끝에", () => {
    expect(categoriesOf(rows, null)).toEqual(["회비", "식비", "기타"]);
    expect(categoriesOf(rows, "회식")).toEqual(["회비", "식비", "기타", "회식"]);
  });
  it("표시용 합계: 수입 +, 지출 −", () => {
    expect(displaySum(rows)).toBe(20000 - 50000 + 30000 - 10000);
    expect(displaySum(rows.filter((r) => r.category === "회비"))).toBe(50000);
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
    expect(emptyText("식비", "2026-11")).toBe("이 기간에는 식비 내역이 없어요");
    expect(emptyText(null, ALL)).toBe("아직 입출금 내역이 없어요");
    expect(emptyText(null, "2026-11")).toBe("이 달에는 입출금이 없어요");
  });
});

describe("전체 기간 묶기", () => {
  it("최근 달이 위, 한 달 안은 장부 순서", () => {
    const g = groupByMonth(rowsInPeriod(bundle(), ALL));
    expect(g.map(([m]) => m)).toEqual(["2026-11", "2026-10"]);
    expect(g[0]![1].map((r) => r.seq)).toEqual([3, 4]);
  });
  it("달 이름", () => {
    expect(yearMonthLabel("2026-03")).toBe("2026년 3월");
  });
});
