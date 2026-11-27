// API 응답 모양 (server 가 보내고 client 가 읽는다). 경로: docs/spec.md 7.3.

/** POST /api/login 200 */
export interface LoginOk {
  ok: true;
  admin: boolean;
  group: string | null;
}

/** POST /api/login 429 */
export interface LoginBlocked {
  error: string;
  retry_after: number;
}
