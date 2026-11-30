// Python 이 만든 공용 예시 묶음이 TypeScript 타입과 맞는지 (docs/spec.md 7.5).
// 타입이 어긋나면 이 파일이 tsc 에서 실패한다 (npm run typecheck).

import { expect, it } from "vitest";
import example from "../../contracts/examples/bundle.example.json";
import { type Bundle, SCHEMA_VERSION } from "../src/shared/contract";

const bundle: Bundle = example;

it("예시 묶음이 현재 규격 버전이다", () => {
  expect(bundle.schema_version).toBe(SCHEMA_VERSION);
  expect(bundle.cashbook.at(-1)?.balance).toBe(bundle.summary?.balance);
});

it("입금 칸의 납부 시점은 정해진 값만 쓴다", () => {
  const timings = Object.values(bundle.dues.deposits).flatMap((slots) => Object.values(slots).map((s) => s.timing));
  expect(timings.length).toBeGreaterThan(0);
  for (const t of timings) expect([null, "on_time", "early", "late"]).toContain(t);
});
