// S3 입금 표 표시 규칙 (src/client/features/deposits/deposits.ts). 가짜 회원만 쓴다.

import { describe, expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import {
  cellLabel,
  cellOf,
  feeAt,
  feeMonthOf,
  feeShape,
  feeTiers,
  markLabel,
  membersOfYear,
  pickYear,
  unpaidSummary,
  withRo,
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
    expect(cellOf(b, m1, "2026-01", rule)).toEqual({ kind: "paid", date: "2026-01-05", amount: 20000, timing: "on_time" });
    expect(cellOf(b, m1, "2026-02", rule)).toEqual({ kind: "paid", date: null, amount: 20000, timing: null });
  });
  it("납부 시점은 묶음 timing 그대로, 규격 2 묶음처럼 없거나 모르는 값이면 시점 모름", () => {
    const slot = (timing: unknown) => ({ date: "2026-03-02", amount: 20000, timing }) as Bundle["dues"]["deposits"][string][string];
    const with3 = (timing: unknown) => ({ ...b, dues: { ...b.dues, deposits: { m01: { "2026-03": slot(timing) } } } });
    expect(cellOf(with3("early"), m1, "2026-03", rule).timing).toBe("early");
    expect(cellOf(with3("late"), m1, "2026-03", rule).timing).toBe("late");
    expect(cellOf(with3(undefined), m1, "2026-03", rule).timing).toBeNull();
    expect(cellOf(with3("ontime"), m1, "2026-03", rule).timing).toBeNull();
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
  it("화면 읽기 문구 (표 칸)", () => {
    expect(cellLabel(m1, "2026-01", cellOf(b, m1, "2026-01", rule))).toBe("회원1 1월 1/5 입금");
    expect(cellLabel(m1, "2026-02", cellOf(b, m1, "2026-02", rule))).toBe("회원1 2월 입금");
    expect(cellLabel(m4, "2026-08", cellOf(b, m4, "2026-08", rule))).toBe("회원4 8월 8/3 30,000원 입금");
    expect(cellLabel(m2, "2026-07", cellOf(b, m2, "2026-07", rule))).toBe("회원2 7월 미납");
  });
  it("화면 읽기 문구 (회원별 보기 기호)", () => {
    const at = (m: BundleMember, mo: string) => markLabel(mo, cellOf(b, m, mo, rule), feeAt(m, mo));
    expect(at(m1, "2026-01")).toBe("1월, 월 2만원, 정상");
    expect(at(m1, "2026-02")).toBe("2월, 월 2만원, 납부 시점 모름");
    expect(at(m4, "2026-08")).toBe("8월, 회비와 다른 금액 3만원");
    expect(at(m2, "2026-07")).toBe("7월, 미납");
    expect(at(m2, "2026-05")).toBe("5월, 가입 전·탈퇴 후");
    expect(at(m1, "2026-11")).toBe("11월, 이번 달 대기");
    expect(at(m1, "2026-12")).toBe("12월, 아직 안 온 달");
    expect(markLabel("2026-03", { kind: "paid", date: "2026-02-25", amount: 20000, timing: "early" }, 20000)).toBe("3월, 월 2만원, 선납");
    expect(markLabel("2026-03", { kind: "paid", date: "2026-04-02", amount: 10000, timing: "late" }, 10000)).toBe("3월, 월 1만원, 지연");
  });
});

describe("미납 문구 (말풍선·폰 한 줄)", () => {
  const withUnpaid = (months: string[]) => ({ ...bundle(), unpaid: [{ member_id: "m02", name: "회원2", months }] });
  it("미납이 없으면 0개월", () => {
    expect(unpaidSummary(withUnpaid([]), "m02", 2026)).toEqual({ count: 0, months: "" });
    expect(unpaidSummary(withUnpaid(["2026-07"]), "m01", 2026)).toEqual({ count: 0, months: "" });
  });
  it("3개월 이하는 다 쓴다 (이어져도 묶지 않음)", () => {
    expect(unpaidSummary(withUnpaid(["2026-10", "2026-09"]), "m02", 2026)).toEqual({ count: 2, months: "9월, 10월" });
    expect(unpaidSummary(withUnpaid(["2026-07", "2026-08", "2026-09"]), "m02", 2026).months).toBe("7월, 8월, 9월");
  });
  it("넘으면 이어진 달 3개 이상은 ~ 로 묶는다", () => {
    expect(unpaidSummary(withUnpaid(["2026-07", "2026-08", "2026-09", "2026-10"]), "m02", 2026)).toEqual({ count: 4, months: "7월~10월" });
  });
  it("보는 해가 아닌 달이 있으면 모든 달에 연도 (지금까지 전체가 기준)", () => {
    expect(unpaidSummary(withUnpaid(["2026-07", "2026-08", "2026-09", "2026-10"]), "m02", 2025).months).toBe("2026년 7월~10월");
    expect(unpaidSummary(withUnpaid(["2025-11", "2025-12", "2026-01", "2026-02"]), "m02", 2026).months).toBe("2025년 11월~2026년 2월");
  });
  it("흩어져 많으면 앞의 2개 + 외 N개월", () => {
    const s = unpaidSummary(withUnpaid(["2025-12", "2026-02", "2026-04", "2026-06", "2026-08"]), "m02", 2026);
    expect(s).toEqual({ count: 5, months: "2025년 12월, 2026년 2월 외 3개월" });
    expect(unpaidSummary(withUnpaid(["2026-01", "2026-02", "2026-03", "2026-05", "2026-07"]), "m02", 2026).months).toBe("1월~3월, 5월 외 1개월");
  });
});

describe("회비", () => {
  const m4 = bundle().members[3]!;
  it("그 달 회비", () => {
    expect(feeAt(m4, "2026-06")).toBe(20000);
    expect(feeAt(m4, "2026-07")).toBe(10000);
    expect(feeAt(m4, "2025-12")).toBeNull();
  });
  it("기호 모양: 회비 2가지 이하면 큰 금액 꽉 찬 원·작은 금액 반 원, 3가지 이상이면 숫자", () => {
    const tiers = feeTiers(bundle());
    expect(tiers).toEqual([20000, 10000]);
    expect(feeShape(tiers, 20000)).toBe("full");
    expect(feeShape(tiers, 10000)).toBe("half");
    expect(feeShape([100000], 100000)).toBe("full");
    expect(feeShape([30000, 20000, 15000], 20000)).toBe("number");
  });
  it("이름 뒤 조사 으로/로", () => {
    expect(withRo("회원3")).toBe("회원3으로");
    expect(withRo("회원2")).toBe("회원2로");
    expect(withRo("회원10")).toBe("회원10으로");
    expect(withRo("회원삼")).toBe("회원삼으로");
    expect(withRo("회원일")).toBe("회원일로");
    expect(withRo("회원이")).toBe("회원이로");
    expect(withRo("회원A")).toBe("회원A(으)로");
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
