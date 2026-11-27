// S9 캡처 화면이 받는 데이터와 미납 줄 (src/client/lib/capture.ts, features/share/share.ts). 가짜 데이터만.

import { describe, expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import { captureUnpaidText } from "../src/client/features/share/share";
import { readCapturePayload } from "../src/client/lib/capture";

describe("캡처 데이터 읽기", () => {
  it("규격 버전이 맞고 월말 요약이 있으면 그대로, 아바타는 data:image 주소만", () => {
    const p = readCapturePayload({ bundle: example, avatars: { m01: "data:image/png;base64,AAAA", m02: "https://x.test/a.png", m03: 3 } });
    expect(p?.bundle.summary.month).toBe("2026-10");
    expect(p?.avatars).toEqual({ m01: "data:image/png;base64,AAAA" });
  });
  it("넣은 값이 없거나, 규격이 다르거나, 요약이 없으면 null", () => {
    expect(readCapturePayload(undefined)).toBeNull();
    expect(readCapturePayload({ bundle: { ...example, schema_version: 1 } })).toBeNull();
    expect(readCapturePayload({ bundle: { ...example, summary: null } })).toBeNull();
  });
});

describe("미납 줄", () => {
  it("이름 + 달 목록 길이", () => {
    expect(captureUnpaidText([{ name: "회원3", months: ["2026-10", "2026-11"] }, { name: "회원12", months: ["2026-08", "2026-09", "2026-10", "2026-11"] }])).toBe("회원3 2개월, 회원12 4개월");
    expect(captureUnpaidText([])).toBe("");
  });
});
