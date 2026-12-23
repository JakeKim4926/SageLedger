// PC(관리자 PC) 업로드 API. 업로드 토큰으로만 열린다 (docs/spec.md 7.3).

import { Hono } from "hono";
import type { AppEnv } from "../env";
import { checkIds, requirePcToken } from "../middleware";
import type { ShareDoneReply, ShareReply } from "../../shared/api";
import { players } from "../services/game";
import { groupData, share } from "../services/ledger";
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
  // PC 카톡 자동 전송 (docs/spec.md 4.4): 관리자 공유 화면과 같은 규칙. ?month=<직전 달>
  .get("/groups/:id/share", async (c) => c.json((await share.state(c.env, c.req.param("id"), new Date())) satisfies ShareReply))
  .get("/groups/:id/share/capture", async (c) => {
    const blob = await share.capture(c.env, c.req.param("id"), new Date(), c.req.query("month"));
    if (!blob) return c.json({ error: "not available" }, 404);
    return c.body(blob.body, 200, { "Content-Type": blob.contentType, "X-Content-Type-Options": "nosniff" });
  })
  .post("/groups/:id/share/done", async (c) => {
    const reply = await share.markDone(c.env, c.req.param("id"), new Date(), c.req.query("month"));
    if (!reply) return c.json({ error: "share not open" }, 409);
    return c.json(reply satisfies ShareDoneReply);
  })
  .put("/groups/:id/password", async (c) => {
    const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: undefined }));
    const error = await groupData.setPassword(c.env, c.req.param("id"), body.password);
    if (error) return c.json({ error }, 400);
    return c.json({ ok: true });
  })
  // 게임 회원의 개인 비밀번호 (docs/spec.md 3.5). 이름은 받지 않는다 (PC 에만 있다).
  .put("/game/players/:playerId", async (c) => {
    const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: undefined }));
    const error = await players.setPassword(c.env, c.req.param("playerId"), body.password);
    if (error) return c.json({ error }, 400);
    return c.json({ ok: true });
  })
  .delete("/game/players/:playerId", async (c) => {
    const error = await players.remove(c.env, c.req.param("playerId"));
    if (error) return c.json({ error }, 400);
    return c.json({ ok: true });
  });
