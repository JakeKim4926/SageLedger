// Worker 비밀값을 만든다. 평문은 어디에도 저장하지 않는다.
//
//   처음 배포:            node scripts/make-secrets.mjs                 → 4개 (AUTH_SALT 새로 생성)
//   관리자 비번만 변경:   node scripts/make-secrets.mjs --salt <기존 AUTH_SALT>   → ADMIN_HASH 만 다시 넣으면 된다
//   로컬 개발:            node scripts/make-secrets.mjs > .dev.vars     (git 제외)
//
// 표준입력으로 두 줄: 관리자 비밀번호, 업로드 토큰 (토큰을 비우면 새로 만들어 stderr 에 한 번만 보여준다).
// 업로드 토큰 원문은 PC .env 의 SAGELEDGER_UPLOAD_TOKEN 에 넣는다. 그룹 비밀번호는 PC 에서 API 로 등록한다.
//
// 주의: AUTH_SALT 를 바꾸면 KV 에 있는 그룹 비밀번호 해시가 전부 맞지 않게 된다 → 모든 그룹 비밀번호를 다시 등록해야 한다.

import { createHash, pbkdf2Sync, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const ITERATIONS = 20000; // wrangler.jsonc AUTH_ITERATIONS 와 같아야 한다
const saltArg = process.argv.indexOf("--salt");
const existingSalt = saltArg > -1 ? process.argv[saltArg + 1] ?? "" : "";
if (saltArg > -1 && !/^[0-9a-f]{32,}$/i.test(existingSalt)) {
  console.error("--salt 에는 기존 AUTH_SALT(hex)를 넣으세요.");
  process.exit(1);
}

const [adminPassword = "", tokenInput = ""] = readFileSync(0, "utf8").split(/\r?\n/);
if (adminPassword.length < 6) { // 그룹 비밀번호 최소와 같다 (명세 2.5, 2026-11-28)
  console.error("관리자 비밀번호는 6자 이상이어야 합니다.");
  process.exit(1);
}

const salt = existingSalt ? Buffer.from(existingSalt, "hex") : randomBytes(16);
if (!existingSalt) {
  console.error("새 AUTH_SALT 를 만들었습니다. 이미 운영 중이면 모든 그룹 비밀번호를 다시 등록해야 합니다 (--salt 로 기존 값 재사용 가능).");
}
console.log(`AUTH_SALT=${salt.toString("hex")}`);
console.log(`ADMIN_HASH=${pbkdf2Sync(adminPassword, salt, ITERATIONS, 32, "sha256").toString("hex")}`);
if (!existingSalt) {
  const token = tokenInput.trim() || randomBytes(32).toString("hex");
  if (!tokenInput.trim()) console.error(`새 업로드 토큰 (PC .env 에 넣고 이 창을 닫으세요): ${token}`);
  console.log(`SESSION_KEY=${randomBytes(32).toString("hex")}`);
  console.log(`UPLOAD_TOKEN_HASH=${createHash("sha256").update(token).digest("hex")}`);
}
