// W8 엑셀 시트 값과 파일 이름 (features/deposits·cashbook 의 depositSheet·cashbookSheet, lib/excel.ts). 가짜 데이터만.

import { describe, expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import { cashbookSheet } from "../src/client/features/cashbook/cashbook";
import { depositSheet } from "../src/client/features/deposits/deposits";
import { excelFileName } from "../src/client/lib/excel";
import type { Bundle } from "../src/shared/contract";

const b = example as Bundle;

describe("개인 입금 내역 시트", () => {
  const s = depositSheet(b, { thisMonth: "2026-11" });
  it("머리 = 월·회원·합계, 줄 = 장부 기간의 모든 달", () => {
    expect(s.columns.map((c) => c.header)).toEqual(["월", ...b.members.map((m) => m.name), "합계"]);
    expect(s.rows.map((r) => r[0])).toEqual(["2026년 9월", "2026년 10월", "2026년 11월", "2026년 12월"]);
  });
  it("낸 달은 금액, 미납은 PC 판정 그대로, 이번 달 빈칸은 대기, 앞으로의 달은 빈칸", () => {
    const col = 1 + b.members.findIndex((m) => m.id === "m02");
    expect(s.rows[0]?.[col]).toBe(20000);
    expect(s.rows[1]?.[col]).toEqual({ text: "미납", tone: "warn" });
    expect(s.rows[2]?.[col]).toEqual({ text: "대기", tone: "muted" });
    expect(s.rows[3]?.[col]).toBeNull();
    expect(s.rows[3]?.at(-1)).toBeNull();
  });
  it("금액이 없는 입금 기록은 0 이 아니라 화면처럼 날짜·\"입금\"", () => {
    const m = b.members[0] as Bundle["members"][number];
    const odd = depositSheet({ ...b, dues: { ...b.dues, deposits: { [m.id]: { "2026-09": { date: "2026-09-05", amount: null, timing: "on_time" }, "2026-10": { date: null, amount: null, timing: null } } } } }, { thisMonth: "2026-11" });
    expect(odd.rows[0]?.[1]).toBe("9/5");
    expect(odd.rows[0]?.at(-1)).toBe(0);
  });
  it("총계 = 회원별 낸 금액 합 (표시용)", () => {
    const paid = Object.values(b.dues.deposits).flatMap((d) => Object.values(d)).reduce((a, d) => a + (d.amount ?? 0), 0);
    expect(s.total?.at(-1)).toBe(paid);
  });
});

describe("입출금 내역 시트", () => {
  const s = cashbookSheet(b);
  it("모든 줄, 수입은 +·그 밖은 −, 잔액은 PC 값 그대로", () => {
    expect(s.rows).toHaveLength(b.cashbook.length);
    expect(s.rows[0]?.slice(0, 4)).toEqual([1, "2026-09-09", "수입", "회비 정산"]);
    expect(s.rows[0]?.[5]).toBe(120000);
    expect(s.rows[1]?.[5]).toBe(-84000);
    expect(s.rows.map((r) => r[6])).toEqual(b.cashbook.map((r) => r.balance));
  });
  it("구분·날짜·금액이 빈 줄은 –", () => {
    const odd = cashbookSheet({ ...b, cashbook: [{ seq: null, date: null, kind: null, category: null, detail: null, amount: null, balance: 0 }] });
    expect(odd.rows[0]?.slice(0, 6)).toEqual([...Array(4).fill({ text: "–", tone: "muted" }), "", { text: "–", tone: "muted" }]);
  });
});

describe("파일 이름", () => {
  it("모임 이름_장부_반영일, 파일 이름에 못 쓰는 글자는 _", () => {
    expect(excelFileName("F. I. T", "2026-11-30T21:10:00")).toBe("F. I. T_장부_2026-11-30.xlsx");
    expect(excelFileName('회원/모임:"1"', "2026-11-30T21:10:00")).toBe("회원_모임__1__장부_2026-11-30.xlsx");
  });
});
