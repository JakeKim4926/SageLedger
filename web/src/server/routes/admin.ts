import { Hono } from "hono";
import type { DashboardReply, ShareDoneReply, ShareReply } from "../../shared/api";
import type { AppEnv } from "../env";
import { checkIds, requireAdmin } from "../middleware";
import { dashboard } from "../services/dashboard";
import { share } from "../services/ledger";

export const adminRoutes = new Hono<AppEnv>()
  .use("*", requireAdmin)
  .use("/groups/:id/*", checkIds)
  .get("/dashboard", async (c) => c.json({ groups: await dashboard(c.env, new Date()) } satisfies DashboardReply))
  .get("/groups/:id/share", async (c) => c.json((await share.state(c.env, c.req.param("id"), new Date())) satisfies ShareReply))
  // ?month=YYYY-MM: 직전 달 (docs/spec.md 4.4)
  .get("/groups/:id/share/capture", async (c) => {
    const blob = await share.capture(c.env, c.req.param("id"), new Date(), c.req.query("month"));
    if (!blob) return c.json({ error: "not available" }, 404);
    return c.body(blob.body, 200, { "Content-Type": blob.contentType, "X-Content-Type-Options": "nosniff" });
  })
  .post("/groups/:id/share/done", async (c) => {
    const reply = await share.markDone(c.env, c.req.param("id"), new Date(), c.req.query("month"));
    if (!reply) return c.json({ error: "share not open" }, 409);
    return c.json(reply satisfies ShareDoneReply);
  });
