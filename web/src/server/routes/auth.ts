import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import type { LoginBlocked, LoginOk } from "../../shared/api";
import type { AppEnv } from "../env";
import { COOKIE } from "../services/auth";
import { login, loginRequestProblem } from "../services/login";

const COOKIE_OPTS = { httpOnly: true, secure: true, sameSite: "Strict", path: "/api" } as const;

export const authRoutes = new Hono<AppEnv>()
  .post("/login", async (c) => {
    // 다른 사이트가 틀린 비밀번호를 보내 방문자 IP 를 차단시키는 것을 막는다: JSON·같은 출처·작은 본문만.
    const problem = loginRequestProblem(c.req.raw);
    if (problem) return c.json({ error: problem.error }, problem.status);
    const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: undefined }));
    const r = await login(c.env, c.req.header("CF-Connecting-IP") ?? "unknown", body.password, new Date());
    if (r.kind === "blocked") {
      c.header("Retry-After", String(r.retryAfter));
      return c.json({ error: "too many attempts", retry_after: r.retryAfter } satisfies LoginBlocked, 429);
    }
    if (r.kind === "wrong") return c.json({ error: "wrong password" }, 401);
    setCookie(c, COOKIE, r.token, { ...COOKIE_OPTS, maxAge: r.maxAge });
    return c.json({ ok: true, admin: r.admin, group: r.group } satisfies LoginOk);
  })
  .post("/logout", (c) => {
    deleteCookie(c, COOKIE, COOKIE_OPTS);
    return c.json({ ok: true });
  });
