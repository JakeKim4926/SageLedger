// S2 홈 표시 규칙과 그룹 묶음 응답 해석 (src/client/features/home, features/rules, lib/api, shared).

import { afterEach, describe, expect, it, vi } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import { currentBalance, duesView, recentRows, thisMonthStat, unpaidLine } from "../src/client/features/home/home";
import { hasTitle, rulesPreview } from "../src/client/features/rules/rules";
import { getGroup } from "../src/client/lib/api";
import type { Bundle } from "../src/shared/contract";
import { formatNumber } from "../src/shared/money";
import { monthName, monthOfKst, shortDate } from "../src/shared/time";

const bundle = example as Bundle;

describe("홈 표시 규칙", () => {
  it("잔액은 마지막 입출금 줄의 잔액", () => {
    expect(currentBalance(bundle)).toBe(bundle.cashbook.at(-1)!.balance);
    expect(currentBalance({ ...bundle, cashbook: [], last_import: null })).toBe(0);
  });
  it("이번 달은 generated_at 의 달", () => {
    expect(thisMonthStat(bundle)?.month).toBe(monthOfKst(bundle.generated_at));
    expect(thisMonthStat({ ...bundle, stats: { ...bundle.stats, monthly: [] } })).toBeUndefined();
  });
  it("회비 카드: 그 달 이름, 통계 없음·낼 회원 0명·진행", () => {
    const b: Bundle = {
      ...bundle,
      generated_at: "2026-11-26T09:00:00",
      stats: { ...bundle.stats, monthly: [{ ...bundle.stats.monthly[0]!, month: "2026-11", members_due: 12, members_paid: 8 }] },
    };
    expect(duesView(b)).toEqual({ monthLabel: "11월", kind: "progress", paid: 8, total: 12 });
    const nodue = { ...b, stats: { ...b.stats, monthly: [{ ...b.stats.monthly[0]!, members_due: 0, members_paid: 0 }] } };
    expect(duesView(nodue)).toEqual({ monthLabel: "11월", kind: "nodue" });
    expect(duesView({ ...b, stats: { ...b.stats, monthly: [] } })).toEqual({ monthLabel: "11월", kind: "empty" });
  });
  it("미납 한 줄", () => {
    expect(unpaidLine([
      { member_id: "m1", name: "회원1", months: ["2026-09", "2026-10"] },
      { member_id: "m2", name: "회원2", months: ["2026-10"] },
    ])).toBe("회원1 2개월, 회원2 1개월");
    expect(unpaidLine([])).toBe("");
  });
  it("최근 입출금은 최근 것부터", () => {
    const rows = recentRows(bundle, 3);
    expect(rows.length).toBe(Math.min(3, bundle.cashbook.length));
    expect(rows[0]).toBe(bundle.cashbook.at(-1));
  });
  it("회칙 첫 줄 미리보기", () => {
    expect(rulesPreview("# 회칙\n\n- 월회비: 2만 원\n- 둘째 줄")).toBe("월회비: 2만 원");
    expect(rulesPreview("")).toBe("");
  });
  it("회칙 큰 제목이 있는지 (없으면 숨은 제목)", () => {
    // 정리된 HTML 로 판정 (renderRules 의 결과)
    expect(hasTitle("<h1>회칙</h1>\n<p>본문</p>")).toBe(true);
    expect(hasTitle("<h1><strong>F. I. T</strong> 회칙</h1>")).toBe(true);
    expect(hasTitle("<blockquote><h1>인용 안 제목</h1></blockquote>")).toBe(true);
    expect(hasTitle("<h2>회비</h2><p>본문</p>")).toBe(false);
    expect(hasTitle("<h1></h1><p>그림만 있던 제목이 지워짐</p>")).toBe(false);
    expect(hasTitle("")).toBe(false);
  });
});

describe("표시 형식", () => {
  it("금액·날짜", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(monthOfKst("2026-11-26T09:00:00")).toBe("2026-11");
    expect(monthName("2026-01")).toBe("1월");
    expect(shortDate("2026-11-06T09:00:00")).toBe("11/6");
  });
});

describe("getGroup 응답 해석", () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status: number, body: unknown = {}) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("200 은 묶음", async () => {
    reply(200, bundle);
    expect(await getGroup("test")).toEqual({ status: 200, body: bundle });
  });
  it("401·403·404 는 그대로, 그 밖과 연결 실패는 failed", async () => {
    for (const s of [401, 403, 404] as const) {
      reply(s);
      expect(await getGroup("test")).toEqual({ status: s });
    }
    reply(500);
    expect(await getGroup("test")).toEqual({ status: "failed" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("network"); }));
    expect(await getGroup("test")).toEqual({ status: "failed" });
  });
});
