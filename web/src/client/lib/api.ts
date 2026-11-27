// 모든 API 호출은 여기서만 (web-conventions). 경로와 인증: docs/spec.md 7.3.

import type { LoginBlocked, LoginOk } from "../../shared/api";

/** POST /api/login 결과. "failed" = 연결 실패·5xx·그 밖 */
export type LoginReply =
  | { status: 200; body: LoginOk }
  | { status: 401 }
  | { status: 429; body: LoginBlocked }
  | { status: "failed" };

export async function login(password: string): Promise<LoginReply> {
  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.status === 200) return { status: 200, body: (await res.json()) as LoginOk };
    if (res.status === 401) return { status: 401 };
    if (res.status === 429) return { status: 429, body: (await res.json()) as LoginBlocked };
    return { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
