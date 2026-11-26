import { Hono } from "hono";
import type { AppEnv } from "../env";
import { checkIds, requireGroup } from "../middleware";
import { groupData } from "../services/ledger";

export const groupRoutes = new Hono<AppEnv>()
  .use("/:id/*", checkIds, requireGroup)
  .use("/:id", checkIds, requireGroup)
  .use("/:id/avatars/:memberId", checkIds) // 와일드카드 미들웨어에서는 :memberId 가 안 보인다
  .get("/:id", async (c) => {
    const text = await groupData.bundleText(c.env, c.req.param("id"));
    if (text === null) return c.json({ error: "no data yet" }, 404);
    return c.body(text, 200, { "Content-Type": "application/json; charset=utf-8" });
  })
  .get("/:id/avatars/:memberId", async (c) => {
    const blob = await groupData.avatar(c.env, c.req.param("id"), c.req.param("memberId"));
    if (!blob) return c.json({ error: "no avatar" }, 404);
    return c.body(blob.body, 200, { "Content-Type": blob.contentType, "X-Content-Type-Options": "nosniff" });
  });
