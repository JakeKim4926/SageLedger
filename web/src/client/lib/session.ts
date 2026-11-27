// 이 기기의 로그인 기억 (docs/spec.md 6장 화면 주소). 여러 기능(S1, 그룹 화면, 관리자)이 같이 쓴다.

const LAST_PLACE_KEY = "sageledger.lastPlace";

/** 마지막으로 간 곳: 그룹 ID 또는 "admin". 그룹 ID 는 주소에도 보이는 값이라 localStorage 에 둔다. */
export function readLastPlace(): string | null {
  try {
    return window.localStorage.getItem(LAST_PLACE_KEY);
  } catch {
    return null;
  }
}

export function writeLastPlace(place: string): void {
  try {
    window.localStorage.setItem(LAST_PLACE_KEY, place);
  } catch {
    // 저장을 못 하면 다음 방문에 S1 이 한 번 더 나올 뿐
  }
}

/** 화면이 401 을 받고 S1 로 보낼 때 쓰는 라우터 state ("다시 로그인해 주세요") */
export const EXPIRED_STATE = { expired: true } as const;

export function isExpiredState(state: unknown): boolean {
  return typeof state === "object" && state !== null && (state as Record<string, unknown>).expired === true;
}
