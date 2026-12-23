// 실제 Workers 런타임(Miniflare)에서 테스트한다. 비밀값은 테스트 전용 가짜 값.

import { createHash, generateKeyPairSync, pbkdf2Sync } from "node:crypto";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { TEST } from "./test/constants";

const adminHash = pbkdf2Sync(TEST.adminPassword, Buffer.from(TEST.salt, "hex"), TEST.iterations, 32, "sha256")
  .toString("hex");
const gameKey = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          AUTH_SALT: TEST.salt,
          AUTH_ITERATIONS: String(TEST.iterations),
          ADMIN_HASH: adminHash,
          SESSION_KEY: "ab".repeat(32),
          GAME_SIGN_KEY: JSON.stringify(gameKey),
          UPLOAD_TOKEN_HASH: createHash("sha256").update(TEST.uploadToken).digest("hex"),
        },
      },
    }),
  ],
});
