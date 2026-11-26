// 공통 미들웨어 (docs/spec.md 5장, 7.3).

import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import { GROUP_ID, MEMBER_ID } from "../../shared/contract";
import { ADMIN, type AppEnv } from "../env";
import { COOKIE, sessionStillValid, uploadTokenOk, verifySession } from "../services/auth";

/** 모든 /api 응답: 브라우저·중간 캐시에 장부가 남지 않게. */
export const noStore: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  c.res.headers.set("Cache-Control", "no-store");
};

/** 쿠키로 인증하는 상태 변경 요청은 우리 도메인에서 온 것만 받는다 (CSRF). */
export const originCheck: MiddlewareHandler<AppEnv> = async (c, next) => {
  const unsafe = !["GET", "HEAD", "OPTIONS"].includes(c.req.method);
  if (unsafe && c.req.header("Cookie")) {
    const origin = c.req.header("Origin");
    if (!origin || origin !== new URL(c.req.url).origin) return c.json({ error: "forbidden origin" }, 403);
  }
  await next();
};

/** 쿠키가 있으면 세션을 읽는다. 서명·만료·비밀번호 지문이 모두 맞아야 한다. */
export const loadSession: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = await verifySession(getCookie(c, COOKIE), c.env, new Date());
  c.set("session", session && (await sessionStillValid(session, c.env)) ? session : null);
  await next();
};

/** :id 그룹을 볼 수 있는 세션 (그 그룹 또는 관리자). checkIds 뒤에 건다. */
export const requireGroup: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = c.get("session");
  if (!session) return c.json({ error: "unauthorized" }, 401);
  const id = c.req.param("id");
  if (session.g !== ADMIN && session.g !== id) return c.json({ error: "forbidden" }, 403);
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = c.get("session");
  if (!session) return c.json({ error: "unauthorized" }, 401);
  if (session.g !== ADMIN) return c.json({ error: "forbidden" }, 403);
  await next();
};

/** PC 업로드: Authorization: Bearer <업로드 토큰>. */
export const requirePcToken: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = (c.req.header("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!(await uploadTokenOk(token, c.env))) return c.json({ error: "unauthorized" }, 401);
  await next();
};

/**
 * 경로의 :id(그룹), :memberId(회원) 형식 검사. KV 키에 들어가므로 반드시 거친다.
 * 경로 패턴이 있는 곳("/groups/:id/*")에 걸어야 한다 — "*" 에 걸면 param 이 비어 있다.
 */
export const checkIds: MiddlewareHandler<AppEnv> = async (c, next) => {
  const id = c.req.param("id");
  if (id === undefined || !GROUP_ID.test(id)) return c.json({ error: "bad group id" }, 400);
  const memberId = c.req.param("memberId");
  if (memberId !== undefined && !MEMBER_ID.test(memberId)) return c.json({ error: "bad member id" }, 400);
  await next();
};
