// S7·S8 화면 표시 규칙 (src/client/features/share/share.ts, shared/time.ts). 서버 상태 판단은 shareState.test.ts.

import { describe, expect, it } from "vitest";
import { captureFileName, expiredMonth, hasStaleLock, nextRefetchAt, planRefetch, prevTarget, prevView } from "../src/client/features/share/share";
import type { ShareReply, ShareState } from "../src/shared/api";
import { countdownText, kstMdHm, kstSpoken, lastDayLabel, nextYearMonth, pcMdHm } from "../src/shared/time";

const s = (over: Partial<ShareState>): ShareState => ({
  state: "ready", month: "2026-11", opens_at: "2026-11-29T15:00:00.000Z", done_at: null, next_opens_at: null, ...over,
});
const now = Date.parse("2026-11-20T00:00:00.000Z");

describe("카운트다운이 다 되면 다시 받아올 시각", () => {
  it("잠김은 열리는 시각, 지난달 완료는 이번 달 열리는 시각, 가장 이른 것", () => {
    const t = nextRefetchAt(
      [s({ state: "locked", opens_at: "2026-11-29T15:00:00.000Z" }), s({ state: "done", next_opens_at: "2026-11-25T15:00:00.000Z" }), s({ state: "ready" })],
      now,
    );
    expect(t).toBe(Date.parse("2026-11-25T15:00:00.000Z"));
  });
  it("지난달 전송 가능·반영 필요도 이번 달이 열리는 시각에 다시 받는다", () => {
    expect(nextRefetchAt([s({ state: "ready", next_opens_at: "2026-11-29T15:00:00.000Z" })], now)).toBe(Date.parse("2026-11-29T15:00:00.000Z"));
    expect(nextRefetchAt([s({ state: "needs_import", next_opens_at: "2026-11-29T15:00:00.000Z" })], now)).toBe(Date.parse("2026-11-29T15:00:00.000Z"));
  });
  it("열리는 시각이 지났는데 아직 잠김 (시계가 빠름)", () => {
    expect(hasStaleLock([s({ state: "locked", opens_at: "2026-11-19T00:00:00.000Z" })], now)).toBe(true);
    expect(hasStaleLock([s({ state: "locked", opens_at: "2026-11-29T15:00:00.000Z" })], now)).toBe(false);
    expect(hasStaleLock([s({ state: "ready", opens_at: "2026-11-19T00:00:00.000Z" })], now)).toBe(false);
  });
  it("지난 시각·해당 없는 상태는 빼고, 없으면 null", () => {
    expect(nextRefetchAt([s({ state: "locked", opens_at: "2026-11-01T00:00:00.000Z" }), s({ state: "needs_import" })], now)).toBeNull();
    expect(nextRefetchAt([s({ state: "ready", opens_at: "2026-12-30T00:00:00.000Z" })], now)).toBeNull();
  });
  it("시계가 빨라 아직 잠김이면 5초 간격으로 3번까지만 더 묻고, 그 뒤는 다음 시각만 기다린다", () => {
    const stale = [s({ state: "locked", opens_at: "2026-11-19T00:00:00.000Z" })];
    for (const n of [0, 1, 2]) expect(planRefetch(stale, now, n)).toEqual({ delayMs: 5_000, retry: true });
    expect(planRefetch(stale, now, 3)).toBeNull();
    expect(planRefetch([...stale, s({ state: "done", next_opens_at: "2026-11-20T00:00:10.000Z" })], now, 3)).toEqual({ delayMs: 11_000, retry: false });
  });
  it("다음 시각은 1초 뒤에 묻고, 너무 먼 시각은 타이머 한도로 자른다", () => {
    expect(planRefetch([s({ state: "locked", opens_at: "2026-11-20T00:01:00.000Z" })], now, 0)).toEqual({ delayMs: 61_000, retry: false });
    expect(planRefetch([s({ state: "locked", opens_at: "2027-12-01T00:00:00.000Z" })], now, 0)).toEqual({ delayMs: 2 ** 31 - 1, retry: false });
    expect(planRefetch([s({ state: "ready" })], now, 0)).toBeNull();
  });
});

describe("시각 표시", () => {
  it("남은 시간", () => {
    expect(countdownText("2026-11-23T04:12:55.000Z", now)).toBe("D-3 04:12:55");
    expect(countdownText("2026-11-01T00:00:00.000Z", now)).toBe("D-0 00:00:00");
  });
  it("서버 시각(UTC) → 한국 시간, PC 시각 그대로", () => {
    expect(kstMdHm("2026-11-30T12:04:00.000Z")).toBe("11/30 21:04");
    expect(kstMdHm("2026-11-30T15:30:00.000Z")).toBe("12/1 00:30");
    expect(pcMdHm("2026-11-30T21:00:00")).toBe("11/30 21:00");
  });
  it("다음 달", () => {
    expect(nextYearMonth("2026-11")).toBe("2026-12");
    expect(nextYearMonth("2026-12")).toBe("2027-01");
  });
});

describe("직전 달 표시 (시안 30·31번)", () => {
  it("안내 한 줄의 기준일은 그 달 말일, 화면 읽기 시각은 말로", () => {
    expect([lastDayLabel("2026-10"), lastDayLabel("2026-02"), lastDayLabel("2028-02"), lastDayLabel("2025-12")])
      .toEqual(["10/31", "2/28", "2/29", "12/31"]);
    expect(kstSpoken("2026-11-02T12:04:00.000Z")).toBe("11월 2일 21시 4분");
    expect(kstSpoken("2026-12-31T15:10:00.000Z")).toBe("1월 1일 0시 10분");
  });

  it("저장 파일 이름은 빈칸·못 쓰는 글자를 뺀 모임 이름_달_정산.png, 남는 게 없으면 모임 ID", () => {
    expect(captureFileName("F. I. T", "fit", "2026-10")).toBe("F.I.T_2026-10_정산.png");
    expect(captureFileName("A/B: C?", "ab", "2026-10")).toBe("ABC_2026-10_정산.png");
    expect(captureFileName(" ..// ", "ab", "2026-10")).toBe("ab_2026-10_정산.png");
  });

  it("직전 달은 주소의 month 가 서버 prev 와 같을 때만, 화면 상태는 처음 = 전송 가능·보냄 = 완료", () => {
    const reply = (prev: ShareReply["prev"]): ShareReply => ({ name: "모임", share: s({ state: "needs_import" }), summary: null, prev });
    const first = { month: "2026-10", done_at: null, summary: "10월 문구" };
    expect(prevTarget(reply(first), "2026-10")).toBe(first);
    expect(prevTarget(reply(first), "2026-09")).toBeNull(); // 그새 달이 바뀜
    expect(prevTarget(reply(first), null)).toBeNull(); // 보는 달 화면
    expect(prevTarget(reply(null), "2026-10")).toBeNull(); // 보낼 수 없는 직전 달
    expect(prevView(first).state).toBe("ready");
    expect(prevView({ ...first, done_at: "2026-11-02T12:04:00.000Z" })).toMatchObject({ state: "done", month: "2026-10" });
  });
});

describe("직전 달이 바뀌어 보낼 수 없을 때 (시안 36번)", () => {
  const reply = (prev: ShareReply["prev"]): ShareReply => ({ name: "모임", share: s({ month: "2026-11", state: "needs_import" }), summary: null, prev });
  const oct = { month: "2026-10", done_at: null, summary: "" };
  it("주소의 달이 보는 달도 직전 달도 아니면 그 달", () => {
    expect(expiredMonth(reply(oct), "2026-09")).toBe("2026-09");
    expect(expiredMonth(reply(null), "2026-10")).toBe("2026-10"); // 직전 달을 보낼 수 없게 됨
  });
  it("보는 달·직전 달·주소에 달 없음·형식이 틀린 값은 안내하지 않는다", () => {
    expect(expiredMonth(reply(oct), "2026-10")).toBeNull();
    expect(expiredMonth(reply(oct), "2026-11")).toBeNull();
    expect(expiredMonth(reply(oct), null)).toBeNull();
    expect(expiredMonth(reply(oct), "abc")).toBeNull();
    expect(expiredMonth(reply(oct), "2026-13")).toBeNull();
  });
});
