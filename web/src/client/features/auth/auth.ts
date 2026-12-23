// 로그인 표시 규칙 (순수 함수). 화면 상태: design/states.md 3·7번, 시안 design/mockup/src/screens/S1Login.tsx.

import type { LoginReply } from "../../lib/api";

/** 로그인 결과 → S1 이 보여 줄 것 */
export type LoginOutcome =
  | { kind: "ok"; place: string } // 그룹 ID 또는 ADMIN_PLACE
  | { kind: "game" } // 개인 비밀번호
  | { kind: "wrong" } // 401
  | { kind: "blocked"; seconds: number } // 429 + retry_after
  | { kind: "neterror" }; // 연결 실패·5xx·모양이 다른 응답

export const ADMIN_PLACE = "admin";

export function readLogin(reply: LoginReply): LoginOutcome {
  switch (reply.status) {
    case 200:
      if (reply.body.game) return { kind: "game" };
      if (reply.body.admin) return { kind: "ok", place: ADMIN_PLACE };
      return reply.body.group ? { kind: "ok", place: reply.body.group } : { kind: "neterror" };
    case 401:
      return { kind: "wrong" };
    case 429:
      return reply.body.retry_after > 0 ? { kind: "blocked", seconds: Math.ceil(reply.body.retry_after) } : { kind: "neterror" };
    default:
      return { kind: "neterror" };
  }
}

/** 로그인 뒤 갈 화면 주소 (docs/spec.md 6장 화면 주소) */
export function placePath(place: string): string {
  return place === ADMIN_PLACE ? "/admin" : `/g/${encodeURIComponent(place)}`;
}

/** 게임은 같은 주소의 다른 Worker 라 라우터가 아니라 브라우저 이동으로 간다 (docs/spec.md 4.1) */
export const GAME_PATH = "/game";

/** 게임이 로그인하라고 보낸 주소(/?next=game)인지. 이때는 마지막으로 간 장부로 보내지 않고 S1 에 머문다 */
export function isForGame(search: string): boolean {
  return new URLSearchParams(search).get("next") === "game";
}

/** 차단 남은 시간: "14분 05초" */
export function formatWait(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, "0")}초`;
}
