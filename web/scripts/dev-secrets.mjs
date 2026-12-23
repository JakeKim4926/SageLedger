// 로컬 개발용 .dev.vars 를 만든다 (git 제외). 운영 비밀값은 make-secrets.mjs 로 사용자가 직접 만든다.
//   npm run dev:secrets
// 이미 있으면 덮어쓰지 않는다 (AUTH_SALT 가 바뀌면 로컬 KV 의 그룹 비밀번호를 다시 올려야 해서). 게임 키만 없으면 덧붙인다.

import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { DEV } from "./dev-constants.mjs";

const gameKey = () => execFileSync(process.execPath, ["scripts/make-game-key.mjs"]).toString().split("\n")[0];
if (existsSync(".dev.vars")) {
  if (!readFileSync(".dev.vars", "utf8").includes("GAME_SIGN_KEY=")) {
    appendFileSync(".dev.vars", `\n${gameKey()}\n`);
    console.log(".dev.vars 에 GAME_SIGN_KEY 를 덧붙였어요.");
  }
  console.log(".dev.vars 가 이미 있어요. 새로 만들려면 지우고 다시 실행하세요.");
  process.exit(0);
}
const vars = execFileSync(process.execPath, ["scripts/make-secrets.mjs"], {
  input: `${DEV.adminPassword}\n${DEV.uploadToken}\n`,
  stdio: ["pipe", "pipe", "ignore"],
}).toString();
writeFileSync(".dev.vars", `${vars}${gameKey()}\n`);
console.log(".dev.vars 를 만들었어요 (값: scripts/dev-constants.mjs).");
