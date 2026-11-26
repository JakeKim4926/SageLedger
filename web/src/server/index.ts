// Worker 진입점. /api/* 만 여기로 온다 (wrangler.jsonc run_worker_first). 화면은 정적 자산.

import { Hono } from "hono";
import type { AppEnv } from "./env";
import { loadSession, noStore, originCheck } from "./middleware";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { groupRoutes } from "./routes/groups";
import { pcRoutes } from "./routes/pc";

const app = new Hono<AppEnv>()
  .basePath("/api")
  .use("*", noStore)
  .use("*", originCheck)
  .use("*", loadSession)
  .route("/", authRoutes)
  .route("/groups", groupRoutes)
  .route("/admin", adminRoutes)
  .route("/pc", pcRoutes);

app.notFound((c) => c.json({ error: "not found" }, 404));
app.onError((err, c) => {
  console.error("unhandled", err.name); // 내용(장부·비밀번호)은 남기지 않는다
  return c.json({ error: "internal error" }, 500);
});

export { LoginGuard } from "../durable-objects/LoginGuard";
export default app;
