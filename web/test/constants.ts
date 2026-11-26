// 테스트 전용 가짜 비밀값. vitest.config.ts(Node)와 테스트(Workers 런타임)가 같이 쓴다 — Node 모듈을 import 하지 않는다.

export const TEST = {
  salt: "00112233445566778899aabbccddeeff",
  iterations: 1000, // 테스트 속도용. 실제 값은 wrangler.jsonc
  adminPassword: "test-admin-password",
  uploadToken: "test-upload-token",
};
