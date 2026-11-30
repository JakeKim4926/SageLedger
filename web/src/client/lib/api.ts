// 모든 API 호출은 여기서만 (web-conventions). 경로와 인증: docs/spec.md 7.3.

import type { DashboardReply, LoginBlocked, LoginOk, ShareDoneReply, ShareReply } from "../../shared/api";
import type { Bundle } from "../../shared/contract";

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

/** GET /api/groups/:id 결과. 404 = 아직 올라온 장부 없음, "failed" = 연결 실패·5xx·그 밖 */
export type GroupReply =
  | { status: 200; body: Bundle }
  | { status: 401 }
  | { status: 403 }
  | { status: 404 }
  | { status: "failed" };

/** signal 로 끊으면(10초 시간 초과) "failed" */
export async function getGroup(id: string, signal?: AbortSignal): Promise<GroupReply> {
  try {
    const res = await fetch(`/api/groups/${encodeURIComponent(id)}`, { signal });
    if (res.status === 200) return { status: 200, body: (await res.json()) as Bundle };
    if (res.status === 401 || res.status === 403 || res.status === 404) return { status: res.status };
    return { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}

/** 회원 아바타 주소 (GET /api/groups/:id/avatars/:memberId, 쿠키로 확인). 사진이 있는 회원만 쓴다 */
export function avatarUrl(groupId: string, memberId: string): string {
  return `/api/groups/${encodeURIComponent(groupId)}/avatars/${encodeURIComponent(memberId)}`;
}

/** POST /api/logout. 실패하거나 5초 넘게 걸려도 화면은 S1 로 간다 (쿠키는 7일 뒤 끝난다) */
export async function logout(): Promise<void> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    await fetch("/api/logout", { method: "POST", signal: ctrl.signal });
    clearTimeout(timer);
  } catch {
    // 연결이 없어도 이 기기 기억은 지우고 S1 로 간다
  }
}

/** 관리자 API 결과. 401 = 로그인 풀림, 403 = 관리자가 아님, "failed" = 연결 실패·5xx·그 밖 */
export type AdminReply<T> = { status: 200; body: T } | { status: 401 } | { status: 403 } | { status: "failed" };

async function adminGet<T>(path: string, signal?: AbortSignal): Promise<AdminReply<T>> {
  try {
    const res = await fetch(path, { signal });
    if (res.status === 200) return { status: 200, body: (await res.json()) as T };
    if (res.status === 401 || res.status === 403) return { status: res.status };
    return { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}

/** GET /api/admin/dashboard (A1) */
export function getDashboard(signal?: AbortSignal): Promise<AdminReply<DashboardReply>> {
  return adminGet<DashboardReply>("/api/admin/dashboard", signal);
}

/** GET /api/admin/groups/:id/share — 전송 가능·완료일 때만 요약 문구 */
export function getShare(id: string, signal?: AbortSignal): Promise<AdminReply<ShareReply>> {
  return adminGet<ShareReply>(`/api/admin/groups/${encodeURIComponent(id)}/share`, signal);
}

/** ?month=<직전 달> (spec 4.4). 보는 달이면 빈 문자열 */
const monthQuery = (month?: string) => (month ? `?month=${encodeURIComponent(month)}` : "");

/** 캡처 이미지 주소 (GET /api/admin/groups/:id/share/capture, 전송 가능·완료일 때만 200). month 는 직전 달 */
export function captureUrl(id: string, month?: string): string {
  return `/api/admin/groups/${encodeURIComponent(id)}/share/capture${monthQuery(month)}`;
}

/** 캡처 이미지를 파일로 (공유·저장용). 없으면(404) null, 연결 실패면 "failed" */
export async function getCaptureFile(id: string, name: string, signal?: AbortSignal, month?: string): Promise<File | null | "failed"> {
  try {
    const res = await fetch(captureUrl(id, month), { signal });
    if (res.status === 404) return null;
    if (!res.ok) return "failed";
    const blob = await res.blob();
    return new File([blob], name, { type: blob.type || "image/png" });
  } catch {
    return "failed";
  }
}

/** POST /api/admin/groups/:id/share/done(?month=직전 달) — 409 = 그새 공유할 수 없는 상태가 됨 */
export async function markShareDone(id: string, signal?: AbortSignal, month?: string): Promise<AdminReply<ShareDoneReply> | { status: 409 }> {
  try {
    const res = await fetch(`/api/admin/groups/${encodeURIComponent(id)}/share/done${monthQuery(month)}`, { method: "POST", signal });
    if (res.status === 200) return { status: 200, body: (await res.json()) as ShareDoneReply };
    if (res.status === 401 || res.status === 403 || res.status === 409) return { status: res.status };
    return { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
