// PC(관리자 PC) 업로드 API. 업로드 토큰으로만 열린다 (docs/spec.md 7.3).

import { Hono } from "hono";
import type { AppEnv } from "../env";
import { checkIds, requirePcToken } from "../middleware";
import { groupData } from "../services/ledger";
import { checkBundle, MAX_AVATAR_BYTES, MAX_BUNDLE_BYTES, MAX_CAPTURE_BYTES, readImage } from "../services/upload";

export const pcRoutes = new Hono<AppEnv>()
  .use("*", requirePcToken)
  .use("/groups/:id", checkIds)
  .use("/groups/:id/*", checkIds)
  .use("/groups/:id/avatars/:memberId", checkIds) // 와일드카드 미들웨어에서는 :memberId 가 안 보인다
  .put("/groups/:id", async (c) => {
    if (Number(c.req.header("Content-Length") ?? 0) > MAX_BUNDLE_BYTES) return c.json({ error: "bundle too large" }, 413);
    const check = checkBundle(await c.req.text(), c.req.param("id"));
    if (!check.ok) return c.json({ error: check.error }, 400);
    await groupData.putBundle(c.env, c.req.param("id"), check.text);
    return c.json({ ok: true });
  })
  .put("/groups/:id/capture", async (c) => {
    const img = await readImage(c.req.raw, MAX_CAPTURE_BYTES);
    if ("error" in img) return c.json({ error: img.error }, 400);
    await groupData.putCapture(c.env, c.req.param("id"), img);
    return c.json({ ok: true });
  })
  .put("/groups/:id/avatars/:memberId", async (c) => {
    const img = await readImage(c.req.raw, MAX_AVATAR_BYTES);
    if ("error" in img) return c.json({ error: img.error }, 400);
    await groupData.putAvatar(c.env, c.req.param("id"), c.req.param("memberId"), img);
    return c.json({ ok: true });
  })
  .put("/groups/:id/password", async (c) => {
    const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: undefined }));
    const error = await groupData.setPassword(c.env, c.req.param("id"), body.password);
    if (error) return c.json({ error }, 400);
    return c.json({ ok: true });
  });
