import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import type { LoginBlocked, LoginOk } from "../../shared/api";
import type { AppEnv } from "../env";
import { COOKIE } from "../services/auth";
import { login, loginRequestProblem } from "../services/login";

import { TICKET_COOKIE } from "../services/game";

const COOKIE_OPTS = { httpOnly: true, secure: true, sameSite: "Strict", path: "/api" } as const;
// 게임(같은 주소의 /game, 다른 Worker)만 받는 출입증. 장부 세션과 섞이지 않게 경로를 나눈다.
const TICKET_OPTS = { httpOnly: true, secure: true, sameSite: "Strict", path: "/game" } as const;

export const authRoutes = new Hono<AppEnv>()
  .post("/login", async (c) => {
    // 다른 사이트가 틀린 비밀번호를 보내 방문자 IP 를 차단시키는 것을 막는다: JSON·같은 출처·작은 본문만.
    const problem = loginRequestProblem(c.req.raw);
    if (problem) return c.json({ error: problem.error }, problem.status);
    const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: undefined }));
    const attempt = login(c.env, c.req.header("CF-Connecting-IP") ?? "unknown", body.password, new Date());
    c.executionCtx.waitUntil(attempt.catch(() => {})); // 기다리다 새로고침해도 끝까지 확인한다. 안 그러면 맞는 비밀번호도 틀린 것으로 남는다
    const r = await attempt;
    if (r.kind === "blocked") {
      c.header("Retry-After", String(r.retryAfter));
      return c.json({ error: "too many attempts", retry_after: r.retryAfter } satisfies LoginBlocked, 429);
    }
    if (r.kind === "wrong") return c.json({ error: "wrong password" }, 401);
    if (r.kind === "game") {
      setCookie(c, TICKET_COOKIE, r.ticket, { ...TICKET_OPTS, maxAge: r.maxAge });
      return c.json({ ok: true, admin: false, group: null, game: true } satisfies LoginOk);
    }
    setCookie(c, COOKIE, r.token, { ...COOKIE_OPTS, maxAge: r.maxAge });
    return c.json({ ok: true, admin: r.admin, group: r.group, game: false } satisfies LoginOk);
  })
  .post("/logout", (c) => {
    deleteCookie(c, COOKIE, COOKIE_OPTS);
    return c.json({ ok: true });
  });
