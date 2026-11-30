// S3 입금 표 표시 규칙 (src/client/features/deposits/deposits.ts). 가짜 회원만 쓴다.

import { describe, expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import {
  cellLabel,
  cellOf,
  feeAt,
  feeHistory,
  feeMonthOf,
  membersOfYear,
  pickYear,
  unpaidInYear,
  yearGrid,
  yearsOf,
} from "../src/client/features/deposits/deposits";
import type { Bundle, BundleMember } from "../src/shared/contract";
import { formatManShort, formatManwon } from "../src/shared/money";

const member = (over: Partial<BundleMember>): BundleMember => ({
  id: "m01", name: "회원1", joined: "2026-01", left: null, dues: [{ from: "2026-01", amount: 20000 }], has_avatar: false, ...over,
});

const bundle = (): Bundle => ({
  ...(example as Bundle),
  generated_at: "2026-11-26T09:00:00",
  members: [
    member({ id: "m01", name: "회원1" }),
    member({ id: "m02", name: "회원2", joined: "2026-06" }),
    member({ id: "m03", name: "회원3", left: "2026-03" }),
    member({ id: "m04", name: "회원4", dues: [{ from: "2026-01", amount: 20000 }, { from: "2026-07", amount: 10000 }] }),
  ],
  dues: {
    months: { first: "2025-12", last: "2026-12" },
    deposits: {
      m01: { "2026-01": { date: "2026-01-05", amount: 20000, timing: "on_time" }, "2026-02": { date: null, amount: 20000, timing: null } },
      m04: { "2026-08": { date: "2026-08-03", amount: 30000, timing: "on_time" } },
    },
  },
  unpaid: [{ member_id: "m02", name: "회원2", months: ["2026-07"] }],
});

const rule = { thisMonth: "2026-11" };

describe("칸 판정", () => {
  const b = bundle();
  const [m1, m2, m3, m4] = b.members as [BundleMember, BundleMember, BundleMember, BundleMember];
  it("낸 날짜·날짜 없는 기록", () => {
    expect(cellOf(b, m1, "2026-01", rule)).toEqual({ kind: "paid", date: "2026-01-05", amount: 20000 });
    expect(cellOf(b, m1, "2026-02", rule)).toEqual({ kind: "paid", date: null, amount: 20000 });
  });
  it("그 달 회비와 다른 금액", () => {
    expect(cellOf(b, m4, "2026-08", rule).kind).toBe("paid-diff");
  });
  it("미납은 PC 가 판정한 unpaid[].months 만", () => {
    expect(cellOf(b, m2, "2026-07", rule).kind).toBe("unpaid");
    expect(cellOf(b, m2, "2026-08", rule).kind).toBe("future");
  });
  it("S9 캡처는 정산 달까지의 summary.unpaid 로 그린다 (말일 반영이면 이번 달 빈칸도 미납)", () => {
    const capture = { thisMonth: "2026-11", unpaid: [{ member_id: "m02", months: ["2026-07", "2026-11"] }] };
    expect(cellOf(b, m2, "2026-11", rule).kind).toBe("waiting");
    expect(cellOf(b, m2, "2026-11", capture).kind).toBe("unpaid");
    expect(cellOf(b, m2, "2026-08", capture).kind).toBe("future");
    expect(cellOf(b, m1, "2026-11", capture).kind).toBe("waiting");
  });
  it("가입 전·탈퇴 후는 해당 없음", () => {
    expect(cellOf(b, m2, "2026-05", rule).kind).toBe("na");
    expect(cellOf(b, m3, "2026-03", rule).kind).toBe("na");
    expect(cellOf(b, m3, "2026-02", rule).kind).toBe("future");
  });
  it("이번 달(generated_at 의 달)은 대기", () => {
    expect(cellOf(b, m1, "2026-11", rule).kind).toBe("waiting");
    expect(cellOf(b, m1, "2026-11", { thisMonth: "2026-12" }).kind).toBe("future");
  });
  it("회원별 보기 미납 개월은 그해 달만", () => {
    const b2 = { ...b, unpaid: [{ member_id: "m02", name: "회원2", months: ["2025-12", "2026-07", "2026-08"] }] };
    expect(unpaidInYear(b2, "m02", 2026)).toBe(2);
    expect(unpaidInYear(b2, "m02", 2025)).toBe(1);
    expect(unpaidInYear(b2, "m01", 2026)).toBe(0);
  });
  it("화면 읽기 문구", () => {
    expect(cellLabel(m1, "2026-01", cellOf(b, m1, "2026-01", rule))).toBe("회원1 1월 1/5 입금");
    expect(cellLabel(m1, "2026-02", cellOf(b, m1, "2026-02", rule))).toBe("회원1 2월 입금");
    expect(cellLabel(m4, "2026-08", cellOf(b, m4, "2026-08", rule))).toBe("회원4 8월 8/3 30,000원 입금");
    expect(cellLabel(m2, "2026-07", cellOf(b, m2, "2026-07", rule))).toBe("회원2 7월 미납");
  });
});

describe("회비", () => {
  const m4 = bundle().members[3]!;
  it("그 달 회비와 이력", () => {
    expect(feeAt(m4, "2026-06")).toBe(20000);
    expect(feeAt(m4, "2026-07")).toBe(10000);
    expect(feeAt(m4, "2025-12")).toBeNull();
    expect(feeHistory(m4)).toBe("2만원 → 2026년 7월부터 1만원");
  });
  it("머리 회비 기준 달: 이번 달, 지난 연도면 12월", () => {
    expect(feeMonthOf(2026, "2026-11")).toBe("2026-11");
    expect(feeMonthOf(2025, "2026-11")).toBe("2025-12");
  });
  it("금액 표시", () => {
    expect(formatManwon(20000)).toBe("2만원");
    expect(formatManShort(60000)).toBe("6만");
  });
});

describe("연도 표", () => {
  const b = bundle();
  it("연도 목록과 고르기", () => {
    expect(yearsOf(b)).toEqual([2025, 2026]);
    expect(pickYear(b, "2025", "2026-11")).toBe(2025);
    expect(pickYear(b, "1999", "2026-11")).toBe(2026);
    expect(pickYear(b, null, "2027-01")).toBe(2026);
  });
  it("그해 회원과 장부 기간 안의 달만", () => {
    expect(membersOfYear(b, 2026).map((m) => m.id)).toEqual(["m01", "m02", "m03", "m04"]);
    expect(membersOfYear(b, 2025).map((m) => m.id)).toEqual([]);
    expect(yearGrid(b, 2025, rule).months).toEqual(["2025-12"]);
    expect(yearGrid(b, 2026, rule).months.length).toBe(12);
  });
  it("표시용 합계", () => {
    const g = yearGrid(b, 2026, rule);
    expect(g.memberTotals).toEqual([40000, 0, 0, 30000]);
    expect(g.monthTotals[0]).toBe(20000);
    expect(g.grand).toBe(70000);
  });
});
