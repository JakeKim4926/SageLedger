// 로컬 개발 전용 가짜 비밀번호·토큰. 운영 값과 무관하고, 로컬 서버(localhost)에서만 쓴다.
// dev-secrets.mjs(.dev.vars 생성), dev-seed.mjs(가짜 묶음 올리기), qa.mjs(로그인)가 같이 쓴다.

export const DEV = {
  baseUrl: "http://localhost:5173",
  adminPassword: "dev-admin-password",
  uploadToken: "dev-upload-token",
  /** 그룹 ID → 보기용 비밀번호, 올릴 가짜 묶음 (web/ 기준 경로) */
  groups: {
    test: { password: "dev-test-password", bundle: "../contracts/examples/bundle.example.json" },
    fit: { password: "dev-fit-password", bundle: "../design/mockup/src/fixtures/bundles/base.json" },
    scm: { password: "dev-scm-password", bundle: "../design/mockup/src/fixtures/bundles/scm.json" },
    badminton: { password: "dev-badminton-password", bundle: "../design/mockup/src/fixtures/bundles/stress.json" },
  },
};
