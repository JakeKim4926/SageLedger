// S7·S8 화면 표시 규칙 (src/client/features/share/share.ts, shared/time.ts). 서버 상태 판단은 shareState.test.ts.

import { describe, expect, it } from "vitest";
import { hasStaleLock, nextRefetchAt, planRefetch } from "../src/client/features/share/share";
import type { ShareState } from "../src/shared/api";
import { countdownText, kstMdHm, nextYearMonth, pcMdHm } from "../src/shared/time";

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
