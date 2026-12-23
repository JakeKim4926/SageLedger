// 로그인 흐름: 요청 확인 → 차단 확인 → 비밀번호 확인 → 세션 발급 (docs/spec.md 4.1).

import { ADMIN, type Env } from "../env";
import { signTicket } from "./game";
import { fingerprint, identify, MAX_PASSWORD_LENGTH, signSession } from "./auth";

const MAX_LOGIN_BODY_BYTES = 1024;

export type LoginResult =
  | { kind: "blocked"; retryAfter: number }
  | { kind: "wrong" }
  | { kind: "ok"; token: string; maxAge: number; admin: boolean; group: string | null }
  | { kind: "game"; ticket: string; maxAge: number };

/** 로그인 요청 자체가 이상하면 (차단 횟수를 쓰기 전에) 거절한다. */
export function loginRequestProblem(req: Request): { status: 400 | 403 | 413 | 415; error: string } | null {
  const origin = req.headers.get("Origin");
  if (origin && origin !== new URL(req.url).origin) return { status: 403, error: "forbidden origin" };
  if (!(req.headers.get("Content-Type") ?? "").startsWith("application/json")) {
    return { status: 415, error: "json only" };
  }
  const length = Number(req.headers.get("Content-Length") ?? 0);
  if (length > MAX_LOGIN_BODY_BYTES) return { status: 413, error: "body too large" };
  return null;
}

/** 차단 단위: IPv4 는 주소 그대로, IPv6 는 /64 (한 사람이 대역 안에서 주소를 바꿔도 같은 칸). */
export function guardKey(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = ip.includes("::") ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right] : left;
  return `${full.slice(0, 4).map((h) => h.toLowerCase().replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

export async function login(env: Env, ip: string, password: unknown, now: Date): Promise<LoginResult> {
  const guard = env.LOGIN_GUARD.get(env.LOGIN_GUARD.idFromName(guardKey(ip)));
  const slot = await guard.reserve(
    Number(env.MAX_FAILS),
    Number(env.FAIL_WINDOW_SEC) * 1000,
    Number(env.BLOCK_SEC) * 1000,
  );
  if (!slot.ok) return { kind: "blocked", retryAfter: slot.retryAfter };

  const pw = typeof password === "string" ? password : "";
  let found: Awaited<ReturnType<typeof identify>> = null;
  try {
    if (pw && pw.length <= MAX_PASSWORD_LENGTH) found = await identify(pw, env);
  } finally {
    await guard.settle(slot.id, found !== null);
  }
  if (!found) return { kind: "wrong" };

  const maxAge = Number(env.SESSION_TTL_SEC);
  if (found.kind === "game") {
    return { kind: "game", ticket: await signTicket(found.playerId, maxAge, env, now), maxAge };
  }
  const token = await signSession(
    { g: found.who, exp: Math.floor(now.getTime() / 1000) + maxAge, fp: fingerprint(found.hash) },
    env,
  );
  const admin = found.who === ADMIN;
  return { kind: "ok", token, maxAge, admin, group: admin ? null : found.who };
}
