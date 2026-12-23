// S1 로그인 표시 규칙 (src/client/features/auth/auth.ts).

import { describe, expect, it } from "vitest";
import { ADMIN_PLACE, formatWait, isForGame, placePath, readLogin } from "../src/client/features/auth/auth";

describe("readLogin", () => {
  it("그룹 비밀번호면 그 그룹으로", () => {
    expect(readLogin({ status: 200, body: { ok: true, admin: false, group: "test", game: false } })).toEqual({ kind: "ok", place: "test" });
  });
  it("관리자 비밀번호면 관리자로", () => {
    expect(readLogin({ status: 200, body: { ok: true, admin: true, group: null, game: false } })).toEqual({ kind: "ok", place: ADMIN_PLACE });
  });
  it("개인 비밀번호면 게임으로", () => {
    expect(readLogin({ status: 200, body: { ok: true, admin: false, group: null, game: true } })).toEqual({ kind: "game" });
  });
  it("401 은 틀림", () => {
    expect(readLogin({ status: 401 })).toEqual({ kind: "wrong" });
  });
  it("429 는 차단과 남은 초", () => {
    expect(readLogin({ status: 429, body: { error: "too many attempts", retry_after: 872 } })).toEqual({ kind: "blocked", seconds: 872 });
  });
  it("요청 실패·5xx·모양이 다른 응답은 연결 오류", () => {
    expect(readLogin({ status: "failed" })).toEqual({ kind: "neterror" });
    expect(readLogin({ status: 429, body: { error: "too many attempts", retry_after: 0 } })).toEqual({ kind: "neterror" });
    expect(readLogin({ status: 200, body: { ok: true, admin: false, group: null, game: false } })).toEqual({ kind: "neterror" });
  });
});

describe("placePath", () => {
  it("그룹은 /g/:id, 관리자는 /admin", () => {
    expect(placePath("test")).toBe("/g/test");
    expect(placePath(ADMIN_PLACE)).toBe("/admin");
  });
});

describe("isForGame", () => {
  it("게임이 보낸 주소만", () => {
    expect(isForGame("?next=game")).toBe(true);
    expect(isForGame("")).toBe(false);
    expect(isForGame("?next=https://example.com")).toBe(false);
  });
});

describe("formatWait", () => {
  it("분과 두 자리 초", () => {
    expect(formatWait(900)).toBe("15분 00초");
    expect(formatWait(65)).toBe("1분 05초");
    expect(formatWait(0)).toBe("0분 00초");
  });
});
