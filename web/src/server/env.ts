// Worker 바인딩과 비밀값 (wrangler.jsonc, .dev.vars / wrangler secret).

import type { LoginGuard } from "../durable-objects/LoginGuard";

export interface Env {
  LEDGER: KVNamespace;
  LOGIN_GUARD: DurableObjectNamespace<LoginGuard>;
  ASSETS: Fetcher;
  // 비밀값 (모두 hex)
  AUTH_SALT: string;
  ADMIN_HASH: string;
  SESSION_KEY: string;
  UPLOAD_TOKEN_HASH: string; // SHA-256(업로드 토큰)
  GAME_SIGN_KEY: string; // 게임 출입증 서명용 P-256 개인키 (JWK, JSON 문자열). 이것만 hex 가 아니다
  // 설정
  AUTH_ITERATIONS: string;
  MAX_FAILS: string;
  FAIL_WINDOW_SEC: string;
  BLOCK_SEC: string;
  SESSION_TTL_SEC: string;
}

/** 세션 주인: 그룹 ID, 또는 관리자("*"). */
export interface Session {
  g: string;
  exp: number;
  fp: string; // 그 비밀번호 해시의 지문. 비밀번호가 바뀌면 달라져서 기존 쿠키가 무효가 된다.
}

export const ADMIN = "*";

export type AppEnv = { Bindings: Env; Variables: { session: Session | null } };

type WorkerEnv = Env;

declare global {
  // cloudflare:workers / cloudflare:test 의 env 타입 (런타임 타입 선언이 namespace 형식이라 그대로 따른다)
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cloudflare {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface Env extends WorkerEnv {}
  }
}
