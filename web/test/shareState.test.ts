// 공유 버튼 상태 규칙 (docs/spec.md 4.4). 순수 함수 — 시각만 바꿔 가며 확인한다.

import { describe, expect, it } from "vitest";
import type { Bundle } from "../src/shared/contract";
import { type PrevRecord, prevShare, type ShareRecord, shareState } from "../src/server/services/shareState";
import { shareOpensAt } from "../src/shared/time";

function bundle(month: string | null, exportedAt: string | null): Bundle | null {
  if (month === null) return null; // 아직 한 번도 올리지 않은 그룹
  return {
    summary: month ? { month, income: 0, expense: 0, balance: 0, unpaid: [], exported_at: exportedAt, text: "" } : null,
    last_import: exportedAt ? { exported_at: exportedAt, last_tx: `${month}-28T00:00:00`, bank_balance: 0 } : null,
  } as unknown as Bundle;
}

const kst = (iso: string) => new Date(`${iso}+09:00`);
const done = (month: string, exported: string): ShareRecord => ({ month, exported_at: exported, done_at: "x" });

describe("shareState", () => {
  it.each([
    ["묶음 없음, 말일 전 → 이번 달 잠김", null, null, null, "2026-11-20T12:00:00", "locked", "2026-11"],
    ["지난달 묶음이 말일 이후 내보낸 것 → 지난달 전송 가능", "2026-10", "2026-10-31T01:00:00", null,
      "2026-11-20T12:00:00", "ready", "2026-10"],
    ["지난달 묶음이 말일 전에 내보낸 것 → 지난달 반영 필요", "2026-10", "2026-10-30T13:34:21", null,
      "2026-11-20T12:00:00", "needs_import", "2026-10"],
    ["지난달 전송 완료 → 이번 달이 열릴 때까지 지난달 완료 유지", "2026-10", "2026-10-31T01:00:00",
      done("2026-10", "2026-10-31T01:00:00"), "2026-11-20T12:00:00", "done", "2026-10"],
    ["이번 달 중간에 반영해 묶음이 이번 달 것 → 이번 달 잠김", "2026-11", "2026-11-10T09:00:00", null,
      "2026-11-20T12:00:00", "locked", "2026-11"],
    ["지난달을 반영하지 않음 (묶음이 두 달 전 것) → 지난달 반영 필요", "2026-09", "2026-09-30T09:00:00", null,
      "2026-11-01T00:00:00", "needs_import", "2026-10"],
    ["말일이 됐는데 묶음이 지난달 것 → 이번 달 반영 필요", "2026-10", "2026-10-31T01:00:00",
      done("2026-10", "2026-10-31T01:00:00"), "2026-11-30T01:00:00", "needs_import", "2026-11"],
    ["말일, 이번 달 반영 완료 → 전송 가능", "2026-11", "2026-11-30T09:00:00", null,
      "2026-11-30T10:00:00", "ready", "2026-11"],
    ["보냈어요 확인 → 완료", "2026-11", "2026-11-30T09:00:00", done("2026-11", "2026-11-30T09:00:00"),
      "2026-11-30T10:00:00", "done", "2026-11"],
    ["완료 뒤 다시 반영 → 전송 가능으로 돌아감", "2026-11", "2026-11-30T21:00:00", done("2026-11", "2026-11-30T09:00:00"),
      "2026-11-30T22:00:00", "ready", "2026-11"],
  ])("%s", (_name, month, exported, record, now, state, target) => {
    const s = shareState(bundle(month, exported), record, kst(now));
    expect([s.state, s.month]).toEqual([state, target]);
  });

  it("지난달 완료일 때 이번 달 공유가 열리는 시각을 함께 준다", () => {
    const s = shareState(bundle("2026-10", "2026-10-31T01:00:00"), done("2026-10", "2026-10-31T01:00:00"),
      kst("2026-11-20T12:00:00"));
    expect(s.next_opens_at).toBe(shareOpensAt("2026-11").toISOString());
  });

  it("지난달 전송 가능·반영 필요도 이번 달이 열리는 시각을 준다 (그 시각에 화면이 다시 받게), 이번 달은 null", () => {
    const at = kst("2026-11-20T12:00:00");
    const next = shareOpensAt("2026-11").toISOString();
    expect(shareState(bundle("2026-10", "2026-10-31T01:00:00"), null, at).next_opens_at).toBe(next); // 지난달 전송 가능
    expect(shareState(bundle("2026-10", "2026-10-30T13:34:21"), null, at).next_opens_at).toBe(next); // 지난달 반영 필요
    expect(shareState(bundle("2026-09", "2026-09-30T09:00:00"), null, at).next_opens_at).toBe(next); // 두 달 전 묶음
    expect(shareState(null, null, at).next_opens_at).toBeNull(); // 이번 달 잠김
    expect(shareState(bundle("2026-11", "2026-11-30T09:00:00"), null, kst("2026-11-30T10:00:00")).next_opens_at).toBeNull(); // 이번 달 전송 가능
  });

  it("엑셀 이전 장부: 반영 기록 없이 달을 지정한 요약은 완성된 달로 본다", () => {
    const b = bundle("2026-10", null);
    expect(shareState(b, null, kst("2026-11-20T12:00:00")).state).toBe("ready");
    expect(shareState(b, done("2026-10", null as unknown as string), kst("2026-11-20T12:00:00")).state).toBe("done");
  });

  it("말일 00:00 KST 경계 (UTC 로는 전날 15:00)", () => {
    expect(shareOpensAt("2026-11").toISOString()).toBe("2026-11-29T15:00:00.000Z");
    const b = bundle("2026-11", "2026-11-30T00:00:00");
    expect(shareState(b, null, new Date("2026-11-29T14:59:59Z")).state).toBe("locked");
    expect(shareState(b, null, new Date("2026-11-29T15:00:00Z")).state).toBe("ready");
  });
});

describe("prevShare (직전 달 다시 보내기)", () => {
  const stored = (month: string, exported: string | null, doneAt: string | null, isTrusted = false): PrevRecord =>
    ({ month, text: `${month} 문구`, exported_at: exported, trusted: isTrusted, done_at: doneAt });

  it("11/30 엑셀 이전 10월 요약이 묶음에 있으면: 11월 반영 필요 + 10월 처음 보내기", () => {
    const b = bundle("2026-10", null);
    const s = shareState(b, null, kst("2026-11-30T10:00:00"));
    expect([s.state, s.month]).toEqual(["needs_import", "2026-11"]);
    expect(prevShare(s.month, b, null, null)).toEqual({ month: "2026-10", done_at: null, text: "", from: "bundle" });
  });

  it("묶음의 10월 요약을 보냈으면 다시 보내기 (완료 시각)", () => {
    const b = bundle("2026-10", "2026-10-31T01:00:00");
    expect(prevShare("2026-11", b, done("2026-10", "2026-10-31T01:00:00"), null)?.done_at).toBe("x");
  });

  it("11월을 반영한 뒤에는 옮겨 둔 10월 요약에서", () => {
    const b = bundle("2026-11", "2026-11-30T09:00:00");
    expect(prevShare("2026-11", b, null, stored("2026-10", "2026-10-31T01:00:00", null)))
      .toEqual({ month: "2026-10", done_at: null, text: "2026-10 문구", from: "stored" });
    expect(prevShare("2026-11", b, null, stored("2026-10", null, null, true))?.from).toBe("stored");
    expect(prevShare("2026-11", b, null, stored("2026-10", "2026-10-30T13:00:00", "2026-11-01T00:00:00Z"))?.done_at)
      .toBe("2026-11-01T00:00:00Z"); // 보낸 적 있으면 말일 전 것이라도 다시 보내기
  });

  it.each([
    ["말일 전에 내보낸 직전 달을 보낸 적 없음", bundle("2026-10", "2026-10-30T13:00:00"), null],
    ["옮겨 둔 요약이 두 달 전", bundle("2026-11", "2026-11-30T09:00:00"), stored("2026-09", "2026-09-30T01:00:00", "y")],
    ["장부 없음", null, null],
    ["옮겨 둔 요약도 묶음 요약도 없음", bundle("2026-11", "2026-11-30T09:00:00"), null],
  ])("숨김: %s", (_name, b, st) => {
    expect(prevShare("2026-11", b, null, st)).toBeNull();
  });
});
