// 게임 출입증 서명 키 한 쌍을 만든다 (P-256, docs/spec.md 2.5).
//
//   node scripts/make-game-key.mjs
//
// GAME_SIGN_KEY(개인키)는 장부 Worker 에만, AUTH_PUBLIC_KEY(공개키)는 게임 Worker 에 `wrangler secret put` 으로 넣는다.
// 다시 만들면 이미 게임에 들어가 있는 사람은 모두 다시 로그인해야 한다.

import { generateKeyPairSync } from "node:crypto";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
console.log(`GAME_SIGN_KEY=${JSON.stringify(privateKey.export({ format: "jwk" }))}`);
console.log(`AUTH_PUBLIC_KEY=${JSON.stringify(publicKey.export({ format: "jwk" }))}`);
